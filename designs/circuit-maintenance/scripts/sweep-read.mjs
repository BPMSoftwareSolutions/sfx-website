// @ts-check
/**
 * Reads what the repair agent's sweep across both designations draws (data/sweep.json, contract contracts/sweep.draft.schema.json): how many
 * capabilities each designation holds, how every operation of the estate's current model is placed by its kind, and each declaration finding
 * class (data/repairs.json classes) with how many it holds in each designation and real examples by identity and digest. Read-only: it runs
 * SELECT batches through the estate's own reader (designs/capability-maintenance/scripts/estate.mjs) and keeps view data only. What the
 * design authors beside the read (`worked`: the sources a repair is shown on) is kept as it is.
 *
 *   node designs/circuit-maintenance/scripts/sweep-read.mjs                        read the estate, print the counts, write data/sweep.json
 *   node designs/circuit-maintenance/scripts/sweep-read.mjs --catalogue 54,60,39   the active catalogue as /workspace/host-catalog/active
 *                                                                                  answered it (generation, capabilities, routes)
 *   node designs/circuit-maintenance/scripts/sweep-read.mjs --dry                  read and print, write nothing
 */
import fs from 'node:fs';
import path from 'node:path';
import { read } from '../../capability-maintenance/scripts/estate.mjs';
import { DESIGN } from './bundle.mjs';

const args = process.argv.slice(2);
const FILE = path.join(DESIGN, 'data/sweep.json');
const kept = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
const cat = args.includes('--catalogue') ? args[args.indexOf('--catalogue') + 1].split(',').map(Number) : null;

const DECL = `DECLARE @m bigint = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1);`;
const CUR = `WITH cur AS (SELECT c.capability_pk, c.capability_id, n.namespace_id AS ns, ec.capability_version_pk AS cv, v.definition_digest AS digest FROM model.capability c
  JOIN model.identity_namespace n ON n.namespace_pk = c.namespace_pk JOIN model.estate_capability ec ON ec.capability_pk = c.capability_pk AND ec.estate_model_pk = @m
  JOIN model.capability_version v ON v.capability_version_pk = ec.capability_version_pk)`;
const OPS = `FROM cur JOIN model.capability_scenario cs ON cs.capability_version_pk = cur.cv JOIN model.scenario_event se ON se.scenario_version_pk = cs.scenario_version_pk
  JOIN model.execution_operation eo ON eo.execution_authority_version_pk = se.execution_authority_version_pk LEFT JOIN model.operation_port_invocation opi ON opi.execution_operation_pk = eo.execution_operation_pk`;
const KIND = `CASE WHEN eo.operation_kind = N'invoke-port' AND opi.execution_operation_pk IS NULL THEN N'invoke-port-unbound' ELSE eo.operation_kind END`;

