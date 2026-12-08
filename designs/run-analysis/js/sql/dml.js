// @ts-check
import { SqlError, T, castTo, keyOf, typeName, isStr, STR_KINDS, BIN_KINDS, toText } from './values.js';
import { compile, resolveCol } from './expr.js';
import { prepareQuery, prepareTargeted, describeFrom, resolveSource } from './select.js';
import { Rec, Table, visible, copyRow } from './storage.js';

export class WaitSignal {
  /** @param {string} resource @param {string} waitType @param {number} blockedBy @param {string} mode */
  constructor(resource, waitType, blockedBy, mode) { this.resource = resource; this.waitType = waitType; this.blockedBy = blockedBy; this.mode = mode; }
}
const lc = (s) => s.toLowerCase();
export const tableRef = (t) => (t.temp ? (t.global ? 'g:' : 't:') + lc(t.name) : 'p:' + lc(t.key));

/** @param {*} rt @param {*} ast @param {*} [scope] */
export function constEval(rt, ast, scope, env) {
  const f = compile(ast, { rt, scope: scope || { cols: [], parent: null }, prepSub: (q, s) => prepareQuery(q, s, { rt, ctes: null }) });
  return f([], env || null);
}

/** value → column value, with the engine's own errors. @param {string} verb INSERT|UPDATE */
export function toColumn(tbl, col, v, verb) {
  if (v === null || v === undefined) { if (!col.nullable) throw new SqlError(515, `Cannot insert the value NULL into column '${col.name}', table '${dbName(tbl)}.${tbl.key}'; column does not allow nulls. ${verb} fails.`); return null; }
  const t = col.t;
  if ((STR_KINDS.has(t.k) || BIN_KINDS.has(t.k)) && typeof t.len === 'number') {
    const len = typeof v === 'string' ? v.length : v && v.bytes ? v.length : String(v).length;
    if (len > t.len) throw new SqlError(2628, `String or binary data would be truncated in table '${dbName(tbl)}.${tbl.key}', column '${col.name}'. Truncated value: '${String(typeof v === 'string' ? v : toText(v)).slice(0, t.len)}'.`);
  }
  return castTo(v, t, {});
}
let DBNAME = 'sfx-identity';
const dbName = () => DBNAME;
export const setDbName = (n) => { DBNAME = n; };

function modify(tbl, pos, data, tran) {
  const rows = tbl.own(); let e = rows[pos];
  if (!(e instanceof Rec)) { e = new Rec(e, [{ seq: 0, data: e }], 0); rows[pos] = e; }
  const top = e.undo[e.undo.length - 1];
  if (!top || top.sp !== tran.curSp) e.undo.push({ sp: tran.curSp, prev: e.cur });
  e.cur = data; e.writer = tran.id; tran.tables.add(tableRef(tbl)); tran.work++;
}
function insertRec(tbl, data, tran) {
  const rows = tbl.own(); const rec = new Rec(data, [], tran.id); rec.undo = [{ sp: tran.curSp, prev: null }];
  rows.push(rec); if (tbl.pkIdx) { const k = tbl.pkKey(data); if (k) tbl.pkIdx.set(k, rows.length - 1); }
  tran.tables.add(tableRef(tbl)); tran.work++;
}
const pkText = (tbl, data) => tbl.pk.map((i) => (data[i] === null ? 'NULL' : toText(data[i]))).join(', ');
const pkError = (tbl, data) => new SqlError(2627, `Violation of PRIMARY KEY constraint '${tbl.pkName || 'PK_' + tbl.name}'. Cannot insert duplicate key in object '${tbl.key}'. The duplicate key value is (${pkText(tbl, data)}).`);

