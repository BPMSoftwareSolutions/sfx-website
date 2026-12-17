// @ts-check
/**
 * New run: start blank, choose a capability from the whole catalogue, import a request, fork a historical run or bind rows; the declaration
 * and its input contract beside the form, the guided fields and the JSON one document; every setting shown inherited or overridden against
 * its source, unknown historical values said to be unknown; the exact request previewed with its digest; then submitted, and followed by its
 * own identity. The five actions are explicit about what they contact and create. Controls on the live run keep request, acknowledgment and
 * observed effect apart. An experiment expands its cases before anything is submitted.
 */
import { esc, icon, btn, field, word, when, pill, toneOf, idOf, jsonHtml } from '../ui.js';
import { worldOf } from '../app.js';
import { submitOf, MODES, expandOf } from '../control.js';
import { stateOf } from '../runs.js';
import { layoutCircuit } from '../../../circuit-maintenance/js/layout.js';
import { drawCircuit } from '../../../circuit-maintenance/js/draw.js';
import { fixtureRunOf } from '../../../circuit-maintenance/js/from-sej.js';
import { fixtureHtmlOf } from '../../../circuit-maintenance/js/sej-strip.js';
import { paintOf } from '../../../coding-agent/js/syntax.js';
import { inspected } from './run.js';
import { repairWorldOf } from '../dock.js';
import GL from '../../data/glyphs.json' with { type: 'json' };

