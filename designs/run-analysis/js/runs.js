// @ts-check
/**
 * The Run Explorer's model: every grain's rows (runs, requests, attempts, calls, events, sessions, claims), drawn from the whole database
 * with no owner predicate, no hidden limit and no sampling; a query (scope, search, time, filters, sort, continuation, membership) applied
 * to them exactly; and the same query as SQL, with every predicate and parameter, which Open as SQL hands to the studio. Pure: the pages and
 * the checks share it, and scripts/check.mjs runs each view's SQL in the design's engine and requires the same rows.
 *
 *   rowsOf(W, grain, now)        every row of a grain, as the database holds it at an instant
 *   answer(W, D, q, now)         { rows (the page), matched (exact), loaded, groups, distinct, continuation }
 *   sqlOf(D, q, now)             the query as T-SQL with its parameters, and the view it came from
 */
import { PER_MS, iso7, ticksOf, wall, PER_H, PER_DAY } from './time.js';

/** How long a run with no completion may go unheard before it reads as incomplete (the same rule its SQL holds). */
export const STALE = 10 * 60 * 10_000_000;
/**
 * A run's state at an instant, by what the database shows then, the same rule as its SQL: a completion says completed or failed; without one,
 * a run that kept no more than its admission ten minutes on was never executed, one unheard from for ten minutes is incomplete, and the rest
 * are active. @param {any} r @param {number} now
 */
export function stateOf(r, now) {
  if (r.admitted > now) return null;
  if (r.completed != null && r.completed <= now) return r.state;
  const got = r.chunks.filter((/** @type {any} */ c) => c.received <= now);
  const records = got.reduce((/** @type {number} */ s, /** @type {any} */ c) => s + c.count, 0);
  if (records <= 1 && r.admitted < now - STALE) return 'never';
  const last = got.length ? Math.max(...got.map((/** @type {any} */ c) => c.received)) : null;
  if (last != null && last < now - STALE) return 'incomplete';
  return 'active';
}
/** The last event a run has had by an instant: its kind and when. @param {any} r @param {number} now */
export function lastOf(r, now) {
  const sk = r.skeleton;
  let i = sk.length - 1;
  while (i >= 0 && sk[i].t > now) i -= 1;
  return i < 0 ? null : { kind: sk[i].kind, t: sk[i].t, cursor: i + 1 };
}
/** What evidence a run keeps: its chunks, records, whether the trace is whole, its issues, and archived. @param {any} r @param {number} now */
export function evidenceOf(r, now) {
  if (r.archived) return { word: 'archived', chunks: 0, records: 0, complete: true, issues: 0 };
  const got = r.chunks.filter((/** @type {any} */ c) => c.received <= now);
  const issues = got.filter((/** @type {any} */ c) => c.issue).length;
  const records = got.filter((/** @type {any} */ c) => !c.missing).reduce((/** @type {number} */ s, /** @type {any} */ c) => s + c.count, 0);
  const st = stateOf(r, now);
  return { word: issues ? 'gaps' : st === 'active' ? 'arriving' : st === 'never' || st === 'incomplete' ? 'partial' : 'whole', chunks: got.length, records, complete: !issues && (st === 'completed' || st === 'failed'), issues };
}

/**
 * Every row of a grain at an instant. A row is { key, ...values } with values by the grain's column ids (data/grains.json).
 * @param {any} W @param {string} grain @param {number} now
 */
