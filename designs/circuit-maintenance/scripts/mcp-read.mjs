// @ts-check
/**
 * Reads the MCP catalogue from the estate database and lays it out as the view data the workbench's MCP catalogue draws (data/mcp/catalogue.json):
 * the provider registry's stages (what its searches found, analysed, surfaced, connected and verified), each connected MCP server with the tools
 * it listed and the scenarios that verify them, the estate's own MCP tooling (each capability with its intent, its example inquiries and whether it
 * can be called), and the rule the agentic network ranks tools by. One read-only pass through the capability console's window on the database
 * (designs/capability-maintenance/scripts/estate.mjs: SELECTs only, signed in as your Azure CLI sign-in). A tool is named by its identity and
 * the digest of its input schema, never its schema copied; the procedures the rules come from are named by the digest of their definitions.
 *
 *   node designs/circuit-maintenance/scripts/mcp-read.mjs            write data/mcp/catalogue.json
 *   node designs/circuit-maintenance/scripts/mcp-read.mjs --check    write nothing; exit 1 when the kept catalogue differs from what the estate gives now
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { read as readEstate } from '../../capability-maintenance/scripts/estate.mjs';
import { DESIGN } from './bundle.mjs';

const check = process.argv.includes('--check');
const FILE = path.join(DESIGN, 'data/mcp/catalogue.json');
const parse = (/** @type {string | null} */ t) => { try { return t ? JSON.parse(t) : null; } catch { return null; } };
const sha = (/** @type {string} */ t) => `sha256:${crypto.createHash('sha256').update(String(t ?? '').replace(/\r\n/g, '\n'), 'utf8').digest('hex')}`;
// The objective agent's own exclusions: objective orchestrators are not its tools (analysis.objective_agent_step_typed_v1, the tools it reads each turn).
const EXCLUDED = ['request-capability-from-objective%', 'pursue-objective', 'objective-agent-loop', 'fulfill-flight-objective', 'objective-specialist-lane%'];
const like = (/** @type {string} */ id, /** @type {string} */ p) => (p.endsWith('%') ? id.startsWith(p.slice(0, -1)) : id === p);

const [models, kinds, defs, entries, keywords, procs] = await readEstate(`SET NOCOUNT ON;
DECLARE @m bigint = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1);
SELECT @m AS model;
SELECT n.namespace_id AS namespace, so.object_kind AS kind, COUNT(*) AS n FROM model.semantic_object so JOIN model.identity_namespace n ON n.namespace_pk = so.namespace_pk
  WHERE n.namespace_id LIKE N'sidefx:registry-%' GROUP BY n.namespace_id, so.object_kind;
SELECT d.object_kind AS kind, d.declared_id AS id, d.definition_json AS def FROM analysis.v_selected_semantic_definition d
  WHERE d.estate_model_pk = @m AND d.namespace_id IN (N'sidefx:registry-connections', N'sidefx:registry-scenarios', N'sidefx:registry-verifications', N'sidefx:registry-surfaces', N'sidefx:registry-binding-archetypes', N'sidefx:registry-listings');
SELECT c.capability_id AS id, c.relevant_inquery_1 AS q1, c.relevant_inquery_2 AS q2, c.relevant_inquery_3 AS q3,
  JSON_VALUE(d.definition_json, '$.semantics.authority.userStory.intent') AS intent, JSON_VALUE(d.definition_json, '$.semantics.authority.experience.promise') AS promise,
  JSON_VALUE(d.definition_json, '$.semantics.authority.name') AS name,
  (SELECT COUNT(*) FROM model.capability_root_scenario r WHERE r.capability_version_pk = ec.capability_version_pk) AS roots,
  (SELECT COUNT(*) FROM model.capability_root_scenario r JOIN model.capability_scenario cs ON cs.capability_version_pk = r.capability_version_pk AND cs.scenario_pk = r.scenario_pk
    JOIN model.scenario_input si ON si.scenario_version_pk = cs.scenario_version_pk WHERE r.capability_version_pk = ec.capability_version_pk AND si.input_contract_version_pk IS NOT NULL) AS inputs
FROM model.estate_capability ec JOIN model.capability c ON c.capability_pk = ec.capability_pk JOIN model.identity_namespace n ON n.namespace_pk = c.namespace_pk
  OUTER APPLY (SELECT TOP (1) x.definition_json FROM analysis.v_selected_semantic_definition x WHERE x.estate_model_pk = @m AND x.object_kind = N'CAPABILITY' AND x.declared_id = c.capability_id) d
WHERE ec.estate_model_pk = @m AND n.namespace_id = N'sidefx:capabilities' AND c.is_mcp_tooling = 1 ORDER BY c.capability_id;
SELECT d.declared_id AS id, d.definition_json AS def FROM analysis.v_selected_semantic_definition d WHERE d.estate_model_pk = @m AND d.object_kind = N'CAPABILITY_KEYWORD' AND d.namespace_id = N'sidefx:capability-keywords';
SELECT OBJECT_DEFINITION(OBJECT_ID('analysis.capability_relevance')) AS relevance, OBJECT_DEFINITION(OBJECT_ID('analysis.v_capability_keyword_index')) AS keywordIndex,
  OBJECT_DEFINITION(OBJECT_ID('analysis.objective_agent_step_typed_v1')) AS agent, OBJECT_DEFINITION(OBJECT_ID('analysis.read_mcp_catalog')) AS catalog,
  OBJECT_DEFINITION(OBJECT_ID('analysis.plan_mcp_connection')) AS connect, OBJECT_DEFINITION(OBJECT_ID('analysis.plan_mcp_call')) AS call;`);

