// @ts-check
/**
 * Estate readings on public pages, in the crawls (docs/sfx-api-integration-plan.md, Phase 2, I2.6): a page
 * whose content cites a reading renders its latest stored value with its provenance, from the content store,
 * never from the API.
 *
 *   renderReadingsPublicPages  every state such a page renders (no reading yet, a stored reading, a store that
 *                              can't give one), for G2 and the rendered-classes contract via real-app.js
 *   observeReadingsPublic      for the contract crawl (observe.js): the page contexts of those views
 *                              (page-context `readings`) and every log line they write
 *
 * The setup helpers (storedReading, contentWithReading, unreadableContent, citingPages, citedKinds) are shared
 * with the guards (G12, G13). Which pages cite a reading comes from the content itself, never a list here.
 * Inputs come from contract examples and policy, never typed by hand.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT_DIR } from '../../src/config.js';
import { defaultViewLoader } from '../../src/app.js';
import { pages } from '../../src/content/site.js';
import { contentExists, loadContent } from '../../src/content/load.js';
import { createMemoryContentStore } from '../../src/store/content/index.js';
import { contractId, exampleOf } from './contracts.js';
import { startApp } from './server-harness.js';

const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

/**
 * A reading as a capture stores it: the estate-reading contract's own example.
 * @returns {import('../../src/server/cms/readings.js').Reading}
 */
export function storedReading() {
  return /** @type {any} */ (exampleOf(contractId('cms/estate-reading.schema.json')));
}

/** A content store holding that reading, written create-only as the readings service writes it. */
export async function contentWithReading() {
  const content = createMemoryContentStore();
  const reading = storedReading();
  await content.put('readings', reading.id, reading, { ifMatch: null });
  return { content, reading };
}

/** A content store that can't list anything (storage down): pages render without their readings. */
export function unreadableContent() {
  return Object.assign(createMemoryContentStore(), {
    list: async () => {
      throw new Error('content storage down');
    },
  });
}

/**
 * Every estate reading kind a content value cites: an evidence record {kind: 'estate-reading', reading}
 * (contracts/content/evidence.schema.json estateReading) anywhere in it.
 * @param {unknown} value @param {Set<string>} [out]
 * @returns {Set<string>}
 */
function cited(value, out = new Set()) {
  if (Array.isArray(value)) for (const v of value) cited(v, out);
  else if (value !== null && typeof value === 'object') {
    const v = /** @type {Record<string, unknown>} */ (value);
    if (v.kind === 'estate-reading' && typeof v.reading === 'string') out.add(v.reading);
    for (const child of Object.values(v)) cited(child, out);
  }
  return out;
}

/** The kinds a registered page's content cites (empty for a page with code, or citing none). @param {{key: string}} page */
export function citedKinds(page) {
  return contentExists(`pages/${page.key}.json`) ? cited(loadContent(`pages/${page.key}.json`)) : new Set();
}

/** Registered pages whose content cites an estate reading. */
export function citingPages() {
  return pages.filter((p) => citedKinds(p).size > 0);
}

/**
 * @param {{
 *   t: import('node:test').TestContext,
 *   grab: (app: any, label: string, req: import('./server-harness.js').RequestOptions) => Promise<{status: number, text: string, headers: import('node:http').IncomingHttpHeaders}>,
 *   bootReal: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 * }} ctx
 */
export async function renderReadingsPublicPages({ t, grab, bootReal }) {
  const { content } = await contentWithReading();
  const states = /** @type {const} */ ([
    ['a stored reading', await bootReal(t, { content })],
    ['no reading yet', await bootReal(t, {})],
    ["a store that can't give one", await bootReal(t, { content: unreadableContent() })],
  ]);
  for (const [state, app] of states) {
    for (const page of citingPages()) await grab(app, `readings: ${page.path} (${state})`, { path: page.path });
  }
}

/**
 * @param {{t: import('node:test').TestContext, add: (file: string, label: string, value: unknown) => void}} ctx
 */
export async function observeReadingsPublic({ t, add }) {
  /** @type {{state: string, key: string, ctx: any}[]} */
  const seen = [];
  let state = '';
  const real = defaultViewLoader();
  /** @param {string} key */
  const loadView = async (key) => {
    const mod = await real(key);
    return { default: (/** @type {any} */ ctx) => (seen.push({ state, key, ctx }), mod.default(ctx)) };
  };
  /** @param {import('../../src/store/content/documents.js').ContentStore} [content] */
  const boot = (content) => startApp(t, { loadView, publicDir: PUBLIC_DIR, captureLogs: true, ...(content ? { content } : {}) });

  const { content, reading } = await contentWithReading();
  const states = /** @type {const} */ ([
    ['a stored reading', await boot(content)],
    ['no reading yet', await boot()],
    ["a store that can't give one", await boot(unreadableContent())],
  ]);
  for (const [label, app] of states) {
    state = label;
    for (const page of citingPages()) {
      const res = await app.request({ path: page.path });
      assert.equal(res.status, 200, `${page.path} renders with ${label}`);
      const ctx = seen.at(-1)?.ctx;
      // The crawl reaches what it observes: the stored reading arrives, and nothing else ever does.
      const expected = label === 'a stored reading' && citedKinds(page).has(reading.kind) ? { [reading.kind]: { value: reading.value, observedAt: reading.observedAt } } : {};
      assert.deepEqual(ctx?.readings, expected, `${page.path} receives the readings it cites (${label})`);
    }
  }

  for (const { state: s, key, ctx } of seen) add('page-context.schema.json', `ctx for view "${key}" at ${ctx.path} (readings: ${s})`, ctx);
  for (const [label, app] of states) {
    app.logs().forEach((/** @type {unknown} */ record, /** @type {number} */ i) => add('observed/log-record.schema.json', `readings (${label}) log line ${i + 1}`, record));
  }
}
