// @ts-check
/**
 * The language foundry, pure: the state a scene leaves after each beat, and the shell drawn from it. The shell is circuit maintenance's
 * (its top bar, view bar and stage, drawn by its stylesheet) with Language foundry as a place of the rail and its three views: Screens,
 * Rules and Publications. A screen opens on the client as it draws it (its design's own page, held in a frame beside the passages, its
 * words the revision selected or the candidates previewed) and its units read whole; the agent works words in circuit maintenance's
 * ag-dock; every run is a capability's circuit drawn from its SEJ by the shared engine, lit by its fixture run, and any part clicked
 * reveals its SEJ beside its piece of the feature spec, with the kernel that resolves its provider.
 *
 *   initial(D, scene) → state     apply(D, s, target) → state     typeIn(s, target, text) → state
 *   begin(D, s, k) → state        the agent's turn, taken as beat k begins       seek(D, scene, k) → state after k beats
 *   targets(D, s)                 every target the screen draws now, as a beat names it
 *   viaOf(D, s, target)           what a person presses first to bring a target into view, or null
 *   complete(D, s)                the scene's work done: its revision published and selected, every turn taken, every rule kept
 *   wordsShown(D, s)              the revision the client draws: the candidates while previewed, else the one selected (0, as built)
 *   shellHtml(D, s)               the whole page but the client's own page, which the browser frames in .lf-held (js/mount.js)
 */
import { fill } from '../../circuit-maintenance/js/model.js';
import { icon } from '../../circuit-maintenance/js/lens.js';
import { layoutCircuit, kernelOfProvider } from '../../circuit-maintenance/js/layout.js';
import { drawCircuit } from '../../circuit-maintenance/js/draw.js';
import { lightsOf } from '../../circuit-maintenance/js/lights.js';
import { revealOfDoc, linkedRevealHtmlOf } from '../../circuit-maintenance/js/sej-strip.js';
import { specOfPart } from '../../circuit-maintenance/js/feature.js';
import { paintOf } from '../../coding-agent/js/syntax.js';
import { heldBy, applies } from './rules.js';
import GL from '../data/glyphs.json' with { type: 'json' };

/** @param {any} v */
export const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ------------------------------------------------------------------ the state

/** The beats of a scene, each with its chapter. @param {any} scene */
export const beatsOf = (scene) => scene.chapters.flatMap((/** @type {any} */ c) => c.beats.map((/** @type {any} */ b) => ({ ...b, chapter: c.id })));
/** @param {any} D @param {any} s */
export const workOf = (D, s) => D.work[D.scenes[s.scene].use];
/** @param {any} D @param {any} s */
export const invOf = (D, s) => D.inventories[workOf(D, s).surface];
/** @param {any} D @param {any} s */
const catOf = (D, s) => D.catalogues[workOf(D, s).surface];
/** The revision the scene makes, as the catalogue keeps it. @param {any} D @param {any} s */
export const revOf = (D, s) => catOf(D, s).revisions.find((/** @type {any} */ r) => r.n === workOf(D, s).revision);
/** @param {any} D @param {any} s @param {string} id */
const passageOf = (D, s, id) => invOf(D, s).passages.find((/** @type {any} */ p) => p.id === id);

/** @param {any} D @param {string} id */
export function initial(D, id) {
  const w = D.work[D.scenes[id].use], st = w.start;
  return {
    scene: id, at: 0, view: st.view, moment: st.moment, dock: false, asked: false, form: /** @type {Record<string, string>} */ ({}), turns: 0,
    unit: /** @type {string | null} */ (null), sel: /** @type {string | null} */ (null), open: /** @type {any} */ (null), preview: false, proposed: false,
    approved: /** @type {number[]} */ ([...st.approved]), published: /** @type {number[]} */ ([...st.published]), selected: st.selected, kept: /** @type {string[]} */ ([...st.rules]),
    editing: /** @type {string | null} */ (null), sent: false, selects: /** @type {number[]} */ ([]), seen: /** @type {string[]} */ ([]), run: /** @type {any} */ (null), done: false,
  };
}

/** The agent's turns taken so far. @param {any} D @param {any} s */
export const takenOf = (D, s) => workOf(D, s).turns.slice(0, s.turns);
/** Whether a turn taken so far shows this kind. @param {any} D @param {any} s @param {string} kind */
const shown = (D, s, kind) => takenOf(D, s).some((/** @type {any} */ t) => (t.shows ?? []).some((/** @type {any} */ x) => x.kind === kind));
/** The rules drafted so far: those a turn showed, and those kept. @param {any} D @param {any} s */
export const draftedOf = (D, s) => [...new Set([...takenOf(D, s).flatMap((/** @type {any} */ t) => (t.shows ?? []).filter((/** @type {any} */ x) => x.kind === 'rule').map((/** @type {any} */ x) => x.rule)), ...s.kept])];
/** The candidates on the screen: the revision's changes, once the agent has proposed them or the person's wording is checked. @param {any} D @param {any} s */
export const candsOf = (D, s) => (s.proposed || shown(D, s, 'proposals') ? revOf(D, s).changes : {});
/** Whether the refusals have been shown. @param {any} D @param {any} s */
const refusalsShown = (D, s) => shown(D, s, 'refusals');
/** The revision the client draws. @param {any} D @param {any} s */
export const wordsShown = (D, s) => { const n = workOf(D, s).revision; return s.preview && s.proposed && !s.published.includes(n) ? n : s.selected; };
/** Whether a candidate revision is under review, so no passage is written by hand. @param {any} D @param {any} s */
const reviewing = (D, s) => s.proposed && !s.published.includes(workOf(D, s).revision);

/** The agent's next turn: it works in the dock, and a turn that runs a capability shows its circuit. @param {any} D @param {any} s */
function takeTurn(D, s) {
  const t = workOf(D, s).turns[s.turns];
  if (!t) return s;
  return { ...s, turns: s.turns + 1, dock: true, asked: true, ...(t.run ? { run: t.run, sel: null } : {}), ...(t.proposed ? { proposed: true } : {}) };
}

/** As beat k begins: the agent takes the turns it takes. @param {any} D @param {any} s @param {number} k */
export function begin(D, s, k) {
  const b = beatsOf(D.scenes[s.scene])[k];
  let x = { ...s, at: k + 1 };
  for (const a of b?.do ?? []) if (a.turn) x = takeTurn(D, x);
  return x;
}

