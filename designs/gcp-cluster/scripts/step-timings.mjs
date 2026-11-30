#!/usr/bin/env node
// @ts-check
/**
 * Where one report's seconds go, step by step, from a run's retained events (designs/gcp-cluster/README.md).
 * Reads one file and keeps nothing: an events capture `{runId, events}` as the estate's API pages them
 * (`GET /v1/runs/<id>/events`), either one already retained in the repository or one read with run-events.mjs.
 *
 *   node designs/gcp-cluster/scripts/step-timings.mjs                      the retained capture of run 519e707b (two reports, 2026-11-16)
 *   node designs/gcp-cluster/scripts/step-timings.mjs <capture.json>       another capture
 *   node designs/gcp-cluster/scripts/step-timings.mjs [capture] --json     the same, as JSON
 *
 * For each report in the capture (the capability of data/report-runs.json, as the run's own capability or nested in it):
 * its length; the model calls; the fetches and whether any two overlapped; the time the estate database spent handling
 * what was fetched (the HTTP exchange's return step and the page's extract step, both SQL); the other SQL steps; the
 * other steps; and the time between steps, which is the kernel's own. Then every fetch in order: when it started, its
 * time on the network, in the return step and in the extract step.
 *
 * It reads each step's own testimony (`cell-execution-testimony.v1`: start, end, provider), so nothing here is estimated.
 * A step that calls another capability is not counted itself: its time is its children's.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const RETAINED = 'flight-work/frontier-avgo-delivery-20261116/work/diagnose/actual-events.json';
const CAPABILITY = JSON.parse(fs.readFileSync(path.join(HERE, '../data/report-runs.json'), 'utf8')).capabilityId;
/** The providers whose steps are SQL in the estate database. */
const SQL = new Set(['sda-declared-read-graph-provider.v1', 'sfx-estate-database-run-statement', 'sql-server-client-execute']);
const EXCHANGE = 'cell:mechanic:http-exchange.exchange';
const RETURN = 'cell:mechanic:http-exchange.return';
const EXTRACT = 'cell:mechanic:scrape-web-page.extract';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const file = args.find((a) => !a.startsWith('--')) ?? path.join(ROOT, RETAINED);
if (!fs.existsSync(file)) {
  console.error(`no capture at ${file}`);
  process.exit(1);
}
const capture = JSON.parse(fs.readFileSync(file, 'utf8'));
/** @type {any[]} */
const events = capture.events ?? [];

const ms = (/** @type {string} */ s) => Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(s) ? s : `${s}Z`);
const r2 = (/** @type {number} */ v) => Math.round(v / 10) / 100;
/** An execution id without its nesting marks, so a parent's id is a prefix of its children's. */
const bare = (/** @type {string} */ id) => id.replace(/^(nested:)+/, '');
/** The steps that led to an execution, outermost first, without their occurrence numbers. @param {string} id @param {string} under */
const chain = (id, under) => bare(id).slice(under.length).split(':cell:mechanic:').filter(Boolean).map((s) => s.replace(/:\d+$/, ''));

/** @type {any[]} */
const cells = events.filter((e) => e.kind === 'observation' && e.payload?.testimonyType === 'cell-execution-testimony.v1').map((e) => e.payload);
const nested = events.filter((e) => e.kind === 'nested-capability-invocation.v1').map((e) => e.payload);
const invoking = new Set(nested.map((n) => n.invokingCellExecutionId));

// Each report: nested in another capability's run (one admission each), or the run's own capability.
const roots = nested.filter((n) => n.capabilityId === CAPABILITY && n.kind === 'admission').map((n) => bare(n.rootExecutionId));
if (!roots.length && cells.some((c) => bare(c.rootExecutionId) === `execution:graph:${CAPABILITY}`)) roots.push(`execution:graph:${CAPABILITY}`);

