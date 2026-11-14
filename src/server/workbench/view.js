// @ts-check
/**
 * The workbench's view data (contracts/workbench/view.schema.json) and its state answer
 * (contracts/workbench/state.schema.json), built from one person's stored conversations: the sidebar, a
 * conversation and its turns, the lists. Pure: no store, no API, no request. A view never receives a
 * credential (plan H5), an idempotency key or another person's conversation (W6).
 */
import { IN_FLIGHT, latestOf } from './service.js';

/** @typedef {import('./service.js').Live} Live */
/** @typedef {import('./outcomes.js').DrawnAnswer} DrawnAnswer */
/** @typedef {{id: string, name: string, color: string, description?: string}} Project */

const DAY_MS = 86_400_000;
/** Latest-turn phases the sidebar marks: waiting for approval, or in flight. */
const ATTENTION = new Set(['ready', 'admitting', 'running']);
/** The sidebar's date groups, in order (view nav.groups). */
const GROUPS = /** @type {const} */ (['today', 'yesterday', 'week', 'older']);

/** Newest activity first. @param {any} a @param {any} b */
const newestFirst = (a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0);

/** A conversation as lists show it (view summary). @param {any} doc */
export function summaryOf(doc) {
  const latest = latestOf(doc);
  return {
    id: doc.conversationId,
    title: doc.title,
    projectId: doc.projectId,
    pinned: doc.pinned,
    archived: doc.archived,
    updatedAt: doc.updatedAt,
    ...(ATTENTION.has(latest.phase) ? { attention: latest.phase } : {}),
    latest: latest.phase,
  };
}

/**
 * Which date group a conversation's last activity falls in, by UTC day.
 * @param {string} updatedAt @param {number} now
 * @returns {typeof GROUPS[number]}
 */
export function groupOf(updatedAt, now) {
  const days = Math.floor(now / DAY_MS) - Math.floor(Date.parse(updatedAt) / DAY_MS);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : days < 7 ? 'week' : 'older';
}

/**
 * The sidebar: pinned conversations, every declared project with its own, and the rest by date. Archived
 * conversations appear only in the count.
 * @param {any[]} docs @param {readonly Project[]} projects @param {number} now
 */
export function navOf(docs, projects, now) {
  const open = docs.filter((d) => !d.archived).sort(newestFirst);
  return {
    pinned: open.filter((d) => d.pinned).map(summaryOf),
    projects: projects.map((p) => {
      const own = open.filter((d) => d.projectId === p.id);
      return { id: p.id, name: p.name, color: p.color, count: own.length, conversations: own.filter((d) => !d.pinned).map(summaryOf) };
    }),
    groups: GROUPS.map((key) => ({ key, conversations: open.filter((d) => d.projectId === null && !d.pinned && groupOf(d.updatedAt, now) === key).map(summaryOf) })).filter((g) => g.conversations.length > 0),
    archivedCount: docs.length - open.length,
  };
}

/**
 * Lists: conversations matching `keep`, newest first.
 * @param {any[]} docs @param {(doc: any) => boolean} keep @param {number} [limit]
 */
export function listOf(docs, keep, limit = Infinity) {
  return docs.filter(keep).sort(newestFirst).slice(0, limit).map(summaryOf);
}

/**
 * A stored turn's journey fields as the view shows them (contracts/workbench/view.schema.json turn; docs/gcp-integration-plan.md
 * 6.4 to 6.8): the service chip, the scope read for a ready turn, the action's payload as rows, the progress with how
 * the run is followed, the run's declared outcome (declaredOutcome: the view's outcome is the answer as drawn), and
 * what the evidence holds.
 * @param {any} turn @param {Live | undefined} live @param {Record<string, any> | undefined} scope
 * @param {Readonly<Record<string, string>>} names declared names by capability id, as the viewer's reads found them
 */
