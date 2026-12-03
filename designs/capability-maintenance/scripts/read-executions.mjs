// @ts-check
/**
 * A run's executions as the estate kept them, for the console's estate view (the run's executions, contracts/runs.draft.schema.json): every capability the run
 * executed (the run's own and every one a nested invocation reached, at any depth), each with the execution that invoked it and the operation that
 * made the call, when it was admitted and when it returned (milliseconds from the run's first kept event), what it returned, and its operations in
 * its graph's order, each with the port it is bound through and the calls it made. Nothing else is kept: no request, answer, payload or input value. It is a read, kept with its run id;
 * the run's evidence stays where the estate retains it.
 *
 *   node designs/capability-maintenance/scripts/read-executions.mjs <capability> <runId>
 *        read the run's retained events and keep them with the run in data/runs/<capability>.json, times and returns included
 *   node designs/capability-maintenance/scripts/read-executions.mjs <capability> --structure <read.json>
 *        lay the run's executions out from a read of the run's structure the repository already keeps
 *        (designs/3d-estate-engineering/data/reads/run-<short>.json, made by that design's read-run.mjs with the same app modules): each capability's
 *        operations in graph order and the capabilities each called, expanded call by call in the order the run made them; no times or returns,
 *        which that read did not keep
 *
 * The first reads the run's events with the website's own reads (src/sfx-api) and the session the installed SideFX CLI keeps (`sfx login`), as
 * designs/3d-estate-engineering/scripts/read-run.mjs does; the bearer is never printed, logged or written. The events are reduced by the app's own
 * src/lib/run-calls.js. One read of the run's events; no run is admitted.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const load = (/** @type {string} */ p) => import(pathToFileURL(path.join(ROOT, p)).href);
const usage = 'usage: node designs/capability-maintenance/scripts/read-executions.mjs <capability> <runId> | <capability> --structure <read.json>';

const args = process.argv.slice(2);
const capability = args[0];
if (!capability || !args[1]) { console.error(usage); process.exit(2); }

/** @type {{ read: any, run: any, executions: any[] }} */
const made = args[1] === '--structure' ? fromStructure(args[2]) : await fromEvents(args[1]);
// Kept with the run it reads, in the capability's runs (kept by hand from the repository's records): the run must be there first.
const file = path.join(HERE, '..', 'data', 'runs', `${capability}.json`);
const runs = JSON.parse(fs.readFileSync(file, 'utf8'));
const kept = runs.runs.find((/** @type {any} */ r) => r.id === made.run.id);
if (!kept) { console.error(`read-executions.mjs: ${path.relative(ROOT, file)} keeps no run ${made.run.id}; record the run there first`); process.exit(2); }
kept.executions = { read: made.read, ms: made.run.ms, executions: made.executions };
fs.writeFileSync(file, `${JSON.stringify(runs, null, 1)}\n`);
console.log(`${path.relative(ROOT, file)}: run ${made.run.short}, ${made.executions.length} executions of ${new Set(made.executions.map((x) => x.capability)).size} capabilities, ${Math.round(JSON.stringify(kept.executions).length / 1024)} KB`);
for (const x of made.executions) console.log(`  ${'  '.repeat(x.depth)}${x.capability}${x.by ? ` <- ${x.by}` : ''}${x.admitted === null ? '' : `  ${x.admitted}..${x.returned ?? '—'} ms`}${x.variant ?? x.disposition ? `  ${x.variant ?? x.disposition}` : ''}`);

/**
 * The run's executions from a kept read of its structure: the run's own capability, then each call in the order the run made it (its operations in
 * graph order, a call's capability executed before the next operation), each capability's operations as the read keeps them.
 * @param {string | undefined} source
 */