const sem = (/** @type {any} */ r) => parse(r.def)?.semantics ?? {};
const of = (/** @type {string} */ k) => defs.filter((/** @type {any} */ r) => r.kind === k);
const count = (/** @type {string} */ k) => kinds.filter((/** @type {any} */ r) => r.kind === k).reduce((a, /** @type {any} */ r) => a + Number(r.n), 0);
const verifications = of('SCENARIO_VERIFICATION').map(sem);
const scenarios = of('PROVIDER_SCENARIO').map(sem);
const surfaces = of('DISCOVERED_SURFACE').map(sem);
const listings = of('SOURCE_LISTING').map((/** @type {any} */ r) => r.id);
const typeOf = (/** @type {any} */ p) => (p?.enum ? 'enum' : Array.isArray(p?.type) ? String(p.type[0]) : p?.type ? String(p.type) : 'any');

const servers = of('PROVIDER_CONNECTION').map(sem).sort((a, b) => String(a.connectionId).localeCompare(String(b.connectionId))).map((c) => ({
  id: c.connectionId, listing: c.listingId, surface: c.surfaceId, binding: c.binding, mechanism: c.mechanism,
  endpoint: { url: c.endpoint?.url ?? null, transport: c.endpoint?.transport ?? null }, exchange: c.exchange, credential: c.credential?.reference ?? null,
  server: { name: c.server?.name ?? null, title: c.server?.title ?? null, version: c.server?.version ?? null, protocol: c.server?.protocolVersion ?? null, offers: Object.keys(c.server?.capabilities ?? {}).sort() },
  instructions: c.server?.instructions ?? null,
  tools: (c.tools ?? []).map((/** @type {any} */ t) => ({
    id: `${c.connectionId}#${t.name}`, server: c.connectionId, name: t.name, title: t.title ?? null, description: t.description ?? null, readOnly: !!(t.readOnly ?? t.annotations?.readOnlyHint),
    fields: Object.entries(t.inputSchema?.properties ?? {}).map(([name, p]) => ({ name, type: typeOf(p), required: (t.inputSchema?.required ?? []).includes(name) })),
    input: t.inputSchemaDigest ?? null, output: !!t.hasOutputSchema,
    scenarios: scenarios.filter((s) => s.connectionId === c.connectionId && s.tool === t.name).map((s) => {
      const v = verifications.find((x) => x.scenarioId === s.scenarioId);
      return { id: s.scenarioId, title: s.title, arguments: s.arguments, given: s.given, when: s.when, then: s.then, expect: (s.expect ?? []).length,
        verdict: v?.verdict ?? null, held: v ? (v.checks ?? []).filter((/** @type {any} */ x) => x.held).length : 0, status: v?.outcome?.status ?? null, framing: v?.outcome?.framing ?? null };
    }),
  })),
}));

const declared = Object.fromEntries(keywords.map((/** @type {any} */ r) => [r.id, (parse(r.def)?.semantics?.keywords ?? []).map((/** @type {string} */ k) => String(k).trim().toLowerCase())]));
const tooling = entries.map((/** @type {any} */ r) => ({
  id: r.id, intent: String(r.intent ?? r.promise ?? r.name ?? '').slice(0, 240) || null,
  inquiries: [r.q1, r.q2, r.q3].filter((q) => q != null && String(q).trim() !== '').map((q) => String(q).trim()),
  keywords: declared[r.id] ?? [], roots: Number(r.roots), inputs: Number(r.inputs),
  selectable: Number(r.roots) === 1 && Number(r.inputs) === 1, excluded: EXCLUDED.some((p) => like(r.id, p)),
}));

