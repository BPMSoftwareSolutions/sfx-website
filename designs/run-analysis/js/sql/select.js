// @ts-check
import { SqlError, T, Bin, DT, compare, keyOf, castTo, mkType, outValue } from './values.js';
import { compile, resolveCol, hasAgg, hasWin, jkey, exprSql } from './expr.js';
import { aggregate, computeWindow, cmpKeys } from './agg.js';
import { visible, copyRow, concatRows } from './storage.js';
import { parseJson, parsePath, walk, jsonText, jsonType } from './json.js';

/**
 * Query preparation and execution.
 * prepareQuery compiles a query once against its scope and returns {cols, run(env)}; run returns {rows, plan}.
 * @typedef {{cols:any[],run:(env:any, existsOnly?:boolean)=>{rows:any[][],plan:any},correlated:boolean,into?:string[],assign?:(string|null)[]}} Prepared
 */
const lc = (s) => s.toLowerCase();
const OPS = { inner: 'Inner Join', left: 'Left Outer Join', right: 'Right Outer Join', full: 'Full Outer Join', cross: 'Inner Join' };
let nodeSeq = 0;
/** @param {any} rt */
const mkNode = (rt, op, o = {}) => (rt.wantPlan ? { id: 0, op, logical: o.logical, object: o.object, predicate: o.predicate, estimatedRows: Math.max(0, Math.round(o.est ?? 1)), actualRows: o.actual, actualExecutions: 1, own: o.own ?? 0.0003, children: o.children || [] } : null);
/** assign ids, subtree costs and shares */
export function finalizePlan(root, actual) {
  if (!root) return null;
  let n = 0; const total = (function sum(x) { return x.own + x.children.reduce((a, c) => a + sum(c), 0); })(root);
  (function fin(x) { x.id = n++; x.estimatedCost = +(x.own + x.children.reduce((a, c) => a + (fin(c), c.estimatedCost), 0)).toFixed(6); x.costShare = total ? +(x.own / total).toFixed(4) : 0; if (!actual) { delete x.actualRows; delete x.actualExecutions; } delete x.own; for (const k of Object.keys(x)) if (x[k] === undefined) delete x[k]; })(root);
  return root;
}
const scanCost = (rows) => 0.0032831 + rows * 0.0000011;

// ---------- analysis helpers ----------
/** column references of an expression, not descending into subqueries @returns {{parts:string[]}[]|null} null when it holds a subquery or window */
function colRefs(n, out = []) {
  if (!n || typeof n !== 'object') return out;
  if (Array.isArray(n)) { for (const x of n) if (colRefs(x, out) === null) return null; return out; }
  if (n.k === 'sub' || n.k === 'exists' || n.k === 'insub' || n.k === 'quant') return null;
  if (n.k === 'fn' && n.over) return null;
  if (n.k === 'col') { out.push(n); return out; }
  for (const k in n) if (k !== 't' && n[k] && typeof n[k] === 'object') if (colRefs(n[k], out) === null) return null;
  return out;
}
const conjuncts = (e, out = []) => { if (!e) return out; if (e.k === 'and') { conjuncts(e.l, out); conjuncts(e.r, out); } else out.push(e); return out; };
/** which of the described sources owns a column reference: index, -1 none (outer), -2 ambiguous */
function owner(ref, srcs) {
  const name = lc(ref.parts[ref.parts.length - 1]); const q = ref.parts.length > 1 ? lc(ref.parts[ref.parts.length - 2]) : null; let found = -1, n = 0;
  srcs.forEach((s, i) => { if (q !== null && lc(s.alias) !== q) return; if (s.cols.some((c) => lc(c) === name)) { if (found !== i) n++; found = i; } });
  return n > 1 ? -2 : found;
}
/** describe the sources of a FROM tree: alias, column names, pushability */
function describeFrom(node, rt, ctes, nullable, applyRight, out = []) {
  if (!node) return out;
  switch (node.k) {
    case 'join': {
      const lN = nullable || node.jt === 'right' || node.jt === 'full', rN = nullable || node.jt === 'left' || node.jt === 'full';
      describeFrom(node.l, rt, ctes, lN, applyRight, out); describeFrom(node.r, rt, ctes, rN, applyRight || node.jt === 'applyc' || node.jt === 'applyo', out); break;
    }
    case 'table': {
      const t = resolveSource(node, rt, ctes);
      out.push({ node, alias: node.alias || node.parts[node.parts.length - 1], cols: t.cols.map((c) => c.name), pushable: t.kind === 'table' && !nullable && !applyRight });
      break;
    }
    default: out.push({ node, alias: node.alias || '', cols: node.cols || [], pushable: false, unknownCols: true });
  }
  return out;
}

