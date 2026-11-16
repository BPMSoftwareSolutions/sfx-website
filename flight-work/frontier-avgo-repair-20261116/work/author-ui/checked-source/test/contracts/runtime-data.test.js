// @ts-check
/**
 * Runtime data contracts: every data file the image ships is validated when it loads
 * (src/content/load.js against src/generated/data-contracts.js). Generic: nothing here names a file.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadManifest } from '../../scripts/contracts/lib.mjs';
import { runtimeDataSources } from '../../scripts/contracts/generate.mjs';
import { dataContracts } from '../../src/generated/data-contracts.js';
import { assertDataContract } from '../../src/content/load.js';

const manifest = loadManifest();
const sources = runtimeDataSources(manifest);

/** Every JSON file under src/ (data the image ships). */
function shippedJson() {
  /** @type {string[]} */
  const out = [];
  /** @param {string} dir */
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) walk(f);
      else if (e.name.endsWith('.json')) out.push(path.relative(ROOT, f).split(path.sep).join('/'));
    }
  };
  walk(path.join(ROOT, 'src'));
  return out.sort();
}

test('every JSON data file shipped under src/ has a contract (no uncontracted runtime data)', () => {
  const missing = shippedJson().filter((f) => !sources.has(f));
  assert.deepEqual(missing, [], 'add a "sources" entry in contracts/manifest.json for each file');
});

test('the runtime module validates exactly the shipped data files, with the manifest\'s contracts', () => {
  assert.deepEqual(Object.keys(dataContracts).sort(), [...sources.keys()].sort());
  for (const [file, schemas] of sources) {
    assert.deepEqual(dataContracts[file].map((c) => c.schema).sort(), [...schemas].sort(), file);
  }
});

test('every shipped data file satisfies its runtime validator', () => {
  for (const file of sources.keys()) {
    const data = JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
    assert.doesNotThrow(() => assertDataContract(file, data), file);
  }
});

test('a violating data file fails with every violation listed', () => {
  const [file] = [...sources.keys()];
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
  const broken = { ...data, unexpectedA: 1, unexpectedB: 2 };
  assert.throws(
    () => assertDataContract(file, broken),
    (err) => {
      const message = /** @type {Error} */ (err).message;
      return message.includes(file) && message.includes('unexpectedA') && message.includes('unexpectedB');
    }
  );
});

test('a data file without a contract is refused', () => {
  assert.throws(() => assertDataContract('src/content/not-registered.json', {}), /has no contract/);
});
