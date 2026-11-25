// @ts-check
/**
 * The state the coach's model is given (designs/sre-coach), built from the dashboard's own records at a scenario: the goal and what it holds
 * constant, every lever with its role and what it may take, the score's formula and parts, every value and signal as the learner sees it, which
 * levers reach which parts, the assumptions that do not hold, the experiments already run, the question and the metric picked. Numbers are rounded
 * to the digits the dashboard shows, so the model can quote them exactly and the harness can hold what it quotes.
 *
 *   node designs/sre-coach/scripts/context.mjs "<query>" [--goal health:90] [--ask "<words>"] [--metric <name>]
 *       prints the state's size in bytes and, with --json, the state itself.
 *
 *   import { contextOf, stateLookup, namesOf } from './context.mjs';
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { coach, recordsOf, leverList, liveSignals, round, STATS, say } from './evaluate.mjs';

/**
 * @param {{ scenario: string | Record<string, string>, goal?: { name: string, target?: number }, history?: any[], question: string, metric?: string }} o
 * @returns {Record<string, any>}
 */
export function contextOf({ scenario, goal, history = [], question, metric }) {
  const c = coach();
  const rec = recordsOf(scenario);
  const goalName = goal?.name ?? Object.keys(c.goals)[0];
  const g = c.goals[goalName];
  const facts = /** @type {Record<string, any>} */ (rec.facts);
  const fact = (/** @type {string} */ n) => facts[n];
  const shown = (/** @type {string} */ n) => round(fact(n).value, fact(n).digits ?? 0);
  const levers = leverList(rec);

  /** @type {Record<string, any>} */
  const state = {
    goal: { name: goalName, label: fact(g.value).label, now: shown(g.value), target: goal?.target ?? g.target, max: g.max, holds: g.holds },
    roles: Object.fromEntries(Object.entries(c.roles).map(([id, r]) => [id, /** @type {any} */ (r).about])),
    levers,
    score: { formula: fact(g.value).formula, parts: g.parts.map((/** @type {string} */ p) => ({ name: p, label: fact(p).label, value: shown(p), formula: fact(p).formula })) },
    values: Object.values(facts).map((f) => ({ name: f.name, label: f.label, value: round(f.value, f.digits ?? 0), unit: f.unit, ...(f.basis === 'calculated' ? {} : { basis: f.basis }) })),
    signals: liveSignals(rec).map(([name, s]) => ({ name, ...(plain(name) === plain(s.label) ? {} : { label: s.label }), unit: s.unit, ...Object.fromEntries(STATS.map((k) => [k, round(s[k], s.digits ?? 0)])) })),
    reaches: reachesOf(rec, levers, g.parts),
    leverage: leverageOf(scenario, levers, g),
    unsupported: Object.fromEntries(Object.values(/** @type {Record<string, any>} */ (rec.decisions)).filter((d) => d['unsupported-list']?.length).map((d) => [d.name, d['unsupported-list'].map((/** @type {any} */ u) => u.words)])),
    history,
    question,
  };
  if (metric) {
    const f = fact(metric);
    if (f) state.metric = { name: metric, label: f.label, value: round(f.value, f.digits ?? 0), unit: f.unit, formula: f.formula };
    else { const s = /** @type {Record<string, any>} */ (rec.signals)[metric]; if (s) state.metric = { name: metric, label: s.label, unit: s.unit, ...Object.fromEntries(STATS.map((k) => [k, round(s[k], s.digits ?? 0)])) }; }
  }
  return JSON.parse(JSON.stringify(state));
}

/** A label as a name would be written. @param {string} t */
const plain = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-');

/**
 * What each control would do from here, one at a time, as the evaluator computes it: the goal and its parts with that lever alone set to each value it
 * may take (every candidate of a decision; a number at its least, its most, its value now and a few points between, on its step). It is the strongest
 * evidence the coach has for which experiment to propose; a combined change may differ, and only the evaluated experiment shows it. Added after the
 * third live turn proposed lowering the pod floor to raise saturation, which the formulas forbid (designs/sre-coach/README.md, the live runs).
 * @param {string | Record<string, string>} scenario @param {any[]} levers @param {{ value: string, parts: string[] }} g
 */
