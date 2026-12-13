// @ts-check
/**
 * Code written as SEJ by rule: the writer the reading hands its tree to. A file is parsed into its syntax tree (the reading's acorn), its
 * boundary is found by the boundary rules (data/mechanics.json `writes.boundary`: what becomes the module's state, its ports and the ports
 * it hands out), and every entry is run over the tree: each statement in order, each expression written by the rule that matches its node
 * (`writes.rules`, each an SEJ template over the node's parts, read at the authority's revision), each call of something only a host may do
 * lifted into a step that calls that host provider, each call of what the caller handed in raised at its port, each method the code calls
 * on itself run in place. What a branch, an early return or a throw decides becomes the `when` of what follows; a loop becomes `iterate`
 * and a for-of `fold`, over the values each changes. Nothing here names a file, a construct of one file, a mechanic or an operator: those
 * are the rules'.
 *
 * Two boundaries. A class is a machine: its fields one state document, its constructor the load port, each method a port. A module with no
 * class draws: its view is the function it exports that draws into its first parameter (the region). An element is a value with parts (its
 * members, the properties the code sets) that the view's tree is made from at the end; a listener that only hands a port its data is bound
 * to that port; a listener that changes what its function made is an event that function's instance keeps, by where it was made, and the
 * view replays every event its instances heard each time it is drawn, so nothing about the page is kept but what was heard.
 *
 * A project is read the same way, from its entry file (o.files, o.entry). An import of a file beside it is followed: what it exports runs in
 * place where it's called, each form credited to its own file. An import of a package is a dependency: a call of one of its operations that
 * the project's bindings know (o.operations) becomes a step that requires that provider, and any other stays a hole at its call. A class that
 * draws itself (a method that fills its first parameter, the region) is a machine whose view is that method, its listeners its own ports.
 * What the person asked for declares the outcomes (o.outcomes). The project's text is only ever parsed, never run.
 *
 * A node no rule writes and the engine can't run is a hole, listed for the model with where it stands. The model's share is passed in: the
 * names of the outcomes (o.names), and the failures the code met only by crashing (o.failures), each a check made of what rules write.
 *
 *   import { writeModule } from './writer.js';
 *   writeModule(text, M, { id, n, names, failures, files, entry, operations, outcomes }) → { shape, app, sources, trace, holes, imports }
 *     shape    the original's shape: a machine's class, its state, its constructor's parameters, what each thrown message is; a view's
 *              function, its region, its parameters and the callbacks it hands out
 *     app      the kernel's app: its first state, its views and its ports, each with its source, given, commit and what it raises
 *     sources  every source, by id
 *     trace    by source: every form it holds, each with the rule that wrote it (by, rule, line) or the plain read
 *     holes    what the rules left: [{ source, line, node, text }], in a project with its file
 *     imports  a project's imports, each with what it is: a file of the project, or a package and the operations called on it
 */
import { parse } from '../vendor/acorn/acorn.mjs';

const FUNCTIONS = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);

// ------------------------------------------------------------------ SEJ, put together

/** @param {string} path @param {string} [from] */
const P = (path, from) => (from ? { op: 'path', from, path } : { op: 'path', path });
/** @param {any} a @param {any} b */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** @param {any} c @param {any} a @param {any} b */
const ifx = (c, a, b) => (c === true ? a : c === false ? b : same(a, b) ? a : { op: 'if', when: c, then: a, else: b });
/** @param {any} a @param {any} b */
const and = (a, b) => (a === true ? b : b === true ? a : a === false || b === false ? false : same(a, b) ? a : ifx(a, b, false));
/** @param {any} a @param {any} b */
const or = (a, b) => (a === false ? b : b === false ? a : a === true || b === true ? true : ifx(a, true, b));
/** @param {any} a */
const not = (a) => (a === true ? false : a === false ? true : a?.op === 'if' && a.then === false && a.else === true ? a.when : ifx(a, false, true));
/** A value as SEJ: a raw scalar stays as it is, anything else is a literal. @param {any} v */
const lit = (v) => (v === null || typeof v !== 'object' ? v : { op: 'literal', value: v });
/** Nothing, as JSON holds it: null. @param {any} e */
const isNull = (e) => ({ op: 'equals', left: { op: 'type', value: e }, right: 'null' });
const EMPTY = { op: 'literal', value: [] };

/** A failure's id until the model names it: its message in capitals, each word joined by an underscore. @param {string} m */
const failureId = (m) => String(m).toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
/** A name as the kernel's ids write it: renderDetail → render-detail. @param {string} x */
const kebab = (x) => x.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
/** An outcome taken whenever it is reached, as the SEJ source contract writes every outcome's when: an expression. */
const always = () => ({ op: 'literal', value: true });
/** @param {any} n @param {string} p */
const at = (n, p) => (p ? String(p).split('.').reduce((x, k) => (x == null ? x : x[k]), n) : n);
/** The dotted name of a callee or member chain: JSON.stringify, this.clear; '' where a link isn't a plain name. @param {any} n @returns {string} */
function dotted(n) {
  if (!n) return '';
  if (n.type === 'Identifier') return n.name;
  if (n.type === 'ThisExpression') return 'this';
  if (n.type === 'MemberExpression' && !n.computed) { const o = dotted(n.object); return o ? `${o}.${n.property.name}` : ''; }
  return '';
}
/** The name a target reaches through its members: more.hidden → more. @param {any} n @returns {string | null} */
const rootOf = (n) => (!n ? null : n.type === 'Identifier' ? n.name : n.type === 'MemberExpression' ? rootOf(n.object) : n.type === 'ChainExpression' ? rootOf(n.expression) : null);
/** The binding names a pattern declares. @param {any} p @returns {string[]} */
function namesOf(p) {
  if (!p) return [];
  if (p.type === 'Identifier') return [p.name];
  if (p.type === 'AssignmentPattern') return namesOf(p.left);
  if (p.type === 'RestElement') return namesOf(p.argument);
  if (p.type === 'ArrayPattern') return p.elements.flatMap(namesOf);
  if (p.type === 'ObjectPattern') return p.properties.flatMap((/** @type {any} */ q) => namesOf(q.type === 'RestElement' ? q : q.value));
  return [];
}
/** What a parameter is called in what a call hands: its name, or its place where it has none of its own. @param {any} p @param {number} i */
const paramName = (p, i) => (p.type === 'Identifier' ? p.name : p.type === 'AssignmentPattern' && p.left.type === 'Identifier' ? p.left.name : `arg${i}`);
/** Every node under one, itself first. @param {any} n @param {(n: any) => boolean | void} f */
function walk(n, f) {
  if (!n || typeof n.type !== 'string') return;
  if (f(n) === false) return;
  for (const k of Object.keys(n)) {
    if (k === 'loc' || k === 'start' || k === 'end') continue;
    const v = n[k];
    if (Array.isArray(v)) for (const c of v) walk(c, f);
    else if (v && typeof v.type === 'string') walk(v, f);
  }
}

/** The rules that write, as they stand at revision n: each rule's last revision at or before n. @param {any} M @param {number} n */
export function writesAt(M, n) {
  return M.writes.rules.flatMap((/** @type {any} */ r) => {
    if ((r.since ?? 1) > n) return [];
    const rev = (r.revisions ?? []).filter((/** @type {any} */ x) => x.n <= n).at(-1);
    return [rev ? { ...r, sej: rev.sej, n: rev.n } : { ...r, n: r.since ?? 1 }];
  });
}

/**
 * @param {string} text  the file's text
 * @param {any} M        data/mechanics.json
 * @param {{ id: string, n?: number, names?: Record<string, string>, failures?: any[], files?: Record<string, string>, entry?: string, operations?: any[], outcomes?: any[] }} o
 */
