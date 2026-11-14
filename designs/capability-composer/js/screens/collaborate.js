// Screens 21-26 (Collaborate; docs/capability-composer-plan.md 6.3): ask, proposal, proposal-meaning, applied, why,
// not-a-proposal. OV3 works through the composition's own conversation (CD8): an instruction becomes an objective with
// the candidate inside it, whole or not at all (CD9), approved before it runs (W1). Its answer changes the canvas only as
// a proposal, drawn as one and naming its author, its layout part and its meaning part applied apart (CC2, CC9). An
// explanation stands beside the estate's finding in its own frame, tone and mark (3.1). Every word about a capability, a
// contract, a finding or a step comes from CC_DATA (its reads, its kept answers, its views); the frame's own words are W.
// The story, clickable: ask -> ask+followed -> proposal -> applied+layout -> proposal-meaning -> applied -> applied+checked
// -> why. Motion only for what is followed (the run, the check), by CC.every; none under +still or reduced motion.
(() => {
  'use strict';
  const { esc, ic, short, time, fill, utc, dur } = CC;
  const D = CC_DATA;
  const K = D.copy;
  const T = D.turns;
  const P = D.proposals;
  const num = (x) => Number(x).toLocaleString('en-US');
  const secs = (a, b) => (Date.parse(b) - Date.parse(a)) / 1000;
  const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

  /* The frame's words for these screens (src/content/workbench-compose.json in the build). */
  const W = {
    candidateChip: 'Candidate r{revision}',
    aboutChip: 'About {binding}',
    composed: 'The objective, as composed',
    chars: '{chars} of {max} characters',
    template: 'Template',
    instruction: 'Your instruction',
    candidate: 'Candidate r{revision}, whole',
    whole: 'The candidate travels whole, or not at all: {cards} and {bindings}, nothing shortened. Its layout is not sent.',
    approvedAt: 'Approved {time}',
    approved: 'the objective, exactly as approved',
    notSent: 'Not sent: the candidate does not fit',
    notSentText: 'An objective carries the candidate whole, or not at all. No approval card was made, and nothing ran. Remove cards to bring it within the bound.',
    wouldBe: 'Composed, it would be',
    overBound: 'Over the bound by',
    over: '{over} characters',
    byReference: 'OV3 takes no candidate by reference yet, so a composition this large cannot be sent in part.',
    proposalNote: 'Not yet yours: nothing changes until you apply a part.',
    proposalNoteStale: 'OV3’s suggestion for an earlier revision. Shown as what it was; it cannot be applied.',
    madeFor: 'Made for r{revision}',
    author: 'Proposed by {author}',
    turn: 'turn',
    run: 'run',
    asItStands: 'as it stands',
    staleFor: 'stale: the candidate is at r{now}',
    layout: 'Layout',
    layoutHint: '{count}: where cards sit, and nothing else.',
    meaning: 'Meaning',
    meaningHint: '{count}: a new revision, checked again.',
    moves: '{count} moves', move1: '1 move',
    ops: '{count} operations', op1: '1 operation',
    withMeaning: 'placed by the meaning part',
    apply: 'Apply',
    applyLayout: 'Apply the layout part',
    applyMeaning: 'Apply the meaning part',
    inspect: 'Inspect each operation',
    dismiss: 'Dismiss',
    dismissAll: 'Dismiss the proposal',
    data: 'The proposal, as answered',
    staleApply: 'It was made for r{revision}, and the candidate is at r{now}. Ask OV3 again to have it propose for r{now}.',
    askAgain: 'Ask again for r{now}',
    asProposed: 'As proposed, for r{revision}',
    claim: 'A claim: the estate judges it once the meaning part is applied.',
    contracts: 'The contracts involved',
    contractsNote: 'As each declaration answers them. The page compares none of them: the estate checks each binding once the part is applied.',
    resolved: 'Resolved against the catalog',
    notDeclared: 'Not declared',
    notDeclaredText: 'The catalog read of {time} lists no capability {id} in {ns}. A capability the catalog does not list cannot be placed.',
    cannotApply: 'The meaning part cannot be applied: {card} names a capability the catalog does not list.',
    applyNote: 'Applying it makes r{next}, and the estate is asked about r{next} at once.',
    asAnswered: 'as OV3 answered it; no declaration carries it',
    meaningPart: 'The meaning part',
    ofProposal: 'Of OV3’s proposal, turn {turn}',
    appliedLayout: 'The proposal’s layout part is applied',
    appliedLayoutText: 'Cards moved, and nothing else changed: the candidate is still r{revision}, at the same digest, and its findings are as they were.',
    appliedMeaning: 'The proposal’s meaning part is applied',
    appliedMeaningText: 'The candidate is at r{revision}. Its last findings were for r{was}: stale until the estate answers for r{revision}.',
    checking: 'Asked the estate about r{revision} {time}. Waiting for its answer.',
    checkedNow: 'The estate answered for r{revision}',
    stillProposed: 'Its meaning part is still proposed',
    stillText: '{count} by OV3, ghosted on the canvas: not yet yours.',
    revision: 'Candidate r{revision}',
    layoutRev: 'Layout r{revision}',
    madeBy: 'made by the proposal’s {part} part',
    trail: 'Trail',
    trailMeaning: 'Meaning: the candidate’s revisions',
    trailLayout: 'Layout: its own revisions',
    now: 'Now',
    restore: 'Restore',
    byYou: 'applied by you',
    added: 'Added in r{revision}',
    askWhy: 'Ask OV3 why',
    doesNotHold: '{binding} does not hold, as answered.',
    ends: 'Both ends, as declared',
    from: 'From', to: 'To',
    product: 'product', input: 'input',
    answerNote: 'An answer, not a proposal',
    answerNoteText: 'It names no outcome contract. Nothing on the canvas changes, and there is nothing to apply.',
    violates: 'It names the proposal contract, and does not meet it',
    violatesText: 'Expected {expected} at {pointer}. Received {actual}. It is shown as an answer: nothing on the canvas changes, and there is nothing to apply.',
    asReceived: 'The answer, as received',
    findingHere: 'The estate’s finding on {binding}',
  };
  const OP = { move: 'Move', place: 'Place', bind: 'Bind', unbind: 'Unbind' };
  const OP_ICON = { move: 'move', place: 'place', bind: 'connect', unbind: 'unbind' };
  const INTENT = { new: 'Started', place: 'Placed {subject}', bind: 'Bound {subject}', unbind: 'Removed {subject}', repin: 'Took the newer revision of {subject}', move: 'Moved {subject}', expand: 'Expanded {subject}', derive: 'Derived from an assembly' };

  /* ------------------------------------------------------------------ parts */
  const cardOf = (comp, id) => comp.candidate.cards.find((c) => c.id === id);
  /** A card's declared name: from the candidate, or from the capability a proposal would place there. */
  function nameOf(comp, cardId, rec) {
    const c = cardOf(comp, cardId);
    if (c) return CC.capName(c.capability);
    const place = rec && rec.meaning.find((m) => m.op === 'place' && m.card === cardId);
    return place ? CC.name(place.capabilityId) : cardId;
  }
  const cid = (id) => `<code class="wb-pp-cid">${esc(id)}</code>`;
  const sumCards = (cand) => plural(cand.cards.length, 'card', 'cards');
  const sumBinds = (cand) => plural(cand.bindings.length, 'binding', 'bindings');
  /** Where a turn's link goes in the prototype: T1 has a screen of its own (21, followed); the others stay put. */
  const turnHref = (turn) => (turn === T.T1 ? CC.href('ask', 'followed') : '#');
  const revOf = (digest) => D.trail('C1').find((r) => r.digest === digest);
  /**
   * The strip's "moved" fact (6.7, CC2): how many cards sit elsewhere than when the last check was read, counted from the
   * stored layouts, only while that check is for the candidate as it stands (a stale check says enough already).
   */
  function movedSinceCheck(comp) {
    const k = comp.check;
    if (!k || k.candidateDigest !== comp.candidate.digest) return 0;
    const then = D.compositions.C1.layouts.filter((l) => l.at <= k.readAt).pop();
    if (!then) return 0;
    return comp.layout.positions.filter((p) => { const q = then.positions[p.card]; return q && (q[0] !== p.x || q[1] !== p.y); }).length;
  }
  const strip = (comp) => (movedSinceCheck(comp) ? { moved: movedSinceCheck(comp) } : {});

  /** The person's side of an ask: the instruction as typed, and the candidate it was composed from. */
  function asked(turn) {
    const chips = `<span class="wb-mchip">${ic('meaning', 'wb-i-xs')}${esc(fill(W.candidateChip, { revision: turn.candidateRevision }))}</span>${turn.subject && turn.subject.binding ? `<span class="wb-mchip">${ic('binding', 'wb-i-xs')}${esc(fill(W.aboutChip, { binding: turn.subject.binding }))}</span>` : ''}`;
    return CC.turnUser(turn.instruction, turn.createdAt, { chip: chips });
  }
  /** How the objective was composed (CD9): the frame's template + the instruction + the candidate whole; and its size. */
  function composedParts(comp, obj) {
    const cand = comp.candidate;
    return `<div class="wb-ask-made" data-cc-part="frame">
      <p class="wb-ask-made-h">${ic('route', 'wb-i-xs')}<b>${esc(W.composed)}</b><span>${esc(fill(W.chars, { chars: num(obj.chars), max: num(obj.max) }))}</span></p>
      <p class="wb-ask-eq"><span class="wb-ask-term">${ic('file', 'wb-i-xs')}${esc(W.template)}</span><span class="wb-ask-plus" aria-hidden="true">+</span><span class="wb-ask-term">${ic('pencil', 'wb-i-xs')}${esc(W.instruction)}</span><span class="wb-ask-plus" aria-hidden="true">+</span><span class="wb-ask-term is-cand" title="${esc(cand.digest)}">${ic('meaning', 'wb-i-xs')}${esc(fill(W.candidate, { revision: cand.revision }))}<code>${esc(short(cand.digest, 8).replace('sha256:', ''))}</code></span></p>
      <p class="wb-ask-whole">${ic('shield', 'wb-i-xs')}<span>${esc(fill(W.whole, { cards: sumCards(cand), bindings: sumBinds(cand) }))}</span></p>
    </div>`;
  }
  /** A finished ask's objective, one step away: exactly the text that was approved (W1). */
  function approvedObjective(turn) {
    const obj = CC.composeObjective(D.composition('C1', { revision: turn.candidateRevision }), turn.instruction, turn.subject);
    return `<details class="wb-ask-was" data-cc-part="frame"><summary>${ic('check-circle', 'wb-i-xs')}<span>${esc(fill(W.approvedAt, { time: utc(turn.approvedAt) }))}</span><small>${esc(W.approved)} · ${esc(fill(W.chars, { chars: num(obj.chars), max: num(obj.max) }))}</small>${ic('chev-down', 'wb-i-xs wb-ask-chev')}</summary><p class="wb-ask-text">${esc(obj.text)}</p></details>`;
  }
  /** The finished run card (the live runResult): what OV3 answered, its steps as followed. */
  function runDone(turn) {
    const r = turn.result;
    const out = r.output || {};
    const p = turn.progress;
    return CC.runCard({
      phase: 'completed', runId: turn.runId, elapsed: dur(secs(r.startedAt, r.endedAt)),
      badges: [['Fulfillment', out.objectiveFulfillment], ['Disposition', out.disposition], ['Pursuit', out.pursuitDisposition]].filter(([, v]) => v),
      steps: p ? p.steps : undefined,
    });
  }
  /** A finished turn's receipts: the run, the answer's digest, when it was read, the contract the answer names. */
  function receipts(turn) {
    const r = turn.result;
    const out = r.output || {};
    return CC.receipts([
      ['receipt', 'Run', short(turn.runId, 8), turn.runId],
      ['shield', 'Digest', short(r.digest, 8), r.digest],
      ['clock', `Read ${utc(r.readAt)}`],
      ...(out.answerContract ? [['file', 'Answer', out.answerContract]] : []),
    ]);
  }
  /** One finished ask in the composition's conversation, its answer drawn by the caller. */
  function finishedTurn(turn, answer) {
    return CC.turn(`${asked(turn)}${CC.turnNet(turn.admittedAt, `${approvedObjective(turn)}${runDone(turn)}${answer}${receipts(turn)}`)}`, 'completed', `turn-${turn.turnId}`);
  }

  /* --------------------------------------------------------- the proposal */
  /**
   * The frame's facts about a proposal: made for the candidate as it stands, or for an earlier revision (stale, 6.4);
   * and its author, OV3, by the turn and the run that answered it (CC9).
   */
  function proposalFor(rec, comp, turn) {
    const rev = revOf(rec.candidateDigest);
    const current = rec.candidateDigest === comp.candidate.digest;
    return `<p class="wb-pp-for" data-cc-part="frame"><span class="wb-fact wb-pp-st ${current ? 'is-current' : 'is-stale'}">${ic(current ? 'check-ask' : 'stale', 'wb-i-xs')}${esc(fill(W.madeFor, { revision: rev ? rev.revision : '?' }))}</span><code title="${esc(rec.candidateDigest)}">${esc(short(rec.candidateDigest, 8))}</code><span>${esc(current ? W.asItStands : fill(W.staleFor, { now: comp.candidate.revision }))}</span></p>
      <p class="wb-pp-by" data-cc-part="frame">${ic('proposal', 'wb-i-xs')}<span>${esc(fill(W.author, { author: rec.author }))}</span><span>${esc(W.turn)} <code title="${esc(turn.turnId)}">${esc(short(turn.turnId, 8))}</code></span><span>${esc(W.run)} <code title="${esc(turn.runId)}">${esc(short(turn.runId, 8))}</code></span></p>`;
  }
  const coords = (p) => (p ? `${p.x}, ${p.y}` : '—');
  /** The layout part: each move, from where to where on the grid (column, row). */
  function layoutRows(rec, comp) {
    return rec.layout.map((m) => {
      const was = comp.layout.positions.find((p) => p.card === m.card);
      const onCanvas = !!cardOf(comp, m.card);
      return `<li class="wb-pp-op${onCanvas ? '' : ' is-with'}"><span class="wb-pp-line">${cid(m.card)}<b>${esc(nameOf(comp, m.card, rec))}</b></span><small class="wb-pp-xy" title="${esc(`${K.outline.column}, ${K.outline.row.toLowerCase()}`)}">${esc(coords(was))}<span aria-hidden="true"> → </span>${esc(coords(m))}${onCanvas ? '' : ` · ${esc(W.withMeaning)}`}</small></li>`;
    }).join('');
  }
  /** The meaning part: each operation by identity (capabilities and contracts as named; nothing judged). */
  function meaningRows(rec, comp) {
    return rec.meaning.map((m) => {
      const head = (id) => `<span class="wb-pp-line"><span class="wb-pp-verb">${ic(OP_ICON[m.op], 'wb-i-xs')}${esc(OP[m.op])}</span>${cid(id)}</span>`;
      if (m.op === 'place') return `<li class="wb-pp-op">${head(m.card)}<b class="wb-pp-name">${esc(CC.name(m.capabilityId))}</b><small><code>${esc(m.capabilityId)}</code></small></li>`;
      if (m.op === 'unbind') {
        const was = D.compositions.C1.bindings[m.binding];
        return `<li class="wb-pp-op">${head(m.binding)}${was ? `<b class="wb-pp-name">${esc(nameOf(comp, was.from.card, rec))} → ${esc(nameOf(comp, was.to.card, rec))}</b>` : ''}</li>`;
      }
      return `<li class="wb-pp-op">${head(m.binding)}<b class="wb-pp-name">${esc(nameOf(comp, m.from.card, rec))} → ${esc(nameOf(comp, m.to.card, rec))}</b><small><code>${esc(m.from.contractId)}</code> → <code>${esc(m.to.contractId)}</code></small></li>`;
    }).join('');
  }
  const formFor = (intent, turn, part, body) => `<form class="wb-form wb-inline-form" method="post" action="#" data-intent="${intent}"><input type="hidden" name="turn" value="${esc(turn.turnId)}">${part ? `<input type="hidden" name="part" value="${part}">` : ''}${body}</form>`;
  const off = (icon, label, why, aria) => `<span class="wb-btn wb-btn-ghost wb-btn-sm" aria-disabled="true" title="${esc(why)}"${aria ? ` aria-label="${esc(aria)}"` : ''}>${ic(icon, 'wb-i-xs')}${esc(label)}</span>`;
  const applyBtn = (turn, part, href) => formFor('apply', turn, part, `<a class="wb-btn wb-btn-ghost wb-btn-sm" href="${href}" aria-label="${esc(part === 'layout' ? W.applyLayout : W.applyMeaning)}" title="${esc(part === 'layout' ? W.applyLayout : W.applyMeaning)}">${ic(part, 'wb-i-xs')}${esc(W.apply)}</a>`);
  /**
   * The proposal tray (6.9), in OV3's frame: the frame's fact about what it was made for, OV3's summary, then its two
   * parts as separate groups, each with its own Apply (CC2); Dismiss; the record as answered, one step away.
   */
  function tray(rec, turn, comp) {
    const current = rec.candidateDigest === comp.candidate.digest;
    const rev = revOf(rec.candidateDigest);
    const why = current ? '' : fill(W.staleApply, { revision: rev ? rev.revision : '?', now: comp.candidate.revision });
    const nMoves = rec.layout.length === 1 ? W.move1 : fill(W.moves, { count: rec.layout.length });
    const nOps = rec.meaning.length === 1 ? W.op1 : fill(W.ops, { count: rec.meaning.length });
    const layout = rec.layout.length ? `<section class="wb-pp-g wb-pp-layout" aria-label="${esc(W.layout)}">
        <header class="wb-pp-gh">${ic('layout', 'wb-i-sm')}<b>${esc(W.layout)}</b>${current ? applyBtn(turn, 'layout', CC.href('applied', 'layout')) : off('layout', W.apply, why, W.applyLayout)}</header>
        <p class="wb-pp-hint">${esc(fill(W.layoutHint, { count: nMoves }))}</p><ol class="wb-pp-ops">${layoutRows(rec, comp)}</ol></section>` : '';
    const meaning = `<section class="wb-pp-g wb-pp-meaning" aria-label="${esc(W.meaning)}">
        <header class="wb-pp-gh">${ic('meaning', 'wb-i-sm')}<b>${esc(W.meaning)}</b>${current ? applyBtn(turn, 'meaning', CC.href('applied')) : off('meaning', W.apply, why, W.applyMeaning)}</header>
        <p class="wb-pp-hint">${esc(fill(W.meaningHint, { count: nOps }))}</p><ol class="wb-pp-ops">${meaningRows(rec, comp)}</ol>
        ${current ? `<a class="wb-pp-more" href="${CC.href('proposal-meaning')}">${ic('inspector', 'wb-i-xs')}${esc(W.inspect)}${ic('chev-right', 'wb-i-xs')}</a>` : ''}</section>`;
    const was = current || !rev ? '' : `<figure class="wb-pp-was"><figcaption>${ic('history', 'wb-i-xs')}${esc(fill(W.asProposed, { revision: rev.revision }))}</figcaption><span class="wb-pp-thumb" aria-hidden="true">${CC.canvas(D.composition('C1', { revision: rev.revision }), { proposal: { record: rec }, readonly: true, tight: true, labels: false })}</span></figure>`;
    const foot = `<div class="wb-pp-foot">${current
      ? formFor('dismiss', turn, '', `<button class="wb-btn wb-btn-quiet wb-btn-sm" type="submit" aria-label="${esc(W.dismissAll)}">${ic('x', 'wb-i-xs')}${esc(W.dismiss)}</button>`)
      : `<a class="wb-btn wb-btn-ghost wb-btn-sm" href="${CC.href('ask')}">${ic('ask', 'wb-i-xs')}${esc(fill(W.askAgain, { now: comp.candidate.revision }))}</a>`}
        <details class="wb-pp-data"><summary>${ic('database', 'wb-i-xs')}${esc(W.data)}</summary>${CC.dataPanel(rec)}</details></div>`;
    return CC.inference({ kind: 'proposal', turn: turn.turnId, turnHref: turnHref(turn), at: turn.result.readAt, note: current ? W.proposalNote : W.proposalNoteStale,
      body: `<div class="wb-pp${current ? '' : ' is-stale'}" data-cc-part="frame">${proposalFor(rec, comp, turn)}<p class="wb-pp-sum">${esc(rec.summary)}</p>${current ? '' : `<p class="wb-pp-why">${ic('stale', 'wb-i-xs')}<span>${esc(why)}</span></p>`}${was}${layout}${meaning}${foot}</div>` });
  }

  /* -------------------------------------------------------------- 21 ask */
  /** T1 while it runs: its events followed step by step (the live running card). at: how many steps are done. */
  function followed(turn, at) {
    const steps = turn.progress.steps.map((s, i) => (i < at ? s : i === at ? { ...s, state: 'running', endedAt: undefined } : { ...s, state: 'pending', startedAt: undefined, endedAt: undefined }));
    const last = steps.filter((s) => s.startedAt).map((s) => s.startedAt).pop();
    return CC.runCard({ phase: 'running', runId: turn.runId, steps, kept: [], approvedAt: turn.approvedAt, lastEvent: last, elapsed: dur(secs(turn.admittedAt, last)) });
  }
  function askTooLarge() {
    const comp = D.oversized();
    const instruction = T.T1.instruction;
    const obj = CC.composeObjective(comp, instruction, T.T1.subject);
    const thread = `<div class="wb-ask-none">${CC.absence({ icon: 'gap', title: W.notSent, text: W.notSentText, tone: 'warn' })}
      <dl class="wb-ask-size" data-cc-part="frame">
        <div><dt>${esc(fill(W.candidate, { revision: comp.candidate.revision }))}</dt><dd>${esc(sumCards(comp.candidate))} · ${esc(sumBinds(comp.candidate))}</dd></div>
        <div><dt>${esc(W.wouldBe)}</dt><dd>${esc(fill(W.chars, { chars: num(obj.chars), max: num(obj.max) }))}</dd></div>
        <div class="is-over"><dt>${ic('alert', 'wb-i-xs')}${esc(W.overBound)}</dt><dd>${esc(fill(W.over, { over: num(obj.over) }))}</dd></div>
      </dl>
      <p class="wb-ask-whole">${ic('info', 'wb-i-xs')}<span>${esc(W.byReference)}</span></p></div>`;
    return CC.page({
      composition: comp,
      canvas: {},
      ov3: { turns: thread, scroll: 'top', ask: { value: instruction, tooLarge: { over: num(obj.over), chars: num(obj.chars), max: num(obj.max) } } },
    });
  }
  CC.screen('ask', {
    variants: [['followed', 'Approved: the run followed'], ['toolarge', 'A candidate too large to send']],
    render(ctx) {
      if (ctx.variant === 'toolarge') return askTooLarge();
      const t = T.T1;
      const comp = D.composition('C1', { revision: t.candidateRevision, layout: 4 });
      const following = ctx.variant === 'followed';
      // Before approval: how the objective was composed, then its approval card showing exactly that text (W1, CD9).
      // Approved: the objective one step away, and the run followed.
      const obj = CC.composeObjective(comp, t.instruction, t.subject);
      const net = following
        ? `${approvedObjective(t)}${followed(t, 1)}`
        : `${composedParts(comp, obj)}${CC.approval({ kind: 'objective', objective: obj.text, approveHref: CC.href('ask', 'followed') })}`;
      const turn = CC.turn(`${asked(t)}${CC.turnNet(following ? t.admittedAt : t.createdAt, net, { busy: following })}`, following ? 'running' : 'ready', `turn-${t.turnId}`);
      return CC.page({ composition: comp, canvas: {}, ov3: { turns: turn, busy: following, scroll: following ? undefined : 'top' }, status: strip(comp) });
    },
    after(root, ctx) {
      if (ctx.variant !== 'followed') return;
      // "Check now" is a read; here it finds the run finished, and its answer (a proposal) on the canvas.
      root.querySelectorAll('.wb-run-check button').forEach((b) => b.addEventListener('click', () => { location.hash = CC.href('proposal'); }));
      // Followed: the running card is swapped in as the run's events arrive (one renderer, as the live card is).
      let at = 1;
      CC.every(1800, () => {
        at += 1;
        if (at >= T.T1.progress.steps.length) { location.hash = CC.href('proposal'); return; }
        const live = root.querySelector('.wb-run-live');
        if (live) live.outerHTML = followed(T.T1, at);
      });
    },
  });

  /* --------------------------------------------------------- 22 proposal */
  CC.screen('proposal', {
    variants: [['earlier', 'Made for an earlier revision: stale']],
    render(ctx) {
      const earlier = ctx.variant === 'earlier';
      const t = earlier ? T.T0 : T.T1;
      const rec = P[t.answer.proposal];
      const comp = earlier ? D.composition('C1', { revision: 6 }) : D.composition('C1', { revision: 6, layout: 4 });
      const current = rec.candidateDigest === comp.candidate.digest;
      return CC.page({
        composition: comp,
        // A stale proposal is not drawn on the candidate as it stands: the tray shows it as what it was (6.4).
        canvas: current ? { proposal: { record: rec } } : {},
        ov3: { turns: finishedTurn(t, tray(rec, t, comp)), scroll: '.wb-inf' },
        status: strip(comp),
      });
    },
  });

  /* ------------------------------------------------- 23 proposal-meaning */
  /** One capability a proposal names, resolved against the catalog read (CC3): declared at a revision, or not declared. */
  function resolved(op, read) {
    const row = read.rows.find((r) => r.capabilityId === op.capabilityId && r.namespaceId === op.namespaceId);
    if (!row) return CC.absence({ icon: 'decl-gone', title: W.notDeclared, text: fill(W.notDeclaredText, { time: utc(read.readAt), id: op.capabilityId, ns: op.namespaceId }), tone: 'danger' });
    const d = CC.cap(row.capabilityId, row.definitionDigest);
    const ports = CC.portsOf({ contracts: d.contracts });
    return `<div class="wb-pp-cap" data-cc-part="declaration">
      <p class="wb-pp-cap-h"><b>${esc(row.name || row.capabilityId)}</b>${CC.factDecl('current')}</p>
      <p class="wb-pp-cap-id"><code>${esc(row.capabilityId)}</code><code>${esc(row.namespaceId)}</code></p>
      <dl class="wb-cc-kv">
        <div><dt>Revision</dt><dd><code title="${esc(row.definitionDigest)}">${esc(short(row.definitionDigest))}</code></dd></div>
        <div><dt>${esc(K.card.inputs)}</dt><dd>${ports.ins.map((k) => `<code>${esc(k.contractId)}</code>`).join(' ') || '—'}</dd></div>
        <div><dt>${esc(K.card.products)}</dt><dd>${ports.outs.map((k) => `<code>${esc(k.contractId)}</code>`).join(' ') || '—'}</dd></div>
        <div><dt>Outcomes</dt><dd>${d.variants.map((v) => `<code>${esc(v.code)}</code>`).join(' ')}</dd></div>
        <div><dt>Scenarios</dt><dd>${esc(row.scenarioCount === 1 ? K.card.scenario : fill(K.card.scenarios, { count: row.scenarioCount }))} · ${esc(row.circuitAvailable ? K.catalog.circuit : K.catalog.circuitNo)}</dd></div>
      </dl>
      <p class="wb-pp-cap-read">${ic('clock', 'wb-i-xs')}${fill(esc(K.catalog.read), { time: time(read.readAt) })}</p>
    </div>`;
  }
  /** One end of a binding: the card, its role and the contract named, as declared or answered (never compared). */
  function endLine(label, e, comp, rec) {
    const role = D.policy.compose.roles.products.includes(e.role) ? W.product : W.input;
    return `<div class="wb-pp-end"><span class="wb-pp-endk">${esc(label)}</span><span class="wb-pp-endv">${cid(e.card)} <b>${esc(nameOf(comp, e.card, rec))}</b><small>${esc(role)} <code>${esc(e.contractId)}</code></small></span></div>`;
  }
  /** Every contract the meaning part touches, and where each sits: a list by identity, with no verdict (CC4). */
  function contractsInvolved(rec) {
    const rows = new Map();
    const add = (contractId, where) => { if (!rows.has(contractId)) rows.set(contractId, []); rows.get(contractId).push(where); };
    for (const m of rec.meaning) {
      if (m.op === 'place') {
        const d = CC.cap(m.capabilityId);
        if (d) { const ports = CC.portsOf({ contracts: d.contracts }); ports.ins.forEach((k) => add(k.contractId, `${W.input} of ${m.card}`)); ports.outs.forEach((k) => add(k.contractId, `${W.product} of ${m.card}`)); }
      }
      if (m.op === 'bind') { add(m.from.contractId, `${m.binding} from ${m.from.card}`); add(m.to.contractId, `${m.binding} to ${m.to.card}`); }
    }
    return `<section class="wb-pp-contracts" aria-label="${esc(W.contracts)}"><h4 class="wb-cc-h">${ic('contract', 'wb-i-xs')}${esc(W.contracts)}</h4>
      <ul>${[...rows.entries()].map(([k, where]) => `<li><code>${esc(k)}</code><span>${[...new Set(where)].map(esc).join(' · ')}</span></li>`).join('')}</ul>
      <p class="wb-pp-hint">${esc(W.contractsNote)}</p></section>`;
  }
  CC.screen('proposal-meaning', {
    variants: [['undeclared', 'A capability it names is not declared']],
    render(ctx) {
      const t = ctx.variant === 'undeclared' ? T.T1u : T.T1;
      const rec = P[t.answer.proposal];
      const comp = D.composition('C1', { revision: 6, layout: 5 });
      const read = CC.catalogAt(comp.updatedAt);
      const undeclared = rec.meaning.filter((m) => m.op === 'place' && !read.rows.some((r) => r.capabilityId === m.capabilityId && r.namespaceId === m.namespaceId));
      const ops = rec.meaning.map((m, i) => {
        const head = `<header class="wb-pp-oph"><span class="wb-pp-i">${i + 1}</span><span class="wb-pp-verb">${ic(OP_ICON[m.op], 'wb-i-xs')}${esc(OP[m.op])}</span>${cid(m.op === 'place' ? m.card : m.binding)}</header>`;
        if (m.op === 'place') return `<li class="wb-pp-opx">${head}<p class="wb-pp-k">${ic('catalog', 'wb-i-xs')}${esc(W.resolved)}</p>${resolved(m, read)}</li>`;
        const fromDeclared = !undeclared.some((u) => u.card === m.from.card);
        return `<li class="wb-pp-opx">${head}<div class="wb-pp-ends">${endLine(W.from, m.from, comp, rec)}${endLine(W.to, m.to, comp, rec)}</div>${fromDeclared ? '' : `<p class="wb-pp-hint">${ic('decl-gone', 'wb-i-xs')}<span><code>${esc(m.from.contractId)}</code> ${esc(W.asAnswered)}</span></p>`}<p class="wb-pp-claim">${ic('bind-unchecked', 'wb-i-xs')}<span>${esc(W.claim)}</span></p></li>`;
      }).join('');
      const body = CC.inference({ kind: 'proposal', turn: t.turnId, turnHref: turnHref(t), at: t.result.readAt, note: W.proposalNote,
        body: `<div class="wb-pp is-detail" data-cc-part="frame">${proposalFor(rec, comp, t)}<p class="wb-pp-sum">${esc(rec.summary)}</p>
          <ol class="wb-pp-opsx">${ops}</ol>
          ${contractsInvolved(rec)}
          <details class="wb-pp-data"><summary>${ic('database', 'wb-i-xs')}${esc(W.data)}</summary>${CC.dataPanel(rec)}</details></div>` });
      const blocked = undeclared.length ? fill(W.cannotApply, { card: undeclared[0].card }) : '';
      const foot = `<div class="wb-pp-acts">${blocked ? off('meaning', W.applyMeaning, blocked) : formFor('apply', t, 'meaning', `<a class="wb-btn wb-btn-accent wb-btn-sm" href="${CC.href('applied')}">${ic('meaning', 'wb-i-xs')}${esc(W.applyMeaning)}</a>`)}${formFor('dismiss', t, '', `<button class="wb-btn wb-btn-quiet wb-btn-sm" type="submit">${esc(W.dismissAll)}</button>`)}</div><p class="wb-pp-footnote">${ic(blocked ? 'decl-gone' : 'info', 'wb-i-xs')}<span>${esc(blocked || fill(W.applyNote, { next: comp.candidate.revision + 1 }))}</span></p>`;
      return CC.page({
        composition: comp,
        canvas: { proposal: { record: rec, parts: ['meaning'] } },
        status: strip(comp),
        inspector: { title: W.meaningPart, icon: 'meaning', kicker: esc(fill(W.ofProposal, { turn: short(t.turnId, 8) })), body, foot, closeHref: CC.href('proposal') },
      });
    },
  });

  /* ---------------------------------------------------------- 24 applied */
  /** Which card a layout revision placed, when its record names none (the positions it added). */
  function layoutSubject(rev) {
    const all = D.compositions.C1.layouts;
    const i = all.findIndex((l) => l.revision === rev.revision);
    if (i <= 0) return '';
    return Object.keys(all[i].positions).filter((k) => !all[i - 1].positions[k]).join(', ');
  }
  /** The trail (CD18): meaning and layout as separate groups, each with its own controls (CC2, CC6). */
  function trail(comp) {
    const meaning = D.trail('C1').filter((r) => r.revision <= comp.candidate.revision).slice(0, 3);
    const layout = D.layoutTrail('C1').filter((r) => r.revision <= comp.layout.revision).slice(0, 3);
    const by = (r, group) => {
      if (r.ref && r.ref.proposal) {
        const placed = group === 'layout' && r.ref.part === 'meaning' ? layoutSubject(r) : '';
        return { icon: 'proposal', what: placed ? `<b>${esc(placed)} placed</b>, with the proposal’s meaning part` : `The proposal’s <b>${esc(r.ref.part)}</b> part`, sub: `${esc(r.ref.proposal)} · OV3’s, turn <code title="${esc(r.ref.turn)}">${esc(short(r.ref.turn, 8))}</code> · ${esc(W.byYou)}` };
      }
      if (r.ref && r.ref.remedy) return { icon: 'remedy', what: `A remedy: <b>${esc(r.ref.remedy)}</b>, for ${esc(r.ref.binding)}`, sub: `named by check ${esc(r.ref.check)}` };
      const subject = r.subject || (group === 'layout' && r.intent === 'place' ? layoutSubject(r) : '');
      return { icon: group === 'layout' ? 'move' : 'pencil', what: esc(fill(INTENT[r.intent] || r.intent, { subject })), sub: '' };
    };
    const row = (label, r, first, group) => {
      const b = by(r, group);
      return `<li class="wb-apl-r${first ? ' is-now' : ''}${r.ref && r.ref.proposal ? ' is-proposal' : ''}"><span class="wb-apl-rev">${esc(label)}</span><span class="wb-apl-by">${ic(b.icon, 'wb-i-xs')}<span><span class="wb-apl-what">${b.what}</span><small>${b.sub ? `${b.sub} · ` : ''}${time(r.at)}</small></span></span>${first ? `<span class="wb-apl-now">${esc(W.now)}</span>` : `<form class="wb-form wb-inline-form" method="post" action="#" data-intent="restore"><input type="hidden" name="${group === 'layout' ? 'layout' : 'revision'}" value="${r.revision}"><button class="wb-btn wb-btn-quiet wb-btn-sm" type="submit" aria-label="${esc(`${W.restore} ${label}`)}">${esc(W.restore)}</button></form>`}</li>`;
    };
    return `<section class="wb-cc-section wb-apl-trail" aria-label="${esc(W.trail)}"><h3 class="wb-cc-h">${ic('history', 'wb-i-xs')}${esc(W.trail)}</h3>
      <div class="wb-apl-g"><p class="wb-apl-gh">${ic('meaning', 'wb-i-xs')}${esc(W.trailMeaning)}</p><ol>${meaning.map((r, i) => row(`r${r.revision}`, r, i === 0, 'meaning')).join('')}</ol></div>
      <div class="wb-apl-g"><p class="wb-apl-gh">${ic('layout', 'wb-i-xs')}${esc(W.trailLayout)}</p><ol>${layout.map((r, i) => row(`L${r.revision}`, r, i === 0, 'layout')).join('')}</ol></div></section>`;
  }
  /** Each binding's fact as the frame derives it now, against the last check kept (3.4, fact 1). */
  function factList(comp) {
    const st = CC.bindingStates(comp);
    return `<ul class="wb-apl-facts">${comp.candidate.bindings.map((b) => `<li><span class="wb-apl-fl">${cid(b.id)}${CC.factBinding(st[b.id])}</span><span class="wb-apl-ends">${esc(nameOf(comp, b.from.card))} → ${esc(nameOf(comp, b.to.card))}</span></li>`).join('')}</ul>`;
  }
  CC.screen('applied', {
    variants: [['layout', 'The layout part applied: nothing else changed'], ['checked', 'Checked again: one new binding does not hold']],
    render(ctx) {
      const v = ctx.variant;
      const t = T.T1;
      const rec = P[t.answer.proposal];
      if (v === 'layout') {
        const comp = D.composition('C1', { revision: 6, layout: 5 });
        const nOps = rec.meaning.length === 1 ? W.op1 : fill(W.ops, { count: rec.meaning.length });
        const body = `<section class="wb-cc-section"><div class="wb-apl-head is-layout">${ic('layout', 'wb-i-sm')}<div><b>${esc(W.appliedLayout)}</b><p>${esc(fill(W.appliedLayoutText, { revision: comp.candidate.revision }))}</p></div></div>${factList(comp)}</section>
          ${trail(comp)}
          <section class="wb-cc-section wb-apl-still"><p class="wb-apl-mini">${ic('proposal', 'wb-i-xs')}<span><b>${esc(W.stillProposed)}</b>${esc(fill(W.stillText, { count: nOps }))}</span></p>
            <div class="wb-pp-act"><a class="wb-btn wb-btn-quiet wb-btn-sm" href="${CC.href('proposal-meaning')}">${ic('inspector', 'wb-i-xs')}${esc(W.inspect)}</a>${formFor('apply', t, 'meaning', `<a class="wb-btn wb-btn-ghost wb-btn-sm" href="${CC.href('applied')}">${ic('meaning', 'wb-i-xs')}${esc(W.applyMeaning)}</a>`)}</div></section>`;
        return CC.page({
          composition: comp,
          canvas: { proposal: { record: rec, applied: { layout: true } } },
          status: strip(comp),
          inspector: { title: fill(W.layoutRev, { revision: comp.layout.revision }), icon: 'layout', kicker: esc(fill(W.madeBy, { part: 'layout' })), body },
          toast: { text: `${W.appliedLayout}. Nothing else changed.`, undo: true },
        });
      }
      const checked = v === 'checked';
      const comp = D.composition('C1', { revision: 7, check: checked ? 'K4' : 'K3' });
      const prev = D.composition('C1', { revision: 6 });
      const diff = CC.diff(prev.candidate, comp.candidate);
      const badges = Object.fromEntries(diff.cards.added.map((c) => [c.id, { text: fill(W.added, { revision: comp.candidate.revision }), icon: 'plus' }]));
      const k = comp.check;
      const failing = checked ? k.answer.bindings.filter((b) => !b.holds).map((b) => b.id) : [];
      const head = checked
        ? `<div class="wb-apl-head is-checked">${ic('check-ask', 'wb-i-sm')}<div><b>${esc(fill(W.checkedNow, { revision: comp.candidate.revision }))}</b><p>${fill(esc(K.status.checked), { time: time(k.readAt) })} · ${esc(CC.whoRead(k.readBy, k.readByName))} · ${esc(k.answer.admissible ? K.status.admissible : K.status.notAdmissible)}</p></div></div>`
        : `<div class="wb-apl-head">${ic('meaning', 'wb-i-sm')}<div><b>${esc(W.appliedMeaning)}</b><p>${esc(fill(W.appliedMeaningText, { revision: comp.candidate.revision, was: k.candidateRevision }))}</p></div></div>
          <p class="wb-apl-pending" role="status"><span class="wb-pulse wb-busy" aria-hidden="true"></span><span>${fill(esc(W.checking), { revision: comp.candidate.revision, time: time(D.trail('C1').find((r) => r.revision === comp.candidate.revision).at) })}</span></p>`;
      const why = failing.map((b) => `<div class="wb-apl-ask"><p>${ic('bind-fails', 'wb-i-xs')}<span>${esc(fill(W.doesNotHold, { binding: b }))}</span></p><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${CC.href('why')}">${ic('ask', 'wb-i-xs')}${esc(W.askWhy)}</a></div>`).join('');
      const finding = failing.map((b) => `<section class="wb-cc-section"><h3 class="wb-cc-h">${ic('finding', 'wb-i-xs')}${esc(fill(W.findingHere, { binding: b }))}</h3>${CC.finding(k, b, { composition: comp, applyHref: '#' })}</section>`).join('');
      const body = `<section class="wb-cc-section">${head}${factList(comp)}${why}</section>${finding}${trail(comp)}`;
      return CC.page({
        composition: comp,
        canvas: { badges, selected: failing[0] },
        inspector: { title: fill(W.revision, { revision: comp.candidate.revision }), icon: 'meaning', kicker: esc(fill(W.madeBy, { part: 'meaning' })), body },
        toast: checked ? undefined : { text: `${W.appliedMeaning}: the candidate is at r${comp.candidate.revision}.`, undo: true },
      });
    },
    after(root, ctx) {
      if (ctx.variant) return;
      // The estate is asked on each change of meaning (CD6): the findings are stale until it answers, then checked.
      root.querySelectorAll('.wb-cc-checknow button').forEach((b) => b.addEventListener('click', () => { location.hash = CC.href('applied', 'checked'); }));
      let ticks = 0;
      CC.every(1600, () => { ticks += 1; if (ticks === 2) location.hash = CC.href('applied', 'checked'); });
    },
  });

  /* -------------------------------------------------------------- 25 why */
  CC.screen('why', {
    render() {
      const t = T.T2;
      const comp = D.composition('C1', { revision: t.candidateRevision });
      const b = comp.candidate.bindings.find((x) => x.id === t.subject.binding);
      const ex = D.explanations[t.answer.explanation];
      const ends = `<section class="wb-cc-section"><h3 class="wb-cc-h">${ic('binding', 'wb-i-xs')}${esc(W.ends)}</h3><div class="wb-pp-ends">${endLine(W.from, b.from, comp)}${endLine(W.to, b.to, comp)}</div></section>`;
      const answer = CC.inference({ kind: 'explanation', turn: t.turnId, turnHref: turnHref(t), at: t.result.readAt, body: CC.view(ex, { label: K.inference.explanation }) });
      // Phones have room for one panel: there the estate's finding is brought into the conversation, in its own frame,
      // beside the explanation; wider screens hold it in the inspector, beside the OV3 panel.
      const aside = `<section class="wb-why-aside" aria-label="${esc(fill(W.findingHere, { binding: b.id }))}"><h4 class="wb-cc-h">${ic('finding', 'wb-i-xs')}${esc(fill(W.findingHere, { binding: b.id }))}</h4>${CC.finding(comp.check, b.id, { composition: comp, remedies: false })}</section>`;
      return CC.page({
        composition: comp,
        catalog: null,
        canvas: { selected: b.id },
        inspector: { title: `Binding ${b.id}`, icon: 'binding', kicker: `${esc(b.from.contractId)} → ${esc(b.to.contractId)}`, body: `${ends}<section class="wb-cc-section"><h3 class="wb-cc-h">${ic('finding', 'wb-i-xs')}${esc(K.finding.by)}</h3>${CC.finding(comp.check, b.id, { composition: comp, applyHref: '#' })}</section>` },
        ov3: { turns: finishedTurn(t, `<div class="wb-why-answer">${aside}${answer}</div>`), scroll: '.wb-why-answer' },
      });
    },
  });

  /* --------------------------------------------------- 26 not-a-proposal */
  CC.screen('not-a-proposal', {
    variants: [['violates', 'It names the proposal contract and violates it']],
    render(ctx) {
      const t = ctx.variant === 'violates' ? T.T6 : T.T5;
      const comp = D.composition('C1', { revision: t.candidateRevision });
      const a = t.answer;
      const answer = a.kind === 'prose'
        ? `<div class="wb-nap" data-cc-part="frame">${ic('info', 'wb-i-sm')}<div><b>${esc(W.answerNote)}</b><p>${esc(W.answerNoteText)}</p></div></div><div class="wb-answer">${CC.markdown(a.text)}</div>`
        : `<div class="wb-nap is-violation" data-cc-part="frame">${ic('alert', 'wb-i-sm')}<div><b>${esc(W.violates)}</b><p><code>${esc(a.record.contractId)}</code></p><p>${fill(esc(W.violatesText), { expected: esc(a.violation.expected), pointer: `<code>${esc(a.violation.pointer)}</code>`, actual: esc(a.violation.actual) })}</p></div></div>${CC.view(a.record, { label: W.asReceived, edit: false, tab: 'data' })}`;
      // The panel opens on the turn's top: the instruction, then the answer as an answer.
      return CC.page({ composition: comp, canvas: {}, ov3: { turns: finishedTurn(t, answer), scroll: 'top' } });
    },
  });
})();
