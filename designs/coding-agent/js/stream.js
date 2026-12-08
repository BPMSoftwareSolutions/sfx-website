// @ts-check
/**
 * A turn as it streams. Each reply in data/conversations is the agent's side of one turn: its occurrences, each with a stable ID and the
 * second of the turn it happens at, and the corrections it can take mid-turn (steer). A turn holds how far its work has gone (elapsed) and how
 * far the person's screen has received it (cursor), so time passing, a stop, a correction, a dropped connection and a follow-up waiting its
 * turn are all the same pure function of the state. Nothing here reads a clock or a network: the scenes and the page move time on by
 * calling advance.
 *
 *   advance(S, seconds, D)   every conversation's last turn moves on, the open one and the ones in the background alike
 *   entriesOf(turn, D)       the turn's occurrences in order: the reply's, the person's corrections, their acknowledgement, the branch after it
 *   shownOf(turn, D)         what the person's screen has received: up to the cursor
 *   startTurn(th, msg, D)    a message sent: the reply it matches, its revisions pinned
 *
 * A checkpoint is the moment an occurrence lands that isn't a status line: the agent finishes the operation in hand before it stops or takes
 * a correction, so a requested stop and an acknowledged correction land there, never in the middle of an operation.
 */

/** Seconds closer than this are the same moment: time passed in many small steps lands where one step lands. */
const EPS = 1e-6;
/** @param {string} s */
const re = (s) => new RegExp(s, 'i');

/** The reply a turn plays. @param {any} turn @param {any} D */
export function replyOf(turn, D) {
  const [c, r] = String(turn.reply).split('#');
  return D.conversations[c]?.replies.find((/** @type {any} */ x) => x.id === r) ?? null;
}

/** The conversation a turn's reply belongs to. @param {any} turn @param {any} D */
export const conversationOf = (turn, D) => D.conversations[String(turn.reply).split('#')[0]] ?? null;

/** A reply's steer branch, by its ID. @param {any} reply @param {string} id */
const branchOf = (reply, id) => (reply?.steer ?? []).find((/** @type {any} */ b) => b.id === id) ?? null;

/**
 * The turn's occurrences in the order they happen, each with the second it happens at: the reply's own, the person's corrections sent while it
 * ran (each where it was sent), and once a correction is acknowledged, its acknowledgement and the branch it opens, in place of the rest.
 * @param {any} turn @param {any} D @returns {any[]}
 */
export function entriesOf(turn, D) {
  const reply = replyOf(turn, D);
  if (!reply) return [];
  /** @type {any[]} */
  let out = reply.entries.map((/** @type {any} */ e) => ({ ...e, key: e.id }));
  if (turn.branch) {
    const b = branchOf(reply, turn.branch.id), steer = turn.steers.find((/** @type {any} */ s) => s.id === turn.branch.steer);
    out = out.filter((e) => e.at <= turn.branch.at).map((e) => ({ ...e, before: true }));
    out.push({ id: `ack-${turn.branch.steer}`, key: `ack-${turn.branch.steer}`, kind: 'ack', at: turn.branch.at, text: b.ack, steer: steer?.text ?? '' });
    out.push(...b.entries.map((/** @type {any} */ e) => ({ ...e, key: `${b.id}.${e.id}`, at: turn.branch.at + e.at })));
  }
  for (const s of turn.steers) out.push({ id: s.id, key: s.id, kind: 'steer', at: s.sent, text: s.text, acked: s.at, queued: !!s.queued });
  return out.map((e, i) => ({ e, i })).sort((a, b) => a.e.at - b.e.at || (a.e.kind === 'steer' ? 1 : 0) - (b.e.kind === 'steer' ? 1 : 0) || a.i - b.i).map(({ e }) => e);
}

/** The second the turn's last occurrence lands at. @param {any} turn @param {any} D */
export const endOf = (turn, D) => Math.max(0, ...entriesOf(turn, D).filter((e) => e.kind !== 'steer').map((e) => e.at));

