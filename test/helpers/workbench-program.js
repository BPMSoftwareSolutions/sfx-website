// @ts-check
/**
 * The workbench's machinery and programs in the crawls (docs/gcp-integration-plan.md M1, M2, R1-R3): the network's
 * tabs, Providers and Service levels, a project's program board and its After the MVP tab. Agent C's hook file,
 * wired into both crawls by the foundation:
 *
 *   renderWorkbenchProgramPages  every page state, through the real app, for G2 and the rendered-classes contract
 *                                (real-app.js)
 *   observeWorkbenchProgram      for the contract crawl (observe.js): the page contexts, every post the rendered
 *                                forms make (workbench/input/*), the workbench query on every redirect and link
 *                                (query/workbench), every stored conversation (workbench/conversation) and every
 *                                log line
 *
 * States: the network's tabs with and without the operations role; Providers not read yet (a viewer who can read),
 * and unreadable (needs-identity: a viewer without a SideFX session; disabled: SideFX sign-in off); Service levels
 * (no-capability) and its 403. The program's board: nothing started; a unit started from the board's own composer
 * (its refusals too: blank, too long, a form left open too long); then the viewer's own conversations for units in
 * every phase (from the conversation contract's example), so units, demonstrations and questions show every state
 * the view contract allows (the crawl asserts it); a unit the page names (?unit=), and an owner's unit named (the
 * next unit instead); a viewer who can't run (break-glass, sign-in off). After the MVP; every other program's board and
 * After tab, and a program that declares nothing after its first goal (PG1). A viewer without the project's roles: 404
 * on the project's routes, and a move into it refused.
 *
 * Provider states that need a stored inspection (read by the viewer, by someone else, kept truncated, an empty
 * result set, no result sets) render from fixtures: the real app's own page context for the Providers tab, with its
 * providers block replaced by machinery.providersOf over the stored-inspection contract's example (the store holds
 * inspections once the capture lands, agent A), asserted against page-context before it renders.
 *
 * Inputs come from contract examples, content, policy and the rendered forms, never typed by hand. Nothing these
 * pages do admits a run or reads an inspection (GD10, X2); the crawl asserts it against the fake API.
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
import { assertContract, contractId, contractValidator } from './contracts.js';
import { BREAK_GLASS_PASSWORD, bootIdentity, breakGlassAuth, sessionCookie, signIn } from './identity.js';
import { FORM_HEADERS, startApp } from './server-harness.js';
import { workbenchForm, workbenchForms } from './workbench-forms.js';

const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const paths = workbenchPaths(endpoints.adminWorkbench);
const COOKIE = sfxApiPolicy.session.cookie.name;
/** The crawl's clock (UTC mid-day, so the sidebar's date groups are stable). */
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
 * @param {(key: string, ctx: any) => void} [record] what each view receives (the contract crawl's page contexts)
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
 * @returns {Promise<{apps: any[]}>}
 */
async function drive({ t, boot, bootOpts, views, fetchFor, onPost, onRedirect }) {
  assert.ok(PROJECT && PROGRAM && PROJECT.roles, 'a declared project runs a declared program and names the roles that see it');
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

  // ------------------------------------------------- the owner: the workbench role and the project's roles
  const owner = await bootIdentity(t, boot, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, roles: /** @type {any} */ (['workbench', ...project.roles]), now: () => clock.t, boot: bootOpts });
  const fetch = fetchFor(owner.app);
  const signedIn = async () => {
    const { cookie } = await signIn(owner.app);
    assert.ok(cookie, 'the owner signs in with SideFX');
    return browser(owner.app, fetch, { cookie: /** @type {string} */ (cookie) });
  };
  const inspectionReads = () => owner.fake.requests.filter((r) => r.path.includes('/providers/')).length;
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

  // The board, nothing started: its composer starts the first unit the workbench can start, pre-filled.
  let page = await expect(b, 'program board (nothing started)', board, 200);
  const composer = workbenchForm(page.text, board, { intent: 'objective' });
  const firstKey = String(composer?.get('unit') ?? '');
  assert.ok(firstKey && composer?.get('objective'), "the board's composer starts a unit with its request");
  await submit(b, 'board composer (blank)', page, board, { intent: 'objective' }, { set: { objective: ' \n\t ' }, status: 422, observe: false });
  await submit(b, 'board composer (too long)', page, board, { intent: 'objective' }, { set: { objective: 'x'.repeat(workbenchPolicy.limits.objectiveMaxChars + 1) }, status: 422 });
  const { location } = await submit(b, 'board: start the next unit', page, board, { intent: 'objective' });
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
  page = await expect(b, 'program board (units in every state)', board, 200);
  const later = program.demonstrations.slice(2).flatMap((d) => open(d).map((u) => `${d.number}.${u.number}`));
  if (later[1]) await expect(b, 'program board (a unit named)', paths.withQuery(board, { unit: later[1] }), 200);
  const ownersUnit = program.demonstrations.flatMap((d) => d.units.filter((u) => u.owner).map((u) => `${d.number}.${u.number}`))[0];
  if (ownersUnit) await expect(b, "program board (an owner's unit named: the next one instead)", paths.withQuery(board, { unit: ownersUnit }), 200);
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

  // A viewer without a SideFX session (break-glass): the tabs, but nothing can be read or started.
  const glass = browser(owner.app, fetch, { auth: breakGlassAuth(owner.app) });
  await expect(glass, 'break-glass: providers (needs a SideFX session)', paths.networkProviders(), 200);
  const glassBoard = await expect(glass, 'break-glass: program board', board, 200);
  const refused = await submit(glass, 'break-glass: start a unit', glassBoard, board, { intent: 'objective' });
  assert.equal(noticeIn(refused.location), 'needs-identity', 'a viewer without a SideFX session starts nothing');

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
  const offBoard = await expect(og, 'sign-in off: program board', board, 200);
  const disabled = await submit(og, 'sign-in off: start a unit', offBoard, board, { intent: 'objective' });
  assert.equal(noticeIn(disabled.location), 'disabled', 'with sign-in off nothing starts');
  await expect(og, 'sign-in off: after the MVP', paths.projectAfter(project.id), 200);

  for (const fake of [owner.fake, pilot.fake]) assert.equal(fake.admissions.length, 0, 'nothing on these pages admits a run (X2)');
  assert.equal(inspectionReads(), 0, 'nothing on these pages read an inspection (GD10)');
  return { apps: [owner.app, pilot.app, off] };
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
  /** Every distinct conversation document the stores held during the crawl. @type {Map<string, any>} */
  const stored = new Map();
  /** @param {string} label @param {string} location */
  const query = (label, location) =>
    add('query/workbench.schema.json', label, readQuery(/** @type {any} */ (querySchemas).workbench, /** @type {any} */ (queryValidators).workbench, new URL(location, 'http://redirect.invalid').searchParams));

  const { apps } = await drive({
    t,
    boot: startApp,
    bootOpts: { loadView: views.loadView, publicDir: PUBLIC_DIR, captureLogs: true },
    views,
    fetchFor: (app) => {
      const snapshot = async () => {
        for (const { doc } of await app.content.list('workbench')) stored.set(JSON.stringify(doc), doc);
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
  for (const [i, app] of apps.entries()) {
    app.logs().forEach((/** @type {any} */ record, /** @type {number} */ n) => add('observed/log-record.schema.json', `workbench program app ${i + 1} log line ${n + 1} ("${record.msg}")`, record));
  }

  // The crawl reached every page and every state the view contract allows for a program's board.
  const keys = new Set(seen.map((s) => s.key));
  for (const key of ['workbench-network', 'workbench-network-providers', 'workbench-network-service-levels', 'workbench-project', 'workbench-project-after']) assert.ok(keys.has(key), `the crawl rendered ${key}`);
  const boards = seen.filter((s) => s.ctx.data?.program).map((s) => s.ctx.data.program);
  // These board contexts are the server's actual decisions; the driver patches
  // only provider views. The additional contract governs decision provenance,
  // while the existing page-context contract still governs the emitted shape.
  for (const board of boards) add('observed/consumer-program-authority.schema.json', `consumer authority: program ${board.id}`, board);
  const reached = (/** @type {(g: any) => string[]} */ states) => new Set(boards.flatMap(states));
  assert.deepEqual([...reached((g) => g.demonstrations.flatMap((d) => d.units.map((u) => u.state)))].sort(), [...UNIT_STATES].sort(), 'the crawl rendered a unit in every state');
  assert.deepEqual([...reached((g) => g.demonstrations.map((d) => d.state))].sort(), [...DEMONSTRATION_STATES].sort(), 'the crawl rendered a demonstration in every state');
  assert.deepEqual([...reached((g) => g.questions.map((q) => q.state))].sort(), [...QUESTION_STATES].sort(), 'the crawl rendered a question in every state');
  for (const { key, ctx } of seen) add('page-context.schema.json', `workbench program: ctx for view "${key}" at ${ctx.path}`, ctx);
}
