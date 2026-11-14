// @ts-check
/**
 * The request projection grammar (docs/authoring-conformance-plan.md 6.3; Ring 0, pure): one generic mechanism that
 * applies a request form's copy rules to a source {document, candidate} and gives the request, the members of the
 * document it leaves out and its diagnostics. Closed and data-only: rules are JSON pointer pairs (RFC 6901), a `*`
 * segment in from iterates an array and in to takes the source's indexes in order (the two hold the same number of
 * `*`); no script, no function name, no producer identity. Rules apply in order. A destination is created as an object
 * (an array when the next segment is an array index); writing a member into an object an earlier rule created or copied
 * is allowed; a destination that already holds a different value is a conflict (an equal value is no change). A missing
 * source member is omitted, never invented. The values written are copies: the source is never changed. Every bound is
 * injected (policy/workbench authoring.projection).
 *
 * The grammar's own forms are data too (policy/workbench authoring.grammarForms) and reproduce the grammar v1 request
 * texts exactly; a retained profile definition's declared forms go through the same function.
 *
 * Contracted diagnostic codes (contracts/workbench/author/requests v1 diagnostic):
 *   source-missing         a rule's source member is absent: its destination is omitted (the request is still made)
 *   destination-conflict   a destination already holds a different value (or a container of another kind)
 *   wildcard-mismatch      a rule's `*` segments in from and to do not pair up
 *   rules-exceeded         the form has more rules than rulesMax (no rule is applied)
 *   expansion-exceeded     the projected request is larger than outputMaxBytes (never cut)
 *   unsupported-construct  a rule the closed grammar cannot apply: the request's root as a destination, a `*` over a
 *                          value that is not an array, an array element written past the array's end (a gap)
 * Every code but source-missing leaves no request: the form is shown with why it cannot be applied, never repaired.
 * One diagnostic per rule and code: the first place it occurred, and how many places when more than one.
 *
 * The measurer's independent projectedRequest (test/helpers/authoring-measure.js) is the reference: identical
 * canonical text for every fixture form and for the grammar's own forms.
 */
import { canonicalJson } from './composition.js';

/**
 * @typedef {{from: string, to: string}} Rule
 *   contracts/workbench/authoring-profile v1 rule.
 * @typedef {'source-missing'|'destination-conflict'|'wildcard-mismatch'|'rules-exceeded'|'expansion-exceeded'|'unsupported-construct'} DiagnosticCode
 * @typedef {{code: DiagnosticCode, rule?: number, at?: string, count?: number}} ProjectionDiagnostic
 *   contracts/workbench/author/requests v1 diagnostic: rule, the index of the rule it is about; at, the first source or
 *   destination pointer it is about; count, how many places, when more than one.
 * @typedef {{rulesMax: number, outputMaxBytes: number, omittedListed: number}} ProjectionBounds
 *   policy/workbench authoring.projection, injected.
 * @typedef {{document: unknown, candidate: unknown}} ProjectionSource
 * @typedef {{
 *   value?: Record<string, unknown>, text?: string, bytes?: number, omitted: string[], omittedCount: number,
 *   diagnostics: ProjectionDiagnostic[],
 * }} Projection
 *   value and text (canonical-json.v1) and its UTF-8 bytes when the projection produced a request (absent when a
 *   diagnostic other than source-missing stopped it); omitted: the members of the document the request leaves out
 *   (JSON pointers into the source, the largest such members, in document order by member name), at most omittedListed
 *   of them; omittedCount: how many there are in all; diagnostics in rule order.
 */

/** The diagnostics after which no request is made. */
const STOPS = new Set(['destination-conflict', 'wildcard-mismatch', 'rules-exceeded', 'expansion-exceeded', 'unsupported-construct']);

/** An array index (RFC 6901: no leading zero). */
const INDEX = /^(?:0|[1-9][0-9]*)$/;

/**
 * A pointer's reference tokens, unescaped, or null when the text is no JSON pointer.
 * @param {unknown} pointer @returns {string[] | null}
 */
function tokensOf(pointer) {
  if (pointer === '') return [];
  if (typeof pointer !== 'string' || !pointer.startsWith('/')) return null;
  const parts = pointer.slice(1).split('/');
  if (parts.some((p) => /~(?![01])/.test(p))) return null;
  return parts.map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'));
}

