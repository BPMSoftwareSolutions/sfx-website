// Step 2 (implement-estate-promotion): bind the generated implementation and the exact mutation requests to the flight
// before applying them, then apply through the existing declared-change lifecycle and read everything back.
//   node apply.mjs bind      retain sources + exact requests as local-work evidence attached to the recording
//   node apply.mjs apply     content-artifact-change -> engineering-change preflight -> commit -> capability-from-dsl
//   node apply.mjs readback  installed procedure and declaration, compared with the approved artifacts
import crypto from 'node:crypto';
import fs from 'node:fs';
import { observe, failureOf } from '../pin-inputs-and-reuse/estate.mjs';
import { retainLocalWork } from '../pin-inputs-and-reuse/local-evidence.mjs';

const here = (f) => new URL(`./${f}`, import.meta.url);
const sha = (t) => 'sha256:' + crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const canon = (v) => (Array.isArray(v) ? `[${v.map(canon).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}` : JSON.stringify(v));
const sql = fs.readFileSync(here('compose_promotion_step.sql'), 'utf8').replace(/\r\n/g, '\n');
const dsl = fs.readFileSync(here('promote-capability-composition.dsl'), 'utf8');
const verify = (kind) => ({ verificationCapabilityId: 'read-harness-authoring-state', preflight: { input: { changeKind: kind, includeDefinitions: true }, expected: { disposition: 'terminated' } }, route: { resolvedDisposition: 'terminated' } });
const requests = {
  retainSource: { contractId: 'declared-change.v1', changeKind: 'content-artifact-change', payload: { contractId: 'content-artifact-change.v1', artifactKind: 'engineering-source:analysis.compose_promotion_step', text: sql, ...verify('content-artifact-change') } },
  engineeringPreflight: { contractId: 'declared-change.v1', changeKind: 'engineering-change', payload: { contractId: 'engineering-change.v1', sourceDigest: sha(sql), mode: 'preflight', note: 'flight frontier-compose-promotion-20261115 rev 10: analysis.compose_promotion_step (promote-capability-composition)', grantExecuteOn: ['analysis.compose_promotion_step'], ...verify('engineering-change') } },
  engineeringCommit: { contractId: 'declared-change.v1', changeKind: 'engineering-change', payload: { contractId: 'engineering-change.v1', sourceDigest: sha(sql), mode: 'commit', note: 'flight frontier-compose-promotion-20261115 rev 10: analysis.compose_promotion_step (promote-capability-composition)', grantExecuteOn: ['analysis.compose_promotion_step'], ...verify('engineering-change') } },
  engineeringGrant: { contractId: 'declared-change.v1', changeKind: 'engineering-change', grantExecuteOn: ['analysis.compose_promotion_step'], payload: { contractId: 'engineering-change.v1', sourceDigest: sha(sql), mode: 'commit', note: 'flight frontier-compose-promotion-20261115 rev 10: re-apply analysis.compose_promotion_step with EXECUTE for the reader (grantExecuteOn on the declared-change envelope)', ...verify('engineering-change') } },
  declare: { contractId: 'declared-change.v1', changeKind: 'capability-from-dsl', payload: { contractId: 'capability-from-dsl-change.v1', source: dsl, isMcpTooling: true, ...verify('capability-from-dsl') } },
};
const mode = process.argv[2];
const log = [];
const call = async (label, cap, input) => {
  const r = await observe(cap, input);
  const failure = r.exitCode === 0 ? [] : await failureOf(r.runId);
  log.push({ label, capability: cap, runId: r.runId, exitCode: r.exitCode, output: r.output, failure });
  console.log(`${label}: ${cap} run=${r.runId} exit=${r.exitCode} ${JSON.stringify(r.output)?.slice(0, 500)} ${failure.join(' ').slice(0, 800)}`);
  return r;
};

