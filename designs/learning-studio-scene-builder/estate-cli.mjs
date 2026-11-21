// @ts-check
/**
 * One run of an estate capability, through the installed sfx-api command and the session `sfx login` keeps (no password is asked for and the
 * session is never shown): the input goes on stdin as ASCII, every other character a JSON escape so no console code page can change it, and
 * the outcome comes back as the command prints it, with the run's id from its progress line. Used by the Scene Builder design's tools
 * (ask.mjs, compose.mjs, compose-world.mjs); it has no command line. A wait limit (seconds) makes the command stop waiting for a run that
 * never answers; it does not cancel the run (the estate keeps it), and timedOut says so. readRun reads a retained run's outcome by its id.
 */
import { spawn } from 'node:child_process';

const RUN = /Run ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/;

/**
 * @param {string} capability @param {string} namespace @param {unknown} input @param {{wait?: number}} [options] wait: seconds to wait at most
 * @returns {Promise<{code: number | null, run: string | undefined, outcome: any, err: string, seconds: number, timedOut: boolean}>}
 */
export async function observe(capability, namespace, input, options = {}) {
  const args = ['capability', 'observe', capability, '--namespace', namespace, '--input', '-', '--input-type', 'json', '--json', ...(options.wait ? ['--timeout', String(options.wait)] : [])];
  const started = Date.now();
  const child = process.platform === 'win32'
    ? spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `$input | sfx-api ${args.join(' ')}; exit $LASTEXITCODE`], { windowsHide: true })
    : spawn('sfx-api', args);
  let out = '';
  let err = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { err += d; });
  child.stdin.end(JSON.stringify(input).replace(/[\u007f-￿]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`));
  const code = await new Promise((resolve) => child.on('close', resolve));
  /** @type {any} */
  let outcome = null;
  try { outcome = JSON.parse(out); } catch { /* none: the caller reports err */ }
  const seconds = Math.round((Date.now() - started) / 100) / 10;
  return { code: /** @type {number | null} */ (code), run: RUN.exec(err)?.[1], outcome, err, seconds, timedOut: !outcome && !!options.wait && seconds >= options.wait - 1 };
}

/**
 * A retained run's outcome, as the command prints it.
 * @param {string} run @returns {Promise<{code: number | null, outcome: any, err: string}>}
 */
export async function readRun(run) {
  if (!/^[0-9a-f-]{36}$/.test(run)) throw new Error(`no run id: ${run}`);
  const child = process.platform === 'win32'
    ? spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `sfx-api run ${run} --json; exit $LASTEXITCODE`], { windowsHide: true })
    : spawn('sfx-api', ['run', run, '--json']);
  let out = '';
  let err = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { err += d; });
  const code = await new Promise((resolve) => child.on('close', resolve));
  /** @type {any} */
  let outcome = null;
  try { outcome = JSON.parse(out); } catch { /* none: the caller reports err */ }
  return { code: /** @type {number | null} */ (code), outcome, err };
}
