// @ts-check
/**
 * The workspace layer's charts (designs/workspace-layer): the chart part of the block grammar, drawn from data and nothing else. Five kinds: a gauge
 * (an arc with its bands and its value, as SVG), a stat (a value with its change in words, large, over a sparkline), a series (lines over a span of
 * hours with a soft area under the first, a y axis, a reference line and a legend), bars (one per hour or category) and a heatmap (rows of cells, each
 * in one of six levels, each level holding a sixth of the cells from the least to the most). A plotted kind takes a width (its viewBox's, so a chart in
 * a narrow tile keeps its ticks legible) and lays out as many time ticks as fit. Every color is a class the design's stylesheet sets (a tone, a level),
 * never a literal here; every word a chart says (its value, its change, its unit, its ticks, its legend, its label for a reader who cannot see it)
 * comes back to the renderer, which records it for the check. The drawing is spare: thin lines, one accent per series, a dotted reference, small
 * muted ticks, as a clean finance chart is.
 *
 *   import { chart } from './charts.mjs';
 *   chart(spec)   -> { html, words } | null
 */
const esc = (/** @type {unknown} */ s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
/** @param {number} n @param {number} digits */
const fmt = (n, digits) => n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
/** A round number at or above n: 1, 1.5, 2, 3 or 5 times a power of ten. @param {number} n */
const nice = (n) => { if (!(n > 0)) return 1; const p = 10 ** Math.floor(Math.log10(n)); for (const m of [1, 1.5, 2, 3, 5, 10]) if (m * p >= n) return m * p; return 10 * p; };
/** How many steps a round top divides into so each tick reads (5 into 1s, 2 into halves, 3 into 1s). @param {number} max */
const stepsOf = (max) => { const m = max / 10 ** Math.floor(Math.log10(max)); return m >= 5 ? 5 : m >= 3 ? 3 : m >= 2 ? 4 : m >= 1.5 ? 3 : 5; };
/** The tone of the band a value falls in: the first band whose `to` the value is under, else the last. @param {any[]} bands @param {number} v @param {string} fallback */
const toneOf = (bands, v, fallback = 'accent') => { if (!Array.isArray(bands) || !bands.length) return fallback; for (const b of bands) if (b.to === undefined || v < b.to) return b.tone; return bands[bands.length - 1].tone; };
/** Hour labels across a span ending at an hour of the day; over several days, day labels. @param {number} span @param {number} end @param {number} ticks */
const timeLabels = (span, end, ticks) => Array.from({ length: ticks + 1 }, (_, i) => {
  const h = end - span + (i * span) / ticks;
  if (span > 48) return `${Math.round((h - end) / 24)}d`;
  const hh = ((Math.round(h) % 24) + 24) % 24;
  return `${String(hh).padStart(2, '0')}:00`;
});
/** @param {number[]} xs */
const maxOf = (xs) => xs.reduce((a, b) => Math.max(a, b), 0);
/** How many time ticks fit a plot's width, one per 60 units, between 2 and 6. @param {number} pw */
const ticksFor = (pw) => Math.max(2, Math.min(6, Math.floor(pw / 60)));
let gradients = 0;

/** @param {any} s */
function gauge(s) {
  const min = s.min ?? 0, max = s.max ?? 100, digits = s.digits ?? 0, v = Math.max(min, Math.min(max, Number(s.value) || 0));
  const cx = 100, cy = 100, r = 78, W = 12;
  const point = (/** @type {number} */ share) => { const a = Math.PI * (1 - share); return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; };
  const arc = (/** @type {number} */ from, /** @type {number} */ to) => { const [x1, y1] = point(from), [x2, y2] = point(to); return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${to - from > 0.5 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`; };
  const share = (/** @type {number} */ x) => (x - min) / (max - min);
  let at = 0;
  const bands = (Array.isArray(s.bands) ? s.bands : []).map((/** @type {any} */ b) => { const to = b.to === undefined ? 1 : Math.max(at, Math.min(1, share(b.to))); const d = at < to ? `<path class="ch-gauge-band ch-t-${esc(b.tone)}" d="${arc(at, to)}" stroke-width="${W}"/>` : ''; at = to; return d; }).join('');
  const tone = toneOf(s.bands, v), value = fmt(v, digits), unit = s.unit ?? '', lo = fmt(min, 0), hi = fmt(max, 0);
  const svg = `<svg class="ch ch-gauge ch-t-${esc(tone)}" viewBox="0 0 200 118" role="img" aria-label="${esc(`${value}${unit ? ` ${unit}` : ''}`)}"><path class="ch-gauge-track" d="${arc(0, 1)}" stroke-width="${W}"/>${bands}<path class="ch-gauge-value" d="${arc(0, Math.max(0.004, share(v)))}" stroke-width="${W}"/><text class="ch-value" x="100" y="90" text-anchor="middle" font-size="30">${esc(value)}</text>${unit ? `<text class="ch-unit" x="100" y="108" text-anchor="middle" font-size="11">${esc(unit)}</text>` : ''}<text class="ch-tick" x="22" y="116" text-anchor="middle">${esc(lo)}</text><text class="ch-tick" x="178" y="116" text-anchor="middle">${esc(hi)}</text></svg>`;
  return { html: svg, words: [value, unit, lo, hi, `${value}${unit ? ` ${unit}` : ''}`].filter(Boolean) };
}

/** @param {any} s */
function stat(s) {
  const digits = s.digits ?? 0, v = Number(s.value) || 0, series = /** @type {number[]} */ (Array.isArray(s.series) ? s.series : []), tone = toneOf(s.bands, v);
  const value = fmt(v, digits), unit = s.unit ?? '';
  // The change since the start of the span, as a finance tile says it: up or down, with its sign, in the tone of whether that is good (better: up or down).
  const delta = s.delta === undefined ? null : Number(s.delta), deltaUnit = s['delta-unit'] ?? '';
  const up = delta !== null && delta > 0, flat = delta === null || delta === 0, good = s.better === 'down' ? !up : up;
  const change = delta === null ? '' : `${delta > 0 ? '+' : ''}${fmt(delta, s['delta-digits'] ?? 1)}${deltaUnit}`;
  // The number and its change are words (so they are large and crisp at any width); the sparkline is an SVG under them, stretched to the tile's
  // width at a fixed height, its line unscaled.
  const W = 240, H = 48, max = nice(maxOf(series)) || 1, id = `ch-g${(gradients += 1)}`;
  const pts = series.map((y, i) => `${((i / Math.max(1, series.length - 1)) * W).toFixed(1)},${(H - 3 - ((y / max) * (H - 8))).toFixed(1)}`);
  const spark = pts.length > 1 ? `<svg class="ch-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop class="ch-stop-a" offset="0"/><stop class="ch-stop-b" offset="1"/></linearGradient></defs><path class="ch-area" fill="url(#${id})" d="M 0 ${H} L ${pts.join(' L ')} L ${W} ${H} Z"/><polyline class="ch-line" vector-effect="non-scaling-stroke" points="${pts.join(' ')}"/></svg>` : '';
  const arrow = flat ? '' : up ? '▲' : '▼', said = change ? `${arrow} ${change}`.trim() : '';
  const label = `${value}${unit ? ` ${unit}` : ''}${change ? ` ${change}` : ''}`;
  const line = said || s['delta-label'] ? `<p class="ch-delta${flat ? '' : ` ch-t-${good ? 'good' : 'poor'}`}">${esc(said)}${s['delta-label'] ? `${said ? ' ' : ''}<span class="ch-delta-label">${esc(s['delta-label'])}</span>` : ''}</p>` : '';
  const html = `<div class="ch ch-stat ch-t-${esc(tone)}" role="img" aria-label="${esc(label)}"><p class="ch-stat-value">${esc(value)}${unit ? `<span class="ch-unit">${esc(unit)}</span>` : ''}</p>${line}${spark}</div>`;
  return { html, words: [value, unit, said, s['delta-label'], label].filter(Boolean) };
}

/** @param {any} s */
function series(s) {
  const lines = /** @type {any[]} */ (Array.isArray(s.lines) ? s.lines : []), span = s.span ?? 24, end = s.end ?? 24, digits = s.digits ?? 0, unit = s.unit ?? '';
  const W = s.width ?? 400, H = s.height ?? 180, L = 46, R = 10, T = 18, B = 40, pw = W - L - R, ph = H - T - B;
  const highest = maxOf([...lines.flatMap((l) => (Array.isArray(l.values) ? l.values : [])), s.reference ?? 0]);
  const max = s.max ?? (nice(highest * 1.05) || 1);
  const ticks = stepsOf(max), yTicks = Array.from({ length: ticks + 1 }, (_, i) => fmt((max * i) / ticks, digits));
  const xt = ticksFor(pw), xs = timeLabels(span, end, xt);
  const grid = yTicks.map((t, i) => { const y = T + ph - (ph * i) / ticks; return `<line class="ch-axis" x1="${L}" y1="${y.toFixed(1)}" x2="${W - R}" y2="${y.toFixed(1)}"/><text class="ch-tick" x="${L - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end">${esc(t)}</text>`; }).join('');
  const xaxis = xs.map((t, i) => `<text class="ch-tick" x="${(L + (pw * i) / xt).toFixed(1)}" y="${T + ph + 14}" text-anchor="middle">${esc(t)}</text>`).join('');
  const drawn = lines.map((l, k) => {
    const vs = /** @type {number[]} */ (Array.isArray(l.values) ? l.values : []), tone = l.tone ?? 'accent', id = `ch-g${(gradients += 1)}`;
    const pts = vs.map((y, i) => `${(L + (pw * i) / Math.max(1, vs.length - 1)).toFixed(1)},${(T + ph - (ph * Math.min(y, max)) / max).toFixed(1)}`);
    const area = (l.area ?? k === 0) && pts.length > 1 ? `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop class="ch-stop-a" offset="0"/><stop class="ch-stop-b" offset="1"/></linearGradient></defs><path class="ch-area" fill="url(#${id})" d="M ${L} ${T + ph} L ${pts.join(' L ')} L ${W - R} ${T + ph} Z"/>` : '';
    const last = pts.length ? `<circle class="ch-dot" cx="${pts[pts.length - 1].split(',')[0]}" cy="${pts[pts.length - 1].split(',')[1]}" r="2.6"/>` : '';
    return `<g class="ch-t-${esc(tone)}">${area}<polyline class="ch-line" points="${pts.join(' ')}"/>${last}</g>`;
  }).join('');
  // A dotted reference across the plot (a previous close, a target), its words at the right.
  const ref = s.reference === undefined ? '' : (() => { const y = T + ph - (ph * Math.min(Number(s.reference), max)) / max; return `<line class="ch-reference" x1="${L}" y1="${y.toFixed(1)}" x2="${W - R}" y2="${y.toFixed(1)}"/>${s['reference-label'] ? `<text class="ch-tick ch-reference-label" x="${W - R}" y="${(y - 4).toFixed(1)}" text-anchor="end">${esc(s['reference-label'])}</text>` : ''}`; })();
  const legend = lines.map((l, i) => `<g class="ch-t-${esc(l.tone ?? 'accent')}" transform="translate(${L + i * 120} ${H - 6})"><rect class="ch-swatch" x="0" y="-8" width="10" height="4"/><text class="ch-legend" x="14" y="0">${esc(l.label ?? '')}</text></g>`).join('');
  const svg = `<svg class="ch ch-series" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(lines.map((l) => l.label).filter(Boolean).join(', '))}">${grid}${xaxis}${ref}${drawn}${legend}${unit ? `<text class="ch-unit" x="${L - 6}" y="7" text-anchor="end" font-size="9">${esc(unit)}</text>` : ''}</svg>`;
  return { html: svg, words: [...yTicks, ...xs, ...lines.map((l) => l.label).filter(Boolean), unit, s['reference-label'], lines.map((l) => l.label).filter(Boolean).join(', ')].filter(Boolean) };
}

/** @param {any} s */
function bars(s) {
  const vs = /** @type {number[]} */ (Array.isArray(s.values) ? s.values : []), labels = /** @type {string[]} */ (Array.isArray(s.labels) ? s.labels : timeLabels(s.span ?? 24, s.end ?? 24, Math.max(1, vs.length)).slice(0, vs.length)), digits = s.digits ?? 0, unit = s.unit ?? '', tone = s.tone ?? 'accent';
  const W = s.width ?? 400, H = s.height ?? 180, L = 46, R = 10, T = 18, B = 26, pw = W - L - R, ph = H - T - B, max = s.max ?? (nice(maxOf(vs) * 1.05) || 1);
  const ticks = stepsOf(max), yTicks = Array.from({ length: ticks + 1 }, (_, i) => fmt((max * i) / ticks, digits));
  const grid = yTicks.map((t, i) => { const y = T + ph - (ph * i) / ticks; return `<line class="ch-axis" x1="${L}" y1="${y.toFixed(1)}" x2="${W - R}" y2="${y.toFixed(1)}"/><text class="ch-tick" x="${L - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end">${esc(t)}</text>`; }).join('');
  const bw = pw / Math.max(1, vs.length), every = Math.max(1, Math.ceil(vs.length / (ticksFor(pw) + 2)));
  const body = vs.map((v, i) => { const h = (ph * Math.min(v, max)) / max; return `<rect class="ch-bar" x="${(L + i * bw + bw * 0.2).toFixed(1)}" y="${(T + ph - h).toFixed(1)}" width="${Math.max(0.6, bw * 0.6).toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(2, bw * 0.3).toFixed(1)}"/>`; }).join('');
  const xaxis = labels.map((t, i) => (i % every === 0 ? `<text class="ch-tick" x="${(L + i * bw + bw / 2).toFixed(1)}" y="${T + ph + 14}" text-anchor="middle">${esc(t)}</text>` : '')).join('');
  const svg = `<svg class="ch ch-bars ch-t-${esc(tone)}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(s.label ?? unit)}">${grid}${body}${xaxis}${unit ? `<text class="ch-unit" x="${L - 6}" y="7" text-anchor="end" font-size="9">${esc(unit)}</text>` : ''}</svg>`;
  return { html: svg, words: [...yTicks, ...labels.filter((_, i) => i % every === 0), unit, s.label].filter(Boolean) };
}

/** @param {any} s */
function heatmap(s) {
  const rows = /** @type {number[][]} */ (Array.isArray(s.rows) ? s.rows : []), labels = /** @type {string[]} */ (Array.isArray(s.labels) ? s.labels : rows.map((_, i) => String(i + 1))), levels = s.levels ?? 6, unit = s.unit ?? '';
  // The rows share the chart's height, so one row is a band and six are stripes.
  const W = s.width ?? 400, H = s.height ?? 180, L = 60, R = 10, T = 8, rh = (H - T - 22) / Math.max(1, rows.length), cols = Math.max(1, ...rows.map((r) => r.length)), cw = (W - L - R) / cols;
  // Each level holds a sixth of the cells, from the least to the most (a quantile scale), so a spike stands out and the ordinary variation still shows.
  const sorted = rows.flat().sort((a, b) => a - b), levelOf = (/** @type {number} */ v) => { let lo = 0, hi = sorted.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (sorted[mid] < v) lo = mid + 1; else hi = mid; } return Math.min(levels - 1, Math.floor((lo / Math.max(1, sorted.length - 1)) * levels)); };
  const cells = rows.map((r, y) => r.map((v, x) => `<rect class="ch-heat-${levelOf(v)}" x="${(L + x * cw).toFixed(1)}" y="${(T + y * rh).toFixed(1)}" width="${Math.max(0.5, cw - 0.4).toFixed(1)}" height="${(rh - 1.5).toFixed(1)}"/>`).join('')).join('');
  const names = labels.map((t, y) => `<text class="ch-tick" x="${L - 6}" y="${(T + y * rh + rh / 2 + 3).toFixed(1)}" text-anchor="end">${esc(t)}</text>`).join('');
  const xt = ticksFor(W - L - R), xs = timeLabels(s.span ?? 24, s.end ?? 24, xt), xaxis = xs.map((t, i) => `<text class="ch-tick" x="${(L + ((W - L - R) * i) / xt).toFixed(1)}" y="${H - 6}" text-anchor="middle">${esc(t)}</text>`).join('');
  const svg = `<svg class="ch ch-heatmap" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(s.label ?? unit)}">${cells}${names}${xaxis}</svg>`;
  return { html: svg, words: [...labels, ...xs, s.label].filter(Boolean) };
}

const KINDS = { gauge, stat, series, bars, heatmap };
/** A chart of a kind, from its data. @param {any} spec @returns {{ html: string, words: string[] } | null} */
export function chart(spec) {
  const draw = KINDS[/** @type {keyof typeof KINDS} */ (spec.kind)];
  return draw ? draw(spec) : null;
}
export const kinds = Object.keys(KINDS);
