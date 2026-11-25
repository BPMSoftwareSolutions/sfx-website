// @ts-check
/**
 * The workspace coach's engine (designs/sre-coach, the build of it): the application's half of a coached experiment, generic over a coach declaration
 * (src/content/workspaces/coaches/<workspace>.json) and the coach policy's words (src/policy/workspace-coach.json), neither of which it knows by name.
 * It reads the workspace's own records at a scenario (the same render the page draws), and gives four things, pure and deterministic:
 *   state     what the model is given: the goal and what it holds constant, every lever with its role and what it may take, the score's formula and
 *             parts, every value and signal as the learner sees it, which levers reach which parts, what each control alone would make of the goal
 *             (the leverage), the assumptions that do not hold, the experiments already run, the question and the metric picked.
 *   evaluate  a proposal at a scenario: its changes validated against the levers, the baseline and the experiment run on the same workload, what
 *             moved, whether each expected effect and each success criterion held, where the goal went, and, when several changes were made, what each
 *             did alone (the attribution).
 *   answerFindings, explanationFindings  what is wrong with the model's answer, and with its explanation of a result: each finding a sentence the
 *             model can act on, every sentence a word of the policy.
 *   wire      the schema a model is asked under: a contract with its references written in place and every keyword a provider may refuse left out.
 * Nothing is stored here, and no word is written here: a result is recomputed from the scenario and the proposal whenever it is drawn.
 *
 *   import { createCoach, wireSchema } from './coach.js';
 *   const coach = createCoach({ L: workspaceLayer, workspace, coach: coaches.get(workspace), policy, validators });
 *   validators: { answer, explanation } are the generated validators of the answer and explanation contracts (functions with `.errors`), and
 *   { schemas: { answer, proposal, explanation } } are those contracts' own documents, which `wire` is built from.
 */
import { renderWorkspace } from './render.js';
import { evaluate as formulaValue, truthy } from './math.js';

/** The stats of a signal the state shows, and a formula may name as {<signal>-<stat>}: the fields of a signal's record. */
export const STATS = ['now', 'p95', 'mean', 'max'];

/** A turn of the event loop given back, so a long piece of work (the leverage's renders) never holds the server's other requests. */
const yieldTurn = () => new Promise((resolve) => setImmediate(resolve));

/** A number rounded to the digits it is shown with. @param {number} v @param {number} [digits] */
export const round = (v, digits = 0) => Number(v.toFixed(digits));
/** How many decimals a number is written with. @param {number} v */
export const decimalsOf = (v) => (String(v).split('.')[1] ?? '').length;
/** The names a formula says, in braces. @param {string} f @returns {string[]} */
export const namesIn = (f) => [...new Set([...f.matchAll(/\{([a-z][a-z0-9-]*)\}/g)].map((m) => m[1]))];
/** A query, as the object the workspace reads. @param {string | Record<string, string>} q @returns {Record<string, string>} */
const given = (q) => (typeof q === 'string' ? Object.fromEntries(new URLSearchParams(q)) : { ...q });
/** A label as a name would be written. @param {string} t */
const plain = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-');

/**
 * The schema a model is asked under: a contract with its references written in place and every keyword the provider does not take left out (the
 * policy's model.wireKeywords). The harness still holds the answer to the whole contract. Pure.
 * @param {any} schema the contract @param {Record<string, any>} schemas every contract it may refer to, by name, each carrying its $id
 * @param {string[]} keywords the keywords the provider takes
 * @returns {any}
 */
export function wireSchema(schema, schemas, keywords) {
  const byId = Object.fromEntries(Object.values(schemas).map((s) => [s.$id, s]));
  /** @param {any} s @returns {any} */
  const walk = (s) => {
    if (s && typeof s === 'object' && s.$ref) return walk(byId[s.$ref]);
    if (Array.isArray(s)) return s.map(walk);
    if (!s || typeof s !== 'object') return s;
    /** @type {Record<string, any>} */
    const out = {};
    for (const k of keywords) {
      if (!(k in s)) continue;
      out[k] = k === 'properties' ? Object.fromEntries(Object.entries(s[k]).map(([p, v]) => [p, walk(v)])) : k === 'items' || k === 'additionalProperties' ? walk(s[k]) : s[k];
    }
    return out;
  };
  return walk(schema);
}

