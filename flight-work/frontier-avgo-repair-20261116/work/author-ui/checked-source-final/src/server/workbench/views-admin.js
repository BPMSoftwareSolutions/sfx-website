// @ts-check
/** The views editor. Samples come from the workbench's owner-scoped conversation list, never from a post. */
import { isObject, isViewContractId, outcomeContract, outcomeFields } from '../../lib/outcome.js';
import { inspectOutcomeView, resolveOutcome, validateViewBounds } from '../../lib/outcome-view.js';
import { validate as validateDeclaration } from '../../generated/validators/workbench-outcome-view.js';
import { validate as validateOutcomeModel } from '../../generated/validators/workbench-outcome-model.js';
import { actorOf } from '../viewer.js';
import { NEW_VIEW_ETAG } from './views.js';
import { answerSources } from './outcomes.js';

/** @typedef {import('./views.js').Declaration} Declaration */
/** @typedef {import('./views.js').Row} Row */
/** @typedef {import('./views.js').Revision} Revision */
/** @typedef {import('../../lib/outcome.js').JsonObject} JsonObject */
/** @typedef {import('../../policy/workbench.js').WorkbenchPolicy['outcomes']} Policy */
/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../viewer.js').Viewer} Viewer */
/** @typedef {Extract<import('../../lib/workbench-paths.js').WorkbenchRoute, {kind: 'views'|'view-editor'|'view-history'}>} Route */
/** @typedef {{intent: string, input: Record<string, string>, expired: boolean}} Post */
/**
 * A preview sample: one of the editor's own retained turns (conversationId), or one record of a kept incident (incidentId)
 * for an editor who also holds operations (docs/incident-operations-plan.md 4.5, V8; workbench/views-page v5 sample).
 * @typedef {{id: string, at: string, conversationId?: string, incidentId?: string, values: JsonObject[], topData?: string}} Sample
 */
/** @typedef {{ref: string, incidentId: string, at: string, record: Record<string, any>}} KeptRecord */
/** @typedef {{pointer: string, expected: string, actual: string}} Issue */
/** @typedef {{req: Req, res: Res, url: URL, viewer: Viewer, route: Route, query: Record<string, string>, post?: Post | null, docs: any[], base: Record<string, any>}} Context */

/** @param {string} id @returns {Declaration} */
const starter = (id) => ({ contractId: id, name: id.slice(0, id.lastIndexOf('.')).replaceAll('-', ' '), revision: 1, state: 'draft', blocks: [], maps: {}, omitted: [] });

/** The nested contracts the retained outcome itself names. @param {unknown} value @returns {Map<string, JsonObject[]>} */
function namedObjects(value) {
  /** @type {Map<string, JsonObject[]>} */
  const found = new Map();
  /** @param {unknown} node */
  function collect(node) {
    if (Array.isArray(node)) {
      node.forEach(collect);
    } else if (isObject(node)) {
      const id = outcomeContract(node);
      if (isViewContractId(id)) {
        if (!found.has(id)) found.set(id, []);
        found.get(id)?.push(node);
      }
      Object.values(node).forEach(collect);
    }
  }
  collect(value);
  return found;
}

/**
 * The editor's own retained turns as preview samples, by the contracts they name: each turn's kept answer as every
 * surface classifies it (./outcomes.js answerSources: its kept structured outcome whole, and its reply), so a structured
 * outcome a turn kept is a sample exactly as the conversation draws it (C09), read from its own document (kept: the
 * editor's, by run; one whose digest is not the turn's is not used). One sample per turn and contract: the objects of that
 * contract its answers carry, and the top-level one's exact data. An outcome past the drawing bounds is no sample: no view
 * is drawn over it (its Data tab is whole on its turn).
 * @param {any[]} docs @param {Viewer} viewer @param {import('../../lib/outcome.js').ParseBounds} bounds
 * @param {Map<string, import('./retained-outcomes.js').RetainedOutcome>} kept @param {string} [target]
 */
