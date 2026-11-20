// Each capability's own circuit, as a run kept it (design draft, never ships).
//   node designs/3d-estate-engineering/scripts/read-run.mjs [runId]     writes data/reads/run-<short>.json
// Reads the run's retained events with the website's own reads (src/sfx-api) and the installed SideFX CLI's signed-in
// session, as designs/derived-lifecycle/build/render.mjs does (the bearer is never printed, logged or written), and
// reduces them with the app's own src/lib/run-calls.js: for every capability the run executed, its operations in its
// graph's order, each with its scenario, the platform port it runs through (the kind of the mechanic), whether it is a
// step or a call and which capabilities it called, and the graph's own edges between its operations. Only those
// structural members are kept: no request, answer, payload or timing. It is a read, kept with its run id and the digest
// of each graph, for the scenes this design draws; the run's evidence stays where the estate retains it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const { sfxApiPolicy } = await load('src/policy/sfx-api.js');
const { runCalls, localName, operationOf, platformOf } = await load('src/lib/run-calls.js');
const { createSfxApiClient } = await load('src/sfx-api/client.js');
const { createRunEvidence } = await load('src/sfx-api/events.js');
const { openCliSession } = await load('scripts/records/cli-session.mjs');

const runId = process.argv[2] ?? '321bffd5-2dc3-7ed3-c468-1eaba69bf3b1';
const session = await openCliSession();
if ('why' in session) { console.error(`read-run.mjs: ${session.why}`); process.exit(2); }
const quiet = () => {};
const logger = { info: quiet, warn: quiet, error: quiet, debug: quiet };
const client = createSfxApiClient({ origin: session.endpoint, policy: sfxApiPolicy, logger, now: Date.now });
const evidence = createRunEvidence({ client, maxDecodedBytes: sfxApiPolicy.operations.readRunEvents.maxDecodedBytes, logger });
const read = await evidence.readEvents({ runId, token: session.token });
if (read.kind !== 'events') { console.error(`read-run.mjs: the events of ${runId} answered ${read.kind}`); process.exit(2); }
const events = read.events;
const run = runCalls(events);

// The graph each execution kept, for its edges (run-calls orders operations by them and does not hand them on).
const graphs = new Map(events.filter((e) => e.kind === 'execution-graph-captured.v1').map((e) => [e.payload.rootExecutionId, e.payload]));
const short = (id, capabilityId) => localName(id, capabilityId);
const capabilities = {};
for (const x of run.executions) {
	const kept = capabilities[x.capabilityId];
	if (kept && (kept.graph || !x.graph)) { kept.executions += 1; continue; }
	const graph = graphs.get(x.rootExecutionId), ops = new Set(x.operations.map((o) => o.cellId));
	const scenarioOf = new Map(x.operations.map((o) => [o.cellId, o.scenario]));
	const scenarios = [...new Set(x.operations.map((o) => o.scenario))];
	const edges = (graph?.edges ?? []).filter((e) => e && e.from?.cellId && e.to?.cellId).map((e) => {
		// An edge between two operations, or a selection between two scenarios, each named as the scene names it.
		if (ops.has(e.from.cellId) && ops.has(e.to.cellId)) return { kind: e.kind, from: short(operationOf(e.from.cellId), x.capabilityId), to: short(operationOf(e.to.cellId), x.capabilityId) };
		if (scenarios.includes(e.from.cellId) && scenarios.includes(e.to.cellId) && e.from.cellId !== e.to.cellId) return { kind: e.kind, fromScenario: short(operationOf(e.from.cellId), x.capabilityId), toScenario: short(operationOf(e.to.cellId), x.capabilityId) };
		return null;
	}).filter(Boolean);
	capabilities[x.capabilityId] = {
		executions: (kept?.executions ?? 0) + 1,
		graph: x.graph,
		...(x.graphDigest ? { graphDigest: x.graphDigest } : {}),
		operations: x.operations.map((o) => ({
			id: short(o.operationId, x.capabilityId),
			scenario: short(operationOf(scenarioOf.get(o.cellId)), x.capabilityId),
			platform: o.port,
			role: o.role,
			...(o.calls.length ? { calls: [...new Set(o.calls.map((c) => run.calls.find((k) => k.cursor === c)?.capabilityId).filter(Boolean))] } : {}),
		})),
		edges,
	};
}
const out = {
	read: { runId, at: new Date().toISOString(), by: 'designs/3d-estate-engineering/scripts/read-run.mjs', through: 'src/sfx-api readRunEvents, reduced by src/lib/run-calls.js', events: events.length, calls: run.calls.length },
	root: run.root.capabilityId,
	capabilities,
};
const file = path.join(HERE, '..', 'data', 'reads', `run-${runId.slice(0, 8)}.json`);
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`);
const kinds = [...new Set(Object.values(capabilities).flatMap((c) => c.operations.map((o) => o.platform)))].sort();
console.log(`${path.relative(ROOT, file).replaceAll('\\', '/')}: ${events.length} events, ${run.calls.length} calls, ${Object.keys(capabilities).length} capabilities`);
for (const [id, c] of Object.entries(capabilities)) console.log(`  ${id.padEnd(42)} ${c.graph ? `${String(c.operations.length).padStart(2)} operations` : 'no graph kept'}${c.graph ? `, ${c.edges.length} edges` : ''}, executed ${c.executions}x`);
console.log(`platform ports: ${kinds.join(', ')}`);
