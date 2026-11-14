// @ts-check

/** @typedef {null | boolean | number | string | Json[] | JsonObject} Json */
/** @typedef {{[key: string]: Json}} JsonObject */
/** @typedef {{numberAt: (pointer: string) => string | undefined, objectAt: (pointer: string) => OutcomeSource | undefined}} OutcomeSyntax */
/** @typedef {{data: string, syntax?: OutcomeSyntax}} OutcomeSource */
/** @typedef {{kind: 'prose', text: string, replyOmitted?: number} | (OutcomeSource & ({kind: 'data', value: Json[] | JsonObject} | {kind: 'outcome', contractId: string, value: JsonObject}))} ClassifiedOutcome */
/**
 * structuredMaxBytes: the bound of a structured source kept whole (a turn's retained structured outcome, C09); when it is
 * given, a structured source is classified by structuredFit, the rule the retention applies.
 * @typedef {{parseMaxDepth: number, parseMaxMembers: number, replyMaxChars?: number, structuredMaxBytes?: number}} ParseBounds
 */
/** @typedef {{parseMaxDepth: number, parseMaxMembers: number, structuredMaxBytes: number}} StructuredBounds */
/**
 * Whether a structured outcome is kept and drawn whole: within, with its JSON text and that text's UTF-8 bytes; or the
 * first bound it passes (value: a value JSON cannot keep exactly; depth, members, bytes: past that bound, named).
 * @typedef {{within: true, text: string, bytes: number}
 *   | {within: false, reason: 'value'}
 *   | {within: false, reason: 'depth'|'members', bound: number}
 *   | {within: false, reason: 'bytes', bound: number, bytes: number}} StructuredFit
 */

const CONTRACT_ID = /^[a-z0-9]+(-[a-z0-9]+)*\.v[0-9]+$/;

/** A view id also has to fit the content key with its seven-character revision suffix. @param {unknown} id @returns {id is string} */
export function isViewContractId(id) {
  return typeof id === 'string' && id.length <= 93 && CONTRACT_ID.test(id);
}

/** @param {unknown} value @returns {value is JsonObject} */
export function isObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === null || prototype === Object.prototype;
}

/** @param {unknown} value */
export function outcomeContract(value) {
  if (!isObject(value) || !Object.hasOwn(value, 'contractId')) return undefined;
  const id = value.contractId;
  if (typeof id === 'string' && CONTRACT_ID.test(id)) return id;
}

/** @param {string} base @param {string|number} member */
export function memberPointer(base, member) {
  return `${base}/${String(member).replaceAll('~', '~0').replaceAll('/', '~1')}`;
}

/** @param {unknown} value @param {ParseBounds} bounds @param {boolean} parsed @returns {value is JsonObject | Json[]} */
function boundedJson(value, bounds, parsed = false) {
  if (!isObject(value) && !Array.isArray(value)) return false;
  const pending = [{ value, depth: 1 }];
  let members = 0;
  while (pending.length) {
    const { value: current, depth } = pending.pop();
    if (depth > bounds.parseMaxDepth) return false;
    const children = Object.values(current);
    members += children.length;
    if (members > bounds.parseMaxMembers) return false;
    for (const child of children) {
      if (isObject(child) || Array.isArray(child)) pending.push({ value: child, depth: depth + 1 });
      else if (child !== null && typeof child !== 'string' && typeof child !== 'boolean'
          && !(typeof child === 'number' && (parsed || Number.isFinite(child)))) return false;
    }
  }
  return true;
}

/**
 * Reindent already parsed JSON without reserializing its tokens. Check lexical depth and member
 * count too, since a duplicate key can hide an earlier member or subtree in the parsed object.
 * @param {string} source @param {ParseBounds} bounds
 */
