// @ts-check
// Usage: node designs/learning-studio-scene-builder/check-patterns.mjs [pattern-id ...]
//
// Checks the roles vocabulary (data/roles.json) and every pattern (data/patterns/*.json), or the ones named, against their draft contracts;
// that a pattern's cards are exactly its roles, each one the vocabulary declares, and its fallback kinds are among the role's kinds; that its
// templates name only its roles; and that, with every role on its default, it assembles (scene.mjs) into a scene the candidate contract
// accepts and the Learning Studio linter passes. Prints each problem and exits 1 if there is one. No server or estate connection.
import fs from 'node:fs';
import Ajv2020 from 'ajv/dist/2020.js';
import { KIND, NAME, assemble, fill, vocabulary } from './scene.mjs';

const here = (/** @type {string} */ name) => new URL(name, import.meta.url);
const json = (/** @type {string} */ name) => JSON.parse(fs.readFileSync(here(name), 'utf8'));

const ajv = new Ajv2020({ allErrors: true });
for (const name of [
  'generated/learning-diagram-glyphs.json', 'generated/learning-diagram-edge-meanings.json', 'generated/learning-diagram-group-meanings.json',
  'generated/learning-object-types.json', 'content/workbench-learning-diagram.schema.json', 'content/workbench-learning-scene.schema.json',
]) ajv.addSchema(json(`../../contracts/${name}`));
const validates = (/** @type {string} */ file) => ajv.compile(json(file));
const rolesContract = validates('contracts/roles.schema.json');
const patternContract = validates('contracts/pattern.schema.json');
const candidateContract = validates('contracts/scene-candidate.schema.json');

const { roles, patterns } = vocabulary();
const asked = process.argv.slice(2);
/** @type {string[]} */
const problems = [];
const say = (/** @type {string} */ where, /** @type {string} */ what) => problems.push(`${where}: ${what}`);
const errors = (/** @type {any} */ validate) => (validate.errors ?? []).map((/** @type {any} */ e) => `${e.instancePath || '(root)'} ${e.message}${e.params?.allowedValue ? ` (${JSON.stringify(e.params.allowedValue)})` : ''}`).join('; ');

if (!rolesContract(roles)) say('data/roles.json', errors(rolesContract));
for (const unknown of asked.filter((id) => !patterns.some((p) => p.id === id))) say(unknown, 'no such pattern');

for (const pattern of patterns.filter((p) => !asked.length || asked.includes(p.id))) {
  const where = `data/patterns/${pattern.id}.json`;
  if (!patternContract(pattern)) {
    say(where, errors(patternContract));
    continue;
  }
  const own = Object.keys(pattern.roles);
  const cards = pattern.graph.nodes.map((/** @type {any} */ n) => n.id);
  if (cards.length !== own.length || own.some((role) => !cards.includes(role))) say(where, `its cards (${cards.join(', ')}) are not exactly its roles (${own.join(', ')})`);
  for (const role of own) {
    if (!roles.roles[role]) say(where, `role ${role} is not in data/roles.json`);
    else if (!roles.roles[role].kinds.includes(pattern.roles[role].kind)) say(where, `role ${role}'s fallback kind ${pattern.roles[role].kind} is not among its kinds`);
  }
  const words = Object.fromEntries(own.map((role) => [role, pattern.roles[role].default]));
  for (const text of [pattern.graph.title, pattern.lesson.invariant, ...pattern.lesson.stages, ...pattern.lesson.assumptions, pattern.lesson.evidenceQuestion]) {
    try { fill(text, words); } catch (e) { say(where, `${/** @type {Error} */ (e).message}: "${text}"`); }
  }
  if (problems.some((p) => p.startsWith(where))) continue;
  // Every role on its default: the answers System One gives when the description names none of them.
  const answers = {
    pattern: { type: 'choice', choice: pattern.id, confidence: 1, probabilities: { [pattern.id]: 1 } },
    ...Object.fromEntries(own.flatMap((role) => [[NAME(role), { type: 'choice', choice: roles.phrases.none }], [KIND(role), { type: 'choice', choice: pattern.roles[role].kind }]])),
  };
  try {
    const { scene } = assemble({ id: `${pattern.id}-defaults`, description: pattern.criterion, answers }, { roles, patterns });
    if (!candidateContract(scene)) say(where, `on its defaults the scene fails the candidate contract: ${errors(candidateContract)}`);
  } catch (e) {
    say(where, /** @type {Error} */ (e).message);
  }
}

for (const p of problems) console.log(p);
console.log(problems.length ? `${problems.length} problem${problems.length === 1 ? '' : 's'}` : `ok: ${(asked.length ? asked : patterns.map((p) => p.id)).join(', ')}`);
process.exit(problems.length ? 1 : 0);
