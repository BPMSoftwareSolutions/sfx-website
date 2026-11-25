// @ts-check
/**
 * One admitted estate call, followed to its end: the part the Scene Builder's compositions and the workspace coach share.
 * The caller writes the call before it is admitted (with its idempotency key) and marks every state it reaches; this admits the
 * call once, never again, follows its run by reading it every poll until the wait ends, and reads its output when it completed.
 * An ambiguous admission is terminal (W2). Only an identified, still-running run can exhaust its wait.
 *
 *   const result = await followCall({ runs, token, body, idempotencyKey, until, pollSeconds, now, ended: () => worker.ended, mark });
 *   // -> mark's answer for the state reached, plus the output for a completed run: { state: 'output', runId, digest, output }
 */
import { setTimeout as delay } from 'node:timers/promises';

/**
 * @param {{runs: any, token: string, body: any, idempotencyKey: string, until: number, pollSeconds: number, now: () => number,
 * ended: () => boolean, mark: (state: string, refs?: Record<string, any>) => Promise<any>}} call
 *   mark: records the call's state (with the references it names) and answers `{state, ...refs}`; until: when the wait ends, as `now()` tells it.
 * @returns {Promise<any>}
 */
export async function followCall({ runs, token, body, idempotencyKey, until, pollSeconds, now, ended, mark }) {
  const admitted = await runs.admitDeclared({ body, token, idempotencyKey });
  if (admitted.kind === 'uncertain') return mark('uncertain', { reason: admitted.reason });
  if (admitted.kind === 'refused') {
    await mark('refused', { refusal: { status: admitted.status, code: admitted.code } });
    return { state: 'refused', status: admitted.status, code: admitted.code };
  }
  if (admitted.kind === 'ended') return mark('ended');
  if (admitted.kind !== 'admitted') return mark('invalid-request');
  const { runId } = admitted;
  await mark('running', { runId });
  while (now() < until) {
    if (ended()) return mark('ended', { runId });
    const read = await runs.read({ runId, token });
    if (read.kind === 'ended') return mark('ended', { runId });
    if (read.kind === 'run' && read.run?.state === 'failed') return mark('failed', { runId, digest: read.digest });
    if (read.kind === 'run' && read.run?.state === 'completed') {
      const output = await runs.readOutput({ runId, token });
      if (output.kind === 'ended') return mark('ended', { runId });
      if (output.kind !== 'output') return mark('unavailable', { runId });
      const ref = await mark('output', { runId, digest: output.digest });
      return { ...ref, output: output.output };
    }
    if (read.kind === 'unavailable' || read.kind === 'not-found') return mark('unavailable', { runId });
    await delay(Math.min(pollSeconds * 1000, Math.max(0, until - now())));
  }
  return mark('timeout', { runId });
}
