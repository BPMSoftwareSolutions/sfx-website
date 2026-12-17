// @ts-check
/**
 * An agent session as an investigation: the authoring agent's record of assess-dividend-safety (data/captured, read from its commit by
 * scripts/session-read.mjs), its three stations (Choose, Look, Specify) and the five ask-model runs it reports, each with its actual run
 * identity, digest, model, tokens and time; the findings that turned a draft back and the revision that answered them; the blueprint held at
 * the end; and, kept apart from it, what execution followed: the trial's two runs (stand-ins, their ids recorded only by prefix) and the three
 * runs staging admitted and never executed. What the record doesn't keep is said where it would be.
 */
import { esc, icon, btn, word, when, pill, idOf, toneOf } from '../ui.js';
import { worldOf } from '../app.js';
import { stateOf } from '../runs.js';
import { ticksOf } from '../time.js';
import GL from '../../data/glyphs.json' with { type: 'json' };

/** The rounds in order, each with its station, its run in the world and whether a later round answered it. @param {any} D @param {any} W */
export function roundsOf(D, W) {
  const C = D.captured;
  const out = [];
  for (const [si, s] of C.stations.entries()) for (const [ri, r] of s.rounds.entries()) {
    const run = W.byId.get(r.run) ?? null;
    const last = ri === s.rounds.length - 1;
    out.push({ ...r, station: s.station, si, round: ri + 1, of: s.rounds.length, last, verdict: r.findings.length ? 'rejected' : last ? 'held' : 'passed', world: run });
  }
  return out;
}

