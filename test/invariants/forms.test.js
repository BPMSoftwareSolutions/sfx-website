// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, formBody, FORM_HEADERS } from '../helpers/server-harness.js';
import { startLoggedApp } from '../helpers/logged-app.js';
import { NOTICES } from '../../src/app.js';
import { createFormTokens } from '../../src/lib/form-token.js';
import { httpPolicy } from '../../src/policy/http.js';
import { readQuery, validateSubmission } from '../../src/lib/validate.js';
import { LeadContractError } from '../../src/store/records.js';
import { createMemoryStore } from '../../src/store/memory.js';
import { forms, validationMessage } from '../../src/content/forms.js';
import { validators } from '../../src/generated/lead-forms.js';
import { schemas as querySchemas, validators as queryValidators } from '../../src/generated/query.js';
import { roles } from '../../src/content/careers.js';
import { findPage } from '../../src/content/site.js';
import { assertContract, contractId } from '../helpers/contracts.js';

const LEAD = contractId('lead.schema.json');
const CONTACT_QUERY = contractId('query/contact.schema.json');

/**
 * The engine + copy, as the server wires them. Tests assert on `issues` (JSON Schema keywords, which
 * are behavior) rather than on message wording (which is copy in src/content/forms.js).
 * @param {'getStarted'|'contact'} formId @param {Record<string, string>} input
 */
function validateForm(formId, input) {
  const fields = forms[formId];
  const { values, submission, issues } = validateSubmission(fields, validators[formId], input);
  const errors = Object.fromEntries(Object.entries(issues).map(([n, issue]) => [n, validationMessage(n, fields[n], issue)]));
  /** @type {Record<string, string>} field -> failing keyword */
  const keywords = Object.fromEntries(Object.entries(issues).map(([n, issue]) => [n, issue.keyword]));
  return { values, submission, errors, keywords };
}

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
  // Shape (no IP, no _token/website, ISO time, id format, only contract fields): the lead contract.
  assertContract(LEAD, lead, 'saved get-started lead');
  // Behavior: normalization and provenance.
  assert.equal(lead.type, 'getStarted');
  assert.equal(lead.name, 'Ada Lovelace');
  assert.equal(lead.email, 'ada@example.com');
  assert.equal(lead.useCase, 'Triage\nincoming bugs');
  assert.equal(lead.source, '/get-started');
  assert.equal(lead.userAgent, 'TestAgent/1.0');
});

