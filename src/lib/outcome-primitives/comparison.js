// @ts-check
/**
 * The comparison primitive's resolver (contracts/workbench/primitives/comparison.schema.json;
 * docs/incident-operations-plan.md 6.8): a rehearsal's prediction beside its recording. Two bound arrays matched by a key
 * (a string member of each row); rows keep the left side's order, then the right side's own; a key repeated on one side
 * is matched in order. A row on one side only stays a row, missing on the other (never dropped). Each row's line, its
 * time and its verdict are read where present, so every member shown is accounted for (V5); the verdict is the
 * right-hand row's, else the left-hand one's.
 *
 * Interface: as ./timeline.js (src/lib/outcome-view.js calls it with the view's own helpers).
 */
import { resolvePointer } from '../projection.js';

/** @typedef {import('../outcome-view.js').PrimitiveContext} PrimitiveContext */
/** @typedef {import('../outcome-display.js').DisplayValue} DisplayValue */
/** @typedef {{key: DisplayValue, line: DisplayValue, at?: DisplayValue, verdict?: DisplayValue}} Side */

/** @param {Record<string, any>} block @param {import('../outcome-view.js').Block} display @param {PrimitiveContext} ctx */
export function resolveComparison(block, display, { rowsOf, read, bounds }) {
  const shell = {
    ...display,
    keyLabel: block.key.label,
    columns: [block.left.label, block.right.label],
    ...(block.verdict ? { verdict: true } : {}),
    ...(block.verdictLabel ? { verdictLabel: block.verdictLabel } : {}),
    ...(block.empty ? { empty: block.empty } : {}),
  };
  const left = rowsOf(block.left.rows);
  if ('absence' in left) return { ...shell, rows: [], remaining: 0, absence: left.absence };
  const right = rowsOf(block.right.rows);
  if ('absence' in right) return { ...shell, rows: [], remaining: 0, absence: right.absence };

  const key = { pointer: block.key.pointer, as: 'text' };
  /** A binding read only where the row has the member: absent there is no row's fault. @param {Record<string, any> | undefined} binding @param {any} row @param {string} path */
  const where = (binding, row, path) => (binding && resolvePointer(row, binding.pointer) !== undefined ? read(binding, row, path) : undefined);
  /** @param {{row: any, path: string}} r @returns {Side} */
  const side = ({ row, path }) => {
    const k = read(key, row, path);
    const at = where(block.at, row, path);
    const verdict = where(block.verdict, row, path);
    return { key: k.text ? k : { ...k, text: '""' }, line: read(block.line, row, path), ...(at ? { at } : {}), ...(verdict ? { verdict } : {}) };
  };
  const lefts = left.rows.map(side);
  const rights = right.rows.map(side);
  /** The right-hand rows of each key, in their order. @type {Map<string, number[]>} */
  const byKey = new Map();
  rights.forEach((r, i) => byKey.set(r.key.text, [...(byKey.get(r.key.text) ?? []), i]));
  /** @type {Set<number>} */
  const matched = new Set();
  /** @param {Side | undefined} l @param {Side | undefined} r */
  const pair = (l, r) => {
    const verdict = r?.verdict ?? l?.verdict;
    return {
      key: /** @type {Side} */ (l ?? r).key,
      ...(l ? { left: l.line, ...(l.at ? { leftAt: l.at } : {}) } : {}),
      ...(r ? { right: r.line, ...(r.at ? { rightAt: r.at } : {}) } : {}),
      ...(verdict ? { verdict } : {}),
    };
  };
  const rows = lefts.map((l) => {
    const i = byKey.get(l.key.text)?.shift();
    if (i !== undefined) matched.add(i);
    return pair(l, i === undefined ? undefined : rights[i]);
  });
  rights.forEach((r, i) => { if (!matched.has(i)) rows.push(pair(undefined, r)); });
  const shown = rows.slice(0, bounds.maxTableRows);
  return { ...shell, rows: shown, remaining: rows.length - shown.length };
}