/** OUTPUT clause rows. @param {*} ctx @param {*} out @param {*} tbl @param {{ins:any[]|null,del:any[]|null}[]} pairs */
function outputRows(ctx, out, tbl, pairs) {
  const n = tbl.cols.length;
  const cols = tbl.cols.map((c) => ({ name: c.name, alias: 'deleted', t: c.t })).concat(tbl.cols.map((c) => ({ name: c.name, alias: 'inserted', t: c.t })));
  const sc = { cols, parent: null };
  const fns = []; const names = [];
  for (const it of out.items) {
    if (it.star) { const which = it.qual ? lc(it.qual) : 'inserted'; tbl.cols.forEach((c) => { fns.push(compile({ k: 'col', parts: [which, c.name] }, { rt: ctx.rt, scope: sc, prepSub: () => { throw new SqlError(102, 'x'); } })); names.push(c.name); }); }
    else { fns.push(compile(it.e, { rt: ctx.rt, scope: sc, prepSub: (q, s) => prepareQuery(q, s, { rt: ctx.rt, ctes: null }) })); names.push(it.alias || (it.e.k === 'col' ? it.e.parts[it.e.parts.length - 1] : '')); }
  }
  const rows = pairs.map((p) => { const row = (p.del || new Array(n).fill(null)).concat(p.ins || new Array(n).fill(null)); return fns.map((f) => f(row, null)); });
  ctx.emit({ columns: names.map((nm, i) => ({ name: nm, type: typeName(fns[i].t || T.unk) })), rows });
}

export function execInsert(ctx, st) {
  const { rt } = ctx; const tbl = ctx.db.findTable(st.table, ctx.s);
  if (!tbl) throw new SqlError(208, `Invalid object name '${st.table.join('.')}'.`);
  const idxs = st.cols ? st.cols.map((nm) => { const i = tbl.cols.findIndex((c) => lc(c.name) === lc(nm)); if (i < 0) throw new SqlError(207, `Invalid column name '${nm}'.`); return i; }) : tbl.cols.map((c, i) => i).filter((i) => !tbl.cols[i].identity);
  let src = [];
  if (st.defaults) src = [[]];
  else if (st.rows) {
    for (const r of st.rows) { if (r.length > idxs.length) throw new SqlError(109, 'There are more columns in the INSERT statement than values specified in the VALUES clause. The number of values in the VALUES clause must match the number of columns specified in the INSERT statement.'); if (r.length < idxs.length) throw new SqlError(110, 'There are fewer columns in the INSERT statement than values specified in the VALUES clause. The number of values in the VALUES clause must match the number of columns specified in the INSERT statement.'); }
    src = st.rows.map((r) => r.map((e) => constEval(rt, e)));
  } else {
    const prep = prepareQuery(st.q, null, { rt, ctes: null }); const res = prep.run(null); src = res.rows;
    if (prep.cols.length !== idxs.length) throw new SqlError(prep.cols.length < idxs.length ? 120 : 121, 'The select list for the INSERT statement contains fewer items than the insert list. The number of SELECT values must match the number of INSERT columns.');
    ctx.addPlan(res.plan, 'Table Insert', tbl);
  }
  const defaults = tbl.cols.map((c) => (c.def ? constEval(rt, c.def) : null));
  let nextId = tbl.nextId;
  const newRows = [];
  for (const vals of src) {
    const row = new Array(tbl.cols.length);
    for (let i = 0; i < tbl.cols.length; i++) {
      const col = tbl.cols[i]; const k = idxs.indexOf(i);
      if (k >= 0) row[i] = toColumn(tbl, col, vals[k], 'INSERT');
      else if (col.identity) { row[i] = nextId; nextId += col.inc ?? 1; }
      else row[i] = toColumn(tbl, col, defaults[i], 'INSERT');
    }
    newRows.push(row);
  }
  // uniqueness and locks, before anything changes
  const seen = new Set(); const need = [];
  if (tbl.pk.length) {
    const idx = tbl.pkIndex(); const rows = tbl.getRows();
    for (const row of newRows) {
      const key = tbl.pkKey(row);
      if (seen.has(key)) throw pkError(tbl, row); seen.add(key);
      const pos = idx.get(key);
      if (pos !== undefined) {
        const e = rows[pos]; const live = e instanceof Rec ? e.cur : e;
        if (e instanceof Rec && e.writer && e.writer !== ctx.tran.id && (e.cur || e.committed())) throw new WaitSignal(tbl.resource(live || e.committed()), 'LCK_M_S', ctx.db.ownerOf(e.writer), 'S');
        if (live) throw pkError(tbl, row);
      }
      if (!tbl.temp) need.push({ resource: tbl.resource(row), mode: 'X' });
    }
  }
  if (!tbl.temp) ctx.lock(tbl, need);
  tbl.nextId = nextId;
  const pairs = [];
  for (const row of newRows) { insertRec(tbl, row, ctx.tran); pairs.push({ ins: row, del: null }); }
  if (st.output) outputRows(ctx, st.output, tbl, pairs);
  ctx.s.rowcount = newRows.length;
  return newRows.length;
}

