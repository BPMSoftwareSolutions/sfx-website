// Screens 1-3 (the foundation; the worked examples the other screen files copy): compositions, empty, catalog.
// A screen is CC.screen(key, {render(ctx), variants}); render returns the whole page, built with CC.shell (any workbench
// page) or CC.page (a composition's page). Every word about a capability, a contract or a finding comes from CC_DATA
// (its reads, its kept answers and its views); the frame's own words come from CC_DATA.copy or are written here.
(() => {
  'use strict';
  const { esc, ic, short, time, fill } = CC;
  const D = CC_DATA;
  const K = D.copy;

  /* ----------------------------------------------------- 1 compositions */
  /** The last check as read, for a row: when, whose read, and what it answered (the frame reads holds and admissible). */
  function lastCheck(comp) {
    const k = comp.check;
    if (!k) return `<span class="wb-comp-check"><span class="wb-cc-sx">${ic('bind-unchecked', 'wb-i-xs')}<span>${esc(K.status.unchecked)}</span></span></span>`;
    const current = k.candidateDigest === comp.candidate.digest;
    const held = k.answer.bindings.filter((b) => b.holds).length;
    const all = k.answer.bindings.length;
    const fact = !current ? CC.factBinding({ state: 'stale', was: { holds: held === all, revision: k.candidateRevision } })
      : held === all ? CC.factBinding('holds') : CC.factBinding('fails');
    return `<span class="wb-comp-check">${fact}<small>${held} of ${all} ${all === 1 ? 'binding holds' : 'bindings hold'} · ${esc(k.answer.admissible ? K.status.admissible : K.status.notAdmissible)}</small><small>${fill(esc(K.status.checked), { time: time(k.readAt) })} · ${esc(CC.whoRead(k.readBy, k.readByName))}</small></span>`;
  }
  function compRow(key, href) {
    const c = D.composition(key);
    const n = c.candidate.cards.length;
    const b = c.candidate.bindings.length;
    return `<div class="wb-comp">
      <span class="wb-comp-thumb" aria-hidden="true">${CC.canvas(c, { readonly: true, labels: false, tight: true })}</span>
      <div class="wb-comp-main">
        <a class="wb-comp-link" href="${href}">${esc(c.title)}</a>
        <span class="wb-comp-meta">
          <span>${ic(c.candidate.basis ? 'derive' : 'pencil', 'wb-i-xs')}${c.candidate.basis ? esc(fill(K.status.derived, { name: c.candidate.basis.name, revision: c.candidate.basis.revision })) : esc(K.status.draft)}</span>
          <span>${ic('card', 'wb-i-xs')}${n} ${n === 1 ? 'card' : 'cards'} · ${b} ${b === 1 ? 'binding' : 'bindings'}</span>
          <span title="${esc(c.candidate.digest)}">${ic('meaning', 'wb-i-xs')}r${c.candidate.revision} <code>${esc(short(c.candidate.digest))}</code></span>
          <span>${ic('clock', 'wb-i-xs')}Updated ${time(c.updatedAt)}</span>
        </span>
      </div>
      ${lastCheck(c)}
      ${CC.menu({ cls: 'wb-comp-menu', place: 'below-end', summaryCls: 'wb-icon-btn wb-sm', summary: ic('dots', 'wb-i-sm'), label: `Options for ${c.title}`,
        body: `${CC.mi('pencil', K.menu.rename)}${CC.mi('copy', K.menu.duplicate)}<div class="wb-msep" role="separator"></div>${CC.mi('trash', K.menu.delete, { danger: true })}` })}
    </div>`;
  }
  function assemblies(state) {
    if (state === 'not-published') return CC.absence({ icon: 'gap', title: 'Not published to the workbench yet', text: 'The estate keeps its admitted assemblies, and publishes no read of them to this consumer yet. Once it does, each one is listed here as the estate declares it.' });
    if (state === 'none') return CC.absence({ icon: 'assembly', title: 'No assemblies are admitted yet', text: 'The estate answered, and lists none. A composition becomes an assembly’s revision only through the estate’s change lifecycle.' });
    if (state === 'sign-in') return CC.absence({ icon: 'key', title: K.catalog.signin, text: 'Assemblies are read with your own SideFX session.', tone: 'warn' });
    const a = D.assemblies.A1;
    return `<div class="wb-asm-list"><div class="wb-asm" data-cc-part="declaration">
      <span class="wb-asm-ico">${ic('assembly')}</span>
      <div class="wb-asm-main"><b><a href="${CC.href('assembly')}">${esc(a.name)}</a></b>
        <span class="wb-asm-meta"><span>Revision ${a.revision} <code title="${esc(a.digest)}">${esc(short(a.digest))}</code></span><span>Graph identity <code title="${esc(a.graphIdentity)}">${esc(short(a.graphIdentity))}</code></span><span>Admitted ${time(a.admittedAt)}</span><span>${a.derived.length} composition derived from it</span></span>
        <span class="wb-asm-meta"><span>${fill(esc(K.catalog.read), { time: time(a.readAt) })}</span></span></div>
      <span class="wb-tag wb-asm-tag">${ic('admission', 'wb-i-xs')}Admitted</span>
    </div></div>`;
  }
  CC.screen('compositions', {
    variants: [['after', 'After the story: an assembly admitted'], ['none', 'Nothing yet: both lists empty'], ['signin', 'No SideFX session']],
    render(ctx) {
      const v = ctx.variant;
      const keys = v === 'after' ? D.lists.after : v === 'none' ? D.lists.none : D.lists.start;
      const links = { C1: CC.href('review'), C2: CC.href('binding-fails', 'authority'), C3: '#', C4: CC.href('difference') };
      const list = keys.length
        ? `<div class="wb-comp-list">${keys.map((k) => compRow(k, links[k])).join('')}</div>`
        : `<div class="wb-empty" data-cc-part="absence">${ic('canvas', 'wb-i-lg')}<b>No compositions yet</b><span>Start one, then place a capability from the catalog, or ask OV3 to propose one.</span><a class="wb-btn wb-btn-primary wb-btn-sm" href="${CC.href('empty')}">${ic('plus', 'wb-i-sm')}New composition</a></div>`;
      const signin = v === 'signin' ? CC.absence({ icon: 'key', title: K.session.breakGlass, text: K.session.breakGlassText, tone: 'warn' }) : '';
      return CC.shell({
        viewer: v === 'signin' ? D.variants.breakGlass : D.me,
        top: CC.pageTitle('canvas', K.rail),
        body: `<div class="wb-page">
          <div class="wb-page-head"><div><p class="wb-kicker">${ic('canvas', 'wb-i-xs')}${esc(K.surface)}</p><h1>Compositions</h1><p class="wb-lede">Place declared capabilities on a canvas, connect what each produces to what another takes, and see what the estate answers about it. A composition is yours to change; only the estate admits an assembly.</p></div>
            <div class="wb-row"><form class="wb-form" method="post" action="#" data-intent="new"><a class="wb-btn wb-btn-primary" href="${CC.href('empty')}">${ic('plus', 'wb-i-sm')}New composition</a></form></div></div>
          ${signin}
          <div class="wb-section-h"><h2>Your compositions</h2><span class="wb-muted">${keys.length}</span></div>
          ${list}
          <div class="wb-section-h"><h2>Admitted assemblies</h2><span class="wb-muted">As the estate declares them</span></div>
          ${assemblies(v === 'after' ? 'ok' : v === 'none' ? 'none' : v === 'signin' ? 'sign-in' : 'not-published')}
          <p class="wb-cc-sample">${ic('flask', 'wb-i-xs')}<span><b>${esc(K.sample)}.</b> ${esc(K.sampleText)}</span></p>
        </div>`,
      });
    },
  });

  /* ------------------------------------------------------------- 2 empty */
  CC.screen('empty', {
    render() {
      const comp = D.composition('C1', { revision: 0 });
      return CC.page({
        composition: comp,
        catalog: { idle: true, query: '' },
        canvas: {},
        toolbar: { undo: false },
        stage: `<div class="wb-cc-begin" data-cc-part="absence"><h2>${esc(K.canvas.emptyTitle)}</h2><p>${esc(K.canvas.emptyText)}</p>
          <div class="wb-row"><a class="wb-btn wb-btn-primary wb-btn-sm" href="${CC.href('catalog')}">${ic('place', 'wb-i-sm')}Place a capability</a><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${CC.href('ask')}">${ic('ask', 'wb-i-sm')}${esc(K.ov3.ask)}</a></div></div>`,
        toast: { text: 'Composition started.' },
      });
    },
  });

  /* ----------------------------------------------------------- 3 catalog */
  CC.screen('catalog', {
    variants: [['none', 'None found'], ['unavailable', 'The catalog unavailable'], ['signin', 'A SideFX sign-in needed']],
    render(ctx) {
      const v = ctx.variant;
      const comp = D.composition('C1', { revision: 0 });
      const read = v === 'none' ? D.catalog.none : v === 'unavailable' ? D.catalog.unavailable : v === 'signin' ? D.catalog.signin : D.catalog.mon;
      return CC.page({
        composition: comp,
        viewer: v === 'signin' ? D.variants.breakGlass : D.me,
        catalog: { read, highlight: v ? undefined : 'read-yahoo-financial-statements' },
        canvas: {},
        toolbar: { undo: false },
        status: v === 'signin' ? { checkNow: false } : {},
      });
    },
  });
})();
