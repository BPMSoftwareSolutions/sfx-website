// @ts-check
/**
 * The schema vocabulary judge: a declared schema held to the vocabulary contract (its generated validator), answering the
 * places and keywords it refused. Pure; shared by the authoring workbench and the flight foundation's composer, so the
 * release entry point (src/lib/flight-release.js) loads no server module.
 */
import { validators as authoringValidators } from '../generated/workbench-authoring.js';

const vocabularyValidator = /** @type {any} */ (authoringValidators).vocabulary;

/**
 * An additionalProperties refusal names an unsupported keyword; any other names a supported keyword used wrongly.
 * @param {unknown} schema
 * @returns {import('./authoring.js').VocabularyVerdict}
 */
export function vocabularyOf(schema) {
  if (vocabularyValidator(schema)) return { ok: true };
  /** @type {Map<string, {pointer: string, keyword: string}>} */
  const found = new Map();
  for (const e of /** @type {any[]} */ (vocabularyValidator.errors ?? [])) {
    if (e.keyword === 'additionalProperties' && e.params?.additionalProperty !== undefined) {
      const u = { pointer: e.instancePath, keyword: String(e.params.additionalProperty).slice(0, 100) };
      found.set(`${u.pointer}|${u.keyword}`, u);
    } else if (e.keyword !== 'anyOf' && e.keyword !== 'type' && e.keyword !== '$ref') {
      const parts = String(e.instancePath).split('/');
      const u = { pointer: parts.slice(0, -1).join('/'), keyword: (parts.at(-1) ?? '').replace(/~1/g, '/').replace(/~0/g, '~').slice(0, 100) };
      found.set(`${u.pointer}|${u.keyword}`, u);
    }
  }
  if (!found.size) found.set('|', { pointer: '', keyword: '' });
  return { ok: false, unsupported: [...found.values()].slice(0, 50) };
}
