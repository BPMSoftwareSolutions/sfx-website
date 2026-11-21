// @ts-check
/**
 * The Scene Builder's typed scene, as this design proposes it: what System One (the estate's ask-system-one) is asked about a description, and
 * the scene the consumer assembles from its typed answers. Nothing here generates text. Every word drawn is the description's own (a phrase
 * System One chose for a role) or a pattern's (data/patterns), and every structural fact (the pattern, each card's kind) is one of the options
 * System One was given. So the scene meets the diagram contract and the linter by construction: a card whose words would not fit falls back to
 * its pattern's default, and every pattern lints clean on its defaults (check-patterns.mjs).
 *
 * Imported by ask.mjs (the request), build.mjs (the scenes, from recorded answers) and check-patterns.mjs; it has no command line.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { lintDiagram } from '../../src/lib/learning-diagram.js';
import { loadData } from '../../src/lib/data.js';
import { diagramKit } from '../../src/policy/learning-diagram.js';
import { spatialObjects } from '../../src/policy/learning-spatial.js';

const here = (/** @type {string} */ name) => new URL(name, import.meta.url);
const json = (/** @type {string} */ name) => JSON.parse(fs.readFileSync(here(name), 'utf8'));

/** The roles vocabulary and every pattern, as declared (their contracts are checked by check-patterns.mjs and build.mjs). */
export function vocabulary() {
  const roles = json('data/roles.json');
  const patterns = fs.readdirSync(here('data/patterns/')).filter((f) => f.endsWith('.json')).sort().map((f) => json(`data/patterns/${f}`));
  return { roles, patterns };
}

/** The six stages' labels, in the Learning Studio standard's order. @type {string[]} */
const stageLabels = /** @type {any} */ (loadData('content/workbench-learning.json')).standard.sequence.map((/** @type {any} */ s) => s.title);
/** The badge every drawn draft carries. @type {string} */
const fidelity = json('data/screen-facts.json').draftBadge;

/** The question ids System One answers. */
export const NAME = (/** @type {string} */ role) => `name-${role}`;
export const KIND = (/** @type {string} */ role) => `kind-${role}`;

const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu;
const upper = (/** @type {string} */ s) => s.charAt(0).toUpperCase() + s.slice(1);
/** @param {unknown} value */
export const digestOf = (value) => `sha256:${createHash('sha256').update(JSON.stringify(value)).digest('hex')}`;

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
export function assemble({ id, description, answers, run }, { roles, patterns }) {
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
    id,
    prompt: description,
    graph,
    objects: Object.fromEntries(Object.keys(pattern.roles).map((role) => [role, why[role].kind])),
    invariant: fill(pattern.lesson.invariant, words),
    stages: pattern.lesson.stages.map((/** @type {string} */ text, /** @type {number} */ i) => ({ label: stageLabels[i], text: fill(text, words) })),
    assumptions: pattern.lesson.assumptions.map((/** @type {string} */ text) => fill(text, words)),
    evidenceQuestion: fill(pattern.lesson.evidenceQuestion, words),
    source: run ? `System One's typed answers, ask-system-one run ${run}` : `The ${pattern.id} pattern's defaults`,
    fidelity,
  };
  return { scene, why: { pattern: pattern.id, confidence: answers.pattern.confidence, probability: answers.pattern.probabilities?.[pattern.id], roles: why } };
}
