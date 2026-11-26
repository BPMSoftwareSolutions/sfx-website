// @ts-check
/**
 * The impact of the situation (designs/workspace-layer): from a workspace's declarations alone, what each input reaches at every level: the math
 * and the decisions (the configuration), the signals (the telemetry), the derived values (the observability) and the titled blocks that draw them
 * (the experience). One graph, built from the data: an edge wherever a formula names a value ({stores}, {submissions-p95}, {telemetry-step}),
 * wherever a signal is emitted by a decision's pick, and wherever a block refers to a value (@inputs/stores, @signals/cpu/now, @facts/budget/words).
 * Nothing is drawn by hand, so the map cannot fall out of sync with the page: the owner, 2026-11-23: “when data flows through, the impact must be
 * reflected on all levels.” A signal the configuration does not emit now, and a block not drawn now, are left out, so the map is of this situation.
 * Every edge says what it is: `value` (the formula or the block reads the value: a result, a derived value, an option's or an assessment's condition,
 * a signal's level, share, spike, rows, span, growth and spikes, a combined signal's sources, a block's reference), `sampling` (a signal's step),
 * `emits` (a decision's pick decides that a signal exists) or `guard` (a signal's or a block's `when`/`unless` decides whether it is drawn). What a
 * thing reaches by value edges alone it reaches by value; what it reaches only through the others it reaches as a related thing, and says how (`via`).
 *
 *   import { impactOf } from './impact.mjs';
 *   impactOf(ws, decl, signals, { titleOf, drawn, isView })
 *     -> { impact: { inputs: [{ name, label, configuration, signals, derived, views, reaches }], decisions: [{ name, label, signals, derived, views,
 *                    reaches }], counts: { inputs, math, decisions, signals, derived, views, reaching } },
 *          reachedBy: Map<block instance, { tokens: string[], drivers: { name, label, kind, depth, via, via-word, related }[] }>,
 *          drawnBy: Map<block instance, string[]> }
 *        each list a record per item ({ name, label, kind, via, via-word, related }); reaches: the input reaches a signal and a view (by any edge, so
 *        the design's rule and the tokens that light views are what they were). drawnBy gives each view the values it draws itself, as nodes
 *        (derived:availability, signal:cpu, math:pods, decision:compute, input:stores), for the bases it lists. A view is a block drawn now whose type
 *        says so (isView: its parts carry data-ws-impact); reachedBy gives each view the controls that reach it (tokens: an input's name, or
 *        choose-<decision>, which the block carries as data so the runtime lights what a change reaches) and its drivers (the same, with their labels
 *        and kinds, the most direct first: a tooltip's key situations and configurations)
 */
const NAME = /\{([a-z][a-z0-9-]*)\}/g;
const REF = /@(inputs|control|math|facts|decisions|signals|derived)\/([a-z][a-z0-9-]*)/g;
const STATS = ['now', 'min', 'max', 'mean', 'p95', 'sum', 'change', 'change-share'];
/** What a record says of its thing beside its icon, every field declared (absent is nothing). */
const DETAILS = ['value', 'unit', 'about', 'formula', 'pick', 'kind-word', 'role', 'because', 'selected-because', 'basis-word', 'chosen', 'suggested', 'p95', 'mean', 'max', 'emitted'];
/** A record built by the layer, every field declared. @param {Record<string, any>} fields */
const record = (fields) => { const r = { ...fields }; Object.defineProperty(r, '__fields', { value: new Set(Object.keys(fields)), enumerable: false }); return r; };

/**
 * @param {any} ws the workspace, its situation laid under it
 * @param {Record<string, any>} decl the signals as declared, the catalog's words laid under each (scripts/render.mjs)
 * @param {Record<string, any>} signals the signals as generated; one the configuration does not emit is undefined
 * @param {{ titleOf: (inst: any) => string, drawn: (inst: any) => boolean, isView: (inst: any) => boolean, iconOf: (kind: string, key: any) => { glyph?: string, mark?: string, picture?: string }, detailsOf: (kind: string, key: any) => Record<string, any>, anchorOf: (kind: string, key: any) => string | undefined, viaWord?: (via: string) => string | undefined }} o
 *   a view's title in words, whether a block is drawn now, whether its type is a view, the icon of a thing (an input, a result, a decision's pick,
 *   a signal, a derived value, a view's instance: its glyph, its product mark, its painted tile, so every record carries its icon as a guide), and
 *   what the thing indicates now (its value and unit, its words, its basis, its formula, a decision's pick, kind, role and reasons, a signal's p95, mean
 *   and peak and what emits it), so an icon's popup says it at full fidelity; and viaWord, the words a kind of edge is told in (optional); and a view's anchor on the page (its id), so an icon links to its component:
 *   a control or a decision where a block type says it stands them (anchors), a view at its own id, a result, a derived value or a signal at the first
 *   view that draws it
 */
