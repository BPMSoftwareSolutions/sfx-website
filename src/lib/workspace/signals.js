// @ts-check
/**
 * The workspace layer's signals (designs/workspace-layer): time series a workspace declares as data and the engine generates from the situation, so a
 * dashboard draws what the situation would show. A signal says its level (a formula over the inputs, the math and the decisions: the value at its peak),
 * its shape over the span (flat; day: a daily curve that peaks at an hour, as much of the day's volume in that hour as the situation says; growth: a
 * rise to the level; walk: a random walk around it), its noise, its spikes (and how high), its floor, how many rows it has (a series per partner, say)
 * and what each row is called, its span in hours and its step in minutes, and when it exists at all (a cache's hits, when the design has a cache).
 * A signal may instead be combined from earlier ones (`from`: an alias for each source signal, `is`: a formula over the aliases): evaluated at every
 * point with each alias standing for that source's value at that point, so the combination is always the same points as its sources; it takes its
 * first source's span, step and end, and is nothing (without a finding) when a source is nothing; a source no earlier signal names is a finding.
 * Every number comes from a generator seeded by the signal's name, so the same situation draws the same series every time and a check reads the same
 * words; the generator's own constants (how many points, a spike's shape, a walk's bounds, the rows' spread) are the layer's policy (data/layer.json
 * signals), not literals here. A signal a run supplies (supply: the workspace's simulation names the model's measure for it) is not generated: it is
 * the run's measure on the signal's own grid, so every statistic a formula names of it is the run's, and a quantile of observations (each reply a
 * partner gave) takes its p95 from every observation in the window (the SRE spatial simulation product specification: the dashboard, the world, the
 * report and the coach describe one run). What no run supplies is a design of what the dashboard would show, which the build replaces with the
 * estate's own telemetry under the same contract.
 *
 *   import { signalsOf, statOf } from './signals.mjs';
 *   signalsOf(decl, at, finding, policy, supply?) -> Record<name, { label, unit, digits, span, end, step, series, hours, totals, rows?, rowHours?, names?,
 *                                   now, min, max, mean, p95, sum, change, change-share, measure?, measure-label?, observed? } | undefined>
 *                                   (undefined: a signal whose `when` does not hold); supply(name, grid) -> Supplied | undefined
 *   statOf(signals, name)        -> the statistic a formula names ({submissions-now}, -min, -max, -mean, -p95, -sum, -change, -change-share)
 */
import { evaluate, truthy } from './math.js';

/** A small, fast, seeded generator (mulberry32). @param {number} seed */
function random(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** @param {string} s */
const hash = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
/** @param {number} n @param {number} digits */
const round = (n, digits) => Number(n.toFixed(digits));
const STATS = ['now', 'min', 'max', 'mean', 'p95', 'sum', 'change', 'change-share'];

/** The statistic a formula names: a signal's name, then -now, -min, -max, -mean, -p95, -sum, -change or -change-share. @param {Record<string, any>} signals @param {string} name */
export function statOf(signals, name) {
  for (const stat of STATS) {
    if (!name.endsWith(`-${stat}`)) continue;
    const signal = signals[name.slice(0, -stat.length - 1)];
    if (signal) return signal[stat];
  }
  return undefined;
}

/**
 * One series of n points, by the signal's shape, with its noise and spikes, at or above its floor.
 * @param {any} d @param {number} level @param {number} n @param {{ share: number, spikeTo: number, span: number, growth: number, spikes: number }} o @param {() => number} rnd @param {any} P
 */
function seriesOf(d, level, n, o, rnd, P) {
  const end = d.end ?? 24, peak = d['peak-hour'] ?? 18, base = d.base ?? 0.08, noise = d.noise ?? 0.08;
  // A day's curve: a bell over the peak hour wide enough that the peak hour holds the share of the day's volume the situation says.
  const sigma = Math.min(6, Math.max(0.6, 1 / (Math.max(0.03, o.share) * Math.sqrt(2 * Math.PI))));
  const out = [];
  let walk = level;
  for (let i = 0; i < n; i += 1) {
    const hour = end - o.span + (i / n) * o.span, h = ((hour % 24) + 24) % 24;
    let v;
    if (d.shape === 'day') { const dh = Math.min(Math.abs(h - peak), 24 - Math.abs(h - peak)); v = level * (base + (1 - base) * Math.exp(-(dh * dh) / (2 * sigma * sigma))); }
    else if (d.shape === 'growth') v = level * (1 - o.growth * (1 - i / Math.max(1, n - 1)));
    else if (d.shape === 'walk') { walk += level * (d.drift ?? 0.04) * (rnd() + rnd() - 1); walk = Math.max(level * P.walk[0], Math.min(level * P.walk[1], walk)); v = walk; }
    else v = level;
    v *= 1 + noise * (rnd() + rnd() - 1);
    out.push(v);
  }
  for (let k = 0; k < o.spikes; k += 1) {
    const at = Math.floor(rnd() * n), height = o.spikeTo > 0 ? o.spikeTo : level * (2 + 2 * rnd());
    for (const [j, s] of P.spike.entries()) if (at + j < n) out[at + j] = Math.max(out[at + j], out[at + j] + (height - out[at + j]) * s);
  }
  const floor = d.floor ?? 0;
  return out.map((v) => Math.max(floor, v));
}

/** @param {number[]} xs */
const stats = (xs) => {
  const sorted = [...xs].sort((a, b) => a - b), sum = xs.reduce((a, b) => a + b, 0);
  return { now: xs[xs.length - 1], min: sorted[0], max: sorted[sorted.length - 1], mean: sum / xs.length, p95: sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))], sum };
};

