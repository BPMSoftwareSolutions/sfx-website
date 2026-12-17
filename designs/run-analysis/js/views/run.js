// @ts-check
/**
 * The Run Inspector and flight recorder, for one run, from what the database keeps of it (js/inspect.js): its identity always in view; its
 * milestones, each evidenced on its own; a timeline to scrub, play and step by cursor; and six synchronized views of the same occurrences
 * (Circuit, Waterfall, Calls, Events, Documents, Raw rows). The circuit is the historical declaration drawn by circuit maintenance's own
 * blueprint (js/layout.js, js/draw.js, by reference) and lit by what the trace testifies; the lens beneath the selected part shows its
 * obligation, input, testimony, provider contact, outcome and the chunk it was read from, its digest stored and recomputed. A run still
 * going is followed live: the last cursor read, late arrivals and gaps, the connection apart from the run's own state.
 */
import { esc, icon, btn, word, when, dur, idOf, toneOf, pill, jsonHtml } from '../ui.js';
import { worldOf } from '../app.js';
import { inspectOf, lightsOfExec, axisOf, covered, valueOf } from '../inspect.js';
import { runCalls } from '../../../../src/lib/run-calls.js';
import { layoutCircuit } from '../../../circuit-maintenance/js/layout.js';
import { drawCircuit } from '../../../circuit-maintenance/js/draw.js';
import { iso7, ticksOf, PER_MS } from '../time.js';
import { chunkText } from '../fixture.js';
import { specOfPart, featureFindingsOf } from '../../../circuit-maintenance/js/feature.js';
import { linkedRevealHtmlOf } from '../../../circuit-maintenance/js/sej-strip.js';
import { paintOf } from '../../../coding-agent/js/syntax.js';
import GL from '../../data/glyphs.json' with { type: 'json' };

/** @type {Map<string, any>} */
const CACHE = new Map();
/** The run as the database holds it at an instant, cached by run and instant. @param {any} S @param {any} D @param {string} id @param {number} at */
export function inspected(S, D, id, at) {
  const W = worldOf(S, D);
  const k = `${id}|${at}|${W.runs.length}`;
  if (!CACHE.has(k)) { if (CACHE.size > 40) CACHE.clear(); CACHE.set(k, inspectOf(W, D, runCalls, id, at)); }
  return CACHE.get(k);
}
/** The instant the inspector shows a run at: now, or when it was frozen, or when the connection was lost. @param {any} S @param {any} t */
export const seenAt = (S, t) => (t.follow.freezeAt ?? (t.follow.connected ? S.now : t.follow.lostAt ?? S.now));

/** Where a cursor command lands: a number, the next or previous, the first refusal, the last observation, the next difference. @param {any} S @param {any} D @param {any} t @param {any} c */
export function cursorOf(S, D, t, c) {
  const I = inspected(S, D, t.run, seenAt(S, t));
  if (!I) return null;
  const last = I.last?.cursor ?? 0;
  const cur = t.cursor ?? last;
  if (typeof c === 'number') return Math.max(1, Math.min(last, c));
  if (c === null || c === 'all') return null;
  if (c === 'next') return cur >= last ? null : cur + 1;
  if (c === 'prev') return Math.max(1, cur - 1);
  if (c === 'start') return 1;
  if (c === 'last') return null;
  if (c === 'first-refusal') { const o = I.execs.flatMap((/** @type {any} */ x) => x.ops).filter((/** @type {any} */ o) => o.state === 'refused' || o.state === 'failed').sort((/** @type {any} */ a, /** @type {any} */ b) => a.cursor - b.cursor)[0]; return o?.cursor ?? cur; }
  if (c === 'next-unknown') { const u = I.unread.find((/** @type {number} */ k) => k > cur); return u ?? cur; }
  return cur;
}

/** @param {any} S @param {any} D @param {any} t */
export function runView(S, D, t) {
  const R = D.surface.run;
  const at = seenAt(S, t);
  const I = inspected(S, D, t.run, at);
  if (!I) return { html: `<div class="empty">${icon(GL.search, 'big')}<h2>${esc(word(D, 'run.notFound', { id: t.run }))}</h2><p>${esc(R.notFoundBody)}</p></div>`, rows: null, complete: null };
  const r = I.r;
  // A run admitted that never executed has no execution: its circuit is drawn as declared, unlit, under what the rows say happened instead.
  const ex = I.execs.find((/** @type {any} */ x) => x.key === t.exec) ?? I.execs[0] ?? { key: 'root', i: 0, parent: null, cap: r.cap, ops: [], start: null, end: null, never: true };
  const out = [`<section class="ri" data-run="${esc(r.id)}">`];
  out.push(headOf(S, D, t, I));
  if (I.state === 'active' || t.follow.freezeAt != null || !t.follow.connected || t.follow.resumedFrom != null) out.push(liveOf(S, D, t, I, at));
  out.push(milestonesOf(S, D, t, I));
  out.push(timelineOf(S, D, t, I));
  const views = ['circuit', 'waterfall', 'calls', 'events', 'documents', 'raw'];
  const counts = { circuit: I.execs.length, waterfall: I.execs.length, calls: I.calls.calls.length, events: I.arrived, documents: I.chunks.length, raw: Object.values(I.rows).reduce((/** @type {number} */ s, /** @type {any[]} */ x) => s + x.length, 0) };
  out.push(`<div class="ri-views"><div class="seg" role="tablist" aria-label="${esc(R.viewsAria)}">${views.map((v) => btn(`view:${v}`, { view: v }, `${icon(R.viewGlyphs[v])}<span>${esc(R.views[v])}</span><em>${/** @type {any} */ (counts)[v]}</em>`, `seg-b${t.view === v ? ' on' : ''}`, { role: 'tab', pressed: t.view === v })).join('')}</div>
    <span class="grow"></span><span class="sync">${icon(GL.synced)}${esc(R.synced)}${t.cursor != null ? ` <b>${esc(word(D, 'run.atCursor', { cursor: t.cursor }))}</b>` : ''}${t.part ? ` · <code>${esc(t.part)}</code>` : ''}</span></div>`);
  out.push(`<div class="ri-body v-${t.view}">`);
  if (ex.never) out.push(`<p class="note tone-red" data-t="run:never">${icon(GL.stop)}${esc(word(D, 'run.never', { at: iso7(r.admitted) }))}</p>`);
  if (t.view === 'circuit') out.push(circuitOf(S, D, t, I, ex));
  if (t.view === 'waterfall') out.push(waterfallOf(S, D, t, I, ex));
  if (t.view === 'calls') out.push(callsOf(S, D, t, I));
  if (t.view === 'events') out.push(eventsOf(S, D, t, I));
  if (t.view === 'documents') out.push(documentsOf(S, D, t, I));
  if (t.view === 'raw') out.push(rawOf(S, D, t, I));
  out.push('</div></section>');
  return { html: out.join(''), rows: word(D, 'run.statusRows', { events: I.arrived, chunks: I.chunks.length }), complete: I.evidence.complete ? true : word(D, `run.evidence.${I.evidence.word}`), at };
}

