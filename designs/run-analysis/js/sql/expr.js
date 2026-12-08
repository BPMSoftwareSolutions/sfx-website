// @ts-check
import { SqlError, T, Bin, DT, castTo, compare, cmpOp, keyOf, likeRegex, isStr, isInt, isNum, isTime, toText, zoneOffset, parseDT } from './values.js';
import { FUNCS, AGG_NAMES, WIN_ONLY, asDT } from './funcs.js';
import { exprSql } from './parse.js';

/**
 * Expression compiler. An expression becomes a closure `(row, env) => value` with a static type `.t`.
 * `row` is the current row of the enclosing scope; `env` is the chain of outer rows `{row, parent}` for correlated references.
 * @typedef {{cols:{name:string,alias?:string|null,t:any,hidden?:boolean}[],parent:Scope|null,outerRef?:boolean}} Scope
 */
const norm = (s) => s.toLowerCase();

/** @param {Scope} scope @param {string[]} parts */
export function resolveCol(scope, parts) {
  const name = norm(parts[parts.length - 1]);
  const qual = parts.length > 1 ? norm(parts[parts.length - 2]) : null;
  const chain = [];
  for (let sc = scope, depth = 0; sc; sc = sc.parent, depth++) {
    chain.push(sc);
    let found = -1, n = 0;
    for (let i = 0; i < sc.cols.length; i++) {
      const c = sc.cols[i];
      if (c.hidden || norm(c.name) !== name) continue;
      if (qual !== null && (!c.alias || norm(c.alias) !== qual)) continue;
      if (found < 0) found = i;
      n++;
    }
    if (n > 1) throw new SqlError(209, `Ambiguous column name '${parts[parts.length - 1]}'.`);
    if (found >= 0) { for (let i = 0; i < depth; i++) chain[i].outerRef = true; return { depth, idx: found, col: sc.cols[found] }; }
  }
  if (qual !== null && !scopeHasAlias(scope, qual)) throw new SqlError(4104, `The multi-part identifier "${parts.join('.')}" could not be bound.`);
  throw new SqlError(207, `Invalid column name '${parts[parts.length - 1]}'.`);
}
function scopeHasAlias(scope, q) { for (let sc = scope; sc; sc = sc.parent) if (sc.cols.some((c) => c.alias && norm(c.alias) === q)) return true; return false; }

const withT = (f, t) => { f.t = t; return f; };
const NUMRANK = { bit: 0, tinyint: 1, smallint: 2, int: 3, bigint: 4, decimal: 5, numeric: 5, money: 5, real: 6, float: 7 };
export function arithType(op, a, b) {
  if (op === '+' && (isStr(a) || isStr(b)) && !(isNum(a) || isNum(b))) return a && a.k === 'nvarchar' || b && b.k === 'nvarchar' || (a && a.k === 'nchar') || (b && b.k === 'nchar') ? T.nvarchar : T.varchar;
  if (isTime(a) && isNum(b)) return a;
  if (isTime(a) && isTime(b)) return T.dt2;
  const ra = NUMRANK[a?.k] ?? (isStr(a) ? 3 : 3), rb = NUMRANK[b?.k] ?? (isStr(b) ? 3 : 3);
  const r = Math.max(ra, rb);
  if (r === 5) { const x = a.k === 'decimal' ? a : T.dec, y = b.k === 'decimal' ? b : T.dec; return { k: 'decimal', p: 38, s: op === '*' ? Math.min(38, (x.s || 0) + (y.s || 0)) : op === '/' ? Math.max(6, (x.s || 0)) : Math.max(x.s || 0, y.s || 0) }; }
  if (r >= 6) return T.float;
  return r <= 3 ? T.int : T.bigint;
}
const toNum = (v, t) => {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') { const x = v.trim(); if (/^[+-]?\d+$/.test(x)) return Number(x); if (/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(x)) return Number(x); throw new SqlError(245, `Conversion failed when converting the varchar value '${v}' to data type int.`); }
  throw new SqlError(8117, `Operand data type ${v instanceof DT ? v.kind : 'varbinary'} is invalid for arithmetic operator.`);
};
function arith(op, a, b, rt) {
  if (a === null || b === null || a === undefined || b === undefined) return null;
  if (a instanceof DT) { if (typeof b === 'number' && (op === '+' || op === '-')) return new DT(a.sec + (op === '+' ? b : -b) * 86400, a.frac, a.off, a.kind, a.scale); throw new SqlError(8117, `Operand data type ${a.kind} is invalid for ${op === '+' ? 'add' : 'subtract'} operator.`); }
  if (op === '+' && typeof a === 'string' && typeof b === 'string') return a + b;
  if (a instanceof Bin || b instanceof Bin) { if (op === '+') return new Bin({ bytes: Uint8Array.from([...(a instanceof Bin ? a.bytes : []), ...(b instanceof Bin ? b.bytes : [])]) }); throw new SqlError(8117, 'Operand data type varbinary is invalid for arithmetic operator.'); }
  const x = toNum(a), y = toNum(b);
  switch (op) {
    case '+': return x + y; case '-': return x - y; case '*': return x * y;
    case '/': if (y === 0) throw new SqlError(8134, 'Divide by zero error encountered.'); return rt.intDiv ? Math.trunc(x / y) : x / y;
    case '%': if (y === 0) throw new SqlError(8134, 'Divide by zero error encountered.'); return x % y;
    case '&': return Number(BigInt(Math.trunc(x)) & BigInt(Math.trunc(y))); case '|': return Number(BigInt(Math.trunc(x)) | BigInt(Math.trunc(y))); case '^': return Number(BigInt(Math.trunc(x)) ^ BigInt(Math.trunc(y)));
  }
  return null;
}

