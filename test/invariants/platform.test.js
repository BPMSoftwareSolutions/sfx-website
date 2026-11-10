// @ts-check
/**
 * Behavior of the env contract at startup (fail fast). The RULES live in contracts/env.schema.json and
 * are not restated here; these tests only pin the behavior of enforcing them: production refuses to
 * start without durable storage, every violation is reported at once, secrets are never echoed.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadConfig } from '../../src/config.js';
import { dataContracts } from '../../src/generated/data-contracts.js';

const PROD_OK = {
  NODE_ENV: 'production',
  FORM_SECRET: 'x'.repeat(32),
  SITE_URL: 'https://www.sidefx.test',
  AZURE_STORAGE_TABLE_ENDPOINT: 'https://acct.table.core.windows.net',
};

test('production refuses to start without durable storage, a site URL and a form secret', () => {
  assert.throws(
    () => loadConfig({ NODE_ENV: 'production' }),
    (err) => {
      const msg = String(/** @type {Error} */ (err).message);
      for (const name of ['FORM_SECRET', 'SITE_URL', 'AZURE_STORAGE_TABLE_ENDPOINT']) {
        assert.match(msg, new RegExp(`${name} is required when NODE_ENV=production`));
      }
      return true;
    }
  );
  assert.equal(loadConfig(PROD_OK).isProduction, true);
});

test('every violation is reported in one error, without echoing secret values', () => {
  const secret = 'short-secret-value';
  assert.throws(
    () => loadConfig({ ...PROD_OK, FORM_SECRET: secret, PORT: 'eighty', LOG_LEVEL: 'loud' }),
    (err) => {
      const msg = String(/** @type {Error} */ (err).message);
      assert.match(msg, /FORM_SECRET/);
      assert.match(msg, /PORT/);
      assert.match(msg, /LOG_LEVEL/);
      assert.ok(!msg.includes(secret), 'secret value must not appear in the error');
      return true;
    }
  );
});

test('blank values count as unset, outside production defaults still apply', () => {
  const c = loadConfig({ NODE_ENV: 'development', ADMIN_PASSWORD: '', SITE_URL: '   ' });
  assert.equal(c.adminPassword, null);
  assert.equal(c.siteUrl, null);
  assert.equal(c.port, 3000);
});

/* ------------------------------------------------------------ HTTP policy */

// The validator the server runs at startup for src/policy/http.json (compiled from
// contracts/policy/http.schema.json into src/generated/data-contracts.js). The RULES live in the
// contract; these tests only pin that weakening a security invariant is a contract violation (so it
// stops the server) rather than a data edit.
const POLICY_FILE = 'src/policy/http.json';
const shipped = () => JSON.parse(fs.readFileSync(new URL('../../src/policy/http.json', import.meta.url), 'utf8'));

/** @param {unknown} policy */
function policyViolations(policy) {
  const contracts = dataContracts[POLICY_FILE];
  assert.ok(contracts?.length, `${POLICY_FILE} has a runtime contract`);
  return contracts.flatMap(({ validate }) => (validate(policy) ? [] : validate.errors ?? [{ instancePath: '', message: 'invalid' }]));
}

test('the shipped HTTP policy satisfies its contract at runtime', () => {
  assert.deepEqual(policyViolations(shipped()), []);
});

test('weakening any security invariant in the HTTP policy is rejected at startup', () => {
  /** @type {[string, (p: any) => void][]} */
  const weakenings = [
    ["script-src 'unsafe-inline'", (p) => p.csp.directives['script-src'].push("'unsafe-inline'")],
    ["style-src 'unsafe-inline'", (p) => p.csp.directives['style-src'].push("'unsafe-inline'")],
    ['default-src *', (p) => { p.csp.directives['default-src'] = ['*']; }],
    ['framing by this origin', (p) => { p.csp.directives['frame-ancestors'] = ["'self'"]; }],
    ['plugins allowed', (p) => { p.csp.directives['object-src'] = ["'self'"]; }],
    ['base-uri removed', (p) => { delete p.csp.directives['base-uri']; }],
    ['forms posting off-site', (p) => p.csp.directives['form-action'].push('https://evil.example')],
    ['scheme-wide connect-src', (p) => { p.csp.directives['connect-src'] = ['https:']; }],
    ['wildcard images', (p) => p.csp.directives['img-src'].push('*')],
    ['data: scripts via a new directive', (p) => { p.csp.directives['worker-src'] = ['data:']; }],
    ['no upgrade-insecure-requests in production', (p) => { p.csp.productionDirectives = []; }],
    ['MIME sniffing allowed', (p) => { p.headers.contentTypeOptions = ''; }],
    ['leaky referrer policy', (p) => { p.headers.referrerPolicy = 'unsafe-url'; }],
    ['X-Frame-Options SAMEORIGIN', (p) => { p.headers.frameOptions = 'SAMEORIGIN'; }],
    ['camera for everyone', (p) => { p.headers.permissionsPolicy.camera = ['*']; }],
    ['ad topics enabled', (p) => { p.headers.permissionsPolicy['browsing-topics'] = ['self']; }],
    ['COOP relaxed', (p) => { p.headers.crossOriginOpenerPolicy = 'unsafe-none'; }],
    ['HSTS shorter than a year', (p) => { p.headers.hsts.maxAgeSeconds = 86400; }],
    ['HSTS switched off', (p) => { p.headers.hsts.appliesWhen = 'never'; }],
    ['HSTS preload without subdomains', (p) => { p.headers.hsts.preload = true; p.headers.hsts.includeSubDomains = false; }],
    ['admin indexable', (p) => { p.headers.privateRobots = 'index, follow'; }],
    ['HTML cached publicly', (p) => { p.cache.page = { public: true, maxAgeSeconds: 600 }; }],
    ['private responses cacheable', (p) => { p.cache.private = { noCache: true }; }],
    ['fingerprinted assets not immutable', (p) => { p.cache.versionedAsset.immutable = false; }],
    ['unversioned assets cached for a week', (p) => { p.cache.unversionedAsset.maxAgeSeconds = 604800; }],
    ['scripts served as text/plain', (p) => { p.static.contentTypes['.js'] = 'text/plain'; }],
    ['unknown files rendered as HTML', (p) => { p.static.defaultContentType = 'text/html; charset=utf-8'; }],
    ['100 MB form bodies', (p) => { p.limits.formBodyBytes = 100 * 1024 * 1024; }],
    ['unlimited admin guessing', (p) => { p.admin.authFailures.max = 1000; }],
    ['form tokens valid for ten years', (p) => { p.formTokens.maxAgeSeconds = 10 * 365 * 86400; }],
    ['unknown policy section', (p) => { p.debug = { disableCsp: true }; }],
  ];
  for (const [name, weaken] of weakenings) {
    const policy = shipped();
    weaken(policy);
    assert.ok(policyViolations(policy).length > 0, `rejected: ${name}`);
  }
});

test('every HTTP policy violation is reported at once', () => {
  const policy = shipped();
  policy.headers.frameOptions = 'SAMEORIGIN';
  policy.headers.hsts.maxAgeSeconds = 60;
  policy.limits.formBodyBytes = 1;
  const paths = new Set(policyViolations(policy).map((e) => e.instancePath));
  for (const p of ['/headers/frameOptions', '/headers/hsts/maxAgeSeconds', '/limits/formBodyBytes']) assert.ok(paths.has(p), `reports ${p}`);
});