test('submitted fields can never overwrite the system fields of a lead', async (t) => {
  const app = await startApp(t);
  const token = await tokenFor(app);
  const res = await app.request({
    method: 'POST',
    path: '/get-started',
    headers: FORM_HEADERS,
    body: formBody({ ...validGetStarted, type: 'contact', createdAt: '1999-01-01T00:00:00Z', source: '/evil', userAgent: 'forged', id: 'x', _token: token }),
  });
  assert.equal(res.status, 303);
  const [lead] = await app.store.list();
  assertContract(LEAD, lead, 'saved lead');
  assert.equal(lead.type, 'getStarted');
  assert.equal(lead.source, '/get-started');
  assert.notEqual(lead.createdAt, '1999-01-01T00:00:00Z');
  assert.notEqual(lead.userAgent, 'forged');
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
  assertContract(LEAD, lead, 'saved contact lead');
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
  const form = /** @type {import('../../src/content/forms.js').FormState} */ (ctx.form);
  // Every invalid field gets a message (the wording is copy, not behavior).
  assert.deepEqual(Object.keys(form.errors).sort(), ['company', 'email', 'name', 'role']);
  for (const message of Object.values(form.errors)) assert.ok(message.trim().length > 0);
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

test('contact prefill: ?role= must be an open careers role slug; ?topic= must be a listed topic', async (t) => {
  const app = await startApp(t);
  const values = async (/** @type {string} */ qs) => {
    await app.request({ path: `/contact${qs}` });
    return app.views.last().ctx.form?.values ?? {};
  };

  assert.equal((await values('?topic=partnerships')).topic, 'partnerships');

  // A listed role (when there is one) prefills position.
  for (const { slug } of roles.slice(0, 1)) {
    const careers = await values(`?topic=careers&role=${slug}`);
    assert.equal(careers.topic, 'careers');
    assert.equal(careers.position, slug);

    // A known role implies careers even without ?topic=.
    assert.equal((await values(`?role=${slug}`)).topic, 'careers');
  }

  // Unknown role or topic: ignored (defect D2: arbitrary strings used to be accepted and stored).
  for (const qs of ['?topic=evil&role=not-a-role', ...roles.slice(0, 1).map((r) => `?role=${encodeURIComponent(r.title)}`), `?role=${encodeURIComponent('x'.repeat(200) + '\n<script>')}`]) {
    const v = await values(qs);
    assert.equal(v.topic, 'sales', qs);
    assert.equal(v.position, '', qs);
  }

  const plain = await values('');
  assert.equal(plain.topic, 'sales');
  assert.equal(plain.position, '');
});

test('/contact declares its query contract, and what it reads always satisfies it', () => {
  assert.equal(findPage('/contact')?.query, 'contact', 'the route registry names the query contract');
  const cases = [
    '', '?topic=partnerships', ...roles.slice(0, 1).flatMap((r) => [`?topic=careers&role=${r.slug}`, `?role=${r.slug}`, `?role=${encodeURIComponent(r.title)}`]),
    '?topic=evil&role=not-a-role', `?role=${encodeURIComponent('x'.repeat(200) + '\n<script>')}`, '?topic=sales&utm_source=x', '?topic=',
  ];
  for (const qs of cases) {
    const query = readQuery(querySchemas.contact, /** @type {any} */ (queryValidators.contact), new URLSearchParams(qs));
    assertContract(CONTACT_QUERY, query, `contact query "${qs}"`);
  }
  // Invalid parameters are dropped one by one; valid ones survive.
  assert.deepEqual(readQuery(querySchemas.contact, /** @type {any} */ (queryValidators.contact), new URLSearchParams('?topic=partnerships&role=not-a-role')), { topic: 'partnerships' });
});

test('a lead that violates the lead contract is never saved: 500 and a value-free error log', async (t) => {
  // Year 10000: createdAt can no longer satisfy the contract's timestamp pattern, a server-side bug.
  const app = await startLoggedApp(t, { now: () => Date.UTC(10000, 0, 1) });
  const token = await tokenFor(/** @type {any} */ (app), '/contact');
  const res = await app.request({ method: 'POST', path: '/contact', headers: FORM_HEADERS, body: formBody({ ...validContact, _token: token }) });
  assert.equal(res.status, 500);
  assert.deepEqual(await app.store.list(), []);
  const logs = app.assertLogs('lead contract violation');
  const entry = logs.find((l) => l.msg === 'lead violates its contract; not saved');
  assert.ok(entry, 'the violation is logged');
  assert.ok(entry.problems.some((/** @type {string} */ p) => p.startsWith('/createdAt')), JSON.stringify(entry.problems));
  assert.ok(!JSON.stringify(logs).includes(validContact.email), 'no lead content in the logs');
});

test('a store that rejects a lead as a contract violation is a server error (500), not an outage (503)', async (t) => {
  const store = { ...createMemoryStore(), kind: /** @type {const} */ ('memory'), save: async () => { throw new LeadContractError(['/topic must be equal to one of the allowed values']); } };
  const app = await startLoggedApp(t, { store });
  const token = await tokenFor(/** @type {any} */ (app), '/contact');
  const res = await app.request({ method: 'POST', path: '/contact', headers: FORM_HEADERS, body: formBody({ ...validContact, _token: token }) });
  assert.equal(res.status, 500);
  const logs = app.assertLogs('store-side contract violation');
  assert.ok(logs.some((l) => l.msg === 'store rejected a lead that violates its contract'));
});

test('every log line the form pipeline writes satisfies the log-record contract and carries no lead content', async (t) => {
  let saves = 0;
  const memory = createMemoryStore();
  const flaky = { ...memory, kind: /** @type {const} */ ('memory'), save: async (/** @type {any} */ lead) => (++saves === 2 ? Promise.reject(new Error('table down')) : memory.save(lead)) };
  const app = await startLoggedApp(t, { store: flaky, env: { RATE_LIMIT_MAX: '4' } });
  const token = await tokenFor(/** @type {any} */ (app));
  const post = (/** @type {Record<string, string>} */ fields, /** @type {Record<string, string>} */ headers = {}) =>
    app.request({ method: 'POST', path: '/get-started', headers: { ...FORM_HEADERS, ...headers }, body: formBody({ ...validGetStarted, ...fields }) });

  assert.equal((await post({ _token: token })).status, 303); // lead saved
  assert.equal((await post({ _token: token })).status, 503); // store failure
  assert.equal((await post({ _token: 'forged' })).status, 422); // token rejected
  assert.equal((await post({ _token: token, website: 'http://spam.example' })).status, 303); // honeypot
  assert.equal((await post({ _token: token }, { Origin: 'https://evil.example' })).status, 403); // cross-origin
  assert.equal((await post({ _token: token })).status, 429); // rate limited

  const logs = app.assertLogs('form pipeline');
  for (const msg of ['lead saved', 'lead save failed', 'form token rejected', 'form honeypot triggered', 'form rejected: cross-origin request', 'form rate limited']) {
    assert.ok(logs.some((l) => l.msg === msg), `logged: ${msg}`);
  }
  const text = JSON.stringify(logs);
  for (const value of ['Ada', 'ada@example.com', 'Analytical Engines', 'Triage']) assert.ok(!text.includes(value), `no lead content (${value}) in the logs`);
});

test('a forged hidden position is dropped, not stored and not reported', async (t) => {
  const app = await startApp(t);
  const token = await tokenFor(app, '/contact');
  const res = await app.request({ method: 'POST', path: '/contact', headers: FORM_HEADERS, body: formBody({ ...validContact, position: 'not-a-role', _token: token }) });
  assert.equal(res.status, 303);
  const [lead] = await app.store.list({ type: 'contact' });
  assertContract(LEAD, lead, 'saved contact lead');
  assert.equal(lead.position, undefined);
});

test('form tokens: issue/verify unit behaviour', () => {
  let now = 1_800_000_000_000;
  const { maxAgeSeconds, maxClockSkewSeconds } = httpPolicy.formTokens;
  const tokens = createFormTokens({ secret: 's', minSeconds: 2, maxAgeSeconds, maxClockSkewSeconds, now: () => now });
  const tok = tokens.issue('contact');
  assert.deepEqual(tokens.verify(tok, 'contact'), { ok: false, reason: 'too-fast' });
  now += 2500;
  assert.deepEqual(tokens.verify(tok, 'contact'), { ok: true });
  assert.deepEqual(tokens.verify(tok, 'getStarted'), { ok: false, reason: 'invalid' });
  const other = createFormTokens({ secret: 'different', minSeconds: 0, maxAgeSeconds, maxClockSkewSeconds, now: () => now });
  assert.deepEqual(other.verify(tok, 'contact'), { ok: false, reason: 'invalid' });
  now += maxAgeSeconds * 1000 + 1;
  assert.deepEqual(tokens.verify(tok, 'contact'), { ok: false, reason: 'expired' });
  assert.deepEqual(tokens.verify('', 'contact'), { ok: false, reason: 'missing' });
});

test('validation engine: normalizes, drops empties, reports one message per field', () => {
  const { values, submission, errors } = validateForm('contact', {
    name: 'A\u0000B\tC',
    email: ' X@Y.IO ',
    company: 'Co',
    topic: 'press',
    message: '  line1\r\nline2\u0007  ',
    extra: 'ignored',
  });
  assert.deepEqual(errors, {});
  assert.equal(values.name, 'A B C');
  assert.equal(values.email, 'x@y.io');
  assert.equal(values.message, 'line1\nline2');
  assert.equal(values.teamSize, '', 'values carry every field for re-rendering');
  assert.deepEqual(Object.keys(submission).sort(), ['company', 'email', 'message', 'name', 'topic'], 'submission carries only non-empty contract fields');

  // An empty submission fails exactly the contract's required fields, each with "required".
  const missing = validateForm('contact', {});
  const required = Object.entries(forms.contact).filter(([, d]) => d.required).map(([n]) => n).sort();
  assert.deepEqual(Object.keys(missing.keywords).sort(), required);
  for (const name of required) assert.equal(missing.keywords[name], 'required', name);

  const checkbox = validateForm('getStarted', { name: 'a', email: 'a@b.co', updates: 'on' });
  assert.equal(checkbox.values.updates, 'yes');
  assert.equal(validateForm('getStarted', { name: 'a', email: 'a@b.co' }).values.updates, '');
  for (const bad of ['a@b', 'a b@c.de', '@c.de', 'a@.de', 'a@b.c']) {
    assert.equal(validateForm('getStarted', { name: 'a', email: bad }).keywords.email, 'pattern', bad);
  }
  // Lengths count code points: emoji at the limit fit, one more doesn't.
  const max = forms.getStarted.name.max ?? 0;
  assert.equal(validateForm('getStarted', { name: '😀'.repeat(max), email: 'a@b.co' }).keywords.name, undefined);
  assert.equal(validateForm('getStarted', { name: '😀'.repeat(max + 1), email: 'a@b.co' }).keywords.name, 'maxLength');
});

test('validation messages fill {label} and {limit} from the field and the failing rule', () => {
  const def = { label: 'Nickname', type: /** @type {const} */ ('text'), required: false, max: 1234, column: 'Nickname' };
  const message = validationMessage('nickname', def, { keyword: 'maxLength', params: { limit: 1234 } });
  assert.ok(message.includes('Nickname'), message);
  assert.ok(message.includes('1,234'), message);
  assert.doesNotMatch(message, /\{label\}|\{limit\}/);
});
