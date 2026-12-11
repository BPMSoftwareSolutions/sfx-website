// @ts-check
/**
 * A scene is data: its chapters of beats, each beat what is said and what the person does. A beat acts only through what the screen draws:
 * a click is the clicked part's own data-cmd, a choice is the list's own data-cmd-select, a key is the command data/commands.json binds to it
 * in the open document, and typing writes the field's own data-form, so a scene can do nothing a person could not. Time passes in the
 * simulated world only when a beat says so (`clock`, in seconds); `wait` is a pause on the screen and changes nothing.
 *
 * The state before any beat is the start replayed through every beat before it, a pure function: the player steps back and forward with it,
 * the review page draws its screens with it, and scripts/check.mjs holds every beat with it.
 *
 *   { click: t } | { type: t, text, append?, paste? } | { select: t, text } | { choose: t, value } | { key: "F5" } | { hover: t } | { clock: seconds } | { wait: ms }
 *
 * paste puts the text in at once, as a person pasting does; select marks text the field already holds, as a person's drag does, so a key that
 * runs the selection runs only it.
 */
import { initial, step, view, activeOf, selectCmd } from './app.js';
import { applySejEdits } from '../../circuit-maintenance/js/from-sej.js';
import { stripOfWorld, stripHtmlOf } from '../../circuit-maintenance/js/sej-strip.js';
import { esc } from './ui.js';
import { paintOf } from '../../coding-agent/js/syntax.js';

/** Every beat of a scene in order, each with its chapter. @param {any} scene */
export const beatsOf = (scene) => scene.chapters.flatMap((/** @type {any} */ ch, /** @type {number} */ ci) => ch.beats.map((/** @type {any} */ b) => ({ ...b, chapter: ci })));

/** Unescape an attribute value. @param {string} s */
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/** @param {string} s */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A target as the markup writes it. @param {string} t */
const attr = (t) => reEsc(t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));

/**
 * What a target is on the screen the state draws: its command, whether it is disabled, the field it writes, the list it chooses from.
 * @param {string} html @param {string} t
 * @returns {{ cmd: any, disabled: boolean, field: string | null, list: string | null, options: string[] } | null}
 */
export function targetIn(html, t) {
  const a = new RegExp(`data-t="${attr(t)}" data-cmd="([^"]*)"([^>]*)>`).exec(html);
  if (a) return { cmd: JSON.parse(unesc(a[1])), disabled: /\sdisabled/.test(a[2]), field: null, list: null, options: [] };
  const f = new RegExp(`data-t="${attr(t)}"[^>]*?data-form="([^"]*)"|data-form="([^"]*)"[^>]*?data-t="${attr(t)}"`).exec(html);
  if (f) return { cmd: null, disabled: false, field: unesc(f[1] ?? f[2]), list: null, options: [] };
  const s = new RegExp(`<select data-t="${attr(t)}" data-cmd-select="([^"]*)"[^>]*>([\\s\\S]*?)</select>`).exec(html);
  if (s) return { cmd: null, disabled: false, field: null, list: s[1], options: [...s[2].matchAll(/<option value="([^"]*)"/g)].map((m) => unesc(m[1])) };
  const plain = new RegExp(`data-t="${attr(t)}"`).exec(html);
  return plain ? { cmd: null, disabled: false, field: null, list: null, options: [] } : null;
}

/** Every target a screen offers: what a scene can act on there. @param {string} html */
export const targetsIn = (html) => [...new Set([...html.matchAll(/data-t="([^"]*)"/g)].map((m) => unesc(m[1])))];

/** The command a key sends in the open document, as data/commands.json binds it. @param {any} S @param {any} D @param {string} k */
export function keyCmd(S, D, k) {
  const kind = activeOf(S)?.kind ?? '';
  const c = D.commands.commands.find((/** @type {any} */ x) => (x.keys ?? [x.key]).includes(k) && (x.in.includes('*') || x.in.includes(kind)));
  return c ?? null;
}

/**
 * One action of a beat, done to a state. Returns the next state, or throws what kept it from being done.
 * @param {any} S @param {any} a @param {any} D @param {string} [html] the state's screen, when already drawn
 */
export function act(S, a, D, html) {
  if (a.clock != null) return step(S, { wait: a.clock }, D);
  if (a.wait != null) return S;
  const h = html ?? view(S, D);
  if (a.hover) { if (!targetIn(h, a.hover)) throw new Error(`nothing to hover at ${a.hover}`); return S; }
  if (a.key) {
    const c = keyCmd(S, D, a.key);
    if (!c) throw new Error(`${a.key} does nothing in a ${activeOf(S)?.kind ?? 'blank'} document`);
    return step(S, c.cmd, D);
  }
  if (a.click) {
    const t = targetIn(h, a.click);
    if (!t) throw new Error(`nothing to click at ${a.click}`);
    if (t.disabled) throw new Error(`${a.click} is disabled`);
    if (!t.cmd) throw new Error(`${a.click} does nothing when clicked`);
    if (t.cmd.theme || t.cmd.cam) return S;
    return step(S, t.cmd, D);
  }
  if (a.choose) {
    const t = targetIn(h, a.choose);
    if (!t?.list) throw new Error(`nothing to choose from at ${a.choose}`);
    if (!t.options.includes(String(a.value))) throw new Error(`${a.choose} offers no ${a.value} (it offers ${t.options.join(', ')})`);
    return step(S, selectCmd(t.list, String(a.value)), D);
  }
  if (a.select) {
    const t = targetIn(h, a.select);
    if (!t?.field) throw new Error(`nothing to select in at ${a.select}`);
    if (!String(S.form[t.field] ?? '').includes(a.text)) throw new Error(`${a.select} doesn't hold ${JSON.stringify(a.text.slice(0, 40))}`);
    return step(S, { selectText: a.text }, D);
  }
  if (a.type) {
    const t = targetIn(h, a.type);
    if (!t?.field) throw new Error(`nothing to type into at ${a.type}`);
    const was = String(S.form[t.field] ?? '');
    return step(S, { form: { [t.field]: a.append ? `${was}${a.text}` : a.text } }, D);
  }
  throw new Error(`no action in ${JSON.stringify(a)}`);
}

/** The state before beat `upTo` (all of them: the end). @param {any} D @param {any} scene @param {number} [upTo] */
export function replay(D, scene, upTo) {
  const beats = beatsOf(scene);
  let S = initial(D, scene.start);
  const end = upTo == null ? beats.length : Math.min(upTo, beats.length);
  for (let i = 0; i < end; i += 1) for (const a of beats[i].do) S = act(S, a, D);
  return S;
}

/** The SEJ sources after beat k (−1: the scene's start): its `sejWorld` with every beat's `sej` edits up to it applied. @param {any} scene @param {number} k */
export const worldAt = (scene, k) => beatsOf(scene).slice(0, k + 1).reduce((w, /** @type {any} */ b) => applySejEdits(w, b.sej ?? []), scene.sejWorld ?? {});

/** What beat k did to the SEJ, drawn by circuit maintenance's shared strip, or nothing when it changed none. @param {any} D @param {any} scene @param {number} k */
export function stripAt(D, scene, k) {
  if (!beatsOf(scene)[k]?.sej?.length) return '';
  const W = D.cm.strip, items = stripOfWorld(worldAt(scene, k - 1), worldAt(scene, k), { D: D.cm });
  return `<section class="sej-strip" data-t="strip" aria-label="${esc(W.title)}"><h2>${esc(W.title)}</h2>${items.map((/** @type {any} */ it) => stripHtmlOf(it, { D: D.cm, W, paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D, l, t) })).join('')}</section>`;
}
