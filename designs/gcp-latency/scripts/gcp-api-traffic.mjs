#!/usr/bin/env node
// Standalone, no network, no dependencies. Reads Cloud Monitoring CSV exports of the Consumed API metrics
// (serviceruntime.googleapis.com/api/request_count and api/request_latencies) and reports what is calling the API.
//
//   node designs/gcp-latency/scripts/gcp-api-traffic.mjs <export.csv | export.zip> [...]
//   node designs/gcp-latency/scripts/gcp-api-traffic.mjs --json <export.csv | export.zip> [...]   the same, as JSON
//
//   import { readExports, analyze } from './gcp-api-traffic.mjs';   analyze(readExports(files)) -> the same findings, as data
//
// Pass every export of one window together (for example Traffic_by_response_code.csv,
// "Latency_by_API_method_(median).csv" and Overall_latency.zip, which is read as downloaded). For each file it reports:
//   - request_count: each series' calls per hour and the timer period that implies, how tightly it keeps that beat
//     (the lattice), and when a series shifted level. Exported by method and response_code (and credential_id), it says
//     which method returns what, for whom;
//   - request_latencies by method (p50): each method's hours present, its p50, and its calls per hour recovered from the
//     percentile itself, plus the methods that stop or start and the ones that appear only in a few hours;
//   - request_latencies over all methods (p50): the same recovery, checked against the hourly total of the count export.
// Rows are stamped with the end of their window (an export taken mid-hour ends with a part-hour row), so a row stamped
// 17:00 covers 16:00 to 17:00. Every time reported here is a window, or the moment a window starts.
//
// How calls are recovered from a median. Cloud Monitoring computes a percentile of a distribution by linear interpolation
// inside the bucket that holds rank p*N; this metric's buckets are powers of two in microseconds. For the median,
// f = (value - lo)/(hi - lo) = (N/2 - below)/inBucket with whole numbers N, below and inBucket, so the smallest inBucket
// that makes 2*f*inBucket whole gives the least N the value allows: N >= 2*inBucket*max(f, 1 - f). That is a lower
// bound for each hour; for a method on a steady timer its maximum over many hours is the timer's rate. A value at a
// bucket's midpoint (f = 1/2) allows a single call, which is why one slow call can look like an "8x" hourly median.
// The check against the count export's hourly totals is reported so the model is tested on each run, not assumed.
//
// The lattice. A caller on one strict timer of period T puts 3600/T calls in every hour, give or take the one call a
// window boundary can move: the running sum of (calls - 3600/T) stays inside a band one call wide, and steps when the
// timer is restarted. Two free-running timers each of 2T scatter it by up to two. The widest band in any day is reported.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';

/** The CSV entries of a zip archive, read with zlib alone (stored or deflated entries). @param {Buffer} buf */
export function unzip(buf) {
  let end = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error('not a zip archive');
  const out = [];
  for (let i = 0, p = buf.readUInt32LE(end + 16); i < buf.readUInt16LE(end + 10); i++) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20), local = buf.readUInt32LE(p + 42);
    const nameLength = buf.readUInt16LE(p + 28), name = buf.toString('utf8', p + 46, p + 46 + nameLength);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const data = buf.subarray(start, start + size);
    if (name.toLowerCase().endsWith('.csv')) out.push({ name, text: (method === 8 ? zlib.inflateRawSync(data) : data).toString('utf8') });
    p += 46 + nameLength + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return out;
}

/** One export: its metric, aligner, reducer, series labels and rows (the final row is kept apart as possibly partial). @param {string} name @param {string} text */
export function parse(name, text) {
  const lines = text.split(/\r?\n/).filter((l) => l.length);
  const ids = lines[0].split(',').slice(1);
  const head = /api\/(request_count|request_latencies)\.[^.]+\.(ALIGN_[A-Z_]+)\.(REDUCE_[A-Z_]+?)(?:_(\d+))?\./.exec(ids[0] ?? '');
  if (!head) return null;
  /** @type {Record<string, string[]>} */
  const labels = {};
  let i = 1;
  for (; i < lines.length; i++) {
    const cells = lines[i].split(',');
    if (!Number.isNaN(Date.parse(cells[0]))) break;
    labels[cells[0]] = cells.slice(1);
  }
  const rows = lines.slice(i).map((line) => {
    const cells = line.split(',');
    return { t: new Date(cells[0]), v: cells.slice(1).map((x) => (x === 'undefined' || x === '' ? null : Number(x))) };
  });
  const keys = Object.keys(labels).filter((k) => k !== 'project_id');
  const series = ids.map((_, j) => keys.map((k) => `${k}=${labels[k][j]}`).join(' ') || 'all');
  const step = median(rows.slice(1).map((r, k) => (r.t.getTime() - rows[k].t.getTime()) / 1000)) ?? 3600;
  return { name, metric: head[1], aligner: head[2], reducer: head[3], percentile: head[4] ? Number(head[4]) : null, keys, series, rows: rows.slice(0, -1), partial: rows.at(-1), step };
}

