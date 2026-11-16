// Working file of this flight: the plan and the testing register say what the whole-run derivation does now.
//   node flight-work/frontier-derive-producer-20261116/work/edit/docs.mjs
import fs from 'node:fs';

const edit = (f, change) => { const before = fs.readFileSync(f, 'utf8'); const after = change(before); if (after === before) throw new Error(`${f}: unchanged`); fs.writeFileSync(f, after); console.log(f, 'ok'); };
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 90)}`); return s.replace(a, () => b); };

edit('docs/compose-orchestration-plan.md', (s) => {
  // The third paragraph of the whole-run correction: what the composition reads and promotes.
  const start = s.indexOf('Run `34193871-4572-f179-b63c-a192a3714ebc` supplies 55 executions');
  const end = s.indexOf('\n\n**Status:**', start);
  if (start < 0 || end < 0) throw new Error('plan: the whole-run paragraph');
  const paragraph = [
    'Run `34193871-4572-f179-b63c-a192a3714ebc` supplies 55 executions, 54 calls, 17 graph definitions, and 948 edge transitions. Its evidence does **not** retain field-level input mapping expressions; the UI distinguishes observed port and flow connections from those absent expressions.',
    '',
    '**What a whole-run composition reads and promotes (corrected 2026-11-16, flight `frontier-derive-producer-20261116`).** The whole run is kept as evidence, and its segment is derived from **what produced the run’s outcome**: the root’s own call that reached the capability the run’s output names (`policy/workbench` `retained.producerPointer`, read with the person’s own session; `src/lib/composition-run-capture.js` `producerCall`). In run `34193871` OV3’s `act` ran four times (twice `read-dsl-authoring-fingerprint`, then `generate-executive-financial-report`, then `verify-objective-fulfillment`); its output names `generate-executive-financial-report`, reached at call 522. The declaration read of that capability is proposed with its derivation kept pending (OD11), and applying it gives the candidate its `source`, its `scenario` and its cards beside the capture, so the existing source-form promotion clones that declaration (OD2). The root’s own declaration is read only when the output names no capability the root called: the run’s work is then the root’s own. A pursuit’s root is its router, and its declaration is never what a whole-run composition promotes: the fix of earlier that day read the root’s, so promoting would have cloned `request-capability-from-objective-v3`. A whole-run composition that carries no declaration yet proposes the read from its own page and from Review, and Review says what stands before the promotion and offers it. Promotion keeps its existing declaration semantics; no executor, estate protocol or operations-form promotion is added (that is slice 2).',
  ].join('\n');
  s = s.slice(0, start) + paragraph + s.slice(end);
  s = once(s, '| OD1 | Derive from what OV3’s `act` called, by default | OV3’s declaration: its own operations are its pursuit for any objective |',
    '| OD1 | Derive from what OV3’s `act` called, by default. Amended 2026-11-16: the run bar’s Derive takes the whole run, and its segment is from the call that produced the run’s outcome, as the run’s output names it | OV3’s declaration: its own operations are its pursuit for any objective. A pursuit’s `act` can run several times (run `34193871`: four, reaching three capabilities), so “what `act` called” is the one its output names (`policy/workbench` `retained.producerPointer`) |');
  return s;
});

edit('docs/testing.md', (s) => once(s, '# Testing policy\n\n', [
  '# Testing policy',
  '',
  '**Registered 2026-11-16, whole-run declaration from the outcome producer (flight `frontier-derive-producer-20261116`):** `workbench/composition-promotion-case` v5 and `observed/compose-orchestration` v4 correct what the whole-run cases prove. A whole-run case now states the output its run answered (`run.output`) and the declaration its composition must read (`expect.declaration`); the retained run `34193871` answers its own output, reduced to the members a consumer reads, and its promotion source is the pinned declaration of `generate-executive-financial-report` (the clone case), no longer a fixture named after the root. The shared observer computes, from the events alone, the root’s last call that reached what the output names and holds `producerCall` to it, with a capability the root never called, one only a nested call reached, and no output as counterexamples (`producerFromOutput`). The shared rendered-form crawl follows the whole run’s derive sheet naming that declaration, its read kept pending with the derivation from the producer’s call, the read cancelled and proposed again from the composition’s own Review, approved from the Review’s step, applied with its scenario and cards and the capture kept equal, and that declaration promoted (`declarationFromProducer`; `sourceApplied` and `promotionPrepared` now measure the expected declaration’s capability). The synthetic repeated-branch case keeps the other path: an output that names no capability the root called reads the root’s own declaration. Every earlier hierarchy, order, graph, flow, digest, history and promotion observation stays required. No new suite, outage-critical check, Ring 0 guard, estate protocol or Host API operation is added.',
  '',
  '',
].join('\n')));
