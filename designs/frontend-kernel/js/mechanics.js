// @ts-check
/**
 * A file's mechanics, detected by rule: the file is parsed into its syntax tree (acorn, ESTree), and every node is tested against the rules of
 * data/mechanics.json, each a node type and what it must hold (its operator, its callee, what it changes, what it is inside). What a rule
 * matches is a detection, with the rule, the mechanic or effect it finds and where it stands in the file. A node no rule matches is read
 * plainly when its kind is one SEJ says directly (`reads`); any other is left to the model, and the reading lists it. Nothing here names a
 * construct, a mechanic or a file: the same text and the same rules give the same detections, in the browser and in Node.
 *
 *   import { detect } from './mechanics.js';
 *   detect(text, M) → { members, found, plain, model, nodes }
 *   formsIn(edit) → { forms, names, spec }   scopeOf(found, note, members) → [detections, nearest first]   authorOf(forms, scope, M) → [{ form, by, of, rule, line }]
 *     members  [{ name, kind, line, end, mechanics, effects }]   each function, class and function-holding constant at the top of the file
 *     found    [{ rule, of, family, line, col, end, endCol, member, in, text }]   every detection, in the order it stands in the file
 *     plain    how many nodes were read plainly;  model  [{ node, line, col, member, text }] the nodes left to the model;  nodes  how many in all
 */
import { parse } from '../vendor/acorn/acorn.mjs';

const FUNCTIONS = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);

/** The dotted name of a callee or member chain: JSON.stringify, this.timeline.frames.find; '' where a link isn't a plain name. @param {any} n @returns {string} */
function dotted(n) {
  if (!n) return '';
  if (n.type === 'Identifier') return n.name;
  if (n.type === 'ThisExpression') return 'this';
  if (n.type === 'MemberExpression' && !n.computed) { const o = dotted(n.object); return o ? `${o}.${n.property.name}` : ''; }
  return '';
}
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
/** Each parameter's default, by the name it binds. @param {any[]} params @returns {Map<string, any>} */
function defaultsOf(params) {
  /** @type {Map<string, any>} */
  const out = new Map();
  const walk = (/** @type {any} */ p) => {
    if (!p) return;
    if (p.type === 'AssignmentPattern') { for (const n of namesOf(p.left)) out.set(n, p.right); walk(p.left); }
    else if (p.type === 'ObjectPattern') for (const q of p.properties) walk(q.type === 'RestElement' ? q : q.value);
    else if (p.type === 'ArrayPattern') p.elements.forEach(walk);
  };
  params.forEach(walk);
  return out;
}
/** The children of a node, in source order. @param {any} n @returns {any[]} */
function childrenOf(n) {
  const out = [];
  for (const k of Object.keys(n)) {
    if (k === 'loc' || k === 'start' || k === 'end' || k === 'type' || k === 'range') continue;
    const v = n[k];
    if (Array.isArray(v)) { for (const c of v) if (c && typeof c.type === 'string') out.push(c); }
    else if (v && typeof v.type === 'string') out.push(v);
  }
  return out.sort((a, b) => a.start - b.start);
}
/** What a function declares in its own body (not in the functions inside it), with how. @param {any} fn @returns {Map<string, string>} */
function declaredIn(fn) {
  /** @type {Map<string, string>} */
  const out = new Map();
  for (const p of fn.params ?? []) for (const n of namesOf(p)) out.set(n, 'param');
  const walk = (/** @type {any} */ n) => {
    if (n !== fn && FUNCTIONS.has(n.type)) { if (n.type === 'FunctionDeclaration' && n.id) out.set(n.id.name, 'function'); return; }
    if (n.type === 'VariableDeclaration') for (const d of n.declarations) for (const name of namesOf(d.id)) out.set(name, n.kind);
    if (n.type === 'ClassDeclaration' && n.id && n !== fn) { out.set(n.id.name, 'class'); return; }
    for (const c of childrenOf(n)) walk(c);
  };
  walk(fn.type === 'Program' ? fn : fn.body);
  return out;
}