function ownSamples(docs, viewer, bounds, kept, target) {
  /** @type {Map<string, Sample[]>} */
  const samples = new Map();
  if (viewer.kind !== 'identity') return samples;
  for (const doc of docs) {
    if (doc.principalId !== viewer.principalId.toLowerCase()) continue;
    for (const turn of doc.turns) {
      const ref = turn.result?.output?.structured;
      const record = ref && turn.runId ? kept.get(turn.runId) : undefined;
      const found = answerSources(turn.result?.output, ref ? (record?.digest === ref.digest ? record : null) : undefined, bounds);
      if (!found) continue;
      /** @type {Map<string, Sample>} */
      const own = new Map();
      for (const answer of [found.answer, found.reply]) {
        if (answer?.kind !== 'outcome' || answer.undrawn) continue;
        for (const [id, values] of namedObjects(answer.value)) {
          if (target && id !== target) continue;
          const at = turn.result.endedAt ?? turn.result.readAt;
          /** @type {Sample} */
          const sample = own.get(id) ?? { id: turn.turnId, conversationId: doc.conversationId, at, values: [] };
          if (target) sample.values.push(...values);
          if (target === answer.contractId && sample.topData === undefined) sample.topData = answer.data;
          own.set(id, sample);
        }
      }
      for (const [id, sample] of own) {
        if (!samples.has(id)) samples.set(id, []);
        samples.get(id)?.push(sample);
      }
    }
  }
  for (const rows of samples.values()) rows.sort((a, b) => b.at.localeCompare(a.at));
  return samples;
}

/**
 * The records of the kept incidents as preview samples, by the contracts they name (V8 as docs/incident-operations-plan.md
 * 4.5 restates it): a record the circuit produced is in no turn of the editor's, so without these its view could not be
 * previewed. Each is read as kept, never validated against the record's own contract (4.2), and a view still stores none
 * of it. keptRecords answers nothing for an editor without the operations role (src/server/workbench/admin.js).
 * @param {KeptRecord[]} kept @param {string} [target] @returns {Map<string, Sample[]>}
 */
function keptSamples(kept, target) {
  /** @type {Map<string, Sample[]>} */
  const samples = new Map();
  for (const { ref, incidentId, at, record } of kept) {
    for (const [id, values] of namedObjects(record)) {
      if (target && id !== target) continue;
      if (!samples.has(id)) samples.set(id, []);
      samples.get(id)?.push({ id: ref, incidentId, at, values: target ? values : [], ...(target && target === outcomeContract(record) ? { topData: JSON.stringify(record, null, 2) } : {}) });
    }
  }
  return samples;
}

/** The editor's own samples, then the kept incidents' records, each contract's newest first. @param {Map<string, Sample[]>} own @param {Map<string, Sample[]>} kept */
function allSamples(own, kept) {
  const out = new Map(own);
  for (const [id, rows] of kept) out.set(id, [...(out.get(id) ?? []), ...rows].sort((a, b) => b.at.localeCompare(a.at)));
  return out;
}

/** @param {string} text @param {string} id @param {Policy} policy @returns {{view: Declaration} | {issues: Issue[]}} */
function parseDeclaration(text, id, policy) {
  if (Buffer.byteLength(text) > policy.maxViewBytes) {
    return { issues: [{ pointer: '', expected: `a declaration at most ${policy.maxViewBytes} bytes`, actual: 'a larger declaration' }] };
  }
  let view;
  try {
    view = JSON.parse(text);
  } catch {
    return { issues: [{ pointer: '', expected: 'valid JSON', actual: 'invalid JSON' }] };
  }
  if (!validateDeclaration(view)) {
    return { issues: (validateDeclaration.errors ?? []).slice(0, 12).map((/** @type {{instancePath: string, message?: string, keyword: string}} */ error) => ({ pointer: error.instancePath, expected: error.message ?? 'a valid declaration', actual: error.keyword })) };
  }
  if (view.contractId !== id) return { issues: [{ pointer: '/contractId', expected: id, actual: 'a different contract id' }] };
  const issues = validateViewBounds(view, policy);
  return issues.length ? { issues } : { view };
}

/** @param {Declaration} view @param {Policy} policy */
function editableText(view, policy) {
  const indented = JSON.stringify(view, null, 2);
  return Buffer.byteLength(indented) <= policy.maxViewBytes ? indented : JSON.stringify(view);
}

/** @param {Row | null} row */
function publishedRevision(row) {
  return row?.doc.publishedRevision ?? (row?.doc.view.state === 'published' ? row.doc.view.revision : undefined);
}