export function impactOf(ws, decl, signals, o) {
  const inputs = ws.inputs ?? {}, math = ws.math ?? {}, decisions = ws.decisions ?? {}, derived = ws.derived ?? {};
  const live = (/** @type {string} */ n) => n in decl && signals[n] !== undefined;
  /** Every edge, each with the kinds it was added with: from -> to -> kinds, in the order added. @type {Map<string, Map<string, Set<string>>>} */
  const out = new Map();
  const edge = (/** @type {string} */ from, /** @type {string} */ to, /** @type {string} */ kind = 'value') => {
    if (from === to) return;
    if (!out.has(from)) out.set(from, new Map());
    const tos = /** @type {Map<string, Set<string>>} */ (out.get(from));
    if (!tos.has(to)) tos.set(to, new Set());
    /** @type {Set<string>} */ (tos.get(to)).add(kind);
  };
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
  /** The names a formula names become edges of a kind into `to`; `skip` are names that stand for something else there (a combined signal's aliases). */
  const formulaOf = (/** @type {string} */ to, /** @type {string} */ kind, /** @type {string[]} */ skip, /** @type {unknown[]} */ fs) => { for (const f of fs) if (typeof f === 'string') for (const m of f.matchAll(NAME)) { if (skip.includes(m[1])) continue; const n = nodeOf(m[1]); if (n) edge(n, to, kind); } };
  const formulas = (/** @type {string} */ to, /** @type {unknown[]} */ ...fs) => formulaOf(to, 'value', [], fs);
  for (const [n, m] of Object.entries(/** @type {Record<string, any>} */ (math))) formulas(`math:${n}`, m.is);
  for (const [n, d] of Object.entries(/** @type {Record<string, any>} */ (decisions))) {
    for (const x of d.options) formulas(`decision:${n}`, x.when);
    // What the assessment of any candidate holds its assumptions and thresholds to is read by the decision.
    for (const a of Object.values(/** @type {Record<string, any>} */ (d.assessment ?? {}))) formulas(`decision:${n}`, ...(a.assumes ?? []).map((/** @type {any} */ x) => x.holds), ...(a.reconsider ?? []).map((/** @type {any} */ x) => x.when));
  }
  for (const [n, s] of Object.entries(decl)) {
    if (!live(n)) continue;
    // A signal the run supplies follows from what sets the run (the simulation's params), not from its level, which stands only where no run does.
    if (signals[n].measure !== undefined) formulas(`signal:${n}`, ...Object.values(/** @type {Record<string, string>} */ (ws.simulation?.params ?? {})), s.rows, s.span);
    else formulas(`signal:${n}`, s.level, s['peak-share'], s['spike-to'], s.rows, s.span, s.growth, s.spikes);
    formulaOf(`signal:${n}`, 'sampling', [], [s.step]);
    formulaOf(`signal:${n}`, 'guard', [], [s.when]);
    // A combined signal reads its sources point by point; its aliases are not names of the workspace.
    for (const src of Object.values(/** @type {Record<string, string>} */ (s.from ?? {}))) edge(`signal:${src}`, `signal:${n}`);
    if (s.from) formulaOf(`signal:${n}`, 'value', Object.keys(s.from), [s.is]);
    if (s['emitted-by']) edge(`decision:${s['emitted-by']}`, `signal:${n}`, 'emits');
  }
  for (const [n, m] of Object.entries(/** @type {Record<string, any>} */ (derived))) formulas(`derived:${n}`, m.is);
  // The views: every block drawn on the page now whose type is a view, with every reference inside it that is not a view's of its own. A repeated
  // document (each) draws its members by references relative to each, which are left out; but a run over one of the layer's own whole lists
  // (@decisions, every decision; @controls, every control the panel draws) draws every member of it, so each member reaches the view.
  /** @type {string[]} */
  const views = [];
  /** @type {any[]} */
  const insts = [];
  /** @type {Map<any, string[]>} */
  const drawnBy = new Map();
  /** @type {Record<string, () => string[]>} */
  const wholes = {
    '@decisions': () => Object.keys(decisions).map((n) => `decision:${n}`),
    '@controls': () => Object.keys(inputs).filter((n) => inputs[n].placement !== 'inline').map((n) => `input:${n}`),
  };
  const refNode = (/** @type {string} */ kind, /** @type {string} */ name) => kind === 'inputs' || kind === 'control' ? `input:${name}` : kind === 'facts' ? (name in derived ? `derived:${name}` : `math:${name}`) : `${kind.replace(/s$/, '')}:${name}`;
  /** A value a view draws, by an edge of its kind; drawn values (not guards) are the view's own, for its bases. @param {string} node @param {string} view @param {boolean} guard */
  const draws = (node, view, guard) => {
    edge(node, view, guard ? 'guard' : 'value');
    if (!guard) { const inst = insts[Number(view.slice(5))], list = drawnBy.get(inst) ?? []; if (!list.includes(node)) list.push(node); drawnBy.set(inst, list); }
  };
  const walk = (/** @type {any} */ inst, /** @type {string | null} */ owner, /** @type {boolean} */ guarded = false) => {
    if (!inst || typeof inst !== 'object') return;
    if (Array.isArray(inst)) { for (const x of inst) walk(x, owner, guarded); return; }
    if ('each' in inst) { const whole = typeof inst.each === 'string' ? wholes[inst.each] : undefined; if (owner && whole) for (const node of whole()) draws(node, owner, guarded); return; }
    let mine = owner;
    if (typeof inst.block === 'string') {
      if (!o.drawn(inst)) return;
      if (o.isView(inst)) { mine = `view:${views.length}`; views.push(o.titleOf(inst)); insts.push(inst); }
    }
    // A block's `when` and `unless` decide whether it is drawn; every other reference in it is a value it draws.
    const isBlock = typeof inst.block === 'string';
    for (const [k, v] of Object.entries(inst)) {
      const guard = guarded || (isBlock && (k === 'when' || k === 'unless'));
      if (typeof v === 'string') {
        if (!mine) continue;
        for (const m of v.matchAll(REF)) draws(refNode(m[1], m[2]), mine, guard);
      } else walk(v, mine, guard);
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
  const firstView = (from) => { const seen = new Set([from]), queue = [from]; while (queue.length) { const n = /** @type {string} */ (queue.shift()); if (n.startsWith('view:')) return insts[Number(n.slice(5))]; for (const to of out.get(n)?.keys() ?? []) if (!seen.has(to)) { seen.add(to); queue.push(to); } } return undefined; };
  /** Where a thing's component stands on the page. @param {string} kind @param {any} key */
  const anchorOf = (kind, key) => { if (kind === 'input' || kind === 'decision' || kind === 'view') return o.anchorOf(kind, key); const v = firstView(`${kind}:${key}`); return v ? o.anchorOf('view', v) : undefined; };
  const icons = (kind, key) => { const i = o.iconOf(kind, key) ?? {}, d = o.detailsOf(kind, key) ?? {}; return { glyph: i.glyph, mark: i.mark, picture: i.picture, anchor: anchorOf(kind, key), ...Object.fromEntries(DETAILS.map((k) => [k, d[k]])) }; };
  /** @type {Map<any, { tokens: string[], drivers: any[] }>} */
  const reachedBy = new Map();
  /**
   * Everything a node reaches, by kind; on every view it reaches, the control's token and the control as a driver, with how many steps away it is.
   * What it reaches by value edges alone it reaches by value (`via` is `value`); the rest it reaches as a related thing, and `via` is the kind of the
   * first other edge on the way there (sampling, emits, guard). Reaching is by any edge, as it always was.
   * @param {string} from @param {string} token @param {string} kind @param {string} label
   */
  const reach = (from, token, kind, label) => {
    /** The nodes a walk from `from` finds by edges `ok` allows, nearest first, each with its steps and the kinds of the edge that found it. @param {(kinds: Set<string>) => boolean} ok */
    const walkFrom = (ok) => {
      /** @type {Map<string, { depth: number, kinds: Set<string>, parent: string }>} */
      const found = new Map([[from, { depth: 0, kinds: new Set(), parent: from }]]);
      const queue = [from];
      while (queue.length) { const n = /** @type {string} */ (queue.shift()), d = /** @type {{ depth: number }} */ (found.get(n)).depth; for (const [to, kinds] of out.get(n) ?? []) if (!found.has(to) && ok(kinds)) { found.set(to, { depth: d + 1, kinds, parent: n }); queue.push(to); } }
      found.delete(from);
      return found;
    };
    const byValue = walkFrom((kinds) => kinds.has('value')), any = walkFrom(() => true);
    /** @type {Map<string, string>} */
    const viaOf = new Map();
    // Nodes in the order the full walk found them, so a parent's way is known before its child's.
    for (const [n, f] of any) viaOf.set(n, byValue.has(n) ? 'value' : (() => { const up = f.parent === from ? 'value' : viaOf.get(f.parent) ?? 'value'; return up !== 'value' ? up : [...f.kinds].find((k) => k !== 'value') ?? 'value'; })());
    const reached = (/** @type {string} */ n) => { const via = viaOf.get(n) ?? 'value'; return { via, 'via-word': o.viaWord?.(via), related: via !== 'value' }; };
    const of = (/** @type {string} */ k) => [...any.keys()].filter((n) => n.startsWith(`${k}:`)).map((n) => { const name = n.split(':')[1]; return record({ name, label: labelOf(n), kind: k, ...icons(k, k === 'view' ? insts[Number(name)] : name), ...reached(n) }); });
    for (const v of of('view')) {
      const inst = insts[Number(v.name)];
      if (!reachedBy.has(inst)) reachedBy.set(inst, { tokens: [], drivers: [] });
      const r = /** @type {{ tokens: string[], drivers: any[] }} */ (reachedBy.get(inst));
      r.tokens.push(token);
      r.drivers.push(record({ name: token, label, kind, depth: any.get(`view:${v.name}`)?.depth ?? 0, ...icons(from.split(':')[0], from.split(':')[1]), ...reached(`view:${v.name}`) }));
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
  return { impact: record({ inputs: rows, decisions: drows, counts }), reachedBy, drawnBy };
}
