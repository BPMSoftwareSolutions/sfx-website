// @ts-check
import { isObject, memberPointer, outcomeContract } from './outcome.js';

/** @typedef {import('./outcome.js').Json} Json */
/** @typedef {import('./outcome.js').JsonObject} JsonObject */
/** @typedef {import('./outcome.js').OutcomeSyntax} OutcomeSyntax */
/** @typedef {'positive'|'neutral'|'caution'|'negative'} Tone */
/** @typedef {{text: string, kind?: 'code'|'id'|'digest'|'date-time'|'absent'|'verbatim'|'references', tone?: Tone, detail?: string, references?: {kind: string, label: string, value: string}[]}} DisplayValue */
/** @typedef {{map?: string, encoding?: string, places?: number}} FormatOptions */
/** @typedef {{label?: string} & (
 *   {kind: 'value', value: DisplayValue} |
 *   {kind: 'markdown', text: string} |
 *   {kind: 'group', items: GenericNode[]} |
 *   {kind: 'table', columns: string[], rows: GenericNode[][], remaining: number} |
 *   {kind: 'chips', items: string[]} |
 *   {kind: 'deeper'}
 * )} GenericNode */

const DIGEST = /^sha256:[0-9a-f]{64}$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CODE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const MEDIA_TYPE = /^[\w!#$&^.+-]+\/[\w!#$&^.+-]+(?:;[^\r\n]*)?$/;
export const CURRENCY_CODE = /^[A-Z]{3}$/;
const LOCALE = 'en-US';
const numberFormat = new Intl.NumberFormat(LOCALE, { maximumSignificantDigits: 21 });
const timeFormat = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'UTC' });
const dateFormat = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeZone: 'UTC' });

