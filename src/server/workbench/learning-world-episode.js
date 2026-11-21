// @ts-check
import { validate } from '../../generated/validators/workbench-learning-world-artifact.js';
import { allBeats, pathsOf, standings, normalize, fill, Q, NEW, NONE, exercises, groundings, taughtConditions, planProblems } from '../../lib/learning-scene-world-plan.js';
import { teachingStage } from '../../lib/learning-modules.js';
import { objectFootprint, sceneNoise } from '../../lib/learning-scene-noise.js';
import { learningWorldPlayer } from '../../lib/learning-world-player.js';
import { SFXSimulate as sim, SFXStory as story } from '../../lib/learning-world-scripts.js';
import { diagramKit } from '../../policy/learning-diagram.js';
import { pageCatalogForTypes, spatialViewOf, spatialPolicy } from '../../policy/learning-spatial.js';
import { worldPolicy } from '../../policy/learning-world.js';
import { worldVocabulary, resolveWorldText, cast, stage, studio, figures, machines, words, editions, broadcast, kitVariant } from '../../policy/learning-world-kit.js';
import { worldQuestions } from '../../policy/learning-scene-conveyor.js';

const kebab = (/** @type {string} */ s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'person';
/** @param {{columns:number[],rows:number[]}} spacing */
function floorKit(spacing) {
  const { theme, metrics } = diagramKit;
  return { metrics, theme: { ...theme, auto: { ...theme.auto, floorColumns: spacing.columns, floorRows: spacing.rows } } };
}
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

const minutes = (/** @type {string} */ clock) => sim.minutes(clock, worldPolicy.clockDays);
/** The landing's finding templates (policy). @param {keyof typeof worldPolicy.findings} key @param {Record<string, unknown>} [values] */
const said = (key, values = {}) => fill(worldPolicy.findings[key], values);

/**
 * The episode, its diagram and scene, its tabletop, and what the world gains (places, roles, characters, voices), from a record: the plan
 * and both typing runs' answers. Figures the world does not have yet are named, not invented.
 * @param {any} record { id, description, compose: {run}, plan, answers: {[questionId]: {choice}} }
 * @param {any} vocab
 */
function assembleWorld(record, vocab) {
  const plan = normalize(structuredClone(record.plan)), { id } = record;
  const run = typeof record.runs.compose === 'string' ? record.runs.compose : record.runs.compose.run;
  const A = vocab.questions.assemble, T = vocab.questions.type;
  const pick = (/** @type {string} */ q) => record.answers[q]?.choice;
  const desc = record.description;
  /** A text: the owner's words when the description says them verbatim, else composed by ask-model in its run. @param {string} s */
  const text = (s) => desc.includes(s) ? { from: 'description', quote: s } : { composed: s, run };
  const C = vocab.lessonFile;
  const ptr = (/** @type {string} */ pointer) => ({ from: C, pointer });
  const ex = exercises(vocab)[pick(Q.exercise)];
  if (!ex) throw new Error(said('noExercise', { exercise: pick(Q.exercise) }));
  const lessonId = vocab.taught.value.id;
  const g = groundings(vocab, pick(Q.exercise));
  const lab = vocab.teaching.laboratory;
  const supportedConditions = taughtConditions(vocab);
  const conditionIndex = new Map(supportedConditions.map((/** @type {any} */ condition) => [condition.id, lab.value.conditions.indexOf(condition)]));
  /** @type {Record<string, any>} */
  const variants = {}, variantTypes = {};
  const typeFor = (/** @type {string} */ object) => variantTypes[object] ?? vocab.figures[object] ?? vocab.world[object] ?? vocab.studio[object];
  const selectedType = (/** @type {string} */ id, /** @type {string} */ base) => {
    const selection = record.variants?.[id];
    if (!selection) return base;
    if (selection.base !== base) throw new Error(said('assetMismatch', { id, base }));
    const assembled = kitVariant(base, selection);
    if (assembled.ref) {
      variants[assembled.id] = assembled.ref;
      variantTypes[assembled.id] = assembled.type;
    }
    return assembled.id;
  };
  const conditionAt = (/** @type {string} */ condition, /** @type {string} */ field) => ptr(`${lab.pointer}/conditions/${conditionIndex.get(condition)}/${field}`);
  const stageText = (/** @type {string} */ kind) => {
    const { value, pointer } = teachingStage(vocab.taught, kind);
    const i = value.parts.findIndex((/** @type {any} */ part) => typeof part.text === 'string');
    if (i < 0) throw new Error(said('noStageText', { kind }));
    return ptr(`${pointer}/parts/${i}/text`);
  };

  // The world's people: who is already in it, and who is new (with a figure of their own, authored when the world lacks it).
  const existing = new Map(vocab.cast.characters.map((/** @type {any} */ c) => [c.id, c]));
  const takenIds = new Set([...existing.keys(), ...plan.parts.map((/** @type {any} */ p) => p.id), ...plan.machines.map((/** @type {any} */ m) => m.id)]);
  /** @type {Map<string, string>} plan person id -> character id */
  const charOf = new Map();
  const roles = [], places = [], characters = [], voices = {};
  const usedCharacters = new Set();
  for (const p of plan.people) {
    const who = pick(Q.who(p.id));
    if (who !== NEW) {
      const character = existing.get(who);
      if (!character || usedCharacters.has(who)) throw new Error(said('castDistinct', { name: p.name }));
      const name = vocab.bw.textOf(character.name).text;
      if (kebab(p.role) !== character.role || p.name.toLowerCase() !== name.toLowerCase() || [...plan.parts, ...plan.machines].some((x) => x.id === who)) {
        throw new Error(said('castMismatch', { name: p.name }));
      }
      usedCharacters.add(who);
      charOf.set(p.id, who);
      continue;
    }
    let cid = kebab(p.id);
    for (let n = 2; takenIds.has(cid); n++) cid = `${kebab(p.id)}-${n}`;
    takenIds.add(cid); charOf.set(p.id, cid);
  }
  const placeIds = new Set(vocab.cast.places.map((/** @type {any} */ x) => x.id));
  for (const pl of plan.places) if (!placeIds.has(pl.id)) places.push({ id: pl.id, name: text(pl.name), about: text(pl.about) });
  const roleIds = new Set(vocab.cast.roles.map((/** @type {any} */ r) => r.id));
  for (const p of plan.people) {
    const cid = /** @type {string} */ (charOf.get(p.id));
    if (existing.has(cid)) continue;
    const role = kebab(p.role);
    if (!roleIds.has(role)) { roles.push({ id: role, label: text(p.role) }); roleIds.add(role); }
    const base = pick(Q.figure(p.id));
    if (!Object.hasOwn(vocab.figures, base)) throw new Error(said('figureChoice', { name: p.name }));
    const object = selectedType(p.id, base);
    characters.push({ id: cid, name: text(p.name), role, object, place: p.place, about: text(p.about), episodes: [id] });
  }
  for (const p of plan.people) {
    const cid = /** @type {string} */ (charOf.get(p.id));
    if (vocab.film.voices[cid]) continue;
    const v = pick(Q.voice(p.id));
    if (!Object.hasOwn(T.voices, v)) throw new Error(said('voiceChoice', { name: p.name }));
    /** @type {any} */ (voices)[cid] = { natural: v, basic: T.voices[v].basic, pitch: 'default', pace: 1 };
  }
  const speaker = (/** @type {string} */ s) => (s === 'narrator' ? 'narrator' : /** @type {string} */ (charOf.get(s)));
  const machineIds = new Set(plan.machines.map((/** @type {any} */ m) => m.id));
  const partIds = new Set(plan.parts.map((/** @type {any} */ p) => p.id));
  const who = (/** @type {string} */ s) => (machineIds.has(s) || partIds.has(s) ? s : /** @type {string} */ (charOf.get(s)));

  // The diagram: each place with parts a group on a row of its own; the cells found by search; the story's flow and each other choice's.
  const kindOf = (/** @type {string} */ part) => selectedType(part, pick(Q.part(part)));
  const familyOf = (/** @type {string} */ k) => typeFor(k)?.family;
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
    id,
    kind: 'floor',
    derivedFrom: { units: [lessonId] },
    title: plan.title,
    groups: groups.map((gr) => {
      const pl = plan.places.find((/** @type {any} */ x) => x.id === gr.id);
      return { id: gr.id, label: pl.name, icon: icons[familyOf(kindOf(gr.parts[0]))] ?? icons.default, nodes: gr.parts, means: 'category' };
    }),
    nodes: plan.parts.map((/** @type {any} */ p) => ({ id: p.id, label: p.label, icon: icons[familyOf(kindOf(p.id))] ?? icons.default, at: laid.cells[p.id] })),
    edges: plan.links.map((/** @type {any} */ l) => ({ id: l.id, from: l.from, to: l.to, means: pick(Q.means(l.id)) })),
    flows,
  };
  const scene = { diagram: id, objects: Object.fromEntries(plan.parts.map((/** @type {any} */ p) => {
    const object = kindOf(p.id);
    if (!familyOf(object)) throw new Error(said('objectChoice', { label: p.label }));
    return [p.id, object];
  })) };

  // Where the parts stand on the floor (world units, as the stage places them), and a mark for every place someone stands beside a part.
  const machineKind = (/** @type {string} */ m) => {
    const kind = pick(Q.machine(m));
    if (!Object.hasOwn(vocab.world, kind)) throw new Error(said('machineChoice', { machine: m }));
    return selectedType(m, kind);
  };
  const { home, pairs } = standings(plan);
  const { objects: mapping } = scene;
  const roster = new Map(existing);
  for (const character of characters) roster.set(character.id, character);
  const physicalIds = [...plan.parts, ...plan.machines, ...plan.people].map((item) => item.id);
  const physicalTypes = new Map(physicalIds.map((who) => {
    const c = charOf.get(who);
    return [who, typeFor(c ? roster.get(c).object : machineIds.has(who) ? machineKind(who) : mapping[who])];
  }));
  const radius = new Map([...physicalTypes].map(([id, type]) =>
    [id, objectFootprint(type) * (charOf.has(id) ? stage.cast.scale : 1)]));
  const movementFindings = [];
  for (const { beat } of allBeats(plan)) {
    for (const action of beat.acts) {
      if (!Object.hasOwn(physicalTypes.get(action.who).rig.actions, A.verbs[action.does])) {
        movementFindings.push(said('movementMissing', { beat: beat.id, who: action.who, motion: A.verbs[action.does] }));
      }
    }
  }
  if (movementFindings.length) return { findings: [...new Set(movementFindings)] };
  const clearance = worldPolicy.clearance;
  const maxRadius = Math.max(...radius.values());
  const angles = worldPolicy.markAngles.map((/** @type {number} */ deg) => deg * Math.PI / 180);
  const occupied = new Map();
  /** @type {Map<string, {id: string, node: string, offset: [number, number], facing: number}>} */
  const marks = new Map();
  for (const pair of pairs) {
    const [w, part] = pair.split('@');
    const id = `mark-${marks.size + 1}`;
    if (w === part) { marks.set(pair, { id, node: part, offset: [0, 0], facing: 0 }); continue; }
    const parked = occupied.get(part) ?? [];
    occupied.set(part, parked);
    const mine = radius.get(w);
    const reach = radius.get(part) + mine + 2 * clearance;
    const step = maxRadius + clearance;
    let result;
    for (let distance = reach; !result; distance += step) {
      for (const angle of angles) {
        const offset = /** @type {[number, number]} */ ([Math.sin(angle) * distance, Math.cos(angle) * distance]);
        if (parked.every((/** @type {any} */ mark) => Math.hypot(offset[0] - mark.offset[0], offset[1] - mark.offset[1]) >= mark.radius + mine + 2 * clearance)) {
          result = { id, node: part, offset, facing: Math.round(Math.atan2(-offset[0], -offset[1]) * 180 / Math.PI) };
          break;
        }
      }
    }
    marks.set(pair, result);
    parked.push({ ...result, radius: mine });
  }
  const occupiedReach = new Map(plan.parts.map((/** @type {any} */ p) => [p.id, radius.get(p.id)]));
  for (const [pair, mark] of marks) {
    occupiedReach.set(mark.node, Math.max(occupiedReach.get(mark.node), Math.hypot(...mark.offset) + radius.get(pair.split('@')[0])));
  }
  const unit = spatialPolicy.world.unit;
  const spacingFor = () => {
    const axis = (/** @type {number} */ index) => {
      const sizes = Array.from({ length: Math.max(...diagram.nodes.map((n) => n.at[index])) + 1 }, () => 0);
      for (const node of diagram.nodes) sizes[node.at[index]] = Math.max(sizes[node.at[index]], occupiedReach.get(node.id));
      return sizes.slice(0, -1).map((size, i) => Math.ceil((size + sizes[i + 1] + clearance) * unit));
    };
    return { rows: axis(0), columns: axis(1) };
  };
  const projection = () => spatialViewOf(diagram, mapping, 'bw', floorKit(spacingFor()));
  // Prefer neighboring boundaries. Stable adjacent swaps can improve the floor without reassigning work to other places.
  let P = projection();
  const cost = (/** @type {any} */ view) => {
    const centres = new Map(view.nodes.map((/** @type {any} */ n) => [n.id, [n.box[0] + n.box[2] / 2, n.box[1] + n.box[3] / 2]]));
    const lengths = view.edges.reduce((/** @type {number} */ sum, /** @type {any} */ edge) => {
      const a = /** @type {number[]} */ (centres.get(edge.from));
      const b = /** @type {number[]} */ (centres.get(edge.to));
      return sum + Math.hypot(a[0] - b[0], a[1] - b[1]) / unit;
    }, 0);
    const problems = sceneNoise({ view, unit, limits: worldPolicy }).length;
    return problems * worldPolicy.maximumLinkDistance + lengths;
  };
  let score = cost(P);
  const better = () => {
    const candidate = projection(), next = cost(candidate);
    if (next >= score) return false;
    P = candidate; score = next;
    return true;
  };
  const trySwap = (/** @type {any[]} */ left, /** @type {any[]} */ right, /** @type {number} */ axis) => {
    const a = left[0].at[axis], b = right[0].at[axis];
    for (const node of left) node.at[axis] = b;
    for (const node of right) node.at[axis] = a;
    if (!better()) {
      for (const node of left) node.at[axis] = a;
      for (const node of right) node.at[axis] = b;
    }
  };
  for (let row = 0; row < laid.rows.length - 1; row++) {
    trySwap(diagram.nodes.filter((n) => n.at[0] === row), diagram.nodes.filter((n) => n.at[0] === row + 1), 0);
  }
  const width = Math.max(...diagram.nodes.map((n) => n.at[1])) + 1;
  for (const group of groups) {
    const row = diagram.nodes.filter((n) => group.parts.includes(n.id)).sort((a, b) => a.at[1] - b.at[1]);
    for (const start of [0, width - row.length]) {
      const delta = start - Math.min(...row.map((n) => n.at[1]));
      if (delta) {
        for (const n of row) n.at[1] += delta;
        if (!better()) for (const n of row) n.at[1] -= delta;
      }
    }
    for (let i = 0; i < row.length - 1; i++) {
      for (let j = i + 1; j < row.length; j++) trySwap([row[i]], [row[j]], 1);
    }
  }
  // A row's position may improve after the busiest stations have been placed.
  for (let row = 0; row < laid.rows.length - 1; row++) {
    trySwap(diagram.nodes.filter((n) => n.at[0] === row), diagram.nodes.filter((n) => n.at[0] === row + 1), 0);
  }
  const spacing = spacingFor();
  const centre = new Map(P.nodes.map((n) => [n.id, [(n.box[0] + n.box[2] / 2) / spatialPolicy.world.unit, (n.box[1] + n.box[3] / 2) / spatialPolicy.world.unit]]));
  const markOf = (/** @type {string} */ w, /** @type {string} */ part) => /** @type {any} */ (marks.get(`${w}@${part}`)).id;
  const posOf = (/** @type {string} */ w, /** @type {string} */ part) => { const m = /** @type {any} */ (marks.get(`${w}@${part}`)), c = /** @type {number[]} */ (centre.get(part)); return [c[0] + m.offset[0], c[1] + m.offset[1]]; };

  // The story's condition, each choice's, and the story's own path's beats.
  const optionCondition = (/** @type {string} */ o) => { const c = pick(Q.condition(o)); return c && c !== NONE && conditionIndex.has(c) ? c : null; };
  const storyPath = paths.find((p) => p.option === chosen)?.beats ?? plan.beats;
  const inforce = (/** @type {any} */ b) => { const c = pick(Q.inforce(b.id)); return c && c !== NONE && conditionIndex.has(c) ? c : null; };
  const counts = new Map();
  for (const b of storyPath) { const c = inforce(b); if (c) counts.set(c, (counts.get(c) ?? 0) + 1); }
  const storyCondition = optionCondition(chosen) ?? [...counts].sort((x, y) => y[1] - x[1])[0]?.[0] ?? NONE;
  const inject = [...new Set([storyCondition, ...plan.decision.options.map((/** @type {any} */ o) => optionCondition(o.id))])].filter((c) => c && c !== NONE);
  const shown = [...new Set([...allBeats(plan).map(({ beat }) => inforce(beat)).filter(Boolean), ...inject])];

  // The followed units, as the simulation judges them.
  const delayed = new Set(plan.decision.options.filter((/** @type {any} */ o) => o.delays).map((/** @type {any} */ o) => optionCondition(o.id)).filter(Boolean));
  const requests = plan.followed.map((/** @type {any} */ f) => ({
    id: f.id,
    label: text(f.label),
    admitted: f.refused ? 'refused' : 'accepted',
    received: f.received,
    deadline: f.deadline,
    reconciled: Object.fromEntries([[NONE, f.result], ...inject.map((c) => [c, delayed.has(c) ? f.resultIfDelayed : f.result])]),
    resultsByOption: Object.fromEntries(plan.decision.options.map((/** @type {any} */ option) => [option.id, option.delays ? f.resultIfDelayed : f.result])),
  }));
  const followed = requests.find((/** @type {any} */ r) => r.admitted === 'accepted');
  const judge = (/** @type {string} */ condition, /** @type {string} */ clock, /** @type {string|null} */ choice) =>
    sim.judge(followed, condition, clock, worldPolicy.clockDays, NONE, choice).state;

  // The beats: the main story's, with each option's branch after the beat that asks.
  const asking = plan.beats.findIndex((/** @type {any} */ b) => b.asks);
  const ordered = [...plan.beats.slice(0, asking + 1).map((/** @type {any} */ b) => ({ b, o: null })), ...plan.decision.options.flatMap((/** @type {any} */ o) => o.beats.map((/** @type {any} */ b) => ({ b, o: o.id }))), ...plan.beats.slice(asking + 1).map((/** @type {any} */ b) => ({ b, o: null }))];
  /** Where everyone stands as each beat begins on the selected path. */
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
  const beats = ordered.map(({ b, o }, index) => {
    const pathsBefore = [...before].filter(([choice]) => !o || choice === o).map(([, path]) => path.get(b.id));
    // Lines, one after another, each as long as its clip or its words.
    let t = A.lineLead;
    const lines = b.lines.map((/** @type {any} */ l) => {
      const at = +t.toFixed(2);
      const seconds = l.text.split(/\s+/).length * A.secondsPerWord + A.walkAt;
      t += seconds + A.lineGap;
      return { speaker: speaker(l.speaker), at, text: text(l.text) };
    });
    const linesEnd = t;
    // Schedule each leg of each actor's trip at the stage's gait. Shared beats leave room for the longest path into them.
    const blocking = Object.fromEntries(b.moves.map((/** @type {any} */ m) => [who(m.who), markOf(m.who, m.to)]));
    let travel = 0;
    /** @type {Map<string, number>} */
    const arrives = new Map();
    const prior = new Map();
    /** @type {Record<string,{mark:string, at:number}[]>} */
    const journeys = {};
    for (const m of b.moves) {
      const sources = prior.has(m.who) ? [prior.get(m.who)] : pathsBefore.map((at) => at.get(m.who) ?? home.get(m.who));
      const to = posOf(m.who, m.to);
      const gait = machineIds.has(m.who) || partIds.has(m.who) ? S.move : S.walk;
      const longest = Math.max(...sources.map((part) => {
        const from = posOf(m.who, part);
        return Math.hypot(to[0] - from[0], to[1] - from[1]) / gait.speed;
      }));
      const at = arrives.get(m.who) ?? A.walkAt;
      (journeys[who(m.who)] ??= []).push({ mark: markOf(m.who, m.to), at });
      const arrival = at + longest + gait.turnSeconds;
      prior.set(m.who, m.to);
      arrives.set(m.who, arrival);
      travel = Math.max(travel, arrival);
    }
    let actsEnd = 0;
    const actions = b.acts.map((/** @type {any} */ a, /** @type {number} */ k) => {
      const action = A.verbs[a.does];
      const at = +((arrives.get(a.who) ?? A.lineLead) + A.actionLead + k * A.actionGap).toFixed(2);
      actsEnd = Math.max(actsEnd, at + physicalTypes.get(a.who).rig.actions[action].seconds);
      return { who: who(a.who), action, at };
    });
    const stepsEnd = b.flow.length ? A.stepsAt + b.flow.length * (S.dots.stepSeconds + S.dots.dwell) : 0;
    const seconds = Math.max(A.beatMinimum, Math.ceil((Math.max(linesEnd, travel, actsEnd, stepsEnd) + A.beatTail) * 2) / 2);
    if (seconds > A.beatMaximum) throw new Error(said('beatTooLong', { beat: b.id, seconds }));
    // What the camera frames and from where.
    const frame = b.focus.map((/** @type {string} */ f) => (charOf.has(f) ? charOf.get(f) : f));
    const speakers = new Set(b.lines.map((/** @type {any} */ l) => l.speaker).filter((/** @type {string} */ s) => s !== 'narrator'));
    const view = index === 0 ? 'wide' : speakers.size >= 2 ? 'two' : b.moves.length ? 'tilted' : 'close';
    const fails = b.acts.some((/** @type {any} */ a) => a.does === 'fails');
    const state = judge(o ? (optionCondition(o) ?? storyCondition) : storyCondition, b.clock, o);
    const inForce = inforce(b);
    /** @type {any} */
    const beat = {
      id: b.id,
      title: text(b.title),
      teaches: pick(Q.teaches(b.id)) ?? 'composition',
      seconds,
      clock: b.clock,
      ...(b.flow.length ? { steps: { at: A.stepsAt, edges: b.flow } } : {}),
      ...(b.moves.length ? { blocking, walkAt: A.walkAt, journeys } : {}),
      ...(actions.length ? { actions } : {}),
      shot: { frame, view },
      lines,
      sound: { intensity: fails ? A.intensity.fault : b.flow.length ? A.intensity.busy : A.intensity.calm },
      ...(inForce ? { conditions: [inForce] } : {}),
      ...(['met', 'missed', 'open'].includes(state) && (o || index <= asking) ? { record: state } : {}),
      ...(b.tally ? { tally: b.tally } : {}),
      ...(b.measured ? { measured: b.measured } : {}),
      ...(b.asks ? { decisions: [plan.decision.id] } : {}),
      ...(b.id === lastMain ? { card: 'debrief' } : b.id === beforeLast ? { card: 'sli' } : {}),
    };
    return beat;
  });

  // The decision: the lesson's exercise, each option's verdict and the lesson's words it rests on.
  const holds = pick(Q.holds);
  const decision = {
    id: plan.decision.id,
    asks: text(plan.decision.asks),
    exercise: ptr(`${ex.pointer}/name`),
    prompt: ptr(`${ex.pointer}/prompt`),
    chosen,
    options: plan.decision.options.map((/** @type {any} */ o) => {
      const because = g.because[pick(Q.because(o.id))];
      const shows = g.shows[pick(Q.shows(o.id))];
      if (!because || !shows) throw new Error(said('decisionGrounds', { option: o.id }));
      const c = optionCondition(o.id);
      return { id: o.id, says: text(o.says), holds: o.id === holds, because: ptr(because.pointer), shows: ptr(shows.pointer), plays: o.beats.map((/** @type {any} */ b) => b.id), flow: pathFlows(o.id), ...(c ? { condition: c } : {}) };
    }),
  };

  // The lesson's pointers: what it teaches, its dispositions, its conditions, and the six elements' grounds.
  const boundaries = vocab.teaching.boundaries;
  const owner = boundaries.value.items.findIndex((/** @type {any} */ item) => item.id === pick(Q.person));
  if (owner < 0) throw new Error(said('boundaryOwner'));
  const proofIds = new Set([
    ...shown.flatMap((c) => lab.value.conditions[conditionIndex.get(c)].proof),
    ...teachingStage(vocab.taught, 'evidence').value.parts.flatMap((/** @type {any} */ part) => part.kind === 'proof' ? part.obligations : []),
  ]);
  const proof = vocab.teaching.proof;
  const obligations = proof.value.obligations.flatMap((/** @type {any} */ item, /** @type {number} */ i) => proofIds.has(item.id)
    ? [{ id: item.id, name: ptr(`${proof.pointer}/obligations/${i}/name`), text: ptr(`${proof.pointer}/obligations/${i}/text`) }] : []);
  const lessonList = vocab.teaching.lessons;
  const next = Math.min(vocab.taught.index + 1, lessonList.value.lessons.length - 1);
  const orderedEvents = Object.keys(T.events);
  const allConditionIds = [...new Set([...shown, ...inject])];
  const rules = Object.fromEntries(allConditionIds.flatMap((id) => {
    const rule = vocab.observationRules[pick(Q.observation(id))];
    if (!rule) throw new Error(said('observationChoice', { condition: id }));
    if (!rule.state) return [];
    const { state, scope, minimum } = rule;
    return [[id, { state, scope, minimum }]];
  }));
  const simulation = {
    inject,
    observe: shown.filter((id) => !inject.includes(id)),
    baseline: text(plan.baseline), requests, rules,
    clockDays: worldPolicy.clockDays,
    baselineCondition: NONE,
    clock: clocksOf(plan, A.clocks),
  };
  const teaching = {
    invariant: ptr('/principle'), promise: stageText('promise'),
    boundaries: boundaries.value.items.map((/** @type {any} */ item, /** @type {number} */ i) => {
      const source = `${boundaries.pointer}/items/${i}`;
      return {
        id: item.id, name: ptr(`${source}/name`), owner: ptr(`${source}/owner`), input: ptr(`${source}/input`),
        evidence: ptr(`${source}/evidence`), policy: ptr(`${source}/policy`),
      };
    }),
    conditions: shown.map((id) => {
      const condition = lab.value.conditions[conditionIndex.get(id)];
      return { id, boundary: condition.boundary, expected: conditionAt(id, 'disposition'), observable: conditionAt(id, 'observable') };
    }),
    proof: obligations,
  };
  const main = plan.people[0];
  const episode = {
    v: 1,
    id,
    title: text(plan.title),
    logline: text(plan.logline),
    label: { authored: A.label },
    teaches: {
      ...vocab.binding, brief: vocab.taught.value.unit,
      title: ptr(`${vocab.taught.pointer}/title`),
      question: vocab.catalogQuestion,
    },
    scene: {
      diagram: id, flow: pathFlows(chosen),
      places: groups.map((gr) => ({ place: gr.id, nodes: gr.parts })),
      marks: [...marks.values()],
      does: Object.fromEntries(plan.parts.map((/** @type {any} */ p) => [p.id, text(p.does)])),
      carries: Object.fromEntries(plan.links.map((/** @type {any} */ l) => [l.id, text(l.carries)])),
    },
    cast: plan.people.map((/** @type {any} */ p) => ({ character: charOf.get(p.id), home: markOf(p.id, /** @type {string} */ (home.get(p.id))) })),
    machines: plan.machines.map((/** @type {any} */ m) => ({ id: m.id, object: machineKind(m.id), name: text(m.name), home: markOf(m.id, m.near), does: text(m.does) })),
    story: { condition: storyCondition, request: followed.id },
    elements: {
      person: { says: text(plan.elements.person), from: [ptr(`${boundaries.pointer}/items/${owner}/owner`)] },
      objective: { says: text(plan.elements.objective), from: [ptr('/principle')] },
      obligation: { says: text(plan.rule), from: [stageText('composition')] },
      complication: { says: text(plan.elements.complication), from: shown.length ? shown.map((c) => conditionAt(c, 'condition')).slice(0, 8) : [stageText('contract')] },
      decision: { says: text(plan.elements.decision), from: [ptr(`${ex.pointer}/prompt`)] },
      evidence: { says: text(plan.elements.evidence), from: [ptr(g.shows[pick(Q.shows(holds))].pointer)] },
    },
    dispositions: Object.fromEntries(Object.entries(worldPolicy.dispositions).map(([id, authored]) => [id, { authored }])),
    conditions: { from: C, pointer: `${lab.pointer}/conditions`, shown },
    beats,
    cards: {
      sli: {
        title: text(plan.card.title), top: text(plan.card.top), bottom: text(plan.card.bottom), policy: text(plan.card.policy),
        from: [stageText('contract'), ptr(`${ex.pointer}/expected/0`), ...(storyCondition === NONE ? [] : [conditionAt(storyCondition, 'observable')])],
      },
      debrief: {
        title: text(plan.debrief.title),
        demonstrate: ptr(`${ex.pointer}/expected/0`),
        proof: obligations.slice(0, 6).map(({ name, text }) => ({ name, text })),
        next: { lesson: lessonList.value.lessons[next].id, title: ptr(`${lessonList.pointer}/lessons/${next}/title`), says: text(plan.debrief.next) },
      },
    },
    decisions: [decision],
    simulation,
    playback: { kinds: Object.fromEntries(orderedEvents.map((k) => [k, [[pick(Q.lights(k))]]])) },
    population: { size: plan.population.size, label: text(plan.population.label), ...(plan.population.measures?.length ? { measures: plan.population.measures.map((/** @type {any} */ m) => ({ id: m.id, label: text(m.label), unit: m.unit })) } : {}), stages: plan.population.stages.map((/** @type {any} */ s) => ({ id: s.id, label: text(s.label), kind: s.kind })) },
    words: { training: { role: { authored: fill(A.role, { name: main.name }) } }, record: { request: text(plan.population.one) } },
    draws: { training: text(plan.draws.training), tabletop: text(plan.draws.tabletop) },
  };
  const tabletop = {
    v: 1,
    print: A.print,
    pieces: [
      ...plan.people.map((/** @type {any} */ p) => ({ of: 'cast', id: charOf.get(p.id), as: ['standee', 'model'] })),
      ...plan.parts.map((/** @type {any} */ p) => ({ of: 'node', id: p.id, as: ['model'] })),
      ...plan.machines.map((/** @type {any} */ m) => ({ of: 'machine', id: m.id, as: ['model'] })),
    ],
    boards: groups.map((gr) => gr.id),
    tokens: plan.tokens.map((/** @type {any} */ t) => ({ id: t.id, label: text(t.label), count: t.count, about: text(t.about) })),
    cards: ['beats', 'conditions', 'decisions', 'records'],
    rounds: ordered.map(({ b }) => ({ beat: b.id, table: text(b.table) })),
    note: { authored: A.note },
  };
  const retained = { v: 1, episode: id, truth: 'simulated', condition: storyCondition, events: sim.retain(simulation, storyCondition, orderedEvents, chosen) };
  const positions = [...before.entries()].flatMap(([choice, snapshots]) => {
    const path = paths.find((entry) => entry.option === choice);
    const stops = path.beats.flatMap((/** @type {any} */ beat) => {
      const at = new Map(snapshots.get(beat.id));
      const start = { id: beat.id, at: new Map(at) };
      const legs = beat.moves.map((/** @type {any} */ move) => {
        at.set(move.who, move.to);
        return { id: beat.id, at: new Map(at) };
      });
      return [start, ...legs];
    });
    return stops.map(({ id, at }) => ({
      id,
      objects: physicalIds.map((id) => ({
        id,
        at: at.has(id) ? posOf(id, at.get(id)) : centre.get(id),
        radius: radius.get(id),
      })),
    }));
  });
  const findings = sceneNoise({
    view: P, positions, unit: spatialPolicy.world.unit, limits: worldPolicy,
  });
  return {
    findings,
    artifact: {
      episode, diagram, scene: { ...scene, spacing, ...(Object.keys(variants).length ? { variants } : {}) }, tabletop, teaching, retained, voices,
      source: { file: C, digest: vocab.lessonDigest },
      world: { places, roles, characters, existing: [...new Set([...charOf.values()].filter((c) => existing.has(c)))] },
    },
  };
}

