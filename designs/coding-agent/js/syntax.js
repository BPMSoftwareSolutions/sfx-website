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
 *   cutsOf(D, language, text)     each line in colour, cut from one offset to another where the caller draws a part of it apart
 *   languageOf(D, file)           the profile a file is read in, by its extension
 *   paintOf(D, language, text)    a text in colour inside a frame the page draws itself (its own <pre>, its height, its wrapping)
 *   editOf(D, language, text, attrs)  a field that takes code (JSON, as a rule), in colour as it's typed: the field's own text clear over
 *                                 its colours, laid out alike, so each character sits on its own colour
 */
import { compileGrammar } from '../../../src/lib/source-syntax.js';

/** @typedef {import('../../../src/lib/source-syntax.js').SyntaxToken} Token */

const esc = (/** @type {any} */ s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Each bundle's languages, compiled once, and what each has classified. @type {WeakMap<object, { classify: Map<string, (text: string) => Token[][]>, seen: Map<string, Token[][]> }>} */
const compiled = new WeakMap();

/** A bundle's languages, compiled once. @param {any} D */
function compiledOf(D) {
  let c = compiled.get(D.languages);
  if (!c) compiled.set(D.languages, (c = { classify: new Map(), seen: new Map() }));
  return c;
}

/** A language's classifier, compiled once. @param {any} D @param {string} language @returns {(text: string) => Token[][]} */
function classifierOf(D, language) {
  const c = compiledOf(D);
  let classify = c.classify.get(language);
  if (!classify) c.classify.set(language, (classify = compileGrammar(D.languages[language].grammar ?? {})));
  return classify;
}

/** A text's lines of tokens in a language. @param {any} D @param {string} language @param {string} text @returns {Token[][]} */
function tokensOf(D, language, text) {
  const c = compiledOf(D), classify = classifierOf(D, language);
  const key = `${language}\n${text}`;
  let lines = c.seen.get(key);
  if (!lines) c.seen.set(key, (lines = classify(text)));
  return lines;
}

/**
 * The tokens of a line from one offset to another, each in its colour. As the editor does, a long line may break after a dot, an opening
 * bracket or a comma, rather than inside a name; under a field, where the field's own text decides where a line breaks, it never does.
 * @param {Token[]} tokens @param {number} [from] @param {number} [to] @param {boolean} [breaks]
 */
function spans(tokens, from = 0, to = Infinity, breaks = true) {
  let at = 0, out = '';
  for (const { role, text } of tokens) {
    const start = at;
    at += text.length;
    if (at <= from || start >= to) continue;
    const v = esc(text.slice(Math.max(0, from - start), Math.min(text.length, to - start)));
    out += role ? `<span class="wb-ls-syn-${role}">${v}</span>${breaks && role === 'punctuation' && /^[.(,]$/.test(v) ? '<wbr>' : ''}` : v;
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
/** Each line of a text in colour, read as the whole text reads (a comment or a string that spans lines keeps its colour on each). @param {any} D @param {string} language @param {string} text */
export const linesOf = (D, language, text) => tokensOf(D, language, text).map(tokens => spans(tokens, 0, Infinity, false));
/**
 * Each line of a text in colour, cut where the caller marks a range on it: for each line, its colour from one offset to another, read as
 * the whole text reads, so a part of a line drawn apart (a button over an expression) keeps the colours it has in place.
 * @param {any} D @param {string} language @param {string} text @returns {((from?: number, to?: number) => string)[]}
 */
export const cutsOf = (D, language, text) => tokensOf(D, language, text).map((tokens) => (from = 0, to = Infinity) => spans(tokens, from, to, false));

/**
 * A text's lines in colour, with the editor's indentation guides and no breaks of the editor's own, joined as the text joins them: what a
 * frame the page draws (its <pre>, or a field) holds. A last line with nothing on it still takes its height, as it does in a field.
 * @param {Token[][]} all @returns {string}
 */
function painted(all) {
  const lines = all.map((tokens) => {
    const lead = /^[ \t]*/.exec(tokens.map((t) => t.text).join(''))?.[0] ?? '';
    return `${lead ? `<span class="wb-ls-indent">${esc(lead)}</span>` : ''}${spans(tokens, lead.length, Infinity, false)}`;
  });
  return `${lines.join('\n')}${all.length > 1 && !all[all.length - 1].length ? ' ' : ''}`;
}

/**
 * A text in colour inside a frame the page draws itself, which keeps its own height, scrolling and wrapping (a value's <pre>, a declaration's).
 * @param {any} D @param {string} language @param {string} text
 */
export const paintOf = (D, language, text) => `<code class="ca-paint wb-ls-tab-${D.languages[language].tabWidth}" data-language="${esc(language)}">${painted(tokensOf(D, language, String(text ?? '')))}</code>`;

/**
 * A field that takes code, in colour as it's typed. The text is drawn in its language's colours, with the editor's indentation guides, under
 * the field itself; the field's own glyphs are clear, and the two share one font, one tab stop and one wrapping, so each character sits on
 * its own colour while the caret, the selection, the keys and the value stay the field's. The two stack in one cell (.ca-edit), so the field
 * grows with its text, and the cell scrolls past its height. A page that draws again as the field changes (each design's morph) changes only
 * the colours under it. The text is classified each time, never kept: a field's text changes with every key.
 * @param {any} D @param {string} language @param {string} text @param {string} [attrs] the field's own attributes, already escaped (its
 *   data-t and data-form, rows, placeholder, label)
 */
export function editOf(D, language, text, attrs = '') {
  const s = String(text ?? '');
  return `<span class="ca-edit wb-ls-tab-${D.languages[language].tabWidth}" data-language="${esc(language)}"><span class="ca-edit-paint" aria-hidden="true"><code>${painted(classifierOf(D, language)(s))}</code></span><textarea class="ca-edit-ta" spellcheck="false" autocomplete="off" autocapitalize="off"${attrs ? ` ${attrs}` : ''}>${esc(s)}</textarea></span>`;
}
