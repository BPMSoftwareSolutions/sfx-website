// @ts-check
/** A described estate is a teaching scene. Its boards and execution are assembled from the proposal. */
import { objectFootprint, sceneNoise } from '../../lib/learning-scene-noise.js';
import { sha256 } from '../../lib/authoring.js';
import { fill } from '../../lib/learning-scene-world-plan.js';
import { contractFindings } from '../../lib/learning-scene-agent.js';
import { conveyorPolicy } from '../../policy/learning-scene-conveyor.js';
/** Contract findings in the loop's words (policy/learning-scene-conveyor words). */
const loopWords = conveyorPolicy.words;
import { estateQuestions } from '../../policy/learning-scene-conveyor.js';
import { worldPolicy } from '../../policy/learning-world.js';
import { diagramKit } from '../../policy/learning-diagram.js';
import { estatePlayback } from './learning-scene-estate-playback.js';
import { validate as validatePlayback } from '../../generated/validators/scene-conveyor-estate-playback.js';
import { estateFamilies, estateKinds } from '../../policy/workbench-estate.js';
import { validate as validateAssembly } from '../../generated/validators/scene-conveyor-estate-assembly.js';
import { validate as validateScreen } from '../../generated/validators/scene-conveyor-estate-screen.js';

/** A sample's digest, in the words of the policy's sample template. @param {string} template @param {unknown} value */
const sample = (template, value) => fill(template, { value: `sha256:${sha256(JSON.stringify(value)).slice(7, 15)}` });

export function estateVocabulary() {
  const families = Object.fromEntries(estateFamilies.map((family) => [family.id, {
    ...family, kinds: Object.fromEntries(family.kinds.map((id) => [id, estateKinds[id]])),
  }]));
  const machines = estateQuestions.type.machineFamilies.flatMap((/** @type {string} */ id) => Object.values(families[id].kinds));
  return { families, questions: estateQuestions, machines };
}

/** The question ids System One answers, one per structural fact. */
export const Q = {
  stated: (/** @type {string} */ b) => `stated:${b}`,
  wire: (/** @type {string} */ b) => `wire:${b}`,
  call: (/** @type {string} */ b) => `call:${b}`,
  ends: (/** @type {string} */ c) => `ends:${c}`,
  stops: (/** @type {string} */ c) => `stops:${c}`,
  returns: (/** @type {string} */ c) => `returns:${c}`,
  publish: (/** @type {string} */ c) => `publish:${c}`,
  machine: (/** @type {string} */ c, /** @type {string} */ o) => `machine:${c}:${o}`,
  together: (/** @type {string} */ a, /** @type {string} */ b) => `together:${a}:${b}`,
};
/** The option of a stops question that means the capability finishes everything: no plan id can be it. */
export const LAST = 'LAST';
const ESTATE_PLACE = 'estate';

/**
 * The ask-system-one input (system-one-request.v1) that types a plan: the description and the plan are its state, and each question is
 * one structural fact, its options the estate's own values with what each means.
 * @param {string} description @param {any} plan @param {any} vocab
 */
