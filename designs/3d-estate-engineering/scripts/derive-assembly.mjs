// The derived assembly's scene, made from the kept reads of run 321bffd5 (design draft, never ships).
//   node designs/3d-estate-engineering/scripts/derive-assembly.mjs      writes data/assemblies/derived-assembly.json
// Two reads, both kept in this repository, and nothing typed between them:
//   data/reads/run-321bffd5.json    every executed capability's own circuit (its operations in its graph's order, each
//                                   with its scenario, the platform port it runs through, and what it called), read from
//                                   the run's retained events by scripts/read-run.mjs with the app's own run-calls;
//   designs/derived-wiring/js/data.js   each capability's revision, digest and contracts as the derived draft pinned
//                                   them, and for the run's own capability each operation's port digest, what it does
//                                   and what it answered (read 2026-11-17).
// What is typed here is where things stand (the layout: presentation) and what the design adds as samples, each marked
// "(sample)": the candidate's digest and OV3's proposal. A call's kind comes from the app's own policy
// (src/policy/workbench.json compose.callKinds). Run it again when a read or the layout below changes.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const DESIGN = path.relative(ROOT, path.resolve(HERE, '..')).replaceAll('\\', '/');
const PINS = 'designs/derived-wiring/js/data.js';
const window = {};
new Function('window', fs.readFileSync(path.join(ROOT, PINS), 'utf8'))(window);
const D = window.DW_DATA;
const READ = `${DESIGN}/data/reads/run-${D.run.short}.json`;
const R = JSON.parse(fs.readFileSync(path.join(ROOT, READ), 'utf8'));
if (R.read.runId !== D.run.id || R.root !== D.root) throw new Error('The two reads are not of the same run.');
const callKinds = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/policy/workbench.json'), 'utf8')).compose.callKinds.platforms;
const KIND = { REQUEST_NAMED: 'request-named', SCENARIO_CHILD: 'scenario-child', PORT_MECHANIC: 'port-mechanic' };
const callKind = (platform) => KIND[callKinds[platform]] ?? 'unmapped';

/* ------------------------------------------------------------------ the layout (presentation only) */
const COLS = 5, CARD_GAP = 3.7, ROWS = [-8.6, -5.6, -2.6];
const C1 = [-11.4, -5.6];
const CELL_GAP = [2, 2.2], BAY_COLS = 6, BAY_GAP = 0.7;
const C1_BAYS = { root: { at: [3.2, 7.2], cols: 1 }, turn: { at: [10.4, 7.2], cols: 5 }, finish: { at: [18.6, 7.2], cols: 3 } };
const round = (v) => Math.round(v * 100) / 100;

/* ------------------------------------------------------------------ the cards: the run's capability, and what it called inside it */
const ids = Object.keys(D.caps), cardOf = Object.fromEntries(ids.map((id, i) => [id, `c${i + 1}`]));
for (const id of Object.keys(R.capabilities)) if (!cardOf[id]) throw new Error(`The run read names ${id}, which the pins do not hold.`);
const cards = ids.map((id) => {
	const c = D.caps[id], first = id === D.root;
	return {
		id: cardOf[id], kind: 'capability', capabilityId: id, revision: c.rev, digest: c.digest, declaration: 'current',
		...(first ? { takes: 'request' } : { within: cardOf[D.root], calls: R.capabilities[id].executions }),
		ports: [{ id: 'input', contractId: c.input }, { id: 'outcome', contractId: c.outcome, ...(first ? { variants: [D.run.output.status] } : {}) }],
	};
});
const inside = cards.filter((c) => c.within);
const positions = [{ card: 'c1', at: C1 }, ...inside.map((c, i) => ({ card: c.id, at: [round(((i % COLS) - (COLS - 1) / 2) * CARD_GAP), ROWS[Math.floor(i / COLS)]] }))];

/* ------------------------------------------------------------------ every card's own circuit, as the run kept it */
const opsOfRoot = Object.fromEntries(D.ops.map((o) => [o.op, o]));
const scenarioLabel = (scenario, capabilityId) => (scenario === capabilityId ? 'root' : scenario.startsWith(`${capabilityId}-`) ? scenario.slice(capabilityId.length + 1) : scenario);
const circuits = [], links = [], calledBy = new Map();
for (const id of ids) {
	const read = R.capabilities[id], card = cardOf[id], first = id === D.root;
	const names = [...new Set(read.operations.map((o) => o.scenario))];
	// Where a bay stands when the card is open: the run's own capability keeps its drawn layout, every other stands its bays in a row.
	const widths = names.map((s) => Math.min(BAY_COLS, read.operations.filter((o) => o.scenario === s).length) * CELL_GAP[0]);
	const total = widths.reduce((a, b) => a + b, 0) + BAY_GAP * (names.length - 1);
	let x = -total / 2;
	const scenarios = names.map((s, i) => {
		const ops = read.operations.filter((o) => o.scenario === s), label = scenarioLabel(s, id), drawn = first ? C1_BAYS[label] : null;
		const cols = drawn ? drawn.cols : Math.min(BAY_COLS, ops.length), rows = Math.ceil(ops.length / cols);
		const at = drawn ? drawn.at : [round(x + widths[i] / 2), 0];
		x += widths[i] + BAY_GAP;
		return {
			id: s, label, at,
			cells: ops.map((o, j) => {
				const kept = first ? opsOfRoot[o.id] : null;
				if (first && (!kept || kept.platform !== o.platform)) throw new Error(`The two reads differ on ${o.id}.`);
				return {
					id: o.id, kind: o.platform, label: o.id, role: o.role,
					...(o.calls ? { calls: cardOf[o.calls[0]] } : {}), ...(kept?.does ? { does: kept.does } : {}), ...(kept ? { portDigest: kept.digest } : {}),
					at: [round(((j % cols) - (Math.min(cols, ops.length) - 1) / 2) * CELL_GAP[0]), round((Math.floor(j / cols) - (rows - 1) / 2) * CELL_GAP[1])],
				};
			}),
		};
	});
	circuits.push({ card, owned: false, scenarios });
	// The graph's own edges, and the calls its operations made.
	read.edges.forEach((e, n) => {
		const from = e.from ?? read.operations.filter((o) => o.scenario === e.fromScenario).at(-1)?.id, to = e.to ?? read.operations.find((o) => o.scenario === e.toScenario)?.id;
		if (from && to) links.push({ id: `${card}.e${n + 1}`, kind: e.kind, from: `${card}:${from}`, to: `${card}:${to}`, shown: 'circuit' });
	});
	for (const o of read.operations) for (const [n, callee] of (o.calls ?? []).entries()) {
		links.push({ id: `${card}.call.${o.id}${n ? `.${n + 1}` : ''}`, kind: callKind(o.platform), from: `${card}:${o.id}`, to: cardOf[callee], label: o.id, shown: 'circuit' });
		const pair = `${card}>${cardOf[callee]}`;
		if (!first && !calledBy.has(pair)) calledBy.set(pair, { id: `in-${card}-${cardOf[callee]}`, kind: callKind(o.platform), from: card, to: cardOf[callee], label: o.id, shown: 'run' });
	}
}
links.push(...calledBy.values());

