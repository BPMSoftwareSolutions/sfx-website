// Looks at the spatial pages in Chrome: screenshots of the states the owner will try, and the computations that every figure and the
// object sheets build their scenes and draw each node's declared type. WebGL runs on the CPU (swiftshader). Throwaway images go to the
// folder you name, never the design.
//
//   node designs/sidefx-learning-studio-spatial-v05/scripts/look.mjs OUT_DIR [step ...]
//   steps (all but the family steps when none named): m00 m04 m04-step m04-expand m04-phone lab lab-phone sheet types software family:<id>
//
// m00 = Spring module 00 tilted (a real request from the browser to the evidence); m04 = Spring module 04 tilted; m04-step = flow 2, step 3, 'template' selected; m04-expand = expanded; m04-phone = 390 wide;
// lab, lab-phone = the Spanner lab; sheet = screens/objects.html; software = the sheet with WebGL off, so the Canvas fallback draws it.
// types = a computation, no picture: on the two trial pages every figure's every node draws the type its view data names, with the
// parts its type declares (repeats written out), and on the sheet every type draws once and the inspector shows the type's meaning.
// family:<id> = a modeler's look at one family's sheet: run `render.mjs --family <id>` first; it writes OUT_DIR/objects-<id>.png and lists
// each type's drawn parts. Prints one line a step; exits 1 on a script error.
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch } from './chrome-pipe.mjs';

const design = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(process.argv[2] ?? '.');
mkdirSync(out, { recursive: true });
const want = new Set(process.argv.slice(3));
const on = (name) => (!want.size || want.has(name)) && !name.startsWith('family:');
const url = (file, query = '') => `${pathToFileURL(join(design, 'screens', file)).href}${query ? `?${query}` : ''}`;
const course = 'course-spring-bootcamp.html', lab = 'lab-spanner-memorystore-reconciliation.html';
let failed = false;
const say = (name, text) => console.log(`${name.padEnd(12)} ${text}`);

/** Opens a page, waits for the scene to be drawn, takes the picture. @param {any} browser */
async function shot(browser, name, file, query, { width = 1440, height = 900, wait = 'window.SFXSpatial', settle = 1500, scroll = null } = {}) {
  const page = await browser.page({ width, height });
  await page.goto(url(file, query));
  await page.until(wait, 15000);
  await page.sleep(settle);
  if (scroll) await page.evaluate(scroll);
  await page.sleep(300);
  await page.screenshot(join(out, `${name}.png`));
  const state = await page.evaluate('JSON.stringify(window.SFXSpatialSheet ? window.SFXSpatialSheet.snapshot() : window.SFXSpatial ? window.SFXSpatial.state(window.SFXSpatial.figures().find(f => f.section === new URLSearchParams(location.search).get("sp-figure"))?.el) : null)');
  if (page.errors.length) failed = true;
  say(name, `${join(out, `${name}.png`)} ${state ?? ''} ${page.errors.length ? `ERRORS: ${page.errors.join(' | ')}` : 'no script errors'}`);
  await page.close();
}

