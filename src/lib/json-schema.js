// @ts-check
/**
 * Declared-schema evaluation (docs/capability-authoring-port-assessment.md P01; Ring 0, pure): a capability draft's
 * declared input or outcome contract is a JSON Schema the person wrote, which varies with every capability, so no
 * validator can be generated for it ahead of time (that would put each capability into the consumer's build). This
 * evaluates such a schema completely, at runtime, as JSON Schema Draft 2020-12: the Core specification
 * (draft-bhutton-json-schema-01) and the Validation specification (draft-bhutton-json-schema-validation-01), read
 * from the specifications themselves. The caller first holds the schema to contracts/workbench/authoring/vocabulary
 * (the dialect gate). The evaluator takes its semantics from the evaluation profile (policy authoring-evaluation,
 * injected by the caller: Ring 0 imports no policy): the
 * dialect, the vocabularies it applies and asserts, the annotation behaviour and the reference-resolution policy. A
 * profile naming a keyword or a behaviour this evaluator does not implement evaluates nothing (unsupported).
 *
 * What the specifications say, and so what this does:
 *   - Dialect (Core 8.1.1): $schema, at the root of a schema resource only, names Draft 2020-12; any other dialect is
 *     unsupported. A keyword the dialect does not define, whether an extension (nullable, $async) or one of an earlier
 *     draft (additionalItems, $recursiveRef), is an unknown keyword: an annotation (Core 6.5), never an implicit
 *     requirement. The meta-schema keeps value shapes for definitions and dependencies; those are checked, not applied.
 *   - Resources and identifiers (Core 8.2, 9): the document is a schema resource; a subschema with $id is an
 *     embedded resource whose base URI is its $id resolved against the enclosing base (no non-empty fragment). $anchor
 *     and $dynamicAnchor name a schema within its resource. Two resources with one URI, or two schemas of one resource
 *     with one anchor, are invalid. Identifiers are read only where a keyword of the dialect holds a subschema: under an
 *     unknown keyword nothing is a schema (Core 6.5).
 *   - References (Core 8.2.3): $ref is resolved against the current base URI to a resource of this document and a
 *     fragment, empty, a JSON pointer (RFC 6901, percent-decoded) or an anchor, and applied in place beside its
 *     siblings. Nothing is fetched: a reference to any other resource is invalid. $dynamicRef resolves as $ref unless
 *     its target was named by a $dynamicAnchor; then the outermost resource of the dynamic scope (Core 7.1) that
 *     defines that $dynamicAnchor is applied instead.
 *   - Applicators (Core 10) and unevaluated locations (Core 11): unevaluatedProperties and unevaluatedItems apply to
 *     the members and items no annotation of a successfully evaluated adjacent keyword or in-place subschema (allOf,
 *     anyOf, oneOf, if/then/else, dependentSchemas, $ref, $dynamicRef; never not) covered: properties,
 *     patternProperties, additionalProperties and unevaluatedProperties name members; prefixItems the leading items,
 *     items and unevaluatedItems the rest, contains the items it matched. A failing subschema keeps no annotations.
 *   - Validation (Validation 6): a keyword that does not apply to an instance's type holds; integer is any number with
 *     no fractional part; multipleOf is exact on the numbers' decimal values; string lengths count code points;
 *     patterns are ECMAScript regular expressions with the u flag, not anchored; enum, const and uniqueItems compare
 *     the JSON values (Core 4.2.2).
 *   - Annotations (Core 7.7; Validation 7, 8, 9): format, contentEncoding, contentMediaType, contentSchema, the
 *     meta-data keywords and unknown keywords are annotations: never asserted.
 * Only what evaluation can reach from the root (applicators and the references they follow) is checked: a regular
 * expression that does not compile or a reference to nothing there makes the schema invalid. A schema whose references
 * loop without consuming the instance is invalid.
 *
 * The evaluation runs in a fresh vm context with a time bound the caller passes (policy/workbench
 * authoring.evaluationMs): a person's regular expression could otherwise backtrack for as long as it likes. Past the
 * bound, or past the stack, the answer is unavailable: no claim either way. The context receives JSON text and one
 * capability, URI-reference resolution by the platform's WHATWG URL parser (resolveUri below); it returns JSON text,
 * so no object crosses realms. Nothing here imports policy (G1). observed/authoring-validation holds the result to an
 * independent implementation on every case the observation run submits.
 */
import vm from 'node:vm';