export function writeModule(text, M, o) {
  const tree = (/** @type {string} */ t, /** @type {string} */ file) => { try { return /** @type {any} */ (parse(t, o.files ? { ...M.parser.options, sourceFile: file } : M.parser.options)); } catch (e) { throw Object.assign(/** @type {any} */ (e), { file }); } };
  const ast = tree(text, o.entry ?? '');
  /** Where a node stands: its line, and in a project its file and its place in it. @param {any} n */
  const place = (n) => ({ line: n.loc.start.line, ...(o.files ? { file: n.loc.source, span: [n.start, n.end] } : {}) });
  const B = M.writes.boundary, rules = writesAt(M, o.n ?? M.writes.revisions.at(-1).n);
  const names = o.names ?? {};
  /** @type {Record<string, any>} */ const sources = {};
  /** @type {Record<string, any[]>} */ const trace = {};
  /** @type {any[]} */ const holes = [];
  /** @type {Record<string, any>} */ const ports = {};
  const textAt = (/** @type {any} */ n) => (o.files ? o.files[n.loc.source] ?? text : text);
  const excerpt = (/** @type {any} */ n) => textAt(n).slice(n.start, n.end).split('\n')[0].trim().slice(0, 96);
  let uid = 0, serial = 0, stateKey = '';

  // The boundary: the module's class (a machine) or the function it exports that draws (a view), by the boundary rules.
  const top = ast.body.map((/** @type {any} */ n) => (n.type === 'ExportNamedDeclaration' || n.type === 'ExportDefaultDeclaration' ? { node: n.declaration, exported: true } : { node: n, exported: false })).filter((/** @type {any} */ x) => x.node);
  const cls = top.find((/** @type {any} */ x) => x.exported && B.machine.node.includes(x.node.type))?.node ?? null;

  // What the code calls: a parameter called (by its name, or as this.<name> once the constructor keeps it) is a function the caller hands.
  /** @type {Set<string>} */ const called = new Set();
  walk(ast, (n) => { if (n.type === 'CallExpression') { const d = dotted(n.callee); if (d) called.add(d.replace(/^this\./, '')); } });

  // ---------------------------------------------------------------- values
  // x: an SEJ expression (kind: what a rule says it gives); fn: a function and the scope it closes over; out: a port the module hands out;
  // self: the instance; obj: an object of values (one that holds functions); el: an element; list: a list the code adds to; seq: the members
  // of either, each where it was added; event: what a listener is handed; hole: what no rule writes.
  /** @typedef {{ k: 'x', e: any, kind?: string } | { k: 'fn', node: any, env: Scope, name?: string, method?: string } | { k: 'out', port: string } | { k: 'self' } | { k: 'obj', fields: Map<string, any> } | { k: 'el', id: string } | { k: 'list', id: string } | { k: 'seq', parts: any[] } | { k: 'event' } | { k: 'hole' }} Val */
  /** @param {any} e @returns {Val} */
  const X = (e) => ({ k: 'x', e });
  const HOLE = /** @type {Val} */ ({ k: 'hole' });

  // ---------------------------------------------------------------- places
  // Every write to a place (a binding, an instance's field, an element's members or property) is journaled, so a body run once to see what
  // it changes can be put back exactly; a scope, an element and a list each know when they were made, so what a body made is its own.
  /** @type {[Map<any, any>, any, boolean, any][]} */ const journal = [];
  /** @param {Map<any, any>} m @param {any} k @param {any} v */
  const put = (m, k, v) => { journal.push([m, k, m.has(k), m.get(k)]); m.set(k, v); };
  const markNow = () => ({ j: journal.length, t: serial });
  /** @param {{ j: number }} m */
  const rollback = (m) => { while (journal.length > m.j) { const [map, k, had, old] = /** @type {any} */ (journal.pop()); if (had) map.set(k, old); else map.delete(k); } };
  /** @typedef {{ vars: Map<string, Val>, parent: Scope | null, born: number }} Scope */
  /** @type {WeakMap<Map<string, Val>, Scope>} */ const scopes = new WeakMap();
  /** @param {Scope | null} parent @returns {Scope} */
  const scope = (parent) => { const sc = { vars: new Map(), parent, born: ++serial }; scopes.set(sc.vars, sc); return sc; };
  /** @param {Scope} sc @param {string} name */
  const holder = (sc, name) => { for (let x = /** @type {Scope | null} */ (sc); x; x = x.parent) if (x.vars.has(name)) return x; return null; };
  const moduleScope = scope(null);
  /** @type {any[]} a project's imports, as the reading follows them */ const imports = [];
  if (o.files) link(ast, o.entry ?? '', moduleScope, new Map());
  /**
   * A file's imports followed and its own functions bound in its scope: an import of a project's file binds what that file exports, read in
   * its own scope, and an import of a package binds a dependency, told by the operations the code calls on it.
   * @param {any} tree0 @param {string} file @param {Scope} into @param {Map<string, Scope>} read0 each file already read
   */
  function link(tree0, file, into, read0) {
    read0.set(file, into);
    for (const n of tree0.body) {
      const d = n.type === 'ExportNamedDeclaration' ? n.declaration : n;
      if (d?.type === 'FunctionDeclaration') into.vars.set(d.id.name, /** @type {any} */ ({ k: 'fn', node: d, env: into, name: d.id.name }));
    }
    for (const n of tree0.body) {
      if (n.type !== 'ImportDeclaration') continue;
      const from = String(n.source.value), local = from.startsWith('.');
      const at0 = local ? [...file.split('/').slice(0, -1), ...from.split('/')].reduce((/** @type {string[]} */ a, x) => (x === '..' ? a.slice(0, -1) : x === '.' ? a : [...a, x]), []).join('/') : null;
      const one = { file, line: n.loc.start.line, from, names: n.specifiers.map((/** @type {any} */ x) => x.local.name), ...(at0 ? { to: at0, missing: !(at0 in /** @type {any} */ (o.files)) } : { calls: /** @type {any[]} */ ([]) }) };
      imports.push(one);
      if (at0) {
        const t = /** @type {any} */ (o.files)[at0];
        if (t === undefined) continue;
        let sc = read0.get(at0);
        if (!sc) { sc = scope(null); link(tree(t, at0), at0, sc, read0); }
        for (const x of n.specifiers) { const v = sc.vars.get(x.imported?.name ?? x.local.name); if (v) into.vars.set(x.local.name, v); }
      } else for (const x of n.specifiers) into.vars.set(x.local.name, /** @type {any} */ ({ k: 'dep', of: one, name: x.imported?.name ?? x.local.name, path: '' }));
    }
  }
  /** @type {Map<string, { tag: any, attrs: [string, any][], line: number }>} each element's tag and the attributes it was made with */
  const elements = new Map();
  /** @type {Map<string, number>} when each element and list was made */
  const born = new Map();
  /** @type {Map<string, string>} the name each element and list was first bound to, for the names a round carries */
  const labels = new Map();

  /**
   * One source being written: its steps (or, inside a value that repeats, the bindings it keeps), what it raises, its failures, the
   * instance's fields and the page's parts as they stand, and whether it has thrown.
   * @typedef {{ id: string, steps: any[], raises: any[], failures: any[], self: Map<string, Val>, fns: Map<string, Val>, heap: Map<string, any>, thrown: any, count: Record<string, number>, forms: any[], loops: number, inline: boolean, listening: any }} Ctx
   * @typedef {{ live: any, ret: any, owns: any, pc0?: any }} Frame
   * @typedef {{ pc: any, frame: Frame, ctx: Ctx, sc: Scope, inst: any }} S
   */
  /** A value kept as a step of the source (inside a value that repeats, a binding of it), read by name after. @param {S} s @param {string} base @param {any} expression @param {number} [k] @returns {(p?: string) => any} */
  const keep = (s, base, expression, k) => {
    const c = s.ctx;
    // A step's name is the code's own name in kebab case, as the SEJ source contract names every step.
    base = kebab(base);
    if (c.inline) { const name = `$${base}${++uid}`; c.steps.push({ name, expression }); return (p = '') => P(p, name); }
    const name = `${base}-${k ?? (c.count[base] = (c.count[base] ?? 0) + 1)}`;
    c.steps.push({ name, expression });
    claim(c, name);
    return (p = '') => P(p ? `${name}.${p}` : name);
  };
  /** Every form marked since the last claim, credited to the part it lands in: a step by its name, a named transformation, an outcome. @param {Ctx} c @param {string} at */
  const claim = (c, at) => { for (const f of c.forms) if (f.at === undefined) f.at = at; };
  /** An inline value with the bindings it kept, in order. @param {Ctx} ctx @param {any} e */
  const wrap = (ctx, e) => (ctx.steps.length ? { op: 'let', bindings: Object.fromEntries(ctx.steps.map((x) => [x.name, x.expression])), value: e } : e);
  /** A condition kept as a step of its own where it is more than a name, so what it decides is written once and read by name. @param {S} s @param {any} c */
  const keepWhen = (s, c) => {
    const simple = (/** @type {any} */ x) => x === true || x === false || (x?.op === 'path' && Object.keys(x).length <= 3);
    if (simple(c) || (c?.op === 'if' && simple(c.when) && c.then === false && c.else === true)) return c;
    return keep(s, 'when', c)();
  };
  /** A value read as it stands, that needs no step of its own: a scalar, a literal, a name. @param {any} e */
  const plain = (e) => e === null || typeof e !== 'object' || e.op === 'literal' || (e.op === 'path' && Object.keys(e).length <= 3);
  /** @param {S} s */
  const eff = (s) => and(and(s.pc, s.frame.live), not(s.ctx.thrown));
  /** A value as an expression: an element as the view node it stands as now, a list as its members. @param {Val} v @param {any} node @param {S} s @returns {any} */
  const toE = (v, node, s) => {
    if (v.k === 'x') return v.e;
    if (v.k === 'obj') return { op: 'object', fields: Object.fromEntries([...v.fields].map(([k, x]) => [k, toE(x, node, s)])) };
    if (v.k === 'seq') return seqE(v.parts, node, s);
    if (v.k === 'list') return seqE(s.ctx.heap.get(`${v.id}.items`)?.parts ?? [], node, s);
    if (v.k === 'el') return nodeOf(v.id, node, s);
    return hole(node, s);
  };
  /** Members, each where it was added: a list as it stands, or one worked out where any was added under a condition or as a list. @param {any[]} parts @param {any} node @param {S} s */
  const seqE = (parts, node, s) => (parts.every((p) => !p.spread && p.when === true)
    ? { op: 'array', items: parts.map((p) => toE(p.v, node, s)) }
    : { op: 'flat-map', from: { op: 'array', items: parts.map((p) => p.spread ?? ifx(p.when, { op: 'array', items: [toE(p.v, node, s)] }, EMPTY)) }, as: '$part', value: P('', '$part') });
  /** Parts added where c holds. @param {any[]} parts @param {any} c */
  const when = (parts, c) => (c === true ? parts : parts.map((p) => (p.spread ? { spread: ifx(c, p.spread, EMPTY) } : { when: and(c, p.when), v: p.v })));
  /** What a value adds when it is handed as members: a list's members as they stand, a list worked out, or the one value. @param {Val} v */
  const partsOf = (v, /** @type {S} */ s) => (v.k === 'list' ? [...(s.ctx.heap.get(`${v.id}.items`)?.parts ?? [])] : v.k === 'seq' ? [...v.parts] : v.k === 'x' ? [{ spread: v.e }] : [{ when: true, v }]);
  /** Text as the page shows it. @param {any} e */
  const textOf = (e) => (typeof e === 'string' || e?.op === 'format' ? e : { op: 'to-text', value: e });
  /** An element as the view node it stands as: its tag, its attributes (those it was made with, then each property the code set), its members, what it binds. @param {string} id @param {any} node @param {S} s */
  const nodeOf = (id, node, s) => {
    const el = /** @type {any} */ (elements.get(id)), heap = s.ctx.heap;
    const fields = Object.fromEntries(el.attrs);
    /** @type {any[]} */ const set = [];
    for (const [k, v] of heap) {
      if (!k.startsWith(`${id}.prop.`)) continue;
      const p = k.slice(id.length + 6), r = p.startsWith('@') ? { attr: p.slice(1), kind: 'text' } : B.view.reflects[p], e = toE(v, node, s);
      if (r.kind === 'boolean') { if (e !== null && e !== false) set.push(ifx(e, { op: 'object', fields: { [r.attr]: '' } }, { op: 'object', fields: {} })); }
      else if (r.kind === 'text') set.push({ op: 'object', fields: { [r.attr]: e } });
    }
    const attrs = set.length ? { op: 'merge', values: [{ op: 'object', fields }, ...set] } : { op: 'object', fields };
    const on = heap.get(`${id}.on`) ?? [];
    return { op: 'object', fields: { tag: el.tag, attrs, children: seqE(heap.get(`${id}.kids`)?.parts ?? [], node, s), ...(on.length ? { on: { op: 'object', fields: Object.fromEntries(on.map((/** @type {any} */ b) => [b.event, b.binding])) } } : {}) } };
  };
  /** A node no rule writes: listed for the model, and written as null so the rest can be read. @param {any} node @param {S} s */
  const hole = (node, s) => { if (!holes.some((h) => h.start === node.start && h.source === s.ctx.id)) holes.push({ source: s.ctx.id, ...place(node), node: node.type, text: excerpt(node), start: node.start }); return null; };
  /** @param {S} s @param {string} form @param {any} r @param {any} node */
  const mark = (s, form, r, node) => s.ctx.forms.push({ form, by: r && r.of !== 'read' ? 'rule' : 'read', of: r?.of ?? null, rule: r?.id ?? null, n: r?.n ?? null, ...place(node), ...(s.ctx.listening?.port ? { via: s.ctx.listening.port } : {}) });
  /** What the boundary itself writes (an instance's replay, the draw, a listener's port), traced to the view boundary. */
  const VIEW = { id: 'boundary.view', of: 'draws', n: 1 };

  /** null or undefined, as code writes nothing. @param {any} x */
  const nothing = (x) => (x?.type === 'Literal' && x.value === null && x.raw === 'null') || (x?.type === 'Identifier' && x.name === 'undefined');
  /**
   * The rule that writes a node. kind answers what a method's receiver is (an element, a list, a keyed list): a rule for one kind only
   * matches it; undefined, as a look over the tree asks, matches any.
   * @param {any} n @param {(() => string) | null} [kind]
   */
  const ruleFor = (n, kind) => rules.find((/** @type {any} */ r) => {
    if (!r.node.includes(n.type)) return false;
    if (r.operator && !r.operator.includes(n.operator)) return false;
    if (r.prefix !== undefined && n.prefix !== r.prefix) return false;
    if (r.computed !== undefined && !!n.computed !== r.computed) return false;
    if (r.property && (n.computed || !r.property.includes(n.property?.name))) return false;
    if (r.new && !(n.callee?.type === 'Identifier' && r.new.includes(n.callee.name))) return false;
    if (r.first && !r.first.includes(n.arguments?.[0]?.type)) return false;
    if (r.args !== undefined && n.arguments?.length !== r.args) return false;
    if (r.nothing && !nothing(n[r.nothing])) return false;
    if (r.index && !(n.property?.type === 'Literal' && r.index.includes(typeof n.property.value))) return false;
    if (r.callee) {
      const c = n.callee, full = dotted(c), method = c?.type === 'MemberExpression' && !c.computed ? c.property.name : null;
      if (!r.callee.some((/** @type {string} */ x) => (x.startsWith('.') ? method === x.slice(1) && (!full.startsWith('this.') || full.split('.').length > 2) : full === x))) return false;
    }
    if (r.on && kind !== undefined && (!kind || kind() !== r.on)) return false;
    return true;
  });

  /**
   * A template filled from a node: each `$` a part written (once, however often it is named), `$value` a part as it stands, `$as`/`$body`
   * a function's parameter and body, `$fresh` a name of its own. @param {any} t @param {any} node @param {S} s @param {Map<string, any>} bound @returns {any}
   */
  const fill = (t, node, s, bound) => {
    if (Array.isArray(t)) return t.map((x) => fill(x, node, s, bound));
    if (!t || typeof t !== 'object') return t;
    // Each part is written once, however often the template names it: a part that changes something (i++) changes it once.
    if ('$' in t) { const key = `$:${t.$}`; if (!bound.has(key)) bound.set(key, toE(bound.get(`$val:${t.$}`) ?? ev(at(node, t.$), s), node, s)); return bound.get(key); }
    if ('$value' in t) return lit(at(node, t.$value));
    if ('$fresh' in t) { const key = `$fresh:${t.$fresh}`; if (!bound.has(key)) bound.set(key, `$${t.$fresh}${++uid}`); return bound.get(key); }
    if ('$as' in t) { if (!bound.has(t.$as)) bound.set(t.$as, `$${++uid}`); return bound.get(t.$as); }
    if ('$body' in t) {
      const fn = at(node, t.$body);
      if (!fn || !FUNCTIONS.has(fn.type)) return hole(node, s);
      if (!bound.has(t.$body)) bound.set(t.$body, `$${++uid}`);
      const name = /** @type {string} */ (bound.get(t.$body)), sc = scope(s.sc);
      for (const [i, p] of fn.params.entries()) for (const x of namesOf(p)) sc.vars.set(x, X(i === 0 ? P('', name) : P('', `${name}Index`)));
      return fn.body.type === 'BlockStatement' ? hole(fn, s) : toE(ev(fn.body, { ...s, sc }), fn, s);
    }
    if ('$port' in t) return portOf(at(node, t.$port), s);
    if ('$fields' in t) return Object.fromEntries(at(node, t.$fields).map((/** @type {any} */ p) => (p.type === 'Property' && !p.computed ? [p.key.name ?? String(p.key.value), toE(ev(p.value, s), p, s)] : [`$${++uid}`, hole(p, s)])));
    if ('$items' in t) return at(node, t.$items).map((/** @type {any} */ x) => toE(ev(x, s), x, s));
    if ('$quasis' in t) return node.quasis.map((/** @type {any} */ q, /** @type {number} */ i) => q.value.cooked + (i < node.expressions.length ? `{${i}}` : '')).join('');
    if ('$values' in t) return Object.fromEntries(node.expressions.map((/** @type {any} */ x, /** @type {number} */ i) => [String(i), toE(ev(x, s), x, s)]));
    return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, fill(v, node, s, bound)]));
  };

  /** The port a function handed to a host raises: the method of this instance it calls. @param {any} fn @param {S} s */
  const portOf = (fn, s) => {
    const v = ev(fn, s);
    const body = v.k === 'fn' ? (v.node.body.type === 'BlockStatement' && v.node.body.body.length === 1 ? v.node.body.body[0].expression : v.node.body) : null;
    const name = body?.type === 'CallExpression' && body.callee.type === 'MemberExpression' && body.callee.object.type === 'ThisExpression' ? body.callee.property.name : null;
    return name && methods.has(name) ? name : hole(fn, s);
  };

  /** A node written by its rule: a host call becomes a step, a directive changes the page or a list, anything else is an expression. @param {any} r @param {any} n @param {S} s @param {Map<string, any>} [pre] @returns {Val} */
  const byRule = (r, n, s, pre = new Map()) => {
    const t = r.sej;
    if (t.provider) {
      if (s.ctx.inline) { hole(n, s); return X(null); }
      const ctx = s.ctx, k = (ctx.count[r.id] = (ctx.count[r.id] ?? 0) + 1), name = `${r.id}-${k}`;
      const when = eff(s);
      ctx.steps.push({ name, provider: t.provider, ...(when === true ? {} : { when }), expression: fill(t.request, n, s, pre) });
      mark(s, `provider:${t.provider}`, r, n);
      claim(ctx, name);
      return X(t.answer ? P(`${name}.${t.answer}`) : P(name));
    }
    const recv = () => pre.get('$val:callee.object') ?? ev(n.callee.object, s);
    if (t.$assign) { assignAll(at(n, t.$assign.to), at(n, t.$assign.from), s); mark(s, 'op:merge', r, n); return X(null); }
    if (t.$member) { const obj = ev(at(n, t.$member.object), s); mark(s, 'op:path', r, n); return obj.k === 'x' || obj.k === 'list' ? X(member(toE(obj, n, s), String(at(n, t.$member.key)))) : (hole(n, s), HOLE); }
    if (t.$element) return element(t.$element, n, s, r);
    if (t.$list) return list(t.$list, n, s, r);
    if (t.$append || t.$replace || t.$push) return add(t.$append ?? t.$replace ?? t.$push, recv(), n, s, r, t.$replace ? 'replace' : t.$push ? 'items' : 'kids');
    if (t.$listen) { const to = recv(), type = at(n, t.$listen.event); if (to.k !== 'el' || type?.type !== 'Literal') { hole(n, s); return X(null); } listen(to, type.value, ev(at(n, t.$listen.fn), s), n, s, r); return X(null); }
    if (t.$attribute) {
      // An attribute set by name, kept with the element as a property of it is.
      const el = recv(), name = at(n, t.$attribute.name), c = eff(s);
      if (el.k !== 'el' || name?.type !== 'Literal') { hole(n, s); return X(null); }
      const key = `${el.id}.prop.@${name.value}`, v = textOf(toE(ev(at(n, t.$attribute.value), s), n, s));
      put(s.ctx.heap, key, X(c === true ? v : ifx(c, v, toE(s.ctx.heap.get(key) ?? X(null), n, s))));
      mark(s, 'draw:property', r, n);
      return X(null);
    }
    if (t.$prevent) { if (s.ctx.listening) s.ctx.listening.prevent = true; mark(s, 'draw:prevent', r, n); return X(null); }
    const e = fill(t, n, s, pre);
    for (const op of opsOf(t)) mark(s, `op:${op}`, r, n);
    return r.gives ? { k: 'x', e, kind: r.gives } : X(e);
  };
  /** The operators a template writes. @param {any} t @returns {string[]} */
  const opsOf = (t) => (Array.isArray(t) ? t.flatMap(opsOf) : t && typeof t === 'object' ? [...(typeof t.op === 'string' ? [t.op] : []), ...Object.values(t).flatMap(opsOf)] : []);

  // ---------------------------------------------------------------- the page: elements, lists, listeners
  /** An element made: its tag, its attributes in order, its text and its members, and each listener it is made with. @param {any} d @param {any} n @param {S} s @param {any} r @returns {Val} */
  function element(d, n, s, r) {
    const tag = toE(ev(at(n, d.tag), s), n, s);
    const attrsNode = d.attributes ? at(n, d.attributes) : null;
    /** @type {[string, any][]} */ const attrs = [];
    /** @type {[string, any][]} */ const listens = [];
    let text = null;
    if (attrsNode && attrsNode.type !== 'ObjectExpression') hole(attrsNode, s);
    else for (const p of attrsNode?.properties ?? []) {
      const key = p.type === 'Property' && !p.computed ? p.key.name ?? String(p.key.value) : null;
      if (!key) { hole(p, s); continue; }
      if (key === d.text) text = toE(ev(p.value, s), p, s);
      else if (d.listeners && key.startsWith(d.listeners)) listens.push([key.slice(d.listeners.length), p.value]);
      else attrs.push([key, toE(ev(p.value, s), p, s)]);
    }
    const id = `e${++uid}`;
    elements.set(id, { tag, attrs, line: n.loc.start.line });
    born.set(id, ++serial);
    const kids = d.children ? at(n, d.children) : null;
    put(s.ctx.heap, `${id}.kids`, { k: 'seq', parts: [...(text === null ? [] : [{ when: true, v: X(textOf(text)) }]), ...(kids ? partsOf(ev(kids, s), s) : [])] });
    mark(s, 'draw:element', r, n);
    for (const [event, fn] of listens) listen({ k: 'el', id }, event, ev(fn, s), n, s, r);
    return { k: 'el', id };
  }
  /** A list made, that the code may add to: its members, each as it stands. @param {string} d @param {any} n @param {S} s @param {any} r @returns {Val} */
  function list(d, n, s, r) {
    const id = `l${++uid}`;
    born.set(id, ++serial);
    put(s.ctx.heap, `${id}.items`, { k: 'seq', parts: at(n, d).flatMap((/** @type {any} */ x) => (x?.type === 'SpreadElement' ? partsOf(ev(x.argument, s), s) : [{ when: true, v: x ? ev(x, s) : X(null) }])) });
    mark(s, 'op:array', r, n);
    return { k: 'list', id };
  }
  /** Members added to an element or a list, or an element's members replaced, where what led here holds. @param {any} d @param {Val} to @param {any} n @param {S} s @param {any} r @param {'kids' | 'items' | 'replace'} how */
  function add(d, to, n, s, r, how) {
    if (to.k !== (how === 'items' ? 'list' : 'el')) { hole(n, s); return X(null); }
    const c = eff(s), key = `${/** @type {any} */ (to).id}.${how === 'items' ? 'items' : 'kids'}`;
    const parts = at(n, d.items).flatMap((/** @type {any} */ a) => (a.type === 'SpreadElement' ? partsOf(ev(a.argument, s), s) : [{ when: true, v: ev(a, s) }]));
    const old = s.ctx.heap.get(key) ?? { k: 'seq', parts: [] };
    if (how !== 'replace') put(s.ctx.heap, key, { k: 'seq', parts: [...old.parts, ...when(parts, c)] });
    else put(s.ctx.heap, key, c === true ? { k: 'seq', parts } : { k: 'seq', parts: [{ spread: ifx(c, seqE(parts, n, s), seqE(old.parts, n, s)) }] });
    mark(s, how === 'replace' ? 'draw:replace' : how === 'items' ? 'op:push' : 'draw:append', r, n);
    return X(null);
  }
  /** A property of an element read: in its own listener, what the browser holds at the event; anywhere else, what the code set. @param {any} el @param {string} key @param {S} s */
  const readProp = (el, key, s) => {
    const l = s.ctx.listening;
    if (l && l.el === el.id) { if (!l.reads.includes(key)) l.reads.push(key); return X(P(`read.${key}`, l.entry)); }
    return s.ctx.heap.get(`${el.id}.prop.${key}`) ?? X(null);
  };
  /**
   * A listener bound to an element. Run once to see what it does: a listener that only hands a port its data is bound to that port; one
   * that changes what its function made is an event that function's instance keeps, by where it was made (the view replays it).
   * @param {any} el @param {string} event @param {Val} fn @param {any} n @param {S} s @param {any} r
   */
  function listen(el, event, fn, n, s, r) {
    if (fn.k !== 'fn') { hole(n, s); return; }
    const c = eff(s), seen = heard(el.id, fn, s);
    let binding, raised = /** @type {string} */ ('');
    if (!seen.changed.length && seen.raises.length === 1 && seen.raises[0].when === true && !seen.raises[0].list) {
      raised = seen.raises[0].port;
      binding = { op: 'object', fields: { port: raised, with: wrap(seen.ctx, seen.raises[0].with), ...(seen.prevent ? { prevent: true } : {}) } };
    } else {
      if (seen.raises.length) hole(n, s);
      const inst = s.inst, base = `${kebab(inst.fn)}-${labels.get(el.id) ?? elements.get(el.id)?.tag}-${event}`;
      let port = base;
      for (let i = 2; inst.listeners.some((/** @type {any} */ x) => x.port === port && x.fn !== fn); i++) port = `${base}-${i}`;
      inst.listeners.push({ port, fn, el: el.id, reads: seen.reads });
      heardPort(port, seen.reads, n);
      raised = port;
      binding = { op: 'object', fields: { port, with: { op: 'object', fields: { path: inst.path } }, ...(seen.reads.length ? { read: lit(seen.reads) } : {}), ...(seen.prevent ? { prevent: true } : {}) } };
    }
    const key = `${el.id}.on`;
    put(s.ctx.heap, key, [...(s.ctx.heap.get(key) ?? []), { event, binding: ifx(c, binding, null) }]);
    mark(s, 'draw:listen', r, n);
    // The port it raises, so a press can be traced to the line that listened for it.
    s.ctx.forms[s.ctx.forms.length - 1].port = raised;
  }
  /** What a listener does, run once and put back: what it changes, what it raises, which of its element's properties it reads, whether it stops the browser's own action. @param {string} el @param {any} fn @param {S} s */
  function heard(el, fn, s) {
    const m = markNow();
    const ctx = { ...s.ctx, steps: [], raises: [], failures: [], forms: [], count: { ...s.ctx.count }, inline: true, listening: { el, entry: '$event', reads: [], prevent: false } };
    run(fn.node, [{ k: 'event' }], { ...s, pc: true, frame: { live: true, ret: null, owns: null }, ctx }, fn.env);
    const changed = changedSince(m, s);
    rollback(m);
    return { changed, ctx, raises: ctx.raises, reads: ctx.listening.reads, prevent: ctx.listening.prevent };
  }

  // ---------------------------------------------------------------- what a body changes, carried round by round
  /**
   * Every place that stood before a mark and has changed since: a binding of a scope made before it, an instance's field, a member list or
   * a property of an element or list made before it. A member list that only grew carries only what was added (its tail).
   * @param {{ j: number, t: number }} m @param {S} s
   */
  function changedSince(m, s) {
    /** @type {Map<Map<any, any>, Map<any, { had: boolean, old: any }>>} */ const first = new Map();
    for (let i = m.j; i < journal.length; i++) {
      const [map, k, had, old] = journal[i];
      let f = first.get(map);
      if (!f) first.set(map, (f = new Map()));
      if (!f.has(k)) f.set(k, { had, old });
    }
    /** @type {any[]} */ const out = [];
    const taken = new Set();
    for (const [map, keys] of first) {
      const sc = scopes.get(map), where = map === s.ctx.self ? 'self' : map === s.ctx.heap ? 'heap' : sc ? 'var' : null;
      if (!where || (sc && sc.born > m.t)) continue;
      for (const [k, { had, old }] of keys) {
        const now = map.get(k);
        if (had && now === old) continue;
        const owner = where === 'heap' ? String(k).split('.')[0] : null;
        if (where === 'var' && !had) continue;
        if (owner && (born.get(owner) ?? 0) > m.t) continue;
        const kind = where !== 'heap' ? where : /\.(kids|items)$/.test(k) ? 'seq' : /\.prop\./.test(k) ? 'prop' : 'on';
        if (kind === 'on') continue;
        const base = kind === 'seq' ? labels.get(/** @type {string} */ (owner)) ?? String(k).replace(/\./g, '_') : kind === 'prop' ? `${labels.get(/** @type {string} */ (owner)) ?? owner}_${String(k).split('.').at(-1)}` : String(k).replace(/^#/, '_');
        let name = base;
        for (let i = 2; taken.has(name); i++) name = `${base}_${i}`;
        taken.add(name);
        const before = had ? old : where === 'self' ? X(P(`${stateKey}.${k}`)) : X(null);
        const tail = kind === 'seq' && had && now.parts.length >= old.parts.length && old.parts.every((/** @type {any} */ p, /** @type {number} */ i) => now.parts[i] === p);
        out.push({ map, key: k, kind, name, before, tail });
      }
    }
    return out;
  }
  /** What each carried place starts a round as. @param {any[]} changed @param {any} node @param {S} s */
  const initialOf = (changed, node, s) => Object.fromEntries(changed.map((c) => [c.name, c.kind === 'seq' ? (c.tail ? EMPTY : seqE(c.before.parts, node, s)) : toE(c.before, node, s)]));
  /** Each carried place bound to its member of what a round carries. @param {any[]} changed @param {string} acc */
  const bindCarried = (changed, acc) => { for (const c of changed) put(c.map, c.key, c.kind === 'seq' ? { k: 'seq', parts: c.tail ? [...c.before.parts, { spread: P(c.name, acc) }] : [{ spread: P(c.name, acc) }] } : X(P(c.name, acc))); };
  /** What each carried place stands as when a round ends. @param {any[]} changed @param {any} node @param {S} s */
  const roundOf = (changed, node, s) => Object.fromEntries(changed.map((c) => {
    const v = c.map.get(c.key);
    if (c.kind !== 'seq') return [c.name, toE(v ?? X(null), node, s)];
    if (!c.tail) return [c.name, seqE(v.parts, node, s)];
    const head = c.before.parts.length;
    return [c.name, c.before.parts.every((/** @type {any} */ p, /** @type {number} */ i) => v.parts[i] === p) ? seqE(v.parts.slice(head), node, s) : hole(node, s)];
  }));
  /** Each carried place read from what the rounds ended as. @param {any[]} changed @param {(p?: string) => any} ref */
  const afterOf = (changed, ref) => { for (const c of changed) put(c.map, c.key, c.kind === 'seq' ? { k: 'seq', parts: c.tail ? [...c.before.parts, { spread: ref(c.name) }] : [{ spread: ref(c.name) }] } : X(ref(c.name))); };

  // ---------------------------------------------------------------- expressions
  /** @param {any} n @param {S} s @returns {Val} */
  function ev(n, s) {
    if (!n) return X(null);
    switch (n.type) {
      case 'Identifier': {
        if (n.name === 'undefined') return X(null);
        const h = holder(s.sc, n.name);
        if (h) return /** @type {Val} */ (h.vars.get(n.name));
        const r = ruleFor(n, null);
        return r ? byRule(r, n, s) : (hole(n, s), HOLE);
      }
      case 'ThisExpression': return { k: 'self' };
      case 'ChainExpression': case 'ParenthesizedExpression': return ev(n.expression, s);
      case 'MemberExpression': {
        const r = ruleFor(n, null);
        if (r && n.computed) return byRule(r, n, s);
        const obj = ev(n.object, s), key = n.computed ? null : n.property.name;
        if (obj.k === 'self' && key) {
          if (getters.has(key)) return run(getters.get(key), [], s);
          if (s.ctx.self.has(key)) return /** @type {Val} */ (s.ctx.self.get(key));
          if (s.ctx.fns.has(key)) return /** @type {Val} */ (s.ctx.fns.get(key));
          if (methods.has(key)) return { k: 'fn', node: methods.get(key), env: moduleScope, method: key };
          return X(P(`${stateKey}.${key}`));
        }
        if (obj.k === 'obj' && key) return obj.fields.get(key) ?? X(null);
        if (/** @type {any} */ (obj).k === 'dep' && key) return /** @type {any} */ ({ .../** @type {any} */ (obj), path: /** @type {any} */ (obj).path ? `${/** @type {any} */ (obj).path}.${key}` : key });
        if (obj.k === 'el' && key && B.view?.reflects?.[key]) return readProp(obj, key, s);
        if (r) return byRule(r, n, s, new Map([['$val:object', obj]]));
        if (obj.k === 'x' && key) { mark(s, 'op:path', null, n); return X(member(obj.e, key)); }
        hole(n, s); return HOLE;
      }
      case 'CallExpression': {
        // A method's receiver is read once, and only where a rule asks what it is.
        const pre = new Map();
        const kind = n.callee.type === 'MemberExpression' && !n.callee.computed
          ? () => { if (!pre.has('$val:callee.object')) pre.set('$val:callee.object', ev(n.callee.object, s)); const v = pre.get('$val:callee.object'); return v.k === 'x' ? v.kind ?? 'x' : v.k; }
          : null;
        const r = ruleFor(n, kind);
        if (r) return byRule(r, n, s, pre);
        const f = /** @type {any} */ (ev(n.callee, s));
        const args = n.arguments.map((/** @type {any} */ a) => ev(a, s));
        if (f.k === 'dep') return required(f, args, n, s);
        if (f.k === 'fn') {
          // What a component's listener calls on itself is its own port, raised with what it was called with, by its parameters' names.
          if (f.method && drawn && s.ctx.listening) {
            s.ctx.raises.push({ when: eff(s), port: f.method, with: args.length ? { op: 'object', fields: Object.fromEntries(f.node.params.map((/** @type {any} */ p, /** @type {number} */ i) => [paramName(p, i), args[i] ? toE(args[i], n, s) : null])) } : null });
            mark(s, `port:${f.method}`, VIEW, n);
            return X(null);
          }
          if (f.method) return kept(f.method, f.node, args, s);
          if (f.name && keeps.has(f.name)) return made(f, args, n, s);
          return run(f.node, args, s, f.env);
        }
        if (f.k === 'out') { raise(f.port, args, n, s); return X(null); }
        hole(n, s); return HOLE;
      }
      case 'AssignmentExpression': {
        const v = n.operator === '=' ? ev(n.right, s) : ev({ ...n, type: 'BinaryExpression', operator: n.operator.slice(0, -1) }, s);
        assign(n.left, v, s, n);
        return v;
      }
      case 'UpdateExpression': {
        const old = ev(n.argument, s), r = ruleFor(n, null);
        const next = r ? X(fill(r.sej, n, s, new Map())) : HOLE;
        if (r) for (const op of opsOf(r.sej)) mark(s, `op:${op}`, r, n);
        assign(n.argument, next, s, n);
        return n.prefix ? next : old;
      }
      case 'FunctionExpression': case 'ArrowFunctionExpression': return { k: 'fn', node: n, env: s.sc };
      case 'ObjectExpression': {
        if (n.properties.some((/** @type {any} */ p) => p.type === 'Property' && FUNCTIONS.has(p.value.type))) return { k: 'obj', fields: new Map(n.properties.map((/** @type {any} */ p) => [p.key.name, ev(p.value, s)])) };
        const fields = new Map(n.properties.filter((/** @type {any} */ p) => p.type === 'Property' && p.shorthand).map((/** @type {any} */ p) => [p.key.name, ev(p.value, s)]));
        if (fields.size === n.properties.length && [...fields.values()].some((v) => v.k !== 'x')) return { k: 'obj', fields };
      }
      // falls through: an object of values is written by its rule
      default: {
        const r = ruleFor(n, null);
        if (r) return byRule(r, n, s);
        hole(n, s); return HOLE;
      }
    }
  }
  /**
   * An operation of a package called: the step that requires its provider, where the project's bindings know it, else a hole at the call.
   * Whether the circuit may call that provider is the estate's to say: the code only says it needs it. @param {any} f @param {Val[]} args @param {any} n @param {S} s @returns {Val}
   */
  function required(f, args, n, s) {
    const called0 = [f.name, f.path].filter(Boolean).join('.');
    const op = (o.operations ?? []).find((/** @type {any} */ x) => x.module === f.of.from && x.call === called0);
    const one = { call: called0, ...place(n), provider: op?.provider ?? null };
    if (!f.of.calls.some((/** @type {any} */ x) => x.file === one.file && x.line === one.line && x.call === one.call)) f.of.calls.push(one);
    if (!op || s.ctx.inline) { hole(n, s); return HOLE; }
    const ctx = s.ctx, k = (ctx.count[op.step] = (ctx.count[op.step] ?? 0) + 1), name = `${op.step}-${k}`, when = eff(s);
    ctx.steps.push({ name, provider: op.provider, ...(when === true ? {} : { when }), expression: args[0] ? toE(args[0], n, s) : { op: 'literal', value: {} } });
    ctx.forms.push({ form: `provider:${op.provider}`, by: 'binding', of: op.effect, rule: op.provider, n: null, ...place(n) });
    claim(ctx, name);
    return X(P(name));
  }
  /** A member of what an expression answers: a path one step longer, or the value bound and read. @param {any} e @param {string} key */
  const member = (e, key) => {
    if (e && e.op === 'path' && Object.keys(e).every((k) => k === 'op' || k === 'from' || k === 'path')) return P(e.path ? `${e.path}.${key}` : key, e.from);
    const v = `$${++uid}`;
    return { op: 'let', bindings: { [v]: e }, value: P(key, v) };
  };

  // ---------------------------------------------------------------- what changes
  /** @param {any} target @param {Val} v @param {S} s @param {any} node */
  function assign(target, v, s, node) {
    const c = eff(s);
    if (target.type === 'MemberExpression' && !target.computed && target.object.type === 'ThisExpression') {
      const key = target.property.name;
      if (v.k === 'fn' || v.k === 'out') { put(s.ctx.fns, key, v); return; }
      const old = s.ctx.self.get(key) ?? X(P(`${stateKey}.${key}`));
      if (c === true) { put(s.ctx.self, key, v); return; }
      // A field set where what led here may not hold: kept as a step named for the field, so what follows reads it by name.
      put(s.ctx.self, key, X(keep(s, key, ifx(c, toE(v, node, s), toE(old, node, s)))()));
      return;
    }
    if (target.type === 'MemberExpression' && !target.computed) {
      // A property of an element the page reflects: kept with the element, drawn as its attribute or its text.
      const obj = ev(target.object, s), prop = target.property.name, r = B.view?.reflects?.[prop];
      if (obj.k === 'el' && r) {
        if (r.kind === 'children') { put(s.ctx.heap, `${obj.id}.kids`, { k: 'seq', parts: c === true ? [{ when: true, v: X(textOf(toE(v, node, s))) }] : [{ spread: ifx(c, { op: 'array', items: [textOf(toE(v, node, s))] }, seqE(s.ctx.heap.get(`${obj.id}.kids`).parts, node, s)) }] }); return; }
        const key = `${obj.id}.prop.${prop}`, old = s.ctx.heap.get(key) ?? X(null);
        put(s.ctx.heap, key, c === true ? v : X(ifx(c, toE(v, node, s), toE(old, node, s))));
        mark(s, 'draw:property', ruleFor(target, null) ?? VIEW, node);
        return;
      }
      hole(node, s); return;
    }
    if (target.type === 'Identifier') {
      const h = holder(s.sc, target.name);
      if (!h) { hole(node, s); return; }
      const old = /** @type {Val} */ (h.vars.get(target.name));
      put(h.vars, target.name, c === true || old.k !== 'x' ? v : X(ifx(c, toE(v, node, s), old.e)));
      return;
    }
    hole(node, s);
  }
  /** Each field of an object assigned to this instance. @param {any} to @param {any} from @param {S} s */
  function assignAll(to, from, s) {
    if (to.type !== 'ThisExpression' || from.type !== 'ObjectExpression') { hole(from, s); return; }
    for (const p of from.properties) assign({ type: 'MemberExpression', computed: false, object: to, property: p.key }, ev(p.value, s), s, p);
  }
  /** A port the module hands out, raised with what it was called with, when what led here holds. @param {string} port @param {Val[]} args @param {any} n @param {S} s */
  function raise(port, args, n, s) {
    const c = eff(s);
    s.ctx.raises.push({ when: c, port, with: args.length ? toE(args[0], n, s) : null });
    mark(s, `out:${port}`, rules.find((/** @type {any} */ r) => r.raise) ?? null, n);
  }

  // ---------------------------------------------------------------- statements
  /**
   * A function run in place: its parameters bound, its body run, what it returns. A function that keeps an instance (owns) replays what
   * its instance heard before what it made is read.
   * @param {any} fn @param {Val[]} args @param {S} s @param {Scope} [env] @param {any} [owns] @returns {Val}
   */
  function run(fn, args, s, env = moduleScope, owns = null) {
    const frame = { live: true, ret: /** @type {any} */ (null), owns, pc0: /** @type {any} */ (true) };
    const sc = scope(env);
    bindParams(fn.params, args, sc, s);
    const inner = { pc: keepWhen(s, eff(s)), frame, ctx: s.ctx, sc, inst: owns ?? s.inst };
    frame.pc0 = inner.pc;
    if (fn.body.type !== 'BlockStatement') return ev(fn.body, inner);
    exec(fn.body, inner);
    if (owns && frame.live !== false) replay(inner, fn);
    return frame.ret === null ? X(null) : frame.ret;
  }
  /**
   * A method of this instance run in place, and what it changed kept as one step named for it: the fields it set, whether it threw, what
   * it returned. What follows reads them from that step, so each method's work is written once, however often it is called.
   * @param {string} name @param {any} fn @param {Val[]} args @param {S} s @returns {Val}
   */
  function kept(name, fn, args, s) {
    const before = new Map(s.ctx.self), thrown0 = s.ctx.thrown;
    const v = run(fn, args, s);
    const changed = [...s.ctx.self].filter(([k, x]) => before.get(k) !== x).map(([k]) => k);
    const threw = !same(thrown0, s.ctx.thrown), answers = v.k === 'x' && v.e !== null;
    if (!changed.length && !threw && !answers) return v;
    const fields = Object.fromEntries(changed.map((c) => [c, toE(/** @type {Val} */ (s.ctx.self.get(c)), fn, s)]));
    const ref = keep(s, name, { op: 'object', fields: { state: { op: 'object', fields }, ...(threw ? { thrown: s.ctx.thrown } : {}), ...(answers ? { answer: /** @type {any} */ (v).e } : {}) } });
    for (const c of changed) put(s.ctx.self, c, X(ref(`state.${c}`)));
    if (threw) s.ctx.thrown = ref('thrown');
    return answers ? X(ref('answer')) : v;
  }
  /** @param {any[]} params @param {Val[]} args @param {Scope} sc @param {S} s */
  function bindParams(params, args, sc, s) {
    params.forEach((/** @type {any} */ p, /** @type {number} */ i) => bind(p, args[i] ?? X(null), sc, s));
  }
  /** A parameter or a declaration bound: a default where nothing was given, an object pattern read member by member. @param {any} p @param {Val} v @param {Scope} sc @param {S} s */
  function bind(p, v, sc, s) {
    if (p.type === 'Identifier') { put(sc.vars, p.name, v); if ((v.k === 'el' || v.k === 'list') && !labels.has(v.id)) labels.set(v.id, p.name); return; }
    if (p.type === 'AssignmentPattern') {
      if (v.k === 'x' && v.e === null) { bind(p.left, ev(p.right, { ...s, sc }), sc, s); return; }
      if (v.k === 'x' && FUNCTIONS.has(p.right.type)) { bind(p.left, v, sc, s); return; }
      if (v.k === 'x') { const d = toE(ev(p.right, s), p, s); bind(p.left, X(ifx(isNull(v.e), d, v.e)), sc, s); return; }
      bind(p.left, v, sc, s); return;
    }
    if (p.type === 'ObjectPattern') {
      for (const q of p.properties) {
        const key = q.key.name;
        const part = v.k === 'obj' ? v.fields.get(key) ?? X(null) : v.k === 'x' && v.e !== null ? X(member(v.e, key)) : X(null);
        bind(q.value, part, sc, s);
      }
      return;
    }
    hole(p, s);
  }
  /** @param {any} n @param {S} s */
  function exec(n, s) {
    switch (n.type) {
      case 'BlockStatement': {
        // A block's own scope, its function declarations made first, as JavaScript hoists them.
        const sc = scope(s.sc);
        for (const x of n.body) if (x.type === 'FunctionDeclaration') sc.vars.set(x.id.name, { k: 'fn', node: x, env: sc, name: x.id.name });
        const inner = { ...s, sc };
        for (const x of n.body) exec(x, inner);
        return;
      }
      case 'FunctionDeclaration': return;
      case 'ExpressionStatement': ev(n.expression, s); return;
      case 'EmptyStatement': return;
      case 'VariableDeclaration': for (const d of n.declarations) {
        // A value worked out is kept as a step named for the code's own binding, so every read of it reads that step.
        let v = d.init ? ev(d.init, s) : X(null);
        if (d.id.type === 'Identifier' && v.k === 'x' && !plain(v.e)) v = { k: 'x', e: keep(s, d.id.name, ifx(eff(s), v.e, null))(), ...(v.kind ? { kind: v.kind } : {}) };
        bind(d.id, v, s.sc, s);
      }
        return;
      case 'IfStatement': {
        const t = toE(ev(n.test, s), n.test, s);
        const r = ruleFor(n, null);
        if (r) for (const op of opsOf(r.sej)) mark(s, `op:${op}`, r, n);
        mark(s, 'when', r, n);
        const tk = keepWhen(s, t);
        exec(n.consequent, { ...s, pc: keepWhen(s, and(s.pc, tk)) });
        if (n.alternate) exec(n.alternate, { ...s, pc: keepWhen(s, and(s.pc, not(tk))) });
        return;
      }
      case 'ReturnStatement': {
        const c = and(s.pc, s.frame.live);
        let v = n.argument ? ev(n.argument, s) : X(null);
        // What a function that keeps an instance returns is read after its instance's events are replayed, and only on this path.
        if (s.frame.owns) { const m = markNow(); replay(s, n); v = X(toE(v, n, s)); rollback(m); }
        s.frame.ret = s.frame.ret === null && c === true ? v : X(ifx(c, toE(v, n, s), s.frame.ret === null ? null : toE(s.frame.ret, n, s)));
        // A return at the top of its function's body ends it: nothing after it runs.
        s.frame.live = s.pc === (s.frame.pc0 ?? true) ? false : keepWhen(s, and(s.frame.live, not(c)));
        return;
      }
      case 'ThrowStatement': {
        const r = ruleFor(n, null), c = eff(s);
        const msg = n.argument?.type === 'NewExpression' ? n.argument.arguments[0] : n.argument;
        s.ctx.failures.push({ when: c, message: msg?.type === 'Literal' ? msg.value : excerpt(n), ...place(n) });
        mark(s, 'failure', r, n);
        /** @type {any} */ (s.ctx.forms.at(-1)).at = `outcome#${msg?.type === 'Literal' ? msg.value : excerpt(n)}`;
        s.ctx.thrown = keepWhen(s, or(s.ctx.thrown, c));
        return;
      }
      case 'WhileStatement': case 'ForStatement': loop(n, s); return;
      case 'ForOfStatement': each(n, s); return;
      default: hole(n, s);
    }
  }

  /** A body run once to see what it changes, then put back. @param {S} s @param {(p: S) => void} body */
  function probe(s, body) {
    const m = markNow();
    const ctx = { ...s.ctx, steps: [], raises: [], failures: [], forms: [], count: { ...s.ctx.count } };
    body({ ...s, pc: true, frame: { live: true, ret: null, owns: null }, ctx });
    const changed = changedSince(m, s);
    rollback(m);
    return changed;
  }
  /** A loop: iterate over every value its body changes (the instance's fields, the bindings outside it, the page's parts, what it raises). @param {any} n @param {S} s */
  function loop(n, s) {
    const s0 = { ...s, sc: scope(s.sc) };
    if (n.type === 'ForStatement' && n.init) exec(n.init.type === 'VariableDeclaration' ? n.init : { type: 'ExpressionStatement', expression: n.init }, s0);
    const hb = holes.length;
    const changed = probe(s0, (ps) => { exec(n.body, ps); if (n.update) ev(n.update, ps); });
    holes.length = hb;
    const acc = `$loop${++s.ctx.loops}`;
    const initialFields = initialOf(changed, n, s);
    // The body over the carried values, from the start of each round; what it keeps is bound inside the round.
    const ctx = { ...s.ctx, steps: [], raises: [], failures: [], thrown: false, inline: true };
    bindCarried(changed, acc);
    const frame = { live: true, ret: null, owns: null };
    const ls = { ...s0, pc: true, frame, ctx };
    const tctx = { ...ctx, steps: [] };
    const test = n.test ? wrap(tctx, toE(ev(n.test, { ...ls, ctx: tctx }), n.test, ls)) : true;
    exec(n.body, ls); if (n.update) ev(n.update, ls);
    if (ctx.failures.length || frame.live !== true) hole(n, s);
    const r = ruleFor(n, null);
    if (r) for (const op of opsOf(r.sej)) mark(s, `op:${op}`, r, n);
    const fields = roundOf(changed, n, ls);
    const raised = ctx.raises.length ? { raises: raisesOf([{ when: true, list: P('raises', acc) }, ...ctx.raises]) } : {};
    const value = wrap(ctx, { op: 'object', fields: { ...fields, ...raised } });
    const initial = { op: 'object', fields: { ...initialFields, ...(ctx.raises.length ? { raises: EMPTY } : {}) } };
    const c = eff(s);
    const ref = keep(s, 'loop', ifx(c, { op: 'iterate', initial, as: acc, while: test, value }, initial), s.ctx.loops);
    afterOf(changed, ref);
    if (ctx.raises.length) s.ctx.raises.push({ when: true, list: ref('raises') });
  }
  /** A for-of: fold over the list, carrying every value its body changes, its binding each member in turn. @param {any} n @param {S} s */
  function each(n, s) {
    const xs = toE(ev(n.right, s), n.right, s);
    const as = `$x${++uid}`, acc = `$acc${++uid}`;
    const decl = n.left.type === 'VariableDeclaration' ? n.left.declarations[0].id : n.left;
    const round = (/** @type {S} */ s1) => { const sc = scope(s1.sc); bind(decl, X(P('', as)), sc, s1); exec(n.body, { ...s1, sc }); };
    const hb = holes.length;
    const changed = probe(s, round);
    holes.length = hb;
    const initialFields = initialOf(changed, n, s);
    const ctx = { ...s.ctx, steps: [], raises: [], failures: [], thrown: false, inline: true };
    bindCarried(changed, acc);
    const frame = { live: true, ret: null, owns: null };
    const ls = { ...s, pc: true, frame, ctx };
    round(ls);
    if (ctx.failures.length || frame.live !== true) hole(n, s);
    const r = ruleFor(n, null);
    if (r) for (const op of opsOf(r.sej)) mark(s, `op:${op}`, r, n);
    const fields = roundOf(changed, n, ls);
    const raised = ctx.raises.length ? { raises: raisesOf([{ when: true, list: P('raises', acc) }, ...ctx.raises]) } : {};
    const value = wrap(ctx, { op: 'object', fields: { ...fields, ...raised } });
    const initial = { op: 'object', fields: { ...initialFields, ...(ctx.raises.length ? { raises: EMPTY } : {}) } };
    const ref = keep(s, 'each', ifx(eff(s), { op: 'fold', from: xs, as, into: acc, initial, value }, initial));
    afterOf(changed, ref);
    if (ctx.raises.length) s.ctx.raises.push({ when: true, list: ref('raises') });
  }
  /** What a run raises, in order, each when what led to it held. @param {any[]} rs */
  const raisesOf = (rs) => {
    if (rs.every((r) => r.when === true && !r.list)) return { op: 'array', items: rs.map((r) => ({ op: 'object', fields: { port: r.port, with: r.with } })) };
    return { op: 'flat-map', from: { op: 'array', items: rs.map((r) => (r.list ? (r.when === true ? r.list : ifx(r.when, r.list, EMPTY)) : ifx(r.when, { op: 'array', items: [{ op: 'object', fields: { port: r.port, with: r.with } }] }, EMPTY))) }, as: '$part', value: P('', '$part') };
  };

  // ---------------------------------------------------------------- instances: what a view's functions made, and what their listeners heard
  /** @type {Set<string>} module functions that keep an instance: a function inside changes what they declare */
  const keeps = new Set();
  /** @type {Set<string>} module functions that call themselves, written once as a named transformation */
  const recursive = new Set();
  /** @type {Map<string, any>} each named transformation, by id */
  const named = new Map();
  /**
   * A call of a function that keeps an instance: its place among what its caller's instance made is counted, so each is found again by
   * the same path every time the view is drawn. A function that calls itself is called by name; any other runs in place.
   * @param {any} f @param {Val[]} args @param {any} n @param {S} s @returns {Val}
   */
  function made(f, args, n, s) {
    const inst = s.inst, count = /** @type {Val} */ (inst.counter.vars.get('#made'));
    const next = { op: 'add', left: toE(count, n, s), right: 1 };
    put(inst.counter.vars, '#made', X(next));
    const path = { op: 'format', template: '{0}/{1}', values: { 0: inst.path, 1: next } };
    mark(s, 'draw:instance', VIEW, n);
    if (recursive.has(f.name)) {
      const id = template(f.name, s);
      const fields = Object.fromEntries(f.node.params.map((/** @type {any} */ p, /** @type {number} */ i) => [paramName(p, i), args[i] ? toE(args[i], n, s) : null]));
      return X({ op: 'call', target: id, value: { op: 'object', fields: { ...fields, path, instances: P('instances') } } });
    }
    const counter = scope(null);
    counter.vars.set('#made', X(0));
    const child = { path, counter, listeners: [], fn: f.name };
    return run(f.node, args, { ...s, inst: child }, f.env, child);
  }
  /** A function that calls itself, written once as a named transformation over what each call hands it. @param {string} name @param {S} s */
  function template(name, s) {
    const id = kebab(name);
    if (named.has(id)) return id;
    named.set(id, null);
    const fn = /** @type {any} */ (moduleScope.vars.get(name)).node;
    const counter = scope(null);
    counter.vars.set('#made', X(0));
    const inst = { path: P('path'), counter, listeners: [], fn: name };
    const ctx = { ...ctxOf(s.ctx.id), forms: s.ctx.forms, inline: true };
    const f0 = ctx.forms.length;
    const sc = scope(moduleScope);
    const frame = { live: true, ret: /** @type {any} */ (null), owns: inst };
    const ts = { pc: true, frame, ctx, sc, inst };
    fn.params.forEach((/** @type {any} */ p, /** @type {number} */ i) => bind(p, X(P(paramName(p, i))), sc, ts));
    exec(fn.body, ts);
    if (frame.live !== false) replay(ts, fn);
    named.set(id, { id, expression: wrap(ctx, frame.ret === null ? null : toE(frame.ret, fn, ts)) });
    for (const f of ctx.forms.slice(f0)) if (f.at === undefined) f.at = `named:${id}`;
    return id;
  }
  /**
   * An instance's events replayed: each its listeners heard, in order, run over what the instance made (its bindings, its elements' members
   * and properties), each property a listener read from its element drawn back as the browser holds it.
   * @param {S} s @param {any} node
   */
  function replay(s, node) {
    const inst = s.frame.owns;
    if (!inst?.listeners.length) return;
    const heap = s.ctx.heap;
    for (const l of inst.listeners) for (const p of l.reads) if (!heap.has(`${l.el}.prop.${p}`)) put(heap, `${l.el}.prop.${p}`, X(null));
    const e = `$e${++uid}`, acc = `$acc${++uid}`;
    const one = (/** @type {any} */ l, /** @type {S} */ s1) => {
      for (const p of l.reads) put(heap, `${l.el}.prop.${p}`, X(P(`read.${p}`, e)));
      s1.ctx.listening = { el: l.el, entry: e, reads: [], prevent: false, port: l.port };
      run(l.fn.node, [{ k: 'event' }], s1, l.fn.env);
    };
    const changed = probe(s, (ps) => { ps.ctx.inline = true; for (const l of inst.listeners) one(l, ps); });
    const initialFields = initialOf(changed, node, s);
    bindCarried(changed, acc);
    const start = markNow();
    let value = /** @type {any} */ ({ op: 'object', fields: Object.fromEntries(changed.map((c) => [c.name, P(c.name, acc)])) });
    for (const l of [...inst.listeners].reverse()) {
      const ctx = { ...s.ctx, steps: [], raises: [], failures: [], thrown: false, inline: true };
      const s1 = { ...s, pc: true, frame: { live: true, ret: null, owns: null }, ctx };
      one(l, s1);
      if (ctx.raises.length || ctx.failures.length) hole(node, s);
      const fields = roundOf(changed, node, s1);
      rollback(start);
      value = ifx({ op: 'equals', left: P('on', e), right: l.port }, wrap(ctx, { op: 'object', fields }), value);
    }
    const logE = { op: 'lookup', value: P('instances'), path: inst.path };
    const log = { op: 'if', when: { op: 'equals', left: { op: 'type', value: logE }, right: 'array' }, then: logE, else: EMPTY };
    mark(s, 'draw:replay', VIEW, node);
    const ref = keep(s, 'heard', { op: 'fold', from: log, as: e, into: acc, initial: { op: 'object', fields: initialFields }, value });
    afterOf(changed, ref);
  }
  /** A listener's port: the event it heard kept with its instance, by the instance's path, for the view to replay. @param {string} port @param {string[]} reads @param {any} n */
  function heardPort(port, reads, n) {
    if (ports[port]) return;
    const ctx = ctxOf(`${o.id}-${port}`);
    const logE = { op: 'lookup', value: P('instances'), path: P('path') };
    ctx.steps.push({ name: 'log', expression: { op: 'if', when: { op: 'equals', left: { op: 'type', value: logE }, right: 'array' }, then: logE, else: EMPTY } });
    ctx.forms.push({ form: 'draw:heard', by: 'rule', of: VIEW.of, rule: VIEW.id, n: VIEW.n, line: n.loc.start.line, at: 'log' });
    const entry = { op: 'object', fields: { on: port, read: P('read') } };
    const instances = { op: 'merge', values: [P('instances'), { op: 'object-from-entries', value: { op: 'array', items: [{ op: 'object', fields: { key: P('path'), value: { op: 'flat-map', from: { op: 'array', items: [P('log'), { op: 'array', items: [entry] }] }, as: '$part', value: P('', '$part') } } }] } }] };
    const id = finish(port, ctx, { op: 'object', fields: { instances, raises: EMPTY } }, [{ name: 'instances', type: 'object' }, { name: 'path' }, { name: 'read' }], B.view.heardSays.replace('{port}', port));
    ports[port] = { says: B.view.heardSays.replace('{port}', port), source: id, given: { op: 'object', fields: { instances: P(`${stateKey}.instances`, 'state'), path: P('path', 'event'), read: { op: 'object', fields: Object.fromEntries(reads.map((r) => [r, P(r, 'event')])) } } }, commit: `${stateKey}.instances`, answer: 'instances', raises: 'raises' };
  }

  // ---------------------------------------------------------------- sources
  /** A fresh source: the instance's fields read from the state it's given. @param {string} id @param {Map<string, Val>} [fns] @returns {Ctx} */
  const ctxOf = (id, fns = new Map()) => ({ id, steps: [], raises: [], failures: [], self: new Map(), fns, heap: new Map(), thrown: false, count: {}, forms: [], loops: 0, inline: false, listening: null });
  /** The source of an entry, with its answer, its outcomes and its trace. @param {string} port @param {Ctx} ctx @param {any} answer @param {any[]} given @param {string} intent */
  const finish = (port, ctx, answer, given, intent) => {
    const id = `${o.id}-${port}`;
    const steps = [...ctx.steps, { name: 'answer', expression: ifx(not(ctx.thrown), answer, null) }];
    const outcomes = [
      ...ctx.failures.map((f) => ({ id: names[`${id}#${f.message}`] ?? failureId(f.message), classification: 'failure', when: f.when === true ? always() : f.when })),
      ...(o.failures ?? []).filter((f) => f.source === id).map((f) => ({ id: f.id, classification: 'failure', when: f.when })),
      // Where what the person asked for declares the outcomes, those are all of them: a run that ends at none of them is caught.
      ...(o.outcomes ?? []).filter((f) => f.source === id).map((f) => ({ id: f.id, classification: f.classification ?? 'success', when: f.when })),
      ...((o.outcomes ?? []).some((f) => f.source === id) ? [] : [{ id: names[`${id}#done`] ?? B.success.replace('{PORT}', port.toUpperCase().replace(/-/g, '_')), classification: 'success', when: always() }]),
    ];
    sources[id] = { id, intent, given, steps, outcomes };
    for (const f of ctx.forms) if (typeof f.at === 'string' && f.at.startsWith('outcome#')) { const msg = f.at.slice(8); f.at = `outcome:${names[`${id}#${msg}`] ?? failureId(msg)}`; }
    claim(ctx, 'answer');
    const model = [
      ...outcomes.filter((x) => names[`${id}#done`] === x.id || Object.entries(names).some(([k, v]) => k.startsWith(`${id}#`) && v === x.id)).map((x) => ({ form: 'name', by: 'model', at: `outcome:${x.id}` })),
      ...(o.failures ?? []).filter((f) => f.source === id).map((f) => ({ form: 'failure', by: 'model', at: `outcome:${f.id}` })),
      ...(o.outcomes ?? []).filter((f) => f.source === id).map((f) => ({ form: 'outcome', by: 'intent', at: `outcome:${f.id}` })),
    ];
    trace[id] = [...ctx.forms, ...model];
    return id;
  };
  /** Each thrown message in a part of the tree and the outcome it is. @param {any} under @returns {[string, string][]} */
  function collectThrows(under) {
    /** @type {Map<string, string>} */ const out = new Map();
    walk(under, (n) => {
      if (n.type !== 'ThrowStatement') return;
      const msg = n.argument?.type === 'NewExpression' ? n.argument.arguments[0] : null;
      if (msg?.type !== 'Literal') return;
      const id = Object.entries(names).find(([k]) => k.endsWith(`#${msg.value}`))?.[1] ?? failureId(msg.value);
      out.set(msg.value, id);
    });
    return [...out];
  }

  // ---------------------------------------------------------------- a machine: the constructor, each method and each getter
  /** @type {Map<string, any>} */ let methods = new Map();
  /** @type {Map<string, any>} */ let getters = new Map();
  /** @type {any} the method a component draws itself with */ let drawn = null;
  /** Whether a function draws into its first parameter: a rule that adds members or replaces them is called on it. @param {any} fn */
  const drawsInto = (fn) => {
    const p = fn.params[0]?.type === 'Identifier' ? fn.params[0].name : null;
    let yes = false;
    if (p) walk(fn.body, (n) => { if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.type === 'Identifier' && n.callee.object.name === p) { const t = ruleFor(n)?.sej; if (t?.$append || t?.$replace) yes = true; } });
    return yes;
  };
  const written = cls ? machine() : view();
  return o.files ? { ...written, imports } : written;

  function machine() {
    stateKey = B.machine.state.replace('{class}', cls.id.name[0].toLowerCase() + cls.id.name.slice(1));
    const members = cls.body.body.filter((/** @type {any} */ m) => m.type === 'MethodDefinition');
    const ctor = members.find((/** @type {any} */ m) => m.kind === 'constructor');
    methods = new Map(members.filter((/** @type {any} */ m) => m.kind === 'method').map((/** @type {any} */ m) => [m.key.name, m.value]));
    getters = new Map(members.filter((/** @type {any} */ m) => m.kind === 'get').map((/** @type {any} */ m) => [m.key.name, m.value]));
    const own = [...methods].find(([, fn]) => o.files && drawsInto(fn)) ?? null;
    if (own) { drawn = { name: own[0], fn: own[1] }; methods.delete(own[0]); }
    const ctorParams = ctor ? ctor.value.params : [];
    /** @type {any[]} the constructor's parameters: data (from the load port's event), a port handed out, or an option a host stands behind */
    const construct = [];
    const loadScope = scope(moduleScope);
    for (const p of ctorParams) {
      if (p.type === 'Identifier') {
        if (called.has(p.name)) { loadScope.vars.set(p.name, { k: 'out', port: p.name }); construct.push({ param: p.name, port: p.name }); ports[p.name] = { says: B.machine.handed.replace('{name}', p.name), out: true }; }
        else { loadScope.vars.set(p.name, X(P(p.name))); construct.push({ param: p.name, data: true }); }
      } else if (p.type === 'AssignmentPattern' && p.left.type === 'ObjectPattern') {
        const options = [];
        for (const q of p.left.properties) {
          const key = q.key.name, d = q.value.type === 'AssignmentPattern' ? q.value.right : null;
          if (d && FUNCTIONS.has(d.type)) { loadScope.vars.set(key, { k: 'fn', node: d, env: moduleScope }); options.push({ key, host: hostOf(d) }); }
          else { loadScope.vars.set(key, X(d ? ifx(isNull(P(key)), d.value, P(key)) : P(key))); options.push({ key, data: true }); }
        }
        construct.push({ options });
      }
    }
    /** The host a default's body calls, by the rules. @param {any} d */
    function hostOf(d) {
      let host = null;
      walk(d, (n) => { if (host) return false; const r = n.type === 'CallExpression' || n.type === 'NewExpression' || n.type === 'MemberExpression' ? ruleFor(n) : null; if (r?.sej?.provider) host = { provider: r.sej.provider, ...(r.sej.request?.op === 'object' ? { request: Object.keys(r.sej.request.fields)[0] } : {}) }; });
      return host;
    }
    /** The instance's fields as they stand after a run, merged over the state it was given. @param {Ctx} ctx */
    const stateAfter = (ctx) => (ctx.self.size ? { op: 'merge', values: [P(stateKey), { op: 'object', fields: Object.fromEntries([...ctx.self].map(([k, v]) => [k, v.k === 'x' ? v.e : null])) }] } : P(stateKey));

    // load: the constructor run over the event's data; its fields become the state.
    const load = ctxOf(`${o.id}-${B.machine.load}`);
    if (ctor) exec(ctor.value.body, { pc: true, frame: { live: true, ret: null, owns: null }, ctx: load, sc: loadScope, inst: null });
    const fns = load.fns;
    const loadGiven = construct.flatMap((c) => (c.data ? [{ name: c.param }] : c.options ? c.options.filter((/** @type {any} */ x) => x.data).map((/** @type {any} */ x) => ({ name: x.key })) : []));
    const loadId = finish(B.machine.load, load, { op: 'object', fields: { [stateKey]: { op: 'object', fields: Object.fromEntries([...load.self].map(([k, v]) => [k, v.k === 'x' ? v.e : null])) }, raises: EMPTY } }, loadGiven, B.machine.loadSays);
    ports[B.machine.load] = { says: `new ${cls.id.name}(${ctorParams.map((/** @type {any} */ p) => namesOf(p).join(', ')).join(', ')})`, source: loadId, given: { op: 'object', fields: Object.fromEntries(loadGiven.map((g) => [g.name, P(g.name, 'event')])) }, commit: stateKey, answer: stateKey, raises: 'raises' };

    // Each method a port: its parameters from the event (a function it's handed is a port it hands out), the instance from the state.
    for (const [name, fn] of methods) {
      const ctx = ctxOf(`${o.id}-${name}`, new Map(fns));
      const sc = scope(moduleScope), data = [];
      for (const p of fn.params) for (const x of namesOf(p)) {
        if (called.has(x)) { sc.vars.set(x, { k: 'out', port: x }); ports[x] = ports[x] ?? { says: B.machine.handed.replace('{name}', x), out: true }; }
        else { sc.vars.set(x, X(P(x))); data.push(x); }
      }
      exec(fn.body, { pc: true, frame: { live: true, ret: null, owns: null }, ctx, sc, inst: null });
      const id = finish(name, ctx, { op: 'object', fields: { [stateKey]: stateAfter(ctx), raises: raisesOf(ctx.raises) } }, [{ name: stateKey, type: 'object' }, ...data.map((d) => ({ name: d }))], B.machine.methodSays.replace('{name}', name));
      ports[name] = { says: `${name}(${data.join(', ')})`, source: id, given: { op: 'object', fields: { [stateKey]: P(stateKey, 'state'), ...Object.fromEntries(data.map((d) => [d, P(d, 'event')])) } }, commit: stateKey, answer: stateKey, raises: 'raises' };
    }
    // Each getter a port that hands out what it reads.
    for (const [name, fn] of getters) {
      const ctx = ctxOf(`${o.id}-${name}`, new Map(fns));
      const gs = { pc: true, frame: { live: true, ret: null, owns: null }, ctx, sc: moduleScope, inst: null };
      const v = run(fn, [], gs);
      const out = B.machine.answers.replace('{name}', name);
      ctx.raises.push({ when: true, port: out, with: toE(v, fn, gs) });
      const id = finish(name, ctx, { op: 'object', fields: { [stateKey]: P(stateKey), raises: raisesOf(ctx.raises) } }, [{ name: stateKey, type: 'object' }], B.machine.getterSays.replace('{name}', name));
      ports[name] = { says: `the ${name} getter`, source: id, given: { op: 'object', fields: { [stateKey]: P(stateKey, 'state') } }, commit: stateKey, answer: stateKey, raises: 'raises' };
      ports[out] = { says: B.machine.answersSays.replace('{name}', name), out: true };
    }
    /** A component's view: the method that fills its region, run over the state, its members drawn by the draw host. */
    function drawing() {
      const { name, fn } = drawn, region = B.view.region.replace('{function}', kebab(name));
      const ctx = ctxOf(`${o.id}-${kebab(name)}`, new Map(fns)), sc = scope(moduleScope), counter = scope(null);
      counter.vars.set('#made', X(0));
      const inst = { path: B.view.root, counter, listeners: [], fn: name };
      const ds = { pc: true, frame: { live: true, ret: null, owns: inst }, ctx, sc, inst };
      const into = fn.params[0].name;
      sc.vars.set(into, { k: 'el', id: 'region' });
      labels.set('region', into);
      born.set('region', ++serial);
      put(ctx.heap, 'region.kids', { k: 'seq', parts: [] });
      exec(fn.body, ds);
      replay(ds, fn);
      ctx.steps.push({ name: 'view', expression: seqE(ctx.heap.get('region.kids').parts, fn, ds) });
      claim(ctx, 'view');
      ctx.steps.push({ name: 'drawn', provider: B.view.draw.provider, expression: { op: 'object', fields: { region, view: P('view') } } });
      mark(ds, `provider:${B.view.draw.provider}`, VIEW, fn);
      claim(ctx, 'drawn');
      const id = finish(kebab(name), ctx, P('drawn'), [{ name: stateKey, type: 'object' }, ...(inst.listeners.length ? [{ name: 'instances', type: 'object' }] : [])], B.view.drawSays.replace('{name}', name));
      return { region, source: id, when: isObjectAt(P(stateKey, 'state')), given: { op: 'object', fields: { [stateKey]: P(stateKey, 'state'), ...(inst.listeners.length ? { instances: P(`${stateKey}.instances`, 'state') } : {}) } } };
    }
    return {
      shape: { kind: drawn ? 'component' : 'machine', call: cls.id.name, state: stateKey, construct, throws: Object.fromEntries(collectThrows(cls)) },
      app: { state: { [stateKey]: null }, views: drawn ? [drawing()] : [], ports },
      sources,
      trace,
      holes: holes.map(({ start, ...h }) => h),
    };
  }

  // ---------------------------------------------------------------- a view: the function that draws into its region
  function view() {
    const fnTop = top.filter((/** @type {any} */ x) => x.node.type === 'FunctionDeclaration');
    for (const x of fnTop) moduleScope.vars.set(x.node.id.name, { k: 'fn', node: x.node, env: moduleScope, name: x.node.id.name });
    const fnNode = fnTop.find((/** @type {any} */ x) => x.exported && drawsInto(x.node))?.node;
    if (!fnNode) throw new Error(`${o.id}: the boundary rules find no machine and no view`);
    // Which functions keep an instance (a function inside changes what they declare), and which call themselves.
    for (const x of fnTop) {
      const fn = x.node, declared = new Set(fn.params.flatMap(namesOf));
      walk(fn.body, (n) => { if (n !== fn.body && FUNCTIONS.has(n.type)) { if (n.type === 'FunctionDeclaration') declared.add(n.id.name); return false; } if (n.type === 'VariableDeclarator') for (const v of namesOf(n.id)) declared.add(v); });
      walk(fn.body, (n) => {
        if (n === fn.body || !FUNCTIONS.has(n.type)) return;
        walk(n.body, (m) => {
          const t = m.type === 'CallExpression' ? ruleFor(m)?.sej : null;
          const target = m.type === 'AssignmentExpression' ? m.left : m.type === 'UpdateExpression' ? m.argument : t?.$append || t?.$replace || t?.$push ? m.callee.object : null;
          const name = rootOf(target);
          if (name && declared.has(name)) keeps.add(fn.id.name);
        });
        return false;
      });
      walk(fn.body, (n) => { if (n.type === 'CallExpression' && n.callee.type === 'Identifier' && n.callee.name === fn.id.name) recursive.add(fn.id.name); });
    }
    const call = fnNode.id.name;
    stateKey = B.view.state.replace('{function}', call[0].toLowerCase() + call.slice(1));
    const region = B.view.region.replace('{function}', kebab(call));
    const params = fnNode.params.map(paramName), regionParam = params[0];
    const data = params.slice(1).filter((p) => !called.has(p)), out = params.slice(1).filter((p) => called.has(p));
    for (const p of out) ports[p] = { says: B.view.handed.replace('{name}', p), out: true };

    // open: what the console calls the function with, kept; what its instances heard starts over, as a new call makes everything anew.
    const openId = finish(B.view.open, ctxOf(`${o.id}-${B.view.open}`), { op: 'object', fields: { [stateKey]: { op: 'object', fields: { ...Object.fromEntries(data.map((d) => [d, P(d)])), instances: { op: 'literal', value: {} } } }, raises: EMPTY } }, data.map((d) => ({ name: d })), B.view.openSays);
    ports[B.view.open] = { says: `${call}(${params.join(', ')})`, source: openId, given: { op: 'object', fields: Object.fromEntries(data.map((d) => [d, P(d, 'event')])) }, commit: stateKey, answer: stateKey, raises: 'raises' };

    // The view: the function run over what open kept, its region's members drawn by the draw host.
    const ctx = ctxOf(`${o.id}-${kebab(call)}`);
    const sc = scope(moduleScope), counter = scope(null);
    counter.vars.set('#made', X(0));
    const inst = { path: B.view.root, counter, listeners: [], fn: call };
    const frame = { live: true, ret: null, owns: inst };
    const vs = { pc: true, frame, ctx, sc, inst };
    sc.vars.set(regionParam, { k: 'el', id: 'region' });
    labels.set('region', regionParam);
    born.set('region', ++serial);
    put(ctx.heap, 'region.kids', { k: 'seq', parts: [] });
    for (const d of data) sc.vars.set(d, X(P(d)));
    for (const p of out) sc.vars.set(p, { k: 'out', port: p });
    exec(fnNode.body, vs);
    replay(vs, fnNode);
    ctx.steps.push({ name: 'view', expression: seqE(ctx.heap.get('region.kids').parts, fnNode, vs) });
    claim(ctx, 'view');
    ctx.steps.push({ name: 'drawn', provider: B.view.draw.provider, expression: { op: 'object', fields: { region, view: P('view') } } });
    mark(vs, `provider:${B.view.draw.provider}`, VIEW, fnNode);
    claim(ctx, 'drawn');
    const viewId = finish(kebab(call), ctx, P('drawn'), [...data.map((d) => ({ name: d })), { name: 'instances', type: 'object' }], B.view.drawSays.replace('{name}', call));
    if (named.size) sources[viewId].named = [...named.values()];
    const views = [{ region, source: viewId, when: isObjectAt(P(stateKey, 'state')), given: { op: 'object', fields: { ...Object.fromEntries(data.map((d) => [d, P(`${stateKey}.${d}`, 'state')])), instances: P(`${stateKey}.instances`, 'state') } } }];
    return {
      shape: { kind: 'view', call, region, state: stateKey, open: params, out: Object.fromEntries(out.map((p) => [p, p])), throws: Object.fromEntries(collectThrows(ast)) },
      app: { state: { [stateKey]: null }, views, ports },
      sources,
      trace,
      holes: holes.map(({ start, ...h }) => h),
    };
  }
  /** @param {any} e */
  function isObjectAt(e) { return { op: 'equals', left: { op: 'type', value: e }, right: 'object' }; }
}
