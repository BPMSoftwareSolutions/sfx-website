// @ts-check
/**
 * Declared-schema evaluation (docs/capability-authoring-port-assessment.md P01; Ring 0, pure): a capability draft's
 * declared input or outcome contract is a JSON Schema the person wrote, which varies with every capability, so no
 * validator can be generated for it ahead of time (that would put each capability into the consumer's build). This
 * evaluates such a schema completely, at runtime, for exactly the vocabulary contracts/workbench/authoring/vocabulary
 * states: the caller first holds the schema to that contract (its generated validator) and hands its keyword list in,
 * so a keyword outside it is never silently ignored here either (it is a problem of the schema, not a pass).
 *
 * Semantics follow JSON Schema Draft 2020-12 as its reference implementation (Ajv) applies them: a $ref is applied
 * beside its siblings; items applies after prefixItems; contains counts against minContains and maxContains; a keyword
 * that does not apply to an instance's type passes; string lengths count code points; patterns are ECMAScript regular
 * expressions with the u flag, unanchored; multipleOf holds when the quotient is an integer; enum, const and uniqueItems
 * compare JSON values deeply, object keys in any order. Only what is reachable from the root (applicators and the
 * references they follow) is compiled, as the reference implementation does. observed/authoring-validation holds this
 * module to the reference implementation on every case the crawl submits.
 *
 * The evaluation runs in a fresh vm context with a time bound the caller passes (policy/workbench
 * authoring.evaluationMs): a person's regular expression could otherwise backtrack for as long as it likes. A schema
 * whose references loop without consuming the instance is invalid. Past the bound, or past the stack, the answer is
 * unavailable: no claim either way. Nothing here imports policy (G1).
 */
import vm from 'node:vm';

/**
 * @typedef {{at: string, keyword: string}} SchemaError
 *   One place an instance was refused: a JSON pointer into the instance and the keyword that refused it.
 * @typedef {{state: 'supported', results: {valid: boolean, errors: SchemaError[]}[]}
 *   | {state: 'invalid', problem: string}
 *   | {state: 'unavailable', problem: 'time'|'depth'}} Evaluation
 *   supported: the schema compiles under the vocabulary, and each instance has its verdict (in the order given).
 *   invalid: it does not compile (a pattern that is no regular expression, a reference to nothing, a keyword outside
 *   the vocabulary, a reference loop). unavailable: the evaluation passed its time or depth bound.
 */

/**
 * The evaluator: self-contained (no reference to this module's scope), so its source runs in a vm context. Takes and
 * returns JSON text, so no object crosses realms.
 * @param {string} input JSON of {schema, instances, keywords}
 * @returns {string} JSON of an Evaluation
 */
