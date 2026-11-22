// @ts-check
/**
 * Composition by reference in the shared observation tests (docs/composition-lifecycle.md; flight frontier-composition-correction-
 * 20261116): every case of test/fixtures/composition-promotion-cases is driven through what a person sees and does, the
 * rendered pages and forms only, against the declared API fake whose run carries the case's own events (sfx-api-fake.js
 * RunPlan script): an OV3 objective approved; its turn's link to the run's Orchestration tab, every card opened by its
 * rendered link; the derive sheet (the run bar's Derive for the whole run, a card's for a call), which lists every
 * capability card the derivation places, and its post, which makes a composition with those cards and admits nothing;
 * the composer drawing the composition as derived as its chain (designs/derived-lifecycle): its operation, the calls the
 * scope made in the run, every card reached by following the rendered links that open it, and the run unread just now;
 * the first card bound to the second, then the rest of the chain, card by card, through the rendered bind forms; the
 * review, partly and wholly wired; a card moved (layout); the promotion posted with the new capability's id, its
 * authoring request assembled from the saved draft and handed to the consumer's authoring (stood in: the estate
 * database's one read and the authoring, ./workbench-compose-promotion.js promotionStandIns); the same post again
 * (nothing authored twice); the meaning changed (a post bound to the revision before it is refused) and undone; and
 * what one chain cannot declare, refused and named.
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
import { evaluateDeclared } from '../../src/lib/json-schema.js';
import { evaluationProfile } from '../../src/policy/authoring-evaluation.js';
import { canonicalDigest } from '../../src/lib/authoring.js';
import { compositionIn, linksIn, noticeIn, schemaOf } from './workbench-compose.js';
import operationsCopy from '../../src/content/workbench-operations.json' with { type: 'json' };
import composeCopy from '../../src/content/workbench-compose.json' with { type: 'json' };
import { assertSceneMarkup } from './workbench-compose-spatial.js';
import estateCopy from '../../src/content/workbench-estate.json' with { type: 'json' };

const paths = workbenchPaths(endpoints.adminWorkbench);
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
 * The declared contracts the fake estate answers for every capability a case's derivation places: the case's stated
 * providers (the first two cards), and for every other a fixture contract of its own id (an object of no members).
 * @param {any} c the case
 * @returns {Map<string, {input: {contractId: string, schema: any}, outcome: {contractId: string, schema: any}}>}
 */
export function contractsOf(c) {
  const stated = new Map(c.providers.map((/** @type {any} */ p) => [p.capabilityId, { input: p.input, outcome: p.outcome }]));
  return new Map(c.expect.capabilities.map((/** @type {string} */ id) => [id, stated.get(id) ?? { input: { contractId: `${id}-request.v1`, schema: { type: 'object', additionalProperties: false, properties: {} } }, outcome: { contractId: `${id}.v1`, schema: { type: 'object' } } }]));
}

/**
 * What the estate database's one read answers for a case's capabilities (src/server/workbench/estate-database.js
 * contracts): each one's root scenario and contracts, and the digests of its document and its provider declaration.
 * @param {any} c the case
 * @returns {Map<string, import('../../src/lib/composition-request.js').Declared>}
 */
export function declaredOf(c) {
  return new Map([...contractsOf(c)].map(([id, k]) => [id, {
    disposition: /** @type {const} */ ('read'), documentDigest: `sha256:${sha(`document:${id}`)}`, rootScenarioId: id,
    input: { contractId: k.input.contractId, schema: k.input.schema }, output: { contractId: k.outcome.contractId, schema: k.outcome.schema },
    providerDigest: `sha256:${sha(`provider:${id}`)}`,
  }]));
}

/**
 * The estate database and the consumer's authoring as the composer's promotion reaches them, stood in: the one read
 * answers what setReads was handed; a target is found once authored; authoring keeps every request it is handed and
 * answers declared.
 */