/** The state after a target is pressed. @param {any} D @param {any} s @param {string} t */
export function apply(D, s, t) {
  const w = workOf(D, s), [kind, ...rest] = t.split(':'), id = rest.join(':');
  switch (kind) {
    case 'agent': return { ...s, dock: !s.dock };
    case 'ask': return { ...s, asked: true };
    case 'view': return { ...s, view: id, sel: null, open: null };
    case 'tile': return { ...s, view: 'files', sel: null, open: null };
    case 'unit': return { ...s, unit: id, editing: s.editing && passageOf(D, s, s.editing)?.unit === id ? s.editing : null };
    case 'refusal': return { ...s, unit: passageOf(D, s, id)?.unit ?? s.unit, open: s.open?.kind === 'refusal' && s.open.id === id ? null : { kind: 'refusal', id } };
    case 'part': return { ...s, sel: s.sel === id ? null : id };
    case 'close': return { ...s, sel: null };
    case 'preview': return { ...s, preview: !s.preview };
    case 'approve': return { ...s, approved: [...s.approved, w.revision] };
    case 'rule': return { ...s, view: 'rules', open: { kind: 'rule', id } };
    case 'keep': return { ...s, kept: [...s.kept, id] };
    case 'publish': return { ...s, published: [...s.published, w.revision], selected: w.revision, preview: false, run: w.runs.publish, sel: null, seen: [s.moment] };
    case 'moment': return { ...s, moment: id, seen: s.published.includes(w.revision) && !s.seen.includes(id) ? [...s.seen, id] : s.seen };
    case 'edit':
      if (id === 'go') return { ...s, sent: true, dock: true, asked: true, run: w.edit.run, sel: null };
      return { ...s, editing: id, sent: false, form: { ...s.form, wording: D.wording[w.surface][s.selected][id] } };
    case 'select': return { ...s, selected: Number(id), selects: [...s.selects, Number(id)], run: w.runs.select[id], sel: null };
    case 'done': return { ...s, done: true };
    // What a person points at, to read its popup: nothing changes.
    case 'client': case 'passage': case 'count': case 'route': case 'proposal': case 'need': case 'tally': case 'receipt': case 'fixture': case 'check': case 'seen': case 'tile-info': return s;
    default: throw new Error(`no target ${t}`);
  }
}

/** @param {any} s @param {string} t @param {string} text */
export const typeIn = (s, t, text) => ({ ...s, form: { ...s.form, [t.replace(/^input:/, '')]: text } });

/** The state after the first k beats of a scene, each beat begun as the player begins it and its actions done as it does them. @param {any} D @param {string} id @param {number} k */
export function seek(D, id, k) {
  let s = initial(D, id);
  for (const [j, b] of beatsOf(D.scenes[id]).slice(0, k).entries()) {
    s = begin(D, s, j);
    for (const a of b.do) {
      const t = a.click ?? a.hover ?? a.type;
      if (!t) continue;
      if (!targets(D, s).has(t)) { const v = viaOf(D, s, t); if (v) s = apply(D, s, v); }
      if (a.click) s = apply(D, s, a.click);
      else if (a.type) s = typeIn(s, a.type, a.text);
    }
  }
  return { ...s, at: k };
}

/** Whether the scene's work is done. @param {any} D @param {any} s */
export function complete(D, s) {
  const w = workOf(D, s);
  return s.turns === w.turns.length && s.published.includes(w.revision) && s.selected === w.revision
    && draftedOf(D, s).every((r) => s.kept.includes(r)) && Object.keys(w.runs.select ?? {}).every((n) => s.selects.includes(Number(n)))
    && w.receipt.moments.every((/** @type {string} */ m) => s.seen.includes(m));
}

/** The circuit a run is drawn on, laid out once. @type {Map<string, any>} */
const laid = new Map();
/** @param {any} D @param {string} cap */
export function circuitOf(D, cap) {
  if (!laid.has(cap)) {
    const c = D.circuits[cap];
    laid.set(cap, { ...c, lay: layoutCircuit(c.doc, c.roles, D.cm.look.layout, { edit: false, kernels: D.cm.kernels, kernel: D.profiles.kernel }) });
  }
  return laid.get(cap);
}

/** Every target the screen draws now, as beats name them. @param {any} D @param {any} s */
export function targets(D, s) {
  const w = workOf(D, s), inv = invOf(D, s), out = new Set(['agent', 'theme', ...D.surface.views.map((/** @type {any} */ v) => `view:${v.id}`)]);
  if (s.view === 'screens') for (const id of Object.keys(D.inventories)) out.add(`tile:${id}`);
  if (s.view === 'files' || s.view === 'publications') {
    out.add('client:frame');
    for (const m of inv.moments) out.add(`moment:${m.id}`);
    if (s.run) { for (const p of circuitOf(D, s.run.capability).lay.parts) out.add(`part:${p.t}`); if (s.sel) out.add('close'); }
  }
  if (s.view === 'files') {
    for (const u of inv.units) out.add(`unit:${u.id}`);
    const unit = inv.units.find((/** @type {any} */ u) => u.id === s.unit);
    if (unit) for (const p of unit.passages) { out.add(`passage:${p.id}`); if (!reviewing(D, s)) out.add(`edit:${p.id}`); }
    if (s.editing && !s.sent) { out.add('input:wording'); out.add('edit:go'); }
    if (reviewing(D, s)) { out.add('preview'); if (s.preview && !s.approved.includes(w.revision)) out.add('approve:screen'); }
    if (s.approved.includes(w.revision) && !s.published.includes(w.revision)) out.add('publish');
  }
  if (s.view === 'rules') {
    for (const c of D.rules.checks) out.add(`check:${c.id}`);
    for (const r of D.rules.routes) out.add(`route:${r.id}`);
    for (const id of draftedOf(D, s)) {
      out.add(`rule:${id}`);
      D.rules.rules.find((/** @type {any} */ r) => r.id === id).fixtures.forEach((/** @type {any} */ _, /** @type {number} */ i) => out.add(`fixture:${id}:${i}`));
      if (!s.kept.includes(id)) out.add(`keep:${id}`);
    }
  }
  if (s.view === 'publications') for (const n of s.published) { out.add(`receipt:${n}`); if (n !== s.selected) out.add(`select:${n}`); }
  if (!s.dock) return out;
  if (!s.asked) { out.add('input:ask'); out.add('ask:go'); return out; }
  for (const t of takenOf(D, s)) for (const x of t.shows ?? []) {
    if (x.kind === 'counts') for (const k of Object.keys(D.surface.dock.counts)) out.add(`count:${k}`);
    if (x.kind === 'routes') for (const k of Object.keys(x.counts)) out.add(`route:${k}`);
    if (x.kind === 'proposals') for (const id of Object.keys(revOf(D, s).changes)) out.add(`proposal:${id}`);
    if (x.kind === 'refusals') for (const [id, c] of Object.entries(revOf(D, s).changes)) if (/** @type {any} */ (c).alternatives) out.add(`refusal:${id}`);
    if (x.kind === 'rule') out.add(`rule:${x.rule}`);
    if (x.kind === 'fixtures') D.rules.rules.find((/** @type {any} */ r) => r.id === x.rule).fixtures.forEach((/** @type {any} */ _, /** @type {number} */ i) => out.add(`fixture:${x.rule}:${i}`));
    if (x.kind === 'moments') for (const m of w.receipt.moments) out.add(`seen:${m}`);
    if (x.kind === 'need') out.add(`need:${x.need}`);
    if (x.kind === 'checks') for (const c of D.rules.checks) out.add(`check:${c.id}`);
    if (x.kind === 'tally') for (const k of Object.keys(D.surface.dock.tally)) out.add(`tally:${k}`);
  }
  if (complete(D, s) && !s.done) out.add('done');
  return out;
}

