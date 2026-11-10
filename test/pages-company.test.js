// @ts-check
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { renderPage } from './helpers/ctx.js';
import { pages, findPage, site, outboundLinks } from '../src/content/site.js';
import { forms, topics } from '../src/content/forms.js';
import { entries } from '../src/content/changelog.js';
import { roles } from '../src/content/careers.js';

const OWNED = [
  ['changelog', '/changelog'],
  ['about', '/about'],
  ['customers', '/customers'],
  ['careers', '/careers'],
  ['method', '/method'],
  ['get-started', '/get-started'],
  ['get-started-thanks', '/get-started/thanks'],
  ['contact', '/contact'],
  ['contact-thanks', '/contact/thanks'],
  ['privacy', '/privacy'],
  ['terms', '/terms'],
];

const REGISTRY_PATHS = new Set(pages.map((p) => p.path));
const EXTRA_ALLOWED = new Set(['/changelog.xml']);

/** @param {string} s */
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

/** @param {string} markup */
function anchorHrefs(markup) {
  return [...markup.matchAll(/<a\b[^>]*\shref="([^"]*)"/g)].map((m) => decode(m[1]));
}

/** @param {string} markup */
function ids(markup) {
  return [...markup.matchAll(/\sid="([^"]*)"/g)].map((m) => m[1]);
}

/** Names of all named form controls inside the <form class="form"> element. @param {string} markup */
function formControlNames(markup) {
  const form = markup.match(/<form class="form"[\s\S]*?<\/form>/);
  assert.ok(form, 'form element present');
  return [...form[0].matchAll(/<(?:input|select|textarea)\b[^>]*\sname="([^"]*)"/g)].map((m) => m[1]);
}

/** @param {string} path */
function expectedTitle(path) {
  const page = findPage(path);
  assert.ok(page, `registry entry for ${path}`);
  return page.title.includes(site.name) ? page.title : `${page.title} — ${site.name}`;
}

