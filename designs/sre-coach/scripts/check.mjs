// @ts-check
/**
 * Everything the SRE coach design holds, checked in seconds with no browser and no estate: the draft contracts, data/coach.json against its contract and
 * against the dashboard it coaches (every lever, goal and starter), every sentence the scripts say, the wire schemas, the state against the evaluator's
 * values, the evaluator's determinism, the rules on a well-formed answer and on a wrong one, the estate reader on synthetic carriers, and every recorded
 * session (its contract; each turn's answer held at its scenario; each result recomputed and equal; each explanation held against it), and the panel's words
 * (data/panel.json against its contract; every word coach.js and review.js look up declared, every word declared looked up). Prints one line
 * per check and exits 1 on any finding. Nothing here asks the estate for anything.
 *
 *   node designs/sre-coach/scripts/check.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { DESIGN, coach, say, recordsOf, layer, evaluate, leverList, lookupOf, namesIn } from './evaluate.mjs';
import { contextOf, stateLookup } from './context.mjs';
import { contracts, contractFindings, wireSchema, WIRE_KEYWORDS, answerFindings, explanationFindings } from './rules.mjs';
import { readCarrier } from './estate.mjs';
import { canonical } from './record.mjs';

let failed = 0;
/** One check: its label, and the findings it made. @param {string} what @param {string[]} findings */
function report(what, findings) {
  if (!findings.length) { console.log(say('checkPass', { what })); return; }
  for (const finding of findings) { failed += 1; console.log(say('checkFail', { what, finding })); }
}

const { validators, schemas } = contracts();
const scripts = fs.readdirSync(path.join(DESIGN, 'scripts')).filter((n) => n.endsWith('.mjs')).sort();

// The contracts.
report(say('checkContracts'), Object.entries(schemas).flatMap(([n, s]) => (s.$id === `https://www.sidefx.io/designs/sre-coach/${n}.draft.json` ? [] : [`${n}: its $id is ${s.$id}`])));

