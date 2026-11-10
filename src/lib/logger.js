// @ts-check
/**
 * Structured JSON-lines logger. App Service captures stdout into the log stream /
 * AppServiceConsoleLogs, where one JSON object per line is easy to query.
 */

const LEVELS = /** @type {const} */ ({ debug: 10, info: 20, warn: 30, error: 40, silent: 100 });

/**
 * @typedef {Object} Logger
 * @property {(msg: string, fields?: Record<string, unknown>) => void} debug
 * @property {(msg: string, fields?: Record<string, unknown>) => void} info
 * @property {(msg: string, fields?: Record<string, unknown>) => void} warn
 * @property {(msg: string, fields?: Record<string, unknown>) => void} error
 */

/**
 * @param {{level?: string, write?: (line: string) => void}} [opts]
 * @returns {Logger}
 */
export function createLogger(opts = {}) {
  const threshold = LEVELS[/** @type {keyof typeof LEVELS} */ (opts.level ?? 'info')] ?? LEVELS.info;
  const write = opts.write ?? ((line) => process.stdout.write(line));

  /** @param {'debug'|'info'|'warn'|'error'} level @param {string} msg @param {Record<string, unknown>} [fields] */
  function log(level, msg, fields) {
    if (LEVELS[level] < threshold) return;
    let line;
    try {
      line = JSON.stringify({ level, time: new Date().toISOString(), msg, ...fields });
    } catch {
      line = JSON.stringify({ level, time: new Date().toISOString(), msg, note: 'unserializable fields' });
    }
    write(line + '\n');
  }

  return {
    debug: (msg, fields) => log('debug', msg, fields),
    info: (msg, fields) => log('info', msg, fields),
    warn: (msg, fields) => log('warn', msg, fields),
    error: (msg, fields) => log('error', msg, fields),
  };
}

/**
 * Serializable summary of an error for log fields.
 * @param {unknown} err
 * @param {{stack?: boolean}} [opts]
 */
export function errorFields(err, opts = {}) {
  if (!(err instanceof Error)) return { error: String(err) };
  const e = /** @type {Error & {code?: unknown, status?: unknown}} */ (err);
  return {
    error: e.message,
    errorName: e.name,
    ...(e.code !== undefined ? { errorCode: e.code } : {}),
    ...(e.status !== undefined ? { errorStatus: e.status } : {}),
    ...(opts.stack ? { stack: e.stack } : {}),
  };
}
