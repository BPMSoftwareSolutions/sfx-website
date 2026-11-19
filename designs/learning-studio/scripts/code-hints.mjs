import { html } from '../../../src/lib/html.js';
import { sourceTerms } from './source-editor.mjs';

export function codeHints(data, activities, languages) {
  const entries = new Map();
  function addTerms(scope, kind, terms) {
    Object.entries(terms).forEach(([token, text]) => entries.set(scope + ':' + token, { kind, text }));
  }
  addTerms('role', 'Syntax guide', data.fallbacks);
  addTerms('common', 'Language reference', data.common);
  for (const [language, terms] of Object.entries(data.languages)) {
    if (!Object.hasOwn(languages, language)) throw new Error('Unknown tooltip language: ' + language);
    addTerms(language, languages[language].label + ' reference', terms);
  }
  const symbols = new Map(activities.symbols.map((symbol) => [symbol[0], symbol]));
  const contexts = new Map(Object.entries(data.approvalContext).map(([line, ids]) => [
    Number(line), sourceTerms(ids.map((id) => {
      const symbol = symbols.get(id);
      if (!symbol) throw new Error('Unknown tooltip symbol: ' + id);
      const [, , kind, text] = symbol;
      entries.set('lesson:' + id, { kind, text });
      return symbol;
    })),
  ]));

  const word = (language, token) => ['sql', 'powershell'].includes(language) ? token.toLowerCase() : token;
  const resolve = (language, role, value) => {
    if (!role || ['string', 'comment', 'punctuation'].includes(role)) return '';
    const token = value.trim();
    if (!token) return '';
    const term = word(language, token);
    for (const key of [language + ':' + term, 'common:' + term, 'role:' + role]) {
      if (entries.has(key)) return key;
    }
    return '';
  };

  function contextFor(document) {
    if (document.path !== activities.sourcePath) return undefined;
    if (document.revision !== activities.sourceRevision) throw new Error('Code tooltip revision differs from the lesson.');
    for (const [line, terms] of contexts) {
      const tokens = document.lines[line - 1];
      if (!tokens) throw new Error('Missing code tooltip line: ' + line);
      const available = tokens.map(({ role, text }) => ['comment', 'string'].includes(role) ? ' '.repeat(text.length) : text).join('');
      const labels = new Set([...available.matchAll(terms.pattern)].map(([label]) => label));
      if ([...terms.ids.keys()].some((label) => !labels.has(label))) {
        throw new Error('Code tooltip term is missing at ' + document.path + ':' + line);
      }
    }
    return (line) => contexts.get(line);
  }

  const compound = new Map(Object.entries(data.compound).map(([language, labels]) => [
    language, sourceTerms(labels.map((label) => {
      const key = language + ':' + word(language, label);
      if (!Object.hasOwn(languages, language) || !entries.has(key)) {
        throw new Error('Missing compound tooltip entry: ' + language + ' ' + label);
      }
      return [key, label];
    })),
  ]));
  return { resolve, compound, contextFor, entries };
}

export const hintPanel = html`<p id="ls-code-keys" class="visually-hidden">Press F2 to explore code terms, then use Left or Right to move between them. Press Escape to return to the code.</p>
  <aside class="ls-code-hint" id="ls-code-hint" role="tooltip" popover="manual">
    <p class="ls-meta" data-hint-kind></p><code data-hint-token></code><p data-hint-text></p>
  </aside>`;