// The panel's words: data/panel.json holds its contract and its example, every word the pages look up is declared, and every word declared is looked up.
{
  const panel = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/panel.json'), 'utf8'));
  /** @type {string[]} */
  const found = validators.panel(panel) ? [] : contractFindings(validators.panel.errors, 'data/panel.json');
  for (const [i, example] of (schemas.panel.examples ?? []).entries()) if (!validators.panel(example)) found.push(...contractFindings(validators.panel.errors, `panel example ${i}`));
  report(say('checkPanel'), found);
  const declared = Object.keys(panel.words ?? {});
  /** @type {Map<string, string>} */
  const used = new Map();
  for (const n of ['coach.js', 'review.js']) for (const m of fs.readFileSync(path.join(DESIGN, n), 'utf8').matchAll(/\bword\('([A-Za-z][A-Za-z0-9.-]*)'/g)) if (!used.has(m[1])) used.set(m[1], n);
  report(say('checkPanelWords'), [
    ...[...used].filter(([k]) => !declared.includes(k)).map(([k, n]) => `${k} is looked up by ${n} and declared nowhere in data/panel.json`),
    ...declared.filter((k) => !used.has(k)).map((k) => `${k} is declared in data/panel.json and no page looks it up`),
  ]);
}

// The coach, against its contract and the dashboard.
const c = coach();
report(say('checkCoach'), validators.coach(c) ? [] : contractFindings(validators.coach.errors, 'data/coach.json'));
const L = layer();
report(say('checkLayer', { workspace: c.workspace }), [...L.found, ...(L.workspaces[c.workspace] ? [] : [`${c.design} has no workspace ${c.workspace}`])]);
const rec = recordsOf('');
report(say('checkLevers'), [
  ...Object.keys(c.levers.inputs).filter((n) => !rec.controls.some((/** @type {any} */ k) => k.name === n)).map((n) => `${n} is named a lever and is no input of ${c.workspace}`),
  ...rec.controls.filter((/** @type {any} */ k) => !(k.name in c.levers.inputs)).map((/** @type {any} */ k) => `the input ${k.name} has no role`),
  ...Object.values(/** @type {Record<string, any>} */ (rec.decisions)).filter((d) => d.configurable).length ? [] : ['no decision of the dashboard can be configured'],
]);
report(say('checkGoals'), Object.entries(c.goals).flatMap(([n, g]) => [
  ...[g.value, ...g.parts].filter((v) => !(v in rec.facts)).map((v) => `goal ${n}: ${v} is no value the dashboard computes`),
  ...(g.target <= g.max ? [] : [`goal ${n}: its target ${g.target} is over its maximum ${g.max}`]),
  ...g.holds.filter((r) => !(r in c.roles)).map((r) => `goal ${n}: it holds ${r}, which is no role`),
]));
const fills = new Set([...c.fills, ...Object.keys(rec.facts)]);
report(say('checkStarters'), c.starters.flatMap((/** @type {any} */ s) => [...namesIn(`${s.label} ${s.ask}`)].filter((n) => !fills.has(n)).map((n) => `starter ${s.id}: {${n}} is not one the panel fills`)));

// Every sentence the scripts say.
{
  const text = scripts.map((n) => fs.readFileSync(path.join(DESIGN, 'scripts', n), 'utf8')).join('\n');
  const declared = Object.keys(c.words);
  const said = [...text.matchAll(/\bsay\('([A-Za-z]+)'/g)].map((m) => m[1]);
  report(say('checkWords'), [
    ...[...new Set(said)].filter((k) => !declared.includes(k)).map((k) => `${k} is said and is declared nowhere in data/coach.json`),
    ...declared.filter((k) => !text.includes(`'${k}'`)).map((k) => `${k} is declared and no script says it`),
  ]);
}

// The wire schemas: only the keywords a provider takes, and each contract's example holds under the draft and the wire.
{
  /** @type {string[]} */
  const found = [];
  const { ajv } = contracts();
  /** @param {any} s @param {string} at */
  const walk = (s, at) => {
    if (Array.isArray(s)) { s.forEach((x, i) => walk(x, `${at}/${i}`)); return; }
    if (!s || typeof s !== 'object') return;
    for (const [k, v] of Object.entries(s)) {
      if (!WIRE_KEYWORDS.includes(k)) found.push(`${at}: ${k} is no keyword a provider takes`);
      if (k === 'properties') for (const [p, x] of Object.entries(v)) walk(x, `${at}/${p}`); else if (k === 'items' || k === 'additionalProperties') walk(v, `${at}/${k}`);
    }
  };
  for (const n of ['answer', 'explanation']) {
    const wire = wireSchema(n);
    walk(wire, n);
    const valid = ajv.compile(wire);
    for (const [i, example] of (schemas[n].examples ?? []).entries()) {
      if (!validators[n](example)) found.push(...contractFindings(validators[n].errors, `${n} example ${i}`));
      if (!valid(example)) found.push(...contractFindings(valid.errors, `${n} example ${i} under the wire schema`));
    }
    if (!(schemas[n].examples ?? []).length) found.push(`${n}: the contract carries no example`);
  }
  report(say('checkWire'), found);
}

// The state at the dashboard's defaults, and the harness's rules on it.
const scenario = '';
const state = contextOf({ scenario, question: '' });
{
  const was = lookupOf(rec), now = stateLookup(state);
  /** @type {string[]} */
  const found = [];
  for (const [k, v] of now) if (!was.has(k) || was.get(k) !== v) found.push(`${k} is ${v} in the state and ${was.get(k)} in the evaluator`);
  for (const k of was.keys()) if (!now.has(k)) found.push(`${k} is in the evaluator and not in the state`);
  report(say('checkState', { bytes: Buffer.byteLength(JSON.stringify(state)) }), found);
}

// The evaluator on changes made from the state itself: a decision moved to another candidate, and a lever the goal holds.
{
  const g = c.goals[state.goal.name];
  const levers = leverList(rec);
  const decision = levers.find((l) => l.candidates && l.role === 'control');
  const held = levers.find((l) => g.holds.includes(l.role) && l.value !== undefined);
  /** @type {string[]} */
  const found = [];
  if (!decision) found.push('the dashboard has no decision to move');
  else {
    const to = decision.candidates.find((/** @type {any} */ o) => o.id !== decision.pick).id;
    const proposal = { hypothesis: 'h', evidence: [{ name: state.goal.name, value: state.goal.now, why: 'w' }], changes: [{ lever: decision.name, to }], expected: [{ name: state.goal.name, direction: 'same', why: 'w' }], success: [{ holds: `{${state.goal.name}} >= 0`, words: 'w' }], assumptions: [] };
    const a = evaluate({ scenario, proposal }), b = evaluate({ scenario, proposal });
    if (canonical(a) !== canonical(b)) found.push('two runs of the same proposal at the same scenario gave different results');
    if (!validators.result(a)) found.push(...contractFindings(validators.result.errors, 'the result'));
    else if (!a.accepted) found.push(...a.findings);
  }
  if (!held) found.push('the dashboard has no lever the goal holds');
  else {
    const r = evaluate({ scenario, proposal: { hypothesis: 'h', evidence: [], changes: [{ lever: held.name, to: held.value }], expected: [], success: [], assumptions: [] } });
    if (r.accepted) found.push(`a change to ${held.name}, which the goal holds, was not refused`);
    else if (!validators.result(r)) found.push(...contractFindings(validators.result.errors, 'the refusal'));
  }
  report(say('checkEvaluator'), found);

  // The rules: an answer built from the state holds; the same answer with a wrong number, an unknown name and a held lever does not.
  /** @type {string[]} */
  const ruled = [];
  if (decision) {
    const to = decision.candidates.find((/** @type {any} */ o) => o.id !== decision.pick).id;
    const answer = { notice: { text: 't', refs: [state.goal.name] }, try: { text: 't' }, watch: { text: 't' }, proposal: { hypothesis: 'h', evidence: [{ name: state.goal.name, value: state.goal.now, why: 'w' }], changes: [{ lever: decision.name, to }], expected: [{ name: state.goal.name, direction: 'up', why: 'w' }], success: [{ holds: `{${state.goal.name}} >= ${state.goal.target}`, words: 'w' }], assumptions: [] } };
    for (const f of answerFindings(answer, state)) ruled.push(`a well-formed answer was refused: ${f}`);
    /** @type {any} */
    const wrong = JSON.parse(JSON.stringify(answer));
    wrong.proposal.evidence[0].value = state.goal.now + 1;
    wrong.proposal.expected[0].name = 'nothing-is-named-this';
    if (held) wrong.proposal.changes.push({ lever: held.name, to: held.value });
    const said = answerFindings(wrong, state);
    if (said.length < (held ? 3 : 2)) ruled.push(`a wrong answer drew only ${said.length} findings`);
    if (!answerFindings({ notice: answer.notice }, state).length) ruled.push('an answer without a try and a watch was not refused');
  }
  report(say('checkRules'), ruled);
}

// The estate reader on synthetic carriers.
{
  const e = c.model.evidence;
  /** @param {string} disposition @param {string} request */
  const carrier = (disposition, request, text = '{}') => ({ carrierType: e.carrier, requestId: request, disposition, resolvedProvider: 'p', resolvedModel: 'm', usage: { inputTokens: 3, outputTokens: 4 }, normalizedResponse: { text } });
  /** @type {[string, any, string][]} */
  const cases = [
    ['output', { wrapped: JSON.stringify(carrier(e.success, 'r')) }, 'r'],
    // What the model wrote is read even when the estate's own format check refused it; the harness's findings say what is wrong (first live run).
    ['output', carrier('RESPONSE_FORMAT_NOT_SATISFIED', 'r'), 'r'],
    ['unavailable', carrier(e.unavailable[0], 'r'), 'r'],
    ['invalid', carrier(e.success, 'other'), 'r'],
    ['failed', carrier('SOMETHING_ELSE', 'r', ''), 'r'],
    ['invalid', { nothing: true }, 'r'],
  ];
  report(say('checkEstate'), cases.flatMap(([state, outcome, request]) => { const got = readCarrier(outcome, request).state; return got === state ? [] : [`a ${state} carrier was read as ${got}`]; }));
}

// The scripts themselves.
report(say('checkScripts'), scripts.flatMap((n) => {
  const t = fs.readFileSync(path.join(DESIGN, 'scripts', n), 'utf8');
  return [...(t.startsWith('// @ts-check') ? [] : [`${n} does not start with // @ts-check`]), ...(/\n \*   (node designs\/sre-coach\/scripts\/|import )/.test(t) ? [] : [`${n} has no usage in its header`])];
}));

// Every recorded session.
const dir = path.join(DESIGN, 'data/sessions');
const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((n) => n.endsWith('.json')).sort() : [];
if (!files.length) console.log(say('checkNoSessions'));
for (const f of files) {
  const s = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  report(say('checkSession', { id: s.id ?? f }), [...(validators.session(s) ? [] : contractFindings(validators.session.errors, f)), ...(s.id === path.basename(f, '.json') ? [] : [`${f}: its id is ${s.id}, not its file's name`])]);
  if (!Array.isArray(s.turns)) continue;
  for (const t of s.turns) {
    const turn = { id: s.id, n: t.n };
    if (t.answer) {
      const st = contextOf({ scenario: t.scenario, goal: s.goal, question: t.ask, metric: t.metric });
      report(say('checkAnswer', turn), answerFindings(t.answer, st));
      if (t.answer.proposal) {
        const again = evaluate({ scenario: t.scenario, proposal: t.answer.proposal, goal: s.goal });
        report(say('checkResult', turn), t.result && canonical(JSON.parse(JSON.stringify(again))) === canonical(t.result) ? [] : [`the recorded result differs from the one the evaluator gives now`]);
        if (t.explanation) report(say('checkExplanation', turn), explanationFindings(t.explanation, again));
      }
    }
  }
}

console.log(failed ? say('checkDoneFound', { count: failed }) : say('checkDoneHolds'));
process.exit(failed ? 1 : 0);
