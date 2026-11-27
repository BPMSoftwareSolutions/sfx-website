#!/usr/bin/env node
// Standalone, no network, no dependencies. Reads Cloud Monitoring CSV exports of the Consumed API metrics
// (serviceruntime.googleapis.com/api/request_count and api/request_latencies) and reports what is calling the API.
//
//   node designs/learning-studio/scripts/gcp-api-traffic.mjs <export.csv | export.zip> [...]
//
// Pass every export of one window together (for example Traffic_by_response_code.csv,
// "Latency_by_API_method_(median).csv" and Overall_latency.zip, which is read as downloaded). For each file it prints:
//   - request_count: each series' calls per hour and the timer period that implies, and when a series shifted level.
//     Exported by method and response_code (and credential_id), it says which method returns what, for whom;
//   - request_latencies by method (p50): each method's hours present, its p50, and its calls per hour recovered from the
//     percentile itself, plus the methods that stop or start and the ones that appear only in a few hours;
//   - request_latencies over all methods (p50): the same recovery, checked against the hourly total of the count export.
// Rows are stamped with the end of their window (an export taken mid-hour ends with a part-hour row), so a row stamped
// 17:00 covers 16:00 to 17:00. Every time printed here is a window, or the moment a window starts.
//
// How calls are recovered from a median. Cloud Monitoring computes a percentile of a distribution by linear interpolation
// inside the bucket that holds rank p*N; this metric's buckets are powers of two in microseconds. For the median,
// f = (value - lo)/(hi - lo) = (N/2 - below)/inBucket with whole numbers N, below and inBucket, so the smallest inBucket
// that makes 2*f*inBucket whole gives the least N the value allows: N >= 2*inBucket*max(f, 1 - f). That is a lower
// bound for each hour; for a method on a steady timer its maximum over many hours is the timer's rate. A value at a
// bucket's midpoint (f = 1/2) allows a single call, which is why one slow call can look like an "8x" hourly median.
// The check against the count export's hourly totals is printed so the model is tested on each run, not assumed.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const files = process.argv.slice(2);
if (!files.length) {
  console.error('usage: node designs/learning-studio/scripts/gcp-api-traffic.mjs <export.csv | export.zip> [...]');
  process.exit(1);
}

