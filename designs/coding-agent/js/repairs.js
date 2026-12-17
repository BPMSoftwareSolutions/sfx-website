// @ts-check
/**
 * The repair agent, beside the conversation: circuit maintenance's shared dock (its js/dock.js), for the capability open in the conversation.
 * The world is this design's own SEJ sources, each with its feature spec: every program at its last revision, the pickup check at its last and
 * the dividend check at its last try (D.sej), with every repair approved so far applied by circuit maintenance's own edit path (its
 * js/from-sej.js applySejEdits), the one the scenes' edits take. The providers' specs are circuit maintenance's kept ones, read by reference
 * (D.repair.features), beside the world's own. The repairs, their proofs and the estate's plan are its js/repair.js's. Pure.
 *
 *   worldOf(S, D)          the sources, with what was approved applied
 *   capOf(S, D)            the capability open: the one the line the person opened names, else the one the conversation is about
 *   repairStep(S, D, c)    what the person or the agent does with a repair: open, start, approve, approveRule, auto, pilot, pause, inspect,
 *                          visit, estate
 *   agentHtml(S, D)        the dock, drawn beside the conversation when open; across the estate, its pattern cards and held queue
 */
import * as dock from '../../circuit-maintenance/js/dock.js';
import { repairPlanOf, proveRepair } from '../../circuit-maintenance/js/repair.js';
import { applySejEdits } from '../../circuit-maintenance/js/from-sej.js';
import { featureOfGherkin } from '../../circuit-maintenance/js/feature.js';
import { stripOfSources } from '../../circuit-maintenance/js/sej-strip.js';
import { esc, icon, stripHtml } from './inspect.js';
import { paintOf } from './syntax.js';
import { entriesOf, conversationOf } from './stream.js';
import { programOf } from './program.js';
import GL from '../data/glyphs.json' with { type: 'json' };

/** @type {WeakMap<any, any>} */
const bases = new WeakMap();
/** The sources before any repair, once per bundle. @param {any} D */
function baseOf(D) {
  if (!bases.has(D)) {
    const last = (/** @type {Record<string, any>} */ revs) => revs[Math.max(...Object.keys(revs).map(Number))];
    const all = [...Object.values(D.sej.programs).map(last), last(D.sej.subject), D.sej.dividend.at(-1).at(-1)];
    const kept = Object.fromEntries(Object.entries(D.repair.features).map(([k, t]) => [k, /** @type {any} */ (featureOfGherkin(t)).spec]).filter(([, s]) => s));
    bases.set(D, { world: Object.fromEntries(all.map((s) => [s.id, s])), kept });
  }
  return bases.get(D);
}

/** @type {WeakMap<any[], any>} */
const worlds = new WeakMap();
const NONE = /** @type {any[]} */ ([]);
/** @param {any} S @param {any} D */
export function worldOf(S, D) {
  const applied = S.repair?.applied ?? NONE;
  if (!applied.length) return baseOf(D).world;
  if (!worlds.has(applied)) worlds.set(applied, applySejEdits(baseOf(D).world, applied));
  return worlds.get(applied);
}

/** Every spec a finding reads: circuit maintenance's kept ones, and each source's own. @param {any} world @param {any} D */
const specsOf = (world, D) => ({ ...baseOf(D).kept, ...Object.fromEntries(Object.values(world).filter((/** @type {any} */ s) => s.feature).map((/** @type {any} */ s) => [s.id, s.feature])) });

/** The recipes, with the rules the person put on autopilot. @param {any} S @param {any} D */
const recipesOf = (S, D) => D.repair.recipes.map((/** @type {any} */ r) => (S.repair?.auto?.[r.rule] ? { ...r, auto: true } : r));

/** @type {WeakMap<any, Map<string, any>>} */
const plans = new WeakMap();
/** The estate's repair plan, once per world and autopilot. @param {any} S @param {any} D */
export function planOf(S, D) {
  const w = worldOf(S, D), k = Object.keys(S.repair?.auto ?? {}).sort().join(' ');
  if (!plans.has(w)) plans.set(w, new Map());
  const m = /** @type {Map<string, any>} */ (plans.get(w));
  if (!m.has(k)) m.set(k, repairPlanOf(w, { recipes: recipesOf(S, D), specs: specsOf(w, D) }));
  return m.get(k);
}

/** What the dock is given: the recipes, the specs, what was learned, the words and the person's state. @param {any} S @param {any} D */
export const dockOf = (S, D) => {
  const w = worldOf(S, D), W = D.repair.words;
  return { recipes: recipesOf(S, D), specs: specsOf(w, D), learned: [...D.repair.learned, ...(S.repair?.learned ?? [])], stable: D.repair.stable, drafts: W.drafts, noStep: W.noStep, state: S.repair ?? {}, plan: planOf(S, D), blocked: () => false };
};

