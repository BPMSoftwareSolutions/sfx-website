// @ts-check
/**
 * The Learning Studio's source reader policy (contracts/policy/learning-source.schema.json), loaded through the
 * contract-validating data loader: an invalid file stops the server at startup with every violation listed. It bounds
 * one retained source file and declares the language profiles the one editor renderer draws with
 * (src/lib/source-syntax.js; designs/learning-studio, INTEGRATION.md v0.6). Each grammar is compiled here, once, so an
 * invalid pattern stops the server at startup too.
 */
import { loadData } from '../lib/data.js';
import { compileGrammar } from '../lib/source-syntax.js';

/**
 * @typedef {{
 *   kind: 'code'|'document', extensions: string[], fences: string[], tabWidth: 2|4,
 *   grammar?: import('../lib/source-syntax.js').Grammar,
 * }} LanguageProfile
 * @typedef {{maxBytes: number, languages: Record<string, LanguageProfile>}} LearningSourcePolicy
 * @typedef {{id: string, kind: 'code'|'document', tabWidth: 2|4, classify: import('../lib/source-syntax.js').Classifier}} SourceLanguage
 */

/** @type {LearningSourcePolicy} */
export const learningSourcePolicy = Object.freeze((({ $schema, ...p }) => p)(loadData('policy/learning-source.json')));

/** Every declared language, compiled. @type {ReadonlyMap<string, SourceLanguage>} */
const languages = new Map(Object.entries(learningSourcePolicy.languages).map(([id, profile]) => [id, Object.freeze({
  id,
  kind: profile.kind,
  tabWidth: profile.tabWidth,
  classify: compileGrammar(profile.grammar ?? {}),
})]));

/** The language a file is read in, by its extension; plain for any other. @param {string} path @returns {SourceLanguage} */
export function sourceLanguage(path) {
  const dot = path.lastIndexOf('.');
  const extension = dot > path.lastIndexOf('/') ? path.slice(dot).toLowerCase() : '';
  const id = Object.keys(learningSourcePolicy.languages).find((key) => learningSourcePolicy.languages[key].extensions.includes(extension));
  return /** @type {SourceLanguage} */ (languages.get(id ?? 'plain'));
}

/** The language a Markdown code fence names; plain for any other. @param {string} fence @returns {SourceLanguage} */
export function fenceLanguage(fence) {
  const id = Object.keys(learningSourcePolicy.languages).find((key) => learningSourcePolicy.languages[key].fences.includes(fence.toLowerCase()));
  const language = /** @type {SourceLanguage} */ (languages.get(id ?? 'plain'));
  // A fence draws code: a document profile (a fence of Markdown) is drawn as plain text.
  return language.kind === 'code' ? language : /** @type {SourceLanguage} */ (languages.get('plain'));
}

/** A declared language by its id (an authored example names its own). @param {string} id */
export function languageById(id) {
  return languages.get(id);
}
