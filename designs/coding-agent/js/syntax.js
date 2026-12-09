// @ts-check
/**
 * Code in colour, drawn as the Workbench's editor draws it. Every block and inline value of code or JSON the conversation shows is classified
 * by its language's profile (D.languages: the app's own, read from src/policy/learning-source.json, and the ones this design drafts under the
 * same contract, data/languages.json) with the app's one editor renderer's own lexer (src/lib/source-syntax.js, imported where the app keeps
 * it). Each token is a span of the shared palette (wb-ls-syn-<role>, public/css/workbench-learning.css). Each line is the editor's own:
 * its number, indentation guides at the language's tab stops, and a long line hung under its own indentation. Pure: the same text gives the
 * same markup, and each text is classified once per bundle.
 *
 *   sourceOf(D, file, text, o)    a file's lines, numbered: o.span shows a span of them alone, o.marked marks the lines read (number → why)
 *   codeOf(D, v, language)        a block: a value as pretty JSON (the default), or a text in the language named
 *   inlineOf(D, v)                a value as compact JSON, on its line
 *   lineOf(D, language, text)     one line in colour, inline (a rule beside a trace's value)
 *   listOf(D, language, rows)     a block of lines a list draws itself (the decision list), each with its own class
 *   languageOf(D, file)           the profile a file is read in, by its extension
 */
import { compileGrammar } from '../../../src/lib/source-syntax.js';

/** @typedef {import('../../../src/lib/source-syntax.js').SyntaxToken} Token */

const esc = (/** @type {any} */ s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Each bundle's languages, compiled once, and what each has classified. @type {WeakMap<object, { classify: Map<string, (text: string) => Token[][]>, seen: Map<string, Token[][]> }>} */
const compiled = new WeakMap();

/** A text's lines of tokens in a language. @param {any} D @param {string} language @param {string} text @returns {Token[][]} */
function tokensOf(D, language, text) {
  let c = compiled.get(D.languages);
  if (!c) compiled.set(D.languages, (c = { classify: new Map(), seen: new Map() }));
  let classify = c.classify.get(language);
  if (!classify) c.classify.set(language, (classify = compileGrammar(D.languages[language].grammar ?? {})));
  const key = `${language}\n${text}`;
  let lines = c.seen.get(key);
  if (!lines) c.seen.set(key, (lines = classify(text)));
  return lines;
}

/**
 * The tokens of a line from one offset to another, each in its colour. As the editor does, a long line may break after a dot, an opening
 * bracket or a comma, rather than inside a name. @param {Token[]} tokens @param {number} [from] @param {number} [to]
 */
function spans(tokens, from = 0, to = Infinity) {
  let at = 0, out = '';
  for (const { role, text } of tokens) {
    const start = at;
    at += text.length;
    if (at <= from || start >= to) continue;
    const v = esc(text.slice(Math.max(0, from - start), Math.min(text.length, to - start)));
    out += role ? `<span class="wb-ls-syn-${role}">${v}</span>${role === 'punctuation' && /^[.(,]$/.test(v) ? '<wbr>' : ''}` : v;
  }
  return out;
}

/**
 * One line as the editor draws it: its indentation apart, with the guides, and the rest hung under it when it wraps.
 * @param {Token[]} tokens @param {number} tab @param {{ n?: number, cls?: string, title?: string }} [o] n: its number, when the block is numbered
 */
function line(tokens, tab, o = {}) {
  const text = tokens.map((t) => t.text).join('');
  const indent = /^[ \t]*/.exec(text)?.[0] ?? '';
  const width = Math.min(24, indent.length - (indent.length % 2));
  const body = `<span class="wb-ls-text wb-ls-in-${width} wb-ls-tab-${tab}">${indent ? `<span class="wb-ls-indent">${esc(indent)}</span>` : ''}${spans(tokens, indent.length)}</span>`;
  const cls = o.cls ? ` ${o.cls}` : '', title = o.title ? ` title="${esc(o.title)}"` : '';
  return o.n === undefined ? `<span class="ca-cl${cls}"${title}>${body}</span>` : `<span class="wb-ls-line ca-ln${cls}"${title}><span class="wb-ls-num" aria-hidden="true">${o.n}</span>${body}</span>`;
}

/** A block of lines in a language. @param {string} language @param {string} inner @param {string} [cls] @param {string} [label] */
const block = (language, inner, cls = '', label = '') => `<pre class="ca-code${cls ? ` ${cls}` : ''}" data-language="${esc(language)}" tabindex="0"${label ? ` aria-label="${esc(label)}"` : ''}><code>${inner}</code></pre>`;

/** The profile a file is read in, by its extension. @param {any} D @param {string} file @returns {string} */
export function languageOf(D, file) {
  const name = String(file).split('/').pop() ?? '', ext = name.includes('.') ? name.slice(name.lastIndexOf('.')).toLowerCase() : '';
  return /** @type {string} */ (Object.keys(D.languages).find((id) => D.languages[id].extensions.includes(ext)));
}

/**
 * A file's lines, numbered from 1, in its language.
 * @param {any} D @param {string} file @param {string} text @param {{ span?: number[], marked?: Map<number, string> }} [o]
 */
export function sourceOf(D, file, text, o = {}) {
  const language = languageOf(D, file), tab = D.languages[language].tabWidth;
  const all = tokensOf(D, language, text), count = text.endsWith('\n') ? all.length - 1 : all.length;
  const [a, b] = o.span ?? [1, count];
  const rows = all.slice(a - 1, b).map((tokens, i) => { const n = a + i, why = o.marked?.get(n); return line(tokens, tab, { n, cls: why ? 'is-read' : '', title: why }); });
  return block(language, rows.join(''), 'ca-src', file.split('/').pop());
}

/** A value as pretty JSON, or a text in the language named, as a block. @param {any} D @param {any} v @param {string} [language] */
export function codeOf(D, v, language = 'json') {
  const text = language === 'json' ? JSON.stringify(v, null, 2) : String(v);
  return block(language, tokensOf(D, language, text).map((tokens) => line(tokens, D.languages[language].tabWidth)).join(''));
}

/** A value as compact JSON, inline. @param {any} D @param {any} v */
export const inlineOf = (D, v) => `<code class="ca-json" data-language="json">${spans(tokensOf(D, 'json', JSON.stringify(v))[0])}</code>`;

/** One line of text in colour, inline. @param {any} D @param {string} language @param {string} text */
export const lineOf = (D, language, text) => spans(tokensOf(D, language, text)[0] ?? []);

/**
 * A block of lines a list draws itself (the decision list), each line its own text and class, hung under its indentation as the editor does.
 * @param {any} D @param {string} language @param {{ text: string, cls?: string }[]} rows
 */
export const listOf = (D, language, rows) => block(language, rows.map((r) => line(tokensOf(D, language, r.text)[0] ?? [], D.languages[language].tabWidth, { cls: r.cls })).join(''));
