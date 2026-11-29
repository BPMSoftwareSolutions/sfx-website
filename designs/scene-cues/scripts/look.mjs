// @ts-check
/**
 * A look at a page of the scene cues design as a person sees it: the page, built when asked for by a server of the look's own on a free port of this
 * machine (scripts/serve.mjs, closed when the look ends), opened in Chrome (WebGL on the CPU), a screenshot written to the folder named (throwaway
 * images, never the design's), and what the page plays printed beside it: page errors, the scene's clock, the cue layer's moment (SFXCues.latest:
 * how many firings are heard or shown, how many held by the mix's limit), the sheet's firings, and every clip the page's audio started (a probe run
 * before the page's own scripts; the page knows nothing of it). Presses and hovers are the browser's own mouse at the element's middle, never events
 * fired at an element. A walk, not a check: the owner's eye judges the picture. Exit 1 when the page throws.
 *
 *   node designs/scene-cues/scripts/look.mjs <path> <out-dir> [--t <seconds>] [--play <ms>] [--click <css>] [--hover <css>] [--then <ms>]
 *                                            [--name <file>] [--width <px>] [--height <px>]
 *
 *   path      a page of the design, from its base: '' (the review), scenes/<scene id>[?query], effects
 *   --t       opens the page at that moment of the scene (?t=), paused there
 *   --play    presses Play with the mouse (which also lets audio start) and plays that long before the screenshot
 *   --click   presses the mouse on that element's middle after any play, then waits --then ms (default 1200) and looks again
 *   --hover   moves the mouse over that element's middle before the screenshot (a popup shows)
 *   --name    the screenshot's file name in the folder (default: the page's path, made a file name)
 *
 * On this Mac: CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" and Node on PATH from /Applications/ChatGPT.app/Contents/Resources.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './design.mjs';
import { start } from './serve.mjs';

const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);
const args = process.argv.slice(2);
const option = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const at = option('--t'), play = Number(option('--play') ?? 0), click = option('--click'), hover = option('--hover'), then = Number(option('--then') ?? 1200);
const width = Number(option('--width') ?? 1440), height = Number(option('--height') ?? 1000), named = option('--name');
const [where, outArg] = args;
if (where === undefined || !outArg) { console.error('Usage: look.mjs <path> <out-dir> [--t <seconds>] [--play <ms>] [--click <css>] [--hover <css>] [--then <ms>] [--name <file>] [--width <px>] [--height <px>]'); process.exit(2); }
const out = path.resolve(outArg);
fs.mkdirSync(out, { recursive: true });
const fileName = named ?? `${(where || 'review').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'review'}${at !== undefined ? `-t${at}` : ''}${play ? `-play${play}` : ''}.png`;

/* Every clip the page's audio starts, noted as it starts: its length, the offset it starts at, and the gain and pan it is sent through. */
const HEARD = `(() => {
  const started = [];
  window.__scHeard = () => started;
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (when, offset) {
    started.push({ seconds: this.buffer ? Math.round(this.buffer.duration * 1000) / 1000 : null, offset: Math.round((offset || 0) * 1000) / 1000, rate: Math.round(this.playbackRate.value * 1000) / 1000, loop: this.loop });
    return start.apply(this, arguments);
  };
})();`;
const STATE = `JSON.stringify((() => {
  const $ = (s) => document.querySelector(s), text = (s) => ($(s) && !$(s).hidden ? $(s).textContent.trim() : null);
  const C = window.SFXCues, L = C && C.latest;
  const heard = window.__scHeard ? window.__scHeard() : [];
  return {
    title: document.title,
    clock: text('[data-sl-clock]'), chapter: text('[data-sl-chapter]'), caption: text('[data-sl-caption]'),
    cueLayer: L ? { now: Math.round(L.now * 100) / 100, live: L.live.length, held: L.held.length, liveKeys: L.live.slice(0, 8) } : null,
    sheet: { firings: document.querySelectorAll('[data-sc-fire]').length, lanes: document.querySelectorAll('[data-sc-lane]').length, cues: document.querySelectorAll('[data-sc-cue]').length },
    audioStarted: heard.length, lastStarted: heard.slice(-5),
    canvasBytes: (() => { try { return $('canvas[data-sl-canvas]').toDataURL('image/png').length; } catch (e) { return -1; } })(),
    failed: !!$('[data-sl-figure][data-sl-failed]'),
  };
})())`;
/** The middle of an element in the viewport, scrolled into view first; null when there is none. @param {string} css */
const middle = (css) => `(() => { const e = document.querySelector(${JSON.stringify(css)}); if (!e) return null; e.scrollIntoView({ block: 'center', inline: 'center' }); const r = e.getBoundingClientRect(); return JSON.stringify({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); })()`;

const server = await start(0);
const browser = await launch({ webgl: true, args: ['--autoplay-policy=no-user-gesture-required'] });
let failed = false;
try {
  const tab = await browser.page({ width, height });
  await tab.onNew(HEARD);
  const query = at !== undefined ? `${where.includes('?') ? '&' : '?'}t=${encodeURIComponent(at)}` : '';
  await tab.goto(`${server.url}${where}${query}`);
  await tab.until(`!document.querySelector('[data-sl-figure]') || !!document.querySelector('[data-sl-figure][data-sl-ready], [data-sl-figure][data-sl-failed]')`, 30000);
  await tab.sleep(900);
  /** Presses the mouse on an element's middle, as a person does. @param {string} css */
  const press = async (css) => {
    const m = await tab.evaluate(middle(css));
    if (!m) { console.log(`no ${css} on the page`); failed = true; return false; }
    const { x, y } = JSON.parse(m);
    await tab.mouse('mouseMoved', x, y); await tab.mouse('mousePressed', x, y); await tab.mouse('mouseReleased', x, y);
    return true;
  };
  if (play && await press('[data-sl-time="play"]')) await tab.sleep(play);
  const shot = path.join(out, fileName);
  if (hover) {
    const m = await tab.evaluate(middle(hover));
    if (m) { const { x, y } = JSON.parse(m); await tab.mouse('mouseMoved', x, y); await tab.sleep(400); } else { console.log(`no ${hover} on the page`); failed = true; }
  }
  await tab.screenshot(shot);
  console.log(`${shot}\n${await tab.evaluate(STATE)}`);
  if (click && await press(click)) {
    await tab.sleep(then);
    const after = shot.replace(/\.png$/, '-after-click.png');
    await tab.screenshot(after);
    console.log(`${after}\n${await tab.evaluate(STATE)}`);
  }
  if (tab.errors.length) { console.log(`page errors:\n  ${tab.errors.join('\n  ')}`); failed = true; }
  await tab.close();
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