const [designations, ops, unpublished, unpubEx, unresolved, partial, opEx, unbound] = await read(`SET NOCOUNT ON; ${DECL} ${CUR}
SELECT ns AS id, COUNT(*) AS capabilities FROM cur GROUP BY ns ORDER BY ns;
${CUR} SELECT cur.ns, ${KIND} AS kind, COUNT(*) AS n ${OPS} GROUP BY cur.ns, ${KIND};
${CUR} SELECT cur.ns, COUNT(*) AS n, SUM(CASE WHEN s.n = 0 THEN 1 ELSE 0 END) AS noScenario, SUM(CASE WHEN p.n > 0 THEN 1 ELSE 0 END) AS platform
  FROM cur CROSS APPLY (SELECT COUNT(*) AS n FROM model.capability_scenario cs WHERE cs.capability_version_pk = cur.cv) s
  CROSS APPLY (SELECT COUNT(*) AS n FROM model.provider_capability_implementation pi WHERE pi.capability_version_pk = cur.cv AND pi.role = N'PLATFORM') p WHERE NOT EXISTS (SELECT 1 FROM model.capability_scenario cs JOIN model.scenario_event se ON se.scenario_version_pk = cs.scenario_version_pk WHERE cs.capability_version_pk = cur.cv) GROUP BY cur.ns;
${CUR} SELECT TOP 3 cur.capability_id AS id, cur.ns, cur.digest, pr.provider_id AS provider FROM cur JOIN model.provider_capability_implementation p ON p.capability_version_pk = cur.cv AND p.role = N'PLATFORM'
  JOIN model.provider_definition pd ON pd.provider_definition_pk = p.provider_definition_pk JOIN model.provider pr ON pr.provider_pk = pd.provider_pk
  WHERE cur.capability_id IN (N'cpython-wheel-memory-v1-port.v1', N'opentofu-plan-port.v1', N'semver-satisfies-port.v1') ORDER BY cur.capability_id;
${CUR} SELECT cur.capability_id AS id, cur.ns, cur.digest, SUM(CASE WHEN si.contract_reference_state = N'UNRESOLVED' THEN 1 ELSE 0 END) AS inputs, SUM(CASE WHEN se.authority_reference_state = N'UNRESOLVED' THEN 1 ELSE 0 END) AS authorities
  FROM cur JOIN model.capability_scenario cs ON cs.capability_version_pk = cur.cv LEFT JOIN model.scenario_input si ON si.scenario_version_pk = cs.scenario_version_pk LEFT JOIN model.scenario_event se ON se.scenario_version_pk = cs.scenario_version_pk
  WHERE si.contract_reference_state = N'UNRESOLVED' OR se.authority_reference_state = N'UNRESOLVED' GROUP BY cur.capability_id, cur.ns, cur.digest ORDER BY cur.capability_id;
${CUR} SELECT cur.ns, COUNT(*) AS n, MAX(x.scenarios) AS most FROM cur CROSS APPLY (SELECT COUNT(*) AS scenarios FROM model.capability_scenario cs WHERE cs.capability_version_pk = cur.cv) x WHERE x.scenarios > 1 GROUP BY cur.ns;
${CUR} SELECT k.kind, k.id, k.ns, k.digest, k.op FROM (SELECT ${KIND} AS kind, cur.capability_id AS id, cur.ns, cur.digest, eo.operation_id AS op, ROW_NUMBER() OVER (PARTITION BY ${KIND} ORDER BY cur.capability_id, eo.ordinal) AS r ${OPS}) k WHERE k.r = 1 AND k.kind <> N'invoke-port';
SELECT ea.execution_authority_id AS authority, n.namespace_id AS ns, eav.definition_digest AS digest, eo.operation_id AS op FROM model.execution_operation eo
  LEFT JOIN model.operation_port_invocation opi ON opi.execution_operation_pk = eo.execution_operation_pk JOIN model.execution_authority_version eav ON eav.execution_authority_version_pk = eo.execution_authority_version_pk
  JOIN model.execution_authority ea ON ea.execution_authority_pk = eav.execution_authority_pk JOIN model.identity_namespace n ON n.namespace_pk = ea.namespace_pk
  WHERE eo.operation_kind = N'invoke-port' AND opi.execution_operation_pk IS NULL ORDER BY ea.execution_authority_id, eo.ordinal;`);

// The catalogue's capabilities the estate declares too: the catalogue's kept capabilities (designs/api-catalogue-maintenance/data/catalogue.json,
// read as a file), looked up in the estate by name.
const commands = JSON.parse(fs.readFileSync(path.join(DESIGN, '../api-catalogue-maintenance/data/catalogue.json'), 'utf8')).commands.map((/** @type {any} */ c) => c.id);
const [both] = await read(`SET NOCOUNT ON; ${DECL} ${CUR} SELECT capability_id AS id FROM cur WHERE capability_id IN (${commands.map((/** @type {string} */ c) => `N'${c.replace(/'/g, "''")}'`).join(', ')}) ORDER BY capability_id;`);
const byNs =(/** @type {any[]} */ rows, /** @type {string} */ ns) => rows.filter((r) => r.ns === ns);
const opsOf = (/** @type {string} */ ns, /** @type {string} */ kind) => Number(byNs(ops, ns).find((r) => r.kind === kind)?.n ?? 0);
const ex = (/** @type {any} */ r) => ({ id: r.id, digest: r.digest, ...(r.op ? { operation: r.op } : {}) });
const kinds = [...new Set(ops.map((/** @type {any} */ r) => r.kind))].sort();
// A class holds in each estate designation; its route and words are data/repairs.json's.
const estate = designations.map((/** @type {any} */ d) => d.id);
const per = (/** @type {(ns: string) => number} */ count, /** @type {(ns: string) => any[]} */ examples) => estate.map((ns) => ({ designation: ns, count: count(ns), examples: examples(ns) })).filter((x) => x.count);
const exOp = (/** @type {string} */ kind) => (/** @type {string} */ ns) => opEx.filter((/** @type {any} */ r) => r.kind === kind && r.ns === ns).map(ex);

