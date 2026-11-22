// @ts-check
/**
 * A look at a scene of the scene layer as a person sees it: its page, built when asked for by a server of the look's own on a free port of this machine
 * (scripts/serve.mjs, closed when the look ends), opened in Chrome (WebGL on the CPU), and a screenshot written to the folder named (throwaway images,
 * never the design's) with what the page shows then printed beside it: the clock, the chapter, the caption, the readout, the labels, the card, a choice
 * put, any label whose place is not a number, how much the canvas holds (a blank canvas holds almost nothing), and what it plays: the clip of the line
 * being heard, how far in, whether it plays and at what rate (Chrome plays sound without a touch here, and the look notes every audio element the page
 * makes). A walk, not a check: it shows the page drawing, and the owner's eye judges it. Exit 1 when the page throws.
 *
 *   node designs/scene-layer/scripts/look.mjs <scene-id> <out-dir> [seconds ... | --live] [--pick <thing>] [--choose <choice>:<option>,...]
 *                                              [--play <ms>] [--press <control>,... [--every <ms>]] [--width <px>] [--height <px>]
 *
 *   seconds    the moments of play to look at (default 0); each opens the scene's page at ?t=<seconds>, paused there
 *   --live     opens the page as a person does, playing when the scene says so, instead of at a moment
 *   --pick     picks a labeled thing by its label first: its card shows and it plays the action a pick plays
 *   --choose   opens on the path those choices take
 *   --play     plays from the moment for that long before the screenshot (a choice that stops shows its panel)
 *   --press    presses the page's controls in turn, by the ids data/layer.json gives them (next, previous, play, restart, top, fit ...), with a
 *              screenshot after each, --every milliseconds apart (default 1500)
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './layer.mjs';
import { start } from './serve.mjs';

const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);
const args = process.argv.slice(2);
const option = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const flag = (/** @type {string} */ f) => { const i = args.indexOf(f); if (i < 0) return false; args.splice(i, 1); return true; };
const pick = option('--pick'), choose = option('--choose'), play = Number(option('--play') ?? 0), press = (option('--press') ?? '').split(',').filter(Boolean);
const every = Number(option('--every') ?? 1500), live = flag('--live');
const width = Number(option('--width') ?? 1440), height = Number(option('--height') ?? 900);
const [id, outArg, ...times] = args;
if (!id || !outArg) { console.error('Usage: look.mjs <scene-id> <out-dir> [seconds ... | --live] [--pick <thing>] [--choose <choice>:<option>,...] [--play <ms>] [--press <control>,... [--every <ms>]] [--width <px>] [--height <px>]'); process.exit(2); }
const out = path.resolve(outArg);
fs.mkdirSync(out, { recursive: true });
const STATE = `JSON.stringify((() => {
  const $ = (s) => document.querySelector(s), text = (s) => ($(s) && !$(s).hidden ? $(s).textContent.trim() : null);
  const part = document.querySelector('[data-sl-card]:not([hidden]) [data-sl-part]:not([hidden])');
  const choice = document.querySelector('[data-sl-choice]:not([hidden])');
  const labels = Array.from(document.querySelectorAll('[data-sl-label]')).filter((e) => !e.hidden);
  return { clock: text('[data-sl-clock]'), chapter: text('[data-sl-chapter]'), caption: text('[data-sl-caption]'),
    readout: Array.from(document.querySelectorAll('[data-sl-series]')).map((r) => r.querySelector('.sl-row-label').textContent + ' ' + r.querySelector('[data-sl-value]').textContent).join(' | ') || null,
    labels: labels.map((e) => e.textContent),
    notANumber: labels.filter((e) => /NaN|Infinity/.test(e.style.getPropertyValue('--sl-x') + e.style.getPropertyValue('--sl-y'))).map((e) => e.textContent),
    canvasBytes: (() => { try { return document.querySelector('canvas[data-sl-canvas]').toDataURL('image/png').length; } catch (err) { return -1; } })(),
    card: part ? Array.from(part.querySelectorAll('h2, dt, dd')).map((e) => e.textContent.trim()).join(' | ') : null,
    choice: choice ? choice.querySelector('legend').textContent : null,
    voice: window.__slHeard ? window.__slHeard() : null,
    failed: document.querySelector('[data-sl-figure]').hasAttribute('data-sl-failed') };
})())`;
/* What the page plays: every audio element its scripts make is noted as it is made, and the latest is read back (its clip, how far in, whether it
 * plays, at what rate), with how many times any clip was sought (one for a line joined partway; more would be a voice pulled back into step). A probe
 * of the look's, run before the page's own scripts; the page knows nothing of it. */
const HEARD = `(() => {
  const Made = window.Audio, made = [];
  window.Audio = function (src) { const a = new Made(src); a.__seeks = 0; a.addEventListener('seeking', () => { a.__seeks += 1; }); made.push(a); return a; };
  window.Audio.prototype = Made.prototype;
  window.__slHeard = () => { const a = made[made.length - 1]; return a ? { clip: a.src.split('/').pop(), at: Math.round(a.currentTime * 100) / 100, playing: !a.paused && !a.ended, rate: a.playbackRate, made: made.length, seeks: made.reduce((n, x) => n + x.__seeks, 0) } : { made: 0 }; };
})();`;
const PRESS = (/** @type {string} */ control) => `(() => { const b = document.querySelector('[data-sl-time="${control}"], [data-sl-tool="${control}"]'); if (!b) return 'no control ${control}'; b.click(); return 'ok'; })()`;

const server = await start(0);
const browser = await launch({ webgl: true, args: ['--autoplay-policy=no-user-gesture-required'] });
let failed = false;
try {
  const tab = await browser.page({ width, height });
  await tab.onNew(HEARD);
  for (const t of live ? ['live'] : times.length ? times : ['0']) {
    const query = [live ? '' : `t=${encodeURIComponent(t)}`, choose ? `choose=${encodeURIComponent(choose)}` : ''].filter(Boolean).join('&');
    await tab.goto(`${server.url}scenes/${encodeURIComponent(id)}${query ? `?${query}` : ''}`);
    await tab.until(`!!document.querySelector('[data-sl-figure][data-sl-ready], [data-sl-figure][data-sl-failed]')`, 20000);
    await tab.sleep(900);
    if (pick) {
      const said = await tab.evaluate(`(() => { const b = document.querySelector('[data-sl-label="${pick}"]'); if (!b) return 'no label ${pick}'; b.click(); return 'ok'; })()`);
      if (said !== 'ok') { console.log(said); failed = true; }
      await tab.sleep(700);
    }
    if (play) { await tab.evaluate(PRESS('play')); await tab.sleep(play); }
    const base = `${id}-t${t}${pick ? `-${pick}` : ''}${choose ? `-${choose.replace(/[^a-z0-9-]+/gi, '_')}` : ''}${play ? `-play${play}` : ''}`;
    const shoot = async (/** @type {string} */ name) => { const file = path.join(out, `${name}-${width}.png`); await tab.screenshot(file); console.log(`${file}\n  ${await tab.evaluate(STATE)}`); };
    await shoot(base);
    for (const [k, control] of press.entries()) {
      const said = await tab.evaluate(PRESS(control));
      if (said !== 'ok') { console.log(said); failed = true; }
      await tab.sleep(every);
      await shoot(`${base}-${k + 1}-${control}`);
    }
  }
  if (tab.errors.length) { failed = true; console.log(`ERRORS: ${tab.errors.join(' | ')}`); } else console.log('no script errors');
  await tab.close();
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