/** The run's identity, always in view, and what can be done from it. @param {any} S @param {any} D @param {any} t @param {any} I */
function headOf(S, D, t, I) {
  const R = D.surface.run, r = I.r;
  const kv = (/** @type {string} */ k, /** @type {string} */ v, /** @type {string} */ cls = '') => `<div class="kv ${cls}"><span>${esc(R.head[k])}</span><b>${v}</b></div>`;
  const decl = I.declaration;
  const attempt = r.attempts.length ? word(D, 'run.attemptOf', { n: t.attempt ?? r.attempts.length, of: r.attempts.length }) : R.noAttempt;
  return `<div class="ri-head">
    <div class="ri-id">${icon(GL.route)}<code class="full" data-copy="${esc(r.id)}" title="${esc(R.copy)}">${esc(r.id)}</code>${btn('copy:run', { copy: r.id }, icon(GL.copy), 'tb icon-only sm', { title: R.copy })}
      ${pill(D.surface.words[I.state] ?? I.state, toneOf(I.state), R.head.state)}${r.outcome && (I.state === 'completed' || I.state === 'failed') ? pill(r.outcome.variant || R.unmatched, toneOf(r.outcome.classification === 'success' ? 'ok' : r.outcome.classification === 'refused' ? 'refused' : r.outcome.classification === 'failure' ? 'failed' : 'unmatched'), R.head.outcome) : ''}${pill(D.surface.words[I.evidence.word] ?? I.evidence.word, toneOf(I.evidence.word), R.head.evidence)}${r.story === 'arrival' || r.story === 'live' ? pill(R.live, 'blue') : ''}${r.standIn ? pill(R.standIn, 'amber', r.standIn) : ''}${r.story === 'agent' ? pill(R.captured, 'violet', R.capturedTitle) : ''}</div>
    <div class="ri-kvs">
      ${kv('capability', `${esc(r.cap)} <em>v${esc(r.version ?? '?')}</em>`)}
      ${kv('declaration', decl.definition ? `<code title="${esc(decl.definition)}">${esc(String(decl.definition).slice(0, 18))}</code> ${decl.held ? pill(R.held, 'green') : pill(R.notHeld, 'amber')}` : pill(R.notHeld, 'amber'))}
      ${kv('attempt', esc(attempt))}
      ${kv('environment', `${esc(D.fixture.environment)} · <code>${esc(r.writer)}</code>`)}
      ${kv('principal', esc(D.fixture.principals.find((/** @type {any} */ p) => p.id === r.principal)?.name ?? r.principal))}
      ${kv('started', when(D, S, I.state !== 'never' && r.started <= seenAt(S, t) ? r.started : null))}
      ${kv('ended', when(D, S, r.ended != null && r.ended <= seenAt(S, t) ? r.ended : null))}
      ${kv('elapsed', I.elapsed != null ? `<span class="num">${esc(dur(I.elapsed))}</span>` : `<span class="muted">${esc(I.state === 'never' ? D.surface.words.never : R.running)}</span>`)}
    </div>
    <div class="ri-acts">
      ${btn('claim', { open: { kind: 'claim', run: r.id } }, `${icon(GL.checkClaim)}<span>${esc(R.checkClaim)}</span>`, 'tb')}
      ${btn('compare-one', { open: { kind: 'compare', runs: [r.id] } }, `${icon(GL.compare)}<span>${esc(R.compare)}</span>`, 'tb')}
      ${btn('analyze-cap', { open: { kind: 'analyze', q: { grain: 'runs', scope: 'all', search: '', time: null, where: [{ field: 'capability', op: 'is', value: r.cap }], sort: [], page: { size: D.look.explorer.page, pages: 1 }, membership: 'live', frozenAt: null, group: null }, focus: r.id } }, `${icon(GL.analyze)}<span>${esc(R.analyze)}</span>`, 'tb')}
      ${btn('fork', { open: { kind: 'newrun', source: r.id, cap: r.cap, input: r.input ?? {} } }, `${icon(GL.newRun)}<span>${esc(R.newRun)}</span>`, 'tb')}
      ${btn('as-sql', { asSql: true }, `${icon(GL.asSql)}<span>${esc(R.asSql)}</span>`, 'tb')}
      <a class="tb" data-t="maintenance" href="../circuit-maintenance/prototype.html?open=${encodeURIComponent(r.cap)}" target="_blank" rel="noopener">${icon(GL.maintenance)}<span>${esc(R.maintenance)}</span></a>
    </div>
  </div>`;
}

/** Following a run still going: the connection, the last cursor read, late arrivals, and a point in time to freeze at. @param {any} S @param {any} D @param {any} t @param {any} I @param {number} at */
function liveOf(S, D, t, I, at) {
  const R = D.surface.run.follow, f = t.follow;
  // What has been read is what a persisted chunk holds; what happened after the last of it is in flight, not a gap.
  const readMax = I.events.reduce((/** @type {number} */ m, /** @type {any} */ e) => Math.max(m, e.cursor ?? 0), 0);
  const lastRead = readMax ? { cursor: readMax, t: I.r.skeleton[readMax - 1].t } : null;
  const holes = I.unread.filter((/** @type {number} */ c) => c < readMax).length, inFlight = I.unread.length - holes;
  const late = I.chunks.filter((/** @type {any} */ c) => c.received - I.r.skeleton[c.last - 1].t > 2000 * PER_MS).length;
  const resumed = f.resumedFrom != null ? `<span class="lv-i">${icon(GL.resume)}${esc(word(D, 'run.follow.resumed', { from: f.resumedFrom, got: (lastRead?.cursor ?? 0) - f.resumedFrom, dupes: f.dupes ?? 0 }))}</span>` : '';
  const conn = f.connected ? pill(R.connected, 'green') : pill(R.lost, 'red');
  return `<div class="ri-live${f.connected ? '' : ' lost'}" data-t="live">
    <span class="lv-h">${icon(f.connected ? GL.frozen : GL.state)}<b>${esc(f.freezeAt != null ? R.frozen : I.state === 'active' ? R.following : R.ended)}</b></span>
    <span class="lv-i"><span>${esc(R.connection)}</span>${conn}</span>
    <span class="lv-i"><span>${esc(R.lastRead)}</span><b>${esc(word(D, 'run.atCursor', { cursor: lastRead?.cursor ?? 0 }))}</b>${when(D, S, lastRead?.t ?? null, { short: true })}</span>
    <span class="lv-i"><span>${esc(R.chunks)}</span><b>${I.chunks.length}</b></span>
    <span class="lv-i"><span>${esc(R.late)}</span><b>${late}</b></span>
    <span class="lv-i" title="${esc(R.inFlightTitle)}"><span>${esc(R.inFlight)}</span><b>${inFlight}</b></span>
    <span class="lv-i"><span>${esc(R.gaps)}</span><b>${holes}</b></span>
    ${resumed}
    <span class="grow"></span>
    ${f.freezeAt != null ? `<span class="lv-i">${esc(R.frozenAt)} ${when(D, S, f.freezeAt, { short: true })}</span>${btn('live:unfreeze', { follow: { freeze: false } }, `${icon(GL.unfreeze)}<span>${esc(R.unfreeze)}</span>`, 'tb sm')}` : btn('live:freeze', { follow: { freeze: true } }, `${icon(GL.freeze)}<span>${esc(R.freeze)}</span>`, 'tb sm', { off: I.state !== 'active' })}
    ${f.connected ? btn('live:drop', { follow: { connected: false, lostAt: S.now, lostCursor: lastRead?.cursor ?? 0, resend: resendOf(I, lastRead?.cursor ?? 0) } }, `${icon(GL.drop)}<span>${esc(R.drop)}</span>`, 'tb sm', { title: R.dropTitle }) : btn('live:reconnect', { follow: { connected: true, resumedFrom: f.lostCursor ?? 0, dupes: f.resend ?? 0, lostAt: null } }, `${icon(GL.reconnect)}<span>${esc(R.reconnect)}</span>`, 'tb sm primary')}
  </div>`;
}

