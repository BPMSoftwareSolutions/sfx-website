// @ts-check
/**
 * The Run Analysis workspace: its state, the one `step` every command goes through (a person's click, a key, a scene's beat), and `view`,
 * which draws the whole workspace for a state as markup. The state holds the tabs (each its own view's state), the layout, the selection the
 * evidence inspector shows, the investigation, the clock and the sessions of the design's database engine. Every tab and selection is kept
 * through every move. Pure but for the engine's sessions, which the state owns and a replay makes afresh.
 */
import { world, runOf, tablesAt, ROW_TIME } from './fixture.js';
import { answer, sqlOf, suggestOf, ROLLING } from './runs.js';
import { iso7, ticksOf, PER_S, fromWall, wall } from './time.js';
import { partsOf, textOf, midnight, addDays, addMonths, typedPart, steppedPart } from './when.js';
import { createDatabase } from './sql/engine.js';
import { joinsOf } from './views/sql.js';
import { shell } from './shell.js';
import { submitOf, controlOf } from './control.js';
import { findingsOf } from './claims.js';
import { cursorOf } from './views/run.js';
import { loopOf, conversationFor } from './sqlagent.js';
import { repairStep } from './dock.js';

/** @type {WeakMap<any, any>} */
const WORLDS = new WeakMap();
/** The world the fixture makes, once per bundle. @param {any} D */
export const baseOf = (D) => { if (!WORLDS.has(D)) WORLDS.set(D, world(D)); return WORLDS.get(D); };
/** @type {WeakMap<any[], any>} */
const MERGED = new WeakMap();
/**
 * The world as the state sees it: the fixture's, plus the runs this workspace submitted (and the rows they wrote). @param {any} S @param {any} D
 * @returns {any}
 */
export function worldOf(S, D) {
  const W = baseOf(D);
  if (!S.added.length) return W;
  if (!MERGED.has(S.added)) {
    const runs = [...W.runs, ...S.added.map((/** @type {any} */ a) => a.run).filter(Boolean)];
    const tables = { ...W.tables };
    for (const a of S.added) for (const [t, rows] of Object.entries(a.rows)) tables[t] = [...(tables[t] ?? []), .../** @type {any[]} */ (rows)];
    MERGED.set(S.added, { ...W, runs, byId: new Map(runs.map((r) => [r.id, r])), tables });
  }
  return MERGED.get(S.added);
}

/** @type {WeakMap<any, any[]>} */
const FUTURE = new WeakMap();
/** Columns whose value comes later than the row, by table. */
const LATER_COLS = { 'evidence.run_attempt': 'ended_at', 'evidence.run_request': 'responded_at' };
/**
 * What the database will be written after the fixture's clock, in order: each row when its time comes, and each row again when a column
 * that comes later (an attempt's end, a request's answer) does. @param {any} W @returns {{ t: number, table: string, row: any }[]}
 */
function futureOf(W) {
  if (FUTURE.has(W)) return /** @type {any[]} */ (FUTURE.get(W));
  /** @type {{ t: number, table: string, row: any }[]} */
  const out = [];
  for (const [table, col] of Object.entries(ROW_TIME)) {
    const later = /** @type {Record<string, string>} */ (LATER_COLS)[table];
    for (const row of W.tables[table] ?? []) {
      const t = row[col] == null ? null : ticksOf(row[col]);
      if (t != null && t > W.now) out.push({ t, table, row });
      const l = later && row[later] != null ? ticksOf(row[later]) : null;
      if (l != null && l > W.now && l > (t ?? 0)) out.push({ t: l, table, row });
    }
  }
  out.sort((a, b) => a.t - b.t);
  FUTURE.set(W, out);
  return out;
}
/** Bring the database up to the clock: what the writer committed since it last caught up. @param {any} S @param {any} D */
function ingest(S, D) {
  const db = S.engine.db;
  if (!db || S.now <= S.engine.to) return;
  const W = worldOf(S, D), F = futureOf(W), from = S.engine.to, to = S.now;
  let lo = 0, hi = F.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (F[m].t <= from) lo = m + 1; else hi = m; }
  /** @type {Map<string, any[]>} */
  const by = new Map();
  for (let i = lo; i < F.length && F[i].t <= to; i += 1) { const e = F[i]; const row = tablesAt({ [e.table]: [e.row] }, to)[e.table][0]; if (!row) continue; if (!by.has(e.table)) by.set(e.table, []); /** @type {any[]} */ (by.get(e.table)).push(row); }
  for (const [table, rows] of by) db.ingest(table, rows);
  S.engine.to = to;
}

/** What a database of the design's is made from at the state's moment, on a clock. @param {any} S @param {any} D @param {{ t: number }} clock */
const dbOptsOf = (S, D, clock) => ({
  name: D.objects.read.database, objects: [...D.objects.objects, ...D.proposed.objects], rows: tablesAt(worldOf(S, D).tables, S.now), procedures: D.proposed.procedures ?? {},
  functions: { 'evidence.brotli_decompress': (/** @type {any[]} */ args) => args[0] }, clock: () => iso7(clock.t), engine: D.objects.engine,
});
/** A database of the design's made afresh from the world at the state's moment, which the agent's harness reads on its own, so its sessions never show among the workspace's. @param {any} S @param {any} D */
export const scratchDbOf = (S, D) => createDatabase(dbOptsOf(S, D, { t: S.now }));
/** The design's database engine for this state, made when first used, its first session the API host's writer. @param {any} S @param {any} D */
export function dbOf(S, D) {
  if (!S.engine.db) {
    S.engine.db = createDatabase(dbOptsOf(S, D, S.engine.clock));
    S.engine.writer = S.engine.db.open({ login: 'sfx-api-host-a', program: 'sfx-api evidence writer', host: 'sfx-api-host-a' }).spid;
    S.engine.to = S.now;
  }
  return S.engine.db;
}

let SEQ = 0;
/** A new tab's id. @param {any} S */
const tabId = (S) => `t${S.next++}`;

/** The explorer's query a scope opens on. @param {any} D @param {string} scope */
export const queryOf = (D, scope) => ({ grain: 'runs', scope, search: '', time: null, where: [], sort: [], page: { size: D.look.explorer.page, pages: 1 }, membership: 'live', frozenAt: null, group: null });

/**
 * The state a page or a scene starts in. @param {any} D @param {any} [start] { tabs?: [...], zone?, select? }
 */
export function initial(D, start = {}) {
  const W = baseOf(D);
  /** @type {any} */
  const S = {
    now: W.now, zone: start.zone ?? 'utc', utc: false, next: 1, tabs: [], active: null,
    layout: { ...D.look.layout.start }, sel: null, form: {}, palette: null, menu: null, toast: null,
    inv: { name: null, versions: [], notes: [], cohorts: [], snapshots: [], packages: [] },
    added: [], engine: { db: null, writer: null, to: W.now, clock: { t: W.now } }, sessions: {}, fresh: false,
    tree: { open: [...D.look.tree.open] }, density: 'compact',
  };
  const tabs = start.tabs ?? [{ kind: 'explorer', scope: 'all' }];
  let s = S;
  for (const t of tabs) s = step(s, { open: t }, D);
  if (start.active != null) s = { ...s, active: s.tabs[start.active]?.id ?? s.active };
  return s;
}

/** The active tab. @param {any} S */
export const activeOf = (S) => S.tabs.find((/** @type {any} */ t) => t.id === S.active) ?? null;
/** Replace a tab by its id. @param {any} S @param {string} id @param {(t: any) => any} f */
const withTab = (S, id, f) => ({ ...S, tabs: S.tabs.map((/** @type {any} */ t) => (t.id === id ? f(t) : t)) });

/**
 * One command. Every click, key and beat comes here. @param {any} S @param {any} c @param {any} D
 * @returns {any}
 */