/** The Workbench's own button classes for the dock's (act, primary, chip, tb, icon-only). @param {string} cls */
const classOf = (cls) => {
  const c = cls.split(' ');
  if (c.includes('chip')) return `wb-mchip ca-rp-chip${c.includes('on') ? ' is-on' : ''}`;
  if (c.includes('tb')) return 'wb-icon-btn wb-sm';
  return `wb-btn wb-btn-sm ${c.includes('primary') ? 'wb-btn-accent' : 'wb-btn-quiet'}`;
};
/** A button that sends a command, as the conversation's own. @param {string} t @param {any} cmd @param {string} inner @param {string} cls */
const btn = (t, cmd, inner, cls) => `<button type="button" class="${classOf(cls)}" data-t="${esc(t)}" data-cmd="${esc(JSON.stringify(cmd))}">${inner}</button>`;

/** The helpers the dock draws with: circuit maintenance's words, this design's colour, icons and buttons. @param {any} S @param {any} D */
const drawOf = (S, D) => ({
  D: { ...D.cm, repairs: { held: D.repair.held }, surface: { ...D.cm.surface, panels: { strip: D.cm.strip } } },
  W: D.repair.words,
  paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D, l, t),
  icon: (/** @type {string} */ g) => icon(g, 'wb-i-sm'),
  btn,
  form: S.repair?.form ?? {},
  rules: D.repair.rules,
  entries: D.repair.entries,
  chips: D.look.agent.chips,
});

/** @param {any} S */
const threadOf = (S) => S.threads.find((/** @type {any} */ t) => t.id === S.at) ?? S.threads[0];

/** The source a program's id names, at its last revision. @param {any} D @param {string} id */
const sourceIdOf = (D, id) => { const revs = D.sej.programs[id]; return revs ? revs[Math.max(...Object.keys(revs).map(Number))].id : null; };

/**
 * The capability open: one the person inspected from the dock, else the one the line the person opened names, else the one the conversation
 * is about (its program, its subject, or the dividend check). Null on a page with no conversation. @param {any} S @param {any} D
 */
export function capOf(S, D) {
  if (S.repair?.focus) return S.repair.focus;
  const th = threadOf(S);
  if (!th?.turns.length) return null;
  if (th.anchor) {
    const [tid, key] = String(th.anchor).split('/');
    const t = th.turns.find((/** @type {any} */ x) => x.id === tid), e = t ? entriesOf(t, D).find((x) => x.key === key) : null;
    const P = e?.object ? programOf({ D, turn: t }, e.object) : null;
    if (P) return sourceIdOf(D, P.id);
  }
  const conv = conversationOf(th.turns.at(-1), D);
  if (conv?.program) return sourceIdOf(D, conv.program);
  if (conv?.subject) return baseOf(D).world[D.sources.pickup.doc.id] ? D.sources.pickup.doc.id : null;
  return conv?.id === 'dividend' ? D.sej.dividendStart.id : null;
}