function leverageOf(scenario, levers, g) {
  const base = typeof scenario === 'string' ? Object.fromEntries(new URLSearchParams(scenario)) : { ...scenario };
  const shown = (/** @type {Record<string, any>} */ f, /** @type {string} */ n) => round(f[n].value, f[n].digits ?? 0);
  return levers.filter((l) => l.role === 'control').map((l) => {
    const decision = Array.isArray(l.candidates);
    const values = decision ? l.candidates.map((/** @type {any} */ c) => c.id) : Array.isArray(l.options) ? l.options : pointsOf(l);
    const rows = values.map((/** @type {string | number} */ v) => {
      const f = /** @type {Record<string, any>} */ (recordsOf({ ...base, [decision ? `choose-${l.name}` : l.name]: String(v) }).facts);
      return { to: v, [g.value]: shown(f, g.value), ...Object.fromEntries(g.parts.map((p) => [p, shown(f, p)])) };
    });
    return { lever: l.name, now: l.pick ?? l.value, rows };
  });
}

/** A number lever's points: its least, its most, its value now and four between, each on its step. @param {any} l @returns {number[]} */
function pointsOf(l) {
  const step = l.step ?? 1, set = new Set([l.min, l.max, l.value]);
  for (let i = 1; i < 5; i += 1) set.add(Math.round((l.min + ((l.max - l.min) * i) / 5) / step) * step);
  return [...set].filter((v) => v >= l.min && v <= l.max).sort((a, b) => a - b);
}

/**
 * For every control lever, what it reaches, from the dashboard's impact map: the score's parts, the math between them, the signals; what it reaches only
 * through something else (a sampling step, a guard) stands apart, as related.
 * @param {ReturnType<typeof recordsOf>} rec @param {any[]} levers @param {string[]} parts
 */
function reachesOf(rec, levers, parts) {
  /** @type {Record<string, any>} */
  const out = {};
  const impact = /** @type {any} */ (rec.impact);
  for (const l of levers) {
    if (l.role !== 'control') continue;
    const entry = (l.candidates ? impact.decisions : impact.inputs).find((/** @type {any} */ e) => e.name === l.name);
    if (!entry) continue;
    /** @type {any[]} */
    const reached = [...(entry.configuration ?? []), ...(entry.derived ?? []), ...(entry.signals ?? [])].filter((x) => x.kind !== 'decision' && x.kind !== 'view');
    const direct = reached.filter((x) => !x.related), related = reached.filter((x) => x.related);
    out[l.name] = {
      parts: direct.filter((x) => parts.includes(x.name)).map((x) => x.name),
      values: direct.filter((x) => x.kind === 'math').map((x) => x.name),
      signals: direct.filter((x) => x.kind === 'signal').map((x) => x.name),
      related: related.map((x) => x.name),
    };
  }
  return out;
}

/**
 * Every name a piece of the model's answer may rely on, with its value as the state gives it: each lever's value or pick, each value, and each signal's
 * <signal>-<stat>. The same names, with the same values, as the evaluator's lookup at the same scenario (check.mjs holds that).
 * @param {Record<string, any>} state @returns {Map<string, number | string>}
 */
export function stateLookup(state) {
  /** @type {Map<string, number | string>} */
  const m = new Map();
  for (const l of state.levers) m.set(l.name, l.pick ?? l.value);
  for (const v of state.values) if (!m.has(v.name)) m.set(v.name, v.value);
  for (const s of state.signals) for (const k of STATS) if (!m.has(`${s.name}-${k}`)) m.set(`${s.name}-${k}`, s[k]);
  return m;
}

/** Every name the state mentions: its lookup's, and each signal by its bare name (a reference to the signal). @param {Record<string, any>} state @returns {Set<string>} */
export function namesOf(state) {
  const n = new Set(stateLookup(state).keys());
  for (const s of state.signals) n.add(s.name);
  return n;
}

// The command line.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const flag = (/** @type {string} */ n) => { const i = args.indexOf(n); return i < 0 ? undefined : args[i + 1]; };
  const [gName, gTarget] = (flag('--goal') ?? '').split(':');
  const state = contextOf({ scenario: args.find((a, i) => !a.startsWith('--') && !['--goal', '--ask', '--metric'].includes(args[i - 1] ?? '')) ?? '', goal: gName ? { name: gName, target: gTarget ? Number(gTarget) : undefined } : undefined, question: flag('--ask') ?? '', metric: flag('--metric') });
  const text = JSON.stringify(state);
  if (args.includes('--json')) console.log(text);
  else console.log(say('stateSize', { bytes: Buffer.byteLength(text), levers: state.levers.length, values: state.values.length, signals: state.signals.length }));
}
