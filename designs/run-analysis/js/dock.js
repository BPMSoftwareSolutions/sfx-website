// @ts-check
/**
 * The repair agent's dock, on every view: circuit maintenance's shared dock (js/dock.js), given this design's world and state. The world is
 * every circuit this design draws with a kept spec, as its SEJ source (worldOfCircuits, specs read where circuit maintenance keeps them), with
 * every repair the person approved applied; the same world is what a fork's fixture run holds its providers' requests to (views/newrun.js).
 *
 *   repairWorldOf(S, D)   the world, with the approved repairs' edits applied
 *   dockOf(S, D)          the panel, or '' when it is closed
 *   repairStep(S, D, c)   what the person or the agent does with a repair: { open | start | approve | approveRule | auto | pilot | pause | inspect | visit | estate }
 */
import * as dock from '../../circuit-maintenance/js/dock.js';
import { applySejEdits } from '../../circuit-maintenance/js/from-sej.js';
import { repairPlanOf } from '../../circuit-maintenance/js/repair.js';
import { stripOfSources, stripHtmlOf } from '../../circuit-maintenance/js/sej-strip.js';
import { paintOf } from '../../coding-agent/js/syntax.js';
import { esc, icon, btn } from './ui.js';
import { activeOf, worldOf } from './app.js';
import GL from '../data/glyphs.json' with { type: 'json' };

const bases = new WeakMap(), worlds = new WeakMap(), plans = new WeakMap();
/** Every circuit the design draws that has a kept spec, as its SEJ source with its spec, read whole. @param {any} D */
const baseOf = (D) => { if (!bases.has(D)) bases.set(D, Object.fromEntries(Object.entries(dock.worldOfCircuits(Object.fromEntries(Object.keys(D.features).filter((k) => D.circuits[k]).map((k) => [k, D.circuits[k]])), { features: D.features, D: D.cm })))); return bases.get(D); };
const NONE = /** @type {any[]} */ ([]);
/** @param {any} S @param {any} D */
export const repairWorldOf = (S, D) => { const ed = S.repair?.applied ?? NONE; if (!ed.length) return baseOf(D); if (!worlds.has(ed)) worlds.set(ed, applySejEdits(baseOf(D), ed)); return worlds.get(ed); };
/** @param {any} S @param {any} D */
const recipesOf = (S, D) => D.repairs.recipes.map((/** @type {any} */ r) => (S.repair?.auto?.[r.rule] ? { ...r, auto: true } : r));
/** @param {any} S @param {any} D */
const planOf = (S, D) => { const w = repairWorldOf(S, D); if (!plans.has(w)) plans.set(w, repairPlanOf(w, { recipes: recipesOf(S, D), specs: D.features })); return plans.get(w); };
/** @param {any} S @param {any} D */
const optsOf = (S, D) => ({ recipes: recipesOf(S, D), specs: D.features, learned: [...(D.repairs.learned ?? []), ...(S.repair?.learned ?? [])], stable: D.repairs.stable, drafts: D.cm.repair.drafts, noStep: D.cm.repair.noStep, state: S.repair ?? {}, plan: planOf(S, D) });
/** What the shared dock draws with: circuit maintenance's words and strip, this design's colour, icons and buttons. @param {any} S @param {any} D */
const drawOf = (S, D) => ({ D: { ...D.cm, repairs: D.repairs, surface: { ...D.cm.surface, panels: { strip: D.cm.strip } } }, W: D.cm.repair, paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D, l, t), icon, btn, form: S.form, rules: D.cm.rules, entries: D.catalogue.length, chips: 6 });

/** The capability the open document shows: a run's, a comparison's last run's, a new run's. @param {any} S @param {any} D */
function capOf(S, D) {
  if (S.repair?.at) return S.repair.at;
  const t = activeOf(S), W = t ? worldOf(S, D) : null;
  const run = t?.kind === 'run' ? t.run : t?.kind === 'compare' ? t.runs?.[t.runs.length - 1] : t?.kind === 'newrun' ? t.source : null;
  return t?.kind === 'newrun' && t.cap ? t.cap : run ? W.byId.get(run)?.cap ?? null : null;
}

/** The panel: one capability's repairs, or the estate's; what the last approval did, drawn by the shared strip. @param {any} S @param {any} D */
export function dockOf(S, D) {
  const R = S.repair;
  if (!R?.open) return '';
  const h = drawOf(S, D), w = repairWorldOf(S, D), key = capOf(S, D);
  const strip = R.last ? `<section class="sej-strip" data-t="rp-strip" aria-label="${esc(D.cm.strip.title)}"><h2>${esc(D.cm.strip.title)}</h2>${stripHtmlOf(stripOfSources(R.last.before, R.last.after, { D: h.D }), { D: h.D, W: D.cm.strip, paint: h.paint })}</section>` : '';
  if (R.estate) return `<aside class="ag-dock rp-dock is-estate" aria-label="${esc(h.W.estate)}"><header>${icon(GL.sparkle)}<div><b>${esc(h.W.panel)}</b><small>${esc(h.W.ask)}</small></div>${btn('rp-close', { repair: { open: false } }, icon(GL.close), 'tb icon-only')}</header>${dock.estateHtmlOf(dock.estateViewOf(w, optsOf(S, D)), h)}${strip}</aside>`;
  const html = dock.dockHtmlOf(key && w[key] ? dock.dockViewOf(w, key, optsOf(S, D)) : null, h);
  return strip ? html.replace(/<\/aside>$/, `${strip}</aside>`) : html;
}

