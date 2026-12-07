// @ts-check
/**
 * Reads the circuits the ontology review lands on from the estate database, beside the run's (which scripts/seed.mjs lays out of the capability
 * console's reads): each finding's capability, the capabilities a status, provider or mechanic was found in, and every version of the families the
 * review reconciles. One read-only pass through the capability console's window on the database (designs/capability-maintenance/scripts/estate.mjs:
 * SELECTs only, signed in as your Azure CLI sign-in), with the console's own queries, laid out by the same function the seed uses
 * (scripts/circuit-of.mjs): only what a circuit draws, each part named by its identity and digest, never a declaration copied whole.
 *
 *   node designs/circuit-maintenance/scripts/capture.mjs                write data/circuits/<id>.json for every circuit the review needs
 *   node designs/circuit-maintenance/scripts/capture.mjs <id> ...       only those
 *   node designs/circuit-maintenance/scripts/capture.mjs --check        write nothing; exit 1 when a kept circuit differs from what the estate gives now
 *
 * Which: data/review/checks.json drawn.circuits, the MCP catalogue's own circuits (data/mcp/catalogue.json circuits), and every version of
 * drawn.families (the family's base and each -vN the estate declares), less the circuits the seed lays out.
 */
import fs from 'node:fs';
import path from 'node:path';
import { read as readEstate } from '../../capability-maintenance/scripts/estate.mjs';
import { circuitOf, DESIGN, read } from './circuit-of.mjs';

const argv = process.argv.slice(2), check = argv.includes('--check');
const named = argv.filter((a) => !a.startsWith('--'));
const REVIEW = read('designs/circuit-maintenance/data/review/checks.json');
const MCP = read('designs/circuit-maintenance/data/mcp/catalogue.json');
const seeded = new Set(fs.readdirSync(path.join(DESIGN, '../capability-maintenance/data/estate')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).concat(['generate-executive-financial-report']));
const parse = (/** @type {string | null} */ text) => { try { return text ? JSON.parse(text) : null; } catch { return null; } };
const digest = (/** @type {string | null} */ hex) => (hex ? `sha256:${String(hex).toLowerCase()}` : null);
const sql = (/** @type {string[]} */ list) => list.map((x) => `N'${String(x).replace(/'/g, "''")}'`).join(',') || `N''`;
const familyOf = (/** @type {string} */ id) => id.replace(/-v\d+$/, '');

// Every version of each family the review reconciles, as the estate declares them.
const [fams] = await readEstate(`SET NOCOUNT ON; SELECT capability_id AS id FROM model.capability WHERE ${REVIEW.drawn.families.map((/** @type {string} */ f) => `capability_id = N'${f}' OR capability_id LIKE N'${f}-v%'`).join(' OR ')} ORDER BY capability_pk;`);
const ids = named.length ? named : [...new Set([...REVIEW.drawn.circuits, ...Object.values(MCP.circuits), ...fams.map((/** @type {any} */ r) => r.id).filter((/** @type {string} */ id) => REVIEW.drawn.families.includes(familyOf(id)))])].filter((id) => !seeded.has(id));

