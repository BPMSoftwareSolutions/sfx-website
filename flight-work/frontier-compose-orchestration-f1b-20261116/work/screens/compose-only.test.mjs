// The observed suite's and G2's checks, restricted to the Capability Composer's crawl (its import and derivation journeys
// among them), so they can be read while another track of the shared crawl aborts first. Not part of the repository:
// the same helpers, the same contracts, the same assertions (test/contracts/observed.test.js, test/helpers/observe.js
// rendered classes, test/invariants/security.test.js G2).
import test from 'node:test';
import assert from 'node:assert/strict';

const R = 'file:///c:/lab/repos/sfx-website/';
const { assertContract, contractId } = await import(`${R}test/helpers/contracts.js`);
const { observeWorkbenchCompose, renderWorkbenchComposePages } = await import(`${R}test/helpers/workbench-compose.js`);
const { observeComposeOrchestration } = await import(`${R}test/helpers/compose-orchestration.js`);
const { bootReal } = await import(`${R}test/helpers/real-app.js`);
const { assertCspSafe } = await import(`${R}test/helpers/csp.js`);
const { renderedClasses } = await import(`${R}test/helpers/markup.js`);

test('the compose crawl: every observed contract it feeds holds', async (t) => {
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
  let count = 0;
  for (const [id, list] of seen) {
    for (const { label, value } of list) {
      count++;
      try {
        assertContract(id, value, label);
      } catch (error) {
        failures.push(error instanceof Error ? error.message : String(error));
      }
    }
  }
  t.diagnostic(`${count} observations across ${seen.size} contracts`);
  for (const id of [...seen.keys()].sort()) t.diagnostic(`  ${id}: ${seen.get(id)?.length}`);
  assert.equal(failures.length, 0, failures.join('\n\n'));
});

test('the compose pages: CSP-safe, and every rendered class declared', async (t) => {
  /** @type {{label: string, status: number, html: string, origin: string}[]} */
  const out = [];
  const grab = async (/** @type {any} */ app, /** @type {string} */ label, /** @type {any} */ req) => {
    const res = await app.request(req);
    if (/text\/html/.test(String(res.headers['content-type']))) out.push({ label, status: res.status, html: res.text, origin: app.origin });
    return res;
  };
  await renderWorkbenchComposePages({ t, grab, bootReal });
  assert.ok(out.length > 0);
  for (const page of out) assertCspSafe(page.html, page.origin, `${page.label} (${page.status})`);
  const failures = [];
  for (const page of out) {
    try {
      assertContract(contractId('observed/rendered-classes.schema.json'), { source: 'page', classes: [...renderedClasses(page.html)] }, `${page.label} (${page.status})`);
    } catch (error) {
      failures.push(error instanceof Error ? error.message : String(error));
    }
  }
  t.diagnostic(`${out.length} compose pages rendered`);
  assert.equal(failures.length, 0, failures.join('\n\n'));
});
