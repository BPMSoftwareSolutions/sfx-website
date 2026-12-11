// @ts-check
/**
 * The repair agent's dock in the API catalogue: circuit maintenance's shared dock (its js/dock.js, js/repair.js, data/repairs.json and words
 * `agent.repair`, read by reference) over this design's own world: every capability a consumer declares (its SEJ source as the scenes have
 * left it), every authored make, every command's source (as it was added, or as its template writes it), and the classified capability.
 * Reached from the top bar on every view; "Repair across the estate" stands over the Consumers view and the catalogue's commands. Each
 * repair's SEJ and spec edits land through this design's own edit paths: a declaration's and the classified capability's edits are kept in
 * the state with the vault's, a command's on its source. The agent's repair of a rule's findings on one capability is approved as one
 * pattern; across the estate, a proved pattern is approved at once, or put on autopilot once it is stable.
 *
 *   worldOf(S, D)    repairDockOf(S, D)    repairsPanelOf(S, D)    repairStep(S, T, D, c)
 */
import * as dock from '../../circuit-maintenance/js/dock.js';
import { repairOf } from '../../circuit-maintenance/js/repair.js';
import { featureFindingsOf } from '../../circuit-maintenance/js/feature.js';
import { applySejEdits } from '../../circuit-maintenance/js/from-sej.js';
import { btn, icon } from '../../circuit-maintenance/js/lens.js';
import { paintOf } from '../../coding-agent/js/syntax.js';
import { newCommandOf } from './model.js';
import { declOf, declsOf } from './declare.js';
import { piiWorldOf, usedSourceOf } from './vault.js';

/** What the person has done with the agent's repairs. @param {any} S */
const R = (S) => ({ open: false, items: {}, learned: [], auto: {}, done: {}, pilot: {}, digest: [], ...S.R });
/** Every capability the dock reads, as its SEJ source with its spec. @param {any} S @param {any} D @returns {Record<string, any>} */
export function worldOf(S, D) {
  const w = /** @type {Record<string, any>} */ ({});
  for (const d of declsOf(D)) w[d.id] = usedSourceOf(S, D, d.id);
  for (const m of Object.values(D.consumers).flatMap((/** @type {any} */ c) => c.makes)) {
    if (m.source) w[m.id] = m.source;
    else if (m.kind === 'command') w[m.id] = newCommandOf(D, { template: m.template, id: m.id, target: m.target ?? D.kinds.templates.find((/** @type {any} */ t) => t.id === m.template)?.calls ?? '' }).source;
  }
  for (const [k, src] of Object.entries(S.sources ?? {})) w[k] = src;
  const P = piiWorldOf(S, D);
  w[P.id] = P.src;
  return w;
}
/** What the dock is told: the recipes and words it reads by reference, the person's state and what it has learned. @param {any} S @param {any} D */
const optsOf = (S, D) => ({ recipes: D.engine.repairs.recipes, specs: D.features, learned: [...(D.engine.repairs.learned ?? []), ...R(S).learned], stable: D.engine.repairs.stable, drafts: D.engine.surface.agent.repair.drafts, noStep: D.engine.surface.agent.repair.noStep, state: R(S) });
/** What it draws with: this design's colour, icons and buttons. @param {any} S @param {any} D */
const drawOf = (S, D) => ({ D: { ...D.engine, repairs: D.engine.repairs }, W: D.engine.surface.agent.repair, paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D, l, t), icon, btn, form: S.form, rules: {}, entries: Object.keys(worldOf(S, D)).length, chips: D.look.lens.most });

/** The capability the screen is on: the one opened in its editor, a command, a need's make, a circuit, or the classified capability. @param {any} S @param {any} D */
export function focusOf(S, D) {
  const [kind, ...rest] = String(S.sel ?? '').split(':'), key = rest.join(':');
  if (S.editor?.declare) return S.editor.declare;
  if (kind === 'cls' || kind === 'command' || kind === 'use') return key;
  if (S.view === 'circuit' && S.cap) return S.cap;
  if (kind === 'need') return Object.values(D.consumers).flatMap((/** @type {any} */ c) => c.makes).find((/** @type {any} */ m) => m.meets.includes(key))?.id ?? null;
  return R(S).at ?? null;
}

