// @ts-check
/**
 * Composition by reference in the shared crawl (docs/composition-by-reference.md; flight frontier-composition-correction-
 * 20261116): every case of test/fixtures/composition-promotion-cases is driven through what a person sees and does, the
 * rendered pages and forms only, against the declared API fake whose run carries the case's own events (sfx-api-fake.js
 * RunPlan script) and names its outcome's producer (RunPlan target): an OV3 objective approved; its turn's link to the
 * run's Orchestration tab, every card opened by its rendered link; the derive sheet (the run bar's Derive for the whole
 * run, a card's for a call) and its post, which makes a composition with one card and admits nothing; a second provider
 * placed from the catalog panel and bound from the outline; the review; a card moved (layout); the promotion proposed
 * with the new capability's id and purpose; the meaning changed (the earlier preparation is refused at approval) and
 * undone; proposed again, approved once (a second approval admits nothing), and the change's disposition drawn.
 *
 * The facts are measured here on the page each step drew (the context its view was drawn from, and the words in its
 * markup) and on what was stored and proposed, against the case's statement and its events, computed independently:
 * the screens of contracts/observed/compose-orchestration (handed to ./compose-orchestration.js for the case's record)
 * and contracts/observed/composition-promotion. The case's data selects everything: the same observations evaluate every
 * case.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { endpoints } from '../../src/policy/endpoints.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { resolvePointer } from '../../src/lib/projection.js';
import { evaluateDeclared } from '../../src/lib/json-schema.js';
import { evaluationProfile } from '../../src/policy/authoring-evaluation.js';
import { compositionIn, linksIn, noticeIn, schemaOf } from './workbench-compose.js';
import operationsCopy from '../../src/content/workbench-operations.json' with { type: 'json' };

const paths = workbenchPaths(endpoints.adminWorkbench);
const declared = workbenchPolicy.compose.promotion;
const INVOKED = 'nested-capability-invocation.v1';
const sha = (/** @type {string} */ t) => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
/** Equal as JSON. @param {unknown} a @param {unknown} b */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** The operation a cell names: what follows cell:<altitude>:. @param {string} cellId */
const opOf = (cellId) => cellId.split(':').slice(2).join(':');
/** The conversation a path names. @param {string} location */
const conversationIn = (location) => /** @type {string} */ (/\/c\/(c[0-9a-z]{12})(?:[/?]|$)/.exec(location)?.[1]);

/** Every case of the directory (workbench/composition-promotion-case). */
export const compositionCases = () => {
  const dir = new URL('../fixtures/composition-promotion-cases/', import.meta.url);
  return fs.readdirSync(dir).filter((n) => n.endsWith('.json')).sort().map((n) => JSON.parse(fs.readFileSync(new URL(n, dir), 'utf8')));
};

/**
 * A declared capability's reads, in the details and scenario contracts' shapes: one root scenario, its input contract
 * and its outcome contract, each readable by its revision and held to its digest.
 * @param {string} capabilityId @param {number} revision @param {{id: string, schema: any}} input @param {{id: string, schema: any}} outcome
 */
export function readsFor(capabilityId, revision, input, outcome) {
  const pk = revision + 1;
  const row = (/** @type {string} */ role, /** @type {{id: string, schema: any}} */ k, /** @type {number} */ at) => ({ result_set: 'contracts', row_state: 'ROW', capability_id: capabilityId, contract_role: role, contract_id: k.id, contract_version_pk: at, definition_digest: 'a'.repeat(64), schema_digest: sha(JSON.stringify(k.schema)), scenario_id: capabilityId });
  const detail = (/** @type {{id: string, schema: any}} */ k, /** @type {number} */ at) => ({ contractId: 'live-scenario-circuit.v1', status: 'AVAILABLE', capabilityId, namespaceId: 'sidefx:capabilities', identity: { capabilityVersionPk: String(revision) }, navigation: { items: [] }, detail: { id: `contract:${at}`, kind: 'contract', label: k.id, status: 'DECLARED', body: k.schema } });
  return {
    details: { contractId: 'capability-details.v1', status: 'READ', capabilityId, namespaceId: 'sidefx:capabilities', estateModelPk: 34, capabilityVersionPk: revision, readingDefinitionSha256: 'd'.repeat(64), readAt: '2026-11-15T12:00:00.0000000Z',
      sets: { scenarios: [{ result_set: 'scenarios', row_state: 'ROW', capability_id: capabilityId, scenario_id: capabilityId, is_root: true, scenario_name: capabilityId, variants: 'COMPLETE' }], contracts: [row('INPUT', input, pk), row('OUTCOME', outcome, pk + 1)] } },
    scenarios: { [`contract:${pk}`]: detail(input, pk), [`contract:${pk + 1}`]: detail(outcome, pk + 1) },
  };
}

