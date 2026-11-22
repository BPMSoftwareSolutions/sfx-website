// @ts-check
import { isDeepStrictEqual } from 'node:util';
import { escapeHtml } from '../../src/lib/html.js';
import { turnView } from '../../src/views/workbench/turns.js';
import { paths } from '../../src/views/workbench/menus.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { contractId, contractValidator } from './contracts.js';

/**
 * Measure exact value continuity without knowing a domain or its outcome fields.
 * Object key order is immaterial; array order, types and every value are preserved.
 * A JSON string (the renderer's Raw data, for example) counts only if it parses to
 * the complete document. A digest, summary or a selection of fields cannot match.
 * No pass/fail rule lives here: minItems belongs to the observed JSON Schema.
 * @param {unknown} source @param {unknown} target
 * @returns {string[]}
 */
export function matchingLocations(source, target) {
  /** @type {string[]} */
  const matches = [];
  /** @param {unknown} node @param {string} pointer */
  function visit(node, pointer) {
    if (isDeepStrictEqual(source, node)) {
      matches.push(pointer);
      return;
    }
    if (typeof node === 'string') {
      try {
        if (isDeepStrictEqual(source, JSON.parse(node))) matches.push(`${pointer}#json`);
      } catch { /* Ordinary strings have no embedded JSON document. */ }
    } else if (node !== null && typeof node === 'object') {
      for (const [key, child] of Object.entries(node)) {
        visit(child, `${pointer}/${key.replace(/~/g, '~0').replace(/\//g, '~1')}`);
      }
    }
  }
  visit(target, '');
  return matches;
}

/**
 * The storage contract's key of a run's retained structured outcome (workbench/retained-outcome id): p, the principal
 * without dashes, a dot, the run id.
 * @param {string} principalId @param {string} runId
 */
export const retainedKey = (principalId, runId) => `p${principalId.toLowerCase().replace(/-/g, '')}.${runId}`;

/**
 * A stored turn's retained value where the storage contract puts it: the turn's result, together with the retained
 * structured outcome it references (workbench/retained-result output.structured is {digest, bytes, contractId?}: the
 * run's workbench/retained-outcome document under retainedKey, used only when its digest is the reference's). A reference
 * the store did not hold, or held with another digest, resolves to nothing, so it can match nothing.
 * @param {{principalId: string}} doc the stored conversation @param {any} turn one of its turns
 * @param {Map<string, any>} retained the retained-outcome documents the observation tests' store held, by key
 */
export function retainedTarget(doc, turn, retained) {
  const ref = turn.result?.output?.structured;
  const record = ref && turn.runId ? retained.get(retainedKey(doc.principalId, turn.runId)) : undefined;
  return { result: turn.result, ...(record && record.digest === ref.digest ? { retained: record } : {}) };
}

/**
 * Every place an observation run rendered or consumed a run's outcome, from the page contexts it saw: each turn of the run as a
 * conversation's page or a composer's OV3 panel drew it (its Raw data: outcome.data); each views editor preview drawn with
 * the run's turn as its sample, for the outcome's own contract (preview.data: an editor previewing a nested contract's view
 * draws that object only, so it is not a drawing of the outcome); and each proposal the composer consumed from the run
 * (the item's record, as recognized; a violation carries none: nothing of it is consumed); and the run's own page, its Data view
 * of the output the run answered (ctx.data.outcome.data).
 * @param {{key?: string, ctx: any}[]} seen @param {{runId: string, turnIds: Set<string>, contractId: string}} run
 * @returns {unknown[]}
 */
export function renderedTargets(seen, run) {
  /** @type {unknown[]} */
  const out = [];
  for (const { key, ctx } of seen) {
    const d = ctx?.data ?? {};
    for (const turn of [...(d.conversation?.turns ?? []), ...(d.ov3?.thread?.conversation?.turns ?? [])]) {
      if (turn.runId === run.runId && turn.result) out.push(turn.outcome?.data);
    }
    // A run's page draws the run's output whole in its Data view (the output the run answered, the outcome inside it).
    if (key === 'workbench-network-run' && d.runId === run.runId && d.outcome) out.push(d.outcome.data);
    const e = d.editor;
    if (e?.preview && run.turnIds.has(e.selectedSample) && e.contractId === run.contractId) out.push(e.preview.data);
    for (const item of d.proposal?.items ?? []) if (item.runId === run.runId && item.record) out.push(item.record);
  }
  return out;
}

