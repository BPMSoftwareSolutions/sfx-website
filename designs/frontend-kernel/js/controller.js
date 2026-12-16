// @ts-check
/**
 * A module of functions written as SEJ by the reader's controller rules (data/reader.json): no class and no view, so every function is a
 * circuit, and a function made inside another is a circuit of its own that its maker binds with what it captures. Each statement leaves a
 * completion; a branch is a test and a guard for each arm; every effect, and every value worked out, holds only where the guards hold and
 * nothing has completed yet. What only the page can do (a property read, a method, an import, a global, arithmetic) is a call to the page's
 * provider, its answer read at `.value.item`. One function calling another of the module runs that circuit. A loop's body is a circuit the
 * page folds over the items, carrying what the body changes. Each step is credited to the rule that wrote it, its form, and the exact range
 * of code it came from ([start, end) in UTF-16 units), so the original and the SEJ select each other.
 *
 * Nothing here names a file, a function of one, or a construct of one: those are the rules'. A node no rule writes is a hole, listed with
 * where it stands and written as absent so the rest still reads.
 *
 *   import { writeController } from './controller.js';
 *   writeController(text, R, { file, options }) → { sources: { [id]: source }, trace: { [id]: entry[] }, circuits: [{ id, port, says, kind,
 *     within, span, line }], holes: [{ circuit, line, span, node }] }
 */
import { parse } from '../vendor/acorn/acorn.mjs';

const ABSENT = Object.freeze({ op: 'literal', value: { absent: true } });
/** @param {string} path */
const P = (path) => ({ op: 'path', path });
/** @param {any} when @param {any} then @param {any} otherwise */
const IF = (when, then, otherwise) => ({ op: 'if', when, then, else: otherwise });
/** @param {any} left @param {any} right */
const EQ = (left, right) => ({ op: 'structural-equals', left, right });
/** JavaScript's truth of a value: present, and truthy. @param {any} x */
const truthy = (x) => IF(IF(EQ(x, ABSENT), false, true), IF(x, true, false), false);
/** @param {any} x */
const NOT = (x) => IF(x, false, true);
/** @param {any} x */
const nullish = (x) => IF(EQ(x, ABSENT), true, EQ(x, null));
/** A name in kebab case: timeOf → time-of. @param {string} s */
export const kebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Z])([A-Z][a-z])/g, '$1-$2').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
/** @param {string} t @param {Record<string, string | number>} v */
const named = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => String(v[k]));

/**
 * The relations between the original and the SEJ, from the writer's credits alone: each step to the exact range it came from, its role by
 * its kind; a call's name field to the call where the call names something (R.named); and each argument to its item, a captured value
 * apart. Nothing typed: what the writer credits is what selects.
 * @param {any} R data/reader.json @param {{ id: string, source: any, trace: any[] }[]} circuits
 */
export function relationsOf(R, circuits) {
  const action = Object.fromEntries(Object.entries(R.host).map(([a, stem]) => [stem, a]));
  const kind = Object.fromEntries(Object.entries(R.stems).map(([k, stem]) => [stem, k]));
  /** @type {any[]} */ const out = [];
  for (const c of circuits) {
    const steps = new Map(c.source.steps.map((/** @type {any} */ s) => [s.name, s]));
    for (const t of c.trace) {
      const stem = t.at.replace(/-\d+$/, ''), st = steps.get(t.at), act = action[stem] ?? null, k = act ?? kind[stem];
      out.push({ circuit: c.id, step: t.at, role: R.roles[k === 'runs' ? 'runs' : k] ?? k, start: t.span[0], end: t.span[1], node: t.node, ...(act && R.named.includes(act) ? { field: '/expression/fields/name' } : {}) });
      if (t.recv) out.push({ circuit: c.id, step: t.at, role: R.roles.operand ?? 'operand', start: t.recv[0], end: t.recv[1], node: null, field: '/expression/fields/receiver' });
      (t.args ?? []).forEach((/** @type {number[]} */ a, /** @type {number} */ i) => {
        const fields = st?.expression?.fields ?? {};
        const ptr = st?.runs ? `/expression/fields/${Object.keys(fields)[i]}` : `/expression/fields/args/items/${i}/fields/item`;
        const item = st?.runs ? fields[Object.keys(fields)[i]] : fields.args?.items?.[i]?.fields?.item;
        if (st?.runs && i >= Object.keys(fields).length) return;
        out.push({ circuit: c.id, step: t.at, role: typeof item?.path === 'string' && item.path.startsWith('captures.') ? R.roles.captured : R.roles.argument, start: a[0], end: a[1], node: null, field: ptr });
      });
    }
  }
  return out.map((r, i) => ({ ...r, i }));
}

/** The steps of a source that read another step: for each producer, who reads it and where (a JSON pointer in the reader). @param {any} src */
export function readersOf(src) {
  /** @type {Record<string, { step: string, pointer: string, path: string }[]>} */
  const out = {};
  const names = new Set(src.steps.map((/** @type {any} */ s) => s.name));
  const walk = (/** @type {any} */ v, /** @type {string} */ ptr, /** @type {string} */ step) => {
    if (!v || typeof v !== 'object') return;
    if (v.op === 'path' && typeof v.path === 'string') { const head = v.path.split('.')[0]; if (names.has(head)) (out[head] ??= []).push({ step, pointer: ptr, path: v.path }); return; }
    for (const [k, x] of Object.entries(v)) walk(x, `${ptr}/${k.replace(/~/g, '~0').replace(/\//g, '~1')}`, step);
  };
  for (const s of src.steps) for (const k of ['expression', 'when']) walk(s[k], `/${k}`, s.name);
  return out;
}

/**
 * @param {string} text the module's text
 * @param {any} R data/reader.json
 * @param {{ file: string, options: any }} o file: the module's id (run-analysis-app)
 */
