// @ts-check
/**
 * The workbench's machinery and programs in the observation tests (docs/gcp-integration-plan.md M1, M2, R1-R3): the network's
 * tabs, Providers and Service levels, a project's program board and its After the MVP tab. Agent C's hook file,
 * wired into both observation runs by the foundation:
 *
 *   renderWorkbenchProgramPages  every page state, through the real app, for G2 and the rendered-classes contract
 *                                (real-app.js)
 *   observeWorkbenchProgram      for the contract observation tests (observe.js): the page contexts, every post the rendered
 *                                forms make (workbench/input/*), the workbench query on every redirect and link
 *                                (query/workbench), every stored conversation (workbench/conversation) and kept
 *                                decision (workbench/query-capture), every admission body of the decision action and
 *                                every decision the fake API delivered, every board's claims (observed/consumer-
 *                                program-authority), every claim proven in place against the delivery its binding
 *                                names (observed/consumer-decision-delivery, test/helpers/consumer-delivery.js), every
 *                                decision case joined to what the consumer kept and showed (observed/consumer-
 *                                decision-cases), and every log line
 *
 * States: the network's tabs with and without the operations role; Providers not read yet (a viewer who can read),
 * and unreadable (needs-identity: a viewer without a SideFX session; disabled: SideFX sign-in off); Service levels
 * (no-capability) and its 403. The program's board (track PA, docs/consumer-stability-audit.md F02, C05/C09/C10): the
 * board computes no progression and no assessment. Nothing started and no decision: no unit is chosen and no composer
 * is offered; a unit chosen by its Start link (?unit=) is started from the board's composer (its refusals too: blank,
 * too long, a form left open too long); then the viewer's own conversations for units in every phase (from the
 * conversation contract's example), every unit of the second demonstration completed, and still nothing done or
 * answered (a completed run decides nothing). The estate's decisions arrive through the established transport: the
 * board asks (a proposed turn of the declared action program-decision, which the observation tests' policy declares and the
 * shipped one does not), the person approves it on its card, the fake API admits it and its run delivers the estate's
 * answer, and the service keeps what it accepts and the board displays it with receipts and bindings. The answers are the
 * JSON case documents of test/fixtures/decision-cases/ (workbench/decision-case), delivered in file order by one generic
 * loop: nothing issued; a revision that keeps the second demonstration in progress although every one of its runs
 * completed; the inspection's counterexample, an answer holding only unrelated diagnostic fields, which must be refused;
 * and a revision that decides the demonstration done, answers its question and names the next unit, which the composer
 * then starts. What each case must lead to is its own expect, decided by observed/consumer-decision-cases. So units, demonstrations, questions and decisions show
 * every state the view contract allows (the observation run asserts it). An owner's unit named (no composer); on the shipped
 * policy the decision is not declared and nothing is offered; a viewer who can't run (break-glass, sign-in off). After
 * the MVP; every other program's board and After tab, and a program that declares nothing after its first goal (PG1).
 * A viewer without the project's roles: 404 on the project's routes, and a move into it refused.
 *
 * Provider states that need a stored inspection (read by the viewer, by someone else, kept truncated, an empty
 * result set, no result sets) render from fixtures: the real app's own page context for the Providers tab, with its
 * providers block replaced by machinery.providersOf over the stored-inspection contract's example (the store holds
 * inspections once the capture lands, agent A), asserted against page-context before it renders.
 *
 * Inputs come from contract examples, content, policy and the rendered forms, never typed by hand. Nothing these
 * pages do admits a run but an approval on a card, and nothing reads an inspection (GD10, X2); the observation run asserts it
 * against the fake API.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT_DIR } from '../../src/config.js';
import { defaultViewLoader } from '../../src/app.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { httpPolicy } from '../../src/policy/http.js';
import { sfxApiPolicy } from '../../src/policy/sfx-api.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { readQuery } from '../../src/lib/validate.js';
import { schemas as querySchemas, validators as queryValidators } from '../../src/generated/query.js';
import { workbenchProjects, workbenchPrograms, workbenchProviders } from '../../src/content/workbench.js';
import { providersOf } from '../../src/server/workbench/machinery.js';
import fs from 'node:fs';
import { assertContract, contractId, contractValidator } from './contracts.js';
import { BREAK_GLASS_PASSWORD, bootIdentity, breakGlassAuth, sessionCookie, signIn } from './identity.js';
import { FORM_HEADERS, startApp } from './server-harness.js';
import { workbenchForm, workbenchForms } from './workbench-forms.js';
import { bindingObservation, valueAt } from './consumer-delivery.js';

const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const paths = workbenchPaths(endpoints.adminWorkbench);
const COOKIE = sfxApiPolicy.session.cookie.name;
/** The observation run's clock (UTC mid-day, so the sidebar's date groups are stable). */
const START = Date.parse('2026-11-12T12:00:00.000Z');
const MINUTE = 60_000;

