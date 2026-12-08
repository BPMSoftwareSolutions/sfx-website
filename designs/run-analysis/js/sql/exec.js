// @ts-check
import { SqlError, T, DT, Bin, castTo, typeName, mkType, toText, outValue, isInt } from './values.js';
import { parseBatch } from './parse.js';
import { compile } from './expr.js';
import { prepareQuery, finalizePlan } from './select.js';
import { WaitSignal, execInsert, execUpdate, execDelete, createTable, dropTable, truncateTable, bulkInsert } from './dml.js';
import { systemProc, SYSTEM_PROCS } from './catalog.js';

const lc = (s) => s.toLowerCase();
const freshOut = () => ({ results: [], messages: [], plans: [], reads: new Map(), rowsAffected: 0, stmtNo: 0, touched: 0 });
const ISO = new Set(['READ UNCOMMITTED', 'READ COMMITTED', 'REPEATABLE READ', 'SNAPSHOT', 'SERIALIZABLE']);
const LEVELS = { 2627: 14, 2601: 14, 1205: 13, 3617: 11 };

/** flatten structured statements into a linear program so that a request is plain data (it can wait, resume and be cloned) */
export function compileProgram(stmts) {
  const ops = []; const loops = [];
  const emit = (st) => {
    switch (st.k) {
      case 'if': { const jf = { op: 'jf', cond: st.cond, to: -1, line: st.line }; ops.push(jf); st.then.forEach(emit); if (st.els) { const j = { op: 'jmp', to: -1 }; ops.push(j); jf.to = ops.length; st.els.forEach(emit); j.to = ops.length; } else jf.to = ops.length; return; }
      case 'while': { const top = ops.length; const jf = { op: 'jf', cond: st.cond, to: -1, line: st.line }; ops.push(jf); const lp = { top, breaks: [] }; loops.push(lp); st.body.forEach(emit); loops.pop(); ops.push({ op: 'jmp', to: top }); jf.to = ops.length; for (const b of lp.breaks) b.to = ops.length; return; }
      case 'block': st.body.forEach(emit); return;
      case 'try': { const t = { op: 'try', catchPc: -1 }; ops.push(t); st.body.forEach(emit); ops.push({ op: 'endtry' }); const j = { op: 'jmp', to: -1 }; ops.push(j); t.catchPc = ops.length; st.catch.forEach(emit); j.to = ops.length; return; }
      case 'break': { const j = { op: 'jmp', to: -1 }; ops.push(j); if (loops.length) loops[loops.length - 1].breaks.push(j); return; }
      case 'continue': ops.push({ op: 'jmp', to: loops.length ? loops[loops.length - 1].top : ops.length + 1 }); return;
      case 'return': ops.push({ op: 'return', e: st.e, line: st.line }); return;
      default: ops.push({ op: 'stmt', s: st });
    }
  };
  stmts.forEach(emit);
  return ops;
}

/** entry point of Database.execute */
export function executeBatch(db, spid, sql, o) {
  const s = db.session(spid);
  const mkAns = (state, messages) => ({ state, results: [], messages, rowsAffected: 0, tranCount: s.tran ? s.tran.count : 0, isolation: s.isolation, plans: [], stats: { elapsedMs: 0, logicalReads: {} } });
  if (s.req) return mkAns('error', [{ kind: 'error', text: 'The session is busy: a request is still waiting.', number: 0 }]);
  const plan = o.plan || 'none';
  if (plan === 'estimated') {
    const c = db.clone(); const a = executeBatch(c, spid, sql, { ...o, plan: 'actual', est: true });
    return { ...a, state: a.state === 'waiting' ? 'done' : a.state, results: [], rowsAffected: 0, waiting: undefined };
  }
  let prog;
  try { prog = compileProgram(parseBatch(sql, o.line || 1)); } catch (e) {
    if (!(e instanceof SqlError)) throw e;
    return mkAns('error', [{ kind: 'error', header: `Msg ${e.number}, Level ${e.level}, State ${e.state}, Line ${e.line ?? 1}`, text: e.message, number: e.number, level: e.level, state: e.state, line: e.line ?? 1 }]);
  }
  const req = { sql, frames: [{ prog, pc: 0, vars: new Map(), handlers: [], err: null, retVal: 0 }], out: freshOut(), waiting: null, planMode: plan, est: !!o.est, deadlock: null, hadError: false, extra: [], waitSince: null };
  s.req = req; s.lastBatch = db.clock(); db.lockEvent = false;
  const st = runRequest(db, s, {});
  const ans = db.makeAnswer(s, req, st);
  if (st === 'waiting') req.out = freshOut();
  if (db.lockEvent) { const rel = db.drain(); if (rel.length) ans.released = (ans.released || []).concat(rel); }
  return ans;
}

