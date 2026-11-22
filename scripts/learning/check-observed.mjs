// Holds the Learning Studio's rendered pages to their observed contracts in seconds, before a push.
//
//   node scripts/learning/check-observed.mjs
//
// The observed contract test (test/contracts/observed.test.js) requests the whole site in one process, and on a machine with a smaller
// heap than CI's runner it can run out of memory before it reports anything; a crash there hides real failures, which then surface
// only in CI (the owner, 2026-11-20: "Why the hell aren't these CI errors being caught early??"). This runs the two parts the studio
// owns, alone: the learning observation tests' observations (test/helpers/workbench-learning.js observeWorkbenchLearning: the screen facts, the
// Reveal flows, the Spatial view data and catalogs, every page context and query), and the classes of every learning page the full
// render draws (renderWorkbenchLearningPages: observed/rendered-classes). Each is held to its contract exactly as the observed test
// holds it (test/helpers/contracts.js assertContract). It boots the app in-process with fixture data, as the observation tests do, prints each
// failure, and exits 1 when there is one. Nothing is written.
import fs from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { observeWorkbenchLearning, renderWorkbenchLearningPages } from '../../test/helpers/workbench-learning.js';
import { bootReal } from '../../test/helpers/real-app.js';
import { assertContract } from '../../test/helpers/contracts.js';
import { renderedClasses } from '../../test/helpers/markup.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const idOf = (/** @type {string} */ file) => JSON.parse(fs.readFileSync(join(root, 'contracts', file), 'utf8')).$id;

/** What the runs clean up when they end, in reverse. @type {(() => unknown)[]} */
const cleanups = [];
const t = /** @type {any} */ ({ after: (/** @type {() => unknown} */ fn) => { cleanups.push(fn); }, diagnostic: () => {}, name: 'check-observed' });
/** @type {string[]} */
const failures = [];
let observations = 0;
let pages = 0;

try {
  // The learning observation tests' own observations.
  await observeWorkbenchLearning({ t, add: (file, label, value) => {
    observations += 1;
    try { assertContract(idOf(file), value, label); } catch (e) { failures.push(String(/** @type {Error} */ (e).message)); }
  } });
  // Every learning page the full render draws, its classes as observe.js records them.
  const classes = idOf('observed/rendered-classes.schema.json');
  await renderWorkbenchLearningPages({ t, bootReal, grab: async (/** @type {any} */ app, /** @type {string} */ label, /** @type {any} */ req) => {
    const res = await app.request(req);
    if (/text\/html/.test(String(res.headers['content-type']))) {
      pages += 1;
      try { assertContract(classes, { source: 'page', classes: [...renderedClasses(res.text)] }, `${label} (${res.status})`); } catch (e) { failures.push(String(/** @type {Error} */ (e).message)); }
    }
    return res;
  } });
} catch (e) {
  failures.push(`the observation run stopped: ${String(/** @type {Error} */ (e).stack ?? e)}`);
} finally {
  for (const fn of cleanups.reverse()) { try { await fn(); } catch { /* stopping what was started */ } }
}
for (const f of failures) console.log(`problem: ${f}\n`);
console.log(failures.length ? `${failures.length} problems (${observations} observations, ${pages} pages)` : `ok: ${observations} observations and ${pages} pages hold to their contracts`);
process.exit(failures.length ? 1 : 0);
