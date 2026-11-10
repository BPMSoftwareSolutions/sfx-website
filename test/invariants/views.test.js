// @ts-check
/**
 * Behavior of the view layer, generic over contracts and content: form pages render exactly their
 * lead-form contract, escape everything and wire errors accessibly; the product preview is an
 * accessible tab set; changelog entries are addressable (the Atom feed links to them).
 * Field names, option values and limits come from the contracts, never from this file.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { renderPage } from '../helpers/ctx.js';
import { pages } from '../../src/content/site.js';
import { forms } from '../../src/content/forms.js';
import { demoTabs } from '../../src/content/demo.js';
import { entries } from '../../src/content/changelog.js';

const formPages = pages.filter((p) => p.form);
const SYSTEM_FIELDS = ['website', '_token'];

/** Names of the named controls inside the lead form. @param {string} html */
function controlNames(html) {
  const form = html.match(/<form class="form"[\s\S]*?<\/form>/);
  assert.ok(form, 'lead form present');
  return [...form[0].matchAll(/<(?:input|select|textarea)\b[^>]*\sname="([^"]*)"/g)].map((m) => m[1]);
}

/** @param {import('../../src/content/site.js').PageDef} page @param {Partial<import('../../src/content/forms.js').FormState>} [form] */
const renderForm = (page, form) =>
  renderPage(page.key, { path: page.path, form: { values: {}, errors: {}, token: 'tok', notice: null, ...form } });

test('there are form pages to check (sanity)', () => {
  assert.ok(formPages.length > 0);
});

for (const page of formPages) {
  const fields = forms[/** @type {string} */ (page.form)];

  describe(`${page.path} renders its lead-form contract`, () => {
    test('exactly the contract fields (hidden ones only when set) plus the anti-abuse fields', async () => {
      const visible = Object.entries(fields).filter(([, d]) => d.type !== 'hidden').map(([n]) => n);
      assert.deepEqual(controlNames(await renderForm(page)).sort(), [...visible, ...SYSTEM_FIELDS].sort());
      const hidden = Object.entries(fields).filter(([, d]) => d.type === 'hidden').map(([n]) => n);
      if (hidden.length) {
        const values = Object.fromEntries(hidden.map((n) => [n, 'set']));
        assert.deepEqual(controlNames(await renderForm(page, { values })).sort(), [...visible, ...hidden, ...SYSTEM_FIELDS].sort());
      }
    });

    test('posts to its own path and honors contract limits, required flags and options', async () => {
      const html = await renderForm(page, { token: 'tok-123' });
      assert.ok(html.includes(`<form class="form" method="post" action="${page.path}" novalidate>`));
      assert.ok(html.includes('<input type="hidden" name="_token" value="tok-123">'));
      for (const [name, def] of Object.entries(fields)) {
        if (def.type === 'hidden') continue;
        const control = html.match(new RegExp(`<(?:input|select|textarea)\\b[^>]*\\sid="field-${name}"[^>]*>`))?.[0] ?? '';
        assert.ok(control, `${name}: control with id field-${name}`);
        if (def.max && ['text', 'email', 'textarea'].includes(def.type)) assert.match(control, new RegExp(`maxlength="${def.max}"`), `${name}: maxlength`);
        if (def.required) assert.match(control, /\srequired/, `${name}: required`);
        if (def.type === 'email') assert.match(control, /type="email"/, `${name}: email input`);
        for (const option of def.options ?? []) assert.ok(html.includes(`<option value="${option}"`), `${name}: option ${option}`);
      }
    });

    test('every value, error and notice is HTML-escaped', async () => {
      const evil = '"><script>alert(1)</script>';
      const values = Object.fromEntries(Object.keys(fields).map((n) => [n, evil]));
      const errors = Object.fromEntries(Object.keys(fields).map((n) => [n, evil]));
      const html = await renderForm(page, { values, errors, token: evil, notice: { kind: 'error', text: evil } });
      assert.doesNotMatch(html, /<script>alert/);
    });

    test('field errors are wired for assistive technology and summarized with links', async () => {
      const [name] = Object.entries(fields).find(([, d]) => d.type !== 'hidden') ?? [];
      assert.ok(name);
      const message = 'Synthetic error message.';
      const html = await renderForm(page, { errors: { [name]: message }, notice: { kind: 'error', text: 'Synthetic notice.' } });
      assert.match(html, /class="error-summary" role="alert" tabindex="-1"/);
      assert.ok(html.includes(`<a href="#field-${name}">${message}</a>`), 'summary links to the field');
      assert.match(html, new RegExp(`id="field-${name}"[^>]*aria-invalid="true"[^>]*aria-describedby="field-${name}-error"`));
      assert.ok(html.includes(`<span class="field-error" id="field-${name}-error">${message}</span>`));
      assert.ok(html.includes('<div class="form-notice error" role="alert">Synthetic notice.</div>'));
      const clean = await renderForm(page);
      assert.doesNotMatch(clean, /error-summary|aria-invalid/, 'no error markup without errors');
    });

    test('checkboxes reflect the submitted value', async () => {
      for (const [name, def] of Object.entries(fields)) {
        if (def.type !== 'checkbox') continue;
        const on = await renderForm(page, { values: { [name]: 'yes' } });
        const off = await renderForm(page);
        assert.match(on, new RegExp(`name="${name}" type="checkbox" value="yes" checked`));
        assert.doesNotMatch(off, new RegExp(`name="${name}" type="checkbox" value="yes" checked`));
      }
    });

    test('renders without form state and never prefills from the query string (the server owns prefill)', async () => {
      const bare = await renderPage(page.key, { path: page.path });
      assert.ok(bare.includes('name="_token" value=""'));
      const query = Object.fromEntries(Object.keys(fields).map((n) => [n, 'from-query']));
      const fromQuery = await renderPage(page.key, { path: page.path, query });
      assert.doesNotMatch(fromQuery, /from-query/);
    });
  });
}

test('the product preview is an accessible tab set that works without JavaScript', async () => {
  const home = pages.find((p) => p.path === '/');
  assert.ok(home);
  const html = await renderPage(home.key, { path: home.path });
  const tabs = [...html.matchAll(/<button[^>]*role="tab"[^>]*>/g)].map((m) => m[0]);
  assert.equal(tabs.length, demoTabs.length);
  assert.equal(tabs.filter((t) => t.includes('aria-selected="true"')).length, 1, 'one selected tab');
  assert.ok(tabs[0].includes('aria-selected="true"') && tabs[0].includes('tabindex="0"'), 'first tab selected and focusable');
  for (const t of tabs.slice(1)) assert.ok(t.includes('tabindex="-1"'), 'roving tabindex');
  const panels = [...html.matchAll(/<div[^>]*role="tabpanel"[^>]*>/g)].map((m) => m[0]);
  assert.equal(panels.length, demoTabs.length);
  assert.ok(!/\shidden(\s|>)/.test(panels[0]), 'first panel visible without JS');
  for (const p of panels.slice(1)) assert.match(p, /\shidden(\s|>)/, 'other panels hidden until selected');
});

test('every changelog entry is addressable at /changelog#<slug> (the Atom feed links there)', async () => {
  const page = pages.find((p) => p.path === '/changelog');
  assert.ok(page);
  const html = await renderPage(page.key, { path: page.path });
  for (const e of entries) {
    assert.ok(html.includes(`id="${e.slug}"`), `anchor ${e.slug}`);
    assert.ok(html.includes(`<time datetime="${e.date}">`), `machine-readable date for ${e.slug}`);
  }
});
