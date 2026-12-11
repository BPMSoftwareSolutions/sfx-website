// @ts-check
/**
 * A capability authored in the catalogue behind a command, the model of it. A command of the catalogue answers from a capability its circuit
 * calls (its target), and until the catalogue declares that capability the command's run holds where it calls it. A consumer's file says, as
 * data, which capabilities it needs declared (`declarations`): each is the declaration whole (its given contract with every field's schema,
 * its outcome contract, its steps with the provider each binds, the SEJ of every request and value, and the SEJ that selects each outcome),
 * its fixtures (each an input, the answer each call gives, and the outcome the SEJ must select), the fixture the command is run on, and the
 * edits that pin the command's circuit to it by identity and digest. Authoring it is one flow for every capability: write it, check it before
 * anything is staged (every operator is one the kernels evaluate, every contract holds, every outcome has a selection, every fixture ends
 * where it should), bind the command by digest, stage, publish, activate, then run the command again on its fixture. Nothing here names a
 * capability or a command: it is all data. Pure: the same in the browser and in Node.
 */
import { fillAll } from '../../circuit-maintenance/js/model.js';
import { bindAsProvider, circuitDocOfSej, circuitOfSej } from '../../circuit-maintenance/js/from-sej.js';
import { programOfCircuit, programOfDeclaration, trialOfCircuit, worked } from './sej-view.js';
import { sha256 } from './sha256.js';

/** Every declaration the consumers ask for. @param {any} D @returns {any[]} */
export const declsOf = (D) => Object.values(D.consumers).flatMap((/** @type {any} */ c) => c.declarations ?? []);
/** A declaration, by the capability it declares. @param {any} D @param {string | null} id */
export const declOf = (D, id) => declsOf(D).find((d) => d.id === id) ?? null;
/** Every declaration behind a command, in the order they are authored: a capability that is the provider of another's call step comes before it. @param {any} D @param {string | null} command */
export const declsBehind = (D, command) => declsOf(D).filter((d) => d.command === command);
/** The declaration the command calls: the one that is not the provider of another's call step. @param {any} D @param {string | null} command */
export const declBehind = (D, command) => declsBehind(D, command).find((d) => !d.providerOf) ?? null;
/** The next declaration behind a command that is still open to author (its providers come first). @param {any} S @param {any} D @param {string | null} command */
export const declNext = (S, D, command) => declsBehind(D, command).find((d) => declStatus(S, d.id) === 'open') ?? null;
/** The declarations that are the providers of a declaration's call steps, each with the step it is bound into. @param {any} D @param {any} dec @returns {{ step: string, dec: any }[]} */
export const providedTo = (D, dec) => declsBehind(D, dec.command).filter((d) => d.providerOf?.declaration === dec.id).map((d) => ({ step: d.providerOf.step, dec: d }));

