// @ts-check
/**
 * The API catalogue maintenance screens: their state, the one step every command goes through (a person's click and a scene's are the same
 * command, read from the part's data-cmd), and the markup each state draws. Narrow and deep: the catalogue opens on its own circuits, its
 * generations, its commands and its host; any of them opens one level deeper, lit with what it touches, its lens beneath; a command opens
 * on its scenario circuit, drawn by the circuit maintenance design's own engine. Below them, the engineering the platform runs on, each area
 * one level deeper (js/areas.js): its SQL, its infrastructure, its credentials, its declarations and its releases, every change to them made
 * here, and Google Cloud, the platform sfx-api runs on, managed for scale on one canvas of its own (js/gcp-draw.js). Pure: the prototype renders it, the review page draws screens from it, and scripts/check.mjs replays every scene through it.
 */
import { drawCircuit, esc } from '../../circuit-maintenance/js/draw.js';
import { layoutCircuit } from '../../circuit-maintenance/js/layout.js';
import { lightsOf } from '../../circuit-maintenance/js/lights.js';
import { fill, live } from '../../circuit-maintenance/js/model.js';
import { btn, icon } from '../../circuit-maintenance/js/lens.js';
import { popupOf as enginePopupOf } from '../../circuit-maintenance/js/app.js';
import { drawCatalogue } from './canvas.js';
import { activate, activeOf, addCommand, catalogueOf, commandOf, edit, findingsOf, genOf, publish, stateOf, tryOf } from './model.js';
import { trackOf } from './sej-view.js';
import { catalogPopupOf, cmdKey, commitOf, formOf, lensOf, partOf } from './lens.js';
import { areaLensOf, areaOf, areaPopupOf, drawArea, engStep } from './areas.js';
import { drawGcp, gcpCrumbOf, gcpLensOf, gcpPopupOf, gcpStep, isGcp } from './gcp-draw.js';
import { drawEstimate, estimateCrumbOf, estimateLensOf, estimatePopupOf, estimateStep } from './estimate-draw.js';
import { gcpOf } from './gcp.js';
import { engineeringOf } from './engineering.js';
import { sqlOf, sqlStep, tabOf } from './sql.js';
import { drawSql } from './sql-draw.js';
import { consumerLensOf, consumerOf, consumerPopupOf, consumerStep, drawConsumer, makeOf } from './consumer.js';
import { specOf, specPopOf } from './declare-draw.js';
import { drawVault, isVault, vaultLensOf, vaultStep } from './vault.js';
import { repairDockOf, repairsPanelOf, repairStep } from './dock.js';
import { crumbOf, drawPublishing, publishingLensOf, publishingPopupOf, publishingStep } from './publishing-draw.js';
import { publishingOf } from './publishing.js';
import { drawReadiness, readinessCrumbOf, readinessLensOf, readinessPopupOf, readinessStep } from './readiness-draw.js';
import { readinessOf } from './readiness.js';
import GL from '../data/glyphs.json' with { type: 'json' };

/** The state a scene (or the prototype) starts from. @param {any} D @param {any} [start] */
export function initial(D, start = {}) {
  /** @type {any} */
  const S = { view: 'catalogue', cap: null, area: null, wb: null, sel: null, editor: null, panel: null, form: {}, changes: [], found: [], decl: [], ran: null, authored: {}, consumer: Object.keys(D.consumers)[0] ?? null, run: null, toast: null, n: 0, framed: !!start.framed, ...catalogueOf(D), X: engineeringOf(D), G: gcpOf(D), Q: sqlOf(D, start.ui) };
  if (start.cap) { S.view = 'circuit'; S.cap = start.cap; }
  if (start.area) { S.view = 'area'; S.area = start.area; }
  if (start.consumer) { S.view = 'consumer'; S.consumer = start.consumer; }
  if (start.sel) S.sel = start.sel;
  // A publishing scene starts on the catalogue as its store keeps it, at the generation it names.
  S.P = start.basis ? publishingOf(D, start) : null;
  if (start.basis) S.view = 'publish';
  // A readiness scene starts on the readiness process, nothing translated yet.
  if (start.ready) { S.view = 'ready'; S.Y = readinessOf(D); }
  if (start.sql) return sqlStep(S, { sql: start.sql }, D);
  return S;
}