/** a table name resolves to a CTE, a temp table, a virtual view or a stored table */
function resolveSource(node, rt, ctes) {
  const parts = node.parts;
  if (parts.length === 1 && ctes && ctes.has(lc(parts[0]))) { const c = ctes.get(lc(parts[0])); return { kind: 'cte', cols: c.prep.cols, cte: c }; }
  const v = rt.db.virtualTable(parts, rt);
  if (v) return { kind: 'virtual', cols: v.cols, v };
  const tbl = rt.db.findTable(parts, rt.session);
  if (!tbl) throw new SqlError(208, `Invalid object name '${parts.filter((p, i) => i >= parts.length - 2 || false).join('.') || parts.join('.')}'.`);
  return { kind: 'table', cols: tbl.cols, tbl };
}

// ---------- FROM ----------
/**
 * @param {*} node @param {{rt:any,parentScope:any,ctes:Map<string,any>|null,conj:{ast:any,used:boolean}[],srcs:any[],track:string|null}} fx
 * @returns {{cols:any[],run:(env:any)=>{rows:any[][],plan:any}}}
 */
function prepareFrom(node, fx) {
  const { rt } = fx;
  switch (node.k) {
    case 'table': return prepareTable(node, fx);
    case 'derived': {
      const prep = prepareQuery(node.q, fx.parentScope, { rt, ctes: fx.ctes });
      const cols = prep.cols.map((c, i) => ({ name: node.cols ? node.cols[i] ?? c.name : c.name, alias: node.alias, t: c.t }));
      if (prep.correlated) fx.flag.v = true;
      return { cols, run: (env) => prep.run(env) };
    }
    case 'values': {
      const sc = { cols: [], parent: fx.parentScope };
      const rows = node.rows.map((r) => r.map((e) => compile(e, { rt, scope: sc, prepSub: (q, s) => prepareQuery(q, s, { rt, ctes: fx.ctes }) })));
      if (sc.outerRef) fx.flag.v = true;
      const ncol = rows[0].length;
      const cols = Array.from({ length: ncol }, (_, i) => ({ name: node.cols ? node.cols[i] : `Column${i + 1}`, alias: node.alias, t: rows[0][i].t }));
      return { cols, run: (env) => ({ rows: rows.map((r) => r.map((f) => f([], env))), plan: mkNode(rt, 'Constant Scan', { est: rows.length, actual: rows.length }) }) };
    }
    case 'func': return prepareFunc(node, fx);
    case 'join': return prepareJoin(node, fx);
    default: throw new SqlError(102, 'Incorrect syntax near FROM.', { level: 15 });
  }
}

