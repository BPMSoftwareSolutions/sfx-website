// @ts-check
/**
 * A look at a scene of the scene layer as a person sees it: its page, built when asked for by a server of the look's own on a free port of this machine
 * (scripts/serve.mjs, closed when the look ends), opened in Chrome (WebGL on the CPU) at each moment asked for, paused there, and a screenshot of each
 * written to the folder named (throwaway images, never the design's), with what the page shows then (the clock, the chapter, the caption, the readout,
 * the labels and the card) printed beside it. A walk, not a check: it shows the page drawing, and the owner's eye judges it. Exit 1 when the page throws.
 *
 *   node designs/scene-layer/scripts/look.mjs <scene-id> <out-dir> [seconds ...] [--pick <thing>] [--choose <choice>:<option>,...]
 *                                              [--play <ms>] [--width <px>] [--height <px>]
 *
 *   seconds    the moments of play to look at (default 0); each opens the scene's page at ?t=<seconds>
 *   --pick     picks a labeled thing by its label first: its card shows and it plays the action a pick plays
 *   --choose   opens on the path those choices take
 *   --play     plays from the moment for that long before the screenshot (a choice that stops shows its panel)
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './layer.mjs';
import { start } from './serve.mjs';

const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);
const args = process.argv.slice(2);
const option = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const pick = option('--pick'), choose = option('--choose'), play = Number(option('--play') ?? 0);
const width = Number(option('--width') ?? 1440), height = Number(option('--height') ?? 900);
const [id, outArg, ...times] = args;
if (!id || !outArg) { console.error('Usage: look.mjs <scene-id> <out-dir> [seconds ...] [--pick <thing>] [--choose <choice>:<option>,...] [--play <ms>] [--width <px>] [--height <px>]'); process.exit(2); }
const out = path.resolve(outArg);
fs.mkdirSync(out, { recursive: true });
const STATE = `JSON.stringify((() => {
  const $ = (s) => document.querySelector(s), text = (s) => ($(s) && !$(s).hidden ? $(s).textContent.trim() : null);
  const part = document.querySelector('[data-sl-card]:not([hidden]) [data-sl-part]:not([hidden])');
  const choice = document.querySelector('[data-sl-choice]:not([hidden])');
  return { clock: text('[data-sl-clock]'), chapter: text('[data-sl-chapter]'), caption: text('[data-sl-caption]'),
    readout: Array.from(document.querySelectorAll('[data-sl-series]')).map((r) => r.querySelector('.sl-row-label').textContent + ' ' + r.querySelector('[data-sl-value]').textContent).join(' | ') || null,
    labels: Array.from(document.querySelectorAll('[data-sl-label]')).filter((e) => !e.hidden).map((e) => e.textContent),
    card: part ? Array.from(part.querySelectorAll('h2, dt, dd')).map((e) => e.textContent.trim()).join(' | ') : null,
    choice: choice ? choice.querySelector('legend').textContent : null,
    failed: document.querySelector('[data-sl-figure]').hasAttribute('data-sl-failed') };
})())`;

const server = await start(0);
const browser = await launch({ webgl: true });
let failed = false;
try {
  const tab = await browser.page({ width, height });
  for (const t of times.length ? times : ['0']) {
    await tab.goto(`${server.url}scenes/${encodeURIComponent(id)}?t=${encodeURIComponent(t)}${choose ? `&choose=${encodeURIComponent(choose)}` : ''}`);
    await tab.until(`!!document.querySelector('[data-sl-figure][data-sl-ready], [data-sl-figure][data-sl-failed]')`, 20000);
    await tab.sleep(900);
    if (pick) {
      const said = await tab.evaluate(`(() => { const b = document.querySelector('[data-sl-label="${pick}"]'); if (!b) return 'no label ${pick}'; b.click(); return 'ok'; })()`);
      if (said !== 'ok') { console.log(said); failed = true; }
      await tab.sleep(700);
    }
    if (play) { await tab.evaluate(`document.querySelector('[data-sl-time="play"]').click()`); await tab.sleep(play); }
    const file = path.join(out, `${id}-t${t}${pick ? `-${pick}` : ''}${choose ? `-${choose.replace(/[^a-z0-9-]+/gi, '_')}` : ''}${play ? `-play${play}` : ''}-${width}.png`);
    await tab.screenshot(file);
    console.log(`${file}\n  ${await tab.evaluate(STATE)}`);
  }
  if (tab.errors.length) { failed = true; console.log(`ERRORS: ${tab.errors.join(' | ')}`); } else console.log('no script errors');
  await tab.close();
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
