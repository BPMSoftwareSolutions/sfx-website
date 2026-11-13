// Screens 27-31 (Preserve and promote; owner: the promote screen agent): review, promote-approve, promotion, assembly,
// difference (docs/capability-composer-plan.md 6.3 rows 27-31; CC10, CC11, CD10, CD11, GD7).
//   27 review           the candidate exactly as it would be proposed, at its digest: each capability at its exact revision,
//                       each binding with its current finding, what blocks and why, the graph identity as answered. The
//                       layout is named as not part of it (CC2)
//   28 promote-approve  proposing for admission is a declared action in the person's own conversation (CD10): its card
//                       names the candidate's digest, the check's digest and as whom; refused, with its code
//   29 promotion        the estate's change lifecycle, followed: each step as answered, its record through its view
//   30 assembly         an admitted assembly, read-only (CC11): its identity as answered, the compositions derived from it,
//                       Change it (a composition derived from its revision)
//   31 difference       a derived composition against the assembly revision it derives from: by identity, with no verdict,
//                       meaning and layout apart
// "Proposed for admission" and "admitted" are derived from the composition's conversation's turns, never typed (GD7).
// Every word about a capability, a contract, a finding or a step is CC_DATA's (its reads, kept answers and views); the
// frame's own words are written here or in CC_DATA.copy.promote (js/samples/promote.js).
(() => {
  'use strict';
  const { esc, ic, short, time, utc, fill } = CC;
  const D = CC_DATA;
  const K = D.copy;
  const P = K.promote;
  // This group's icons (flight, minus, equal) live in js/art.js with the design's other new icons.

  /* ================================================================== helpers */
  const TONE = { positive: 'wb-out-positive', negative: 'wb-out-negative', caution: 'wb-out-caution', neutral: 'wb-out-neutral' };
  /** A record's status as its own view names and tones it (the view's outcomeStatus): never this file's word. */
  function statusOf(record) {
    const view = record && D.views[record.contractId];
    const st = view && view.outcomeStatus;
    if (!st) return null;
    const code = st.pointer.split('/').slice(1).reduce((v, k) => (v === null || v === undefined ? v : v[k]), record);
    return typeof code === 'string' ? { ...CC.codeLabel(record.contractId, st.map, code), code } : null;
  }
  const chip = (s) => (s ? `<span class="wb-out-chip ${TONE[s.tone] || TONE.neutral}" title="${esc(s.code)}"><i aria-hidden="true"></i>${esc(s.label)}</span>` : '');
  /** A digest as a receipt: its label, its short form, the whole of it on hover and to copy. */
  const rc = (icon, label, value) => `<span class="wb-rc" title="${esc(value)}">${ic(icon, 'wb-i-xs')}${esc(label)} <code>${esc(short(value))}</code>${CC.copyBtn(value, label)}</span>`;
  /** A digest in full, where the exact value is the point (the candidate, the graph identity). */
  const whole = (value, what) => `<span class="wb-pm-whole"><code>${esc(value)}</code>${CC.copyBtn(value, what)}</span>`;
  const shortDigest = (value, what) => `<code title="${esc(value)}">${esc(short(value))}</code>${CC.copyBtn(value, what)}`;
  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const clock = (iso) => `<time datetime="${esc(iso)}">${esc(utc(iso).replace(/^[A-Z][a-z]{2} \d{1,2}, /, ''))}</time>`;
  const sample = () => `<p class="wb-cc-sample">${ic('flask', 'wb-i-xs')}<span><b>${esc(K.sample)}.</b> ${esc(K.sampleText)}</span></p>`;
  const turnById = (id) => Object.values(D.turns).find((t) => t.turnId === id);
  const compKey = (id) => Object.keys(D.compositions).find((k) => D.compositions[k].id === id);
  const STAGES = Object.keys(P.stages);
  const STAGE_ICON = { record: 'statement', review: 'checklist', clear: 'key', fly: 'flight', close: 'verified' };

  /**
   * What became of a composition, derived from its conversation's turns (GD7), never typed and never stored on the
   * composition (CC1): the act's turn, its phase, and the run it admitted as followed.
   */
  function admission(turn, phase, flight) {
    const A = P.admission;
    if (!turn) return { key: 'none', label: A.none };
    const from = fill(esc(A.from), { time: time(turn.createdAt) });
    if (phase === 'ready') return { key: 'waiting', label: A.waiting, from };
    if (phase === 'refused') return { key: 'refused', label: A.refused, from };
    const states = flight ? flight.steps.map((s) => s.state) : [];
    if (states.includes('unknown')) return { key: 'uncertain', label: A.uncertain, from };
    const asm = flight && flight.run.assembly;
    if (asm && states.every((s) => s === 'done')) return { key: 'admitted', label: fill(A.admitted, { name: asm.name, revision: asm.revision }), from };
    return { key: 'proposed', label: A.proposed, from };
  }
  const ADM_ICON = { none: 'pencil', waiting: 'clock', refused: 'x', proposed: 'admission', uncertain: 'alert', admitted: 'assembly' };
  const admissionFact = (a) => `<p class="wb-pm-adm is-${a.key}" data-cc-part="frame">${ic(ADM_ICON[a.key], 'wb-i-xs')}<b>${esc(a.label)}</b>${a.from ? `<small>${a.from}</small>` : ''}</p>`;

  /* ============================================================ 27 review */
  /** The bindings with no current finding, by the frame's own derivation (CC4, CC5): each kind is a reason to wait. */
  function blockers(comp, bst) {
    const by = (state) => comp.candidate.bindings.filter((b) => bst[b.id].state === state);
    return { stale: by('stale'), unchecked: by('unchecked'), 'not-published': by('not-published'), unavailable: by('unavailable') };
  }
  /** What made the candidate's newest revision (its trail, CC6): "the re-pin of c2, Nov 10, 08:14 UTC". */
  function lastChange(comp) {
    const r = D.trail(compKey(comp.id)).find((x) => x.revision === comp.candidate.revision);
    if (!r) return '';
    const what = { repin: 'the re-pin of', place: 'placing', bind: 'binding', unbind: 'removing', remove: 'removing' }[r.intent];
    return `${what && r.subject ? `${esc(what)} <code>${esc(r.subject)}</code>, ` : ''}${time(r.at)}`;
  }

  /**
   * The review: the candidate exactly as it would be proposed, at its digest (CC10). The candidate and the check kept
   * about it; each capability at its exact revision; each binding with the estate's finding for the candidate as it
   * stands, through its view; what the estate said about the whole; what blocks and why; the layout, named as not part
   * of it (CC2). o.act draws the act beside it: 'ready' (27), 'waiting' or 'refused' (28); o.admission 'not-declared'.
   */
  function reviewDoc(comp, o = {}) {
    const cand = comp.candidate;
    const S = K.status;
    const check = comp.check || null;
    const current = !!check && check.candidateDigest === cand.digest;
    const bst = CC.bindingStates(comp, { checkState: o.checkState });
    const dst = CC.declStates(comp, { catalog: o.catalog });
    const bl = blockers(comp, bst);
    const waiting = Object.values(bl).flat();
    const blocked = !current || waiting.length > 0;
    const notPub = o.checkState === 'not-published';
    const cardOf = (id) => cand.cards.find((c) => c.id === id);

    // the candidate, and the check kept about it
    const checkRow = check
      ? `<dd class="${current ? '' : 'is-stale'}"><span class="wb-pm-line">${ic(current ? 'check-ask' : 'stale', 'wb-i-xs')}<span>${fill(esc(S.checked), { time: time(check.readAt) })} · ${esc(CC.whoRead(check.readBy, check.readByName))} · ${esc(current ? fill(S.current, { revision: check.candidateRevision }) : fill(S.stale, { revision: check.candidateRevision, now: cand.revision }))}</span></span><span class="wb-pm-line wb-pm-sub">Answer ${shortDigest(check.answerDigest, 'answer digest')}</span></dd>`
      : `<dd data-cc-part="absence"><span class="wb-pm-line">${ic(notPub ? 'gap' : 'bind-unchecked', 'wb-i-xs')}<span>${esc(notPub ? S.notPublished : S.unchecked)}</span></span></dd>`;
    const graph = current && check.answer.graph ? check.answer.graph.identity : null;
    const nothing = notPub ? 'Not published' : check ? `Answered for r${check.candidateRevision}, so stale` : 'Not answered';
    const candidate = `<section class="wb-pm-card wb-pm-cand" aria-labelledby="pm-cand-h" data-cc-part="frame">
      <h3 class="wb-pm-h3" id="pm-cand-h">${ic('meaning', 'wb-i-xs')}The candidate</h3>
      <dl class="wb-pm-kv">
        <div><dt>Candidate</dt><dd><b>r${cand.revision}</b>${whole(cand.digest, 'candidate digest')}</dd></div>
        <div><dt>Contains</dt><dd>${count(cand.cards.length, 'capability', 'capabilities')} · ${count(cand.bindings.length, 'binding', 'bindings')}</dd></div>
        <div><dt>Check</dt>${checkRow}</div>
        <div><dt>Admissible</dt><dd>${current ? esc(check.answer.admissible ? S.admissible : S.notAdmissible) : `<span class="wb-muted">${esc(nothing)}</span>`}</dd></div>
        <div><dt>Graph identity</dt><dd>${graph ? `${whole(graph, 'graph identity')}<span class="wb-pm-sub">As answered, for r${check.candidateRevision}</span>` : `<span class="wb-muted">${esc(notPub ? nothing : check && !current && check.answer.graph ? nothing : `Not answered for r${cand.revision}`)}</span>`}</dd></div>
      </dl></section>`;

    // what blocks a proposal, and why (CC10: the service refuses to propose while any finding is missing or stale)
    let blocks = '';
    if (blocked || o.admission === 'not-declared') {
      const ids = (list) => list.map((b) => `<code>${esc(b.id)}</code>`).join(' ');
      const items = [];
      if (bl.stale.length) items.push(`<li>${CC.factBinding('stale')}<div><p>${ids(bl.stale)}: made for r${check.candidateRevision}. The candidate is at r${cand.revision} since ${lastChange(comp)}.</p></div></li>`);
      if (bl.unchecked.length) items.push(`<li>${CC.factBinding('unchecked')}<div><p>${ids(bl.unchecked)}: the estate has not judged ${bl.unchecked.length === 1 ? 'it' : 'them'} as the candidate stands.</p></div></li>`);
      if (bl.unavailable.length) items.push(`<li>${CC.factBinding('unavailable')}<div><p>${ids(bl.unavailable)}: ${esc(K.binding.text.unavailable)}</p></div></li>`);
      if (bl['not-published'].length) items.push(`<li>${CC.factBinding('not-published')}<div><p>${ids(bl['not-published'])}: no check is published to this consumer yet (U31), so the estate has judged none of them.</p></div></li>`);
      if (o.admission === 'not-declared') items.push(`<li><span class="wb-fact wb-pm-nd" data-cc-part="absence">${ic('gap', 'wb-i-xs')}Not declared</span><div><p>The estate declares no capability that plans an admission yet (U35), so proposing for admission is not offered.</p></div></li>`);
      blocks = `<section class="wb-pm-card wb-pm-blocks" aria-labelledby="pm-bl-h" data-cc-part="frame">
        <h3 class="wb-pm-h3" id="pm-bl-h">${ic('lock', 'wb-i-xs')}What blocks a proposal</h3>
        <ul class="wb-pm-bl">${items.join('')}</ul>
        <p class="wb-pm-why">A proposal carries the digest of a current check, so every binding needs the estate’s finding for the candidate as it stands. ${notPub ? 'Until a check is published, nothing can be proposed.' : 'Check now asks the estate; it runs nothing.'}</p>
        ${notPub ? '' : `<form class="wb-form" method="post" action="#" data-intent="check"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${CC.href('review')}">${ic('refresh', 'wb-i-sm')}${esc(S.checkNow)}</a></form>`}
      </section>`;
    }

    // each capability, at its exact revision (CC3): the digest the card pins, as read; its declaration now (fact 2)
    const caps = cand.cards.map((c) => {
      const cap = c.capability;
      const decl = CC.cap(cap.capabilityId, cap.definitionDigest);
      return `<li class="wb-pm-cap" data-cc-part="declaration">
        <span class="wb-pm-ico" aria-hidden="true">${ic('card', 'wb-i-sm')}</span>
        <div class="wb-pm-cap-main">
          <div class="wb-pm-cap-h"><b>${esc(CC.capName(cap))}</b><code class="wb-pm-cid">${esc(c.id)}</code></div>
          <code class="wb-pm-capid">${esc(cap.capabilityId)}</code>
          <span class="wb-pm-meta"><span>${ic('revision', 'wb-i-xs')}${shortDigest(cap.definitionDigest, 'definition digest')}</span><span><code class="wb-pm-ns">${esc(cap.namespaceId)}</code></span>${decl && decl.declaredAt ? `<span>Declared ${time(decl.declaredAt)}</span>` : ''}<span>Read ${time(cap.readAt)} · ${esc(CC.whoRead(cap.readBy))}</span></span>
        </div>
        ${CC.factDecl(dst[c.id])}
      </li>`;
    }).join('');

    // each binding, with its finding: the frame's fact, the code as the finding's view names it, the record one step away
    const endHtml = (e) => { const c = cardOf(e.card); return `<span class="wb-pm-end"><b>${esc(c ? CC.capName(c.capability) : e.card)}</b><code>${esc(e.contractId)}</code></span>`; };
    const binds = cand.bindings.map((b) => {
      const s = bst[b.id];
      const body = s.check
        ? CC.finding(s.check, b.id, { composition: comp, remedies: false, id: `pm-f-${b.id}` })
        : CC.absence({ icon: s.state === 'not-published' ? 'gap' : 'bind-unchecked', title: K.binding[s.state], text: K.binding.text[s.state] });
      return `<li class="wb-pm-bind"><details class="wb-pm-bd"${o.open === b.id ? ' open' : ''}>
        <summary><code class="wb-pm-cid">${esc(b.id)}</code><span class="wb-pm-ends">${endHtml(b.from)}${ic('arrow-right', 'wb-i-xs wb-pm-arrow')}${endHtml(b.to)}</span><span class="wb-pm-bd-facts">${CC.factBinding(s)}${s.state === 'checked' ? chip(statusOf(s.finding)) : ''}</span>${ic('chev-down', 'wb-i-xs wb-pm-chev')}</summary>
        <div class="wb-pm-bd-body">${body}</div></details></li>`;
    }).join('');

    // what the estate said about the whole candidate, through each record's view
    const findings = current ? check.answer.findings : [];
    const about = !check
      ? CC.absence({ icon: notPub ? 'gap' : 'bind-unchecked', title: notPub ? S.notPublished : S.unchecked, text: notPub ? 'Once a check is published, what the estate says about the whole candidate is shown here, through its view.' : 'Check now asks the estate about the candidate as it stands.' })
      : !current ? CC.absence({ icon: 'stale', title: `Answered for r${check.candidateRevision}, so stale`, text: `What the estate said about the whole was for an earlier revision. It is shown here again once the estate answers for r${cand.revision}.`, tone: 'warn' })
      : findings.length ? findings.map((f, i) => CC.view(f, { id: `pm-w${i}`, label: 'About the whole candidate' })).join('')
      : CC.absence({ icon: 'finding', title: 'The estate said nothing about the whole candidate', text: 'Its answer named no finding beyond the bindings.' });

    const apart = `<section class="wb-pm-apart" aria-labelledby="pm-lay-h" data-cc-part="frame"><span class="wb-pm-ico" aria-hidden="true">${ic('layout', 'wb-i-sm')}</span>
      <div><h3 id="pm-lay-h">Not part of it: the layout, r${comp.layout.revision}</h3><p>Where the cards sit and which are expanded. No check, projection or promotion reads it, so moving a card after this review changes nothing here.</p></div></section>`;

    const main = `<div class="wb-pm-main">
      ${candidate}${blocks}
      <section class="wb-pm-sec" aria-labelledby="pm-caps-h"><div class="wb-pm-sech"><h3 class="wb-pm-h3" id="pm-caps-h">${ic('card', 'wb-i-xs')}Each capability, at its exact revision</h3><span>${cand.cards.length}</span></div><ul class="wb-pm-caps">${caps}</ul>
        <p class="wb-pm-foot">${ic('clock', 'wb-i-xs')}<span>Declarations compared with the catalog as read ${time((o.catalog || CC.catalogAt(comp.updatedAt)).readAt)} · your read</span></p></section>
      <section class="wb-pm-sec" aria-labelledby="pm-binds-h"><div class="wb-pm-sech"><h3 class="wb-pm-h3" id="pm-binds-h">${ic('binding', 'wb-i-xs')}Each binding, with its finding</h3><span>${cand.bindings.length}</span></div>${cand.bindings.length ? `<ul class="wb-pm-binds">${binds}</ul>` : CC.absence({ icon: 'binding', title: 'No bindings', text: 'The candidate binds nothing to anything.' })}</section>
      <section class="wb-pm-sec" aria-labelledby="pm-whole-h"><div class="wb-pm-sech"><h3 class="wb-pm-h3" id="pm-whole-h">${ic('finding', 'wb-i-xs')}About the whole candidate</h3></div><div class="wb-pm-whole-list">${about}</div></section>
      ${apart}
    </div>`;
    const act = actPanel(comp, { current, blocked, notDeclared: o.admission === 'not-declared', act: o.act || 'ready' });
    return `<div class="wb-pm-doc">
      <header class="wb-pm-head"><p class="wb-kicker">${ic('checklist', 'wb-i-xs')}Candidate r${cand.revision}</p><h2>Review before admission</h2>
        <p class="wb-lede">Exactly what you would propose: the candidate at its digest, each capability at its exact revision, and each binding with the estate’s finding for the candidate as it stands. Its layout is not part of it.</p></header>
      <div class="wb-pm-grid">${main}<aside class="wb-pm-aside" aria-labelledby="pm-act-h">${act}</aside></div>
      ${sample()}
    </div>`;
  }

  /** The act beside the review (CC10): Propose for admission, a declared action proposed into this conversation (CD10). */
  function actPanel(comp, o) {
    const cand = comp.candidate;
    const check = comp.check;
    const t4 = D.turns.T4;
    const head = `<div class="wb-pm-act-h"><span class="wb-pm-act-ico" aria-hidden="true">${ic('admission', 'wb-i-sm')}</span><div><h3 id="pm-act-h">Propose for admission</h3><span>The estate’s change lifecycle</span></div></div>`;
    const kv = `<dl class="wb-pm-kv wb-pm-kv-sm">
      <div><dt>Candidate</dt><dd>r${cand.revision} ${shortDigest(cand.digest, 'candidate digest')}</dd></div>
      <div><dt>Check</dt><dd>${check && o.current ? shortDigest(check.answerDigest, 'check digest') : '<span class="wb-muted">None current</span>'}</dd></div>
      <div><dt>As</dt><dd>${esc(D.me.name)} <span class="wb-muted">· SideFX session</span></dd></div>
    </dl>`;
    const next = `<div class="wb-pm-next"><p class="wb-pm-h3">Then each step is the estate’s</p><ol>${STAGES.map((k) => `<li>${ic(STAGE_ICON[k], 'wb-i-xs')}<span>${esc(P.stages[k])}</span>${k === 'clear' ? '<small>by you</small>' : ''}</li>`).join('')}</ol></div>`;
    const button = (on) => (on
      ? `<form class="wb-form" method="post" action="#" data-intent="propose"><input type="hidden" name="act" value="propose-admission"><a class="wb-btn wb-btn-primary wb-pm-go" href="${CC.href('promote-approve')}">${ic('admission', 'wb-i-sm')}Propose for admission</a></form>`
      : `<span class="wb-btn wb-btn-primary wb-pm-go" aria-disabled="true">${ic('lock', 'wb-i-sm')}Propose for admission</span>`);
    let body;
    if (o.act === 'waiting') {
      body = `${admissionFact(admission(t4, 'ready'))}<p class="wb-pm-say">Its card is in this composition’s conversation, beside this review: the candidate’s digest, the check’s digest, and as whom. Nothing runs until you approve it there.</p>${next}`;
    } else if (o.act === 'refused') {
      const r = D.variants.refusals.admission;
      body = `${admissionFact(admission(t4, 'refused'))}${CC.note('danger', 'x', `<p>The estate refused the approval. Nothing ran, and the composition is unchanged: still a draft.</p><p class="wb-note-sub"><code>status ${esc(r.status)}</code> <code>code ${esc(r.code)}</code></p>`)}<p class="wb-pm-say">Who may admit an assembly is the estate’s to say. The refusal is kept with its turn in this composition’s conversation.</p>`;
    } else if (o.notDeclared) {
      body = CC.absence({ icon: 'gap', title: 'Not declared', text: 'The estate declares no capability that plans an admission yet (U35). Proposing for admission is offered here once it does.' });
    } else if (o.blocked) {
      body = `<p class="wb-pm-held">${ic('lock', 'wb-i-xs')}<span>Not yet: every binding needs a finding for r${cand.revision}. See what blocks it.</span></p>${button(false)}${next}`;
    } else {
      body = `<p class="wb-pm-clear">${ic('check-ask', 'wb-i-xs')}<span>Every binding has the estate’s finding for r${cand.revision}, as it stands.</span></p>${button(true)}<p class="wb-pm-say">Creates a turn in this composition’s conversation, waiting for your approval. Nothing runs until you approve it, and who may admit an assembly is the estate’s to say.</p>${next}`;
    }
    return `<section class="wb-pm-act" data-cc-part="frame">${head}${kv}${body}</section>`;
  }

  CC.screen('review', {
    variants: [['stale', 'Stale: the check was for r8'], ['today', 'Today: no check published, no admission declared']],
    render(ctx) {
      const v = ctx.variant;
      const comp = v === 'stale' ? D.composition('C1', { revision: 9, check: 'K5' }) : v === 'today' ? D.composition('C1', { revision: 9, check: null }) : D.composition('C1', { revision: 9 });
      const checkState = v === 'today' ? 'not-published' : undefined;
      return CC.page({
        composition: comp, mode: 'review', catalog: null, docLabel: 'Review before admission',
        doc: reviewDoc(comp, { catalog: D.catalog.tue, checkState, admission: v === 'today' ? 'not-declared' : undefined, open: v ? undefined : 'b3' }),
        status: { checkState, ...(v === 'today' ? { checkNow: false } : {}) },
      });
    },
  });

  /* =================================================== 28 promote-approve */
  /** The act's turn in the composition's conversation (CD10): a declared action, approved on its card or refused. */
  function actTurn(refused) {
    const t = D.turns.T4;
    const card = CC.approval({ kind: 'action', action: t.action, about: { label: `The review of candidate r${t.candidateRevision}`, href: CC.href('review') }, approveHref: CC.href('promotion'), ...(refused ? { refused: D.variants.refusals.admission } : {}) });
    return CC.turn(CC.turnNet(refused ? t.approvedAt : t.createdAt, card, { head: 'Proposed action' }), refused ? 'refused' : 'ready', 'turn-T4');
  }
  CC.screen('promote-approve', {
    variants: [['refused', 'Refused, with its code']],
    render(ctx) {
      const refused = ctx.variant === 'refused';
      const comp = D.composition('C1', { revision: 9 });
      return CC.page({
        composition: comp, mode: 'review', catalog: null, docLabel: 'Review before admission',
        doc: reviewDoc(comp, { catalog: D.catalog.tue, act: refused ? 'refused' : 'waiting' }),
        ov3: { turns: actTurn(refused), scroll: 'top' },
      });
    },
  });

  /* ========================================================= 29 promotion */
  /** The flight at a moment: each step's state as the flight's events say it, and its record once answered. */
  function flightAt(v) {
    const run = D.runs.PM1;
    const at = v ? D.variants.promotion[v] : null;
    const steps = run.steps.map((s) => {
      const state = at ? at.steps[s.key] : s.state;
      const since = at && at.since ? at.since[s.key] : undefined;
      if (state === 'unknown') return { ...s, ...D.variants.uncertainStep, state, record: undefined, since };
      return state === 'done' ? { ...s, state } : { ...s, state, since, record: undefined, at: undefined };
    });
    return { run, steps, at };
  }
  const STATE_TINT = { done: 'wb-tint-1', running: 'wb-tint-0', waiting: 'wb-tint-2', unknown: 'wb-tint-2', pending: 'wb-tint-more' };
  const checkNow = (href) => `<form class="wb-form wb-pm-check" method="get" action="#"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${esc(href)}">${ic('refresh', 'wb-i-sm')}Check now</a><span class="wb-muted">A read: it runs nothing</span></form>`;
  /** The lifecycle at a glance: one node per step, each linking to its record below. */
  const chain = (f) => `<ol class="wb-pm-chain" aria-label="The change, step by step" data-cc-part="frame">${f.steps.map((s, i) => `<li class="wb-pm-cn is-${s.state}"><a href="#wb-pm-step-${s.key}"><span class="wb-pm-node" aria-hidden="true">${s.state === 'done' ? ic('check', 'wb-i-xs') : s.state === 'unknown' ? '?' : i + 1}</span><b>${esc(P.stages[s.key])}</b><span>${s.state === 'done' ? clock(s.at) : esc(P.states[s.state])}</span></a></li>`).join('')}</ol>`;
  /** One step: what the estate answered, through the record's view; or, before it answers, its state as followed. */
  function stepRow(s, i, f) {
    const state = s.state;
    const tag = state === 'done' ? chip(statusOf(s.record)) : `<span class="wb-pm-st is-${state}">${state === 'running' ? '<span class="wb-pulse wb-busy" aria-hidden="true"></span>' : state === 'unknown' ? ic('alert', 'wb-i-xs') : state === 'waiting' ? ic('clock', 'wb-i-xs') : ''}${esc(P.states[state])}</span>`;
    const headIn = `<span class="wb-pm-step-n">${i + 1}</span><b>${esc(P.stages[s.key])}</b><code>${esc(s.capabilityId)}</code>${tag}${state === 'done' ? `<span class="wb-pm-step-t">${time(s.at)}</span>${ic('chev-down', 'wb-i-xs wb-pm-chev')}` : ''}`;
    let head = `<div class="wb-pm-step-h">${headIn}</div>`;
    let body = '';
    if (state === 'done') {
      // its record, one step away: open once the change has closed, folded while a later step is followed
      const t = s.turnId ? turnById(s.turnId) : null;
      head = '';
      body = `<details class="wb-pm-stepd"${f.at ? '' : ' open'}><summary class="wb-pm-step-h">${headIn}</summary><div class="wb-pm-stepd-b">${t ? `<p class="wb-pm-by">${ic('chat', 'wb-i-xs')}<span>By you: approved on its card in this composition’s conversation, ${time(t.approvedAt)}.</span></p>` : ''}${CC.view(s.record, { id: `pm-rec-${s.key}`, label: P.stages[s.key] })}</div></details>`;
    } else if (state === 'running') {
      body = `<div class="wb-live wb-pm-live"><span class="wb-pulse wb-busy" aria-hidden="true"></span><b>Following the flight’s events</b>${f.at && f.at.lastEvent ? `<span>Last event ${time(f.at.lastEvent)}</span>` : ''}${s.since ? `<span>Started ${time(s.since)}</span>` : ''}</div>${checkNow(CC.href('promotion'))}`;
    } else if (state === 'waiting') {
      const plan = f.steps.find((x) => x.key === 'record').record;
      body = `<div class="wb-pm-yours" data-cc-part="frame"><span class="wb-pm-ico" aria-hidden="true">${ic('key', 'wb-i-sm')}</span><div><b>The clearance is yours</b><p><code>${esc(s.capabilityId)}</code> waits on its card in this composition’s conversation: plan revision ${esc(plan.planRevision)}, its digest and your statement, exactly as they will be sent. Nothing is flown until you approve it.</p></div></div>`;
    } else if (state === 'unknown') {
      body = `${CC.note('warn', 'alert', `<p><b>Its effect is not established</b></p><p class="wb-note-sub">The flight’s events stopped saying at ${time(s.at)} (<code>${esc(s.uncertain.reason)}</code>). Whether <code>${esc(s.capabilityId)}</code> declared the assembly’s revision is not known, and nothing here says it did. Check now reads the flight again. Nothing is retried.</p>`)}${checkNow(CC.href('promotion'))}`;
    }
    return `<li class="wb-lin-row wb-pm-step is-${state} ${STATE_TINT[state]}" id="wb-pm-step-${s.key}" tabindex="-1"><span class="wb-lin-ico" aria-hidden="true">${ic(STAGE_ICON[s.key], 'wb-i-sm')}</span><div class="wb-pm-step-b">${head}${body}</div></li>`;
  }
  /** What the closure answered: the assembly's identity (U35); before it, or when a step is uncertain, an absence. */
  function outcome(f, v) {
    const asm = f.run.assembly;
    if (!v && asm) {
      return `<section class="wb-pm-out" aria-labelledby="pm-out-h"><h3 class="wb-pm-h3" id="pm-out-h">${ic('assembly', 'wb-i-xs')}The assembly, as answered after the closure</h3>
        <div class="wb-asm" data-cc-part="declaration"><span class="wb-asm-ico">${ic('assembly')}</span>
          <div class="wb-asm-main"><b><a href="${CC.href('assembly')}">${esc(asm.name)}</a></b>
            <span class="wb-asm-meta"><span>Revision ${esc(asm.revision)} <code title="${esc(asm.digest)}">${esc(short(asm.digest))}</code></span><span>Graph identity <code title="${esc(asm.graphIdentity)}">${esc(short(asm.graphIdentity))}</code></span><span>Answered ${time(asm.answeredAt)}</span></span></div>
          <span class="wb-tag wb-asm-tag">${ic('admission', 'wb-i-xs')}Admitted</span></div>
        <p class="wb-pm-say">Your composition stays yours, a draft at r${D.turns.T4.candidateRevision}. The assembly is the estate’s: it opens read-only, and changing it derives a composition from its revision.</p></section>`;
    }
    if (v === 'uncertain') return `<div class="wb-pm-out">${CC.absence({ icon: 'assembly', title: 'Whether an assembly was admitted is not established', text: 'The flight answers the assembly’s identity and revision after its closure. Until the closure answers, nothing here says one was admitted.', tone: 'warn' })}</div>`;
    return `<div class="wb-pm-out">${CC.absence({ icon: 'assembly', title: 'No assembly yet', text: 'The flight answers the assembly’s identity and revision after its closure.' })}</div>`;
  }
  /** The change, followed (CC10): the estate's change lifecycle, each step as answered, each record through its view. */
  function flightDoc(f, v) {
    const run = f.run;
    const t4 = D.turns.T4;
    const plan = f.steps.find((s) => s.key === 'record').record;
    const phase = !v ? 'completed' : v === 'clearance' ? 'ready' : v === 'progress' ? 'running' : 'uncertain';
    return `<div class="wb-pm-doc wb-pm-flight">
      <header class="wb-pm-head"><p class="wb-kicker">${ic('flight', 'wb-i-xs')}The estate’s change lifecycle</p>
        <div class="wb-pm-titlerow"><h2>The change, followed</h2>${CC.phasePill(phase)}</div>
        <p class="wb-lede">You proposed candidate r${t4.candidateRevision} for admission and approved its card. From there each step is the estate’s, followed as it answers: the flight plan recorded, reviewed, cleared by you, flown and closed. Each record is drawn through its own view.</p>
        ${admissionFact(admission(t4, 'approved', f))}</header>
      ${chain(f)}
      <ol class="wb-lin wb-pm-steps">${f.steps.map((s, i) => stepRow(s, i, f)).join('')}</ol>
      ${outcome(f, v)}
      <section class="wb-pm-rcpt" aria-labelledby="pm-rc-h" data-cc-part="frame"><h3 class="wb-pm-h3" id="pm-rc-h">${ic('receipt', 'wb-i-xs')}Held to</h3>
        <div class="wb-receipts">${rc('receipt', 'Run', run.runId)}${rc('meaning', `Candidate r${t4.candidateRevision}`, run.candidateDigest)}${rc('check-ask', 'Check', run.checkDigest)}${plan ? rc('statement', 'Plan', plan.planDigest) : ''}</div></section>
      ${sample()}
    </div>`;
  }
  /** Screen 29's clearance moment: the conversation holds the running act and approve-flight-plan's card (7.6). */
  function clearanceTurns(f) {
    const t4 = D.turns.T4;
    const t7 = D.turns.T7;
    const steps = f.steps.map((s) => ({ label: P.stages[s.key], capability: s.capabilityId, state: s.state === 'waiting' ? 'pending' : s.state, message: s.state === 'waiting' ? P.states.waiting : undefined }));
    const run = CC.runCard({ phase: 'running', title: 'The action is running', icon: 'bolt', runId: f.run.runId, steps, lastEvent: f.at.lastEvent, approvedAt: t4.approvedAt });
    const plan = f.steps.find((s) => s.key === 'record').record;
    const card = CC.approval({ kind: 'action', action: t7.action, about: { label: `Plan revision ${plan.planRevision}, as recorded`, href: '#wb-pm-step-record' }, approveHref: CC.href('promotion', 'progress') });
    return CC.turn(CC.turnNet(t4.admittedAt, run, { head: 'Proposed action', busy: true }), 'running', 'turn-T4') + CC.turn(CC.turnNet(t7.createdAt, card, { head: 'Proposed action' }), 'ready', 'turn-T7');
  }
  CC.screen('promotion', {
    variants: [['clearance', 'Waiting for you: clear the plan'], ['progress', 'In progress: being flown'], ['uncertain', 'An uncertain step']],
    render(ctx) {
      const v = ['clearance', 'progress', 'uncertain'].includes(ctx.variant) ? ctx.variant : undefined;
      const f = flightAt(v);
      const comp = D.composition('C1', { revision: 9 });
      return CC.page({
        composition: comp, mode: 'review', catalog: null, docLabel: 'The change, followed',
        doc: flightDoc(f, v),
        ...(v === 'clearance' ? { ov3: { turns: clearanceTurns(f) } } : {}),
      });
    },
  });

  /* ========================================================== 30 assembly */
  /** An admitted assembly's own facts beside its read-only canvas (CC11): identity as answered, how it was admitted,
   *  its circuits and bindings, and the compositions derived from it. */
  function assemblyPanel(asm, subject, dst, catalog) {
    const cand = subject.candidate;
    const cardOf = (id) => cand.cards.find((c) => c.id === id);
    const from = D.compositions[compKey(asm.admittedFrom.composition)];
    const circuits = cand.cards.map((c) => `<li class="wb-pm-circ" data-cc-part="declaration"><div class="wb-pm-circ-m"><b>${esc(CC.capName(c.capability))}</b><code>${esc(c.capability.capabilityId)}</code><span class="wb-pm-meta"><span>${ic('revision', 'wb-i-xs')}${shortDigest(c.capability.definitionDigest, 'definition digest')}</span></span></div>${CC.factDecl(dst[c.id])}</li>`).join('');
    const end = (e) => { const c = cardOf(e.card); return `<span class="wb-pm-end"><b>${esc(c ? CC.capName(c.capability) : e.card)}</b><code>${esc(e.contractId)}</code></span>`; };
    const bindings = cand.bindings.map((b) => `<li class="wb-pm-abind"><code class="wb-pm-cid">${esc(b.id)}</code><span class="wb-pm-ends">${end(b.from)}${ic('arrow-right', 'wb-i-xs wb-pm-arrow')}${end(b.to)}</span></li>`).join('');
    const newer = cand.cards.filter((c) => dst[c.id] === 'newer');
    const derived = asm.derived.map((id) => D.composition(compKey(id))).map((c) => `<li class="wb-pm-derived"><a href="${CC.href('difference')}"><span class="wb-pm-ico" aria-hidden="true">${ic('derive', 'wb-i-sm')}</span><span class="wb-pm-dv"><b>${esc(c.title)}</b><span>r${c.candidate.revision} <code title="${esc(c.candidate.digest)}">${esc(short(c.candidate.digest))}</code> · derived ${time(c.createdAt)}</span><span>Updated ${time(c.updatedAt)}</span></span>${ic('chev-right', 'wb-i-xs wb-pm-go-i')}</a></li>`).join('');
    return `<div class="wb-cc-section" data-cc-part="declaration"><h3 class="wb-cc-h">${ic('assembly', 'wb-i-xs')}Identity, as answered</h3>
        <dl class="wb-cc-kv"><div><dt>Name</dt><dd>${esc(asm.name)}</dd></div><div><dt>Revision</dt><dd>${esc(asm.revision)}</dd></div>
          <div><dt>Digest</dt><dd>${whole(asm.digest, 'assembly digest')}</dd></div><div><dt>Graph identity</dt><dd>${whole(asm.graphIdentity, 'graph identity')}</dd></div>
          <div><dt>Id</dt><dd><code>${esc(asm.id)}</code></dd></div><div><dt>Read</dt><dd>${time(asm.readAt)} · ${esc(CC.whoRead(asm.readBy, asm.readByName))}</dd></div></dl></div>
      <div class="wb-cc-section"><h3 class="wb-cc-h">${ic('admission', 'wb-i-xs')}How it was admitted</h3>
        <p class="wb-pm-say">Through the estate’s change lifecycle, closed ${time(asm.admittedAt)}. Proposed from your composition ${esc(from ? from.title : '')} at r${esc(asm.admittedFrom.revision)}.</p>
        <div class="wb-pm-rcs">${rc('meaning', `Candidate r${asm.admittedFrom.revision}`, asm.admittedFrom.digest)}<a class="wb-btn wb-btn-ghost wb-btn-sm" href="${CC.href('promotion')}">${ic('flight', 'wb-i-sm')}The change, followed</a></div></div>
      <div class="wb-cc-section"><h3 class="wb-cc-h">${ic('card', 'wb-i-xs')}Its capability circuits <span class="wb-pm-n">${cand.cards.length}</span></h3><ul class="wb-pm-circs">${circuits}</ul>
        <p class="wb-pm-foot">${ic('clock', 'wb-i-xs')}<span>Compared with the catalog as read ${time(catalog.readAt)} · your read</span></p>
        ${newer.length ? CC.note('warn', 'decl-newer', `<p>The estate declares a newer revision of ${newer.map((c) => `<b>${esc(CC.capName(c.capability))}</b>`).join(', ')} than this assembly pins.</p><p class="wb-note-sub">An assembly is never edited: to take it, change it, and propose the composition for admission.</p>`) : ''}</div>
      <div class="wb-cc-section"><h3 class="wb-cc-h">${ic('binding', 'wb-i-xs')}Its bindings <span class="wb-pm-n">${cand.bindings.length}</span></h3><ul class="wb-pm-abinds">${bindings}</ul>
        <p class="wb-pm-foot">${ic('info', 'wb-i-xs')}<span>Drawn plainly: an admitted assembly’s bindings are the estate’s, not claims.</span></p></div>
      <div class="wb-cc-section"><h3 class="wb-cc-h">${ic('derive', 'wb-i-xs')}Compositions derived from it <span class="wb-pm-n">${asm.derived.length}</span></h3>
        ${asm.derived.length ? `<ul class="wb-pm-deriveds">${derived}</ul>` : `<div class="wb-empty wb-pm-empty" data-cc-part="absence">${ic('derive', 'wb-i-sm')}<b>None yet</b><span>Change it derives a composition from revision ${esc(asm.revision)}: yours to change, then to propose for admission as its next revision.</span></div>`}</div>
      ${sample()}`;
  }
  /** The banner over the read-only canvas: what it is, and the one way to change it (CD11). */
  const readOnly = (asm) => `<div class="wb-pm-ro" data-cc-part="frame"><span class="wb-pm-ico" aria-hidden="true">${ic('lock', 'wb-i-sm')}</span>
    <b class="wb-pm-ro-b">Read-only: the estate’s, admitted at revision ${esc(asm.revision)}</b><span class="wb-pm-ro-s">An assembly is never edited here. Changing it derives a composition from this revision; the assembly stays as admitted.</span>
    <form class="wb-form wb-inline-form wb-pm-ro-act" method="post" action="#" data-intent="derive"><input type="hidden" name="assembly" value="${esc(asm.id)}"><input type="hidden" name="revision" value="${esc(asm.revision)}"><a class="wb-btn wb-btn-primary wb-btn-sm" href="${CC.href('difference', 'none')}">${ic('derive', 'wb-i-sm')}Change it</a></form></div>`;
  /** Today's truth (7.2): no read of assemblies is published to this consumer (U30), so the page answers "not published". */
  function assemblyToday(asm) {
    return CC.shell({
      top: `${CC.crumb(CC.href('compositions'), 'canvas', K.rail)}${CC.pageTitle('assembly', 'Assembly')}`,
      body: `<div class="wb-page"><div class="wb-page-head"><div><p class="wb-kicker">${ic('assembly', 'wb-i-xs')}Admitted assembly</p><h1>This assembly can’t be read here yet</h1>
          <p class="wb-lede">The estate keeps its admitted assemblies and publishes no read of them to this consumer yet. Once it does, this page draws one read-only: its revision, digest and graph identity, its circuits and bindings, and the compositions derived from it.</p></div></div>
        ${CC.absence({ icon: 'gap', title: 'Not published to the workbench yet', text: `Asked for assembly ${asm.id}. Nothing is drawn from memory or guessed: without the estate’s read there is no canvas, no revision and no Change it (U30).` })}
        <div class="wb-section-h"><h2>Meanwhile</h2></div>
        <div class="wb-row"><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${CC.href('compositions')}">${ic('canvas', 'wb-i-sm')}Your compositions</a></div>
        ${sample()}</div>`,
    });
  }
  CC.screen('assembly', {
    variants: [['fresh', 'Just admitted: nothing derived yet'], ['today', 'Today: no assembly read is published']],
    render(ctx) {
      if (ctx.variant === 'today') return assemblyToday(D.assemblies.A1);
      const asm = ctx.variant === 'fresh' ? D.variants.assemblyFresh : D.assemblies.A1;
      const catalog = ctx.variant === 'fresh' ? D.catalog.tue : D.catalog.thu;
      const subject = CC.assemblySubject(asm);
      const dst = CC.declStates(subject, { catalog });
      return CC.page({
        composition: subject, readonly: true, assembly: asm,
        top: `${CC.crumb(CC.href('compositions'), 'canvas', K.rail)}<h1 class="wb-tb-title"><span class="wb-t">${esc(asm.name)}</span></h1><span class="wb-tag wb-tag-indigo wb-pm-rev">Revision ${esc(asm.revision)}</span>`,
        canvas: { facts: false, catalog },
        banner: readOnly(asm),
        inspector: { title: 'Assembly', kicker: `Admitted · read-only · revision ${esc(asm.revision)}`, icon: 'assembly', body: assemblyPanel(asm, subject, dst, catalog) },
      });
    },
  });

  /* ======================================================== 31 difference */
  /** A tag on the canvas for a change the difference names, centered at (x, y): neutral, never a verdict's tone. */
  const svgTag = (x, y, icon, label) => {
    const w = Math.round(label.length * 6.1 + 30);
    return `<g class="wb-pm-dtag" transform="translate(${Math.round(x)} ${Math.round(y)})"><rect x="${-w / 2}" y="-10" width="${w}" height="20" rx="10"></rect><use class="wb-cv-ico" href="#i-${icon}" x="${-w / 2 + 7}" y="-6" width="12" height="12"></use><text x="${-w / 2 + 23}" y="4">${esc(label)}</text></g>`;
  };
  // The difference over the canvas (o.pmDiff: CC.diff's answer): a halo on each card added or re-pinned, and each binding
  // added traced and tagged. Geometry from CC.geometry; no tone: the difference judges nothing (CC11).
  CC.overlay('pm-diff', (geo, o) => {
    const d = o.pmDiff;
    if (!d) return '';
    const halo = (b, cls) => `<rect class="wb-pm-halo ${cls}" x="${b.x - 8}" y="${b.y - 8}" width="${b.w + 16}" height="${b.h + 16}" rx="18"></rect>`;
    let s = '';
    for (const c of d.cards.added) if (geo.cards[c.id]) s += halo(geo.cards[c.id], 'is-added');
    for (const r of d.cards.repinned) if (geo.cards[r.card.id]) s += halo(geo.cards[r.card.id], 'is-repinned');
    for (const b of d.bindings.added) { const w = geo.wires[b.id]; if (w) s += `<path class="wb-pm-dwire" d="${w.d}"></path>${svgTag(w.mx, w.my + 25, 'plus', 'Added')}`; }
    return `<g class="wb-pm-diff">${s}</g>`;
  });
  /** What differs, by identity (CC11): meaning (cards, bindings) and layout apart (CC2). It judges nothing. */
  function differencePanel(comp, basis, asm, diff) {
    const cand = comp.candidate;
    const name = (c) => esc(CC.capName(c.capability));
    const cardOf = (id) => cand.cards.find((c) => c.id === id) || basis.candidate.cards.find((c) => c.id === id);
    const end = (e) => { const c = cardOf(e.card); return `<span class="wb-pm-end"><b>${c ? name(c) : esc(e.card)}</b><code>${esc(e.contractId)}</code></span>`; };
    const mark = (kind) => ({ added: ['plus', 'Added'], removed: ['minus', 'Removed'], repinned: ['revision', 'Re-pinned'] })[kind];
    const row = (kind, inner) => { const [icon, word] = mark(kind); return `<li class="wb-pm-d is-${kind}"><span class="wb-pm-dk">${ic(icon, 'wb-i-xs')}${esc(word)}</span><div class="wb-pm-dt">${inner}</div></li>`; };
    const none = (kind) => { const [icon, word] = mark(kind); return `<li class="wb-pm-d is-none"><span class="wb-pm-dk">${ic(icon, 'wb-i-xs')}${esc(word)}</span><div class="wb-pm-dt"><span class="wb-muted">None</span></div></li>`; };
    const cardRow = (c) => `<b>${name(c)}</b> <code class="wb-pm-cid">${esc(c.id)}</code><code class="wb-pm-capid">${esc(c.capability.capabilityId)}</code><span class="wb-pm-meta"><span>${ic('revision', 'wb-i-xs')}pins ${shortDigest(c.capability.definitionDigest, 'definition digest')}</span></span>`;
    const repinRow = (r) => { const to = CC.cap(r.card.capability.capabilityId, r.to); return `<b>${name(r.card)}</b> <code class="wb-pm-cid">${esc(r.card.id)}</code><code class="wb-pm-capid">${esc(r.card.capability.capabilityId)}</code><span class="wb-pm-pin"><code title="${esc(r.from)}">${esc(short(r.from))}</code>${ic('arrow-right', 'wb-i-xs')}<code title="${esc(r.to)}">${esc(short(r.to))}</code></span>${to && to.declaredAt ? `<span class="wb-pm-meta"><span>Declared ${time(to.declaredAt)}</span></span>` : ''}`; };
    const bindRow = (b) => `<code class="wb-pm-cid">${esc(b.id)}</code><span class="wb-pm-ends">${end(b.from)}${ic('arrow-right', 'wb-i-xs wb-pm-arrow')}${end(b.to)}</span>`;
    const C = diff.cards; const B = diff.bindings;
    const changed = C.added.length + C.removed.length + C.repinned.length + B.added.length + B.removed.length;
    const repinned = new Set(C.repinned.map((r) => r.card.id));
    const sameCards = cand.cards.filter((c) => basis.candidate.cards.some((x) => x.id === c.id) && !repinned.has(c.id));
    const added = new Set(B.added.map((b) => b.id));
    const sameBinds = cand.bindings.filter((b) => !added.has(b.id));
    const parts = [
      C.added.length ? `${count(C.added.length, 'card', 'cards')} added` : '', C.repinned.length ? `${C.repinned.length} re-pinned` : '', C.removed.length ? `${count(C.removed.length, 'card', 'cards')} removed` : '',
      B.added.length ? `${count(B.added.length, 'binding', 'bindings')} added` : '', B.removed.length ? `${count(B.removed.length, 'binding', 'bindings')} removed` : '',
    ].filter(Boolean);
    const cmp = `<div class="wb-pm-cmp" data-cc-part="frame">
      <a class="wb-pm-side" href="${CC.href('assembly')}"><span class="wb-pm-ico" aria-hidden="true">${ic('assembly', 'wb-i-sm')}</span><span><small>The assembly it derives from</small><b>${esc(asm.name)}</b><span>Revision ${esc(asm.revision)} <code title="${esc(asm.digest)}">${esc(short(asm.digest))}</code></span></span></a>
      <span class="wb-pm-side"><span class="wb-pm-ico" aria-hidden="true">${ic('meaning', 'wb-i-sm')}</span><span><small>This composition</small><b>${esc(comp.title)}</b><span>Candidate r${cand.revision} <code title="${esc(cand.digest)}">${esc(short(cand.digest))}</code></span></span></span></div>`;
    const how = '<p class="wb-pm-how">By identity: a card by its id and the capability and revision it pins, a binding by its two ends. It judges nothing: whether a binding holds is the estate’s to answer.</p>';
    const meaning = changed
      ? `<h4 class="wb-pm-dh">Cards</h4><ul class="wb-pm-dlist">${C.added.map((c) => row('added', cardRow(c))).join('') || none('added')}${C.repinned.map((r) => row('repinned', repinRow(r))).join('') || none('repinned')}${C.removed.map((c) => row('removed', cardRow(c))).join('') || none('removed')}</ul>
         <h4 class="wb-pm-dh">Bindings</h4><ul class="wb-pm-dlist">${B.added.map((b) => row('added', bindRow(b))).join('') || none('added')}${B.removed.map((b) => row('removed', bindRow(b))).join('') || none('removed')}</ul>
         <p class="wb-pm-same">${ic('equal', 'wb-i-xs')}<span>Unchanged, as admitted: ${count(sameCards.length, 'card', 'cards')} (${sameCards.map((c) => `<code>${esc(c.id)}</code>`).join(' ')}) and ${count(sameBinds.length, 'binding', 'bindings')} (${sameBinds.map((b) => `<code>${esc(b.id)}</code>`).join(' ')})</span></p>`
      : `<div class="wb-empty wb-pm-empty" data-cc-part="absence">${ic('equal', 'wb-i-sm')}<b>Nothing differs yet</b><span>Derived from revision ${esc(asm.revision)}, ${time(comp.createdAt)}: the same cards at the same revisions, and the same bindings.</span></div>
         <p class="wb-pm-foot">${ic('bind-unchecked', 'wb-i-xs')}<span>Its bindings are claims again until the estate checks this composition: a finding is kept per composition, for its candidate as it stands.</span></p>`;
    return `${cmp}${changed ? `<p class="wb-pm-sum">${esc(parts.join(' · '))}${C.removed.length + B.removed.length ? '' : ' · nothing removed'}</p>` : ''}${how}
      <section class="wb-pm-dg" aria-labelledby="pm-dm-h" data-cc-part="frame"><h3 class="wb-cc-h" id="pm-dm-h">${ic('meaning', 'wb-i-xs')}Meaning <span class="wb-pm-hs">the candidate</span></h3>${meaning}</section>
      <section class="wb-pm-dg" aria-labelledby="pm-dlay-h" data-cc-part="frame"><h3 class="wb-cc-h" id="pm-dlay-h">${ic('layout', 'wb-i-xs')}Layout <span class="wb-pm-hs">apart</span></h3>
        ${CC.absence({ icon: 'layout', title: 'Not compared', text: `An admitted assembly keeps no layout: the estate admits the candidate, never where its cards sit. This composition’s layout is its own, r${comp.layout.revision}.` })}</section>
      ${sample()}`;
  }
  CC.screen('difference', {
    variants: [['none', 'Just derived: nothing differs yet']],
    render(ctx) {
      const fresh = ctx.variant === 'none';
      const asm = D.assemblies.A1;
      const comp = D.composition('C4', fresh ? { revision: 0 } : {});
      const basis = CC.assemblySubject(asm);
      const diff = CC.diff(basis.candidate, comp.candidate);
      const badges = {};
      for (const c of diff.cards.added) badges[c.id] = { text: 'Added', icon: 'plus', tone: 'neutral' };
      for (const r of diff.cards.repinned) badges[r.card.id] = { text: 'Re-pinned', icon: 'revision', tone: 'neutral' };
      return CC.page({
        composition: comp,
        canvas: { catalog: D.catalog.thu, badges, overlays: ['pm-diff'], pmDiff: diff },
        inspector: { title: 'What differs', kicker: `From ${esc(asm.name)} r${esc(asm.revision)}`, icon: 'difference', body: differencePanel(comp, basis, asm, diff) },
        ...(fresh ? { toast: { text: `Derived from ${asm.name} r${asm.revision}. The assembly is unchanged.` } } : {}),
      });
    },
  });
})();