function prepareTable(node, fx) {
  const { rt } = fx;
  const src = resolveSource(node, rt, fx.ctes);
  const alias = node.alias || node.parts[node.parts.length - 1];
  const track = fx.track && (lc(alias) === fx.track || (src.tbl && lc(src.tbl.key) === fx.track || lc(node.parts[node.parts.length - 1]) === fx.track));
  const cols = src.cols.map((c) => ({ name: c.name, alias, t: c.t }));
  if (track) cols.push({ name: '$ent', alias, t: T.int, hidden: true });
  if (src.kind === 'cte') {
    const c = src.cte;
    return { cols: c.prep.cols.map((x, i) => ({ name: c.cols ? c.cols[i] ?? x.name : x.name, alias, t: x.t })), run: (env) => c.prep.run(env) };
  }
  if (src.kind === 'virtual') return { cols, run: () => { const v = src.v.rows(); return { rows: v, plan: mkNode(rt, 'Table Scan', { object: `${node.parts.join('.')} AS ${alias}`, est: v.length, actual: v.length, own: scanCost(v.length) }) }; } };
  const tbl = src.tbl;
  const scope = { cols: cols.filter((c) => !c.hidden), parent: fx.parentScope };
  // pushed-down predicates: conjuncts that reference only this source
  const mine = fx.srcs.findIndex((s) => s.node === node);
  const pushed = [];
  if (mine >= 0 && fx.srcs[mine].pushable) {
    for (const cj of fx.conj) {
      if (cj.used) continue;
      const refs = colRefs(cj.ast); if (!refs) continue;
      const owners = refs.map((r) => owner(r, fx.srcs));
      if (owners.some((o) => o === -2)) continue;
      const own = owners.filter((o) => o >= 0);
      if (own.length === 0 || own.some((o) => o !== mine)) continue;
      const fnode = compile(cj.ast, { rt, scope, prepSub: () => { throw new SqlError(102, 'subquery in pushed predicate'); } });
      cj.used = true; pushed.push({ ast: cj.ast, f: fnode });
    }
  }
  if (scope.outerRef) fx.flag.v = true;
  // seek analysis on the primary key's leading column
  const pkNames = tbl.pk.map((i) => lc(tbl.cols[i].name));
  const colOfLead = (e) => e && e.k === 'col' && lc(e.parts[e.parts.length - 1]) === pkNames[0] && (e.parts.length === 1 || lc(e.parts[e.parts.length - 2]) === lc(alias) || lc(e.parts[e.parts.length - 2]) === lc(tbl.name));
  const isConst = (e) => e && (e.k === 'lit' || e.k === 'var' || (e.k === 'fn' && !colRefs(e)?.length));
  const seekish = (p) => { const a = p.ast; if (a.k === 'cmp' && ['=', '<', '>', '<=', '>='].includes(a.op)) return (colOfLead(a.l) && isConst(a.r)) || (colOfLead(a.r) && isConst(a.l)); if (a.k === 'between') return colOfLead(a.e); if (a.k === 'in' && !a.neg) return colOfLead(a.e); if (a.k === 'like' && !a.neg) return colOfLead(a.e) && a.pat.k === 'lit' && !/^[%_]/.test(String(a.pat.v)); return false; };
  const seekPreds = tbl.pk.length ? pushed.filter(seekish) : [];
  const eqs = pushed.filter((p) => p.ast.k === 'cmp' && p.ast.op === '=');
  const eqCols = new Set(); const eqConst = new Map();
  for (const p of eqs) { const [a, b] = [p.ast.l, p.ast.r]; for (const [c, v] of [[a, b], [b, a]]) if (c.k === 'col' && isConst(v)) { const nm = lc(c.parts[c.parts.length - 1]); if (pkNames.includes(nm)) { eqCols.add(nm); eqConst.set(nm, compile(v, { rt, scope: { cols: [], parent: fx.parentScope }, prepSub: () => { throw new SqlError(102, 'x'); } })); } } }
  const fullPk = tbl.pk.length > 0 && pkNames.every((n) => eqCols.has(n));
  // nonclustered index seek on a leading key
  let ixSeek = null;
  if (!seekPreds.length) for (const ix of tbl.indexes || []) { if (ix.primary) continue; const lead = lc(String(ix.keys[0]).replace(/\s+(asc|desc)$/i, '')); const p = pushed.find((q) => q.ast.k === 'cmp' && q.ast.op === '=' && [q.ast.l, q.ast.r].some((c) => c.k === 'col' && lc(c.parts[c.parts.length - 1]) === lc(lead))); if (p) { ixSeek = { ix, p }; break; } }
  const predText = pushed.map((p) => exprSql(p.ast)).join(' AND ');
  const rowsNow = () => tbl.count();
  const hint = new Set(node.hints || []);
  const estimate = () => { const n = rowsNow(); if (!pushed.length) return n; if (fullPk) return 1; let sel = 1; for (const p of pushed) { const a = p.ast; sel *= a.k === 'cmp' && a.op === '=' ? 0.1 : a.k === 'in' ? Math.min(1, 0.1 * a.list.length) : 0.333; } return Math.max(1, n * sel); };
  const run = (env) => {
    const out = [];
    const vis = hint.has('NOLOCK') || hint.has('READUNCOMMITTED') ? { mode: 'dirty', tid: 0, seq: 0 } : rt.vis;
    const lockMode = hint.has('UPDLOCK') ? 'U' : hint.has('READCOMMITTEDLOCK') || hint.has('HOLDLOCK') || hint.has('SERIALIZABLE') ? 'S' : rt.lockRead ? 'S' : null;
    const rows = tbl.getRows(); let touched = 0;
    let cand = null;
    if (fullPk) { const key = tbl.pk.map((i) => keyOf(castTo(eqConst.get(pkNames[tbl.pk.indexOf(i)])([], env), tbl.cols[i].t))).join('\u0001') + '\u0001'; const pos = tbl.pkIndex().get(key); cand = pos === undefined ? [] : [pos]; }
    const n = cand ? cand.length : rows.length;
    for (let ci = 0; ci < n; ci++) {
      const pos = cand ? cand[ci] : ci; const data = visible(rows[pos], vis); if (!data) continue;
      let ok = true;
      for (const p of seekPreds) if (p.f(data, env) !== true) { ok = false; break; }
      if (!ok) continue;
      touched++;
      if (lockMode) rt.noteRead(tbl, data, lockMode);
      for (const p of pushed) if (!seekPreds.includes(p) && p.f(data, env) !== true) { ok = false; break; }
      if (!ok) continue;
      if (track) { const r = copyRow(data, 1); r[data.length] = pos; out.push(r); } else out.push(data);
    }
    const scanned = seekPreds.length || fullPk ? touched : (cand ? cand.length : rows.length);
    rt.addRead(tbl, seekPreds.length || fullPk || ixSeek ? Math.max(touched, 1) : scanned);
    let plan = null;
    if (rt.wantPlan) {
      const op = fullPk || seekPreds.length ? 'Clustered Index Seek' : ixSeek ? 'Index Seek' : tbl.pk.length ? 'Clustered Index Scan' : 'Table Scan';
      const obj = `${tbl.key} AS ${alias}` + (ixSeek ? ` [${ixSeek.ix.name}]` : '');
      plan = mkNode(rt, op, { object: obj, predicate: predText || undefined, est: estimate(), actual: out.length, own: scanCost(fullPk ? 1 : seekPreds.length || ixSeek ? Math.max(out.length, 1) : rows.length) });
    }
    return { rows: out, plan };
  };
  return { cols, run };
}

