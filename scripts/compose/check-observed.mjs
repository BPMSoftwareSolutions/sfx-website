// Holds the Capability Composer's rendered pages to their contracts in seconds, before a push.
//
//   node scripts/compose/check-observed.mjs
//
// The observed contract test (test/contracts/observed.test.js) requests the whole site in one process and can run out of memory before
// it reports anything. This runs the composer's part alone (the compose observation tests, test/helpers/workbench-compose.js, in-process against
// the fake API, as the observation tests do) and holds it to what the full run holds it to:
//   - every observation the compose observation tests makes (page contexts, posts, queries, the Spatial scene and its page catalog,
//     stored documents, log lines) against its contract (test/helpers/contracts.js assertContract);
//   - every HTML page's classes against observed/rendered-classes, and its markup against G2 (CSP-safe, test/helpers/csp.js);
//   - every client script a page loads against the hooks file that declares it (test/helpers/observe.js): the script uses
//     exactly the selectors, classes, attributes and custom properties declared, and every declared selector matches markup
//     some page of the observation run draws.
// It prints each failure and exits 1 when there is one. Nothing is written, no server stays running.
import fs from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { observeWorkbenchCompose } from '../../test/helpers/workbench-compose.js';
import { assertContract } from '../../test/helpers/contracts.js';
import { assertCspSafe } from '../../test/helpers/csp.js';
import { HOOK_FILES, declaredHooks, readPublic, renderedClasses, renderedHooks, scriptHooks, selectorParts } from '../../test/helpers/markup.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const idOf = (/** @type {string} */ file) => JSON.parse(fs.readFileSync(join(root, 'contracts', file), 'utf8')).$id;

/** What the run cleans up when it ends, in reverse. @type {(() => unknown)[]} */
const cleanups = [];
const t = /** @type {any} */ ({ after: (/** @type {() => unknown} */ fn) => { cleanups.push(fn); }, diagnostic: () => {}, name: 'check-observed' });
/** @type {string[]} */
const failures = [];
const fail = (/** @type {unknown} */ e) => { failures.push(String(/** @type {Error} */ (e).message ?? e)); };
let observations = 0;
let pages = 0;
/** The composer's own scripts: a selector of one must match a composer page. Shared scripts (site.js, workbench.js) match markup elsewhere in the site, which only the full observation tests sees. */
const COMPOSER_SCRIPT = /workbench-(?:compose|estate).js$/;
const classes = idOf('observed/rendered-classes.schema.json');
/** The scripts a page loads, and the markup the pages loading each draw. @type {Map<string, {classes: Set<string>, ids: Set<string>, attrs: Set<string>, tags: Set<string>}>} */
const loaders = new Map();
/** A page's or script's classes held to observed/rendered-classes; a failure names the classes that fail, not the whole enum. @param {'page' | 'script'} source @param {Iterable<string>} found @param {string} where */
const checkClasses = (source, found, where) => {
  try { assertContract(classes, { source, classes: [...found] }, where); } catch {
    const bad = [...found].filter((c) => { try { assertContract(classes, { source, classes: [c] }, c); return false; } catch { return true; } });
    failures.push(`${where} draws classes no stylesheet styles and no hook declares: ${bad.join(', ')}`);
  }
};
/** @param {Set<string>} into @param {Iterable<string>} from */
const merge = (into, from) => { for (const v of from) into.add(v); };

try {
  await observeWorkbenchCompose({
    t,
    add: (file, label, value) => {
      observations += 1;
      try { assertContract(idOf(file), value, label); } catch (e) { fail(e); }
    },
    page: (label, res, app) => {
      if (!/text\/html/.test(String(res.headers['content-type']))) return;
      pages += 1;
      const where = `${label} (${res.status})`;
      const found = renderedClasses(res.text);
      checkClasses('page', found, where);
      try { assertCspSafe(res.text, app.origin, where); } catch (e) { fail(e); }
      const hooks = renderedHooks(res.text);
      for (const m of res.text.matchAll(/<script\b[^>]*\ssrc="([^"?]+)/g)) {
        const markup = loaders.get(m[1]) ?? { classes: new Set(), ids: new Set(), attrs: new Set(), tags: new Set() };
        loaders.set(m[1], markup);
        merge(markup.classes, found);
        merge(markup.ids, hooks.ids);
        merge(markup.attrs, hooks.attrs);
        merge(markup.tags, hooks.tags);
      }
    },
  });

  // Every script a composer page loads that a hooks file declares: exactly its hooks, and every selector matched by a page.
  /** @param {Iterable<string>} a */
  const sorted = (a) => [...new Set(a)].sort();
  for (const file of HOOK_FILES) {
    const declared = declaredHooks(file);
    const src = `/${declared.script.replace(/^public\//, '')}`;
    const markup = loaders.get(src);
    if (!markup) continue;
    const used = scriptHooks(readPublic(src));
    for (const k of /** @type {const} */ (['selectors', 'toggled', 'containsChecks', 'readAttrs', 'setAttrs', 'setVars'])) {
      const a = sorted(used[k]);
      const b = sorted(declared[k]);
      if (JSON.stringify(a) !== JSON.stringify(b)) failures.push(`${declared.script} uses exactly the ${k} contracts/ui/${file} declares\n  used only: ${a.filter((v) => !b.includes(v)).join(', ') || '-'}\n  declared only: ${b.filter((v) => !a.includes(v)).join(', ') || '-'}`);
    }
    const dangling = [...declared.selectors].filter((selector) => {
      const p = selectorParts(selector);
      return !(
        p.classes.every((c) => markup.classes.has(c) || declared.toggled.has(c)) &&
        p.ids.every((i) => markup.ids.has(i)) &&
        p.attrs.every((a) => markup.attrs.has(a) || declared.setAttrs.has(a)) &&
        p.tags.every((tag) => markup.tags.has(tag))
      );
    });
    if (dangling.length && COMPOSER_SCRIPT.test(declared.script)) failures.push(`${declared.script} queries markup no composer page renders: ${dangling.join(' | ')}`);
    checkClasses('script', declared.toggled, `${declared.script} (classes it adds)`);
  }
} catch (e) {
  failures.push(`the observation run stopped: ${String(/** @type {Error} */ (e).stack ?? e)}`);
} finally {
  for (const fn of cleanups.reverse()) { try { await fn(); } catch { /* stopping what was started */ } }
}
for (const f of failures) console.log(`problem: ${f}\n`);
console.log(failures.length ? `${failures.length} problems (${observations} observations, ${pages} pages, scripts ${[...loaders.keys()].join(' ')})` : `ok: ${observations} observations and ${pages} pages hold to their contracts (scripts ${[...loaders.keys()].join(' ')})`);
process.exit(failures.length ? 1 : 0);