export function writeController(text, R, o) {
  const tree = /** @type {any} */ (parse(text, o.options));
  const givenRe = new RegExp(R.names.given);
  const lineOf = (/** @type {number} */ at) => { let n = 1; for (let i = 0; i < at; i++) if (text.charCodeAt(i) === 10) n++; return n; };
  const lines = [0]; for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) lines.push(i + 1);
  const line = (/** @type {number} */ at) => { let lo = 0, hi = lines.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (lines[m] <= at) lo = m; else hi = m - 1; } return lo + 1; };
  void lineOf;
  /** @type {Record<string, any>} */ const sources = {};
  /** @type {Record<string, any[]>} */ const trace = {};
  /** @type {any[]} */ const circuits = [], holes = [];
  const taken = new Set();
  const G = R.globals;

  // The module: what it imports, the circuits its functions are, and the constants it keeps.
  /** @type {Map<string, any>} */ const module = new Map();
  /** @param {string} name @param {string} within */
  const idFor = (name, within) => { let id = named(R.names.function, { file: o.file, name: kebab(name) }); if (taken.has(id)) id = named(R.names.taken, { within, name: kebab(name) }); for (let k = 2; taken.has(id); k++) id = `${id.replace(/-\d+$/, '')}-${k}`; taken.add(id); return id; };
  const isFn = (/** @type {any} */ n) => n && (n.type === 'ArrowFunctionExpression' || n.type === 'FunctionExpression');
  const body = tree.body.map((/** @type {any} */ n) => (n.type === 'ExportNamedDeclaration' && n.declaration ? n.declaration : n));
  taken.add(o.file);
  for (const n of body) {
    if (n.type === 'ImportDeclaration') for (const s of n.specifiers) module.set(s.local.name, { kind: 'import', name: s.imported?.name ?? s.local.name, from: n.source.value });
    else if (n.type === 'FunctionDeclaration') module.set(n.id.name, { kind: 'circuit', id: idFor(n.id.name, o.file), node: n });
    else if (n.type === 'VariableDeclaration') for (const d of n.declarations) if (d.id.type === 'Identifier') module.set(d.id.name, isFn(d.init) ? { kind: 'circuit', id: idFor(d.id.name, o.file), node: d.init, decl: d } : { kind: 'module', name: d.id.name });
  }

  /**
   * @typedef {{ id: string, steps: any[], trace: any[], n: number, given: any[], captures: Set<string>, parent: F | null, scopes: Map<string, any>[], guard: string | null, done: string | null, loops: number, kind: string, carried?: string[] }} F
   */
  /** @param {string} id @param {F | null} parent @param {string} kind @returns {F} */
  const fn = (id, parent, kind) => ({ id, steps: [], trace: [], n: 0, given: [], captures: new Set(), parent, scopes: [new Map()], guard: null, done: null, loops: 0, kind });
  /** The condition an effect or a value holds under: the guards, then nothing completed yet. @param {F} F */
  const live = (F) => { const g = F.guard ? P(F.guard) : null, d = F.done ? EQ(P(F.done), null) : null; return g && d ? IF(g, d, false) : g ?? d; };
  /** @param {F} F @param {string} stem @param {any} step @param {any} node @param {string} credit @param {string} form */
  const push = (F, stem, step, node, credit, form) => {
    const name = stem === R.stems.answer ? stem : `${stem}-${++F.n}`;
    // A step's expression is an expression object: a bare value is written as the literal it is.
    const x = step.expression;
    F.steps.push({ name, ...step, ...(x !== undefined && (x === null || typeof x !== 'object') ? { expression: { op: 'literal', value: x } } : {}) });
    F.trace.push({ at: name, by: 'rule', form, rule: R.credits[credit], n: R.revision, line: line(node.start), span: [node.start, node.end], node: node.type });
    return name;
  };
  /** @param {F} F @param {any} node */
  const hole = (F, node) => { holes.push({ circuit: F.id, line: line(node.start), span: [node.start, node.end], node: node.type }); return ABSENT; };
  /** A call to the page's provider. @param {F} F @param {string} action @param {any} fields @param {any} node @param {any[]} [args] the argument nodes, for the relations */
  const host = (F, action, fields, node, args) => {
    const step = { provider: R.provider, expression: { op: 'object', fields: { action, ...fields } } }, w = live(F);
    const name = push(F, R.host[action], w ? { ...step, when: w } : step, node, action === 'fold' ? 'fold' : 'host', `port:${action}`);
    if (args) F.trace[F.trace.length - 1].args = args.map((a) => [a.start, a.end]);
    return name;
  };
  /** @param {F} F @param {any} expr @param {any} node */
  const value = (F, expr, node) => { const w = live(F); return P(push(F, R.stems.value, { expression: w ? IF(w, expr, null) : expr }, node, 'value', `op:${(w ? 'if' : expr?.op) ?? 'literal'}`)); };
  /** @param {F} F @param {any} expr @param {any} node */
  const test = (F, expr, node) => push(F, R.stems.test, { expression: expr }, node, 'test', 'op:if');
  /** The guard of an arm: the test (or its negation) under the guard already holding. @param {F} F @param {any} expr @param {any} node */
  const when = (F, expr, node) => { const e = F.guard ? IF(P(F.guard), expr, false) : expr; return push(F, R.stems.when, { expression: e }, node, 'when', `op:${e.op}`); };
  /** A binding: its value where it holds, what it was before where it doesn't. @param {F} F @param {any} x @param {any} node @param {any} [before] */
  const bind = (F, x, node, before = ABSENT) => { const w = live(F); return push(F, R.stems.let, { expression: w ? IF(w, x, before) : x }, node, 'let', `op:${w ? 'if' : x?.op ?? 'literal'}`); };
  /** @param {F} F @param {string} kind @param {any} v @param {any} node */
  const complete = (F, kind, v, node) => {
    const rec = { op: 'object', fields: { kind, value: v } }, w = live(F);
    F.done = push(F, R.stems.completion, { expression: w ? IF(w, rec, F.done ? P(F.done) : null) : rec }, node, 'completion', `op:${w ? 'if' : 'object'}`);
  };
  /** @param {F} F @param {string} name @param {any} v */
  const declare = (F, name, v) => F.scopes[F.scopes.length - 1].set(name, v);

  /** What a name is, read where it stands. @param {F} F @param {string} name @param {any} node @returns {{ kind: string, v?: any, b?: any }} */
  const resolve = (F, name, node) => {
    for (let i = F.scopes.length - 1; i >= 0; i--) if (F.scopes[i].has(name)) return { kind: 'value', v: F.scopes[i].get(name) };
    for (let up = F.parent; up; up = up.parent) if (up.scopes.some((s) => s.has(name))) { F.captures.add(name); return { kind: 'value', v: P(`captures.${name}`) }; }
    if (module.has(name)) return { kind: 'module', b: module.get(name) };
    if (G.absent.includes(name)) return { kind: 'value', v: ABSENT };
    void node;
    return { kind: 'global' };
  };
  /** Where a captured name stands in its maker, made there too if the maker itself captured it. @param {F} F @param {string} name @param {any} node */
  const operandOf = (F, name, node) => { const r = resolve(F, name, node); return r.kind === 'value' ? r.v : ev(F, { type: 'Identifier', name, start: node.start, end: node.end }); };

  /** @param {F} F @param {any[]} list */
  const args = (F, list) => ({ op: 'array', items: list.map((a) => (a.type === 'SpreadElement' ? { op: 'object', fields: { spread: ev(F, a.argument) } } : { op: 'object', fields: { item: ev(F, a, a.type === 'Identifier' ? undefined : 'callback') } })) });

  /** An expression, as an operand: a literal, a path, or the answer of the step that works it out. @param {F} F @param {any} n @param {string} [hint] @returns {any} */
  function ev(F, n, hint) {
    switch (n.type) {
      case 'Literal': return n.regex ? P(`${host(F, 'pattern', { pattern: n.regex.pattern, flags: n.regex.flags }, n)}.value.item`) : n.value;
      case 'Identifier': {
        const r = resolve(F, n.name, n);
        if (r.kind === 'value') return r.v;
        if (r.kind === 'module') {
          const b = r.b;
          if (b.kind === 'import') return P(`${host(F, 'import', { name: b.name }, n)}.value.item`);
          if (b.kind === 'circuit') return P(`${host(F, 'bind', { circuit: b.id, captures: { op: 'object', fields: {} } }, n)}.value.item`);
          return P(`${host(F, 'module', { name: b.name }, n)}.value.item`);
        }
        return P(`${host(F, 'global', { name: n.name }, n)}.value.item`);
      }
      case 'TemplateLiteral': {
        if (!n.expressions.length) return n.quasis[0].value.cooked;
        /** @type {Record<string, any>} */ const values = {};
        let template = '';
        n.quasis.forEach((/** @type {any} */ q, /** @type {number} */ i) => { template += q.value.cooked; if (i < n.expressions.length) { values[String(i)] = ev(F, n.expressions[i]); template += `{${i}}`; } });
        return value(F, { op: 'format', template, values }, n);
      }
      case 'ChainExpression': return ev(F, n.expression, hint);
      case 'MemberExpression': {
        if (n.object.type === 'Identifier' && G.namespaces.includes(n.object.name) && resolve(F, n.object.name, n).kind === 'global' && !n.computed)
          return P(`${host(F, 'global', { name: `${n.object.name}.${n.property.name}` }, n)}.value.item`);
        const receiver = ev(F, n.object), name = n.computed ? ev(F, n.property) : n.property.name;
        return P(`${host(F, 'read', { receiver, name, ...(n.optional ? { optional: true } : {}) }, n)}.value.item`);
      }
      case 'CallExpression': return call(F, n);
      case 'NewExpression': {
        const name = n.callee.type === 'Identifier' ? n.callee.name : ev(F, n.callee);
        return P(`${host(F, 'construct', { name, args: args(F, n.arguments) }, n, n.arguments)}.value.item`);
      }
      case 'UnaryExpression': {
        if (n.operator === '!') return value(F, NOT(truthy(ev(F, n.argument))), n);
        if (n.operator === 'void') { ev(F, n.argument); return ABSENT; }
        if (n.operator === 'delete' && n.argument.type === 'MemberExpression') {
          const m = n.argument, receiver = ev(F, m.object), name = m.computed ? ev(F, m.property) : m.property.name;
          return P(`${host(F, 'remove', { receiver, name }, n)}.value.item`);
        }
        const op = R.operate.unary[n.operator];
        if (!op) return hole(F, n);
        return P(`${host(F, 'operate', { name: op, args: { op: 'array', items: [{ op: 'object', fields: { item: ev(F, n.argument) } }] } }, n, [n.argument])}.value.item`);
      }
      case 'BinaryExpression': {
        const loose = (/** @type {any} */ x) => (x.type === 'Literal' && x.value === null) || (x.type === 'Identifier' && x.name === 'undefined');
        if ((n.operator === '==' || n.operator === '!=') && (loose(n.left) || loose(n.right))) {
          const x = ev(F, loose(n.right) ? n.left : n.right);
          return value(F, n.operator === '==' ? nullish(x) : NOT(nullish(x)), n);
        }
        const l = ev(F, n.left), r = ev(F, n.right);
        if (n.operator === '===') return value(F, EQ(l, r), n);
        if (n.operator === '!==') return value(F, NOT(EQ(l, r)), n);
        if (!R.operate.binary.includes(n.operator)) return hole(F, n);
        return P(`${host(F, 'operate', { name: n.operator, args: { op: 'array', items: [{ op: 'object', fields: { item: l } }, { op: 'object', fields: { item: r } }] } }, n, [n.left, n.right])}.value.item`);
      }
      case 'LogicalExpression': {
        const a = ev(F, n.left);
        const t = test(F, n.operator === '??' ? nullish(a) : truthy(a), n);
        const g = F.guard;
        F.guard = when(F, n.operator === '||' ? NOT(P(t)) : P(t), n.right);
        const b = ev(F, n.right);
        F.guard = g;
        return value(F, n.operator === '&&' ? IF(P(t), b, a) : n.operator === '||' ? IF(P(t), a, b) : IF(P(t), b, a), n);
      }
      case 'ConditionalExpression': {
        const t = test(F, truthy(ev(F, n.test)), n.test), g = F.guard;
        F.guard = when(F, P(t), n.consequent);
        const a = ev(F, n.consequent);
        F.guard = g;
        F.guard = when(F, NOT(P(t)), n.alternate);
        const b = ev(F, n.alternate);
        F.guard = g;
        return value(F, IF(P(t), a, b), n);
      }
      case 'ObjectExpression': {
        /** @type {any[]} */ const parts = [];
        /** @type {Record<string, any> | null} */ let fields = null;
        /** @type {any[] | null} */ let computed = null;
        const flush = () => { if (fields) parts.push({ op: 'object', fields }); if (computed) parts.push({ op: 'object-from-entries', value: { op: 'array', items: computed } }); fields = null; computed = null; };
        for (const p of n.properties) {
          if (p.type === 'SpreadElement') { flush(); parts.push(ev(F, p.argument)); continue; }
          const v = p.kind !== 'init' ? hole(F, p) : ev(F, p.value, p.computed ? 'callback' : p.key.name ?? String(p.key.value));
          if (p.computed) { if (fields) flush(); (computed ??= []).push({ op: 'array', items: [ev(F, p.key), v] }); }
          else { if (computed) flush(); (fields ??= {})[p.key.name ?? String(p.key.value)] = v; }
        }
        flush();
        return value(F, parts.length === 1 && parts[0].op === 'object' ? parts[0] : { op: 'merge', values: parts.length ? parts : [{ op: 'object', fields: {} }] }, n);
      }
      case 'ArrayExpression': {
        const spread = n.elements.some((/** @type {any} */ x) => x?.type === 'SpreadElement');
        const items = n.elements.map((/** @type {any} */ x) => (x === null ? null : x.type === 'SpreadElement' ? ev(F, x.argument) : spread ? { op: 'array', items: [ev(F, x)] } : ev(F, x)));
        return value(F, spread ? { op: 'flat-map', from: { op: 'array', items }, as: 'part', value: P('part') } : { op: 'array', items }, n);
      }
      case 'ArrowFunctionExpression': case 'FunctionExpression': return closure(F, n, hint ?? 'callback');
      case 'AssignmentExpression': return assign(F, n);
      case 'UpdateExpression': {
        // A member counts on the page: read it, add one, write it back. A name of the function's own is bound again.
        const a = n.argument;
        if (a.type !== 'Identifier' && a.type !== 'MemberExpression') return hole(F, n);
        const receiver = a.type === 'MemberExpression' ? ev(F, a.object) : null, name = a.type === 'MemberExpression' ? (a.computed ? ev(F, a.property) : a.property.name) : a.name;
        const before = a.type === 'MemberExpression' ? P(`${host(F, 'read', { receiver, name }, a)}.value.item`) : ev(F, a);
        const after = P(`${host(F, 'operate', { name: n.operator[0], args: { op: 'array', items: [{ op: 'object', fields: { item: before } }, { op: 'object', fields: { item: 1 } }] } }, n, [a])}.value.item`);
        if (a.type === 'MemberExpression') host(F, 'write', { receiver, name, value: after }, n);
        else rebind(F, a.name, after, n);
        return n.prefix ? after : before;
      }
      case 'SequenceExpression': { let last = ABSENT; for (const x of n.expressions) last = ev(F, x); return last; }
      default: return hole(F, n);
    }
  }

  /** A name given a new value: a new binding in the scope that declared it. @param {F} F @param {string} name @param {any} v @param {any} node */
  function rebind(F, name, v, node) {
    for (let i = F.scopes.length - 1; i >= 0; i--) if (F.scopes[i].has(name)) { F.scopes[i].set(name, P(bind(F, v, node, F.scopes[i].get(name)))); return true; }
    hole(F, node);
    return false;
  }

  /** @param {F} F @param {any} n */
  function assign(F, n) {
    if (n.operator !== '=') return hole(F, n);
    if (n.left.type === 'Identifier') { const v = ev(F, n.right); rebind(F, n.left.name, v, n); return v; }
    if (n.left.type === 'MemberExpression') {
      const receiver = ev(F, n.left.object), name = n.left.computed ? ev(F, n.left.property) : n.left.property.name, v = ev(F, n.right);
      host(F, 'write', { receiver, name, value: v }, n);
      return v;
    }
    return hole(F, n);
  }

  /** @param {F} F @param {any} n */
  function call(F, n) {
    const c = n.callee.type === 'ChainExpression' ? n.callee.expression : n.callee;
    if (c.type === 'Identifier') {
      const r = resolve(F, c.name, c);
      if (r.kind === 'module' && r.b.kind === 'circuit') {
        const params = (r.b.node.params ?? []).map((/** @type {any} */ p, /** @type {number} */ i) => { const id = p.type === 'Identifier' ? p.name : p.type === 'AssignmentPattern' && p.left.type === 'Identifier' ? p.left.name : ''; return givenRe.test(id) ? id : `arg-${i + 1}`; });
        /** @type {Record<string, any>} */ const input = {};
        n.arguments.forEach((/** @type {any} */ a, /** @type {number} */ i) => { if (i < params.length && a.type !== 'SpreadElement') input[params[i]] = ev(F, a, 'callback'); else ev(F, a); });
        const w = live(F), step = { runs: r.b.id, expression: { op: 'object', fields: input } };
        const name = push(F, R.stems.runs, w ? { ...step, when: w } : step, n, 'runs', 'port:runs');
        F.trace[F.trace.length - 1].args = n.arguments.map((/** @type {any} */ a) => [a.start, a.end]);
        return P(`${name}.value`);
      }
      if (r.kind === 'module' && r.b.kind === 'import') return P(`${host(F, 'import', { name: r.b.name, args: args(F, n.arguments) }, n, n.arguments)}.value.item`);
      if (r.kind === 'global' && G.functions.includes(c.name)) return P(`${host(F, 'static', { name: c.name, args: args(F, n.arguments) }, n, n.arguments)}.value.item`);
    }
    if (c.type === 'MemberExpression') {
      if (c.object.type === 'Identifier' && !c.computed && G.namespaces.includes(c.object.name) && resolve(F, c.object.name, c).kind === 'global')
        return P(`${host(F, 'static', { name: `${c.object.name}.${c.property.name}`, args: args(F, n.arguments) }, n, n.arguments)}.value.item`);
      const receiver = ev(F, c.object), name = c.computed ? ev(F, c.property) : c.property.name;
      const optional = !!(c.optional || n.optional);
      return P(`${host(F, 'method', { receiver, name, optional, args: args(F, n.arguments.map((/** @type {any} */ a) => a)) }, n, n.arguments)}.value.item`);
    }
    const f = ev(F, c);
    return P(`${host(F, 'apply', { function: f, args: args(F, n.arguments) }, n, n.arguments)}.value.item`);
  }

  /** A function made inside another: a circuit of its own, bound where it's made with what it captures. @param {F} F @param {any} n @param {string} name */
  function closure(F, n, name) {
    const anonymous = name === 'callback' || !name;
    const id = anonymous ? nextCallback(F, n) : idFor(name, F.id);
    const C = fn(id, F, 'closure');
    lower(C, n, anonymous ? R.names.says.callback.replace('{use}', name || 'callback').replace('{line}', String(line(n.start))) : name);
    const captures = /** @type {Record<string, any>} */ ({});
    for (const c of C.captures) captures[c] = operandOf(F, c, n);
    return P(`${host(F, 'bind', { circuit: id, captures: { op: 'object', fields: captures } }, n)}.value.item`);
  }
  /** @param {F} F @param {any} n */
  function nextCallback(F, n) {
    const use = n.__use ?? 'callback';
    let id = named(R.names.callback, { within: F.id, use: kebab(use) });
    for (let k = 2; taken.has(id); k++) id = `${named(R.names.callback, { within: F.id, use: kebab(use) })}-${k}`;
    taken.add(id);
    return id;
  }

  /** A pattern given a value: each name it binds, read off the value. @param {F} F @param {any} p @param {any} v @param {any} node */
  function destructure(F, p, v, node) {
    if (p.type === 'Identifier') { declare(F, p.name, P(bind(F, v, node))); return; }
    if (p.type === 'AssignmentPattern') {
      const t = test(F, EQ(v, ABSENT), p), g = F.guard;
      F.guard = when(F, P(t), p.right);
      const d = ev(F, p.right);
      F.guard = g;
      destructure(F, p.left, value(F, IF(P(t), d, v), p), node);
      return;
    }
    const recv = (/** @type {string} */ name) => { if (node?.type === 'VariableDeclarator' && node.init) F.trace[F.trace.findIndex((/** @type {any} */ t) => t.at === name)].recv = [node.init.start, node.init.end]; return name; };
    if (p.type === 'ArrayPattern') { p.elements.forEach((/** @type {any} */ e, /** @type {number} */ i) => { if (e) destructure(F, e, P(`${recv(host(F, 'read', { receiver: v, name: i }, e))}.value.item`), e); }); return; }
    if (p.type === 'ObjectPattern') {
      for (const q of p.properties) {
        if (q.type !== 'Property' || q.computed) { hole(F, q); continue; }
        destructure(F, q.value, P(`${recv(host(F, 'read', { receiver: v, name: q.key.name ?? String(q.key.value) }, q))}.value.item`), q);
      }
      return;
    }
    hole(F, p);
  }

  /** @param {F} F @param {any[]} list */
  function block(F, list) {
    F.scopes.push(new Map());
    // A function declared in a block can be called before it is reached: bound first.
    for (const s of list) if (s.type === 'FunctionDeclaration') declare(F, s.id.name, P(bind(F, closure(F, s, s.id.name), s)));
    for (const s of list) { if (s.type === 'FunctionDeclaration') continue; if (stmt(F, s) === 'stop') break; }
    F.scopes.pop();
  }

  /** @param {F} F @param {any} n @returns {string | void} */
  function stmt(F, n) {
    // A design case's writing leaves out the statements it names (o.omit, by range): nothing is written for them, as a writer that missed them.
    if (o.omit?.some((/** @type {number[]} */ r) => r[0] === n.start && r[1] === n.end)) return;
    switch (n.type) {
      case 'BlockStatement': block(F, n.body); return;
      case 'EmptyStatement': return;
      case 'ExpressionStatement': ev(F, n.expression); return;
      case 'VariableDeclaration':
        for (const d of n.declarations) {
          if (d.init && isFn(d.init) && d.id.type === 'Identifier') { declare(F, d.id.name, P(bind(F, closure(F, d.init, d.id.name), d))); continue; }
          const v = d.init ? ev(F, d.init) : ABSENT;
          if (d.id.type === 'Identifier') declare(F, d.id.name, P(bind(F, v, d)));
          else destructure(F, d.id, v, d);
        }
        return;
      case 'ReturnStatement': complete(F, 'return', n.argument ? ev(F, n.argument) : ABSENT, n); return;
      case 'ThrowStatement': complete(F, 'throw', ev(F, n.argument), n); return;
      case 'ContinueStatement': complete(F, 'continue', null, n); return;
      case 'BreakStatement': if (F.kind === 'loop') complete(F, 'break', null, n); return 'stop';
      case 'IfStatement': {
        const t = test(F, truthy(ev(F, n.test)), n.test), g = F.guard;
        F.guard = when(F, P(t), n.consequent);
        stmt(F, n.consequent);
        F.guard = g;
        if (n.alternate) { F.guard = when(F, NOT(P(t)), n.alternate); stmt(F, n.alternate); F.guard = g; }
        return;
      }
      case 'SwitchStatement': {
        const d = ev(F, n.discriminant), g = F.guard;
        /** @type {string[]} */ const matched = [];
        /** @type {any[]} */ let pending = [];
        for (const c of n.cases) {
          if (c.test) pending.push(c.test);
          if (!c.consequent.length) continue;
          let t;
          if (pending.length) {
            const eqs = pending.map((x) => EQ(d, ev(F, x)));
            const v = value(F, eqs.reduce((a, e) => (a ? IF(a, true, e) : e), null), c);
            t = test(F, truthy(v), c);
          } else {
            const v = value(F, matched.reduce((/** @type {any} */ a, m) => (a ? IF(a, true, P(m)) : P(m)), null) ?? false, c);
            t = test(F, NOT(truthy(v)), c);
          }
          matched.push(t);
          pending = [];
          F.guard = when(F, P(t), c);
          F.scopes.push(new Map());
          for (const s of c.consequent) if (stmt(F, s) === 'stop') break;
          F.scopes.pop();
          F.guard = g;
        }
        return;
      }
      case 'ForOfStatement': loop(F, n); return;
      case 'FunctionDeclaration': declare(F, n.id.name, P(bind(F, closure(F, n, n.id.name), n))); return;
      default: hole(F, n);
    }
  }

  /** A for-of: its body a circuit the page folds over the items, carrying each outer name the body gives a new value. @param {F} F @param {any} n */
  function loop(F, n) {
    const items = ev(F, n.right);
    const id = named(R.names.loop, { within: F.id, n: ++F.loops });
    taken.add(id);
    /** @type {string[]} */ const carried = [];
    const outer = (/** @type {string} */ name) => F.scopes.some((s) => s.has(name));
    (function find(/** @type {any} */ x) {
      if (!x || typeof x.type !== 'string' || isFn(x) || x.type === 'FunctionDeclaration') return;
      const t = x.type === 'AssignmentExpression' ? x.left : x.type === 'UpdateExpression' ? x.argument : null;
      if (t?.type === 'Identifier' && outer(t.name) && !carried.includes(t.name)) carried.push(t.name);
      for (const [k, v] of Object.entries(x)) if (k !== 'loc') { if (Array.isArray(v)) v.forEach(find); else if (v && typeof v === 'object') find(v); }
    })(n.body);
    const C = fn(id, F, 'loop');
    C.carried = carried;
    C.given.push({ name: 'item' });
    if (carried.length) C.given.push({ name: 'state', type: 'object' });
    for (const c of carried) declare(C, c, P(`state.${c}`));
    const left = n.left.type === 'VariableDeclaration' ? n.left.declarations[0].id : n.left;
    destructure(C, left, P('item'), n.left);
    stmt(C, n.body);
    finish(C, n, R.names.says.loop.replace('{line}', String(line(n.start))));
    const captures = /** @type {Record<string, any>} */ ({});
    for (const c of C.captures) captures[c] = operandOf(F, c, n);
    const state = /** @type {Record<string, any>} */ ({});
    for (const c of carried) state[c] = operandOf(F, c, n);
    const f = host(F, 'fold', { circuit: id, items, state: { op: 'object', fields: state }, captures: { op: 'object', fields: captures } }, n);
    for (const c of carried) rebind(F, c, P(`${f}.value.item.state.${c}`), n);
    if (C.steps.some((s) => s.name.startsWith(`${R.stems.completion}-`) && JSON.stringify(s.expression).includes('"kind":"return"'))) {
      const out = P(`${f}.value.item.completion`), w = live(F), has = NOT(nullish(out));
      F.done = push(F, R.stems.completion, { expression: IF(w ? IF(w, has, false) : has, out, F.done ? P(F.done) : null) }, n, 'completion', 'op:if');
    }
  }

  /** The circuit's last step: what it answers, and a loop body what it carries. @param {F} C @param {any} n @param {string} says */
  function finish(C, n, says) {
    const c = C.done;
    const v = c ? IF(EQ(P(c), null), ABSENT, P(`${c}.value`)) : ABSENT;
    const fields = C.kind === 'loop'
      ? { state: { op: 'object', fields: Object.fromEntries((C.carried ?? []).map((x) => [x, resolve(C, x, n).v])) }, completion: c ? P(c) : null }
      : { failed: c ? EQ(P(`${c}.kind`), 'throw') : false, value: v };
    push(C, R.stems.answer, { expression: { op: 'object', fields } }, n, 'answer', 'port:answer');
    if (C.captures.size && !C.given.some((g) => g.name === 'captures')) C.given.push({ name: 'captures', type: 'object' });
    sources[C.id] = { id: C.id, given: C.given, steps: C.steps, outcomes: [{ id: 'RETURNED', classification: 'success', when: true }] };
    trace[C.id] = C.trace;
    const at = C.kind === 'loop' && n.body ? n.body : n;
    circuits.push({ id: C.id, port: C.id === o.file ? 'load' : C.id.slice(o.file.length + 1), says, kind: C.kind, within: C.parent?.id ?? null, span: [at.start, at.end], line: line(at.start) });
  }

  /** A function: its parameters given, its body run, its answer. @param {F} C @param {any} n @param {string} says */
  function lower(C, n, says) {
    n.params.forEach((/** @type {any} */ p, /** @type {number} */ i) => {
      // A parameter is given by its own name where that is a name SEJ gives by (names.given), else by its place.
      if (p.type === 'Identifier') { const name = givenRe.test(p.name) ? p.name : `arg-${i + 1}`; C.given.push({ name }); declare(C, p.name, P(name)); return; }
      const name = p.type === 'AssignmentPattern' && p.left.type === 'Identifier' && givenRe.test(p.left.name) ? p.left.name : `arg-${i + 1}`;
      C.given.push({ name });
      if (p.type === 'AssignmentPattern' && p.left.type === 'Identifier') { declare(C, p.left.name, P(name)); destructure(C, p, P(name), p); return; }
      destructure(C, p, P(name), p);
    });
    // A callback's use: the method it is handed to, for its name.
    (function mark(/** @type {any} */ x) {
      if (!x || typeof x.type !== 'string') return;
      if (x.type === 'CallExpression') { const c = x.callee.type === 'ChainExpression' ? x.callee.expression : x.callee; const use = c.type === 'MemberExpression' && !c.computed ? c.property.name : c.type === 'Identifier' ? c.name : 'callback'; for (const a of x.arguments) if (isFn(a)) a.__use = use; }
      if (x.type === 'Property' && isFn(x.value) && !x.computed) x.value.__use = x.key.name ?? String(x.key.value);
      if (x !== n && (isFn(x) || x.type === 'FunctionDeclaration')) return;
      for (const [k, v] of Object.entries(x)) if (k !== 'loc' && k !== '__use') { if (Array.isArray(v)) v.forEach(mark); else if (v && typeof v === 'object') mark(v); }
    })(n.body);
    if (n.body.type === 'BlockStatement') block(C, n.body.body);
    else complete(C, 'return', ev(C, n.body), n.body);
    finish(C, n, says);
  }

  // The module's own circuit keeps its constants; each function is a circuit.
  const M = fn(o.file, null, 'module');
  for (const n of body) if (n.type === 'VariableDeclaration') for (const d of n.declarations) {
    const b = d.id.type === 'Identifier' ? module.get(d.id.name) : null;
    if (b?.kind === 'circuit') continue;
    const v = d.init ? ev(M, d.init) : ABSENT;
    if (d.id.type === 'Identifier') declare(M, d.id.name, P(bind(M, v, d)));
    else destructure(M, d.id, v, d);
  }
  finish(M, tree, o.file);
  for (const [name, b] of module) if (b.kind === 'circuit') lower(fn(b.id, null, 'function'), b.node, name);
  if (o.boundary?.extract?.length) extractOf({ sources, trace, circuits }, o.boundary, R, o.file);
  return { sources, trace, circuits, holes };
}

