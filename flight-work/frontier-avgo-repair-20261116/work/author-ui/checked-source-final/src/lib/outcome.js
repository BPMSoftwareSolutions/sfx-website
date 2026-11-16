// @ts-check

/** @typedef {null | boolean | number | string | Json[] | JsonObject} Json */
/** @typedef {{[key: string]: Json}} JsonObject */
/** @typedef {{numberAt: (pointer: string) => string | undefined, objectAt: (pointer: string) => OutcomeSource | undefined}} OutcomeSyntax */
/** @typedef {{data: string, syntax?: OutcomeSyntax}} OutcomeSource */
/**
 * The drawing bound a kept structured outcome passes (classifyKept): nested deeper than parseMaxDepth, or more members
 * than parseMaxMembers. Its data is still whole; only the structured view is not drawn.
 * @typedef {{reason: 'depth' | 'members', bound: number}} Undrawn
 */
/** @typedef {{kind: 'prose', text: string, replyOmitted?: number} | (OutcomeSource & {undrawn?: Undrawn} & ({kind: 'data', value: Json[] | JsonObject} | {kind: 'outcome', contractId: string, value: JsonObject}))} ClassifiedOutcome */
/** @typedef {{parseMaxDepth: number, parseMaxMembers: number, replyMaxChars?: number}} ParseBounds */

/** No drawing bound: the whole text laid out, as the Data tab shows a kept outcome past the drawing bounds. */
const UNBOUNDED = Object.freeze({ parseMaxDepth: Infinity, parseMaxMembers: Infinity });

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

/** A JSON text's tokens: a string, a structural character, or a literal (a number, true, false, null). */
const JSON_TOKEN = /"(?:[^"\\]|\\[\s\S])*"|[{}\[\],:]|[^\s{}\[\],:"]+/g;

/**
 * Reindent already parsed JSON without reserializing its tokens. Check lexical depth and member
 * count too, since a duplicate key can hide an earlier member or subtree in the parsed object.
 * @param {string} source @param {ParseBounds} bounds
 */
function prettyJson(source, bounds) {
  const laid = layoutJson(source, bounds);
  return laid && 'source' in laid ? laid.source : undefined;
}

/**
 * prettyJson, saying which drawing bound a text passes (depth or members) when it passes one; undefined for no tokens.
 * @param {string} source @param {ParseBounds} bounds
 * @returns {{source: OutcomeSource} | {passed: 'depth' | 'members'} | undefined}
 */
function layoutJson(source, bounds) {
  const tokens = source.match(JSON_TOKEN);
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
        if (depth > bounds.parseMaxDepth) return { passed: 'depth' };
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
    if (members > bounds.parseMaxMembers) return { passed: 'members' };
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
  return { source: withSyntax('', parts.join('')) };
}

/** @param {string} text @param {number | undefined} limit */
function withinReplyLimit(text, limit) {
  if (limit === undefined || text.length <= limit) return true;
  let chars = 0;
  for (const _ of text) if (++chars > limit) return false;
  return true;
}

/** The tokens of a JSON pointer, unescaped (RFC 6901). @param {string} pointer */
const pointerTokens = (pointer) => (pointer === '' ? [] : pointer.split('/').slice(1).map((s) => s.replaceAll('~1', '/').replaceAll('~0', '~')));

/**
 * The exact text of the value a JSON pointer names in a JSON text, as the text carries it (its own tokens and spacing),
 * or undefined when the pointer names nothing there. Where a key repeats along the way the last occurrence holds, as
 * JSON.parse keeps the last: the text found parses to the value JSON.parse(text) holds at the pointer. One pass over the
 * tokens, iterative, so no depth the parser accepted can exhaust it. The text must be valid JSON (one JSON.parse
 * accepted). Ring 0: pure.
 * @param {string} text @param {string} pointer
 * @returns {string | undefined}
 */
export function jsonSpan(text, pointer) {
  const want = pointerTokens(pointer);
  /** @type {{array: boolean, depth: number, onPath: boolean, index: number, key: string | undefined, target: boolean, start: number}[]} */
  const frames = [];
  /** @type {{start: number, end: number} | undefined} */
  let found;
  for (const m of text.matchAll(JSON_TOKEN)) {
    const token = m[0];
    const at = /** @type {number} */ (m.index);
    const top = frames.at(-1);
    if (token === ',') {
      if (top?.array) top.index += 1;
      else if (top) top.key = undefined;
      continue;
    }
    if (token === ':') continue;
    if (token === '}' || token === ']') {
      const closed = /** @type {(typeof frames)[number]} */ (frames.pop());
      if (closed.target) found = { start: closed.start, end: at + 1 };
      continue;
    }
    // A member's name: the next value is that member's.
    if (top && !top.array && top.key === undefined) {
      top.key = JSON.parse(token);
      continue;
    }
    // A value begins: at the root, or as the current element or member of the innermost container.
    const depth = top ? top.depth + 1 : 0;
    const step = top ? (top.array ? String(top.index) : /** @type {string} */ (top.key)) : undefined;
    const onPath = top ? top.onPath && top.depth < want.length && step === want[top.depth] : true;
    const target = onPath && depth === want.length;
    // A value on the pointer's way replaces any earlier occurrence of its key, and whatever was found inside that one.
    if (onPath) found = undefined;
    if (token === '{' || token === '[') frames.push({ array: token === '[', depth, onPath, index: 0, key: undefined, target, start: at });
    else if (target) found = { start: at, end: at + token.length };
  }
  return found ? text.slice(found.start, found.end) : undefined;
}