function makeRt(db, s, req, frame, tran, dml) {
  const iso = s.isolation; let mode = 'committed', lockRead = false, hold = false, seq = 0;
  if (!dml) {
    if (iso === 'READ UNCOMMITTED') mode = 'dirty';
    else if (iso === 'SNAPSHOT') { mode = 'snapshot'; seq = s.tran ? (s.tran.startSeq ?? (s.tran.startSeq = db.seq)) : db.seq; }
    else if (iso === 'REPEATABLE READ' || iso === 'SERIALIZABLE') { lockRead = true; hold = !!s.tran; }
    else if (!db.engine.readCommittedSnapshot) lockRead = true;
  }
  const readList = [];
  const rt = {
    db, session: s, frame, req, vis: { mode, tid: (tran || s.tran || s.implicit || { id: 0 }).id, seq }, lockRead, hold, readList,
    wantPlan: req.planMode !== 'none',
    sysVar(n) { switch (n) { case '@@spid': return s.spid; case '@@rowcount': return s.rowcount; case '@@trancount': return s.tran ? s.tran.count : 0; case '@@error': return s.lastError; case '@@version': return db.engine.version || 'Microsoft SQL Server'; case '@@servername': return 'sfx'; case '@@language': return 'us_english'; case '@@nestlevel': return req.frames.length - 1; default: throw new SqlError(137, `Must declare the scalar variable "${n}".`); } },
    now: (k) => db.now(k), newid: () => db.newid(),
    noteRead(tbl, data, mode2) { if (tbl.pk.length) readList.push({ tbl, data, mode: mode2 }); },
    addRead(tbl, rows) { const o = req.out; let r = o.reads.get(tbl.key); if (!r) { r = { rows: 0, scans: 0, rowBytes: tbl.rowBytes }; o.reads.set(tbl.key, r); } r.rows += rows; r.scans++; o.touched += rows; },
  };
  return rt;
}

function evalExpr(rt, ast) {
  const f = compile(ast, { rt, scope: { cols: [], parent: null }, prepSub: (q, sc) => prepareQuery(q, sc, { rt, ctes: null }) });
  return { v: f([], null), t: f.t };
}
const setVar = (frame, name, v) => { const x = frame.vars.get(lc(name)); if (!x) throw new SqlError(137, `Must declare the scalar variable "${name}".`); x.v = v === null || v === undefined ? null : castTo(v, x.t, {}); };

/** @returns {'done'|'error'|'waiting'} */
export function runRequest(db, s, o) {
  const req = s.req;
  let timeout = !!o.timeout;
  for (;;) {
    const frame = req.frames[req.frames.length - 1];
    if (!frame) break;
    if (frame.pc >= frame.prog.length) { popFrame(req); continue; }
    const op = frame.prog[frame.pc];
    try {
      if (timeout) { timeout = false; req.waiting = null; throw new SqlError(1222, 'Lock request time out period exceeded.'); }
      s.status = 'running';
      switch (op.op) {
        case 'jf': { const rt = makeRt(db, s, req, frame, null, false); frame.pc = evalExpr(rt, op.cond).v === true ? frame.pc + 1 : op.to; break; }
        case 'jmp': frame.pc = op.to; break;
        case 'try': frame.handlers.push(op.catchPc); frame.pc++; break;
        case 'endtry': frame.handlers.pop(); frame.pc++; break;
        case 'return': { if (op.e) { const rt = makeRt(db, s, req, frame, null, false); frame.retVal = evalExpr(rt, op.e).v; } popFrame(req); break; }
        default: {
          const r = execStmt(db, s, req, frame, op.s);
          req.waiting = null;
          if (r !== 'pushed') frame.pc++;
        }
      }
    } catch (e) {
      if (e instanceof WaitSignal) { const r = onWait(db, s, req, e, op); if (r === 'retry') continue; return 'waiting'; }
      if (e instanceof SqlError) { handleError(db, s, req, frame, e, op.s ? op.s.line : op.line ?? 0); continue; }
      throw e;
    }
  }
  s.lastReq = req; s.req = null; s.status = 'sleeping'; req.waiting = null;
  return req.hadError ? 'error' : 'done';
}

