// @ts-check
/**
 * The evidence inspector on the right: whatever is selected, at full fidelity, with the row it comes from. A result cell or grid row, a part
 * of the circuit, an event, a trace chunk, a milestone, a database object, an engine session, an agent round, a snapshot; with nothing
 * selected, the active document's own summary. Every value is copyable whole; every id opens what it names.
 */
import { esc, icon, btn, word, when, pill, idOf, toneOf, jsonHtml, dur } from '../ui.js';
import { activeOf, worldOf } from '../app.js';
import { inspected, seenAt, chunkLine } from './run.js';
import { valueOf } from '../inspect.js';
import { objectsOf } from './object.js';
import { roundsOf } from './session.js';
import { stateOf } from '../runs.js';
import { stepOf } from './compare.js';
import GL from '../../data/glyphs.json' with { type: 'json' };

/** @param {any} S @param {any} D */
export function inspectorOf(S, D) {
  const N = D.surface.inspector;
  const t = activeOf(S);
  const s = S.sel;
  const body = (s && bodyOf(S, D, t, s)) || summaryOf(S, D, t);
  return `<header class="insp-h">${icon(GL.inspect)}<b>${esc(N.title)}</b>${s ? btn('insp:clear', { select: null }, icon(GL.close), 'tb icon-only sm', { title: N.clear }) : ''}${btn('insp:hide', { layout: { right: 'toggle' } }, icon(GL.panelRight), 'tb icon-only sm', { title: N.hide })}</header><div class="insp-b">${body}</div>`;
}

/** A labelled value, copyable. @param {any} D @param {string} k @param {string} html @param {string} [copy] */
const kv = (D, k, html, copy) => `<dt>${esc(k)}</dt><dd>${html}${copy != null ? btn(`copy:${k}`, { copy }, icon(GL.copy), 'cp', { title: D.surface.inspector.copy }) : ''}</dd>`;