/** An editor opened on the command a state is on. @param {any} S @param {any} D @param {string} id */
function openEditor(S, D, id) {
  const key = id === 'new' ? null : cmdKey(S);
  if (id !== 'new' && !key) return S;
  // A new command is the catalogue's, from wherever the top bar's New command is pressed: its editor opens in the catalogue's lens.
  const where = id === 'new' && S.view !== 'catalogue' && S.view !== 'circuit' ? { view: 'catalogue', area: null, sel: null } : {};
  return { ...S, ...where, editor: { id, key }, panel: null, form: formOf(S, D, id, key) };
}

/**
 * One command. Returns the next state; never touches the page.
 * @param {any} S @param {any} c @param {any} D
 */
export function step(S, c, D) {
  // The page's clock moving a running query on, and the caret moving, keep what the screen says.
  if (c.tick != null || c.finish || c.caret) return sqlStep(S, c, D) ?? S;
  const T = { ...S, toast: null, fx: null, n: S.n + 1 };
  // The repair agent's dock, on every view (js/dock.js); a finding's own repair (Google Cloud's) names it by its id.
  if (c.repair && typeof c.repair === 'object') return repairStep(S, T, D, c.repair);
  const Tw = D.surface.toasts, refresh = D.catalogue.host.store.refreshSeconds;
  // Readiness before publication (js/readiness-draw.js).
  const rd = readinessStep(T, c, D);
  if (rd) return rd;
  // Publishing, as the catalogue's store keeps it (js/publishing-draw.js).
  const pb = publishingStep(T, c, D);
  if (pb) return pb;
  const q = sqlStep(T, c, D);
  if (q) return q;
  const k = consumerStep(T, c, D, S);
  if (k) return k;
  const es = estimateStep(T, c, D);
  if (es) return es;
  const g = gcpStep(T, c, D);
  if (g) return g;
  const v = vaultStep(T, c, D);
  if (v) return v;
  const e = engStep(T, c, D);
  if (e) return e;
  if (c.go === 'catalogue') return { ...T, view: 'catalogue', sel: S.view === 'circuit' && commandOf(S.E, S.cap) ? `command:${S.cap}` : S.view === 'catalogue' ? S.sel : null, editor: null, panel: null, form: {} };
  if (c.go === 'circuit') { const cap = cmdKey(S) ?? S.cap; return cap ? step(S, { open: cap }, D) : T; }
  if (c.open) return { ...T, view: 'circuit', cap: c.open, sel: null, editor: null, panel: null, form: {} };
  if (c.sel !== undefined) return { ...T, sel: c.sel, editor: null, panel: null, form: {} };
  if (c.panel !== undefined) return { ...T, panel: c.panel === S.panel ? null : c.panel, editor: null, form: {} };
  if (c.edit) return openEditor(T, D, c.edit);
  if (c.up) {
    if (S.editor) return { ...T, editor: null, form: {} };
    if (S.panel) return { ...T, panel: null };
    if ((S.view === 'circuit' || S.view === 'area') && S.sel) return { ...T, sel: null, form: {} };
    if (S.view === 'circuit' || S.view === 'area') return step(S, { go: 'catalogue' }, D);
    if (S.sel) return { ...T, sel: null };
    return T;
  }
  if (c.act) {
    const A = D.surface.lens.actions[c.act];
    if (!A) return T;
    if (c.act === 'back') return step(S, { go: 'catalogue' }, D);
    if (c.act === 'try') {
      const id = cmdKey(S);
      if (!id) return T;
      const result = tryOf(S, D, id);
      return { ...T, view: 'circuit', cap: id, sel: null, editor: null, panel: null, run: { cap: id, result, n: (S.run?.n ?? 0) + 1 }, toast: fill(Tw.ran, { id, outcome: result.outcome.id }) };
    }
    if (c.act === 'publish') {
      if (!S.changes.length && !S.found.length && !S.decl.length) return T;
      const next = publish(T, D);
      const { g, ...rest } = next;
      return { ...rest, view: 'catalogue', sel: `gen:${g.id}`, panel: null, editor: null, form: {}, toast: fill(Tw.published, { id: g.id }) };
    }
    if (c.act === 'activate' || c.act === 'rollback' || c.act === 'forward') {
      const id = partOf(S.sel).key;
      if (!genOf(S, id)) return T;
      const next = activate(T, D, id);
      const { v, ...rest } = next;
      const word = !v.ok ? fill(Tw.refused, { id, code: v.refusals[0].code }) : c.act === 'rollback' ? fill(Tw.rolledBack, { id, refresh }) : fill(Tw.activated, { id, refresh });
      return { ...rest, toast: word };
    }
    if (A.editor) return openEditor(T, D, A.editor);
    return T;
  }
  if (c.opt) return { ...T, form: trackOf(S.form, { [c.opt.name]: c.opt.value }, true) };
  if (c.form) return { ...T, form: trackOf(S.form, c.form, false) };
  if (c.cancel) return { ...T, editor: null, form: {} };
  if (c.commit) {
    const r = commitOf(S, D);
    const next = r.add ? addCommand(T, D, r.add) : edit(T, r.edits, D);
    return { ...next, editor: null, form: {}, sel: r.sel, view: r.add ? 'catalogue' : S.view, toast: fill(Tw.staged, { n: next.changes.length }) };
  }
  return T;
}

