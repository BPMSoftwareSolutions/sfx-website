// @ts-check
/**
 * What the Learning Studio's pages cost to serve (AGENTS.md rule 13): bytes per page, raw and gzipped, the reads and the
 * estate runs a view makes, and what the command palette adds to every workbench page.
 *
 *   node scripts/learning/page-weight.mjs                  every worked-lab state, the five courses of lesson briefs, the
 *                                                          case study and the catalog
 *   node scripts/learning/page-weight.mjs <path> [...]     only these routes, as addresses under the studio's project
 *                                                          (/p/learning-studio/learning/...), or "labs" for every lab state
 *
 * It boots this app in-process with the fixture data and a fake identity the way the observation tests do (test/helpers/server-harness.js,
 * identity.js: a viewer with role workbench, the fake API on loopback, the real views, the public folder), signs in,
 * fetches each route once with and once without gzip, prints one row each (raw bytes, gzipped bytes, status), and stops
 * everything it started. A view reads no store and calls no API: the rows say how many requests the fake API saw and how
 * many estate runs (a POST to the sfx-api's run operations) were made while the pages were fetched. Nothing is written.
 * The palette's added bytes are the worked-lab entries of the command palette, measured on the catalog page.
 */
import { gzipSync } from 'node:zlib';
import { defaultViewLoader } from '../../src/app.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { learningCopy, learningCatalog, learningCaseStudy, learningLabs } from '../../src/content/workbench.js';
import { PUBLIC_DIR } from '../../test/helpers/real-app.js';
import { bootIdentity, signIn } from '../../test/helpers/identity.js';
import { startApp } from '../../test/helpers/server-harness.js';
import { workbenchBrowser } from '../../test/helpers/workbench-admin.js';

const paths = workbenchPaths(endpoints.adminWorkbench);
/** @type {any} */
const C = learningCopy;
/** @type {any} */
const K = learningCatalog;
const P = C.project;

/** What the page-weight run cleans up when it ends, in reverse. @type {(() => unknown)[]} */
const cleanups = [];
const context = { after: (/** @type {() => unknown} */ fn) => { cleanups.push(fn); } };

/** The routes a run measures by default: every worked-lab state, the briefs courses, the case study and the catalog. @returns {{label: string, path: string}[]} */
function defaults() {
  /** @type {{label: string, path: string}[]} */
  const rows = [{ label: 'catalog', path: paths.learning(P) }];
  for (const c of K.courses.filter((/** @type {any} */ x) => x.maturity === 'briefs')) rows.push({ label: `course ${c.id}`, path: paths.learningCourse(P, c.id) });
  rows.push({ label: 'case study', path: paths.learningCaseStudy(P, learningCaseStudy.id) });
  return [...rows, ...labStates()];
}

/** Every state of every worked lab: its five tabs, and Predict in practice and in assessment, before and after an answer. @returns {{label: string, path: string}[]} */
function labStates() {
  return learningLabs.flatMap((lab) => {
    const base = paths.learningLesson(P, lab.course, lab.id);
    const at = (/** @type {Record<string, string>} */ q) => (Object.keys(q).length ? paths.withQuery(base, q) : base);
    const right = String(lab.predict.correct);
    return [
      ['explore', {}], ['predict', { tab: 'predict' }], [`predict answered`, { tab: 'predict', answer: right }],
      ['predict assessment', { tab: 'predict', mode: 'assessment' }], ['predict assessment answered', { tab: 'predict', mode: 'assessment', answer: right }],
      ['compare', { tab: 'compare' }], ['explain', { tab: 'explain' }], ['check', { tab: 'check' }],
    ].map(([state, q]) => ({ label: `lab ${lab.number} ${state}`, path: at(/** @type {any} */ (q)) }));
  });
}

/** @param {number} n */
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;

async function main() {
  const asked = process.argv.slice(2);
  const rows = asked.length
    ? asked.flatMap((a) => (a === 'labs' ? labStates() : [{ label: a, path: a.startsWith('/') ? a : `/${a}` }]))
    : defaults();
  const { app, fake } = await bootIdentity(/** @type {any} */ (context), startApp, { roles: ['workbench'], boot: { loadView: defaultViewLoader(), publicDir: PUBLIC_DIR } });
  const { cookie } = await signIn(app);
  const browser = workbenchBrowser(app, (/** @type {string} */ _label, /** @type {any} */ req) => app.request(req), { cookie });
  const headers = (/** @type {string} */ encoding) => ({ Cookie: String(browser.cookie()), 'Accept-Encoding': encoding });
  const before = fake.requests.length;

  console.log(`${'page'.padEnd(34)} ${'status'.padStart(6)} ${'raw'.padStart(10)} ${'gzip'.padStart(10)}`);
  /** @type {{raw: number, gzip: number}[]} */
  const measured = [];
  for (const row of rows) {
    const raw = await app.request({ path: row.path, headers: headers('identity') });
    const zipped = await app.request({ path: row.path, headers: headers('gzip') });
    const gz = zipped.headers['content-encoding'] === 'gzip' ? zipped.body.length : gzipSync(raw.body).length;
    measured.push({ raw: raw.body.length, gzip: gz });
    console.log(`${row.label.padEnd(34)} ${String(raw.status).padStart(6)} ${String(raw.body.length).padStart(10)} ${String(gz).padStart(10)}`);
  }
  const lab = measured.filter((_, i) => rows[i].label.startsWith('lab '));
  if (lab.length) console.log(`\nlab pages: ${lab.length}, largest ${kb(Math.max(...lab.map((m) => m.raw)))} raw / ${kb(Math.max(...lab.map((m) => m.gzip)))} gzipped, smallest ${kb(Math.min(...lab.map((m) => m.raw)))} raw`);

  // The palette lists every worked lab on every workbench page: measure those entries on the catalog.
  const catalog = (await app.request({ path: paths.learning(P), headers: headers('identity') })).text;
  const entries = learningLabs.map((l) => {
    const href = paths.learningLesson(P, l.course, l.id).replaceAll('&', '&amp;');
    const at = catalog.indexOf(`<a class="wb-pal-item" href="${href}"`);
    return at < 0 ? '' : catalog.slice(at, catalog.indexOf('</a>', at) + 4);
  });
  const palette = Buffer.from(entries.join(''), 'utf8');
  console.log(`palette: ${entries.filter(Boolean).length} lab entries add ${palette.length} bytes raw, ${gzipSync(palette).length} gzipped, to every workbench page`);

  const seen = fake.requests.slice(before);
  const runs = seen.filter((/** @type {any} */ r) => r.method === 'POST' && /\/(?:runs?|flights?|admissions?)\b/.test(String(r.path)));
  console.log(`reads: ${rows.length * 2} page views fetched, ${seen.length} requests reached the API after sign-in, ${runs.length} estate runs`);
}

try {
  await main();
} finally {
  for (const fn of cleanups.reverse()) await fn();
}
process.exit(0);
