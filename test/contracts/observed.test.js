// @ts-check
/**
 * Observed contracts: boot the real server with the real views and assets, drive every kind of
 * render (every route, both forms through GET / failed POST / successful POST, admin, 404, 500),
 * record the context each view receives, and validate it against contracts/page-context.schema.json
 * and contracts/form-state.schema.json. No shape is restated here: the schemas are the assertions.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pages } from '../../src/content/site.js';
import { forms } from '../../src/content/forms.js';
import { roles } from '../../src/content/careers.js';
import { ViewNotFoundError } from '../../src/app.js';
import { startApp, formBody, FORM_HEADERS } from '../helpers/server-harness.js';
import { assertContract, contractId } from '../helpers/contracts.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PAGE_CONTEXT = contractId('page-context.schema.json');
const FORM_STATE = contractId('form-state.schema.json');
const ADMIN_PASSWORD = 'observed-admin-password';

/** Real views, wrapped to record every context and to fail one render on demand (500 path). */
function recordingViews() {
  /** @type {{key: string, ctx: import('../../src/views/layout.js').PageContext}[]} */
  const seen = [];
  let failNext = false;
  /** @param {string} key */
  const loadView = async (key) => {
    let mod;
    try {
      mod = await import(pathToFileURL(path.join(ROOT, 'src', 'views', 'pages', `${key}.js`)).href);
    } catch (err) {
      if (/** @type {any} */ (err).code === 'ERR_MODULE_NOT_FOUND') throw new ViewNotFoundError(key);
      throw err;
    }
    return {
      /** @param {import('../../src/views/layout.js').PageContext} ctx */
      default: (ctx) => {
        if (failNext && key !== 'error') {
          failNext = false;
          throw new Error('simulated view failure (observed contract test)');
        }
        seen.push({ key, ctx });
        return mod.default(ctx);
      },
    };
  };
  return { loadView, seen, failOnce: () => void (failNext = true) };
}

/** @param {string} html */
function tokenFrom(html) {
  const m = html.match(/name="_token"[^>]*value="([^"]*)"|value="([^"]*)"[^>]*name="_token"/);
  return m?.[1] ?? m?.[2] ?? '';
}

/**
 * A valid submission derived from the form definition (which is derived from the lead-form
 * contract), so this test never restates which fields a form has.
 * @param {string} formId
 */
function validSubmission(formId) {
  /** @type {Record<string, string>} */
  const values = {};
  for (const [name, def] of Object.entries(forms[formId])) {
    if (!def.required) continue;
    if (def.type === 'email') values[name] = 'ada@example.com';
    else if (def.options?.length) values[name] = def.options[0];
    else if (def.type === 'checkbox') values[name] = 'yes';
    else values[name] = 'Observed contract test';
  }
  return values;
}

test('every view context the server produces satisfies the page-context and form-state contracts', async (t) => {
  const views = recordingViews();
  const app = await startApp(t, {
    loadView: views.loadView,
    publicDir: path.join(ROOT, 'public'),
    env: { ADMIN_PASSWORD, RATE_LIMIT_MAX: '100' },
  });

  // Every route, including derived confirmation pages.
  for (const page of pages) {
    const res = await app.request({ path: page.path });
    assert.equal(res.status, 200, `GET ${page.path}`);
  }

  // Contact prefill: a real careers role (when one is listed) and a hostile one.
  for (const role of roles.slice(0, 1)) await app.request({ path: `/contact?topic=careers&role=${encodeURIComponent(role.slug)}` });
  await app.request({ path: '/contact?topic=evil&role=not-a-role' });

  // Each form page: a failed POST (field errors) and a successful one (stored, PRG).
  for (const page of pages.filter((p) => p.form)) {
    const formId = /** @type {string} */ (page.form);
    const failed = await app.request({ path: page.path });
    const bad = await app.request({ method: 'POST', path: page.path, headers: FORM_HEADERS, body: formBody({ _token: tokenFrom(failed.text), website: '' }) });
    assert.equal(bad.status, 422, `failed POST ${page.path}`);

    const fresh = await app.request({ path: page.path });
    const ok = await app.request({
      method: 'POST',
      path: page.path,
      headers: FORM_HEADERS,
      body: formBody({ ...validSubmission(formId), _token: tokenFrom(fresh.text), website: '' }),
    });
    assert.equal(ok.status, 303, `successful POST ${page.path}`);
  }

  // Not found, and a server error rendered by the error view.
  assert.equal((await app.request({ path: '/observed-contract-missing-page' })).status, 404);
  views.failOnce();
  assert.equal((await app.request({ path: '/about' })).status, 500);

  // Admin, with the leads saved above.
  const auth = { Authorization: `Basic ${Buffer.from(`admin:${ADMIN_PASSWORD}`).toString('base64')}` };
  assert.equal((await app.request({ path: '/admin', headers: auth })).status, 200);
  for (const page of pages.filter((p) => p.form)) {
    assert.equal((await app.request({ path: `/admin?type=${page.form}`, headers: auth })).status, 200);
  }

  // The contracts are the assertions.
  for (const { key, ctx } of views.seen) {
    assertContract(PAGE_CONTEXT, ctx, `ctx for view "${key}" at ${ctx.path}`);
    if (ctx.form) assertContract(FORM_STATE, ctx.form, `ctx.form for view "${key}" at ${ctx.path}`);
  }

  // Coverage: every kind of render was actually observed.
  const keys = new Set(views.seen.map((s) => s.key));
  for (const page of pages) assert.ok(keys.has(page.key), `observed view ${page.key}`);
  for (const key of ['admin', 'not-found', 'error']) assert.ok(keys.has(key), `observed view ${key}`);
  assert.ok(views.seen.some((s) => s.ctx.form && Object.keys(s.ctx.form.errors).length > 0), 'observed a form with field errors');
  assert.ok(views.seen.some((s) => s.key === 'admin' && Array.isArray(s.ctx.data?.leads) && s.ctx.data.leads.length > 0), 'observed admin with leads');
});