/** What a person presses first to bring a target into view: the dock, the screen, the unit a passage is in. @param {any} D @param {any} s @param {string} t */
export function viaOf(D, s, t) {
  const [kind, ...rest] = t.split(':'), id = rest.join(':');
  if (!s.dock && /^(input:ask|ask:go|count|proposal|refusal|need|tally|seen|done)(:|$)/.test(t)) return 'agent';
  if ((kind === 'passage' || (kind === 'edit' && id !== 'go')) && s.view === 'files') return `unit:${passageOf(D, s, id)?.unit}`;
  if (['unit', 'passage', 'preview', 'approve', 'publish'].includes(kind) && s.view !== 'files') return s.view === 'screens' ? `tile:${invOf(D, s).id}` : 'view:screens';
  if (['client', 'moment'].includes(kind) && s.view !== 'files' && s.view !== 'publications') return s.view === 'screens' ? `tile:${invOf(D, s).id}` : 'view:screens';
  if (['receipt', 'select'].includes(kind) && s.view !== 'publications') return 'view:publications';
  if (['keep', 'fixture'].includes(kind) && s.view !== 'rules' && !targets(D, s).has(t)) return 'view:rules';
  return null;
}

// ------------------------------------------------------------------ drawing: circuit maintenance's shell, lenses and dock, by its stylesheet

/** A glyph that guides: the shared chip with its popup, on hover or keyboard focus, themed, with no script. Icon-only where cls says so. @param {string} g @param {string} title @param {string} [about] @param {string} [cls] @param {string} [t] */
export const guide = (g, title, about = '', cls = '', t = '') => `<span class="chips lf-g"><span class="chip ${cls}" tabindex="0" aria-label="${esc(title)}"${t ? ` data-t="${esc(t)}"` : ''}>${icon(g)}<span class="chip-w">${esc(title)}</span><span class="pop" role="tooltip"><b>${esc(title)}</b>${about ? `<span>${esc(about)}</span>` : ''}</span></span></span>`;
/** @param {string} t @param {string} inner @param {string} [cls] @param {string} [label] */
const btn = (t, inner, cls = '', label = '') => `<button type="button" class="${cls}" data-t="${esc(t)}"${label ? ` aria-label="${esc(label)}" title="${esc(label)}"` : ''}>${inner}</button>`;
/** A lens: the shared panel with its medal, title and line. @param {string} tone @param {string} g @param {string} title @param {string} line @param {string} body @param {string} [cls] */
const lens = (tone, g, title, line, body, cls = '') => `<section class="lens ${cls}"><header class="lens-head tone-${tone}"><span class="medal">${icon(g)}</span><div class="lens-title"><h2>${esc(title)}</h2>${line ? `<p>${esc(line)}</p>` : ''}</div></header>${body}</section>`;
/** A tile with its popup. @param {string} tone @param {string} g @param {string} l @param {string | number} v @param {string} sub @param {string} about @param {string} [t] */
const tile = (tone, g, l, v, sub, about, t = '') => `<div class="tile tone-${tone}" tabindex="0"${t ? ` data-t="${esc(t)}"` : ''}>${icon(g)}<span class="tile-l">${esc(l)}</span><span class="tile-v">${esc(v)}</span><span class="tile-s">${esc(sub)}</span><span class="pop" role="tooltip"><b>${esc(l)}</b><span>${esc(about)}</span></span></div>`;
/** Code in its language's colours. @param {any} D @param {string} lang @param {string} text */
const paint = (D, lang, text) => paintOf(D, lang, text);
const json = (/** @type {any} */ D, /** @type {any} */ v) => `<pre class="sej-out">${paint(D, 'json', JSON.stringify(v, null, 2))}</pre>`;
/** @param {any} D @param {string} id */
const placeOf = (D, id) => D.shell.places.find((/** @type {any} */ p) => p.id === id);
/** @param {any} D @param {string} id */
const routeOf = (D, id) => D.rules.routes.find((/** @type {any} */ r) => r.id === id);
/** @param {any} D @param {string} id */
const modelName = (D, id) => D.cm.models.providers.find((/** @type {any} */ m) => m.id === id)?.name ?? id;
/** A route as a guide: its glyph, label and what it costs. @param {any} D @param {string} id @param {string} [extra] @param {string} [t] @param {string} [cls] */
const routeGuide = (D, id, extra = '', t = '', cls = '') => { const r = routeOf(D, id); return guide(r.glyph, `${r.label}${extra}`, `${r.about} ${r.calls}${r.model ? ` · ${modelName(D, r.model)}` : ''}.`, `lf-route r-${r.id} ${cls}`, t); };

/** The top bar: the brand, the trail of the place and view open, and the bar's actions. @param {any} D @param {any} s */
function top(D, s) {
  const B = Object.fromEntries(D.shell.bar.map((/** @type {any} */ b) => [b.id, b])), p = placeOf(D, 'foundry'), v = D.surface.views.find((/** @type {any} */ x) => x.id === (s.view === 'files' ? 'screens' : s.view));
  const crumbs = [`<span class="crumb">${icon(p.glyph)}<span>${esc(p.label)}</span></span>`, btn(`view:${v.id}`, `${icon(v.glyph)}<span>${esc(v.label)}</span>`, `crumb${s.view === 'files' ? '' : ' here'}`)];
  if (s.view === 'files') { const inv = invOf(D, s); crumbs.push(`<span class="crumb here">${icon(inv.glyph)}<span>${esc(inv.title)}</span></span>`); }
  return `<header class="top"><span class="brand">${icon(B.brand.glyph)}<b>${esc(B.brand.label)}</b><span>${esc(D.surface.shell.client)}</span></span>`
    + `<nav class="crumbs" aria-label="${esc(D.shell.trail.label ?? p.label)}">${crumbs.join(`<i class="sep">${icon(GL.onward)}</i>`)}</nav>`
    + `<div class="top-acts">${guide(B.environment.glyph, B.environment.label, B.environment.about)}`
    + btn('agent', `${icon(B.agent.glyph)}<span>${esc(B.agent.label)}</span>`, `tb${s.dock ? ' on' : ''}`, B.agent.about)
    + btn('theme', `${icon(B.theme.glyph)}<span class="sr">${esc(B.theme.label)}</span>`, 'tb icon-only', B.theme.label)
    + `</div></header>`;
}

