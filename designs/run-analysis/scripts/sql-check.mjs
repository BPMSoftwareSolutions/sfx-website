#!/usr/bin/env node
// @ts-check
/**
 * Runs every vector in data/sql-vectors.json against the T-SQL engine in js/sql, then times a LEFT JOIN + GROUP BY over
 * 10,000 runs and 30,000 trace chunks and the creation of a database of about 43,500 rows.
 *
 *   node designs/run-analysis/scripts/sql-check.mjs
 *
 * Prints "✓ id" or "✗ id: why" for each vector and exits 1 on any failure. A vector is
 *   { id, setup?: [batch], sql, expect }                      one session
 *   { id, sessions: [{ spid, sql, expect } | { tick } | { cancel } | { close } | { clock }] }   several (spid 1..3 = 51..53)
 * with expect keys: rows, sets, columns, rowCounts, message, error, line, state, rowsAffected, print, noRowsMessage,
 * plan, released, waiting, deadlock, locks, lazyCalls. The fixture and the procedures it runs are in the vectors file.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { createDatabase, Bin } = await import(pathToFileURL(path.join(DESIGN, 'js/sql/engine.js')).href);
const file = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/sql-vectors.json'), 'utf8'));
const objectsFile = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/identity/objects.json'), 'utf8'));
const START = '2026-12-08T15:00:00.0000000Z';

/** @param {any} vec */
function buildDb(vec) {
  const state = { now: START, lazyCalls: 0 };
  const rows = JSON.parse(JSON.stringify(file.fixture.rows));
  if (vec.lazy) {
    for (const r of rows['evidence.run_trace_chunk']) {
      const text = r.run_id === 'r2' ? 'lazy-content' : r.content.text;
      r.content = () => { state.lazyCalls++; return { text }; };
      r.content_digest = () => { state.lazyCalls++; return '0x' + 'cd'.repeat(32); };
    }
  }
  const db = createDatabase({ name: 'sfx-identity', objects: file.fixture.objects, rows, procedures: file.fixture.procedures, clock: () => state.now, engine: objectsFile.engine });
  return { db, state };
}
const plain = (v) => (v instanceof Bin ? v.toString() : v);
const norm = (rows) => rows.map((r) => r.map(plain));
const same = (a, b) => JSON.stringify(a, (k, v) => (typeof v === 'number' ? Math.round(v * 1e9) / 1e9 : v)) === JSON.stringify(b, (k, v) => (typeof v === 'number' ? Math.round(v * 1e9) / 1e9 : v));
const allMsg = (a) => a.messages.map((m) => `${m.header ? m.header + ' ' : ''}${m.text}`).join('\n');
const flat = (p, out = []) => { if (p) { out.push(p); (p.children || []).forEach((c) => flat(c, out)); } return out; };

