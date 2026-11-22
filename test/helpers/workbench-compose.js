// @ts-check
/**
 * The Capability Composer in the observation tests (docs/capability-composer-plan.md section 10): every page and post of the
 * composer, driven through HTTP against the fake API with SideFX sign-in enabled, plus a viewer without a SideFX
 * session (break-glass) and SideFX sign-in off. The foundation's file, wired into both observation runs:
 *
 *   renderWorkbenchComposePages  every page state, through the real app, for G2 and the rendered-classes contract
 *                                (real-app.js)
 *   observeWorkbenchCompose      for the contract observation tests (observe.js): the page contexts, every post the composer's
 *                                forms make (workbench/input/compose-*), the workbench query on every redirect and
 *                                link (query/workbench), every stored composition and kept revision
 *                                (workbench/composition, workbench/composition-revision), every stored
 *                                conversation (workbench/conversation: a composition's own, with its asks) and
 *                                every log line
 *
 * Each region's track adds its states in its own file, called in this order by driveCompose:
 *   ./workbench-compose-documents.js  the compositions page and the catalog panel (screens 1 to 3)
 *   ./workbench-compose-edits.js      the edits, drift, the inspector, the outline and the trail (4 to 6, 9, 14, 15)
 *   ./workbench-compose-canvas.js     the canvas, its states, viewpoints and altitudes, the status strip (4, 6 to 8, 11 to 14, 32)
 *   ./workbench-compose-simulate.js   the simulate, review and assembly pages (16 to 20, 27 to 31)
 *   ./workbench-compose-ask.js        the OV3 panel and asking OV3 (21, 25, 26)
 *   ./workbench-compose-proposals.js  OV3's proposals: the tray, the meaning part inspected, each part applied, stale,
 *                                     dismissed, and an answer that violates the proposal contract (22 to 24, 26)
 *   ./workbench-compose-proposal-views.js  OV3's proposal ghosted on the canvas and listed in the outline (22 to 24)
 *   ./workbench-compose-promotion.js  composition by reference, every case of test/fixtures/composition-promotion-cases:
 *                                     a run's Orchestration tab, Derive, the derived composition and a provider bound to
 *                                     it, the review, the promotion proposed, refused when stale, admitted once, answered
 *
 * The catalog the fake answers is derived from the contracts' own examples (the circuits example, and the capabilities
 * the stored composition's example pins), so no capability is typed here. The observation tests assert X2 (nothing on these pages
 * admits a run) and CC12 (another person's composition answers 404).
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT_DIR } from '../../src/config.js';
import { defaultViewLoader } from '../../src/app.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { sfxApiPolicy } from '../../src/policy/sfx-api.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { readQuery } from '../../src/lib/validate.js';
import { schemas as querySchemas, validators as queryValidators } from '../../src/generated/query.js';
import { assertContract, contractId, contractValidator } from './contracts.js';
import { BREAK_GLASS_PASSWORD, bootIdentity, breakGlassAuth, sessionCookie, signIn } from './identity.js';
import { FORM_HEADERS, startApp } from './server-harness.js';
import { testPolicy } from './sfx-api.js';
import { workbenchForm } from './workbench-forms.js';
import { driveDocuments } from './workbench-compose-documents.js';
import { driveEdits } from './workbench-compose-edits.js';
import { driveCanvas } from './workbench-compose-canvas.js';
import { driveSimulate } from './workbench-compose-simulate.js';
import { driveAsk } from './workbench-compose-ask.js';
import { driveProposals } from './workbench-compose-proposals.js';
import { driveProposalViews } from './workbench-compose-proposal-views.js';
import { driveComposition, promotionStandIns } from './workbench-compose-promotion.js';
import { storedEconomy } from '../../scripts/contracts/sources/composition-economy.mjs';
import { workbenchPolicy } from '../../src/policy/workbench.js';

const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const paths = workbenchPaths(endpoints.adminWorkbench);
const COOKIE = sfxApiPolicy.session.cookie.name;
/** The observation run's clock (UTC mid-day, so the sidebar's date groups are stable). */
const START = Date.parse('2026-11-13T12:00:00.000Z');

/** @param {string} file */
export const schemaOf = (file) => /** @type {any} */ (contractValidator().getSchema(contractId(file)))?.schema;