/** The parts of a circuit lit with the open one: an operation with its slot and providers, a slot or provider with the operations through it. @param {any} c @param {string} sel */
function relatedOf(c, sel) {
  const { kind, key } = partOf(sel);
  const rel = new Set([sel]);
  const add = (/** @type {any} */ op) => { rel.add(`operation:${op.name}`); if (op.slot) rel.add(`slot:${op.slot}`); for (const p of [op.provider, op.calls]) if (p) rel.add(`provider:${p}`); };
  for (const op of (c.operations ?? []).filter(live)) if ((kind === 'operation' && op.name === key) || (kind === 'slot' && op.slot === key) || (kind === 'provider' && (op.provider === key || op.calls === key))) add(op);
  if (kind === 'field' || kind === 'given') { rel.add('given'); for (const f of c.given?.fields ?? []) rel.add(`field:${f.name}`); }
  if (kind === 'variant' || kind === 'then') { rel.add('then'); for (const v of c.then?.variants ?? []) rel.add(`variant:${v.id}`); }
  return rel;
}

/** A command's circuit as drawn now, lit by its last try, by the circuit maintenance design's engine. @param {any} S @param {any} D */
export function circuitOf(S, D) {
  const c = S.E.circuits[S.cap];
  // Every circuit stands the runtime kernel that runs each provider over it (the circuit maintenance design's kernelOfProvider).
  const lay = layoutCircuit(c, [], D.engine.look.layout, { edit: false, kernels: D.engine.kernels });
  const r = S.run?.cap === S.cap ? S.run.result : null;
  const E = { ...S.E, roles: [] };
  const lights = r ? lightsOf(E, D.engine, S.cap, r, null) : new Map();
  const observed = r ? fill(D.engine.surface.circuit.observed, { id: r.outcome.id, n: r.steps.filter((/** @type {any} */ s) => s.result !== 'skip').length, of: r.steps.length }) : null;
  const svg = drawCircuit(lay, { D: D.engine, c, cap: S.cap, sel: S.sel, related: S.sel ? relatedOf(c, S.sel) : new Set(), findings: new Map(), lights, observed });
  return { lay, svg, lights };
}

/** The popup a part opens on hover or focus, with the tool a capability it names is offered as, from its spec. @param {any} S @param {any} D @param {string} t */
export const popupOf = (S, D, t) => popOf(S, D, t) + specPopOf(specOf(S, D, t.split(':').at(-1) ?? null));
/** @param {any} S @param {any} D @param {string} t */
function popOf(S, D, t) {
  if (S.view === 'area' && areaOf(D, S.area).kind === 'gcp') return gcpPopupOf(S, D, t);
  if (S.view === 'area' && areaOf(D, S.area).kind === 'estimate') return estimatePopupOf(S, D, t);
  if (S.view === 'area' || S.view === 'sql') return areaPopupOf(S, D, t);
  if (S.view === 'consumer') return consumerPopupOf(S, D, t);
  if (S.view === 'publish') return publishingPopupOf(S, D, t);
  if (S.view === 'ready') return readinessPopupOf(S, D, t);
  if (S.view === 'circuit') return enginePopupOf({ view: 'circuit', E: { ...S.E, roles: [] }, cap: S.cap, last: S.run?.cap === S.cap ? { [S.cap]: S.run.result } : {}, history: { estate: null } }, D.engine, t);
  return catalogPopupOf(S, D, t);
}