/** The dock, drawn into the stage when open: the open capability's findings, each repair and its proof. @param {any} S @param {any} D */
export function repairDockOf(S, D) {
  if (!R(S).open) return '';
  const w = worldOf(S, D), key = focusOf(S, D);
  return dock.dockHtmlOf(key && w[key] ? dock.dockViewOf(w, key, optsOf(S, D)) : null, drawOf(S, D));
}
/** Across the estate: the pattern cards, the digest and the held queue. @param {any} S @param {any} D */
export const repairsPanelOf = (S, D) => dock.estateHtmlOf(dock.estateViewOf(worldOf(S, D), optsOf(S, D)), drawOf(S, D));

/** A capability's edits landed through this design's own paths. @param {any} S @param {any} D @param {string} key @param {any[]} edits */
function land(S, D, key, edits) {
  const V = { secrets: {}, turn: 0, edits: [], pii: [], ...S.V };
  if (key === D.security.classifiedSource.id) return { ...S, V: { ...V, pii: [...(V.pii ?? []), ...edits] } };
  if (declOf(D, key)) return { ...S, V: { ...V, edits: [...V.edits, ...edits] } };
  return { ...S, sources: { ...S.sources, [key]: applySejEdits({ [key]: worldOf(S, D)[key] }, edits)[key] } };
}
/** Each repair of a rule on one capability, worked out on the capability as the repairs before it left it, and landed. @param {any} S @param {any} D @param {any[]} its */
function landAll(S, D, its) {
  let next = S;
  for (const it of its) {
    const src = worldOf(next, D)[it.key], f = featureFindingsOf(src.feature, src, { specs: D.features }).find((x) => dock.rid(it.key, x) === it.id);
    if (f) next = land(next, D, it.key, repairOf(f, src, { recipes: D.engine.repairs.recipes, world: worldOf(next, D) }).edits);
  }
  return next;
}

/** What the person or the agent does with a repair. @param {any} S @param {any} T @param {any} D @param {any} c */
export function repairStep(S, T, D, c) {
  const r = R(S), w = worldOf(S, D), o = optsOf(S, D), learn = (/** @type {any} */ it) => ({ id: `learned-${r.learned.length + 1}`, rule: it.finding.rule, vars: it.finding.vars, edits: it.repair.edits, by: 'person' });
  if (c.open !== undefined) return { ...T, R: { ...r, open: c.open === 'toggle' ? !r.open : c.open } };
  if (c.estate) return { ...T, panel: 'repairs', editor: null, R: { ...r, open: false } };
  if (c.visit || c.inspect) return { ...T, panel: null, R: { ...r, at: c.visit ?? c.inspect, open: true } };
  if (c.pause) return { ...T, R: { ...r, pilot: { ...r.pilot, [c.pause]: false } } };
  const key = focusOf(S, D), here = key && w[key] ? dock.dockViewOf(w, key, o).items : [], all = [...here, ...dock.estateViewOf(w, o).queue];
  if (c.start) { const it = all.find((x) => x.id === c.start); return it ? { ...T, R: { ...r, items: { ...r.items, [it.id]: { ...it, state: 'proved' } } } } : T; }
  if (c.approve) { const it = r.items[c.approve] ?? all.find((x) => x.id === c.approve); return it ? { ...landAll(T, D, [it]), R: { ...r, items: { ...r.items, [it.id]: { ...it, state: 'approved' } }, learned: [...r.learned, learn(it)] } } : T; }
  if (c.approveRule) {
    const its = Object.values(r.items).filter((/** @type {any} */ x) => x.key === key && x.finding.rule === c.approveRule && x.state === 'proved');
    return { ...landAll(T, D, its), R: { ...r, items: { ...r.items, ...Object.fromEntries(its.map((/** @type {any} */ x) => [x.id, { ...x, state: 'approved' }])) }, learned: [...r.learned, ...its.map(learn)] } };
  }
  if (c.auto || c.pilot) {
    const rule = c.auto ?? c.pilot, plan = dock.estateViewOf(w, o).plan, its = dock.patternOf(w, plan, rule, o).filter((x) => x.holds);
    if (c.pilot && !dock.stableOf(plan, rule, o)) return T;
    return { ...landAll(T, D, its), R: { ...r, done: { ...r.done, [rule]: (r.done[rule] ?? 0) + its.length }, ...(c.pilot ? { auto: { ...r.auto, [rule]: true }, pilot: { ...r.pilot, [rule]: true } } : {}) } };
  }
  return T;
}
