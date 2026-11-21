// @ts-check
/** Structural checks, mechanical normalization and typed questions shared by the conveyor and world assembly. */
import { teachingStage } from './learning-modules.js';

/** @param {string} template @param {Record<string, unknown>} values */
export const fill = (template, values) => template.replace(/\{(\w+)\}/g, (match, key) => Object.hasOwn(values, key) ? String(values[key]) : match);

/** @param {string} name */
const kebab = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** @param {string} clock */
function minutes(clock) {
  const [day, time] = clock.split(' ');
  const [hour, minute] = time.split(':').map(Number);
  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(day) * 1440 + hour * 60 + minute;
}

/** Every beat of a plan with the option that plays it (null for the main story). @param {any} plan */
export const allBeats = (plan) => [...plan.beats.map((/** @type {any} */ b) => ({ beat: b, option: null })), ...plan.decision.options.flatMap((/** @type {any} */ o) => o.beats.map((/** @type {any} */ b) => ({ beat: b, option: o.id })))];

/** The beats of each path the story can take: the main beats up to the asking beat, an option's beats, then the rest. @param {any} plan */
export function pathsOf(plan) {
  const k = plan.beats.findIndex((/** @type {any} */ b) => b.asks);
  return plan.decision.options.map((/** @type {any} */ o) => ({ option: o.id, beats: [...plan.beats.slice(0, k + 1), ...o.beats, ...plan.beats.slice(k + 1)] }));
}

/** Who stands where: each person's and machine's home part, then every part a beat moves them to. @param {any} plan */
export function standings(plan) {
  /** @type {Map<string, string>} */
  const home = new Map([...plan.people.map((/** @type {any} */ p) => [p.id, homePart(plan, p)]), ...plan.machines.map((/** @type {any} */ m) => [m.id, m.near])]);
  /** @type {Set<string>} */
  const pairs = new Set([...home].map(([who, part]) => `${who}@${part}`));
  const partIds = new Set(plan.parts.map((/** @type {any} */ p) => p.id));
  for (const { beat } of allBeats(plan)) {
    for (const m of beat.moves) { pairs.add(`${m.who}@${m.to}`); if (partIds.has(m.who)) { home.set(m.who, m.who); pairs.add(`${m.who}@${m.who}`); } }
    for (const a of beat.acts) if (partIds.has(a.who)) { home.set(a.who, a.who); pairs.add(`${a.who}@${a.who}`); }
  }
  return { home, pairs };
}
/** A person's home part: the first part of their place, else the first part a beat frames them beside. @param {any} plan @param {any} p */
function homePart(plan, p) {
  const inPlace = plan.parts.find((/** @type {any} */ x) => x.place === p.place);
  if (inPlace) return inPlace.id;
  const moved = allBeats(plan).flatMap(({ beat }) => beat.moves).find((/** @type {any} */ m) => m.who === p.id);
  return moved ? moved.to : plan.parts[0].id;
}

/**
 * What the plan's contract cannot say, held to the bounds the episode is drawn under and nothing else: every id resolves, the main character
 * decides once, the story's information fits the lesson diagram's six flows, the episode's beats and places to stand (the policy's episodeLimits),
 * the diagram's four places with parts, and the diagram linter's own measure of every label (with the vocabulary). Each problem is a sentence
 * ask-model can mend. Every sentence is a template of vocab.questions.problems, and the job words are vocab.questions.personWords.
 * @param {any} plan @param {any} [vocab]
 * @returns {string[]}
 */
