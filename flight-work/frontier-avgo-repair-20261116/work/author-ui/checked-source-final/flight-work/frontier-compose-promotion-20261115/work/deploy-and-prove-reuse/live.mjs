// Step 5 (deploy-and-prove-reuse), the live proof after the Compose UI import and promotion: for each case, find the
// website-admitted declaration read and promotion runs, read the promotion result, rediscover the promoted capability,
// apply the generic comparison (test/helpers/composition-promotion.js) to the source and the installed declaration,
// compile the result's DSL and compare it with the installed declaration, then invoke the original and the promoted
// capability with every case input (own run id and idempotency key each) and compare them by the case's rules.
//   node live.mjs <caseId> [--since <iso>] [--skip-invoke]
// Prints one JSON summary; outputs stay in the identity database (their runs), never on disk.
import fs from 'node:fs';
import { eventsOf, observe, runOutput } from '../pin-inputs-and-reuse/estate.mjs';
import { canonical, compareAuthorities } from '../../../../test/helpers/composition-promotion.js';

const [caseId, ...rest] = process.argv.slice(2);
const since = rest.includes('--since') ? rest[rest.indexOf('--since') + 1] : '2026-11-15T00:00:00Z';
const c = JSON.parse(fs.readFileSync(new URL(`../../../../test/fixtures/composition-promotion-cases/${caseId}.json`, import.meta.url), 'utf8'));
const principalId = '565de6d4-ebcd-408b-9359-04d21dc62183';
const ptr = (v, p) => p.split('/').slice(1).reduce((x, k) => (x === undefined || x === null ? undefined : x[k.replace(/~1/g, '/').replace(/~0/g, '~')]), v);
const summary = { caseId, target: c.target.capabilityId, runs: {} };

// 1. The website's runs: the newest completed promotion whose result names this target, and the declaration reads.
const listed = await observe('list-principal-runs', { principalId, limit: 500 });
summary.runs.list = listed.runId;
const mine = listed.output.runs.filter((r) => r.admittedAt >= since);
const promotions = [];
for (const r of mine.filter((x) => x.capabilityId === 'promote-capability-composition')) {
  const o = await runOutput(r.runId);
  if (o.output?.target?.capabilityId === c.target.capabilityId) promotions.push({ ...r, output: o.output });
}
const reads = mine.filter((x) => x.capabilityId === 'read-declared-capability-document' && x.sessionId !== 'ecbf6263-ddd4-47c5-85c5-44f57a0e7295');
const promotion = promotions.sort((a, b) => (a.admittedAt < b.admittedAt ? 1 : -1))[0];
summary.websiteRuns = { promotions: promotions.map((p) => ({ runId: p.runId, admittedAt: p.admittedAt, sessionId: p.sessionId, status: p.output.status })), declarationReads: reads.map((r) => ({ runId: r.runId, admittedAt: r.admittedAt, sessionId: r.sessionId })) };
if (!promotion) { console.log(JSON.stringify({ ...summary, state: 'NO_PROMOTION_RUN' })); process.exit(2); }
const result = promotion.output;
summary.promotion = { runId: promotion.runId, status: result.status, compositionId: result.compositionId, candidate: result.candidate, source: result.source, mapped: result.mapping?.length, dsl: { digest: result.dsl?.digest, bytes: result.dsl?.bytes }, proof: result.proof, disposition: result.disposition, installed: result.installed };

// 2. Rediscovery: the catalog row and the full declaration, read back.
const doc = await observe('read-declared-capability-document', { capabilityId: c.target.capabilityId, namespaceId: 'sidefx:capabilities' });
const cat = await observe('sql-database-reader', { dataSource: 'sfx-estate-database', resultColumn: 'value', statement: `SELECT (SELECT c.capability_id AS capabilityId, c.is_mcp_tooling AS isMcpTooling, MAX(v.capability_version_pk) AS capabilityVersionPk FROM model.capability c JOIN model.capability_version v ON v.capability_pk = c.capability_pk WHERE c.capability_id IN (N'${c.target.capabilityId}', N'${c.source.capabilityId}') GROUP BY c.capability_id, c.is_mcp_tooling FOR JSON PATH) AS value;` });
summary.runs.readback = doc.runId; summary.runs.catalog = cat.runId;
summary.rediscovered = { installed: doc.output?.documentInstalled === true, documentDigest: doc.output?.documentDigest, catalog: cat.output?.value };