const gl = await launch({ webgl: true });
try {
  if (on('m00')) await shot(gl, 'm00-tilted', course, 'sp-figure=module:00&sp-mode=spatial&sp-still=1');
  if (on('m04')) await shot(gl, 'm04-tilted', course, 'sp-figure=module:04&sp-mode=spatial&sp-still=1');
  if (on('m04-step')) await shot(gl, 'm04-step3-template', course, 'sp-figure=module:04&sp-mode=spatial&sp-flow=2&sp-step=3&sp-select=template');
  if (on('m04-expand')) await shot(gl, 'm04-expanded', course, 'sp-figure=module:04&sp-mode=spatial&sp-expand=1&sp-still=1', { settle: 2000 });
  if (on('m04-phone')) await shot(gl, 'm04-390', course, 'sp-figure=module:04&sp-mode=spatial&sp-still=1', { width: 390, height: 844 });
  if (on('lab')) await shot(gl, 'lab-tilted', lab, 'sp-figure=lab:spanner-memorystore-reconciliation&sp-mode=spatial&sp-still=1');
  if (on('lab-phone')) await shot(gl, 'lab-390', lab, 'sp-figure=lab:spanner-memorystore-reconciliation&sp-mode=spatial&sp-still=1', { width: 390, height: 844 });
  if (on('sheet')) await shot(gl, 'objects', 'objects.html', '', { wait: 'window.SFXSpatialSheet', settle: 1200 });
  if (on('types')) {
    const page = await gl.page({ width: 1440, height: 900 });
    for (const [name, file] of [['course', course], ['lab', lab]]) {
      await page.goto(url(file));
      await page.until('window.SFXSpatial', 15000);
      const result = await page.evaluate(`(async () => {
        const S = window.SFXSpatial, C = window.SFXSpatialObjects, rows = [];
        const drawn = (type) => type.parts.reduce((n, p) => { const r = Array.isArray(p) ? p[4] && p[4].repeat : p.repeat; return n + (r ? r.count : 1); }, 0);
        for (const f of S.figures()) {
          await S.mode(f.el, 'spatial', { instant: true });
          const list = S.drawList(f.el), data = JSON.parse(f.el.querySelector('script.sp-data').textContent), pills = [...f.el.querySelectorAll('.sp-pill')].map((b) => b.dataset.id);
          const wrongType = data.nodes.filter((n) => { const o = list.find((x) => x.id === n.id); return !o || o.kind !== n.object; }).map((n) => n.id);
          const wrongParts = list.filter((o) => o.parts !== drawn(C.types[o.kind])).map((o) => o.id);
          rows.push({ section: f.section, nodes: data.nodes.length, objects: list.length, pills: pills.length, wrongType, wrongParts, types: [...new Set(list.map((o) => o.kind))].join(','), renderer: S.snapshot(f.el).renderer });
          await S.mode(f.el, 'flat');
        }
        return JSON.stringify(rows);
      })()`);
      const rows = JSON.parse(result);
      for (const r of rows) say(r.section, `${r.objects} of ${r.nodes} nodes drawn, ${r.pills} labels, ${r.wrongType.length} of the wrong type, ${r.wrongParts.length} with the wrong parts, types ${r.types}, ${r.renderer}`);
      const ok = rows.length > 0 && rows.every((r) => r.objects === r.nodes && r.pills === r.nodes && !r.wrongType.length && !r.wrongParts.length);
      if (!ok) failed = true;
      say(name, `${rows.length} figures, ${ok ? 'every node is one object of its declared type' : 'MISMATCH'}`);
    }
    if (page.errors.length) failed = true;
    say('figures', page.errors.length ? `ERRORS: ${page.errors.join(' | ')}` : 'no script errors on the two pages');
    await page.close();
    const sheet = await gl.page({ width: 1440, height: 900 });
    await sheet.goto(url('objects.html'));
    await sheet.until('window.SFXSpatialSheet', 15000);
    await sheet.sleep(600);
    const result = JSON.parse(await sheet.evaluate(`(() => {
      const S = window.SFXSpatialSheet, C = window.SFXSpatialObjects, list = S.drawList(), ids = Object.keys(C.types), nodes = S.scene().nodes;
      const first = ids[0];
      S.select(first);
      const box = document.querySelector('[data-sp-specimen-inspector]');
      return JSON.stringify({ types: ids.length, objects: list.length, missing: ids.filter((id) => !list.some((o) => o.id === id && o.kind === id)), onPlates: nodes.filter((n) => C.families.some((x) => x.id === n.group) && C.types[n.object].family === n.group).length, inspector: box.textContent.includes(C.types[first].meaning) && box.textContent.includes(C.types[first].label), renderer: S.snapshot().renderer });
    })()`));
    const sheetOk = result.objects === result.types && !result.missing.length && result.onPlates === result.types && result.inspector;
    if (!sheetOk || sheet.errors.length) failed = true;
    say('sheet', `${result.objects} of ${result.types} types drawn, ${result.onPlates} on their family's plate, inspector ${result.inspector ? 'shows the label and meaning' : 'DOES NOT show them'}, ${result.renderer}, ${sheet.errors.length ? `ERRORS: ${sheet.errors.join(' | ')}` : 'no script errors'}`);
    await sheet.close();
  }
  for (const name of want) {
    if (!name.startsWith('family:')) continue;
    const id = name.slice('family:'.length), file = `objects-${id}.html`;
    await shot(gl, `objects-${id}`, file, '', { wait: 'window.SFXSpatialSheet', settle: 1200 });
    const page = await gl.page({ width: 1440, height: 900 });
    await page.goto(url(file));
    await page.until('window.SFXSpatialSheet', 15000);
    say(name, await page.evaluate('window.SFXSpatialSheet.drawList().map((o) => o.id + " " + o.parts).join(", ")'));
    await page.close();
  }
} finally { await gl.close(); }

if (on('software')) {
  const soft = await launch({ args: ['--disable-3d-apis', '--disable-webgl'] });
  try { await shot(soft, 'objects-software', 'objects.html', '', { wait: 'window.SFXSpatialSheet', settle: 2500 }); } finally { await soft.close(); }
}
process.exit(failed ? 1 : 0);