export function typeRequest(description, plan, { questions, machines }) {
  const T = questions.type;
  const name = new Map(plan.capabilities.map((/** @type {any} */ c) => [c.id, c.name]));
  /** @type {Record<string, unknown>} */
  const q = {};
  for (const b of plan.bindings) {
    const v = { consumer: name.get(b.consumer) ?? b.consumer, provider: name.get(b.provider) ?? b.provider };
    q[Q.stated(b.id)] = { type: 'noul', instructions: fill(T.ask.stated, v) };
    q[Q.wire(b.id)] = { type: 'choice', instructions: fill(T.ask.wire, v), criteria: T.wires };
    q[Q.call(b.id)] = { type: 'choice', instructions: fill(T.ask.call, v), criteria: T.calls };
  }
  const machineCriteria = Object.fromEntries(machines.map((/** @type {any} */ k) => [k.id, `${k.label}: ${k.meaning}`]));
  const ask = (/** @type {string} */ owner, /** @type {string} */ who, /** @type {any[]} */ ops) => {
    for (const o of ops) q[Q.machine(owner, o.id)] = { type: 'choice', instructions: fill(T.ask.machine, { label: o.label, name: who, does: o.does }), criteria: machineCriteria };
  };
  for (const c of plan.capabilities) {
    q[Q.ends(c.id)] = { type: 'choice', instructions: fill(T.ask.ends, { name: c.name }), criteria: T.ends };
    q[Q.stops(c.id)] = { type: 'choice', instructions: fill(T.ask.stops, { name: c.name }), criteria: { ...Object.fromEntries(c.operations.map((/** @type {any} */ o) => [o.id, `${o.label}: ${o.does}`])), [LAST]: T.last } };
    q[Q.returns(c.id)] = { type: 'choice', instructions: fill(T.ask.returns, { name: c.name }), criteria: Object.fromEntries(c.answers.map((/** @type {string} */ a) => [a, a.replace(/_/g, ' ').toLowerCase()])) };
    q[Q.publish(c.id)] = { type: 'noul', instructions: fill(T.ask.publish, { name: c.name, estate: plan.estate.name }) };
    ask(c.id, c.name, c.operations);
  }
  ask(ESTATE_PLACE, plan.estate.name, plan.estate.operations);
  for (let i = 0; i < plan.stories.length; i++) {
    for (let j = i + 1; j < plan.stories.length; j++) {
      q[Q.together(plan.stories[i].id, plan.stories[j].id)] = { type: 'noul', instructions: fill(T.ask.together, { first: plan.stories[i].label, second: plan.stories[j].label }) };
    }
  }
  return { state: { description, plan }, questions: q, model: T.model };
}

/** A capability id from a name, unique in the scene. @param {Set<string>} taken @param {string} name */
function capabilityIdOf(taken, name) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'capability';
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  taken.add(id);
  return id;
}

/**
 * The estate scene a plan and its typed answers make: the estate design's assembly and screen documents.
 * @param {{id: string, description: string, plan: any, answers: Record<string, any>, runs: {compose: string, type: string}}} record
 * @param {any} vocab
 */