/** What the person or the agent does with a repair; each approval's edits applied to the world, the SEJ before and after kept for the strip. @param {any} S @param {any} D @param {any} c */
export function repairStep(S, D, c) {
  const R = { items: {}, learned: [], auto: {}, done: {}, applied: NONE, ...(S.repair ?? {}) };
  if (c.open !== undefined) { const open = c.open === 'toggle' ? !R.open : c.open; return { ...S, repair: { ...R, open, ...(open ? {} : { estate: false, at: null, last: null }) } }; }
  if (c.estate) return { ...S, repair: { ...R, open: true, estate: true } };
  if (c.visit || c.inspect) return { ...S, repair: { ...R, open: true, estate: false, at: c.visit ?? c.inspect } };
  if (c.pause) return { ...S, repair: { ...R, pilot: { ...R.pilot, [c.pause]: false } } };
  const w = repairWorldOf(S, D), o = optsOf(S, D), key = capOf(S, D);
  /** Edits applied, learned from, and what they did to the first capability they touch kept for the strip. @param {any[]} its @param {any} extra */
  const land = (its, extra) => {
    const edits = its.flatMap((x) => x.edits), applied = [...R.applied, ...edits], after = applySejEdits(w, edits), k = its[0]?.key;
    const items = { ...R.items, ...Object.fromEntries(its.filter((x) => x.it).map((x) => [x.id, { ...x.it, state: 'approved' }])) };
    const learned = [...R.learned, ...its.filter((x) => x.it).map((x, i) => ({ id: `learned-${R.learned.length + (D.repairs.learned ?? []).length + i + 1}`, rule: x.it.finding.rule, vars: dock.varsOf(w, x.it, D.cm.repair.noStep), edits: x.edits, ...(x.words ? { words: x.words } : {}), by: 'person' }))];
    return { ...S, repair: { ...R, applied, items, learned, ...(k ? { last: { key: k, before: w[k], after: after[k] } } : {}), ...extra } };
  };
  const all = [...(key && w[key] ? dock.dockViewOf(w, key, o).items : []), ...o.plan.items.map((/** @type {any} */ x) => ({ ...x, id: dock.rid(x.key, x.finding) }))];
  if (c.start) { const it = all.find((x) => x.id === c.start); return it ? { ...S, repair: { ...R, items: { ...R.items, [it.id]: { ...it, state: 'proved' } } } } : S; }
  if (c.approve) {
    const it = R.items[c.approve] ?? all.find((x) => x.id === c.approve);
    if (!it) return S;
    const words = it.repair.edits.length ? null : String(S.form?.[`rp-${it.id}`] ?? dock.draftOf(w, it, o).words);
    return land([{ id: it.id, key: it.key, it, edits: words ? dock.wordsOf(it, words) : it.repair.edits, words }], {});
  }
  if (c.approveRule) return land(Object.values(R.items).filter((/** @type {any} */ x) => x.key === key && x.finding.rule === c.approveRule && x.state === 'proved').map((/** @type {any} */ it) => ({ id: it.id, key: it.key, it, edits: it.repair.edits })), {});
  if (c.auto || c.pilot) {
    // A pattern approved as one, or on autopilot: every repair of the rule whose proof holds; one whose proof fails is an exception, left for the person.
    const rule = c.auto ?? c.pilot, pilot = !!c.pilot && dock.stableOf(o.plan, rule, o);
    if (c.pilot && !pilot) return S;
    const its = dock.patternOf(w, o.plan, rule, o), ok = its.filter((x) => x.holds), caps = /** @type {Record<string, number>} */ ({});
    for (const x of ok) caps[x.key] = (caps[x.key] ?? 0) + 1;
    return land(ok.map((x) => ({ id: x.id, key: x.key, it: null, edits: x.edits })), { done: { ...R.done, [rule]: (R.done[rule] ?? 0) + ok.length }, ...(pilot ? { auto: { ...R.auto, [rule]: true }, pilot: { ...R.pilot, [rule]: true }, digest: [...(R.digest ?? []), { rule, repaired: ok.length, exceptions: its.length - ok.length, capabilities: caps }] } : {}) });
  }
  return S;
}
