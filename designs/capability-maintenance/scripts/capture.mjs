// @ts-check
/**
 * The estate as the capability console's screens draw it: one read-only pass over the estate database (scripts/estate.mjs) that writes the view data the
 * console's workspaces read, each document under its draft contract:
 *
 *   data/catalogue/catalogue.json        every capability the estate declares, one compact row each, grouped by family, with the catalogue's health
 *                                        (contracts/catalogue.draft.schema.json)
 *   data/capabilities/<capability>.json one capability whole, as its console draws it: what the catalogue keeps for it, its words, scenario and tags, its
 *                                        contracts, versions and label, its operations with their ports, platforms and providers, what it calls, who
 *                                        calls it, and the checks the estate's rules make of it (contracts/capability.draft.schema.json)
 *
 *   node designs/capability-maintenance/scripts/capture.mjs [<capability> ...]   read the catalogue and each capability named (default: the two the
 *                                                                                  console is built on), and write their view data
 *
 * Signed in as your Azure CLI sign-in (`az login`), as the local proof is. Only SELECTs are sent (estate.mjs refuses anything else). A capability's
 * definitions are named by digest and read where the estate keeps them; the view data holds only what a screen draws (an id, a digest, a word, a count,
 * one port's configuration), never a definition copied whole. Runs are not in the estate database: data/runs/<capability>.json is kept by hand from the
 * repository's own records, each run with the file that records it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { read, ROOT } from './estate.mjs';

const DESIGN = path.join(ROOT, 'designs/capability-maintenance');
const CATALOGUE = path.join(DESIGN, 'data/catalogue'), CAPABILITIES = path.join(DESIGN, 'data/capabilities');
const EMBLEMS = path.join(ROOT, 'designs/infographic-layer/data/emblems');
const DEFAULT = ['generate-executive-financial-report', 'generate-executive-financial-report-v12'];
const ids = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT;
/** How many rows a page of a catalogue queue holds (data/console/console.json page). */
const PAGE = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/console/console.json'), 'utf8')).page;
for (const id of ids) if (!/^[a-z0-9][a-z0-9.-]*$/.test(id)) throw new Error(`not a capability id: ${id}`);

/** A provider's or capability's emblem, by the estate object its recipe names (the infographic layer's emblems set). */
const emblemOf = new Map(fs.readdirSync(EMBLEMS).filter((n) => n.endsWith('.json')).map((n) => {
  const r = JSON.parse(fs.readFileSync(path.join(EMBLEMS, n), 'utf8'));
  return [r.subject?.id, path.basename(n, '.json')];
}).filter(([k]) => k));

/** A definition's JSON, in either of the two shapes the estate keeps (nested, or with dotted address keys). @param {string | null} text */
const parse = (text) => { try { return text ? JSON.parse(text) : null; } catch { return null; } };
/** The family a capability belongs to: its id without a trailing -v<n>. @param {string} id */
const familyOf = (id) => id.replace(/-v\d+$/, '');
/** Lowercase hex as a digest. @param {string | null | undefined} hex */
const digest = (hex) => (hex ? `sha256:${String(hex).toLowerCase()}` : null);