export function assembleEstate({ id, plan, answers, runs }, { questions }) {
  const W = questions.words;
  const T = questions.type;
  const F = questions.findings;
  const revision = fill(F.sample, { value: 1 });
  /** System One's choice for a question; every question the plan asks has one. @param {string} q */
  const choice = (q) => {
    const a = answers[q];
    if (!a || typeof a.choice !== 'string') throw new Error(`${id}: System One gave no choice for ${q}`);
    return a.choice;
  };
  /** @param {string} q */
  const yes = (q) => {
    const a = answers[q];
    if (!a || typeof a.noul !== 'number') throw new Error(`${id}: System One gave no answer for ${q}`);
    return a.noul >= T.yes;
  };

  // The cards: the estate is a plate, and every capability stands on it.
  const taken = new Set();
  const estateCard = 'c0';
  const estateId = capabilityIdOf(taken, plan.estate.name);
  /** @type {Map<string, {card: string, cap: any, capabilityId: string}>} */
  const caps = new Map(plan.capabilities.map((/** @type {any} */ c, /** @type {number} */ i) => [c.id, { card: `c${i + 1}`, cap: c, capabilityId: capabilityIdOf(taken, c.name) }]));
  /** @param {string} capabilityId @param {string[]} [variants] */
  const ports = (capabilityId, variants) => [
    { id: 'input', contractId: `${capabilityId}-request.v1` },
    { id: 'outcome', contractId: `${capabilityId}-outcome.v1`, ...(variants ? { variants } : {}) },
  ];
  const cards = [
    { id: estateCard, kind: 'capability', capabilityId: estateId, revision, digest: sample(F.sample, plan.estate), declaration: 'current', takes: 'request', ports: ports(estateId) },
    ...[...caps.values()].map(({ card, cap, capabilityId }) => ({
      id: card, kind: 'capability', capabilityId, revision, digest: sample(F.sample, cap), declaration: 'current', within: estateCard, takes: 'previous', ports: ports(capabilityId, cap.answers),
    })),
  ];

  // Each card's circuit: its operations in order, each the machine System One chose, joined in that order.
  /** @type {any[]} */
  const links = [];
  const circuitOf = (/** @type {string} */ card, /** @type {string} */ owner, /** @type {string} */ scenario, /** @type {any[]} */ ops) => {
    ops.forEach((o, i) => { if (i) links.push({ id: `${card}.e${i}`, kind: 'sequence', from: `${card}:${ops[i - 1].id}`, to: `${card}:${o.id}`, shown: 'circuit' }); });
    return {
      card, owned: false,
      scenarios: [{ id: scenario, label: F.scenarioLabel, at: [0, 0], cells: ops.map((o, i) => ({ id: o.id, kind: choice(Q.machine(owner, o.id)), label: o.label, role: 'step', at: [(i - (ops.length - 1) / 2) * 2, 0] })) }],
    };
  };
  const circuits = [
    circuitOf(estateCard, ESTATE_PLACE, estateId, plan.estate.operations),
    ...[...caps.values()].map(({ card, cap, capabilityId }) => circuitOf(card, cap.id, capabilityId, cap.operations)),
  ];

  // The bindings the description states, each with what the estate finds of it, and the consumer's call to its provider.
  /** @type {any[]} */
  const bindings = [];
  /** @type {Map<string, {binding: string, call: string, provider: string, consumer: string}>} */
  const bound = new Map();
  for (const b of plan.bindings) {
    const provider = caps.get(b.provider);
    const consumer = caps.get(b.consumer);
    if (!provider || !consumer || provider === consumer || !yes(Q.stated(b.id))) continue;
    const n = bindings.length + 1;
    bindings.push({ id: `b${n}`, from: { card: provider.card, port: 'outcome' }, to: { card: consumer.card, port: 'input' }, state: choice(Q.wire(b.id)) });
    links.push({ id: `call-${n}`, kind: choice(Q.call(b.id)), from: consumer.card, to: provider.card, label: b.label, shown: 'run' });
    bound.set(`${b.consumer}>${b.provider}`, { binding: `b${n}`, call: `call-${n}`, provider: b.provider, consumer: b.consumer });
  }

  // How each capability ends: its light, the operation it stops at, and the outcome it returns.
  /** @type {Map<string, {end: string, stop: number, returns: string, published: boolean}>} */
  const ending = new Map([...caps.values()].map(({ cap }) => {
    const stopAt = choice(Q.stops(cap.id));
    const stop = stopAt === LAST ? cap.operations.length - 1 : cap.operations.findIndex((/** @type {any} */ o) => o.id === stopAt);
    return [cap.id, { end: choice(Q.ends(cap.id)), stop: stop < 0 ? cap.operations.length - 1 : stop, returns: choice(Q.returns(cap.id)), published: yes(Q.publish(cap.id)) }];
  }));
  const stopsHere = (/** @type {string} */ capId) => ['held', 'failure', 'refused', 'uncertain'].includes(/** @type {any} */ (ending.get(capId)).end);

  // Each story as the paths its dot takes: from the estate to a capability, between capabilities along their binding, through a
  // capability's operations in order, and into the estate when it publishes. A story stops where its work stops.
  const ensure = (/** @type {any} */ link) => { if (!links.some((l) => l.id === link.id)) links.push(link); return link.id; };
  /** @param {string} at */
  const placeOf = (at) => {
    if (at === ESTATE_PLACE) return { estate: true, card: estateCard, cap: null, op: null };
    const [capId, op] = at.split(':');
    const c = caps.get(capId);
    return c ? { estate: false, card: c.card, cap: capId, op: op && c.cap.operations.some((/** @type {any} */ o) => o.id === op) ? op : null } : null;
  };
  /** @type {Map<string, string[]>} */
  const storyItems = new Map();
  /** @type {Map<string, Set<string>>} */
  const storyParts = new Map();
  /** The operations a place's card runs, and where in them an operation is (its first when the place is the card). */
  const opsOf = (/** @type {any} */ place) => (place.cap ? /** @type {any} */ (caps.get(place.cap)).cap.operations : plan.estate.operations);
  const indexOf = (/** @type {any} */ place) => Math.max(0, opsOf(place).findIndex((/** @type {any} */ o) => o.id === place.op));
  for (const story of plan.stories) {
    const items = [];
    const parts = new Set([estateCard]);
    let prev = null;
    /** The capability whose work stopped the story (held, failed, refused, uncertain), once the story has reached where it stops. */
    let halted = null;
    for (const step of story.steps) {
      const here = placeOf(step.at);
      if (!here) continue;
      // Leaving a capability that stops before the story reached its stopping operation: its work ends there all the same.
      if (!halted && prev?.cap && here.card !== prev.card && stopsHere(prev.cap)) halted = prev.cap;
      if (halted) {
        // Once a provider is held, a consumer that depends on it and is blocked asks it once more and cannot go on: the dot runs along its
        // call, the consumer showing it is blocked and the provider that it is held. Nothing after it runs.
        const asks = here.cap ? bound.get(`${here.cap}>${halted}`) : undefined;
        if (asks && ending.get(/** @type {string} */ (here.cap))?.end === 'blocked') {
          items.push(asks.call);
          parts.add(here.card);
        }
        break;
      }
      if (here.cap && ending.get(here.cap)?.end === 'idle') break;
      if (prev && prev.card === here.card) {
        // Within one capability: its operations in order, never past where its work stops.
        const end = here.cap && stopsHere(here.cap) ? /** @type {any} */ (ending.get(here.cap)).stop : Infinity;
        const from = prev.op ? indexOf(prev) : 0;
        const to = Math.min(indexOf(here), end);
        for (let i = from + 1; i <= to; i++) items.push(`${here.card}.e${i}`);
      } else if (prev && prev.estate && here.cap) {
        items.push(ensure({ id: `start-${here.card}`, kind: 'scenario-child', from: estateCard, to: here.card, label: W.starts, shown: 'run' }));
      } else if (prev && prev.cap && here.estate) {
        if (!ending.get(prev.cap)?.published) break;
        items.push(ensure({ id: `publish-${prev.card}`, kind: 'publishes', from: prev.card, to: estateCard, label: fill(W.publishes, { estate: plan.estate.name }).slice(0, 40), shown: 'run' }));
      } else if (prev && prev.cap && here.cap) {
        // Between capabilities: a consumer asks its provider along its call; a provider's outcome reaches its consumer along their binding.
        const asks = bound.get(`${prev.cap}>${here.cap}`);
        const answers = bound.get(`${here.cap}>${prev.cap}`);
        if (asks) items.push(asks.call);
        else if (answers) items.push(answers.binding);
        else items.push(ensure({ id: `call-${prev.card}-${here.card}`, kind: 'request-named', from: prev.card, to: here.card, label: fill(W.calls, { label: step.says }).slice(0, 40), shown: 'run' }));
      }
      parts.add(here.card);
      prev = here;
      if (here.cap && stopsHere(here.cap) && here.op && indexOf(here) >= /** @type {any} */ (ending.get(here.cap)).stop) halted = here.cap;
    }
    storyItems.set(story.id, items);
    storyParts.set(story.id, parts);
  }

  // The flows: each story alone, and the stories that run at the same time together, step by step, one dot on each.
  const together = plan.stories.filter((/** @type {any} */ s, /** @type {number} */ i) => plan.stories.some((/** @type {any} */ t, /** @type {number} */ j) => j !== i && yes(i < j ? Q.together(s.id, t.id) : Q.together(t.id, s.id))));
  const flows = plan.stories.filter((/** @type {any} */ s) => storyItems.get(s.id)?.length).map((/** @type {any} */ s) => ({ id: s.id, label: s.label, steps: /** @type {string[]} */ (storyItems.get(s.id)).map((item) => [item]) }));
  if (together.length > 1) {
    const longest = Math.max(...together.map((/** @type {any} */ s) => storyItems.get(s.id)?.length ?? 0));
    const steps = Array.from({ length: longest }, (_, i) => [...new Set(together.map((/** @type {any} */ s) => storyItems.get(s.id)?.[i]).filter(Boolean))]);
    flows.push({ id: 'together', label: W.together, steps: /** @type {string[][]} */ (steps) });
  }

  // What each part shows once its flow has passed it, and what each capability returned and said.
  const lightsFor = (/** @type {Set<string>} */ parts) => {
    /** @type {Record<string, string>} */
    const lights = {};
    for (const { card, cap } of caps.values()) {
      const e = /** @type {any} */ (ending.get(cap.id));
      const reached = parts.has(card);
      lights[card] = reached ? e.end : 'idle';
      cap.operations.forEach((/** @type {any} */ o, /** @type {number} */ i) => {
        lights[`${card}:${o.id}`] = !reached ? 'idle' : i < e.stop ? 'success' : i === e.stop ? e.end : 'idle';
      });
    }
    const published = [...caps.values()].some(({ card, cap }) => parts.has(card) && ending.get(cap.id)?.published);
    lights[estateCard] = published ? 'success' : 'idle';
    for (const o of plan.estate.operations) lights[`${estateCard}:${o.id}`] = published ? 'success' : 'idle';
    return lights;
  };
  const evidence = [...caps.values()].map(({ card, cap }) => {
    const said = plan.stories.flatMap((/** @type {any} */ s) => s.steps).filter((/** @type {any} */ st) => st.at === cap.id || st.at.startsWith(`${cap.id}:`));
    return { part: card, facts: [{ label: W.returned, value: /** @type {any} */ (ending.get(cap.id)).returns }, ...said.slice(0, 7).map((/** @type {any} */ st, /** @type {number} */ i) => ({ label: fill(W.step, { n: i + 1 }), value: st.says }))] };
  });
  const storyOf = new Map(plan.stories.map((/** @type {any} */ s) => [s.id, s]));
  const outcomes = flows.map((f) => {
    const parts = f.id === 'together' ? new Set(together.flatMap((/** @type {any} */ s) => [...(storyParts.get(s.id) ?? [])])) : (storyParts.get(f.id) ?? new Set());
    const story = storyOf.get(f.id);
    const says = (story ? story.steps.map((/** @type {any} */ st) => st.says).join(' ') : plan.about).slice(0, 240);
    return { id: `${f.id}-end`, label: f.label.slice(0, 60), says: says.length >= 10 ? says : plan.about, flow: f.id, lights: lightsFor(parts), evidence: evidence.filter((e) => parts.has(e.part)) };
  });

  // Where each card stands: the estate plate at the side, each story's capabilities in a row of their own, in the order the story meets them.
  const placed = new Map();
  plan.stories.forEach((/** @type {any} */ s, /** @type {number} */ row) => {
    for (const step of s.steps) {
      const capId = step.at.split(':')[0];
      const c = caps.get(capId);
      if (c && !placed.has(c.card)) placed.set(c.card, [row, [...placed.values()].filter(([r]) => r === row).length]);
    }
  });
  for (const { card } of caps.values()) if (!placed.has(card)) placed.set(card, [plan.stories.length, [...placed.values()].filter(([r]) => r === plan.stories.length).length]);
  const { estate, first, gap } = questions.page.layout;
  const minimum = 2 * objectFootprint(estateKinds.capability.object) + questions.page.noise.clearance;
  const positions = [
    { card: estateCard, at: [Math.min(estate[0], first[0] - minimum), estate[1]] },
    ...[...placed.entries()].map(([card, [row, col]]) => ({
      card, at: [first[0] + col * Math.max(gap[0], minimum), first[1] + row * Math.max(gap[1], minimum)],
    })),
  ];
  clearEstatePaths(positions, cards, links, bindings, { ...questions.page.noise, label: worldPolicy.label, pickedLabels: worldPolicy.pickedLabels, findings: worldPolicy.findings });

  const assembly = {
    v: 1, id, title: plan.title, standing: 'sample',
    source: { text: fill(W.source, { compose: runs.compose, type: runs.type }) },
    check: 'published',
    candidate: { revision: 1, digest: sample(F.sample, plan) },
    cards, bindings, links, circuits, flows, outcomes,
    layout: { revision: 1, camera: questions.page.camera, positions, open: [], explode: 0 },
  };
  const storyNote = (/** @type {any} */ s) => {
    const text = fill(W.storyNote, { says: s.steps.map((/** @type {any} */ st) => st.says).join(' ') });
    return text.length > 320 ? `${text.slice(0, 319)}\u2026` : text;
  };
  /** A flow plays with its run's links drawn and every card it walks through opened in place, so the dot can reach each operation. */
  const playing = (/** @type {any} */ f) => {
    const open = [...new Set(f.steps.flat().map((/** @type {string} */ item) => /^(c\d+)\.e\d+$/.exec(item)?.[1]).filter(Boolean))];
    return { run: true, ...(open.length ? { open } : {}), flow: f.id, outcome: `${f.id}-end`, question: 'happened' };
  };
  const stopCard = (/** @type {any} */ s) => {
    const met = s.steps.map((/** @type {any} */ st) => caps.get(st.at.split(':')[0])).filter(Boolean);
    const held = met.find((/** @type {any} */ c) => stopsHere(c.cap.id));
    return (held ?? met.at(-1))?.card;
  };
  const screen = {
    v: 1, page: id, title: plan.title, about: plan.about,
    scene: { assembly: id },
    flat: { href: '#outline', note: W.flatNote },
    tools: questions.page.tools,
    words: { journey: W.journey, sampleExercise: W.sampleExercise },
    states: [
      { id: 'estate', mode: 'compose', title: W.estateTitle, note: plan.about, set: { camera: questions.page.camera } },
      ...flows.filter((f) => f.id !== 'together').map((f) => {
        const s = storyOf.get(f.id);
        const select = stopCard(s);
        return { id: f.id, mode: 'simulate', title: f.label.slice(0, 60), note: storyNote(s), set: { ...playing(f), ...(select ? { select } : {}) } };
      }),
      ...flows.filter((f) => f.id === 'together').map((f) => ({ id: 'together', mode: 'simulate', title: W.together, note: W.togetherNote, set: playing(f) })),
    ],
  };
  return { assembly, screen };
}

