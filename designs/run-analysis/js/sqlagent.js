// @ts-check
/**
 * SQL Studio's agent loop: the harness, in the page. The model's side is the design's recording (data/sqlagent.json): each round's thought,
 * the tools it asks for and its reply. Everything the harness does with them is done here, for real. It answers each tool from the catalog
 * or by running a statement that changes nothing. It holds each reply to its contract (contracts/sql-draft.draft.schema.json). Then it checks
 * the statements on the database and its catalog: they change nothing, every name binds, every join is on a declared key, each column is
 * reached the way the reply says, the result's columns are the ones it declares, and a repair changes only what the server named. What
 * fails goes back into the same conversation as the next round's given. The loop stops when a reply holds, when a reply changes nothing, or
 * when the recording ends. Pure, but for the scratch database it is handed, which it only reads.
 *
 *   import { loopOf, conversationFor, revealOf, busyOf, diffOf } from './sqlagent.js';
 *   const loop = loopOf(D, conv, { text, error }, db);   // { rounds: [{ turn, tools, checks, held, starts, arrives, checked }], held, why, ends }
 *   revealOf(loop, seconds)                                // how far the conversation has got after that many seconds
 */
import { parseBatch } from './sql/parse.js';

/** @param {string} s */
const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
const lc = (/** @type {string} */ s) => String(s).toLowerCase();

/** The conversation the design carries for a request or a refused statement, if it carries one. @param {any} D @param {'compose' | 'repair'} kind @param {string} text */
export function conversationFor(D, kind, text) {
  return D.sqlagent.conversations.find((/** @type {any} */ c) => c.kind === kind && norm(kind === 'repair' ? c.given : c.request) === norm(text)) ?? null;
}

// ------------------------------------------------------------------ the contract, as the harness reads it

/** Where a value fails its schema: each a finding { key, values }. The subset contracts/sql-draft.draft.schema.json keeps to. @param {any} s @param {any} v @param {string} [at] */
export function holdsTo(s, v, at = '') {
  /** @type {any[]} */
  const out = [];
  const where = at || '/';
  const kind = Array.isArray(v) ? 'array' : v === null ? 'null' : Number.isInteger(v) ? 'integer' : typeof v;
  if (s.type && !(s.type === kind || (s.type === 'number' && kind === 'integer'))) return [{ key: 'type', values: { at: where, is: kind, want: s.type } }];
  if (s.const !== undefined && v !== s.const) out.push({ key: 'const', values: { at: where, want: String(s.const) } });
  if (s.enum && !s.enum.includes(v)) out.push({ key: 'enum', values: { at: where, want: s.enum.join(', ') } });
  if (typeof v === 'string') {
    if (s.minLength != null && v.length < s.minLength) out.push({ key: 'short', values: { at: where, n: s.minLength } });
    if (s.maxLength != null && v.length > s.maxLength) out.push({ key: 'long', values: { at: where, n: s.maxLength } });
    if (s.pattern && !new RegExp(s.pattern, 'u').test(v)) out.push({ key: 'pattern', values: { at: where, want: s.pattern } });
  }
  if (Array.isArray(v)) {
    if (s.minItems != null && v.length < s.minItems) out.push({ key: 'few', values: { at: where, n: s.minItems } });
    if (s.items) v.forEach((x, i) => out.push(...holdsTo(s.items, x, `${at}/${i}`)));
  }
  if (kind === 'object') {
    for (const k of s.required ?? []) if (!(k in v)) out.push({ key: 'required', values: { at: where, name: k } });
    for (const [k, x] of Object.entries(v)) {
      if (s.properties?.[k]) out.push(...holdsTo(s.properties[k], x, `${at}/${k}`));
      else if (s.additionalProperties === false) out.push({ key: 'extra', values: { at: where, name: k } });
    }
  }
  return out;
}

// ------------------------------------------------------------------ the catalog

/** A table as the catalog has it, by schema.table. @param {any} D @param {string} name */
const tableOf = (D, name) => [...D.objects.objects, ...D.proposed.objects].find((/** @type {any} */ o) => o.type === 'table' && lc(`${o.schema}.${o.name}`) === lc(name)) ?? null;
/** @param {any} D @param {string} table @param {string} col */
const hasColumn = (D, table, col) => !!tableOf(D, table)?.columns?.some((/** @type {any} */ c) => lc(c.name) === lc(col));

