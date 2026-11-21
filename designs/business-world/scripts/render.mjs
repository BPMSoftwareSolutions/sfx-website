// Renders the pages of the business world design: the app's own workbench shell (src/views/workbench/shell.js) around the Learning Studio's
// Spatial figure with the episode's characters in it, every value from the design's data under its contracts. A design never ships.
//
//   node designs/business-world/scripts/render.mjs                    every episode: the first into screens/, each other into screens-<episode>/
//   BW_EPISODE=<id> node designs/business-world/scripts/render.mjs    that episode only (the review page comes with the first)
//
// What it writes for an episode (and removes anything else in its folder; screens/ for the first episode):
//   screens/world-data-<page>.js   window.SFXBusinessWorld for the page: words, cast, episode, timeline, stage, editions, broadcast, tabletop,
//                                  film, retained, conditions, catalog (the scene's entity types and the five characters, packed as the
//                                  Learning Studio's pageCatalog packs), view (the proposed R01 diagram's Spatial view) and flow
//   screens/<page>.html            episode, live, playback, simulation, training, broadcast, tabletop, cast and course
//   index.html                     the review page
//   preview/cost.json              bytes of each page, its data and what it loads, raw and gzip
// It boots nothing: the shell is the app's own module, called with a fixture context and a fake identity. The page modules are in
// scripts/pages/ (shared, stage, kit, course, review); the markup hooks the browser scripts use are listed in scripts/pages/HOOKS.md.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { DESIGN, ROOT } from './world.mjs';
import { B, GENERATED, PAGES, STAGE_PAGES, KIT_PAGES, W, finish, pageData, shellPage } from './pages/shared.mjs';
import { stagePage } from './pages/stage.mjs';
import { kitPage } from './pages/kit.mjs';
import { coursePageHtml } from './pages/course.mjs';
import { reviewPage } from './pages/review.mjs';

const stop = (message) => { console.error(`render.mjs: ${message}`); process.exit(1); };
const gz = (text) => gzipSync(Buffer.from(text)).length;
const size = (text) => ({ raw: Buffer.byteLength(text), gzip: gz(text) });

// The broadcast frame is 16:9: the page's frame is, and so must the data say.
if (B.broadcast.frame.width * 9 !== B.broadcast.frame.height * 16) stop(`data/broadcast.json frame ${B.broadcast.frame.width} x ${B.broadcast.frame.height} is not 16:9`);

// Each episode's pages are a folder of their own at the same depth (W.screens), so every relative path holds.
const first = W.episode === W.episodes[0];
const screens = join(DESIGN, W.screens);
mkdirSync(screens, { recursive: true });
const written = new Map();
const write = (name, text) => { writeFileSync(join(screens, name), text); written.set(name, text); };

for (const page of PAGES) {
  write(`world-data-${page}.js`, `// ${GENERATED}\nwindow.SFXBusinessWorld = ${JSON.stringify(pageData(page))};\n`);
  let out;
  if (page === 'course') out = coursePageHtml();
  else {
    const { title, description, top, body } = STAGE_PAGES.includes(page) ? stagePage(page) : KIT_PAGES.includes(page) ? kitPage(page) : stop(`no module draws ${page}`);
    out = shellPage(page, { title, description, top, body });
  }
  write(`${page}.html`, finish(out, page));
}
for (const file of readdirSync(screens)) if (!written.has(file)) rmSync(join(screens, file), { recursive: true, force: true });

/* ---------------------------------------------------------------- the cost */
const cost = { generated: 'designs/business-world/scripts/render.mjs', pages: {} };
for (const page of PAGES) {
  const markup = written.get(`${page}.html`);
  const loads = {};
  for (const m of markup.matchAll(/<(?:link rel="stylesheet" href|script src)="([^"]+\.(?:css|js))"/g)) {
    const file = resolve(screens, m[1]);
    loads[relative(ROOT, file).replaceAll('\\', '/')] = existsSync(file) && statSync(file).isFile() ? size(readFileSync(file, 'utf8')) : { missing: true };
  }
  const present = Object.values(loads).filter((x) => !x.missing);
  const own = size(markup);
  cost.pages[`${page}.html`] = {
    page: own,
    data: size(written.get(`world-data-${page}.js`)),
    loads,
    total: { raw: present.reduce((n, x) => n + x.raw, 0) + own.raw, gzip: present.reduce((n, x) => n + x.gzip, 0) + own.gzip },
  };
  const x = cost.pages[`${page}.html`];
  const absent = Object.values(loads).length - present.length;
  console.log(`${`${page}.html`.padEnd(16)} page ${String(x.page.raw).padStart(7)} B (${x.page.gzip} gz), data ${String(x.data.raw).padStart(7)} B (${x.data.gzip} gz), ${present.length} of ${Object.keys(loads).length} loaded files read${absent ? ` (${absent} not written yet)` : ''}, ${x.total.raw} B raw / ${x.total.gzip} B gz in all`);
}
mkdirSync(join(DESIGN, 'preview'), { recursive: true });
const costFile = first ? 'preview/cost.json' : `preview/cost-${W.episode.id}.json`;
writeFileSync(join(DESIGN, costFile), `${JSON.stringify(cost, null, 2)}\n`);

/* ---------------------------------------------------------------- the review page, with the first episode */
if (first) writeFileSync(join(DESIGN, 'index.html'), reviewPage({ cost }));
console.log(`wrote ${written.size} files to ${W.screens}/${first ? ', index.html' : ''} and ${costFile}`);

/* ---------------------------------------------------------------- every other episode, each in its own process (the page modules hold one) */
if (!process.env.BW_EPISODE) {
  for (const e of W.episodes.slice(1)) {
    console.log(`\n${e.id}:`);
    execFileSync(process.execPath, [process.argv[1]], { stdio: 'inherit', env: { ...process.env, BW_EPISODE: e.id } });
  }
}
