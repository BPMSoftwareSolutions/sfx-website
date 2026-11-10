// @ts-check
/**
 * The view <-> stylesheet <-> client-script contract, checked on what users actually get: every page
 * the server renders (test/helpers/real-app.js). No class names are listed here.
 *
 *   - every class a page emits has a rule in a stylesheet that page loads (or is a site.js hook)
 *   - every class site.js toggles has a rule in site.css (site.js runs on every page)
 *   - every selector site.js queries matches rendered markup (or attributes the script sets itself)
 *   - page stylesheets only style their own prefixed classes, never shared components
 *   - every custom property used is declared somewhere or set by site.js
 *   - reduced-motion users get no motion
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderAllPages } from '../helpers/real-app.js';
import { allStylesheets, cssClasses, cssVars, declaredHooks, linkedStylesheets, readPublic, renderedClasses, renderedHooks, scriptContract, selectorParts } from '../helpers/styles.js';

const sheets = allStylesheets();
const definedBy = new Map([...sheets].map(([p, css]) => [p, cssClasses(css)]));
// The client-hook contract is DATA (contracts/ui/hooks.json, schema-validated as a manifest source).
// Every check below uses the declared hooks; the first test proves site.js uses exactly those.
const script = declaredHooks();
const scriptHookClasses = new Set([...script.toggled, ...script.containsChecks, ...script.selectors.flatMap((s) => selectorParts(s).classes)]);

test('site.js uses exactly the hooks declared in contracts/ui/hooks.json', () => {
  const used = scriptContract(readPublic(`/${script.script.replace(/^public\//, '')}`));
  /** @param {Iterable<string>} a */
  const sorted = (a) => [...new Set(a)].sort();
  assert.deepEqual(sorted(used.selectors), sorted(script.selectors), 'selectors');
  assert.deepEqual(sorted(used.toggled), sorted(script.toggled), 'toggled classes');
  assert.deepEqual(sorted(used.containsChecks), sorted(script.containsChecks), 'checked classes');
  assert.deepEqual(sorted(used.readAttrs), sorted(script.readAttrs), 'attributes read');
  assert.deepEqual(sorted(used.setAttrs), sorted(script.setAttrs), 'attributes set');
  assert.deepEqual(sorted(used.setVars), sorted(script.setVars), 'custom properties set');
});

test('every class a page renders is styled by a stylesheet that page loads', async (t) => {
  const missing = new Map();
  for (const page of await renderAllPages(t)) {
    const linked = linkedStylesheets(page.html);
    assert.ok(linked.includes('/css/site.css'), `${page.label} loads site.css`);
    const available = new Set(linked.flatMap((l) => [...(definedBy.get(l) ?? [])]));
    for (const c of renderedClasses(page.html)) {
      if (available.has(c) || scriptHookClasses.has(c)) continue;
      if (!missing.has(c)) missing.set(c, page.label);
    }
  }
  assert.deepEqual(
    [...missing].map(([c, where]) => `.${c} (first on ${where})`),
    [],
    'classes without a rule: add a rule to a stylesheet the page loads, or remove the class'
  );
});

test('classes site.js toggles are styled in site.css', () => {
  const site = definedBy.get('/css/site.css') ?? new Set();
  assert.deepEqual([...script.toggled].filter((c) => !site.has(c)), []);
});

test('every selector site.js queries matches rendered markup', async (t) => {
  const classes = new Set();
  const ids = new Set();
  const attrs = new Set();
  const tags = new Set();
  for (const page of await renderAllPages(t)) {
    for (const c of renderedClasses(page.html)) classes.add(c);
    const hooks = renderedHooks(page.html);
    hooks.ids.forEach((v) => ids.add(v));
    hooks.attrs.forEach((v) => attrs.add(v));
    hooks.tags.forEach((v) => tags.add(v));
  }
  const dangling = [];
  for (const selector of script.selectors) {
    const p = selectorParts(selector);
    const ok =
      p.classes.every((c) => classes.has(c) || script.toggled.has(c)) &&
      p.ids.every((i) => ids.has(i)) &&
      p.attrs.every((a) => attrs.has(a) || script.setAttrs.has(a)) &&
      p.tags.every((tag) => tags.has(tag));
    if (!ok) dangling.push(selector);
  }
  assert.deepEqual(dangling, [], 'site.js queries markup that no page renders');
  // Attributes the script reads must come from rendered markup, or be ones it sets itself.
  const unread = [...script.readAttrs].filter((a) => !attrs.has(a) && !script.setAttrs.has(a));
  assert.deepEqual(unread, [], 'site.js reads attributes that no page renders');
});

test('page stylesheets only style their own prefixed classes', () => {
  // public/css/<name>.css (other than site.css) owns the "<first letter>-" class prefix, e.g. product.css -> p-.
  const offenders = [];
  for (const [file, css] of sheets) {
    if (file === '/css/site.css') continue;
    const prefix = `${file.replace('/css/', '')[0]}-`;
    const body = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
    for (const m of body.matchAll(/([^{}]+)\{[^{}]*\}/g)) {
      for (const selector of m[1].split(',').map((s) => s.trim()).filter(Boolean)) {
        if (selector.startsWith('@')) continue;
        const own = [...selector.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].some((c) => c[1].startsWith(prefix));
        if (!own) offenders.push(`${file}: ${selector}`);
      }
    }
  }
  assert.deepEqual(offenders, [], 'shared components are styled in site.css only');
});

test('every custom property used is declared or set by site.js', () => {
  const declared = new Set([...sheets.values()].flatMap((css) => [...cssVars(css).declared]));
  const undefinedVars = [];
  for (const [file, css] of sheets) {
    for (const use of cssVars(css).used) if (!declared.has(use.name) && !script.setVars.has(use.name)) undefinedVars.push(`${file}: ${use.name}`);
  }
  assert.deepEqual(undefinedVars, []);
});

test('reduced-motion users get no animation or transition', () => {
  const site = sheets.get('/css/site.css') ?? '';
  const block = site.match(/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? '';
  assert.match(block, /animation:\s*none\s*!important/, 'animations disabled');
  assert.match(block, /transition:\s*none\s*!important/, 'transitions disabled');
});
