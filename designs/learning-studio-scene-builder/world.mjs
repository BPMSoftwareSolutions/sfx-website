// @ts-check
// The business-world grammar of the Scene Builder: a description that tells a living business (people, machines, decisions, movement,
// consequences, measurable outcomes) becomes an episode of the business world (designs/business-world), played on its stage and editions.
//
//   import { worldVocabulary, briefRequest, planRequest, repairRequest, reviewRequest, planProblems, typeRequest, groundRequest, assembleWorld } from './world.mjs';
//
// The estate's ask-model works as a conveyor (the owner, 2026-11-21: "create a conveyor of models that refine the outputs (briefs, etc.)
// until high-fidelity is achieved"): it writes the director's brief (contracts/world-brief.schema.json), composes the plan from the
// description and the brief (contracts/world-plan.schema.json: what happens, who says what, what moves where), mends the plan until every
// rule holds, and reviews it against the description (contracts/world-review.schema.json) until nothing it names is missing. System One
// types its structure in two runs (data/world-questions.json): run A, which kind every part and machine is, what every link means, who of
// the world's people each person is and their voice, which of the lesson's exercises the decision practices, which option holds, the
// condition each choice and each beat puts in force, what each beat teaches and which link each kind of retained event travels; run B, the
// lesson's own words each option rests on and what shows it. The episode is assembled from both, deterministically: the diagram laid out on
// the Studio's grid by search (every link between neighbours in a row or cards in adjacent rows), marks around each part, beats timed from
// their lines (from the spoken clips once FilmCraft has made them), the lesson's pointers, the simulation, the tabletop. A word the model
// wrote is a composed text with its run; a word found verbatim in the description is the owner's quote. Nothing here calls the estate.
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
export const BW = path.join(root, 'designs/business-world');
const json = (/** @type {string} */ file) => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
/** @param {unknown} value */
export const digestOf = (value) => `sha256:${createHash('sha256').update(JSON.stringify(value)).digest('hex')}`;
const fill = (/** @type {string} */ s, /** @type {Record<string, unknown>} */ v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
const load = (/** @type {string} */ p) => import(pathToFileURL(path.join(root, p)).href);
/** The bounds the business world's episode contract sets that a plan can reach: its beats and its marks (places to stand). */
const episodeContract = json(path.join(BW, 'contracts/episode.draft.schema.json'));
const EPISODE = { beats: episodeContract.properties.beats.maxItems, marks: episodeContract.properties.scene.properties.marks.maxItems };
const kebab = (/** @type {string} */ s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'x';

/** Everything the grammar reads: the questions, the plan's contract, the world (its cast, voices, machines, figures), the Studio's kinds, the lesson. */
export async function worldVocabulary() {
  const questions = json(path.join(here, 'data/world-questions.json'));
  const plan = json(path.join(here, 'contracts/world-plan.schema.json'));
  const brief = json(path.join(here, 'contracts/world-brief.schema.json'));
  const review = json(path.join(here, 'contracts/world-review.schema.json'));
  const A = questions.assemble;
  const bw = await import(pathToFileURL(path.join(BW, 'scripts/world.mjs')).href);
  const cast = json(path.join(BW, 'data/cast.json'));
  const film = json(path.join(BW, 'data/film.json'));
  // The characters' figures: the cast's own and one file each for the people episodes add (data/objects/people/).
  const people = path.join(BW, 'data/objects/people');
  const figures = Object.assign({}, json(path.join(BW, 'data/objects/cast.json')).types, ...(fs.existsSync(people) ? fs.readdirSync(people).filter((f) => f.endsWith('.json')).sort().map((f) => json(path.join(people, f)).types) : []));
  const world = Object.assign({}, ...fs.readdirSync(path.join(BW, 'data/objects/world')).filter((f) => f.endsWith('.json')).sort().map((f) => json(path.join(BW, 'data/objects/world', f)).types));
  const studio = json(path.join(root, 'src/content/workbench-learning-objects.json')).types;
  const lesson = json(path.join(root, A.content));
  const catalog = json(path.join(root, A.catalog));
  const { layoutDiagram, lintDiagram } = await load('src/lib/learning-diagram.js');
  const { diagramKit } = await load('src/policy/learning-diagram.js');
  const { spatialPolicy } = await load('src/policy/learning-spatial.js');
  const stage = json(path.join(BW, 'data/stage.json'));
  return { questions, plan, brief, review, cast, film, figures, world, studio, lesson, catalog, stage, bw, layoutDiagram, lintDiagram, diagramKit, unit: spatialPolicy.world.unit };
}

/* ------------------------------------------------------------------ the plan: ask-model */

/** The world's people, as the plan's brief names them. @param {any} vocab */
const peopleLine = (vocab) => vocab.cast.characters.map((/** @type {any} */ c) => {
  const role = vocab.cast.roles.find((/** @type {any} */ r) => r.id === c.role);
  const place = vocab.cast.places.find((/** @type {any} */ p) => p.id === c.place);
  return `${vocab.bw.textOf(c.name).text} (id ${c.id}), ${vocab.bw.textOf(role.label).text}, at the ${vocab.bw.textOf(place.name).text.toLowerCase()}`;
}).join('; ');

/**
 * A model-ask-request.v1 for one station of the conveyor: its lines as the system message, what it works on as the person's, the contract its
 * answer keeps. @param {any} vocab @param {string[]} lines @param {string} content @param {any} contract @param {number} most
 */
function ask(vocab, lines, content, contract, most) {
  const C = vocab.questions.compose;
  const { $schema, $id, ...schema } = contract;
  return {
    requestId: `${C.idPrefix}${randomUUID()}`,
    modelRequest: {
      interaction: { messages: [{ role: 'system', content: lines.map((l) => fill(l, { people: peopleLine(vocab) })).join('\n') }, { role: 'user', content }] },
      responsePolicy: { format: C.format, maximumOutputTokens: most, schema },
    },
  };
}

/** The conveyor's first station: the director's brief of the episode. @param {string} description @param {any} vocab */
export const briefRequest = (description, vocab) => ask(vocab, vocab.questions.brief.system, description, vocab.brief, vocab.questions.brief.maximumOutputTokens);

/** The plan, composed from the description and the director's brief. @param {string} description @param {any} vocab @param {any} brief */
export const planRequest = (description, vocab, brief) => ask(vocab, vocab.questions.compose.system, `${description}\n\nThe director's brief:\n${JSON.stringify(brief)}`, vocab.plan, vocab.questions.compose.maximumOutputTokens);

/** A review of the plan against the description and the brief: what the plan leaves out. @param {string} description @param {any} brief @param {any} plan @param {any} vocab */
export const reviewRequest = (description, brief, plan, vocab) => ask(vocab, vocab.questions.review.system, `The description:\n${description}\n\nThe director's brief:\n${JSON.stringify(brief)}\n\nThe plan:\n${JSON.stringify(plan)}`, vocab.review, vocab.questions.review.maximumOutputTokens);

/** The request that asks ask-model to mend a plan: the same brief, its plan, and what is wrong with it. @param {string} description @param {any} brief @param {any} plan @param {string[]} problems @param {any} vocab */
export function repairRequest(description, brief, plan, problems, vocab) {
  const r = planRequest(description, vocab, brief);
  r.modelRequest.interaction.messages.push(
    { role: 'assistant', content: JSON.stringify(plan) },
    { role: 'user', content: `The plan breaks these rules. Return the whole plan again, as one JSON object to the same schema, with every one of them mended and nothing else changed:\n- ${problems.join('\n- ')}` },
  );
  return r;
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
 * decides once, the story's information fits the lesson diagram's six flows, the episode's twenty-four beats and twenty-four places to stand,
 * the diagram's four places with parts, and the diagram linter's own measure of every label (with the vocabulary). Each problem is a sentence
 * ask-model can mend.
 * @param {any} plan @param {any} [vocab]
 * @returns {string[]}
 */
export function planProblems(plan, vocab) {
  normalize(plan);
  const out = [];
  const ids = (/** @type {any[]} */ list) => new Set(list.map((x) => x.id));
  const places = ids(plan.places), parts = ids(plan.parts), links = ids(plan.links), people = ids(plan.people), machines = ids(plan.machines);
  const stages = new Map(plan.population.stages.map((/** @type {any} */ s) => [s.id, s]));
  const named = [...plan.parts, ...plan.people, ...plan.machines].map((x) => x.id);
  for (const id of new Set(named)) if (named.filter((x) => x === id).length > 1) out.push(`the id ${id} names more than one part, person or machine; give each its own`);
  for (const p of plan.parts) if (!places.has(p.place)) out.push(`part ${p.id} is in place ${p.place}, which is not one of the places`);
  const pairs = new Set();
  for (const l of plan.links) {
    if (!parts.has(l.from) || !parts.has(l.to)) out.push(`link ${l.id} joins ${l.from} and ${l.to}; both must be parts`);
    if (l.from === l.to) out.push(`link ${l.id} joins ${l.from} to itself`);
    if (pairs.has(`${l.from}>${l.to}`)) out.push(`two links run from ${l.from} to ${l.to}; keep one`);
    pairs.add(`${l.from}>${l.to}`);
  }
  for (const p of plan.people) if (!places.has(p.place)) out.push(`person ${p.id} works at ${p.place}, which is not one of the places`);
  for (const p of plan.people) if (kebab(String(p.name)) === kebab(String(p.role)) || /\b(worker|employee|manager|operator|driver|loader|packer|picker|staff)\b/i.test(String(p.name))) out.push(`the person ${p.id} is named ${p.name}, which is a job, not a name: give them a first name of their own`);
  // A person of the world is cast only as who they are: someone in another role is someone new, with a name and an id of their own.
  if (vocab) for (const p of plan.people) {
    const name = String(p.name ?? '').toLowerCase();
    const c = vocab.cast.characters.find((/** @type {any} */ x) => x.id === p.id || vocab.bw.textOf(x.name).text.toLowerCase() === name);
    if (!c) continue;
    const role = vocab.cast.roles.find((/** @type {any} */ r) => r.id === c.role), label = role ? vocab.bw.textOf(role.label).text : c.role;
    const place = vocab.cast.places.find((/** @type {any} */ x) => x.id === c.place);
    if (kebab(String(p.role)) !== c.role && kebab(String(p.role)) !== kebab(label)) out.push(`${p.name} (id ${p.id}) is the world's ${label}${place ? ` at the ${vocab.bw.textOf(place.name).text.toLowerCase()}` : ''}; in this plan they are a ${p.role}: cast someone new for that role, with a name and an id of their own, and change their lines and moves to match`);
  }
  for (const m of plan.machines) if (!parts.has(m.near)) out.push(`machine ${m.id} starts near ${m.near}, which is not a part`);
  const beats = allBeats(plan);
  const beatIds = beats.map(({ beat }) => beat.id);
  for (const id of new Set(beatIds)) if (beatIds.filter((x) => x === id).length > 1) out.push(`the beat id ${id} is used twice`);
  for (const { beat: b, option } of beats) {
    const where = option ? `beat ${b.id} (option ${option})` : `beat ${b.id}`;
    for (const l of b.lines) if (l.speaker !== 'narrator' && !people.has(l.speaker)) out.push(`${where}: the speaker ${l.speaker} is no person (or narrator)`);
    for (const m of b.moves) { if (!people.has(m.who) && !machines.has(m.who) && !parts.has(m.who)) out.push(`${where}: ${m.who} moves, but is no person, machine or part`); if (!parts.has(m.to)) out.push(`${where}: ${m.who} moves to ${m.to}, which is not a part`); }
    for (const a of b.acts) if (!people.has(a.who) && !machines.has(a.who) && !parts.has(a.who)) out.push(`${where}: ${a.who} acts, but is no person, machine or part`);
    for (const step of b.flow) for (const id of step) if (!links.has(id)) out.push(`${where}: the flow names ${id}, which is not a link`);
    for (const id of b.focus) if (!parts.has(id) && !people.has(id) && !machines.has(id) && !places.has(id)) out.push(`${where}: the camera frames ${id}, which is no part, person, machine or place`);
    for (const [id, n] of Object.entries(b.tally ?? {})) { if (!stages.has(id)) out.push(`${where}: the tally counts ${id}, which is no stage`); if (n > plan.population.size) out.push(`${where}: the tally counts ${n} at ${id}, more than ${plan.population.size}`); }
    if (option && b.asks) out.push(`${where}: only a main beat asks the decision`);
  }
  if (plan.beats.filter((/** @type {any} */ b) => b.asks).length !== 1) out.push('exactly one main beat must ask the decision (asks true)');
  if (beats.length > EPISODE.beats) out.push(`the story has ${beats.length} beats, the options' included; the episode holds ${EPISODE.beats}`);
  const options = ids(plan.decision.options);
  if (!options.has(plan.decision.chosen)) out.push(`the decision chooses ${plan.decision.chosen}, which is not one of its options`);
  // Story time goes forward along every path the story can take.
  if (plan.beats.filter((/** @type {any} */ b) => b.asks).length === 1) for (const p of pathsOf(plan)) {
    for (let k = 1; k < p.beats.length; k++) if (minutes(p.beats[k].clock) < minutes(p.beats[k - 1].clock)) out.push(`if the choice is ${p.option}, story time goes back: beat ${p.beats[k].id} at ${p.beats[k].clock} comes after beat ${p.beats[k - 1].id} at ${p.beats[k - 1].clock}; give the beats times that go forward on every path`);
  }
  for (const kind of ['accepted', 'fulfilled']) { const n = plan.population.stages.filter((/** @type {any} */ s) => s.kind === kind).length; if (n !== 1) out.push(`the population has ${n} ${kind} stages; exactly one`); }
  const acc = plan.population.stages.find((/** @type {any} */ s) => s.kind === 'accepted')?.id, ful = plan.population.stages.find((/** @type {any} */ s) => s.kind === 'fulfilled')?.id;
  for (const { beat: b } of beats) if (b.tally && acc && ful && (b.tally[ful] ?? 0) > (b.tally[acc] ?? 0)) out.push(`beat ${b.id} counts more fulfilled than accepted`);
  if (!plan.followed.some((/** @type {any} */ f) => !f.refused)) out.push('every followed unit is refused; the story follows at least one that is accepted');
  const { pairs: stand } = standings(plan);
  if (stand.size > EPISODE.marks) out.push(`people and machines stand at ${stand.size} spots beside the parts across the story; the episode holds ${EPISODE.marks}`);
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
    const owned = new Set(plan.decision.options.flatMap((/** @type {any} */ o) => (Array.isArray(o?.beats) ? o.beats : []).flatMap((/** @type {any} */ b) => [b?.id, String(b?.id ?? '').replace(new RegExp(`-${o.id}$`), '')])));
    plan.beats = plan.beats.filter((/** @type {any} */ b, /** @type {number} */ k) => k <= asking || !owned.has(b?.id));
  }
  const beats = allBeatsLoose(plan);
  // Beat ids, unique.
  const seen = new Set();
  for (const { beat, option } of beats) {
    if (!beat.id) continue;
    if (seen.has(beat.id)) { let id = option ? `${beat.id}-${option}` : `${beat.id}-2`; for (let n = 2; seen.has(id); n++) id = `${beat.id}-${n}`; beat.id = id.slice(0, 40); }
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
  /** The part an id stands for: itself, a place's first part, or the part a machine stands beside. @param {string} id @param {number} [depth] */
  const partOf = (id, depth = 0) => (parts.has(id) ? id : firstPart.get(id) ? firstPart.get(id) : machines.has(id) && depth < 8 ? partOf(machines.get(id).near, depth + 1) : id);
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
  inforce: (/** @type {string} */ id) => `inforce:${id}`,
  lights: (/** @type {string} */ id) => `lights:${id}`,
  because: (/** @type {string} */ id) => `because:${id}`,
  shows: (/** @type {string} */ id) => `shows:${id}`,
};
export const NEW = 'new';
export const NONE = 'none';

/** The lesson's exercises, each an option id e-<lesson>-<part>. @param {any} vocab */
export function exercises(vocab) {
  const T = (/** @type {any} */ v) => vocab.bw.textOf(v).text;
  /** @type {Record<string, {lesson: number, part: number, says: string}>} */
  const out = {};
  vocab.lesson.sections[3].lessons.forEach((/** @type {any} */ l, /** @type {number} */ li) => l.stages[3].parts.forEach((/** @type {any} */ p, /** @type {number} */ pi) => {
    if (p.name && p.prompt) out[`e-${li}-${pi}`] = { lesson: li, part: pi, says: `${l.id} ${l.title}. ${p.name}: ${p.prompt}` };
  }));
  return out;
}
const conditionCriteria = (/** @type {any} */ vocab) => ({ [NONE]: vocab.questions.type.none, ...Object.fromEntries(vocab.lesson.sections[6].conditions.map((/** @type {any} */ c) => [c.id, `${c.condition}: ${c.observable}`])) });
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
  const voices = Object.fromEntries(Object.entries(T.voices).map(([id, v]) => [id, /** @type {any} */ (v).says]));
  for (const p of plan.people) {
    q[Q.who(p.id)] = { type: 'choice', instructions: fill(ask.who, p), criteria: world };
    q[Q.voice(p.id)] = { type: 'choice', instructions: fill(ask.voice, p), criteria: voices };
  }
  q[Q.exercise] = { type: 'choice', instructions: fill(ask.exercise, plan.decision), criteria: Object.fromEntries(Object.entries(exercises(vocab)).map(([id, e]) => [id, e.says])) };
  q[Q.holds] = { type: 'choice', instructions: fill(ask.holds, plan), criteria: Object.fromEntries(plan.decision.options.map((/** @type {any} */ o) => [o.id, o.says])) };
  const main = plan.people[0];
  q[Q.person] = { type: 'choice', instructions: fill(ask.person, main), criteria: Object.fromEntries(vocab.lesson.sections[2].items.map((/** @type {any} */ b) => [b.id, `${b.name}: ${b.owner}`])) };
  const conditions = conditionCriteria(vocab);
  for (const o of plan.decision.options) q[Q.condition(o.id)] = { type: 'choice', instructions: fill(ask.condition, o), criteria: conditions };
  for (const { beat } of allBeats(plan)) {
    q[Q.teaches(beat.id)] = { type: 'choice', instructions: fill(ask.teaches, { title: beat.title, lines: linesOf(beat) }), criteria: T.teaching };
    q[Q.inforce(beat.id)] = { type: 'choice', instructions: fill(ask.inforce, { title: beat.title, lines: linesOf(beat) }), criteria: conditions };
  }
  const links = Object.fromEntries(plan.links.map((/** @type {any} */ l) => [l.id, `${nameOf(plan, l.from)} to ${nameOf(plan, l.to)}: ${l.carries}`]));
  for (const [event, says] of Object.entries(T.events)) q[Q.lights(event)] = { type: 'choice', instructions: fill(ask.lights, { event: says }), criteria: links };
  return { state: { description, plan }, questions: q, model: T.model };
}

/** The lesson's words an option may rest on (why it holds or not), and what may show it, for the lesson the exercise is in. @param {any} vocab @param {string} exercise */
export function groundings(vocab, exercise) {
  const e = exercises(vocab)[exercise];
  const L = vocab.lesson.sections[3].lessons[e.lesson];
  const at = (/** @type {string} */ p) => `/sections/3/lessons/${e.lesson}${p}`;
  /** @type {Record<string, {pointer: string, text: string}>} */
  const because = {};
  for (const s of [0, 1, 2]) L.stages[s].parts.forEach((/** @type {any} */ p, /** @type {number} */ i) => { if (typeof p.text === 'string' && !(s === 0 && i === 0)) because[`w-${s}-${i}`] = { pointer: at(`/stages/${s}/parts/${i}/text`), text: p.text }; });
  (L.stages[3].parts[e.part].expected ?? []).forEach((/** @type {string} */ t, /** @type {number} */ i) => { because[`x-${i}`] = { pointer: at(`/stages/3/parts/${e.part}/expected/${i}`), text: t }; });
  /** @type {Record<string, {pointer: string, text: string}>} */
  const shows = {};
  vocab.lesson.sections[6].conditions.forEach((/** @type {any} */ c, /** @type {number} */ i) => { shows[`o-${i}`] = { pointer: `/sections/6/conditions/${i}/observable`, text: c.observable }; });
  const ev = L.stages[4].parts[0];
  if (typeof ev.evidence === 'string') shows.evidence = { pointer: at('/stages/4/parts/0/evidence'), text: ev.evidence };
  return { lesson: e.lesson, part: e.part, because, shows };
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

/* ------------------------------------------------------------------ the floor: a row for each place, in the order the work reaches it */

/**
 * The floor's cells: each place with parts a row of its own, the places in the order the story's information first reaches them, and in a
 * row its parts in the order the information reaches them (one it never reaches after the rest), each row centred under the widest. No
 * limit on how many parts a row or the floor holds: a floor is the world the story moves through, not a teaching diagram.
 * @param {any} plan @returns {{cells: Record<string, [number, number]>, rows: string[]}}
 */
export function floorCells(plan) {
  const linkOf = new Map(plan.links.map((/** @type {any} */ l) => [l.id, l]));
  const story = pathsOf(plan).find((p) => p.option === plan.decision.chosen)?.beats ?? plan.beats;
  /** @type {string[]} */
  const order = [];
  for (const b of [...story, ...allBeats(plan).map(({ beat }) => beat)]) for (const step of b.flow) for (const id of step) {
    const l = linkOf.get(id);
    if (l) for (const end of [l.from, l.to]) if (!order.includes(end)) order.push(end);
  }
  for (const p of plan.parts) if (!order.includes(p.id)) order.push(p.id);
  const rank = (/** @type {string} */ id) => order.indexOf(id);
  const partsOf = (/** @type {any} */ pl) => plan.parts.filter((/** @type {any} */ p) => p.place === pl.id).map((/** @type {any} */ p) => p.id).sort((x, y) => rank(x) - rank(y));
  const places = plan.places.filter((/** @type {any} */ pl) => partsOf(pl).length).sort((x, y) => rank(partsOf(x)[0]) - rank(partsOf(y)[0]));
  const widest = Math.max(...places.map((pl) => partsOf(pl).length));
  /** @type {Record<string, [number, number]>} */
  const cells = {};
  places.forEach((pl, r) => { const row = partsOf(pl), off = Math.floor((widest - row.length) / 2); row.forEach((id, c) => { cells[id] = [r, off + c]; }); });
  return { cells, rows: places.map((pl) => pl.id) };
}

/* ------------------------------------------------------------------ assembly */

const CLOCK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const minutes = (/** @type {string} */ c) => { const [d, t] = c.split(' '); const [h, m] = t.split(':').map(Number); return CLOCK.indexOf(d) * 1440 + h * 60 + m; };

/**
 * The episode, its diagram and scene, its tabletop, and what the world gains (places, roles, characters, voices), from a record: the plan
 * and both typing runs' answers. Figures the world does not have yet are named, not invented.
 * @param {any} record { id, description, compose: {run}, plan, answers: {[questionId]: {choice}} }
 * @param {any} vocab
 */
export function assembleWorld(record, vocab) {
  const plan = normalize(structuredClone(record.plan)), { id } = record, run = record.compose.run, A = vocab.questions.assemble, T = vocab.questions.type;
  const pick = (/** @type {string} */ q) => record.answers[q]?.choice;
  const desc = record.description;
  /** A text: the owner's words when the description says them verbatim, else composed by ask-model in its run. @param {string} s */
  const text = (s) => (s.length >= 12 && desc.includes(s) ? { from: 'design-discussion.md', quote: s } : { composed: s, run });
  const C = A.content;
  const ptr = (/** @type {string} */ pointer) => ({ from: C, pointer });
  const ex = exercises(vocab)[pick(Q.exercise)];
  if (!ex) throw new Error(`System One chose no exercise of the lesson (${pick(Q.exercise)})`);
  const li = ex.lesson, L = vocab.lesson.sections[3].lessons[li], lessonId = L.id;
  const g = groundings(vocab, pick(Q.exercise));
  const lessonAt = (/** @type {string} */ p) => ptr(`/sections/3/lessons/${li}${p}`);
  const conditionIndex = new Map(vocab.lesson.sections[6].conditions.map((/** @type {any} */ c, /** @type {number} */ i) => [c.id, i]));

  // The world's people: who is already in it, and who is new (with a figure of their own, authored when the world lacks it).
  const existing = new Map(vocab.cast.characters.map((/** @type {any} */ c) => [c.id, c]));
  const takenIds = new Set([...existing.keys()]);
  /** @type {Map<string, string>} plan person id -> character id */
  const charOf = new Map();
  const roles = [], places = [], characters = [], figuresNeeded = [], voices = {};
  for (const p of plan.people) {
    const who = pick(Q.who(p.id));
    if (who && who !== NEW && existing.has(who)) { charOf.set(p.id, who); continue; }
    let cid = kebab(p.id);
    for (let n = 2; takenIds.has(cid); n++) cid = `${kebab(p.id)}-${n}`;
    takenIds.add(cid); charOf.set(p.id, cid);
  }
  const placeIds = new Set(vocab.cast.places.map((/** @type {any} */ x) => x.id));
  for (const pl of plan.places) if (!placeIds.has(pl.id)) places.push({ id: pl.id, name: text(pl.name), about: text(pl.about) });
  const roleIds = new Set(vocab.cast.roles.map((/** @type {any} */ r) => r.id));
  const objectIds = new Set([...Object.keys(vocab.figures), ...Object.keys(vocab.studio), ...Object.keys(vocab.world)]);
  /** @type {Set<string>} */
  const takenObjects = new Set();
  for (const p of plan.people) {
    const cid = /** @type {string} */ (charOf.get(p.id));
    if (existing.has(cid)) continue;
    const role = kebab(p.role);
    if (!roleIds.has(role)) { roles.push({ id: role, label: text(p.role) }); roleIds.add(role); }
    // Each character draws an object of its own: the role's name, unless another character of this world or this episode has it.
    let object = role;
    for (let n = 2; (objectIds.has(object) && !vocab.figures[object]) || takenObjects.has(object) || [...existing.values()].some((/** @type {any} */ c) => c.object === object); n++) object = `${role}-${cid}`.slice(0, 44) + (n > 2 ? `-${n}` : '');
    takenObjects.add(object);
    characters.push({ id: cid, name: text(p.name), role, object, place: p.place, about: text(p.about), episodes: [id] });
    if (!vocab.figures[object]) figuresNeeded.push({ object, name: p.name, role: p.role, looks: p.looks, about: p.about, character: cid });
  }
  for (const p of plan.people) {
    const cid = /** @type {string} */ (charOf.get(p.id));
    if (vocab.film.voices[cid]) continue;
    const v = pick(Q.voice(p.id)) ?? Object.keys(T.voices)[0];
    /** @type {any} */ (voices)[cid] = { natural: v, basic: T.voices[v].basic, pitch: 'default', pace: 1 };
  }
  const speaker = (/** @type {string} */ s) => (s === 'narrator' ? 'narrator' : /** @type {string} */ (charOf.get(s)));
  const machineIds = new Set(plan.machines.map((/** @type {any} */ m) => m.id));
  const partIds = new Set(plan.parts.map((/** @type {any} */ p) => p.id));
  const who = (/** @type {string} */ s) => (machineIds.has(s) || partIds.has(s) ? s : /** @type {string} */ (charOf.get(s)));

  // The diagram: each place with parts a group on a row of its own; the cells found by search; the story's flow and each other choice's.
  const kindOf = (/** @type {string} */ part) => pick(Q.part(part));
  const familyOf = (/** @type {string} */ k) => (vocab.studio[k] ?? vocab.world[k])?.family;
  const icons = A.icons;
  const groups = plan.places.map((/** @type {any} */ pl) => ({ id: pl.id, parts: plan.parts.filter((/** @type {any} */ p) => p.place === pl.id).map((/** @type {any} */ p) => p.id) })).filter((/** @type {any} */ gr) => gr.parts.length);
  const laid = floorCells(plan);
  const paths = pathsOf(plan);
  const chosen = plan.decision.chosen;
  // The floor's flows: one for each path the story can take, its beats' steps in order; a flow passes a link again as the story does.
  const F = A.storyFlow;
  /** @type {Record<string, string>} */
  const flowIdOf = {};
  const flows = paths.flatMap((p, k) => {
    const steps = p.beats.flatMap((/** @type {any} */ b) => b.flow.map((/** @type {string[]} */ s) => [...s]));
    if (!steps.length) return [];
    const mine = p.option === chosen;
    flowIdOf[p.option] = mine ? F.id : `${F.option}-${k + 1}`;
    return [{ id: flowIdOf[p.option], label: mine ? F.label : fill(F.optionLabel, { k: k + 1 }), unit: lessonId, edges: steps.flat(), steps }];
  });
  /** The flows a path plays. @param {string} option */
  const pathFlows = (option) => (flowIdOf[option] ? [flowIdOf[option]] : [F.id]);
  const diagram = {
    $schema: '../../contracts/floor.draft.schema.json',
    id,
    kind: 'floor',
    derivedFrom: { units: [lessonId] },
    title: plan.title,
    groups: groups.map((gr) => {
      const pl = plan.places.find((/** @type {any} */ x) => x.id === gr.id);
      return { id: gr.id, label: pl.name, icon: icons[familyOf(kindOf(gr.parts[0]))] ?? icons.default, nodes: gr.parts, means: 'category' };
    }),
    nodes: plan.parts.map((/** @type {any} */ p) => ({ id: p.id, label: p.label, icon: icons[familyOf(kindOf(p.id))] ?? icons.default, at: laid.cells[p.id] })),
    edges: plan.links.map((/** @type {any} */ l) => ({ id: l.id, from: l.from, to: l.to, means: pick(Q.means(l.id)) ?? 'invocation' })),
    flows,
  };
  const scene = { $schema: '../../../../contracts/editor/content/workbench-learning-scene.schema.json', diagram: id, objects: Object.fromEntries(plan.parts.map((/** @type {any} */ p) => [p.id, kindOf(p.id)])) };

  // Where the parts stand on the floor (world units, as the stage places them), and a mark for every place someone stands beside a part.
  const L0 = vocab.layoutDiagram(diagram, vocab.diagramKit);
  const centre = new Map([...L0.nodes.values()].map((/** @type {any} */ n) => [n.id, [(n.box.x + n.box.w / 2) / vocab.unit, (n.box.y + n.box.h / 2) / vocab.unit]]));
  const footprint = (/** @type {any} */ type) => Math.max(0.3, ...(type?.parts ?? []).map((/** @type {any} */ p) => Math.hypot(Math.abs(p.at[0]) + p.size[0] / 2, Math.abs(p.at[2]) + p.size[2] / 2)));
  const machineKind = (/** @type {string} */ m) => pick(Q.machine(m));
  const { home, pairs } = standings(plan);
  const slotAngles = Array.from({ length: A.slots }, (_, k) => [45, -45, 90, -90, 135, -135, 0, 180][k % 8]);
  /** @type {Map<string, number>} */
  const used = new Map();
  /** @type {Map<string, {id: string, node: string, offset: [number, number], facing: number}>} */
  const marks = new Map();
  for (const pair of pairs) {
    const [w, part] = pair.split('@');
    if (w === part) { marks.set(pair, { id: `${part}-own`.slice(0, 48), node: part, offset: [0, 0], facing: 0 }); continue; }
    const k = used.get(part) ?? 0;
    used.set(part, k + 1);
    const isMachine = machineIds.has(w) || partIds.has(w);
    const reach = footprint(vocab.studio[kindOf(part)] ?? vocab.world[kindOf(part)]) + (isMachine ? footprint(machineIds.has(w) ? vocab.world[machineKind(w)] : vocab.studio[kindOf(w)] ?? vocab.world[kindOf(w)]) + 0.2 : A.personRing - 0.3);
    const a = (slotAngles[k % slotAngles.length] * Math.PI) / 180, r = reach + Math.floor(k / slotAngles.length) * 0.8;
    const offset = /** @type {[number, number]} */ ([+(Math.sin(a) * r).toFixed(2), +(Math.cos(a) * r).toFixed(2)]);
    const facing = Math.round((Math.atan2(-offset[0], -offset[1]) * 180) / Math.PI);
    marks.set(pair, { id: `${who(w)}-at-${part}`.slice(0, 48), node: part, offset, facing });
  }
  const markOf = (/** @type {string} */ w, /** @type {string} */ part) => /** @type {any} */ (marks.get(`${w}@${part}`)).id;
  const posOf = (/** @type {string} */ w, /** @type {string} */ part) => { const m = /** @type {any} */ (marks.get(`${w}@${part}`)), c = /** @type {number[]} */ (centre.get(part)); return [c[0] + m.offset[0], c[1] + m.offset[1]]; };

  // The spoken clips, once FilmCraft has made them: a line keeps its clip's length when its words are unchanged.
  const voiceFile = path.join(BW, 'voice', `${id}.json`);
  const clips = fs.existsSync(voiceFile) ? json(voiceFile).lines : [];
  const clipOf = (/** @type {string} */ beat, /** @type {number} */ k, /** @type {string} */ words) => clips.find((/** @type {any} */ c) => c.beat === beat && c.k === k && c.text === words)?.seconds;

  // The story's condition, each choice's, and the story's own path's beats.
  const optionCondition = (/** @type {string} */ o) => { const c = pick(Q.condition(o)); return c && c !== NONE && conditionIndex.has(c) ? c : null; };
  const storyPath = paths.find((p) => p.option === chosen)?.beats ?? plan.beats;
  const inforce = (/** @type {any} */ b) => { const c = pick(Q.inforce(b.id)); return c && c !== NONE && conditionIndex.has(c) ? c : null; };
  const counts = new Map();
  for (const b of storyPath) { const c = inforce(b); if (c) counts.set(c, (counts.get(c) ?? 0) + 1); }
  const storyCondition = optionCondition(chosen) ?? [...counts].sort((x, y) => y[1] - x[1])[0]?.[0] ?? A.governing;
  const inject = [...new Set([storyCondition, ...plan.decision.options.map((/** @type {any} */ o) => optionCondition(o.id)).filter(Boolean)])];
  const shown = [...new Set([...allBeats(plan).map(({ beat }) => inforce(beat)).filter(Boolean), ...inject])];

  // The followed units, as the simulation judges them.
  const delayed = new Set(plan.decision.options.filter((/** @type {any} */ o) => o.delays).map((/** @type {any} */ o) => optionCondition(o.id)).filter(Boolean));
  const requests = plan.followed.map((/** @type {any} */ f) => ({
    id: f.id,
    label: text(f.label),
    admitted: f.refused ? 'refused' : 'accepted',
    received: f.received,
    deadline: f.deadline,
    reconciled: Object.fromEntries([['none', f.result], ...inject.map((c) => [c, delayed.has(c) ? f.resultIfDelayed : f.result])]),
  }));
  const followed = requests.find((/** @type {any} */ r) => r.admitted === 'accepted');
  const judge = (/** @type {string} */ condition, /** @type {string} */ clock) => {
    const at = followed.reconciled[condition] === undefined ? followed.reconciled.none : followed.reconciled[condition];
    const now = minutes(clock);
    if (now < minutes(followed.received)) return null;
    if (at !== null && minutes(at) <= now && minutes(at) <= minutes(followed.deadline)) return 'met';
    if (now >= minutes(followed.deadline)) return 'missed';
    return 'open';
  };

  // The beats: the main story's, with each option's branch after the beat that asks.
  const asking = plan.beats.findIndex((/** @type {any} */ b) => b.asks);
  const ordered = [...plan.beats.slice(0, asking + 1).map((/** @type {any} */ b) => ({ b, o: null })), ...plan.decision.options.flatMap((/** @type {any} */ o) => o.beats.map((/** @type {any} */ b) => ({ b, o: o.id }))), ...plan.beats.slice(asking + 1).map((/** @type {any} */ b) => ({ b, o: null }))];
  /** @type {Map<string, string>} who -> the part they stand at, as each beat begins, per path */
  const standingAt = (/** @type {string|null} */ option) => {
    /** @type {Map<string, string>} */
    const at = new Map(home);
    /** @type {Map<string, Map<string, string>>} */
    const before = new Map();
    for (const { b, o } of ordered) {
      if (o && o !== option) continue;
      before.set(b.id, new Map(at));
      for (const m of b.moves) at.set(m.who, m.to);
    }
    return before;
  };
  const before = new Map(plan.decision.options.map((/** @type {any} */ o) => [o.id, standingAt(o.id)]));
  const S = vocab.stage;
  const lastMain = plan.beats[plan.beats.length - 1].id, beforeLast = plan.beats.length > 1 ? plan.beats[plan.beats.length - 2].id : null;
  let clockSoFar = null;
  const beats = ordered.map(({ b, o }, index) => {
    const option = o ?? chosen;
    const was = /** @type {Map<string, string>} */ (/** @type {Map<string, Map<string, string>>} */ (before.get(option)).get(b.id) ?? new Map(home));
    // Lines, one after another, each as long as its clip or its words.
    let t = A.lineLead;
    const lines = b.lines.map((/** @type {any} */ l, /** @type {number} */ k) => {
      const at = +t.toFixed(2);
      const seconds = clipOf(b.id, k, l.text) ?? l.text.split(/\s+/).length * A.secondsPerWord + 0.4;
      t += seconds + A.lineGap;
      return { speaker: speaker(l.speaker), at, text: text(l.text) };
    });
    const linesEnd = t;
    // Moves: from where each stands to the part, at the stage's walk or move.
    const blocking = Object.fromEntries(b.moves.map((/** @type {any} */ m) => [who(m.who), markOf(m.who, m.to)]));
    let travel = 0;
    /** @type {Map<string, number>} */
    const arrives = new Map();
    for (const m of b.moves) {
      const from = posOf(m.who, was.get(m.who) ?? /** @type {string} */ (home.get(m.who))), to = posOf(m.who, m.to);
      const gait = machineIds.has(m.who) || partIds.has(m.who) ? S.move : S.walk;
      const s = Math.hypot(to[0] - from[0], to[1] - from[1]) / gait.speed + gait.turnSeconds;
      arrives.set(m.who, A.walkAt + s);
      travel = Math.max(travel, A.walkAt + s);
    }
    const actions = b.acts.map((/** @type {any} */ a, /** @type {number} */ k) => ({ who: who(a.who), action: A.verbs[a.does], at: +((arrives.get(a.who) ?? A.lineLead) + 0.2 + k * 0.3).toFixed(2) }));
    const actsEnd = Math.max(0, ...actions.map((/** @type {any} */ a) => a.at + 2));
    const stepsEnd = b.flow.length ? A.stepsAt + b.flow.length * (S.dots.stepSeconds + S.dots.dwell) : 0;
    const seconds = Math.min(A.beatMaximum, Math.max(A.beatMinimum, Math.ceil((Math.max(linesEnd, travel, actsEnd, stepsEnd) + A.beatTail) * 2) / 2));
    // What the camera frames and from where.
    const frame = b.focus.map((/** @type {string} */ f) => (charOf.has(f) ? charOf.get(f) : f));
    const speakers = new Set(b.lines.map((/** @type {any} */ l) => l.speaker).filter((/** @type {string} */ s) => s !== 'narrator'));
    const view = index === 0 ? 'wide' : speakers.size >= 2 ? 'two' : b.moves.length ? 'tilted' : 'close';
    const fails = b.acts.some((/** @type {any} */ a) => a.does === 'fails');
    clockSoFar = !o ? b.clock : clockSoFar;
    const condition = o ? optionCondition(o) ?? storyCondition : storyCondition;
    const state = judge(o ? (optionCondition(o) ?? storyCondition) : storyCondition, b.clock);
    const inForce = inforce(b);
    /** @type {any} */
    const beat = {
      id: b.id,
      title: text(b.title),
      teaches: pick(Q.teaches(b.id)) ?? 'composition',
      seconds,
      clock: b.clock,
      ...(b.flow.length ? { steps: { at: A.stepsAt, edges: b.flow } } : {}),
      ...(b.moves.length ? { blocking, walkAt: A.walkAt } : {}),
      ...(actions.length ? { actions } : {}),
      shot: { frame: index === 0 ? 'all' : frame, view },
      lines,
      sound: { intensity: fails ? A.intensity.fault : b.flow.length ? A.intensity.busy : A.intensity.calm },
      ...(inForce ? { conditions: [inForce] } : {}),
      ...(state && (o || index <= asking) ? { record: state } : {}),
      ...(b.tally ? { tally: b.tally } : {}),
      ...(b.measured ? { measured: b.measured } : {}),
      ...(b.asks ? { decisions: [plan.decision.id] } : {}),
      ...(b.id === lastMain ? { card: 'debrief' } : b.id === beforeLast ? { card: 'sli' } : {}),
    };
    void condition;
    return beat;
  });

  // The decision: the lesson's exercise, each option's verdict and the lesson's words it rests on.
  const holds = pick(Q.holds);
  const decision = {
    id: plan.decision.id,
    asks: text(plan.decision.asks),
    exercise: lessonAt(`/stages/3/parts/${ex.part}/name`),
    prompt: lessonAt(`/stages/3/parts/${ex.part}/prompt`),
    chosen,
    options: plan.decision.options.map((/** @type {any} */ o) => {
      const because = g.because[pick(Q.because(o.id))] ?? Object.values(g.because)[0];
      const shows = g.shows[pick(Q.shows(o.id))] ?? Object.values(g.shows)[0];
      const c = optionCondition(o.id);
      return { id: o.id, says: text(o.says), holds: o.id === holds, because: ptr(because.pointer), shows: ptr(shows.pointer), plays: o.beats.map((/** @type {any} */ b) => b.id), flow: pathFlows(o.id), ...(c ? { condition: c } : {}) };
    }),
  };

  // The lesson's pointers: what it teaches, its dispositions, its conditions, and the six elements' grounds.
  const ci = vocab.catalog.courses.findIndex((/** @type {any} */ c) => c.id === A.course);
  const mi = vocab.catalog.courses[ci].modules.findIndex((/** @type {any} */ m) => m.id === A.module);
  const bi = vocab.catalog.courses[ci].modules[mi].briefs.findIndex((/** @type {any} */ b) => b.id === lessonId);
  const objective = vocab.lesson.sections[2].items.findIndex((/** @type {any} */ x) => x.id === 'objective');
  const owner = vocab.lesson.sections[2].items.findIndex((/** @type {any} */ x) => x.id === pick(Q.person));
  const proofIds = [...new Set(shown.flatMap((c) => vocab.lesson.sections[6].conditions[/** @type {number} */ (conditionIndex.get(c))].proof))];
  const obligations = vocab.lesson.sections[7].obligations;
  const next = vocab.lesson.sections[3].lessons[li + 1] ? li + 1 : li;
  const main = plan.people[0];
  const episode = {
    $schema: '../../contracts/episode.draft.schema.json',
    v: 1,
    designStatus: 'DRAFT_NOT_ADMITTED',
    id,
    title: text(plan.title),
    logline: text(plan.logline),
    label: { authored: A.label },
    teaches: {
      course: A.course, module: A.module, lesson: lessonId, brief: lessonId.replace('.', '-'),
      title: lessonAt('/title'),
      question: { from: A.catalog, pointer: `/courses/${ci}/modules/${mi}/briefs/${bi}/learnerQuestion` },
    },
    scene: {
      diagram: id, flow: pathFlows(chosen), revision: `data/floors/${id}.json`, scenes: `data/scenes/${id}.json`,
      places: groups.map((gr) => ({ place: gr.id, nodes: gr.parts })),
      marks: [...marks.values()],
      does: Object.fromEntries(plan.parts.map((/** @type {any} */ p) => [p.id, text(p.does)])),
      carries: Object.fromEntries(plan.links.map((/** @type {any} */ l) => [l.id, text(l.carries)])),
    },
    cast: plan.people.map((/** @type {any} */ p) => ({ character: charOf.get(p.id), home: markOf(p.id, /** @type {string} */ (home.get(p.id))) })),
    machines: plan.machines.map((/** @type {any} */ m) => ({ id: m.id, object: machineKind(m.id), name: text(m.name), home: markOf(m.id, m.near), does: text(m.does) })),
    story: { condition: storyCondition, request: followed.id },
    elements: {
      person: { says: text(plan.elements.person), from: [ptr(`/sections/2/items/${owner >= 0 ? owner : objective}/owner`)] },
      objective: { says: text(plan.elements.objective), from: [ptr('/principle')] },
      obligation: { says: text(plan.rule), from: [lessonAt('/stages/2/parts/0/text')] },
      complication: { says: text(plan.elements.complication), from: shown.map((c) => ptr(`/sections/6/conditions/${conditionIndex.get(c)}/condition`)).slice(0, 8) },
      decision: { says: text(plan.elements.decision), from: [lessonAt('/stages/0/parts/1/text')] },
      evidence: { says: text(plan.elements.evidence), from: [lessonAt('/stages/4/parts/0/evidence')] },
    },
    dispositions: Object.fromEntries(['met', 'missed', 'open'].map((k, i) => [k, ptr(`/sections/2/items/${objective}/dispositions/${i}`)])),
    conditions: { from: C, pointer: '/sections/6/conditions', shown },
    beats,
    cards: {
      sli: { title: text(plan.card.title), top: text(plan.card.top), bottom: text(plan.card.bottom), policy: text(plan.card.policy), from: [lessonAt('/stages/1/parts/0/text'), lessonAt(`/stages/3/parts/${ex.part}/expected/0`), ptr(`/sections/6/conditions/${conditionIndex.get(storyCondition)}/observable`)] },
      debrief: {
        title: text(plan.debrief.title),
        demonstrate: lessonAt('/stages/5/parts/1/text'),
        proof: proofIds.slice(0, 6).map((pid) => { const k = obligations.findIndex((/** @type {any} */ x) => x.id === pid); return { name: ptr(`/sections/7/obligations/${k}/name`), text: ptr(`/sections/7/obligations/${k}/text`) }; }),
        next: { lesson: vocab.lesson.sections[3].lessons[next].id, title: ptr(`/sections/3/lessons/${next}/title`), says: text(plan.debrief.next) },
      },
    },
    decisions: [decision],
    simulation: {
      inject,
      observe: inject.includes(A.observe) ? [] : [A.observe],
      baseline: text(plan.baseline),
      requests,
      clock: clocksOf(plan, A.clocks),
    },
    playback: { kinds: Object.fromEntries(Object.keys(T.events).map((k) => [k, [[pick(Q.lights(k)) ?? plan.links[0].id]]])) },
    population: { size: plan.population.size, label: text(plan.population.label), ...(plan.population.measures?.length ? { measures: plan.population.measures.map((/** @type {any} */ m) => ({ id: m.id, label: text(m.label), unit: m.unit })) } : {}), stages: plan.population.stages.map((/** @type {any} */ s) => ({ id: s.id, label: text(s.label), kind: s.kind })) },
    words: { training: { role: { composed: fill(A.role, { name: main.name }), run } }, record: { request: text(plan.population.one) } },
    draws: { training: text(plan.draws.training), tabletop: text(plan.draws.tabletop) },
    film: { file: `${id}.mp4` },
  };
  const tabletop = {
    $schema: '../../contracts/tabletop.draft.schema.json',
    v: 1,
    designStatus: 'DRAFT_NOT_ADMITTED',
    print: A.print,
    pieces: [...plan.people.map((/** @type {any} */ p) => ({ of: 'cast', id: charOf.get(p.id), as: ['standee', 'model'] })), ...plan.parts.map((/** @type {any} */ p) => ({ of: 'node', id: p.id, as: ['model'] }))],
    boards: groups.map((gr) => gr.id),
    tokens: plan.tokens.map((/** @type {any} */ t) => ({ id: t.id, label: text(t.label), count: t.count, about: text(t.about) })),
    cards: ['beats', 'conditions', 'decisions', 'records'],
    rounds: ordered.map(({ b }) => ({ beat: b.id, table: text(b.table) })),
    note: { authored: A.note },
  };
  return { episode, diagram, scene, tabletop, world: { places, roles, characters, existing: [...new Set([...charOf.values()].filter((c) => existing.has(c)))] }, voices, figuresNeeded, lay: laid };
}

/** The story times the simulation's clock offers: every beat's and every deadline, in order, at most as many as the contract holds. @param {any} plan @param {number} most */
function clocksOf(plan, most) {
  const all = [...new Set([...allBeats(plan).map(({ beat }) => beat.clock), ...plan.followed.map((/** @type {any} */ f) => f.deadline)])].sort((a, b) => minutes(a) - minutes(b));
  if (all.length <= most) return all.length >= 2 ? all : [...all, ...all].slice(0, 2);
  return Array.from({ length: most }, (_, k) => all[Math.round((k * (all.length - 1)) / (most - 1))]);
}
