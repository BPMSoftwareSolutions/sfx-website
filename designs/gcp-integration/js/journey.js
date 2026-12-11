// GCP integration in the workbench: the design prototype (designs/gcp-integration).
// One page, many screens: each screen is a hash name (#underway); "+still" freezes motion and "+embed" hides the
// prototype's controls, which is how the review page (index.html) frames every screen. The chrome repeats the live
// workbench's markup (src/views/workbench/shell.js at f6c169e) so the live stylesheet styles it; the new components
// are styled by css/journey.css. Sample data throughout: the companies, figures, digests, run ids and times are
// invented, and nothing here calls an API.
(() => {
  'use strict';
  const ART = window.GCP_ART;
  // No frozen panels (docs/sdlc.md): the sidebar and the reader are resized by the designs' one splitter (circuit maintenance
  // js/splitter.js), declared as data under its contract (circuit-maintenance/contracts/panels.draft.schema.json). The rail is the
  // live workbench's icon rail: its width is its buttons'. Opened from disk, the module can't load and the panels keep their first size.
  const PANELS = [
    { id: 'sidebar', selector: '.wb-side', edge: 'right', variable: '--side-w', min: 200, max: 480, size: 276 },
    { id: 'reader', selector: '.wb-reader', edge: 'left', variable: '--reader-w', min: 360, max: 1200, size: 860 }
  ];
  const PANEL_WORDS = { handle: 'Drag to resize the {panel}, arrows to step, double click to hide or bring back', collapsed: 'Hidden: double click to bring back' };
  const SPLITTER = import(new URL('../../circuit-maintenance/js/splitter.js', document.currentScript.src).href).catch(() => null);

  /* ============================================================ helpers */
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const ic = (n, cls) => `<svg class="wb-i${cls ? ` ${cls}` : ''}" aria-hidden="true" focusable="false"><use href="#i-${n}"></use></svg>`;
  const short = (d, n = 12) => (d.startsWith('sha256:') ? `${d.slice(0, 7 + n)}…` : d.length > n + 2 ? `${d.slice(0, n)}…` : d);
  const copyBtn = (value, what) => `<button class="wb-copy" type="button" data-copy="${esc(value)}" aria-label="Copy ${esc(what)}" title="Copy ${esc(what)}">${ic('copy', 'wb-i-xs wb-copy-i')}${ic('check', 'wb-i-xs wb-copied-i')}</button>`;
  const rc = (icon, label, value, o = {}) =>
    `<span class="wb-rc"${o.title ? ` title="${esc(o.title)}"` : ''}>${ic(icon, 'wb-i-xs')}${label}${value != null ? ` <code>${esc(value)}</code>` : ''}${o.copy ? copyBtn(o.copy, label) : ''}</span>`;
  const dig = (label, d, icon = 'digest') => rc(icon, label, short(d), { title: d, copy: d });
  const kind = (k, icon, text, small) => `<span class="wb-kind wb-k-${k}">${ic(icon, 'wb-i-xs')}${text}${small ? ` <small>${small}</small>` : ''}</span>`;
  const tag = (text, tone = '') => `<span class="wb-tag${tone ? ` wb-tag-${tone}` : ''}">${text}</span>`;
  const pill = (tone, text, iconName) => `<span class="wb-pill wb-pill-${tone}">${iconName === 'pulse' ? '<span class="wb-pulse wb-busy" aria-hidden="true"></span>' : iconName === 'spin' ? '<span class="wb-spin-sm" aria-hidden="true"></span>' : iconName ? ic(iconName, 'wb-i-xs') : ''}${text}</span>`;
  const keys = (...ks) => `<span class="wb-keys">${ks.map((k) => `<kbd>${k}</kbd>`).join('')}</span>`;

  /* ========================================================= sample data */
  const D = {
    run: '7d1e5a0c-93b2-4f6e-a1c8-2e5b9d07f4a3',
    runH: 'b20c4e91-6a3f-4d28-9e17-c05b8a2d4f61',
    runO: 'e58a13d7-2c94-4b6a-8f30-d17e9b5c2a08',
    md: 'sha256:3fa1c0e2b6d94c1a8e57d0b3a9f2e61c4d8b7a05e9c3f21d6b40a8e7c5d29f13',
    mdH: 'sha256:8b2e4f71c9a03d6e5b1f8c2a7d4e09b3f6c5a1d8e2b7f40c9a3e6d1b5f8c2a74',
    mdO: 'sha256:c71d0e93a5b28f4c6e1a9d3b7f05c2e8a4d6b1f9e3c70a5d2b8e4f1c6a9d3b05',
    page: 'sha256:5e0b9d2c7f41a8e3b6c05d9e2f7a4b18c3e6d90f2a5b7c8e1d4f63a90b2c5e7d',
    image: 'sha256:9c41e07ab35d2f8c6e19b04d7a3f5c82e6d1b9a0f4c7e25d8b3a6f19c0e4d7b2',
    prevImage: 'sha256:2b7e5f90c1d84a6e3b0f9c27d5e18a4b6c3f02d9e7a15b8c4d6e0f3a9b2c71d5',
    toolSchema: 'sha256:c8d24e1f7a90b3c65d2e8f1a4b7c09d3e6f25a8b1c4d7e0f3a6b9c2d5e8f1a47',
    route: 'sha256:7a3e91c4d0b25f8e6a1c3d7b9e2f40a5c8d1e6b3f9a07c2d5e8b1f4a6c3d90e2',
    routeNext: 'sha256:d41f0a6c3e8b2d5f9a1c7e4b0d3f6a9c2e5b8d1f4a7c0e3b6d9f2a5c8e1b4d70',
    review: 'sha256:0e6a2c94f1d7b35e8a0c6f2d9b4e71a3c5f8d02b6e9a4c1f7d3b8e05a2c6f9d1',
    profile: 'sha256:61f0c2a9e5d83b7f1a4c6e09d2b5f8a3c7e1d4b0f6a9c3e2d5b8f1a4c7e0d396',
    plan: 'sha256:a8c3f15e9b2d07c4e6a1f3b8d5c29e0a7f4b1d6c3e8a5f2b9d0c7e4a1f6b3d82',
    trace: '4bf92f3577b34da6a3ce929d0e0e4736',
    span: '00f067aa0ba902b7',
  };
  const OBJ = (t) => `Prepare an executive review of ${t}’s financial performance using the approved source statements.`;
  const PILOT = { name: 'Avery Quinn', initials: 'AQ' };
  const OWNER = { name: 'Sidney Jones', initials: 'SJ' };
  const PROJECTS = [
    { id: 'gcp', name: 'GCP integration', color: 'indigo', href: '#program' },
    { id: 'ov3-foundry', name: 'OV3 Foundry Integration', color: 'indigo' },
    { id: 'observatory', name: 'Environmental Intelligence Observatory', color: 'green' },
    { id: 'reporting-flights', name: 'Reporting Flights', color: 'gold' },
    { id: 'sidefx-website', name: 'SideFX Website', color: 'orchid' },
  ];
  const SERVICE_PROMISE = 'A verified review of one company’s financial performance, from approved source statements, as a page you can open, return to and inspect.';

  /* ============================================================== chrome */
  const railLink = (href, icon, label, current, extra = '') =>
    `<a class="wb-rail-btn" href="${href}" aria-label="${label}" data-tip="${label}"${current ? ' aria-current="page"' : ''}>${ic(icon)}${extra}</a>`;

  function accountPop(p) {
    return `<div class="wb-pop"><div class="wb-pop-head"><span class="wb-avatar" aria-hidden="true">${p.initials}</span><div><b>${p.name}</b><span>SideFX session</span></div></div>
      <button class="wb-mi wb-mi-soon" type="button" aria-disabled="true">${ic('sliders', 'wb-i-sm')}<span class="wb-mi-text">Settings</span><span class="wb-mi-end"><span class="wb-badge-soon">Soon</span></span></button>
      <button class="wb-mi" type="button">${ic('keyboard', 'wb-i-sm')}<span class="wb-mi-text">Keyboard shortcuts</span><span class="wb-mi-end">${keys('Ctrl', '/')}</span></button>
      <a class="wb-mi" href="#service">${ic('globe', 'wb-i-sm')}<span class="wb-mi-text">SideFX website</span></a>
      <div class="wb-msep" role="separator"></div>
      <button class="wb-mi" type="button">${ic('logout', 'wb-i-sm')}<span class="wb-mi-text">Sign out</span></button></div>`;
  }

  function rail(s) {
    const w = s.where;
    return `<nav class="wb-rail" aria-label="Workbench">
      <a class="wb-rail-brand" href="#service" aria-label="Workbench: new objective" data-tip="Workbench">${ic('brand')}</a>
      <button class="wb-rail-btn" type="button" aria-controls="wb-side" aria-expanded="${s.sideClosed ? 'false' : 'true'}" aria-label="${s.sideClosed ? 'Open sidebar' : 'Close sidebar'}" data-tip="${s.sideClosed ? 'Open sidebar' : 'Close sidebar'}" data-gx-side>${ic('sidebar')}</button>
      <span class="wb-rail-div" aria-hidden="true"></span>
      ${railLink('#service', 'home', 'Workbench', w === 'home' || w === 'conversation')}
      ${railLink('#program', 'folders', 'Projects · coming soon', w === 'project', '<span class="wb-rail-soon" aria-hidden="true"></span>')}
      ${railLink('#service', 'hexagons', 'Capability groups · coming soon', false, '<span class="wb-rail-soon" aria-hidden="true"></span>')}
      ${railLink('#providers', 'network', 'OV3 network', w === 'network', '<span class="wb-rail-dot wb-state-ok" aria-hidden="true"></span>')}
      ${railLink('#return', 'archive', 'Archived', false)}
      <span class="wb-rail-sep"></span>
      <button class="wb-rail-btn" type="button" aria-label="Keyboard shortcuts" data-tip="Keyboard shortcuts">${ic('keyboard')}</button>
      <details class="wb-menu wb-account-menu wb-rail-account"><summary class="wb-rail-btn" aria-label="Account: ${s.who.name}"><span class="wb-avatar" aria-hidden="true">${s.who.initials}</span></summary>${accountPop(s.who)}</details>
    </nav>`;
  }

  const STATE_LABEL = { ready: 'Needs approval', running: 'Running', admitting: 'Starting' };
  function convRow(c, current) {
    const state = c.state ? `<span class="wb-conv-state wb-st-${c.state}" role="img" aria-label="${STATE_LABEL[c.state]}"></span>` : '';
    const dot = c.pdot ? `<span class="wb-conv-pdot wb-pc-${c.pdot}" aria-hidden="true"></span>` : '';
    return `<div class="wb-conv${c.id === current ? ' wb-current' : ''}"><a class="wb-conv-link" href="${c.href || '#'}"${c.id === current ? ' aria-current="page"' : ''}>${dot}<span class="wb-conv-title">${esc(c.title)}</span>${state}</a>
      <details class="wb-menu wb-conv-menu"><summary class="wb-more" aria-label="Options for ${esc(c.title)}">${ic('dots', 'wb-i-sm')}</summary><div class="wb-pop">
        <button class="wb-mi" type="button">${ic('pencil', 'wb-i-sm')}<span class="wb-mi-text">Rename</span></button>
        <button class="wb-mi" type="button">${ic('folder-move', 'wb-i-sm')}<span class="wb-mi-text">Move to project</span><span class="wb-mi-end">${ic('chev-right', 'wb-i-xs')}</span></button>
        <button class="wb-mi" type="button">${ic('pin', 'wb-i-sm')}<span class="wb-mi-text">Pin</span></button>
        <button class="wb-mi" type="button">${ic('archive', 'wb-i-sm')}<span class="wb-mi-text">Archive</span></button>
        <div class="wb-msep" role="separator"></div>
        <button class="wb-mi wb-mi-danger" type="button">${ic('trash', 'wb-i-sm')}<span class="wb-mi-text">Delete</span></button></div></details></div>`;
  }

  function projectRow(p, s) {
    const open = s.openProject === p.id;
    const convs = (s.projectConvs && s.projectConvs[p.id]) || [];
    const list = convs.length ? convs.map((c) => convRow(c, s.current)).join('') : '<p class="wb-proj-empty">Drag a conversation here</p>';
    return `<div class="wb-proj wb-pc-${p.color}">
      <details class="wb-proj-fold"${open ? ' open' : ''}><summary class="wb-proj-toggle" aria-label="Show the conversations in ${esc(p.name)}">${ic('folder', 'wb-i-sm wb-fold')}${ic('chev-right', 'wb-i-sm wb-chev')}</summary><div class="wb-proj-list">${list}</div></details>
      <a class="wb-proj-link" href="${p.href || '#'}"${s.currentProject === p.id ? ' aria-current="page"' : ''}><span>${esc(p.name)}</span></a>
      <span class="wb-proj-count"><span aria-hidden="true">${convs.length}</span></span>
    </div>`;
  }

  function sidebar(s) {
    const sec = (key, label, body, extra = '') =>
      `<details class="wb-sec" open><summary class="wb-sec-head"><span class="wb-sec-toggle">${label}${ic('chev-down', 'wb-i-xs')}</span></summary>${extra}<div class="wb-sec-body">${body}</div></details>`;
    const groups = s.groups.map((g) => `<p class="wb-sec-group">${g.label}</p>${g.convs.map((c) => convRow(c, s.current)).join('')}`).join('');
    return `<aside class="wb-side" id="wb-side" aria-label="Sidebar"><div class="wb-side-inner">
      <div class="wb-side-head"><a class="wb-side-brand" href="#service">${ic('brand')}<span>Workbench</span></a><span class="wb-side-tag">OV3</span><span class="wb-grow"></span>
        <button class="wb-icon-btn wb-sm wb-only-phone" type="button" aria-label="Close navigation" data-gx-drawer-close>${ic('x', 'wb-i-sm')}</button></div>
      <div class="wb-side-actions">
        <a class="wb-side-row wb-new" href="#service"${s.where === 'home' ? ' aria-current="page"' : ''}>${ic('compose', 'wb-i-sm')}<span>New objective</span><span class="wb-end">${keys('Ctrl', 'Shift', 'O')}</span></a>
        <button class="wb-side-row" type="button">${ic('search', 'wb-i-sm')}<span>Search</span><span class="wb-end">${keys('Ctrl', 'K')}</span></button>
      </div>
      <nav class="wb-side-dest" aria-label="Workbench destinations">
        <a class="wb-side-row" href="#program">${ic('folders', 'wb-i-sm')}<span>Projects</span><span class="wb-badge-soon wb-end-badge">Soon</span></a>
        <a class="wb-side-row" href="#service">${ic('hexagons', 'wb-i-sm')}<span>Capability groups</span><span class="wb-badge-soon wb-end-badge">Soon</span></a>
        <a class="wb-side-row" href="#providers">${ic('network', 'wb-i-sm')}<span>OV3 network</span></a>
        <a class="wb-side-row" href="#return">${ic('archive', 'wb-i-sm')}<span>Archived</span><span class="wb-end-count">2</span></a>
      </nav>
      <nav class="wb-side-scroll" aria-label="Conversations and projects">
        ${s.pinned && s.pinned.length ? sec('pinned', 'Pinned', s.pinned.map((c) => convRow(c, s.current)).join('')) : ''}
        ${sec('projects', 'Projects', PROJECTS.map((p) => projectRow(p, s)).join(''), `<a class="wb-sec-add" href="#program" aria-label="New project · coming soon" title="New project · coming soon">${ic('plus', 'wb-i-sm')}</a>`)}
        ${sec('conversations', 'Conversations', groups)}
        <a class="wb-side-row wb-side-archived" href="#return">${ic('archive', 'wb-i-sm')}<span>Archived</span><span class="wb-end-count">2</span></a>
      </nav>
      <div class="wb-side-foot"><details class="wb-menu wb-account-menu"><summary class="wb-account"><span class="wb-avatar" aria-hidden="true">${s.who.initials}</span><span class="wb-who"><span class="wb-who-name">${s.who.name}</span><span class="wb-who-sub">SideFX session</span></span>${ic('chev-updown', 'wb-i-sm')}</summary>${accountPop(s.who)}</details></div>
    </div></aside>`;
  }

  function netPill(busy) {
    return `<a class="wb-net-pill wb-state-${busy ? 'running' : 'ok'}" href="#providers" title="The SideFX API at the workbench’s last call. Open the OV3 network."><span class="wb-pulse${busy ? ' wb-busy' : ''}" aria-hidden="true"></span><b>OV3</b><span class="wb-sep" aria-hidden="true"></span><span class="wb-pill-lbl">${busy ? 'Running' : 'Reachable'}</span></a>`;
  }

  const crumb = (href, icon, label, cls = '') => `<a class="wb-crumb ${cls}" href="${href}">${ic(icon, 'wb-i-sm')}<span>${esc(label)}</span></a><span class="wb-crumb-sep" aria-hidden="true">/</span>`;
  const pageTitle = (icon, label, cls = '') => `<span class="wb-page-title ${cls}">${ic(icon, 'wb-i-sm')}<span>${esc(label)}</span></span>`;
  function convTitle(title) {
    return `<h1 class="wb-tb-title"><span class="wb-t">${esc(title)}</span></h1>
      <details class="wb-menu wb-title-menu"><summary class="wb-icon-btn wb-sm wb-title-more" aria-label="Conversation options">${ic('chev-down', 'wb-i-xs')}</summary><div class="wb-pop">
        <button class="wb-mi" type="button">${ic('pencil', 'wb-i-sm')}<span class="wb-mi-text">Rename</span></button>
        <button class="wb-mi" type="button">${ic('folder-move', 'wb-i-sm')}<span class="wb-mi-text">Move to project</span><span class="wb-mi-end">${ic('chev-right', 'wb-i-xs')}</span></button>
        <button class="wb-mi" type="button">${ic('pin', 'wb-i-sm')}<span class="wb-mi-text">Pin</span></button>
        <button class="wb-mi" type="button">${ic('archive', 'wb-i-sm')}<span class="wb-mi-text">Archive</span></button>
        <div class="wb-msep" role="separator"></div><button class="wb-mi wb-mi-danger" type="button">${ic('trash', 'wb-i-sm')}<span class="wb-mi-text">Delete</span></button></div></details>`;
  }

  function composer(o = {}) {
    const svc = o.service
      ? `<div class="wb-cmp-svc"><span class="wb-svc-chip">${ic('contract', 'wb-i-xs')}Executive financial review<button class="wb-x" type="button" aria-label="Remove the service">${ic('x', 'wb-i-xs')}</button></span>
          <label class="wb-field is-ok"><span>Ticker</span><input id="gx-ticker" value="KSTD" maxlength="5" spellcheck="false" autocomplete="off">${ic('check-circle', 'wb-i-xs')}</label>
          <span class="wb-field-hint">The one input the service declares</span></div>`
      : '';
    return `<form class="wb-composer" data-gx-composer>${svc}
      <label class="visually-hidden" for="gx-objective">Objective</label>
      <textarea class="wb-cmp-input${o.service ? ' wb-composed' : ''}" id="gx-objective" rows="${o.service ? 2 : 1}" placeholder="${o.placeholder || 'Describe the outcome you want…'}">${o.text ? esc(o.text) : ''}</textarea>
      <div class="wb-cmp-bar">
        <details class="wb-menu wb-plus"><summary class="wb-round" aria-label="Add context">${ic('plus')}</summary><div class="wb-pop wb-pop-wide"><p class="wb-mlabel">Add context</p>
          <a class="wb-mi" href="#service">${ic('contract', 'wb-i-sm')}<span class="wb-mi-text">Start from a declared service<small>A route the estate declares, with its scope</small></span></a>
          <button class="wb-mi wb-mi-soon" type="button" aria-disabled="true">${ic('hexagons', 'wb-i-sm')}<span class="wb-mi-text">Attach a capability group<small>Reuse a reviewed set of capabilities</small></span><span class="wb-mi-end"><span class="wb-badge-soon">Soon</span></span></button>
          <button class="wb-mi wb-mi-soon" type="button" aria-disabled="true">${ic('clip', 'wb-i-sm')}<span class="wb-mi-text">Add files<small>Documents, logs and specs</small></span><span class="wb-mi-end"><span class="wb-badge-soon">Soon</span></span></button></div></details>
        <a class="wb-chip-btn wb-net-chip wb-state-ok" href="#providers" title="The OV3 objective entry. Open the OV3 network."><span class="wb-dot" aria-hidden="true"></span><b>OV3</b><span class="wb-chip-lbl">Reachable</span></a>
        <span class="wb-grow"></span>
        <button class="wb-round wb-mic" type="button" aria-disabled="true" aria-label="Dictation · coming soon" title="Dictation · coming soon">${ic('mic', 'wb-i-sm')}<span class="wb-soon-dot" aria-hidden="true"></span></button>
        <button class="wb-send" type="submit" aria-label="Send objective" title="Send objective"${o.disabled ? ' disabled' : ''}>${ic('arrow-up', 'wb-i-sm')}</button>
      </div></form>`;
  }
  const dockNote = '<p class="wb-dock-note">' + ic('shield', 'wb-i-xs') + '<span>Nothing runs until you approve it. Every run uses your own SideFX session.</span></p>';

  function shell(s) {
    const busy = !!s.busy;
    return `<a class="wb-skip" href="#wb-view">Skip to content</a>
<div class="wb-app${s.sideClosed ? ' wb-side-closed' : ''}" id="wb-app">
  ${rail(s)}
  ${sidebar(s)}
  <button class="wb-scrim" type="button" tabindex="-1" aria-hidden="true" data-gx-drawer-close></button>
  <div class="wb-main${s.reader ? ' wb-reading' : ''}" data-wb-route="${s.route || s.where}">
    <div class="wb-ambient" aria-hidden="true"><div class="wb-orb"></div></div>
    <header class="wb-top">
      <div class="wb-tb-left"><button class="wb-icon-btn wb-only-phone" type="button" aria-controls="wb-side" aria-expanded="false" aria-label="Open navigation" data-gx-drawer>${ic('menu')}</button>${s.top}</div>
      <div class="wb-tb-right">${netPill(busy)}<a class="wb-icon-btn wb-only-phone" href="#service" aria-label="New objective">${ic('compose')}</a></div>
    </header>
    <div class="wb-view" id="wb-view" tabindex="-1">${s.body}</div>
    ${s.dock ? `<div class="wb-dock">${s.dock}</div>` : ''}
    ${s.reader || ''}
  </div>
</div>`;
  }

  /* ------------------------------------------------------- sidebar sets */
  const pilotNav = (current, set = 'day') => {
    const k = { id: 'kstd', title: 'Executive review · KSTD', href: '#delivered' };
    const h = { id: 'hldm', title: 'Executive review · HLDM', href: '#not-delivered', state: 'ready' };
    const o = { id: 'orvn', title: 'Executive review · ORVN', href: '#reconciling', state: 'running' };
    const q = { id: 'q', title: 'Which sources does the review use?', href: '#scope' };
    const first = { id: 'first', title: 'First objective: what can OV3 do?', href: '#service' };
    const states = { scope: 'ready', underway: 'running', reconnecting: 'running' };
    const kk = { ...k, state: states[set] };
    let today = [kk, q];
    let yesterday = [];
    if (set === 'later') today = [o, h, kk, q];
    if (set === 'return') { today = []; yesterday = [o, h, k, q]; }
    if (set === 'none') today = [q];
    const groups = [];
    if (today.length) groups.push({ label: 'Today', convs: today });
    if (yesterday.length) groups.push({ label: 'Yesterday', convs: yesterday });
    groups.push({ label: 'Previous 7 days', convs: [first] });
    return { who: PILOT, current, groups, pinned: [] };
  };
  const ownerNav = (current, set = 'today') => {
    const unitConvs = set === 'later'
      ? [
          { id: 'd3', title: 'D3 · Clearer progress messages', href: '#change', state: current === 'd3-ready' ? 'ready' : undefined },
          { id: 'd1-11', title: 'D1 · The pilot user’s journey', href: '#delivered' },
          { id: 'd1-4', title: 'D1 · Enter the registry', href: '#providers' },
        ]
      : [];
    return {
      who: OWNER,
      current: current === 'd3-ready' ? 'd3' : current,
      pinned: [{ id: 'health', title: 'Weekly estate health readout', pdot: 'green', href: '#service-levels' }],
      openProject: set === 'later' || current === 'gcp' ? 'gcp' : null,
      projectConvs: { gcp: unitConvs, 'ov3-foundry': [{ id: 'f1', title: 'Wire the foundry intake to OV3' }, { id: 'f2', title: 'Compare objective routing with the SLA' }], observatory: [{ id: 'o1', title: 'Sensor drift across the north array' }] },
      groups: [
        { label: 'Today', convs: [{ id: 'fail', title: 'Summarize yesterday’s failed runs', href: '#service-levels' }] },
        { label: 'Yesterday', convs: [{ id: 'flights', title: 'Plan the reporting flights backfill' }] },
        { label: 'Previous 7 days', convs: [{ id: 'audit', title: 'Audit the sign-in walkthrough' }] },
      ],
    };
  };

  /* ========================================================== the thread */
  const fromChip = `<span class="wb-chip-from">${ic('contract', 'wb-i-xs')}From the service: Executive financial review</span>`;
  const userMsg = (text, time, extra = '') => `<div class="wb-msg-user"><div class="wb-bubble">${esc(text)}</div><div class="wb-meta-chips">${extra}<span class="wb-mchip">${ic('clock', 'wb-i-xs')}${time}</span></div></div>`;
  const netMsg = (time, inner, busy) => `<div class="wb-msg-net"><div class="wb-net-ava" aria-hidden="true">${busy ? ART.miniBusy : ART.mini}</div><div class="wb-net-body"><div class="wb-msg-head"><b>OV3 network</b><span>${time}</span></div>${inner}</div></div>`;
  const turn = (phase, inner) => `<article class="wb-turn" data-wb-phase="${phase}">${inner}</article>`;

  /* the route the estate declares, step by step */
  const STEPS = [
    { t: 'Gather and prepare', cap: 'generate-executive-financial-report', sub: 'Statements from the approved sources; the review written, checked and kept' },
    { t: 'Render the page', cap: 'render-markdown-html-page', sub: 'The page, published and read back' },
    { t: 'Check the delivery', cap: 'route step', sub: 'The page opens for you with the expected digest' },
    { t: 'Return', cap: 'route step', sub: 'The review’s identities and its basis' },
  ];
  const PHASES = ['source', 'render', 'publication', 'read-back', 'verification'];
  const NODE = { done: ic('check', 'wb-i-xs'), fail: ic('x', 'wb-i-xs'), unknown: '?', now: '', next: '', stopped: '' };

  function phases(states, labels = {}) {
    return `<div class="wb-phases" aria-label="Phases">${PHASES.map((p, i) => `<span class="wb-ph is-${states[i]}"><i></i>${labels[p] || p}</span>`).join('')}</div>`;
  }
  function hop(o) {
    return `<div class="wb-hop${o.cls ? ` ${o.cls}` : ''}">
      <span class="wb-hop-end">${ic('brand', 'wb-i-xs')}<b>SideFX</b></span>
      <svg class="wb-hop-line" viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true"><path class="wb-hop-base" d="M2 6H98"/><path class="wb-hop-flow" d="M2 6H98"/></svg>
      <span class="wb-hop-end">${ic('cube', 'wb-i-xs')}<b>JVM page renderer</b><span>${o.status}</span></span>
      <div class="wb-hop-meta"><span>Attempt <code>1</code></span><span>Release <code>${short(D.image, 10)}</code></span><span>pilot · GKE Autopilot · us-east4</span></div>
    </div>`;
  }
  function route(states, o = {}) {
    return `<ol class="wb-route" aria-label="The route, step by step">${STEPS.map((st, i) => {
      const state = states[i];
      const n = NODE[state] !== '' ? NODE[state] : String(i + 1);
      return `<li class="wb-rs is-${state}"><span class="wb-rs-node" aria-hidden="true">${n}</span>
        <div class="wb-rs-main"><span class="wb-rs-t">${st.t}</span><span class="wb-rs-cap">${st.cap}</span>${o.sub && o.sub[i] != null ? `<span class="wb-rs-sub">${o.sub[i]}</span>` : `<span class="wb-rs-sub">${st.sub}</span>`}${o.extra && o.extra[i] ? o.extra[i] : ''}</div>
        <span class="wb-rs-time">${(o.times && o.times[i]) || ''}</span></li>`;
    }).join('')}</ol>`;
  }

  function runHead(o) {
    return `<div class="wb-run-head"><span class="wb-run-ico">${ic(o.icon || 'route', 'wb-i-sm')}</span><div class="wb-run-ttl"><b>${o.title || 'Executive financial review'}</b><span class="wb-run-id">${o.run}</span></div>${o.pill}<span class="wb-run-elapsed"${o.tick ? ` data-gx-tick="${o.tick}"` : ''} title="${o.tick ? 'Elapsed' : 'Duration'}">${o.elapsed}</span></div>`;
  }
  const outcome = (tone, code, text, small) => `<div class="wb-outcome wb-oc-${tone}"><span class="wb-oc-code">${code}</span><p class="wb-oc-text">${text}${small ? `<small>${small}</small>` : ''}</p></div>`;
  const thumb = (partial) => `<svg class="wb-thumb" viewBox="0 0 84 104" aria-hidden="true"><rect width="84" height="104" fill="#fbfbf9"/><rect x="8" y="9" width="30" height="3" rx="1.5" fill="#9aa0b3"/><rect x="8" y="15" width="50" height="6" rx="2" fill="#1e2026"/><rect x="8" y="25" width="68" height="1.4" fill="#1e2026"/>${partial ? '' : '<rect x="8" y="31" width="68" height="9" rx="2" fill="#f4e8fa"/>'}<g fill="#e9ebfc"><rect x="8" y="${partial ? 31 : 44}" width="21" height="13" rx="2"/><rect x="31.5" y="${partial ? 31 : 44}" width="21" height="13" rx="2"/><rect x="55" y="${partial ? 31 : 44}" width="21" height="13" rx="2"/></g><g fill="#e2f4ec"><rect x="8" y="62" width="68" height="3" rx="1"/><rect x="8" y="68" width="68" height="3" rx="1"/><rect x="8" y="74" width="68" height="3" rx="1"/><rect x="8" y="80" width="50" height="3" rx="1"/></g><rect x="8" y="88" width="68" height="8" rx="2" fill="#fbf0d2" stroke="#d9b85c" stroke-dasharray="2 2" stroke-width=".6"/></svg>`;
  function resultTile(o = {}) {
    return `<div class="wb-result${o.partial ? ' is-partial' : ''}">
      <a href="#review" aria-label="Open the review">${thumb(o.partial)}</a>
      <div><p class="wb-result-t">${o.title || 'Kestrel Dynamics Inc. · Executive financial review'}</p>
        <div class="wb-result-m"><span>${ic('page', 'wb-i-xs')}HTML page · ${o.size || '61.7 KB'}</span>${o.partial ? `<span class="wb-ribbon">${ic('alert', 'wb-i-xs')}Partial: no commentary</span>` : `<span class="wb-seal">${ic('verified', 'wb-i-xs')}Delivery verified</span>`}<span title="${o.digest || D.page}"><code>${short(o.digest || D.page)}</code></span></div>
        ${o.actions === false ? '' : `<div class="wb-result-a"><a class="wb-btn wb-btn-primary wb-btn-sm" href="#review">${ic('panel-right', 'wb-i-sm')}Open the review</a><a class="wb-btn wb-btn-ghost wb-btn-sm" href="#basis">${ic('basis', 'wb-i-sm')}Basis</a><a class="wb-btn wb-btn-ghost wb-btn-sm" href="#timing">${ic('stopwatch', 'wb-i-sm')}Timing</a><a class="wb-btn wb-btn-quiet wb-btn-sm" href="#review" title="The same bytes, as a file">${ic('download', 'wb-i-sm')}Download</a></div>`}
      </div></div>`;
  }
  const contentKinds = `<div class="wb-kinds">${kind('src', 'statement', '16 inputs', 'from 2 sources')}${kind('calc', 'calc', '9 calculations', 'checked')}${kind('int', 'sparkle', 'Commentary', 'model-written, reviewed')}${kind('gap', 'gap', '2 caveats', 'missing inputs')}</div>`;
  const doneTimes = ['1m 21s', '9.7 s', '0.8 s', '0.4 s'];

  function deliveredCard(o = {}) {
    return `<section class="wb-run wb-run-done" aria-label="Run details">
      ${runHead({ run: D.run, pill: pill('done', 'Delivered', 'check'), elapsed: '1m 33s' })}
      ${outcome('ok', 'DELIVERED', 'The review is generated, its page is rendered, and the delivery is verified.', 'Fulfillment verified separately, against the published page.')}
      ${resultTile()}
      ${o.compact ? '' : `<div class="wb-run-sec"><span class="wb-eyebrow">What it contains</span>${contentKinds}</div>`}
      <details class="wb-run-more"><summary class="wb-run-sum"><span>Route</span><span class="wb-count">4 steps</span>${ic('chev-down', 'wb-i-sm wb-run-chev')}</summary>${route(['done', 'done', 'done', 'done'], { times: doneTimes })}</details>
      <div class="wb-run-foot"><span class="wb-timing-chip">${ic('stopwatch', 'wb-i-xs')}Admission to your screen <b>1m 35s</b></span><span class="wb-ok-text">Within its deadline</span><span>Route <b>r1</b></span><span>Renderer <b>${short(D.image, 8)}</b></span></div>
    </section>
    <div class="wb-receipts" aria-label="Receipts">${rc('receipt', 'Run', D.run, { copy: D.run })}${dig('Page', D.page)}${dig('Markdown', D.md)}<span class="wb-rc">${ic('clock', 'wb-i-xs')}Delivered 4:13:36 PM</span><span class="wb-rc">${ic('file', 'wb-i-xs')}Outcome <code>executive-financial-review.v1</code></span></div>`;
  }
  const quickFeedback = `<section class="wb-fb" aria-label="Feedback"><div class="wb-fb-head"><span class="wb-fb-ico">${ic('feedback', 'wb-i-sm')}</span><div><b>Did this review help you do what you came to do?</b><span>Your answer stays with this review, the one you received.</span></div></div>
      <div class="wb-fb-quick"><div class="wb-choice"><button type="button" aria-pressed="false" data-gx-fb>Yes</button><button type="button" aria-pressed="false" data-gx-fb>Partly</button><button type="button" aria-pressed="false" data-gx-fb>No</button></div><span>Then say what would make the next one more useful.</span></div></section>`;

  /* ============================================================= screens */
  const S = {};

  /* 1 · start from a declared service */
  S.service = () => ({
    where: 'home', route: 'new', ...pilotNav(null, 'none'),
    top: '',
    body: `<div class="wb-landing"><div class="wb-landing-center">${ART.emblem}
      <h1 class="wb-hero-h">What’s the objective?</h1>
      <p class="wb-hero-sub">Describe an outcome. OV3 proposes a workplan, runs it once you approve, and shows its real turns and outcome.</p>
      <div class="wb-slot-composer">${composer({ service: true, text: OBJ('KSTD') })}</div>
      <div class="wb-svc-wrap">
        <div class="wb-svc-h"><span class="wb-eyebrow">Start from a declared service</span><span>Read from the estate’s declarations · 1 service</span></div>
        <a class="wb-svc is-picked" href="#scope">
          <span class="wb-svc-ico">${ic('contract')}</span>
          <div><div class="wb-svc-t">Executive financial review ${tag('Declared')}</div>
            <p class="wb-svc-d">${SERVICE_PROMISE}</p>
            <div class="wb-svc-facts"><span>${ic('company', 'wb-i-xs')}One company, by ticker</span><span>${ic('statement', 'wb-i-xs')}2 approved sources</span><span>${ic('stopwatch', 'wb-i-xs')}120 s deadline, proposed</span><span>${ic('route', 'wb-i-xs')}<code>prepare-executive-financial-review</code></span></div></div>
          <span class="wb-svc-go">In the composer${ic('check', 'wb-i-sm')}</span>
        </a>
      </div>
      <a class="wb-net-strip wb-state-ok" href="#providers"><span class="wb-strip-mark">${ic('network', 'wb-i-sm')}<span class="wb-dot" aria-hidden="true"></span></span><span class="wb-strip-txt"><b>OV3</b><code>request-capability-from-objective-v3</code></span><span class="wb-go">View the network${ic('arrow-right', 'wb-i-xs')}</span></a>
      </div><p class="wb-footnote">${ic('shield', 'wb-i-xs')}Nothing runs until you approve it. Every run uses your own SideFX session.</p></div>`,
  });

  /* 2 · the scope, before approval */
  S.scope = () => ({
    where: 'conversation', ...pilotNav('kstd', 'scope'),
    top: convTitle('Executive review · KSTD'),
    body: `<div class="wb-thread">${turn('ready', userMsg(OBJ('KSTD'), '4:11 PM', fromChip) + netMsg('4:11 PM', `<section class="wb-approve" aria-label="Proposed workplan">
      <div class="wb-approve-head"><span class="wb-ah-ico">${ic('route', 'wb-i-sm')}</span><div class="wb-ah-txt"><b>Proposed workplan</b><span>Nothing runs until you approve it</span></div>${pill('ready', 'Needs approval', 'clock')}</div>
      <div class="wb-plan-grid">
        <div class="wb-plan-block wb-span2"><p class="wb-plan-h">Objective</p><p class="wb-plan-objective">${OBJ('KSTD')}</p></div>
        <div class="wb-plan-block wb-span2"><p class="wb-plan-h">The service you started from</p><div class="wb-svc-mark"><b>Executive financial review</b><code>prepare-executive-financial-review</code>${tag('Revision 1', 'indigo')}</div><p class="wb-promise">${SERVICE_PROMISE}</p></div>
        <div class="wb-plan-block wb-span2"><p class="wb-plan-h">What you’ll get</p><div class="wb-scope">
          <div class="wb-scope-row">${ic('company', 'wb-i-sm')}<span class="wb-scope-k">Company</span><div class="wb-scope-v"><code>KSTD</code><small>The review names the company from its own statements.</small></div></div>
          <div class="wb-scope-row">${ic('calendar', 'wb-i-sm')}<span class="wb-scope-k">Period</span><div class="wb-scope-v">The latest fiscal year, and the quarters reported since<small>As the sources report them. Every figure says which period it covers.</small></div></div>
          <div class="wb-scope-row">${ic('statement', 'wb-i-sm')}<span class="wb-scope-k">Sources</span><div class="wb-scope-v">rapidapi/yahoo-finance15 fundamentals, then the Yahoo Finance statement pages as the fallback<small>Every input names the source it came from.</small></div></div>
          <div class="wb-scope-row">${ic('page', 'wb-i-sm')}<span class="wb-scope-k">The review</span><div class="wb-scope-v"><div class="wb-kinds">${kind('src', 'statement', 'Inputs and their sources')}${kind('calc', 'calc', 'Computed tables')}${kind('int', 'sparkle', 'Commentary', 'model-written, reviewed')}${kind('gap', 'gap', 'Caveats and missing inputs')}</div></div></div>
          <div class="wb-scope-row">${ic('stopwatch', 'wb-i-sm')}<span class="wb-scope-k">Deadline</span><div class="wb-scope-v">Delivered within 120 seconds of admission, or you’re told what happened<small>A proposed objective, not yet adopted.</small></div></div>
          <p class="wb-from-decl">${ic('check-circle', 'wb-i-xs')}Read from the service’s declaration. Reading it ran nothing.</p>
        </div></div>
        <div class="wb-plan-block"><p class="wb-plan-h">Objective entry</p><p class="wb-plan-row">${ic('network', 'wb-i-sm')}<code>request-capability-from-objective-v3</code></p><p class="wb-plan-row wb-muted">OV3 resolves the route when it runs</p></div>
        <div class="wb-plan-block"><p class="wb-plan-h">Runs as</p><p class="wb-plan-row">${ic('lock', 'wb-i-sm')}<span>Avery Quinn</span></p><p class="wb-plan-row wb-muted">SideFX session</p></div>
      </div>
      <div class="wb-approve-actions"><a class="wb-btn wb-btn-accent" href="#underway">${ic('play', 'wb-i-sm')}Approve and run</a><a class="wb-btn wb-btn-ghost" href="#service">${ic('pencil', 'wb-i-sm')}Edit</a><a class="wb-btn wb-btn-quiet" href="#service">Cancel</a><span class="wb-approve-note">${ic('shield', 'wb-i-xs')}Nothing runs until you approve</span></div>
    </section>`))}</div>`,
    dock: composer({ placeholder: 'Adjust the objective, or state a new one…' }) + dockNote,
  });

  /* 3 · underway, and 4 · the connection lost */
  function runningCard(lost) {
    const renderExtra = phases(['done', 'now', 'next', 'next', 'next']) + hop({ status: lost ? 'last known: rendering' : 'rendering · 4.7 s', cls: lost ? 'is-lost' : '' });
    const live = lost
      ? `<div class="wb-reconnect">${ic('signal-off', 'wb-i-sm')}<div><p><b>Reconnecting to the run’s events</b> <span class="wb-spin-sm" aria-hidden="true"></span></p><p>The connection dropped at 4:13:31 PM. Your run continues on SideFX; below is its last known state. Events missed meanwhile are read back from the run’s retained events, so nothing is skipped.</p></div></div>`
      : `<div class="wb-live"><span class="wb-pulse wb-busy" aria-hidden="true"></span><b>Following the run’s events</b><span>Last event 4:13:30 PM</span><span class="wb-grow"></span><span>Deadline 4:14:03 PM, proposed</span></div>`;
    return `<section class="wb-run wb-run-live${lost ? ' wb-stale' : ''}" aria-label="Run details">
      ${runHead({ run: D.run, pill: pill('running', 'Running', 'pulse'), elapsed: lost ? '1m 29s' : '1m 27s', tick: lost ? 89 : 87 })}
      <div class="wb-run-track" aria-hidden="true"><i></i></div>
      ${live}
      ${route(['done', 'now', 'next', 'next'], { times: ['1m 21s', lost ? '' : '5.0 s'], sub: [null, 'The JVM renderer is turning the kept review into a page'], extra: [null, renderExtra] })}
      <div class="wb-kept"><span class="wb-eyebrow">Kept so far</span>
        <div class="wb-kept-row">${ic('check-circle', 'wb-i-xs')}<span>Review, as Markdown</span><code title="${D.md}">${short(D.md)}</code><span class="wb-muted">4:13:25 PM</span></div>
        <div class="wb-kept-row is-wait">${ic('clock', 'wb-i-xs')}<span>Page: not yet. It’s kept by its digest once rendered.</span></div></div>
      <p class="wb-leave">${ic('check-circle', 'wb-i-xs')}You can close this page. The run continues on SideFX, and this conversation shows its true state when you come back.</p>
      <div class="wb-run-foot"><span>${ic('check-circle', 'wb-i-xs')}Approved <b>4:12:01 PM</b></span><span>${ic('bolt', 'wb-i-xs')}Admitted <b>4:12:03 PM</b></span>${rc('receipt', 'Run', short(D.run, 8), { copy: D.run })}</div>
    </section>`;
  }
  const runningScreen = (lost) => () => ({
    where: 'conversation', busy: true, ...pilotNav('kstd', lost ? 'reconnecting' : 'underway'),
    top: convTitle('Executive review · KSTD'),
    body: `<div class="wb-thread">${turn('running', userMsg(OBJ('KSTD'), '4:11 PM', fromChip) + netMsg('4:12 PM', runningCard(lost), true))}</div>`,
    dock: composer({ placeholder: 'OV3 is running. Send a follow-up when it finishes…', disabled: true }) + dockNote,
  });
  S.underway = runningScreen(false);
  S.reconnecting = runningScreen(true);

  /* 5 · delivered */
  S.delivered = () => ({
    where: 'conversation', ...pilotNav('kstd', 'delivered'),
    top: convTitle('Executive review · KSTD'),
    body: `<div class="wb-thread">${turn('completed', userMsg(OBJ('KSTD'), '4:11 PM', fromChip) + netMsg('4:13 PM', deliveredCard() + quickFeedback))}</div>`,
    dock: composer({ placeholder: 'State a follow-up objective…' }) + dockNote,
  });

  /* 6–8 · the reader: the page, its basis, its timing */
  function paper() {
    const m = (cls, icon, label) => `<span class="rp-mark ${cls}"><svg aria-hidden="true"><use href="#i-${icon}"></use></svg>${label}</span>`;
    const src = (s, fb) => `<span class="rp-srcchip${fb ? ' rp-fb' : ''}">${s}</span>`;
    const yf = (st) => src(`yahoo-finance15 · ${st}`);
    const fbk = (st) => src(`Yahoo Finance page · ${st} · fallback`, true);
    const inputs = [
      ['Revenue', 'FY2025', '4,820', yf('income statement')], ['Revenue', 'FY2024', '4,327', yf('income statement')],
      ['Gross profit', 'FY2025', '2,950', yf('income statement')], ['Gross profit', 'FY2024', '2,587', yf('income statement')],
      ['Operating income', 'FY2025', '901', yf('income statement')], ['Operating income', 'FY2024', '740', yf('income statement')],
      ['Net income', 'FY2025', '702', yf('income statement')], ['Depreciation and amortization', 'FY2025', '219', yf('cash flow')],
      ['Operating cash flow', 'FY2025', '911', yf('cash flow')], ['Capital expenditure', 'FY2025', '299', fbk('cash flow')],
      ['Net debt', 'FY2025', '640', yf('balance sheet')], ['Current assets', 'FY2025', '2,480', yf('balance sheet')],
      ['Current liabilities', 'FY2025', '1,378', yf('balance sheet')], ['Revenue', 'Q1 2026', '1,251', yf('income statement')],
      ['Revenue', 'Q2 2026', '1,284', yf('income statement')], ['Revenue', 'Q3 2026', '1,310', fbk('income statement')],
    ];
    return `<article class="wb-paper" aria-label="The delivered review page">
      <header class="rp-top"><div><p class="rp-kick">Executive financial review</p><h1 class="rp-h1">Kestrel Dynamics Inc.</h1></div><div class="rp-meta"><b>KSTD</b>FY2025, and the quarters to Q3 2026<br>Prepared for Avery Quinn · run 7d1e5a0c</div></header>
      <section class="rp-sec"><h2 class="rp-h2">Summary ${m('rp-int', 'sparkle', 'Interpretation · reviewed')}</h2>
        <p class="rp-p">Kestrel grew revenue 11.4% in FY2025 and widened its gross margin by 1.4 points, so pricing held as volume rose. Operating leverage lifted the operating margin to 18.7%, cash conversion was solid, and leverage is low.</p></section>
      <section class="rp-sec"><h2 class="rp-h2">Headline figures ${m('rp-calc', 'calc', 'Calculated · checked')}</h2>
        <div class="rp-figs"><div class="rp-fig"><b>$4.82B</b><span>Revenue, FY2025 · <em>+11.4%</em></span></div><div class="rp-fig"><b>61.2%</b><span>Gross margin · <em>+1.4 pts</em></span></div><div class="rp-fig"><b>18.7%</b><span>Operating margin · <em>+1.6 pts</em></span></div><div class="rp-fig"><b>$612M</b><span>Free cash flow · 12.7% of revenue</span></div><div class="rp-fig"><b>0.57×</b><span>Net debt to EBITDA</span></div><div class="rp-fig"><b>1.80</b><span>Current ratio</span></div></div></section>
      <section class="rp-sec"><h2 class="rp-h2">Computed tables ${m('rp-calc', 'calc', 'Calculated · checked')}</h2>
        <table class="rp-table"><thead><tr><th>Measure</th><th class="rp-n">FY2024</th><th class="rp-n">FY2025</th><th class="rp-n">Change</th><th>How it’s computed</th></tr></thead><tbody>
          <tr><td>Revenue ($M)</td><td class="rp-n">4,327</td><td class="rp-n">4,820</td><td class="rp-n">+11.4%</td><td><small>Reported</small></td></tr>
          <tr><td>Gross margin</td><td class="rp-n">59.8%</td><td class="rp-n">61.2%</td><td class="rp-n">+1.4 pts</td><td><small>Gross profit ÷ revenue</small></td></tr>
          <tr><td>Operating margin</td><td class="rp-n">17.1%</td><td class="rp-n">18.7%</td><td class="rp-n">+1.6 pts</td><td><small>Operating income ÷ revenue</small></td></tr>
          <tr><td>Free cash flow ($M)</td><td class="rp-n">—</td><td class="rp-n">612</td><td class="rp-n">—</td><td><small>Operating cash flow − capital expenditure</small></td></tr>
          <tr><td>Net debt to EBITDA</td><td class="rp-n">—</td><td class="rp-n">0.57×</td><td class="rp-n">—</td><td><small>Net debt ÷ (operating income + D&amp;A)</small></td></tr>
          <tr><td>Current ratio</td><td class="rp-n">—</td><td class="rp-n">1.80</td><td class="rp-n">—</td><td><small>Current assets ÷ current liabilities</small></td></tr>
        </tbody></table><p class="rp-note">Every figure is computed from the inputs below and checked deterministically. Dollar amounts in millions.</p></section>
      <section class="rp-sec"><h2 class="rp-h2">Inputs and sources ${m('rp-src', 'statement', 'Source facts')}</h2>
        <table class="rp-table"><thead><tr><th>Input</th><th>Period</th><th class="rp-n">Value ($M)</th><th>Source</th></tr></thead><tbody>${inputs.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td><td class="rp-n">${r[2]}</td><td>${r[3]}</td></tr>`).join('')}</tbody></table>
        <p class="rp-note">16 inputs: 14 from rapidapi/yahoo-finance15 fundamentals, 2 from the Yahoo Finance statement pages, the fallback.</p></section>
      <section class="rp-sec"><h2 class="rp-h2">Commentary ${m('rp-int', 'sparkle', 'Interpretation · reviewed')}</h2>
        <p class="rp-p">Revenue rose 11.4% to $4.82B while the gross margin widened from 59.8% to 61.2%, which suggests pricing held as volume grew. Operating income grew faster than revenue, lifting the operating margin by 1.6 points to 18.7%.</p>
        <p class="rp-p">Cash conversion was solid: free cash flow of $612M is 12.7% of revenue after $299M of capital expenditure. With net debt at 0.57× EBITDA and a current ratio of 1.80, the balance sheet leaves room to keep investing.</p>
        <p class="rp-p">The open question is 2026. Quarterly revenue rose through Q3 2026 to $1.31B, but without a Q3 cash flow statement the review can’t say whether cash conversion held.</p>
        <p class="rp-testimony">Written by the governed model lane for financial commentary. A second governed pass reviewed it against the computed tables and found no unsupported claims.</p></section>
      <section class="rp-sec"><h2 class="rp-h2">Caveats and missing inputs ${m('rp-gap', 'gap', 'Missing')}</h2>
        <ul class="rp-gaps"><li><b>Segment revenue.</b> Neither approved source reports it, so the review makes no claims about segments.</li><li><b>Q3 2026 cash flow statement.</b> Not yet published by either source. Free cash flow uses FY2025.</li></ul></section>
      <footer class="rp-foot">Rendered by the JVM page renderer, release <code>${short(D.image)}</code>, under presentation profile <code>executive-review-page</code> revision 2. Review <code>${short(D.md)}</code> · page <code>${short(D.page)}</code>.</footer>
    </article>`;
  }

  function basisView() {
    const row = (tint, icon, label, title, text, chips, o = {}) => `<li class="wb-lin-row wb-tint-${tint}${o.key ? ' is-key' : ''}"><span class="wb-lin-ico">${ic(icon, 'wb-i-sm')}</span><div class="wb-lin-card">
      <div class="wb-lin-h"><span class="wb-eyebrow">${label}</span>${o.q ? `<span class="wb-q-ans">${ic('target', 'wb-i-xs')}${o.q}</span>` : ''}</div>
      <div class="wb-lin-h">${title}</div><p class="wb-lin-d">${text}</p>${chips ? `<div class="wb-lin-chips">${chips}</div>` : ''}</div></li>`;
    return `<div class="wb-rd-sec"><div class="wb-rd-h"><h2>What produced this review</h2><span>Retained with the run</span></div>
      <p class="wb-rd-lede">Each part names its exact revision or release. If any of them changes later, this review keeps the ones it was delivered under.</p>
      <ol class="wb-lin">
        ${row(0, 'user', 'Request', '<b>Your objective, through OV3</b>', 'Admitted today at 4:12:03 PM, as Avery Quinn, after your approval.', rc('receipt', 'Run', short(D.run, 8), { copy: D.run }) + rc('network', 'Entry', 'request-capability-from-objective-v3'))}
        ${row(0, 'route', 'Route', '<b>Executive financial review</b><code>prepare-executive-financial-review</code>' + tag('Revision 1', 'indigo'), 'One declared route: gather and prepare, render the page, check the delivery, return.', dig('Declaration', D.route), { q: 'Which contract governed it' })}
        ${row(1, 'statement', 'Sources', '<b>16 inputs from the two approved sources</b>', '14 from rapidapi/yahoo-finance15 fundamentals. 2 from the Yahoo Finance statement pages, the fallback: capital expenditure for FY2025 and revenue for Q3 2026.', null)}
        ${row(0, 'contract', 'Review', '<b>The review, as Markdown</b><code>generate-executive-financial-report</code>' + tag('Revision 4', 'indigo'), 'Commentary by the governed model lane, reviewed by a second governed pass. Every calculation checked deterministically.', dig('Markdown', D.md))}
        ${row(3, 'cube', 'Renderer', '<b>JVM page renderer</b>' + tag('pilot · GKE', 'orchid'), 'Answered the render call at 4:13:32 PM. Markdown parser 0.24.0, HTML sanitizer 20240325.1, Java 21. Qualified by its 5 declared scenarios before it was admitted.', dig('Image', D.image) + dig('Tool schema', D.toolSchema) + rc('checklist', 'Scenarios', '5 of 5 PASS'), { key: true, q: 'Which provider ran' })}
        ${row(0, 'page', 'Presentation', '<b>Presentation profile</b><code>executive-review-page</code>' + tag('Revision 2', 'indigo'), 'The look and the required sections the page must keep. It travels with the render call, so changing it needs no new renderer.', dig('Profile', D.profile))}
        ${row(1, 'verified', 'Delivery', '<b>Read back under your access</b>', 'The page read back with the expected digest at 4:13:35 PM. Fulfillment was verified separately against the published page.', dig('Page', D.page) + rc('check-circle', 'Fulfillment', 'verified'))}
      </ol>
      <p class="wb-basis-note">${ic('lock', 'wb-i-sm')}<span>This basis is part of the run’s retained evidence. A later change to the route, the renderer or the presentation never rewrites it, and opening this tab ran nothing.</span></p></div>`;
  }

  function timingView() {
    const T = 95;
    const bar = (start, dur, cls = '') => `<i class="${cls}" style="left:${((start / T) * 100).toFixed(2)}%;width:${Math.max((dur / T) * 100, 0.6).toFixed(2)}%"></i>`;
    const rows = [
      ['step', 'Admission and scheduling', 0, 0.6, ''],
      ['step', 'Gather and prepare', 0.6, 81.4, ''],
      ['sub', 'Fetch the statements', 0.6, 13.6, ''],
      ['sub', 'Compute and check', 14.2, 1.9, ''],
      ['sub', 'Commentary, model lane', 16.1, 49.8, 'wb-bar-model'],
      ['sub', 'Review pass, model lane', 65.9, 13.1, 'wb-bar-model'],
      ['sub', 'Validate and keep the Markdown', 79.0, 3.0, ''],
      ['step', 'Render the page', 82.0, 9.7, ''],
      ['sub', 'Source', 82.0, 0.3, ''],
      ['pick', 'Render · attempt 1', 82.3, 7.4, 'wb-bar-render'],
      ['sub', 'Publication, read-back, verification', 89.7, 2.0, 'wb-bar-after'],
      ['step', 'Check the delivery', 91.7, 0.8, 'wb-bar-after'],
      ['step', 'Return', 92.5, 0.4, 'wb-bar-after'],
      ['step', 'Shown in the workbench', 92.9, 1.9, 'wb-bar-after'],
    ];
    const fmt = (s) => (s >= 60 ? `${Math.floor(s / 60)}m ${String(Math.round(s % 60)).padStart(2, '0')}s` : `${s.toFixed(1)} s`);
    return `<div class="wb-rd-sec"><div class="wb-rd-h"><h2>Where the time went</h2><span>From the run’s retained trace · reading it ran nothing</span></div>
      <div class="wb-t3"><div class="wb-t3-top"><b>1m 35s</b><span>from admission to your screen · within the 120 s deadline, proposed</span></div>
        <div class="wb-t3-bar" aria-hidden="true"><i class="wb-t3-a" style="width:86.8%"></i><i class="wb-t3-b" style="width:7.8%"></i><i class="wb-t3-c" style="width:5.4%"></i></div>
        <div class="wb-t3-legend"><div><i class="wb-t3-a"></i><b>82.3 s</b><span>Before the renderer began: admission, the sources and the review</span></div><div><i class="wb-t3-b"></i><b>7.4 s</b><span>Inside the renderer: its one attempt</span></div><div><i class="wb-t3-c"></i><b>5.1 s</b><span>After the page was ready: checks, publication and your screen</span></div></div></div></div>
    <div class="wb-rd-sec"><div class="wb-rd-h"><h2>Step by step</h2><span>Seconds after admission</span></div>
      <div class="wb-wf" role="table" aria-label="Steps and their durations">${rows.map(([k, name, start, dur, cls]) => `<div class="wb-wf-row${k === 'step' ? ' is-step' : k === 'pick' ? ' is-sub is-pick' : ' is-sub'}" role="row"><span class="wb-wf-name" role="cell">${k === 'pick' ? ic('cube', 'wb-i-xs') : ''}${name}</span><span class="wb-wf-track ${cls}" role="cell">${bar(start, dur)}</span><span class="wb-wf-dur" role="cell">${fmt(dur)}</span></div>`).join('')}
        <div class="wb-wf-axis" aria-hidden="true"><span></span><div><span>0</span><span>30 s</span><span>60 s</span><span>90 s</span></div><span></span></div></div></div>
    <div class="wb-rd-sec"><div class="wb-rd-h"><h2>The provider attempt</h2><span>Render · attempt 1 of 1</span></div>
      <div class="wb-attempt"><div class="wb-at-head"><span class="wb-run-ico">${ic('cube', 'wb-i-sm')}</span><b>JVM page renderer answered in 7.4 s</b>${tag('No findings')}</div>
        <dl class="wb-at-grid">
          <div><dt>Release</dt><dd><code title="${D.image}">${short(D.image)}</code></dd></div>
          <div><dt>Workload</dt><dd>renderer · pilot · GKE Autopilot · us-east4</dd></div>
          <div><dt>Request</dt><dd>38.2 KB report · size class <b>typical</b></dd></div>
          <div><dt>Answer</dt><dd>61.7 KB page · its digest · 0 findings</dd></div>
          <div><dt>Inside the renderer</dt><dd>7.1 s, by its own spans</dd></div>
          <div><dt>The exchange</dt><dd>0.3 s, request and answer</dd></div>
          <div><dt>Trace</dt><dd><code>${D.trace}</code>${copyBtn(D.trace, 'Trace')}</dd></div>
          <div><dt>Span</dt><dd><code>${D.span}</code>${copyBtn(D.span, 'Span')}</dd></div>
        </dl>
        <div class="wb-at-foot">${ic('info', 'wb-i-xs')}<span>The process’s memory, garbage collection and CPU for this attempt are in Google Cloud, under this trace. The workbench links nothing there.</span></div></div>
      <ol class="wb-inspect"><li class="is-here"><b>Pick a delayed step</b>Here, from the run’s retained trace.</li><li class="is-here"><b>See its provider attempt</b>Here: the release, the workload, the timings and the trace reference.</li><li class="is-op"><b>Open the cloud execution</b>An operator, in Google Cloud, with the trace reference.</li></ol></div>`;
  }

  function reader(tab) {
    const t = (id, icon, label) => `<a class="wb-tab" role="tab" href="#${id}" aria-selected="${tab === id}">${ic(icon, 'wb-i-sm')}${label}</a>`;
    const body = tab === 'basis' ? basisView() : tab === 'timing' ? timingView() : paper();
    return `<aside class="wb-reader" aria-label="The review">
      <div class="wb-rd-head"><span class="wb-rd-ico">${ic('page', 'wb-i-sm')}</span><div class="wb-rd-title"><b>Kestrel Dynamics Inc. · Executive financial review</b><span>Delivered today at 4:13 PM · HTML page · 61.7 KB</span></div>
        <div class="wb-rd-actions"><button class="wb-icon-btn" type="button" aria-label="Download the page" title="Download the page: the same bytes">${ic('download', 'wb-i-sm')}</button><button class="wb-icon-btn" type="button" aria-label="Open the page in a new tab" title="Open the page in a new tab">${ic('external', 'wb-i-sm')}</button><a class="wb-icon-btn" href="#delivered" aria-label="Close the review" title="Close (Esc)">${ic('x', 'wb-i-sm')}</a></div></div>
      <div class="wb-tabs" role="tablist" aria-label="The review">${t('review', 'page', 'Page')}${t('basis', 'basis', 'Basis')}${t('timing', 'stopwatch', 'Timing')}<span class="wb-tab-end">${ic('verified', 'wb-i-xs')}Digest verified</span></div>
      <div class="wb-rd-body" role="tabpanel">${body}</div>
      <div class="wb-rd-foot"><span>${ic('check-circle', 'wb-i-xs')}Opening this ran nothing</span><span>The bytes delivered today at 4:13 PM</span><span><code title="${D.page}">${short(D.page)}</code></span></div>
    </aside>`;
  }
  const readerScreen = (tab) => () => ({
    where: 'conversation', sideClosed: true, ...pilotNav('kstd', 'delivered'),
    top: convTitle('Executive review · KSTD'),
    body: `<div class="wb-thread">${turn('completed', userMsg(OBJ('KSTD'), '4:11 PM', fromChip) + netMsg('4:13 PM', deliveredCard({ compact: true })))}</div>`,
    dock: composer({ placeholder: 'Ask about this review…' }),
    reader: reader(tab),
  });
  S.review = readerScreen('review');
  S.basis = readerScreen('basis');
  S.timing = readerScreen('timing');

  /* 9 · not delivered */
  S['not-delivered'] = () => ({
    where: 'conversation', ...pilotNav('hldm', 'later'),
    top: convTitle('Executive review · HLDM'),
    body: `<div class="wb-thread">${turn('completed', userMsg(OBJ('HLDM'), '4:27 PM', fromChip) + netMsg('4:30 PM', `<section class="wb-run wb-run-failed" aria-label="Run details">
      ${runHead({ run: D.runH, pill: pill('warn', 'Not delivered', 'alert'), elapsed: '2m 42s' })}
      ${outcome('warn', 'NOT_DELIVERED', 'The review exists, but its page was not rendered.', 'The outcome names what exists and the next action. It never counts as fulfilled.')}
      <div class="wb-exists">
        <div class="wb-ex is-ok"><span class="wb-ex-ico">${ic('check', 'wb-i-sm')}</span><div class="wb-ex-main"><p class="wb-ex-t">Review, as Markdown</p><p class="wb-ex-d">Generated, checked and kept at 4:29:29 PM · <code title="${D.mdH}">${short(D.mdH)}</code></p></div><span class="wb-ex-end">Kept</span></div>
        <div class="wb-ex is-no"><span class="wb-ex-ico">${ic('x', 'wb-i-sm')}</span><div class="wb-ex-main"><p class="wb-ex-t">Page</p><p class="wb-ex-d">Not rendered. The renderer didn’t answer within the 80 seconds the operation allows. Named failure <code>TIMEOUT</code> from <code>call-mcp-tool</code>, attempt 1, release <code>${short(D.image, 8)}</code>.</p></div><span class="wb-ex-end">Missing</span></div>
      </div>
      <details class="wb-run-more"><summary class="wb-run-sum"><span>Route</span><span class="wb-count">stopped at step 2</span>${ic('chev-down', 'wb-i-sm wb-run-chev')}</summary>${route(['done', 'fail', 'stopped', 'stopped'], { times: ['1m 19s', '1m 21s'], sub: [null, 'No answer from the renderer within 80 s', 'Not started: nothing to check', 'Not started'], extra: [null, phases(['done', 'fail', 'next', 'next', 'next'])] })}</details>
      <div class="wb-run-foot"><span>${ic('bolt', 'wb-i-xs')}Admitted <b>4:28:10 PM</b></span><span class="wb-warn-text">Past its 120 s deadline</span>${rc('receipt', 'Run', short(D.runH, 8), { copy: D.runH })}</div>
    </section>`) )}
    ${turn('ready', netMsg('4:30 PM', `<section class="wb-approve wb-approve-cont" aria-label="The next action">
      <div class="wb-approve-head"><span class="wb-ah-ico">${ic('refresh', 'wb-i-sm')}</span><div class="wb-ah-txt"><b>Render the page from the kept review</b><span>The next action the outcome names</span></div>${pill('ready', 'Needs approval', 'clock')}</div>
      <div class="wb-plan-grid">
        <div class="wb-plan-block wb-span2"><p class="wb-plan-h">What runs</p><p class="wb-plan-row">${ic('page', 'wb-i-sm')}<code>render-markdown-html-page</code><span class="wb-muted">on the review already kept</span></p>
          <p class="wb-effect">${ic('check-circle', 'wb-i-xs')}<span>The review is not generated again. Its sources, figures and commentary stay exactly as they are; only the page is made.</span></p></div>
        <div class="wb-plan-block"><p class="wb-plan-h">Input</p><p class="wb-plan-row">${ic('digest', 'wb-i-sm')}<code>${short(D.mdH)}</code></p><p class="wb-plan-row wb-muted">Presentation profile r2</p></div>
        <div class="wb-plan-block"><p class="wb-plan-h">Runs as</p><p class="wb-plan-row">${ic('lock', 'wb-i-sm')}<span>Avery Quinn</span></p><p class="wb-plan-row wb-muted">SideFX session</p></div>
      </div>
      <div class="wb-approve-actions"><a class="wb-btn wb-btn-accent" href="#delivered">${ic('play', 'wb-i-sm')}Approve and render</a><a class="wb-btn wb-btn-quiet" href="#not-delivered">Not now</a><span class="wb-approve-note">${ic('shield', 'wb-i-xs')}One run, and no new review</span></div>
    </section><div class="wb-note wb-note-quiet wb-gap-top">${ic('info', 'wb-i-sm')}<div class="wb-note-body"><p>A page rendered now is delivered late, and it’s the same review.</p></div></div>`))}</div>`,
    dock: composer({ placeholder: 'State a follow-up objective…' }) + dockNote,
  });

  /* 10 · reconciling */
  S.reconciling = () => ({
    where: 'conversation', busy: true, ...pilotNav('orvn', 'later'),
    top: convTitle('Executive review · ORVN'),
    body: `<div class="wb-thread">${turn('running', userMsg(OBJ('ORVN'), '4:40 PM', fromChip) + netMsg('4:41 PM', `<section class="wb-run wb-run-live" aria-label="Run details">
      ${runHead({ run: D.runO, pill: pill('warn', 'Reconciling', 'spin'), elapsed: '1m 58s', tick: 118 })}
      ${outcome('warn', 'NOT YET KNOWN', 'The renderer may have rendered your page, but its answer was lost when its workload restarted. SideFX is establishing what happened before anything is repeated.', 'The run is still open. Its outcome is named once SideFX knows.')}
      ${route(['done', 'unknown', 'next', 'next'], { times: ['1m 24s', ''], sub: [null, 'Answer lost: the renderer’s workload restarted'], extra: [null, phases(['done', 'unknown', 'next', 'next', 'next'], { render: 'render · reconciling' }) + hop({ status: 'answer lost', cls: 'is-lost' })] })}
      <div class="wb-exists">
        <div class="wb-ex is-ok"><span class="wb-ex-ico">${ic('check', 'wb-i-sm')}</span><div class="wb-ex-main"><p class="wb-ex-t">Review, as Markdown</p><p class="wb-ex-d">Kept at 4:42:26 PM · <code title="${D.mdO}">${short(D.mdO)}</code></p></div><span class="wb-ex-end">Kept</span></div>
        <div class="wb-ex is-q"><span class="wb-ex-ico">${ic('reconcile', 'wb-i-sm')}</span><div class="wb-ex-main"><p class="wb-ex-t">Page</p><p class="wb-ex-d">Checking whether a page with the expected digest was kept. If none was, the render is repeated: within one release, the same review and profile give the same bytes.</p></div><span class="wb-ex-end">Checking</span></div>
      </div>
      <details class="wb-recovery" open><summary>${ic('shield', 'wb-i-xs')}What may repeat, as the route declares it${ic('chev-down', 'wb-i-sm wb-run-chev')}</summary><ul>
        <li><b>The render</b><span>Repeated safely. It has no effect beyond its answer.</span></li>
        <li><b>Keeping the page</b><span>Repeated safely. The same bytes are one page, not two.</span></li>
        <li><b>Generating the review</b><span>Never repeated. Recovery continues from the kept Markdown.</span></li>
        <li><b>Anything unconfirmed</b><span>Left uncertain and reconciled before any repeat.</span></li></ul></details>
      <p class="wb-leave">${ic('check-circle', 'wb-i-xs')}You won’t get a second review or a second notification. This card updates when SideFX knows.</p>
      <div class="wb-run-foot"><span>${ic('bolt', 'wb-i-xs')}Admitted <b>4:41:02 PM</b></span><button class="wb-btn wb-btn-ghost wb-btn-sm" type="button">${ic('refresh', 'wb-i-sm')}Check now</button><span class="wb-muted">A read: it runs nothing</span></div>
    </section>`, true))}</div>`,
    dock: composer({ placeholder: 'OV3 is running. Send a follow-up when it finishes…', disabled: true }) + dockNote,
  });

  /* 11 · every outcome, named */
  S.outcomes = () => {
    const spec = (tone, code, kindLabel, objective, inner) => `<article class="wb-spec"><div class="wb-spec-h">${tag(kindLabel, tone === 'ok' ? '' : tone === 'refuse' ? 'muted' : tone === 'warn' ? 'gold' : 'danger')}<code class="wb-spec-code">${code}</code></div><p class="wb-spec-q">“${esc(objective)}”</p>${inner}</article>`;
    const card = (cls, pillHtml, run, inner) => `<section class="wb-run ${cls}">${runHead({ run, pill: pillHtml, elapsed: '' })}${inner}</section>`;
    return {
      where: 'conversation', ...pilotNav(null, 'later'),
      top: pageTitle('route', 'Every outcome, named'),
      route: 'outcomes',
      body: `<div class="wb-page"><div class="wb-page-head"><div><p class="wb-kicker">${ic('contract', 'wb-i-xs')}Design gallery</p><h1>Every outcome, named</h1><p class="wb-lede">The route’s outcome contract names each way a review can end. The workbench shows the variant and its declared meaning, and never presents a failure as fulfilled.</p></div></div>
        <div class="wb-specs">
          ${spec('ok', 'DELIVERED', 'Success', OBJ('KSTD'), card('wb-run-done', pill('done', 'Delivered', 'check'), short(D.run, 8), outcome('ok', 'DELIVERED', 'The review is generated, its page is rendered, and the delivery is verified.') + resultTile({ actions: false })))}
          ${spec('warn', 'PARTIAL', 'Failure', OBJ('BWTU'), card('wb-run-failed', pill('warn', 'Partial', 'alert'), '7a40be19…', outcome('warn', 'PARTIAL', 'A page was delivered without the required commentary. It is labeled partial and never counted as fulfilled.', 'Why: the model lane was rate-limited.') + resultTile({ partial: true, actions: false, title: 'Brightwater Utilities · Executive financial review', size: '44.2 KB', digest: 'sha256:6d02a9f7c4e1b83d5a0f6c29e7b4d1a8c3f50e9b2d6a4c7f1e8b3d05a9c2f6e4' })))}
          ${spec('fail', 'NO_EVIDENCE', 'Failure', OBJ('CRVH'), card('wb-run-failed', pill('failed', 'No evidence', 'x'), '3c8e1f04…', outcome('fail', 'NO_EVIDENCE', 'No approved source gave the evidence the review needs. Nothing was generated.') + `<div class="wb-exists"><div class="wb-ex is-no"><span class="wb-ex-ico">${ic('statement', 'wb-i-sm')}</span><div class="wb-ex-main"><p class="wb-ex-t">Statements for CRVH</p><p class="wb-ex-d">Neither approved source returned them. Check the ticker; adding a source is the owner’s decision.</p></div></div></div>`))}
          ${spec('warn', 'NOT_DELIVERED', 'Failure', OBJ('HLDM'), card('wb-run-failed', pill('warn', 'Not delivered', 'alert'), short(D.runH, 8), outcome('warn', 'NOT_DELIVERED', 'The review exists, but its page was not rendered.') + `<div class="wb-exists"><div class="wb-ex is-ok"><span class="wb-ex-ico">${ic('check', 'wb-i-sm')}</span><div class="wb-ex-main"><p class="wb-ex-t">Review kept</p></div></div><div class="wb-ex is-no"><span class="wb-ex-ico">${ic('x', 'wb-i-sm')}</span><div class="wb-ex-main"><p class="wb-ex-t">Page missing</p><p class="wb-ex-d">Next action: render it from the kept review.</p></div></div></div>`))}
          ${spec('refuse', 'COMPANY_NOT_IDENTIFIED', 'Refusal', 'Prepare an executive review of Kestrel’s financial performance.', card('', pill('quiet', 'Not accepted', 'info'), 'a91d07e2…', outcome('refuse', 'REFUSED', 'The company wasn’t identified. “Kestrel” isn’t a ticker. Name the company by its ticker and send it again.') + `<div class="wb-run-sec"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="#scope">${ic('compose', 'wb-i-sm')}Use KSTD</a></div>`))}
          ${spec('refuse', 'OUTSIDE_THE_PROFILE', 'Refusal', 'Prepare executive reviews of KSTD and HLDM.', card('', pill('quiet', 'Not accepted', 'info'), '5be2c780…', outcome('refuse', 'REFUSED', 'This service reviews one company per request. Nothing was generated.') + `<div class="wb-run-sec"><div class="wb-row"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="#scope">${ic('compose', 'wb-i-sm')}Review KSTD</a><a class="wb-btn wb-btn-ghost wb-btn-sm" href="#scope">${ic('compose', 'wb-i-sm')}Review HLDM</a></div></div>`))}
        </div></div>`,
    };
  };

  /* 12 · feedback */
  S.feedback = () => ({
    where: 'conversation', ...pilotNav('kstd', 'delivered'), scrollEnd: true,
    top: convTitle('Executive review · KSTD'),
    body: `<div class="wb-thread">${turn('completed', userMsg(OBJ('KSTD'), '4:11 PM', fromChip) + netMsg('4:13 PM', deliveredCard({ compact: true }) + `<section class="wb-fb" aria-label="Feedback">
      <div class="wb-fb-head"><span class="wb-fb-ico">${ic('feedback', 'wb-i-sm')}</span><div><b>How was this review?</b><span>Your answers stay with the review you received.</span></div></div>
      <div class="wb-fb-body">
        <div class="wb-fb-q"><p>Could you do what you came to do?</p><div class="wb-choice"><button type="button" aria-pressed="false" data-gx-fb>Yes</button><button type="button" aria-pressed="true" data-gx-fb>Partly</button><button type="button" aria-pressed="false" data-gx-fb>No</button></div></div>
        <div class="wb-fb-q"><p><label for="gx-fb-text">What would make the next review more useful?</label></p><textarea id="gx-fb-text">The summary is hard to read on my phone. Put the three headline numbers first.</textarea></div>
        <div class="wb-fb-q"><p>Would you use it again?</p><div class="wb-choice"><button type="button" aria-pressed="true" data-gx-fb>Yes</button><button type="button" aria-pressed="false" data-gx-fb>Not sure</button><button type="button" aria-pressed="false" data-gx-fb>No</button></div></div>
      </div>
      <div class="wb-fb-foot"><span class="wb-fb-bind">${ic('link', 'wb-i-xs')}Kept with run <code>${short(D.run, 8)}</code> and page <code>${short(D.page, 8)}</code></span><a class="wb-btn wb-btn-orchid" href="#return">${ic('arrow-up', 'wb-i-sm')}Send feedback</a></div>
      <div class="wb-at-foot">${ic('shield', 'wb-i-xs')}<span>Sending records it as you, through <code>record-review-feedback</code>. Nothing else runs.</span></div>
    </section>`))}</div>`,
    dock: composer({ placeholder: 'State a follow-up objective…' }) + dockNote,
  });

  /* 13 · on return */
  S.return = () => ({
    where: 'conversation', ...pilotNav('kstd', 'return'), scrollEnd: true,
    top: convTitle('Executive review · KSTD'),
    body: `<div class="wb-thread">
      <div class="wb-asdel">${ic('verified', 'wb-i-sm')}<b>As delivered yesterday at 4:13 PM.</b><span>Opening it ran nothing. These are the bytes you received, <code title="${D.page}">${short(D.page)}</code>.</span></div>
      ${turn('completed', userMsg(OBJ('KSTD'), 'Yesterday, 4:11 PM', fromChip) + netMsg('Yesterday, 4:13 PM', deliveredCard({ compact: true }) + `<section class="wb-fb" aria-label="Your feedback"><div class="wb-fb-head"><span class="wb-fb-ico">${ic('feedback', 'wb-i-sm')}</span><div><b>Your feedback</b><span>Recorded yesterday at 4:20 PM, against this review’s page</span></div>${tag('Partly', 'orchid')}</div>
        <div class="wb-fb-done">${ic('check-circle', 'wb-i-sm')}<q>The summary is hard to read on my phone. Put the three headline numbers first.</q><small>Would use it again · run ${short(D.run, 8)} · page ${short(D.page, 8)}</small></div></section>`))}
      <div class="wb-note wb-note-info">${ic('trend', 'wb-i-sm')}<div class="wb-note-body"><p><b>The review’s presentation was revised after pilot feedback.</b> Revision 3 puts the headline figures first on narrow screens. This review keeps revision 2, the one it was delivered under.</p>
        <p class="wb-note-sub">A new review runs with today’s sources and is a new review, not this one. It needs your approval.</p>
        <div class="wb-note-actions"><a class="wb-btn wb-btn-accent wb-btn-sm" href="#scope">${ic('compose', 'wb-i-sm')}Prepare a new review</a><a class="wb-btn wb-btn-ghost wb-btn-sm" href="#closed">${ic('basis', 'wb-i-sm')}What changed</a></div></div></div>
    </div>`,
    dock: composer({ placeholder: 'State a follow-up objective…' }) + dockNote,
  });

  /* ---------------------------------------------------------- the network */
  const netHead = (tab) => `<div class="wb-page-head"><div><p class="wb-kicker">${ic('network', 'wb-i-xs')}OV3</p><h1>OV3 network</h1><p class="wb-lede">The SideFX estate’s objective entry, the capabilities it can call, and the outside providers it admits.</p></div><div class="wb-row"><span class="wb-sample">${ic('flask', 'wb-i-xs')}During the pilot · sample</span></div></div>
    <nav class="wb-ptabs" role="tablist" aria-label="OV3 network"><a class="wb-tab" role="tab" aria-selected="false" href="#providers" title="Unchanged: the live network page">${ic('network', 'wb-i-sm')}Overview</a><a class="wb-tab" role="tab" aria-selected="${tab === 'providers'}" href="#providers">${ic('cube', 'wb-i-sm')}Providers <small>3</small></a><a class="wb-tab" role="tab" aria-selected="${tab === 'slo'}" href="#service-levels">${ic('gauge', 'wb-i-sm')}Service levels</a></nav>`;

  function boundary() {
    return `<svg class="wb-bd" viewBox="0 0 560 318" role="img" aria-label="What crosses the boundary between SideFX and the renderer on Google Cloud, and what never does">
      <rect class="wb-bd-zone" x="6" y="22" width="200" height="222" rx="14"/><text class="wb-bd-z" x="20" y="42">SIDEFX ESTATE</text>
      <rect class="wb-bd-gcp" x="354" y="22" width="200" height="222" rx="14"/><text class="wb-bd-z wb-bd-zg" x="368" y="42">GOOGLE CLOUD · PILOT</text>
      <rect class="wb-bd-box wb-bd-box-sfx" x="20" y="54" width="172" height="44" rx="10"/><text class="wb-bd-t" x="34" y="73">Route</text><text class="wb-bd-s" x="34" y="88">executive review, r1</text>
      <rect class="wb-bd-box wb-bd-box-sfx" x="20" y="110" width="172" height="44" rx="10"/><text class="wb-bd-t" x="34" y="129">Render phase</text><text class="wb-bd-s" x="34" y="144">render-markdown-html-page</text>
      <rect class="wb-bd-box wb-bd-box-sfx" x="20" y="166" width="172" height="62" rx="10"/><text class="wb-bd-t" x="34" y="185">Registry call</text><text class="wb-bd-s" x="34" y="200">call-mcp-tool</text><text class="wb-bd-s" x="34" y="215">bearer, by reference</text>
      <path class="wb-bd-line" d="M106 98v12M106 154v12"/>
      <rect class="wb-bd-box" x="368" y="54" width="172" height="40" rx="10"/><text class="wb-bd-t" x="382" y="72">GKE Gateway</text><text class="wb-bd-s" x="382" y="86">managed certificate</text>
      <rect class="wb-bd-box wb-bd-box-hot" x="368" y="106" width="172" height="62" rx="10"/><text class="wb-bd-t" x="382" y="125">Renderer · JVM</text><text class="wb-bd-s" x="382" y="140">one tool, no session</text><text class="wb-bd-s" x="382" y="155">release ${D.image.slice(7, 15)}</text>
      <rect class="wb-bd-box" x="368" y="180" width="172" height="48" rx="10"/><text class="wb-bd-t" x="382" y="199">OTel collector</text><text class="wb-bd-s" x="382" y="214">Trace · Logging · Monitoring</text>
      <path class="wb-bd-line" d="M454 94v12"/><path class="wb-bd-otel" d="M454 168v12"/>
      <path class="wb-bd-line" d="M192 190C270 190 290 74 368 74"/><path class="wb-bd-flow" d="M192 190C270 190 290 74 368 74"/>
      <path class="wb-bd-line" d="M368 146C296 146 268 212 192 212"/><path class="wb-bd-flow wb-bd-back" d="M368 146C296 146 268 212 192 212"/>
      <rect class="wb-bd-chip" x="212" y="34" width="136" height="40" rx="8"/><text class="wb-bd-ct" x="221" y="50">→ the report, ≤ 512 KB</text><text class="wb-bd-ct" x="221" y="65">its digest · the profile</text>
      <rect class="wb-bd-chip" x="212" y="226" width="136" height="40" rx="8"/><text class="wb-bd-ct" x="221" y="242">← the page · its digest</text><text class="wb-bd-ct" x="221" y="257">release · trace reference</text>
      <text class="wb-bd-z" x="6" y="298">NEVER CROSSES</text>
      <rect class="wb-bd-no" x="108" y="284" width="96" height="24" rx="12"/><text class="wb-bd-not" x="122" y="300">your session</text>
      <rect class="wb-bd-no" x="212" y="284" width="140" height="24" rx="12"/><text class="wb-bd-not" x="226" y="300">SideFX credentials</text>
      <rect class="wb-bd-no" x="360" y="284" width="122" height="24" rx="12"/><text class="wb-bd-not" x="374" y="300">artifact access</text>
    </svg>`;
  }

  S.providers = () => ({
    where: 'network', route: 'network', ...ownerNav(null),
    top: pageTitle('network', 'OV3 network'),
    body: `<div class="wb-page">${netHead('providers')}
      <div class="wb-prov-list">
        <a class="wb-prov-card wb-pc-orchid" href="#providers" aria-current="true"><span class="wb-pc-ico">${ic('cube', 'wb-i-sm')}</span><b>JVM page renderer</b><small>pilot · GKE Autopilot · us-east4</small>${tag('Admitted')}</a>
        <a class="wb-prov-card wb-pc-indigo" href="#providers"><span class="wb-pc-ico">${ic('page', 'wb-i-sm')}</span><b>Python Markdown libraries</b><small>In the runtime kernel · the reference</small>${tag('Declared', 'muted')}</a>
        <a class="wb-prov-card wb-pc-gold" href="#after-mvp"><span class="wb-pc-ico">${ic('cloud', 'wb-i-sm')}</span><b>The same image on Cloud Run</b><small>A comparison · not connected</small>${tag('Waits', 'gold')}</a>
      </div>
      <div class="wb-prov-hero"><div>
          <h2>JVM page renderer</h2>
          <p class="wb-prov-resp">Renders the admitted report according to the selected presentation contract.</p>
          <p class="wb-prov-not">It doesn’t decide which company to analyze, whether you’re entitled to the analysis, which conclusions to draw, or whether a request is fulfilled.</p>
          <div class="wb-prov-status">${tag(`${ic('plug', 'wb-i-xs')}Connection declared`)}${tag(`${ic('checklist', 'wb-i-xs')}5 of 5 scenarios pass`)}${tag(`${ic('shield', 'wb-i-xs')}Admitted by the owner`)}${tag(`${ic('release', 'wb-i-xs')}Answers as the deployed digest`)}</div>
        </div>${boundary()}</div>

      <div class="wb-section-h"><h2>The connection and the release</h2></div>
      <div class="wb-facts2">
        <dl class="wb-dl"><div class="wb-dl-h">${ic('plug', 'wb-i-sm')}Connection${tag('Declared')}</div>
          <div><dt>Connection</dt><dd><code>jvm-page-renderer</code></dd></div>
          <div><dt>Protocol</dt><dd>MCP over Streamable HTTP, one tool, no session</dd></div>
          <div><dt>Tool</dt><dd><code>render-report-page</code></dd></div>
          <div><dt>Tool schema</dt><dd><code title="${D.toolSchema}">${short(D.toolSchema)}</code></dd></div>
          <div><dt>Credential</dt><dd>A bearer, named by reference and opened inside the exchange</dd></div>
          <div><dt>Admission</dt><dd>An approved flight plan: the owner’s decision</dd></div></dl>
        <dl class="wb-dl"><div class="wb-dl-h">${ic('release', 'wb-i-sm')}Release${tag('Live', 'indigo')}</div>
          <div><dt>Image</dt><dd><code title="${D.image}">${short(D.image)}</code></dd></div>
          <div><dt>Deployed</dt><dd>By digest, with Helm chart 0.3.1</dd></div>
          <div><dt>Carries</dt><dd>Markdown parser 0.24.0 · HTML sanitizer 20240325.1 · Java 21</dd></div>
          <div><dt>Previous</dt><dd><code title="${D.prevImage}">${short(D.prevImage)}</code> · restorable</dd></div>
          <div><dt>Environment</dt><dd>pilot: one project, GKE Autopilot, us-east4</dd></div>
          <div><dt>Endpoint</dt><dd>GKE Gateway with a Google-managed certificate</dd></div></dl>
      </div>

      <div class="wb-section-h"><h2>Operating envelope</h2><span class="wb-muted">Declared with the release</span></div>
      <p class="wb-h-sub">An adjustment inside the envelope is operational control. A change to the envelope is reviewed as a provider release. A JVM takes its heap and processor count from the container’s limits, so the two are recorded together.</p>
      <div class="wb-env">
        <div class="wb-env-t"><b>1</b><span>Replica</span><small>Fixed for the MVP</small></div>
        <div class="wb-env-t"><b>1 vCPU</b><span>CPU</span><small>Request and limit</small></div>
        <div class="wb-env-t"><b>2 GiB</b><span>Memory</span><small>Container limit</small></div>
        <div class="wb-env-t"><b>60%</b><span>Heap share</span><small>1.2 GiB of the limit</small></div>
        <div class="wb-env-t"><b>G1</b><span>Garbage collector</span><small>Default settings</small></div>
        <div class="wb-env-t"><b>4</b><span>Renders per process</span><small>Refused by name past it</small></div>
        <div class="wb-env-t"><b>80 s</b><span>Deadline per render</span><small>As the operation is bounded</small></div>
        <div class="wb-env-t"><b>512 KB</b><span>Largest report</span><small>Larger is refused by name</small></div>
      </div>

      <div class="wb-section-h"><h2>Three limits, kept apart</h2></div>
      <div class="wb-limits">
        <div class="wb-limit wb-tint-0"><b>3</b><p>Reviews admitted at once</p><dl><div><dt>Set by</dt><dd>The sources’ quotas, the model lane’s rate limits, retention</dd></div><div><dt>Enforced</dt><dd>Admission of the route</dd></div><div><dt>Evidence</dt><dd>Demonstration 1’s baseline runs</dd></div></dl></div>
        <div class="wb-limit wb-tint-3"><b>4</b><p>Renders one process takes at once</p><dl><div><dt>Set by</dt><dd>Heap, CPU and report size</dd></div><div><dt>Enforced</dt><dd>The renderer, refusing by name</dd></div><div><dt>Evidence</dt><dd>The first experiment, below</dd></div></dl></div>
        <div class="wb-limit wb-tint-1"><b>1</b><p>Renderer processes</p><dl><div><dt>Set by</dt><dd>Requests against schedulable capacity</dd></div><div><dt>Enforced</dt><dd>The workload’s replica bounds</dd></div><div><dt>Evidence</dt><dd>Fixed for the MVP</dd></div></dl></div>
      </div>
      <p class="wb-limits-note">${ic('info', 'wb-i-xs')}Three numbers with three kinds of evidence. They must not become the same number by accident.</p>

      <div class="wb-section-h"><h2>The first experiment</h2><span class="wb-muted">The qualified workload, 40 reviews by digest</span></div>
      <p class="wb-h-sub">Rendered through the registry under three profiles. Correct means the acceptance checks pass; an answer arriving isn’t enough.</p>
      <div class="wb-tbl-wrap"><table class="wb-tbl"><thead><tr><th>Profile</th><th class="wb-n">Renders at once</th><th class="wb-n">Correct</th><th class="wb-n">p95</th><th class="wb-n">CPU peak</th><th class="wb-n">Heap peak</th><th class="wb-n">GC time</th><th></th></tr></thead><tbody>
        <tr><td>A</td><td class="wb-n">2</td><td class="wb-n">40 of 40</td><td class="wb-n">8.1 s</td><td class="wb-n">0.62</td><td class="wb-n">0.71 GiB</td><td class="wb-n">2%</td><td></td></tr>
        <tr class="is-pick"><td>B</td><td class="wb-n">4</td><td class="wb-n">40 of 40</td><td class="wb-n">9.4 s</td><td class="wb-n">0.91</td><td class="wb-n">1.02 GiB</td><td class="wb-n">4%</td><td>${tag('Chosen')}</td></tr>
        <tr><td>C</td><td class="wb-n">8</td><td class="wb-n">37 of 40</td><td class="wb-n">21.7 s</td><td class="wb-n">1.00</td><td class="wb-n">1.19 GiB</td><td class="wb-n">14%</td><td><span class="wb-muted">CPU throttled; 3 late</span></td></tr>
      </tbody></table></div>

      <div class="wb-section-h"><h2>Scenarios</h2><span class="wb-muted">Verified by <code>verify-provider-scenario</code></span></div>
      <div class="wb-tbl-wrap"><table class="wb-tbl"><thead><tr><th>Scenario</th><th>Expected</th><th>Verdict</th><th class="wb-n">Took</th></tr></thead><tbody>
        <tr><td>A typical reference review</td><td>The page, with every required section and source reference</td><td><span class="wb-verdict">${ic('check', 'wb-i-xs')}PASS</span></td><td class="wb-n">2.9 s</td></tr>
        <tr><td>The largest review the profile allows</td><td>The page, within the deadline</td><td><span class="wb-verdict">${ic('check', 'wb-i-xs')}PASS</span></td><td class="wb-n">9.6 s</td></tr>
        <tr><td>A report over the size limit</td><td>Refused by name: <code>INPUT_TOO_LARGE</code></td><td><span class="wb-verdict">${ic('check', 'wb-i-xs')}PASS</span></td><td class="wb-n">0.1 s</td></tr>
        <tr><td>A malformed report</td><td>A named finding: <code>MALFORMED_INPUT</code></td><td><span class="wb-verdict">${ic('check', 'wb-i-xs')}PASS</span></td><td class="wb-n">0.2 s</td></tr>
        <tr><td>An unsupported profile</td><td>A named finding: <code>PROFILE_UNSUPPORTED</code></td><td><span class="wb-verdict">${ic('check', 'wb-i-xs')}PASS</span></td><td class="wb-n">0.1 s</td></tr>
      </tbody></table></div>

      <div class="wb-section-h"><h2>Access checks</h2><span class="wb-muted">Again after every change of realization</span></div>
      <ul class="wb-checks">
        <li class="wb-check">${ic('check-circle', 'wb-i-sm')}<b>A call without the credential, and one with a wrong credential, are refused</b><span>2 of 2 refused</span></li>
        <li class="wb-check">${ic('check-circle', 'wb-i-sm')}<b>The renderer’s identity is refused every secret but its own, and the state bucket</b><span>Refused</span></li>
        <li class="wb-check">${ic('check-circle', 'wb-i-sm')}<b>Another workload can’t read the renderer’s credential</b><span>Refused</span></li>
        <li class="wb-check">${ic('check-circle', 'wb-i-sm')}<b>Google Cloud refuses a delivery workflow from another repository</b><span>Refused</span></li>
        <li class="wb-check">${ic('check-circle', 'wb-i-sm')}<b>A rotated credential: the next call works, the old one is refused, nothing else changes</b><span>Passed</span></li>
      </ul>

      <div class="wb-section-h"><h2>What the estate has seen</h2><span class="wb-muted">Each change names its kind</span></div>
      <ol class="wb-seen">
        <li><span class="wb-lin-ico wb-tint-3">${ic('release', 'wb-i-sm')}</span><div><b>Provider release</b><p>Image <code>${short(D.image, 10)}</code>, accepted by its 5 scenarios; the answering release matches the deployed digest.</p><div class="wb-ident"><span class="is-changed">Image changed</span><span>Declarations unchanged</span><span>Consumers unchanged</span></div></div><time>Pilot day 1</time></li>
        <li><span class="wb-lin-ico wb-tint-0">${ic('contract', 'wb-i-sm')}</span><div><b>Declaration change</b><p><code>render-markdown-html-page</code> revision 7: the second renderer, closed <code>PROMISE_CLOSED</code>.</p><div class="wb-ident"><span class="is-changed">Declarations changed</span><span>Image unchanged</span><span>Consumers unchanged</span></div></div><time>Pilot day 1</time></li>
      </ol>
      <p class="wb-limits-note">${ic('info', 'wb-i-xs')}Infrastructure releases are recorded by the provider repository’s delivery workflow; the estate sees them through the next verification.</p>
    </div>`,
  });

  S['service-levels'] = () => {
    const card = (q, n, of, pct, target, below, segs, legend, note) => `<article class="wb-slo${below ? ' is-below' : ''}"><div class="wb-slo-q"><h3>${q}</h3>${below ? tag('Below objective', 'gold') : tag('Meets objective')}</div>
      <div class="wb-slo-n"><b>${n}<small> of ${of}</small></b><span><em>${pct}</em> · objective ${target}, proposed</span></div>
      <div class="wb-stack" aria-hidden="true">${segs.map(([cls, w]) => `<i class="${cls}" style="width:${w}%"></i>`).join('')}</div>
      <div class="wb-stack-legend">${legend.map(([cls, label, v]) => `<span><i class="${cls}"></i>${label} <b>${v}</b></span>`).join('')}</div><p class="wb-slo-good">${note}</p></article>`;
    return {
      where: 'network', route: 'network', ...ownerNav(null),
      top: pageTitle('network', 'OV3 network'),
      body: `<div class="wb-page">${netHead('slo')}
        <div class="wb-slo-bar"><span class="wb-chip-from">${ic('contract', 'wb-i-xs')}Executive financial review</span><span class="wb-owner">${ic('calendar', 'wb-i-xs')}The last 7 days</span><span class="wb-owner">${ic('gauge', 'wb-i-xs')}Objectives r1 · proposed, not adopted</span><span class="wb-owner">${ic('clock', 'wb-i-xs')}Evaluated at 4:00 PM by <code>evaluate-review-service-levels</code></span><span class="wb-owner">${ic('lock', 'wb-i-xs')}Owner view</span></div>
        <div class="wb-slo-grid">
          ${card('Could you submit work?', 47, 47, '100%', '99%', false, [['wb-s-good', 100]], [['wb-s-good', 'Acknowledged within 2 s', 47]], 'Eligible submissions, in scope and valid. A good one is retained and its run id reads back.')}
          ${card('Did accepted work reach its promised outcome on time?', 36, 41, '87.8%', '95%', true, [['wb-s-good', 87.8], ['wb-s-late', 4.9], ['wb-s-fail', 4.9], ['wb-s-unres', 2.4]], [['wb-s-good', 'On time', 36], ['wb-s-late', 'Late', 2], ['wb-s-fail', 'Failed', 2], ['wb-s-unres', 'Unresolved', 1], ['wb-s-pend', 'Pending', 3]], 'Over requests whose 120 s deadline has passed, so stuck ones count. Late is never on time; pending ones wait outside the measure. Delivered eventually: 38 of 41.')}
          ${card('Did the workbench show each change accurately?', 186, 188, '98.9%', '99%', true, [['wb-s-good', 98.9], ['wb-s-late', 1.1]], [['wb-s-good', 'Within 5 s', 186], ['wb-s-late', 'Later', 2]], 'Committed lifecycle changes of in-scope runs while a supported consumer was connected.')}
          ${card('Could you retrieve it?', 73, 73, '100%', '99%', false, [['wb-s-good', 100]], [['wb-s-good', 'Correct within 3 s', 73]], 'Authorized retrievals of a retained request or result. Opening a review never runs anything.')}
        </div>
        <div class="wb-rules">
          <p class="wb-rule">${ic('target', 'wb-i-xs')}Counts beside every percentage. At pilot volume, the counts lead.</p>
          <p class="wb-rule">${ic('clock', 'wb-i-xs')}Late is counted as late, never as on time.</p>
          <p class="wb-rule">${ic('gap', 'wb-i-xs')}An empty window is no observations, not a perfect score.</p>
          <p class="wb-rule">${ic('eye', 'wb-i-xs')}Missing telemetry is not success.</p>
        </div>
        <div class="wb-section-h"><h2>Every bad outcome, read individually</h2><span class="wb-muted">5 in the window</span></div>
        <div class="wb-tbl-wrap"><table class="wb-tbl"><thead><tr><th>Run</th><th>Counted as</th><th>Outcome</th><th>Where the time went</th><th>When</th><th></th></tr></thead><tbody>
          <tr><td><code>b20c4e91</code></td><td>${tag('Failed', 'danger')}</td><td><code>NOT_DELIVERED</code> · renderer timeout</td><td>Inside the renderer</td><td>Today, 4:30 PM</td><td><a href="#not-delivered">Evidence</a></td></tr>
          <tr><td><code>e58a13d7</code></td><td>${tag('Unresolved', 'muted')}</td><td>Reconciling · answer lost</td><td>Inside the renderer</td><td>Today, 4:43 PM</td><td><a href="#reconciling">Evidence</a></td></tr>
          <tr><td><code>51f7a2c0</code></td><td>${tag('Late', 'gold')}</td><td><code>DELIVERED</code> at 2m 41s</td><td>Inside the renderer · oversized input</td><td>Yesterday</td><td><a href="#timing">Evidence</a></td></tr>
          <tr><td><code>0c93d4e8</code></td><td>${tag('Late', 'gold')}</td><td><code>DELIVERED</code> at 2m 06s</td><td>Before the renderer began · model lane</td><td>Yesterday</td><td><a href="#timing">Evidence</a></td></tr>
          <tr><td><code>7a40be19</code></td><td>${tag('Failed', 'danger')}</td><td><code>PARTIAL</code> · no commentary</td><td>Before the renderer began · rate-limited</td><td>2 days ago</td><td><a href="#outcomes">Evidence</a></td></tr>
        </tbody></table></div>
        <div class="wb-section-h"><h2>From records to Cloud Monitoring</h2></div>
        <div class="wb-recon">${ic('check-circle', 'wb-i-lg')}<div><b>The export matches the evaluation</b><p>A checkpointed export of good and total counts, through the window ending 4:00 PM. It restarted twice this week and exported nothing twice. Run ids and digests stay in the evidence, never in metric labels.</p></div><div class="wb-recon-n"><span>36<small>good</small></span><span>41<small>total</small></span></div></div>
        <div class="wb-indep">${ic('trend', 'wb-i-lg')}<div><b>Can it improve without changing every downstream component?</b><p><code>PLT-CHANGE-INDEPENDENCE</code>, which already governs: at least 99.9% of accepted changes through estate and identity data alone. This window, 2 of 2 changes were.</p></div>${tag('Governing', 'indigo')}</div>
      </div>`,
    };
  };

  /* ------------------------------------------------------------ the program */
  const projHead = (tab, sub) => `<div class="wb-page-head"><div class="wb-proj-hero wb-pc-indigo"><span class="wb-pc-ico">${ic('folder')}</span><div><h1>GCP integration</h1><p class="wb-sub">${sub}</p></div></div>
      <div class="wb-row"><a class="wb-btn wb-btn-ghost" href="#program">${ic('external', 'wb-i-sm')}The plan</a><a class="wb-btn wb-btn-ghost" href="#program">${ic('sliders', 'wb-i-sm')}Manage<span class="wb-badge-soon">Soon</span></a></div></div>
    <nav class="wb-ptabs" role="tablist" aria-label="GCP integration"><a class="wb-tab" role="tab" aria-selected="${tab === 'demos'}" href="#program">${ic('flask', 'wb-i-sm')}Demonstrations</a><a class="wb-tab" role="tab" aria-selected="${tab === 'after'}" href="#after-mvp">${ic('stages', 'wb-i-sm')}After the MVP</a><a class="wb-tab" role="tab" aria-selected="false" href="#change">${ic('chat', 'wb-i-sm')}Conversations <small>0</small></a></nav>`;

  S.program = () => {
    const units = (list) => `<ol class="wb-units">${list.map((u) => `<li${u[1] ? ' class="is-owner"' : ''}><span>${u[0]}</span><em>${u[1] ? 'Owner · not started' : 'Not started'}</em></li>`).join('')}</ol>`;
    const demo = (n, title, depths, list, foot) => `<article class="wb-demo"><div class="wb-demo-head"><div class="wb-demo-n"><b>Demonstration ${n}</b>${tag('Not started', 'muted')}</div><h3>${title}</h3><div class="wb-demo-depths">${depths.map((d) => tag(d, 'indigo')).join('')}</div></div>${units(list)}<div class="wb-demo-foot">${ic('receipt', 'wb-i-xs')}${foot}</div></article>`;
    return {
      where: 'project', ...ownerNav('gcp'), currentProject: 'gcp',
      top: crumb('#program', 'folders', 'Projects') + pageTitle('folder', 'GCP integration', 'wb-pc-indigo'),
      body: `<div class="wb-page">${projHead('demos', 'The plan: docs/gcp-integration, fifth revision · a proposal · nothing declared or provisioned yet')}
        <div class="wb-mvp"><div><h2>Done when</h2><p>A real user can request the report, receive an understandable outcome, return to it, reveal a genuine friction, and use an improved revision. Deploying something doesn’t finish it.</p></div>
          <ul class="wb-5q"><li>Which provider ran?<span>No answer yet</span></li><li>Which contract governed it?<span>No answer yet</span></li><li>Did the service objective hold?<span>No answer yet</span></li><li>What happened during a disturbance?<span>No answer yet</span></li><li>What changed in response to learning?<span>No answer yet</span></li></ul></div>
        <div class="wb-section-h"><h2>Demonstrations</h2><span class="wb-muted">Each closes with a dated record</span></div>
        <div class="wb-demos">
          ${demo(1, 'The user completes a real journey', ['Execution', 'Access'], [['The pilot agreement and the service profile', 1], ['Owner bootstrap, then the pilot environment', 1], ['The Java renderer, its tests and its image'], ['Enter the registry: connection, scenarios, admission'], ['The qualified workload and the first experiment'], ['The page capability’s second renderer'], ['The route and its outcome contract'], ['Recording feedback'], ['The service-level evaluation, export and alert'], ['The access checks'], ['The pilot user’s journey, then the CLI']], 'First evidence: 10 checks before building')}
          ${demo(2, 'The experience survives a controlled disturbance', ['Continuity', 'Observation', 'Load'], [['Choose the disturbances and state each outcome'], ['Run the journey into each one'], ['Explain each from what was retained'], ['Recover on the supported path'], ['Verify what the user sees']], '6 disturbances, each with its expected outcome')}
          ${demo(3, 'We improve the experience from observed use', ['Evolution'], [['Gather the four kinds of evidence'], ['Take one finding; choose the layer'], ['Record it, and what must be preserved'], ['Make the governed change'], ['Verify with Demonstration 1’s cases'], ['Return to the user and compare'], ['Keep the improvement in its durable form']], 'Closes with a verified, returned change')}
        </div>
        <div class="wb-section-h"><h2>Owner inputs</h2><span class="wb-muted">Demonstration 1’s first evidence needs only the first company</span></div>
        <ul class="wb-inputs">
          <li class="wb-input">${ic('user', 'wb-i-sm')}<div><b>The pilot user and the first company</b><small>Also the service window, retention, support window and notification</small></div>${tag('Needed', 'gold')}</li>
          <li class="wb-input">${ic('statement', 'wb-i-sm')}<div><b>Confirm the approved sources and the objectives</b><small>Or set others; the plan's owner input 2</small></div>${tag('Needed', 'gold')}</li>
          <li class="wb-input">${ic('cube', 'wb-i-sm')}<div><b>Name the provider’s repository</b><small>Its source, chart, infrastructure and workflows</small></div>${tag('Needed', 'gold')}</li>
          <li class="wb-input">${ic('cloud', 'wb-i-sm')}<div><b>Billing account, organization, project and budget</b><small>The owner bootstrap</small></div>${tag('Needed', 'gold')}</li>
          <li class="wb-input">${ic('globe', 'wb-i-sm')}<div><b>A hostname for the provider</b><small>Under a domain the owner controls</small></div>${tag('Needed', 'gold')}</li>
          <li class="wb-input is-default">${ic('target', 'wb-i-sm')}<div><b>The region</b><small>us-east4 unless the owner names another</small></div>${tag('Default', 'muted')}</li>
        </ul>
        <div class="wb-section-h"><h2>Start the first evidence</h2></div>
        <div class="wb-proj-composer">${composer({ text: 'Run the executive financial review as it stands, with the declared in-kernel renderer, for the pilot’s first company. Record the outcomes, the durations and where the time went, and keep the Markdown and page digests as the reference.', disabled: true })}
          <p class="wb-blocked-note wb-blocked-left">${ic('info', 'wb-i-xs')}Needs the pilot’s first company (owner input 1) before it can be sent.</p></div>
      </div>`,
    };
  };

  /* a governed change: approve exactly this revision, then its closure */
  const D3_OBJ = 'Demonstration 3, unit 4. Pilot feedback says people can’t tell what the review is doing while it runs. Revise the review route’s declared progress messages so each step says what it’s doing in plain words. Keep the outcome contract, the required content and the meaning of DELIVERED.';
  const diffRows = [
    ['Gather and prepare', 'generate-executive-financial-report running', 'Fetching the statements and writing your review'],
    ['Render the page', 'render-markdown-html-page running', 'Turning the review into a page'],
    ['Check the delivery', 'Verifying delivery', 'Checking that the page opens for you, complete'],
    ['Return', 'Completing', 'Your review is ready'],
  ];
  const changeTurn = (approved) => turn(approved ? 'completed' : 'ready', userMsg(D3_OBJ, '10:02 AM') + netMsg('10:09 AM', `<section class="wb-run wb-run-done"><div class="wb-run-head"><span class="wb-run-ico">${ic('network', 'wb-i-sm')}</span><div class="wb-run-ttl"><b>Run completed</b><span class="wb-run-id">c3f8a1d2-0b6e-4e95-a7c4-81d0e3b5f926</span></div>${pill('done', 'Completed', 'check')}<span class="wb-run-elapsed">6m 41s</span></div>
      <div class="wb-badges"><span class="wb-badge"><small>Fulfillment</small><code>fulfilled</code></span><span class="wb-badge"><small>Disposition</small><code>candidate-ready</code></span><span class="wb-badge"><small>Pursuit</small><code>pursued</code></span></div></section>
    <div class="wb-answer"><div class="wb-prose"><p>I prepared a candidate revision of the review route that changes only its four progress messages, and the flight-plan review passed. It needs your approval of this exact revision.</p></div></div>
    ${approved
      ? `<div class="wb-note wb-note-quiet wb-gap-top">${ic('check-circle', 'wb-i-sm')}<div class="wb-note-body"><p>You approved flight plan <code>${short(D.plan)}</code> at 10:14 AM. Nothing else was approved.</p></div></div>`
      : `<section class="wb-approve wb-gap-top" aria-label="Approve exactly this revision">
      <div class="wb-approve-head"><span class="wb-ah-ico">${ic('contract', 'wb-i-sm')}</span><div class="wb-ah-txt"><b>Approve exactly this revision</b><span>A governed change: nothing is written until you approve this digest</span></div>${pill('ready', 'Needs approval', 'clock')}</div>
      <div class="wb-plan-grid">
        <div class="wb-plan-block wb-span2"><p class="wb-plan-h">Flight plan</p><div class="wb-svc-mark"><b>prepare-executive-financial-review</b>${tag('r1 → r2', 'indigo')}</div>
          <div class="wb-lin-chips">${dig('Plan', D.plan)}${dig('Candidate', D.routeNext)}${rc('checklist', 'review-flight-plan', '4 of 4 checks passed')}</div></div>
        <div class="wb-plan-block wb-span2"><p class="wb-plan-h">What changes</p><div class="wb-diff"><div class="wb-diff-row wb-diff-h"><span>Step</span><span>Revision 1</span><span>Revision 2</span></div>${diffRows.map((r) => `<div class="wb-diff-row"><b>${r[0]}</b><span class="wb-diff-old">${r[1]}</span><span class="wb-diff-new">${r[2]}</span></div>`).join('')}</div></div>
        <div class="wb-plan-block wb-span2"><p class="wb-plan-h">What stays the same</p><ul class="wb-same">${['Outcome contract executive-financial-review.v1', 'Inputs', 'Steps and their order', 'Required content', 'The meaning of DELIVERED', 'Who may run it'].map((x) => `<li>${ic('lock', 'wb-i-xs')}${x}</li>`).join('')}</ul></div>
        <div class="wb-plan-block"><p class="wb-plan-h">Who it reaches</p><p class="wb-plan-row">${ic('check-circle', 'wb-i-sm')}<span>The workbench and the CLI, with no rebuild</span></p><p class="wb-plan-row wb-muted">Both read the declaration</p></div>
        <div class="wb-plan-block"><p class="wb-plan-h">Work in flight</p><p class="wb-plan-row">${ic('lock', 'wb-i-sm')}<span>Keeps revision 1</span></p><p class="wb-plan-row wb-muted">Admitted before it lands</p></div>
      </div>
      <div class="wb-approve-actions"><a class="wb-btn wb-btn-accent" href="#closed">${ic('check', 'wb-i-sm')}Approve this revision</a><a class="wb-btn wb-btn-ghost" href="#change">${ic('pencil', 'wb-i-sm')}Ask for changes</a><a class="wb-btn wb-btn-quiet" href="#program">Not now</a><span class="wb-approve-note">${ic('shield', 'wb-i-xs')}One run: approve-flight-plan, for this digest only</span></div>
    </section>`}`));

  const changeScreen = (approved) => () => ({
    where: 'conversation', ...ownerNav(approved ? 'd3' : 'd3-ready', 'later'), scrollEnd: approved,
    top: crumb('#program', 'folder', 'GCP integration', 'wb-pc-indigo') + convTitle('D3 · Clearer progress messages'),
    body: `<div class="wb-thread"><p class="wb-sample">${ic('flask', 'wb-i-xs')}Later, during Demonstration 3 · sample</p>${changeTurn(approved)}${approved ? turn('completed', netMsg('10:15 AM', `<section class="wb-run wb-run-done" aria-label="The change landed">
      <div class="wb-run-head"><span class="wb-run-ico">${ic('contract', 'wb-i-sm')}</span><div class="wb-run-ttl"><b>The change landed</b><span class="wb-run-id">prepare-executive-financial-review · revision 2</span></div>${pill('done', 'Closed', 'check')}<span class="wb-run-elapsed">48s</span></div>
      <ol class="wb-chain">
        <li><span class="wb-chain-node">${ic('check', 'wb-i-sm')}</span><b>Approved</b><span>by you, plan <code>${D.plan.slice(7, 15)}</code></span></li>
        <li><span class="wb-chain-node">${ic('check', 'wb-i-sm')}</span><b>Written</b><span><code>fly-flight-plan</code> wrote r2</span></li>
        <li><span class="wb-chain-node">${ic('check', 'wb-i-sm')}</span><b>Read back</b><span>the digest matches the candidate</span></li>
        <li><span class="wb-chain-node">${ic('check', 'wb-i-sm')}</span><b>Closed</b><span><code>PROMISE_CLOSED</code></span></li>
        <li><span class="wb-chain-node">${ic('check', 'wb-i-sm')}</span><b>First call</b><span>a review on r2, delivered</span></li>
      </ol>
      <div class="wb-run-sec"><span class="wb-eyebrow">Unchanged, as the plan requires</span></div>
      <div class="wb-builds">
        <div class="wb-build"><span>Workbench build</span><code>f6c169e</code><em>${ic('check', 'wb-i-xs')}Unchanged</em></div>
        <div class="wb-build"><span>API host build</span><code>a41c9e2</code><em>${ic('check', 'wb-i-xs')}Unchanged</em></div>
        <div class="wb-build"><span>Runtime kernel</span><code>39881693</code><em>${ic('check', 'wb-i-xs')}Unchanged</em></div>
        <div class="wb-build"><span>Renderer image</span><code>${short(D.image, 8)}</code><em>${ic('check', 'wb-i-xs')}Unchanged</em></div>
      </div>
    </section>
    <div class="wb-answer"><div class="wb-prose"><p>Revision 2 is live. Reviews admitted from now on show the new progress messages in the workbench and the CLI; reviews delivered earlier keep revision 1.</p></div></div>
    <div class="wb-receipts">${dig('Plan', D.plan)}${dig('Revision 2', D.routeNext)}<span class="wb-rc">${ic('clock', 'wb-i-xs')}Closed 10:15 AM</span></div>
    <div class="wb-note wb-note-info wb-gap-top">${ic('arrow-right', 'wb-i-sm')}<div class="wb-note-body"><p><b>Next: return it to the pilot user and compare equivalent reviews</b> (unit 6). Comprehension, completion, retrieval and feedback, not only latency.</p></div></div>`)) : ''}</div>`,
    dock: composer({ placeholder: 'State a follow-up objective…' }) + dockNote,
  });
  S.change = changeScreen(false);
  S.closed = changeScreen(true);

  S['after-mvp'] = () => {
    const stage = (n, now, title, text, when) => `<li class="wb-stage${now ? ' is-now' : ''}"><div class="wb-stage-n"><b>Stage ${n}</b>${now ? tag('Now', 'indigo') : tag('Waits', 'muted')}</div><h3>${title}</h3><p>${text}</p><p class="wb-when"><b>Starts when</b>${when}</p></li>`;
    const vert = (n, title, q, cands, inMvp, when) => `<article class="wb-vert${inMvp.length ? ' is-mvp' : ''}"><div class="wb-vert-h"><b>${n}</b><h3>${title}</h3>${inMvp.length ? tag('In the MVP') : tag('Candidate', 'muted')}</div><q>${q}</q><div class="wb-vert-c">${cands.map((c) => `<span${inMvp.includes(c) ? ' class="is-in"' : ''}>${c}</span>`).join('')}</div><p class="wb-vert-w"><b>Triggers</b> ${when}</p></article>`;
    return {
      where: 'project', ...ownerNav('gcp'), currentProject: 'gcp',
      top: crumb('#program', 'folders', 'Projects') + pageTitle('folder', 'GCP integration', 'wb-pc-indigo'),
      body: `<div class="wb-page">${projHead('after', 'Candidate realizations, not a plan to deploy every service · each waits for its trigger')}
        <div class="wb-section-h"><h2>The progression</h2><span class="wb-muted">One worker, then many, then their data, then processing over it</span></div>
        <ol class="wb-stages">
          ${stage(1, true, 'One worker', 'One renderer: its process, access, recovery, evidence, limits and evolution. Then a revision promoted by digest, and the same image on Cloud Run.', 'Now: the walkthrough is the MVP. The Cloud Run comparison starts when Demonstration 2 closes.')}
          ${stage(2, false, 'Many workers', 'Workload scaling and infrastructure scaling as two decisions; dispatch at a controlled rate; events with independent consumers.', 'The burst shows rendering is the constraint, or a second workload shape appears.')}
          ${stage(3, false, 'The data they share', 'Preserving an artifact, accelerating a read, and the access and consistency a dataset needs.', 'A result too large or long-lived for retention, a measured read that matters to a named user, or a named dataset.')}
          ${stage(4, false, 'Distributed processing', 'Moving changes, transforming records and answering analytical questions, kept as separate responsibilities.', 'The request grows from one company to a cohort or a history.')}
        </ol>
        <div class="wb-tracks">
          <div class="wb-track"><span class="wb-f-ico">${ic('globe', 'wb-i-sm')}</span><div><b>A managed API for several enterprise consumers</b>Apigee or API Gateway: the API host’s decision, on a concrete requirement the current boundary doesn’t meet.</div></div>
          <div class="wb-track"><span class="wb-f-ico">${ic('sparkle', 'wb-i-sm')}</span><div><b>A bounded cognitive or retrieval operation</b>A second model for the commentary, extraction from a supplied statement, or retrieval over a corpus.</div></div>
        </div>
        <div class="wb-section-h"><h2>Eight provider verticals</h2><span class="wb-muted">Which physical responsibility, how, and what we gain or inherit</span></div>
        <div class="wb-verts">
          ${vert(1, 'Execution', 'What kind of work are we running?', ['GKE', 'Cloud Run', 'Batch'], ['GKE'], 'Cloud Run: Demonstration 2 closes. Batch: a request covers a whole collection or a history.')}
          ${vert(2, 'API, networking and identity', 'Who can reach this operation, and what does that access confer?', ['Apigee', 'API Gateway', 'Private Service Connect', 'Workload Identity Federation'], ['Workload Identity Federation'], 'A managed API: a concrete requirement the current boundary doesn’t meet, and the API host takes it. Private connectivity: a provider gains a data dependency.')}
          ${vert(3, 'Asynchronous delivery', 'Are we distributing an event, or scheduling an explicit operation?', ['Pub/Sub', 'Cloud Tasks'], [], 'Cloud Tasks: a constrained provider the declared recovery can’t protect. Pub/Sub: one event with more than one authorized consumer.')}
          ${vert(4, 'Artifact storage and caching', 'Are we preserving a result, or accelerating access to it?', ['Cloud Storage', 'Memorystore'], [], 'Storage: continuity or size beyond existing retention. A cache: a measured read that matters to a named user.')}
          ${vert(5, 'Operational databases', 'What data access and transaction behavior does the workload need?', ['Cloud SQL', 'AlloyDB', 'Spanner', 'Bigtable'], [], 'A named application dataset whose access and consistency needs are written down. The estate itself doesn’t move.')}
          ${vert(6, 'Data engineering and analytics', 'Are we moving changes, transforming records, or answering questions?', ['Datastream', 'Dataflow', 'BigQuery', 'Spark'], [], 'The request grows from one company to a cohort or a history.')}
          ${vert(7, 'AI and retrieval', 'Which bounded cognitive or retrieval operation do we need?', ['Model inference', 'Embeddings and vector search', 'Document AI'], [], 'A finding about the commentary, a statement supplied as a document, or a journey that needs a corpus.')}
          ${vert(8, 'Operations and delivery', 'How do we operate and improve these without losing attribution?', ['Cloud Observability', 'Cloud Monitoring', 'Artifact Registry', 'Cloud Build', 'Cloud Deploy'], ['Cloud Observability', 'Cloud Monitoring', 'Artifact Registry'], 'Cloud Build or Cloud Deploy: a responsibility the delivery workflow lacks, named first.')}
        </div>
        <div class="wb-section-h"><h2>What stays fixed</h2></div>
        <ol class="wb-fixed">
          <li><b>Google Cloud stays beneath a declared provider boundary.</b> It owns no meaning.</li>
          <li><b>The request stays in SideFX:</b> its identity, its outcome and its evidence.</li>
          <li><b>A provider’s success isn’t the service’s.</b> Fulfillment is still verified.</li>
          <li><b>Reach confers no authority.</b> A path, an identity, an event or a cache hit grants nothing.</li>
          <li><b>Reuse comes first,</b> then composition, then anything new.</li>
          <li><b>A vertical waits for its trigger,</b> and starts with its first experiment.</li>
        </ol>
      </div>`,
    };
  };

  /* ============================================================== router */
  const ORDER = [
    ['The journey', [['service', 'Start from a declared service'], ['scope', 'The scope, before approval'], ['underway', 'Underway'], ['reconnecting', 'Connection lost'], ['delivered', 'Delivered'], ['review', 'The review'], ['basis', 'Its basis'], ['timing', 'Why it took that long'], ['not-delivered', 'Not delivered'], ['reconciling', 'Reconciling'], ['outcomes', 'Every outcome, named'], ['feedback', 'Feedback'], ['return', 'On return']]],
    ['The machinery', [['providers', 'Providers'], ['service-levels', 'Service levels']]],
    ['The program', [['program', 'GCP integration'], ['change', 'Approve exactly this revision'], ['closed', 'The change landed'], ['after-mvp', 'After the MVP']]],
  ];
  let tick = null;
  function parse() {
    const parts = decodeURIComponent(location.hash.replace(/^#/, '')).split('+');
    return { name: S[parts[0]] ? parts[0] : 'service', still: parts.includes('still'), embed: parts.includes('embed') };
  }
  function protoPanel(name) {
    return `<details class="gx-proto"><summary>${ic('flask', 'wb-i-xs')}Screens</summary><div class="gx-proto-list">${ORDER.map(([g, list]) => `<p>${g}</p>${list.map(([k, t]) => `<a href="#${k}"${k === name ? ' aria-current="true"' : ''}><span>${ORDER.flatMap((o) => o[1]).findIndex((x) => x[0] === k) + 1}</span>${t}</a>`).join('')}`).join('')}</div></details>`;
  }
  function render() {
    const { name, still, embed } = parse();
    const s = S[name]();
    document.body.classList.toggle('gx-still', still);
    const main = document.getElementById('main');
    main.innerHTML = shell(s) + (embed ? '' : protoPanel(name));
    document.title = `${name.replace(/-/g, ' ')} · GCP integration prototype`;
    SPLITTER.then((m) => m && m.resizable(document.getElementById('wb-app'), PANELS, { key: 'gcp-integration.panels', words: PANEL_WORDS }));
    const view = document.getElementById('wb-view');
    if (s.scrollEnd) requestAnimationFrame(() => { view.scrollTop = view.scrollHeight; });
    else view.scrollTop = 0;
    clearInterval(tick);
    if (!still) {
      tick = setInterval(() => {
        document.querySelectorAll('[data-gx-tick]').forEach((el) => {
          const v = Number(el.dataset.gxTick) + 1;
          el.dataset.gxTick = String(v);
          el.textContent = `${Math.floor(v / 60)}m ${String(v % 60).padStart(2, '0')}s`;
        });
      }, 1000);
    }
  }

  /* ========================================================= interactions */
  document.body.insertAdjacentHTML('afterbegin', ART.sprite);
  window.addEventListener('hashchange', render);
  document.addEventListener('click', (e) => {
    const t = /** @type {HTMLElement} */ (e.target);
    const copy = t.closest('[data-copy]');
    if (copy) {
      e.preventDefault();
      const done = () => { copy.classList.add('is-copied'); setTimeout(() => copy.classList.remove('is-copied'), 1400); };
      try { navigator.clipboard.writeText(copy.dataset.copy).then(done, done); } catch (_) { done(); }
      return;
    }
    const fb = t.closest('[data-gx-fb]');
    if (fb) { fb.parentElement.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === fb))); return; }
    if (t.closest('[data-gx-side]')) { document.getElementById('wb-app').classList.toggle('wb-side-closed'); return; }
    if (t.closest('[data-gx-drawer]')) { document.getElementById('wb-app').classList.add('wb-drawer-open'); return; }
    if (t.closest('[data-gx-drawer-close]')) { document.getElementById('wb-app').classList.remove('wb-drawer-open'); return; }
    const a = t.closest('a[href="#"]');
    if (a) e.preventDefault();
  });
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    const { name } = parse();
    location.hash = name === 'service' ? 'scope' : name === 'feedback' ? 'return' : name;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.querySelector('.wb-reader')) location.hash = 'delivered';
    if (e.key === 'Escape') document.getElementById('wb-app')?.classList.remove('wb-drawer-open');
  });
  render();
})();
