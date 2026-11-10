// @ts-check
/**
 * Entry point: `node server.js` (Azure App Service startup command).
 */
import http from 'node:http';
import path from 'node:path';
import { ROOT_DIR, loadConfig } from './src/config.js';
import { loadDotEnv } from './src/lib/dotenv.js';
import { createLogger, errorFields } from './src/lib/logger.js';
import { createStore } from './src/store/index.js';
import { createContentStore } from './src/store/content/index.js';
import { createApp } from './src/app.js';

loadDotEnv(path.join(ROOT_DIR, '.env'));

/** @type {import('./src/config.js').Config} */
let config;
try {
  config = loadConfig();
} catch (err) {
  // Invalid configuration (contracts/env.schema.json): refuse to start, with one readable log line.
  createLogger({ level: 'info' }).error('refusing to start: invalid configuration', errorFields(err));
  process.exit(1);
}
const logger = createLogger({ level: config.logLevel });

process.on('unhandledRejection', (reason) => {
  logger.error('unhandled promise rejection', errorFields(reason, { stack: true }));
});
process.on('uncaughtException', (err) => {
  logger.error('uncaught exception; exiting', errorFields(err, { stack: true }));
  process.exit(1);
});

if (config.formSecretGenerated) {
  logger.warn('FORM_SECRET is not set; using a random per-process secret. Set it in production so form tokens survive restarts and work across instances.');
}
if (config.isProduction && !config.siteUrl) {
  logger.warn('SITE_URL is not set; canonical URLs will be derived from the request host.');
}

const store = createStore(config, { logger });
try {
  await store.init();
} catch (err) {
  // Keep serving the site; form submissions will report a friendly error and /healthz/ready shows degraded.
  logger.error('lead storage failed to initialize', { store: store.describe, ...errorFields(err) });
}

const content = createContentStore(config, { logger });
try {
  await content.init();
} catch (err) {
  // Keep serving the site; content reads fail per request and /healthz/ready reports it.
  logger.error('content storage failed to initialize', { content: content.describe, ...errorFields(err) });
}

const app = createApp({ config, store, content, logger });

// keepAliveTimeout above typical proxy idle timeouts avoids 502s from reused, already-closed sockets.
const server = http.createServer({ requestTimeout: 120_000, headersTimeout: 60_000 }, app.handler);
server.keepAliveTimeout = 120_000;

server.listen(config.port, () => {
  logger.info('server listening', {
    port: config.port,
    env: config.nodeEnv,
    version: config.version,
    store: store.describe,
    content: content.describe,
    staticAssets: app.assets.count(),
    admin: config.adminPassword ? 'enabled' : 'disabled',
  });
});

let shuttingDown = false;
/** @param {string} signal */
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info('shutting down', { signal });
  server.close(() => {
    logger.info('server closed');
    process.exit(0);
  });
  server.closeIdleConnections();
  setTimeout(() => {
    logger.warn('forcing shutdown after timeout');
    server.closeAllConnections();
    process.exit(0);
  }, 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
