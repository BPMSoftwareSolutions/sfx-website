// @ts-check
/**
 * Check a claim: the statement as said (speaker, session, round, when, what it names), split into propositions each about one run, each
 * tested along its lines of inquiry with the rows it read, the coverage it had and the exact predicate; the run each proposition is about
 * can be changed, to find a wrong attribution. The last proven transition and the next expected observation. Findings, corrections and
 * evidence kept as separate timestamped entries. Blocking detail opens the waiter → resource → holder chain, lease and database apart;
 * across claims counts every finding by model, harness, version, capability and type, unreviewed kept, each count a door to its population.
 */
import { esc, icon, btn, field, word, when, dur, pill, toneOf, idOf } from '../ui.js';
import { worldOf, dbOf } from '../app.js';
import { findingsOf, acrossOf, coverageOf } from '../claims.js';
import { ticksOf, iso7, PER_S, PER_MS } from '../time.js';
import GL from '../../data/glyphs.json' with { type: 'json' };

/** @param {any} S @param {any} D @param {any} t */
export function claimView(S, D, t) {
  const C = D.surface.claim;
  const W = worldOf(S, D);
  const views = ['inquiry', 'blocking', 'across'];
  const out = [`<section class="cl"><div class="cl-views"><div class="seg" role="tablist">${views.map((v) => btn(`cv:${v}`, { set: { view: v } }, `${icon(C.viewGlyphs[v])}<span>${esc(C.views[v])}</span>`, `seg-b${t.view === v ? ' on' : ''}`, { role: 'tab', pressed: t.view === v })).join('')}</div><span class="grow"></span>${btn('cl:sql', { asSql: true }, `${icon(GL.asSql)}<span>${esc(C.asSql)}</span>`, 'tb sm')}</div>`];
  if (t.view === 'across') out.push(acrossView(S, D, t, W));
  else if (t.view === 'blocking') out.push(blockingView(S, D, t, W));
  else out.push(inquiryView(S, D, t, W));
  out.push('</section>');
  return { html: out.join(''), rows: null, complete: null };
}

