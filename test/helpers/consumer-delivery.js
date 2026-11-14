// @ts-check
import crypto from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

/**
 * Where a claim the consumer shows is bound in what the API actually delivered (observed/consumer-decision-delivery;
 * docs/consumer-stability-contract.md, the receipt paragraph). Generic: no domain, member name, contract or vocabulary is
 * known here, and nothing is accepted or refused here (the observed schema decides).
 *
 * Nothing is searched for. The claim's binding (workbench/decision-binding) names the run whose output delivered its
 * decision, that output's digest, where the decision record sits in the run's outcome, and, by pointer into that one
 * record, the claim's object and its subject, state and evidence, and the record's revision and contract identity. For every
 * answer the API gave to the established output read of that run, this reports: whether the API recorded the run's
 * admission through the established admission; whether the binding's digest is the SHA-256 of that whole answer; the value
 * at the record's place; and the place of each bound member when it equals what the board and its receipt show. Values
 * that appear anywhere else in an output are never looked at.
 */

/**
 * The value an RFC 6901 pointer names in a document, or undefined when it names nothing.
 * @param {unknown} doc @param {string} pointer
 * @returns {unknown}
 */
export function valueAt(doc, pointer) {
  let node = doc;
  for (const raw of pointer.split('/').slice(1)) {
    const key = raw.replace(/~1/g, '/').replace(/~0/g, '~');
    if (node === null || typeof node !== 'object' || !Object.hasOwn(node, key)) return undefined;
    node = /** @type {Record<string, unknown>} */ (node)[key];
  }
  return node;
}

/** The SHA-256 of a JSON answer's bytes, as the API wrote them. @param {unknown} body */
const digestOf = (body) => `sha256:${crypto.createHash('sha256').update(JSON.stringify(body), 'utf8').digest('hex')}`;

/**
 * The observation of one bound claim: its claim, receipt and binding, and every delivery of the run the binding names.
 * @param {{
 *   claim: {at: string, shows: (string | number)[]},
 *   receipt: {owner: string, contractId: string, revision: string, evidenceRefs: string[]},
 *   binding: {runId: string, outputDigest: string, record: string, claim: string, subject: string, state?: string, evidence: string, revision: string, contractId: string} | undefined,
 *   answers: readonly {method: string, path: string, status: number, body: unknown}[],
 *   admissionPath: string,
 *   outputPath: (runId: string) => string,
 *   outcomeAt: string,
 *   runAt: string,
 * }} input answers: every answer the API gave (the fake's record); admissionPath: the established admission's path;
 *   outputPath: the established run output read's path for a run; outcomeAt and runAt: where that read's answer carries
 *   the run's outcome and names its run (its answer contract).
 */
export function bindingObservation({ claim, receipt, binding, answers, admissionPath, outputPath, outcomeAt, runAt }) {
  // A claim shown without a binding names no delivery: it is observed as it is, with nothing to hold it.
  if (!binding) return { claim, receipt, deliveries: [] };
  const admitted = answers.some((a) => a.method === 'POST' && a.path === admissionPath && a.status >= 200 && a.status < 300 && /** @type {any} */ (a.body)?.runId === binding.runId);
  const deliveries = [];
  for (const a of answers) {
    if (a.method !== 'GET' || a.path !== outputPath(binding.runId) || a.status !== 200) continue;
    const recordAt = `${outcomeAt}${binding.record}`;
    const claimAt = `${recordAt}${binding.claim}`;
    const evidenceAt = `${claimAt}${binding.evidence}`;
    /** The place `pointer` names when its value equals `value`. @param {string} pointer @param {unknown} value */
    const where = (pointer, value) => (valueAt(a.body, pointer) !== undefined && isDeepStrictEqual(valueAt(a.body, pointer), value) ? [pointer] : []);
    const members = [binding.subject, ...(binding.state === undefined ? [] : [binding.state])];
    const listed = valueAt(a.body, evidenceAt);
    const items = Array.isArray(listed) ? listed : [];
    const record = valueAt(a.body, recordAt);
    deliveries.push({
      runId: binding.runId,
      admitted,
      digest: digestOf(a.body) === binding.outputDigest ? [''] : [],
      ...(record === undefined ? {} : { record }),
      shows: claim.shows.map((value, i) => (members[i] === undefined ? [] : where(`${claimAt}${members[i]}`, value))),
      revision: where(`${recordAt}${binding.revision}`, receipt.revision),
      contractId: where(`${recordAt}${binding.contractId}`, receipt.contractId),
      evidenceRefs: receipt.evidenceRefs.map((ref) => [
        ...(ref === binding.runId ? where(runAt, ref) : []),
        ...items.flatMap((item, i) => (isDeepStrictEqual(item, ref) ? [`${evidenceAt}/${i}`] : [])),
      ]),
      omitted: items.flatMap((item, i) => (receipt.evidenceRefs.some((ref) => isDeepStrictEqual(item, ref)) ? [] : [`${evidenceAt}/${i}`])),
    });
  }
  return { claim, receipt, binding, deliveries };
}
