// @ts-check
/**
 * A run's event stream through the declared SideFX API (Ring 0; docs/gcp-integration-plan.md 6.2, 6.5; X2, X11):
 * one GET of the stream operation (policy/sfx-api streamRunEvents) with the person's bearer in Authorization only,
 * read as server-sent events. Each frame is validated before anything reads it (H4):
 *
 *   id: <cursor> / event: <kind> / data: <event>   an event (external/sfx-api/event), naming this run and the next
 *                                                  cursor: the first after `after`, then each one after the last
 *   event: end / data: {runId, state, cursor}      the run ended (external/sfx-api/streamend); the last frame
 *   event: session-ended / data: {runId, cursor}   the caller's session ended (external/sfx-api/sessionend)
 *   : <comment>                                    the opening line and the keep-alives: activity, nothing else
 *
 * It yields one frame per event, then exactly one closing frame: `end`, `session-ended`, or `dropped` with why the
 * connection ended without either. A dropped stream is resumed by the caller (the follower) with after=<cursor>; this
 * module never reconnects and has no admission path (X2). Bounds, injected by the composition root from
 * policy/workbench observe (this module imports no policy, G1): a frame's data at most maxEventBytes, at most
 * maxEvents events and maxSeconds per connection, and silence of keepaliveTimeoutSeconds counts as a drop (the API
 * sends a keep-alive every 15 s).
 *
 * Drop reasons: network, timeout, idle and status (a 5xx or a gateway's non-JSON answer) may be resumed; ended (401,
 * or the session the API requires is gone), not-found (404: not this person's run), refused (another 4xx), invalid
 * (a parameter its pattern refused; nothing sent), contract (a frame or a head outside its contract), too-large and
 * limit (a bound reached) end following.
 */
import { validators } from '../generated/sfx-api.js';
import { describeErrors } from '../lib/validate.js';

/**
 * One frame of the stream (src/server/workbench/observe.js reads them).
 * @typedef {{type: 'event', cursor: string, event: Record<string, unknown>}
 *   | {type: 'end', cursor?: string, state?: string}
 *   | {type: 'session-ended'}
 *   | {type: 'dropped', reason: DropReason, cursor?: string}} StreamFrame
 * @typedef {'network'|'timeout'|'idle'|'status'|'ended'|'not-found'|'refused'|'invalid'|'contract'|'too-large'|'limit'} DropReason
 * @typedef {{maxEventBytes: number, maxEvents: number, maxSeconds: number, keepaliveTimeoutSeconds: number}} StreamBounds
 */

/** The run id and cursor an event id names: urn:sfx-api:run-event:<runId>:<cursor> (external/sfx-api/event). */
const EVENT_ID = /^urn:sfx-api:run-event:([0-9a-f-]{36}):([1-9][0-9]{0,15})$/;

/**
 * The drop a failed open answers.
 * @param {Exclude<import('./client.js').OpenOutcome, {kind: 'stream'}>} outcome
 * @returns {DropReason}
 */
function dropOf(outcome) {
  if (outcome.kind === 'invalid-request') return 'invalid';
  if (outcome.kind === 'refused') {
    if (outcome.status === 401) return 'ended';
    if (outcome.status === 404) return 'not-found';
    if (outcome.message === 'EVIDENCE_SESSION_REQUIRED') return 'ended';
    return outcome.status >= 500 ? 'status' : 'refused';
  }
  if (outcome.reason === 'network' || outcome.reason === 'timeout') return outcome.reason;
  return outcome.status === 200 ? 'contract' : 'status';
}

/**
 * @param {{
 *   client: import('./client.js').SfxApiClient,
 *   bounds: StreamBounds,
 *   logger: import('../lib/logger.js').Logger,
 *   now?: () => number,
 * }} deps
 */