/** The first checkpoint at or after a second: an occurrence that isn't a status line, else the turn's end. @param {any} turn @param {any} D @param {number} t */
export function checkpointAfter(turn, D, t) {
  const at = entriesOf(turn, D).filter((e) => e.kind !== 'status' && e.kind !== 'steer' && e.at >= t).map((e) => e.at);
  return at.length ? Math.min(...at) : endOf(turn, D);
}

/** What the person's screen has received of a turn. @param {any} turn @param {any} D */
export const shownOf = (turn, D) => entriesOf(turn, D).filter((e) => e.kind === 'steer' || e.at <= turn.cursor);

/** Whether a turn is still working, as the person's screen knows it: running, stopping, or done where the screen hasn't heard yet. @param {any} turn @param {any} D */
export const busyOf = (turn, D) => !!turn && (turn.state === 'running' || turn.state === 'stopping' || (turn.state === 'done' && turn.cursor < endOf(turn, D)));

/** The status line in hand: the last status received, unless something has landed since. @param {any} turn @param {any} D */
export function statusOf(turn, D) {
  const shown = shownOf(turn, D).filter((e) => e.kind !== 'steer');
  const last = shown[shown.length - 1];
  return last?.kind === 'status' ? last.text : null;
}

// ------------------------------------------------------------------ choosing a reply

/**
 * The reply a message matches: within the conversation the thread already holds first, then every other in the story's order. A reply
 * matches when each of its patterns does, the replies it comes after have been given in this thread, the file it needs is attached, and the
 * occurrence it is about is the one the person has open, or, with nothing open, one the conversation has shown. A reply that is another's in
 * other words (`as`) plays that one. Nothing matched: the fallback.
 * @param {any} th @param {{ text: string, attach?: any }} msg @param {any} D @param {string | null} [about] the kind of what the person has open
 */
export function matchOf(th, msg, D, about = null) {
  const done = new Set(th.turns.map((/** @type {any} */ t) => t.reply));
  const order = [...new Set([th.conversation, ...D.story.conversations].filter(Boolean))];
  for (const c of order) {
    for (const r of D.conversations[c]?.replies ?? []) {
      if (!r.when.length) continue;
      if (!r.when.every((/** @type {string} */ w) => re(w).test(msg.text))) continue;
      if ((r.after ?? []).some((/** @type {string} */ a) => !done.has(`${c}#${a}`))) continue;
      if (r.attach && msg.attach?.id !== r.attach) continue;
      if (r.about && (about ? r.about !== about : !latestAbout(th, D, r.about))) continue;
      return `${c}#${r.as ?? r.id}`;
    }
  }
  return `${D.story.fallback}#${D.conversations[D.story.fallback].replies[0].id}`;
}

/**
 * The latest object of a kind the thread has shown, with the revision it was made at: what a reply about that kind is about when the person
 * has nothing open. @param {any} th @param {any} D @param {string} kind @returns {{ kind: string, revision: number | null } | null}
 */
export function latestAbout(th, D, kind) {
  for (const t of [...th.turns].reverse()) {
    const e = shownOf(t, D).filter((x) => x.object?.kind === kind).at(-1);
    if (e) return { kind, revision: typeof e.object.revision === 'number' ? e.object.revision : t.pins[conversationOf(t, D)?.subject ?? ''] ?? null };
  }
  return null;
}

/** The revision of a subject a thread stands at: the highest any occurrence it has received made, else the first. @param {any} th @param {any} D @param {string} subject */
export function revisionOf(th, D, subject) {
  let n = 1;
  for (const t of th.turns) {
    if (conversationOf(t, D)?.subject !== subject) continue;
    for (const e of shownOf(t, D)) if (e.object?.kind === 'selection' && typeof e.object.revision === 'number') n = Math.max(n, e.object.revision);
  }
  return n;
}