/**
 * Every name the scene uses resolves: each flow item is a link or a binding, each link's ends and each light's part are drawn, each cell's
 * machine is a kind the estate declares, and each state's flow, outcome and selection exist.
 * @param {any} assembly @param {any} screen @param {any} vocab
 * @returns {string[]} the names that do not resolve
 */
export function unresolved(assembly, screen, { families, questions }) {
  const F = questions.findings;
  const kinds = new Set(Object.values(families).flatMap((f) => Object.keys(f.kinds)));
  const cards = new Set(assembly.cards.map((/** @type {any} */ c) => c.id));
  const cells = new Set(assembly.circuits.flatMap((/** @type {any} */ c) => c.scenarios.flatMap((/** @type {any} */ s) => s.cells.map((/** @type {any} */ x) => `${c.card}:${x.id}`))));
  const parts = new Set([...cards, ...cells]);
  const paths = new Set([...assembly.links.map((/** @type {any} */ l) => l.id), ...assembly.bindings.map((/** @type {any} */ b) => b.id)]);
  const flows = new Set(assembly.flows.map((/** @type {any} */ f) => f.id));
  const outcomes = new Set(assembly.outcomes.map((/** @type {any} */ o) => o.id));
  /** @type {string[]} */
  const out = [];
  for (const l of assembly.links) for (const end of [l.from, l.to]) if (!parts.has(end)) out.push(fill(F.linkEnd, { link: l.id, end }));
  for (const f of assembly.flows) for (const item of f.steps.flat()) if (!paths.has(item)) out.push(fill(F.flowItem, { flow: f.id, item }));
  for (const o of assembly.outcomes) for (const ref of Object.keys(o.lights)) if (!parts.has(ref)) out.push(fill(F.outcomeLight, { outcome: o.id, part: ref }));
  for (const c of assembly.circuits) for (const s of c.scenarios) for (const x of s.cells) if (!kinds.has(x.kind)) out.push(fill(F.cellKind, { part: `${c.card}:${x.id}`, kind: x.kind }));
  for (const st of screen.states) {
    if (st.set.flow && !flows.has(st.set.flow)) out.push(fill(F.statePlays, { state: st.id, flow: st.set.flow }));
    if (st.set.outcome && !outcomes.has(st.set.outcome)) out.push(fill(F.stateShows, { state: st.id, outcome: st.set.outcome }));
    if (st.set.select && !parts.has(st.set.select)) out.push(fill(F.stateSelects, { state: st.id, part: st.set.select }));
  }
  return out;
}

