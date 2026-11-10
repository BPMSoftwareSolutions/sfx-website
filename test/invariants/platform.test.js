// @ts-check
/**
 * Behavior of the env contract at startup (fail fast). The RULES live in contracts/env.schema.json and
 * are not restated here; these tests only pin the behavior of enforcing them: production refuses to
 * start without durable storage, every violation is reported at once, secrets are never echoed.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../../src/config.js';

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
