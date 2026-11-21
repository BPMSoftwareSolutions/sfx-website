// @ts-check
import { readdirSync } from 'node:fs';
import { lintDiagram } from '../../lib/learning-diagram.js';
import { loadData } from '../../lib/data.js';
import { fill as fillText } from '../../lib/learning-scene-world-plan.js';
import { diagramKit } from '../../policy/learning-diagram.js';
import { worldPolicy } from '../../policy/learning-world.js';
import { contractFindings } from '../../lib/learning-scene-agent.js';
import { conveyorPolicy } from '../../policy/learning-scene-conveyor.js';
/** Contract findings in the loop's words (policy/learning-scene-conveyor words). */
const loopWords = conveyorPolicy.words;
import { validate as validatePlayback } from '../../generated/validators/scene-conveyor-pattern-playback.js';
import { acceptLearningScene } from '../../policy/learning-scene-candidate.js';
import { objectFootprint, sceneNoise } from '../../lib/learning-scene-noise.js';
import { packView, spatialPolicy, spatialObjects } from '../../policy/learning-spatial.js';

export const patternRoles = loadData('policy/learning-scene-roles.json');
export const patternData = Object.freeze(readdirSync(new URL('../../policy/learning-scene-patterns/', import.meta.url))
  .filter((name) => name.endsWith('.json')).sort().map((name) => loadData(`policy/learning-scene-patterns/${name}`)));

/** @type {string[]} */
const stageLabels = loadData('content/workbench-learning.json').standard.sequence.map((/** @type {any} */ stage) => stage.title);

/** The question ids System One answers. */
export const NAME = (/** @type {string} */ role) => `name-${role}`;
export const KIND = (/** @type {string} */ role) => `kind-${role}`;

const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu;
const upper = (/** @type {string} */ s) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The description's own phrases, offered to System One as names for a role, in the order they first appear: runs of up to maxWords words
 * within a sentence that neither start nor end with a stopword, at most a card line long. A sentence's first word loses the capital the
 * sentence gave it, unless it is all capitals or capitalized inside.
 * @param {string} description @param {any} roles
 * @returns {string[]}
 */
export function phrases(description, roles) {
  const P = roles.phrases;
  const stop = new Set(P.stopwords);
  /** @type {Map<string, string>} */
  const found = new Map();
  for (const sentence of description.split(/[.!?;:\n]+|,\s+/u)) {
    const words = sentence.match(WORD) ?? [];
    for (let i = 0; i < words.length; i++) {
      for (let n = 1; n <= P.maxWords && i + n <= words.length; n++) {
        const run = words.slice(i, i + n);
        if (stop.has(run[0].toLowerCase()) || stop.has(run[n - 1].toLowerCase())) continue;
        if (i === 0 && /^\p{Lu}\p{Ll}+$/u.test(run[0])) run[0] = run[0].toLowerCase();
        const phrase = run.join(' ');
        if (phrase.length > P.maxChars || /^\d+$/.test(phrase) || phrase === P.none) continue;
        if (!found.has(phrase.toLowerCase())) found.set(phrase.toLowerCase(), phrase);
      }
    }
  }
  return [...found.values()].slice(0, P.maxOptions);
}

/**
 * The ask-system-one input (system-one-request.v1) for a description: one choice of pattern, and for each role some pattern places one
 * choice of name (the description's phrases, or none) and one choice of object kind (the role's kinds, each with the Studio's own words).
 * @param {string} description @param {{roles: any, patterns: any[]}} vocab
 */
