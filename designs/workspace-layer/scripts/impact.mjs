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
 *   impactOf(ws, decl, signals, { titleOf, drawn, isView })
 *     -> { impact: { inputs: [{ name, label, configuration, signals, derived, views, reaches }], decisions: [{ name, label, signals, derived, views,
 *                    reaches }], counts: { inputs, math, decisions, signals, derived, views, reaching } },
 *          reachedBy: Map<block instance, { tokens: string[], drivers: { name, label, kind, depth }[] }> }
 *        each list a record per item ({ name, label, kind }); reaches: the input reaches a signal and a view. A view is a block drawn now whose type
 *        says so (isView: its parts carry data-ws-impact); reachedBy gives each view the controls that reach it (tokens: an input's name, or
 *        choose-<decision>, which the block carries as data so the runtime lights what a change reaches) and its drivers (the same, with their labels
 *        and kinds, the most direct first: a tooltip's key situations and configurations)
 */
const NAME = /\{([a-z][a-z0-9-]*)\}/g;
const REF = /@(inputs|control|math|facts|decisions|signals|derived)\/([a-z][a-z0-9-]*)/g;
const STATS = ['now', 'min', 'max', 'mean', 'p95', 'sum', 'change', 'change-share'];
/** What a record says of its thing beside its icon, every field declared (absent is nothing). */
const DETAILS = ['value', 'unit', 'about', 'formula', 'pick', 'kind-word', 'role', 'because', 'chosen', 'suggested', 'p95', 'mean', 'max', 'emitted'];
/** A record built by the layer, every field declared. @param {Record<string, any>} fields */
const record = (fields) => { const r = { ...fields }; Object.defineProperty(r, '__fields', { value: new Set(Object.keys(fields)), enumerable: false }); return r; };

/**
 * @param {any} ws the workspace, its situation laid under it
 * @param {Record<string, any>} decl the signals as declared, the catalog's words laid under each (scripts/render.mjs)
 * @param {Record<string, any>} signals the signals as generated; one the configuration does not emit is undefined
 * @param {{ titleOf: (inst: any) => string, drawn: (inst: any) => boolean, isView: (inst: any) => boolean, iconOf: (kind: string, key: any) => { glyph?: string, mark?: string, picture?: string }, detailsOf: (kind: string, key: any) => Record<string, any>, anchorOf: (inst: any) => string | undefined }} o
 *   a view's title in words, whether a block is drawn now, whether its type is a view, the icon of a thing (an input, a result, a decision's pick,
 *   a signal, a derived value, a view's instance: its glyph, its product mark, its painted tile, so every record carries its icon as a guide), and
 *   what the thing indicates now (its value and unit, its words, its formula, a decision's pick, kind, role and reason, a signal's p95, mean and peak
 *   and what emits it), so an icon's popup says it at full fidelity; and a view's anchor on the page (its id), so an icon links to its component:
 *   a control to control-<name>, a decision to choice-<name> (the layer's own blocks draw those ids), a view to its anchor, a result, a derived value
 *   or a signal to the first view that draws it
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
  // The views: every block drawn on the page now whose type is a view, with every reference inside it that is not a view's of its own. A repeated
  // document (each) is left out: its references are relative to each member.
  /** @type {string[]} */
  const views = [];
  /** @type {any[]} */
  const insts = [];
  const refNode = (/** @type {string} */ kind, /** @type {string} */ name) => kind === 'inputs' || kind === 'control' ? `input:${name}` : kind === 'facts' ? (name in derived ? `derived:${name}` : `math:${name}`) : `${kind.replace(/s$/, '')}:${name}`;
  const walk = (/** @type {any} */ inst, /** @type {string | null} */ owner) => {
    if (!inst || typeof inst !== 'object') return;
    if (Array.isArray(inst)) { for (const x of inst) walk(x, owner); return; }
    if ('each' in inst) return;
    let mine = owner;
    if (typeof inst.block === 'string') {
      if (!o.drawn(inst)) return;
      if (o.isView(inst)) { mine = `view:${views.length}`; views.push(o.titleOf(inst)); insts.push(inst); }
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
  /** A thing's icon, every field declared (absent is nothing, without a finding). @param {string} kind @param {any} key */
  /** The first view a node reaches, nearest first. @param {string} from */
  const firstView = (from) => { const seen = new Set([from]), queue = [from]; while (queue.length) { const n = /** @type {string} */ (queue.shift()); if (n.startsWith('view:')) return insts[Number(n.slice(5))]; for (const to of out.get(n) ?? []) if (!seen.has(to)) { seen.add(to); queue.push(to); } } return undefined; };
  /** Where a thing's component stands on the page. @param {string} kind @param {any} key */
  const anchorOf = (kind, key) => { if (kind === 'input') return `control-${key}`; if (kind === 'decision') return `choice-${key}`; if (kind === 'view') return o.anchorOf(key); const v = firstView(`${kind}:${key}`); return v ? o.anchorOf(v) : undefined; };
  const icons = (kind, key) => { const i = o.iconOf(kind, key) ?? {}, d = o.detailsOf(kind, key) ?? {}; return { glyph: i.glyph, mark: i.mark, picture: i.picture, anchor: anchorOf(kind, key), ...Object.fromEntries(DETAILS.map((k) => [k, d[k]])) }; };
  /** @type {Map<any, { tokens: string[], drivers: any[] }>} */
  const reachedBy = new Map();
  /**
   * Everything a node reaches, by kind; on every view it reaches, the control's token and the control as a driver, with how many steps away it is.
   * @param {string} from @param {string} token @param {string} kind @param {string} label
   */
  const reach = (from, token, kind, label) => {
    /** @type {Map<string, number>} */
    const seen = new Map([[from, 0]]);
    const queue = [from];
    while (queue.length) { const n = /** @type {string} */ (queue.shift()), d = /** @type {number} */ (seen.get(n)); for (const to of out.get(n) ?? []) if (!seen.has(to)) { seen.set(to, d + 1); queue.push(to); } }
    seen.delete(from);
    const of = (/** @type {string} */ k) => [...seen.keys()].filter((n) => n.startsWith(`${k}:`)).map((n) => { const name = n.split(':')[1]; return record({ name, label: labelOf(n), kind: k, ...icons(k, k === 'view' ? insts[Number(name)] : name) }); });
    for (const v of of('view')) {
      const inst = insts[Number(v.name)];
      if (!reachedBy.has(inst)) reachedBy.set(inst, { tokens: [], drivers: [] });
      const r = /** @type {{ tokens: string[], drivers: any[] }} */ (reachedBy.get(inst));
      r.tokens.push(token);
      r.drivers.push(record({ name: token, label, kind, depth: seen.get(`view:${v.name}`) ?? 0, ...icons(from.split(':')[0], from.split(':')[1]) }));
    }
    return of;
  };
  const rows = Object.keys(inputs).map((name) => {
    const of = reach(`input:${name}`, name, 'situation', inputs[name].label);
    const configuration = [...of('math'), ...of('decision')], sig = of('signal'), der = of('derived'), v = of('view');
    return record({ name, label: inputs[name].label, kind: 'input', ...icons('input', name), configuration, signals: sig, derived: der, views: v, reaches: sig.length > 0 && v.length > 0 });
  });
  const drows = Object.keys(decisions).map((name) => {
    const of = reach(`decision:${name}`, `choose-${name}`, 'configuration', decisions[name].label);
    const sig = of('signal'), der = of('derived'), v = of('view');
    return record({ name, label: decisions[name].label, kind: 'decision', ...icons('decision', name), signals: sig, derived: der, views: v, reaches: sig.length > 0 && v.length > 0 });
  });
  for (const r of reachedBy.values()) r.drivers.sort((a, b) => a.depth - b.depth || a.label.localeCompare(b.label));
  const counts = record({ inputs: rows.length, math: Object.keys(math).length, decisions: Object.keys(decisions).length, signals: Object.keys(decl).filter(live).length, derived: Object.keys(derived).length, views: views.length, reaching: rows.filter((r) => r.reaches).length });
  return { impact: record({ inputs: rows, decisions: drows, counts }), reachedBy };
}