/**
 * @typedef {{at: string, keyword: string}} SchemaError
 *   One place an instance was refused: a JSON pointer into the instance and the keyword that refused it.
 * @typedef {{state: 'supported', results: {valid: boolean, errors: SchemaError[]}[]}
 *   | {state: 'invalid', problem: string, pointer?: string, keyword?: string}
 *   | {state: 'unsupported', problem: string, pointer?: string, keyword?: string}
 *   | {state: 'unavailable', problem: 'time'|'depth'|'error'}} Evaluation
 *   supported: the schema is Draft 2020-12 and evaluable, and each instance has its verdict (in the order given).
 *   invalid: it cannot be evaluated (a regular expression that does not compile, a reference to nothing or outside the
 *   document, a duplicate identifier or anchor, a reference loop): pointer, when known, is a JSON pointer into the
 *   declared schema, keyword the keyword there. unsupported: another dialect, a keyword of an earlier draft, or a
 *   vocabulary list naming a keyword this evaluator does not implement. unavailable: the evaluation passed its time or
 *   depth bound, or failed unexpectedly.
 */

/**
 * The evaluator: self-contained (no reference to this module's scope), so its source runs in a vm context. Takes and
 * returns JSON text.
 * @param {string} input JSON of {schema, instances, keywords}
 * @param {(reference: string, base: string) => string | null} resolveUri a URI reference resolved against a base, or null
 * @returns {string} JSON of an Evaluation
 */
