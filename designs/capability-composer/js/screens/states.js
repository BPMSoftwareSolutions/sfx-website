// Screen 32 (owner: the states screen agent): states. "Every state, named": a reference sheet the review page frames.
// Every specimen is drawn by the real component (CC.factBinding, CC.factDecl, CC.factSim, the one canvas renderer, the
// status strip, the simulation banners, the catalog panel, the inspector, CC.finding, CC.inference, the approval card, the
// run card, the toast), never by a look-alike. Specimen subjects and the sheet's words: js/samples/states.js. A variant
// shows one section: #states+card, +binding, +banner, +panel, +index.
(() => {
  'use strict';
  const { esc, ic, fill } = CC;
  const D = CC_DATA;
  const K = D.copy;
  const T = K.statesSheet;
  const S = D.statesSheet;

  const SECTIONS = ['facts', 'card', 'binding', 'banner', 'panel', 'index'];
  const section = (key, body) => `<section class="wb-sts-sec" aria-labelledby="wb-sts-${key}-h"><header class="wb-sts-sh"><h2 id="wb-sts-${key}-h">${esc(T.sections[key][0])}</h2><p>${esc(T.sections[key][1])}</p></header>${body}</section>`;
  /** A specimen: the component, then its name and what it says. */
  const tile = (name, says, body, cls = '') => `<figure class="wb-sts-tile${cls ? ` ${cls}` : ''}"><div class="wb-sts-spec">${body}</div><figcaption><b>${esc(name)}</b>${says ? `<span>${esc(says)}</span>` : ''}</figcaption></figure>`;
  const cv = (subject, o) => CC.canvas(subject, { tight: true, readonly: true, ...o });

  /* -------------------------------------------------------- the three facts */
  function facts() {
    const row = (chip, says) => `<li>${chip}<span>${esc(says)}</span></li>`;
    const B = K.binding.text; const Dc = K.declaration.text;
    return section('facts', `<div class="wb-sts-facts">
      <div class="wb-sts-fg"><h3>${esc(T.groups.binding)}</h3><ul>
        ${row(CC.factBinding('unchecked'), B.unchecked)}${row(CC.factBinding('holds'), B.holds)}${row(CC.factBinding('fails'), B.fails)}
        ${row(CC.factBinding({ state: 'stale', was: { holds: true, revision: 6 } }), B.stale)}${row(CC.factBinding('unavailable'), B.unavailable)}${row(CC.factBinding('not-published'), B['not-published'])}</ul></div>
      <div class="wb-sts-fg"><h3>${esc(T.groups.decl)}</h3><ul>
        ${['current', 'newer', 'gone', 'unreadable'].map((s) => row(CC.factDecl(s), Dc[s])).join('')}</ul></div>
      <div class="wb-sts-fg"><h3>${esc(T.groups.sim)}</h3><ul>
        ${row(CC.factSim('projected'), K.sim.projectedText)}${row(CC.factSim('fixtures'), K.sim.fixturesText)}${row(CC.factSim('replayed'), K.sim.replayedText)}</ul></div>
    </div>`);
  }

  /* ---------------------------------------------------------------- on a card */
  function cards() {
    const drift = D.catalog.drift;
    const decl = ['current', 'newer', 'gone', 'unreadable'].map((s) => tile(K.declaration[s], K.declaration.text[s], cv(S.cards[s], { catalog: drift }), 'is-card'));
    const resolving = tile(T.card.resolving[0], T.card.resolving[1], cv(S.cards.resolving, { resolving: ['c3'] }), 'is-card');
    const proposed = tile(T.card.proposed[0], T.card.proposed[1], cv(S.cards.proposed, { proposal: { record: D.proposals.stPlace, parts: ['meaning'] } }), 'is-card');
    return section('card', `<div class="wb-sts-grid">${decl.join('')}${resolving}${proposed}</div>`);
  }

  /* ------------------------------------------------------------- on a binding */
  function bindings() {
    const B = S.bindings;
    const crop = (b, o = {}) => `<div class="wb-sts-crop">${cv(b.subject, { check: b.check, checkState: b.checkState, ...o })}</div>`;
    const states = ['unchecked', 'holds', 'fails', 'stale', 'unavailable', 'not-published'].map((k) => {
      const b = B[k];
      const st = CC.bindingStates(b.subject, { check: b.check, checkState: b.checkState })[b.subject.candidate.bindings[0].id];
      return tile(K.binding[k], K.binding.text[k], `${crop(b)}<p class="wb-sts-chip">${CC.factBinding(st)}</p>`, 'is-bind');
    });
    const p = B.proposed;
    const proposed = tile(T.binding.proposed[0], T.binding.proposed[1], `${crop(p, { proposal: { record: D.proposals[p.proposal], parts: ['meaning'] } })}<p class="wb-sts-chip"><span class="wb-sts-ov3">${ic('proposal', 'wb-i-xs')}${esc(K.binding.proposed)}</span></p>`, 'is-bind');
    return section('binding', `<div class="wb-sts-grid">${states.join('')}${proposed}</div>`);
  }

  /* -------------------------------------------------------------- on a banner */
  function banners() {
    const C = (rev, o) => D.composition('C1', { revision: rev, ...o });
    const strip = (key, comp, o = {}) => `<li class="wb-sts-strip"><p><b>${esc(T.strip[key][0])}</b><span>${esc(T.strip[key][1])}</span></p>${CC.statusStrip(comp, { checkNow: false, ...o })}</li>`;
    const strips = [
      strip('unchecked', C(3)),
      strip('admissible', C(8)),
      strip('notAdmissible', C(5)),
      strip('moved', C(8), { moved: 1 }),
      strip('stale', C(7, { check: 'K3' })),
      strip('notPublished', C(8, { check: null }), { checkState: 'not-published' }),
      strip('unavailable', C(8), { checkState: 'unavailable' }),
      strip('derived', D.composition('C4')),
    ].join('');
    const R = D.runs;
    const SIMS = [
      ['projected', CC.simBanner('projected', { step: 3, of: 3 }), { walkthrough: { projection: D.projections.J1, step: 3 } }],
      ['fixtures', CC.simBanner('fixtures', { run: R.FX1.runId }), { fixture: { run: R.FX1, at: 'end' } }],
      ['replayed', CC.simBanner('replayed', { runTitle: R.RP1.objective }), { replay: { run: R.RP1 } }],
    ];
    const banners = SIMS.map(([kind, banner]) => `<li class="wb-sts-simb"><p><b>${esc(T.sim[kind])}</b></p>${banner}</li>`).join('');
    const cards = SIMS.map(([kind, , o]) => tile(T.simCard[kind], '', cv(S.sims[kind], o), 'is-card is-sim')).join('');
    return section('banner', `<ul class="wb-sts-strips">${strips}</ul><ul class="wb-sts-sims">${banners}</ul><div class="wb-sts-grid is-three">${cards}</div>`);
  }

  /* --------------------------------------------------------------- on a panel */
  function panels() {
    const P = T.panel;
    const r7 = D.composition('C1', { revision: 7, check: 'K3' });
    const insp = (title, body) => CC.inspector({ title, icon: 'binding', body, close: false });
    const PM = D.runs.PM1;
    const unk = D.variants.uncertainStep;
    const steps = PM.steps.map((s) => (s.key === unk.key ? { label: s.capabilityId, state: 'unknown', startedAt: unk.at } : s.key === 'close' ? { label: s.capabilityId, state: 'pending' } : { label: s.capabilityId, state: 'done', startedAt: s.at }));
    const grid = [
      tile(P.none, '', CC.catalogPanel({ read: D.catalog.none, close: false }), 'is-panel'),
      tile(P.unavailable, '', CC.catalogPanel({ read: D.catalog.stUnavailable, close: false }), 'is-panel'),
      tile(P.signin, '', CC.catalogPanel({ read: D.catalog.signin, close: false }), 'is-panel'),
      tile(P.unchecked, '', insp(fill(P.bindingTitle, { binding: 'b4' }), CC.finding(r7.check, 'b4', { composition: r7 })), 'is-panel'),
      tile(P.stale, '', insp(fill(P.bindingTitle, { binding: 'b1' }), CC.finding(r7.check, 'b1', { composition: r7, remedies: false })), 'is-panel'),
      tile(P.notPublished, '', insp(K.inspector.findings, CC.absence({ icon: 'gap', title: K.status.notPublished, text: P.notPublishedText })), 'is-panel'),
    ].join('');
    const wide = [
      tile(P.notDeclared, '', CC.absence({ icon: 'gap', title: P.notDeclaredTitle, text: P.notDeclaredText }), 'is-wide'),
      tile(P.breakGlass, '', CC.absence({ icon: 'key', title: K.session.breakGlass, text: K.session.breakGlassText, tone: 'warn' }), 'is-wide'),
      tile(P.refused, '', CC.approval({ kind: 'action', action: D.turns.T3.action, refused: D.variants.refusals.fixture }), 'is-wide'),
      tile(P.uncertain, '', CC.runCard({ phase: 'uncertain', title: P.uncertainTitle, runId: PM.runId, steps, open: true, icon: 'admission' }), 'is-wide'),
    ].join('');
    const X = T.proposal;
    const T0 = D.turns.T0; const T1 = D.turns.T1;
    const proposals = `<h3 class="wb-sts-sub">${ic('proposal', 'wb-i-xs')}${esc(X.title)}</h3><div class="wb-sts-grid is-two">
      ${tile(X.proposed[0], '', CC.inference({ kind: 'proposal', turn: T1.turnId, at: T1.result.endedAt, note: X.proposed[1] }), 'is-wide')}
      ${tile(X.earlier[0], '', CC.inference({ kind: 'proposal', turn: T0.turnId, at: T0.result.endedAt, note: fill(X.earlier[1], { made: T0.candidateRevision, now: 6 }) }), 'is-wide is-stale')}
      ${tile(X.appliedLayout[0], '', CC.toast({ text: X.appliedLayout[1], undo: true }), 'is-wide is-toast')}
      ${tile(X.appliedMeaning[0], '', CC.toast({ text: X.appliedMeaning[1], undo: true }), 'is-wide is-toast')}
      ${tile(X.dismissed[0], '', CC.toast({ text: X.dismissed[1] }), 'is-wide is-toast')}
    </div>`;
    return section('panel', `<div class="wb-sts-grid is-panels">${grid}</div><div class="wb-sts-grid is-two is-panels">${wide}</div>${proposals}`);
  }

  /* ------------------------------------------------------------- the index */
  function index() {
    const I = T.index;
    const where = (keys) => keys.map((k) => `<a class="wb-sts-where" href="${CC.href('states', k)}">${esc(k === 'facts' ? T.sections.facts[0] : T.sections[k][0])}</a>`).join('');
    const rows34 = I.rows34.map(([what, states, says, keys]) => `<tr><th scope="row">${esc(what)}</th><td>${esc(states)}</td><td>${esc(says)}</td><td>${where(keys)}</td></tr>`).join('');
    const rows64 = I.rows64.map(([state, says, keys]) => `<tr><th scope="row">${esc(state)}</th><td colspan="2">${esc(says)}</td><td>${where(keys)}</td></tr>`).join('');
    return section('index', `<div class="wb-sts-table"><table>
      <caption>${esc(I.model)}</caption>
      <thead><tr><th scope="col">${esc(I.what)}</th><th scope="col">${esc(I.states)}</th><th scope="col">${esc(I.says)}</th><th scope="col">${esc(I.drawn)}</th></tr></thead>
      <tbody>${rows34}</tbody></table></div>
      <div class="wb-sts-table"><table>
      <caption>${esc(I.absences)}</caption>
      <thead><tr><th scope="col">${esc(I.state)}</th><th scope="col" colspan="2">${esc(I.says)}</th><th scope="col">${esc(I.drawn)}</th></tr></thead>
      <tbody>${rows64}</tbody></table></div>`);
  }

  const BUILD = { facts, card: cards, binding: bindings, banner: banners, panel: panels, index };

  CC.screen('states', {
    variants: SECTIONS.map((k) => [k, T.sections[k][0]]),
    render(ctx) {
      const one = SECTIONS.includes(ctx.variant) ? ctx.variant : null;
      const nav = `<nav class="wb-sts-nav" aria-label="${esc(T.nav)}"><a href="${CC.href('states')}"${one ? '' : ' aria-current="page"'}>${esc(T.all)}</a>${SECTIONS.map((k) => `<a href="${CC.href('states', k)}"${k === one ? ' aria-current="page"' : ''}>${esc(T.sections[k][0])}</a>`).join('')}</nav>`;
      const body = (one ? [one] : SECTIONS).map((k) => BUILD[k]()).join('');
      return CC.shell({
        sideClosed: true,
        top: `${CC.crumb(CC.href('compositions'), 'canvas', K.rail)}${CC.pageTitle('layers', T.title)}`,
        body: `<div class="wb-sts">
          <header class="wb-sts-head"><p class="wb-kicker">${ic('layers', 'wb-i-xs')}${esc(T.kicker)}</p><h1>${esc(T.title)}</h1><p class="wb-lede">${esc(T.lede)}</p>${nav}</header>
          ${body}
          <p class="wb-cc-sample">${ic('flask', 'wb-i-xs')}<span><b>${esc(K.sample)}.</b> ${esc(K.sampleText)} ${esc(T.sample)}</span></p>
        </div>`,
      });
    },
  });
})();