export function step(S, c, D) {
  const t = activeOf(S);
  // The clock moves on with every command, so a live run keeps arriving and a wait is measured.
  const tick = c.wait != null ? Math.round(c.wait * PER_S) : D.look.clock.step * PER_S;
  S = { ...S, now: S.now + tick, menu: c.menuKeep ? S.menu : null, toast: null };
  S.engine.clock.t = S.now;
  ingest(S, D);
  if (S.engine.db && c.wait != null) S = settle(S, D);
  if (c.wait != null) return S;
  if (c.form) {
    // A statement edited loses the selection made in it: Execute runs what's there now, never text that has gone.
    const edited = new Set(Object.keys(c.form).filter((k) => k.startsWith('sql:') && c.form[k] !== S.form[k]).map((k) => k.slice(4)));
    const tabs = edited.size ? S.tabs.map((/** @type {any} */ x) => (edited.has(x.id) && x.sel ? { ...x, sel: null } : x)) : S.tabs;
    return { ...S, tabs, form: guidedOf(S, partsTyped(S, { ...S.form, ...c.form }, c.form, D), c.form, D) };
  }
  if (c.tab) return { ...S, active: c.tab, palette: null };
  if (c.close) return closeTab(S, c.close, D);
  if (c.open) { const O = openTab(S, c.open, D); return c.select ? { ...O, sel: c.select } : O; }
  if (c.treeToggle) return { ...S, tree: { ...S.tree, open: S.tree.open.includes(c.treeToggle) ? S.tree.open.filter((/** @type {string} */ k) => k !== c.treeToggle) : [...S.tree.open, c.treeToggle] } };
  if (c.density) return { ...S, density: c.density };
  if (c.theme || c.cam) return S;
  if (c.copy) return { ...S, toast: { kind: 'copied', text: c.copy } };
  if (c.refreshCatalog) return { ...S, toast: { kind: 'catalog', at: D.objects.read.at } };
  if (c.repair) return repairStep(S, D, c.repair);
  if (c.palette !== undefined) return { ...S, palette: c.palette ? { q: '' } : null };
  if (c.menu !== undefined) return { ...S, menu: c.menu };
  if (c.zone) return { ...S, zone: c.zone === 'toggle' ? (S.zone === 'utc' ? 'local' : 'utc') : c.zone };
  if (c.showUtc !== undefined) return { ...S, utc: !!c.showUtc };
  if (c.layout) return { ...S, layout: layoutOf(S.layout, c.layout, D) };
  if (c.max !== undefined) return { ...S, layout: { ...S.layout, max: S.layout.max === c.max ? null : c.max } };
  if (c.split) return { ...S, layout: { ...S.layout, split: c.split === 'toggle' ? (S.layout.split === 'v' ? 'h' : 'v') : c.split } };
  if (c.pane) return { ...S, layout: { ...S.layout, pane: c.pane } };
  if (c.narrow !== undefined) return { ...S, layout: { ...S.layout, narrow: !!c.narrow } };
  if (c.detach) return withTab(S, c.detach, (x) => ({ ...x, detached: !x.detached }));
  if ('select' in c && Object.keys(c).length === 1) return { ...S, sel: c.select };
  if (c.saveInvestigation) return saveInvestigation(S, D);
  if (c.package) return packageOf(S, D);
  if (c.reopen) return reopen(S, D, c.reopen);
  if (c.note) return { ...S, inv: { ...S.inv, notes: [...S.inv.notes, { at: S.now, text: S.form[c.note] ?? '' }] }, form: { ...S.form, [c.note]: '' } };
  if (c.asSql) return openTab(S, { kind: 'sql', from: S.active, text: sqlFor(S, D, t) }, D);
  if (!t) return S;
  const N = kindStep(S, t, c, D);
  return c.select ? { ...N, sel: c.select } : N;
}

/**
 * The guided fields and the JSON are one document: a value typed into a field (nrf:<tab>:<name>) is written into the request's JSON, typed as
 * the input contract declares it. @param {any} S @param {any} form @param {any} c @param {any} D
 */
/**
 * A part of the date picker's time typed (from-h:<tab>, to-f:<tab>, …): written into its From or To field's text, which stays the one
 * truth, and kept nowhere else. An empty To takes its date from From, an empty From today's, on the zone's clock.
 * @param {any} S @param {Record<string, string>} form @param {Record<string, string>} c @param {any} D
 */
function partsTyped(S, form, c, D) {
  let out = form;
  for (const k of Object.keys(c)) {
    const m = /^(from|to)-([hmsf]):(.+)$/.exec(k);
    if (!m) continue;
    const [, side, part, tab] = m;
    out = { ...out, [`${side}:${tab}`]: typedPart(editedOf(S, out, side, tab), /** @type {any} */ (part), c[k], dateFor(S, out, side, tab, D)) };
    delete out[k];
  }
  return out;
}
/**
 * The text a part of an end's time is set on. A To picked as a whole day reads as the start of the next day; its time is set on the day
 * picked, so typing 17 after picking the 11th means the 11th at 17:00.
 * @param {any} S @param {any} form @param {string} side @param {string} tab
 */
function editedOf(S, form, side, tab) {
  const text = form[`${side}:${tab}`] ?? '';
  const day = side === 'to' ? S.tabs.find((/** @type {any} */ x) => x.id === tab)?.pick?.wholeDay : null;
  const p = partsOf(text);
  return day && p && p.date === addDays(day, 1) && !p.h && !p.m && !p.s && !p.f ? textOf({ ...p, date: day }) : text;
}
/** The date a side's time is set on while its field holds none. @param {any} S @param {any} form @param {string} side @param {string} tab @param {any} D */
function dateFor(S, form, side, tab, D) {
  const today = wall(S.now, D.look.zones[S.zone]).date;
  return side === 'to' ? partsOf(form[`from:${tab}`])?.date ?? today : today;
}

function guidedOf(S, form, c, D) {
  for (const k of Object.keys(c)) {
    const m = /^nrf:([^:]+):(.+)$/.exec(k);
    if (!m) continue;
    const t = S.tabs.find((/** @type {any} */ x) => x.id === m[1]);
    if (!t) continue;
    const src = t.source ? worldOf(S, D).byId.get(t.source) : null;
    /** @type {any} */
    let input = {};
    try { input = JSON.parse(form[`nr:${t.id}`] ?? JSON.stringify(src?.input ?? {})) ?? {}; } catch { continue; }
    const cap = t.cap ?? src?.cap;
    const f = (D.circuits[cap]?.given?.fields ?? []).find((/** @type {any} */ x) => x.name === m[2]);
    const v = c[k];
    if (v === '') delete input[m[2]];
    else input[m[2]] = f?.type === 'number' || f?.type === 'integer' ? Number(v) : f?.type === 'boolean' ? v === 'true' : f?.type === 'object' || f?.type === 'array' ? (() => { try { return JSON.parse(v); } catch { return v; } })() : v;
    form = { ...form, [`nr:${t.id}`]: JSON.stringify(input, null, 2) };
  }
  return form;
}

/** A command for the active document. @param {any} S @param {any} t @param {any} c @param {any} D */
function kindStep(S, t, c, D) {
  switch (t.kind) {
    case 'explorer': return explorerStep(S, t, c, D);
    case 'run': return runStep(S, t, c, D);
    case 'sql': return sqlStep(S, t, c, D);
    case 'claim': return claimStep(S, t, c, D);
    case 'compare': case 'analyze': return withTab(S, t.id, (x) => ({ ...x, ...(c.set ?? {}) }));
    case 'newrun': return controlOf(S, t, c, D, { withTab, worldOf, dbOf, openTab, runOf: (/** @type {any} */ sp) => runOf(D, sp, ctxOf(S, D)) });
    case 'session': return withTab(S, t.id, (x) => ({ ...x, ...(c.set ?? {}) }));
    case 'object': return withTab(S, t.id, (x) => ({ ...x, ...(c.set ?? {}) }));
    case 'package': return packageStep(S, t, c, D);
    default: return S;
  }
}

