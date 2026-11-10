// @ts-check
/**
 * startApp (test/helpers/server-harness.js) with a capturing logger at debug level: every JSON line the
 * server writes is kept, so tests can observe the log stream against
 * contracts/observed/log-record.schema.json (the privacy invariant: no lead content, no secrets).
 */
import fs from 'node:fs';
import http from 'node:http';
import { loadConfig } from '../../src/config.js';
import { createLogger } from '../../src/lib/logger.js';
import { createMemoryStore } from '../../src/store/memory.js';
import { createApp } from '../../src/app.js';
import { publicFixture, request, stubViews } from './server-harness.js';
import { assertContract, contractId } from './contracts.js';

const LOG_RECORD = contractId('observed/log-record.schema.json');

/**
 * @param {import('node:test').TestContext} t
 * @param {{
 *   env?: Record<string, string>,
 *   store?: import('../../src/store/keys.js').LeadStore,
 *   now?: () => number,
 * }} [opts]
 */
export async function startLoggedApp(t, opts = {}) {
  /** @type {string[]} */
  const lines = [];
  const logger = createLogger({ level: 'debug', write: (line) => lines.push(line) });
  const config = loadConfig({ NODE_ENV: 'test', FORM_SECRET: 'test-secret', FORM_MIN_SECONDS: '0', LOG_LEVEL: 'debug', ...opts.env });
  const store = opts.store ?? createMemoryStore();
  const views = stubViews();
  const publicDir = publicFixture();
  const app = createApp({ config, store, logger, loadView: views.loadView, publicDir, now: opts.now });
  const server = http.createServer(app.handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(undefined)));
  const port = /** @type {import('node:net').AddressInfo} */ (server.address()).port;
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(() => resolve(undefined)));
    fs.rmSync(publicDir, { recursive: true, force: true });
  });

  /** @returns {Record<string, any>[]} */
  const logs = () => lines.map((line) => JSON.parse(line));
  return {
    store,
    views,
    /** @param {import('./server-harness.js').RequestOptions} [r] */
    request: (r) => request(port, r),
    logs,
    /**
     * Every line written so far satisfies the log-record contract; returns the parsed records.
     * @param {string} label
     */
    assertLogs(label) {
      const records = logs();
      records.forEach((record, i) => assertContract(LOG_RECORD, record, `${label}: log line ${i + 1} ("${record.msg}")`));
      return records;
    },
  };
}