/** The CSV entries of a zip archive, read with zlib alone (stored or deflated entries). */
function unzip(buf) {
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

/** One export: its metric, aligner, reducer, series labels and rows (the final row is kept apart as possibly partial). */
function parse(name, text) {
  const lines = text.split(/\r?\n/).filter((l) => l.length);
  const ids = lines[0].split(',').slice(1);
  const head = /api\/(request_count|request_latencies)\.[^.]+\.(ALIGN_[A-Z_]+)\.(REDUCE_[A-Z_]+?)(?:_(\d+))?\./.exec(ids[0] ?? '');
  if (!head) return null;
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
  const step = median(rows.slice(1).map((r, k) => (r.t - rows[k].t) / 1000)) ?? 3600;
  return { name, metric: head[1], aligner: head[2], reducer: head[3], percentile: head[4] ? Number(head[4]) : null, keys, series, rows: rows.slice(0, -1), partial: rows.at(-1), step };
}

function median(a) { const s = a.filter((x) => x !== null).sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; }
function quantile(a, q) { const s = a.filter((x) => x !== null).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : null; }
const zone = { timeZone: 'America/Chicago', hour12: false };
const when = (d) => d.toLocaleString('en-US', { ...zone, month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' CST';
const clock = (d) => d.toLocaleTimeString('en-US', { ...zone, hour: '2-digit', minute: '2-digit' });
const startOf = (e, t) => new Date(t.getTime() - e.step * 1000);
const windowOf = (e, t) => `${when(startOf(e, t)).replace(' CST', '')}-${clock(t)} CST`;
const num = (x, d = 1) => (x === null || x === undefined ? '-' : x.toFixed(d));
const table = (rows) => {
  const width = rows[0].map((_, c) => Math.max(...rows.map((r) => String(r[c]).length)));
  for (const r of rows) console.log('  ' + r.map((x, c) => (c ? String(x).padStart(width[c]) : String(x).padEnd(width[c]))).join('  '));
};

/** The least calls an interpolated median allows: N >= 2*k*max(f, 1 - f) for the smallest k making 2*f*k whole. */
function leastCalls(seconds) {
  const us = seconds * 1e6, lo = 2 ** Math.floor(Math.log2(us)), f = (us - lo) / lo;
  for (let k = 1; k <= 5000; k++) {
    const m = 2 * f * k;
    if (Math.abs(m - Math.round(m)) < 1e-6) return Math.max(1, Math.round(m), 2 * k - Math.round(m));
  }
  return null;
}
/** Whether a median allows exactly n calls (some whole inBucket k and below b with n/2 - b = f*k, 0 <= b <= n - k). */
function allows(seconds, n) {
  const us = seconds * 1e6, lo = 2 ** Math.floor(Math.log2(us)), f = (us - lo) / lo;
  for (let k = 1; k <= n; k++) { const b = n / 2 - f * k; if (Math.abs(b - Math.round(b)) < 1e-6 && Math.round(b) >= 0 && Math.round(b) + k <= n) return true; }
  return false;
}
/**
 * The single split that best divides a series into two levels, with its size relative to the noise. A row far from
 * both levels (a one-hour burst at a restart) is left out of the second pass, so it cannot move the split.
 */
function shift(values) {
  const n = values.length;
  if (n < 48) return null;
  const split = (keep) => {
    const sum = [0], sq = [0], cnt = [0];
    values.forEach((x, i) => { const k = keep(i) ? 1 : 0; sum.push(sum[i] + k * x); sq.push(sq[i] + k * x * x); cnt.push(cnt[i] + k); });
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
  const outlier = (i) => Math.min(Math.abs(values[i] - first.ma), Math.abs(values[i] - first.mb)) > 4 * sd1;
  const best = split((i) => !outlier(i)) ?? first;
  const sd = Math.sqrt(Math.max(0, best.sse) / (best.na + best.nb - 2));
  const t = Math.abs(best.mb - best.ma) / ((sd || 1e-9) * Math.sqrt(1 / best.na + 1 / best.nb));
  return { ...best, t, outliers: values.map((_, i) => i).filter(outlier) };
}

const exports = files.flatMap((file) => {
  const buf = fs.readFileSync(file);
  const entries = buf.readUInt32LE(0) === 0x04034b50 ? unzip(buf).map((e) => ({ name: `${path.basename(file)}/${e.name}`, text: e.text })) : [{ name: path.basename(file), text: buf.toString('utf8') }];
  return entries.map((e) => parse(e.name, e.text) ?? (console.log(`${e.name}: not a Consumed API export, skipped`), null)).filter(Boolean);
});

// Hourly totals from a count export, to test the recovery against.
const totals = new Map();
for (const e of exports.filter((x) => x.metric === 'request_count')) {
  for (const r of e.rows) {
    const calls = r.v.reduce((s, x) => s + (x ?? 0), 0) * (e.aligner === 'ALIGN_RATE' ? e.step : 1);
    totals.set(r.t.getTime(), (totals.get(r.t.getTime()) ?? 0) + calls);
  }
}

for (const e of exports) {
  const span = `${when(startOf(e, e.rows[0].t))} to ${when(e.rows.at(-1).t)}, ${e.rows.length} windows of ${e.step} s (the final window, ${windowOf(e, e.partial.t)}, left out as possibly partial)`;
  console.log(`\n== ${e.name}: ${e.metric}${e.percentile ? ` p${e.percentile}` : ''} by ${e.keys.join(', ') || 'nothing'} · ${span}`);

  if (e.metric === 'request_count') {
    // A row with no value is a row with no calls.
    const perRow = (x) => (x === null ? 0 : e.aligner === 'ALIGN_RATE' ? x * e.step : x);
    const out = [];
    const shifts = [];
    e.series.forEach((s, j) => {
      const hourly = e.rows.map((r) => (perRow(r.v[j]) * 3600) / e.step);
      const m = median(hourly), seen = e.rows.filter((r) => r.v[j]).length;
      out.push([s, seen, num(m), num(Math.min(...hourly)), num(Math.max(...hourly)), m ? `${num(3600 / m, 3)} s` : '-']);
      const sh = shift(hourly), mean = hourly.reduce((a, b) => a + b, 0) / hourly.length;
      if (sh && sh.t > 10 && Math.abs(sh.mb - sh.ma) > 0.01 * Math.abs(mean)) shifts.push({ s, sh, hourly });
    });
    out.sort((a, b) => Number(b[2]) - Number(a[2]));
    table([['series', 'windows with calls', 'calls/hr median', 'min', 'max', 'one call every'], ...out]);
    for (const { s, sh, hourly } of shifts) {
      console.log(`  shift: ${s} from ${num(sh.ma)} to ${num(sh.mb)} calls/hr (${sh.mb > sh.ma ? '+' : ''}${num(sh.mb - sh.ma)}) from ${when(startOf(e, e.rows[sh.s].t))}; calls/hr by window start:`);
      console.log('   ' + e.rows.slice(Math.max(0, sh.s - 4), sh.s + 3).map((r, k) => `${when(startOf(e, r.t)).replace(' CST', '')} ${num(hourly[Math.max(0, sh.s - 4) + k], 0)}`).join(' · '));
      if (sh.outliers.length) console.log(`   left out as bursts: ${sh.outliers.slice(0, 6).map((i) => `${windowOf(e, e.rows[i].t)} (${num(hourly[i], 0)})`).join(', ')}${sh.outliers.length > 6 ? ` and ${sh.outliers.length - 6} more` : ''}`);
    }
    continue;
  }

  // request_latencies
  const recover = e.percentile === 50;
  if (e.keys.length === 0) {
    const values = e.rows.map((r) => r.v[0]);
    const top = values.indexOf(Math.max(...values));
    console.log(`  p${e.percentile}: median ${num(median(values) * 1000)} ms, highest ${num(values[top] * 1000)} ms in ${windowOf(e, e.rows[top].t)}`);
    if (recover && totals.size) {
      let checked = 0, fits = 0;
      e.rows.forEach((r) => {
        const total = totals.get(r.t.getTime());
        if (total === undefined || r.v[0] === null) return;
        checked++;
        if ([-3, -2, -1, 0, 1, 2, 3].some((d) => allows(r.v[0], Math.round(total) + d))) fits++;
      });
      console.log(`  recovery model: the median allows the count export's hourly total (within 3 calls) in ${fits} of ${checked} hours`);
    }
    continue;
  }

  const rows = e.rows, n = rows.length;
  const out = [['method', 'hours', 'p50 ms', 'highest p50 ms', 'in', ...(recover ? ['calls/hr (least: median', 'p90', 'max)', '~ one call every'] : [])]];
  const changes = [], rare = [];
  const methods = e.series.map((s, j) => {
    const values = rows.map((r) => r.v[j]), present = values.filter((x) => x !== null);
    const calls = recover ? values.map((x) => (x === null ? null : leastCalls(x))) : [];
    return { s, j, values, present, calls };
  });
  methods.sort((a, b) => (quantile(b.calls, 1) ?? 0) - (quantile(a.calls, 1) ?? 0) || b.present.length - a.present.length);
  for (const m of methods) {
    const name = m.s.replace(/^method=/, '');
    const top = m.values.indexOf(Math.max(...m.present));
    const most = recover ? quantile(m.calls, 1) : null;
    out.push([name, m.present.length, num(median(m.present) * 1000), num(m.values[top] * 1000), windowOf(e, rows[top].t),
      ...(recover ? [median(m.calls), quantile(m.calls, 0.9), most, most ? `${num(3600 / most, 0)} s` : '-'] : [])]);
    if (m.present.length <= Math.max(3, n * 0.05)) { rare.push(`${name}: ${rows.filter((r) => r.v[m.j] !== null).map((r) => windowOf(e, r.t)).join(', ')}`); continue; }
    const seen = [0];
    for (const x of m.values) seen.push(seen.at(-1) + (x === null ? 0 : 1));
    let best = null;
    for (let s = 24; s <= n - 24; s++) {
      const before = seen[s] / s, after = (seen[n] - seen[s]) / (n - s);
      if (!best || Math.abs(after - before) > Math.abs(best.after - best.before)) best = { s, before, after };
    }
    if (best && Math.abs(best.after - best.before) > 0.8) {
      const last = [...rows].reverse().find((r) => r.v[m.j] !== null), first = rows.find((r) => r.v[m.j] !== null);
      const stopped = best.after < best.before;
      changes.push(`${stopped ? 'stopped' : 'started'}: ${name}: in ${num(best.before * 100, 0)}% of hours before ${when(startOf(e, rows[best.s].t))}, ${num(best.after * 100, 0)}% after (${stopped ? `last seen in ${windowOf(e, last.t)}` : `first seen in ${windowOf(e, first.t)}`})`);
    }
  }
  table(out);
  for (const c of changes) console.log(`  ${c}`);
  for (const r of rare) console.log(`  rare: ${r}`);
}