// ------------------------------------------------------------------ the module's boundary: code written once, run from each place

/** A value as JSON compares it. @param {any} v @returns {string} */
const canon = (v) => (Array.isArray(v) ? `[${v.map(canon).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}` : JSON.stringify(v));
/** A path's root (the step or given it reads) and the rest of it. @param {string} p */
const rootOf = (p) => { const i = p.indexOf('.'); return i < 0 ? [p, ''] : [p.slice(0, i), p.slice(i)]; };
/** Every path an expression reads, rewritten by its root. @param {any} x @param {(root: string, rest: string) => string} f @returns {any} */
const repath = (x, f) => (Array.isArray(x) ? x.map((y) => repath(y, f)) : x && typeof x === 'object'
  ? (x.op === 'path' && typeof x.path === 'string' && !x.from ? { ...x, path: f(...rootOf(x.path)) } : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, repath(v, f)])))
  : x);
/** The roots an expression reads, in order. @param {any} x @param {string[]} out */
const rootsIn = (x, out = []) => { if (Array.isArray(x)) x.forEach((y) => rootsIn(y, out)); else if (x && typeof x === 'object') { if (x.op === 'path' && typeof x.path === 'string' && !x.from) out.push(rootOf(x.path)[0]); else for (const v of Object.values(x)) rootsIn(v, out); } return out; };