/**
 * What the stream sends again on reconnecting: the last chunk read, whose acknowledgement went with the connection. The inspector keeps every
 * cursor it has read, so each resent record is dropped and counted, never shown twice. @param {any} I @param {number} cursor
 */
function resendOf(I, cursor) {
  const c = I.chunks.filter((/** @type {any} */ x) => x.decoded && x.first <= cursor).pop();
  return c ? Math.min(cursor, c.first + c.count - 1) - c.first + 1 : 0;
}

/** The milestones, each with the row that evidences it, or none. @param {any} S @param {any} D @param {any} t @param {any} I */
function milestonesOf(S, D, t, I) {
  const R = D.surface.run;
  let prev = null;
  const items = I.milestones.map((/** @type {any} */ m) => {
    const on = S.sel?.kind === 'milestone' && S.sel.run === I.id && S.sel.id === m.id;
    const delta = m.at != null && prev != null ? `+${dur(m.at - prev)}` : '';
    if (m.at != null) prev = m.at;
    return `<li class="ms${m.at == null ? ' none' : ''}${on ? ' on' : ''}">${btn(`milestone:${m.id}`, { select: { kind: 'milestone', run: I.id, id: m.id } }, `<span class="ms-n">${esc(R.milestones[m.id])}</span><span class="ms-t">${m.at == null ? esc(R.notEvidenced) : when(D, S, m.at, { short: true })}</span><span class="ms-d">${esc(delta)}</span><span class="ms-s">${m.source ? `${icon(GL.rows)}<code>${esc(m.source.table)}.${esc(m.source.column)}</code>${m.source.proposed ? `<i class="tag tone-violet">${esc(m.source.proposed)}</i>` : ''}` : `${icon(GL.noRow)}${esc(R.noRow)}`}</span>`, 'ms-b', { title: R.milestoneTitles[m.id] })}</li>`;
  });
  return `<ol class="milestones" aria-label="${esc(R.milestonesAria)}">${items.join(`<li class="ms-arrow" aria-hidden="true">${icon(GL.onward)}</li>`)}</ol>`;
}

/** The flight recorder's timeline: every event a tick by kind, unreadable cursors marked, the cursor, and the transport. @param {any} S @param {any} D @param {any} t @param {any} I */
function timelineOf(S, D, t, I) {
  const R = D.surface.run;
  const n = I.r.skeleton.length;
  const arrived = I.arrived;
  const W = 1000, H = D.look.timeline.height;
  const x = (/** @type {number} */ k) => ((k - 0.5) / Math.max(1, n)) * W;
  const unread = new Set(I.unread);
  const ticks = I.r.skeleton.slice(0, arrived).map((/** @type {any} */ e, /** @type {number} */ i) => {
    const k = i + 1;
    const cls = unread.has(k) ? 'unread' : e.kind === 'nested-capability-invocation.v1' ? 'call' : e.kind === 'execution-outcome-returned.v1' ? 'ret' : e.kind.startsWith('run.') ? 'run' : 'obs';
    return `<rect class="tk ${cls}" x="${(x(k) - 0.6).toFixed(1)}" y="${cls === 'call' || cls === 'run' ? 4 : 10}" width="1.6" height="${cls === 'call' || cls === 'run' ? H - 8 : H - 20}"/>`;
  }).join('');
  const pending = arrived < n ? `<rect class="pend" x="${x(arrived + 0.5).toFixed(1)}" y="2" width="${(W - x(arrived + 0.5)).toFixed(1)}" height="${H - 4}" rx="3"/>` : '';
  const holes = I.chunks.filter((/** @type {any} */ c) => c.state !== 'verified').map((/** @type {any} */ c) => `<rect class="hole s-${c.state}" x="${x(c.first - 0.5 + 0.5).toFixed(1)}" y="1" width="${(x(c.last + 0.5) - x(c.first - 0.5)).toFixed(1)}" height="${H - 2}"/>`).join('');
  const cur = t.cursor ?? (I.last?.cursor ?? 0);
  const marks = Array.from({ length: Math.min(n, D.look.timeline.marks) }, (_, i) => Math.max(1, Math.round(((i + 0.5) / Math.min(n, D.look.timeline.marks)) * n))).map((k) => `<text x="${x(k).toFixed(1)}" y="${H + 11}" text-anchor="middle">${k}</text>`).join('');
  const steps = Array.from({ length: arrived }, (_, i) => i + 1);
  const hits = steps.map((k) => `<rect class="hit" data-t="cursor:${k}" data-cmd="${esc(JSON.stringify({ cursor: k }))}" x="${(x(k) - W / n / 2).toFixed(1)}" y="0" width="${(W / n).toFixed(2)}" height="${H}"><title>${esc(word(D, 'run.tickTitle', { cursor: k, kind: I.r.skeleton[k - 1].kind, at: iso7(I.r.skeleton[k - 1].t) }))}</title></rect>`).join('');
  const ev = I.r.skeleton[cur - 1];
  return `<div class="ri-tl">
    <div class="tl-t" role="toolbar" aria-label="${esc(R.transport)}">
      ${btn('tl:start', { cursor: 'start' }, icon(GL.restart), 'tb icon-only sm', { title: R.toStart })}
      ${btn('tl:prev', { cursor: 'prev' }, icon(GL.stepBack), 'tb icon-only sm', { title: R.prev, key: '←' })}
      ${btn('tl:play', { play: !t.playing }, icon(t.playing ? GL.pause : GL.play), `tb icon-only sm${t.playing ? ' on' : ''}`, { title: t.playing ? R.pause : R.play, key: 'Space' })}
      ${btn('tl:next', { cursor: 'next' }, icon(GL.stepFwd), 'tb icon-only sm', { title: R.next, key: '→' })}
      ${btn('tl:last', { cursor: 'last' }, icon(GL.redo), 'tb icon-only sm', { title: R.toLast })}
      ${btn('tl:refusal', { cursor: 'first-refusal' }, `${icon(GL.firstRefusal)}<span>${esc(R.firstRefusal)}</span>`, 'tb sm')}
      ${btn('tl:unknown', { cursor: 'next-unknown' }, `${icon(GL.nextGap)}<span>${esc(R.nextGap)}</span>`, 'tb sm', { off: !I.unread.length })}
    </div>
    <svg class="tl" viewBox="0 0 ${W} ${H + 14}" preserveAspectRatio="none" role="img" aria-label="${esc(R.timelineAria)}">${holes}${pending}${ticks}<line class="cur" x1="${x(cur).toFixed(1)}" x2="${x(cur).toFixed(1)}" y1="0" y2="${H}"/>${hits}<g class="mk">${marks}</g></svg>
    <div class="tl-now"><b>${esc(t.cursor == null ? R.allOf : word(D, 'run.cursorOf', { cursor: cur, of: arrived }))}</b>${ev ? `<code>${esc(ev.kind)}</code>${when(D, S, ev.t)}` : ''}${n > arrived ? `<span class="muted">${esc(word(D, 'run.notYet', { n: n - arrived }))}</span>` : ''}</div>
  </div>`;
}