let differs = 0;
for (const id of ids) {
  const [[cap], versions, labels, defs, events, ops, ports, callers, rowsOfFamily] = await readEstate(`SET NOCOUNT ON;
DECLARE @m bigint = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1);
DECLARE @id nvarchar(200) = N'${id.replace(/'/g, "''")}';
DECLARE @c bigint = (SELECT capability_pk FROM model.capability WHERE capability_id = @id);
SELECT c.capability_id AS id, n.namespace_id AS namespace, @m AS model FROM model.capability c JOIN model.identity_namespace n ON n.namespace_pk = c.namespace_pk WHERE c.capability_pk = @c;
SELECT cv.capability_version_pk AS pk, cv.actor, cv.intent, cv.outcome, cv.experience_id AS experienceId,
  CASE WHEN EXISTS (SELECT 1 FROM model.estate_capability ec WHERE ec.estate_model_pk = @m AND ec.capability_version_pk = cv.capability_version_pk) THEN 1 ELSE 0 END AS isCurrent,
  (SELECT MAX(cs.scenario_version_pk) FROM model.capability_scenario cs WHERE cs.capability_version_pk = cv.capability_version_pk) AS scenarioVersion,
  (SELECT MAX(se.execution_authority_version_pk) FROM model.capability_scenario cs JOIN model.scenario_event se ON se.scenario_version_pk = cs.scenario_version_pk WHERE cs.capability_version_pk = cv.capability_version_pk) AS authorityVersion
FROM model.capability_version cv WHERE cv.capability_pk = @c ORDER BY cv.capability_version_pk;
SELECT CASE WHEN l.semantic_object_definition_pk = (SELECT MAX(d.semantic_object_definition_pk) FROM model.estate_definition ed JOIN model.semantic_object_definition d ON d.semantic_object_definition_pk = ed.semantic_object_definition_pk WHERE ed.estate_model_pk = @m AND d.semantic_object_pk = l.semantic_object_pk) THEN 1 ELSE 0 END AS newest
FROM model.definition_version_label l JOIN model.capability c ON c.semantic_object_pk = l.semantic_object_pk WHERE c.capability_pk = @c;
SELECT x.object_kind AS kind, x.namespace_id AS namespace, CONVERT(varchar(64), x.definition_digest, 2) AS digest, x.definition_json AS definition
FROM analysis.v_selected_semantic_definition x WHERE x.estate_model_pk = @m AND (x.declared_id = @id OR x.declared_id = @id + N'.v1') AND x.object_kind IN (N'CAPABILITY', N'SCENARIO', N'EXECUTION_AUTHORITY');
SELECT DISTINCT se.event_id AS id, se.authority_reference_state AS state, se.execution_authority_version_pk AS authorityVersion
FROM model.capability_scenario cs JOIN model.scenario_event se ON se.scenario_version_pk = cs.scenario_version_pk WHERE cs.capability_pk = @c;
SELECT DISTINCT eo.execution_authority_version_pk AS authorityVersion, eo.ordinal, eo.operation_id AS id, eo.operation_kind AS kind, p.port_id AS port
FROM model.capability_scenario cs JOIN model.scenario_event se ON se.scenario_version_pk = cs.scenario_version_pk
JOIN model.execution_operation eo ON eo.execution_authority_version_pk = se.execution_authority_version_pk
LEFT JOIN model.operation_port_invocation opi ON opi.execution_operation_pk = eo.execution_operation_pk LEFT JOIN model.port_version pv ON pv.port_version_pk = opi.port_version_pk LEFT JOIN model.port p ON p.port_pk = pv.port_pk
WHERE cs.capability_pk = @c ORDER BY eo.execution_authority_version_pk, eo.ordinal;
SELECT x.declared_id AS id, x.namespace_id AS namespace, CONVERT(varchar(64), x.definition_digest, 2) AS digest, x.definition_json AS definition
FROM analysis.v_selected_semantic_definition x WHERE x.estate_model_pk = @m AND x.object_kind = N'PORT' AND x.declared_id IN (
  SELECT DISTINCT p.port_id FROM model.capability_scenario cs JOIN model.scenario_event se ON se.scenario_version_pk = cs.scenario_version_pk
  JOIN model.execution_operation eo ON eo.execution_authority_version_pk = se.execution_authority_version_pk JOIN model.operation_port_invocation opi ON opi.execution_operation_pk = eo.execution_operation_pk
  JOIN model.port_version pv ON pv.port_version_pk = opi.port_version_pk JOIN model.port p ON p.port_pk = pv.port_pk WHERE cs.capability_pk = @c);
SELECT DISTINCT x.declared_id AS port, REPLACE(x.namespace_id, N'sidefx:capability:', N'') AS capability
FROM analysis.v_selected_semantic_definition x WHERE x.estate_model_pk = @m AND x.object_kind = N'PORT' AND x.namespace_id <> N'sidefx:capability:' + @id
  AND (x.definition_json LIKE N'%"providerId":"' + @id + N'"%' OR x.definition_json LIKE N'%"providerId": "' + @id + N'"%' OR x.definition_json LIKE N'%"value":"' + @id + N'"%' OR x.definition_json LIKE N'%"value": "' + @id + N'"%');
SELECT capability_id AS id FROM model.capability WHERE capability_id = N'${familyOf(id)}' OR capability_id LIKE N'${familyOf(id)}-v%' ORDER BY capability_pk;`);
  if (!cap) { console.log(`${id}: the estate declares no capability of that ID`); differs += 1; continue; }

  const def = (/** @type {string} */ kind) => defs.find((/** @type {any} */ d) => d.kind === kind);
  const sem = (/** @type {any} */ d) => parse(d?.definition)?.semantics ?? null;
  const capSem = sem(def('CAPABILITY'))?.authority ?? {};
  const scenSem = sem(def('SCENARIO')) ?? {};
  const authSem = sem(def('EXECUTION_AUTHORITY'))?.authority ?? {};
  const tags = (scenSem.scenario?.tags ?? []).map((/** @type {any} */ t) => { const [k, ...v] = String(t.name).slice(1).split(':'); return { kind: k, value: v.join(':') || null }; });
  const tag = (/** @type {string} */ k) => tags.find((/** @type {any} */ t) => t.kind === k)?.value ?? null;
  const current = versions.find((/** @type {any} */ v) => v.isCurrent) ?? versions[versions.length - 1];

  // The operations of the current authority, each with its port's platform, provider and configuration, as the console reads them.
  const portsById = new Map(ports.map((/** @type {any} */ p) => [p.id, { ...p, sem: parse(p.definition)?.semantics ?? {} }]));
  const currentOps = ops.filter((/** @type {any} */ o) => o.authorityVersion === current?.authorityVersion);
  const platformKind = (/** @type {string} */ p) => (/embodiment-plan|run-statement/.test(p) ? 'statement' : /transformation/.test(p) ? 'transformation' : /invocation/.test(p) ? 'invocation' : 'other');
  const operations = currentOps.map((/** @type {any} */ o) => {
    // A step the authority binds itself, with no port invocation of its own (a for-each over the steps an earlier step planned): its provider,
    // port and body capability are on the authority's own operation entry, and it is read from there, not left unbound.
    const entry = (authSem.operations ?? []).find((/** @type {any} */ x) => x.operationId === o.id) ?? {};
    const own = !o.port && !!entry.providerId;
    const p = own ? { sem: {}, digest: def('EXECUTION_AUTHORITY')?.digest } : portsById.get(o.port) ?? { sem: {} };
    const cfg = own ? entry : p.sem.configuration ?? {};
    const platform = own ? entry.bodyCapabilityId ?? null : p.sem.platformCapabilityId ?? null;
    const kind = platformKind(platform ?? '');
    const literal = cfg.expression?.fields?.executionTarget?.value ?? null;
    const calls = kind === 'invocation' ? (cfg.providerId && !/ScenarioKernel/.test(cfg.providerId) ? cfg.providerId : null) : kind === 'transformation' ? literal : null;
    return {
      name: o.id.replace(`${id}.`, ''), port: own ? entry.portId ?? null : o.port, platform, kind, provider: cfg.providerId ?? null, calls,
      dispatch: kind === 'invocation' && !calls ? (cfg.capabilityIdPath ?? null) : null,
      digest: digest(p.digest), config: kind === 'statement' ? String(cfg.statement ?? '') : JSON.stringify(cfg, null, 2), language: kind === 'statement' ? 'sql' : 'plain',
    };
  });
  const providerIds = [...new Set(operations.flatMap((/** @type {any} */ o) => [o.provider, o.calls]).filter(Boolean))];
  const [schemas, variants, provNames, provRows] = await readEstate(`SET NOCOUNT ON;
SELECT c.contract_id AS id, CAST(co.content_bytes AS varchar(max)) AS body FROM model.contract c JOIN model.contract_version cv ON cv.contract_pk = c.contract_pk
  JOIN model.schema_object so ON so.schema_object_pk = cv.schema_object_pk JOIN source.content_object co ON co.content_object_pk = so.content_object_pk
  WHERE c.contract_id IN (${sql([tag('input-contract'), tag('outcome-contract')].filter((x) => x !== null))})
  AND cv.contract_version_pk = (SELECT MAX(cv2.contract_version_pk) FROM model.contract_version cv2 WHERE cv2.contract_pk = c.contract_pk AND cv2.schema_object_pk IS NOT NULL);
SELECT ov.variant_id AS id, ov.classification FROM model.outcome_variant ov WHERE ov.scenario_version_pk = ${Number(current?.scenarioVersion ?? 0)} ORDER BY ov.outcome_variant_pk;
SELECT p.provider_id AS id, pd.name FROM model.provider p JOIN model.provider_definition pd ON pd.provider_pk = p.provider_pk
  WHERE p.provider_id IN (${sql(providerIds)}) AND pd.provider_definition_pk = (SELECT MAX(pd2.provider_definition_pk) FROM model.provider_definition pd2 WHERE pd2.provider_pk = p.provider_pk);
SELECT p.provider_id AS id FROM model.provider p WHERE p.provider_id IN (${sql(providerIds)});`);
  const schemaOf = (/** @type {string | null} */ cid) => parse(schemas.find((/** @type {any} */ s) => s.id === cid)?.body ?? null);
  const typeOf = (/** @type {any} */ p) => (p?.const !== undefined ? 'const' : p?.enum ? 'enum' : Array.isArray(p?.type) ? String(p.type[0]) : p?.type ? String(p.type) : p?.$ref ? 'reference' : 'any');
  const inSchema = schemaOf(tag('input-contract'));
  const view = {
    id, read: { at: new Date().toISOString(), model: Number(cap.model) },
    namespace: cap.namespace, family: familyOf(id), siblings: rowsOfFamily.map((/** @type {any} */ r) => r.id).filter((/** @type {string} */ x) => x !== id),
    name: scenSem.scenario?.name ?? capSem.name ?? id,
    definition: { digest: digest(def('CAPABILITY')?.digest) },
    words: {
      actor: capSem.userStory?.actor ?? null, intent: capSem.userStory?.intent ?? null, outcome: capSem.userStory?.outcome ?? null,
      experience: capSem.experience ? { id: capSem.experience.experienceId ?? null, promise: capSem.experience.promise ?? null } : null,
      columns: { actor: current?.actor ?? null, intent: current?.intent ?? null, outcome: current?.outcome ?? null, experience: current?.experienceId ?? null },
    },
    scenario: { event: events.length ? { id: events[events.length - 1].id, state: events[events.length - 1].state } : null },
    authority: { id: authSem.id ?? tag('event-authority'), version: current?.authorityVersion == null ? 0 : Number(current.authorityVersion), digest: digest(def('EXECUTION_AUTHORITY')?.digest), operations },
    label: labels[0] ? { newest: Boolean(labels[0].newest) } : null,
    providers: providerIds.map((p) => ({ id: p, name: provNames.find((/** @type {any} */ r) => r.id === p)?.name ?? null, role: operations.some((/** @type {any} */ o) => o.calls === p) ? 'capability' : 'platform', declared: provRows.some((/** @type {any} */ r) => r.id === p) })),
    given: { contract: tag('input-contract'), fields: Object.entries(inSchema?.properties ?? {}).map(([name, p]) => ({ name, type: typeOf(p), required: (inSchema?.required ?? []).includes(name) })) },
    then: { contract: tag('outcome-contract'), variants: variants.map((/** @type {any} */ v) => ({ id: v.id, classification: v.classification ?? null })) },
    dependents: callers,
  };
  const c = circuitOf(view, 'designs/circuit-maintenance/scripts/capture.mjs');
  const file = path.join(DESIGN, 'data/circuits', `${id}.json`);
  const was = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  // A kept circuit is as the estate gives it when everything but the moment it was read is the same.
  const same = was && JSON.stringify({ ...was, source: { ...was.source, read: null } }) === JSON.stringify({ ...c, source: { ...c.source, read: null } });
  if (check) { if (!same) { differs += 1; console.log(`differs: data/circuits/${id}.json`); } continue; }
  if (!same) fs.writeFileSync(file, `${JSON.stringify(c, null, 1)}\n`);
  console.log(`${same ? 'same' : 'wrote'} ${id}: ${operations.length} operations, ${c.providers.length} providers, ${c.then.variants.length} outcomes, ${c.identity.callers.length} callers`);
}
if (check) { console.log(differs ? `${differs} circuits differ from the estate` : `all ${ids.length} circuits are as the estate gives them`); process.exit(differs ? 1 : 0); }