export function rowsOf(W, grain, now) {
  const P = Object.fromEntries(W.F.principals.map((/** @type {any} */ p) => [p.id, p]));
  const runs = W.runs.filter((/** @type {any} */ r) => r.admitted <= now);
  if (grain === 'runs') return runs.map((/** @type {any} */ r) => {
    const st = stateOf(r, now), last = lastOf(r, now), ev = evidenceOf(r, now);
    return {
      key: r.id, run: r.id, at: r.admitted, capability: r.cap, version: r.version, principal: P[r.principal]?.name ?? r.principal, principalId: r.principal,
      origin: r.request.origin, writer: r.writer, session: r.session, state: st, outcome: st === 'completed' || st === 'failed' ? r.outcome?.variant ?? null : null,
      classification: st === 'completed' || st === 'failed' ? r.outcome?.classification ?? null : null, failure: r.failure, evidence: ev.word, chunks: ev.chunks, records: ev.records,
      elapsed: r.ended != null && r.ended <= now ? r.ended - r.admitted : null, last: last?.kind ?? null, lastAt: last?.t ?? null, local: W.local.has(r.id),
      model: r.model, tokens: r.tokens ? r.tokens.input + r.tokens.output : null, story: r.story, standIn: r.standIn, derivedAt: r.derivedAt, ticker: r.input?.ticker ?? null,
    };
  });
  if (grain === 'requests') return W.tables['evidence.run_request'].filter((/** @type {any} */ q) => ticksOf(q.requested_at) <= now).map((/** @type {any} */ q) => ({
    key: q.request_id, request: q.request_id, at: ticksOf(q.requested_at), capability: q.capability_id, principal: P[q.principal_id]?.name ?? q.principal_id, principalId: q.principal_id,
    origin: q.origin, correlation: q.correlation_id, response: q.response, run: q.run_id, refusal: q.refusal_code, digest: q.request_digest,
  }));
  if (grain === 'attempts') return W.tables['evidence.run_attempt'].filter((/** @type {any} */ a) => a.started_at && ticksOf(a.started_at) <= now).map((/** @type {any} */ a) => {
    const r = W.byId.get(a.run_id);
    return { key: `${a.run_id}#${a.attempt}`, run: a.run_id, attempt: a.attempt, at: ticksOf(a.started_at), capability: r?.cap, worker: a.worker_id, state: a.ended_at && ticksOf(a.ended_at) <= now ? a.state : 'active', failure: a.failure_code, elapsed: a.ended_at ? ticksOf(a.ended_at) - ticksOf(a.started_at) : null, principal: P[r?.principal]?.name };
  });
  if (grain === 'calls') return W.tables['evidence.run_call_chain_call'].filter((/** @type {any} */ c) => ticksOf(c.event_at) <= now).map((/** @type {any} */ c) => {
    const r = W.byId.get(c.run_id);
    return { key: `${c.run_id}:${c.cursor_id}`, run: c.run_id, cursor: c.cursor_id, at: ticksOf(c.event_at), capability: c.capability_id, parent: c.parent_execution_id, cell: c.invoking_cell_id, known: !!r, principal: r ? P[r.principal]?.name : null, root: r?.cap ?? null };
  });
  if (grain === 'events') return runs.flatMap((/** @type {any} */ r) => r.skeleton.filter((/** @type {any} */ e) => e.t <= now).map((/** @type {any} */ e, /** @type {number} */ i) => ({ key: `${r.id}:${i + 1}`, run: r.id, cursor: i + 1, at: e.t, kind: e.kind, capability: e.ex >= 0 ? r.execs[e.ex].cap : r.cap, operation: e.op >= 0 ? r.execs[e.ex].ops[e.op].name : null, root: r.cap })));
  if (grain === 'sessions') return W.tables['identity.session'].filter((/** @type {any} */ s) => ticksOf(s.created_at) <= now).map((/** @type {any} */ s) => ({ key: s.session_id, session: s.session_id, at: ticksOf(s.created_at), principal: P[s.principal_id]?.name ?? s.principal_id, principalId: s.principal_id, last: ticksOf(s.last_seen_at), runs: W.runs.filter((/** @type {any} */ r) => r.session === s.session_id && r.admitted <= now).length }));
  if (grain === 'claims') return W.tables['analysis.claim'].filter((/** @type {any} */ c) => ticksOf(c.said_at) <= now).map((/** @type {any} */ c) => {
    const f = W.tables['analysis.claim_finding'].filter((/** @type {any} */ x) => x.claim_id === c.claim_id);
    return { key: c.claim_id, claim: c.claim_id, at: ticksOf(c.said_at), speaker: c.speaker, harness: c.harness, version: c.harness_version, type: c.claim_type, finding: f.length ? f[f.length - 1].finding : 'unreviewed', text: c.text, run: JSON.parse(c.references_json)[0] ?? null };
  });
  return [];
}