const reports = roots.map((root, index) => {
  const mine = cells.filter((c) => bare(c.cellExecutionId).startsWith(`${root}:`));
  // A step that called another capability holds its children's time: only the steps that did the work are summed.
  const leaves = mine.filter((c) => c.cellAltitude === 'mechanic' && !invoking.has(c.cellExecutionId));
  const from = Math.min(...mine.map((c) => ms(c.startedAt)));
  const to = Math.max(...mine.map((c) => ms(c.completedAt)));
  const sum = (/** @type {any[]} */ list) => list.reduce((t, c) => t + c.durationMilliseconds, 0);

  const exchanges = leaves.filter((c) => c.cellId === EXCHANGE).sort((a, b) => ms(a.startedAt) - ms(b.startedAt));
  const calls = exchanges.map((c) => {
    const steps = chain(c.rootExecutionId, root);
    const model = steps[steps.length - 1]?.startsWith('ask-model.');
    const back = leaves.find((x) => x.cellId === RETURN && x.rootExecutionId === c.rootExecutionId);
    const page = leaves.find((x) => x.cellId === EXTRACT && bare(c.rootExecutionId).startsWith(`${bare(x.rootExecutionId)}:`));
    return {
      what: steps[steps.length - 2] ?? steps[steps.length - 1] ?? '',
      model: !!model,
      startedAt: r2(ms(c.startedAt) - from),
      network: r2(c.durationMilliseconds),
      returnSql: back ? r2(back.durationMilliseconds) : 0,
      extractSql: page ? r2(page.durationMilliseconds) : 0,
      a: ms(c.startedAt),
      b: ms(c.completedAt),
    };
  });
  const fetches = calls.filter((c) => !c.model);
  const models = calls.filter((c) => c.model);
  const overlapping = fetches.filter((f, i) => fetches.slice(i + 1).some((g) => g.a < f.b)).length;
  const handled = leaves.filter((c) => c.cellId === RETURN || c.cellId === EXTRACT);
  const otherSql = leaves.filter((c) => SQL.has(c.providerProfileId) && c.cellId !== RETURN && c.cellId !== EXTRACT);
  const rest = leaves.filter((c) => c.cellId !== EXCHANGE && !SQL.has(c.providerProfileId));
  const wall = to - from;
  return {
    report: index + 1,
    startedAt: new Date(from).toISOString(),
    seconds: r2(wall),
    steps: mine.length,
    nestedCapabilities: nested.filter((n) => n.kind === 'admission' && bare(n.rootExecutionId).startsWith(`${root}:`)).length,
    modelCalls: { count: models.length, seconds: r2(models.reduce((t, c) => t + c.network * 1000, 0)) },
    fetches: { count: fetches.length, networkSeconds: r2(fetches.reduce((t, c) => t + c.network * 1000, 0)), longestSeconds: Math.max(0, ...fetches.map((c) => c.network)), overlapping },
    fetchedHandledInSql: { steps: handled.length, seconds: r2(sum(handled)), returnSeconds: r2(sum(handled.filter((c) => c.cellId === RETURN))), extractSeconds: r2(sum(handled.filter((c) => c.cellId === EXTRACT))) },
    otherSql: { steps: otherSql.length, seconds: r2(sum(otherSql)) },
    otherSteps: { steps: rest.length, seconds: r2(sum(rest)) },
    betweenSteps: r2(wall - sum(leaves)),
    calls: calls.map(({ a, b, ...c }) => c),
  };
});

if (asJson) {
  process.stdout.write(JSON.stringify({ runId: capture.runId ?? null, capture: path.relative(ROOT, file), reports }, null, 1) + '\n');
} else if (!reports.length) {
  console.log(`no ${CAPABILITY} in ${path.relative(ROOT, file)}`);
} else {
  const n = (/** @type {number} */ v) => v.toFixed(2).padStart(6);
  for (const r of reports) {
    console.log(`run ${String(capture.runId ?? '').slice(0, 8)}, report ${r.report}, started ${r.startedAt}: ${r.seconds} s, ${r.steps} steps, ${r.nestedCapabilities} capabilities called`);
    console.log(`  model calls                 ${String(r.modelCalls.count).padStart(3)}  ${n(r.modelCalls.seconds)} s`);
    console.log(`  fetches, on the network     ${String(r.fetches.count).padStart(3)}  ${n(r.fetches.networkSeconds)} s   ${r.fetches.overlapping ? `${r.fetches.overlapping} overlapped another` : 'one after another'}; the longest alone took ${r.fetches.longestSeconds} s`);
    console.log(`  what was fetched, in SQL    ${String(r.fetchedHandledInSql.steps).padStart(3)}  ${n(r.fetchedHandledInSql.seconds)} s   return ${r.fetchedHandledInSql.returnSeconds} s, extract ${r.fetchedHandledInSql.extractSeconds} s`);
    console.log(`  other SQL steps             ${String(r.otherSql.steps).padStart(3)}  ${n(r.otherSql.seconds)} s`);
    console.log(`  other steps                 ${String(r.otherSteps.steps).padStart(3)}  ${n(r.otherSteps.seconds)} s`);
    console.log(`  between steps (the kernel)       ${n(r.betweenSteps)} s`);
    console.log('  start   network  return  extract  call');
    for (const c of r.calls) console.log(`  ${n(c.startedAt)}  ${n(c.network)}  ${n(c.returnSql)}  ${n(c.extractSql)}   ${c.model ? 'model: ' : ''}${c.what}`);
    console.log('');
  }
}
