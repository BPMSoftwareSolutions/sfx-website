// @ts-check
import { SqlError } from './values.js';

/** @typedef {{t:'id'|'qid'|'num'|'str'|'nstr'|'op'|'var'|'eof',v:string,line:number,raw?:string}} Tok */
const OPS3 = ['<>', '!=', '<=', '>=', '!<', '!>', '+=', '-=', '*=', '/=', '::', '||'];
/** @param {string} sql @param {number} [line] @returns {Tok[]} */
export function lex(sql, line = 1) {
  /** @type {Tok[]} */
  const out = [];
  let i = 0;
  const n = sql.length;
  const err = (msg, l) => new SqlError(102, msg, { level: 15, line: l });
  while (i < n) {
    const c = sql[i];
    if (c === '\n') { line++; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '-' && sql[i + 1] === '-') { while (i < n && sql[i] !== '\n') i++; continue; }
    if (c === '/' && sql[i + 1] === '*') {
      let depth = 1; i += 2;
      while (i < n && depth) { if (sql[i] === '\n') line++; if (sql[i] === '/' && sql[i + 1] === '*') { depth++; i += 2; } else if (sql[i] === '*' && sql[i + 1] === '/') { depth--; i += 2; } else i++; }
      continue;
    }
    if (c === "'" || ((c === 'N' || c === 'n') && sql[i + 1] === "'")) {
      const uni = c !== "'"; const start = line; i += uni ? 2 : 1; let s = '';
      for (;;) {
        if (i >= n) throw new SqlError(105, `Unclosed quotation mark after the character string '${s.slice(0, 20)}'.`, { level: 15, line: start });
        if (sql[i] === "'") { if (sql[i + 1] === "'") { s += "'"; i += 2; continue; } i++; break; }
        if (sql[i] === '\n') line++;
        s += sql[i++];
      }
      out.push({ t: uni ? 'nstr' : 'str', v: s, line: start }); continue;
    }
    if (c === '[') { let j = i + 1, s = ''; while (j < n && !(sql[j] === ']' && sql[j + 1] !== ']')) { if (sql[j] === ']') { s += ']'; j += 2; continue; } s += sql[j++]; } out.push({ t: 'qid', v: s, line }); i = j + 1; continue; }
    if (c === '"') { let j = i + 1, s = ''; while (j < n && sql[j] !== '"') s += sql[j++]; out.push({ t: 'qid', v: s, line }); i = j + 1; continue; }
    if (c === '@') { let j = i + 1; while (j < n && sql[j] === '@') j++; while (j < n && /[\w$#@]/.test(sql[j])) j++; out.push({ t: 'var', v: sql.slice(i, j), line }); i = j; continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(sql[i + 1] || ''))) {
      if (c === '0' && /x/i.test(sql[i + 1] || '')) { let j = i + 2; while (j < n && /[0-9a-f]/i.test(sql[j])) j++; out.push({ t: 'num', v: sql.slice(i, j), line, raw: 'hex' }); i = j; continue; }
      let j = i; while (j < n && /[0-9]/.test(sql[j])) j++;
      if (sql[j] === '.') { j++; while (j < n && /[0-9]/.test(sql[j])) j++; }
      if (/e/i.test(sql[j] || '') && /[0-9+-]/.test(sql[j + 1] || '')) { j++; if (/[+-]/.test(sql[j])) j++; while (j < n && /[0-9]/.test(sql[j])) j++; }
      out.push({ t: 'num', v: sql.slice(i, j), line }); i = j; continue;
    }
    if (/[A-Za-z_#\u0080-￿]/.test(c)) { let j = i + 1; while (j < n && /[\w$#@\u0080-￿]/.test(sql[j])) j++; out.push({ t: 'id', v: sql.slice(i, j), line }); i = j; continue; }
    const two = sql.slice(i, i + 2);
    if (OPS3.includes(two)) { out.push({ t: 'op', v: two, line }); i += 2; continue; }
    if ('=<>+-*/%(),.;&|^~:'.includes(c)) { out.push({ t: 'op', v: c, line }); i++; continue; }
    throw err(`Incorrect syntax near '${c}'.`, line);
  }
  out.push({ t: 'eof', v: '', line });
  return out;
}
