// Estate flight revision 2, step 1.3: how Node delivery is selected today. Three concurrent single attempts: the
// declaration of the capability that binds the npm-semver provider, one invocation of it, and the runtime probe (which
// kernel answers). Prints one JSON line per call.
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';

const [decl, satisfies, probe] = await Promise.all([
  observe('read-declared-capability-document', { capabilityId: 'version-satisfies-range', namespaceId: 'sidefx:capabilities' }, { timeout: 120 }),
  observe('version-satisfies-range', { version: '1.2.3', range: '^1.0.0' }, { timeout: 120 }),
  observe('probe-runtime-modules', {}, { timeout: 120 }),
]);
for (const [step, r] of [['declaration', decl], ['invoke-satisfies', satisfies], ['probe', probe]]) {
  console.log(JSON.stringify({ step, runId: r.runId, exitCode: r.exitCode, output: r.output ?? r.text.slice(0, 1500), error: r.error?.slice(0, 1500) }).slice(0, 7000));
}
