// @ts-check
/**
 * Reads a capability's whole scenario graph from the estate database: the root and every scenario its current version lists, every scenario one of
 * their steps runs (invoke-scenario, its target as the scenario read publishes it, targetScenarioId), the transitions between them (the
 * capability's routing), each scenario's operations as its execution authority declares them (a for-each with its collection, element, body and
 * bound) and its outcomes. Read-only (designs/capability-maintenance/scripts/estate.mjs: SELECTs only, your Azure CLI sign-in). Writes view data
 * only, each part named by its identity and digest, never a declaration copied whole: data/graphs/<id>.json (contracts/graph.draft.schema.json).
 * The SEJ sources the design writes for the graph (`sej`, one per scenario) are the design's own and are kept as they are.
 *
 *   node designs/circuit-maintenance/scripts/graph.mjs <capability-id> [...]   read and write each capability's graph
 *   node designs/circuit-maintenance/scripts/graph.mjs --scaffold <id> [...]   also scaffold the SEJ of each scenario that has none yet
 *   node designs/circuit-maintenance/scripts/graph.mjs --check <id> [...]      write nothing; exit 1 when a kept graph differs from the estate's
 *   node designs/circuit-maintenance/scripts/graph.mjs --index                 every drawn circuit's scenario and its capability's scenarios
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { read as readEstate } from '../../capability-maintenance/scripts/estate.mjs';
import { DESIGN, ROOT } from './bundle.mjs';

const argv = process.argv.slice(2), check = argv.includes('--check'), ids = argv.filter((a) => !a.startsWith('--'));
const q = (/** @type {string} */ s) => `N'${String(s).replace(/'/g, "''")}'`;
// --index: for every capability the design draws (data/circuits), the scenario its kept circuit draws (by its event) and all its scenarios (its
// whole graph where data/graphs keeps it, else what its current version lists), and the scenarios the kept run passed through (data/run.json's
// timeline in the capability experience: a scenario passed when the run executed one of its operations). Writes data/capability-scenarios.json.
if (argv.includes('--index')) {
  const keep = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(path.join(DESIGN, p), 'utf8'));
  const drawn = fs.readdirSync(path.join(DESIGN, 'data/circuits')).filter((f) => f.endsWith('.json')).map((f) => keep(`data/circuits/${f}`));
  const [rows, [m]] = await readEstate(`SET NOCOUNT ON; SELECT c.capability_id AS cap, s.scenario_id AS id, se.event_id AS ev FROM model.capability c CROSS APPLY (SELECT MAX(capability_version_pk) AS v FROM model.capability_version WHERE capability_pk = c.capability_pk) mv JOIN model.capability_scenario cs ON cs.capability_version_pk = mv.v JOIN model.scenario s ON s.scenario_pk = cs.scenario_pk LEFT JOIN model.scenario_event se ON se.scenario_version_pk = cs.scenario_version_pk WHERE c.capability_id IN (${drawn.map((c) => q(c.id)).join(',')}) ORDER BY c.capability_id, s.scenario_id;
SELECT estate_model_pk AS model FROM source.current_model WHERE singleton_id = 1;`);
  const run = keep('data/run.json'), timeline = JSON.parse(fs.readFileSync(path.join(ROOT, `designs/capability-experience/data/timelines/${run.short}.json`), 'utf8'));
  /** @type {Record<string, any>} */
  const capabilities = {};
  for (const c of drawn) {
    const listed = rows.filter((/** @type {any} */ r) => r.cap === c.id), g = fs.existsSync(path.join(DESIGN, 'data/graphs', `${c.id}.json`)) ? keep(`data/graphs/${c.id}.json`) : null;
    if (!listed.length) continue;
    const scenarios = g ? g.scenarios.map((/** @type {any} */ s) => ({ id: s.id, listed: s.listed })) : [...new Set(listed.map((/** @type {any} */ r) => r.id))].map((id) => ({ id, listed: true }));
    const ops = new Set(timeline.executions.filter((/** @type {any} */ x) => x.capability === c.id).flatMap((/** @type {any} */ x) => x.operations.map((/** @type {any} */ o) => o.id)));
    const passed = g && ops.size ? g.scenarios.filter((/** @type {any} */ s) => s.operations.some((/** @type {any} */ o) => ops.has(o.id))).map((/** @type {any} */ s) => s.id) : [];
    capabilities[c.id] = { draws: listed.find((/** @type {any} */ r) => r.ev === c.event?.id)?.id ?? (scenarios.length === 1 ? scenarios[0].id : c.id), whole: !!g, scenarios, ...(passed.length ? { passed } : {}) };
  }
  const doc = { $schema: '../contracts/capability-scenarios.draft.schema.json', read: { at: new Date().toISOString(), model: Number(m.model), run: run.short }, capabilities };
  fs.writeFileSync(path.join(DESIGN, 'data/capability-scenarios.json'), `${JSON.stringify(doc, null, 1)}\n`);
  console.log(`wrote data/capability-scenarios.json: ${Object.keys(capabilities).length} capabilities, ${Object.values(capabilities).filter((x) => x.scenarios.length > 1).length} with more than one scenario`);
  process.exit(0);
}
if (!ids.length) { console.log('usage: graph.mjs [--check] [--index] <capability-id> [...]'); process.exit(2); }
const digest = (/** @type {string | null} */ hex) => (hex ? `sha256:${String(hex).toLowerCase()}` : null);
const parse = (/** @type {string} */ t) => { try { return JSON.parse(t); } catch { return null; } };
const tagOf = (/** @type {any} */ sem, /** @type {string} */ k) => sem?.tags?.[k]?.[0] ?? null;