export function request(description, { roles, patterns }) {
  const named = { ...Object.fromEntries(phrases(description, roles).map((p) => [p, null])), [roles.phrases.none]: roles.phrases.noneMeans };
  const placed = new Set(patterns.flatMap((p) => Object.keys(p.roles)));
  /** @type {Record<string, unknown>} */
  const questions = { pattern: { type: 'choice', instructions: roles.instructions.pattern, criteria: Object.fromEntries(patterns.map((p) => [p.id, p.criterion])) } };
  for (const [role, { asks, kinds }] of Object.entries(/** @type {Record<string, {asks: string, kinds: string[]}>} */ (roles.roles))) {
    if (!placed.has(role)) continue;
    questions[NAME(role)] = { type: 'choice', instructions: roles.instructions.name.replace('{asks}', asks), criteria: named };
    const types = /** @type {Record<string, {label: string, meaning: string}>} */ (spatialObjects.types);
    questions[KIND(role)] = { type: 'choice', instructions: roles.instructions.kind.replace('{asks}', asks), criteria: Object.fromEntries(kinds.map((k) => [k, `${types[k].label}: ${types[k].meaning}`])) };
  }
  return { state: description, questions, model: roles.model };
}

/**
 * A template's text with each role's words in place: {role} as the words are, {Role} with their first letter upper-case.
 * @param {string} text @param {Record<string, string>} words
 */
export function fill(text, words) {
  return text.replace(/\{([A-Za-z][a-z0-9-]*)\}/g, (whole, /** @type {string} */ name) => {
    const role = name.charAt(0).toLowerCase() + name.slice(1);
    if (!Object.hasOwn(words, role)) throw new Error(`${whole} names no role of this pattern`);
    return name === role ? words[role] : upper(words[role]);
  });
}

/**
 * The scene a description's typed answers choose, and why: the chosen pattern with each role's words (the description's phrase System One
 * chose, unless it chose none, another role already has it, or it would not fit its card) and each role's kind (System One's choice among the
 * role's kinds). A card whose words make the scene fail the linter takes its pattern's default, the culprit the linter names, else the longest.
 * @param {{id: string, description: string, answers: Record<string, any>, run?: string}} record
 * @param {{roles: any, patterns: any[]}} vocab
 */
export function assemble({ id, description, answers }, { roles, patterns }) {
  const pattern = patterns.find((p) => p.id === answers.pattern?.choice);
  if (!pattern) throw new Error(`${id}: the pattern answer ${JSON.stringify(answers.pattern?.choice)} is no pattern's`);
  const offered = new Set(phrases(description, roles));
  /** @type {Record<string, string>} */
  const words = {};
  /** @type {Record<string, {words: string, from: 'description' | 'pattern', probability?: number, refit?: true, kind: string, kindProbability?: number}>} */
  const why = {};
  const taken = new Set();
  for (const [role, { default: fallback, kind }] of Object.entries(/** @type {Record<string, {default: string, kind: string}>} */ (pattern.roles))) {
    const name = answers[NAME(role)];
    const said = name?.choice;
    const usable = typeof said === 'string' && said !== roles.phrases.none && offered.has(said) && !taken.has(said.toLowerCase());
    words[role] = usable ? said : fallback;
    if (usable) taken.add(said.toLowerCase());
    const typed = answers[KIND(role)];
    const chosen = roles.roles[role].kinds.includes(typed?.choice) ? typed.choice : kind;
    why[role] = {
      words: words[role], from: usable ? 'description' : 'pattern', ...(usable && name.probabilities ? { probability: name.probabilities[said] } : {}),
      kind: chosen, ...(typed?.probabilities?.[chosen] !== undefined ? { kindProbability: typed.probabilities[chosen] } : {}),
    };
  }
  const graphOf = () => ({
    id,
    title: fill(pattern.graph.title, words),
    ...(pattern.graph.subtitle ? { subtitle: pattern.graph.subtitle } : {}),
    groups: pattern.graph.groups,
    nodes: pattern.graph.nodes.map((/** @type {any} */ n) => ({ id: n.id, label: upper(words[n.id]), icon: n.icon, ...(n.tone ? { tone: n.tone } : {}), at: n.at })),
    edges: pattern.graph.edges,
    ...(pattern.graph.notes ? { notes: pattern.graph.notes } : {}),
    flows: pattern.graph.flows,
  });
  let graph = graphOf();
  for (let problems = lintDiagram(graph, diagramKit); problems.length; problems = lintDiagram(graph, diagramKit)) {
    const named = Object.keys(words).filter((role) => why[role].from === 'description');
    const culprit = named.find((role) => problems.some((p) => p.includes(`label of ${role} `) || p.includes(`node ${role} `)))
      ?? [...named].sort((a, b) => words[b].length - words[a].length)[0];
    if (!culprit) throw new Error(`${id}: the ${pattern.id} pattern does not lint clean on its defaults: ${problems.join('; ')}`);
    words[culprit] = pattern.roles[culprit].default;
    const { probability, ...rest } = why[culprit];
    why[culprit] = { ...rest, words: words[culprit], from: 'pattern', refit: true };
    graph = graphOf();
  }
  const scene = {
    graph,
    objects: Object.fromEntries(Object.keys(pattern.roles).map((role) => [role, why[role].kind])),
    invariant: fill(pattern.lesson.invariant, words),
    stages: pattern.lesson.stages.map((/** @type {string} */ text, /** @type {number} */ i) => ({ label: stageLabels[i], text: fill(text, words) })),
    assumptions: pattern.lesson.assumptions.map((/** @type {string} */ text) => fill(text, words)),
    evidenceQuestion: fill(pattern.lesson.evidenceQuestion, words),
  };
  return scene;
}