/**
 * The module's boundary revision, applied by the writer after it has written every circuit (data: an inspection pair's `boundary`). Each
 * `extract` names one run of steps at each of its sites. They must be the same code: the same forms in the same order over the same values,
 * a site's guard aside (a run whose every step holds under one `when` is that code under its guard). The first site's run is written once
 * as a circuit of its own (`<file>-<as>`), given what the run reads from outside it and answering what is read of it afterwards. At each
 * site, one `runs` step takes the run's place, under the site's guard, named for the first step it replaces; what read a replaced step
 * reads the run's answer. Every other step keeps its name, and the extracted steps keep theirs in the new circuit, so the SEJ before and
 * after differs exactly where the boundary moved. Code no site's run holds the same way is refused, never written.
 * @param {{ sources: Record<string, any>, trace: Record<string, any[]>, circuits: any[] }} w @param {any} boundary @param {any} R @param {string} file
 */
export function extractOf(w, boundary, R, file) {
  const stem = (/** @type {string} */ n) => n.replace(/-\d+$/, '');
  for (const x of boundary.extract) {
    const id = named(R.names.function, { file, name: x.as });
    if (w.sources[id]) throw new Error(`${id}: the boundary names a circuit the file already has`);
    const sites = x.sites.map((/** @type {any} */ s) => {
      const cid = named(R.names.function, { file, name: s.circuit }), src = w.sources[cid];
      if (!src) throw new Error(`${x.as}: no circuit ${cid}`);
      const names = src.steps.map((/** @type {any} */ st) => st.name), i = names.indexOf(s.from), j = names.indexOf(s.to);
      if (i < 0 || j < i) throw new Error(`${x.as}: ${s.from} to ${s.to} is no run of ${cid}`);
      const run = src.steps.slice(i, j + 1), whens = new Set(run.filter((/** @type {any} */ st) => st.when).map((/** @type {any} */ st) => canon(st.when)));
      if (whens.size > 1) throw new Error(`${x.as}: the run in ${cid} isn't under one guard`);
      const guard = run.find((/** @type {any} */ st) => st.when)?.when ?? null;
      // The code under its guard: the guard taken off each step, and off each value the writer worked out only where it holds.
      const bare = run.map((/** @type {any} */ st) => {
        const { when, ...rest } = st, e = st.expression;
        const off = guard && e?.op === 'if' && canon(e.when) === canon(guard) && (e.else === null || canon(e.else) === canon({ op: 'literal', value: null }));
        return { ...rest, expression: off ? e.then : e };
      });
      return { cid, src, i, j, run, bare, guard, inside: new Set(run.map((/** @type {any} */ st) => st.name)) };
    });
    const body = sites[0];
    // Each site's run against the first's: step by step, a name inside the run for the name in the same place, a value from outside the
    // run for the same one every time it is read.
    const outside = sites.map((/** @type {any} */ s) => {
      if (s.bare.length !== body.bare.length) throw new Error(`${x.as}: ${s.cid} holds ${s.bare.length} steps where ${body.cid} holds ${body.bare.length}`);
      /** @type {Map<string, string>} */ const sigma = new Map();
      const place = new Map(s.bare.map((/** @type {any} */ st, /** @type {number} */ k) => [st.name, body.bare[k].name]));
      /** @param {any} a @param {any} b @returns {boolean} */
      const same = (a, b) => {
        if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((y, k) => same(y, b[k]));
        if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return canon(a) === canon(b);
        if (a.op === 'path' && b.op === 'path' && typeof a.path === 'string' && !a.from && !b.from) {
          const [ra, ta] = rootOf(a.path), [rb, tb] = rootOf(b.path);
          if (ta !== tb) return false;
          if (s.inside.has(ra)) return place.get(ra) === rb;
          if (body.inside.has(rb)) return false;
          if (sigma.has(ra)) return sigma.get(ra) === rb;
          sigma.set(ra, rb);
          return true;
        }
        const ka = Object.keys(a).sort(), kb = Object.keys(b).sort();
        return canon(ka) === canon(kb) && ka.every((k) => same(a[k], b[k]));
      };
      s.bare.forEach((/** @type {any} */ st, /** @type {number} */ k) => {
        const b = body.bare[k];
        if (stem(st.name) !== stem(b.name) || (st.provider ?? null) !== (b.provider ?? null) || (st.runs ?? null) !== (b.runs ?? null) || !same(st.expression, b.expression))
          throw new Error(`${x.as}: ${s.cid} › ${st.name} isn't the code of ${body.cid} › ${b.name}`);
      });
      return new Map([...sigma].map(([site, own]) => [own, site]));
    });
    // What the run reads from outside it is what the new circuit is given; what is read of it afterwards, at any site, is what it answers.
    const given = [...new Set(body.bare.flatMap((/** @type {any} */ st) => rootsIn(st.expression)).filter((r) => !body.inside.has(r)))];
    const read = (/** @type {any} */ s) => [...new Set([...s.src.steps.slice(s.j + 1), ...s.src.outcomes].flatMap((st) => rootsIn(st)).filter((r) => s.inside.has(r)))];
    const answers = [...new Set(sites.flatMap((/** @type {any} */ s, /** @type {number} */ k) => read(s).map((r) => body.bare[s.run.findIndex((/** @type {any} */ st) => st.name === r)].name)))]
      .sort((a, b) => body.bare.findIndex((/** @type {any} */ st) => st.name === a) - body.bare.findIndex((/** @type {any} */ st) => st.name === b));
    if (!answers.length) throw new Error(`${x.as}: nothing reads what the run works out`);
    const P = (/** @type {string} */ p) => ({ op: 'path', path: p });
    const value = answers.length === 1 ? P(answers[0]) : { op: 'object', fields: Object.fromEntries(answers.map((a) => [a, P(a)])) };
    w.sources[id] = { id, given: given.map((name) => ({ name })), steps: [...body.bare, { name: R.stems.answer, expression: { op: 'object', fields: { failed: false, value } } }], outcomes: [{ id: 'RETURNED', classification: 'success', when: true }] };
    const bodyTrace = w.trace[body.cid].filter((t) => body.inside.has(t.at));
    w.trace[id] = bodyTrace;
    const lo = Math.min(...bodyTrace.map((t) => t.span[0])), hi = Math.max(...bodyTrace.map((t) => t.span[1]));
    w.circuits.push({ id, port: x.as, says: x.says, kind: 'function', within: null, span: [lo, hi], line: Math.min(...bodyTrace.map((t) => t.line)), boundary: boundary.revision });
    // Each site runs it in the run's place.
    sites.forEach((/** @type {any} */ s, /** @type {number} */ k) => {
      const call = `${R.stems.runs}-${s.run[0].name.match(/-(\d+)$/)[1]}`, back = outside[k];
      const step = { name: call, runs: id, expression: { op: 'object', fields: Object.fromEntries(given.map((g) => [g, P(back.get(g) ?? g)])) }, ...(s.guard ? { when: s.guard } : {}) };
      const own = new Map(s.run.map((/** @type {any} */ st, /** @type {number} */ q) => [st.name, body.bare[q].name]));
      const rewire = (/** @type {any} */ x) => repath(x, (root, rest) => (s.inside.has(root) ? `${call}.value${answers.length === 1 ? '' : `.${own.get(root)}`}${rest}` : `${root}${rest}`));
      s.src.steps = [...s.src.steps.slice(0, s.i), step, ...s.src.steps.slice(s.j + 1).map(rewire)];
      s.src.outcomes = s.src.outcomes.map(rewire);
      const tr = w.trace[s.cid], spans = tr.filter((t) => s.inside.has(t.at));
      const at = { at: call, by: 'rule', form: 'port:runs', rule: R.credits.runs, n: R.revision, boundary: boundary.revision, line: Math.min(...spans.map((t) => t.line)), span: [Math.min(...spans.map((t) => t.span[0])), Math.max(...spans.map((t) => t.span[1]))], node: spans.find((t) => t.at === s.run.at(-1).name)?.node ?? 'CallExpression' };
      const first = tr.findIndex((t) => s.inside.has(t.at));
      w.trace[s.cid] = [...tr.slice(0, first).filter((t) => !s.inside.has(t.at)), at, ...tr.slice(first).filter((t) => !s.inside.has(t.at))];
    });
  }
}