/** @param {string} value */
function validIsoDate(value) {
  if (!ISO_DATE.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

/** @param {unknown} value @param {string} [encoding] @returns {DisplayValue | undefined} */
function dateTime(value, encoding = 'iso') {
  const ms = encoding === 'iso'
    ? typeof value === 'string' && ISO_TIME.test(value) && validIsoDate(value.slice(0, 10)) ? Date.parse(value) : NaN
    : typeof value === 'number' ? value * (encoding === 'epoch-seconds' ? 1000 : 1) : NaN;
  const time = new Date(ms);
  if (!Number.isFinite(time.getTime())) return undefined;
  return { text: `${timeFormat.format(time)} UTC`, kind: 'date-time', detail: time.toISOString() };
}

/** @param {string} value @param {{label: string, tone?: Tone}} [entry] @returns {DisplayValue} */
export function codeValue(value, entry) {
  return { text: entry?.label ?? value, kind: 'code', tone: entry?.tone ?? 'neutral', ...(entry ? { detail: value } : {}) };
}

/** @param {string} text @returns {DisplayValue} */
export const absentValue = (text) => ({ text, kind: 'absent' });

/** @param {unknown} value */
export function typeName(value) {
  if (value === undefined) return 'missing';
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'an array';
  switch (typeof value) {
    case 'string': return 'a string';
    case 'number': return 'a number';
    case 'object': return 'an object';
    case 'boolean': return 'a boolean';
    default: return 'an unsupported value';
  }
}

/**
 * Format values after pointer resolution. An undefined result is a type or encoding mismatch.
 * @param {unknown} value @param {string} format @param {FormatOptions} options
 * @param {{currency?: string, principalId?: string}} context
 * @returns {DisplayValue | undefined}
 */
export function formatValue(value, format, options = {}, { currency, principalId } = {}) {
  const text = typeof value === 'string' ? value : undefined;
  const number = typeof value === 'number' && Number.isFinite(value) ? value : undefined;
  switch (format) {
    case 'text': return text === undefined ? undefined : { text };
    case 'id': return text ? { text, kind: 'id' } : undefined;
    case 'digest': return text && DIGEST.test(text) ? { text, kind: 'digest' } : undefined;
    case 'media-type': return text && MEDIA_TYPE.test(text) ? { text } : undefined;
    case 'principal':
      if (!text) return undefined;
      return text === principalId ? { text: 'You', detail: text } : { text, kind: 'id' };
    case 'boolean': return typeof value === 'boolean' ? { text: value ? 'Yes' : 'No' } : undefined;
    case 'number': return number === undefined ? undefined : { text: numberFormat.format(number) };
    case 'integer': return Number.isInteger(number) ? { text: numberFormat.format(number) } : undefined;
    case 'decimal': {
      if (number === undefined) return undefined;
      const places = options.places ?? 2;
      return { text: number.toLocaleString(LOCALE, { useGrouping: false, minimumFractionDigits: places, maximumFractionDigits: places }) };
    }
    case 'percent': {
      if (number === undefined) return undefined;
      const points = options.encoding === 'ratio' ? number * 100 : number;
      return Number.isFinite(points) ? { text: `${numberFormat.format(points)}%` } : undefined;
    }
    case 'currency':
      return number === undefined ? undefined : { text: new Intl.NumberFormat(LOCALE, { style: 'currency', currency }).format(number) };
    case 'date-time': return dateTime(value, options.encoding);
    case 'date':
      return text && validIsoDate(text) ? { text: dateFormat.format(new Date(text)), kind: 'date-time', detail: text } : undefined;
    case 'duration':
      return number >= 0 ? { text: `${numberFormat.format(number)} s` } : undefined;
    case 'verbatim':
      // One field exactly as answered (outcome-defs v2): a string as it is, any other value as its JSON.
      return value === undefined ? undefined : { text: typeof value === 'string' ? value : JSON.stringify(value, null, 2), kind: 'verbatim' };
    case 'references': return referencesValue(value);
    case 'bytes':
      return Number.isSafeInteger(number) && number >= 0 ? { text: `${numberFormat.format(number)} ${number === 1 ? 'byte' : 'bytes'}` } : undefined;
    default: return undefined;
  }
}

/** A reference's kind as answered (outcome-defs v2 displayValue references). */
const REFERENCE_KIND = /^[a-z][a-z-]{0,39}$/;
/**
 * A list of evidence references as answered (outcome-defs v2 referencesBinding): each an object with its kind, label and
 * value, at most 20, each within the display model's bounds; anything else is a mismatch.
 * @param {unknown} value @returns {DisplayValue | undefined}
 */
function referencesValue(value) {
  if (!Array.isArray(value) || value.length > 20) return undefined;
  /** @type {{kind: string, label: string, value: string}[]} */
  const references = [];
  for (const item of value) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return undefined;
    const { kind, label, value: v } = /** @type {Record<string, unknown>} */ (item);
    if (typeof kind !== 'string' || !REFERENCE_KIND.test(kind)) return undefined;
    if (typeof label !== 'string' || label.length === 0 || [...label].length > 200) return undefined;
    if (typeof v !== 'string' || v.length === 0 || [...v].length > 400) return undefined;
    references.push({ kind, label, value: v });
  }
  return { text: String(references.length), kind: 'references', references };
}

/** @param {string} key */
export function humanize(key) {
  const label = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim();
  return label ? label[0].toUpperCase() + label.slice(1).toLowerCase() : key;
}

/** @param {Json} value @param {string} numberText @returns {GenericNode} */
function scalarNode(value, numberText) {
  if (value === null) return { kind: 'value', value: { text: 'empty' } };
  if (typeof value === 'boolean') return { kind: 'value', value: { text: value ? 'Yes' : 'No' } };
  if (typeof value !== 'string') return { kind: 'value', value: { text: numberText ?? String(value) } };
  if (DIGEST.test(value)) return { kind: 'value', value: { text: value, kind: 'digest' } };
  if (UUID.test(value)) return { kind: 'value', value: { text: value, kind: 'id' } };
  if (CODE.test(value)) return { kind: 'value', value: codeValue(value) };
  const time = dateTime(value);
  if (time) return { kind: 'value', value: time };
  if (value.length > 120 || /[\r\n]/.test(value)) return { kind: 'markdown', text: value };
  return { kind: 'value', value: { text: value } };
}

/** @param {JsonObject[]} rows */
function commonKeys(rows) {
  /** @type {Map<string, number>} */
  const counts = new Map();
  for (const row of rows) {
    for (const key of Object.keys(row)) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([key]) => key);
}

/** @param {Json} value @param {number} depth @param {number} rowLimit @param {string} path @param {OutcomeSyntax} [syntax] @returns {GenericNode} */
function genericNode(value, depth, rowLimit, path, syntax) {
  if (depth > 4) return { kind: 'deeper' };
  if (!Array.isArray(value) && !isObject(value)) return scalarNode(value, syntax?.numberAt(path));
  /** @param {Json} child @param {string|number} key */
  const childNode = (child, key) => genericNode(child, depth + 1, rowLimit, memberPointer(path, key), syntax);
  if (isObject(value)) {
    const contractId = depth === 0 && outcomeContract(value);
    return { kind: 'group', items: Object.entries(value).filter(([key]) => !contractId || key !== 'contractId')
      .map(([key, child]) => ({ ...childNode(child, key), label: humanize(key) })) };
  }
  if (value.length && value.every((item) => typeof item === 'string')) return { kind: 'chips', items: value };
  if (value.length && value.every(isObject)) {
    const keys = commonKeys(value);
    if (keys.length) {
      return {
        kind: 'table',
        columns: keys.map(humanize),
        rows: value.slice(0, rowLimit).map((row, index) => keys.map((key) =>
          genericNode(Object.hasOwn(row, key) ? row[key] : null, depth + 1, rowLimit, memberPointer(memberPointer(path, index), key), syntax))),
        remaining: Math.max(0, value.length - rowLimit),
      };
    }
  }
  return { kind: 'group', items: value.map((item, index) => ({ ...childNode(item, index), label: String(index + 1) })) };
}

/** @param {JsonObject | Json[]} value @param {number} rowLimit @param {OutcomeSyntax} [syntax] @returns {GenericNode[]} */
export function genericItems(value, rowLimit, syntax) {
  const root = genericNode(value, 0, rowLimit, '', syntax);
  return root.kind === 'group' ? root.items : [root];
}

/**
 * Include a branch wholesale when every leaf in it is unaccounted for. A partly covered branch
 * retains the names and indexes of its remaining members.
 * @param {JsonObject} value @param {Set<string>} uncovered @param {number} rowLimit @param {OutcomeSyntax} [syntax]
 * @returns {GenericNode[]}
 */
export function uncoveredItems(value, uncovered, rowLimit, syntax) {
  /** @type {Set<string>} */
  const parents = new Set();
  for (const path of uncovered) {
    for (let end = path.lastIndexOf('/'); end > 0; end = path.lastIndexOf('/', end - 1)) parents.add(path.slice(0, end));
  }
  /** @param {Json} value @param {string} parent @param {number} depth @returns {GenericNode[]} */
  function children(value, parent, depth) {
    return Object.entries(value).flatMap(([key, child]) => {
      const path = memberPointer(parent, key);
      const label = Array.isArray(value) ? String(Number(key) + 1) : humanize(key);
      if (uncovered.has(path)) return [{ ...genericNode(child, depth, rowLimit, path, syntax), label }];
      if (!parents.has(path)) return [];
      if (depth > 4) return [{ kind: 'deeper', label }];
      return [{ kind: 'group', label, items: children(child, path, depth + 1) }];
    });
  }
  return children(value, '', 1);
}