function prepareFunc(node, fx) {
  const { rt } = fx; const name = node.name.replace(/^sys\./, '');
  const sc = { cols: [], parent: fx.parentScope };
  const cx = { rt, scope: sc, prepSub: (q, s) => prepareQuery(q, s, { rt, ctes: fx.ctes }) };
  const args = node.args.map((a) => compile(a, cx));
  if (sc.outerRef) fx.flag.v = true;
  const alias = node.alias || name;
  const plan = (n) => mkNode(rt, 'Table-valued function', { object: name.toUpperCase(), est: 10, actual: n, own: 0.0001 + n * 0.00001 });
  if (name === 'string_split') {
    const cols = [{ name: 'value', alias, t: T.nvarchar }];
    return { cols, run: (env) => { const s = args[0]([], env), sep = args[1]([], env); if (s === null) return { rows: [], plan: plan(0) }; const rows = String(s).split(String(sep)).map((x) => [x]); return { rows, plan: plan(rows.length) }; } };
  }
  if (name === 'generate_series') {
    return { cols: [{ name: 'value', alias, t: T.int }], run: (env) => { const a = Number(args[0]([], env)), b = Number(args[1]([], env)), st = args[2] ? Number(args[2]([], env)) : 1; const rows = []; for (let v = a; st > 0 ? v <= b : v >= b; v += st) rows.push([v]); return { rows, plan: plan(rows.length) }; } };
  }
  if (name === 'openjson') {
    const withCols = node.with;
    const cols = withCols ? withCols.map((w) => ({ name: w.name, alias, t: w.type })) : [{ name: 'key', alias, t: { k: 'nvarchar', len: 4000 } }, { name: 'value', alias, t: T.nvarchar }, { name: 'type', alias, t: T.int }];
    return {
      cols,
      run: (env) => {
        const j = args[0]([], env); if (j === null) return { rows: [], plan: plan(0) };
        const r = parseJson(String(j)); if (!r.ok) throw new SqlError(13609, 'JSON text is not properly formatted. Unexpected character is found at position 0.');
        let base = r.v;
        if (args[1]) { const w = walk(base, parsePath(String(args[1]([], env)))); if (!w.found) return { rows: [], plan: plan(0) }; base = w.v; }
        if (base === null || typeof base !== 'object') return { rows: [], plan: plan(0) };
        const entries = Array.isArray(base) ? base.map((v, i) => [String(i), v]) : Object.entries(base);
        let rows;
        if (!withCols) rows = entries.map(([k, v]) => [k, jsonText(v), jsonType(v)]);
        else rows = (Array.isArray(base) ? base : entries.map(([, v]) => v)).map((item) => withCols.map((w) => {
          const steps = parsePath(w.path || '$.' + w.name); const g = walk(item, steps);
          if (!g.found || g.v === null) return null;
          if (w.asJson) return typeof g.v === 'object' ? JSON.stringify(g.v) : null;
          if (typeof g.v === 'object') return null;
          return castTo(typeof g.v === 'boolean' ? (g.v ? 1 : 0) : g.v, w.type, { src: typeof g.v === 'number' ? T.float : T.nvarchar });
        }));
        if (withCols && !Array.isArray(base)) rows = [withCols.map((w) => { const g = walk(base, parsePath(w.path || '$.' + w.name)); if (!g.found || g.v === null) return null; if (w.asJson) return typeof g.v === 'object' ? JSON.stringify(g.v) : null; if (typeof g.v === 'object') return null; return castTo(g.v, w.type, { src: T.nvarchar }); })];
        return { rows, plan: plan(rows.length) };
      },
    };
  }
  throw new SqlError(208, `Invalid object name '${node.name}'.`);
}

function sideOf(ast, Lcols, Rcols) {
  const refs = colRefs(ast); if (!refs) return 'x';
  let l = false, r = false;
  const find = (cols, ref) => { const name = lc(ref.parts[ref.parts.length - 1]); const q = ref.parts.length > 1 ? lc(ref.parts[ref.parts.length - 2]) : null; return cols.some((c) => !c.hidden && lc(c.name) === name && (q === null || (c.alias && lc(c.alias) === q))); };
  for (const ref of refs) { const a = find(Lcols, ref), b = find(Rcols, ref); if (a && b) return 'x'; if (a) l = true; else if (b) r = true; }
  return l && r ? 'x' : l ? 'L' : r ? 'R' : 'o';
}