/**
 * The whole screen for one state, with what the step just played did to the SEJ (a scene's beat: js/scene.js stripAt) drawn at the head of
 * the lens, under that step's work. @param {any} S @param {any} D @param {string} [strip]
 */
export function view(S, D, strip = '') {
  const T = D.surface.top, V = D.surface.viewbar, K = D.kinds;
  const found = findingsOf(S.E, D);
  const { kind, key } = partOf(S.sel);
  // The trail: the catalogue, then what is open in it, or the command's circuit and the part open on it.
  const crumbs = [btn('crumb:catalogue', { go: 'catalogue' }, `${icon(GL.catalogue)}<span>${esc(T.catalogue)}</span>`, `crumb${S.view === 'catalogue' && !S.sel ? ' here' : ''}`)];
  if (S.view === 'catalogue' && S.sel) {
    const word = kind === 'gen' ? `${K.states[stateOf(S, genOf(S, key))].word} · ${key}` : kind === 'host' ? D.surface.catalogue.host[key ?? ''].word : kind === 'domain' ? K.domains[key ?? '']?.word ?? key : key;
    crumbs.push(`<span class="crumb here">${esc(word)}</span>`);
  }
  if (S.view === 'area') {
    const A = areaOf(D, S.area);
    if (A.within) { const O = areaOf(D, A.within); crumbs.push(btn('crumb:within', { area: A.within }, `${icon(O.glyph)}<span>${esc(O.word)}</span>`, 'crumb')); }
    crumbs.push(btn('crumb:area', { area: S.area }, `${icon(A.glyph)}<span>${esc(A.word)}</span>`, `crumb${!S.sel ? ' here' : ''}`));
    if (S.sel) crumbs.push(`<span class="crumb here">${esc(A.kind === 'gcp' ? gcpCrumbOf(S, D) : A.kind === 'estimate' ? estimateCrumbOf(S, D) : kind === 'res' ? (key ?? '').split('#')[1] : key ?? '')}</span>`);
  }
  if (S.view === 'sql') {
    crumbs.push(btn('crumb:sql', { sql: true }, `${icon(GL.sql)}<span>${esc(T.sql)}</span>`, `crumb${!tabOf(S) ? ' here' : ''}`));
    if (tabOf(S)) crumbs.push(`<span class="crumb here">${esc(tabOf(S).title)}</span>`);
  }
  if (S.view === 'consumer') {
    const C = consumerOf(S, D);
    crumbs.push(btn('crumb:consumer', { consumer: C.id }, `${icon(C.glyph)}<span>${esc(C.word)}</span>`, `crumb${!S.sel && !S.editor ? ' here' : ''}`));
    const word = kind === 'case' ? C.cases.find((/** @type {any} */ x) => x.id === key)?.title : kind === 'need' ? C.needs.find((/** @type {any} */ n) => n.id === key)?.word : S.editor?.make ? makeOf(C, S.editor.make)?.id : null;
    if (word) crumbs.push(`<span class="crumb here">${esc(word)}</span>`);
  }
  if (S.view === 'publish') {
    const Wp = D.surface.publishing;
    crumbs.push(btn('crumb:publish', { see: null }, `${icon(GL.publish)}<span>${esc(Wp.crumb)}</span>`, `crumb${!S.P.open ? ' here' : ''}`));
    if (S.P.open) crumbs.push(`<span class="crumb here">${esc(crumbOf(S, D))}</span>`);
  }
  if (S.view === 'ready') {
    const Wr = D.surface.readiness, word = readinessCrumbOf(S, D);
    crumbs.push(btn('crumb:ready', { ready: 'up' }, `${icon(Wr.glyph)}<span>${esc(Wr.crumb)}</span>`, `crumb${!word ? ' here' : ''}`));
    if (word) crumbs.push(`<span class="crumb here">${esc(word)}</span>`);
  }
  if (S.view === 'circuit') {
    crumbs.push(btn('crumb:circuit', { open: S.cap }, `${icon(commandOf(S.E, S.cap) ? K.kinds.command.glyph : D.engine.kinds.kinds.capability.glyph)}<span>${esc(S.cap)}</span>`, `crumb${!S.sel ? ' here' : ''}`));
    if (S.sel) crumbs.push(`<span class="crumb here">${esc(`${D.engine.kinds.kinds[kind ?? '']?.label ?? kind}${key ? ` · ${key}` : ''}`)}</span>`);
  }
  const refusing = found.some((f) => f.rule.refuses && S.changes.some((/** @type {any} */ ch) => ch.cap === f.key));
  const who = S.view === 'publish' ? D.publishing.people.find((/** @type {any} */ p) => p.id === S.P.person) : null;
  const person = who ? btn('top:person', { see: 'people' }, `${icon(who.glyph)}<span>${esc(fill(D.surface.publishing.person, { who: who.word }))}</span><span class="pop" role="tooltip"><b>${esc(D.surface.publishing.switchTo)}</b></span>`, `tb${S.P.open === 'people' ? ' on' : ''}`) : '';
  const top = `<header class="top">${S.framed ? '' : `<span class="brand">${icon(GL.brand)}<b>${esc(T.brand)}</b><span>${esc(T.product)}</span></span>`}<nav class="crumbs" aria-label="${esc(T.trail)}">${crumbs.join(`<i class="sep">${icon(GL.onward)}</i>`)}</nav><div class="top-acts">${person}${btn('top:sql', { sql: true }, `${icon(GL.sql)}<span>${esc(T.sql)}</span>`, `tb${S.view === 'sql' ? ' on' : ''}`)}${btn('top:agent', { repair: { open: 'toggle' } }, `${icon(GL.agent)}<span>${esc(T.agent)}</span>`, `tb${S.R?.open ? ' on' : ''}`)}${btn('top:new', { edit: 'new' }, `${icon(GL.add)}<span>${esc(T.new)}</span>`, 'tb')}${btn('top:changes', { panel: 'changes' }, `${icon(GL.changes)}<span>${esc(T.changes)}</span>${S.changes.length + S.found.length + S.decl.length + S.X.staged.length ? `<i class="count">${S.changes.length + S.found.length + S.decl.length + S.X.staged.length}</i>` : ''}`, `tb${S.panel === 'changes' ? ' on' : ''}`)}${btn('top:publish', { act: 'publish' }, `${icon(GL.publish)}<span>${esc(T.publish)}</span>`, 'tb primary', !(S.changes.length + S.found.length + S.decl.length) || refusing)}${S.framed ? '' : btn('top:theme', { theme: true }, `${icon(GL.theme)}<span class="sr">${esc(T.theme)}</span>`, 'tb icon-only')}</div></header>`;
  const cap = cmdKey(S) ?? (S.view === 'circuit' ? S.cap : null);
  // Engineering opens the area open (or the first that is neither SQL nor Google Cloud's); Google Cloud is a tab of its own.
  const gcp = S.view === 'area' && isGcp(D, S.area), vault = S.view === 'area' && isVault(D, S.area), plain = (/** @type {string} */ a) => D.kinds.areas[a].kind !== 'sql' && !isGcp(D, a) && !isVault(D, a);
  const safe = D.kinds.areas.order.find((/** @type {string} */ a) => isVault(D, a));
  const cloud = D.kinds.areas.order.find((/** @type {string} */ a) => D.kinds.areas[a].kind === 'gcp');
  const segs = [['catalogue', { go: 'catalogue' }, GL.catalogue, false, S.view === 'catalogue'], ['circuit', cap ? { open: cap } : { go: 'circuit' }, GL.circuit, !cap, S.view === 'circuit'], ['consumer', { consumer: S.consumer }, consumerOf(S, D)?.glyph ?? GL.consumer, !S.consumer, S.view === 'consumer'], ['area', { area: S.area && plain(S.area) ? S.area : D.kinds.areas.order.find(plain) }, D.surface.catalogue.rows.engineering.glyph, false, S.view === 'area' && !gcp && !vault], ['vault', { area: safe }, D.kinds.areas[safe].glyph, false, vault], ['gcp', { area: cloud }, D.kinds.areas[cloud].glyph, false, gcp], ['sql', { sql: true }, GL.sql, false, S.view === 'sql'], ['publish', { pub: 'view' }, GL.publish, false, S.view === 'publish'], ['ready', { ready: 'view' }, D.surface.readiness.glyph, false, S.view === 'ready']];
  const viewbar = `<div class="viewbar"><div class="seg" role="tablist">${segs.map(([id, c, g, off, here]) => btn(`view:${id}`, c, `${icon(/** @type {string} */ (g))}<span>${esc(id === 'publish' ? D.surface.publishing.seg : id === 'ready' ? D.surface.readiness.seg : V[/** @type {string} */ (id === 'area' ? 'engineering' : id)])}</span>`, `seg-b${here ? ' on' : ''}`, /** @type {boolean} */ (off))).join('')}</div><p class="hint">${esc(S.view === 'publish' ? D.surface.publishing.hint : S.view === 'ready' ? D.surface.readiness.hint : V.hints[gcp ? 'gcp' : vault ? 'vault' : S.view])}</p><div class="cam"${S.view === 'sql' ? ' hidden' : ''}>${[['zoom-out', GL.zoomOut], ['zoom-in', GL.zoomIn], ['fit', GL.fit], ['expand', GL.expand]].map(([k, g]) => btn(`cam:${k}`, { cam: k }, `${icon(g)}<span class="sr">${esc(V.cam[k])}</span>`, 'tb icon-only')).join('')}</div></div>`;
  if (S.view === 'sql') return `${S.Q.ui.full ? '' : `${top}${viewbar}`}<main class="stage v-sql${S.Q.ui.full ? ' is-full' : ''}${S.R?.open ? ' has-dock' : ''}"><div class="canvas" data-canvas="sql">${drawSql(S, D)}</div>${repairDockOf(S, D)}</main>${S.toast ? `<div class="toast" role="status">${icon(GL.checkCircle)}<span>${esc(S.toast)}</span></div>` : ''}`;
  const cloudy = S.view === 'area' && areaOf(D, S.area).kind === 'gcp', costed = S.view === 'area' && areaOf(D, S.area).kind === 'estimate';
  const canvas = S.view === 'ready' ? drawReadiness(S, D) : S.view === 'publish' ? drawPublishing(S, D) : S.view === 'consumer' ? drawConsumer(S, D) : S.view === 'circuit' ? circuitOf(S, D).svg : cloudy ? drawGcp(S, D) : S.view === 'area' && isVault(D, S.area) ? drawVault(S, D) : costed ? drawEstimate(S, D) : S.view === 'area' ? (({ svg, html }) => svg ?? html)(drawArea(S, D)) : drawCatalogue(S, D).svg;
  const said = strip ? `<section class="lens panel sej-strip" aria-label="${esc(D.surface.strip.title)}" data-t="strip"><header class="lens-head tone-violet"><div class="lens-title"><h2>${esc(D.surface.strip.title)}</h2></div></header>${strip}</section>` : '';
  const below = said + (S.panel === 'repairs' ? repairsPanelOf(S, D) : S.view === 'ready' ? readinessLensOf(S, D) : S.view === 'publish' ? publishingLensOf(S, D) : S.view === 'consumer' ? consumerLensOf(S, D) : S.view === 'area' && S.panel !== 'changes' ? (cloudy ? gcpLensOf(S, D) : isVault(D, S.area) ? vaultLensOf(S, D) : costed ? estimateLensOf(S, D) : areaLensOf(S, D)) : lensOf(S, D));
  const toast = S.toast ? `<div class="toast" role="status">${icon(GL.checkCircle)}<span>${esc(S.toast)}</span></div>` : '';
  return `${top}${viewbar}<main class="stage v-${S.view} has-below${S.R?.open ? ' has-dock' : ''}"><div class="canvas" data-canvas="${esc(S.view === 'ready' ? 'ready' : S.view === 'publish' ? 'publish' : S.view === 'consumer' ? `consumer:${S.consumer}` : S.view === 'circuit' ? `circuit:${S.cap}` : S.view === 'area' ? `area:${S.area}` : 'catalogue')}">${canvas}</div><div class="below">${below}</div>${repairDockOf(S, D)}</main>${toast}`;
}

export { activeOf };