export function planProblems(plan, vocab) {
  const out = [];
  const P = vocab.questions.problems;
  const jobWord = new RegExp(String.raw`\b(${vocab.questions.personWords.join('|')})\b`, 'i');
  const ids = (/** @type {any[]} */ list) => new Set(list.map((x) => x.id));
  const places = ids(plan.places), parts = ids(plan.parts), links = ids(plan.links), people = ids(plan.people), machines = ids(plan.machines);
  const stages = new Map(plan.population.stages.map((/** @type {any} */ s) => [s.id, s]));
  const named = [...plan.parts, ...plan.people, ...plan.machines].map((x) => x.id);
  for (const id of new Set(named)) if (named.filter((x) => x === id).length > 1) out.push(fill(P.duplicateId, { id }));
  for (const p of plan.parts) if (!places.has(p.place)) out.push(fill(P.partPlace, p));
  const pairs = new Set();
  for (const l of plan.links) {
    if (!parts.has(l.from) || !parts.has(l.to)) out.push(fill(P.linkEnds, l));
    if (l.from === l.to) out.push(fill(P.linkSelf, l));
    if (pairs.has(`${l.from}>${l.to}`)) out.push(fill(P.linkTwice, l));
    pairs.add(`${l.from}>${l.to}`);
  }
  for (const p of plan.people) if (!places.has(p.place)) out.push(fill(P.personPlace, p));
  for (const p of plan.people) if (kebab(String(p.name)) === kebab(String(p.role)) || jobWord.test(String(p.name))) out.push(fill(P.personJob, p));
  // A person of the world is cast only as who they are: someone in another role is someone new, with a name and an id of their own.
  if (vocab) for (const p of plan.people) {
    const name = String(p.name ?? '').toLowerCase();
    const c = vocab.cast.characters.find((/** @type {any} */ x) => x.id === p.id || vocab.bw.textOf(x.name).text.toLowerCase() === name);
    if (!c) continue;
    const role = vocab.cast.roles.find((/** @type {any} */ r) => r.id === c.role), label = role ? vocab.bw.textOf(role.label).text : c.role;
    const place = vocab.cast.places.find((/** @type {any} */ x) => x.id === c.place);
    if (kebab(String(p.role)) !== c.role && kebab(String(p.role)) !== kebab(label)) out.push(fill(P.worldRole, { name: p.name, id: p.id, label, at: place ? fill(P.worldPlace, { place: vocab.bw.textOf(place.name).text.toLowerCase() }) : '', role: p.role }));
  }
  for (const m of plan.machines) if (!parts.has(m.near)) out.push(fill(P.machineNear, m));
  const beats = allBeats(plan);
  const beatIds = beats.map(({ beat }) => beat.id);
  for (const id of new Set(beatIds)) if (beatIds.filter((x) => x === id).length > 1) out.push(fill(P.beatIdTwice, { id }));
  for (const { beat: b, option } of beats) {
    const where = fill(option ? P.beatWhereOption : P.beatWhere, { id: b.id, option });
    const at = (/** @type {string} */ problem) => fill(P.scoped, { where, problem });
    for (const l of b.lines) if (l.speaker !== 'narrator' && !people.has(l.speaker)) out.push(at(fill(P.speaker, l)));
    for (const m of b.moves) { if (!people.has(m.who) && !machines.has(m.who) && !parts.has(m.who)) out.push(at(fill(P.moveWho, m))); if (!parts.has(m.to)) out.push(at(fill(P.moveTo, m))); }
    for (const a of b.acts) if (!people.has(a.who) && !machines.has(a.who) && !parts.has(a.who)) out.push(at(fill(P.actWho, a)));
    for (const step of b.flow) for (const id of step) if (!links.has(id)) out.push(at(fill(P.flowLink, { id })));
    for (const id of b.focus) if (!parts.has(id) && !people.has(id) && !machines.has(id) && !places.has(id)) out.push(at(fill(P.focus, { id })));
    for (const [id, n] of Object.entries(b.tally ?? {})) { if (!stages.has(id)) out.push(at(fill(P.tallyStage, { id }))); if (n > plan.population.size) out.push(at(fill(P.tallyOver, { n, id, size: plan.population.size }))); }
    if (option && b.asks) out.push(at(P.optionAsks));
  }
  if (plan.beats.filter((/** @type {any} */ b) => b.asks).length !== 1) out.push(P.oneAsk);
  if (beats.length > vocab.episodeLimits.beats) out.push(fill(P.beatsOver, { n: beats.length, limit: vocab.episodeLimits.beats }));
  const options = ids(plan.decision.options);
  if (!options.has(plan.decision.chosen)) out.push(fill(P.chosen, plan.decision));
  // Story time goes forward along every path the story can take.
  if (plan.beats.filter((/** @type {any} */ b) => b.asks).length === 1) for (const p of pathsOf(plan)) {
    for (let k = 1; k < p.beats.length; k++) if (minutes(p.beats[k].clock) < minutes(p.beats[k - 1].clock)) out.push(fill(P.timeBack, { option: p.option, id: p.beats[k].id, clock: p.beats[k].clock, prev: p.beats[k - 1].id, prevClock: p.beats[k - 1].clock }));
  }
  for (const kind of ['accepted', 'fulfilled']) { const n = plan.population.stages.filter((/** @type {any} */ s) => s.kind === kind).length; if (n !== 1) out.push(fill(P.stageCount, { n, kind })); }
  const acc = plan.population.stages.find((/** @type {any} */ s) => s.kind === 'accepted')?.id, ful = plan.population.stages.find((/** @type {any} */ s) => s.kind === 'fulfilled')?.id;
  for (const { beat: b } of beats) if (b.tally && acc && ful && (b.tally[ful] ?? 0) > (b.tally[acc] ?? 0)) out.push(fill(P.moreFulfilled, b));
  if (!plan.followed.some((/** @type {any} */ f) => !f.refused)) out.push(P.allRefused);
  const { pairs: stand } = standings(plan);
  if (stand.size > vocab.episodeLimits.marks) out.push(fill(P.marksOver, { n: stand.size, limit: vocab.episodeLimits.marks }));
  return out;
}

