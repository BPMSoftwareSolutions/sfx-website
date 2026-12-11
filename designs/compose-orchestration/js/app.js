// Compose orchestrations (designs/compose-orchestration): the prototype. Screens are hash routes (#orchestration,
// #composition, ...); "+still" stops motion and "+embed" hides the prototype's controls (the review page frames each
// screen that way). One canvas renderer draws every tree: a card per capability, a row per operation, a connector per
// call, coloured by the estate's declared kind of call. Sample records: js/data.js. Icons: the Capability Composer
// design's snapshot of the live sprite (../capability-composer/js/art.js).
(() => {
  'use strict';
  const D = window.OC_DATA;
  const ART = window.CC_ART;
  const SPLITTER = import(new URL('../../circuit-maintenance/js/splitter.js', document.currentScript.src).href);

  /* ================================================================ helpers */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ic = (n, cls) => `<svg class="wb-i${cls ? ` ${cls}` : ''}" aria-hidden="true" focusable="false"><use href="#i-${n}"></use></svg>`;
  const short = (d, n = 10) => { const s = String(d ?? ''); return s.startsWith('sha256:') ? `${s.slice(0, 7 + n)}…` : s.length > n + 2 ? `${s.slice(0, n)}…` : s; };
  const cap = (id) => D.caps[id] || {};
  const K = D.kinds;
  const kindOf = (c) => c.pinned ? 'PINNED' : c.kind || 'RUN_ONLY';
  const badge = (k, word) => `<span class="oc-kind oc-tone-${K[k].tone}" title="${esc(K[k].note)}">${ic(K[k].icon)}${esc(word || K[k].short)}</span>`;
  const revMeta = (id) => { const c = cap(id); return c.rev ? `r${c.rev} · ${short(c.digest, 8)}` : 'not read'; };
  const sx = (icon, html, cls = '') => `<span class="wb-cc-sx${cls ? ` ${cls}` : ''}">${ic(icon, 'wb-i-xs')}<span>${html}</span></span>`;
  const btn = (label, icon, cls = 'wb-btn-ghost', href = '#') => `<a class="wb-btn ${cls} wb-btn-sm" href="${href}">${icon ? ic(icon, 'wb-i-sm') : ''}${esc(label)}</a>`;
  const time = (iso) => iso ? iso.slice(11, 16) : '';
  const RUN = D.runs.flight;
  const OBJ = D.objective;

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
    const conv = (t, on) => `<div class="wb-conv${on ? ' wb-current' : ''}"><a class="wb-conv-link" href="#"><span class="wb-conv-title">${esc(t)}</span></a></div>`;
    return `<aside class="wb-side" id="wb-side" aria-label="Sidebar"><div class="wb-side-inner">
      <div class="wb-side-head"><a class="wb-side-brand" href="#">${ic('brand')}<span>Workbench</span></a><span class="wb-side-tag">OV3</span></div>
      <div class="wb-side-actions"><a class="wb-side-row wb-new" href="#">${ic('compose', 'wb-i-sm')}<span>New objective</span></a><button class="wb-side-row" type="button">${ic('search', 'wb-i-sm')}<span>Search</span></button></div>
      <nav class="wb-side-dest" aria-label="Workbench destinations"><a class="wb-side-row" href="#">${ic('folders', 'wb-i-sm')}<span>Projects</span><span class="wb-badge-soon wb-end-badge">Soon</span></a><a class="wb-side-row" href="#composition"${current === 'compose' ? ' aria-current="page"' : ''}>${ic('canvas', 'wb-i-sm')}<span>Capability Composer</span></a><a class="wb-side-row" href="#">${ic('network', 'wb-i-sm')}<span>OV3 network</span></a></nav>
      <nav class="wb-side-scroll" aria-label="Conversations"><details class="wb-sec" open><summary class="wb-sec-head"><span class="wb-sec-toggle">Conversations${ic('chev-down', 'wb-i-xs')}</span></summary><div class="wb-sec-body">
        <p class="wb-sec-group">Today</p>${conv(OBJ, current === 'chat')}${conv('Executive financial position', false)}
        <p class="wb-sec-group">Previous 7 days</p>${conv('What’s NVDA market price today?', false)}${conv('Plan the reporting flights backfill', false)}
      </div></details></nav>
    </div></aside>`;
  };
  const crumb = (icon, label, href = '#') => `<a class="wb-crumb" href="${href}">${ic(icon, 'wb-i-sm')}<span>${esc(label)}</span></a><span class="wb-crumb-sep" aria-hidden="true">/</span>`;
  const title = (t) => `<h1 class="wb-tb-title"><span class="wb-t">${esc(t)}</span></h1>`;
  const netPill = `<a class="wb-net-pill wb-state-ok" href="#"><span class="wb-pulse" aria-hidden="true"></span><b>OV3</b><span class="wb-sep" aria-hidden="true"></span><span class="wb-pill-lbl">Reachable</span></a>`;
  const shell = (o) => `<a class="wb-skip" href="#wb-view">Skip to content</a>
<div class="wb-app${o.raw ? ' wb-side-closed' : ''}" id="wb-app">
  ${rail(o.area)}${sidebar(o.area)}
  <div class="wb-main" data-wb-route="${esc(o.route)}">
    <div class="wb-ambient" aria-hidden="true"><div class="wb-orb"></div></div>
    <header class="wb-top"><div class="wb-tb-left">${o.top}</div><div class="wb-tb-right">${netPill}${o.topEnd || ''}</div></header>
    ${o.bar ? `<div class="oc-bar">${o.bar}</div>` : ''}
    ${o.raw ? o.body : `<div class="wb-view" id="wb-view" tabindex="-1">${o.body}</div>`}
  </div>
</div>`;

  /* ================================================================ the canvas: a tidy tree, left to right */
  const W = 300; const GAP = 76; const HEAD = 46; const ROW = 26; const FOOT = 24; const VGAP = 18;
  // A call's time as an offset from the start of the run whose tree this is (16:18:25.231 UTC, run 94573e62).
  const T0 = 16 * 3600 + 18 * 60 + 25.231;
  const offset = (at) => { const [h, m, s] = at.split(':').map(Number); return `+${(h * 3600 + m * 60 + s - T0).toFixed(1)}s`; };
  /** Rows for one node: its operations when its steps are shown (the report capability declares them), else its calls. */
  function rowsOf(n, key, o) {
    const calls = n.calls.map((c, i) => ({ type: 'call', op: c.op, call: c, childKey: `${key}/${i}`, k: kindOf(c) }));
    if (o.steps && o.steps.has(key) && n.id === 'generate-executive-financial-report') {
      let ci = 0;
      return D.reportOps.map((op) => op.role === 'step' ? { type: 'step', op: op.op, port: op.port } : calls[ci++]);
    }
    const muted = (n.declaredNotCalled && o.showDeclared) ? n.declaredNotCalled.map((d) => ({ type: 'muted', op: d.op, k: d.kind, callee: d.callee })) : [];
    return [...calls, ...muted];
  }
  function layout(root, o) {
    const boxes = []; const links = [];
    function place(n, key, depth, y, via) {
      const open = o.expanded.has(key) && n.calls.length > 0;
      const rows = open ? rowsOf(n, key, o) : [];
      const foot = (!open && n.calls.length) || (open && n.steps && !(o.steps && o.steps.has(key))) || (open && n.declaredNotCalled && !o.showDeclared);
      const h = HEAD + rows.length * ROW + (foot ? FOOT : 0);
      const box = { key, n, x: depth * (W + GAP), y, w: W, h, rows, open, foot, via };
      boxes.push(box);
      let cy = y; let bottom = y + h;
      if (open) {
        rows.forEach((r, i) => {
          if (r.type !== 'call') return;
          const ry = y + HEAD + i * ROW + ROW / 2;
          const child = place(r.call.node, r.childKey, depth + 1, cy, r);
          links.push({ from: box, to: child, x1: box.x + W, y1: ry, x2: child.x, y2: child.y + 23, k: r.k, row: r, key: r.childKey });
          cy = child.bottom + VGAP; bottom = Math.max(bottom, child.bottom);
        });
      }
      box.bottom = bottom;
      return box;
    }
    place(root, o.rootKey || 'root', 0, 0, null);
    const width = Math.max(...boxes.map((b) => b.x + b.w));
    const height = Math.max(...boxes.map((b) => b.bottom));
    return { boxes, links, width, height };
  }
  function rowHtml(r, i, box, o) {
    const sel = o.selectedRow && o.selectedRow === `${box.key}:${r.op}` ? ' is-selected' : '';
    if (r.type === 'step') return `<div class="oc-row is-step${sel}"><span class="oc-n">${i + 1}</span>${ic('statement')}<span class="oc-op">${esc(r.op)}</span><span class="oc-grow"></span><span class="oc-kind oc-tone-muted" title="${esc(r.port)}">step</span></div>`;
    if (r.type === 'muted') return `<div class="oc-row is-muted"><span class="oc-n">·</span>${ic(K[r.k].icon)}<span class="oc-op">${esc(r.op)}</span><span class="oc-grow"></span><span class="oc-kind oc-tone-muted">not called</span></div>`;
    const at = o.times && r.call.at ? `<span class="oc-at" title="${esc(r.call.at)} UTC in run 94573e62">${esc(offset(r.call.at))}</span>` : '';
    return `<div class="oc-row${sel}"><span class="oc-n">${i + 1}</span>${ic('arrow-right')}<span class="oc-op" title="${esc(r.op)} calls ${esc(r.call.node.id)}">${esc(r.op)}</span><span class="oc-grow"></span>${badge(r.k)}${at}</div>`;
  }
  function cardHtml(box, o) {
    const n = box.n; const comp = box.key === 'comp';
    const cls = ['oc-card', box.key === (o.rootKey || 'root') ? 'is-root' : '', comp ? 'is-comp' : '', !n.calls.length ? 'is-leaf' : '', o.selectedCard === box.key ? 'is-selected' : '', o.stale && o.stale === box.key ? 'is-stale' : ''].filter(Boolean).join(' ');
    const name = comp ? D.comp.title : n.id;
    const meta = comp ? `composition · candidate r${D.comp.candidate.revision} · ${short(D.comp.candidate.digest, 8)}` : (o.stale === box.key ? `<b>r${cap(n.id).rev}</b> read · a newer revision declared` : revMeta(n.id));
    const fold = n.calls.length ? `<span class="oc-card-fold">${ic(box.open ? 'chev-down' : 'chev-right', 'wb-i-xs')}</span>` : '';
    const steps = n.steps && box.open && !(o.steps && o.steps.has(box.key)) ? `${ic('statement', 'wb-i-xs')}<span>${n.steps} steps between these calls</span>` : '';
    const hidden = n.declaredNotCalled && box.open && !o.showDeclared ? `<span>${n.declaredNotCalled.length} declared calls not made</span>` : '';
    const closed = !box.open && n.calls.length ? `${ic('nest', 'wb-i-xs')}<span>${n.calls.length} ${n.calls.length === 1 ? 'call' : 'calls'} inside${o.readonlyInside ? ' · read-only' : ''}</span>` : '';
    const foot = box.foot ? `<div class="oc-card-foot">${closed || steps || hidden}</div>` : '';
    return `<div xmlns="http://www.w3.org/1999/xhtml" class="${cls}"><div class="oc-card-head">${ic(comp ? 'canvas' : n.calls.length ? 'card' : 'cube')}<span class="oc-card-name" title="${esc(name)}">${esc(name)}</span>${fold}<span class="oc-card-meta">${meta}</span></div>${box.rows.map((r, i) => rowHtml(r, i, box, o)).join('')}${foot}</div>`;
  }
  function canvas(root, o) {
    const L = layout(root, o);
    const z = o.zoom || 1;
    const path = (l) => { const mx = (l.x1 + l.x2) / 2; return `M${l.x1} ${l.y1} C${mx} ${l.y1}, ${mx} ${l.y2}, ${l.x2} ${l.y2}`; };
    const linkSel = (l) => o.selectedLink && o.selectedLink === l.key ? ' is-selected' : '';
    const svg = `<svg class="oc-svg" width="${L.width}" height="${L.height}" viewBox="0 0 ${L.width} ${L.height}" role="img" aria-label="${esc(o.label || 'Orchestration')}">
      <g>${L.links.map((l) => `<path class="oc-link k-${l.k}${linkSel(l)}" d="${path(l)}"/><circle class="oc-dot k-${l.k}" cx="${l.x1}" cy="${l.y1}" r="3"/><circle class="oc-dot k-${l.k}" cx="${l.x2}" cy="${l.y2}" r="3"/>`).join('')}</g>
      <g>${L.boxes.map((b) => `<foreignObject x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}">${cardHtml(b, o)}</foreignObject>`).join('')}</g>
    </svg>`;
    const tools = `<div class="oc-tools" role="toolbar" aria-label="Canvas">
      <button class="wb-icon-btn" type="button" aria-label="Fit" title="Fit">${ic('fit', 'wb-i-sm')}</button>
      <button class="wb-icon-btn" type="button" aria-label="Zoom out" title="Zoom out">${ic('zoom-out', 'wb-i-sm')}</button>
      <button class="wb-icon-btn" type="button" aria-label="Zoom in" title="Zoom in">${ic('zoom-in', 'wb-i-sm')}</button>
      <span class="oc-tool-sep" aria-hidden="true"></span>
      <a class="oc-tool-txt" href="#${o.stepsHref || 'operations'}" aria-pressed="${o.steps && o.steps.size ? 'true' : 'false'}">${ic('statement', 'wb-i-sm')}Steps</a>
      <a class="oc-tool-txt" href="#outline" aria-pressed="false">${ic('outline', 'wb-i-sm')}Outline</a>
    </div>`;
    const sw = (k) => `<span class="oc-legend-k"><svg class="oc-swatch" viewBox="0 0 26 8" aria-hidden="true"><path class="oc-link k-${k}" d="M1 4 H25"/></svg>${esc(K[k].word)}</span>`;
    const legend = `<div class="oc-legend" aria-label="Kinds of call">${(o.legend || ['REQUEST_NAMED', 'SCENARIO_CHILD', 'RUN_ONLY']).map(sw).join('')}<span class="oc-legend-k">${ic('statement', 'wb-i-xs')}Step</span></div>`;
    return `<div class="oc-canvas" tabindex="0" aria-label="Canvas">${tools}<div style="width:${(L.width + 64) * z}px;height:${(L.height + 84) * z}px"><div class="oc-zoom" style="transform:scale(${z})">${svg}</div></div>${legend}</div>`;
  }

  /* ================================================================ shared pieces */
  const expandedRun = new Set(['root', 'root/2', 'root/2/0', 'root/2/0/0', 'root/2/0/0/0']);
  const runBar = (run, extra = '') => `<div class="wb-cc-status" role="group" aria-label="The run">
      ${sx('replay', `Run <code>${esc(short(run.runId, 8))}</code> · kept ${esc(run.disposition)} · ${esc(run.pursuit)}`)}
      ${sx('route', `${run.calls} calls · ${run.turns} turn`)}
      ${run.flight ? sx('flight', `Flight <code>${esc(run.flight.agentId)}</code> · ${esc(run.flight.state)}`) : sx('gap', 'Not part of a flight', 'is-warn')}
      ${sx('clock', `${esc(time(run.admittedAt))}–${esc(time(run.endedAt))} UTC`, 'wb-cc-sx-quiet')}
      ${extra}
    </div>`;
  const compBar = (rev = 1, extra = '') => `<div class="wb-cc-status" role="group" aria-label="The composition">
      ${sx('derive', `Derived from run <code>${esc(short(D.comp.derivedFrom.runId, 8))}</code> · flight ${esc(D.comp.derivedFrom.flight.state.toLowerCase())}`)}
      ${sx('meaning', `Candidate r${rev} <code>${esc(short(D.comp.candidate.digest, 8))}</code>`)}
      ${sx('layout', `Layout r${D.comp.layout.revision}`, 'wb-cc-sx-quiet')}
      ${sx('pin', 'Calls pinned 6 of 6')}
      ${sx('statement', 'Steps copied 12', 'wb-cc-sx-quiet')}
      ${extra}
    </div>`;

  // The derived composition as a tree: its own operations (the report capability's, copied), each call pinned to what
  // the flight's run called; the called capabilities' own calls read-only inside them.
  const actNode = D.tree.calls.find((c) => c.op === 'act').node;
  const compRoot = { id: 'composition', calls: actNode.calls.map((c) => ({ ...c, pinned: true })), steps: actNode.steps };
  const compRows = (o) => ({ ...o, rootKey: 'comp', steps: o.steps || new Set(['comp']) });
  // rowsOf() shows the report capability's operations for its own node; the composition's root reuses them.
  const compTree = () => ({ ...compRoot, id: 'generate-executive-financial-report' });

  function compCanvas(o = {}) {
    return canvas(compTree(), compRows({ expanded: new Set(['comp']), readonlyInside: true, legend: ['PINNED', 'REQUEST_NAMED', 'RUN_ONLY'], stepsHref: 'composition', label: 'The composition', ...o }));
  }

  const insp = (eyebrow, h, body, icon = 'inspector') => `<aside class="oc-insp" aria-label="Inspector"><div class="oc-insp-head">${ic(icon, 'wb-i-sm')}<h2><span class="oc-eyebrow">${esc(eyebrow)}</span>${esc(h)}</h2><button class="wb-icon-btn wb-sm" type="button" aria-label="Close inspector">${ic('x', 'wb-i-sm')}</button></div>${body}</aside>`;
  const sec = (h, body) => `<section class="oc-sec"><h3>${esc(h)}</h3>${body}</section>`;
  const dl = (pairs) => `<dl class="oc-dl">${pairs.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const callout = (tone, icon, html) => `<div class="oc-callout oc-tone-${tone}">${ic(icon)}<div>${html}</div></div>`;

  /* ================================================================ screens */
  const S = {};

  S.orchestration = {
    t: 'What ran: a pursuit’s orchestration',
    note: 'A flight’s OV3 run, drawn from its evidence: every capability it called, from which operation, in order, coloured by the estate’s declared kind of call.',
    render: () => shell({ area: 'chat', route: 'orchestration',
      top: `${crumb('chat', OBJ)}${title('Orchestration')}`, raw: true,
      bar: runBar(RUN, `<a class="wb-btn wb-btn-primary wb-btn-sm" href="#derive">${ic('derive', 'wb-i-sm')}Derive a composition</a>`),
      body: `<div class="oc-stage">${canvas(D.tree, { expanded: expandedRun, times: true, zoom: 0.9, label: 'The orchestration of the run' })}${insp('The run', 'What OV3 called', `
        ${sec('Where this comes from', `<p class="oc-note" style="margin:0">Drawn from the run’s kept evidence: each call’s capability and the operation that made it (<code class="oc-code">nested-capability-invocation.v1</code>), and their order. Kinds are the estate’s declared composition (<code class="oc-code">read-declared-composition</code>). Nothing here ran again.</p>`)}
        ${sec('This pursuit', dl([['Objective', esc(OBJ)], ['OV3', `<code>request-capability-from-objective-v3</code> r${cap('request-capability-from-objective-v3').rev}`], ['Turns', `${RUN.turns}`], ['Calls', `${RUN.calls}, to 14 capabilities`], ['Work', `<code>act</code> called <code>generate-executive-financial-report</code>`]]))}
        ${sec('Kinds of call', `<ul class="oc-mini-list">${['REQUEST_NAMED', 'SCENARIO_CHILD', 'PORT_MECHANIC', 'RUN_ONLY'].map((k) => `<li>${badge(k, K[k].word)}</li>`).join('')}</ul><p class="oc-note">Most calls in this estate are <b>named at run time</b>: a step computes which capability to call. The run shows which one it was.</p>`)}
        ${sec('Next', `<p class="oc-note" style="margin:0 0 4px">Derive a composition to keep this orchestration as your own candidate: its operations, with every call pinned to what this run called.</p><div class="oc-actions"><a class="wb-btn wb-btn-primary wb-btn-sm" href="#derive">${ic('derive', 'wb-i-sm')}Derive a composition</a>${btn('Outline', 'outline', 'wb-btn-ghost', '#outline')}</div>`)}
      `, 'route')}</div>` }),
  };

  S.operations = {
    t: 'A capability’s own operations',
    note: 'The report capability opened to its 18 operations: 12 steps it does through its own ports, and 6 calls. The composition read lists 4 of the calls; the run shows all 6.',
    render: () => shell({ area: 'chat', route: 'orchestration',
      top: `${crumb('chat', OBJ)}${crumb('route', 'Orchestration', '#orchestration')}${title('generate-executive-financial-report')}`, raw: true,
      bar: runBar(RUN),
      body: `<div class="oc-stage">${canvas(actNode, { rootKey: 'act', expanded: new Set(['act']), steps: new Set(['act']), times: true, zoom: 1, selectedCard: 'act', stepsHref: 'orchestration', label: 'The report capability’s operations' })}${insp('Capability', 'generate-executive-financial-report', `
        ${sec('Declared', dl([['Revision', `r${cap('generate-executive-financial-report').rev}`], ['Digest', `<code>${esc(short(cap('generate-executive-financial-report').digest, 12))}</code>`], ['Input', `<code>${esc(cap('generate-executive-financial-report').input)}</code>`], ['Outcome', `<code>${esc(cap('generate-executive-financial-report').outcome)}</code>`]]))}
        ${sec('Its operations', dl([['In order', '18'], ['Steps', '12 · through its own ports'], ['Calls', '6 · 4 named at run time, 2 through the model port']]) + `<p class="oc-note">A <b>step</b> is an operation the capability’s own port does: a declared statement, a transformation or the model lane. A <b>call</b> invokes another capability.</p>`)}
        ${sec('Two sources, one difference', callout('orchid', 'replay', `The declared composition read lists <code class="oc-code">analyze</code>, <code class="oc-code">scrape</code>, <code class="oc-code">retain</code> and <code class="oc-code">deliver</code>. The run also shows <code class="oc-code">model</code> and <code class="oc-code">review-model</code> calling <code class="oc-code">ask-model</code> through the projected-invocation port. Both are drawn; those two say “shown by the run”.`))}
        ${sec('Intent', `<p class="oc-note" style="margin:0">${esc(cap('generate-executive-financial-report').intent)}</p>`)}
      `, 'card')}</div>` }),
  };

  S.derive = {
    t: 'Derive a composition',
    note: 'Choosing what the composition starts from. The default is what OV3’s act called: the work, not OV3’s own pursuit.',
    render: () => shell({ area: 'chat', route: 'orchestration',
      top: `${crumb('chat', OBJ)}${title('Orchestration')}`, raw: true,
      bar: runBar(RUN),
      body: `<div class="oc-stage is-wide" style="position:relative">${canvas(D.tree, { expanded: expandedRun, times: true, zoom: 0.9, selectedCard: 'root/2' })}
        <div class="oc-scrim"><form class="oc-sheet" method="post" action="#composition" aria-labelledby="derive-h">
          <div class="oc-sheet-head">${ic('derive')}<h2 id="derive-h">Derive a composition</h2><a class="wb-icon-btn wb-sm" href="#orchestration" aria-label="Close">${ic('x', 'wb-i-sm')}</a></div>
          <div class="oc-sheet-body">
            <fieldset style="border:0;margin:0;padding:0;display:grid;gap:8px"><legend class="oc-note" style="margin:0 0 6px">Start from</legend>
              <label class="oc-choice is-on"><input type="radio" name="root" checked><span><b>What OV3’s act called</b><code>generate-executive-financial-report</code> r${cap('generate-executive-financial-report').rev}<small>The work this objective needed. Its 18 operations become the composition’s; OV3 can select the promoted capability next time.</small></span></label>
              <label class="oc-choice"><input type="radio" name="root"><span><b>OV3’s whole pursuit</b><code>request-capability-from-objective-v3</code><small>OV3’s own operations (select, model, act, retain, remember, record) are its pursuit for any objective, not this objective’s work.</small></span></label>
              <label class="oc-choice"><input type="radio" name="root"><span><b>Another capability in this run</b><small>Select a card on the canvas first.</small></span></label>
            </fieldset>
            <div class="oc-carry" role="group" aria-label="What the composition carries"><div><b>12</b>steps, copied by digest from its declaration</div><div><b>6</b>calls, each pinned to what this run called</div><div><b>1 → 1</b>input and outcome contract, as declared</div></div>
            ${callout('green', 'flight', `This run is a planned step of flight <code class="oc-code">${esc(RUN.flight.agentId)}</code>, landed. A composition derived from it can be proposed for promotion.`)}
            <p class="oc-note" style="margin:0">Deriving reads nothing new and runs nothing: it keeps the run’s evidence and the declaration you see as your composition’s revision 1.</p>
          </div>
          <div class="oc-sheet-foot"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="#orchestration">Cancel</a><button class="wb-btn wb-btn-primary wb-btn-sm" type="submit">${ic('derive', 'wb-i-sm')}Derive</button></div>
        </form></div></div>` }),
  };

  const compTop = (sub) => `${crumb('canvas', 'Compositions', '#composition')}${title(D.comp.title)}${sub || ''}`;
  S.composition = {
    t: 'The derived composition',
    note: 'Your candidate: the report capability’s operations, every call pinned to what the flight’s run called. The called capabilities’ own operations are read-only inside them.',
    render: () => shell({ area: 'compose', route: 'compose', top: compTop(), raw: true, bar: compBar(1, `${btn('Review', 'checklist', 'wb-btn-primary', '#review')}`),
      body: `<div class="oc-stage">${compCanvas({ zoom: 0.95, selectedCard: 'comp' })}${insp('Composition', D.comp.title, `
        ${sec('Meaning', dl([['Input', `<code>${esc(D.comp.input)}</code>`], ['Outcome', `<code>${esc(D.comp.outcome)}</code>`], ['Operations', '18 in order'], ['Steps', '12, copied by digest'], ['Calls', '6, pinned']]))}
        ${sec('Derived from', dl([['Run', `<code>${esc(short(D.comp.derivedFrom.runId, 12))}</code>`], ['Flight', `<code>${esc(D.comp.derivedFrom.flight.agentId)}</code> r${D.comp.derivedFrom.flight.planRevision} · ${esc(D.comp.derivedFrom.flight.state)}`], ['Root', `<code>act</code> → <code>${esc(D.comp.derivedFrom.capabilityId)}</code> r${D.comp.derivedFrom.revision}`], ['Read', `${esc(time(D.comp.derivedFrom.readAt))} UTC · you`]]))}
        ${sec('What you can change', `<ul class="oc-mini-list"><li>${ic('pin')}Pin a call, re-pin it, or let a step name it at run time again</li><li>${ic('pencil')}Call a different declared capability</li><li>${ic('move')}Move or remove an operation</li><li>${ic('plus')}Add a call, or a step copied from a declared operation</li></ul><p class="oc-note">Every change is a revision of the candidate. Moving a card is layout and changes nothing else.</p>`)}
      `, 'canvas')}</div>` }),
  };

  S.call = {
    t: 'A call, selected',
    note: 'The analyze call: declared as named at run time, pinned by this composition to what the run called, with the edits a call allows.',
    render: () => shell({ area: 'compose', route: 'compose', top: compTop(), raw: true, bar: compBar(1),
      body: `<div class="oc-stage">${compCanvas({ zoom: 0.95, selectedRow: 'comp:analyze', selectedLink: 'comp/0' })}${insp('Call · operation 2 of 18', 'analyze', `
        ${sec('Calls', `<p style="margin:0 0 6px;font-size:13px"><code class="oc-code">analyze-financial-position</code> r${cap('analyze-financial-position').rev}</p>${badge('PINNED', 'Pinned by this composition')}`)}
        ${sec('As declared', dl([['Kind', badge('REQUEST_NAMED', K.REQUEST_NAMED.word)], ['Named by', '<code>executionTarget</code>, set by the step before it (<code>prepare</code>)'], ['Port', '<code>generic-capability-invocation.v1</code>'], ['Configuration', `<code>${esc(short(D.reportOps[1].configurationDigest, 10))}</code>`]]))}
        ${sec('Shown by', dl([['Run', `<code>${esc(short(RUN.runId, 12))}</code>, 14:02 UTC`], ['Flight', `<code>${esc(RUN.flight.agentId)}</code>`], ['Its own calls', '<code>score</code> → <code>score-financial-performance</code> → …']]))}
        ${sec('Change it', `<div class="oc-actions" style="margin-top:0">${btn('Re-pin', 'refresh')}${btn('Call another…', 'catalog')}${btn('Name at run time', 'question')}${btn('Remove', 'trash', 'wb-btn-quiet')}</div><p class="oc-note">A promoted capability names every call, so a call left to run time blocks promotion. Calling another capability keeps the step that builds its request: whether that request fits is the estate’s answer when it checks or promotes.</p>`)}
      `, 'arrow-right')}</div>` }),
  };

  S.step = {
    t: 'A step, selected',
    note: 'A step is the declaration’s own work. The composition carries it by digest and never writes one.',
    render: () => shell({ area: 'compose', route: 'compose', top: compTop(), raw: true, bar: compBar(1),
      body: `<div class="oc-stage">${compCanvas({ zoom: 0.95, selectedRow: 'comp:prepare' })}${insp('Step · operation 1 of 18', 'prepare', `
        ${sec('Its work', dl([['Port', `<code>${esc(D.reportOps[0].port)}</code>`], ['Configuration', `<code>${esc(short(D.reportOps[0].configurationDigest, 16))}</code>`], ['Copied from', `<code>generate-executive-financial-report</code> r${cap('generate-executive-financial-report').rev}, operation <code>prepare</code>`]]))}
        ${sec('Read-only', callout('accent', 'lock', `The website never writes a step. A step enters a composition only as a copy of a declared operation, held to its configuration digest; promotion refuses a step whose source no longer declares that digest.`))}
        ${sec('Change it', `<div class="oc-actions" style="margin-top:0">${btn('Move up', 'arrow-up')}${btn('Move down', 'chev-down')}${btn('Remove', 'trash', 'wb-btn-quiet')}</div><p class="oc-note">To add a step, copy one from any declared capability’s operations (catalog, then the capability’s Operations tab).</p>`)}
      `, 'statement')}</div>` }),
  };

  S.review = {
    t: 'Review for promotion',
    note: 'The candidate exactly as it would be proposed: every operation, every call pinned, every step by digest, the checks and what the estate will do.',
    render: () => {
      let ci = 0;
      const rows = D.reportOps.map((op, i) => {
        if (op.role === 'step') return `<tr><td class="oc-num">${i + 1}</td><td><code>${esc(op.op)}</code></td><td><span class="oc-kind oc-tone-muted">step</span></td><td><code>${esc(op.port)}</code><span class="oc-sub">${esc(short(op.configurationDigest, 12))}</span></td></tr>`;
        const callee = D.comp.calls[op.op]; ci++;
        return `<tr><td class="oc-num">${i + 1}</td><td><code>${esc(op.op)}</code></td><td>${badge('PINNED')}</td><td><code>${esc(callee)}</code><span class="oc-sub">r${esc(cap(callee).rev)} · ${esc(short(cap(callee).digest, 8))}</span></td></tr>`;
      }).join('');
      return shell({ area: 'compose', route: 'compose', top: compTop(`<span class="wb-crumb-sep" aria-hidden="true">/</span><span class="wb-page-title">${ic('checklist', 'wb-i-sm')}<span>Review</span></span>`), bar: compBar(1),
        body: `<div class="oc-page"><h1>Review for promotion</h1><p class="oc-lede">What you would propose: candidate r${D.comp.candidate.revision} at <code class="oc-code">${esc(short(D.comp.candidate.digest, 12))}</code>. Layout is not part of it.</p>
          <div class="oc-grid2">
            <section class="oc-panel"><h2>${ic('list')}Operations<span class="oc-grow"></span><span class="oc-kind oc-tone-muted">18</span></h2><table class="oc-table"><thead><tr><th></th><th>Operation</th><th>Kind</th><th>Does</th></tr></thead><tbody>${rows}</tbody></table></section>
            <div style="display:grid;gap:16px">
              <section class="oc-panel"><h2>${ic('target')}New capability</h2><div class="oc-panel-body"><div class="oc-form">
                <div class="oc-field"><label for="t-id">Capability id</label><input id="t-id" value="${esc(D.promotion.target.capabilityId)}"><span class="oc-help">New in <code>sidefx:capabilities</code>; refused if it exists.</span></div>
                <div class="oc-field"><label for="t-name">Name</label><input id="t-name" value="${esc(D.promotion.target.name)}" style="font-family:var(--font)"></div>
              </div></div></section>
              <section class="oc-panel"><h2>${ic('check-circle')}Before proposing</h2><ul class="oc-checks">
                <li class="is-ok">${ic('check-circle')}<span>Every call names its capability<small>6 of 6 pinned; none left to run time</small></span></li>
                <li class="is-ok">${ic('check-circle')}<span>Every step is a declared operation, by digest<small>12 of 12 from generate-executive-financial-report r${cap('generate-executive-financial-report').rev}</small></span></li>
                <li class="is-ok">${ic('check-circle')}<span>Every called capability is current<small>Read 14:05 UTC; no newer revision declared</small></span></li>
                <li class="is-ok">${ic('check-circle')}<span>Derived from planned work<small>Flight ${esc(RUN.flight.agentId)}, landed</small></span></li>
              </ul></section>
            </div>
          </div>
          <section class="oc-panel" style="margin-top:16px"><h2>${ic('flight')}What the estate does after you approve</h2><ol class="oc-estate-steps">
            <li><span>Holds the request to <code>composition-promotion-request.v2</code>, operations form<small>The candidate is resolved from your store at this revision and digest</small></span></li>
            <li><span>Writes the capability’s DSL from the operations<small>Steps by their declared configuration, calls as declared children at their revisions</small></span></li>
            <li><span>Compiles it with <code>compile-capability-dsl</code></span></li>
            <li><span>Proves its declared calls equal the candidate’s<small><code>read-declared-composition</code> on the compiled capability</small></span></li>
            <li><span>Declares it and reads it back<small><code>apply-declared-change</code> (capability-from-dsl), <code>read-declared-capability-document</code></small></span></li>
            <li><span>Flies it once with the derivation run’s request<small>Its calls must equal the composition’s, or the answer is NOT_EQUIVALENT</small></span></li>
          </ol></section>
          <div class="oc-approval"><h3>Propose promotion</h3><p>Promote <b>${esc(D.comp.title)}</b>, candidate r${D.comp.candidate.revision} <code class="oc-code">${esc(short(D.comp.candidate.digest, 8))}</code>, as <code class="oc-code">${esc(D.promotion.target.capabilityId)}</code>, as ${esc(D.me.name)}. Nothing runs until you approve; approval holds only while the candidate keeps this revision.</p><div class="oc-actions" style="margin:0"><a class="wb-btn wb-btn-primary wb-btn-sm" href="#promoted">${ic('check', 'wb-i-sm')}Approve and propose</a>${btn('Cancel', '', 'wb-btn-ghost', '#composition')}</div></div>
        </div>` });
    },
  };

  S.promoted = {
    t: 'Promotion answered',
    note: 'The estate’s answer, drawn as it came: the new capability, its proof, and the reuse that remains to be shown.',
    render: () => {
      const a = D.promotion.answer;
      return shell({ area: 'compose', route: 'compose', top: compTop(`<span class="wb-crumb-sep" aria-hidden="true">/</span><span class="wb-page-title">${ic('flight', 'wb-i-sm')}<span>Promotion</span></span>`), bar: compBar(1),
        body: `<div class="oc-page"><h1>Promoted</h1><p class="oc-lede">The estate declared <code class="oc-code">${esc(a.capabilityId)}</code> from your composition and proved it. Its answer is <code class="oc-code">composition-promotion-result.v2</code>.</p>
          <div class="oc-grid2">
            <section class="oc-panel"><div class="oc-big-status">${ic('check-circle')}<div><b>${esc(a.status)}</b><span>${esc(time(a.at))} UTC · as ${esc(D.me.name)}</span></div></div><div class="oc-panel-body">${dl([['Capability', `<code>${esc(a.capabilityId)}</code> r${esc(a.revision)}`], ['Document', `<code>${esc(short(a.documentDigest, 12))}</code>`], ['Declared calls', `${a.declaredCalls}, each a declared child`], ['From', `candidate r${D.comp.candidate.revision} <code>${esc(short(D.comp.candidate.digest, 8))}</code>`]])}</div></section>
            <section class="oc-panel"><h2>${ic('verified')}Proof</h2><ol class="oc-estate-steps">
              <li class="is-ok"><span>Compiled</span></li><li class="is-ok"><span>Declared calls equal the candidate’s<small>6 of 6</small></span></li>
              <li class="is-ok"><span>Read back equal</span></li><li class="is-ok"><span>Proof flight’s calls equal the composition’s<small>Run <code>${esc(short(a.flightRun, 8))}</code></small></span></li>
            </ol></section>
          </div>
          <section class="oc-panel" style="margin-top:16px"><h2>${ic('replay')}Reuse<span class="oc-grow"></span><span class="oc-kind oc-tone-gold">${ic('clock')}not shown yet</span></h2><div class="oc-panel-body"><p class="oc-note" style="margin:0">Promotion is not reuse. Reuse is shown when OV3 pursues “${esc(OBJ)}” again, as a flight, and its act calls <code class="oc-code">${esc(a.capabilityId)}</code>. That flight’s orchestration will draw here.</p><div class="oc-actions">${btn('Open the capability', 'external')}${btn('Back to the composition', 'canvas', 'wb-btn-ghost', '#composition')}</div></div></section>
        </div>` });
    },
  };

  const miniCard = (name, meta, rows, cls = '') => `<div class="oc-card ${cls}"><div class="oc-card-head">${ic('card')}<span class="oc-card-name">${esc(name)}</span><span></span><span class="oc-card-meta">${meta}</span></div>${rows}</div>`;
  const miniRow = (n, op, k, extra = '', cls = '') => `<div class="oc-row ${cls}"><span class="oc-n">${n}</span>${ic('arrow-right')}<span class="oc-op">${esc(op)}</span><span class="oc-grow"></span>${k ? badge(k) : ''}${extra}</div>`;
  S.states = {
    t: 'States',
    note: 'What the canvas and the review say when a source is missing, differs, or has moved on. Each is drawn, never hidden.',
    render: () => shell({ area: 'compose', route: 'compose', top: compTop(`<span class="wb-crumb-sep" aria-hidden="true">/</span><span class="wb-page-title">${ic('layers', 'wb-i-sm')}<span>States</span></span>`),
      body: `<div class="oc-page"><h1>States</h1><p class="oc-lede">Every state below is a fact from a source: the declaration, the composition read, a run, or the promotion’s answer.</p><div class="oc-states">
        <article class="oc-state"><div class="oc-state-art">${miniCard('request-capability-from-objective-v3', revMeta('request-capability-from-objective-v3'), miniRow(7, 'routed-fly', 'REQUEST_NAMED', `<span class="oc-kind oc-tone-danger">${ic('question')}no run</span>`))}</div><h3>Named at run time, never called</h3><p>OV3 declares <code>routed-fly</code>, named at run time, and this pursuit never made it. A composition that keeps such a call has no evidence to pin it from, so <b>promotion refuses it</b> (<code>UNRESOLVED_CALL</code>). Pin it to a declared capability, or remove it.</p></article>
        <article class="oc-state"><div class="oc-state-art">${miniCard('generate-executive-financial-report', revMeta('generate-executive-financial-report'), miniRow(7, 'model', 'RUN_ONLY') + miniRow(10, 'review-model', 'RUN_ONLY'))}</div><h3>Shown by the run only</h3><p>The run called <code>ask-model</code> from <code>model</code> and <code>review-model</code>, through the projected-invocation port; the declared composition read does not list those calls. <b>Drawn from the run, and it says so.</b></p></article>
        <article class="oc-state"><div class="oc-state-art">${miniCard('analyze-financial-position', '<b>r4952552</b> read · a newer revision declared', miniRow(1, 'score', 'REQUEST_NAMED'), 'is-stale')}</div><h3>Declared again since you read it</h3><p>A called capability has a newer revision than the one pinned. <b>Re-pin</b> to the new revision, or keep the one you read; promotion blocks a pin that is no longer current.</p></article>
        <article class="oc-state"><div class="oc-state-art">${callout('gold', 'gap', `Run <code class="oc-code">${esc(short(D.runs.adhoc.runId, 8))}</code> is not part of a flight.`)}</div><h3>From work that was not planned</h3><p>Run <code>${esc(short(D.runs.adhoc.runId, 12))}</code> (2026-11-12) was OV3 asked directly. You can view its orchestration and draft from it, but <b>promotion refuses it</b> (<code>NOT_QUALIFYING_WORK</code>): pursue the objective in a flight first.</p></article>
        <article class="oc-state"><div class="oc-state-art">${miniCard('request-capability-from-objective-v3', revMeta('request-capability-from-objective-v3'), miniRow('·', 'finalize-deterministic', null, `<span class="oc-kind oc-tone-muted">not called</span>`, 'is-muted') + miniRow('·', 'routed-fly', null, `<span class="oc-kind oc-tone-muted">not called</span>`, 'is-muted'))}</div><h3>Declared, not called</h3><p>OV3 declares calls this pursuit did not make. They are drawn muted when you ask for them, never as calls that happened.</p></article>
        <article class="oc-state"><div class="oc-state-art">${callout('gold', 'gap', 'Promotion of a composition with operations is not declared by the estate yet.')}</div><h3>Promotion not declared yet</h3><p>Until the estate declares promotion for the operations form, <b>Propose promotion</b> says so and offers nothing. Review still draws everything else.</p></article>
        <article class="oc-state"><div class="oc-state-art">${callout('danger', 'alert', 'NOT_EQUIVALENT at operation <code class="oc-code">analyze</code>')}</div><h3>The proof flight called something else</h3><p>The promoted capability was declared, but its proof flight’s calls differ from the composition’s. The answer names the first operation that differs; <b>nothing is claimed equal</b>.</p></article>
      </div></div>` }),
  };

  S.outline = {
    t: 'The outline',
    note: 'The same composition as a list: every operation in order, every call with what it calls. For keyboards, screen readers and phones.',
    render: () => {
      let ci = 0;
      const inner = (n) => n.calls.length ? `<ul>${n.calls.map((c) => `<li><div class="oc-o-row">${ic('arrow-right')}<code>${esc(c.op)}</code>${ic('chev-right', 'wb-i-xs')}<span class="oc-o-cap">${esc(c.node.id)}</span><span class="oc-o-rev">r${esc(cap(c.node.id).rev || '?')}</span>${badge(kindOf(c))}</div>${inner(c.node)}</li>`).join('')}</ul>` : '';
      const items = D.reportOps.map((op, i) => {
        if (op.role === 'step') return `<li><div class="oc-o-row">${ic('statement')}<span class="oc-n" style="width:18px;color:var(--muted-2);font:11px var(--mono)">${i + 1}</span><code>${esc(op.op)}</code><span class="oc-kind oc-tone-muted">step</span><span class="oc-o-rev">${esc(short(op.configurationDigest, 8))}</span></div></li>`;
        const c = compRoot.calls[ci++];
        return `<li><div class="oc-o-row">${ic('arrow-right')}<span class="oc-n" style="width:18px;color:var(--muted-2);font:11px var(--mono)">${i + 1}</span><code>${esc(op.op)}</code>${ic('chev-right', 'wb-i-xs')}<span class="oc-o-cap">${esc(c.node.id)}</span><span class="oc-o-rev">r${esc(cap(c.node.id).rev)}</span>${badge('PINNED')}</div>${inner(c.node)}</li>`;
      }).join('');
      return shell({ area: 'compose', route: 'compose', top: compTop(), bar: compBar(1),
        body: `<div class="oc-page"><h1>${esc(D.comp.title)}</h1><p class="oc-lede">Outline: 18 operations; the called capabilities’ own calls are read-only.</p><section class="oc-panel"><div class="oc-panel-body"><ul class="oc-outline">${items}</ul></div></section></div>` });
    },
  };

  /* ================================================================ router */
  const ORDER = ['orchestration', 'operations', 'derive', 'composition', 'call', 'step', 'review', 'promoted', 'states', 'outline'];
  const html = document.documentElement;
  function route() {
    const parts = location.hash.replace(/^#/, '').split('+');
    const key = parts[0];
    html.classList.toggle('gx-still', parts.includes('still'));
    html.classList.toggle('gx-embed', parts.includes('embed'));
    const main = document.getElementById('main');
    const s = S[key];
    if (!s) {
      main.innerHTML = `<div class="gx-index"><h1>Compose orchestrations · prototype</h1><p>Sample data: a flight’s OV3 run drawn with the real call tree of run 94573e62, and every capability as the estate declared it on 2026-11-15. The review page, index.html, frames each screen.</p><ol>${ORDER.map((k) => `<li><a href="#${k}">${esc(S[k].t)}</a> <small>#${k}</small></li>`).join('')}</ol></div>`;
      document.title = 'Prototype · Compose orchestrations';
      return;
    }
    const i = ORDER.indexOf(key);
    main.innerHTML = s.render() + `<nav class="gx-bar" aria-label="Prototype"><a href="#">Screens</a><a href="#${ORDER[(i + ORDER.length - 1) % ORDER.length]}">‹ Previous</a><span class="gx-where">${i + 1} / ${ORDER.length} · ${esc(s.t)}</span><a href="#${ORDER[(i + 1) % ORDER.length]}">Next ›</a></nav>`;
    document.title = `${s.t} · Compose orchestrations`;
    SPLITTER.then(({ resizable }) => resizable(main, D.panels.list, D.panels));
  }
  window.OC = { screens: S, order: ORDER };
  document.body.insertAdjacentHTML('afterbegin', ART.sprite);
  window.addEventListener('hashchange', route);
  route();
})();
