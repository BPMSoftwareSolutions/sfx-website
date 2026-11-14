// @ts-check
import { resolvePointer } from './projection.js';
import { isObject, memberPointer, outcomeContract, outcomeFields } from './outcome.js';
import { CURRENCY_CODE, absentValue, codeValue, formatValue, genericItems, typeName, uncoveredItems } from './outcome-display.js';
import { resolveTimeline } from './outcome-primitives/timeline.js';
import { resolveRelations } from './outcome-primitives/relations.js';
import { resolveComparison } from './outcome-primitives/comparison.js';

/** @typedef {import('./outcome.js').JsonObject} JsonObject */
/** @typedef {import('./outcome.js').Json} Json */
/** @typedef {import('./outcome.js').ClassifiedOutcome} ClassifiedOutcome */
/** @typedef {import('./outcome.js').OutcomeSyntax} OutcomeSyntax */
/** @typedef {import('./outcome-display.js').DisplayValue} DisplayValue */
/** @typedef {import('./outcome-display.js').GenericNode} GenericNode */
/** @typedef {import('./outcome-display.js').Tone} Tone */
/** @typedef {{pointer: string, optional?: boolean, absence?: string}} PointerBinding */
/** @typedef {PointerBinding & {as?: string, map?: string, encoding?: string, places?: number, currency?: string|{pointer: string}}} Binding */
/** @typedef {{pointer: string} & ({equals: Json}|{in: Json[]}|{exists: boolean})} Condition */
/** @typedef {Record<string, any> & {primitive: string}} Block */
/** @typedef {Record<string, any> & {contractId: string, name: string, revision: number}} View */
/** @typedef {{pointer: string, expected: string, actual: string}} Issue */
/** @typedef {{name: string, revision: number}} ViewIdentity */
/** @typedef {{
 * maxBlocks: number, maxBindings: number, maxMapEntries: number, maxLabelChars: number,
 * maxCalloutChars: number, maxTableRows: number, maxNestedDepth: number, maxViewBytes: number
 * }} Bounds */
/** @typedef {{bounds: Bounds, views: (contractId: string) => View | undefined, principalId?: string}} Context */
/**
 * What a primitive's own resolver (src/lib/outcome-primitives/) is handed by resolveView: the bound array's rows as a
 * table reads them (each accounted for), one binding read relative to a row, and the bounds.
 * @typedef {{
 *   rowsOf: (binding: Record<string, any>) => {rows: {row: any, path: string}[]} | {absence: DisplayValue},
 *   read: (binding: Record<string, any>, row: any, path: string) => DisplayValue,
 *   bounds: Bounds,
 * }} PrimitiveContext
 */
/** @typedef {{
 * kind: 'prose', text: string, replyOmitted?: number
 * } | {
 * kind: 'generic', contractId?: string, data: string, items: GenericNode[]
 * } | {
 * kind: 'view', contractId: string, data: string, view: ViewIdentity, status?: DisplayValue, blocks: Block[], also: GenericNode[]
 * } | {
 * kind: 'mismatch', contractId: string, data: string, view: ViewIdentity, mismatch: Issue, items: GenericNode[]
 * }} OutcomeModel */

const EXPECTED = {
  text: 'a string', code: 'a code', number: 'a number', integer: 'an integer',
  decimal: 'a number', percent: 'a number', currency: 'a number', 'date-time': 'a date and time',
  date: 'an ISO date', duration: 'a non-negative duration', bytes: 'a non-negative byte count',
  digest: 'a SHA-256 digest', id: 'an id', principal: 'a principal id', boolean: 'a boolean',
  'media-type': 'a media type', verbatim: 'a value', references: 'a list of evidence references',
};

/** @param {object} object @param {string} key */
const own = (object, key) => Object.hasOwn(object, key) ? object[key] : undefined;