function prepareJoin(node, fx) {
  const { rt } = fx;
  const L = prepareFrom(node.l, fx);
  const apply = node.jt === 'applyc' || node.jt === 'applyo';
  const R = prepareFrom(node.r, apply ? { ...fx, parentScope: { cols: L.cols, parent: fx.parentScope }, conj: [], srcs: [] } : fx);
  const cols = L.cols.concat(R.cols);
  const scope = { cols, parent: fx.parentScope };
  const cx = { rt, scope, prepSub: (q, s) => prepareQuery(q, s, { rt, ctes: fx.ctes }) };
  if (apply) fx.flag.v = true;
  const nl = L.cols.length, nr = R.cols.length;
  const nullR = new Array(nr).fill(null), nullL = new Array(nl).fill(null);
  const mk = (a, b) => concatRows(a, b);
  if (apply) {
    return {
      cols,
      run: (env) => {
        const l = L.run(env); const out = []; let rplan = null, n = 0;
        for (const lr of l.rows) { const r = R.run({ row: lr, parent: env }); n++; if (!rplan) rplan = r.plan; if (r.rows.length) for (const rr of r.rows) out.push(mk(lr, rr)); else if (node.jt === 'applyo') out.push(mk(lr, nullR)); }
        const plan = rt.wantPlan ? mkNode(rt, 'Nested Loops', { logical: node.jt === 'applyc' ? 'Cross Apply' : 'Outer Apply', est: Math.max(l.rows.length, 1), actual: out.length, children: [l.plan, rplan].filter(Boolean), own: 0.0001 + l.rows.length * 0.00000418 }) : null;
        return { rows: out, plan };
      },
    };
  }
  // split ON into hashable equalities and a residual
  const lsc = { cols: L.cols, parent: fx.parentScope }, rsc = { cols: R.cols, parent: fx.parentScope };
  const pairs = []; const resid = [];
  for (const cj of conjuncts(node.on)) {
    if (cj.k === 'cmp' && cj.op === '=') {
      const a = sideOf(cj.l, L.cols, R.cols), b = sideOf(cj.r, L.cols, R.cols);
      if (a === 'L' && b === 'R') { pairs.push({ l: compile(cj.l, { ...cx, scope: lsc }), r: compile(cj.r, { ...cx, scope: rsc }), ast: cj }); continue; }
      if (a === 'R' && b === 'L') { pairs.push({ l: compile(cj.r, { ...cx, scope: lsc }), r: compile(cj.l, { ...cx, scope: rsc }), ast: cj }); continue; }
    }
    resid.push(cj);
  }
  const residF = resid.length ? compile(resid.reduce((a, b) => ({ k: 'and', l: a, r: b })), cx) : null;
  if (scope.outerRef || lsc.outerRef || rsc.outerRef) fx.flag.v = true;
  const jt = node.jt;
  const predText = node.on ? exprSql(node.on) : undefined;
  return {
    cols,
    run: (env) => {
      const l = L.run(env), r = R.run(env); const out = [];
      const lrows = l.rows, rrows = r.rows;
      const rMatched = jt === 'right' || jt === 'full' ? new Uint8Array(rrows.length) : null;
      if (pairs.length) {
        const map = new Map();
        for (let i = 0; i < rrows.length; i++) {
          let key = ''; let nul = false;
          for (const p of pairs) { const v = p.r(rrows[i], env); if (v === null || v === undefined) { nul = true; break; } key += keyOf(v) + '\u0001'; }
          if (nul) continue; const b = map.get(key); if (b) b.push(i); else map.set(key, [i]);
        }
        for (const lr of lrows) {
          let key = ''; let nul = false;
          for (const p of pairs) { const v = p.l(lr, env); if (v === null || v === undefined) { nul = true; break; } key += keyOf(v) + '\u0001'; }
          let hit = false;
          const b = nul ? null : map.get(key);
          if (b) for (const i of b) { const row = mk(lr, rrows[i]); if (residF && residF(row, env) !== true) continue; hit = true; if (rMatched) rMatched[i] = 1; out.push(row); }
          if (!hit && (jt === 'left' || jt === 'full')) out.push(mk(lr, nullR));
        }
      } else {
        for (const lr of lrows) {
          let hit = false;
          for (let i = 0; i < rrows.length; i++) { const row = mk(lr, rrows[i]); if (residF && residF(row, env) !== true) continue; hit = true; if (rMatched) rMatched[i] = 1; out.push(row); }
          if (!hit && (jt === 'left' || jt === 'full')) out.push(mk(lr, nullR));
        }
      }
      if (rMatched) for (let i = 0; i < rrows.length; i++) if (!rMatched[i]) out.push(mk(nullL, rrows[i]));
      let plan = null;
      if (rt.wantPlan) {
        const le = l.plan ? l.plan.estimatedRows : lrows.length, re = r.plan ? r.plan.estimatedRows : rrows.length;
        const est = pairs.length ? Math.max(le, re) : jt === 'cross' ? le * re : (le * re) / 10;
        plan = mkNode(rt, pairs.length ? 'Hash Match' : 'Nested Loops', { logical: OPS[jt], predicate: predText, est, actual: out.length, children: [l.plan, r.plan].filter(Boolean), own: 0.0178 + (lrows.length + rrows.length) * 0.0000066 });
      }
      return { rows: out, plan };
    },
  };
}

// ---------- queries ----------
/** @param {*} q @param {any} parentScope @param {{rt:any,ctes:Map<string,any>|null}} cx0 @returns {Prepared} */
export function prepareQuery(q, parentScope, cx0, opts = {}) {
  const { rt } = cx0;
  let ctes = cx0.ctes;
  if (q.ctes && q.ctes.length) {
    ctes = new Map(ctes || []);
    for (const c of q.ctes) {
      const prep = prepareCte(c, parentScope, { rt, ctes });
      ctes.set(lc(c.name), { prep, cols: c.cols });
    }
  }
  const body = q.body;
  let p;
  if (body.k === 'select') p = prepareSelect(body, q, parentScope, { rt, ctes }, opts);
  else p = prepareSetBody(body, q, parentScope, { rt, ctes });
  return p;
}