/** @param {any} S @param {any} D @param {any} t */
export function newrunView(S, D, t) {
  const N = D.surface.newrun;
  const W = worldOf(S, D);
  const sub = submitOf(S, t, D, W);
  const out = [`<section class="nr">`];
  // The action, said plainly.
  out.push(`<div class="nr-modes" role="radiogroup" aria-label="${esc(N.modesAria)}">${MODES.map((m) => btn(`mode:${m}`, { mode: m }, `${icon(N.modeGlyphs[m])}<b>${esc(N.modes[m].word)}</b><span>${esc(N.modes[m].does)}</span><em>${esc(N.modes[m].contact)}</em>`, `nr-mode${t.mode === m ? ' on' : ''}`, { role: 'radio', pressed: t.mode === m, off: (m === 'play' || m === 'replay' || m === 'pinned') && !t.source })).join('')}</div>`);
  out.push(`<div class="nr-body"><div class="nr-form">`);
  // Source and capability.
  const caps = D.catalogue;
  const q = String(S.form[`nr:find:${t.id}`] ?? '').toLowerCase();
  const found = q ? caps.filter((/** @type {any} */ c) => c.id.includes(q)).slice(0, 12) : [];
  out.push(`<div class="nr-src">${t.source ? `<span>${esc(N.forkOf)}</span>${idOf(D, t.source, { open: { open: { kind: 'run', run: t.source } }, t: 'nr:source' })}${btn('nr:unsource', { set: { source: null, mode: 'current' } }, icon(GL.close), 'tb icon-only sm', { title: N.clearSource })}` : `<span class="muted">${esc(N.blank)}</span>`}
    <label class="fld"><span>${esc(N.capability)}</span><span class="nr-cap">${sub.cap ? `${icon(GL.cube)}<b>${esc(sub.cap)}</b><em>${esc(word(D, 'newrun.versionIs', { v: sub.version ?? '?', current: sub.current ?? '?' }))}</em>` : `<span class="muted">${esc(N.noCap)}</span>`}</span></label>
    <div class="nr-find">${icon(GL.search)}${field(S, `nr:find:${t.id}`, { hint: word(D, 'newrun.findHint', { n: caps.length }) })}</div>
    ${found.length ? `<div class="nr-found">${found.map((/** @type {any} */ c) => btn(`nr:cap:${c.id}`, { cap: c.id }, `${icon(GL.cube)}<span>${esc(c.id)}</span><em>v${esc(c.version ?? '?')}</em>${c.drawn ? '' : `<i class="tag">${esc(N.notDrawn)}</i>`}`, 'tb sm')).join('')}</div>` : ''}
    <div class="nr-import">${btn('nr:import', { set: { importing: !t.importing } }, `${icon(GL.importRequest)}<span>${esc(N.importRequest)}</span>`, 'link')}${btn('nr:rows', { set: { binding: !t.binding } }, `${icon(GL.bindRows)}<span>${esc(N.bindRows)}</span>`, 'link')}</div>
    ${t.importing ? `<div class="nr-imp">${field(S, `nr:${t.id}`, { area: 4, lang: 'json', D, hint: N.importHint })}</div>` : ''}
    ${t.binding ? `<p class="note tone-cyan">${icon(GL.bind)}${esc(N.bindNote)}</p>` : ''}</div>`);
  // Guided fields and the JSON: one document.
  const given = sub.c?.given?.fields ?? [];
  out.push(`<div class="nr-input"><h4>${icon(GL.input)}${esc(N.input)} <em>${esc(sub.c?.given?.contract ?? '')}</em></h4><div class="nr-guided">${given.map((/** @type {any} */ f) => `<label class="fld"><span>${esc(f.name)}${f.required ? ' *' : ''}</span><code>${esc(f.type)}</code><input data-t="field:${esc(f.name)}" data-form="nrf:${esc(t.id)}:${esc(f.name)}" value="${esc(typeof sub.input?.[f.name] === 'object' && sub.input?.[f.name] != null ? JSON.stringify(sub.input[f.name]) : sub.input?.[f.name] ?? '')}" class="mono" autocomplete="off" spellcheck="false"></label>`).join('') || `<p class="muted">${esc(N.noFields)}</p>`}</div>
    ${field(S, `nr:${t.id}`, { area: 5, lang: 'json', D, hint: '{ }' })}${sub.parseError ? `<p class="note tone-red">${icon(GL.alert)}${esc(sub.parseError)}</p>` : ''}${sub.missing.length ? `<p class="note tone-amber">${icon(GL.alert)}${esc(word(D, 'newrun.missing', { fields: sub.missing.map((/** @type {any} */ f) => f.name).join(', ') }))}</p>` : ''}</div>`);
  // Settings: inherited or overridden, against the source.
  out.push(`<div class="nr-set"><h4>${icon(GL.settings)}${esc(N.settings)}</h4><div class="nr-grid">
    <label class="fld"><span>${esc(N.environment)}</span><input value="${esc(D.fixture.environment)}" disabled></label>
    <label class="fld"><span>${esc(N.model)}</span>${field(S, `nr:model:${t.id}`, { hint: sub.src?.model ?? N.inherited })}</label>
    <label class="fld"><span>${esc(N.kernel)}</span>${field(S, `nr:kernel:${t.id}`, { hint: N.inherited })}</label>
    <label class="fld"><span>${esc(N.harness)}</span>${field(S, `nr:harness:${t.id}`, { hint: N.none })}</label>
    <label class="fld"><span>${esc(N.timeout)}</span>${field(S, `nr:timeout:${t.id}`, { hint: N.noTimeout })}</label>
    <label class="fld"><span>${esc(N.correlation)}</span>${field(S, `nr:corr:${t.id}`, { hint: sub.correlation, mono: true })}</label></div>
    ${Object.keys(sub.bindings).length ? `<div class="nr-bind"><h5>${icon(GL.bindings)}${esc(N.bindings)} <em>${esc(N.bindingsHint)}</em></h5>${Object.entries(sub.bindings).map(([op, m]) => `<label class="sel-l"><code>${esc(op)}</code> <select data-t="nr:bind:${esc(op)}" data-cmd-select="bind:${esc(op)}">${D.fixture.models.map((/** @type {any} */ x) => `<option value="${esc(x.id)}"${x.id === m ? ' selected' : ''}>${esc(x.id)} · ${esc(x.provider)}</option>`).join('')}</select>${sub.overrides[op] ? pill(N.overridden, 'amber') : pill(N.inheritedW, 'plain')}</label>`).join('')}</div>` : ''}
    ${sub.diff.length ? `<table class="grid mini"><thead><tr><th>${esc(N.setting)}</th><th>${esc(N.source)}</th><th>${esc(N.thisRun)}</th><th></th></tr></thead><tbody>${sub.diff.map((/** @type {any} */ d) => `<tr class="${d.changed ? 'chg' : ''}"><td><code>${esc(d.k)}</code></td><td>${d.unknown && d.from == null ? `<span class="muted">${esc(N.unknownHistorical)}</span>` : `<code>${esc(JSON.stringify(d.from))}</code>`}</td><td><code>${esc(JSON.stringify(d.to))}</code></td><td>${d.changed ? pill(N.overridden, 'amber') : pill(N.inheritedW, 'plain')}</td></tr>`).join('')}</tbody></table>` : ''}</div>`);
  out.push(`</div><div class="nr-side">`);
  // Preview: the request exactly, the circuit, the obligations, the evidence to capture.
  out.push(`<h4>${icon(GL.request)}${esc(N.request)} <code title="${esc(sub.digest)}">${esc(sub.digest.slice(0, 19))}</code></h4><pre class="jv mono">${jsonHtml(D, JSON.stringify({ method: 'POST', path: '/runs', body: sub.body }, null, 2))}</pre>`);
  // The run's kernel: the one this form pins, else the one its providers' profiles select, else the first the host keeps.
  const K = D.cm.kernels, pin = String(S.form[`nr:kernel:${t.id}`] ?? '').trim().toLowerCase();
  const pinned = K.kernels.find((/** @type {any} */ k) => pin && (k.id === pin || k.word.toLowerCase() === pin))?.id ?? null;
  if (sub.c) {
    // Every circuit stands the runtime kernel that runs each provider over it.
    const lay = layoutCircuit(sub.c, [], D.cm.look.layout, { edit: false, kernels: K, kernel: pinned ?? (sub.c.providers ?? []).map((/** @type {any} */ p) => K.profiles?.[p.id]?.kernel).find(Boolean) ?? null });
    out.push(`<div class="nr-circuit">${drawCircuit(lay, { D: D.cm, c: sub.c, cap: sub.cap, mini: true })}</div><p class="muted">${esc(word(D, 'newrun.obligations', { ops: (sub.c.operations ?? []).length, providers: (sub.c.providers ?? []).length }))}</p><p class="muted">${icon(GL.captures)}${esc(N.captures)}</p>`);
  }
  // A fork runs first on its source run's fixture, virtually, in the dock's world (js/dock.js), its approved repairs applied, so each provider
  // that is a capability there holds the request it is sent to what it takes: this form's bindings, each call answered from data/forks.json.
  const RW = repairWorldOf(S, D);
  if (sub.c && sub.src && RW[sub.cap]) {
    const ops = inspected(S, D, sub.src.id, S.now).execs[0]?.ops ?? [];
    // Its source is the dock's world's (each step's provider and carrier), with this form's bindings over the providers.
    const source = { ...RW[sub.cap], steps: RW[sub.cap].steps.map((/** @type {any} */ s) => ({ ...s, provider: sub.bindings[s.name] ?? s.provider })) };
    // Its fixture (data/forks.json): each answer as the source run recorded it, or made up for a call that run never made, verbatim. Each
    // call's execution status is the evidence's, shown beside its answer, never written into it.
    const F = D.forks?.forks?.[sub.cap] ?? { answered: {}, fixture: { given: sub.src.input ?? {}, answers: {} } };
    const testified = Object.fromEntries(ops.filter((/** @type {any} */ o) => o.event).map((/** @type {any} */ o) => [o.name, o.event.payload.status]));
    // Resolved through a kernel, as a real run is: the one this form pins, else the one its providers' profiles select, else the first the host keeps.
    const kernel = pinned
      ?? source.steps.map((/** @type {any} */ s) => K.profiles?.[s.provider]?.kernel).find(Boolean);
    // It is a real execution through the kernel, only the providers' answers mocked, and it holds only at a declared outcome: the one the source
    // run's evidence testifies it returned, else the fixture's own. A run caught off a contract never holds; testing takes no refusal as a pass.
    const ended = W.byId.get(sub.src.id)?.outcome?.variant;
    const expect = ended && (source.outcomes ?? []).some((/** @type {any} */ o) => o.id === ended) ? { outcome: ended } : F.fixture.expect;
    const run = fixtureRunOf(source, { label: word(D, 'newrun.fixtureOf', { run: sub.src.id.slice(0, 8) }), given: F.fixture.given, answers: F.fixture.answers ?? {}, expect }, { kernels: K, kernel, world: RW });
    const beside = source.steps.map((/** @type {any} */ s) => `<li><code>${esc(s.name)}</code>${testified[s.name] ? pill(testified[s.name], toneOf(testified[s.name])) : pill(N.notCalled, 'plain')}${F.answered?.[s.name] ? pill(N.answered[F.answered[s.name]], F.answered[s.name] === 'recorded' ? 'cyan' : 'amber') : ''}</li>`).join('');
    out.push(`<div class="nr-fixtures" data-t="nr:fixtures"><h4>${icon(GL.fixture)}${esc(D.cm.fixture.title)}</h4><p class="note tone-cyan" data-t="nr:synthetic">${icon(GL.fixtureSynthetic)}${esc(N.fixtureSynthetic)}</p><h5>${icon(GL.testimony)}${esc(N.testimony)}</h5><ul class="nr-testimony" data-t="nr:testimony">${beside}</ul>${fixtureHtmlOf(run, { D: D.cm, W: D.cm.fixture, paint: (l, x) => paintOf(D, l, x), icon, kernels: K.kernels })}</div>`);
  }
  out.push(`<div class="nr-go">${t.mode === 'play' ? btn('nr:play', { play: true }, `${icon(GL.play)}<span>${esc(N.modes.play.word)}</span>`, 'tb primary', { off: !t.source }) : t.mode === 'replay' ? btn('nr:replay', { replay: true }, `${icon(GL.replay)}<span>${esc(N.modes.replay.word)}</span>`, 'tb primary', { off: !t.source }) : btn('nr:submit', { submit: true }, `${icon(GL.modes)}<span>${esc(N.modes[t.mode].word)}</span>`, 'tb primary', { off: !sub.cap || !!sub.parseError, key: 'Ctrl+Enter' })}
    <label class="chk" data-t="nr:lose-l">${btn('nr:lose', { lose: !t.lose }, icon(t.lose ? GL.check : GL.remove), `ck-b${t.lose ? ' on' : ''}`, { pressed: !!t.lose, title: N.loseTitle })}<span>${esc(N.lose)}</span></label>
    ${btn('nr:new-id', { newIdentity: true }, `${icon(GL.add)}<span>${esc(N.newIdentity)}</span>`, 'tb sm', { title: N.newIdentityTitle })}
    ${field(S, `nr:recipe:${t.id}`, { hint: N.recipeHint, cls: 'cohort-f' })}${btn('nr:recipe', { saveRecipe: true }, `${icon(GL.saveRecipe)}<span>${esc(N.saveRecipe)}</span>`, 'tb sm')}
    ${btn('nr:exp', { experiment: { preview: true } }, `${icon(GL.experiment)}<span>${esc(N.experiment)}</span>`, 'tb sm')}</div>`);
  out.push(`</div></div>`);
  if (t.replay) out.push(replayOfView(S, D, t));
  if (t.submitted.length) out.push(submissionsOf(S, D, t, W));
  if (t.view === 'experiment' && t.exp) out.push(experimentOf(S, D, t, W));
  out.push('</section>');
  return { html: out.join(''), rows: t.submitted.length ? word(D, 'newrun.statusRows', { n: t.submitted.length }) : null, complete: null };
}

