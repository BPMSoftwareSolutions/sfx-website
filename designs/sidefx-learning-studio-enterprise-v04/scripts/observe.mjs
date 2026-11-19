// Opens the rendered screens in headless Chrome: measures what the browser laid out at 320, 390, 900 and 1440 pixels
// (scripts/expansion.js records it when the address carries ?lx-observe) and takes the review page's screenshots.
// No Playwright, no server: Chrome's own --dump-dom and --screenshot over file:// addresses, with a throwaway profile.
//
//   node designs/sidefx-learning-studio-enterprise-v04/scripts/observe.mjs [--chrome "C:/Program Files/Google/Chrome/Application/chrome.exe"]
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { design, makeAjv } from './validate-data.mjs';

const chrome = process.argv.includes('--chrome') ? process.argv[process.argv.indexOf('--chrome') + 1] : 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const screens = join(design, 'screens');
const preview = join(design, 'preview');
const view = JSON.parse(await readFile(join(design, 'view.json'), 'utf8'));
const url = (file, query = '', hash = '') => pathToFileURL(join(screens, file)).href + query + hash;

const profiles = [];
async function browse(args) {
  const profile = await mkdtemp(join(tmpdir(), 'lx-chrome-'));
  profiles.push(profile);
  return new Promise((done, fail) => execFile(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--disable-extensions', `--user-data-dir=${profile}`, '--virtual-time-budget=4000', ...args],
    { encoding: 'utf8', maxBuffer: 1 << 26, timeout: 90000 }, (error, stdout) => (error ? fail(error) : done(stdout))));
}
async function pool(items, size, work) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => { while (next < items.length) { const i = next++; results[i] = await work(items[i]); } }));
  return results;
}

const lab = (n) => view.labs[n];
const tab = (l, t) => l.tabs.find((x) => x.tab === t).file;
const observedFiles = [
  'catalog.html', 'path.html', 'case-study.html', 'course-spring-bootcamp.html',
  ...view.courses.filter((c) => c.maturity === 'briefs').map((c) => c.file),
  ...view.labs.flatMap((l) => [...l.tabs.map((t) => t.file), l.assessment.file]),
  'reference-oauth-bcp.html', 'reference-gke-autopilot.html', 'reference-terraform-tests.html',
];
const widths = [320, 390, 900, 1440];

const observations = await pool(observedFiles.flatMap((file) => widths.map((width) => ({ file, width }))), 4, async ({ file, width }) => {
  const dom = await browse([`--window-size=${width},900`, '--dump-dom', url(file, '?lx-observe=1')]);
  const raw = dom.match(/<script type="application\/json" id="lx-observed">([\s\S]*?)<\/script>/)?.[1];
  return { file, width, ...(raw ? JSON.parse(raw) : { error: 'no observation recorded' }) };
});
// The stand-in draws the chosen answer's feedback from the query, as the server would.
const answered = await pool(view.labs.map((l) => tab(l, 'predict')), 4, async (file) => {
  const dom = await browse(['--window-size=1440,900', '--dump-dom', url(file, '?lx-observe=1&tab=predict&answer=0')]);
  const raw = dom.match(/<script type="application\/json" id="lx-observed">([\s\S]*?)<\/script>/)?.[1];
  return { file, query: 'answer=0', feedbackShown: raw ? JSON.parse(raw).feedbackShown : null };
});

const shots = [
  ['catalog', 'catalog.html'],
  ['path', 'path.html', '', '#competency-PE-03'],
  ['course-gcp', 'course-gcp-platform-engineering.html'],
  ['course-gcp-outline', 'course-gcp-platform-engineering.html', '', '#module-G01'],
  ['course-cross-language', 'course-cross-language-engineering.html'],
  ['lab01-explore', tab(lab(0), 'explore')],
  ['lab01-evidence', tab(lab(0), 'explore'), '', '#wb-ls-explore'],
  ['lab01-predict-answered', tab(lab(0), 'predict'), '?tab=predict&answer=0', '#wb-ls-predict'],
  ['lab01-predict-assessment', lab(0).assessment.file],
  ['lab01-compare', tab(lab(0), 'compare'), '', '#wb-ls-step-1'],
  ['lab01-explain', tab(lab(0), 'explain')],
  ['lab01-check', tab(lab(0), 'check')],
  ['lab02-compare', tab(lab(1), 'compare'), '', '#wb-ls-step-1'],
  ['lab03-drills', tab(lab(2), 'compare')],
  ['lab05-check', tab(lab(4), 'check')],
  ['reference-oauth-bcp', 'reference-oauth-bcp.html'],
  ['reference-gke-autopilot', 'reference-gke-autopilot.html'],
  ['case-study', 'case-study.html'],
];
await mkdir(preview, { recursive: true });
const phones = ['catalog', 'course-gcp', 'lab01-explore', 'lab01-evidence', 'lab01-predict-answered', 'lab02-compare', 'reference-oauth-bcp', 'case-study'];
const shotList = shots.map(([name, file, query = '', hash = '']) => ({ name, file, query, hash }));
// Old screenshots go; cost.json (written by render.mjs) stays.
for (const f of await readdir(preview)) if (f.endsWith('.png')) await rm(join(preview, f));
// (preview/diagrams/ holds the infographic's own exports and is left alone.)
await pool([...shotList.map((s) => ({ ...s, device: 'desktop' })), ...shotList.filter((s) => phones.includes(s.name)).map((s) => ({ ...s, device: 'phone' }))], 4,
  async ({ name, file, query, hash, device }) => {
    const size = device === 'desktop' ? '1440,1000' : '390,844';
    await browse([`--window-size=${size}`, `--screenshot=${join(preview, `${name}-${device}.png`)}`, url(file, query, hash)]);
  });

const result = {
  observedOn: new Date().toISOString().slice(0, 10),
  browser: 'Google Chrome, headless, file:// addresses',
  widths,
  pages: observations,
  answered,
  summary: {
    pages: observedFiles.length,
    horizontalOverflow: observations.filter((o) => o.horizontalOverflow).map((o) => `${o.file}@${o.width}`),
    labPagesWithoutOneCurrentTab: observations.filter((o) => o.tabs && o.currentTabs !== 1).map((o) => `${o.file}@${o.width}`),
    unlabeledFigures: observations.filter((o) => o.figures !== o.figuresWithOneLabel).map((o) => `${o.file}@${o.width}`),
    postForms: observations.reduce((n, o) => n + (o.postForms ?? 0), 0),
    feedbackDrawnForAnswer: answered.every((a) => a.feedbackShown === 1),
    errors: observations.filter((o) => o.error).map((o) => `${o.file}@${o.width}`),
  },
};
const ajv = makeAjv();
const check = ajv.compile(JSON.parse(await readFile(join(design, 'contracts/observed.draft.schema.json'), 'utf8')));
if (!check(result)) throw new Error('observed.json\n' + ajv.errorsText(check.errors));
await writeFile(join(preview, 'observed.json'), JSON.stringify(result, null, 2) + '\n');
await Promise.all(profiles.map((p) => rm(p, { recursive: true, force: true }).catch(() => {})));
console.log(JSON.stringify(result.summary, null, 2));
if (result.summary.horizontalOverflow.length || result.summary.labPagesWithoutOneCurrentTab.length || result.summary.unlabeledFigures.length || result.summary.postForms || !result.summary.feedbackDrawnForAnswer || result.summary.errors.length) process.exitCode = 1;