/** @typedef {import('./server-harness.js').RequestOptions} RequestOptions */
/** @typedef {{status: number, text: string, headers: import('node:http').IncomingHttpHeaders}} Response */
/** @typedef {(label: string, req: RequestOptions) => Promise<Response>} Fetch */
/** @typedef {(t: import('node:test').TestContext, opts?: any) => Promise<any>} Boot */
/** @typedef {{label: string, key: string, data: Record<string, unknown>}} Patch */

/** The composition id a composer path names. @param {string} location */
export const compositionIn = (location) => /** @type {string} */ (/\/compose\/(m[0-9a-z]{12})(?:[/?]|$)/.exec(location)?.[1]);

/** The notice a redirect carries. @param {string} location */
export const noticeIn = (location) => new URL(location, 'http://redirect.invalid').searchParams.get('notice');

/** @param {string} s */
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/** Every link a page renders, as its href (decoded). @param {string} html */
export const linksIn = (html) => [...html.matchAll(/\shref="([^"]*)"/g)].map((m) => decode(m[1]));

/** The command palette's entries that are links, as their hrefs (the shell's palette, docs/capability-composer-plan.md 6.8). @param {string} html */
export const paletteLinks = (html) => [...html.matchAll(/<a class="wb-pal-item[^"]*" href="([^"]*)"/g)].map((m) => decode(m[1]));

/**
 * The catalog the fake answers the composer's observation tests: the circuits contract's example rows, and a row for each
 * capability the stored composition's example pins (its id, namespace, definition digest and declared name), so the
 * cards an observation run places are the contracts' own.
 */
export function composeCatalog() {
  const rows = structuredClone(schemaOf('external/sfx-api/circuits.schema.json').examples[0]);
  for (const card of schemaOf('workbench/composition.schema.json').examples[0].candidate.cards) {
    const c = card.capability;
    if (!rows.some((/** @type {any} */ r) => r.capabilityId === c.capabilityId)) rows.push({ capabilityId: c.capabilityId, namespaceId: c.namespaceId, definitionDigest: c.definitionDigest, name: c.name, scenarioCount: c.scenarioCount, circuitAvailable: true });
  }
  return rows;
}

/**
 * The real views, with one view's data patched by a fixture while one is set (states an observation run can't reach): the real
 * app's own page context with the fixture's data in place of the server's, asserted against page-context first.
 * @param {(key: string, ctx: any) => void} [record]
 */
export function composeViews(record) {
  const real = defaultViewLoader();
  /** @type {Patch | null} */
  let patch = null;
  /** The last page drawn: its view and the context it was drawn from. @type {{key: string, ctx: any} | null} */
  let last = null;
  /** @param {string} key */
  const loadView = async (key) => {
    const mod = /** @type {{default: (ctx: any) => unknown}} */ (await real(key));
    return {
      default: (/** @type {any} */ ctx) => {
        const shown = patch && patch.key === key ? { ...ctx, data: { ...ctx.data, ...patch.data } } : ctx;
        if (shown !== ctx) assertContract(contractId('page-context.schema.json'), shown, `workbench compose fixture "${patch?.label}"`);
        record?.(key, shown);
        last = { key, ctx: shown };
        return mod.default(shown);
      },
    };
  };
  return { loadView, /** @param {Patch | null} p */ set: (p) => void (patch = p), /** The last page drawn (its view key and context), or null. */ last: () => last };
}

/**
 * Requests as one browser makes them: its credentials on every request, and same-origin form posts.
 * @param {any} app @param {Fetch} fetch @param {{cookie?: string, auth?: Record<string, string>}} who
 */
export function composeBrowser(app, fetch, who) {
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

/** @typedef {ReturnType<typeof composeBrowser>} Browser */

/**
 * What each track's drive receives.
 * @typedef {{
 *   t: import('node:test').TestContext,
 *   owner: {app: any, fake: any, principalId: string},
 *   clock: {t: number},
 *   b: Browser,
 *   signedIn: () => Promise<Browser>,
 *   glass: Browser,
 *   off: Browser,
 *   views: ReturnType<typeof composeViews>,
 *   expect: (b: Browser, label: string, p: string, status: number) => Promise<Response>,
 *   submit: (b: Browser, label: string, page: Response, action: string, match: Record<string, string>, opts?: {set?: Record<string, string>, status?: number, observe?: boolean}) => Promise<{fields: URLSearchParams, page: Response, location: string}>,
 *   postBody: (b: Browser, label: string, page: Response, action: string, body: Record<string, string>, opts?: {status?: number, observe?: boolean}) => Promise<{page: Response, location: string}>,
 *   story: {id: string, path: string},
 *   stored: () => Promise<any[]>,
 *   seed: (doc: any) => Promise<void>,
 *   onPost?: (intent: string, label: string, body: Record<string, string>) => void,
 *   onRedirect?: (label: string, location: string) => void,
 *   promotion: ReturnType<typeof import('./workbench-compose-promotion.js').promotionStandIns>,
 * }} ComposeDrive
 *   story: the composition the foundation's steps leave for the tracks (three cards, one binding). postBody: a post
 *   built from a contract's example with the page's form token, for a scaffold whose form no view renders yet (each
 *   track replaces its use with its rendered form). seed: put a document in the store as it is (fixtures for states a
 *   observation run can't reach through posts: a kept check, another person's composition).
 */

/**
 * Drive the Capability Composer through every state.
 * @param {{
 *   t: import('node:test').TestContext,
 *   boot: Boot,
 *   bootOpts: Record<string, unknown>,
 *   views: ReturnType<typeof composeViews>,
 *   fetchFor: (app: any) => Fetch,
 *   onPost?: (intent: string, label: string, body: Record<string, string>) => void,
 *   onRedirect?: (label: string, location: string) => void,
 * }} ctx
 * @returns {Promise<{apps: any[]}>}
 */
export async function driveCompose({ t, boot, bootOpts, views, fetchFor, onPost, onRedirect }) {
  const clock = { t: START };
  /** Runs admitted by an approval the observation run posted through a rendered form: the only admissions X2 allows. */
  let approvals = 0;
  // The events read at its shipped decoded bound: compose orchestrations read a real run's whole events (the derivation
  // cases' 94573e62, test/fixtures/composition-promotion-cases), past the test policy's small bound for the API observation tests.
  const events = testPolicy().operations;
  // The estate database's one read and the consumer's authoring, as a promotion reaches them (stood in).
  const promotion = promotionStandIns();
  const owner = await bootIdentity(t, boot, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, roles: /** @type {any} */ (['workbench']), now: () => clock.t, boot: { ...bootOpts, estateDatabase: promotion.estateDatabase, estateAuthoring: promotion.estateAuthoring }, policy: { operations: { ...events, readRunEvents: { ...events.readRunEvents, maxDecodedBytes: sfxApiPolicy.operations.readRunEvents.maxDecodedBytes } } } });
  owner.fake.setCatalog(composeCatalog());
  const fetch = fetchFor(owner.app);
  const signedIn = async () => {
    const { cookie } = await signIn(owner.app);
    assert.ok(cookie, 'the owner signs in with SideFX');
    return composeBrowser(owner.app, fetch, { cookie: /** @type {string} */ (cookie) });
  };
  const b = await signedIn();

  /** @type {ComposeDrive['expect']} */
  const expect = async (br, label, p, status) => {
    const res = await br.get(label, p);
    assert.equal(res.status, status, `${label}: status`);
    return res;
  };
  /** @type {ComposeDrive['submit']} */
  const submit = async (br, label, page, action, match, opts = {}) => {
    const fields = workbenchForm(page.text, action, match);
    assert.ok(fields, `${label}: the page renders the form ${JSON.stringify(match)} posting to ${action}`);
    for (const [k, v] of Object.entries(opts.set ?? {})) fields.set(k, v);
    if (opts.observe !== false) onPost?.(String(fields.get('intent')), label, Object.fromEntries(fields));
    const res = await br.post(label, action, fields);
    assert.equal(res.status, opts.status ?? 303, `${label}: status`);
    if (res.status !== 303) return { fields, page: res, location: '' };
    const location = String(res.headers.location);
    if (fields.get('intent') === 'approve' && noticeIn(location) === 'admitted') approvals += 1;
    onRedirect?.(label, location);
    return { fields, page: await br.get(`${label} -> ${location}`, location), location };
  };
  /** @type {ComposeDrive['postBody']} */
  const postBody = async (br, label, page, action, body, opts = {}) => {
    // The token of a form posting to this action: a workbench form's, bound to the viewer (not the sign-out form's).
    const token = workbenchForm(page.text, action, {})?.get('_token');
    assert.ok(token, `${label}: the page renders a form posting to ${action}, with its token`);
    const fields = new URLSearchParams({ _token: /** @type {string} */ (token), ...body });
    if (opts.observe !== false) onPost?.(String(fields.get('intent')), label, Object.fromEntries(fields));
    const res = await br.post(label, action, fields);
    assert.equal(res.status, opts.status ?? 303, `${label}: status`);
    if (res.status !== 303) return { page: res, location: '' };
    const location = String(res.headers.location);
    onRedirect?.(label, location);
    return { page: await br.get(`${label} -> ${location}`, location), location };
  };
  const stored = async () => (await owner.app.content.list('compositions')).map((/** @type {any} */ r) => r.doc);
  /** @param {any} doc */
  const seed = async (doc) => void (await owner.app.content.put('compositions', doc.id, doc));

  /** The latest composition (6.8): a 303 and nothing else. @param {Browser} br @param {string} label @param {string} to */
  const latest = async (br, label, to) => {
    const res = await expect(br, label, paths.composeLatest(), 303);
    const location = String(res.headers.location);
    assert.equal(location, to, `${label}: where it answers`);
    onRedirect?.(label, location);
    return br.get(`${label} -> ${location}`, location);
  };

  // ------------------------------------------------- the foundation's states: a composition made, placed and bound
  await latest(b, 'the latest composition (none yet: the compositions page)', paths.compose());
  const list = await expect(b, 'compositions (none yet)', paths.compose(), 200);
  const made = await submit(b, 'new composition', list, paths.compose(), { intent: 'compose-new' });
  assert.equal(noticeIn(made.location), 'composition-created', 'New composition starts one');
  const id = compositionIn(made.location);
  const at = paths.composition(id);
  const rows = composeCatalog().filter((/** @type {any} */ r) => typeof r.definitionDigest === 'string');
  assert.ok(rows.length >= 3, 'the catalog lists three capabilities a card can pin');
  let page = made.page;
  // Place three cards (the catalog track replaces these posts with the catalog panel's Add forms).
  for (const [i, row] of rows.slice(0, 3).entries()) {
    const rev = String((await stored()).find((d) => d.compositionId === id)?.candidate.revision);
    const placed = await postBody(b, `place card ${i + 1}`, page, at, { intent: 'compose-place', at: rev, capability: row.capabilityId, namespace: row.namespaceId });
    assert.equal(noticeIn(placed.location), 'card-placed', `card ${i + 1} is placed`);
    page = placed.page;
  }
  let doc = (await stored()).find((d) => d.compositionId === id);
  assert.equal(doc.candidate.cards.length, 3, 'three cards are on the canvas');
  for (const c of doc.candidate.cards) assert.equal(c.capability.readBy, owner.principalId.toLowerCase(), "a card is resolved from the person's own read (CC3)");
  // Bind the first card's product to the second's input (the edits track replaces this with the outline's form).
  const [c1, c2] = doc.candidate.cards;
  const product = c1.contracts.find((/** @type {any} */ k) => k.role === 'OUTCOME');
  const input = c2.contracts.find((/** @type {any} */ k) => k.role === 'INPUT');
  const bound = await postBody(b, 'bind', page, at, { intent: 'compose-bind', at: String(doc.candidate.revision), from: `${c1.id}|${product.role}|${product.contractId}`, to: `${c2.id}|${input.role}|${input.contractId}` });
  assert.equal(noticeIn(bound.location), 'bound', 'a binding is drawn, unchecked');
  doc = (await stored()).find((d) => d.compositionId === id);
  const stale = await postBody(b, 'bind again from the earlier revision (stale)', bound.page, at, { intent: 'compose-bind', at: String(doc.candidate.revision - 1), from: `${c1.id}|${product.role}|${product.contractId}`, to: `${c2.id}|${input.role}|${input.contractId}` });
  assert.equal(noticeIn(stale.location), 'conflict', 'a form rendered for an earlier revision changes nothing');
  // Rename, the delete confirmation; another person's composition and an unknown one answer 404 (CC12).
  const renamed = await submit(b, 'rename', bound.page, at, { intent: 'compose-rename' }, { set: { title: rows[0].name ?? 'x' } });
  assert.equal(noticeIn(renamed.location), 'composition-renamed');
  await expect(b, 'delete confirmation', paths.withQuery(at, { confirm: 'delete' }), 200);
  const other = structuredClone(schemaOf('workbench/composition.schema.json').examples[0]);
  await seed(other);
  await expect(b, "another person's composition (404)", paths.composition(other.compositionId), 404);
  await expect(b, 'an unknown composition (404)', paths.composition('m000000000000'), 404);
  await expect(b, "another person's composition's simulate page (404)", paths.composeSimulate(other.compositionId), 404);
  await expect(b, "another person's composition's review (404)", paths.composeReview(other.compositionId), 404);

  // The command palette (6.8): New composition and the latest composition on every page; on a composition's pages its
  // Walkthrough and Review (Check is drawn unavailable while no check is published, U31). Each entry's target answers.
  const shown = await latest(b, 'the latest composition (the one last changed)', at);
  const entries = paletteLinks(shown.text);
  const targets = [paths.compose(), paths.composeLatest(), paths.withQuery(paths.composeSimulate(id), { kind: 'walkthrough' }), paths.composeReview(id)];
  for (const target of targets) assert.ok(entries.includes(target), `the palette links to ${target}`);
  for (const target of targets.filter((x) => x !== paths.composeLatest())) await expect(b, `the palette's entry: ${target}`, target, 200);
  assert.ok(paletteLinks((await expect(b, 'the palette on the workbench home', paths.home(), 200)).text).includes(paths.composeLatest()), 'every workbench page offers the latest composition');

  // Each panel named as the right column and the phone's sheet (?panel=), with its close link.
  for (const panel of schemaOf('query/workbench.schema.json').properties.panel.enum) await expect(b, `the ${panel} panel named`, paths.withQuery(at, { panel }), 200);
  // The pages each track builds on, as the foundation leaves them.
  await expect(b, 'simulate', paths.composeSimulate(id), 200);
  await expect(b, 'review', paths.composeReview(id), 200);
  await expect(b, 'an assembly (not published)', paths.composeAssembly('assembly-1'), 200);

  // A viewer without a SideFX session (break-glass): no compositions of its own, and nothing it can start.
  const glass = composeBrowser(owner.app, fetch, { auth: breakGlassAuth(owner.app) });
  const glassList = await expect(glass, 'break-glass: compositions (needs a SideFX session)', paths.compose(), 200);
  const refused = await submit(glass, 'break-glass: new composition', glassList, paths.compose(), { intent: 'compose-new' });
  assert.equal(noticeIn(refused.location), 'needs-identity', 'a viewer without a SideFX session keeps no composition');
  await expect(glass, "break-glass: the owner's composition (404)", at, 404);
  await latest(glass, 'break-glass: the latest composition (none of its own: the compositions page)', paths.compose());

  // SideFX sign-in off.
  const offApp = await boot(t, { ...bootOpts, env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, now: () => clock.t });
  const off = composeBrowser(offApp, fetchFor(offApp), { auth: breakGlassAuth(offApp) });
  await expect(off, 'sign-in off: compositions', paths.compose(), 200);

  // ------------------------------------------------- each track's states
  /** @type {ComposeDrive} */
  const drive = { t, owner, clock, b, signedIn, glass, off, views, expect, submit, postBody, story: { id, path: at }, stored, seed, onPost, onRedirect, promotion };
  await driveDocuments(drive);
  await driveEdits(drive);
  await driveCanvas(drive);
  // A composition no run it was derived from has nothing to read for a circuit: ?view=spatial draws the canvas as ever, and offers no switch.
  const notDerived = await expect(b, 'the story at ?view=spatial (derived from no run: drawn Flat)', paths.withQuery(at, { view: 'spatial' }), 200);
  const flat = views.last()?.ctx.data;
  assert.ok(flat?.view === 'flat' && !('spatial' in flat) && !('spatialCatalog' in flat) && !notDerived.text.includes('ee-root'), 'a composition derived from no run is drawn Flat at ?view=spatial');
  await driveSimulate(drive);
  await driveAsk(drive);
  await driveProposals(drive);
  await driveProposalViews(drive);
  // Composition by reference (flight frontier-composition-correction-20261116): every case, derived, composed and promoted.
  const composed = await driveComposition(drive);
  const promotionFacts = composed.promotion;
  const orchestrationFacts = composed.orchestration;

  assert.equal(owner.fake.admissions.length, approvals, 'nothing in the Capability Composer admits a run but an approval, one run each (X2, W1, W2, CC1)');
  return { apps: [owner.app, offApp], promotionFacts, orchestrationFacts };
}

/**
 * @param {{
 *   t: import('node:test').TestContext,
 *   grab: (app: any, label: string, req: RequestOptions) => Promise<any>,
 *   bootReal: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 * }} ctx
 */
export async function renderWorkbenchComposePages({ t, grab, bootReal }) {
  const views = composeViews();
  await driveCompose({ t, boot: bootReal, bootOpts: { loadView: views.loadView }, views, fetchFor: (app) => (label, req) => grab(app, `workbench compose: ${label}`, req) });
}

/**
 * @param {{t: import('node:test').TestContext, add: (file: string, label: string, value: unknown) => void, page?: (label: string, res: Response, app: any) => void}} ctx
 *   page: told of every response the observation run gets (scripts/compose/check-observed.mjs measures the pages from it; the contract observation tests passes none)
 * @returns {Promise<{orchestration: Map<string, Record<string, any>>}>} each derivation case's screen facts, by its id
 */
export async function observeWorkbenchCompose({ t, add, page }) {
  /** @type {{key: string, ctx: any}[]} */
  const seen = [];
  const views = composeViews((key, ctx) => seen.push({ key, ctx }));
  /** Every distinct stored document of each collection during the observation run. @type {Record<string, Map<string, any>>} */
  const kept = { compositions: new Map(), 'composition-revisions': new Map(), workbench: new Map() };
  /** @param {string} label @param {string} location */
  const query = (label, location) =>
    add('query/workbench.schema.json', label, readQuery(/** @type {any} */ (querySchemas).workbench, /** @type {any} */ (queryValidators).workbench, new URL(location, 'http://redirect.invalid').searchParams));

  const { apps, promotionFacts, orchestrationFacts } = await driveCompose({
    t,
    boot: startApp,
    bootOpts: { loadView: views.loadView, publicDir: PUBLIC_DIR, captureLogs: true },
    views,
    fetchFor: (app) => {
      const snapshot = async () => {
        for (const collection of /** @type {const} */ (['compositions', 'composition-revisions', 'workbench'])) for (const { doc } of await app.content.list(collection)) kept[collection].set(JSON.stringify(doc), doc);
      };
      return async (label, req) => {
        await snapshot();
        const res = await app.request(req);
        page?.(label, res, app);
        for (const m of res.text.matchAll(/\shref="([^"#]*)"/g)) {
          const href = decode(m[1]);
          if (href.startsWith(endpoints.adminWorkbench) && href.includes('?')) query(`workbench compose: ${label}: link ${href}`, href);
        }
        await snapshot();
        return res;
      };
    },
    onPost: (intent, label, body) => add(`workbench/input/${intent}.schema.json`, `workbench compose: ${label}: the post`, body),
    onRedirect: (label, location) => query(`${location} (redirect after workbench compose: ${label})`, location),
  });

  // Promotion by reference: the measured facts per case, and every promotion request prepared (the declared change the
  // policy names, its DSL text binding the composition's cards as providers).
  for (const fact of promotionFacts) add('observed/composition-promotion.schema.json', `workbench compose: promotion case ${fact.caseId}`, fact);
  const change = workbenchPolicy.compose.promotion.change;
  const requests = new Map();
  for (const conv of kept.workbench.values()) for (const turn of conv.turns) if (turn.invocation?.body.input?.contractId === change.contractId && turn.invocation.body.input.changeKind === change.changeKind) requests.set(JSON.stringify(turn.invocation.body.input), turn.invocation.body.input);
  [...requests.values()].forEach((r, i) => add('workbench/compose/promotion-request.schema.json', `workbench compose: promotion request ${i + 1} (${r.payload.source.length} characters)`, r));
  // Composition economy (architecture/composition-economy, exercised): every composition, kept revision and promotion
  // request this observation tests stored or prepared, in bytes.
  [...requests.values()].forEach((r, i) => add('architecture/composition-economy.schema.json', `workbench compose: promotion request ${i + 1}, in bytes`, storedEconomy('promotion-request', r)));
  [...kept.compositions.values()].forEach((doc, i) => add('architecture/composition-economy.schema.json', `workbench compose: stored composition ${i + 1} (${doc.compositionId} r${doc.candidate.revision}), in bytes`, storedEconomy('composition', doc)));
  [...kept['composition-revisions'].values()].forEach((doc, i) => add('architecture/composition-economy.schema.json', `workbench compose: kept revision ${i + 1} (${doc.id}), in bytes`, storedEconomy('composition-revision', doc)));
  [...kept.compositions.values()].forEach((doc, i) => add('workbench/composition.schema.json', `workbench compose: stored composition ${i + 1} (${doc.compositionId} r${doc.candidate.revision})`, doc));
  [...kept.workbench.values()].forEach((doc, i) => add('workbench/conversation.schema.json', `workbench compose: stored conversation ${i + 1} (${doc.conversationId}${doc.compositionId ? `, composition ${doc.compositionId}` : ''})`, doc));
  [...kept['composition-revisions'].values()].forEach((doc, i) => add('workbench/composition-revision.schema.json', `workbench compose: kept revision ${i + 1} (${doc.id})`, doc));
  for (const [i, app] of apps.entries()) {
    app.logs().forEach((/** @type {any} */ record, /** @type {number} */ n) => add('observed/log-record.schema.json', `workbench compose app ${i + 1} log line ${n + 1} ("${record.msg}")`, record));
  }
  const keys = new Set(seen.map((s) => s.key));
  for (const key of ['workbench-compose-list', 'workbench-compose', 'workbench-compose-simulate', 'workbench-compose-review', 'workbench-compose-assembly']) assert.ok(keys.has(key), `the observation run rendered ${key}`);
  for (const { key, ctx } of seen) {
    add('page-context.schema.json', `workbench compose: ctx for view "${key}" at ${ctx.path}`, ctx);
    // The Spatial view's scene and the catalog of the kinds it draws, as the page carries them (compose/spatial, compose/spatial-catalog).
    if (ctx.data?.spatial) {
      add('workbench/compose/spatial.schema.json', `workbench compose: the scene at ${ctx.path}`, ctx.data.spatial);
      add('workbench/compose/spatial-catalog.schema.json', `workbench compose: the scene's catalog at ${ctx.path}`, ctx.data.spatialCatalog);
    }
  }
  // Every OV3 answer the composer recognized as a proposal, as answered (workbench/composition-proposal: CC9).
  const proposals = new Map();
  for (const { ctx } of seen) for (const item of ctx.data?.proposal?.items ?? []) if (item.record) proposals.set(JSON.stringify(item.record), item.record);
  [...proposals.values()].forEach((record, i) => add('workbench/composition-proposal.schema.json', `workbench compose: proposal ${i + 1}, as recognized`, record));
  // Compose orchestrations: each derivation case's screen facts, for the case's record (./compose-orchestration.js).
  return { orchestration: orchestrationFacts };
}

/**
 * The answer a kept check's verdicts came from, as its run answers it (the estate's check: each binding's holds and
 * findings, admissible, and what it said about the whole): the composer reads its findings there, never from the
 * composition (src/server/workbench/compose-check.js). The findings stand in for the estate's, by binding.
 * @param {any} check a kept check (compose-defs check) @param {{whole?: Record<string, unknown>[]}} [o]
 */
export function checkAnswer(check, o = {}) {
  return {
    candidateDigest: check.answer.candidateDigest,
    admissible: check.answer.admissible,
    bindings: check.answer.bindings.map((/** @type {any} */ b) => ({ id: b.id, holds: b.holds, findings: [{ contractId: 'candidate-binding-finding.v1', binding: b.id, code: b.holds ? 'CONTRACT_ACCEPTED' : 'CONTRACT_REFUSED', about: 'CONTRACT' }] })),
    findings: o.whole ?? [{ contractId: 'candidate-finding.v1', code: 'INPUTS_EXPOSED', subjects: ['c1 ticker-request.v1', 'c4 ticker-request.v1'] }],
  };
}