/**
 * The pointer of the first null, or empty object or array, on a pointer's way into a value (the member itself, or what it
 * would be inside), else undefined.
 * @param {Json} data @param {string} pointer @returns {string | undefined}
 */
function emptyOn(data, pointer) {
  const tokens = pointer.split('/').slice(1);
  for (let i = 1; i <= tokens.length; i++) {
    const at = `/${tokens.slice(0, i).join('/')}`;
    const value = resolvePointer(data, at);
    if (value === null || (typeof value === 'object' && Object.keys(value).length === 0)) return at;
    if (value === undefined) return undefined;
  }
  return undefined;
}

/**
 * Cross-member checks and the injected bounds. The view already satisfies the structural contract.
 * @param {View} view @param {Bounds} bounds @returns {Issue[]}
 */
export function validateViewBounds(view, bounds) {
  /** @type {Issue[]} */
  const issues = [];
  let blocks = 0;
  let bindings = 0;
  /** @param {string} pointer @param {number} length @param {number} max @param {string} unit */
  const limit = (pointer, length, max, unit) => {
    if (length > max) issues.push({ pointer, expected: `at most ${max} ${unit}`, actual: `${length} ${unit}` });
  };
  /** @param {string} pointer @param {string} name */
  const checkMap = (pointer, name) => {
    if (!Object.hasOwn(view.maps, name)) issues.push({ pointer, expected: 'a declared value map', actual: 'an unknown map' });
  };
  /** @param {string} value @param {string} pointer @param {number} max */
  const checkLabel = (value, pointer, max = bounds.maxLabelChars) => {
    if (value.length > max) limit(pointer, [...value].length, max, 'characters');
  };
  /** @param {unknown} value @param {string} pointer */
  function visit(value, pointer) {
    if (Array.isArray(value)) {
      value.forEach((item, index) => visit(item, memberPointer(pointer, index)));
      return;
    }
    if (!isObject(value)) return;
    const primitive = own(value, 'primitive');
    if (typeof primitive === 'string') blocks++;
    if (typeof own(value, 'pointer') === 'string') bindings++;
    const map = own(value, 'map');
    if (typeof map === 'string') checkMap(memberPointer(pointer, 'map'), map);
    if (isObject(value.scale) && value.scale.max <= value.scale.min) {
      issues.push({ pointer: memberPointer(pointer, 'scale'), expected: 'a maximum greater than the minimum', actual: 'an invalid scale' });
    }
    for (const [key, item] of Object.entries(value)) {
      const path = memberPointer(pointer, key);
      if (typeof item === 'string' && ['label', 'kicker', 'text', 'absence'].includes(key)) {
        checkLabel(item, path, primitive === 'callout' && key === 'text' ? bounds.maxCalloutChars : bounds.maxLabelChars);
      } else {
        visit(item, path);
      }
    }
  }

  visit(view.blocks, '/blocks');
  if (view.outcomeStatus) visit(view.outcomeStatus, '/outcomeStatus');
  for (const [index, entry] of view.omitted.entries()) checkLabel(entry.reason, `/omitted/${index}/reason`);
  checkLabel(view.name, '/name');
  for (const [name, map] of Object.entries(view.maps)) {
    const path = memberPointer('/maps', name);
    limit(path, Object.keys(map).length, bounds.maxMapEntries, 'entries');
    for (const [key, entry] of Object.entries(map)) checkLabel(entry.label, memberPointer(memberPointer(path, key), 'label'));
  }
  limit('/blocks', blocks, bounds.maxBlocks, 'blocks');
  limit('/blocks', bindings, bounds.maxBindings, 'bindings');
  limit('', Buffer.byteLength(JSON.stringify(view), 'utf8'), bounds.maxViewBytes, 'bytes');
  return issues;
}

/**
 * Set a declaration's binding into the current document or table row. Successful bindings account
 * for their exact pointer. Composite blocks separately account for the subtree they display.
 * @param {View} view @param {JsonObject} source @param {Context} context @param {number} depth @param {OutcomeSyntax} [syntax]
 */