// ------------------------------------------------------------------ the reading and the writing, as the inspection reads them

/** Every node of a syntax tree, in source order, each with its parent and the member of the parent it is. @param {any} root */
export function nodesOf(root) {
  /** @type {{ node: any, parent: any, key: string }[]} */
  const out = [];
  const walk = (/** @type {any} */ n, /** @type {any} */ parent, /** @type {string} */ key) => {
    out.push({ node: n, parent, key });
    for (const [k, v] of Object.entries(n)) {
      if (k === 'loc') continue;
      if (Array.isArray(v)) { for (const x of v) if (x && typeof x.type === 'string') walk(x, n, k); }
      else if (v && typeof v === 'object' && typeof v.type === 'string') walk(v, n, k);
    }
  };
  walk(root, null, '');
  return out;
}

/**
 * The reading of the whole file, every line of which a person can select in: each token (acorn's label, kw:<keyword> for a keyword, comment for a comment), each
 * construct (its type, kind, the construct it is inside, the one a click on it lifts to, a word for the breadcrumb).
 * @param {string} code @param {any} options @param {any} C data/inspect.json constructs
 */
export function readingOf(code, options, C) {
  /** @type {any[]} */ const toks = [], notes = [];
  const tree = parse(code, { ...options, onToken: toks, onComment: notes }), all = nodesOf(tree);
  const starts = [0];
  for (let i = 0; i < code.length; i++) if (code[i] === '\n') starts.push(i + 1);
  const lineAt = (/** @type {number} */ o) => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (starts[m] <= o) lo = m; else hi = m - 1; } return lo + 1; };
  const from = 1, to = code.endsWith('\n') ? starts.length - 1 : starts.length, lo = 0, hi = code.length;
  // A word the language reads as a keyword only where it stands (let declaring, of in a for…of) is labelled as the keyword it is there.
  const lets = new Set(all.filter((x) => x.node.type === 'VariableDeclaration' && x.node.kind === 'let').map((x) => x.node.start));
  const ofs = all.filter((x) => x.node.type === 'ForOfStatement').map((x) => [x.node.left.end, x.node.right.start]);
  const label = (/** @type {any} */ t) => (t.type.keyword ? `kw:${t.type.keyword}` : t.type.label === 'name' && t.value === 'let' && lets.has(t.start) ? 'kw:let' : t.type.label === 'name' && t.value === 'of' && ofs.some(([a, b]) => t.start >= a && t.end <= b) ? 'kw:of' : t.type.label);
  const tokens = [...toks.filter((t) => t.type.label !== 'eof').map((t) => ({ s: t.start, e: t.end, k: label(t) })), ...notes.map((c) => ({ s: c.start, e: c.end, k: 'comment' }))]
    .sort((a, b) => a.s - b.s).map((t) => { const l = lineAt(t.s); return { ...t, l, c: t.s - starts[l - 1] + 1 }; });
  // The constructs: every node of a kind a person can select that holds a token here, or holds one that does.
  const kept = all.filter((x) => C.kinds[x.node.type] && x.node.end > lo && x.node.start < hi);
  const index = new Map(kept.map((x, i) => [x.node, i]));
  const parentOf = new Map(all.map((x) => [x.node, x]));
  const upOf = (/** @type {any} */ n) => { for (let p = parentOf.get(n)?.parent; p; p = parentOf.get(p)?.parent) if (index.has(p)) return /** @type {number} */ (index.get(p)); return -1; };
  const text = (/** @type {any} */ n, /** @type {number} */ most) => { const t = code.slice(n.start, n.end).replace(/\s+/g, ' '); return t.length > most ? `${t.slice(0, most - 1)}…` : t; };
  const nameOf = (/** @type {any} */ x) => {
    const n = x.node, kind = C.kinds[n.type];
    if (kind === 'function') return n.id?.name ?? (x.parent?.type === 'VariableDeclarator' ? x.parent.id.name : x.parent?.type === 'Property' ? x.parent.key.name ?? text(x.parent.key, 20) : kind);
    if (n.type === 'IfStatement') return `if (${text(n.test, 24)})`;
    return text(n, 28);
  };
  const nodes = kept.map((x) => {
    const n = x.node, lift = n.type === 'Identifier' ? C.lift.find((/** @type {any} */ r) => r.node === n.type && r.as === x.key && (r.computed === undefined || x.parent?.computed === r.computed)) : null;
    return { s: n.start, e: n.end, t: n.type, k: C.kinds[n.type], up: upOf(n), lift: lift ? (index.get(x.parent) ?? upOf(n)) : -1, name: nameOf(x) };
  });
  // What the source index counts from the original: every arm a branch can take, and every exit.
  const arms = all.flatMap((x) => {
    const n = x.node;
    if (n.type === 'IfStatement') return [{ s: n.consequent.start, e: n.consequent.end, of: n.start, k: 'then' }, ...(n.alternate ? [{ s: n.alternate.start, e: n.alternate.end, of: n.start, k: 'else' }] : [])];
    if (n.type === 'ConditionalExpression') return [{ s: n.consequent.start, e: n.consequent.end, of: n.start, k: 'then' }, { s: n.alternate.start, e: n.alternate.end, of: n.start, k: 'else' }];
    if (n.type === 'LogicalExpression') return [{ s: n.right.start, e: n.right.end, of: n.start, k: n.operator }];
    return [];
  });
  const exits = all.filter((x) => x.node.type === 'ReturnStatement' || x.node.type === 'ThrowStatement').map((x) => ({ s: x.node.start, e: x.node.end, k: x.node.type === 'ThrowStatement' ? 'throw' : 'return' }));
  // The heads of functions: what names a circuit and what it is given (a declared name, its parameters, the arrow), which run nothing.
  const fnTypes = ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'];
  const heads = [...all.filter((x) => fnTypes.includes(x.node.type)).map((x) => ({ s: x.node.start, e: x.node.body.start })),
    ...all.filter((x) => x.node.type === 'VariableDeclarator' && x.node.init && fnTypes.includes(x.node.init.type)).map((x) => ({ s: x.node.id.start, e: x.node.init.start }))];
  return { lines: [from, to], tokens, nodes, arms, exits, heads };
}