function prettyJson(source, bounds) {
  const tokens = source.match(/"(?:[^"\\]|\\[\s\S])*"|[{}\[\],:]|[^\s{}\[\],:"]+/g);
  if (!tokens) return undefined;
  /** @type {{pointer: string, start: number, depth: number, index?: number, key?: string}[]} */
  const frames = [];
  /** @type {Map<string, {start: number, end: number, depth: number}>} */
  const containers = new Map();
  /** @type {Map<string, string>} */
  const numbers = new Map();
  const parts = [];
  let depth = 0;
  let members = 0;
  const newline = () => `\n${'  '.repeat(depth)}`;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const parent = frames.at(-1);
    const pointer = () => parent ? memberPointer(parent.pointer, parent.index ?? parent.key) : '';
    switch (token) {
      case '{':
      case '[':
        frames.push({ pointer: pointer(), start: parts.length, depth, ...(token === '[' ? { index: 0 } : {}) });
        depth++;
        if (depth > bounds.parseMaxDepth) return undefined;
        parts.push(token);
        if (tokens[i + 1] !== (token === '{' ? '}' : ']')) {
          members++;
          parts.push(newline());
        }
        break;
      case '}':
      case ']':
        depth--;
        if (tokens[i - 1] !== (token === '}' ? '{' : '[')) parts.push(newline());
        parts.push(token);
        containers.set(parent.pointer, { start: parent.start, end: parts.length, depth: parent.depth });
        frames.pop();
        break;
      case ',':
        if (parent.index === undefined) parent.key = undefined;
        else parent.index++;
        members++;
        parts.push(token, newline());
        break;
      case ':': parts.push(': '); break;
      default:
        if (parent.index === undefined && parent.key === undefined) parent.key = JSON.parse(token);
        else if (/^[-0-9]/.test(token)) numbers.set(pointer(), token);
        parts.push(token);
    }
    if (members > bounds.parseMaxMembers) return undefined;
  }

  /** @param {string} prefix @param {string} data @returns {OutcomeSource} */
  function withSyntax(prefix, data) {
    return {
      data,
      syntax: {
        numberAt: (pointer) => numbers.get(prefix + pointer),
        objectAt(pointer) {
          const path = prefix + pointer;
          const container = containers.get(path);
          if (!container) return undefined;
          const { start, end, depth } = container;
          const lines = parts.slice(start, end).join('').split('\n');
          return withSyntax(path, lines.map((line, index) => index === 0 ? line : line.slice(depth * 2)).join('\n'));
        },
      },
    };
  }
  return withSyntax('', parts.join(''));
}

/** @param {string} text @param {number | undefined} limit */
function withinReplyLimit(text, limit) {
  if (limit === undefined || text.length <= limit) return true;
  let chars = 0;
  for (const _ of text) if (++chars > limit) return false;
  return true;
}

/** UTF-8 bytes of a string, as JSON text is stored and sent. @param {string} text */
const utf8Bytes = (text) => new TextEncoder().encode(text).length;

/**
 * The one rule by which a structured outcome is kept whole and drawn (Consumer Stability C09; the audit's F03): a JSON
 * object or array whose every value JSON keeps exactly (strings, booleans, null, finite numbers other than negative
 * zero), at most parseMaxDepth deep (the document itself is depth 1), with at most parseMaxMembers members (every
 * object member and array element, counted together), whose JSON text is at most structuredMaxBytes UTF-8 bytes. A
 * turn's retention (src/server/workbench/service.js) and the classifier both apply it, with the same injected bounds,
 * so what a turn keeps is what it draws. It names the first bound passed, never a part of the document.
 * @param {unknown} value @param {StructuredBounds} bounds
 * @returns {StructuredFit}
 */