/**
 * A plan's mechanical clashes, settled the one way they can be, in place, before the plan is held to its contract (and so recorded as it is
 * assembled): what needs judgment stays with the conveyor's model. Measures given at the top go to the population, and an empty tally or
 * measure is no tally or measure. A beat id used again is told apart by the option it plays for. Two links between the same parts in the same
 * direction are one link that carries both. A machine set beside a machine stands at that machine's part, a move to a place or a machine goes
 * to its part, and a person or a camera target named by a name is named by its id.
 * @param {any} plan
 */
export function normalize(plan) {
  if (!plan || typeof plan !== 'object') return plan;
  if (Array.isArray(plan.measures) && plan.population && !plan.population.measures) { plan.population.measures = plan.measures; delete plan.measures; }
  for (const { beat } of allBeatsLoose(plan)) for (const k of ['tally', 'measured']) if (beat[k] && typeof beat[k] === 'object' && !Object.keys(beat[k]).length) delete beat[k];
  // A beat after the choice that an option also plays is the option's own: the main story's copy goes.
  const asking = (Array.isArray(plan.beats) ? plan.beats : []).findIndex((/** @type {any} */ b) => b && b.asks);
  if (asking >= 0 && Array.isArray(plan.decision?.options)) {
    const owned = new Set(plan.decision.options.flatMap((/** @type {any} */ o) => (Array.isArray(o?.beats) ? o.beats : []).flatMap((/** @type {any} */ b) => [b?.id, String(b?.id ?? '').endsWith(`-${o.id}`) ? String(b.id).slice(0, -1 - o.id.length) : b?.id])));
    plan.beats = plan.beats.filter((/** @type {any} */ b, /** @type {number} */ k) => k <= asking || !owned.has(b?.id));
  }
  const beats = allBeatsLoose(plan);
  // Beat ids, unique.
  const seen = new Set();
  for (const { beat, option } of beats) {
    if (!beat.id) continue;
    if (seen.has(beat.id)) {
      const base = beat.id;
      const suffix = (/** @type {string} */ part) => `${base.slice(0, 39 - part.length)}-${part}`;
      let id = suffix(option && option.length <= 38 ? option : '2');
      for (let n = 2; seen.has(id); n++) id = suffix(String(n));
      beat.id = id;
    }
    seen.add(beat.id);
  }
  // Links, one for each direction between two parts.
  if (Array.isArray(plan.links)) {
    /** @type {Map<string, any>} */
    const first = new Map(), merged = new Map();
    plan.links = plan.links.filter((/** @type {any} */ l) => {
      const key = `${l.from}>${l.to}`, kept = first.get(key);
      if (!kept) { first.set(key, l); return true; }
      if (l.carries && !kept.carries.includes(l.carries)) kept.carries = `${kept.carries}; ${l.carries}`.slice(0, 400);
      merged.set(l.id, kept.id);
      return false;
    });
    for (const { beat } of beats) if (Array.isArray(beat.flow)) beat.flow = beat.flow.map((/** @type {string[]} */ step) => [...new Set(step.map((id) => merged.get(id) ?? id))]);
  }
  const parts = new Set((plan.parts ?? []).map((/** @type {any} */ p) => p.id));
  const firstPart = new Map((plan.places ?? []).map((/** @type {any} */ pl) => [pl.id, (plan.parts ?? []).find((/** @type {any} */ p) => p.place === pl.id)?.id]));
  const machines = new Map((plan.machines ?? []).map((/** @type {any} */ m) => [m.id, m]));
  /** Resolve a machine chain without conflating a cycle with a valid destination. @param {string} id */
  function partOf(id) {
    const seen = new Set();
    let part = id;
    while (!parts.has(part) && machines.has(part)) {
      if (seen.has(part)) return id;
      seen.add(part);
      part = machines.get(part).near;
    }
    return firstPart.get(part) ?? part;
  }
  for (const m of machines.values()) m.near = partOf(m.near);
  const byName = new Map([...(plan.people ?? []), ...(plan.machines ?? []), ...(plan.parts ?? [])].flatMap((/** @type {any} */ x) => [[String(x.name ?? x.label ?? '').toLowerCase(), x.id], [x.id, x.id]]));
  const people = new Set((plan.people ?? []).map((/** @type {any} */ p) => p.id));
  for (const { beat } of beats) {
    for (const m of beat.moves ?? []) { m.who = byName.get(String(m.who).toLowerCase()) ?? m.who; m.to = partOf(m.to); }
    for (const l of beat.lines ?? []) { const id = byName.get(String(l.speaker).toLowerCase()); if (id && people.has(id)) l.speaker = id; }
    if (Array.isArray(beat.acts)) beat.acts = beat.acts.map((/** @type {any} */ x) => ({ ...x, who: byName.get(String(x.who).toLowerCase()) ?? x.who }));
    if (Array.isArray(beat.focus)) beat.focus = [...new Set(beat.focus.map((/** @type {string} */ f) => byName.get(String(f).toLowerCase()) ?? f))];
  }
  return plan;
}
/** Every beat of a plan that may not hold its contract yet, with the option that plays it. @param {any} plan */
const allBeatsLoose = (plan) => [...(Array.isArray(plan.beats) ? plan.beats : []).filter((/** @type {any} */ b) => b && typeof b === 'object').map((/** @type {any} */ b) => ({ beat: b, option: null })), ...(Array.isArray(plan.decision?.options) ? plan.decision.options : []).flatMap((/** @type {any} */ o) => (Array.isArray(o?.beats) ? o.beats : []).filter((/** @type {any} */ b) => b && typeof b === 'object').map((/** @type {any} */ b) => ({ beat: b, option: o.id })))];

