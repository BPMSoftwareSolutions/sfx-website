// Build step 1b: the rest of Ring 0. The run's tree stays a view of the run; everything that copied a declaration's
// operations or a run into a candidate goes.
//   node flight-work/frontier-composition-correction-20261116/work/build/02-ring0.mjs
import fs from 'node:fs';

const edit = (f, change) => { const before = fs.readFileSync(f, 'utf8'); const after = change(before); if (after === before) throw new Error(`${f}: unchanged`); fs.writeFileSync(f, after); console.log(f, 'ok'); };
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 100)}`); return s.replace(a, () => b); };

// ---- the orchestration view: the run's tree and a by-reference derive sheet; no scenario, operation or comparison view
edit('src/lib/orchestration-view.js', (s) => {
  s = once(s, ` * What the run page's Orchestration tab and the Capability Composer's scenario draw, made ready to draw`, ` * What the run page's Orchestration tab draws, made ready to draw`);
  s = once(s, ` * ./run-calls.js, the person's composition), passes the URL's state`, ` * ./run-calls.js), passes the URL's state`);
  const a = s.indexOf(' *   scenarioView       a composition\'s scenario');
  const b = s.indexOf(' *\n * URL state:', a);
  if (a < 0 || b < 0) throw new Error('header list');
  s = s.slice(0, a) + s.slice(b);
  s = once(s, `import { calleesOf, compareClaims } from './composition-derive.js';\nimport { executionOf, findExecution, localName } from './run-calls.js';`, `import { executionOf, localName } from './run-calls.js';`);
  s = once(s, `/** @typedef {import('./composition.js').Candidate} Candidate */\n/** @typedef {import('./composition.js').Scenario} Scenario */\n/** @typedef {import('./composition-derive.js').Comparison} Comparison */\n`, '');
  const d0 = s.indexOf('/**\n * The derive sheet for one call:');
  if (d0 < 0) throw new Error('derive sheet');
  s = `${s.slice(0, d0)}/**
 * The derive sheet for one call: the capability it reached and the operation that made it. A composition derived from
 * it binds that capability as the provider of its one operation, by reference: nothing of the run or of the
 * capability's declaration is copied, so any call the run holds can be derived from (docs/composition-by-reference.md).
 * Undefined when the run holds no such call.
 * @param {RunCalls} run @param {number} cursor
 */
export function deriveSheet(run, cursor) {
  const call = run.calls.find((c) => c.cursor === cursor);
  if (!call) return undefined;
  const parent = call.parent === null ? run.root : executionOf(run, call.parent);
  return {
    call: cursor,
    capabilityId: call.capabilityId,
    ...(call.operationId ? { operationId: call.operationId, local: localName(call.operationId, parent?.capabilityId ?? '') } : {}),
    derivable: /** @type {const} */ (true),
  };
}
`;
  return s;
});

// ---- the run's calls: the call a whole run is derived from
edit('src/lib/run-calls.js', (s) => `${s.trimEnd()}

/**
 * The call a whole run is derived from: the root's own call that reached the capability the run's output names as what
 * produced its outcome (the last, when the root reached it more than once). Undefined when the output names no
 * capability the root called: the run's work is then its own capability's.
 * @param {RunCalls} run @param {unknown} producer what the output names, as read
 * @returns {Call | undefined}
 */
export function producerCall(run, producer) {
  if (typeof producer !== 'string') return undefined;
  return run.calls.filter((c) => c.parent === null && c.capabilityId === producer).at(-1);
}
`);

// ---- a proposal's applied meaning carries what every edit carries
edit('src/lib/composition-proposal.js', (s) => once(s,
  `candidate: revised({ basis: candidate.basis, source: candidate.source, scenario: candidate.scenario, runCapture: candidate.runCapture, cards: candidate.cards, bindings: candidate.bindings }, doc.candidate.revision + 1),`,
  `candidate: revised({ basis: candidate.basis, derivedFrom: candidate.derivedFrom, cards: candidate.cards, bindings: candidate.bindings }, doc.candidate.revision + 1),`));

for (const f of ['src/lib/composition-derive.js', 'src/lib/composition-run-capture.js']) { fs.rmSync(f); console.log(f, 'removed'); }