/** What a replay found: each step's retained material, or the dependency it lacks; no provider contacted. @param {any} S @param {any} D @param {any} t */
function replayOfView(S, D, t) {
  const N = D.surface.newrun, R = t.replay;
  return `<div class="nr-replay"><h4>${icon(GL.replayH)}${esc(N.replayH)} <code>${esc(R.id)}</code> ${pill(R.missing.length ? N.replayIncomplete : N.replayWhole, R.missing.length ? 'amber' : 'green')} ${pill(N.noContact, 'cyan')}</h4><table class="grid mini"><thead><tr><th>${esc(N.step)}</th><th>${esc(N.needs)}</th><th>${esc(N.retained)}</th></tr></thead><tbody>${R.steps.slice(0, 40).map((/** @type {any} */ s) => `<tr><td style="padding-left:${8 + s.depth * 14}px"><code>${esc(s.exec)}.${esc(s.op)}</code></td><td>${esc(s.needs)}</td><td>${s.held ? pill(N.held, 'green') : pill(word(D, 'newrun.missingDep', { cursor: s.cursor }), 'red')}</td></tr>`).join('')}</tbody></table></div>`;
}

/** Each submission followed by its own identity: request, response, run, and recovery; controls on the live one. @param {any} S @param {any} D @param {any} t @param {any} W */
function submissionsOf(S, D, t, W) {
  const N = D.surface.newrun;
  const rows = t.submitted.map((/** @type {any} */ s) => {
    const run = s.run ? W.byId.get(s.run) : null;
    const st = run ? stateOf(run, S.now) : null;
    return `<tr><td>${s.n}</td><td><code title="${esc(s.request)}">${esc(s.request.slice(0, 8))}</code></td><td><code>${esc(s.correlation)}</code></td><td><code title="${esc(s.idempotency)}">${esc(s.idempotency.slice(0, 8))}</code></td><td>${when(D, S, s.requested, { short: true })}</td>
      <td>${pill(N.responses[s.response], s.response === 'admitted' ? 'green' : s.response === 'refused' ? 'red' : 'amber')}${s.deduplicated ? pill(N.deduplicated, 'cyan') : ''}${s.refusal ? `<code>${esc(s.refusal.code)}</code> <em>${esc(s.refusal.fields.join(', '))}</em>` : ''}</td>
      <td>${s.run ? `${idOf(D, s.run, { open: { openRun: s.run }, t: `nr:run:${s.n}` })} ${pill(D.surface.words[st] ?? st ?? '', toneOf(st))}` : s.response === 'uncertain' ? `<span class="muted">${esc(N.unknownRun)}</span> ${btn('nr:recover', { recover: true }, `${icon(GL.recover)}<span>${esc(N.recover)}</span>`, 'tb sm primary')}` : `<span class="muted">${esc(N.noRun)}</span>`}${s.recovered ? `<em class="rec">${esc(word(D, 'newrun.recovered', { by: s.recovered.by, proc: s.recovered.procedure }))}</em>` : ''}</td>
      <td>${s.lineage ? esc(Object.entries(s.lineage).map(([k, v]) => `${k} ${String(v).slice(0, 8)}`).join(' ')) : ''}</td></tr>`;
  }).join('');
  const live = [...t.submitted].reverse().find((/** @type {any} */ s) => s.run);
  const lr = live ? W.byId.get(live.run) : null;
  const lst = lr ? stateOf(lr, S.now) : null;
  const controls = ['cancel', 'stop', 'pause', 'resume', 'retry', 'checkpoint'].map((k) => btn(`ctl:${k}`, { control: { cmd: k } }, `${icon(N.controlGlyphs[k])}<span>${esc(N.controls[k])}</span>`, 'tb sm', { off: !lr || (lst !== 'active' && k !== 'retry' && k !== 'checkpoint') || (k === 'resume' && lr.pausedAt == null) || (k === 'pause' && lr.pausedAt != null) })).join('');
  const recs = (t.controls ?? []).map((/** @type {any} */ c) => `<tr><td>${esc(N.controls[c.cmd])}</td><td>${when(D, S, c.requested, { short: true })}</td><td>${when(D, S, c.acknowledged, { short: true })}</td><td>${c.observed != null ? when(D, S, c.observed, { short: true }) : `<span class="muted">${esc(N.notYet)}</span>`}</td><td>${esc(N.effects[c.effect] ?? c.effect ?? '')}${c.made ? ` ${idOf(D, c.made, { open: { openRun: c.made }, t: `nr:made:${c.made.slice(0, 8)}` })}` : ''}</td></tr>`).join('');
  return `<div class="nr-subs"><h4>${icon(GL.submissions)}${esc(N.submissions)}</h4><table class="grid mini"><thead><tr><th>#</th><th>${esc(N.requestId)}</th><th>${esc(N.correlation)}</th><th>${esc(N.idempotency)}</th><th>${esc(N.requested)}</th><th>${esc(N.response)}</th><th>${esc(N.run)}</th><th>${esc(N.lineage)}</th></tr></thead><tbody>${rows}</tbody></table>
    ${lr ? `<div class="nr-ctl"><span>${esc(word(D, 'newrun.controlling', { run: lr.id.slice(0, 8) }))}</span>${controls}${t.within ? btn('nr:compare', { open: { kind: 'compare', runs: [...t.within.runs.filter((/** @type {string} */ x) => x !== lr.id), lr.id], baseline: t.within.baseline } }, `${icon(GL.comparison)}<span>${esc(word(D, 'newrun.backToCompare', { n: t.within.runs.length + 1 }))}</span>`, 'tb sm primary') : btn('nr:compare', { open: { kind: 'compare', runs: [t.source, lr.id].filter(Boolean), baseline: t.source } }, `${icon(GL.compareSource)}<span>${esc(N.compareSource)}</span>`, 'tb sm', { off: !t.source })}</div>` : ''}
    ${recs ? `<table class="grid mini"><thead><tr><th>${esc(N.command)}</th><th>${esc(N.requestedW)}</th><th>${esc(N.acknowledged)}</th><th>${esc(N.observed)}</th><th>${esc(N.effect)}</th></tr></thead><tbody>${recs}</tbody></table>` : ''}</div>`;
}