/**
 * What a run supplies for a signal: the measure's series (and rows) on the signal's grid, the measure (its id and label), and for a quantile of
 * observations the p95 of every observation in the window and how many there were.
 * @typedef {{ series: number[], rows?: number[][], measure: string, label: string, p95?: number, observed?: { from: number, to: number, count: number, rows: { name: string | null, count: number, p95: number }[] } }} Supplied
 */

/**
 * Every signal a workspace declares, generated from the situation (or supplied by its run), in order: a signal's formulas may name the statistics
 * of the signals before it, and a signal combined from supplied ones is combined from the run's points.
 * @param {Record<string, any>} decl @param {(name: string) => number | string | boolean | undefined} at @param {(f: string) => void} finding
 * @param {any} P the generator's policy (data/layer.json signals): the points a series has at most, a spike's shape, a walk's bounds, the rows' spread
 * @param {(name: string, grid: { span: number, step: number, end: number, n: number }) => Supplied | undefined} [supply] the run's measure for a
 *   signal on its grid (span and end in hours, step in minutes, n points), or nothing for a signal the run does not supply
 * @returns {Record<string, any>}
 */
export function signalsOf(decl, at, finding, P, supply) {
  /** @type {Record<string, any>} */
  const out = {};
  const look = (/** @type {string} */ name) => { const v = at(name); return v !== undefined ? v : statOf(out, name); };
  for (const [name, d] of Object.entries(decl)) {
    // A signal the configuration does not emit now (scripts/render.mjs lays the catalog under each): nothing, without a finding.
    if (d.absent) { out[name] = undefined; continue; }
    const num = (/** @type {string | number | undefined} */ f, /** @type {number} */ fallback, /** @type {string} */ what) => {
      if (f === undefined) return fallback;
      if (typeof f === 'number') return f;
      try { const v = evaluate(f, look); if (typeof v !== 'number' || !Number.isFinite(v)) { finding(`signal ${name}: ${what} ${f} comes to ${JSON.stringify(v)}, not a number`); return fallback; } return v; } catch (e) { finding(`signal ${name}: ${what}: ${/** @type {Error} */ (e).message}`); return fallback; }
    };
    if (d.when !== undefined) {
      try { if (!truthy(evaluate(d.when, look))) { out[name] = undefined; continue; } } catch (e) { finding(`signal ${name}: when: ${/** @type {Error} */ (e).message}`); out[name] = undefined; continue; }
    }
    /** @type {number[]} */
    let series;
    /** @type {number[][] | undefined} */
    let rows;
    let span, step, end, digits = d.digits ?? 1;
    /** @type {Supplied | undefined} */
    let measured;
    if (d.from !== undefined) {
      // A combined signal: its sources are earlier signals, each under its alias; every point is `is` over that point's values.
      const aliases = Object.entries(/** @type {Record<string, string>} */ (d.from));
      const unknown = aliases.filter(([, src]) => !(src in out));
      for (const [alias, src] of unknown) finding(`signal ${name}: from ${alias} names ${src}, which no earlier signal is`);
      if (unknown.length || aliases.some(([, src]) => out[src] === undefined)) { out[name] = undefined; continue; }
      /** @type {Record<string, any>} */
      const sources = Object.fromEntries(aliases.map(([alias, src]) => [alias, out[src]]));
      const first = sources[aliases[0][0]];
      if (aliases.some(([alias]) => sources[alias].series.length !== first.series.length)) { finding(`signal ${name}: its sources do not have the same number of points`); out[name] = undefined; continue; }
      const floor = d.floor ?? 0;
      let broken = false;
      series = first.series.map((/** @type {number} */ _, /** @type {number} */ i) => {
        let v = 0;
        try {
          v = Number(evaluate(String(d.is), (n) => (n in sources ? sources[n].series[i] : look(n))));
          if (!Number.isFinite(v)) { if (!broken) finding(`signal ${name}: is ${d.is} comes to ${v}, not a number`); broken = true; v = 0; }
        } catch (e) { if (!broken) finding(`signal ${name}: is: ${/** @type {Error} */ (e).message}`); broken = true; }
        return round(Math.max(floor, v), digits);
      });
      ({ span, step, end } = first);
    } else {
      const level = num(d.level, 0, 'level'), spikeTo = num(d['spike-to'], 0, 'spike-to'), growth = num(d.growth, 0.3, 'growth');
      const shareGiven = num(d['peak-share'], 25, 'peak share'), share = shareGiven > 1 ? shareGiven / 100 : shareGiven;
      // The span (hours) and the step (minutes) may follow the situation too (a range the person picks); the step keeps a series under 600 points.
      span = Math.max(1, num(d.span, 24, 'span')); step = Math.max(num(d.step, 5, 'step'), (span * 60) / P.points); end = d.end ?? 24;
      const n = Math.max(2, Math.round((span * 60) / step));
      const rowCount = Math.max(0, Math.round(num(d.rows, 0, 'rows')));
      // A signal the run supplies is the run's measure on this same grid; else the generator draws it from its level and shape.
      measured = supply ? supply(name, { span, step, end, n }) : undefined;
      if (measured) {
        series = measured.series.map((v) => round(v, digits));
        rows = rowCount && measured.rows ? measured.rows.map((r) => r.map((v) => round(v, digits))) : undefined;
      } else {
        const o = { share, spikeTo, span, growth, spikes: Math.max(0, Math.round(num(d.spikes, 0, 'spikes'))) }, rnd = random(hash(name) ^ (d.seed ?? 0));
        series = seriesOf(d, level, n, o, rnd, P).map((v) => round(v, digits));
        rows = rowCount ? Array.from({ length: rowCount }, (_, r) => seriesOf(d, level * (P.rows[0] + P.rows[1] * ((r * 7) % 5) / 4), n, o, random(hash(`${name}:${r}`)), P).map((v) => round(v, digits))) : undefined;
      }
    }
    const perHour = Math.max(1, Math.round(60 / step));
    /** Each hour's mean and sum of a series. @param {number[]} xs */
    const byHour = (xs) => { /** @type {number[]} */ const means = [], sums = []; for (let h = 0; h < Math.ceil(xs.length / perHour); h += 1) { const slice = xs.slice(h * perHour, (h + 1) * perHour), sum = slice.reduce((a, b) => a + b, 0); means.push(round(sum / slice.length, digits)); sums.push(round(sum, digits)); } return { means, sums }; };
    const { means: hours, sums: totals } = byHour(series);
    const s = stats(series), first = series.slice(0, perHour), start = first.reduce((a, b) => a + b, 0) / first.length;
    out[name] = {
      label: d.label, unit: d.unit, digits, span, end, step, series, hours, totals,
      ...(rows ? { rows, rowHours: rows.map((r) => byHour(r).means), names: rows.map((_, i) => String(d['row-label'] ?? '{n}').replace('{n}', String(i + 1))) } : {}),
      now: round(s.now, digits), min: round(s.min, digits), max: round(s.max, digits), mean: round(s.mean, digits), p95: round(s.p95, digits), sum: round(s.sum, digits),
      // The change over the span: the last point against the first hour's mean, as a number and as a share of it.
      change: round(s.now - start, digits), 'change-share': start ? round(((s.now - start) / start) * 100, 1) : 0,
      // A signal the run supplies says which measure (by the model's id and label); a quantile of observations takes its p95 from every observation
      // in the window and says how many there were, each instance's too.
      ...(measured ? { measure: measured.measure, 'measure-label': measured.label } : {}),
      ...(measured?.p95 !== undefined ? { p95: round(measured.p95, digits) } : {}),
      ...(measured?.observed ? { observed: { ...measured.observed, rows: measured.observed.rows.map((r) => ({ ...r, p95: round(r.p95, digits) })) } } : {}),
    };
  }
  return out;
}