// 3. The generic comparison: source vs installed under the reported mapping; the saved candidate's compiled DSL vs installed.
const cmp = compareAuthorities(c.source.document, doc.output?.document ?? {}, c.target.capabilityId, result.mapping);
const compiled = await observe('compile-capability-dsl', { source: result.dsl?.text ?? '' });
summary.runs.compile = compiled.runId;
summary.comparison = {
  ...cmp,
  candidateSourcePinned: result.source?.documentDigest === c.source.documentDigest && result.source?.capabilityRevision === c.source.capabilityRevision,
  compiledEqualsInstalled: canonical(compiled.output?.document) === canonical(doc.output?.document),
  sourceUnchanged: (cat.output?.value ?? []).find((r) => r.capabilityId === c.source.capabilityId)?.capabilityVersionPk === Number(c.source.capabilityRevision),
};

// 4. Reuse: the original and the promoted capability, each input, separate runs and keys; compared by the case's rules.
if (!rest.includes('--skip-invoke')) {
  summary.invocations = [];
  for (const inv of c.invocations) {
    const pair = {};
    for (const [role, cap] of [['original', c.source.capabilityId], ['promoted', c.target.capabilityId]]) {
      const r = await observe(cap, inv.input, { timeout: 900 });
      const o = r.output;
      pair[role] = { runId: r.runId, key: r.key, exitCode: r.exitCode, expectMet: Object.entries(c.comparison.expect).every(([p, v]) => canonical(ptr(o, p)) === canonical(v)), present: c.comparison.present.filter((p) => ptr(o, p) === undefined || ptr(o, p) === null).length === 0, values: Object.fromEntries([...c.comparison.equal].map((p) => [p, ptr(o, p)])), error: r.error?.slice(0, 300) };
    }
    pair.equal = c.comparison.equal.filter((p) => canonical(pair.original.values[p]) !== canonical(pair.promoted.values[p]));
    // Execution: each run's executed operations in logical order (target ids mapped back to the source's) and the nested
    // capabilities it invoked; the same order and the same child selections are required.
    const back = new Map((result.mapping ?? []).map((m) => [m.target, m.source]));
    const shape = async (runId) => {
      const ev = await eventsOf(runId);
      const cells = (ev?.events ?? []).filter((e) => e.kind === 'observation' && e.payload?.cellAltitude === 'mechanic' && typeof e.payload.semanticAddress === 'string');
      const own = cells.filter((e) => !e.payload.parentRootExecutionId && e.rootExecutionId === cells[0]?.rootExecutionId);
      const ops = own.sort((a, b) => (a.payload.logicalOrder ?? 0) - (b.payload.logicalOrder ?? 0)).map((e) => e.payload.semanticAddress.split('/operation/')[1]).map((op) => back.get(op) ?? op);
      const root = cells[0]?.rootExecutionId;
      const nested = [...new Set((ev?.events ?? []).map((e) => e.rootExecutionId ?? e.payload?.rootExecutionId).filter((x) => typeof x === 'string' && x !== root).map((x) => x.replace(/^execution:graph:/, '').replace(/:.*$/, '')))].map((x) => back.get(x) ?? x).sort();
      return { operations: ops, nested, events: ev?.events?.length ?? 0, state: ev?.state?.state ?? null };
    };
    const so = await shape(pair.original.runId), sp = await shape(pair.promoted.runId);
    pair.execution = { original: so, promoted: sp, sameOperationOrder: canonical(so.operations) === canonical(sp.operations) && so.operations.length > 0, sameChildSelections: canonical(so.nested) === canonical(sp.nested) };
    summary.invocations.push({ label: inv.label, ...pair, equalHolds: pair.equal.length === 0 });
  }
}
summary.state = 'MEASURED';
console.log(JSON.stringify(summary));
