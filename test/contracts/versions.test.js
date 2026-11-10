// @ts-check
/**
 * Contract versions on the real tree: every authored schema that changed since the base branch
 * (default origin/main, or $CONTRACTS_BASE_REF) carries a new version in its $id.
 * Skipped when git or the base ref is unavailable; CI runs the gate against the exact base commit
 * as a separate step (scripts/contracts/compat.mjs --require-base).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { runGate, formatViolation } from '../../scripts/contracts/compat.mjs';

test('authored contracts that changed since the base branch have a new version', (t) => {
  const result = runGate();
  if (result.status === 'skipped') {
    t.skip(result.reason);
    return;
  }
  assert.deepEqual(result.violations.map(formatViolation), [], `contract changes since ${result.base} must bump the version in $id`);
});