function journeyOf(turn, live, scope, names) {
  /** @type {Record<string, any>} */
  const out = {};
  if (turn.kind) out.kind = turn.kind;
  if (turn.service) {
    const name = Object.hasOwn(names, turn.service.capabilityId) ? names[turn.service.capabilityId] : undefined;
    out.service = { id: turn.service.serviceId, capabilityId: turn.service.capabilityId, ...(name ? { name } : {}), input: turn.service.input };
  }
  if (scope) out.scope = scope;
  if (turn.action) {
    out.action = {
      actionId: turn.action.actionId,
      capabilityId: turn.action.capabilityId,
      payload: Object.entries(turn.action.payload).map(([name, value]) => ({ name, value })),
      ...(turn.action.about ? { about: turn.action.about } : {}),
    };
  }
  if (turn.progress) {
    const { cursor: _cursor, ...progress } = turn.progress;
    out.progress = { observation: live?.observation ?? (turn.phase === 'running' ? 'unavailable' : 'ended'), ...progress };
  }
  if (turn.outcome) out.declaredOutcome = turn.outcome;
  if (turn.evidence) {
    const e = turn.evidence;
    out.evidence = { state: e.state, basisRows: e.basis?.length ?? 0, timing: Boolean(e.timing && (e.timing.steps?.length || e.timing.totalSeconds !== undefined)), attempts: e.attempts?.length ?? 0 };
  }
  // Composed from a composition (docs/capability-composer-plan.md CD8): the instruction as given, the candidate it carried.
  if (turn.compose) {
    const c = turn.compose;
    out.compose = { compositionId: c.compositionId, candidateRevision: c.candidateRevision, candidateDigest: c.candidateDigest, instruction: c.instruction, ...(c.card ? { card: c.card } : {}), ...(c.binding ? { binding: c.binding } : {}) };
  }
  return out;
}

/**
 * One turn as the conversation view shows it: never its idempotency key.
 * @param {any} turn @param {boolean} latest @param {Live | undefined} live @param {Record<string, any> | undefined} scope
 * @param {Readonly<Record<string, string>>} names @param {DrawnAnswer | undefined} drawn the answer as drawn (./outcomes.js): the turn's kept
 *   structured outcome when it kept one, with OV3's reply drawn beside it (view v8 reply), else the reply; and that a kept
 *   structured outcome the store did not give back is unread (view v8 structuredUnread)
 */
function turnOf(turn, latest, live, scope, names, drawn) {
  return {
    turnId: turn.turnId,
    ...(turn.objective !== undefined ? { objective: turn.objective } : {}),
    ...(turn.attachment ? { attachment: turn.attachment } : {}),
    ...(turn.invocation ? { invocation: turn.invocation } : {}),
    phase: turn.phase,
    createdAt: turn.createdAt,
    latest,
    ...(turn.approvedAt ? { approvedAt: turn.approvedAt } : {}),
    ...(turn.admittedAt ? { admittedAt: turn.admittedAt } : {}),
    ...(turn.runId ? { runId: turn.runId } : {}),
    ...(turn.refusal ? { refusal: turn.refusal } : {}),
    ...(turn.uncertain ? { uncertain: turn.uncertain } : {}),
    ...(live ? { live: liveOf(live) } : {}),
    ...(turn.result ? { result: turn.result } : {}),
    ...(drawn?.outcome ? { outcome: drawn.outcome } : {}),
    ...(drawn?.reply ? { reply: drawn.reply } : {}),
    ...(drawn?.unread ? { structuredUnread: true } : {}),
    ...journeyOf(turn, live, scope, names),
  };
}

/**
 * A running turn's live state as the view's turn.live holds it (the observation travels in progress; the advisory's
 * revision, which the state answer repeats, in the person's region, turn.advisory: the person track).
 * @param {Live} live
 */
function liveOf(live) {
  const { observation: _observation, advisory: _advisory, ...rest } = live;
  return rest;
}

/**
 * A conversation with its turns (view conversation.conversation).
 * @param {any} doc @param {Map<string, Live>} live @param {Map<string, Record<string, any>>} [scopes] each ready service turn's scope
 * @param {Readonly<Record<string, string>>} [names] declared names by capability id (the service chip's name)
 * @param {Map<string, DrawnAnswer>} [outcomes] each finished turn's answer as drawn (./outcomes.js)
 * @param {{id: string, title: string}} [composition] the composition whose own conversation this is, while the person
 *   still has it (docs/capability-composer-plan.md 6.8: back to its composition)
 */