/** A message sent: a new turn playing the reply it matches, with the revisions it reads pinned. @param {any} th @param {any} msg @param {any} D @param {string | null} [about] */
export function startTurn(th, msg, D, about = null) {
  const reply = msg.reply ?? matchOf(th, msg, D, about);
  const conv = String(reply).split('#')[0];
  const subject = D.conversations[conv]?.subject;
  const pins = subject ? { [subject]: revisionOf(th, D, subject) } : {};
  const turn = { id: `${th.id}.${th.turns.length + 1}`, text: msg.text, attach: msg.attach ?? null, reply, pins, anchor: msg.anchor ?? null, elapsed: 0, cursor: 0, state: 'running', stop: null, steers: [], branch: null };
  const convOf = th.conversation ?? (conv === D.story.fallback ? null : conv);
  return { ...th, conversation: convOf, title: th.title ?? (D.conversations[convOf ?? '']?.title ?? msg.text), turns: [...th.turns, turn], follow: true, anchor: null };
}

/** Whether a correction folds into a running turn: a branch of its reply whose patterns all match. @param {any} turn @param {string} text @param {any} D */
export function steerOf(turn, text, D) {
  return (replyOf(turn, D)?.steer ?? []).find((/** @type {any} */ b) => b.when.every((/** @type {string} */ w) => re(w).test(text))) ?? null;
}

// ------------------------------------------------------------------ time

/** @param {any} th @param {any} turn */
const withLast = (th, turn) => ({ ...th, turns: [...th.turns.slice(0, -1), turn] });

/**
 * One conversation moved on by some seconds: its last turn works on until the next thing that changes it (a correction acknowledged, a stop
 * confirmed, its end), and a turn that ends hands over to the follow-up queued behind it. The cursor follows the work only while the
 * connection is up.
 * @param {any} th @param {number} dt @param {any} D @param {boolean} up
 */
function advanceThread(th, dt, D, up) {
  let T = th, left = dt;
  for (let guard = 0; guard < 64; guard += 1) {
    const turn = T.turns[T.turns.length - 1];
    if (!turn || (turn.state !== 'running' && turn.state !== 'stopping')) break;
    const end = endOf(turn, D);
    const pending = turn.steers.find((/** @type {any} */ s) => s.at == null && s.branch);
    const ackAt = pending ? checkpointAfter(turn, D, pending.sent) : Infinity;
    const stopAt = turn.state === 'stopping' ? turn.stop.at : Infinity;
    const next = Math.min(end, ackAt, stopAt);
    if (turn.elapsed + left < next - EPS) { const e = turn.elapsed + left; T = withLast(T, { ...turn, elapsed: e, cursor: up ? e : turn.cursor }); break; }
    left -= Math.max(0, next - turn.elapsed);
    const at = { ...turn, elapsed: next, cursor: up ? next : turn.cursor };
    if (next === ackAt) {
      T = withLast(T, { ...at, branch: { id: pending.branch, at: next, steer: pending.id }, steers: turn.steers.map((/** @type {any} */ s) => (s === pending ? { ...s, at: next } : s)) });
      continue;
    }
    if (next === stopAt) { T = withLast(T, { ...at, state: 'stopped' }); break; }
    T = withLast(T, { ...at, state: 'done' });
    if (!T.queue.length) break;
    const [msg, ...rest] = T.queue;
    T = startTurn({ ...T, queue: rest }, msg, D);
    T = { ...T, follow: th.follow, anchor: th.anchor };
  }
  return T;
}

/** The world moved on by some seconds: every conversation's last turn, in the background as much as in front. @param {any} S @param {number} dt @param {any} D */
export function advance(S, dt, D) {
  if (!(dt > 0)) return S;
  return { ...S, clock: S.clock + dt, threads: S.threads.map((/** @type {any} */ th) => advanceThread(th, dt, D, S.net === 'up')) };
}

/** The connection back: every turn's cursor catches up with its work, and how many occurrences each recovers is kept to say so. @param {any} S @param {any} D */
export function reconnect(S, D) {
  /** @type {Record<string, number>} */
  const recovered = {};
  const threads = S.threads.map((/** @type {any} */ th) => ({
    ...th,
    turns: th.turns.map((/** @type {any} */ t) => {
      if (t.cursor >= t.elapsed) return t;
      recovered[t.id] = entriesOf(t, D).filter((e) => e.kind !== 'steer' && e.at > t.cursor && e.at <= t.elapsed).length;
      return { ...t, cursor: t.elapsed };
    }),
  }));
  return { ...S, net: 'up', lost: null, recovered, threads };
}
