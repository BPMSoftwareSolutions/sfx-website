// @ts-check
/**
 * The declare page in tests (docs/authoring-flight-foundation.md): the real app with real views, signed in with SideFX
 * against the fake API, and a stand-in for the estate database (the website's own module is tested in
 * test/invariants/estate-database.test.js). Every answer is the stand-in's; every call it receives is recorded, so a test
 * can say what reached the estate database and what did not. Forms are posted as the page renders them
 * (workbench-forms.js), never typed by hand.
 */
import path from 'node:path';
import { ROOT_DIR } from '../../src/config.js';
import { defaultViewLoader } from '../../src/app.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { bootIdentity, signIn } from './identity.js';
import { FORM_HEADERS, startApp } from './server-harness.js';
import { workbenchForm } from './workbench-forms.js';

const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
export const paths = workbenchPaths(endpoints.adminWorkbench);

export const SOURCE_DIGEST = `sha256:${'1'.repeat(64)}`;
export const DOCUMENT_DIGEST = `sha256:${'2'.repeat(64)}`;

/** The answers the stand-in gives, by what is asked; absent, the usual success. @typedef {{compile?: any, declare?: any, status?: any, contracts?: any}} Answers */
/** @typedef {{op: 'compile' | 'declare' | 'status' | 'contracts', source?: string, isMcpTooling?: boolean, actor?: string, capabilityId?: string, capabilityIds?: readonly string[]}} Call */

/**
 * A stand-in estate database: configured with a target, or not, answering what it is given, recording each call.
 * @param {{configured?: boolean, signIn?: 'entra' | 'login'} & Answers} [opts]
 * @returns {import('../../src/server/workbench/estate-database.js').EstateDatabase & {calls: Call[], answers: Answers}}
 */
export function fakeEstateDatabase(opts = {}) {
  const configured = opts.configured ?? true;
  /** @type {Call[]} */
  const calls = [];
  /** @type {Answers} */
  const answers = { compile: opts.compile, declare: opts.declare, status: opts.status, contracts: opts.contracts };
  return {
    configured,
    target: configured ? { server: 'estate-sql.example.test', database: 'estate_db', signIn: opts.signIn ?? 'entra' } : null,
    calls,
    answers,
    async compile(source, actor) {
      calls.push({ op: 'compile', source, actor });
      return answers.compile ?? { disposition: 'compiled', capabilityId: 'pick-list', sourceDigest: SOURCE_DIGEST, documentDigest: DOCUMENT_DIGEST, diagnostics: [] };
    },
    async declare({ source, isMcpTooling }, actor) {
      calls.push({ op: 'declare', source, isMcpTooling, actor });
      return answers.declare ?? { disposition: 'declared', capabilityId: 'pick-list', capabilityVersion: 3, isMcpTooling, sourceDigest: SOURCE_DIGEST, documentDigest: DOCUMENT_DIGEST, changeId: 'change-7', receipt: 'receipt-7' };
    },
    async status(capabilityId) {
      calls.push({ op: 'status', capabilityId });
      return answers.status ?? { disposition: 'found', capabilityId, capabilityVersion: 3, isMcpTooling: true, change: { changeId: 'change-7', disposition: 'COMMITTED', changedAt: '2026-11-17T12:00:00', sourceDigest: SOURCE_DIGEST, documentDigest: DOCUMENT_DIGEST } };
    },
    async contracts(capabilityIds) {
      calls.push({ op: 'contracts', capabilityIds });
      return answers.contracts ?? { disposition: 'read', capabilities: new Map() };
    },
  };
}

/**
 * An app signed in as a person holding `roles`, with `estateDatabase` as the estate's database.
 * @param {import('node:test').TestContext} t
 * @param {ReturnType<typeof fakeEstateDatabase>} estateDatabase
 * @param {{roles?: import('../../src/policy/access.js').Role[]}} [opts]
 */
export async function bootDeclare(t, estateDatabase, opts = {}) {
  // Every context a view receives is kept, so a test can hold each to the page-context contract.
  /** @type {any[]} */
  const contexts = [];
  const views = defaultViewLoader();
  /** @type {import('../../src/app.js').ViewLoader} */
  const loadView = async (key) => {
    const view = await views(key);
    return { ...view, default: (/** @type {any} */ ctx) => { contexts.push(ctx); return view.default(ctx); } };
  };
  const boot = (/** @type {import('node:test').TestContext} */ t2, /** @type {any} */ o) => startApp(t2, { loadView, publicDir: PUBLIC_DIR, ...o });
  const { app } = await bootIdentity(t, boot, { roles: opts.roles ?? ['workbench'], boot: { estateDatabase } });
  const { cookie } = await signIn(app);
  /** @type {Record<string, string>} */
  const session = cookie ? { Cookie: cookie } : {};
  return {
    app,
    contexts,
    estateDatabase,
    /** @param {string} [path] */
    get: (path = paths.declare()) => app.request({ path, headers: session }),
    /**
     * The page's own form with fields set, posted. A field in `unset` is left out, as an unchecked box is.
     * @param {{text: string}} page @param {Record<string, string>} set @param {string[]} [unset]
     */
    async submit(page, set, unset = []) {
      const fields = workbenchForm(page.text, paths.declare(), { intent: 'declare' });
      if (!fields) throw new Error('the page renders no declare form');
      for (const [k, v] of Object.entries(set)) fields.set(k, v);
      for (const k of unset) fields.delete(k);
      return app.request({ method: 'POST', path: paths.declare(), headers: { ...FORM_HEADERS, Origin: app.origin, ...session }, body: fields.toString() });
    },
  };
}