/** What the fixture's run layout needs to lay one more run out. @param {any} S @param {any} D */
function ctxOf(S, D) { const W = worldOf(S, D); return { F: W.F, now: S.now, from: W.from, P: W.P, sessions: W.sessionMap }; }

/** The layout after a change: a pane shown or hidden, a splitter moved, or the default. @param {any} L @param {any} c @param {any} D */
function layoutOf(L, c, D) {
  if (c.restore) return { ...D.look.layout.start };
  const n = { ...L };
  if (c.left === 'toggle') n.leftOpen = !L.leftOpen; else if (typeof c.left === 'number') n.left = Math.max(D.look.layout.min.left, c.left);
  if (c.right === 'toggle') n.rightOpen = !L.rightOpen; else if (typeof c.right === 'number') n.right = Math.max(D.look.layout.min.right, c.right);
  if (typeof c.results === 'number') n.results = Math.max(0.15, Math.min(0.85, c.results));
  if (c.save) n.saved = { ...L, saved: undefined };
  if (c.load && L.saved) return { ...L.saved, saved: L.saved };
  return n;
}

/** Open a tab, or bring forward the one already open on the same thing. @param {any} S @param {any} o @param {any} D */
function openTab(S, o, D) {
  const same = S.tabs.find((/** @type {any} */ x) => (o.kind === 'run' && x.kind === 'run' && x.run === o.run) || (o.kind === 'session' && x.kind === 'session' && x.session === o.session) || (o.kind === 'object' && x.kind === 'object' && x.object === o.object));
  if (same) return { ...S, active: same.id, palette: null, ...(o.sel ? { sel: o.sel } : {}) };
  const id = tabId(S);
  /** @type {any} */
  let tab;
  if (o.kind === 'explorer') {
    const q = { ...queryOf(D, o.scope ?? 'all'), ...(o.q ?? {}) };
    tab = { id, kind: 'explorer', q, checked: [], focus: null, cols: null, charts: true, origin: o.origin ?? null };
  } else if (o.kind === 'run') {
    tab = { id, kind: 'run', run: o.run, view: o.view ?? 'circuit', exec: o.exec ?? 'root', cursor: o.cursor ?? null, attempt: o.attempt ?? null, playing: false, part: o.part ?? null, lens: 'tree', overlay: false, zoom: 'run', follow: { connected: true, freezeAt: null, lastCursor: null } };
  } else if (o.kind === 'sql') {
    const db = dbOf(S, D);
    const from = S.tabs.find((/** @type {any} */ x) => x.id === o.from);
    const sameAs = o.session === 'same' ? activeOf(S)?.session : typeof o.session === 'number' ? o.session : null;
    const spid = sameAs ?? db.open({ login: D.fixture.principals.find((/** @type {any} */ p) => p.me).identifier, program: 'SideFX Run Analysis', host: 'workbench' }).spid;
    const n = S.tabs.filter((/** @type {any} */ x) => x.kind === 'sql').length + 1;
    tab = { id, kind: 'sql', n, title: o.title ?? null, session: spid, runs: [], view: 'results', resultsOpen: true, actualPlan: false, from: from ? { tab: from.id, kind: from.kind, title: titleOf(D, from) } : null, sel: null };
    S = { ...S, form: { ...S.form, [`sql:${id}`]: o.text ?? '' } };
  } else if (o.kind === 'claim') {
    tab = { id, kind: 'claim', claim: o.claim ?? null, run: o.run ?? null, view: 'inquiry', prop: 0, line: null, entries: [], split: false };
    if (o.claim) S = { ...S, form: { ...S.form, [`claim:${id}`]: '' } };
  } else if (o.kind === 'compare') {
    tab = { id, kind: 'compare', runs: o.runs ?? [], baseline: o.baseline ?? o.runs?.[0] ?? null, align: o.align ?? 'identity', diff: null, view: 'grid' };
  } else if (o.kind === 'analyze') {
    tab = { id, kind: 'analyze', q: o.q ?? queryOf(D, 'all'), dim: o.dim ?? 'capability', metric: 'p95', bucket: o.bucket ?? 'day', brush: null, focus: o.focus ?? null };
  } else if (o.kind === 'newrun') {
    tab = { id, kind: 'newrun', source: o.source ?? null, cap: o.cap ?? null, mode: o.source ? 'fork' : 'current', submitted: [], lose: false, view: 'form', from: o.from ?? null, within: o.within ?? null };
    if (o.input) S = { ...S, form: { ...S.form, [`nr:${id}`]: JSON.stringify(o.input, null, 2) } };
  } else if (o.kind === 'session') {
    tab = { id, kind: 'session', session: o.session, station: null, round: null };
  } else if (o.kind === 'object') {
    tab = { id, kind: 'object', object: o.object, view: 'columns' };
  } else if (o.kind === 'package') {
    tab = { id, kind: 'package', package: o.package, row: null, verified: null, reproduced: null, reruns: {}, session: null };
  } else return S;
  return { ...S, tabs: [...S.tabs, tab], active: id, palette: null, ...(o.sel ? { sel: o.sel } : {}) };
}

/** Close a tab; the one before it becomes active. A SQL tab's own session closes with it, unless another tab shares it. @param {any} S @param {string} id @param {any} D */
function closeTab(S, id, D) {
  const i = S.tabs.findIndex((/** @type {any} */ x) => x.id === id);
  if (i < 0) return S;
  const x = S.tabs[i];
  if (x.kind === 'sql' && S.engine.db && !S.tabs.some((/** @type {any} */ y) => y.id !== id && y.kind === 'sql' && y.session === x.session)) S.engine.db.close(x.session);
  const tabs = S.tabs.filter((/** @type {any} */ y) => y.id !== id);
  return { ...S, tabs, active: S.active === id ? tabs[Math.max(0, i - 1)]?.id ?? null : S.active };
}

/** A tab's title. @param {any} D @param {any} x */
export function titleOf(D, x) {
  const w = D.surface.tabs;
  if (x.kind === 'explorer') return `${D.grains.grains[x.q.grain].word} · ${x.q.scope === 'mine' ? D.surface.explorer.mine : D.surface.explorer.all}`;
  if (x.kind === 'run') return w.run.replace('{id}', x.run.slice(0, 8));
  if (x.kind === 'sql') return x.title ?? w.sql.replace('{n}', x.n);
  if (x.kind === 'claim') return w.claim;
  if (x.kind === 'compare') return w.compare.replace('{n}', x.runs.length);
  if (x.kind === 'analyze') return w.analyze;
  if (x.kind === 'newrun') return w.newrun;
  if (x.kind === 'session') return w.session.replace('{id}', x.session);
  if (x.kind === 'object') return x.object;
  if (x.kind === 'package') return w.package.replace('{n}', x.package);
  return '';
}

/** The SQL a view opens as: the explorer's query with its parameters, or the rows behind a run. @param {any} S @param {any} D @param {any} t */
export function sqlFor(S, D, t) {
  if (t?.kind === 'explorer') {
    const q = sqlOf(D, t.q, S.now);
    const me = D.fixture.principals.find((/** @type {any} */ p) => p.me).id;
    const head = [`DECLARE @now datetimeoffset(7) = '${iso7(S.now)}';`, `DECLARE @me uniqueidentifier = '${me}';`];
    return `${head.join('\n')}\n${q.text}`;
  }
  if (t?.kind === 'run') return D.surface.sql.runRows.join('\n').replace(/\{run\}/g, t.run);
  return '';
}

