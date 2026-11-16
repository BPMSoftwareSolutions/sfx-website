// Working file of this flight: the Ring 0 observer measures the producer call against the events alone.
//   node flight-work/frontier-derive-producer-20261116/work/edit/observer.mjs
import fs from 'node:fs';
const f = 'test/helpers/compose-orchestration.js';
let s = fs.readFileSync(f, 'utf8');
const rep = (a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 100)}`); s = s.replace(a, () => b); };
rep(`import { captureRun } from '../../src/lib/composition-run-capture.js';`, `import { captureRun, producerCall } from '../../src/lib/composition-run-capture.js';`);
rep(`  add('observed/compose-orchestration.schema.json',\`compose orchestration case \${c.caseId}\`,{
    caseId:c.caseId,mode:'root',`, `  // The call a whole-run derivation takes its declaration from, against the events alone: the root's last call that
  // reached what the case's output names at the policy's pointer, as the case expects it; and none for a capability the
  // root never called itself, a capability only a nested call reached, a value that is no capability, or no output.
  const called = new Set(invocations.map((e) => e.payload.rootExecutionId));
  const rootExecution = invocations.map((e) => e.payload.parentRootExecutionId).find((x) => !called.has(x));
  const own = invocations.filter((e) => e.payload.parentRootExecutionId === rootExecution);
  const named = workbenchPolicy.retained.producerPointer.split('/').slice(1).reduce((/** @type {any} */ at, /** @type {string} */ key) => (at && typeof at === 'object' ? at[key] : undefined), c.run.output);
  const lastOwn = (/** @type {unknown} */ id) => own.filter((e) => e.payload.capabilityId === id).at(-1)?.cursor;
  const nestedOnly = invocations.find((e) => e.payload.parentRootExecutionId !== rootExecution && lastOwn(e.payload.capabilityId) === undefined)?.payload.capabilityId;
  const producerFromOutput = producerCall(run, named)?.cursor === lastOwn(named) && lastOwn(named) === c.expect.declaration.call
    && (c.expect.declaration.call === undefined ? c.expect.declaration.capabilityId === c.expect.capabilityId : c.expect.declaration.capabilityId === named)
    && own.every((e) => producerCall(run, e.payload.capabilityId)?.cursor === lastOwn(e.payload.capabilityId))
    && producerCall(run, 'sample-never-called') === undefined && producerCall(run, undefined) === undefined && producerCall(run, { capabilityId: named }) === undefined
    && (nestedOnly === undefined || producerCall(run, nestedOnly) === undefined);
  add('observed/compose-orchestration.schema.json',\`compose orchestration case \${c.caseId}\`,{
    caseId:c.caseId,mode:'root',`);
rep(`digestCoversCapture,provenanceOutsideDigest,editsCarryCapture,captureRestorable,refusalsNamed,...(screens?{screens}:{}),views:{candidate},`, `digestCoversCapture,provenanceOutsideDigest,editsCarryCapture,captureRestorable,refusalsNamed,producerFromOutput,...(screens?{screens}:{}),views:{candidate},`);
fs.writeFileSync(f, s);
console.log('observer ok');