/* ------------------------------------------------------------------ typing: System One */

/** The question ids System One answers. */
export const Q = {
  figure: (/** @type {string} */ id) => `figure:${id}`,
  part: (/** @type {string} */ id) => `part:${id}`,
  machine: (/** @type {string} */ id) => `machine:${id}`,
  means: (/** @type {string} */ id) => `means:${id}`,
  who: (/** @type {string} */ id) => `who:${id}`,
  voice: (/** @type {string} */ id) => `voice:${id}`,
  exercise: 'exercise',
  holds: 'holds',
  person: 'person',
  condition: (/** @type {string} */ id) => `condition:${id}`,
  teaches: (/** @type {string} */ id) => `teaches:${id}`,
  observation: (/** @type {string} */ id) => `observation:${id}`,
  inforce: (/** @type {string} */ id) => `inforce:${id}`,
  lights: (/** @type {string} */ id) => `lights:${id}`,
  because: (/** @type {string} */ id) => `because:${id}`,
  shows: (/** @type {string} */ id) => `shows:${id}`,
};
export const NEW = 'new';
export const NONE = 'none';

/** Exercises drawn from the selected scenario's evidence stage. @param {any} vocab */
export function exercises(vocab) {
  const { value, pointer } = teachingStage(vocab.taught, 'evidence');
  return Object.fromEntries(value.parts.flatMap((/** @type {any} */ part, /** @type {number} */ i) => part.kind === 'exercise'
    ? [[`e-${vocab.taught.index}-${i}`, { pointer: `${pointer}/parts/${i}`, value: part, says: `${part.name}: ${part.prompt}` }]] : []));
}