export function structuredFit(value, bounds) {
  if (!isObject(value) && !Array.isArray(value)) return { within: false, reason: 'value' };
  /** @type {{value: JsonObject | Json[], depth: number}[]} */
  const pending = [{ value, depth: 1 }];
  let members = 0;
  while (pending.length) {
    const { value: current, depth } = /** @type {{value: JsonObject | Json[], depth: number}} */ (pending.pop());
    if (depth > bounds.parseMaxDepth) return { within: false, reason: 'depth', bound: bounds.parseMaxDepth };
    const children = Object.values(current);
    members += children.length;
    if (members > bounds.parseMaxMembers) return { within: false, reason: 'members', bound: bounds.parseMaxMembers };
    for (const child of children) {
      if (isObject(child) || Array.isArray(child)) pending.push({ value: child, depth: depth + 1 });
      else if (!(child === null || typeof child === 'string' || typeof child === 'boolean'
          || (typeof child === 'number' && Number.isFinite(child) && !Object.is(child, -0)))) return { within: false, reason: 'value' };
    }
  }
  const text = JSON.stringify(value);
  const bytes = utf8Bytes(text);
  return bytes <= bounds.structuredMaxBytes ? { within: true, text, bytes } : { within: false, reason: 'bytes', bound: bounds.structuredMaxBytes, bytes };
}

/**
 * A structured source as the answer, whole: an outcome when it names its contract, else data. Undefined when it is past
 * the bounds, and the caller falls back to the reply. With structuredMaxBytes the bounds are structuredFit's (a turn's
 * retained structured outcome); without it, an older caller's rule holds unchanged (a kept record or a run's own output
 * that names its contract, its JSON within the reply's limit).
 * @param {unknown} structured @param {ParseBounds} bounds
 * @returns {ClassifiedOutcome | undefined}
 */
function classifyStructured(structured, bounds) {
  const contractId = outcomeContract(structured);
  /** @type {string} */
  let source;
  if (bounds.structuredMaxBytes !== undefined) {
    const fit = structuredFit(structured, { parseMaxDepth: bounds.parseMaxDepth, parseMaxMembers: bounds.parseMaxMembers, structuredMaxBytes: bounds.structuredMaxBytes });
    if (!fit.within) return undefined;
    source = fit.text;
  } else {
    if (!contractId || !boundedJson(structured, bounds)) return undefined;
    source = JSON.stringify(structured);
    if (!withinReplyLimit(source, bounds.replyMaxChars)) return undefined;
  }
  const exact = prettyJson(source, bounds);
  if (!exact) return undefined;
  return contractId
    ? { kind: 'outcome', contractId, value: /** @type {JsonObject} */ (structured), ...exact }
    : { kind: 'data', value: /** @type {JsonObject | Json[]} */ (structured), ...exact };
}

/**
 * Classify a retained answer within the injected bounds. A cut reply stays prose even if its kept
 * prefix happens to parse. The optional structured source is reserved for an output that declares it: a turn's kept
 * structured outcome, a kept record, a run's own output. Within the bounds it is the answer, whole; past them the reply
 * is classified.
 * @param {string} reply
 * @param {ParseBounds} bounds
 * @param {{replyOmitted?: number, structured?: unknown}} [options]
 * @returns {ClassifiedOutcome}
 */
export function classifyOutcome(reply, bounds, { replyOmitted, structured } = {}) {
  if (structured !== undefined) {
    const answer = classifyStructured(structured, bounds);
    if (answer) return answer;
  }

  const prose = /** @type {const} */ ({ kind: 'prose', text: reply, ...(replyOmitted > 0 ? { replyOmitted } : {}) });
  if (replyOmitted > 0 || !withinReplyLimit(reply, bounds.replyMaxChars)) return prose;
  let value;
  try { value = JSON.parse(reply); } catch { return prose; }
  if (!boundedJson(value, bounds, true)) return prose;
  const exact = prettyJson(reply, bounds);
  if (!exact) return prose;
  const contractId = outcomeContract(value);
  return contractId ? { kind: 'outcome', contractId, value: /** @type {JsonObject} */ (value), ...exact } : { kind: 'data', value, ...exact };
}

/** @param {Json} value @returns {string[]} */
export function outcomeFields(value) {
  /** @type {string[]} */
  const fields = [];
  /** @param {Json} node @param {string} pointer */
  function collect(node, pointer) {
    if (pointer) fields.push(pointer);
    if (isObject(node) || Array.isArray(node)) {
      for (const [key, child] of Object.entries(node)) collect(child, memberPointer(pointer, key));
    }
  }
  collect(value, '');
  return fields;
}