/**
 * @param {string} text  the file's text
 * @param {any} M        data/mechanics.json
 */
export function detect(text, M) {
  const ast = /** @type {any} */ (parse(text, M.parser.options));
  const rules = [
    ...M.mechanics.flatMap((/** @type {any} */ m) => m.rules.map((/** @type {any} */ r) => ({ ...r, of: m.id, family: 'mechanic' }))),
    ...M.effects.flatMap((/** @type {any} */ e) => e.rules.map((/** @type {any} */ r) => ({ ...r, of: e.id, family: 'effect' }))),
  ];
  const plainKinds = new Set(M.reads.flatMap((/** @type {any} */ r) => r.node));
  /** @type {Map<string, string>} */
  const imported = new Map();
  for (const n of ast.body) if (n.type === 'ImportDeclaration') for (const s of n.specifiers) imported.set(s.local.name, n.source.value);

  // Members: each function, class and function-holding constant at the top of the file.
  const members = [];
  for (const top of ast.body) {
    const n = top.type === 'ExportNamedDeclaration' || top.type === 'ExportDefaultDeclaration' ? top.declaration : top;
    if (!n) continue;
    if ((n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') && n.id) members.push({ name: n.id.name, kind: n.type === 'ClassDeclaration' ? 'class' : 'function', start: n.start, endAt: n.end, line: n.loc.start.line, end: n.loc.end.line });
    if (n.type === 'VariableDeclaration') for (const d of n.declarations) if (d.id.type === 'Identifier' && d.init && FUNCTIONS.has(d.init.type)) members.push({ name: d.id.name, kind: 'function', start: d.start, endAt: d.end, line: d.loc.start.line, end: d.loc.end.line });
  }
  const memberAt = (/** @type {number} */ at) => members.find((m) => m.start <= at && at < m.endAt)?.name ?? null;
  const excerpt = (/** @type {any} */ n) => text.slice(n.start, n.end).split('\n')[0].trim().slice(0, 96);

  /** @typedef {{ node: any, declared: Map<string, string>, defaults: Map<string, any>, name: string | null }} Frame */
  /** @type {Frame[]} */
  const frames = [{ node: ast, declared: declaredIn(ast), defaults: new Map(), name: null }];
  /** @type {any[]} */ const stack = [];
  /** @type {{ held: Set<string>, defaults: Map<string, any> }[]} */ const classes = [];
  /** @type {any[]} */ const found = [];
  /** @type {any[]} */ const handed = [];
  /** @type {any[]} */ const model = [];
  let plain = 0, nodes = 0;

  /** Where a name is bound: its frame's depth (0 the module) and how, or null where the file doesn't bind it. @param {string} name */
  const resolve = (name) => { for (let i = frames.length - 1; i >= 0; i--) { const k = frames[i].declared.get(name); if (k) return { depth: i, kind: k }; } return null; };
  /** What an assignment, an update or a method call changes. @param {any} t @returns {string | null} */
  const targetOf = (t) => {
    let root = t, member = false;
    while (root && root.type === 'MemberExpression') { root = root.object; member = true; }
    if (!root) return null;
    if (root.type === 'ThisExpression') return 'this';
    if (root.type !== 'Identifier') return null;
    const r = resolve(root.name);
    if (!r) return null;
    const own = r.depth === frames.length - 1;
    if (own) return 'local';
    if (member) return 'outer-member';
    return r.kind === 'let' || r.kind === 'var' ? 'outer' : null;
  };
  /** Whether a node is a call of something this function, an enclosing one or the class's constructor was handed, and that thing's default. @param {any} n */
  const handedOf = (n) => {
    const c = n.callee;
    if (c.type === 'Identifier') {
      for (let i = frames.length - 1; i >= 1; i--) if (frames[i].declared.get(c.name) === 'param') return { default: frames[i].defaults.get(c.name) ?? null };
      return null;
    }
    if (c.type === 'MemberExpression' && !c.computed && c.object.type === 'ThisExpression' && classes.length) {
      const k = classes[classes.length - 1];
      if (k.held.has(c.property.name)) return { default: k.defaults.get(c.property.name) ?? null };
    }
    return null;
  };
  /** @param {any} root @param {any} f */
  const holds = (root, f) => {
    let hit = false;
    const walk = (/** @type {any} */ n) => {
      if (hit) return;
      if (f.node.includes(n.type)
        && (!f.operator || f.operator.includes(n.operator))
        && (!f.callee || (n.type === 'CallExpression' && calleeIs(n, f.callee)))
        && (!('literal' in f) || (n.type === 'Literal' && n.value === f.literal && n.raw === String(f.literal)))) { hit = true; return; }
      for (const c of childrenOf(n)) walk(c);
    };
    walk(root);
    return hit;
  };
  /** @param {any} n @param {string[]} names */
  const calleeIs = (n, names) => {
    const c = n.callee, full = dotted(c), method = c.type === 'MemberExpression' && !c.computed ? c.property.name : null;
    return names.some((x) => (x.startsWith('.') ? method === x.slice(1) : full === x));
  };
  /** Whether a rule matches a node, its parent the last of the stack. @param {any} r @param {any} n */
  const matches = (r, n) => {
    if (!r.node.includes(n.type)) return false;
    if (r.operator && !r.operator.includes(n.operator)) return false;
    if (r.callee && !calleeIs(n, r.callee)) return false;
    if (r.new && !(n.callee?.type === 'Identifier' && r.new.includes(n.callee.name))) return false;
    if (r.member) {
      const parent = stack[stack.length - 1];
      if (parent?.type === 'MemberExpression' && parent.object === n) return false;
      const d = dotted(n);
      if (!r.member.some((/** @type {string} */ x) => d === x || d.startsWith(`${x}.`))) return false;
    }
    if (r.right && !r.right.includes(n.right?.type)) return false;
    if (r.first && !r.first.includes(n.arguments?.[0]?.type)) return false;
    if (r.consequent) { const c = n.consequent?.type === 'BlockStatement' ? n.consequent.body[0] : n.consequent; if (!c || !r.consequent.includes(c.type)) return false; }
    if (r.test && !r.test.some((/** @type {any} */ f) => holds(n.test, f))) return false;
    if (r.target) {
      // A method called on this itself is the object's own, never a change to something it keeps.
      const t = n.type === 'AssignmentExpression' ? n.left : n.type === 'UpdateExpression' ? n.argument : n.callee?.type === 'MemberExpression' && n.callee.object.type !== 'ThisExpression' ? n.callee.object : null;
      const k = n.type === 'CallExpression' && t && t.type !== 'MemberExpression' && t.type !== 'ThisExpression' ? targetOf({ type: 'Identifier', name: t.name }) : targetOf(t);
      if (!k || !r.target.includes(k)) return false;
    }
    if (r.inside) {
      let ok = false;
      for (let i = stack.length - 1; i >= 0 && !FUNCTIONS.has(stack[i].type); i--) if (r.inside.includes(stack[i].type)) { ok = true; break; }
      if (!ok) return false;
    }
    if (r.within && !stack.some((s) => r.within.includes(s.type))) return false;
    if (r.statement && stack[stack.length - 1]?.type !== 'ExpressionStatement') return false;
    if (r.imported) { const c = n.callee; if (c?.type !== 'Identifier' || !String(imported.get(c.name) ?? '').endsWith(r.imported)) return false; }
    if (r.recalls) { const names = frames.map((f) => f.name).filter(Boolean); if (n.callee?.type !== 'Identifier' || !names.includes(n.callee.name)) return false; }
    if (r.parameter && !handedOf(n)) return false;
    return true;
  };
  const named = () => frames.map((f) => f.name).filter(Boolean).join(' › ');

  /** @param {any} n */
  const visit = (n) => {
    nodes++;
    const hits = rules.filter((r) => matches(r, n));
    for (const r of hits) {
      const at = { rule: r.id, of: r.of, family: r.family, line: n.loc.start.line, col: n.loc.start.column, end: n.loc.end.line, endCol: n.loc.end.column, member: memberAt(n.start), in: named(), text: excerpt(n), start: n.start };
      if (r.parameter) handed.push({ at, default: handedOf(n)?.default ?? null }); else found.push(at);
    }
    if (!hits.length) { if (plainKinds.has(n.type)) plain++; else model.push({ node: n.type, line: n.loc.start.line, col: n.loc.start.column, member: memberAt(n.start), text: excerpt(n) }); }

    // Enter what this node opens: a function's frame, a class's held names.
    let opened = false, classOpened = false;
    if (FUNCTIONS.has(n.type)) {
      const parent = stack[stack.length - 1];
      const name = n.id?.name ?? (parent?.type === 'MethodDefinition' ? parent.key.name : parent?.type === 'VariableDeclarator' ? parent.id.name : null);
      frames.push({ node: n, declared: declaredIn(n), defaults: defaultsOf(n.params), name });
      opened = true;
    }
    if (n.type === 'ClassBody') {
      const ctor = n.body.find((/** @type {any} */ m) => m.type === 'MethodDefinition' && m.kind === 'constructor');
      const params = ctor ? ctor.value.params : [];
      classes.push({ held: new Set(params.flatMap(namesOf)), defaults: defaultsOf(params) });
      classOpened = true;
    }
    stack.push(n);
    for (const c of childrenOf(n)) visit(c);
    stack.pop();
    if (opened) frames.pop();
    if (classOpened) classes.pop();
  };
  visit(ast);

  // A call of something handed in stands for what its default does, where its default does something only a host may: otherwise it is a
  // function the caller handed, which the module hands out as a port.
  for (const h of handed) {
    const inside = h.default ? found.filter((f) => f.family === 'effect' && f.start >= h.default.start && f.start < h.default.end) : [];
    if (inside.length) for (const f of inside) found.push({ ...h.at, of: f.of, rule: f.rule, via: 'default' });
    else found.push(h.at);
  }
  found.sort((a, b) => a.start - b.start || a.family.localeCompare(b.family));
  for (const f of found) delete f.start;

  return {
    members: members.map(({ start, endAt, ...m }) => ({
      ...m,
      mechanics: [...new Set(found.filter((f) => f.member === m.name && f.family === 'mechanic').map((f) => f.of))],
      effects: [...new Set(found.filter((f) => f.member === m.name && f.family === 'effect').map((f) => f.of))],
    })),
    found,
    plain,
    model,
    nodes,
  };
}

/**
 * The forms an SEJ edit writes, in the order it writes them: each operator of its expressions (op:<name>), each host provider a step calls
 * (provider:<id>), a step taken only when something holds (when), a failure outcome (failure), and each field of a view node a rule names
 * (field:<name>). Its names (a source's, a step's, a named expression's, an outcome's, a given's) and its spec's sentences are kept apart:
 * those are the model's.
 * @param {any} edit @returns {{ forms: string[], names: string[], spec: boolean }}
 */
export function formsIn(edit) {
  /** @type {string[]} */ const forms = [], names = [];
  const add = (/** @type {string[]} */ to, /** @type {string} */ x) => { if (x && !to.includes(x)) to.push(x); };
  const expr = (/** @type {any} */ v) => {
    if (Array.isArray(v)) { for (const x of v) expr(x); return; }
    if (!v || typeof v !== 'object') return;
    if (typeof v.op === 'string') add(forms, `op:${v.op}`);
    if (v.op === 'object' && v.fields && typeof v.fields === 'object') for (const k of Object.keys(v.fields)) add(forms, `field:${k}`);
    for (const [k, x] of Object.entries(v)) if (k !== 'op') expr(x);
  };
  const step = (/** @type {any} */ s) => {
    add(names, s.name);
    if (s.provider) add(forms, `provider:${s.provider}`);
    if (s.when) { add(forms, 'when'); expr(s.when); }
    expr(s.expression);
  };
  const outcome = (/** @type {any} */ o) => { add(names, o.id); if (o.classification === 'failure') add(forms, 'failure'); expr(o.when); };
  const c = edit.create;
  if (c) { add(names, c.id); for (const g of c.given ?? []) add(names, g.name); for (const s of c.steps ?? []) step(s); for (const o of c.outcomes ?? []) outcome(o); for (const n of c.named ?? []) { add(names, n.id); expr(n.expression); } }
  if (edit.step) step(edit.step);
  if (edit.named) { add(names, edit.named.id); expr(edit.named.expression); }
  if (edit.outcome) outcome(edit.outcome);
  if (edit.to !== undefined) expr(edit.to);
  return { forms, names, spec: !!c?.feature };
}

/**
 * Where an edit came from in the file, nearest first: the detections inside a function its note calls by name (a method called on something
 * is not one), then those of the members it was written from, or the whole file's where it names none.
 * @param {any[]} found @param {string} note @param {string[]} members @returns {any[][]}
 */
export function scopeOf(found, note, members) {
  const called = new Set([...String(note ?? '').matchAll(/(?<![.\w$])([A-Za-z_$][\w$]*)\s*\(/g)].map((x) => x[1]));
  const inCalled = found.filter((f) => String(f.in).split(' › ').some((n) => called.has(n)));
  const inMember = members.length ? found.filter((f) => members.includes(f.member)) : found;
  return inCalled.length ? [inCalled, inMember] : [inMember];
}

/**
 * Who wrote each form: a rule whose match stands where the edit came from and whose SEJ form it is, else a node kind read plainly, else the
 * model. A key of an object it writes is read from the kind that reads fields, where no rule names it. The same edit, detections and rules
 * give the same answer.
 * @param {string[]} forms @param {any[][]} scope the detections where it came from, nearest first (scopeOf) @param {any} M
 * @returns {{ form: string, by: 'rule' | 'read' | 'model', of?: string, rule?: string, family?: string, line?: number, node?: string }[]}
 */
export function authorOf(forms, scope, M) {
  /** @type {Map<string, any>} */
  const sej = new Map([...M.mechanics, ...M.effects].flatMap((g) => g.rules.map((/** @type {any} */ r) => [`${g.id}/${r.id}`, r.sej ?? {}])));
  /** @param {any} s @param {string} form */
  const writes = (s, form) => {
    const [k, v] = form.split(':');
    return k === 'op' ? (s.op ?? []).includes(v) : k === 'provider' ? (s.provider ?? []).includes(v) : k === 'field' ? (s.field ?? []).includes(v) : k === 'when' ? !!s.when : k === 'failure' ? !!s.failure : false;
  };
  return forms.map((form) => {
    const hit = scope.map((tier) => tier.find((f) => writes(sej.get(`${f.of}/${f.rule}`) ?? {}, form))).find(Boolean);
    if (hit) return { form, by: /** @type {const} */ ('rule'), of: hit.of, rule: hit.rule, family: hit.family, line: hit.line };
    const [k, v] = form.split(':');
    const named = k === 'field' && [...M.mechanics, ...M.effects].some((g) => g.rules.some((/** @type {any} */ r) => (r.sej?.field ?? []).includes(v)));
    const read = k === 'op' ? M.reads.find((/** @type {any} */ r) => r.op.includes(v)) : k === 'field' && !named ? M.reads.find((/** @type {any} */ r) => r.fields) : null;
    if (read) return { form, by: /** @type {const} */ ('read'), node: read.node[0] };
    return { form, by: /** @type {const} */ ('model') };
  });
}