/** Whether a key the catalog declares relates two columns, each schema.table.column. @param {any} D @param {string} a @param {string} b */
function keyed(D, a, b) {
  const split = (/** @type {string} */ x) => { const i = x.lastIndexOf('.'); return [x.slice(0, i), x.slice(i + 1)]; };
  const one = (/** @type {string} */ x, /** @type {string} */ y) => {
    const [ta, ca] = split(x), [tb, cb] = split(y);
    return (tableOf(D, ta)?.foreignKeys ?? []).some((/** @type {any} */ f) => lc(f.references) === lc(tb) && f.columns.some((/** @type {string} */ c, /** @type {number} */ i) => lc(c) === lc(ca) && lc(f.refColumns[i]) === lc(cb)));
  };
  return one(a, b) || one(b, a);
}

// ------------------------------------------------------------------ a statement, read

/** The tables a FROM names, each with its alias and the join that brought it in. @param {any} from @param {any[]} [out] @param {any} [by] */
function tablesIn(from, out = [], by = null) {
  if (!from) return out;
  if (from.k === 'table') out.push({ table: from.parts.join('.'), alias: from.alias ?? from.parts[from.parts.length - 1], by });
  else if (from.k === 'join') { tablesIn(from.l, out, by); tablesIn(from.r, out, from); }
  return out;
}
/** Every column = column an ON says. @param {any} e @param {any[]} [out] */
function pairsIn(e, out = []) {
  if (!e) return out;
  if (e.k === 'and') { pairsIn(e.l, out); pairsIn(e.r, out); }
  else if (e.k === 'cmp' && e.op === '=' && e.l?.k === 'col' && e.r?.k === 'col') out.push([e.l.parts, e.r.parts]);
  return out;
}
/** A column's parts as schema.table.column, when the statement's tables settle it. @param {any} D @param {any[]} T @param {string[]} parts */
function resolve(D, T, parts) {
  const col = parts[parts.length - 1];
  if (parts.length >= 3) return `${parts.slice(-3, -1).join('.')}.${col}`;
  if (parts.length === 2) { const t = T.find((x) => lc(x.alias) === lc(parts[0])); return t ? `${t.table}.${col}` : null; }
  const has = T.filter((x) => hasColumn(D, x.table, col));
  return has.length === 1 ? `${has[0].table}.${col}` : null;
}
/** The statement's parse, or the server's refusal. @param {string} sql */
function parsed(sql) {
  try { return { nodes: parseBatch(sql) }; } catch (e) { const x = /** @type {any} */ (e); return { error: { number: x.number ?? 102, text: x.message } }; }
}

// ------------------------------------------------------------------ the checks

/**
 * Each check on one reply: { id, glyph, state: held | failed | skipped, found: [{ key, values }] }, and what the database answered.
 * @param {any} D @param {any} conv @param {any} reply @param {{ text: string, error: any }} given @param {any} db @param {Set<string>} named
 */
