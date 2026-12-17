// @ts-check
/**
 * Analyze: the whole selected population (an explorer query, never a sample) measured by time bucket and a dimension: throughput,
 * concurrency, p50, p95 and p99 elapsed, queue share, retries, refusal rate, tokens, evidence coverage and outcomes. Every figure says its
 * unit, formula, grain, sample count, missing count and the query that computes it. A bucket brushed opens its contributors by the
 * dimension and by operation against the window before it, every contributing row one click away, and a controlled comparison from there.
 */
import { esc, icon, btn, word, dur, pill, toneOf, when } from '../ui.js';
import { worldOf } from '../app.js';
import { answer } from '../runs.js';
import { wall, PER_DAY, PER_H, PER_MS, iso7 } from '../time.js';
import { predicateWords } from './explorer.js';
import GL from '../../data/glyphs.json' with { type: 'json' };

/** A quantile of numbers. @param {number[]} xs @param {number} q */
const qOf = (xs, q) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const i = (s.length - 1) * q; const lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };

/** Each metric: how it's computed over a bucket's runs, its unit, and the words that define it. @type {Record<string, (rs: any[], W: any) => { v: number | null, n: number, missing: number }>} */
const METRICS = {
  throughput: (rs) => ({ v: rs.length, n: rs.length, missing: 0 }),
  p50: (rs) => el(rs, 0.5), p95: (rs) => el(rs, 0.95), p99: (rs) => el(rs, 0.99),
  queue: (rs, W) => { const xs = rs.map((r) => W.byId.get(r.run)).filter((r) => r && r.ended != null).map((r) => (r.started - r.admitted) / Math.max(1, r.ended - r.admitted)); return { v: xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null, n: xs.length, missing: rs.length - xs.length }; },
  retries: (rs, W) => ({ v: rs.filter((r) => (W.byId.get(r.run)?.attempts.length ?? 1) > 1).length, n: rs.length, missing: 0 }),
  failed: (rs) => { const done = rs.filter((r) => r.state === 'completed' || r.state === 'failed'); return { v: done.length ? done.filter((r) => r.state === 'failed').length / done.length : null, n: done.length, missing: rs.length - done.length }; },
  tokens: (rs) => { const xs = rs.filter((r) => r.tokens != null).map((r) => r.tokens); return { v: xs.length ? xs.reduce((a, b) => a + b, 0) : null, n: xs.length, missing: rs.length - xs.length }; },
  coverage: (rs) => ({ v: rs.length ? rs.filter((r) => r.evidence === 'whole').length / rs.length : null, n: rs.length, missing: 0 }),
  concurrency: (rs, W) => { const iv = rs.map((r) => W.byId.get(r.run)).filter(Boolean).flatMap((r) => [[r.admitted, 1], [r.ended ?? r.admitted, -1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); let c = 0, m = 0; for (const [, d] of iv) { c += d; m = Math.max(m, c); } return { v: rs.length ? m : null, n: rs.length, missing: 0 }; },
};
/** @param {any[]} rs @param {number} q */
function el(rs, q) { const xs = rs.filter((r) => r.elapsed != null).map((r) => r.elapsed); return { v: qOf(xs, q), n: xs.length, missing: rs.length - xs.length }; }

/** @param {any} S @param {any} D @param {any} t */
export function analyzeView(S, D, t) {
  const A = D.surface.analyze;
  const W = worldOf(S, D);
  const ans = answer(W, D, { ...t.q, grain: 'runs', page: { size: 1, pages: 1 } }, S.now);
  const rs = ans.all;
  const z = D.look.zones[S.zone];
  const bucket = t.bucket === 'hour' ? PER_H : PER_DAY;
  const fmt = (/** @type {number} */ x) => (t.bucket === 'hour' ? `${wall(x, z).date} ${String(wall(x, z).hour).padStart(2, '0')}h` : wall(x, z).date);
  // Buckets over the population's span, the last ones shown.
  const by = new Map();
  for (const r of rs) { const k = Math.floor(r.at / bucket) * bucket; if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  const L = D.look.analyze;
  const ks = [...by.keys()].sort((a, b) => a - b).slice(-L.buckets);
  const metric = t.metric;
  const M = METRICS[metric];
  const series = ks.map((k) => ({ k, rs: by.get(k), ...M(by.get(k), W) }));
  const max = Math.max(1e-9, ...series.map((s) => s.v ?? 0));
  const unit = A.units[metric];
  const show = (/** @type {number | null} */ v) => (v == null ? '—' : unit === 'span' ? dur(v) : unit === 'share' ? `${(v * 100).toFixed(1)}%` : Math.round(v).toLocaleString('en-US'));
  const brush = t.brush;
  const inBrush = (/** @type {number} */ i) => brush && i >= brush[0] && i <= brush[1];
  const out = [`<section class="an">`];
  out.push(`<div class="an-head"><div class="an-pop">${icon(GL.funnel)}<b>${esc(word(D, 'analyze.population', { n: rs.length.toLocaleString('en-US') }))}</b>${t.q.where.map((/** @type {any} */ f, /** @type {number} */ i) => `<span class="fchip">${icon(GL.funnel)}<span>${esc(predicateWords(D, f))}</span>${btn(`an:rm:${i}`, { set: { q: { ...t.q, where: t.q.where.filter((/** @type {any} */ _, /** @type {number} */ j) => j !== i) }, brush: null } }, icon(GL.close), 'fchip-x', { title: A.remove })}</span>`).join('')}${t.q.where.length ? '' : `<span class="muted">${esc(A.all)}</span>`}</div>
    <div class="an-ctl"><label class="sel-l">${esc(A.metric)} <select data-t="metric" data-cmd-select="metric">${Object.keys(METRICS).map((m) => `<option value="${m}"${m === metric ? ' selected' : ''}>${esc(A.metrics[m])}</option>`).join('')}</select></label>
    <label class="sel-l">${esc(A.by)} <select data-t="dim" data-cmd-select="dim">${A.dims.map((/** @type {string} */ d) => `<option value="${d}"${d === t.dim ? ' selected' : ''}>${esc(A.dimWords[d])}</option>`).join('')}</select></label>
    <div class="seg sm">${['day', 'hour'].map((b) => btn(`bucket:${b}`, { set: { bucket: b, brush: null } }, esc(A.buckets[b]), `seg-b${t.bucket === b ? ' on' : ''}`, { pressed: t.bucket === b })).join('')}</div>
    ${btn('an:table', { set: { table: !t.table } }, `${icon(GL.table)}<span>${esc(A.table)}</span>`, `tb sm${t.table ? ' on' : ''}`, { pressed: !!t.table })}</div></div>`);
  // The chart: one bar per bucket, a brush over it.
  const W0 = L.bar, gap = L.gap, H = L.height;
  // Where a revision's first run lands inside the chart: a marker, and a brush from it to now against the window before.
  /** @type {Map<string, any>} */
  const firsts = new Map();
  for (const r of rs) { const k = `${r.capability} v${r.version}`; if (!firsts.has(k) || r.at < firsts.get(k).at) firsts.set(k, { k, at: r.at, cap: r.capability, version: r.version }); }
  const revs = [...firsts.values()].map((f) => ({ ...f, i: ks.findIndex((k) => k === Math.floor(f.at / bucket) * bucket) })).filter((f) => f.i > 0).sort((a, b) => a.i - b.i);
  const marks = revs.map((f) => `<g class="an-rev"><line x1="${f.i * (W0 + gap) - gap / 2}" x2="${f.i * (W0 + gap) - gap / 2}" y1="0" y2="${H}"/></g>`).join('');
  const bars = series.map((s, i) => { const h = s.v == null ? 0 : Math.max(2, (s.v / max) * (H - 20)); return `<g class="ab${inBrush(i) ? ' in' : ''}" data-t="bar:${i}" data-cmd="${esc(JSON.stringify({ set: { brush: brush && !inBrush(i) && i === brush[1] + 1 ? [brush[0], i] : brush && i === brush[0] - 1 ? [i, brush[1]] : [i, i] } }))}" tabindex="0"><title>${esc(`${fmt(s.k)}: ${show(s.v)} (n ${s.n}, missing ${s.missing})`)}</title><rect class="hit" x="${i * (W0 + gap)}" y="0" width="${W0}" height="${H}"/><rect class="bar" x="${i * (W0 + gap)}" y="${H - h}" width="${W0}" height="${h}" rx="3"/>${i % Math.ceil(series.length / 10) === 0 ? `<text x="${i * (W0 + gap) + W0 / 2}" y="${H + 12}" text-anchor="middle">${esc(fmt(s.k).slice(5))}</text>` : ''}</g>`; }).join('');
  const peak = series.reduce((/** @type {any} */ b, s, i) => (s.v != null && (b == null || s.v > series[b].v) ? i : b), null);
  out.push(`<div class="an-chart"><svg viewBox="-4 -4 ${series.length * (W0 + gap) + 8} ${H + 20}" width="${series.length * (W0 + gap) + 8}" height="${H + 20}" role="img" aria-label="${esc(word(D, 'analyze.chartAria', { metric: A.metrics[metric] }))}">${bars}${marks}</svg>
    ${revs.length ? `<div class="an-revs">${revs.map((f) => btn(`change:${f.k}`, { set: { brush: [f.i, series.length - 1] } }, `${icon(GL.derive)}<span>${esc(word(D, 'analyze.changeMark', { rev: f.k, at: fmt(f.at) }))}</span>`, `tb sm${brush && brush[0] === f.i && brush[1] === series.length - 1 ? ' on' : ''}`, { title: A.changeTitle })).join('')}</div>` : ''}
    ${peak != null ? `<span class="an-peak">${esc(word(D, 'analyze.peak', { at: fmt(series[peak].k), v: show(series[peak].v) }))}</span>` : ''}
    <dl class="an-def"><dt>${esc(A.unit)}</dt><dd>${esc(A.unitWords[unit])}</dd><dt>${esc(A.formula)}</dt><dd>${esc(A.formulas[metric])}</dd><dt>${esc(A.grain)}</dt><dd>${esc(word(D, 'analyze.grainIs', { bucket: A.buckets[t.bucket] }))}</dd><dt>${esc(A.samples)}</dt><dd>${series.reduce((s, x) => s + x.n, 0).toLocaleString('en-US')}</dd><dt>${esc(A.missing)}</dt><dd>${series.reduce((s, x) => s + x.missing, 0).toLocaleString('en-US')}</dd></dl>
    <details class="pred"><summary>${icon(GL.sourceQuery)}${esc(A.sourceQuery)}</summary><pre class="mono">${esc(A.sql[metric] ?? A.sql.p95)}</pre>${btn('an:sql', { open: { kind: 'sql', text: A.sql[metric] ?? A.sql.p95 } }, `${icon(GL.runIt)}<span>${esc(A.runIt)}</span>`, 'tb sm')}</details></div>`);
  if (t.table) out.push(`<div class="grid-wrap"><table class="grid mini"><thead><tr><th>${esc(A.buckets[t.bucket])}</th><th class="c-number">${esc(A.metrics[metric])}</th><th class="c-number">${esc(A.samples)}</th><th class="c-number">${esc(A.missing)}</th></tr></thead><tbody>${series.map((s) => `<tr><td>${esc(fmt(s.k))}</td><td class="c-number"><span class="num">${esc(show(s.v))}</span></td><td class="c-number">${s.n}</td><td class="c-number">${s.missing}</td></tr>`).join('')}</tbody></table></div>`);
  // The brush: contributors.
  if (brush) {
    const inside = series.slice(brush[0], brush[1] + 1).flatMap((s) => s.rs);
    const len = brush[1] - brush[0] + 1;
    const before = series.slice(Math.max(0, brush[0] - len), brush[0]).flatMap((s) => s.rs);
    const from = series[brush[0]].k, to = series[brush[1]].k + bucket;
    out.push(`<div class="an-brush"><h4>${icon(GL.funnel)}${esc(word(D, 'analyze.brushed', { from: fmt(from), to: fmt(series[brush[1]].k), n: inside.length, before: before.length }))}</h4>`);
    // By the dimension.
    const dimKey = (/** @type {any} */ r) => (t.dim === 'version' ? `${r.capability} v${r.version}` : String(r[t.dim] ?? '∅'));
    const groups = new Map();
    for (const [side, xs] of [['in', inside], ['before', before]]) for (const r of /** @type {any[]} */ (xs)) { const k = dimKey(r); if (!groups.has(k)) groups.set(k, { k, in: [], before: [] }); groups.get(k)[side].push(r); }
    const gs = [...groups.values()].map((g) => ({ ...g, a: M(g.in, W), b: M(g.before, W) })).sort((x, y) => (y.a.v ?? 0) - (y.b.v ?? 0) - ((x.a.v ?? 0) - (x.b.v ?? 0)));
    out.push(`<table class="grid mini"><thead><tr><th>${esc(A.dimWords[t.dim])}</th><th class="c-number">${esc(A.before)}</th><th class="c-number">${esc(A.inBrush)}</th><th class="c-number">${esc(A.delta)}</th><th class="c-number">${esc(A.samples)}</th><th></th></tr></thead><tbody>${gs.slice(0, 12).map((g) => `<tr><td>${esc(g.k)}</td><td class="c-number"><span class="num">${esc(show(g.b.v))}</span></td><td class="c-number"><span class="num">${esc(show(g.a.v))}</span></td><td class="c-number">${g.a.v != null && g.b.v != null ? `<span class="num ${g.a.v > g.b.v ? 'up' : 'down'}">${esc(unit === 'span' ? `${g.a.v > g.b.v ? '+' : '−'}${dur(Math.abs(g.a.v - g.b.v))}` : show(g.a.v - g.b.v))}</span>` : '<span class="muted">—</span>'}</td><td class="c-number">${g.a.n}/${g.b.n}</td><td>${btn(`an:rows:${g.k}`, { open: { kind: 'explorer', scope: 'all', q: { ...t.q, where: [...t.q.where, ...(t.dim === 'version' ? [{ field: 'capability', op: 'is', value: g.in[0]?.capability ?? g.before[0]?.capability }, { field: 'version', op: 'is', value: (g.in[0] ?? g.before[0])?.version }] : [{ field: t.dim, op: 'is', value: g.k === '∅' ? null : g.k }])], time: { field: 'admitted', from, to } } } }, `${icon(GL.openRows)}<span>${esc(A.openRows)}</span>`, 'link')}</td></tr>`).join('')}</tbody></table>`);
    // By operation: the root's operations, brush against before.
    const opsOf = (/** @type {any[]} */ xs) => { const m = new Map(); for (const r of xs) { const x = W.byId.get(r.run); for (const o of x?.execs?.[0]?.ops ?? []) if (o.end != null && o.start != null) { if (!m.has(o.name)) m.set(o.name, []); m.get(o.name).push(o.end - o.start); } } return m; };
    const oa = opsOf(inside), ob = opsOf(before);
    const ops = [...new Set([...oa.keys(), ...ob.keys()])].map((k) => ({ k, a: qOf(oa.get(k) ?? [], 0.95), b: qOf(ob.get(k) ?? [], 0.95), na: (oa.get(k) ?? []).length, nb: (ob.get(k) ?? []).length })).sort((x, y) => ((y.a ?? 0) - (y.b ?? 0)) - ((x.a ?? 0) - (x.b ?? 0)));
    // What adds up: means. The mean elapsed's change is the root operations' mean changes plus what lies outside them (queue, gaps).
    const meanOf = (/** @type {number[]} */ xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
    const ended = (/** @type {any[]} */ xs) => xs.filter((r) => r.elapsed != null);
    const total = meanOf(ended(inside).map((r) => r.elapsed)) - meanOf(ended(before).map((r) => r.elapsed));
    const opsOfEnded = (/** @type {any[]} */ xs) => opsOf(ended(xs));
    const ma = opsOfEnded(inside), mb = opsOfEnded(before);
    const per = [...new Set([...ma.keys(), ...mb.keys()])].map((k) => ({ k, d: meanOf(ma.get(k) ?? []) * ((ma.get(k) ?? []).length / Math.max(1, ended(inside).length)) - meanOf(mb.get(k) ?? []) * ((mb.get(k) ?? []).length / Math.max(1, ended(before).length)) })).sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
    const top = per[0] ?? null;
    const others = per.slice(1).reduce((s, o) => s + o.d, 0);
    const outside = total - (top?.d ?? 0) - others;
    const signed = (/** @type {number} */ x) => `${x >= 0 ? '+' : '−'}${dur(Math.abs(x))}`;
    out.push(`<h5>${icon(GL.byOperation)}${esc(A.byOperation)}</h5><table class="grid mini"><thead><tr><th>${esc(A.operation)}</th><th class="c-number">${esc(A.p95before)}</th><th class="c-number">${esc(A.p95in)}</th><th class="c-number">${esc(A.delta)}</th><th class="c-number">${esc(A.samples)}</th></tr></thead><tbody>${ops.slice(0, 10).map((o) => `<tr><td><code>${esc(o.k)}</code></td><td class="c-number"><span class="num">${esc(dur(o.b))}</span></td><td class="c-number"><span class="num">${esc(dur(o.a))}</span></td><td class="c-number">${o.a != null && o.b != null ? `<span class="num ${o.a > o.b ? 'up' : 'down'}">${o.a > o.b ? '+' : '−'}${esc(dur(Math.abs(o.a - o.b)))}</span>` : '—'}</td><td class="c-number">${o.na}/${o.nb}</td></tr>`).join('')}</tbody></table>
      ${top ? `<p class="note tone-${Math.abs(outside) + Math.abs(others) > Math.abs(total) * 0.25 ? 'amber' : 'cyan'}" data-t="an:account">${icon(GL.measure)}${esc(word(D, 'analyze.account', { total: signed(total), op: top.k, top: signed(top.d), others: signed(others), outside: signed(outside) }))}</p>` : ''}`);
    const slow = [...inside].filter((r) => r.elapsed != null).sort((a, b) => b.elapsed - a.elapsed)[0];
    const typical = [...before].filter((r) => r.elapsed != null).sort((a, b) => a.elapsed - b.elapsed)[Math.floor(before.length / 2)];
    out.push(`<div class="an-acts">${slow && typical ? btn('an:compare', { open: { kind: 'compare', runs: [typical.run, slow.run], baseline: typical.run } }, `${icon(GL.comparison)}<span>${esc(word(D, 'analyze.compareSlow', { slow: slow.run.slice(0, 8), typical: typical.run.slice(0, 8) }))}</span>`, 'tb primary') : ''}${btn('an:open', { open: { kind: 'explorer', scope: 'all', q: { ...t.q, time: { field: 'admitted', from, to } } } }, `${icon(GL.rows)}<span>${esc(word(D, 'analyze.openAll', { n: inside.length }))}</span>`, 'tb')}${btn('an:clear', { set: { brush: null } }, `${icon(GL.close)}<span>${esc(A.clearBrush)}</span>`, 'tb')}</div></div>`);
  } else out.push(`<p class="muted pad">${icon(GL.brushHint)}${esc(A.brushHint)}</p>`);
  out.push('</section>');
  return { html: out.join(''), rows: word(D, 'analyze.statusRows', { n: rs.length.toLocaleString('en-US') }), complete: true, at: ans.at };
}
export { iso7, PER_MS, pill, toneOf, when };
