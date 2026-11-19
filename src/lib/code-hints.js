// @ts-check
/**
 * Code tooltips (Ring 0, pure; designs/learning-studio v0.9, INTEGRATION.md: "resolve tooltip copy in the shared
 * editor after the grammar classifies the source"): which glossary entry explains a classified token. The glossary is
 * data (content/workbench-learning-hints, handed in by the caller) and is compiled here once, then shared by every
 * read. A token's entry is, in order: the term in its language, the term in every language, then its role's syntax
 * guide. A lesson note on its pinned line comes before all three; the caller knows the lesson and asks for it first.
 *
 * Only whole tokens resolve, and never a string, a comment or punctuation: words inside a literal keep their syntax
 * coloring and carry no tooltip. A role's guide says only what the role shows (the syntax suggests a type here); only a
 * known declaration can say what a type, a method or an annotation is.
 *
 * Keys name an entry by where it comes from: <language>:<term>, common:<term> and role:<role>. A page draws only the
 * references its tokens make and the entries they name, once each.
 */

/** @typedef {import('./source-syntax.js').SyntaxRole} SyntaxRole */
/**
 * @typedef {{
 *   fallbacks: Record<'keyword'|'branch'|'annotation'|'type'|'function'|'operator', string>,
 *   common: Record<string, string>,
 *   languages: Record<string, Record<string, string>>,
 *   compound: Record<string, string[]>,
 * }} Glossary
 */
/** @typedef {{scope: string, text: string}} HintEntry scope: role, common or the language's id */
/** @typedef {{ids: ReadonlyMap<string, string>, pattern: RegExp}} TermPattern labels as the source spells them, to their ids */

/** Roles whose tokens never carry a tooltip. */
const SILENT = new Set(['', 'string', 'comment', 'punctuation']);

/** @param {string} text */
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Whole-term matching on a line: the longest label first, never inside a longer name.
 * @param {Iterable<[string, string]>} pairs label → id
 * @returns {TermPattern}
 */
export function termPattern(pairs) {
  const ids = new Map(pairs);
  const labels = [...ids.keys()].sort((a, b) => b.length - a.length).map(escape);
  return { ids, pattern: new RegExp(`(?<![\\w$])(?:${labels.join('|')})(?![\\w$])`, 'g') };
}

/**
 * A worked lab's terms: each label as its code spells it, matched whole (a label may begin with @, and a name joined to
 * it by a hyphen is another name).
 * @param {Iterable<[string, string]>} pairs label → id
 * @returns {TermPattern}
 */
export function labTermPattern(pairs) {
  const ids = new Map(pairs);
  const labels = [...ids.keys()].sort((a, b) => b.length - a.length).map(escape);
  return { ids, pattern: new RegExp(`(?<![\\w$@-])(?:${labels.join('|')})(?![\\w$-])`, 'g') };
}

/**
 * Compile the glossary once against the reader's languages.
 * @param {Glossary} glossary
 * @param {Readonly<Record<string, {ignoreCase: boolean}>>} languages every language the reader declares
 */
export function compileHints(glossary, languages) {
  /** @type {Map<string, HintEntry>} */
  const entries = new Map();
  for (const [role, text] of Object.entries(glossary.fallbacks)) entries.set(`role:${role}`, { scope: 'role', text });
  for (const [term, text] of Object.entries(glossary.common)) entries.set(`common:${term}`, { scope: 'common', text });
  for (const [language, terms] of Object.entries(glossary.languages)) {
    if (!Object.hasOwn(languages, language)) throw new Error(`Code tooltips: ${language} is not a language the reader declares`);
    for (const [term, text] of Object.entries(terms)) entries.set(`${language}:${term}`, { scope: language, text });
  }
  /** A term as its language's entries name it. @param {string} language @param {string} term */
  const fold = (language, term) => (languages[language]?.ignoreCase ? term.toLowerCase() : term);
  /** @type {Map<string, TermPattern>} */
  const compound = new Map(Object.entries(glossary.compound).map(([language, labels]) => {
    if (!Object.hasOwn(languages, language)) throw new Error(`Code tooltips: ${language} is not a language the reader declares`);
    return [language, termPattern(labels.map((label) => {
      const key = `${language}:${fold(language, label)}`;
      if (!entries.has(key)) throw new Error(`Code tooltips: the compound term ${label} has no ${language} entry`);
      return [label, key];
    }))];
  }));

  return Object.freeze({
    /**
     * The entry that explains a whole token, or '' for none.
     * @param {string} language @param {SyntaxRole | ''} role @param {string} value
     */
    resolve(language, role, value) {
      if (SILENT.has(role)) return '';
      const token = value.trim();
      if (!token) return '';
      const term = fold(language, token);
      for (const key of [`${language}:${term}`, `common:${term}`, `role:${role}`]) if (entries.has(key)) return key;
      return '';
    },
    /** A language's terms that span more than one token, matched whole on a line, to their keys. @param {string} language */
    compound: (language) => compound.get(language),
    /** @param {string} key */
    entry: (key) => entries.get(key),
  });
}
