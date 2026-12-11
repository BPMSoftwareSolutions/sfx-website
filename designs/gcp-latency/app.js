// PROTOTYPE ONLY (designs/gcp-latency): a design never ships. Draws the review page and the prototype from the engine's answers under api/;
// every word it shows is in data/panel.json (looked up by word('key')) or in the data a view carries. No word of its own.
(() => {
  'use strict';
  const BASE = '/designs/gcp-latency/';
  const PAGE = document.body.dataset.page;
  const TABS = ['path', 'findings', 'change', 'probes', 'verify', 'control'];
  const S = { reviewViews: [], words: {}, cases: [], view: null, catalogue: null, methods: null, language: null, marks: {}, sel: null, plan: 0, palette: false, error: null, extra: {}, pe: null };

  // ---- words, escaping, glyphs
  const word = (key, fill) => {
    const w = S.words[key];
    if (w === undefined) throw new Error(`no word ${key}`);
    return fill ? w.replace(/\{([a-zA-Z][a-zA-Z0-9-]*)\}/g, (m, n) => (n in fill ? String(fill[n]) : m)) : w;
  };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const glyph = (name, cls = '') => `<svg class="gl-i ${cls}" aria-hidden="true" focusable="false"><use href="#i-${esc(name)}"></use></svg>`;
  const fmt = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : String(v ?? ''));
  /** A tip: the trigger and, on hover or keyboard focus, what it indicates. No script needed to show it. */
  const tip = (trigger, body, cls = '') => `<span class="gl-tip ${cls}">${trigger}<span class="gl-tip-body" role="tooltip">${body}</span></span>`;
  const tileOf = (h, cls = '') => {
    const src = h.mark ? S.marks[h.mark] : null;
    return `<span class="gl-tile gl-fam-${esc(h.family)} ${cls}">${src ? `<img src="${esc(src)}" alt="">` : glyph(h.glyph)}</span>`;
  };
  const verdictChip = (v) => `<span class="gl-verdict gl-v-${esc(v)}">${glyph(word(`verdict.${v}.glyph`))}${esc(word(`verdict.${v}`))}</span>`;

  // ---- the address: #case=<id>&tab=<tab>[&hop=<id>][&<lever>=<value>...]
  const readHash = () => Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
  const writeHash = (h) => { const q = new URLSearchParams(Object.entries(h).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString(); if (`#${q}` !== location.hash) location.hash = q; else render(); };
  const levelsOf = (h) => Object.fromEntries(Object.entries(h).filter(([k]) => !['case', 'tab', 'hop', 'probe', 'src', 'run'].includes(k)));

  // No frozen panels (docs/sdlc.md): data/panels.json, under the shared splitter's contract (circuit maintenance), drawn by its one splitter.
  const SPLITTER = import('/designs/circuit-maintenance/js/splitter.js').catch(() => null);
  const resizeAll = () => SPLITTER.then((m) => m && S.panels && m.resizable(document.getElementById('gl-app'), S.panels, { key: 'gcp-latency.panels', words: { handle: word('panel.handle'), collapsed: word('panel.collapsed') } }));

  const get = async (p) => { const r = await fetch(BASE + p); if (!r.ok) throw new Error(`${p}: ${r.status}`); return p.startsWith('api/sprite') ? r.text() : r.json(); };

  async function boot() {
    try {
      const [words, cases, sprite, marks, cat, panels] = await Promise.all([get('api/words'), get('api/cases'), get('api/sprite'), get('api/marks'), get('api/catalogue'), get('data/panels.json')]);
      Object.assign(S, { words, cases, marks, panels, catalogue: cat.catalogue, methods: cat.methods, language: cat.language });
      const holder = document.createElement('div');
      holder.className = 'gl-sprite-holder';
      holder.innerHTML = sprite;
      document.body.prepend(holder);
    } catch (e) { S.error = String(e); }
    applyTheme(themeOf());
    window.addEventListener('hashchange', () => load());
    document.addEventListener('keydown', onKey);
    load();
  }

  // ---- theme, kept in the browser
  function themeOf() { const q = new URLSearchParams(location.search).get('theme'); if (q === 'dark' || q === 'light') return q; try { return localStorage.getItem('gl-theme') || 'dark'; } catch { return 'dark'; } }
  function applyTheme(t) { document.documentElement.dataset.theme = t; try { localStorage.setItem('gl-theme', t); } catch { /* private window */ } }

  async function load() {
    if (PAGE === 'review') {
      try { S.reviewViews = await Promise.all(S.cases.map((c) => get(`api/view?case=${encodeURIComponent(c.id)}`))); } catch (e) { S.reviewViews = []; S.error = String(e); }
      render();
      return;
    }
    const h = readHash();
    const id = h.case || S.cases[0]?.id;
    if (!id) { render(); return; }
    const q = new URLSearchParams({ case: id, ...levelsOf(h) });
    try { S.view = await get(`api/view?${q}`); S.error = null; } catch (e) { S.error = String(e); S.view = null; }
    if (S.plan && Object.keys(S.view?.set ?? {}).join() !== S.planFor) S.plan = 0;
    render();
  }

  // ---- the shell
  function render() {
    const app = document.getElementById('gl-app');
    if (!app) return;
    if (S.error && !S.view && PAGE !== 'review') { app.innerHTML = `${top(null)}<main class="gl-empty" role="alert">${glyph('alert')}<p>${esc(word('state.unavailable'))}</p><code>${esc(S.error)}</code></main>`; wire(); return; }
    if (PAGE === 'review') { app.innerHTML = `${top(null)}${review()}`; wire(); return; }
    const v = S.view;
    if (!v) { app.innerHTML = `${top(null)}<main class="gl-empty">${glyph('folder')}<p>${esc(word('state.noCases'))}</p></main>`; wire(); return; }
    const h = readHash();
    const tab = TABS.includes(h.tab) ? h.tab : 'path';
    app.innerHTML = `${top(v)}
      <div class="gl-shell">
        <aside class="gl-side" aria-label="${esc(word('side.title'))}"><div class="gl-scroll">${side(v)}</div></aside>
        <main class="gl-main" id="gl-main">${head(v)}${tabs(v, tab)}<section class="gl-panel" role="tabpanel" id="gl-tab-${tab}" aria-labelledby="gl-tabbtn-${tab}">${({ path: pathTab, findings: findingsTab, change: changeTab, probes: probesTab, verify: verifyTab, control: controlTab })[tab](v, h)}</section></main>
        <aside class="gl-drawer" aria-label="${esc(word('drawer.title'))}"><div class="gl-scroll">${drawer(v)}</div></aside>
      </div>${S.palette ? palette(v) : ''}`;
    wire();
    resizeAll();
  }

  function top(v) {
    const theme = document.documentElement.dataset.theme;
    const crumbs = [`<a href="${BASE}">${esc(word('crumb.design'))}</a>`, ...(v ? [`<a href="${BASE}prototype.html">${esc(word('crumb.investigations'))}</a>`, `<span aria-current="page">${esc(v.title)}</span>`] : PAGE === 'review' ? [`<span aria-current="page">${esc(word('crumb.review'))}</span>`] : [])];
    return `<header class="gl-top">
      <a class="gl-brand" href="${BASE}">${glyph('brand', 'gl-i-brand')}<span>${esc(word('brand'))}</span></a>
      <nav class="gl-crumbs" aria-label="${esc(word('crumb.label'))}">${crumbs.join(`<span class="gl-crumb-sep" aria-hidden="true">/</span>`)}</nav>
      <div class="gl-top-actions">
        ${PAGE === 'review' ? `<a class="gl-btn gl-btn-primary" href="${BASE}prototype.html">${glyph('play')}${esc(word('review.open'))}</a>` : `<button type="button" class="gl-btn gl-search" data-act="palette" aria-keyshortcuts="Meta+K Control+K">${glyph('search')}<span>${esc(word('palette.open'))}</span><kbd>${esc(word('palette.key'))}</kbd></button>`}
        <div class="gl-seg" role="group" aria-label="${esc(word('theme.label'))}">
          <button type="button" data-act="theme" data-theme="dark" aria-pressed="${theme === 'dark'}">${esc(word('theme.dark'))}</button>
          <button type="button" data-act="theme" data-theme="light" aria-pressed="${theme === 'light'}">${esc(word('theme.light'))}</button>
        </div>
        ${tip(`<a class="gl-btn gl-signin" href="#" data-act="signin">${glyph('user')}${esc(word('signin'))}</a>`, esc(word('signin.tip')), 'gl-tip-left')}
      </div>
    </header>`;
  }

  function side(v) {
    const items = S.cases.map((c) => {
      const tally = Object.entries(c.tally).map(([k, n]) => `<span class="gl-dot gl-v-${esc(k)}" title="${esc(word(`verdict.${k}`))}">${n}</span>`).join('');
      return `<li><a class="gl-case${c.id === v.id ? ' is-on' : ''}" href="#case=${encodeURIComponent(c.id)}&tab=path"${c.id === v.id ? ' aria-current="page"' : ''}>
        <span class="gl-case-title">${esc(c.title)}</span><span class="gl-case-meta">${esc(c.basisWords)}</span><span class="gl-case-tally">${tally}</span></a></li>`;
    }).join('');
    return `<h2 class="gl-side-title">${glyph('stopwatch')}${esc(word('side.title'))}</h2><ul class="gl-cases">${items}</ul>
      <p class="gl-side-note">${glyph('file')}${esc(word('side.add'))}</p>`;
  }

  function head(v) {
    const info = v.basis === 'observed'
      ? `<p class="gl-observed">${glyph('history')}${esc(word('head.observed', { by: v.observed.by, from: v.observed.exports[0]?.from ?? '', to: v.observed.exports[0]?.to ?? '', n: v.observed.exports[0]?.windows ?? 0 }))}</p>`
      : `<p class="gl-observed gl-fixture">${glyph('fixture')}${esc(v.fixture)}</p>`;
    const problems = v.problems.length ? `<div class="gl-banner" role="alert">${glyph('alert')}<div><p>${esc(word('head.problems', { n: v.problems.length }))}</p><ul>${v.problems.map((p) => `<li><code>${esc(p)}</code></li>`).join('')}</ul></div></div>` : '';
    return `<div class="gl-head">
      <div class="gl-head-top"><span class="gl-basis gl-basis-${esc(v.basis)}">${esc(v.basisWords)}</span><span class="gl-project">${glyph('cloud')}${esc(v.project)}</span></div>
      <h1>${esc(v.title)}</h1>
      <p class="gl-service">${esc(v.service)}</p>
      <p class="gl-symptom">${glyph('siren')}${esc(v.symptom)}</p>
      ${info}${problems}
    </div>`;
  }

  function tabs(v, tab) {
    const counts = { path: Object.keys(v.path.hops).length, findings: v.findings.length, change: Object.keys(v.set ?? {}).length || (v.levers.length ? v.levers.length : 0), probes: v.probes.length, verify: v.verify.length, control: v.controller ? v.controller.rounds.length : 0 };
    return `<div class="gl-tabs" role="tablist" aria-label="${esc(word('tabs.label'))}">${TABS.map((t, i) => `<a role="tab" id="gl-tabbtn-${t}" class="gl-tab${t === tab ? ' is-on' : ''}" aria-selected="${t === tab}" aria-controls="gl-tab-${t}" href="#${new URLSearchParams({ ...readHash(), tab: t })}" aria-keyshortcuts="${i + 1}">${glyph(word(`tab.${t}.glyph`))}<span>${esc(word(`tab.${t}`))}</span><span class="gl-count">${counts[t]}</span></a>`).join('')}</div>`;
  }

  // ---- Path
  function pathTab(v, h) {
    const sel = h.hop && v.path.hops[h.hop] ? h.hop : null;
    const cols = v.path.columns.map((col) => `<div class="gl-col">${col.map((id) => hopNode(v, v.path.hops[id], sel)).join('')}</div>`).join('');
    const lead = v.waterfall ? waterfall(v) : callers(v);
    return `<div class="gl-section"><div class="gl-section-head"><h2>${glyph('route')}${esc(word('path.title'))}</h2><p>${esc(word(v.waterfall ? 'path.lead.model' : 'path.lead.observed'))}</p></div>
      <div class="gl-graph" data-edges='${esc(JSON.stringify(v.path.edges))}'><svg class="gl-edges" aria-hidden="true"></svg><div class="gl-cols">${cols}</div></div></div>
      ${lead}${sel ? hopDetail(v, sel) : `<p class="gl-hint">${glyph('pointer')}${esc(word('path.pick'))}</p>`}`;
  }
  function hopNode(v, hop, sel) {
    const dots = hop.verdicts.map((x) => `<span class="gl-dot gl-v-${esc(x)}" aria-hidden="true"></span>`).join('');
    const body = `<b>${esc(hop.title)}</b><span>${esc(hop.role)}</span>${hop.reading ? `<span class="gl-tip-value">${esc(hop.reading)}</span>` : ''}${hop.methods.length ? `<span class="gl-tip-list">${hop.methods.map((m) => `${esc(m.name)} · ${esc(m.text)}`).join('<br>')}</span>` : ''}${hop.verdicts.length ? `<span class="gl-tip-list">${hop.verdicts.map((x) => esc(word(`verdict.${x}`))).join(' · ')}</span>` : ''}`;
    const href = `#${new URLSearchParams({ ...readHash(), tab: 'path', hop: hop.id })}`;
    return tip(`<a class="gl-hop${sel === hop.id ? ' is-on' : ''}" id="hop-${esc(hop.id)}" data-hop="${esc(hop.id)}" href="${href}">
      ${tileOf(hop)}<span class="gl-hop-text"><span class="gl-hop-name">${esc(hop.name)}</span><span class="gl-hop-product">${esc(hop.short)}</span>
      ${hop.reading ? `<span class="gl-hop-reading">${hop.was ? `<s>${esc(hop.was)}</s> ` : ''}${esc(hop.reading)}</span>` : ''}</span><span class="gl-hop-dots">${dots}</span></a>`, body, 'gl-tip-hop');
  }
  function callers(v) {
    const rows = Object.values(v.path.hops).filter((hp) => hp.methods.length).map((hp) => hp.methods.map((m, i) => `<tr>${i === 0 ? `<th rowspan="${hp.methods.length}" scope="row"><a href="#${new URLSearchParams({ ...readHash(), hop: hp.id })}">${tileOf(hp, 'gl-tile-sm')}${esc(hp.name)}</a></th>` : ''}<td><code>${esc(m.name)}</code></td><td class="gl-num">${esc(m.text)}</td>${i === 0 ? `<td rowspan="${hp.methods.length}">${hp.verdicts.map(verdictChip).join(' ')}</td>` : ''}</tr>`).join('')).join('');
    return `<div class="gl-section"><div class="gl-section-head"><h2>${glyph('relations')}${esc(word('callers.title'))}</h2><p>${esc(word('callers.lead'))}</p></div>
      <div class="gl-table-wrap"><table class="gl-table"><thead><tr><th scope="col">${esc(word('callers.caller'))}</th><th scope="col">${esc(word('callers.method'))}</th><th scope="col" class="gl-num">${esc(word('callers.rate'))}</th><th scope="col">${esc(word('callers.verdict'))}</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  }
  function waterfall(v) {
    const w = v.waterfall;
    const scale = Math.max(w.now.total, w.set?.total ?? 0, w.objective.ms) * 1.05;
    const bar = (wf, label) => `<div class="gl-wf-row"><span class="gl-wf-label">${esc(label)}</span><div class="gl-wf-bar" role="img" aria-label="${esc(word('wf.aria', { label, ms: wf.text }))}">${wf.spans.filter((s) => s.ms > 0.5).map((s) => tip(`<span class="gl-wf-seg gl-fam-${esc(v.path.hops[s.hop].family)}${s.cause ? ' has-cause' : ''}" style="--w:${(s.ms / scale) * 100}%"></span>`, `<b>${esc(s.label)}</b><span>${esc(v.path.hops[s.hop].name)} · ${esc(v.path.hops[s.hop].short)}</span><span class="gl-tip-value">${esc(word('wf.ms', { ms: s.text }))} · ${esc(fmt(s.share * 100))}%</span>`, 'gl-tip-seg')).join('')}<span class="gl-wf-total">${esc(word('wf.ms', { ms: wf.text }))}</span></div></div>`;
    const objective = `<span class="gl-wf-objective" style="--x:${((w.objective.ms / scale) * 100).toFixed(2)}"><span>${esc(w.objective.label)}</span></span>`;
    const now = new Map(w.now.spans.map((s) => [`${s.hop}:${s.label}`, s]));
    const list = [...(w.set ?? w.now).spans].sort((a, b) => (now.get(`${b.hop}:${b.label}`).ms) - (now.get(`${a.hop}:${a.label}`).ms)).map((s) => {
      const was = now.get(`${s.hop}:${s.label}`);
      const moved = w.set && Math.round(was.ms) !== Math.round(s.ms);
      return `<li class="${s.ms < 0.5 && !moved ? 'is-zero' : ''}"><a href="#${new URLSearchParams({ ...readHash(), hop: s.hop })}">${tileOf(v.path.hops[s.hop], 'gl-tile-sm')}<span>${esc(s.label)}</span><span class="gl-wf-hop">${esc(v.path.hops[s.hop].name)}</span></a><span class="gl-num">${moved ? `<s>${esc(was.text)}</s> ` : ''}${esc(word('wf.ms', { ms: s.text }))}</span></li>`;
    }).join('');
    return `<div class="gl-section"><div class="gl-section-head"><h2>${glyph('waterfall')}${esc(word('wf.title', { at: w.at }))}</h2><p>${esc(word('wf.lead'))}</p></div>
      <div class="gl-wf">${objective}${bar(w.now, word('wf.now'))}${w.set ? bar(w.set, word('wf.set')) : ''}</div><ol class="gl-wf-list">${list}</ol></div>`;
  }
  function hopDetail(v, id) {
    const hop = v.path.hops[id];
    const p = S.catalogue.products[hop.product];
    const signals = Object.entries(p.signals).map(([sid, s]) => `<li>${tip(`<code tabindex="0">${esc(s.metric)}</code>`, `<b>${esc(s.label)}</b><span>${esc(s.about)}</span><span class="gl-tip-value">${esc(word('metric.kind', { kind: s.kind, unit: s.unit, resource: s.resource }))}</span>`)}<span>${esc(s.label)}</span></li>`).join('');
    const causes = Object.values(p.causes).map((c) => `<li><b>${esc(c.label)}</b><span>${esc(c.about)}</span></li>`).join('');
    const levers = v.levers.filter((l) => l.hop === id);
    const catalogueLevers = Object.values(p.levers);
    const charts = v.charts.filter((c) => c.hop === id).map((c) => chartCard(v, c)).join('');
    const findings = v.findings.filter((f) => f.hop === id).map((f) => `<li><a href="#${new URLSearchParams({ ...readHash(), tab: 'findings' })}" data-goto="f-${esc(f.id)}">${verdictChip(f.verdict)}<span>${esc(f.title)}</span></a></li>`).join('');
    return `<div class="gl-section gl-hop-detail" id="hop-detail"><div class="gl-hop-head">${tileOf(hop, 'gl-tile-lg')}<div><p class="gl-kicker">${esc(hop.title)}</p><h2>${esc(hop.name)}</h2><p>${esc(hop.detail ?? '')}</p><p class="gl-muted">${esc(hop.role)}</p></div>
      <a class="gl-btn gl-btn-ghost" href="#${new URLSearchParams({ ...readHash(), hop: '' })}">${glyph('x')}${esc(word('hop.close'))}</a></div>
      ${findings ? `<h3>${esc(word('hop.findings'))}</h3><ul class="gl-hop-findings">${findings}</ul>` : ''}
      ${charts ? `<h3>${esc(word('hop.charts'))}</h3><div class="gl-charts">${charts}</div>` : ''}
      <div class="gl-hop-grid">
        <div><h3>${esc(word('hop.signals'))}</h3>${signals ? `<ul class="gl-signals">${signals}</ul>` : `<p class="gl-muted">${esc(word('hop.noSignals'))}</p>`}</div>
        <div><h3>${esc(word('hop.causes'))}</h3>${causes ? `<ul class="gl-causes">${causes}</ul>` : `<p class="gl-muted">${esc(word('hop.noCauses'))}</p>`}</div>
        <div><h3>${esc(word('hop.levers'))}</h3>${catalogueLevers.length ? `<ul class="gl-causes">${catalogueLevers.map((l) => `<li><b>${glyph(l.glyph)}${esc(l.label)}</b><code>${esc(l.iac.tool === 'apigee-bundle' ? `${l.iac.file} · ${l.iac.element}` : `${l.iac.resource}.${l.iac.attribute}`)}</code></li>`).join('')}</ul>${levers.length ? `<a class="gl-btn" href="#${new URLSearchParams({ ...readHash(), tab: 'change' })}">${glyph('sliders')}${esc(word('hop.toChange'))}</a>` : ''}` : `<p class="gl-muted">${esc(word('hop.noLevers'))}</p>`}</div>
      </div></div>`;
  }

  // ---- Findings
  function findingsTab(v) {
    const order = ['act', 'open', 'watch', 'expected', 'resolved', 'met'];
    const list = [...v.findings].sort((a, b) => order.indexOf(a.verdict) - order.indexOf(b.verdict));
    const summary = order.filter((o) => list.some((f) => f.verdict === o)).map((o) => `<span>${verdictChip(o)} ${list.filter((f) => f.verdict === o).length}</span>`).join('');
    return `<div class="gl-summary">${summary}</div>${list.map((f) => findingCard(v, f)).join('')}`;
  }
  function findingCard(v, f) {
    const hop = v.path.hops[f.hop];
    const methods = f.methods.map((m) => { const M = S.methods[m]; return tip(`<button type="button" class="gl-chip" data-act="select" data-sel="method:${esc(m)}:${esc(f.id)}">${glyph(M.glyph)}${esc(M.label)}</button>`, `<b>${esc(M.label)}</b><span>${esc(M.rule)}</span><code>${esc(M.tool)}</code>`); }).join('');
    const levers = f.levers.map((id) => { const l = v.levers.find((x) => x.id === id); return l ? `<a class="gl-chip" href="#${new URLSearchParams({ ...readHash(), tab: 'change' })}" data-goto="lever-${esc(id)}">${glyph(l.glyph)}${esc(l.label)}<span class="gl-chip-value">${esc(l.setText)}${l.unit ? ` ${esc(l.unit)}` : ''}</span></a>` : ''; }).join('');
    const charts = f.charts.map((id) => v.charts.find((c) => c.id === id)).filter(Boolean).map((c) => chartCard(v, c)).join('');
    const was = f.was ? `<p class="gl-was">${glyph('history')}${esc(word('finding.was', { verdict: word(`verdict.${f.was.verdict}`), title: f.was.title }))}</p>` : '';
    return `<article class="gl-finding gl-fv-${esc(f.verdict)}" id="f-${esc(f.id)}">
      <header>${verdictChip(f.verdict)}<a class="gl-finding-hop" href="#${new URLSearchParams({ ...readHash(), tab: 'path', hop: f.hop })}">${tileOf(hop, 'gl-tile-sm')}${esc(hop.name)}</a></header>
      <h2>${esc(f.title)}</h2>${was}<p class="gl-claim">${esc(f.claim)}</p>
      <div class="gl-found">${esc(word('finding.how'))} ${methods}<button type="button" class="gl-chip gl-chip-ghost" data-act="select" data-sel="holds:${esc(f.id)}">${glyph('verified')}${esc(word(f.holds ? 'finding.holds' : 'finding.notHolds'))}</button></div>
      ${f.source ? `<blockquote class="gl-quote"><p>${esc(f.source.quote)}</p><footer><a href="${esc(f.source.url)}" rel="noopener" target="_blank">${glyph('external')}${esc(f.source.title)}</a></footer></blockquote>` : ''}
      ${f.decision ? `<p class="gl-decision">${glyph('check-circle')}${esc(f.decision)}</p>` : ''}
      ${f.open ? `<p class="gl-open">${glyph('question')}${esc(f.open)}</p>` : ''}
      ${levers ? `<div class="gl-levers-line">${esc(word('finding.levers'))} ${levers}</div>` : ''}
      ${charts ? `<div class="gl-charts">${charts}</div>` : ''}
    </article>`;
  }

  // ---- Change
  function changeTab(v) {
    if (!v.levers.length) {
      const decisions = v.findings.map((f) => `<li>${verdictChip(f.verdict)}<span><b>${esc(f.title)}</b>${f.decision ? ` · ${esc(f.decision)}` : ''}</span></li>`).join('');
      return `<div class="gl-section gl-nochange"><div class="gl-section-head"><h2>${glyph('check-circle')}${esc(word('change.none.title'))}</h2><p>${esc(word('change.none.lead'))}</p></div>
        <ul class="gl-decisions">${decisions}</ul>
        <p class="gl-revision">${glyph('revision')}${esc(word('change.revision', { revision: v.iac.revision, basis: v.iac.basis }))}</p></div>`;
    }
    const changed = Object.keys(v.set).length;
    const byHop = [...new Set(v.levers.map((l) => l.hop))].map((hid) => {
      const hop = v.path.hops[hid];
      return `<div class="gl-lever-group"><h3>${tileOf(hop, 'gl-tile-sm')}${esc(hop.name)}<span class="gl-muted">${esc(hop.short)}</span></h3>${v.levers.filter((l) => l.hop === hid).map(leverRow).join('')}</div>`;
    }).join('');
    const proposed = v.proposal && Object.entries(v.proposal.levers).every(([k, x]) => String(v.set[k] ?? v.levers.find((l) => l.id === k)?.now) === String(x));
    const bar = `<div class="gl-change-bar">
      ${v.proposal ? `<a class="gl-btn gl-btn-primary${proposed ? ' is-on' : ''}" href="#${new URLSearchParams({ case: v.id, tab: 'change' })}&${esc(v.proposal.query)}" aria-pressed="${proposed}">${glyph('wand')}${esc(word('change.useProposal'))}</a>` : ''}
      <a class="gl-btn${changed ? '' : ' is-off'}" href="#${new URLSearchParams({ case: v.id, tab: 'change' })}" ${changed ? '' : 'aria-disabled="true"'}>${glyph('undo')}${esc(word('change.reset'))}</a>
      <span class="gl-muted">${esc(changed ? word('change.count', { n: changed }) : word('change.countNone'))}</span></div>`;
    const proposal = v.proposal ? `<div class="gl-proposal">${glyph('proposal')}<div><b>${esc(v.proposal.title)}</b><p>${esc(v.proposal.why)}</p></div></div>` : '';
    const effect = changed ? effectOf(v) : `<p class="gl-hint">${glyph('sliders')}${esc(word('change.hint'))}</p>`;
    return `${bar}${proposal}<div class="gl-change-grid"><div class="gl-section"><div class="gl-section-head"><h2>${glyph('sliders')}${esc(word('change.levers'))}</h2><p>${esc(word('change.leversLead'))}</p></div>${byHop}</div>
      <div class="gl-section"><div class="gl-section-head"><h2>${glyph('trend')}${esc(word('change.effect'))}</h2><p>${esc(word('change.effectLead'))}</p></div>${effect}</div></div>
      ${changed ? iacBlock(v) + planBlock(v) : ''}`;
  }
  function leverRow(l) {
    const id = `lever-${l.id}`;
    const moved = String(l.now) !== String(l.set);
    const control = l.blocked ? `<span class="gl-blocked">${glyph('lock')}${esc(l.blocked)}</span>`
      : l.bool ? `<label class="gl-switch"><input type="checkbox" data-lever="${esc(l.id)}" ${Number(l.set) ? 'checked' : ''} aria-describedby="${id}-about"><span>${esc(l.setText)}</span></label>`
      : l.options ? `<select data-lever="${esc(l.id)}" aria-labelledby="${id}-label">${l.options.map((o, i) => `<option value="${esc(o)}" ${String(o) === String(l.set) ? 'selected' : ''}>${esc(l.optionWords[i])}${l.unit ? ` ${esc(l.unit)}` : ''}</option>`).join('')}</select>`
      : `<span class="gl-range"><input type="range" data-lever="${esc(l.id)}" min="${l.range.min}" max="${l.range.max}" step="${l.range.step}" value="${esc(l.set)}" aria-labelledby="${id}-label"><output>${esc(l.setText)}${l.unit ? ` ${esc(l.unit)}` : ''}</output></span>`;
    const code = l.iac.tool === 'apigee-bundle' ? `${l.iac.file} · ${l.iac.address}` : `${l.iac.address}.${l.iac.attribute}`;
    return `<div class="gl-lever${moved ? ' is-moved' : ''}" id="${id}">
      <div class="gl-lever-head">${tip(`<span class="gl-lever-label" id="${id}-label" tabindex="0">${glyph(l.glyph)}${esc(l.label)}</span>`, `<b>${esc(l.label)}</b><span id="${id}-about">${esc(l.about)}</span>`)}
        <span class="gl-lever-now">${esc(word('lever.now', { v: `${l.nowText}${l.unit ? ` ${l.unit}` : ''}` }))}${l.proposed !== null ? ` · ${esc(word('lever.proposed', { v: String(l.proposed) }))}` : ''}</span></div>
      <div class="gl-lever-control">${control}</div>
      <button type="button" class="gl-code-chip" data-act="select" data-sel="lever:${esc(l.id)}">${glyph('braces')}<code>${esc(code)}</code></button>
    </div>`;
  }
  function effectOf(v) {
    const w = v.waterfall;
    const moved = v.findings.filter((f) => f.was);
    const changes = moved.map((f) => `<li>${verdictChip(f.was.verdict)}${glyph('arrow-right')}${verdictChip(f.verdict)}<span>${esc(f.title)}</span></li>`).join('');
    const costs = v.costs.map((c) => `<tr><th scope="row">${tip(`<span tabindex="0">${esc(c.label)}</span>`, esc(c.about))}</th><td class="gl-num">${esc(c.text)}</td><td class="gl-num">${esc(c.after.text)}</td><td>${esc(c.unit)}</td></tr>`).join('');
    const p99 = v.charts.find((c) => c.id === 'p99');
    return `<div class="gl-effect-head"><span class="gl-big"><s>${esc(word('wf.ms', { ms: w.now.text }))}</s>${glyph('arrow-right')}<b class="${w.set.total > w.objective.ms ? 'is-bad' : 'is-good'}">${esc(word('wf.ms', { ms: w.set.text }))}</b></span><span class="gl-muted">${esc(word('change.at', { at: w.at, objective: w.objective.label }))}</span></div>
      ${changes ? `<ul class="gl-moves">${changes}</ul>` : `<p class="gl-muted">${esc(word('change.noMoves'))}</p>`}
      ${p99 ? chartCard(v, p99) : ''}
      <table class="gl-table gl-costs"><thead><tr><th scope="col">${esc(word('cost.title'))}</th><th scope="col" class="gl-num">${esc(word('cost.now'))}</th><th scope="col" class="gl-num">${esc(word('cost.set'))}</th><th scope="col">${esc(word('cost.unit'))}</th></tr></thead><tbody>${costs}</tbody></table>`;
  }
  function diffFiles(files) {
    return files.map((f) => `<div class="gl-diff"><div class="gl-diff-head">${glyph(f.tool === 'apigee-bundle' ? 'file' : 'braces')}<code>${esc(f.file)}</code><span class="gl-muted">${esc(word(`iac.tool.${f.tool}`))}</span></div><pre class="gl-code" tabindex="0">${f.lines.map((l) => `<span class="gl-line gl-line-${l.kind}"><span class="gl-sign" aria-hidden="true">${l.kind === 'del' ? '−' : l.kind === 'add' ? '+' : ' '}</span>${esc(l.text)}</span>`).join('')}</pre></div>`).join('');
  }
  function iacBlock(v) {
    const files = diffFiles(v.iac.files);
    return `<div class="gl-section"><div class="gl-section-head"><h2>${glyph('revision')}${esc(word('iac.title'))}</h2><p>${esc(word('iac.lead', { revision: v.iac.revision ?? '' }))}</p></div>${files}</div>`;
  }
  function planBlock(v) {
    const plan = v.iac.plan;
    const steps = ['plan', 'approve', 'apply', 'verify'];
    const at = S.plan;
    const stepper = `<ol class="gl-steps">${steps.map((s, i) => `<li class="${i < at ? 'is-done' : i === at ? 'is-now' : ''}">${glyph(word(`plan.step.${s}.glyph`))}<span>${esc(word(`plan.step.${s}`))}</span></li>`).join('')}</ol>`;
    const answer = at >= 1 ? `<div class="gl-plan-answer"><dl class="gl-dl"><dt>${esc(word('plan.status'))}</dt><dd><span class="gl-verdict gl-v-met">${esc(plan.status)}</span> ${esc(word('plan.fixture'))}</dd><dt>${esc(word('plan.contract'))}</dt><dd><code>${esc(plan.contractId)}</code></dd><dt>${esc(word('plan.workspaceLabel'))}</dt><dd>${esc(plan.workspace)}</dd><dt>${esc(word('plan.digest'))}</dt><dd><code class="gl-digest">${esc(plan.planDigest)}</code></dd></dl>
      <table class="gl-table"><thead><tr><th scope="col">${esc(word('plan.resource'))}</th><th scope="col">${esc(word('plan.action'))}</th><th scope="col">${esc(word('plan.why'))}</th></tr></thead><tbody>${plan.resource_changes.map((r) => `<tr><td><code>${esc(r.address)}</code></td><td><span class="gl-action">${esc(r.actions.join(', '))}</span></td><td>${esc(r.why)}</td></tr>`).join('')}</tbody></table></div>` : '';
    const next = [
      `<button type="button" class="gl-btn gl-btn-primary" data-act="plan" data-to="1">${glyph('flight')}${esc(word('plan.run'))}</button>`,
      `<button type="button" class="gl-btn gl-btn-primary" data-act="plan" data-to="2">${glyph('key')}${esc(word('plan.approve'))}</button>`,
      `<button type="button" class="gl-btn gl-btn-primary" data-act="plan" data-to="3">${glyph('release')}${esc(word('plan.apply'))}</button>`,
      `<a class="gl-btn gl-btn-primary" href="#${new URLSearchParams({ ...readHash(), tab: 'verify' })}">${glyph('check-circle')}${esc(word('plan.toVerify'))}</a>`,
    ][at];
    return `<div class="gl-section gl-plan"><div class="gl-section-head"><h2>${glyph('flight')}${esc(word('plan.title'))}</h2><p>${esc(word('plan.lead'))}</p></div>${stepper}<p class="gl-plan-say">${esc(word(`plan.say.${steps[at]}`))}</p>${answer}<div class="gl-plan-actions">${next}</div></div>`;
  }

  // ---- Verify
  function verifyTab(v) {
    const items = v.verify.map((x) => {
      const hop = x.hop ? v.path.hops[x.hop] : null;
      const metric = hop && x.signal ? S.catalogue.products[hop.product].signals[x.signal] : null;
      const probe = x.probe ? v.probes.find((q) => q.id === x.probe) : null;
      return `<article class="gl-verify"><h2>${glyph('measure')}${esc(x.title)}</h2>
        ${hop ? `<p class="gl-verify-hop">${tileOf(hop, 'gl-tile-sm')}${esc(hop.name)}${metric ? ` · ${tip(`<code tabindex="0">${esc(metric.metric)}</code>`, `<b>${esc(metric.label)}</b><span>${esc(metric.about)}</span>`)}` : ''}</p>` : ''}
        <dl class="gl-dl"><dt>${esc(word('verify.how'))}</dt><dd>${esc(x.how)}</dd><dt>${esc(word('verify.expect'))}</dt><dd>${esc(x.expect)}</dd>${x.build ? `<dt>${esc(word('verify.build'))}</dt><dd>${esc(x.build)}</dd>` : ''}</dl>
        ${probe ? probeBlock(v, probe) : ''}</article>`;
    }).join('');
    return `<div class="gl-section-head gl-verify-lead"><p>${esc(word(v.basis === 'observed' ? 'verify.lead.observed' : 'verify.lead.model'))}</p></div>${items}
      <div class="gl-section gl-observe"><h2>${glyph('refresh')}${esc(word('observe.title'))}</h2><p>${esc(word('observe.lead'))}</p><button type="button" class="gl-btn" disabled aria-describedby="gl-observe-why">${glyph('refresh')}${esc(word('observe.button'))}</button><p class="gl-muted" id="gl-observe-why">${esc(word('observe.why'))}</p></div>`;
  }
  // ---- Controller: the case's controller, what it holds and may change, and its rounds as they ran
  function controlTab(v) {
    const k = v.controller;
    if (!k) {
      const other = S.cases.find((c) => c.controller);
      return `<div class="gl-section gl-nochange"><div class="gl-section-head"><h2>${glyph('loop')}${esc(word('control.none.title'))}</h2><p>${esc(word('control.none.lead'))}</p></div>
        ${other ? `<a class="gl-btn" href="#${new URLSearchParams({ case: other.id, tab: 'control' })}">${glyph('loop')}${esc(word('control.none.see', { title: other.title }))}</a>` : ''}</div>`;
    }
    const chart = { ...k.chart, ownEvidence: true };
    S.extra[chart.id] = chart;
    const here = (extra = {}) => `#${new URLSearchParams({ case: v.id, tab: 'control', mode: k.mode, ...extra })}`;
    const modes = ['each', 'within-limits'].map((m) => `<a href="#${new URLSearchParams({ case: v.id, tab: 'control', mode: m })}" aria-pressed="${k.mode === m}">${esc(word(`control.mode.${m}`))}</a>`).join('');
    const budget = k.budget ? tip(`<span class="gl-ctl-fact" tabindex="0">${glyph('gauge')}${esc(word('control.budget', { most: k.budget.text }))}</span>`, `<b>${esc(word('control.budget.title'))}</b><span>${esc(word('control.budget.about'))}</span><span class="gl-tip-value">${esc(k.budget.from)} → ${esc(k.budget.to)}</span>`) : '';
    const head = `<div class="gl-section gl-ctl-head"><div class="gl-section-head"><h2>${glyph('loop')}${esc(k.title)}</h2><p>${esc(k.about)}</p></div>
      <div class="gl-ctl-facts"><span class="gl-ctl-fact">${glyph('calendar')}${esc(k.cadence)}</span>
        <div class="gl-seg gl-seg-links" role="group" aria-label="${esc(word('control.mode'))}">${modes}</div>${budget}</div>
      <p class="gl-ctl-outcome gl-ctl-${esc(k.outcome)}">${glyph(word(`control.state.${k.outcome}.glyph`))}${esc(word(`control.outcome.${k.outcome}`, { n: k.rounds.length }))}</p></div>`;
    const rounds = `<div class="gl-section"><div class="gl-section-head gl-ctl-rounds-head"><h2>${glyph('timeline')}${esc(word('control.rounds'))}</h2><p>${esc(word(`control.roundsLead.${k.mode}`))}</p>
        ${k.approved ? `<a class="gl-btn gl-btn-ghost" href="${here()}">${glyph('restart')}${esc(word('control.restart'))}</a>` : ''}</div>
      <ol class="gl-rounds">${k.rounds.map((r) => roundCard(v, k, r, here)).join('')}</ol></div>`;
    const plot = `<div class="gl-section"><div class="gl-section-head"><h2>${glyph('trend')}${esc(word('control.chartTitle'))}</h2><p>${esc(word('control.chartLead'))}</p></div>${chartCard(v, chart)}</div>`;
    const moveOf = (id) => k.moves.find((m) => m.lever === id);
    const targets = `<div class="gl-section"><div class="gl-section-head"><h2>${glyph('target')}${esc(word('control.targets'))}</h2><p>${esc(word('control.targetsLead'))}</p></div>
      <ul class="gl-ctl-list">${k.targets.map((t) => `<li>${glyph(S.language.sources[t.kind]?.glyph ?? 'flask')}<div><a href="#${new URLSearchParams({ case: v.id, tab: 'probes', probe: t.probe })}"><b>${esc(t.title)}</b></a> <code>${esc(t.probe)}</code>
        ${(t.read?.expects ?? []).map((e) => `<span class="gl-read ${e.holds ? 'is-good' : 'is-bad'}">${glyph(e.holds ? 'check-circle' : 'alert')}<code>expect ${esc(e.expect)}</code><b>${esc(e.value)}</b></span>`).join('')}</div></li>`).join('')}</ul></div>`;
    const causes = `<div class="gl-section"><div class="gl-section-head"><h2>${glyph('finding')}${esc(word('control.causes'))}</h2><p>${esc(word('control.causesLead'))}</p></div>
      <ul class="gl-ctl-list">${k.causes.map((c) => `<li>${tileOf(v.path.hops[c.hop], 'gl-tile-sm')}<div><b>${esc(c.title)}</b> <span class="gl-muted">${esc(c.hopName)}</span>
        <span class="gl-ctl-cause ${c.stands ? 'is-bad' : c.stood ? 'is-good' : ''}">${esc(word(c.stands ? 'control.cause.stands' : c.stood ? 'control.cause.gone' : 'control.cause.never'))}</span>
        <span class="gl-ctl-levers">${c.levers.length ? c.levers.map((id) => { const m = moveOf(id); return tip(`<span class="gl-ctl-lever" tabindex="0">${glyph(m.glyph)}</span>`, `<b>${esc(m.label)}</b><span>${esc(m.hopName)}</span><span class="gl-tip-value">${esc([m.step, m.limit].filter(Boolean).join(' · '))}</span>`); }).join('') : `<span class="gl-muted">${esc(word('control.cause.outside'))}</span>`}</span></div></li>`).join('')}</ul></div>`;
    const pct = (m, x) => (((x - m.span.lo) / (m.span.hi - m.span.lo || 1)) * 100).toFixed(1);
    const moves = `<div class="gl-section"><div class="gl-section-head"><h2>${glyph('sliders')}${esc(word('control.moves'))}</h2><p>${esc(word('control.movesLead'))}</p></div>
      <div class="gl-ctl-moves">${k.moves.map((m) => `<div class="gl-ctl-move${m.moved ? ' is-moved' : ''}">
        <div class="gl-ctl-move-head">${tip(`<span class="gl-lever-label" tabindex="0">${glyph(m.glyph)}${esc(m.label)}</span>`, `<b>${esc(m.label)}</b><span>${esc(m.about)}</span>`)}<span class="gl-muted">${esc(m.hopName)}</span></div>
        <p class="gl-ctl-rule">${glyph(word(`control.toward.${m.toward}.glyph`))}${esc([m.step, m.limit].filter(Boolean).join(' · '))}</p>
        <div class="gl-ctl-span" role="img" aria-label="${esc(word('control.move.aria', { label: m.label, from: m.from, to: m.to, limit: m.limit }))}" style="--from:${pct(m, m.span.from)}%;--to:${pct(m, m.span.to)}%;--limit:${pct(m, m.span.limit)}%"><span class="gl-ctl-span-run"></span><span class="gl-ctl-span-limit"></span><span class="gl-ctl-span-dot is-from"></span><span class="gl-ctl-span-dot is-to"></span></div>
        <p class="gl-ctl-values">${m.moved ? `<s>${esc(m.from)}</s>${glyph('arrow-right')}<b>${esc(m.to)}</b>` : `<span>${esc(m.from)}</span>`}</p></div>`).join('')}</div></div>`;
    const tail = `<div class="gl-ctl-grid"><div class="gl-section"><div class="gl-section-head"><h2>${glyph('digest')}${esc(word('control.cost'))}</h2><p>${esc(word('control.costLead'))}</p></div>
        <ul class="gl-ctl-cost"><li>${glyph('check-circle')}<span>${esc(k.cost.hold)}</span></li><li>${glyph('flight')}<span>${esc(k.cost.change)}</span></li><li>${glyph('database')}<span>${esc(k.cost.kept)}</span></li></ul></div>
      <div class="gl-section"><div class="gl-section-head"><h2>${glyph('braces')}${esc(word('control.asData'))}</h2><p>${esc(word('control.asDataLead'))}</p></div>${codeCopy(k.code)}<h4>${esc(word('drawer.run'))}</h4>${codeCopy(k.tool)}</div></div>`;
    return `${head}${rounds}${plot}<div class="gl-ctl-grid">${targets}${causes}</div>${moves}${tail}`;
  }
  /** One round: what it read, what it decided and why, the plan by its digest, who approved it, and what it cost. */
  function roundCard(v, k, r, here) {
    const steps = ['read', 'decide', 'plan', 'approve', 'apply'];
    const at = { holds: 1, stuck: 2, waiting: 3, applied: 5 }[r.state];
    const stepper = r.plan ? `<ol class="gl-steps">${steps.map((s, i) => `<li class="${i < at ? 'is-done' : i === at ? 'is-now' : ''}">${glyph(word(`control.step.${s}.glyph`))}<span>${esc(word(`control.step.${s}`))}</span></li>`).join('')}</ol>` : '';
    const reads = r.reads.flatMap((x) => x.expects.map((e) => `<span class="gl-read ${e.holds ? 'is-good' : 'is-bad'}">${glyph(e.holds ? 'check-circle' : 'alert')}<span>${esc(x.title)}</span><b>${esc(e.value)}</b><code>${esc(e.expect)}</code></span>`)).join('');
    const changes = r.changes.length ? `<h4>${esc(word('control.round.decided'))}</h4><ul class="gl-round-changes">${r.changes.map((ch) => `<li>${glyph(ch.glyph)}<span class="gl-round-what"><b>${esc(ch.label)}</b> <span class="gl-muted">${esc(ch.hopName)}</span><span class="gl-round-why">${esc(word('control.round.because', { causes: ch.causes.map((c) => c.title).join('; ') }))}</span></span><span class="gl-num"><s>${esc(ch.fromText)}</s>${glyph('arrow-right')}<b>${esc(ch.toText)}</b></span></li>`).join('')}</ul>` : '';
    const notes = [...r.spent.map((x) => `<li>${glyph('lock')}<span>${esc(word('control.round.spent', { title: x.title }))}</span></li>`), ...r.outside.map((x) => `<li>${glyph('info')}<span>${esc(word('control.round.outside', { title: x.title, hop: x.hopName }))}</span></li>`)].join('');
    const plan = r.plan ? `<details class="gl-round-plan"><summary>${glyph('revision')}${esc(word('control.round.plan', { digest: r.plan.digest.slice(0, 12), n: r.plan.resources.length }))}</summary><ul class="gl-round-resources">${r.plan.resources.map((a) => `<li><code>${esc(a)}</code></li>`).join('')}</ul>${diffFiles(r.plan.files)}</details>` : '';
    const fill = { digest: r.plan?.digest.slice(0, 12) ?? '', from: r.spend, to: r.spendAfter ?? '', most: k.budget?.text ?? '', every: k.every };
    const said = r.state === 'applied' && r.overBudget ? word('control.say.applied.budget', fill) : r.state === 'applied' ? word(`control.say.applied.${r.by}`, fill) : r.state === 'waiting' && r.overBudget ? word('control.say.waiting.budget', fill) : word(`control.say.${r.state}`, fill);
    const says = `<p class="gl-round-say">${glyph(word(`control.state.${r.state}.glyph`))}<span>${esc(said)}</span></p>`;
    const actions = r.state === 'waiting' ? `<div class="gl-plan-actions"><a class="gl-btn gl-btn-primary" href="${here({ approved: k.next })}">${glyph('key')}${esc(word('control.approve'))}</a>${r.settings ? `<a class="gl-btn" href="#${new URLSearchParams({ case: v.id, tab: 'change' })}&${esc(r.settings)}">${glyph('sliders')}${esc(word('control.openChange'))}</a>` : ''}</div>` : '';
    return `<li class="gl-round gl-round-${esc(r.state)}" id="round-${r.n}">
      <header class="gl-round-head"><span class="gl-round-n">${r.n}</span><div><b>${esc(word('control.round.label', { n: r.n }))}</b><span class="gl-muted">${esc(r.when)}</span></div><span class="gl-verdict gl-v-${esc(word(`control.state.${r.state}.tone`))}">${glyph(word(`control.state.${r.state}.glyph`))}${esc(word(`control.state.${r.state}`))}</span></header>
      ${stepper}<div class="gl-round-reads">${reads}</div>${changes}${notes ? `<ul class="gl-round-notes">${notes}</ul>` : ''}${plan}${says}${actions}
      <p class="gl-round-cost">${glyph('digest')}${esc(r.cost.text)}</p></li>`;
  }
  /** A probe's text, drawn from the parser's own tokens, errors underlined. */
  function paintCode(text, tokens = [], errors = []) {
    let out = '', at = 0;
    const bad = (t) => errors.some((e) => e.start < t.end && t.start < e.end);
    for (const t of [...tokens].sort((a, b) => a.start - b.start)) {
      if (t.start < at) continue;
      out += esc(text.slice(at, t.start));
      out += `<span class="gl-tk gl-tk-${esc(t.kind)}${bad(t) ? ' is-err' : ''}">${esc(text.slice(t.start, t.end))}</span>`;
      at = t.end;
    }
    out += esc(text.slice(at));
    if (errors.some((e) => e.start >= text.length)) out += '<span class="gl-tk is-err gl-tk-gap"> </span>';
    return `${out}\n`;
  }
  /** Google's requests a probe compiles to, each as its API takes it. */
  function compiledBlock(compiled) {
    if (!compiled) return '';
    const reqs = compiled.requests.map((r) => {
      const rows = Object.entries(r).filter(([k, x]) => k !== 'name' && x !== undefined && !(Array.isArray(x) && !x.length));
      const json = JSON.stringify(Object.fromEntries(rows), null, 2);
      return `<div class="gl-query"><div class="gl-diff-head">${glyph('signal')}<code>${esc(r.name)}</code><button type="button" class="gl-btn gl-btn-ghost" data-act="copy" data-copy="${esc(json)}">${glyph('copy')}${esc(word('copy'))}</button></div>
        <dl class="gl-params">${rows.map(([k, x]) => `<dt><code>${esc(k)}</code></dt><dd><code>${esc(Array.isArray(x) ? x.join(', ') : x)}</code></dd>`).join('')}</dl></div>`;
    }).join('');
    const promql = compiled.promql ? `<div class="gl-query"><div class="gl-diff-head">${glyph('braces')}<span>${esc(word('query.promql'))}</span><button type="button" class="gl-btn gl-btn-ghost" data-act="copy" data-copy="${esc(compiled.promql)}">${glyph('copy')}${esc(word('copy'))}</button></div><pre class="gl-code">${esc(compiled.promql)}</pre></div>` : '';
    return reqs + promql;
  }
  /** How a probe is kept as code, or why it cannot be. */
  function keepBlock(keep) {
    if (!keep) return '';
    if (!keep.hcl) return `<p class="gl-muted gl-keep-why">${glyph('info')}${esc(word(`probe.keep.why.${keep.why}`))}</p>`;
    return `<div class="gl-diff"><div class="gl-diff-head">${glyph('braces')}<code>${esc(keep.resource)}</code><span class="gl-muted">${esc(word(`probe.keep.${keep.kind}`))}</span><button type="button" class="gl-btn gl-btn-ghost" data-act="copy" data-copy="${esc(keep.hcl)}">${glyph('copy')}${esc(word('copy'))}</button></div><pre class="gl-code">${esc(keep.hcl)}</pre></div>`;
  }
  /** A probe the page shows: its text and the requests it makes, with the way to open it in the editor. */
  function probeBlock(v, pv) {
    const open = v.probes.some((x) => x.id === pv.id) ? new URLSearchParams({ case: v.id, tab: 'probes', probe: pv.id }) : new URLSearchParams({ case: v.id, tab: 'probes', src: pv.text });
    return `<div class="gl-probe-block"><div class="gl-diff-head">${glyph(S.language.sources[pv.kind]?.glyph ?? 'flask')}<span>${esc(pv.title)}</span><a class="gl-btn gl-btn-ghost" href="${PAGE === 'review' ? `${BASE}prototype.html` : ''}#${open}">${glyph('external')}${esc(word('probe.open'))}</a></div>
      <pre class="gl-code gl-probe-code">${paintCode(pv.text, pv.tokens, pv.errors)}</pre>${compiledBlock(pv.compiled)}</div>`;
  }

  // ---- Probes: written in the probe language, read as you type, run when asked
  function probesTab(v, h) {
    const draft = h.src ?? null;
    const sel = !draft ? (h.probe && v.probes.some((p) => p.id === h.probe) ? h.probe : v.probes[0]?.id) : null;
    const text = draft ?? v.probes.find((p) => p.id === sel)?.text ?? '';
    const list = v.probes.map((p) => `<li><a class="gl-probe-item${sel === p.id ? ' is-on' : ''}" href="#${new URLSearchParams({ case: v.id, tab: 'probes', probe: p.id })}"${sel === p.id ? ' aria-current="true"' : ''}>${glyph(S.language.sources[p.kind]?.glyph ?? 'flask')}<span class="gl-probe-text"><b>${esc(p.title)}</b><code>${esc(p.id)}</code></span>${p.keep?.hcl ? tip(`<span class="gl-keep-dot" tabindex="0">${glyph('braces')}</span>`, esc(word(`probe.keep.${p.keep.kind}`)), 'gl-tip-left') : ''}</a></li>`).join('');
    const templates = Object.keys(S.language.templates).map((k) => `<a class="gl-chip" href="#${new URLSearchParams({ case: v.id, tab: 'probes', src: S.language.templates[k] })}">${glyph(S.language.sources[k].glyph)}${esc(word('probe.new', { kind: k }))}</a>`).join('');
    return `<div class="gl-probes">
      <aside class="gl-probe-list"><h2>${glyph('flask')}${esc(word('probe.list'))}</h2><p class="gl-muted">${esc(word('probe.listLead'))}</p><ul>${list}</ul><h3>${esc(word('probe.start'))}</h3><div class="gl-chip-row">${templates}</div></aside>
      <div class="gl-probe-main">
        <div class="gl-editor-head"><h2>${glyph('braces')}${esc(word('probe.editor'))}</h2>
          <div class="gl-editor-actions"><button type="button" class="gl-btn" data-act="probe-tidy" id="gl-pe-tidy" hidden>${glyph('wand')}${esc(word('probe.tidy'))}</button><button type="button" class="gl-btn" data-act="probe-copy">${glyph('copy')}${esc(word('copy'))}</button><button type="button" class="gl-btn gl-btn-primary" data-act="probe-run" aria-keyshortcuts="Meta+Enter Control+Enter">${glyph('play')}${esc(word('probe.run'))}<kbd>${esc(word('probe.runKey'))}</kbd></button></div></div>
        <div class="gl-editor"><pre class="gl-editor-paint" aria-hidden="true" id="gl-pe-paint">${esc(text)}\n</pre><textarea id="gl-pe-text" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="${esc(word('probe.editor'))}" aria-describedby="gl-pe-status">${esc(text)}</textarea></div>
        <div class="gl-pe-status" id="gl-pe-status" role="status" aria-live="polite"></div>
        <div class="gl-suggest" id="gl-pe-suggest"></div>
        <div id="gl-pe-result"></div>
        <div id="gl-pe-out"></div>
        <details class="gl-reference"><summary>${glyph('info')}${esc(word('probe.reference'))}</summary>${reference()}</details>
      </div></div>`;
  }
  /** The language, from its own data: what each source reads, each clause's form, and the words each place takes. */
  function reference() {
    const L = S.language;
    const words = (o) => Object.keys(o).map((k) => `<code>${esc(k)}</code>`).join(' ');
    return `<p class="gl-muted">${esc(L.about)}</p>
      <h4>${esc(word('probe.ref.sources'))}</h4><dl class="gl-ref">${Object.entries(L.sources).map(([k, x]) => `<dt><code>${esc(x.syntax)}</code></dt><dd>${esc(x.about)} <span class="gl-muted">${esc(x.runs)}</span></dd>`).join('')}</dl>
      <h4>${esc(word('probe.ref.clauses'))}</h4><dl class="gl-ref">${L.order.map((k) => `<dt><code>${esc(L.clauses[k].syntax)}</code></dt><dd>${esc(L.clauses[k].about)}</dd>`).join('')}</dl>
      <h4>${esc(word('probe.ref.words'))}</h4><dl class="gl-ref gl-ref-words">
        <dt>${esc(word('probe.ref.aligners'))}</dt><dd>${words(L.aligners)}</dd><dt>${esc(word('probe.ref.reducers'))}</dt><dd>${words(L.reducers)}</dd>
        <dt>${esc(word('probe.ref.ops'))}</dt><dd>${words(L.ops)}</dd><dt>${esc(word('probe.ref.units'))}</dt><dd>${words(L.units)} ${Object.keys(L.durations).map((d) => `<code>${esc(d)}</code>`).join(' ')}</dd>
        <dt>${esc(word('probe.ref.stats'))}</dt><dd>${words(L.stats)}</dd><dt>${esc(word('probe.ref.phases'))}</dt><dd>${words(L.phases)}</dd>
        <dt>${esc(word('probe.ref.regions'))}</dt><dd>${words(L.regions)}</dd><dt>${esc(word('probe.ref.methods'))}</dt><dd>${words(L.analyzes)}</dd><dt>${esc(word('probe.ref.keeps'))}</dt><dd>${words(L.keeps)}</dd></dl>`;
  }
  /** What a run found: where it was answered from, a chart of each series, their statistics, the methods' findings and each expectation. */
  function resultBlock(res) {
    if (!res) return '';
    const head = `<div class="gl-banner gl-state-${esc(res.state)}" role="status">${glyph(word(`probe.state.${res.state}.glyph`))}<div><b>${esc(word(`probe.state.${res.state}`))}</b><p>${esc(res.note)}</p></div></div>`;
    if (res.state !== 'ran') return `<div class="gl-section gl-pe-result">${head}</div>`;
    const c = { id: 'probe-result', ownEvidence: true, title: word('probe.result'), unit: res.series[0]?.unit ?? '', axis: res.axis, lines: res.series.slice(0, 8).map((s) => ({ label: s.label, tone: s.tone, values: s.values })), after: null, second: null, marks: [], threshold: null };
    S.extra[c.id] = c;
    const cols = ['min', 'median', 'p95', 'max', 'now', 'period'].filter((k) => res.series.some((x) => x.stats[k] !== undefined));
    const stats = `<div class="gl-table-wrap"><table class="gl-table"><thead><tr><th scope="col">${esc(word('probe.series'))}</th>${cols.map((k) => `<th scope="col" class="gl-num">${esc(k)}</th>`).join('')}</tr></thead><tbody>${res.series.map((s) => `<tr><th scope="row"><span class="gl-key gl-t-${esc(s.tone)}">${esc(s.label)}</span></th>${cols.map((k) => `<td class="gl-num">${esc(s.stats[k] ?? '')}${s.stats[k] !== undefined ? ` <span class="gl-muted">${esc(k === 'period' ? 's' : s.unit)}</span>` : ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    const analyzed = res.series.flatMap((s) => s.analyze.map((a) => `<li>${glyph(S.methods[a.method].glyph)}<span><b>${esc(S.methods[a.method].label)}</b> · ${esc(s.label)}</span><p>${esc(a.text)}</p></li>`)).join('');
    const expects = (res.expects ?? []).map((e) => `<li class="${e.holds ? 'is-good' : 'is-bad'}">${glyph(e.holds ? 'check-circle' : 'alert')}<code>expect ${esc(e.expect)}</code><span>${esc(e.series)}: ${esc(e.value)}</span><b>${esc(word(e.holds ? 'probe.holds' : 'probe.fails'))}</b></li>`).join('');
    return `<div class="gl-section gl-pe-result">${head}${chartCard(S.view, c)}${stats}${analyzed ? `<h3>${esc(word('probe.analyzed'))}</h3><ul class="gl-analyzed">${analyzed}</ul>` : ''}${expects ? `<h3>${esc(word('probe.expects'))}</h3><ul class="gl-expects">${expects}</ul>` : ''}</div>`;
  }
  /** What the editor says now: the probe as it reads, its errors where they are, what may be written at the caret, and its requests. */
  function paintProbe(r, ran) {
    const ta = document.getElementById('gl-pe-text');
    if (!ta) return;
    document.getElementById('gl-pe-paint').innerHTML = paintCode(ta.value, r.tokens, r.errors);
    const status = document.getElementById('gl-pe-status');
    const issues = [...r.errors.map((e) => ({ ...e, bad: true })), ...r.warnings];
    status.innerHTML = r.probe
      ? `<p class="gl-pe-ok">${glyph('check-circle')}${esc(word('probe.reads', { kind: r.probe.source.kind, n: r.compiled.requests.length }))}</p>${issues.map((e) => `<p class="gl-pe-warn">${glyph('info')}<code>${e.line}:${e.col}</code>${esc(e.message)}</p>`).join('')}`
      : issues.map((e) => `<p class="${e.bad ? 'gl-pe-err' : 'gl-pe-warn'}">${glyph(e.bad ? 'alert' : 'info')}<code>${e.line}:${e.col}</code>${esc(e.message)}</p>`).join('');
    document.getElementById('gl-pe-tidy').hidden = !r.probe || r.canonical;
    const sug = r.suggest?.items ?? [];
    document.getElementById('gl-pe-suggest').innerHTML = sug.length ? `<span class="gl-muted">${esc(word('probe.suggest'))}</span>${sug.slice(0, 14).map((x) => tip(`<button type="button" class="gl-chip" data-act="probe-insert" data-text="${esc(x.text)}" data-start="${r.suggest.start}" data-end="${r.suggest.end}">${esc(x.text.trim())}</button>`, esc(x.about))).join('')}` : '';
    document.getElementById('gl-pe-out').innerHTML = r.probe ? `<div class="gl-section"><div class="gl-section-head"><h2>${glyph('signal')}${esc(word('probe.compiles'))}</h2><p>${esc(word('probe.compilesLead'))}</p></div>${compiledBlock(r.compiled)}<h3>${glyph('braces')}${esc(word('probe.keepTitle'))}</h3>${keepBlock(r.keep)}</div>` : '';
    if (ran) { document.getElementById('gl-pe-result').innerHTML = resultBlock(r.result); sizeCharts(); wireCharts(document.getElementById('gl-pe-result')); }
    else if (!r.probe) document.getElementById('gl-pe-result').innerHTML = '';
  }
  let peSeq = 0, peTimer = 0;
  async function probeFetch(run) {
    const ta = document.getElementById('gl-pe-text');
    if (!ta || !S.view) return;
    const seq = ++peSeq;
    const q = new URLSearchParams({ case: S.view.id, text: ta.value, at: String(ta.selectionStart ?? ta.value.length), ...(run ? { run: '1' } : {}), ...levelsOf(readHash()) });
    let r;
    try { r = await get(`api/probe?${q}`); } catch (e) { document.getElementById('gl-pe-status').innerHTML = `<p class="gl-pe-err">${glyph('alert')}${esc(word('state.unavailable'))}</p>`; return; }
    if (seq !== peSeq) return;
    S.pe = r;
    paintProbe(r, run);
    // The address keeps the text when it is not a saved probe's, and whether it ran, so a link reproduces what is on the screen.
    const h = readHash();
    const saved = S.view.probes.find((p) => p.id === h.probe);
    const next = { ...h, tab: 'probes' };
    if (saved && saved.text === ta.value) delete next.src; else { next.src = ta.value; delete next.probe; }
    if (run) next.run = '1';
    history.replaceState(null, '', `#${new URLSearchParams(next)}`);
  }
  function wireEditor() {
    const ta = document.getElementById('gl-pe-text');
    if (!ta || ta.dataset.wired) return;
    ta.dataset.wired = '1';
    const grow = () => { ta.style.height = 'auto'; ta.style.height = `${ta.scrollHeight + 2}px`; };
    grow();
    ta.addEventListener('input', () => { grow(); document.getElementById('gl-pe-paint').textContent = `${ta.value}\n`; clearTimeout(peTimer); peTimer = setTimeout(() => probeFetch(false), 160); });
    ta.addEventListener('click', () => { clearTimeout(peTimer); peTimer = setTimeout(() => probeFetch(false), 60); });
    ta.addEventListener('keyup', (e) => { if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') { clearTimeout(peTimer); peTimer = setTimeout(() => probeFetch(false), 60); } });
    ta.addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); probeFetch(true); } });
    probeFetch(readHash().run === '1');
  }

  // ---- Evidence: what the selected thing rests on
  function drawer(v) {
    const sel = S.sel;
    let body = '';
    if (sel?.startsWith('chart:')) {
      const c = v.charts.find((x) => x.id === sel.slice(6));
      const pv = c?.probe ? v.probes.find((x) => x.id === c.probe) : null;
      body = c ? `<h3>${esc(c.title)}</h3>${c.metric ? `<p><code>${esc(c.metric)}</code></p>` : ''}${pv ? probeBlock(v, pv) : `<p class="gl-muted">${esc(word('drawer.modelChart'))}</p>${c.reads ? probeBlock(v, c.reads) : ''}`}` : '';
    } else if (sel?.startsWith('method:')) {
      const [, m, fid] = sel.split(':');
      const M = S.methods[m];
      const f = v.findings.find((x) => x.id === fid);
      body = `<h3>${glyph(M.glyph)}${esc(M.label)}</h3><p>${esc(M.rule)}</p><p class="gl-muted">${esc(word('drawer.reads', { what: M.reads }))}</p>${Object.keys(M.policy).length ? `<dl class="gl-params">${Object.entries(M.policy).map(([k, x]) => `<dt><code>${esc(k)}</code></dt><dd><code>${esc(x)}</code></dd>`).join('')}</dl>` : ''}<h4>${esc(word('drawer.run'))}</h4>${codeCopy(M.tool)}${f ? `<p class="gl-muted">${esc(word('drawer.for', { title: f.title }))}</p>` : ''}`;
    } else if (sel?.startsWith('holds:')) {
      const f = v.findings.find((x) => x.id === sel.slice(6));
      body = f ? `<h3>${glyph('verified')}${esc(word('drawer.holds'))}</h3><p>${esc(f.title)}</p>${codeCopy(f.holdsRule)}<p>${verdictChip(f.verdict)} ${esc(word(f.holds ? 'drawer.holdsYes' : 'drawer.holdsNo'))}</p>${f.facts ? `<dl class="gl-params">${Object.entries(f.facts).filter(([k]) => f.holdsRule.includes(`{${k}}`)).map(([k, x]) => `<dt><code>${esc(k)}</code></dt><dd><code>${esc(x)}</code></dd>`).join('')}</dl>` : ''}` : '';
    } else if (sel?.startsWith('lever:')) {
      const l = v.levers.find((x) => x.id === sel.slice(6));
      body = l ? `<h3>${glyph(l.glyph)}${esc(l.label)}</h3><p>${esc(l.about)}</p><dl class="gl-params"><dt>${esc(word('drawer.tool'))}</dt><dd>${esc(word(`iac.tool.${l.iac.tool}`))}</dd><dt>${esc(word('drawer.file'))}</dt><dd><code>${esc(l.iac.file ?? '')}</code></dd><dt>${esc(word('drawer.address'))}</dt><dd><code>${esc(l.iac.address)}</code></dd>${l.iac.attribute ? `<dt>${esc(word('drawer.attribute'))}</dt><dd><code>${esc(l.iac.attribute)}</code></dd>` : ''}<dt>${esc(word('drawer.value'))}</dt><dd>${esc(l.nowText)} → ${esc(l.setText)}</dd></dl>` : '';
    }
    if (!body) {
      const exportsList = v.observed ? `<h4>${esc(word('drawer.exports'))}</h4><ul class="gl-files">${v.observed.exports.map((e) => `<li><code>${esc(e.file)}</code><span class="gl-muted">${esc(word('drawer.digest', { d: e.sha256.slice(0, 12) }))}</span></li>`).join('')}</ul>` : '';
      body = `<h3>${glyph('braces')}${esc(word('drawer.asCode'))}</h3><p>${esc(word('drawer.asCodeLead'))}</p><h4>${esc(word('drawer.case'))}</h4>${codeCopy(`designs/gcp-latency/data/cases/${v.id}.json`)}<h4>${esc(word('drawer.run'))}</h4>${codeCopy(v.tool)}${exportsList}`;
    }
    return `<div class="gl-drawer-head"><h2>${glyph('inspect')}${esc(word('drawer.title'))}</h2>${S.sel ? `<button type="button" class="gl-btn gl-btn-ghost" data-act="select" data-sel="">${glyph('x')}<span class="gl-sr">${esc(word('drawer.clear'))}</span></button>` : ''}</div><div class="gl-drawer-body">${body}</div>`;
  }
  const codeCopy = (text) => `<div class="gl-copy"><pre class="gl-code">${esc(text)}</pre><button type="button" class="gl-btn gl-btn-ghost" data-act="copy" data-copy="${esc(text)}">${glyph('copy')}<span class="gl-sr">${esc(word('copy'))}</span></button></div>`;

  // ---- charts: lines over the case's axis, hover or arrow keys to read a point
  function chartCard(v, c) {
    return `<figure class="gl-chart" data-chart="${esc(c.id)}"><figcaption><span>${esc(c.title)}</span>${c.ownEvidence ? '' : `<button type="button" class="gl-chip gl-chip-ghost" data-act="select" data-sel="chart:${esc(c.id)}">${glyph('signal')}${esc(word('chart.evidence'))}</button>`}</figcaption>
      <div class="gl-plot" tabindex="0" role="img" aria-label="${esc(word('chart.aria', { title: c.title }))}">${chartSVG(v, c)}<div class="gl-readout" hidden></div></div>
      <div class="gl-legend">${[...(c.after ? c.lines.map((l) => ({ ...l, now: true })) : []), ...(c.after ?? c.lines), ...(c.second ? (c.second.after ?? c.second.lines).map((l) => ({ ...l, second: true })) : [])].map((l) => `<span class="gl-key gl-t-${esc(l.tone)}${l.now ? ' is-now' : ''}${l.second ? ' is-second' : ''}">${esc(l.label)}${l.now ? ` · ${esc(word('wf.now'))}` : ''}${l.second ? ` · ${esc(c.second.unit)}` : ''}</span>`).join('')}${c.threshold ? `<span class="gl-key gl-t-limit">${esc(c.threshold.label)}</span>` : ''}<span class="gl-unit">${esc(c.unit)}</span></div></figure>`;
  }
  const H = 170, PL = 44, PR = 40, PT = 12, PB = 22;
  function nice(max) { if (max <= 0) return 1; const e = 10 ** Math.floor(Math.log10(max)); const f = max / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; }
  const chartOf = (id) => S.view?.charts.find((x) => x.id === id) ?? S.extra[id];
  function chartSVG(v, c, W = 640) {
    const ax = c.axis ?? v.axis;
    const n = ax.at.length;
    const all = [...c.lines, ...(c.after ?? [])].flatMap((l) => l.values).filter((x) => x !== null);
    const max = nice(Math.max(...all, c.threshold?.value ?? 0) * 1.08);
    const min = Math.min(0, ...all);
    const xOf = (i) => PL + (i / Math.max(1, n - 1)) * (W - PL - PR);
    const yOf = (val, mx = max, mn = min) => PT + (1 - (val - mn) / (mx - mn || 1)) * (H - PT - PB);
    const path = (vals, yf) => { let d = '', pen = false; vals.forEach((x, i) => { if (x === null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${xOf(i).toFixed(1)},${yf(x).toFixed(1)}`; pen = true; }); return d; };
    const grid = [0, 0.5, 1].map((t) => { const val = min + (max - min) * t; return `<line class="gl-grid" x1="${PL}" x2="${W - PR}" y1="${yOf(val)}" y2="${yOf(val)}"/><text class="gl-axis" x="${PL - 6}" y="${yOf(val) + 3}" text-anchor="end">${esc(fmt(val, max < 5 ? 1 : 0))}</text>`; }).join('');
    const ticks = [];
    if (ax.kind === 'time') ax.at.forEach((iso, i) => { if (i > 0 && (n > 72 ? i % 48 === 0 : i % 6 === 0)) ticks.push([i, n > 72 ? ax.labels[i].replace(/, \d\d:\d\d CST$/, '') : ax.labels[i].replace(/^\w+ \d+, /, '').replace(/ CST$/, '')]); });
    else ax.labels.forEach((lab, i) => { if (/^(00|03|06|09|12|15|18|21):00$/.test(lab)) ticks.push([i, lab]); });
    const lines = (c.after ? c.lines.map((l) => `<path class="gl-line-plot gl-t-${esc(l.tone)} is-now" d="${path(l.values, (x) => yOf(x))}"/>`).join('') : '') + (c.after ?? c.lines).map((l) => `<path class="gl-line-plot gl-t-${esc(l.tone)}" d="${path(l.values, (x) => yOf(x))}"/>`).join('');
    let second = '';
    if (c.second) {
      const vals = [...c.second.lines, ...(c.second.after ?? [])].flatMap((l) => l.values);
      const mx2 = nice(Math.max(...vals) * 1.1);
      second = (c.second.after ?? c.second.lines).map((l) => `<path class="gl-line-plot gl-t-${esc(l.tone)} is-second" d="${path(l.values, (x) => yOf(x, mx2, 0))}"/>`).join('') + `<text class="gl-axis" x="${W - PR + 6}" y="${PT + 4}">${esc(fmt(mx2, 1))}</text><text class="gl-axis" x="${W - PR + 6}" y="${H - PB}">0</text>`;
    }
    const thr = c.threshold ? `<line class="gl-threshold" x1="${PL}" x2="${W - PR}" y1="${yOf(c.threshold.value)}" y2="${yOf(c.threshold.value)}"/>` : '';
    const marks = c.marks.filter((m) => m.index >= 0).map((m) => `<line class="gl-mark" x1="${xOf(m.index)}" x2="${xOf(m.index)}" y1="${PT}" y2="${H - PB}"/>`).join('');
    const every = Math.max(1, Math.ceil(ticks.length / Math.max(2, Math.floor((W - PL - PR) / 64))));
    const tickMarks = ticks.filter((_, k) => k % every === 0).map(([i, lab]) => `<text class="gl-axis" x="${xOf(i)}" y="${H - 6}" text-anchor="middle">${esc(lab)}</text>`).join('');
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="gl-svg">${grid}${thr}${marks}${lines}${second}${tickMarks}<line class="gl-cross" x1="0" x2="0" y1="${PT}" y2="${H - PB}" visibility="hidden"/></svg>`;
  }
  function readout(fig, i) {
    const v = S.view, c = chartOf(fig.dataset.chart);
    if (!c) return;
    const ax = c.axis ?? v.axis;
    const n = ax.at.length;
    i = Math.max(0, Math.min(n - 1, i));
    fig.dataset.index = String(i);
    const cross = fig.querySelector('.gl-cross'), box = fig.querySelector('.gl-readout');
    const W = Number(fig.dataset.w || 640);
    const x = PL + (i / Math.max(1, n - 1)) * (W - PL - PR);
    cross.setAttribute('x1', String(x)); cross.setAttribute('x2', String(x)); cross.setAttribute('visibility', 'visible');
    const rows = [...(c.after ? c.lines.map((l) => ({ ...l, label: `${l.label} · ${word('wf.now')}` })) : []), ...(c.after ?? c.lines), ...(c.second ? (c.second.after ?? c.second.lines) : [])];
    const marks = c.marks.filter((m) => m.index === i).map((m) => `<span class="gl-readout-mark">${esc(m.label)}</span>`).join('');
    box.innerHTML = `<b>${esc(ax.labels[i])}</b>${rows.map((l) => `<span class="gl-t-${esc(l.tone)}">${esc(l.label)} <b>${l.values[i] === null || l.values[i] === undefined ? esc(word('chart.noValue')) : esc(fmt(l.values[i], Math.abs(l.values[i]) < 10 && !Number.isInteger(l.values[i]) ? 2 : 0))}</b></span>`).join('')}${marks}`;
    box.hidden = false;
    box.style.left = `${(x / W) * 100}%`;
    box.classList.toggle('is-left', x > W * 0.6);
  }

  // ---- the command palette
  function palette(v) {
    const items = [
      ...S.cases.map((c) => ({ g: word('palette.cases'), label: c.title, href: `#case=${encodeURIComponent(c.id)}&tab=path`, glyph: 'stopwatch' })),
      ...TABS.map((t) => ({ g: word('palette.tabs'), label: word(`tab.${t}`), href: `#${new URLSearchParams({ ...readHash(), tab: t })}`, glyph: word(`tab.${t}.glyph`) })),
      ...Object.values(v.path.hops).map((hp) => ({ g: word('palette.hops'), label: `${hp.name} · ${hp.short}`, href: `#${new URLSearchParams({ ...readHash(), tab: 'path', hop: hp.id })}`, glyph: hp.glyph })),
      ...v.findings.map((f) => ({ g: word('palette.findings'), label: f.title, href: `#${new URLSearchParams({ ...readHash(), tab: 'findings' })}`, glyph: word(`verdict.${f.verdict}.glyph`), goto: `f-${f.id}` })),
      ...v.probes.map((p) => ({ g: word('palette.probes'), label: p.title, href: `#${new URLSearchParams({ case: v.id, tab: 'probes', probe: p.id })}`, glyph: S.language.sources[p.kind]?.glyph ?? 'flask' })),
      ...v.levers.map((l) => ({ g: word('palette.levers'), label: `${l.label} · ${l.hopName}`, href: `#${new URLSearchParams({ ...readHash(), tab: 'change' })}`, glyph: l.glyph, goto: `lever-${l.id}` })),
    ];
    return `<div class="gl-palette-back" data-act="palette-close"></div><div class="gl-palette" role="dialog" aria-modal="true" aria-label="${esc(word('palette.open'))}">
      <input type="search" class="gl-palette-input" placeholder="${esc(word('palette.placeholder'))}" aria-label="${esc(word('palette.placeholder'))}" aria-controls="gl-palette-list">
      <ul id="gl-palette-list" role="listbox">${items.map((it, i) => `<li role="option" aria-selected="${i === 0}" data-text="${esc(`${it.g} ${it.label}`.toLowerCase())}"><a href="${esc(it.href)}" ${it.goto ? `data-goto="${esc(it.goto)}"` : ''}>${glyph(it.glyph)}<span>${esc(it.label)}</span><span class="gl-muted">${esc(it.g)}</span></a></li>`).join('')}</ul>
      <p class="gl-palette-foot">${esc(word('palette.foot'))}</p></div>`;
  }

  // ---- the review page
  function review() {
    const products = Object.entries(S.catalogue.products).filter(([, p]) => Object.keys(p.signals).length || Object.keys(p.levers).length);
    const loop = ['observe', 'diagnose', 'change', 'plan', 'verify'].map((s, i) => `<li><span class="gl-loop-n">${i + 1}</span>${glyph(word(`review.loop.${s}.glyph`))}<b>${esc(word(`review.loop.${s}`))}</b><span>${esc(word(`review.loop.${s}.about`))}</span></li>`).join('');
    const cases = S.cases.map((c) => `<li><a class="gl-review-case" href="${BASE}prototype.html#case=${encodeURIComponent(c.id)}&tab=findings"><span class="gl-basis gl-basis-${esc(c.basis)}">${esc(c.basisWords)}</span><b>${esc(c.title)}</b><span>${esc(c.symptom)}</span><span class="gl-case-tally">${Object.entries(c.tally).map(([k, n]) => `${verdictChip(k)} ${n}`).join(' ')}</span></a></li>`).join('');
    const catalogue = products.map(([, p]) => `<div class="gl-product">${tileOf(p)}<div><b>${esc(p.title)}</b><span class="gl-muted">${esc(S.catalogue.families[p.family].label)}</span><p>${esc(p.role)}</p>
      <ul class="gl-product-list">${Object.values(p.signals).map((s) => `<li>${tip(`<code tabindex="0">${esc(s.metric)}</code>`, `<b>${esc(s.label)}</b><span>${esc(s.about)}</span>`)}</li>`).join('')}</ul>
      ${Object.keys(p.levers).length ? `<ul class="gl-product-levers">${Object.values(p.levers).map((l) => tip(`<li tabindex="0">${glyph(l.glyph)}${esc(l.label)}</li>`, `<b>${esc(l.label)}</b><span>${esc(l.about)}</span><code>${esc(l.iac.tool === 'apigee-bundle' ? `${l.iac.file} · ${l.iac.element}` : `${l.iac.resource}.${l.iac.attribute}`)}</code>`)).join('')}</ul>` : ''}</div></div>`).join('');
    const ctl = S.reviewViews.find((v) => v.controller);
    const controller = ctl ? `<section class="gl-section" id="controller"><div class="gl-section-head"><h2>${glyph('loop')}${esc(word('review.controller'))}</h2><p>${esc(word('review.controllerLead'))}</p></div>
      <div class="gl-review-ctl"><div><b>${esc(ctl.controller.title)}</b><p class="gl-muted">${esc(ctl.controller.cadence)} · ${esc(word(`control.mode.${ctl.controller.mode}`))}</p></div>
        <ul class="gl-ctl-list">${ctl.controller.causes.map((c) => `<li>${tileOf(ctl.path.hops[c.hop], 'gl-tile-sm')}<div><b>${esc(c.title)}</b> <span class="gl-muted">${esc(c.hopName)}</span><span class="gl-ctl-levers">${c.levers.map((id) => { const m = ctl.controller.moves.find((x) => x.lever === id); return tip(`<span class="gl-ctl-lever" tabindex="0">${glyph(m.glyph)}</span>`, `<b>${esc(m.label)}</b><span>${esc(m.hopName)}</span><span class="gl-tip-value">${esc([m.step, m.limit].filter(Boolean).join(' · '))}</span>`); }).join('') || `<span class="gl-muted">${esc(word('control.cause.outside'))}</span>`}</span></div></li>`).join('')}</ul>
        <a class="gl-btn gl-btn-primary" href="${BASE}prototype.html#${new URLSearchParams({ case: ctl.id, tab: 'control' })}">${glyph('play')}${esc(word('review.tryController'))}</a></div></section>` : '';
    const methods = Object.values(S.methods).map((m) => `<li>${glyph(m.glyph)}<div><b>${esc(m.label)}</b><span class="gl-basis gl-basis-${m.basis === 'observed' ? 'observed' : 'fixture'}">${esc(word(`review.method.${m.basis}`))}</span><p>${esc(m.rule)}</p></div></li>`).join('');
    return `<main class="gl-review">
      <section class="gl-hero"><p class="gl-kicker">${esc(word('review.kicker'))}</p><h1>${esc(word('review.title'))}</h1><p class="gl-lede">${esc(word('review.lede'))}</p>
        <div class="gl-hero-actions"><a class="gl-btn gl-btn-primary" href="${BASE}prototype.html#case=compute-api-404&tab=findings">${glyph('play')}${esc(word('review.tryObserved'))}</a><a class="gl-btn" href="${BASE}prototype.html#case=settlement-closing-hour&tab=change">${glyph('sliders')}${esc(word('review.tryChange'))}</a></div></section>
      <section class="gl-section"><div class="gl-section-head"><h2>${glyph('loop')}${esc(word('review.loop'))}</h2><p>${esc(word('review.loopLead'))}</p></div><ol class="gl-loop">${loop}</ol></section>
      ${controller}
      <section class="gl-section"><div class="gl-section-head"><h2>${glyph('stopwatch')}${esc(word('review.cases'))}</h2><p>${esc(word('review.casesLead'))}</p></div><ul class="gl-review-cases">${cases}</ul></section>
      <section class="gl-section"><div class="gl-section-head"><h2>${glyph('catalog')}${esc(word('review.catalogue'))}</h2><p>${esc(word('review.catalogueLead'))}</p></div><div class="gl-products">${catalogue}</div></section>
      <section class="gl-section" id="probes"><div class="gl-section-head"><h2>${glyph('braces')}${esc(word('review.probes'))}</h2><p>${esc(word('review.probesLead'))}</p></div>
        <div class="gl-review-probes">${S.reviewViews.flatMap((v) => Object.keys(S.language.sources).map((k) => v.probes.find((p) => p.kind === k)).filter(Boolean).map((p) => probeBlock(v, p))).join('')}</div>
        <details class="gl-reference"><summary>${glyph('info')}${esc(word('probe.reference'))}</summary>${reference()}</details></section>
      <section class="gl-section"><div class="gl-section-head"><h2>${glyph('flask')}${esc(word('review.methods'))}</h2><p>${esc(word('review.methodsLead'))}</p></div><ul class="gl-methods">${methods}</ul></section>
      <section class="gl-section"><div class="gl-section-head"><h2>${glyph('blocks')}${esc(word('review.build'))}</h2></div><ul class="gl-build">${['estate', 'probes', 'plan', 'controller', 'layer', 'contracts'].map((k) => `<li>${glyph(word(`review.build.${k}.glyph`))}<p>${esc(word(`review.build.${k}`))}</p></li>`).join('')}</ul></section>
    </main>`;
  }

  // ---- wiring: one listener per root, re-made each draw
  function wire() {
    const app = document.getElementById('gl-app');
    app.onclick = (e) => {
      const t = e.target.closest('[data-act], [data-goto]');
      if (!t) return;
      const act = t.dataset.act;
      if (t.dataset.goto && !act) {
        S.goto = t.dataset.goto; S.palette = false;
        if (t.getAttribute('href') === location.hash || t.getAttribute('href') === `#${location.hash.slice(1)}`) { e.preventDefault(); render(); }
        return;
      }
      if (act === 'theme') { applyTheme(t.dataset.theme); render(); }
      else if (act === 'select') { S.sel = t.dataset.sel || null; render(); document.querySelector('.gl-drawer')?.scrollIntoView({ block: 'nearest' }); }
      else if (act === 'copy') { navigator.clipboard?.writeText(t.dataset.copy ?? '').then(() => { t.classList.add('is-copied'); setTimeout(() => t.classList.remove('is-copied'), 1200); }).catch(() => {}); }
      else if (act === 'plan') { S.plan = Number(t.dataset.to); S.planFor = Object.keys(S.view.set ?? {}).join(); render(); }
      else if (act === 'palette') { openPalette(); }
      else if (act === 'palette-close') { S.palette = false; render(); }
      else if (act === 'signin') { e.preventDefault(); }
      else if (act === 'probe-run') { probeFetch(true); }
      else if (act === 'probe-copy') { const ta = document.getElementById('gl-pe-text'); navigator.clipboard?.writeText(ta?.value ?? '').then(() => { t.classList.add('is-copied'); setTimeout(() => t.classList.remove('is-copied'), 1200); }).catch(() => {}); }
      else if (act === 'probe-tidy' && S.pe?.probe) { const ta = document.getElementById('gl-pe-text'); ta.value = S.pe.text; ta.dispatchEvent(new Event('input')); }
      else if (act === 'probe-insert') {
        const ta = document.getElementById('gl-pe-text');
        ta.focus();
        ta.setRangeText(t.dataset.text, Number(t.dataset.start), Number(t.dataset.end), 'end');
        ta.dispatchEvent(new Event('input'));
      }
    };
    app.onchange = (e) => {
      const t = e.target;
      if (!t.dataset?.lever) return;
      const h = readHash();
      const l = S.view.levers.find((x) => x.id === t.dataset.lever);
      const val = t.type === 'checkbox' ? (t.checked ? 1 : 0) : t.value;
      if (String(val) === String(l.now)) delete h[l.id]; else h[l.id] = val;
      S.focus = `[data-lever="${l.id}"]`;
      writeHash({ ...h, tab: 'change' });
    };
    app.oninput = (e) => {
      const t = e.target;
      if (t.type === 'range' && t.dataset.lever) { const l = S.view.levers.find((x) => x.id === t.dataset.lever); t.nextElementSibling.textContent = `${t.value}${l.unit ? ` ${l.unit}` : ''}`; }
      if (t.classList?.contains('gl-palette-input')) filterPalette(t.value);
    };
    wireCharts(app);
    wireEditor();
    drawEdges();
    sizeCharts();
    if (S.focus) { document.querySelector(S.focus)?.focus(); S.focus = null; }
    if (S.goto) { const id = S.goto; S.goto = null; setTimeout(() => focusId(id), 30); }
    if (S.palette) document.querySelector('.gl-palette-input')?.focus();
    const h = readHash();
    if (h.hop && h.tab !== 'change' && h.tab !== 'findings' && h.tab !== 'verify' && !S.scrolled) { S.scrolled = h.hop; document.getElementById('hop-detail')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    if (!h.hop) S.scrolled = null;
  }
  function wireCharts(root) {
    for (const fig of root.querySelectorAll('.gl-chart')) {
      const plot = fig.querySelector('.gl-plot');
      const len = () => (chartOf(fig.dataset.chart)?.axis ?? S.view.axis).at.length;
      const at = (ev) => { const r = plot.getBoundingClientRect(); const W = Number(fig.dataset.w || 640); const x = ((ev.clientX - r.left) / r.width) * W; return Math.round(((x - PL) / (W - PL - PR)) * (len() - 1)); };
      plot.onpointermove = (ev) => readout(fig, at(ev));
      plot.onpointerleave = () => { fig.querySelector('.gl-readout').hidden = true; fig.querySelector('.gl-cross').setAttribute('visibility', 'hidden'); };
      plot.onkeydown = (ev) => { if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return; ev.preventDefault(); const i = Number(fig.dataset.index ?? len() - 1); readout(fig, i + (ev.key === 'ArrowRight' ? 1 : -1) * (ev.shiftKey ? 12 : 1)); };
      plot.onblur = () => { fig.querySelector('.gl-readout').hidden = true; };
    }
  }
  function focusId(id) { const el = document.getElementById(id); if (!el) return; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('is-landed'); setTimeout(() => el.classList.remove('is-landed'), 1600); el.querySelector('input, select, a, button')?.focus({ preventScroll: true }); }

  // The path's edges, drawn between the hops where the layout put them; again when the layout changes.
  let observer = null;
  function drawEdges() {
    const graph = document.querySelector('.gl-graph');
    if (!graph) return;
    const svg = graph.querySelector('.gl-edges');
    const edges = JSON.parse(graph.dataset.edges);
    const draw = () => {
      const g = graph.getBoundingClientRect();
      svg.setAttribute('viewBox', `0 0 ${g.width} ${g.height}`);
      const stacked = getComputedStyle(graph.querySelector('.gl-cols')).flexDirection === 'column';
      svg.innerHTML = edges.map((e) => {
        const a = document.getElementById(`hop-${e.from}`)?.getBoundingClientRect(), b = document.getElementById(`hop-${e.to}`)?.getBoundingClientRect();
        if (!a || !b) return '';
        if (stacked) { const x1 = a.left - g.left + 18, y1 = a.bottom - g.top, x2 = b.left - g.left + 18, y2 = b.top - g.top; return `<path class="gl-edge" d="M${x1},${y1} C${x1},${(y1 + y2) / 2} ${x2},${(y1 + y2) / 2} ${x2},${y2}"/>`; }
        const x1 = a.right - g.left, y1 = a.top + a.height / 2 - g.top, x2 = b.left - g.left, y2 = b.top + b.height / 2 - g.top, mx = (x1 + x2) / 2;
        return `<path class="gl-edge" d="M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}"/><circle class="gl-edge-dot" r="3" cx="${x2}" cy="${y2}"/>`;
      }).join('');
    };
    draw();
    observer?.disconnect();
    observer = new ResizeObserver(draw);
    observer.observe(graph);
  }

  // Each chart drawn at its own width, so its words keep their size; again when the page's width changes.
  function sizeCharts() {
    for (const fig of document.querySelectorAll('.gl-chart')) {
      const plot = fig.querySelector('.gl-plot');
      const w = Math.round(plot.clientWidth);
      if (!w || Number(fig.dataset.w) === w) continue;
      const c = chartOf(fig.dataset.chart);
      if (!c) continue;
      fig.dataset.w = String(w);
      plot.querySelector('svg').outerHTML = chartSVG(S.view, c, w);
    }
  }
  let sizing = 0;
  window.addEventListener('resize', () => { cancelAnimationFrame(sizing); sizing = requestAnimationFrame(sizeCharts); });

  function openPalette() { S.palette = true; render(); }
  function filterPalette(q) {
    const items = [...document.querySelectorAll('#gl-palette-list li')];
    let first = true;
    for (const li of items) { const show = li.dataset.text.includes(q.toLowerCase().trim()); li.hidden = !show; li.setAttribute('aria-selected', String(show && first)); if (show) first = false; }
  }
  function onKey(e) {
    const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '');
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && PAGE !== 'review') { e.preventDefault(); S.palette ? (S.palette = false, render()) : openPalette(); return; }
    if (e.key === 'Escape' && S.palette) { S.palette = false; render(); return; }
    if (S.palette && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter')) {
      const shown = [...document.querySelectorAll('#gl-palette-list li:not([hidden])')];
      let i = shown.findIndex((li) => li.getAttribute('aria-selected') === 'true');
      if (e.key === 'Enter') {
        e.preventDefault();
        const a = shown[Math.max(0, i)]?.querySelector('a');
        if (!a) return;
        S.palette = false; S.goto = a.dataset.goto ?? null;
        if (a.getAttribute('href') === location.hash) render(); else location.hash = a.getAttribute('href').slice(1);
        return;
      }
      e.preventDefault();
      i = Math.max(0, Math.min(shown.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
      shown.forEach((li, k) => li.setAttribute('aria-selected', String(k === i)));
      shown[i]?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (typing || e.metaKey || e.ctrlKey || e.altKey || PAGE === 'review') return;
    const n = Number(e.key);
    if (n >= 1 && n <= TABS.length) writeHash({ ...readHash(), tab: TABS[n - 1] });
  }

  boot();
})();