/* ------------------------------------------------------------------ the replay: the run's own capability, operation by operation */
const rootOps = R.capabilities[D.root].operations, steps = [];
rootOps.forEach((o, i) => {
	const called = links.filter((l) => l.from === `c1:${o.id}` && l.id.startsWith('c1.call.')).map((l) => l.id);
	if (called.length) steps.push(called);
	const next = rootOps[i + 1], edge = next && links.find((l) => l.from === `c1:${o.id}` && l.to === `c1:${next.id}`);
	if (edge) steps.push([edge.id]);
});

/* ------------------------------------------------------------------ the run's outcome and what each operation left */
const fact = (label, value) => ({ label, value: String(value) });
const evidence = D.ops.map((o) => ({
	part: `c1:${o.op}`,
	facts: [
		...(o.request ? [fact('Request', o.request)] : []),
		...(o.kept ? [fact('Request kept', o.kept === 'inline' ? 'Inline' : o.kept === 'digest' ? `By digest only, ${o.bytes.toLocaleString('en-US')} bytes` : 'Not captured')] : []),
		fact('Answered', o.answers),
		...(o.ms ? [fact('Took', `${o.ms} ms`)] : []),
	],
}));
const lights = Object.fromEntries([...D.ops.map((o) => [`c1:${o.op}`, 'success']), ...inside.map((c) => [c.id, 'success'])]);
const run = D.run, out = run.output;
const operations = circuits.reduce((n, c) => n + c.scenarios.reduce((m, s) => m + s.cells.length, 0), 0);

const assembly = {
	$schema: '../../contracts/estate-assembly.draft.schema.json',
	v: 1,
	id: 'derived-assembly',
	title: run.objective.replace(/\.$/, ''),
	standing: 'read',
	source: {
		text: `Derived from run ${run.short}. Every capability, its ${operations} operations in all, their ports, their order and their calls are the run's own kept graphs, read ${R.read.at.slice(0, 10)}. The candidate's digest and OV3's proposal are samples.`,
		runId: run.id, objective: run.objective, readFrom: READ,
	},
	check: 'not-published',
	candidate: { revision: 1, digest: 'sha256:0d3c5a17 (sample)' },
	cards,
	bindings: [{ id: 'b1', from: { card: cardOf['generate-executive-financial-report'], port: 'outcome' }, to: { card: cardOf['download-artifact'], port: 'input' }, state: 'not-published' }],
	links,
	circuits,
	flows: [{ id: 'replay', label: `Run ${run.short}, step by step`, steps }],
	outcomes: [{
		id: `run-${run.short}`, label: `Run ${run.short}, as it ran`,
		says: `The pursuit ${out.status.toLowerCase()} and the objective was ${out.fulfillment.toLowerCase()}: the report for ${out.report.ticker} was ${out.report.status.toLowerCase()}, kept and ${out.report.delivery.toLowerCase()}.`,
		flow: 'replay', lights, evidence,
		context: [fact('Run', run.id), fact('Objective', run.objective), fact('Started', run.started), fact('Ended', run.ended), fact('Exit code', run.exitCode), fact('Calls failed', out.callsFailed)],
	}],
	proposal: {
		summary: 'Deliver the report: wire the downloaded artifact into the estate delivery, and stand the three steps in a row. (sample)',
		meaning: [{ op: 'bind', binding: 'b2', from: { card: cardOf['download-artifact'], port: 'outcome' }, to: { card: cardOf['deliver-estate-artifact'], port: 'input' } }],
		layout: [{ op: 'move', card: cardOf['deliver-estate-artifact'], at: [5.55, 1] }],
	},
	layout: { revision: 1, camera: 'bench', positions, open: [], explode: 0 },
};
const file = path.join(HERE, '..', 'data', 'assemblies', 'derived-assembly.json');
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, `${JSON.stringify(assembly, null, 2)}\n`);
console.log(`${path.relative(ROOT, file).replaceAll('\\', '/')}: ${cards.length} cards, ${operations} operations in ${circuits.length} circuits, ${links.length} links, ${steps.length} flow steps`);
