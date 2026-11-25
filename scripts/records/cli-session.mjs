// @ts-check
/**
 * The installed SideFX CLI's user session (Windows, macOS and Linux), for the records scripts' --cli-session (p0-2-evidence.mjs,
 * compose-evidence.mjs): the established credential custody path (docs/records/README.md). The module is the one the `sfx-api` command on PATH launches, as its
 * shim names it, never a directory picked by name; the session's endpoint and bearer are validated against
 * records/cli-session (scripts/records/generated/records.js) before either is used, and neither is ever printed, logged
 * or written.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { describeErrors } from '../../src/lib/validate.js';
import { schemas as recordSchemas, validators as recordValidators } from './generated/records.js';

/**
 * The module the installed `sfx-api` command launches. The first directory on PATH that holds its shim is the one a shell
 * launches it from, and the shim names the module by its absolute path. It must name exactly one, and it must be the CLI's own
 * api-client folder.
 *   Windows (LOCALAPPDATA set): the shim is sfx-api.cmd, which runs the sfx-api.ps1 beside it, or sfx-api.ps1; the module is
 *     %LOCALAPPDATA%\sfx\api-client\<hex>\sfx-api.mjs.
 *   macOS and Linux: the shim is the executable `sfx-api` (`exec node "$HOME/.local/share/sfx/api-client/sfx-api.mjs" "$@"`);
 *     the module is <home>/.local/share/sfx/api-client/sfx-api.mjs, as the CLI itself places it.
 * @param {{PATH?: string, LOCALAPPDATA?: string, HOME?: string}} [env]
 * @returns {{module: string} | {why: string}}
 */
export function launchedModule(env = process.env) {
  const local = env.LOCALAPPDATA;
  if (!local) return launchedPosixModule(env);
  const root = path.join(local, 'sfx', 'api-client');
  for (const dir of (env.PATH ?? '').split(path.delimiter).filter(Boolean)) {
    const shims = ['sfx-api.cmd', 'sfx-api.ps1'].map((f) => path.join(dir, f)).filter((f) => fs.existsSync(f));
    if (!shims.length) continue;
    const named = [...new Set(shims.flatMap((f) => [...fs.readFileSync(f, 'utf8').matchAll(/[A-Za-z]:\\[^'"\r\n]*?\\sfx-api\.mjs/g)].map((m) => m[0])))];
    if (named.length !== 1) return { why: `The sfx-api shim in ${dir} names ${named.length} modules, not one, so it is not used.` };
    const module = named[0];
    const parts = path.relative(root, module).split(path.sep);
    if (parts.length !== 2 || !/^[0-9a-f]{16,64}$/.test(parts[0]) || parts[1] !== 'sfx-api.mjs') return { why: `The sfx-api shim in ${dir} launches ${module}, which is not %LOCALAPPDATA%\\sfx\\api-client\\<hex>\\sfx-api.mjs, so it is not used.` };
    if (!fs.existsSync(module)) return { why: `The module the sfx-api shim in ${dir} launches does not exist: ${module}` };
    return { module };
  }
  return { why: 'No sfx-api command (sfx-api.cmd or sfx-api.ps1) is on PATH: install the SideFX CLI, or run without --cli-session.' };
}

/**
 * macOS and Linux: the executable `sfx-api` shim's module, which must be <home>/.local/share/sfx/api-client/sfx-api.mjs.
 * @param {{PATH?: string, HOME?: string}} env
 * @returns {{module: string} | {why: string}}
 */
function launchedPosixModule(env) {
  const home = env.HOME || os.homedir();
  const expected = path.join(home, '.local', 'share', 'sfx', 'api-client', 'sfx-api.mjs');
  for (const dir of (env.PATH ?? '').split(path.delimiter).filter(Boolean)) {
    const shim = path.join(dir, 'sfx-api');
    if (!fs.existsSync(shim) || !fs.statSync(shim).isFile()) continue;
    const named = [...new Set([...fs.readFileSync(shim, 'utf8').matchAll(/(?:\$\{HOME\}|\$HOME|\/)[^'"\s]*?sfx-api\.mjs/g)]
      .map((m) => m[0].replace(/^\$\{HOME\}|^\$HOME/, home)))];
    if (named.length !== 1) return { why: `The sfx-api shim in ${dir} names ${named.length} modules, not one, so it is not used.` };
    const module = path.normalize(named[0]);
    if (module !== expected) return { why: `The sfx-api shim in ${dir} launches ${module}, which is not ${expected}, so it is not used.` };
    if (!fs.existsSync(module)) return { why: `The module the sfx-api shim in ${dir} launches does not exist: ${module}` };
    return { module };
  }
  return { why: 'No sfx-api command is on PATH: install the SideFX CLI, or run without --cli-session.' };
}

/**
 * Whether a session satisfies records/cli-session: [] when it does, else the rules it breaks with their places (never
 * a value).
 * @param {unknown} session
 * @returns {string[]}
 */
export function sessionViolations(session) {
  const validate = recordValidators['cli-session'];
  return validate(session) ? [] : describeErrors(/** @type {any} */ (validate.errors)).slice(0, 10);
}

/**
 * The installed SideFX CLI's user session, opened in this process from the module its command launches: its endpoint
 * and bearer, once they satisfy records/cli-session.
 * @returns {Promise<{endpoint: string, token: string} | {why: string}>}
 */
export async function openCliSession() {
  const found = launchedModule();
  if ('why' in found) return found;
  const cli = await import(pathToFileURL(found.module).href);
  if (typeof cli.configuration !== 'function') return { why: `${found.module} offers no configuration() to open its session with.` };
  /** @type {any} */
  let cfg;
  try {
    cfg = cli.configuration({ auth: 'user' });
  } catch (err) {
    return { why: `The installed SideFX CLI holds no user session (${err instanceof Error ? err.message : 'it refused'}): run \`sfx-api login\` first.` };
  }
  const session = { endpoint: cfg?.endpoint, token: cfg?.token };
  const broken = sessionViolations(session);
  if (broken.length) return { why: `The installed SideFX CLI's session violates ${recordSchemas['cli-session'].$id}, so it is not used:\n  ${broken.join('\n  ')}` };
  return { endpoint: String(session.endpoint), token: String(session.token) };
}