/** Every Consumed API export in the files (a zip is read entry by entry); what is not one is named in `skipped`. @param {string[]} files */
export function readExports(files) {
  /** @type {string[]} */
  const skipped = [];
  const exports = files.flatMap((file) => {
    const buf = fs.readFileSync(file);
    const entries = buf.readUInt32LE(0) === 0x04034b50 ? unzip(buf).map((e) => ({ name: `${path.basename(file)}/${e.name}`, text: e.text })) : [{ name: path.basename(file), text: buf.toString('utf8') }];
    return entries.map((e) => parse(e.name, e.text) ?? (skipped.push(e.name), null)).filter((x) => x !== null);
  });
  return { exports: /** @type {NonNullable<ReturnType<typeof parse>>[]} */ (exports), skipped };
}

/** @param {(number | null)[]} a */
export function median(a) { const s = /** @type {number[]} */ (a.filter((x) => x !== null)).sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; }
/** @param {(number | null)[]} a @param {number} q */
export function quantile(a, q) { const s = /** @type {number[]} */ (a.filter((x) => x !== null)).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : null; }

/** The least calls an interpolated median allows: N >= 2*k*max(f, 1 - f) for the smallest k making 2*f*k whole. @param {number} seconds */
export function leastCalls(seconds) {
  const us = seconds * 1e6, lo = 2 ** Math.floor(Math.log2(us)), f = (us - lo) / lo;
  for (let k = 1; k <= 5000; k++) {
    const m = 2 * f * k;
    if (Math.abs(m - Math.round(m)) < 1e-6) return Math.max(1, Math.round(m), 2 * k - Math.round(m));
  }
  return null;
}
/** Where a value sits in its power-of-two microsecond bucket: the bucket's bounds in ms and the fraction across it. @param {number} seconds */
export function bucketOf(seconds) {
  const us = seconds * 1e6, lo = 2 ** Math.floor(Math.log2(us));
  return { lo: lo / 1000, hi: (2 * lo) / 1000, f: (us - lo) / lo, exponent: Math.log2(lo) };
}
/** Whether a median allows exactly n calls (some whole inBucket k and below b with n/2 - b = f*k, 0 <= b <= n - k). @param {number} seconds @param {number} n */
export function allows(seconds, n) {
  const us = seconds * 1e6, lo = 2 ** Math.floor(Math.log2(us)), f = (us - lo) / lo;
  for (let k = 1; k <= n; k++) { const b = n / 2 - f * k; if (Math.abs(b - Math.round(b)) < 1e-6 && Math.round(b) >= 0 && Math.round(b) + k <= n) return true; }
  return false;
}
/**
 * The single split that best divides a series into two levels, with its size relative to the noise. A row far from
 * both levels (a one-hour burst at a restart) is left out of the second pass, so it cannot move the split.
 * @param {number[]} values
 */
