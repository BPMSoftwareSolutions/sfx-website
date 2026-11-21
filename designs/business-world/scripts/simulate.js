/*
 * The R01.2 simulation, one implementation for the page and for Node (designs/business-world).
 *
 *   Browser: <script src="../scripts/simulate.js"></script> then window.SFXSimulate.evaluate(simulation, condition, asOf)
 *   Node:    await import(pathToFileURL('designs/business-world/scripts/simulate.js').href); globalThis.SFXSimulate.evaluate(...)
 *
 * It judges each request under the time-to-authoritative-result SLI the lesson defines (src/content/workbench-learning-modules/
 * reliability-performance-r01.json, R01.2 contract): a request refused at acceptance is not eligible; an eligible request is met when
 * reconciliation established its result by its deadline, missed when the deadline passed without that, and open (not yet decided) until
 * one of the two happens. Acknowledgment is at once for every accepted request, so the request-latency SLI never moves. Times are story
 * times ("Tue 10:02") on one week, never measurements; every result here is simulated. Pure: no clock, no randomness, no DOM.
 */
(function (root) {
  'use strict';
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  /** A story time as minutes from the start of the week. @param {string} clock "Ddd HH:MM" */
  function minutes(clock) {
    const [day, time] = clock.split(' ');
    const [h, m] = time.split(':').map(Number);
    return DAYS.indexOf(day) * 1440 + h * 60 + m;
  }

  /**
   * One request as of a time. state: "not-received" | "refused" | "open" | "met" | "missed".
   * @param {{id: string, admitted: string, received: string, deadline: string, reconciled: Record<string, string|null>}} request
   * @param {string} condition "none" or an injected condition id @param {string} asOf
   */
  function judge(request, condition, asOf) {
    const now = minutes(asOf);
    if (now < minutes(request.received)) return { id: request.id, state: 'not-received', reconciled: null };
    if (request.admitted === 'refused') return { id: request.id, state: 'refused', reconciled: null };
    const at = request.reconciled[condition] === undefined ? request.reconciled.none : request.reconciled[condition];
    const arrived = at !== null && minutes(at) <= now ? at : null;
    const deadline = minutes(request.deadline);
    if (arrived !== null && minutes(arrived) <= deadline) return { id: request.id, state: 'met', reconciled: arrived };
    if (now >= deadline) return { id: request.id, state: 'missed', reconciled: arrived };
    return { id: request.id, state: 'open', reconciled: null };
  }

  /**
   * Every request as of a time, and the counts each SLI is computed from. holds names the declared conditions whose observable is true
   * now: fast-ack-slow-result when it is injected and an eligible request has missed; inside-deadline when an eligible request is open.
   * @param {{requests: any[]}} simulation @param {string} condition @param {string} asOf
   */
  function evaluate(simulation, condition, asOf) {
    const rows = simulation.requests.map((r) => ({ ...judge(r, condition, asOf), received: r.received, deadline: r.deadline, admitted: r.admitted }));
    const eligible = rows.filter((r) => r.state === 'open' || r.state === 'met' || r.state === 'missed');
    const count = (state) => eligible.filter((r) => r.state === state).length;
    return {
      asOf,
      condition,
      rows,
      received: rows.filter((r) => r.state !== 'not-received').length,
      acknowledged: eligible.length,
      eligible: eligible.length,
      met: count('met'),
      missed: count('missed'),
      open: count('open'),
      holds: {
        'fast-ack-slow-result': condition === 'fast-ack-slow-result' && count('missed') > 0,
        'inside-deadline': count('open') > 0,
      },
    };
  }

  /**
   * A simulated run as retained events, in story-time order: each request received, then accepted (or refused) and acknowledged at once,
   * then reconciled when its result is established, then judged when the objective decides it (its result by the deadline, or the
   * deadline passing first). What the Playback edition replays; labelled simulated wherever it is drawn.
   * @param {{requests: any[], clock: string[]}} simulation @param {string} condition
   */
  function retain(simulation, condition) {
    const events = [];
    const last = simulation.clock[simulation.clock.length - 1];
    for (const r of simulation.requests) {
      events.push({ at: r.received, request: r.id, kind: 'received' });
      if (r.admitted === 'refused') { events.push({ at: r.received, request: r.id, kind: 'refused' }); continue; }
      events.push({ at: r.received, request: r.id, kind: 'accepted' }, { at: r.received, request: r.id, kind: 'acknowledged' });
      const at = r.reconciled[condition] === undefined ? r.reconciled.none : r.reconciled[condition];
      if (at !== null && minutes(at) <= minutes(last)) events.push({ at, request: r.id, kind: 'reconciled' });
      const decidedAt = at !== null && minutes(at) <= minutes(r.deadline) ? at : r.deadline;
      if (minutes(decidedAt) <= minutes(last)) events.push({ at: decidedAt, request: r.id, kind: 'judged', state: judge(r, condition, decidedAt).state });
    }
    const order = { received: 0, refused: 1, accepted: 1, acknowledged: 2, reconciled: 3, judged: 4 };
    return events.sort((a, b) => minutes(a.at) - minutes(b.at) || order[a.kind] - order[b.kind] || a.request.localeCompare(b.request));
  }

  const api = { DAYS, minutes, judge, evaluate, retain };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SFXSimulate = api;
})(typeof window !== 'undefined' ? window : globalThis);
