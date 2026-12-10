// @ts-check
/**
 * SEJ read for a conversation: an expression evaluated, each of its nodes traced, two revisions compared down to the smallest node that
 * changed, and an expression said in plain words. Evaluation is the circuit maintenance design's evaluator (its js/sej.js, the port of the
 * kernels' own evaluator that scripts/kernel-read.mjs holds to the kernels' vectors), so this design keeps no evaluator of its own. Pure: the
 * same in the browser and in Node.
 *
 *   import { run, traceOf, diffOf, nodeAt, wordsOf } from './sej.js';
 *   run(x, scope)          -> { value } or { refused: code }
 *   traceOf(x, scope)      -> every node of x in evaluation order, with its pointer and what it evaluates to
 *   diffOf(a, b)           -> the pointers of the smallest nodes where b differs from a
 */
import { evaluate } from '../../circuit-maintenance/js/sej.js';
import './operators.js';

/** @param {any} x @param {any} scope @returns {{ value?: any, refused?: string }} */
export function run(x, scope) {
  try { return { value: evaluate(x, scope) }; } catch (e) { return { refused: /** @type {any} */ (e).code ?? /** @type {Error} */ (e).message }; }
}

const isNode = (/** @type {any} */ v) => !!v && typeof v === 'object' && !Array.isArray(v) && typeof v.op === 'string';
/** The members of a node that hold nodes, in the order the evaluator reads them. @param {any} x */
const kids = (x) => ['when', 'left', 'right', 'value', 'then', 'else'].filter((k) => isNode(x[k]));

/** Every node of an expression, depth first, each with its JSON pointer. @param {any} x @param {string} [at] @returns {{ ptr: string, node: any }[]} */
export function nodesOf(x, at = '') {
  if (!isNode(x)) return [];
  return [{ ptr: at || '/', node: x }, ...kids(x).flatMap((k) => nodesOf(x[k], `${at}/${k}`))];
}

/** The node at a JSON pointer. @param {any} x @param {string} ptr */
export const nodeAt = (x, ptr) => (ptr === '/' || ptr === '' ? x : ptr.split('/').slice(1).reduce((v, k) => v?.[k], x));

/** What every node of an expression evaluates to on a scope: a branch not taken is marked so. @param {any} x @param {any} scope */
export function traceOf(x, scope) {
  /** @type {{ ptr: string, op: string, value?: any, refused?: string, skipped?: boolean }[]} */
  const out = [];
  /** @param {any} n @param {string} at @param {boolean} taken */
  const walk = (n, at, taken) => {
    if (!isNode(n)) return;
    out.push({ ptr: at || '/', op: n.op, ...(taken ? run(n, scope) : { skipped: true }) });
    if (n.op === 'if') {
      const w = taken ? run(n.when, scope) : {};
      walk(n.when, `${at}/when`, taken);
      const yes = taken && !w.refused && !!w.value;
      walk(n.then, `${at}/then`, taken && yes);
      walk(n.else, `${at}/else`, taken && !yes && !w.refused);
    } else for (const k of kids(n)) walk(n[k], `${at}/${k}`, taken);
  };
  walk(x, '', true);
  return out;
}

/** The pointers of the smallest nodes where b differs from a. @param {any} a @param {any} b @param {string} [at] @returns {string[]} */
export function diffOf(a, b, at = '') {
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  if (!isNode(a) || !isNode(b) || a.op !== b.op) return [at || '/'];
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => k !== 'op');
  const plain = keys.filter((k) => !isNode(a[k]) && !isNode(b[k]));
  if (plain.some((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]))) return [at || '/'];
  const changed = keys.filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  // When most of what a node holds changed, the node changed as a whole.
  if (changed.length > 1 && changed.length >= kids(b).length) return [at || '/'];
  return changed.flatMap((k) => diffOf(a[k], b[k], `${at}/${k}`));
}

/** The order of an infix operator, for brackets. */
const RANK = /** @type {Record<string, number>} */ ({ 'greater-than': 1, equals: 1, add: 2, subtract: 2, multiply: 3, divide: 3 });
const SIGN = /** @type {Record<string, string>} */ ({ 'greater-than': '>', equals: '=', add: '+', subtract: '−', multiply: '×', divide: '÷' });

/**
 * An expression in plain words, as an engineer reads it aloud: a path by its name, arithmetic and comparison by their signs, a branch by the
 * words given (surface.json sej). @param {any} x @param {{ when: string, otherwise: string }} W @param {number} [outer] @returns {string}
 */
export function wordsOf(x, W, outer = 0) {
  if (!isNode(x)) return JSON.stringify(x);
  if (x.op === 'path') return String(x.path).split('.').pop() ?? '';
  if (x.op === 'literal') return typeof x.value === 'string' ? x.value : JSON.stringify(x.value);
  if (SIGN[x.op]) {
    const r = RANK[x.op], s = `${wordsOf(x.left, W, r)} ${SIGN[x.op]} ${wordsOf(x.right, W, x.op === 'subtract' || x.op === 'divide' ? r + 1 : r)}`;
    return r < outer ? `(${s})` : s;
  }
  if (x.op === 'if') return `${W.when} ${wordsOf(x.when, W)} → ${wordsOf(x.then, W)}; ${W.otherwise} → ${wordsOf(x.else, W)}`;
  return x.op;
}

/**
 * An outcome selection as the decision list it is: each comparison on its own line, indented under the branch it sits in, with the outcome it
 * leads to. @param {any} x @param {{ when: string, otherwise: string }} W @param {number} [depth] @returns {{ depth: number, text: string }[]}
 */
export function rulesOf(x, W, depth = 0) {
  if (!isNode(x) || x.op !== 'if') return [{ depth, text: `→ ${wordsOf(x, W)}` }];
  const leaf = (/** @type {any} */ n) => !isNode(n) || n.op !== 'if';
  /** @type {{ depth: number, text: string }[]} */
  const out = [];
  if (leaf(x.then)) out.push({ depth, text: `${W.when} ${wordsOf(x.when, W)} → ${wordsOf(x.then, W)}` });
  else out.push({ depth, text: `${W.when} ${wordsOf(x.when, W)}` }, ...rulesOf(x.then, W, depth + 1));
  if (leaf(x.else)) out.push({ depth, text: `${W.otherwise} → ${wordsOf(x.else, W)}` });
  else out.push({ depth, text: W.otherwise }, ...rulesOf(x.else, W, depth + 1));
  return out;
}