function popFrame(req) {
  const f = req.frames.pop();
  if (f.outBind) { const parent = req.frames[req.frames.length - 1]; if (parent) for (const b of f.outBind) { const src = f.vars.get(b.param); const dst = parent.vars.get(b.target); if (src && dst) dst.v = src.v; } if (parent && f.retTarget) { const d = parent.vars.get(f.retTarget); if (d) d.v = f.retVal; } }
}

function handleError(db, s, req, frame, e, line) {
  const level = LEVELS[e.number] ?? e.level; const info = { number: e.number, message: e.message, level, state: e.state, line };
  s.lastError = e.number;
  for (let i = req.frames.length - 1; i >= 0; i--) {
    const f = req.frames[i];
    if (f.handlers.length) { req.frames.length = i + 1; f.pc = f.handlers.pop(); f.err = info; return; }
  }
  req.out.messages.push({ kind: 'error', header: `Msg ${e.number}, Level ${level}, State ${e.state}, Line ${line}`, text: e.message, number: e.number, level, state: e.state, line, statement: req.out.stmtNo });
  req.hadError = true;
  if (e.abort || s.options.xactAbort || e.number === 1205) {
    if ((s.options.xactAbort || e.number === 1205) && s.tran) db.rollbackTran(s, s.tran, -1);
    req.frames.length = 0;
  } else frame.pc++;
}

// ---------- waiting and deadlocks ----------
function blockersOf(db, x) { const w = x.req.waiting; const hs = db.lockTable.get(w.resource) || []; return hs.filter((h) => h.spid !== x.spid && (h.mode === 'X' || w.mode === 'X' || (h.mode === 'U' && w.mode === 'U'))).map((h) => h.spid); }
function findCycle(db, s) {
  const path = [];
  const dfs = (x, seen) => {
    path.push(x.spid);
    for (const b of blockersOf(db, x)) {
      if (b === s.spid) return true;
      const bs = db.sessionMap.get(b);
      if (bs && bs.req && bs.req.waiting && !seen.has(b)) { seen.add(b); if (dfs(bs, seen)) return true; }
    }
    path.pop(); return false;
  };
  return dfs(s, new Set([s.spid])) ? path : null;
}
function onWait(db, s, req, e, op) {
  const prev = req.waiting; const same = prev && prev.resource === e.resource;
  req.waiting = { spid: s.spid, statement: req.out.stmtNo + 1, line: op.s ? op.s.line : 0, waitType: e.waitType, resource: e.resource, mode: e.mode, blockedBy: e.blockedBy, since: same ? prev.since : db.clock(), command: op.s ? op.s.k.toUpperCase() : 'SELECT' };
  s.status = 'suspended';
  const cyc = findCycle(db, s);
  if (!cyc) return 'waiting';
  const members = cyc.map((sp) => db.sessionMap.get(sp));
  const work = (x) => (x.tran ? x.tran.work : 0);
  members.sort((a, b) => work(a) - work(b) || b.spid - a.spid);
  const victim = members[0];
  const graph = members.map((m) => ({ spid: m.spid, holds: [...db.lockTable].filter(([k, hs]) => hs.some((h) => h.spid === m.spid)).map(([k]) => k), wants: m.req.waiting.resource })).sort((a, b) => a.spid - b.spid);
  req.deadlock = graph; const msg = (v) => `Transaction (Process ID ${v.spid}) was deadlocked on lock resources with another process and has been chosen as the deadlock victim. Rerun the transaction.`;
  const dl = { victim: victim.spid, graph };
  req.deadlock = dl;
  if (victim === s) { req.waiting = null; handleError(db, s, req, req.frames[req.frames.length - 1], new SqlError(1205, msg(s), { abort: true }), op.s ? op.s.line : 0); return 'retry'; }
  const vr = victim.req; vr.deadlock = dl; vr.waiting = null; victim.status = 'sleeping';
  vr.out.messages.push({ kind: 'error', header: `Msg 1205, Level 13, State 51, Line ${op.s ? op.s.line : 0}`, text: msg(victim), number: 1205, level: 13, state: 51, line: 0, statement: vr.out.stmtNo });
  vr.hadError = true; vr.frames.length = 0;
  if (victim.tran) db.rollbackTran(victim, victim.tran, -1); else db.releaseLocks(victim.spid);
  victim.lastReq = vr; victim.req = null;
  req.extra.push({ spid: victim.spid, answer: db.makeAnswer(victim, vr, 'error') });
  return 'retry';
}