export function checksOf(D, conv, reply, given, db, named) {
  const A = D.sqlagent;
  const out = [];
  const contract = holdsTo(D.contracts['sql-draft'], reply);
  const stmts = contract.length ? [] : reply.statements;
  const reads = stmts.map((/** @type {any} */ s) => parsed(s.sql));
  /** @type {any[]} */
  const answers = [];
  const add = (/** @type {string} */ id, /** @type {any[]} */ found, skip = false) => {
    const c = A.checks.find((/** @type {any} */ x) => x.id === id);
    if (c.kinds && !c.kinds.includes(conv.kind)) return;
    out.push({ id, glyph: c.glyph, state: skip ? 'skipped' : found.length ? 'failed' : 'held', found });
  };
  add('contract', contract);
  if (contract.length) { for (const id of ['readonly', 'binds', 'keys', 'lineage', 'shape', 'minimal']) add(id, [], true); return { checks: out, answers }; }
  // Changes nothing: one statement each, a query, and no SELECT INTO a table that outlives the session.
  const ro = [];
  reads.forEach((/** @type {any} */ r, /** @type {number} */ i) => {
    if (r.error) return;
    if (r.nodes.length !== 1) ro.push({ key: 'one', values: { n: i + 1, k: r.nodes.length } });
    for (const n of r.nodes) {
      if (n.k !== 'query') ro.push({ key: 'writes', values: { n: i + 1, what: n.k.toUpperCase() } });
      else if (n.q.body?.into && !String(n.q.body.into[n.q.body.into.length - 1]).startsWith('#')) ro.push({ key: 'writes', values: { n: i + 1, what: 'SELECT INTO' } });
    }
  });
  add('readonly', ro);
  // Binds: each statement run in a session of its own, on a database the harness only reads; the server's own message when it refuses.
  const binds = [];
  if (!ro.length) {
    stmts.forEach((/** @type {any} */ s, /** @type {number} */ i) => {
      const r = reads[i];
      if (r.error) { binds.push({ key: 'server', values: { n: i + 1, msg: `Msg ${r.error.number}, Level 15, State 1, Line 1\n${r.error.text}` }, number: r.error.number, text: r.error.text }); answers.push(null); return; }
      const spid = db.open({ login: 'sql-agent-harness', program: 'sql agent harness', host: 'workbench' }).spid;
      const a = db.execute(spid, s.sql, { plan: 'none', line: 1 });
      db.close(spid);
      const err = (a.messages ?? []).find((/** @type {any} */ m) => m.kind === 'error');
      if (err) { binds.push({ key: 'server', values: { n: i + 1, msg: `${err.header}\n${err.text}` }, number: err.number, text: err.text }); answers.push(null); }
      else answers.push(a.results?.[a.results.length - 1] ?? null);
    });
  }
  add('binds', binds, !!ro.length);
  // Keys: every column = column a join is on relates two columns by a key the catalog declares, and every join has one.
  const keys = [];
  reads.forEach((/** @type {any} */ r) => {
    if (r.error) return;
    for (const n of r.nodes) {
      const T = tablesIn(n.q?.body?.from);
      for (const t of T.filter((x) => x.by)) {
        const pairs = pairsIn(t.by.on);
        if (!pairs.length && t.by.jt !== 'cross') keys.push({ key: 'nokey', values: { table: t.table } });
        for (const [l, rr] of pairs) {
          const a = resolve(D, T, l), b = resolve(D, T, rr);
          if (a && b && !keyed(D, a, b)) keys.push({ key: 'unkeyed', values: { a, b } });
        }
      }
    }
  });
  add('keys', keys);
  // Lineage: each column the reply says is a catalog column is that column, reached through the column the reply names.
  const lineage = [];
  stmts.forEach((/** @type {any} */ s, /** @type {number} */ i) => {
    const r = reads[i];
    if (r.error || !r.nodes[0]?.q?.body) return;
    const body = r.nodes[0].q.body;
    const T = tablesIn(body.from);
    for (const x of s.returns) {
      if (!x.is) continue;
      const item = body.items.find((/** @type {any} */ it) => lc(it.alias ?? (it.e?.k === 'col' ? it.e.parts[it.e.parts.length - 1] : '')) === lc(x.name));
      if (!item || item.e?.k !== 'col') continue;
      const got = resolve(D, T, item.e.parts);
      if (!got) continue;
      if (lc(got) !== lc(x.is)) { lineage.push({ key: 'isnot', values: { name: x.name, is: x.is, got } }); continue; }
      if (!x.through) continue;
      const table = got.slice(0, got.lastIndexOf('.'));
      const t = T.find((y) => lc(y.alias) === lc(item.e.parts.length === 2 ? item.e.parts[0] : y.alias) && lc(y.table) === lc(table)) ?? T.find((y) => lc(y.table) === lc(table));
      if (!t?.by) continue;
      const on = pairsIn(t.by.on).flatMap(([l, rr]) => [resolve(D, T, l), resolve(D, T, rr)]).filter((c) => c && !lc(c).startsWith(`${lc(table)}.`));
      if (!on.some((c) => lc(/** @type {string} */ (c)) === lc(x.through))) lineage.push({ key: 'through', values: { name: x.name, through: x.through, table, got: on.join(', ') || '—' } });
    }
  });
  add('lineage', lineage);
  // Shape: the columns each statement returned, against the columns the reply declares.
  const shape = [];
  stmts.forEach((/** @type {any} */ s, /** @type {number} */ i) => {
    const a = answers[i];
    if (!a) return;
    const got = a.columns.map((/** @type {any} */ c) => c.name ?? c);
    const want = s.returns.map((/** @type {any} */ x) => x.name);
    if (got.map(lc).join('|') !== want.map(lc).join('|')) shape.push({ key: 'shape', values: { n: i + 1, got, want } });
  });
  // A statement the database refused can't be measured, so shape is only held when every statement ran.
  add('shape', shape, !shape.length && (ro.length > 0 || answers.some((x) => !x)));
  // Minimal: a repair adds a qualifier to the names the server named, and changes nothing else.
  if (conv.kind === 'repair') {
    const names = [...named];
    const strip = (/** @type {string} */ t) => norm(names.reduce((acc, n) => acc.replace(new RegExp(`(?:\\[?\\w+\\]?\\s*\\.\\s*)+(?=\\[?${n}\\]?\\b)`, 'gi'), ''), t));
    const same = strip(stmts.map((/** @type {any} */ s) => s.sql).join('\n')) === strip(given.text);
    add('minimal', same ? [] : [{ key: 'more', values: { names: names.join(', ') } }]);
  }
  return { checks: out, answers };
}