/** @param {string[]} tokens */
const pointerOf = (tokens) => tokens.map((t) => `/${t.replace(/~/g, '~0').replace(/\//g, '~1')}`).join('');

/** @param {string} text */
const bytesOf = (text) => Buffer.byteLength(text, 'utf8');

/** @param {object} o @param {string} key @param {unknown} value */
const define = (o, key, value) => Object.defineProperty(o, key, { value, enumerable: true, writable: true, configurable: true });

/**
 * A copy of a JSON value: its own members only, a member named like an inherited one (__proto__) kept as a member.
 * @param {unknown} v @returns {unknown}
 */
function copyOf(v) {
  if (Array.isArray(v)) return v.map(copyOf);
  if (v !== null && typeof v === 'object') {
    const o = /** @type {Record<string, unknown>} */ (v);
    const out = {};
    for (const k of Object.keys(o)) if (o[k] !== undefined) define(out, k, copyOf(o[k]));
    return out;
  }
  return v;
}

/**
 * One member of a JSON value by its token: an array's element by index, an object's own member; else undefined.
 * @param {unknown} node @param {string} token
 */
function memberOf(node, token) {
  if (Array.isArray(node)) return INDEX.test(token) && Number(token) < node.length ? node[Number(token)] : undefined;
  if (node !== null && typeof node === 'object') return Object.hasOwn(node, token) ? /** @type {Record<string, unknown>} */ (node)[token] : undefined;
  return undefined;
}

/**
 * Every value a rule's source reaches (every index of an array at a `*`), with its concrete pointer and the indexes
 * its `*` segments took; the absent members it named; the places a `*` met a value that is not an array.
 * @param {unknown} source @param {string[]} tokens
 */
function reach(source, tokens) {
  /** @type {{value: unknown, at: string[], indexes: string[]}[]} */
  const found = [];
  /** @type {string[]} */
  const missing = [];
  /** @type {string[]} */
  const unsupported = [];
  /** @param {unknown} node @param {number} k @param {string[]} at @param {string[]} indexes */
  const walk = (node, k, at, indexes) => {
    if (k === tokens.length) {
      found.push({ value: node, at, indexes });
      return;
    }
    const token = tokens[k];
    if (token === '*') {
      if (!Array.isArray(node)) unsupported.push(pointerOf(at));
      else node.forEach((v, i) => walk(v, k + 1, [...at, String(i)], [...indexes, String(i)]));
      return;
    }
    const next = memberOf(node, token);
    if (next === undefined) missing.push(pointerOf([...at, token]));
    else walk(next, k + 1, [...at, token], indexes);
  };
  walk(source, 0, [], []);
  return { found, missing, unsupported };
}

/** The container a destination's missing step is created as. @param {string} next the token after it */
const containerFor = (next) => (INDEX.test(next) ? [] : {});

/**
 * Write one value at a destination of the request (never at its root).
 * @param {Record<string, unknown>} root @param {string[]} tokens @param {unknown} value
 * @returns {'written'|'same'|'destination-conflict'|'unsupported-construct'}
 */
function put(root, tokens, value) {
  /** @type {unknown} */
  let node = root;
  for (let k = 0; k < tokens.length; k++) {
    const token = tokens[k];
    const last = k === tokens.length - 1;
    /** @type {unknown} */
    let next;
    if (Array.isArray(node)) {
      if (!INDEX.test(token)) return 'destination-conflict';
      const i = Number(token);
      if (i > node.length) return 'unsupported-construct';
      if (i === node.length) {
        node.push(last ? copyOf(value) : containerFor(tokens[k + 1]));
        if (last) return 'written';
      }
      next = node[i];
    } else if (node !== null && typeof node === 'object') {
      if (!Object.hasOwn(node, token)) {
        define(node, token, last ? copyOf(value) : containerFor(tokens[k + 1]));
        if (last) return 'written';
      }
      next = /** @type {Record<string, unknown>} */ (node)[token];
    } else return 'destination-conflict';
    if (last) return canonicalJson(next) === canonicalJson(value) ? 'same' : 'destination-conflict';
    node = next;
  }
  return 'unsupported-construct';
}

/**
 * The members of the document a request leaves out: the largest members none of whose content was carried, in
 * document order by member name (canonical-json.v1's order), at most `listed` of them, and how many in all.
 * @param {unknown} source @param {string[][]} carried the concrete source paths carried into the request
 * @param {number} listed
 */