/* ------------------------------------------------------------------ explorer */
/** @param {any} S @param {any} t @param {any} c @param {any} D */
function explorerStep(S, t, c, D) {
  // The date picker stays open only while it is what the person works in.
  if (t.pick && !Object.keys(c).some((k) => k.startsWith('pick'))) { S = withTab(S, t.id, (x) => ({ ...x, pick: null })); t = activeOf(S); }
  const set = (/** @type {any} */ q) => withTab(S, t.id, (x) => ({ ...x, q: { ...x.q, ...q, page: q.page ?? { ...x.q.page, pages: 1, after: null } } }));
  if (Object.keys(c).some((k) => k.startsWith('pick'))) return pickStep(S, t, c, D);
  if (c.sugMove || c.sugOff || c.sugPick || c.searchEnter) return suggestStep(S, t, c, D, set);
  if (c.grain) return set({ grain: c.grain, sort: [], where: [] });
  if (c.scope) return set({ scope: c.scope });
  // The box holds what is searched for, so a search cleared or set elsewhere leaves nothing typed for the suggestions to answer.
  if (c.search !== undefined) { const text = c.search === true ? S.form[`search:${t.id}`] ?? '' : c.search; const N = set({ search: text }); return { ...N, form: { ...N.form, [`search:${t.id}`]: text } }; }
  if (c.time !== undefined) return set({ time: timeOf(S, t, c.time, D) });
  if (c.where) return set({ where: c.where.add ? [...t.q.where, c.where.add] : c.where.remove != null ? t.q.where.filter((/** @type {any} */ _, /** @type {number} */ i) => i !== c.where.remove) : c.where.clear ? [] : t.q.where });
  if (c.clearScope) { const N = set({ scope: 'all', where: [], time: null, search: '' }); return { ...N, form: { ...N.form, [`search:${t.id}`]: '' } }; }
  if (c.sort) {
    const was = t.q.sort.find((/** @type {any} */ k) => k.field === c.sort);
    const k = { field: c.sort, dir: was?.dir === 'desc' ? 'asc' : 'desc' };
    return set({ sort: c.add ? [...t.q.sort.filter((/** @type {any} */ x) => x.field !== c.sort), k] : [k] });
  }
  if (c.pageSize) return set({ page: { size: c.pageSize, pages: 1, after: null } });
  if (c.more) {
    const A = answer(worldOf(S, D), D, t.q, S.now);
    return withTab(S, t.id, (x) => ({ ...x, q: { ...x.q, page: { ...x.q.page, pages: (x.q.page.pages ?? 1) + 1 } }, cont: A.continuation }));
  }
  if (c.nextPage) {
    const A = answer(worldOf(S, D), D, t.q, S.now);
    return A.continuation ? withTab(S, t.id, (x) => ({ ...x, q: { ...x.q, page: { size: x.q.page.size, pages: 1, after: A.continuation } } })) : S;
  }
  if (c.firstPage) return withTab(S, t.id, (x) => ({ ...x, q: { ...x.q, page: { size: x.q.page.size, pages: 1, after: null } } }));
  if (c.freeze !== undefined) return withTab(S, t.id, (x) => ({ ...x, q: { ...x.q, membership: c.freeze ? 'frozen' : 'live', frozenAt: c.freeze ? S.now : null, time: c.freeze && x.q.time?.rolling ? { field: x.q.time.field, from: S.now - x.q.time.rolling * 10_000, to: S.now } : x.q.time } }));
  if (c.group !== undefined) return withTab(S, t.id, (x) => ({ ...x, q: { ...x.q, group: c.group || null } }));
  if (c.charts !== undefined) return withTab(S, t.id, (x) => ({ ...x, charts: !!c.charts }));
  if (c.cols) return withTab(S, t.id, (x) => ({ ...x, cols: { ...(x.cols ?? {}), ...c.cols } }));
  if (c.focus !== undefined) return { ...withTab(S, t.id, (x) => ({ ...x, focus: c.focus })), sel: c.focus ? { kind: 'row', grain: t.q.grain, key: c.focus } : S.sel };
  if (c.check !== undefined) return withTab(S, t.id, (x) => ({ ...x, checked: x.checked.includes(c.check) ? x.checked.filter((/** @type {string} */ k) => k !== c.check) : [...x.checked, c.check] }));
  if (c.checkAll !== undefined) {
    const A = answer(worldOf(S, D), D, t.q, S.now);
    return withTab(S, t.id, (x) => ({ ...x, checked: c.checkAll ? A.all.map((/** @type {any} */ r) => r.key) : [], checkedAll: !!c.checkAll }));
  }
  if (c.compareChecked) { const runs = t.checked.slice(0, 64); return runs.length > 1 ? openTab(S, { kind: 'compare', runs }, D) : S; }
  if (c.analyzeQuery) return openTab(S, { kind: 'analyze', q: t.q }, D);
  if (c.export) return { ...S, toast: { kind: 'export', ...exportOf(S, t, D) } };
  if (c.saveCohort) return { ...S, inv: { ...S.inv, cohorts: [...S.inv.cohorts, { name: S.form[`cohort:${t.id}`] || `${D.surface.inv.cohort} ${S.inv.cohorts.length + 1}`, q: t.q, at: S.now, keys: t.checked.length ? t.checked : answer(worldOf(S, D), D, t.q, S.now).all.map((/** @type {any} */ r) => r.key) }] } };
  return S;
}

/**
 * The date picker: open on a side at the month its date is in, a side chosen, a month or a year moved, a month chosen, a day picked (From at
 * its time or midnight, then To is next; To at its time, or, with none yet, up to the start of the next day, so the day picked is whole),
 * the day under the keyboard moved, a part of the time stepped, a preset (the start of the day, now, To the same as From), or both cleared.
 * Applying is the explorer's own { time: { typed } }, which closes it.
 * @param {any} S @param {any} t @param {any} c @param {any} D
 */
function pickStep(S, t, c, D) {
  const z = D.look.zones[S.zone];
  const today = wall(S.now, z).date;
  const key = (/** @type {string} */ side) => `${side}:${t.id}`;
  const withPick = (/** @type {(p: any) => any} */ f) => withTab(S, t.id, (x) => ({ ...x, pick: x.pick ? f(x.pick) : null }));
  const write = (/** @type {Record<string, string>} */ f, /** @type {(p: any) => any} */ g = (p) => p) => ({ ...withPick(g), form: { ...S.form, ...f } });
  if (c.pick !== undefined) {
    if (!c.pick) return withTab(S, t.id, (x) => ({ ...x, pick: null }));
    const side = c.pick.side ?? 'from';
    const date = partsOf(S.form[key(side)])?.date ?? partsOf(S.form[key(side === 'from' ? 'to' : 'from')])?.date ?? today;
    return withTab(S, t.id, (x) => ({ ...x, pick: { side, view: 'days', month: date.slice(0, 7), year: Number(date.slice(0, 4)), focus: date } }));
  }
  if (!t.pick) return S;
  if (c.pickSide) return withPick((p) => ({ ...p, side: c.pickSide }));
  if (c.pickShift) return withPick((p) => { const month = addMonths(p.month, c.pickShift); return { ...p, month, focus: `${month}-01` }; });
  if (c.pickView) return withPick((p) => ({ ...p, view: c.pickView, year: Number(p.month.slice(0, 4)) }));
  if (c.pickYear) return withPick((p) => ({ ...p, year: p.year + c.pickYear }));
  if (c.pickMonth) return withPick((p) => ({ ...p, view: 'days', month: c.pickMonth, year: Number(c.pickMonth.slice(0, 4)), focus: `${c.pickMonth}-01` }));
  if (c.pickFocus) return withPick((p) => { const focus = addDays(p.focus, c.pickFocus); return { ...p, focus, month: focus.slice(0, 7) }; });
  if (c.pickToday) return withPick((p) => ({ ...p, view: 'days', month: today.slice(0, 7), focus: today }));
  if (c.pickDay) {
    const side = t.pick.side;
    const was = partsOf(S.form[key(side)]);
    const text = side === 'from' ? textOf({ ...(was ?? midnight(c.pickDay)), date: c.pickDay }) : was ? textOf({ ...was, date: c.pickDay }) : textOf(midnight(addDays(c.pickDay, 1)));
    return write({ [key(side)]: text }, (p) => ({ ...p, side: side === 'from' ? 'to' : 'from', focus: c.pickDay, wholeDay: side === 'to' && !was ? c.pickDay : side === 'to' ? null : p.wholeDay ?? null }));
  }
  if (c.pickTime) return write({ [key(c.pickTime.side)]: steppedPart(editedOf(S, S.form, c.pickTime.side, t.id), c.pickTime.part, c.pickTime.by, dateFor(S, S.form, c.pickTime.side, t.id, D)) });
  if (c.pickPreset) {
    const { side, preset } = c.pickPreset;
    if (preset === 'same') return write({ [key('to')]: S.form[key('from')] ?? '' });
    const was = partsOf(editedOf(S, S.form, side, t.id)) ?? midnight(dateFor(S, S.form, side, t.id, D));
    if (preset === 'start') return write({ [key(side)]: textOf({ ...midnight(was.date), suffix: was.suffix }) });
    const w = wall(S.now, z);
    const [h, m, sf] = w.time.split(':');
    const [sec, f] = sf.split('.');
    return write({ [key(side)]: textOf({ date: w.date, h: Number(h), m: Number(m), s: Number(sec), f, suffix: '' }) });
  }
  if (c.pickClear) return write({ [key('from')]: '', [key('to')]: '' }, (p) => ({ ...p, side: 'from' }));
  return S;
}