/** locate the target table and the rows to change for UPDATE/DELETE */
function targets(ctx, st) {
  const { rt } = ctx;
  const tname = st.target[st.target.length - 1];
  const fromNode = st.from || { k: 'table', parts: st.target, alias: null, hints: [] };
  const srcs = describeFrom(fromNode, rt, null, false, false);
  const me = srcs.find((s) => lc(s.alias) === lc(tname)) || srcs.find((s) => s.node.k === 'table' && lc(s.node.parts[s.node.parts.length - 1]) === lc(tname));
  if (!me || me.node.k !== 'table') throw new SqlError(208, `Invalid object name '${st.target.join('.')}'.`);
  const src = resolveSource(me.node, rt, null);
  if (src.kind !== 'table') throw new SqlError(4406, 'Update or insert of view or function failed because it contains a derived or constant field.');
  const prep = prepareTargeted(fromNode, st.where, me.alias, null, { rt, ctes: null });
  const res = prep.run(null);
  // $ent of the target's own alias
  const ei = prep.cols.findIndex((c) => c.name === '$ent' && lc(c.alias || '') === lc(me.alias));
  const seen = new Set(); const found = [];
  for (const r of res.rows) { const pos = r[ei]; if (seen.has(pos)) continue; seen.add(pos); found.push({ pos, row: r }); }
  return { tbl: src.tbl, prep, found, plan: res.plan, scope: { cols: prep.cols, parent: null }, alias: me.alias };
}

export function execUpdate(ctx, st) {
  const { rt } = ctx; const T0 = targets(ctx, st); const { tbl, found, scope } = T0;
  const cx = { rt, scope, prepSub: (q, s) => prepareQuery(q, s, { rt, ctes: null }) };
  const sets = st.sets.map((s) => {
    if (s.var) return { v: s.var, f: compile(s.e, cx) };
    const ci = tbl.cols.findIndex((c) => lc(c.name) === lc(s.col)); if (ci < 0) throw new SqlError(207, `Invalid column name '${s.col}'.`);
    let e = s.e; if (s.op !== '=') e = { k: 'bin', op: s.op[0], l: { k: 'col', parts: [s.col] }, r: s.e };
    return { ci, f: compile(e, cx) };
  });
  const rows = tbl.getRows(); const vis = rt.vis;
  const plan = []; const need = [];
  for (const t of found) {
    const old = visible(rows[t.pos], vis); const nd = copyRow(old);
    for (const s of sets) if (s.ci !== undefined) nd[s.ci] = toColumn(tbl, tbl.cols[s.ci], s.f(t.row, null), 'UPDATE'); else ctx.s && ctx.setVar(s.v, s.f(t.row, null));
    plan.push({ pos: t.pos, old, nd });
    if (!tbl.temp && tbl.pk.length) need.push({ resource: tbl.resource(old), mode: 'U' });
  }
  // primary key changes
  if (tbl.pk.length) {
    const idx = tbl.pkIndex(); const moved = new Set(plan.filter((p) => tbl.pkKey(p.old) !== tbl.pkKey(p.nd)).map((p) => tbl.pkKey(p.old)));
    const seen = new Set();
    for (const p of plan) { const k = tbl.pkKey(p.nd); if (tbl.pkKey(p.old) === k) continue; if (seen.has(k) || (idx.has(k) && !moved.has(k) && (rows[idx.get(k)] instanceof Rec ? rows[idx.get(k)].cur : rows[idx.get(k)]))) throw pkError(tbl, p.nd); seen.add(k); if (!tbl.temp) need.push({ resource: tbl.resource(p.nd), mode: 'X' }); }
  }
  if (!tbl.temp) ctx.lock(tbl, need);
  const pairs = [];
  for (const p of plan) { modify(tbl, p.pos, p.nd, ctx.tran); pairs.push({ ins: p.nd, del: p.old }); }
  if (tbl.pk.length && plan.some((p) => tbl.pkKey(p.old) !== tbl.pkKey(p.nd))) tbl.pkIdx = null;
  if (st.output) outputRows(ctx, st.output, tbl, pairs);
  ctx.addPlan(T0.plan, 'Clustered Index Update', tbl, plan.length);
  ctx.s.rowcount = plan.length;
  return plan.length;
}

