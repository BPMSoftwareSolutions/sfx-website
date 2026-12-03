// @ts-check
/**
 * A run's executions as the estate kept them, for the console's estate view: every capability the run executed (the run's own and every one a
 * nested invocation reached, at any depth), each with the execution that invoked it and the operation that made the call, when it was admitted and
 * when it returned (milliseconds from the run's first kept event), what it returned, and its operations in its graph's order with the calls each made.
 * Nothing else is kept: no request, answer, payload or input value. It is a read, kept with its run id and the digest of each graph; the run's
 * evidence stays where the estate retains it.
 *
 *   node designs/capability-maintenance/scripts/read-executions.mjs <capability> <runId>   read the run, write data/executions/<capability>.json
 *
 * Reads the run's retained events with the website's own reads (src/sfx-api) and the session the installed SideFX CLI keeps (`sfx login`), as
 * designs/3d-estate-engineering/scripts/read-run.mjs does; the bearer is never printed, logged or written. The events are reduced by the app's own
 * src/lib/run-calls.js. One read of the run's events; no run is admitted.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const load = (/** @type {string} */ p) => import(pathToFileURL(path.join(ROOT, p)).href);
const { sfxApiPolicy } = await load('src/policy/sfx-api.js');
const { runCalls, localName } = await load('src/lib/run-calls.js');
const { createSfxApiClient } = await load('src/sfx-api/client.js');
const { createRunEvidence } = await load('src/sfx-api/events.js');
const { openCliSession } = await load('scripts/records/cli-session.mjs');

const [capability, runId] = process.argv.slice(2);
if (!capability || !runId) {
  console.error('usage: node designs/capability-maintenance/scripts/read-executions.mjs <capability> <runId>');
  process.exit(2);
}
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
// The run's own execution returned when its own outcome came back; a call's, when its execution-outcome-returned.v1 did.
const ended = run.endedAt ? ms(run.endedAt) : null;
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
    operations: x.operations.map((/** @type {any} */ o) => ({
      id: localName(o.operationId, x.capabilityId),
      role: o.role,
      ...(o.calls.length ? { calls: o.calls.map(String) } : {}),
    })),
  };
});
const out = {
  $schema: '../../contracts/executions.draft.schema.json',
  capability,
  read: { runId, at: new Date().toISOString(), by: 'designs/capability-maintenance/scripts/read-executions.mjs', through: 'src/sfx-api readRunEvents, reduced by src/lib/run-calls.js', events: events.length },
  run: { id: runId, short: runId.slice(0, 8), ms: ended },
  executions,
};
const file = path.join(HERE, '..', 'data', 'executions', `${capability}.json`);
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, `${JSON.stringify(out, null, 1)}\n`);
console.log(`${path.relative(ROOT, file)}: ${events.length} events, ${executions.length} executions, ${Math.round(fs.statSync(file).size / 1024)} KB`);
for (const x of executions) console.log(`  ${'  '.repeat(x.depth)}${x.capability}${x.by ? ` <- ${x.by}` : ''}  ${x.admitted ?? '?'}..${x.returned ?? '—'} ms  ${x.variant ?? x.disposition ?? 'no return kept'}`);