// ---------- statements ----------
function pushResult(ctx, columns, rows) {
  const out = ctx.req.out;
  out.results.push({ columns, rows: rows.map((r) => r.map(outValue)), statement: out.stmtNo });
}
function rowsMsg(ctx, n) { if (!ctx.s.options.nocount) ctx.req.out.messages.push({ kind: 'rows', text: `(${n} row${n === 1 ? '' : 's'} affected)`, statement: ctx.req.out.stmtNo }); }
function statsMessages(ctx, before) {
  const { s, req } = ctx; const o = req.out;
  if (s.options.statsIO) for (const [k, v] of o.reads) { if (before.has(k) && before.get(k) === v.rows) continue; const pages = Math.max(1, Math.ceil((v.rows * v.rowBytes) / 8060)); o.messages.push({ kind: 'info', text: `Table '${k.split('.').pop()}'. Scan count ${v.scans}, logical reads ${pages}, physical reads 0, page server reads 0, read-ahead reads 0, page server read-ahead reads 0, lob logical reads 0, lob physical reads 0, lob page server reads 0, lob read-ahead reads 0, lob page server read-ahead reads 0.`, statement: o.stmtNo }); }
  if (s.options.statsTime) o.messages.push({ kind: 'info', text: ` SQL Server Execution Times: CPU time = 0 ms,  elapsed time = ${1 + Math.floor(o.touched / 2500)} ms.`, statement: o.stmtNo });
}
function recordPlan(ctx, plan) { if (plan && ctx.rt.wantPlan) { const p = finalizePlan(plan, !ctx.req.est); p.statement = ctx.req.out.stmtNo; ctx.req.out.plans.push(p); } }

function checkReadLocks(ctx) {
  const { db, s, rt } = ctx; if (!rt.readList.length) return;
  for (const r of rt.readList) { const res = r.tbl.resource(r.data); if (!res) continue; const h = db.conflict(s.spid, res, r.mode); if (h) throw new WaitSignal(res, 'LCK_M_' + r.mode, h.spid, r.mode); }
  if ((rt.hold || rt.readList.some((r) => r.mode === 'U')) && s.tran) for (const r of rt.readList) { const res = r.tbl.resource(r.data); if (res) db.acquire(s, res, r.mode); }
}

function withTran(ctx, fn) {
  const { db, s } = ctx;
  if (s.tran) { if (s.tran.startSeq === null) s.tran.startSeq = db.seq; ctx.tran = s.tran; return fn(); }
  const tran = db.newTran(s, true); s.implicit = tran; ctx.tran = tran; ctx.rt.vis.tid = tran.id;
  try { const r = fn(); db.commitTran(s, tran); return r; } catch (e) { db.rollbackTran(s, tran, -1); throw e; } finally { s.implicit = null; }
}