/** Conditions named by the selected scenario, by identity within its laboratory. @param {any} vocab */
export function taughtConditions(vocab) {
  const evolution = teachingStage(vocab.taught, 'evolution');
  const ids = new Set(evolution.value.parts.flatMap((/** @type {any} */ part) => part.kind === 'laboratory' ? part.conditions : []));
  return vocab.teaching.laboratory.value.conditions.filter((/** @type {any} */ condition) => condition.taught === vocab.binding.lesson || ids.has(condition.id));
}
const conditionCriteria = (/** @type {any} */ vocab) => ({ [NONE]: vocab.questions.type.none, ...Object.fromEntries(taughtConditions(vocab).map((/** @type {any} */ c) => [c.id, `${c.condition}: ${c.observable}`])) });
const linesOf = (/** @type {any} */ b) => b.lines.map((/** @type {any} */ l) => l.text).join(' ');
const nameOf = (/** @type {any} */ plan, /** @type {string} */ id) => [...plan.parts.map((/** @type {any} */ p) => [p.id, p.label]), ...plan.people.map((/** @type {any} */ p) => [p.id, p.name]), ...plan.machines.map((/** @type {any} */ m) => [m.id, m.name])].find(([x]) => x === id)?.[1] ?? id;

/** System One's run A: the structure of a plan. @param {string} description @param {any} plan @param {any} vocab */
export function typeRequest(description, plan, vocab) {
  const T = vocab.questions.type, ask = T.ask;
  /** @type {Record<string, unknown>} */
  const q = {};
  const kinds = Object.fromEntries([...Object.entries(vocab.studio), ...Object.entries(vocab.world)].map(([id, t]) => [id, `${t.label}: ${t.meaning}`]));
  const machines = Object.fromEntries(Object.entries(vocab.world).map(([id, t]) => [id, `${/** @type {any} */ (t).label}: ${/** @type {any} */ (t).meaning}`]));
  for (const p of plan.parts) q[Q.part(p.id)] = { type: 'choice', instructions: fill(ask.part, p), criteria: kinds };
  for (const m of plan.machines) q[Q.machine(m.id)] = { type: 'choice', instructions: fill(ask.machine, m), criteria: machines };
  for (const l of plan.links) q[Q.means(l.id)] = { type: 'choice', instructions: fill(ask.means, { from: nameOf(plan, l.from), to: nameOf(plan, l.to), carries: l.carries }), criteria: T.means };
  const world = { ...Object.fromEntries(vocab.cast.characters.map((/** @type {any} */ c) => [c.id, `${vocab.bw.textOf(c.name).text}: ${vocab.bw.textOf(c.about).text}`])), [NEW]: T.newPerson };
  const figures = Object.fromEntries(Object.entries(vocab.figures).map(([id, figure]) => {
    const {label, meaning} = /** @type {any} */ (figure);
    return [id, `${label}: ${meaning}`];
  }));
  const voices = Object.fromEntries(Object.entries(T.voices).map(([id, v]) => [id, /** @type {any} */ (v).says]));
  for (const p of plan.people) {
    q[Q.who(p.id)] = { type: 'choice', instructions: fill(ask.who, p), criteria: world };
    q[Q.figure(p.id)] = { type: 'choice', instructions: fill(ask.figure, p), criteria: figures };
    q[Q.voice(p.id)] = { type: 'choice', instructions: fill(ask.voice, p), criteria: voices };
  }
  q[Q.exercise] = { type: 'choice', instructions: fill(ask.exercise, plan.decision), criteria: Object.fromEntries(Object.entries(exercises(vocab)).map(([id, e]) => [id, e.says])) };
  q[Q.holds] = { type: 'choice', instructions: fill(ask.holds, plan), criteria: Object.fromEntries(plan.decision.options.map((/** @type {any} */ o) => [o.id, o.says])) };
  const main = plan.people[0];
  q[Q.person] = { type: 'choice', instructions: fill(ask.person, main), criteria: Object.fromEntries(vocab.teaching.boundaries.value.items.map((/** @type {any} */ b) => [b.id, `${b.name}: ${b.owner}`])) };
  const conditions = conditionCriteria(vocab);
  const observations = Object.fromEntries(Object.entries(vocab.observationRules).map(([id, rule]) => [id, /** @type {any} */ (rule).label]));
  for (const condition of taughtConditions(vocab)) q[Q.observation(condition.id)] = { type: 'choice', instructions: fill(ask.observation, condition), criteria: observations };
  for (const o of plan.decision.options) q[Q.condition(o.id)] = { type: 'choice', instructions: fill(ask.condition, o), criteria: conditions };
  for (const { beat } of allBeats(plan)) {
    q[Q.teaches(beat.id)] = { type: 'choice', instructions: fill(ask.teaches, { title: beat.title, lines: linesOf(beat) }), criteria: T.teaching };
    q[Q.inforce(beat.id)] = { type: 'choice', instructions: fill(ask.inforce, { title: beat.title, lines: linesOf(beat) }), criteria: conditions };
  }
  const links = Object.fromEntries(plan.links.map((/** @type {any} */ l) => [l.id, fill(ask.link, { from: nameOf(plan, l.from), to: nameOf(plan, l.to), carries: l.carries })]));
  for (const [event, says] of Object.entries(T.events)) q[Q.lights(event)] = { type: 'choice', instructions: fill(ask.lights, { event: says }), criteria: links };
  return { state: { description, plan }, questions: q, model: T.model };
}

