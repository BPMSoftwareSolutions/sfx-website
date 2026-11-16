// Facade observation timing, not provider latency. Counts come from complete retained events.
import { executionsOf } from './read-proof.mjs';

export function inferenceObservations(events) {
  const first = events.find(event => event.kind === 'run.started') ?? events[0];
  const last = events.find(event => event.kind === 'run.exited') ?? events.at(-1);
  const elapsed = (a, b) => Number.isFinite(Date.parse(a)) && Number.isFinite(Date.parse(b))
    ? Date.parse(b) - Date.parse(a) : null;
  const calls = capabilityId => executionsOf(events, capabilityId).map(execution => {
    const end = execution.returned.length === 1 ? execution.returned[0] : null;
    return { rootExecutionId: execution.invocation.payload.rootExecutionId,
      invokingCellId: execution.invocation.payload.invokingCellId ?? null,
      startedAt: execution.invocation.at, returnedAt: end?.at ?? null,
      observedDurationMs: end ? elapsed(execution.invocation.at, end.at) : null,
      outcomeVariant: end?.payload.outcomeVariant ?? null, failureCount: execution.failures.length };
  });
  const jev = calls('ask-system-one'), askModel = calls('ask-model'), report = calls('generate-executive-financial-report');
  return { timeBasis: 'Facade receipt timestamps from complete retained trace; nested durations are not additive.',
    startedAt: first.at, endedAt: last.at, elapsedMs: elapsed(first.at, last.at),
    jev: { invocationCount: jev.length, calls: jev }, askModel: { invocationCount: askModel.length, calls: askModel },
    report: { invocationCount: report.length, calls: report },
    reportProseRoleNote: 'Report author/reviewer use the governed model lane and are not assumed to be ask-model child invocations.' };
}
