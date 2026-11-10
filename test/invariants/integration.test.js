// @ts-check
/**
 * End-to-end: the real server, the real views and the real /public assets, together.
 * Crawls every registered page, follows every internal link and asset, and runs both
 * lead forms through the real markup. Guards the seams between workstreams.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pages } from '../../src/content/site.js';
import { formBody, FORM_HEADERS } from '../helpers/server-harness.js';
import { bootReal as boot, decodeEntities as decode } from '../helpers/real-app.js';
import { assertContract } from '../helpers/contracts.js';

/** @param {string} htmlText */
function internalRefs(htmlText) {
  const refs = new Set();
  for (const m of htmlText.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const url = decode(m[1]);
    if (url.startsWith('/') && !url.startsWith('//')) refs.add(url);
  }
  return refs;
}

test('every registered page responds 200 with HTML', async (t) => {
  const app = await boot(t);
  for (const page of pages) {
    const res = await app.request({ path: page.path });
    assert.equal(res.status, 200, `${page.path} status`);
    assert.match(String(res.headers['content-type']), /text\/html/, `${page.path} content-type`);
  }
});

test('every internal link, fragment and asset on the site resolves', async (t) => {
  const app = await boot(t);
  /** @type {Map<string, string>} url -> first page that links to it */
  const refs = new Map();
  /** @type {Map<string, string>} path -> html */
  const bodies = new Map();
  for (const page of pages) {
    const res = await app.request({ path: page.path });
    bodies.set(page.path, res.text);
    for (const ref of internalRefs(res.text)) if (!refs.has(ref)) refs.set(ref, page.path);
  }
  // Sanity check that the crawl saw the whole site: every page plus assets and query/fragment links.
  assert.ok(refs.size >= pages.length + 5, `crawl found ${refs.size} internal references`);

  for (const [ref, from] of refs) {
    const [withoutHash, fragment] = ref.split('#');
    const target = withoutHash || '/';
    const res = await app.request({ path: target });
    assert.equal(res.status, 200, `${ref} (linked from ${from}) -> ${res.status}`);
    if (fragment) {
      const targetPath = target.split('?')[0];
      const html = bodies.get(targetPath) ?? res.text;
      assert.ok(html.includes(`id="${fragment}"`), `${ref} (linked from ${from}): #${fragment} exists on ${targetPath}`);
    }
  }

  // Stylesheets may reference further assets via url(...).
  for (const ref of refs.keys()) {
    if (!/\.css(\?|$)/.test(ref)) continue;
    const css = (await app.request({ path: ref })).text;
    for (const m of css.matchAll(/url\(\s*['"]?(\/[^'")]+)['"]?\s*\)/g)) {
      const res = await app.request({ path: m[1] });
      assert.equal(res.status, 200, `${m[1]} referenced from ${ref}`);
    }
  }
});

test('get-started form: real markup round-trips through validation, storage and the thanks page', async (t) => {
  const app = await boot(t);
  const page = await app.request({ path: '/get-started' });
  const token = decode(page.text.match(/name="_token"[^>]*value="([^"]*)"|value="([^"]*)"[^>]*name="_token"/)?.slice(1).find(Boolean) ?? '');
  assert.ok(token, 'form renders a _token');
  assert.match(page.text, /name="website"/, 'honeypot present');

  const invalid = await app.request({
    method: 'POST', path: '/get-started', headers: FORM_HEADERS,
    body: formBody({ name: '', email: 'not-an-email', _token: token, website: '' }),
  });
  assert.equal(invalid.status, 422);
  assert.match(invalid.text, /class="error-summary"/);
  assert.match(invalid.text, /aria-invalid="true"/);
  assert.match(invalid.text, /value="not-an-email"/, 'submitted values are preserved');

  const ok = await app.request({
    method: 'POST', path: '/get-started', headers: FORM_HEADERS,
    body: formBody({ name: 'Ada Lovelace', email: 'ada@example.com', company: 'Analytical', role: 'Engineering', teamSize: '11–50', useCase: 'Triage', updates: 'yes', _token: token, website: '' }),
  });
  assert.equal(ok.status, 303);
  assert.equal(ok.headers.location, '/get-started/thanks');
  const thanks = await app.request({ path: '/get-started/thanks' });
  assert.equal(thanks.status, 200);

  const leads = await app.store.list({ limit: 10 });
  assert.equal(leads.length, 1);
  assertContract('https://www.sidefx.io/contracts/lead/v1.json', leads[0], 'lead saved through the real form');
  assert.equal(leads[0].type, 'getStarted');
  assert.equal(leads[0].teamSize, '11–50');
});

test('contact form: careers prefill renders the role and submits', async (t) => {
  const app = await boot(t);
  const careers = await app.request({ path: '/careers' });
  const applyHref = decode(careers.text.match(/href="(\/contact\?topic=careers&amp;role=[^"]+)"/)?.[1] ?? '');
  assert.ok(applyHref, 'careers page links to a role-specific contact form');
  const role = new URLSearchParams(applyHref.split('?')[1]).get('role') ?? '';

  const form = await app.request({ path: applyHref });
  assert.equal(form.status, 200);
  assert.match(form.text, /Applying for:/);
  // The careers link's ?role=<slug> arrives as the contact contract's hidden `position` field.
  assert.match(form.text, new RegExp(`name="position"[^>]*value="${role}"|value="${role}"[^>]*name="position"`));
  const token = decode(form.text.match(/name="_token"[^>]*value="([^"]*)"|value="([^"]*)"[^>]*name="_token"/)?.slice(1).find(Boolean) ?? '');

  const ok = await app.request({
    method: 'POST', path: '/contact', headers: FORM_HEADERS,
    body: formBody({ name: 'Grace Hopper', email: 'grace@example.com', company: 'Navy', topic: 'careers', position: role, message: 'Hello!', _token: token, website: '' }),
  });
  assert.equal(ok.status, 303);
  assert.equal(ok.headers.location, '/contact/thanks');
  const [lead] = await app.store.list({ type: 'contact', limit: 1 });
  assertContract('https://www.sidefx.io/contracts/lead/v1.json', lead, 'careers lead saved through the real form');
  assert.equal(lead.topic, 'careers');
  assert.equal(lead.position, role);
});

test('contact form: an unknown ?role= is ignored end to end', async (t) => {
  const app = await boot(t);
  const form = await app.request({ path: '/contact?topic=evil&role=not-a-role' });
  assert.equal(form.status, 200);
  assert.doesNotMatch(form.text, /name="position"/);
  assert.doesNotMatch(form.text, /Applying for:/);
  assert.match(form.text, /<option value="sales" selected/);
});

test('unknown paths render the real 404 page', async (t) => {
  const app = await boot(t);
  const res = await app.request({ path: '/definitely-not-here' });
  assert.equal(res.status, 404);
  assert.match(res.text, /<h1[\s>]/);
  assert.match(res.text, /href="\/"/);
});