function resolveView(view, source, context, depth, syntax) {
  const { bounds, principalId } = context;
  const exact = new Set(['/contractId']);
  const trees = new Set(view.omitted.map(({ pointer }) => pointer));
  /** @type {Issue[]} */
  const failures = [];
  /** @type {Issue[]} */
  const unmapped = [];
  /** @type {Map<string, Set<string>>} */
  const seen = new Map();
  /** @param {PointerBinding} binding @param {string} pointer @param {string} expected @param {string} actual */
  function invalid(binding, pointer, expected, actual) {
    if (binding.optional) return absentValue(binding.absence);
    failures.push({ pointer, expected, actual });
    return absentValue('');
  }

  /** @param {Binding} binding @param {Json} data @param {string} base @param {string} [format] */
  function read(binding, data, base, format = binding.as) {
    const pointer = base + binding.pointer;
    const raw = resolvePointer(data, binding.pointer);
    const invalidValue = () => invalid(binding, pointer, EXPECTED[format], typeName(raw));
    // Shared edit (views track, docs/incident-operations-plan.md IN3): an optional binding whose member, or what it would
    // be inside, is null or empty shows its absence, and so shows that null or that emptiness: it is accounted for (V5).
    // Without it a record with a null member (an active incident's closedAt, an unnamed owner) or an empty one (a plan's
    // diagnostics, {}) could never have a published view.
    if (binding.optional && (raw === null || raw === undefined)) {
      const at = emptyOn(data, binding.pointer);
      if (at !== undefined) exact.add(base + at);
    }
    if (raw === undefined) return invalidValue();
    /** @type {DisplayValue | undefined} */
    let value;
    if (format === 'code') {
      if (typeof raw !== 'string' || raw.length === 0) return invalidValue();
      const map = own(view.maps, binding.map);
      const entry = map && own(map, raw);
      if (!seen.has(binding.map)) seen.set(binding.map, new Set());
      seen.get(binding.map).add(raw);
      if (!entry) unmapped.push({ pointer, expected: `a label in the “${binding.map}” map`, actual: 'an unmapped code' });
      value = codeValue(raw, entry);
    } else {
      let currency;
      let currencyPointer;
      if (format === 'currency') {
        if (typeof raw !== 'number') return invalidValue();
        if (typeof binding.currency === 'string') currency = binding.currency;
        else {
          currency = resolvePointer(data, binding.currency.pointer);
          currencyPointer = base + binding.currency.pointer;
        }
        if (typeof currency !== 'string' || !CURRENCY_CODE.test(currency)) {
          return invalid(binding, currencyPointer ?? pointer, 'a three-letter currency code', typeName(currency));
        }
      }
      value = formatValue(raw, format, binding, { currency, principalId });
      if (!value) return invalidValue();
      if (currencyPointer !== undefined) exact.add(currencyPointer);
      // A verbatim field or a list of references shows its whole subtree (outcome-defs v2).
      if (format === 'verbatim' || format === 'references') trees.add(pointer);
    }
    exact.add(pointer);
    return value;
  }

  /** @param {Condition} when */
  function holds(when) {
    const value = resolvePointer(source, when.pointer);
    if (value !== undefined) exact.add(when.pointer);
    if ('exists' in when) return (value !== undefined) === when.exists;
    return 'equals' in when ? value === when.equals : when.in.includes(/** @type {Json} */ (value));
  }

  /** @param {Binding} binding */
  const bind = (binding) => read(binding, source, '');
  /**
   * The rows a pointer binding names, as a table reads them: an array of objects, each accounted for.
   * @param {Record<string, any>} binding
   * @returns {{rows: {row: any, path: string}[]} | {absence: DisplayValue}}
   */
  function rowsOf(binding) {
    const pointer = binding.pointer;
    const values = resolvePointer(source, pointer);
    if (!Array.isArray(values)) return { absence: invalid(/** @type {any} */ (binding), pointer, 'an array of objects', typeName(values)) };
    const bad = values.findIndex((value) => !isObject(value));
    if (bad !== -1) return { absence: invalid(/** @type {any} */ (binding), memberPointer(pointer, bad), 'an object', typeName(values[bad])) };
    exact.add(pointer);
    return {
      rows: values.map((row, index) => {
        const path = memberPointer(pointer, index);
        exact.add(path);
        return { row, path };
      }),
    };
  }
  /** @type {PrimitiveContext} */
  const primitives = { rowsOf, read: (binding, row, path) => read(/** @type {any} */ (binding), row, path), bounds };
  /** @param {{label: string, value: Binding}[]} items */
  const labeled = (items) => items.map(({ label, value }) => ({ label, value: bind(value) }));

  /** @param {Block} block @returns {Block | undefined} */
  function renderBlock(block) {
    const { primitive, label } = block;
    const display = { primitive, ...(label === undefined ? {} : { label }) };
    switch (primitive) {
      case 'headline':
        return { ...display, ...(block.kicker ? { kicker: block.kicker } : {}), title: bind(block.title),
          ...(block.subtitle ? { subtitle: bind(block.subtitle) } : {}), ...(block.status ? { status: bind(block.status) } : {}) };
      case 'figure': {
        const caption = block.caption?.filter(({ when }) => holds(when))[0]?.text;
        return { ...display, value: bind(block.value), ...(block.time ? { time: bind(block.time) } : {}), ...(caption ? { caption } : {}) };
      }
      case 'status':
      case 'evidence':
        return { ...display, items: labeled(block.items) };
      case 'facts':
        return { ...display, rows: labeled(block.rows) };
      case 'score': {
        const value = bind(block.value);
        const grade = block.grade ? bind(block.grade) : undefined;
        const number = /** @type {number} */ (resolvePointer(source, block.value.pointer));
        let scale;
        if (block.scale && value.kind !== 'absent') {
          const { min, max } = block.scale;
          const clamped = Math.max(min, Math.min(max, number));
          const divisor = Number.isFinite(max - min) ? 1 : 2;
          const fraction = (clamped / divisor - min / divisor) / (max / divisor - min / divisor);
          scale = { min, max, step: Math.round(fraction * 20) };
        }
        return { ...display, value, ...(grade ? { grade } : {}), ...(scale ? { scale } : {}) };
      }
      case 'table': {
        const pointer = block.rows.pointer;
        const values = resolvePointer(source, pointer);
        // table v2 (docs/incident-operations-plan.md 4.3 rule 1): an empty table carries its view's empty label.
        const shell = { ...display, columns: block.columns.map(({ label }) => label), ...(block.empty ? { empty: block.empty } : {}) };
        if (!Array.isArray(values)) {
          const absence = invalid(block.rows, pointer, 'an array of objects', typeName(values));
          return { ...shell, rows: [], remaining: 0, absence };
        }
        const badRow = values.findIndex((value) => !isObject(value));
        if (badRow !== -1) {
          const absence = invalid(block.rows, memberPointer(pointer, badRow), 'an object', typeName(values[badRow]));
          return { ...shell, rows: [], remaining: 0, absence };
        }
        exact.add(pointer);
        const rows = values.map((row, index) => {
          const path = memberPointer(pointer, index);
          exact.add(path);
          return block.columns.map(({ value }) => read(value, row, path));
        });
        return { ...shell, rows: rows.slice(0, bounds.maxTableRows), remaining: Math.max(0, rows.length - bounds.maxTableRows) };
      }
      case 'list': {
        const pointer = block.items.pointer;
        const items = resolvePointer(source, pointer);
        if (!Array.isArray(items)) {
          const absence = invalid(block.items, pointer, 'an array of strings', typeName(items));
          return { ...display, style: block.style, items: [], absence };
        }
        const badItem = items.findIndex((value) => typeof value !== 'string');
        if (badItem !== -1) {
          const absence = invalid(block.items, memberPointer(pointer, badItem), 'a string', typeName(items[badItem]));
          return { ...display, style: block.style, items: [], absence };
        }
        trees.add(pointer);
        // list v2 (docs/incident-operations-plan.md 4.3 rule 1): an empty list carries its view's empty label.
        return { ...display, style: block.style, items, ...(block.empty ? { empty: block.empty } : {}) };
      }
      case 'callout':
        return holds(block.when) ? { ...display, tone: block.tone, text: block.text } : undefined;
      case 'document':
        return { ...display, id: read(block.id, source, '', 'id'), digest: read(block.digest, source, '', 'digest'),
          mediaType: read(block.mediaType, source, '', 'media-type'), bytes: read(block.bytes, source, '', 'bytes'),
          name: read(block.name, source, '', 'text') };
      case 'markdown':
        return { ...display, value: bind(block.value) };
      case 'section':
        return { ...display, blocks: resolveBlocks(block.blocks) };
      case 'nested': {
        const value = resolvePointer(source, block.pointer);
        const contractId = outcomeContract(value);
        if (!contractId) {
          const absence = invalid(/** @type {Block & PointerBinding} */ (block), block.pointer, 'an object that names its contract', typeName(value));
          return { ...display, absence };
        }
        trees.add(block.pointer);
        const nested = /** @type {JsonObject} */ (value);
        const data = syntax?.objectAt(block.pointer) ?? { data: JSON.stringify(nested, null, 2) };
        const outcome = resolveOutcome({ kind: 'outcome', value: nested, contractId, ...data }, context, depth + 1);
        return { ...display, outcome };
      }
      // The incident operations' three primitives (docs/incident-operations-plan.md 6.8): each its own resolver.
      case 'timeline':
        return resolveTimeline(block, display, primitives);
      case 'relations':
        return resolveRelations(block, display, primitives);
      case 'comparison':
        return resolveComparison(block, display, primitives);
      default: throw new Error('unknown outcome primitive');
    }
  }

  /** @param {Block[]} declarations */
  function resolveBlocks(declarations) {
    return declarations.map(renderBlock).filter(Boolean);
  }
  /** @param {Json} value @param {string} pointer @returns {string[]} */
  function missing(value, pointer) {
    if (trees.has(pointer)) return [];
    if (Array.isArray(value) || isObject(value)) {
      const children = Object.entries(value);
      const childPaths = children.map(([key, child]) => missing(child, memberPointer(pointer, key)));
      if (pointer && !exact.has(pointer) && childPaths.every(([path], index) => path === memberPointer(pointer, children[index][0]))) return [pointer];
      return childPaths.flat();
    }
    return exact.has(pointer) ? [] : [pointer];
  }
  const status = view.outcomeStatus ? read(view.outcomeStatus, source, '', 'code') : undefined;
  const blocks = resolveBlocks(view.blocks);
  return { status, blocks, failures, unmapped, seen, unaccounted: missing(source, '') };
}