/** The story times the simulation's clock offers: every beat's and every deadline, in order, at most as many as the contract holds. @param {any} plan @param {number} most */
function clocksOf(plan, most) {
  const all = [...new Set([...allBeats(plan).map(({ beat }) => beat.clock), ...plan.followed.map((/** @type {any} */ f) => f.deadline)])].sort((a, b) => minutes(a) - minutes(b));
  if (all.length <= most) return all.length >= 2 ? all : [...all, ...all].slice(0, 2);
  return Array.from({ length: most }, (_, k) => all[Math.round((k * (all.length - 1)) / (most - 1))]);
}

/** The browser's focus at every transition where a shot or its current flow labels can change. @param {any} world */
function projectedLabelFindings(world) {
  const labels = new Map([
    ...world.view.nodes.map((/** @type {any} */ n) => [n.id, n.label]),
    ...world.cast.characters.map((/** @type {any} */ c) => [c.id, c.name]),
    ...world.episode.machines.map((/** @type {any} */ m) => [m.id, m.name]),
  ]);
  const decision = world.episode.decisions[0];
  const shots = decision.options.flatMap((/** @type {any} */ option) => {
    const timeline = story.timeline(world.episode, world.stage, { [decision.id]: option.id });
    const play = story.make({ ...world, timeline });
    const probes = [...new Set([
      ...timeline.beats.filter((/** @type {any} */ beat) => !beat.skipped).map((/** @type {any} */ beat) => beat.start),
      ...play.steps.flatMap((/** @type {any} */ step) => [step.start, step.end + world.stage.dots.dwell]),
    ])].sort((a, b) => a - b);
    const times = probes.flatMap((time, i) => i + 1 < probes.length ? [time, (time + probes[i + 1]) / 2] : [time]);
    return times.map((time) => {
      const i = play.beatAt(time), beat = play.beats[i], timing = timeline.beats[i];
      const { frame } = beat.shot;
      const step = frame === 'step' ? play.stepFrame(timing.steps, time) : frame;
      const focused = step === 'all' ? play.flowState(play.steps, time).current : step;
      return {
        id: beat.id,
        labels: [...new Set(focused)].flatMap((id) => labels.has(id) ? [labels.get(id)] : []),
      };
    });
  });
  return sceneNoise({ view: null, shots, labels: [...labels.values()], unit: spatialPolicy.world.unit, limits: worldPolicy, metrics: diagramKit.metrics });
}

