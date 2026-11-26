// @ts-check
/**
 * The workspace coach's engine (src/lib/workspace/coach.js) on the shipped workspace, its coach declaration and the coach policy's words, with
 * the validators of the shipped contracts. What no schema states is proven here: a two-change experiment at the owner's scenario takes the health
 * score from 83 to 90 (the dashboard reads the run of the situation, so the score is the run's: queued calls and a floor of 10 pods), a change to a
 * lever the goal holds is refused in the policy's own word, a two-change proposal carries what each change did alone (the timeout alone moves the
 * availability part; under the run it moves it only down, so the timeout taken is the one that moves it most from where it stands), the schemas a model is asked under hold only the keywords a provider takes and what the
 * contracts' examples carry, and the state and the result are deterministic. Every expectation is read from the data, the contracts and the
 * policy; no word and no rule of a schema is typed here.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { loadData } from '../../src/lib/data.js';
import { createCoach, wireSchema } from '../../src/lib/workspace/coach.js';
import { workspaceLayer } from '../../src/policy/workspace.js';
import { contractId, contractValidator, exampleOf } from '../helpers/contracts.js';

const WORKSPACE = 'retail-settlement-sre';
const SCENARIO = 'stores=682&batches=3&peak=35&reads=84&range=h6';

/** @type {any} */
const policy = loadData('policy/workspace-coach.json');
/** @type {any} */
const declared = workspaceLayer.readFolder('src/content/workspaces/coaches')[WORKSPACE];

const names = ['answer', 'proposal', 'explanation'];
const files = Object.fromEntries(names.map((n) => [n, `workbench/workspace-coach/${n}.schema.json`]));
/** The contracts' own documents, by name, and the generated validators' counterparts as the app's boundary compiles them. */
const schemas = Object.fromEntries(names.map((n) => [n, JSON.parse(fs.readFileSync(new URL(`../../contracts/${files[n]}`, import.meta.url), 'utf8'))]));
/** @param {string} n */
const compiled = (n) => /** @type {any} */ (contractValidator().getSchema(contractId(files[n])));
const validators = { answer: compiled('answer'), explanation: compiled('explanation'), schemas };

const coach = createCoach({ L: workspaceLayer, workspace: WORKSPACE, coach: declared, policy, validators });
const goal = Object.keys(declared.goals)[0];
const g = declared.goals[goal];
/** The value the goal is read from, at a scenario. @param {Record<string, any>} st */
const levers = (st) => new Map(/** @type {any[]} */ (st.levers).map((l) => [l.name, l]));

test('a two-change experiment takes the health score from 83 to 90', () => {
  const result = coach.evaluate(SCENARIO, {
    changes: [{ lever: 'calls', to: 'queued-calls' }, { lever: 'pod-floor', to: 10 }],
    expected: [{ name: 'health-capacity', direction: 'up', why: '' }],
    success: [{ holds: `{${g.value}} >= ${g.target}`, words: '' }],
  });
  assert.ok(result.accepted);
  assert.equal(result.goal.before, 83);
  assert.equal(result.goal.after, 90);
  assert.equal(result.goal.reached, true);
  assert.equal(result.success.every((s) => s.met), true);
  assert.deepEqual(result.findings, []);
  assert.equal(coach.verdictOf(result).verdict, 'helped');
  assert.equal(result.experiment.includes('choose-calls=queued-calls'), true);
});

test('a change to what the goal holds is refused in the policy word, and nothing runs', async () => {
  const held = [...levers(await coach.state(SCENARIO, undefined, [], '')).values()].find((l) => g.holds.includes(l.role) && l.value !== undefined);
  assert.ok(held, 'the workspace has a lever the goal holds');
  const result = coach.evaluate(SCENARIO, { changes: [{ lever: held.name, to: held.max ?? held.options[0] }], expected: [], success: [] });
  assert.equal(result.accepted, false);
  const word = policy.words.held.replace('{label}', held.label).replace('{role}', policy.roles[held.role].word.toLowerCase());
  assert.deepEqual(result.findings, [word]);
});