/**
 * A kept outcome past the drawing bounds (src/lib/outcome.js classifyKept; Consumer Stability C09): its data whole, and
 * the structured view not drawn. Without a published view it is the generic view deferring to the Data tab (the generic
 * view's own "deeper" node); with one, the view is not used and the card names it and the bound the outcome passes (V6:
 * a mismatch is named, never half-shown). Nothing of the outcome is walked.
 * @param {Exclude<ClassifiedOutcome, {kind: 'prose'}>} classified @param {Context} context @param {number} depth
 * @returns {OutcomeModel}
 */
function undrawnModel(classified, context, depth) {
  const { data } = classified;
  const { reason, bound } = /** @type {import('./outcome.js').Undrawn} */ (classified.undrawn);
  /** @type {GenericNode[]} */
  const items = [{ kind: 'deeper' }];
  const contractId = classified.kind === 'outcome' ? classified.contractId : undefined;
  const view = contractId && depth <= context.bounds.maxNestedDepth ? context.views(contractId) : undefined;
  if (!contractId || !view) return { kind: 'generic', ...(contractId ? { contractId } : {}), data, items };
  const unit = reason === 'depth' ? 'levels of nesting' : 'members';
  return { kind: 'mismatch', contractId, data, view: { name: view.name, revision: view.revision }, mismatch: { pointer: '', expected: `at most ${bound} ${unit}`, actual: `more ${unit} than that` }, items };
}

