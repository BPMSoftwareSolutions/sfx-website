import { html } from '../../../src/lib/html.js';
import Prism from './vendor/prism.cjs';

const roles = new Map(Object.entries({
  keyword: 'keyword', 'class-name': 'type', builtin: 'type', namespace: 'type',
  function: 'function', 'function-variable': 'function',
  annotation: 'annotation', decorator: 'annotation', 'attr-name': 'annotation',
  string: 'string', char: 'string', 'template-string': 'string', regex: 'string',
  boolean: 'literal', number: 'literal', constant: 'literal', 'null': 'literal',
  operator: 'operator', punctuation: 'punctuation', comment: 'comment', docstring: 'comment',
  property: 'property', key: 'property', variable: 'property',
}));

function tokenText(token) {
  if (typeof token === 'string') return token;
  const parts = Array.isArray(token.content) ? token.content : [token.content];
  return parts.map(tokenText).join('');
}

export function editorLanguage(id, profile, hints) {
  const grammar = Prism.languages[id];
  if (!grammar && id !== 'markdown') throw new Error('Missing source grammar: ' + id);
  return { ...profile, id, grammar, hints, branchWords: new Set(profile.branching.split(' ')), typeWords: new Set(profile.typeKeywords?.split(' ')) };
}

/** Tokenize the whole file, then split at real line boundaries, so multiline comments and strings keep their scope. */
export function sourceLines(source, language) {
  const lines = [[]];
  const add = (stream, inherited = '') => {
    for (const token of stream) {
      if (typeof token === 'string') {
        token.split('\n').forEach((text, index) => {
          if (index) lines.push([]);
          if (text) lines.at(-1).push({ text, role: inherited });
        });
        continue;
      }
      if (token.type === 'decorator' || (inherited === 'annotation' && token.type === 'class-name')) {
        add([tokenText(token)], 'annotation');
        continue;
      }
      let role = token.type === 'attribute' ? 'annotation'
        : token.type === 'attribute-arguments' ? '' : roles.get(token.type) ?? inherited;
      if (role === 'keyword' && typeof token.content === 'string') {
        if (language.branchWords.has(token.content.toLowerCase())) role = 'branch';
        if (language.typeWords.has(token.content)) role = 'type';
        if (/^(?:null|nil|None)$/.test(token.content)) role = 'literal';
      }
      add(Array.isArray(token.content) ? token.content : [token.content], role);
    }
  };
  add(language.grammar ? Prism.tokenize(source, language.grammar) : [source]);
  return lines;
}

const escapePattern = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function sourceTerms(symbols) {
  const ids = new Map(symbols.map(([id, label]) => [label, id]));
  const labels = [...ids.keys()].sort((a, b) => b.length - a.length).map(escapePattern);
  return {
    ids,
    pattern: new RegExp('(?<![\\w$])(?:' + labels.join('|') + ')(?![\\w$])', 'g'),
  };
}

// Split an already-classified line at the edges of educational links without changing text or the grammar's colors.
function spans(tokens, from, to, resolveHint) {
  let offset = 0;
  return tokens.map(({ text, role }) => {
    const start = offset;
    offset += text.length;
    if (offset <= from || start >= to) return '';
    const value = text.slice(Math.max(0, from - start), Math.min(text.length, to - start));
    const key = value === text && resolveHint?.(role, value);
    const markup = role ? html`<span class="ls-syntax-${role}">${value}</span>${role === 'punctuation' && /^[.(,]$/.test(value) && html`<wbr>`}` : value;
    return key ? hintButton(key, markup) : markup;
  });
}

function hintButton(key, content) {
  return html`<button type="button" class="ls-code-term" tabindex="-1" data-code-hint="${key}">${content}</button>`;
}

export function sourceLine(number, tokens, language, terms, { anchor = false, context } = {}) {
  const text = tokens.map((token) => token.text).join('');
  const indent = text.match(/^[ \t]*/)[0];
  const width = Math.min(24, indent.length - indent.length % 2);
  const highlighted = [];
  let cursor = indent.length;
  const resolveHint = (role, value) => language.hints?.resolve(language.id, role, value);
  // Do not make words in literals and comments teachable controls.
  const compound = language.hints?.compound.get(language.id);
  const namedTerms = terms ?? context ?? compound;
  const matches = namedTerms ? [...text.matchAll(namedTerms.pattern)] : [];
  for (const [label, start] of matches.map((match) => [match[0], match.index])) {
    const end = start + label.length;
    let offset = 0;
    const opaque = tokens.some(({ text: value, role }) => {
      const tokenStart = offset;
      offset += value.length;
      return offset > start && tokenStart < end && (role === 'comment' || role === 'string');
    });
    if (opaque) continue;
    const id = namedTerms.ids.get(label);
    const contextual = context?.ids.get(label);
    const key = contextual ? 'lesson:' + contextual : namedTerms === compound ? id : resolveHint('keyword', label);
    const markup = spans(tokens, start, end);
    highlighted.push(spans(tokens, cursor, start, resolveHint));
    highlighted.push(terms
      ? html`<a class="ls-symbol" href="#symbol-${id}" data-symbol="${id}" aria-label="Inspect ${label}"${key && html` data-code-hint="${key}"`}>${markup}</a>`
      : hintButton(key, markup));
    cursor = end;
  }
  highlighted.push(spans(tokens, cursor, text.length, resolveHint));
  return html`<span class="ls-code-line"${anchor && html` id="L${number}"`}><span class="ls-line-number" aria-hidden="true">${number}</span><span class="ls-source-text ls-in-${width} ls-tab-${language.tabWidth}">${indent && html`<span class="ls-source-indent">${indent}</span>`}${highlighted}</span></span>`;
}

export function editorBlock(filename, language, lines, { anchor = false, firstLine = 1, contextForLine } = {}) {
  return html`<pre tabindex="0" aria-label="${filename}" data-language="${language.id}"${language.hints && html` data-code-editor aria-describedby="ls-code-keys"`}><code>${lines.map((tokens, index) => {
    const number = firstLine + index;
    return sourceLine(number, tokens, language, undefined, { anchor, context: contextForLine?.(number) });
  })}</code></pre>`;
}