const sweep = {
  $schema: '../contracts/sweep.draft.schema.json',
  about: kept.about ?? 'The repair agent\'s sweep across both designations.',
  read: { tool: 'designs/circuit-maintenance/scripts/sweep-read.mjs', at: new Date().toISOString().slice(0, 10), from: ['estate database (current model)', ...(cat ? ['/workspace/host-catalog/active'] : kept.read?.from?.slice(1) ?? [])] },
  designations: [
    ...designations.map((/** @type {any} */ d) => ({ id: d.id, store: 'estate', capabilities: d.capabilities, operations: Object.fromEntries(kinds.map((k) => [k, opsOf(d.id, k)]).filter(([, n]) => n)) })),
    ...(cat ? [{ id: 'api-catalogue', store: 'catalogue', generation: cat[0], capabilities: cat[1], routes: cat[2] }] : kept.designations?.filter((/** @type {any} */ d) => d.store === 'catalogue') ?? []).map((/** @type {any} */ d) => ({ ...d, shared: both.map((/** @type {any} */ r) => r.id) })),
  ],
  findings: [
    ...per((ns) => Number(byNs(unpublished, ns)[0]?.n ?? 0) + byNs(unresolved, ns).length, (ns) => [...unpubEx.filter((/** @type {any} */ r) => r.ns === ns).map((/** @type {any} */ r) => ({ ...ex(r), provider: r.provider })), ...byNs(unresolved, ns).slice(0, 3).map(ex)]).map((x) => ({ class: 'boundary-unpublished', ...x, ...(byNs(unpublished, x.designation)[0] ? { platform: byNs(unpublished, x.designation)[0].platform, noScenario: byNs(unpublished, x.designation)[0].noScenario } : {}), ...(byNs(unresolved, x.designation).length ? { unresolved: byNs(unresolved, x.designation).length } : {}) })),
    ...per((ns) => opsOf(ns, 'invoke-scenario'), exOp('invoke-scenario')).map((x) => ({ class: 'scenario-call-unread', ...x })),
    ...per((ns) => Number(byNs(partial, ns)[0]?.n ?? 0), () => []).map((x) => ({ class: 'graph-partial', ...x, most: byNs(partial, x.designation)[0].most })),
    ...per((ns) => opsOf(ns, 'for-each') + opsOf(ns, 'project-state'), (ns) => [...exOp('for-each')(ns), ...exOp('project-state')(ns)]).map((x) => ({ class: 'operation-unread', ...x })),
  ],
  // An invoke-port bound to no port, wherever the estate keeps one: in no current capability, so each is named by its authority.
  unbound: unbound.map((/** @type {any} */ r) => ({ authority: r.authority, namespace: r.ns, digest: r.digest, operation: r.op })),
  worked: kept.worked ?? {},
};
// graph-partial's examples: a capability of the most scenarios, read by name.
for (const f of sweep.findings.filter((x) => x.class === 'graph-partial')) {
  const [rows] = await read(`SET NOCOUNT ON; ${DECL} ${CUR} SELECT TOP 1 cur.capability_id AS id, cur.digest, x.scenarios FROM cur CROSS APPLY (SELECT COUNT(*) AS scenarios FROM model.capability_scenario cs WHERE cs.capability_version_pk = cur.cv) x WHERE cur.ns = N'${f.designation}' AND x.scenarios > 1 ORDER BY x.scenarios DESC, cur.capability_id;`);
  f.examples = rows.map((/** @type {any} */ r) => ({ id: r.id, digest: r.digest, scenarios: r.scenarios }));
}
for (const d of sweep.designations) console.log(`${d.id}: ${d.capabilities} capabilities${d.operations ? ' ' + JSON.stringify(d.operations) : ''}`);
for (const f of sweep.findings) console.log(`${f.class} in ${f.designation}: ${f.count} (${f.examples.map((/** @type {any} */ e) => e.id).join(', ')})`);
console.log(`unbound invoke-ports: ${sweep.unbound.length}, in ${new Set(sweep.unbound.map((x) => x.authority)).size} authorities`);
if (!args.includes('--dry')) { fs.writeFileSync(FILE, JSON.stringify(sweep, null, 2) + '\n'); console.log('wrote data/sweep.json'); }
