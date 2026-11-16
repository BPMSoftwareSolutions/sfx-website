// Incident operations: agent H's screens (designs/incident-operations, docs/incident-operations-plan.md 6.3).
//    1 service-levels  The Service levels tab, evaluated: the condition first, each objective counts first, every bad
//                      outcome as a row, the reconciliation, burn signals last. Flag +today: the tab as it is today.
//    2 signals         The service's signals and the channels they reach the estate by. Flags: +none, +unavailable,
//                      +unobserved, +unpublished (the same page in its other 6.4 states, labelled as such).
//    3 signal          One signal: as the source gave it, its repeats, the signal it was correlated with, side by side,
//                      the condition it was classified into, what else was observed. A flag naming the first 8
//                      characters of a signal's id opens that signal (#signal+9f6c2a14).
//   20 measures        The six measures side by side, the two cohorts apart, the weekly counts as small multiples.
//   21 program         The reliability program on its project: the live board's markup. Flag +conversations.
//   22 states          The gallery: every code of the three states and of the records, an incident begun by an
//                      invariant violation, every absence of 6.4 with where it appears, the run states.
// Variant (routable, not listed): evaluate-now, the approval card "Evaluate now" leads to (the GCP plan's M2 act).
//
// Frame words only. Every word about a service, a step or a state comes from js/records.js: a record's members, or a
// code through its view's map (IO.code, IO.codeInfo). One stopgap is local and says so: the two signal channels of
// screen 2 and the view that draws them (records.js declares no channel record yet; reported to the lead).
(() => {
  'use strict';
  const IO = window.IO;
  if (!IO || typeof IO.screen !== 'function') return;
  const { esc, ic } = IO;

  /* ================================================================== helpers */
  const D = () => IO.data();
  const svcName = (id) => { const s = (D().SERVICES || []).find((x) => x.id === id); return s ? s.name : String(id ?? ''); };
  const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  const num = (n) => (Number.isInteger(n) && n >= 0 && n < NUM.length ? NUM[n] : Number(n).toLocaleString('en-US'));
  /** "one incident", "two rehearsals": a count in words with its noun. */
  const counted = (n, one, many) => `${num(n)} ${n === 1 ? one : many || `${one}s`}`;
  const pct = (x) => `${(Math.round(x * 1000) / 10).toLocaleString('en-US', { maximumFractionDigits: 1 })}%`;
  const labelOf = (code, view, map, fallback) => { const c = IO.codeInfo(code, view, map); return c.mapped ? c.label : (fallback ?? String(code ?? '')); };
  const lowerFirst = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);
  /** A hash for a screen with flags, keeping +still when the page has it (+embed is kept by the router). */
  const hashOf = (key, flags, ...more) => `#${[key, ...more, ...(flags && flags.has('still') ? ['still'] : [])].join('+')}`;
  /** A link to a screen only when that screen is registered; else its text. */
  const linkTo = (key, html, cls = '') => (IO.has(String(key).split('+')[0]) ? `<a${cls ? ` class="${cls}"` : ''} href="#${esc(key)}">${html}</a>` : `<span${cls ? ` class="${cls}"` : ''}>${html}</span>`);
  const section = (title, body, o = {}) => `<section class="wb-hl-sec${o.cls ? ` ${o.cls}` : ''}"${o.id ? ` id="${o.id}"` : ''} aria-label="${esc(title)}"><div class="wb-section-h wbm-wrap"><h2>${esc(title)}</h2>${o.aside ? `<span class="wb-muted">${o.aside}</span>` : ''}</div>${body}</section>`;
  const signalsOf = (R) => [R.signalPhysical, R.signalService, R.signalProvider, R.signalTrend].filter(Boolean);
  /** The flag that opens one signal on screen 3: the first 8 characters of its id. */
  const sigFlag = (s) => String(s.signalId || '').slice(0, 8);
  /** "3 notifications, one signal" (RI13): repeats counted, never multiplied. */
  const repeats = (s) => (Number(s.notifications) > 1 ? `${Number(s.notifications).toLocaleString('en-US')} notifications, one signal` : '1 notification');

  /** A "states of this page" switcher: a prototype control (gx-), never drawn inside the review page's frames. */
  function stateSwitch(key, flags, list, current) {
    if (flags.has('embed')) return '';
    return `<nav class="gx-hl-states" aria-label="This page’s other states (prototype)">${ic('flask', 'wb-i-xs')}<span>This page’s states</span>${list.map(([flag, text]) => `<a href="${esc(hashOf(key, flags, ...(flag ? [flag] : [])))}"${flag === current ? ' aria-current="true"' : ''}>${esc(text)}</a>`).join('')}</nav>`;
  }
  const variantNote = (text) => `<p class="wb-hl-variant">${IO.sampleMark('Another state of this page')}<span>${esc(text)}</span></p>`;

  /** The Service levels tab's own sections, for one service: its objectives, its signals and its measures (RD3). */
  function subnav(active, o = {}) {
    const items = [['service-levels', 'target', 'Objectives'], ['signals', 'signal', 'Signals', o.signals], ['measures', 'measure', 'Measures']];
    return `<nav class="wb-hl-subnav" aria-label="Service levels of ${esc(o.service)}" data-gx-tabs>
      <span class="wb-hl-subsvc">${ic('contract', 'wb-i-xs')}<b>${esc(o.service)}</b></span>
      ${items.map(([k, icon, text, n]) => `<a class="wb-hl-subtab" href="${IO.has(k) ? `#${k}` : '#'}"${k === active ? ' aria-current="page"' : ''}>${ic(icon, 'wb-i-sm')}<span>${text}</span>${n != null ? `<small>${esc(n)}</small>` : ''}</a>`).join('')}
    </nav>`;
  }
  const crumbsTo = (last, icon) => IO.crumbs([['service-levels', 'network', 'OV3 network'], ['service-levels', 'target', 'Service levels'], [null, icon, last]]);
  /** The network page on its Service levels tab, with this tab's own sections. */
  const tabPage = (active, body, o = {}) => ({ ...IO.netPage({ tab: 'service-levels', body: subnav(active, o) + body }), ...(o.top ? { top: o.top } : {}), incidentPill: o.pill });

  /* ===================================================== 1 · service levels */
  /** A thin segmented bar (one whole, its parts beside their figures): an SVG, so no inline style; 3-unit surface gaps. */
  function segbar(parts, aria) {
    const shown = parts.filter((p) => p.n > 0);
    const total = shown.reduce((s, p) => s + p.n, 0);
    if (!total) return '<span class="wb-hl-seg wb-hl-seg-empty" aria-hidden="true"></span>';
    const W = 400; const GAP = 3; const avail = W - GAP * (shown.length - 1);
    let x = 0;
    const rects = shown.map((p) => { const w = Math.max((avail * p.n) / total, 2); const r = `<rect class="wb-hl-t-${p.tone}${p.alt ? ' wb-hl-alt' : ''}" x="${x.toFixed(2)}" y="0" width="${w.toFixed(2)}" height="8"/>`; x += w + GAP; return r; });
    return `<span class="wb-hl-seg"><svg viewBox="0 0 ${W} 8" preserveAspectRatio="none" role="img" aria-label="${esc(aria)}">${rects.join('')}</svg></span>`;
  }

  function serviceLevels({ flags }) {
    const { R, VIEWER, RUNS } = D();
    const ev = R.evaluation;
    const cond = R.conditionNow;
    const service = svcName(ev.service);
    if (flags.has('today')) {
      // The tab as it is live today (src/views/workbench/service-levels.js): its only state, no-capability.
      return {
        ...IO.netPage({ tab: 'service-levels', body: `${variantNote('The tab as it is live today: its only state, until an evaluation capability is declared.')}
          <div class="wbm-void"><span class="wbm-void-ico">${ic('target', 'wb-i-lg')}</span>${IO.stateMark('not-declared')}<h2>No evaluation capability is declared yet</h2><p>Service levels come from an evaluation that someone with the operations role approves, one run at a time. The estate declares no capability for that evaluation yet, so there is nothing to evaluate and nothing to show.</p><p class="wbm-role">${ic('lock', 'wb-i-xs')}<span>Visible to the operations role</span></p></div>
          ${stateSwitch('service-levels', flags, [['', 'Evaluated'], ['today', 'Today: not declared']], 'today')}` }),
        incidentPill: 'none',
      };
    }
    const EV = ev.contractId;
    const mine = ((RUNS && RUNS.list) || []).some((r) => r.runId === (ev.evaluatedBy && ev.evaluatedBy.run));
    const approver = mine ? VIEWER.name : null;

    // The context: the service, the window, the objectives' revision and state (raw when the view maps no label), and the act.
    const days = Math.round((Date.parse(ev.window.to) - Date.parse(ev.window.from)) / 864e5);
    const ctx = `<div class="wb-hl-ctx">
        <span class="wb-rc">${ic('calendar', 'wb-i-xs')}The last ${esc(days)} days: ${IO.when(ev.window.from, { date: true })} to ${IO.when(ev.window.to, { date: true })}</span>
        <span class="wb-rc">${ic('target', 'wb-i-xs')}Objectives r${esc(ev.objectivesRevision)} ${IO.code(ev.objectivesState, EV, 'objectivesStates')}</span>
        <span class="wb-rc">${ic('network', 'wb-i-xs')}Evaluated by <code>${esc(ev.evaluatedBy && ev.evaluatedBy.capability)}</code></span>
        <span class="wb-hl-ctx-act"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${IO.has('evaluate-now') ? '#evaluate-now' : '#'}">${ic('play', 'wb-i-sm')}Evaluate now</a></span>
      </div>
      ${IO.asRead({ what: 'Evaluated in a run approved', by: approver, at: ev.evaluatedAt, digest: ev.digest })}`;

    // The service's condition leads (frame: the condition's state through its view, its since, what it rests on).
    const sigs = Array.isArray(cond.signals) ? cond.signals : [];
    const condStrip = `<div class="wb-hl-cond">
        <div class="wb-hl-cond-a"><span class="wb-hl-k">${ic('gauge', 'wb-i-xs')}Condition</span>
          <p class="wb-hl-cond-v">${IO.code(cond.state, cond.contractId, 'conditions')}${cond.since ? `<span>since ${IO.when(cond.since, { date: true })}</span>` : ''}</p>
          <p class="wb-hl-cond-by">Classified ${IO.when(cond.observedAt, { seconds: true })} by <code>${esc(cond.classifiedBy && cond.classifiedBy.capability)}</code></p></div>
        <div class="wb-hl-cond-b"><span class="wb-hl-k">${ic('signal', 'wb-i-xs')}Rests on</span>
          <p class="wb-hl-cond-sigs">${sigs.length ? sigs.map((s) => IO.kindMark(s.kind)).join('') : IO.absence('none', { compact: true, title: 'No signal' })}<span class="wb-muted">${esc(counted(sigs.length, 'signal'))}</span></p>
          ${IO.has('signals') ? `<a class="wb-btn wb-btn-ghost wb-btn-sm" href="#signals">Its signals${ic('arrow-right', 'wb-i-xs')}</a>` : ''}</div>
      </div>`;

    // Each objective: counts first, the parts of the whole beside their figures, the percentage second and smaller.
    const part = (m, n) => { const c = IO.codeInfo(m.toUpperCase(), EV, 'counted'); return { m, n, label: c.mapped ? c.label : IO.humanize(m), tone: c.mapped && c.tone ? c.tone : 'neutral' }; };
    const objective = (o) => {
      const c = o.counts || {};
      const eligible = Number(c.eligible) || 0;
      const pend = Number(c.pending) || 0;
      const parts = ['good', 'late', 'failed', 'unresolved'].map((m) => part(m, Number(c[m]) || 0));
      let prev = null; // a part whose tone repeats its drawn neighbour's is drawn lighter, so the two stay apart
      parts.forEach((p) => { if (p.n > 0) { p.alt = p.tone === prev; prev = p.tone; } });
      const lead = eligible
        ? `<p class="wb-hl-obj-n"><b>${esc(Number(c.good).toLocaleString('en-US'))}</b><span>of ${esc(eligible.toLocaleString('en-US'))} eligible</span></p>`
        : `<p class="wb-hl-obj-n">${IO.absence('none', { compact: true, title: 'No observations', text: 'An empty cohort is not a perfect score' })}</p>`;
      const aria = parts.filter((p) => p.n > 0).map((p) => `${p.label} ${p.n}`).join(', ');
      const legend = `<ul class="wb-hl-legend">${parts.map((p) => `<li class="wb-hl-lg wb-hl-t-${p.tone}${p.alt ? ' wb-hl-alt' : ''}${p.n ? '' : ' wb-hl-lg-zero'}"><i aria-hidden="true"></i>${esc(p.label)} <b>${esc(p.n)}</b></li>`).join('')}${pend ? `<li class="wb-hl-lg wb-hl-lg-out"><i aria-hidden="true"></i>${esc(part('pending', pend).label)} <b>${esc(pend)}</b><small>outside the count until its deadline passes</small></li>` : ''}</ul>`;
      const share = eligible ? `<p class="wb-hl-obj-pct">${esc(pct(c.good / eligible))}<span> of the eligible · target ${esc(pct(o.target))}</span></p>` : '';
      return `<article class="wb-hl-obj"><h3>${esc(o.question)}</h3>${lead}<p class="wb-hl-obj-m">${ic('stopwatch', 'wb-i-xs')}<span>${esc(o.measure)}</span></p>${segbar(parts, aria)}${legend}${share}</article>`;
    };
    const rules = `<div class="wb-hl-rules">
        <p>${ic('target', 'wb-i-xs')}Counts lead; a percentage follows its counts.</p>
        <p>${ic('clock', 'wb-i-xs')}Late is counted as late, never as on time.</p>
        <p>${ic('gap', 'wb-i-xs')}An empty window is no observations, not a perfect score.</p>
        <p>${ic('eye', 'wb-i-xs')}Missing telemetry is not success.</p>
      </div>`;

    // Every bad outcome as a row: another person's request is a row without a link (RI11).
    const bad = Array.isArray(ev.badOutcomes) ? ev.badOutcomes : [];
    const incHref = IO.has('closed') ? 'closed' : 'incident';
    const badRows = bad.map((b) => {
      const own = b.owner === VIEWER.principal;
      const run = IO.ref({ kind: 'run', label: own ? 'Your run' : 'Another person’s run', value: b.run, owner: b.owner, href: own && IO.has('runs') ? 'runs' : '' });
      const oc = b.outcome ? `<code>${esc(b.outcome)}</code>` : '<span class="wb-muted">No outcome</span>';
      const late = Number.isFinite(b.lateBySeconds) ? `<small>${esc(IO.dur(b.lateBySeconds))} after its deadline</small>` : '';
      const inc = b.incidentId ? linkTo(incHref, `${ic('siren', 'wb-i-xs')}Incident <code>${esc(IO.short(b.incidentId, 8))}</code>`, 'wb-hl-inc') : '<span class="wb-muted">None</span>';
      return `<tr><td data-label="Request">${run}</td><td data-label="Counted as">${IO.code(b.countedAs, EV, 'counted')}</td><td data-label="Outcome"><span class="wb-hl-oc">${oc}${late}</span></td><td data-label="When">${IO.when(b.at, { date: true })}</td><td data-label="Incident">${inc}</td></tr>`;
    }).join('');
    const badHtml = bad.length
      ? `<div class="wb-tbl-wrap wb-hl-rtbl"><table class="wb-tbl"><thead><tr><th scope="col">Request</th><th scope="col">Counted as</th><th scope="col">Outcome</th><th scope="col">When</th><th scope="col">Incident</th></tr></thead><tbody>${badRows}</tbody></table></div>
         <p class="wbm-hint wbm-hint-row">${ic('lock', 'wb-i-xs')}<span>A request that is another person’s is a row, never a link. Your own runs open on the Runs page.</span></p>`
      : IO.absence('none', { title: 'No bad outcome in the window', text: 'Every eligible request in the window was good. An empty window would be no observations, not this.' });

    // The reconciliation with Cloud Monitoring, as counts (neutral: matching is evidence, not a reward).
    const rec = ev.reconciliation || {};
    const recon = `<div class="wb-hl-recon${rec.matches ? '' : ' wb-hl-recon-off'}">${ic('reconcile', 'wb-i-lg')}<div><b>${rec.matches ? 'The export matches the evaluation' : 'The export does not match the evaluation'}</b><p>A checkpointed export of good and total counts, through ${IO.when(rec.through, { date: true })}. Run ids and digests stay in the evidence, never in metric labels.</p></div>
        <dl class="wb-hl-recon-n"><div><dt>Good</dt><dd>${esc(rec.good)}</dd></div><div><dt>Total</dt><dd>${esc(rec.total)}</dd></div><div><dt>Restarts</dt><dd>${esc(rec.restarts)}</dd></div><div><dt>Empty exports</dt><dd>${esc(rec.emptyExports)}</dd></div></dl></div>`;

    // Burn signals: second, small, as signals (RD10).
    const burns = Array.isArray(ev.burnSignals) ? ev.burnSignals : [];
    const burnHtml = burns.length
      ? `<ul class="wb-hl-burn">${burns.map((b) => `<li>${ic('signal', 'wb-i-xs')}<span class="wb-hl-burn-p">${esc(b.policy)}</span><code title="As Cloud Monitoring reports it">${esc(b.state)}</code>${b.at ? `<span class="wb-muted">since ${IO.when(b.at, { seconds: true })}</span>` : ''}</li>`).join('')}</ul>`
      : IO.absence('none', { compact: true, title: 'No SLO burn-rate alert open' });

    const records = `<div class="wb-stack">${IO.recordCard({ doc: cond, title: 'The service’s condition', compact: true })}${IO.recordCard({ doc: ev, title: 'The evaluation', kept: { by: approver, at: ev.evaluatedAt, digest: ev.digest } })}</div>`;
    const body = `${ctx}
      ${section('The service’s condition', condStrip, { aside: 'Read with the page' })}
      ${section('Objectives, counts first', `<div class="wb-hl-objs">${(ev.objectives || []).map(objective).join('')}</div>${rules}`, { aside: 'Each percentage follows its counts' })}
      ${section('Every bad outcome, read individually', badHtml, { aside: `${bad.length} in the window` })}
      ${section('From records to Cloud Monitoring', recon)}
      ${section('SLO burn-rate alerts', burnHtml, { aside: 'Second, and small: at pilot volume a burn rate is unstable, so the counts lead' })}
      ${section('The records behind this page', records)}
      ${stateSwitch('service-levels', flags, [['', 'Evaluated'], ['today', 'Today: not declared']], '')}`;
    return tabPage('service-levels', body, { service, signals: signalsOf(R).length, pill: 'closed' });
  }

  /** "Evaluate now": the propose post puts one turn in the viewer's own conversation, waiting on its card (RD6). */
  function evaluateNow() {
    const { R, VIEWER } = D();
    const ev = R.evaluation;
    const service = svcName(ev.service);
    const days = Math.round((Date.parse(ev.window.to) - Date.parse(ev.window.from)) / 864e5);
    const card = IO.approvalCard({
      icon: 'gauge', title: 'Evaluate now', sub: 'Proposed from Service levels. Nothing runs until you approve it',
      what: { text: `${service}: evaluate objectives r${ev.objectivesRevision} over the last ${days} days`, capability: ev.evaluatedBy && ev.evaluatedBy.capability, payload: { service: ev.service } },
      on: `${service}, its ${(ev.objectives || []).length} objectives, the ${days} days before the run`,
      authority: 'The workbench’s declared action evaluate, the GCP plan’s M2: approved on this card by a person with the operations role, one run at a time',
      as: VIEWER.name,
      effect: 'One new evaluation, kept with who approved it, when, and its digest. The Service levels tab shows it; nothing else changes',
      repeats: 'Nothing on its own. Evaluating again is a new run, approved again; the evaluation shown now stays as it was read',
      approveHref: 'service-levels', cancelHref: 'service-levels',
    });
    const from = `<p class="wb-hl-from">${ic('route', 'wb-i-xs')}<span>Started from ${linkTo('service-levels', 'Service levels')}: the propose post put this turn in your own conversation. It admitted nothing.</span></p>`;
    return { ...IO.conv({ title: `Evaluate now: ${service}`, body: IO.turn(from + IO.netMsg(ev.evaluatedAt, card), 'ready') }), incidentPill: 'closed' };
  }

  /* ============================================================ 2 · signals */
  // STOPGAP (records.js declares no channel record): the two channels one alert reaches (RD11), shaped like the other
  // records, with a local view. A channel that stops delivering makes the service unobserved (RI5).
  const CHANNEL_VIEW = {
    contractId: 'signal-channel.v1', name: 'Signal channel (local stopgap)', revision: 1, state: 'published', outcomeStatus: { pointer: '/state', map: 'states' },
    blocks: [
      { primitive: 'status', items: [{ label: 'State', value: { pointer: '/state', as: 'code', map: 'states' } }, { label: 'Last notification', value: { pointer: '/lastNotificationAt', as: 'date-time', seconds: true, absence: 'Not reported to the estate' } }] },
      { primitive: 'facts', rows: [{ label: 'Medium', value: { pointer: '/medium', as: 'code', map: 'media' } }, { label: 'Identity', value: { pointer: '/channelId', as: 'id' } }, { label: 'Topic', value: { pointer: '/topic', as: 'id' } }, { label: 'Backlog (unacknowledged)', value: { pointer: '/backlog', as: 'number' } }, { label: 'Oldest unacknowledged message age (s)', value: { pointer: '/oldestUnackedMessageAgeSeconds', as: 'number' } }, { label: 'Reported by', value: { pointer: '/reportedBy', as: 'id' } }] },
    ],
    maps: {
      states: { DELIVERING: { label: 'Delivering', tone: 'neutral' }, ENABLED: { label: 'Enabled', tone: 'neutral' }, NOT_DELIVERING: { label: 'Not delivering', tone: 'caution' }, UNOBSERVED: { label: 'Unobserved', tone: 'caution' } },
      media: { PUBSUB: { label: 'Pub/Sub notification channel · topic · pull subscription' }, EMAIL: { label: 'Email notification channel' } },
      consumers: { ESTATE: { label: 'The estate’s receiver' }, OWNER: { label: 'The responsible owner' } },
    },
  };
  function channels(d, o = {}) {
    const project = String((d.ID && d.ID.alertPolicy) || '').split('/').slice(0, 2).join('/');
    const service = d.R.evaluation.service;
    const silent = !!o.unobservedSince;
    return [
      { contractId: CHANNEL_VIEW.contractId, channelId: `${project}/subscriptions/estate-receiver`, topic: `${project}/topics/sfx-monitoring-alerts`, ...(silent ? {} : { backlog: 0, oldestUnackedMessageAgeSeconds: 0 }), cohort: 'SERVICE', service, consumer: 'ESTATE', medium: 'PUBSUB',
        state: silent ? 'UNOBSERVED' : 'DELIVERING', lastNotificationAt: silent ? null : d.T.s2c, ...(silent ? { unobservedSince: o.unobservedSince } : {}), reportedBy: 'sidefx-estate' },
      { contractId: CHANNEL_VIEW.contractId, channelId: `${project}/notificationChannels/8841206537214490112`, cohort: 'SERVICE', service, consumer: 'OWNER', medium: 'EMAIL',
        state: 'ENABLED', verification: 'VERIFIED', lastNotificationAt: null, reportedBy: 'cloud-monitoring' },
    ];
  }

  const VARIANTS2 = [['', 'As read'], ['none', 'None'], ['unavailable', 'Unavailable'], ['unobserved', 'Unobserved'], ['unpublished', 'Not published']];
  function signals({ flags }) {
    const d = D();
    const { R, T, VIEWER } = d;
    const variant = ['none', 'unavailable', 'unobserved', 'unpublished'].find((f) => flags.has(f)) || '';
    const service = svcName(R.evaluation.service);
    const readAt = T.readPending;
    const all = signalsOf(R).sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt));
    let list = variant === 'none' ? [] : variant === 'unavailable' ? all.filter((s) => Date.parse(s.observedAt) <= Date.parse(T.readActive)) : all;
    const cond = variant === 'unobserved' ? R.conditionUnobserved : R.condition;
    const chans = channels(d, variant === 'unobserved' ? { unobservedSince: cond.since } : {});

    const row = (s) => `<li><a class="wb-rowcard wb-hl-sigrow" href="${esc(hashOf('signal', flags, sigFlag(s)))}">
        <span class="wb-rowcard-ico">${ic('signal', 'wb-i-sm')}</span>
        <span class="wb-rowcard-t">${IO.kindMark(s.kind)}<span class="wb-hl-src">from <code>${esc(s.source)}</code></span></span>
        <span class="wb-rowcard-m"><span>First observed ${IO.when(s.observedAt, { seconds: true })}</span><span class="wb-hl-rep">${ic('loop', 'wb-i-xs')}${esc(repeats(s))}</span><span class="wb-hl-sid" title="${esc(s.sourceIdentity)}">Source’s identity <code>${esc(IO.short(s.sourceIdentity, 26))}</code></span></span>
        <span class="wb-rowcard-end">${IO.code(s.takenAs, s.contractId, 'takenAs')}${s.incidentId ? `<span class="wb-hl-incid" title="The incident it is part of">${ic('siren', 'wb-i-xs')}<code>${esc(IO.short(s.incidentId, 8))}</code></span>` : ''}${ic('chev-right', 'wb-i-sm wb-hl-chev')}</span>
      </a></li>`;
    const condLine = (c) => `<div class="wb-hl-cond wb-hl-cond-sm">
        <div class="wb-hl-cond-a"><span class="wb-hl-k">${ic('gauge', 'wb-i-xs')}Condition</span><p class="wb-hl-cond-v">${IO.code(c.state, c.contractId, 'conditions')}${c.since ? `<span>since ${IO.when(c.since, { date: true })}</span>` : ''}</p>
          ${c.observedAt ? `<p class="wb-hl-cond-by">Classified ${IO.when(c.observedAt, { seconds: true })} by <code>${esc(c.classifiedBy && c.classifiedBy.capability)}</code></p>` : ''}</div>
        <div class="wb-hl-cond-b"><span class="wb-hl-k">${ic('signal', 'wb-i-xs')}Rests on</span><p class="wb-hl-cond-sigs">${(c.signals || []).length ? c.signals.map((s) => IO.kindMark(s.kind)).join('') : ''}<span class="wb-muted">${esc(counted((c.signals || []).length, 'signal'))}</span></p></div>
      </div>`;
    const chanHtml = `<div class="wb-grid-2 wb-hl-chans">${chans.map((c) => IO.recordCard({ doc: c, view: CHANNEL_VIEW, title: labelOf(c.consumer, CHANNEL_VIEW, 'consumers'), compact: true })).join('')}</div>
      <p class="wbm-hint wbm-hint-row">${ic('signal-off', 'wb-i-xs')}<span>A channel that stops delivering makes the service unobserved, with since when. Silence is never read as health.</span></p>`;
    const listHtml = list.length ? `<ul class="wb-rowlist wb-hl-sigs">${list.map(row).join('')}</ul>` : IO.absence('none', { title: 'No signals in the window', text: 'Observed, and nothing was signalled: both channels delivered, and no source reported anything about this service.' });
    const read = IO.asRead({ what: 'Read', by: VIEWER.name, at: readAt });

    let body;
    if (variant === 'unpublished') {
      body = `${variantNote('Before U20: the estate observes the service, and no read gives its condition or signals to the workbench yet.')}
        ${IO.absence('not-published', { title: 'The service’s condition and signals are not published', text: 'The estate keeps them, and no read gives them to this consumer yet (U20). Nothing is sampled, estimated or composed in their place.' })}`;
    } else if (variant === 'unavailable') {
      body = `${variantNote('A read that failed.')}
        ${IO.absence('unavailable', { title: 'The service’s signals could not be read just now', by: VIEWER.name, at: T.readActive })}
        <div class="wb-hl-lastread" aria-label="As last read"><p class="wb-hl-lastread-h">${IO.stateMark('unavailable', 'As last read')}<span>${IO.when(T.readActive, { date: true, seconds: true })}: not current</span></p>
          ${section('The service’s condition', condLine(cond))}${section('Signals', listHtml, { aside: `${list.length} as last read` })}</div>`;
    } else if (variant === 'unobserved') {
      body = `${variantNote('The estate’s receiver went silent: the same page when the channel stops delivering.')}${read}
        ${section('The service’s condition', `<div class="wb-stack">${condLine(cond)}${IO.recordCard({ doc: cond, title: 'The condition', compact: true })}</div>`)}
        ${section('How signals reach the estate', chanHtml)}
        ${section('Signals', IO.absence('unobserved', { since: cond.since, title: 'No current observation of the service', text: 'Nothing has reached the estate’s receiver since then. The list is not empty: it is unobserved, and silence is not evidence of health.' }))}`;
    } else {
      body = `${variant === 'none' ? variantNote('A window in which nothing was signalled.') : ''}${read}
        ${variant === 'none' ? '' : section('The service’s condition', condLine(cond), { aside: 'As classified from the signals below' })}
        ${section('How signals reach the estate', chanHtml, { aside: 'Two channels for one alert, as each reports itself' })}
        ${section('Signals', listHtml, { aside: list.length ? `${list.length}, newest first · repeats counted, never multiplied` : '' })}
        ${variant === 'none' ? '' : section('The records behind this page', IO.recordCard({ doc: cond, title: 'The condition', compact: true }))}`;
    }
    body += stateSwitch('signals', flags, VARIANTS2, variant);
    return tabPage('signals', body, { service, signals: list.length, top: crumbsTo('Signals', 'signal'), pill: { doc: R.incidentPending || R.incident, at: readAt } });
  }

  /* ============================================================= 3 · signal */
  function signal({ flags }) {
    const { R, T, VIEWER } = D();
    const all = signalsOf(R);
    const s = all.find((x) => [...flags].some((f) => f.length >= 6 && String(x.signalId).startsWith(f))) || R.signalPhysical;
    const SIG = s.contractId;
    const v = IO.view(SIG);
    const kindL = labelOf(s.kind, SIG, 'kinds');
    const id = String(s.signalId || '');
    const corr = s.correlation || {};
    const withIds = Array.isArray(corr.with) ? corr.with : [];
    const kOrder = Object.keys((v && v.maps && v.maps.kinds) || {});
    const pair = [s, ...withIds.map((x) => all.find((y) => y.signalId === x)).filter(Boolean)].sort((a, b) => kOrder.indexOf(a.kind) - kOrder.indexOf(b.kind));
    const also = all.filter((x) => !pair.includes(x) && x.correlation && Array.isArray(x.correlation.with) && x.correlation.with.includes(s.signalId));
    const open = (x) => `<a class="wb-hl-open" href="${esc(hashOf('signal', flags, sigFlag(x)))}">Open it${ic('arrow-right', 'wb-i-xs')}</a>`;

    const head = `<header class="wb-hl-sighead">
        <p class="wb-kicker">${ic('signal', 'wb-i-xs')}Signal <code class="wb-kick-id" title="${esc(id)}">${esc(IO.short(id, 8))}</code>${id ? IO.copyBtn(id, 'Signal ID') : ''}</p>
        <h1 class="wb-hl-sigtitle">${esc(kindL)} <span>from</span> <code>${esc(s.source)}</code></h1>
        <div class="wb-hl-sigfacts">${IO.kindMark(s.kind)}${IO.code(s.takenAs, SIG, 'takenAs')}<span class="wb-rc">${ic('clock', 'wb-i-xs')}First observed ${IO.when(s.observedAt, { date: true, seconds: true })}</span>${IO.dig('Payload', s.payloadDigest)}${IO.rc('plug', 'Source’s identity', IO.short(s.sourceIdentity, 30), { title: s.sourceIdentity, copy: s.sourceIdentity })}</div>
        ${IO.asRead({ what: 'Read', by: VIEWER.name, at: T.readPending })}
      </header>`;
    const n = Number(s.notifications) || 1;
    const reps = `<div class="wb-hl-reps"><b>${esc(n.toLocaleString('en-US'))}</b><div><p><strong>${n > 1 ? 'notifications, one signal' : 'notification'}</strong></p><p>${n > 1 ? `First ${IO.when(s.observedAt, { seconds: true })}, last ${IO.when(s.lastNotifiedAt, { seconds: true })}. Repeats are counted, never multiplied: nothing new was created from them. Each time is in what the source gave, below.` : `At ${IO.when(s.observedAt, { seconds: true })}.`}</p></div></div>`;

    const pairTitle = pair.length > 1 ? `${pair.map((x, i) => (i ? lowerFirst(labelOf(x.kind, SIG, 'kinds')) : labelOf(x.kind, SIG, 'kinds'))).join(' and ')}, side by side` : 'As the source gave it';
    const why = pair.length > 1 && corr.basis ? `<div class="wb-hl-why">${ic('relations', 'wb-i-sm')}<div><b>Why they were correlated</b><p>${esc(corr.basis)}</p>${corr.proves === false ? '<p class="wb-hl-why-no">Neither proves the other.</p>' : ''}</div></div>` : '';
    const pairHtml = `${why}<div class="${pair.length > 1 ? 'wb-grid-2 ' : ''}wb-hl-pair">${pair.map((x) => `<div class="wb-hl-paircol"><p class="wb-hl-this">${x === s ? `${ic('pin', 'wb-i-xs')}This signal` : `${IO.kindMark(x.kind)}${open(x)}`}</p>${IO.recordCard({ doc: x, title: labelOf(x.kind, SIG, 'kinds') })}</div>`).join('')}</div>`;

    const condRec = s.conditionId && R.condition && R.condition.conditionId === s.conditionId ? R.condition : null;
    const condHtml = condRec
      ? `<div class="wb-hl-condrow"><p class="wb-hl-cond-v">${IO.code(condRec.state, condRec.contractId, 'conditions')}<span>since ${IO.when(condRec.since, { date: true })}, from ${esc(counted((condRec.signals || []).length, 'signal'))}</span></p>${s.incidentId ? linkTo('incident', `${ic('siren', 'wb-i-sm')}Its incident <code>${esc(IO.short(s.incidentId, 8))}</code>${ic('arrow-right', 'wb-i-xs')}`, 'wb-btn wb-btn-ghost wb-btn-sm') : ''}</div>${IO.recordCard({ doc: condRec, title: 'The condition', compact: true })}`
      : IO.absence('none', { title: 'No condition rests on it', text: `Taken as: ${lowerFirst(labelOf(s.takenAs, SIG, 'takenAs'))}.` });
    const alsoHtml = also.map((x) => `<div class="wb-hl-also"><p class="wb-hl-also-h">${IO.kindMark(x.kind)}<span>from <code>${esc(x.source)}</code></span>${IO.code(x.takenAs, SIG, 'takenAs')}${open(x)}</p>
        <p class="wb-hl-also-x">Observed, not established: it is correlated with this signal and is not part of its condition.${x.correlation && x.correlation.basis ? ` ${esc(x.correlation.basis)}.` : ''}</p>
        ${IO.recordCard({ doc: x, title: labelOf(x.kind, SIG, 'kinds'), compact: true })}</div>`).join('');

    const body = `<div class="wb-page wb-hl-sigpage">${head}
      ${section('Repeats, counted', reps)}
      ${section(pairTitle, pairHtml, { aside: pair.length > 1 ? 'Each as its source gave it' : '' })}
      ${section('The condition it was classified into', condHtml)}
      ${also.length ? section('Also observed', alsoHtml, { aside: 'May affect, until the estate’s own evidence says it does' }) : ''}
      <p class="wbm-hint wbm-hint-row">${ic('lock', 'wb-i-xs')}<span>Nothing here links outside the workbench: the source keeps its own evidence, and this page shows what the estate kept of it.</span></p>
    </div>`;
    return { where: 'network', top: IO.crumbs([['service-levels', 'network', 'OV3 network'], ['service-levels', 'target', 'Service levels'], ['signals', 'signal', 'Signals'], [null, 'signal', `${kindL} ${IO.short(id, 8)}`]]), body, incidentPill: { doc: R.incidentPending || R.incident, at: T.readPending } };
  }

  /* =========================================================== 20 · measures */
  let CHART = 0;
  const niceMax = (m) => { if (!(m > 0)) return 1; if (m <= 5) return Math.ceil(m); const p = 10 ** Math.floor(Math.log10(m)); for (const k of [1, 2, 2.5, 5, 10]) if (m <= k * p) return k * p; return 10 * p; };
  const barPath = (x, base, w, h) => { const r = Math.min(4, h, w / 2); const t = base - h; return `M${x.toFixed(2)},${base}V${(t + r).toFixed(2)}Q${x.toFixed(2)},${t.toFixed(2)} ${(x + r).toFixed(2)},${t.toFixed(2)}H${(x + w - r).toFixed(2)}Q${(x + w).toFixed(2)},${t.toFixed(2)} ${(x + w).toFixed(2)},${(t + r).toFixed(2)}V${base}Z`; };
  /** One small multiple: a column per week, one series, one y-scale. Thin columns (<=24), 4px rounded data ends, a
   * hairline grid, the latest and the largest value labelled, every column a hover and focus target with its value. */
  function columns(values, labels, o) {
    const id = `wb-hl-hatch-${++CHART}`;
    const W = 300; const H = 158; const L = 30; const Rg = 10; const Tp = 28; const B = 26;
    const pw = W - L - Rg; const ph = H - Tp - B; const base = Tp + ph; const n = values.length;
    const vals = values.map((x) => (Number.isFinite(Number(x)) ? Number(x) : 0));
    const max = Math.max(0, ...vals); const top = niceMax(max);
    const band = pw / Math.max(n, 1); const bw = Math.min(24, band * 0.5);
    const yOf = (x) => base - (x / top) * ph;
    const last = n - 1; const iMax = vals.indexOf(max);
    const furniture = `<line class="wb-hl-grid" x1="${L}" x2="${W - Rg}" y1="${yOf(top)}" y2="${yOf(top)}"/><line class="wb-hl-axis" x1="${L}" x2="${W - Rg}" y1="${base}" y2="${base}"/>
      <text class="wb-hl-tick" x="${L - 7}" y="${yOf(top) + 4}" text-anchor="end">${esc(top.toLocaleString('en-US'))}</text><text class="wb-hl-tick" x="${L - 7}" y="${base + 4}" text-anchor="end">0</text>
      ${labels.map((lb, i) => `<text class="wb-hl-xl" x="${(L + band * i + band / 2).toFixed(2)}" y="${H - 8}" text-anchor="middle">${esc(lb)}</text>`).join('')}
      ${vals.map((x, i) => ((i === last || (i === iMax && x > 0)) ? `<text class="wb-hl-val" x="${(L + band * i + band / 2).toFixed(2)}" y="${(yOf(x) - 7).toFixed(2)}" text-anchor="middle">${esc(x.toLocaleString('en-US'))}</text>` : '')).join('')}`;
    const cols = vals.map((x, i) => {
      const cx = L + band * i + band / 2; const bx = cx - bw / 2; const h = (x / top) * ph;
      const d = barPath(bx, base, bw, h);
      const mark = x > 0 ? `<path class="wb-hl-bar" d="${d}"/>${o.hatch ? `<path class="wb-hl-hatch" fill="url(#${id})" d="${d}"/>` : ''}` : `<rect class="wb-hl-zero" x="${bx.toFixed(2)}" y="${base - 2}" width="${bw.toFixed(2)}" height="2" rx="1"/>`;
      const v = `${x.toLocaleString('en-US')} ${x === 1 ? o.one : o.many}`;
      const tw = Math.round((v.length + labels[i].length) * 6.3 + 26);
      const tx = Math.min(Math.max(cx - tw / 2, 1), W - tw - 1);
      return `<g class="wb-hl-col" tabindex="0" role="img" aria-label="${esc(`Week of ${labels[i]}: ${v}`)}"><rect class="wb-hl-hit" x="${(L + band * i + 2).toFixed(2)}" y="${Tp - 6}" width="${(band - 4).toFixed(2)}" height="${ph + 8}" rx="6"/>${mark}
        <g class="wb-hl-tip" aria-hidden="true"><rect x="${tx.toFixed(2)}" y="1" width="${tw}" height="22" rx="6"/><text x="${(tx + 9).toFixed(2)}" y="16"><tspan class="wb-hl-tip-v">${esc(v)}</tspan><tspan dx="7">${esc(labels[i])}</tspan></text></g></g>`;
    }).join('');
    const defs = o.hatch ? `<defs><pattern id="${id}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line class="wb-hl-hatch-l" x1="0" y1="0" x2="0" y2="5"/></pattern></defs>` : '';
    return `<svg class="wb-hl-cols" viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(o.aria)}">${defs}${furniture}${cols}</svg>`;
  }

  const SIX = [
    ['attainment', 'Objective attainment (SLO compliance)', 'target', { service: 'service-levels', rehearsal: 'rehearsals' }],
    ['recognition', 'Detection to recognition', 'signal', { service: 'closed', rehearsal: 'rehearsals' }],
    ['response', 'Response', 'act', { service: 'closed', rehearsal: 'rehearsals' }],
    ['restoration', 'Restoration', 'restoration', { service: 'closed', rehearsal: 'rehearsals' }],
    ['repeated', 'Repeated incidents (recurrence)', 'loop', { service: 'learning', rehearsal: 'learning' }],
    ['rehearsals', 'Rehearsals (recovery exercise results)', 'rehearsal', { service: 'rehearsals', rehearsal: 'rehearsals' }],
  ];
  const SOURCE_WORDS = { 'service-levels': 'The evaluation', closed: 'The kept incident', rehearsals: 'The rehearsals', learning: 'The learning' };
  const SERIES_WORDS = { incidents: ['Incidents', 'incident', 'incidents'], eligible: ['Eligible requests', 'eligible request', 'eligible requests'], rehearsals: ['Rehearsals', 'rehearsal', 'rehearsals'] };

  function measures() {
    const { MEASURES: M, VIEWER, R } = D();
    const tile = (ck, [key, title, icon, src], m) => {
      const unit = ck === 'rehearsal' ? ['rehearsal', 'rehearsals'] : ['incident', 'incidents'];
      let value; let small = '';
      if (!m) value = IO.absence('not-published', { compact: true, title: 'Not reported' });
      else if ('good' in m && 'eligible' in m) {
        value = `<b>${esc(m.good)}</b><span>of ${esc(m.eligible)}</span>`;
        small = m.eligible ? `${pct(m.good / m.eligible)} of the eligible` : 'No observations: an empty cohort';
      } else if (Array.isArray(m.values)) {
        value = m.values.length ? m.values.map((x) => `<b>${esc(IO.dur(x))}</b>`).join('<i aria-hidden="true">·</i>') : IO.absence('none', { compact: true, title: `No ${unit[0]} in the window` });
        small = m.count ? `${counted(m.count, unit[0], unit[1])}${m.count > 1 ? ', each shown: no average' : ''}` : '';
      } else value = `<b>${esc(m.count)}</b>`;
      const to = src[ck];
      return `<article class="wb-hl-m"><h3>${ic(icon, 'wb-i-xs')}${esc(title)}</h3><p class="wb-hl-m-v">${value}</p>${small ? `<p class="wb-hl-m-n">${esc(small)}</p>` : ''}${m && m.note ? `<p class="wb-hl-m-note">${esc(m.note)}</p>` : ''}${to ? `<p class="wb-hl-m-src">${linkTo(to, `${esc(SOURCE_WORDS[to] || to)}${ic('arrow-right', 'wb-i-xs')}`)}</p>` : ''}</article>`;
    };
    const cohort = (ck, title, data) => {
      const code = data && Object.values(data).find((x) => x && x.cohort);
      return `<section class="wb-hl-cohort wb-hl-cohort-${ck}" aria-label="${esc(title)}">
        <div class="wb-section-h wbm-wrap"><h2>${esc(title)}</h2>${code ? `<span class="wb-muted">Cohort <code>${esc(code.cohort)}</code></span>` : ''}</div>
        ${ck === 'rehearsal' ? IO.rehearsalBand('Counted in their own cohort: confined disturbances, never summed with the service’s incidents.') : ''}<div class="wb-hl-six">${SIX.map((x) => tile(ck, x, data && data[x[0]])).join('')}</div></section>`;
    };
    const weeks = Array.isArray(M.weeks) ? M.weeks : [];
    const labels = weeks.map((w) => String(w.week));
    const series = [];
    for (const ck of ['service', 'rehearsal']) for (const k of Object.keys((weeks[0] || {})[ck] || {})) series.push({ ck, k, values: weeks.map((w) => (w[ck] || {})[k]) });
    const mults = series.length ? `<div class="wb-hl-mults">${series.map((s) => {
      const [title, one, many] = SERIES_WORDS[s.k] || [IO.humanize(s.k), s.k, s.k];
      const rh = s.ck === 'rehearsal';
      return `<figure class="wb-hl-mult${rh ? ' wb-hl-mult-rh' : ''}"><figcaption><b>${esc(title)} per week</b>${rh ? IO.stateMark('rehearsal') : '<span class="wb-hl-coh">The service</span>'}</figcaption>${columns(s.values, labels, { one, many, hatch: rh, aria: `${title} per week, ${rh ? 'rehearsal cohort' : 'the service'}: ${s.values.map((x, i) => `${labels[i]} ${x}`).join(', ')}` })}</figure>`;
    }).join('')}</div>
      <details class="wbm-more wb-hl-tview"><summary>The weekly counts as a table</summary><div class="wb-tbl-wrap"><table class="wb-tbl"><thead><tr><th scope="col">Week of</th>${series.map((s) => `<th scope="col" class="wb-n">${esc((SERIES_WORDS[s.k] || [IO.humanize(s.k)])[0])}${s.ck === 'rehearsal' ? ' · rehearsal' : ''}</th>`).join('')}</tr></thead><tbody>${weeks.map((w, i) => `<tr><td>${esc(labels[i])}</td>${series.map((s) => `<td class="wb-n">${esc(s.values[i] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`
      : IO.absence('none', { title: 'No week in the window' });

    const win = M.window || {};
    const body = `<div class="wb-hl-mhead"><p class="wbm-tab-lede">Six measures side by side, each with its count. The service’s own incidents and the rehearsals are counted apart: never summed, never one score, and one incident is one incident, not a trend.</p>
        <p class="wb-hl-mwin"><span class="wb-rc">${ic('calendar', 'wb-i-xs')}${IO.when(win.from, { date: true })} to ${IO.when(win.to, { date: true })}</span>${IO.asRead({ what: 'Read', by: VIEWER.name, at: win.to })}</p></div>
      ${cohort('service', 'The service', M.service)}
      ${cohort('rehearsal', 'Rehearsals', M.rehearsal)}
      ${section('Each week, counted', mults, { aside: 'Small multiples, each on its own scale: counts, not rates' })}
      <details class="wbm-more wb-hl-mdata"><summary>The measures, exactly as the page has them</summary>${IO.dataView(M, { caption: 'The measures as the workbench computes them for this page (workbench/view v4 measures), pretty-printed' })}</details>`;
    return tabPage('measures', body, { service: svcName(R.evaluation.service), signals: signalsOf(R).length, top: crumbsTo('Measures', 'measure'), pill: 'closed' });
  }

  /* ============================================================ 21 · program */
  const STATE_WORD = { 'not-started': 'Not started', 'in-progress': 'In progress', done: 'Done' };
  const STATE_TONE = { 'not-started': 'muted', 'in-progress': 'indigo', done: '' };
  const isItemId = (w) => /^[A-Z]{1,3}\d+(\.\d+)?$/.test(String(w));
  function program({ flags }) {
    const { PROGRAM: P, CONVS, RUNS } = D();
    const proj = P.project || {};
    const plan = P.plan || {};
    const steps = Array.isArray(P.steps) ? P.steps : [];
    const up = P.upstream || null;
    const upStep = up ? steps.find((st) => (st.units || []).some((u) => (u.waits || []).some((w) => String(w).startsWith(up.program)))) : null;
    const aggregate = (units) => (units.length && units.every((u) => u.state === 'done') ? 'done' : units.some((u) => u.state && u.state !== 'not-started') ? 'in-progress' : 'not-started');
    const waits = (list) => (list && list.length ? `<p class="wb-hl-waits">${ic('hourglass', 'wb-i-xs')}<span>Waits on</span>${list.map((w) => (isItemId(w) ? `<code>${esc(w)}</code>` : `<span class="wb-hl-wait">${esc(w)}</span>`)).join('')}</p>` : '');
    const kinds = (k) => String(k || '').split(/[\s,]+/).filter(Boolean).map((x) => IO.tag(esc(x), 'muted')).join('');
    const unit = (u, i) => `<li class="wbm-unit wbm-u-${esc(u.state || 'not-started')}">
        <span class="wbm-unit-n"><span class="visually-hidden">Unit ${esc(u.id)}</span><span aria-hidden="true">${i + 1}</span></span>
        <div class="wbm-unit-main"><b>${esc(u.title)}</b><p class="wb-hl-unit-id"><code>${esc(u.id)}</code>${kinds(u.kind)}</p>${waits(u.waits)}
          <p class="wbm-unit-foot"><span class="wbm-unit-state">${esc(STATE_WORD[u.state] || u.state)}</span></p></div></li>`;
    const upRun = up ? [RUNS.ov3, RUNS.plan, RUNS.incomplete, RUNS.act].find((r) => r && r.runId === up.lastRun) : null;
    const upContract = upRun && upRun.outcome && upRun.outcome.contractId;
    const upMap = upContract && IO.view(upContract) && IO.view(upContract).outcomeStatus ? IO.view(upContract).outcomeStatus.map : 'fulfillment';
    const upHtml = up ? `<details class="wbm-more wbm-fe wb-hl-up" open><summary>Depends on ${esc(up.program)} <small>its unit ${esc(up.unit)} · the latest attempt</small></summary>
        <div class="wb-hl-up-b"><p class="wb-hl-up-u"><code>${esc(up.unit)}</code><b>${esc(up.title)}</b></p>
          <p class="wb-hl-up-oc">${IO.code(up.outcome, upContract, upMap)}${IO.code(up.pursuit, upContract, 'pursuit')}</p>
          <p class="wb-hl-up-run">${up.real ? IO.realMark('Real · retained') : IO.sampleMark()}<span>Run <code title="${esc(up.lastRun)}">${esc(IO.short(up.lastRun, 8))}</code>${IO.copyBtn(up.lastRun, 'Run ID')}</span><span>${IO.when(up.lastRunAt, { date: true })}</span></p>
          ${linkTo('run', `Inspect the run${ic('arrow-right', 'wb-i-xs')}`, 'wbm-unit-go wb-hl-up-go')}</div></details>` : '';
    const demo = (st, i) => {
      const units = st.units || [];
      const state = aggregate(units);
      return `<article class="wbm-demo" aria-labelledby="wb-hl-demo-${i + 1}"><div class="wbm-demo-head"><p class="wbm-demo-n"><b>Demonstration ${i + 1}</b>${IO.tag(STATE_WORD[state], STATE_TONE[state])}</p><h3 id="wb-hl-demo-${i + 1}">${esc(st.title)}</h3></div>
        ${st === upStep ? upHtml : ''}<ol class="wbm-units">${units.map(unit).join('')}</ol></article>`;
    };
    const item = (x) => `<li class="wbm-input wb-hl-item wb-hl-item-${esc(x.state)}">${ic(x.state === 'not-started' ? 'clock' : 'pencil', 'wb-i-sm')}<div><b><code>${esc(x.id)}</code> ${esc(x.title)}</b>${(x.waits || []).length ? `<small>Waits on ${x.waits.map((w) => (isItemId(w) ? `<code>${esc(w)}</code>` : esc(w))).join(', ')}</small>` : '<small>Waits on nothing</small>'}</div>${IO.tag(STATE_WORD[x.state] || esc(x.state), STATE_TONE[x.state] ?? 'muted')}</li>`;
    const convs = (CONVS || []).filter((c) => (c.viewer || 'owner') === 'owner' && c.pdot && c.pdot === proj.color);
    const convHtml = convs.length
      ? `<div class="wb-conv-list">${convs.map((c) => `<div class="wb-conv-item"><a class="wb-conv-item-link" href="${esc(c.href || '#')}"><b>${esc(c.title)}</b><small><span class="wb-conv-pdot wb-pc-${esc(proj.color)}" aria-hidden="true"></span>${esc(proj.name)}</small></a><span></span><span></span></div>`).join('')}</div>`
      : `<div class="wb-empty">${ic('chat', 'wb-i-lg')}<b>No conversations yet</b><span>A conversation started from this program’s board appears here.</span></div>`;
    const body = `<div class="wb-page wb-hl-prog">
      <div class="wb-page-head"><div class="wb-proj-hero wb-pc-${esc(proj.color)}"><span class="wb-pc-ico">${ic('folder')}</span><div><h1>${esc(proj.name)}</h1><p class="wb-sub">${esc(plan.title)} · ${esc(plan.commit)} · ${esc(plan.status)}</p></div></div>
        <div class="wb-row"><a class="wb-btn wb-btn-ghost" href="#program" title="${esc(`${plan.href} at ${plan.commit}`)}">${ic('file', 'wb-i-sm')}The plan</a><a class="wb-btn wb-btn-ghost" href="#program">${ic('sliders', 'wb-i-sm')}Manage<span class="wb-badge-soon">Soon</span></a></div></div>
      <nav class="wbm-tabs" aria-label="Program" data-gx-tabs><a class="wbm-tab" href="#program" aria-current="page">${ic('sparkle', 'wb-i-sm')}<span>Demonstrations</span></a><a class="wbm-tab" href="${esc(hashOf('program', flags, 'conversations'))}">${ic('chat', 'wb-i-sm')}<span>Conversations</span><small>${convs.length}</small></a></nav>
      <section class="wbm-mvp wb-hl-mvp" aria-labelledby="wb-hl-done-h"><div class="wbm-mvp-done"><h2 id="wb-hl-done-h">Done when</h2><p>${esc(P.doneWhen)}</p></div></section>
      <div class="wb-section-h wbm-wrap"><h2>Demonstrations</h2><span class="wb-muted">Each state is the plan’s, at its commit</span></div>
      <p class="wbm-hint wb-hl-kinds">${IO.tag('E', 'muted')} an estate unit of this program ${IO.tag('G', 'muted')} a revision of the environment ${IO.tag('W', 'muted')} the website’s work</p>
      <div class="wbm-demos wb-hl-demos">${steps.map(demo).join('')}</div>
      <div class="wb-hl-two">
        <section aria-label="The design"><div class="wb-section-h wbm-wrap"><h2>The design</h2><span class="wb-muted">This prototype is DS1</span></div><ul class="wbm-inputs wb-hl-items">${(P.design || []).map(item).join('')}</ul></section>
        <section aria-label="First evidence"><div class="wb-section-h wbm-wrap"><h2>First evidence</h2><span class="wb-muted">Reads and records, before building</span></div><ul class="wbm-inputs wb-hl-items">${(P.firstEvidence || []).map(item).join('')}</ul></section>
      </div>
      <div class="wb-section-h wbm-wrap" id="wb-hl-convs"><h2>Conversations</h2><span class="wb-muted">${convs.length}</span></div>${convHtml}
    </div>`;
    const top = `<a class="wb-crumb" href="#program">${ic('folders', 'wb-i-sm')}<span>Projects</span></a><span class="wb-crumb-sep" aria-hidden="true">/</span>${IO.pageTitle('folder', proj.name || '', `wb-pc-${proj.color}`)}`;
    return { where: 'project', currentProject: proj.id, top, body, incidentPill: 'closed', ...(flags.has('conversations') ? { scrollTo: '#wb-hl-convs' } : {}) };
  }

  /* ============================================================= 22 · states */
  function codeList(title, contractId, mapName, o = {}) {
    const v = IO.view(contractId);
    const map = v && v.maps && v.maps[mapName];
    const rows = map ? Object.entries(map).map(([c, e]) => `<li class="wb-hl-code"><span class="wb-hl-code-chip">${IO.code(c, contractId, mapName)}</span><code>${esc(c)}</code><small>${esc(e && e.tone ? e.tone : 'no tone')}</small></li>`).join('') : '';
    return `<section class="wb-hl-codes${o.cls ? ` ${o.cls}` : ''}" aria-label="${esc(title)}"><h3>${o.icon ? ic(o.icon, 'wb-i-xs') : ''}${esc(title)}</h3><p class="wb-hl-codes-src"><code>${esc(contractId)}</code> · map <code>${esc(mapName)}</code></p>${map ? `<ul>${rows}</ul>` : IO.absence('not-published', { compact: true, title: 'No published view' })}</section>`;
  }
  function states({ flags }) {
    const { R, T, VIEWER, RUNS } = D();
    const inc = R.incident;
    const hist = (inc.stateHistory || []).slice(-1)[0] || {};
    const sample = IO.triple({ doc: inc, condition: inc.condition && { code: inc.condition.state, at: inc.condition.at }, incident: { code: inc.state, at: hist.at }, recovery: inc.recovery && { code: inc.recovery.state, at: inc.recovery.at } });
    const three = `<div class="wb-hl-sample"><p class="wb-hl-sample-h">${ic('eye', 'wb-i-xs')}<span>Together, as the incident was read ${IO.when(T.readActive, { date: true, seconds: true })}: three blocks, never one pill</span></p>${sample}</div>
      <div class="wb-grid-3 wb-hl-three">${codeList('Service · its condition', 'service-condition.v1', 'conditions', { icon: 'gauge' })}${codeList('Incident', 'incident.v1', 'states', { icon: 'siren' })}${codeList('Recovery', 'service-restoration-assessment.v1', 'recovery', { icon: 'recovery' })}</div>
      <p class="wbm-hint wbm-hint-row">${ic('info', 'wb-i-xs')}<span>Only a verified restoration is positive, and only on recovery. No absence is positive; a ready workload is neutral.</span></p>`;
    const others = `<div class="wb-grid-3 wb-hl-others">
      ${codeList('Obligations', 'incident-impact.v1', 'obligations', { icon: 'user' })}
      ${codeList('An act’s effect', 'incident-response-act.v1', 'effects', { icon: 'act' })}
      ${codeList('A flight’s verdicts', 'incident-response-act.v1', 'verdicts', { icon: 'route' })}
      ${codeList('Hypotheses', 'incident-learning.v1', 'hypotheses', { icon: 'hypothesis' })}
      ${codeList('A rehearsal’s verdict', 'reliability-rehearsal.v1', 'verdicts', { icon: 'rehearsal', cls: 'wb-hl-codes-rh' })}
      ${codeList('A rehearsal’s steps', 'reliability-rehearsal.v1', 'stepVerdicts', { icon: 'comparison', cls: 'wb-hl-codes-rh' })}
    </div>`;

    // An incident begun by an invariant violation: its head, as the incident page draws it (no objective involved).
    const iv = R.incidentInvariant;
    let ivFrame = IO.incidentFrame({ incident: iv, tab: 'overview', body: '' }).body;
    ivFrame = ivFrame.replace('<h1 class="wb-inc-title">', '<h3 class="wb-inc-title wb-hl-inctitle">').replace('</h1>', '</h3>');
    const nOf = (x) => (Array.isArray(x) ? x.length : 0);
    const invariant = iv.invariant || {};
    const ivHtml = `<div class="wb-hl-incframe">${ivFrame}</div>
      <dl class="wb-hl-inv"><div><dt>Invariant</dt><dd><code>${esc(invariant.code)}</code> ${esc(invariant.statement)}</dd></div><div><dt>Observed</dt><dd>${esc(invariant.observed)}</dd></div>
        <div><dt>Objective involved</dt><dd>None: it rests on ${esc(nOf(iv.conditions))} conditions, ${esc(nOf(iv.signals))} signals and ${esc(nOf(iv.obligations))} obligations, and names ${iv.impactId ? 'an impact assessment' : 'no impact assessment'}. It is not budget consumption.</dd></div></dl>
      ${IO.recordCard({ doc: iv, title: 'The incident record', compact: true })}`;

    // Every absence of 6.4, drawn once, each with where it appears in the prototype.
    const where = (...links) => `<p class="wb-hl-where">${ic('pin', 'wb-i-xs')}<span>Where it appears</span>${links.map(([key, text]) => linkTo(key, esc(text), 'wb-hl-wlink')).join('')}</p>`;
    const cu = R.conditionUnobserved;
    const a1 = R.act1Uncertain;
    const a3 = R.act3Refused;
    const lastRead = `<p class="wb-hl-lr">${IO.stateMark('unavailable', 'As last read')}${IO.code(R.condition.state, R.condition.contractId, 'conditions')}<span class="wb-muted">and ${esc(counted(signalsOf(R).filter((s) => Date.parse(s.observedAt) <= Date.parse(T.readActive)).length, 'signal'))}, not current</span></p>`;
    const cells = [
      [IO.absence('not-declared'), where(['service-levels+today', 'Service levels, as it is today'], ['no-protocol', 'No protocol applies'], ['run-failed', 'A failed plan: no act is offered'])],
      [IO.absence('not-published', { text: 'The estate holds it, and no read gives it to this consumer yet: a service’s condition and signals before U20, an incident before U19, an advisory before U21.' }), where(['signals+unpublished', 'Signals, before U20'], ['no-protocol', 'A response plan not published'])],
      [IO.absence('unobserved', { since: cu.since, text: 'No current observation of the service: the estate’s receiver went silent. Losing the observation is not evidence of health.' }) + `<details class="wbm-more wb-hl-absrec"><summary>The condition record</summary>${IO.recordCard({ doc: cu, title: 'The condition', compact: true })}</details>`, where(['signals+unobserved', 'Signals, when the channel stops delivering'])],
      [IO.absence('none', { title: 'None', text: 'Observed, and there is nothing: no signals in the window. Facts are 0..n.' }), where(['signals+none', 'Signals, a quiet window'], [`signal+${sigFlag(R.signalTrend)}`, 'A signal kept as a trend: no condition rests on it'])],
      [IO.absence('unavailable', { by: VIEWER.name, at: T.readActive, html: lastRead }), where(['signals+unavailable', 'Signals, when the read fails'])],
      [IO.absence('as-read', { title: 'As read', text: 'Kept once, with whose read it is, when, and the answer’s digest.', by: VIEWER.name, at: T.kept, html: `<p class="wb-hl-lr"><code title="${esc(R.incidentClosed.digest)}">${esc(IO.short(R.incidentClosed.digest))}</code></p>` }), where(['closed', 'The closed incident, as kept'], ['service-levels', 'The evaluation’s provenance'])],
      [IO.absence('uncertain', { text: `${a1.effect.statement}. What may repeat: ${a1.mayRepeat}. Nothing is retried on its own.` }), where(['responding', 'Response under way: the restart'], ['run-incomplete', 'A run whose end was never seen'])],
      [IO.absence('refused', { code: a3.refusal && a3.refusal.code, text: a3.refusal && a3.refusal.message }), where(['approve-act', 'Approve one act: the refused approval'])],
      [IO.absence('rehearsal'), where(['rehearsals', 'Rehearsals'], ['rehearsal', 'One rehearsal'], ['measures', 'Measures: the rehearsal cohort'])],
    ];
    const absences = `<div class="wb-hl-abss">${cells.map(([a, w]) => `<div class="wb-hl-abs">${a}${w}</div>`).join('')}</div>`;

    // The run states, kept apart, taken from RUNS (no view: raw, as the live workbench shows them).
    const runs = [RUNS.ov3, RUNS.plan, RUNS.incomplete, RUNS.act].filter(Boolean);
    const rows = (RUNS.list || []);
    const runRef = (r) => { const row = rows.find((x) => x.runId === r.runId); const scr = (row && row.screen) || r.screen; const idHtml = `<code title="${esc(r.runId)}">${esc(IO.short(r.runId, 8))}</code>`; return `<span class="wb-hl-runref">${scr ? linkTo(scr, idHtml) : idHtml}${r.real ? IO.realMark('Real') : IO.sampleMark()}</span>`; };
    const facet = (title, src, values, find) => `<section class="wb-hl-codes" aria-label="${esc(title)}"><h3>${esc(title)}</h3><p class="wb-hl-codes-src">${esc(src)}</p><ul>${values.map(([value, shown]) => { const ex = find(value); return `<li class="wb-hl-code"><code class="wb-hl-raw">${esc(shown)}</code>${ex ? runRef(ex) : '<small>No run in the sample has it</small>'}</li>`; }).join('')}</ul></section>`;
    const storeEx = (st) => runs.find((r) => r.state === st) || rows.find((r) => r.run === st) || runs.find((r) => r.stream && r.stream.endState === st);
    const completed = runs.find((r) => r.state === 'completed' && r.real && r.outcome && typeof r.outcome === 'object');
    const cv = completed && IO.view(completed.outcome.contractId);
    const cs = completed && cv && cv.outcomeStatus ? IO.resolve(completed.outcome, cv.outcomeStatus.pointer).value : null;
    const runStates = `<div class="wb-grid-3 wb-hl-runs">
        ${facet('The run store', 'The run’s state, as the SideFX API answers it', ['admitted', 'running', 'completed', 'failed'].map((x) => [x, x]), storeEx)}
        ${facet('The capture', 'The retained run’s capture status', ['capturing', 'complete', 'incomplete'].map((x) => [x, x]), (x) => runs.find((r) => r.retained && r.retained.captureStatus === x))}
        ${facet('The trace', 'Whether the retained trace is complete', [[true, 'complete'], [false, 'not complete']], (x) => runs.find((r) => r.retained && r.retained.traceComplete === x))}
      </div>
      ${completed ? `<p class="wbm-hint wbm-hint-row">${ic('info', 'wb-i-xs')}<span>“Completed” never reads as success: run ${runRef(completed)} completed with exit code ${esc(completed.exitCode)}, and its outcome was ${cs != null ? IO.code(cs, completed.outcome.contractId, cv.outcomeStatus.map) : '<span class="wb-muted">not reported</span>'}.</span></p>` : ''}`;

    const body = `<div class="wb-page wb-hl-gallery">
      ${IO.pageHead({ kicker: { icon: 'flask', text: 'Gallery' }, title: 'Every state, named', lede: 'Each code of the three states with its tone, the codes of obligations, acts, hypotheses and rehearsals, an incident begun by an invariant violation, every absence of 6.4 with where it appears, and the run states. Every label and tone is read from a view’s map: change the map, and this page changes with it.' })}
      ${section('Three states, never one', three, { aside: 'Side by side and apart' })}
      ${section('The other codes, each from its view', others)}
      ${section('An incident begun by an invariant violation', ivHtml, { aside: 'Designed here, proven later (LT4)' })}
      ${section('Every absence, drawn once', absences, { aside: 'None of them is ever positive, a check or green' })}
      ${section('A run’s states, kept apart', runStates, { aside: 'The run store, the capture and the trace' })}
    </div>`;
    return { where: 'network', top: IO.pageTitle('flask', 'Every state, named'), body, incidentPill: 'none' };
  }

  /* ================================================================ register */
  const REAL_NONE = 'Nothing of the incident circuit is declared';
  IO.screen('service-levels', {
    n: 1, title: 'Service levels, evaluated', group: 'health', for: 'operations', step: '1', rules: ['RI5', 'RI11', 'RI15', 'RD10'],
    real: 'The Service levels tab exists, for the operations role only, with one state: no evaluation capability is declared (the GCP plan’s M2; drawn at #service-levels+today). Nothing else on this screen is real yet.',
    waits: 'SL1 (the program’s unit 9: the evaluation, its export, the objectives and the burn alerts), SL4, the GCP plan’s M2 and A1 (the evaluate action), U11 (the evaluation’s output contract), U20 (the service’s condition)',
    text: 'The Service levels tab as read at 3:00 PM ET on Dec 3: the service’s condition first, each objective with its counts before its percentage, every bad outcome as a row (another person’s run never a link), the reconciliation, and burn signals last and small.',
  }, serviceLevels);
  IO.screen('evaluate-now', {
    title: 'Evaluate now', group: 'health', for: 'operations', step: '1', rules: ['RI2', 'RI3'],
    real: `${REAL_NONE}; the evaluate action is the GCP plan’s M2, which waits for unit 9.`, waits: 'SL1, the GCP plan’s A1 and M2',
    text: 'The approval card “Evaluate now” leads to: one run of the evaluation, as the viewer, in the viewer’s own conversation.',
  }, evaluateNow);
  IO.screen('signals', {
    n: 2, title: 'A service’s signals', group: 'health', for: 'operations', step: '1', rules: ['RI1', 'RI4', 'RI5', 'RI13'],
    real: 'Nothing: no signal reaches the estate yet (Cloud Monitoring, Pub/Sub and the receiver are SL2 and SL3), and no read publishes a service’s signals (U20). The channel record is a local stopgap.',
    waits: 'SL1, SL2, SL3, SL4; U20 (a service’s condition and signals), U22 (the receiver); FE4 (what a notification carries)',
    text: 'The service’s signals as read at 2:21 PM ET: each with its kind as a shape, its source and the source’s identity, its repeats counted, what it was taken as; the two channels’ own state above; and the page in its none, unavailable, unobserved and not-published states.',
  }, signals);
  IO.screen('signal', {
    n: 3, title: 'One signal', group: 'health', for: 'operations', step: '1, 2', rules: ['RI1', 'RI13'],
    real: 'Nothing: no signal record exists. Provider-reported events wait for LT1 and FE6.',
    waits: 'SL3, IN1 (the correlation), SL4, U20, U22; LT1 and FE6 for provider-reported events',
    text: 'One signal, the renderer’s workload unavailable: three notifications counted as one, the service evidence and the physical evidence side by side with why they were correlated and that neither proves the other, the condition they were classified into, and a provider-reported event that may affect the service.',
  }, signal);
  IO.screen('measures', {
    n: 20, title: 'Measures', group: 'learning', for: 'operations', step: '5', rules: ['RI15', 'RD12'],
    real: 'Nothing: no evaluation, incident or rehearsal is kept yet. The measures are a revision of the evaluation’s objectives, shown from kept evaluations; their first counts are LR3’s dated record.',
    waits: 'LR2, LR3; SL1 for attainment; IN2 and RV1 for the incident times; LR1 for rehearsals; U19',
    text: 'The six measures side by side with their counts, from kept evaluations (a revision of the evaluation’s objectives, plan draft 2): the service and the rehearsals as two cohorts never summed, single incidents shown as one incident and not as a trend, and the weekly counts as small multiples.',
  }, measures);
  IO.screen('program', {
    n: 21, title: 'The program', group: 'program', for: 'operations', step: 'all', rules: ['RD2', 'PG1'],
    real: 'The board’s markup and the GCP integration program on its project are live. This program is not declared yet (PG1, a data edit). The dependency’s run 82edb03d is real: the owner’s run of Nov 12, read through the SideFX API with the owner’s session.',
    waits: 'PG1 (this plan committed); each unit’s state is the plan’s',
    text: 'The reliability program on its project, as the live board draws a program: done when, the five proof steps as demonstrations with their units, kinds and waits, the GCP program’s real attempt at unit D1.3 under step 1, the design and the first evidence.',
  }, program);
  IO.screen('states', {
    n: 22, title: 'Every state, named', group: 'program', for: 'gallery', step: '—', rules: ['RI5', 'RI6', 'RI7', 'RI9', 'RI12', 'RI14', 'RD12'],
    real: 'The run states are the SideFX API’s, answered today. Every other code is the plan’s proposal, none declared.',
    waits: 'IN3 (a view per record contract) and the record contracts of section 8',
    text: 'The gallery: every code of the three states with its tone, side by side and apart, the codes of obligations, acts, hypotheses and rehearsals, an incident begun by an invariant violation, every absence of 6.4 with where it appears, and a run’s three states.',
  }, states);
})();
