// A scoped development run of the compose crawl and the composition observation only (not the suite): every
// observation it adds is held to its contract, as test/contracts/observed.test.js holds them; failures are printed.
//   NODE_OPTIONS=--max-old-space-size=4096 node --test flight-work/frontier-composition-correction-20261116/work/verify/compose-crawl.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { observeWorkbenchCompose } from '../../../../test/helpers/workbench-compose.js';
import { observeComposeOrchestration } from '../../../../test/helpers/compose-orchestration.js';
import { assertContract, contractId } from '../../../../test/helpers/contracts.js';

test('compose crawl, scoped', async (t) => {
  /** @type {Map<string, {label: string, value: unknown}[]>} */
  const seen = new Map();
  const add = (/** @type {string} */ file, /** @type {string} */ label, /** @type {unknown} */ value) => {
    const id = contractId(file);
    if (!seen.has(id)) seen.set(id, []);
    seen.get(id)?.push({ label, value });
  };
  const composed = await observeWorkbenchCompose({ t, add });
  observeComposeOrchestration(add, composed.orchestration);
  const failures = [];
  for (const [schema, list] of seen) for (const { label, value } of list) {
    try { assertContract(schema, value, label); } catch (e) { failures.push(String(e instanceof Error ? e.message : e).slice(0, 1500)); }
  }
  for (const id of ['observed/compose-orchestration', 'observed/composition-promotion']) {
    for (const [schema, list] of seen) if (schema.includes(id)) for (const { label, value } of list) {
      const v = /** @type {any} */ (value);
      const facts = Object.entries({ ...v, ...(v.screens ?? {}) }).filter(([, x]) => typeof x === 'boolean');
      console.log(label, facts.filter(([, x]) => !x).map(([k]) => k).join(', ') || 'all true');
    }
  }
  console.log('observed contracts:', seen.size, 'records:', [...seen.values()].reduce((n, l) => n + l.length, 0), 'failures:', failures.length);
  assert.equal(failures.length, 0, failures.slice(0, 12).join('\n\n'));
});