/** @param {any} S @param {any} D @param {any} t */
export function sessionView(S, D, t) {
  const A = D.surface.session;
  const C = D.captured;
  const W = worldOf(S, D);
  const rounds = roundsOf(D, W);
  const agent = D.fixture.stories.agent;
  const trial = agent.standIns.map((/** @type {any} */ x) => W.byId.get(x.id)).filter(Boolean);
  const stopped = W.runs.filter((/** @type {any} */ r) => r.story === 'agent-stopped');
  const ids = [...rounds.map((r) => r.run), ...trial.map((/** @type {any} */ r) => r.id), ...stopped.map((/** @type {any} */ r) => r.id)];
  const sel = t.round != null ? rounds[t.round] : null;
  const out = [`<section class="ses">`];
  // Head: what the record is, where it came from, and the request it served.
  out.push(`<header class="ses-head"><div class="ses-t">${icon(GL.id)}<h2>${esc(C.id)}</h2>${pill(A.authoring, 'violet')}<q>${esc(C.request)}</q></div>
    <dl class="kv"><dt>${esc(A.recorded)}</dt><dd>${when(D, S, ticksOf(C.recorded))}</dd><dt>${esc(A.estate)}</dt><dd><code>${esc(C.estate)}</code></dd><dt>${esc(A.description)}</dt><dd><code title="${esc(C.description.digest)}">${esc(C.description.digest.slice(0, 19))}</code></dd><dt>${esc(A.record)}</dt><dd><code title="${esc(C.source.file)}">${esc(C.source.commit)}</code> <code title="${esc(C.source.sha256)}">${esc(C.source.sha256.slice(0, 12))}</code></dd></dl>
    <div class="ses-acts">${btn('ses:analyze', { open: { kind: 'explorer', scope: 'all', q: { search: ids.map((x) => x.slice(0, 8)).join(' ') }, origin: { kind: 'session', session: C.id, title: C.id } } }, `${icon(GL.history)}<span>${esc(word(D, 'session.analyze', { n: ids.length }))}</span>`, 'tb')}
    ${btn('ses:claim', { open: { kind: 'claim' } }, `${icon(GL.checkClaim)}<span>${esc(A.checkClaim)}</span>`, 'tb')}
    <a class="tb" data-t="ses:maintain" href="../circuit-maintenance/prototype.html" target="_blank" rel="noopener" title="${esc(A.maintenanceTitle)}">${icon(GL.blocks)}<span>${esc(A.maintenance)}</span></a></div></header>`);
  // The stations: a strip read left to right, each its offered choices, its rounds as tiles, and what it held.
  out.push(`<ol class="ses-stations">${C.stations.map((/** @type {any} */ s, /** @type {number} */ si) => `<li class="ses-st${t.station === si ? ' on' : ''}">
    ${btn(`station:${s.station}`, { set: { station: t.station === si ? null : si } }, `${icon(A.stationGlyphs[s.station])}<b>${esc(A.stations[s.station])}</b><em>${esc(word(D, 'session.offered', { n: s.offered }))}</em>`, 'ses-st-h')}
    <div class="ses-rounds">${rounds.filter((r) => r.si === si).map((r) => { const k = rounds.indexOf(r); return btn(`round:${k}`, { set: { round: t.round === k ? null : k }, select: { kind: 'round', index: k } }, `<span class="rn">${esc(word(D, 'session.roundN', { n: r.round }))}</span><code>${esc(r.run.slice(0, 8))}</code><span class="rt">${esc(r.seconds)} s · ${esc(r.tokens.input + r.tokens.output)} tok</span>${pill(A.verdicts[r.verdict], r.verdict === 'rejected' ? 'red' : r.verdict === 'held' ? 'green' : 'blue')}`, `ses-round v-${r.verdict}${t.round === k ? ' on' : ''}`, { pressed: t.round === k }); }).join('<i class="ses-arrow">→</i>')}</div>
    <p class="ses-held">${icon(GL.check)}${esc(heldText(D, s))}</p></li>`).join(`<li class="ses-join" aria-hidden="true">${icon(GL.onward)}</li>`)}</ol>`);
  // The selected round: its run, its inputs, what it found, what answered it; what the record doesn't keep, said.
  if (sel) out.push(roundOf(S, D, sel, rounds));
  // Authoring ended here; execution is a separate thing, and what began of it.
  const held = C.stations[C.stations.length - 1].held;
  out.push(`<div class="ses-split"><div class="ses-auth" data-t="ses:authoring"><h4>${icon(GL.blueprintH)}${esc(A.blueprintH)}</h4>
    <p>${esc(word(D, 'session.blueprintIs', { cap: held.capability, providers: held.providers.length, scenarios: held.scenarios.length }))}</p>
    ${held.scenarios.map((/** @type {any} */ sc) => `<div class="ses-bp"><div class="ses-bp-in">${icon(GL.inputMark)}<code>${esc(sc.id)}</code><span>${sc.fields.map((/** @type {string} */ f) => `<code>${esc(f)}</code>`).join(' ')}</span></div>
      <ol class="ses-bp-steps">${sc.steps.map((/** @type {any} */ st) => `<li>${icon(A.stepGlyphs[st.kind] ?? GL.cube)}<b>${esc(st.name)}</b><em>${esc(A.stepKinds[st.kind] ?? st.kind)}</em>${st.provider ? `<code class="tone-violet">${esc(st.provider)}</code>` : ''}</li>`).join('')}</ol>
      <div class="ses-bp-out">${sc.outcomes.map((/** @type {string} */ o) => pill(o, /^(SAFE|WATCH|AT_RISK|UNDISTRIBUTED)$/.test(o) ? 'green' : 'amber')).join(' ')}</div></div>`).join('')}
    <p class="note tone-amber" data-t="ses:approval">${icon(GL.approvalNotRecorded)}${esc(A.approvalNotRecorded)}</p></div>
    <div class="ses-exec" data-t="ses:execution"><h4>${icon(GL.executionH)}${esc(A.executionH)}</h4>
    <p>${esc(A.executionIs)}</p>
    <div class="ses-trial"><table class="grid mini"><thead><tr><th>${esc(A.run)}</th><th>${esc(A.capability)}</th><th>${esc(A.admitted)}</th><th>${esc(A.state)}</th><th>${esc(A.record)}</th></tr></thead><tbody>
    ${trial.map((/** @type {any} */ r) => { const st = stateOf(r, S.now); return `<tr><td>${idOf(D, r.id, { open: { open: { kind: 'run', run: r.id } }, t: `ses:trial:${r.id.slice(0, 8)}` })}</td><td>${esc(r.cap)}</td><td>${when(D, S, r.admitted, { short: true })}</td><td>${pill(D.surface.words[st] ?? st, toneOf(st))}</td><td>${pill(A.standIn, 'amber', r.standIn)}</td></tr>`; }).join('')}
    ${stopped.map((/** @type {any} */ r) => { const st = stateOf(r, S.now); return `<tr><td>${idOf(D, r.id, { open: { open: { kind: 'run', run: r.id } }, t: `ses:stopped:${r.id.slice(0, 8)}` })}</td><td>${esc(r.cap)}</td><td>${when(D, S, r.admitted, { short: true })}</td><td>${pill(D.surface.words[st] ?? st, toneOf(st))}</td><td>${pill(A.neverExecuted, 'red', agent.stopped.because)}</td></tr>`; }).join('')}
    </tbody></table></div>
    <p class="muted" data-t="ses:ended">${icon(GL.info)}${esc(word(D, 'session.ended', { at: '' }))}${when(D, S, rounds.length ? (rounds[rounds.length - 1].world?.ended ?? null) : null, { short: true })}</p></div></div>`);
  out.push('</section>');
  return { html: out.join(''), rows: word(D, 'session.statusRows', { rounds: rounds.length, runs: ids.length }), complete: null };
}