const progFor = (db, key, body) => { let p = db.progCache.get(key + '\u0000' + body); if (!p) { p = compileProgram(parseBatch(body, 1)); db.progCache.set(key + '\u0000' + body, p); } return p; };

function execStmt(db, s, req, frame, st) {
  const dml = st.k === 'insert' || st.k === 'update' || st.k === 'delete' || st.k === 'createtable' || st.k === 'droptable' || st.k === 'truncate';
  const rt = makeRt(db, s, req, frame, null, dml);
  const o = req.out;
  const ctx = {
    db, s, rt, req, tran: /** @type {any} */ (null),
    emit: (rs) => pushResult(ctx, rs.columns, rs.rows),
    setVar: (n, v) => setVar(frame, n, v),
    addPlan(plan, op, tbl, n) { if (!rt.wantPlan) return; const root = { id: 0, op, object: tbl.key, estimatedRows: Math.max(1, n ?? 1), actualRows: n ?? 0, actualExecutions: 1, own: 0.01, children: plan ? [plan] : [] }; recordPlan(ctx, root); },
    lock(tbl, needs) {
      for (const n of needs) { if (!n.resource || db.holds(s.spid, n.resource, n.mode)) continue; const h = db.conflict(s.spid, n.resource, n.mode); if (h) throw new WaitSignal(n.resource, 'LCK_M_' + (h.mode === 'S' && n.mode !== 'S' ? 'X' : n.mode), h.spid, n.mode); }
      for (const n of needs) if (n.resource) db.acquire(s, n.resource, n.mode);
    },
  };
  const before = new Map([...o.reads].map(([k, v]) => [k, v.rows]));
  const counted = ['query', 'insert', 'update', 'delete', 'createtable', 'exec', 'droptable', 'truncate'].includes(st.k);
  switch (st.k) {
    case 'declare': for (const v of st.vars) { let val = null; if (v.init) { const r = evalExpr(rt, v.init); val = castTo(r.v, v.type, { src: r.t }); } frame.vars.set(lc(v.name), { t: v.type, v: val }); } return;
    case 'setvar': { const ast = st.op === '=' ? st.e : { k: 'bin', op: st.op[0], l: { k: 'var', name: st.name }, r: st.e }; const r = evalExpr(rt, ast); setVar(frame, st.name, r.v); return; }
    case 'print': { const r = evalExpr(rt, st.e); o.messages.push({ kind: 'print', text: r.v === null ? '' : toText(r.v, r.t), statement: o.stmtNo }); return; }
    case 'setopt': return setOpt(s, st);
    case 'begintran': { if (s.tran) s.tran.count++; else { s.tran = db.newTran(s, false); s.tran.name = st.name; if (s.isolation === 'SNAPSHOT') s.tran.startSeq = db.seq; } return; }
    case 'commit': { if (!s.tran) throw new SqlError(3902, 'The COMMIT TRANSACTION request has no corresponding BEGIN TRANSACTION.'); if (--s.tran.count <= 0) db.commitTran(s, s.tran); return; }
    case 'rollback': {
      if (!s.tran) throw new SqlError(3903, 'The ROLLBACK TRANSACTION request has no corresponding BEGIN TRANSACTION.');
      if (st.name) { const sp = s.tran.savepoints.find((p) => lc(p.name) === lc(st.name)); if (sp) { s.tran.savepoints = s.tran.savepoints.filter((p) => p.id <= sp.id); db.rollbackTran(s, s.tran, sp.id); return; } if (!(s.tran.name && lc(s.tran.name) === lc(st.name))) throw new SqlError(6401, `Cannot roll back ${st.name}. No transaction or savepoint of that name was found.`); }
      db.rollbackTran(s, s.tran, -1); return;
    }
    case 'save': { if (!s.tran) throw new SqlError(628, 'Cannot issue SAVE TRANSACTION when there is no active transaction.'); s.tran.curSp++; s.tran.savepoints.push({ name: st.name, id: s.tran.curSp, lockN: s.tran.lockLog.length }); return; }
    case 'throw': {
      if (st.rethrow) { const e = [...req.frames].reverse().map((f) => f.err).find(Boolean); if (!e) throw new SqlError(10704, 'Incorrect syntax near \'THROW\'. The THROW statement without parameters must be in a CATCH block.', { level: 15 }); throw new SqlError(e.number, e.message, { level: e.level, state: e.state, abort: true }); }
      const n = evalExpr(rt, st.n).v, m = evalExpr(rt, st.m).v, stt = evalExpr(rt, st.st).v;
      if (n < 50000) throw new SqlError(35100, 'Error number must be at least 50000.'); throw new SqlError(n, String(m), { state: stt, abort: true });
    }
    case 'raiserror': {
      const a = st.args.map((x) => evalExpr(rt, x).v); let i = 3; const text = String(a[0]).replace(/%[sd]/g, () => String(a[i++] ?? ''));
      const sev = Number(a[1] ?? 16), state = Number(a[2] ?? 1);
      if (sev <= 10) { o.messages.push({ kind: 'info', text, number: 50000, level: sev, state, statement: o.stmtNo }); return; }
      throw new SqlError(50000, text, { level: sev, state });
    }
    case 'noop': return;
    case 'execsql': { const sql = evalExpr(rt, st.e).v; frame.pc++; req.frames.push({ prog: compileProgram(parseBatch(String(sql), st.line)), pc: 0, vars: new Map(), handlers: [], err: null, retVal: 0 }); return 'pushed'; }
    case 'exec': return execProc(ctx, frame, st);
    default:
  }
  if (counted) o.stmtNo++;
  let affected = null;
  switch (st.k) {
    case 'query': {
      const run = () => {
        const prep = prepareQuery(st.q, null, { rt, ctes: null }); const res = prep.run(null);
        checkReadLocks(ctx);
        recordPlan(ctx, res.plan);
        if (prep.assign) { if (res.rows.length) { const last = res.rows[res.rows.length - 1]; prep.assign.forEach((n, i) => { if (n) setVar(frame, n, last[i]); }); } return res.rows.length; }
        if (prep.into) {
          const cols = prep.cols.map((c) => ({ name: c.name, t: c.t && c.t.k !== 'null' && c.t.k !== 'unknown' ? c.t : T.nvarchar, nullable: true }));
          const tbl = createTable(ctx, prep.into, cols, []); bulkInsert(ctx, tbl, res.rows); return res.rows.length;
        }
        pushResult(ctx, prep.cols.map((c) => ({ name: c.name, type: typeName(c.t || T.unk) })), res.rows);
        return res.rows.length;
      };
      affected = st.q.body.k === 'select' && st.q.body.into ? withTran(ctx, run) : (ctx.tran = s.tran, run());
      s.rowcount = affected; rowsMsg(ctx, affected); break;
    }
    case 'insert': affected = withTran(ctx, () => execInsert(ctx, st)); rowsMsg(ctx, affected); break;
    case 'update': affected = withTran(ctx, () => execUpdate(ctx, st)); rowsMsg(ctx, affected); break;
    case 'delete': affected = withTran(ctx, () => execDelete(ctx, st)); rowsMsg(ctx, affected); break;
    case 'createtable': withTran(ctx, () => createTable(ctx, st.name, st.cols.map((c) => ({ ...c, t: c.type, def: c.default })), st.pk)); break;
    case 'droptable': withTran(ctx, () => { for (const n of st.names) dropTable(ctx, n, st.ifExists); }); break;
    case 'truncate': withTran(ctx, () => truncateTable(ctx, st.name)); break;
    default: throw new SqlError(102, `Unsupported statement '${st.k}'.`, { level: 15 });
  }
  if (affected !== null) o.rowsAffected = affected;
  s.lastError = 0;
  if (['query', 'insert', 'update', 'delete'].includes(st.k)) statsMessages(ctx, before);
}