/** A contract file as the estate declares it inline: without its metadata. @param {string} file */
export const inline = (file) => { const { $schema, $id, title, description, $comment, examples, ...s } = schemaOf(file); return s; };

/**
 * What the case's events show, computed here, independently of src/lib/run-calls.js: every call in cursor order with its
 * parent call, the operation that made it (its local name in its caller) and the capability it reached, and the call
 * the composition binds (for the whole run, the root's last call to what its output names, else none: the run's own).
 * @param {any} c the case
 */
export function shownBy(c) {
  const events = /** @type {any[]} */ (c.events);
  const invocations = events.filter((e) => e.kind === INVOKED).sort((a, b) => a.cursor - b.cursor);
  const root = events.find((e) => e.kind === 'run.admitted')?.payload.capability.subject;
  const byRoot = new Map(invocations.map((e) => [e.payload.rootExecutionId, e]));
  const calls = invocations.map((e) => {
    const parent = byRoot.get(e.payload.parentRootExecutionId);
    const caller = parent ? parent.payload.capabilityId : root;
    const op = opOf(e.payload.invokingCellId ?? '');
    return { cursor: e.cursor, parent: parent ? parent.cursor : null, capabilityId: e.payload.capabilityId, local: op.startsWith(`${caller}.`) ? op.slice(caller.length + 1) : op };
  });
  const producer = resolvePointer(c.output ?? {}, workbenchPolicy.retained.producerPointer);
  const bound = c.derive.call === 'root'
    ? calls.filter((x) => x.parent === null && x.capabilityId === producer).at(-1)
    : calls.find((x) => x.cursor === c.derive.call);
  return { root, calls, producer: typeof producer === 'string' ? producer : undefined, bound, capabilityId: bound ? bound.capabilityId : root };
}

/**
 * The catalog rows and declared reads the case needs, added to the fake (the person's own catalog lists every capability
 * a card pins, CC3; the governed writer's input is the promotion request's contract); returns what restores the fake.
 * @param {any} fake @param {any} c
 */
function setUp(fake, c) {
  const before = fake.catalog();
  const ids = [declared.promote.capability, ...c.providers.map((/** @type {any} */ p) => p.capabilityId)];
  const row = (/** @type {string} */ id) => ({ capabilityId: id, namespaceId: 'sidefx:capabilities', definitionDigest: `sha256:${sha(`pin:${id}`)}`, name: id, scenarioCount: 1, circuitAvailable: true });
  fake.setCatalog([...(Array.isArray(before) ? before : []).filter((/** @type {any} */ r) => !ids.includes(r.capabilityId)), ...ids.map(row)]);
  fake.setDeclaredReads(declared.promote.capability, readsFor(declared.promote.capability, 4962755, { id: declared.change.contractId, schema: inline('workbench/compose/promotion-request.schema.json') }, { id: 'declared-change-receipt.v1', schema: { type: 'object', required: ['disposition'], properties: { disposition: { type: 'string' } } } }));
  c.providers.forEach((/** @type {any} */ p, /** @type {number} */ i) => fake.setDeclaredReads(p.capabilityId, readsFor(p.capabilityId, 900 + 10 * i, { id: p.input.contractId, schema: p.input.schema }, { id: p.outcome.contractId, schema: p.outcome.schema })));
  return () => {
    fake.setCatalog(before);
    for (const id of ids) fake.setDeclaredReads(id, null);
  };
}

/**
 * @param {import('./workbench-compose.js').ComposeDrive} drive
 * @returns {Promise<{orchestration: Map<string, Record<string, boolean>>, promotion: Record<string, any>[]}>}
 */
