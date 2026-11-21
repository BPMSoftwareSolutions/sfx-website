// @ts-check
/**
 * The Scene Builder's System One answer examples, kept coherent with the other contracts' examples and with today's data. Tests
 * answer their fake estate from contract examples (docs/testing.md section 2 rules 2 and 3), so each answer set must answer exactly
 * the questions the conveyor asks on its path and make a scene that lands. This derives one answer set for each grammar path the
 * examples can drive, lands its scene, and keeps it as an example of contracts/workbench/scene-conveyor/system-one-answer.schema.json:
 *
 *   pattern  the teaching pattern for the first description of contracts/workbench/input/learning-scene.schema.json's examples
 *   world    the business world for contracts/workbench/scene-conveyor/world-plan.schema.json's example, teaching the lesson the
 *            world questions declare (src/policy/learning-scene-world-questions.json assemble), briefed by world-brief's example
 *
 *   node scripts/learning/scene-examples.mjs           write the examples from today's data
 *   node scripts/learning/scene-examples.mjs --check   exit 1 unless the stored examples are the ones today's data asks for
 *
 * Each answer follows one rule, so the example says what it was chosen for.
 *   pattern  the first pattern whose scene lands; every role named by the policy's "none" phrase; every other question its first
 *            declared criterion.
 *   world    every person in the plan is a new character; every option, beat and observation names the first condition the lesson's
 *            laboratory teaches, observed as refused (the plan's followed requests include a refused one) and the others as
 *            unmodeled; a kit colour takes the first colour that is not the original and every other kit part keeps the original;
 *            every other question takes its first declared criterion.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { learningCatalog, learningModules } from '../../src/content/workbench.js';
import { conveyorPolicy, worldQuestions } from '../../src/policy/learning-scene-conveyor.js';
import { kitQuestions, worldBinding, worldVocabulary } from '../../src/policy/learning-world-kit.js';
import { worldPolicy } from '../../src/policy/learning-world.js';
import { groundRequest, NEW, Q, taughtConditions, typeRequest } from '../../src/lib/learning-scene-world-plan.js';
import { assemble as assemblePattern, patternData, patternPlayback, patternRoles, request as patternRequest } from '../../src/server/workbench/learning-scene-pattern.js';
import { landWorld } from '../../src/server/workbench/learning-world-episode.js';
import { normalizeObjective } from '../../src/server/workbench/service.js';
import { validate as validatePattern } from '../../src/generated/validators/workbench-learning-scene-candidate.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (/** @type {string} */ file) => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
const ANSWER = 'contracts/workbench/scene-conveyor/system-one-answer.schema.json';
const first = (/** @type {any} */ q) => Object.keys(q.criteria)[0];
const grammarOf = (/** @type {string} */ id) => {
  if (!Object.hasOwn(conveyorPolicy.grammars, id)) throw new Error(`policy/learning-scene-conveyor declares no grammar ${id}`);
  return { choice: id };
};
/** @param {string} message */
const stop = (message) => { console.error(message); process.exit(1); };

/** The teaching pattern's answers. */
function patternAnswers() {
  const description = normalizeObjective(read('contracts/workbench/input/learning-scene.schema.json').examples[0].description);
  const vocab = { roles: patternRoles, patterns: [...patternData] };
  const { questions } = patternRequest(description, vocab);
  const none = patternRoles.phrases.none;
  for (const pattern of Object.keys(/** @type {any} */ (questions.pattern).criteria)) {
    /** @type {Record<string, {choice: string}>} */
    const answers = { pattern: { choice: pattern } };
    for (const [key, q] of Object.entries(questions)) if (key !== 'pattern') answers[key] = { choice: Object.hasOwn(/** @type {any} */ (q).criteria, none) ? none : first(q) };
    const candidate = assemblePattern({ id: 'example', description, answers }, vocab);
    if (validatePattern(candidate) && !patternPlayback(candidate).findings.length) return { grammar: grammarOf('pattern'), ...answers };
  }
  return stop('No pattern lands for the first learning-scene example with these answers.');
}

/** The business world's answers. */
function worldAnswers() {
  const plan = read('contracts/workbench/scene-conveyor/world-plan.schema.json').examples?.[0];
  const brief = read('contracts/workbench/scene-conveyor/world-brief.schema.json').examples?.[0];
  if (!plan || !brief) return stop('The world-plan and world-brief contracts each need an example first.');
  const vocab = { ...worldVocabulary(worldBinding, { modules: learningModules, catalog: learningCatalog }), questions: worldQuestions };
  const description = plan.logline;
  const observation = (/** @type {(rule: any) => boolean} */ test) => Object.entries(worldPolicy.observations).find(([, rule]) => test(rule))?.[0];
  const refused = observation((rule) => rule.state === 'refused');
  const unmodeled = observation((rule) => !rule.state);
  if (!refused || !unmodeled) return stop('The observation rules no longer declare a refusal and an unmodeled observation.');
  const condition = taughtConditions(vocab)[0].id;
  /** @type {Record<string, {choice: string}>} */
  const answers = { grammar: grammarOf('world') };
  for (const [key, q] of Object.entries(typeRequest(description, plan, vocab).questions)) {
    answers[key] = { choice: key.startsWith(Q.who('')) ? NEW
      : key.startsWith(Q.condition('')) || key.startsWith(Q.inforce('')) ? condition
      : key.startsWith(Q.observation('')) ? (key === Q.observation(condition) ? refused : unmodeled)
      : first(q) };
  }
  const kit = kitQuestions(description, plan, answers);
  for (const [key, q] of Object.entries(kit.request.questions)) {
    answers[key] = { choice: key.endsWith(':color') ? Object.keys(q.criteria).find((c) => c !== 'original') ?? 'original' : 'original' };
  }
  for (const [key, q] of Object.entries(groundRequest(description, plan, answers[Q.exercise].choice, vocab).questions)) answers[key] = { choice: first(q) };
  const record = { id: 'example', description, brief, plan, answers, variants: kit.references(answers),
    runs: { compose: '00000000-0000-4000-8000-000000000001', type: '00000000-0000-4000-8000-000000000002' } };
  const { findings } = landWorld(record, vocab);
  if (findings.length) return stop(`The world-plan example does not land for ${worldBinding.course} ${worldBinding.lesson}:\n- ${findings.join('\n- ')}`);
  return answers;
}

const derived = [patternAnswers(), worldAnswers()].map((answers) => ({ status: conveyorPolicy.systemOneAnswered, answers }));
const contract = read(ANSWER);
const kept = (contract.examples ?? []).filter((/** @type {any} */ e) => !e.answers?.grammar);
const examples = [...kept, ...derived];
if (process.argv.includes('--check')) {
  const same = JSON.stringify(contract.examples) === JSON.stringify(examples);
  console.log(same ? 'The System One answer examples are current.' : `${ANSWER}: the answer examples are not the ones today's data asks for. Run node scripts/learning/scene-examples.mjs.`);
  process.exit(same ? 0 : 1);
}
contract.examples = examples;
fs.writeFileSync(path.join(ROOT, ANSWER), JSON.stringify(contract, null, 2) + '\n');
console.log(`${ANSWER}: ${derived.map((e) => `${e.answers.grammar.choice} answers ${Object.keys(e.answers).length} questions`).join('; ')}; each scene lands.`);
