// @ts-check
/**
 * Runtime data loader (Ring 0 mechanism). Data is JSON shipped under src/ (content, policies,
 * migrations, ...). Each file is a "sources" entry in contracts/manifest.json, and the generator
 * compiles its contract into src/generated/data-contracts.js. Every load is VALIDATED against that
 * contract: a file that violates it (or has no contract) fails fast at startup with every violation
 * listed, exactly like the environment check in src/config.js. CI and the editor validate the same
 * contracts earlier.
 *
 * Lives in lib/ so policy loaders and content loaders share it without lib/ ever depending on
 * content/ (test/invariants/deps.test.js enforces that transitively).
 *
 * Files are read synchronously at import time (fs, not JSON import attributes: no experimental
 * warnings on Node 20, identical behavior on Node 24).
 */
import fs from 'node:fs';
import { dataContracts } from '../generated/data-contracts.js';

const SRC_DIR = new URL('../', import.meta.url);
/** Set by scripts/contracts/generate.mjs while it regenerates the validators (see lib.mjs GENERATING). */
const GENERATING = Symbol.for('sfx.contracts.generating');

/**
 * Load and validate a data file shipped under src/.
 * @param {string} srcRelPath path relative to src/, e.g. 'content/site.json' or 'policy/http.json'
 * @returns {any}
 */
export function loadData(srcRelPath) {
  const file = `src/${srcRelPath}`;
  let data;
  try {
    data = JSON.parse(fs.readFileSync(new URL(srcRelPath, SRC_DIR), 'utf8'));
  } catch (err) {
    throw new Error(`${file}: ${/** @type {Error} */ (err).message}`);
  }
  if (!(/** @type {any} */ (globalThis)[GENERATING])) assertDataContract(file, data);
  return data;
}

/**
 * Whether a data file is shipped under src/ (and so has a contract to load it through).
 * @param {string} srcRelPath path relative to src/
 */
export function dataExists(srcRelPath) {
  return fs.existsSync(new URL(srcRelPath, SRC_DIR));
}

/**
 * Throw (listing every violation) unless `data` satisfies the contract(s) of `file`.
 * @param {string} file repo-relative path, e.g. 'src/content/site.json'
 * @param {unknown} data
 */
export function assertDataContract(file, data) {
  const contracts = dataContracts[file];
  if (!contracts || contracts.length === 0) {
    throw new Error(`${file} has no contract. Add it as a "sources" entry in contracts/manifest.json, then run: node scripts/contracts/generate.mjs`);
  }
  const problems = [];
  for (const { schema, validate } of contracts) {
    if (validate(data)) continue;
    for (const e of validate.errors ?? []) {
      const params = e.params && Object.keys(e.params).length ? ` ${JSON.stringify(e.params)}` : '';
      problems.push(`  ${e.instancePath || '(root)'} ${e.message ?? 'is invalid'}${params}  [${schema}]`);
    }
  }
  if (problems.length) {
    throw new Error(
      `${file} violates its contract:\n${problems.join('\n')}\n` +
        'If you changed data that other contracts derive lists from (routes, icons, roles, ...), regenerate: node scripts/contracts/generate.mjs'
    );
  }
}