/** @param {string} file */
const schemaOf = (file) => /** @type {any} */ (contractValidator().getSchema(contractId(file)))?.schema;
const CONVERSATION = schemaOf('workbench/conversation.schema.json');
const TURN = CONVERSATION.$defs.turn.properties;
const DEFS = schemaOf('workbench/defs.schema.json').$defs;
const PROGRAM_VIEW = schemaOf('workbench/view.schema.json').$defs.program.properties;
/** @type {string[]} */ const PHASES = DEFS.phase.enum;
/** @type {string[]} */ const UNIT_STATES = schemaOf('workbench/view.schema.json').$defs.unitState.enum;
/** @type {string[]} */ const DEMONSTRATION_STATES = PROGRAM_VIEW.demonstrations.items.properties.state.enum;
/** @type {string[]} */ const QUESTION_STATES = PROGRAM_VIEW.questions.items.properties.state.enum;
const DECISION_VIEW = schemaOf('workbench/view.schema.json').$defs.programDecision.properties;
/** @type {string[]} */ const DECISION_STATES = DECISION_VIEW.state.enum;
/** @type {string[]} */ const QUERY_STATES = DECISION_VIEW.query.properties.state.enum;
/** The declared action that asks the estate for a program's decision: the one the policy contract permits keeping program. */
const POLICY_ACTIONS = schemaOf('policy/workbench.schema.json').properties.actions.properties;
const DECISION_ACTION = /** @type {string} */ (Object.keys(POLICY_ACTIONS).find((id) => POLICY_ACTIONS[id].properties.keeps?.const === 'program'));
/** Its admission body contract, and the capability that body names. */
const DECISION_BODY = `external/sfx-api/action-${DECISION_ACTION}.schema.json`;
const DECISION_SUBJECT = schemaOf(DECISION_BODY).properties.subject.const;
/** The estate unit's outcome contract: what an approved decision run delivers when a case expects it to be accepted. */
const DECISION_READ = 'external/sfx-estate/program-decision-read.schema.json';
/** Where a decision read carries its record (workbench/program-decision recordAt): the one place the consumer reads it. */
const RECORD_AT = /** @type {string} */ (schemaOf('workbench/program-decision.schema.json').$defs.recordAt.const);
/** Where the established output read's answer (external/sfx-api/output) names its run and carries the run's outcome. */
const OUTPUT = schemaOf('external/sfx-api/output.schema.json');
const [RUN_AT, OUTCOME_AT] = ['runId', 'output'].map((member) => {
  assert.ok(OUTPUT.required?.includes(member), `the output read's answer contract requires ${member}`);
  return `/${member}`;
});
/** The decision cases (workbench/decision-case), in file order: data, so a new case is a JSON file and no code. */
const CASES_DIR = path.join(ROOT_DIR, 'test', 'fixtures', 'decision-cases');
const DECISION_CASES = fs
  .readdirSync(CASES_DIR)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => {
    const doc = JSON.parse(fs.readFileSync(path.join(CASES_DIR, f), 'utf8'));
    assertContract(contractId('workbench/decision-case.schema.json'), doc, `decision case ${f}`);
    return doc;
  });
/** The established admission and run output read (policy/sfx-api), where the receipts' deliveries are found. */
const ADMISSION_PATH = sfxApiPolicy.prefix + sfxApiPolicy.operations.admitRun.path;
const outputPath = (/** @type {string} */ runId) => sfxApiPolicy.prefix + sfxApiPolicy.operations.readRunOutput.path.replace('{runId}', runId);

/**
 * The owner's workbench policy in this observation tests: the shipped file with the decision action declared as the policy contract
 * pins it (each member const; the U8 precedent), proven against the policy contract like the shipped file. The shipped
 * file declares none, so on it every board says not declared.
 * @returns {import('../../src/policy/workbench.js').WorkbenchPolicy}
 */
function decisionPolicy() {
  const pinned = Object.fromEntries(Object.entries(POLICY_ACTIONS[DECISION_ACTION].properties).map(([k, v]) => [k, /** @type {any} */ (v).const]));
  const policy = { ...structuredClone(workbenchPolicy), actions: { ...workbenchPolicy.actions, [DECISION_ACTION]: /** @type {any} */ (pinned) } };
  assertContract(contractId('policy/workbench.schema.json'), { $schema: '../../contracts/editor/policy/workbench.schema.json', ...policy }, "the program observation tests' workbench policy (the decision action declared)");
  return policy;
}

/** The declared project that runs a program and names the roles that see it (GD15), and its program. */
const PROJECT = workbenchProjects.find((p) => p.program && p.roles);
const PROGRAM = workbenchPrograms.find((g) => g.id === PROJECT?.program);

/** @typedef {import('./server-harness.js').RequestOptions} RequestOptions */
/** @typedef {{status: number, text: string, headers: import('node:http').IncomingHttpHeaders}} Response */
/** @typedef {(label: string, req: RequestOptions) => Promise<Response>} Fetch */
/** @typedef {(t: import('node:test').TestContext, opts?: any) => Promise<any>} Boot */
/** @typedef {{label: string, key: string, data: Record<string, unknown>}} Patch */

/** The conversation id a workbench path names. @param {string} location */
const conversationIn = (location) => /** @type {string} */ (/\/c\/(c[0-9a-z]{12})(?:[/?]|$)/.exec(location)?.[1]);

/** The notice a redirect carries. @param {string} location */
const noticeIn = (location) => new URL(location, 'http://redirect.invalid').searchParams.get('notice');

/** A unit as the board's composer posts it ("<demonstration>.<unit>"), as the conversation records it. @param {string} key */
function unitRefOf(key) {
  const [demonstration, unit] = key.split('.').map(Number);
  return { programId: /** @type {any} */ (PROGRAM).id, demonstration, unit };
}

/**
 * The real views, with one view's data patched by a fixture while one is set: the real app's own page context, with
 * the fixture's blocks in place of the server's, asserted against page-context before it renders.
 * @param {(key: string, ctx: any) => void} [record] what each view receives (the contract observation tests' page contexts)
 */