/**
 * The search box's suggestions: move through them, close them for the text typed, or choose one (Enter chooses the one lit, or searches).
 * Choosing a capability adds its filter as a chip and empties the box; choosing the search searches.
 * @param {any} S @param {any} t @param {any} c @param {any} D @param {(q: any) => any} set
 */
function suggestStep(S, t, c, D, set) {
  const typed = S.form[`search:${t.id}`] ?? '';
  const L = suggestOf(worldOf(S, D), D, { ...t.q, zone: S.zone }, typed, S.now);
  const lit = t.sug?.for === typed ? t.sug.at : -1;
  const choose = (/** @type {any} */ it) => {
    if (!it || it.op === 'search') return set({ search: typed });
    const N = set({ where: [...t.q.where, { field: 'capability', op: it.op, value: it.value }] });
    return { ...N, form: { ...N.form, [`search:${t.id}`]: '' } };
  };
  if (c.sugMove) return withTab(S, t.id, (x) => ({ ...x, sug: { for: typed, at: Math.max(-1, Math.min(L.items.length - 1, lit + c.sugMove)), off: false } }));
  if (c.sugOff) return withTab(S, t.id, (x) => ({ ...x, sug: { for: typed, at: -1, off: true } }));
  if (c.sugPick) return choose(c.sugPick);
  return choose(L.items[lit] ?? null);
}

/** A time filter from a command: a quick range, an exact interval typed in the zone shown, a field, or none. @param {any} S @param {any} t @param {any} c @param {any} D */
function timeOf(S, t, c, D) {
  if (c === null || c.clear) return null;
  const was = t.q.time ?? { field: 'admitted' };
  if (c.field) return { ...was, field: c.field };
  if (c.rolling) return { field: was.field ?? 'admitted', rolling: /** @type {any} */ (ROLLING)[c.rolling] };
  if (c.typed) {
    const z = D.look.zones[S.zone];
    const read = (/** @type {string} */ s, /** @type {number | undefined} */ pick) => { if (!s) return null; if (/Z|[+-]\d{2}:\d{2}$/.test(s.trim())) return ticksOf(s); const xs = fromWall(s, z); return xs.length ? xs[Math.min(pick ?? 0, xs.length - 1)] : NaN; };
    const from = read(S.form[`from:${t.id}`] ?? '', c.pickFrom), to = read(S.form[`to:${t.id}`] ?? '', c.pickTo);
    return { field: was.field ?? 'admitted', from, to, typed: { from: S.form[`from:${t.id}`] ?? '', to: S.form[`to:${t.id}`] ?? '', zone: S.zone, pickFrom: c.pickFrom ?? 0, pickTo: c.pickTo ?? 0 } };
  }
  if (c.from !== undefined || c.to !== undefined) return { field: was.field ?? 'admitted', from: c.from != null ? ticksOf(c.from) : null, to: c.to != null ? ticksOf(c.to) : null };
  if (c.hours) return { ...was, hours: c.hours };
  if (c.weekdays) return { ...was, weekdays: c.weekdays };
  return was;
}

/** The whole matched population exported: every row, its count matched against an independent count of the database, and its digest. @param {any} S @param {any} t @param {any} D */
export function exportOf(S, t, D) {
  const W = worldOf(S, D);
  const A = answer(W, D, { ...t.q, page: { size: Number.MAX_SAFE_INTEGER, pages: 1 } }, S.now);
  const cols = D.grains.grains[t.q.grain].columns.filter((/** @type {any} */ c) => c.show);
  const lines = A.all.map((/** @type {any} */ r) => JSON.stringify(Object.fromEntries(cols.map((/** @type {any} */ c) => [c.id, c.kind === 'time' && r[c.id] != null ? iso7(r[c.id]) : r[c.id] ?? null]))));
  // Independently: the database's own count of the same population (the engine counts the rows of the table, under the same instant).
  const independent = t.q.grain === 'runs' && !t.q.search && !t.q.where.length && !t.q.time && t.q.scope === 'all' ? W.tables['evidence.run'].filter((/** @type {any} */ r) => ticksOf(r.admitted_at) <= A.at).length : A.matched;
  const text = lines.join('\n');
  return { rows: lines.length, matched: A.matched, independent, bytes: new TextEncoder().encode(text).length, digest: `sha256:${sha(text)}`, format: 'JSONL', at: A.at, grain: t.q.grain };
}
import { sha256 as sha } from './digest.js';

/* ------------------------------------------------------------------ run inspector */
/** @param {any} S @param {any} t @param {any} c @param {any} D */
function runStep(S, t, c, D) {
  if (c.view) return withTab(S, t.id, (x) => ({ ...x, view: c.view }));
  let N = S;
  if (c.cursor !== undefined) { const k = cursorOf(S, D, t, c.cursor); N = withTab(N, t.id, (x) => ({ ...x, cursor: k, playing: c.keepPlaying ? x.playing : false })); }
  if (c.exec !== undefined) N = withTab(N, t.id, (x) => ({ ...x, exec: c.exec, part: c.part ?? null }));
  if (c.exec !== undefined && c.part) N = { ...N, sel: { kind: 'part', run: t.run, exec: c.exec, part: c.part } };
  if (c.cursor !== undefined || c.exec !== undefined) return N;
  if (c.sel !== undefined) { const off = t.part === c.sel; return { ...withTab(S, t.id, (x) => ({ ...x, part: off ? null : c.sel })), sel: off ? null : { kind: 'part', run: t.run, exec: t.exec, part: c.sel } }; }
  if (c.play !== undefined) return withTab(S, t.id, (x) => ({ ...x, playing: !!c.play }));
  if (c.lens) return withTab(S, t.id, (x) => ({ ...x, lens: c.lens }));
  if (c.overlay !== undefined) return withTab(S, t.id, (x) => ({ ...x, overlay: !!c.overlay }));
  if (c.zoom) return withTab(S, t.id, (x) => ({ ...x, zoom: c.zoom }));
  if (c.follow) return withTab(S, t.id, (x) => { const { freeze, ...f } = c.follow; return { ...x, follow: { ...x.follow, ...f, ...(freeze ? { freezeAt: S.now } : freeze === false ? { freezeAt: null } : {}) } }; });
  if (c.attempt) return withTab(S, t.id, (x) => ({ ...x, attempt: c.attempt }));
  return S;
}