export function execDelete(ctx, st) {
  const T0 = targets(ctx, st); const { tbl, found } = T0; const rows = tbl.getRows(); const vis = ctx.rt.vis;
  const plan = found.map((t) => ({ pos: t.pos, old: visible(rows[t.pos], vis) }));
  if (!tbl.temp && tbl.pk.length) ctx.lock(tbl, plan.map((p) => ({ resource: tbl.resource(p.old), mode: 'U' })));
  for (const p of plan) modify(tbl, p.pos, null, ctx.tran);
  if (st.output) outputRows(ctx, st.output, tbl, plan.map((p) => ({ ins: null, del: p.old })));
  ctx.addPlan(T0.plan, 'Clustered Index Delete', tbl, plan.length);
  ctx.s.rowcount = plan.length;
  return plan.length;
}

/** CREATE TABLE and SELECT INTO build a table; the undo is the transaction's */
export function createTable(ctx, name, cols, pk) {
  const { db, s } = ctx;
  const last = name[name.length - 1];
  const temp = last.startsWith('#'); const global = last.startsWith('##');
  const schema = temp ? 'tempdb' : name.length >= 2 ? name[name.length - 2] : 'dbo';
  const key = temp ? last : `${schema}.${last}`;
  const map = global ? db.globalTemps : temp ? s.temps : db.tables;
  const mkey = lc(key);
  if (map.has(mkey)) throw new SqlError(2714, `There is already an object named '${last}' in the database.`);
  const info = { key, schema, name: last, cols: cols.map((c) => ({ ...c, nullable: pk.some((p) => lc(p) === lc(c.name)) ? false : c.nullable })), pk: pk.map((p) => { const i = cols.findIndex((c) => lc(c.name) === lc(p)); if (i < 0) throw new SqlError(1911, `Column name '${p}' does not exist in the table or view being created.`); return i; }), temp, global, id: db.nextObjectId(), type: 'table', indexes: [], fks: [], foreignKeys: [], created: db.clockIso(), modified: db.clockIso(), pkName: pk.length ? `PK__${last}__${(db.nextObjectId() * 2654435761 >>> 0).toString(16).toUpperCase().padStart(8, '0')}` : undefined };
  const tbl = new Table(info, null);
  tbl.rows = []; tbl.cow = false;
  map.set(mkey, tbl);
  ctx.tran.ddl.push({ op: 'create', map: global ? 'g' : temp ? 't' : 'p', mkey });
  return tbl;
}
export function dropTable(ctx, name, ifExists) {
  const { db, s } = ctx; const last = name[name.length - 1];
  const temp = last.startsWith('#'); const global = last.startsWith('##');
  const map = global ? db.globalTemps : temp ? s.temps : db.tables;
  const mkey = lc(temp ? last : `${name.length >= 2 ? name[name.length - 2] : 'dbo'}.${last}`);
  const tbl = map.get(mkey);
  if (!tbl) { if (ifExists) return false; throw new SqlError(3701, `Cannot drop the table '${name.join('.')}', because it does not exist or you do not have permission.`); }
  ctx.tran.ddl.push({ op: 'drop', map: global ? 'g' : temp ? 't' : 'p', mkey, table: tbl });
  tbl.cow = true; map.delete(mkey); return true;
}
export function truncateTable(ctx, name) {
  const tbl = ctx.db.findTable(name, ctx.s); if (!tbl) throw new SqlError(4701, `Cannot find the object "${name.join('.')}" because it does not exist or you do not have permissions.`);
  const map = tbl.global ? 'g' : tbl.temp ? 't' : 'p'; const mkey = lc(tbl.temp ? tbl.name : tbl.key);
  ctx.tran.ddl.push({ op: 'truncate', map, mkey, table: tbl });
  const fresh = tbl.fork(); fresh.rows = []; fresh.cow = false; fresh.src = null; fresh.pkIdx = null;
  (map === 'g' ? ctx.db.globalTemps : map === 't' ? ctx.s.temps : ctx.db.tables).set(mkey, fresh);
  ctx.tran.tables.delete(tableRef(tbl));
}
export { isStr };
/** SELECT INTO: fill a new table */
export function bulkInsert(ctx, tbl, rows) { for (const r of rows) insertRec(tbl, r.slice(), ctx.tran); }