function setOpt(s, st) {
  const v = typeof st.v === 'string' ? st.v.toUpperCase() : st.v;
  switch (st.opt) {
    case 'NOCOUNT': s.options.nocount = v === 'ON'; break;
    case 'XACT_ABORT': s.options.xactAbort = v === 'ON'; break;
    case 'STATISTICS IO': s.options.statsIO = v === 'ON'; break;
    case 'STATISTICS TIME': s.options.statsTime = v === 'ON'; break;
    case 'LOCK_TIMEOUT': s.options.lockTimeout = Number(st.v); break;
    case 'ISOLATION': if (!ISO.has(v)) throw new SqlError(102, `Incorrect syntax near '${st.v}'.`, { level: 15 }); s.isolation = v; break;
    default: break;
  }
}

function paramType(p) { const n = String(p.type).toLowerCase(); return mkType(n, n === 'nvarchar' || n === 'varchar' || n === 'varbinary' ? 'max' : undefined); }

function execProc(ctx, frame, st) {
  const { db, s, rt, req } = ctx; const o = req.out;
  const parts = st.name; const name = lc(parts[parts.length - 1]); const schema = parts.length >= 2 ? lc(parts[parts.length - 2]) : 'dbo';
  const args = st.args.map((a) => ({ name: a.name, out: a.out, ast: a.e, r: a.e.k === 'var' && a.out ? null : evalExpr(rt, a.e) }));
  o.stmtNo++;
  if (name === 'sp_executesql') {
    const sql = String(args[0].r.v); const decl = args[1] ? String(args[1].r.v) : '';
    const vars = new Map();
    for (const d of decl.split(',').map((x) => x.trim()).filter(Boolean)) { const m = /^(@\w+)\s+(\w+)(?:\(([\w,\s]+)\))?/.exec(d); if (!m) continue; const [l, sc] = (m[3] || '').split(',').map((x) => x.trim()); vars.set(lc(m[1]), { t: mkType(m[2], l === 'max' ? 'max' : l ? Number(l) : undefined, sc ? Number(sc) : undefined), v: null }); }
    args.slice(2).forEach((a, i) => { const key = a.name ? lc(a.name) : [...vars.keys()][i]; const t = vars.get(key); if (t) t.v = a.r.v === null ? null : castTo(a.r.v, t.t, { src: a.r.t }); });
    frame.pc++; req.frames.push({ prog: compileProgram(parseBatch(sql, 1)), pc: 0, vars, handlers: [], err: null, retVal: 0 }); return 'pushed';
  }
  if (SYSTEM_PROCS.has(name) && (schema === 'dbo' || schema === 'sys')) {
    const sets = systemProc(db, name, args.map((a) => (a.r ? a.r.v : null)), rt);
    for (const rs of sets) pushResult(ctx, rs.columns, rs.rows);
    return;
  }
  const key = `${schema}.${name}`; const meta = db.byName.get(key);
  if (!meta || meta.type !== 'procedure') throw new SqlError(2812, `Could not find stored procedure '${parts.join('.')}'.`);
  const def = db.procDefs.get(key);
  if (!def || !def.body) throw new SqlError(50000, `The definition of object '${meta.schema}.${meta.name}' is not available in this design: it is kept by its digest (sha256 ${meta.definition ? meta.definition.sha256 : 'unknown'}), so it cannot run here.`);
  const params = (meta.parameters || []).map((p) => ({ name: lc(p.name), t: paramType(p), out: !!p.output }));
  const vars = new Map(params.map((p) => [p.name, { t: p.t, v: null }]));
  const outBind = [];
  args.forEach((a, i) => {
    const p = a.name ? params.find((x) => x.name === lc(a.name)) : params[i];
    if (!p) throw new SqlError(8144, `Procedure or function ${meta.name} has too many arguments specified.`);
    const val = a.r ? a.r : evalExpr(rt, a.ast);
    vars.get(p.name).v = val.v === null ? null : castTo(val.v, p.t, { src: val.t });
    if (a.out && a.ast.k === 'var') outBind.push({ param: p.name, target: lc(a.ast.name) });
  });
  frame.pc++;
  req.frames.push({ prog: progFor(db, key, def.body), pc: 0, vars, handlers: [], err: null, retVal: 0, outBind, retTarget: st.ret ? lc(st.ret) : null });
  return 'pushed';
}
export { isInt, DT, Bin };