/** The names a server's 207 or 209 names. @param {any} m */
const namedIn = (m) => (m && (m.number === 207 || m.number === 209) ? [...String(m.text).matchAll(/'([^']+)'/g)].map((x) => x[1]) : []);

/** What the harness answers a tool with. @param {any} D @param {any} x @param {any} db */
function toolOf(D, x, db) {
  if (x.kind === 'columns') {
    const t = tableOf(D, x.of);
    return { ...x, columns: (t?.columns ?? []).map((/** @type {any} */ c) => ({ name: c.name, type: c.type })), keys: (t?.foreignKeys ?? []).map((/** @type {any} */ f) => ({ columns: f.columns, references: f.references, refColumns: f.refColumns })), missing: !t };
  }
  const r = parsed(x.sql);
  if (r.error || r.nodes.some((/** @type {any} */ n) => n.k !== 'query')) return { ...x, refused: r.error?.text ?? 'writes' };
  const spid = db.open({ login: 'sql-agent-harness', program: 'sql agent harness', host: 'workbench' }).spid;
  const a = db.execute(spid, x.sql, { plan: 'none', line: 1 });
  db.close(spid);
  const err = (a.messages ?? []).find((/** @type {any} */ m) => m.kind === 'error');
  const res = a.results?.[0];
  return { ...x, error: err ? `${err.header}\n${err.text}` : null, columns: res ? res.columns.map((/** @type {any} */ c) => c.name ?? c) : [], rows: res ? res.rows.slice(0, 10) : [], count: res ? res.rows.length : 0 };
}

/**
 * The whole loop, worked out at once when the person asks: each recorded round's tools answered and its reply checked, until one holds,
 * one changes nothing, or the recording ends. Times are seconds from the ask.
 * @param {any} D @param {any} conv @param {{ text: string, error: any }} given @param {any} db
 */
export function loopOf(D, conv, given, db) {
  const named = new Set(namedIn(given.error));
  const rounds = [];
  let t = 0;
  for (let i = 0; i < conv.turns.length; i += 1) {
    const turn = conv.turns[i];
    const tools = turn.tools.map((/** @type {any} */ x) => toolOf(D, x, db));
    const { checks, answers } = checksOf(D, conv, turn.reply, given, db, named);
    for (const c of checks) for (const f of c.found) namedIn(f).forEach((n) => named.add(n));
    const held = checks.every((c) => c.state !== 'failed');
    const starts = t;
    t = Math.round((t + turn.seconds) * 1000) / 1000;
    const arrives = t;
    t = Math.round((t + D.sqlagent.harnessSeconds) * 1000) / 1000;
    rounds.push({ i, turn, tools, checks, answers, held, starts, arrives, checked: t });
    if (held) return { rounds, held: true, why: null, ends: t };
    if (i > 0 && JSON.stringify(turn.reply) === JSON.stringify(conv.turns[i - 1].reply)) return { rounds, held: false, why: 'unchanged', ends: t };
  }
  return { rounds, held: false, why: 'recording', ends: t };
}

/** How far the conversation has got, seconds after the ask: each round's phase (waiting, working, checking, checked) and its tools shown. @param {any} loop @param {number} s */
export function revealOf(loop, s) {
  return loop.rounds.map((/** @type {any} */ r) => {
    const phase = s < r.starts ? 'waiting' : s < r.arrives ? 'working' : s < r.checked ? 'checking' : 'checked';
    const k = r.tools.length;
    const tools = phase === 'working' ? Math.min(k, Math.floor(((s - r.starts) / (r.arrives - r.starts)) * (k + 1))) : phase === 'waiting' ? 0 : k;
    return { ...r, phase, toolsShown: tools };
  });
}

/** Whether the loop is still going at this moment. @param {any} t @param {number} seconds */
export const busyOf = (t, seconds) => !!t?.agent?.loop && seconds < t.agent.loop.ends;

/** Lines of b against a: each { text, mark: same | add | del }. A longest common run, line by line. @param {string} a @param {string} b */
export function diffOf(a, b) {
  const x = String(a ?? '').split('\n'), y = String(b ?? '').split('\n');
  const L = Array.from({ length: x.length + 1 }, () => new Array(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i -= 1) for (let j = y.length - 1; j >= 0; j -= 1) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) { out.push({ text: y[j], mark: 'same' }); i += 1; j += 1; }
    else if (j < y.length && (i >= x.length || L[i][j + 1] >= L[i + 1][j])) { out.push({ text: y[j], mark: 'add' }); j += 1; }
    else { out.push({ text: x[i], mark: 'del' }); i += 1; }
  }
  return out;
}