/** The view bar: the rail's places as the switch, Language foundry open, and its views beside it. @param {any} D @param {any} s */
function viewbar(D, s) {
  const seg = D.shell.places.map((/** @type {any} */ x) => `<span class="seg-b${x.id === 'foundry' ? ' on' : ''}" title="${esc(x.title)}">${icon(x.glyph)}${x.id === 'foundry' ? `<span>${esc(x.label)}</span>` : `<span class="sr">${esc(x.label)}</span>`}</span>`).join('');
  const on = s.view === 'files' ? 'screens' : s.view;
  const views = D.surface.views.map((/** @type {any} */ v) => btn(`view:${v.id}`, `${icon(v.glyph)}<span>${esc(v.label)}</span>`, `seg-b${v.id === on ? ' on' : ''}`, v.about)).join('');
  return `<div class="viewbar"><div class="seg" role="tablist" aria-label="${esc(D.shell.rail.label)}">${seg}</div><div class="seg">${views}</div><p class="hint">${esc(placeOf(D, 'foundry').about)}</p></div>`;
}

// ------------------------------------------------------------------ the pages

/** Screens: each screen the foundry looks after. @param {any} D @param {any} s */
function screensPage(D, s) {
  const W = D.surface.screens;
  const tiles = Object.values(D.inventories).map((/** @type {any} */ inv) => {
    const live = s.selected ? fill(W.selected, { n: s.selected }) : W.none;
    return `<button type="button" class="tile tone-${s.selected ? 'ok' : 'blue'} lf-screen" data-t="tile:${esc(inv.id)}">${icon(inv.glyph)}<span class="tile-l">${esc(inv.title)}</span><span class="tile-v">${esc(inv.passages.length)}</span><span class="tile-s">${esc(fill(W.tile, { passages: inv.passages.length, units: inv.units.length }))} · ${esc(live)}</span><span class="tile-s">${esc(fill(W.from, { design: inv.design }))}</span><span class="pop" role="tooltip"><b>${esc(inv.title)}</b><span>${esc(inv.about)} ${esc(inv.reader)}</span></span></button>`;
  }).join('');
  return `<div class="lf-page">${lens('blue', GL.page, W.head, W.line, `<div class="tiles lf-screens">${tiles}</div>`)}</div>`;
}

/** The client column: the revision it draws, the states the screen draws, and the frame its page stands in. @param {any} D @param {any} s */
function clientHtml(D, s) {
  const W = D.surface.client, inv = invOf(D, s), n = wordsShown(D, s), b = n ? D.bundles[inv.id][n] : null;
  const previewing = s.preview && n && !s.published.includes(n);
  const chip = !n ? guide(GL.source, W.source, W.sourceAbout, 'lf-rev tone-plain')
    : previewing ? guide(GL.preview, fill(W.preview, { n }), W.previewAbout, 'lf-rev tone-amber')
      : guide(GL.live, fill(W.live, { n }), `${fill(W.liveAbout, { n })} ${b?.digest ?? ''}`, 'lf-rev tone-ok');
  const moments = inv.moments.map((/** @type {any} */ m) => btn(`moment:${m.id}`, `${icon(m.glyph)}<span>${esc(m.title)}</span>`, `seg-b${m.id === s.moment ? ' on' : ''}`, m.about)).join('');
  const f = D.frames[inv.id][s.moment], m = inv.moments.find((/** @type {any} */ x) => x.id === s.moment);
  return `<section class="lf-client"><header class="lf-client-h">${icon(GL.viewpoint)}<b>${esc(W.head)}</b>${chip}</header><div class="seg lf-moments" role="tablist" aria-label="${esc(W.moments)}">${moments}</div>`
    + `<div class="lf-held" data-t="client:frame" data-frame="${esc(`${f.src}&words=${n}`)}" data-presses="${esc(JSON.stringify(f.presses))}" data-focus="${esc(D.wording[inv.id][n][m.focus])}" aria-label="${esc(W.frame)}"></div></section>`;
}

/** A passage's row: what it is, the facts it states, its source pinned by its digest, its wording and the route that wrote it. @param {any} D @param {any} s @param {any} p */
function passageRow(D, s, raw) {
  const p = passageOf(D, s, raw.id), W = D.surface.page, inv = invOf(D, s), cands = candsOf(D, s), c = /** @type {any} */ (cands)[p.id], rev = revOf(D, s);
  const now = D.wording[inv.id][s.selected][p.id];
  const facts = p.facts.length ? p.facts.map((/** @type {string} */ id) => { const f = inv.facts.find((/** @type {any} */ x) => x.id === id); return guide(f.glyph, f.says, id, 'icon-only'); }).join('') : `<small class="lf-quiet">${esc(W.noFacts)}</small>`;
  const what = `<div class="lf-pid"><code>${esc(p.id)}</code><span class="lf-tags">${guide(GL.viewpoint, p.where, `${W.role} ${p.role} · ${W.basis} ${p.basis}`, 'icon-only')}${guide(GL.excerpt, W.excerpt, `sha256:${p.excerpt}`, `icon-only tone-${p.held ? 'ok' : 'red'}`)}${p.keep ? guide(GL.keep, W.keep, p.keep.join(' · '), 'icon-only') : ''}</span></div>`;
  const alts = c?.alternatives && refusalsShown(D, s) ? c.alternatives.map((/** @type {any} */ a) => { const chk = D.rules.checks.find((/** @type {any} */ x) => x.id === a.refused.check); return `<span class="lf-alt">${guide(GL.refusedBy, fill(D.surface.dock.refusedBy, { check: chk.label }), a.refused.found, 'icon-only tone-red')}<s>${esc(a.text)}</s></span>`; }).join('') : '';
  const wording = c ? `<span class="lf-new">${esc(c.text)}</span>${alts}` : (s.proposed || shown(D, s, 'proposals')) && rev.kept.ids.includes(p.id) ? `<span class="lf-quiet">${esc(W.same)}</span>` : `<span>${esc(now)}</span>`;
  const route = c ? routeGuide(D, c.route, '', '', 'icon-only') : (s.proposed || shown(D, s, 'proposals')) ? routeGuide(D, rev.kept.route, '', '', 'icon-only') : '';
  const editing = s.editing === p.id;
  const edit = !reviewing(D, s) ? btn(`edit:${p.id}`, icon(GL.pencil), `tb icon-only${editing ? ' on' : ''}`, W.edit) : '';
  const form = editing ? `<tr class="lf-editrow"><td colspan="5"><label class="lf-edit">${icon(GL.wording)}<input data-t="input:wording" data-form="wording" value="${esc(s.form.wording ?? '')}" aria-label="${esc(W.wording)}" autocomplete="off"${s.sent ? ' disabled' : ''}></label>${s.sent ? '' : btn('edit:go', `${icon(GL.check)}<span>${esc(W.check)}</span>`, 'act primary')}</td></tr>` : '';
  return `<tr data-t="passage:${esc(p.id)}" class="${c ? 'is-changed' : ''}"><td>${what}</td><td><span class="lf-facts">${facts}</span></td><td class="lf-src">${esc(p.text)}</td><td class="lf-word">${wording}</td><td><span class="lf-tags">${route}${edit}</span></td></tr>${form}`;
}