/** @param {{card:string,at:number[]}[]} positions @param {any[]} cards @param {any[]} links @param {any[]} bindings @param {any} limits */
function estateFloor(positions, cards, links, bindings, limits) {
  const radius = objectFootprint(estateKinds.capability.object);
  const boards = new Map(cards.map((card) => [card.id, card.capabilityId]));
  const nodes = positions.map(({ card, at }) => ({
    id: card, group: card, label: boards.get(card), box: [at[0] - radius, at[1] - radius, radius * 2, radius * 2],
  }));
  const edges = [...links.flatMap((link) => {
    const from = link.from.split(':')[0], to = link.to.split(':')[0];
    return from === to ? [] : [{ id: link.id, from, to }];
  }), ...bindings.map((link) => ({ id: link.id, from: link.from.card, to: link.to.card }))];
  const objects = positions.map(({ card, at }) => ({ id: String(boards.get(card)), at, radius }));
  const findings = sceneNoise({ view: { nodes, groups: nodes, edges }, positions: [{ id: estateQuestions.findings.floor, objects }], unit: 1, limits });
  const centres = new Map(positions.map(({ card, at }) => [card, at]));
  const length = edges.reduce((distance, { from, to }) => {
    const a = centres.get(from), b = centres.get(to);
    return distance + Math.hypot(a[0] - b[0], a[1] - b[1]);
  }, 0);
  return { findings, length };
}