function prepareCte(c, parentScope, cx) {
  const { rt } = cx; const name = lc(c.name);
  const body = c.q.body;
  const refs = (n) => JSON.stringify(n).toLowerCase().includes(`"parts":["${name}"]`);
  if (body.k === 'setop' && body.op === 'union' && body.all && refs(body.r)) {
    const anchor = prepareQuery({ k: 'query', ctes: [], body: body.l, order: null }, parentScope, cx);
    const cols = anchor.cols.map((x, i) => ({ name: c.cols ? c.cols[i] ?? x.name : x.name, alias: null, t: x.t }));
    const work = { rows: [] };
    const ctes2 = new Map(cx.ctes || []);
    ctes2.set(name, { prep: { cols, run: () => ({ rows: work.rows, plan: null }), correlated: false }, cols: null });
    const rec = prepareQuery({ k: 'query', ctes: [], body: body.r, order: null }, parentScope, { rt, ctes: ctes2 });
    return {
      cols, correlated: false,
      run: (env) => {
        let cur = anchor.run(env).rows; const all = cur.slice(); let depth = 0;
        while (cur.length) { if (++depth > 100) throw new SqlError(530, 'The statement terminated. The maximum recursion 100 has been exhausted before statement completion.'); work.rows = cur; cur = rec.run(env).rows; all.push(...cur); }
        return { rows: all, plan: mkNode(rt, 'Concatenation', { est: all.length, actual: all.length }) };
      },
    };
  }
  const prep = prepareQuery(c.q, parentScope, cx);
  return { ...prep, cols: prep.cols.map((x, i) => ({ ...x, name: c.cols ? c.cols[i] ?? x.name : x.name })) };
}

function finishOrder(rt, rows, plan, q, offsetF, fetchF, env, estIn) {
  if (offsetF) {
    const off = Number(offsetF([], env)), n = fetchF ? Number(fetchF([], env)) : Infinity;
    rows = rows.slice(off, n === Infinity ? undefined : off + n);
    if (rt.wantPlan) plan = mkNode(rt, 'Top', { logical: 'Top', est: Math.min(estIn, n), actual: rows.length, children: [plan], own: 0.0001 });
  }
  return { rows, plan };
}

function prepareSetBody(body, q, parentScope, cx) {
  const { rt } = cx;
  const sub = (b) => (b.k === 'paren' ? prepareQuery(b.q, parentScope, cx) : b.k === 'select' ? prepareSelect(b, { order: null }, parentScope, cx, {}) : prepareSetBody(b, { order: null }, parentScope, cx));
  const L = sub(body.l), R = sub(body.r);
  if (L.cols.length !== R.cols.length) throw new SqlError(205, 'All queries combined using a UNION, INTERSECT or EXCEPT operator must have an equal number of expressions in their target lists.');
  const cols = L.cols;
  const scope = { cols, parent: parentScope };
  const ecx = { rt, scope, prepSub: (qq, s) => prepareQuery(qq, s, cx) };
  const order = q.order ? q.order.map((o) => { if (o.e.k === 'lit' && typeof o.e.v === 'number') return { idx: o.e.v - 1, desc: o.desc }; const r = resolveCol(scope, o.e.parts); return { idx: r.idx, desc: o.desc }; }) : null;
  const offF = q.offset ? compile(q.offset, ecx) : null, fetF = q.fetch ? compile(q.fetch, ecx) : null;
  return {
    cols, correlated: !!(scope.outerRef || L.correlated || R.correlated),
    run: (env) => {
      const l = L.run(env), r = R.run(env); let rows;
      const key = (row) => row.map(keyOf).join('\u0001');
      if (body.op === 'union') { rows = l.rows.concat(r.rows); if (!body.all) { const seen = new Set(); rows = rows.filter((x) => { const k = key(x); if (seen.has(k)) return false; seen.add(k); return true; }); } }
      else { const rk = new Set(r.rows.map(key)); const seen = new Set(); rows = l.rows.filter((x) => { const k = key(x); if (seen.has(k)) return false; seen.add(k); return body.op === 'intersect' ? rk.has(k) : !rk.has(k); }); }
      let plan = null;
      if (rt.wantPlan) { plan = mkNode(rt, body.op === 'union' ? 'Concatenation' : 'Hash Match', { logical: body.op === 'union' ? undefined : body.op === 'intersect' ? 'Right Semi Join' : 'Left Anti Semi Join', est: l.rows.length + r.rows.length, actual: rows.length, children: [l.plan, r.plan].filter(Boolean), own: 0.0002 }); if (body.op === 'union' && !body.all) plan = mkNode(rt, 'Distinct Sort', { est: rows.length, actual: rows.length, children: [plan], own: 0.01 }); }
      if (order) rows = rows.slice().sort((a, b) => { for (const o of order) { const c = compare(a[o.idx], b[o.idx]); if (c) return o.desc ? -c : c; } return 0; });
      if (order && rt.wantPlan) plan = mkNode(rt, 'Sort', { est: rows.length, actual: rows.length, children: [plan], own: 0.0113 + rows.length * 0.00001 });
      return finishOrder(rt, rows, plan, q, offF, fetF, env, rows.length);
    },
  };
}