/** A screen: the client beside its units, the open unit's passages, and the review's actions. @param {any} D @param {any} s */
function screenWork(D, s) {
  const W = D.surface.page, inv = invOf(D, s), w = workOf(D, s), cands = candsOf(D, s), n = Object.keys(cands).length;
  const counts = `<div class="tiles lf-counts">${tile('blue', GL.passages, W.counts.passages, inv.passages.length, '', W.unitsAbout)}${tile('plain', GL.units, W.counts.units, inv.units.length, '', W.unitsAbout)}${n ? tile('violet', GL.changed, W.counts.changed, n, '', revOf(D, s).says) + tile('ok', GL.kept, W.counts.kept, inv.passages.length - n, '', revOf(D, s).kept.why) : ''}</div>`;
  const units = inv.units.map((/** @type {any} */ u) => {
    const changed = u.passages.filter((/** @type {any} */ p) => /** @type {any} */ (cands)[p.id]).length;
    return `<button type="button" class="tile lf-unit tone-${changed ? 'violet' : 'plain'}${s.unit === u.id ? ' on' : ''}" data-t="unit:${esc(u.id)}">${icon(u.glyph)}<span class="tile-l">${esc(u.title)}</span><span class="tile-s">${esc(u.passages.length)}${changed ? ` · ${changed} ✎` : ''}</span><span class="pop" role="tooltip"><b>${esc(u.title)}</b><span>${esc(u.question)}</span></span></button>`;
  }).join('');
  const unit = inv.units.find((/** @type {any} */ u) => u.id === s.unit);
  const table = unit ? lens('plain', unit.glyph, unit.title, unit.question, `<table class="lk-table lf-table"><thead><tr>${W.cols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${unit.passages.map((/** @type {any} */ p) => passageRow(D, s, p)).join('')}</tbody></table>`) : `<p class="ed-note">${icon(GL.pick)}<span>${esc(W.pick)}</span></p>`;
  const acts = [];
  if (reviewing(D, s)) acts.push(btn('preview', `${icon(s.preview ? GL.previewOff : GL.preview)}<span>${esc(s.preview ? W.previewOff : W.preview)}</span>`, `act${s.preview ? ' on' : ''}`));
  if (reviewing(D, s) && s.preview && !s.approved.includes(w.revision)) acts.push(btn('approve:screen', `${icon(GL.approve)}<span>${esc(W.approve)}</span>`, 'act primary'));
  if (s.approved.includes(w.revision) && reviewing(D, s)) acts.push(`<span class="rp-done">${icon(GL.approved)}${esc(W.approved)}</span>`);
  if (s.approved.includes(w.revision) && !s.published.includes(w.revision)) acts.push(btn('publish', `${icon(GL.publish)}<span>${esc(fill(W.publish, { n: w.revision }))}</span>`, 'act primary'));
  if (s.published.includes(w.revision)) acts.push(`<span class="rp-done">${icon(GL.published)}${esc(fill(W.published, { n: w.revision }))}</span>`);
  return lens('blue', inv.glyph, inv.title, fill(W.line, { passages: inv.passages.length, units: inv.units.length, design: inv.design }), `${counts}<h4 class="lf-h">${icon(GL.units)}<span>${esc(W.units)}</span></h4><div class="tiles lf-units">${units}</div>${table}${acts.length ? `<div class="opts lf-acts">${acts.join('')}</div>` : ''}`);
}

/** Publications: the screen's manifest, every revision published and its receipt. @param {any} D @param {any} s */
function manifestWork(D, s) {
  const W = D.surface.publications, inv = invOf(D, s), cat = catOf(D, s);
  const rows = cat.revisions.filter((/** @type {any} */ r) => s.published.includes(r.n)).map((/** @type {any} */ r) => {
    const b = D.bundles[inv.id][r.n], rc = D.work[r.scene].receipt;
    const says = fill(W.receiptSays, { passages: inv.passages.length, changed: Object.keys(r.changes).length, moments: rc.moments.length, frontier: rc.calls.frontier, typesafe: rc.calls.typesafe, deployments: rc.deployments });
    const sel = r.n === s.selected ? `<span class="rp-done">${icon(GL.selected)}${esc(W.selected)}</span>` : btn(`select:${r.n}`, `${icon(GL.select)}<span>${esc(W.select)}</span>`, 'act', fill(W.selectFull, { n: r.n }));
    return `<tr class="${r.n === s.selected ? 'is-selected' : ''}"><td><b>${esc(r.n)}</b><br><small>${esc(r.approved.by)} · ${esc(r.approved.at.slice(0, 16).replace('T', ' '))}</small></td><td>${esc(Object.keys(r.changes).length)} · <small>${esc(r.says)}</small></td><td><span class="lf-tags">${guide(GL.digest, b.digest.slice(7, 19) + '…', `${b.digest} · ${b.bytes} B · ${fill(W.stored, { at: b.at })}`, 'icon-only')}${guide(GL.receipt, W.receipt, says, 'icon-only', `receipt:${r.n}`)}</span></td><td>${sel}</td></tr>`;
  }).join('');
  return lens('cyan', GL.publish, fill(W.head, { title: inv.title, locale: cat.locale }), W.line, rows ? `<table class="lk-table lf-table"><thead><tr>${W.cols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>` : `<p class="ed-note">${icon(GL.none)}<span>${esc(W.none)}</span></p>`);
}

/** The run: the capability's circuit drawn from its SEJ, lit by its fixture run, and what a clicked part holds. @param {any} D @param {any} s */
function runHtml(D, s) {
  if (!s.run) return '';
  const W = D.surface.run, cap = s.run.capability, c = circuitOf(D, cap), r = D.runs[`${cap}#${s.run.example}`];
  const E = { circuits: { [cap]: c.doc }, roles: c.roles };
  const lights = lightsOf(E, D.cm, cap, { steps: r.steps, outcome: { id: r.outcome, classification: r.classification }, kernel: r.kernel }, null, { kernel: D.profiles.kernel });
  const sel = s.sel && c.lay.parts.some((/** @type {any} */ x) => x.t === s.sel) ? s.sel : null;
  const related = sel ? new Set([sel, ...c.lay.wires.filter((/** @type {any} */ x) => x.from === sel || x.to === sel).flatMap((/** @type {any} */ x) => [x.from, x.to])]) : new Set();
  const svg = drawCircuit(c.lay, { D: D.cm, c: c.doc, cap, sel, related, lights, lit: false }).replace(/data-t="([^"]+)"/g, (_, t) => `data-t="part:${t}"`);
  const end = guide(r.classification === 'success' ? GL.checkCircle : GL.refused, fill(W.outcome, { outcome: r.outcome }), W.holds, `lf-end tone-${r.classification === 'success' ? 'ok' : 'red'}`);
  // The camera's bar, circuit maintenance's: its controls in order, each its glyph (look.json camera); the browser moves the camera (js/mount.js).
  const bar = `<div class="cam lf-cam">${D.look.camera.controls.map((/** @type {string} */ k) => btn(`cam:${k}`, `${icon(k)}<span class="sr">${esc(W.cam[k])}</span>`, 'tb icon-only', W.cam[k])).join('')}</div>`;
  const canvas = `<div class="lf-canvas" data-drawing="${esc(cap)}" style="--lf-aspect: ${c.lay.w} / ${c.lay.h}; --lf-least: ${D.look.camera.canvas.least}px; --lf-most: ${D.look.camera.canvas.most * 100}vh" role="figure" aria-label="${esc(`${cap} · ${W.canvas}`)}">${svg}</div>`;
  return lens('violet', GL.route, `${W.head} · ${cap}`, fill(W.line, { capability: cap, example: s.run.example }), `<div class="lf-runh">${end}${bar}</div>${canvas}${sel ? revealHtml(D, s, cap, sel) : ''}`, 'lf-run');
}

