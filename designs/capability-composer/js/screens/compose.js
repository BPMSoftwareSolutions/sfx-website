// Screens 4-9 (owner: the compose screen agent): place, inspect-capability, connect, binding-holds, binding-fails,
// inspect-binding. The story's steps 1 to 3 and 6 to 8 (docs/capability-composer-plan.md 6.2): a capability placed and
// resolved, inspected, connected; the estate's finding about a binding that holds and about one that does not; the
// inspector on a binding, with Ask OV3 why and Remove.
//
// A selection is a URL (6.7): a flag that names a card or a binding of the screen's composition selects it
// (#inspect-capability+c3, #inspect-binding+b4, #inspect-capability+newer+c4), so every card and connector on these
// canvases links to its own inspector. Words about a capability, a contract or a finding come from CC_DATA (its reads,
// its kept answers and its views); the frame's own words are CC_DATA.copy (js/samples/compose.js adds these screens').
(() => {
  'use strict';
  const { esc, ic, short, time, fill } = CC;
  const D = CC_DATA;
  const K = D.copy;
  const P = K.place;
  const KB = K.keys;
  const CI = K.cardInspector;
  const BI = K.bindingInspector;
  const CN = K.connect;
  const MINI = window.CC_ART.mini;

  /* ------------------------------------------------------------------ helpers */
  /** The flag on the route that names one of ids (a card or a binding selected), or the screen's own choice. */
  const pick = (ctx, ids, dflt) => [...ctx.flags].find((f) => ids.includes(f)) || dflt;
  const cardOf = (comp, id) => comp.candidate.cards.find((c) => c.id === id);
  const bindOf = (comp, id) => comp.candidate.bindings.find((b) => b.id === id);
  const capName = (card) => CC.capName(card.capability);
  const cardIds = (comp) => comp.candidate.cards.map((c) => c.id);
  const bindIds = (comp) => comp.candidate.bindings.map((b) => b.id);
  /**
   * The moment an inspector shows: a composition (C1..C4) and a revision (r4) named on the route, else the screen's own.
   * A selection carries its moment, so a card picked on screen 7 (r4) opens at r4, and one on C2 opens on C2.
   */
  function moment(ctx, key, revision) {
    const fk = [...ctx.flags].find((f) => /^C\d+$/.test(f) && D.compositions[f]);
    const fr = [...ctx.flags].find((f) => /^r\d+$/.test(f));
    const k = fk || key;
    const revs = D.compositions[k].revisions.map((r) => r.revision);
    const r = fr && revs.includes(Number(fr.slice(1))) ? Number(fr.slice(1)) : fk ? revs[revs.length - 1] : revision;
    return { key: k, revision: r };
  }
  /** The flags that name a composition's moment, for a link to an inspector. */
  const at = (key, comp) => [key, `r${comp.candidate.revision}`];

  /** A keyboard row (6.8): each [keys, what they do]; drawn by the frame over the canvas, for the focused card or act. */
  function keyHint(items, o = {}) {
    return `<div class="wb-cc-float wb-cc-keyhint${o.cls ? ` ${o.cls}` : ''}" role="note" aria-label="${esc(KB.label)}" data-cc-part="frame">
      ${ic('keyboard', 'wb-i-xs wb-kh-i')}${o.lead ? `<span class="wb-kh-lead">${esc(o.lead)}</span>` : ''}
      ${items.map(([ks, label]) => `<span class="wb-kh">${CC.keys(...ks)}<span>${esc(label)}</span></span>`).join('')}
    </div>`;
  }
  /** The keys of a panel's foot: a compact row. */
  const footKeys = (items) => `<p class="wb-kh-row" aria-label="${esc(KB.label)}">${items.map(([ks, label]) => `<span class="wb-kh">${CC.keys(...ks)}<span>${esc(label)}</span></span>`).join('')}</p>`;
  /** A link the prototype adds to carry the story on (gx-: a build drops it). */
  const story = (href, label) => `<a class="gx-story" href="${esc(href)}">${esc(label)}${ic('arrow-right', 'wb-i-xs')}</a>`;
  /**
   * Bring a part of the open inspector into view just under the frame's fact pinned above it (screen 8's remedies). A
   * target with nothing pinned above it uses the inspector's own scroll option instead.
   */
  function scrollPanel(root, target) {
    const pb = root.querySelector('.wb-cc-insp .wb-cc-pb');
    const t = pb && pb.querySelector(target);
    if (!t) return;
    // a pinned fact before the target covers the panel's top edge: land the target just under it
    const pin = [...pb.querySelectorAll('.wb-ci-fact, .wb-bi-finding .wb-fd-fact')].find((p) => !t.contains(p) && (p.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING));
    const under = pin ? pin.getBoundingClientRect().height - 4 : 0;
    pb.scrollTop = Math.max(0, t.getBoundingClientRect().top - pb.getBoundingClientRect().top + pb.scrollTop - 10 - under);
  }
  /** The links every card and connector on these canvases carries: to its own inspector, at the canvas's moment. */
  const hrefs = (key, comp, binding) => ({
    card: (id) => CC.href('inspect-capability', ...at(key, comp), id),
    binding: binding || ((id) => CC.href('inspect-binding', ...at(key, comp), id)),
  });

  /* ============================================================ overlays (CC.overlay) */
  // Screen 4: the card's anatomy, a design note drawn beside the card it names (gx-: the build draws the card only).
  CC.overlay('compose-anatomy', (geo, o) => {
    const a = o.ccAnatomy;
    const c = a && geo.cards[a.card];
    if (!c) return '';
    const R = c.x + c.w;
    const lx = R + 46;
    // the card's rows: name, id and the revision line in its head (the geometry's head lines), then the marks and the foot
    const rows = [['name', c.y + c.head.name.mid], ['id', c.y + c.head.id.mid], ['revision', c.y + c.head.revision.mid]];
    if (c.ins.length) rows.push(['inputs', c.y + c.ins[0].y]);
    if (c.outs.length) rows.push(['products', c.y + c.outs[0].y]);
    rows.push(['variants', c.y + c.footY + 13]);
    const row = ([k, y]) => {
      const [t, d] = P.parts[k];
      const x0 = k === 'products' ? R + 12 : R + 6;
      return `<g class="gx-anat-row"><path class="gx-anat-lead" d="M${x0} ${y}H${lx - 8}"></path><circle class="gx-anat-dot" cx="${x0}" cy="${y}" r="2.2"></circle><text class="gx-anat-t" x="${lx}" y="${y + 4}"><tspan class="gx-anat-b">${esc(t)}</tspan><tspan class="gx-anat-d" dx="7">${esc(d)}</tspan></text></g>`;
    };
    return `<g class="gx-anat" data-gx="annotation">
      <text class="gx-anat-k" x="${lx}" y="${c.y + 2}">${esc(P.anatomy)}</text>
      ${rows.map(row).join('')}
      <text class="gx-anat-c" x="${lx}" y="${c.y + c.h + 16}">${esc(fill(P.caption, { time: CC.utc(c.card.capability.readAt) }))}</text>
      <text class="gx-anat-s" x="${lx}" y="${c.y + c.h + 34}">${esc(P.sample)}</text>
    </g>`;
  });
  // Screen 6: the input under the pointer while a connector is drawn: a ring that says only "here", and the two contracts
  // side by side in one neutral tag. Nothing compares them (CC4); the ring is the same for every input.
  CC.overlay('compose-hover', (geo, o) => {
    const h = o.ccHover;
    if (!h || !o.drawing) return '';
    const a = geo.cards[o.drawing.from.card];
    const z = geo.cards[h.card];
    const k = z && z.ins.find((p) => p.contractId === h.contractId);
    if (!a || !k) return '';
    const x = z.x; const y = z.y + k.y;
    const lines = [[fill(CN.pairFrom, { card: a.card.id }), o.drawing.from.contractId], [fill(CN.pairTo, { card: z.card.id }), h.contractId]];
    const lw = Math.round(Math.max(...lines.map(([l]) => l.length)) * 6.2) + 16;
    const cw = Math.round(Math.max(...lines.map(([, c]) => c.length)) * 6.3);
    const w = lw + cw + 18;
    const tx = Math.max(4, x - 20 - w); const ty = y + 20;
    return `<a class="wb-cv-drop-at" href="${esc(h.href)}" aria-label="${esc(fill(CN.drop, { card: z.card.id, contract: h.contractId }))}"><circle class="wb-cv-hover" cx="${x}" cy="${y}" r="12.5"></circle></a>
      <g class="wb-cv-pair" transform="translate(${tx} ${ty})"><rect width="${w}" height="50" rx="10"></rect>${lines.map(([l, c], i) => `<text class="wb-cv-pair-l" x="12" y="${20 + i * 18}">${esc(l)}</text><text class="wb-cv-pair-c" x="${lw + 4}" y="${20 + i * 18}">${esc(c)}</text>`).join('')}</g>`;
  });
  // Screen 6, from the menu: the product picked (1) and the input chosen in the list (2), numbered as the form's steps.
  CC.overlay('compose-picked', (geo, o) => {
    const p = o.ccPicked;
    if (!p) return '';
    const a = geo.cards[p.from.card]; const z = geo.cards[p.to.card];
    const pa = a && a.outs.find((k) => k.contractId === p.from.contractId);
    const pz = z && z.ins.find((k) => k.contractId === p.to.contractId);
    const mark = (x, y, n, cls, dx) => `<g class="wb-cv-picked ${cls}"><circle class="wb-cv-picked-r" cx="${x}" cy="${y}" r="11.5"></circle><g transform="translate(${x + dx} ${y - 17})"><circle r="8.5"></circle><text y="3.6" text-anchor="middle">${n}</text></g></g>`;
    return `${pa ? mark(a.x + a.w, a.y + pa.y, 1, 'is-from', 15) : ''}${pz ? mark(z.x, z.y + pz.y, 2, 'is-to', -15) : ''}`;
  });

  /* ======================================================= the inspector on a card */
  /**
   * Screen 5: a card's declaration as read. The frame's fact first (whether the revision it pins is current, whose read,
   * when, the digests), then what the declaration says (intent: its promise and user story), its contracts by role as
   * answered, its scenarios and its outcome variants with their declared meanings. A newer revision lists what differs
   * and offers Take; no longer declared or unreadable shows what the card kept, as kept.
   */
  function capInspector(key, comp, cardId, o = {}) {
    const cand = comp.candidate;
    const card = cardOf(comp, cardId);
    const cap = card.capability;
    const read = o.catalog || CC.catalogAt(comp.updatedAt);
    const state = CC.declStates(comp, { catalog: read })[cardId];
    const readable = state === 'current' || state === 'newer';
    const decl = readable ? CC.cap(cap.capabilityId, cap.definitionDigest) : null;
    const row = read.rows ? read.rows.find((r) => r.capabilityId === cap.capabilityId && r.namespaceId === cap.namespaceId) : null;
    const next = state === 'newer' && row ? CC.cap(cap.capabilityId, row.definitionDigest) : null;

    // 1 the frame's fact (3.4, fact 2), with whose read, when and the digests; it stays in view while the panel scrolls
    const fact = `<div class="wb-ci-fact" data-cc-part="frame">
      <div class="wb-ci-f1">${CC.factDecl(state)}<span class="wb-ci-pin" title="${esc(cap.definitionDigest)}">${ic('revision', 'wb-i-xs')}${esc(CI.pins)} <code>${esc(short(cap.definitionDigest))}</code>${CC.copyBtn(cap.definitionDigest, 'definition digest')}</span></div>
      <div class="wb-ci-f2"><span>${fill(esc(CI.read), { time: time(cap.readAt), who: esc(CC.whoRead(cap.readBy)) })}</span><span class="wb-ci-ans" title="${esc(cap.answerDigest)}">${esc(CI.answer)} <code>${esc(short(cap.answerDigest))}</code></span></div>
      <p class="wb-ci-ft">${esc(K.declaration.text[state])}</p>
    </div>`;

    // 2 a newer revision: one capability against itself (X6), member by member, with no verdict; and Take
    let newer = '';
    if (decl && next) {
      const same = (k) => JSON.stringify(decl[k] ?? null) === JSON.stringify(next[k] ?? null);
      newer = `<section class="wb-ci-newer" data-cc-part="frame" aria-label="${esc(CI.newer)}">
        <p class="wb-ci-nh">${ic('decl-newer', 'wb-i-sm')}<b>${esc(CI.newer)}</b></p>
        <p class="wb-ci-nt">${fill(esc(CI.newerText), { digest: `<code title="${esc(next.definitionDigest)}">${esc(short(next.definitionDigest))}</code>`, declared: next.declaredAt ? time(next.declaredAt) : '' })}</p>
        <p class="wb-ci-dh">${esc(CI.diff)}</p>
        <ul class="wb-ci-diff">${Object.keys(CI.members).map((k) => `<li class="${same(k) ? 'is-same' : 'is-changed'}"><span>${esc(CI.members[k])}</span><b>${esc(same(k) ? CI.same : CI.changed)}</b></li>`).join('')}</ul>
        <form class="wb-form wb-ci-take" method="post" action="#" data-intent="repin"><input type="hidden" name="card" value="${esc(cardId)}"><a class="wb-btn wb-btn-primary wb-btn-sm" href="${esc(o.takeHref || '#')}">${ic('decl-newer', 'wb-i-sm')}${esc(K.declaration.take)}</a></form>
        <p class="wb-ci-note">${esc(CI.takeNote)}</p>
      </section>`;
    }

    // 3 no longer declared, or unreadable just now: what the card kept, as kept; never a blank (CC13)
    const absent = readable ? '' : CC.absence({ icon: 'card', title: CI.keptTitle, text: CI.kept[state], tone: 'quiet' });

    // 4 intent, as declared: its promise (four lines, then Show all) and its user story (the details read)
    const more = `ci-more-${esc(cardId)}`;
    const intent = decl ? `<section class="wb-cc-section wb-ci-intent" data-cc-part="declaration"><h3 class="wb-cc-h">${esc(CI.declared)}</h3>
      <div class="wb-ci-txt wb-ci-clamp"><p class="wb-ci-l">${esc(CI.promise)}</p>${decl.promise.length > 200 ? `<input class="visually-hidden wb-ci-more-in" type="checkbox" id="${more}"><p class="wb-ci-p">${esc(decl.promise)}</p><label class="wb-ci-more" for="${more}"><span class="wb-ci-closed">${esc(CI.more)}</span><span class="wb-ci-open">${esc(CI.less)}</span></label>` : `<p class="wb-ci-p">${esc(decl.promise)}</p>`}</div>
      <div class="wb-ci-txt"><p class="wb-ci-l">${esc(CI.story)}</p>${decl.userStory ? `<p class="wb-ci-p">${esc(decl.userStory)}</p>` : `<p class="wb-ci-none">${esc(CI.storyNone)}</p>`}</div>
    </section>` : '';

    // 5 contracts by role, as answered; which roles are inputs and products is policy (CC14). Each with what it is bound to
    const { ins, outs, others } = CC.portsOf(card);
    const bst = CC.bindingStates(comp, { check: o.check, checkState: o.checkState });
    const endOf = (b, dir) => (dir === 'in' ? b.to : b.from);
    const binds = (k, dir) => cand.bindings.filter((b) => { const e = endOf(b, dir); return e.card === cardId && e.role === k.role && e.contractId === k.contractId; });
    const bindRow = (b, dir) => {
      const e = dir === 'in' ? b.from : b.to;
      const other = cardOf(comp, e.card);
      return `<li class="wb-ci-b">${CC.factBinding(bst[b.id] || 'unchecked')}<a href="${esc(o.bindingHref ? o.bindingHref(b.id) : CC.href('inspect-binding', ...at(key, comp), b.id))}">${esc(dir === 'in' ? K.outline.from : K.outline.to)} <b>${esc(other ? capName(other) : e.card)}</b></a><code class="wb-ol-bid">${esc(b.id)}</code></li>`;
    };
    const port = (k, dir) => {
      const bs = binds(k, dir);
      return `<li class="wb-ci-port"><div class="wb-ci-ph">${ic(dir === 'in' ? 'input-mark' : 'product-mark', 'wb-i-xs')}<code class="wb-ci-contract">${esc(k.contractId)}</code><code class="wb-ci-role">${esc(k.role)}</code></div>
        ${bs.length ? `<ul class="wb-ci-binds">${bs.map((b) => bindRow(b, dir)).join('')}</ul>` : `<p class="wb-ci-none">${esc(K.outline.none)}${dir === 'out' && o.connectHref ? `<a class="wb-ci-connect" href="${esc(o.connectHref)}">${ic('connect', 'wb-i-xs')}${esc(CI.connect)}</a>` : ''}</p>`}</li>`;
    };
    const group = (label, list, dir) => (list.length ? `<div class="wb-ci-group"><p class="wb-ci-gl">${esc(label)}<small>${list.length}</small></p><ul>${list.map((k) => port(k, dir)).join('')}</ul></div>` : '');
    const contracts = `<section class="wb-cc-section" data-cc-part="declaration"><h3 class="wb-cc-h">${esc(CI.contracts)}</h3>
      ${group(K.card.inputs, ins, 'in')}${group(K.card.products, outs, 'out')}
      ${others.length ? `<div class="wb-ci-group"><p class="wb-ci-gl">${esc(CI.others)}<small>${others.length}</small></p><ul>${others.map((k) => `<li class="wb-ci-port"><div class="wb-ci-ph">${ic('contract', 'wb-i-xs')}<code class="wb-ci-contract">${esc(k.contractId)}</code><code class="wb-ci-role">${esc(k.role)}</code></div></li>`).join('')}</ul><p class="wb-ci-sub">${esc(CI.othersNote)}</p></div>` : ''}
      <p class="wb-ci-sub">${esc(CI.contractsNote)}</p>
    </section>`;

    // 6 scenarios and 7 outcome variants: the declaration's words, or what the card kept (codes and a count)
    const scen = decl
      ? `<ul class="wb-ci-scens">${decl.scenarios.map((s) => `<li class="wb-ci-scen"><code>${esc(s.id)}</code><dl>${['given', 'when', 'then'].map((k) => `<div><dt>${esc(CI[k])}</dt><dd>${esc(s[k])}</dd></div>`).join('')}</dl></li>`).join('')}</ul>`
      : `<p class="wb-ci-none">${esc(fill(CI.scenariosKept, { count: cap.scenarioCount }))}</p>`;
    const scenarios = `<section class="wb-cc-section" data-cc-part="declaration"><h3 class="wb-cc-h">${esc(CI.scenarios)}<small class="wb-ci-count">${decl ? decl.scenarios.length : cap.scenarioCount}</small></h3>${scen}</section>`;
    const vlist = decl ? decl.variants.map((v) => [v.code, v.meaning]) : (cap.variants || []).map((code) => [code, null]);
    const variants = `<section class="wb-cc-section" data-cc-part="declaration"><h3 class="wb-cc-h">${esc(CI.variants)}<small class="wb-ci-count">${vlist.length}</small></h3>
      <ul class="wb-ci-vars">${vlist.map(([code, meaning]) => `<li><code>${esc(code)}</code>${meaning ? `<span>${esc(meaning)}</span>` : `<span class="wb-ci-none">${esc(CI.meaningKept)}</span>`}</li>`).join('')}</ul></section>`;

    // 8 from a card: to its capability's circuit, in place (6.8)
    const links = `<section class="wb-cc-section"><a class="wb-ci-link" href="${esc(CC.href('expand'))}">${ic('expand', 'wb-i-sm')}<span>${esc(CI.expand)}</span>${ic('chev-right', 'wb-i-xs')}</a></section>`;

    const foot = `<div class="wb-ci-foot"><form class="wb-form wb-inline-form" method="post" action="#" data-intent="remove"><input type="hidden" name="card" value="${esc(cardId)}"><button class="wb-btn wb-btn-ghost wb-btn-sm wb-ci-del" type="submit" aria-keyshortcuts="Delete">${ic('trash', 'wb-i-sm')}${esc(K.outline.remove)}${CC.keys('Del')}</button></form><span class="wb-ci-undo">${esc(KB.undoNote)}</span></div>`;
    return {
      title: capName(card),
      kicker: `${esc(fill(CI.kicker, { card: cardId }))} · <code>${esc(cap.capabilityId)}</code>`,
      icon: 'card',
      body: `<section class="wb-cc-section wb-ci-state">${fact}${newer}${absent}</section>${intent}${contracts}${scenarios}${variants}${links}`,
      foot,
    };
  }

  /* ==================================================== the inspector on a binding */
  /**
   * Screens 7, 8 and 9 (and 6's dropped state): one inspector for a binding. Its two ends side by side as declared and
   * unjudged; what made it (the trail's entry); the frame's fact and the estate's finding through its view, with the
   * remedies it names; or the absence that stands for it (unchecked, not published). Ask OV3 why, apart from the
   * finding; Remove.
   */
  function bindingInspector(key, comp, bid, o = {}) {
    const cand = comp.candidate;
    const b = bindOf(comp, bid);
    const st = CC.bindingStates(comp, { check: o.check, checkState: o.checkState })[bid];
    const A = cardOf(comp, b.from.card);
    const Z = cardOf(comp, b.to.card);
    const end = (dir, card, e) => `<div class="wb-bi-end">
        <p class="wb-bi-dir">${ic(dir === 'from' ? 'product-mark' : 'input-mark', 'wb-i-xs')}${esc(dir === 'from' ? BI.from : BI.to)}</p>
        <a class="wb-bi-cap" href="${esc(CC.href('inspect-capability', ...at(key, comp), card.id))}">${esc(capName(card))}</a>
        <span class="wb-bi-ids"><code class="wb-ol-bid">${esc(card.id)}</code><code class="wb-ci-role">${esc(e.role)}</code></span>
        <code class="wb-bi-contract">${esc(e.contractId)}</code>
      </div>`;
    const ends = `<div class="wb-bi-ends" data-cc-part="declaration"><h3 class="wb-cc-h">${esc(BI.ends)}</h3>
      <div class="wb-bi-pair">${end('from', A, b.from)}<span class="wb-bi-arrow" aria-hidden="true">${ic('arrow-right', 'wb-i-xs')}</span>${end('to', Z, b.to)}</div>
      <p class="wb-bi-note">${esc(BI.endsNote)}</p></div>`;

    // what made it: the revision that first drew it, by an edit, a remedy or a proposal's part (CC6, CC9)
    const src = D.compositions[key];
    const rev = src && src.revisions.find((r) => r.bindings.includes(bid) && r.revision <= cand.revision);
    const how = !rev ? '' : rev.by === 'remedy' ? fill(BI.byRemedy, { binding: rev.ref.binding }) : rev.by === 'proposal' ? fill(BI.byProposal, { part: rev.ref.part }) : BI.byEdit;
    const origin = rev ? `<p class="wb-bi-origin" data-cc-part="frame">${ic('history', 'wb-i-xs')}<span>${fill(esc(BI.drawn), { revision: rev.revision, time: time(rev.at) })} · ${esc(how)}</span>${rev.by === 'proposal' ? `<a href="#">${ic('chat', 'wb-i-xs')}${esc(BI.turn)}</a>` : ''}</p>` : '';

    // the estate's finding, under the frame's fact; or the absence that stands for one (CC4, CC5, CC13)
    const judged = st.state === 'checked' || st.state === 'stale';
    const held = st.state === 'checked' ? st.holds : !!(st.was && st.was.holds);
    let finding;
    if (judged) {
      finding = CC.finding(st.check, bid, { composition: comp, tab: o.tab, applyHref: o.applyHref, remedies: held ? false : undefined, id: `fd-${bid}` });
    } else {
      const ab = {
        unchecked: { icon: 'bind-unchecked', title: BI.none, text: K.binding.text.unchecked, tone: 'quiet', action: `<form class="wb-form" method="post" action="#" data-intent="check"><button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit" title="${esc(K.status.checkNote)}">${ic('refresh', 'wb-i-sm')}${esc(K.status.checkNow)}</button></form>` },
        'not-published': { icon: 'gap', title: BI.notJudged, text: BI.notPublishedText, tone: 'quiet' },
        unavailable: { icon: 'signal-off', title: K.status.unavailable, text: K.binding.text.unavailable, tone: 'warn' },
      }[st.state];
      finding = `<div class="wb-fd"><div class="wb-fd-fact" data-cc-part="frame"><div class="wb-fd-l1">${CC.factBinding(st.state)}</div><div class="wb-fd-l2"><span>${esc(fill(K.status.current, { revision: cand.revision }))}</span></div></div>${CC.absence(ab)}</div>`;
    }
    const chk = st.check;
    const whole = chk && st.state === 'checked'
      ? `<p class="wb-bi-whole" data-cc-part="frame">${ic('finding', 'wb-i-xs')}<span>${esc(chk.answer.admissible ? K.status.admissible : K.status.notAdmissible)}${chk.answer.findings.length ? ` · ${esc(fill(BI.wholeCount, { count: chk.answer.findings.length }))}` : ''}</span><a href="${esc(CC.href('findings'))}">${esc(K.inspector.findings)}${ic('chev-right', 'wb-i-xs')}</a></p>`
      : '';

    // Ask OV3 why: inference, apart from the finding (CC9); an objective approved before it runs (W1). Remove: an edit
    const fails = judged && !held;
    const foot = `<div class="wb-bi-foot">
      <div class="wb-bi-acts">${fails ? `<a class="wb-btn wb-btn-ghost wb-btn-sm wb-bi-ask" href="${esc(CC.href('why'))}">${MINI}<span>${esc(BI.ask)}</span></a>` : ''}<form class="wb-form wb-inline-form" method="post" action="#" data-intent="unbind"><input type="hidden" name="binding" value="${esc(bid)}"><a class="wb-btn wb-btn-ghost wb-btn-sm wb-ci-del" href="${esc(o.removeHref || '#')}" aria-label="${esc(K.outline.unbind)}" aria-keyshortcuts="Delete">${ic('unbind', 'wb-i-sm')}${esc(BI.remove)}${CC.keys('Del')}</a></form></div>
      <p class="wb-bi-asknote">${ic(fails ? 'shield' : 'undo', 'wb-i-xs')}<span>${esc(fails ? K.ov3.note : KB.undoNote)}</span></p>
    </div>`;
    return {
      title: fill(BI.title, { id: bid }),
      kicker: `${esc(capName(A))} → ${esc(capName(Z))}`,
      icon: 'binding',
      body: `<section class="wb-cc-section wb-bi-claim">${ends}${origin}</section><section class="wb-cc-section wb-bi-finding" id="wb-bi-finding">${finding}${whole}</section>`,
      foot,
    };
  }


  /* ================================================================ 4 place */
  CC.screen('place', {
    variants: [['resolving', 'The card resolving: its declaration being read']],
    render(ctx) {
      const comp = D.composition('C1', { revision: 1 });
      const card = comp.candidate.cards[0];
      const capId = card.capability.capabilityId;
      // On a phone, Add closes the catalog's sheet: the outline shows the card being read, then resolved (sheet: false)
      if (ctx.variant === 'resolving') {
        return CC.page({
          composition: comp,
          catalog: { read: D.catalog.mon, highlight: capId },
          sheet: false,
          canvas: { resolving: [card.id] },
          stage: `<div class="wb-cc-float wb-pl-reading" role="status" data-cc-part="frame"><span class="wb-pulse wb-busy" aria-hidden="true"></span><div class="wb-pl-rt"><b>${esc(fill(P.reading, { card: card.id }))}</b><span>${esc(P.readingText)}</span></div>${story(CC.href('place'), P.resolved)}</div>`,
        });
      }
      return CC.page({
        composition: comp,
        catalog: { read: D.catalog.mon, highlight: capId, onCanvas: { [capId]: card.id } },
        sheet: false,
        canvas: { focused: card.id, overlays: ['compose-anatomy'], ccAnatomy: { card: card.id }, href: hrefs('C1', comp) },
        stage: keyHint([[['Enter'], KB.inspect], [['←', '→'], KB.along], [['Shift', 'F10'], KB.menu], [['Delete'], KB.remove]], { lead: fill(KB.focus, { card: card.id }) }),
        toast: { text: fill(P.placed, { name: capName(card), card: card.id }), undo: true },
      });
    },
  });

  /* ==================================================== 5 inspect-capability */
  const CAP_VARIANTS = ['newer', 'taken', 'gone', 'unreadable'];
  CC.screen('inspect-capability', {
    variants: [['newer', 'A newer revision is declared: Take it'], ['taken', 'After taking it: r9, its findings stale'], ['gone', 'No longer declared'], ['unreadable', 'Unreadable just now']],
    render(ctx) {
      const v = CAP_VARIANTS.includes(ctx.variant) ? ctx.variant : null;
      // the story's r3: three cards placed, nothing bound yet; or the moment a selection names (C2, r7, ...)
      const m = v ? { key: 'C1', revision: v === 'taken' ? 9 : 8 } : moment(ctx, 'C1', 3);
      const comp = D.composition(m.key, { revision: m.revision, ...(v === 'taken' ? { check: 'K5' } : {}) });
      // Tuesday's read declares normalize's newer revision; the drift read also lost one capability and failed one read
      const catalog = v === 'newer' ? D.catalog.tue : v === 'gone' || v === 'unreadable' ? D.catalog.drift : undefined;
      const ids = cardIds(comp);
      const dflt = v === 'gone' ? 'c4' : v === 'unreadable' ? 'c1' : ids.includes('c2') ? 'c2' : ids[0];
      const cardId = pick(ctx, ids, dflt);
      const links = v ? { card: (id) => CC.href('inspect-capability', v, id), binding: (id) => CC.href('inspect-binding', ...at(m.key, comp), id) } : hrefs(m.key, comp);
      return CC.page({
        composition: comp,
        canvas: { selected: cardId, catalog, href: links },
        inspector: cardId ? capInspector(m.key, comp, cardId, { catalog, takeHref: CC.href('inspect-capability', 'taken'), connectHref: CC.href('connect', 'menu') }) : false,
        toast: v === 'taken' ? { text: fill(CI.taken, { card: cardId, revision: comp.candidate.revision }), undo: true } : undefined,
      });
    },
  });

  /* ================================================================ 6 connect */
  CC.screen('connect', {
    variants: [['dropped', 'Dropped: a candidate binding, unchecked'], ['menu', 'The same act from a menu, with no pointer']],
    render(ctx) {
      // the story's binding (b1, drawn at r4): its two ends are the drag's
      const after = D.composition('C1', { revision: 4, check: null });
      const b = bindOf(after, 'b1');
      if (ctx.variant === 'dropped') {
        return CC.page({
          composition: after,
          canvas: { selected: b.id, href: hrefs('C1', after, (id) => CC.href('connect', 'dropped', id)) },
          inspector: bindingInspector('C1', after, b.id),
          stage: `<div class="wb-cc-float wb-cn-drop" role="status" data-cc-part="frame"><span class="wb-cn-ico">${ic('bind-unchecked', 'wb-i-sm')}</span><div class="wb-cn-dt"><b>${esc(fill(CN.droppedTitle, { binding: b.id }))}</b><span>${esc(fill(CN.droppedNote, { revision: after.candidate.revision }))}</span></div>${story(CC.href('binding-holds'), CN.next)}</div>`,
          toast: { text: fill(CN.dropped, { binding: b.id }), undo: true },
        });
      }
      const comp = D.composition('C1', { revision: 3 });
      const from = cardOf(comp, b.from.card);
      if (ctx.variant === 'menu') {
        const { outs } = CC.portsOf(from);
        const others = comp.candidate.cards.filter((c) => c.id !== from.id);
        const opt = (name, value, checked, icon, k) => `<label class="wb-cn-opt"><input type="radio" name="${name}" value="${esc(value)}"${checked ? ' checked' : ''}><span class="wb-cn-ot">${ic(icon, 'wb-i-xs')}<code class="wb-ci-contract">${esc(k.contractId)}</code><code class="wb-ci-role">${esc(k.role)}</code></span></label>`;
        const head = (c) => `<p class="wb-cn-gh">${ic('card', 'wb-i-xs')}<b>${esc(capName(c))}</b><code class="wb-ol-bid">${esc(c.id)}</code></p>`;
        const body = `<form class="wb-form wb-cn-form" method="post" action="#" data-intent="bind"><input type="hidden" name="intent" value="bind">
          <p class="wb-cn-lede">${esc(CN.menuLede)}</p>
          <fieldset class="wb-cn-step"><legend><span class="wb-cn-n">1</span>${esc(CN.step1)}</legend>${head(from)}
            ${outs.map((k) => opt('from', `${from.id}:${k.role}:${k.contractId}`, k.contractId === b.from.contractId, 'product-mark', k)).join('')}</fieldset>
          <fieldset class="wb-cn-step"><legend><span class="wb-cn-n">2</span>${esc(CN.step2)}</legend><p class="wb-cn-note">${ic('info', 'wb-i-xs')}<span>${esc(K.outline.offerNote)}</span></p>
            ${others.map((c) => { const ins = CC.portsOf(c).ins; return ins.length ? `<div class="wb-cn-group">${head(c)}${ins.map((k) => opt('to', `${c.id}:${k.role}:${k.contractId}`, c.id === b.to.card && k.contractId === b.to.contractId, 'input-mark', k)).join('')}</div>` : ''; }).join('')}</fieldset>
          <div class="wb-cn-acts"><a class="wb-btn wb-btn-primary wb-btn-sm" href="${esc(CC.href('connect', 'dropped'))}">${ic('connect', 'wb-i-sm')}${esc(K.outline.bind)}</a><a class="wb-btn wb-btn-quiet wb-btn-sm" href="${esc(CC.href('connect'))}">${esc(CN.cancel)}</a></div>
          <p class="wb-cn-sub">${esc(CN.formNote)}</p>
        </form>`;
        return CC.page({
          composition: comp,
          canvas: { focused: from.id, overlays: ['compose-picked'], ccPicked: { from: b.from, to: b.to }, href: hrefs('C1', comp) },
          inspector: { title: fill(CN.menuTitle, { card: from.id }), kicker: esc(CN.menuKicker), icon: 'connect', body, foot: footKeys([[['↑', '↓'], KB.choose], [['Enter'], KB.bind], [['Esc'], KB.cancel]]) },
        });
      }
      // dragging: the connector follows the pointer, here over the input it will be dropped on (over a mark: no hint)
      const geo = CC.geometry(comp);
      const z = geo.cards[b.to.card];
      const k = z.ins.find((p) => p.role === b.to.role && p.contractId === b.to.contractId);
      return CC.page({
        composition: comp,
        canvas: { drawing: { from: b.from, to: { x: z.x, y: z.y + k.y }, hint: false }, overlays: ['compose-hover'], ccHover: { card: b.to.card, contractId: b.to.contractId, href: CC.href('connect', 'dropped') }, href: hrefs('C1', comp) },
        stage: `<div class="wb-cc-float wb-cn-drag" role="status" data-cc-part="frame"><span class="wb-cn-ico">${ic('connect', 'wb-i-sm')}</span><div class="wb-cn-dt"><b>${fill(esc(CN.drag), { card: esc(from.id) })} <code>${esc(b.from.contractId)}</code></b><span>${esc(CN.dragText)}</span></div><span class="wb-kh">${CC.keys('Esc')}<span>${esc(KB.cancel)}</span></span></div>`,
      });
    },
    after() { wireDrag(); },
  });

  /**
   * The prototype's connector drag on screen 6 (CD5: an enhancement; the build's script submits the bind form the menu
   * posts). Press on any product mark and drag: the one renderer draws the connector to the pointer, every input a target
   * and none pre-judged. Release on an input to drop it there (#connect+dropped); anywhere else, or Esc, cancels.
   * Wired once, in the capture phase, so the core's card drag never starts from a product mark on this screen.
   */
  let WIRED = false;
  const DRAW = { from: null, swallow: false };
  function wireDrag() {
    if (WIRED) return;
    WIRED = true;
    const onScreen = () => /^#connect(\+(still|embed))*$/.test(decodeURIComponent(location.hash));
    const svg0 = () => document.querySelector('#main svg[data-cc-canvas]');
    const redraw = (o) => {
      const svg = svg0(); if (!svg) return;
      const id = svg.getAttribute('data-cc-canvas');
      const reg = CC.registry.get(id); if (!reg) return;
      const next = { ...reg.o, ...o, id };
      svg.outerHTML = CC.canvas(reg.subject, next);
      CC.registry.set(id, { subject: reg.subject, o: next });
    };
    // the note that says a connector is being drawn: shown while one is, hidden once a drag is cancelled
    const note = (on) => { const n = document.querySelector('#main .wb-cn-drag'); if (n) n.hidden = !on; };
    const point = (e) => {
      const svg = svg0(); const m = svg && svg.getScreenCTM(); if (!m) return null;
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
      return { x: Math.round(p.x), y: Math.round(p.y) };
    };
    // the mark under the pointer, if any: by geometry, the same numbers the renderer drew from (a drawn connector may
    // lie over a mark, so the DOM target can't say). An input of the card the connector starts from is never a target
    // (the renderer's rule and the outline's).
    const near = (pt, side, except) => {
      const svg = svg0(); const reg = svg && CC.registry.get(svg.getAttribute('data-cc-canvas'));
      if (!reg || !pt) return null;
      const geo = CC.geometry(reg.subject);
      for (const c of Object.values(geo.cards)) {
        if (c.card.id === except) continue;
        for (const k of side === 'out' ? c.outs : c.ins) {
          const x = side === 'out' ? c.x + c.w : c.x; const y = c.y + k.y;
          if (Math.hypot(pt.x - x, pt.y - y) < (side === 'out' ? 11 : 16)) return { card: c.card.id, role: k.role, contractId: k.contractId, x, y };
        }
      }
      return null;
    };
    document.addEventListener('pointerdown', (e) => {
      if (!onScreen() || e.button !== 0 || !(e.target.closest && e.target.closest('#main svg[data-cc-canvas]'))) return;
      const out = near(point(e), 'out');
      if (!out) return;
      e.stopPropagation(); e.preventDefault();
      DRAW.from = { card: out.card, role: out.role, contractId: out.contractId };
      note(true);
      redraw({ drawing: { from: DRAW.from, to: point(e) }, overlays: [], ccHover: null });
    }, true);
    document.addEventListener('pointermove', (e) => {
      if (!DRAW.from) return;
      const pt = point(e); if (!pt) return;
      const over = near(pt, 'in', DRAW.from.card);
      redraw({ drawing: { from: DRAW.from, to: over ? { x: over.x, y: over.y } : pt, hint: !over }, overlays: over ? ['compose-hover'] : [], ccHover: over ? { card: over.card, contractId: over.contractId, href: CC.href('connect', 'dropped') } : null });
    }, true);
    const end = (e, cancel) => {
      if (!DRAW.from) return;
      const over = !cancel && near(point(e), 'in', DRAW.from.card);
      DRAW.from = null; DRAW.swallow = true;
      setTimeout(() => { DRAW.swallow = false; }, 0);
      if (over) { location.hash = CC.href('connect', 'dropped'); return; }
      note(false);
      redraw({ drawing: undefined, overlays: [], ccHover: null });
    };
    document.addEventListener('pointerup', (e) => end(e, false), true);
    document.addEventListener('click', (e) => { if (DRAW.swallow) { e.preventDefault(); e.stopPropagation(); } }, true);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') end(e, true); });
  }

  /* ========================================================== 7 binding-holds */
  CC.screen('binding-holds', {
    variants: [['today', 'Today: no check is published'], ['stale', 'A finding made for an earlier revision']],
    render(ctx) {
      const v = ctx.variant === 'today' || ctx.variant === 'stale' ? ctx.variant : null;
      // the story's r4 and the check kept for it (K1); stale: K3, made for r6, kept while the candidate is at r7
      const comp = v === 'stale' ? D.composition('C1', { revision: 7, check: 'K3' }) : D.composition('C1', { revision: 4, ...(v === 'today' ? { check: null } : {}) });
      const checkState = v === 'today' ? 'not-published' : undefined;
      const bid = pick(ctx, bindIds(comp), 'b1');
      return CC.page({
        composition: comp,
        canvas: { selected: bid, checkState, href: hrefs('C1', comp, (id) => CC.href('binding-holds', ...(v ? [v] : []), id)) },
        inspector: { ...bindingInspector('C1', comp, bid, { checkState }), scroll: '#wb-bi-finding' },
        status: v === 'today' ? { checkNow: false } : {},
      });
    },
  });

  /* ========================================================== 8 binding-fails */
  CC.screen('binding-fails', {
    variants: [['authority', 'About authority, with no remedy named'], ['applied', 'A remedy applied: your own edit, r6']],
    render(ctx) {
      if (ctx.variant === 'authority') {
        // C2: the report's product bound into a worker flight capability; the estate refuses it for authority
        const comp = D.composition('C2');
        const bid = pick(ctx, bindIds(comp), 'b1');
        return CC.page({
          composition: comp,
          canvas: { selected: bid, href: hrefs('C2', comp, (id) => CC.href('binding-fails', 'authority', id)) },
          inspector: bindingInspector('C2', comp, bid),
        });
      }
      if (ctx.variant === 'applied') {
        // R1 applied (r6, by remedy): b2 removed, b3 drawn from c2's product; K2 kept, now for an earlier revision
        const before = D.composition('C1', { revision: 5 });
        const comp = D.composition('C1', { revision: 6, check: 'K2' });
        const d = CC.diff(before.candidate, comp.candidate);
        const bid = pick(ctx, bindIds(comp), d.bindings.added[0].id);
        return CC.page({
          composition: comp,
          canvas: { selected: bid, href: hrefs('C1', comp, (id) => CC.href('binding-fails', 'applied', id)) },
          inspector: bindingInspector('C1', comp, bid),
          toast: { text: fill(BI.applied, { revision: comp.candidate.revision, removed: d.bindings.removed.map((x) => x.id).join(', '), added: d.bindings.added.map((x) => x.id).join(', ') }), undo: true },
        });
      }
      // the story's r5: b2 offers the statements straight to the analysis; K2 answers it does not hold
      const comp = D.composition('C1', { revision: 5 });
      const bid = pick(ctx, bindIds(comp), 'b2');
      const st = CC.bindingStates(comp)[bid];
      // the capability a remedy names, where it is already on the canvas: named, nothing done to it (CC6)
      const kept = st.check && st.check.answer.bindings.find((x) => x.id === bid);
      const badges = {};
      for (const r of (kept && !kept.holds && kept.findings[0].remedies) || []) {
        const on = r.capabilityId && comp.candidate.cards.find((c) => c.capability.capabilityId === r.capabilityId);
        if (on) badges[on.id] = { text: BI.remedyHere, icon: 'remedy', tone: 'neutral' };
      }
      return CC.page({
        composition: comp,
        canvas: { selected: bid, badges, href: hrefs('C1', comp, (id) => CC.href('binding-fails', id)) },
        inspector: bindingInspector('C1', comp, bid, { applyHref: CC.href('binding-fails', 'applied') }),
      });
    },
    // the remedies the estate names in view (or that it names none), landed just under the pinned fact: core's scroll
    // puts a target at the box's top, where the pinned fact would cover it
    after(root, ctx) { if (ctx.variant !== 'applied') scrollPanel(root, '.wb-fd-rem'); },
  });

  /* ======================================================== 9 inspect-binding */
  CC.screen('inspect-binding', {
    variants: [['data', 'The finding’s Data tab'], ['removed', 'Removed, with Undo: r8']],
    render(ctx) {
      if (ctx.variant === 'removed') {
        // b5 removed by your edit (r8); K4, made for r7, is kept and stale until the estate checks r8
        const comp = D.composition('C1', { revision: 8, check: 'K4' });
        return CC.page({
          composition: comp,
          canvas: { href: hrefs('C1', comp) },
          toast: { text: fill(BI.removed, { binding: 'b5', revision: comp.candidate.revision }), undo: true },
        });
      }
      // the story's r7: OV3's proposal applied; b5 offers the fundamentals straight to the analysis, and does not hold.
      // Or the moment a selection names (#inspect-binding+C1+r5+b2).
      const data = ctx.variant === 'data';
      const m = data ? { key: 'C1', revision: 7 } : moment(ctx, 'C1', 7);
      const comp = D.composition(m.key, { revision: m.revision });
      const ids = bindIds(comp);
      const bid = pick(ctx, ids, ids.includes('b5') ? 'b5' : ids[ids.length - 1]);
      const removed = CC.href('inspect-binding', 'removed');
      const story7 = m.key === 'C1' && m.revision === 7;
      return CC.page({
        composition: comp,
        canvas: { selected: bid, href: hrefs(m.key, comp, (id) => CC.href('inspect-binding', ...(data ? ['data'] : at(m.key, comp)), id)) },
        inspector: bid ? { ...bindingInspector(m.key, comp, bid, { tab: data ? 'data' : undefined, applyHref: story7 ? removed : '#', removeHref: story7 && bid === 'b5' ? removed : '#' }), scroll: data ? '#wb-bi-finding' : undefined } : false,
      });
    },
  });
})();