function fromStructure(source) {
  if (!source) { console.error(usage); process.exit(2); }
  const kept = JSON.parse(fs.readFileSync(path.resolve(ROOT, source), 'utf8'));
  const C = kept.capabilities;
  /** @type {any[]} */
  const executions = [];
  /** @param {string} id @param {string | null} parent @param {number} depth @param {string | undefined} by @param {string[]} lineage */
  const execute = (id, parent, depth, by, lineage) => {
    const key = parent === null ? 'root' : String(executions.length);
    const c = C[id];
    const x = { key, capability: id, parent, depth, ...(by ? { by } : {}), admitted: null, returned: null, ...(c?.graphDigest ? { graph: c.graphDigest } : {}), operations: /** @type {any[]} */ ([]) };
    executions.push(x);
    if (!c || lineage.includes(id)) return key;
    x.operations = c.operations.map((/** @type {any} */ o) => ({ id: o.id, role: o.role, ...(o.platform ? { port: o.platform } : {}), calls: /** @type {string[]} */ ([]) }));
    c.operations.forEach((/** @type {any} */ o, /** @type {number} */ i) => {
      for (const callee of o.calls ?? []) x.operations[i].calls.push(execute(callee, key, depth + 1, o.id, [...lineage, id]));
    });
    for (const o of x.operations) if (!o.calls.length) delete o.calls;
    return key;
  };
  execute(kept.root, null, 0, undefined, []);
  const counted = Object.fromEntries(Object.entries(C).map(([id, c]) => [id, /** @type {any} */ (c).executions]));
  for (const [id, n] of Object.entries(counted)) {
    const laid = executions.filter((x) => x.capability === id).length;
    if (laid !== n) throw new Error(`${id}: the read counts ${n} executions and the call tree lays out ${laid}`);
  }
  return {
    read: { runId: kept.read.runId, at: kept.read.at, by: 'designs/capability-maintenance/scripts/read-executions.mjs --structure', through: source, events: kept.read.events },
    run: { id: kept.read.runId, short: kept.read.runId.slice(0, 8), ms: null },
    executions,
  };
}

/** The run's executions from its retained events, times and returns included. @param {string} runId */
async function fromEvents(runId) {
  const { sfxApiPolicy } = await load('src/policy/sfx-api.js');
  const { runCalls, localName } = await load('src/lib/run-calls.js');
  const { createSfxApiClient } = await load('src/sfx-api/client.js');
  const { createRunEvidence } = await load('src/sfx-api/events.js');
  const { openCliSession } = await load('scripts/records/cli-session.mjs');
  const session = await openCliSession();
  if ('why' in session) { console.error(`read-executions.mjs: ${session.why}`); process.exit(2); }
  const quiet = () => {};
  // What the app's reads warn of (the operation and its problems, never the session) goes to stderr, so a refused read says why.
  const said = (/** @type {string} */ msg, /** @type {any} */ meta) => console.error(`read-executions.mjs: ${msg}${meta ? ` ${JSON.stringify({ operation: meta.operation, status: meta.status, problems: meta.problems, code: meta.code })}` : ''}`);
  const logger = { info: quiet, warn: said, error: said, debug: quiet };
  const client = createSfxApiClient({ origin: session.endpoint, policy: sfxApiPolicy, logger, now: Date.now });
  const evidence = createRunEvidence({ client, maxDecodedBytes: sfxApiPolicy.operations.readRunEvents.maxDecodedBytes, logger });
  const read = await evidence.readEvents({ runId, token: session.token });
  if (read.kind !== 'events') { console.error(`read-executions.mjs: the events of ${runId} answered ${read.kind}${read.cause ? ` (${read.cause})` : ''}`); process.exit(2); }
  const events = read.events;
  const run = runCalls(events);
  const t0 = Date.parse(run.startedAt ?? '');
  const ms = (/** @type {string | undefined} */ at) => (at && Number.isFinite(t0) ? Math.max(0, Date.parse(at) - t0) : null);
  const callOf = new Map(run.calls.map((/** @type {any} */ c) => [String(c.cursor), c]));
  const executions = run.executions.map((/** @type {any} */ x) => {
    const call = x.key === 'root' ? null : callOf.get(x.key);
    const parent = call ? (call.parent === null ? 'root' : String(call.parent)) : null;
    const back = x.returned ?? null;
    return {
      key: x.key,
      capability: x.capabilityId,
      parent,
      depth: call ? call.depth : 0,
      ...(call?.operationId ? { by: localName(call.operationId, run.executions.find((/** @type {any} */ p) => p.key === parent)?.capabilityId ?? '') } : {}),
      admitted: call ? ms(call.at) : 0,
      returned: back ? ms(back.at) : null,
      ...(back ? { disposition: back.disposition, ...(back.outcomeVariant ? { variant: back.outcomeVariant } : {}) } : {}),
      ...(x.graphDigest ? { graph: x.graphDigest } : {}),
      operations: x.operations.map((/** @type {any} */ o) => ({ id: localName(o.operationId, x.capabilityId), role: o.role, ...(o.port ? { port: o.port } : {}), ...(o.calls.length ? { calls: o.calls.map(String) } : {}) })),
    };
  });
  return {
    read: { runId, at: new Date().toISOString(), by: 'designs/capability-maintenance/scripts/read-executions.mjs', through: 'src/sfx-api readRunEvents, reduced by src/lib/run-calls.js', events: events.length },
    run: { id: runId, short: runId.slice(0, 8), ms: run.endedAt ? ms(run.endedAt) : null },
    executions,
  };
}