function evaluator(input, resolveUri) {
  const { schema: document, instances, profile } = JSON.parse(input);

  /** The dialect evaluated here (Core 8.1.1), with or without its empty fragment: the profile's. */
  const DIALECT = profile.dialect.id;
  /** The keywords the profile applies or asserts, the annotation keywords and the meta-schema's compatibility keywords. */
  const APPLIED = new Set(profile.vocabularies.flatMap((/** @type {any} */ v) => v.keywords));
  const ANNOTATED = new Set(profile.annotations.vocabularies.flatMap((/** @type {any} */ v) => v.keywords));
  const COMPAT = new Set(profile.annotations.metaSchemaCompatibility);
  /** The base URI of a document that names none (Core 9.1.1): a URI no resource of this kind can have. */
  const DEFAULT_BASE = 'json-schema:///declared-schema';
  /** A plain-name fragment (Core 8.2.2). */
  const ANCHOR = /^[A-Za-z_][-A-Za-z0-9._]*$/;
  const TYPES = new Set(['array', 'boolean', 'integer', 'null', 'number', 'object', 'string']);

  class Problem extends Error {
    /** @param {string} message @param {string | undefined} pointer @param {string | undefined} keyword */
    constructor(message, pointer, keyword) {
      super(message);
      this.pointer = pointer;
      this.keyword = keyword;
    }
  }
  class Unsupported extends Problem {}

  const hasOwn = (/** @type {any} */ o, /** @type {string} */ k) => Object.prototype.hasOwnProperty.call(o, k);
  const isObject = (/** @type {unknown} */ v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const isSchema = (/** @type {unknown} */ v) => typeof v === 'boolean' || isObject(v);
  const esc = (/** @type {unknown} */ k) => String(k).replace(/~/g, '~0').replace(/\//g, '~1');
  const quote = (/** @type {unknown} */ v) => JSON.stringify(String(v).slice(0, 120));

  // ---------------------------------------------------------------- keywords, by where they hold subschemas
  /** Keywords whose value is one subschema (contentSchema is an annotation, but its value is a schema). */
  const ONE = ['items', 'contains', 'additionalProperties', 'propertyNames', 'if', 'then', 'else', 'not', 'unevaluatedItems', 'unevaluatedProperties', 'contentSchema'];
  /** Keywords whose value is a list of subschemas. */
  const LIST = ['prefixItems', 'allOf', 'anyOf', 'oneOf'];
  /** Keywords whose value maps names to subschemas. */
  const MAP = ['$defs', 'properties', 'patternProperties', 'dependentSchemas', 'definitions'];
  /** The keywords this evaluator implements: a profile may apply no other, nor annotate or keep the shape of others than these. */
  const IMPLEMENTED = new Set([
    '$schema', '$id', '$anchor', '$dynamicAnchor', '$ref', '$dynamicRef', '$defs', '$comment', '$vocabulary',
    'prefixItems', 'items', 'contains', 'additionalProperties', 'properties', 'patternProperties', 'dependentSchemas', 'propertyNames', 'if', 'then', 'else', 'allOf', 'anyOf', 'oneOf', 'not',
    'unevaluatedItems', 'unevaluatedProperties',
    'type', 'enum', 'const', 'multipleOf', 'maximum', 'exclusiveMaximum', 'minimum', 'exclusiveMinimum', 'maxLength', 'minLength', 'pattern',
    'maxItems', 'minItems', 'uniqueItems', 'maxContains', 'minContains', 'maxProperties', 'minProperties', 'required', 'dependentRequired',
  ]);
  /** Whether a schema holds a keyword the profile applies (an annotation or unknown keyword is never applied). */
  const own = (/** @type {any} */ o, /** @type {string} */ k) => APPLIED.has(k) && Object.prototype.hasOwnProperty.call(o, k);

  // ---------------------------------------------------------------- where each value of the document sits
  /** @type {Map<object, string>} */
  const where = new Map();
  /** @param {unknown} v @param {string} at */
  const index = (v, at) => {
    if (v === null || typeof v !== 'object') return;
    where.set(v, at);
    if (Array.isArray(v)) v.forEach((x, i) => index(x, `${at}/${i}`));
    else for (const k of Object.keys(v)) index(/** @type {any} */ (v)[k], `${at}/${esc(k)}`);
  };
  /** The pointer of a keyword of a schema in the document. @param {object} schema @param {string} [keyword] */
  const place = (schema, keyword) => {
    const p = where.get(schema);
    return p === undefined ? undefined : keyword === undefined ? p : `${p}/${esc(keyword)}`;
  };

  // ---------------------------------------------------------------- resources (Core 8.2, 9)
  /** @typedef {{uri: string, root: object, anchors: Map<string, {schema: object, dynamic: boolean}>}} Resource */
  /** @type {Map<string, Resource>} */
  const resources = new Map();
  /** Every schema object read so far: its base URI and the resource it belongs to. @type {Map<object, {base: string, resource: Resource}>} */
  const info = new Map();
  /** An absolute URI split at its fragment. @param {string} href @returns {[string, string | undefined]} */
  const split = (href) => {
    const i = href.indexOf('#');
    return i < 0 ? [href, undefined] : [href.slice(0, i), href.slice(i + 1)];
  };

  /**
   * Read a schema and its subschemas: resources, base URIs, anchors. adopted: a schema a JSON pointer names at a place
   * no keyword holds a subschema; it takes the base and resource around it and defines no identifier.
   * @param {unknown} schema @param {string} base @param {Resource | null} resource @param {boolean} adopted
   */
  function register(schema, base, resource, adopted) {
    if (!isObject(schema) || info.has(/** @type {object} */ (schema))) return;
    const s = /** @type {Record<string, any>} */ (schema);
    let res = resource;
    if (!adopted) {
      if (hasOwn(s, '$id') && typeof s.$id !== 'string') throw new Problem('$id is not a string', place(s, '$id'), '$id');
      if (res === null || typeof s.$id === 'string') {
        let uri = base;
        if (typeof s.$id === 'string') {
          const href = resolveUri(s.$id, base);
          if (href === null) throw new Problem(`$id ${quote(s.$id)} is not a URI reference`, place(s, '$id'), '$id');
          const [u, fragment] = split(href);
          if (fragment) throw new Problem(`$id ${quote(s.$id)} has a fragment`, place(s, '$id'), '$id');
          uri = u;
        }
        if (resources.has(uri)) throw new Problem(`two schema resources are identified as ${quote(uri)}`, place(s, '$id'), '$id');
        if (hasOwn(s, '$schema') && s.$schema !== DIALECT && s.$schema !== `${DIALECT}#`) {
          throw new Unsupported(`$schema ${quote(s.$schema)} names another dialect than ${DIALECT}`, place(s, '$schema'), '$schema');
        }
        res = { uri, root: s, anchors: new Map() };
        resources.set(uri, res);
        base = uri;
      }
      // A $schema below a resource root is not where Core 8.1.1 puts it; nothing there names a dialect to evaluate, so it is an
      // annotation like any other keyword the dialect does not apply there (a schema the reference compiles is never refused).
      for (const keyword of ['$anchor', '$dynamicAnchor']) {
        if (!hasOwn(s, keyword)) continue;
        const name = s[keyword];
        if (typeof name !== 'string' || !ANCHOR.test(name)) throw new Problem(`${keyword} ${quote(name)} is not a plain name`, place(s, keyword), keyword);
        const prior = res.anchors.get(name);
        if (prior && prior.schema !== s) throw new Problem(`two schemas of one resource are named ${quote(name)}`, place(s, keyword), keyword);
        res.anchors.set(name, { schema: s, dynamic: (prior?.dynamic ?? false) || keyword === '$dynamicAnchor' });
      }
    }
    info.set(s, { base, resource: /** @type {Resource} */ (res) });
    checkShape(s);
    for (const k of ONE) if (hasOwn(s, k)) register(s[k], base, res, adopted);
    for (const k of LIST) if (Array.isArray(s[k])) for (const x of s[k]) register(x, base, res, adopted);
    for (const k of MAP) if (isObject(s[k])) for (const n of Object.keys(s[k])) register(s[k][n], base, res, adopted);
    if (isObject(s.dependencies)) for (const n of Object.keys(s.dependencies)) register(s.dependencies[n], base, res, adopted);
  }

  /**
   * A reference resolved (Core 8.2.3): the schema it names, and the anchor when a plain name named it.
   * @param {Record<string, any>} s @param {'$ref'|'$dynamicRef'} keyword
   * @returns {{target: unknown, anchor?: string, dynamic?: boolean}}
   */
  function resolveRef(s, keyword) {
    const value = s[keyword];
    const { base } = /** @type {any} */ (info.get(s));
    const href = resolveUri(value, base);
    if (href === null) throw new Problem(`${keyword} ${quote(value)} is not a URI reference`, place(s, keyword), keyword);
    const [uri, fragment] = split(href);
    const res = resources.get(uri);
    if (!res) throw new Problem(`${keyword} ${quote(value)} names ${quote(uri)}, which is not a resource of this schema (nothing is fetched)`, place(s, keyword), keyword);
    if (!fragment) return { target: res.root };
    if (fragment[0] === '/') return { target: pointer(res, fragment, s, keyword) };
    const named = res.anchors.get(fragment);
    if (!named) throw new Problem(`${keyword} ${quote(value)} names an anchor its resource does not define`, place(s, keyword), keyword);
    return { target: named.schema, anchor: fragment, dynamic: named.dynamic };
  }
  /**
   * A JSON pointer fragment (RFC 6901 section 6) followed from a resource's root.
   * @param {Resource} res @param {string} fragment @param {Record<string, any>} from @param {string} keyword
   */
  function pointer(res, fragment, from, keyword) {
    const missing = () => new Problem(`${keyword} ${quote(from[keyword])} points to no schema`, place(from, keyword), keyword);
    let text;
    try {
      text = decodeURIComponent(fragment);
    } catch {
      throw missing();
    }
    /** @type {any} */
    let node = res.root;
    let around = /** @type {{base: string, resource: Resource}} */ (info.get(node));
    for (const raw of text.slice(1).split('/')) {
      if (/~(?![01])/.test(raw)) throw missing();
      const token = raw.replace(/~1/g, '/').replace(/~0/g, '~');
      if (Array.isArray(node)) {
        if (!/^(?:0|[1-9][0-9]*)$/.test(token) || Number(token) >= node.length) throw missing();
        node = node[Number(token)];
      } else if (isObject(node) && hasOwn(node, token)) node = node[token];
      else throw missing();
      if (isObject(node) && info.has(node)) around = /** @type {any} */ (info.get(node));
    }
    if (!isSchema(node)) throw missing();
    if (isObject(node) && !info.has(node)) register(node, around.base, around.resource, true);
    return node;
  }

  // ---------------------------------------------------------------- a schema object, made ready to evaluate
  /** What a value of a keyword must be for evaluation to read it (the vocabulary contract states the same shapes). */
  const count = (/** @type {unknown} */ v) => Number.isInteger(v) && /** @type {number} */ (v) >= 0;
  const number = (/** @type {unknown} */ v) => typeof v === 'number' && Number.isFinite(v);
  const strings = (/** @type {unknown} */ v) => Array.isArray(v) && v.every((x) => typeof x === 'string') && new Set(v).size === v.length;
  const text = (/** @type {unknown} */ v) => typeof v === 'string';
  const flag = (/** @type {unknown} */ v) => typeof v === 'boolean';
  const typeName = (/** @type {unknown} */ v) => typeof v === 'string' && TYPES.has(v);
  /** @type {Record<string, (v: any) => boolean>} */
  const SHAPES = {
    $ref: (v) => typeof v === 'string', $dynamicRef: (v) => typeof v === 'string',
    type: (v) => typeName(v) || (Array.isArray(v) && v.length > 0 && v.every(typeName) && new Set(v).size === v.length),
    $schema: text, $comment: text, title: text, description: text, deprecated: flag, readOnly: flag, writeOnly: flag, examples: Array.isArray,
    format: text, contentEncoding: text, contentMediaType: text,
    $vocabulary: (v) => isObject(v) && Object.values(v).every(flag),
    dependencies: (v) => isObject(v) && Object.values(v).every((x) => isSchema(x) || strings(x)),
    enum: Array.isArray, multipleOf: (v) => number(v) && v > 0,
    maximum: number, exclusiveMaximum: number, minimum: number, exclusiveMinimum: number,
    maxLength: count, minLength: count, maxItems: count, minItems: count, maxContains: count, minContains: count, maxProperties: count, minProperties: count,
    pattern: (v) => typeof v === 'string', uniqueItems: (v) => typeof v === 'boolean', required: strings,
    dependentRequired: (v) => isObject(v) && Object.values(v).every(strings),
  };
  for (const k of ONE) SHAPES[k] = isSchema;
  for (const k of LIST) SHAPES[k] = (v) => Array.isArray(v) && v.length > 0 && v.every(isSchema);
  for (const k of MAP) SHAPES[k] = (v) => isObject(v) && Object.values(v).every(isSchema);

  /** A schema object's keyword values hold the shapes the meta-schema gives them, wherever it sits (so also under $defs). @param {Record<string, any>} s */
  function checkShape(s) {
    for (const [k, ok] of Object.entries(SHAPES)) {
      if (!hasOwn(s, k)) continue;
      if (!(APPLIED.has(k) || ANNOTATED.has(k) || COMPAT.has(k))) continue;
      if (!ok(s[k])) throw new Problem(`the value of ${k} is malformed`, place(s, k), k);
    }
  }

  /** @typedef {{id: number, pattern?: RegExp, patterns?: [string, RegExp][], ref?: unknown, dynamic?: {target: unknown, name?: string}}} Ready */
  /** @type {Map<object, Ready>} */
  const ready = new Map();
  /** @param {unknown} source @param {Record<string, any>} s @param {string} at */
  const regex = (source, s, at) => {
    try {
      return new RegExp(String(source), 'u');
    } catch {
      throw new Problem(`${quote(source)} is not a regular expression`, at, 'pattern');
    }
  };
  /** @param {Record<string, any>} s @returns {Ready} */
  function prepare(s) {
    let r = ready.get(s);
    if (r) return r;
    r = { id: ready.size };
    ready.set(s, r);
    checkShape(s);
    if (own(s, 'pattern')) r.pattern = regex(s.pattern, s, /** @type {string} */ (place(s, 'pattern')));
    if (own(s, 'patternProperties')) r.patterns = Object.keys(s.patternProperties).map((p) => [p, regex(p, s, `${place(s, 'patternProperties')}/${esc(p)}`)]);
    if (own(s, '$ref')) r.ref = resolveRef(s, '$ref').target;
    if (own(s, '$dynamicRef')) {
      const t = resolveRef(s, '$dynamicRef');
      r.dynamic = { target: t.target, ...(t.anchor !== undefined && t.dynamic ? { name: t.anchor } : {}) };
    }
    return r;
  }
  /** Prepare every schema evaluation can reach from the root, so a problem anywhere there is found before any instance. @param {unknown} root */
  function prepareReachable(root) {
    /** @type {unknown[]} */
    const todo = [root];
    const seen = new Set();
    while (todo.length) {
      const s = /** @type {any} */ (todo.pop());
      if (!isObject(s) || seen.has(s)) continue;
      seen.add(s);
      const r = prepare(s);
      for (const k of ['items', 'contains', 'additionalProperties', 'propertyNames', 'if', 'not', 'unevaluatedItems', 'unevaluatedProperties']) if (own(s, k)) todo.push(s[k]);
      if (own(s, 'if')) for (const k of ['then', 'else']) if (own(s, k)) todo.push(s[k]);
      for (const k of ['prefixItems', 'allOf', 'anyOf', 'oneOf']) if (own(s, k) && Array.isArray(s[k])) todo.push(...s[k]);
      for (const k of ['properties', 'patternProperties', 'dependentSchemas']) if (own(s, k) && isObject(s[k])) todo.push(...Object.values(s[k]));
      if (hasOwn(r, 'ref')) todo.push(r.ref);
      if (r.dynamic) {
        todo.push(r.dynamic.target);
        if (r.dynamic.name !== undefined) for (const res of resources.values()) {
          const named = res.anchors.get(r.dynamic.name);
          if (named?.dynamic) todo.push(named.schema);
        }
      }
    }
  }

  // ---------------------------------------------------------------- values (Core 4.2.2; Validation 6)
  /** JSON equality: same type, numbers mathematically equal, arrays item by item, objects member by member. @param {unknown} a @param {unknown} b @returns {boolean} */
  const same = (a, b) => {
    if (a === b) return true;
    if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]));
    if (isObject(a)) {
      if (!isObject(b)) return false;
      const ka = Object.keys(/** @type {object} */ (a));
      return ka.length === Object.keys(/** @type {object} */ (b)).length && ka.every((k) => hasOwn(b, k) && same(/** @type {any} */ (a)[k], /** @type {any} */ (b)[k]));
    }
    return false;
  };
  /** @param {unknown} v @param {string} t */
  const isType = (v, t) =>
    t === 'null' ? v === null : t === 'array' ? Array.isArray(v) : t === 'object' ? isObject(v) : t === 'integer' ? Number.isInteger(v) : t === 'number' ? typeof v === 'number' : typeof v === t;
  /** A finite number's exact decimal value, as [digits, exponent] (its shortest round-trip form). @param {number} x @returns {[bigint, number]} */
  const decimal = (x) => {
    const m = /** @type {RegExpExecArray} */ (/^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/.exec(String(x)));
    const fraction = m[3] ?? '';
    return [BigInt(`${m[1]}${m[2]}${fraction}`), Number(m[4] ?? 0) - fraction.length];
  };
  /** Whether dividing value by divisor gives an integer, exactly. @param {number} value @param {number} divisor */
  const multipleOf = (value, divisor) => {
    const [a, ea] = decimal(value);
    const [b, eb] = decimal(divisor);
    const e = Math.min(ea, eb);
    return (a * 10n ** BigInt(ea - e)) % (b * 10n ** BigInt(eb - e)) === 0n;
  };
  /** A string's length in characters (code points). @param {string} s */
  const length = (s) => {
    let n = 0;
    for (const _ of s) n++;
    return n;
  };

  // ---------------------------------------------------------------- evaluation (Core 7, 10, 11)
  /** What a successful evaluation annotated as evaluated at its instance location (Core 11). */
  class Evaluated {
    constructor() {
      /** @type {Set<string>} */
      this.names = new Set();
      this.upTo = 0;
      this.allItems = false;
      /** @type {Set<number>} */
      this.indexes = new Set();
    }
    /** @param {Evaluated} o */
    add(o) {
      for (const n of o.names) this.names.add(n);
      this.upTo = Math.max(this.upTo, o.upTo);
      if (o.allItems) this.allItems = true;
      for (const i of o.indexes) this.indexes.add(i);
    }
    /** @param {number} i */
    hasItem(i) {
      return this.allItems || i < this.upTo || this.indexes.has(i);
    }
  }
  const NONE = new Evaluated();
  /** @typedef {{valid: boolean, ev: Evaluated}} Result */

  /** The schemas being evaluated at each instance location now: a schema met again there loops. */
  const active = new Set();
  /**
   * @param {unknown} schema @param {unknown} data @param {string} path the instance location
   * @param {Resource[]} scope the dynamic scope, outermost first @param {SchemaError[] | null} errors where to collect, or null
   * @returns {Result}
   */
  function evaluate(schema, data, path, scope, errors) {
    if (schema === true) return { valid: true, ev: NONE };
    if (schema === false) {
      errors?.push({ at: path, keyword: 'false' });
      return { valid: false, ev: NONE };
    }
    const s = /** @type {Record<string, any>} */ (schema);
    const r = prepare(s);
    const { resource } = /** @type {any} */ (info.get(s));
    const inner = scope[scope.length - 1] === resource ? scope : [...scope, resource];
    const key = `${r.id} ${path}`;
    if (active.has(key)) {
      const keyword = own(s, '$ref') ? '$ref' : own(s, '$dynamicRef') ? '$dynamicRef' : undefined;
      throw new Problem('a reference loops without consuming the instance', place(s, keyword), keyword);
    }
    active.add(key);
    try {
      return applyKeywords(s, r, data, path, inner, errors);
    } finally {
      active.delete(key);
    }
  }

  /** The schema a $dynamicRef applies in a dynamic scope (Core 8.2.3.2). @param {NonNullable<Ready['dynamic']>} d @param {Resource[]} scope */
  function dynamicTarget(d, scope) {
    if (d.name === undefined) return d.target;
    for (const res of scope) {
      const named = res.anchors.get(d.name);
      if (named?.dynamic) return named.schema;
    }
    return d.target;
  }

  /**
   * Every keyword of one schema object at one instance location; unevaluatedItems and unevaluatedProperties last.
   * @param {Record<string, any>} s @param {Ready} r @param {unknown} data @param {string} path @param {Resource[]} scope
   * @param {SchemaError[] | null} errors
   * @returns {Result}
   */
  function applyKeywords(s, r, data, path, scope, errors) {
    let valid = true;
    const ev = new Evaluated();
    const fail = (/** @type {string} */ keyword, at = path) => {
      valid = false;
      errors?.push({ at, keyword });
    };
    /** A subschema in place: its annotations count when it holds. @param {unknown} sub @param {SchemaError[] | null} collect */
    const inPlace = (sub, collect) => {
      const result = evaluate(sub, data, path, scope, collect);
      if (result.valid) ev.add(result.ev);
      return result.valid;
    };
    /** A subschema applied to a member or item; false names the keyword that refused it. @param {unknown} sub @param {unknown} value @param {string} at @param {string} keyword */
    const apply = (sub, value, at, keyword) => {
      if (sub === false) fail(keyword, at);
      else if (!evaluate(sub, value, at, scope, errors).valid) valid = false;
    };
    const has = (/** @type {string} */ k) => own(s, k);

    // Core: references, in place.
    if (hasOwn(r, 'ref') && !inPlace(r.ref, errors)) valid = false;
    if (r.dynamic && !inPlace(dynamicTarget(r.dynamic, scope), errors)) valid = false;

    // Applicator: in place.
    if (has('allOf')) for (const sub of s.allOf) if (!inPlace(sub, errors)) valid = false;
    if (has('anyOf')) {
      let any = false;
      for (const sub of s.anyOf) if (inPlace(sub, null)) any = true;
      if (!any) fail('anyOf');
    }
    if (has('oneOf')) {
      /** @type {Evaluated[]} */
      const held = [];
      for (const sub of s.oneOf) {
        const result = evaluate(sub, data, path, scope, null);
        if (result.valid) held.push(result.ev);
      }
      if (held.length === 1) ev.add(held[0]);
      else fail('oneOf');
    }
    if (has('not') && evaluate(s.not, data, path, scope, null).valid) fail('not');
    if (has('if')) {
      const holds = inPlace(s.if, null);
      const branch = holds ? 'then' : 'else';
      if (has(branch) && !inPlace(s[branch], errors)) valid = false;
    }

    // Validation: any instance type.
    if (has('type') && !(Array.isArray(s.type) ? s.type : [s.type]).some((/** @type {string} */ t) => isType(data, t))) fail('type');
    if (has('enum') && !s.enum.some((/** @type {unknown} */ e) => same(e, data))) fail('enum');
    if (has('const') && !same(s.const, data)) fail('const');

    // Validation: numbers and strings.
    if (typeof data === 'number') {
      if (has('multipleOf') && !multipleOf(data, s.multipleOf)) fail('multipleOf');
      if (has('maximum') && !(data <= s.maximum)) fail('maximum');
      if (has('exclusiveMaximum') && !(data < s.exclusiveMaximum)) fail('exclusiveMaximum');
      if (has('minimum') && !(data >= s.minimum)) fail('minimum');
      if (has('exclusiveMinimum') && !(data > s.exclusiveMinimum)) fail('exclusiveMinimum');
    }
    if (typeof data === 'string') {
      const n = has('maxLength') || has('minLength') ? length(data) : 0;
      if (has('maxLength') && n > s.maxLength) fail('maxLength');
      if (has('minLength') && n < s.minLength) fail('minLength');
      if (r.pattern && !r.pattern.test(data)) fail('pattern');
    }

    // Arrays.
    if (Array.isArray(data)) {
      if (has('maxItems') && data.length > s.maxItems) fail('maxItems');
      if (has('minItems') && data.length < s.minItems) fail('minItems');
      if (has('uniqueItems') && s.uniqueItems === true && data.some((x, i) => data.slice(0, i).some((y) => same(x, y)))) fail('uniqueItems');
      const prefix = has('prefixItems') ? s.prefixItems : [];
      for (let i = 0; i < prefix.length && i < data.length; i++) apply(prefix[i], data[i], `${path}/${i}`, 'prefixItems');
      ev.upTo = Math.max(ev.upTo, Math.min(prefix.length, data.length));
      if (has('items')) {
        for (let i = prefix.length; i < data.length; i++) apply(s.items, data[i], `${path}/${i}`, 'items');
        if (data.length > prefix.length) ev.allItems = true;
      }
      if (has('contains')) {
        let matched = 0;
        data.forEach((x, i) => {
          if (evaluate(s.contains, x, `${path}/${i}`, scope, null).valid) {
            matched++;
            ev.indexes.add(i);
          }
        });
        if (matched < (has('minContains') ? s.minContains : 1)) fail('contains');
        if (has('maxContains') && matched > s.maxContains) fail('maxContains');
      }
    }

    // Objects.
    if (isObject(data)) {
      const o = /** @type {Record<string, unknown>} */ (data);
      const names = Object.keys(o);
      if (has('maxProperties') && names.length > s.maxProperties) fail('maxProperties');
      if (has('minProperties') && names.length < s.minProperties) fail('minProperties');
      if (has('required')) for (const name of s.required) if (!hasOwn(o, name)) fail('required', `${path}/${esc(name)}`);
      if (has('dependentRequired')) {
        for (const name of Object.keys(s.dependentRequired)) {
          if (hasOwn(o, name)) for (const needed of s.dependentRequired[name]) if (!hasOwn(o, needed)) fail('dependentRequired', `${path}/${esc(needed)}`);
        }
      }
      for (const name of names) {
        const at = `${path}/${esc(name)}`;
        let matched = false;
        if (has('properties') && hasOwn(s.properties, name)) {
          matched = true;
          apply(s.properties[name], o[name], at, 'properties');
        }
        for (const [p, rx] of r.patterns ?? []) {
          if (!rx.test(name)) continue;
          matched = true;
          apply(s.patternProperties[p], o[name], at, 'patternProperties');
        }
        if (matched) ev.names.add(name);
        else if (has('additionalProperties')) {
          ev.names.add(name);
          apply(s.additionalProperties, o[name], at, 'additionalProperties');
        }
        if (has('propertyNames') && !evaluate(s.propertyNames, name, at, scope, null).valid) fail('propertyNames', at);
      }
      if (has('dependentSchemas')) for (const name of Object.keys(s.dependentSchemas)) if (hasOwn(o, name) && !inPlace(s.dependentSchemas[name], errors)) valid = false;
    }

    // Unevaluated locations, from every annotation above (Core 11).
    if (Array.isArray(data) && has('unevaluatedItems') && !ev.allItems) {
      let applied = false;
      for (let i = 0; i < data.length; i++) {
        if (ev.hasItem(i)) continue;
        applied = true;
        apply(s.unevaluatedItems, data[i], `${path}/${i}`, 'unevaluatedItems');
      }
      if (applied) ev.allItems = true;
    }
    if (isObject(data) && has('unevaluatedProperties')) {
      const o = /** @type {Record<string, unknown>} */ (data);
      for (const name of Object.keys(o)) {
        if (ev.names.has(name)) continue;
        ev.names.add(name);
        apply(s.unevaluatedProperties, o[name], `${path}/${esc(name)}`, 'unevaluatedProperties');
      }
    }
    return { valid, ev: valid ? ev : NONE };
  }

  // ---------------------------------------------------------------- the evaluation
  /** A pointer no longer than its bound, cut at a segment. @param {string} p */
  const bounded = (p) => (p.length <= 400 ? p : p.slice(0, p.slice(0, 401).lastIndexOf('/')));
  /** @param {Problem} p @param {'invalid'|'unsupported'} state */
  const refused = (p, state) => JSON.stringify({
    state, problem: p.message.slice(0, 300),
    ...(p.pointer !== undefined ? { pointer: bounded(p.pointer) } : {}),
    ...(p.keyword !== undefined ? { keyword: p.keyword.slice(0, 100) } : {}),
  });
  const unimplemented = [...APPLIED].find((k) => !IMPLEMENTED.has(k));
  if (unimplemented !== undefined) return JSON.stringify({ state: 'unsupported', problem: 'the profile applies a keyword this evaluator does not implement', keyword: String(unimplemented).slice(0, 100) });
  if (profile.references.resolution !== 'internal' || profile.references.unresolved !== 'invalid' || profile.references.fetch !== false || profile.annotations.unknownKeywords !== 'annotation') {
    return JSON.stringify({ state: 'unsupported', problem: 'the profile asks for reference or annotation behaviour this evaluator does not implement' });
  }
  try {
    index(document, '');
    register(document, DEFAULT_BASE, null, false);
    prepareReachable(document);
    const results = instances.map((/** @type {unknown} */ instance) => {
      /** @type {SchemaError[]} */
      const errors = [];
      const { valid } = evaluate(document, instance, '', [], errors);
      return { valid, errors: valid ? [] : errors.slice(0, 50).map((e) => ({ at: bounded(e.at), keyword: e.keyword })) };
    });
    return JSON.stringify({ state: 'supported', results });
  } catch (err) {
    if (err instanceof Unsupported) return refused(err, 'unsupported');
    if (err instanceof Problem) return refused(err, 'invalid');
    return JSON.stringify({ state: 'unavailable', problem: err instanceof RangeError ? 'depth' : 'error' });
  }
}