const [P] = procs;
const archetypes = of('BINDING_ARCHETYPE').map(sem).sort((a, b) => a.order - b.order).map((a) => ({ id: a.archetypeId, binding: a.binding, mechanics: a.mechanics, estateHas: a.estateHas }));
const bySource = (/** @type {string[]} */ ids) => Object.entries(ids.reduce((/** @type {Record<string, number>} */ m, id) => { const s = id.split('/')[0]; m[s] = (m[s] ?? 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]).map(([source, n]) => ({ source, n }));

const catalogue = {
  $schema: '../../contracts/mcp.draft.schema.json',
  about: 'The MCP catalogue as the estate declares it, read by scripts/mcp-read.mjs: the provider registry\'s stages, each connected MCP server with the tools it listed and the scenarios that verify them, the estate\'s own MCP tooling, and the rule the agentic network ranks tools by and the page it offers them in. Every count and word is the estate\'s; tools are named by identity and input-schema digest.',
  source: {
    file: 'designs/circuit-maintenance/scripts/mcp-read.mjs', model: Number(models[0].model),
    procedures: { relevance: sha(P.relevance), keywordIndex: sha(P.keywordIndex), agent: sha(P.agent), catalog: sha(P.catalog), connect: sha(P.connect), call: sha(P.call) },
  },
  circuits: { catalogue: 'read-mcp-catalog', connect: 'connect-mcp-server', call: 'call-mcp-tool' },
  // How a tool fills call-mcp-tool's input (mcp-tool-call-request.v1): each field from the tool's server, its name, or a scenario's arguments.
  callInput: { connectionId: 'server', tool: 'name', arguments: 'arguments' },
  registry: {
    stages: [
      { id: 'search', kind: 'SEARCH_PROFILE', n: count('SEARCH_PROFILE') },
      { id: 'listings', kind: 'SOURCE_LISTING', n: count('SOURCE_LISTING'), by: bySource(listings) },
      { id: 'analyses', kind: 'BINDING_ANALYSIS', n: count('BINDING_ANALYSIS') },
      { id: 'surfaces', kind: 'DISCOVERED_SURFACE', n: count('DISCOVERED_SURFACE'), by: Object.entries(surfaces.reduce((/** @type {Record<string, number>} */ m, s) => { m[s.surfaceKind] = (m[s.surfaceKind] ?? 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]).map(([source, n]) => ({ source, n })) },
      { id: 'connections', kind: 'PROVIDER_CONNECTION', n: count('PROVIDER_CONNECTION') },
      { id: 'scenarios', kind: 'PROVIDER_SCENARIO', n: count('PROVIDER_SCENARIO') },
      { id: 'verified', kind: 'SCENARIO_VERIFICATION', n: verifications.filter((v) => v.verdict === 'PASS').length, of: count('SCENARIO_VERIFICATION') },
    ],
    archetypes,
  },
  // A server and its tools are two lists, each tool naming its server, so the workbench maintains each as a part of its own.
  servers: servers.map(({ tools: _, ...s }) => s),
  tools: servers.flatMap((s) => s.tools),
  tooling,
  ranking: {
    about: 'How the agentic network ranks the catalogue for an objective, as analysis.capability_relevance and analysis.v_capability_keyword_index declare it: the objective lower-cased, every character that is not a letter or digit a separator, words of two characters or more, a trailing s dropped from a word of four or more; a tool matches on its declared keywords and the words of its ID (split at hyphens, two characters or more); tools ranked by how many words matched, then by ID. The ranking shortens the first prompt; it grants and denies nothing.',
    minWord: 2, plural: { longerThan: 3, drop: 's' }, idSplit: '-', excluded: EXCLUDED,
    // The tools a turn offers at once, a page at a time (the agent's slice size).
    page: Number(/@sliceSize\s+int\s*=\s*(\d+)/i.exec(P.agent ?? '')?.[1] ?? 0) || null,
  },
};

const text = `${JSON.stringify(catalogue, null, 1)}\n`;
const was = fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf8') : null;
if (check) { console.log(was === text ? 'data/mcp/catalogue.json is what the estate gives now' : 'data/mcp/catalogue.json differs from the estate'); process.exit(was === text ? 0 : 1); }
fs.mkdirSync(path.dirname(FILE), { recursive: true });
if (was !== text) fs.writeFileSync(FILE, text);
console.log(`${was === text ? 'same' : 'wrote'} data/mcp/catalogue.json: ${servers.length} servers, ${servers.reduce((a, s) => a + s.tools.length, 0)} tools, ${tooling.length} estate tools (${tooling.filter((t) => !t.selectable).length} not callable, ${tooling.filter((t) => !t.inquiries.length).length} without examples, ${tooling.filter((t) => t.keywords.length).length} with declared keywords), ${(text.length / 1024).toFixed(0)} KB`);