/** The kernel that resolves a provider: its profile's, else the run's through the generic capability invocation. @param {any} D @param {string} id */
function kernelNote(D, id) {
  const W = D.surface.run, k = kernelOfProvider(D.cm.kernels, id, D.profiles.kernel), p = D.cm.kernels.profiles[id];
  if (!k) return '';
  const word = D.cm.kernels.kernels.find((/** @type {any} */ x) => x.id === k.kernel)?.word ?? k.kernel;
  return p ? `<p class="rp-proof">${icon(GL.profile)}<span><b>${esc(fill(W.profile, { kernel: word }))}</b> · ${esc(p.runtime)} · ${esc(p.entry.module)}#${esc(p.entry.export)}${p.digest ? ` · ${esc(p.digest.slice(0, 19))}…` : ''}${p.says ? `<br>${esc(p.says)}` : ''}</span></p>`
    : `<p class="rp-proof">${icon(GL.generic)}<span>${esc(fill(W.generic, { kernel: word }))}</span></p>`;
}

/** What a clicked part holds: its expression, the provider it calls with its contracts and its kernel, linked to its piece of the spec. @param {any} D @param {any} s @param {string} cap @param {string} sel */
function revealHtml(D, s, cap, sel) {
  const W = D.surface.run, src = D.capabilities[cap], { doc } = circuitOf(D, cap), [kind, ...rest] = sel.split(':'), id = rest.join(':');
  let body = '';
  if (kind === 'operation') {
    const step = src.steps.find((/** @type {any} */ x) => x.name === id || `${x.name}-request` === id);
    const r = revealOfDoc(doc, sel);
    body = (step?.when ? `<p class="lf-q">${esc(W.when)}</p>${json(D, step.when)}` : '') + json(D, r?.expression ?? step?.expression ?? null);
    if (step?.role) body += `<p class="rp-proof">${icon(GL.role)}<span><b>${esc(W.role)}</b> ${esc(modelName(D, step.role.selection))} · ${esc(step.role.instructions ?? '')}</span></p>`;
    if (step?.provider) body += kernelNote(D, step.provider);
  } else if (kind === 'provider') {
    const own = (src.providers ?? []).find((/** @type {any} */ p) => p.id === id), capb = D.capabilities[id];
    const request = own?.request ?? (capb ? { type: 'object', properties: Object.fromEntries(capb.given.map((/** @type {any} */ g) => [g.name, g.schema])) } : null), answer = own?.answer ?? capb?.answer ?? null;
    body = (capb ? `<p class="ed-note">${icon(GL.capability)}<span>${esc(W.capability)}</span></p>` : '') + (request ? `<p class="lf-q">${esc(W.request)}</p>${json(D, request)}` : '') + (answer ? `<p class="lf-q">${esc(W.answer)}</p>${json(D, answer)}` : '') + kernelNote(D, id);
  } else if (kind === 'kernel') {
    const k = D.cm.kernels.kernels.find((/** @type {any} */ x) => x.id === id);
    const on = [...new Set(src.steps.filter((/** @type {any} */ x) => x.provider).map((/** @type {any} */ x) => x.provider))].filter((p) => kernelOfProvider(D.cm.kernels, p, D.profiles.kernel)?.kernel === id);
    body = json(D, { kernel: k, providers: Object.fromEntries(on.map((p) => [p, D.cm.kernels.profiles[p] ?? { through: 'generic-capability-invocation' }])) });
  } else if (kind === 'model') {
    const step = src.steps.find((/** @type {any} */ x) => x.name === id);
    body = json(D, step?.role ?? null);
  } else if (kind === 'variant') {
    body = json(D, (src.outcomes ?? []).find((/** @type {any} */ o) => o.id === id) ?? null);
  } else {
    const r = revealOfDoc(doc, sel);
    body = json(D, r?.expression ?? src.given);
  }
  const spec = kind === 'kernel' ? null : specOfPart(src.feature ?? null, sel);
  const linked = linkedRevealHtmlOf(spec, `<div class="lf-sejof">${body}</div>`, { D: D.cm, W: D.cm.panels.feature, paint: (/** @type {string} */ l, /** @type {string} */ t) => paint(D, l, t), icon });
  return `<div class="lf-reveal"><header>${icon(GL.reveal)}<b>${esc(W.reveal)}</b><small>${esc(cap)} · ${esc(sel)}</small><span class="opts">${btn('close', `${icon(GL.close)}<span>${esc(W.close)}</span>`, 'act')}</span></header>${labelled(linked)}</div>`;
}

/** Every cell of a drawn table carries its column's head (data-h), so a narrow box can stack a row as head and value. @param {string} html */
function labelled(html) {
  return html.replace(/<table class="lk-table[^"]*">[\s\S]*?<\/table>/g, (t) => {
    const heads = [...(t.match(/<thead>[\s\S]*?<\/thead>/)?.[0] ?? '').matchAll(/<th>([\s\S]*?)<\/th>/g)].map((m) => m[1].replace(/<[^>]+>/g, ''));
    return t.replace(/<tr>([\s\S]*?)<\/tr>/g, (row, cells) => { let i = 0; return `<tr>${cells.replace(/<td>/g, () => `<td data-h="${heads[i++] ?? ''}">`)}</tr>`; });
  });
}