/**
 * URI-reference resolution (RFC 3986 section 5, as the platform's WHATWG URL parser implements it): the absolute URI
 * a reference names against a base, or null when it names none. The one capability the evaluator's context receives.
 * @param {string} reference @param {string} base
 * @returns {string | null}
 */
function resolveUri(reference, base) {
  try {
    return new URL(reference, base).href;
  } catch {
    return null;
  }
}

const SOURCE = `(${evaluator.toString()})(input, resolveUri)`;
const SCRIPT = new vm.Script(SOURCE, { filename: 'declared-schema-evaluator.js' });

/**
 * Evaluate a declared schema against instances, within a time bound.
 * @param {unknown} schema the declared schema (an object or a boolean)
 * @param {unknown[]} instances the instances to judge, in order
 * @param {{profile: import('../policy/authoring-evaluation.js').EvaluationProfile, timeoutMs: number}} opts the evaluation profile
 *   (policy authoring-evaluation, injected) and the time bound (policy authoring.evaluationMs)
 * @returns {Evaluation}
 */
export function evaluateDeclared(schema, instances, { profile, timeoutMs }) {
  const context = vm.createContext({ input: JSON.stringify({ schema, instances, profile }), resolveUri }, { codeGeneration: { strings: false, wasm: false } });
  try {
    return JSON.parse(String(SCRIPT.runInContext(context, { timeout: timeoutMs })));
  } catch (err) {
    if (err && typeof err === 'object' && /** @type {any} */ (err).code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') return { state: 'unavailable', problem: 'time' };
    if (err instanceof RangeError || /** @type {any} */ (err)?.name === 'RangeError') return { state: 'unavailable', problem: 'depth' };
    throw err;
  }
}