/** The lesson's words an option may rest on (why it holds or not), and what may show it, for the lesson the exercise is in. @param {any} vocab @param {string} exercise */
export function groundings(vocab, exercise) {
  const e = exercises(vocab)[exercise];
  /** @type {Record<string, {pointer: string, text: string}>} */
  const because = {};
  for (const kind of ['promise', 'contract', 'composition']) {
    const stage = teachingStage(vocab.taught, kind);
    stage.value.parts.forEach((/** @type {any} */ part, /** @type {number} */ i) => {
      if (typeof part.text === 'string') because[`w-${kind}-${i}`] = { pointer: `${stage.pointer}/parts/${i}/text`, text: part.text };
    });
  }
  /** @type {Record<string, {pointer: string, text: string}>} */
  const shows = {};
  const lab = vocab.teaching.laboratory;
  for (const c of taughtConditions(vocab)) {
    const i = lab.value.conditions.indexOf(c);
    shows[`o-${i}`] = { pointer: `${lab.pointer}/conditions/${i}/observable`, text: c.observable };
  }
  const realization = teachingStage(vocab.taught, 'realization');
  realization.value.parts.forEach((/** @type {any} */ part, /** @type {number} */ i) => {
    if (typeof part.evidence === 'string') shows[`evidence-${i}`] = { pointer: `${realization.pointer}/parts/${i}/evidence`, text: part.evidence };
    if (Array.isArray(part.evidence)) part.evidence.forEach((/** @type {string} */ text, /** @type {number} */ j) => {
      shows[`evidence-${i}-${j}`] = { pointer: `${realization.pointer}/parts/${i}/evidence/${j}`, text };
    });
  });
  e.value.expected.forEach((/** @type {string} */ text, /** @type {number} */ i) => {
    const pointer = `${e.pointer}/expected/${i}`;
    because[`x-${i}`] = { pointer, text };
    shows[`exercise-${i}`] = { pointer, text };
  });
  return { because, shows };
}

/** System One's run B: the lesson's words each option rests on. @param {string} description @param {any} plan @param {string} exercise @param {any} vocab */
export function groundRequest(description, plan, exercise, vocab) {
  const T = vocab.questions.type, ask = T.ask, g = groundings(vocab, exercise);
  /** @type {Record<string, unknown>} */
  const q = {};
  const crit = (/** @type {Record<string, {text: string}>} */ m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.text]));
  for (const o of plan.decision.options) {
    q[Q.because(o.id)] = { type: 'choice', instructions: fill(ask.because, o), criteria: crit(g.because) };
    q[Q.shows(o.id)] = { type: 'choice', instructions: fill(ask.shows, o), criteria: crit(g.shows) };
  }
  return { state: { description, plan }, questions: q, model: T.model };
}