/** An experiment expanded before anything is submitted, then each admission tracked. @param {any} S @param {any} D @param {any} t @param {any} W */
function experimentOf(S, D, t, W) {
  const N = D.surface.newrun.exp;
  const E = expandOf(S, t, D, W);
  return `<div class="nr-exp"><h4>${icon(GL.h)}${esc(N.h)}</h4><div class="nr-grid">
    <label class="fld"><span>${esc(N.cases)}</span>${field(S, `nr:cases:${t.id}`, { hint: N.casesHint })}</label>
    <label class="fld"><span>${esc(N.vary)}</span>${field(S, `nr:vary:${t.id}`, { hint: N.varyHint })}</label>
    <label class="fld"><span>${esc(N.reps)}</span>${field(S, `nr:reps:${t.id}`, { hint: '1' })}</label>
    <label class="fld"><span>${esc(N.concurrency)}</span>${field(S, `nr:conc:${t.id}`, { hint: '2' })}</label>
    <label class="fld"><span>${esc(N.order)}</span>${field(S, `nr:order:${t.id}`, { hint: N.orderHint })}</label>
    <label class="fld"><span>${esc(N.stop)}</span>${field(S, `nr:stop:${t.id}`, { hint: N.stopHint })}</label></div>
    <p><b>${esc(word(D, 'newrun.exp.expanded', { n: E.requests.length, cases: E.cases, variations: E.variations, reps: E.reps }))}</b></p>
    <table class="grid mini"><thead><tr><th>#</th><th>${esc(N.input)}</th><th>${esc(N.model)}</th><th>${esc(N.rep)}</th><th>${esc(N.result)}</th></tr></thead><tbody>${E.requests.map((/** @type {any} */ r, /** @type {number} */ i) => { const id = t.exp?.made?.[i]; const run = id ? W.byId.get(id) : null; const st = run ? stateOf(run, S.now) : null; return `<tr><td>${i + 1}</td><td><code>${esc(JSON.stringify(r.input))}</code></td><td>${esc(r.model ?? '—')}</td><td>${r.rep}</td><td>${id ? `${idOf(D, id, { open: { openRun: id }, t: `exp:run:${i}` })} ${pill(D.surface.words[st] ?? st ?? '', toneOf(st))}` : `<span class="muted">${esc(N.notSubmitted)}</span>`}</td></tr>`; }).join('')}</tbody></table>
    <div class="nr-go">${btn('exp:run', { experiment: { run: true } }, `${icon(GL.play)}<span>${esc(word(D, 'newrun.exp.submitAll', { n: E.requests.length }))}</span>`, 'tb primary')}${t.exp?.made?.length ? btn('exp:analyze', { open: { kind: 'compare', runs: t.exp.made.filter(Boolean).slice(0, 12) } }, `${icon(GL.compare)}<span>${esc(N.compare)}</span>`, 'tb') : ''}</div></div>`;
}
