// Build step 4a: Ring 0 for derive by reference: the call a derivation binds (the producer's, for the whole run), and
// the derive sheet for the whole run or a call.
//   node flight-work/frontier-composition-correction-20261116/work/build/10-ring0b.mjs
import fs from 'node:fs';

const edit = (f, change) => { const before = fs.readFileSync(f, 'utf8'); const after = change(before); if (after === before) throw new Error(`${f}: unchanged`); fs.writeFileSync(f, after); console.log(f, 'ok'); };
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 100)}`); return s.replace(a, () => b); };

edit('src/lib/run-calls.js', (s) => `${s.trimEnd()}

/**
 * What a composition derived from a run binds (docs/composition-by-reference.md): for the whole run ('root'), the root's
 * call to what its output names as the producer of its outcome (producerCall), else null, the run's own capability; for
 * a call's cursor, that call. Undefined when the run holds no such call. Nothing of the run is copied by the caller: it
 * names the run, this call's cursor and its capability.
 * @param {RunCalls} run @param {'root' | number} key @param {unknown} producer what the run's output names, as read
 * @returns {Call | null | undefined}
 */
export function derivedCall(run, key, producer) {
  if (key === 'root') return producerCall(run, producer) ?? null;
  return run.calls.find((c) => c.cursor === key);
}
`);

edit('src/lib/orchestration-view.js', (s) => {
  s = once(s, `import { executionOf, localName } from './run-calls.js';`, `import { derivedCall, executionOf, localName } from './run-calls.js';`);
  s = once(s, ` *   runId: string, open?: string, steps?: string, derive?: number, kinds: CallKinds, metrics: TreeMetrics, callsMax: number,`, ` *   runId: string, open?: string, steps?: string, derive?: number | 'root', producer?: unknown, kinds: CallKinds, metrics: TreeMetrics, callsMax: number,`);
  s = once(s, `  const derive = o.derive !== undefined ? deriveSheet(run, o.derive) : undefined;`, `  const derive = o.derive !== undefined ? deriveSheet(run, o.derive, o.producer) : undefined;`);
  const d0 = s.indexOf('/**\n * The derive sheet for one call:');
  const d1 = s.indexOf('\n}\n', d0);
  if (d0 < 0 || d1 < 0) throw new Error('derive sheet');
  s = `${s.slice(0, d0)}/**
 * The derive sheet (?derive=root or a call's cursor): the capability a composition derived from it binds as the provider
 * of its one operation, and the operation that called it. For the whole run, that is what the run's output names as the
 * producer of its outcome, when the run's own capability called it, else the run's own (./run-calls.js derivedCall).
 * Nothing of the run or of the capability's declaration is copied, so any call the run holds can be derived from
 * (docs/composition-by-reference.md). Undefined when the run holds no such call.
 * @param {RunCalls} run @param {number | 'root'} key @param {unknown} producer what the run's output names, as read
 */
export function deriveSheet(run, key, producer) {
  const call = derivedCall(run, key, producer);
  if (call === undefined) return undefined;
  if (call === null) return { call: /** @type {const} */ ('root'), capabilityId: run.root.capabilityId };
  const parent = call.parent === null ? run.root : executionOf(run, call.parent);
  return {
    call: key,
    capabilityId: call.capabilityId,
    ...(call.operationId ? { operationId: call.operationId, local: localName(call.operationId, parent?.capabilityId ?? '') } : {}),
  };
}${s.slice(d1 + 2)}`;
  return s;
});
