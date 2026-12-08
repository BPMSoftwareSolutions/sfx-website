// @ts-check
import { SqlError, compare, keyOf, isInt, roundTo, toText } from './values.js';

/** Accumulator for the simple aggregates. @param {string} name @param {any} t result type @param {boolean} distinct */
export function makeAcc(name, t, distinct) {
  const seen = distinct ? new Set() : null;
  const a = { n: 0, sum: 0, sq: 0, min: /** @type {any} */ (null), max: /** @type {any} */ (null), any: false };
  return {
    add(v, star) {
      if (star) { a.n++; return; }
      if (v === null || v === undefined) return;
      if (seen) { const k = keyOf(v); if (seen.has(k)) return; seen.add(k); }
      a.n++; a.any = true;
      switch (name) {
        case 'sum': case 'avg': a.sum += typeof v === 'number' ? v : Number(v); break;
        case 'stdev': case 'stdevp': case 'var': case 'varp': { const x = Number(v); a.sum += x; a.sq += x * x; break; }
        case 'min': if (a.min === null || compare(v, a.min) < 0) a.min = v; break;
        case 'max': if (a.max === null || compare(v, a.max) > 0) a.max = v; break;
        default:
      }
    },
    result() {
      switch (name) {
        case 'count': case 'count_big': return a.n;
        case 'sum': if (!a.any) return null; if (t.k === 'int' && Math.abs(a.sum) > 2147483647) throw new SqlError(8115, 'Arithmetic overflow error converting expression to data type int.'); return t.k === 'decimal' ? roundTo(a.sum, t.s) : a.sum;
        case 'avg': if (!a.any) return null; return isInt(t) ? Math.trunc(a.sum / a.n) : a.sum / a.n;
        case 'min': return a.min; case 'max': return a.max;
        case 'stdev': case 'var': { if (a.n < 2) return null; const v = (a.sq - (a.sum * a.sum) / a.n) / (a.n - 1); return name === 'var' ? Math.max(0, v) : Math.sqrt(Math.max(0, v)); }
        case 'stdevp': case 'varp': { if (a.n < 1) return null; const v = (a.sq - (a.sum * a.sum) / a.n) / a.n; return name === 'varp' ? Math.max(0, v) : Math.sqrt(Math.max(0, v)); }
        default: return null;
      }
    },
  };
}

const cmpKeys = (ka, kb, order) => { for (let i = 0; i < order.length; i++) { const c = compare(ka[i], kb[i]); if (c) return order[i].desc ? -c : c; } return 0; };
export { cmpKeys };

/**
 * Value of one aggregate over a group's rows.
 * @param {*} spec @param {any[][]} rows @param {(f:Function,row:any[])=>any} ev evaluates a closure for a row
 */
export function aggregate(spec, rows, ev) {
  const { name } = spec;
  if (name === 'string_agg') {
    let list = rows.map((r) => ({ v: ev(spec.args[0], r), r }));
    list = list.filter((x) => x.v !== null);
    if (spec.within) { const keyed = list.map((x) => ({ x, k: spec.within.map((o) => ev(o.f, x.r)) })); keyed.sort((p, q) => cmpKeys(p.k, q.k, spec.within)); list = keyed.map((p) => p.x); }
    if (!list.length) return null;
    const sep = rows.length ? ev(spec.args[1], rows[0]) : ',';
    let vals = list.map((x) => toText(x.v)); if (spec.distinct) vals = [...new Set(vals)];
    return vals.join(sep ?? '');
  }
  const acc = makeAcc(name, spec.t, spec.distinct);
  if (spec.star) { for (let i = 0; i < rows.length; i++) acc.add(null, true); return acc.result(); }
  const f = spec.args[0];
  for (const r of rows) acc.add(ev(f, r));
  return acc.result();
}

/**
 * Fill u.win[idx] for every unit. `ev(u, f)` evaluates a closure in the context of unit u.
 * @param {*} spec @param {number} idx @param {any[]} units
 */
