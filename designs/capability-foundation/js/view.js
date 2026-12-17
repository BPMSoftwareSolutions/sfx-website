import { preview } from '../../circuit-maintenance/js/sej.js';
import { stripOfPairs } from '../../circuit-maintenance/js/sej-strip.js';
import { gherkinOf, structureOfGherkin, scaffoldOfFeature, undecidedOf, featureFindingsOf, telemetryOf } from '../../circuit-maintenance/js/feature.js';
import { fixtureRunOf, scaffoldSej, applySejEdits } from '../../circuit-maintenance/js/from-sej.js';
import { dockViewOf, estateViewOf, patternOf, stableOf, draftOf, wordsOf, rid, varsOf as dockVarsOf } from '../../circuit-maintenance/js/dock.js';
import { repairPlanOf } from '../../circuit-maintenance/js/repair.js';
import { kernelOfProvider } from '../../circuit-maintenance/js/layout.js';
import GL from '../data/glyphs.json' with { type: 'json' };
// A part of a circuit, from a pointer into its source or its document: the spec piece js/feature.js specOfPart reveals beside it.
export const partOf = (at) => {
  const m = /^\/(operations|steps|then\/variants|outcomes)\/([^/]+)/.exec(at);
  return !m ? 'then' : m[1] === 'operations' || m[1] === 'steps' ? 'operation:' + m[2] : 'variant:' + m[2];
};
const specOf = (d, x) => (x?.source ? (d.specs[x.source] ?? null) : x?.story ? x : null);
// The scene and a person's selections share the same state transitions.
export const beatsOf = (d) => d.scene.chapters.flatMap((c) => c.beats.map((b) => ({ ...b, chapter: c.id })));
export const main = (d) => d.lifecycle.circuit.split('/').pop().slice(0, -5);
// What a subject's number is called: a catalogue's generation, or a capability's revision.
export const numbered = (W, subject) => (subject.kind === 'generation' ? W.lens.generation : W.lens.revision) + ' ' + subject.revision;
// The word that opens a sibling's beat names the design it opens in (verbs.open<Design>), or says where it happened.
export const openWord = (W, ref) =>
  W.verbs['open' + ref.split('/')[0].replace(/(?:^|-)([a-z])/g, (_, c) => c.toUpperCase())] ?? W.verbs.open;
// A use case opens its own scene at its start; the player (js/player.js) keeps its own settings.
export function useScene(d, s, id) {
  d.scene = d.scenes[id];
  Object.assign(s, initial(d));
}
export function initial(d) {
  return {
    at: 0,
    run: d.scene.start.run,
    open: 'use:' + d.scene.use,
    cap: main(d),
    through: null,
    choice: null,
    modal: null,
    frame: null,
    estate: false,
    repair: null,
  };
}
export function select(d, s, t) {
  if (t === 'top:agent' || t.startsWith('rp-')) return repairStep(d, s, t);
  const [kind, id] = t.split(':');
  s.frame = null;
  s.modal = null;
  if (kind === 'frame') {
    s.frame = id;
    return;
  }
  if (['sej', 'opsej', 'spec', 'fixtures'].includes(kind)) {
    s.modal = t;
    return;
  }
  if (kind === 'act') {
    if (id === 'decision' || id === 'wrong' || id === 'right') {
      s.choice = id === 'decision' ? null : id;
      s.modal = 'decision';
    }
    return;
  }
  s.open = t;
  if (kind === 'use') s.cap = main(d);
  if (kind === 'capability' && d.circuits[id]) s.cap = id;
  if (kind === 'stage' || kind === 'state') s.cap = main(d);
}
export function seek(d, s, at) {
  const beats = beatsOf(d);
  Object.assign(s, {
    ...initial(d),
    estate: s.estate,
    at: Math.max(0, Math.min(at, beats.length)),
  });
  for (const b of beats.slice(0, s.at)) {
    s.run = b.through.run;
    s.through = b.through.execution;
    for (const a of b.do) if (a.type) typeIn(d, s, a.type, a.text);
      else if (a.click) select(d, s, a.click);
  }
}
// The invocation cursor advances the run. Opening a lens never creates evidence.
export function inherited(d, r) {
  if (!r.follows) return [];
  const parent = d.runs[r.follows.run];
  return [
    ...inherited(d, parent),
    ...parent.stages
      .filter((x) => x.receipt)
      .map((x) => ({
        ...x,
        light: 'prior',
        calls: [],
        invoked: [],
        receipt: { ...x.receipt, run: x.receipt.run || parent.id },
      })),
  ];
}
export function visible(d, s) {
  const r = d.runs[s.run],
    end = r.executions.findIndex((x) => x.key === s.through);
  const seen = new Set(r.executions.slice(0, end + 1).map((x) => x.key));
  return [
    ...inherited(d, r),
    ...r.stages.flatMap((x) => {
      if (x.light === 'prior') return [x];
      const invoked = x.invoked.filter((k) => seen.has(k));
      if (!invoked.length) return [];
      if (invoked.length === x.invoked.length) return [x];
      return [
        {
          stage: x.stage,
          light: 'busy',
          calls: x.calls,
          invoked,
          observed: r.work.find((w) => w.key === invoked.at(-1)).observed,
          expected: x.expected,
        },
      ];
    }),
  ];
}
// A fixture runs resolved through a kernel, as a real run is: the kernel its providers' profiles name (circuit maintenance's
// data/kernels.json), else the first the host keeps; each call answers the kernel that resolved it, the fixture's answer in place of its code.
// The world is the one the repair agent reads, so a provider that is a capability in it is held to what its own source takes.
export const fixtureOf = (d, src, x, world = worldOf(d)) => {
  const K = d.engine.kernels,
    kernel = (src.providers ?? []).map((p) => K.profiles?.[p.id]?.kernel).find(Boolean) ?? K.kernels[0].id;
  return fixtureRunOf(src, x, { world, kernels: K, kernel });
};