export function promotionStandIns() {
  /** @type {Map<string, any>} */
  let reads = new Map();
  /** @type {any[]} */
  const requests = [];
  const authored = new Set();
  const target = { server: 'estate-sql.example.test', database: 'sidefx', signIn: 'entra' };
  const estateDatabase = {
    configured: true,
    target,
    compile: async () => ({ disposition: 'not-configured' }),
    declare: async () => ({ disposition: 'not-configured' }),
    status: async (/** @type {string} */ capabilityId) => (authored.has(capabilityId) ? { disposition: 'found', capabilityId, capabilityVersion: 1, isMcpTooling: null, change: null } : { disposition: 'not-found', capabilityId }),
    contracts: async (/** @type {readonly string[]} */ ids) => ({ disposition: 'read', capabilities: new Map([...new Set(ids)].map((id) => [id, reads.get(id) ?? { disposition: 'not-declared', providerDigest: null }])) }),
  };
  const estateAuthoring = {
    configured: true,
    target,
    author: async (/** @type {any} */ request) => {
      requests.push(structuredClone(request));
      authored.add(request.capabilityId);
      return { disposition: 'declared', capabilityId: request.capabilityId, capabilityPk: 1, capabilityVersionPk: requests.length, documentDigest: `sha256:${sha(JSON.stringify(request))}`, providers: request.providers.map((/** @type {any} */ p) => p.providerId), operations: [], ports: [] };
    },
  };
  return { estateDatabase, estateAuthoring, requests, setReads: (/** @type {Map<string, any>} */ m) => { reads = m; } };
}

/**
 * What the case's events show, computed here, independently of src/lib/run-calls.js: every call in cursor order with its
 * parent call, the operation that made it (its local name in its caller) and the capability it reached; the run's own
 * capability; and what a derivation of the case's scope places: every capability that ran in the scope, each once, in
 * the order it first ran (the whole run: its own capability, then every capability it called; a call: it and every call
 * inside it).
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
  const key = c.derive.call;
  /** @type {typeof calls} */
  let scope = calls;
  if (key !== 'root') {
    const inside = new Set([key]);
    scope = calls.filter((x) => (x.cursor === key || (x.parent !== null && inside.has(x.parent)) ? (inside.add(x.cursor), true) : false));
  }
  // Every capability that ran in the scope, once, in the order it first ran: the whole run's own capability first.
  const placed = [...new Set([...(key === 'root' ? [root] : []), ...scope.map((x) => x.capabilityId)])];
  const start = key === 'root' ? undefined : calls.find((x) => x.cursor === key);
  return { root, calls, scope, placed, capabilityId: start ? start.capabilityId : root, call: start?.cursor };
}

/**
 * The catalog rows and declared reads the case needs, added to the fake (the person's own catalog lists every capability
 * a card pins, CC3); returns what restores the fake.
 * @param {any} fake @param {any} c
 */