function programViews(record) {
  const real = defaultViewLoader();
  /** @type {Patch | null} */
  let patch = null;
  /** @param {string} key */
  const loadView = async (key) => {
    const mod = /** @type {{default: (ctx: any) => unknown}} */ (await real(key));
    return {
      default: (/** @type {any} */ ctx) => {
        const shown = patch && patch.key === key ? { ...ctx, data: { ...ctx.data, ...patch.data } } : ctx;
        if (shown !== ctx) assertContract(contractId('page-context.schema.json'), shown, `workbench program fixture "${patch?.label}"`);
        record?.(key, shown);
        return mod.default(shown);
      },
    };
  };
  return { loadView, /** @param {Patch | null} p */ set: (p) => void (patch = p) };
}

/**
 * The Providers tab's states that need a stored inspection: the stored-inspection contract's example (for a declared
 * provider) and variants of it, each proven against that contract, as machinery.providersOf shows them.
 * @param {string} someoneElse a principal that did not make the read
 */
function inspectionFixtures(someoneElse) {
  const example = structuredClone(schemaOf('workbench/inspection.schema.json').examples[0]);
  const declared = workbenchProviders.find((p) => p.id === example.provider) ?? workbenchProviders[0];
  const stored = { ...example, provider: declared.id, providerId: declared.providerId, id: `${declared.id}.1` };
  const [first] = stored.sections;
  /** @type {[string, any, string][]} */
  const variants = [
    ['read by the viewer', stored, stored.capturedBy.principalId],
    ['read by someone else', stored, someoneElse],
    ['kept truncated, with an empty result set', { ...stored, truncated: true, sections: [{ ...first, truncated: true }, { ...first, rows: [] }] }, someoneElse],
    ['no result sets', { ...stored, sections: [] }, stored.capturedBy.principalId],
  ];
  return variants.map(([label, doc, viewer]) => {
    assertContract(contractId('workbench/inspection.schema.json'), doc, `stored inspection fixture (${label})`);
    return { label, providers: providersOf({ providers: workbenchProviders, inspections: new Map([[doc.provider, doc]]), viewerPrincipal: viewer, run: { canRun: true } }) };
  });
}

/**
 * The turn a stored conversation ends with, in `phase`: the conversation contract's example turn, with exactly what
 * that contract requires of the phase (its own enums and bounds for the refusal and the uncertain reason).
 * @param {string} phase @param {number} n a sequence for the turn's id @param {number} at
 */
function turnIn(phase, n, at) {
  const example = CONVERSATION.examples[0].turns[0];
  const iso = (/** @type {number} */ minutesAgo) => new Date(at - minutesAgo * MINUTE).toISOString();
  const base = { turnId: `t${String(n).padStart(10, '0')}`, objective: example.objective, phase, createdAt: iso(30), idempotencyKey: example.idempotencyKey };
  const approved = { approvedAt: iso(20) };
  const admitted = { ...approved, admittedAt: iso(19), runId: example.runId };
  switch (phase) {
    case 'admitting':
      return { ...base, ...approved };
    case 'running':
      return { ...base, ...admitted };
    case 'completed':
      return { ...base, ...admitted, result: example.result };
    case 'failed':
      return { ...base, ...admitted, result: { ...example.result, runState: phase } };
    case 'uncertain':
      return { ...base, ...approved, uncertain: { reason: TURN.uncertain.properties.reason.enum[0] } };
    case 'refused':
      return { ...base, ...approved, refusal: { status: TURN.refusal.properties.status.minimum } };
    default:
      return base;
  }
}

/**
 * Requests as one browser makes them: its credentials on every request (a session cookie, kept current as the
 * server reseals it, or Basic credentials), and same-origin form posts.
 * @param {any} app @param {Fetch} fetch @param {{cookie?: string, auth?: Record<string, string>}} who
 */
function browser(app, fetch, who) {
  let cookie = who.cookie;
  const headers = () => ({ ...(cookie ? { Cookie: cookie } : {}), ...(who.auth ?? {}) });
  /** @param {Response} res */
  const keep = (res) => {
    const set = sessionCookie(res);
    if (set && set !== `${COOKIE}=`) cookie = set;
    return res;
  };
  return {
    app,
    /** @param {string} label @param {string} p */
    get: async (label, p) => keep(await fetch(label, { path: p, headers: headers() })),
    /** @param {string} label @param {string} p @param {URLSearchParams} fields */
    post: async (label, p, fields) => keep(await fetch(label, { method: 'POST', path: p, headers: { ...FORM_HEADERS, Origin: app.origin, ...headers() }, body: fields.toString() })),
  };
}

/** @typedef {ReturnType<typeof browser>} Browser */

/**
 * Drive the machinery tabs and the program through every state.
 * @param {{
 *   t: import('node:test').TestContext,
 *   boot: Boot,
 *   bootOpts: Record<string, unknown>,
 *   views: ReturnType<typeof programViews>,
 *   fetchFor: (app: any) => Fetch,
 *   onPost?: (intent: string, label: string, body: Record<string, string>) => void,
 *   onRedirect?: (label: string, location: string) => void,
 * }} ctx
 * @returns {Promise<{apps: any[], fakes: import('./sfx-api-fake.js').FakeSfxApi[], delivered: {caseId: string, expect: string, runId: string}[], selectionChecks: {expectedUnit: string | null, offered: boolean, matches: boolean}[]}>}
 */
