// Screens 16-20 (owner: the simulate screen agent): simulate, walkthrough, fixture-approve, fixture-run, replay.
// The three simulations of 3.6, each with its own control and its own banner on every frame it draws (CC7):
//   the walkthrough plays the estate's projection and claims that nothing happened, so its frame has no positive or
//   negative tone (CC8); the fixture test is a run, admitted only by its approval card in the composition's conversation
//   (CC1, CC7); the evidence replay plays what one of the person's own finished runs kept (CD13, CC12).
// Words about a capability, a step, a fixture or a verdict come from CC_DATA and its views (CC.view, CC.codeLabel); the
// frame's own words are CC_DATA.copy.sim (core's) and CC_DATA.copy.simulate (js/samples/simulate.js).
(() => {
  'use strict';
  const { esc, ic, short, time, fill } = CC;
  const D = CC_DATA;
  const K = D.copy;
  const S = K.simulate;
  const KIND_ICON = { projected: 'walkthrough', fixtures: 'fixture', replayed: 'replay' };
  const KIND_TITLE = { projected: K.sim.walkthrough, fixtures: K.sim.fixtureTest, replayed: K.sim.replay };
  const KIND_SCREEN = { projected: 'walkthrough', fixtures: 'fixture-approve', replayed: 'replay' };

  /* ------------------------------------------------------------- shared */
  // The candidate at r8 as the walkthrough read it (J2 at 09:38, layout r6), and as the fixture test and the replay found
  // it (from 09:41, layout r8: the same positions). Its kept check K5 is for r8, as it stands.
  const atWalk = () => D.composition('C1', { revision: 8 });
  const atRun = () => D.composition('C1', { revision: 8, layout: 8 });
  // The truth on 2026-11-13 (D.policy.today): no check is published to the workbench, so every binding is "not published".
  const TODAY = { check: null, checkState: 'not-published' };
  const stepRe = /^step-(\d+)$/;
  const atRe = /^at-(\d+)$/;
  const flagNum = (flags, re) => { for (const f of flags) { const m = re.exec(f); if (m) return Number(m[1]); } return null; };
  const cardOfCap = (comp, capabilityId) => { const c = comp.candidate.cards.find((x) => x.capability.capabilityId === capabilityId); return c ? c.id : null; };
  const secondsBetween = (a, b) => (Date.parse(b) - Date.parse(a)) / 1000;
  /** The sample, labeled where a figure could be read as real (a run's times, a computed ratio, a ticker's report). */
  const sample = () => `<p class="wb-cc-sample">${ic('flask', 'wb-i-xs')}<span><b>${esc(K.sample)}.</b> ${esc(K.sampleText)}</span></p>`;

  /** A note for the review: what the screen needs to show real data (6.3's column). The prototype's own (gx-), not the page's. */
  function realTag(key) {
    const m = CC.SCREENS.find((s) => s.key === key);
    const text = /^Today/.test(m.real) ? fill(S.realToday, { rest: m.real.slice(5) }) : fill(S.realWith, { real: m.real });
    return `<span class="gx-real" title="${esc(S.realTip)}">${ic('flask', 'wb-i-xs')}${esc(text)}</span>`;
  }

  /* ---------------------------------------------- 16 three simulations */
  /** Each simulation's own control: three, and never one Play (CC7). A disabled one is drawn, never hidden (CC13). */
  function simAct(kind, href, off) {
    const inner = `${ic(KIND_ICON[kind], 'wb-i-sm')}<span>${esc(S.kinds[kind].act)}</span>`;
    return off ? `<span class="wb-simc-act is-${kind}" aria-disabled="true">${inner}</span>` : `<a class="wb-simc-act is-${kind}" href="${href}">${inner}</a>`;
  }
  function simCard(kind, control, absence) {
    const k = S.kinds[kind];
    const id = `wb-simc-${kind}`;
    const rows = ['basis', 'invokes', 'approval', 'waits'];
    return `<section class="wb-simc wb-sim-${kind}" aria-labelledby="${id}" data-cc-part="frame">
      <header class="wb-simc-h"><span class="wb-sim-ico">${ic(KIND_ICON[kind], 'wb-i-sm')}</span><h3 id="${id}">${esc(KIND_TITLE[kind])}</h3>${CC.factSim(kind)}</header>
      <p class="wb-simc-what">${esc(k.what)}</p>
      <dl class="wb-simc-dl">${rows.map((r) => `<div><dt>${esc(S.rows[r])}</dt><dd>${esc(k[r])}</dd></div>`).join('')}</dl>
      ${absence || ''}
      <div class="wb-simc-foot">${control}${realTag(KIND_SCREEN[kind])}</div>
    </section>`;
  }
  CC.screen('simulate', {
    variants: [['today', 'Today: the projection not published, the fixture test not declared']],
    render(ctx) {
      const now = ctx.variant === 'today';
      const comp = atRun();
      // what each needs, as the policy says it stands (D.policy.today on 2026-11-13; the story's world otherwise)
      const state = { projected: now ? D.policy.today.projection : 'ok', fixtures: now ? D.policy.today.fixtureTest : 'ok' };
      const absent = (kind) => (state[kind] === 'ok' ? '' : CC.absence({ icon: 'gap', title: S.kinds[kind].todayTitle, text: S.kinds[kind].todayText }));
      const propose = `<form class="wb-form wb-inline-form" method="post" action="#" data-intent="propose"><input type="hidden" name="act" value="fixture-test">${simAct('fixtures', CC.href('fixture-approve'), state.fixtures !== 'ok')}</form>`;
      const cards = simCard('projected', simAct('projected', CC.href('walkthrough', 'playing'), state.projected !== 'ok'), absent('projected'))
        + simCard('fixtures', propose, absent('fixtures'))
        + simCard('replayed', `<form class="wb-form wb-inline-form" method="get" action="#">${simAct('replayed', CC.href('replay', 'choose'), false)}</form>`);
      return CC.page({
        composition: comp,
        mode: 'simulate',
        canvas: { zoom: 0.72, ...(now ? TODAY : {}) },
        toolbar: { zoom: 0.72 },
        banner: `<section class="wb-simc-wrap" aria-labelledby="wb-simc-t"><div class="wb-simc-top"><h2 id="wb-simc-t">${esc(S.title)}</h2><p>${esc(fill(S.lede, { revision: comp.candidate.revision }))}</p></div><div class="wb-simc-grid">${cards}</div></section>`,
      });
    },
  });

  /* ------------------------------------------------ 17 the walkthrough */
  /** The walkthrough's state from the route: which projection, which step, whether it plays. */
  function walkState(flags) {
    const r6 = flags.has('r6');
    const pj = r6 ? D.projections.J1 : D.projections.J2;
    const of = pj.steps.length;
    const playing = flags.has('playing');
    const n = flagNum(flags, stepRe);
    return { r6, pj, of, playing, today: flags.has('today'), step: Math.max(1, Math.min(of, n || (playing ? 1 : 2))) };
  }
  /** A step as a URL: the walkthrough's steps are links, so they work without a script (6.8). */
  const wtHref = (st, step, playing) => CC.href('walkthrough', ...(st.r6 ? ['r6'] : []), `step-${step}`, ...(playing ? ['playing'] : []));
  function walkPanel(st, comp) {
    const pj = st.pj;
    const card = (id) => comp.candidate.cards.find((c) => c.id === id);
    const name = (id) => { const c = card(id); return c ? CC.capName(c.capability) : id; };
    // the step's kind is the estate's code, labeled by the projection's view; its icon follows its shape, never its code
    const kindOf = (s) => CC.codeLabel(pj.contractId, 'kinds', s.kind).label;
    const shape = (s) => (s.cards.length > 1 ? 'parallel' : s.converges ? 'converge' : 'walkthrough');
    const steps = pj.steps.map((s) => {
      const where = s.order === st.step ? 'is-now' : s.order < st.step ? 'is-done' : 'is-next';
      return `<li class="wb-wt-step ${where}"><a class="wb-wt-a" href="${wtHref(st, s.order, false)}"${s.order === st.step ? ' aria-current="step"' : ''}>
        <span class="wb-wt-n" aria-hidden="true">${s.order}</span>
        <span class="wb-wt-b">
          <span class="wb-wt-k">${ic(shape(s), 'wb-i-xs')}<b>${esc(kindOf(s))}</b><span>${esc(fill(K.sim.step, { n: s.order, count: st.of }))}</span></span>
          ${s.cards.map((id) => `<span class="wb-wt-card"><span>${esc(name(id))}</span><code>${esc(id)}</code></span>`).join('')}
          ${s.converges ? `<span class="wb-wt-from">${esc(S.walk.from)} ${s.converges.map((id) => `<code>${esc(id)}</code>`).join(' ')}</span>` : ''}
        </span></a></li>`;
    }).join('');
    const prov = `<div class="wb-sim-prov" data-cc-part="frame">
      <span title="${esc(pj.candidateDigest)}">${ic('meaning', 'wb-i-xs')}${esc(fill(S.walk.projectedFor, { revision: pj.candidateRevision }))}<code>${esc(short(pj.candidateDigest))}</code></span>
      <span>${ic('clock', 'wb-i-xs')}${fill(esc(S.walk.read), { time: time(pj.readAt), who: esc(CC.whoRead(pj.readBy, pj.readByName)) })}</span>
      <span title="${esc(pj.answerDigest)}">${ic('shield', 'wb-i-xs')}${esc(S.walk.answer)}<code>${esc(short(pj.answerDigest))}</code>${CC.copyBtn(pj.answerDigest, 'answer digest')}</span>
    </div>`;
    return `<section class="wb-cc-section"><h3 class="wb-cc-h">${esc(S.walk.steps)}</h3><ol class="wb-wt-steps">${steps}</ol>
        <p class="wb-wt-keys">${esc(S.walk.keys)} ${CC.keys('←', '→')}</p></section>
      <section class="wb-cc-section"><p class="wb-wt-note">${ic('walkthrough', 'wb-i-xs')}<span>${esc(S.walk.note)}</span></p>${prov}</section>
      <section class="wb-cc-section"><h3 class="wb-cc-h">${esc(S.walk.record)}</h3>${CC.view(pj, { label: S.walk.record })}</section>`;
  }
  CC.screen('walkthrough', {
    variants: [
      ['step-1', 'Step 1: two cards side by side'],
      ['step-3', 'Step 3: the last step'],
      ['playing', 'Playing: moves step by step (+still freezes it)'],
      ['r6', 'At r6: three steps in order (the story’s first walkthrough)'],
      ['today', 'Today: the projection not published'],
    ],
    render(ctx) {
      const st = walkState(ctx.flags);
      if (st.today) {
        return CC.page({
          composition: atWalk(),
          mode: 'simulate',
          canvas: { ...TODAY },
          banner: CC.simBanner('projected', { note: S.walk.todayNote, disabled: true }),
          inspector: { title: K.sim.walkthrough, icon: 'walkthrough', kicker: esc(S.kinds.projected.todayTitle), body: CC.absence({ icon: 'gap', title: S.kinds.projected.todayTitle, text: S.walk.todayText }) },
        });
      }
      const comp = st.r6 ? D.composition('C1', { revision: 6 }) : atWalk();
      const now = st.pj.steps.find((s) => s.order === st.step);
      // each control a link, so the walkthrough steps without a script (6.8). Play plays from here (from the start at the
      // last step); where nothing moves (+still, reduced motion) it steps once instead.
      const hrefs = {
        restart: wtHref(st, 1, false),
        back: wtHref(st, Math.max(1, st.step - 1), false),
        play: CC.motion() ? wtHref(st, st.step >= st.of ? 1 : st.step, true) : wtHref(st, Math.min(st.of, st.step + 1), false),
        pause: wtHref(st, st.step, false),
        forward: wtHref(st, Math.min(st.of, st.step + 1), false),
      };
      return CC.page({
        composition: comp,
        mode: 'simulate',
        canvas: { walkthrough: { projection: st.pj, step: st.step, playing: st.playing } },
        banner: CC.simBanner('projected', { step: st.step, of: st.of, playing: st.playing, hrefs }),
        inspector: {
          title: K.sim.walkthrough,
          icon: 'walkthrough',
          kicker: `${esc(fill(K.sim.step, { n: st.step, count: st.of }))} · ${esc(CC.codeLabel(st.pj.contractId, 'kinds', now.kind).label)}`,
          body: walkPanel(st, comp),
        },
      });
    },
    // Playing moves step by step (CC.every: never under +still or reduced motion), then stops, still, at the last step.
    after(root, ctx) {
      const st = walkState(ctx.flags);
      if (st.playing && !st.today) CC.every(1800, () => location.replace(st.step < st.of ? wtHref(st, st.step + 1, true) : wtHref(st, st.of, false)));
    },
  });
  // The walkthrough steps with the arrow keys (6.8). One listener for the page, acting only on the walkthrough's route.
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    const parts = decodeURIComponent(location.hash.replace(/^#/, '')).split('+').filter(Boolean);
    if (parts[0] !== 'walkthrough') return;
    if (e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const st = walkState(new Set(parts.slice(1)));
    if (st.today) return;
    const to = e.key === 'ArrowRight' ? Math.min(st.of, st.step + 1) : Math.max(1, st.step - 1);
    if (to === st.step && !st.playing) return;
    e.preventDefault();
    location.hash = wtHref(st, to, false);
  });

  /* ------------------------------------------ 18 approve a fixture test */
  /** The fixtures read (U33): the fixture each card's scenario declares, named before anything runs (7.6). */
  function fixtureSet(fs, comp) {
    const rows = fs.scenarios.map((s) => {
      const cid = cardOfCap(comp, s.capabilityId);
      return `<li class="wb-fxs-row"><span class="wb-fxs-card"><b>${esc(CC.name(s.capabilityId))}</b>${cid ? `<code class="wb-ol-bid">${esc(cid)}</code>` : ''}</span><code class="wb-fxs-fx">${esc(s.fixture)}</code><small>${esc(S.fixture.scenario)} <code>${esc(s.scenario)}</code></small></li>`;
    }).join('');
    return `<section class="wb-fxs" aria-label="${esc(S.fixture.set)}" data-cc-part="declaration">
      <p class="wb-fxs-h">${ic('fixture', 'wb-i-xs')}<b>${esc(S.fixture.set)}</b></p>
      <p class="wb-fxs-sub">${fill(esc(S.fixture.setSub), { time: time(fs.readAt), who: esc(CC.whoRead(fs.readBy, fs.readByName)) })}</p>
      <ul class="wb-fxs-list">${rows}</ul>
      <p class="wb-fxs-set" title="${esc(fs.fixtureSet)}">${esc(S.fixture.setDigest)}<code>${esc(short(fs.fixtureSet))}</code>${CC.copyBtn(fs.fixtureSet, 'fixture set digest')}</p>
      <details class="wb-fxs-data"><summary>${ic('database', 'wb-i-xs')}${esc(S.fixture.data)}</summary>${CC.dataPanel(fs)}</details>
    </section>`;
  }
  CC.screen('fixture-approve', {
    variants: [['refused', 'Refused by the estate, with its code'], ['not-declared', 'Today: no capability declared to run it']],
    render(ctx) {
      const v = ctx.variant;
      const comp = atRun();
      if (v === 'not-declared') {
        return CC.page({
          composition: comp,
          mode: 'simulate',
          canvas: { ...TODAY },
          banner: CC.simBanner('fixtures', { note: S.fixture.notDeclaredNote, disabled: true }),
          inspector: { title: K.sim.fixtureTest, icon: 'fixture', kicker: esc(S.kinds.fixtures.todayTitle), body: CC.absence({ icon: 'gap', title: S.kinds.fixtures.todayTitle, text: S.fixture.notDeclaredText }) },
        });
      }
      const t3 = D.turns.T3;
      const fs = D.fixtureReads.FS1;
      const refused = v === 'refused' ? D.variants.refusals.fixture : null;
      // on which fixtures, card by card over the canvas (the read's words: each fixture's id)
      const badges = {};
      for (const s of fs.scenarios) { const cid = cardOfCap(comp, s.capabilityId); if (cid) badges[cid] = { text: s.fixture, icon: 'fixture', tone: 'neutral' }; }
      const approval = CC.approval({ kind: 'action', action: t3.action, refused, approveHref: CC.href('fixture-run', 'running') });
      const turn = CC.turn(CC.turnNet(t3.createdAt, approval + fixtureSet(fs, comp) + sample(), { head: S.fixture.head }), refused ? 'refused' : 'ready', `turn-${t3.turnId}`);
      return CC.page({
        composition: comp,
        mode: 'simulate',
        canvas: { badges },
        // the approval's state is this banner's control (the act is already proposed; its card is in the panel), so no link
        banner: CC.simBanner('fixtures', {
          note: refused ? S.fixture.refusedNote : S.fixture.pendingNote,
          // the refusal as answered: its status and code, never labeled by the page
          control: refused ? `<span class="wb-sim-run wb-fx-refusal"><code>${esc(fill(S.fixture.refusedStatus, { status: refused.status }))}</code><code>${esc(fill(S.fixture.refusedCode, { code: refused.code }))}</code></span>${CC.phasePill('refused')}` : CC.phasePill('ready'),
        }),
        ov3: { turns: turn, scroll: 'top' },
      });
    },
  });

  /* ------------------------------------- 19 a fixture test, followed */
  CC.screen('fixture-run', {
    variants: [['running', 'In progress: followed card by card']],
    render(ctx) {
      const run = D.runs.FX1;
      const t3 = D.turns.T3;
      const comp = atRun();
      const running = ctx.variant === 'running';
      // how many of the run's steps its events have finished (the in-progress variant starts with two)
      const at = running ? Math.max(0, Math.min(run.steps.length - 1, flagNum(ctx.flags, atRe) ?? 2)) : 'end';
      const R = S.fixture.receipts;
      let side;
      if (running) {
        const steps = run.steps.map((s, i) => (i < at ? s : i === at ? { ...s, state: 'running', endedAt: undefined, message: undefined } : { label: s.label, capability: s.capability, state: 'pending' }));
        side = CC.runCard({ phase: 'running', icon: 'fixture', title: S.fixture.running, runId: run.runId, steps, approvedAt: t3.approvedAt, runState: 'running', lastEvent: at ? run.steps[at - 1].endedAt : t3.admittedAt })
          + `<p class="wb-fx-pending" data-cc-part="absence">${ic('clock', 'wb-i-xs')}<span>${esc(S.fixture.pending)}</span></p>${sample()}`;
      } else {
        const view = D.views[run.result.contractId];
        side = CC.runCard({ phase: run.runState, icon: 'fixture', title: S.fixture.completed, runId: run.runId, elapsed: CC.dur(secondsBetween(run.startedAt, run.endedAt)), steps: run.steps, kept: run.kept })
          + CC.view(run.result, { label: view ? view.name : run.result.contractId })
          + CC.receipts([
            ['receipt', R.run, run.runId, run.runId],
            ['shield', R.digest, short(run.digest), run.digest],
            ['clock', `${R.read} ${CC.utc(run.kept[0].at)}`],
            ['file', R.contract, run.result.contractId],
          ])
          + sample();
      }
      const turn = CC.turn(CC.turnNet(t3.admittedAt, side, { head: S.fixture.head, busy: running }), running ? 'running' : run.runState, `turn-${t3.turnId}`);
      return CC.page({
        composition: comp,
        mode: 'simulate',
        canvas: { fixture: { run, at } },
        banner: CC.simBanner('fixtures', { run: run.runId, ...(running ? { note: S.fixture.runningNote } : {}) }),
        ov3: { turns: turn, busy: running, scroll: 'top' },
      });
    },
    // Followed: each tick is the next event the run gave, card by card, until it finishes (never under +still).
    after(root, ctx) {
      if (ctx.variant !== 'running') return;
      const run = D.runs.FX1;
      const at = Math.max(0, Math.min(run.steps.length - 1, flagNum(ctx.flags, atRe) ?? 2));
      CC.every(1600, () => location.replace(at + 1 >= run.steps.length ? CC.href('fixture-run') : CC.href('fixture-run', 'running', `at-${at + 1}`)));
    },
  });

  /* ----------------------------------------------- 20 evidence replay */
  /** The replay's state from the route: which of the person's runs, which kept step, whether it plays. */
  function rpState(flags) {
    const key = flags.has('rp2') ? 'RP2' : 'RP1';
    const n = flagNum(flags, stepRe);
    const step = n !== null ? n : flags.has('step') ? 2 : 'end';
    const run = D.runs[key];
    return { key, run, none: flags.has('none'), choose: flags.has('choose'), playing: flags.has('step') || flags.has('playing'), step: step === 'end' ? 'end' : Math.max(1, Math.min(run.kept.length, step)) };
  }
  const runFlags = (key) => (key === 'RP2' ? ['rp2'] : []);
  const rpHref = (st, step, playing) => CC.href('replay', ...runFlags(st.key), ...(step === 'end' ? [] : [`step-${step}`]), ...(playing ? ['playing'] : []));
  function runPicker(st) {
    const keys = st.none ? [] : D.lists.replay;
    const head = `<div class="wb-rp-h"><h3 class="wb-cc-h">${ic('history', 'wb-i-xs')}${esc(S.replay.runs)}</h3><span class="wb-count">${keys.length}</span></div><p class="wb-rp-sub">${esc(S.replay.runsSub)}</p>`;
    if (!keys.length) return `<section class="wb-cc-section" id="wb-rp-runs" tabindex="-1" aria-label="${esc(S.replay.runs)}">${head}${CC.absence({ icon: 'history', title: S.replay.noneTitle, text: S.replay.noneText })}</section>`;
    const rows = keys.map((k) => {
      const r = D.runs[k];
      const chosen = !st.choose && k === st.key;
      const n = r.kept.length;
      return `<li><a class="wb-rp-run${chosen ? ' is-chosen' : ''}" href="${CC.href('replay', ...runFlags(k))}"${chosen ? ' aria-current="true"' : ''}>
        <span class="wb-rp-radio" aria-hidden="true"></span>
        <span class="wb-rp-run-b"><b>${esc(r.objective)}</b><span class="wb-rp-run-m"><span>${ic('clock', 'wb-i-xs')}${fill(esc(S.replay.finished), { time: time(r.endedAt) })}</span><span>${esc(n === 1 ? S.replay.keptOne : fill(S.replay.kept, { count: n }))}</span></span></span></a></li>`;
    }).join('');
    return `<section class="wb-cc-section" id="wb-rp-runs" tabindex="-1" aria-label="${esc(S.replay.runs)}">${head}<ul class="wb-rp-runs">${rows}</ul></section>`;
  }
  /** The chosen run's kept steps in the order kept: over the card whose capability each names, or listed with no card here. */
  function keptSteps(st, comp) {
    const run = st.run;
    const on = {};
    for (const x of CC.replayMatch(run, comp).matched) (on[x.step.order] = on[x.step.order] || []).push(x.card);
    const upTo = st.step === 'end' ? Infinity : st.step;
    const lit = run.kept.filter((s) => on[s.order]).length;
    const items = run.kept.map((s) => {
      const cards = on[s.order] || [];
      const name = CC.name(s.capabilityId);
      const when = s.order === upTo ? ' is-now' : s.order > upTo ? ' is-later' : '';
      return `<li class="wb-rp-step ${cards.length ? 'is-lit' : 'is-none'}${when}"><a class="wb-rp-a" href="${rpHref(st, s.order, false)}"${s.order === upTo ? ' aria-current="step"' : ''}>
        <span class="wb-rp-n" aria-hidden="true">${s.order}</span>
        <span class="wb-rp-b">${name !== s.capabilityId ? `<b>${esc(name)}</b>` : ''}<code class="wb-rp-id">${esc(s.capabilityId)}</code>
          <span class="wb-rp-m"><code>${esc(s.status)}</code><span>${esc(CC.dur(secondsBetween(s.startedAt, s.endedAt)))}</span>${s.order > upTo ? `<span class="wb-rp-later">${esc(S.replay.notYet)}</span>` : ''}<span class="wb-rp-where">${cards.length ? `${ic('card', 'wb-i-xs')}${esc(fill(S.replay.on, { card: cards.join(', ') }))}` : `${ic('gap', 'wb-i-xs')}${esc(S.replay.noCard)}`}</span></span>
        </span></a></li>`;
    }).join('');
    const rc = [['receipt', S.fixture.receipts.run, short(run.runId, 8), run.runId]];
    if (run.digest) rc.push(['shield', S.fixture.receipts.digest, short(run.digest), run.digest]);
    return `<section class="wb-cc-section"><h3 class="wb-cc-h">${esc(S.replay.steps)}</h3>
        <p class="wb-rp-sum">${esc(fill(S.replay.summary, { lit, none: run.kept.length - lit }))}</p>
        <ol class="wb-rp-steps">${items}</ol>
        ${run.graph ? '' : CC.absence({ icon: 'gap', title: K.sim.noGraph, text: S.replay.noGraphText })}</section>
      <section class="wb-cc-section">${CC.receipts(rc)}${run.conversationId ? `<a class="wb-rp-open" href="#">${ic('chat', 'wb-i-xs')}${esc(S.replay.open)}</a>` : ''}
        <details class="wb-rp-rec"><summary>${ic('database', 'wb-i-xs')}${esc(S.replay.record)}</summary>${CC.dataPanel(run)}</details></section>`;
  }
  CC.screen('replay', {
    variants: [
      ['choose', 'Choosing one of your finished runs'],
      ['step', 'A step in progress (played step by step)'],
      ['rp2', 'Another run chosen'],
      ['none', 'No runs to replay'],
    ],
    render(ctx) {
      const st = rpState(ctx.flags);
      const comp = atRun();
      const idle = st.none || st.choose;
      const note = st.none ? S.replay.noneNote : st.choose ? S.replay.chooseNote : st.step === 'end' ? undefined : fill(S.replay.stepNote, { n: st.step, count: st.run.kept.length });
      const body = idle
        ? runPicker(st) + (st.none ? '' : `<p class="wb-rp-note">${ic('replay', 'wb-i-xs')}<span>${esc(S.replay.chooseText)}</span></p>`)
        : runPicker(st) + keptSteps(st, comp) + sample();
      return CC.page({
        composition: comp,
        mode: 'simulate',
        canvas: idle ? {} : { replay: { run: st.run, step: st.step } },
        banner: CC.simBanner('replayed', {
          ...(idle ? {} : { runTitle: st.run.objective }),
          hrefs: { choose: '#wb-rp-runs' },
          disabled: st.none,
          ...(note ? { note } : {}),
          ...(idle || st.run.graph ? {} : { basis: K.sim.noGraph }),
        }),
        inspector: {
          title: K.sim.replay,
          icon: 'replay',
          kicker: esc(fill(S.replay.over, { revision: comp.candidate.revision })),
          body,
        },
      });
    },
    // Played step by step through what the run kept, then still at its end (never under +still or reduced motion).
    after(root, ctx) {
      const st = rpState(ctx.flags);
      if (!st.playing || st.none || st.choose || st.step === 'end') return;
      CC.every(1500, () => location.replace(st.step < st.run.kept.length ? rpHref(st, st.step + 1, true) : rpHref(st, 'end', false)));
    },
  });
})();