// The catalogue: every capability, one row each, with what the maintenance views filter by.
const [rows, [estateWide]] = await read(`SET NOCOUNT ON;
DECLARE @m bigint = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1);
SELECT c.capability_id AS id, c.is_mcp_tooling AS tooling, c.is_technical_debt AS debt,
  (CASE WHEN c.relevant_inquery_1 IS NULL THEN 0 ELSE 1 END) + (CASE WHEN c.relevant_inquery_2 IS NULL THEN 0 ELSE 1 END) + (CASE WHEN c.relevant_inquery_3 IS NULL THEN 0 ELSE 1 END) AS inquiries,
  CASE WHEN c.silent_failures_report_md IS NULL THEN NULL WHEN c.silent_failures_resolved_date IS NULL THEN N'open' ELSE N'resolved' END AS silent,
  CASE WHEN c.skill_md IS NULL THEN 0 ELSE 1 END AS skill,
  (SELECT COUNT(*) FROM model.capability_version v WHERE v.capability_pk = c.capability_pk) AS versions,
  CASE WHEN EXISTS (SELECT 1 FROM model.estate_capability ec WHERE ec.estate_model_pk = @m AND ec.capability_pk = c.capability_pk) THEN 1 ELSE 0 END AS isCurrent
FROM model.capability c ORDER BY c.capability_id;
WITH nd AS (SELECT d.semantic_object_pk, MAX(d.semantic_object_definition_pk) AS newest FROM model.estate_definition ed JOIN model.semantic_object_definition d ON d.semantic_object_definition_pk = ed.semantic_object_definition_pk
  WHERE ed.estate_model_pk = @m AND d.object_kind = N'CAPABILITY' GROUP BY d.semantic_object_pk)
SELECT (SELECT COUNT(*) FROM model.estate_capability ec JOIN model.capability_version cv ON cv.capability_version_pk = ec.capability_version_pk WHERE ec.estate_model_pk = @m AND cv.intent IS NOT NULL) AS words,
  (SELECT COUNT(*) FROM model.estate_capability ec WHERE ec.estate_model_pk = @m) AS versions,
  (SELECT COUNT(*) FROM model.definition_version_label l JOIN model.capability c ON c.semantic_object_pk = l.semantic_object_pk LEFT JOIN nd ON nd.semantic_object_pk = l.semantic_object_pk WHERE nd.newest IS NULL OR l.semantic_object_definition_pk <> nd.newest) AS stale,
  (SELECT COUNT(*) FROM model.definition_version_label l JOIN model.capability c ON c.semantic_object_pk = l.semantic_object_pk) AS labels;`);
// Each capability once, keyed by its id; its group is the first word of its id (read, generate, verify ...), and a capability named as a version of
// another the estate declares (generate-executive-financial-report-v12) is that one's lineage.
const declared = new Set(rows.map((r) => r.id));
/** @type {Record<string, any>} */
const byId = {};
// A row says only what is so: a member that would be null or false is left out (the catalogue contract says what each absence means).
for (const r of rows) byId[r.id] = Object.fromEntries(Object.entries({
  tooling: Boolean(r.tooling), debt: r.debt === null ? 'unset' : Boolean(r.debt), inquiries: Number(r.inquiries), silent: r.silent ?? null,
  versions: Number(r.versions), lineage: familyOf(r.id) !== r.id && declared.has(familyOf(r.id)) ? familyOf(r.id) : null, console: ids.includes(r.id),
}).filter(([k, v]) => v !== null && v !== false || k === 'debt'));
const groupOf = (/** @type {string} */ id) => id.split('-')[0];
const all = Object.keys(byId);
const where = (/** @type {(r: any) => boolean} */ f) => all.filter((id) => f(byId[id]));
const unfilled = (/** @type {any} */ r) => r.inquiries < 3 || r.debt === 'unset';
// What needs attention, the most urgent first: offered to OV3 with values missing, an open silent-failure report, a superseded version, then any value missing.
const rank = (/** @type {any} */ r) => (r.tooling && unfilled(r) ? 0 : r.silent === 'open' ? 1 : r.lineage ? 2 : 3);
/** @type {Record<string, { size: number, tooling: number, attention: number, ids: string[] }>} */
const groups = {};
for (const id of all) { const g = (groups[groupOf(id)] ??= { size: 0, tooling: 0, attention: 0, ids: [] }); g.size++; g.tooling += Number(Boolean(byId[id].tooling)); g.attention += Number(unfilled(byId[id]) || byId[id].silent === 'open'); g.ids.push(id); }
const catalogue = {
  $schema: '../../contracts/catalogue.draft.schema.json',
  read: { at: new Date().toISOString(), tool: 'designs/capability-maintenance/scripts/capture.mjs' },
  health: {
    declared: rows.length,
    tooling: where((r) => r.tooling).length,
    debt: where((r) => r.debt === true).length,
    'debt-unset': where((r) => r.debt === 'unset').length,
    'inquiries-missing': where((r) => r.inquiries < 3).length,
    'inquiries-none': where((r) => r.inquiries === 0).length,
    silent: where((r) => r.silent === 'open').length,
    skills: rows.filter((r) => r.skill).length,
    lineage: where((r) => Boolean(r.lineage)).length,
    attention: where((r) => unfilled(r) || r.silent === 'open').length,
    'tooling-unfilled': where((r) => r.tooling && unfilled(r)).length,
    'current-versions': Number(estateWide.versions),
    'words-in-columns': Number(estateWide.words),
    labels: Number(estateWide.labels),
    'labels-stale': Number(estateWide.stale),
  },
  consoles: ids,
  rows: byId,
  // Each queue in pages of the console's page size (data/console/console.json page), so a page of the catalogue draws one page of one queue.
  facets: Object.fromEntries(Object.entries({
    urgent: where((r) => Boolean(r.tooling) && unfilled(r)),
    attention: where((r) => unfilled(r) || r.silent === 'open').sort((a, b) => rank(byId[a]) - rank(byId[b]) || a.localeCompare(b)),
    tooling: where((r) => r.tooling),
    lineage: where((r) => Boolean(r.lineage)),
    debt: where((r) => r.debt === true),
    silent: where((r) => r.silent === 'open'),
  }).map(([f, list]) => [f, { size: list.length, pages: Array.from({ length: Math.ceil(list.length / PAGE) }, (_, i) => list.slice(i * PAGE, (i + 1) * PAGE)) }])),
  groups: Object.entries(groups).sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0])).map(([id, g]) => ({ id, ...g })),
};
fs.mkdirSync(CATALOGUE, { recursive: true });
fs.writeFileSync(path.join(CATALOGUE, 'catalogue.json'), `${JSON.stringify(catalogue)}\n`);
console.log(`catalogue: ${rows.length} capabilities in ${catalogue.groups.length} groups, ${catalogue.health.attention} needing attention`);