async function drive({ t, boot, bootOpts, views, fetchFor, onPost, onRedirect }) {
  /** Facts about the unselected board's composer; consumer-program-authority decides acceptance. @type {{expectedUnit: string | null, offered: boolean, matches: boolean}[]} */
  const selectionChecks = [];
  /** @param {Response} page @param {string | null} expectedUnit */
  const recordSelection = (page, expectedUnit) => {
    const composer = composerOn(page);
    selectionChecks.push({ expectedUnit, offered: composer !== null, matches: (composer?.get('unit') ?? null) === expectedUnit });
  };
  assert.ok(PROJECT && PROGRAM && PROJECT.roles, 'a declared project runs a declared program and names the roles that see it');
  assert.ok(DECISION_ACTION, 'the policy contract permits an action that keeps a program decision');
  const project = PROJECT;
  const program = PROGRAM;
  const clock = { t: START };
  const board = paths.project(project.id);
  const objective = schemaOf('workbench/input/objective.schema.json').examples[0].objective;

  /**
   * Post a form the page rendered, as the browser would, and follow its redirect.
   * @param {Browser} b @param {string} label @param {Response} page @param {string} action @param {Record<string, string>} match
   * @param {{set?: Record<string, string>, status?: number, observe?: boolean}} [opts] observe: false for a post its contract refuses
   */
  const submit = async (b, label, page, action, match, opts = {}) => {
    const fields = workbenchForm(page.text, action, match);
    assert.ok(fields, `${label}: the page renders the form ${JSON.stringify(match)} posting to ${action}`);
    for (const [k, v] of Object.entries(opts.set ?? {})) fields.set(k, v);
    if (opts.observe !== false) onPost?.(String(fields.get('intent')), label, Object.fromEntries(fields));
    const res = await b.post(label, action, fields);
    assert.equal(res.status, opts.status ?? 303, `${label}: status`);
    if (res.status !== 303) return { fields, page: res, location: '' };
    const location = String(res.headers.location);
    onRedirect?.(label, location);
    return { fields, page: await b.get(`${label} -> ${location}`, location), location };
  };

  /** @param {Browser} b @param {string} label @param {string} p @param {number} status */
  const expect = async (b, label, p, status) => {
    const res = await b.get(label, p);
    assert.equal(res.status, status, `${label}: status`);
    return res;
  };

  /** The board's unit composer, when it renders one. @param {Response} page */
  const composerOn = (page) => workbenchForm(page.text, board, { intent: 'objective' });
  /** The first unit Start link the board renders (a unit chosen: ?unit=). @param {Response} page */
  const startLinkOn = (page) => decode(/href="([^"]*\?unit=[^"#]*)#wbm-start"/.exec(page.text)?.[1] ?? '');

  // ------------------------------------------------- the owner: the workbench role and the project's roles
  // The owner's policy declares the decision action (the shipped one does not: see "the shipped policy" below).
  const owner = await bootIdentity(t, boot, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, roles: /** @type {any} */ (['workbench', ...project.roles]), now: () => clock.t, boot: { ...bootOpts, workbenchPolicy: decisionPolicy() } });
  const fetch = fetchFor(owner.app);
  const signedIn = async () => {
    const { cookie } = await signIn(owner.app);
    assert.ok(cookie, 'the owner signs in with SideFX');
    return browser(owner.app, fetch, { cookie: /** @type {string} */ (cookie) });
  };
  const inspectionReads = () => owner.fake.requests.filter((r) => r.path.includes('/providers/')).length;
  /** Admissions an approval made: the only way anything on these pages admits a run (X2). */
  let approvals = 0;
  let b = await signedIn();

  // The network's tabs; Providers, not read yet, which the owner can read; Service levels. Viewing reads nothing.
  await expect(b, 'network (with the operations role)', paths.network(), 200);
  await expect(b, 'providers (not read yet)', paths.networkProviders(), 200);
  await expect(b, 'service levels', paths.networkServiceLevels(), 200);
  assert.equal(inspectionReads(), 0, 'viewing the Providers tab reads no inspection (GD10)');
  // What a stored inspection shows: whose read, truncation, empty and missing result sets (fixtures, see above).
  for (const f of inspectionFixtures(owner.principalId.toLowerCase())) {
    views.set({ label: `providers (${f.label})`, key: 'workbench-network-providers', data: { providers: f.providers } });
    await expect(b, `providers (${f.label})`, paths.networkProviders(), 200);
  }
  views.set(null);

  // The board, nothing started and no decision: it picks no unit (C05), so it offers no composer; the person chooses a
  // unit by its Start link, and the composer starts that one, pre-filled.
  let page = await expect(b, 'program board (nothing started)', board, 200);
  recordSelection(page, null);
  const firstLink = startLinkOn(page);
  assert.ok(firstLink, "the board links each unit's Start");
  page = await expect(b, 'program board (a unit chosen by its Start link)', firstLink, 200);
  const composer = composerOn(page);
  const firstKey = String(composer?.get('unit') ?? '');
  assert.ok(firstKey && composer?.get('objective'), "the board's composer starts the chosen unit with its request");
  await submit(b, 'board composer (blank)', page, board, { intent: 'objective' }, { set: { objective: ' \n\t ' }, status: 422, observe: false });
  await submit(b, 'board composer (too long)', page, board, { intent: 'objective' }, { set: { objective: 'x'.repeat(workbenchPolicy.limits.objectiveMaxChars + 1) }, status: 422 });
  const { location } = await submit(b, 'board: start the chosen unit', page, board, { intent: 'objective' });
  assert.equal(noticeIn(location), 'created', 'starting a unit proposes its conversation (nothing runs, W1)');
  const started = (await owner.app.content.list('workbench')).find((/** @type {any} */ r) => r.doc.conversationId === conversationIn(location))?.doc;
  assert.deepEqual(started?.unit, unitRefOf(firstKey), 'a conversation started from the board records its unit');
  assert.equal(started?.projectId, project.id, 'a conversation started from the board starts in its project');

  // The viewer's own conversations for units in every other phase: the first demonstration's units take one phase
  // each, every unit of the second completes it, and an older, archived conversation for a unit doesn't count.
  const principal = owner.principalId.toLowerCase();
  let n = 0;
  /** @param {number} d @param {number} u @param {string} phase @param {{minutesAgo?: number, archived?: boolean}} [o] */
  const seed = async (d, u, phase, o = {}) => {
    const conversationId = `c${String(++n).padStart(12, '0')}`;
    const at = clock.t - (o.minutesAgo ?? n) * MINUTE;
    const title = Array.from(program.demonstrations.find((x) => x.number === d)?.units.find((x) => x.number === u)?.title ?? objective).slice(0, DEFS.title.maxLength).join('');
    const doc = {
      ...structuredClone(CONVERSATION.examples[0]),
      id: `p${principal.replace(/-/g, '')}.${conversationId}`,
      principalId: principal,
      conversationId,
      title,
      projectId: project.id,
      archived: o.archived ?? false,
      createdAt: new Date(at).toISOString(),
      updatedAt: new Date(at).toISOString(),
      turns: [turnIn(phase, n, at)],
      unit: { programId: program.id, demonstration: d, unit: u },
    };
    await owner.app.content.put('workbench', doc.id, doc);
  };
  const [first, second] = program.demonstrations;
  const open = (/** @type {typeof first} */ d) => d.units.filter((u) => !u.owner);
  const firstUnits = open(first).filter((u) => `${first.number}.${u.number}` !== firstKey);
  const phases = PHASES.filter((p) => p !== started?.turns[0].phase);
  assert.ok(firstUnits.length >= phases.length && second, 'the program has units enough to show every state');
  for (const [i, phase] of phases.entries()) await seed(first.number, firstUnits[i].number, phase);
  for (const u of open(second)) await seed(second.number, u.number, 'completed');
  await seed(second.number, open(second)[0].number, 'failed', { minutesAgo: 600, archived: true });
  page = await expect(b, 'program board (units in every state, no decision)', board, 200);
  const later = program.demonstrations.slice(2).flatMap((d) => open(d).map((u) => `${d.number}.${u.number}`));
  if (later[1]) await expect(b, 'program board (a unit named)', paths.withQuery(board, { unit: later[1] }), 200);
  const ownersUnit = program.demonstrations.flatMap((d) => d.units.filter((u) => u.owner).map((u) => `${d.number}.${u.number}`))[0];
  if (ownersUnit) assert.equal(composerOn(await expect(b, "program board (an owner's unit named: no composer)", paths.withQuery(board, { unit: ownersUnit }), 200)), null, "an owner's unit has no composer, and the board picks none instead (C05)");

  // ------------------------------------------------- the estate's decisions (track PA, C05/C09): the JSON cases
  // Each case's answer, for this viewer: the values that stand for the viewer and for one of the viewer's own runs (the
  // conversation contract's example run, which the seeded conversations ran) put in their place, so receipts link it.
  const ownRun = /** @type {string} */ (CONVERSATION.examples[0].turns[0].runId);
  /** @param {any} c */
  const answerFor = (c) => JSON.parse(JSON.stringify(c.delivered, (_key, v) => (v === c.stands.viewer ? principal : c.stands.viewerRun !== undefined && v === c.stands.viewerRun ? ownRun : v)));
  /** Every case delivered, with the run that delivered it. @type {{caseId: string, expect: string, runId: string}[]} */
  const delivered = [];
  /**
   * Ask the estate from the board, approve the proposed turn on its card, and follow its run to its end: the fake API
   * admits it (the established admission) and answers the case as its output (the established output read); the board
   * then draws whatever the consumer kept.
   * @param {any} c a decision case
   */
  const deliver = async (c) => {
    const label = `decision case ${c.caseId}`;
    const shown = await expect(b, `${label}: the board`, board, 200);
    const asked = await submit(b, `${label}: ask the estate`, shown, board, { intent: 'program-decision' });
    assert.equal(noticeIn(asked.location), 'act-proposed', `${label}: asking proposes a turn and runs nothing (W1)`);
    const id = conversationIn(asked.location);
    const conversation = async () => (await owner.app.content.list('workbench')).find((/** @type {any} */ r) => r.doc.conversationId === id)?.doc;
    const proposed = await conversation();
    const turn = proposed?.turns[proposed.turns.length - 1];
    assert.equal(proposed?.projectId, project.id, `${label}: the decision's conversation is in the board's project`);
    assert.ok(turn?.kind === 'action' && turn.phase === 'ready' && turn.action.capabilityId === DECISION_SUBJECT, `${label}: the proposed turn waits for its approval (W1)`);
    owner.fake.planRuns({ given: answerFor(c) });
    await submit(b, `${label}: approve it on its card`, asked.page, paths.conversation(id), { intent: 'action', turn: turn.turnId });
    approvals += 1;
    for (let i = 1; ; i++) {
      clock.t += 5000;
      await expect(b, `${label}: its run, read ${i}`, paths.conversation(id), 200);
      const doc = await conversation();
      const last = doc?.turns[doc.turns.length - 1];
      if (last && ['completed', 'failed'].includes(last.phase)) {
        delivered.push({ caseId: c.caseId, expect: c.expect, runId: last.runId });
        break;
      }
      assert.ok(i < 8, `${label}: the run ends`);
    }
    return expect(b, `${label}: the board draws what was kept`, board, 200);
  };
  for (const c of DECISION_CASES) page = await deliver(c);
  // The composer, with no unit named, starts the unit the latest kept decision names next, when it names one (the board
  // never picks one itself, C05): read at the record's contract place in the latest case the consumer must issue.
  const latest = [...DECISION_CASES].reverse().find((c) => c.expect === 'issued');
  const named = latest ? valueAt(answerFor(latest), `${RECORD_AT}/next/unit`) : undefined;
  recordSelection(page, named ?? null);
  if (later[1]) await expect(b, 'program board (a unit named while the estate names another)', paths.withQuery(board, { unit: later[1] }), 200);

  await expect(b, 'after the MVP', paths.projectAfter(project.id), 200);
  // PG1: every other declared program is a data edit: its board (its units' plan items, kinds and waits) and its After
  // tab under its own name; and a program that declares nothing after its first goal (a fixture of the real page).
  for (const other of workbenchProjects.filter((p) => p.program && p.id !== project.id && (!p.roles || p.roles.some((r) => project.roles?.includes(r))))) {
    await expect(b, `program board: ${other.id}`, paths.project(other.id), 200);
    const afterPage = await expect(b, `after: ${other.id}`, paths.projectAfter(other.id), 200);
    assert.ok(afterPage.text.includes(String(workbenchPrograms.find((g) => g.id === other.program)?.after.label)), `${other.id}: the After tab carries the program's own name (PG1)`);
  }
  views.set({ label: 'after (nothing declared after the first goal)', key: 'workbench-project-after', data: { after: { id: program.id, title: program.title, source: { ...program.source }, label: program.after.label, stages: [], tracks: [], verticals: [], fixed: [] } } });
  await expect(b, 'after (nothing declared after the first goal)', paths.projectAfter(project.id), 200);
  views.set(null);

  // A board left open too long: the request typed is shown again, for its unit, and nothing starts.
  const stale = await expect(b, 'program board (a form left open)', board, 200);
  clock.t += (httpPolicy.formTokens.maxAgeSeconds + 1) * 1000;
  b = await signedIn();
  const before = (await owner.app.content.list('workbench')).length;
  await submit(b, 'board composer (form left open too long)', stale, board, { intent: 'objective' }, { status: 422 });
  assert.equal((await owner.app.content.list('workbench')).length, before, 'an expired board form starts nothing');

  // A viewer without a SideFX session (break-glass): the tabs, but nothing can be read, asked or started.
  const glass = browser(owner.app, fetch, { auth: breakGlassAuth(owner.app) });
  await expect(glass, 'break-glass: providers (needs a SideFX session)', paths.networkProviders(), 200);
  const glassBoard = await expect(glass, 'break-glass: program board', board, 200);
  const glassAsk = await submit(glass, 'break-glass: ask the estate', glassBoard, board, { intent: 'program-decision' });
  assert.equal(noticeIn(glassAsk.location), 'needs-identity', 'a viewer without a SideFX session asks nothing');
  const glassUnit = await expect(glass, 'break-glass: program board (a unit chosen)', paths.withQuery(board, { unit: firstKey }), 200);
  const refused = await submit(glass, 'break-glass: start a unit', glassUnit, board, { intent: 'objective' });
  assert.equal(noticeIn(refused.location), 'needs-identity', 'a viewer without a SideFX session starts nothing');

  // ------------------------------------------------- the shipped policy: the decision action is not declared
  const shipped = await bootIdentity(t, boot, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, roles: /** @type {any} */ (['workbench', ...project.roles]), now: () => clock.t, boot: bootOpts });
  const sb = browser(shipped.app, fetchFor(shipped.app), { cookie: /** @type {string} */ ((await signIn(shipped.app)).cookie) });
  const shippedBoard = await expect(sb, 'shipped policy: program board (decision not declared)', board, 200);
  assert.equal(workbenchForm(shippedBoard.text, board, { intent: 'program-decision' }), null, 'while no declared action keeps a program decision, nothing is offered (X8)');

  // ------------------------------------------------- the pilot: the workbench role, none of the project's roles
  const pilot = await bootIdentity(t, boot, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, roles: /** @type {any} */ (['workbench']), now: () => clock.t, boot: bootOpts });
  const pfetch = fetchFor(pilot.app);
  const pb = browser(pilot.app, pfetch, { cookie: /** @type {string} */ ((await signIn(pilot.app)).cookie) });
  await expect(pb, 'pilot: network (no Service levels tab)', paths.network(), 200);
  await expect(pb, 'pilot: providers', paths.networkProviders(), 200);
  await expect(pb, 'pilot: service levels (403)', paths.networkServiceLevels(), 403);
  await expect(pb, "pilot: the program's project (404)", board, 404);
  await expect(pb, "pilot: the program's project, a unit named (404)", paths.withQuery(board, { unit: firstKey }), 404);
  await expect(pb, "pilot: the program's After the MVP (404)", paths.projectAfter(project.id), 404);
  const home = await expect(pb, 'pilot: home', paths.home(), 200);
  const own = await submit(pb, 'pilot: an objective', home, paths.home(), { intent: 'objective' }, { set: { objective } });
  const at = paths.conversation(conversationIn(own.location));
  const targets = workbenchForms(own.page.text, at, 'move').map((f) => String(f.get('project')));
  assert.ok(!targets.includes(project.id), "the pilot isn't offered the program's project as a move target");
  const move = targets.find((p) => p !== 'none');
  assert.ok(move, 'the pilot can move a conversation into a project they see');
  const kept = await pilot.app.content.list('workbench');
  await submit(pb, "pilot: move into the program's project", own.page, at, { intent: 'move', project: move }, { set: { project: project.id }, status: 400 });
  assert.deepEqual(await pilot.app.content.list('workbench'), kept, "a move into a project the viewer can't see changes nothing");

  // ------------------------------------------------- SideFX sign-in off: nothing can be read or started
  const off = await boot(t, { ...bootOpts, env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, now: () => clock.t });
  const og = browser(off, fetchFor(off), { auth: breakGlassAuth(off) });
  await expect(og, 'sign-in off: network', paths.network(), 200);
  await expect(og, 'sign-in off: providers (disabled)', paths.networkProviders(), 200);
  await expect(og, 'sign-in off: service levels', paths.networkServiceLevels(), 200);
  await expect(og, 'sign-in off: program board', board, 200);
  const offUnit = await expect(og, 'sign-in off: program board (a unit chosen)', paths.withQuery(board, { unit: firstKey }), 200);
  const disabled = await submit(og, 'sign-in off: start a unit', offUnit, board, { intent: 'objective' });
  assert.equal(noticeIn(disabled.location), 'disabled', 'with sign-in off nothing starts');
  await expect(og, 'sign-in off: after the MVP', paths.projectAfter(project.id), 200);

  // X2: only the approvals admitted; each admission is the decision action's, through the established admission.
  assert.equal(owner.fake.admissions.length, approvals, 'nothing on these pages admits a run but an approval on its card (X2)');
  assert.ok(owner.fake.admissions.every((r) => /** @type {any} */ (r.body)?.subject === DECISION_SUBJECT), 'each admission is the declared decision action');
  for (const fake of [shipped.fake, pilot.fake]) assert.equal(fake.admissions.length, 0, 'nothing on these pages admits a run (X2)');
  assert.equal(inspectionReads(), 0, 'nothing on these pages read an inspection (GD10)');
  return { apps: [owner.app, shipped.app, pilot.app, off], fakes: [owner.fake, shipped.fake, pilot.fake], delivered, selectionChecks };
}

