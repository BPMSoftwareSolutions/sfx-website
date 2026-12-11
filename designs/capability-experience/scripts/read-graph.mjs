// @ts-check
/**
 * Reads a capability's scenario graph from the estate, read-only, into data/graphs/<capability>.json (contracts/graph.draft.schema.json): every
 * scenario its current version lists, by id and digest, and each operation of each in order, by name, kind, the port it is bound through and the
 * scenario it runs. Identity and digest only. Through circuit maintenance's read-only window (designs/capability-maintenance/scripts/estate.mjs).
 *
 *   node designs/capability-experience/scripts/read-graph.mjs <capability> [<capability> ...]
 */
import fs from 'node:fs';
import path from 'node:path';
import { read } from '../../capability-maintenance/scripts/estate.mjs';
import { DESIGN } from './model.mjs';

for (const id of process.argv.slice(2)) {
  if (!/^[a-z][a-z0-9-]*$/.test(id)) throw new Error(`read-graph.mjs: ${id} is no capability id`);
  const head = `SET NOCOUNT ON; DECLARE @c bigint = (SELECT capability_pk FROM model.capability WHERE capability_id = N'${id}'); DECLARE @v bigint = (SELECT MAX(capability_version_pk) FROM model.capability_version WHERE capability_pk = @c);`;
  const [[{ v }], scenarios, ops] = await read(`${head} SELECT @v AS v;
    SELECT s.scenario_id AS id, sv.definition_digest AS digest FROM model.capability_scenario cs JOIN model.scenario s ON s.scenario_pk = cs.scenario_pk JOIN model.scenario_version sv ON sv.scenario_version_pk = cs.scenario_version_pk WHERE cs.capability_version_pk = @v ORDER BY s.scenario_id;
    SELECT s.scenario_id AS scenario, eo.ordinal, eo.operation_id AS op, eo.operation_kind AS kind, p.port_id AS port, ts.scenario_id AS runs FROM model.capability_scenario cs JOIN model.scenario s ON s.scenario_pk = cs.scenario_pk JOIN model.scenario_event se ON se.scenario_version_pk = cs.scenario_version_pk JOIN model.execution_operation eo ON eo.execution_authority_version_pk = se.execution_authority_version_pk LEFT JOIN model.operation_port_invocation opi ON opi.execution_operation_pk = eo.execution_operation_pk LEFT JOIN model.port_version pv ON pv.port_version_pk = opi.port_version_pk LEFT JOIN model.port p ON p.port_pk = pv.port_pk LEFT JOIN model.operation_scenario_invocation osi ON osi.execution_operation_pk = eo.execution_operation_pk LEFT JOIN model.scenario_version tv ON tv.scenario_version_pk = osi.target_scenario_version_pk LEFT JOIN model.scenario ts ON ts.scenario_pk = tv.scenario_pk WHERE cs.capability_version_pk = @v ORDER BY s.scenario_id, eo.ordinal;`);
  const doc = {
    $schema: '../../contracts/graph.draft.schema.json',
    capability: id,
    version: Number(v),
    read: { at: new Date().toISOString(), by: 'designs/capability-experience/scripts/read-graph.mjs' },
    scenarios: [...scenarios].sort((a, b) => Number(b.id === id) - Number(a.id === id)).map((s) => ({
      id: s.id, digest: `sha256:${typeof s.digest === 'string' ? s.digest : Buffer.from(s.digest).toString('hex')}`, ...(s.id === id ? { root: true } : {}),
      operations: ops.filter((o) => o.scenario === s.id).map((o) => ({
        name: String(o.op).slice(id.length + 1), kind: o.kind,
        ...(o.kind === 'invoke-port' ? { port: o.port ?? null } : {}), ...(o.kind === 'invoke-scenario' ? { runs: o.runs ?? null } : {}),
      })),
    })),
  };
  fs.mkdirSync(path.join(DESIGN, 'data/graphs'), { recursive: true });
  fs.writeFileSync(path.join(DESIGN, 'data/graphs', `${id}.json`), JSON.stringify(doc, null, 1) + '\n');
  console.log(`read-graph.mjs: ${id} version ${v}: ${doc.scenarios.length} scenarios, ${ops.length} operations`);
}
