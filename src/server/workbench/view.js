// @ts-check
/**
 * The workbench's view data (contracts/workbench/view.schema.json) and its state answer
 * (contracts/workbench/state.schema.json), built from one person's stored conversations: the sidebar, a
 * conversation and its turns, the lists. Pure: no store, no API, no request. A view never receives a
 * credential (plan H5), an idempotency key or another person's conversation (W6).
 */
import { IN_FLIGHT, latestOf } from './service.js';

/** @typedef {import('./service.js').Live} Live */
/** @typedef {import('../../lib/outcome-view.js').OutcomeModel} OutcomeModel */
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
 * One turn as the conversation view shows it: never its idempotency key.
 * @param {any} turn @param {boolean} latest @param {Live | undefined} live @param {OutcomeModel | undefined} outcome
 */
function turnOf(turn, latest, live, outcome) {
  return {
    turnId: turn.turnId,
    objective: turn.objective,
    phase: turn.phase,
    createdAt: turn.createdAt,
    latest,
    ...(turn.approvedAt ? { approvedAt: turn.approvedAt } : {}),
    ...(turn.admittedAt ? { admittedAt: turn.admittedAt } : {}),
    ...(turn.runId ? { runId: turn.runId } : {}),
    ...(turn.refusal ? { refusal: turn.refusal } : {}),
    ...(turn.uncertain ? { uncertain: turn.uncertain } : {}),
    ...(live ? { live } : {}),
    ...(turn.result ? { result: turn.result } : {}),
    ...(outcome ? { outcome } : {}),
  };
}

/**
 * A conversation with its turns (view conversation.conversation).
 * @param {any} doc @param {Map<string, Live>} live @param {Map<string, OutcomeModel>} outcomes
 */
export function conversationOf(doc, live, outcomes) {
  const last = doc.turns.length - 1;
  return {
    id: doc.conversationId,
    title: doc.title,
    projectId: doc.projectId,
    pinned: doc.pinned,
    archived: doc.archived,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    turns: doc.turns.map((/** @type {any} */ t, /** @type {number} */ i) => turnOf(t, i === last, live.get(t.turnId), outcomes.get(t.turnId))),
  };
}

/** Whether any turn is in flight: the page polls its state. @param {any} doc */
export const pollingOf = (doc) => doc.turns.some((/** @type {any} */ t) => IN_FLIGHT.has(t.phase));

/**
 * The state answer an open conversation polls (contracts/workbench/state.schema.json): phases and run states
 * only, never an objective, a reply or a credential.
 * @param {any} doc @param {Map<string, Live>} live @param {number} pollSeconds
 */
export function stateOf(doc, live, pollSeconds) {
  return {
    conversationId: doc.conversationId,
    pollSeconds,
    turns: doc.turns.map((/** @type {any} */ t) => ({ turnId: t.turnId, phase: t.phase, terminal: !IN_FLIGHT.has(t.phase), ...(live.get(t.turnId) ?? {}) })),
  };
}