function setUp(fake, c) {
  const before = fake.catalog();
  const contracts = contractsOf(c);
  const ids = [...contracts.keys()];
  const row = (/** @type {string} */ id) => ({ capabilityId: id, namespaceId: 'sidefx:capabilities', definitionDigest: `sha256:${sha(`pin:${id}`)}`, name: id, scenarioCount: 1, circuitAvailable: true });
  fake.setCatalog([...(Array.isArray(before) ? before : []).filter((/** @type {any} */ r) => !ids.includes(r.capabilityId)), ...ids.map(row)]);
  [...contracts].forEach(([id, k], i) => fake.setDeclaredReads(id, readsFor(id, 900 + 10 * i, { id: k.input.contractId, schema: k.input.schema }, { id: k.outcome.contractId, schema: k.outcome.schema })));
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

  /** The cases whose Spatial view drew an operation on a port no kind names. */
  let unrepresented = 0;
  for (const c of compositionCases()) {
    const L = (/** @type {string} */ s) => `composition case ${c.caseId}: ${s}`;
    const restore = setUp(owner.fake, c);
    const shown = shownBy(c);
    const contracts = contractsOf(c);
    // An independent case: the earlier cases' admissions do not count against this one's allowance; the reads are fresh.
    clock.t += 60 * 60 * 1000 + (workbenchPolicy.declarationCacheSeconds + 1) * 1000;

    // ------------------------------------------------ the objective, pursued: its run carries the case's events
    owner.fake.planRuns({ script: c.events, retained: 'complete' });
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

    // ------------------------------------------------ derive: the sheet lists every card; the post admits nothing
    const top = await expect(b, L('the orchestration again'), paths.withQuery(tab, { tab: 'orchestration' }), 200);
    const sheet = await follow(L('the derive sheet'), top, tab, { tab: 'orchestration', derive: String(c.derive.call) });
    const offered = drawn()?.run?.orchestration?.derive;
    const sheetByReference = same(offered?.capabilities, c.expect.capabilities) && same(shown.placed, c.expect.capabilities) && offered?.capabilityId === c.expect.capabilityId
      && String(offered.call) === String(c.derive.call) && Object.keys(offered).every((k) => ['call', 'capabilityId', 'operationId', 'local', 'capabilities', 'wiring', 'title'].includes(k))
      && c.expect.capabilities.every((/** @type {string} */ id) => sheet.page.text.includes(id)) && sheet.page.text.includes(D.fromNote);
    // How it will be wired, said before deriving (option C; designs/derived-lifecycle): the scope's capability takes the
    // input, every other capability inside it; the title is the objective the run was asked (for the whole run).
    const askedTitle = c.derive.call === 'root' ? c.run.objective.replace(/\s+/g, ' ').trim().slice(0, workbenchPolicy.compose.titleMaxChars) : c.expect.capabilityId;
    const held = c.expect.capabilities.length - 1;
    const sheetWired = offered?.wiring?.takes === c.expect.capabilityId && offered.wiring.inside === held && offered.title === askedTitle
      && sheet.page.text.includes(D.wired) && sheet.page.text.includes(D.takesTag) && sheet.page.text.includes(D.takes.replaceAll('{card}', offered.wiring.card))
      && (held === 0 || sheet.page.text.includes(D.insideTag.replaceAll('{card}', offered.wiring.card)));
    const admissions = owner.fake.admissions.length;
    const turns = await turnCount();
    const made = await submit(b, L('derive'), sheet.page, paths.compose(), { intent: 'compose-derive', call: String(c.derive.call) }, { set: { title: c.run.objective.slice(0, workbenchPolicy.compose.titleMaxChars) } });
    assert.equal(noticeIn(made.location), 'composition-derived', L('the composition is derived'));
    const id = compositionIn(made.location);
    const at = paths.composition(id);
    /** The composer's page as derived, as drawn. */
    const composed = drawn();
    let doc = (await stored()).find((d) => d.compositionId === id);
    const from = doc.candidate.derivedFrom;
    const cards = doc.candidate.cards;
    const [c1, c2] = cards;
    // Wired as the run was (docs/composition-lifecycle.md 2.3, option C): the scope's own card first, every other inside it.
    const derivedWithoutRun = owner.fake.admissions.length === admissions && (await turnCount()) === turns
      && same(cards.map((/** @type {any} */ k) => k.capability.capabilityId), c.expect.capabilities) && doc.candidate.bindings.length === 0
      && !('within' in c1) && cards.slice(1).every((/** @type {any} */ k) => k.within === c1.id)
      && from?.runId === runId && from.capabilityId === c.expect.capabilityId && (shown.call === undefined ? !('call' in from) : from.call === shown.call);

    const deriveSheetWired = sheetWired && offered.wiring.card === c1.id;

    // ------------------------------------------------ the chain (option C; designs/derived-lifecycle): drawn as it calls
    const chain = composed?.chain;
    const m = chain?.metrics;
    /** @type {Map<string, string>} the composition's card for a capability */
    const cardOfCap = new Map();
    for (const k of cards) if (!cardOfCap.has(k.capability.capabilityId)) cardOfCap.set(k.capability.capabilityId, k.id);
    const scopeCalls = shown.calls.filter((x) => x.parent === (shown.call ?? null)).sort((p, q) => p.cursor - q.cursor);
    const rowsOf = (/** @type {any} */ ch, /** @type {string} */ section) => (ch?.composition?.rows ?? []).filter((/** @type {any} */ r) => r.section === section);
    const boxOf = (/** @type {string} */ key) => chain?.cards?.find((/** @type {any} */ k) => k.key === key)?.box;
    // Every link starts on its row and ends on its box's head.
    const anchored = Boolean(m) && (chain?.links ?? []).every((/** @type {any} */ l) => {
      const from = l.from === 'composition' ? chain.composition.box : boxOf(l.from);
      const to = boxOf(l.to);
      return from && to && l.x1 === from.x + from.w && l.y1 === from.y + m.head + l.row * m.row + m.row / 2 && l.x2 === to.x && l.y2 === to.y + m.head / 2;
    });
    const insideRows = rowsOf(chain, 'inside');
    const chainDrawn = chain?.state === 'ok' && !('canvas' in (composed ?? {})) && anchored
      && same(rowsOf(chain, 'operations'), [{ section: 'operations', position: 1, card: c1.id, capabilityId: c1.capability.capabilityId, fed: 'request', pinned: true }])
      && insideRows.length > 0 && insideRows.every((/** @type {any} */ r, /** @type {number} */ i) => r.within === c1.id && (i === 0 || insideRows[i - 1].cursor < r.cursor)
        && made.page.text.includes(r.local ?? '') && made.page.text.includes(r.card ?? r.capabilityId));
    // The rows equal an independent walk of the case's events: the scope's calls, by cursor, what made and what they reached.
    const chainFromRun = same(insideRows.map((/** @type {any} */ r) => [r.cursor, r.local ?? '', r.capabilityId, r.card]), scopeCalls.map((x) => [x.cursor, x.local, x.capabilityId, cardOfCap.get(x.capabilityId)]));
    // Every card drawn: by a row, or by following the rendered links that open the card whose call holds it.
    const reached = new Set();
    const pending = [at];
    const followed = new Set(pending);
    while (pending.length) {
      const href = /** @type {string} */ (pending.shift());
      const page = await expect(b, L(`the chain at ${href}`), href, 200);
      const boxes = drawn()?.chain?.cards ?? [];
      for (const k of boxes) if (k.card) reached.add(k.card);
      for (const k of boxes.filter((/** @type {any} */ x) => x.opens && !x.open)) {
        const next = linksIn(page.text).find((h) => {
          const u = new URL(h, 'http://page.invalid');
          return u.pathname === at && u.searchParams.get('card') === k.card;
        });
        if (next && !followed.has(next)) {
          followed.add(next);
          pending.push(next);
        }
      }
    }
    const everyCardReached = cards.every((/** @type {any} */ k) => reached.has(k.id));
    // The run unread just now: the chain from the composition alone, said so; nothing refused.
    clock.t += (workbenchPolicy.declarationCacheSeconds + 1) * 1000;
    owner.fake.eventsUnavailable(runId, true);
    const unreadPage = await expect(b, L('the chain, its run unread just now'), at, 200);
    const unread = drawn();
    // The same composition in Spatial (?view=spatial; docs/estate-engineering-plan.md), its run unread just now: every board says its circuit was not read, no link is drawn,
    // and each card is a link to its inspector with the view kept, so a pick needs no script.
    const spatialUnread = await expect(b, L('the Spatial view, its run unread just now'), paths.withQuery(at, { view: 'spatial' }), 200);
    const cardLinks = (/** @type {string} */ text) => linksIn(text).map((h) => new URL(h, 'http://page.invalid')).filter((u) => u.pathname === at && u.searchParams.get('view') === 'spatial');
    assert.ok(drawn()?.view === 'spatial' && !('canvas' in drawn()) && !('chain' in drawn()) && drawn().spatial.run.state === 'unread' && drawn().spatial.links.length === 0
      && drawn().spatial.cards.every((/** @type {any} */ k) => k.circuit.state === 'not-read') && spatialUnread.text.includes(estateCopy.circuitUnread)
      && cards.every((/** @type {any} */ k) => cardLinks(spatialUnread.text).some((u) => u.searchParams.get('card') === k.id)), L('Spatial, its run unread: not-read boards, no links, each card a link to its inspector'));
    assertSceneMarkup(spatialUnread.text, drawn().spatial, L('Spatial, its run unread'));
    owner.fake.eventsUnavailable(runId, false);
    const chainUnread = unread?.chain?.state === 'run-unread' && !('canvas' in (unread ?? {}))
      && same(rowsOf(unread.chain, 'inside').map((/** @type {any} */ r) => [r.within, r.card]), cards.slice(1).map((/** @type {any} */ k) => [c1.id, k.id]))
      && unreadPage.text.includes(composeCopy.chain.unread.replaceAll('{card}', c1.id));
    clock.t += (workbenchPolicy.declarationCacheSeconds + 1) * 1000;
    // Spatial, its run read: the scene's cards are the composition's, in its order, each a link to its inspector; with the labels on (not the default) the link to turn them on keeps the selection.
    const spatialRead = await expect(b, L('the Spatial view'), paths.withQuery(at, { view: 'spatial', card: c2?.id, labels: 'on' }), 200);
    const scene = drawn()?.spatial;
    assert.ok(scene?.run.state === 'read' && scene.run.runId === runId && same(scene.cards.map((/** @type {any} */ k) => k.id), cards.map((/** @type {any} */ k) => k.id))
      && scene.labels === true && scene.selection.card === c2?.id && same(scene.layout.positions.map((/** @type {any} */ p) => p.card).sort(), cards.map((/** @type {any} */ k) => k.id).sort())
      && cards.every((/** @type {any} */ k) => cardLinks(spatialRead.text).some((u) => u.searchParams.get('card') === k.id && u.searchParams.get('labels') === 'on')), L('Spatial, its run read: the composition’s cards, labels on, each card a link keeping the view'));
    // A card placed from the catalog after the derivation stands in the grid, inside no plate, and the run never executed it: its board says
    // its circuit was not read, the rest of the scene is as the run drew it. Placed for this look only, then undone.
    const placeable = /** @type {any[]} */ (owner.fake.catalog()).find((r) => typeof r.definitionDigest === 'string' && !cards.some((/** @type {any} */ k) => k.capability.capabilityId === r.capabilityId));
    assert.ok(placeable, L('the catalog holds a capability the composition does not'));
    const placed = await postBody(b, L('place a card from the catalog'), spatialRead, at, { intent: 'compose-place', at: String((await stored()).find((d) => d.compositionId === id).candidate.revision), capability: placeable.capabilityId, namespace: placeable.namespaceId });
    assert.equal(noticeIn(placed.location), 'card-placed', L('the card is placed'));
    const lateRes = await expect(b, L('the Spatial view, a card placed from the catalog'), paths.withQuery(at, { view: 'spatial' }), 200);
    const late = drawn()?.spatial;
    assertSceneMarkup(lateRes.text, late, L('Spatial, a card placed from the catalog'));
    const latest = late?.cards.at(-1);
    assert.ok(late?.run.state === 'read' && late.cards.length === scene.cards.length + 1 && latest?.capabilityId === placeable.capabilityId && !('within' in latest)
      && latest.circuit.state === 'not-read' && latest.calls === 0 && late.layout.positions.length === late.cards.length
      && late.cards.slice(0, -1).every((/** @type {any} */ k, /** @type {number} */ i) => k.id === scene.cards[i].id && k.circuit.state === scene.cards[i].circuit.state)
      && late.links.every((/** @type {any} */ l) => l.to.card !== latest.id && l.from.card !== latest.id), L('Spatial, a card placed from the catalog: its circuit not read, no call touches it'));
    const undone = await submit(b, L('undo the placement'), placed.page, at, { intent: 'compose-undo' });
    assert.ok(noticeIn(undone.location), L('the placement is undone'));
    // A port no machine kind names is drawn as a machine not yet represented that names it, never as another kind (consumer stability C11): a fixture
    // sets one operation's port to one no kind names, as the observation run does for a state the fake run cannot reach, and the page says so.
    const circuited = scene.cards.find((/** @type {any} */ k) => k.circuit.state === 'read');
    if (circuited) {
      const unnamed = 'unrepresented-machine-port.v1';
      const patched = structuredClone(scene);
      const target = patched.cards.find((/** @type {any} */ k) => k.id === circuited.id).circuit.scenarios[0].operations[0];
      target.kind = unnamed;
      views.set({ label: 'a port no kind names', key: 'workbench-compose', data: { spatial: patched } });
      const said = await expect(b, L('the Spatial view, an operation on a port no kind names'), paths.withQuery(at, { view: 'spatial' }), 200);
      views.set(null);
      assertSceneMarkup(said.text, patched, L('Spatial, an operation on a port no kind names'));
      assert.ok(said.text.includes(estateCopy.notRepresented.replace('{port}', unnamed)), L('the machine not yet represented names its port'));
      unrepresented += 1;
    }
    assertSceneMarkup(spatialRead.text, scene, L('Spatial, its run read'));
    let noGrid = Boolean(chain) && !('canvas' in (composed ?? {}));

    // ------------------------------------------------ as derived: one operation, and the review ready (nothing to do)
    const asDerived = [{ card: c1.id, capabilityId: c1.capability.capabilityId, fed: 'request' }];
    // The cards inside the scope's card, counted under the operations, in the copy's words.
    const insideSaid = (held === 1 ? composeCopy.promotion.insideOne : composeCopy.promotion.inside).replaceAll('{count}', String(held)).replaceAll('{card}', c1.id);
    let operationsDrawn = same(drawn()?.operations, asDerived) && same(drawn()?.inside, [{ card: c1.id, count: held }]) && made.page.text.includes(insideSaid)
      && c.expect.capabilities.every((/** @type {string} */ x) => made.page.text.includes(x));
    let review = await expect(b, L('review, as derived'), paths.composeReview(id), 200);
    operationsDrawn &&= drawn()?.review?.admission?.state === 'ready' && same(drawn()?.review?.admission?.operations, asDerived) && review.text.includes(insideSaid) && review.text.includes('name="target"');

    // ------------------------------------------------ layout is not meaning
    const digest = doc.candidate.digest;
    const moved = await postBody(b, L('move the second card'), review, at, { intent: 'compose-move', card: c2.id, x: '30', y: '20' });
    const layoutPreserves = noticeIn(moved.location) === 'card-moved' && (await stored()).find((d) => d.compositionId === id).candidate.digest === digest && same(drawn()?.operations, asDerived);

    // ------------------------------------------------ promote as derived: the request, assembled from the saved draft, authored
    const reads = declaredOf(c);
    drive.promotion.setReads(reads);
    review = await expect(b, L('review, to promote'), paths.composeReview(id), 200);
    const authored = drive.promotion.requests.length;
    const promoted = await submit(b, L('promote'), review, at, { intent: 'compose-promote' }, { set: { target: c.target } });
    const request = drive.promotion.requests.length === authored + 1 ? drive.promotion.requests.at(-1) : null;
    const asked = JSON.stringify(request ?? {});
    const evidence = c.events.flatMap((/** @type {any} */ e) => [e.eventId, e.payload.rootExecutionId, e.payload.invokingCellId].filter((v) => typeof v === 'string'));
    const scopeK = /** @type {any} */ (contracts.get(c1.capability.capabilityId));
    const requestByReference = request !== null
      // the scope's own card its one operation: one that names its capability and forms its request, one that calls it; the answer
      && same(request.flow.map((/** @type {any} */ f) => [f.op, f.providerId ?? null]), [[`${c1.id}-request`, null], [c1.id, c1.capability.capabilityId], ['answer', null]])
      && JSON.stringify(request.flow[0]?.port ?? {}).includes(JSON.stringify(c1.capability.capabilityId))
      // its capability once, as a provider named by the digest of its declaration
      && same(request.providers, [{ providerId: c1.capability.capabilityId, definitionDigest: /** @type {any} */ (reads.get(c1.capability.capabilityId)).providerDigest }])
      && same(request.contracts.input, { id: scopeK.input.contractId, schema: scopeK.input.schema })
      && same(request.contracts.output, { id: scopeK.outcome.contractId, schema: scopeK.outcome.schema })
      && request.feature.intent === doc.title
      && evidence.every((v) => !asked.includes(v));
    const verdict = evaluateDeclared(inline('workbench/estate-authoring-request.schema.json'), [request], { profile: evaluationProfile, timeoutMs: workbenchPolicy.authoring.evaluationMs });
    const requestConforms = verdict.state === 'supported' && verdict.results[0]?.valid === true;
    doc = (await stored()).find((d) => d.compositionId === id);
    const record = doc.promotion;
    const promotionDeclared = noticeIn(promoted.location) === 'promotion-declared' && record?.route === 'estate-database' && record.state === 'declared'
      && record.target?.capabilityId === c.target && record.revision === doc.candidate.revision && record.digest === doc.candidate.digest
      && request !== null && record.requestDigest === canonicalDigest(request) && typeof record.documentDigest === 'string' && Number.isInteger(record.capabilityVersion);
    review = await expect(b, L('review, declared'), paths.composeReview(id), 200);
    const resultDrawn = drawn()?.review?.admission?.state === 'declared' && drawn()?.review?.admission?.stale === false && review.text.includes(c.target);
    const again = await postBody(b, L('promote the same revision again (a post the page does not offer)'), review, at, { intent: 'compose-promote', at: String(doc.candidate.revision), digest: doc.candidate.digest, target: c.target });
    const duplicateSingle = noticeIn(again.location) === 'already-declared' && drive.promotion.requests.length === authored + 1;

    // ------------------------------------------------ a change of meaning refuses a post bound to the revision before it
    const before = doc.candidate;
    const removed = await postBody(b, L('remove the last card (a change of meaning)'), again.page, at, { intent: 'compose-remove', at: String(before.revision), card: cards.at(-1).id });
    const stalePost = await postBody(b, L('promote the revision before the change'), removed.page, at, { intent: 'compose-promote', at: String(before.revision), digest: before.digest, target: c.target });
    const semanticEditInvalidates = noticeIn(removed.location) === 'card-removed' && noticeIn(stalePost.location) === 'conflict' && drive.promotion.requests.length === authored + 1;
    await postBody(b, L('undo the removal'), stalePost.page, at, { intent: 'compose-undo', at: String((await stored()).find((d) => d.compositionId === id).candidate.revision) });

    // ------------------------------------------------ customized: the scope's card removed, the cards inside it are its own
    const inspected = await expect(b, L('the scope’s own card, inspected'), paths.withQuery(at, { card: c1.id }), 200);
    const freed = await submit(b, L('remove the scope’s own card'), inspected, at, { intent: 'compose-remove', card: c1.id });
    assert.equal(noticeIn(freed.location), 'card-removed', L('the scope’s own card is removed'));
    // No card inside another any more: the grid, and no chain.
    noGrid &&= 'canvas' in (drawn() ?? {}) && !('chain' in (drawn() ?? {}));
    doc = (await stored()).find((d) => d.compositionId === id);
    const own = doc.candidate.cards;
    const ownOps = (/** @type {Record<string, string>} */ fed) => own.map((/** @type {any} */ k, /** @type {number} */ i) => ({ card: k.id, capabilityId: k.capability.capabilityId, fed: fed[k.id] ?? (i === 0 ? 'request' : 'nothing') }));
    operationsDrawn &&= same(own.map((/** @type {any} */ k) => k.id), cards.slice(1).map((/** @type {any} */ k) => k.id)) && own.every((/** @type {any} */ k) => !('within' in k)) && same(drawn()?.operations, ownOps({}));
    review = await expect(b, L('review, the calls not wired yet'), paths.composeReview(id), 200);
    // Cards after the first take nothing yet: the review names them and offers no promotion.
    operationsDrawn &&= drawn()?.review?.admission?.state === 'unfed' && same(drawn()?.review?.admission?.cards, own.slice(1).map((/** @type {any} */ k) => k.id)) && !review.text.includes('name="target"');
    // Each card takes what the card before it answers, through the rendered bind forms.
    const end = (/** @type {any} */ card, /** @type {string} */ role) => `${card.id}|${role}|${card.contracts.find((/** @type {any} */ k) => k.role === role).contractId}`;
    let page = freed.page;
    for (let i = 1; i < own.length; i++) {
      const next = await submit(b, L(`bind card ${i} to card ${i + 1}`), page, at, { intent: 'compose-bind', from: end(own[i - 1], 'OUTCOME') }, { set: { to: end(own[i], 'INPUT') } });
      assert.equal(noticeIn(next.location), 'bound', L(`card ${i + 1} is wired`));
      page = next.page;
    }
    const wired = ownOps(Object.fromEntries(own.slice(1).map((/** @type {any} */ k) => [k.id, 'previous'])));
    operationsDrawn &&= same(drawn()?.operations, wired);
    review = await expect(b, L('review, wired'), paths.composeReview(id), 200);
    // Declared before as derived: the review draws that declaration as stale and offers the promotion of this one.
    operationsDrawn &&= drawn()?.review?.admission?.state === 'declared' && drawn()?.review?.admission?.stale === true && same(drawn()?.review?.admission?.operations, wired)
      && own.every((/** @type {any} */ k) => review.text.includes(k.capability.capabilityId)) && review.text.includes('name="target"');

    // ------------------------------------------------ what one chain cannot declare is refused, named
    const composer = await expect(b, L('the composition, to bind the first card to the third'), at, 200);
    const [o1, , o3] = own;
    const fanned = await submit(b, L('bind the first card to the third'), composer, at, { intent: 'compose-bind', from: end(o1, 'OUTCOME') }, { set: { to: end(o3, 'INPUT') } });
    const spread = (await stored()).find((d) => d.compositionId === id);
    // The first card now feeds two and the third is fed by two: every binding from the one or into the other is named.
    const named = spread.candidate.bindings.filter((/** @type {any} */ x) => x.from.card === o1.id || x.to.card === o3.id).map((/** @type {any} */ x) => x.id).sort((/** @type {string} */ p, /** @type {string} */ q) => Number(p.slice(1)) - Number(q.slice(1)));
    const composerSays = same(drawn()?.undeclarable, named) && !('operations' in (drawn() ?? {}));
    review = await expect(b, L('review, bindings one chain cannot declare'), paths.composeReview(id), 200);
    const reviewSays = drawn()?.review?.admission?.state === 'undeclarable' && same(drawn()?.review?.admission?.bindings, named) && named.every((x) => review.text.includes(x))
      && !review.text.includes('name="target"');
    const refusedPost = await postBody(b, L('promote what one chain cannot declare (a post its page does not offer)'), fanned.page, at, { intent: 'compose-promote', at: String(spread.candidate.revision), digest: spread.candidate.digest, target: c.target });
    const kept = (await stored()).find((d) => d.compositionId === id).promotion;
    const undeclarableRefused = noticeIn(fanned.location) === 'bound' && named.length === 3 && composerSays && reviewSays && noticeIn(refusedPost.location) === 'undeclarable'
      && kept.state === 'declared' && kept.requestedAt === record.requestedAt && drive.promotion.requests.length === authored + 1;

    orchestration.set(c.caseId, { orchestrationDrawn, sheetByReference, derivedWithoutRun, operationsDrawn, deriveSheetWired, chainDrawn, chainFromRun, everyCardReached, noGrid, chainUnread });
    promotion.push({ caseId: c.caseId, layoutPreserves, requestByReference, requestConforms, promotionDeclared, resultDrawn, duplicateSingle, semanticEditInvalidates, undeclarableRefused });
    restore();
    clock.t += (workbenchPolicy.declarationCacheSeconds + 1) * 1000;
  }
  assert.ok(unrepresented > 0, 'a case drew an operation on a port no kind names');
  return { orchestration, promotion };
}