export function shift(values) {
  const n = values.length;
  if (n < 48) return null;
  /** @param {(i: number) => boolean} keep */
  const split = (keep) => {
    const sum = [0], sq = [0], cnt = [0];
    values.forEach((x, i) => { const k = keep(i) ? 1 : 0; sum.push(sum[i] + k * x); sq.push(sq[i] + k * x * x); cnt.push(cnt[i] + k); });
    /** @type {{ s: number, sse: number, ma: number, mb: number, na: number, nb: number } | null} */
    let best = null;
    for (let s = 24; s <= n - 24; s++) {
      const na = cnt[s], nb = cnt[n] - cnt[s];
      if (na < 12 || nb < 12) continue;
      const sa = sum[s], sb = sum[n] - sa, ma = sa / na, mb = sb / nb;
      const sse = sq[s] - sa * ma + (sq[n] - sq[s]) - sb * mb;
      if (!best || sse < best.sse) best = { s, sse, ma, mb, na, nb };
    }
    return best;
  };
  const first = split(() => true);
  if (!first) return null;
  const sd1 = Math.sqrt(Math.max(0, first.sse) / (n - 2));
  const outlier = (/** @type {number} */ i) => Math.min(Math.abs(values[i] - first.ma), Math.abs(values[i] - first.mb)) > 4 * sd1;
  const best = split((i) => !outlier(i)) ?? first;
  const sd = Math.sqrt(Math.max(0, best.sse) / (best.na + best.nb - 2));
  const t = Math.abs(best.mb - best.ma) / ((sd || 1e-9) * Math.sqrt(1 / best.na + 1 / best.nb));
  const se = (sd || 1e-9) * Math.sqrt(1 / best.na + 1 / best.nb);
  return { ...best, t, se, outliers: values.map((_, i) => i).filter(outlier) };
}
/**
 * How tightly hourly counts keep a timer's beat: the running sum of (calls - 3600/period), and the widest band it spans
 * in any one day (24 windows). One strict timer keeps it within about one call; each restart steps it.
 * @param {number[]} hourly @param {number} period seconds
 */
export function lattice(hourly, period) {
  const beat = 3600 / period;
  let run = 0;
  const drift = hourly.map((x) => (run += x - beat));
  /** @type {number[]} */
  const days = [];
  for (let d = 0; d + 24 <= drift.length; d += 24) { const day = drift.slice(d, d + 24); days.push(Math.max(...day) - Math.min(...day)); }
  return { beat, widest: Math.max(0, ...days), days, drift };
}

/**
 * The moment a series stopped or started: the split where the share of windows with a value moves most, when it moves by more than `least`.
 * @param {(number | null)[]} values @param {number} [least]
 */
export function presence(values, least = 0.8) {
  const n = values.length;
  const seen = [0];
  for (const x of values) seen.push(/** @type {number} */ (seen.at(-1)) + (x === null ? 0 : 1));
  /** @type {{ s: number, before: number, after: number } | null} */
  let best = null;
  for (let k = 24; k <= n - 24; k++) {
    const before = seen[k] / k, after = (seen[n] - seen[k]) / (n - k);
    if (!best || Math.abs(after - before) > Math.abs(best.after - best.before)) best = { s: k, before, after };
  }
  return best && Math.abs(best.after - best.before) > least ? best : null;
}