/**
 * Resolve a classified answer. The caller supplies published views by exact id. A nested view beyond
 * the configured depth is generic, and its contract is not looked up.
 * @param {ClassifiedOutcome} classified @param {Context} context @param {number} depth
 * @returns {OutcomeModel}
 */
export function resolveOutcome(classified, context, depth = 0) {
  if (classified.kind === 'prose') return classified;
  const { value, data, syntax } = classified;
  if (classified.undrawn) return undrawnModel(classified, context, depth);
  const rowLimit = context.bounds.maxTableRows;
  if (classified.kind === 'data') return { kind: 'generic', data, items: genericItems(value, rowLimit, syntax) };
  const { contractId } = classified;
  const view = depth <= context.bounds.maxNestedDepth ? context.views(contractId) : undefined;
  if (!view) return { kind: 'generic', contractId, data, items: genericItems(classified.value, rowLimit, syntax) };
  const identity = { name: view.name, revision: view.revision };
  const result = resolveView(view, classified.value, context, depth, syntax);
  if (result.failures.length) {
    return { kind: 'mismatch', contractId, data, view: identity, mismatch: result.failures[0], items: genericItems(classified.value, rowLimit, syntax) };
  }
  return { kind: 'view', contractId, data, view: identity, blocks: result.blocks,
    also: uncoveredItems(classified.value, new Set(result.unaccounted), rowLimit, syntax), ...(result.status ? { status: result.status } : {}) };
}