/** A value as canonical JSON: keys in order. @param {any} v @returns {string} */
export const canonical = (v) => (Array.isArray(v) ? `[${v.map(canonical).join(',')}]` : v !== null && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}` : JSON.stringify(v));
/** The digest a declaration is pinned by: SHA-256 over its canonical JSON. @param {any} dec */
export const digestOf = (dec) => `sha256:${sha256(canonical(dec.declaration))}`;

/** Where a declaration stands: served by the active catalogue, published in one the pointer does not name, staged, or open. @param {any} S @param {string} id @returns {'served' | 'published' | 'staged' | 'open'} */
export function declStatus(S, id) {
  const active = S.gens.find((/** @type {any} */ g) => g.id === S.pointer);
  if ((active?.declared ?? []).includes(id)) return 'served';
  if (S.gens.some((/** @type {any} */ g) => (g.declared ?? []).includes(id))) return 'published';
  return (S.decl ?? []).includes(id) ? 'staged' : 'open';
}

/** The SEJ program of a declaration, as far as it is written (all of it with no count). @param {any} dec @param {number} [k] */
export const programOf = (F, dec, k = Infinity) => { const w = writingsOf(F, dec).slice(0, k); return programOfDeclaration({ sej: { steps: w.filter((x) => x.step).map((x) => x.step), outcomes: w.filter((x) => x.outcome).map((x) => x.outcome) } }); };

/** What a person writes, in order, as the flow says (data/flow.json writings): each a part of the declaration, named by what it is. @param {any} F the flow @param {any} dec @returns {Record<string, any>[]} */
export const writingsOf = (F, dec) => F.writings.flatMap((/** @type {any} */ w) => dec.declaration.sej[w.from].map((/** @type {any} */ x) => ({ [w.as]: x })));

/** The source the circuit is drawn from: the given fields and the first k expressions written. @param {any} dec @param {number} [k] */
export function sourceOf(F, dec, k = Infinity) {
  const w = writingsOf(F, dec).slice(0, k);
  return { id: dec.id, intent: dec.declaration.intent, given: dec.declaration.given.fields.map((/** @type {any} */ f) => ({ name: f.name, type: f.type, schema: f.schema })), steps: w.filter((x) => x.step).map((x) => ({ name: x.step.name, provider: x.step.kind === 'invocation' ? x.step.provider.id : null, expression: x.step.expression })), outcomes: w.filter((x) => x.outcome).map((x) => ({ id: x.outcome.id, when: x.outcome.when, classification: x.outcome.classification })) };
}

/** What the person types or pastes for one writing, as the flow's `written` reads it from the declaration. @param {any} F @param {Record<string, any>} w */
export function writtenOf(F, w) {
  const as = Object.keys(w)[0], at = (/** @type {any} */ o, /** @type {string} */ p) => p.split('.').reduce((v, k) => v?.[k], o);
  return Object.fromEntries(Object.entries(F.written[as]).map(([k, p]) => [k, at(w[as], /** @type {string} */ (p))]).filter(([, v]) => v !== undefined));
}
/** The text a scene types or pastes for a writing: its JSON, as the person would write it. @param {any} F @param {Record<string, any>} w */
export const textOf = (F, w) => JSON.stringify(writtenOf(F, w), null, F.expression.indent);

/** The circuit document the first k expressions resolve into, whole under the circuit contract, as the circuit engine draws every circuit. @param {any} dec @param {number} [k] */
export const docOf = (F, dec, k = Infinity) => circuitDocOfSej(sourceOf(F, dec, k));

/**
 * The fractal, every time a capability becomes the provider of another's call step: the circuit before, the circuit after with the capability
 * bound in the step's slot through its port, and where it arrived. A declaration binds the capabilities that are providers of its steps
 * (each earlier one into its own step), and the command it serves binds it into the step that calls it.
 * @param {any} S @param {any} D @param {any} dec @returns {{ kind: 'inner' | 'command', of: string, step: string, provider: string, before: any, after: any, binding: { slot: string, platform: string, port: string, provider: string } }[]}
 */
export function bindingsOf(S, D, dec) {
  const F = D.flow;
  /** @type {any[]} */
  const out = providedTo(D, dec).map(({ step, dec: p }) => {
    const before = docOf(F, dec), r = bindAsProvider(before, step, docOf(F, p));
    return { kind: 'inner', of: dec.id, step, provider: p.id, before, after: r.doc, binding: r.binding };
  });
  if (dec.bind) {
    const before = S.E.circuits[dec.command], r = bindAsProvider(before, dec.bind.step, docOf(F, dec));
    out.push({ kind: 'command', of: dec.command, step: dec.bind.step, provider: dec.id, before, after: r.doc, binding: r.binding });
  }
  return out;
}

/** The circuit the first k expressions create. @param {any} dec @param {number} [k] */
export const circuitOfDecl = (F, dec, k = Infinity) => circuitOfSej(sourceOf(F, dec, k));

/** A declaration's fixture worked out on the kernels' evaluator. @param {any} dec @param {number} i */
export function fixtureRun(dec, i) {
  const f = dec.fixtures[i], r = worked(programOfDeclaration(dec.declaration), f.input, f.answers);
  return { ...r, fixture: f, ok: r.selected === f.outcome && !r.steps.some((/** @type {any} */ s) => s.refused) };
}

/** Every operator a declaration's SEJ uses. @param {any} dec @returns {string[]} */
export function operatorsOf(dec) {
  /** @type {Set<string>} */
  const out = new Set();
  /** @param {any} x */
  const walk = (x) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (typeof x.op === 'string') out.add(x.op); Object.values(x).forEach(walk); } };
  for (const s of dec.declaration.sej.steps) walk(s.expression);
  for (const o of dec.declaration.sej.outcomes) walk(o.when);
  return [...out];
}

/** The providers each step of a declaration binds, with the kind each is: installed on the host, an estate capability, or the catalogue's. @param {any} D @param {any} dec */
export function providersOf(D, dec) {
  return dec.declaration.sej.steps.filter((/** @type {any} */ s) => s.kind === 'invocation').map((/** @type {any} */ s) => {
    const p = s.provider, known = p.kind === 'platform' ? D.catalogue.installed.includes(p.id) : p.kind === 'estate' ? D.estate.includes(p.id) : true;
    return { step: s.name, ...p, known };
  });
}

/**
 * Every check a declaration is held to before anything is staged, each with whether it holds and what it found.
 * @param {any} D @param {any} dec @param {string} typed the id typed into the editor
 * @returns {{ id: string, ok: boolean, found: Record<string, any> }[]}
 */
export function checksOf(D, dec, typed) {
  const d = dec.declaration, ops = operatorsOf(dec), unknown = ops.filter((o) => !D.operators.includes(o));
  const names = d.given.fields.map((/** @type {any} */ f) => f.name), variants = d.then.variants.map((/** @type {any} */ v) => v.id), picked = d.sej.outcomes.map((/** @type {any} */ o) => o.id);
  const runs = dec.fixtures.map((/** @type {any} */ _f, /** @type {number} */ i) => fixtureRun(dec, i));
  const providers = providersOf(D, dec);
  return [
    { id: 'id', ok: typed === dec.id && typed === d.id, found: { typed, id: dec.id } },
    { id: 'operators', ok: !unknown.length, found: { n: ops.length, of: D.operators.length, unknown: unknown.join(', ') } },
    { id: 'providers', ok: providers.every((p) => p.known), found: { n: providers.length } },
    { id: 'contracts', ok: names.length === new Set(names).size && variants.length === new Set(variants).size && d.given.fields.every((/** @type {any} */ f) => f.schema) && variants.join() === [...picked].sort((a, b) => variants.indexOf(a) - variants.indexOf(b)).join(), found: { fields: names.length, variants: variants.length } },
    { id: 'selections', ok: d.sej.outcomes.every((/** @type {any} */ o) => o.when && typeof o.when === 'object'), found: { n: d.sej.outcomes.length } },
    { id: 'fixtures', ok: runs.every((/** @type {any} */ r) => r.ok), found: { n: runs.filter((/** @type {any} */ r) => r.ok).length, of: runs.length } },
    { id: 'digest', ok: true, found: { digest: digestOf(dec) } },
  ];
}

// ------------------------------------------------------------------ binding the command

/** The edits that pin a command's circuit: the pin's own, with the declaration's digest filled, and the fixture the command is run on when it has none like it. @param {any} S @param {any} D @param {any} dec @returns {any[]} */
export function bindEdits(S, D, dec) {
  const c = S.E.commands.find((/** @type {any} */ x) => x.id === dec.command);
  /** @type {any[]} */
  const edits = (dec.bind?.edits ?? []).map((/** @type {any} */ e) => ({ verb: 'set', cap: dec.command, ...e, value: fillAll(e.value, { digest: digestOf(dec) }) }));
  if (c && dec.run && !c.fixtures.some((/** @type {any} */ f) => JSON.stringify(f.input) === JSON.stringify(dec.run.input))) edits.push({ verb: 'set', cap: dec.command, kind: 'command', key: dec.command, field: 'fixtures', value: [...c.fixtures, { input: dec.run.input, expected: null, outcome: dec.run.outcome, from: dec.run.from }] });
  return edits;
}

/** A command's circuit with the pin's edits applied (never staged). @param {any} S @param {any} D @param {any} dec @param {(E: any, e: any, D: any) => any} apply */
export function pinnedOf(S, D, dec, apply) {
  let E = S.E;
  for (const e of bindEdits(S, D, dec).filter((x) => x.kind !== 'command')) E = apply(E, e, D.engine).estate;
  return E.circuits[dec.command];
}

/** A circuit as a flat list of its parts, bindings parsed, so a change can be named by its pointer. @param {any} c @returns {Map<string, any>} */
function flat(c) {
  /** @type {Map<string, any>} */
  const out = new Map();
  /** @param {any} v @param {string} at */
  const walk = (v, at) => { if (v && typeof v === 'object') for (const k of Array.isArray(v) ? v.keys() : Object.keys(v)) walk(v[k], `${at}/${k}`); else out.set(at, v); };
  for (const o of c.operations ?? []) walk({ ...o, binding: (() => { try { return JSON.parse(o.binding); } catch { return o.binding; } })() }, `/operations/${o.name}`);
  for (const s of c.slots ?? []) walk(s, `/slots/${s.id}`);
  for (const p of c.providers ?? []) walk(p, `/providers/${p.id}`);
  return out;
}

/** Where a circuit changed: each leaf by its pointer, with what it was and what it is, expressions apart (the SEJ shows those). @param {any} before @param {any} after */
export function pointersOf(before, after) {
  const a = flat(before), b = flat(after);
  /** @type {{ at: string, was: any, now: any }[]} */
  const out = [];
  for (const k of new Set([...a.keys(), ...b.keys()])) if (!k.includes('/binding/expression') && JSON.stringify(a.get(k)) !== JSON.stringify(b.get(k))) out.push({ at: k, was: a.has(k) ? a.get(k) : null, now: b.has(k) ? b.get(k) : null });
  return out;
}

// ------------------------------------------------------------------ running the command

/**
 * The command run on its fixture, worked out on the kernels' evaluator. The call to the declared capability answers what the capability
 * itself answers on its fixture, with the outcome its SEJ selected, once the catalogue serves it; until then the call is refused as undeclared.
 * @param {any} D @param {any} circuit the command's circuit @param {any} dec @param {boolean} served
 */
export function commandRun(D, circuit, dec, served) {
  const cap = fixtureRun(dec, dec.run.use), trial = trialOfCircuit(D, circuit);
  const answers = { ...trial.answers, [dec.bind.step]: served ? { op: 'literal', value: { ...cap.held[dec.returns], outcome: cap.selected } } : { op: 'refuse', code: D.checks.lifecycle.undeclared } };
  const program = programOfCircuit(circuit), r = worked(program, dec.run.input, answers);
  const stopped = r.steps.find((/** @type {any} */ s) => s.refused) ?? null;
  return { ...r, program, answers, served, holds: !!stopped, at: stopped?.name ?? null, code: stopped?.refused ?? null, cap };
}
