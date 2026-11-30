#!/usr/bin/env node
// @ts-check
/**
 * How loaded the estate database was while each retained report ran (designs/gcp-cluster/README.md).
 * Reads only: Azure Monitor's per-minute metric of the database (`az monitor metrics list`, your `az login`), over each
 * report's own start-to-delivery window, which it takes from report-timings.mjs. It reads nothing inside the database
 * and starts no run.
 *
 *   node designs/gcp-cluster/scripts/database-load.mjs                          every retained report: its minutes, average and peak
 *   node designs/gcp-cluster/scripts/database-load.mjs --from <ISO> --to <ISO>  one window, minute by minute
 *   node designs/gcp-cluster/scripts/database-load.mjs --json                   the same, as JSON
 *   ... --db sfx-identity --metric app_cpu_percent                              the run evidence store instead of the estate
 *
 * The metric is the database's DTU consumption: the highest of CPU, data IO and log IO, as a percentage of what its
 * tier allows. Azure keeps it for 93 days in one-minute buckets. A report spans one to three buckets, and a bucket also
 * holds whatever else ran in that minute, so a report's row is a floor (the averages) and a ceiling (the peak), not its
 * exact cost.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SERVER = 'bpmsoftwaresolutions';
const args = process.argv.slice(2);
const flag = (/** @type {string} */ name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const asJson = args.includes('--json');
const db = flag('--db') ?? 'sidefx';
const metric = flag('--metric') ?? 'dtu_consumption_percent';
const MINUTE = 60_000;

/** @param {string[]} a */
const az = (a) => execFileSync('az', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 16 << 20 });

const server = az(['sql', 'server', 'list', '--query', `[?name=='${SERVER}'].id | [0]`, '-o', 'tsv']).trim();
if (!server) {
  console.error(`az lists no SQL server named ${SERVER}: sign in with az login to the subscription that holds it`);
  process.exit(1);
}
const resource = `${server}/databases/${db}`;

/**
 * The metric minute by minute across a window, widened to whole minutes.
 * @param {number} from @param {number} to epoch ms
 * @returns {{minute: string, average: number | null, peak: number | null}[]}
 */
function minutes(from, to) {
  const a = new Date(Math.floor(from / MINUTE) * MINUTE).toISOString();
  const b = new Date(Math.ceil(to / MINUTE) * MINUTE).toISOString();
  const answer = JSON.parse(az(['monitor', 'metrics', 'list', '--resource', resource, '--metric', metric, '--start-time', a, '--end-time', b, '--interval', 'PT1M', '--aggregation', 'Average', 'Maximum', '-o', 'json']));
  return (answer.value?.[0]?.timeseries?.[0]?.data ?? []).map((/** @type {any} */ p) => ({ minute: p.timeStamp.slice(0, 16) + 'Z', average: p.average ?? null, peak: p.maximum ?? null }));
}

/** @param {{average: number | null, peak: number | null}[]} m */
function summary(m) {
  const av = m.map((x) => x.average).filter((v) => v !== null);
  const pk = m.map((x) => x.peak).filter((v) => v !== null);
  const r1 = (/** @type {number} */ v) => Math.round(v * 10) / 10;
  return av.length ? { lowestMinuteAverage: r1(Math.min(.../** @type {number[]} */ (av))), highestMinuteAverage: r1(Math.max(.../** @type {number[]} */ (av))), peak: r1(Math.max(.../** @type {number[]} */ (pk))) } : null;
}

/** @type {{label: string, from: string, to: string, minutes: ReturnType<typeof minutes>, summary: ReturnType<typeof summary>}[]} */
const windows = [];
if (flag('--from') && flag('--to')) {
  const from = Date.parse(/** @type {string} */ (flag('--from')));
  const to = Date.parse(/** @type {string} */ (flag('--to')));
  if (Number.isNaN(from) || Number.isNaN(to) || to <= from) {
    console.error('--from and --to are instants, the second after the first: 2026-11-29T16:09Z');
    process.exit(1);
  }
  const m = minutes(from, to);
  windows.push({ label: 'window', from: new Date(from).toISOString(), to: new Date(to).toISOString(), minutes: m, summary: summary(m) });
} else {
  // Each report's own window, as report-timings.mjs reads it from the retained runs.
  const timings = JSON.parse(execFileSync(process.execPath, [path.join(HERE, 'report-timings.mjs'), '--json'], { encoding: 'utf8', maxBuffer: 64 << 20 }));
  for (const row of timings.rows) {
    if (!row.report) continue;
    const from = Date.parse(row.report.startedAt);
    const to = Date.parse(row.report.deliveredAt ?? row.report.generatedAt);
    const m = minutes(from, to);
    windows.push({ label: row.runId.slice(0, 8), from: row.report.startedAt, to: new Date(to).toISOString(), minutes: m, summary: summary(m) });
  }
}

if (asJson) {
  process.stdout.write(JSON.stringify({ database: db, metric, windows }, null, 1) + '\n');
} else {
  console.log(`${db}, ${metric}, one-minute buckets (average / peak, percent)`);
  for (const w of windows) {
    const s = w.summary;
    console.log(
      [
        w.label.padEnd(9),
        `${w.from.slice(0, 19)}Z to ${w.to.slice(11, 19)}Z`,
        ' |',
        s ? `minute averages ${s.lowestMinuteAverage} to ${s.highestMinuteAverage}, peak ${s.peak}` : 'no data kept for this window',
        ' |',
        w.minutes.map((m) => `${m.minute.slice(11, 16)} ${m.average === null ? '—' : Math.round(m.average * 10) / 10}/${m.peak === null ? '—' : m.peak}`).join('  '),
      ].join(' '),
    );
  }
}