/** @param {Revision} revision */
function revisionSummary({ revision, action, by, at, restoredFrom, view }) {
  return { revision, action, by, at, state: view.state, ...(restoredFrom ? { restoredFrom } : {}) };
}

/** @param {{
 *   paths: import('../../lib/workbench-paths.js').WorkbenchPaths,
 *   lifecycle: import('./views.js').OutcomeViews,
 *   policy: Policy,
 *   answerBounds: import('../../lib/outcome.js').ParseBounds,
 *   retained?: {byRun: (principalId: string) => Promise<Map<string, import('./retained-outcomes.js').RetainedOutcome>>},
 *   renderer: import('../render.js').Renderer,
 *   render: (req: Req, res: Res, url: URL, viewer: Viewer, kind: Route['kind'], data: Record<string, any>, options?: {status?: number, title?: string}) => Promise<void>,
 *   done: (res: Res, path: string, notice: string, more?: Record<string, string>) => void,
 *   keptRecords?: (viewer: Viewer) => Promise<KeptRecord[]>,
 * }} deps
 *   keptRecords: every record of the kept incidents (src/server/workbench/incidents.js keptRecords), none for an editor
 *   without the operations role: the Views tab lists their contracts and the editor previews a draft against one of them
 *   (docs/incident-operations-plan.md 4.5, V8; workbench/views-page v5 sample). answerBounds: the bounds a turn's kept
 *   answer is classified with on every surface (./outcomes.js answerBounds), so a sample is the answer as the turn draws it.
 *   retained: the editor's kept structured outcomes (./retained-outcomes.js), read from the store only.
 */