/** Rules: the checks, the routes, and each rule drafted or kept with its fixtures. @param {any} D @param {any} s */
function rulesPage(D, s) {
  const W = D.surface.rules;
  const checks = D.rules.checks.map((/** @type {any} */ c) => tile('blue', c.glyph, c.label, '', c.by, c.says, `check:${c.id}`)).join('');
  const routes = D.rules.routes.map((/** @type {any} */ r) => tile(r.model ? 'violet' : 'ok', r.glyph, r.label, '', r.calls, `${r.about}${r.model ? ` · ${modelName(D, r.model)}` : ''}`, `route:${r.id}`)).join('');
  const qualified = Object.entries(D.rules.qualified).map(([m, fams]) => `<p class="rp-proof">${icon(GL.checkAsk)}<span><b>${esc(modelName(D, m))}</b> · ${esc(/** @type {string[]} */ (fams).length ? /** @type {string[]} */ (fams).join(', ') : W.notQualified)}</span></p>`).join('');
  const drafted = draftedOf(D, s);
  const rules = drafted.map((id) => {
    const r = D.rules.rules.find((/** @type {any} */ x) => x.id === id), kept = s.kept.includes(id), open = s.open?.kind === 'rule' && s.open.id === id;
    const inv = Object.values(D.inventories).find((/** @type {any} */ i) => i.passages.some((/** @type {any} */ p) => r.from.includes(p.id)));
    const fixtures = r.fixtures.map((/** @type {any} */ f, /** @type {number} */ i) => {
      const p = inv.passages.find((/** @type {any} */ x) => x.id === f.passage), got = heldBy(r, p, f.text), ok = got.holds === f.holds && applies(r, p.unit, p.role);
      return `<li class="rp-item lf-fx${f.holds ? '' : ' must-fail'}" data-t="fixture:${esc(id)}:${i}" tabindex="0"><span class="lf-tags">${guide(got.holds ? GL.holds : GL.fails, got.holds ? W.holds : W.fails, got.found.length ? got.found.join(', ') : (f.why ?? ''), `icon-only tone-${ok ? (got.holds ? 'ok' : 'red') : 'amber'}`)}${f.heldOut ? guide(GL.heldOut, W.heldOut, '', 'icon-only tone-violet') : ''}</span><span class="lf-fxt"><b>${esc(f.text)}</b><small><code>${esc(f.passage)}</code> · ${esc(W.expected)} ${esc(f.holds ? W.holds : W.fails)}${f.why ? ` · ${esc(f.why)}` : ''}</small></span></li>`;
    }).join('');
    const implies = r.implies.map((/** @type {any} */ x) => `<tr><td><code>${esc(x.fact)}</code></td><td>${x.words.map((/** @type {string} */ w) => `<span class="lf-word-tag">${esc(w)}</span>`).join(' ')}</td></tr>`).join('');
    return `<li class="rp-item lf-rule${open ? ' is-open' : ''}">${btn(`rule:${id}`, `${icon(r.glyph)}<span class="lf-says"><b>${esc(r.title)}</b><small>${esc(r.says)}</small></span><span class="lf-st tone-${kept ? 'ok' : 'amber'}">${icon(kept ? GL.checkCircle : GL.drafted)}${esc(kept ? W.kept : W.drafted)} · ${esc(fill(W.revision, { n: r.revision }))}</span>`, 'lf-rowb')}`
      + `<p class="rp-proof">${icon(GL.family)}<span><b>${esc(W.family)}</b> ${esc(r.family)} · ${esc(r.applies.units.join(', '))} · ${esc(r.applies.roles.join(', '))}</span></p>`
      + `<h4>${icon(GL.implies)}<span>${esc(W.implies)}</span></h4><table class="lk-table lf-table">${implies}</table>`
      + `<p class="rp-proof">${icon(GL.from)}<span><b>${esc(W.from)}</b> ${r.from.map((/** @type {string} */ x) => `<code>${esc(x)}</code>`).join(' ')}</span></p>`
      + `<h4>${icon(GL.fixtures)}<span>${esc(W.fixtures)}</span></h4><ol class="rp-list">${fixtures}</ol>`
      + (kept ? '' : `<span class="opts">${btn(`keep:${id}`, `${icon(GL.check)}<span>${esc(fill(W.keep, { n: r.revision }))}</span>`, 'act primary')}</span>`) + `</li>`;
  }).join('');
  return `<div class="lf-page lf-rules">${lens('blue', GL.checks, W.checks, W.checksAbout, `<div class="tiles">${checks}</div>`)}${lens('ok', GL.routes, W.routes, W.routesAbout, `<div class="tiles">${routes}</div>${qualified}`)}${lens('violet', GL.rules, W.rules, W.rulesAbout, rules ? `<ol class="rp-list">${rules}</ol>` : `<p class="ed-note">${icon(GL.none)}<span>${esc(W.none)}</span></p>`)}</div>`;
}

/** The page in the stage. @param {any} D @param {any} s */
function page(D, s) {
  if (s.view === 'screens') return screensPage(D, s);
  if (s.view === 'rules') return rulesPage(D, s);
  return `<div class="lf-page lf-split">${clientHtml(D, s)}<div class="lf-work">${s.view === 'files' ? screenWork(D, s) : manifestWork(D, s)}${runHtml(D, s)}</div></div>`;
}

// ------------------------------------------------------------------ the dock: the agent's, working words