/**
 * @typedef {{ name: string, label: string, role: string, value?: any, unit?: string, min?: number, max?: number, step?: number, options?: string[], pick?: string,
 *   suggested?: string, candidates?: { id: string, title: string }[], about?: string }} Lever
 * @typedef {{ lever: string, to: number | string }} Change
 * @typedef {{ name: string, target?: number }} GoalAsk
 * @typedef {import('./bindings.js').Layer} Layer
 */

/**
 * @param {{ L: Layer, workspace: string, coach: any, policy: any, validators: any }} o
 */
export function createCoach({ L, workspace, coach, policy, validators }) {
  const schemas = validators.schemas;
  const keywords = /** @type {string[]} */ (policy.model.wireKeywords);
  const wires = { answer: wireSchema(schemas.answer, schemas, keywords), explanation: wireSchema(schemas.explanation, schemas, keywords) };

  /** A word of the policy, its {placeholders} filled; a word that is not declared, or a placeholder not given, is an error of the harness. @param {string} key @param {Record<string, unknown>} [values] */
  const say = (key, values = {}) => {
    const t = policy.words?.[key];
    if (typeof t !== 'string') throw new Error(`workspace-coach policy words has no ${key}`);
    return t.replace(/\{([A-Za-z][A-Za-z0-9-]*)\}/g, (_m, k) => { if (!(k in values)) throw new Error(`words.${key} needs {${k}}`); return String(values[k]); });
  };
  /** @param {string} role */
  const roleWord = (role) => String(policy.roles[role]?.word ?? role).toLowerCase();
  const firstGoal = () => Object.keys(coach.goals)[0];

  /**
   * The workspace's own records at a query: the situation as set, every control, decision, fact, signal and the impact, and what the render found.
   * @param {string | Record<string, string>} query
   */
  function recordsOf(query) {
    const r = renderWorkspace(L, workspace, { inputs: given(query), recordsOnly: true });
    return { values: r.values, query: r.query, findings: /** @type {string[]} */ (r.findings), impact: r.impact, ...r.data };
  }
  /** @typedef {ReturnType<typeof recordsOf>} Records */

  /** A candidate's title, from the catalogs of choices the layer holds. @param {string} id */
  const titleOf = (id) => Object.values(/** @type {Record<string, any>} */ (L.choices)).map((c) => c.candidates?.[id]?.title).find(Boolean) ?? id;

  /**
   * Every lever of the workspace, as the state shows it to the model: each input with its role and its range or options, each configurable decision
   * with its pick, the suggestion and its candidates.
   * @param {Records} rec @returns {Lever[]}
   */
  function leverList(rec) {
    /** @type {any[]} */
    const out = [];
    for (const k of rec.controls) {
      const role = coach.roles.inputs[k.name];
      const about = role === 'control' ? k.about : undefined;
      if (k.kind === 'number') out.push({ name: k.name, label: k.label, role, value: k.value, unit: k.unit, min: k.min, max: k.max, step: k.step, about });
      else if (k.kind === 'switch') out.push({ name: k.name, label: k.label, role, value: k.value ? 'on' : 'off', options: ['on', 'off'], about });
      else out.push({ name: k.name, label: k.label, role, value: k.value, options: k.options.map((/** @type {any} */ o) => o.id), about });
    }
    for (const d of Object.values(/** @type {Record<string, any>} */ (rec.decisions))) {
      if (!d.configurable) continue;
      out.push({ name: d.name, label: d.label, role: coach.roles.decisions, pick: d.pick, suggested: d.suggested, candidates: d.candidates.map((/** @type {any} */ o) => ({ id: o.id, title: titleOf(o.id) })) });
    }
    return JSON.parse(JSON.stringify(out));
  }

  /** The signals the configuration emits now (a signal it does not emit is declared and has no record). @param {Records} rec @returns {[string, any][]} */
  const liveSignals = (rec) => Object.entries(/** @type {Record<string, any>} */ (rec.signals)).filter(([, s]) => s);

  /**
   * Every name a formula or a piece of evidence may use, with its value as the learner sees it: each input's value, each decision's pick, each fact
   * rounded to its digits, and each signal's now, p95, mean and max as <signal>-<stat> (a signal's bare name is also the name of a fact, so it is no key).
   * @param {Records} rec @returns {Map<string, number | string>}
   */
  function lookupOf(rec) {
    /** @type {Map<string, number | string>} */
    const m = new Map();
    for (const l of leverList(rec)) m.set(l.name, l.pick ?? l.value);
    for (const f of Object.values(/** @type {Record<string, any>} */ (rec.facts))) if (!m.has(f.name)) m.set(f.name, round(f.value, f.digits ?? 0));
    for (const [name, s] of liveSignals(rec)) for (const k of STATS) if (!m.has(`${name}-${k}`)) m.set(`${name}-${k}`, round(s[k], s.digits ?? 0));
    return m;
  }

  /** What a lever may take, in words. @param {Lever} l */
  function permittedOf(l) {
    if (l.candidates) return say('permittedOptions', { options: l.candidates.map((o) => o.id).join(', ') });
    if (l.options) return say('permittedOptions', { options: l.options.join(', ') });
    return say('permittedNumber', { min: l.min, max: l.max, unit: l.unit ? ` ${l.unit}` : '', step: l.step });
  }

  /**
   * The findings of a list of changes against the levers, each a sentence: the lever names nothing the workspace has; the goal holds its role; the role
   * is no engineering control; the value is not one the lever takes; it is the value it has; the lever is named twice. None means every change can run.
   * @param {Change[]} changes @param {Lever[]} levers as leverList gives them, or the state shows them @param {string[]} holds the roles the goal holds
   * @returns {string[]}
   */
  function validateChanges(changes, levers, holds) {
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
      const ids = l.candidates ? l.candidates.map((o) => o.id) : l.options;
      const takes = ids
        ? /** @type {any[]} */ (ids).includes(c.to)
        : typeof c.to === 'number' && Number.isFinite(c.to) && c.to >= /** @type {number} */ (l.min) && c.to <= /** @type {number} */ (l.max) && Math.abs(c.to / /** @type {number} */ (l.step) - Math.round(c.to / /** @type {number} */ (l.step))) < 1e-9;
      if (!takes) out.push(say('notPermitted', { label: l.label, permitted: permittedOf(l), to: c.to }));
      else if (c.to === now) out.push(say('already', { label: l.label, value: now }));
    }
    return out;
  }

  /**
   * The query a change set leads to: the scenario with each change laid over it (an input by its name, a decision as choose-<decision>), the order kept.
   * @param {string | Record<string, string>} scenario @param {Change[]} changes @param {Lever[]} levers
   */
  function queryOf(scenario, changes, levers) {
    const q = new Map(Object.entries(given(scenario)));
    for (const c of changes) q.set(levers.find((l) => l.name === c.lever)?.candidates ? `choose-${c.lever}` : c.lever, String(c.to));
    return new URLSearchParams([...q]).toString();
  }

  /** A number lever's points: its least, its most, its value now and four between, each on its step. @param {Lever} l @returns {number[]} */
  function pointsOf(l) {
    const min = /** @type {number} */ (l.min), max = /** @type {number} */ (l.max), step = l.step ?? 1, set = new Set([min, max, Number(l.value)]);
    for (let i = 1; i < 5; i += 1) set.add(Math.round((min + ((max - min) * i) / 5) / step) * step);
    return [...set].filter((v) => v >= min && v <= max).sort((a, b) => a - b);
  }

  /**
   * What each control would do from here, one at a time, as the evaluator computes it: the goal and its parts with that lever alone set to each value it
   * may take (every candidate of a decision; a number at its least, its most, its value now and a few points between, on its step). It is the strongest
   * evidence the coach has for which experiment to propose; a combined change may differ, and only the evaluated experiment shows it. Each render
   * gives the event loop a turn back, so the seconds the leverage takes never hold the server's other requests.
   * @param {string | Record<string, string>} scenario @param {Lever[]} levers @param {{ value: string, parts: string[] }} g
   */
  async function leverageOf(scenario, levers, g) {
    const base = given(scenario);
    const shown = (/** @type {Record<string, any>} */ f, /** @type {string} */ n) => round(f[n].value, f[n].digits ?? 0);
    const out = [];
    for (const l of levers.filter((x) => x.role === 'control')) {
      const decision = Array.isArray(l.candidates);
      const values = decision ? /** @type {any[]} */ (l.candidates).map((c) => c.id) : Array.isArray(l.options) ? l.options : pointsOf(l);
      const rows = [];
      for (const v of /** @type {(string | number)[]} */ (values)) {
        await yieldTurn();
        const f = /** @type {Record<string, any>} */ (recordsOf({ ...base, [decision ? `choose-${l.name}` : l.name]: String(v) }).facts);
        rows.push({ to: v, [g.value]: shown(f, g.value), ...Object.fromEntries(g.parts.map((p) => [p, shown(f, p)])) });
      }
      out.push({ lever: l.name, now: l.pick ?? l.value, rows });
    }
    return out;
  }

  /**
   * For every control lever, what it reaches, from the workspace's impact map: the score's parts, the math between them, the signals; what it reaches
   * only through something else (a sampling step, a guard) stands apart, as related.
   * @param {Records} rec @param {Lever[]} levers @param {string[]} parts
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
   * The state the model is given at a scenario.
   * @param {string | Record<string, string>} scenario @param {GoalAsk | undefined} goal @param {any[]} history the experiments already run, as the session keeps them
   * @param {string} question @param {string} [metric]
   * @returns {Promise<Record<string, any>>}
   */
  async function state(scenario, goal, history, question, metric) {
    const rec = recordsOf(scenario);
    const goalName = goal?.name ?? firstGoal();
    const g = coach.goals[goalName];
    const facts = /** @type {Record<string, any>} */ (rec.facts);
    const fact = (/** @type {string} */ n) => facts[n];
    const shown = (/** @type {string} */ n) => round(fact(n).value, fact(n).digits ?? 0);
    const levers = leverList(rec);

    /** @type {Record<string, any>} */
    const out = {
      goal: { name: goalName, label: fact(g.value).label, now: shown(g.value), target: goal?.target ?? g.target, max: g.max, holds: g.holds },
      roles: Object.fromEntries(Object.entries(policy.roles).map(([id, r]) => [id, /** @type {any} */ (r).about])),
      levers,
      score: { formula: fact(g.value).formula, parts: g.parts.map((/** @type {string} */ p) => ({ name: p, label: fact(p).label, value: shown(p), formula: fact(p).formula })) },
      values: Object.values(facts).map((f) => ({ name: f.name, label: f.label, value: round(f.value, f.digits ?? 0), unit: f.unit, ...(f.basis === 'calculated' ? {} : { basis: f.basis }) })),
      signals: liveSignals(rec).map(([name, s]) => ({ name, ...(plain(name) === plain(s.label) ? {} : { label: s.label }), unit: s.unit, ...Object.fromEntries(STATS.map((k) => [k, round(s[k], s.digits ?? 0)])) })),
      reaches: reachesOf(rec, levers, g.parts),
      leverage: await leverageOf(scenario, levers, g),
      unsupported: Object.fromEntries(Object.values(/** @type {Record<string, any>} */ (rec.decisions)).filter((d) => d['unsupported-list']?.length).map((d) => [d.name, d['unsupported-list'].map((/** @type {any} */ u) => u.words)])),
      history,
      question,
    };
    if (metric) {
      const f = fact(metric);
      if (f) out.metric = { name: metric, label: f.label, value: round(f.value, f.digits ?? 0), unit: f.unit, formula: f.formula };
      else { const s = /** @type {Record<string, any>} */ (rec.signals)[metric]; if (s) out.metric = { name: metric, label: s.label, unit: s.unit, ...Object.fromEntries(STATS.map((k) => [k, round(s[k], s.digits ?? 0)])) }; }
    }
    return JSON.parse(JSON.stringify(out));
  }

  /**
   * Every name a piece of the model's answer may rely on, with its value as the state gives it: each lever's value or pick, each value, and each signal's
   * <signal>-<stat>. The same names, with the same values, as the evaluator's lookup at the same scenario.
   * @param {Record<string, any>} st @returns {Map<string, number | string>}
   */
  function stateLookup(st) {
    /** @type {Map<string, number | string>} */
    const m = new Map();
    for (const l of st.levers) m.set(l.name, l.pick ?? l.value);
    for (const v of st.values) if (!m.has(v.name)) m.set(v.name, v.value);
    for (const s of st.signals) for (const k of STATS) if (!m.has(`${s.name}-${k}`)) m.set(`${s.name}-${k}`, s[k]);
    return m;
  }

  /** Every name the state mentions: its lookup's, and each signal by its bare name (a reference to the signal). @param {Record<string, any>} st @returns {Set<string>} */
  function namesOf(st) {
    const n = new Set(stateLookup(st).keys());
    for (const s of st.signals) n.add(s.name);
    return n;
  }

  /**
   * The result of a proposal at a scenario.
   * @param {string | Record<string, string>} scenario @param {{ changes: Change[], expected: any[], success: any[] }} proposal @param {GoalAsk} [goal]
   */
  function evaluate(scenario, proposal, goal) {
    const goalName = goal?.name ?? firstGoal();
    const g = coach.goals[goalName];
    const target = goal?.target ?? g.target;
    const before = recordsOf(scenario);
    const base = new URLSearchParams(given(scenario)).toString();
    const levers = leverList(before);
    const refused = validateChanges(proposal.changes, levers, g.holds);
    if (refused.length) return { accepted: /** @type {const} */ (false), scenario: base, findings: refused };
    const experiment = queryOf(scenario, proposal.changes, levers);
    const after = recordsOf(experiment);
    const was = lookupOf(before), now = lookupOf(after);
    /** @type {string[]} */
    const findings = [...new Set(after.findings)].map((f) => say('renderFinding', { finding: f }));

    const changes = proposal.changes.map((ch) => { const l = /** @type {Lever} */ (levers.find((x) => x.name === ch.lever)); return { lever: ch.lever, label: l.label, role: l.role, from: l.pick ?? l.value, to: ch.to }; });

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

    const expected = proposal.expected.map((e) => {
      const a = was.get(e.name) ?? null, b = now.get(e.name) ?? null;
      if (a === null || b === null) findings.push(say('expectedUnknown', { name: e.name }));
      const moved = a !== b;
      const held = a === null || b === null ? false : e.direction === 'same' ? !moved : typeof a === 'number' && typeof b === 'number' && (e.direction === 'up' ? b > a : b < a);
      return { name: e.name, direction: e.direction, before: a, after: b, moved, held };
    });

    const success = proposal.success.map((s) => {
      /** @type {Record<string, number | string>} */
      const named = {};
      for (const n of namesIn(s.holds)) { const v = now.get(n); if (v !== undefined) named[n] = v; }
      let met = false;
      try { met = truthy(formulaValue(s.holds, (n) => now.get(n))); } catch (e) { findings.push(say('formulaFails', { holds: s.holds, why: /** @type {Error} */ (e).message })); }
      return { holds: s.holds, words: s.words, met, named };
    });

    // What each change did alone, when the experiment makes several: the scenario with that change only, read for every value the experiment moved,
    // so an explanation names the change that moved each value (together the changes may differ from their single effects, and the combined values
    // above stay the result).
    const attribution = proposal.changes.length > 1 ? proposal.changes.map((ch) => {
      const alone = lookupOf(recordsOf(queryOf(scenario, [ch], levers)));
      /** @type {Record<string, number>} */
      const moved = {};
      for (const v of values) { const x = alone.get(v.name); if (typeof v.before === 'number' && typeof x === 'number') moved[v.name] = round(x - v.before, Math.max(decimalsOf(v.before), decimalsOf(x))); }
      return { lever: ch.lever, moved };
    }) : undefined;

    const goalBefore = /** @type {number} */ (was.get(g.value)), goalAfter = /** @type {number} */ (now.get(g.value));
    return {
      accepted: /** @type {const} */ (true), scenario: base, experiment, findings, changes, values, signals, decisions, remedies, unsupported, expected, success,
      goal: { name: goalName, before: goalBefore, after: goalAfter, target, reached: goalAfter >= target }, ...(attribution ? { attribution } : {}),
    };
  }

  /** What a validator found, a sentence each. @param {any[] | null | undefined} errors @param {string} what */
  function contractFindings(errors, what) {
    return [...new Set((errors ?? []).map((e) => {
      const at = e.instancePath || what;
      if (e.keyword === 'additionalProperties') return say('contractExtra', { at, name: e.params.additionalProperty });
      if (e.keyword === 'required') return say('contractMissing', { at, name: e.params.missingProperty });
      if (e.keyword === 'enum') return say('contractEnum', { at, allowed: e.params.allowedValues.join(', ') });
      return say('contract', { at, message: e.message });
    }))];
  }

  /** Whether a value written by the model is what the state holds: a number rounded to the decimals the state's own value is written with. @param {unknown} claimed @param {number | string} actual */
  const holdsValue = (claimed, actual) => typeof claimed === 'number' && typeof actual === 'number' && round(claimed, decimalsOf(actual)) === actual;

  /**
   * What is wrong with an answer, at the state it was given: none means it holds.
   * @param {any} answer @param {Record<string, any>} st @returns {string[]}
   */
  function answerFindings(answer, st) {
    if (!validators.answer(answer)) return contractFindings(validators.answer.errors, say('theAnswer'));
    const names = namesOf(st), lookup = stateLookup(st);
    /** @type {string[]} */
    const out = [];
    for (const r of answer.notice.refs) if (!names.has(r)) out.push(say('unknownRef', { name: r }));
    const p = answer.proposal;
    if (!p) return out;
    for (const e of p.evidence) {
      if (!names.has(e.name)) { out.push(say('unknownEvidence', { name: e.name })); continue; }
      const actual = lookup.get(e.name);
      if (actual === undefined) out.push(say('evidenceSignal', { name: e.name }));
      else if (!holdsValue(e.value, actual)) out.push(say('evidenceValue', { name: e.name, actual, value: e.value }));
    }
    for (const e of p.expected) if (!names.has(e.name)) out.push(say('unknownExpected', { name: e.name }));
    out.push(...validateChanges(p.changes, st.levers, st.goal.holds));
    for (const s of p.success) {
      const unknown = namesIn(s.holds).filter((n) => !lookup.has(n));
      if (unknown.length) { for (const n of unknown) out.push(say('formulaNames', { holds: s.holds, name: n })); continue; }
      try {
        const v = formulaValue(s.holds, (n) => lookup.get(n));
        if (typeof v !== 'boolean') out.push(say('formulaNotCondition', { holds: s.holds }));
      } catch (e) { out.push(say('formulaFails', { holds: s.holds, why: /** @type {Error} */ (e).message })); }
    }
    return [...new Set(out)];
  }

  /**
   * Every name a result says moved, with its before and after: each value that changed, each signal's stat that changed (as <signal>-<stat>), each
   * lever the proposal changed (when it is a number).
   * @param {any} result @returns {Map<string, { before: number, after: number }>}
   */
  function movedOf(result) {
    /** @type {Map<string, { before: number, after: number }>} */
    const m = new Map();
    for (const v of result.values) if (typeof v.before === 'number' && typeof v.after === 'number') m.set(v.name, { before: v.before, after: v.after });
    for (const s of result.signals) for (const k of STATS) { const a = s.before?.[k], b = s.after?.[k]; if (typeof a === 'number' && typeof b === 'number' && a !== b) m.set(`${s.name}-${k}`, { before: a, after: b }); }
    for (const c of result.changes) if (typeof c.from === 'number' && typeof c.to === 'number') m.set(c.lever, { before: c.from, after: c.to });
    return m;
  }

  /** The verdict the result's own rules give, and why. @param {any} result @returns {{ verdict: string, why: string }} */
  function verdictOf(result) {
    const g = result.goal;
    if (g.after < g.before) return { verdict: 'hurt', why: say('whyHurt', { goal: g.name, before: g.before, after: g.after }) };
    if (result.success.every((/** @type {any} */ s) => s.met)) return { verdict: 'helped', why: say('whyHelped') };
    if (!result.expected.some((/** @type {any} */ e) => e.moved)) return { verdict: 'no-change', why: say('whyNoChange') };
    return { verdict: 'mixed', why: say('whyMixed') };
  }

  /**
   * What is wrong with an explanation of a result: none means it holds.
   * @param {any} explanation @param {any} result @returns {string[]}
   */
  function explanationFindings(explanation, result) {
    if (!validators.explanation(explanation)) return contractFindings(validators.explanation.errors, say('theAnswer'));
    const moved = movedOf(result);
    const stayed = new Set(result.expected.filter((/** @type {any} */ e) => !e.moved).map((/** @type {any} */ e) => e.name));
    /** @type {string[]} */
    const out = [];
    for (const m of explanation.moved) {
      const real = moved.get(m.name);
      if (!real) { out.push(say('unknownMoved', { name: m.name })); continue; }
      const d = Math.max(decimalsOf(real.before), decimalsOf(real.after));
      if (round(m.before, d) !== real.before || round(m.after, d) !== real.after) out.push(say('movedValue', { name: m.name, before: real.before, after: real.after, saidBefore: m.before, saidAfter: m.after }));
    }
    // When the experiment made several changes, each moved value names the changes that moved it (its drivers), held to what each did alone.
    if (result.attribution) {
      const changed = new Set(result.attribution.map((/** @type {any} */ a) => a.lever));
      const signed = (/** @type {number} */ n) => (n > 0 ? `+${n}` : String(n));
      for (const m of explanation.moved) {
        if (!moved.has(m.name)) continue;
        const effects = result.attribution.map((/** @type {any} */ a) => ({ lever: a.lever, delta: Number(a.moved[m.name] ?? 0) }));
        const said = effects.map((/** @type {any} */ x) => say('driverEffect', { lever: x.lever, delta: signed(x.delta) })).join(', ');
        if (!m.drivers?.length) { out.push(say('driversMissing', { name: m.name, effects: said })); continue; }
        for (const d of m.drivers) if (!changed.has(d)) out.push(say('driverNotChange', { lever: d }));
        const top = Math.max(...effects.map((/** @type {any} */ x) => Math.abs(x.delta)));
        for (const x of effects) {
          if (top > 0 && x.delta === 0 && m.drivers.includes(x.lever)) out.push(say('driverIdle', { lever: x.lever, name: m.name, effects: said }));
          if (top > 0 && Math.abs(x.delta) === top && !m.drivers.includes(x.lever)) out.push(say('driverMissed', { lever: x.lever, name: m.name, delta: signed(x.delta) }));
        }
      }
    }
    for (const u of explanation.unchanged) if (!stayed.has(u.name)) out.push(say('unknownUnchanged', { name: u.name }));
    const right = verdictOf(result);
    if (explanation.verdict !== right.verdict) out.push(say('verdict', { said: explanation.verdict, right: right.verdict, why: right.why }));
    return [...new Set(out)];
  }

  return {
    state,
    evaluate,
    answerFindings,
    explanationFindings,
    /** The schema a model is asked under at a station: `answer` or `explanation`. @param {'answer' | 'explanation'} name */
    wire: (name) => wires[name],
    /** The workspace's own records at a scenario, for the page beside the coach (goal now, what it holds). */
    records: recordsOf,
    /** Every lever of the workspace at a scenario, with its role, its value now and what it may take (what the state shows the model). @param {string | Record<string, string>} query */
    levers: (query) => leverList(recordsOf(query)),
    /** The verdict a result's own rules give. */
    verdictOf,
  };
}
