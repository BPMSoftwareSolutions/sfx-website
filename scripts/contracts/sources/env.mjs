// @ts-check
/**
 * Contract sources for the environment contract (contracts/env.schema.json).
 *
 * Read-only parsers that turn each delivery file into plain data, so the GENERIC contract suite can
 * validate it against a schema. Nothing here asserts anything: the rules live in
 *   contracts/env-settings.schema.json  (names known + literal values valid)
 *   contracts/env-ports.schema.json     (container port agrees everywhere)
 *   contracts/env-proof.schema.json     (the local proof's settings: no secret, no Azure storage)
 * Each parser throws when it cannot find what it expects, so a refactor of the source file fails
 * loudly instead of silently validating nothing.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDotEnv } from '../../../src/lib/dotenv.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
/** @param {string} rel */
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

const envSchema = JSON.parse(read('contracts/env.schema.json'));

/** App variables operators set: the source of truth for the generated env-names enum. */
export const envNames = Object.keys(envSchema.$defs.appVars.properties);

/**
 * @typedef {{file: string, names: string[], literals: Record<string, string>, undocumented?: string[]}} SettingsSource
 */

/**
 * A value is "literal" when it is a fixed string in the file; computed values contribute their name only.
 * @param {string} raw
 * @returns {string | null}
 */
function literal(raw) {
  const v = raw.trim().replace(/,$/, '');
  let m = /^'([^']*)'$/.exec(v);
  if (m) return m[1].includes('${') ? null : m[1];
  m = /^"([^"]*)"$/.exec(v);
  if (m) return m[1].includes('$') ? null : m[1];
  return null;
}

/**
 * @param {string} file
 * @param {[string, string | null][]} pairs  name -> literal value (null when computed)
 * @returns {SettingsSource}
 */
function settings(file, pairs) {
  if (!pairs.length) throw new Error(`${file}: no settings found (has the file been restructured?)`);
  /** @type {Record<string, string>} */
  const literals = {};
  for (const [name, value] of pairs) if (value !== null && value.trim() !== '') literals[name] = value;
  return { file, names: [...new Set(pairs.map(([n]) => n))], literals };
}

/**
 * Lines between a start marker and the first line that closes it.
 * @param {string} text @param {RegExp} start @param {RegExp} end @param {string} file
 */
function block(text, start, end, file) {
  const lines = text.split('\n');
  const from = lines.findIndex((l) => start.test(l));
  if (from < 0) throw new Error(`${file}: cannot find ${start}`);
  const to = lines.findIndex((l, i) => i > from && end.test(l));
  if (to < 0) throw new Error(`${file}: cannot find the end of the block starting ${start}`);
  return lines.slice(from + 1, to);
}

// .env.example ---------------------------------------------------------------
/** Documents every app variable: commented `# NAME=value` lines count as documented, but only
 *  uncommented lines are literal defaults. */
export const dotenvExample = (() => {
  const file = '.env.example';
  /** @type {[string, string | null][]} */
  const pairs = [];
  for (const line of read(file).split('\n')) {
    const m = /^\s*(#\s*)?([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(line);
    if (!m) continue;
    pairs.push([m[2], m[1] ? null : m[3].trim().replace(/^(['"])(.*)\1$/, '$2')]);
  }
  const src = settings(file, pairs);
  return { ...src, undocumented: envNames.filter((n) => !src.names.includes(n)) };
})();

// Dockerfile -------------------------------------------------------------------
const dockerfile = read('Dockerfile');

export const dockerfileEnv = (() => {
  const file = 'Dockerfile';
  // Join backslash continuations, then take every ENV instruction.
  const joined = dockerfile.replace(/\\\n/g, ' ');
  /** @type {[string, string | null][]} */
  const pairs = [];
  for (const line of joined.split('\n')) {
    const m = /^\s*ENV\s+(.+)$/.exec(line);
    if (!m) continue;
    for (const kv of m[1].trim().split(/\s+/)) {
      const eq = kv.indexOf('=');
      if (eq <= 0) throw new Error(`${file}: use ENV NAME=value form (got "${kv}")`);
      const value = kv.slice(eq + 1).replace(/^(['"])(.*)\1$/, '$2');
      pairs.push([kv.slice(0, eq), value.includes('$') ? null : value]);
    }
  }
  return settings(file, pairs);
})();

// scripts/deploy-container.ps1 --------------------------------------------------
const deployScript = read('scripts/deploy-container.ps1');

export const deployScriptSettings = (() => {
  const file = 'scripts/deploy-container.ps1';
  /** @type {[string, string | null][]} */
  const pairs = [];
  for (const line of block(deployScript, /^\$settings = \[ordered\]@\{/, /^\}/, file)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+?)\s*$/.exec(line);
    if (m) pairs.push([m[1], literal(m[2])]);
  }
  for (const m of deployScript.matchAll(/\$settings\['([A-Za-z_][A-Za-z0-9_]*)'\]\s*=\s*(.+)/g)) {
    pairs.push([m[1], literal(m[2])]);
  }
  return settings(file, pairs);
})();

// infra/resources.bicep ---------------------------------------------------------
export const bicepSettings = (() => {
  const file = 'infra/resources.bicep';
  const text = read(file);
  /** @type {[string, string | null][]} */
  const pairs = [];
  const lines = [
    ...block(text, /^var baseAppSettings = \{/, /^\}/, file),
    // Settings merged in conditionally, e.g. union(baseAppSettings, empty(x) ? {} : { NAME: value })
    ...block(text, /properties: union\(baseAppSettings/, /^\s*\}\)/, file),
  ];
  for (const line of lines) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*):\s*(.+?)\s*$/.exec(line);
    if (m) pairs.push([m[1], literal(m[2])]);
  }
  return settings(file, pairs);
})();

// .env.proof ----------------------------------------------------------------------
/** The local proof's settings (docs/sdlc.md), read with the app's own .env parser, as scripts/proof/local.mjs reads
 *  them; a commented line is not a setting. */
export const proofEnv = (() => {
  const file = '.env.proof';
  return settings(file, Object.entries(parseDotEnv(read(file))));
})();

// Container port ----------------------------------------------------------------
export const containerPorts = (() => {
  const expose = /^\s*EXPOSE\s+([0-9]+)\s*$/m.exec(dockerfile);
  if (!expose) throw new Error('Dockerfile: no EXPOSE <port>');
  const port = dockerfileEnv.literals.PORT;
  const websitesPort = deployScriptSettings.literals.WEBSITES_PORT;
  if (port === undefined) throw new Error('Dockerfile: ENV PORT is not a literal');
  if (websitesPort === undefined) throw new Error('scripts/deploy-container.ps1: WEBSITES_PORT is not a literal');
  return { dockerfilePort: port, dockerfileExpose: expose[1], websitesPort };
})();