/** What a turn shows, whole. @param {any} D @param {any} s @param {any} x */
function showHtml(D, s, x) {
  const W = D.surface.dock, inv = invOf(D, s), rev = revOf(D, s), w = workOf(D, s);
  if (x.kind === 'counts') {
    const v = { passages: inv.passages.length, units: inv.units.length, pinned: inv.passages.filter((/** @type {any} */ p) => p.held).length, facts: inv.facts.length };
    return `<div class="tiles lf-dtiles">${Object.entries(W.counts).map(([k, l]) => tile(k === 'pinned' ? 'ok' : 'blue', k === 'pinned' ? GL.digest : k === 'facts' ? GL.meaning : k === 'units' ? GL.list : GL.rows, /** @type {string} */ (l), /** @type {any} */ (v)[k], '', W.countsAbout[k], `count:${k}`)).join('')}</div>`;
  }
  if (x.kind === 'routes') return `<div class="lf-routes">${Object.entries(x.counts).map(([k, n]) => routeGuide(D, k, ` · ${fill(W.calls, { n })}`, `route:${k}`)).join('')}</div>`;
  if (x.kind === 'proposals') return `<ol class="rp-list">${Object.entries(rev.changes).map(([id, c]) => { const p = passageOf(D, s, id); return `<li class="rp-item lf-prop" data-t="proposal:${esc(id)}" tabindex="0"><code>${esc(id)}</code><span><s>${esc(p.text)}</s></span><span class="lf-new">${esc(/** @type {any} */ (c).text)}</span><small>${esc(/** @type {any} */ (c).why)}</small></li>`; }).join('')}</ol>`;
  if (x.kind === 'refusals') return `<ol class="rp-list">${Object.entries(rev.changes).filter(([, c]) => /** @type {any} */ (c).alternatives).map(([id, c]) => /** @type {any} */ (c).alternatives.map((/** @type {any} */ a) => { const chk = D.rules.checks.find((/** @type {any} */ k) => k.id === a.refused.check), open = s.open?.kind === 'refusal' && s.open.id === id; return `<li class="rp-item lf-ref${open ? ' is-open' : ''}">${btn(`refusal:${id}`, `${icon(GL.refused)}<span class="lf-says"><s>${esc(a.text)}</s><small><code>${esc(id)}</code> · ${esc(fill(W.refusedBy, { check: chk.label }))}</small></span>`, 'lf-rowb')}${open ? `<p class="ed-note">${icon(chk.glyph)}<span>${esc(a.refused.found)}</span></p><p class="rp-proof">${icon(GL.sentBack)}<span>${esc(W.sentBack)}</span></p>` : ''}</li>`; }).join('')).join('')}</ol>`;
  if (x.kind === 'rule') { const r = D.rules.rules.find((/** @type {any} */ y) => y.id === x.rule); return `<div class="rp-item">${btn(`rule:${r.id}`, `${icon(r.glyph)}<span class="lf-says"><b>${esc(r.title)}</b><small>${esc(r.says)}</small></span>`, 'lf-rowb')}</div>`; }
  if (x.kind === 'fixtures') {
    const r = D.rules.rules.find((/** @type {any} */ y) => y.id === x.rule);
    return `<ol class="rp-list">${r.fixtures.map((/** @type {any} */ f, /** @type {number} */ i) => { const got = heldBy(r, passageOf(D, s, f.passage), f.text); return `<li class="rp-item lf-fx" data-t="fixture:${esc(r.id)}:${i}" tabindex="0"><span class="lf-tags">${guide(got.holds ? GL.holds : GL.fails, got.holds ? D.surface.rules.holds : D.surface.rules.fails, got.found.join(', ') || (f.why ?? ''), `icon-only tone-${got.holds ? 'ok' : 'red'}`)}${f.heldOut ? guide(GL.heldOut, D.surface.rules.heldOut, '', 'icon-only tone-violet') : ''}</span><span class="lf-fxt"><b>${esc(f.text)}</b><small><code>${esc(f.passage)}</code></small></span></li>`; }).join('')}</ol>`;
  }
  if (x.kind === 'moments') return `<div class="lf-routes">${w.receipt.moments.map((/** @type {string} */ m) => { const M = inv.moments.find((/** @type {any} */ y) => y.id === m); return guide(s.seen.includes(m) ? GL.checkCircle : M.glyph, M.title, `${W.seen} · ${M.about}`, `tone-${s.seen.includes(m) ? 'ok' : 'plain'}`, `seen:${m}`); }).join('')}</div>`;
  if (x.kind === 'need') { const n = D.needs.find((/** @type {any} */ y) => y.id === x.need); return `<span class="chips lf-g"><span class="chip tone-violet" tabindex="0" data-t="need:${esc(n.id)}">${icon(GL.need)}<span class="chip-w">${esc(W.need)}: ${esc(n.title)}</span><span class="pop" role="tooltip"><b>${esc(n.title)}</b><span>${esc(n.what)}</span></span></span></span>`; }
  if (x.kind === 'checks') return `<div class="lf-routes">${D.rules.checks.map((/** @type {any} */ c) => guide(GL.checkCircle, c.label, c.says, 'tone-ok', `check:${c.id}`)).join('')}</div>`;
  if (x.kind === 'tally') {
    const v = { publications: s.published.length, selections: s.selects.length, calls: w.receipt.calls.frontier + w.receipt.calls.typesafe, deployments: w.receipt.deployments };
    return `<div class="tiles lf-dtiles">${Object.entries(W.tally).map(([k, l]) => tile(k === 'selections' || k === 'publications' ? 'blue' : 'ok', k === 'selections' ? GL.restoration : k === 'publications' ? GL.publish : k === 'calls' ? GL.sparkle : GL.assembly, /** @type {string} */ (l), /** @type {any} */ (v)[k], '', W.tallyAbout[k], `tally:${k}`)).join('')}</div>`;
  }
  return '';
}

/** @param {any} D @param {any} s */
function dock(D, s) {
  const W = D.surface.dock, w = workOf(D, s);
  const head = `<header>${icon(GL.sparkle)}<div><b>${esc(W.title)}</b><small>${esc(W.mode)}</small></div>${btn('agent', icon(GL.close), 'tb icon-only', D.shell.dock.label)}</header>`;
  if (!s.asked) return `<aside class="ag-dock lf-dock" aria-label="${esc(D.shell.dock.label)}">${head}<p class="ed-note">${icon(GL.info)}<span>${esc(W.about)}</span></p><textarea class="lf-ask" data-t="input:ask" data-form="ask" rows="3" placeholder="${esc(W.ask)}">${esc(s.form.ask ?? '')}</textarea><span class="opts">${btn('ask:go', `${icon(GL.send)}<span>${esc(W.send)}</span>`, 'act primary')}</span></aside>`;
  const asked = s.sent ? fill(W.edited, { passage: s.editing, text: s.form.wording ?? '' }) : s.form.ask ?? w.ask ?? '';
  const turns = takenOf(D, s).map((/** @type {any} */ t) => {
    const r = t.run ? D.runs[`${t.run.capability}#${t.run.example}`] : null;
    const ran = r ? `<p class="rp-proof">${icon(GL.run)}<span>${esc(fill(W.run, { capability: t.run.capability, example: t.run.example }))} · <b class="tone-${r.classification === 'success' ? 'ok' : 'red'} lf-out">${esc(r.outcome)}</b></span></p>` : '';
    return `<li class="rp-item lf-turn"><div class="lf-row">${icon(t.glyph)}<span>${esc(t.says)}</span></div>${ran}${(t.shows ?? []).map((/** @type {any} */ x) => showHtml(D, s, x)).join('')}</li>`;
  }).join('');
  const rc = w.receipt;
  const closing = s.done ? `<p class="ag-clean lf-done">${icon(GL.closed)}<span><b>${esc(W.closed)}</b> ${esc(fill(W.summary, { revision: w.revision, screen: invOf(D, s).title, moments: rc.moments.length, frontier: rc.calls.frontier, typesafe: rc.calls.typesafe, deployments: rc.deployments }))}</span></p>`
    : complete(D, s) ? `<span class="opts">${btn('done', `${icon(GL.done)}<span>${esc(W.done)}</span>`, 'act primary')}</span>` : '';
  return `<aside class="ag-dock lf-dock" aria-label="${esc(D.shell.dock.label)}">${head}<div class="rp-item lf-you"><small>${esc(W.you)}</small><span>${esc(asked)}</span></div><ol class="rp-list">${turns}</ol>${closing}</aside>`;
}

/** The whole page but the client's own page, which the browser frames in .lf-held. @param {any} D @param {any} s */
export function shellHtml(D, s) {
  return `<div id="lf" class="app lf-app">${top(D, s)}${viewbar(D, s)}<main class="stage lf-stage${s.dock ? ' has-dock' : ''}">${page(D, s)}${s.dock ? dock(D, s) : ''}</main></div>`;
}
