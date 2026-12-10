import { replay, compare, digest, short, problems, declaration } from './model.js';
import validate from './validate.js';
const [D, sprite] = await Promise.all([
  fetch('bundle.json').then((r) => r.json()),
  fetch('icons.svg').then((r) => r.text()),
]);
document.querySelector('#sprite').innerHTML = sprite;
const root = document.documentElement,
  app = document.querySelector('#app'),
  dialog = document.querySelector('dialog'),
  tip = document.querySelector('#tip');
const review = document.body.dataset.page === 'index',
  q = new URLSearchParams(location.search);
root.dataset.theme = (q.get('theme') ?? localStorage.getItem('cm-theme')) === 'light' ? 'light' : 'dark';
for (const [k, v] of Object.entries(D.look.tones)) root.style.setProperty('--' + k + 'Tone', 'var(--' + v + ')');
const esc = (x) =>
  String(x ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const byId = (id) => D.scenes.find((s) => s.id === id),
  stage = (id) => D.stages.find((t) => t.id === id);
const icon = (k) => `<svg class="ico" aria-hidden="true"><use href="#i-${D.icons[k] ?? k}"/></svg>`;
const btn = (key, label, glyph = '', cls = '', hint = label, disabled = false) =>
  `<button type="button" class="${cls}" data-t="${esc(key)}" data-tip="${esc(hint)}" aria-label="${esc(label)}" ${disabled ? 'disabled' : ''}>${glyph ? icon(glyph) : ''}<span>${esc(label)}</span></button>`;
const small = (key, label, glyph, disabled = false) => btn(key, label, glyph, 'square', label, disabled);
const link = (url, label, glyph = '', cls = '', hint = label) =>
  `<a class="${cls}" href="${esc(url)}" data-tip="${esc(hint)}">${glyph ? icon(glyph) : ''}${esc(label)}</a>`;
const facts = (o) =>
  `<dl>${Object.entries(o)
    .map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`)
    .join('')}</dl>`;
const stamp = (text, tone = 'wait') => `<span class="stamp ${tone}">${esc(text)}</span>`;
const address = (s, at = 0, extra = '') =>
  'prototype.html?scene=' + s.id + '&at=' + at + '&play=0&theme=' + root.dataset.theme + extra;
const jump = (id, action) => {
  const s = byId(id);
  return address(s, s.steps.findIndex((b) => b.id === action) + 1);
};
const addr = (s, b) => s.steps.indexOf(b) + 1;
let scene = byId(q.get('scene')) ?? D.scenes[0],
  at = Math.min(scene.steps.length, Math.max(0, parseInt(q.get('at')) || 0));
let playing = !review && q.has('scene') && q.get('play') !== '0' && q.get('guided') !== '1',
  guided = q.get('guided') === '1',
  narrow = q.get('narrow') === '1',
  captions = localStorage.getItem('cf-captions') !== 'off',
  speed = 1,
  timer,
  tab = 'work',
  filter = '',
  draft;
const state = () => replay(D, scene, at);
const theme = () =>
  small('theme', 'Switch to ' + (root.dataset.theme === 'dark' ? 'light' : 'dark') + ' mode', 'theme');
function header() {
  return `<header class="bar"><a class="brand" href="index.html" data-tip="Open the foundation review">${icon('brand')}SideFX</a><span class="slash">/</span><span class="crumb">API catalogue</span><span class="slash">/</span><strong>Capability foundation</strong>${stamp('Design simulation')}<div class="grow"></div>${review ? link(address(D.scenes[0]), 'Open workspace', 'open', 'primary') : small('find', 'Find a scene or step · Ctrl K', 'search') + small('share', 'Copy this screen address', 'copy') + small('size', narrow ? 'Use full width' : 'Preview phone width', narrow ? 'wide' : 'phone')}${theme()}</header>`;
}
function ledger(s, v, preview = false) {
  return `<div class="proofs">${D.proofs
    .map((p) => {
      const r = v.proof[p.id],
        why = r ? r.ref + ' · ' + r.title : stage(p.stage).need;
      return `<button data-t="proof:${p.id}" data-tip="${esc(why)}" class="proof ${r ? 'proved' : ''}">${icon(p.icon)}<span>${p.id}<small>${esc(p.scope)}</small></span><b>${r ? (r.n ? 'R' + String(r.n).padStart(2, '0') : 'Prior') : v.last?.stage === p.stage && v.last.state === 'warn' ? 'Held' : 'Unproven'}</b>${icon(r ? 'ok' : 'wait')}</button>`;
    })
    .join('')}</div>`;
}
function flow(d) {
  return `<div class="flow">${['input', 'event', 'output'].map((k) => `<button data-t="document" class="${k}" data-tip="${esc(k === 'event' ? d.when : d[k] + ' · ' + d.intent)}">${icon(k)}<span><small>${k === 'output' ? 'Outcome' : k}</small>${esc(d[k])}</span></button>`).join(icon('forward'))}</div>`;
}
function record(s, v) {
  const b = v.last,
    t = stage(b?.stage ?? v.next.stage);
  return `<article class="record ${b?.state === 'warn' ? 'attention' : ''}"><div class="eyebrow">${icon(t.icon)}${esc(b?.stage ?? 'Original request')}<div class="grow"></div>${stamp(!b ? 'Retained' : v.done ? 'Fulfilled' : b.state === 'warn' ? 'Needs attention' : 'Recorded', !b ? 'current' : b.state)}</div>
 <h2>${esc(b?.title ?? s.title)}</h2><p>${esc(b?.detail ?? s.promise)}</p>
 ${facts(b?.facts ?? { Request: s.request, Caller: s.audience, Criterion: v.doc.intent, Example: v.doc.vectors[0].given, Expected: v.doc.vectors[0].expect })}
 ${b?.establish === 'Verify' ? matrix(s) : ''}<div class="row bottom">${b ? btn('receipt:' + b.n, 'Inspect ' + b.ref, 'proof', 'quiet') : btn('request', 'Inspect the promise', 'target', 'quiet')}${b?.stage === 'Verify' ? btn('vectors', 'Compare observations', 'compare', 'quiet') : ''}</div></article>`;
}
function matrix(s) {
  return (
    '<div class="tableWrap"><table><caption>Independent observations</caption><thead><tr><th>Profile</th><th>Input</th><th>Expected</th><th>Observed</th></tr></thead><tbody>' +
    compare(s)
      .map(
        (t) =>
          '<tr><td>' +
          esc(t.language) +
          '</td><td>' +
          esc(t.given) +
          '</td><td>' +
          esc(t.expect) +
          '</td><td class="' +
          (t.passed ? 'ok' : 'warn') +
          '">' +
          esc(t.observation?.actual ?? 'Missing') +
          '</td></tr>',
      )
      .join('') +
    '</tbody></table></div>'
  );
}
function timeline(s, v) {
  return `<nav class="timeline" aria-label="Flight steps">${s.steps.map((b, i) => `<button data-t="jump:${i + 1}" class="${i < v.at ? (b.state === 'warn' ? 'warn' : 'ok') : 'wait'} ${i + 1 === v.at ? 'here' : ''}" data-tip="${i + 1} · ${esc(b.stage)} · ${esc(b.action)}" aria-label="Step ${i + 1}, ${esc(b.action)}" ${i + 1 === v.at ? 'aria-current="step"' : ''}>${icon(stage(b.stage).icon)}</button>`).join('')}</nav>`;
}
function panel(s, v, preview = false) {
  const b = v.last,
    n = v.next,
    d = v.doc;
  return `<div class="mainhead"><div class="row">${stamp(s.request, 'current')}<span class="mono">${esc(d.id)} · r${v.revision}</span></div><h1>${esc(s.title)}</h1><p>${esc(s.promise)}</p></div>
 ${timeline(s, v)}
 <div class="tabs">${[
   ['work', 'Decision'],
   ['declaration', 'Declaration'],
   ['history', 'Receipts'],
   ['coverage', 'Lifecycle'],
   ['bindings', 'Foundations'],
 ]
   .map(([k, t]) => btn('tab:' + k, t, '', tab === k || (preview && k === 'work') ? 'chosen' : ''))
   .join('')}</div>
 ${preview || tab === 'work' ? record(s, v) : tab === 'declaration' ? documentView(s, v) : tab === 'history' ? historyView(v) : tab === 'coverage' ? coverage(s, v) : needsView(s, v)}
 <section class="next"><div><small>${n ? 'Next action · ' + esc(n.stage) : 'Request closed'}</small><strong>${esc(n ? (n.decision?.question ?? stage(n.stage).title) : 'All original obligations have evidence')}</strong></div>${n ? btn('act', n.action, stage(n.stage).icon, 'primary', stage(n.stage).need) : btn('tab:history', 'Review receipts', 'proof', 'primary')}</section>
 ${!preview && tab === 'work' ? flow(d) : ''}`;
}
function historyView(v) {
  return `<section class="sheet"><div class="row"><h2>Flight F${scene.request.slice(1)}</h2>${btn('evidence', 'Save evidence', 'download')}</div><p>Each observation stays with the revision that produced it.</p>${
    [...v.history]
      .reverse()
      .map((b) =>
        btn(
          'receipt:' + b.n + ':' + b.stage,
          b.ref + ' · r' + b.revision + ' · ' + b.title,
          stage(b.stage).icon,
          'line ' + b.state,
          b.detail,
        ),
      )
      .join('') || '<p>No actions yet. The original request is retained.</p>'
  }</section>`;
}
function documentView(s, v) {
  const d = v.doc;
  return `<section class="sheet"><div class="row"><h2>${esc(d.id)}</h2>${stamp('r' + v.revision, 'current')}</div>${flow(d)}${facts({ Intent: d.intent, Condition: d.when, Effect: d.effect, Languages: d.profiles.join(' · '), 'Expected parent': 'r' + d.parent, Digest: v.digest })}<h3>Member bindings</h3>${d.steps.map((p, i) => btn('member:' + i, p.member + ' · ' + p.input + ' → ' + p.output, 'binding', 'line')).join('')}<div class="row bottom">${btn('edit', 'Try a revision', 'edit') + btn('vectors', 'Examples', 'fixture') + btn('download', 'Save declaration', 'download') + btn('trials', 'Trial revisions', 'history')}</div></section>`;
}
function coverage(s, v) {
  return (
    '<section class="sheet"><h2>Evidence across the lifecycle</h2><p>Select a stage to inspect its responsibilities, rules and receipts. A reused revision can bring earlier proof into a new request.</p>' +
    D.stages
      .map((t) => {
        const receipts = v.history.filter((r) => r.stage === t.id),
          last = receipts.at(-1),
          planned = s.steps.some((b) => b.stage === t.id);
        const label = last
          ? last.state === 'warn'
            ? 'Needs attention'
            : last.n
              ? 'Recorded'
              : 'Prior proof'
          : planned
            ? 'Ahead'
            : 'Outside this flight';
        return btn('stage:' + t.id, t.id + ' · ' + label, t.icon, 'line ' + (last?.state ?? 'wait'), t.need);
      })
      .join('') +
    '</section>'
  );
}
function matrixOfUses() {
  const cell = (s, n) => {
    const candidates = s.steps.filter((b) => n.stages.includes(b.stage) && (!n.only || n.only.includes(s.id)));
    const b = candidates.find((x) => x.state === 'warn') ?? candidates[0];
    return b
      ? '<td>' +
          link(address(s, addr(s, b)), n.name, n.icon, 'matrixLink', s.title + ' · ' + b.action + ' · ' + b.title) +
          '</td>'
      : '<td aria-label="Outside this scene">—</td>';
  };
  return (
    '<div class="tableWrap coverage"><table><caption>Where each responsibility is exercised</caption><thead><tr><th scope="col">Use case</th>' +
    D.needs.map((n) => '<th scope="col">' + esc(n.name) + '</th>').join('') +
    '</tr></thead><tbody>' +
    D.scenes
      .map(
        (s) =>
          '<tr><th scope="row">' +
          link(address(s), s.title, '', 'quiet') +
          '</th>' +
          D.needs.map((n) => cell(s, n)).join('') +
          '</tr>',
      )
      .join('') +
    '</tbody></table></div>'
  );
}
function foundationRows() {
  return D.needs
    .map(
      (n, i) =>
        '<article class="responsibility">' +
        btn('need:' + i, n.name, n.icon, 'line', n.need) +
        '<div><strong>' +
        esc(n.surface) +
        '</strong><p>' +
        esc(n.accept) +
        '</p></div>' +
        link(address(byId(n.example), byId(n.example).focus), 'Inspect', 'open', 'quiet', n.repair) +
        '</article>',
    )
    .join('');
}
function needsView(s, v) {
  const used = new Set(s.steps.map((b) => b.stage));
  return `<section class="sheet"><h2>What this flight needs</h2><p>Inspect each responsibility and the steps that use it. Several declarations can supply one responsibility.</p>${D.needs
    .filter((n) => (!n.only || n.only.includes(s.id)) && n.stages.some((t) => used.has(t)))
    .map((n) => btn('need:' + D.needs.indexOf(n), n.name, n.icon, 'line', n.need))
    .join('')}</section>`;
}
function aside(s, v) {
  return `<aside class="inspector"><div class="row"><h3>Readiness</h3>${stamp(Object.keys(v.proof).length + ' / ' + D.proofs.length, 'current')}</div><p>Open a claim to inspect its proof.</p>${ledger(s, v)}<h3>Revision basis</h3>${facts({ Candidate: 'r' + v.revision, Selected: 'r' + v.selected, Caller: s.audience })}${btn('basis', short(v.digest) + '…', 'pin', 'line mono', 'Compare revisions and inspect the full candidate digest') + btn('request', 'Original request', 'target', 'line')}</aside>`;
}
function sceneList() {
  const matches = D.scenes.filter((s) =>
    (s.title + ' ' + s.promise + ' ' + s.group + ' ' + s.declaration.id).toLowerCase().includes(filter.toLowerCase()),
  );
  return (
    matches
      .map(
        (s) =>
          `<button data-t="scene:${s.id}" class="case ${s === scene ? 'active' : ''}" data-tip="${esc(s.promise)}">${icon(s.icon)}<span>${esc(s.title)}<small>${s.group} · ${s.steps.length} steps</small></span></button>`,
      )
      .join('') || '<p>No matching scenes. Try a capability name.</p>'
  );
}
function player(v) {
  return `<footer>${captions ? `<div class="caption"><b>${guided ? 'Your move' : 'Scene guide'}</b> ${esc(v.next ? (guided ? 'Choose “' + v.next.action + '”. ' : '') + stage(v.next.stage).need : 'Open any receipt or replay the scene from the beginning.')}</div>` : ''}
 <div class="controls">${small('restart', 'Restart scene', 'restart') + small('prev', 'Previous step', 'prev', !at) + small('play', playing ? 'Pause' : 'Play', playing ? 'pause' : 'play') + small('next', 'Next step', 'next', v.done)}<span class="counter">${at} / ${scene.steps.length}</span><input aria-label="Scene position" type="range" min="0" max="${scene.steps.length}" value="${at}"><select aria-label="Playback speed">${[0.5, 1, 2, 4].map((x) => `<option ${x === speed ? 'selected' : ''}>${x}×</option>`).join('')}</select>${btn('guide', guided ? 'Guided' : 'Guide', 'guide', guided ? 'chosen' : '') + small('captions', captions ? 'Hide captions' : 'Show captions', captions ? 'hide' : 'theme') + small('keys', 'Keyboard shortcuts', 'keyboard')}</div></footer>`;
}
function workspace() {
  let v = state();
  return `<div class="workspace ${narrow ? 'narrow' : ''} ${guided ? 'guided' : ''}"><div class="mobile">${btn('find', 'Scenes', 'menu') + btn('claims', 'Readiness', 'proof')}</div><div class="columns"><aside class="rail"><h3>Use cases</h3><input type="search" placeholder="Find a use case" aria-label="Filter use cases" value="${esc(filter)}"><div id="cases">${sceneList()}</div></aside><main class="canvas">${panel(scene, v)}</main>${aside(scene, v)}</div>${player(v)}</div>`;
}
function reviewPage() {
  const demo = byId('delivery'),
    v = replay(D, demo, demo.focus);
  const shots = D.screens
    .map((x) => {
      const s = byId(x.scene),
        b = s.steps.find((b) => b.id === x.beat),
        r = replay(D, s, addr(s, b));
      return `<article class="shot"><div class="frame" inert><div class="mini"><div>${panel(s, r, true)}</div>${aside(s, r)}</div></div><a class="stretch" href="${jump(x.scene, x.beat)}"><small>${esc(b.stage)} · step ${r.at}</small><h3>${esc(x.title)} ${icon('open')}</h3>${esc(x.note)}</a></article>`;
    })
    .join('');
  return `<main class="review"><section class="hero"><div><div class="eyebrow cyan">${icon('layers')}Capability lifecycle</div><h1>What proves a capability is ready?</h1><p>Follow one request from discovery to delivery. Inspect the declaration, the authority behind each effect and the evidence that closes the request.</p><div class="row">${link(address(D.scenes[0]) + '&guided=1', 'Walk through a build', 'guide', 'primary') + link('#scenes', 'Browse use cases', 'catalog')}</div></div>
 <article class="sample"><div class="row">${icon(demo.icon)}<strong>Dividend coverage</strong>${stamp('Delivery held', 'warn')}</div><p>The calculation passed. The analyst still cannot open the report.</p><div class="sampleProof">${D.proofs.map((p) => link(address(demo, v.at, '&proof=' + p.id), v.proof[p.id] ? p.id : p.id + ' · held', v.proof[p.id] ? 'ok' : 'warn', v.proof[p.id] ? 'ok' : 'warn', stage(p.stage).need)).join('')}</div>${link(address(demo, v.at), 'Inspect the access refusal', 'open', 'quiet')}</article></section>
 <nav class="sections">${[
   ['scenes', 'Use cases', D.scenes.length],
   ['screens', 'Screens', D.screens.length],
   ['needs', 'Foundations', D.needs.length],
   ['rules', 'Invariants', D.invariants.length],
 ]
   .map(([id, t, n]) => link('#' + id, t + '  ·  ' + n))
   .join('')}</nav>
 <section id="scenes"><div class="eyebrow">01 / Scenes</div><h2>Work through a request</h2><p>Play the whole scene, take the controls or open the decision where the outcome changes. Every example runs in this design only.</p><div class="filters">${['All', ...new Set(D.scenes.map((s) => s.group))].map((g) => btn('filter:' + g, g, '', g === 'All' ? 'chosen' : '')).join('')}</div><div class="grid">${D.scenes.map((s, i) => `<article class="tile" data-group="${s.group}"><div class="row"><span class="badge">${icon(s.icon)}</span><small>${s.group} / ${String(i + 1).padStart(2, '0')}</small><span class="grow"></span><small>${s.steps.length} steps</small></div><h3>${esc(s.title)}</h3><p>${esc(s.promise)}</p>${link(address(s, s.focus), s.steps[s.focus - 1].title, 'forward', 'turn')}<div class="row">${link(address(s).replace('play=0', 'play=1'), 'Play', 'play') + link(address(s) + '&guided=1', 'Do it yourself', 'guide')}</div></article>`).join('')}</div></section>
 <section id="screens"><div class="eyebrow">02 / Screens</div><h2>Inspect a moment</h2><p>Each screen opens at its exact step. Move back to inspect the cause or forward to see the repair.</p><div class="grid shots">${shots}</div></section>
 <section id="needs"><div class="eyebrow">03 / Implementation</div><h2>What the screens require</h2><p>These responsibilities can be composed from several declarations. Follow each one to the decisions and evidence the implementation must expose.</p>${matrixOfUses()}${foundationRows()}<h3 class="owners">Where each responsibility belongs</h3>${facts(D.owners)}</section>
 <section id="rules"><div class="eyebrow">04 / Acceptance</div><h2>What must hold across revisions</h2>${D.invariants
   .map((x) => {
     const s = D.scenes.find((s) => s.steps.some((b) => b.stage === x.stage)),
       b = s.steps.find((b) => b.stage === x.stage);
     return `<div class="rule">${link(address(s, addr(s, b)), x.name, stage(x.stage).icon, 'quiet', x.stage)}<span>${esc(x.rule)}</span></div>`;
   })
   .join('')}</section></main>`;
}
function modal(title, html) {
  playing = false;
  clearTimeout(timer);
  tip.hidden = true;
  document.body.append(tip);
  dialog.innerHTML = `<div class="dialogHead"><h2 id="dialogTitle">${esc(title)}</h2>${small('close', 'Close', 'close')}</div><div class="dialogBody">${html}</div>`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function receiptView(r) {
  const doc = declaration(scene, r.revision);
  const prior = state()
    .history.filter((x) => x.n && x.n < r.n)
    .at(-1);
  modal(
    r.title,
    `<p>${esc(r.detail)}</p>${facts(r.facts)}<h3>Trace this observation</h3>${facts({ Receipt: r.ref, Flight: r.flight, Request: scene.request, Caller: r.actor, Stage: r.stage, Basis: doc.id + ' r' + r.revision, Digest: r.digest })}<div class="row bottom">${prior ? btn('receipt:' + prior.n, 'Previous receipt', 'prev') : ''}${r.n ? btn('jump:' + r.n, 'Open this step', 'open') : ''}${btn('request', 'Original request', 'target')}</div>`,
  );
}
function find() {
  modal(
    'Find a scene or step',
    '<input type="search" aria-label="Find a scene or step" placeholder="Search requests, actions and outcomes"><div id="results"></div>',
  );
  search('');
  dialog.querySelector('input').focus();
}
function search(value) {
  const match = (x) => x.toLowerCase().includes(value.trim().toLowerCase());
  dialog.querySelector('#results').innerHTML =
    D.scenes
      .map(
        (s) =>
          (match(s.title + ' ' + s.promise + ' ' + s.declaration.id)
            ? btn('scene:' + s.id, s.title, s.icon, 'line')
            : '') +
          (value
            ? s.steps
                .filter((b) => match(b.stage + ' ' + b.title + ' ' + b.action))
                .map((b) =>
                  btn('open:' + s.id + ':' + addr(s, b), s.request + ' · ' + b.title, stage(b.stage).icon, 'line'),
                )
                .join('')
            : ''),
      )
      .join('') || '<p>No matches.</p>';
}
function show(key) {
  const [k, arg, part] = key.split(':'),
    v = state(),
    d = v.doc;
  if (k === 'find') return find();
  if (k === 'claims') return modal('Readiness', aside(scene, v));
  if (k === 'proof') {
    const p = D.proofs.find((p) => p.id === arg),
      r = v.proof[arg];
    if (r) return receiptView(r);
    return modal(
      arg + ' · unproven',
      `<p>${esc(stage(p.stage).need)}</p>${v.last?.state === 'warn' && v.last.stage === p.stage ? facts(v.last.facts) : ''}${btn(
        'jump:' +
          addr(
            scene,
            scene.steps.find((b) => b.establish === p.stage),
          ),
        'Preview the proof in this scene',
        'open',
      )}`,
    );
  }
  if (k === 'receipt') return receiptView(v.history.find((b) => b.n === +arg && (!part || b.stage === part)));
  if (k === 'request')
    return modal(
      scene.request + ' · Original promise',
      facts({
        Request: scene.promise,
        Recipient: scene.audience,
        Feature: d.id,
        Scenario: d.scenario,
        Criterion: d.intent,
        Given: d.vectors[0].given,
        When: d.event,
        Then: d.vectors[0].expect,
        Delivery: v.done ? 'Recipient read confirmed' : 'Awaiting recipient evidence',
      }),
    );
  if (k === 'document') return modal('Declaration', documentView(scene, v));
  if (k === 'member') {
    const m = d.steps[+arg];
    return modal(
      m.member,
      facts({
        Input: m.input,
        Output: m.output,
        Binding: d.edges[+arg],
        Next: d.edges[+arg + 1],
        Profiles: d.profiles.join(' · '),
        Condition: d.when,
      }),
    );
  }
  if (k === 'basis')
    return modal(
      'Revision history',
      facts({
        Candidate: 'r' + v.revision,
        'Expected parent': 'r' + d.parent,
        Selected: 'r' + v.selected,
        Digest: v.digest,
      }) +
        Object.keys(scene.bases ?? {})
          .filter((r) => Number(r) < v.revision)
          .map((r) => {
            const old = declaration(scene, +r);
            return (
              '<h3>Changes since the previous candidate</h3>' +
              facts({
                'Earlier digest': digest(old),
                'Previous bindings': old.steps.map((m) => m.member).join(' → '),
                'Current bindings': d.steps.map((m) => m.member).join(' → '),
                'New basis': 'r' + d.parent + ' · earlier qualification stays with its original digest',
              })
            );
          })
          .join('') +
        historyView(v),
    );
  if (k === 'vectors')
    return modal(
      'Scenario observations',
      compare(scene)
        .map(
          (t) =>
            '<h3>' +
            esc(t.language) +
            '</h3>' +
            facts({
              Given: t.given,
              Expected: t.expect,
              ...(v.proof.Verified
                ? { Observed: t.observation.actual, Source: t.observation.source, Result: t.passed ? 'Pass' : 'Fail' }
                : { Observed: 'Awaiting qualification' }),
            }),
        )
        .join('') +
        (v.proof.Verified ? btn('receipt:' + v.proof.Verified.n, 'Open verification receipt', 'proof') : ''),
    );
  if (k === 'stage') {
    const t = stage(arg),
      seen = v.history.filter((b) => b.stage === arg);
    return modal(
      t.id + ' · ' + t.title,
      '<p>' +
        esc(t.need) +
        '</p>' +
        D.invariants
          .filter((x) => x.stage === arg)
          .map((x) => facts({ [x.name]: x.rule }))
          .join('') +
        '<h3>Evidence in this flight</h3>' +
        (seen.map((b) => btn('receipt:' + b.n + ':' + b.stage, b.ref + ' · ' + b.title, 'proof', 'line')).join('') ||
          '<p>No receipt at this step.</p>') +
        '<h3>Reusable responsibilities</h3>' +
        D.needs
          .filter((n) => (!n.only || n.only.includes(scene.id)) && n.stages.includes(arg))
          .map((n) => btn('need:' + D.needs.indexOf(n), n.name, n.icon, 'line'))
          .join(''),
    );
  }
  if (k === 'need') {
    const n = D.needs[+arg];
    return modal(
      n.name,
      `<p>${esc(n.need)}</p>${facts({ 'Inspect in': n.surface, 'First responsibility': n.first, Then: n.second, Input: n.input, Output: n.output, Effects: n.effect, 'If it fails': n.repair, Acceptance: n.accept })}<div class="row bottom">${link(address(byId(n.example), byId(n.example).focus), 'Open the worked decision', 'open', 'primary')}</div><h3>Used by</h3>${n.stages
        .map(
          (t) =>
            `<h3>${esc(stage(t).title)}</h3><p>${esc(stage(t).need)}</p>${D.scenes
              .filter((s) => (!n.only || n.only.includes(s.id)) && s.steps.some((b) => b.stage === t))
              .map((s) => {
                let b = s.steps.find((b) => b.stage === t && b.state === 'warn') ?? s.steps.find((b) => b.stage === t);
                return link(address(s, addr(s, b)), s.title, s.icon, 'line', b.title);
              })
              .join('')}`,
        )
        .join('')}`,
    );
  }
  if (k === 'keys')
    return modal(
      'Keyboard shortcuts',
      facts({
        Space: 'Play or pause',
        'Left / right': 'Previous or next step',
        'Home / End': 'First or final screen',
        'Ctrl or ⌘ K': 'Find a scene or step',
        Escape: 'Close the open panel',
      }),
    );
  if (k === 'trials')
    return modal(
      'Trial revisions',
      [...trials.entries()]
        .map(([key, d]) =>
          btn('export:' + key.slice(7), d.id + ' r' + d.revision + ' · ' + short(key), 'download', 'line', key),
        )
        .join('') || '<p>No trial revisions in this tab.</p>',
    );
  if (k === 'edit') {
    draft = structuredClone(d);
    draft.parent = d.revision;
    draft.revision++;
    return editor();
  }
  if (k === 'download') return save(d);
  if (k === 'evidence')
    return save(
      {
        simulation: true,
        request: scene.request,
        promise: scene.promise,
        audience: scene.audience,
        at,
        selected: v.selected,
        declaration: d,
        digest: v.digest,
        claims: Object.fromEntries(Object.entries(v.proof).map(([name, r]) => [name, r.ref])),
        history: v.history,
        observations: v.proof.Verified ? scene.observations : [],
      },
      scene.request + '-step-' + at,
    );
}
function save(d, filename = d.id + '-r' + d.revision) {
  const a = document.createElement('a');
  a.href = 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(d, null, 2));
  a.download = filename + '.json';
  a.click();
}
function editor() {
  const field = (path, label, v) => `<label>${esc(label)}<input data-field="${path}" value="${esc(v)}"></label>`;
  modal(
    'Try a revision',
    `<p>This draft stays in the design. Change a binding or expectation and check the whole document. The original flight retains its evidence.</p><form id="draft">${field('intent', 'Promise', draft.intent) + field('effect', 'Effect', draft.effect)}${draft.steps
      .map(
        (m, i) =>
          `<fieldset><legend>Member ${i + 1}</legend>${Object.keys(m)
            .map((k) => field('steps.' + i + '.' + k, k, m[k]))
            .join('')}</fieldset>`,
      )
      .join(
        '',
      )}${draft.vectors.map((t, i) => field('vectors.' + i + '.given', 'Example ' + (i + 1), t.given) + field('vectors.' + i + '.expect', 'Expected outcome', t.expect)).join('')}</form><div id="validation" role="status"></div><div class="row">${btn('check', 'Check draft', 'checklist', 'primary') + btn('store', 'Store trial revision', 'database', '', undefined, true)}</div>`,
  );
}
function checkDraft() {
  const errors = validate(draft) ? problems(draft) : validate.errors.map((e) => e.instancePath + ' ' + e.message);
  const box = dialog.querySelector('#validation');
  box.innerHTML = errors.length
    ? `<p class="warn">${errors.map(esc).join('<br>')}</p>`
    : facts({
        Shape: 'Valid · all edges agree',
        Digest: digest(draft),
        Qualification: 'A changed basis requires fresh execution evidence.',
      });
  dialog.querySelector('[data-t="store"]').disabled = !!errors.length;
  return !errors.length;
}
const trials = new Map();
function sync() {
  if (review) return;
  const params = new URLSearchParams({
    scene: scene.id,
    at,
    play: 0,
    theme: root.dataset.theme,
    guided: +guided,
    narrow: +narrow,
    tab,
  });
  history.replaceState(null, '', '?' + params);
}
function draw() {
  clearTimeout(timer);
  tip.hidden = true;
  if (at === scene.steps.length) playing = false;
  const old = app.querySelector('.rail')?.scrollTop ?? null,
    focus = document.activeElement?.dataset.t;
  app.innerHTML = header() + (review ? reviewPage() : workspace());
  if (review) {
    for (const el of app.querySelectorAll('.frame')) resize.observe(el);
    return;
  }
  sync();
  if (old === null)
    app.querySelector('.rail').scrollTop = Math.max(0, app.querySelector('.case.active').offsetTop - 180);
  else app.querySelector('.rail').scrollTop = old;
  if (focus) app.querySelector('[data-t="' + CSS.escape(focus) + '"]')?.focus({ preventScroll: true });
  if (playing) timer = setTimeout(() => go(at + 1, true), D.look.interval / speed);
}
function go(n, play = false) {
  if (dialog.open) dialog.close();
  at = Math.max(0, Math.min(scene.steps.length, n));
  tab = 'work';
  playing = play;
  draw();
  app.querySelector('.timeline .here')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (app.querySelector('.record').getBoundingClientRect().top < 0)
    app.querySelector('.tabs').scrollIntoView({ block: 'start' });
}
function act() {
  if (playing) {
    playing = false;
    draw();
  }
  const v = state(),
    b = v.next;
  if (!b) return;
  if (b.establish === 'Declare' && (!validate(v.doc) || problems(v.doc).length))
    return modal('Declaration refused', 'The document must pass its contract and binding checks.');
  const effect = ['Declare', 'Authorize', 'Publish', 'Activate', 'Execute', 'Fulfill'].includes(b.establish);
  if (!effect && !b.decision) return go(at + 1);
  modal(
    b.action,
    `<p>${esc(stage(b.stage).need)}</p>${facts({ Request: scene.request, Caller: scene.audience, Effect: v.doc.effect, Candidate: 'r' + v.revision, Selected: 'r' + v.selected, Digest: v.digest })}${b.decision ? '<p>' + esc(b.decision.question) + '</p>' : ''}<div class="row bottom">${btn('confirm', b.decision?.right ?? b.action, stage(b.stage).icon, 'primary') + (b.decision ? btn('wrong', b.decision.wrong, 'branch') : '') + btn('close', 'Cancel')}</div><p id="reason" role="status">This exercises the design only.</p>`,
  );
}
function click(key) {
  const [k, arg, n] = key.split(':');
  if (k === 'close') {
    dialog.close();
    return;
  }
  if (k === 'theme') {
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    localStorage.setItem('cm-theme', root.dataset.theme);
    draw();
    return;
  }
  if (k === 'filter') {
    for (const el of app.querySelectorAll('[data-group]')) el.hidden = arg !== 'All' && el.dataset.group !== arg;
    for (const el of app.querySelectorAll('.filters button')) el.classList.toggle('chosen', el.dataset.t === key);
    return;
  }
  if (k === 'scene' || k === 'open') {
    scene = byId(arg);
    filter = '';
    go(+n || 0);
    app.querySelector('.active')?.scrollIntoView({ block: 'nearest' });
    return;
  }
  if (k === 'act') return act();
  if (k === 'wrong') {
    const el = dialog.querySelector('#reason');
    el.textContent = state().next.decision.reason;
    el.className = 'warn';
    el.scrollIntoView({ block: 'nearest' });
    return;
  }
  if (k === 'confirm') return go(at + 1);
  if (k === 'jump') return go(+arg);
  if (k === 'restart') return go(0);
  if (k === 'prev') return go(at - 1);
  if (k === 'next') return go(at + 1);
  if (k === 'play') {
    guided = false;
    return go(at === scene.steps.length ? 0 : at, !playing);
  }
  if (k === 'guide') {
    guided = !guided;
    playing = false;
    draw();
    return;
  }
  if (k === 'size') {
    narrow = !narrow;
    draw();
    return;
  }
  if (k === 'captions') {
    captions = !captions;
    localStorage.setItem('cf-captions', captions ? 'on' : 'off');
    draw();
    return;
  }
  if (k === 'tab') {
    if (dialog.open) dialog.close();
    tab = arg;
    playing = false;
    draw();
    app.querySelector('.tabs').scrollIntoView({ block: 'nearest' });
    return;
  }
  if (k === 'share') {
    playing = false;
    draw();
    navigator.clipboard?.writeText(location.href).catch(() => {});
    modal('Screen address', `<label>Copy this paused step<input readonly value="${esc(location.href)}"></label>`);
    dialog.querySelector('input').select();
    return;
  }
  if (k === 'check') return checkDraft();
  if (k === 'store' && checkDraft()) {
    const id = digest(draft);
    trials.set(id, structuredClone(draft));
    return modal(
      'Trial revision retained',
      facts({
        Revision: 'r' + draft.revision,
        Parent: 'r' + draft.parent,
        Digest: id,
        Scope: 'This tab only · no active selection changed',
        Evidence: 'Unverified',
      }) + btn('export:' + id.slice(7), 'Save trial declaration', 'download'),
    );
  }
  if (k === 'export') return save(trials.get('sha256:' + arg));
  if (!review && playing) {
    playing = false;
    draw();
  }
  show(key);
}
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-t]');
  if (t) click(t.dataset.t);
});
document.addEventListener('submit', (e) => e.preventDefault());
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.type === 'range') return go(+t.value);
  if (t.type === 'search') {
    if (dialog.open) return search(t.value);
    filter = t.value;
    document.querySelector('#cases').innerHTML = sceneList();
  }
  if (t.dataset.field) {
    const path = t.dataset.field.split('.'),
      key = path.pop(),
      o = path.reduce((a, k) => a[k], draft);
    o[key] = t.value;
    dialog.querySelector('[data-t="store"]').disabled = true;
    dialog.querySelector('#validation').replaceChildren();
  }
});
document.addEventListener('change', (e) => {
  if (e.target.matches('select')) {
    speed = parseFloat(e.target.value);
    draw();
  }
});
document.addEventListener('keydown', (e) => {
  if (dialog.open || review) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    click('find');
    return;
  }
  if (e.target.closest('input,select,textarea') || e.altKey || e.metaKey || e.ctrlKey) return;
  if (e.key === ' ' && e.target.closest('button,a')) return;
  const action = {
    ArrowRight: 'next',
    ArrowLeft: 'prev',
    ' ': 'play',
    Home: 'restart',
    End: 'jump:' + scene.steps.length,
  }[e.key];
  if (action) {
    e.preventDefault();
    click(action);
  }
});
function hint(e) {
  const t = e.target.closest('[data-tip]');
  if (!t || !t.dataset.tip) {
    tip.hidden = true;
    return;
  }
  (dialog.open ? dialog : document.body).append(tip);
  tip.textContent = t.dataset.tip;
  tip.hidden = false;
  const r = t.getBoundingClientRect();
  tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.left)) + 'px';
  tip.style.top =
    (r.bottom + tip.offsetHeight + 14 < innerHeight ? r.bottom + 7 : Math.max(6, r.top - tip.offsetHeight - 7)) + 'px';
}
for (const name of ['mouseover', 'focusin']) document.addEventListener(name, hint);
for (const name of ['mouseout', 'focusout', 'scroll', 'click'])
  document.addEventListener(name, () => (tip.hidden = true), true);
const resize = new ResizeObserver((entries) => {
  for (const { target, contentRect } of entries) {
    const scale = contentRect.width / D.look.width;
    target.style.height = D.look.height * scale + 'px';
    target.firstElementChild.style.cssText = 'width:' + D.look.width + 'px;transform:scale(' + scale + ')';
  }
});
if (['declaration', 'history', 'coverage', 'bindings'].includes(q.get('tab'))) tab = q.get('tab');
draw();
if (!review && D.proofs.some((p) => p.id === q.get('proof'))) show('proof:' + q.get('proof'));
if (!review) app.querySelector('.timeline .here')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
if (review && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