/** Move boards by swapping existing cells. Clear paths take precedence over short paths.
 * @param {{card:string,at:number[]}[]} positions @param {any[]} cards @param {any[]} links @param {any[]} bindings @param {any} limits
 */
function clearEstatePaths(positions, cards, links, bindings, limits) {
  const measure = () => estateFloor(positions, cards, links, bindings, limits);
  let best = measure();
  if (!best.findings.length) return;
  for (const [i, current] of positions.slice(1).entries()) {
    for (const adjacent of positions.slice(i + 2)) {
      const old = current.at;
      current.at = adjacent.at;
      adjacent.at = old;
      const next = measure();
      if (next.findings.length < best.findings.length || (next.findings.length === best.findings.length && next.length < best.length)) {
        if (!next.findings.length) return;
        best = next;
      } else {
        adjacent.at = current.at;
        current.at = old;
      }
    }
  }
}

/** @param {any} record */
export function landEstate(record) {
  const vocab = estateVocabulary();
  const { plan } = record;
  const known = new Map([['estate', plan.estate.operations], ...plan.capabilities.map((/** @type {any} */ c) => [c.id, c.operations])]);
  const findings = plan.stories.flatMap((/** @type {any} */ story) => story.steps.flatMap((/** @type {any} */ step) => {
    const [capability, operation] = step.at.split(':');
    return known.has(capability) && (!operation || known.get(capability).some((/** @type {any} */ op) => op.id === operation))
      ? []
      : [fill(estateQuestions.findings.undeclaredPart, { story: story.id, at: step.at })];
  }));
  if (findings.length) return { findings };
  const artifact = assembleEstate(record, vocab);
  const { assembly, screen } = artifact;
  findings.push(...contractFindings(validateAssembly, assembly, loopWords.subjects.estateScene, loopWords));
  findings.push(...contractFindings(validateScreen, screen, loopWords.subjects.estateScreen, loopWords));
  if (!findings.length) findings.push(...unresolved(assembly, screen, vocab));
  if (!findings.length) {
    const limits = { ...estateQuestions.page.noise, label: worldPolicy.label, pickedLabels: worldPolicy.pickedLabels, findings: worldPolicy.findings };
    findings.push(...estateFloor(assembly.layout.positions, assembly.cards, assembly.links, assembly.bindings, limits).findings);
    const labels = [
      ...assembly.cards.map((card) => card.capabilityId),
      ...assembly.circuits.flatMap((board) => board.scenarios.flatMap((scenario) => scenario.cells.map((cell) => ({
        name: cell.label, subtitle: estateKinds[cell.kind].label,
      })))),
    ];
    findings.push(...sceneNoise({ view: null, labels, unit: 1, limits, metrics: diagramKit.metrics }));
    const stories = assembly.flows.map((/** @type {any} */ flow) => flow.id);
    for (const story of stories.length ? stories : [undefined]) {
      const playback = estatePlayback(artifact, { story });
      findings.push(...contractFindings(validatePlayback, playback.spatial, loopWords.subjects.estatePlayback, loopWords));
      for (const [i, group] of playback.spatial.program.entries()) {
        const arrivals = new Set(group.map(({ to }) => `${to.card}:${to.operation ?? ''}`));
        if (arrivals.size + limits.pickedLabels > limits.labelBudget) findings.push(fill(estateQuestions.findings.staging, { story, step: i + 1 }));
      }
    }
  }
  return findings.length ? { findings } : { artifact, findings };
}
