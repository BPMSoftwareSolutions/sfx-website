// Derived wiring (designs/derived-wiring): the prototype. Screens are hash routes (#run, #today, #a-draft, ...); "+still"
// stops motion and "+embed" hides the prototype's controls (the review page frames each screen that way). One canvas
// renderer draws every chain: a card whose rows are operations in order (steps and calls), each call connected to the
// capability it calls. The shell and the router are the orchestration design's (designs/compose-orchestration), copied.
// Records: js/data.js. Icons: the Capability Composer design's snapshot of the live sprite (../capability-composer/js/art.js).
(() => {
  'use strict';
  const D = window.DW_DATA;
  const ART = window.CC_ART;

  /* ================================================================ helpers */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ic = (n, cls) => `<svg class="wb-i${cls ? ` ${cls}` : ''}" aria-hidden="true" focusable="false"><use href="#i-${n}"></use></svg>`;
  const short = (d, n = 10) => { const s = String(d ?? ''); return s.startsWith('sha256:') ? `${s.slice(0, 7 + n)}…` : s.length > n + 2 ? `${s.slice(0, n)}…` : s; };
  const cap = (id) => D.caps[id] || {};
  const revMeta = (id) => { const c = cap(id); return c.rev ? `r${c.rev} · ${short(c.digest, 8)}` : 'not read'; };
  const sx = (icon, html, cls = '') => `<span class="wb-cc-sx${cls ? ` ${cls}` : ''}">${ic(icon, 'wb-i-xs')}<span>${html}</span></span>`;
  const btn = (label, icon, cls = 'wb-btn-ghost', href = '#') => `<a class="wb-btn ${cls} wb-btn-sm" href="${href}">${icon ? ic(icon, 'wb-i-sm') : ''}${esc(label)}</a>`;
  const kind = (tone, icon, word, title = '') => `<span class="oc-kind oc-tone-${tone}"${title ? ` title="${esc(title)}"` : ''}>${ic(icon)}${esc(word)}</span>`;
  const code = (s) => `<code class="oc-code">${esc(s)}</code>`;
  const RUN = D.run;
  const OPS = D.ops;
  const CALLS = OPS.filter((o) => o.role === 'call');
  const ROOT = D.root;
  const TITLE = RUN.objective;
  const SCEN = { root: 'Root scenario', turn: 'Turn', finish: 'Finish' };

  /* ================================================================ the live shell (src/views/workbench/shell.js) */
  const rail = (current) => {
    const link = (icon, label, on, extra = '') => `<a class="wb-rail-btn" href="#" aria-label="${esc(label)}" data-tip="${esc(label)}"${on ? ' aria-current="page"' : ''}>${ic(icon)}${extra}</a>`;
    return `<nav class="wb-rail" aria-label="Workbench">
      <a class="wb-rail-brand" href="#" aria-label="Workbench: new objective" data-tip="Workbench">${ic('brand')}</a>
      <button class="wb-rail-btn" type="button" aria-label="Close sidebar" data-tip="Close sidebar">${ic('sidebar')}</button>
      <span class="wb-rail-div" aria-hidden="true"></span>
      ${link('home', 'Workbench', current === 'chat')}
      ${link('folders', 'Projects · coming soon', false, '<span class="wb-rail-soon" aria-hidden="true"></span>')}
      ${link('canvas', 'Capability Composer', current === 'compose')}
      ${link('hexagons', 'Capability groups · coming soon', false, '<span class="wb-rail-soon" aria-hidden="true"></span>')}
      ${link('network', 'OV3 network', false, '<span class="wb-rail-dot wb-state-ok" aria-hidden="true"></span>')}
      ${link('archive', 'Archived', false)}
      <span class="wb-rail-sep"></span>
      <button class="wb-rail-btn" type="button" aria-label="Keyboard shortcuts" data-tip="Keyboard shortcuts">${ic('keyboard')}</button>
      <span class="wb-rail-btn" aria-label="Account: ${esc(D.me.name)}"><span class="wb-avatar" aria-hidden="true">SJ</span></span>
    </nav>`;
  };
  const sidebar = (current) => {
    const conv = (t, on) => `<div class="wb-conv${on ? ' wb-current' : ''}"><a class="wb-conv-link" href="#run"><span class="wb-conv-title">${esc(t)}</span></a></div>`;
    return `<aside class="wb-side" id="wb-side" aria-label="Sidebar"><div class="wb-side-inner">
      <div class="wb-side-head"><a class="wb-side-brand" href="#">${ic('brand')}<span>Workbench</span></a><span class="wb-side-tag">OV3</span></div>
      <div class="wb-side-actions"><a class="wb-side-row wb-new" href="#">${ic('compose', 'wb-i-sm')}<span>New objective</span></a><button class="wb-side-row" type="button">${ic('search', 'wb-i-sm')}<span>Search</span></button></div>
      <nav class="wb-side-dest" aria-label="Workbench destinations"><a class="wb-side-row" href="#">${ic('folders', 'wb-i-sm')}<span>Projects</span><span class="wb-badge-soon wb-end-badge">Soon</span></a><a class="wb-side-row" href="#b-draft"${current === 'compose' ? ' aria-current="page"' : ''}>${ic('canvas', 'wb-i-sm')}<span>Capability Composer</span></a><a class="wb-side-row" href="#">${ic('network', 'wb-i-sm')}<span>OV3 network</span></a></nav>
      <nav class="wb-side-scroll" aria-label="Conversations"><details class="wb-sec" open><summary class="wb-sec-head"><span class="wb-sec-toggle">Conversations${ic('chev-down', 'wb-i-xs')}</span></summary><div class="wb-sec-body">
        <p class="wb-sec-group">Today</p>${conv(TITLE, current === 'chat')}${conv('Executive financial position', false)}
        <p class="wb-sec-group">Previous 7 days</p>${conv('What’s NVDA market price today?', false)}
      </div></details></nav>
    </div></aside>`;
  };
  const crumb = (icon, label, href = '#') => `<a class="wb-crumb" href="${href}">${ic(icon, 'wb-i-sm')}<span>${esc(label)}</span></a><span class="wb-crumb-sep" aria-hidden="true">/</span>`;
  const title = (t) => `<h1 class="wb-tb-title"><span class="wb-t">${esc(t)}</span></h1>`;
  const page = (icon, t) => `<span class="wb-crumb-sep" aria-hidden="true">/</span><span class="wb-page-title">${ic(icon, 'wb-i-sm')}<span>${esc(t)}</span></span>`;
  const netPill = `<a class="wb-net-pill wb-state-ok" href="#"><span class="wb-pulse" aria-hidden="true"></span><b>OV3</b><span class="wb-sep" aria-hidden="true"></span><span class="wb-pill-lbl">Reachable</span></a>`;
  const shell = (o) => `<a class="wb-skip" href="#wb-view">Skip to content</a>
<div class="wb-app" id="wb-app">
  ${rail(o.area)}${sidebar(o.area)}
  <div class="wb-main" data-wb-route="${esc(o.route)}">
    <div class="wb-ambient" aria-hidden="true"><div class="wb-orb"></div></div>
    <header class="wb-top"><div class="wb-tb-left">${o.top}</div><div class="wb-tb-right">${netPill}${o.topEnd || ''}</div></header>
    ${o.bar ? `<div class="oc-bar">${o.bar}</div>` : ''}
    ${o.raw ? o.body.replace('<div class="oc-stage">', '<div class="oc-stage" id="wb-view" tabindex="-1">') : `<div class="wb-view" id="wb-view" tabindex="-1">${o.body}</div>`}
  </div>
</div>`;

  /* ================================================================ the canvas: a chain of operations, left to right */
  const W0 = 340; const W = 300; const GAP = 92; const HEAD = 46; const ROW = 26; const FOOT = 24; const VGAP = 10;
  /**
   * rows: {type: 'group', label} | {type: 'step'|'call', n, op, badge, sub?, call?: {cap, k, inside, changed?, note?}}
   * o: {root: {name, meta, icon}, rows, selectedRow, selectedCard, zoom, label, legend: [[k, word]], steps}
   */
  function chain(o) {
    const rows = o.rows;
    const rootH = HEAD + rows.length * ROW;
    const cards = []; const links = [];
    let bottom = 0;
    rows.forEach((r, i) => {
      if (r.type !== 'call' || !r.call) return;
      const cy = HEAD + i * ROW + ROW / 2;
      const y = Math.max(cy - 23, bottom ? bottom + VGAP : 0);
      const box = { x: W0 + GAP, y, w: W, h: HEAD + FOOT, r };
      cards.push(box); bottom = y + box.h;
      links.push({ x1: W0, y1: cy, x2: box.x, y2: y + 23, k: r.call.k, sel: o.selectedRow === r.op });
    });
    const width = W0 + GAP + W;
    const height = Math.max(rootH, bottom);
    const rowHtml = (r) => {
      if (r.type === 'group') return `<div class="oc-row dw-group">${ic('stages')}<span>${esc(r.label)}</span></div>`;
      const sel = o.selectedRow === r.op ? ' is-selected' : '';
      const sub = r.sub ? `<span class="dw-sub">${esc(r.sub)}</span>` : '';
      if (r.type === 'step') return `<div class="oc-row is-step${sel}"><span class="oc-n">${r.n}</span>${ic('statement')}<span class="oc-op">${esc(r.op)}</span><span class="oc-grow"></span>${sub}${r.badge || ''}</div>`;
      return `<div class="oc-row${sel}"><span class="oc-n">${r.n}</span>${ic('arrow-right')}<span class="oc-op" title="${esc(r.op)} calls ${esc(r.call?.cap || '')}">${esc(r.op)}</span><span class="oc-grow"></span>${sub}${r.badge || ''}</div>`;
    };
    const rootHtml = `<div xmlns="http://www.w3.org/1999/xhtml" class="oc-card is-root is-comp${o.selectedCard === 'root' ? ' is-selected' : ''}"><div class="oc-card-head">${ic(o.root.icon || 'canvas')}<span class="oc-card-name" title="${esc(o.root.name)}">${esc(o.root.name)}</span><span></span><span class="oc-card-meta">${o.root.meta}</span></div>${rows.map(rowHtml).join('')}</div>`;
    const cardHtml = (b) => {
      const c = b.r.call;
      const id = c.shown || c.cap;
      const meta = c.changed ? `${esc(c.note || 'customized')}` : revMeta(c.cap);
      const inside = c.inside ? `${ic('nest', 'wb-i-xs')}<span>${c.inside} ${c.inside === 1 ? 'call' : 'calls'} inside · by reference</span>` : `${ic('cube', 'wb-i-xs')}<span>no calls inside</span>`;
      return `<div xmlns="http://www.w3.org/1999/xhtml" class="oc-card${o.selectedCard === b.r.op ? ' is-selected' : ''}${c.changed ? ' dw-changed' : ''}${c.inside ? '' : ' is-leaf'}"><div class="oc-card-head">${ic(c.inside ? 'card' : 'cube')}<span class="oc-card-name" title="${esc(id)}">${esc(id)}</span><span></span><span class="oc-card-meta">${meta}</span></div><div class="oc-card-foot">${inside}</div></div>`;
    };
    const path = (l) => { const mx = (l.x1 + l.x2) / 2; return `M${l.x1} ${l.y1} C${mx} ${l.y1}, ${mx} ${l.y2}, ${l.x2} ${l.y2}`; };
    const z = o.zoom || 1;
    const svg = `<svg class="oc-svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(o.label || 'The chain')}">
      <g>${links.map((l) => `<path class="oc-link k-${l.k}${l.sel ? ' is-selected' : ''}" d="${path(l)}"/><circle class="oc-dot k-${l.k}" cx="${l.x1}" cy="${l.y1}" r="3"/><circle class="oc-dot k-${l.k}" cx="${l.x2}" cy="${l.y2}" r="3"/>`).join('')}</g>
      <g><foreignObject x="0" y="0" width="${W0}" height="${rootH}">${rootHtml}</foreignObject>${cards.map((b) => `<foreignObject x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}">${cardHtml(b)}</foreignObject>`).join('')}</g>
    </svg>`;
    const tools = `<div class="oc-tools" role="toolbar" aria-label="Canvas">
      <button class="wb-icon-btn" type="button" aria-label="Fit" title="Fit">${ic('fit', 'wb-i-sm')}</button>
      <button class="wb-icon-btn" type="button" aria-label="Zoom out" title="Zoom out">${ic('zoom-out', 'wb-i-sm')}</button>
      <button class="wb-icon-btn" type="button" aria-label="Zoom in" title="Zoom in">${ic('zoom-in', 'wb-i-sm')}</button>
      <span class="oc-tool-sep" aria-hidden="true"></span>
      ${o.steps !== undefined ? `<a class="oc-tool-txt" href="#${o.stepsHref || 'b-draft'}" aria-pressed="${o.steps ? 'true' : 'false'}">${ic('statement', 'wb-i-sm')}Steps</a>` : ''}
      <a class="oc-tool-txt" href="#outline" aria-pressed="false">${ic('outline', 'wb-i-sm')}Outline</a>
    </div>`;
    const sw = ([k, word]) => `<span class="oc-legend-k"><svg class="oc-swatch" viewBox="0 0 26 8" aria-hidden="true"><path class="oc-link k-${k}" d="M1 4 H25"/></svg>${esc(word)}</span>`;
    const legend = `<div class="oc-legend" aria-label="Legend">${(o.legend || []).map(sw).join('')}<span class="oc-legend-k">${ic('statement', 'wb-i-xs')}Step</span></div>`;
    return `<div class="oc-canvas" tabindex="0" aria-label="${esc(o.label || 'Canvas')}">${tools}<div style="width:${(width + 64) * z}px;height:${(height + 84) * z}px"><div class="oc-zoom" style="transform:scale(${z})">${svg}</div></div>${legend}</div>`;
  }

  /** The rows of the run's 16 operations, grouped by the root's scenario. badgeOf(op) and link(op) vary per screen. */
  function opRows({ steps = true, badgeOf, linkOf, subOf, swap = {} }) {
    const rows = [];
    let group = null;
    for (const o of OPS) {
      if (!steps && o.role === 'step') continue;
      if (steps && o.scenario !== group) { group = o.scenario; rows.push({ type: 'group', label: SCEN[group] }); }
      const r = { type: o.role, n: o.n, op: o.op, badge: badgeOf(o), sub: subOf ? subOf(o) : '' };
      if (o.role === 'call') r.call = { cap: o.calls, k: linkOf(o), inside: D.inside[o.op] || 0, ...(swap[o.op] || {}) };
      rows.push(r);
    }
    return rows;
  }

  /* ================================================================ shared pieces */
  const insp = (eyebrow, h, body, icon = 'inspector') => `<aside class="oc-insp" aria-label="Inspector"><div class="oc-insp-head">${ic(icon, 'wb-i-sm')}<h2><span class="oc-eyebrow">${esc(eyebrow)}</span>${esc(h)}</h2><button class="wb-icon-btn wb-sm" type="button" aria-label="Close inspector">${ic('x', 'wb-i-sm')}</button></div>${body}</aside>`;
  const sec = (h, body) => `<section class="oc-sec"><h3>${esc(h)}</h3>${body}</section>`;
  const dl = (pairs) => `<dl class="oc-dl">${pairs.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const callout = (tone, icon, html) => `<div class="oc-callout oc-tone-${tone}">${ic(icon)}<div>${html}</div></div>`;
  const time = (iso) => iso ? iso.slice(11, 16) : '';
  const STEP_REF = (o) => kind('muted', 'link', 'ref', `By reference: ${o.port} · ${o.digest}`);
  const PINNED = kind('green', 'pin', 'pinned', 'This composition calls exactly this capability, at this revision');
  const RUNTIME = kind('gold', 'question', 'named by the step before', 'The step before this call named the capability to call');
  const MAPPING = {
    traced: kind('green', 'check', 'traced', 'Every field traced to an earlier answer'),
    unreadable: kind('gold', 'lock', 'kept by digest', 'The run keeps this request only by digest: no read returns its fields'),
    'not-captured': kind('danger', 'gap', 'not captured', 'The run did not keep this request'),
  };
  const linkOfA = (o) => (o.kept === 'inline' ? 'TRACED' : 'MISSING');

  const runBar = (extra = '') => `<div class="wb-cc-status" role="group" aria-label="The run">
      ${sx('replay', `Run <code>${esc(RUN.short)}</code> · ${esc(RUN.output.status)} · ${esc(RUN.output.fulfillment)}`)}
      ${sx('route', `16 operations · 6 calls · ${RUN.output.turns} turn`)}
      ${sx('clock', `${esc(time(RUN.started))}–${esc(time(RUN.ended))} UTC · exit ${RUN.exitCode}`, 'wb-cc-sx-quiet')}
      ${extra}
    </div>`;
  const COVER = {
    a: () => sx('gap', '1 of 6 requests derived · 5 need you', 'dw-warn'),
    b: () => sx('alert', '16 of 16 derived · departs from CE1', 'dw-bad'),
    c: () => sx('check-circle', '1 of 1 wired · nothing to do', 'dw-ok'),
  };
  const OPTION = { a: 'A · mapped requests', b: 'B · the run’s own steps', c: 'C · the run’s capability, called' };
  const draftBar = (opt, extra = '', cover = COVER[opt]()) => {
    return `<div class="wb-cc-status" role="group" aria-label="The composition">
      ${sx('derive', `Derived from run <code>${esc(RUN.short)}</code>`)}
      ${sx('meaning', `Candidate r1 · ${OPTION[opt]}`)}
      ${cover}
      ${sx('flask', 'Sample draft', 'wb-cc-sx-quiet')}
      ${extra}
    </div>`;
  };
  const compTop = (sub = '') => `${crumb('canvas', 'Capability Composer', '#c-draft')}${title(TITLE)}${sub}`;
  const rootA = { name: 'Derived composition · A', meta: '6 calls · requests mapped from the run', icon: 'canvas' };
  const rootB = { name: 'Derived composition · B', meta: `16 operations · steps of ${ROOT} r${cap(ROOT).rev}`, icon: 'canvas' };
  const rootC = { name: 'Derived composition · C', meta: `1 call wired · the rest inside it, by reference`, icon: 'canvas' };
  const NESTED = Object.values(D.inside).reduce((a, b) => a + b, 0);
  const OTHERS = new Set([...CALLS.map((o) => o.calls), ...(function all(list) { return list.flatMap((c) => [c.cap, ...all(c.calls || [])]); })(Object.values(D.nested).flat())]).size;
  const INSIDE = kind('muted', 'nest', 'inside c1', `Called by ${ROOT} inside its call, as in the run: drawn by reference, never called again`);
  const DEPARTS = `These ten steps are <code class="oc-code">${esc(ROOT)}</code>’s own operations. Promoting B makes them operations of a new capability: its steps under another identity. CE1: “Doing again what a declared capability does is done by calling it.”`;
  /** C's rows: c1 calls the run's capability with your input; the six calls it made stay inside it. extra: customized rows after c1. */
  const rowsC = (extra = []) => [
    { type: 'group', label: 'Wired' },
    { type: 'call', n: 1, op: 'c1', badge: PINNED, sub: 'takes your input', call: { cap: ROOT, k: 'PINNED', inside: CALLS.length + NESTED } },
    ...extra,
    { type: 'group', label: 'Inside c1, by reference' },
    ...CALLS.map((o) => ({ type: 'call', n: '', op: o.op, badge: INSIDE, call: { cap: o.calls, k: 'INSIDE', inside: D.inside[o.op] || 0 } })),
  ];

  /* ================================================================ screens */
  const S = {};

  S.run = {
    t: 'What the run did',
    note: 'The run’s 16 operations in order: ten steps, six calls. Each call’s request was written by the step just before it.',
    render: () => shell({ area: 'chat', route: 'orchestration', raw: true,
      top: `${crumb('chat', TITLE, '#run')}${title('Orchestration')}`,
      bar: runBar(`${btn('Derive · A', 'derive', 'wb-btn-ghost', '#a-draft')}${btn('Derive · B', 'derive', 'wb-btn-ghost', '#b-draft')}<a class="wb-btn wb-btn-primary wb-btn-sm" href="#c-draft">${ic('derive', 'wb-i-sm')}Derive · C</a>`),
      body: `<div class="oc-stage">${chain({ root: { name: ROOT, meta: revMeta(ROOT), icon: 'card' }, label: 'The run’s operations',
        rows: opRows({ badgeOf: (o) => (o.role === 'step' ? kind('muted', 'statement', 'step') : RUNTIME), linkOf: () => 'REQUEST_NAMED', subOf: (o) => (o.role === 'step' && o.forms ? `forms ${o.forms}` : '') }),
        selectedRow: 'decide', zoom: 0.84, steps: true, stepsHref: 'run', legend: [['REQUEST_NAMED', 'Named by the step before']] })}${insp('The run', 'How each request was made', `
        ${sec('This pursuit', dl([['Objective', esc(TITLE)], ['Capability', `<code>${esc(ROOT)}</code> r${cap(ROOT).rev}`], ['Answer', `${esc(RUN.output.contractId)} · ${esc(RUN.output.status)} · ${esc(RUN.output.fulfillment)}`], ['Report', `${esc(RUN.output.report.ticker)} · ${esc(RUN.output.report.company)} · FPA ${RUN.output.report.fpaScore} ${esc(RUN.output.report.fpaGrade)}`]]))}
        ${sec('Each call’s request', `<p class="oc-note" style="margin:0 0 6px">Written by the step just before it. What the run keeps of each:</p>${dl(CALLS.map((o) => [o.op, `${o.kept === 'inline' ? `<code>${esc(o.request)}</code>` : o.kept === 'digest' ? `${o.bytes.toLocaleString('en-US')} bytes, by digest only` : 'not captured'}<span class="oc-sub" style="display:block;color:var(--muted-2)">formed by <code>${esc(o.formedBy)}</code></span>`]))}`)}
        ${sec('Who chose', `<p class="oc-note" style="margin:0">ask-system-one answered <code class="oc-code">C111538V4952561</code> (generate-executive-financial-report r4952561); <code class="oc-code">decide</code> named that tool and took its arguments from ask-model’s answer.</p>`)}
      `, 'route')}</div>` }),
  };

  S.today = {
    t: 'What the derive does today',
    note: 'Today a derived draft holds cards and no wiring; promoting wires each card to the answer before it. The calls ran; the requests were wrong.',
    render: () => {
      const v15 = D.proofs.v15; const v14 = D.proofs.v14;
      return shell({ area: 'compose', route: 'compose', top: compTop(page('history', 'Today')),
        body: `<div class="oc-page"><h1>Today: cards, no wiring</h1><p class="oc-lede">The derive places all 15 capabilities the run called, and wires none of them. Promotion then wires each card to the answer of the card before it.</p>
          <div class="dw-two">
            <section class="oc-panel"><h2>${ic('replay')}v15: the calls ran, the requests were wrong<span class="oc-grow"></span><span class="oc-kind oc-tone-muted">run ${esc(v15.run)}</span></h2>
              <ol class="dw-answers">${v15.steps.map((s, i) => `<li><span class="n">${i + 1}</span><span><code>${esc(s.calls)}</code></span><span class="oc-kind ${/^READ$/.test(s.answered) ? 'oc-tone-green' : 'oc-tone-danger'}">${esc(s.answered.split(':')[0])}</span></li>`).join('')}</ol>
              <div class="oc-panel-body"><p class="oc-note" style="margin:0">${esc(v15.wiring)}. Every provider was called, in order. Five refused the request they got, and the first hit a database lock (v14 ran at the same moment): a raw answer is not the request a provider takes.</p></div></section>
            <section class="oc-panel"><h2>${ic('check-circle')}v14: the run’s own capability, as one step<span class="oc-grow"></span><span class="oc-kind oc-tone-muted">run ${esc(v14.run)}</span></h2>
              <div class="dw-big"><b>${v14.same} of ${v14.of}</b><span>facts the same as run ${esc(RUN.short)}</span></div>
              <div class="oc-panel-body"><ul class="oc-mini-list">${v14.differs.map((x) => `<li>${ic('difference')}${esc(x)}</li>`).join('')}</ul><p class="oc-note">Nearest to the run, because nothing was rewired: the run’s capability formed every request itself. What differs is where the model chose another path.</p></div></section>
          </div>
          ${callout('gold', 'gap', 'The gap is in derive: it keeps the cards and drops how each request was made. Each way below has the derive wire the draft by default.')}
        </div>` });
    },
  };

  S['a-draft'] = {
    t: 'A · Mapped requests',
    note: 'The six calls as cards, each request a mapping traced from the run. The run lets it trace one of six.',
    render: () => shell({ area: 'compose', route: 'compose', top: compTop(), raw: true, bar: draftBar('a', btn('Review', 'checklist', 'wb-btn-ghost', '#a-promote')),
      body: `<div class="oc-stage">${chain({ root: rootA, label: 'Option A: six calls with mapped requests',
        rows: opRows({ steps: false, badgeOf: (o) => MAPPING[o.kept === 'inline' ? 'traced' : o.kept === 'digest' ? 'unreadable' : 'not-captured'], linkOf: linkOfA }),
        selectedRow: 'act', selectedCard: 'act', zoom: 0.84, legend: [['TRACED', 'Request traced'], ['MISSING', 'Request missing']] })}${insp('Call · 3 of 6', 'act', `
        ${sec('Calls', `<p style="margin:0 0 6px;font-size:13px"><code class="oc-code">generate-executive-financial-report</code> r${cap('generate-executive-financial-report').rev}</p>${PINNED}`)}
        ${sec('Its request, mapped', `<table class="dw-map"><thead><tr><th>Field</th><th>From</th></tr></thead><tbody><tr><td><code>ticker</code></td><td>ask-model’s answer<br><code>result.normalizedResponse.structuredValue.arguments.ticker</code></td></tr></tbody></table><p class="oc-note">In the run: <code class="oc-code">{ticker: "AVGO"}</code>. Traced: the value appears in the answer just before.</p>`)}
        ${sec('The other five', callout('gold', 'gap', `select and model: their requests are kept <b>by digest only</b>, so no field can be read. retain, remember and record: the run <b>did not capture</b> their requests. You would write those five mappings.`))}
      `, 'arrow-right')}</div>` }),
  };

  S['a-gap'] = {
    t: 'A · A request it cannot trace',
    note: 'select: its 14,878-byte request is kept by digest only. Nothing can be traced, so you write the mapping.',
    render: () => shell({ area: 'compose', route: 'compose', top: compTop(), raw: true, bar: draftBar('a'),
      body: `<div class="oc-stage">${chain({ root: rootA, label: 'Option A: six calls with mapped requests',
        rows: opRows({ steps: false, badgeOf: (o) => MAPPING[o.kept === 'inline' ? 'traced' : o.kept === 'digest' ? 'unreadable' : 'not-captured'], linkOf: linkOfA }),
        selectedRow: 'select', selectedCard: 'select', zoom: 0.84, legend: [['TRACED', 'Request traced'], ['MISSING', 'Request missing']] })}${insp('Call · 1 of 6', 'select', `
        ${sec('Calls', `<p style="margin:0 0 6px;font-size:13px"><code class="oc-code">ask-system-one</code> r${cap('ask-system-one').rev}</p>${PINNED}`)}
        ${sec('Its request', callout('gold', 'lock', `The run kept this request as <b>14,878 bytes, by digest only</b>. No SideFX read returns those bytes, so not one field can be traced.`))}
        ${sec('Write its mapping', `<form class="dw-edit" action="#a-gap" aria-label="The request mapping for select">
          <div class="dw-edit-row"><input aria-label="Field name" placeholder="field, e.g. questions"><select aria-label="Its source"><option>Choose a source…</option><option>The composition’s input</option><option>An earlier answer…</option><option>A fixed value</option></select></div>
          <div class="dw-edit-row"><input aria-label="Field name" placeholder="field"><select aria-label="Its source"><option>Choose a source…</option><option>The composition’s input</option><option>An earlier answer…</option><option>A fixed value</option></select></div>
          <p class="dw-hint">ask-system-one takes <code class="oc-code">${esc(cap('ask-system-one').input)}</code>. In the run, request-capability-from-objective-v3’s <code class="oc-code">compose</code> step wrote these questions; here you would write them.</p>
          <div class="oc-actions" style="margin:0"><button class="wb-btn wb-btn-primary wb-btn-sm" type="submit">${ic('check', 'wb-i-sm')}Save mapping</button>${btn('Add field', 'plus')}</div>
        </form>`)}
        ${sec('Not “nothing to do”', `<p class="oc-note" style="margin:0">The same for model, retain, remember and record: five of six requests to write by hand.</p>`)}
      `, 'arrow-right')}</div>` }),
  };

  S['a-promote'] = {
    t: 'A · Review for promotion',
    note: 'The 13 operations A would write. Promotion is not offered while five calls have no mapping.',
    render: () => {
      let n = 0;
      const rows = CALLS.map((o) => {
        const ok = o.kept === 'inline';
        return `<tr class="${ok ? '' : 'dw-missing'}"><td class="oc-num">${++n}</td><td><code>${esc(o.op)}-request</code></td><td><span class="oc-kind oc-tone-muted">names it</span></td><td>Names <code>${esc(o.calls)}</code>; its request ${ok ? 'from the mapping (traced)' : '<b>has no mapping</b>'}</td></tr>
          <tr><td class="oc-num">${++n}</td><td><code>${esc(o.op)}</code></td><td>${PINNED}</td><td>Calls <code>${esc(o.calls)}</code> r${esc(cap(o.calls).rev)}</td></tr>`;
      }).join('') + `<tr><td class="oc-num">${++n}</td><td><code>answer</code></td><td><span class="oc-kind oc-tone-muted">returns</span></td><td>The last call’s answer, as the capability’s result</td></tr>`;
      return shell({ area: 'compose', route: 'compose', top: compTop(page('checklist', 'Review')), bar: draftBar('a'),
        body: `<div class="oc-page"><h1>Review for promotion · A</h1><p class="oc-lede">What A would write: per call, one operation that names the provider and forms its request from the mapping, and one that calls it; then the answer.</p>
          <div class="oc-grid2">
            <section class="oc-panel"><h2>${ic('list')}Operations<span class="oc-grow"></span><span class="oc-kind oc-tone-muted">13</span></h2><table class="oc-table"><thead><tr><th></th><th>Operation</th><th>Kind</th><th>Does</th></tr></thead><tbody>${rows}</tbody></table></section>
            <div style="display:grid;gap:16px;align-content:start">
              ${callout('danger', 'blocks', `<b>Promotion not offered.</b> Five calls have no mapping: <code class="oc-code">select</code>, <code class="oc-code">model</code>, <code class="oc-code">retain</code>, <code class="oc-code">remember</code>, <code class="oc-code">record</code>. Write each mapping, then review again.`)}
              <section class="oc-panel"><h2>${ic('checklist')}Before promoting</h2><ul class="oc-checks">
                <li class="is-ok">${ic('check-circle')}<span>Every call names its capability<small>6 of 6 pinned</small></span></li>
                <li class="is-bad">${ic('alert')}<span>Every request has a mapping<small>1 of 6: act, traced from ask-model’s answer</small></span></li>
                <li class="is-warn">${ic('gap')}<span>Fixed values stay fixed<small>A field you can’t trace to the input or an answer is a value you type: every objective gets it</small></span></li>
              </ul></section>
            </div>
          </div></div>` });
    },
  };

  S['b-draft'] = {
    t: 'B · The run’s own steps',
    note: 'All 16 operations, in order: the six calls pinned, the ten steps that formed their requests by reference. Nothing to do.',
    render: () => shell({ area: 'compose', route: 'compose', top: compTop(), raw: true, bar: draftBar('b', btn('Review', 'checklist', 'wb-btn-primary', '#b-promote')),
      body: `<div class="oc-stage">${chain({ root: rootB, label: 'Option B: the run’s sixteen operations',
        rows: opRows({ badgeOf: (o) => (o.role === 'step' ? STEP_REF(o) : PINNED), linkOf: () => 'PINNED', subOf: (o) => (o.role === 'step' && o.forms ? `forms ${o.forms}` : '') }),
        selectedCard: 'root', zoom: 0.84, steps: true, stepsHref: 'b-draft', legend: [['PINNED', 'Pinned call']] })}${insp('Composition', 'Derived from run ' + RUN.short, `
        ${sec('Meaning', dl([['Input', `<code>${esc(cap(ROOT).input)}</code>`], ['Answer', `<code>${esc(cap(ROOT).outcome)}</code>, written by its <code>return</code> step`], ['Operations', '16, in the run’s order'], ['Steps', `10, each <code>${esc(ROOT)}</code>’s own operation, by its port and digest`], ['Calls', '6, pinned to what the run called']]))}
        ${sec('Derived, nothing to do', `<p class="oc-note" style="margin:0">Every operation is a reference to what the run ran. Nothing of the run’s values is copied: the same steps form the same requests from the same answers.</p>`)}
        ${sec('Departs from the model', callout('danger', 'alert', `${DEPARTS} Choosing B is your decision to depart.`))}
        ${sec('Inside the calls', `<p class="oc-note" style="margin:0">The 29 calls the six made inside (act alone made 27) stay inside them, by reference: drawn, never steps of this composition.</p>`)}
        ${sec('What you can change', `<ul class="oc-mini-list"><li>${ic('pin')}Unpin a call, so it follows its step’s choice</li><li>${ic('pencil')}Call another capability; its step stays</li><li>${ic('connect')}Replace a step with a mapping</li><li>${ic('trash')}Remove a step</li></ul><p class="oc-note">Optional. Each change is a revision; undo takes it back.</p>`)}
      `, 'canvas')}</div>` }),
  };

  S['b-step'] = {
    t: 'B · A step, selected',
    note: 'decide: request-capability-from-objective-v3’s own operation, by reference. It names the tool and forms act’s request.',
    render: () => {
      const o = OPS.find((x) => x.op === 'decide');
      return shell({ area: 'compose', route: 'compose', top: compTop(), raw: true, bar: draftBar('b'),
        body: `<div class="oc-stage">${chain({ root: rootB, label: 'Option B: the run’s sixteen operations',
          rows: opRows({ badgeOf: (x) => (x.role === 'step' ? STEP_REF(x) : PINNED), linkOf: () => 'PINNED', subOf: (x) => (x.role === 'step' && x.forms ? `forms ${x.forms}` : '') }),
          selectedRow: 'decide', zoom: 0.84, steps: true, stepsHref: 'b-step', legend: [['PINNED', 'Pinned call']] })}${insp(`Step · operation ${o.n} of 16`, 'decide', `
          ${sec('A reference', dl([['Capability', `<code>${esc(ROOT)}</code> r${cap(ROOT).rev}`], ['Operation', `<code>${esc(o.op)}</code>`], ['Port', `<code>${esc(o.port)}</code>`], ['Digest', `<code>${esc(short(o.digest, 12))}</code>`]]))}
          ${sec('What it does', `<p class="oc-note" style="margin:0">${esc(o.does)}. It forms <b>act</b>’s request.</p>`)}
          ${sec('In the run', `<div class="dw-req">${esc(o.answers)}</div><p class="oc-note">${o.ms} ms. The same step forms the same request from the same answers.</p>`)}
          ${sec('Change it', `<label class="dw-toggle"><input type="checkbox" checked> Pin <code class="oc-code">act</code> to its card</label><p class="oc-note">On by default: act always calls generate-executive-financial-report. Off: act calls whatever this step names.</p><div class="oc-actions">${btn('Replace with a mapping', 'connect')}${btn('Remove', 'trash', 'wb-btn-quiet')}</div>`)}
          ${sec('Departs from the model', callout('danger', 'alert', `Promotion would make <code class="oc-code">decide</code> an operation of the new capability: ${esc(ROOT)}’s own step under another identity (CE1).`))}
        `, 'statement')}</div>` });
    },
  };

  S['b-promote'] = {
    t: 'B · Review for promotion',
    note: 'The 16 operations B would write, each bound by reference; the root’s return step writes the answer.',
    render: () => {
      const rows = OPS.map((o) => (o.role === 'step'
        ? `<tr class="dw-step"><td class="oc-num">${o.n}</td><td><code>${esc(o.op)}</code></td><td>${kind('muted', 'link', 'step')}</td><td><code>${esc(o.port.replace(`${ROOT}-`, '…-'))}</code><span class="oc-sub">${esc(short(o.digest, 10))}</span></td></tr>`
        : `<tr><td class="oc-num">${o.n}</td><td><code>${esc(o.op)}</code></td><td>${PINNED}</td><td>Calls <code>${esc(o.calls)}</code><span class="oc-sub">r${esc(cap(o.calls).rev)} · ${esc(short(cap(o.calls).digest, 8))}</span></td></tr>`)).join('');
      return shell({ area: 'compose', route: 'compose', top: compTop(page('checklist', 'Review')), bar: draftBar('b'),
        body: `<div class="oc-page"><h1>Review for promotion · B</h1><p class="oc-lede">What B would write: the run’s 16 operations in order, each bound by reference to <code class="oc-code">${esc(ROOT)}</code>’s own port. Its <code class="oc-code">return</code> step writes the answer, <code class="oc-code">${esc(RUN.output.contractId)}</code>.</p>
          <div class="oc-grid2">
            <section class="oc-panel"><h2>${ic('list')}Operations<span class="oc-grow"></span><span class="oc-kind oc-tone-muted">16</span></h2><table class="oc-table"><thead><tr><th></th><th>Operation</th><th>Kind</th><th>Bound to</th></tr></thead><tbody>${rows}</tbody></table></section>
            <div style="display:grid;gap:16px;align-content:start">
              ${callout('danger', 'alert', `<b>Departs from CE1.</b> Promotion would write ${esc(ROOT)}’s ten steps as this capability’s operations. Within the model they would have to be capabilities of their own that a composition calls; today they exist only inside it. Offered only on your decision.`)}
              <section class="oc-panel"><h2>${ic('target')}New capability</h2><div class="oc-panel-body"><form class="oc-form" action="#b-promote">
                <div class="oc-field"><label for="t-id">Capability id</label><input id="t-id" value="generate-executive-financial-report-v16"><span class="oc-help">A sample id; new in <code>sidefx:capabilities</code>.</span></div>
                <div class="oc-actions" style="margin:0"><button class="wb-btn wb-btn-primary wb-btn-sm" type="submit">${ic('admission', 'wb-i-sm')}Promote</button></div>
              </form></div></section>
              <section class="oc-panel"><h2>${ic('checklist')}Before promoting</h2><ul class="oc-checks">
                <li class="is-ok">${ic('check-circle')}<span>Every operation derived<small>16 of 16 from run ${esc(RUN.short)}</small></span></li>
                <li class="is-ok">${ic('check-circle')}<span>Every call pinned<small>6 of 6, to what the run called</small></span></li>
                <li class="is-bad">${ic('alert')}<span>Composes by reference (CE1)<small>10 of 16 operations are ${esc(ROOT)}’s own steps</small></span></li>
              </ul></section>
            </div>
          </div></div>` });
    },
  };

  S['c-draft'] = {
    t: 'C · The run’s capability, called',
    note: 'One call wired: the capability the run called, taking your input whole. The calls it made stay inside it, by reference. Nothing to do.',
    render: () => shell({ area: 'compose', route: 'compose', top: compTop(), raw: true, bar: draftBar('c', btn('Review', 'checklist', 'wb-btn-primary', '#c-promote')),
      body: `<div class="oc-stage">${chain({ root: rootC, label: 'Option C: the run’s capability, called', rows: rowsC(),
        selectedCard: 'root', zoom: 0.84, legend: [['PINNED', 'Pinned call'], ['INSIDE', 'Inside c1, by reference']] })}${insp('Composition', 'Derived from run ' + RUN.short, `
        ${sec('Meaning', dl([['Input', `<code>${esc(cap(ROOT).input)}</code>, passed whole to c1`], ['Calls', `1: <code>${esc(ROOT)}</code> r${cap(ROOT).rev}, pinned`], ['Answer', `c1’s answer, <code>${esc(cap(ROOT).outcome)}</code>`], ['Inside c1', `the ${CALLS.length} calls it made and the ${NESTED} made within them: the run’s other ${OTHERS} capabilities`]]))}
        ${sec('Derived, nothing to do', callout('green', 'check-circle', `One binding: your input to the capability the run called. It forms every request inside it with its own steps, as in the run.`))}
        ${sec('Within the model', `<p class="oc-note" style="margin:0">The composition binds an existing capability as its provider (CE1). Nothing of the run or of the capability is copied.</p>`)}
        ${sec('What you can change', `<ul class="oc-mini-list"><li>${ic('plus')}Add a capability after c1, taking its answer</li><li>${ic('pencil')}Call another capability that takes the same input</li><li>${ic('connect')}Make the calls your own operations: A</li></ul><p class="oc-note">Optional. Each change is a revision; undo takes it back.</p>`)}
      `, 'canvas')}</div>` }),
  };

  S['c-promote'] = {
    t: 'C · Review for promotion',
    note: 'The three operations C would write: the form v14 was promoted in, and ran.',
    render: () => {
      const v14 = D.proofs.v14;
      const rows = `<tr><td class="oc-num">1</td><td><code>c1-request</code></td><td><span class="oc-kind oc-tone-muted">names it</span></td><td>Names <code>${esc(ROOT)}</code>; its request is your input, whole</td></tr>
        <tr><td class="oc-num">2</td><td><code>c1</code></td><td>${PINNED}</td><td>Calls <code>${esc(ROOT)}</code><span class="oc-sub">r${cap(ROOT).rev} · ${esc(short(cap(ROOT).digest, 8))}</span></td></tr>
        <tr><td class="oc-num">3</td><td><code>answer</code></td><td><span class="oc-kind oc-tone-muted">returns</span></td><td>c1’s answer, <code>${esc(cap(ROOT).outcome)}</code>, as the capability’s result</td></tr>`;
      return shell({ area: 'compose', route: 'compose', top: compTop(page('checklist', 'Review')), bar: draftBar('c'),
        body: `<div class="oc-page"><h1>Review for promotion · C</h1><p class="oc-lede">What C would write: one operation that names the run’s capability and passes your input, one that calls it, and the answer. The capabilities it calls, it calls itself, as in the run.</p>
          <div class="oc-grid2">
            <section class="oc-panel"><h2>${ic('list')}Operations<span class="oc-grow"></span><span class="oc-kind oc-tone-muted">3</span></h2><table class="oc-table"><thead><tr><th></th><th>Operation</th><th>Kind</th><th>Does</th></tr></thead><tbody>${rows}</tbody></table></section>
            <div style="display:grid;gap:16px;align-content:start">
              <section class="oc-panel"><h2>${ic('target')}New capability</h2><div class="oc-panel-body"><form class="oc-form" action="#c-promote">
                <div class="oc-field"><label for="t-id">Capability id</label><input id="t-id" value="generate-executive-financial-report-v16"><span class="oc-help">A sample id; new in <code>sidefx:capabilities</code>.</span></div>
                <div class="oc-actions" style="margin:0"><button class="wb-btn wb-btn-primary wb-btn-sm" type="submit">${ic('admission', 'wb-i-sm')}Promote</button></div>
              </form></div></section>
              <section class="oc-panel"><h2>${ic('checklist')}Before promoting</h2><ul class="oc-checks">
                <li class="is-ok">${ic('check-circle')}<span>Every call names its capability<small>1 of 1 pinned</small></span></li>
                <li class="is-ok">${ic('check-circle')}<span>Every request has a mapping<small>1 of 1: your input, whole</small></span></li>
                <li class="is-ok">${ic('check-circle')}<span>Composes by reference (CE1)<small>binds 1 existing capability; nothing copied</small></span></li>
              </ul></section>
              ${callout('green', 'check-circle', `<b>Proven by v14.</b> Promoted in this form, it ran as run <code class="oc-code">${esc(v14.run)}</code>: ${v14.same} of ${v14.of} facts the same as run <code class="oc-code">${esc(RUN.short)}</code>. What differs: ${esc(v14.differs.join('; '))}.`)}
            </div>
          </div></div>` });
    },
  };

  S.customize = {
    t: 'C · Customized',
    note: 'Optional: a capability added after c1, taking its answer (a sample). Marked, and undone in one step.',
    render: () => {
      const added = { type: 'call', n: 2, op: 'c16', badge: kind('orchid', 'pencil', 'customized'), sub: 'takes c1’s answer', call: { cap: 'sample-capability', shown: 'sample-capability', changed: true, note: 'sample · customized', k: 'PINNED', inside: 0 } };
      return shell({ area: 'compose', route: 'compose', top: compTop(), raw: true, bar: draftBar('c', `${sx('pencil', '1 customized', 'wb-cc-sx-quiet')}${btn('Undo', 'undo')}`, sx('check-circle', '2 calls wired · nothing missing', 'dw-ok')),
        body: `<div class="oc-stage">${chain({ root: { ...rootC, meta: '2 calls wired · the rest inside c1, by reference' }, label: 'Option C, customized', rows: rowsC([added]), selectedRow: 'c16', selectedCard: 'c16', zoom: 0.84, legend: [['PINNED', 'Pinned call'], ['INSIDE', 'Inside c1, by reference']] })}${insp('Call · operation 2 of 2', 'c16', `
          ${sec('Calls', `<p style="margin:0 0 6px;font-size:13px"><code class="oc-code">sample-capability</code></p>${kind('orchid', 'pencil', 'customized')}<p class="oc-note">A sample: any declared capability from your catalog.</p>`)}
          ${sec('Its request', `<p class="oc-note" style="margin:0">c1’s answer, whole: the default for a card after another. Pick fields to change it.</p>`)}
          ${sec('The rest', `<p class="oc-note" style="margin:0">c1 is as derived: your input, whole, to <code class="oc-code">${esc(ROOT)}</code>.</p>`)}
          ${sec('Back to derived', `<div class="oc-actions" style="margin-top:0">${btn('Undo', 'undo')}${btn('Restore r1, as derived', 'history')}</div>`)}
        `, 'arrow-right')}</div>` });
    },
  };

  S.outline = {
    t: 'C · The outline',
    note: 'The same draft as a list, for keyboards, screen readers and phones: what is wired, and every call inside it.',
    render: () => {
      const inside = (list) => (list.length ? `<ul>${list.map((c) => `<li><code>${esc(c.op)}</code> → <code>${esc(c.cap)}</code>${inside(c.calls || [])}</li>`).join('')}</ul>` : '');
      const calls = CALLS.map((o) => {
        const nest = D.nested[o.op] || [];
        const summary = `<span class="n"></span>${ic('arrow-right')}<span class="what"><code>${esc(o.op)}</code><small>calls ${esc(o.calls)} r${esc(cap(o.calls).rev)}${nest.length ? ` · ${D.inside[o.op]} inside` : ''}</small></span>${INSIDE}`;
        return `<li>${nest.length ? `<details><summary>${summary}</summary><div class="inside">${inside(nest)}</div></details>` : `<div class="dw-li">${summary}</div>`}</li>`;
      }).join('');
      const items = `<li class="dw-li-group">Wired</li><li><div class="dw-li"><span class="n">1</span>${ic('arrow-right')}<span class="what"><code>c1</code><small>calls ${esc(ROOT)} r${cap(ROOT).rev} · takes your input, whole</small></span>${PINNED}</div></li><li class="dw-li-group">Inside c1, by reference</li>${calls}`;
      return shell({ area: 'compose', route: 'compose', top: compTop(page('outline', 'Outline')), bar: draftBar('c'),
        body: `<div class="oc-page"><h1>Outline</h1><div class="dw-outline-head"><span>1 call wired · ${CALLS.length} calls inside it, ${NESTED} within those</span><span>·</span><span>derived from run ${esc(RUN.short)}</span></div><ol class="dw-ol" aria-label="The composition">${items}</ol></div>` });
    },
  };

  /* ================================================================ router */
  const ORDER = ['run', 'today', 'a-draft', 'a-gap', 'a-promote', 'b-draft', 'b-step', 'b-promote', 'c-draft', 'c-promote', 'customize', 'outline'];
  const html = document.documentElement;
  function route() {
    const parts = location.hash.replace(/^#/, '').split('+');
    const key = parts[0];
    html.classList.toggle('gx-still', parts.includes('still'));
    html.classList.toggle('gx-embed', parts.includes('embed'));
    const main = document.getElementById('main');
    const s = S[key];
    if (!s) {
      main.innerHTML = `<div class="gx-index"><h1>Derived wiring · prototype</h1><p>Three ways a composition derived from run ${esc(RUN.short)} could be wired by default. The run, its operations, its evidence and the v14 and v15 results are real reads of 2026-11-17; the derived drafts are samples. The review page, index.html, frames each screen.</p><ol>${ORDER.map((k) => `<li><a href="#${k}">${esc(S[k].t)}</a> <small>#${k}</small></li>`).join('')}</ol></div>`;
      document.title = 'Prototype · Derived wiring';
      return;
    }
    const i = ORDER.indexOf(key);
    main.innerHTML = s.render() + `<nav class="gx-bar" aria-label="Prototype"><a href="#">Screens</a><a href="#${ORDER[(i + ORDER.length - 1) % ORDER.length]}">‹ Previous</a><span class="gx-where">${i + 1} / ${ORDER.length} · ${esc(s.t)}</span><a href="#${ORDER[(i + 1) % ORDER.length]}">Next ›</a></nav>`;
    document.title = `${s.t} · Derived wiring`;
    split.then((m) => m?.resizable(document.body, D.panels, { key: 'derived-wiring.panels', words: D.words.split }));
  }
  // No frozen panels: circuit maintenance's shared splitter, over the panels this design declares (js/data.js).
  const split = import('../../circuit-maintenance/js/splitter.js').catch(() => null);
  window.DW = { screens: S, order: ORDER };
  document.body.insertAdjacentHTML('afterbegin', ART.sprite);
  window.addEventListener('hashchange', route);
  route();
})();
