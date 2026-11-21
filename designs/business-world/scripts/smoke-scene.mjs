// Plays designs/business-world/scene.html's scripts through the whole episode in Node, with no browser: a stub page and a stub 2D canvas, so
// the shared engine draws with its software painter. It fails on any error the engine, the stage (scripts/stage.js), the story
// (scripts/story.js) or the scene (scripts/scene.js) throws, and on a moment the episode must show and does not (the fork's two dots, a walk,
// a caption). Every stage page draws this same scene from the same story, so this one run is the check for all of them: never a run per page
// (docs/testing.md rule 9).
//
//   node designs/business-world/scripts/smoke-scene.mjs
//
// A smoke run, not a look: it proves the code runs on the data, never how the scene looks (the owner's eye does that).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { DESIGN, ROOT, loadWorld } from './world.mjs';

const W0 = loadWorld();
const html = readFileSync(join(DESIGN, W0.episode === W0.episodes[0] ? 'scene.html' : `scene-${W0.episode.id}.html`), 'utf8');
const listeners = (el) => (el.on ??= new Map());
function element(tag, attrs) {
  const el = {
    tagName: tag.toUpperCase(), attrs: new Map(Object.entries(attrs)), hidden: 'hidden' in attrs, textContent: '', title: '', isConnected: true,
    offsetWidth: 90, offsetHeight: 22, width: 300, height: 150,
    style: { props: new Map(), setProperty(k, v) { this.props.set(k, v); }, removeProperty(k) { this.props.delete(k); } },
    classList: { set: new Set(), add(c) { this.set.add(c); }, remove(c) { this.set.delete(c); }, contains(c) { return this.set.has(c); }, toggle(c, on) { const want = on === undefined ? !this.set.has(c) : on; if (want) this.set.add(c); else this.set.delete(c); return want; } },
    getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }, setAttribute(k, v) { this.attrs.set(k, String(v)); }, hasAttribute(k) { return this.attrs.has(k); },
    addEventListener(type, fn) { const m = listeners(this); m.set(type, [...(m.get(type) ?? []), fn]); },
    dispatch(type, event = {}) { for (const fn of listeners(this).get(type) ?? []) fn({ target: this, preventDefault() {}, ...event }); },
    click() { this.dispatch('click'); },
    closest() { return null; }, setPointerCapture() {}, releasePointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720, right: 1280, bottom: 720 }),
    getContext(kind) { if (kind !== '2d') return null; return new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ width: 40 })), set: (o, k, v) => { o[k] = v; return true; } }); },
  };
  return el;
}
// Every element the scripts look up carries a data-bw-* attribute: take them from the page itself.
const els = [...html.matchAll(/<(\w+)\s([^>]*data-bw-[^>]*)>/g)].map((m) => element(m[1], Object.fromEntries([...m[2].matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map((a) => [a[1], a[2] ?? '']))));
const matches = (el, sel) => {
  const m = /^(\w+)?\[([\w-]+)(?:="([^"]*)")?\]$/.exec(sel.trim());
  return m && (!m[1] || el.tagName === m[1].toUpperCase()) && el.attrs.has(m[2]) && (m[3] === undefined || el.attrs.get(m[2]) === m[3]);
};
const all = (sel) => els.filter((el) => sel.split(',').some((s) => matches(el, s)));
const document = { documentElement: element('html', {}), querySelector: (s) => all(s)[0] ?? null, querySelectorAll: (s) => all(s), addEventListener(type, fn) { (this.on ??= []).push([type, fn]); } };
// The page's custom properties, as the app's stylesheet declares them from the design tokens.
const tokens = new Map(JSON.parse(readFileSync(join(ROOT, 'designs/tokens.json'), 'utf8')).tokens.map((t) => [`--${t.name}`, t.value]));

let now = 0, frames = [];
const heard = new Set();
const window = {
  document, devicePixelRatio: 1, performance: { now: () => now }, location: { search: '' },
  getComputedStyle: () => ({ getPropertyValue: (k) => tokens.get(k) ?? '' }),
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  // The voice's clips: each one made and played is counted, so a line that is never heard fails the run.
  Audio: class { constructor(src) { this.src = src; this.paused = true; this.ended = false; this.volume = 1; this.currentTime = 0; } addEventListener() {} play() { this.paused = false; heard.add(this.src); return Promise.resolve(); } pause() { this.paused = true; } },
  requestAnimationFrame: (fn) => { frames.push(fn); return frames.length; }, cancelAnimationFrame: () => {},
};
window.window = window;
const context = vm.createContext(window);
const load = (rel) => vm.runInContext(readFileSync(join(ROOT, rel), 'utf8'), context, { filename: rel });

const errors = [];
try {
  load('public/js/spatial-engine.js');
  load('designs/business-world/scripts/stage.js');
  vm.runInContext('{ const Stage = window.SFXEpisodeStage; window.SFXEpisodeStage = class extends Stage { constructor(...a) { super(...a); window.stageSeen = this; } }; window.SFXEpisodeStage.solo = Stage.solo; }', context);
  load('designs/business-world/screens/world-data-episode.js');
  load('designs/business-world/scripts/story.js');
  load('designs/business-world/scripts/voice.js');
  load('designs/business-world/scripts/scene.js');
} catch (err) { errors.push(err.stack); }

const stage = window.stageSeen, W = window.SFXBusinessWorld;
const run = (ms) => { now += ms; const due = frames; frames = []; for (const fn of due) { try { fn(now); } catch (err) { errors.push(err.stack); } } };
const seen = { forkDots: 0, walking: new Set(), captions: new Set(), labelsPlaced: 0 };
if (!errors.length) {
  run(16);
  document.querySelector('[data-bw-step="play"]').click();
  const caption = document.querySelector('[data-bw-caption]');
  for (let f = 0; f < 4000 && !errors.length; f++) {
    run(100);
    seen.forkDots = Math.max(seen.forkDots, stage.s.dots.length);
    for (const [id, c] of Object.entries(stage.s.cast)) if (c.action === W.stage.walk.action) seen.walking.add(id);
    if (!caption.hidden && caption.textContent) seen.captions.add(caption.textContent);
    if (els.some((el) => el.style.props.has('--sp-x'))) seen.labelsPlaced += 1;
    if (document.querySelector('[data-bw-step="play"]').getAttribute('aria-pressed') === 'false' && f > 10) break;
  }
  for (const id of ['top', 'tilted', 'zoom-in', 'zoom-out', 'fit', 'expand']) { document.querySelector(`[data-bw-tool="${id}"]`).click(); run(16); }
  for (const id of ['previous', 'next', 'restart']) { document.querySelector(`[data-bw-step="${id}"]`).click(); run(16); }
}
const lines = W ? W.episode.beats.reduce((n, b) => n + b.lines.length, 0) : 0;
const problems = [
  ...errors,
  ...(stage ? [] : ['the stage was never made']),
  ...(seen.forkDots >= 2 ? [] : ['no moment showed two dots at once: the acknowledgment fork never played']),
  ...(seen.walking.size ? [] : ['no cast member ever walked']),
  ...(seen.captions.size === lines ? [] : [`${seen.captions.size} of ${lines} lines were captioned`]),
  ...(seen.labelsPlaced ? [] : ['no label was ever placed over the canvas']),
  ...(heard.size === lines ? [] : [`${heard.size} of ${lines} lines were heard`]),
];
console.log(problems.length ? `FAIL\n${problems.join('\n')}` : `ok: the episode played through on the software painter (${stage.soft ? 'software' : 'webgl'}), ${seen.captions.size} lines captioned and ${heard.size} heard, at most ${seen.forkDots} dots at once, ${[...seen.walking].join(' and ')} walked`);
process.exitCode = problems.length ? 1 : 0;
