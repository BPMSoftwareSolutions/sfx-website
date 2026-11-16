// Screens 10-15 (owner: the compose-more screen agent): findings, expand, altitudes, viewpoints, drift, outline.
// Each is CC.page with the one canvas renderer; what is new here is the frame's own: the candidate's findings panel, the
// circuit panel, the altitude bar, the viewpoint bar, the drift panel and the outline bar. Every word about a capability,
// a contract or a finding comes from CC_DATA (its reads, kept answers and views); the frame's words are CC_DATA.copy
// (js/samples/compose-more.js adds this group's).
(() => {
  'use strict';
  const { esc, ic, short, time, fill } = CC;
  const D = CC_DATA;
  const K = D.copy;
  const M = D.composeMore;

  /* ------------------------------------------------------------------ helpers */
  const cardOf = (comp, id) => comp.candidate.cards.find((c) => c.id === id);
  const nameOf = (card) => CC.capName(card.capability);
  const dig = (d, what) => `<code title="${esc(d)}">${esc(short(d))}</code>${CC.copyBtn(d, what)}`;
  const at = (doc, pointer) => pointer.slice(1).split('/').reduce((v, k) => (v && typeof v === 'object' ? v[k.replace(/~1/g, '/').replace(/~0/g, '~')] : undefined), doc);
  /** A record's status, labeled and toned through its own view (the view's outcomeStatus), never by this screen. */
  function statusOf(rec) {
    const v = D.views[rec.contractId];
    if (!v || !v.outcomeStatus) return null;
    const code = at(rec, v.outcomeStatus.pointer);
    return typeof code === 'string' ? CC.codeLabel(rec.contractId, v.outcomeStatus.map, code) : null;
  }
  const chip = (lab) => `<span class="wb-out-chip wb-out-${esc(lab.tone)}"><i aria-hidden="true"></i>${esc(lab.label)}</span>`;
  /** A binding's two ends: the product it offers and the input it is offered to, each by its declared contract. */
  function ends(comp, b) {
    const end = (e, to) => { const c = cardOf(comp, e.card); return `<span class="wb-cf-end${to ? ' is-to' : ''}">${to ? ic('arrow-right', 'wb-i-xs wb-cf-to') : ''}<b>${esc(c ? nameOf(c) : e.card)}</b> <code>${esc(e.contractId)}</code></span>`; };
    return `<span class="wb-cf-ends">${end(b.from)}${end(b.to, true)}</span>`;
  }
  const checkNow = () => `<form class="wb-form wb-cf-now" method="post" action="#" data-intent="check"><button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${ic('refresh', 'wb-i-sm')}${esc(K.status.checkNow)}</button><span>${esc(K.status.checkNote)}</span></form>`;

  /* ------------------------------------------------- 10 the candidate's findings */
  /** One binding of the candidate: the frame's fact, its ends, its finding's code through the view; the finding one click in. */
  function bindingRow(comp, b, st, check) {
    const F = K.findingsPanel;
    const kept = check && check.answer.bindings.find((x) => x.id === b.id);
    const rec = kept && kept.findings && kept.findings[0];
    const lab = rec ? statusOf(rec) : null;
    const head = `${CC.factBinding(st || 'unchecked')}<code class="wb-cf-bid">${esc(b.id)}</code>${lab ? chip(lab) : ''}${ends(comp, b)}`;
    if (!rec) return `<li class="wb-cf-b is-plain"><div class="wb-cf-bs">${head}</div></li>`;
    const current = check.candidateDigest === comp.candidate.digest;
    return `<li class="wb-cf-b"><details><summary class="wb-cf-bs">${head}${ic('chev-down', 'wb-i-xs wb-cf-chev')}</summary>
      <div class="wb-cf-bb">${CC.finding(check, b.id, { composition: comp, remedies: current && !kept.holds ? undefined : false })}
        <a class="wb-cf-insp" href="${CC.href('inspect-binding')}">${ic('inspector', 'wb-i-xs')}${esc(F.inspect)}</a></div></details></li>`;
  }
  /** Everything the last check said (screen 10): the check as kept, each binding, and about the whole candidate. */
  function findingsPanel(comp, o = {}) {
    const F = K.findingsPanel; const S = K.status;
    const cand = comp.candidate;
    const check = comp.check || null;
    const st = CC.bindingStates(comp, { checkState: o.checkState });
    const current = !!check && check.candidateDigest === cand.digest;
    // 1. the answer, then the check as kept: when, whose read, the digest it judged, the answer's digest
    let verdict = '';
    if (check) {
      const yes = check.answer.admissible === true;
      const words = current ? (yes ? S.admissible : S.notAdmissible) : fill(yes ? F.wasAdmissible : F.wasNotAdmissible, { revision: check.candidateRevision });
      const held = check.answer.bindings.filter((b) => b.holds).length;
      const all = check.answer.bindings.length;
      verdict = `<div class="wb-cf-verdict"><span class="wb-fact wb-cf-adm ${current ? (yes ? 'ad-yes' : 'ad-no') : 'ad-stale'}" data-cc-part="frame">${ic('admission', 'wb-i-xs')}${esc(words)}</span>${current ? `<span class="wb-cf-count">${esc(fill(all === 1 ? F.summaryOne : F.summary, { held, all }))}</span>` : ''}</div>`;
    }
    const head = !check
      ? (o.checkState === 'not-published'
        ? CC.absence({ icon: 'gap', title: S.notPublished, text: F.notPublishedText })
        : `<div class="wb-cf-check" data-cc-part="frame">${CC.absence({ icon: 'bind-unchecked', title: S.unchecked, text: F.uncheckedText })}${checkNow()}</div>`)
      : `<div class="wb-cf-check${current ? '' : ' is-stale'}" data-cc-part="frame">
          ${verdict}
          <dl class="wb-cc-kv">
            <div><dt>${esc(F.checked)}</dt><dd>${time(check.readAt)} · ${esc(CC.whoRead(check.readBy, check.readByName))}</dd></div>
            <div><dt>${esc(F.judged)}</dt><dd><span class="wb-cf-when${current ? '' : ' is-stale'}">r${check.candidateRevision}, ${esc(current ? F.asItStands : fill(F.staleFor, { now: cand.revision }))}</span><span class="wb-cf-dg">${dig(check.candidateDigest, 'judged candidate digest')}</span></dd></div>
            <div><dt>${esc(F.answer)}</dt><dd><span class="wb-cf-dg">${dig(check.answerDigest, 'answer digest')}</span></dd></div>
          </dl>
          ${current ? '' : `<p class="wb-cf-note">${ic('stale', 'wb-i-xs')}<span>${esc(fill(F.staleNote, { revision: check.candidateRevision, now: cand.revision }))}</span></p>`}
          ${checkNow()}
        </div>`;
    // 2. each binding of the candidate as it stands, and any the check judged that is no longer on it
    const departed = check ? check.answer.bindings.filter((x) => !cand.bindings.some((b) => b.id === x.id)) : [];
    const each = `<section class="wb-cc-section wb-cf-each">
      <h3 class="wb-cc-h">${ic('binding', 'wb-i-xs')}${esc(F.each)}<span class="wb-count">${cand.bindings.length}</span></h3>
      ${cand.bindings.length ? `<ul class="wb-cf-list">${cand.bindings.map((b) => bindingRow(comp, b, st[b.id], check)).join('')}</ul>` : CC.absence({ icon: 'binding', title: K.outline.none })}
      ${departed.length ? `<p class="wb-cf-dep">${ic('unbind', 'wb-i-xs')}<span>${esc(F.departed)}: ${departed.map((x) => `<code>${esc(x.id)}</code>`).join(', ')}</span></p>` : ''}
    </section>`;
    // 3. about the whole: the graph identity as answered, and the estate's findings about the candidate through their view
    let whole;
    if (check) {
      const g = check.answer.graph && check.answer.graph.identity;
      whole = `<section class="wb-cc-section wb-cf-whole${current ? '' : ' is-stale'}">
        <h3 class="wb-cc-h">${ic('finding', 'wb-i-xs')}${esc(F.whole)}${current ? '' : `<span class="wb-cf-for">r${check.candidateRevision}</span>`}</h3>
        ${g ? `<p class="wb-cf-graph" data-cc-part="frame">${ic('binding', 'wb-i-xs')}<span>${esc(F.graph)}</span>${dig(g, 'graph identity')}</p>` : `<p class="wb-cf-graph is-none" data-cc-part="absence">${ic('gap', 'wb-i-xs')}<span>${esc(F.graphNone)}</span></p>`}
        ${check.answer.findings.length ? check.answer.findings.map((r) => CC.view(r, { label: F.whole })).join('') : CC.absence({ icon: 'finding', title: F.wholeNone })}
      </section>`;
    } else {
      whole = `<section class="wb-cc-section wb-cf-whole"><h3 class="wb-cc-h">${ic('finding', 'wb-i-xs')}${esc(F.whole)}</h3><p class="wb-cf-graph is-none" data-cc-part="absence">${ic(o.checkState === 'not-published' ? 'gap' : 'bind-unchecked', 'wb-i-xs')}<span>${esc(F.notAnswered)}</span></p></section>`;
    }
    return `<div class="wb-cf">${head}${each}${whole}</div>`;
  }

  CC.screen('findings', {
    variants: [['stale', 'Stale: the candidate changed since the check'], ['admissible', 'Admissible: every binding holds'], ['today', 'Today: the check not published']],
    render(ctx) {
      const v = ctx.variant;
      const F = K.findingsPanel;
      const comp = v === 'stale' ? D.composition('C1', { revision: 7, check: 'K3' })
        : v === 'admissible' ? D.composition('C1', { revision: 9 })
        : v === 'today' ? D.composition('C1', { revision: 5, check: null })
        : D.composition('C1', { revision: 5 });
      const checkState = v === 'today' ? 'not-published' : undefined;
      const k = comp.check;
      const kicker = !k ? (checkState ? F.kickerNone : F.kickerUnchecked) : k.candidateDigest === comp.candidate.digest ? F.kicker : F.kickerStale;
      return CC.page({
        composition: comp,
        canvas: { checkState },
        status: v === 'today' ? { checkNow: false } : {},
        inspector: { title: K.inspector.findings, kicker: esc(kicker), icon: 'finding', body: findingsPanel(comp, { checkState }) },
      });
    },
  });

  /* ---------------------------------------------------------- 11 a card expanded */
  /** The capability circuit of one card (3.5), as the inspector draws it beside the canvas and as a phone's sheet. */
  function circuitPanel(comp, cardId) {
    const P = K.circuitPanel;
    const card = cardOf(comp, cardId);
    const cap = card.capability;
    const decl = D.declared(cap.capabilityId, cap.definitionDigest);
    const circ = D.circuits[cap.capabilityId];
    const avail = !!(circ && circ.available);
    const { ins } = CC.portsOf(card);
    const read = avail ? M.circuitReads[cap.capabilityId] : null;
    const where = `<section class="wb-cc-section wb-circ-where" data-cc-part="frame">
      <p class="wb-circ-line">${ic('altitude', 'wb-i-xs')}<span>${esc(P.altitude)}</span></p>
      <p class="wb-circ-line">${ic('layout', 'wb-i-xs')}<span>${fill(esc(P.layoutNote), { layout: comp.layout.revision, revision: comp.candidate.revision, digest: `<code title="${esc(comp.candidate.digest)}">${esc(short(comp.candidate.digest))}</code>` })}</span></p>
      <form class="wb-form wb-circ-act" method="post" action="#" data-intent="collapse"><input type="hidden" name="card" value="${esc(cardId)}"><button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${ic('collapse', 'wb-i-sm')}${esc(P.collapse)}</button></form>
    </section>`;
    const items = (list) => `<ul class="wb-circ-items">${list}</ul>`;
    const step = (label, cls, body) => `<li class="wb-circ-step ${cls}"><p class="wb-circ-sl">${esc(label)}</p>${body}</li>`;
    const scen = (s) => `<li><code>${esc(s.id)}</code><dl class="wb-circ-gwt"><div><dt>${esc(P.given)}</dt><dd>${esc(s.given)}</dd></div><div><dt>${esc(P.when)}</dt><dd>${esc(s.when)}</dd></div><div><dt>${esc(P.then)}</dt><dd>${esc(s.then)}</dd></div></dl></li>`;
    const kinds = avail ? [...new Set((circ.navigation || []).map((n) => n.kind))] : [];
    const deeper = avail
      ? `<div class="wb-circ-deep"><p class="wb-circ-dl">${ic('nest', 'wb-i-xs')}${esc(P.deeper)}</p>${kinds.map((k) => `<p class="wb-circ-kind">${esc(k)}</p><ul class="wb-circ-items is-deep">${circ.navigation.filter((n) => n.kind === k).map((n) => `<li><a href="#" title="${esc(P.readItem)}" aria-label="${esc(`${P.readItem}: ${n.label}`)}"><code>${esc(n.label)}</code>${ic('chev-right', 'wb-i-xs')}</a></li>`).join('')}</ul>`).join('')}</div>`
      : `<p class="wb-circ-none" data-cc-part="absence">${ic('gap', 'wb-i-xs')}<span>${esc(K.card.circuitNone)} ${esc(P.deeperFrom)}</span></p>`;
    const circuit = `<section class="wb-cc-section" data-cc-part="declaration">
      <h3 class="wb-cc-h">${ic('stages', 'wb-i-xs')}${esc(K.card.circuit)}</h3>
      <ol class="wb-circ">
        ${step(K.card.circuitIn, 'is-in', items(ins.map((k) => `<li><code class="is-in">${esc(k.contractId)}</code></li>`).join('')))}
        ${step(K.card.circuitEvent, 'is-event', items(decl.scenarios.map(scen).join('')) + deeper)}
        ${step(K.card.circuitOut, 'is-out', items(decl.variants.map((x) => `<li><code>${esc(x.code)}</code><small>${esc(x.meaning)}</small></li>`).join('')))}
      </ol>
    </section>`;
    const asRead = `<section class="wb-cc-section" data-cc-part="frame">
      <h3 class="wb-cc-h">${ic('clock', 'wb-i-xs')}${esc(P.asRead)}</h3>
      <dl class="wb-cc-kv">
        <div><dt>${esc(P.pins)}</dt><dd>${dig(cap.definitionDigest, 'definition digest')}</dd></div>
        <div><dt>${esc(P.details)}</dt><dd>${time(cap.readAt)} · ${esc(CC.whoRead(cap.readBy))}</dd></div>
        ${read ? `<div><dt>${esc(P.circuit)}</dt><dd>${time(read.readAt)} · ${esc(CC.whoRead(read.readBy, read.readByName))}</dd></div><div><dt>${esc(P.answer)}</dt><dd>${dig(read.answerDigest, 'answer digest')}</dd></div>`
          : `<div><dt>${esc(P.circuit)}</dt><dd class="wb-muted" data-cc-part="absence">${esc(P.circuitNone)}</dd></div>`}
      </dl>
      ${read ? `<details class="wb-circ-data"><summary>${ic('database', 'wb-i-xs')}${esc(P.data)}${ic('chev-down', 'wb-i-xs wb-cf-chev')}</summary>${CC.dataPanel(M.circuitRecord(cap.capabilityId, cap.definitionDigest))}</details>` : ''}
    </section>`;
    return `<div class="wb-circ-panel">${where}${circuit}${asRead}</div>`;
  }
  const circuitInspector = (comp, cardId) => ({ title: K.circuitPanel.title, icon: 'stages', kicker: `<code>${esc(cardId)}</code> · ${esc(fill(K.circuitPanel.kicker, { card: nameOf(cardOf(comp, cardId)) }))}`, body: circuitPanel(comp, cardId) });

  CC.screen('expand', {
    variants: [['none', 'A circuit that isn’t available to read']],
    render(ctx) {
      const none = ctx.variant === 'none';
      const comp = none ? M.expandUnavailable() : D.composition('C1', { revision: 8, layout: 7 });
      const cardId = none ? 'c4' : 'c2';
      return CC.page({
        composition: comp,
        canvas: { selected: cardId },
        inspector: circuitInspector(comp, cardId),
        toast: { text: fill(K.circuitPanel.toast, { card: cardId, layout: comp.layout.revision }), undo: true },
      });
    },
  });

  /* ------------------------------------------------------- 12 the altitude control */
  const ALT = [['domain', 'domain'], ['assembly', 'canvas'], ['circuit', 'stages'], ['detailed', 'nest']];
  /** The altitude bar (3.5): the four altitudes from out to in, where you are, what is not published, and the way back. */
  function altitudeBar(comp, here, cardId) {
    const A = K.altitudeBar;
    const card = cardOf(comp, cardId);
    const href = { domain: CC.href('altitudes', 'domain'), assembly: CC.href('altitudes'), circuit: CC.href('altitudes', 'circuit'), detailed: CC.href('altitudes', 'circuit') };
    const steps = ALT.map(([k, icon]) => {
      const on = k === here;
      const inner = here === 'circuit' && k === 'detailed';
      const np = k === 'domain' ? `<span class="wb-badge-soon">${esc(K.tools.notPublished)}</span>` : '';
      const state = on ? `<span class="wb-alt-state"><span class="wb-cc-here">${esc(A.here)}</span>${np}</span>` : np || `<span class="wb-alt-from">${esc(A.from[k])}</span>`;
      const sub = on && k === 'circuit' ? fill(A.inCard, { card: nameOf(card) }) : A.sub[k];
      return `<li class="wb-alt-step${on ? ' is-here' : ''}${k === 'domain' ? ' is-np' : ''}${inner ? ' is-inner' : ''}"><a href="${href[k]}"${on ? ' aria-current="location"' : ''}>${ic(icon, 'wb-i-sm')}<span class="wb-alt-st"><b>${esc(K.altitudes[k])}</b><small>${esc(sub)}</small></span>${state}</a></li>`;
    }).join('');
    const back = here === 'assembly' ? '' : `<a class="wb-btn wb-btn-ghost wb-btn-sm wb-alt-back" href="${CC.href('altitudes')}" title="${esc(A.backNote)}">${ic('canvas', 'wb-i-sm')}${esc(A.back)}</a>`;
    return `<nav class="wb-alt${here === 'domain' ? ' is-np' : ''}" aria-label="${esc(A.label)}" data-cc-part="frame">
      <div class="wb-alt-head"><span class="wb-alt-ico">${ic('altitude', 'wb-i-sm')}</span><div class="wb-alt-t"><b>${esc(A.label)}</b><span>${esc(A.note)}</span></div>${back}</div>
      <ol class="wb-alt-steps">${steps}</ol>
      ${here === 'domain' ? `<p class="wb-alt-np" data-cc-part="absence">${ic('gap', 'wb-i-xs')}<span>${esc(A.domainNone)}</span></p>` : here === 'circuit' ? `<p class="wb-alt-dim">${ic('stages', 'wb-i-xs')}<span>${esc(A.dimmed)}</span></p>` : ''}
    </nav>`;
  }
  /** The canvas at an altitude with no published read: it says so, over the assembly, and draws no level of its own. */
  CC.overlay('cm-domain-np', (geo) => {
    const cx = geo.bounds.w / 2; const cy = Math.min(geo.bounds.h / 2, 300);
    return `<g class="wb-cv-np wb-alt-plate" data-cc-part="absence"><rect x="${cx - 300}" y="${cy - 34}" width="600" height="68" rx="14"></rect><use class="wb-cv-ico" href="#i-domain" x="${cx - 284}" y="${cy - 10}" width="20" height="20"></use><text x="${cx - 256}" y="${cy + 5}">${esc(K.altitudeBar.domainPlate)}</text></g>`;
  });

  CC.screen('altitudes', {
    variants: [['circuit', 'In: one card’s capability circuit'], ['domain', 'Out: the circuit domain, not published']],
    render(ctx) {
      const here = ctx.variant === 'circuit' ? 'circuit' : ctx.variant === 'domain' ? 'domain' : 'assembly';
      const comp = D.composition('C1', { revision: 8, layout: here === 'circuit' ? 7 : 8 });
      const others = comp.candidate.cards.map((c) => c.id).filter((id) => id !== 'c2');
      return CC.page({
        composition: comp,
        toolbar: { altitude: here },
        banner: altitudeBar(comp, here, 'c2'),
        canvas: { selected: here === 'domain' ? undefined : 'c2', dim: here === 'circuit' ? others : [], overlays: here === 'domain' ? ['cm-domain-np'] : [] },
        inspector: here === 'circuit' ? circuitInspector(comp, 'c2') : false,
      });
    },
  });

  /* ------------------------------------------------------------ 13 the viewpoints */
  const VPS = ['capabilities', 'contracts', 'providers', 'workflow', 'orchestration'];
  const PUBLISHED = ['capabilities', 'contracts'];
  /** The viewpoint bar (CD17): what this viewpoint draws, the five, which are not published, and the candidate unchanged. */
  function viewpointBar(comp, vp) {
    const V = K.viewpointBar;
    const cand = comp.candidate;
    const np = !PUBLISHED.includes(vp);
    const tabs = VPS.map((k) => `<a class="wb-vpb-tab${PUBLISHED.includes(k) ? '' : ' is-np'}" href="${CC.href('viewpoints', k)}"${k === vp ? ' aria-current="page"' : ''}>${ic(k === vp ? 'check' : 'viewpoint', 'wb-i-xs')}<span>${esc(K.viewpoints[k])}</span>${PUBLISHED.includes(k) ? '' : `<span class="wb-badge-soon">${esc(K.tools.notPublished)}</span>`}</a>`).join('');
    return `<section class="wb-vpb${np ? ' is-np' : ''}" aria-label="${esc(V.label)}" data-cc-part="frame">
      <div class="wb-vpb-head"><span class="wb-vpb-ico">${ic('viewpoint', 'wb-i-sm')}</span>
        <div class="wb-vpb-t"><b>${esc(V.label)}: ${esc(K.viewpoints[vp])}</b><span>${esc(V.what[vp])}</span></div>
        <p class="wb-vpb-same" title="${esc(cand.digest)}">${ic('meaning', 'wb-i-xs')}<span>${esc(fill(K.status.candidate, { revision: cand.revision }))}</span><code>${esc(short(cand.digest))}</code><small>${esc(V.same)}</small></p></div>
      <nav class="wb-vpb-tabs" aria-label="${esc(K.tools.viewpoint)}">${tabs}</nav>
      ${np ? `<p class="wb-vpb-np" data-cc-part="absence">${ic('gap', 'wb-i-xs')}<span>${esc(fill(K.canvas.viewpointNone, { viewpoint: K.viewpoints[vp].toLowerCase() }))}</span></p>` : `<p class="wb-vpb-note">${ic('shield', 'wb-i-xs')}<span>${esc(V.note)}</span></p>`}
    </section>`;
  }

  CC.screen('viewpoints', {
    variants: [['capabilities', 'Capabilities, the default'], ['providers', 'Providers: not published'], ['workflow', 'Workflow: not published'], ['orchestration', 'Orchestration: not published']],
    render(ctx) {
      const vp = VPS.includes(ctx.variant) ? ctx.variant : 'contracts';
      const comp = D.composition('C1', { revision: 8 });
      return CC.page({ composition: comp, toolbar: { viewpoint: vp }, banner: viewpointBar(comp, vp), canvas: { viewpoint: vp } });
    },
  });

  /* ---------------------------------------------------------- 14 the estate moved */
  /** What the catalog says now about each card (X6), and the findings that a change of pin makes stale. */
  function driftPanel(comp, catalog, o = {}) {
    const R = K.driftPanel;
    const cand = comp.candidate;
    const dst = CC.declStates(comp, { catalog });
    const bst = CC.bindingStates(comp, {});
    const ORDER = ['newer', 'gone', 'unreadable'];
    const moved = cand.cards.filter((c) => dst[c.id] !== 'current').sort((a, b) => ORDER.indexOf(dst[a.id]) - ORDER.indexOf(dst[b.id]));
    const current = cand.cards.length - moved.length;
    const touching = (c) => cand.bindings.filter((b) => b.from.card === c.id || b.to.card === c.id);
    const bindLine = (b) => `<li class="wb-drift-b">${CC.factBinding(bst[b.id])}<code class="wb-cf-bid">${esc(b.id)}</code>${ends(comp, b)}</li>`;
    const block = (c) => {
      const s = dst[c.id]; const cap = c.capability;
      const head = `<div class="wb-drift-h"><code class="wb-ol-bid">${esc(c.id)}</code><b>${esc(nameOf(c))}</b>${CC.factDecl(s)}</div>`;
      const pinned = `<div><dt>${esc(s === 'newer' ? R.pins : R.lastRead)}</dt><dd>${dig(cap.definitionDigest, 'pinned digest')}<small>${fill(esc(R.readAt), { time: time(cap.readAt) })}</small></dd></div>`;
      let body = '';
      if (s === 'newer') {
        const row = catalog.rows.find((r) => r.capabilityId === cap.capabilityId && r.namespaceId === cap.namespaceId);
        const nd = D.declared(cap.capabilityId, row.definitionDigest);
        body = `<dl class="wb-cc-kv">${pinned}<div><dt>${esc(R.declares)}</dt><dd>${dig(row.definitionDigest, 'declared digest')}${nd && nd.declaredAt ? `<small>${fill(esc(R.declaredAt), { time: time(nd.declaredAt) })}</small>` : ''}</dd></div></dl>
          <p class="wb-drift-note">${esc(fill(R.takeNote, { revision: cand.revision }))}</p>
          <div class="wb-row"><form class="wb-form" method="post" action="#" data-intent="repin"><input type="hidden" name="card" value="${esc(c.id)}"><a class="wb-btn wb-btn-primary wb-btn-sm" href="${CC.href('drift', 'stale')}">${ic('decl-newer', 'wb-i-sm')}${esc(R.take)}</a></form><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${CC.href('inspect-capability')}">${ic('inspector', 'wb-i-sm')}${esc(R.inspect)}</a></div>`;
      } else if (s === 'gone') {
        const bs = touching(c);
        body = `<p class="wb-drift-note">${esc(fill(R.goneText, { id: cap.capabilityId }))}</p><dl class="wb-cc-kv">${pinned}</dl>
          ${bs.length ? `<p class="wb-drift-sub">${esc(R.bindings)}</p><ul class="wb-drift-bl">${bs.map(bindLine).join('')}</ul>` : ''}
          <div class="wb-row"><form class="wb-form" method="post" action="#" data-intent="remove"><input type="hidden" name="card" value="${esc(c.id)}"><button class="wb-btn wb-btn-ghost wb-btn-sm wb-drift-danger" type="submit">${ic('trash', 'wb-i-sm')}${esc(R.remove)}</button></form><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${CC.href('inspect-capability')}">${ic('inspector', 'wb-i-sm')}${esc(R.inspect)}</a></div>`;
      } else {
        body = `<p class="wb-drift-note">${esc(R.unreadableText)}</p><dl class="wb-cc-kv">${pinned}</dl>
          <form class="wb-form wb-cf-now" method="get" action="#"><button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${ic('refresh', 'wb-i-sm')}${esc(R.readAgain)}</button><span>${esc(R.readNote)}</span></form>`;
      }
      return `<li class="wb-drift-card dc-${s}" data-cc-part="declaration">${head}${body}</li>`;
    };
    const cards = `<section class="wb-cc-section"><p class="wb-drift-intro">${esc(moved.length ? R.intro : R.allCurrent)}</p>
      ${moved.length ? `<ul class="wb-drift-list">${moved.map(block).join('')}</ul>` : ''}
      ${current ? `<p class="wb-drift-cur">${CC.factDecl('current')}<span>${esc(current === 1 ? R.currentOne : fill(R.current, { count: current }))}: ${cand.cards.filter((c) => dst[c.id] === 'current').map((c) => `<code>${esc(c.id)}</code>`).join(', ')}</span></p>` : ''}
    </section>`;
    const check = comp.check;
    const fresh = check && check.candidateDigest === cand.digest;
    const hit = cand.bindings.filter((b) => moved.some((c) => b.from.card === c.id || b.to.card === c.id));
    let stale;
    if (o.taken) {
      stale = `<p class="wb-drift-note">${esc(fill(R.staleTaken, { card: o.taken, revision: check.candidateRevision, now: cand.revision }))}</p><ul class="wb-drift-bl">${cand.bindings.map(bindLine).join('')}</ul>${checkNow()}`;
    } else if (fresh && moved.length) {
      stale = `<p class="wb-drift-note">${esc(fill(R.staleNow, { revision: cand.revision }))}</p>${hit.length ? `<p class="wb-drift-sub">${esc(R.touches)}</p><ul class="wb-drift-bl">${hit.map(bindLine).join('')}</ul>` : ''}`;
    } else {
      stale = `<p class="wb-drift-note">${esc(fill(R.checkedAgain, { now: cand.revision }))}</p><ul class="wb-drift-bl">${cand.bindings.map(bindLine).join('')}</ul>`;
    }
    return `<div class="wb-drift">${cards}<section class="wb-cc-section" data-cc-part="frame"><h3 class="wb-cc-h">${ic('stale', 'wb-i-xs')}${esc(R.staleTitle)}</h3>${stale}</section></div>`;
  }

  CC.screen('drift', {
    variants: [['stale', 'The newer revision taken: findings stale'], ['checked', 'Checked again']],
    render(ctx) {
      const v = ctx.variant;
      const R = K.driftPanel;
      const comp = v === 'stale' ? D.composition('C1', { revision: 9, check: 'K5' }) : v === 'checked' ? D.composition('C1', { revision: 9 }) : D.composition('C1', { revision: 8 });
      const catalog = v ? CC.catalogAt(comp.updatedAt) : D.catalog.drift;
      const c2 = cardOf(comp, 'c2');
      return CC.page({
        composition: comp,
        canvas: { catalog },
        inspector: { title: R.title, icon: 'catalog', kicker: fill(esc(R.kicker), { time: time(catalog.readAt), who: esc(CC.whoRead(catalog.readBy)) }), body: driftPanel(comp, catalog, { taken: v === 'stale' ? 'c2' : null }) },
        toast: v === 'stale' ? { text: fill(R.toastTaken, { card: c2.id, digest: short(c2.capability.definitionDigest), now: comp.candidate.revision }), undo: true } : undefined,
      });
    },
  });

  /* ------------------------------------------------------------ 15 the outline */
  /** The outline bar: what the outline is for, the way back to the canvas, and the canvas's keyboard (6.8). */
  function outlineBar(comp) {
    const O = K.outlineForm;
    return `<section class="wb-olx" aria-label="${esc(O.title)}" data-cc-part="frame">
      <div class="wb-olx-head"><span class="wb-olx-ico">${ic('outline', 'wb-i-sm')}</span><div class="wb-olx-t"><b>${esc(O.title)}</b><span>${esc(O.note)}</span></div><a class="wb-btn wb-btn-ghost wb-btn-sm wb-olx-back" href="${CC.composeHref(comp)}">${ic('canvas', 'wb-i-sm')}${esc(O.back)}</a></div>
      <details class="wb-olx-keys" open><summary>${ic('keyboard', 'wb-i-xs')}<span>${esc(O.keysTitle)}</span>${ic('chev-down', 'wb-i-xs wb-cf-chev')}</summary>
        <ul class="wb-olx-kl">${O.keys.map(([ks, what]) => `<li>${CC.keys(...ks)}<span>${esc(what)}</span></li>`).join('')}</ul>
        <ul class="wb-olx-modes">${O.modes.map(([icon, name, what]) => `<li>${ic(icon, 'wb-i-xs')}<b>${esc(name)}</b><span>${esc(what)}</span></li>`).join('')}</ul>
      </details>
    </section>`;
  }

  CC.screen('outline', {
    variants: [['empty', 'Nothing placed yet'], ['today', 'Today: the check not published']],
    render(ctx) {
      const v = ctx.variant;
      const comp = v === 'empty' ? D.composition('C1', { revision: 0 }) : v === 'today' ? D.composition('C1', { revision: 8, check: null }) : D.composition('C1', { revision: 8 });
      return CC.page({
        composition: comp,
        outline: 'open',
        banner: outlineBar(comp),
        canvas: v === 'today' ? { checkState: 'not-published' } : {},
        toolbar: v === 'empty' ? { undo: false } : {},
        status: v === 'today' ? { checkNow: false } : {},
      });
    },
    after(root, ctx) {
      // the forms that move, expand and remove a card live in its menu: shown open on the story's moment, at desktop width
      if (ctx.variant || (window.matchMedia && window.matchMedia('(max-width: 767px)').matches)) return;
      const menu = root.querySelector('.wb-ol-card[data-wb-card="c1"] .wb-ol-menu');
      if (menu) menu.open = true;
    },
  });
})();