/** @param {*} node */
function hasAgg(node) {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) return node.some(hasAgg);
  if (node.k === 'fn' && !node.over && AGG_NAMES.has(node.name)) return true;
  if (node.k === 'sub' || node.k === 'exists' || node.k === 'insub' || node.k === 'quant') return node.k === 'insub' || node.k === 'quant' ? hasAgg(node.e || node.l) : false;
  for (const k in node) if (k !== 't' && hasAgg(node[k])) return true;
  return false;
}
export { hasAgg };
export function hasWin(node) {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) return node.some(hasWin);
  if (node.k === 'fn' && node.over) return true;
  if (node.k === 'sub' || node.k === 'exists') return false;
  for (const k in node) if (k !== 't' && hasWin(node[k])) return true;
  return false;
}
const jkey = (n) => JSON.stringify(n, (k, v) => (k === 't' ? undefined : v));
export { jkey };

/**
 * @param {*} ast
 * @param {{rt:any, scope:Scope, q?:any, inAgg?:boolean, prepSub:(q:any, scope:Scope)=>any}} cx
 * @returns {((r:any[], e:any)=>any) & {t:any}}
 */
export function compile(ast, cx) {
  const { rt } = cx;
  const q = cx.q;
  // grouped queries: an expression equal to a GROUP BY expression reads that key
  if (q && q.keys && !cx.inAgg) {
    if (ast.k === 'col') {
      const rc = resolveCol(cx.scope, ast.parts);
      if (rc.depth === 0) {
        const gi = q.keys.findIndex((g) => g.col === rc.idx);
        if (gi >= 0) return withT((r, e) => q.holder.u.keys[gi], rc.col.t);
        throw new SqlError(8120, `Column '${ast.parts.join('.')}' is invalid in the select list because it is not contained in either an aggregate function or the GROUP BY clause.`);
      }
    } else if (ast.k !== 'lit' && ast.k !== 'var') {
      const j = jkey(ast); const gi = q.keys.findIndex((g) => g.json === j);
      if (gi >= 0) return withT((r, e) => q.holder.u.keys[gi], q.keys[gi].t);
    }
  }
  const c = (n) => compile(n, cx);
  switch (ast.k) {
    case 'lit': {
      let v = ast.v; if (v && typeof v === 'object') v = new Bin({ hex: v.hex });
      return withT(() => v, ast.t);
    }
    case 'var': {
      const name = ast.name.toLowerCase();
      if (name.startsWith('@@')) { const t = name === '@@version' ? T.nvarchar : T.int; return withT(() => rt.sysVar(name), name === '@@rowcount' || name === '@@spid' || name === '@@trancount' || name === '@@error' ? T.int : t); }
      const ent = rt.frame.vars.get(name);
      return withT(() => { const x = rt.frame.vars.get(name); if (!x) throw new SqlError(137, `Must declare the scalar variable "${ast.name}".`); return x.v; }, ent ? ent.t : T.unk);
    }
    case 'col': {
      const rc = resolveCol(cx.scope, ast.parts);
      if (q && q.keys && !cx.inAgg && rc.depth === 0) throw new SqlError(8120, `Column '${ast.parts.join('.')}' is invalid in the select list because it is not contained in either an aggregate function or the GROUP BY clause.`);
      const { depth, idx } = rc;
      if (depth === 0) return withT((r) => r[idx], rc.col.t);
      if (depth === 1) return withT((r, e) => e.row[idx], rc.col.t);
      return withT((r, e) => { let x = e; for (let i = 1; i < depth; i++) x = x.parent; return x.row[idx]; }, rc.col.t);
    }
    case 'bin': {
      const l = c(ast.l), r = c(ast.r); const t = arithType(ast.op, l.t, r.t);
      const intDiv = isInt(t);
      const ctx = { intDiv };
      if (ast.op === '+' && isStr(t)) return withT((x, e) => { const a = l(x, e), b = r(x, e); return a === null || b === null ? null : typeof a === 'string' && typeof b === 'string' ? a + b : arith('+', a, b, ctx); }, t);
      const lim = t.k === 'int' ? [-2147483648, 2147483647] : t.k === 'smallint' ? [-32768, 32767] : t.k === 'tinyint' ? [0, 255] : null;
      return withT((x, e) => { const v = arith(ast.op, l(x, e), r(x, e), ctx); if (lim && typeof v === 'number' && (v < lim[0] || v > lim[1])) throw new SqlError(8115, `Arithmetic overflow error converting expression to data type ${t.k}.`); return v; }, t);
    }
    case 'neg': { const e1 = c(ast.e); return withT((x, e) => { const v = e1(x, e); return v === null ? null : -v; }, e1.t); }
    case 'bnot': { const e1 = c(ast.e); return withT((x, e) => { const v = e1(x, e); return v === null ? null : ~v; }, e1.t); }
    case 'cmp': {
      const l = c(ast.l), r = c(ast.r), op = ast.op;
      return withT((x, e) => cmpOp(op, l(x, e), r(x, e)), T.bit);
    }
    case 'and': { const l = c(ast.l), r = c(ast.r); return withT((x, e) => { const a = l(x, e); if (a === false) return false; const b = r(x, e); if (b === false) return false; return a === null || b === null ? null : true; }, T.bit); }
    case 'or': { const l = c(ast.l), r = c(ast.r); return withT((x, e) => { const a = l(x, e); if (a === true) return true; const b = r(x, e); if (b === true) return true; return a === null || b === null ? null : false; }, T.bit); }
    case 'not': { const e1 = c(ast.e); return withT((x, e) => { const v = e1(x, e); return v === null ? null : !v; }, T.bit); }
    case 'isnull': { const e1 = c(ast.e), neg = ast.neg; return withT((x, e) => (e1(x, e) === null) !== neg, T.bit); }
    case 'in': {
      const e1 = c(ast.e), list = ast.list.map(c), neg = ast.neg;
      const constList = ast.list.every((n) => n.k === 'lit');
      let set = null;
      return withT((x, e) => {
        const v = e1(x, e); if (v === null) return null;
        let hit = false, sawNull = false;
        if (constList && !(v instanceof DT)) { if (!set) { set = new Set(); for (const f of list) { const w = f(x, e); if (w === null) sawNull = true; else set.add(keyOf(w)); } set.hasNull = sawNull; } hit = set.has(keyOf(v)); sawNull = set.hasNull; }
        else for (const f of list) { const w = f(x, e); if (w === null) sawNull = true; else if (compare(v, w) === 0) { hit = true; break; } }
        const res = hit ? true : sawNull ? null : false;
        return neg && res !== null ? !res : res;
      }, T.bit);
    }
    case 'insub': {
      const e1 = c(ast.e), sub = cx.prepSub(ast.q, cx.scope), neg = ast.neg; let cache = null;
      return withT((x, e) => {
        const v = e1(x, e); if (v === null) return null;
        let rs;
        if (cache && !sub.correlated) rs = cache; else { const rr = sub.run({ row: x, parent: e }); rs = { set: new Set(), hasNull: false, rows: rr.rows }; for (const row of rr.rows) { if (row[0] === null) rs.hasNull = true; else rs.set.add(keyOf(row[0])); } if (!sub.correlated) cache = rs; }
        let hit = rs.set.has(keyOf(v)); if (!hit && !(typeof v === 'string' || typeof v === 'number')) hit = rs.rows.some((row) => row[0] !== null && compare(v, row[0]) === 0);
        const res = hit ? true : rs.hasNull ? null : false; return neg && res !== null ? !res : res;
      }, T.bit);
    }
    case 'quant': {
      const l = c(ast.l), sub = cx.prepSub(ast.q, cx.scope);
      return withT((x, e) => { const v = l(x, e); const rows = sub.run({ row: x, parent: e }).rows; let unknown = false; for (const row of rows) { const t = cmpOp(ast.op, v, row[0]); if (ast.quant === 'any') { if (t === true) return true; if (t === null) unknown = true; } else { if (t === false) return false; if (t === null) unknown = true; } } return ast.quant === 'any' ? (unknown ? null : false) : unknown ? null : true; }, T.bit);
    }
    case 'between': {
      const e1 = c(ast.e), lo = c(ast.lo), hi = c(ast.hi), neg = ast.neg;
      return withT((x, e) => { const v = e1(x, e); const a = cmpOp('>=', v, lo(x, e)), b = cmpOp('<=', v, hi(x, e)); const res = a === false || b === false ? false : a === null || b === null ? null : true; return neg && res !== null ? !res : res; }, T.bit);
    }
    case 'like': {
      const e1 = c(ast.e), pat = c(ast.pat), esc = ast.esc ? c(ast.esc) : null, neg = ast.neg; let lastP = null, lastRe = null;
      return withT((x, e) => {
        const v = e1(x, e), p = pat(x, e); if (v === null || p === null) return null;
        const ec = esc ? esc(x, e) : undefined; const key = p + '\u0001' + (ec || '');
        if (key !== lastP) { lastRe = likeRegex(String(p), ec || undefined); lastP = key; }
        const res = lastRe.test(toText(v) ?? ''); return neg ? !res : res;
      }, T.bit);
    }
    case 'exists': { const sub = cx.prepSub(ast.q, cx.scope); let cache; return withT((x, e) => { if (cache !== undefined && !sub.correlated) return cache; const v = sub.run({ row: x, parent: e }, true).rows.length > 0; if (!sub.correlated) cache = v; return v; }, T.bit); }
    case 'sub': {
      const sub = cx.prepSub(ast.q, cx.scope); let cache; let have = false;
      return withT((x, e) => {
        if (have && !sub.correlated) return cache;
        const rows = sub.run({ row: x, parent: e }).rows;
        if (rows.length > 1) throw new SqlError(512, 'Subquery returned more than 1 value. This is not permitted when the subquery follows =, !=, <, <= , >, >= or when the subquery is used as an expression.');
        const v = rows.length ? rows[0][0] : null; if (!sub.correlated) { cache = v; have = true; } return v;
      }, sub.cols[0] ? sub.cols[0].t : T.unk);
    }
    case 'case': {
      const op = ast.operand ? c(ast.operand) : null; const whens = ast.whens.map((w) => ({ w: c(w.w), t: c(w.t) })); const els = ast.els ? c(ast.els) : null;
      const t = (whens.find((w) => w.t.t && w.t.t.k !== 'null') || { t: els || { t: T.unk } }).t.t;
      return withT((x, e) => {
        for (const w of whens) { const hit = op ? cmpOp('=', op(x, e), w.w(x, e)) : w.w(x, e); if (hit === true) return w.t(x, e); }
        return els ? els(x, e) : null;
      }, t);
    }
    case 'cast': { const e1 = c(ast.e), t = ast.type, tr = ast.try; return withT((x, e) => castTo(e1(x, e), t, { try: tr, src: e1.t }), t); }
    case 'convert': { const e1 = c(ast.e), t = ast.type, tr = ast.try, st = ast.style ? c(ast.style) : null; return withT((x, e) => castTo(e1(x, e), t, { try: tr, src: e1.t, style: st ? st(x, e) : undefined }), t); }
    case 'attz': {
      const e1 = c(ast.e), tz = c(ast.tz);
      return withT((x, e) => { const v = e1(x, e); if (v === null) return null; const off = zoneOffset(String(tz(x, e))); const d = asDT(v, 'datetimeoffset'); if (d.kind === 'datetimeoffset') return new DT(d.sec, d.frac, off, 'datetimeoffset', d.scale); return new DT(d.sec - off * 60, d.frac, off, 'datetimeoffset', d.scale); }, T.dto);
    }
    case 'fn': return compileFn(ast, cx, c);
    default: throw new SqlError(102, `Incorrect syntax near '${ast.k}'.`, { level: 15 });
  }
}