/** The claim, its propositions and their lines. @param {any} S @param {any} D @param {any} t @param {any} W */
function inquiryView(S, D, t, W) {
  const C = D.surface.claim;
  const F = findingsOf(W, D, t, S.now, S);
  const cl = F.claim;
  const out = [];
  // The statement and who said it.
  if (!cl.text) {
    const recent = (W.tables['analysis.claim'] ?? []).filter((/** @type {any} */ x) => ticksOf(x.said_at) <= S.now).sort((/** @type {any} */ a, /** @type {any} */ b) => (a.said_at < b.said_at ? 1 : -1)).slice(0, 6);
    out.push(`<div class="cl-new"><h3>${icon(GL.pasteH)}${esc(C.pasteH)}</h3><p class="lede">${esc(C.pasteLede)}</p>${field(S, `claim:${t.id}`, { area: 3, hint: C.pasteHint })}${btn('claim:record', { record: true }, `${icon(GL.record)}<span>${esc(C.record)}</span>`, 'tb primary')}
      <h5>${esc(C.orPick)}</h5><ul class="cl-pick">${recent.map((/** @type {any} */ x) => `<li>${btn(`pick:${x.claim_id}`, { set: { claim: x.claim_id } }, `${icon(GL.chat)}<span>${esc(x.text)}</span><em>${esc(x.speaker)} · ${esc(x.session_key)} · ${esc(word(D, 'claim.round', { n: x.round }))}</em>`, 'cl-pick-b')}</li>`).join('')}</ul></div>`);
    return out.join('');
  }
  out.push(`<div class="cl-said"><blockquote data-t="claim-text">“${esc(cl.text)}”</blockquote><dl class="kv">
    <dt>${esc(C.speaker)}</dt><dd>${esc(cl.speaker)}</dd><dt>${esc(C.harness)}</dt><dd>${esc(cl.harness ?? '—')} <em>${esc(cl.version ?? '')}</em></dd>
    <dt>${esc(C.session)}</dt><dd>${esc(cl.session ?? '—')} · ${esc(word(D, 'claim.round', { n: cl.round ?? '—' }))}</dd><dt>${esc(C.said)}</dt><dd>${when(D, S, cl.at)}</dd>
    <dt>${esc(C.saidBy)}</dt><dd>${cl.saidBy ? idOf(D, cl.saidBy, { open: { open: { kind: 'run', run: cl.saidBy } }, t: 'claim:said-by' }) : '—'}</dd>
    <dt>${esc(C.refs)}</dt><dd>${cl.refs.map((/** @type {string} */ r) => idOf(D, r, { open: { open: { kind: 'run', run: W.runs.find((/** @type {any} */ x) => x.id.startsWith(r))?.id ?? r } }, t: `claim:ref:${r.slice(0, 8)}` })).join(' ') || '—'}</dd></dl>
    ${cl.recorded ? pill(cl.id ? C.recordedRow : C.recordedHere, cl.id ? 'violet' : 'cyan', cl.id ? 'analysis.claim · N-06' : '') : ''}</div>`);
  // Propositions.
  out.push(`<div class="props">`);
  for (const p of F.props) {
    const on = t.prop === p.i;
    out.push(`<div class="prop${on ? ' on' : ''}" data-t="prop:${p.i}">
      <div class="prop-h">${btn(`prop:${p.i}`, { set: { prop: p.i, line: null } }, `<b>${esc(word(D, 'claim.propN', { n: p.i + 1 }))}</b><span>“${esc(p.text)}”</span>`, 'prop-b', { pressed: on })}
        <span class="ptype">${esc(D.claims.types[p.type].word)}</span>${p.auto ? pill(D.surface.words[p.auto.finding] ?? p.auto.finding, toneOf(p.auto.finding), C.autoTitle) : ''}</div>
      ${p.type !== 'causal' ? `<div class="prop-s"><span>${esc(C.about)}</span>${F.related.map((/** @type {string} */ id) => btn(`subject:${p.i}:${id.slice(0, 8)}`, { set: { subjects: { ...(t.subjects ?? {}), [p.i]: id }, prop: p.i } }, `<code>${esc(id.slice(0, 8))}</code><em>${esc(W.byId.get(id)?.key ?? '')}</em>`, `tb sm${p.subject === id ? ' on' : ''}`, { pressed: p.subject === id })).join('')}</div>` : ''}
      ${on ? linesOf(S, D, t, W, p) : ''}
    </div>`);
  }
  out.push(`</div>`);
  // Entries: the claim, findings, corrections, evidence, each its own.
  out.push(`<div class="entries"><h4>${icon(GL.entriesH)}${esc(C.entriesH)}</h4><ol>${[{ kind: 'claim', at: cl.at, text: cl.text, by: cl.speaker }, ...t.entries].map((/** @type {any} */ e) => `<li class="en en-${esc(e.kind)}">${when(D, S, e.at, { short: true })}${pill(C.entryKinds[e.kind] ?? e.kind, e.kind === 'finding' ? toneOf(e.finding) : 'plain')}<span>${e.kind === 'finding' ? esc(word(D, 'claim.findingEntry', { n: e.prop + 1, finding: D.surface.words[e.finding] ?? e.finding, by: e.by })) : esc(e.text ?? '')}</span>${e.note ? `<em>${esc(e.note)}</em>` : ''}</li>`).join('')}</ol>
    <div class="en-add">${field(S, `note:${t.id}`, { hint: C.noteHint })}${['supported', 'contradicted', 'unresolved', 'conflicting'].map((f) => btn(`find:${f}`, { finding: { prop: t.prop ?? 0, value: f, by: 'engineer' } }, esc(D.surface.words[f]), `tb sm tone-${toneOf(f)}`)).join('')}${btn('entry:correction', { entry: 'correction' }, esc(C.correction), 'tb sm')}${btn('entry:evidence', { entry: 'evidence' }, esc(C.evidence), 'tb sm')}</div></div>`);
  return out.join('');
}

