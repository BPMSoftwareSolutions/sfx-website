// @ts-check
/**
 * Observed contracts: every contract contracts/manifest.json lists under `observed` is checked against what
 * the running site actually emits (test/helpers/observe.js requests every route, form state, admin view,
 * export, feed, health probe, store, log line and response class). Generic: no shape is restated here. The
 * schemas are the assertions, and a contract the observation run never observed fails, so an `observed` enforcement
 * claim in contracts/boundaries.json can't be empty.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadManifest } from '../../scripts/contracts/lib.mjs';
import { assertContract } from '../helpers/contracts.js';
import { observeSite } from '../helpers/observe.js';

const manifest = loadManifest();

test('every observed contract holds for everything the running site emits', async (t) => {
  const seen = await observeSite(t);
  const declared = new Set(manifest.observed.map((/** @type {{schema: string}} */ o) => o.schema));
  assert.deepEqual([...seen.keys()].filter((id) => !declared.has(id)), [], 'observations of contracts the manifest does not list as observed');
  for (const { schema } of manifest.observed) {
    await t.test(schema, () => {
      const observations = seen.get(schema) ?? [];
      assert.ok(observations.length > 0, `${schema}: the observation run observed nothing it governs`);
      const failures = [];
      for (const { label, value } of observations) {
        try {
          assertContract(schema, value, label);
        } catch (error) {
          failures.push(error instanceof Error ? error.message : String(error));
        }
      }
      assert.equal(failures.length, 0, failures.join('\n\n'));
    });
  }
});
