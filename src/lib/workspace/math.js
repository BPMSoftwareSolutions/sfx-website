// @ts-check
/**
 * The workspace layer's formulas (designs/workspace-layer): how a workspace's math and decisions are written as data and evaluated with no code of
 * their own. A formula is arithmetic over names in braces ({stores} * {batches} / 3600), with comparisons (<, <=, >, >=, ==, !=), and, or and not,
 * a few functions (min, max, round, ceil, floor, abs, sqrt, log10, ln) and string literals ("files"). Nothing else: no assignment, no calls into
 * code, nothing evaluated as JavaScript. A name's value is a number or a string the workspace holds (an input, a result, a decision's pick).
 *
 *   import { evaluate, truthy } from './math.js';
 *   evaluate('{stores} * {batches}', (name) => value)   -> number | string | boolean; throws with why when the formula cannot be read
 */

/** @typedef {{ kind: 'number', value: number } | { kind: 'string', value: string } | { kind: 'name', value: string } | { kind: 'op', value: string } | { kind: 'word', value: string } | { kind: 'fn', value: string }} Token */

/** @param {string} s */
function tokens(s) {
  /** @type {Token[]} */
  const out = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i += 1; continue; }
    if (/[0-9.]/.test(c)) { const m = /^\d+(?:\.\d+)?/.exec(s.slice(i)); if (!m) throw new Error(`a number is malformed at ${i}`); out.push({ kind: 'number', value: Number(m[0]) }); i += m[0].length; continue; }
    if (c === '"') { const j = s.indexOf('"', i + 1); if (j < 0) throw new Error('a string is not closed'); out.push({ kind: 'string', value: s.slice(i + 1, j) }); i = j + 1; continue; }
    if (c === '{') { const j = s.indexOf('}', i); if (j < 0) throw new Error('a name is not closed'); const name = s.slice(i + 1, j); if (!/^[a-z][a-z0-9-]*$/.test(name)) throw new Error(`${name} is not a name`); out.push({ kind: 'name', value: name }); i = j + 1; continue; }
    const two = s.slice(i, i + 2);
    if (['<=', '>=', '==', '!='].includes(two)) { out.push({ kind: 'op', value: two }); i += 2; continue; }
    if ('+-*/%^()<>,'.includes(c)) { out.push({ kind: 'op', value: c }); i += 1; continue; }
    const w = /^[a-z][a-z0-9]*/.exec(s.slice(i));
    if (w) { const word = w[0]; i += word.length; if (['and', 'or', 'not'].includes(word)) out.push({ kind: 'word', value: word }); else if (s[i] === '(') out.push({ kind: 'fn', value: word }); else throw new Error(`${word} is not a function, and a name stands in braces`); continue; }
    throw new Error(`${c} cannot stand in a formula`);
  }
  return out;
}

/** @type {Record<string, (...a: number[]) => number>} */
const FN = { min: Math.min, max: Math.max, round: Math.round, ceil: Math.ceil, floor: Math.floor, abs: Math.abs, sqrt: Math.sqrt, log10: Math.log10, ln: Math.log };

/** Whether a value holds: a number other than 0, a string with letters, true. @param {unknown} v */
export const truthy = (v) => (typeof v === 'number' ? v !== 0 && !Number.isNaN(v) : typeof v === 'string' ? v !== '' : Boolean(v));

/**
 * A formula's value, each name's value asked of `at`.
 * @param {string} formula @param {(name: string) => number | string | boolean | undefined} at
 * @returns {number | string | boolean}
 */
export function evaluate(formula, at) {
  const t = tokens(formula);
  let p = 0;
  const peek = () => t[p], take = () => t[p++];
  const operator = () => String(peek()?.value ?? '');
  const num = (/** @type {any} */ v, /** @type {string} */ what) => { if (typeof v !== 'number' || Number.isNaN(v)) throw new Error(`${what} needs a number, not ${JSON.stringify(v)}`); return v; };
  /** @returns {any} */
  const atom = () => {
    const k = take();
    if (!k) throw new Error('the formula ends too soon');
    if (k.kind === 'number' || k.kind === 'string') return k.value;
    if (k.kind === 'name') { const v = at(k.value); if (v === undefined) throw new Error(`{${k.value}}: nothing is named ${k.value}`); return v; }
    if (k.kind === 'fn' && k.value === 'if') {
      // if(condition, when it holds, when it does not): the one arithmetic choice a formula may make.
      take();
      const c = expr();
      if (take()?.value !== ',') throw new Error('if( needs three parts: a condition, a value when it holds, a value when it does not');
      const a = expr();
      if (take()?.value !== ',') throw new Error('if( needs three parts: a condition, a value when it holds, a value when it does not');
      const b = expr();
      if (take()?.value !== ')') throw new Error('if( is not closed');
      return truthy(c) ? a : b;
    }
    if (k.kind === 'fn') {
      const f = FN[k.value];
      if (!f) throw new Error(`${k.value} is not a function (${Object.keys(FN).join(', ')}, if)`);
      take();
      /** @type {number[]} */
      const args = [];
      if (peek()?.value !== ')') { args.push(num(expr(), k.value)); while (peek()?.value === ',') { take(); args.push(num(expr(), k.value)); } }
      if (take()?.value !== ')') throw new Error(`${k.value}( is not closed`);
      return f(...args);
    }
    if (k.kind === 'op' && k.value === '(') { const v = expr(); if (take()?.value !== ')') throw new Error('a ( is not closed'); return v; }
    if (k.kind === 'op' && k.value === '-') return -num(unary(), '-');
    throw new Error(`${k.value} cannot start a value`);
  };
  /** @returns {any} */
  const unary = () => { if (peek()?.kind === 'word' && peek().value === 'not') { take(); return !truthy(unary()); } return power(); };
  /** @returns {any} */
  const power = () => { const a = atom(); if (peek()?.value === '^') { take(); return num(a, '^') ** num(unary(), '^'); } return a; };
  /** @returns {any} */
  const term = () => { let a = unary(); while (['*', '/', '%'].includes(operator())) { const op = String(take().value), b = num(unary(), op); a = op === '*' ? num(a, op) * b : op === '/' ? num(a, op) / b : num(a, op) % b; } return a; };
  /** @returns {any} */
  const sum = () => { let a = term(); while (['+', '-'].includes(operator())) { const op = String(take().value), b = num(term(), op); a = op === '+' ? num(a, op) + b : num(a, op) - b; } return a; };
  /** @returns {any} */
  const cmp = () => {
    const a = sum();
    if (!['<', '<=', '>', '>=', '==', '!='].includes(operator())) return a;
    const op = String(take().value), b = sum();
    if (op === '==') return a === b;
    if (op === '!=') return a !== b;
    const x = num(a, op), y = num(b, op);
    return op === '<' ? x < y : op === '<=' ? x <= y : op === '>' ? x > y : x >= y;
  };
  /** @returns {any} */
  const and = () => { let a = cmp(); while (peek()?.kind === 'word' && peek().value === 'and') { take(); const b = cmp(); a = truthy(a) && truthy(b); } return a; };
  /** @returns {any} */
  const expr = () => { let a = and(); while (peek()?.kind === 'word' && peek().value === 'or') { take(); const b = and(); a = truthy(a) || truthy(b); } return a; };
  const v = expr();
  if (p < t.length) throw new Error(`${String(t[p].value)} is left over`);
  return v;
}