describe('company pages: structure', () => {
  for (const [key, path] of OWNED) {
    test(`${key} renders a valid page`, async () => {
      const out = await renderPage(key, { path });
      assert.match(out, /^<!DOCTYPE html>/);
      assert.equal((out.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one <h1>');
      assert.ok(out.includes(`<title>${expectedTitle(path)}</title>`), 'title from registry');
      assert.doesNotMatch(out, /\sstyle\s*=/i, 'no inline style attributes');
      assert.doesNotMatch(out, /<script(?![^>]*\ssrc=)[^>]*>/i, 'no inline <script>');
      assert.doesNotMatch(out, /\bon[a-z]+\s*=\s*"/i, 'no inline event handlers');
      assert.ok(out.includes('/css/company.css'), 'company stylesheet linked');
      assert.doesNotMatch(out, /[\w.+-]+@[\w-]+\.[a-z]{2,}/i, 'no email addresses');
      assert.doesNotMatch(out, /undefined|\[object Object\]/, 'no leaked JS values');
    });

    test(`${key} only links to known destinations`, async () => {
      const out = await renderPage(key, { path });
      const pageIds = new Set(ids(out));
      for (const href of anchorHrefs(out)) {
        if (outboundLinks.includes(href)) continue;
        if (href.startsWith('#')) {
          assert.ok(pageIds.has(href.slice(1)), `${key}: in-page anchor ${href} has a target`);
          continue;
        }
        assert.ok(href.startsWith('/'), `${key}: link ${href} is internal`);
        const [pathPart, rest = ''] = href.split(/(?=[?#])/);
        assert.ok(REGISTRY_PATHS.has(pathPart) || EXTRA_ALLOWED.has(pathPart), `${key}: ${href} targets a registry path`);
        if (rest.startsWith('?')) assert.equal(pathPart, '/contact', `${key}: only /contact takes query params (${href})`);
      }
    });
  }

  test('ids are unique on every page', async () => {
    for (const [key, path] of OWNED) {
      const out = await renderPage(key, { path });
      const all = ids(out);
      assert.equal(new Set(all).size, all.length, `${key}: duplicate id in ${all.join(',')}`);
    }
  });
});

describe('forms', () => {
  test('get-started renders exactly the contract fields plus honeypot and token', async () => {
    const out = await renderPage('get-started', {
      path: '/get-started',
      form: { values: {}, errors: {}, token: 'tok-123', notice: null },
    });
    const names = formControlNames(out).sort();
    const expected = [...Object.keys(forms.getStarted), 'website', '_token'].sort();
    assert.deepEqual(names, expected);
    assert.ok(out.includes('<form class="form" method="post" action="/get-started" novalidate>'));
    assert.ok(out.includes('<input type="hidden" name="_token" value="tok-123">'));
    assert.ok(out.includes('<div class="hp" aria-hidden="true">'));
    for (const [name, def] of Object.entries(forms.getStarted)) {
      assert.ok(out.includes(`id="field-${name}"`), `id for ${name}`);
      if (['text', 'email', 'textarea'].includes(def.type)) {
        assert.match(out, new RegExp(`id="field-${name}"[^>]*maxlength="${def.max}"`), `maxlength for ${name}`);
      }
      if (def.required) assert.match(out, new RegExp(`id="field-${name}"[^>]*\\srequired`), `required for ${name}`);
    }
    assert.match(out, /name="email" type="email"/);
    assert.match(out, /href="\/privacy"/);
  });

  test('contact renders contract fields; role hidden field only when set', async () => {
    const out = await renderPage('contact', { path: '/contact', form: { values: {}, errors: {}, token: 't', notice: null } });
    const names = formControlNames(out).sort();
    const expected = [...Object.keys(forms.contact).filter((n) => n !== 'role'), 'website', '_token'].sort();
    assert.deepEqual(names, expected);
    assert.ok(out.includes('action="/contact"'));
    // Topic select offers every topic, labelled, with "sales" selected by default.
    for (const [value, label] of Object.entries(topics)) {
      assert.ok(out.includes(`<option value="${value}"`), `topic option ${value}`);
      assert.ok(out.includes(`>${label}</option>`), `topic label ${label}`);
    }
    assert.match(out, /<option value="sales" selected>/);
  });

  test('pages render without ctx.form (no crash, empty token)', async () => {
    const gs = await renderPage('get-started', { path: '/get-started' });
    const ct = await renderPage('contact', { path: '/contact' });
    assert.ok(gs.includes('name="_token" value=""'));
    assert.ok(ct.includes('name="_token" value=""'));
  });

  test('submitted values are HTML-escaped', async () => {
    const evil = '"><script>alert(1)</script>';
    const out = await renderPage('contact', {
      path: '/contact',
      form: {
        values: { name: evil, email: evil, company: evil, topic: 'sales', message: evil, role: evil },
        errors: { name: evil },
        token: evil,
        notice: { kind: 'error', text: evil },
      },
    });
    assert.doesNotMatch(out, /<script>alert/);
    assert.ok(out.includes('&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;'));
  });

  test('errors render inline, with aria wiring and a linked summary', async () => {
    const out = await renderPage('get-started', {
      path: '/get-started',
      form: {
        values: { name: 'Sam', email: 'nope' },
        errors: { email: 'Enter a valid work email address.' },
        token: 't',
        notice: { kind: 'error', text: 'Please check the form.' },
      },
    });
    assert.match(out, /class="error-summary" role="alert" tabindex="-1"/);
    assert.ok(out.includes('<a href="#field-email">Enter a valid work email address.</a>'));
    assert.match(out, /class="field has-error[^"]*"/);
    assert.match(out, /id="field-email"[^>]*aria-invalid="true"[^>]*aria-describedby="field-email-error"/);
    assert.ok(out.includes('<span class="field-error" id="field-email-error">Enter a valid work email address.</span>'));
    assert.ok(out.includes('<div class="form-notice error" role="alert">Please check the form.</div>'));
    assert.match(out, /id="field-name"[^>]*value="Sam"/);
    // Fields without errors are not marked invalid.
    assert.doesNotMatch(out, /id="field-name"[^>]*aria-invalid/);
  });

  test('no error summary when there are no errors', async () => {
    const out = await renderPage('contact', { path: '/contact', form: { values: {}, errors: {}, token: 't', notice: null } });
    assert.doesNotMatch(out, /error-summary/);
    assert.doesNotMatch(out, /aria-invalid/);
  });

  test('checkbox reflects submitted value', async () => {
    const on = await renderPage('get-started', { path: '/get-started', form: { values: { updates: 'yes' }, errors: {}, token: 't', notice: null } });
    const off = await renderPage('get-started', { path: '/get-started', form: { values: {}, errors: {}, token: 't', notice: null } });
    assert.match(on, /name="updates" type="checkbox" value="yes" checked/);
    assert.doesNotMatch(off, /name="updates" type="checkbox" value="yes" checked/);
  });

  test('contact prefill from ?topic=careers&role=<slug> shows the role', async () => {
    const role = roles[0];
    const out = await renderPage('contact', { path: '/contact', query: { topic: 'careers', role: role.slug } });
    assert.ok(out.includes('Applying for: <strong>'), 'applying banner');
    assert.ok(out.includes(role.title));
    assert.ok(out.includes(`<input type="hidden" name="role" value="${role.slug}">`));
    assert.match(out, /<option value="careers" selected>/);
    assert.ok(formControlNames(out).includes('role'));
  });

  test('unknown role or topic in the query is ignored', async () => {
    const out = await renderPage('contact', { path: '/contact', query: { topic: 'hacking', role: 'not-a-role' } });
    assert.doesNotMatch(out, /Applying for/);
    assert.doesNotMatch(out, /name="role"/);
    assert.match(out, /<option value="sales" selected>/);
  });

  test('submitted topic wins over the query string', async () => {
    const out = await renderPage('contact', {
      path: '/contact',
      query: { topic: 'careers' },
      form: { values: { topic: 'press' }, errors: {}, token: 't', notice: null },
    });
    assert.match(out, /<option value="press" selected>/);
  });
});

describe('content', () => {
  test('changelog entries: unique slugs, valid ISO dates, newest first', () => {
    assert.ok(entries.length >= 6, 'at least 6 entries');
    const slugs = entries.map((e) => e.slug);
    assert.equal(new Set(slugs).size, slugs.length, 'unique slugs');
    for (const e of entries) {
      assert.match(e.slug, /^[a-z0-9-]+$/);
      assert.match(e.date, /^\d{4}-\d{2}-\d{2}$/);
      assert.equal(new Date(`${e.date}T00:00:00Z`).toISOString().slice(0, 10), e.date, `${e.slug}: real date`);
      assert.ok(e.title && e.summary);
    }
    const dates = entries.map((e) => e.date);
    assert.deepEqual(dates, [...dates].sort().reverse(), 'sorted newest first');
  });

  test('changelog page anchors every entry and links the feed', async () => {
    const out = await renderPage('changelog', { path: '/changelog' });
    for (const e of entries) {
      assert.ok(out.includes(`id="${e.slug}"`), `anchor ${e.slug}`);
      assert.ok(out.includes(`<time datetime="${e.date}">`), `time ${e.date}`);
    }
    assert.ok(out.includes('href="/changelog.xml"'));
  });

  test('careers lists every role with an apply link', async () => {
    const out = await renderPage('careers', { path: '/careers' });
    const slugs = roles.map((r) => r.slug);
    assert.equal(new Set(slugs).size, slugs.length);
    for (const r of roles) {
      assert.ok(out.includes(`href="/contact?topic=careers&amp;role=${r.slug}"`), `apply link for ${r.slug}`);
      assert.ok(out.includes(r.title));
    }
    assert.ok(out.includes('href="/contact?topic=careers"'));
    assert.match(out, /<details class="c-role"/);
  });

  test('customers keeps the original quote and names no other companies', async () => {
    const out = await renderPage('customers', { path: '/customers' });
    assert.ok(out.includes('You’ll probably build a better product, just because of the craft that using SideFX infuses on your brain.'));
    assert.ok(out.includes('Staff Software Engineer, OpenAI'));
    assert.equal((out.match(/<blockquote/g) ?? []).length, 1, 'only one testimonial');
    assert.ok(anchorHrefs(out).includes('/contact?topic=sales'));
  });

  test('method shows the full intent → reviewable output pipeline', async () => {
    const out = await renderPage('method', { path: '/method' });
    const stages = ['Intent', 'Contract', 'Execution', 'Evidence', 'Gates', 'Reviewable output'];
    let last = -1;
    for (const s of stages) {
      const i = out.indexOf(`<h3>${s}</h3>`);
      assert.ok(i > last, `stage ${s} in order`);
      last = i;
    }
  });

  test('legal pages use the configured legal name and an effective date', async () => {
    for (const [key, path] of [['privacy', '/privacy'], ['terms', '/terms']]) {
      const out = await renderPage(key, { path });
      assert.ok(out.includes(site.legalName));
      assert.ok(out.includes('<time datetime="2026-11-10">November 10, 2026</time>'));
      assert.match(out, /class="prose"/);
    }
    const privacy = await renderPage('privacy', { path: '/privacy' });
    assert.match(privacy, /does not use cookies/);
  });
});
