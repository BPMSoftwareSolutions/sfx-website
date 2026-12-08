// @ts-check
/**
 * Checking a claim: the statement split into propositions (data/claims.json split, causal), each about one run (named in it, or chosen by the
 * engineer), each tested along its independent lines of inquiry against the rows the database keeps, every line naming what it read, what
 * covered the interval and the predicate it ran. Supported needs a record that matches; contradicted a record that proves otherwise, or an
 * absence inside demonstrated coverage; unresolved an interval no source covers; conflicting two sources that disagree, both shown with their
 * clocks. A causal link stands only on its premises and a record joining them. Pure.
 *
 *   findingsOf(W, D, t, now)    the claim, its propositions, their lines and findings, the last proven transition and the next expected
 *   acrossOf(W, D, now, by)     claims grouped, each group's findings counted, unreviewed kept
 */
import { ticksOf, iso7, PER_S, PER_MS } from './time.js';
import { eventsOf } from './fixture.js';

/** The rows a table keeps at an instant, by its time column. @param {any} W @param {string} table @param {string} col @param {number} now */
const at = (W, table, col, now) => (W.tables[table] ?? []).filter((/** @type {any} */ x) => x[col] == null || ticksOf(x[col]) <= now);

/** A run by an id or its prefix. @param {any} W @param {string} s */
export const runByPrefix = (W, s) => W.byId.get(s) ?? W.runs.find((/** @type {any} */ r) => r.id.startsWith(s.toLowerCase())) ?? null;

/**
 * The claim the tab checks: a recorded one (analysis.claim), or the text the engineer pasted.
 * @param {any} W @param {any} D @param {any} t @param {any} S
 */