export async function driveComposition(drive) {
  const { owner, clock, b, expect, submit, postBody, stored, views } = drive;
  /** @type {Map<string, Record<string, boolean>>} */
  const orchestration = new Map();
  /** @type {Record<string, any>[]} */
  const promotion = [];
  const D = operationsCopy.runs.orchestration.derive;
  const conversations = async () => (await owner.app.content.list('workbench')).map((/** @type {any} */ r) => r.doc);
  const turnCount = async () => (await conversations()).reduce((/** @type {number} */ n, /** @type {any} */ x) => n + x.turns.length, 0);
  /** The context the last page was drawn from. */
  const drawn = () => views.last()?.ctx?.data;
  const settle = async (/** @type {string} */ label, /** @type {string} */ conversationId) => {
    for (let i = 0; i < 8; i++) {
      clock.t += (workbenchPolicy.stateCacheSeconds + 1) * 1000;
      const state = await expect(b, `${label}: poll ${i}`, paths.state(conversationId), 200);
      if (JSON.parse(state.text).turns.every((/** @type {any} */ x) => x.terminal)) return;
    }
  };
  /** Approve a turn through its rendered card. @param {string} label @param {string} conversationId @param {string} turnId */
  const approve = async (label, conversationId, turnId) => {
    const at = paths.conversation(conversationId);
    const page = await expect(b, `${label}: the conversation`, at, 200);
    const done = await submit(b, label, page, at, { intent: 'approve', turn: turnId });
    return { notice: noticeIn(done.location), page };
  };
  /** Follow a link the page renders: the first whose path and query hold every entry. @param {string} label @param {{text: string}} page @param {string} path @param {Record<string, string>} has */
  const follow = async (label, page, path, has) => {
    const href = linksIn(page.text).find((h) => {
      const u = new URL(h, 'http://page.invalid');
      return u.pathname === path && Object.entries(has).every(([k, v]) => u.searchParams.get(k) === v);
    });
    assert.ok(href, `${label}: the page links to ${path} with ${JSON.stringify(has)}`);
    return { href: /** @type {string} */ (href), page: await expect(b, label, /** @type {string} */ (href), 200) };
  };

  for (const c of compositionCases()) {
    const L = (/** @type {string} */ s) => `composition case ${c.caseId}: ${s}`;
    const restore = setUp(owner.fake, c);
    const shown = shownBy(c);
    // An independent case: the earlier cases' admissions do not count against this one's allowance; the reads are fresh.
    clock.t += 60 * 60 * 1000 + (workbenchPolicy.declarationCacheSeconds + 1) * 1000;

    // ------------------------------------------------ the objective, pursued: its run carries the case's events
    owner.fake.planRuns({ script: c.events, retained: 'complete', output: 'route', ...(shown.producer ? { target: shown.producer } : {}) });
    const home = await expect(b, L('the workbench'), paths.home(), 200);
    const started = await submit(b, L('the objective'), home, paths.home(), { intent: 'objective' }, { set: { objective: c.run.objective } });
    const pursuit = conversationIn(started.location);
    const objectiveTurn = (await conversations()).find((x) => x.conversationId === pursuit)?.turns.at(-1);
    assert.equal((await approve(L('approve the objective'), pursuit, objectiveTurn.turnId)).notice, 'admitted', L('the objective is admitted by its approval'));
    await settle(L('the pursuit'), pursuit);
    owner.fake.planRuns();
    const runId = (await conversations()).find((x) => x.conversationId === pursuit)?.turns.at(-1)?.runId;
    assert.ok(runId, L('the turn keeps its run'));
    const tab = paths.networkRun(runId);

    // ------------------------------------------------ the Orchestration tab: every card opened by its rendered link
    const conversation = await expect(b, L('the conversation'), paths.conversation(pursuit), 200);
    const opened = await follow(L("the turn's orchestration"), conversation, tab, { tab: 'orchestration' });
    /** @type {Map<number, {local?: string, capabilityId?: string}>} */
    const seen = new Map();
    const queue = [opened.href];
    const visited = new Set(queue);
    while (queue.length) {
      const href = /** @type {string} */ (queue.shift());
      const page = await expect(b, L(`the orchestration at ${href}`), href, 200);
      const o = drawn()?.run?.orchestration;
      if (!o || !['ok', 'partial'].includes(o.state)) break;
      const cards = new Map(o.cards.map((/** @type {any} */ k) => [k.key, k]));
      for (const card of o.cards.filter((/** @type {any} */ k) => k.open)) {
        for (const r of card.rows) for (const x of r.calls) {
          const reached = cards.get(String(x.cursor));
          if (page.text.includes(r.local ?? '') && (!reached || page.text.includes(reached.capabilityId))) seen.set(x.cursor, { local: r.local, capabilityId: reached?.capabilityId });
        }
      }
      for (const card of o.cards.filter((/** @type {any} */ k) => !k.open && k.inside > 0)) {
        const next = linksIn(page.text).find((h) => {
          const u = new URL(h, 'http://page.invalid');
          return u.pathname === tab && u.searchParams.get('open') === card.key && !u.searchParams.has('derive') && !u.searchParams.has('steps');
        });
        if (next && !visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    const orchestrationDrawn = shown.calls.every((x) => seen.get(x.cursor)?.local === x.local && seen.get(x.cursor)?.capabilityId === x.capabilityId);

    // ------------------------------------------------ derive: the sheet names what will be bound; the post admits nothing
    const top = await expect(b, L('the orchestration again'), paths.withQuery(tab, { tab: 'orchestration' }), 200);
    const sheet = await follow(L('the derive sheet'), top, tab, { tab: 'orchestration', derive: String(c.derive.call) });
    const offered = drawn()?.run?.orchestration?.derive;
    const sheetByReference = offered?.capabilityId === c.expect.capabilityId && String(offered.call) === String(c.derive.call) && Object.keys(offered).every((k) => ['call', 'capabilityId', 'operationId', 'local'].includes(k))
      && sheet.page.text.includes(c.expect.capabilityId) && sheet.page.text.includes(D.fromNote);
    const admissions = owner.fake.admissions.length;
    const turns = await turnCount();
    const made = await submit(b, L('derive'), sheet.page, paths.compose(), { intent: 'compose-derive', call: String(c.derive.call) }, { set: { title: c.run.objective.slice(0, workbenchPolicy.compose.titleMaxChars) } });
    assert.equal(noticeIn(made.location), 'composition-derived', L('the composition is derived'));
    const id = compositionIn(made.location);
    const at = paths.composition(id);
    let doc = (await stored()).find((d) => d.compositionId === id);
    const from = doc.candidate.derivedFrom;
    const derivedWithoutRun = owner.fake.admissions.length === admissions && (await turnCount()) === turns && doc.candidate.cards.length === 1 && doc.candidate.bindings.length === 0
      && doc.candidate.cards[0].capability.capabilityId === c.expect.capabilityId && from?.runId === runId && from.capabilityId === c.expect.capabilityId
      && (shown.bound ? from.call === shown.bound.cursor : !('call' in from)) && shown.capabilityId === c.expect.capabilityId;

    // ------------------------------------------------ compose: a second provider placed and bound, through the forms
    const one = drawn()?.operations;
    const [first, second] = c.providers;
    let operationsDrawn = same(one, [{ card: doc.candidate.cards[0].id, capabilityId: first.capabilityId, fed: 'request' }]) && made.page.text.includes(first.capabilityId);
    const hit = await expect(b, L('search the catalog'), paths.withQuery(at, { q: second.capabilityId }), 200);
    const placed = await submit(b, L('place the second provider'), hit, at, { intent: 'compose-place', capability: second.capabilityId });
    assert.equal(noticeIn(placed.location), 'card-placed', L('the second provider is placed'));
    doc = (await stored()).find((d) => d.compositionId === id);
    const [c1, c2] = doc.candidate.cards;
    const unbound = drawn()?.operations;
    const end = (/** @type {any} */ card, /** @type {string} */ role) => `${card.id}|${role}|${card.contracts.find((/** @type {any} */ k) => k.role === role).contractId}`;
    const bound = await submit(b, L('bind the first to the second'), placed.page, at, { intent: 'compose-bind', from: end(c1, 'OUTCOME') }, { set: { to: end(c2, 'INPUT') } });
    assert.equal(noticeIn(bound.location), 'bound', L('the binding is drawn'));
    const two = [{ card: c1.id, capabilityId: first.capabilityId, fed: 'request' }, { card: c2.id, capabilityId: second.capabilityId, fed: 'previous' }];
    operationsDrawn &&= same(unbound, [two[0], { ...two[1], fed: 'nothing' }]) && same(drawn()?.operations, two) && bound.page.text.includes(second.capabilityId);
    let review = await expect(b, L('review'), paths.composeReview(id), 200);
    operationsDrawn &&= drawn()?.review?.admission?.state === 'ready' && same(drawn()?.review?.admission?.operations, two) && two.every((o) => review.text.includes(o.capabilityId));

    // ------------------------------------------------ layout is not meaning
    doc = (await stored()).find((d) => d.compositionId === id);
    const digest = doc.candidate.digest;
    const moved = await postBody(b, L('move the second card'), review, at, { intent: 'compose-move', card: c2.id, x: '14', y: '3' });
    const layoutPreserves = noticeIn(moved.location) === 'card-moved' && (await stored()).find((d) => d.compositionId === id).candidate.digest === digest && same(drawn()?.operations, two);

    // ------------------------------------------------ promote: proposed, the meaning changed, refused, undone, again
    review = await expect(b, L('review, to propose'), paths.composeReview(id), 200);
    const proposed = await submit(b, L('propose promotion'), review, at, { intent: 'compose-promote' }, { set: { target: c.target, purpose: c.purpose } });
    assert.equal(noticeIn(proposed.location), 'act-proposed', L('the promotion is proposed'));
    const firstPromotion = (await stored()).find((d) => d.compositionId === id).promotion;
    const invocation = (await conversations()).find((x) => x.conversationId === firstPromotion.conversationId)?.turns.find((/** @type {any} */ t) => t.turnId === firstPromotion.turnId)?.invocation;
    const request = invocation?.body.input;
    const text = typeof request?.payload?.source === 'string' ? request.payload.source : '';
    const providers = [...text.matchAll(/^operation (\S+) uses provider (\S+)$/gm)].map((m) => [m[1], m[2]]);
    const evidence = c.events.flatMap((/** @type {any} */ e) => [e.eventId, e.payload.rootExecutionId, e.payload.invokingCellId].filter((v) => typeof v === 'string'));
    const asked = JSON.stringify(request ?? {});
    const requestByReference = invocation?.body.subject === declared.promote.capability && request?.contractId === declared.change.contractId && request?.changeKind === declared.change.changeKind
      && Object.entries(declared.change.payload).every(([k, v]) => same(request.payload[k], v))
      && same(providers, [[`${c.target}.${c1.id}`, first.capabilityId], [`${c.target}.${c2.id}`, second.capabilityId]])
      && evidence.every((v) => !asked.includes(v))
      && text.includes(JSON.stringify(first.input.schema)) && text.includes(JSON.stringify(second.outcome.schema))
      && (JSON.stringify(second.input.schema) === JSON.stringify(first.input.schema) || !text.includes(JSON.stringify(second.input.schema)));
    const verdict = evaluateDeclared(inline('workbench/compose/promotion-request.schema.json'), [request], { profile: evaluationProfile, timeoutMs: workbenchPolicy.authoring.evaluationMs });
    const requestConforms = verdict.state === 'supported' && verdict.results[0]?.valid === true;
    review = await expect(b, L('review, the promotion proposed'), paths.composeReview(id), 200);
    const sourceDrawn = drawn()?.review?.admission?.source === text && text.length > 0 && review.text.includes(`uses provider ${first.capabilityId}`);
    doc = (await stored()).find((d) => d.compositionId === id);
    const removed = await postBody(b, L('remove the second card (a change of meaning)'), review, at, { intent: 'compose-remove', at: String(doc.candidate.revision), card: c2.id });
    const stale = await approve(L('approve the promotion prepared before the change'), firstPromotion.conversationId, firstPromotion.turnId);
    const semanticEditInvalidates = noticeIn(removed.location) === 'card-removed' && stale.notice === 'conflict';
    await postBody(b, L('undo the removal'), removed.page, at, { intent: 'compose-undo', at: String((await stored()).find((d) => d.compositionId === id).candidate.revision) });
    const back = (await stored()).find((d) => d.compositionId === id);
    review = await expect(b, L('review, to propose again'), paths.composeReview(id), 200);
    const again = await submit(b, L('propose promotion again'), review, at, { intent: 'compose-promote' }, { set: { target: c.target, purpose: c.purpose } });
    const latest = (await stored()).find((d) => d.compositionId === id).promotion;
    const reproposed = noticeIn(again.location) === 'act-proposed' && latest.turnId !== firstPromotion.turnId && latest.digest === back.candidate.digest && back.candidate.digest === digest;
    owner.fake.planRuns({ given: { contractId: 'declared-change-receipt.v1', disposition: 'COMMITTED' } });
    const before = owner.fake.admissions.length;
    const admitted = await approve(L('approve the promotion'), latest.conversationId, latest.turnId);
    const promotionAdmitted = admitted.notice === 'admitted';
    await submit(b, L('approve the promotion twice'), admitted.page, paths.conversation(latest.conversationId), { intent: 'approve', turn: latest.turnId });
    const duplicateSingle = owner.fake.admissions.length === before + 1;
    await settle(L('the promotion run'), latest.conversationId);
    owner.fake.planRuns();
    review = await expect(b, L('review, the promotion answered'), paths.composeReview(id), 200);
    const finished = drawn()?.review?.admission;
    const resultDrawn = finished?.state === 'finished' && finished.disposition === 'COMMITTED' && review.text.includes('COMMITTED') && review.text.includes(c.target);

    orchestration.set(c.caseId, { orchestrationDrawn, sheetByReference, derivedWithoutRun, operationsDrawn });
    promotion.push({ caseId: c.caseId, layoutPreserves, requestByReference, requestConforms, sourceDrawn, semanticEditInvalidates, reproposed, promotionAdmitted, duplicateSingle, resultDrawn });
    restore();
    clock.t += (workbenchPolicy.declarationCacheSeconds + 1) * 1000;
  }
  return { orchestration, promotion };
}