/** What the selection is, drawn. @param {any} S @param {any} D @param {any} t @param {any} s */
function bodyOf(S, D, t, s) {
  const N = D.surface.inspector;
  const W = worldOf(S, D);
  switch (s.kind) {
    case 'row': {
      if (s.table) {
        const rows = W.tables[s.table] ?? [];
        const row = s.key != null ? rows.find((/** @type {any} */ x) => Object.values(x).includes(s.key)) : rows.filter((/** @type {any} */ x) => x.run_id === s.run)[s.index ?? 0];
        if (!row) return null;
        return `<h4>${icon(GL.rows)}<code>${esc(s.table)}</code></h4><dl class="kv col">${Object.entries(row).map(([k, v]) => { const x = valueOf(v); const text = x == null ? null : typeof x === 'string' ? x : JSON.stringify(x); return kv(D, k, text == null ? `<span class="muted">NULL</span>` : `<code class="wrap">${esc(text.length > 600 ? `${text.slice(0, 600)}…` : text)}</code>`, text ?? ''); }).join('')}</dl>`;
      }
      const r = W.byId.get(s.key);
      if (r) return runCard(S, D, r);
      return `<h4>${icon(GL.grains)}${esc(D.grains.grains[s.grain]?.one ?? '')}</h4><dl class="kv col">${kv(D, N.key, `<code class="wrap">${esc(s.key)}</code>`, s.key)}</dl>`;
    }
    case 'part': {
      // A part is selected on a run's circuit: another kind of tab (a session) has no run to read it from.
      if (t && !t.follow) return null;
      const I = inspected(S, D, s.run, seenAt(S, t ?? { follow: { connected: true } }));
      const ex = I?.execs.find((/** @type {any} */ x) => x.key === s.exec) ?? I?.execs[0];
      if (!ex) return null;
      const [kind, name] = String(s.part).split(':');
      const op = kind === 'operation' ? ex.ops.find((/** @type {any} */ o) => o.name === name) : null;
      return `<h4>${icon(N.partGlyphs[kind] ?? GL.parts)}${esc(N.parts[kind] ?? kind)} <code>${esc(name ?? '')}</code></h4><dl class="kv col">${kv(D, N.capability, `<code>${esc(ex.cap)}</code>`, ex.cap)}${kv(D, N.execution, `<code>${esc(ex.key)}</code>`)}
        ${op ? `${kv(D, N.state, pill(D.surface.words[op.state] ?? op.state, toneOf(op.state)))}${kv(D, N.started, when(D, S, op.start))}${kv(D, N.ended, when(D, S, op.end))}${kv(D, N.took, esc(dur(op.start != null && op.end != null ? op.end - op.start : null)))}${op.provider ? kv(D, N.provider, `<code class="tone-violet">${esc(op.provider)}</code>`) : ''}${op.cursor ? kv(D, N.cursor, btn(`insp:cursor:${op.cursor}`, { cursor: op.cursor }, `<code>${op.cursor}</code>`, 'link')) : ''}${op.refusal ? kv(D, N.refusal, `<code>${esc(JSON.stringify(op.refusal))}</code>`) : ''}` : ''}</dl>
        ${op?.event ? `<h5>${esc(N.event)}</h5><pre class="jv mono">${jsonHtml(D, op.event.payload)}</pre>` : op && op.state === 'unknown' ? `<p class="note tone-amber">${icon(GL.unknownOp)}${esc(N.unknownOp)}</p>` : ''}`;
    }
    case 'event': {
      const I = inspected(S, D, s.run, S.now);
      const e = I?.events.find((/** @type {any} */ x) => x.cursor === s.cursor);
      if (!e) return `<p class="note tone-amber">${icon(GL.gap)}${esc(word(D, 'inspector.unread', { cursor: s.cursor }))}</p>`;
      return `<h4>${icon(GL.signal)}${esc(e.kind)}</h4><dl class="kv col">${kv(D, N.cursor, `<code>${e.cursor}</code>`)}${kv(D, N.run, idOf(D, s.run))}${kv(D, N.at, when(D, S, e.t ?? null))}</dl><pre class="jv mono">${jsonHtml(D, e.payload ?? e)}</pre>`;
    }
    case 'chunk': {
      const I = inspected(S, D, s.run, S.now);
      const k = I?.chunks.find((/** @type {any} */ c) => c.first === s.first);
      if (!k) return null;
      return `<h4>${icon(GL.rows)}${esc(word(D, 'inspector.chunk', { first: k.first, last: k.last }))} ${pill(D.surface.words[k.state] ?? k.state, toneOf(k.state))}</h4><dl class="kv col">${kv(D, N.received, when(D, S, k.received))}${kv(D, N.records, `<span class="num">${k.count}</span>`)}${k.bytes != null ? kv(D, N.bytes, `<span class="num">${k.bytes}</span>`) : ''}${kv(D, N.stored, `<code class="wrap">${esc(k.stored ?? '—')}</code>`, k.stored ?? '')}${kv(D, N.recomputed, `<code class="wrap">${esc(k.recomputed ?? '—')}</code>`, k.recomputed ?? '')}</dl><p class="muted">${esc(chunkLine(D, I, k))}</p>`;
    }
    case 'milestone': {
      const I = inspected(S, D, s.run, S.now);
      const m = I?.milestones.find((/** @type {any} */ x) => x.id === s.id);
      if (!m) return null;
      return `<h4>${icon(GL.milestones)}${esc(D.surface.run.milestones[m.id])}</h4><p>${esc(D.surface.run.milestoneTitles[m.id])}</p><dl class="kv col">${kv(D, N.at, when(D, S, m.at))}${m.source ? `${kv(D, N.table, `<code>${esc(m.source.table)}</code>`)}${kv(D, N.column, `<code>${esc(m.source.column)}</code>`)}${kv(D, N.key, `<code class="wrap">${esc(m.source.key)}</code>`, m.source.key)}${m.source.proposed ? kv(D, N.need, pill(m.source.proposed, 'violet')) : ''}` : kv(D, N.source, `<span class="muted">${esc(D.surface.run.noRow)}</span>`)}</dl>`;
    }
    case 'cell': {
      const x = S.tabs.find((/** @type {any} */ y) => y.id === s.tab);
      const res = (x?.runs?.[s.run]?.answers ?? []).flatMap((/** @type {any} */ a) => a.results ?? [])[s.set];
      if (!res) return null;
      const col = res.columns[s.col];
      const v = res.rows[s.row]?.[s.col];
      const text = v == null ? null : typeof v === 'object' ? JSON.stringify(v) : String(v);
      const json = text && /^[[{]/.test(text.trim()) ? (() => { try { return JSON.parse(text); } catch { return null; } })() : null;
      return `<h4>${icon(GL.rows)}<code>${esc(col?.name ?? '')}</code> <em>${esc(col?.type ?? '')}</em></h4><dl class="kv col">${kv(D, N.row, `<span class="num">${s.row + 1}</span>`)}${kv(D, N.length, `<span class="num">${text?.length ?? 0}</span>`)}</dl>${text == null ? `<p class="muted">NULL</p>` : json ? `<pre class="jv mono">${jsonHtml(D, json)}</pre>` : `<pre class="jv mono wrap">${esc(text)}</pre>`}${btn('insp:copycell', { copy: text ?? '' }, `${icon(GL.copyValue)}<span>${esc(N.copyValue)}</span>`, 'tb sm')}`;
    }
    case 'object': {
      const o = objectsOf(D).find((x) => `${x.schema}.${x.name}` === s.object);
      if (!o) return null;
      return `<h4>${icon(D.surface.object.typeGlyphs[o.type] ?? GL.cube)}<code>${esc(s.object)}</code></h4><dl class="kv col">${kv(D, N.type, esc(D.surface.object.types[o.type] ?? o.type))}${o.columns ? kv(D, N.columns, `<span class="num">${o.columns.length}</span>`) : ''}${o.rows != null ? kv(D, N.rows, `<span class="num">${Number(o.rows).toLocaleString('en-US')}</span>`) : ''}${o.proposed ? kv(D, N.need, pill(o.need, 'violet')) : ''}${o.definition ? kv(D, N.definition, `<code class="wrap">sha256:${esc(o.definition.sha256)}</code>`, `sha256:${o.definition.sha256}`) : ''}</dl>${o.about ? `<p>${esc(o.about)}</p>` : ''}${btn('insp:openobj', { open: { kind: 'object', object: s.object } }, `${icon(GL.openObject)}<span>${esc(N.openObject)}</span>`, 'tb sm')}`;
    }
    case 'session': {
      const db = S.engine.db;
      const x = db?.sessions().find((/** @type {any} */ y) => y.spid === s.spid);
      if (!x) return `<p class="muted">${esc(word(D, 'inspector.sessionGone', { spid: s.spid }))}</p>`;
      const locks = db.locks().filter((/** @type {any} */ l) => l.spid === s.spid);
      return `<h4>${icon(GL.link)}${esc(word(D, 'sql.spid', { spid: x.spid }))} ${pill(x.status, x.waitingOn ? 'amber' : 'plain')}</h4><dl class="kv col">${kv(D, N.login, `<code>${esc(x.login)}</code>`)}${kv(D, N.program, esc(x.program))}${kv(D, N.host, esc(x.host))}${kv(D, N.isolation, esc(x.isolation))}${kv(D, N.openTran, `<span class="num">${x.openTran}</span>`)}${x.waitingOn ? kv(D, N.waiting, `${esc(word(D, 'sql.spid', { spid: x.waitingOn.spid }))} <code>${esc(x.waitingOn.waitType)}</code> <code>${esc(x.waitingOn.resource)}</code>`) : ''}</dl>${locks.length ? `<h5>${esc(N.locks)}</h5><table class="grid mini"><tbody>${locks.map((/** @type {any} */ l) => `<tr><td><code>${esc(l.resource)}</code></td><td>${esc(l.mode)}</td><td>${esc(l.status)}</td></tr>`).join('')}</tbody></table>` : ''}`;
    }
    case 'round': {
      const r = roundsOf(D, W)[s.index];
      if (!r) return null;
      return `<h4>${icon(GL.chat)}${esc(word(D, 'session.roundOf', { station: D.surface.session.stations[r.station], n: r.round, of: r.of }))}</h4><dl class="kv col">${kv(D, N.run, idOf(D, r.run, { n: 36 }), r.run)}${kv(D, N.digest, `<code class="wrap">${esc(r.digest)}</code>`, r.digest)}${kv(D, N.model, `<code>${esc(r.provider)}</code>`)}${kv(D, N.tokens, esc(`${r.tokens.input} / ${r.tokens.output}`))}</dl>${r.findings.map((/** @type {string} */ f) => `<p class="note tone-red">${icon(GL.alert)}${esc(f)}</p>`).join('')}`;
    }
    case 'snapshot': {
      const k = S.inv.snapshots[s.i];
      if (!k) return null;
      return `<h4>${icon(GL.history)}${esc(k.name ?? word(D, 'inspector.snapshotN', { n: s.i + 1 }))}</h4><dl class="kv col">${kv(D, N.at, when(D, S, k.at))}${k.rows != null ? kv(D, N.rows, `<span class="num">${k.rows}</span>`) : ''}${k.digest ? kv(D, N.digest, `<code class="wrap">${esc(k.digest)}</code>`, k.digest) : ''}</dl>`;
    }
    default: return null;
  }
}

/** A run at a glance: what ran, when, on whose behalf, how far it got and what came back. @param {any} S @param {any} D @param {any} r */
function runCard(S, D, r) {
  const N = D.surface.inspector;
  const st = stateOf(r, S.now);
  const P = D.fixture.principals.find((/** @type {any} */ p) => p.id === r.principal);
  return `<h4>${icon(GL.route)}<code>${esc(r.cap)}</code></h4><dl class="kv col">${kv(D, N.run, `<code class="wrap">${esc(r.id)}</code>`, r.id)}${kv(D, N.state, pill(D.surface.words[st] ?? st, toneOf(st)))}${kv(D, N.admitted, when(D, S, r.admitted))}${kv(D, N.ended, when(D, S, r.ended != null && r.ended <= S.now ? r.ended : null))}${kv(D, N.onBehalf, esc(P?.name ?? r.principal))}${kv(D, N.origin, esc(r.request?.origin ?? ''))}${r.outcome && st !== 'active' ? kv(D, N.outcome, pill(r.outcome.variant, toneOf(r.outcome.classification))) : ''}${r.input && Object.keys(r.input).length ? kv(D, N.input, `<code class="wrap">${esc(JSON.stringify(r.input))}</code>`) : ''}${r.standIn ? kv(D, N.standIn, `<span class="tone-amber">${esc(r.standIn)}</span>`) : ''}</dl>
    <div class="insp-acts">${btn('insp:openrun', { open: { kind: 'run', run: r.id } }, `${icon(GL.openRun)}<span>${esc(N.openRun)}</span>`, 'tb sm primary')}${btn('insp:fork', { open: { kind: 'newrun', source: r.id } }, `${icon(GL.fork)}<span>${esc(N.fork)}</span>`, 'tb sm')}${btn('insp:claim', { open: { kind: 'claim', run: r.id } }, `${icon(GL.claim)}<span>${esc(N.claim)}</span>`, 'tb sm')}</div>`;
}

/** Nothing selected: what the active document is, and how to select. @param {any} S @param {any} D @param {any} t */
/** A compared step's testimony in each run, one under another, each opening its own record. @param {any} S @param {any} D @param {any} t */
function stepCard(S, D, t) {
  const N = D.surface.inspector;
  const cells = stepOf(S, D, t, t.diff);
  return `<h4>${icon(GL.difference)}<code class="wrap">${esc(t.diff)}</code></h4><p class="muted">${esc(N.stepAbout)}</p>${cells.map(({ run, c }, i) => `<div class="insp-step"><div class="ist-h">${idOf(D, run.id)}${run.id === t.baseline ? pill(D.surface.compare.baseline, 'cyan') : ''}${c?.ms != null ? `<span class="num">${esc(dur(c.ms))}</span>` : ''}</div>${c?.op.event ? `<pre class="jv mono">${jsonHtml(D, JSON.stringify(c.op.event.payload, null, 2))}</pre>${btn(`insp:src:${i}`, { open: { kind: 'run', run: run.id, exec: c.exec.key, cursor: c.op.event.cursor } }, `${icon(GL.openSource)}<span>${esc(D.surface.compare.openSource)}</span>`, 'link')}` : `<p class="muted">${esc(D.surface.compare.noSource)}</p>`}</div>`).join('')}`;
}

/** A cited row as the package holds it; a column the database has changed since shows its value now beneath. @param {any} S @param {any} D @param {any} t */
function packedRowCard(S, D, t) {
  const P = D.surface.package;
  const r = S.inv.packages.find((/** @type {any} */ p) => p.n === t.package)?.body.rows[t.row];
  if (!r) return '';
  const st = t.reproduced?.states[t.row] ?? null;
  const show = (/** @type {any} */ v) => (v == null ? '<span class="muted">NULL</span>' : `<code class="wrap">${esc(typeof v === 'string' ? v : JSON.stringify(v))}</code>`);
  return `<h4>${icon(GL.receipt)}${esc(word(D, 'package.rowH', { i: t.row + 1, table: r.table }))}</h4>${st ? `<p>${pill(P.states[st.state], st.state === 'same' ? 'green' : st.state === 'changed' ? 'amber' : 'red')}</p>` : `<p class="muted">${esc(P.notChecked)}</p>`}<dl class="kv col">${Object.entries(r.row).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${show(v)}${st?.cols?.includes(k) ? `<span class="now">${icon(GL.nowIs)}${esc(P.nowIs)} ${show(st.now?.[k])}</span>` : ''}</dd>`).join('')}</dl>`;
}

function summaryOf(S, D, t) {
  const N = D.surface.inspector;
  if (t?.kind === 'run') { const r = worldOf(S, D).byId.get(t.run); if (r) return runCard(S, D, r); }
  if (t?.kind === 'compare' && t.diff) return stepCard(S, D, t);
  if (t?.kind === 'package' && t.row != null) return packedRowCard(S, D, t);
  return `<div class="insp-empty">${icon(GL.pointer, 'big')}<p>${esc(N.empty[t?.kind] ?? N.empty.default)}</p></div>`;
}