const zone = { timeZone: 'America/Chicago', hour12: false };
/** @param {Date} d */
export const when = (d) => d.toLocaleString('en-US', { ...zone, month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' CST';
/** @param {Date} d */
const clock = (d) => d.toLocaleTimeString('en-US', { ...zone, hour: '2-digit', minute: '2-digit' });
/** @param {{ step: number }} e @param {Date} t */
export const startOf = (e, t) => new Date(t.getTime() - e.step * 1000);
/** @param {{ step: number }} e @param {Date} t */
export const windowOf = (e, t) => `${when(startOf(e, t)).replace(' CST', '')}-${clock(t)} CST`;

/**
 * Every finding of the exports, as data: what the report prints, and what a page draws.
 * @param {{ exports: NonNullable<ReturnType<typeof parse>>[] }} read
 */
export function analyze({ exports }) {
  // Hourly totals from a count export, to test the recovery against.
  /** @type {Map<number, number>} */
  const totals = new Map();
  for (const e of exports.filter((x) => x.metric === 'request_count')) {
    for (const r of e.rows) {
      const calls = r.v.reduce((s, x) => (s ?? 0) + (x ?? 0), 0) * (e.aligner === 'ALIGN_RATE' ? e.step : 1);
      totals.set(r.t.getTime(), (totals.get(r.t.getTime()) ?? 0) + (calls ?? 0));
    }
  }
  return exports.map((e) => {
    const base = { name: e.name, metric: e.metric, percentile: e.percentile, keys: e.keys, step: e.step, windows: e.rows.length,
      from: startOf(e, e.rows[0].t).toISOString(), to: e.rows.at(-1)?.t.toISOString(), partial: e.partial ? windowOf(e, e.partial.t) : null,
      starts: e.rows.map((r) => startOf(e, r.t).toISOString()) };
    if (e.metric === 'request_count') {
      // A row with no value is a row with no calls.
      const perRow = (/** @type {number | null} */ x) => (x === null ? 0 : e.aligner === 'ALIGN_RATE' ? x * e.step : x);
      const series = e.series.map((s, j) => {
        const hourly = e.rows.map((r) => (perRow(r.v[j]) * 3600) / e.step);
        const m = median(hourly) ?? 0, seen = e.rows.filter((r) => r.v[j]).length;
        const sh = shift(hourly), mean = hourly.reduce((a, b) => a + b, 0) / hourly.length;
        const level = sh && sh.t > 10 && Math.abs(sh.mb - sh.ma) > 0.01 * Math.abs(mean)
          ? { before: sh.ma, after: sh.mb, change: sh.mb - sh.ma, se: sh.se, t: sh.t, at: startOf(e, e.rows[sh.s].t).toISOString(), index: sh.s,
            bursts: sh.outliers.map((i) => ({ window: windowOf(e, e.rows[i].t), at: startOf(e, e.rows[i].t).toISOString(), calls: hourly[i], index: i })) }
          : null;
        const period = m ? 3600 / m : null;
        return { series: s, seen, hourly, median: m, min: Math.min(...hourly), max: Math.max(...hourly), period,
          lattice: period ? (({ beat, widest, days }) => ({ beat, widest, days }))(lattice(hourly, period)) : null, shift: level };
      }).sort((a, b) => b.median - a.median);
      return { ...base, series };
    }
    const recover = e.percentile === 50;
    if (e.keys.length === 0) {
      const values = /** @type {number[]} */ (e.rows.map((r) => r.v[0]));
      const top = values.indexOf(Math.max(...values));
      let checked = 0, fits = 0;
      if (recover && totals.size) e.rows.forEach((r) => {
        const total = totals.get(r.t.getTime());
        if (total === undefined || r.v[0] === null) return;
        checked++;
        if ([-3, -2, -1, 0, 1, 2, 3].some((d) => allows(/** @type {number} */ (r.v[0]), Math.round(total) + d))) fits++;
      });
      return { ...base, overall: { values, median: median(values), highest: values[top], highestIn: windowOf(e, e.rows[top].t), recovery: recover && totals.size ? { fits, checked } : null } };
    }
    const rows = e.rows, n = rows.length;
    const methods = e.series.map((s, j) => {
      const values = rows.map((r) => r.v[j]), present = /** @type {number[]} */ (values.filter((x) => x !== null));
      const calls = recover ? values.map((x) => (x === null ? null : leastCalls(x))) : [];
      const top = values.indexOf(Math.max(...present));
      const most = recover ? quantile(calls, 1) : null;
      const name = s.replace(/^method=/, '');
      const item = { method: name, values, hours: present.length, p50: median(present), highest: values[top], highestIn: windowOf(e, rows[top].t), highestAt: startOf(e, rows[top].t).toISOString(),
        bucket: values[top] !== null ? bucketOf(/** @type {number} */ (values[top])) : null, highestCalls: values[top] !== null && recover ? leastCalls(/** @type {number} */ (values[top])) : null,
        calls: recover ? { median: median(calls), p90: quantile(calls, 0.9), max: most, every: most ? 3600 / most : null } : null,
        rare: present.length <= Math.max(3, n * 0.05) ? rows.filter((r) => r.v[j] !== null).map((r) => windowOf(e, r.t)) : null, change: /** @type {any} */ (null) };
      if (!item.rare) {
        const best = presence(values);
        if (best) {
          const last = [...rows].reverse().find((r) => r.v[j] !== null), first = rows.find((r) => r.v[j] !== null);
          const stopped = best.after < best.before;
          item.change = { kind: stopped ? 'stopped' : 'started', before: best.before, after: best.after, at: startOf(e, rows[best.s].t).toISOString(), index: best.s,
            edge: stopped && last ? windowOf(e, last.t) : first ? windowOf(e, first.t) : null };
        }
      }
      return item;
    });
    methods.sort((a, b) => (b.calls?.max ?? 0) - (a.calls?.max ?? 0) || b.hours - a.hours);
    return { ...base, methods };
  });
}

/** The report a person reads, from analyze(). @param {ReturnType<typeof analyze>} found @param {string[]} skipped */
function print(found, skipped) {
  const num = (/** @type {number | null | undefined} */ x, d = 1) => (x === null || x === undefined ? '-' : x.toFixed(d));
  const table = (/** @type {(string | number | null)[][]} */ rows) => {
    const width = rows[0].map((_, c) => Math.max(...rows.map((r) => String(r[c]).length)));
    for (const r of rows) console.log('  ' + r.map((x, c) => (c ? String(x).padStart(width[c]) : String(x).padEnd(width[c]))).join('  '));
  };
  const at = (/** @type {string} */ iso) => when(new Date(iso));
  for (const s of skipped) console.log(`${s}: not a Consumed API export, skipped`);
  for (const f of found) {
    const span = `${at(f.from)} to ${at(/** @type {string} */ (f.to))}, ${f.windows} windows of ${f.step} s (the final window, ${f.partial}, left out as possibly partial)`;
    console.log(`\n== ${f.name}: ${f.metric}${f.percentile ? ` p${f.percentile}` : ''} by ${f.keys.join(', ') || 'nothing'} · ${span}`);
    if ('series' in f && f.series) {
      table([['series', 'windows with calls', 'calls/hr median', 'min', 'max', 'one call every', 'widest daily drift'],
        ...f.series.map((s) => [s.series, s.seen, num(s.median), num(s.min), num(s.max), s.period ? `${num(s.period, 3)} s` : '-', s.lattice ? `${num(s.lattice.widest, 3)} calls` : '-'])]);
      for (const s of f.series.filter((x) => x.shift)) {
        const sh = /** @type {NonNullable<typeof s.shift>} */ (s.shift);
        console.log(`  shift: ${s.series} from ${num(sh.before)} to ${num(sh.after)} calls/hr (${sh.change > 0 ? '+' : ''}${num(sh.change)} ± ${num(sh.se, 2)}) from ${at(sh.at)}`);
        if (sh.bursts.length) console.log(`   left out as bursts: ${sh.bursts.slice(0, 6).map((b) => `${b.window} (${num(b.calls, 0)})`).join(', ')}${sh.bursts.length > 6 ? ` and ${sh.bursts.length - 6} more` : ''}`);
      }
      continue;
    }
    if ('overall' in f && f.overall) {
      const o = f.overall;
      console.log(`  p${f.percentile}: median ${num((o.median ?? 0) * 1000)} ms, highest ${num(o.highest * 1000)} ms in ${o.highestIn}`);
      if (o.recovery) console.log(`  recovery model: the median allows the count export's hourly total (within 3 calls) in ${o.recovery.fits} of ${o.recovery.checked} hours`);
      continue;
    }
    if ('methods' in f && f.methods) {
      const recover = f.percentile === 50;
      table([['method', 'hours', 'p50 ms', 'highest p50 ms', 'in', ...(recover ? ['calls/hr (least: median', 'p90', 'max)', '~ one call every'] : [])],
        ...f.methods.map((m) => [m.method, m.hours, num((m.p50 ?? 0) * 1000), num((m.highest ?? 0) * 1000), m.highestIn,
          ...(recover && m.calls ? [m.calls.median, m.calls.p90, m.calls.max, m.calls.every ? `${num(m.calls.every, 0)} s` : '-'] : [])])]);
      for (const m of f.methods.filter((x) => x.change)) console.log(`  ${m.change.kind}: ${m.method}: in ${num(m.change.before * 100, 0)}% of hours before ${at(m.change.at)}, ${num(m.change.after * 100, 0)}% after (${m.change.kind === 'stopped' ? 'last' : 'first'} seen in ${m.change.edge})`);
      for (const m of f.methods.filter((x) => x.rare)) console.log(`  rare: ${m.method}: ${/** @type {string[]} */ (m.rare).join(', ')}`);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), asJson = args.includes('--json'), files = args.filter((a) => a !== '--json');
  if (!files.length) {
    console.error('usage: node designs/gcp-latency/scripts/gcp-api-traffic.mjs [--json] <export.csv | export.zip> [...]');
    process.exit(1);
  }
  const read = readExports(files), found = analyze(read);
  if (asJson) console.log(JSON.stringify({ skipped: read.skipped, found }, (k, v) => (k === 'values' || k === 'hourly' || k === 'starts' ? undefined : v), 1));
  else print(found, read.skipped);
}