/**
 * The observations of observed/consumer-outcome-continuity v2 an observation run makes. A measurement adapter, not a rule: it joins
 * actual API answers, stored turns and rendered models by run id and reports where each holds the source; the schema's
 * minItems decides. For each accepted output answer whose output carries a structured source (invocationResult.result
 * naming its contract by a string): retainedMatches, one entry per stored snapshot of the run's turn (retainedTarget: the
 * value read where the storage contract puts it); renderedMatches, one entry per rendered model of the run
 * (renderedTargets).
 * @param {{
 *   answers: {body: unknown}[],
 *   declarations?: any[],
 *   stored: {principalId: string, turns: any[]}[],
 *   retained: Map<string, any>,
 *   seen: {key?: string, ctx: any}[],
 * }} observation answers: the accepted output answers only (the caller checks their contract)
 * @returns {{label: string, value: Record<string, unknown>}[]}
 */
export function continuityOf({ answers, declarations = [], stored, retained, seen }) {
  const out = [];
  const code = contractValidator().getSchema(`${contractId('workbench/retained-result.schema.json')}#/properties/output/properties/objectiveFulfillment`);
  const passage = /** @type {any} */ (contractValidator().getSchema(`${contractId('workbench/journey.schema.json')}#/$defs/text`)?.schema);
  const passageCharacters = new RegExp(passage.pattern, 'u');
  // Compare the declared passage as the stored text contract permits it: allowed characters, trimmed and bounded.
  const shownPassage = (/** @type {string} */ text) => Array.from(Array.from(text).map(c => passageCharacters.test(c) ? c : ' ').join('').trim()).slice(0, passage.maxLength).join('');
  for (const answer of answers) {
    const { runId, output } = /** @type {any} */ (answer.body);
    const source = output?.invocationResult?.result;
    if (!source || typeof source.contractId !== 'string') continue;
    const turns = stored.flatMap((doc) => doc.turns.filter((turn) => turn.runId === runId && turn.result).map((turn) => ({ doc, turn })));
    const run = { runId, turnIds: new Set(turns.map(({ turn }) => turn.turnId)), contractId: source.contractId };
    const parentStatus = [];
    for (const entry of seen) {
      const data = entry.ctx?.data;
      const conversation = data?.conversation;
      for (const turn of conversation?.turns ?? []) {
        if (turn.runId !== runId || !turn.result) continue;
        // Render the actual turn from the observation tests' observed view input. It reads no new data and performs no run.
        const html = String(turnView(entry.ctx, data, turn, paths.conversation(conversation.id)));
        const parent = turn.result.output ?? {};
        const codeKeys = ['objectiveFulfillment', 'pursuitDisposition', 'disposition'].filter(k => code?.(output[k]));
        const childAt = html.indexOf(escapeHtml(turn.declaredOutcome?.contractId ?? source.contractId));
        const continuation = code?.(output.continuation?.contractId) && code?.(output.continuation?.reason) ? output.continuation : undefined;
        const reason = typeof output.reason === 'string' && output.reason.length ? output.reason : undefined;
        parentStatus.push({
          codesKept: codeKeys.every(k => parent[k] === output[k]),
          reasonKept: reason === undefined || (typeof parent.reason === 'string' && reason.startsWith(parent.reason) && Array.from(parent.reason).length === Math.min(Array.from(reason).length, workbenchPolicy.retained.reasonMaxChars)),
          continuationKept: !continuation || (parent.continuation?.contractId === continuation.contractId && parent.continuation?.reason === continuation.reason),
          codesBeforeChild: codeKeys.every(k => { const at = html.indexOf(escapeHtml(output[k])); return at >= 0 && (childAt < 0 || at < childAt); }),
          continuationShown: !continuation || (html.includes(escapeHtml(continuation.reason)) && html.includes(escapeHtml(paths.networkRun(runId)))),
        });
      }
    }
    const statusMeanings = turns.map(({ turn }) => {
      const meaning = turn.outcome?.meaning;
      const producers = declarations.filter(d => d.capabilityId === output.invocationResult?.executionTarget
        && d.sets?.contracts?.some((/** @type {any} */ c) => workbenchPolicy.compose.roles.products.includes(c.contract_role) && c.contract_id === source.contractId));
      const mappings = producers.flatMap(d => d.sets?.scenario_outputs ?? []).filter(r => (r.outcome_id === turn.outcome?.status || r.name === turn.outcome?.status) && typeof r.experience === 'string' && r.experience.trim());
      return mappings.length ? mappings.some(r => shownPassage(r.experience) === meaning) : meaning === undefined;
    });
    out.push({
      label: `consumer continuity: ${runId} (${source.contractId})`,
      value: {
        runId,
        contractId: source.contractId,
        sourceBytes: Buffer.byteLength(JSON.stringify(source)),
        retainedMatches: turns.map(({ doc, turn }) => matchingLocations(source, retainedTarget(doc, turn, retained))),
        renderedMatches: renderedTargets(seen, run).map((target) => matchingLocations(source, target)),
        parentStatus,
        statusMeanings,
      },
    });
  }
  return out;
}