export function createStreamReader({ client, bounds, logger, now = Date.now }) {
  /**
   * Follow one run's stream from after its cursor `after` (none: from the start).
   * @param {{runId: string, token: string, after?: string, signal: AbortSignal}} req
   * @returns {AsyncGenerator<StreamFrame, void, void>}
   */
  return async function* openStream({ runId, token, after, signal }) {
    const opened = await client.open('streamRunEvents', { token, params: { runId }, query: after === undefined ? {} : { after }, signal });
    if (opened.kind !== 'stream') {
      if (!signal.aborted) yield { type: 'dropped', reason: dropOf(opened), ...(after !== undefined ? { cursor: after } : {}) };
      return;
    }
    const body = opened.response.body;
    if (!body) {
      yield { type: 'dropped', reason: 'network', ...(after !== undefined ? { cursor: after } : {}) };
      return;
    }
    const reader = body.getReader();
    const decoder = new TextDecoder('utf-8');
    const started = now();
    /** The cursor of the last event read: the next must be the one after it. */
    let last = after === undefined ? 0 : Number(after);
    let events = 0;
    let buffer = '';
    /** @type {{id?: string, event?: string, data: string[], size: number}} */
    let frame = { data: [], size: 0 };
    const cursor = () => (last > 0 ? { cursor: String(last) } : {});

    /** @param {DropReason} reason @param {string} [why] @returns {StreamFrame} */
    const drop = (reason, why) => {
      if (why) logger.warn('sfx-api stream frame refused', { operation: 'streamRunEvents', reason, problems: [why] });
      return { type: 'dropped', reason, ...cursor() };
    };

    /**
     * One dispatched frame as what the stream yields, or null for a frame that carries nothing (no data).
     * @returns {StreamFrame | null}
     */
    const dispatch = () => {
      const f = frame;
      frame = { data: [], size: 0 };
      if (!f.data.length) return null;
      let data;
      try {
        data = JSON.parse(f.data.join('\n'));
      } catch {
        return drop('contract', 'data is not JSON');
      }
      const kind = f.event ?? 'message';
      if (kind === 'end') {
        if (!validators.streamend(data)) return drop('contract', describeErrors(validators.streamend.errors).join('; '));
        if (data.runId !== runId) return drop('contract', 'end names another run');
        return { type: 'end', cursor: String(data.cursor), state: data.state };
      }
      if (kind === 'session-ended') {
        // The follower stops here whatever the data holds, and never reconnects (X11).
        if (!validators.sessionend(data)) logger.warn('sfx-api stream frame refused', { operation: 'streamRunEvents', reason: 'contract', problems: describeErrors(validators.sessionend.errors) });
        return { type: 'session-ended' };
      }
      if (!validators.event(data)) return drop('contract', describeErrors(validators.event.errors).join('; '));
      const named = EVENT_ID.exec(data.eventId);
      if (!named || named[1] !== runId || Number(named[2]) !== data.cursor) return drop('contract', 'the event id names another run or cursor');
      if (data.kind !== kind) return drop('contract', 'the frame and its event name different kinds');
      if (f.id !== undefined && f.id !== String(data.cursor)) return drop('contract', 'the frame id is not the event cursor');
      if (data.cursor !== last + 1) return drop('contract', 'the cursor is not the next one');
      last = data.cursor;
      events += 1;
      return { type: 'event', cursor: String(data.cursor), event: data };
    };

    /** @type {ReturnType<typeof setTimeout> | undefined} */
    let idleTimer;
    /** Settles when the caller stops following (one listener for the whole connection). @type {Promise<'aborted'>} */
    const aborted = new Promise((resolve) => {
      if (signal.aborted) resolve('aborted');
      else signal.addEventListener('abort', () => resolve('aborted'), { once: true });
    });
    try {
      for (;;) {
        if (now() - started > bounds.maxSeconds * 1000) {
          yield drop('limit');
          return;
        }
        /** @type {Promise<'idle'>} */
        const idle = new Promise((resolve) => {
          idleTimer = setTimeout(() => resolve('idle'), bounds.keepaliveTimeoutSeconds * 1000);
          idleTimer.unref?.();
        });
        let read;
        try {
          read = await Promise.race([reader.read(), idle, aborted]);
        } catch {
          if (!signal.aborted) yield drop('network');
          return;
        } finally {
          clearTimeout(idleTimer);
        }
        if (read === 'aborted') return;
        if (read === 'idle') {
          yield drop('idle');
          return;
        }
        if (read.done) {
          yield drop('network');
          return;
        }
        buffer += decoder.decode(read.value, { stream: true });
        let newline;
        while ((newline = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, newline).replace(/\r$/, '');
          buffer = buffer.slice(newline + 1);
          if (line === '') {
            const out = dispatch();
            if (!out) continue;
            yield out;
            if (out.type !== 'event') return;
            if (events >= bounds.maxEvents) {
              yield drop('limit');
              return;
            }
            continue;
          }
          if (line.startsWith(':')) continue; // the opening line and the keep-alives
          const colon = line.indexOf(':');
          const field = colon < 0 ? line : line.slice(0, colon);
          const value = colon < 0 ? '' : line.slice(colon + 1).replace(/^ /, '');
          if (field === 'data') {
            frame.size += Buffer.byteLength(value) + 1;
            if (frame.size > bounds.maxEventBytes) {
              yield drop('too-large');
              return;
            }
            frame.data.push(value);
          } else if (field === 'event') frame.event = value;
          else if (field === 'id') frame.id = value;
        }
        // A line never ends: bounded like a frame.
        if (Buffer.byteLength(buffer) > bounds.maxEventBytes) {
          yield drop('too-large');
          return;
        }
      }
    } finally {
      clearTimeout(idleTimer);
      reader.cancel().catch(() => {});
    }
  };
}

/** @typedef {ReturnType<typeof createStreamReader>} OpenStream */
