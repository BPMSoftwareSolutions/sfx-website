// Incident operations: the incident's screens (designs/incident-operations, docs/incident-operations-plan.md 6.3).
// 4 incidents, 5 incident, 6 impact, 11 recovery, 12 closed, 17 learning; and two variants: incident-data (the
// incident page's Data tab: the record exactly as read, with its digest and who read it; a flag picks the moment:
// +verified, +pending, +closed, +unresolved, +no-protocol) and verify-restoration (the act's approval card, in the
// viewer's own conversation). The incident page keeps IO.incidentFrame's tabs in the circuit's order: Overview, Impact,
// Response, Communications, Recovery, Learning, Data.
//
// Frame words only. Every word about a service, a step or a state comes from the records (js/records.js) and their
// views: codes through IO.code and IO.codeInfo, records through IO.recordCard. Nothing here sets a state, a severity,
// an owner, a responsibility or a closure; the one act on these screens ends at an approval card (RI2, RI3).
(() => {
  'use strict';
  const IO = window.IO;
  if (!IO) return;

  /* ===================================================================== helpers */
  const D = () => IO.data();
  const esc = (s) => IO.esc(s);
  const ic = (name, cls) => IO.ic(name, cls);
  const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));
  const ms = (iso) => Date.parse(iso);
  /** A hash for a registered screen (flags allowed), or '' when no screen answers it here. */
  const go = (key) => { const k = String(key || '').replace(/^#/, ''); return k && IO.has(k.split('+')[0]) ? `#${k}` : ''; };
  const link = (key, label, icon = 'arrow-right') => { const h = go(key); return h ? `<a class="wb-in-go" href="${esc(h)}">${esc(label)}${ic(icon, 'wb-i-xs')}</a>` : ''; };
  const svc = (id) => (D().SERVICES || []).find((s) => s.id === id) || { id, name: id };
  const me = () => D().VIEWER || {};
  /** A record's status: the code its view's outcomeStatus points at, through that view's map. */
  function statusOf(doc) {
    const v = doc && IO.view(doc.contractId);
    if (!v || !v.outcomeStatus) return '';
    const r = IO.resolve(doc, v.outcomeStatus.pointer);
    return r.ok && r.value != null ? IO.code(r.value, doc.contractId, v.outcomeStatus.map) : '';
  }
  const label = (code, doc, map) => IO.codeInfo(code, doc && doc.contractId, map).label;
  const countBy = (list, fn) => { const m = new Map(); for (const x of list || []) { const k = fn(x); m.set(k, (m.get(k) || 0) + 1); } return m; };
  const card = (o) => `<section class="wb-card${o.cls ? ` ${o.cls}` : ''}"${o.label ? ` aria-label="${esc(o.label)}"` : ''}><div class="wb-card-h"><h3>${o.icon ? ic(o.icon, 'wb-i-sm') : ''}${o.titleHtml || esc(o.title || '')}</h3>${o.aside || ''}</div><div class="wb-card-b">${o.body || ''}</div>${o.foot ? `<div class="wb-card-f">${o.foot}</div>` : ''}</section>`;
  const secH = (title, aside) => `<div class="wb-section-h"><h2>${esc(title)}</h2>${aside ? `<span class="wb-muted">${esc(aside)}</span>` : ''}</div>`;
  const note = (icon, text) => `<p class="wb-in-note">${ic(icon, 'wb-i-xs')}<span>${text}</span></p>`;
  const dl = (rows) => `<dl class="wb-in-dl">${rows.filter(Boolean).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  /** The screen that inspects a run, when one does (a run is linked only where a screen shows that very run). */
  function runScreen(runId) {
    const runs = D().RUNS || {};
    for (const [k, screen] of [['act', 'act-run'], ['ov3', 'run'], ['plan', 'run-failed'], ['incomplete', 'run-incomplete']]) if (runs[k] && runs[k].runId === runId) return go(screen);
    return '';
  }
  /** The rehearsal a record names, and the screen that shows it (the rehearsal screen shows one; the tab lists all). */
  const rehearsalOf = (id) => ((D().R || {}).rehearsals || []).find((r) => r.rehearsalId === id) || null;
  function rehearsalHref(rh) {
    const shown = ((D().R || {}).rehearsals || [])[1];
    return rh && shown && shown.rehearsalId === rh.rehearsalId && go('rehearsal') ? 'rehearsal' : 'rehearsals';
  }
  /** "Read 2:17:40 PM ET with your own session · Check now": a read, never a live probe. following: the page asks for
   * the incident's state while open (RD7), the only motion here, and it stops with +still. */
  function readBar(o) {
    return `<div class="wb-in-read" role="status"><span class="wb-in-read-t">${ic(o.icon || 'eye', 'wb-i-xs')}<span>${esc(o.what || 'Read')} <b>${IO.when(o.at, { seconds: !o.date, date: !!o.date })}</b> ${esc(o.how || 'with your own session')}</span></span>
      ${o.following ? '<span class="wb-in-follow" title="While this page is open it asks for the incident’s state only; the record is read again when the state changes"><span class="wb-pulse wb-busy" aria-hidden="true"></span>Following while open</span>' : ''}
      ${o.key ? `<a class="wb-btn wb-btn-ghost wb-btn-sm" href="#${esc(o.key)}" title="One read of the record with your own session. It admits nothing">${ic('refresh', 'wb-i-sm')}Check now</a>` : ''}</div>`;
  }
  /** One obligation as a row: another person's request is shown, never linked (RI11). */
  function obligationRow(o, doc, extra = '') {
    const mine = o.owner && o.owner === me().principal;
    const late = o.deliveredAt && o.deadline && ms(o.deliveredAt) > ms(o.deadline);
    const after = late ? IO.dur(o.lateBySeconds != null ? o.lateBySeconds : (ms(o.deliveredAt) - ms(o.deadline)) / 1000) : '';
    return `<div class="wb-in-ob">${IO.ref({ kind: 'run', label: mine ? 'Your request' : 'Another person’s request', value: o.run, owner: o.owner, href: mine ? runScreen(o.run) : '' })}
      ${dl([
        ['State', `${IO.code(o.state, doc.contractId, 'obligations')}${o.at ? ` <span class="wb-in-x">since ${IO.when(o.at, { seconds: true })}</span>` : ''}`],
        ['Its deadline', `${IO.when(o.deadline, { seconds: true })}${late ? ' <span class="wb-in-x">missed, and kept as missed</span>' : ''}`],
        o.deliveredAt ? ['Delivered', `${IO.when(o.deliveredAt, { seconds: true })}${late ? ` <span class="wb-in-x">${esc(after)} after its deadline</span>` : ''}`] : null,
      ])}${extra}</div>`;
  }
  const otherNote = () => note('lock', 'Another person’s request: a row, never a link. Its owner follows it in their own conversation.');

  /* ===================================================================== moments
   * The incident page at each moment it is drawn. records.js holds the records; two things it lacks are composed or
   * named here, each a stopgap reported in the decision log:
   *   - the Incidents tab's read on Dec 5: one minute after the no-protocol incident's response plan resolved, so the tab
   *     and that incident's own record agree (its times are 10:40 to 10:41 AM ET);
   *   - the incident between the restoration's verdict (2:22:31 PM ET) and its closure (2:24:10 PM ET), composed from
   *     records only (no code typed here): the pending incident, the restoration's verdict, the condition observed with
   *     it, the closed incident's four steps and its timeline up to the verdict. It names no digest: none was kept. */
  const READ_INCIDENTS = '2026-12-05T15:42:00.000Z';
  function incidentVerified(d) {
    const r = d.R || {};
    if (!r.incidentPending || !r.restoration) return r.incidentPending || null;
    const doc = clone(r.incidentPending);
    const at = r.restoration.verdictAt;
    if (r.conditionNow) doc.condition = { state: r.conditionNow.state, at: r.conditionNow.observedAt };
    doc.recovery = { state: r.restoration.state, at };
    if (r.incidentClosed) {
      doc.steps = clone(r.incidentClosed.steps);
      doc.timeline = clone((r.incidentClosed.timeline || []).filter((e) => ms(e.at) <= ms(at)));
    }
    delete doc.digest;
    return doc;
  }
  function moments(d) {
    const r = d.R || {}; const T = d.T || {}; const DG = d.DG || {};
    return {
      '': { doc: r.incident, at: T.readActive, digest: DG.incidentRead, kept: false, overview: 'incident', view: 'incident', pill: 'active' },
      verified: { doc: incidentVerified(d), at: r.restoration && r.restoration.verdictAt, kept: false, overview: 'incident', view: 'recovery', key: 'recovery' },
      pending: { doc: r.incidentPending, at: T.readPending, kept: false, overview: 'incident', view: 'recovery', key: 'recovery' },
      closed: { doc: r.incidentClosed, at: T.kept, digest: DG.incidentKept, kept: true, overview: 'closed', view: 'closed', pill: 'closed' },
      unresolved: { doc: r.incidentUnresolved, at: T.kept, digest: r.incidentUnresolved && r.incidentUnresolved.digest, kept: true, overview: 'closed', view: 'closed', key: 'incident-data+unresolved' },
      'no-protocol': { doc: r.incidentNoProtocol, at: READ_INCIDENTS, kept: false, overview: 'no-protocol', view: 'no-protocol', key: 'no-protocol' },
    };
  }
  const dataKey = (flag) => (flag ? `incident-data+${flag}` : 'incident-data');
  /** The top bar's incident pill at a moment: the incident's last state read and when, linking to that moment's page. */
  const pillOf = (m) => m.pill || (m.doc ? { doc: m.doc, code: m.doc.state, at: m.at, href: go(m.key) ? m.key : 'incidents' } : 'none');
  const frameRead = (m) => (m.kept ? { what: 'Kept, as read', by: me().principal, at: m.at, digest: m.digest } : { what: 'Read', by: me().principal, at: m.at });
  /** The incident page around a body. The default moment passes nothing but the record, the tab, the read and the body,
   * so this head is the one every screen of the incident draws; other moments name their Overview and Data tabs. */
  function incidentPage(flag, tab, body) {
    const m = moments(D())[flag];
    const hrefs = flag ? { overview: go(m.overview) ? m.overview : 'incidents', data: dataKey(flag) } : undefined;
    return { ...IO.incidentFrame({ incident: m.doc, tab, read: frameRead(m), body: `<div class="wb-in">${body}</div>`, hrefs }), incidentPill: pillOf(m) };
  }

  /* ============================================================ 4 · incidents */
  function incidentRow(inc, o = {}) {
    const href = o.href ? go(o.href) : '';
    const title = href ? `<a class="wb-in-row-t" href="${esc(href)}">${esc(inc.title)}</a>` : `<span class="wb-in-row-t">${esc(inc.title)}</span>`;
    const sev = inc.severity || {};
    const unheld = (inc.responsibilities || []).filter((x) => !x.holder).map((x) => label(x.role, inc, 'roles').toLowerCase());
    const owner = inc.owner && inc.owner.name
      ? `<span class="wb-in-who"><b>${esc(IO.personName(inc.owner.name, { you: true }))}</b>${unheld.length ? `<small>Nobody holds ${esc(unheld.join(' or '))}</small>` : ''}</span>`
      : `<span class="wb-in-fault">${ic('alert', 'wb-i-xs')}<b>None named</b><span>The record names no accountable owner${unheld.length ? `, and nobody holds ${esc(unheld.join(' or '))}` : ''}</span></span>`;
    const triple = IO.triple({ doc: inc, compact: true, condition: inc.condition && { code: inc.condition.state }, incident: { code: inc.state }, recovery: inc.recovery && { code: inc.recovery.state } });
    return `<li class="wb-in-row"><span class="wb-in-row-ico">${ic('siren', 'wb-i-sm')}</span>
      <div class="wb-in-row-main">${title}
        <p class="wb-in-row-m"><span>${ic('contract', 'wb-i-xs')}${esc(svc(inc.service).name)}</span><span>Began ${IO.when(inc.establishedAt, { date: true })}</span>${inc.closedAt ? `<span>Closed ${IO.when(inc.closedAt, { date: true })}</span>` : ''}<code title="${esc(inc.incidentId)}">${esc(IO.short(inc.incidentId, 8))}</code></p>
        ${triple}</div>
      <dl class="wb-in-row-end"><div><dt>Severity</dt><dd>${sev.code ? IO.code(sev.code, inc.contractId, 'severity') : IO.absence('none', { compact: true, title: 'Not reported' })}</dd></div><div><dt>Accountable owner</dt><dd>${owner}</dd></div></dl>
      ${o.kept ? `<div class="wb-in-row-kept">${IO.asRead({ what: 'Kept, as read', ...o.kept })}</div>` : ''}</li>`;
  }
  function rehearsalRow(rh, d) {
    const scenario = ((d.R || {}).scenarios || []).find((s) => s.scenarioId === rh.scenario);
    const verdicts = [...countBy(rh.recorded, (s) => s.verdict)].map(([code, n]) => `${n} ${esc(label(code, rh, 'stepVerdicts').toLowerCase())}`).join(', ');
    const href = go(rehearsalHref(rh));
    const t = scenario ? scenario.statement : rh.scenario;
    return `<li class="wb-in-row wb-in-row-rh"><span class="wb-in-row-ico">${ic('rehearsal', 'wb-i-sm')}</span>
      <div class="wb-in-row-main">${href ? `<a class="wb-in-row-t" href="${esc(href)}">${esc(t)}</a>` : `<span class="wb-in-row-t">${esc(t)}</span>`}
        <p class="wb-in-row-m">${IO.stateMark('rehearsal')}<span>${IO.when(rh.at, { date: true })}</span><span>${esc(rh.confinement && rh.confinement.where)}</span><code title="${esc(rh.rehearsalId)}">${esc(IO.short(rh.rehearsalId, 8))}</code></p>
        <p class="wb-in-row-c">Its circuit, as recorded: ${(rh.recorded || []).length} steps · ${verdicts}</p></div>
      <dl class="wb-in-row-end"><div><dt>Verdict</dt><dd>${statusOf(rh)}</dd></div><div><dt>Counted</dt><dd><span class="wb-in-x">With rehearsals only</span></dd></div></dl></li>`;
  }
  IO.screen('incidents', {
    n: 4, title: 'Incidents', group: 'incident', for: 'operations', step: '2', rules: ['RI2', 'RI8', 'RI11', 'RI15'],
    real: 'Not declared: no capability establishes an incident and no read gives incidents to the workbench. The OV3 network page and its tab bar are live; the Incidents tab is new.',
    waits: 'IN1 (establish-incident), IN2 (the Incidents tab and its state answer), U19 (the incidents and rehearsals reads); LR1 for rehearsals.',
    text: 'The Incidents tab as read Dec 5: the active incident whose record names no accountable owner, the closed one as kept with whose read it was, and rehearsals in a group of their own, never counted with the service’s incidents. #incidents+empty draws the designed empty states.',
  }, ({ flags }) => {
    const d = D(); const r = d.R || {}; const T = d.T || {}; const DG = d.DG || {};
    const empty = flags && flags.has('empty');
    // The read's answer (stopgap, reported): records.js has the records, not the list the read answers.
    const at = READ_INCIDENTS;
    const active = empty ? [] : [r.incidentNoProtocol].filter(Boolean);
    const closed = empty ? [] : [r.incidentClosed].filter((x) => x && x.closedAt && ms(x.closedAt) <= ms(at));
    const rehearsals = empty ? [] : (r.rehearsals || []).filter((x) => ms(x.at) <= ms(at));
    const tile = (n, text) => `<div><b>${n}</b><span>${esc(text)}</span></div>`;
    const body = `<div class="wb-in"><p class="wbm-tab-lede">SideFX’s incidents for the services you operate. An active incident is read with your own session; a closed one was kept once, with whose read it was. Nothing here sets a state, a severity or an owner: each is the estate’s answer.</p>
        ${readBar({ at, date: true, key: empty ? 'incidents+empty' : 'incidents' })}
        <div class="wb-in-cohorts">
          <div class="wb-in-cohort"><p class="wb-in-k">The service’s incidents</p><div class="wb-counts">${tile(active.length, 'Active')}${tile(closed.length, 'Closed')}</div></div>
          <div class="wb-in-cohort wb-in-cohort-rh"><p class="wb-in-k">${ic('rehearsal', 'wb-i-xs')}Rehearsals, counted apart</p><div class="wb-counts">${tile(rehearsals.length, 'In rehearsals')}</div></div>
        </div>
        ${secH('Active, as read', 'Each read again when you open it')}
        ${active.length ? `<ul class="wb-in-rows">${active.map((inc) => incidentRow(inc, { href: go('no-protocol') ? 'no-protocol' : '' })).join('')}</ul>` : IO.absence('none', { title: 'No active incident', text: 'Observed, and none is active for the services you operate.' })}
        ${secH('Closed, as kept', 'Kept once, when the record said closed')}
        ${closed.length ? `<ul class="wb-in-rows">${closed.map((inc) => incidentRow(inc, { href: 'closed', kept: { by: d.VIEWER && d.VIEWER.principal, at: T.kept, digest: inc.digest || DG.incidentKept } })).join('')}</ul>` : IO.absence('none', { title: 'No closed incident', text: 'None has closed for the services you operate.' })}
        ${secH('In rehearsals', 'Confined, labeled, never counted with the service’s incidents')}
        ${rehearsals.length ? `<ul class="wb-in-rows">${rehearsals.map((x) => rehearsalRow(x, d)).join('')}</ul>${note('info', 'A rehearsal’s incident carries the rehearsal cohort. It shows here, apart, and in the rehearsal’s own record.')}` : IO.absence('none', { title: 'No rehearsal yet', text: 'No scenario has been rehearsed. A rehearsal’s incident would show here, apart.' })}
      </div>`;
    const page = IO.netPage({ tab: 'incidents', counts: { incidents: active.length }, body });
    return { ...page, incidentPill: active[0] ? { doc: active[0], at, href: go('no-protocol') ? 'no-protocol' : 'incidents' } : 'none' };
  });

  /* ============================================================= 5 · incident */
  function conditionCard(cond) {
    if (!cond) return card({ icon: 'gauge', title: 'The condition', body: IO.absence('not-published', { compact: true }) });
    const sigs = (cond.signals || []).map((s) => `<li class="wb-in-sig">${IO.kindMark(s.kind)}<span class="wb-in-sig-src"><span>${esc(s.source)}</span><code title="${esc(s.sourceIdentity)}">${esc(IO.short(s.sourceIdentity, 30))}</code></span>${link('signal', 'Open', 'chev-right')}</li>`).join('');
    return card({ icon: 'gauge', title: 'The condition', aside: statusOf(cond), body: `<p class="wb-in-meta">Since ${IO.when(cond.since, { seconds: true })} · classified by <code>${esc(cond.classifiedBy && cond.classifiedBy.capability)}</code></p>
      ${sigs ? `<ul class="wb-in-sigs" aria-label="The signals it rests on">${sigs}</ul>` : IO.absence('none', { compact: true, title: 'No signal' })}
      ${note('signal', 'Each signal keeps its source’s identity. Correlated, neither proves the other.')}` });
  }
  function actCard(act) {
    if (!act) return card({ icon: 'act', title: 'The act under way', body: IO.absence('none', { compact: true, title: 'No act yet' }) });
    const a = act.authority || {};
    const e = act.effect || {};
    const run = act.run ? IO.ref({ kind: 'flight', label: 'Its run', value: act.run, href: runScreen(act.run) }) : '';
    return card({ icon: 'act', title: 'The act under way', aside: statusOf(act), body: `<p class="wb-in-strong">${esc(act.act)}</p>
      ${dl([
        ['Authority', `${IO.code(a.kind, act.contractId, 'authority')}${a.profile ? ` <code>${esc(a.profile)}${a.revision != null ? ` r${esc(a.revision)}` : ''}</code>` : ''}`],
        ['Started', IO.when(act.startedAt, { seconds: true })],
        ['Its effect', esc(e.statement)],
        ['What may repeat', esc(act.mayRepeat)],
      ])}
      <div class="wb-in-refs">${run}${IO.refs(e.evidence)}</div>
      ${note('loop', 'Nothing is retried on its own.')}${link('responding', 'The response')}` });
  }
  function restorationCard(inc, protocol) {
    const cond = protocol && protocol.restorationCondition;
    const body = inc.restorationId
      ? `${IO.ref({ kind: 'record', label: 'Restoration assessment', value: inc.restorationId, href: go('recovery') })}`
      : IO.absence('none', { title: 'Not observed yet', text: 'No restoration assessment yet. A ready workload is recovery, not restoration.' });
    return card({ icon: 'restoration', title: 'Restoration', body: `${body}${cond ? `<p class="wb-in-meta">It will be held to: ${esc(cond.statement)}</p>` : ''}${link('recovery', 'Recovery')}` });
  }
  IO.screen('incident', {
    n: 5, title: 'An incident', group: 'incident', for: 'operations', step: '2–4', rules: ['RI1', 'RI2', 'RI6', 'RI8'],
    real: 'Not declared: no capability establishes an incident and no read publishes one. The network page’s chrome and the outcome card’s resolver are live.',
    waits: 'IN1 (establish-incident), IN2 (the incident’s page and its state answer), IN3 (its outcome view), U19 (the incidents read), U20 (the condition and its signals); RS1 for the act.',
    text: 'The incident page’s Overview as read 2:17:40 PM ET: the head with the three states apart, the owner and who holds each responsibility, the four steps; the timeline through the record’s view; the condition and its two signals, the obligation, the uncertain act and a restoration not observed yet.',
  }, () => {
    const d = D(); const r = d.R || {};
    const m = moments(d)[''];
    const inc = m.doc;
    const obligations = (inc.obligations || []).map((o) => obligationRow(o, inc)).join('');
    return incidentPage('', 'overview', `${readBar({ at: m.at, key: 'incident', following: true })}
      <div class="wb-in-split">
        <div class="wb-in-main">${IO.recordCard({ doc: inc, title: 'The incident record', kept: { by: me().principal, at: m.at } })}</div>
        <aside class="wb-in-side" aria-label="Where it stands">
          <h2 class="wb-in-k">Where it stands</h2>
          ${conditionCard(r.condition)}
          ${card({ icon: 'user', title: 'The obligation', body: obligations ? `${obligations}${otherNote()}` : IO.absence('none', { compact: true, title: 'No obligation affected' }) })}
          ${actCard(r.act1Uncertain)}
          ${restorationCard(inc, r.protocol)}
        </aside>
      </div>`);
  });

  /* =============================================================== 6 · impact */
  IO.screen('impact', {
    n: 6, title: 'Impact', group: 'incident', for: 'operations', step: '2', rules: ['RI1', 'RI8', 'RI11'],
    real: 'Not declared: resolve-incident-impact is new (3.5). The outcome card’s resolver is live; the relations primitive is a candidate.',
    waits: 'IN1 (resolve-incident-impact), IN3 (its outcome view), U19, FE1 (the identities resolved against the catalogue).',
    text: 'The Impact tab: the assessment through its view, the graph from the service down to the workload (a list on phones), the obligation as another person’s request without a link, the consumer, and the severity as the assessment’s answer, not the workbench’s.',
  }, () => {
    const d = D(); const r = d.R || {};
    const inc = moments(d)[''].doc;
    const imp = r.impact || {};
    const by = imp.assessedBy || {};
    const sev = imp.severity || {};
    const crit = sev.criteria || [];
    const nodes = (imp.graph && imp.graph.nodes) || [];
    const tile = (n, text) => `<div><b>${n}</b><span>${esc(text)}</span></div>`;
    const obligations = (imp.obligations || []).map((o) => {
      const now = (inc.obligations || []).find((x) => x.run === o.run);
      return obligationRow(o, imp, now ? `<p class="wb-in-meta">The incident record, read ${IO.when(moments(d)[''].at, { seconds: true })}: ${IO.code(now.state, inc.contractId, 'obligations')}</p>` : '');
    }).join('');
    return incidentPage('', 'impact', `<p class="wbm-tab-lede">What the condition affects, as <code>${esc(by.capability)}</code> answered at ${IO.when(imp.assessedAt, { seconds: true })}: the capabilities from the service down to the workload, the obligations and the consumers. The workbench draws the answer; it assesses nothing.</p>
      <div class="wb-in-cohorts">
        <div class="wb-in-cohort"><p class="wb-in-k">The graph, by state</p><div class="wb-counts">${[...countBy(nodes, (n) => n.state)].map(([code, n]) => tile(n, label(code, imp, 'nodeStates'))).join('')}</div></div>
        <div class="wb-in-cohort"><p class="wb-in-k">Owed and reached</p><div class="wb-counts">${tile((imp.obligations || []).length, 'Obligations')}${tile((imp.consumers || []).length, 'Consumers')}</div></div>
      </div>
      <div class="wb-grid-2">
        ${card({ icon: 'gauge', title: 'Severity', aside: sev.code ? IO.code(sev.code, imp.contractId, 'severity') : '', body: `<p class="wb-in-strong">The assessment’s answer, not the workbench’s.</p>
          <p class="wb-in-meta"><code>${esc(by.capability)}</code> set it from ${crit.length} ${crit.length === 1 ? 'criterion' : 'criteria'}, each with its basis, drawn below in the record. Nothing here can change it.</p>
          <div class="wb-in-refs">${by.run ? IO.ref({ kind: 'run', label: 'Its run', value: by.run, href: runScreen(by.run) }) : ''}${imp.digest ? IO.ref({ kind: 'record', label: 'Impact', value: imp.digest }) : ''}</div>` })}
        ${card({ icon: 'user', title: 'The obligation', body: obligations ? `${obligations}${otherNote()}` : IO.absence('none', { compact: true, title: 'No obligation affected' }) })}
      </div>
      ${IO.recordCard({ doc: imp, title: 'The impact assessment' })}`);
  });

  /* ============================================================= 11 · recovery */
  IO.screen('recovery', {
    n: 11, title: 'Recovery', group: 'incident', for: 'operations', step: '4', rules: ['RI6', 'RI9'],
    real: 'Not declared: verify-service-restoration is new; read-flight-closure and verify-objective-fulfillment exist and are its evidence (3.5).',
    waits: 'RV1 (verify-service-restoration), RV2 (the recovery section), RS1 (the acts and their recordings), U19.',
    text: 'The Recovery tab at 2:22:31 PM ET: the restart’s physical result (the workload ready, neutral) beside the restoration assessment (verified: the only positive tone), with its new observation and the condition it was held to; below, the same section pending, where Verify restoration is an act, and not restored.',
  }, () => {
    const d = D(); const r = d.R || {}; const T = d.T || {};
    const m = moments(d).verified;
    const rest = r.restoration || {};
    const obs = rest.observation || {};
    const p = r.protocol || {};
    const pending = r.restorationPending;
    const not = r.restorationNot;
    const col = (icon, title, sub, inner) => `<section class="wb-in-col" aria-label="${esc(title)}"><header class="wb-in-colh">${ic(icon, 'wb-i-sm')}<div><h2>${esc(title)}</h2><p>${esc(sub)}</p></div></header>${inner}</section>`;
    return incidentPage('verified', 'recovery', `${readBar({ at: m.at, key: 'recovery', following: true })}
      <p class="wbm-tab-lede">Recovery is the physical result of the acts; restoration is the promised experience observed again. They are kept apart: a ready workload is not a restored service, and only a verified restoration shows as one.</p>
      <div class="wb-in-apart">
        ${col('recovery', 'Recovery', 'The physical result of the acts', IO.recordCard({ doc: r.act1, title: 'The restart’s effect', compact: true }))}
        ${col('restoration', 'Restoration', 'The promised experience, observed again', `${IO.recordCard({ doc: rest, title: 'The restoration assessment', compact: true })}
          <div class="wb-in-refs">${obs.run ? IO.ref({ kind: 'run', label: 'The observation', value: obs.run, href: runScreen(obs.run) }) : ''}${obs.page ? IO.ref({ kind: 'digest', label: 'Its page', value: obs.page }) : ''}${p.protocolId ? IO.ref({ kind: 'record', label: `Protocol r${p.revision}`, value: p.protocolId }) : ''}</div>`)}
      </div>
      ${secH('The same section, in its other states', 'Each labeled: another moment, or the variant')}
      <div class="wb-in-states">
        <section class="wb-in-state" aria-label="At another moment">
          <p class="wb-in-state-k"><b>At another moment</b><span>as read ${IO.when(T.readPending, { seconds: true })}</span>${pending ? statusOf(pending) : ''}</p>
          ${IO.absence('none', { title: 'Not observed yet', text: 'The workload is ready, and recovery stays unverified until the promised experience is observed again.' })}
          ${pending ? IO.recordCard({ doc: pending, title: 'The restoration assessment', compact: true, also: false }) : IO.absence('not-published', { compact: true })}
          <div class="wb-in-act">${go('verify-restoration') ? `<a class="wb-btn wb-btn-ghost wb-btn-sm" href="#verify-restoration">${ic('restoration', 'wb-i-sm')}Verify restoration</a>` : ''}<p class="wbm-hint">An act: it puts an approval card in your own conversation naming exactly what runs. Nothing runs from this page.</p></div>
        </section>
        <section class="wb-in-state" aria-label="In the variant">
          <p class="wb-in-state-k"><b>In the variant</b><span>as assessed ${IO.when(not && not.verdictAt, { seconds: true })}</span>${not ? statusOf(not) : ''}</p>
          ${not ? IO.recordCard({ doc: not, title: 'The restoration assessment', compact: true }) : IO.absence('not-published', { compact: true })}
          ${note('siren', `The incident then closes unresolved and goes to a person; nothing is retried on its own. ${link('closed', 'The closed incident')}`)}
        </section>
      </div>`);
  });

  /* ===================================================== verify-restoration (variant) */
  IO.screen('verify-restoration', {
    title: 'Verify restoration: the act’s approval card', group: 'incident', for: 'operations', step: '4', rules: ['RI2', 'RI3', 'RI6'],
    text: 'Verify restoration, proposed from the incident’s Recovery tab while restoration is pending, lands in the viewer’s own conversation as a turn waiting for approval.',
  }, () => {
    const d = D(); const r = d.R || {}; const T = d.T || {}; const ID = d.ID || {};
    const inc = r.incidentPending || r.incident || {};
    const p = r.protocol || {};
    const cond = p.restorationCondition || {};
    const s = svc(inc.service);
    const conv = (d.CONVS || []).find((c) => c.id === ID.convOps);
    const from = `<span class="wb-mchip">${ic('siren', 'wb-i-xs')}From incident <code>${esc(IO.short(inc.incidentId, 8))}</code> · Recovery</span>`;
    const body = IO.turn(IO.userMsg(`Verify restoration: ${s.name}`, T.readPending, from) + IO.netMsg(T.readPending, IO.approvalCard({
      icon: 'restoration', title: 'Verify restoration',
      what: { text: `One new observation of the promised experience, held to protocol ${p.protocolId} r${p.revision}’s restoration condition`, capability: cond.observation, payload: { incidentId: inc.incidentId, protocol: { id: p.protocolId, revision: p.revision } } },
      on: `${s.name} · route ${s.route} r${s.routeRevision}`,
      authority: `Protocol ${p.protocolId} r${p.revision}: its restoration condition`,
      as: me().name,
      effect: 'One restoration assessment, from a new observation after the last act',
      repeats: 'It can be asked again: each run is one new observation, kept with its own run',
      blocks: [{ h: 'The condition it is held to', html: `<p class="wb-plan-row">${ic('target', 'wb-i-sm')}<span>${esc(cond.statement)}</span></p>`, span2: true }],
      approveHref: 'recovery', cancelHref: 'recovery',
    })), 'ready');
    return { ...IO.conv({ current: ID.convOps, title: conv ? conv.title : 'Incident', body }), incidentPill: pillOf(moments(d).pending) };
  });

  /* =============================================================== 12 · closed */
  IO.screen('closed', {
    n: 12, title: 'A closed incident', group: 'incident', for: 'operations', step: '4', rules: ['RI7', 'RI15', 'RI16'],
    real: 'Not declared: no capability closes an incident, and the kept capture (workbench/incident-capture v1) is new.',
    waits: 'RV2 (the closed incident), IN2, U19; LR2 for the measures.',
    text: 'The closed incident as kept, with whose read it was and its digest: how it closed and its restoration, the obligation that stays late with its deadline missed, its own times each counted once, the way to its learning, and the truthful alternative: closed, unresolved, handed to a person.',
  }, () => {
    const d = D(); const r = d.R || {};
    const m = moments(d).closed;
    const inc = m.doc || {};
    const rest = [r.restoration, r.restorationNot].find((x) => x && x.assessmentId === inc.restorationId) || null;
    const u = r.incidentUnresolved;
    const times = Object.entries(inc.times || {});
    const how = card({ icon: 'siren', title: 'How it closed', aside: statusOf(inc), body: `${dl([
      ['Closed', IO.when(inc.closedAt, { seconds: true })],
      ['Its restoration', rest ? `${statusOf(rest)} <span class="wb-in-x">${IO.when(rest.verdictAt, { seconds: true })}</span>` : IO.absence('none', { compact: true, title: 'No assessment' })],
    ])}<div class="wb-in-refs">${rest && rest.digest ? IO.ref({ kind: 'record', label: 'Restoration assessment', value: rest.digest, href: go('recovery') }) : ''}</div>
      ${note('restoration', 'A closure names its restoration assessment: the promised experience observed again, never the acts’ own result.')}` });
    const stays = card({ icon: 'clock', title: 'What stays', body: (inc.obligations || []).length ? `${inc.obligations.map((o) => obligationRow(o, inc)).join('')}${note('lock', 'Recovery erases nothing: a missed deadline stays missed and a late delivery stays late. Another person’s request: a row, never a link.')}` : IO.absence('none', { compact: true, title: 'No obligation affected' }) });
    const tiles = times.map(([k, v]) => `<div class="wb-in-time"><span class="wb-in-time-l">${esc(IO.humanize(k))}</span>${v == null ? IO.absence('none', { compact: true, title: 'Not yet' }) : `<b>${esc(IO.dur(v))}</b>`}<small>n = 1: this incident, no average</small></div>`).join('');
    const alt = u ? `<section class="wb-in-alt" aria-label="The truthful alternative">
        <div class="wb-in-alt-h"><span class="wb-in-k">The truthful alternative</span>${statusOf(u)}</div>
        ${IO.triple({ doc: u, compact: true, condition: u.condition && { code: u.condition.state }, incident: { code: u.state }, recovery: u.recovery && { code: u.recovery.state } })}
        ${u.unresolved ? `<p>${esc(u.unresolved.statement)}</p><p class="wb-in-meta">Handed to <b>${esc(u.unresolved.handedTo)}</b> · ${IO.when(u.unresolved.at, { seconds: true })}</p>` : ''}
        ${note('info', `An unresolved closure is truthful, not a failure to close. Its obligation stays as it was: ${(u.obligations || []).map((o) => IO.code(o.state, u.contractId, 'obligations')).join(' ')}`)}
        ${link(dataKey('unresolved'), 'Its record')}
      </section>` : '';
    return incidentPage('closed', 'overview', `<div class="wb-in-read wb-in-read-kept" role="note"><span class="wb-in-read-t">${ic('archive', 'wb-i-xs')}<span>Kept once, when its record said closed. What you see is that read, and it is never read again.</span></span></div>
      <div class="wb-grid-2">${how}${stays}</div>
      ${secH('Its own times', 'Each counted once: one incident')}
      <div class="wb-in-times">${tiles || IO.absence('none', { compact: true, title: 'No times' })}</div>
      <p class="wbm-hint">Detection to recognition runs from the first signal to the incident established; response from established to the first act; restoration from established to the verified restoration. ${link('measures', 'The measures, side by side')}</p>
      <div class="wb-grid-2">
        ${card({ icon: 'learning', title: 'Its learning', body: inc.learningId ? `${IO.ref({ kind: 'record', label: 'Learning', value: inc.learningId, href: go('learning') })}<p class="wb-in-meta">Findings, hypotheses and corrections from what was retained: a record of its own.</p>${link('learning', 'Open its learning')}` : IO.absence('none', { compact: true, title: 'No learning yet' }) })}
        ${alt}
      </div>
      ${IO.recordCard({ doc: inc, title: 'The incident record, as kept', kept: { by: me().principal, at: m.at, digest: m.digest } })}`);
  });

  /* ============================================================= 17 · learning */
  IO.screen('learning', {
    n: 17, title: 'Learning', group: 'learning', for: 'operations', step: '5', rules: ['RI14'],
    real: 'Not declared: resolve-incident-learning and rehearse-reliability-scenario are new. The governed change it ends in is live today: approve-flight-plan, fly-flight-plan and the closure PROMISE_CLOSED.',
    waits: 'LR1 (rehearse-reliability-scenario, resolve-incident-learning), LR2 (the Learning tab), the GCP plan’s A4; RV1 first.',
    text: 'The Learning tab, read Dec 10: the finding with its evidence, a condition seen in an incident and a rehearsal (labeled), each hypothesis with its author (the model’s did not hold and stays; the person’s passed through the governed change), and the next flight’s corrected profile.',
  }, () => {
    const d = D(); const r = d.R || {}; const T = d.T || {};
    const m = moments(d).closed;
    const inc = m.doc || {};
    const L = r.learning || {};
    const by = L.resolvedBy || {};
    const hyps = L.hypotheses || [];
    const findings = L.findings || [];
    const tile = (n, text) => `<div><b>${n}</b><span>${esc(text)}</span></div>`;
    const seenChip = (s) => {
      const rh = rehearsalOf(s.id);
      if (rh) return `<span class="wb-in-rhref">${IO.stateMark('rehearsal')}${IO.ref({ kind: 'record', label: IO.whenText(rh.at, { date: true, et: false }), value: s.id, href: go(rehearsalHref(rh)) })}</span>`;
      return IO.ref({ kind: 'record', label: s.id === inc.incidentId ? 'This incident' : 'Record', value: s.id, href: s.id === inc.incidentId ? go('closed') : '' });
    };
    const finding = (f) => {
      const seen = f.seenIn || [];
      const nRh = seen.filter((s) => rehearsalOf(s.id)).length;
      const parts = [seen.length - nRh ? `${seen.length - nRh} ${seen.length - nRh === 1 ? 'incident' : 'incidents'}` : '', nRh ? `${nRh} ${nRh === 1 ? 'rehearsal' : 'rehearsals'}` : ''].filter(Boolean).join(' and ');
      return card({ icon: 'finding', cls: 'wb-in-finding', titleHtml: `Finding <code>${esc(f.findingId)}</code>`, aside: IO.dig('Finding', f.digest), body: `<p class="wb-in-lead">${esc(f.statement)}</p>
        ${dl([['Layer', esc(f.layer)], ['Seen in', `<span class="wb-in-seen">${seen.map(seenChip).join('')}</span>`], ['Its evidence', IO.refs(f.evidence) || IO.absence('none', { compact: true, title: 'No evidence named' })]])}
        ${seen.length > 1 ? `<div class="wb-in-rule">${ic('shield', 'wb-i-sm')}<p>Seen in ${esc(parts)}, kept apart. Nothing becomes a rule by being seen twice: a correction enters only through the governed change.</p></div>` : ''}` });
    };
    const chain = (c) => `<ol class="wb-in-chain" aria-label="The governed change">
        <li><span class="wb-in-chain-n">1</span><div class="wb-in-chain-b"><b>Approved</b><span>by ${esc(IO.personName(c.approvedBy, { you: true }))}: <q>${esc(c.statement)}</q></span>${IO.dig('Plan', c.planDigest)}</div></li>
        <li><span class="wb-in-chain-n">2</span><div class="wb-in-chain-b"><b>Flown</b>${c.run ? IO.ref({ kind: 'flight', label: 'Its run', value: c.run, href: runScreen(c.run) }) : ''}</div></li>
        <li><span class="wb-in-chain-n">3</span><div class="wb-in-chain-b"><b>Closed</b><span class="wb-in-chain-v">${IO.code(c.closure, L.contractId, 'closures')}<span class="wb-in-x">${IO.when(c.at, { date: true })}</span></span>${IO.dig('Closure', c.closureDigest)}</div></li>
        <li><span class="wb-in-chain-n">4</span><div class="wb-in-chain-b"><b>The profile it wrote</b>${IO.dig('Profile', c.profile)}</div></li>
      </ol>`;
    const hyp = (h) => {
      const model = h.author && h.author.kind === 'MODEL';
      const rh = rehearsalOf(h.rehearsal);
      const author = model
        ? `<p class="wb-proposal">${ic('hypothesis', 'wb-i-xs')}<span>Proposed by <b>${esc(h.author.name)}</b>. A proposal: it admits nothing, and it is never a decision.</span></p>`
        : `<p class="wb-in-author">${ic('user', 'wb-i-xs')}<span>Proposed by <b>${esc(IO.personName(h.author && h.author.name, { you: true }))}</b></span></p>`;
      return card({ icon: 'hypothesis', cls: `wb-in-hyp${model ? ' wb-in-hyp-model' : ''}`, titleHtml: `Hypothesis <code>${esc(h.hypothesisId)}</code>`, aside: IO.code(h.state, L.contractId, 'hypotheses'), body: `${author}
        <p class="wb-in-lead">${esc(h.statement)}</p>
        ${dl([
          ['Tested in', rh ? `<span class="wb-in-seen">${IO.stateMark('rehearsal')}${statusOf(rh)}<span class="wb-in-x">${IO.when(rh.at, { date: true })}</span>${link(rehearsalHref(rh), 'Open', 'chev-right')}</span>` : IO.absence('none', { compact: true, title: 'Not rehearsed yet' })],
          ['Its result', esc(h.result)],
        ])}
        ${h.change ? chain(h.change) : note('archive', 'It stays in the record with its result, as answered.')}` });
    };
    const corrections = L.candidateCorrections || [];
    const next = L.nextFlight || {};
    return incidentPage('closed', 'learning', `${readBar({ what: 'Learning read', at: L.resolvedAt || T.learningRead, date: true })}
      <p class="wbm-tab-lede">What was learned from this incident’s retained evidence, as <code>${esc(by.capability)}</code> answered. Each hypothesis keeps its author and its result; a correction enters only through the governed change.</p>
      <div class="wb-in-cohorts">
        <div class="wb-in-cohort"><p class="wb-in-k">Counted</p><div class="wb-counts">${tile(findings.length, findings.length === 1 ? 'Finding' : 'Findings')}${[...countBy(hyps, (h) => h.state)].map(([code, n]) => tile(n, label(code, L, 'hypotheses'))).join('')}${tile(corrections.length, corrections.length === 1 ? 'Candidate correction' : 'Candidate corrections')}</div></div>
      </div>
      ${findings.length ? findings.map(finding).join('') : IO.absence('none', { title: 'No finding yet', text: 'Nothing was found in the retained evidence yet.' })}
      ${secH('Hypotheses', 'Each with its author and its result; none is removed')}
      ${hyps.length ? `<div class="wb-in-hyps">${hyps.map(hyp).join('')}</div>` : IO.absence('none', { title: 'No hypothesis yet' })}
      <div class="wb-grid-2">
        ${card({ icon: 'wand', title: 'Candidate corrections', body: corrections.length ? `<ul class="wb-in-list">${corrections.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : IO.absence('none', { compact: true, title: 'No candidate correction' }) })}
        ${card({ icon: 'route', title: 'The next flight', body: next.statement ? `<p class="wb-in-strong">${esc(next.statement)}</p><div class="wb-in-refs">${IO.dig('Profile', next.profile)}</div>` : IO.absence('none', { compact: true, title: 'No change to the next flight' }) })}
      </div>
      ${IO.recordCard({ doc: L, title: 'The learning record', kept: { by: me().principal, at: L.resolvedAt || T.learningRead } })}`);
  });

  /* ======================================================= incident-data (variant) */
  IO.screen('incident-data', {
    title: 'The incident’s Data tab', group: 'incident', for: 'operations', step: '2–4', rules: ['RI2', 'RI12'],
    text: 'The incident page’s Data tab: the record exactly as read (or as kept, once closed), pretty-printed, with its digest and whose read it was. Flags pick the moment: +verified, +pending, +closed, +unresolved, +no-protocol.',
  }, ({ flags }) => {
    const d = D();
    const all = moments(d);
    const flag = Object.keys(all).find((k) => k && flags && flags.has(k)) || '';
    const m = all[flag];
    const doc = m.doc || {};
    const viewHref = go(m.view) || go(m.overview) || '#incidents';
    const caption = m.kept ? 'The incident record, exactly as kept: one read, kept once when it said closed' : 'The incident record, exactly as your session read it';
    const digestLine = flag === '' ? `<p class="wb-in-meta">The digest is of the bytes this read returned; the record names its own digest inside.</p>` : '';
    return incidentPage(flag, 'data', `<p class="wbm-tab-lede">The exact JSON, pretty-printed: nothing of a view and nothing of the workbench’s own. The workbench keeps no incident; what it shows is always someone’s read of the estate’s record.</p>
      <section class="wb-out-card wb-rec wb-in-data" aria-label="The incident record">
        <header class="wb-out-header"><span class="wb-rec-title">The incident record</span><span class="wb-out-contract">${ic('file', 'wb-i-xs')}<span>${esc(doc.contractId || 'No contract named')}</span></span>${statusOf(doc) ? `<span class="wb-out-card-status"><span>Status</span>${statusOf(doc)}</span>` : ''}
          <nav class="wb-out-tabs" aria-label="The record"><a class="wb-out-tab wb-out-tablink" href="${esc(viewHref)}">View</a><a class="wb-out-tab wb-out-tablink" href="#${esc(dataKey(flag))}" aria-current="page">${ic('database', 'wb-i-xs')}Data</a></nav></header>
        <div class="wb-out-panel wb-out-data-panel">${digestLine}${IO.dataView(doc, { caption, digest: m.digest || doc.digest })}${m.digest || doc.digest ? '' : IO.absence('none', { compact: true, title: 'No digest: this moment was not kept' })}</div>
        <footer class="wb-out-footer"><span>${ic('braces', 'wb-i-xs')}<span>The record’s own fields, in its own order</span></span>${IO.asRead({ what: m.kept ? 'Kept, as read' : 'Read', by: me().principal, at: m.at })}</footer>
      </section>`);
  });
})();
