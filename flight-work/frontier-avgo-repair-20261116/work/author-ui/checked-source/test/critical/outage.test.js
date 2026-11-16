// @ts-check
/**
 * Outage-critical checks: exactly the five the owner approved (docs/testing.md, C1–C5). Nothing is added here
 * without that approval. C2 and C3 also run against production on every deploy (the CI deploy job and
 * scripts/deploy-container.ps1 wait for /healthz to report the new build and require /healthz/ready to report
 * Azure Table storage). Every path, field and value comes from the registry, the policy or a contract.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pages } from '../../src/content/site.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { loadConfig } from '../../src/config.js';
import { createStore } from '../../src/store/index.js';
import { assertContract, contractId } from '../helpers/contracts.js';
import { submissionFor } from '../helpers/leads.js';
import { bootReal, formToken } from '../helpers/real-app.js';
import { PRODUCTION_ENV } from '../helpers/responses.js';
import { FORM_HEADERS, formBody } from '../helpers/server-harness.js';

test('C1: the app boots with production settings (the data and policy files are the contract suite\'s job)', async (t) => {
  const config = loadConfig(PRODUCTION_ENV);
  assert.equal(config.isProduction, true);
  const app = await bootReal(t, { env: PRODUCTION_ENV });
  assert.equal((await app.request({ path: endpoints.health })).status, 200);
});

test('C2: /healthz serves the build the image was built with', async (t) => {
  const build = `build-${Date.now()}`;
  const app = await bootReal(t, { env: { BUILD_ID: build } });
  const res = await app.request({ path: endpoints.health });
  assert.equal(res.status, 200);
  assert.equal(JSON.parse(res.text).build, build);
});

test('C3: production settings select durable Azure Table storage, and readiness reports the store in use', async (t) => {
  assert.equal(createStore(loadConfig(PRODUCTION_ENV)).kind, 'azure-table');
  const app = await bootReal(t);
  const res = await app.request({ path: endpoints.ready });
  assert.equal(res.status, 200);
  assert.equal(JSON.parse(res.text).store, app.store.kind);
});

test('C4: every registered page returns 200', async (t) => {
  const app = await bootReal(t);
  for (const page of pages) assert.equal((await app.request({ path: page.path })).status, 200, page.path);
});

test('C5: one lead per form, generated from its contract, is stored end to end', async (t) => {
  const app = await bootReal(t);
  const LEAD = contractId('lead.schema.json');
  for (const page of pages.filter((p) => p.form)) {
    const formId = /** @type {string} */ (page.form);
    const submission = submissionFor(formId);
    const token = formToken((await app.request({ path: page.path })).text);
    const res = await app.request({ method: 'POST', path: page.path, headers: FORM_HEADERS, body: formBody({ ...submission, _token: token, website: '' }) });
    assert.equal(res.status, 303, `${page.path}: accepted`);
    assert.equal((await app.request({ path: String(res.headers.location) })).status, 200, `${page.path}: confirmation page`);
    const [lead] = await app.store.list({ type: formId, limit: 1 });
    assert.ok(lead, `${page.path}: stored`);
    assertContract(LEAD, lead, `${formId} lead`);
    for (const [field, value] of Object.entries(submission)) assert.equal(lead[field], value, `${formId}.${field} stored as submitted`);
  }
});