for (const id of ids) {
  const [[cap], versions, labels, defs, events, ops, ports, callers, media, rowsOfFamily] = await read(`SET NOCOUNT ON;
DECLARE @m bigint = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1);
DECLARE @id nvarchar(200) = N'${id}';
DECLARE @c bigint = (SELECT capability_pk FROM model.capability WHERE capability_id = @id);
SELECT c.capability_id AS id, n.namespace_id AS namespace, c.is_mcp_tooling AS tooling, c.relevant_inquery_1 AS i1, c.relevant_inquery_2 AS i2, c.relevant_inquery_3 AS i3,
  c.skill_md AS skill, c.silent_failures_report_md AS silent, c.silent_failures_resolved_date AS silentResolved, c.generate_summary AS summary,
  c.is_technical_debt AS debt, c.technical_debt_reason AS debtReason, @m AS model
FROM model.capability c JOIN model.identity_namespace n ON n.namespace_pk = c.namespace_pk WHERE c.capability_pk = @c;
SELECT cv.capability_version_pk AS pk, CONVERT(varchar(64), cv.definition_digest, 2) AS digest, cv.actor, cv.intent, cv.outcome, cv.experience_id AS experienceId,
  cv.experience_actor AS experienceActor, cv.experience_promise AS experiencePromise,
  CASE WHEN EXISTS (SELECT 1 FROM model.estate_capability ec WHERE ec.estate_model_pk = @m AND ec.capability_version_pk = cv.capability_version_pk) THEN 1 ELSE 0 END AS isCurrent,
  (SELECT MAX(cs.scenario_version_pk) FROM model.capability_scenario cs WHERE cs.capability_version_pk = cv.capability_version_pk) AS scenarioVersion,
  (SELECT MAX(se.execution_authority_version_pk) FROM model.capability_scenario cs JOIN model.scenario_event se ON se.scenario_version_pk = cs.scenario_version_pk WHERE cs.capability_version_pk = cv.capability_version_pk) AS authorityVersion
FROM model.capability_version cv WHERE cv.capability_pk = @c ORDER BY cv.capability_version_pk;
SELECT l.version_label AS label, CONVERT(varchar(64), l.definition_digest, 2) AS digest,
  CASE WHEN l.semantic_object_definition_pk = (SELECT MAX(d.semantic_object_definition_pk) FROM model.estate_definition ed JOIN model.semantic_object_definition d ON d.semantic_object_definition_pk = ed.semantic_object_definition_pk WHERE ed.estate_model_pk = @m AND d.semantic_object_pk = l.semantic_object_pk) THEN 1 ELSE 0 END AS newest,
  (SELECT CONVERT(varchar(64), d.definition_digest, 2) FROM model.semantic_object_definition d WHERE d.semantic_object_definition_pk = (SELECT MAX(d2.semantic_object_definition_pk) FROM model.estate_definition ed JOIN model.semantic_object_definition d2 ON d2.semantic_object_definition_pk = ed.semantic_object_definition_pk WHERE ed.estate_model_pk = @m AND d2.semantic_object_pk = l.semantic_object_pk)) AS newestDigest
FROM model.definition_version_label l JOIN model.capability c ON c.semantic_object_pk = l.semantic_object_pk WHERE c.capability_pk = @c;
SELECT x.object_kind AS kind, x.namespace_id AS namespace, x.declared_id AS id, CONVERT(varchar(64), x.definition_digest, 2) AS digest, LEN(x.definition_json) AS bytes, x.definition_json AS definition
FROM analysis.v_selected_semantic_definition x WHERE x.estate_model_pk = @m AND (x.declared_id = @id OR x.declared_id = @id + N'.v1') AND x.object_kind IN (N'CAPABILITY', N'FEATURE', N'SCENARIO', N'EXECUTION_AUTHORITY', N'CAPABILITY_DOCUMENT');
SELECT DISTINCT se.event_id AS id, se.responsibility, se.authority_reference_state AS state, se.execution_authority_version_pk AS authorityVersion, cs.scenario_version_pk AS scenarioVersion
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
SELECT r.purpose, r.state FROM media.v_requirement r WHERE r.object_kind = N'CAPABILITY' AND r.is_current = 1 AND r.declared_id = @id;
SELECT capability_id AS id FROM model.capability WHERE capability_id LIKE N'${familyOf(id)}%' ORDER BY capability_pk;`);
  if (!cap) throw new Error(`the estate declares no capability ${id}`);

  const def = (/** @type {string} */ kind) => defs.find((d) => d.kind === kind);
  /** @param {any} d */
  const sem = (d) => { const j = parse(d?.definition); return j?.semantics ?? null; };
  const capSem = sem(def('CAPABILITY'))?.authority ?? {};
  const scenSem = sem(def('SCENARIO')) ?? {};
  const featSem = sem(def('FEATURE')) ?? {};
  const authSem = sem(def('EXECUTION_AUTHORITY'))?.authority ?? {};
  const docSem = sem(def('CAPABILITY_DOCUMENT')) ?? {};
  const tags = (scenSem.scenario?.tags ?? []).map((/** @type {any} */ t) => { const [k, ...v] = String(t.name).slice(1).split(':'); return { kind: k, value: v.join(':') || null }; });
  const tag = (/** @type {string} */ k) => tags.find((/** @type {any} */ t) => t.kind === k)?.value ?? null;
  const current = versions.find((v) => v.isCurrent) ?? versions[versions.length - 1];

  // The operations of the current authority, each with its port's platform, provider and configuration; the platforms by what they do.
  const portsById = new Map(ports.map((p) => [p.id, { ...p, sem: parse(p.definition)?.semantics ?? {} }]));
  const currentOps = ops.filter((o) => o.authorityVersion === current?.authorityVersion);
  const platformKind = (/** @type {string} */ p) => (/embodiment-plan|run-statement/.test(p) ? 'statement' : /transformation/.test(p) ? 'transformation' : /invocation/.test(p) ? 'invocation' : 'other');
  const operations = currentOps.map((o) => {
    const p = portsById.get(o.port) ?? { sem: {} };
    const cfg = p.sem.configuration ?? {};
    const platform = p.sem.platformCapabilityId ?? null;
    const kind = platformKind(platform ?? '');
    const literal = cfg.expression?.fields?.executionTarget?.value ?? null;
    const calls = kind === 'invocation' ? (cfg.providerId && !/ScenarioKernel/.test(cfg.providerId) ? cfg.providerId : null) : kind === 'transformation' ? literal : null;
    const provider = cfg.providerId ?? null;
    const config = kind === 'statement' ? String(cfg.statement ?? '') : JSON.stringify(cfg, null, 2);
    return {
      ordinal: Number(o.ordinal) + (currentOps.some((x) => Number(x.ordinal) === 0) ? 1 : 0), id: o.id, name: o.id.replace(`${id}.`, ''), port: o.port, platform, kind,
      provider, calls, dispatch: kind === 'invocation' && !calls ? (cfg.capabilityIdPath ?? null) : null,
      emblem: emblemOf.get(calls ?? provider ?? '') ?? null, digest: digest(p.digest), namespace: p.namespace ?? null, config, language: kind === 'statement' ? 'sql' : 'plain', // the layer's grammars (src/policy/learning-source.json) have none for JSON
    };
  });

  // Each version's operations against the one before it: what was added, what was removed, by operation name.
  const opsOf = (/** @type {any} */ av) => ops.filter((o) => o.authorityVersion === av).map((o) => o.id.replace(`${id}.`, ''));
  const versionRows = versions.map((v, i) => {
    const mine = opsOf(v.authorityVersion), before = i ? opsOf(versions[i - 1].authorityVersion) : [];
    return {
      pk: Number(v.pk), n: i + 1, digest: digest(v.digest), current: Boolean(v.isCurrent), scenario: v.scenarioVersion === null ? null : Number(v.scenarioVersion),
      authority: v.authorityVersion === null ? null : Number(v.authorityVersion), operations: mine.length,
      added: i ? mine.filter((x) => !before.includes(x)) : [], removed: i ? before.filter((x) => !mine.includes(x)) : [],
    };
  });

  // The providers the operations bind, with what the estate says of each.
  const providerIds = [...new Set(operations.flatMap((o) => [o.provider, o.calls]).filter(Boolean))];
  const [provRows] = providerIds.length ? await read(`SET NOCOUNT ON; SELECT p.provider_id AS id, p.is_technical_debt AS debt FROM model.provider p WHERE p.provider_id IN (${providerIds.map((p) => `N'${String(p).replace(/'/g, "''")}'`).join(',')});
