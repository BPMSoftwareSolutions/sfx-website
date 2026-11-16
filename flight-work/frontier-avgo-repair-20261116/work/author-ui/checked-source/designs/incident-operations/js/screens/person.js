// Incident operations: the person's screens (14 advisory, 15 delivered-late, 16 ended-undelivered) and the rehearsals
// (18 rehearsals, 19 rehearsal, and the variant "rehearse": the act's approval card). designs/incident-operations,
// docs/incident-operations-plan.md 6.3. Classes: wb-pn-*, in css/operations.css; everything else is the live markup
// (the conversation's run card, outcome and result tile at 82bb358) or core.js.
//
// The person's screens extend the GCP integration design's screens 3, 5 and 9 and keep its rule: from the person's turn
// nothing leads into the incident. The person reads only their own run; the advisory they see is what their own run's
// read answers (U21): statements, each with the fact it rests on (their run, a kept digest, the service's state), and no
// member that names the incident, its communication or anyone else's request (RI10). The rehearsal screens carry the
// rehearsal band and mark every row (RD12), and keep their counts in their own cohort (RI15).
(() => {
  'use strict';
  const IO = window.IO;
  if (!IO) return;
  const { esc, ic } = IO;

  /* ============================================================== stopgaps (reported)
   * records.js holds none of these. Each is composed from records.js values (identities, times, digests) and belongs
   * there; nothing below is drawn from an incident record onto the person's screens except the advisory's projection. */
  /** The person's own run as the workbench follows it: the route's declared steps and their words, the kept items'
   * words, and the route outcome's declared meanings (the live turn reads them from the service's declaration). */
  function personRun(D) {
    const svc = (D.SERVICES || [])[0] || {};
    return {
      run: D.ID.run, service: svc.name || '', revision: svc.routeRevision, deadlineSeconds: svc.deadlineSeconds,
      steps: [
        { t: 'Gather and prepare', cap: 'prepare-executive-review', sub: 'Statements from the approved sources; the review written, checked and kept' },
        { t: 'Render the page', cap: 'render-markdown-html-page', sub: 'The page, published and read back' },
        { t: 'Check the delivery', cap: null, sub: 'The page opens for you with the expected digest' },
        { t: 'Return', cap: null, sub: 'The review’s identities and its basis' },
      ],
      kept: { review: 'The analysis, as Markdown', page: 'The page' },
      outcomeContract: 'executive-financial-review.v1',
      outcomes: {
        DELIVERED: 'The review is generated, its page is rendered, and the delivery is verified.',
        NOT_DELIVERED: 'The review exists, but its page was not rendered.',
      },
      delivered: { outcome: 'DELIVERED', at: D.T.delivered },
      notRestored: { outcome: 'NOT_DELIVERED' },
    };
  }
  /** The advisory as read on return in the ended-undelivered variant (screen 16, plan draft 2): the turn ended before
   * delivery was restored and is never rewritten, so the advisory is a read on viewing (RV3), three statements, each with
   * its fact. Shaped like R.com3; records.js has no such record (and DG no digest for it). */
  const comNotRestored = (D) => ({
    contractId: 'incident-communication.v1', incidentId: D.ID.incident, cohort: 'SERVICE', audience: 'AFFECTED',
    author: { kind: 'CAPABILITY', name: 'coordinate-incident-response' }, state: 'SENT', sentAt: D.T.verified, carrier: 'The person’s own run (U21)',
    reached: [{ who: 'The person whose request is affected', at: D.T.returned, channel: 'Their own conversation, read on return' }],
    statements: [
      { kind: 'ENDED_UNDELIVERED', text: 'Your request ended before report delivery was restored.', evidence: [{ kind: 'run', label: 'Your run', value: D.ID.run, owner: D.PILOT.principal }] },
      { kind: 'RETAINED', text: 'Your request and completed analysis have been retained.', evidence: [{ kind: 'digest', label: 'Kept analysis', value: D.DG.review }] },
      { kind: 'RESTORED', text: 'Report delivery is restored. You can render your review from the retained analysis.', evidence: [{ kind: 'state', label: 'The service', value: 'WITHIN_OBJECTIVE' }] },
    ],
  });
  /** The declared act (policy/workbench actions, plan 7.5). */
  const ACT_REHEARSE = { act: 'Rehearse a scenario', capability: 'rehearse-reliability-scenario', approval: 'card', role: 'operations' };

  /* ======================================================= the advisory, as the person reads it */
  /** The advisory as the person's own run's read answers it (RI10, U21): the run it rides on, when it was sent, its
   * statements with their kinds and facts (only the three kinds an advisory may cite), and the communication's digest.
   * No member names the incident, the communication or anyone else's request; principal ids are removed. */
  const FACT_KINDS = ['run', 'digest', 'state'];
  const advisoryOf = (com, D) => (com ? {
    contractId: 'run-advisory.v1', run: D.ID.run, cohort: com.cohort || 'SERVICE', sentAt: com.sentAt,
    // A reference to this run carries no value (RI10: no member that could hold a run's identity).
    statements: (com.statements || []).map((s) => ({ kind: s.kind, text: s.text, evidence: (s.evidence || []).filter((e) => FACT_KINDS.includes(e.kind)).map(({ kind, label, value }) => (kind === 'run' ? { kind, label } : { kind, label, value })) })),
    ...(com.digest ? { digest: com.digest } : {}),
  } : null);
  /** Its view (stopgap: the advisory's contract and view are not in records.js). A sibling of the communication's view. */
  const ADVISORY_VIEW = {
    contractId: 'run-advisory.v1', name: 'Advisory', revision: 1, state: 'published',
    blocks: [
      { primitive: 'table', label: 'Statements, each with the fact it rests on', rows: { pointer: '/statements' }, columns: [{ label: 'Statement', value: { pointer: '/text', as: 'text' } }, { label: 'Rests on', value: { pointer: '/evidence/0/kind', as: 'code', map: 'facts' } }], empty: 'The advisory carries no statement' },
      { primitive: 'facts', rows: [{ label: 'Sent', value: { pointer: '/sentAt', as: 'date-time' } }, { label: 'On your run', value: { pointer: '/run', as: 'id' } }] },
    ],
    maps: { facts: { run: { label: 'Your own run' }, digest: { label: 'A kept digest' }, state: { label: 'The service’s state' } } },
  };
  /** One fact a statement rests on: the live evidence chip; the service's state labelled through the condition's view. */
  const fact = (e) => (e.kind === 'state'
    ? `<span class="wb-rc wb-ref wb-pn-state" data-ref="state">${ic('gauge', 'wb-i-xs')}<span class="wb-ref-k">${esc(e.label || 'The service')}</span>${IO.code(e.value, 'service-condition.v1', 'conditions')}</span>`
    : IO.ref({ kind: e.kind, label: e.label, value: e.value, viewer: 'pilot' }));
  /** The advisory on the person's turn: statement by statement, each with its fact, its provenance, and its record one
   * step away (View and Data). o: {sub (HTML), foot (text)}. */
  function advisoryBlock(n, o = {}) {
    if (!n) return '';
    const list = n.statements.length
      ? `<ol class="wb-pn-st">${n.statements.map((s) => `<li class="wb-pn-s"><p class="wb-pn-s-t">${esc(s.text)}</p><p class="wb-pn-s-f"><span class="wb-pn-s-k">Rests on</span>${s.evidence.length ? s.evidence.map(fact).join('') : IO.absence('none', { compact: true, title: 'No fact named' })}</p></li>`).join('')}</ol>`
      : `<div class="wb-pn-s-none">${IO.absence('none', { title: 'No statement', text: 'The advisory carries no statement.' })}</div>`;
    const count = `${n.statements.length} ${n.statements.length === 1 ? 'statement' : 'statements'}`;
    return `<section class="wb-pn-advisory" aria-label="Advisory">
      <header class="wb-pn-nh"><span class="wb-pn-nico">${ic('advisory', 'wb-i-sm')}</span><div class="wb-pn-ntt"><b>Advisory</b><span>${o.sub || ''}</span></div><span class="wb-pn-n">${count}</span></header>
      ${list}
      <p class="wb-pn-nf">${ic('lock', 'wb-i-xs')}<span>${esc(o.foot || 'Read with your own SideFX session, for this run only.')}</span></p>
      <details class="wb-pn-ndata"><summary>${ic('database', 'wb-i-xs')}<span>The advisory as your run’s read answers it</span>${ic('chev-down', 'wb-i-xs wb-pn-chev')}</summary>${IO.recordCard({ doc: n, view: ADVISORY_VIEW, title: 'Advisory', compact: true, viewer: 'pilot', kept: { by: o.by, at: n.sentAt } })}</details>
    </section>`;
  }

  /* ============================================================ the run card (live markup) */
  const NODE = { done: () => ic('check', 'wb-i-xs'), fail: () => ic('x', 'wb-i-xs'), unknown: () => '?' };
  const SR = { next: 'Not started', now: 'Running', done: 'Done', fail: 'Failed', unknown: 'Unknown' };
  const route = (steps) => `<ol class="wb-route" aria-label="The run, step by step">${steps.map((s, i) => `<li class="wb-rs is-${esc(s.state)}"><span class="wb-rs-node" aria-hidden="true">${NODE[s.state] ? NODE[s.state]() : i + 1}</span><div class="wb-rs-main"><span class="wb-rs-t">${esc(s.t)}</span>${s.cap ? `<span class="wb-rs-cap">${esc(s.cap)}</span>` : ''}${s.sub ? `<span class="wb-rs-sub">${esc(s.sub)}</span>` : ''}${s.stateText ? `<span class="wb-rs-state">${esc(s.stateText)}</span>` : `<span class="visually-hidden">${SR[s.state] || ''}</span>`}</div><span class="wb-rs-time">${s.time || ''}</span></li>`).join('')}</ol>`;
  const keptRows = (rows, live) => (rows.length ? `<div class="wb-kept"><span class="wb-eyebrow">${live ? 'Kept so far' : 'Kept'}</span>${rows.map((k) => (k.wait
    ? `<div class="wb-kept-row wb-pn-wait">${ic('clock', 'wb-i-xs')}<span>${esc(k.wait)}</span></div>`
    : `<div class="wb-kept-row">${ic('check-circle', 'wb-i-xs')}<span>${esc(k.label)}</span><code title="${esc(k.digest)}">${esc(IO.short(k.digest))}</code><span class="wb-muted">${IO.when(k.at, { seconds: true })}</span></div>`)).join('')}</div>` : '');
  const digestField = (d, what) => `<code title="${esc(d)}">${esc(IO.short(d))}</code>${IO.copyBtn(d, what)}`;
  /** o: {cls, title, id, pill, elapsed, live: {last}, facts: [HTML], inner, outcome: {code, text, small, fields}, after,
   * route: {open, count, steps}, kept: [{label, digest, at} | {wait}], leave, foot (HTML)} */
  function runCard(o) {
    const live = o.live ? `<div class="wb-run-track" aria-hidden="true"><i></i></div><div class="wb-live"><span class="wb-pulse wb-busy" aria-hidden="true"></span><b>Following the run’s events</b><span>Last event ${IO.when(o.live.last, { seconds: true })}</span></div>` : '';
    const facts = (o.facts || []).length ? `<div class="wb-run-facts">${o.facts.map((f) => `<span class="wb-fact">${f}</span>`).join('')}</div>` : '';
    const oc = o.outcome ? `<div class="wb-outcome"><span class="wb-oc-code">${esc(o.outcome.code)}</span><div class="wb-oc-text"><p>${esc(o.outcome.text)}</p>${o.outcome.small ? `<small>${o.outcome.small}</small>` : ''}</div>${(o.outcome.fields || []).length ? `<dl class="wb-oc-fields" aria-label="What the outcome names">${o.outcome.fields.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''}</div>` : '';
    const steps = route(o.route.steps);
    const routeHtml = o.route.open ? steps : `<details class="wb-run-more"><summary class="wb-run-sum"><span>Steps</span><span class="wb-count">${esc(o.route.count)}</span>${ic('chev-down', 'wb-i-xs wb-run-chev')}</summary>${steps}</details>`;
    return `<section class="wb-run ${o.cls}" aria-label="Run details">
      <div class="wb-run-head"><span class="wb-run-ico">${ic('route', 'wb-i-sm')}</span><div class="wb-run-ttl"><b>${esc(o.title)}</b><span class="wb-run-id">${esc(o.id)}</span></div>${o.pill}${o.elapsed ? `<span class="wb-run-elapsed" title="${o.live ? 'Elapsed' : 'Duration'}">${esc(o.elapsed)}</span>` : ''}</div>
      ${live}${facts}${o.inner || ''}${oc}${o.after || ''}${routeHtml}${keptRows(o.kept || [], !!o.live)}${o.leave ? `<p class="wb-leave">${ic('check-circle', 'wb-i-xs')}<span>${esc(o.leave)}</span></p>` : ''}
      <div class="wb-run-foot">${o.foot || ''}</div>
    </section>`;
  }

  /* ================================================================ the person's turn */
  const convOf = (D, id) => (D.CONVS || []).find((c) => c.id === id) || { title: '' };
  const fromChip = (f) => `<span class="wb-chip-from">${ic('contract', 'wb-i-xs')}From the service: ${esc(f.service)}</span>`;
  const runRc = (id) => IO.rc('receipt', 'Run', id, { copy: id });
  const inspectHref = () => (IO.has('runs') ? '#runs' : '#');
  const PERSON_META = { group: 'person', for: 'person', viewer: 'pilot' };

  /* 14 · the advisory, while it runs ----------------------------------------------------------------------- */
  IO.screen('advisory', {
    ...PERSON_META, n: 14, title: 'The advisory, while it runs', step: '2–3', rules: ['RI10', 'RI11'],
    text: 'Avery Quinn’s own turn while it runs: the steps as the run’s events say them, the analysis kept by its digest, the render step not established, and the advisory from SideFX statement by statement, each with the fact it rests on; nothing of the incident’s inside, and nothing leads into it.',
    real: 'The conversation, the run card following the run’s events, the kept rows and Check now are live (82bb358). No advisory exists today: U21 is not published, so the live turn shows none and composes nothing in its place (7.4).',
    waits: 'RS4 (the advisory on the person’s own turn) and RS3 (the communications); U21 (the advisory through the person’s own run); FE3 (which carrier); the program’s owner input 1 (how users are notified).',
  }, () => {
    const D = IO.data(); const { T, ID, DG, R } = D;
    const f = personRun(D);
    const asOf = T.advisory1; // the follower's last event: the advisory arrived on the run's stream
    const passed = Date.parse(asOf) > Date.parse(T.deadline);
    const n = advisoryOf(R.com2, D);
    const card = runCard({
      cls: 'wb-run-live', title: f.service, id: f.run, pill: IO.pill('running', 'Running', 'pulse'), elapsed: IO.between(T.admitted, asOf), live: { last: asOf },
      facts: ['Run state <code>running</code>', `${ic('check-circle', 'wb-i-xs')}Approved by you`, `${ic('bolt', 'wb-i-xs')}Admitted ${IO.when(T.admitted, { seconds: true })}`,
        `${ic('stopwatch', 'wb-i-xs')}Deadline ${IO.when(T.deadline, { seconds: true })}${passed ? '<span class="wb-pn-past">passed</span>' : ''}`],
      inner: advisoryBlock(n, { sub: `From SideFX about this request · sent ${IO.when(n && n.sentAt, { seconds: true })}`, by: D.PILOT.principal }),
      route: { open: true, steps: [
        { ...f.steps[0], state: 'done', time: esc(IO.between(T.admitted, T.analysisKept)) },
        { ...f.steps[1], state: 'now', stateText: 'Its result is not established yet', time: IO.when(T.renderStarted, { seconds: true }) },
        { ...f.steps[2], state: 'next' }, { ...f.steps[3], state: 'next' },
      ] },
      kept: [{ label: f.kept.review, digest: DG.review, at: T.analysisKept }, { wait: `${f.kept.page}: not yet. It’s kept by its digest once rendered.` }],
      leave: 'You can close this page. The run continues on SideFX, and this conversation shows its true state when you come back.',
      foot: `${runRc(f.run)}<span class="wb-run-check"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="#advisory">${ic('refresh', 'wb-i-sm')}Check now</a><span class="wb-muted">A read: it runs nothing</span></span>`,
    });
    const body = IO.turn(IO.userMsg(D.OBJECTIVE, null, fromChip(f)) + IO.netMsg(T.admitted, card, true), 'running');
    return IO.conv({ current: ID.conv, title: convOf(D, ID.conv).title, viewer: 'pilot', body, dock: IO.composer({ placeholder: 'OV3 is running. Send a follow-up when it finishes…', disabled: true }) + IO.dockNote() });
  });

  /* 15 · delivered, after its deadline --------------------------------------------------------------------- */
  IO.screen('delivered-late', {
    ...PERSON_META, n: 15, title: 'Delivered, after its deadline', step: '4', rules: ['RI7', 'RI10'],
    text: 'The same turn, delivered after its deadline and saying so for good: the outcome, the result tile as live, the route and what was kept, an Inspect the run link, and the advisory’s last state kept with the turn.',
    real: 'The delivered turn, its outcome, the result tile with Open the review, Basis and Timing, and the receipts are live (82bb358). The deadline is unit 9’s proposed objective; the live turn does not yet state a delivery against it. No advisory exists (U21).',
    waits: 'RS4 and U21 (the advisory kept with the turn); RV1 (the late delivery still counted late after restoration); RN1 (Inspect the run: the run page from the reads that exist); SL1 (the deadline as an adopted objective).',
  }, () => {
    const D = IO.data(); const { T, ID, DG, R } = D;
    const f = personRun(D);
    const n = advisoryOf(R.com3, D);
    const late = IO.between(T.deadline, f.delivered.at);
    const result = `<div class="wb-result" role="group" aria-labelledby="gx-pn-rv"><span class="wb-result-ico" aria-hidden="true">${ic('page')}</span><div>
        <p class="wb-result-t" id="gx-pn-rv">${esc((D.COMPANY || {}).name || '')} · ${esc(f.service)}</p>
        <div class="wb-result-m"><span>Its basis and timing were kept when the run ended.</span><span>${ic('clock', 'wb-i-xs')}Delivered ${IO.when(f.delivered.at, { seconds: true })}</span><span title="${esc(DG.reviewPage)}"><code>${esc(IO.short(DG.reviewPage))}</code></span></div>
        <div class="wb-result-a"><a class="wb-btn wb-btn-primary wb-btn-sm" href="#delivered-late">${ic('panel-right', 'wb-i-sm')}Open the review</a><a class="wb-btn wb-btn-ghost wb-btn-sm" href="#delivered-late">${ic('basis', 'wb-i-sm')}Basis</a><a class="wb-btn wb-btn-ghost wb-btn-sm" href="#delivered-late">${ic('stopwatch', 'wb-i-sm')}Timing</a></div></div></div>`;
    const lateLine = `<div class="wb-pn-late" role="note">${ic('clock', 'wb-i-sm')}<div><b>Delivered ${esc(late)} after its deadline</b><span>The deadline was ${IO.when(T.deadline, { seconds: true })}; the page was delivered at ${IO.when(f.delivered.at, { seconds: true })}. This stays with the review.</span></div></div>`;
    const card = runCard({
      cls: 'wb-run-done', title: f.service, id: f.run, pill: IO.pill('done', 'Completed', 'check'), elapsed: IO.between(T.admitted, f.delivered.at),
      outcome: { code: f.delivered.outcome, text: f.outcomes[f.delivered.outcome] || '', small: `<code>${esc(f.outcomeContract)}</code>`, fields: [['pageDigest', digestField(DG.reviewPage, 'pageDigest')], ['markdownDigest', digestField(DG.review, 'markdownDigest')], ['routeRevision', `<code>r${esc(f.revision)}</code>`]] },
      after: lateLine + result,
      route: { open: false, count: f.steps.length, steps: [
        { ...f.steps[0], state: 'done', time: esc(IO.between(T.admitted, T.analysisKept)) },
        { ...f.steps[1], state: 'done', time: esc(IO.between(T.renderStarted, f.delivered.at)) },
        { ...f.steps[2], state: 'done' }, { ...f.steps[3], state: 'done' },
      ] },
      kept: [{ label: f.kept.review, digest: DG.review, at: T.analysisKept }, { label: f.kept.page, digest: DG.reviewPage, at: f.delivered.at }],
      foot: `<span>${ic('stopwatch', 'wb-i-xs')}Admission to your screen <b>${esc(IO.between(T.admitted, f.delivered.at))}</b></span><span class="wb-pn-warn">Past its ${esc(f.deadlineSeconds)} s deadline</span><span>Route <b>r${esc(f.revision)}</b></span><a class="wb-btn wb-btn-ghost wb-btn-sm wb-pn-inspect" href="${inspectHref()}">${ic('inspect', 'wb-i-sm')}Inspect the run</a>`,
    });
    const advisory = advisoryBlock(n, { sub: `Its last state · sent ${IO.when(n && n.sentAt, { seconds: true })}`, foot: 'Read with your own SideFX session, for this run only, and kept with this turn.', by: D.PILOT.principal });
    const receipts = IO.receipts([runRc(f.run), IO.dig('Page', DG.reviewPage), IO.dig('Review', DG.review), IO.rc('file', 'Outcome', f.outcomeContract)]);
    const body = IO.turn(IO.userMsg(D.OBJECTIVE, null, fromChip(f)) + IO.netMsg(T.admitted, card + advisory + receipts), 'completed');
    return IO.conv({ current: ID.conv, title: convOf(D, ID.conv).title, viewer: 'pilot', body });
  });

  /* 16 · not delivered: restoration not established -------------------------------------------------------- */
  IO.screen('ended-undelivered', {
    ...PERSON_META, n: 16, title: 'Not delivered', step: '4', rules: ['RI6', 'RI7'],
    text: 'Their request ended before delivery was restored: what exists and what is missing, the advisory as read on return (the ended turn is never rewritten), and the next action, rendering from the kept review, which is theirs to approve.',
    real: 'The not-delivered turn and its outcome code are live (82bb358). What exists and the next action wait for the route’s outcome to name them (U11), and the action for the actions engine; no advisory exists (U21).',
    waits: 'RS4, RV3 and U21 (the advisory, read on viewing); the next action: the GCP plan’s A2 (A1, U11).',
  }, () => {
    const D = IO.data(); const { T, ID, DG } = D;
    const f = personRun(D);
    const n = advisoryOf(comNotRestored(D), D);
    const ex = (ok, title, d, end) => `<div class="wb-pn-ex ${ok ? 'wb-pn-ex-ok' : 'wb-pn-ex-no'}"><span class="wb-pn-ex-ico">${ic(ok ? 'check' : 'x', 'wb-i-sm')}</span><div class="wb-pn-ex-main"><p class="wb-pn-ex-t">${esc(title)}</p><p class="wb-pn-ex-d">${d}</p></div><span class="wb-pn-ex-end">${esc(end)}</span></div>`;
    const exists = `<div class="wb-pn-exists" aria-label="What exists and what is missing">
      ${ex(true, 'Your request', `The objective you approved, admitted ${IO.when(T.admitted, { seconds: true })} as run <code title="${esc(f.run)}">${esc(IO.short(f.run, 8))}</code>`, 'Kept')}
      ${ex(true, f.kept.review, `Kept ${IO.when(T.analysisKept, { seconds: true })} · <code title="${esc(DG.review)}">${esc(IO.short(DG.review))}</code>`, 'Kept')}
      ${ex(false, f.kept.page, `Not rendered. The render step started ${IO.when(T.renderStarted, { seconds: true })} and did not establish its result.`, 'Missing')}
    </div>`;
    const card = runCard({
      cls: 'wb-run-failed', title: f.service, id: f.run, pill: IO.pill('warn', 'Not delivered', 'alert'),
      outcome: { code: f.notRestored.outcome, text: f.outcomes[f.notRestored.outcome] || '', small: 'The outcome names what exists and the next action. It never counts as fulfilled.' },
      after: exists,
      route: { open: false, count: 'stopped at step 2', steps: [
        { ...f.steps[0], state: 'done', time: esc(IO.between(T.admitted, T.analysisKept)) },
        { ...f.steps[1], state: 'fail', stateText: 'Did not establish its result', time: IO.when(T.renderStarted, { seconds: true }) },
        { ...f.steps[2], state: 'next', sub: 'Not started: nothing to check' }, { ...f.steps[3], state: 'next', sub: 'Not started' },
      ] },
      foot: `<span>${ic('bolt', 'wb-i-xs')}Admitted <b>${esc(IO.whenText(T.admitted, { seconds: true }))}</b></span><span class="wb-pn-warn">Past its ${esc(f.deadlineSeconds)} s deadline</span>${runRc(f.run)}`,
    });
    const advisory = advisoryBlock(n, { sub: `As read on return · ${IO.when(T.returned, { seconds: true })}`, foot: 'Read when you returned, with your own SideFX session, for this run only. Your turn ended undelivered and is never rewritten, so the advisory is read on viewing, not kept with the turn.', by: D.PILOT.principal });
    const receipts = IO.receipts([runRc(f.run), IO.dig('Review', DG.review), IO.rc('file', 'Outcome', f.outcomeContract)]);
    const row = (icon, html) => `<p class="wb-plan-row">${ic(icon, 'wb-i-sm')}${html}</p>`;
    const next = `<section class="wb-approve wb-approve-cont wb-pn-next" aria-label="The next action">
      <div class="wb-approve-head"><span class="wb-ah-ico">${ic('refresh', 'wb-i-sm')}</span><div class="wb-ah-txt"><b>Render the page from the kept review</b><span>The next action the outcome names</span></div>${IO.pill('quiet', 'Yours to approve', 'shield')}</div>
      <div class="wb-plan-grid">
        <div class="wb-plan-block wb-span2"><p class="wb-plan-h">What runs</p>${row('page', `<code>${esc(f.steps[1].cap)}</code><span class="wb-muted">on the review already kept</span>`)}
          <p class="wb-pn-effect">${ic('info', 'wb-i-xs')}<span>The review is not generated again. Its sources, figures and commentary stay exactly as they are; only the page is made.</span></p></div>
        <div class="wb-plan-block"><p class="wb-plan-h">Input</p>${row('digest', `<code title="${esc(DG.review)}">${esc(IO.short(DG.review))}</code>`)}<p class="wb-plan-row wb-muted">${esc(f.kept.review)}, kept ${esc(IO.whenText(T.analysisKept))}</p></div>
        <div class="wb-plan-block"><p class="wb-plan-h">Runs as</p>${row('lock', `<span>${esc(D.PILOT.name)}</span>`)}<p class="wb-plan-row wb-muted">SideFX session</p></div>
        <div class="wb-plan-block wb-span2"><p class="wb-plan-h">Why it is offered now</p>${row('restoration', '<span>Report delivery is restored, as read on return. A page rendered now is a new run of yours: it is delivered late, and it is the same review.</span>')}</div>
      </div>
      <div class="wb-approve-waiting">${ic('shield', 'wb-i-sm')}<span>Nothing runs until you approve it, once, and nothing runs on its own.</span><a class="wb-btn wb-btn-primary wb-btn-sm" href="#ended-undelivered">${ic('check', 'wb-i-sm')}Approve and render</a><a class="wb-btn wb-btn-ghost wb-btn-sm" href="#ended-undelivered">Not now</a></div>
    </section>`;
    const body = IO.turn(IO.userMsg(D.OBJECTIVE, null, fromChip(f)) + IO.netMsg(T.admitted, card + advisory + receipts), 'completed') + IO.turn(IO.netMsg(null, next), 'ready');
    return IO.conv({ current: ID.conv, title: convOf(D, ID.conv).title, viewer: 'pilot', body });
  });

  /* ======================================================================= rehearsals */
  const RV = 'reliability-rehearsal.v1';
  const LV = 'incident-learning.v1';
  const sid = (r) => String((r && r.rehearsalId) || '').slice(0, 8);
  const byNewest = (a, b) => String(b.at).localeCompare(String(a.at));
  const rehearsalsOf = (D, scenarioId) => ((D.R || {}).rehearsals || []).filter((r) => r.scenario === scenarioId).sort(byNewest);
  const hypothesisOf = (D, id) => (id && D.R && D.R.learning ? (D.R.learning.hypotheses || []).find((h) => h.hypothesisId === id) : null) || null;
  const netHome = () => (IO.has('overview') ? 'overview' : 'service-levels');
  /** One rehearsal as a row (a link to its page): when, the hypothesis it tested and its result, its verdict, its mark. */
  function rehearsalRow(r) {
    const hyp = r.hypothesis ? `<span>Tested <b>${esc(r.hypothesis)}</b></span>${r.hypothesisResult ? IO.code(r.hypothesisResult, LV, 'hypotheses') : ''}` : '<span class="wb-muted">No hypothesis tested</span>';
    return `<li><a class="wb-rowcard wb-pn-rhrow" href="#rehearsal+${esc(sid(r))}">
      <span class="wb-rowcard-ico">${ic('rehearsal', 'wb-i-sm')}</span>
      <span class="wb-rowcard-t">Rehearsal <code>${esc(sid(r))}</code> · ${IO.when(r.at, { date: true })}</span>
      <span class="wb-rowcard-m">${hyp}${r.run ? `<span class="wb-pn-dim">Its run <code>${esc(IO.short(r.run, 8))}</code></span>` : ''}</span>
      <span class="wb-rowcard-end">${IO.code(r.verdict, RV, 'verdicts')}${IO.stateMark('rehearsal')}</span>
    </a></li>`;
  }
  const RH_BAND = 'Confined disturbances and their records. Every rehearsal and its counts stay in the rehearsal cohort, never with the service’s real incidents.';

  /* 18 · rehearsals --------------------------------------------------------------------------------------- */
  IO.screen('rehearsals', {
    n: 18, title: 'Rehearsals', group: 'learning', for: 'operations', step: '5', rules: ['RD12', 'RI14', 'RI15'],
    text: 'The OV3 network’s Rehearsals tab: each declared scenario with the rehearsals run of it and their verdicts, the scenarios not yet rehearsed, and Rehearse a scenario as an act ending at its approval card; every row marked rehearsal.',
    real: 'Nothing yet: no scenario, rehearsal or confinement is declared, and the OV3 network has no Rehearsals tab. Rows, counts and the act are drawn from sample records.',
    waits: 'LR1 (rehearse-reliability-scenario), LR2 (this tab), U19 (the scenarios and rehearsals read), FE5 (how a disturbance is confined); the act: the actions engine (the GCP plan’s A1).',
  }, () => {
    const D = IO.data(); const R = D.R || {};
    const scenarios = R.scenarios || [];
    const all = (R.rehearsals || []).slice().sort(byNewest);
    const verdicts = new Map();
    all.forEach((r) => verdicts.set(r.verdict, (verdicts.get(r.verdict) || 0) + 1));
    const rehearsed = scenarios.filter((s) => rehearsalsOf(D, s.scenarioId).length).length;
    const tiles = [[scenarios.length, 'Scenarios declared'], [rehearsed, 'Scenarios rehearsed'], [all.length, 'Rehearsals run'], ...[...verdicts].map(([code, n]) => [n, IO.codeInfo(code, RV, 'verdicts').label])];
    const counts = `<div class="wb-counts wb-pn-counts" aria-label="Counts, rehearsal cohort">${tiles.map(([n, label]) => `<div><b>${esc(n)}</b><span>${esc(label)}</span></div>`).join('')}</div>
      <p class="wb-pn-cohort">${IO.stateMark('rehearsal', 'Rehearsal cohort')}<span>Counted here only. ${IO.has('measures') ? '<a href="#measures">Measures</a> keeps' : 'Measures keep'} them beside the service’s, never summed.</span></p>`;
    const scenarioCard = (s) => {
      const list = rehearsalsOf(D, s.scenarioId);
      const last = list[0];
      const protocol = s.protocol ? `<span>Protocol ${IO.has('response-plan') ? `<a href="#response-plan"><code>${esc(s.protocol)}</code></a>` : `<code>${esc(s.protocol)}</code>`}</span>` : '<span class="wb-muted">No protocol names it</span>';
      const predicted = (s.predicted || []).length ? `<details class="wbm-more wb-pn-pred"><summary>The predicted circuit: ${s.predicted.length} steps</summary><ol>${s.predicted.map((p) => `<li><code>${esc(p.step)}</code><span>${esc(p.line)}</span></li>`).join('')}</ol></details>` : '';
      const rows = list.length ? `<ul class="wb-rowlist">${list.map(rehearsalRow).join('')}</ul>` : IO.absence('none', { title: 'Not rehearsed yet', text: 'No rehearsal of this scenario has run. One is admitted only through its approval card.' });
      const act = last
        ? `<a class="wb-btn wb-btn-ghost wb-btn-sm" href="#rehearse+${esc(s.scenarioId)}">${ic('play', 'wb-i-sm')}Rehearse this scenario</a><span class="wb-pn-dim">Ends at its approval card: the scenario, the confinement and the window</span>`
        : IO.absence('not-declared', { compact: true, title: 'Its confinement is not declared', text: 'Nothing can be proposed until it is' });
      return `<section class="wb-card wb-pn-scn" aria-label="${esc(s.statement)}">
        <header class="wb-card-h"><h3>${ic('rehearsal', 'wb-i-sm')}<span>${esc(s.statement)}</span></h3>${IO.tag(`${list.length} ${list.length === 1 ? 'rehearsal' : 'rehearsals'}`, list.length ? 'orchid' : 'muted')}</header>
        <div class="wb-card-b">
          <p class="wb-pn-meta"><span>Scenario <code>${esc(s.scenarioId)}</code> r${esc(s.revision)}</span>${protocol}${s.waits ? `<span class="wb-pn-wait-tag">${ic('hourglass', 'wb-i-xs')}Waits for ${esc(s.waits)}</span>` : ''}</p>
          ${predicted}${rows}
        </div>
        <footer class="wb-card-f wb-pn-scn-f"><div class="wb-pn-act">${act}</div>
          <details class="wb-pn-rec"><summary>${ic('database', 'wb-i-xs')}<span>The scenario’s record</span>${ic('chev-down', 'wb-i-xs wb-pn-chev')}</summary>${IO.recordCard({ doc: s, title: 'Scenario', compact: true })}</details></footer>
      </section>`;
    };
    const list = scenarios.length ? `<div class="wb-pn-scns">${scenarios.map(scenarioCard).join('')}</div>` : IO.absence('none', { title: 'No scenario declared', text: 'The estate declares no reliability scenario yet, so there is nothing to rehearse.' });
    const body = `<div class="wb-pn-rhtab">${IO.rehearsalBand(RH_BAND)}<p class="wbm-tab-lede">The scenarios the estate declares, and the rehearsals run of each: a disturbance admitted in confinement, the circuit it was predicted to produce and the circuit it did.</p>${counts}${list}</div>`;
    return { ...IO.netPage({ tab: 'rehearsals', counts: { rehearsals: all.length }, body }), incidentPill: 'none' };
  });

  /* the act: rehearse a scenario (a variant of 18, in the viewer's own conversation, RD6) ------------------------ */
  IO.screen('rehearse', { title: 'Rehearse a scenario', group: 'learning', for: 'operations', step: '5', rules: ['RD12', 'RI2', 'RI3'] }, ({ flags }) => {
    const D = IO.data(); const R = D.R || {};
    const scenarios = R.scenarios || [];
    const scn = scenarios.find((s) => flags.has(s.scenarioId)) || scenarios.find((s) => rehearsalsOf(D, s.scenarioId).length) || scenarios[0] || null;
    const last = scn ? rehearsalsOf(D, scn.scenarioId)[0] : null;
    const approved = flags.has('approved');
    const fromRh = `<span class="wb-chip-from">${ic('rehearsal', 'wb-i-xs')}From the Rehearsals tab${scn ? `: ${esc(scn.scenarioId)} r${esc(scn.revision)}` : ''}</span>`;
    let inner;
    if (!scn || !last) {
      inner = IO.absence('not-declared', { title: 'Nothing to propose', text: 'This scenario’s confinement and window are not declared, so no approval card can name them.' });
    } else {
      const c = last.confinement || {};
      const card = IO.approvalCard({
        state: approved ? 'approved' : 'ready', icon: 'rehearsal', title: ACT_REHEARSE.act,
        what: { text: scn.statement, capability: ACT_REHEARSE.capability, payload: { scenario: scn.scenarioId, revision: scn.revision, disturbance: last.disturbance, confinement: c } },
        on: c.where, authority: 'Your approval on this card, with the operations role',
        as: D.VIEWER.name,
        effect: 'One rehearsal: the disturbance admitted in its confinement, recorded and compared with its predicted circuit. Its records carry the rehearsal cohort.',
        repeats: 'Nothing: a rehearsal is a new effect. Another one needs another approval.',
        blocks: [{ h: 'The window', html: `<p class="wb-plan-row">${ic('clock', 'wb-i-sm')}<span>${esc(c.window)}</span></p>` }, { h: 'Its requests', html: `<p class="wb-plan-row">${ic('page', 'wb-i-sm')}<span>${esc(c.requests)}</span></p>` },
          { h: 'Confined as its last rehearsal was', html: `<p class="wb-plan-row">${ic('rehearsal', 'wb-i-sm')}<a href="#rehearsal+${esc(sid(last))}">Rehearsal <code>${esc(sid(last))}</code></a><span class="wb-muted">${esc(IO.whenText(last.at, { date: true }))}</span></p>`, span2: true }],
        approveHref: `#rehearse+${scn.scenarioId}+approved`, cancelHref: '#rehearsals', approveLabel: 'Approve and rehearse',
      });
      inner = card + (approved ? `<div class="wb-pn-after">${IO.absence('not-declared', { title: 'Not declared yet', text: 'The estate declares no rehearsal capability yet: nothing was admitted, and nothing runs on its own.' })}</div>` : '');
    }
    const body = IO.rehearsalBand(RH_BAND) + IO.turn(IO.userMsg(`${ACT_REHEARSE.act}: ${scn ? scn.statement : ''}`, null, fromRh) + IO.netMsg(null, inner), approved ? 'completed' : 'ready');
    return { ...IO.conv({ title: `${ACT_REHEARSE.act}: ${scn ? scn.scenarioId : ''}`, body }), incidentPill: 'none' };
  });

  /* 19 · one rehearsal ------------------------------------------------------------------------------------- */
  IO.screen('rehearsal', {
    n: 19, title: 'One rehearsal', group: 'learning', for: 'operations', step: '5', rules: ['RD12', 'RI14'],
    text: 'One rehearsal under the rehearsal band: its disturbance and where it was confined, the predicted circuit beside the recording step by step with a verdict per row, and the hypothesis it tested, which did not hold and stays in the record.',
    real: 'Nothing yet: no rehearsal is declared or recorded. The page draws a sample record through its view; the comparison is a candidate primitive (6.8). Each rehearsal of the list has its page (+ its short id).',
    waits: 'LR1 (the rehearsal and the learning record), LR2 (this page), U19 (the rehearsals read), IN3 (the rehearsal’s view and the comparison primitive).',
  }, ({ flags }) => {
    const D = IO.data(); const R = D.R || {};
    const all = R.rehearsals || [];
    const pick = all.find((r) => flags.has(sid(r))) || all[1] || all[0] || null;
    const crumbsTo = (label) => IO.crumbs([[netHome(), 'network', 'OV3 network'], ['rehearsals', 'rehearsal', 'Rehearsals'], [null, 'rehearsal', label]]);
    if (!pick) return { where: 'network', incidentPill: 'none', top: crumbsTo('Rehearsal'), body: `<div class="wb-page">${IO.rehearsalBand(RH_BAND)}${IO.absence('none', { title: 'No rehearsal', text: 'No rehearsal has run yet.' })}</div>` };
    const scn = (R.scenarios || []).find((s) => s.scenarioId === pick.scenario) || null;
    const hyp = hypothesisOf(D, pick.hypothesis);
    const recorded = Array.isArray(pick.recorded) ? pick.recorded : [];
    const stepCounts = new Map();
    recorded.forEach((x) => stepCounts.set(x.verdict, (stepCounts.get(x.verdict) || 0) + 1));
    const missing = (pick.predicted || []).filter((p) => !recorded.some((x) => x.step === p.step)).length;
    const head = `<header class="wb-pn-rhh">
        <p class="wb-kicker">${ic('rehearsal', 'wb-i-xs')}Rehearsal <code class="wb-kick-id" title="${esc(pick.rehearsalId)}">${esc(sid(pick))}</code>${IO.copyBtn(pick.rehearsalId, 'Rehearsal ID')}${IO.sampleMark()}</p>
        <h1 class="wb-pn-rh-title">${esc(scn ? scn.statement : pick.scenario)}</h1>
        <p class="wb-pn-rh-sub">${ic('contract', 'wb-i-xs')}<span>Scenario <code>${esc(pick.scenario)}</code> r${esc(pick.scenarioRevision)}</span><span class="wb-inc-dot" aria-hidden="true">·</span><span>Run ${IO.when(pick.at, { date: true })}</span></p>
        <div class="wb-pn-ids">${pick.run ? IO.ref({ kind: 'run', label: 'Its run', value: pick.run }) : ''}${IO.dig('Record', pick.digest)}</div>
      </header>`;
    const facet = (k, icon, v, small) => `<div class="wb-pn-facet"><span class="wb-pn-facet-k">${ic(icon, 'wb-i-xs')}${esc(k)}</span><span class="wb-pn-facet-v">${v}</span>${small ? `<small>${small}</small>` : ''}</div>`;
    const stepLine = [...stepCounts].map(([code, n]) => `${n} ${esc(IO.codeInfo(code, RV, 'stepVerdicts').label.toLowerCase())}`).concat(missing ? [`${missing} not recorded`] : []).join(' · ');
    const facets = `<div class="wb-pn-facets" role="group" aria-label="Its verdict, the hypothesis it tested and its steps">
        ${facet('Verdict', 'comparison', IO.code(pick.verdict, RV, 'verdicts'), 'As the rehearsal’s record answers it')}
        ${facet('Hypothesis tested', 'hypothesis', pick.hypothesis ? `<b class="wb-pn-hid">${esc(pick.hypothesis)}</b>${pick.hypothesisResult ? IO.code(pick.hypothesisResult, LV, 'hypotheses') : ''}` : '<span class="wb-muted">None</span>', pick.hypothesis ? 'Its result in this rehearsal' : 'This rehearsal tested none')}
        ${facet('Predicted steps', 'timeline', `<b class="wb-pn-hid">${esc((pick.predicted || []).length)}</b>`, esc(stepLine))}
      </div>`;
    let hypHtml = '';
    if (pick.hypothesis) {
      const model = hyp && hyp.author && hyp.author.kind === 'MODEL';
      hypHtml = hyp ? `<section class="wb-pn-hyp${model ? ' wb-pn-hyp-model' : ''}" aria-label="The hypothesis it tested">
          <div class="wb-pn-hyp-h"><span class="wb-pn-hyp-id">${esc(hyp.hypothesisId)}</span><span class="wb-pn-hyp-by">${ic('hypothesis', 'wb-i-xs')}${model ? 'Proposed by' : 'By'} <b>${esc(hyp.author.name)}</b></span></div>
          <p class="wb-pn-hyp-t">${esc(hyp.statement)}</p>
          <dl class="wb-pn-hyp-dl"><div><dt>In this rehearsal</dt><dd>${pick.hypothesisResult ? IO.code(pick.hypothesisResult, LV, 'hypotheses') : ''}<span>${esc(hyp.rehearsal === pick.rehearsalId ? hyp.result || '' : '')}</span></dd></div>
            <div><dt>In the learning record</dt><dd>${IO.code(hyp.state, LV, 'hypotheses')}${hyp.change && hyp.change.planDigest ? IO.dig('Change plan', hyp.change.planDigest) : ''}</dd></div></dl>
          <p class="wb-pn-hyp-f">${ic('info', 'wb-i-xs')}<span>Its result stays in the record, whatever it is. Nothing becomes a rule by being seen twice; a correction enters only through the governed change.${IO.has('learning') ? ' <a href="#learning">The learning record</a>' : ''}</span></p>
        </section>` : IO.absence('not-published', { title: `Hypothesis ${pick.hypothesis}: not published`, text: 'The learning record that holds it is not read here.' });
    }
    const note = pick.note ? `<div class="wb-out-callout wb-out-neutral wb-pn-note">${ic('info', 'wb-i-sm')}<p>${esc(pick.note)}</p></div>` : '';
    const others = (scn ? rehearsalsOf(D, scn.scenarioId) : []).filter((r) => r.rehearsalId !== pick.rehearsalId);
    const othersHtml = `<div class="wb-section-h"><h2>Other rehearsals of this scenario</h2>${IO.has('rehearsals') ? '<a href="#rehearsals">All rehearsals</a>' : ''}</div>${others.length ? `<ul class="wb-rowlist">${others.map(rehearsalRow).join('')}</ul>` : IO.absence('none', { title: 'No other rehearsal', text: 'This is the only rehearsal of its scenario.' })}`;
    const hypSection = pick.hypothesis ? `<div class="wb-section-h"><h2>The hypothesis it tested</h2></div>${hypHtml}` : '';
    const body = `<div class="wb-page wb-pn-rh-page">${IO.rehearsalBand(RH_BAND)}${head}${facets}
      <div class="wb-section-h"><h2>Where it was confined, and the predicted circuit beside the recording</h2><span class="wb-muted">Drawn by the rehearsal’s view</span></div>
      ${IO.recordCard({ doc: pick, title: 'The rehearsal' })}${note}
      ${hypSection}
      ${othersHtml}</div>`;
    return { where: 'network', incidentPill: 'none', top: crumbsTo(`Rehearsal ${sid(pick)}`), body };
  });
})();
