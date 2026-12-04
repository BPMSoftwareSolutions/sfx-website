// @ts-check
/**
 * A run's timeline as the experience plays it (contracts/timeline.draft.schema.json): every capability the run executed (its own and every one a
 * nested invocation reached, at any depth), the execution and operation that invoked each, when it was admitted and when it returned, what it
 * returned, and its operations in its graph's order, each with every time it ran (from, to, disposition) as the run's cell testimonies say. Times
 * are milliseconds from the run's first kept event. Nothing else is kept: no request, answer, payload, input or output value. It is a read, kept
 * with its run id; the run's evidence stays where the estate retains it, and the page reads the run's output there when it is built.
 *
 *   node designs/capability-experience/scripts/read-timeline.mjs <runId>
 *        read the run's retained events and keep its timeline in data/timelines/<short>.json
 *
 * It reads the run's events with the website's own reads (src/sfx-api) and the session the installed SideFX CLI keeps (`sfx login`), as
 * designs/capability-maintenance/scripts/read-executions.mjs does; the bearer is never printed, logged or written. The structure comes from the
 * app's own src/lib/run-calls.js. One read of the run's events; no run is admitted.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const load = (/** @type {string} */ p) => import(pathToFileURL(path.join(ROOT, p)).href);
const usage = 'usage: node designs/capability-experience/scripts/read-timeline.mjs <runId>';

const runId = process.argv[2];
if (!runId || !/^[0-9a-f-]{36}$/.test(runId)) { console.error(usage); process.exit(2); }

const { sfxApiPolicy } = await load('src/policy/sfx-api.js');
const { runCalls, localName } = await load('src/lib/run-calls.js');
const { createSfxApiClient } = await load('src/sfx-api/client.js');
const { createRunEvidence } = await load('src/sfx-api/events.js');
const { openCliSession } = await load('scripts/records/cli-session.mjs');
const session = await openCliSession();
if ('why' in session) { console.error(`read-timeline.mjs: ${session.why}`); process.exit(2); }
const quiet = () => {};
const said = (/** @type {string} */ msg, /** @type {any} */ meta) => console.error(`read-timeline.mjs: ${msg}${meta ? ` ${JSON.stringify({ operation: meta.operation, status: meta.status })}` : ''}`);
const logger = { info: quiet, warn: said, error: said, debug: quiet };
const client = createSfxApiClient({ origin: session.endpoint, policy: sfxApiPolicy, logger, now: Date.now });
const evidence = createRunEvidence({ client, maxDecodedBytes: sfxApiPolicy.operations.readRunEvents.maxDecodedBytes, logger });
const read = await evidence.readEvents({ runId, token: session.token });
if (read.kind !== 'events') { console.error(`read-timeline.mjs: the events of ${runId} answered ${read.kind}${read.cause ? ` (${read.cause})` : ''}`); process.exit(2); }

const events = /** @type {any[]} */ (read.events);
const run = runCalls(events);
const t0 = Date.parse(run.startedAt ?? '');
const ms = (/** @type {string | undefined | null} */ at) => (at && Number.isFinite(t0) && Number.isFinite(Date.parse(at)) ? Math.max(0, Date.parse(at) - t0) : null);
/** A cell's id is cell:<altitude>:<the operation's id>. */
const CELL = /^cell:[a-z]+:/;
// Every time an operation ran, by its execution and its cell: the cell testimonies of top-level operation cells only (an expression's fields are
// that operation's own work, and their cells name no operation of the graph).
/** @type {Map<string, { from: number | null, to: number | null, disposition: string }[]>} */
const ran = new Map();
for (const e of events) {
  const p = e.payload;
  if (e.kind !== 'observation' || p?.testimonyType !== 'cell-execution-testimony.v1' || typeof p.cellId !== 'string') continue;
  const k = `${p.rootExecutionId} ${p.cellId.replace(CELL, '')}`;
  const list = ran.get(k) ?? [];
  list.push({ from: ms(p.startedAt), to: ms(p.completedAt), disposition: String(p.disposition ?? 'unknown') });
  ran.set(k, list);
}
const callOf = new Map(run.calls.map((/** @type {any} */ c) => [String(c.cursor), c]));
const executions = run.executions.map((/** @type {any} */ x) => {
  const call = x.key === 'root' ? null : callOf.get(x.key);
  const parent = call ? (call.parent === null ? 'root' : String(call.parent)) : null;
  const back = x.returned ?? null;
  const parentCapability = run.executions.find((/** @type {any} */ p) => p.key === parent)?.capabilityId ?? '';
  return {
    key: x.key,
    capability: x.capabilityId,
    parent,
    depth: call ? call.depth : 0,
    by: call?.operationId ? localName(call.operationId, parentCapability) : null,
    admitted: call ? ms(call.at) : 0,
    returned: back ? ms(back.at) : null,
    disposition: back?.disposition ?? null,
    variant: back?.outcomeVariant ?? null,
    operations: x.operations.map((/** @type {any} */ o) => ({
      id: localName(o.operationId, x.capabilityId),
      role: o.role,
      runs: (ran.get(`${x.rootExecutionId} ${o.operationId}`) ?? []).sort((a, b) => (a.from ?? 0) - (b.from ?? 0)),
      calls: o.calls.map((/** @type {any} */ c) => String(c)),
    })),
  };
});
const timeline = {
  $schema: '../../contracts/timeline.draft.schema.json',
  run: runId,
  short: runId.slice(0, 8),
  read: { at: new Date().toISOString(), by: 'designs/capability-experience/scripts/read-timeline.mjs', through: 'src/sfx-api readRunEvents, reduced by src/lib/run-calls.js', events: events.length },
  ms: ms(run.endedAt),
  executions,
};
const out = path.join(HERE, '..', 'data', 'timelines', `${timeline.short}.json`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(timeline, null, 1) + '\n');
const steps = executions.reduce((n, x) => n + x.operations.reduce((m, o) => m + o.runs.length, 0), 0);
console.log(`read-timeline.mjs: ${path.relative(ROOT, out)}: ${executions.length} executions, ${steps} operation runs, ${timeline.ms} ms, from ${events.length} events`);