function evaluator(input) {
  const { schema: root, instances, keywords } = JSON.parse(input);
  const supported = new Set(keywords);
  const hasOwn = (/** @type {any} */ o, /** @type {string} */ k) => Object.prototype.hasOwnProperty.call(o, k);
  class Problem extends Error {}
  const isObject = (/** @type {unknown} */ v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const typeOf = (/** @type {unknown} */ v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
  /** @param {unknown} a @param {unknown} b @returns {boolean} */
  const equal = (a, b) => {
    if (a === b) return true;
    if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a)) {
      const bb = /** @type {unknown[]} */ (b);
      return a.length === bb.length && a.every((x, i) => equal(x, bb[i]));
    }
    const ka = Object.keys(/** @type {object} */ (a));
    const kb = Object.keys(/** @type {object} */ (b));
    return ka.length === kb.length && ka.every((k) => hasOwn(b, k) && equal(/** @type {any} */ (a)[k], /** @type {any} */ (b)[k]));
  };
  const hasType = (/** @type {unknown} */ v, /** @type {string} */ t) =>
    t === 'integer' ? typeof v === 'number' && !(v % 1) && !Number.isNaN(v) : t === 'number' ? typeof v === 'number' : typeOf(v) === t;
  const length = (/** @type {string} */ s) => {
    let n = 0;
    for (const _ of s) n++;
    return n;
  };
  /** @type {Map<string, RegExp>} */
  const regexes = new Map();
  const regex = (/** @type {string} */ p) => {
    let r = regexes.get(p);
    if (!r) {
      try {
        r = new RegExp(p, 'u');
      } catch {
        throw new Problem(`pattern ${JSON.stringify(p).slice(0, 80)} is not a regular expression`);
      }
      regexes.set(p, r);
    }
    return r;
  };
  const segment = (/** @type {string} */ s) => {
    let d;
    try {
      d = decodeURIComponent(s);
    } catch {
      throw new Problem('a reference is not a valid URI fragment');
    }
    return d.replace(/~1/g, '/').replace(/~0/g, '~');
  };
  /** @param {string} ref @returns {any} */
  const resolve = (ref) => {
    if (ref === '#') return root;
    let node = root;
    for (const part of ref.slice(2).split('/').map(segment)) {
      if (!(isObject(node) || Array.isArray(node)) || !hasOwn(node, part)) throw new Problem(`reference ${ref.slice(0, 120)} resolves to nothing`);
      node = node[part];
    }
    if (typeof node !== 'boolean' && !isObject(node)) throw new Problem(`reference ${ref.slice(0, 120)} does not name a schema`);
    return node;
  };
  const esc = (/** @type {string|number} */ k) => String(k).replace(/~/g, '~0').replace(/\//g, '~1');
  const ANNOTATIONS = new Set(['$schema', '$comment', 'title', 'description', 'examples', 'default', 'deprecated', 'readOnly', 'writeOnly', '$defs']);

  // Compile what is reachable from the root: every keyword is in the vocabulary, every pattern compiles, every
  // reference resolves to a schema. Applicators are followed; $defs only through the references that name them.
  /** @type {Set<unknown>} */
  const compiled = new Set();
  /** @param {unknown} s */
  const compile = (s) => {
    if (typeof s === 'boolean' || compiled.has(s)) return;
    if (!isObject(s)) throw new Problem('a subschema is neither an object nor a boolean');
    compiled.add(s);
    const o = /** @type {Record<string, any>} */ (s);
    for (const k of Object.keys(o)) if (!supported.has(k)) throw new Problem(`keyword ${k.slice(0, 80)} is outside the supported vocabulary`);
    if (typeof o.pattern === 'string') regex(o.pattern);
    if (typeof o.$ref === 'string') compile(resolve(o.$ref));
    for (const k of ['items', 'contains', 'additionalProperties', 'propertyNames', 'not', 'then', 'else']) if (hasOwn(o, k)) compile(o[k]);
    // An if with neither then nor else asserts nothing, and the reference implementation does not compile it.
    if (hasOwn(o, 'if') && (hasOwn(o, 'then') || hasOwn(o, 'else'))) compile(o.if);
    for (const k of ['prefixItems', 'allOf', 'anyOf', 'oneOf']) if (Array.isArray(o[k])) o[k].forEach(compile);
    for (const k of ['properties', 'dependentSchemas']) if (isObject(o[k])) Object.values(o[k]).forEach(compile);
    if (isObject(o.patternProperties)) for (const [p, sub] of Object.entries(o.patternProperties)) (regex(p), compile(sub));
  };

  /** @type {Set<string>} */
  const active = new Set();
  /**
   * @param {any} s the subschema @param {unknown} v the instance @param {string} at its pointer @param {string} where the subschema's identity (for loops)
   * @param {SchemaError[] | null} errors where to collect, or null when only the verdict matters
   * @returns {boolean}
   */
  const valid = (s, v, at, where, errors) => {
    if (s === true) return true;
    if (s === false) return (errors?.push({ at, keyword: 'false' }), false);
    const key = `${where}|${at}`;
    if (active.has(key)) throw new Problem('a reference loops without consuming the instance');
    active.add(key);
    try {
      return check(s, v, at, where, errors);
    } finally {
      active.delete(key);
    }
  };
  /** @param {any} s @param {unknown} v @param {string} at @param {string} where @param {SchemaError[] | null} errors */
  const check = (s, v, at, where, errors) => {
    let ok = true;
    const fail = (/** @type {string} */ keyword, /** @type {string} */ place = at) => {
      ok = false;
      errors?.push({ at: place, keyword });
    };
    for (const k of Object.keys(s)) if (!supported.has(k) && !ANNOTATIONS.has(k)) throw new Problem(`keyword ${k.slice(0, 80)} is outside the supported vocabulary`);
    if (typeof s.$ref === 'string' && !valid(resolve(s.$ref), v, at, s.$ref, errors)) ok = false;
    if (hasOwn(s, 'type')) {
      const types = Array.isArray(s.type) ? s.type : [s.type];
      if (!types.some((/** @type {string} */ t) => hasType(v, t))) fail('type');
    }
    if (Array.isArray(s.enum) && !s.enum.some((/** @type {unknown} */ e) => equal(e, v))) fail('enum');
    if (hasOwn(s, 'const') && !equal(s.const, v)) fail('const');
    if (typeof v === 'number') {
      if (typeof s.multipleOf === 'number') {
        const q = v / s.multipleOf;
        if (q !== parseInt(String(q), 10)) fail('multipleOf');
      }
      if (typeof s.maximum === 'number' && !(v <= s.maximum)) fail('maximum');
      if (typeof s.exclusiveMaximum === 'number' && !(v < s.exclusiveMaximum)) fail('exclusiveMaximum');
      if (typeof s.minimum === 'number' && !(v >= s.minimum)) fail('minimum');
      if (typeof s.exclusiveMinimum === 'number' && !(v > s.exclusiveMinimum)) fail('exclusiveMinimum');
    }
    if (typeof v === 'string') {
      if (typeof s.maxLength === 'number' && length(v) > s.maxLength) fail('maxLength');
      if (typeof s.minLength === 'number' && length(v) < s.minLength) fail('minLength');
      if (typeof s.pattern === 'string' && !regex(s.pattern).test(v)) fail('pattern');
    }
    if (Array.isArray(v)) {
      if (typeof s.maxItems === 'number' && v.length > s.maxItems) fail('maxItems');
      if (typeof s.minItems === 'number' && v.length < s.minItems) fail('minItems');
      if (s.uniqueItems === true) {
        for (let i = 1; i < v.length; i++) {
          if (v.slice(0, i).some((x) => equal(x, v[i]))) {
            fail('uniqueItems');
            break;
          }
        }
      }
      const prefix = Array.isArray(s.prefixItems) ? s.prefixItems : [];
      prefix.forEach((/** @type {unknown} */ sub, /** @type {number} */ i) => {
        if (i < v.length && !valid(sub, v[i], `${at}/${i}`, `${where}/prefixItems/${i}`, errors)) ok = false;
      });
      if (hasOwn(s, 'items')) for (let i = prefix.length; i < v.length; i++) if (!valid(s.items, v[i], `${at}/${i}`, `${where}/items`, errors)) ok = false;
      if (hasOwn(s, 'contains')) {
        const matched = v.filter((x, i) => valid(s.contains, x, `${at}/${i}`, `${where}/contains`, null)).length;
        const min = typeof s.minContains === 'number' ? s.minContains : 1;
        if (matched < min) fail('contains');
        if (typeof s.maxContains === 'number' && matched > s.maxContains) fail('maxContains');
      }
    }
    if (isObject(v)) {
      const o = /** @type {Record<string, unknown>} */ (v);
      const names = Object.keys(o);
      if (typeof s.maxProperties === 'number' && names.length > s.maxProperties) fail('maxProperties');
      if (typeof s.minProperties === 'number' && names.length < s.minProperties) fail('minProperties');
      if (Array.isArray(s.required)) for (const r of s.required) if (!hasOwn(o, r)) fail('required', `${at}/${esc(r)}`);
      if (isObject(s.dependentRequired)) {
        for (const [name, needs] of Object.entries(s.dependentRequired)) {
          if (hasOwn(o, name) && Array.isArray(needs)) for (const n of needs) if (!hasOwn(o, n)) fail('dependentRequired', `${at}/${esc(n)}`);
        }
      }
      if (isObject(s.dependentSchemas)) {
        for (const [name, sub] of Object.entries(s.dependentSchemas)) if (hasOwn(o, name) && !valid(sub, v, at, `${where}/dependentSchemas/${esc(name)}`, errors)) ok = false;
      }
      const patterns = isObject(s.patternProperties) ? Object.entries(s.patternProperties) : [];
      for (const name of names) {
        let evaluated = false;
        if (isObject(s.properties) && hasOwn(s.properties, name)) {
          evaluated = true;
          if (!valid(s.properties[name], o[name], `${at}/${esc(name)}`, `${where}/properties/${esc(name)}`, errors)) ok = false;
        }
        for (const [p, sub] of patterns) {
          if (regex(p).test(name)) {
            evaluated = true;
            if (!valid(sub, o[name], `${at}/${esc(name)}`, `${where}/patternProperties/${esc(p)}`, errors)) ok = false;
          }
        }
        if (!evaluated && hasOwn(s, 'additionalProperties') && !valid(s.additionalProperties, o[name], `${at}/${esc(name)}`, `${where}/additionalProperties`, errors)) ok = false;
        if (hasOwn(s, 'propertyNames') && !valid(s.propertyNames, name, `${at}/${esc(name)}`, `${where}/propertyNames`, null)) fail('propertyNames', `${at}/${esc(name)}`);
      }
    }
    if (Array.isArray(s.allOf)) s.allOf.forEach((/** @type {unknown} */ sub, /** @type {number} */ i) => {
      if (!valid(sub, v, at, `${where}/allOf/${i}`, errors)) ok = false;
    });
    if (Array.isArray(s.anyOf) && !s.anyOf.map((/** @type {unknown} */ sub, /** @type {number} */ i) => valid(sub, v, at, `${where}/anyOf/${i}`, null)).some(Boolean)) fail('anyOf');
    if (Array.isArray(s.oneOf) && s.oneOf.filter((/** @type {unknown} */ sub, /** @type {number} */ i) => valid(sub, v, at, `${where}/oneOf/${i}`, null)).length !== 1) fail('oneOf');
    if (hasOwn(s, 'not') && valid(s.not, v, at, `${where}/not`, null)) fail('not');
    if (hasOwn(s, 'if') && (hasOwn(s, 'then') || hasOwn(s, 'else'))) {
      const holds = valid(s.if, v, at, `${where}/if`, null);
      if (holds && hasOwn(s, 'then') && !valid(s.then, v, at, `${where}/then`, errors)) ok = false;
      if (!holds && hasOwn(s, 'else') && !valid(s.else, v, at, `${where}/else`, errors)) ok = false;
    }
    return ok;
  };

  try {
    compile(root);
    const results = instances.map((/** @type {unknown} */ instance) => {
      /** @type {SchemaError[]} */
      const errors = [];
      const ok = valid(root, instance, '', '#', errors);
      return { valid: ok, errors: ok ? [] : errors.slice(0, 50) };
    });
    return JSON.stringify({ state: 'supported', results });
  } catch (err) {
    if (err instanceof Problem) return JSON.stringify({ state: 'invalid', problem: err.message });
    if (err instanceof RangeError) return JSON.stringify({ state: 'unavailable', problem: 'depth' });
    throw err;
  }
}

const SOURCE = `(${evaluator.toString()})(input)`;
const SCRIPT = new vm.Script(SOURCE, { filename: 'declared-schema-evaluator.js' });

/**
 * Evaluate a declared schema against instances, within a time bound.
 * @param {unknown} schema the declared schema (an object or a boolean), already held to the vocabulary's contract
 * @param {unknown[]} instances the instances to judge, in order
 * @param {{keywords: readonly string[], timeoutMs: number}} opts the vocabulary's keywords (the contract's own list)
 *   and the time bound (policy)
 * @returns {Evaluation}
 */
export function evaluateDeclared(schema, instances, { keywords, timeoutMs }) {
  const context = vm.createContext({ input: JSON.stringify({ schema, instances, keywords }) }, { codeGeneration: { strings: false, wasm: false } });
  try {
    return JSON.parse(String(SCRIPT.runInContext(context, { timeout: timeoutMs })));
  } catch (err) {
    if (err && typeof err === 'object' && /** @type {any} */ (err).code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') return { state: 'unavailable', problem: 'time' };
    if (err instanceof RangeError || /** @type {any} */ (err)?.name === 'RangeError') return { state: 'unavailable', problem: 'depth' };
    throw err;
  }
}
