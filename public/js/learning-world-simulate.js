/* Shared synthetic records for the Business World's story, simulation and playback. */
(function (root) {
  'use strict';

  const minutes = (asOf, days) => {
    const [day, time] = asOf.split(' ');
    const [hours, mins] = time.split(':').map(Number);
    return (days.indexOf(day) * 24 + hours) * 60 + mins;
  };

  function settlementOf(request, condition, baselineCondition, option) {
    if (option && Object.hasOwn(request.resultsByOption, option)) return request.resultsByOption[option];
    return Object.hasOwn(request.reconciled, condition) ? request.reconciled[condition] : request.reconciled[baselineCondition];
  }

  function judge(request, condition, asOf, clockDays, baselineCondition, option) {
    const now = minutes(asOf, clockDays);
    if (now < minutes(request.received, clockDays)) return { id: request.id, state: 'not-received', reconciled: null };
    if (request.admitted === 'refused') return { id: request.id, state: 'refused', reconciled: null };
    const result = settlementOf(request, condition, baselineCondition, option);
    const arrived = result !== null && minutes(result, clockDays) <= now ? result : null;
    const deadline = minutes(request.deadline, clockDays);
    if (arrived !== null && minutes(arrived, clockDays) <= deadline) return { id: request.id, state: 'met', reconciled: arrived };
    if (now >= deadline) return { id: request.id, state: 'missed', reconciled: arrived };
    return { id: request.id, state: 'open', reconciled: null };
  }

  function evaluate(simulation, condition, asOf, option) {
    const { clockDays, baselineCondition, rules } = simulation;
    const rows = simulation.requests.map((r) => ({ ...judge(r, condition, asOf, clockDays, baselineCondition, option), received: r.received, deadline: r.deadline, admitted: r.admitted }));
    const counts = { 'not-received': 0, refused: 0, open: 0, met: 0, missed: 0 };
    for (const row of rows) counts[row.state]++;
    const { met, missed, open } = counts;
    const eligible = met + missed + open;
    const holds = Object.fromEntries(Object.entries(rules).map(([id, rule]) => [id, (rule.scope === 'always' || id === condition) && counts[rule.state] >= rule.minimum]));
    return { asOf, condition, rows, received: rows.length - counts['not-received'], acknowledged: eligible, eligible, met, missed, open, holds };
  }

  function retain(simulation, condition, order, option) {
    const { baselineCondition, clockDays, clock } = simulation;
    const when = (time) => minutes(time, clockDays);
    const events = [];
    const last = when(clock.at(-1));
    for (const request of simulation.requests) {
      const { id, received, deadline, admitted } = request;
      if (when(received) > last) continue;
      const push = (kind, at, extra) => { events.push({ request: id, kind, at, ...extra }); };
      push('received', received);
      push(admitted, received);
      if (admitted === 'refused') continue;
      push('acknowledged', received);
      const result = settlementOf(request, condition, baselineCondition, option);
      if (result !== null && when(result) <= last) push('reconciled', result);
      const decidedAt = result !== null && when(result) <= when(deadline) ? result : deadline;
      if (when(decidedAt) <= last) push('judged', decidedAt, { state: judge(request, condition, decidedAt, clockDays, baselineCondition, option).state });
    }
    return events.sort((a, b) => when(a.at) - when(b.at) || order.indexOf(a.kind) - order.indexOf(b.kind) || a.request.localeCompare(b.request));
  }

  root.SFXSimulate = { minutes, judge, evaluate, retain };
})(typeof window !== 'undefined' ? window : globalThis);