/** The time a row is placed at for a time field. @param {any} W @param {any} row @param {string} field */
export function timeOf(W, row, field) {
  const r = W.byId.get(row.run);
  if (!r || row.key !== row.run || field === 'admitted') return row.at;
  if (field === 'requested') return r.request.requested;
  if (field === 'started') return r.started;
  if (field === 'ended') return r.ended;
  if (field === 'observed') return r.chunks[0]?.received ?? null;
  if (field === 'persisted') return r.completed;
  return row.at;
}

/** Whether a row holds one filter. @param {any} row @param {any} f */
function holds(row, f) {
  const v = row[f.field];
  switch (f.op) {
    case 'is': return Array.isArray(f.value) ? f.value.includes(v) : v === f.value;
    case 'not': return Array.isArray(f.value) ? !f.value.includes(v) : v !== f.value;
    case 'null': return v == null;
    case 'present': return v != null;
    case 'has': return String(v ?? '').toLowerCase().includes(String(f.value).toLowerCase());
    case 'starts': return String(v ?? '').toLowerCase().startsWith(String(f.value).toLowerCase());
    case 'like': return new RegExp(`^${String(f.value).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.')}$`, 'i').test(String(v ?? ''));
    case 'gte': return v != null && v >= f.value;
    case 'lt': return v != null && v < f.value;
    case 'between': return v != null && v >= f.value[0] && v < f.value[1];
    default: return true;
  }
}
/** A group: all of its filters, or any, or none. @param {any} row @param {any} g */
const holdsGroup = (row, g) => (g.any ? g.any.some((/** @type {any} */ f) => (f.any || f.all ? holdsGroup(row, f) : holds(row, f))) : g.none ? !g.none.some((/** @type {any} */ f) => holds(row, f)) : (g.all ?? []).every((/** @type {any} */ f) => (f.any || f.all ? holdsGroup(row, f) : holds(row, f))));

/** What a search names: run ids (whole or 8+ hex), a digest, or words. @param {string} text */
export function searchOf(text) {
  const parts = String(text ?? '').split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
  const ids = parts.filter((p) => /^[0-9a-f]{8}(-[0-9a-f]{4}){0,3}(-[0-9a-f]{0,12})?$/i.test(p)).map((p) => p.toLowerCase());
  const digests = parts.filter((p) => /^(sha256:|0x)?[0-9a-f]{64}$/i.test(p)).map((p) => p.replace(/^(sha256:|0x)/i, '').toLowerCase());
  const words = parts.filter((p) => !ids.includes(p.toLowerCase()) && !digests.includes(p.replace(/^(sha256:|0x)/i, '').toLowerCase())).map((p) => p.toLowerCase());
  return { ids, digests, words };
}

/**
 * The interval a time filter names, as exact instants: inclusive from, exclusive to; a rolling one frozen at `now`.
 * @param {any} t the time filter @param {number} now
 * @returns {{ from: number | null, to: number | null }}
 */
export function intervalOf(t, now) {
  if (!t) return { from: null, to: null };
  if (t.rolling) return { from: now - t.rolling * PER_MS, to: now };
  return { from: t.from ?? null, to: t.to ?? null };
}

/**
 * The answer to a query: the page, the exact count matched, what is loaded, the groups and the continuation. No hidden limit: a page is a
 * window on the whole matched population, continued after the last row's sort keys and its unique id.
 * @param {any} W @param {any} D @param {any} q @param {number} now
 */
