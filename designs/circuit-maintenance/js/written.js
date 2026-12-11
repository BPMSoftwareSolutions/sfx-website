// @ts-check
/**
 * A capability written as its expressions, and the circuit they create. The source is read from the circuit as it stands (each step's
 * expression, each outcome's selection, the request's fields) and js/from-sej.js circuitDocOfSej resolves it into the whole circuit document the
 * workbench draws: the transformation step composing a call's request on its slot, the invocation step on its own slot, the provider, the
 * outcomes, the wires. Nothing here names a capability.
 */
import { circuitDocOfSej } from './from-sej.js';
import { configurationOf, selectsOf } from './declaration.js';
import { live } from './model.js';

/** The expressions a circuit is written as. @param {any} E @param {any} D @param {string} cap */
export function sourceOfWritten(E, D, cap) {
  const c = E.circuits[cap];
  const ops = (c.operations ?? []).filter(live);
  const steps = ops.filter((/** @type {any} */ o) => !o.for).map((/** @type {any} */ o) => {
    const writer = o.dispatch ? ops.find((/** @type {any} */ x) => x.name === o.request) : o;
    return { name: o.name, provider: o.dispatch ? o.calls : null, expression: writer ? configurationOf(E, D, cap, writer)?.expression ?? null : null };
  });
  return {
    id: cap,
    given: (c.given?.fields ?? []).filter(live).map((/** @type {any} */ f) => ({ name: f.name, type: f.type, ...(f.schema ? { schema: f.schema } : {}) })),
    steps,
    outcomes: (c.then?.variants ?? []).filter(live).map((/** @type {any} */ v) => ({ id: v.id, classification: v.classification, when: v.when ? selectsOf(v.when) : null })),
  };
}

/**
 * The circuit its expressions create, for a capability composed here whose every step and outcome is written as an expression; null for any
 * other. The workbench's marks (what is staged) and the capability's own words are carried over onto it.
 * @param {any} E @param {any} D @param {string} cap
 */
export function writtenOf(E, D, cap) {
  const c = E.circuits[cap];
  if (!c || c._state !== 'added') return null;
  const src = sourceOfWritten(E, D, cap);
  if (src.steps.some((/** @type {any} */ s) => !s.expression) || src.outcomes.some((/** @type {any} */ o) => !o.when)) return null;
  const doc = circuitDocOfSej(src, { namespace: c.namespace });
  // Only a circuit whose steps are the ones its expressions create is drawn from them.
  const mine = (c.operations ?? []).filter(live).map((/** @type {any} */ o) => o.name).sort().join(), theirs = doc.operations.map((/** @type {any} */ o) => o.name).sort().join();
  if (mine !== theirs) return null;
  const mark = (/** @type {any[]} */ mine, /** @type {any[]} */ theirs, /** @type {string} */ key) => mine.map((x) => { const t = (theirs ?? []).find((/** @type {any} */ y) => y[key] === x[key] && live(y)); return t?._state ? { ...x, _state: t._state, ...(t._edits ? { _edits: t._edits } : {}) } : x; });
  return {
    ...doc,
    namespace: c.namespace ?? doc.namespace,
    words: c.words ?? doc.words,
    event: c.event ?? doc.event,
    identity: c.identity ?? doc.identity,
    experience: c.experience ?? null,
    emblem: c.emblem ?? null,
    given: { ...doc.given, ...(c.given?.contract ? { contract: c.given.contract } : {}), fields: mark(doc.given.fields, c.given?.fields, 'name') },
    operations: mark(doc.operations, c.operations, 'name'),
    slots: mark(doc.slots, c.slots, 'id'),
    providers: mark(doc.providers, c.providers, 'id'),
    then: { ...doc.then, ...(c.then?.contract ? { contract: c.then.contract } : {}), named: c.then?.named ?? [], variants: mark(doc.then.variants, c.then?.variants, 'id') },
  };
}
