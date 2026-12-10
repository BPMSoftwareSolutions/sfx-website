// The scene and a person's selections share the same state transitions.
export const beatsOf = (d) => d.scene.chapters.flatMap((c) => c.beats.map((b) => ({ ...b, chapter: c.id })));
export const main = (d) => d.lifecycle.circuit.split('/').pop().slice(0, -5);
export function initial(d) {
  return {
    at: 0,
    run: d.scene.start.run,
    open: 'use:' + d.scene.use,
    cap: main(d),
    limit: 0,
    finished: false,
    resuming: false,
    choice: null,
    modal: null,
    frame: null,
    estate: false,
    playing: false,
    speed: 1,
    captions: true,
    yourTurn: false,
  };
}
export function select(d, s, t) {
  const [kind, id] = t.split(':');
  s.frame = null;
  s.modal = null;
  if (kind === 'frame') {
    s.frame = id;
    return;
  }
  if (kind === 'act') {
    if (id === 'decision' || id === 'wrong' || id === 'right') {
      s.choice = id === 'decision' ? null : id;
      s.modal = 'decision';
    }
    if (id === 'resume') {
      s.run = Object.values(d.runs).find((r) => r.follows?.run === s.run)?.id || s.run;
      s.resuming = true;
      s.limit = d.runs[s.run].stages.length;
      s.open = 'stage:' + d.runs[s.run].follows.from;
    }
    if (id === 'finish') {
      s.finished = true;
      s.resuming = false;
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
    playing: s.playing,
    speed: s.speed,
    captions: s.captions,
    yourTurn: s.yourTurn,
    estate: s.estate,
    at: Math.max(0, Math.min(at, beats.length)),
  });
  for (const b of beats.slice(0, s.at))
    for (const a of b.do) {
      const [kind, id] = a.click.split(':');
      const stage =
        kind === 'stage' ? id : kind === 'state' ? d.lifecycle.states.find((x) => x.id === id)?.stage : null;
      if (stage) s.limit = Math.max(s.limit, d.runs[s.run].stages.findIndex((x) => x.stage === stage) + 1);
      select(d, s, a.click);
    }
}
export function visible(d, s) {
  const r = d.runs[s.run];
  return r.stages
    .slice(0, s.limit)
    .map((x) =>
      s.resuming && x.light !== 'prior'
        ? {
            stage: x.stage,
            light: 'busy',
            calls: x.calls.slice(0, 1),
            expected: x.expected,
            observed: d.surface.empty.pending,
          }
        : x,
    );
}
const fact = (word, value, glyph = 'info') => ({ word, value: String(value), glyph });
export function viewOf(d, s) {
  const L = d.lifecycle,
    W = d.surface,
    F = W.lens,
    K = d.kinds,
    U = d.uses.uses.find((x) => x.id === d.scene.use),
    R = d.runs[s.run],
    steps = visible(d, s),
    last = steps.at(-1),
    ended = steps.length === R.stages.length && !s.resuming,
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
    provider = lane?.providers.find((p) => p.capability === id);
  const proved = (x) =>
    steps.find((y) => y.receipt?.kind === x.receipt && y.receipt.proves === x.id && y.stage === x.stage);
  const used = new Set(U.runs.flatMap((k) => d.runs[k].stages.flatMap((x) => x.calls)));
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
          fact(F.receipt, proved(x)?.receipt.id || W.empty.receipt, 'receipt'),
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
        chip('use', x, !lane || lane.providers.some((p) => used.has(p.capability)) ? 'current' : 'off', [
          fact(F.promise, x.request.promise),
        ]),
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
      tile(k, F[k], { promise: 'chat', audience: 'user', criterion: 'target' }[k], v);
    tile('subject', F.subject, 'revision', U.subject.id + ' · ' + F.generation + ' ' + U.subject.revision, [
      fact(F.source, U.subject.source),
    ]);
  };
  if (kind === 'use') {
    request();
    action('play', W.verbs.play, 'play', 'play', true);
  }
  if (kind === 'component')
    for (const f of L.foundations.filter(relevant))
      tile(f.id, f.word, f.glyph, f.brief, undefined, 'foundation:' + f.id);
  if (lane) {
    if (provider) {
      const m = K.standings[provider.standing];
      tile('standing', F.standing, m.glyph, m.word, undefined, undefined, m.tone);
      tile('owner', F.owner, 'database', provider.where);
      if (provider.digest) tile('digest', F.digest, 'digest', provider.digest);
      if (provider.need) tile('need', F.need, 'gap', provider.need);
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
            input: 'input-mark',
            result: 'receipt',
            effect: 'bolt',
            accept: 'verified',
            failure: 'alert',
            callers: 'route',
          }[key],
          v,
        );
      }
    const candidate = provider || lane.providers.find((p) => p.circuit);
    if (candidate?.circuit) {
      action('circuit', W.verbs.circuit, 'route', 'capability:' + candidate.capability);
      action('trial', W.verbs.trial, 'flask', 'trial:' + candidate.capability);
    }
    if (lane.providers.some((p) => used.has(p.capability))) action('play', W.verbs.play, 'play', 'play');
  }
  if (kind === 'stage' || kind === 'state') {
    if (kind === 'state')
      lens.about = proved(L.states.find((x) => x.id === id))
        ? active.observed
        : W.empty.receipt + ' · ' + L.states.find((x) => x.id === id).receipt;
    if (active?.expected) tile('expected', F.expected, 'target', active.expected);
    if (active) tile('observed', F.observed, 'eye', active.observed);
    const receipt = kind === 'state' ? proved(L.states.find((x) => x.id === id))?.receipt : active?.receipt;
    if (receipt) tile('receipt', F.receipt, 'receipt', receipt.kind, undefined, 'receipt:' + receipt.id, 'green');
    else if (kind === 'state') tile('receipt', F.receipt, 'gap', W.empty.receipt);
    if (held) {
      tile('promise', F.promise, 'chat', U.request.promise);
      tile('obligation', F.obligation, 'alert', missing.word, undefined, undefined, 'amber');
      action('decision', W.verbs.decision, 'proposal', 'act:decision', true);
    }
    if (active?.beat) action('open', W.verbs.open, 'external', 'frame:' + active.beat.split('#')[1]);
    if (stage) {
      const inv = L.invariants.filter(
        (x) => x.stages.includes(stage.id) || x.foundations.some((k) => stage.foundations.includes(k)),
      );
      if (inv.length)
        tile(
          'invariants',
          F.invariants,
          'shield',
          String(inv.length),
          inv.map((x) => fact(x.word, x.requirement, x.glyph)),
        );
    }
  }
  const executions = R.executions
    .filter((x) => !x.parent || steps.some((y) => y.light !== 'prior' && y.calls.includes(x.capability)))
    .map(({ key, capability, parent, depth }) => ({
      key,
      capability,
      parent,
      depth,
      blueprint: d.paths[capability],
      light: parent ? steps.find((y) => y.calls.includes(capability))?.light || 'off' : ended ? last.light : 'busy',
    }));
  const lit = [],
    route = [];
  if (s.cap === main(d))
    for (const x of steps) {
      lit.push({ part: x.stage, light: x.light });
      if (x.light === 'prior') continue;
      const op = d.circuits[s.cap].operations.find((o) => o.name === x.stage);
      for (const p of x.calls) {
        const a = 'operation:' + op.name,
          b = 'slot:' + op.slot,
          c = 'provider:' + p;
        for (const [from, to] of [
          [a, b],
          [b, c],
          [c, b],
          [b, a],
        ])
          route.push({ from, to });
      }
    }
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
      proves: r.proves,
      basis: R.subject,
      digest: r.digest,
      previous: list[i - 1]?.receipt.id || null,
    };
  }
  return {
    trail: W.top.trail.map((word, i) => ({
      word,
      glyph: i ? 'stages' : 'catalog',
      target: i ? null : 'view:catalogue',
    })),
    viewbar: W.viewbar.map(({ id, word, glyph, here }) => ({ id, word, glyph, chosen: !!here })),
    open: { kind, id },
    canvas: { rows },
    circuit: { id: s.cap, blueprint: d.paths[s.cap], at: last?.stage || null, lit, route },
    estate: { run: R.id, chips: executions },
    lens,
    dialog,
    player: {
      scene: d.scene.id,
      chapters: d.scene.chapters.map((c) => ({ id: c.id, title: c.title, beats: c.beats.length })),
      chapter: b?.chapter || d.scene.chapters[0].id,
      beat: b?.id || null,
      at: s.at,
      of: beats.length,
      playing: s.playing,
      speed: s.speed,
      captions: s.captions,
      yourTurn: s.yourTurn,
      say: b?.say || d.scene.about,
    },
  };
}