/** Spatial places may spread to clear the selected objects. The Flat graph keeps its exact grid.
 * @param {unknown} value
 */
export function patternPlayback(value) {
  const accepted = acceptLearningScene(value);
  if (!accepted) return { findings: [patternRoles.findings.drawRules] };
  const { projection, candidate } = accepted;
  const { unit } = spatialPolicy.world;
  const limits = { ...patternRoles.noise, label: worldPolicy.label, pickedLabels: worldPolicy.pickedLabels, findings: worldPolicy.findings };
  const centre = (/** @type {number[]} */ box) => [box[0] + box[2] / 2, box[1] + box[3] / 2];
  const residents = projection.nodes.map((node) => ({
    id: node.id, at: centre(node.box).map((coordinate) => coordinate / unit),
    radius: objectFootprint(spatialObjects.types[node.object]),
  }));
  let spread = 1;
  for (const [i, a] of residents.entries()) {
    for (const b of residents.slice(i + 1)) {
      const distance = Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]);
      if (!distance) return { findings: [fillText(patternRoles.findings.samePosition, { first: a.id, second: b.id })] };
      spread = Math.max(spread, (a.radius + b.radius + limits.clearance) / distance);
    }
  }
  spread += 1 / unit;
  const scale = (/** @type {number[]} */ box) => box.map((coordinate) => Math.round(coordinate * spread));
  const view = {
    ...projection,
    content: scale(projection.content),
    viewBox: projection.viewBox.map((n) => Math.round(n * spread)),
    nodes: projection.nodes.map((node) => ({ ...node, box: scale(node.box) })),
    groups: projection.groups.map((group) => ({ ...group, box: scale(group.box) })),
    notes: projection.notes.map((note) => ({ ...note, box: scale(note.box) })),
    labelBudget: limits.labelBudget,
    labelMeasure: limits.label,
  };
  const objects = residents.map((object, i) => ({ ...object, at: centre(view.nodes[i].box).map((coordinate) => coordinate / unit) }));
  const edges = new Map(view.edges.map((edge) => [edge.id, edge]));
  const names = new Map(view.nodes.map((node) => [node.id, node.label]));
  const shots = view.flows.flatMap((/** @type {any} */ flow) => flow.steps.map((/** @type {string[]} */ step, /** @type {number} */ i) => ({
    id: fillText(patternRoles.findings.flowStep, { flow: flow.n, step: i + 1 }),
    labels: [...new Set(step.flatMap((id) => [edges.get(id).from, edges.get(id).to]))].map((id) => names.get(id)),
  })));
  const packed = packView(view);
  const findings = contractFindings(validatePlayback, packed, loopWords.subjects.patternPlayback, loopWords);
  const labels = view.nodes.map((node) => ({ name: node.label, subtitle: spatialObjects.types[node.object].label }));
  findings.push(...sceneNoise({ view, positions: [{ id: patternRoles.findings.board, objects }], shots, labels, unit, limits, metrics: diagramKit.metrics }));
  return { candidate, projection: view, view: packed, findings };
}
