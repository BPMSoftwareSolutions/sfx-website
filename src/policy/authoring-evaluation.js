// @ts-check
/**
 * The declared-schema evaluation profile (contracts/policy/authoring-evaluation.schema.json), loaded through the
 * contract-validating data loader. It is the one statement of the evaluation semantics: the consumer's evaluator
 * (src/lib/json-schema.js) receives it injected and the independent measurer (test/helpers/authoring-measure.js)
 * configures its reference implementation from it.
 */
import { loadData } from '../lib/data.js';

/**
 * @typedef {{id: string, keywords: string[]}} Vocabulary
 * @typedef {{
 *   profileId: string, version: number,
 *   dialect: {id: string, specification: {core: string, validation: string}},
 *   vocabularies: Vocabulary[],
 *   annotations: {vocabularies: Vocabulary[], metaSchemaCompatibility: string[], unknownKeywords: 'annotation', vendorExtensions: {requirement: 'never-implicit', keywords: string[]}},
 *   references: {resolution: 'internal', unresolved: 'invalid', fetch: false},
 *   reference: {implementation: 'ajv', package: 'ajv', version: string, module: string, options: {strict: boolean, allErrors: boolean, validateFormats: boolean}, removedKeywords: string[], verdict: 'awaited-boolean'},
 *   corpus: {name: string, repository: string, commit: string, license: string, dialect: string, manifest: string},
 * }} EvaluationProfile
 */

/** @type {EvaluationProfile} */
export const evaluationProfile = Object.freeze((({ $schema, ...p }) => p)(loadData('policy/authoring-evaluation.json')));
