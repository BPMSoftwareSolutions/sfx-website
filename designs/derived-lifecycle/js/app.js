// Option C, the whole lifecycle (designs/derived-lifecycle): the prototype. Screens are hash routes, one per stage of
// docs/composition-lifecycle.md as option C draws it; "+still" stops motion and "+embed" hides the prototype's controls
// (the review page frames each screen that way). One drawing serves every canvas: cards whose rows are operations or
// calls, each row linked to the card it reaches, placed column by column (the Orchestration tab's drawing, and the
// composer's for a composition with cards inside another). The shell is the derived-wiring design's, copied.
// Records: ../../derived-wiring/js/data.js (window.DW_DATA) and js/data.js (window.DL_DATA).
(() => {
  'use strict';
  const D = window.DW_DATA;
  const L = window.DL_DATA;
  const ART = window.CC_ART;

  /* ================================================================ helpers */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ic = (n, cls) => `<svg class="wb-i${cls ? ` ${cls}` : ''}" aria-hidden="true" focusable="false"><use href="#i-${n}"></use></svg>`;
  const short = (d, n = 10) => { const s = String(d ?? ''); return s.startsWith('sha256:') ? `${s.slice(0, 7 + n)}…` : s.length > n + 2 ? `${s.slice(0, n)}…` : s; };
  const cap = (id) => D.caps[id] || {};
  const sx = (icon, html, cls = '') => `<span class="wb-cc-sx${cls ? ` ${cls}` : ''}">${ic(icon, 'wb-i-xs')}<span>${html}</span></span>`;
  const btn = (label, icon, cls = 'wb-btn-ghost', href = '#') => `<a class="wb-btn ${cls} wb-btn-sm" href="${href}">${icon ? ic(icon, 'wb-i-sm') : ''}${esc(label)}</a>`;
  const kind = (tone, icon, word, title = '') => `<span class="oc-kind oc-tone-${tone}"${title ? ` title="${esc(title)}"` : ''}>${ic(icon)}${esc(word)}</span>`;
  const code = (s) => `<code class="oc-code">${esc(s)}</code>`;
  const RUN = D.run;
  const CALLS = D.ops.filter((o) => o.role === 'call');
  const ROOT = D.root;
  const TITLE = RUN.objective;
  const DRAFT = L.draft;
  /** The composition's card for a capability (the owner's draft marm2w01xdpsj). */
  const cardOf = (capabilityId) => DRAFT.cards.find((k) => k.capabilityId === capabilityId)?.id ?? '?';
  const insideOfCall = (op) => D.inside[op] || 0;
  const callsWord = (n) => (n === 0 ? 'no calls inside' : n === 1 ? '1 call inside' : `${n} calls inside`);

  /* ================================================================ the live shell (src/views/workbench/shell.js) */
  const rail = (current) => {
    const link = (icon, label, on, href = '#', extra = '') => `<a class="wb-rail-btn" href="${href}" aria-label="${esc(label)}" data-tip="${esc(label)}"${on ? ' aria-current="page"' : ''}>${ic(icon)}${extra}</a>`;
    return `<nav class="wb-rail" aria-label="Workbench">
      <a class="wb-rail-brand" href="#" aria-label="Workbench: new objective" data-tip="Workbench">${ic('brand')}</a>
      <button class="wb-rail-btn" type="button" aria-label="Close sidebar" data-tip="Close sidebar">${ic('sidebar')}</button>
      <span class="wb-rail-div" aria-hidden="true"></span>
      ${link('home', 'Workbench', current === 'chat', '#')}
      ${link('folders', 'Projects · coming soon', false, '#', '<span class="wb-rail-soon" aria-hidden="true"></span>')}
      ${link('canvas', 'Capability Composer', current === 'compose', '#compose')}
      ${link('hexagons', 'Capability groups · coming soon', false, '#', '<span class="wb-rail-soon" aria-hidden="true"></span>')}
      ${link('network', 'OV3 network', current === 'network', 'screens/runs.html', '<span class="wb-rail-dot wb-state-ok" aria-hidden="true"></span>')}
      ${link('archive', 'Archived', false)}
      <span class="wb-rail-sep"></span>
      <button class="wb-rail-btn" type="button" aria-label="Keyboard shortcuts" data-tip="Keyboard shortcuts">${ic('keyboard')}</button>
      <span class="wb-rail-btn" aria-label="Account: ${esc(D.me.name)}"><span class="wb-avatar" aria-hidden="true">SJ</span></span>
    </nav>`;
  };
  const sidebar = (current) => {
    const conv = (t, on, href = 'screens/run.html') => `<div class="wb-conv${on ? ' wb-current' : ''}"><a class="wb-conv-link" href="${href}"><span class="wb-conv-title">${esc(t)}</span></a></div>`;
    return `<aside class="wb-side" id="wb-side" aria-label="Sidebar"><div class="wb-side-inner">
      <div class="wb-side-head"><a class="wb-side-brand" href="#">${ic('brand')}<span>Workbench</span></a><span class="wb-side-tag">OV3</span></div>
      <div class="wb-side-actions"><a class="wb-side-row wb-new" href="#">${ic('compose', 'wb-i-sm')}<span>New objective</span></a><button class="wb-side-row" type="button">${ic('search', 'wb-i-sm')}<span>Search</span></button></div>
      <nav class="wb-side-dest" aria-label="Workbench destinations"><a class="wb-side-row" href="#">${ic('folders', 'wb-i-sm')}<span>Projects</span><span class="wb-badge-soon wb-end-badge">Soon</span></a><a class="wb-side-row" href="#compose"${current === 'compose' ? ' aria-current="page"' : ''}>${ic('canvas', 'wb-i-sm')}<span>Capability Composer</span></a><a class="wb-side-row" href="screens/runs.html"${current === 'network' ? ' aria-current="page"' : ''}>${ic('network', 'wb-i-sm')}<span>OV3 network</span></a></nav>
      <nav class="wb-side-scroll" aria-label="Conversations"><details class="wb-sec" open><summary class="wb-sec-head"><span class="wb-sec-toggle">Conversations${ic('chev-down', 'wb-i-xs')}</span></summary><div class="wb-sec-body">
        <p class="wb-sec-group">Today</p>${conv(TITLE, current === 'chat')}${conv(`Run ${L.v16.capability}`, current === 'run-chat', 'screens/approve.html')}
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
    <header class="wb-top"><div class="wb-tb-left">${o.top}</div><div class="wb-tb-right">${netPill}</div></header>
    ${o.tabs ? `<nav class="dl-tabs" aria-label="Views">${o.tabs}</nav>` : ''}
    ${o.bar ? `<div class="oc-bar">${o.bar}</div>` : ''}
    ${o.raw ? o.body.replace('<div class="oc-stage">', '<div class="oc-stage" id="wb-view" tabindex="-1">') : `<div class="wb-view" id="wb-view" tabindex="-1">${o.body}</div>`}
  </div>
</div>`;
  const tabs = (list, on) => list.map(([key, label, icon, href]) => `<a href="${href}"${key === on ? ' aria-current="page"' : ''}>${ic(icon, 'wb-i-xs')}<span>${esc(label)}</span></a>`).join('');
  const composeTabs = (on) => tabs([['compose', 'Compose', 'canvas', '#compose'], ['simulate', 'Simulate', 'play', '#compose'], ['review', 'Review', 'checklist', '#review']], on);

  /* ================================================================ the drawing: cards in columns, rows linked to cards */
  const W0 = 340; const W = 300; const GAP = 92; const HEAD = 46; const ROW = 26; const FOOT = 24; const VGAP = 10;
  /**
   * o: {cols: Node[][], zoom?, label, legend?: [k, word][], selected?: key}
   * Node: {key, w?, name, meta, icon, cls?, rows: Row[], foot?: string}
   * Row: {type: 'group', label} | {type: 'op'|'call'|'inside'|'step', n, op, sub?, badge?, to?: key, k?: string, sel?: boolean}
   * Each node is placed in its column at the first row that links to it (else under the node above); a row's link runs
   * from its card's right edge to the head of the card it reaches.
   */
  function tree(o) {
    const where = new Map();
    const firstRow = new Map();
    const links = [];
    let x = 0;
    let height = 0;
    o.cols.forEach((col) => {
      const w = Math.max(...col.map((n) => n.w || W));
      let bottom = 0;
      for (const n of col) {
        const h = HEAD + n.rows.length * ROW + (n.foot ? FOOT : 0);
        const want = firstRow.has(n.key) ? firstRow.get(n.key) - 23 : 0;
        const y = Math.max(want, bottom ? bottom + VGAP : 0);
        where.set(n.key, { x, y, w: n.w || w, h });
        bottom = y + h;
        n.rows.forEach((r, i) => {
          if (!r.to) return;
          const cy = y + HEAD + i * ROW + ROW / 2;
          if (!firstRow.has(r.to)) firstRow.set(r.to, cy);
          links.push({ x1: x + (n.w || w), y1: cy, to: r.to, k: r.k || 'PINNED', sel: !!r.sel });
        });
      }
      height = Math.max(height, bottom);
      x += w + GAP;
    });
    const width = x - GAP;
    const placed = links.filter((l) => where.has(l.to)).map((l) => { const t = where.get(l.to); return { ...l, x2: t.x, y2: t.y + 23 }; });
    const rowHtml = (r) => {
      if (r.type === 'group') return `<div class="oc-row dw-group">${ic('stages')}<span>${esc(r.label)}</span></div>`;
      const sel = r.sel ? ' is-selected' : '';
      const sub = r.sub ? `<span class="dw-sub">${esc(r.sub)}</span>` : '';
      const icon = r.type === 'step' ? 'statement' : r.type === 'inside' ? 'nest' : 'arrow-right';
      return `<div class="oc-row${r.type === 'step' ? ' is-step' : ''}${r.type === 'inside' ? ' dl-inside-row' : ''}${sel}"><span class="oc-n">${r.n ?? ''}</span>${ic(icon)}<span class="oc-op">${esc(r.op)}</span><span class="oc-grow"></span>${sub}${r.badge || ''}</div>`;
    };
    const nodeHtml = (n) => {
      const p = where.get(n.key);
      const foot = n.foot ? `<div class="oc-card-foot">${ic('nest', 'wb-i-xs')}<span>${esc(n.foot)}</span></div>` : '';
      return `<foreignObject x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}"><div xmlns="http://www.w3.org/1999/xhtml" class="oc-card${n.cls ? ` ${n.cls}` : ''}${o.selected === n.key ? ' is-selected' : ''}${n.foot || n.rows.length ? '' : ' is-leaf'}"><div class="oc-card-head">${ic(n.icon || 'card')}<span class="oc-card-name" title="${esc(n.name)}">${esc(n.name)}</span><span></span><span class="oc-card-meta">${n.meta || ''}</span></div>${n.rows.map(rowHtml).join('')}${foot}</div></foreignObject>`;
    };
    const path = (l) => { const mx = (l.x1 + l.x2) / 2; return `M${l.x1} ${l.y1} C${mx} ${l.y1}, ${mx} ${l.y2}, ${l.x2} ${l.y2}`; };
    const z = o.zoom || 1;
    const svg = `<svg class="oc-svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(o.label || 'The drawing')}">
      <g>${placed.map((l) => `<path class="oc-link k-${l.k}${l.sel ? ' is-selected' : ''}" d="${path(l)}"/><circle class="oc-dot k-${l.k}" cx="${l.x1}" cy="${l.y1}" r="3"/><circle class="oc-dot k-${l.k}" cx="${l.x2}" cy="${l.y2}" r="3"/>`).join('')}</g>
      <g>${o.cols.flat().map(nodeHtml).join('')}</g>
    </svg>`;
    const tools = `<div class="oc-tools" role="toolbar" aria-label="Canvas">
      <button class="wb-icon-btn" type="button" aria-label="Fit" title="Fit">${ic('fit', 'wb-i-sm')}</button>
      <button class="wb-icon-btn" type="button" aria-label="Zoom out" title="Zoom out">${ic('zoom-out', 'wb-i-sm')}</button>
      <button class="wb-icon-btn" type="button" aria-label="Zoom in" title="Zoom in">${ic('zoom-in', 'wb-i-sm')}</button>
      <span class="oc-tool-sep" aria-hidden="true"></span>
      <a class="oc-tool-txt" href="#outline" aria-pressed="false">${ic('outline', 'wb-i-sm')}Outline</a>
    </div>`;
    const sw = ([k, word]) => `<span class="oc-legend-k"><svg class="oc-swatch" viewBox="0 0 26 8" aria-hidden="true"><path class="oc-link k-${k}" d="M1 4 H25"/></svg>${esc(word)}</span>`;
    const legend = o.legend ? `<div class="oc-legend" aria-label="Legend">${o.legend.map(sw).join('')}</div>` : '';
    return `<div class="oc-canvas" tabindex="0" aria-label="${esc(o.label || 'Canvas')}">${tools}<div style="width:${(width + 64) * z}px;height:${(height + 84) * z}px"><div class="oc-zoom" style="transform:scale(${z})">${svg}</div></div>${legend}</div>`;
  }

  /* ================================================================ shared pieces */
  const insp = (eyebrow, h, body, icon = 'inspector') => `<aside class="oc-insp" aria-label="Inspector"><div class="oc-insp-head">${ic(icon, 'wb-i-sm')}<h2><span class="oc-eyebrow">${esc(eyebrow)}</span>${esc(h)}</h2><button class="wb-icon-btn wb-sm" type="button" aria-label="Close inspector">${ic('x', 'wb-i-sm')}</button></div>${body}</aside>`;
  const sec = (h, body) => `<section class="oc-sec"><h3>${esc(h)}</h3>${body}</section>`;
  const dl = (pairs) => `<dl class="oc-dl">${pairs.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const callout = (tone, icon, html) => `<div class="oc-callout oc-tone-${tone}">${ic(icon)}<div>${html}</div></div>`;
  const PINNED = kind('green', 'pin', 'pinned', 'The composition calls exactly this capability, at this revision');
  const INSIDE = kind('muted', 'nest', 'inside c1', 'Called by c1 inside its call, as in the run: drawn by reference, never called again');
  const NAMED = kind('gold', 'question', 'named at run time', 'The step before this call named the capability to call');
  const stage = (n, name) => `<span class="dl-stage">${ic('route', 'wb-i-xs')}Step ${n} · ${esc(name)}</span>`;

  /** The composer's bar: where it came from, its candidate, and how it is wired. */
  const composeBar = (wired, extra = '') => `<div class="wb-cc-status" role="group" aria-label="The composition">
      <a class="wb-cc-sx" href="screens/orchestration.html">${ic('derive', 'wb-i-xs')}<span>Derived from run <code>${esc(RUN.short)}</code></span></a>
      ${sx('meaning', `Candidate r${DRAFT.revision} <code>${esc(short(DRAFT.digest, 8))}</code>`)}
      ${wired}
      ${extra}
    </div>`;
  const WIRED = sx('check-circle', '1 of 1 wired · nothing to do', 'dw-ok');
  const composeTop = (sub = '') => `${crumb('canvas', 'Compose', '#compose')}${title(TITLE)}${sub}`;

  /* ---------------------------------------------------------------- nodes */
  /** The composition's own card: its operations, then the calls c1 made in the run (by reference). */
  const compositionNode = ({ extraOps = [], selected } = {}) => ({
    key: 'comp', w: W0, name: 'This composition', icon: 'canvas', cls: 'is-root is-comp',
    meta: `${1 + extraOps.length} operation${extraOps.length ? 's' : ''} · 14 cards inside c1`,
    rows: [
      { type: 'group', label: 'Operations' },
      { type: 'op', n: 1, op: 'c1', sub: 'takes your input', badge: PINNED, to: 'c1', k: 'PINNED', sel: selected === 'c1' },
      ...extraOps,
      { type: 'group', label: `Inside c1 · as in run ${RUN.short}` },
      ...CALLS.map((o) => ({ type: 'inside', n: '', op: o.op, sub: `→ ${cardOf(o.calls)}`, badge: INSIDE, to: cardOf(o.calls), k: 'INSIDE', sel: selected === o.op })),
    ],
  });
  /** One card of the composition, by its id. */
  const cardNode = (id, o = {}) => {
    const k = DRAFT.cards.find((x) => x.id === id);
    const calledBy = CALLS.filter((c) => c.calls === k.capabilityId);
    const inside = id === 'c1' ? L.sourceTree.calls : calledBy.reduce((n, c) => n + insideOfCall(c.op), 0);
    return {
      key: id, name: k.capabilityId, icon: inside ? 'card' : 'cube', cls: o.cls,
      meta: `${id} · r${cap(k.capabilityId).rev ?? '?'}${id === 'c1' ? ' · takes your input' : ` · inside c1${calledBy.length > 1 ? ` · called ${calledBy.length}×` : ''}`}`,
      rows: o.rows || [],
      foot: `${callsWord(inside)} · by reference`,
    };
  };
  const directCards = () => ['c1', ...new Set(CALLS.map((o) => cardOf(o.calls)))];

  /* ================================================================ screens */
  const S = {};

  const compositionInspector = () => insp('Composition', `Derived from run ${RUN.short}`, `
    ${sec('Meaning', dl([['Input', `${code(cap(ROOT).input)}, passed whole to c1`], ['Operation', `1: c1 calls ${code(ROOT)} r${cap(ROOT).rev}, pinned`], ['Answer', `c1’s answer, ${code(cap(ROOT).outcome)}`], ['Inside c1', `14 cards: the 6 calls c1 made in the run (6 rows) and the ${Object.values(D.inside).reduce((a, b) => a + b, 0)} made within them`]]))}
    ${sec('Derived, nothing to do', callout('green', 'check-circle', 'One binding: your input to the capability the run called. It forms every request inside it with its own steps, as in the run.'))}
    ${sec('Every card', `<p class="oc-note" style="margin:0">All 15 are here: c1 and the cards c1’s rows reach; open a card for the calls made inside it (act’s card holds 27).</p>`)}
    ${sec('What you can change', `<ul class="oc-mini-list"><li>${ic('plus')}Add a capability after c1, taking its answer</li><li>${ic('trash')}Remove c1: its calls become your own cards, to bind</li><li>${ic('history')}Undo, as for any change</li></ul><p class="oc-note">Optional. Each change is a revision.</p>`)}
  `, 'canvas');

  S.compose = {
    t: 'Compose: the derived composition', stage: 3,
    note: 'One operation, c1, takes your input; the calls it made in the run are its rows inside c1, each reaching its card. Nothing to do.',
    render: () => shell({ area: 'compose', route: 'compose', raw: true, top: composeTop(), tabs: composeTabs('compose'), bar: composeBar(WIRED, btn('Review', 'checklist', 'wb-btn-primary', '#review')),
      body: `<div class="oc-stage">${tree({ label: 'The composition, as derived', zoom: 0.84, selected: 'comp', legend: [['PINNED', 'Your input, to c1'], ['INSIDE', 'Called inside c1, by reference']],
        cols: [[compositionNode()], directCards().map((id) => cardNode(id))] })}${compositionInspector()}</div>` }),
  };

  S['compose-open'] = {
    t: 'Compose: a card opened', stage: 3,
    note: 'Act’s card, c5, opened: the calls it made inside it, each with the card it is in this composition. Every card is reachable.',
    render: () => {
      const act = CALLS.find((o) => o.op === 'act');
      const inner = D.nested.act;
      const c5 = cardNode('c5', { cls: 'is-selected', rows: inner.map((c, i) => ({ type: 'call', n: i + 1, op: c.op, sub: `→ ${cardOf(c.cap)}`, badge: INSIDE, to: `a-${i}`, k: 'INSIDE' })) });
      const third = inner.map((c, i) => ({ key: `a-${i}`, name: c.cap, icon: (c.calls || []).length ? 'card' : 'cube', meta: `${cardOf(c.cap)} · inside c1`, rows: [], foot: `${callsWord((c.calls || []).length)} · by reference` }));
      return shell({ area: 'compose', route: 'compose', raw: true, top: composeTop(), tabs: composeTabs('compose'), bar: composeBar(WIRED, btn('Review', 'checklist', 'wb-btn-primary', '#review')),
        body: `<div class="oc-stage">${tree({ label: 'The composition, act’s card open', zoom: 0.62, selected: 'c5', legend: [['PINNED', 'Your input, to c1'], ['INSIDE', 'Called inside c1, by reference']],
          cols: [[compositionNode({ selected: 'act' })], directCards().map((id) => (id === 'c5' ? c5 : cardNode(id))), third] })}${insp('Card · inside c1', 'c5 · generate-executive-financial-report', `
          ${sec('Where it is', dl([['Card', `c5, r${cap('generate-executive-financial-report').rev}`], ['Inside', 'c1: act called it in the run'], ['Called inside it', `${act ? insideOfCall('act') : 0} calls, ${inner.length} of them its own`]]))}
          ${sec('No operation of its own', callout('accent', 'nest', 'c1 calls it, as in the run, and it calls these itself. It is drawn by reference: none of its steps is copied.'))}
          ${sec('Make it your own', `<p class="oc-note" style="margin:0">Remove c1: every card inside it becomes a card of your own, and you bind them into a chain.</p>`)}
        `, 'card')}</div>` });
    },
  };

  S['customize-add'] = {
    t: 'Customize: a capability after c1', stage: 3,
    note: 'Optional: a capability placed from the catalog and bound to c1’s answer is a second operation. Undo takes it back.',
    render: () => {
      const extra = [{ type: 'op', n: 2, op: 'c16', sub: 'takes c1’s answer', badge: kind('orchid', 'pencil', 'customized'), to: 'c16', k: 'PINNED', sel: true }];
      const c16 = { key: 'c16', name: 'sample-capability', icon: 'cube', cls: 'dw-changed', meta: 'c16 · sample · placed from the catalog', rows: [], foot: 'no calls inside · by reference' };
      const cards = directCards().map((id) => cardNode(id));
      cards.splice(1, 0, c16);
      return shell({ area: 'compose', route: 'compose', raw: true, top: composeTop(), tabs: composeTabs('compose'),
        bar: composeBar(sx('check-circle', '2 of 2 wired', 'dw-ok'), `${sx('pencil', '1 customized', 'wb-cc-sx-quiet')}${btn('Undo', 'undo')}${btn('Review', 'checklist', 'wb-btn-primary', '#review')}`),
        body: `<div class="oc-stage">${tree({ label: 'The composition, customized', zoom: 0.84, selected: 'c16', legend: [['PINNED', 'An operation'], ['INSIDE', 'Called inside c1, by reference']],
          cols: [[compositionNode({ extraOps: extra })], cards] })}${insp('Operation 2 of 2', 'c16 · sample-capability', `
          ${sec('Calls', `<p style="margin:0 0 6px;font-size:13px">${code('sample-capability')}</p>${kind('orchid', 'pencil', 'customized')}<p class="oc-note">A sample: any declared capability from your catalog.</p>`)}
          ${sec('Its request', '<p class="oc-note" style="margin:0">c1’s answer, whole: the binding you drew from c1’s product to its input.</p>')}
          ${sec('Back to derived', `<div class="oc-actions" style="margin-top:0">${btn('Undo', 'undo')}${btn('Restore r1, as derived', 'history')}</div>`)}
        `, 'arrow-right')}</div>` });
    },
  };

  S['customize-own'] = {
    t: 'Customize: the calls your own', stage: 3,
    note: 'Optional: c1 removed. Its 14 cards are your own operations, in the order placed; each after the first takes nothing until you bind it.',
    render: () => {
      const own = DRAFT.cards.filter((k) => k.id !== 'c1');
      const comp = { key: 'comp', w: W0, name: 'This composition', icon: 'canvas', cls: 'is-root is-comp', meta: '14 operations · 13 not wired',
        rows: [{ type: 'group', label: 'Operations' }, ...own.map((k, i) => ({ type: 'op', n: i + 1, op: k.id, sub: i === 0 ? 'takes your input' : 'takes nothing yet', badge: i === 0 ? PINNED : kind('danger', 'gap', 'not wired'), to: k.id, k: i === 0 ? 'PINNED' : 'MISSING' }))] };
      const cards = own.map((k) => ({ key: k.id, name: k.capabilityId, icon: 'cube', meta: `${k.id} · r${cap(k.capabilityId).rev ?? '?'} · your own`, rows: [] }));
      return shell({ area: 'compose', route: 'compose', raw: true, top: composeTop(), tabs: composeTabs('compose'),
        bar: composeBar(sx('gap', '1 of 14 wired · 13 need you', 'dw-warn'), `${btn('Undo', 'undo')}${btn('Review', 'checklist', 'wb-btn-ghost', '#review')}`),
        body: `<div class="oc-stage">${tree({ label: 'The composition, c1 removed', zoom: 0.62, legend: [['PINNED', 'Wired'], ['MISSING', 'Takes nothing yet']], cols: [[comp], cards] })}${insp('Composition', 'c1 removed', `
          ${sec('Your own operations', callout('gold', 'gap', 'The 14 cards c1 held are your own now, in the order placed. Bind each to the one before it, from the outline or by drawing a connector; what each request needs is the provider’s answer when it runs.'))}
          ${sec('Back to derived', `<div class="oc-actions" style="margin-top:0">${btn('Undo', 'undo')}${btn('Restore r1, as derived', 'history')}</div>`)}
        `, 'canvas')}</div>` });
    },
  };

  S.outline = {
    t: 'The outline', stage: 3,
    note: 'The same composition as a list, for phones, keyboards and screen readers: the operation, then the calls inside c1, each opening to the calls made within.',
    render: () => {
      const inside = (list) => (list.length ? `<ul>${list.map((c) => `<li><code>${esc(c.op)}</code> → <code>${esc(c.cap)}</code> <span class="dl-muted">${esc(cardOf(c.cap))}</span>${inside(c.calls || [])}</li>`).join('')}</ul>` : '');
      const rows = CALLS.map((o) => {
        const nest = D.nested[o.op] || [];
        const summary = `<span class="n"></span>${ic('nest')}<span class="what"><code>${esc(o.op)}</code><small>→ ${esc(cardOf(o.calls))} ${esc(o.calls)}${nest.length ? ` · ${insideOfCall(o.op)} inside` : ''}</small></span>${INSIDE}`;
        return `<li>${nest.length ? `<details><summary>${summary}</summary><div class="inside">${inside(nest)}</div></details>` : `<div class="dw-li">${summary}</div>`}</li>`;
      }).join('');
      const items = `<li class="dw-li-group">Operations</li><li><div class="dw-li"><span class="n">1</span>${ic('arrow-right')}<span class="what"><code>c1</code><small>calls ${esc(ROOT)} r${cap(ROOT).rev} · takes your input</small></span>${PINNED}</div></li><li class="dw-li-group">Inside c1 · as in run ${esc(RUN.short)}</li>${rows}`;
      return shell({ area: 'compose', route: 'compose', top: composeTop(page('outline', 'Outline')), tabs: composeTabs('compose'), bar: composeBar(WIRED),
        body: `<div class="oc-page"><h1>Outline</h1><div class="dw-outline-head"><span>1 operation · 14 cards inside c1</span><span>·</span><span>derived from run ${esc(RUN.short)}</span></div><ol class="dw-ol" aria-label="The composition">${items}</ol></div>` });
    },
  };

  const reviewRows = `<tr><td class="oc-num">1</td><td><code>c1-request</code></td><td><span class="oc-kind oc-tone-muted">names it</span></td><td>Names ${code(ROOT)}; its request is your input, whole</td></tr>
    <tr><td class="oc-num">2</td><td><code>c1</code></td><td>${PINNED}</td><td>Calls ${code(ROOT)}<span class="oc-sub">r${cap(ROOT).rev} · provider by its declaration digest</span></td></tr>
    <tr><td class="oc-num">3</td><td><code>answer</code></td><td><span class="oc-kind oc-tone-muted">returns</span></td><td>c1’s answer, as the capability’s result</td></tr>`;

  S.review = {
    t: 'Review', stage: 4,
    note: 'What promotion will declare: three operations, one provider; the 14 cards inside c1 named, none an operation.',
    render: () => shell({ area: 'compose', route: 'compose', top: composeTop(page('checklist', 'Review')), tabs: composeTabs('review'), bar: composeBar(WIRED),
      body: `<div class="oc-page">${stage(4, 'Review and declare')}<h1>Review for promotion</h1><p class="oc-lede">Promoting declares a new capability whose operations call the capability the run called, with your input. It copies nothing and runs nothing.</p>
        <div class="oc-grid2">
          <section class="oc-panel"><h2>${ic('list')}Operations<span class="oc-grow"></span><span class="oc-kind oc-tone-muted">3</span></h2><table class="oc-table"><thead><tr><th></th><th>Operation</th><th>Kind</th><th>Does</th></tr></thead><tbody>${reviewRows}</tbody></table>
            <div class="oc-panel-body"><p class="oc-note" style="margin:0">${ic('nest', 'wb-i-xs')} 14 more cards are inside c1, by reference: c1 calls them, as in the run.</p></div></section>
          <div style="display:grid;gap:16px;align-content:start">
            <section class="oc-panel"><h2>${ic('target')}New capability</h2><div class="oc-panel-body"><form class="oc-form" action="#declared">
              <div class="oc-field"><label for="t-id">Capability id</label><input id="t-id" value="${esc(L.v16.capability)}"><span class="oc-help">New in <code>sidefx:capabilities</code>; its intent is the composition’s title.</span></div>
              <div class="oc-actions" style="margin:0"><a class="wb-btn wb-btn-primary wb-btn-sm" href="#declared">${ic('admission', 'wb-i-sm')}Declare in the estate database</a></div>
            </form></div></section>
            <section class="oc-panel"><h2>${ic('checklist')}Before promoting</h2><ul class="oc-checks">
              <li class="is-ok">${ic('check-circle')}<span>Every operation names its capability<small>1 of 1 pinned</small></span></li>
              <li class="is-ok">${ic('check-circle')}<span>Every request has its source<small>c1: your input, whole</small></span></li>
              <li class="is-ok">${ic('check-circle')}<span>Composes by reference (CE1)<small>binds 1 existing capability; nothing copied</small></span></li>
            </ul></section>
          </div>
        </div></div>` }),
  };

  S.declared = {
    t: 'Promote: declared', stage: 4,
    note: 'Declared directly in the estate database by the consumer’s own authoring, read back and checked; the next step is to run it.',
    render: () => shell({ area: 'compose', route: 'compose', top: composeTop(page('checklist', 'Review')), tabs: composeTabs('review'), bar: composeBar(sx('check-circle', `Declared · ${L.v16.capability}`, 'dw-ok')),
      body: `<div class="oc-page">${stage(4, 'Review and declare')}<h1>Declared</h1><p class="oc-lede">${code(L.v16.capability)} is declared in the estate database: written by the consumer’s own authoring, every byte read back and matched, and the estate’s own checks passed.</p>
        <div class="oc-grid2">
          <section class="oc-panel"><h2>${ic('check-circle')}${esc(L.v16.capability)}<span class="oc-grow"></span><span class="oc-kind oc-tone-muted">sample version</span></h2><div class="oc-panel-body">
            ${dl([['Version', `${code(L.v16.version)} <span class="dl-muted">(sample)</span>`], ['Operations', '3: c1-request, c1, answer'], ['Provider', `${code(ROOT)}, by its declaration digest`], ['Topology', kind('green', 'check', 'CONFORMANT')], ['Execution authority', kind('green', 'check', 'CONFORMANT')], ['Composition', `${code(DRAFT.id)} r${DRAFT.revision}, current`]])}
          </div></section>
          <div style="display:grid;gap:16px;align-content:start">
            <section class="oc-panel"><h2>${ic('play')}Use it</h2><div class="oc-panel-body"><p class="oc-note" style="margin:0 0 10px">Run it with an objective, as the run it came from was run. It also appears in your catalog, for an objective OV3 pursues.</p>
              <div class="oc-actions" style="margin:0"><a class="wb-btn wb-btn-primary wb-btn-sm" href="#run">${ic('play', 'wb-i-sm')}Run it</a></div></div></section>
          </div>
        </div></div>` }),
  };

  S.run = {
    t: 'Use: run it', stage: 5,
    note: 'Run it proposes a run of the new capability with the source run’s objective, in a conversation of its own; nothing runs until you approve.',
    render: () => {
      const sheet = `<div class="dl-scrim"><section class="dl-sheet" role="dialog" aria-labelledby="dl-run-t">
        <div class="dl-sheet-h">${ic('play', 'wb-i-sm')}<h3 id="dl-run-t">Run ${esc(L.v16.capability)}</h3><a class="wb-icon-btn wb-sm" href="#declared" aria-label="Cancel">${ic('x', 'wb-i-sm')}</a></div>
        <div class="dl-sheet-b">
          <p class="dl-k">Its input · ${code(cap(ROOT).input)}</p>
          <label class="dl-field"><span>Objective</span><textarea rows="2">${esc(TITLE)}</textarea><small>As run ${esc(RUN.short)} was asked, the run its composition was derived from. Change it to run it on another objective.</small></label>
          ${dl([['As', `${esc(D.me.name)}, with your own session`], ['Then', `Compare its answer with run ${code(RUN.short)}`]])}
          <p class="dl-hint">${ic('shield', 'wb-i-xs')}<span>This proposes a run in a conversation of its own. Nothing runs until you approve it.</span></p>
        </div>
        <div class="dl-sheet-f">${btn('Cancel', '', 'wb-btn-ghost', '#declared')}<a class="wb-btn wb-btn-primary wb-btn-sm" href="screens/approve.html">${ic('play', 'wb-i-sm')}Propose the run</a></div>
      </section></div>`;
      return shell({ area: 'compose', route: 'compose', top: composeTop(page('checklist', 'Review')), tabs: composeTabs('review'), bar: composeBar(sx('check-circle', `Declared · ${L.v16.capability}`, 'dw-ok')),
        body: `<div class="oc-page dl-dim">${stage(5, 'Run it')}<h1>Declared</h1><p class="oc-lede">${code(L.v16.capability)} is declared in the estate database.</p></div>${sheet}` });
    },
  };

  /* ================================================================ router */
  const ORDER = ['compose', 'compose-open', 'outline', 'customize-add', 'customize-own', 'review', 'declared', 'run'];
  const html = document.documentElement;
  function route() {
    const parts = location.hash.replace(/^#/, '').split('+');
    const key = parts[0];
    html.classList.toggle('gx-still', parts.includes('still'));
    html.classList.toggle('gx-embed', parts.includes('embed'));
    const main = document.getElementById('main');
    const s = S[key];
    if (!s) {
      main.innerHTML = `<div class="gx-index"><h1>Option C, the whole lifecycle · prototype</h1><p>Steps 3 to 5 of the journey, the screens that are new: the composition derived from run ${esc(RUN.short)}, its review and Run it. The OV3 network’s pages are the app’s own, in screens/. The run, its calls, the owner’s draft ${esc(DRAFT.id)} and v14’s run are real reads of 2026-11-17; v16’s declaration and runs are samples.</p><ol>${ORDER.map((k) => `<li><a href="#${k}">${esc(S[k].t)}</a> <small>step ${S[k].stage} · #${k}</small></li>`).join('')}</ol></div>`;
      document.title = 'Prototype · Option C lifecycle';
      return;
    }
    const i = ORDER.indexOf(key);
    main.innerHTML = s.render() + `<nav class="gx-bar" aria-label="Prototype"><a href="#">Screens</a><a href="#${ORDER[(i + ORDER.length - 1) % ORDER.length]}">‹ Previous</a><span class="gx-where">${i + 1} / ${ORDER.length} · ${esc(s.t)}</span><a href="#${ORDER[(i + 1) % ORDER.length]}">Next ›</a></nav>`;
    document.title = `${s.t} · Option C lifecycle`;
    split.then((m) => m?.resizable(document.body, L.panels, { key: 'derived-lifecycle.panels', words: L.words.split }));
  }
  // No frozen panels: circuit maintenance's shared splitter, over the panels this design declares (js/data.js).
  const split = import('../../circuit-maintenance/js/splitter.js').catch(() => null);
  window.DL = { screens: S, order: ORDER };
  document.body.insertAdjacentHTML('afterbegin', ART.sprite);
  window.addEventListener('hashchange', route);
  route();
})();
