// @ts-check
/**
 * A scene is data: its chapters of beats, each beat what is said and what the person does. A beat acts only through what the screen draws:
 * a click is the clicked part's own data-cmd, typing writes the field's own data-form, and a key sends what data/keys.json binds it to in the
 * state the screen is in, so a scene can do nothing a person could not. The world acts too: simulated seconds pass only where a beat says so
 * (`clock`), and the connection drops and comes back (`net`). `wait` is a pause on the screen and changes nothing.
 *
 * The state before any beat is the start replayed through every beat before it, a pure function: the player steps back and forward with it,
 * the review page draws its screens with it, and scripts/check.mjs holds every beat with it. Played with details closed, every click that
 * opens a line (open:…, value:…) is left out, and so is what a person does in a beat that is about a detail (`detail`: following it into
 * another destination and back); the world's time and connection still move as they do with details open.
 *
 *   { click: t } | { type: t, text, append? } | { key: "Enter" } | { hover: t } | { clock: seconds } | { net: "down" | "up" } | { wait: ms }
 *
 * What a beat does to the expressions is data too: the scene's starting SEJ sources (`sejWorld`) and each beat's `sej` edits (circuit
 * maintenance's contracts). The sources after beat k are the start with every edit up to it applied (worldAt), and what the beat did is drawn
 * by circuit maintenance's shared strip, the world before it against the world after (stripAt), under the beat's work while it plays.
 */
import { initial, step, view, threadOf, keyCmd } from './app.js';
import { applySejEdits } from '../../circuit-maintenance/js/from-sej.js';
import { stripOfWorld } from '../../circuit-maintenance/js/sej-strip.js';
import { stripHtml } from './inspect.js';

/** Every beat of a scene in order, each with its chapter. @param {any} scene */
export const beatsOf = (scene) => scene.chapters.flatMap((/** @type {any} */ ch, /** @type {number} */ ci) => ch.beats.map((/** @type {any} */ b) => ({ ...b, chapter: ci })));

/** Unescape an attribute value. @param {string} s */
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/** @param {string} s */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A target as the markup writes it. @param {string} t */
const attr = (t) => reEsc(t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));

/** Whether an action opens a line (a chip of a circuit group opens its circuit, a module of an import graph what it does, and a part of a drawn circuit the expression it holds, as their lines do). @param {any} a */
export const opens = (a) => typeof a.click === 'string' && /^(open|value|chip|mod|operation|slot|provider|model|variant|field):|^(then|given|event|capability|experience|observe|unmatched|named)$/.test(a.click);
/** Whether playing with details closed leaves an action of a beat out. @param {any} a @param {any} beat */
export const leftOut = (a, beat) => opens(a) || (!!beat.detail && a.clock == null && a.net == null && a.wait == null);

/**
 * What a target is on the screen the state draws: its command, whether it is disabled, the field it writes.
 * @param {string} html @param {string} t
 * @returns {{ cmd: any, disabled: boolean, field: string | null } | null}
 */
export function targetIn(html, t) {
  const a = new RegExp(`data-t="${attr(t)}" data-cmd="([^"]*)"([^>]*)>`).exec(html);
  if (a) return { cmd: JSON.parse(unesc(a[1])), disabled: /\sdisabled/.test(a[2]), field: null };
  const f = new RegExp(`data-t="${attr(t)}"[^>]*?data-form="([^"]*)"`).exec(html);
  if (f) return { cmd: null, disabled: false, field: unesc(f[1]) };
  const plain = new RegExp(`data-t="${attr(t)}"`).exec(html);
  return plain ? { cmd: null, disabled: false, field: null } : null;
}

/** Every target a screen offers: what a scene can act on there. @param {string} html */
export const targetsIn = (html) => [...new Set([...html.matchAll(/data-t="([^"]*)"/g)].map((m) => unesc(m[1])))];

/**
 * One action of a beat, done to a state. Returns the next state, or throws what kept it from being done.
 * @param {any} S @param {any} a @param {any} D @param {string} [html] the state's screen, when already drawn
 */
export function act(S, a, D, html) {
  if (a.clock != null) return step(S, { wait: a.clock }, D);
  if (a.net) return step(S, { net: a.net }, D);
  if (a.wait != null) return S;
  const h = html ?? view(S, D);
  if (a.hover) { if (!targetIn(h, a.hover)) throw new Error(`nothing to hover at ${a.hover}`); return S; }
  if (a.key) {
    const c = keyCmd(S, D, a.key);
    if (!c) throw new Error(`${a.key} does nothing here`);
    return step(S, c.cmd, D);
  }
  if (a.click) {
    const t = targetIn(h, a.click);
    if (!t) throw new Error(`nothing to click at ${a.click}`);
    if (t.disabled) throw new Error(`${a.click} is disabled`);
    if (!t.cmd) throw new Error(`${a.click} does nothing when clicked`);
    return step(S, t.cmd, D);
  }
  if (a.type) {
    const t = targetIn(h, a.type);
    if (!t?.field) throw new Error(`nothing to type into at ${a.type}`);
    const was = threadOf(S).draft;
    return step(S, { form: { [t.field]: a.append ? `${was}${a.text}` : a.text } }, D);
  }
  throw new Error(`no action in ${JSON.stringify(a)}`);
}

/**
 * The state before beat `upTo` (all of them: the end), played with details open as the scene says, or closed.
 * @param {any} D @param {any} scene @param {number} [upTo] @param {{ closed?: boolean }} [opts]
 */
export function replay(D, scene, upTo, opts = {}) {
  const beats = beatsOf(scene);
  let S = initial(D, scene.start);
  const end = upTo == null ? beats.length : Math.min(upTo, beats.length);
  for (let i = 0; i < end; i += 1) for (const a of beats[i].do) if (!(opts.closed && leftOut(a, beats[i]))) S = act(S, a, D);
  return S;
}

/** The SEJ sources after beat k (−1: the scene's start). @param {any} scene @param {number} k */
export const worldAt = (scene, k) => beatsOf(scene).slice(0, k + 1).reduce((w, /** @type {any} */ b) => applySejEdits(w, b.sej ?? []), scene.sejWorld ?? {});

/** What beat k did to the expressions, drawn by the shared strip, or nothing when it changed none. @param {any} D @param {any} scene @param {number} k */
export const stripAt = (D, scene, k) => (beatsOf(scene)[k]?.sej?.length ? stripHtml(D, stripOfWorld(worldAt(scene, k - 1), worldAt(scene, k), { D: D.cm })) : '');
