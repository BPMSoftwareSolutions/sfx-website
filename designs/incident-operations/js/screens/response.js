// Incident operations: screens 7, 8, 9, 10 and 13 (agent R). The incident's response (its plan, then its acts under
// way), one act's approval in the responder's own conversation, the communications, and an incident no protocol
// covers. Two variants without a number finish the acts these screens offer: approve-update (screen 10's "Send this
// update") and approve-handover (screen 13's handover). Every act ends at an approval card naming what runs, on what,
// under which authority and as whom (RI2, RI3); no control here sets a state, a severity, an owner or a closure.
//
// Frame and data (6.5): the words for a code come from the record's view map (IO.code, IO.codeInfo); a record's own
// words (an act's name, a statement, a reason) are drawn as data; this file holds frame words only. Which act offers
// "Propose this act" is read from the record's shape (an act with an approver needs one; a delegated act has none),
// and an act being followed is one that started and has not ended: no code is compared in this file. Which records
// make a moment is read from the records' own times (asOf), so a later record never leaks into an earlier screen.
(() => {
  'use strict';
  const IO = window.IO;
  if (!IO || typeof IO.screen !== 'function') return;
  const { esc, ic } = IO;
  const D = () => IO.data();

  // STOPGAP (reported): records.js has no declared actions (policy/workbench `actions`, plan 7.5). "Send an update"
  // is the only act whose capability no record names, so its declared action stands here, shaped as the policy's entry.
  const ACTIONS = { sendUpdate: { capability: 'coordinate-incident-response', approval: 'card', role: 'operations', responsibility: 'COMMUNICATIONS' } };

  /* ------------------------------------------------------------------ helpers */
  const cid = (doc) => (doc && doc.contractId) || '';
  const label = (value, doc, map) => IO.codeInfo(value, cid(doc), map).label;
  const chip = (value, doc, map) => IO.code(value, cid(doc), map);
  const me = () => D().VIEWER || {};
  const isMe = (who) => !!who && (who === me().name || who === me().principal);
  /** A person's name as text, "(you)" added for the viewer. */
  const who = (name) => (isMe(name) ? `${IO.personName(name)}${name === me().name ? ' (you)' : ''}` : String(name ?? ''));
  const records = () => Object.values(D().R || {}).filter((r) => r && typeof r === 'object' && !Array.isArray(r));
  const permitted = (proto, act) => ((proto && proto.permittedActs) || []).find((p) => p.act === act) || null;
  const protocolOf = (plan) => (plan && plan.protocol ? records().find((r) => r.protocolId === plan.protocol.id) || null : null);
  /** The latest record of each act whose effect was recorded at or before `at`. */
  function asOf(list, at) {
    const t = Date.parse(at);
    const by = new Map();
    for (const r of list) {
      const e = Date.parse(r.effect && r.effect.at);
      if (!Number.isFinite(e) || e > t) continue;
      const cur = by.get(r.actId);
      if (!cur || Date.parse(cur.effect.at) <= e) by.set(r.actId, r);
    }
    return by;
  }
  const sectionHead = (icon, title, id, aside = '') => `<div class="wb-rp-h"><h2 id="${id}">${ic(icon, 'wb-i-sm')}<span>${esc(title)}</span></h2>${aside ? `<div class="wb-rp-h-aside">${aside}</div>` : ''}</div>`;
  const checkNow = (key) => `<a class="wb-rp-check" href="#${esc(key)}" title="One read of the incident with your own SideFX session. It runs nothing.">${ic('refresh', 'wb-i-xs')}Check now</a>`;
  const readAside = (at, key, what = 'As read') => `<span>${esc(what)} ${IO.when(at, { seconds: true })}</span>${checkNow(key)}`;
  /** The Response tab's two parts, as links (the plan at one read, the acts at a later one). */
  const subnav = (current) => `<nav class="wb-rp-subnav" aria-label="The response" data-gx-tabs>${[['response-plan', 'protocol', 'The plan'], ['responding', 'act', 'The acts']].map(([k, icon, t]) => `<a href="#${k}"${k === current ? ' aria-current="page"' : ''}>${ic(icon, 'wb-i-xs')}${t}</a>`).join('')}</nav>`;
  const recs = (cards, two) => `<div class="wb-rp-recs${two ? ' wb-rp-recs-2' : ''}">${cards.join('')}</div>`;
  /** The chip a turn carries when its conversation was started from an incident (the live wb-chip-from, as a link). */
  const fromChip = (inc, key) => `<a class="wb-chip-from wb-rp-from" href="#${esc(key)}" title="${esc(inc.title || '')}">${ic('siren', 'wb-i-xs')}<span>From the incident</span><code>${esc(String(inc.incidentId || '').slice(0, 8))}</code></a>`;

  /** An act's authority as the plan answers it: delegated with its response profile, or needing an approval and whose. */
  function authority(a, plan, proto) {
    const p = permitted(proto, a.act);
    const parts = [chip(a.authority, plan, 'authority')];
    if (a.delegation) parts.push(`<span class="wb-rp-k">${ic('delegated', 'wb-i-xs')}<code>${esc(a.delegation)}</code></span>`, p && p.delegation && p.delegation.digest ? IO.dig('Profile', p.delegation.digest) : '');
    if (a.approver) parts.push(`<span class="wb-rp-k">${ic('person-required', 'wb-i-xs')}<span>${esc(p && p.approver && p.approver.role ? `${p.approver.role}:` : 'Approver:')}</span><b>${esc(who(a.approver))}</b></span>`);
    return parts.filter(Boolean).join('');
  }
  const repeatOf = (text) => (text ? `${esc(String(text).replace(/\.\s*$/, ''))}.` : '');

  /* ========================================================= 7 · the response plan */
  function planAct(a, i, plan, proto) {
    const p = permitted(proto, a.act);
    const action = a.approver
      ? `<a class="wb-btn wb-btn-ghost wb-btn-sm" href="#approve-act" data-intent="propose">${ic('act', 'wb-i-sm')}Propose this act</a><p class="wb-rp-hint">Puts it in your own conversation, waiting for your approval there. Proposing runs nothing.</p>`
      : `<p class="wb-rp-note">${ic('delegated', 'wb-i-xs')}<span>Run by the estate under its delegation. There is nothing to approve here.</span></p><a class="wb-rp-link" href="#responding">${ic('ledger', 'wb-i-xs')}Its recording</a>`;
    return `<li class="wb-rp-act" aria-label="${esc(a.act)}">
      <span class="wb-rp-act-n" aria-hidden="true">${i + 1}</span>
      <div class="wb-rp-act-main">
        <p class="wb-rp-act-kind">${esc(label(a.kind, plan, 'kinds'))}</p>
        <h3 class="wb-rp-act-t">${esc(a.act)}</h3>
        <p class="wb-rp-act-cap"><code>${esc(a.capability)}</code></p>
        <div class="wb-rp-act-auth">${authority(a, plan, proto)}</div>
        ${p && p.mayRepeat ? `<p class="wb-rp-act-rep">${ic('loop', 'wb-i-xs')}<span><b>What may repeat</b> ${repeatOf(p.mayRepeat)}</span></p>` : ''}
      </div>
      <div class="wb-rp-act-end">${chip(a.state, plan, 'actStates')}${action}</div>
    </li>`;
  }
  const protoStrip = (proto) => (proto ? `<div class="wb-rp-proto">
      <div class="wb-rp-proto-t"><code>${esc(proto.protocolId)}</code><span class="wb-rp-rev">r${esc(proto.revision)}</span>${chip(proto.state, proto, 'protocolStates')}</div>
      <p class="wb-rp-proto-s">${esc(proto.scenario)}</p>
      <div class="wb-rp-chips">${IO.dig('Protocol', proto.digest)}${proto.admittedAt ? IO.rc('calendar', 'Admitted', IO.whenText(proto.admittedAt, { date: true })) : ''}${proto.admittedBy && proto.admittedBy.capability ? IO.rc('contract', 'By', proto.admittedBy.capability) : ''}<a class="wb-rc wb-rc-link" href="#rp7-recs">${ic('layers', 'wb-i-xs')}Its record</a></div>
    </div>` : IO.absence('not-declared', { title: 'No protocol applies', text: 'No admitted protocol covers this situation.' }));
  const planProvenance = (plan) => `<p class="wb-rp-prov">${ic('info', 'wb-i-xs')}<span>Resolved ${IO.when(plan.resolvedAt, { seconds: true })}</span>${plan.resolvedBy ? `${IO.rc('contract', 'By', plan.resolvedBy.capability)}${IO.ref({ kind: 'run', label: 'Run', value: plan.resolvedBy.run })}` : ''}${plan.flightPlan ? `${IO.dig('Flight plan', plan.flightPlan.digest)}<span class="wb-rp-k">Review <code>${esc(plan.flightPlan.review)}</code></span>` : ''}</p>`;
  function proposals(plan) {
    const list = plan.proposals || [];
    if (!list.length) return IO.absence('none', { title: 'No proposal', text: 'No model proposed anything for this response.' });
    return `<ul class="wb-rp-props">${list.map((p) => `<li class="wb-rp-prop">
      <p class="wb-rp-prop-by">${ic('hypothesis', 'wb-i-xs')}<span>Proposed by <b>${esc(p.author && p.author.name)}</b>${p.author && p.author.id ? ` <code>${esc(p.author.id)}</code>` : ''}${p.at ? `, ${IO.when(p.at, { seconds: true })}` : ''}</span>${chip(p.state, plan, 'proposalStates')}</p>
      <p class="wb-rp-prop-t">${esc(p.text)}</p>
      ${p.admits ? `<p class="wb-rp-prop-adm"><span class="wb-rp-k">What it admits</span><span>${esc(p.admits)}</span></p>` : ''}
      <p class="wb-rp-prop-note">${ic('shield', 'wb-i-xs')}<span>A proposal, not an act: nothing here offers it to run.</span></p>
    </li>`).join('')}</ul>`;
  }

  IO.screen('response-plan', {
    n: 7, title: 'The response plan', group: 'incident', for: 'operations', step: 3, rules: ['RI2', 'RI3', 'RI9'],
    text: 'The Response tab as read at 2:17:40 PM ET: the protocol that applies, each act of the plan with its kind and its authority (delegated with its response profile, or needing the accountable owner’s approval), what is not permitted, when a person is required, and a model’s proposal shown as a proposal; only the act that needs an approval offers “Propose this act”.',
    real: 'Nothing of it yet: no protocol, response profile or response plan is declared (RS1), and no read gives an incident’s records to the workbench (U19). Live today: the outcome-view resolver that draws the protocol and the plan, and the approval card a proposal leads to.',
    waits: 'RS1 (the first protocol and its response profile), RS2 (the propose post, the act’s turn), IN3 (the records’ views), U19 (the incident reads), FE2 (what a flight plan and a clearance carry), the GCP plan’s A1 (declared actions)',
  }, () => {
    const { R, T, VIEWER } = D();
    const inc = R.incident;
    const plan = R.responsePlan;
    const proto = protocolOf(plan);
    const at = T.readActive;
    const notPermitted = plan.notPermitted || [];
    const pr = plan.personRequired || {};
    const body = `${subnav('response-plan')}
      <p class="wb-rp-lede">The protocol that applies and the plan the estate resolved from it. A delegated act is run by the estate under its response profile and shown as run under it; an act that needs a person is proposed into that person’s own conversation and waits there for their approval. Nothing on this page runs anything.</p>
      <section class="wb-rp-sec" aria-labelledby="rp7-proto">${sectionHead('protocol', 'The protocol that applies', 'rp7-proto')}${protoStrip(proto)}</section>
      <section class="wb-rp-sec" aria-labelledby="rp7-acts">
        ${sectionHead('act', 'The acts of this incident’s plan', 'rp7-acts', readAside(at, 'response-plan'))}
        ${plan.acts && plan.acts.length ? `<ol class="wb-rp-acts">${plan.acts.map((a, i) => planAct(a, i, plan, proto)).join('')}</ol>` : IO.absence('none', { title: 'No act is offered', text: 'The plan permits no act: a person is required.' })}
        <div class="wb-rp-two">
          <section class="wb-rp-box" aria-labelledby="rp7-np"><h3 id="rp7-np">${ic('lock', 'wb-i-xs')}Not permitted</h3>${notPermitted.length ? `<ul class="wb-rp-list">${notPermitted.map((x) => `<li><b>${esc(x.act)}</b><span>${esc(x.why)}</span></li>`).join('')}</ul>` : IO.absence('none', { compact: true, title: 'Nothing is named as not permitted' })}</section>
          <section class="wb-rp-box" aria-labelledby="rp7-pr"><h3 id="rp7-pr">${ic('person-required', 'wb-i-xs')}A person is required when</h3>
            <p class="wb-rp-now">${pr.required ? `${ic('alert', 'wb-i-xs')}<b>A person is required now</b>${pr.since ? ` <span>since ${IO.when(pr.since, { seconds: true })}</span>` : ''}` : `${ic('info', 'wb-i-xs')}<span>Not now, as the plan answers it</span>`}</p>
            ${(pr.when || []).length ? `<ul class="wb-rp-list">${pr.when.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}</section>
        </div>
        ${planProvenance(plan)}
      </section>
      <section class="wb-rp-sec" aria-labelledby="rp7-props">${sectionHead('hypothesis', 'What a model proposed', 'rp7-props')}${proposals(plan)}</section>
      <section class="wb-rp-sec" id="rp7-recs" aria-labelledby="rp7-recs-h">${sectionHead('layers', 'The records, through their views', 'rp7-recs-h')}${recs([IO.recordCard({ doc: proto, title: 'The protocol', compact: true }), IO.recordCard({ doc: plan, title: 'The response plan', compact: true })])}</section>`;
    return { ...IO.incidentFrame({ incident: inc, tab: 'response', read: { by: VIEWER.principal, at }, body }), scrollTo: '.wb-inc-tabs' };
  });

  /* ================================================ 8 · approve one act, in a conversation */
  /** The approval card of an act of the plan (state ready or refused). */
  function actCard(state, act) {
    const { R, VIEWER } = D();
    const plan = R.responsePlan;
    const proto = protocolOf(plan);
    const idx = (plan.acts || []).findIndex((a) => a.actId === act.actId);
    const p = permitted(proto, act.act);
    const auth = act.authority || {};
    const authText = [auth.protocol ? `Protocol ${auth.protocol}${idx >= 0 ? `, act ${idx + 1} of the plan` : ''}` : '', label(auth.kind, plan, 'authority'), auth.approver ? `${p && p.approver && p.approver.role ? `${p.approver.role}: ` : ''}${who(auth.approver)}` : ''].filter(Boolean).join(' · ');
    const from = `<p class="wb-plan-row">${ic('protocol', 'wb-i-sm')}<span>The response plan, resolved ${esc(IO.whenText(plan.resolvedAt, { seconds: true }))} by <code>${esc(plan.resolvedBy && plan.resolvedBy.capability)}</code>${plan.flightPlan ? `, reviewed <code>${esc(plan.flightPlan.review)}</code>` : ''}</span></p>
      <div class="wb-rp-chips wb-rp-in-card">${IO.dig('The plan it approves', auth.planDigest)}${plan.flightPlan ? IO.dig('Resolved plan', plan.flightPlan.digest) : ''}${proto ? IO.dig('Protocol', proto.digest) : ''}</div>`;
    return IO.approvalCard({
      state, icon: 'act', title: act.act,
      what: { capability: act.capability, payload: { incident: act.incidentId, act: act.actId, planDigest: auth.planDigest } },
      on: act.on, authority: authText, as: VIEWER.name, effect: act.expected, repeats: act.mayRepeat,
      blocks: [{ h: 'Where it comes from', html: from, span2: true }],
      refusal: act.refusal ? { code: act.refusal.code, text: act.refusal.message } : undefined,
      approveHref: 'approve-act+refused', cancelHref: 'responding',
    });
  }
  /** The act's turn in the responder's conversation; withRecord adds the act as the estate holds it. */
  function actTurn(act, phase, withRecord = true) {
    const { R } = D();
    const inc = records().find((r) => r.incidentId === act.incidentId && r.title) || R.incident;
    // The turn was proposed when the act's first record was: the earliest effect time among its records.
    const proposedAt = records().filter((r) => r.actId === act.actId && r.effect && r.effect.at).map((r) => r.effect.at).sort()[0] || act.effect.at;
    const ask = IO.userMsg(act.act, proposedAt, `${fromChip(inc, 'responding')}<span class="wb-mchip">${ic('act', 'wb-i-xs')}An act of the response plan</span>`);
    const card = actCard(phase === 'refused' ? 'refused' : 'ready', act);
    const rec = withRecord ? IO.recordCard({ doc: act, title: 'The act, as the estate holds it', compact: true }) : '';
    return IO.turn(ask + IO.netMsg(act.effect.at, card + rec), phase);
  }

  IO.screen('approve-act', {
    n: 8, title: 'Approve one act', group: 'incident', for: 'operations', step: 3, rules: ['RI2', 'RI3', 'RD6'],
    text: 'Sidney’s own conversation, started from the incident: the turn for the act that needs the accountable owner’s approval, with its card naming exactly what runs, on what, under which authority, as whom, the expected effect and what may repeat; then the same turn a moment later, refused by the estate with its code (“Approve and run” opens that moment alone).',
    real: 'The conversation, the turn and the approval card repeat the live markup (the live card approves an objective’s workplan; no action card exists live yet). An act’s turn about an incident, its propose post and the estate’s refusal are not built.',
    waits: 'RS2, the GCP plan’s A1 (the actions engine), RS1’s input contracts, FE2 (what approve-flight-plan takes for one act), U19',
  }, ({ flags }) => {
    const { R, ID, CONVS } = D();
    const conv = (CONVS || []).find((c) => c.id === ID.convOps) || {};
    const later = R.act3Refused;
    const refusedTurn = actTurn(later, 'refused');
    const between = `<div class="gx-rp-later" role="note">${ic('clock', 'wb-i-xs')}<b>The same turn, a moment later</b><span>${IO.when(later.effect.at, { seconds: true })}: approved, and refused by the estate</span></div>`;
    const body = flags && flags.has('refused') ? refusedTurn : actTurn(R.act3, 'ready') + between + refusedTurn;
    return IO.conv({ current: conv.id, title: conv.title || 'Conversation', body });
  });

  /* ========================================================== 9 · the response under way */
  function routeAsOf(steps, at) {
    const t = Date.parse(at);
    let now = false;
    return `<ol class="wb-route wb-rp-route" aria-label="Its flight, step by step, as read">${steps.map((s, i) => {
      const done = Date.parse(s.at) <= t;
      const st = done ? 'done' : now ? 'next' : ((now = true), 'now');
      return `<li class="wb-rs is-${st}"><span class="wb-rs-node" aria-hidden="true">${st === 'done' ? ic('check', 'wb-i-xs') : i + 1}</span><div class="wb-rs-main"><span class="wb-rs-t">${esc(s.step)}</span>${st === 'now' ? '<span class="wb-rs-sub">Under way: not ended as read</span>' : ''}</div><span class="wb-rs-time">${done ? IO.when(s.at, { seconds: true }) : ''}</span></li>`;
    }).join('')}</ol>`;
  }
  function actRecording(a, i, rec, c) {
    const { plan, proto, at, conv, runs } = c;
    const p = permitted(proto, a.act);
    const live = !!(rec && rec.startedAt && !rec.endedAt);
    const rows = [['Authority', authority(a, plan, proto)]];
    if (rec && rec.actor) rows.push(['Who acts', isMe(rec.actor.name) ? `<b>${esc(who(rec.actor.name))}</b>` : `<code>${esc(rec.actor.name)}</code><span class="wb-muted">for the estate</span>`]);
    const fl = rec && rec.flight;
    rows.push(['Its recording', fl && fl.recording
      ? `${IO.ref({ kind: 'flight', label: 'Recording', value: fl.recording })}${IO.dig('Plan', fl.planDigest)}<span class="wb-rp-k">Opened ${IO.when(rec.startedAt, { seconds: true })}</span>${fl.recordingDigest ? IO.dig('Closed', fl.recordingDigest) : '<span class="wb-rp-k">Not closed yet</span>'}`
      : IO.absence('none', { compact: true, title: rec && !rec.run && a.approver ? 'None: it has not run' : 'None yet: not started' })]);
    const runId = rec && rec.run;
    if (runId) {
      const mine = ((runs && runs.list) || []).find((r) => r.runId === runId);
      rows.push(['Its run', `${IO.ref({ kind: 'run', label: 'Run', value: runId, href: mine && mine.screen ? mine.screen : '', owned: !!mine })}<span class="wb-rp-why">${mine ? 'It opens for you because you hold the operations delegation it ran under. You approved nothing here.' : 'Another person’s run: shown, never linked.'}</span>`]);
    } else if (rec && a.approver && conv) {
      rows.push(['Its turn', `<a class="wb-rc wb-rc-link" href="${esc(conv.href || '#approve-act')}">${ic('chat', 'wb-i-xs')}${esc(conv.title)}</a><span class="wb-rp-why">Proposed ${IO.when(rec.effect.at, { seconds: true })} in ${isMe(a.approver) ? 'your own conversation; it waits there for your approval' : 'the approver’s own conversation'}.</span>`]);
    }
    if (rec && rec.effect) rows.push(['Effect', `${chip(rec.effect.state, rec, 'effects')}<span class="wb-rp-eff">${esc(rec.effect.statement)}</span>${IO.refs(rec.effect.evidence)}`]);
    const rep = (rec && rec.mayRepeat) || (p && p.mayRepeat);
    if (!live && rep) rows.push(['What may repeat', `<span>${repeatOf(rep)} Nothing is retried on its own.</span>`]);
    const account = runId ? Object.values(runs || {}).find((r) => r && r.runId === runId && r.flight && Array.isArray(r.flight.steps)) : null;
    return `<li class="wb-rp-act${live ? ' wb-rp-act-live' : ''}" aria-label="${esc(a.act)}">
      <span class="wb-rp-act-n" aria-hidden="true">${i + 1}</span>
      <div class="wb-rp-act-main">
        <p class="wb-rp-act-kind">${esc(label(a.kind, plan, 'kinds'))}</p>
        <h3 class="wb-rp-act-t">${esc(a.act)}</h3>
        ${live ? `<p class="wb-rp-live"><span class="wb-pulse wb-busy" aria-hidden="true"></span><b>Following its recording</b><span>since ${IO.when(rec.startedAt, { seconds: true })}</span></p>` : ''}
      </div>
      <div class="wb-rp-act-end">${chip(a.state, plan, 'actStates')}</div>
      <dl class="wb-rp-dl">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>
      ${live ? IO.absence('uncertain', { title: label(rec.effect.state, rec, 'effects'), html: rep ? `<p class="wb-abs-x"><b>What may repeat:</b> ${repeatOf(rep)}</p>` : '' }) : ''}
      ${live && account ? routeAsOf(account.flight.steps, at) : ''}
    </li>`;
  }
  function holders(inc) {
    const rows = [['Accountable owner', inc.owner && inc.owner.name, inc.owner && inc.owner.delegation], ...(inc.responsibilities || []).map((r) => [label(r.role, inc, 'roles'), r.holder, r.delegation])];
    return `<ul class="wb-rp-resp">${rows.map(([k, h, d]) => `<li><span class="wb-rp-resp-k">${esc(k)}</span>${h ? `<b>${esc(who(h))}</b>${d ? `<code>${esc(d)}</code>` : ''}` : IO.absence('none', { compact: true, title: 'None named' })}</li>`).join('')}</ul>`;
  }

  IO.screen('responding', {
    n: 9, title: 'Response under way', group: 'incident', for: 'operations', step: 3, rules: ['RI3', 'RI9'],
    text: 'The Response tab’s acts as read at 2:18:05 PM ET: the restart executing under its delegation, its recording followed step by step and its effect uncertain (what may repeat, and nothing retried on its own), the render not started, the act that needs an approval waiting in Sidney’s own conversation, and who holds each responsibility.',
    real: 'Nothing of the incident. Once an act’s run exists and is the viewer’s, readRun, readRunEvents and readRetainedRun (in policy/sfx-api today) can inspect it; who may read a run the estate admitted is FE3.',
    waits: 'RS1, RS2, U19, FE3, RN1 (the run page) for the act’s run',
  }, () => {
    const { R, T, VIEWER, ID, CONVS, RUNS } = D();
    const inc = R.incident;
    const plan = R.responsePlan;
    const proto = protocolOf(plan);
    const at = T.act3Proposed;
    const byAct = asOf(records().filter((r) => r.actId && r.incidentId === inc.incidentId && r.effect), at);
    const conv = (CONVS || []).find((c) => c.id === ID.convOps) || null;
    const ctx = { plan, proto, at, conv, runs: RUNS };
    const shown = (plan.acts || []).map((a) => byAct.get(a.actId)).filter(Boolean);
    const body = `${subnav('responding')}
      <p class="wb-rp-lede">Each act of the plan with its recording. A delegated act runs under its response profile and is shown as run under it; an act that needs a person waits in that person’s own conversation. An effect the estate has not recorded as established stays uncertain, and nothing is retried on its own.</p>
      <section class="wb-rp-sec" aria-labelledby="rp9-acts">
        ${sectionHead('act', 'The acts, each with its recording', 'rp9-acts', readAside(at, 'responding'))}
        ${(plan.acts || []).length ? `<ol class="wb-rp-acts">${plan.acts.map((a, i) => actRecording(a, i, byAct.get(a.actId) || null, ctx)).join('')}</ol>` : IO.absence('none', { title: 'No acts yet', text: 'The plan offers no act.' })}
      </section>
      <section class="wb-rp-sec" aria-labelledby="rp9-who">${sectionHead('user', 'Who holds the response', 'rp9-who')}${holders(inc)}<p class="wb-rp-note">${ic('info', 'wb-i-xs')}<span>The estate’s delegations, as answered. Nothing here sets them.</span></p></section>
      <section class="wb-rp-sec" aria-labelledby="rp9-recs">${sectionHead('layers', 'The acts, as the estate holds them', 'rp9-recs')}${shown.length ? recs(shown.map((r) => IO.recordCard({ doc: r, title: r.act, compact: true })), shown.length > 1) : IO.absence('none', { title: 'No act record yet' })}</section>`;
    return { ...IO.incidentFrame({ incident: inc, tab: 'response', hrefs: { response: 'responding' }, read: { by: VIEWER.principal, at }, body }), incidentPill: { doc: inc, at }, scrollTo: '.wb-inc-tabs' };
  });

  /* ============================================================ 10 · communications */
  function commCard(c) {
    const draft = !c.sentAt && !!c.draftedAt;
    const advisory = !!c.carrier;
    const aud = label(c.audience, c, 'audiences');
    const time = c.sentAt || c.draftedAt;
    // An advisory's evidence is named by its kind, through the view's map (RI10): their own run, a kept digest, the state.
    const ev = (list) => IO.refs((list || []).map((r) => { if (!advisory) return r; const k = IO.codeInfo(r.kind, cid(c), 'evidenceKinds'); return k.mapped ? { ...r, label: k.label } : r; }));
    const stmts = `<ol class="wb-rp-stmts">${(c.statements || []).map((s) => `<li><p>${esc(s.text)}</p><div class="wb-rp-ev"><span class="wb-rp-k">Rests on</span>${ev(s.evidence) || IO.absence('none', { compact: true, title: 'No evidence named' })}</div></li>`).join('')}</ol>`;
    const reached = (c.reached || []).length
      ? `<ul class="wb-rp-reach">${c.reached.map((r) => `<li>${ic('user', 'wb-i-xs')}<b>${esc(who(r.who))}</b><span>${IO.when(r.at, { seconds: true })}</span><span class="wb-muted">${esc(r.channel)}</span></li>`).join('')}</ul>`
      : IO.absence('none', { compact: true, title: 'It has reached no one yet' });
    const author = c.author || {};
    const by = draft
      ? `<p class="wb-rp-prop-by wb-rp-com-by">${ic('hypothesis', 'wb-i-xs')}<span>Drafted by <b>${esc(author.name)}</b>${author.draftedFor ? ` for <b>${esc(who(author.draftedFor))}</b>` : ''}, ${IO.when(c.draftedAt, { seconds: true })}. A draft reaches no one until ${isMe(author.draftedFor) ? 'you approve' : 'its approver approves'} its exact text.</span></p>`
      : `<p class="wb-rp-com-by">${ic('contract', 'wb-i-xs')}<span>Sent by <code>${esc(author.name)}</code>, ${IO.when(c.sentAt, { seconds: true })}</span></p>`;
    return `<li class="wb-rp-com${draft ? ' wb-rp-com-draft' : ''}" aria-label="${esc(aud)}">
      <header class="wb-rp-com-head"><span class="wb-rp-com-ico">${ic(advisory ? 'advisory' : 'envelope', 'wb-i-sm')}</span><div class="wb-rp-com-ttl"><p class="wb-rp-com-aud">${esc(aud)}</p><h3>${advisory ? 'Advisory' : 'Update'} · ${IO.when(time, { seconds: true })}</h3></div>${chip(c.state, c, 'commStates')}</header>
      ${by}
      <div class="wb-rp-com-b">
        <p class="wb-rp-sub-h">Statements, each with its evidence</p>${stmts}
        <p class="wb-rp-sub-h">${draft ? 'To' : 'Who it reached'}</p>${draft && c.to ? `<p class="wb-rp-to">${ic('user', 'wb-i-xs')}<span>${esc(c.to)}</span></p>` : ''}${reached}
        <p class="wb-rp-com-f">${c.carrier ? `<span class="wb-rp-k">${ic('route', 'wb-i-xs')}<span>Carried by ${esc(c.carrier)}</span></span>` : ''}${IO.dig('Digest', c.digest)}</p>
      </div>
      ${draft ? `<div class="wb-rp-com-act"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="#approve-update" data-intent="propose">${ic('envelope', 'wb-i-sm')}Send this update</a><p class="wb-rp-hint">Puts its exact text and recipients on an approval card in your own conversation. Nothing is sent until you approve it there.</p></div>` : ''}
    </li>`;
  }
  const commsOf = (inc) => records().filter((r) => r.communicationId && r.incidentId === inc.incidentId);

  IO.screen('communications', {
    n: 10, title: 'Communications', group: 'incident', for: 'operations', step: 3, rules: ['RI10', 'RI11', 'RI3'],
    text: 'The Communications tab of the kept incident: the update to responders, the two advisories to the person whose request is affected (each statement with the evidence it rests on, no name, no run link), and a model’s drafted update, shown as a proposal, whose “Send this update” leads to an approval card with its exact text and recipients.',
    real: 'Nothing: no communication record is declared (RS3) and no read gives one to the workbench (U19); how users are notified is the program’s owner input 1.',
    waits: 'RS3, U19, U21 (the advisory on the person’s own run), owner input 1, the GCP plan’s A1 for “Send this update”',
  }, () => {
    const { R, T, VIEWER, DG } = D();
    const inc = R.incidentClosed;
    const all = commsOf(inc);
    const drafts = all.filter((c) => !c.sentAt);
    const sent = all.filter((c) => c.sentAt).sort((a, b) => Date.parse(a.sentAt) - Date.parse(b.sentAt));
    const body = `<p class="wb-rp-lede">Each update the response sent, who it reached and when, and each statement with the evidence it rests on. An advisory to the person whose request is affected names no one, links no run and says nothing of the incident’s inside. A drafted update is a proposal: nothing is sent until its exact text is approved.</p>
      <section class="wb-rp-sec" aria-labelledby="rp10-draft">${sectionHead('hypothesis', 'Waiting for your approval', 'rp10-draft', readAside(T.kept, 'communications', 'As kept'))}${drafts.length ? `<ul class="wb-rp-coms">${drafts.map(commCard).join('')}</ul>` : IO.absence('none', { title: 'No draft waits', text: 'No update waits for an approval.' })}</section>
      <section class="wb-rp-sec" aria-labelledby="rp10-sent">${sectionHead('envelope', 'Sent, in order', 'rp10-sent')}${sent.length ? `<ul class="wb-rp-coms">${sent.map(commCard).join('')}</ul>` : IO.absence('none', { title: 'Nothing sent yet', text: 'No update has reached anyone.' })}</section>
      <section class="wb-rp-sec" aria-labelledby="rp10-recs">${sectionHead('layers', 'The records, through their views', 'rp10-recs')}${all.length ? recs(all.slice().sort((a, b) => Date.parse(a.sentAt || a.draftedAt) - Date.parse(b.sentAt || b.draftedAt)).map((c) => IO.recordCard({ doc: c, title: `${c.carrier ? 'Advisory' : 'Update'} · ${IO.whenText(c.sentAt || c.draftedAt, { seconds: true })}`, compact: true })), true) : IO.absence('none', { title: 'No communication yet' })}</section>`;
    return { ...IO.incidentFrame({ incident: inc, tab: 'communications', hrefs: { overview: 'closed', data: 'incident-data+closed' }, read: { what: 'Kept, as read', by: VIEWER.principal, at: T.kept, digest: DG.incidentKept }, body }), incidentPill: 'closed', scrollTo: '.wb-inc-tabs' };
  });

  /* ------------------------------------------- variant · send the update: its approval card */
  IO.screen('approve-update', {
    title: 'Send an update: its approval card', group: 'incident', for: 'operations', step: 3, rules: ['RI2', 'RI3', 'RI10'],
    text: 'Sidney’s conversation after “Send this update”: the drafted update’s approval card, with its exact text, its recipients, the evidence each statement rests on and the model that drafted it.',
  }, () => {
    const { R, ID, CONVS, VIEWER } = D();
    const inc = R.incidentClosed;
    const com = commsOf(inc).find((c) => !c.sentAt);
    const conv = (CONVS || []).find((c) => c.id === ID.convOps) || {};
    if (!com) return IO.conv({ current: conv.id, title: conv.title || 'Conversation', body: IO.absence('none', { title: 'No draft waits', text: 'No update waits for an approval.' }) });
    const a = ACTIONS.sendUpdate;
    const resp = (inc.responsibilities || []).find((r) => r.role === a.responsibility);
    const evidence = `<ol class="wb-rp-stmts wb-rp-in-card">${(com.statements || []).map((s) => `<li><p>${esc(s.text)}</p><div class="wb-rp-ev">${IO.refs(s.evidence) || IO.absence('none', { compact: true, title: 'No evidence named' })}</div></li>`).join('')}</ol>`;
    const card = IO.approvalCard({
      icon: 'envelope', title: 'Send this update',
      what: { text: (com.statements || []).map((s) => s.text).join('\n'), capability: a.capability, payload: { incident: com.incidentId, communication: com.communicationId, digest: com.digest } },
      on: `${label(com.audience, com, 'audiences')}: ${com.to || ''}`,
      authority: resp ? `${label(resp.role, inc, 'roles')} · ${resp.delegation} · held by ${who(resp.holder)}` : 'No one holds this responsibility',
      as: VIEWER.name, effect: 'It reaches the recipients named here, exactly as written, and its record is kept as sent',
      repeats: 'Not declared for this act',
      proposedBy: com.author ? { name: com.author.name, at: com.draftedAt } : undefined,
      blocks: [{ h: 'Each statement rests on', html: evidence, span2: true }],
      approveLabel: 'Approve and send', approveHref: '#', cancelHref: 'communications',
    });
    const turn = IO.turn(IO.userMsg('Send this update', '', `${fromChip(inc, 'communications')}<span class="wb-mchip">${ic('hypothesis', 'wb-i-xs')}A drafted update</span>`) + IO.netMsg('', card), 'ready');
    return { ...IO.conv({ current: conv.id, title: conv.title || 'Conversation', body: actTurn(R.act3Refused, 'refused', false) + `<div id="rp-update">${turn}</div>` }), incidentPill: 'closed', scrollTo: '#rp-update' };
  });

  /* ========================================================== 13 · no protocol applies */
  // STOPGAP (reported): records.js has no read time for Dec 5. This is the one agent I's Incidents tab reads at
  // (its READ_INCIDENTS), so the incident's list, its page and its pill agree; T.readNoProtocol would replace both.
  const readNoProtocol = () => (D().T || {}).readNoProtocol || '2026-12-05T15:42:00.000Z';
  const noProtocol = () => {
    const { R } = D();
    const inc = R.incidentNoProtocol;
    const plan = records().find((r) => r.planId && r.planId === inc.responsePlanId) || null;
    return { inc, plan, at: readNoProtocol(), pill: { doc: inc, code: inc.state, at: readNoProtocol(), href: 'no-protocol' } };
  };
  const listWords = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} or ${xs[xs.length - 1]}`);

  IO.screen('no-protocol', {
    n: 13, title: 'No protocol applies', group: 'incident', for: 'operations', step: 3, rules: ['RI2', 'RI8'],
    text: 'An incident no protocol covers: nothing is offered to run, a person is required (why, and since when), the record’s missing accountable owner and unheld responsibilities shown plainly as a fault, and handing the incident to an accountable owner offered as an act that ends at an approval card naming the person.',
    real: 'Nothing: no incident, response plan or handover act is declared. Plan 7.5 lists no handover act; this screen shows a person needs one (a finding for the decision log).',
    waits: 'IN1 (establish-incident and its record), RS1 (a plan that names no protocol), RS2, U19, a handover act in 7.5’s set',
  }, () => {
    const { inc, plan, pill, at } = noProtocol();
    const pr = (plan && plan.personRequired) || {};
    const unheld = (inc.responsibilities || []).filter((r) => !r.holder).map((r) => label(r.role, inc, 'roles'));
    const held = (inc.responsibilities || []).filter((r) => r.holder);
    const fault = [!inc.owner ? 'The record names no accountable owner' : '', unheld.length ? `nobody holds ${listWords(unheld)}` : ''].filter(Boolean).join(', and ');
    const h = plan && plan.handover;
    const required = pr.required
      ? `<section class="wb-rp-req" aria-labelledby="rp13-req"><span class="wb-rp-req-ico">${ic('person-required', 'wb-i-sm')}</span><div class="wb-rp-req-b"><h2 id="rp13-req">A person is required</h2>${pr.since ? `<p class="wb-rp-req-since">since ${IO.when(pr.since, { date: true, seconds: true })}</p>` : ''}${pr.why ? `<p>${esc(pr.why)}</p>` : ''}<p class="wb-rp-req-x">${ic('lock', 'wb-i-xs')}<span>Nothing is offered to run: the plan permits no act.</span></p></div></section>`
      : '';
    const faultHtml = fault ? `<div class="wb-note wb-note-warn wb-rp-fault" role="note">${ic('alert', 'wb-i-sm')}<div class="wb-note-body"><p><b>${esc(fault)}.</b></p><p class="wb-note-sub">Every active incident shows the accountable owner its record names. This record names none, and the page says so rather than leave a blank. Nothing here assigns anyone: handing the incident over is an act, approved on its card.</p>
        ${held.length ? `<ul class="wb-rp-held">${held.map((r) => `<li><span>${esc(label(r.role, inc, 'roles'))}</span><b>${esc(who(r.holder))}</b>${r.delegation ? `<code>${esc(r.delegation)}</code>` : ''}</li>`).join('')}</ul>` : ''}</div></div>` : '';
    const act = h ? `<ol class="wb-rp-acts"><li class="wb-rp-act" aria-label="${esc(h.act)}">
        <span class="wb-rp-act-n" aria-hidden="true">${ic('handover', 'wb-i-xs')}</span>
        <div class="wb-rp-act-main"><p class="wb-rp-act-kind">The plan’s act</p><h3 class="wb-rp-act-t">${esc(h.act)}</h3><p class="wb-rp-act-cap"><code>${esc(h.capability)}</code></p><div class="wb-rp-act-auth">${chip(h.authority, plan, 'authority')}</div>${h.note ? `<p class="wb-rp-act-rep">${ic('info', 'wb-i-xs')}<span>${esc(h.note)}</span></p>` : ''}</div>
        <div class="wb-rp-act-end"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="#approve-handover" data-intent="propose">${ic('handover', 'wb-i-sm')}Propose this act</a><p class="wb-rp-hint">Puts it in your own conversation on an approval card that names the person. Proposing runs nothing.</p></div>
      </li></ol>` : IO.absence('none', { title: 'No act is offered', text: 'The plan names no act, not even a handover.' });
    const body = `<p class="wb-rp-lede">What the estate resolved for an incident no admitted protocol covers. Nothing is offered to run; a person is required, and the record’s gaps are shown as they are.</p>
      ${plan ? '' : IO.absence('not-published', { title: 'The response plan: not published' })}
      <section class="wb-rp-sec" aria-labelledby="rp13-state">${sectionHead('protocol', 'The response', 'rp13-state', plan ? readAside(plan.resolvedAt, 'no-protocol', 'As resolved') : '')}${required}${plan && !plan.protocol ? IO.absence('not-declared', { title: 'No protocol applies', text: 'The estate admits no protocol for this situation, so its plan permits no act. A protocol is declared and admitted through the governed change, never from this page.' }) : ''}</section>
      ${faultHtml ? `<section class="wb-rp-sec" aria-labelledby="rp13-fault">${sectionHead('alert', 'Who holds it', 'rp13-fault')}${faultHtml}</section>` : ''}
      <section class="wb-rp-sec" aria-labelledby="rp13-act">${sectionHead('act', 'The one act it offers', 'rp13-act')}${act}</section>
      ${plan ? `<section class="wb-rp-sec" aria-labelledby="rp13-recs">${sectionHead('layers', 'The record, through its view', 'rp13-recs')}${recs([IO.recordCard({ doc: plan, title: 'The response plan', compact: true })])}</section>` : ''}`;
    return { ...IO.incidentFrame({ incident: inc, tab: 'response', hrefs: { overview: 'no-protocol', response: 'no-protocol', data: 'incident-data+no-protocol' }, read: { by: D().VIEWER.principal, at }, body }), incidentPill: pill, scrollTo: '.wb-inc-tabs' };
  });

  /* ---------------------------------------------- variant · the handover: its approval card */
  IO.screen('approve-handover', {
    title: 'Hand the incident over: its approval card', group: 'incident', for: 'operations', step: 3, rules: ['RI2', 'RI8'],
    text: 'Sidney’s own conversation, started from the incident no protocol covers: the handover’s approval card, naming the person who would become its accountable owner.',
  }, () => {
    const { VIEWER } = D();
    const { inc, plan, pill } = noProtocol();
    const h = plan && plan.handover;
    const title = `Incident ${String(inc.incidentId).slice(0, 8)}`;
    if (!h) return { ...IO.conv({ title, body: IO.absence('none', { title: 'No act is offered', text: 'The plan names no handover.' }) }), incidentPill: pill };
    const holds = (inc.responsibilities || []).filter((r) => isMe(r.holder));
    const person = `<div class="wb-rp-person"><span class="wb-avatar" aria-hidden="true">${esc(VIEWER.initials)}</span><div class="wb-rp-person-b"><p><b>${esc(VIEWER.name)}</b><span class="wbm-tag wbm-tag-muted">You</span></p><p class="wb-plan-row wb-muted"><code>${esc(VIEWER.principal)}</code></p>${holds.length ? `<p class="wb-rp-k">Holds in this incident: ${holds.map((r) => `<span>${esc(label(r.role, inc, 'roles'))}</span><code>${esc(r.delegation || '')}</code>`).join('')}</p>` : ''}</div></div>`;
    const card = IO.approvalCard({
      icon: 'handover', title: h.act,
      what: { capability: h.capability, payload: { incident: inc.incidentId, person: VIEWER.principal } },
      on: `${title} · ${inc.title}`,
      authority: `${label(h.authority, plan, 'authority')} · the response plan’s own act; no protocol applies`,
      as: VIEWER.name, effect: `The incident’s record names ${VIEWER.name} as its accountable owner`,
      repeats: 'Not declared for this act',
      blocks: [{ h: 'The person it names', html: person, span2: true }],
      approveHref: '#', cancelHref: 'no-protocol',
    });
    const turn = IO.turn(IO.userMsg(h.act, '', `${fromChip(inc, 'no-protocol')}<span class="wb-mchip">${ic('handover', 'wb-i-xs')}The plan’s act</span>`) + IO.netMsg('', card), 'ready');
    return { ...IO.conv({ title, body: turn }), incidentPill: pill };
  });
})();