function compileFn(ast, cx, c) {
  const { rt } = cx; const q = cx.q; const name = ast.name;
  if (ast.over) return compileWindow(ast, cx, c);
  if (AGG_NAMES.has(name)) {
    if (!q || !q.allowAgg) throw new SqlError(147, `An aggregate may not appear in the WHERE clause unless it is in a subquery contained in a HAVING clause or a select list, and the column being aggregated is an outer reference.`);
    const cin = { ...cx, inAgg: true };
    const args = ast.args.map((a) => compile(a, cin));
    const within = ast.within ? ast.within.map((o) => ({ f: compile(o.e, cin), desc: o.desc })) : null;
    const json = jkey(ast); let idx = q.aggs.findIndex((a) => a.json === json);
    if (idx < 0) {
      const at = args[0] ? args[0].t : T.int;
      let t = T.int;
      switch (name) {
        case 'count': t = T.int; break; case 'count_big': t = T.bigint; break;
        case 'sum': t = isInt(at) ? (at.k === 'bigint' ? T.bigint : T.int) : at.k === 'decimal' ? { k: 'decimal', p: 38, s: at.s } : T.float; break;
        case 'avg': t = isInt(at) ? T.int : at.k === 'decimal' ? { k: 'decimal', p: 38, s: Math.max(6, at.s || 0) } : T.float; break;
        case 'min': case 'max': t = at; break;
        case 'string_agg': t = at.k === 'nvarchar' ? T.nvarchar : T.varchar; break;
        default: t = T.float;
      }
      idx = q.aggs.push({ json, name, distinct: ast.distinct, star: ast.star, args, within, t }) - 1;
    }
    const t = q.aggs[idx].t;
    return withT(() => q.holder.u.aggVals[idx], t);
  }
  if (WIN_ONLY.has(name)) throw new SqlError(10753, `The function '${name}' must have an OVER clause.`);
  const ac = ast.args.map(c);
  const ts = ac.map((f) => f.t);
  switch (name) {
    case 'coalesce': { const t = (ac.find((f) => f.t && f.t.k !== 'null') || { t: T.unk }).t; return withT((x, e) => { for (const f of ac) { const v = f(x, e); if (v !== null && v !== undefined) return v; } return null; }, t); }
    case 'isnull': { const [a, b] = ac; return withT((x, e) => { const v = a(x, e); return v !== null ? v : castTo(b(x, e), a.t.k === 'null' ? b.t : a.t, { src: b.t }); }, a.t.k === 'null' ? b.t : a.t); }
    case 'nullif': { const [a, b] = ac; return withT((x, e) => { const v = a(x, e); return cmpOp('=', v, b(x, e)) === true ? null : v; }, a.t); }
    case 'iif': { const [cnd, a, b] = ac; return withT((x, e) => (cnd(x, e) === true ? a(x, e) : b(x, e)), a.t.k === 'null' ? b.t : a.t); }
    case 'choose': { const [i, ...rest] = ac; return withT((x, e) => { const n = i(x, e); if (n === null || n < 1 || n > rest.length) return null; return rest[n - 1](x, e); }, rest[0] ? rest[0].t : T.unk); }
    case 'try_cast': case 'try_convert': break;
    default:
  }
  // user-defined scalar function
  if (name.includes('.') && !FUNCS[name]) {
    const fnImpl = rt.db.userFunctions.get(name);
    const known = rt.db.knownFunction(name);
    if (!fnImpl && !known) throw new SqlError(195, `'${ast.name}' is not a recognized built-in function name.`);
    return withT((x, e) => { if (!fnImpl) throw new SqlError(208, `The function '${name}' is not available in this design.`); return fnImpl(ac.map((f) => f(x, e))); }, known ? known.ret : T.unk);
  }
  const fn = FUNCS[name];
  if (!fn) { const uf = rt.db.userFunctions.get(name); if (uf) return withT((x, e) => uf(ac.map((f) => f(x, e))), T.unk); throw new SqlError(195, `'${ast.name}' is not a recognized built-in function name.`); }
  const ret = fn.ret(ts);
  const dtArgs = name === 'dateadd' || name === 'datediff' || name === 'datediff_big' || name === 'datepart' || name === 'datename' || name === 'datetrunc';
  if (fn.raw) return withT((x, e) => fn.f(ac.map((f) => f(x, e)), rt, ts), ret);
  return withT((x, e) => {
    const a = new Array(ac.length);
    for (let i = 0; i < ac.length; i++) { const v = ac[i](x, e); if (v === null || v === undefined) { if (!(dtArgs && i === 0)) return null; } a[i] = v; }
    return fn.f(a, rt, ts);
  }, ret);
}