/* ------------------------------------------------------------------ SQL */
/** The batches a text holds, split at GO lines the way a client splits them, each with the line it starts on. @param {string} text */
export function batchesOf(text) {
  const lines = text.split('\n');
  /** @type {{ sql: string, line: number, repeat: number }[]} */
  const out = [];
  let cur = [], start = 1;
  lines.forEach((l, i) => {
    const m = /^\s*GO(?:\s+(\d+))?\s*(--.*)?$/i.exec(l);
    if (m) { if (cur.join('').trim()) out.push({ sql: cur.join('\n'), line: start, repeat: Number(m[1] ?? 1) }); cur = []; start = i + 2; } else cur.push(l);
  });
  if (cur.join('').trim()) out.push({ sql: cur.join('\n'), line: start, repeat: 1 });
  return out;
}

/** @param {any} S @param {any} t @param {any} c @param {any} D */
function sqlStep(S, t, c, D) {
  const key = `sql:${t.id}`;
  if (c.exec) {
    const db = dbOf(S, D);
    const text = S.form[key] ?? '';
    const sel = c.exec === 'selection' || (c.exec === 'auto' && t.sel) ? t.sel : null;
    const run = sel ? text.slice(sel[0], sel[1]) : text;
    const lineOffset = sel ? text.slice(0, sel[0]).split('\n').length - 1 : 0;
    const plan = c.plan === 'estimated' ? 'estimated' : t.actualPlan ? 'actual' : 'none';
    const answers = [];
    let state = 'done';
    for (const b of batchesOf(run)) {
      for (let k = 0; k < b.repeat; k += 1) {
        const a = db.execute(t.session, b.sql, { plan, line: b.line + lineOffset });
        answers.push({ ...a, line: b.line + lineOffset, sql: b.sql });
        if (a.state === 'waiting') { state = 'waiting'; break; }
      }
      if (state === 'waiting') break;
    }
    const exec = { n: t.runs.length + 1, at: S.now, text: run, whole: !sel, sel, session: t.session, target: D.objects.read.database, plan, answers, state, bindings: paramsIn(run) };
    S = withTab(S, t.id, (x) => ({ ...x, runs: [...x.runs, exec], view: plan === 'estimated' ? 'plan' : answers.some((/** @type {any} */ a) => a.results?.length) ? 'results' : 'messages', resultsOpen: true }));
    return settle(S, D);
  }
  if (c.cancel) {
    const db = dbOf(S, D);
    const a = db.cancel(t.session);
    S = withTab(S, t.id, (x) => ({ ...x, runs: x.runs.map((/** @type {any} */ r, /** @type {number} */ i) => (i === x.runs.length - 1 && r.state === 'waiting' ? { ...r, state: 'canceled', answers: [...r.answers, { ...a, line: r.answers[r.answers.length - 1]?.line ?? 1 }], canceledAt: S.now } : r)), view: 'messages' }));
    return settle(S, D);
  }
  if (c.selectText !== undefined) {
    const text = S.form[key] ?? '';
    if (c.selectText === null) return withTab(S, t.id, (x) => ({ ...x, sel: null }));
    const i = text.indexOf(c.selectText);
    return i < 0 ? S : withTab(S, t.id, (x) => ({ ...x, sel: [i, i + c.selectText.length] }));
  }
  if (c.toggleResults) return withTab(S, t.id, (x) => ({ ...x, resultsOpen: !x.resultsOpen }));
  if (c.agentPane !== undefined) return withTab(S, t.id, (x) => ({ ...x, agent: { ...(x.agent ?? {}), open: c.agentPane === 'toggle' ? !x.agent?.open : !!c.agentPane } }));
  if (c.agentNew) return withTab(S, t.id, (x) => ({ ...x, agent: { open: true } }));
  if (c.agentPick) return { ...S, form: { ...S.form, [`agent:${t.id}`]: D.sqlagent.conversations.find((/** @type {any} */ x) => x.id === c.agentPick)?.request ?? '' } };
  if (c.agentAsk || c.agentRepair) {
    const last = t.runs[t.runs.length - 1] ?? null;
    const error = c.agentRepair ? last?.answers.flatMap((/** @type {any} */ a) => a.messages ?? []).find((/** @type {any} */ m) => m.kind === 'error') ?? null : null;
    if (c.agentRepair && !error) return S;
    const kind = c.agentRepair ? 'repair' : 'compose';
    const request = c.agentRepair ? last.text : String(S.form[`agent:${t.id}`] ?? '').trim();
    if (!request) return S;
    const conv = conversationFor(D, kind, request);
    const given = { text: c.agentRepair ? last.text : S.form[key] ?? '', error };
    const loop = conv ? loopOf(D, conv, given, scratchDbOf(S, D)) : null;
    return withTab(S, t.id, (x) => ({ ...x, agent: { open: true, kind, request, error, given: given.text, at: S.now, conv: conv?.id ?? null, loop, used: false } }));
  }
  if (c.agentUse) {
    const L = t.agent?.loop;
    if (!L?.held) return S;
    const text = `${L.rounds[L.rounds.length - 1].turn.reply.statements.map((/** @type {any} */ x) => x.sql).join('\n\n')}\n`;
    return withTab({ ...S, form: { ...S.form, [key]: text } }, t.id, (x) => ({ ...x, sel: null, agent: { ...x.agent, used: true } }));
  }
  if (c.set) return withTab(S, t.id, (x) => ({ ...x, ...c.set }));
  if (c.joinKind) {
    const text = S.form[key] ?? '';
    const j = joinsOf(text)[c.joinKind.index];
    if (!j || j.kind === 'from') return S;
    const words = /** @type {Record<string, string>} */ ({ inner: 'INNER JOIN', left: 'LEFT JOIN', right: 'RIGHT JOIN', full: 'FULL JOIN', cross: 'CROSS JOIN' })[c.joinKind.kind];
    let next = text.slice(0, j.at) + words + text.slice(j.at + j.len);
    // A cross join has no predicate: its ON goes with it.
    if (c.joinKind.kind === 'cross' && j.on) { const i = next.indexOf(` ON ${j.on}`, j.at); if (i >= 0) next = next.slice(0, i) + next.slice(i + ` ON ${j.on}`.length); }
    return { ...S, form: { ...S.form, [key]: next } };
  }
  if (c.addJoin) {
    const text = S.form[key] ?? '';
    const J = joinsOf(text);
    const last = J[J.length - 1];
    const end = last ? text.indexOf('\n', last.at + last.len) : -1;
    const kw = /** @type {Record<string, string>} */ ({ inner: 'JOIN', left: 'LEFT JOIN', right: 'RIGHT JOIN', full: 'FULL JOIN' })[c.addJoin.kind ?? 'left'] ?? 'LEFT JOIN';
    const line = `\n${kw} ${c.addJoin.table} AS ${c.addJoin.alias} ON ${c.addJoin.on}`;
    const next = end < 0 ? text.replace(/;?\s*$/, `${line};`) : text.slice(0, end) + line + text.slice(end);
    return { ...S, form: { ...S.form, [key]: next } };
  }
  if (c.actualPlan) return withTab(S, t.id, (x) => ({ ...x, actualPlan: !x.actualPlan }));
  if (c.resultsView) return withTab(S, t.id, (x) => ({ ...x, view: c.resultsView }));
  if (c.snippet) return { ...S, form: { ...S.form, [key]: `${S.form[key] ?? ''}${D.surface.sql.snippets[c.snippet]}` } };
  if (c.insert) return { ...S, form: { ...S.form, [key]: `${S.form[key] ?? ''}${c.insert}` } };
  if (c.format) return { ...S, form: { ...S.form, [key]: formatSql(S.form[key] ?? '') } };
  if (c.export) return { ...S, toast: { kind: 'export-sql', tab: t.id } };
  if (c.pin) return { ...S, inv: { ...S.inv, snapshots: [...S.inv.snapshots, snapshotOf(S, t, c.pin, D)] } };
  return S;
}
/** The parameters a statement declares, by name. @param {string} text */
const paramsIn = (text) => Object.fromEntries([...text.matchAll(/DECLARE\s+(@\w+)\s+[\w()]+(?:\(\d+\))?\s*=\s*('(?:[^']|'')*'|N'(?:[^']|'')*'|[\w.-]+)/gi)].map((m) => [m[1], m[2]]));
/** Keywords upper-cased and clauses on their own lines. @param {string} s */
function formatSql(s) {
  return s.replace(/\b(select|from|where|join|left join|inner join|group by|order by|having|on|and|or|union all|cross apply|outer apply)\b/gi, (m) => m.toUpperCase());
}
/** A result pinned as a snapshot: its rows as they came back, the text that produced them, when, on which session, and its digest. @param {any} S @param {any} t @param {any} p @param {any} D */
function snapshotOf(S, t, p, D) {
  const run = t.runs[p.run ?? t.runs.length - 1];
  const res = run.answers.flatMap((/** @type {any} */ a) => a.results ?? [])[p.result ?? 0];
  const text = JSON.stringify({ columns: res.columns, rows: res.rows }, (_, v) => (v && typeof v === 'object' && 'toString' in v && v.constructor?.name === 'Bin' ? String(v) : v));
  return { id: `snap-${S.inv.snapshots.length + 1}`, at: run.at, pinned: S.now, text: run.text, session: run.session, target: run.target, columns: res.columns.map((/** @type {any} */ c) => c.name), rows: res.rows.length, digest: `sha256:${sha(text)}`, data: text };
}