export function answer(W, D, q, now) {
  const at = q.membership === 'frozen' && q.frozenAt != null ? Math.min(q.frozenAt, now) : now;
  let rows = rowsOf(W, q.grain, at);
  if (q.scope === 'mine') { const me = W.F.principals.find((/** @type {any} */ p) => p.me).id; rows = rows.filter((r) => r.principalId === me); }
  const s = searchOf(q.search);
  if (s.ids.length) rows = rows.filter((r) => s.ids.some((id) => String(r.run ?? '').startsWith(id) || String(r.key).startsWith(id) || String(r.request ?? '').startsWith(id) || String(r.session ?? '').startsWith(id) || String(r.claim ?? '').startsWith(id)));
  if (s.digests.length) {
    const runs = new Set(W.runs.filter((/** @type {any} */ r) => r._digests?.some((/** @type {string} */ d) => s.digests.includes(d))).map((/** @type {any} */ r) => r.id));
    rows = rows.filter((r) => runs.has(r.run));
  }
  if (s.words.length) rows = rows.filter((r) => s.words.every((w) => Object.values(r).some((v) => typeof v === 'string' && v.toLowerCase().includes(w))));
  const iv = intervalOf(q.time, now);
  if (iv.from != null || iv.to != null) {
    const field = q.time.field ?? 'admitted';
    if (field === 'overlap') rows = rows.filter((r) => { const x = W.byId.get(r.run); const a = x?.admitted ?? r.at, b = x?.ended ?? null; return (iv.to == null || a < iv.to) && (b == null || iv.from == null || b >= iv.from); });
    else rows = rows.filter((r) => { const t = timeOf(W, r, field); return t != null && (iv.from == null || t >= iv.from) && (iv.to == null || t < iv.to); });
  }
  if (q.time?.hours) rows = rows.filter((r) => { const w = wall(r.at, D.look.zones[q.zone ?? 'utc']); return w.hour >= q.time.hours[0] && w.hour < q.time.hours[1]; });
  if (q.time?.weekdays) rows = rows.filter((r) => q.time.weekdays.includes(wall(r.at, D.look.zones[q.zone ?? 'utc']).dow));
  for (const g of q.where ?? []) rows = rows.filter((r) => (g.any || g.all || g.none ? holdsGroup(r, g) : holds(r, g)));
  const sort = q.sort?.length ? q.sort : [{ field: 'at', dir: 'desc' }];
  const cmp = (/** @type {any} */ a, /** @type {any} */ b) => {
    for (const k of sort) {
      const x = a[k.field], y = b[k.field];
      if (x === y) continue;
      if (x == null) return 1;
      if (y == null) return -1;
      const c = x < y ? -1 : 1;
      return k.dir === 'desc' ? -c : c;
    }
    return a.key < b.key ? (sort[0].dir === 'desc' ? 1 : -1) : a.key > b.key ? (sort[0].dir === 'desc' ? -1 : 1) : 0;
  };
  rows.sort(cmp);
  const matched = rows.length;
  const size = q.page?.size ?? D.look.explorer.page;
  const start = q.page?.after ? rows.findIndex((r) => cmp(r, q.page.after) > 0) : 0;
  const loadedTo = Math.min(matched, (start < 0 ? matched : start) + size * (q.page?.pages ?? 1));
  const page = start < 0 ? [] : rows.slice(start, loadedTo);
  const last = page[page.length - 1];
  /** @type {any[]} */
  let groups = [];
  if (q.group) {
    const m = new Map();
    for (const r of rows) { const k = q.group === 'day' ? wall(r.at, D.look.zones[q.zone ?? 'utc']).date : r[q.group] ?? '∅'; if (!m.has(k)) m.set(k, { key: k, count: 0, failed: 0, elapsed: [] }); const g = m.get(k); g.count += 1; if (r.state === 'failed') g.failed += 1; if (r.elapsed != null) g.elapsed.push(r.elapsed); }
    groups = [...m.values()].sort((a, b) => b.count - a.count);
  }
  return {
    rows: page, matched, start: Math.max(0, start), loaded: page.length, at,
    continuation: last && loadedTo < matched ? sortKeys(last, sort) : null,
    distinct: new Set(rows.map((r) => r.run ?? r.key)).size,
    groups, all: rows,
  };
}
/** The keys a page continues after: its sort fields and its unique key. @param {any} r @param {any[]} sort */
const sortKeys = (r, sort) => Object.fromEntries([...sort.map((k) => [k.field, r[k.field]]), ['key', r.key]]);