/**
 * Analyze a draft against the editor's retained samples. Runtime maps render unfamiliar values
 * neutrally. A known sample with an unfamiliar code prevents the draft from being published.
 * @param {View} view @param {JsonObject[]} samples @param {Context} context
 */
export function inspectOutcomeView(view, samples, context) {
  const blocking = validateViewBounds(view, context.bounds);
  const warnings = [];
  /** @type {Set<string>} */
  const fields = new Set();
  /** @type {Set<string>} */
  const unaccounted = new Set();
  if (!view.blocks.some((block) => block.primitive === 'headline' || block.blocks?.some((child) => child.primitive === 'headline'))) {
    warnings.push('This view has no headline.');
  }
  if (blocking.length) return { blocking, unaccounted: [], warnings, fields: [] };

  /** @type {Map<string, Set<string>>} */
  const seen = new Map();
  const relevant = samples.filter((sample) => outcomeContract(sample) === view.contractId);
  const issues = new Map();
  for (const sample of relevant) {
    const result = resolveView(view, sample, context, 0);
    for (const issue of [...result.failures, ...result.unmapped]) issues.set(JSON.stringify(issue), issue);
    for (const field of outcomeFields(sample)) fields.add(field);
    for (const pointer of result.unaccounted) unaccounted.add(pointer);
    for (const [map, codes] of result.seen) {
      if (!seen.has(map)) seen.set(map, new Set());
      for (const code of codes) seen.get(map).add(code);
    }
  }
  if (relevant.length) {
    for (const [name, map] of Object.entries(view.maps)) {
      const unused = Object.keys(map).filter((code) => !seen.get(name)?.has(code)).length;
      if (unused) warnings.push(`“${name}” has ${unused} ${unused === 1 ? 'code' : 'codes'} unseen in the samples.`);
    }
  }
  return { blocking: [...issues.values()], unaccounted: [...unaccounted], warnings, fields: [...fields] };
}