/** What the person or the agent does with a repair. @param {any} S @param {any} D @param {any} c */
export function repairStep(S, D, c) {
  const R = { items: {}, learned: [], auto: {}, done: {}, applied: [], ...(S.repair ?? {}) };
  const at = (/** @type {any} */ r) => ({ ...S, repair: r });
  if (c.open !== undefined) { const open = c.open === 'toggle' ? !R.open : !!c.open; return at({ ...R, open, ...(open ? {} : { estate: false, focus: null }) }); }
  if (c.estate !== undefined) return at({ ...R, open: true, estate: !!c.estate, focus: null });
  if (c.visit) return at({ ...R, at: c.visit });
  if (c.inspect) return at({ ...R, open: true, estate: false, focus: c.inspect });
  if (c.pause) return at({ ...R, pilot: { ...R.pilot, [c.pause]: false } });
  const w = worldOf(S, D), o = dockOf(S, D), key = capOf(S, D);
  const learn = (/** @type {any[]} */ l, /** @type {any} */ it, /** @type {any[]} */ edits, /** @type {string | null} */ words) => [...l, { id: `learned-${l.length + D.repair.learned.length + 1}`, rule: it.finding.rule, vars: dock.varsOf(w, it, D.repair.words.noStep), edits, ...(words ? { words } : {}), by: 'person' }];
  if (c.approveRule) {
    // The proved repairs of one rule on this capability, approved as one.
    const its = Object.values(R.items).filter((/** @type {any} */ x) => x.key === key && x.finding.rule === c.approveRule && x.state === 'proved');
    let learned = R.learned; const items = { ...R.items };
    for (const it of its) { items[it.id] = { ...it, state: 'approved' }; learned = learn(learned, it, it.repair.edits, null); }
    return at({ ...R, items, learned, applied: [...R.applied, ...its.flatMap((/** @type {any} */ x) => x.repair.edits)] });
  }
  if (c.start || c.approve) {
    const all = [...(key ? dock.dockViewOf(w, key, o).items : []), ...o.plan.items.map((/** @type {any} */ x) => ({ ...x, id: dock.rid(x.key, x.finding) }))];
    if (c.start) { const it = all.find((x) => x.id === c.start); return it ? at({ ...R, items: { ...R.items, [it.id]: { ...it, state: 'proved' } } }) : S; }
    const it = R.items[c.approve] ?? all.find((x) => x.id === c.approve);
    if (!it) return S;
    const words = it.repair.edits.length ? null : String(R.form?.[`rp-${it.id}`] ?? dock.draftOf(w, it, o).words), edits = words ? dock.wordsOf(it, words) : it.repair.edits;
    return at({ ...R, items: { ...R.items, [it.id]: { ...it, state: 'approved' } }, learned: learn(R.learned, it, edits, words), applied: [...R.applied, ...edits] });
  }
  if (c.auto || c.pilot) {
    // A pattern approved as one, or on autopilot: every repair of the rule whose proof holds, applied; one whose proof fails is an exception
    // left for the person. Autopilot keeps a digest of what it did.
    const rule = c.auto ?? c.pilot, pilot = !!c.pilot && dock.stableOf(o.plan, rule, o);
    if (c.pilot && !pilot) return S;
    const its = dock.patternOf(w, o.plan, rule, o), ok = its.filter((/** @type {any} */ x) => x.holds);
    /** @type {Record<string, number>} */
    const caps = {};
    for (const it of ok) caps[it.key] = (caps[it.key] ?? 0) + 1;
    return at({ ...R, applied: [...R.applied, ...ok.flatMap((/** @type {any} */ x) => x.edits)], done: { ...R.done, [rule]: (R.done[rule] ?? 0) + ok.length }, ...(pilot ? { auto: { ...R.auto, [rule]: true }, pilot: { ...R.pilot, [rule]: true }, digest: [...(R.digest ?? []), { rule, repaired: ok.length, exceptions: its.length - ok.length, capabilities: caps }] } : {}) });
  }
  return S;
}

/** The dock as data: the open capability's repairs (js/dock.js dockViewOf), or the estate's plan (estateViewOf). @param {any} S @param {any} D */
export function agentViewOf(S, D) {
  if (!S.repair?.open) return null;
  const w = worldOf(S, D), o = dockOf(S, D);
  if (S.repair.estate) return { estate: dock.estateViewOf(w, o) };
  const key = capOf(S, D);
  return { key, panel: key && w[key] ? dock.dockViewOf(w, key, o) : null };
}

/**
 * The dock, beside the conversation: the shared panel, and under it, for each repair the agent has opened and the person not yet approved,
 * circuit maintenance's shared strip of what it does to the SEJ (the capability before against after, each changed part previewed on its
 * examples). Across the estate, its pattern cards and the held queue, with the way back to the capability. @param {any} S @param {any} D
 */
export function agentHtml(S, D) {
  const v = agentViewOf(S, D);
  if (!v) return '';
  const h = drawOf(S, D), W = D.repair.words;
  if (v.estate) return `<div class="ca-agent ca-bp" data-t="agent"><header class="ca-agent-bar">${btn('rp-back', { repair: { estate: false } }, `${icon(GL.panel, 'wb-i-sm')}<span>${esc(W.panel)}</span>`, 'act')}${btn('rp-close', { repair: { open: false } }, icon(GL.close, 'wb-i-sm'), 'tb icon-only')}</header>${dock.estateHtmlOf(v.estate, h)}</div>`;
  const w = worldOf(S, D), opened = (v.panel?.items ?? []).filter((/** @type {any} */ x) => x.state === 'proved' && x.repair.edits.length);
  const strips = opened.map((/** @type {any} */ it) => stripOfSources(w[it.key], proveRepair(w, it.key, it.repair.edits, { specs: specsOf(w, D) }).world[it.key], { D: D.cm }));
  return `<div class="ca-agent ca-bp" data-t="agent">${dock.dockHtmlOf(v.panel, h)}${strips.length ? `<div class="ca-agent-strip" data-t="rp-strip">${stripHtml(D, strips)}</div>` : ''}</div>`;
}