export function conversationOf(doc, live, scopes = new Map(), names = {}, outcomes = new Map(), composition) {
  const last = doc.turns.length - 1;
  return {
    id: doc.conversationId,
    title: doc.title,
    projectId: doc.projectId,
    pinned: doc.pinned,
    archived: doc.archived,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    turns: doc.turns.map((/** @type {any} */ t, /** @type {number} */ i) => turnOf(t, i === last, live.get(t.turnId), scopes.get(t.turnId), names, outcomes.get(t.turnId))),
    ...(composition ? { composition: { id: composition.id, title: composition.title } } : {}),
  };
}

/** Whether any turn is in flight: the page polls its state. @param {any} doc */
export const pollingOf = (doc) => doc.turns.some((/** @type {any} */ t) => IN_FLIGHT.has(t.phase));

/**
 * The state answer an open conversation polls (contracts/workbench/state.schema.json): phases and run states, and
 * for a running turn its progress revision and observation state (GD9). Never an objective, a reply, a label, a
 * message or a credential.
 * @param {any} doc @param {Map<string, Live>} live @param {number} pollSeconds
 */
export function stateOf(doc, live, pollSeconds) {
  return {
    conversationId: doc.conversationId,
    pollSeconds,
    turns: doc.turns.map((/** @type {any} */ t) => ({
      turnId: t.turnId,
      phase: t.phase,
      terminal: !IN_FLIGHT.has(t.phase),
      ...(live.get(t.turnId) ?? {}),
      ...(t.phase === 'running' && t.progress ? { revision: t.progress.revision } : {}),
    })),
  };
}

/**
 * The review panel (contracts/workbench/view.schema.json review; docs/gcp-integration-plan.md 6.7) for one finished
 * turn of a conversation, from its stored evidence and the page's state (U8: its retrieval). Opening it runs nothing.
 * @param {any} doc @param {string} turnId @param {'page'|'basis'|'timing'} tab
 * @param {import('./review.js').PageAnswer} page
 */
export function reviewOf(doc, turnId, tab, page) {
  const finished = doc.turns.filter((/** @type {any} */ t) => t.result);
  const turn = finished.find((/** @type {any} */ t) => t.turnId === turnId);
  const e = turn?.evidence;
  const timing = e?.timing;
  return {
    turnId,
    tab,
    turns: finished.map((/** @type {any} */ t) => ({ turnId: t.turnId, createdAt: t.createdAt, ...(t.result.endedAt ? { endedAt: t.result.endedAt } : {}) })),
    // The Page tab's state (U8): the retrieval turn it comes from and whether Retrieve is offered, never the bytes.
    page: {
      ...(page.state === 'verified'
        ? { state: 'verified', digest: page.digest, size: page.size, ...(turn?.result?.endedAt ? { deliveredAt: turn.result.endedAt } : {}) }
        : page.state === 'unverified'
          ? { state: 'unverified', expected: page.expected, read: page.read }
          : { state: page.state, ...(page.digest ? { digest: page.digest } : {}) }),
      ...(page.retrievalTurn ? { retrievalTurn: page.retrievalTurn } : {}),
      ...(page.offer ? { offer: true } : {}),
    },
    basis: e ? { state: e.state, readAt: e.readAt, rows: e.basis ?? [], ...(e.truncated ? { truncated: true } : {}) } : { state: 'none', rows: [] },
    // The events read answered no events: the run retained none, which the panel says rather than a timing of nothing.
    timing:
      timing && e.events !== 0
        ? { state: 'ok', ...(timing.totalSeconds !== undefined ? { totalSeconds: timing.totalSeconds } : {}), ...(timing.situations ? { situations: timing.situations } : {}), steps: timing.steps, attempts: e.attempts ?? [] }
        : { state: e?.state === 'unavailable' ? 'unavailable' : 'none', steps: [], attempts: [] },
  };
}