// ------------------------------------------------------------------ the repair agent's dock (circuit maintenance's js/dock.js)
// The world: every SEJ source the Lifecycle reads by reference (the API catalogue's data/sej, circuit maintenance's and this design's
// specs), each with its feature spec, then every repair the person approved, applied in order as SEJ and spec edits.
const bases = new WeakMap(),
  worlds = new WeakMap(),
  plans = new WeakMap();
export function worldOf(d, s) {
  if (!bases.has(d)) bases.set(d, Object.fromEntries(Object.entries(d.sources).map(([k, x]) => [k, d.specs[k] ? { ...x, feature: d.specs[k] } : x])));
  const applied = s?.repair?.applied;
  if (!applied?.length) return bases.get(d);
  if (!worlds.has(applied)) worlds.set(applied, applySejEdits(bases.get(d), applied));
  return worlds.get(applied);
}
// What the dock is given: circuit maintenance's recipes (with the rules the person put on autopilot), the kept specs, what it learned, the
// words, and the person's state; the estate's plan once per world.
export function dockOptsOf(d, s) {
  const R = d.engine.repairs,
    A = d.engine.surface.agent.repair,
    st = s.repair ?? {},
    world = worldOf(d, s),
    recipes = R.recipes.map((r) => (st.auto?.[r.rule] ? { ...r, auto: true } : r));
  if (!plans.has(world)) plans.set(world, repairPlanOf(world, { recipes, specs: d.specs }));
  return { recipes, specs: d.specs, learned: [...(R.learned ?? []), ...(st.learned ?? [])], stable: R.stable, drafts: A.drafts, noStep: A.noStep, state: st, plan: plans.get(world) };
}
// The capability the dock is on: the one the person or the agent went to, else the one open on the screen, else the use case's subject.
export function dockKeyOf(d, s) {
  const world = worldOf(d, s),
    subject = d.uses.uses.find((u) => u.id === d.scene.use)?.subject.id;
  return [s.repair?.at, s.cap !== main(d) ? s.cap : null, subject].find((k) => k && world[k]) ?? null;
}
// The dock as it's drawn: one capability's repairs, or the estate's pattern cards.
export function dockOf(d, s) {
  if (!s.repair?.open) return null;
  const world = worldOf(d, s),
    o = dockOptsOf(d, s),
    key = dockKeyOf(d, s);
  // A rule whose findings were all repaired keeps its row: the shared estate table draws it (js/dock.js estateHtmlOf).
  return s.repair.estate ? { estate: true, key, view: estateViewOf(world, o) } : { estate: false, key, view: key ? dockViewOf(world, key, o) : null };
}
// A field the agent or the person types into (the dock's words for a repair).
export function typeIn(d, s, t, text) {
  if (t.startsWith('input:rp-')) s.repair = { ...s.repair, form: { ...s.repair?.form, [t.slice(6)]: text } };
}
// What the person or the agent does in the dock, each repair's edits applied to the world as SEJ and spec edits (js/from-sej.js applySejEdits).
function repairStep(d, s, t) {
  const R = { open: false, items: {}, learned: [], auto: {}, done: {}, pilot: {}, digest: [], applied: [], form: {}, ...s.repair },
    [cmd, ...rest] = t.split(':'),
    arg = rest.join(':'),
    world = worldOf(d, s),
    o = dockOptsOf(d, s),
    key = dockKeyOf(d, s),
    A = d.engine.surface.agent.repair;
  const learn = (it, edits, words) => ({ id: 'learned-' + (o.learned.length + 1), rule: it.finding.rule, vars: dockVarsOf(world, it, A.noStep), edits, ...(words ? { words } : {}), by: 'person' });
  // Opening or closing the agent closes what covers the view, so the dock and the view stand side by side.
  if (t === 'top:agent' || cmd === 'rp-close') Object.assign(s, { modal: null, frame: null });
  if (t === 'top:agent') Object.assign(R, { open: !R.open, estate: false, at: null });
  else if (cmd === 'rp-close') Object.assign(R, { open: false, estate: false, at: null });
  else if (cmd === 'rp-estate') R.estate = true;
  else if (cmd === 'rp-cap') R.at = arg;
  else if (cmd === 'rp-inspect' || cmd === 'rp-digest-cap') Object.assign(R, { estate: false, at: rest.at(-1) });
  else if (cmd === 'rp-pause') R.pilot = { ...R.pilot, [arg]: false };
  else {
    const all = [...(key ? dockViewOf(world, key, o).items : []), ...o.plan.items.map((x) => ({ ...x, id: rid(x.key, x.finding) }))];
    if (cmd === 'rp-open') {
      const it = all.find((x) => x.id === arg);
      R.items = { ...R.items, [it.id]: { ...it, state: 'proved' } };
    } else if (cmd === 'rp-approve') {
      const it = R.items[arg] ?? all.find((x) => x.id === arg),
        words = it.repair.edits.length ? null : String(R.form['rp-' + it.id] ?? draftOf(world, it, o).words),
        edits = words ? wordsOf(it, words) : it.repair.edits;
      R.applied = [...R.applied, ...edits];
      R.items = { ...R.items, [it.id]: { ...it, state: 'approved' } };
      R.learned = [...R.learned, learn(it, edits, words)];
    } else if (cmd === 'rp-approve-rule') {
      const its = Object.values(R.items).filter((x) => x.key === key && x.finding.rule === arg && x.state === 'proved');
      R.applied = [...R.applied, ...its.flatMap((x) => x.repair.edits)];
      R.items = { ...R.items, ...Object.fromEntries(its.map((x) => [x.id, { ...x, state: 'approved' }])) };
      R.learned = [...R.learned, ...its.map((x) => learn(x, x.repair.edits))];
    } else if (cmd === 'rp-auto' || cmd === 'rp-pilot') {
      // A pattern approved as one, or on autopilot (a stable pattern only): every repair of the rule whose proof holds; one that fails is an
      // exception, left for the person. Autopilot keeps a digest of what it did.
      const pilot = cmd === 'rp-pilot' && stableOf(o.plan, arg, o);
      if (cmd === 'rp-pilot' && !pilot) return;
      const its = patternOf(world, o.plan, arg, o),
        ok = its.filter((x) => x.holds),
        caps = {};
      for (const x of ok) caps[x.key] = (caps[x.key] ?? 0) + 1;
      R.applied = [...R.applied, ...ok.flatMap((x) => x.edits)];
      R.done = { ...R.done, [arg]: (R.done[arg] ?? 0) + ok.length };
      if (pilot) Object.assign(R, { auto: { ...R.auto, [arg]: true }, pilot: { ...R.pilot, [arg]: true }, digest: [...R.digest, { rule: arg, repaired: ok.length, exceptions: its.length - ok.length, capabilities: caps }] });
    }
  }
  s.repair = R;
}
// Where a capability's spec and its SEJ disagree, its fixtures run to say how each scenario ends.
export const findingsOf = (d, id, src = d.sources[id]) =>
  featureFindingsOf(d.specs[id], src, { runs: Object.fromEntries((src.examples ?? []).map((x) => [x.label, fixtureOf(d, src, x)])), specs: d.specs });
