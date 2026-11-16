// Step 2 local verification: refusals before effects (prepare and admit bodies through the reader harness).
import fs from 'node:fs';
import { observe, failureOf } from '../pin-inputs-and-reuse/estate.mjs';
import { requestOf, prepare, admit, stateOf } from './harness.mjs';

const c = JSON.parse(fs.readFileSync(new URL('../../../../test/fixtures/composition-promotion-cases/analysis-read-estate-model-identity.json', import.meta.url), 'utf8'));
const target = 'analysis-read-estate-model-identity-compose-clone';
const results = [];
const expectRefusal = async (label, run, code) => {
  const r = await run();
  const msg = r.exitCode === 0 ? '(no refusal)' : (await failureOf(r.runId)).join(' ');
  results.push({ label, runId: r.runId, refused: r.exitCode !== 0 && msg.includes(code), code, message: msg.slice(0, 300) });
};
// A source member the projection does not carry: compile drops it, so the proof differs and refuses.
const extra = structuredClone(c); extra.source.document.extraMember = { kept: true };
{
  const request = requestOf(extra, target);
  const p = await prepare(request);
  const dsl = p.output.value.dispatchRequest.source;
  const comp = await observe('compile-capability-dsl', { source: dsl });
  const st = await stateOf(request);
  await expectRefusal('unprojected member', () => admit(request, { state: st, carrier: { result: comp.output } }, dsl), 'PROMOTION_PROOF_FAILED');
}
// A stale source pin (another capability revision) refuses in prepare.
await expectRefusal('source revision mismatch', () => prepare(requestOf({ ...c, source: { ...c.source, capabilityRevision: '1' } }, target)), 'PROMOTION_SOURCE_REVISION_MISMATCH');
// A candidate whose source and document name different capabilities.
await expectRefusal('source binding mismatch', () => prepare(requestOf({ ...c, source: { ...c.source, capabilityId: 'generate-executive-financial-report' } }, target)), 'PROMOTION_SOURCE_BINDING_MISMATCH');
// The target already declared (the source itself is declared).
await expectRefusal('target exists', () => prepare(requestOf(c, 'generate-executive-financial-report')), 'PROMOTION_TARGET_EXISTS');
// No compiled-equivalence proof case.
await expectRefusal('no proof case', () => prepare(requestOf(c, target, { proof: { cases: [{ caseId: 'installed', kind: 'installed-equivalence' }] } })), 'PROMOTION_PROOF_CASES_INVALID');
// A failed compile (a broken DSL) refuses in admit.
{
  const request = requestOf(c, target);
  const st = await stateOf(request);
  const comp = await observe('compile-capability-dsl', { source: 'capability x\nscenario' });
  await expectRefusal('compile failed', () => admit(request, { state: st, carrier: { result: comp.output } }, 'capability x'), 'PROMOTION_COMPILE_FAILED');
}
console.log(JSON.stringify(results, null, 1));