/** A proposition's lines of inquiry, each its finding, why, the rows it read, coverage and predicate; the last proven transition and next expected. @param {any} S @param {any} D @param {any} t @param {any} W @param {any} p */
function linesOf(S, D, t, W, p) {
  const C = D.surface.claim;
  const out = [];
  if (p.transition) out.push(`<div class="trans">${icon(GL.lastProven)}<span>${esc(C.lastProven)}</span><code>${esc(word(D, 'claim.cursorOp', { cursor: p.transition.last.cursor, op: p.transition.last.op ?? p.transition.last.kind }))}</code>${when(D, S, ticksOf(p.transition.last.at), { short: true })}<span>${esc(C.nextExpected)}</span><code>${esc(word(D, 'claim.cursorOp', { cursor: p.transition.next.cursor, op: p.transition.next.op ?? p.transition.next.kind }))}</code>${when(D, S, ticksOf(p.transition.next.at), { short: true })}<b>${esc(word(D, 'claim.silence', { span: dur(p.transition.silence) }))}</b>${btn('trans:open', { open: { kind: 'run', run: p.subject, cursor: p.transition.last.cursor, view: 'waterfall' } }, `${icon(GL.openAt)}<span>${esc(C.openAt)}</span>`, 'link')}</div>`);
  for (const l of p.lines) {
    const on = t.line === l.id;
    out.push(`<div class="line${on ? ' on' : ''}"><div class="line-h">${btn(`line:${l.id}`, { set: { line: on ? null : l.id, prop: p.i } }, `${icon(D.claims.lines[l.id].glyph)}<b>${esc(D.claims.lines[l.id].word)}</b>${pill(D.surface.words[l.finding] ?? l.finding, toneOf(l.finding))}<span class="why">${esc(l.why)}</span>`, 'line-b', { pressed: on })}</div>
      ${on ? `<div class="line-b2"><p class="muted">${esc(D.claims.lines[l.id].mechanism)}</p>
        <div class="srcs"><span>${esc(C.sources)}</span>${(l.sources ?? []).map((/** @type {any} */ s) => `<code>${esc(s.table)}</code>${s.proposed ? `<i class="tag tone-violet">${esc(D.proposed.objects.find((/** @type {any} */ o) => `${o.schema}.${o.name}` === s.table)?.need ?? '')}</i>` : ''}`).join(' ')}</div>
        ${l.coverage ? `<div class="cov">${icon(l.coverage.complete ? GL.covered : GL.notCovered)}<span>${esc(l.coverage.complete ? C.covered : C.notCovered)}</span>${l.coverage.gaps.map((/** @type {any} */ g) => `<code>${esc(g.from)} – ${esc(g.to)}</code>${g.note ? `<em>${esc(g.note)}</em>` : ''}`).join(' ')}<span class="muted">${esc(C.nowSnapshot)}</span></div>` : ''}
        ${l.against ? `<div class="conflict"><div>${icon(GL.leaseClock)}<b>${esc(C.leaseClock)}</b><code>${esc(l.cite?.[0]?.observed_at ?? '')}</code><em>evidence.lease_observation · ${esc(l.cite?.[0]?.clock ?? '')}</em></div><div>${icon(GL.traceClock)}<b>${esc(C.traceClock)}</b><code>${esc(l.against.at)}</code><em>${esc(l.against.source)} · ${esc(l.against.clock)} · ${esc(l.against.what)}</em></div></div>` : ''}
        ${l.others?.length ? `<p class="note tone-amber">${icon(GL.uncertain)}${esc(word(D, 'claim.otherAttempt', { run: String(l.others[0].run_id).slice(0, 8), at: l.others[0].observed_at }))} ${btn('other:open', { set: { subjects: { ...(t.subjects ?? {}), [p.i]: l.others[0].run_id } } }, esc(C.reattribute), 'link')}</p>` : ''}
        ${rowsTable(D, l.rows)}
        <details class="pred"><summary>${icon(GL.predicate)}${esc(C.predicate)}</summary><pre class="mono">${esc(Object.entries(l.params ?? {}).map(([k, v]) => `DECLARE ${k} nvarchar(512) = N'${v}';`).join('\n'))}\n${esc(l.predicate)}</pre>${btn(`line:sql:${l.id}`, { open: { kind: 'sql', text: `${Object.entries(l.params ?? {}).map(([k, v]) => `DECLARE ${k} nvarchar(512) = N'${v}';`).join('\n')}\n${l.predicate}` } }, `${icon(GL.runIt)}<span>${esc(C.runIt)}</span>`, 'tb sm')}</details>
        ${l.id === 'lease' || l.id === 'sql' ? btn(`line:blocking:${l.id}`, { set: { view: 'blocking', chain: { kind: l.id, run: p.subject } } }, `${icon(GL.openBlocking)}<span>${esc(C.openBlocking)}</span>`, 'tb sm') : ''}
      </div>` : ''}</div>`);
  }
  return `<div class="lines">${out.join('')}</div>`;
}
/** Rows a line read, as they are. @param {any} D @param {any[]} rows */
function rowsTable(D, rows) {
  if (!rows?.length) return `<p class="muted">${esc(D.surface.claim.noRows)}</p>`;
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r ?? {})))].filter((c) => typeof rows[0]?.[c] !== 'object' || rows[0]?.[c] == null).slice(0, 9);
  return `<div class="grid-wrap"><table class="grid mini"><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(0, 20).map((r) => `<tr>${cols.map((c) => `<td><code title="${esc(r?.[c] ?? '')}">${esc(String(r?.[c] ?? 'NULL').slice(0, 40))}</code></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

/**
 * Blocking detail: the chain waiter → resource → holder on one time axis, an application lease and a database lock apart, with every
 * observation of each; a live capture of the design's engine beside the historical one, and its coverage. @param {any} S @param {any} D @param {any} t @param {any} W
 */
function blockingView(S, D, t, W) {
  const C = D.surface.claim.block;
  const out = [];
  // The lease chain: the run that was denied, the lease, its holder.
  const leaseRun = W.byId.get(t.chain?.kind === 'lease' ? t.chain.run : D.fixture.stories.blocker.runs.find((/** @type {any} */ r) => r.denied).id);
  const leaseKey = `lease:${leaseRun?.cap}/${leaseRun?.input?.ticker ?? ''}`;
  const obs = (W.tables['evidence.lease_observation'] ?? []).filter((/** @type {any} */ x) => x.lease_key === leaseKey && ticksOf(x.observed_at) <= S.now && leaseRun && Math.abs(ticksOf(x.observed_at) - leaseRun.admitted) < 15 * 60 * PER_S);
  const denial = obs.find((/** @type {any} */ x) => x.event === 'denied' && x.run_id === leaseRun?.id) ?? obs.find((/** @type {any} */ x) => x.event === 'denied');
  out.push(`<div class="chain"><h4>${icon(GL.leaseH)}${esc(C.leaseH)} ${pill(C.application, 'violet')}</h4>`);
  if (denial) {
    const holder = W.byId.get(denial.holder_run_id), waiter = W.byId.get(denial.run_id);
    out.push(`<div class="wrh"><div class="wrh-n tone-amber">${icon(GL.waiter)}<b>${esc(C.waiter)}</b>${idOf(D, waiter?.id ?? null, { open: { open: { kind: 'run', run: waiter?.id } }, t: 'chain:waiter' })}<span>${esc(word(D, 'claim.block.attempt', { n: denial.attempt }))}</span>${when(D, S, ticksOf(denial.observed_at), { short: true })}</div><span class="wrh-a">${icon(GL.arrowRight)}</span>
      <div class="wrh-n tone-violet">${icon(GL.resource)}<b>${esc(C.resource)}</b><code>${esc(leaseKey)}</code><span>${esc(C.leaseMech)}</span></div><span class="wrh-a">${icon(GL.arrowRight)}</span>
      <div class="wrh-n tone-blue">${icon(GL.holder)}<b>${esc(C.holder)}</b>${idOf(D, holder?.id ?? null, { open: { open: { kind: 'run', run: holder?.id } }, t: 'chain:holder' })}<span>${esc(word(D, 'claim.block.attempt', { n: denial.holder_attempt }))}</span><span>${esc(word(D, 'claim.block.expires', { at: denial.expires_at }))}</span></div></div>`);
  } else out.push(`<p class="muted">${esc(C.noDenial)}</p>`);
  out.push(timeAxis(S, D, obs.map((/** @type {any} */ x) => ({ at: ticksOf(x.observed_at), label: x.event, who: String(x.run_id).slice(0, 8), tone: x.event === 'denied' ? 'red' : x.event === 'acquired' ? 'blue' : x.event === 'released' ? 'green' : 'amber', clock: x.clock }))));
  out.push('</div>');
  // The database chain: from the wait capture.
  const waits = (W.tables['diagnostics.wait_capture'] ?? []).filter((/** @type {any} */ x) => ticksOf(x.captured_at) <= S.now && x.blocking_session_id != null);
  out.push(`<div class="chain"><h4>${icon(GL.sqlH)}${esc(C.sqlH)} ${pill(C.database, 'cyan')}</h4>`);
  for (const w of waits) {
    const h = (W.tables['diagnostics.wait_capture'] ?? []).find((/** @type {any} */ x) => x.captured_at === w.captured_at && x.session_id === w.blocking_session_id);
    out.push(`<div class="wrh"><div class="wrh-n tone-amber">${icon(GL.waiter)}<b>${esc(C.waiter)}</b><code>${esc(word(D, 'sql.spid', { spid: w.session_id }))}</code><code>${esc(w.wait_type)}</code><span>${esc(dur(w.wait_ms * PER_MS))}</span><code class="stmt">${esc(w.statement_text)}</code>${w.run_id ? `<span>${esc(C.forRun)}</span>${idOf(D, w.run_id, { open: { open: { kind: 'run', run: w.run_id } }, t: 'chain:sql-run' })}` : ''}</div><span class="wrh-a">${icon(GL.arrowRight)}</span>
      <div class="wrh-n tone-violet">${icon(GL.rows)}<b>${esc(C.resource)}</b><code class="res">${esc(w.resource)}</code><span>${esc(word(D, 'claim.block.modes', { want: w.lock_mode, held: h?.lock_mode ?? '?' }))}</span></div><span class="wrh-a">${icon(GL.arrowRight)}</span>
      <div class="wrh-n tone-blue">${icon(GL.holder)}<b>${esc(C.holder)}</b><code>${esc(word(D, 'sql.spid', { spid: w.blocking_session_id }))}</code><code class="stmt">${esc(h?.statement_text ?? '')}</code><span>${esc(word(D, 'claim.block.tranAge', { span: dur((h?.transaction_ms ?? 0) * PER_MS) }))}</span></div></div>
      <p class="muted">${icon(GL.correlation)}${esc(C.correlation)}</p>`);
  }
  const at = waits[0] ? ticksOf(waits[0].captured_at) : S.now;
  const cov = coverageOf((W.tables['diagnostics.capture_interval'] ?? []).filter((/** @type {any} */ x) => ticksOf(x.from_at) <= S.now), S.now - 7 * 24 * 3600 * PER_S, S.now);
  out.push(`<div class="cov">${icon(cov.complete ? GL.verified : GL.gap)}<span>${esc(C.coverage7)}</span>${cov.gaps.map((/** @type {any} */ g) => `<code>${esc(g.from)} – ${esc(g.to)}</code>${g.note ? `<em>${esc(g.note)}</em>` : ''}`).join(' ') || esc(C.noGaps)}</div></div>`);
  // A live capture of the design's own engine, now.
  const db = S.engine.db;
  const live = db ? db.sessions().filter((/** @type {any} */ s) => s.waitingOn) : [];
  out.push(`<div class="chain"><h4>${icon(GL.liveH)}${esc(C.liveH)}</h4>${db ? (live.length ? live.map((/** @type {any} */ s) => `<div class="wrh"><div class="wrh-n tone-amber">${icon(GL.waiter)}<b>${esc(C.waiter)}</b><code>${esc(word(D, 'sql.spid', { spid: s.spid }))}</code><code>${esc(s.waitingOn.waitType)}</code></div><span class="wrh-a">${icon(GL.arrowRight)}</span><div class="wrh-n tone-violet">${icon(GL.rows)}<b>${esc(C.resource)}</b><code class="res">${esc(s.waitingOn.resource)}</code></div><span class="wrh-a">${icon(GL.arrowRight)}</span><div class="wrh-n tone-blue">${icon(GL.holder)}<b>${esc(C.holder)}</b><code>${esc(word(D, 'sql.spid', { spid: s.waitingOn.spid }))}</code>${btn(`kill:${s.waitingOn.spid}`, { open: { kind: 'sql', text: `KILL ${s.waitingOn.spid};` } }, `${icon(GL.kill)}<span>${esc(C.kill)}</span>`, 'link')}</div></div>`).join('') : `<p class="muted">${esc(C.liveNone)}</p>`) : `<p class="muted">${esc(C.liveNoEngine)}</p>`}<p class="muted">${esc(C.liveNote)}</p>${btn('capture:snap', { entry: 'evidence' }, `${icon(GL.snapshot)}<span>${esc(C.snapshot)}</span>`, 'tb sm')}</div>`);
  return out.join('');
}
/** Events on one time axis, each with its clock. @param {any} S @param {any} D @param {any[]} evs */
function timeAxis(S, D, evs) {
  if (!evs.length) return '';
  const a = Math.min(...evs.map((e) => e.at)), b = Math.max(...evs.map((e) => e.at)), span = Math.max(1, b - a);
  return `<div class="tax">${evs.map((e) => `<div class="tax-e tone-${e.tone}" style="left:${(((e.at - a) / span) * 92 + 2).toFixed(2)}%"><i></i><b>${esc(e.label)}</b><code>${esc(e.who)}</code><span>${esc(iso7(e.at).slice(11, 23))}</span><em>${esc(e.clock ?? '')}</em></div>`).join('')}</div>`;
}

/** Across claims: grouped, each finding counted, unreviewed kept, every count a door to its population. @param {any} S @param {any} D @param {any} t @param {any} W */
function acrossView(S, D, t, W) {
  const C = D.surface.claim.across;
  const by = t.by ?? 'speaker';
  const G = acrossOf(W, D, S.now, by);
  const cols = ['supported', 'contradicted', 'unresolved', 'conflicting', 'unreviewed'];
  const max = Math.max(1, ...G.map((g) => g.total));
  return `<div class="across"><div class="seg sm">${D.claims.groupings.map((/** @type {string} */ g) => btn(`by:${g}`, { set: { by: g } }, esc(C.by[g]), `seg-b${by === g ? ' on' : ''}`, { pressed: by === g })).join('')}</div>
    <table class="grid"><thead><tr><th>${esc(C.by[by])}</th><th class="c-number">${esc(C.total)}</th>${cols.map((c) => `<th class="c-number">${esc(D.surface.words[c])}</th>`).join('')}<th>${esc(C.share)}</th></tr></thead><tbody>${G.map((g) => `<tr><td>${esc(g.key)}</td><td class="c-number"><span class="num">${g.total}</span></td>${cols.map((c) => `<td class="c-number">${g[c] ? btn(`across:${g.key}:${c}`, { open: { kind: 'explorer', scope: 'all', q: { grain: 'claims', where: [{ field: by === 'speaker' ? 'speaker' : by === 'harness' ? 'harness' : by === 'version' ? 'version' : by === 'type' ? 'type' : 'capability', op: 'is', value: g.key }, { field: 'finding', op: 'is', value: c }] } } }, `<span class="num">${g[c]}</span>`, 'link') : '<span class="muted">0</span>'}</td>`).join('')}<td><span class="stack" title="${esc(cols.map((c) => `${g[c]} ${D.surface.words[c]}`).join(', '))}">${cols.map((c) => `<i class="tone-${toneOf(c)}" style="width:${((g[c] / max) * 100).toFixed(1)}%"></i>`).join('')}</span></td></tr>`).join('')}</tbody></table>
    <p class="muted">${esc(C.note)}</p></div>`;
}
export { dbOf };