/** @returns {Prepared} */
function prepareSelect(sel, q, parentScope, cx, opts) {
  const { rt } = cx; const { ctes } = cx;
  const prepSubFor = (scope) => (qq, s) => { const p = prepareQuery(qq, s, { rt, ctes }); return p; };
  // ---- FROM
  let source;
  const flag = { v: false };
  const conj = conjuncts(sel.where).map((ast) => ({ ast, used: false }));
  let srcs = [];
  if (sel.from) {
    srcs = describeFrom(sel.from, rt, ctes, false, false);
    source = prepareFrom(sel.from, { rt, parentScope, ctes, conj, srcs, track: opts.track || null, flag });
  } else source = { cols: [], run: () => ({ rows: [[]], plan: mkNode(rt, 'Constant Scan', { est: 1, actual: 1, own: 0.0000001 }) }) };
  const sc = { cols: source.cols, parent: parentScope };
  const base = { rt, scope: sc, q: null, prepSub: prepSubFor(sc) };
  // residual WHERE
  const residual = conj.filter((c) => !c.used).map((c) => c.ast);
  const whereF = residual.length ? compile(residual.reduce((a, b) => ({ k: 'and', l: a, r: b })), base) : null;
  const whereText = residual.map(exprSql).join(' AND ');
  // ---- expand select items
  /** @type {{name:string,ast:any,assign?:string,op?:string}[]} */
  const items = [];
  for (const it of sel.items) {
    if (it.star) {
      const vis = sc.cols.filter((c) => !c.hidden && (!it.qual || (c.alias && lc(c.alias) === lc(it.qual))));
      if (it.qual && !vis.length) throw new SqlError(208, `Invalid object name '${it.qual}'.`);
      for (const c of vis) items.push({ name: c.name, ast: { k: 'col', parts: c.alias ? [c.alias, c.name] : [c.name], exact: true } });
    } else items.push({ name: it.alias ?? (it.e.k === 'col' ? it.e.parts[it.e.parts.length - 1] : ''), ast: it.e, assign: it.assign, op: it.op });
  }
  const grouped = !!sel.group || items.some((i) => hasAgg(i.ast)) || hasAgg(sel.having) || (q.order || []).some((o) => hasAgg(o.e));
  const holder = { u: /** @type {any} */ (null) };
  const qi = { holder, aggs: [], wins: [], keys: /** @type {any} */ (null), allowAgg: true, allowWin: true };
  let groupF = [];
  if (grouped) {
    qi.keys = [];
    for (const g of sel.group || []) {
      const f = compile(g, base); groupF.push(f);
      let col; if (g.k === 'col') { const rc = resolveCol(sc, g.parts); if (rc.depth === 0) col = rc.idx; }
      qi.keys.push({ json: jkey(g), col, t: f.t });
    }
  }
  const ex = { rt, scope: sc, q: qi, prepSub: prepSubFor(sc) };
  const itemF = items.map((i) => compile(i.ast, ex));
  const havingF = sel.having ? compile(sel.having, ex) : null;
  // ---- ORDER BY
  const outNames = items.map((i) => lc(i.name));
  const orderSpec = (q.order || []).map((o) => {
    if (o.e.k === 'lit' && typeof o.e.v === 'number') { const i = o.e.v - 1; if (i < 0 || i >= items.length) throw new SqlError(108, `The ORDER BY position number ${o.e.v} is out of range of the number of items in the select list.`); return { out: i, desc: o.desc }; }
    if (o.e.k === 'col' && o.e.parts.length === 1) { const i = outNames.indexOf(lc(o.e.parts[0])); if (i >= 0 && outNames.filter((n) => n === lc(o.e.parts[0])).length === 1) return { out: i, desc: o.desc }; }
    return { f: compile(o.e, ex), desc: o.desc };
  });
  const offF = q.offset ? compile(q.offset, base) : null, fetF = q.fetch ? compile(q.fetch, base) : null;
  const topF = sel.top ? compile(sel.top.e, base) : null;
  const cols = items.map((i, n) => ({ name: i.name, alias: null, t: itemF[n].t || T.unk }));
  const assign = items.some((i) => i.assign) ? items.map((i) => i.assign || null) : undefined;
  const hasWins = qi.wins.length > 0;
  const correlatedNow = () => !!sc.outerRef || flag.v;
  const prep = {
    cols: opts.raw ? source.cols : cols, assign, into: sel.into || undefined,
    get correlated() { return correlatedNow(); },
    run: (env, existsOnly) => {
      const src = source.run(env); let rows = src.rows; let plan = src.plan;
      if (whereF) {
        const out = []; for (let i = 0; i < rows.length; i++) if (whereF(rows[i], env) === true) out.push(rows[i]);
        if (rt.wantPlan) plan = mkNode(rt, 'Filter', { predicate: whereText, est: Math.max(1, rows.length / 3), actual: out.length, children: [plan], own: 0.0000001 * rows.length });
        rows = out;
      }
      if (opts.raw) return { rows, plan };
      if (existsOnly && !grouped && !hasWins) return { rows: rows.length ? [[1]] : [], plan };
      // units
      /** @type {any[]|null} */ let units = null;
      const ev = (u, f) => { holder.u = u; return f(u.row, env); };
      if (grouped) {
        const groups = new Map(); const gl = [];
        if (groupF.length) {
          for (const r of rows) { let k = ''; const keys = new Array(groupF.length); for (let i = 0; i < groupF.length; i++) { keys[i] = groupF[i](r, env); k += keyOf(keys[i]) + '\u0001'; } let g = groups.get(k); if (!g) { g = { rows: [], keys }; groups.set(k, g); gl.push(g); } g.rows.push(r); }
        } else gl.push({ rows, keys: [] });
        units = gl.map((g) => ({ row: g.rows[0] || new Array(sc.cols.length).fill(null), keys: g.keys, rows: g.rows, aggVals: [], win: [] }));
        for (const u of units) { holder.u = u; u.aggVals = qi.aggs.map((a) => aggregate(a, u.rows, (f, r) => f(r, env))); }
        if (havingF) units = units.filter((u) => { holder.u = u; return havingF(u.row, env) === true; });
        if (rt.wantPlan) plan = mkNode(rt, 'Stream Aggregate', { logical: 'Aggregate', est: groupF.length ? Math.max(1, rows.length / 10) : 1, actual: units.length, children: [plan], own: 0.0000009 * rows.length + 0.0001 });
      } else if (hasWins) units = rows.map((r) => ({ row: r, win: [] }));
      if (hasWins) {
        qi.wins.forEach((w, i) => computeWindow(w, i, /** @type {any[]} */ (units), ev));
        if (rt.wantPlan) { plan = mkNode(rt, 'Segment', { est: rows.length, actual: units.length, children: [plan], own: 0.0001 }); plan = mkNode(rt, 'Window Aggregate', { logical: 'Window Aggregate', est: rows.length, actual: units.length, children: [plan], own: 0.0005 * 0 + 0.002 + units.length * 0.0000025 }); }
      }
      // project
      const out = [];
      const nitems = itemF.length, hasOrder = orderSpec.length > 0;
      const count = units ? units.length : rows.length;
      for (let i = 0; i < count; i++) {
        const r = units ? units[i].row : rows[i]; if (units) holder.u = units[i];
        const o = new Array(nitems); for (let k = 0; k < nitems; k++) o[k] = itemF[k](r, env);
        let ks = null; if (hasOrder) { ks = orderSpec.map((s) => (s.f ? s.f(r, env) : o[/** @type {number} */ (s.out)])); }
        out.push({ o, ks });
      }
      if (rt.wantPlan && hasWins === false && !grouped && itemF.some((f) => f.t && false)) plan = plan;
      let res = out;
      if (sel.distinct) { const seen = new Set(); res = res.filter((x) => { const k = x.o.map(keyOf).join('\u0001'); if (seen.has(k)) return false; seen.add(k); return true; }); if (rt.wantPlan) plan = mkNode(rt, 'Sort', { logical: 'Distinct Sort', est: Math.max(1, out.length / 2), actual: res.length, children: [plan], own: 0.0113 + out.length * 0.00001 }); }
      if (hasOrder) { res = res.slice().sort((a, b) => cmpKeys(a.ks, b.ks, orderSpec)); if (rt.wantPlan) plan = mkNode(rt, 'Sort', { est: res.length, actual: res.length, children: [plan], own: 0.0113 + res.length * 0.00001 }); }
      let final = res.map((x) => x.o);
      if (topF) {
        let n = Number(topF([], env)); if (sel.top.percent) n = Math.ceil((final.length * n) / 100);
        if (n < 0) throw new SqlError(1031, 'Percent values must be between 0 and 100.');
        const inN = final.length; final = final.slice(0, n);
        if (rt.wantPlan) plan = mkNode(rt, 'Top', { logical: 'Top', est: Math.min(inN, n), actual: final.length, children: [plan], own: 0.0001 });
      }
      if (rt.wantPlan && itemF.length && source.cols.length && !grouped && !hasWins && items.some((i) => i.ast.k !== 'col')) plan = mkNode(rt, 'Compute Scalar', { est: final.length, actual: final.length, children: [plan], own: 0.0000001 * final.length });
      return finishOrder(rt, final, plan, q, offF, fetF, env, final.length);
    },
  };
  return prep;
}

export { describeFrom, resolveSource };
/** run a DML source: rows of the target joined with its FROM, with the target's position in the last hidden column of its alias */
export function prepareTargeted(from, where, target, parentScope, cx) {
  const sel = { k: 'select', distinct: false, top: null, items: [{ star: true }], into: null, from, where, group: null, having: null };
  return prepareSelect(sel, { order: null }, parentScope, cx, { track: lc(target), raw: true });
}
export { outValue, Bin, DT, mkType };