/** @returns {string|null} why it failed */
function check(ans, e, logical, ctx) {
  const L = (spid) => spid - 50;
  if (e.state && ans.state !== e.state) return `state ${ans.state}, expected ${e.state}`;
  if (e.rows) { const got = ans.results.length ? norm(ans.results[ans.results.length - 1].rows) : null; if (!same(got, e.rows)) return `rows ${JSON.stringify(got)}, expected ${JSON.stringify(e.rows)}`; }
  if (e.sets !== undefined) { if (typeof e.sets === 'number') { if (ans.results.length !== e.sets) return `${ans.results.length} result sets, expected ${e.sets}`; } else { const got = ans.results.map((r) => norm(r.rows)); if (!same(got, e.sets)) return `result sets ${JSON.stringify(got)}, expected ${JSON.stringify(e.sets)}`; } }
  if (e.rowCounts && !same(ans.results.map((r) => r.rows.length), e.rowCounts)) return `row counts ${JSON.stringify(ans.results.map((r) => r.rows.length))}, expected ${JSON.stringify(e.rowCounts)}`;
  if (e.columns) { const got = ans.results.length ? ans.results[0].columns.map((c) => c.name) : null; if (!same(got, e.columns)) return `columns ${JSON.stringify(got)}, expected ${JSON.stringify(e.columns)}`; }
  if (e.message && !allMsg(ans).includes(e.message)) return `no message containing "${e.message}"; messages: ${allMsg(ans).slice(0, 300)}`;
  if (e.error !== undefined && !ans.messages.some((m) => m.kind === 'error' && m.number === e.error)) return `no error ${e.error}; messages: ${allMsg(ans).slice(0, 300)}`;
  if (e.line !== undefined && !ans.messages.some((m) => m.kind === 'error' && m.line === e.line)) return `no error on line ${e.line}; got lines ${ans.messages.filter((m) => m.kind === 'error').map((m) => m.line)}`;
  if (e.rowsAffected !== undefined && ans.rowsAffected !== e.rowsAffected) return `rowsAffected ${ans.rowsAffected}, expected ${e.rowsAffected}`;
  if (e.print !== undefined && !ans.messages.some((m) => m.kind === 'print' && m.text === e.print)) return `no print "${e.print}"`;
  if (e.noRowsMessage && ans.messages.some((m) => m.kind === 'rows')) return 'a rows-affected message was written under SET NOCOUNT ON';
  if (e.waiting) { if (!ans.waiting) return 'not waiting'; if (e.waiting.blockedBy !== undefined && ans.waiting.blockedBy !== e.waiting.blockedBy + 50) return `blocked by ${ans.waiting.blockedBy}, expected ${e.waiting.blockedBy + 50}`; if (e.waiting.waitType && ans.waiting.waitType !== e.waiting.waitType) return `wait type ${ans.waiting.waitType}, expected ${e.waiting.waitType}`; }
  if (e.deadlock) { if (!ans.deadlock) return 'no deadlock report'; if (ans.deadlock.victim !== e.deadlock.victim + 50) return `victim ${ans.deadlock.victim}, expected ${e.deadlock.victim + 50}`; if (ans.deadlock.graph.length < 2) return 'deadlock graph has fewer than two sessions'; }
  if (e.locks) { const have = ctx.db.locks(); for (const l of e.locks) if (!have.some((x) => x.spid === l.spid && x.resource === l.resource && x.mode === l.mode && x.status === l.status)) return `lock ${JSON.stringify(l)} not in ${JSON.stringify(have)}`; }
  if (e.released) {
    const rel = ans.released || [];
    if (rel.length !== e.released.length) return `${rel.length} released, expected ${e.released.length}: ${JSON.stringify(rel.map((r) => [r.spid, r.answer.state]))}`;
    for (const x of e.released) {
      const r = rel.find((y) => y.spid === x.spid + 50); if (!r) return `session ${x.spid} not released`;
      const why = check(r.answer, { state: x.state, rows: x.rows, error: x.error }, logical, ctx); if (why) return `released ${x.spid}: ${why}`;
    }
  }
  if (e.plan) {
    const nodes = ans.plans.flatMap((p) => flat(p)); const ops = nodes.map((n) => n.op);
    for (const op of e.plan.has || []) if (!ops.includes(op)) return `plan has ${ops.join(', ')}; expected ${op}`;
    if (e.plan.rootActual !== undefined) { const root = ans.plans[0]; const leaf = nodes.find((n) => n.op === e.plan.has[0]); if (!leaf || leaf.actualRows !== e.plan.rootActual) return `${e.plan.has[0]} actual rows ${leaf && leaf.actualRows}, expected ${e.plan.rootActual}`; }
    for (const [op, n] of Object.entries(e.plan.estimate || {})) { const node = nodes.find((x) => x.op === op); if (!node || node.estimatedRows !== n) return `${op} estimated rows ${node && node.estimatedRows}, expected ${n}`; }
    if (e.plan.logical && !nodes.some((n) => n.logical === e.plan.logical)) return `no ${e.plan.logical} node`;
    if (e.plan.noActual && nodes.some((n) => n.actualRows !== undefined)) return 'an estimated plan carries actual rows';
    if (!nodes.every((n) => typeof n.estimatedCost === 'number' && typeof n.costShare === 'number')) return 'plan node without cost';
  }
  if (e.lazyCalls !== undefined && ctx.state.lazyCalls !== e.lazyCalls) return `lazy fixture function called ${ctx.state.lazyCalls} times, expected ${e.lazyCalls}`;
  return null;
}

