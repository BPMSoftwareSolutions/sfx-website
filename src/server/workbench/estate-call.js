// @ts-check
/**
 * One admitted estate call, followed to its end: the part the Scene Builder's compositions and the workspace coach share.
 * The caller writes the call before it is admitted (with its idempotency key) and marks every state it reaches; this admits the
 * call once, never again, follows its run by reading it every poll until the wait ends, and reads its output when it completed.
 * An ambiguous admission is terminal (W2). A run or output not yet visible is read again by the same run id, within its wait.
 *
 *   const result = await followCall({ runs, token, body, idempotencyKey, until, pollSeconds, now, ended: () => worker.ended, mark });
 *   // -> mark's answer for the state reached, plus the output for a completed run: { state: 'output', runId, digest, output }
 */
import { setTimeout as delay } from 'node:timers/promises';

/**
 * @param {{runs: any, token: string, body: any, idempotencyKey: string, until: number, pollSeconds: number, now: () => number,
 * ended: () => boolean, mark: (state: string, refs?: Record<string, any>) => Promise<any>, signal?: AbortSignal}} call
 *   mark: records the call's state (with the references it names) and answers `{state, ...refs}`; until: when the wait ends, as `now()` tells it.
 * @returns {Promise<any>}
 */
export async function followCall({ runs, token, body, idempotencyKey, until, pollSeconds, now, ended, mark, signal }) {
  const expired = () => signal?.aborted || now() >= until;
  if (ended()) return mark('ended');
  if (expired()) return mark('timeout');
  const admitted = await runs.admitDeclared({ body, token, idempotencyKey, signal });
  if (admitted.kind === 'uncertain') return mark('uncertain', { reason: admitted.reason });
  if (admitted.kind === 'refused') {
    await mark('refused', { refusal: { status: admitted.status, code: admitted.code } });
    return { state: 'refused', status: admitted.status, code: admitted.code };
  }
  if (admitted.kind === 'ended') return mark('ended');
  if (admitted.kind !== 'admitted') return mark('invalid-request');
  const { runId } = admitted;
  await mark('running', { runId });
  const request = { runId, token, signal };
  let completed = false;
  let missing = false;
  while (!expired()) {
    if (ended()) return mark('ended', { runId });
    const read = completed ? await runs.readOutput(request) : await runs.read(request);
    if (ended() || read.kind === 'ended') return mark('ended', { runId });
    if (expired()) break;
    if (read.kind === 'run' && read.run?.state === 'failed') return mark('failed', { runId, digest: read.digest });
    if (read.kind === 'run' && read.run?.state === 'completed') {
      completed = true;
      continue;
    }
    if (read.kind === 'output') {
      const ref = await mark('output', { runId, digest: read.digest });
      return { ...ref, output: read.output };
    }
    if (read.kind === 'unavailable') return mark('unavailable', { runId });
    missing = read.kind === 'not-found';
    await delay(Math.min(pollSeconds * 1000, Math.max(0, until - now())));
  }
  return mark(completed || missing ? 'unavailable' : 'timeout', { runId });
}