/**
 * A parsed JSON value written back as JSON text that parses to exactly the same value: as JSON.stringify writes it, except
 * the two values JSON.stringify cannot write back (negative zero as -0, an overflowed number as 1e999 or -1e999). For a
 * value whose delivered text is not at hand. Iterative, so no depth the parser accepted can exhaust it. Ring 0: pure.
 * @param {unknown} root
 * @returns {string}
 */
export function exactJson(root) {
  /** @type {string[]} */
  const parts = [];
  /** @type {({text: string} | {value: unknown})[]} */
  const work = [{ value: root }];
  while (work.length) {
    const item = /** @type {{text: string} | {value: unknown}} */ (work.pop());
    if ('text' in item) {
      parts.push(item.text);
      continue;
    }
    const v = item.value;
    if (typeof v === 'number') parts.push(Object.is(v, -0) ? '-0' : Number.isFinite(v) ? JSON.stringify(v) : v > 0 ? '1e999' : v < 0 ? '-1e999' : 'null');
    else if (v === null || typeof v !== 'object') parts.push(JSON.stringify(v) ?? 'null');
    else if (Array.isArray(v)) {
      parts.push('[');
      work.push({ text: ']' });
      for (let i = v.length - 1; i >= 0; i--) {
        work.push({ value: v[i] });
        if (i) work.push({ text: ',' });
      }
    } else {
      const entries = Object.entries(v);
      parts.push('{');
      work.push({ text: '}' });
      for (let i = entries.length - 1; i >= 0; i--) {
        work.push({ value: entries[i][1] }, { text: `${JSON.stringify(entries[i][0])}:` });
        if (i) work.push({ text: ',' });
      }
    }
  }
  return parts.join('');
}

/**
 * A kept structured outcome as the answer (Consumer Stability C09; the audit's F03), from its exact JSON text as the run
 * answered it (workbench/retained-outcome json): an outcome when it names its contract, else data, always whole. Within the
 * drawing bounds (parseMaxDepth, parseMaxMembers, counted on the text as a duplicate key can hide members) it is laid out
 * with its syntax for the structured view; past them it is still laid out whole, every token as answered, for the Data
 * tab, and marked undrawn with the bound it passed, so the view says it is not drawn and the data stays complete. The
 * retention keeps whatever the API delivered; these bounds only decide what the structured view draws.
 * @param {string} text the kept JSON text of a JSON object or array @param {ParseBounds} bounds
 * @returns {ClassifiedOutcome}
 */
export function classifyKept(text, bounds) {
  const value = /** @type {JsonObject | Json[]} */ (JSON.parse(text));
  const contractId = outcomeContract(value);
  const laid = layoutJson(text, bounds);
  /** @type {OutcomeSource & {undrawn?: Undrawn}} */
  let source;
  if (laid && 'source' in laid) source = laid.source;
  else {
    const whole = layoutJson(text, UNBOUNDED);
    const passed = laid && 'passed' in laid ? laid.passed : 'members';
    source = { data: whole && 'source' in whole ? whole.source.data : text, undrawn: { reason: passed, bound: passed === 'depth' ? bounds.parseMaxDepth : bounds.parseMaxMembers } };
  }
  return contractId
    ? { kind: 'outcome', contractId, value: /** @type {JsonObject} */ (value), ...source }
    : { kind: 'data', value, ...source };
}

/**
 * A structured source handed in as a value (a kept record, a run's own output): the answer, whole, when it names its
 * contract and is within the bounds and the reply's limit; undefined otherwise, and the caller classifies the reply.
 * @param {unknown} structured @param {ParseBounds} bounds
 * @returns {ClassifiedOutcome | undefined}
 */
function classifyStructured(structured, bounds) {
  const contractId = outcomeContract(structured);
  if (!contractId || !boundedJson(structured, bounds)) return undefined;
  const source = JSON.stringify(structured);
  if (!withinReplyLimit(source, bounds.replyMaxChars)) return undefined;
  const exact = prettyJson(source, bounds);
  return exact ? { kind: 'outcome', contractId, value: /** @type {JsonObject} */ (structured), ...exact } : undefined;
}

/**
 * Classify a retained answer within the injected bounds. A cut reply stays prose even if its kept
 * prefix happens to parse. The optional structured source is reserved for an output that declares it (a kept record, a
 * run's own output): within the bounds it is the answer, whole; past them the reply is classified. A turn's kept
 * structured outcome is classified from its exact text (classifyKept).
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