export function claimOf(W, D, t, S) {
  if (t.claim) {
    const c = (W.tables['analysis.claim'] ?? []).find((/** @type {any} */ x) => x.claim_id === t.claim);
    if (c) return { id: c.claim_id, text: c.text, speaker: c.speaker, harness: c.harness, version: c.harness_version, session: c.session_key, round: c.round, at: ticksOf(c.said_at), saidBy: c.said_by_run_id, refs: JSON.parse(c.references_json), recorded: true };
  }
  const text = t.recorded?.text ?? '';
  return { id: null, text, speaker: 'engineer', harness: null, version: null, session: null, round: null, at: t.recorded?.at ?? null, saidBy: null, refs: [...text.matchAll(/\b[0-9a-f]{8}(?:-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?\b/gi)].map((m) => m[0].toLowerCase()), recorded: !!t.recorded };
}

/** Split a statement into propositions, each with its type and the words it came from; a causal link between them its own. @param {any} D @param {string} text */
export function splitOf(D, text) {
  const C = D.claims;
  const parts = text.split(new RegExp(C.causal, 'i'));
  /** @type {any[]} */
  const props = [];
  parts.forEach((p, i) => {
    const s = p.trim().replace(/[.;]+$/, '');
    if (!s) return;
    const hit = C.split.find((/** @type {any} */ x) => new RegExp(x.match, 'i').test(s));
    props.push({ text: s, type: hit?.type ?? 'blocked', part: i });
  });
  if (parts.length > 1 && props.length > 1) props.push({ text: `${props[props.length - 2]?.text ?? ''} ⇐ ${props[props.length - 1]?.text ?? ''}`, type: 'causal', premises: [props.length - 2, props.length - 1] });
  return props;
}

/**
 * Everything the claim view shows. @param {any} W @param {any} D @param {any} t the claim tab @param {number} now @param {any} [S]
 */
export function findingsOf(W, D, t, now, S) {
  const claim = claimOf(W, D, t, S);
  const props = [...splitOf(D, claim.text), ...(t.extra ?? [])];
  const first = claim.refs.map((/** @type {string} */ id) => runByPrefix(W, id)).find(Boolean) ?? (t.run ? W.byId.get(t.run) : null);
  const out = props.map((p, i) => {
    if (p.type === 'causal') return { ...p, i, subject: null, lines: [], auto: null };
    const subj = (t.subjects?.[i] ? W.byId.get(t.subjects[i]) : null) ?? (p.subject ? W.byId.get(p.subject) : null) ?? first;
    if (!subj) return { ...p, i, subject: null, lines: [], auto: { finding: 'unresolved', why: D.surface.claim.noSubject } };
    const lines = D.claims.types[p.type].lines.map((/** @type {string} */ id) => lineOf(W, D, id, subj, now));
    return { ...p, i, subject: subj.id, lines, auto: combine(D, lines), transition: transitionOf(W, D, subj, now) };
  });
  // A causal link: contradicted if a premise is, supported only by a record joining them, otherwise unresolved.
  for (const p of out) if (p.type === 'causal') {
    const [a, b] = p.premises.map((/** @type {number} */ k) => out[k]);
    const join = a?.subject && b?.subject ? joinOf(W, b.subject, a.subject, now) : null;
    const f = !a?.auto || !b?.auto ? 'unresolved' : a.auto.finding === 'contradicted' || b.auto.finding === 'contradicted' ? 'contradicted' : join ? 'supported' : 'unresolved';
    p.lines = [{ id: 'mechanism', finding: f, rows: join ? [join] : [], sources: [], coverage: null, why: f === 'contradicted' ? D.surface.claim.causalContradicted : join ? D.surface.claim.causalJoined : D.surface.claim.causalOrder, predicate: D.claims.lines.mechanism.predicate }];
    p.auto = { finding: f, why: p.lines[0].why };
  }
  return { claim, props: out, related: first ? relatedOf(W, first, now) : [] };
}

/** One proposition's finding from its lines: the first in precedence any line reached. @param {any} D @param {any[]} lines */
function combine(D, lines) {
  for (const f of D.claims.precedence) { const l = lines.find((x) => x.finding === f); if (l) return { finding: f, why: l.why, line: l.id }; }
  return { finding: 'unresolved', why: '' };
}

/** The interval a run's line looks at: from its request to its completion (or now). @param {any} r @param {number} now */
const windowOf = (r, now) => [r.request?.requested ?? r.admitted, Math.min(now, r.completed ?? r.ended ?? now)];

/**
 * One line of inquiry for one run: what it read, what covered the interval, what it found and why, and the predicate it ran.
 * @param {any} W @param {any} D @param {string} id @param {any} r @param {number} now
 */
export function lineOf(W, D, id, r, now) {
  const L = D.claims.lines[id];
  const C = D.surface.claim.why;
  const [from, to] = windowOf(r, now);
  const base = { id, word: L.word, glyph: L.glyph, mechanism: L.mechanism, predicate: L.predicate, params: { '@run': r.id, '@capability': r.cap, '@from': iso7(from), '@to': iso7(to), '@lease': `lease:${r.cap}/${r.input?.ticker ?? ''}` }, sources: L.sources.map((/** @type {string} */ s) => ({ table: s, proposed: D.proposed.objects.some((/** @type {any} */ o) => `${o.schema}.${o.name}` === s) })) };
  const ops = r.execs.flatMap((/** @type {any} */ x, /** @type {number} */ xi) => x.ops.map((/** @type {any} */ o) => ({ ...o, xi, cap: x.cap })));
  const events = eventsOf(D, r).filter((/** @type {any} */ e, /** @type {number} */ i) => r.skeleton[i].t <= now);
  const readable = new Set(r.chunks.filter((/** @type {any} */ c) => !c.missing && !c.broken && c.received <= now).flatMap((/** @type {any} */ c) => Array.from({ length: c.count }, (_, k) => c.first + k)));
  if (id === 'lease') {
    const key = base.params['@lease'];
    const rows = at(W, 'evidence.lease_observation', 'observed_at', now).filter((/** @type {any} */ x) => x.lease_key === key && ticksOf(x.observed_at) >= from - 60 * PER_S && ticksOf(x.observed_at) < to + 60 * PER_S);
    const mine = rows.filter((/** @type {any} */ x) => x.run_id === r.id);
    const denied = mine.find((/** @type {any} */ x) => x.event === 'denied');
    if (denied) return { ...base, finding: 'supported', rows, cite: [denied], why: C.leaseDenied.replace('{holder}', String(denied.holder_run_id).slice(0, 8)).replace('{attempt}', denied.attempt).replace('{at}', denied.observed_at) };
    const acquired = mine.find((/** @type {any} */ x) => x.event === 'acquired');
    const others = rows.filter((/** @type {any} */ x) => x.run_id !== r.id && x.event === 'denied');
    if (acquired) {
      // The lease service's clock against the trace's: when the lease says it was taken, and when the operation that needed it started.
      const op = ops.find((/** @type {any} */ o) => o.xi === 0 && o.name !== 'prepare' && o.start != null);
      const skew = op ? ticksOf(acquired.observed_at) - op.start : 0;
      if (Math.abs(skew) > 1000 * PER_MS) return { ...base, finding: 'conflicting', rows, cite: [acquired], against: { source: 'evidence.run_trace_chunk', clock: 'kernel', at: iso7(op.start), what: op.name }, why: C.leaseClocks.replace('{lease}', acquired.observed_at).replace('{trace}', iso7(op.start)).replace('{ms}', String(Math.round(Math.abs(skew) / PER_MS))) };
      return { ...base, finding: 'contradicted', rows, cite: [acquired], others, why: others.length ? C.leaseOther.replace('{other}', String(others[0].run_id).slice(0, 8)).replace('{at}', others[0].observed_at) : C.leaseHeld.replace('{at}', acquired.observed_at) };
    }
    return { ...base, finding: rows.length ? 'contradicted' : 'unresolved', rows, cite: [], why: rows.length ? C.leaseNone : C.leaseNoRows };
  }
  if (id === 'admission') {
    const rows = at(W, 'evidence.run_request', 'requested_at', now).filter((/** @type {any} */ x) => x.run_id === r.id);
    const refused = rows.find((/** @type {any} */ x) => x.response === 'REFUSED');
    if (refused) return { ...base, finding: 'supported', rows, cite: [refused], why: C.refused.replace('{code}', refused.refusal_code) };
    return { ...base, finding: rows.length || r.admitted <= now ? 'contradicted' : 'unresolved', rows, cite: rows, why: C.admitted.replace('{at}', iso7(r.admitted)) };
  }
  if (id === 'sql' || id === 'deadlock') {
    const caps = at(W, 'diagnostics.capture_interval', 'from_at', now).filter((/** @type {any} */ x) => ticksOf(x.from_at) < to && ticksOf(x.to_at) > from);
    const waits = at(W, 'diagnostics.wait_capture', 'captured_at', now).filter((/** @type {any} */ x) => x.run_id === r.id && ticksOf(x.captured_at) >= from && ticksOf(x.captured_at) < to);
    const lock = waits.find((/** @type {any} */ x) => /^LCK_M_/.test(x.wait_type ?? '') && x.blocking_session_id != null);
    const coverage = coverageOf(caps, from, to);
    if (id === 'deadlock') {
      const victim = r.attempts.find((/** @type {any} */ a) => a.failure === 'DEADLOCK_VICTIM');
      if (victim) return { ...base, finding: 'supported', rows: [victim], coverage, why: C.deadlock };
    } else if (lock) return { ...base, finding: 'supported', rows: [lock, ...waits.filter((/** @type {any} */ x) => x !== lock)], coverage, cite: [lock], blocking: lock, why: C.sqlWait.replace('{spid}', lock.session_id).replace('{holder}', lock.blocking_session_id).replace('{wait}', lock.wait_type).replace('{ms}', lock.wait_ms) };
    if (coverage.complete) return { ...base, finding: 'contradicted', rows: waits, coverage, why: C.sqlAbsent };
    return { ...base, finding: 'unresolved', rows: waits, coverage, unavailable: coverage.gaps, why: C.sqlUncovered.replace('{gaps}', coverage.gaps.map((/** @type {any} */ g) => `${g.from}–${g.to}${g.note ? ` (${g.note})` : ''}`).join('; ')) };
  }
  if (id === 'timeout') {
    const a = r.attempts.find((/** @type {any} */ x) => /TIMEOUT/.test(x.failure ?? ''));
    return a ? { ...base, finding: 'supported', rows: [a], why: C.timeout } : { ...base, finding: r.completed != null && r.completed <= now ? 'contradicted' : 'unresolved', rows: r.attempts, why: C.noTimeout };
  }
  if (id === 'provider-refusal') {
    const refused = ops.find((/** @type {any} */ o) => o.result === 'refused');
    if (refused) return { ...base, finding: 'supported', rows: [refused.refusal], why: C.providerRefused.replace('{op}', refused.name).replace('{code}', refused.refusal?.code ?? '') };
    return { ...base, finding: readable.size ? 'contradicted' : 'unresolved', rows: [], why: readable.size ? C.noProviderRefusal : C.noTrace };
  }
  if (id === 'submission') {
    const rows = at(W, 'evidence.run_request', 'requested_at', now).filter((/** @type {any} */ x) => x.run_id === r.id);
    return { ...base, finding: rows.length || r.admitted <= now ? 'contradicted' : 'supported', rows, why: C.submitted.replace('{at}', iso7(r.request?.requested ?? r.admitted)) };
  }
  if (id === 'provider') {
    const contacted = events.filter((/** @type {any} */ e) => e.payload?.providerEvidence && readable.has(e.cursor));
    if (contacted.length) return { ...base, finding: 'contradicted', rows: contacted.map((/** @type {any} */ e) => ({ cursor: e.cursor, cell: e.payload.cellId, provider: e.payload.providerBinding, contact: e.payload.providerEvidence })), cite: contacted.slice(0, 1), why: C.reached.replace('{n}', contacted.length).replace('{cursor}', contacted[0].cursor) };
    const unread = r.skeleton.filter((/** @type {any} */ e, /** @type {number} */ i) => e.t <= now && !readable.has(i + 1)).length;
    return { ...base, finding: unread ? 'unresolved' : 'supported', rows: [], why: unread ? C.reachUnread.replace('{n}', unread) : C.notReached };
  }
  if (id === 'outcome') {
    const done = r.completed != null && r.completed <= now;
    return { ...base, finding: !done ? 'unresolved' : r.state === 'completed' ? 'supported' : 'contradicted', rows: done ? [{ variant: r.outcome?.variant, completed_at: iso7(r.completed) }] : [], why: done ? C.outcome.replace('{variant}', r.outcome?.variant ?? '') : C.noOutcome };
  }
  return { ...base, finding: 'unresolved', rows: [], why: '' };
}

/** How much of an interval complete capture covers, and the gaps. @param {any[]} caps @param {number} from @param {number} to */
export function coverageOf(caps, from, to) {
  const done = caps.filter((x) => x.complete).map((x) => [Math.max(from, ticksOf(x.from_at)), Math.min(to, ticksOf(x.to_at))]).sort((a, b) => a[0] - b[0]);
  /** @type {any[]} */
  const gaps = [];
  let cur = from;
  for (const [a, b] of done) { if (a > cur) gaps.push({ from: iso7(cur), to: iso7(a), note: caps.find((x) => !x.complete && ticksOf(x.from_at) < a && ticksOf(x.to_at) > cur)?.note ?? null }); cur = Math.max(cur, b); }
  if (cur < to) gaps.push({ from: iso7(cur), to: iso7(to), note: caps.find((x) => !x.complete && ticksOf(x.to_at) > cur)?.note ?? null });
  return { complete: gaps.length === 0, gaps, intervals: caps };
}

/** A record joining a cause to an effect: a refusal or denial in the effect's run naming the cause's run as holder. @param {any} W @param {string} cause @param {string} effect @param {number} now */
function joinOf(W, cause, effect, now) {
  return at(W, 'evidence.lease_observation', 'observed_at', now).find((/** @type {any} */ x) => x.run_id === effect && x.holder_run_id === cause && x.event === 'denied') ?? null;
}

/** Runs near a run that a statement might mean: the same capability and input, within ten minutes either side. @param {any} W @param {any} r @param {number} now */
function relatedOf(W, r, now) {
  const span = 10 * 60 * PER_S;
  return W.runs.filter((/** @type {any} */ x) => x.cap === r.cap && x.admitted <= now && JSON.stringify(x.input ?? {}) === JSON.stringify(r.input ?? {}) && Math.abs(x.admitted - r.admitted) < span).map((/** @type {any} */ x) => x.id);
}

/** The last transition the trace proves before the run's longest silence, and the observation it expected next. @param {any} W @param {any} D @param {any} r @param {number} now */
function transitionOf(W, D, r, now) {
  const sk = r.skeleton.filter((/** @type {any} */ e) => e.t <= now);
  let best = -1, gap = 0;
  for (let i = 1; i < sk.length; i += 1) if (sk[i].t - sk[i - 1].t > gap) { gap = sk[i].t - sk[i - 1].t; best = i; }
  if (best < 0) return null;
  const a = sk[best - 1], b = sk[best];
  const nm = (/** @type {any} */ e) => (e.ex >= 0 && e.op >= 0 ? r.execs[e.ex].ops[e.op].name : null);
  return { last: { cursor: best, kind: a.kind, op: nm(a), at: iso7(a.t) }, next: { cursor: best + 1, kind: b.kind, op: nm(b), at: iso7(b.t) }, silence: gap };
}

/**
 * Claims across sessions and harnesses, grouped, each group's latest findings counted separately, unreviewed kept.
 * @param {any} W @param {any} D @param {number} now @param {string} by
 */
export function acrossOf(W, D, now, by) {
  const claims = at(W, 'analysis.claim', 'said_at', now);
  const findings = at(W, 'analysis.claim_finding', 'found_at', now);
  const latest = new Map();
  for (const f of findings) latest.set(f.claim_id, f.finding);
  const keyOf = (/** @type {any} */ c) => (by === 'speaker' ? c.speaker : by === 'harness' ? c.harness : by === 'version' ? c.harness_version : by === 'type' ? c.claim_type : W.byId.get(JSON.parse(c.references_json)[0])?.cap ?? '∅');
  /** @type {Map<string, any>} */
  const g = new Map();
  for (const c of claims) {
    const k = keyOf(c);
    if (!g.has(k)) g.set(k, { key: k, total: 0, supported: 0, contradicted: 0, unresolved: 0, conflicting: 0, unreviewed: 0, ids: [] });
    const x = g.get(k);
    x.total += 1;
    x[latest.get(c.claim_id) ?? 'unreviewed'] += 1;
    x.ids.push(c.claim_id);
  }
  return [...g.values()].sort((a, b) => b.total - a.total);
}