if (mode === 'bind' || mode === 'bind-grant' || mode === 'bind-only') {
  const r = await retainLocalWork({
    stepId: 'implement-estate-promotion', title: mode === 'bind' ? 'Bind the promotion implementation and exact mutation requests before applying' : mode === 'bind-only' ? `Bind the successor request ${process.argv[3]} before applying (deviation D6: the result contract's admission member is unconstrained in the consumer contract, which the generated validators require; the declaration is re-declared so the estate and the consumer hold one schema)` : 'Bind the corrected grant request before applying (deviation D5: grantExecuteOn belongs on the declared-change envelope; the payload member grants nothing and the binding refused EXECUTE in run 89491e6b)',
    events: [
      { at: new Date().toISOString(), kind: 'local.source', path: 'flight-work/frontier-compose-promotion-20261115/work/implement-estate-promotion/compose_promotion_step.sql', digest: sha(sql), bytes: Buffer.byteLength(sql), text: sql },
      { at: new Date().toISOString(), kind: 'local.source', path: 'flight-work/frontier-compose-promotion-20261115/work/implement-estate-promotion/promote-capability-composition.dsl', digest: sha(dsl), bytes: Buffer.byteLength(dsl), text: dsl, compiledRun: '6e41be1c-07ae-6bb4-2a3d-2b55082cb118' },
      ...Object.entries(requests).filter(([name]) => mode === 'bind' || (mode === 'bind-grant' && name === 'engineeringGrant') || (mode === 'bind-only' && name === process.argv[3])).map(([name, body]) => ({ at: new Date().toISOString(), kind: 'mutation.request', name, capability: 'apply-declared-change', requestDigest: sha(JSON.stringify(body)), request: body })),
    ],
    output: { contractId: 'frontier-step-binding.v1', stepId: 'implement-estate-promotion', sqlDigest: sha(sql), dslDigest: sha(dsl), requests: Object.fromEntries(Object.entries(requests).map(([n, b]) => [n, sha(JSON.stringify(b))])), order: Object.keys(requests) },
  });
  console.log(JSON.stringify(r));
} else if (mode === 'apply') {
  const only = process.argv.slice(3);
  for (const [name, body] of Object.entries(requests)) {
    if (only.length && !only.includes(name)) continue;
    const r = await call(name, 'apply-declared-change', body);
    if (r.exitCode !== 0) { console.log('STOPPED at', name); break; }
  }
  fs.writeFileSync(here('apply-log.json'), JSON.stringify(log));
} else if (mode === 'readback') {
  const proc = await call('procedure', 'sql-database-reader', { dataSource: 'sfx-estate-database', resultColumn: 'value', statement: "SELECT (SELECT OBJECT_DEFINITION(OBJECT_ID(N'analysis.compose_promotion_step')) AS definition, (SELECT COUNT(*) FROM sys.database_permissions p WHERE p.major_id = OBJECT_ID(N'analysis.compose_promotion_step') AND p.permission_name = N'EXECUTE' AND p.state = 'G') AS executeGrants FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) AS value;" });
  const def = proc.output?.value?.definition ?? '';
  console.log('installed procedure equals approved source:', def.replace(/\r\n/g, '\n').trim() === sql.trim(), 'execute grants:', proc.output?.value?.executeGrants);
  const doc = await call('declaration', 'read-declared-capability-document', { capabilityId: 'promote-capability-composition', namespaceId: 'sidefx:capabilities' });
  const comp = await call('compiled', 'compile-capability-dsl', { source: dsl });
  console.log('installed declaration equals compiled approved DSL:', canon(doc.output?.document) === canon(comp.output?.document), 'documentDigest', doc.output?.documentDigest);
  const cat = await call('catalog', 'sql-database-reader', { dataSource: 'sfx-estate-database', resultColumn: 'value', statement: "SELECT (SELECT c.capability_id AS capabilityId, c.is_mcp_tooling AS isMcpTooling, MAX(v.capability_version_pk) AS capabilityVersionPk FROM model.capability c JOIN model.capability_version v ON v.capability_pk = c.capability_pk WHERE c.capability_id = N'promote-capability-composition' GROUP BY c.capability_id, c.is_mcp_tooling FOR JSON PATH) AS value;" });
  console.log('catalog', JSON.stringify(cat.output?.value));
  fs.writeFileSync(here('readback-log.json'), JSON.stringify(log.map(({ output, ...l }) => ({ ...l, output: l.label === 'declaration' ? { documentDigest: output?.documentDigest } : l.label === 'procedure' ? { executeGrants: output?.value?.executeGrants, definitionDigest: sha(def) } : output }))));
}