/**
 * @param {{
 *   t: import('node:test').TestContext,
 *   grab: (app: any, label: string, req: import('./server-harness.js').RequestOptions) => Promise<any>,
 *   bootReal: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 * }} ctx
 */
export async function renderWorkbenchProgramPages({ t, grab, bootReal }) {
  const views = programViews();
  await drive({ t, boot: bootReal, bootOpts: { loadView: views.loadView }, views, fetchFor: (app) => (label, req) => grab(app, `workbench program: ${label}`, req) });
}

/** @param {string} s */
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/**
 * @param {{t: import('node:test').TestContext, add: (file: string, label: string, value: unknown) => void}} ctx
 */
export async function observeWorkbenchProgram({ t, add }) {
  /** @type {{key: string, ctx: any}[]} */
  const seen = [];
  const views = programViews((key, ctx) => seen.push({ key, ctx }));
  /** Every distinct conversation document the stores held during the observation run. @type {Map<string, any>} */
  const stored = new Map();
  /** Every distinct kept decision the stores held (workbench/query-capture). @type {Map<string, any>} */
  const captures = new Map();
  /** @param {string} label @param {string} location */
  const query = (label, location) =>
    add('query/workbench.schema.json', label, readQuery(/** @type {any} */ (querySchemas).workbench, /** @type {any} */ (queryValidators).workbench, new URL(location, 'http://redirect.invalid').searchParams));

  const { apps, fakes, delivered, selectionChecks } = await drive({
    t,
    boot: startApp,
    bootOpts: { loadView: views.loadView, publicDir: PUBLIC_DIR, captureLogs: true },
    views,
    fetchFor: (app) => {
      const snapshot = async () => {
        for (const { doc } of await app.content.list('workbench')) stored.set(JSON.stringify(doc), doc);
        for (const { doc } of await app.content.list('captures')) captures.set(JSON.stringify(doc), doc);
      };
      return async (label, req) => {
        await snapshot();
        const res = await app.request(req);
        for (const m of res.text.matchAll(/\shref="([^"#]*)"/g)) {
          const href = decode(m[1]);
          if (href.startsWith(endpoints.adminWorkbench) && href.includes('?')) query(`workbench program: ${label}: link ${href}`, href);
        }
        await snapshot();
        return res;
      };
    },
    onPost: (intent, label, body) => add(`workbench/input/${intent}.schema.json`, `workbench program: ${label}: the post the rendered form makes`, body),
    onRedirect: (label, location) => query(`${location} (redirect after workbench program: ${label})`, location),
  });

  [...stored.values()].forEach((doc, i) => add('workbench/conversation.schema.json', `workbench program: stored conversation ${i + 1} (${doc.conversationId}${doc.unit ? `, unit ${doc.unit.demonstration}.${doc.unit.unit}` : ''})`, doc));
  [...captures.values()].forEach((doc, i) => add('workbench/query-capture.schema.json', `workbench program: kept decision ${i + 1} (${doc.id})`, doc));
  // What left for the estate and what it delivered: every admission body of the decision action the fake recorded, and
  // every run output it delivered for those runs (the estate unit's outcome contract).
  const answers = fakes.flatMap((fake) => fake.answers);
  for (const [i, run] of fakes.flatMap((fake) => fake.admissions).entries()) add(DECISION_BODY, `workbench program: admission ${i + 1}: the decision action's body`, run.body);
  // A case the consumer must accept is the estate unit's outcome as it would answer it.
  for (const d of delivered.filter((x) => x.expect !== 'refused')) {
    for (const a of answers.filter((x) => x.method === 'GET' && x.path === outputPath(d.runId) && x.status === 200)) add(DECISION_READ, `workbench program: decision case ${d.caseId}: what its run delivered`, /** @type {any} */ (a.body).output);
  }
  for (const [i, app] of apps.entries()) {
    app.logs().forEach((/** @type {any} */ record, /** @type {number} */ n) => add('observed/log-record.schema.json', `workbench program app ${i + 1} log line ${n + 1} ("${record.msg}")`, record));
  }

  // The observation run reached every page and every state the view contract allows for a program's board.
  const keys = new Set(seen.map((s) => s.key));
  for (const key of ['workbench-network', 'workbench-network-providers', 'workbench-network-service-levels', 'workbench-project', 'workbench-project-after']) assert.ok(keys.has(key), `the observation run rendered ${key}`);
  const boards = seen.filter((s) => s.ctx.data?.program).map((s) => s.ctx.data.program);
  // These board contexts are the server's actual decisions; the driver patches
  // only provider views. The additional contract governs decision provenance,
  // while the existing page-context contract still governs the emitted shape.
  for (const board of boards) add('observed/consumer-program-authority.schema.json', `consumer authority: program ${board.id}`, { ...board, selectionChecks });
  // Source verification (C05/C09): every claim a board shows with a receipt, proven in place against the delivery its
  // binding names (test/helpers/consumer-delivery.js measures; observed/consumer-decision-delivery decides).
  /** Every claim of a board that carries a receipt: where it sits, what it shows, its receipt and its binding. @param {any} board */
  const claimsOf = (board) =>
    [
      ...board.demonstrations.map((/** @type {any} */ d, /** @type {number} */ i) => ({ at: `/demonstrations/${i}`, shows: [d.number, d.state], receipt: d.authority, binding: d.binding })),
      ...board.questions.map((/** @type {any} */ q, /** @type {number} */ i) => ({ at: `/questions/${i}`, shows: [q.id, q.state], receipt: q.authority, binding: q.binding })),
      ...(board.next ? [{ at: '', shows: [board.next], receipt: board.authority, binding: board.binding }] : []),
    ].filter((c) => c.receipt || c.binding);
  for (const [bi, board] of boards.entries()) {
    for (const { at, shows, receipt, binding } of claimsOf(board)) {
      add('observed/consumer-decision-delivery.schema.json', `consumer decision delivery: board ${bi + 1} (${board.id}) claim ${at || '/next'}`, bindingObservation({ claim: { at, shows }, receipt, binding, answers, admissionPath: ADMISSION_PATH, outputPath, outcomeAt: OUTCOME_AT, runAt: RUN_AT }));
    }
  }
  // Every decision case delivered, joined by its run to what the consumer kept and every claim bound to it
  // (observed/consumer-decision-cases decides from the case's own expect).
  const admittedRuns = new Set(answers.filter((a) => a.method === 'POST' && a.path === ADMISSION_PATH && a.status >= 200 && a.status < 300).map((a) => /** @type {any} */ (a.body)?.runId));
  for (const d of delivered) {
    const kept = [...captures.values()].filter((doc) => doc.runId === d.runId).map((doc) => {
      const record = valueAt(doc.outcome, RECORD_AT);
      return { record: Boolean(record) && typeof record === 'object' && !Array.isArray(record) };
    });
    const claims = boards.flatMap((board, bi) => claimsOf(board).filter((c) => c.binding?.runId === d.runId).map((c) => ({ board: bi + 1, at: c.at })));
    add('observed/consumer-decision-cases.schema.json', `consumer decision case ${d.caseId}`, { case: { caseId: d.caseId, expect: d.expect }, runId: d.runId, admitted: admittedRuns.has(d.runId), kept, claims });
  }
  const reached = (/** @type {(g: any) => string[]} */ states) => new Set(boards.flatMap(states));
  assert.deepEqual([...reached((g) => g.demonstrations.flatMap((d) => d.units.map((u) => u.state)))].sort(), [...UNIT_STATES].sort(), 'the observation run rendered a unit in every state');
  assert.deepEqual([...reached((g) => g.demonstrations.map((d) => d.state))].sort(), [...DEMONSTRATION_STATES].sort(), 'the observation run rendered a demonstration in every state');
  assert.deepEqual([...reached((g) => g.questions.map((q) => q.state))].sort(), [...QUESTION_STATES].sort(), 'the observation run rendered a question in every state');
  assert.deepEqual([...reached((g) => [g.decision.state])].sort(), [...DECISION_STATES].sort(), "the observation run rendered the estate's decision in every state");
  assert.deepEqual([...reached((g) => [g.decision.query.state])].sort(), [...QUERY_STATES].sort(), 'the observation run rendered asking the estate declared and not declared');
  for (const { key, ctx } of seen) add('page-context.schema.json', `workbench program: ctx for view "${key}" at ${ctx.path}`, ctx);
}