/** Text matched literally inside a LIKE pattern: its wildcards each in brackets. @param {any} v */
const likeText = (v) => String(v ?? '').replace(/[%_[]/g, '[$&]');
/** A literal in T-SQL. @param {any} v */
const lit = (v) => (v == null ? 'NULL' : typeof v === 'number' ? String(v) : `N'${String(v).replace(/'/g, "''")}'`);

/**
 * The query as T-SQL: every predicate and parameter of the view, the page as OFFSET and FETCH with the unique key as the last sort key,
 * and a header naming the view it came from. Runs grain only joins what it reads.
 * @param {any} D @param {any} q @param {number} now
 * @returns {{ text: string, params: Record<string, string> }}
 */
export function sqlOf(D, q, now) {
  const G = D.grains.grains[q.grain];
  const iv = intervalOf(q.time, now);
  const lines = [`-- ${D.surface.sql.openedFrom.replace('{view}', G.word).replace('{scope}', q.scope === 'mine' ? D.surface.explorer.mine : D.surface.explorer.all)}`];
  if (q.membership === 'frozen' && q.frozenAt != null) lines.push(`-- ${D.surface.sql.frozenAt.replace('{at}', iso7(q.frozenAt))}`);
  /** @type {Record<string, string>} */
  const params = {};
  if (iv.from != null) params['@from'] = iso7(iv.from);
  if (iv.to != null) params['@to'] = iso7(iv.to);
  if (q.membership === 'frozen' && q.frozenAt != null) params['@frozen_at'] = iso7(q.frozenAt);
  if (Object.keys(params).length) lines.push(`DECLARE ${Object.entries(params).map(([k, v]) => `${k} datetimeoffset(7) = '${v}'`).join(',\n        ')};`);
  lines.push(...G.sql.select);
  /** @type {string[]} */
  const where = [...(G.sql.where ?? [])];
  const col = (/** @type {string} */ f) => G.columns.find((/** @type {any} */ c) => c.id === f)?.sql ?? f;
  if (q.scope === 'mine') where.push(G.sql.mine);
  if (q.membership === 'frozen' && q.frozenAt != null) where.push(`${col('at')} <= @frozen_at`);
  const tf = q.time?.field ?? 'admitted';
  const tcol = tf === 'overlap' ? null : (G.sql.times?.[tf] ?? col('at'));
  if (tf === 'overlap') {
    if (iv.to != null) where.push(`${col('at')} < @to`);
    if (iv.from != null) where.push(`(${G.sql.times.ended} IS NULL OR ${G.sql.times.ended} >= @from)`);
  } else {
    if (iv.from != null) where.push(`${tcol} >= @from`);
    if (iv.to != null) where.push(`${tcol} < @to`);
  }
  const s = searchOf(q.search);
  if (s.ids.length) where.push(`(${s.ids.map((id) => `${col(G.sql.idColumn ?? 'run')} LIKE ${lit(`${id}%`)}`).join(' OR ')})`);
  for (const w of s.words) where.push(`(${(G.sql.text ?? [col('capability')]).map((/** @type {string} */ c) => `${c} LIKE ${lit(`%${w}%`)}`).join(' OR ')})`);
  const pred = (/** @type {any} */ f) => {
    const c = col(f.field);
    if (f.op === 'null') return `${c} IS NULL`;
    if (f.op === 'present') return `${c} IS NOT NULL`;
    if (f.op === 'has') return `${c} LIKE ${lit(`%${likeText(f.value)}%`)}`;
    if (f.op === 'starts') return `${c} LIKE ${lit(`${likeText(f.value)}%`)}`;
    if (f.op === 'like') return `${c} LIKE ${lit(f.value)}`;
    if (f.op === 'gte') return `${c} >= ${lit(f.value)}`;
    if (f.op === 'lt') return `${c} < ${lit(f.value)}`;
    if (f.op === 'between') return `${c} >= ${lit(f.value[0])} AND ${c} < ${lit(f.value[1])}`;
    const vs = Array.isArray(f.value) ? f.value : [f.value];
    const nulls = vs.includes(null), rest = vs.filter((/** @type {any} */ x) => x != null);
    const inner = [rest.length === 1 ? `${c} ${f.op === 'not' ? '<>' : '='} ${lit(rest[0])}` : rest.length ? `${c} ${f.op === 'not' ? 'NOT IN' : 'IN'} (${rest.map(lit).join(', ')})` : null, nulls ? `${c} IS ${f.op === 'not' ? 'NOT ' : ''}NULL` : null].filter(Boolean);
    return inner.length > 1 ? `(${inner.join(f.op === 'not' ? ' AND ' : ' OR ')})` : inner[0];
  };
  const group = (/** @type {any} */ g) => (g.any ? `(${g.any.map((/** @type {any} */ f) => (f.any || f.all ? group(f) : pred(f))).join(' OR ')})` : g.none ? `NOT (${g.none.map(pred).join(' OR ')})` : g.all ? `(${g.all.map((/** @type {any} */ f) => (f.any || f.all ? group(f) : pred(f))).join(' AND ')})` : pred(g));
  for (const g of q.where ?? []) where.push(group(g));
  const whole = [...where];
  const sort = q.sort?.length ? q.sort : [{ field: 'at', dir: 'desc' }];
  // A page after the first continues after the last row's sort keys and unique key, as the explorer does: never an offset.
  const after = q.page?.after;
  if (after) {
    const keys = [...sort.map((k) => ({ field: k.field, dir: k.dir })), { field: 'key', dir: sort[0].dir }];
    const colOf = (/** @type {string} */ f) => (f === 'key' ? col(G.sql.key ?? 'run') : f === 'at' ? (tcol ?? col('at')) : col(f));
    const valOf = (/** @type {string} */ f) => (f === 'at' && typeof after[f] === 'number' ? `'${iso7(after[f])}'` : lit(after[f]));
    const decl = keys.filter((k) => k.field === 'at').map(() => `@after_at datetimeoffset(7) = ${valOf('at')}`);
    if (decl.length) lines.splice(lines.findIndex((l) => l.startsWith('SELECT') || l.startsWith(G.sql.select[0])), 0, `DECLARE ${decl.join(', ')};`);
    const v = (/** @type {string} */ f) => (f === 'at' ? '@after_at' : valOf(f));
    const ors = keys.map((k, i) => [...keys.slice(0, i).map((e) => `${colOf(e.field)} = ${v(e.field)}`), `${colOf(k.field)} ${k.dir === 'desc' ? '<' : '>'} ${v(k.field)}`].join(' AND '));
    where.push(`-- ${D.surface.sql.continued}\n      (${ors.map((x) => `(${x})`).join('\n    OR ')})`);
  }
  if (where.length) lines.push(`WHERE ${where.join('\n  AND ')}`);
  lines.push(`ORDER BY ${[...sort.map((k) => `${col(k.field)} ${k.dir === 'desc' ? 'DESC' : 'ASC'}`), `${col(G.sql.key ?? 'run')} ${sort[0].dir === 'desc' ? 'DESC' : 'ASC'}`].join(', ')}`);
  const size = (q.page?.size ?? D.look.explorer.page) * (q.page?.pages ?? 1);
  lines.push(`OFFSET 0 ROWS FETCH NEXT ${size} ROWS ONLY;`);
  // The whole result counted by the database itself, the number the explorer's count and an export are held to.
  lines.push('', `-- ${D.surface.sql.counted}`, 'SELECT COUNT(*) AS matched', '  FROM (', ...G.sql.select.map((/** @type {string} */ l) => `  ${l}`), ...(whole.length ? [`   WHERE ${whole.join('\n     AND ')}`] : []), '  ) AS m;');
  return { text: lines.join('\n'), params };
}

/** Quick ranges as rolling milliseconds. */
export const ROLLING = { hour: PER_H / PER_MS, day: PER_DAY / PER_MS, week: (7 * PER_DAY) / PER_MS };

/**
 * The matched population counted by day on a zone's clock, at the time field the explorer filters on, with the time filter itself left out:
 * what the date picker's calendar marks on each day. In the build it is the grain read grouped by day over the month shown.
 * @param {any} W @param {any} D @param {any} q @param {number} now @param {any} zone
 * @returns {Map<string, number>}
 */
export function daysOf(W, D, q, now, zone) {
  const A = answer(W, D, { ...q, time: null, group: null, page: { size: 1, pages: 1 } }, now);
  const field = q.time?.field && q.time.field !== 'overlap' ? q.time.field : 'admitted';
  /** @type {Map<string, number>} */
  const m = new Map();
  for (const r of A.all) { const t = timeOf(W, r, field); if (t == null) continue; const k = wall(t, zone).date; m.set(k, (m.get(k) ?? 0) + 1); }
  return m;
}

/**
 * What a search box suggests for the text typed so far: searching ids and words for it, and, where the grain keeps a capability, filtering by
 * the capabilities whose id starts with it or contains it, each counted in the population the rest of the query matches, then the
 * capabilities themselves, those that start with it first, the busiest first. In the build it is the grain read's distinct values.
 * @param {any} W @param {any} D @param {any} q @param {string} text @param {number} now
 * @returns {{ text: string, items: { op: string, value: string, n?: number, at?: number }[], more: number, none: boolean }}
 */
export function suggestOf(W, D, q, text, now) {
  const s = String(text ?? '').trim();
  if (!s) return { text: s, items: [], more: 0, none: false };
  /** @type {{ op: string, value: string, n?: number, at?: number }[]} */
  const items = [{ op: 'search', value: s }];
  const G = D.grains.grains[q.grain];
  const parsed = searchOf(s);
  if (!G.columns.some((/** @type {any} */ c) => c.id === 'capability') || /\s/.test(s) || parsed.ids.length || parsed.digests.length) return { text: s, items, more: 0, none: false };
  const A = answer(W, D, { ...q, search: '', group: null, page: { size: 1, pages: 1 } }, now);
  /** @type {Map<string, number>} */
  const caps = new Map();
  for (const r of A.all) if (r.capability) caps.set(r.capability, (caps.get(r.capability) ?? 0) + 1);
  const low = s.toLowerCase();
  const order = (/** @type {[string, number]} */ a, /** @type {[string, number]} */ b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1);
  const starts = [...caps].filter(([k]) => k.toLowerCase().startsWith(low)).sort(order);
  const within = [...caps].filter(([k]) => !k.toLowerCase().startsWith(low) && k.toLowerCase().includes(low)).sort(order);
  if (!starts.length && !within.length) return { text: s, items, more: 0, none: true };
  const sum = (/** @type {[string, number][]} */ xs) => xs.reduce((n, x) => n + x[1], 0);
  if (starts.length) items.push({ op: 'starts', value: s, n: sum(starts) });
  items.push({ op: 'has', value: s, n: sum(starts) + sum(within) });
  const max = D.look.explorer.suggest.max;
  const each = [...starts, ...within];
  for (const [k, n] of each.slice(0, max)) items.push({ op: 'is', value: k, n, at: k.toLowerCase().indexOf(low) });
  return { text: s, items, more: Math.max(0, each.length - max), none: false };
}
