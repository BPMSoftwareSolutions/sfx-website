// @ts-check
/**
 * The circuit a capability's SEJ creates. A capability is written as its expressions first: each step's request (an expression handed
 * to the provider the step calls), each value worked out (an expression with no provider), and what selects each outcome. Its circuit is
 * drawn from them, in that order, never the other way round (docs/sdlc.md, "A scene that authors a capability shows the SEJ it writes"):
 *
 *   - a step for every named expression: an invocation when it names a provider, a transformation when it doesn't;
 *   - a wire for every answer an expression reads: `{"op":"path","path":"<step>.<member>"}` reads that step's answer, and a path to one of
 *     the given fields reads the boundary's input; `let` and `map` names are the expression's own and draw nothing;
 *   - an outcome for every selection, wired from each step its expression reads;
 *   - nothing else: a step, a wire or an outcome exists only because an expression says so.
 *
 * Pure: the same source gives the same circuit, so a scene can show the circuit growing as each expression is written, by calling it on
 * the source as it stands after each step.
 *
 *   circuitOfSej(source)   source: { id, given: [{ name }], steps: [{ name, provider?, expression }], outcomes: [{ id, when }] }
 *                          → { steps: [{ name, kind, provider, reads }], wires: [{ from, to }], outcomes: [{ id, reads }] }
 *   readsOf(x, own)        every answer an expression reads, as the first segment of each path, less the names it binds itself
 */

/** @param {any} x @param {Set<string>} [own] the names the expression binds (let, map, filter …), which read nothing outside it @returns {string[]} */
export function readsOf(x, own = new Set()) {
  if (x === null || typeof x !== 'object') return [];
  if (Array.isArray(x)) return [...new Set(x.flatMap((y) => readsOf(y, own)))];
  if (x.op === 'path') {
    if (x.from && x.from !== 'input') return own.has(x.from) ? [] : [x.from];
    const first = String(x.path ?? '').split('.')[0];
    return first ? [first] : [];
  }
  const bound = new Set(own);
  if (x.op === 'let') for (const n of Object.keys(x.bindings ?? {})) bound.add(n);
  if (typeof x.as === 'string') {
    bound.add(x.as);
    bound.add(x.as + 'Index');
  }
  return [...new Set(Object.entries(x).flatMap(([k, v]) => (k === 'op' || k === 'as' ? [] : readsOf(v, bound))))];
}

/** @param {{ id?: string, given?: {name: string}[], steps?: {name: string, provider?: string|null, expression: any}[], outcomes?: {id: string, when: any}[] }} source */
export function circuitOfSej(source) {
  const given = new Set((source.given ?? []).map((f) => f.name)),
    names = new Set((source.steps ?? []).map((s) => s.name));
  const known = (/** @type {string[]} */ reads) => reads.filter((r) => names.has(r) || given.has(r));
  const steps = (source.steps ?? []).map((s) => ({
    name: s.name,
    kind: s.provider ? 'invocation' : 'transformation',
    provider: s.provider ?? null,
    reads: known(readsOf(s.expression)),
  }));
  const wire = (/** @type {string} */ from, /** @type {string} */ to) => ({ from: given.has(from) ? 'given:' + from : 'operation:' + from, to });
  const wires = steps.flatMap((s) => s.reads.map((r) => wire(r, 'operation:' + s.name)));
  const outcomes = (source.outcomes ?? []).map((o) => ({ id: o.id, reads: known(readsOf(o.when)) }));
  for (const o of outcomes) for (const r of o.reads) wires.push(wire(r, 'variant:' + o.id));
  return { steps, wires, outcomes };
}