function runVector(vec) {
  const { db, state } = buildDb(vec);
  const ctx = { db, state };
  const spids = [db.open({ login: 'alice', program: 'ssms', host: 'ws1' }).spid, db.open({ login: 'bob', program: 'ssms', host: 'ws2' }).spid, db.open({ login: 'carol', program: 'ssms', host: 'ws3' }).spid];
  const opts = { plan: vec.planMode || 'none' };
  for (const sql of vec.setup || []) db.execute(spids[0], sql, { plan: 'none' });
  const steps = vec.sessions || [{ spid: 1, sql: vec.sql, expect: vec.expect }];
  let n = 0;
  for (const st of steps) {
    n++;
    let ans, why;
    if (st.clock) { state.now = st.clock; continue; }
    if (st.close) { db.close(spids[st.close - 1]); continue; }
    if (st.tick) { ans = { state: 'done', results: [], messages: [], plans: [], released: db.tick() }; }
    else if (st.cancel) ans = db.cancel(spids[st.cancel - 1]);
    else ans = db.execute(spids[st.spid - 1], st.sql, opts);
    if (st.expect) { why = check(ans, st.expect, st, ctx); if (why) return `step ${n}${st.sql ? ` (${st.sql.slice(0, 60)})` : ''}: ${why}`; }
  }
  return null;
}

let failed = 0;
for (const vec of file.vectors) {
  let why;
  try { why = runVector(vec); } catch (e) { why = `threw ${e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e}`; }
  if (why) { failed++; console.log(`✗ ${vec.id}: ${why}`); } else console.log(`✓ ${vec.id}`);
}

// ----- timing: a deterministic database of 10,000 runs and 30,000 chunks
{
  const objs = file.fixture.objects;
  const runs = [], chunks = [];
  for (let i = 0; i < 10000; i++) runs.push({ run_id: 'run-' + i, principal_id: `00000000-0000-0000-0000-${String(i % 50).padStart(12, '0')}`, session_id: 'AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA', capability_id: 'cap-' + (i % 40), namespace_id: 'ns', writer_id: 'w', admitted_at: new Date(Date.UTC(2026, 11, 1) + i * 1000).toISOString().replace('Z', '0000Z'), flight_recording_id: null });
  for (let i = 0; i < 30000; i++) chunks.push({ run_id: 'run-' + ((i * 7) % 10000), first_cursor: 1 + Math.floor(i / 10000) * 10 + (i % 10), last_cursor: 1 + Math.floor(i / 10000) * 10 + (i % 10), record_count: 1, content_digest: '0x' + '00'.repeat(32), content: { text: 'x' }, received_at: '2026-12-08T00:00:00Z' });
  const t0 = performance.now();
  const db = createDatabase({ name: 'sfx-identity', objects: objs, rows: { 'evidence.run': runs, 'evidence.run_trace_chunk': chunks }, clock: () => START, engine: objectsFile.engine });
  const { spid } = db.open({ login: 'timer' });
  const a = db.execute(spid, 'SELECT r.principal_id, COUNT(c.first_cursor) n, SUM(c.record_count) s FROM evidence.run r LEFT JOIN evidence.run_trace_chunk c ON c.run_id = r.run_id GROUP BY r.principal_id ORDER BY 1');
  const ms = performance.now() - t0;
  const total = a.results[0] ? a.results[0].rows.reduce((x, r) => x + r[1], 0) : -1;
  const ok = a.state === 'done' && a.results[0].rows.length === 50 && total === 30000 && ms <= 1500;
  console.log(`${ok ? '✓' : '✗'} timing: LEFT JOIN + GROUP BY over 10,000 runs and 30,000 chunks took ${ms.toFixed(0)} ms (limit 1500; ${total} chunks counted)`);
  if (!ok) failed++;
  // creation cost: about 43,500 rows
  const filler = [];
  for (let i = 0; i < 33000; i++) filler.push({ run_id: 'f' + i, run_json: '{}', latest_cursor: 0, trace_complete: 1, material_digest: '0x' + '00'.repeat(32), completed_at: '2026-12-08T00:00:00Z' });
  const t1 = performance.now();
  for (let k = 0; k < 5; k++) createDatabase({ name: 'sfx-identity', objects: objs, rows: { 'evidence.run': runs.slice(0, 4500), 'evidence.run_trace_chunk': chunks.slice(0, 6000), 'evidence.run_completion': filler }, clock: () => START, engine: objectsFile.engine });
  const per = (performance.now() - t1) / 5;
  const ok2 = per <= 50;
  console.log(`${ok2 ? '✓' : '✗'} timing: createDatabase with 43,500 fixture rows took ${per.toFixed(1)} ms (limit 50)`);
  if (!ok2) failed++;
}
console.log(failed ? `\n${failed} failed` : `\nall ${file.vectors.length} vectors and both timing checks passed`);
process.exit(failed ? 1 : 0);
