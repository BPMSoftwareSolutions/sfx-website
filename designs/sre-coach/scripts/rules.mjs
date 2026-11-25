// @ts-check
/**
 * What the harness finds in the model's answer and in its explanation (designs/sre-coach), each finding a sentence the model can act on, every
 * sentence a template of data/coach.json. An answer is held to its contract, to the state it was given (every name it uses is in the state, every value
 * it quotes is the state's), to the dashboard's levers (the evaluator's own validation of the changes), and to its success formulas (they name
 * something in the state and they evaluate). An explanation is held to its contract, to the result it explains (every name and every number is the
 * result's) and to the verdict the result's own rules give. Also here: the draft contracts compiled, and the wire schema the model is asked under.
 *
 *   node designs/sre-coach/scripts/rules.mjs <answer.json> "<query>"        the findings of an answer at a scenario (one per line, none when it holds)
 *   node designs/sre-coach/scripts/rules.mjs --wire                         the wire schema, and its size in bytes
 *
 *   import { answerFindings, explanationFindings, contracts, wireSchema, verdictOf } from './rules.mjs';
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { DESIGN, say, validateChanges, namesIn, decimalsOf, round, STATS } from './evaluate.mjs';
import { namesOf, stateLookup, contextOf } from './context.mjs';
import { evaluate as formulaValue } from '../../workspace-layer/scripts/math.mjs';

const NAMES = ['coach', 'answer', 'proposal', 'result', 'explanation', 'session', 'panel'];
/** @param {string} name */
const file = (name) => path.join(DESIGN, 'contracts', `${name}.draft.schema.json`);
/** @type {{ stamp: string, ajv: any, validators: Record<string, import('ajv').ValidateFunction>, schemas: Record<string, any> }} */
let compiled = { stamp: '', ajv: null, validators: {}, schemas: {} };

/** The draft contracts, compiled again whenever one changes. */
export function contracts() {
  const stamp = NAMES.map((n) => fs.statSync(file(n)).mtimeMs).join(' ');
  if (stamp === compiled.stamp) return compiled;
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const schemas = Object.fromEntries(NAMES.map((n) => [n, JSON.parse(fs.readFileSync(file(n), 'utf8'))]));
  for (const n of NAMES) ajv.addSchema(schemas[n]);
  const validators = Object.fromEntries(NAMES.map((n) => [n, ajv.getSchema(schemas[n].$id)]));
  compiled = { stamp, ajv, validators, schemas };
  return compiled;
}

/** What a validator found, a sentence each. @param {any[] | null | undefined} errors @param {string} what */
export function contractFindings(errors, what) {
  return [...new Set((errors ?? []).map((e) => {
    const at = e.instancePath || what;
    if (e.keyword === 'additionalProperties') return say('contractExtra', { at, name: e.params.additionalProperty });
    if (e.keyword === 'required') return say('contractMissing', { at, name: e.params.missingProperty });
    if (e.keyword === 'enum') return say('contractEnum', { at, allowed: e.params.allowedValues.join(', ') });
    return say('contract', { at, message: e.message });
  }))];
}

/** The keywords a provider takes in the schema a model is asked under. */
export const WIRE_KEYWORDS = ['type', 'properties', 'required', 'items', 'enum', 'minLength', 'maxLength', 'minItems', 'maxItems', 'additionalProperties'];

/**
 * The schema a model is asked under: a draft contract with its references written in place and every keyword a provider may refuse left out
 * (the pattern of a name, a description, an id); the harness still holds the answer to the whole draft.
 * @param {string} name a contract's name (answer, explanation) @returns {any}
 */
export function wireSchema(name) {
  const { schemas } = contracts();
  const byId = Object.fromEntries(Object.values(schemas).map((s) => [s.$id, s]));
  /** @param {any} s */
  const walk = (s) => {
    if (s && typeof s === 'object' && s.$ref) return walk(byId[s.$ref]);
    if (Array.isArray(s)) return s.map(walk);
    if (!s || typeof s !== 'object') return s;
    /** @type {Record<string, any>} */
    const out = {};
    for (const k of WIRE_KEYWORDS) {
      if (!(k in s)) continue;
      out[k] = k === 'properties' ? Object.fromEntries(Object.entries(s[k]).map(([p, v]) => [p, walk(v)])) : k === 'items' || k === 'additionalProperties' ? walk(s[k]) : s[k];
    }
    return out;
  };
  return walk(schemas[name]);
}

/** Whether a value written by the model is what the state holds: a number rounded to the decimals the state's own value is written with. @param {unknown} claimed @param {number | string} actual */
const holdsValue = (claimed, actual) => typeof claimed === 'number' && typeof actual === 'number' && round(claimed, decimalsOf(actual)) === actual;

/**
 * What is wrong with an answer, at the state it was given: none means it holds.
 * @param {any} answer @param {Record<string, any>} state @returns {string[]}
 */
export function answerFindings(answer, state) {
  const { validators } = contracts();
  if (!validators.answer(answer)) return contractFindings(validators.answer.errors, say('theAnswer'));
  const names = namesOf(state), lookup = stateLookup(state);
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
  out.push(...validateChanges(p.changes, state.levers, state.goal.holds));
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
export function movedOf(result) {
  /** @type {Map<string, { before: number, after: number }>} */
  const m = new Map();
  for (const v of result.values) if (typeof v.before === 'number' && typeof v.after === 'number') m.set(v.name, { before: v.before, after: v.after });
  for (const s of result.signals) for (const k of STATS) { const a = s.before?.[k], b = s.after?.[k]; if (typeof a === 'number' && typeof b === 'number' && a !== b) m.set(`${s.name}-${k}`, { before: a, after: b }); }
  for (const c of result.changes) if (typeof c.from === 'number' && typeof c.to === 'number') m.set(c.lever, { before: c.from, after: c.to });
  return m;
}

/** The verdict the result's own rules give, and why. @param {any} result @returns {{ verdict: string, why: string }} */
export function verdictOf(result) {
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
export function explanationFindings(explanation, result) {
  const { validators } = contracts();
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
  // When the experiment made several changes, each moved value names the changes that moved it (its drivers), held to what each did alone: the
  // fourth live session credited the pods with what the timeout did.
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

// The command line.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args[0] === '--wire') {
    for (const n of ['answer', 'explanation']) { const text = JSON.stringify(wireSchema(n)); console.log(say('wireSize', { name: n, bytes: Buffer.byteLength(text) })); if (args.includes('--json')) console.log(text); }
  } else {
    const doc = JSON.parse(fs.readFileSync(args[0], 'utf8'));
    const found = answerFindings(doc, contextOf({ scenario: args[1] ?? '', question: '' }));
    console.log(found.length ? found.map((f) => `- ${f}`).join('\n') : say('holds'));
    process.exit(found.length ? 1 : 0);
  }
}