/* ------------------------------------------------------------------ circuit */
/** The executions as a tree to choose from, the circuit drawn and lit, unmatched evidence beside it, and the lens beneath. @param {any} S @param {any} D @param {any} t @param {any} I @param {any} ex */
function circuitOf(S, D, t, I, ex) {
  const R = D.surface.run;
  const c = D.circuits[ex.cap];
  const path = [];
  for (let x = ex; x; x = x.parent == null ? null : I.execs.find((/** @type {any} */ y) => y.i === x.parent)) path.unshift(x);
  const kids = I.execs.filter((/** @type {any} */ x) => x.parent === ex.i);
  const crumbs = path.map((x, i) => btn(`exec:${x.key}`, { exec: x.key }, `${icon(i === 0 ? GL.route : GL.nest)}<span>${esc(x.cap)}</span>${x.key !== 'root' ? `<em>#${esc(x.key)}</em>` : ''}`, `crumb${x === ex ? ' here' : ''}`)).join(`<span class="sep">${icon(GL.onward)}</span>`);
  const kidChips = kids.map((/** @type {any} */ x) => btn(`exec:${x.key}`, { exec: x.key }, `${icon(GL.nest)}<span>${esc(x.cap)}</span><em>#${esc(x.key)}</em>${pill(x.outcome?.variant ?? (x.end == null ? D.surface.words.active : '?'), toneOf(x.outcome ? (x.outcome.disposition === 'completed' ? 'ok' : 'failed') : 'active'))}`, 'xchip')).join('');
  const out = [`<div class="cx-nav"><nav class="crumbs" aria-label="${esc(R.execPath)}">${crumbs}</nav>${kids.length ? `<div class="cx-kids"><span class="muted">${esc(word(D, 'run.calledN', { n: kids.length }))}</span>${kidChips}</div>` : ''}</div>`];
  const upTo = t.cursor;
  if (!c) {
    out.push(`<div class="cx-missing">${icon(GL.noDeclaration, 'big')}<div><h3>${esc(R.noDeclaration)}</h3><p>${esc(R.noDeclarationBody)}</p></div></div>${observedTree(S, D, t, I, ex)}`);
    return out.join('');
  }
  const CM = { ...D.cm, kinds: D.cm.kinds, look: D.cm.look, surface: D.cm.surface };
  // Every circuit stands the runtime kernel that runs each provider over it (circuit maintenance's kernelOfProvider), lit as the run reached it.
  const lay = layoutCircuit(c, [], D.cm.look.layout, { edit: false, kernels: D.cm.kernels });
  const lights = lightsOfExec(I, ex, c, upTo, D.cm.kernels);
  const sel = t.part && lay.parts.some((/** @type {any} */ p) => p.t === t.part) ? t.part : null;
  const related = sel ? new Set([sel, ...lay.wires.filter((/** @type {any} */ w) => w.from === sel || w.to === sel).flatMap((/** @type {any} */ w) => [w.from, w.to])]) : new Set();
  const svg = drawCircuit(lay, { D: CM, c, cap: ex.cap, sel, related, lights, lit: true });
  const legend = ['ok', 'fail', 'unknown', 'via', 'current', 'skip'].map((k) => `<span class="lg lt-${k}"><i></i>${esc(R.legend[k])}</span>`).join('');
  const declared = c.operations?.length ?? 0;
  const observed = ex.ops.filter((/** @type {any} */ o) => o.state !== 'pending' && o.state !== 'skipped').length;
  // Evidence the drawing has no part for: testimonies of cells the declaration doesn't name.
  const named = new Set((c.operations ?? []).map((/** @type {any} */ o) => o.name));
  const unmatched = ex.ops.filter((/** @type {any} */ o) => !named.has(o.name));
  out.push(`<div class="cx">
    <div class="cx-canvas" data-t="canvas" tabindex="0" aria-label="${esc(word(D, 'run.circuitAria', { cap: ex.cap }))}">${svg}
      <div class="cam">${btn('cam:fit', { cam: 'fit' }, icon(GL.fit), 'tb icon-only sm', { title: R.fit })}${btn('cam:zoom-in', { cam: 'zoom-in' }, icon(GL.zoomIn), 'tb icon-only sm', { title: R.zoomIn })}${btn('cam:zoom-out', { cam: 'zoom-out' }, icon(GL.zoomOut), 'tb icon-only sm', { title: R.zoomOut })}${btn('cam:expand', { max: 'main' }, icon(GL.expand), 'tb icon-only sm', { title: R.expand })}</div>
    </div>
    <aside class="cx-side">
      <div class="cx-legend">${legend}</div>
      <dl class="cx-count"><dt>${esc(R.declared)}</dt><dd>${declared}</dd><dt>${esc(R.observed)}</dt><dd>${observed}</dd><dt>${esc(R.unknown)}</dt><dd>${ex.ops.filter((/** @type {any} */ o) => o.state === 'unknown').length}</dd><dt>${esc(R.exclusive)}</dt><dd>${esc(dur(ex.exclusive))}</dd><dt>${esc(R.unaccounted)}</dt><dd>${esc(dur(ex.unaccounted))}</dd></dl>
      ${ex.overlap ? `<p class="note tone-blue">${icon(GL.overlap)}${esc(R.overlapNote)}</p>` : ''}
      <h5>${esc(R.unmatchedH)}</h5>${unmatched.length ? unmatched.map((/** @type {any} */ o) => `<p class="note tone-amber">${icon(GL.uncertain)}<code>${esc(o.name)}</code></p>`).join('') : `<p class="muted">${esc(R.noUnmatched)}</p>`}
      ${findingsOf(D, ex.cap, c)}
    </aside>
  </div>`);
  out.push(lensOf(S, D, t, I, ex, c, sel));
  return out.join('');
}

/** The observed tree, for a run whose historical declaration isn't held: executions and their operations as the trace testifies. @param {any} S @param {any} D @param {any} t @param {any} I @param {any} ex */
function observedTree(S, D, t, I, ex) {
  return `<ul class="otree">${ex.ops.map((/** @type {any} */ o) => `<li>${btn(`part:operation:${o.name}`, { sel: `operation:${o.name}` }, `${pill(D.surface.words[o.state] ?? o.state, toneOf(o.state))}<code>${esc(o.name)}</code><span class="num">${esc(dur(o.end != null && o.start != null ? o.end - o.start : null))}</span>`, `ot-b${t.part === `operation:${o.name}` ? ' on' : ''}`)}</li>`).join('')}</ul>`;
}

/** The lens beneath the selected part: what it was obliged to do, what it was given, what it testified, whom it called, what came back, and where each fact was read from. @param {any} S @param {any} D @param {any} t @param {any} I @param {any} ex @param {any} c @param {string | null} sel */
function lensOf(S, D, t, I, ex, c, sel) {
  const R = D.surface.run.lens;
  if (!sel) return `<div class="lens empty-lens">${icon(GL.pick)}<span>${esc(R.pick)}</span></div>`;
  const tabs = ['tree', 'text', 'bytes', 'diff'].map((k) => btn(`lens:${k}`, { lens: k }, esc(R.modes[k]), `seg-b${t.lens === k ? ' on' : ''}`, { pressed: t.lens === k })).join('');
  const rows = [];
  const fmt = (/** @type {any} */ v) => lensValue(t.lens, v, D);
  const [kind, name] = sel.split(/:(.*)/s);
  // Each reveal of its SEJ stands beside the piece of the capability's feature spec it comes from (js/feature.js specOfPart), linked.
  const part = kind === 'given' ? 'field:' : kind === 'unmatched' ? 'then' : ['slot', 'provider', 'model'].includes(kind) ? `operation:${(c.operations ?? []).find((/** @type {any} */ d) => d.slot === name || d.provider === name)?.name ?? name}` : sel;
  const linked = (/** @type {string} */ html) => linkedRevealHtmlOf(specOfPart(D.features?.[ex.cap], part), html, { D: D.cm, W: D.cm.feature, paint: (l, x) => paintOf(D, l, x), icon });
  if (kind === 'operation') {
    const o = ex.ops.find((/** @type {any} */ x) => x.name === name);
    const d = (c.operations ?? []).find((/** @type {any} */ x) => x.name === name);
    rows.push(section(R.obligation, fmt({ operation: name, kind: d?.kind ?? o?.kind, slot: d?.slot ?? null, provider: d?.provider ?? null, calls: d?.calls ?? null }), 'gold'));
    rows.push(linked(sejSection(D, t, R, sel, d ? [{ d, answered: o?.event?.payload }] : [])));
    if (o) {
      rows.push(section(R.observedH, `<div class="lv-row">${pill(D.surface.words[o.state] ?? o.state, toneOf(o.state))}<span>${esc(R.started)}</span>${when(D, S, o.start)}<span>${esc(R.endedW)}</span>${when(D, S, o.end)}<span class="num">${esc(dur(o.end != null && o.start != null ? o.end - o.start : null))}</span></div>`, 'blue'));
      if (o.event) rows.push(section(word(D, 'run.lens.testimony', { cursor: o.event.cursor }), fmt(o.event.payload), 'cyan', btn('lens:event', { select: { kind: 'event', run: I.id, cursor: o.event.cursor } }, `${icon(GL.toInspector)}<span>${esc(R.toInspector)}</span>`, 'link')));
      else if (o.state === 'unknown') rows.push(section(R.unknownH, `<p class="note tone-amber">${icon(GL.gap)}${esc(word(D, 'run.lens.unknownBody', { cursor: o.cursor ?? '?' }))}</p>`, 'amber'));
      if (o.contact) rows.push(section(R.contact, fmt(o.contact), 'violet'));
      if (o.refusal) rows.push(section(R.refusal, fmt(o.refusal), 'red'));
      const calls = I.execs.filter((/** @type {any} */ x) => x.parent === ex.i && x.viaOp === name);
      if (calls.length) rows.push(section(R.called, calls.map((/** @type {any} */ x) => btn(`lens:exec:${x.key}`, { exec: x.key }, `${icon(GL.nest)}<span>${esc(x.cap)}</span><em>#${esc(x.key)}</em>${pill(x.outcome?.variant ?? '…', toneOf(x.outcome?.disposition === 'completed' ? 'ok' : x.outcome ? 'failed' : 'active'))}`, 'xchip')).join(''), 'violet'));
      const chunk = I.chunks.find((/** @type {any} */ k) => o.cursor != null && o.cursor >= k.first && o.cursor <= k.last);
      if (chunk) rows.push(section(R.source, chunkLine(D, I, chunk), chunk.state === 'verified' ? 'green' : 'red'));
    }
  } else if (kind === 'given' || kind === 'field') {
    rows.push(linked(sejSection(D, t, R, sel, [], 'boundary')));
    const input = I.r.input ?? {};
    rows.push(section(R.declaredInput, fmt(kind === 'field' ? (c.given?.fields ?? []).find((/** @type {any} */ f) => f.name === name) : c.given ?? {}), 'gold'));
    rows.push(section(R.actualInput, fmt(kind === 'field' ? { [name]: input[name] ?? null } : input), 'gold'));
    const q = I.rows['evidence.run_request']?.[0];
    if (q) rows.push(section(R.requestRow, `<div class="lv-row">${icon(GL.rows)}<code>evidence.run_request</code><i class="tag tone-violet">N-01</i><code>${esc(q.request_id)}</code><code title="${esc(q.request_digest)}">${esc(String(q.request_digest).slice(0, 18))}</code></div>`, 'violet'));
  } else if (kind === 'then' || kind === 'variant' || kind === 'unmatched') {
    rows.push(linked(sejSection(D, t, R, sel, [], 'outcome')));
    const comp = I.rows['evidence.run_completion']?.[0];
    rows.push(section(R.selectedOutcome, fmt(ex.outcome ?? { variant: null, note: R.noOutcomeYet }), ex.outcome?.disposition === 'completed' ? 'green' : 'red'));
    if (ex.key === 'root' && comp?.output_json) rows.push(section(R.outputH, fmt(JSON.parse(comp.output_json)), 'green'));
    if (ex.key === 'root' && comp) rows.push(section(R.trace, traceOf(D, I, comp), 'cyan'));
  } else if (kind === 'event') {
    rows.push(section(R.eventH, fmt({ started: iso7(ex.start ?? 0), ended: ex.end != null ? iso7(ex.end) : null, attempt: I.r.attempts.length, worker: I.r.attempts[I.r.attempts.length - 1]?.worker, queue: dur(I.queue) }), 'blue'));
  } else {
    const ops = ex.ops.filter((/** @type {any} */ o) => o.slot === name || o.provider === name);
    rows.push(linked(sejSection(D, t, R, sel, (c.operations ?? []).filter((/** @type {any} */ d) => d.slot === name || d.provider === name).map((/** @type {any} */ d) => ({ d, answered: ex.ops.find((/** @type {any} */ o) => o.name === d.name)?.event?.payload })), 'boundary')));
    rows.push(section(R.providerH, fmt({ part: sel, operations: ops.map((/** @type {any} */ o) => ({ name: o.name, state: o.state, contact: o.contact })) }), 'violet'));
  }
  return `<div class="lens" data-t="lens"><div class="lens-h">${icon(GL.inspect)}<b>${esc(sel)}</b><span class="grow"></span><div class="seg sm">${tabs}</div>${btn('lens:close', { sel }, icon(GL.close), 'tb icon-only sm', { title: R.close })}</div><div class="lens-b">${rows.join('')}</div></div>`;
}
/**
 * What the clicked part holds: the expression it exists because of, in colour, with what it answered on this run; or, where the declaration
 * keeps none, that it holds none and what it is instead. A binding the declaration keeps only the start of is shown as far as it goes.
 * @param {any} D @param {any} t @param {any} R @param {string} part @param {{ d: any, answered?: any }[]} steps the declared steps the part is, @param {string} [why] what a part with no step is
 */
export function sejSection(D, t, R, part, steps, why = 'boundary') {
  const body = steps.map(({ d, answered }) => {
    let x = null, text = null, named = null;
    if (d.kind === 'transformation') {
      try { const b = JSON.parse(d.binding); if (b.expression) x = b.expression; else if (b.transformationId) named = b.transformationId; } catch { if (/^\s*\{\s*"expression"/.test(d.binding)) text = d.binding; }
    }
    const head = steps.length > 1 ? `<p class="muted"><code>${esc(d.name)}</code></p>` : '';
    if (x != null) return `${head}${lensValue(t.lens, x, D)}${answered === undefined ? '' : `<p class="muted">${esc(R.sejAnswered)}</p>${lensValue(t.lens, answered, D)}`}`;
    if (text != null) return `${head}<pre class="jv mono">${jsonHtml(D, text)}</pre><p class="muted">${esc(word(D, 'run.lens.sejPartial', { n: text.length - 1 }))}</p>${answered === undefined ? '' : `<p class="muted">${esc(R.sejAnswered)}</p>${lensValue(t.lens, answered, D)}`}`;
    return `${head}<p class="muted">${esc(word(D, 'run.lens.sejNone', { part }))} ${esc(named ? word(D, 'run.lens.sejBy.named', { id: named }) : R.sejBy[d.kind] ?? R.sejBy.other)}</p>`;
  }).join('') || `<p class="muted">${esc(word(D, 'run.lens.sejNone', { part }))} ${esc(R.sejBy[why])}</p>`;
  return section(word(D, 'run.lens.sejH', { part }), body, 'gold');
}
/** @param {string} h @param {string} body @param {string} tone @param {string} [extra] */
const section = (h, body, tone, extra = '') => `<section class="ls tone-${tone}"><h5><i></i>${esc(h)}${extra}</h5>${body}</section>`;
/** A value as the lens shows it: tree (JSON), text, bytes or diff. @param {string} mode @param {any} v @param {any} D */
function lensValue(mode, v, D) {
  const text = JSON.stringify(v, null, 2);
  if (mode === 'text') return `<pre class="jv mono">${jsonHtml(D, JSON.stringify(v))}</pre>`;
  if (mode === 'bytes') { const b = new TextEncoder().encode(JSON.stringify(v)); return `<pre class="jv mono bytes">${esc(Array.from(b.slice(0, 512), (x, i) => `${x.toString(16).padStart(2, '0')}${(i + 1) % 16 ? ' ' : '\n'}`).join(''))}${b.length > 512 ? `\n… ${b.length - 512} ${D.surface.run.lens.moreBytes}` : ''}</pre>`; }
  if (mode === 'diff') return `<pre class="jv mono">${esc(D.surface.run.lens.diffHint)}</pre>`;
  return `<pre class="jv mono">${jsonHtml(D, text)}</pre>`;
}
/** A chunk's provenance: table and key, cursors, received, stored and recomputed digests, verification. @param {any} D @param {any} I @param {any} k */
export function chunkLine(D, I, k) {
  const R = D.surface.run.lens;
  return `<div class="chunk-line"><span>${icon(GL.rows)}<code>evidence.run_trace_chunk</code> <code>(${esc(I.id.slice(0, 8))}, ${k.first})</code></span><span>${esc(word(D, 'run.lens.cursors', { first: k.first, last: k.last }))}</span>
    <span>${esc(R.stored)} <code title="${esc(k.stored ?? '')}">${esc(k.stored ? k.stored.slice(0, 16) : '—')}</code></span><span>${esc(R.recomputed)} <code title="${esc(k.recomputed ?? '')}">${esc(k.recomputed ? k.recomputed.slice(0, 16) : '—')}</code></span>
    ${pill(D.surface.words[k.state] ?? k.state, toneOf(k.state), R.method)}</div>`;
}
/** Where the output's values came from: each pointer, the operation that kept it, and the input it came from. @param {any} D @param {any} I @param {any} comp */
function traceOf(D, I, comp) {
  const out = JSON.parse(comp.output_json ?? 'null') ?? {};
  const root = I.execs[0];
  const lastOp = [...root.ops].reverse().find((/** @type {any} */ o) => o.state === 'ok');
  return `<ul class="trace">${Object.entries(out).map(([k, v]) => `<li><code>/${esc(k)}</code> = <code>${esc(JSON.stringify(v))}</code> ${icon(GL.onward)} ${I.r.input && k in I.r.input ? `<span>${esc(D.surface.run.lens.fromInput)}</span> <code>given.${esc(k)}</code>` : lastOp ? `<span>${esc(D.surface.run.lens.keptBy)}</span> <code>${esc(lastOp.name)}</code>` : ''}</li>`).join('')}</ul>`;
}

/* ------------------------------------------------------------------ waterfall */
/** Every execution and operation on one axis: queue, execution, provider and persistence time, exclusive time over the union of children. @param {any} S @param {any} D @param {any} t @param {any} I @param {any} ex */
function waterfallOf(S, D, t, I, ex) {
  const R = D.surface.run.wf;
  const ax = axisOf(I);
  const sel = t.part?.startsWith('operation:') ? ex.ops.find((/** @type {any} */ o) => `operation:${o.name}` === t.part) : null;
  const [a, b] = t.zoom === 'exec' && ex.start != null ? [ex.start, ex.end ?? seenAt(S, t)] : t.zoom === 'call' && sel?.start != null ? [sel.start, sel.end ?? seenAt(S, t)] : [ax.a, Math.max(ax.b, seenAt(S, t) > ax.b && I.state === 'active' ? seenAt(S, t) : ax.b)];
  const span = Math.max(1, b - a);
  const pct = (/** @type {number} */ x) => Math.max(0, Math.min(100, ((x - a) / span) * 100));
  const bar = (/** @type {number | null} */ s, /** @type {number | null} */ e, /** @type {string} */ cls, /** @type {string} */ title) => (s == null ? '' : `<i class="wb ${cls}" style="left:${pct(s).toFixed(3)}%;width:${Math.max(0.15, pct(e ?? seenAt(S, t)) - pct(s)).toFixed(3)}%" title="${esc(title)}"></i>`);
  const rows = [];
  const r = I.r;
  rows.push(`<div class="wr run"><div class="wl">${icon(GL.run)}<b>${esc(R.run)}</b></div><div class="wt">${bar(r.request?.requested ?? null, r.admitted, 'q', R.request)}${bar(r.admitted, r.started, 'q', `${R.queue} ${dur(I.queue)}`)}${bar(r.started, r.ended != null && r.ended <= seenAt(S, t) ? r.ended : null, 'x', R.execution)}${I.persist != null ? bar(r.ended, r.completed, 'p', `${R.persist} ${dur(I.persist)}`) : ''}</div><div class="wn"><span>${esc(dur(I.elapsed))}</span></div></div>`);
  for (const x of I.execs) {
    const on = x.key === ex.key;
    rows.push(`<div class="wr ex${on ? ' on' : ''}" style="--d:${x.depth}">${btn(`wf:exec:${x.key}`, { exec: x.key }, `${icon(x.depth ? GL.nest : GL.route)}<span>${esc(x.cap)}</span>${x.key !== 'root' ? `<em>#${esc(x.key)}</em>` : ''}`, 'wl')}<div class="wt">${bar(x.start, x.end, `x${x.outcome && x.outcome.disposition !== 'completed' ? ' bad' : ''}`, `${x.cap} ${dur(x.total)}`)}</div><div class="wn"><span title="${esc(R.exclusiveTitle)}">${esc(dur(x.exclusive))}</span>${x.overlap ? icon(GL.parallel) : ''}</div></div>`);
    if (!on && t.zoom !== 'exec') continue;
    for (const o of x.ops) {
      if (o.state === 'pending' || o.state === 'skipped') continue;
      const k = `operation:${o.name}`;
      const isOn = on && t.part === k;
      const prov = o.contact ? bar(ticksOf(o.contact.requestedAt ?? iso7(o.start)), ticksOf(o.contact.respondedAt ?? iso7(o.end ?? o.start)), 'v', R.provider) : '';
      rows.push(`<div class="wr op${isOn ? ' on' : ''}" style="--d:${x.depth + 1}">${btn(`wf:op:${x.key}:${o.name}`, { exec: x.key, part: k }, `${icon(o.state === 'unknown' ? GL.gap : GL.stepFwd)}<span>${esc(o.name)}</span>`, 'wl')}<div class="wt">${o.start != null ? bar(o.start, o.end, `o s-${o.state}`, `${o.name} ${dur(o.end != null ? o.end - o.start : null)}`) : `<i class="wb unk" style="left:0;width:100%" title="${esc(R.unknownTitle)}"></i>`}${prov}</div><div class="wn">${esc(o.end != null && o.start != null ? dur(o.end - o.start) : o.state === 'unknown' ? R.unknown : '')}</div></div>`);
    }
    if (on && x.unaccounted) rows.push(`<div class="wr ua" style="--d:${x.depth + 1}"><div class="wl">${icon(GL.unaccounted)}<span>${esc(R.unaccounted)}</span></div><div class="wt"></div><div class="wn">${esc(dur(x.unaccounted))}</div></div>`);
  }
  const ticks = Array.from({ length: D.look.waterfall.ticks + 1 }, (_, i) => `<span class="tax-e" style="left:${(i / D.look.waterfall.ticks) * 100}%">+${esc(dur((span * i) / D.look.waterfall.ticks))}</span>`).join('');
  const zooms = ['session', 'run', 'exec', 'call'].map((z) => btn(`zoom:${z}`, { zoom: z }, esc(R.zoom[z]), `seg-b${t.zoom === z ? ' on' : ''}`, { off: z === 'call' && !sel, pressed: t.zoom === z })).join('');
  if (t.zoom === 'session') return `<div class="wf-bar"><div class="seg sm">${zooms}</div></div>${sessionWaterfall(S, D, t, I)}`;
  return `<div class="wf-bar"><div class="seg sm">${zooms}</div><span class="muted">${esc(word(D, 'run.wf.clock', { precision: '100 ns', clock: D.surface.run.wf.clockSource }))}</span><span class="grow"></span><span class="lg wf-q"><i></i>${esc(R.queue)}</span><span class="lg wf-x"><i></i>${esc(R.execution)}</span><span class="lg wf-v"><i></i>${esc(R.provider)}</span><span class="lg wf-p"><i></i>${esc(R.persist)}</span><span class="lg wf-u"><i></i>${esc(R.unknown)}</span></div><div class="wf"><div class="wf-axis"><span class="wf-lab"></span><div class="tax">${ticks}</div></div>${rows.join('')}</div>`;
}
/** The session the run was admitted in, every run in it on one axis. @param {any} S @param {any} D @param {any} t @param {any} I */
function sessionWaterfall(S, D, t, I) {
  const W = worldOf(S, D);
  const at = seenAt(S, t);
  const runs = W.runs.filter((/** @type {any} */ x) => x.session === I.r.session && x.admitted <= at);
  const a = Math.min(...runs.map((/** @type {any} */ x) => x.admitted)), b = Math.max(...runs.map((/** @type {any} */ x) => Math.min(at, x.completed ?? x.ended ?? at)));
  const span = Math.max(1, b - a);
  const pct = (/** @type {number} */ x) => ((x - a) / span) * 100;
  return `<div class="wf"><div class="wf-axis"><span class="wf-lab"></span></div>${runs.map((/** @type {any} */ x) => `<div class="wr ex${x.id === I.id ? ' on' : ''}">${btn(`wf:run:${x.id}`, { open: { kind: 'run', run: x.id } }, `${icon(GL.route)}<code>${esc(x.id.slice(0, 8))}</code><span>${esc(x.cap)}</span>`, 'wl')}<div class="wt"><i class="wb x" style="left:${pct(x.admitted).toFixed(3)}%;width:${Math.max(0.2, pct(Math.min(at, x.completed ?? x.ended ?? at)) - pct(x.admitted)).toFixed(3)}%"></i></div><div class="wn">${esc(dur(x.ended != null && x.ended <= at ? x.ended - x.admitted : null))}</div></div>`).join('')}</div>`;
}

/* ------------------------------------------------------------------ calls, events, documents, raw */
/** The calls the app's own reader reconstructs (src/lib/run-calls.js): each with its invoking cell, parent and disposition. @param {any} S @param {any} D @param {any} t @param {any} I */
function callsOf(S, D, t, I) {
  const R = D.surface.run.calls;
  const rows = I.calls.calls.map((/** @type {any} */ c) => `<tr class="${t.exec === String(c.cursor) ? 'on' : ''}"><td class="c-number"><span class="num">${c.cursor}</span></td><td style="padding-left:${8 + c.depth * 16}px">${btn(`call:${c.cursor}`, { exec: String(c.cursor) }, `${icon(GL.nest)}<span>${esc(c.capabilityId)}</span>`, 'link')}</td><td><code>${esc(c.operationId ?? '—')}</code></td><td>${c.parent == null ? `<span class="muted">${esc(R.root)}</span>` : `<code>#${c.parent}</code>`}</td><td>${c.returned ? pill(c.returned.outcomeVariant ?? c.returned.disposition, toneOf(c.returned.disposition === 'completed' ? 'ok' : 'failed')) : pill(R.noReturn, 'amber')}</td><td>${when(D, S, ticksOf(c.at.replace('Z', '0000Z')), { short: true })}</td></tr>`).join('');
  return `<p class="muted note-h">${icon(GL.relations)}${esc(R.about)}</p><div class="grid-wrap"><table class="grid"><thead><tr><th>${esc(R.cursor)}</th><th>${esc(R.capability)}</th><th>${esc(R.invokingCell)}</th><th>${esc(R.parent)}</th><th>${esc(R.returned)}</th><th>${esc(R.at)}</th></tr></thead><tbody>${rows || `<tr><td colspan="6" class="none">${esc(R.none)}</td></tr>`}</tbody></table></div>`;
}
/** Every event the trace has, in cursor order, same-time events kept apart; an unreadable cursor its own row. @param {any} S @param {any} D @param {any} t @param {any} I */
function eventsOf(S, D, t, I) {
  const R = D.surface.run.events;
  const unread = new Set(I.unread);
  const byCursor = new Map(I.events.map((/** @type {any} */ e) => [e.cursor, e]));
  const rows = I.r.skeleton.slice(0, I.arrived).map((/** @type {any} */ s, /** @type {number} */ i) => {
    const k = i + 1;
    const e = byCursor.get(k);
    const same = i > 0 && I.r.skeleton[i - 1].t === s.t;
    const x = s.ex >= 0 ? I.r.execs[s.ex] : null;
    const op = x && s.op >= 0 ? x.ops[s.op].name : null;
    const on = t.cursor === k;
    if (unread.has(k)) return `<tr class="unread${on ? ' on' : ''}"><td class="c-number"><span class="num">${k}</span></td><td colspan="4">${icon(GL.gap)}<span>${esc(word(D, 'run.events.unread', { chunk: I.chunks.find((/** @type {any} */ c) => k >= c.first && k <= c.last)?.state ?? 'missing' }))}</span></td><td>${btn(`ev:${k}`, { cursor: k }, icon(GL.pin), 'cf show', { title: R.moveCursor })}</td></tr>`;
    return `<tr class="${on ? 'on' : ''}${same ? ' same' : ''}"><td class="c-number"><span class="num">${k}</span></td><td>${btn(`ev:${k}`, { cursor: k, ...(op ? { exec: execKeyOf(I, s.ex), part: `operation:${op}` } : {}), select: { kind: 'event', run: I.id, cursor: k } }, `${when(D, S, s.t, { short: true })}${same ? `<i class="same-t" title="${esc(R.sameTime)}">=</i>` : ''}`, 'cell-b')}</td><td><code class="ev">${esc(s.kind)}</code></td><td>${x ? esc(x.cap) : ''}</td><td>${op ? `<code>${esc(op)}</code>` : ''}</td><td>${e?.payload?.status ? pill(e.payload.status, toneOf(e.payload.status === 'completed' ? 'ok' : e.payload.status)) : ''}</td></tr>`;
  }).join('');
  return `<div class="grid-wrap"><table class="grid"><thead><tr><th>${esc(R.cursor)}</th><th>${esc(R.at)}</th><th>${esc(R.kind)}</th><th>${esc(R.capability)}</th><th>${esc(R.operation)}</th><th>${esc(R.status)}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
/** The key of the execution at an index. @param {any} I @param {number} xi */
const execKeyOf = (I, xi) => I.execs.find((/** @type {any} */ x) => x.i === xi)?.key ?? 'root';
/** The documents the run keeps: its request, each chunk verified, its completion. @param {any} S @param {any} D @param {any} t @param {any} I */
function documentsOf(S, D, t, I) {
  const R = D.surface.run.docs;
  const q = I.rows['evidence.run_request']?.[0];
  const comp = I.rows['evidence.run_completion']?.[0];
  const out = [];
  out.push(`<h4>${icon(GL.request)}${esc(R.request)} <i class="tag tone-violet">N-01</i></h4>${q ? `<div class="doc">${btn('doc:request', { select: { kind: 'row', table: 'evidence.run_request', run: I.id, key: q.request_id } }, `<code>${esc(q.request_id)}</code><span>${esc(q.response)}</span><code title="${esc(q.request_digest)}">${esc(String(q.request_digest).slice(0, 18))}</code>`, 'doc-b')}</div>` : `<p class="muted">${esc(R.noRequest)}</p>`}`);
  out.push(`<h4>${icon(GL.rows)}${esc(word(D, 'run.docs.chunks', { n: I.chunks.length }))}</h4><div class="grid-wrap"><table class="grid"><thead><tr><th>${esc(R.cursors)}</th><th>${esc(R.records)}</th><th>${esc(R.received)}</th><th>${esc(R.stored)}</th><th>${esc(R.recomputed)}</th><th>${esc(R.verification)}</th></tr></thead><tbody>${I.chunks.map((/** @type {any} */ k) => `<tr class="${S.sel?.kind === 'chunk' && S.sel.first === k.first && S.sel.run === I.id ? 'on' : ''}"><td>${btn(`chunk:${k.first}`, { select: { kind: 'chunk', run: I.id, first: k.first } }, `<code>${k.first}–${k.last}</code>`, 'link')}</td><td class="c-number"><span class="num">${k.count}</span></td><td>${when(D, S, k.received, { short: true })}</td><td><code title="${esc(k.stored ?? '')}">${esc(k.stored ? k.stored.slice(0, 12) : '—')}</code></td><td><code title="${esc(k.recomputed ?? '')}">${esc(k.recomputed ? k.recomputed.slice(0, 12) : '—')}</code></td><td>${pill(D.surface.words[k.state] ?? k.state, toneOf(k.state))}</td></tr>`).join('')}</tbody></table></div>`);
  out.push(`<h4>${icon(GL.completion)}${esc(R.completion)}</h4>${comp ? `<pre class="jv mono">${jsonHtml(D, JSON.stringify(JSON.parse(comp.run_json), null, 2))}</pre>` : `<p class="muted">${esc(R.noCompletion)}</p>`}`);
  return out.join('');
}
/** Every row the database keeps about the run, by table, as the table holds it. @param {any} S @param {any} D @param {any} t @param {any} I */
function rawOf(S, D, t, I) {
  const R = D.surface.run.raw;
  const proposed = new Set(D.proposed.objects.map((/** @type {any} */ o) => `${o.schema}.${o.name}`));
  return Object.entries(I.rows).map(([table, rows]) => {
    const cols = Object.keys(/** @type {any[]} */ (rows)[0]);
    const need = proposed.has(table) ? D.proposed.objects.find((/** @type {any} */ o) => `${o.schema}.${o.name}` === table).need : null;
    return `<h4>${icon(GL.rows)}<code>${esc(table)}</code> <em>${/** @type {any[]} */ (rows).length}</em>${need ? ` <i class="tag tone-violet">${esc(word(D, 'run.raw.proposed', { need }))}</i>` : ''}${btn(`raw:sql:${table}`, { open: { kind: 'sql', text: `SELECT *\nFROM ${table}\nWHERE ${table === 'evidence.lease_observation' ? `run_id = '${I.id}' OR holder_run_id = '${I.id}'` : `run_id = '${I.id}'`};` } }, `${icon(GL.asSql)}<span>${esc(R.asSql)}</span>`, 'link')}</h4><div class="grid-wrap"><table class="grid raw"><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${/** @type {any[]} */ (rows).slice(0, 200).map((x, i) => `<tr>${cols.map((c, j) => { const v = x[c]; const lazy = typeof v === 'function'; const shown = lazy ? (c === 'content' ? word(D, 'run.raw.bytes', { n: new TextEncoder().encode(valueOf(v).text ?? '').length }) : String(valueOf(v))) : v == null ? 'NULL' : String(v); return `<td>${j === 0 ? btn(`raw:${table}:${i}`, { select: { kind: 'row', table, run: I.id, index: i } }, `<code>${esc(shown.length > 40 ? `${shown.slice(0, 40)}…` : shown)}</code>`, 'link') : `<code class="${v == null ? 'muted' : ''}" title="${esc(shown)}">${esc(shown.length > 40 ? `${shown.slice(0, 40)}…` : shown)}</code>`}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
  }).join('');
}
export { chunkText, covered };

/** A capability's SEJ as its kept circuit has it: its inputs, a call for each operation to its provider (or the one a binding names), its outcomes as the estate picks them. @param {any} c @param {Record<string, string>} [bindings] */
export const sourceOfCircuit = (c, bindings = {}) => ({ id: c.id, given: (c.given?.fields ?? []).map((/** @type {any} */ f) => ({ name: f.name })), steps: (c.operations ?? []).filter((/** @type {any} */ o) => o.provider).map((/** @type {any} */ o) => ({ name: o.name, provider: bindings[o.name] ?? o.provider })), outcomes: (c.then?.variants ?? []).map((/** @type {any} */ v) => ({ id: v.id, when: null })) });

/** Where the capability's feature spec and its SEJ disagree (js/feature.js featureFindingsOf), each at its level, or nothing when it has no spec. @param {any} D @param {string} cap @param {any} c */
export function findingsOf(D, cap, c) {
  const spec = D.features?.[cap];
  if (!spec) return '';
  const F = featureFindingsOf(spec, sourceOfCircuit(c), { specs: D.features }), fill = (/** @type {string} */ t, /** @type {any} */ v) => t.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
  return `<h5 data-t="spec-findings">${esc(D.surface.run.specFindings)}</h5>${F.map((f) => `<p class="note tone-${D.cm.sej.feature.rules[f.rule]?.level === 'block' ? 'red' : 'amber'}" data-rule="${esc(f.rule)}">${icon(GL.rules)}${esc(fill(D.cm.feature.rules[f.rule], f.vars))}</p>`).join('') || `<p class="muted">${esc(D.surface.run.specHolds)}</p>`}`;
}
