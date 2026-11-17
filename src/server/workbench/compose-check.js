// @ts-check
/**
 * A kept check's findings, read by reference (docs/composition-by-reference.md CE2; compose-defs check). A composition
 * keeps the verdicts the frame reads of its last check (admissible, each binding's holds, the digest judged) and names
 * the check's run; what the estate said in findings is read from that run's answer, with the person's own bearer, when a
 * page draws it, and never kept. One output read per view that draws findings (the inspector's binding or findings, the
 * review). A read that failed, or an answer that judged another candidate, is used for nothing (H4): the page says the
 * findings couldn't be read.
 */

/** @typedef {{state: 'ok', byBinding: ReadonlyMap<string, Record<string, unknown>[]>, whole: Record<string, unknown>[]} | {state: 'unavailable'}} CheckFindings */

/** A record of an answer: an object that names its contract (compose-defs record). @param {unknown} r */
const isRecord = (r) => r !== null && typeof r === 'object' && !Array.isArray(r) && typeof (/** @type {any} */ (r).contractId) === 'string';
/** At most `max` records of a list as answered. @param {unknown} list @param {number} max */
const recordsOf = (list, max) => (Array.isArray(list) ? list.filter(isRecord).slice(0, max) : []);

/**
 * @param {((req: {runId: string, token: string}) => Promise<{kind: string, output?: any}>) | null | undefined} readOutput
 * @param {any} check the kept check (compose-defs check)
 * @param {string | null} token the person's own bearer
 * @returns {Promise<CheckFindings>}
 */
export async function checkFindings(readOutput, check, token) {
  if (!readOutput || !token || typeof check?.runId !== 'string') return { state: 'unavailable' };
  const read = await readOutput({ runId: check.runId, token });
  const answer = read.kind === 'output' ? read.output : null;
  if (!answer || typeof answer !== 'object' || answer.candidateDigest !== check.answer.candidateDigest || !Array.isArray(answer.bindings)) return { state: 'unavailable' };
  const byBinding = new Map(answer.bindings.filter((/** @type {any} */ b) => b && typeof b.id === 'string').map((/** @type {any} */ b) => [b.id, recordsOf(b.findings, 20)]));
  return { state: 'ok', byBinding, whole: recordsOf(answer.findings, 40) };
}
