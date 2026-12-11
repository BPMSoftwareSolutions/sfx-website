/*
 * SideFX Workbench: design prototype behavior.
 * Sample data and simulation only: no network calls and no storage; a reload starts fresh.
 * Hash routes: #/ (new objective), #/c/:id (conversation), #/p/:id (project), #/projects, #/capabilities,
 * #/network. Query parameters on the hash set review states, e.g. #/c/survey-memory?menu=move&still=1
 * (see applyParamsBefore and applyParamsAfter).
 */
(() => {
  'use strict';

  window.addEventListener('error', (e) => { document.documentElement.dataset.err = String(e.message || e); });

  /* ================================================================ utilities */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const icon = (name, cls = '') => `<svg class="i${cls ? ' ' + cls : ''}" aria-hidden="true" focusable="false"><use href="#i-${name}"></use></svg>`;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const IS_MAC = /Mac|iPhone|iPad|iPod/.test(navigator.platform || '');
  const MOD = IS_MAC ? '⌘' : 'Ctrl';
  const SHIFT = IS_MAC ? '⇧' : 'Shift';
  const keys = (...k) => k.map((x) => `<kbd>${esc(x)}</kbd>`).join('');
  const nf = new Intl.NumberFormat('en-US');
  const mqMobile = window.matchMedia('(max-width: 767px)');
  const isMobile = () => mqMobile.matches;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* Every panel the prototype draws can be resized, hidden and brought back by the one splitter the designs share
     (designs/circuit-maintenance/js/splitter.js; the panels as data under its contracts/panels.draft.schema.json). */
  const PANELS = {
    key: 'agentic-workbench:panels',
    words: { handle: 'Drag to resize the {panel}; double click or Enter hides it', collapsed: 'Hidden' },
    list: [{ id: 'sidebar', selector: '#sidebar', edge: 'right', variable: '--side-w', min: 200, max: 480, size: 276 }],
  };
  const SPLITTER = import(new URL('../circuit-maintenance/js/splitter.js', document.currentScript.src).href);
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function hex(seed, n) {
    let out = ''; let x = (seed >>> 0) || 1;
    while (out.length < n) { x = Math.imul(x ^ (x >>> 15), 2246822507) >>> 0; x = Math.imul(x ^ (x >>> 13), 3266489909) >>> 0; out += x.toString(16).padStart(8, '0'); }
    return out.slice(0, n);
  }
  function shorten(s, n) {
    s = String(s).replace(/\s+/g, ' ').trim();
    if (s.length <= n) return s;
    const cut = s.slice(0, n);
    return cut.slice(0, Math.max(cut.lastIndexOf(' '), n - 12)).replace(/[,;:.\s]+$/, '') + '…';
  }
  function fmtDur(sec) { sec = Math.max(0, Math.round(sec)); const m = Math.floor(sec / 60), s = sec % 60; return m ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`; }
  function nowTime() { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; }

  /* ===================================================================== data */
  const AGENTS = {
    explore: { key: 'explore', id: 'explore-agent', name: 'Code Explorer', glyph: 'compass', color: '#8b93f0', authority: 'Read-only', latency: 145, spark: [158, 151, 162, 147, 150, 141, 145], last: '2 min ago', desc: 'Fast, read-only search across a codebase: definitions, references and structure.', ideal: ['Finding definitions', 'Locating references', 'Architecture overview'] },
    review: { key: 'review', id: 'code-reviewer-agent', name: 'Code Reviewer', glyph: 'eye', color: '#4ec9a0', authority: 'Read-write', latency: 187, spark: [201, 194, 188, 196, 183, 190, 187], last: '2 min ago', desc: 'Reviews changes for correctness, security and performance, and checks runs against their gates.', ideal: ['Diff analysis', 'Security audit', 'Gate checks'] },
    general: { key: 'general', id: 'general-purpose-agent', name: 'General Purpose', glyph: 'cube', color: '#e2b53e', authority: 'Read-write-execute', latency: 201, spark: [214, 220, 205, 199, 210, 204, 201], last: '24 min ago', desc: 'A multi-tool agent for research and multi-step work, including handoffs to the conveyor.', ideal: ['Multi-step workflows', 'Research', 'Handoffs'] },
    plan: { key: 'plan', id: 'plan-agent', name: 'Planning & Architecture', glyph: 'layers', color: '#d08bf0', authority: 'Read-only', latency: 163, spark: [171, 168, 160, 166, 159, 165, 163], last: '2 min ago', desc: 'Designs workplans and merges what the other agents find into one set of findings.', ideal: ['Workplans', 'Refactoring strategy', 'Cross-agent synthesis'] },
  };
  const AGENT_LIST = Object.values(AGENTS);

  const PROJECTS = [
    { id: 'ov3', name: 'OV3 Foundry Integration', color: 'indigo' },
    { id: 'observatory', name: 'Environmental Intelligence Observatory', color: 'green' },
    { id: 'flights', name: 'Reporting Flights', color: 'gold' },
    { id: 'website', name: 'SideFX Website', color: 'orchid' },
  ];

  const MODES = {
    auto: { label: 'Auto', long: 'Auto', icon: 'sparkle', desc: 'OV3 picks the work mode from your objective' },
    survey: { label: 'Survey', long: 'Survey & synthesize', icon: 'compass', desc: 'Read-only: explore, review and merge findings' },
    plan: { label: 'Plan', long: 'Plan', icon: 'layers', desc: 'A staged workplan and an intent packet for handoff' },
    review: { label: 'Review', long: 'Review', icon: 'shield', desc: 'Check a change or a run against its gates' },
  };
  const DEPTHS = {
    quick: { label: 'Quick', desc: 'One agent, the fastest answer' },
    standard: { label: 'Standard', desc: 'Matched agents and a synthesis pass' },
    deep: { label: 'Comprehensive', desc: 'Every relevant agent; 90% consensus required' },
  };
  const GROUP_LABEL = { today: 'Today', yesterday: 'Yesterday', week: 'Previous 7 days' };
  const STATE_LABEL = { running: 'Running', planning: 'Planning', awaiting: 'Needs approval' };
  const NEW_TITLE = 'New objective';

  /* The eight steps every run shows; w is its share of the simulated run, in ticks. */
  const STEP_DEFS = [
    { key: 'scope', label: 'Scope approved', w: 4 },
    { key: 'catalog', label: 'Agents selected', w: 6 },
    { key: 'workplan', label: 'Workplan staged', w: 6 },
    { key: 'context', label: 'Context packet', w: 7 },
    { key: 'runs', label: 'Agent runs', w: 40 },
    { key: 'findings', label: 'Findings merged', w: 9 },
    { key: 'gates', label: 'Quality gates', w: 6 },
    { key: 'receipts', label: 'Receipts indexed', w: 4 },
  ];
  const RUNS_STEP = 4;
  const TOTAL_W = STEP_DEFS.reduce((s, d) => s + d.w, 0);
  const TICK = 140;

  const SURVEY_RECEIPTS = [
    { name: 'run-control', digest: 'sha256:4be1c09d…a07c', at: '10:38:20' },
    { name: 'provider-catalog', digest: 'sha256:9f2c71e4…e41a', at: '10:38:25' },
    { name: 'agent-workplan', digest: 'sha256:c31d5a8b…77b0', at: '10:38:35' },
    { name: 'task-explore-queryable-memory', digest: 'sha256:2a7e90f1…5d3c', at: '10:39:43' },
    { name: 'task-explore-stagecraft-integration', digest: 'sha256:e05b6c2d…91fa', at: '10:39:51' },
    { name: 'task-analyze-diff', digest: 'sha256:71c4d8e3…0b62', at: '10:40:36' },
    { name: 'task-review-integration', digest: 'sha256:b8f31a07…c4e9', at: '10:41:16' },
    { name: 'task-synthesize-findings', digest: 'sha256:5d9e2b6a…38f1', at: '10:41:58' },
    { name: 'multi-agent-findings', digest: 'sha256:0c6a4f19…d27e', at: '10:42:02' },
  ];

  const TEMPLATES = {
    survey: {
      title: 'Survey the queryable-memory change',
      objective: 'What changed in codebase-queryable-memory.effect.ts in commit 8d467a9b, and how does it integrate with the stagecraft conveyor?',
      mode: 'survey', access: 'Read-only', repo: 'cognitive-codebase @ 8d467a9b',
      scope: ['runtime/node/src/effects/**', 'runtime/node/src/types/**', 'stagecraft/**'],
      stages: [
        { name: 'Codebase exploration', agent: 'explore', tasks: 2 },
        { name: 'Code analysis and review', agent: 'review', tasks: 2 },
        { name: 'Multi-agent synthesis', agent: 'plan', tasks: 1 },
      ],
      estimate: { time: '~4 min', cost: '~$0.35', agents: 3, tasks: 5 },
      runId: 'run-20261111-query-memory',
      steps: {
        scope: ['Read-only · 3 paths · 1 repository', '0:05'],
        catalog: ['4 agents reachable · 3 selected', '0:05'],
        workplan: ['3 stages · 5 tasks', '0:10'],
        context: ['45 files · grounding documents', '0:08'],
        runs: ['5 tasks · no authority violations', '2:45'],
        findings: ['5 findings · 98.5% consensus · no conflicts', '0:20'],
        gates: ['4 of 4 passed', '0:05'],
        receipts: ['9 receipts indexed', '0:04'],
      },
      lanes: [
        { agent: 'explore', tasks: ['Explore the queryable-memory effect', 'Explore the stagecraft integration'] },
        { agent: 'review', tasks: ['Analyze the diff at 8d467a9b', 'Review the integration'] },
        { agent: 'plan', tasks: ['Synthesize findings'] },
      ],
      metrics: { agents: 3, tasks: 5, tokens: 82230, cost: 0.34, seconds: 222 },
      summary: [
        'Commit 8d467a9b adds the queryable-memory effect: 412 lines that index the codebase, answer queries against the index, open files from results and keep the cache consistent.',
        'It reaches the stagecraft conveyor through the dispatch effect, and every authority boundary held across all five tasks.',
      ],
      findingsTitle: 'Findings', findingsIcon: 'target', sourcesLabel: 'Found by',
      findings: [
        { id: 'F-001', title: 'The queryable-memory effect works as committed', text: 'Index, query, open-from-result and cache consistency all trace to 8d467a9b, and the methods are documented.', prio: 'high', consensus: 100, sources: ['explore', 'review'] },
        { id: 'F-002', title: 'The conveyor pipeline runs end to end', text: 'Intent generation, agent dispatch, task execution and receipt collection each verified.', prio: 'high', consensus: 100, sources: ['review', 'plan'] },
        { id: 'F-003', title: 'Authority boundaries held', text: 'No violations across read paths, the tool allowlist, timeouts and the context window.', prio: 'high', consensus: 100, sources: ['review'] },
        { id: 'F-004', title: 'The effects are tightly coupled', text: 'queryable-memory → conveyor dispatch → intent handler needs version-locked effect contracts.', prio: 'medium', consensus: 95, sources: ['explore', 'plan'] },
        { id: 'F-005', title: 'The run was cheap', text: '$0.069 per task across 82,230 tokens: a baseline for later runs.', prio: 'medium', consensus: 100, sources: ['plan'] },
      ],
      actions: [
        { text: 'Write the queryable-memory API specification, with query examples', owner: 'general', effort: '2 h', prio: 'P1' },
        { text: 'Add integration tests for the conveyor pipeline', owner: 'review', effort: '3 h', prio: 'P1' },
        { text: 'Document how effect contracts are versioned', owner: 'general', effort: '1 h', prio: 'P2' },
        { text: 'Publish the evidence package to the governance registry', owner: 'general', effort: '1 h', prio: 'P2' },
      ],
      handoff: { title: 'Intent packet ready', text: '4 actions with their evidence, for the stagecraft conveyor' },
      receipts: SURVEY_RECEIPTS,
    },
    gates: {
      title: 'Review gates on the last deploy',
      objective: 'Review the quality gates on the last deploy and tell me which receipts are missing.',
      mode: 'review', access: 'Read-only', repo: 'sfx-website @ main',
      scope: ['.github/workflows/**', 'evidence/runs/**'],
      stages: [
        { name: 'Collect the deploy receipts', agent: 'explore', tasks: 1 },
        { name: 'Check each gate', agent: 'review', tasks: 2 },
        { name: 'Summarize the gaps', agent: 'plan', tasks: 1 },
      ],
      estimate: { time: '~2 min', cost: '~$0.21', agents: 3, tasks: 4 },
      runId: 'run-20261111-deploy-gates',
      steps: {
        scope: ['Read-only · 2 paths', '0:03'],
        catalog: ['4 agents reachable · 3 selected', '0:04'],
        workplan: ['3 stages · 4 tasks', '0:06'],
        context: ['18 receipts · 2 workflows', '0:07'],
        runs: ['4 tasks · no authority violations', '1:22'],
        findings: ['5 gate results', '0:12'],
        gates: ['3 of 3 passed', '0:04'],
        receipts: ['8 receipts indexed', '0:03'],
      },
      lanes: [
        { agent: 'explore', tasks: ['Collect the deploy receipts'] },
        { agent: 'review', tasks: ['Check authority and integrity', 'Check completeness'] },
        { agent: 'plan', tasks: ['Summarize the gaps'] },
      ],
      metrics: { agents: 3, tasks: 4, tokens: 38410, cost: 0.19, seconds: 121 },
      summary: ['Three of the five gates passed with receipts. Two receipts are missing, so the deploy can’t be promoted yet.'],
      findingsTitle: 'Gate results', findingsIcon: 'shield', sourcesLabel: 'Checked by',
      findings: [
        { id: 'G-1', title: 'Authority compliance', text: 'No violations across the deploy’s six tasks.', prio: 'pass', label: 'Passed', sources: ['review'] },
        { id: 'G-2', title: 'Evidence integrity', text: 'Every hash verified; nothing changed after it was recorded.', prio: 'pass', label: 'Passed', sources: ['review'] },
        { id: 'G-3', title: 'Synthesis coherence', text: 'A score of 0.98 across the merged findings.', prio: 'pass', label: 'Passed', sources: ['plan'] },
        { id: 'G-4', title: 'Deliverable completeness', text: 'The handoff receipt is missing from the run’s receipt index.', prio: 'gap', label: 'Missing', sources: ['explore', 'review'] },
        { id: 'G-5', title: 'Review sign-off', text: 'No review receipt is recorded for this deploy.', prio: 'gap', label: 'Missing', sources: ['review'] },
      ],
      actions: [
        { text: 'Regenerate the handoff receipt from the intent packet', owner: 'general', effort: '10 min', prio: 'P1' },
        { text: 'Request the review sign-off from the deploy owner', owner: 'review', effort: '', prio: 'P1' },
      ],
      handoff: null,
      receiptCount: 8,
    },
    flight: {
      title: 'First reporting-flight proof',
      objective: 'Design the first reporting-flight proof: bind a service objective, workload scope and observation points, then show one controlled interruption and one governed improvement.',
      mode: 'plan', access: 'Read-only', repo: null,
      scope: ['Reporting Flights project', 'docs/flight-plans/**'],
      stages: [
        { name: 'Bind the objective, scope and observation points', agent: 'plan', tasks: 1 },
        { name: 'Gather the observation points', agent: 'explore', tasks: 1 },
        { name: 'Stage the proof', agent: 'plan', tasks: 1 },
      ],
      estimate: { time: '~2 min', cost: '~$0.12', agents: 2, tasks: 3 },
      runId: 'run-20261110-flight-proof',
      steps: {
        scope: ['Read-only · 1 project · 1 path', '0:03'],
        catalog: ['4 agents reachable · 2 selected', '0:04'],
        workplan: ['4 stages · 3 tasks', '0:07'],
        context: ['6 documents · 1 flight profile', '0:05'],
        runs: ['3 tasks · no authority violations', '1:16'],
        findings: ['4 stages planned', '0:09'],
        gates: ['2 of 2 passed', '0:03'],
        receipts: ['6 receipts indexed', '0:02'],
      },
      lanes: [
        { agent: 'plan', tasks: ['Bind the service objective', 'Stage the proof'] },
        { agent: 'explore', tasks: ['Gather the observation points'] },
      ],
      metrics: { agents: 2, tasks: 3, tokens: 28940, cost: 0.12, seconds: 108 },
      summary: ['The first proof can stay deliberately small: four stages, each leaving evidence the next one can be checked against.'],
      callout: 'Every reporting journey carries its applicable service expectations, produces evidence against them, and contributes to a measured understanding of how the experience should evolve.',
      findingsTitle: 'Workplan', findingsIcon: 'route', sourcesLabel: 'Planned by',
      findings: [
        { id: 'S1', title: 'One reporting-flight profile', text: 'Binds an applicable service objective, the workload scope and the required observation points.', prio: 'stage', label: 'Stage 1', sources: ['plan'] },
        { id: 'S2', title: 'A bounded baseline of recordings', text: 'Establishes actual behavior through the full supported path.', prio: 'stage', label: 'Stage 2', sources: ['explore'] },
        { id: 'S3', title: 'One controlled delay or interruption', text: 'Demonstrates truthful status, deadline accounting and the permitted response.', prio: 'stage', label: 'Stage 3', sources: ['plan'] },
        { id: 'S4', title: 'One governed improvement', text: 'Shows that the evidence led to the right change.', prio: 'stage', label: 'Stage 4', sources: ['plan'] },
      ],
      actions: [
        { text: 'Retain the per-flight findings and the aggregate service evaluation', owner: 'plan', effort: '', prio: 'P1' },
        { text: 'Hand the staged proof to the stagecraft conveyor', owner: 'general', effort: '', prio: 'P1' },
      ],
      handoff: { title: 'Intent packet ready', text: '4 stages and their evidence requirements, for the stagecraft conveyor' },
      receiptCount: 6,
    },
  };

  const STARTERS = [
    { key: 'survey', title: 'Survey a change', text: 'What changed in a commit, and what does it touch?', icon: 'branch', ag: 'explore', tpl: 'survey', mode: 'auto', fill: TEMPLATES.survey.objective },
    { key: 'flight', title: 'Draft a flight plan', text: 'Bind a service objective, scope and observation points.', icon: 'route', ag: 'plan', tpl: 'flight', mode: 'plan', fill: TEMPLATES.flight.objective },
    { key: 'gates', title: 'Review evidence', text: 'Check the gates and receipts of the last deploy.', icon: 'shield', ag: 'review', tpl: 'gates', mode: 'review', fill: TEMPLATES.gates.objective },
    { key: 'integration', title: 'Plan an integration', text: 'Stage it into a workplan with gates and a handoff.', icon: 'layers', ag: 'general', tpl: 'generic', mode: 'plan', fill: 'Stage the OV3 Foundry integration into a workplan with gates and an intent packet for handoff.' },
  ];

  const SEED = [
    { id: 'survey-memory', tpl: 'survey', group: 'today', time: '10:38', depth: 'deep' },
    { id: 'gates-review', tpl: 'gates', group: 'today', time: '11:05', phase: 'awaiting' },
    { id: 'flight-proof', tpl: 'flight', group: 'yesterday', projectId: 'flights', pinned: true, time: '16:20' },
    { id: 'estate-readings', title: 'Estate readings on /product', objective: 'Survey how estate readings flow from capture to the /product stat, and what an outage costs.', projectId: 'website', group: 'yesterday', mode: 'survey' },
    { id: 'foundry-stage', title: 'Stage the Foundry integration', objective: 'Stage the OV3 Foundry integration into a workplan with gates and an intent packet for handoff.', projectId: 'ov3', group: 'yesterday', mode: 'plan' },
    { id: 'cap-namespaces', title: 'Map capabilities by namespace', objective: 'Map the declared capabilities by namespace and flag any without an owner.', group: 'yesterday', mode: 'survey' },
    { id: 'intent-packet', title: 'Draft an intent packet for the conveyor', objective: 'Draft an intent packet for the conveyor from last week’s findings.', group: 'yesterday', mode: 'plan' },
    { id: 'baseline', title: 'Baseline recordings for the reporting path', objective: 'Establish a bounded baseline of recordings through the full supported reporting path.', projectId: 'flights', group: 'week', mode: 'plan' },
    { id: 'ov3-reach', title: 'Agent reachability in the OV3 catalog', objective: 'Check which OV3 agents are reachable and selectable, and why any are not.', projectId: 'ov3', group: 'week', mode: 'survey' },
    { id: 'obs-points', title: 'Observation points for the estate', objective: 'List the observation points the estate needs for the first reporting flight.', projectId: 'observatory', group: 'week', mode: 'survey' },
    { id: 'latency', title: 'Compare agent latency across runs', objective: 'Compare agent latency across this week’s runs and flag regressions.', group: 'week', mode: 'review' },
    { id: 'phase2-receipts', title: 'Summarize receipts for the Phase 2 build', objective: 'Summarize the receipts for the Phase 2 build and list anything unverified.', group: 'week', mode: 'review' },
  ];

  let uid = 0;
  const nextId = (p) => `${p}${Date.now().toString(36)}${(uid++).toString(36)}`;

  function makeTurn(o) {
    return {
      id: o.id || nextId('t'), objective: o.objective, tpl: o.tpl || 'generic', mode: o.mode || 'auto', depth: o.depth || 'standard',
      ctx: o.ctx || [], phase: o.phase || 'done', time: o.time || nowTime(), run: { step: 0, t: 0 },
      streamed: true, collapsed: (o.phase || 'done') === 'done', handed: false,
    };
  }
  function seedConv(s) {
    const T = s.tpl ? TEMPLATES[s.tpl] : null;
    return {
      id: s.id, title: s.title || T.title, projectId: s.projectId || null, pinned: !!s.pinned, group: s.group, archived: false,
      turns: [makeTurn({ id: s.id + '-1', objective: s.objective || T.objective, tpl: s.tpl || 'generic', mode: s.mode || (T ? T.mode : 'survey'), depth: s.depth || 'standard', phase: s.phase || 'done', time: s.time || '09:12' })],
    };
  }

  /* ==================================================================== state */
  const S = {
    viewer: 'in', sideOpen: window.innerWidth >= 1100, drawer: false, still: false, embed: false,
    sections: { pinned: true, projects: true, convs: true },
    expanded: new Set(['flights']),
    convs: SEED.map(seedConv),
    route: { name: 'new' },
    mode: 'auto', depth: 'standard', ctx: [], pendingStarter: null, pendingObjective: null,
  };
  let app, composerEl;

  const conv = (id) => S.convs.find((c) => c.id === id && !c.deleted);
  const projectById = (id) => PROJECTS.find((p) => p.id === id);
  const visibleConvs = () => S.convs.filter((c) => !c.archived && !c.deleted);
  const countIn = (pid) => visibleConvs().filter((c) => c.projectId === pid).length;
  const lastTurn = (c) => c.turns[c.turns.length - 1];
  const viewing = (c) => S.route.name === 'conversation' && S.route.id === c.id;
  function convState(c) { const t = lastTurn(c); return t && STATE_LABEL[t.phase] ? t.phase : ''; }
  function runningTurn(c) { return c && c.turns.find((t) => t.phase === 'running'); }

  /* ================================================================ templates */
  function tplOf(turn) {
    if (turn.tpl !== 'generic') return TEMPLATES[turn.tpl];
    if (!turn._g) turn._g = genericTemplate(turn);
    return turn._g;
  }
  function genericTemplate(turn) {
    const n = hashStr(turn.objective);
    const files = 8 + (n % 31), modules = 2 + (n % 4);
    const mode = turn.mode === 'auto' ? 'survey' : turn.mode;
    const repoCtx = turn.ctx.filter((x) => x.kind === 'repo');
    return {
      title: deriveTitle(turn.objective), objective: turn.objective, mode, access: 'Read-only',
      repo: repoCtx.length ? repoCtx[0].label : null,
      scope: repoCtx.length ? ['src/**', 'docs/**', 'test/**'] : turn.ctx.length ? turn.ctx.map((x) => x.label) : ['src/**', 'docs/**'],
      stages: [
        { name: 'Map the scope', agent: 'explore', tasks: 2 },
        { name: 'Review the scoped paths', agent: 'review', tasks: 1 },
        { name: 'Synthesize findings', agent: 'plan', tasks: 1 },
      ],
      estimate: { time: '~2 min', cost: '~$0.18', agents: 3, tasks: 4 },
      runId: `run-20261111-${slug(deriveTitle(turn.objective)).slice(0, 24).replace(/-$/, '')}`,
      steps: {
        scope: [`Read-only · ${turn.ctx.length ? turn.ctx.length + ' context items' : '2 paths'}`, '0:04'],
        catalog: ['4 agents reachable · 3 selected', '0:05'],
        workplan: ['3 stages · 4 tasks', '0:08'],
        context: [`${files} files · grounding documents`, '0:07'],
        runs: ['4 tasks · no authority violations', '1:31'],
        findings: ['3 findings · 96% consensus', '0:14'],
        gates: ['4 of 4 passed', '0:04'],
        receipts: ['8 receipts indexed', '0:03'],
      },
      lanes: [
        { agent: 'explore', tasks: ['Map the scope', 'Trace the dependencies'] },
        { agent: 'review', tasks: ['Review the scoped paths'] },
        { agent: 'plan', tasks: ['Synthesize findings'] },
      ],
      metrics: { agents: 3, tasks: 4, tokens: 30000 + (n % 20000), cost: 0.14 + (n % 9) / 100, seconds: 96 + (n % 60) },
      summary: [`OV3 worked through “${shorten(turn.objective, 80)}” with three agents. The scope is mapped, nothing blocks the next step, and two follow-ups are worth doing first.`],
      findingsTitle: 'Findings', findingsIcon: 'target', sourcesLabel: 'Found by',
      findings: [
        { id: 'F-001', title: 'Scope mapped', text: `${modules} modules and ${files} files are in scope, and their dependencies are traced.`, prio: 'high', consensus: 100, sources: ['explore', 'plan'] },
        { id: 'F-002', title: 'No blocking risks', text: 'Review found no regressions and no boundary violations in the scoped paths.', prio: 'high', consensus: 97, sources: ['review'] },
        { id: 'F-003', title: 'Two follow-ups', text: 'A boundary without a contract test, and a dependency with no recorded version.', prio: 'medium', consensus: 92, sources: ['review', 'plan'] },
      ],
      actions: [
        { text: 'Add the missing contract test', owner: 'review', effort: '2 h', prio: 'P1' },
        { text: 'Record the dependency and its version', owner: 'general', effort: '30 min', prio: 'P2' },
      ],
      handoff: mode === 'plan' ? { title: 'Intent packet ready', text: '2 actions with their evidence, for the stagecraft conveyor' } : null,
      receiptCount: 8,
    };
  }
  function receiptsFor(T, turn) {
    if (Array.isArray(T.receipts)) return T.receipts;
    if (turn._rc) return turn._rc;
    const names = ['run-control', 'provider-catalog', 'agent-workplan', 'context-packet'];
    T.lanes.forEach((l) => l.tasks.forEach((t) => names.push('task-' + slug(t))));
    names.push('multi-agent-findings', 'quality-gates');
    const seed = hashStr(turn.objective + T.runId);
    const [h, m] = String(turn.time || '09:12').split(':').map(Number);
    turn._rc = names.slice(0, T.receiptCount || names.length).map((name, i) => {
      const sec = i * 13 + 4; const mm = (m + Math.floor(sec / 60)) % 60;
      return { name, digest: `sha256:${hex(seed + i * 97, 8)}…${hex(seed + i * 131 + 7, 4)}`, at: `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}` };
    });
    return turn._rc;
  }
  function deriveTitle(text) {
    let t = String(text).replace(/\s+/g, ' ').trim().replace(/^(please|can you|could you|i want to|i need to|help me)\s+/i, '');
    t = t.split(/[.?!:\n]/)[0] || t;
    t = shorten(t, 46).replace(/…$/, '');
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function titleFor(turn) { return tplOf(turn).title || deriveTitle(turn.objective); }
  function estimateFor(T, turn) {
    const e = T.estimate;
    if (turn.depth === 'quick') return { time: '~1 min', cost: '~$0.06', agents: 1, tasks: Math.max(1, e.tasks - 2) };
    if (turn.depth === 'deep') return { time: e.time.replace(/\d+/, (n) => String(Math.round(n * 1.6))), cost: e.cost.replace(/[\d.]+/, (n) => (n * 1.8).toFixed(2)), agents: Math.min(4, e.agents + 1), tasks: e.tasks + 1 };
    return e;
  }
  function pickTemplate(text) {
    if (S.pendingStarter) { const st = STARTERS.find((s) => s.key === S.pendingStarter); if (st && text === st.fill) return st.tpl; }
    if (/8d467a9b|queryable[- ]memory/i.test(text)) return 'survey';
    if (/flight/i.test(text)) return 'flight';
    if (/\bgates?\b|\breceipts?\b/i.test(text)) return 'gates';
    return 'generic';
  }

  /* ============================================================ marks and art */
  function emblemSvg() {
    return `<svg class="emblem" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="59" fill="url(#g-halo)"/>
      <circle class="e-ring" cx="60" cy="60" r="24"/><circle class="e-ring" cx="60" cy="60" r="38"/><circle class="e-ring dash" cx="60" cy="60" r="52"/>
      <circle class="e-draw" cx="60" cy="60" r="45" transform="rotate(-90 60 60)"/>
      <g class="e-core"><circle cx="60" cy="60" r="14" fill="url(#g-core)"/><circle cx="55.5" cy="54.5" r="4.2" fill="#fff" opacity=".22"/></g>
      <g class="e-spin s1"><circle cx="84" cy="60" r="8" fill="#8b93f0" opacity=".16"/><circle cx="84" cy="60" r="4.2" fill="#8b93f0"/></g>
      <g class="e-spin s2"><circle cx="60" cy="22" r="7" fill="#4ec9a0" opacity=".14"/><circle cx="60" cy="22" r="3.6" fill="#4ec9a0"/></g>
      <g class="e-spin s3"><circle cx="8" cy="60" r="6.5" fill="#e2b53e" opacity=".14"/><circle cx="8" cy="60" r="3.2" fill="#e2b53e"/></g>
      <g class="e-spin s4"><circle cx="60" cy="98" r="7" fill="#d08bf0" opacity=".14"/><circle cx="60" cy="98" r="3.6" fill="#d08bf0"/></g>
    </svg>`;
  }
  function miniEmblem(busy) {
    return `<svg class="mini-e${busy ? ' busy-e' : ''}" viewBox="0 0 32 32" aria-hidden="true"><circle class="m-ring" cx="16" cy="16" r="11"/><g class="m-core"><circle cx="16" cy="16" r="5.6" fill="url(#g-core)"/></g><g class="m-spin"><circle cx="27" cy="16" r="2.3" fill="#8b93f0"/><circle cx="5" cy="16" r="1.9" fill="#e2b53e"/></g></svg>`;
  }
  function hexPath(cx, cy, r) {
    const dx = +(r * 0.866).toFixed(2), dy = r / 2;
    return `M${cx} ${cy - r}L${+(cx + dx).toFixed(2)} ${cy - dy}V${cy + dy}L${cx} ${cy + r}L${+(cx - dx).toFixed(2)} ${cy + dy}V${cy - dy}Z`;
  }
  function sparkSvg(vals) {
    const w = 64, h = 20, min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
    const pts = vals.map((v, i) => [(i / (vals.length - 1)) * w, h - 3 - ((v - min) / span) * (h - 6)]);
    const line = pts.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ');
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polygon class="area" points="0,${h} ${line} ${w},${h}"/><polyline points="${line}"/></svg>`;
  }
  function networkGraph() {
    const N = [
      { a: AGENTS.explore, x: 96, y: 118, top: true }, { a: AGENTS.review, x: 344, y: 118, top: true },
      { a: AGENTS.general, x: 344, y: 322 }, { a: AGENTS.plan, x: 96, y: 322 },
    ];
    const cx = 220, cy = 220, rc = 46, rn = 30, f = (v) => v.toFixed(1);
    const links = N.map((n, i) => {
      const dx = n.x - cx, dy = n.y - cy, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
      const x1 = cx + ux * (rc + 4), y1 = cy + uy * (rc + 4), x2 = n.x - ux * (rn + 4), y2 = n.y - uy * (rn + 4);
      const d = `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`, back = `M${f(x2)} ${f(y2)}L${f(x1)} ${f(y1)}`;
      return `<path class="ng-link" d="${d}"/><path class="ng-flow" d="${d}" stroke="${n.a.color}" style="animation-delay:${-i * 0.4}s"/>
        <circle r="3.2" fill="${n.a.color}"><animateMotion dur="2.6s" begin="-${(i * 0.65 + 0.2).toFixed(2)}s" repeatCount="indefinite" path="${d}"/></circle>
        <circle r="2.2" fill="#fff" opacity=".7"><animateMotion dur="3.2s" begin="-${(1.3 + i * 0.5).toFixed(2)}s" repeatCount="indefinite" path="${back}"/></circle>`;
    }).join('');
    const mesh = [[0, 1, '220 64'], [1, 2, '384 220'], [2, 3, '220 376'], [3, 0, '56 220']].map(([a, b, q]) => `<path class="ng-mesh" d="M${N[a].x} ${N[a].y}Q${q} ${N[b].x} ${N[b].y}"/>`).join('');
    const nodes = N.map((n, i) => `<g class="ng-node" style="color:${n.a.color}">
        <circle class="ng-halo" cx="${n.x}" cy="${n.y}" r="${rn + 4}" fill="${n.a.color}" opacity=".16" style="animation-delay:${i * 0.75}s"/>
        <circle cx="${n.x}" cy="${n.y}" r="${rn}" fill="#0e1014"/>
        <circle cx="${n.x}" cy="${n.y}" r="${rn}" fill="${n.a.color}" fill-opacity=".1" stroke="${n.a.color}" stroke-opacity=".75" stroke-width="1.3"/>
        <use href="#i-${n.a.glyph}" class="ng-glyph" x="${n.x - 12}" y="${n.y - 12}" width="24" height="24"/>
        ${n.top
          ? `<text class="ng-label" x="${n.x}" y="${n.y - 52}">${esc(n.a.name)}</text><text class="ng-sub" x="${n.x}" y="${n.y - 38}">${n.a.latency} ms · ready</text>`
          : `<text class="ng-label" x="${n.x}" y="${n.y + 50}">${esc(n.a.name)}</text><text class="ng-sub" x="${n.x}" y="${n.y + 65}">${n.a.latency} ms · ready</text>`}
      </g>`).join('');
    return `<svg class="net-graph" viewBox="0 0 440 440" role="img" aria-label="The OV3 network: four agents connected to the OV3 core, all ready">
      <circle cx="220" cy="220" r="214" fill="url(#g-halo)" opacity=".55"/>
      <circle class="ng-ring" cx="220" cy="220" r="150"/><circle class="ng-ring dash" cx="220" cy="220" r="196"/><circle class="ng-ring" cx="220" cy="220" r="76"/>
      ${mesh}${links}
      <g class="ng-core"><circle cx="220" cy="220" r="${rc}" fill="url(#g-core)"/><circle cx="206" cy="204" r="14" fill="#fff" opacity=".16"/><text class="ng-core-text" x="220" y="225" text-anchor="middle">OV3</text></g>
      ${nodes}
    </svg>`;
  }
  function projectsIllus() {
    return `<svg class="illus" viewBox="0 0 360 220" aria-hidden="true">
      <path class="il-folder-back" d="M70 52a10 10 0 0 1 10-10h50a10 10 0 0 1 7.6 3.5l7.4 8.5H280a10 10 0 0 1 10 10v116a10 10 0 0 1-10 10H80a10 10 0 0 1-10-10z"/>
      <g class="il-card"><rect x="96" y="40" width="168" height="38" rx="10"/><circle cx="116" cy="59" r="5.5"/><path d="M130 54h80M130 64h52"/></g>
      <g class="il-card c2"><rect x="96" y="70" width="168" height="38" rx="10"/><circle cx="116" cy="89" r="5.5" style="fill:#4ec9a0"/><path d="M130 84h96M130 94h40"/></g>
      <g class="il-card c3"><rect x="96" y="100" width="168" height="38" rx="10"/><circle cx="116" cy="119" r="5.5" style="fill:#e2b53e"/><path d="M130 114h70M130 124h58"/></g>
      <path class="il-folder-front" d="M60 106a10 10 0 0 1 10-10h220a10 10 0 0 1 10 10v74a14 14 0 0 1-14 14H74a14 14 0 0 1-14-14z"/>
      <text class="il-text" x="82" y="152">OV3 Foundry Integration</text>
      <text class="il-sub" x="82" y="172">3 conversations</text>
      <g class="il-badge"><rect x="238" y="140" width="40" height="22" rx="11"/><text x="258" y="155">+1</text></g>
    </svg>`;
  }
  function capsIllus() {
    const chips = [['explore', 'Explore code'], ['review', 'Review a diff'], ['plan', 'Synthesize'], ['general', 'Hand off']];
    const ys = [44, 92, 140, 188];
    const slots = [98, 124, 150, 176];
    const chipSvg = chips.map(([k, label], i) => `<g class="il-chip ag-${k}" style="animation-delay:${i * 0.4}s"><rect x="12" y="${ys[i] - 16}" width="138" height="32" rx="9"/><path class="hx" d="${hexPath(32, ys[i], 8)}"/><text x="48" y="${ys[i] + 4}">${label}</text></g>`).join('');
    const wires = chips.map(([k], i) => `<path class="il-wire ag-${k}" d="M150 ${ys[i]}C205 ${ys[i]} 205 ${slots[i] + 9} 258 ${slots[i] + 9}" style="animation-delay:${-i * 0.3}s"/>`).join('');
    const fills = chips.map(([k], i) => `<rect class="slot" x="270" y="${slots[i]}" width="124" height="18" rx="5"/><rect class="fill f${i + 1} ag-${k}" x="270" y="${slots[i]}" width="${[96, 78, 104, 64][i]}" height="18" rx="5"/>`).join('');
    return `<svg class="illus" viewBox="0 0 420 240" aria-hidden="true">${wires}${chipSvg}
      <g class="il-group"><rect class="box" x="258" y="42" width="150" height="166" rx="14"/><text class="ttl" x="272" y="68">Codebase survey</text><text class="sub" x="272" y="85">DRAFT GROUP</text>${fills}</g>
    </svg>`;
  }

  /* ===================================================================== rail */
  function railHtml() {
    const r = S.route.name;
    const cur = (names) => (names.includes(r) ? ' aria-current="page"' : '');
    const sideLabel = S.sideOpen ? 'Close sidebar' : 'Open sidebar';
    return `<a class="rail-brand" href="#/" aria-label="SideFX Workbench: new objective" data-tip="SideFX Workbench" data-tip-pos="right">${icon('brand')}</a>
      <button class="rail-btn" data-action="toggle-sidebar" aria-controls="sidebar" aria-expanded="${S.sideOpen}" aria-label="${sideLabel}" data-tip="${sideLabel}" data-kbd="${MOD} ${SHIFT} S" data-tip-pos="right">${icon('sidebar')}</button>
      <span class="rail-div" aria-hidden="true"></span>
      <a class="rail-btn" href="#/"${cur(['new', 'conversation'])} aria-label="Workbench" data-tip="Workbench" data-tip-pos="right">${icon('home')}</a>
      <a class="rail-btn" href="#/projects"${cur(['projects', 'project'])} aria-label="Projects (coming soon)" data-tip="Projects · coming soon" data-tip-pos="right">${icon('folders')}<span class="rail-soon" aria-hidden="true"></span></a>
      <a class="rail-btn" href="#/capabilities"${cur(['capabilities'])} aria-label="Capability groups (coming soon)" data-tip="Capability groups · coming soon" data-tip-pos="right">${icon('hexagons')}<span class="rail-soon" aria-hidden="true"></span></a>
      <a class="rail-btn" href="#/network"${cur(['network'])} aria-label="OV3 network: all agents ready" data-tip="OV3 network · 4 agents ready" data-tip-pos="right">${icon('network')}<span class="rail-dot" aria-hidden="true"></span></a>
      <span class="rail-sep"></span>
      <button class="rail-btn" data-action="shortcuts" aria-label="Keyboard shortcuts" data-tip="Keyboard shortcuts" data-kbd="${MOD} /" data-tip-pos="right">${icon('keyboard')}</button>
      <button class="rail-btn" data-action="account-menu" data-place="right-end" aria-haspopup="menu" aria-expanded="false" aria-label="Account: Sidney Jones" data-tip="Sidney Jones" data-tip-pos="right"><span class="avatar">SJ</span></button>`;
  }

  /* ================================================================== sidebar */
  function destRow(href, ic, label, names, soon) {
    const cur = names.includes(S.route.name) ? ' aria-current="page"' : '';
    return `<a class="side-row" href="${href}"${cur}>${icon(ic, 'i-sm')}<span>${label}</span>${soon ? '<span class="soon-mini badge-soon">Soon</span>' : ''}</a>`;
  }
  function secHtml(key, label, body, extra = '') {
    const open = S.sections[key] !== false;
    return `<section class="sec${open ? '' : ' collapsed'}" data-sec="${key}" aria-label="${label}">
      <div class="sec-head"><button class="sec-toggle" data-action="toggle-sec" data-sec="${key}" aria-expanded="${open}">${label}${icon('chev-down', 'i-xs')}</button>${extra}</div>
      <div class="sec-body"><div${open ? '' : ' inert'}>${body}</div></div>
    </section>`;
  }
  function convRow(c, showProject) {
    const cur = S.route.name === 'conversation' && S.route.id === c.id;
    const p = showProject && c.projectId ? projectById(c.projectId) : null;
    const st = convState(c);
    return `<div class="conv${cur ? ' is-current' : ''}" data-conv="${c.id}" draggable="true">
      <a class="conv-link" href="#/c/${c.id}"${cur ? ' aria-current="page"' : ''} data-title-for="${c.id}" draggable="false">${p ? `<span class="conv-pdot pc-${p.color}" aria-hidden="true"></span>` : ''}<span class="conv-title">${esc(c.title)}</span>${st ? `<span class="conv-state st-${st}" role="img" aria-label="${STATE_LABEL[st]}"></span>` : ''}</a>
      <button class="more" data-action="conv-menu" data-id="${c.id}" aria-haspopup="menu" aria-expanded="false" aria-label="Options for ${esc(c.title)}">${icon('dots', 'i-sm')}</button>
    </div>`;
  }
  function projHtml(p) {
    const list = visibleConvs().filter((c) => c.projectId === p.id && !c.pinned);
    const n = countIn(p.id);
    const open = S.expanded.has(p.id);
    const cur = S.route.name === 'project' && S.route.id === p.id;
    return `<div class="proj pc-${p.color}${open ? ' open' : ''}${cur ? ' is-current' : ''}" data-proj="${p.id}">
      <div class="proj-row">
        <button class="proj-toggle" data-action="toggle-proj" data-proj="${p.id}" aria-expanded="${open}" aria-label="${open ? 'Hide' : 'Show'} conversations in ${esc(p.name)}">${icon('folder', 'i-sm fold')}${icon('chev-right', 'i-sm chev')}</button>
        <a class="proj-link" href="#/p/${p.id}"${cur ? ' aria-current="page"' : ''}><span>${esc(p.name)}</span></a>
        <span class="proj-count" aria-label="${n} conversations">${n}</span>
        <button class="more" data-action="proj-menu" data-proj="${p.id}" aria-haspopup="menu" aria-expanded="false" aria-label="Options for ${esc(p.name)}">${icon('dots', 'i-sm')}</button>
      </div>
      <div class="proj-list"><div${open ? '' : ' inert'}>${list.length ? list.map((c) => convRow(c)).join('') : '<p class="proj-empty">Drag a conversation here</p>'}</div></div>
    </div>`;
  }
  function sidebarHtml() {
    if (S.viewer === 'out') return sidebarOutHtml();
    const live = visibleConvs();
    const pinned = live.filter((c) => c.pinned);
    const general = live.filter((c) => !c.pinned && !c.projectId);
    const groups = ['today', 'yesterday', 'week'].map((g) => {
      const list = general.filter((c) => c.group === g);
      return list.length ? `<div class="sec-group">${GROUP_LABEL[g]}</div>${list.map((c) => convRow(c)).join('')}` : '';
    }).join('');
    return `<div class="side-inner">
      <div class="side-head"><a class="side-brand" href="#/">Workbench</a><span class="side-tag">OV3</span><span class="grow"></span>
        <button class="icon-btn sm only-mobile" data-action="close-drawer" aria-label="Close navigation">${icon('x', 'i-sm')}</button></div>
      <div class="side-actions">
        <button class="side-row new" data-action="new">${icon('compose', 'i-sm')}<span>New objective</span><span class="end">${keys(MOD, SHIFT, 'O')}</span></button>
        <button class="side-row" data-action="search">${icon('search', 'i-sm')}<span>Search</span><span class="end">${keys(MOD, 'K')}</span></button>
      </div>
      <nav class="side-dest" aria-label="Workbench destinations">
        ${destRow('#/', 'home', 'Workbench', ['new', 'conversation'])}
        ${destRow('#/projects', 'folders', 'Projects', ['projects', 'project'], true)}
        ${destRow('#/capabilities', 'hexagons', 'Capability groups', ['capabilities'], true)}
        ${destRow('#/network', 'network', 'OV3 network', ['network'])}
      </nav>
      <nav class="side-scroll" id="side-scroll" aria-label="Conversations and projects">
        ${pinned.length ? secHtml('pinned', 'Pinned', pinned.map((c) => convRow(c, true)).join('')) : ''}
        ${secHtml('projects', 'Projects', PROJECTS.map(projHtml).join(''), `<button class="sec-add" data-action="new-project" aria-label="New project (coming soon)" data-tip="New project · coming soon" data-tip-pos="right">${icon('plus', 'i-sm')}</button>`)}
        ${secHtml('convs', 'Conversations', groups || '<p class="proj-empty">No conversations yet</p>')}
      </nav>
      <div class="side-foot"><button class="account" data-action="account-menu" data-place="above-start" aria-haspopup="menu" aria-expanded="false"><span class="avatar">SJ</span><span class="who"><span class="who-name">Sidney Jones</span><span class="who-sub">SideFX workspace</span></span>${icon('chev-updown', 'i-sm')}</button></div>
    </div>`;
  }
  function sidebarOutHtml() {
    const links = [['Product', '/product', 'layers'], ['Agents', '/agents', 'agent'], ['Lens', '/observe', 'eye'], ['Changelog', '/changelog', 'clock']];
    return `<div class="side-inner">
      <div class="side-head"><a class="side-brand" href="#/">${icon('brand')}<span>SideFX</span></a><span class="side-tag">OV3</span><span class="grow"></span>
        <button class="icon-btn sm only-mobile" data-action="close-drawer" aria-label="Close navigation">${icon('x', 'i-sm')}</button></div>
      <div class="side-actions"><button class="side-row new" data-action="new">${icon('compose', 'i-sm')}<span>New objective</span></button></div>
      <div class="side-scroll">
        <div class="signin-card"><b>Sign in to keep your work</b><p>Conversations, projects and OV3 runs are saved to your SideFX account, with every receipt.</p><button class="btn btn-primary" data-action="signin">Sign in</button><span class="alt">New to SideFX? <a href="https://www.sidefx.io/get-started" target="_blank" rel="noopener">Get started</a></span></div>
        <nav class="side-links" aria-label="SideFX"><div class="sec-group">Explore SideFX</div>
          ${links.map(([l, h, ic]) => `<a href="https://www.sidefx.io${h}" target="_blank" rel="noopener">${icon(ic, 'i-sm')}<span>${l}</span>${icon('external', 'ext')}</a>`).join('')}
        </nav>
      </div>
    </div>`;
  }
  function renderSidebar() {
    const sc = $('#side-scroll'); const top = sc ? sc.scrollTop : 0;
    $('#sidebar').innerHTML = sidebarHtml();
    const sc2 = $('#side-scroll'); if (sc2) sc2.scrollTop = top;
    SPLITTER.then(({ resizable }) => resizable(app, PANELS.list, PANELS));
  }

  /* =================================================================== topbar */
  function netPill() {
    const run = S.convs.map(runningTurn).find(Boolean);
    const n = run ? tplOf(run).lanes.length : 0;
    return `<a class="net-pill" href="#/network" data-tip="Open the OV3 network" data-tip-pos="bottom"><span class="pulse${run ? ' busy' : ''}"></span><b>OV3</b><span class="sep"></span><span class="lbl">${run ? `Running · ${n} agent${n > 1 ? 's' : ''}` : '4 agents ready'}</span></a>`;
  }
  function renderTopbar() {
    const r = S.route; const out = S.viewer === 'out';
    const L = [], R = [];
    L.push(`<button class="icon-btn only-mobile" data-action="open-drawer" aria-label="Open navigation" aria-controls="sidebar" aria-expanded="${S.drawer}">${icon('menu')}</button>`);
    if (!S.sideOpen && !out) {
      L.push(`<button class="icon-btn hide-mobile" data-action="new" aria-label="New objective" data-tip="New objective" data-kbd="${MOD} ${SHIFT} O" data-tip-pos="bottom">${icon('compose')}</button>`);
      L.push(`<button class="icon-btn hide-mobile" data-action="search" aria-label="Search" data-tip="Search" data-kbd="${MOD} K" data-tip-pos="bottom">${icon('search')}</button>`);
    }
    if (out && !S.sideOpen) L.push(`<a class="side-brand hide-mobile" href="#/" style="padding:0 6px">${icon('brand')}<span>SideFX</span></a>`);
    if (r.name === 'conversation') {
      const c = conv(r.id); const p = c.projectId ? projectById(c.projectId) : null;
      if (p) L.push(`<a class="crumb pc-${p.color}" href="#/p/${p.id}">${icon('folder', 'i-sm')}<span>${esc(p.name)}</span></a><span class="crumb-sep" aria-hidden="true">/</span>`);
      L.push(`<button class="title-btn" data-action="title-menu" data-id="${c.id}" aria-haspopup="menu" aria-expanded="false"><span class="t" data-title-for="${c.id}">${esc(c.title)}</span>${icon('chev-down', 'i-xs')}</button>`);
    } else if (r.name === 'project') {
      const p = projectById(r.id);
      L.push(`<a class="crumb" href="#/projects">${icon('folders', 'i-sm')}<span>Projects</span></a><span class="crumb-sep" aria-hidden="true">/</span><span class="page-title pc-${p.color}">${icon('folder', 'i-sm')}${esc(p.name)}</span>`);
    } else if (r.name === 'projects') L.push(`<span class="page-title">${icon('folders', 'i-sm')}Projects</span>`);
    else if (r.name === 'capabilities') L.push(`<span class="page-title">${icon('hexagons', 'i-sm')}Capability groups</span>`);
    else if (r.name === 'network') L.push(`<span class="page-title">${icon('network', 'i-sm')}OV3 network</span>`);

    if (out) {
      R.push(`<button class="tb-signin" data-action="signin">Sign in</button><a class="btn btn-primary btn-sm" href="https://www.sidefx.io/get-started" target="_blank" rel="noopener">Get started</a>`);
    } else {
      R.push(netPill());
      if (r.name === 'conversation') {
        R.push(`<button class="btn btn-ghost btn-sm hide-mobile" data-action="share" data-id="${r.id}">${icon('share', 'i-sm')}Share</button>`);
        R.push(`<button class="icon-btn hide-mobile" data-action="title-menu" data-id="${r.id}" aria-label="Conversation options" aria-haspopup="menu" aria-expanded="false" data-tip="Options" data-tip-pos="bottom">${icon('dots')}</button>`);
      }
      R.push(`<button class="icon-btn only-mobile" data-action="new" aria-label="New objective">${icon('compose')}</button>`);
    }
    $('#topbar').innerHTML = `<div class="tb-left">${L.join('')}</div><div class="tb-right">${R.join('')}</div>`;
  }

  /* ==================================================================== views */
  function landingHtml() {
    const out = S.viewer === 'out';
    const starters = STARTERS.map((s, i) => `<button class="starter ag-${s.ag}" style="--i:${i}" data-action="starter" data-key="${s.key}"><span class="starter-ico">${icon(s.icon, 'i-sm')}</span><b>${esc(s.title)}</b><span>${esc(s.text)}</span></button>`).join('');
    const dots = AGENT_LIST.map((a) => `<span class="adot ag-${a.key}" data-tip="${esc(a.name)} · ${a.latency} ms">${icon(a.glyph)}</span>`).join('');
    return `<section class="landing" aria-labelledby="hero-h">
      <div class="landing-center">
        ${emblemSvg()}
        <h1 class="hero-h" id="hero-h">What’s the objective?</h1>
        <p class="hero-sub">${out ? 'Describe an outcome. The OV3 agentic network plans it, runs scoped agents once you approve, and shows its evidence.' : 'Describe an outcome. OV3 plans it, runs scoped agents once you approve, and returns findings with receipts.'}</p>
        <div class="slot-composer"></div>
        <div class="starters">${starters}</div>
        <a class="net-strip" href="#/network" aria-label="OV3 network: 4 agents ready, median 165 milliseconds. View the network"><span class="adots">${dots}</span><span class="txt"><b>OV3</b> · 4 agents ready · median 165 ms</span><span class="go">View network${icon('arrow-right', 'i-xs')}</span></a>
      </div>
      <p class="footnote">${out ? '<span>By sending an objective, you agree to the SideFX <a href="https://www.sidefx.io/terms" target="_blank" rel="noopener">Terms</a> and <a href="https://www.sidefx.io/privacy" target="_blank" rel="noopener">Privacy policy</a>.</span>' : `${icon('shield', 'i-xs')}<span>Agents act only inside the scope you approve. Every run leaves receipts.</span>`}</p>
    </section>`;
  }

  /* thread */
  function threadHtml(c) {
    return `<div class="thread" id="thread">${c.turns.map((t) => `<div class="turn" id="turn-${t.id}">${turnInner(c, t)}</div>`).join('')}</div>`;
  }
  function turnInner(c, t) { return userMsgHtml(t) + netMsgHtml(c, t); }
  function userMsgHtml(t) {
    const m = MODES[t.mode] || MODES.auto; const d = DEPTHS[t.depth] || DEPTHS.standard;
    return `<div class="msg-user"><div class="bubble">${esc(t.objective)}</div><div class="meta-chips"><span class="mchip">${icon(m.icon, 'i-xs')}${esc(m.long)}</span><span class="mchip">${icon('network', 'i-xs')}OV3 · ${esc(d.label)}</span>${t.ctx.map((x) => `<span class="mchip">${icon(x.icon, 'i-xs')}<code>${esc(x.label)}</code></span>`).join('')}</div></div>`;
  }
  function netMsgHtml(c, t) {
    const busy = t.phase === 'running' || t.phase === 'planning';
    let body = '';
    if (t.phase === 'planning') body = planningHtml();
    else if (t.phase === 'awaiting') body = approvalHtml(c, t);
    else if (t.phase === 'cancelled') {
      body = `<div class="cancel-note">${icon('info', 'i-sm')}<span>${t.superseded ? 'Replaced by the adjusted objective below. Nothing ran.' : 'Cancelled. Nothing ran.'}</span>${t.superseded ? '' : `<button class="btn btn-ghost btn-sm" data-action="restore-run" data-conv="${c.id}" data-turn="${t.id}">Review the workplan again</button>`}</div>`;
    } else body = runCardHtml(c, t) + (t.phase === 'done' ? answerHtml(c, t) : '');
    return `<div class="msg-net"><div class="net-ava" aria-hidden="true">${miniEmblem(busy)}</div><div class="net-body"><div class="msg-head"><b>OV3 network</b><span>${esc(t.time)}</span></div>${body}</div></div>`;
  }
  function planningHtml() {
    return `<div class="plan-card" role="status"><div class="planning-top">${icon('sparkle', 'i-sm')}<span class="shim">Planning: matching agents to your objective</span><span class="planning-agents">${AGENT_LIST.map((a, i) => `<span class="adot ag-${a.key}" style="--i:${i}">${icon(a.glyph)}</span>`).join('')}</span></div><div class="skel w1"></div><div class="skel w2"></div><div class="skel w3"></div></div>`;
  }
  function approvalHtml(c, t) {
    const T = tplOf(t);
    const mk = t.mode === 'auto' ? T.mode : t.mode; const m = MODES[mk];
    const est = estimateFor(T, t);
    return `<div class="approve" role="group" aria-labelledby="ap-${t.id}">
      <div class="approve-head"><span class="ah-ico">${icon('route', 'i-sm')}</span><div class="ah-txt"><b id="ap-${t.id}">Proposed workplan</b><span>Nothing runs until you approve it</span></div><span class="state-pill awaiting">${icon('clock', 'i-xs')}Needs approval</span></div>
      <div class="est-strip"><span>${icon('clock', 'i-xs')}<b>${est.time}</b>estimated</span><span>${icon('coins', 'i-xs')}<b>${est.cost}</b>estimated cost</span><span>${icon('agent', 'i-xs')}<b>${est.agents}</b>agent${est.agents > 1 ? 's' : ''}</span><span>${icon('check-circle', 'i-xs')}<b>${est.tasks}</b>tasks</span></div>
      <div class="plan-grid">
        <div class="plan-block"><h4>Work mode</h4><p>${icon(m.icon, 'i-sm')}${esc(m.long)}${t.mode === 'auto' ? '<span class="muted">· chosen by OV3</span>' : ''}</p></div>
        <div class="plan-block"><h4>Access</h4><p>${icon('lock', 'i-sm')}${esc(T.access)}${T.repo ? `<span class="muted">· ${esc(T.repo)}</span>` : ''}</p></div>
        <div class="plan-block span2"><h4>Scope</h4><div class="paths">${T.scope.map((s) => `<code>${esc(s)}</code>`).join('')}</div></div>
        <div class="plan-block span2"><h4>Stages</h4><ol class="stages">${T.stages.map((s) => { const a = AGENTS[s.agent]; return `<li><span class="agent-ava sm ag-${a.key}">${icon(a.glyph)}</span><b>${esc(s.name)}</b><small>${esc(a.name)} · ${s.tasks} task${s.tasks > 1 ? 's' : ''}</small></li>`; }).join('')}</ol></div>
      </div>
      <div class="approve-actions">
        <button class="btn btn-accent" data-action="approve" data-conv="${c.id}" data-turn="${t.id}">${icon('play', 'i-sm')}Approve and run</button>
        <button class="btn btn-ghost" data-action="adjust" data-conv="${c.id}" data-turn="${t.id}">${icon('sliders', 'i-sm')}Adjust</button>
        <button class="btn btn-quiet" data-action="cancel-run" data-conv="${c.id}" data-turn="${t.id}">Cancel</button>
        <span class="approve-note">${icon('shield', 'i-xs')}Agents can’t act outside this scope</span>
      </div>
    </div>`;
  }
  function laneP(i, n, f) { const span = 1 - (n - 1) * 0.22; return clamp((f - i * 0.22) / span, 0, 1); }
  function laneTask(ln, p) { return ln.tasks[Math.min(ln.tasks.length - 1, Math.floor(p * ln.tasks.length))]; }
  function progressOf(t) {
    const T = tplOf(t); const total = receiptsFor(T, t).length;
    if (t.phase === 'done') return { seconds: T.metrics.seconds, tokens: T.metrics.tokens, cost: T.metrics.cost, tasks: T.metrics.tasks, receipts: total, lanes: T.lanes.map(() => 1) };
    const r = t.run; let ticks = r.t; for (let i = 0; i < r.step; i++) ticks += STEP_DEFS[i].w;
    const o = clamp(ticks / TOTAL_W, 0, 1); const e = 1 - Math.pow(1 - o, 1.6);
    const f = r.step > RUNS_STEP ? 1 : r.step < RUNS_STEP ? 0 : r.t / STEP_DEFS[RUNS_STEP].w;
    const lanes = T.lanes.map((_, i) => (r.step > RUNS_STEP ? 1 : laneP(i, T.lanes.length, f)));
    const tasks = T.lanes.reduce((s, ln, i) => s + Math.floor(lanes[i] * ln.tasks.length + 1e-9), 0);
    return { seconds: T.metrics.seconds * o, tokens: Math.round(T.metrics.tokens * e), cost: T.metrics.cost * e, tasks, receipts: Math.min(total, r.step + tasks), lanes };
  }
  function nodeInner(st) { return st === 'done' ? icon('check') : st === 'active' ? '<span class="core-dot"></span>' : ''; }
  function stepState(t, i) {
    const r = t.run;
    if (t.phase === 'done') return 'done';
    if (t.phase === 'stopped') return i < r.step ? 'done' : 'skipped';
    return i < r.step ? 'done' : i === r.step ? 'active' : 'pending';
  }
  function lanesHtml(T, t) {
    const prog = progressOf(t);
    return `<div class="lanes">${T.lanes.map((ln, i) => {
      const a = AGENTS[ln.agent]; const p = prog.lanes[i];
      return `<div class="lane ag-${a.key}${p >= 1 ? ' done' : ''}" data-lane="${i}"><span class="agent-ava sm">${icon(a.glyph)}</span><div class="lane-main"><div class="lane-top"><b>${esc(a.name)}</b><span class="lane-task" data-lane-task>${esc(laneTask(ln, p))}</span></div><div class="bar"><i style="--p:${Math.round(p * 100)}%"></i></div></div><span class="lane-pct" data-lane-pct>${p >= 1 ? 'Done' : Math.round(p * 100) + '%'}</span></div>`;
    }).join('')}</div>`;
  }
  function runCardHtml(c, t) {
    const T = tplOf(t); const ph = t.phase; const prog = progressOf(t); const collapsed = !!t.collapsed;
    const pill = ph === 'running' ? '<span class="state-pill running" data-run-state><span class="pulse busy"></span>Running</span>'
      : ph === 'done' ? `<span class="state-pill done" data-run-state>${icon('check', 'i-xs')}Complete</span>`
        : `<span class="state-pill stopped" data-run-state>${icon('stop', 'i-xs')}Stopped</span>`;
    const ttl = ph === 'running' ? 'OV3 is running the workplan' : ph === 'done' ? 'Run complete' : 'Run stopped';
    const steps = STEP_DEFS.map((d, i) => {
      const st = stepState(t, i);
      return `<li class="step ${st}" data-state="${st}" data-step="${i}"><span class="node">${nodeInner(st)}</span><div class="step-main"><span class="lbl">${d.label}</span><span class="det">${esc(T.steps[d.key][0])}</span>${i === RUNS_STEP ? lanesHtml(T, t) : ''}</div><span class="dur">${st === 'done' ? T.steps[d.key][1] : st === 'active' ? '…' : ''}</span></li>`;
    }).join('');
    return `<div class="run ${ph}${collapsed ? ' collapsed' : ''}" data-run="${t.id}">
      <div class="run-head"><span class="run-ico">${icon('network', 'i-sm')}</span><div class="run-ttl"><b>${ttl}</b><span class="run-id">${esc(T.runId)}</span></div>${pill}<span class="run-elapsed" data-run-elapsed>${fmtDur(prog.seconds)}</span><button class="icon-btn sm run-toggle" data-action="toggle-run" data-conv="${c.id}" data-turn="${t.id}" aria-expanded="${!collapsed}" aria-label="${collapsed ? 'Show' : 'Hide'} run details">${icon('chev-down', 'i-sm')}</button></div>
      <div class="run-collapse"><div${collapsed ? ' inert' : ''}><ol class="steps">${steps}</ol></div></div>
      <div class="run-foot"><span>${icon('agent', 'i-xs')}Agents <b>${T.metrics.agents}</b></span><span>${icon('check-circle', 'i-xs')}Tasks <b data-run-tasks>${prog.tasks}/${T.metrics.tasks}</b></span><span>${icon('layers', 'i-xs')}Tokens <b data-run-tokens>${nf.format(prog.tokens)}</b></span><span>${icon('coins', 'i-xs')}Cost <b data-run-cost>$${prog.cost.toFixed(2)}</b></span><span>${icon('receipt', 'i-xs')}Receipts <b data-run-receipts>${prog.receipts}</b></span></div>
    </div>`;
  }
  function findingHtml(f, T) {
    const label = f.label || (f.prio === 'high' ? 'High' : f.prio === 'medium' ? 'Medium' : f.prio);
    return `<div class="finding"><span class="fid">${esc(f.id)}</span><div class="f-main"><b>${esc(f.title)}</b><p>${esc(f.text)}</p><div class="sources"><small>${esc(T.sourcesLabel || 'Found by')}</small>${f.sources.map((k) => `<span class="agent-ava sm ag-${k}" data-tip="${esc(AGENTS[k].name)}">${icon(AGENTS[k].glyph)}</span>`).join('')}</div></div><div class="f-side"><span class="prio ${f.prio}">${esc(label)}</span>${f.consensus != null ? `<span class="consensus" data-tip="Agreement across agents">${f.consensus}%</span>` : ''}</div></div>`;
  }
  function handoffHtml(c, t, T) {
    return t.handed
      ? `<div class="handoff sent"><span class="i-wrap">${icon('check-circle', 'i-sm')}</span><div><b>Handed off to the stagecraft conveyor</b><span>It dispatches the actions and reports back here, with receipts.</span></div></div>`
      : `<div class="handoff"><span class="i-wrap">${icon('handoff', 'i-sm')}</span><div><b>${esc(T.handoff.title)}</b><span>${esc(T.handoff.text)}</span></div><button class="btn btn-accent btn-sm" data-action="handoff" data-conv="${c.id}" data-turn="${t.id}">Hand off</button></div>`;
  }
  function actBtn(action, ic, label, c, t, menu) {
    return `<button class="act" data-action="${action}" data-id="${c.id}" data-conv="${c.id}" data-turn="${t.id}" aria-label="${label}" data-tip="${label}"${menu ? ' aria-haspopup="menu" aria-expanded="false"' : ''}>${icon(ic, 'i-sm')}</button>`;
  }
  function answerHtml(c, t) {
    const T = tplOf(t); const streaming = !t.streamed && !S.still && !reduceMotion;
    const rc = receiptsFor(T, t);
    const actions = T.actions.map((a) => { const ag = AGENTS[a.owner]; return `<li><div><div>${esc(a.text)}</div><div class="act-meta"><span class="agent-ava sm ag-${ag.key}">${icon(ag.glyph)}</span>${esc(ag.name)}${a.effort ? ` · ${esc(a.effort)}` : ''}</div></div><span class="act-tag">${esc(a.prio)}</span></li>`; }).join('');
    return `<div class="answer${streaming ? ' streaming' : ''}" data-answer="${t.id}">
      <div class="prose">${T.summary.map((p, i) => `<p data-stream="${i}">${streaming ? '' : esc(p)}</p>`).join('')}</div>
      <div class="after">
        ${T.callout ? `<blockquote class="callout">${esc(T.callout)}</blockquote>` : ''}
        <h3 class="ans-h">${icon(T.findingsIcon || 'target', 'i-sm')}${esc(T.findingsTitle)}<span class="count">${T.findings.length}</span></h3>
        <div class="findings">${T.findings.map((f) => findingHtml(f, T)).join('')}</div>
        <h3 class="ans-h">${icon('check-circle', 'i-sm')}Recommended actions</h3>
        <ol class="actions-list">${actions}</ol>
        ${T.handoff ? handoffHtml(c, t, T) : ''}
        <div class="receipts">${rc.slice(0, 3).map((r) => `<button class="rc" data-action="receipts" data-conv="${c.id}" data-turn="${t.id}">${icon('receipt', 'i-xs')}${esc(r.name)} <code>${esc(r.digest.slice(0, 15))}…</code></button>`).join('')}<button class="rc" data-action="receipts" data-conv="${c.id}" data-turn="${t.id}">All ${rc.length} receipts${icon('arrow-right', 'i-xs')}</button></div>
        <div class="msg-actions" role="toolbar" aria-label="Response actions">${actBtn('copy', 'copy', 'Copy', c, t)}${actBtn('rerun', 'refresh', 'Run again', c, t)}${actBtn('share', 'share', 'Share', c, t)}${actBtn('move-quick', 'folder-move', 'Move to project', c, t, true)}${actBtn('receipts', 'receipt', 'Receipts', c, t)}${actBtn('conv-menu', 'dots', 'More', c, t, true)}</div>
      </div>
    </div>`;
  }

  /* pages */
  const FEATURES_SOON = [
    ['folder-plus', 'Create and organize', 'Create, rename, color and archive projects.'],
    ['file', 'Project instructions', 'Standing guidance that every objective in the project inherits.'],
    ['database', 'Shared context', 'Files and repositories every run in the project can read.'],
    ['user', 'Members and roles', 'Who can see, run and approve work inside the project.'],
    ['hexagons', 'Default capability groups', 'The capabilities the project’s objectives may use.'],
    ['receipt', 'Project receipts', 'The evidence from every run in the project, in one place.'],
  ];
  const featureHtml = ([ic, t, d]) => `<div class="feature"><span class="lock">${icon('lock', 'i-xs')}</span><span class="f-ico">${icon(ic, 'i-sm')}</span><b>${t}</b><p>${d}</p></div>`;
  function convItemHtml(c) {
    const t = lastTurn(c); const st = convState(c); const m = MODES[t.mode] || MODES.auto;
    const p = c.projectId ? projectById(c.projectId) : null;
    return `<div class="conv-item"><a href="#/c/${c.id}"><b>${esc(c.title)}</b><small>${esc(m.long)} · ${esc(p ? p.name : GROUP_LABEL[c.group])} · ${esc(shorten(t.objective, 90))}</small></a>${st ? `<span class="state-pill ${st === 'awaiting' ? 'awaiting' : 'running'}">${STATE_LABEL[st]}</span>` : '<span></span>'}<button class="icon-btn sm" data-action="conv-menu" data-id="${c.id}" aria-haspopup="menu" aria-expanded="false" aria-label="Options for ${esc(c.title)}">${icon('dots', 'i-sm')}</button></div>`;
  }
  function projectsHtml() {
    const cards = PROJECTS.map((p) => `<a class="proj-card pc-${p.color}" href="#/p/${p.id}"><span class="pc-ico">${icon('folder')}</span><div><b>${esc(p.name)}</b><span>${countIn(p.id)} conversation${countIn(p.id) === 1 ? '' : 's'}</span></div>${icon('arrow-right', 'i-sm')}</a>`).join('');
    return `<div class="page">
      <div class="page-head"><div><div class="kicker">${icon('folders', 'i-xs')}Projects</div><h1>Projects <span class="soon">${icon('sparkle', 'i-xs')}Coming soon</span></h1><p class="lede">Keep related objectives together, with shared instructions, context and capability groups.</p></div><div class="row"><button class="btn btn-ghost" data-action="new-project">${icon('folder-plus', 'i-sm')}New project<span class="badge-soon">Soon</span></button></div></div>
      <div class="soon-hero"><div class="soon-copy"><h2>Your conversations can live in projects today</h2><p>Move a conversation into a project from its menu, from its header, or by dragging it onto a project in the sidebar. Creating and managing projects comes next.</p><div class="row"><a class="btn btn-primary" href="#/">${icon('compose', 'i-sm')}New objective</a></div></div>${projectsIllus()}</div>
      <div class="section-h"><h2>Your projects</h2><span class="muted">${PROJECTS.length} projects</span></div>
      <div class="proj-cards">${cards}</div>
      <div class="section-h"><h2>Coming next</h2><span class="soon">${icon('sparkle', 'i-xs')}Coming soon</span></div>
      <div class="feature-grid">${FEATURES_SOON.map(featureHtml).join('')}</div>
    </div>`;
  }
  function projectHtml(p) {
    const list = visibleConvs().filter((c) => c.projectId === p.id);
    return `<div class="page">
      <div class="page-head"><div class="proj-hero pc-${p.color}"><span class="pc-ico">${icon('folder')}</span><div><h1>${esc(p.name)}</h1><div class="sub">${list.length} conversation${list.length === 1 ? '' : 's'} · managing projects is coming soon</div></div></div><div class="row"><button class="btn btn-ghost" data-action="new-project">${icon('sliders', 'i-sm')}Manage<span class="badge-soon">Soon</span></button></div></div>
      <div class="slot-composer proj-composer"></div>
      <div class="section-h"><h2>Conversations</h2><span class="muted hide-mobile">Drag one in from the sidebar, or use Move to project</span></div>
      ${list.length ? `<div class="conv-list">${list.map(convItemHtml).join('')}</div>` : `<div class="empty-state">${icon('folder-move')}<b>No conversations yet</b><span>Start an objective above, or move a conversation here from its menu.</span></div>`}
      <div class="section-h"><h2>Project workspace</h2><span class="soon">${icon('sparkle', 'i-xs')}Coming soon</span></div>
      <div class="feature-grid">${[FEATURES_SOON[1], FEATURES_SOON[2], FEATURES_SOON[3]].map(featureHtml).join('')}</div>
    </div>`;
  }
  function capabilitiesHtml() {
    const chip = (k, ic, l) => `<span class="cap-chip ag-${k}">${icon(ic, 'i-xs')}${l}</span>`;
    return `<div class="page">
      <div class="page-head"><div><div class="kicker">${icon('hexagons', 'i-xs')}Capability groups</div><h1>Build capability groups <span class="soon">${icon('sparkle', 'i-xs')}Coming soon</span></h1><p class="lede">Bundle what an objective may use (agents, tools, scopes and gates) into a named group you review once and reuse.</p></div><div class="row"><button class="btn btn-ghost" data-action="soon-groups">${icon('plus', 'i-sm')}New group<span class="badge-soon">Soon</span></button></div></div>
      <div class="soon-hero"><div class="soon-copy"><h2>Review a set of capabilities once. Reuse it on every objective.</h2><p>A group names what OV3 may use for one kind of work. Attach it to an objective or a project, and every proposed workplan stays inside it.</p></div>${capsIllus()}</div>
      <div class="section-h"><h2>How it will work</h2></div>
      <ol class="how"><li><b>Pick capabilities</b><p>Choose from the capabilities the estate declares: reads, reviews, syntheses and handoffs.</p></li><li><b>Set scope and gates</b><p>The read paths, the tool allowlist, and the gates every run must pass.</p></li><li><b>Attach and reuse</b><p>Attach the group to an objective or a project. A change to a group is reviewed like code.</p></li></ol>
      <div class="section-h"><h2>Preview</h2><span class="muted">A draft group, for illustration</span></div>
      <div class="group-preview">
        <div class="gp-head"><span class="f-ico">${icon('hexagons', 'i-sm')}</span><div><b>Codebase survey</b><span>Read-only survey and synthesis of one repository</span></div><span class="state-pill awaiting">Draft</span></div>
        <div class="gp-col"><h4>Capabilities</h4><div class="cap-chips">${chip('explore', 'compass', 'Explore code')}${chip('review', 'eye', 'Review a diff')}${chip('plan', 'layers', 'Synthesize findings')}${chip('general', 'handoff', 'Hand off an intent')}</div></div>
        <div class="gp-col"><h4>Scope and gates</h4><div class="gp-rows"><div class="gp-row">${icon('lock', 'i-xs')}<b>Read-only</b> access</div><div class="gp-row">${icon('folder', 'i-xs')}<code>runtime/**</code> <code>stagecraft/**</code></div><div class="gp-row">${icon('shield', 'i-xs')}Gates: authority, evidence integrity, coherence</div><div class="gp-row">${icon('coins', 'i-xs')}Budget: $0.50 a run</div></div></div>
        <div class="gp-foot">${icon('info', 'i-xs')}<span>Groups will attach from the composer’s + menu and from project settings.</span><button class="btn btn-sm btn-ghost" data-action="soon-groups">Build group<span class="badge-soon">Soon</span></button></div>
      </div>
    </div>`;
  }
  function networkHtml() {
    const today = visibleConvs().filter((c) => c.group === 'today');
    const waiting = today.filter((c) => convState(c) === 'awaiting').length;
    const cards = AGENT_LIST.map((a) => `<article class="agent-card ag-${a.key}"><div class="ac-top"><span class="agent-ava lg">${icon(a.glyph)}</span><div><b>${esc(a.name)}</b><code>${esc(a.id)}</code></div><span class="state-pill ready"><span class="pulse"></span>Ready</span></div><p>${esc(a.desc)}</p><div class="tags">${a.ideal.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div><div class="ac-stats"><span>${icon('bolt', 'i-xs')}<b>${a.latency} ms</b></span><span class="auth">${icon('lock', 'i-xs')}${esc(a.authority)}</span><span class="hide-narrow">Last run ${esc(a.last)}</span>${sparkSvg(a.spark)}</div></article>`).join('');
    const recent = visibleConvs().filter((c) => c.group !== 'week').slice(0, 4);
    return `<div class="page">
      <div class="page-head"><div><div class="kicker">${icon('network', 'i-xs')}OV3</div><h1>Agentic network</h1><p class="lede">Four agents, each with a declared scope. OV3 matches them to an objective, runs them inside the scope you approve, and merges what they find.</p></div></div>
      <div class="net-hero">${networkGraph()}<div class="net-side"><span class="state-pill ready"><span class="pulse"></span>All agents healthy</span>
        <div class="metrics"><div class="metric"><b>4/4</b><span>Agents reachable</span><small>Every health check passed</small></div><div class="metric"><b>165 ms</b><span>Median latency</span><small>Average 174 ms</small></div><div class="metric"><b>${today.length}</b><span>Runs today</span><small>${waiting ? `${waiting} waiting for approval` : 'None waiting'}</small></div><div class="metric"><b>100%</b><span>Task success</span><small>Last 7 days</small></div></div>
        <p class="status-line">${icon('clock', 'i-xs')}Checked 12 seconds ago · sample data</p></div></div>
      <div class="section-h"><h2>Agents</h2><span class="muted hide-mobile">Matched to each objective by capability</span></div>
      <div class="agents-grid">${cards}</div>
      <div class="section-h"><h2>Recent runs</h2><a href="#/">New objective</a></div>
      <div class="conv-list">${recent.map(convItemHtml).join('')}</div>
    </div>`;
  }

  function renderView() {
    const v = $('#view'); const r = S.route;
    let html = '';
    if (r.name === 'conversation') html = threadHtml(conv(r.id));
    else if (r.name === 'projects') html = projectsHtml();
    else if (r.name === 'project') html = projectHtml(projectById(r.id));
    else if (r.name === 'capabilities') html = capabilitiesHtml();
    else if (r.name === 'network') html = networkHtml();
    else html = landingHtml();
    v.innerHTML = html;
    $('#dock').hidden = r.name !== 'conversation';
    if (S.still || reduceMotion) pauseSvgs(v);
    if (r.name === 'conversation') {
      const c = conv(r.id);
      c.turns.forEach((t) => { if (t.phase === 'done' && !t.streamed) streamAnswer(c, t); });
    }
  }
  function renderMain() { renderView(); placeComposer(); }
  function render() {
    applyShell();
    $('#rail').innerHTML = railHtml();
    renderSidebar(); renderTopbar(); renderMain(); updateDocTitle();
  }
  function applyShell() {
    app.dataset.viewer = S.viewer;
    app.classList.toggle('side-closed', !S.sideOpen);
    app.classList.toggle('drawer-open', S.drawer);
    $('#main').dataset.route = S.route.name;
  }
  function syncChrome() { renderSidebar(); renderTopbar(); updateComposer(); }
  function updateDocTitle() {
    const r = S.route; let t = 'New objective';
    if (r.name === 'conversation') t = conv(r.id).title;
    else if (r.name === 'project') t = projectById(r.id).name;
    else if (r.name === 'projects') t = 'Projects';
    else if (r.name === 'capabilities') t = 'Capability groups';
    else if (r.name === 'network') t = 'OV3 network';
    document.title = `${t} · SideFX Workbench`;
  }
  function pauseSvgs(root) {
    $$('svg', root).forEach((s) => { if (typeof s.pauseAnimations === 'function' && !s.closest('svg svg')) { try { s.setCurrentTime(1.3); s.pauseAnimations(); } catch (_) { /* not an outer svg */ } } });
  }

  /* ================================================================= composer */
  function buildComposer() {
    const f = document.createElement('form');
    f.className = 'composer'; f.id = 'composer'; f.autocomplete = 'off'; f.noValidate = true;
    f.innerHTML = `<div class="cmp-chips" id="cmp-chips"></div>
      <label class="sr-only" for="cmp-input">Objective</label>
      <textarea class="cmp-input" id="cmp-input" rows="1" placeholder="Describe the outcome you want…"></textarea>
      <div class="cmp-bar">
        <button type="button" class="round-btn plus" data-action="cmp-plus" aria-label="Add context" aria-haspopup="menu" aria-expanded="false" data-tip="Add context">${icon('plus')}</button>
        <button type="button" class="chip-btn mode" data-action="cmp-mode" aria-haspopup="menu" aria-expanded="false" data-tip="Work mode"></button>
        <span class="cmp-grow"></span>
        <button type="button" class="chip-btn net" data-action="cmp-net" aria-haspopup="menu" aria-expanded="false" data-tip="Network and depth"><span class="dot"></span><b>OV3</b><span class="lbl">Standard</span>${icon('chev-down', 'i-xs')}</button>
        <button type="button" class="round-btn hide-mobile" data-action="cmp-mic" aria-label="Dictate (coming soon)" data-tip="Dictation · coming soon">${icon('mic', 'i-sm')}</button>
        <button type="submit" class="send" id="cmp-send" aria-label="Send objective" data-tip="Send" data-kbd="Enter" disabled>${icon('arrow-up', 'i-sm')}</button>
      </div>
      <input type="file" id="cmp-file" multiple hidden>`;
    const ta = $('#cmp-input', f);
    ta.addEventListener('input', () => { autosize(); updateComposer(); });
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); f.requestSubmit(); } });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const c = S.route.name === 'conversation' ? conv(S.route.id) : null;
      const rt = runningTurn(c);
      if (rt) { stopRun(c, rt); return; }
      submitObjective();
    });
    $('#cmp-file', f).addEventListener('change', (e) => {
      Array.from(e.target.files || []).slice(0, 4).forEach((file) => S.ctx.push({ kind: 'file', icon: 'file', label: file.name }));
      e.target.value = ''; renderChips(); focusComposer();
    });
    composerEl = f;
    $('#parking').appendChild(f);
    updateComposer();
  }
  function autosize() { const ta = $('#cmp-input'); if (!ta) return; ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 240) + 'px'; }
  function placeComposer() {
    const slot = $('#view .slot-composer') || (S.route.name === 'conversation' ? $('#dock .dock-slot') : null);
    if (slot) slot.appendChild(composerEl); else $('#parking').appendChild(composerEl);
    updateComposer(); autosize();
  }
  function renderChips() {
    $('#cmp-chips').innerHTML = S.ctx.map((x, i) => `<span class="ctx-chip">${icon(x.icon, 'i-xs')}<span>${esc(x.label)}</span><button type="button" data-action="rm-ctx" data-i="${i}" aria-label="Remove ${esc(x.label)}">${icon('x', 'i-xs')}</button></span>`).join('');
  }
  function updateComposer() {
    const f = composerEl; if (!f) return;
    const ta = $('#cmp-input', f); const send = $('#cmp-send', f);
    const r = S.route; const c = r.name === 'conversation' ? conv(r.id) : null;
    const running = runningTurn(c);
    const p = r.name === 'project' ? projectById(r.id) : null;
    f.classList.toggle('running', !!running);
    ta.placeholder = running ? 'OV3 is running. Stop it, or wait to follow up…'
      : c ? (c.turns.some((t) => t.phase === 'awaiting') ? 'Adjust the objective, or ask a follow-up…' : 'Refine the objective, or ask a follow-up…')
        : p ? `New objective in ${p.name}…` : 'Describe the outcome you want…';
    if (running) {
      send.classList.add('stop'); send.disabled = false; send.innerHTML = icon('stop', 'i-sm');
      send.setAttribute('aria-label', 'Stop the run'); send.dataset.tip = 'Stop the run'; delete send.dataset.kbd;
    } else {
      send.classList.remove('stop'); send.innerHTML = icon('arrow-up', 'i-sm'); send.disabled = !ta.value.trim();
      send.setAttribute('aria-label', 'Send objective'); send.dataset.tip = 'Send'; send.dataset.kbd = 'Enter';
    }
    const m = MODES[S.mode];
    $('.chip-btn.mode', f).innerHTML = `${icon(m.icon, 'i-sm')}<span class="lbl">${esc(m.label)}</span>${icon('chev-down', 'i-xs')}`;
    $('.chip-btn.net .lbl', f).textContent = DEPTHS[S.depth].label;
  }
  function focusComposer() { const ta = $('#cmp-input'); if (ta && composerEl.isConnected && !$('#parking').contains(composerEl)) ta.focus({ preventScroll: false }); }
  function nudgeComposer() { composerEl.classList.remove('nudge'); void composerEl.offsetWidth; composerEl.classList.add('nudge'); focusComposer(); }
  let typeIv = null;
  function typeInto(text) {
    const ta = $('#cmp-input'); ta.focus(); clearInterval(typeIv);
    if (S.still || reduceMotion) { ta.value = text; autosize(); updateComposer(); return; }
    let i = 0; ta.value = '';
    typeIv = setInterval(() => { i = Math.min(text.length, i + 3); ta.value = text.slice(0, i); autosize(); updateComposer(); if (i >= text.length) clearInterval(typeIv); }, 14);
  }

  /* =============================================================== run engine */
  function clearTimers(t) { clearTimeout(t._pt); clearInterval(t._timer); t._pt = t._timer = null; }
  function refreshTurn(c, t) {
    const el = document.getElementById('turn-' + t.id);
    if (!el) return;
    el.innerHTML = turnInner(c, t);
    if (S.still || reduceMotion) pauseSvgs(el);
    if (t.phase === 'done' && !t.streamed) streamAnswer(c, t);
  }
  function startPlanning(c, t) {
    clearTimers(t); t.phase = 'planning';
    refreshTurn(c, t); syncChrome();
    if (S.still) return;
    t._pt = setTimeout(() => {
      if (t.phase !== 'planning') return;
      t.phase = 'awaiting';
      if (c.title === NEW_TITLE) typeTitle(c, titleFor(t));
      refreshTurn(c, t); syncChrome(); scrollTurnIntoView(t);
      announce('OV3 proposed a workplan. It needs your approval.');
    }, 1700);
  }
  function startRun(c, t) {
    clearTimers(t); t.phase = 'running'; t.run = { step: 0, t: 0 }; t.collapsed = false; t.streamed = false;
    refreshTurn(c, t); syncChrome();
    announce('Run started.');
    if (S.still) return;
    t._timer = setInterval(() => tickRun(c, t), TICK);
  }
  function tickRun(c, t) {
    const r = t.run; r.t++;
    if (r.t >= STEP_DEFS[r.step].w) {
      r.step++; r.t = 0;
      if (r.step >= STEP_DEFS.length) { finishRun(c, t); return; }
    }
    syncRun(t);
  }
  function syncRun(t) {
    const root = document.getElementById('turn-' + t.id); if (!root) return;
    const T = tplOf(t); const prog = progressOf(t);
    $$('.step', root).forEach((li, i) => {
      const st = stepState(t, i);
      if (li.dataset.state === st) return;
      li.dataset.state = st; li.className = 'step ' + st;
      li.querySelector('.node').innerHTML = nodeInner(st);
      li.querySelector('.dur').textContent = st === 'done' ? T.steps[STEP_DEFS[i].key][1] : st === 'active' ? '…' : '';
    });
    T.lanes.forEach((ln, i) => {
      const el = root.querySelector(`[data-lane="${i}"]`); if (!el) return;
      const p = prog.lanes[i];
      el.querySelector('.bar i').style.setProperty('--p', Math.round(p * 100) + '%');
      el.querySelector('[data-lane-pct]').textContent = p >= 1 ? 'Done' : Math.round(p * 100) + '%';
      el.querySelector('[data-lane-task]').textContent = laneTask(ln, p);
      el.classList.toggle('done', p >= 1);
    });
    const set = (sel, v) => { const e = root.querySelector(sel); if (e) e.textContent = v; };
    set('[data-run-elapsed]', fmtDur(prog.seconds));
    set('[data-run-tasks]', `${prog.tasks}/${T.metrics.tasks}`);
    set('[data-run-tokens]', nf.format(prog.tokens));
    set('[data-run-cost]', '$' + prog.cost.toFixed(2));
    set('[data-run-receipts]', String(prog.receipts));
  }
  function finishRun(c, t) {
    clearTimers(t); t.phase = 'done'; t.streamed = false; t.collapsed = false;
    const T = tplOf(t);
    refreshTurn(c, t); syncChrome();
    announce(`Run complete: ${T.findings.length} ${T.findingsTitle.toLowerCase()}.`);
    if (!viewing(c)) toast(`<b>${esc(shorten(c.title, 40))}</b> finished · ${T.findings.length} ${esc(T.findingsTitle.toLowerCase())}`, { icon: 'check-circle', action: { label: 'View', fn: () => go('#/c/' + c.id) } });
  }
  function stopRun(c, t) {
    clearTimers(t); t.phase = 'stopped';
    refreshTurn(c, t); syncChrome();
    toast('Run stopped. Receipts for the finished steps are kept.', { icon: 'info' });
  }
  function streamAnswer(c, t) {
    t.streamed = true;
    const root = document.querySelector(`[data-answer="${t.id}"]`);
    if (!root || !root.classList.contains('streaming')) return;
    const T = tplOf(t); const paras = $$('[data-stream]', root); const words = T.summary.map((p) => p.split(' '));
    const caret = document.createElement('span'); caret.className = 'caret';
    let pi = 0, wi = 0;
    const step = () => {
      if (!root.isConnected) return;
      if (pi >= paras.length) { caret.remove(); root.classList.remove('streaming'); return; }
      const w = words[pi]; const n = Math.min(w.length, wi + 2);
      paras[pi].textContent = w.slice(0, n).join(' '); paras[pi].appendChild(caret);
      wi = n; if (wi >= w.length) { pi++; wi = 0; }
      setTimeout(step, 34);
    };
    step();
  }
  let titleIv = null;
  function typeTitle(c, title) {
    clearInterval(titleIv);
    if (S.still || reduceMotion) { c.title = title; updateTitleEls(c); return; }
    let i = 0;
    titleIv = setInterval(() => { i++; c.title = title.slice(0, i); updateTitleEls(c); if (i >= title.length) clearInterval(titleIv); }, 24);
  }
  function updateTitleEls(c) {
    $$(`[data-title-for="${c.id}"]`).forEach((el) => { const t = el.querySelector('.conv-title') || el; t.textContent = c.title || '…'; });
    if (viewing(c)) updateDocTitle();
  }
  function scrollTurnIntoView(t) {
    const el = document.getElementById('turn-' + t.id); if (!el) return;
    el.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  /* objectives */
  function submitObjective() {
    const ta = $('#cmp-input'); const text = ta.value.trim();
    if (!text) { nudgeComposer(); return; }
    if (S.viewer === 'out') { S.pendingObjective = text; openSignIn(text); return; }
    const r = S.route; const tpl = pickTemplate(text);
    const c = r.name === 'conversation' ? conv(r.id) : null;
    const turn = makeTurn({ objective: text, tpl, mode: S.mode, depth: S.depth, ctx: S.ctx.slice(), phase: 'planning', time: nowTime() });
    turn.streamed = false; turn.collapsed = false;
    if (c) {
      if (c.turns.some((t) => t.phase === 'planning')) { toast('OV3 is still planning. Try again in a moment.', { icon: 'info' }); return; }
      c.turns.filter((t) => t.phase === 'awaiting').forEach((t) => { t.phase = 'cancelled'; t.superseded = true; refreshTurn(c, t); });
      c.turns.push(turn); bringToTop(c);
      $('#thread').insertAdjacentHTML('beforeend', `<div class="turn" id="turn-${turn.id}">${turnInner(c, turn)}</div>`);
      scrollTurnIntoView(turn);
      startPlanning(c, turn);
    } else {
      const nc = { id: nextId('c'), title: NEW_TITLE, projectId: r.name === 'project' ? r.id : null, pinned: false, group: 'today', archived: false, turns: [turn] };
      S.convs.unshift(nc);
      if (nc.projectId) S.expanded.add(nc.projectId);
      startPlanning(nc, turn);
      go('#/c/' + nc.id);
    }
    ta.value = ''; S.ctx = []; S.pendingStarter = null; renderChips(); autosize(); updateComposer();
  }
  function bringToTop(c) { S.convs = [c, ...S.convs.filter((x) => x !== c)]; c.group = 'today'; }
  function newObjective() {
    closeDialogs();
    if (S.route.name === 'new') { focusComposer(); return; }
    go('#/'); setTimeout(focusComposer, 60);
  }
  function useStarter(key) {
    const st = STARTERS.find((s) => s.key === key); if (!st) return;
    S.pendingStarter = key; S.mode = st.mode; updateComposer();
    typeInto(st.fill);
  }

  /* ================================================================ popovers */
  const pop = { el: null, scrim: null, trigger: null, opts: {} };
  function openPopover(trigger, html, opts = {}) {
    closePopover(false);
    const el = document.createElement('div');
    el.className = 'popover' + (opts.wide ? ' wide' : '');
    el.dataset.pane = String(opts.startPane || 1);
    el.innerHTML = opts.pane2
      ? `<div class="pop-track"><div class="pop-pane" data-p="1" role="menu" aria-label="${esc(opts.label || 'Menu')}">${html}</div><div class="pop-pane" data-p="2" role="menu" aria-label="Move to project">${opts.pane2}</div></div>`
      : `<div class="pop-pane solo" data-p="1" role="menu" aria-label="${esc(opts.label || 'Menu')}">${html}</div>`;
    document.body.appendChild(el);
    pop.el = el; pop.trigger = trigger; pop.opts = opts;
    if (trigger) { trigger.setAttribute('aria-expanded', 'true'); const row = trigger.closest('.conv'); if (row) row.classList.add('menu-open'); }
    hideTip();
    if (isMobile()) {
      el.classList.add('sheet');
      const s = document.createElement('div'); s.className = 'pop-scrim'; document.body.insertBefore(s, el); pop.scrim = s;
    }
    sizePopover();
    if (!isMobile()) placePopover(opts.place || 'below-start');
    focusPane();
  }
  function activePane() { return pop.el && pop.el.querySelector(`.pop-pane[data-p="${pop.el.dataset.pane}"]`); }
  function sizePopover() { const p = activePane(); if (!p || !pop.el.querySelector('.pop-track')) return; pop.el.style.height = (p.offsetHeight + 14) + 'px'; }
  function placePopover(place) {
    const el = pop.el, t = pop.trigger; if (!el || !t || !t.isConnected) return;
    const r = t.getBoundingClientRect(); const w = el.offsetWidth; const h = el.offsetHeight; const W = innerWidth, H = innerHeight;
    let x = r.left, y = r.bottom + 6, up = false;
    if (place === 'below-end') x = r.right - w;
    if (place === 'above-start') up = true;
    if (place !== 'right-end') {
      if (!up && y + h > H - 8 && r.top - h - 6 >= 8) up = true;
      if (up && r.top - h - 6 < 8) up = false;
    }
    if (place === 'right-end') x = r.right + 10;
    x = clamp(x, 8, Math.max(8, W - w - 8));
    el.style.left = x + 'px';
    if (place === 'right-end') { el.style.top = 'auto'; el.style.bottom = clamp(H - r.bottom, 8, Math.max(8, H - h - 8)) + 'px'; }
    else if (up) { el.style.top = 'auto'; el.style.bottom = (H - r.top + 6) + 'px'; }
    else { el.style.bottom = 'auto'; el.style.top = clamp(y, 8, Math.max(8, H - h - 8)) + 'px'; }
    el.style.setProperty('--ox', clamp(r.left + r.width / 2 - x, 0, w) + 'px');
    el.style.setProperty('--oy', (up || place === 'right-end' ? h : 0) + 'px');
  }
  function focusPane() {
    const p = activePane(); if (!p) return;
    const f = p.querySelector('input') || p.querySelector('.mi:not([aria-disabled="true"])') || p.querySelector('.mi');
    if (f) f.focus({ preventScroll: true });
  }
  function switchPane(n) { if (!pop.el) return; pop.el.dataset.pane = String(n); sizePopover(); if (!isMobile()) placePopover(pop.opts.place || 'below-start'); focusPane(); }
  function closePopover(restore = true) {
    if (!pop.el) return;
    const t = pop.trigger; const hadFocus = pop.el.contains(document.activeElement);
    pop.el.remove(); if (pop.scrim) pop.scrim.remove();
    if (t) { t.setAttribute('aria-expanded', 'false'); const row = t.closest('.conv'); if (row) row.classList.remove('menu-open'); }
    pop.el = pop.scrim = pop.trigger = null; pop.opts = {};
    if (restore && hadFocus && t && t.isConnected) t.focus({ preventScroll: true });
  }
  function popKey(e) {
    const p = activePane(); if (!p) return;
    const items = $$('.mi', p); const i = items.indexOf(document.activeElement);
    const inInput = document.activeElement && document.activeElement.tagName === 'INPUT';
    if (e.key === 'Escape') {
      e.preventDefault();
      if (pop.el.dataset.pane === '2' && (pop.opts.startPane || 1) === 1) { switchPane(1); return; }
      closePopover(); return;
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); (items[i + 1] || items[0])?.focus(); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); (i <= 0 ? items[items.length - 1] : items[i - 1])?.focus(); return; }
    if (e.key === 'Home' && !inInput) { e.preventDefault(); items[0]?.focus(); return; }
    if (e.key === 'End' && !inInput) { e.preventDefault(); items[items.length - 1]?.focus(); return; }
    if (e.key === 'ArrowRight' && document.activeElement?.dataset.action === 'pane2') { e.preventDefault(); switchPane(2); return; }
    if (e.key === 'ArrowLeft' && pop.el.dataset.pane === '2' && !inInput && (pop.opts.startPane || 1) === 1) { e.preventDefault(); switchPane(1); return; }
    if (e.key === 'Tab') closePopover(false);
  }

  /* menus */
  function projectOptions(c, q) {
    const list = PROJECTS.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));
    if (!list.length) return `<div class="m-empty">No project matches “${esc(q)}”</div>`;
    return list.map((p) => {
      const cur = c.projectId === p.id;
      return `<button class="mi pc-${p.color}${cur ? ' current' : ''}" role="menuitemradio" aria-checked="${cur}" data-action="move-to" data-id="${c.id}" data-proj="${p.id}">${icon('folder', 'i-sm proj-sw')}<span class="mi-text">${esc(p.name)}</span>${cur ? `<span class="mi-check">${icon('check', 'i-sm')}</span>` : ''}</button>`;
    }).join('');
  }
  function convMenuParts(c) {
    const main = `<button class="mi" role="menuitem" data-action="share" data-id="${c.id}">${icon('share', 'i-sm')}Share</button>
      <button class="mi" role="menuitem" data-action="rename" data-id="${c.id}">${icon('pencil', 'i-sm')}Rename</button>
      <button class="mi" role="menuitem" data-action="pane2" aria-haspopup="menu">${icon('folder-move', 'i-sm')}Move to project<span class="mi-end">${icon('chev-right', 'i-xs')}</span></button>
      <button class="mi" role="menuitem" data-action="pin" data-id="${c.id}">${icon('pin', 'i-sm')}${c.pinned ? 'Unpin' : 'Pin'}</button>
      <button class="mi" role="menuitem" data-action="archive" data-id="${c.id}">${icon('archive', 'i-sm')}Archive</button>
      <div class="msep" role="separator"></div>
      <button class="mi danger" role="menuitem" data-action="delete" data-id="${c.id}">${icon('trash', 'i-sm')}Delete</button>`;
    const move = `<div class="pane-head"><button class="icon-btn sm" data-action="pane1" aria-label="Back">${icon('chev-left', 'i-sm')}</button><b>Move to project</b></div>
      <label class="msearch">${icon('search', 'i-xs')}<input type="text" placeholder="Find a project" data-role="proj-filter" data-id="${c.id}" aria-label="Find a project" autocomplete="off"></label>
      <div data-role="proj-options">${projectOptions(c, '')}</div>
      <div class="msep" role="separator"></div>
      ${c.projectId ? `<button class="mi" role="menuitem" data-action="move-to" data-id="${c.id}" data-proj="">${icon('folder-x', 'i-sm')}Remove from project</button>` : ''}
      <button class="mi" role="menuitem" data-action="new-project">${icon('folder-plus', 'i-sm')}New project<span class="mi-end"><span class="badge-soon">Soon</span></span></button>`;
    return { main, move };
  }
  function openConvMenu(trigger, opts = {}) {
    const id = trigger.dataset.id || trigger.dataset.conv; const c = conv(id); if (!c) return;
    if (pop.el && pop.trigger === trigger) { closePopover(); return; }
    const { main, move } = convMenuParts(c);
    openPopover(trigger, main, { pane2: move, label: `Options for ${c.title}`, place: opts.place || 'below-start', startPane: opts.pane || 1 });
  }
  function openProjMenu(btn) {
    const p = projectById(btn.dataset.proj); if (!p) return;
    if (pop.el && pop.trigger === btn) { closePopover(); return; }
    const html = `<a class="mi" role="menuitem" href="#/p/${p.id}" data-action="close-pop">${icon('folder', 'i-sm')}Open project</a>
      <div class="msep" role="separator"></div><div class="mlabel">Manage · coming soon</div>
      ${[['pencil', 'Rename'], ['sliders', 'Project settings'], ['archive', 'Archive project']].map(([ic, l]) => `<button class="mi" role="menuitem" aria-disabled="true">${icon(ic, 'i-sm')}${l}<span class="mi-end"><span class="badge-soon">Soon</span></span></button>`).join('')}`;
    openPopover(btn, html, { label: `Options for ${p.name}` });
  }
  function openAccountMenu(btn) {
    if (pop.el && pop.trigger === btn) { closePopover(); return; }
    const html = `<div class="pop-head"><span class="avatar">SJ</span><div><b>Sidney Jones</b><span>SideFX workspace</span></div></div>
      <button class="mi" role="menuitem" aria-disabled="true">${icon('sliders', 'i-sm')}Settings<span class="mi-end"><span class="badge-soon">Soon</span></span></button>
      <button class="mi" role="menuitem" data-action="shortcuts">${icon('keyboard', 'i-sm')}Keyboard shortcuts<span class="mi-end">${keys(MOD, '/')}</span></button>
      <a class="mi" role="menuitem" href="https://www.sidefx.io" target="_blank" rel="noopener" data-action="close-pop">${icon('globe', 'i-sm')}SideFX website<span class="mi-end">${icon('external', 'i-xs')}</span></a>
      <div class="msep" role="separator"></div>
      <button class="mi" role="menuitem" data-action="signout">${icon('logout', 'i-sm')}Sign out</button>`;
    openPopover(btn, html, { label: 'Account', place: btn.dataset.place || 'above-start' });
  }
  function openPlusMenu(btn) {
    if (pop.el && pop.trigger === btn) { closePopover(); return; }
    const html = `<div class="mlabel">Add context</div>
      <button class="mi" role="menuitem" data-action="add-files">${icon('clip', 'i-sm')}<span class="mi-text">Upload files<small>Documents, logs and specs</small></span></button>
      <button class="mi" role="menuitem" data-action="add-repo">${icon('branch', 'i-sm')}<span class="mi-text">Add a repository<small>Scope reads to a repository</small></span></button>
      <div class="msep" role="separator"></div>
      <button class="mi" role="menuitem" data-action="soon-groups">${icon('hexagons', 'i-sm')}<span class="mi-text">Attach a capability group<small>Reuse a reviewed set of capabilities</small></span><span class="mi-end"><span class="badge-soon">Soon</span></span></button>`;
    openPopover(btn, html, { label: 'Add context', wide: true });
  }
  function openModeMenu(btn) {
    if (pop.el && pop.trigger === btn) { closePopover(); return; }
    const html = `<div class="mlabel">Work mode</div>${Object.entries(MODES).map(([k, m]) => `<button class="mi${S.mode === k ? ' current' : ''}" role="menuitemradio" aria-checked="${S.mode === k}" data-action="set-mode" data-mode="${k}">${icon(m.icon, 'i-sm')}<span class="mi-text">${esc(m.long)}<small>${esc(m.desc)}</small></span>${S.mode === k ? `<span class="mi-check">${icon('check', 'i-sm')}</span>` : ''}</button>`).join('')}`;
    openPopover(btn, html, { label: 'Work mode', wide: true });
  }
  function openNetMenu(btn) {
    if (pop.el && pop.trigger === btn) { closePopover(); return; }
    const ic = { quick: 'bolt', standard: 'network', deep: 'layers' };
    const html = `<div class="pop-head"><span class="pulse"></span><div><b>OV3 network</b><span>4 of 4 agents ready · median 165 ms</span></div></div>
      <div class="mlabel">Depth</div>${Object.entries(DEPTHS).map(([k, d]) => `<button class="mi${S.depth === k ? ' current' : ''}" role="menuitemradio" aria-checked="${S.depth === k}" data-action="set-depth" data-depth="${k}">${icon(ic[k], 'i-sm')}<span class="mi-text">${esc(d.label)}<small>${esc(d.desc)}</small></span>${S.depth === k ? `<span class="mi-check">${icon('check', 'i-sm')}</span>` : ''}</button>`).join('')}
      <div class="msep" role="separator"></div><a class="mi" role="menuitem" href="#/network" data-action="close-pop">${icon('network', 'i-sm')}View the network<span class="mi-end">${icon('arrow-right', 'i-xs')}</span></a>`;
    openPopover(btn, html, { label: 'OV3 network and depth', wide: true, place: 'below-end' });
  }

  /* ===================================================== conversation actions */
  function flashConv(id) {
    requestAnimationFrame(() => $$(`.sidebar .conv[data-conv="${id}"]`).forEach((row) => {
      row.classList.remove('flash'); void row.offsetWidth; row.classList.add('flash');
      row.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
    }));
  }
  function bump(pid) {
    const el = $(`.sidebar .proj[data-proj="${pid}"] .proj-count`); if (!el) return;
    el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  }
  function moveConv(id, projectId, undoable = true) {
    const c = conv(id); if (!c) return;
    projectId = projectId || null; const prev = c.projectId;
    closePopover(false);
    if (prev === projectId) return;
    c.projectId = projectId;
    if (projectId) S.expanded.add(projectId);
    S.sections.projects = true;
    renderSidebar(); renderTopbar();
    if (['project', 'projects', 'network'].includes(S.route.name)) renderMain();
    flashConv(id); if (projectId) bump(projectId); else if (prev) bump(prev);
    const t = esc(shorten(c.title, 42));
    const msg = projectId ? `Moved <b>${t}</b> to ${esc(projectById(projectId).name)}` : `Removed <b>${t}</b> from ${esc(projectById(prev).name)}`;
    toast(msg, { icon: projectId ? 'folder-move' : 'folder-x', action: undoable ? { label: 'Undo', fn: () => moveConv(id, prev, false) } : null });
    announce(msg.replace(/<[^>]+>/g, ''));
  }
  function togglePin(id) {
    const c = conv(id); if (!c) return; closePopover(false);
    c.pinned = !c.pinned; S.sections.pinned = true;
    renderSidebar(); flashConv(id);
    toast(c.pinned ? `Pinned <b>${esc(shorten(c.title, 42))}</b>` : `Unpinned <b>${esc(shorten(c.title, 42))}</b>`, { icon: 'pin', action: { label: 'Undo', fn: () => { c.pinned = !c.pinned; renderSidebar(); flashConv(id); } } });
  }
  function archiveConv(id) {
    const c = conv(id); if (!c) return; closePopover(false);
    c.archived = true;
    if (viewing(c)) go('#/'); else { renderSidebar(); if (S.route.name !== 'conversation' && S.route.name !== 'new') renderMain(); }
    toast(`Archived <b>${esc(shorten(c.title, 42))}</b>`, { icon: 'archive', action: { label: 'Undo', fn: () => { c.archived = false; renderSidebar(); flashConv(id); } } });
  }
  function confirmDelete(id) {
    const c = conv(id); if (!c) return; closePopover(false);
    openDialog(`<div class="dlg-inner"><div class="dlg-art danger">${icon('trash', 'i-lg')}</div><h2 id="dlg-title">Delete this conversation?</h2><p>This deletes <b>${esc(c.title)}</b> and its run history. It can’t be undone.</p></div>
      <div class="dlg-actions"><button class="btn btn-ghost" data-action="dlg-close">Cancel</button><button class="btn btn-danger" data-action="confirm-delete" data-id="${c.id}">${icon('trash', 'i-sm')}Delete</button></div>`);
  }
  function deleteConv(id) {
    const c = conv(id); closeDialogs(); if (!c) return;
    c.turns.forEach(clearTimers); c.deleted = true;
    if (viewing(c)) go('#/'); else { renderSidebar(); if (S.route.name !== 'new') renderMain(); }
    toast('Conversation deleted', { icon: 'trash' });
  }
  function startRename(id) {
    const c = conv(id); if (!c) return; closePopover(false);
    const sideVisible = isMobile() ? S.drawer : S.sideOpen;
    if (!sideVisible) { openRenameDialog(c); return; }
    if (c.projectId && !c.pinned) S.expanded.add(c.projectId);
    S.sections[c.pinned ? 'pinned' : c.projectId ? 'projects' : 'convs'] = true;
    renderSidebar();
    const row = $(`.sidebar .conv[data-conv="${id}"]`); if (!row) { openRenameDialog(c); return; }
    const link = row.querySelector('.conv-link');
    const input = document.createElement('input');
    input.className = 'rename'; input.value = c.title; input.setAttribute('aria-label', 'Conversation name');
    link.replaceWith(input); row.draggable = false;
    input.focus(); input.select();
    let done = false;
    const finish = (save) => {
      if (done) return; done = true;
      const v = input.value.trim();
      if (save && v && v !== c.title) { c.title = v; toast(`Renamed to <b>${esc(shorten(v, 48))}</b>`, { icon: 'pencil', duration: 3000 }); }
      renderSidebar(); renderTopbar(); updateDocTitle(); flashConv(id);
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
    });
    input.addEventListener('blur', () => finish(true));
  }
  function openRenameDialog(c) {
    openDialog(`<div class="dlg-inner"><button class="icon-btn sm dlg-x" data-action="dlg-close" aria-label="Close">${icon('x', 'i-sm')}</button><h2 id="dlg-title">Rename conversation</h2><label class="msearch">${icon('pencil', 'i-xs')}<input id="rename-input" value="${esc(c.title)}" aria-label="Conversation name"></label></div>
      <div class="dlg-actions"><button class="btn btn-ghost" data-action="dlg-close">Cancel</button><button class="btn btn-primary" data-action="rename-save" data-id="${c.id}">Save</button></div>`);
    const inp = $('#rename-input'); inp.focus(); inp.select();
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); saveRename(c.id); } });
  }
  function saveRename(id) {
    const c = conv(id); const v = ($('#rename-input')?.value || '').trim(); closeDialogs();
    if (c && v && v !== c.title) { c.title = v; renderSidebar(); renderTopbar(); updateDocTitle(); toast(`Renamed to <b>${esc(shorten(v, 48))}</b>`, { icon: 'pencil', duration: 3000 }); }
  }
  function shareConv() {
    closePopover(false);
    try { navigator.clipboard.writeText(location.href.split('?')[0]).catch(() => {}); } catch (_) { /* clipboard unavailable */ }
    toast('Link copied', { icon: 'link', duration: 2600 });
  }
  function copyAnswer(btn, t) {
    const T = tplOf(t);
    const text = [t.objective, '', ...T.summary, '', `${T.findingsTitle}:`, ...T.findings.map((f) => `- ${f.id} ${f.title}: ${f.text}`), '', 'Recommended actions:', ...T.actions.map((a, i) => `${i + 1}. ${a.text}`)].join('\n');
    try { navigator.clipboard.writeText(text).catch(() => {}); } catch (_) { /* clipboard unavailable */ }
    btn.classList.add('ok'); btn.innerHTML = icon('check', 'i-sm');
    setTimeout(() => { btn.classList.remove('ok'); btn.innerHTML = icon('copy', 'i-sm'); }, 1600);
    toast('Copied the summary and findings', { icon: 'copy', duration: 2600 });
  }

  /* ============================================================ drag and drop */
  let dragId = null;
  function makeGhost(title) {
    const g = document.createElement('div'); g.className = 'ghost';
    g.innerHTML = `${icon('chat', 'i-sm')}<span>${esc(shorten(title, 34))}</span>`;
    document.body.appendChild(g); return g;
  }
  function clearDrop() { $$('.drop-ok').forEach((e) => e.classList.remove('drop-ok')); }
  function endDrag() {
    dragId = null; clearDrop(); app.classList.remove('dragging');
    $$('.conv.is-dragging').forEach((e) => e.classList.remove('is-dragging'));
  }
  function bindDrag() {
    const side = $('#sidebar');
    side.addEventListener('dragstart', (e) => {
      const row = e.target.closest && e.target.closest('.conv[draggable="true"]'); if (!row) return;
      dragId = row.dataset.conv; const c = conv(dragId);
      row.classList.add('is-dragging'); app.classList.add('dragging'); closePopover(false); hideTip();
      e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId);
      const g = makeGhost(c.title); g.style.left = '-400px'; g.style.top = '-100px';
      try { e.dataTransfer.setDragImage(g, 18, 17); } catch (_) { /* default image */ }
      setTimeout(() => g.remove(), 0);
    });
    side.addEventListener('dragover', (e) => {
      if (!dragId) return; const c = conv(dragId);
      const proj = e.target.closest('.proj'); const sec = e.target.closest('.sec[data-sec="convs"]');
      clearDrop();
      if (proj && proj.dataset.proj !== c.projectId) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; proj.classList.add('drop-ok'); }
      else if (sec && c.projectId) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; sec.classList.add('drop-ok'); }
    });
    side.addEventListener('dragleave', (e) => { if (!side.contains(e.relatedTarget)) clearDrop(); });
    side.addEventListener('drop', (e) => {
      if (!dragId) return; e.preventDefault();
      const id = dragId; const proj = e.target.closest('.proj'); const sec = e.target.closest('.sec[data-sec="convs"]');
      endDrag();
      if (proj) moveConv(id, proj.dataset.proj); else if (sec) moveConv(id, null);
    });
    document.addEventListener('dragend', endDrag);
  }
  function demoDrag(id) {
    const c = conv(id); if (!c) return;
    const row = $(`.sidebar .conv[data-conv="${id}"]`);
    const target = PROJECTS.find((p) => p.id !== c.projectId);
    const proj = target && $(`.sidebar .proj[data-proj="${target.id}"]`);
    if (!row || !proj) return;
    app.classList.add('dragging'); row.classList.add('is-dragging'); proj.classList.add('drop-ok');
    const r = proj.querySelector('.proj-row').getBoundingClientRect();
    const g = makeGhost(c.title); g.style.left = (r.left + 92) + 'px'; g.style.top = (r.top + 27) + 'px';
  }

  /* ================================================================== dialogs */
  function openDialog(html, opts = {}) {
    const d = $('#dlg');
    d.className = 'dlg' + (opts.wide ? ' wide' : '');
    d.innerHTML = html;
    const h = d.querySelector('h2'); if (h) { h.id = 'dlg-title'; d.setAttribute('aria-labelledby', 'dlg-title'); }
    if (!d.open) d.showModal();
    const f = d.querySelector('input, .btn-primary, .btn-danger, .btn-accent') || d.querySelector('button');
    if (f) f.focus();
  }
  function closeDialogs() { const d = $('#dlg'); if (d.open) d.close(); const p = $('#palette'); if (p.open) p.close(); }
  function openSignIn(pending) {
    openDialog(`<div class="dlg-inner"><button class="icon-btn sm dlg-x" data-action="dlg-close" aria-label="Close">${icon('x', 'i-sm')}</button><div class="dlg-art">${icon('brand', 'i-lg')}</div><h2>${pending ? 'Sign in to run this objective' : 'Sign in to SideFX'}</h2><p>OV3 runs objectives as you, inside the scope you approve, and keeps every receipt with your account.${pending ? ' Your objective is kept.' : ''}</p>${pending ? `<div class="pending-obj">${icon('target', 'i-xs')}<span>${esc(shorten(pending, 150))}</span></div>` : ''}</div>
      <div class="dlg-actions stack"><button class="btn btn-primary sso" data-action="do-signin">${icon('brand', 'i-sm')}Continue with SideFX</button><span class="lead">New to SideFX? <a href="https://www.sidefx.io/get-started" target="_blank" rel="noopener">Get started</a></span></div>`);
  }
  function doSignIn() {
    closeDialogs(); S.viewer = 'in'; render();
    toast('Signed in as <b>Sidney Jones</b>', { icon: 'check-circle', duration: 3000 });
    if (S.pendingObjective) { const ta = $('#cmp-input'); ta.value = S.pendingObjective; S.pendingObjective = null; submitObjective(); }
  }
  function signOut() {
    closePopover(false); S.viewer = 'out'; S.pendingObjective = null;
    if (S.route.name === 'new') render(); else go('#/');
    toast('Signed out', { icon: 'logout', duration: 2600 });
  }
  function openShortcuts() {
    closePopover(false);
    const rows = [['Search and jump', [MOD, 'K']], ['New objective', [MOD, SHIFT, 'O']], ['Open or close the sidebar', [MOD, SHIFT, 'S']], ['Focus the composer', ['/']], ['Send the objective', ['Enter']], ['New line', [SHIFT, 'Enter']], ['Close a menu or dialog', ['Esc']], ['Keyboard shortcuts', [MOD, '/']]];
    openDialog(`<div class="dlg-inner"><button class="icon-btn sm dlg-x" data-action="dlg-close" aria-label="Close">${icon('x', 'i-sm')}</button><div class="dlg-art">${icon('keyboard', 'i-lg')}</div><h2>Keyboard shortcuts</h2><table class="kbd-table"><tbody>${rows.map(([l, k]) => `<tr><td>${l}</td><td>${keys(...k)}</td></tr>`).join('')}</tbody></table></div>
      <div class="dlg-actions"><button class="btn btn-ghost" data-action="dlg-close">Close</button></div>`);
  }
  function openProjectsSoon() {
    closePopover(false);
    const items = ['Create, rename, color and archive projects', 'Project instructions that every objective inherits', 'Shared context: files and repositories', 'Members, roles and default capability groups'];
    openDialog(`<div class="dlg-inner"><button class="icon-btn sm dlg-x" data-action="dlg-close" aria-label="Close">${icon('x', 'i-sm')}</button><div class="dlg-art gold">${icon('folder-plus', 'i-lg')}</div><h2>Managing projects is coming soon</h2><p>Today you can move conversations into the projects you already have. Next:</p><ul class="dlg-list">${items.map((t) => `<li>${icon('check', 'i-sm')}<span>${t}</span></li>`).join('')}</ul></div>
      <div class="dlg-actions"><button class="btn btn-ghost" data-action="dlg-close">Close</button><a class="btn btn-primary" href="#/projects" data-action="dlg-close">See what’s planned</a></div>`);
  }
  function openReceipts(c, t) {
    const T = tplOf(t); const rc = receiptsFor(T, t);
    openDialog(`<div class="dlg-inner"><button class="icon-btn sm dlg-x" data-action="dlg-close" aria-label="Close">${icon('x', 'i-sm')}</button><div class="dlg-art">${icon('receipt', 'i-lg')}</div><h2>Receipts</h2><p>Every step of <b>${esc(T.runId)}</b> left a receipt: what ran, which agent ran it, and a SHA-256 digest of what it produced.</p>
      <table class="rc-table"><thead><tr><th>Receipt</th><th>Digest</th><th class="t">Recorded</th></tr></thead><tbody>${rc.map((r) => `<tr><td>${icon('receipt', 'i-xs')}${esc(r.name)}</td><td><code>${esc(r.digest)}</code></td><td class="t">${esc(r.at)}</td></tr>`).join('')}</tbody></table></div>
      <div class="dlg-actions"><span class="lead">${rc.length} receipts · every digest verified</span><button class="btn btn-ghost" data-action="dlg-close">Close</button></div>`, { wide: true });
  }

  /* ========================================================== command palette */
  const pal = { items: [], sel: 0 };
  function paletteItems() {
    const out = [];
    const add = (group, label, ic, run, hint = '', extra = {}) => out.push({ group, label, icon: ic, run, hint, ...extra });
    if (S.viewer === 'out') {
      add('Actions', 'New objective', 'compose', newObjective);
      add('Actions', 'Sign in', 'user', () => openSignIn(''));
      return out;
    }
    add('Actions', 'New objective', 'compose', newObjective, keys(MOD, SHIFT, 'O'));
    add('Actions', S.sideOpen ? 'Close the sidebar' : 'Open the sidebar', 'sidebar', toggleSidebar, keys(MOD, SHIFT, 'S'));
    add('Actions', 'Keyboard shortcuts', 'keyboard', openShortcuts, keys(MOD, '/'));
    add('Go to', 'OV3 network', 'network', () => go('#/network'));
    add('Go to', 'Projects', 'folders', () => go('#/projects'), '<span class="badge-soon">Soon</span>');
    add('Go to', 'Capability groups', 'hexagons', () => go('#/capabilities'), '<span class="badge-soon">Soon</span>');
    visibleConvs().forEach((c, i) => {
      const p = c.projectId ? projectById(c.projectId) : null;
      add('Conversations', c.title, 'chat', () => go('#/c/' + c.id), esc(p ? p.name : GROUP_LABEL[c.group]), { recent: i < 5, sub: p ? p.name : '' });
    });
    PROJECTS.forEach((p) => add('Projects', p.name, 'folder', () => go('#/p/' + p.id), `${countIn(p.id)} conversations`, { cls: `proj pc-${p.color}` }));
    return out;
  }
  function hl(text, q) {
    if (!q) return esc(text);
    const i = text.toLowerCase().indexOf(q); if (i < 0) return esc(text);
    return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  }
  function renderPalette(q) {
    const list = $('#pal-list'); const ql = q.trim().toLowerCase(); const all = paletteItems();
    const items = ql ? all.filter((it) => it.label.toLowerCase().includes(ql) || (it.sub || '').toLowerCase().includes(ql)) : all.filter((it) => it.group !== 'Conversations' || it.recent);
    pal.items = items; pal.sel = clamp(pal.sel, 0, Math.max(0, items.length - 1));
    if (!items.length) { list.innerHTML = `<div class="pal-empty">No results for “${esc(q)}”</div>`; return; }
    let html = '', g = '';
    items.forEach((it, i) => {
      if (it.group !== g) { g = it.group; html += `<div class="pal-group" role="presentation">${esc(g)}</div>`; }
      html += `<button class="pal-item${it.cls ? ' ' + it.cls : ''}" role="option" id="pal-${i}" data-pal="${i}" aria-selected="${i === pal.sel}" tabindex="-1">${icon(it.icon, 'i-sm')}<span class="pal-t">${hl(it.label, ql)}</span><span class="hint">${it.hint || ''}</span></button>`;
    });
    list.innerHTML = html;
    $('#pal-input').setAttribute('aria-activedescendant', 'pal-' + pal.sel);
  }
  function movePal(d) {
    if (!pal.items.length) return;
    pal.sel = (pal.sel + d + pal.items.length) % pal.items.length;
    $$('.pal-item').forEach((b) => b.setAttribute('aria-selected', String(+b.dataset.pal === pal.sel)));
    const el = $('#pal-' + pal.sel); if (el) el.scrollIntoView({ block: 'nearest' });
    $('#pal-input').setAttribute('aria-activedescendant', 'pal-' + pal.sel);
  }
  function runPal(i) { const it = pal.items[i]; if (!it) return; $('#palette').close(); it.run(); }
  function openPalette(q = '') {
    closePopover(false); const d = $('#palette');
    d.innerHTML = `<div class="pal-search">${icon('search')}<input type="text" id="pal-input" placeholder="Search conversations, projects and actions" aria-label="Search conversations, projects and actions" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="pal-list" aria-autocomplete="list"><kbd>Esc</kbd></div><div class="pal-list" id="pal-list" role="listbox" aria-label="Results"></div><div class="pal-foot"><span>${keys('↑', '↓')}Move</span><span>${keys('Enter')}Open</span><span>${keys('Esc')}Close</span></div>`;
    if (!d.open) d.showModal();
    const input = $('#pal-input'); input.value = q; pal.sel = 0; renderPalette(q); input.focus();
    input.addEventListener('input', () => { pal.sel = 0; renderPalette(input.value); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); movePal(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); movePal(-1); }
      else if (e.key === 'Enter') { e.preventDefault(); runPal(pal.sel); }
    });
  }

  /* ========================================================= toasts and tips */
  function toast(html, opts = {}) {
    const host = $('#toasts'); const duration = opts.duration || 5200;
    const m = $('#main').getBoundingClientRect(); host.style.left = (m.left + m.width / 2) + 'px';
    while (host.children.length >= 3) host.firstElementChild.remove();
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status');
    t.style.setProperty('--t', duration + 'ms');
    t.innerHTML = `${icon(opts.icon || 'check-circle', 'i-sm')}<span class="tx">${html}</span>${opts.action ? `<button class="ta" type="button">${esc(opts.action.label)}</button>` : ''}`;
    host.appendChild(t);
    let remaining = duration, start = Date.now(), timer = null;
    const kill = () => { if (t._dead) return; t._dead = true; clearTimeout(timer); t.classList.add('out'); setTimeout(() => t.remove(), 260); };
    timer = setTimeout(kill, remaining);
    t.addEventListener('mouseenter', () => { clearTimeout(timer); remaining -= Date.now() - start; t.classList.add('hold'); });
    t.addEventListener('mouseleave', () => { start = Date.now(); t.classList.remove('hold'); timer = setTimeout(kill, Math.max(800, remaining)); });
    if (opts.action) t.querySelector('.ta').addEventListener('click', () => { opts.action.fn(); kill(); });
    if (S.still) { clearTimeout(timer); }
  }
  function announce(msg) { const l = $('#live'); l.textContent = ''; setTimeout(() => { l.textContent = msg; }, 30); }
  const tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('role', 'tooltip');
  let tipTimer = null, tipFor = null;
  function showTip(el) {
    tipFor = el;
    tip.innerHTML = esc(el.dataset.tip) + (el.dataset.kbd ? ' ' + keys(...el.dataset.kbd.split(' ')) : '');
    tip.classList.add('show');
    const r = el.getBoundingClientRect(); const tr = tip.getBoundingClientRect(); const pos = el.dataset.tipPos || 'top';
    let x, y;
    if (pos === 'right') { x = r.right + 10; y = r.top + r.height / 2 - tr.height / 2; }
    else if (pos === 'bottom') { x = r.left + r.width / 2 - tr.width / 2; y = r.bottom + 8; }
    else { x = r.left + r.width / 2 - tr.width / 2; y = r.top - tr.height - 8; if (y < 8) y = r.bottom + 8; }
    x = clamp(x, 8, innerWidth - tr.width - 8); y = clamp(y, 8, innerHeight - tr.height - 8);
    tip.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
  }
  function hideTip() { clearTimeout(tipTimer); tipFor = null; tip.classList.remove('show'); }
  function bindTips() {
    document.body.appendChild(tip);
    document.addEventListener('pointerover', (e) => {
      if (e.pointerType === 'touch') return;
      const el = e.target.closest && e.target.closest('[data-tip]');
      if (!el || el === tipFor) return;
      hideTip();
      if (el.getAttribute('aria-expanded') === 'true' || pop.el) return;
      tipTimer = setTimeout(() => showTip(el), 380); tipFor = el;
    });
    document.addEventListener('pointerout', (e) => {
      const el = e.target.closest && e.target.closest('[data-tip]');
      if (el && !el.contains(e.relatedTarget)) hideTip();
    });
    document.addEventListener('focusin', (e) => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el && el.matches(':focus-visible') && !pop.el) { hideTip(); showTip(el); } });
    document.addEventListener('focusout', hideTip);
    document.addEventListener('pointerdown', hideTip, true);
  }

  /* ============================================================== navigation */
  function go(hash) { if (location.hash === hash) onRoute(); else location.hash = hash; }
  function toggleSidebar() {
    if (isMobile()) { if (S.drawer) closeDrawer(); else openDrawer(); return; }
    S.sideOpen = !S.sideOpen; applyShell(); $('#rail').innerHTML = railHtml(); renderTopbar(); hideTip();
  }
  function openDrawer() { S.drawer = true; applyShell(); renderTopbar(); setTimeout(() => { const f = $('#sidebar .side-row'); if (f) f.focus({ preventScroll: true }); }, 60); }
  function closeDrawer() { if (!S.drawer) return; S.drawer = false; applyShell(); renderTopbar(); }
  function parseRoute() {
    const raw = location.hash.replace(/^#/, '') || '/';
    const [path, query = ''] = raw.split('?');
    const seg = path.split('/').filter(Boolean);
    let route = { name: 'new' };
    if (seg[0] === 'c' && seg[1]) route = { name: 'conversation', id: seg[1] };
    else if (seg[0] === 'p' && seg[1]) route = { name: 'project', id: seg[1] };
    else if (seg[0] === 'projects') route = { name: 'projects' };
    else if (seg[0] === 'capabilities') route = { name: 'capabilities' };
    else if (seg[0] === 'network') route = { name: 'network' };
    return { route, path, params: new URLSearchParams(query) };
  }
  function onRoute() {
    const { route: parsed, path, params } = parseRoute();
    let route = parsed;
    if (route.name === 'conversation' && !conv(route.id)) route = { name: 'new' };
    if (route.name === 'project' && !projectById(route.id)) route = { name: 'projects' };
    applyParamsBefore(params, route);
    if (S.viewer === 'out' && route.name !== 'new') route = { name: 'new' };
    closePopover(false); hideTip();
    if (isMobile()) S.drawer = false;
    S.route = route;
    render();
    $('#view').scrollTop = 0; $('#topbar').classList.remove('scrolled');
    applyParamsAfter(params, route, path);
  }

  /* review states */
  function demoRun(c, mode) {
    const t = lastTurn(c); clearTimers(t);
    if (mode === 'planning') { t.phase = 'planning'; if (!S.still) startPlanning(c, t); }
    else if (mode === 'approval') t.phase = 'awaiting';
    else if (mode === 'snapshot' || (mode === 'live' && S.still)) { t.phase = 'running'; t.collapsed = false; t.run = { step: RUNS_STEP, t: Math.round(STEP_DEFS[RUNS_STEP].w * 0.55) }; }
    else if (mode === 'live') startRun(c, t);
    else if (mode === 'done') { t.phase = 'done'; t.streamed = true; t.collapsed = true; }
  }
  function applyParamsBefore(p, route) {
    if (p.has('still')) { S.still = p.get('still') !== '0'; document.documentElement.classList.toggle('still', S.still); }
    if (p.has('embed')) { S.embed = p.get('embed') !== '0'; renderProto(); }
    if (p.has('viewer')) S.viewer = p.get('viewer') === 'out' ? 'out' : 'in';
    if (p.has('sidebar')) S.sideOpen = p.get('sidebar') !== '0';
    if (p.has('run') && route.name === 'conversation') demoRun(conv(route.id), p.get('run'));
  }
  function applyParamsAfter(p, route, path) {
    const menu = p.get('menu');
    if (menu && route.name === 'conversation') {
      const row = $(`.sidebar .conv[data-conv="${route.id}"] .more`);
      const sideVisible = isMobile() ? S.drawer : S.sideOpen;
      const trigger = row && sideVisible ? row : $('#topbar .title-btn');
      if (trigger) openConvMenu(trigger, { pane: menu === 'move' ? 2 : 1 });
    }
    if (p.get('drag') === '1' && route.name === 'conversation') demoDrag(route.id);
    if (p.get('drawer') === '1' && isMobile()) openDrawer();
    if (p.has('palette')) openPalette(p.get('palette') === '1' ? '' : p.get('palette'));
    const d = p.get('dialog');
    if (d === 'signin') openSignIn(TEMPLATES.survey.objective);
    else if (d === 'shortcuts') openShortcuts();
    else if (d === 'newproject') openProjectsSoon();
    else if (d === 'receipts' && route.name === 'conversation') { const c = conv(route.id); openReceipts(c, lastTurn(c)); }
    else if (d === 'delete' && route.name === 'conversation') confirmDelete(route.id);
    if (p.has('toast')) toast(`Moved <b>${esc(TEMPLATES.survey.title)}</b> to OV3 Foundry Integration`, { icon: 'folder-move', action: { label: 'Undo', fn: () => {} } });
    const keep = new URLSearchParams(); ['still', 'embed'].forEach((k) => { if (p.has(k)) keep.set(k, p.get(k)); });
    const qs = keep.toString();
    if ([...p.keys()].some((k) => k !== 'still' && k !== 'embed')) history.replaceState(null, '', '#' + path + (qs ? '?' + qs : ''));
    if (p.has('ask') && S.viewer === 'in') { const ta = $('#cmp-input'); ta.value = p.get('ask'); updateComposer(); submitObjective(); }
  }

  /* prototype aid */
  const DEMOS = [
    ['Landing: new objective', '#/'],
    ['Signed out', '#/?viewer=out'],
    ['Sign-in prompt', '#/?viewer=out&dialog=signin'],
    ['Planning', '#/c/gates-review?run=planning'],
    ['Proposed workplan', '#/c/gates-review?run=approval'],
    ['Run in flight', '#/c/survey-memory?run=live'],
    ['Findings and receipts', '#/c/survey-memory?run=done'],
    ['Move to project: menu', '#/c/survey-memory?menu=move'],
    ['Move to project: drag', '#/c/survey-memory?drag=1'],
    ['Command palette', '#/?palette=1'],
    ['Projects (coming soon)', '#/projects'],
    ['Project page', '#/p/flights'],
    ['Capability groups (coming soon)', '#/capabilities'],
    ['OV3 network', '#/network'],
  ];
  function renderProto() {
    const el = $('#proto');
    if (S.embed) { el.hidden = true; return; }
    el.hidden = false;
    const open = el.dataset.open === '1';
    el.innerHTML = `<button class="proto-btn" data-action="proto-toggle" aria-expanded="${open}" aria-controls="proto-panel">${icon('sliders', 'i-sm')}<span class="lbl">Prototype states</span></button>
      <div class="proto-panel" id="proto-panel"${open ? '' : ' hidden'}><h3>Prototype · sample data</h3><p>Jump to a state. Runs are simulated; nothing calls an API.</p>
        ${DEMOS.map(([l, h], i) => `<a href="${h}" data-action="proto-go"><span class="n">${String(i + 1).padStart(2, '0')}</span>${l}</a>`).join('')}
        <div class="msep"></div>
        <button data-action="proto-viewer">${icon('user', 'i-xs')}Switch to ${S.viewer === 'in' ? 'signed out' : 'signed in'}</button>
        <button data-action="proto-reset">${icon('refresh', 'i-xs')}Reset the prototype</button>
      </div>`;
  }

  /* ================================================================= actions */
  const turnOf = (el) => { const c = conv(el.dataset.conv || el.dataset.id); return c ? { c, t: c.turns.find((x) => x.id === el.dataset.turn) || lastTurn(c) } : {}; };
  const ACTIONS = {
    'toggle-sidebar': () => toggleSidebar(),
    'open-drawer': () => openDrawer(),
    'close-drawer': () => closeDrawer(),
    'new': () => newObjective(),
    'search': () => openPalette(),
    'toggle-sec': (el) => { const k = el.dataset.sec; S.sections[k] = S.sections[k] === false; renderSidebar(); },
    'toggle-proj': (el) => { const id = el.dataset.proj; if (S.expanded.has(id)) S.expanded.delete(id); else S.expanded.add(id); renderSidebar(); const b = $(`.sidebar .proj[data-proj="${id}"] .proj-toggle`); if (b) b.focus({ preventScroll: true }); },
    'conv-menu': (el) => openConvMenu(el, { place: el.classList.contains('more') || el.classList.contains('act') ? 'below-start' : 'below-start' }),
    'title-menu': (el) => openConvMenu(el, { place: el.classList.contains('icon-btn') ? 'below-end' : 'below-start' }),
    'move-quick': (el) => openConvMenu(el, { pane: 2 }),
    'proj-menu': (el) => openProjMenu(el),
    'account-menu': (el) => openAccountMenu(el),
    'pane1': () => switchPane(1),
    'pane2': () => switchPane(2),
    'close-pop': () => closePopover(false),
    'move-to': (el) => moveConv(el.dataset.id, el.dataset.proj || null),
    'rename': (el) => startRename(el.dataset.id),
    'rename-save': (el) => saveRename(el.dataset.id),
    'pin': (el) => togglePin(el.dataset.id),
    'archive': (el) => archiveConv(el.dataset.id),
    'delete': (el) => confirmDelete(el.dataset.id),
    'confirm-delete': (el) => deleteConv(el.dataset.id),
    'share': () => shareConv(),
    'new-project': () => openProjectsSoon(),
    'soon-groups': () => { closePopover(false); toast('Capability groups are coming soon', { icon: 'hexagons', action: S.route.name === 'capabilities' ? null : { label: 'See the plan', fn: () => go('#/capabilities') } }); },
    'shortcuts': () => openShortcuts(),
    'signin': () => openSignIn(S.pendingObjective || ''),
    'do-signin': () => doSignIn(),
    'signout': () => signOut(),
    'starter': (el) => useStarter(el.dataset.key),
    'cmp-plus': (el) => openPlusMenu(el),
    'cmp-mode': (el) => openModeMenu(el),
    'cmp-net': (el) => openNetMenu(el),
    'cmp-mic': () => toast('Dictation is coming soon', { icon: 'mic', duration: 2600 }),
    'set-mode': (el) => { S.mode = el.dataset.mode; S.pendingStarter = null; closePopover(); updateComposer(); },
    'set-depth': (el) => { S.depth = el.dataset.depth; closePopover(); updateComposer(); },
    'add-files': () => { closePopover(false); $('#cmp-file').click(); },
    'add-repo': () => { closePopover(false); if (!S.ctx.some((x) => x.kind === 'repo')) S.ctx.push({ kind: 'repo', icon: 'branch', label: 'cognitive-codebase @ main' }); renderChips(); focusComposer(); },
    'rm-ctx': (el) => { S.ctx.splice(+el.dataset.i, 1); renderChips(); focusComposer(); },
    'approve': (el) => { const { c, t } = turnOf(el); if (t && t.phase === 'awaiting') startRun(c, t); },
    'adjust': (el) => { const { c } = turnOf(el); if (!c) return; focusComposer(); const ta = $('#cmp-input'); if (!ta.value) ta.placeholder = 'Adjust the scope, agents or depth, then send…'; toast('Describe the adjustment and send it. OV3 proposes a new workplan.', { icon: 'sliders', duration: 3600 }); },
    'cancel-run': (el) => { const { c, t } = turnOf(el); if (!t) return; t.phase = 'cancelled'; t.superseded = false; refreshTurn(c, t); syncChrome(); },
    'restore-run': (el) => { const { c, t } = turnOf(el); if (!t) return; t.phase = 'awaiting'; refreshTurn(c, t); syncChrome(); },
    'toggle-run': (el) => {
      const { t } = turnOf(el); if (!t) return; t.collapsed = !t.collapsed;
      const card = el.closest('.run'); card.classList.toggle('collapsed', t.collapsed);
      const inner = card.querySelector('.run-collapse > div'); if (t.collapsed) inner.setAttribute('inert', ''); else inner.removeAttribute('inert');
      el.setAttribute('aria-expanded', String(!t.collapsed)); el.setAttribute('aria-label', `${t.collapsed ? 'Show' : 'Hide'} run details`);
    },
    'rerun': (el) => {
      const { c, t } = turnOf(el); if (!c) return;
      if (c.turns.some((x) => x.phase === 'running' || x.phase === 'planning' || x.phase === 'awaiting')) { toast('This conversation already has a workplan in progress.', { icon: 'info' }); return; }
      const nt = makeTurn({ objective: t.objective, tpl: t.tpl, mode: t.mode, depth: t.depth, ctx: t.ctx.slice(), phase: 'awaiting', time: nowTime() });
      nt.streamed = false; nt.collapsed = false; c.turns.push(nt); bringToTop(c);
      $('#thread').insertAdjacentHTML('beforeend', `<div class="turn" id="turn-${nt.id}">${turnInner(c, nt)}</div>`);
      syncChrome(); scrollTurnIntoView(nt);
    },
    'copy': (el) => { const { t } = turnOf(el); if (t) copyAnswer(el, t); },
    'receipts': (el) => { const { c, t } = turnOf(el); if (t) openReceipts(c, t); },
    'handoff': (el) => { const { c, t } = turnOf(el); if (!t) return; t.handed = true; const h = el.closest('.handoff'); h.outerHTML = handoffHtml(c, t, tplOf(t)); toast('Intent packet handed to the stagecraft conveyor', { icon: 'handoff' }); },
    'dlg-close': () => closeDialogs(),
    'proto-toggle': () => { const el = $('#proto'); el.dataset.open = el.dataset.open === '1' ? '0' : '1'; renderProto(); },
    'proto-go': (el, e) => {
      e.preventDefault(); const href = el.getAttribute('href');
      if (!/viewer=/.test(href)) S.viewer = 'in';
      $('#proto').dataset.open = '0'; renderProto();
      closeDialogs();
      if (location.hash === href) onRoute(); else location.hash = href;
    },
    'proto-viewer': () => { S.viewer = S.viewer === 'in' ? 'out' : 'in'; renderProto(); if (S.route.name === 'new') render(); else go('#/'); },
    'proto-reset': () => { location.href = location.pathname; },
  };

  function bindEvents() {
    document.addEventListener('click', (e) => {
      const pi = e.target.closest && e.target.closest('.pal-item');
      if (pi) { runPal(+pi.dataset.pal); return; }
      const el = e.target.closest && e.target.closest('[data-action]');
      if (!el) return;
      if (el.getAttribute('aria-disabled') === 'true' && el.classList.contains('mi')) { e.preventDefault(); return; }
      const fn = ACTIONS[el.dataset.action];
      if (fn) fn(el, e);
    });
    document.addEventListener('pointerdown', (e) => {
      if (pop.el && !pop.el.contains(e.target) && !(pop.trigger && pop.trigger.contains(e.target))) closePopover(false);
    }, true);
    document.addEventListener('pointermove', (e) => {
      const s = e.target.closest && e.target.closest('.starter');
      if (s) { const r = s.getBoundingClientRect(); s.style.setProperty('--mx', `${e.clientX - r.left}px`); s.style.setProperty('--my', `${e.clientY - r.top}px`); }
      const pi = e.target.closest && e.target.closest('.pal-item');
      if (pi && +pi.dataset.pal !== pal.sel) { pal.sel = +pi.dataset.pal; $$('.pal-item').forEach((b) => b.setAttribute('aria-selected', String(+b.dataset.pal === pal.sel))); }
    }, { passive: true });
    document.addEventListener('input', (e) => {
      if (e.target.dataset && e.target.dataset.role === 'proj-filter') {
        const c = conv(e.target.dataset.id); const host = pop.el && pop.el.querySelector('[data-role="proj-options"]');
        if (c && host) { host.innerHTML = projectOptions(c, e.target.value); sizePopover(); }
      }
    });
    document.addEventListener('keydown', (e) => {
      const mod = e.ctrlKey || e.metaKey; const k = (e.key || '').toLowerCase();
      if (mod && k === 'k') { e.preventDefault(); if ($('#palette').open) $('#palette').close(); else openPalette(); return; }
      if (mod && e.shiftKey && k === 'o') { e.preventDefault(); newObjective(); return; }
      if (mod && e.shiftKey && k === 's') { e.preventDefault(); toggleSidebar(); return; }
      if (mod && (k === '/' || e.code === 'Slash')) { e.preventDefault(); openShortcuts(); return; }
      if (pop.el) { popKey(e); return; }
      if (e.key === 'Escape') {
        if (S.drawer) { closeDrawer(); return; }
        const pr = $('#proto'); if (pr.dataset.open === '1') { pr.dataset.open = '0'; renderProto(); return; }
      }
      const tag = (e.target.tagName || '').toLowerCase();
      if (e.key === '/' && !mod && !['input', 'textarea'].includes(tag) && !e.target.isContentEditable) { e.preventDefault(); focusComposer(); }
    });
    $('#dlg').addEventListener('click', (e) => { if (e.target === $('#dlg')) closeDialogs(); });
    $('#palette').addEventListener('click', (e) => { if (e.target === $('#palette')) $('#palette').close(); });
    $('#view').addEventListener('scroll', () => { $('#topbar').classList.toggle('scrolled', $('#view').scrollTop > 4); }, { passive: true });
    window.addEventListener('hashchange', onRoute);
    let lastSize = `${innerWidth}x${innerHeight}`;
    window.addEventListener('resize', () => {
      const size = `${innerWidth}x${innerHeight}`; if (size === lastSize) return; lastSize = size;
      if (pop.el && !isMobile()) placePopover(pop.opts.place || 'below-start');
      hideTip();
    });
    mqMobile.addEventListener('change', () => { S.drawer = false; closePopover(false); applyShell(); renderTopbar(); });
  }

  /* ==================================================================== init */
  function init() {
    app = $('#app');
    buildComposer(); bindTips(); bindEvents(); bindDrag();
    renderProto();
    onRoute();
  }
  init();
})();