/** Validate the deterministic landing before keeping or rendering it. @param {any} record @param {any} vocab */
export function landWorld(record, vocab) {
  const inputs = { ...vocab, questions: worldQuestions };
  const findings = planProblems(record.plan, inputs);
  if (findings.length) return { findings };
  try {
    const result = assembleWorld(record, inputs);
    const { artifact } = result;
    if (!artifact) return { findings: result.findings };
    if (!validate(artifact)) return { findings: (validate.errors ?? []).map((e) => `${e.instancePath || worldPolicy.findings.episodeSubject} ${e.message}`) };
    if (result.findings.length) return { findings: result.findings };
    const projected = projectWorld(artifact, { modules: [vocab.lesson], catalog: vocab.catalog });
    learningWorldPlayer(projected, 'training');
    const labelFindings = projectedLabelFindings(projected);
    if (labelFindings.length) return { findings: labelFindings };
    return { artifact, findings: [] };
  } catch (err) {
    return { findings: [/** @type {Error} */ (err).message] };
  }
}

/** Resolve reference-based story copy and project the shared stage. @param {any} artifact @param {{modules:readonly any[],catalog:any}} data */
export function projectWorld(artifact, data) {
  const vocab = worldVocabulary(artifact.episode.teaches, data);
  if (!vocab || vocab.lessonFile !== artifact.source.file || vocab.lessonDigest !== artifact.source.digest) return null;
  const { episode, teaching, tabletop } = resolveWorldText({ episode: artifact.episode, teaching: artifact.teaching, tabletop: artifact.tabletop }, vocab.documents);
  const existing = new Set(artifact.world.existing);
  const characters = [...cast.characters.filter((/** @type {any} */ c) => existing.has(c.id)), ...artifact.world.characters];
  const placeIds = new Set([...characters.map((c) => c.place), ...episode.scene.places.map((/** @type {any} */ p) => p.place)]);
  const roleIds = new Set(characters.map((c) => c.role));
  const projectedCast = resolveWorldText({
    characters,
    places: [...cast.places, ...artifact.world.places].filter((place) => placeIds.has(place.id)),
    roles: [...cast.roles, ...artifact.world.roles].filter((role) => roleIds.has(role.id)),
  }, vocab.documents);
  const used = new Set([
    ...Object.values(artifact.scene.objects), ...characters.map((c) => c.object),
    ...episode.machines.map((/** @type {any} */ m) => m.object),
  ]);
  const variants = Object.entries(artifact.scene.variants ?? {}).map(([id, ref]) => {
    const selection = /** @type {any} */ (ref);
    const assembled = kitVariant(selection.base, selection);
    if (assembled.id !== id) throw new Error(`The asset variant reference for ${id} does not match the assembled type`);
    return [id, assembled.type];
  });
  const additionalTypes = { ...figures, ...machines, ...Object.fromEntries(variants) };
  const types = { ...studio, ...additionalTypes };
  const diagram = artifact.diagram, kit = floorKit(artifact.scene.spacing);
  const view = spatialViewOf(diagram, artifact.scene.objects, 'bw', kit);
  const flowId = episode.scene.flow[0];
  const sequence = diagram.flows.findIndex((/** @type {any} */ flow) => flow.id === flowId);
  const conditionIds = new Set(episode.conditions.shown);
  const { clearance, labelBudget, label, labelLift } = worldPolicy;
  const { $schema: _schema, ...stagePolicy } = stage;
  const stageData = resolveWorldText(stagePolicy, vocab.documents);
  const resolvedWords = Object.fromEntries(Object.entries(resolveWorldText(words.words, vocab.documents)).map(([group, keys]) => [group, { .../** @type {any} */ (keys), ...episode.words?.[group] }]));
  return {
    episode, diagram, diagramKit: kit, tabletop, teaching, source: artifact.source, stage: stageData,
    cast: projectedCast, words: resolvedWords, editions: resolveWorldText(editions, vocab.documents),
    broadcast: resolveWorldText(broadcast, vocab.documents), retained: artifact.retained,
    film: { made: false, file: null, srt: null }, voice: null,
    timeline: story.timeline(episode, stageData),
    view, flow: { id: flowId, n: sequence + 1, steps: view.flows[sequence].steps },
    catalog: pageCatalogForTypes(/** @type {Set<string>} */ (used), additionalTypes),
    actionWords: Object.fromEntries([...used].map((id) => [id, Object.fromEntries(Object.entries(types[id].rig.actions).map(([id, action]) => [id, /** @type {any} */ (action).label]))])),
    conditions: Object.fromEntries(vocab.teaching.laboratory.value.conditions.filter((/** @type {any} */ c) => conditionIds.has(c.id)).map((/** @type {any} */ c) => [c.id, c])),
    footprints: Object.fromEntries([...used].map((id) => [id, objectFootprint(types[id])])),
    noise: { clearance, labelBudget, label, labelLift },
  };
}