/** Let the engine retry what was waiting after a change; their answers land on the tabs that asked. @param {any} S @param {any} D */
function settle(S, D) {
  const db = S.engine.db;
  if (!db) return S;
  const done = db.tick();
  if (!done?.length) return S;
  let out = S;
  for (const d of done) {
    const tab = out.tabs.find((/** @type {any} */ x) => x.kind === 'sql' && x.session === d.spid && x.runs.length && x.runs[x.runs.length - 1].state === 'waiting');
    if (!tab) continue;
    out = withTab(out, tab.id, (x) => ({ ...x, runs: x.runs.map((/** @type {any} */ r, /** @type {number} */ i) => (i === x.runs.length - 1 ? { ...r, state: d.answer.state === 'waiting' ? 'waiting' : 'done', answers: [...r.answers.slice(0, -1), { ...r.answers[r.answers.length - 1], ...d.answer, released: true }], releasedAt: out.now } : r)) }));
  }
  return out;
}

/* ------------------------------------------------------------------ claims */
/** @param {any} S @param {any} t @param {any} c @param {any} D */
function claimStep(S, t, c, D) {
  if (c.set) return withTab(S, t.id, (x) => ({ ...x, ...c.set }));
  if (c.record) {
    const text = S.form[`claim:${t.id}`] ?? '';
    return withTab(S, t.id, (x) => ({ ...x, recorded: { text, at: S.now, by: 'engineer' }, entries: [...x.entries, { kind: 'claim', at: S.now, text }] }));
  }
  if (c.finding) {
    const F = findingsOf(worldOf(S, D), D, t, S.now);
    const p = F.props[c.finding.prop];
    const finding = c.finding.value ?? p?.auto?.finding;
    // A finding cites the rows that show it: each line that reached the same finding, its cited rows (or every row it read) by table and key,
    // and the stretches capture didn't cover. The evidence package carries them as they were read.
    const lines = (p?.lines ?? []).filter((/** @type {any} */ l) => l.finding === finding);
    const cites = (lines.length ? lines : p?.lines ?? []).flatMap((/** @type {any} */ l) => (l.cite?.length ? l.cite : l.rows ?? []).slice(0, 20).map((/** @type {any} */ row) => ({ line: l.id, table: l.sources?.[0]?.table ?? null, key: l.sources?.[0] ? keyOf(D, l.sources[0].table, row) : null, row })));
    const gaps = lines.flatMap((/** @type {any} */ l) => (l.coverage?.gaps ?? []).map((/** @type {any} */ g) => ({ line: l.id, ...g })));
    return withTab(S, t.id, (x) => ({ ...x, entries: [...x.entries, { kind: 'finding', at: S.now, prop: c.finding.prop, subject: p?.subject ?? null, finding, by: c.finding.by ?? 'engineer', note: S.form[`note:${t.id}`] ?? '', cites, gaps }] }));
  }
  if (c.entry) return withTab(S, t.id, (x) => ({ ...x, entries: [...x.entries, { kind: c.entry, at: S.now, text: S.form[`note:${t.id}`] ?? '' }] }));
  return S;
}

/* ------------------------------------------------------------------ investigation */
/** The investigation saved: tabs, layout, selections, the SQL as typed, frozen memberships, snapshots, claims and notes, as a new version. @param {any} S @param {any} D */
function saveInvestigation(S, D) {
  const name = S.form.invName || S.inv.name || D.surface.inv.untitled;
  const doc = { name, savedAt: iso7(S.now), zone: S.zone, layout: S.layout, active: S.tabs.findIndex((/** @type {any} */ x) => x.id === S.active), sel: S.sel, tabs: S.tabs.map((/** @type {any} */ x) => tabDocOf(S, x)), cohorts: S.inv.cohorts.map((/** @type {any} */ k) => ({ name: k.name, q: k.q, members: k.keys.length })), snapshots: S.inv.snapshots.map(({ data, ...k }) => k), notes: S.inv.notes };
  const text = JSON.stringify(doc);
  const v = { n: S.inv.versions.length + 1, at: S.now, digest: `sha256:${sha(text)}`, doc };
  return { ...S, inv: { ...S.inv, name, versions: [...S.inv.versions, v] }, toast: { kind: 'saved', n: v.n, digest: v.digest } };
}
/** What a tab saves: what it shows, never its results (a result is a snapshot, kept on its own). @param {any} S @param {any} x */
function tabDocOf(S, x) {
  if (x.kind === 'sql') return { kind: 'sql', text: S.form[`sql:${x.id}`] ?? '', executed: x.runs.map((/** @type {any} */ r) => ({ at: iso7(r.at), text: r.text, session: r.session })) };
  const { id, ...rest } = x;
  return rest;
}
/** The evidence package: the original rows each finding cites, their source keys and digests, the queries and their receipts, findings and gaps. @param {any} S @param {any} D */
function packageOf(S, D) {
  const W = worldOf(S, D);
  const cited = new Set(S.tabs.flatMap((/** @type {any} */ x) => (x.kind === 'run' ? [x.run] : x.kind === 'compare' ? x.runs : x.kind === 'claim' && x.run ? [x.run] : [])));
  const held = tablesAt(W.tables, S.now);
  const rows = [...cited].flatMap((id) => {
    const r = W.byId.get(id);
    if (!r) return [];
    return Object.entries(held).flatMap(([table, rs]) => /** @type {any[]} */ (rs).filter((x) => x.run_id === id).map((x) => ({ table, key: keyOf(D, table, x), row: Object.fromEntries(Object.entries(x).filter(([k]) => k !== 'content').map(([k, v]) => [k, typeof v === 'function' ? v() : v])) })));
  });
  // What each finding of a claim cites, as it was read when the finding was recorded.
  for (const x of S.tabs.filter((/** @type {any} */ y) => y.kind === 'claim')) for (const e of x.entries.filter((/** @type {any} */ y) => y.kind === 'finding')) for (const ct of e.cites ?? []) if (ct.table) rows.push({ table: ct.table, key: ct.key, row: ct.row, cites: { prop: e.prop, finding: e.finding, line: ct.line, subject: e.subject } });
  const queries = S.tabs.filter((/** @type {any} */ x) => x.kind === 'sql').flatMap((/** @type {any} */ x) => x.runs.map((/** @type {any} */ r) => ({ text: r.text, at: iso7(r.at), session: r.session, target: r.target, rows: r.answers.reduce((/** @type {number} */ s, /** @type {any} */ a) => s + (a.results ?? []).reduce((/** @type {number} */ k, /** @type {any} */ z) => k + z.rows.length, 0), 0), ...observed(r.answers) })));
  const body = { name: S.inv.name ?? D.surface.inv.untitled, made: iso7(S.now), database: D.objects.read.database, rows, queries, snapshots: S.inv.snapshots.map(({ data, ...k }) => k), findings: S.tabs.filter((/** @type {any} */ x) => x.kind === 'claim').flatMap((/** @type {any} */ x) => x.entries), gaps: [...cited].flatMap((id) => (W.tables['evidence.run_capture_issue'] ?? []).filter((/** @type {any} */ i) => i.run_id === id)) };
  const text = JSON.stringify(body);
  const pkg = { n: S.inv.packages.length + 1, at: S.now, rows: rows.length, queries: queries.length, bytes: new TextEncoder().encode(text).length, digest: `sha256:${sha(text)}`, body };
  return { ...S, inv: { ...S.inv, packages: [...S.inv.packages, pkg] }, toast: { kind: 'package', n: pkg.n, digest: pkg.digest, rows: pkg.rows } };
}
/** What a query returned, as packed: each result's columns and rows, and their digest. @param {any[]} answers */
function observed(answers) {
  const results = answers.flatMap((/** @type {any} */ a) => (a.results ?? []).map((/** @type {any} */ z) => ({ columns: z.columns, rows: z.rows })));
  return { results, digest: `sha256:${sha(JSON.stringify(results))}` };
}