function omissionsOf(source, carried, listed) {
  /** @typedef {{whole: boolean, next: Map<string, Node>}} Node */
  /** @type {Node} */
  const root = { whole: false, next: new Map() };
  for (const path of carried) {
    let node = root;
    for (const token of path) {
      if (node.whole) break;
      let child = node.next.get(token);
      if (!child) node.next.set(token, (child = { whole: false, next: new Map() }));
      node = child;
    }
    node.whole = true;
  }
  /** @type {string[]} */
  const omitted = [];
  let count = 0;
  /** @param {unknown} value @param {Node | undefined} node @param {string[]} at */
  const visit = (value, node, at) => {
    if (node?.whole) return;
    if (!node) {
      count += 1;
      if (omitted.length < listed) omitted.push(pointerOf(at));
      return;
    }
    if (Array.isArray(value)) value.forEach((v, i) => visit(v, node.next.get(String(i)), [...at, String(i)]));
    else if (value !== null && typeof value === 'object') {
      const o = /** @type {Record<string, unknown>} */ (value);
      for (const k of Object.keys(o).sort()) if (o[k] !== undefined) visit(o[k], node.next.get(k), [...at, k]);
    }
  };
  const document = memberOf(source, 'document');
  if (!root.whole && document !== undefined) visit(document, root.next.get('document'), ['document']);
  return { omitted, count };
}

/**
 * Apply a form's rules to a source.
 * @param {ProjectionSource} source @param {readonly Rule[]} rules @param {ProjectionBounds} bounds
 * @returns {Projection}
 */
export function project(source, rules, bounds) {
  if (rules.length > bounds.rulesMax) return { omitted: [], omittedCount: 0, diagnostics: [{ code: 'rules-exceeded' }] };
  /** @type {Record<string, unknown>} */
  const request = {};
  /** @type {Map<string, ProjectionDiagnostic>} */
  const noted = new Map();
  /** @param {DiagnosticCode} code @param {number} rule @param {string} [at] */
  const note = (code, rule, at) => {
    const seen = noted.get(`${rule} ${code}`);
    if (seen) seen.count = (seen.count ?? 1) + 1;
    else noted.set(`${rule} ${code}`, { code, rule, ...(at !== undefined ? { at } : {}) });
  };
  /** @type {string[][]} */
  const carried = [];
  let written = 0;
  let exceeded = false;
  for (let i = 0; i < rules.length && !exceeded; i++) {
    const from = tokensOf(rules[i].from);
    const to = tokensOf(rules[i].to);
    if (!from || !to) {
      note('unsupported-construct', i);
      continue;
    }
    if (to.length === 0) {
      note('unsupported-construct', i, '');
      continue;
    }
    if (from.filter((t) => t === '*').length !== to.filter((t) => t === '*').length) {
      note('wildcard-mismatch', i);
      continue;
    }
    const { found, missing, unsupported } = reach(source, from);
    for (const at of missing) note('source-missing', i, at);
    for (const at of unsupported) note('unsupported-construct', i, at);
    for (const { value, at, indexes } of found) {
      let n = 0;
      const into = to.map((t) => (t === '*' ? indexes[n++] : t));
      const done = put(request, into, value);
      if (done === 'destination-conflict' || done === 'unsupported-construct') {
        note(done, i, pointerOf(into));
        continue;
      }
      carried.push(at);
      if (done === 'written') written += bytesOf(canonicalJson(value));
      // What is written is disjoint (nothing is ever replaced), so the request is at least this large already.
      if (written > bounds.outputMaxBytes) {
        note('expansion-exceeded', i);
        exceeded = true;
        break;
      }
    }
  }
  const diagnostics = [...noted.values()];
  if (diagnostics.some((d) => STOPS.has(d.code))) return { omitted: [], omittedCount: 0, diagnostics };
  const text = canonicalJson(request);
  const bytes = bytesOf(text);
  if (bytes > bounds.outputMaxBytes) return { omitted: [], omittedCount: 0, diagnostics: [...diagnostics, { code: 'expansion-exceeded' }] };
  const { omitted, count } = omissionsOf(source, carried, bounds.omittedListed);
  return { value: request, text, bytes, omitted, omittedCount: count, diagnostics };
}