export const endedRun = (d, s) => s.through === d.runs[s.run].executions.at(-1).key;
const fact = (word, value, glyph = GL.info) => ({ word, value: String(value), glyph });
export function viewOf(d, s) {
  const L = d.lifecycle,
    W = d.surface,
    F = W.lens,
    K = d.kinds,
    U = d.uses.uses.find((x) => x.id === d.scene.use),
    R = d.runs[s.run],
    steps = visible(d, s),
    last = steps.at(-1),
    ended = endedRun(d, s),
    held = ended && R.end.outcome === 'HELD',
    missing = R.end.obligations.find((o) => !o.met);
  const [kind, id] = s.open.split(':'),
    stage = L.stages.find(
      (x) =>
        x.id === (kind === 'state' ? L.states.find((y) => y.id === id)?.stage : kind === 'stage' ? id : last?.stage),
    ),
    active = steps.find((x) => x.stage === stage?.id),
    lane = L.foundations.find(
      (f) =>
        (f.id === id && kind === 'foundation') ||
        (kind === 'capability' && f.providers.some((p) => p.capability === id)),
    ),
    provider =
      lane?.providers.find((p) => p.capability === id) ??
      L.nested.find((p) => kind === 'capability' && p.capability === id);
  const proved = (x) =>
    steps.find((y) => y.receipt?.kind === x.receipt && y.receipt.proves === x.id && y.stage === x.stage);
  const usedBy = (x) => new Set(x.runs.flatMap((k) => d.runs[k].executions.map((y) => y.capability))),
    used = usedBy(U);
  const relevant = (f) =>
    lane
      ? lane === f
      : kind === 'component'
        ? f.owner === id
        : L.throughout.includes(f.id) ||
          (kind === 'use' ? f.providers.some((p) => used.has(p.capability)) : stage?.foundations.includes(f.id));
  const chip = (kind, x, light, facts, extra = {}) => ({
    kind,
    id: x.id,
    word: x.word,
    glyph: x.glyph,
    light,
    target: kind + ':' + x.id,
    popup: { title: x.word, facts },
    ...extra,
  });
  const row = (id, chips) => ({ id, word: W.rows[id].word, glyph: W.rows[id].glyph, chips });
  const rows = [
    row(
      'circuit',
      L.stages.map((x) =>
        chip('stage', x, steps.find((y) => y.stage === x.id)?.light || 'off', [fact(F.result, x.result)]),
      ),
    ),
    row(
      'states',
      L.states.map((x) =>
        chip('state', x, proved(x)?.light || 'off', [
          fact(F.accept, x.establishes),
          fact(F.status, K.lights[proved(x)?.light || 'off'].word),
          fact(F.receipt, proved(x)?.receipt.id || W.empty.receipt, GL.receipt),
        ]),
      ),
    ),
    row(
      'foundations',
      L.foundations.map((f) =>
        chip(
          'foundation',
          f,
          relevant(f) ? 'current' : 'off',
          [fact(F.result, f.brief), fact(F.owner, L.components.find((c) => c.id === f.owner).word)],
          { count: f.providers.length },
        ),
      ),
    ),
    row(
      'uses',
      d.uses.uses.map((x) =>
        chip(
          'use',
          x,
          x.id === U.id || (lane && lane.providers.some((p) => usedBy(x).has(p.capability))) ? 'current' : 'off',
          [fact(F.promise, x.request.promise), fact(F.criterion, x.closes, GL.criterion)],
        ),
      ),
    ),
    row(
      'components',
      L.components.map((x) => chip('component', x, lane?.owner === x.id ? 'current' : 'off', [fact(F.owner, x.owns)])),
    ),
  ];
  const selected = rows.flatMap((r) => r.chips).find((x) => x.target === s.open);
  const lens = {
    kind,
    id,
    word: selected?.word || provider?.capability || id,
    glyph: selected?.glyph || K.kinds.capability.glyph,
    about: selected?.popup.facts[0].value || provider?.does || W.empty.ready,
    tiles: [],
    actions: [],
  };
  const tile = (id, word, glyph, value, facts = [fact(word, value, glyph)], target = 'detail:' + id, tone = 'plain') =>
    lens.tiles.push({ id, word, glyph, value, popup: { title: word, facts }, target, tone });
  const action = (id, word, glyph, target, primary = false) => lens.actions.push({ id, word, glyph, target, primary });
  const request = () => {
    for (const [k, v] of Object.entries(U.request))
      tile(k, F[k], { promise: GL.promise, audience: GL.audience, criterion: GL.criterion }[k], v);
    tile('subject', F.subject, GL.subject, U.subject.id + ' · ' + numbered(W, U.subject), [
      fact(F.source, U.subject.source),
    ]);
  };
  if (kind === 'use') {
    request();
    action('play', W.verbs.play, GL.play, 'play', true);
  }
  if (kind === 'component')
    for (const f of L.foundations.filter(relevant))
      tile(f.id, f.word, f.glyph, f.brief, undefined, 'foundation:' + f.id);
  if (lane || provider) {
    if (provider) {
      const m = K.standings[provider.standing];
      tile('standing', F.standing, m.glyph, m.word, undefined, undefined, m.tone);
      tile('owner', F.owner, GL.owner, provider.where);
      if (provider.digest) tile('digest', F.digest, GL.digest, provider.digest);
      if (provider.need) tile('need', F.need, GL.need, provider.need);
    } else
      for (const key of K.kinds.foundation.lens) {
        const v =
          key === 'callers'
            ? lane.stages.join(', ')
            : key === 'effect'
              ? K.effects[lane.contract.effect].word
              : lane.contract[key];
        tile(
          key,
          F[key],
          {
            input: GL.input,
            result: GL.receipt,
            effect: GL.effect,
            accept: GL.accept,
            failure: GL.failure,
            callers: GL.callers,
          }[key],
          v,
        );
      }
    const candidate = provider || lane.providers.find((p) => p.circuit);
    if (candidate?.circuit) {
      action('circuit', W.verbs.circuit, GL.circuit, 'capability:' + candidate.capability);
      action('trial', W.verbs.trial, GL.trial, 'trial:' + candidate.capability);
    }
    if (lane?.providers.some((p) => used.has(p.capability))) action('play', W.verbs.play, GL.play, 'play');
  }
  if (kind === 'stage' || kind === 'state') {
    if (kind === 'state')
      lens.about = proved(L.states.find((x) => x.id === id))
        ? active.observed
        : W.empty.receipt + ' · ' + L.states.find((x) => x.id === id).receipt;
    if (active?.expected) tile('expected', F.expected, GL.expected, active.expected);
    if (active) tile('observed', F.observed, GL.observed, active.observed);
    const receipt = kind === 'state' ? proved(L.states.find((x) => x.id === id))?.receipt : active?.receipt;
    if (receipt) tile('receipt', F.receipt, GL.receipt, receipt.kind, undefined, 'receipt:' + receipt.id, 'green');
    else if (kind === 'state') tile('receipt', F.receipt, GL.gap, W.empty.receipt);
    if (held) {
      tile('promise', F.promise, GL.promise, U.request.promise);
      tile('obligation', F.obligation, GL.obligation, missing.word, undefined, undefined, 'amber');
      action('decision', W.verbs.decision, GL.decision, 'act:decision', true);
    }
    if (active?.beat) action('open', openWord(W, active.beat), GL.external, 'frame:' + active.beat);
    if (stage) {
      const inv = L.invariants.filter(
        (x) => x.stages.includes(stage.id) || x.foundations.some((k) => stage.foundations.includes(k)),
      );
      if (inv.length)
        tile(
          'invariants',
          F.invariants,
          GL.invariants,
          String(inv.length),
          inv.map((x) => fact(x.word, x.requirement, x.glyph)),
        );
    }
  }
  const shown = new Set(steps.flatMap((x) => x.invoked));
  const executions = R.executions
    .filter((x) => !x.parent || shown.has(x.key))
    .map(({ key, capability, parent, depth, by }) => {
      const step = steps.find((x) => x.invoked.includes(key)),
        work = R.work.find((x) => x.key === key);
      return {
        key,
        capability,
        parent,
        depth,
        by,
        blueprint: d.paths[capability],
        light: parent
          ? work?.checkpoint
            ? 'held'
            : step.light === 'busy' && key !== s.through
              ? 'done'
              : step.light
          : ended
            ? last.light
            : 'busy',
        ...(work ? { work } : {}),
      };
    });
  const focused = executions.find((x) => x.key === (kind === 'execution' ? id : s.through)),
    work = focused?.work;
  const checkpoint =
    work?.checkpoint ||
    ((held || R.follows) &&
      d.runs[R.follows?.run || R.id].work.find(
        (w) => w.checkpoint && (!work?.resume || w.checkpoint.digest === work.resume.digest),
      )?.checkpoint);
  if (kind === 'execution' && focused) {
    lens.word = work?.word || focused.capability;
    lens.about = work?.observed || U.request.promise;
    action('circuit', W.verbs.circuit, GL.circuit, 'capability:' + focused.capability);
    if (work?.source) action('open', openWord(W, work.source), GL.external, 'frame:' + work.source);
  }
  // The SEJ a work wrote or changed: on its own lens, and on its stage's, opened whole in colour with its before, after and preview.
  const sejOf = (key) => R.work.find((w) => w.key === key && w.sej);
  const written =
    kind === 'execution' && focused
      ? sejOf(focused.key)
      : (kind === 'stage' || kind === 'state') && active
        ? active.invoked.map(sejOf).find(Boolean)
        : null;
  if (written)
    tile(
      'sej',
      F.sej,
      GL.braces,
      written.sej[0].word,
      written.sej.map((x) => fact(x.word, x.at, GL.braces)),
      'sej:' + written.key,
      'blue',
    );
  // The stage's own expression on the lifecycle circuit: what it hands its provider, revealed on click.
  if (kind === 'stage' && stage)
    tile('expression', F.expression, GL.expression, stage.operation, [fact(F.request, stage.provider, GL.request)], 'opsej:' + stage.id, 'blue');
  // The specify stage shows the capability's feature spec; a stage whose work ran fixtures shows them run, every provider mocked; a
  // capability with a spec shows where its spec and its SEJ disagree (circuit maintenance's js/feature.js featureFindingsOf).
  if (kind === 'stage' && stage?.id === 'specify' && d.specs[U.subject.id])
    tile('spec', F.spec, GL.spec, d.specs[U.subject.id].title, [fact(F.subject, U.subject.id, GL.contract)], 'spec:' + U.subject.id, 'blue');
  const fx = (kind === 'stage' || kind === 'state') && active ? active.invoked.map((k) => R.work.find((w) => w.key === k && w.fixtures)).find(Boolean) : null;
  if (fx)
    tile('fixtures', F.fixtures, GL.fixtures, String(fx.fixtures.reduce((n, x) => n + d.sources[x.source].examples.length, 0)), fx.fixtures.map(({ source }) => d.sources[source]).map((x) => fact(x.id, x.examples.map((y) => y.label).join(' · '), GL.fixture)), 'fixtures:' + fx.key, 'green');
  const inspected = kind === 'capability' ? id : kind === 'use' ? U.subject.id : null;
  if (d.specs[inspected] && d.sources[inspected]) {
    const found = findingsOf(d, inspected),
      words = d.engine.surface.panels.feature.rules;
    tile('findings', F.findings, found.length ? GL.finding : GL.verified, String(found.length), found.length ? found.map((x) => fact(d.engine.sej.feature.rules[x.rule].level, words[x.rule].replace(/\{(\w+)\}/g, (_, k) => x.vars[k] ?? ''), GL.finding)) : [fact(F.findings, W.empty.findings, GL.findings)], undefined, found.some((x) => d.engine.sej.feature.rules[x.rule].level === 'block') ? 'amber' : 'green');
  }
  if (['execution', 'stage', 'state'].includes(kind) && checkpoint) {
    const fields = [
      fact(F.conversation, checkpoint.conversation, GL.conversation),
      fact(F.turn, checkpoint.turn, GL.turn),
      fact(F.checkpoint, checkpoint.id, GL.checkpoint),
      fact(F.saved, checkpoint.retained, GL.saved),
      fact(F.next, checkpoint.next, GL.resume),
      fact(F.digest, checkpoint.digest, GL.digest),
    ];
    tile('checkpoint', F.checkpoint, GL.checkpoint, checkpoint.id, fields, undefined, 'violet');
  }
  if (kind === 'stage' && active) lens.about = active.observed;
  if (kind === 'state' && held && !proved(L.states.find((x) => x.id === id))) lens.about = missing.word;
  if (kind === 'stage' && active?.light === 'busy') lens.word = work?.word || lens.word;
  if (
    R.answer &&
    focused &&
    [R.answer.producer, R.answer.observer, R.answer.reader].includes(focused.key) &&
    ['execution', 'stage', 'state'].includes(kind)
  ) {
    const answer = d.answers[R.id];
    tile('answer', F.answer, GL.answer, R.answer.digest, [
      ...answer.paragraphs.flatMap((p) => [
        fact(F.result, p.text, GL.result),
        ...p.citations.map((c) => fact(c.word, c.passage, GL.link)),
      ]),
      fact(F.digest, answer.digest, GL.digest),
    ]);
  }
  const lit = [],
    route = [];
  if (s.cap === main(d))
    for (const x of steps) {
      lit.push({ part: x.stage, light: x.light });
      if (x.light === 'prior') continue;
      const op = d.circuits[s.cap].operations.find((o) => o.name === x.stage);
      for (const p of x.calls) {
        // Out through the port to the provider, into the runtime kernel that runs it, and back.
        const a = 'operation:' + op.name,
          b = 'slot:' + op.slot,
          c = 'provider:' + p,
          k = 'kernel:' + kernelOfProvider(d.engine.kernels, p)?.kernel;
        for (const [from, to] of [
          [a, b],
          [b, c],
          [c, k],
          [k, c],
          [c, b],
          [b, a],
        ])
          route.push({ from, to });
      }
    }
  // What this step did to the expressions of the circuit it builds or updates, on the screen at every such step, without a click: the shared
  // strip (circuit maintenance's js/sej-strip.js) of the expressions the step names, each kept where it was written.
  const pairsOf = (items) =>
    items.map((x) => {
      const answer = 'answer' in x ? x.answer : x.example && x.after !== null ? (preview(x.after, x.example).value ?? null) : undefined;
      return {
        at: x.at,
        label: x.word,
        before: x.before,
        after: x.after,
        runs: x.example
          ? [{ given: x.example.input ?? x.example, before: x.was !== undefined ? { value: x.was } : null, after: answer !== undefined ? { value: answer } : null }]
          : [],
      };
    });
  // The feature spec a work begins from or changes, upstream, and the telemetry that follows it, downstream, for the strip's own blocks.
  function specChange(list = []) {
    const lines = (x) => (specOf(d, x) ? gherkinOf(specOf(d, x)).split('\n').filter(Boolean) : []),
      names = (x) => (specOf(d, x) ? telemetryOf(specOf(d, x), d.sources[specOf(d, x).id]).signals.map((y) => y.name + (y.labels ? '{' + Object.values(y.labels).join(',') + '}' : '')) : []);
    const diff = (f) => list.map(({ before, after }) => [f(before), f(after)]).reduce((a, [b, c]) => ({ removed: [...a.removed, ...b.filter((l) => !c.includes(l))], added: [...a.added, ...c.filter((l) => !b.includes(l))] }), { removed: [], added: [] });
    const sp = diff(lines), tm = diff(names);
    return { spec: sp.added.length + sp.removed.length ? { ...sp, isNew: list.every((x) => !specOf(d, x.before)) } : null, telemetry: tm.added.length + tm.removed.length ? { ...tm, broken: [] } : null };
  }
  const doing = R.work.find((w) => w.key === s.through),
    strip =
      doing && (doing.sej || doing.unchanged) && s.at
        ? { work: doing.key, view: { ...stripOfPairs(doing.word, pairsOf(doing.sej ?? []), { example: U.subject.id }), ...specChange(doing.spec) } }
        : null;
  const beats = beatsOf(d),
    b = beats[s.at - 1];
  let dialog = null;
  if (s.modal === 'decision')
    dialog = {
      is: 'decision',
      question: U.decision.question,
      right: U.decision.right,
      wrong: U.decision.wrong,
      reason: s.choice ? U.decision.reason : null,
    };
  // A component of the lifecycle circuit, clicked: the expression it holds, previewed on this run as far as it has gone.
  if (s.modal?.startsWith('opsej:')) {
    const id = s.modal.slice(6),
      receipts = Object.fromEntries(steps.filter((x) => x.receipt).map((x) => [x.stage, x.receipt.digest])),
      st = L.stages.find((x) => x.id === id),
      expressions = st
        ? [
            {
              word: F.request,
              at: '/operations/' + st.operation + '/configuration/request',
              before: null,
              after: st.request,
              example: { input: { request: U.request, subject: U.subject, receipts } },
            },
          ]
        : [
            {
              word: id,
              at: '/then/variants/' + id + '/when/expression',
              before: null,
              after: L.selects[id],
              example: { input: { obligations: R.end.obligations } },
            },
          ];
    dialog = {
      is: 'sej',
      work: st ? st.id : id.toLowerCase(),
      word: st ? st.word : id,
      sources: [],
      view: stripOfPairs(st ? st.word : id, pairsOf(expressions), { example: U.subject.id }),
      reveal: { cap: main(d), part: st ? 'operation:' + st.operation : 'variant:' + id },
    };
  }
  if (s.modal?.startsWith('sej:')) {
    const w = R.work.find((x) => x.key === s.modal.slice(4));
    dialog = {
      is: 'sej',
      work: w.key,
      word: w.word,
      sources: [...new Set(w.sej.map((x) => x.source).filter(Boolean))],
      view: { ...stripOfPairs(w.word, pairsOf(w.sej), { example: U.subject.id }), ...specChange(w.spec) },
      reveal: { cap: d.capOf[R.id + '/' + w.key] ?? U.subject.id, part: partOf(w.sej[0].at) },
    };
  }
  if (s.modal?.startsWith('spec:')) {
    const cap = s.modal.slice(5),
      spec = d.specs[cap],
      text = gherkinOf(spec),
      { source } = undecidedOf(spec, scaffoldSej(scaffoldOfFeature(spec)));
    dialog = { is: 'spec', cap, word: spec.title, gherkin: text, outline: structureOfGherkin(text), scaffold: { ...source, feature: spec } };
  }
  if (s.modal?.startsWith('fixtures:')) {
    const w = R.work.find((x) => x.key === s.modal.slice(9));
    dialog = { is: 'fixtures', work: w.key, word: w.word, runs: w.fixtures.map((x) => d.sources[x.source]).flatMap((src) => src.examples.map((x) => ({ cap: src.id, run: fixtureOf(d, src, x) }))) };
  }
  if (s.modal?.startsWith('receipt:')) {
    const list = steps.filter((x) => x.receipt),
      i = list.findIndex((x) => x.receipt.id === s.modal.split(':')[1]),
      x = list[i],
      r = x.receipt;
    dialog = {
      is: 'receipt',
      id: r.id,
      receipt: r.kind,
      run: r.run || R.id,
      stage: x.stage,
      proves: r.proves ?? null,
      basis: R.subject,
      digest: r.digest,
      previous: list.find((y) => y.receipt.digest === r.previous)?.receipt.id || null,
    };
  }
  return {
    trail: W.top.trail.map((word, i) => ({
      word,
      glyph: i ? GL.stages : GL.catalog,
      target: i ? null : 'view:catalogue',
    })),
    viewbar: W.viewbar.map(({ id, word, glyph, here }) => ({ id, word, glyph, chosen: !!here })),
    open: { kind, id },
    canvas: { rows },
    circuit: { id: s.cap, blueprint: d.paths[s.cap], at: last?.stage || null, lit, route },
    estate: { run: R.id, chips: executions },
    lens,
    dialog,
    strip,
    ...(s.repair?.open ? { dock: { key: dockKeyOf(d, s), estate: !!s.repair.estate } } : {}),
    player: {
      scene: d.scene.id,
      chapters: d.scene.chapters.map((c) => ({ id: c.id, title: c.title, beats: c.beats.length })),
      chapter: b?.chapter || d.scene.chapters[0].id,
      beat: b?.id || null,
      at: s.at,
      of: beats.length,
      say: b?.say || d.scene.about,
    },
  };
}