export function computeWindow(spec, idx, units, ev) {
  const N = units.length; const { name } = spec;
  const out = new Array(N);
  const pkeys = spec.part.length ? units.map((u) => spec.part.map((f) => keyOf(ev(u, f))).join('\u0001')) : null;
  const parts = new Map();
  for (let i = 0; i < N; i++) { const k = pkeys ? pkeys[i] : ''; let l = parts.get(k); if (!l) parts.set(k, (l = [])); l.push(i); }
  const hasOrder = spec.order.length > 0;
  const ok = hasOrder ? units.map((u) => spec.order.map((o) => ev(u, o.f))) : null;
  for (const ix of parts.values()) {
    if (hasOrder) ix.sort((a, b) => cmpKeys(ok[a], ok[b], spec.order) || a - b);
    const n = ix.length;
    // peers
    const peerStart = new Array(n), peerEnd = new Array(n);
    if (hasOrder) { for (let j = 0; j < n; j++) peerStart[j] = j > 0 && cmpKeys(ok[ix[j]], ok[ix[j - 1]], spec.order) === 0 ? peerStart[j - 1] : j; for (let j = n - 1; j >= 0; j--) peerEnd[j] = j < n - 1 && cmpKeys(ok[ix[j]], ok[ix[j + 1]], spec.order) === 0 ? peerEnd[j + 1] : j; }
    else for (let j = 0; j < n; j++) { peerStart[j] = 0; peerEnd[j] = n - 1; }
    const arg = (k, j) => ev(units[ix[j]], spec.args[k]);
    switch (name) {
      case 'row_number': for (let j = 0; j < n; j++) out[ix[j]] = j + 1; continue;
      case 'rank': for (let j = 0; j < n; j++) out[ix[j]] = peerStart[j] + 1; continue;
      case 'dense_rank': { let d = 0; for (let j = 0; j < n; j++) { if (j === 0 || peerStart[j] === j) d++; out[ix[j]] = d; } continue; }
      case 'percent_rank': for (let j = 0; j < n; j++) out[ix[j]] = n > 1 ? peerStart[j] / (n - 1) : 0; continue;
      case 'cume_dist': for (let j = 0; j < n; j++) out[ix[j]] = (peerEnd[j] + 1) / n; continue;
      case 'ntile': { const k = Number(arg(0, 0)); const base = Math.floor(n / k), rem = n % k; let j = 0; for (let b = 0; b < k && j < n; b++) { const sz = base + (b < rem ? 1 : 0); for (let c = 0; c < sz; c++) out[ix[j++]] = b + 1; } continue; }
      case 'lag': case 'lead': { const off = spec.args[1] ? Number(arg(1, 0)) : 1; for (let j = 0; j < n; j++) { const k = name === 'lag' ? j - off : j + off; out[ix[j]] = k >= 0 && k < n ? arg(0, k) : spec.args[2] ? arg(2, j) : null; } continue; }
      case 'percentile_cont': case 'percentile_disc': {
        const p = Number(ev(units[ix[0]], spec.args[0]));
        const f = spec.within[0]; const desc = f.desc;
        const vals = ix.map((i) => ev(units[i], f.f)).filter((v) => v !== null).sort((a, b) => (desc ? -1 : 1) * compare(a, b));
        let res = null;
        if (vals.length) {
          if (name === 'percentile_cont') { const pos = p * (vals.length - 1); const lo = Math.floor(pos), hi = Math.ceil(pos); res = lo === hi ? vals[lo] : vals[lo] + (vals[hi] - vals[lo]) * (pos - lo); }
          else res = vals[Math.max(0, Math.ceil(p * vals.length) - 1)];
        }
        for (let j = 0; j < n; j++) out[ix[j]] = res; continue;
      }
      default:
    }
    // frame based: first_value, last_value and the aggregates
    const fr = spec.frame;
    const bound = (b, j) => (b.k === 'unbounded' ? (b.dir < 0 ? 0 : n - 1) : b.k === 'current' ? null : Math.min(n - 1, Math.max(-1, j + b.n)));
    const range = (j) => {
      if (!fr) return hasOrder ? [0, peerEnd[j]] : [0, n - 1];
      let lo = bound(fr.lo, j), hi = bound(fr.hi, j);
      if (lo === null) lo = fr.type === 'range' ? peerStart[j] : j;
      if (hi === null) hi = fr.type === 'range' ? peerEnd[j] : j;
      return [Math.max(0, lo), Math.min(n - 1, hi)];
    };
    const vals = name === 'count' && spec.star ? null : new Array(n);
    if (vals) for (let j = 0; j < n; j++) vals[j] = spec.args.length ? arg(0, j) : null;
    if (name === 'first_value' || name === 'last_value') { for (let j = 0; j < n; j++) { const [lo, hi] = range(j); out[ix[j]] = hi < lo ? null : vals[name === 'first_value' ? lo : hi]; } continue; }
    if (name === 'string_agg') { for (let j = 0; j < n; j++) { const [lo, hi] = range(j); const l = []; for (let k = lo; k <= hi; k++) if (vals[k] !== null) l.push(toText(vals[k])); out[ix[j]] = l.length ? l.join(String(arg(1, j) ?? '')) : null; } continue; }
    const prefix = (!fr && true) || (fr && fr.lo.k === 'unbounded' && fr.lo.dir < 0);
    if (prefix) {
      const acc = makeAcc(name, spec.t, spec.distinct); let pos = -1;
      for (let j = 0; j < n; j++) { const [, hi] = range(j); while (pos < hi) { pos++; acc.add(vals ? vals[pos] : null, !vals); } out[ix[j]] = acc.result(); }
    } else for (let j = 0; j < n; j++) { const [lo, hi] = range(j); const acc = makeAcc(name, spec.t, spec.distinct); for (let k = lo; k <= hi; k++) acc.add(vals ? vals[k] : null, !vals); out[ix[j]] = acc.result(); }
  }
  for (let i = 0; i < N; i++) units[i].win[idx] = out[i];
}
