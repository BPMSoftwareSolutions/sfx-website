// @ts-check
import { isDeepStrictEqual } from 'node:util';

/**
 * Where the facts of an estate decision receipt appear in what the API actually delivered (observed/consumer-decision-
 * delivery; docs/consumer-stability-contract.md, the receipt paragraph). Generic: no domain, member name, contract or
 * vocabulary is known here, and nothing is accepted or refused here (the observed schema decides). The receipt is joined
 * by the run ids among its evidence references to the run outputs the API delivered for those runs, as the fake API
 * answered them; for each delivery this reports whether the API recorded the run's admission through the established
 * admission, and the JSON pointers at which each fact appears exactly:
 *   claim         objects holding every value the board shows for the claim among their own members
 *   contractId    the receipt's contract identity
 *   revision      the receipt's revision
 *   evidenceRefs  each evidence reference, in the receipt's order
 */

/** @param {string} key */
const escape = (key) => key.replace(/~/g, '~0').replace(/\//g, '~1');

/**
 * Every pointer in `doc` at which `value` appears exactly (a scalar leaf of the same type and value).
 * @param {unknown} doc @param {string | number} value
 * @returns {string[]}
 */
export function locationsOf(doc, value) {
  /** @type {string[]} */
  const out = [];
  /** @param {unknown} node @param {string} pointer */
  const visit = (node, pointer) => {
    if (node !== null && typeof node === 'object') {
      for (const [key, child] of Object.entries(node)) visit(child, `${pointer}/${escape(key)}`);
    } else if (isDeepStrictEqual(node, value)) out.push(pointer);
  };
  visit(doc, '');
  return out;
}

/**
 * Every pointer of an object in `doc` whose own members hold every one of `values` (each as a scalar member value).
 * @param {unknown} doc @param {readonly (string | number)[]} values
 * @returns {string[]}
 */
export function holdersOf(doc, values) {
  /** @type {string[]} */
  const out = [];
  /** @param {unknown} node @param {string} pointer */
  const visit = (node, pointer) => {
    if (node === null || typeof node !== 'object') return;
    if (!Array.isArray(node)) {
      const own = Object.values(node);
      if (values.every((v) => own.some((x) => isDeepStrictEqual(x, v)))) out.push(pointer);
    }
    for (const [key, child] of Object.entries(node)) visit(child, `${pointer}/${escape(key)}`);
  };
  visit(doc, '');
  return out;
}

/**
 * The observation of one receipt: its claim, the receipt as shown, and every delivery of a run it names.
 * @param {{
 *   claim: {at: string, values: (string | number)[]},
 *   receipt: {owner: string, contractId: string, revision: string, evidenceRefs: string[]},
 *   answers: readonly {method: string, path: string, status: number, body: unknown}[],
 *   admissionPath: string,
 *   outputPath: (runId: string) => string,
 * }} input answers: every answer the API gave (the fake's record); admissionPath: the established admission's path;
 *   outputPath: the established run output read's path for a run.
 */
export function deliveryObservation({ claim, receipt, answers, admissionPath, outputPath }) {
  const admitted = new Set(
    answers
      .filter((a) => a.method === 'POST' && a.path === admissionPath && a.status >= 200 && a.status < 300)
      .map((a) => /** @type {any} */ (a.body)?.runId)
      .filter((id) => typeof id === 'string')
  );
  const deliveries = [];
  for (const runId of new Set(receipt.evidenceRefs)) {
    for (const a of answers) {
      if (a.method !== 'GET' || a.path !== outputPath(runId) || a.status !== 200) continue;
      deliveries.push({
        runId,
        admitted: admitted.has(runId),
        claim: holdersOf(a.body, claim.values),
        contractId: locationsOf(a.body, receipt.contractId),
        revision: locationsOf(a.body, receipt.revision),
        evidenceRefs: receipt.evidenceRefs.map((ref) => locationsOf(a.body, ref)),
      });
    }
  }
  return { claim, receipt, deliveries };
}
