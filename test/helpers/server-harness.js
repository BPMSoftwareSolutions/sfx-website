// @ts-check
/**
 * Test harness for the HTTP server: boots createApp on an ephemeral port with stubbed views,
 * a memory store and an isolated /public fixture, and exposes a raw HTTP client
 * (no automatic decompression or redirects, full header control).
 */
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { html } from '../../src/lib/html.js';
import { loadConfig } from '../../src/config.js';
import { createLogger } from '../../src/lib/logger.js';
import { createMemoryStore } from '../../src/store/memory.js';
import { createMemoryContentStore } from '../../src/store/content/memory.js';
import { createApp, ViewNotFoundError } from '../../src/app.js';

export const silentLogger = createLogger({ level: 'silent' });

/**
 * Views that record the context they were rendered with.
 * @param {{missing?: string[], throwing?: string[]}} [opts]
 */
export function stubViews(opts = {}) {
  /** @type {{key: string, ctx: import('../../src/views/layout.js').PageContext}[]} */
  const calls = [];
  /** @param {string} key */
  const loadView = async (key) => {
    if (opts.missing?.includes(key)) throw new ViewNotFoundError(key);
    return {
      /** @param {import('../../src/views/layout.js').PageContext} ctx */
      default: (ctx) => {
        if (opts.throwing?.includes(key)) throw new Error(`boom in ${key}`);
        calls.push({ key, ctx });
        // Padding keeps pages above the 1 KB compression threshold.
        return html`<!DOCTYPE html><html><head><title>${ctx.page?.title}</title></head><body><main data-view="${key}">${'lorem ipsum '.repeat(120)}</main></body></html>`;
      },
    };
  };
  return { loadView, calls, last: () => calls[calls.length - 1] };
}

/** Create a throwaway /public directory. */
export function publicFixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-public-'));
  fs.mkdirSync(path.join(dir, 'css'));
  fs.mkdirSync(path.join(dir, 'js'));
  fs.mkdirSync(path.join(dir, 'img'));
  fs.writeFileSync(path.join(dir, 'css', 'site.css'), `:root{--bg:#08090a}\n${'.card{padding:24px;margin:0 auto;}\n'.repeat(100)}`);
  fs.writeFileSync(path.join(dir, 'js', 'site.js'), `document.documentElement.classList.add('js');\n${'// comment line\n'.repeat(50)}`);
  fs.writeFileSync(path.join(dir, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/></svg>');
  fs.writeFileSync(path.join(dir, 'img', 'og.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]));
  fs.writeFileSync(path.join(dir, '.hidden'), 'secret');
  return dir;
}

/**
 * @param {import('node:test').TestContext | {after: (fn: () => unknown) => void}} t
 * @param {{
 *   env?: Record<string, string>,
 *   store?: import('../../src/store/keys.js').LeadStore,
 *   content?: import('../../src/store/content/documents.js').ContentStore,
 *   views?: ReturnType<typeof stubViews>,
 *   loadView?: import('../../src/app.js').ViewLoader,
 *   publicDir?: string,
 *   now?: () => number,
 *   captureLogs?: boolean,
 *   sfxApiPolicy?: import('../../src/policy/sfx-api.js').SfxApiPolicy,
 *   accessPolicy?: import('../../src/policy/access.js').AccessPolicy,
 *   estateReadingsPolicy?: import('../../src/policy/estate-readings.js').EstateReadingsPolicy,
 *   workbenchPolicy?: import('../../src/policy/workbench.js').WorkbenchPolicy,
 *   estateDatabase?: import('../../src/server/workbench/estate-database.js').EstateDatabase,
 *   estateAuthoring?: ReturnType<typeof import('../../src/server/workbench/estate-authoring.js').createEstateAuthoring>,
 * }} [opts]  captureLogs: keep every JSON line the server writes (debug level), exposed as logs().
 *   sfxApiPolicy: a contract-valid replacement for src/policy/sfx-api.json (test/helpers/sfx-api.js testPolicy).
 *   estateReadingsPolicy: a contract-valid replacement for src/policy/estate-readings.json (test/helpers/readings-admin.js)
 *   workbenchPolicy: a contract-valid replacement for src/policy/workbench.json (test/helpers/workbench-admin.js)
 *   estateDatabase: a stand-in for the estate's own database (test/helpers/workbench-declare.js)
 *   estateAuthoring: a stand-in for the consumer's own authoring (test/helpers/workbench-compose-promotion.js)
 */
export async function startApp(t, opts = {}) {
  const config = loadConfig({
    NODE_ENV: 'test',
    FORM_SECRET: 'test-secret',
    FORM_MIN_SECONDS: '0',
    LOG_LEVEL: opts.captureLogs ? 'debug' : 'silent',
    ...opts.env,
  });
  /** @type {string[]} */
  const lines = [];
  const logger = opts.captureLogs ? createLogger({ level: 'debug', write: (line) => lines.push(line) }) : silentLogger;
  const store = opts.store ?? createMemoryStore();
  const content = opts.content ?? createMemoryContentStore();
  const views = opts.views ?? stubViews();
  const publicDir = opts.publicDir ?? publicFixture();
  const app = createApp({ config, store, content, logger, loadView: opts.loadView ?? views.loadView, publicDir, now: opts.now, sfxApiPolicy: opts.sfxApiPolicy, accessPolicy: opts.accessPolicy, estateReadingsPolicy: opts.estateReadingsPolicy, workbenchPolicy: opts.workbenchPolicy, estateDatabase: opts.estateDatabase, estateAuthoring: opts.estateAuthoring, learningSources: opts.learningSources });
  const server = http.createServer(app.handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(undefined)));
  const port = /** @type {import('node:net').AddressInfo} */ (server.address()).port;
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(() => resolve(undefined)));
    if (!opts.publicDir) fs.rmSync(publicDir, { recursive: true, force: true });
  });
  return {
    port,
    config,
    store,
    content,
    views,
    app,
    /** @param {RequestOptions} [r] */
    request: (r) => request(port, r),
    origin: `http://127.0.0.1:${port}`,
    /** Parsed log records written so far (captureLogs only). @returns {Record<string, any>[]} */
    logs: () => lines.map((line) => JSON.parse(line)),
  };
}

/**
 * @typedef {Object} RequestOptions
 * @property {string} [method]
 * @property {string} [path]
 * @property {Record<string, string>} [headers]
 * @property {string | Buffer} [body]
 */

/**
 * @param {number} port
 * @param {RequestOptions} [r]
 * @returns {Promise<{status: number, headers: import('node:http').IncomingHttpHeaders, body: Buffer, text: string}>}
 */
export function request(port, r = {}) {
  return new Promise((resolve, reject) => {
    const body = r.body === undefined ? undefined : Buffer.isBuffer(r.body) ? r.body : Buffer.from(r.body);
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method: r.method ?? 'GET',
        path: r.path ?? '/',
        agent: false,
        headers: { ...(body ? { 'Content-Length': String(body.length) } : {}), ...r.headers },
      },
      (res) => {
        /** @type {Buffer[]} */
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const buf = Buffer.concat(chunks);
          resolve({ status: res.statusCode ?? 0, headers: res.headers, body: buf, text: buf.toString('utf8') });
        });
        res.on('error', reject);
      }
    );
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

/**
 * Encode a form body.
 * @param {Record<string, string>} fields
 */
export function formBody(fields) {
  return new URLSearchParams(fields).toString();
}

export const FORM_HEADERS = { 'Content-Type': 'application/x-www-form-urlencoded' };