export function createOutcomeViewsAdmin({ paths, lifecycle, policy, answerBounds, retained, renderer, render, done, keptRecords }) {
  /** The editor's samples: their own retained turns and, holding operations, the kept incidents' records. @param {any[]} docs @param {Viewer} viewer @param {string} [target] */
  const samplesOf = async (docs, viewer, target) => {
    const own = viewer.kind === 'identity' && retained ? await retained.byRun(viewer.principalId) : new Map();
    return allSamples(ownSamples(docs, viewer, answerBounds, own, target), keptSamples(keptRecords ? await keptRecords(viewer) : [], target));
  };
  /** @param {Declaration} view @param {Sample[]} samples @param {Sample | undefined} selected @param {Viewer} viewer */
  async function check(view, samples, selected, viewer) {
    const values = samples.flatMap((sample) => sample.values);
    const principalId = viewer.kind === 'identity' ? viewer.principalId : undefined;
    const own = /** @type {Map<string, Declaration | undefined>} */ (new Map([[view.contractId, view]]));
    /** @type {Set<string>} */
    const pending = new Set();
    const options = {
      bounds: policy,
      principalId,
      views(/** @type {string} */ id) {
        if (!own.has(id)) pending.add(id);
        return own.get(id);
      },
    };
    // Discover only contracts consulted by a nested block, up to the resolver's nesting bound.
    for (let depth = 0; ; depth++) {
      const checks = inspectOutcomeView(view, values, options);
      const value = selected?.values[0];
      const preview = value && !validateViewBounds(view, policy).length
        ? resolveOutcome({ kind: 'outcome', contractId: view.contractId, value, data: selected?.topData ?? JSON.stringify(value, null, 2) }, options)
        : undefined;
      checks.fields = value ? outcomeFields(value) : [];
      if (!pending.size || depth >= policy.maxNestedDepth) {
        if (preview && !validateOutcomeModel(preview)) throw new Error('Outcome view preview violates its display contract');
        return { checks, preview };
      }
      await Promise.all([...pending].map(async (id) => own.set(id, await lifecycle.published(id))));
      pending.clear();
    }
  }

  /** @param {Context} ctx */
  return async function handle({ req, res, url, viewer, route, query, post, docs, base }) {
    const notFound = () => renderer.notFound(req, res, url);
    if (route.kind === 'views') {
      const samples = await samplesOf(docs, viewer);
      const rows = new Map((await lifecycle.list()).map((row) => [row.doc.id, row]));
      const contracts = [...new Set([...rows.keys(), ...samples.keys()])].sort();
      const entries = contracts.map((contractId) => {
        const row = rows.get(contractId);
        const view = row?.doc.view;
        const runs = samples.get(contractId) ?? [];
        const live = publishedRevision(row ?? null);
        return {
          contractId, state: view?.state ?? 'missing', sampleCount: runs.length,
          ...(runs[0] ? { sample: runs[0].id, lastSeen: runs[0].at } : {}),
          ...(view ? { name: view.name, revision: view.revision, blockCount: view.blocks.length, updatedAt: row?.doc.updatedAt, updatedBy: row?.doc.updatedBy } : {}),
          ...(live ? { publishedRevision: live } : {}),
        };
      });
      return render(req, res, url, viewer, 'views', { ...base, views: entries });
    }

    const row = await lifecycle.current(route.id);
    if (route.kind === 'view-history') {
      if (!row) return notFound();
      const detail = route.revision ? await lifecycle.revision(route.id, route.revision) : undefined;
      if (route.revision && !detail) return notFound();
      const revisions = detail ? [] : (await lifecycle.history(route.id)).map(revisionSummary);
      return render(req, res, url, viewer, 'view-history', {
        ...base,
        history: { contractId: route.id, name: row.doc.view.name, etag: row.etag, revision: row.doc.view.revision, revisions, ...(detail ? { detail } : {}) },
      }, { title: row.doc.view.name });
    }

    const id = route.id;
    const samples = (await samplesOf(docs, viewer, id)).get(id) ?? [];
    const selected = query.sample ? samples.find((sample) => sample.id === query.sample) : samples[0];
    if ((!row && !samples.length) || (query.sample && !selected)) return notFound();
    const current = row?.doc.view;
    const etag = row?.etag ?? NEW_VIEW_ETAG;
    const live = publishedRevision(row);
    const redirect = (/** @type {string} */ notice) => done(res, paths.view(id), notice, selected ? { sample: selected.id } : undefined);

    /** @param {{draft?: Declaration, text?: string, issues?: Issue[], status?: number, transient?: boolean}} [input] */
    async function editor(input = {}) {
      const { draft = current ?? starter(id), text = editableText(draft, policy), issues = [], status, transient = false } = input;
      const { checks, preview } = await check(draft, samples, selected, viewer);
      const blocking = issues.length ? issues : checks.blocking;
      return render(req, res, url, viewer, 'view-editor', {
        ...base,
        editor: {
          contractId: id, etag, name: draft.name, state: current?.state ?? 'missing', revision: current?.revision ?? 0,
          declaration: text, samples: samples.map(({ id, at, conversationId, incidentId }) => ({ id, at, ...(conversationId ? { conversationId } : { incidentId }) })),
          maxViewBytes: policy.maxViewBytes, maxBlocks: policy.maxBlocks,
          ...(live ? { publishedRevision: live } : {}),
          ...(selected ? { selectedSample: selected.id } : {}),
          ...(preview && !issues.length ? { preview } : {}),
          checks: { ...checks, blocking },
          canPublish: !transient && current?.state === 'draft' && !blocking.length && !checks.unaccounted.length,
          canArchive: Boolean(live),
        },
      }, { status, title: draft.name });
    }

    if (!post) return editor();
    if (post.expired) return redirect('expired');
    const { intent, input } = post;
    if (input.etag !== etag) return redirect('view-conflict');
    /** @type {Parameters<typeof lifecycle.write>[3]} */
    let change;
    switch (intent) {
      case 'view-save': {
        const text = input.declaration;
        const parsed = parseDeclaration(text, id, policy);
        if ('issues' in parsed) return editor({ text, issues: parsed.issues, status: 422, transient: true });
        if (input.mode === 'preview') return editor({ draft: parsed.view, text, transient: true });
        change = { action: 'save', view: parsed.view };
        break;
      }
      case 'view-publish': {
        if (current?.state !== 'draft') return editor({ status: 422 });
        const { checks } = await check(current, samples, selected, viewer);
        if (checks.blocking.length || checks.unaccounted.length) return editor({ status: 422 });
        change = { action: 'publish' };
        break;
      }
      case 'view-restore':
        change = { action: 'restore', revision: Number(input.revision) };
        break;
      case 'view-archive':
        change = { action: 'archive' };
        break;
      default:
        return notFound();
    }
    const answer = await lifecycle.write(id, etag, actorOf(viewer), change);
    if (answer.disposition === 'not-found') return notFound();
    if (answer.disposition === 'invalid') return editor({ status: 422 });
    return redirect(`view-${answer.disposition}`);
  };
}