/** Where the capability experience keeps each capability's UI/UX contract. */
const XP = 'designs/capability-experience/data/experiences';
let differs = 0;
for (const id of ids) {
  // The scenarios the current version lists, and every scenario a step of theirs runs, followed until none is new.
  const [[cap], listed] = await readEstate(`SET NOCOUNT ON; DECLARE @c bigint = (SELECT capability_pk FROM model.capability WHERE capability_id = ${q(id)}); DECLARE @v bigint = (SELECT MAX(capability_version_pk) FROM model.capability_version WHERE capability_pk = @c);
SELECT @c AS pk, @v AS version, (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1) AS model;
SELECT cs.scenario_version_pk AS sv, s.scenario_id AS id FROM model.capability_scenario cs JOIN model.scenario s ON s.scenario_pk = cs.scenario_pk WHERE cs.capability_version_pk = @v;`);
  if (!cap?.pk) { console.log(`${id}: the estate declares no capability of that ID`); differs += 1; continue; }
  /** @type {Map<number, { id: string, listed: boolean }>} */
  const versions = new Map(listed.map((/** @type {any} */ r) => [Number(r.sv), { id: r.id, listed: true }]));
  /** @type {any[]} */
  let ops = [], invocations = [], seen = new Set();
  for (let todo = [...versions.keys()]; todo.length;) {
    const [rows, runs, tv] = await readEstate(`SET NOCOUNT ON;
SELECT se.scenario_version_pk AS sv, eo.ordinal, eo.operation_id AS op, eo.operation_kind AS kind, p.port_id AS port FROM model.scenario_event se JOIN model.execution_operation eo ON eo.execution_authority_version_pk = se.execution_authority_version_pk LEFT JOIN model.operation_port_invocation opi ON opi.execution_operation_pk = eo.execution_operation_pk LEFT JOIN model.port_version pv ON pv.port_version_pk = opi.port_version_pk LEFT JOIN model.port p ON p.port_pk = pv.port_pk WHERE se.scenario_version_pk IN (${todo.join(',')}) ORDER BY se.scenario_version_pk, eo.ordinal;
SELECT se.scenario_version_pk AS sv, eo.operation_id AS op, osi.target_scenario_version_pk AS target FROM model.scenario_event se JOIN model.execution_operation eo ON eo.execution_authority_version_pk = se.execution_authority_version_pk JOIN model.operation_scenario_invocation osi ON osi.execution_operation_pk = eo.execution_operation_pk WHERE se.scenario_version_pk IN (${todo.join(',')});
SELECT tv.scenario_version_pk AS sv, s.scenario_id AS id FROM model.scenario_version tv JOIN model.scenario s ON s.scenario_pk = tv.scenario_pk WHERE tv.scenario_version_pk IN (SELECT osi.target_scenario_version_pk FROM model.scenario_event se JOIN model.execution_operation eo ON eo.execution_authority_version_pk = se.execution_authority_version_pk JOIN model.operation_scenario_invocation osi ON osi.execution_operation_pk = eo.execution_operation_pk WHERE se.scenario_version_pk IN (${todo.join(',')}));`);
    todo.forEach((x) => seen.add(x));
    ops = ops.concat(rows); invocations = invocations.concat(runs);
    for (const r of tv) if (!versions.has(Number(r.sv))) versions.set(Number(r.sv), { id: r.id, listed: false });
    todo = [...versions.keys()].filter((x) => !seen.has(x));
  }
  const svs = [...versions.keys()], names = [...new Set([...versions.values()].map((v) => v.id))];
  const portIds = [...new Set(ops.map((o) => o.port).filter(Boolean))];
  const [outcomes, defs, owners, ports] = await readEstate(`SET NOCOUNT ON; DECLARE @m bigint = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1);
SELECT ov.scenario_version_pk AS sv, ov.variant_id AS id, ov.classification FROM model.outcome_variant ov WHERE ov.scenario_version_pk IN (${svs.join(',')}) ORDER BY ov.outcome_variant_pk;
SELECT x.object_kind AS kind, x.declared_id AS id, CONVERT(varchar(64), x.definition_digest, 2) AS digest, x.definition_json AS def FROM analysis.v_selected_semantic_definition x WHERE x.estate_model_pk = @m AND x.object_kind IN (N'CAPABILITY', N'SCENARIO', N'EXECUTION_AUTHORITY') AND (x.declared_id IN (${names.map(q).join(',')}) OR x.declared_id IN (${names.map((n) => q(`${n}.v1`)).join(',')}) OR x.declared_id IN (${names.map((n) => q(`${n}-v1`)).join(',')}));
SELECT cs.scenario_version_pk AS sv, c.capability_id AS cap FROM model.capability_scenario cs JOIN model.capability c ON c.capability_pk = cs.capability_pk WHERE cs.scenario_version_pk IN (${svs.join(',')});
SELECT x.declared_id AS id, CONVERT(varchar(64), x.definition_digest, 2) AS digest, x.definition_json AS def FROM analysis.v_selected_semantic_definition x WHERE x.estate_model_pk = @m AND x.object_kind = N'PORT' AND x.declared_id IN (${portIds.map(q).join(',') || "N''"});`);
  // A port as the reader reads it: its digest, the platform it runs on and the provider its configuration names.
  const portOf = (/** @type {string} */ p) => { const d = ports.find((/** @type {any} */ x) => x.id === p), sem = parse(d?.def)?.semantics ?? {}; return d ? { digest: digest(d.digest), platform: sem.platformCapabilityId ?? null, provider: sem.configuration?.providerId ?? null } : null; };
  const def = (/** @type {string} */ kind, /** @type {string} */ x) => defs.find((/** @type {any} */ d) => d.kind === kind && d.id === x);
  const capDef = def('CAPABILITY', id), capSem = parse(capDef?.def)?.semantics ?? {};
  const scenarios = [...versions.entries()].map(([sv, v]) => {
    const sd = def('SCENARIO', v.id), sem = parse(sd?.def)?.semantics ?? {};
    const authId = tagOf(sem, 'event-authority');
    const ad = defs.find((/** @type {any} */ d) => d.kind === 'EXECUTION_AUTHORITY' && d.id === authId), auth = parse(ad?.def)?.semantics?.authority ?? {};
    const operations = ops.filter((o) => Number(o.sv) === sv).map((o) => {
      const entry = (auth.operations ?? []).find((/** @type {any} */ x) => x.operationId === o.op) ?? {};
      const to = invocations.find((x) => x.op === o.op && Number(x.sv) === sv);
      return {
        id: String(o.op).replace(/^[^.]+\./, ''), operationId: o.op, kind: o.kind, port: o.port ?? entry.portId ?? null, ...(o.port ? { through: portOf(o.port) } : {}),
        // How the reader reads it today: invoke-port by its port, invoke-scenario by the target the scenario read publishes. A for-each's collection,
        // element, body and bound are only in its execution authority: the read the catalogue must declare first (data/needs.json graph-operations-read).
        read: o.kind === 'for-each' || o.kind === 'project-state' ? 'declared-first' : 'scenario-read',
        ...(o.kind === 'invoke-scenario' ? { targetScenarioId: to ? versions.get(Number(to.target))?.id ?? entry.scenarioId : entry.scenarioId } : {}),
        ...(o.kind === 'for-each' ? { forEach: { collection: entry.collectionValuePath ?? null, element: { capability: entry.capabilityIdPath ?? null, request: entry.requestPath ?? null, namespace: entry.namespacePath ?? null, scenario: entry.scenarioPath ?? null, result: entry.resultPath ?? null }, body: entry.bodyCapabilityId ?? null, provider: entry.providerId ?? null, bound: entry.maximumIterations ?? null, lineage: entry.lineageMode ?? null } } : {}),
      };
    });
    return {
      id: v.id, listed: v.listed, declaredBy: owners.find((/** @type {any} */ r) => Number(r.sv) === sv)?.cap ?? null, digest: digest(sd?.digest ?? null),
      input: tagOf(sem, 'input-contract'), ends: tagOf(sem, 'outcome'), outcome: tagOf(sem, 'outcome-contract'), terminal: !!tagOf(sem, 'outcome-terminal'),
      says: (sem.scenario?.steps ?? []).map((/** @type {any} */ s) => `${String(s.keyword).trim()} ${s.text}`),
      authority: { id: authId, digest: digest(ad?.digest ?? null) }, operations,
      outcomes: outcomes.filter((/** @type {any} */ r) => Number(r.sv) === sv).map((/** @type {any} */ r) => ({ id: r.id, classification: r.classification })),
    };
  });
  const transitions = (capSem.routing ?? []).map((/** @type {any} */ t) => ({ id: t.transitionId, from: t.fromScenario, variant: t.variant, to: t.toScenario, kind: t.topologyKind, ...(t.groupId ? { group: t.groupId } : {}) }));
  const file = path.join(DESIGN, 'data/graphs', `${id}.json`), was = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  const g = {
    $schema: '../../contracts/graph.draft.schema.json',
    capability: { id, digest: digest(capDef?.digest ?? null) }, read: { at: new Date().toISOString(), model: Number(cap.model), version: Number(cap.version) },
    root: capSem.authority?.rootScenarioId ?? id, scenarios, transitions,
    // Its UI/UX contract, by reference (where the capability experience keeps it, and its digest), to line it up against the whole graph.
    ...(fs.existsSync(path.join(ROOT, XP, `${id}.json`)) ? { experience: { file: `${XP}/${id}.json`, digest: `sha256:${crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, XP, `${id}.json`))).digest('hex')}` } } : {}),
    ...(was?.sej ? { sej: was.sej } : {}),
  };
  // --scaffold: a scenario with no SEJ yet gets its first body from what it declares, as a new capability is scaffolded: each operation a step
  // (a call names its port's provider and writes no request of its own, a step that runs a scenario `runs` it, a for-each walks its collection
  // with the element as the body's request, bound by its limit), each outcome selected by the status its last step answers, each transition a
  // continuation. Written once; what the design writes after is kept as it is.
  if (argv.includes('--scaffold')) for (const s of scenarios) {
    if (g.sej?.[s.id]) continue;
    const steps = s.operations.map((o) => (o.kind === 'invoke-scenario' ? { name: o.id, runs: o.targetScenarioId } : o.kind === 'for-each' ? { name: o.id, provider: o.forEach?.body, expression: { op: 'path', from: 'step', path: '' }, each: { op: 'path', path: `${s.operations[s.operations.indexOf(o) - 1]?.id}.${o.forEach?.collection}` }, as: 'step', limit: o.forEach?.bound } : { name: o.id, provider: o.through?.provider ?? o.through?.platform ?? o.port }));
    const last = steps.at(-1)?.name, ends = s.outcomes.length ? s.outcomes : [{ id: String(s.ends ?? 'ended').replace(`${s.id}-`, '').toUpperCase().replace(/-/g, '_'), classification: 'success' }];
    const continues = transitions.filter((t) => t.from === s.id).map((t) => ({ outcome: t.variant, scenario: t.to, ...(t.group ? { group: t.group.replace(/[^a-z0-9-]/g, '-') } : {}) }));
    g.sej = { ...(g.sej ?? {}), [s.id]: { id: s.id, intent: (s.says.find((x) => x.startsWith('When ')) ?? s.id).slice(0, 300), given: [], steps, outcomes: ends.map((v) => ({ id: v.id, classification: v.classification, when: { op: 'equals', left: { op: 'path', path: `${last}.status` }, right: { op: 'literal', value: v.id } } })), ...(continues.length ? { continues } : {}) } };
  }
  const same = was && JSON.stringify({ ...was, read: null }) === JSON.stringify({ ...g, read: null });
  if (check) { if (!same) { differs += 1; console.log(`differs: data/graphs/${id}.json`); } continue; }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (!same) fs.writeFileSync(file, `${JSON.stringify(g, null, 1)}\n`);
  console.log(`${same ? 'same' : 'wrote'} ${id}: ${scenarios.length} scenarios, ${transitions.length} transitions, ${scenarios.reduce((n, s) => n + s.operations.length, 0)} operations`);
}
if (check) process.exit(differs ? 1 : 0);