/**
 * The writing as a reviewer reads it: each circuit with its source and its trace, outer before inner in the file's order, and how many
 * steps each line is credited with, by circuit. @param {{ sources: any, trace: any, circuits: any[] }} w what writeController wrote
 */
export function writingOf(w) {
  const circuits = [...w.circuits].sort((a, b) => a.span[0] - b.span[0] || b.span[1] - a.span[1]).map((x) => ({ ...x, source: w.sources[x.id], trace: w.trace[x.id] }));
  /** @type {Record<number, Record<string, number>>} */
  const credits = {};
  for (const x of circuits) for (const t of x.trace) ((credits[t.line] ??= {})[x.id] = (credits[t.line][x.id] ?? 0) + 1);
  return { circuits, credits };
}

/**
 * The files after a pair's edits: each edit found exactly once on its line and replaced there.
 * @param {Record<string, string>} files @param {any[]} edits @param {string} where
 */
export function editsOf(files, edits, where) {
  /** @type {Record<string, string>} */
  const out = { ...files };
  for (const e of edits) {
    const text = out[e.file];
    if (text === undefined) throw new Error(`${where}: edits ${e.file}, which it doesn't hold`);
    const lines = text.split('\n'), l = lines[e.line - 1] ?? '';
    if (l.split(e.find).length !== 2) throw new Error(`${where}: ${e.file} line ${e.line} doesn't hold ${JSON.stringify(e.find)} once`);
    lines[e.line - 1] = l.replace(e.find, () => e.put);
    out[e.file] = lines.join('\n');
  }
  return out;
}

