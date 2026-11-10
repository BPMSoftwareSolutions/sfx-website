// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, formBody, FORM_HEADERS } from './helpers/server-harness.js';
import { NOTICES } from '../src/app.js';
import { createFormTokens } from '../src/lib/form-token.js';
import { validateForm } from '../src/lib/validate.js';
import { forms } from '../src/content/forms.js';

const validGetStarted = {
  name: '  Ada   Lovelace ',
  email: 'Ada@Example.COM',
  company: 'Analytical Engines',
  role: 'Engineering',
  teamSize: '11–50',
  useCase: 'Triage\r\nincoming bugs',
  updates: 'yes',
};

const validContact = {
  name: 'Grace Hopper',
  email: 'grace@example.com',
  company: 'COBOL Co',
  topic: 'sales',
  teamSize: '51–200',
  message: 'We would like a demo.',
};

/** Fetch a fresh token by rendering the form (exercises the real GET path). */
async function tokenFor(/** @type {Awaited<ReturnType<typeof startApp>>} */ app, path = '/get-started') {
  await app.request({ path });
  const form = app.views.last().ctx.form;
  assert.ok(form);
  return form.token;
}

test('get-started: valid submission is stored and redirects (PRG)', async (t) => {
  const app = await startApp(t);
  const token = await tokenFor(app);
  const res = await app.request({
    method: 'POST',
    path: '/get-started',
    headers: { ...FORM_HEADERS, Origin: app.origin, 'User-Agent': 'TestAgent/1.0' },
    body: formBody({ ...validGetStarted, _token: token, website: '' }),
  });
  assert.equal(res.status, 303);
  assert.equal(res.headers.location, '/get-started/thanks');
  const leads = await app.store.list();
  assert.equal(leads.length, 1);
  const lead = leads[0];
  assert.equal(lead.type, 'getStarted');
  assert.equal(lead.name, 'Ada Lovelace');
  assert.equal(lead.email, 'ada@example.com');
  assert.equal(lead.useCase, 'Triage\nincoming bugs');
  assert.equal(lead.updates, 'yes');
  assert.equal(lead.source, '/get-started');
  assert.equal(lead.userAgent, 'TestAgent/1.0');
  assert.match(lead.createdAt, /^\d{4}-\d{2}-\d{2}T/);
  assert.match(lead.id, /^\d{13}-[0-9a-f]{8}$/);
  assert.equal(/** @type {any} */ (lead).ip, undefined, 'raw IP is never stored');
  assert.equal(/** @type {any} */ (lead)._token, undefined);
  assert.equal(/** @type {any} */ (lead).website, undefined);
});

test('contact: valid submission is stored and redirects', async (t) => {
  const app = await startApp(t);
  const token = await tokenFor(app, '/contact');
  const res = await app.request({
    method: 'POST',
    path: '/contact',
    headers: { ...FORM_HEADERS, Referer: `${app.origin}/contact` },
    body: formBody({ ...validContact, _token: token }),
  });
  assert.equal(res.status, 303);
  assert.equal(res.headers.location, '/contact/thanks');
  const [lead] = await app.store.list({ type: 'contact' });
  assert.equal(lead.topic, 'sales');
  assert.equal(lead.message, 'We would like a demo.');
});

test('validation errors re-render 422 with values preserved and a fresh token', async (t) => {
  const app = await startApp(t);
  const token = await tokenFor(app);
  const res = await app.request({
    method: 'POST',
    path: '/get-started',
    headers: FORM_HEADERS,
    body: formBody({ name: '', email: 'not-an-email', company: 'x'.repeat(121), role: 'Hacker', _token: token }),
  });
  assert.equal(res.status, 422);
  assert.equal(res.headers['cache-control'], 'no-store');
  const { ctx } = app.views.last();
  assert.equal(ctx.page?.key, 'get-started');
  const form = /** @type {import('../src/content/forms.js').FormState} */ (ctx.form);
  assert.equal(form.errors.name, 'Enter your full name.');
  assert.match(form.errors.email, /valid email/);
  assert.match(form.errors.company, /120 characters or fewer/);
  assert.match(form.errors.role, /listed options/);
  assert.equal(form.values.email, 'not-an-email');
  assert.equal(form.values.role, '');
  assert.equal(form.values.teamSize, '', 'every field present');
  assert.equal(form.notice, null);
  assert.notEqual(form.token, token);
  assert.equal((await app.store.list()).length, 0);
});

