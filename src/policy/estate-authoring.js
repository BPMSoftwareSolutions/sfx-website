// @ts-check
/**
 * The consumer's authoring policy (policy/estate-authoring.json, loaded and validated at startup against
 * contracts/policy/estate-authoring.schema.json). Every authoring statement is data here: a change of the estate's
 * storage contract is a data edit, never a code edit. No secret is ever a policy value.
 *
 * @typedef {{resource: string, port: number, appName: string, connectTimeoutSeconds: number, requestTimeoutSeconds: number,
 *   maxAnswerBytes: number, statements: Record<string, string>}} EstateAuthoringPolicy
 */
import { loadData } from '../lib/data.js';

/** @type {EstateAuthoringPolicy} */
export const estateAuthoringPolicy = Object.freeze((({ $schema, ...p }) => /** @type {EstateAuthoringPolicy} */ (p))(loadData('policy/estate-authoring.json')));
