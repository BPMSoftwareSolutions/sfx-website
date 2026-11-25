// @ts-check
/**
 * The evaluator of the SRE coach (designs/sre-coach): the application's half of an experiment. It validates a proposal's changes against the
 * dashboard's levers, runs the baseline and the experiment on the dashboard's own records (the same workload, the same rules), and says what moved,
 * whether each expected effect and each success criterion held, and where the goal went. Pure and deterministic: the same inputs give the same JSON.
 * Every word it says is a template of data/coach.json.
 *
 *   node designs/sre-coach/scripts/evaluate.mjs <proposal.json> [--scenario "<query>"] [--goal health:90] [--json]
 *       <proposal.json> is a proposal, or an answer that carries one. The scenario is a query like stores=682&batches=3&peak=35&reads=84&range=h6
 *       (default: the inputs' defaults). Prints a short reading of the result, or the whole result with --json. Exits 1 when the proposal is refused.
 *
 *   import { evaluate, recordsOf, leverList, lookupOf, validateChanges, say, coach } from './evaluate.mjs';
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLayer } from '../../workspace-layer/scripts/layer.mjs';
import { renderWorkspace } from '../../workspace-layer/scripts/render.mjs';
import { evaluate as formulaValue, truthy } from '../../workspace-layer/scripts/math.mjs';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '..', '..');

/** @type {any} */
let declared;
/** The coach as data (data/coach.json), read once. @returns {any} */
export function coach() { declared ??= JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/coach.json'), 'utf8')); return declared; }

/** A word of the coach, its {placeholders} filled; a word that is not declared, or a placeholder not given, is an error of the harness. @param {string} key @param {Record<string, unknown>} [values] */
export function say(key, values = {}) {
  const t = coach().words?.[key];
  if (typeof t !== 'string') throw new Error(`data/coach.json words has no ${key}`);
  return t.replace(/\{([A-Za-z][A-Za-z0-9-]*)\}/g, (_m, k) => { if (!(k in values)) throw new Error(`words.${key} needs {${k}}`); return String(values[k]); });
}

/** @type {any} */
let layered;
/** The dashboard's design layer (its root is the design the coach names), loaded once. @returns {any} */
export function layer() { layered ??= loadLayer(path.join(ROOT, 'designs', coach().design)); return layered; }

/** A number rounded to the digits it is shown with. @param {number} v @param {number} [digits] */
export const round = (v, digits = 0) => Number(v.toFixed(digits));
/** How many decimals a number is written with. @param {number} v */
export const decimalsOf = (v) => (String(v).split('.')[1] ?? '').length;
/** A query, as the object the dashboard reads. @param {string | Record<string, string>} q @returns {Record<string, string>} */
const given = (q) => (typeof q === 'string' ? Object.fromEntries(new URLSearchParams(q)) : { ...q });

/**
 * The dashboard's own records at a query: the situation as set, every control, decision, fact, signal and the impact, and what the render found.
 * @param {string | Record<string, string>} query
 */
export function recordsOf(query) {
  const r = renderWorkspace(layer(), coach().workspace, { inputs: given(query), recordsOnly: true });
  return { values: r.values, query: r.query, findings: /** @type {string[]} */ (r.findings), impact: r.impact, ...r.data };
}

/** @typedef {ReturnType<typeof recordsOf>} Records */

/** @param {string} role */
export const roleWord = (role) => String(coach().roles[role]?.word ?? role).toLowerCase();

/**
 * Every lever of the dashboard, as the state shows it to the model: each input with its role and its range or options, each configurable decision
 * with its pick, the suggestion and its candidates.
 * @param {Records} rec @returns {any[]}
 */
export function leverList(rec) {
  const c = coach();
  /** @type {any[]} */
  const out = [];
  for (const k of rec.controls) {
    const role = c.levers.inputs[k.name];
    const about = role === 'control' ? k.about : undefined;
    if (k.kind === 'number') out.push({ name: k.name, label: k.label, role, value: k.value, unit: k.unit, min: k.min, max: k.max, step: k.step, about });
    else if (k.kind === 'switch') out.push({ name: k.name, label: k.label, role, value: k.value ? 'on' : 'off', options: ['on', 'off'], about });
    else out.push({ name: k.name, label: k.label, role, value: k.value, options: k.options.map((/** @type {any} */ o) => o.id), about });
  }
  for (const d of Object.values(/** @type {Record<string, any>} */ (rec.decisions))) {
    if (!d.configurable) continue;
    out.push({ name: d.name, label: d.label, role: c.levers.decisions, pick: d.pick, suggested: d.suggested, candidates: d.candidates.map((/** @type {any} */ o) => ({ id: o.id, title: titleOf(o.id) })) });
  }
  return JSON.parse(JSON.stringify(out));
}

/** A candidate's title, from the catalogs of choices the layer holds. @param {string} id */
function titleOf(id) { return Object.values(/** @type {Record<string, any>} */ (layer().choices)).map((c) => c.candidates?.[id]?.title).find(Boolean) ?? id; }

/** The signals the configuration emits now (a signal it does not emit is declared and has no record). @param {Records} rec @returns {[string, any][]} */
export const liveSignals = (rec) => Object.entries(/** @type {Record<string, any>} */ (rec.signals)).filter(([, s]) => s);

/** The stats of a signal the state shows, and a formula may name as {<signal>-<stat>}. */
export const STATS = ['now', 'p95', 'mean', 'max'];

/**
 * Every name a formula or a piece of evidence may use, with its value as the learner sees it: each input's value, each decision's pick, each fact
 * rounded to its digits, and each signal's now, p95, mean and max as <signal>-<stat> (a signal's bare name is also the name of a fact, so it is no key).
 * @param {Records} rec @returns {Map<string, number | string>}
 */
export function lookupOf(rec) {
  /** @type {Map<string, number | string>} */
  const m = new Map();
  for (const l of leverList(rec)) m.set(l.name, l.pick ?? l.value);
  for (const f of Object.values(/** @type {Record<string, any>} */ (rec.facts))) if (!m.has(f.name)) m.set(f.name, round(f.value, f.digits ?? 0));
  for (const [name, s] of liveSignals(rec)) for (const k of STATS) if (!m.has(`${name}-${k}`)) m.set(`${name}-${k}`, round(s[k], s.digits ?? 0));
  return m;
}

/** What a lever may take, in words. @param {any} l */
export function permittedOf(l) {
  if (l.candidates) return say('permittedOptions', { options: l.candidates.map((/** @type {any} */ o) => o.id).join(', ') });
  if (l.options) return say('permittedOptions', { options: l.options.join(', ') });
  return say('permittedNumber', { min: l.min, max: l.max, unit: l.unit ? ` ${l.unit}` : '', step: l.step });
}

/**
 * The findings of a list of changes against the levers, each a sentence: the lever names nothing the dashboard has; the goal holds its role; the role
 * is no engineering control; the value is not one the lever takes; it is the value it has; the lever is named twice. None means every change can run.
 * @param {{ lever: string, to: number | string }[]} changes @param {any[]} levers as leverList gives them, or the state shows them @param {string[]} holds the roles the goal holds
 * @returns {string[]}
 */
export function validateChanges(changes, levers, holds) {
  const by = new Map(levers.map((l) => [l.name, l]));
  /** @type {Set<string>} */
  const seen = new Set();
  /** @type {string[]} */
  const out = [];
  for (const c of changes) {
    const l = by.get(c.lever);
    if (!l) { out.push(say('noLever', { lever: c.lever })); continue; }
    if (seen.has(c.lever)) { out.push(say('twice', { label: l.label })); continue; }
    seen.add(c.lever);
    if (l.role !== 'control') { out.push(say(holds.includes(l.role) ? 'held' : 'notControl', { label: l.label, role: roleWord(l.role) })); continue; }
    const now = l.pick ?? l.value;
    const ids = l.candidates ? l.candidates.map((/** @type {any} */ o) => o.id) : l.options;
    const takes = ids
      ? ids.includes(c.to)
      : typeof c.to === 'number' && Number.isFinite(c.to) && c.to >= l.min && c.to <= l.max && Math.abs(c.to / l.step - Math.round(c.to / l.step)) < 1e-9;
    if (!takes) out.push(say('notPermitted', { label: l.label, permitted: permittedOf(l), to: c.to }));
    else if (c.to === now) out.push(say('already', { label: l.label, value: now }));
  }
  return out;
}

/**
 * The query a change set leads to: the scenario with each change laid over it (an input by its name, a decision as choose-<decision>), the order kept.
 * @param {string | Record<string, string>} scenario @param {{ lever: string, to: number | string }[]} changes @param {any[]} levers
 */
export function queryOf(scenario, changes, levers) {
  const q = new Map(Object.entries(given(scenario)));
  for (const c of changes) q.set(levers.find((l) => l.name === c.lever)?.candidates ? `choose-${c.lever}` : c.lever, String(c.to));
  return new URLSearchParams([...q]).toString();
}

/** The names a formula says, in braces. @param {string} f @returns {string[]} */
export const namesIn = (f) => [...new Set([...f.matchAll(/\{([a-z][a-z0-9-]*)\}/g)].map((m) => m[1]))];

/**
 * The result of a proposal at a scenario (designs/sre-coach/contracts/result.draft.schema.json).
 * @param {{ scenario: string | Record<string, string>, proposal: any, goal?: { name: string, target?: number } }} o
 */
export function evaluate({ scenario, proposal, goal }) {
  const c = coach();
  const g = c.goals[goal?.name ?? Object.keys(c.goals)[0]];
  const goalName = goal?.name ?? Object.keys(c.goals)[0];
  const target = goal?.target ?? g.target;
  const before = recordsOf(scenario);
  const base = new URLSearchParams(given(scenario)).toString();
  const levers = leverList(before);
  const refused = validateChanges(proposal.changes, levers, g.holds);
  if (refused.length) return { accepted: false, scenario: base, findings: refused };
  const experiment = queryOf(scenario, proposal.changes, levers);
  const after = recordsOf(experiment);
  const was = lookupOf(before), now = lookupOf(after);
  /** @type {string[]} */
  const findings = [...new Set(after.findings)].map((f) => say('renderFinding', { finding: f }));

  const changes = proposal.changes.map((/** @type {any} */ ch) => { const l = /** @type {any} */ (levers.find((x) => x.name === ch.lever)); return { lever: ch.lever, label: l.label, role: l.role, from: l.pick ?? l.value, to: ch.to }; });

  /** @type {any[]} */
  const values = [];
  for (const name of new Set([...Object.keys(before.facts), ...Object.keys(after.facts)])) {
    const f = before.facts[name] ?? after.facts[name], d = f.digits ?? 0;
    const a = before.facts[name] ? round(before.facts[name].value, d) : null, b = after.facts[name] ? round(after.facts[name].value, d) : null;
    if (a !== b) values.push({ name, label: f.label, unit: f.unit, before: a, after: b, delta: a === null || b === null ? null : round(b - a, d) });
  }

  /** @param {Records} rec @param {string} name */
  const statsOf = (rec, name) => { const s = rec.signals[name]; return s ? Object.fromEntries(STATS.map((k) => [k, round(s[k], s.digits ?? 0)])) : null; };
  /** @type {any[]} */
  const signals = [];
  for (const name of new Set([...Object.keys(before.signals), ...Object.keys(after.signals)])) {
    const a = statsOf(before, name), b = statsOf(after, name);
    if (JSON.stringify(a) !== JSON.stringify(b)) { const s = before.signals[name] ?? after.signals[name]; signals.push({ name, label: s.label, unit: s.unit, before: a, after: b }); }
  }

  const decisions = Object.values(/** @type {Record<string, any>} */ (after.decisions)).filter((d) => before.decisions[d.name] && before.decisions[d.name].pick !== d.pick).map((d) => ({ name: d.name, label: d.label, before: before.decisions[d.name].pick, after: d.pick }));

  const steps = (/** @type {Records} */ r) => /** @type {any[]} */ (r.remedies).map((x) => String(x.step));
  const stepsBefore = steps(before), stepsAfter = steps(after);
  const remedies = { added: stepsAfter.filter((s) => !stepsBefore.includes(s)), removed: stepsBefore.filter((s) => !stepsAfter.includes(s)) };
  const unsupported = { before: Number(before.derived['unsupported-assumptions'] ?? 0), after: Number(after.derived['unsupported-assumptions'] ?? 0) };

  const expected = proposal.expected.map((/** @type {any} */ e) => {
    const a = was.get(e.name) ?? null, b = now.get(e.name) ?? null;
    if (a === null || b === null) findings.push(say('expectedUnknown', { name: e.name }));
    const moved = a !== b;
    const held = a === null || b === null ? false : e.direction === 'same' ? !moved : typeof a === 'number' && typeof b === 'number' && (e.direction === 'up' ? b > a : b < a);
    return { name: e.name, direction: e.direction, before: a, after: b, moved, held };
  });

  const success = proposal.success.map((/** @type {any} */ s) => {
    /** @type {Record<string, number | string>} */
    const named = {};
    for (const n of namesIn(s.holds)) { const v = now.get(n); if (v !== undefined) named[n] = v; }
    let met = false;
    try { met = truthy(formulaValue(s.holds, (n) => now.get(n))); } catch (e) { findings.push(say('formulaFails', { holds: s.holds, why: /** @type {Error} */ (e).message })); }
    return { holds: s.holds, words: s.words, met, named };
  });

  // What each change did alone, when the experiment makes several: the scenario with that change only, read for every value the experiment moved,
  // so an explanation names the change that moved each value (the fourth live session credited the pods with what the timeout did; together the
  // changes may differ from their single effects, and the combined values above stay the result).
  const attribution = proposal.changes.length > 1 ? proposal.changes.map((/** @type {any} */ ch) => {
    const alone = lookupOf(recordsOf(queryOf(scenario, [ch], levers)));
    /** @type {Record<string, number>} */
    const moved = {};
    for (const v of values) { const x = alone.get(v.name); if (typeof v.before === 'number' && typeof x === 'number') moved[v.name] = round(x - v.before, Math.max(decimalsOf(v.before), decimalsOf(x))); }
    return { lever: ch.lever, moved };
  }) : undefined;

  const goalBefore = /** @type {number} */ (was.get(g.value)), goalAfter = /** @type {number} */ (now.get(g.value));
  return {
    accepted: true, scenario: base, experiment, findings, changes, values, signals, decisions, remedies, unsupported, expected, success,
    goal: { name: goalName, before: goalBefore, after: goalAfter, target, reached: goalAfter >= target }, ...(attribution ? { attribution } : {}),
  };
}

// The command line.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const flag = (/** @type {string} */ n) => { const i = args.indexOf(n); return i < 0 ? undefined : args[i + 1]; };
  const file = args.find((a, i) => !a.startsWith('--') && !['--scenario', '--goal'].includes(args[i - 1] ?? ''));
  if (!file) { console.error(say('evaluateUsage')); process.exit(2); }
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  const [gName, gTarget] = (flag('--goal') ?? '').split(':');
  const result = evaluate({ scenario: flag('--scenario') ?? '', proposal: doc.proposal ?? doc, goal: gName ? { name: gName, target: gTarget ? Number(gTarget) : undefined } : undefined });
  if (args.includes('--json')) console.log(JSON.stringify(result, null, 2));
  else console.log(readOut(result).join('\n'));
  process.exit(result.accepted ? 0 : 1);
}

/** A short reading of a result, in the coach's words. @param {any} r @returns {string[]} */
export function readOut(r) {
  if (!r.accepted) return [say('refused'), ...r.findings.map((/** @type {string} */ f) => `- ${f}`)];
  /** @type {string[]} */
  const out = [say('ran', { scenario: r.scenario, experiment: r.experiment })];
  for (const ch of r.changes) out.push(say('changed', { label: ch.label, from: ch.from, to: ch.to }));
  out.push(say('goalMoved', { goal: r.goal.name, before: r.goal.before, after: r.goal.after, target: r.goal.target, reached: r.goal.reached ? say('reached') : say('notReached') }));
  for (const s of r.success) out.push(say(s.met ? 'criterionMet' : 'criterionNotMet', { holds: s.holds }));
  for (const e of r.expected) out.push(say(e.held ? 'expectedHeld' : 'expectedNotHeld', { name: e.name, direction: e.direction, before: e.before, after: e.after }));
  out.push(say('movedCount', { values: r.values.length, signals: r.signals.length }));
  for (const f of r.findings) out.push(`- ${f}`);
  return out;
}