test('a two-change proposal carries what each change did alone: the timeout alone moves the availability part', async () => {
  const st = await coach.state(SCENARIO, undefined, [], '');
  const part = g.parts.find((/** @type {string} */ p) => p.endsWith('availability'));
  const rows = st.leverage.find((/** @type {any} */ l) => l.lever === 'timeout').rows;
  // The timeout that moves the availability part most from where it stands, up or down (under the run, availability is whole at the scenario).
  const now = rows.find((/** @type {any} */ r) => r.to === st.levers.find((/** @type {any} */ l) => l.name === 'timeout').value);
  const best = rows.reduce((/** @type {any} */ a, /** @type {any} */ r) => (Math.abs(r[part] - now[part]) > Math.abs(a[part] - now[part]) ? r : a));
  const floor = st.leverage.find((/** @type {any} */ l) => l.lever === 'pod-floor').rows.at(-1);
  const result = coach.evaluate(SCENARIO, { changes: [{ lever: 'timeout', to: best.to }, { lever: 'pod-floor', to: floor.to }], expected: [], success: [] });
  assert.ok(result.accepted && result.attribution);
  assert.deepEqual(result.attribution.map((a) => a.lever), ['timeout', 'pod-floor']);
  const alone = new Map(result.attribution.map((a) => [a.lever, a.moved]));
  assert.notEqual(alone.get('timeout')?.[part], 0);
  assert.equal(alone.get('pod-floor')?.[part], 0);
  // The explanation is held to it: naming the pods as the driver of what the timeout moved is a finding in the policy's word.
  const verdict = coach.verdictOf(result).verdict;
  const moved = result.values.filter((v) => v.name === part).map((v) => ({ name: v.name, before: v.before, after: v.after, why: '-', drivers: ['pod-floor'] }));
  const found = coach.explanationFindings({ verdict, lesson: '-', moved, unchanged: [], next: { question: '-', why: '-' } }, result);
  assert.ok(found.some((f) => f === policy.words.driverIdle.replace('{lever}', 'pod-floor').replace('{name}', part).replace('{effects}', result.attribution?.map((a) => policy.words.driverEffect.replace('{lever}', a.lever).replace('{delta}', a.moved[part] > 0 ? `+${a.moved[part]}` : String(a.moved[part]))).join(', ') ?? '')), found.join(' | '));
});

test('the schemas a model is asked under hold only the keywords a provider takes, and what the contracts carry', () => {
  /** @param {any} s @param {string[]} seen */
  const keywords = (s, seen = []) => {
    if (!s || typeof s !== 'object') return seen;
    seen.push(...Object.keys(s));
    for (const v of Object.values(s.properties ?? {})) keywords(v, seen);
    keywords(s.items, seen);
    keywords(s.additionalProperties, seen);
    return seen;
  };
  for (const name of /** @type {const} */ (['answer', 'explanation'])) {
    const wire = coach.wire(name);
    assert.deepEqual(keywords(wire).filter((k) => !policy.model.wireKeywords.includes(k)), []);
    assert.equal(JSON.stringify(wire).includes('$ref'), false);
    assert.deepEqual(wire, wireSchema(schemas[name], schemas, policy.model.wireKeywords));
    const example = exampleOf(contractId(files[name]));
    assert.equal(validators[name](example), true, JSON.stringify(validators[name].errors));
    const check = /** @type {any} */ (contractValidator()).compile(wire);
    assert.equal(check(example), true, JSON.stringify(check.errors));
  }
});

test('the state and the result are deterministic, and the state is the state of one scenario', async () => {
  const ask = () => coach.state(SCENARIO, undefined, [], 'q');
  assert.equal(JSON.stringify(await ask()), JSON.stringify(await ask()));
  const st = await ask();
  assert.equal(st.goal.name, goal);
  assert.equal(st.goal.now, coach.evaluate(SCENARIO, { changes: [{ lever: 'pod-floor', to: 6 }], expected: [], success: [] }).goal?.before);
  const proposal = { changes: [{ lever: 'pod-floor', to: 4 }], expected: [], success: [] };
  assert.equal(JSON.stringify(coach.evaluate(SCENARIO, proposal)), JSON.stringify(coach.evaluate(SCENARIO, proposal)));
  // Every role the declaration gives is a word of the policy, and every lever of the state has the role the declaration gives it.
  for (const role of new Set([...Object.values(declared.roles.inputs), declared.roles.decisions])) assert.ok(policy.roles[/** @type {string} */ (role)], `the policy has the role ${role}`);
  for (const l of /** @type {any[]} */ (st.levers)) assert.equal(l.role, declared.roles.inputs[l.name] ?? declared.roles.decisions);
});
