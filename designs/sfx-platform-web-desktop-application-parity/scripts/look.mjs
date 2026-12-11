// @ts-check
/**
 * A look at the agent's dock in the one shell, as a person sees it: this design's server (on a free port, closed when the look ends), Chrome (the
 * repository's own pipe driver, headless, closed when the look ends) and screenshots written to the folder named (throwaway images, never the
 * design's). The bar's Agent is pressed with the browser's own mouse; then each of the dock's steps is opened by its address. Prints each file and
 * anything the page threw. A walk, not a check: the owner's eye judges it. Exit 1 when a page threw.
 *
 *   node designs/sfx-platform-web-desktop-application-parity/scripts/look.mjs <out-dir> [--client both|web|desktop|phone] [--page explorer] [--width 1680] [--height 1000]
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { start } from '../../workspace-layer/scripts/serve.mjs';
import { DESIGN } from './serve.mjs';

const ROOT = path.resolve(DESIGN, '../..');
const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);
const args = process.argv.slice(2);
const option = (/** @type {string} */ flag, /** @type {string} */ fallback) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : fallback; };
const client = option('--client', 'both'), pageKey = option('--page', 'explorer'), width = Number(option('--width', '1680')), height = Number(option('--height', '1000'));
const out = path.resolve(args[0] ?? '');
if (!args[0]) { console.log('usage: look.mjs <out-dir> [--client both] [--page explorer]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const steps = Object.keys(JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/surface/surface.json'), 'utf8')).dock.states).filter((s) => s !== 'closed');

const server = await start(0, DESIGN), browser = await launch();
let threw = false;
try {
  const page = await browser.page({ width, height });
  const at = (/** @type {string} */ dock) => `${server.url}workspaces/shell?client=${client}&page=${pageKey}&dock=${dock}`;
  const shot = async (/** @type {string} */ name) => { const f = path.join(out, `dock-${client}-${name}.png`); await page.screenshot(f); console.log(f); };
  await page.goto(at('closed'));
  await page.until(`!!document.querySelector('.pp-agent')`, 30000);
  await shot('closed');
  // The bar's Agent, pressed as a person presses it.
  const box = await page.evaluate(`(() => { const r = document.querySelector('.pp-agent').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  await page.mouse('mouseMoved', box[0], box[1]); await page.mouse('mousePressed', box[0], box[1]); await page.mouse('mouseReleased', box[0], box[1]);
  await page.until(`!!document.querySelector('.pp-dock')`, 30000);
  await shot('agent-pressed');
  for (const s of steps) { await page.goto(at(s)); await page.until(`!!document.querySelector('.pp-dock')`, 30000); await page.sleep(300); await shot(s); }
  if (page.errors.length) { threw = true; console.log(`threw: ${page.errors.join(' | ')}`); }
  await page.close();
} finally {
  await browser.close();
  await server.close();
}
process.exit(threw ? 1 : 0);