/** What a station held, in words. @param {any} D @param {any} s */
function heldText(D, s) {
  const h = s.held;
  if (h.capability === 'none') return word(D, 'session.heldNone');
  if (h.phrases != null) return word(D, 'session.heldPhrases', { n: h.phrases });
  return word(D, 'session.heldBlueprint', { cap: h.capability });
}

/** One round, opened: its run, inputs as the record keeps them, findings, and the round that answered them. @param {any} S @param {any} D @param {any} r @param {any[]} rounds */
function roundOf(S, D, r, rounds) {
  const A = D.surface.session;
  const k = rounds.indexOf(r);
  const next = rounds[k + 1]?.si === r.si ? rounds[k + 1] : null;
  const prev = rounds[k - 1]?.si === r.si ? rounds[k - 1] : null;
  const st = r.world ? stateOf(r.world, S.now) : null;
  return `<div class="ses-detail"><h4>${icon(A.stationGlyphs[r.station])}${esc(word(D, 'session.roundOf', { station: A.stations[r.station], n: r.round, of: r.of }))} ${pill(A.verdicts[r.verdict], r.verdict === 'rejected' ? 'red' : r.verdict === 'held' ? 'green' : 'blue')}</h4>
    <dl class="kv"><dt>${esc(A.run)}</dt><dd>${idOf(D, r.run, { n: 36, open: { open: { kind: 'run', run: r.run } }, t: `ses:run:${r.run.slice(0, 8)}` })} ${st ? pill(D.surface.words[st] ?? st, toneOf(st)) : ''}</dd>
    <dt>${esc(A.digest)}</dt><dd><code title="${esc(r.digest)}">${esc(r.digest.slice(0, 23))}</code></dd>
    <dt>${esc(A.model)}</dt><dd><code class="tone-magenta">${esc(r.model)}</code> <em>${esc(r.provider)}</em></dd>
    <dt>${esc(A.disposition)}</dt><dd>${pill(r.disposition, 'green')}</dd>
    <dt>${esc(A.tokens)}</dt><dd>${esc(word(D, 'session.tokensAre', { input: r.tokens.input, output: r.tokens.output }))}</dd>
    <dt>${esc(A.took)}</dt><dd data-t="ses:took">${esc(r.seconds)} s ${r.world?.derivedAt ? pill(A.derivedAt, 'amber', A.derivedAtTitle) : ''}</dd></dl>
    <div class="ses-io"><div><h5>${icon(GL.inputs)}${esc(A.inputs)}</h5><p>${esc(prev ? word(D, 'session.inputRevision', { n: prev.round }) : word(D, 'session.inputFirst', { station: A.stations[r.station] }))}</p><p class="muted" data-t="ses:draft">${icon(GL.draftNotKept)}${esc(A.draftNotKept)}</p></div>
    <div><h5>${icon(GL.findings)}${esc(A.findings)}</h5>${r.findings.length ? `<ul class="ses-f">${r.findings.map((/** @type {string} */ f) => `<li>${esc(f)}</li>`).join('')}</ul>` : `<p class="muted">${esc(A.noFindings)}</p>`}</div>
    <div><h5>${icon(GL.answeredBy)}${esc(A.answeredBy)}</h5>${next ? btn(`answered:${k + 1}`, { set: { round: k + 1 }, select: { kind: 'round', index: k + 1 } }, `<span>${esc(word(D, 'session.roundN', { n: next.round }))}</span><code>${esc(next.run.slice(0, 8))}</code>`, 'tb sm') : `<p class="muted">${esc(r.findings.length ? A.unanswered : A.nothingToAnswer)}</p>`}</div></div></div>`;
}
