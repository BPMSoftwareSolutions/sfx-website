// @ts-check
/**
 * The impact of the situation (designs/workspace-layer): from a workspace's declarations alone, what each input reaches at every level: the math
 * and the decisions (the configuration), the signals (the telemetry), the derived values (the observability) and the titled blocks that draw them
 * (the experience). One graph, built from the data: an edge wherever a formula names a value ({stores}, {submissions-p95}, {telemetry-step}),
 * wherever a signal is emitted by a decision's pick, and wherever a block refers to a value (@inputs/stores, @signals/cpu/now, @facts/budget/words).
 * Nothing is drawn by hand, so the map cannot fall out of sync with the page: the owner, 2026-11-23: “when data flows through, the impact must be
 * reflected on all levels.” A signal the configuration does not emit now, and a block not drawn now, are left out, so the map is of this situation.
 *
 *   import { impactOf } from './impact.mjs';
 *   impactOf(ws, decl, signals, { titleOf, drawn })
 *     -> { inputs: [{ name, label, configuration, signals, derived, views, reaches }], counts: { inputs, math, decisions, signals, derived, views, reaching } }
 *        each list a record per item ({ name, label, kind }); reaches: the input reaches a signal and a view
 */
const NAME = /\{([a-z][a-z0-9-]*)\}/g;
const REF = /@(inputs|control|math|facts|decisions|signals|derived)\/([a-z][a-z0-9-]*)/g;
const STATS = ['now', 'min', 'max', 'mean', 'p95', 'sum', 'change', 'change-share'];
/** A record built by the layer, every field declared. @param {Record<string, any>} fields */
const record = (fields) => { const r = { ...fields }; Object.defineProperty(r, '__fields', { value: new Set(Object.keys(fields)), enumerable: false }); return r; };

/**
 * @param {any} ws the workspace, its situation laid under it
 * @param {Record<string, any>} decl the signals as declared, the catalog's words laid under each (scripts/render.mjs)
 * @param {Record<string, any>} signals the signals as generated; one the configuration does not emit is undefined
 * @param {{ titleOf: (inst: any) => string, drawn: (inst: any) => boolean }} o a titled block's title in words, and whether it is drawn now
 */
export function impactOf(ws, decl, signals, o) {
  const inputs = ws.inputs ?? {}, math = ws.math ?? {}, decisions = ws.decisions ?? {}, derived = ws.derived ?? {};
  const live = (/** @type {string} */ n) => n in decl && signals[n] !== undefined;
  /** @type {Map<string, Set<string>>} */
  const out = new Map();
  const edge = (/** @type {string} */ from, /** @type {string} */ to) => { if (!out.has(from)) out.set(from, new Set()); /** @type {Set<string>} */ (out.get(from)).add(to); };
  /** What a name in a formula is. @param {string} name */
  const nodeOf = (name) => {
    if (name in inputs) return `input:${name}`;
    if (name in math) return `math:${name}`;
    if (name in decisions) return `decision:${name}`;
    if (name in derived) return `derived:${name}`;
    for (const s of STATS) if (name.endsWith(`-${s}`) && live(name.slice(0, -s.length - 1))) return `signal:${name.slice(0, -s.length - 1)}`;
    for (const d of Object.keys(decisions)) if (name.startsWith(`${d}-`)) return `decision:${d}`;
    return null;
  };
  const formulas = (/** @type {string} */ to, /** @type {unknown[]} */ ...fs) => { for (const f of fs) if (typeof f === 'string') for (const m of f.matchAll(NAME)) { const n = nodeOf(m[1]); if (n) edge(n, to); } };
  for (const [n, m] of Object.entries(/** @type {Record<string, any>} */ (math))) formulas(`math:${n}`, m.is);
  for (const [n, d] of Object.entries(/** @type {Record<string, any>} */ (decisions))) for (const x of d.options) formulas(`decision:${n}`, x.when);
  for (const [n, s] of Object.entries(decl)) {
    if (!live(n)) continue;
    formulas(`signal:${n}`, s.level, s['peak-share'], s['spike-to'], s.rows, s.span, s.step, s.growth, s.spikes, s.when);
    if (s['emitted-by']) edge(`decision:${s['emitted-by']}`, `signal:${n}`);
  }
  for (const [n, m] of Object.entries(/** @type {Record<string, any>} */ (derived))) formulas(`derived:${n}`, m.is);
  // The views: every titled block drawn on the page now, with every reference inside it that is not a titled block's of its own. A repeated
  // document (each) is left out: its references are relative to each member.
  /** @type {string[]} */
  const views = [];
  const refNode = (/** @type {string} */ kind, /** @type {string} */ name) => kind === 'inputs' || kind === 'control' ? `input:${name}` : kind === 'facts' ? (name in derived ? `derived:${name}` : `math:${name}`) : `${kind.replace(/s$/, '')}:${name}`;
  const walk = (/** @type {any} */ inst, /** @type {string | null} */ owner) => {
    if (!inst || typeof inst !== 'object') return;
    if (Array.isArray(inst)) { for (const x of inst) walk(x, owner); return; }
    if ('each' in inst) return;
    let mine = owner;
    if (typeof inst.block === 'string') {
      if (!o.drawn(inst)) return;
      if (inst.title !== undefined) { mine = `view:${views.length}`; views.push(o.titleOf(inst)); }
    }
    for (const v of Object.values(inst)) {
      if (typeof v === 'string') { if (mine) for (const m of v.matchAll(REF)) edge(refNode(m[1], m[2]), mine); } else walk(v, mine);
    }
  };
  walk(ws.blocks, null);
  const labelOf = (/** @type {string} */ node) => {
    const [kind, name] = node.split(':');
    if (kind === 'input') return inputs[name]?.label ?? name;
    if (kind === 'math') return math[name]?.label ?? name;
    if (kind === 'decision') return decisions[name]?.label ?? name;
    if (kind === 'signal') return decl[name]?.label ?? name;
    if (kind === 'derived') return derived[name]?.label ?? name;
    return views[Number(name)] ?? name;
  };
  const rows = Object.keys(inputs).map((name) => {
    const seen = new Set(), queue = [`input:${name}`];
    while (queue.length) { const n = /** @type {string} */ (queue.shift()); for (const to of out.get(n) ?? []) if (!seen.has(to)) { seen.add(to); queue.push(to); } }
    const of = (/** @type {string} */ kind) => [...seen].filter((n) => n.startsWith(`${kind}:`)).map((n) => record({ name: n.split(':')[1], label: labelOf(n), kind }));
    const configuration = [...of('math'), ...of('decision')], sig = of('signal'), der = of('derived'), v = of('view');
    return record({ name, label: inputs[name].label, configuration, signals: sig, derived: der, views: v, reaches: sig.length > 0 && v.length > 0 });
  });
  const counts = record({ inputs: rows.length, math: Object.keys(math).length, decisions: Object.keys(decisions).length, signals: Object.keys(decl).filter(live).length, derived: Object.keys(derived).length, views: views.length, reaching: rows.filter((r) => r.reaches).length });
  return record({ inputs: rows, counts });
}