test('honeypot submissions pretend success without storing', async (t) => {
  const app = await startApp(t);
  const token = await tokenFor(app);
  const res = await app.request({
    method: 'POST',
    path: '/get-started',
    headers: FORM_HEADERS,
    body: formBody({ ...validGetStarted, _token: token, website: 'http://spam.example' }),
  });
  assert.equal(res.status, 303);
  assert.equal(res.headers.location, '/get-started/thanks');
  assert.equal((await app.store.list()).length, 0);
});

test('submissions faster than FORM_MIN_SECONDS are bounced with a friendly notice', async (t) => {
  const app = await startApp(t, { env: { FORM_MIN_SECONDS: '60' } });
  const token = await tokenFor(app);
  const res = await app.request({ method: 'POST', path: '/get-started', headers: FORM_HEADERS, body: formBody({ ...validGetStarted, _token: token }) });
  assert.equal(res.status, 422);
  const form = app.views.last().ctx.form;
  assert.deepEqual(form?.notice, NOTICES.tooFast);
  assert.equal(form?.values.name, 'Ada Lovelace');
  assert.equal((await app.store.list()).length, 0);
});

test('missing, forged, cross-form and expired tokens are rejected', async (t) => {
  let clock = Date.now();
  const app = await startApp(t, { now: () => clock });
  const contactToken = await tokenFor(app, '/contact');
  const oldToken = await tokenFor(app);
  clock += 25 * 60 * 60 * 1000; // 25h later
  for (const bad of ['', 'garbage', `${Date.now()}.${'A'.repeat(43)}`, contactToken, oldToken]) {
    const res = await app.request({ method: 'POST', path: '/get-started', headers: FORM_HEADERS, body: formBody({ ...validGetStarted, _token: bad }) });
    assert.equal(res.status, 422, `token ${bad.slice(0, 12)}`);
    assert.deepEqual(app.views.last().ctx.form?.notice, NOTICES.expired);
  }
  assert.equal((await app.store.list()).length, 0);
});

test('per-IP rate limit returns 429 with Retry-After', async (t) => {
  const app = await startApp(t, { env: { RATE_LIMIT_MAX: '2' } });
  const token = await tokenFor(app);
  const post = () => app.request({ method: 'POST', path: '/get-started', headers: FORM_HEADERS, body: formBody({ ...validGetStarted, _token: token }) });
  assert.equal((await post()).status, 303);
  assert.equal((await post()).status, 303);
  const limited = await post();
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers['retry-after']) > 0);
  assert.deepEqual(app.views.last().ctx.form?.notice, NOTICES.rateLimited);
  assert.equal((await app.store.list()).length, 2);
});

test('rate limit keys on the forwarded client IP when behind a proxy', async (t) => {
  const app = await startApp(t, { env: { RATE_LIMIT_MAX: '1', TRUST_PROXY_HOPS: '1' } });
  const token = await tokenFor(app);
  /** @param {string} xff */
  const post = (xff) =>
    app.request({ method: 'POST', path: '/get-started', headers: { ...FORM_HEADERS, 'X-Forwarded-For': xff }, body: formBody({ ...validGetStarted, _token: token }) });
  assert.equal((await post('198.51.100.1:5000')).status, 303);
  assert.equal((await post('198.51.100.2:5000')).status, 303);
  assert.equal((await post('198.51.100.1:6000')).status, 429);
});

test('cross-origin posts are refused with 403', async (t) => {
  const app = await startApp(t);
  const token = await tokenFor(app);
  for (const headers of [{ Origin: 'https://evil.example' }, { Origin: 'null' }, { Referer: 'https://evil.example/form' }]) {
    const res = await app.request({ method: 'POST', path: '/get-started', headers: { ...FORM_HEADERS, ...headers }, body: formBody({ ...validGetStarted, _token: token }) });
    assert.equal(res.status, 403, JSON.stringify(headers));
  }
  // SITE_URL / forwarded hosts are accepted.
  const ok = await app.request({
    method: 'POST',
    path: '/get-started',
    headers: { ...FORM_HEADERS, Origin: 'https://sidefx.example', 'X-Forwarded-Host': 'sidefx.example' },
    body: formBody({ ...validGetStarted, _token: token }),
  });
  assert.equal(ok.status, 303);
  assert.equal((await app.store.list()).length, 1);
});