/**
 * An opened package's commands: its digest checked against its own bytes, its cited rows checked against the database by key, and a packed
 * query run again on a session of its own, the new observation kept beside the packed one. @param {any} S @param {any} t @param {any} c @param {any} D
 */
function packageStep(S, t, c, D) {
  if (c.set) return withTab(S, t.id, (x) => ({ ...x, ...c.set }));
  const pkg = S.inv.packages.find((/** @type {any} */ p) => p.n === t.package);
  if (!pkg) return S;
  if (c.verify) {
    const digest = `sha256:${sha(JSON.stringify(pkg.body))}`;
    return withTab(S, t.id, (x) => ({ ...x, verified: { at: S.now, digest, match: digest === pkg.digest } }));
  }
  if (c.reproduce) {
    const now = tablesAt(worldOf(S, D).tables, S.now);
    const val = (/** @type {any} */ v) => (typeof v === 'function' ? v() : v);
    const states = pkg.body.rows.map((/** @type {any} */ r) => {
      const held = (now[r.table] ?? []).find((/** @type {any} */ x) => Object.entries(r.key ?? {}).every(([k, v]) => val(x[k]) === v));
      if (!held) return { state: 'gone', cols: [] };
      const cols = Object.keys(r.row).filter((k) => JSON.stringify(val(held[k])) !== JSON.stringify(r.row[k]));
      return { state: cols.length ? 'changed' : 'same', cols, now: Object.fromEntries(cols.map((k) => [k, val(held[k])])) };
    });
    const count = (/** @type {string} */ k) => states.filter((/** @type {any} */ x) => x.state === k).length;
    return withTab(S, t.id, (x) => ({ ...x, reproduced: { at: S.now, states, same: count('same'), changed: count('changed'), gone: count('gone') } }));
  }
  if (c.rerun != null) {
    const q = pkg.body.queries[c.rerun];
    if (!q) return S;
    const db = dbOf(S, D);
    const session = t.session ?? db.open({ login: D.fixture.principals.find((/** @type {any} */ p) => p.me).identifier, program: 'SideFX Run Analysis', host: 'workbench' }).spid;
    const answers = batchesOf(q.text).flatMap((b) => Array.from({ length: b.repeat }, () => db.execute(session, b.sql, { plan: 'none', line: b.line })));
    const o = observed(answers);
    S = withTab(S, t.id, (x) => ({ ...x, session, reruns: { ...(x.reruns ?? {}), [c.rerun]: { at: S.now, atText: iso7(S.now).slice(0, 19).replace('T', ' '), ...o } } }));
    return settle(S, D);
  }
  return S;
}

/** A row's key, by its table's primary key. @param {any} D @param {string} table @param {any} row */
export function keyOf(D, table, row) {
  const o = [...D.objects.objects, ...D.proposed.objects].find((/** @type {any} */ x) => `${x.schema}.${x.name}` === table);
  const pk = o?.indexes?.find((/** @type {any} */ i) => i.primary)?.keys ?? Object.keys(row).slice(0, 1);
  return Object.fromEntries(pk.map((/** @type {string} */ k) => { const c = k.replace(/ DESC$/, ''); const v = row[c]; return [c, typeof v === 'function' ? v() : v]; }));
}
/**
 * A fresh workspace opened on a saved investigation or a package: the same tabs and selections, nothing else carried over. A package's rows
 * are its own (frozen), and running its queries again is a new observation beside them. @param {any} S @param {any} D @param {any} what
 */
function reopen(S, D, what) {
  const v = what.version != null ? S.inv.versions[what.version - 1] : S.inv.versions[S.inv.versions.length - 1];
  const pkg = what.package != null ? S.inv.packages[what.package - 1] : S.inv.packages[S.inv.packages.length - 1];
  let F = initial(D, { tabs: [] });
  // The same database: every run it holds, this workspace's own submissions among them; nothing of the workspace (tabs, sessions, forms).
  F = { ...F, added: S.added, now: S.now, fresh: true, inv: { ...F.inv, name: S.inv.name, versions: S.inv.versions, packages: S.inv.packages, snapshots: S.inv.snapshots, opened: { version: v?.n ?? null, package: pkg?.n ?? null } }, zone: v?.doc.zone ?? S.zone, layout: v?.doc.layout ?? S.layout };
  F.engine.clock.t = S.now;
  for (const tab of v?.doc.tabs ?? []) {
    if (tab.kind === 'sql') { F = openTab(F, { kind: 'sql', text: tab.text }, D); continue; }
    F = openTab(F, tab, D);
    const last = F.tabs[F.tabs.length - 1];
    F = { ...F, tabs: F.tabs.map((/** @type {any} */ x) => (x.id === last.id ? { ...x, ...tab, id: x.id } : x)) };
  }
  if (pkg) F = openTab(F, { kind: 'package', package: pkg.n }, D);
  // Opened from a package, the package is in front; opened from a version, the tab that was.
  return { ...F, sel: v?.doc.sel ?? null, active: what.package != null && pkg ? F.tabs[F.tabs.length - 1].id : F.tabs[v?.doc.active ?? 0]?.id ?? F.active };
}

/** The whole workspace for a state. @param {any} S @param {any} D @param {any} [cache] */
export function view(S, D, cache = {}) { return shell(S, D, cache); }

/** The command a list's choice sends, the same for a person's choice and a scene's (data-cmd-select names the list). @param {string} name @param {string} value */
export function selectCmd(name, value) {
  if (name === 'pageSize') return { pageSize: Number(value) };
  if (name === 'group') return { group: value || null };
  if (name === 'snippet') return value ? { snippet: value } : null;
  if (name.startsWith('bind:')) return { bind: { op: name.slice(5), model: value || null } };
  return { set: { [name]: value } };
}
export { SEQ };
