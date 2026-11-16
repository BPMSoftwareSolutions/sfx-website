// @ts-check
/**
 * The bodies an objective is admitted to OV3 with, and their measure (docs/authoring-conformance-plan.md 6.6; Ring 0:
 * the entry and every bound are handed in). One place builds each body, so the admission sent (src/sfx-api/runs.js) and
 * the admission measured before a check is offered (src/server/workbench/authoring-requests.js) can never differ.
 *
 *   plain         the objective alone, to OV3's input contract (entry.inputContract)
 *   continuation  the objective, the person and OV3's own conversation, to entry.continuationContract (RN3)
 *   payload       the objective, the person and the exact request the turn carries as its attachment, verbatim, to
 *                 entry.payloadContract (external/sfx-api/admission v3); no conversationId
 *   bytesOf       the UTF-8 length of the complete serialized body, exactly what the client puts on the wire
 *                 (JSON.stringify), escaping and envelope included
 */

/**
 * @typedef {{object: string, operation: string, capability: string, namespace: string, inputContract: string, continuationContract: string, payloadContract: string}} Entry
 * @typedef {{
 *   objective: string, principalId?: string,
 *   continuation?: {conversationId: string, principalId: string},
 *   input?: string,
 * }} AdmissionRequest
 *   input: the exact request text a turn carries beside its objective (an attachment's text); needs principalId.
 */

/**
 * The admission body for one objective.
 * @param {Entry} entry @param {AdmissionRequest} req
 */
export function admissionBodyOf(entry, { objective, principalId, continuation, input }) {
  /** @type {{contractId: string, payload: Record<string, unknown>}} */
  let carried = { contractId: entry.inputContract, payload: { objective } };
  if (continuation) carried = { contractId: entry.continuationContract, payload: { conversationId: continuation.conversationId, objective, principalId: continuation.principalId } };
  else if (input !== undefined) carried = { contractId: entry.payloadContract, payload: { objective, principalId, payload: { input } } };
  return { object: entry.object, operation: entry.operation, subject: entry.capability, namespace: entry.namespace, input: carried };
}

/**
 * The UTF-8 length of a body as serialized for the wire.
 * @param {unknown} body
 */
export const bytesOf = (body) => Buffer.byteLength(JSON.stringify(body), 'utf8');