SELECT c.capability_id AS id, c.is_mcp_tooling AS tooling, c.is_technical_debt AS debt FROM model.capability c WHERE c.capability_id IN (${providerIds.map((p) => `N'${String(p).replace(/'/g, "''")}'`).join(',')});`) : [[]];
  // What the circuit draws besides: the input contract's fields and the output contract's statuses (each schema read where the estate keeps it, by
  // its content object), the scenario's outcome variants, each provider's declared name, and the input, event and outcome of every capability on
  // either side of this one (its callers and the capabilities it calls), from their own root scenarios' tags.
  const sql = (/** @type {string[]} */ list) => list.map((x) => `N'${String(x).replace(/'/g, "''")}'`).join(',') || `N''`;
  const neighbourIds = [...new Set([...callers.map((c) => c.capability), ...operations.map((o) => o.calls).filter(Boolean)])];
  const [schemas, variants, provNames, neighbourScenarios] = await read(`SET NOCOUNT ON;
DECLARE @m bigint = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1);
SELECT c.contract_id AS id, CAST(co.content_bytes AS varchar(max)) AS body FROM model.contract c JOIN model.contract_version cv ON cv.contract_pk = c.contract_pk
  JOIN model.schema_object so ON so.schema_object_pk = cv.schema_object_pk JOIN source.content_object co ON co.content_object_pk = so.content_object_pk
  WHERE c.contract_id IN (${sql([tag('input-contract'), tag('outcome-contract')].filter((x) => x !== null))})
  AND cv.contract_version_pk = (SELECT MAX(cv2.contract_version_pk) FROM model.contract_version cv2 WHERE cv2.contract_pk = c.contract_pk AND cv2.schema_object_pk IS NOT NULL);
SELECT ov.variant_id AS id, ov.terminal, ov.classification FROM model.outcome_variant ov WHERE ov.scenario_version_pk = ${Number(current?.scenarioVersion ?? 0)} ORDER BY ov.outcome_variant_pk;
SELECT p.provider_id AS id, pd.name FROM model.provider p JOIN model.provider_definition pd ON pd.provider_pk = p.provider_pk
  WHERE p.provider_id IN (${sql(providerIds)}) AND pd.provider_definition_pk = (SELECT MAX(pd2.provider_definition_pk) FROM model.provider_definition pd2 WHERE pd2.provider_pk = p.provider_pk);
SELECT x.declared_id AS id, x.definition_json AS definition FROM analysis.v_selected_semantic_definition x
  WHERE x.estate_model_pk = @m AND x.object_kind = N'SCENARIO' AND x.declared_id IN (${sql(neighbourIds)});`);
  const schemaOf = (/** @type {string | null} */ cid) => parse(schemas.find((s) => s.id === cid)?.body ?? null);
  const typeOf = (/** @type {any} */ p) => (p?.const !== undefined ? 'const' : p?.enum ? 'enum' : Array.isArray(p?.type) ? String(p.type[0]) : p?.type ? String(p.type) : p?.$ref ? 'reference' : 'any');
  const inSchema = schemaOf(tag('input-contract')), outSchema = schemaOf(tag('outcome-contract'));
  const given = {
    contract: tag('input-contract'),
    fields: Object.entries(inSchema?.properties ?? {}).map(([name, p]) => ({ name, type: typeOf(p), required: (inSchema?.required ?? []).includes(name) })),
  };
  const then = {
    contract: tag('outcome-contract'),
    variants: variants.map((v) => ({ id: v.id, terminal: Boolean(v.terminal), classification: v.classification ?? null })),
    statuses: (outSchema?.properties?.status?.enum ?? []).map(String),
  };
  /** @type {Record<string, any>} */
  const neighbours = {};
  for (const n of neighbourIds) {
    const t = parse(neighbourScenarios.find((s) => s.id === n)?.definition ?? null)?.semantics?.tags ?? {};
    neighbours[n] = { input: t['input-contract']?.[0] ?? null, event: t.event?.[0] ?? null, output: t['outcome-contract']?.[0] ?? null, emblem: emblemOf.get(n) ?? null };
  }
  const providers = providerIds.map((p) => ({
    id: p, name: provNames.find((r) => r.id === p)?.name ?? null, role: operations.some((o) => o.calls === p) ? 'capability' : 'platform', operations: operations.filter((o) => o.provider === p || o.calls === p).length,
    emblem: emblemOf.get(p) ?? null, declared: provRows.some((r) => r.id === p),
  }));

  // The estate's own rules, as far as this read can make them (the build runs the estate's conformance procedures themselves).
  const rootTags = ['capability', 'event', 'event-authority', 'input', 'input-contract', 'outcome', 'outcome-contract', 'root-scenario', 'scenario', 'outcome-terminal'];
  const portNs = `sidefx:capability:${id}`;
  const checks = [
    { id: 'label', holds: labels.length > 0 },
    { id: 'pointer', holds: labels.some((l) => l.newest) && versions.length > 0 && Boolean(versions[versions.length - 1].isCurrent) },
    { id: 'root-tags', holds: rootTags.every((k) => tags.some((/** @type {any} */ t) => t.kind === k)) },
    { id: 'root-scenario', holds: tag('root-scenario') === id && capSem.rootScenarioId === id },
    { id: 'event-resolved', holds: events.length > 0 && events.every((e) => e.state === 'RESOLVED') },
    { id: 'ports-in-namespace', holds: operations.every((o) => o.namespace === portNs) },
    { id: 'operations-bound', holds: operations.length > 0 && operations.every((o) => o.platform) },
    { id: 'catalogue-filled', holds: Boolean(cap.i1 && cap.i2 && cap.i3) && cap.debt !== null && cap.tooling !== null },
    { id: 'words-in-columns', holds: Boolean(current?.intent && current?.outcome && current?.actor) },
  ];

  // What a screen says of each catalogue value and state, as a word the console's words key (data/console/console.json status, values), so no block
  // has to tell a false from a NULL: offered, withheld or never said; debt, clear or never said; and every value the catalogue keeps, filled or not.
  const tri = (/** @type {any} */ v, /** @type {string} */ yes, /** @type {string} */ no) => (v === null || v === undefined ? 'unset' : v ? yes : no);
  const inquiries = [cap.i1, cap.i2, cap.i3];
  // An inquiry that only names a capability (an id, or "What does <id> answer?") says nothing a person or OV3 would ask.
  const inquiryState = (/** @type {string | null} */ q) => (!q ? 'missing' : /^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(q.trim()) || /^What does [a-z0-9-]+ answer\?$/.test(q.trim()) ? 'names-an-id' : 'filled');
  const values = [
    { id: 'tooling', filled: cap.tooling !== null },
    ...inquiries.map((q, i) => ({ id: `inquiry-${i + 1}`, filled: inquiryState(q) === 'filled' })),
    { id: 'debt', filled: cap.debt !== null },
    { id: 'skill', filled: Boolean(cap.skill) },
    { id: 'actor', filled: Boolean(current?.actor) },
    { id: 'intent', filled: Boolean(current?.intent) },
    { id: 'outcome', filled: Boolean(current?.outcome) },
    { id: 'experience', filled: Boolean(current?.experienceId) },
    { id: 'label', filled: labels.some((l) => l.newest) },
  ];
  const status = {
    tooling: tri(cap.tooling, 'offered', 'withheld'),
    debt: tri(cap.debt, 'debt', 'clear'),
    inquiries: inquiries.map(inquiryState),
    words: current?.intent ? 'in-columns' : capSem.userStory?.intent ? 'definition-only' : 'none',
    label: labels.length === 0 ? 'none' : labels.some((l) => l.newest) ? 'newest' : 'stale',
    silent: !cap.silent ? 'none' : cap.silentResolved ? 'resolved' : 'open',
    skill: cap.skill ? 'written' : 'none',
    filled: values.filter((v) => v.filled).length,
    of: values.length,
  };

  /** @type {Record<string, any>} */
  const view = {
    $schema: '../../contracts/capability.draft.schema.json',
    id, read: { at: new Date().toISOString(), model: Number(cap.model), tool: 'designs/capability-maintenance/scripts/capture.mjs' },
    namespace: cap.namespace, family: familyOf(id), siblings: rowsOfFamily.map((r) => r.id).filter((x) => x !== id),
    name: scenSem.scenario?.name ?? capSem.name ?? id,
    emblem: emblemOf.get(id) ?? null,
    catalogue: {
      tooling: cap.tooling === null ? null : Boolean(cap.tooling),
      inquiries: [cap.i1 ?? null, cap.i2 ?? null, cap.i3 ?? null],
      debt: cap.debt === null ? null : Boolean(cap.debt), 'debt-reason': cap.debtReason ?? null,
      skill: cap.skill ?? null,
      silent: cap.silent ? { report: String(cap.silent), resolved: cap.silentResolved ? new Date(cap.silentResolved).toISOString().slice(0, 10) : null } : null,
      summary: cap.summary ?? null,
    },
    definition: { digest: digest(def('CAPABILITY')?.digest), bytes: Number(def('CAPABILITY')?.bytes ?? 0) },
    document: docSem.document_digest ? digest(docSem.document_digest) : null,
    words: {
      actor: capSem.userStory?.actor ?? null, intent: capSem.userStory?.intent ?? null, outcome: capSem.userStory?.outcome ?? null,
      experience: capSem.experience ? { id: capSem.experience.experienceId ?? null, actor: capSem.experience.actor ?? null, promise: capSem.experience.promise ?? null } : null,
      columns: { actor: current?.actor ?? null, intent: current?.intent ?? null, outcome: current?.outcome ?? null, experience: current?.experienceId ?? null },
      feature: { path: featSem.source_path ?? null, digest: digest(featSem.content_digest), digestOf: 'feature file' },
    },
    scenario: {
      id: tag('scenario') ?? id, namespace: def('SCENARIO')?.namespace ?? null, name: scenSem.scenario?.name ?? null, digest: digest(def('SCENARIO')?.digest),
      steps: (scenSem.scenario?.steps ?? []).map((/** @type {any} */ s) => ({ keyword: String(s.keyword).trim(), text: s.text })),
      tags, versions: new Set(versions.map((v) => v.scenarioVersion)).size,
      event: events.length ? { id: events[events.length - 1].id, responsibility: events[events.length - 1].responsibility, state: events[events.length - 1].state } : null,
    },
    contracts: { input: tag('input-contract'), output: tag('outcome-contract'), cli: sem(def('CAPABILITY'))?.cli?.input?.contract ?? null },
    authority: { id: authSem.id ?? tag('event-authority'), version: current?.authorityVersion === null || current?.authorityVersion === undefined ? null : Number(current.authorityVersion), digest: digest(def('EXECUTION_AUTHORITY')?.digest), operations },
    versions: versionRows,
    label: labels[0] ? { name: labels[0].label, digest: digest(labels[0].digest), newest: Boolean(labels[0].newest), 'newest-digest': digest(labels[0].newestDigest) } : null,
    providers,
    given, then, neighbours,
    calls: [...new Set(operations.map((o) => o.calls).filter(Boolean))],
    dispatches: operations.filter((o) => o.dispatch).length,
    dependents: callers.map((c) => ({ capability: c.capability, port: c.port })),
    media: media.map((m) => ({ purpose: m.purpose, state: m.state })),
    checks,
    status,
    values: Object.fromEntries(values.map((v) => [v.id, v.filled])),
  };
  // What the console counts, and what each tab's label says for this capability (a count only where there is something to count).
  const unfilledOf = (/** @type {string[]} */ ids) => values.filter((v) => ids.includes(v.id) && !v.filled).length;
  const failing = checks.filter((c) => !c.holds).length;
  view.counts = { holding: checks.length - failing, checks: checks.length, operations: operations.length, versions: versionRows.length, providers: providers.length, callers: view.dependents.length, family: view.siblings.length, unfilled: values.filter((v) => !v.filled).length };
  /** @type {Record<string, { count: number, tone: string }>} */
  const tabs = {};
  const tab = (/** @type {string} */ t, /** @type {number} */ count, /** @type {string} */ tone) => { if (count > 0) tabs[t] = { count, tone }; };
  tab('capability-words', unfilledOf(['actor', 'intent', 'outcome', 'experience']), 'warn');
  tab('capability-discovery', unfilledOf(['tooling', 'inquiry-1', 'inquiry-2', 'inquiry-3', 'skill']), 'warn');
  tab('capability-flow', operations.length, 'quiet');
  tab('capability-versions', versionRows.length, status.label === 'newest' ? 'quiet' : 'danger');
  tab('capability-rules', failing, 'danger');
  tab('capability-reach', view.dependents.length, 'quiet');
  view.tabs = tabs;
  fs.mkdirSync(CAPABILITIES, { recursive: true });
  fs.writeFileSync(path.join(CAPABILITIES, `${id}.json`), `${JSON.stringify(view, null, 1)}\n`);
  console.log(`${id}: ${operations.length} operations, ${versionRows.length} versions, ${providers.length} providers, ${view.dependents.length} callers, ${checks.filter((c) => !c.holds).length} checks that do not hold`);
}