test('oversized bodies get 413 and other encodings 415', async (t) => {
  const app = await startApp(t);
  const big = await app.request({ method: 'POST', path: '/contact', headers: FORM_HEADERS, body: 'message=' + 'x'.repeat(40 * 1024) });
  assert.equal(big.status, 413);
  const json = await app.request({ method: 'POST', path: '/contact', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(json.status, 415);
});

test('storage failures re-render 503 with values preserved', async (t) => {
  const broken = { kind: 'broken', init: async () => {}, list: async () => [], check: async () => {}, save: async () => { throw new Error('table down'); } };
  const app = await startApp(t, { store: broken });
  const token = await tokenFor(app, '/contact');
  const res = await app.request({ method: 'POST', path: '/contact', headers: FORM_HEADERS, body: formBody({ ...validContact, _token: token }) });
  assert.equal(res.status, 503);
  const form = app.views.last().ctx.form;
  assert.deepEqual(form?.notice, NOTICES.storeFailed);
  assert.equal(form?.values.message, 'We would like a demo.');
});

test('contact form prefills topic and role from the query string', async (t) => {
  const app = await startApp(t);
  await app.request({ path: '/contact?topic=partnerships' });
  assert.equal(app.views.last().ctx.form?.values.topic, 'partnerships');

  await app.request({ path: '/contact?role=Founding%20Product%20Engineer' });
  let values = app.views.last().ctx.form?.values;
  assert.equal(values?.topic, 'careers');
  assert.equal(values?.role, 'Founding Product Engineer');

  await app.request({ path: `/contact?topic=evil&role=${encodeURIComponent('x'.repeat(200) + '\n<script>')}` });
  values = app.views.last().ctx.form?.values;
  assert.equal(values?.topic, 'careers');
  assert.equal(values?.role.length, 80);

  await app.request({ path: '/contact' });
  assert.equal(app.views.last().ctx.form?.values.topic, 'sales');
  assert.equal(app.views.last().ctx.form?.values.role, '');
});

test('form tokens: issue/verify unit behaviour', () => {
  let now = 1_800_000_000_000;
  const tokens = createFormTokens({ secret: 's', minSeconds: 2, now: () => now });
  const tok = tokens.issue('contact');
  assert.deepEqual(tokens.verify(tok, 'contact'), { ok: false, reason: 'too-fast' });
  now += 2500;
  assert.deepEqual(tokens.verify(tok, 'contact'), { ok: true });
  assert.deepEqual(tokens.verify(tok, 'getStarted'), { ok: false, reason: 'invalid' });
  const other = createFormTokens({ secret: 'different', minSeconds: 0, now: () => now });
  assert.deepEqual(other.verify(tok, 'contact'), { ok: false, reason: 'invalid' });
  now += 24 * 60 * 60 * 1000 + 1;
  assert.deepEqual(tokens.verify(tok, 'contact'), { ok: false, reason: 'expired' });
  assert.deepEqual(tokens.verify('', 'contact'), { ok: false, reason: 'missing' });
});

test('validateForm normalizes input and enforces the forms.js contract', () => {
  const { values, errors } = validateForm(forms.contact, {
    name: 'A\u0000B\tC',
    email: ' X@Y.IO ',
    company: 'Co',
    topic: 'press',
    message: '  line1\r\nline2\u0007  ',
    role: 'r'.repeat(100),
    extra: 'ignored',
  });
  assert.deepEqual(errors, {});
  assert.equal(values.name, 'A B C');
  assert.equal(values.email, 'x@y.io');
  assert.equal(values.message, 'line1\nline2');
  assert.equal(values.role.length, 80);
  assert.equal(/** @type {any} */ (values).extra, undefined);

  const missing = validateForm(forms.contact, {});
  assert.deepEqual(Object.keys(missing.errors).sort(), ['company', 'email', 'message', 'name', 'topic']);
  assert.equal(missing.errors.message, 'Tell us how we can help.');

  const checkbox = validateForm(forms.getStarted, { name: 'a', email: 'a@b.co', updates: 'on' });
  assert.equal(checkbox.values.updates, 'yes');
  assert.equal(validateForm(forms.getStarted, { name: 'a', email: 'a@b.co' }).values.updates, '');
  for (const bad of ['a@b', 'a b@c.de', '@c.de', 'a@.de', 'a@b.c']) {
    assert.ok(validateForm(forms.getStarted, { name: 'a', email: bad }).errors.email, bad);
  }
});
