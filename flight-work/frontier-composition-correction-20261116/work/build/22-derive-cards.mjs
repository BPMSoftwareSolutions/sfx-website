// Build step 10 (the owner's correction, 2026-11-16: “I should see all the capability cards from the derived run in the
// created composition.”; docs/composition-lifecycle.md 2.3). Ring 0: the derivation's scope and the capability cards it
// places; the derive sheet names them.
//   node flight-work/frontier-composition-correction-20261116/work/build/22-derive-cards.mjs
import fs from 'node:fs';

const edit = (f, change) => { const before = fs.readFileSync(f, 'utf8'); const after = change(before); if (after === before) throw new Error(`${f}: unchanged`); fs.writeFileSync(f, after); console.log(f, 'ok'); };
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 120)}`); return s.replace(a, () => b); };

edit('src/lib/run-calls.js', (s) => {
  const a = s.indexOf('/**\n * The call a whole run is derived from:');
  if (a < 0) throw new Error('producerCall');
  return `${s.slice(0, a)}/**
 * What a composition derived from a run places (docs/composition-lifecycle.md 2.3): one card for every capability the
 * scope called, each capability once, in the order it was first called. The scope of the whole run ('root') is every
 * call the run made; the scope of a call is that call and every call inside it, at any depth. A run that called nothing
 * places its own capability. Undefined when the run holds no such call. Nothing of the run is copied by the caller: it
 * names the run, the call and the capability of the scope.
 * @param {RunCalls} run @param {'root' | number} key
 * @returns {{capabilityId: string, call?: Call, capabilities: {capabilityId: string, namespaceId?: string}[]} | undefined}
 *   capabilityId: the scope's own (the run's, or the call's); call: the call, for a call's scope
 */
export function derivedCapabilities(run, key) {
  /** @type {Call[]} */
  let scope;
  /** @type {Call | undefined} */
  let call;
  if (key === 'root') scope = [...run.calls];
  else {
    call = run.calls.find((c) => c.cursor === key);
    if (!call) return undefined;
    const byCursor = new Map(run.calls.map((c) => [c.cursor, c]));
    scope = [];
    for (const queue = [call]; queue.length; ) {
      const c = /** @type {Call} */ (queue.shift());
      scope.push(c);
      for (const child of c.children) {
        const next = byCursor.get(child);
        if (next) queue.push(next);
      }
    }
  }
  /** @type {Map<string, {capabilityId: string, namespaceId?: string}>} */
  const placed = new Map();
  for (const c of scope.sort((a, b) => a.cursor - b.cursor)) {
    if (!placed.has(c.capabilityId)) placed.set(c.capabilityId, { capabilityId: c.capabilityId, ...(c.namespaceId ? { namespaceId: c.namespaceId } : {}) });
  }
  const own = call ? call.capabilityId : run.root.capabilityId;
  if (!own) return undefined;
  const capabilities = placed.size ? [...placed.values()] : [{ capabilityId: own, ...(run.root.namespaceId ? { namespaceId: run.root.namespaceId } : {}) }];
  return { capabilityId: own, ...(call ? { call } : {}), capabilities };
}
`;
});

edit('src/lib/orchestration-view.js', (s) => {
  s = once(s, `import { derivedCall, executionOf, localName } from './run-calls.js';`, `import { derivedCapabilities, executionOf, localName } from './run-calls.js';`);
  s = once(s, ` *   runId: string, open?: string, steps?: string, derive?: number | 'root', producer?: unknown, kinds: CallKinds, metrics: TreeMetrics, callsMax: number,`, ` *   runId: string, open?: string, steps?: string, derive?: number | 'root', kinds: CallKinds, metrics: TreeMetrics, callsMax: number,`);
  s = once(s, `  const derive = o.derive !== undefined ? deriveSheet(run, o.derive, o.producer) : undefined;`, `  const derive = o.derive !== undefined ? deriveSheet(run, o.derive) : undefined;`);
  const a = s.indexOf('/**\n * The derive sheet (?derive=root or a call\'s cursor):');
  const b = s.indexOf('\n}\n', a);
  if (a < 0 || b < 0) throw new Error('deriveSheet');
  return `${s.slice(0, a)}/**
 * The derive sheet (?derive=root or a call's cursor; docs/composition-lifecycle.md 2.3): the scope (the whole run, or a
 * call with the operation that made it), and every capability card a composition derived from it places, each once, in
 * the order it was first called (./run-calls.js derivedCapabilities). Nothing of the run or of a capability's
 * declaration is copied. Undefined when the run holds no such call.
 * @param {RunCalls} run @param {number | 'root'} key
 */
export function deriveSheet(run, key) {
  const derived = derivedCapabilities(run, key);
  if (!derived) return undefined;
  const call = derived.call;
  const parent = call ? (call.parent === null ? run.root : executionOf(run, call.parent)) : undefined;
  return {
    call: key,
    capabilityId: derived.capabilityId,
    ...(call?.operationId ? { operationId: call.operationId, local: localName(call.operationId, parent?.capabilityId ?? '') } : {}),
    capabilities: derived.capabilities.map((c) => c.capabilityId),
  };
}${s.slice(b + 2)}`;
});
