// Looks at the design's screens in Chrome, once, for the exemplar check (AGENTS.md rule 14: one look per contract or renderer change).
// Screenshots go to the folder you name, never the design. WebGL runs on the CPU (swiftshader).
//
//   node designs/sidefx-learning-studio-event-reliability-v06/scripts/look.mjs OUT_DIR [shot ...]
//   shots (all when none named): module-top module-boundaries module-spatial module-convergence convergence-fork convergence-join
//                                module-lesson module-realization lab lab-condition course-block module-phone lab-phone
//   convergence-fork and convergence-join hold the Spatial view at step 1 (the dot split four ways) and step 2 (rejoined at the join).
//
// Prints one line a shot, with any script error the page raised; exits 1 if a page raised one.
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch } from '../../sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs';

const design = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(process.argv[2] ?? '.');
mkdirSync(out, { recursive: true });
const want = new Set(process.argv.slice(3));
const on = (/** @type {string} */ name) => !want.size || want.has(name);
const url = (/** @type {string} */ file, query = '', hash = '') => `${pathToFileURL(join(design, 'screens', file)).href}${query ? `?${query}` : ''}${hash}`;
let failed = false;

/** Opens a page, runs `prepare` in it, waits, takes the picture. */
async function shot(/** @type {any} */ browser, /** @type {string} */ name, /** @type {string} */ address, { width = 1440, height = 900, prepare = '', settle = 1200 } = {}) {
  const page = await browser.page({ width, height });
  await page.goto(address);
  await page.until('document.readyState === "complete"', 15000);
  await page.sleep(400);
  if (prepare) await page.evaluate(prepare);
  await page.sleep(settle);
  await page.screenshot(join(out, `${name}.png`));
  if (page.errors.length) failed = true;
  console.log(`${name.padEnd(20)} ${join(out, `${name}.png`)} ${page.errors.length ? `ERRORS: ${page.errors.join(' | ')}` : 'no script errors'}`);
  await page.close();
}
// The Workbench scrolls its main column, not the window: scrollIntoView moves whichever ancestor scrolls.
const scrollTo = (/** @type {string} */ selector) => `document.querySelector(${JSON.stringify(selector)}).scrollIntoView({ block: 'start' })`;
const open = (/** @type {string} */ selector) => `document.querySelectorAll(${JSON.stringify(selector)}).forEach((d) => { d.open = true; })`;

const browser = await launch({ webgl: true });
try {
  if (on('module-top')) await shot(browser, 'module-top', url('module-i02.html'));
  if (on('module-boundaries')) await shot(browser, 'module-boundaries', url('module-i02.html'), { prepare: scrollTo('#boundaries .dg-figure'), settle: 2600 });
  if (on('module-spatial')) await shot(browser, 'module-spatial', url('module-i02.html', 'sp-figure=module:I02&sp-mode=spatial&sp-still=1'), { prepare: scrollTo('#boundaries .dg-figure'), settle: 3000 });
  if (on('module-convergence')) await shot(browser, 'module-convergence', url('module-i02.html'), { prepare: `${open('#convergence details.dg-reveal')}; ${scrollTo('#convergence .dg-figure')}`, settle: 1900 });
  if (on('convergence-fork')) await shot(browser, 'convergence-fork', url('module-i02.html', 'sp-figure=convergence:I02&sp-mode=spatial&sp-step=1'), { prepare: `${open('#convergence details.dg-reveal')}; ${scrollTo('#convergence .dg-figure')}`, settle: 3000 });
  if (on('convergence-join')) await shot(browser, 'convergence-join', url('module-i02.html', 'sp-figure=convergence:I02&sp-mode=spatial&sp-step=2'), { prepare: `${open('#convergence details.dg-reveal')}; ${scrollTo('#convergence .dg-figure')}`, settle: 3000 });
  if (on('module-lesson')) await shot(browser, 'module-lesson', url('module-i02.html'), { prepare: `document.querySelector('#I02-2').open = true; ${scrollTo('#I02-2')}`, height: 1400 });
  if (on('module-realization')) await shot(browser, 'module-realization', url('module-i02.html'), { prepare: `${open('#realization, #realization-I02-2')}; ${scrollTo('#realization')}`, height: 1300, settle: 2000 });
  if (on('lab')) await shot(browser, 'lab', url('laboratory-i02.html'), { height: 1300 });
  if (on('lab-condition')) await shot(browser, 'lab-condition', url('laboratory-i02.html', '', '#condition-duplicate-event'), { prepare: `${open('#condition-duplicate-event details')}; ${scrollTo('#conditions')}`, height: 1500 });
  if (on('course-block')) await shot(browser, 'course-block', url('course-enterprise-integration-security.html'), { prepare: `document.querySelector('#module-I02').open = true; ${scrollTo('#module-I02')}`, height: 1300 });
  if (on('module-phone')) await shot(browser, 'module-phone', url('module-i02.html'), { width: 390, height: 844, prepare: `document.querySelector('#I02-1').open = true; ${scrollTo('#I02-1')}` });
  if (on('lab-phone')) await shot(browser, 'lab-phone', url('laboratory-i02.html', '', '#condition-partial-success'), { width: 390, height: 844, prepare: `${open('#condition-partial-success details')}; ${scrollTo('#condition-partial-success')}` });
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