/** window functions register with the query and read their value from the current unit */
function compileWindow(ast, cx, c) {
  const q = cx.q;
  if (!q || !q.allowWin) throw new SqlError(4108, 'Windowed functions can only appear in the SELECT or ORDER BY clauses.');
  const name = ast.name;
  const json = jkey(ast);
  let idx = q.wins.findIndex((w) => w.json === json);
  if (idx < 0) {
    const args = ast.args.map(c);
    const part = ast.over.part.map(c);
    const order = ast.over.order.map((o) => ({ f: c(o.e), desc: o.desc }));
    const within = ast.within ? ast.within.map((o) => ({ f: c(o.e), desc: o.desc })) : null;
    let t = T.bigint;
    if (['lag', 'lead', 'first_value', 'last_value', 'min', 'max'].includes(name)) t = args[0].t;
    else if (name === 'ntile') t = T.int;
    else if (name === 'count') t = T.int; else if (name === 'count_big') t = T.bigint;
    else if (name === 'sum') t = args[0].t.k === 'decimal' ? args[0].t : isInt(args[0].t) ? (args[0].t.k === 'bigint' ? T.bigint : T.int) : T.float;
    else if (name === 'avg') t = isInt(args[0].t) ? T.int : args[0].t.k === 'decimal' ? { k: 'decimal', p: 38, s: Math.max(6, args[0].t.s || 0) } : T.float;
    else if (['percentile_cont', 'cume_dist', 'percent_rank'].includes(name)) t = T.float;
    else if (name === 'percentile_disc') t = within && within[0] ? within[0].f.t : T.float;
    else if (name === 'string_agg') t = T.nvarchar;
    else if (name === 'stdev' || name === 'var') t = T.float;
    idx = q.wins.push({ json, name, args, part, order, within, frame: ast.over.frame, star: ast.star, distinct: ast.distinct, t }) - 1;
  }
  return withT(() => q.holder.u.win[idx], q.wins[idx].t);
}
export { exprSql };
