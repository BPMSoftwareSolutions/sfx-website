// @ts-check
/**
 * The coding agent's conversation, as the signed-in Workbench draws it: its rail and sidebar, the top bar, the thread at the Workbench's
 * width with the person's message and SideFX's answer beside its emblem, and the composer. One assistant turn grows below each prompt: what
 * the agent says, the status line it updates in place, compact lines of what it did, grouped where it repeats, and a difficulty, a decision
 * and its finish in plain words. Each line opens, only when the person opens it, onto the named object behind it at the revision the message
 * pinned (js/inspect.js), and the person can go on typing, steer the turn, queue a follow-up, stop and resume, switch conversations or open
 * another destination, while the work goes on (js/stream.js). Conversations can be kept in projects, as the Workbench keeps them: a project
 * is made from the sidebar, its page holds the repository a conversation in it read, the circuit group read from it and its conversations,
 * a conversation started on its page is in it, and any conversation moves into one or out from its menu. Pure: the scenes, the review page
 * and the checks draw with it.
 *
 *   initial(D, start)   the workbench a scene starts on: earlier conversations finished in the sidebar, a new one open
 *   step(S, cmd, D)     one command, as a click, a keystroke or the world sends it
 *   viewOf(S, D)        what the screen draws, as data (contracts/view.draft.schema.json)
 *   view(S, D)          the screen, as markup
 *   observe(html)       the facts a rendered screen shows (contracts/observed.draft.schema.json), measured on the markup
 */
import { esc, icon, fill, factsOf, nodeOf, drawNode, sourceAt } from './inspect.js';
import { advance, reconnect, entriesOf, shownOf, busyOf, statusOf, startTurn, steerOf, endOf, checkpointAfter, conversationOf, replyOf, latestAbout } from './stream.js';
import { miniEmblem } from '../../../src/views/workbench/art.js';
import { groupSvg } from './group.js';
import { repairStep, agentHtml } from './repairs.js';
import GL from '../data/glyphs.json' with { type: 'json' };

/** @param {any} th */
const lastOf = (th) => th.turns[th.turns.length - 1] ?? null;
/** @param {any} S */
export const threadOf = (S) => S.threads.find((/** @type {any} */ t) => t.id === S.at) ?? S.threads[0];
/** @param {any} S @param {(th: any) => any} f */
const withThread = (S, f) => ({ ...S, threads: S.threads.map((/** @type {any} */ t) => (t.id === S.at ? f(t) : t)) });
/** @param {number} n */
const blank = (n, project = null) => ({ id: `c${n}`, title: null, conversation: null, project, turns: [], draft: '', attach: null, queue: [], open: [], anchor: null, follow: true });

/** A finished conversation, for the sidebar: each reply sent and played to its end. @param {any} D @param {any} h @param {number} n */
function finished(D, h, n) {
  let th = blank(n);
  for (const r of h.replies) {
    const reply = D.conversations[h.conversation].replies.find((/** @type {any} */ x) => x.id === r);
    th = startTurn(th, { text: exampleOf(D, reply), reply: `${h.conversation}#${r}`, attach: reply.attach ? fileOf(D, reply.attach) : null }, D);
    const t = lastOf(th), end = endOf(t, D);
    th = { ...th, turns: [...th.turns.slice(0, -1), { ...t, elapsed: end, cursor: end, state: 'done' }] };
  }
  return th;
}

/** The words a reply's example puts in the composer: its own, or read from the source it names. @param {any} D @param {any} r */
export const exampleOf = (D, r) => (typeof r.example === 'string' ? r.example : String(sourceAt(D, r.example.from)));

/** A file a conversation offers to attach. @param {any} D @param {string} id */
export function fileOf(D, id) {
  for (const c of Object.values(D.conversations)) { const f = (/** @type {any} */ (c).files ?? []).find((/** @type {any} */ x) => x.id === id); if (f) return { id: f.id, name: f.name, ...(f.from ? { from: f.from } : { repo: f.repo }) }; }
  return null;
}

/** The workbench a scene starts on. @param {any} D @param {any} [start] */
export function initial(D, start = {}) {
  const history = (start.history ?? []).map((/** @type {any} */ h, /** @type {number} */ i) => ({ ...finished(D, h, i + 1), project: h.project ?? null }));
  const n = history.length + 1;
  return { threads: [...history, blank(n)], at: `c${n}`, n, clock: 0, net: 'up', lost: null, recovered: {}, away: null, menu: null, projects: start.projects ?? [], naming: null };
}

/** A project's page: the conversation it starts, empty and in it, made current (the open one where it is empty already). @param {any} S @param {string} id */
function openProject(S, id) {
  if (!S.projects.some((/** @type {any} */ p) => p.id === id)) return S;
  const cur = threadOf(S);
  if (!cur.turns.length) return { ...withThread(S, (th) => ({ ...th, project: id, anchor: null })), menu: null, away: null };
  const n = S.n + 1;
  return { ...S, n, threads: [...S.threads, blank(n, id)], at: `c${n}`, menu: null, away: null };
}

/** The kind and revision of what the person has open, for a reply about it. @param {any} S @param {any} D @param {any} th */
function aboutOf(S, D, th) {
  if (!th.anchor) return null;
  const [turnId, ...rest] = String(th.anchor).split('/');
  const turn = th.turns.find((/** @type {any} */ t) => t.id === turnId);
  const e = turn ? entriesOf(turn, D).find((x) => x.key === rest[0]) : null;
  if (!e?.object) return null;
  return { kind: e.object.kind, revision: typeof e.object.revision === 'number' ? e.object.revision : turn.pins[conversationOf(turn, D)?.subject ?? ''] ?? null };
}

/** The person's message sent: a new turn, a correction to the one running, or a follow-up queued behind it. @param {any} S @param {any} D @param {string} mode */
function send(S, D, mode) {
  const th = threadOf(S), text = th.draft.trim();
  if (!text && !th.attach) return S;
  const msg = { text: text || th.attach?.name || '', attach: th.attach };
  const t = lastOf(th), busy = t && (t.state === 'running' || t.state === 'stopping');
  const cleared = { ...th, draft: '', attach: null, follow: true, anchor: null };
  if (!busy) {
    const about = aboutOf(S, D, th);
    let next = startTurn(cleared, msg, D, about?.kind ?? null);
    const nt = lastOf(next), kind = replyOf(nt, D)?.about;
    next = { ...next, turns: [...next.turns.slice(0, -1), { ...nt, about: kind ? about ?? latestAbout(th, D, kind) : about }] };
    return { ...withThread(S, () => next), recovered: {}, menu: null };
  }
  if (mode === 'queue') return withThread(S, () => ({ ...cleared, queue: [...th.queue, msg] }));
  const b = steerOf(t, text, D);
  const id = `steer-${t.steers.length + 1}`;
  if (!b) return withThread(S, () => ({ ...cleared, queue: [...th.queue, { ...msg, unfolded: true }] }));
  return withThread(S, () => ({ ...cleared, turns: [...th.turns.slice(0, -1), { ...t, steers: [...t.steers, { id, text, sent: t.elapsed, at: null, branch: b.id }] }] }));
}

/**
 * One command. The person's: typing, sending, opening a line, following a value, the latest, stop and resume, a conversation, a menu, a
 * file, another destination and back. The world's: time passing and the connection.
 * @param {any} S @param {any} c @param {any} D @returns {any}
 */
export function step(S, c, D) {
  if (c.wait != null) return advance(S, Number(c.wait), D);
  if (c.net === 'down') return { ...S, net: 'down', lost: S.clock };
  if (c.net === 'up') return reconnect(S, D);
  if (c.repair) return repairStep(S, D, c.repair);
  // A word the person writes for a repair (the dock's draft fields) is the dock's, never the composer's.
  if (c.form && Object.keys(c.form).some((k) => k.startsWith('rp-'))) return { ...S, repair: { ...(S.repair ?? {}), form: { ...(S.repair?.form ?? {}), ...c.form } } };
  if (c.form && 'project' in c.form) return { ...S, naming: String(c.form.project) };
  if (c.form) return withThread(S, (th) => ({ ...th, draft: String(c.form.prompt ?? th.draft) }));
  if (c.newProject) return { ...S, menu: 'project-new', naming: '' };
  if (c.create === 'project') {
    const name = String(S.naming ?? '').trim();
    if (!name) return S;
    const colors = D.look.projects.colors, id = `p${S.projects.length + 1}`;
    return openProject({ ...S, projects: [...S.projects, { id, name, color: colors[S.projects.length % colors.length] }], naming: null, menu: null }, id);
  }
  if (c.project) return openProject(S, String(c.project));
  if (c.move) {
    const to = c.move.project === 'none' ? null : c.move.project;
    return { ...S, threads: S.threads.map((/** @type {any} */ t) => (t.id === c.move.thread ? { ...t, project: to } : t)), menu: null };
  }
  if (c.send) return send(S, D, c.send);
  if (c.reply) {
    const th = threadOf(S);
    if (busyOf(lastOf(th), D)) return S;
    return { ...withThread(S, () => startTurn({ ...th, follow: true, anchor: null }, { text: c.reply.text, reply: c.reply.reply }, D)), menu: null };
  }
  if (c.example) {
    const [conv, id] = String(c.example).split('#');
    const r = D.conversations[conv]?.replies.find((/** @type {any} */ x) => x.id === id);
    return r ? { ...withThread(S, (th) => ({ ...th, draft: exampleOf(D, r), attach: r.attach ? fileOf(D, r.attach) : th.attach })), menu: null } : S;
  }
  if (c.attach) return { ...withThread(S, (th) => ({ ...th, attach: typeof c.attach === 'string' ? fileOf(D, c.attach) : c.attach })), menu: null };
  if (c.detach) return withThread(S, (th) => ({ ...th, attach: null }));
  if (c.open) {
    return withThread(S, (th) => {
      const on = th.open.includes(c.open);
      const open = on ? th.open.filter((/** @type {string} */ k) => k !== c.open && !k.startsWith(`${c.open}/`)) : [...th.open, c.open];
      return { ...th, open, anchor: c.open, follow: on ? th.follow : false };
    });
  }
  if (c.latest) return withThread(S, (th) => ({ ...th, follow: true, anchor: null }));
  if (c.follow != null) return withThread(S, (th) => (th.follow === !!c.follow ? th : { ...th, follow: !!c.follow, anchor: c.follow ? null : th.anchor }));
  if (c.stop) {
    return withThread(S, (th) => {
      const t = lastOf(th);
      if (!t || t.state !== 'running') return th;
      const at = checkpointAfter(t, D, t.elapsed);
      return { ...th, turns: [...th.turns.slice(0, -1), { ...t, state: at <= t.elapsed ? 'stopped' : 'stopping', stop: { requested: t.elapsed, at } }] };
    });
  }
  if (c.resume) {
    return withThread(S, (th) => {
      const t = lastOf(th);
      return t?.state === 'stopped' ? { ...th, follow: true, turns: [...th.turns.slice(0, -1), { ...t, state: 'running', stop: null }] } : th;
    });
  }
  if (c.unqueue != null) return withThread(S, (th) => ({ ...th, queue: th.queue.filter((/** @type {any} */ _, /** @type {number} */ i) => i !== Number(c.unqueue)) }));
  if (c.thread) return S.threads.some((/** @type {any} */ t) => t.id === c.thread) ? { ...S, at: c.thread, menu: null, away: null } : S;
  if (c.fresh) {
    const cur = threadOf(S);
    if (!cur.turns.length) return { ...withThread(S, (th) => ({ ...th, project: null })), menu: null, away: null };
    const n = S.n + 1;
    return { ...S, n, threads: [...S.threads, blank(n)], at: `c${n}`, menu: null, away: null };
  }
  if (c.menu !== undefined) return { ...S, menu: S.menu === c.menu ? null : c.menu, naming: c.menu === 'project-new' && S.menu !== c.menu ? S.naming ?? '' : null };
  if (c.away) return { ...S, away: c.away, menu: null };
  if (c.back) return { ...S, away: null };
  if (c.export) return S;
  return S;
}

// ------------------------------------------------------------------ what the screen draws, as data

/**
 * The values an occurrence's words are filled from: what it is of (`of`), the object behind it, and for a group how many it holds.
 * @param {any} e @param {any} ctx
 */
function factsOfEntry(e, ctx) {
  const f = { ...(e.of ? factsOf(e.of, ctx) : {}), ...(e.object ? factsOf(e.object, ctx) : {}) };
  if (e.members) f.n = sourceAt(ctx.D, e.members.from).length;
  return f;
}

/** A shown occurrence's words: a source's as it says them, or its own line filled from what it is of. @param {any} e @param {any} ctx */
function wordsOfEntry(e, ctx) {
  if (e.from) return String(sourceAt(ctx.D, e.from));
  return fill(e.line ?? e.text ?? '', factsOfEntry(e, ctx));
}

/** What a finish says, in order, each with its glyph: what changed and what was checked. A scene ends complete, so nothing is left open in it; what the backend has yet to add is a need (data/needs.json), never a finish's line. @type {[string, string][]} */
const DONE = [['changed', GL.changed], ['checked', GL.checked]];

/** The turn's shown occurrences, each with its words and whether the person has it open. @param {any} S @param {any} D @param {any} th @param {any} t */
function entriesView(S, D, th, t) {
  const conv = conversationOf(t, D), ctx = { D, subject: conv?.subject ?? null, turn: t };
  const shown = shownOf(t, D);
  const resolved = new Set(shown.map((e) => e.resolves).filter(Boolean));
  return shown.filter((e) => e.kind !== 'status' && !(e.kind === 'pending' && resolved.has(e.id))).map((e) => {
    const key = `${t.id}/${e.key}`;
    const rev = e.object && (ctx.subject || conv?.program || conv?.repo) ? factsOf(e.object, ctx).revision ?? null : null;
    const rows = e.kind === 'done' ? DONE.filter(([k]) => (e[k] ?? []).length).map(([k]) => ({ k, text: e[k].map((/** @type {string} */ x) => fill(x, factsOfEntry(e, ctx))).join(' · ') })) : [];
    return { key, id: e.key, kind: e.kind, at: e.at, words: e.kind === 'steer' ? e.text : wordsOfEntry(e, ctx), open: th.open.includes(key), revision: typeof rev === 'number' ? rev : null, before: !!e.before, inspectable: !!(e.object || e.members), ...(rows.length ? { rows } : {}) };
  });
}

/** The live line of a turn, as data. @param {any} S @param {any} D @param {any} t @param {boolean} last */
function liveOf(S, D, t, last) {
  const busy = busyOf(t, D);
  if (S.net === 'down' && busy) return { state: 'lost', text: null, seconds: Math.floor(S.clock - (S.lost ?? S.clock)) };
  if (t.state === 'stopping') return { state: 'stopping', text: statusOf(t, D), seconds: Math.floor(t.elapsed) };
  if (t.state === 'stopped') return { state: last ? 'stopped' : 'ended', text: null, seconds: Math.floor(t.elapsed) };
  if (busy) return { state: 'working', text: statusOf(t, D), seconds: Math.floor(t.cursor) };
  return { state: 'done', text: null, seconds: Math.round(endOf(t, D)) };
}

/**
 * What a project holds so far, read from its conversations: each of them, the repository a turn in one attached, and the revision of the
 * circuit group the latest line about it has shown. @param {any} S @param {any} D @param {any} p
 */
function holdingsOf(S, D, p) {
  const threads = [...S.threads].reverse().filter((/** @type {any} */ t) => t.project === p.id && t.turns.length);
  /** @type {string | null} */
  let repo = null, revision = /** @type {number | null} */ (null);
  for (const t of [...threads].reverse()) for (const turn of t.turns) {
    if (turn.attach?.repo) repo = turn.attach.repo;
    for (const e of shownOf(turn, D)) if (e.object?.kind === 'group' && e.object.repo && typeof e.object.revision === 'number' && !e.object.live) { repo = e.object.repo; revision = e.object.revision; }
  }
  return { threads, repo, revision };
}

/** What the screen draws, as data. @param {any} S @param {any} D */
export function viewOf(S, D) {
  const th = threadOf(S), W = D.surface;
  const t = lastOf(th), busy = !!t && busyOf(t, D);
  const row = (/** @type {any} */ x) => ({ id: x.id, title: x.title ?? W.side.fresh, current: x.id === th.id, working: busyOf(lastOf(x), D) });
  const pageOf = th.project && !th.turns.length ? S.projects.find((/** @type {any} */ p) => p.id === th.project) ?? null : null;
  const projects = S.projects.map((/** @type {any} */ p) => {
    const h = holdingsOf(S, D, p);
    return { id: p.id, name: p.name, color: p.color, count: h.threads.length, current: pageOf?.id === p.id, holds: th.project === p.id && th.turns.length > 0, threads: h.threads.map(row), repo: h.repo, revision: h.revision };
  });
  const pv = pageOf ? projects.find((/** @type {any} */ p) => p.id === pageOf.id) : null;
  return {
    threads: [...S.threads].reverse().filter((/** @type {any} */ x) => !x.project && (x.turns.length || x.id === th.id)).map(row),
    projects: projects.map((/** @type {any} */ p) => ({ id: p.id, name: p.name, color: p.color, count: p.count, current: p.current, holds: p.holds, threads: p.threads })),
    naming: S.menu === 'project-new' ? S.naming ?? '' : null,
    page: pv ? { id: pv.id, name: pv.name, color: pv.color, conversations: pv.threads, repo: pv.repo, revision: pv.revision } : null,
    title: pv ? pv.name : th.title ?? W.side.fresh,
    empty: !th.turns.length && !pv,
    turns: th.turns.map((/** @type {any} */ x, /** @type {number} */ i) => ({
      id: x.id,
      text: x.text,
      attach: x.attach?.name ?? null,
      entries: entriesView(S, D, th, x),
      live: liveOf(S, D, x, i === th.turns.length - 1),
      recovered: S.recovered[x.id] ?? 0,
      answered: i < th.turns.length - 1,
    })),
    latest: !th.follow && th.turns.length > 0,
    anchor: th.anchor,
    queue: th.queue.map((/** @type {any} */ q) => ({ text: q.text, unfolded: !!q.unfolded })),
    composer: { draft: th.draft, attach: th.attach?.name ?? null, busy, canSend: !!(th.draft.trim() || th.attach), stoppable: !!t && t.state === 'running' },
    link: S.net === 'up' ? 'live' : 'interrupted',
    away: S.away ? { dest: S.away.dest, title: S.away.title } : null,
    menu: S.menu,
  };
}

/** The states a key binding can ask for (data/keys.json `when`). @param {any} S @param {any} D @returns {Set<string>} */
export function whenOf(S, D) {
  const th = threadOf(S), t = lastOf(th), w = new Set();
  if (S.away) w.add('away');
  if (S.menu) w.add('menu');
  if (t?.state === 'running') w.add('running');
  if (t && busyOf(t, D)) w.add('busy');
  if (!th.follow && th.turns.length) w.add('behind');
  if (th.draft.trim() || th.attach) w.add('draft');
  return w;
}

/**
 * The binding a key sends, as data/keys.json binds it: the first of that key whose states all hold, where the focus is (`composer` or `page`;
 * a scene presses keys where their binding says). @param {any} S @param {any} D @param {string} k @param {string} [where]
 */
export function keyCmd(S, D, k, where) {
  const w = whenOf(S, D);
  return D.keys.keys.find((/** @type {any} */ x) => x.keys.includes(k) && (!where || !x.in || x.in.includes(where)) && (x.when ?? []).every((/** @type {string} */ y) => w.has(y))) ?? null;
}

/** The live line's words, as the screen says them. @param {any} D @param {any} tv */
function liveWords(D, tv) {
  const W = D.surface.thread, L = tv.live;
  if (L.state === 'lost') return W.lost;
  if (L.state === 'working') return `${L.text ?? W.working} · ${fill(W.elapsed, { s: L.seconds })}`;
  if (L.state === 'stopping') return W.stopping;
  if (L.state === 'stopped' || L.state === 'ended') return fill(W.stopped, { s: L.seconds });
  return fill(W.worked, { s: L.seconds });
}

/**
 * The open conversation as words, with every detail closed: what the person sent and each line the agent's turn shows, as an engineer reads
 * it without opening anything. What Export downloads, and what the checks read the whole demonstration from. @param {any} S @param {any} D
 */
export function transcriptOf(S, D) {
  const V = viewOf(S, D), W = D.surface;
  const lines = [`# ${V.title}`, ''];
  for (const t of V.turns) {
    lines.push(`**${W.transcript.person}:** ${t.text}${t.attach ? ` · ${t.attach}` : ''}`, '', `**${W.agent}:**`);
    for (const e of t.entries) {
      if (e.kind === 'steer') lines.push(`> ${e.words}`);
      else if (e.kind === 'did' || e.kind === 'group') lines.push(`› ${e.words}`);
      else if (e.words) lines.push(e.words);
      for (const r of e.rows ?? []) lines.push(`${W.thread.done[r.k]}: ${r.text}`);
    }
    lines.push(`_${liveWords(D, t)}_`, '');
  }
  return lines.join('\n');
}

// ------------------------------------------------------------------ the screen

/** A button that sends a command. @param {string} t @param {any} cmd @param {string} inner @param {string} cls @param {string} [label] @param {boolean} [disabled] */
const btn = (t, cmd, inner, cls, label = '', disabled = false) => `<button type="button" class="${cls}" data-t="${esc(t)}" data-cmd="${esc(JSON.stringify(cmd))}"${label ? ` aria-label="${esc(label)}" title="${esc(label)}"` : ''}${disabled ? ' disabled' : ''}>${inner}</button>`;

/** A disclosure the person opens, its inside drawn only when open. @param {string} key @param {string} summary @param {string} inner @param {boolean} on @param {string} [cls] */
const disclose = (key, summary, inner, on, cls = '') => `<details class="ca-d${cls ? ` ${cls}` : ''}" data-t="d:${esc(key)}"${on ? ' open' : ''}><summary class="ca-sum" data-t="open:${esc(key)}" data-cmd="${esc(JSON.stringify({ open: key }))}">${summary}</summary>${on ? `<div class="ca-inside">${inner}</div>` : ''}</details>`;
/** A relation's summary. @param {string} key @param {string} word @param {string} inner @param {boolean} on */
const relation = (key, word, inner, on) => disclose(key, `${icon(GL.onward, 'wb-i-xs ca-chev')}<span>${esc(word)}</span>`, inner, on, 'ca-rel');

/** One shown occurrence of a turn. @param {any} S @param {any} D @param {any} th @param {any} t @param {any} v the occurrence's view @param {boolean} answered */
function entryHtml(S, D, th, t, v, answered) {
  const W = D.surface.thread, e = entriesOf(t, D).find((x) => x.key === v.id);
  const conv = conversationOf(t, D);
  const ctx = { D, subject: conv?.subject ?? null, turn: t, key: v.key, beat: e.beat ?? null };
  const open = new Set(th.open);
  const rev = v.revision != null ? `<span class="ca-rev" data-rev="${v.revision}">${esc(fill(W.revision, { n: v.revision }))}</span>` : '';
  const before = v.before ? ` data-before="1"` : '';
  const inner = () => (e.object ? drawNode(nodeOf(e.object, ctx), v.key, open, relation) : '');
  const tag = `data-entry="${esc(v.key)}"`;
  switch (v.kind) {
    case 'say':
      if (!e.object) return `<p class="ca-say" ${tag}${before}>${esc(v.words)}</p>`;
      return `<div class="ca-entry" ${tag}${before}>${disclose(v.key, `<span class="ca-prose">${esc(v.words)}</span>${icon(GL.onward, 'wb-i-xs ca-chev')}`, v.open ? inner() : '', v.open, 'ca-say-d')}</div>`;
    case 'did':
      return `<div class="ca-entry" ${tag}${before}>${disclose(v.key, `${icon(GL.onward, 'wb-i-xs ca-chev')}<span class="ca-line">${esc(v.words)}</span>${rev}`, v.open ? inner() : '', v.open, 'ca-did')}</div>`;
    case 'group': {
      const list = sourceAt(D, e.members.from);
      const members = v.open ? list.map((/** @type {any} */ m, /** @type {number} */ i) => {
        const o = { kind: e.members.kind, from: `${e.members.from}/${i}` }, k = `${v.key}/m${i}`;
        const words = fill(e.members.line, { ...factsOf(o, ctx), index: i + 1 });
        return disclose(k, `${icon(GL.onward, 'wb-i-xs ca-chev')}<span class="ca-line">${esc(words)}</span>`, open.has(k) ? drawNode(nodeOf(o, { ...ctx, key: k }), k, open, relation) : '', open.has(k), 'ca-did');
      }).join('') : '';
      return `<div class="ca-entry" ${tag}${before}>${disclose(v.key, `${icon(GL.onward, 'wb-i-xs ca-chev')}<span class="ca-line">${esc(v.words)}</span><span class="ca-count">${list.length}</span>`, members, v.open, 'ca-did ca-group')}</div>`;
    }
    case 'difficulty':
      return `<div class="ca-difficulty" ${tag}${before}><p class="ca-say">${icon(GL.finding, 'wb-i-xs')}<span>${esc(v.words)}</span></p>${e.object ? disclose(v.key, `${icon(GL.onward, 'wb-i-xs ca-chev')}<span class="ca-line">${esc(W.attempts)}</span>`, v.open ? inner() : '', v.open, 'ca-did') : ''}</div>`;
    case 'pending':
      return `<div class="ca-pending" ${tag}><span class="wb-pulse wb-busy" aria-hidden="true"></span><span>${esc(v.words)}</span><small>${esc(fill(W.pendingLast, { last: e.last }))}</small></div>`;
    case 'decision': {
      const cmd = { reply: { text: e.approve.send.text, reply: `${conv.id}#${e.approve.send.reply}` } };
      return `<div class="ca-decision" ${tag}><p class="ca-say">${esc(v.words)}</p><p class="ca-consequence">${icon(GL.info, 'wb-i-xs')}<span>${esc(e.consequence)}</span></p><div class="ca-decide">${btn(`approve:${v.key}`, cmd, `${icon(GL.check, 'wb-i-xs')}<span>${esc(e.approve.word)}</span><span class="ca-rev">${esc(e.approve.revision)}</span>`, 'wb-btn wb-btn-accent wb-btn-sm', '', answered)}<span class="ca-quiet">${esc(answered ? W.answered : W.approveOr)}</span></div></div>`;
    }
    case 'done':
      return `<div class="ca-done" ${tag}>${v.words ? `<p class="ca-say">${esc(v.words)}</p>` : ''}${(v.rows ?? []).map((/** @type {any} */ r) => `<p class="ca-done-row">${icon(/** @type {string} */ (DONE.find(([k]) => k === r.k)?.[1]), 'wb-i-xs')}<b>${esc(W.done[r.k])}</b><span>${esc(r.text)}</span></p>`).join('')}</div>`;
    case 'show':
      return `<div class="ca-show" ${tag}>${drawNode(nodeOf(e.object, ctx), v.key, open, relation)}</div>`;
    case 'ack':
      return `<div class="ca-ack" ${tag}><p class="ca-say">${esc(v.words)}</p></div>`;
    case 'steer':
      return `<div class="ca-steer" ${tag}><span class="wb-bubble">${esc(v.words)}</span><small>${icon(e.acked != null ? GL.check : GL.clock, 'wb-i-xs')}${esc(e.acked != null ? fill(W.steerTaken, { s: Math.floor(e.acked) }) : W.steerWaiting)}</small></div>`;
    default:
      return '';
  }
}

/** The live line under the turn. @param {any} D @param {any} t @param {any} tv */
function liveHtml(D, t, tv) {
  const W = D.surface.thread, L = tv.live;
  const rec = tv.recovered ? `<span class="ca-recovered">${icon(GL.recovered, 'wb-i-xs')}${esc(fill(W.recovered, { n: tv.recovered }))}</span>` : '';
  if (L.state === 'lost') return `<div class="ca-live is-lost"><span class="ca-status" role="status">${icon(GL.lost, 'wb-i-xs')}${esc(W.lost)}</span><span class="ca-secs" aria-hidden="true">${esc(fill(W.lostFor, { s: L.seconds }))}</span></div>`;
  if (L.state === 'working') return `<div class="ca-live"><span class="wb-pulse wb-busy" aria-hidden="true"></span><span class="ca-status" role="status">${esc(L.text ?? W.working)}</span><span class="ca-secs" aria-hidden="true">${esc(fill(W.elapsed, { s: L.seconds }))}</span>${rec}</div>`;
  if (L.state === 'stopping') return `<div class="ca-live"><span class="wb-pulse" aria-hidden="true"></span><span class="ca-status" role="status">${esc(W.stopping)}</span><span class="ca-secs" aria-hidden="true">${esc(fill(W.elapsed, { s: L.seconds }))}</span></div>`;
  if (L.state === 'stopped') return `<div class="ca-live is-stopped"><span class="ca-status" role="status">${icon(GL.stopped, 'wb-i-xs')}${esc(fill(W.stopped, { s: L.seconds }))}</span>${btn('act:resume', { resume: true }, `${icon(GL.resume, 'wb-i-xs')}<span>${esc(W.resume)}</span>`, 'wb-btn wb-btn-ghost wb-btn-sm')}</div>`;
  if (L.state === 'ended') return `<div class="ca-live is-stopped"><span class="ca-status">${icon(GL.stopped, 'wb-i-xs')}${esc(fill(W.stopped, { s: L.seconds }))}</span></div>`;
  return `<div class="ca-live is-done"><span class="ca-status">${esc(fill(W.worked, { s: L.seconds }))}</span>${rec}</div>`;
}

/** The rail: the Workbench's destinations, as it draws them. @param {any} D */
function rail(D) {
  const R = D.surface.rail;
  const link = (/** @type {string} */ g, /** @type {string} */ w, current = false) => `<a class="wb-rail-btn" href="#" aria-label="${esc(w)}" data-tip="${esc(w)}"${current ? ' aria-current="page"' : ''}>${icon(g, '')}</a>`;
  return `<nav class="wb-rail" aria-label="${esc(R.label)}"><a class="wb-rail-brand" href="#" aria-label="${esc(R.brand)}">${icon(GL.brand, '')}</a><span class="wb-rail-div" aria-hidden="true"></span>${R.items.map((/** @type {any} */ x) => link(x.glyph, x.word, !!x.current)).join('')}<span class="wb-rail-sep"></span></nav>`;
}

/** A conversation's menu: moving it into a project or out of one, or making a new project for it. @param {any} D @param {any} V @param {any} x the row @param {string | null} project the project it is in */
function convMenu(D, V, x, project) {
  const W = D.surface.side, key = `conv:${x.id}`, on = V.menu === key;
  const items = V.projects.map((/** @type {any} */ p) => (p.id === project
    ? `<span class="wb-mi wb-mi-current wb-pc-${esc(p.color)}">${icon(GL.current, 'wb-i-sm wb-proj-sw')}<span class="wb-mi-text">${esc(p.name)}<small>${esc(W.current)}</small></span><span class="wb-mi-end">${icon(GL.check, 'wb-i-sm wb-mi-check')}</span></span>`
    : btn(`move:${x.id}:${p.id}`, { move: { thread: x.id, project: p.id } }, `${icon(GL.folder, 'wb-i-sm wb-proj-sw')}<span class="wb-mi-text">${esc(p.name)}</span>`, `wb-mi wb-pc-${p.color}`)));
  const name = project ? V.projects.find((/** @type {any} */ p) => p.id === project)?.name ?? '' : '';
  const pop = on ? `<div class="wb-pop ca-conv-pop" role="menu"><p class="wb-mlabel">${icon(GL.move, 'wb-i-xs')} ${esc(W.move)}</p>${items.join('')}${project ? btn(`move:${x.id}:none`, { move: { thread: x.id, project: 'none' } }, `${icon(GL.remove, 'wb-i-sm')}<span class="wb-mi-text">${esc(fill(W.remove, { project: name }))}</span>`, 'wb-mi') : ''}<div class="wb-msep" role="separator"></div>${btn('act:new-project-menu', { newProject: true }, `${icon(GL.newProject, 'wb-i-sm')}<span class="wb-mi-text">${esc(W.newProject)}</span>`, 'wb-mi')}</div>` : '';
  return `<div class="wb-menu wb-conv-menu ca-menu${on ? ' is-open' : ''}">${btn(`menu:${key}`, { menu: key }, icon(GL.dots, 'wb-i-sm'), 'wb-more', fill(W.options, { title: x.title }))}${pop}</div>`;
}

/** One conversation in the sidebar: its link, whether it's still working, and its menu. @param {any} D @param {any} V @param {any} x @param {string | null} project */
const convRow = (D, V, x, project) => `<div class="wb-conv${x.current ? ' wb-current' : ''}">${btn(`thread:${x.id}`, { thread: x.id }, `<span class="wb-conv-title">${esc(x.title)}</span>${x.working ? `<span class="wb-conv-state wb-st-running" role="img" aria-label="${esc(D.surface.side.working)}"></span>` : ''}`, 'wb-conv-link ca-conv-link')}${convMenu(D, V, x, project)}</div>`;

/** The form that names a new project. @param {any} D @param {string} name */
function namingForm(D, name) {
  const W = D.surface.side;
  return `<form class="ca-proj-new" data-t="form:project" onsubmit="return false"><label class="wb-mlabel" for="ca-proj-name">${icon(GL.newProject, 'wb-i-xs')} ${esc(W.newProject)}</label><input class="wb-minput" id="ca-proj-name" data-t="input:project" data-form="project" value="${esc(name)}" placeholder="${esc(W.namePlaceholder)}" maxlength="60" autocomplete="off"><div class="ca-proj-new-bar">${btn('act:cancel-project', { menu: 'project-new' }, esc(W.cancel), 'wb-btn wb-btn-quiet wb-btn-sm')}${btn('act:create-project', { create: 'project' }, `${icon(GL.create, 'wb-i-xs')}<span>${esc(W.create)}</span>`, 'wb-btn wb-btn-accent wb-btn-sm', '', !name.trim())}</div></form>`;
}

/** The sidebar: a new conversation, the projects with their conversations, and every other conversation, the ones still working marked. @param {any} D @param {any} V */
function sidebar(D, V) {
  const W = D.surface.side;
  const projects = V.projects.map((/** @type {any} */ p) => `<div class="wb-proj wb-pc-${esc(p.color)}${p.current ? ' wb-current' : ''}"><details class="wb-proj-fold"${p.current || p.holds ? ' open' : ''}><summary class="wb-proj-toggle" aria-label="${esc(fill(W.showProject, { project: p.name }))}">${icon(GL.folder, 'wb-i-sm wb-fold')}${icon(GL.onward, 'wb-i-sm wb-chev')}</summary><div class="wb-proj-list">${p.threads.length ? p.threads.map((/** @type {any} */ x) => convRow(D, V, x, p.id)).join('') : `<p class="wb-proj-empty">${esc(W.emptyProject)}</p>`}</div></details>${btn(`project:${p.id}`, { project: p.id }, `<span>${esc(p.name)}</span>`, 'wb-proj-link ca-proj-link', '', false).replace('<button ', p.current ? '<button aria-current="page" ' : '<button ')}<span class="wb-proj-count"><span aria-hidden="true">${p.count}</span><span class="visually-hidden">${esc(fill(W.count, { n: p.count }))}</span></span></div>`).join('');
  const projectsBody = `${projects || (V.naming == null ? `<p class="wb-proj-empty">${esc(W.noProjects)}</p>` : '')}${V.naming != null ? namingForm(D, V.naming) : ''}`;
  const rows = V.threads.map((/** @type {any} */ x) => convRow(D, V, x, null)).join('');
  const sec = (/** @type {string} */ key, /** @type {string} */ label, /** @type {string} */ body, extra = '') => `<div class="wb-sec ca-sec" data-sec="${key}"><div class="wb-sec-head"><span class="wb-sec-toggle">${esc(label)}</span></div>${extra}<div class="wb-sec-body">${body}</div></div>`;
  return `<aside class="wb-side" id="wb-side" aria-label="${esc(W.label)}"><div class="wb-side-inner"><div class="wb-side-head"><span class="wb-side-brand">${icon(GL.brand, '')}<span>${esc(D.surface.brand)}</span></span><span class="wb-side-tag">${esc(D.surface.tag)}</span><span class="wb-grow"></span>${btn('side:close', { menu: 'side' }, icon(GL.close, 'wb-i-sm'), 'wb-icon-btn wb-sm wb-only-phone', W.close)}</div><div class="wb-side-actions">${btn('act:fresh', { fresh: true }, `${icon(GL.fresh, 'wb-i-sm')}<span>${esc(W.fresh)}</span>`, 'wb-side-row wb-new')}</div><nav class="wb-side-scroll" aria-label="${esc(W.conversations)}">${sec('projects', W.projects, projectsBody, btn('act:new-project', { newProject: true }, icon(GL.add, 'wb-i-sm'), 'wb-sec-add', W.newProject))}${sec('conversations', W.conversations, rows || `<p class="wb-proj-empty">${esc(W.none)}</p>`)}</nav></div></aside>`;
}

/**
 * A project's page: what it is, the repository read in it, the circuit group read from it and how much of it by rule, and its
 * conversations; its composer starts a conversation in it. @param {any} D @param {any} V
 */
function projectPage(D, V) {
  const W = D.surface.projects, P = V.page, R = P.repo ? D.repos[P.repo] : null;
  const reading = R && P.revision != null ? R.readings[P.revision] : null;
  const stack = R ? R.stack.map((/** @type {any} */ x) => `<span class="wb-mchip">${esc(x.word)}</span>`).join('') : '';
  const source = R
    ? `<div class="ca-proj-src">${icon(GL.zip, 'wb-i-sm')}<div><b>${esc(R.zip.split('/').pop())}</b><small>${esc(fill(W.sourceSub, { files: Object.keys(R.files).length, kb: Math.round(R.bytes / 102.4) / 10, programs: R.programs.length }))}</small></div><span class="wb-grow"></span><span class="ca-proj-stack">${stack}</span></div>`
    : `<div class="wb-empty ca-proj-none">${icon(GL.noSource, 'wb-i-sm')}<p><b>${esc(W.noSource)}</b><span>${esc(W.noSourceText)}</span></p></div>`;
  const profiles = reading ? reading.profiles.map((/** @type {any} */ x) => `<span class="ca-guide" tabindex="0">${icon(x.glyph, 'wb-i-sm')}<span class="ca-guide-pop" role="tooltip"><b>${esc(fill(W.profile, x))}</b>${esc(fill(W.profileSub, x))}</span></span>`).join('') : '';
  const group = reading
    ? `<div class="wb-section-h"><h2>${esc(W.group)}</h2><span class="ca-guides">${profiles}</span><span class="wb-muted">${esc(fill(W.groupSub, { n: P.revision, rule: reading.byRule, total: reading.total, percent: reading.percent }))}</span></div><div class="ca-bp ca-group-wrap ca-proj-group">${groupSvg({ D }, R, P.revision)}</div>`
    : R ? `<div class="wb-section-h"><h2>${esc(W.group)}</h2></div><p class="ca-quiet">${esc(W.reading)}</p>` : '';
  const convs = P.conversations.length
    ? `<div class="wb-conv-list">${P.conversations.map((/** @type {any} */ x) => btn(`page-thread:${x.id}`, { thread: x.id }, `${icon(GL.chat, 'wb-i-sm')}<span class="ca-conv-item-t">${esc(x.title)}</span>${x.working ? `<span class="wb-conv-state wb-st-running" role="img" aria-label="${esc(D.surface.side.working)}"></span>` : ''}${icon(GL.arrowRight, 'wb-i-xs')}`, 'wb-conv-item ca-conv-item')).join('')}</div>`
    : `<div class="wb-empty ca-proj-none">${icon(GL.empty, 'wb-i-sm')}<p><b>${esc(W.empty)}</b><span>${esc(W.emptyText)}</span></p></div>`;
  return `<div class="wb-page ca-proj-page"><div class="wb-page-head"><div class="wb-proj-hero wb-pc-${esc(P.color)}"><span class="wb-pc-ico">${icon(GL.folder, '')}</span><div><h1>${esc(P.name)}</h1><p class="wb-sub">${esc(fill(P.conversations.length === 1 ? W.one : W.many, { n: P.conversations.length }))}${R ? ` · ${esc(R.title)}` : ''}</p></div></div></div><div class="wb-section-h"><h2>${esc(W.source)}</h2></div>${source}${group}<div class="wb-section-h"><h2>${esc(W.conversations)}</h2></div>${convs}</div>`;
}

/** The composer's + menu: a file to attach, an example, and the settings it already holds. @param {any} D */
function plusMenu(D) {
  const W = D.surface.composer;
  const files = Object.values(D.conversations).flatMap((/** @type {any} */ c) => c.files ?? []);
  const examples = D.story.examples.map((/** @type {any} */ x) => { const [c, r] = x.reply.split('#'); return { ...x, text: exampleOf(D, D.conversations[c].replies.find((/** @type {any} */ y) => y.id === r)) }; });
  return `<div class="wb-pop wb-pop-wide ca-pop" role="menu"><p class="wb-mlabel">${esc(W.attach)}</p>${files.map((/** @type {any} */ f) => btn(`attach:${f.id}`, { attach: f.id }, `${icon(GL.clip, 'wb-i-sm')}<span class="wb-mi-text">${esc(f.name)}<small>${esc(f.about)}</small></span>`, 'wb-mi')).join('')}<label class="wb-mi ca-local">${icon(GL.local, 'wb-i-sm')}<span class="wb-mi-text">${esc(W.local)}<small>${esc(W.localSub)}</small></span><input type="file" data-t="input:file" accept="${esc(W.accept)}" hidden></label><div class="wb-msep" role="separator"></div><p class="wb-mlabel">${esc(W.examples)}</p>${examples.map((/** @type {any} */ x) => btn(`example:${x.reply}`, { example: x.reply }, `${icon(x.glyph, 'wb-i-sm')}<span class="wb-mi-text">${esc(x.word)}<small>${esc(x.text)}</small></span>`, 'wb-mi')).join('')}<div class="wb-msep" role="separator"></div><p class="wb-mlabel">${esc(W.settings)}</p>${W.settingsRows.map((/** @type {any} */ r) => `<div class="wb-mi ca-setting">${icon(r.glyph, 'wb-i-sm')}<span class="wb-mi-text">${esc(r.word)}<small>${esc(r.value)}</small></span></div>`).join('')}</div>`;
}

/** The dock: the way back to the latest, what's queued, and the composer. @param {any} D @param {any} V */
function dock(D, V) {
  const W = D.surface.composer, T = D.surface.thread, C = V.composer;
  const latest = V.latest ? btn('act:latest', { latest: true }, `${icon(GL.opened, 'wb-i-xs')}<span>${esc(T.latest)}</span>`, 'wb-btn wb-btn-ghost wb-btn-sm ca-latest') : '';
  const queue = V.queue.length ? `<div class="ca-queue" aria-label="${esc(T.queued)}">${V.queue.map((/** @type {any} */ q, /** @type {number} */ i) => `<div class="ca-queued">${icon(GL.unfolded, 'wb-i-xs')}<span><b>${esc(q.unfolded ? T.unfolded : T.queued)}</b> ${esc(q.text)}</span>${btn(`unqueue:${i}`, { unqueue: i }, icon(GL.close, 'wb-i-xs'), 'wb-icon-btn wb-sm', T.unqueue)}</div>`).join('')}</div>` : '';
  const attach = C.attach ? `<div class="ca-attached"><span class="wb-mchip">${icon(GL.attach, 'wb-i-xs')}${esc(C.attach)}</span>${btn('act:detach', { detach: true }, icon(GL.close, 'wb-i-xs'), 'wb-icon-btn wb-sm', W.detach)}</div>` : '';
  const menu = `<div class="wb-menu ca-menu${V.menu === 'plus' ? ' is-open' : ''}">${btn('act:plus', { menu: 'plus' }, icon(GL.add, 'wb-i-sm'), 'wb-round', W.add)}${V.menu === 'plus' ? plusMenu(D) : ''}</div>`;
  const chip = `<span class="wb-chip-btn wb-net-chip wb-state-${V.link === 'live' ? 'ok' : 'unavailable'}" title="${esc(W.chipTitle)}"><span class="wb-dot" aria-hidden="true"></span><b>${esc(D.surface.tag)}</b><span class="wb-chip-lbl">${esc(V.link === 'live' ? W.chipState : W.chipLost)}</span></span>`;
  const stop = C.stoppable ? btn('act:stop', { stop: true }, `${icon(GL.stop, 'wb-i-xs')}<span>${esc(W.stop)}</span>`, 'wb-btn wb-btn-quiet wb-btn-sm') : '';
  const queueBtn = C.busy && C.canSend ? btn('act:queue', { send: 'queue' }, `${icon(GL.queue, 'wb-i-xs')}<span>${esc(W.queue)}</span>`, 'wb-btn wb-btn-quiet wb-btn-sm', W.queueTitle) : '';
  const sendLabel = C.busy ? W.steer : W.send;
  const hello = V.empty ? `<div class="ca-hello"><h2>${esc(T.hello)}</h2></div>` : '';
  const hint = V.empty ? `<div class="ca-hint">${btn(`example:${D.story.examples[0].reply}`, { example: D.story.examples[0].reply }, esc(T.example), 'wb-btn wb-btn-quiet wb-btn-sm')}</div>` : '';
  return `<div class="wb-dock">${hello}${latest}${queue}<form class="wb-composer ca-composer" data-t="form:prompt" onsubmit="return false">${attach}<label class="visually-hidden" for="ca-prompt">${esc(W.label)}</label><textarea class="wb-cmp-input" id="ca-prompt" data-t="input:prompt" data-form="prompt" rows="1" placeholder="${esc(C.busy ? W.placeholderBusy : V.page ? fill(W.placeholderProject, { project: V.page.name }) : W.placeholder)}">${esc(C.draft)}</textarea><div class="wb-cmp-bar">${menu}${chip}<span class="wb-grow"></span>${stop}${queueBtn}${btn('act:send', { send: 'steer' }, icon(GL.arrowUp, 'wb-i-sm'), 'wb-send', sendLabel, !C.canSend)}</div></form>${hint}<p class="wb-dock-note">${icon(GL.shield, 'wb-i-xs')}<span>${esc(W.note)}</span></p></div>`;
}

/** The project the open conversation is in, as a crumb before its title (none on the project's own page). @param {any} D @param {any} S @param {any} V */
function projectCrumb(D, S, V) {
  const th = threadOf(S), p = !V.page && th.project ? S.projects.find((/** @type {any} */ x) => x.id === th.project) : null;
  return p ? `${btn(`crumb:${p.id}`, { project: p.id }, `${icon(GL.folder, 'wb-i-sm')}<span>${esc(p.name)}</span>`, `wb-crumb ca-crumb wb-pc-${p.color}`)}<span class="wb-crumb-sep" aria-hidden="true">/</span>` : '';
}

/** The screen. @param {any} S @param {any} D */
export function view(S, D) {
  const V = viewOf(S, D), th = threadOf(S), W = D.surface;
  const turns = V.turns.map((/** @type {any} */ tv, /** @type {number} */ i) => {
    const t = th.turns[i], busy = tv.live.state === 'working' || tv.live.state === 'stopping' || tv.live.state === 'lost';
    const entries = tv.entries.map((/** @type {any} */ v) => entryHtml(S, D, th, t, v, tv.answered)).join('');
    return `<article class="wb-turn" id="turn-${esc(tv.id)}" data-t="turn:${esc(tv.id)}" data-wb-turn="${esc(tv.id)}"><div class="wb-msg-user"><div class="wb-bubble">${esc(tv.text)}</div>${tv.attach ? `<div class="wb-meta-chips"><span class="wb-mchip">${icon(GL.clip, 'wb-i-xs')}${esc(tv.attach)}</span></div>` : ''}</div><div class="wb-msg-net"><div class="wb-net-ava" aria-hidden="true">${String(miniEmblem(busy))}</div><div class="wb-net-body"><div class="wb-msg-head"><b>${esc(W.agent)}</b></div><div class="ca-entries">${entries}</div>${liveHtml(D, t, tv)}</div></div></article>`;
  }).join('');
  const top = `<header class="wb-top"><div class="wb-tb-left">${btn('side:open', { menu: 'side' }, icon(GL.menu, ''), 'wb-icon-btn wb-only-phone', W.top.openNav)}<span class="wb-page-title">${icon(GL.product, 'wb-i-sm')}<span>${esc(W.product)}</span></span><span class="wb-crumb-sep" aria-hidden="true">/</span>${projectCrumb(D, S, V)}<h1 class="wb-tb-title"><span class="wb-t">${esc(V.title)}</span></h1>${V.empty ? '' : btn('act:export', { export: true }, icon(GL.download, 'wb-i-xs'), 'wb-icon-btn wb-sm', W.top.export)}</div><div class="wb-tb-right"><span class="wb-pill wb-pill-quiet">${esc(W.simulation)}</span>${btn('top:agent', { repair: { open: 'toggle' } }, `${icon(GL.open, 'wb-i-sm')}<span>${esc(D.repair.words.open)}</span>`, `wb-btn wb-btn-sm ${S.repair?.open ? 'wb-btn-accent' : 'wb-btn-quiet'}`, D.repair.words.panel)}${btn('act:fresh-top', { fresh: true }, icon(GL.compose, ''), 'wb-icon-btn', W.side.fresh)}</div></header>`;
  const away = V.away ? `<section class="ca-away" aria-label="${esc(V.away.title)}"><div class="ca-away-bar">${btn('act:back', { back: true }, `${icon(GL.onward, 'wb-i-xs ca-back')}<span>${esc(W.away.back)}</span>`, 'wb-btn wb-btn-ghost wb-btn-sm')}<b>${esc(V.away.title)}</b></div><iframe class="ca-frame" title="${esc(V.away.title)}" src="${esc(S.away.href)}"></iframe></section>` : '';
  const agent = agentHtml(S, D);
  return `<div class="wb-app ca-app${S.menu === 'side' ? ' wb-drawer-open' : ''}${agent ? ' ca-has-agent' : ''}" id="wb-app">${rail(D)}${sidebar(D, V)}${S.menu === 'side' ? btn('side:scrim', { menu: 'side' }, '', 'wb-scrim ca-scrim', W.side.close) : ''}<div class="wb-main${V.empty ? ' ca-empty' : ''}" data-wb-route="conversation" data-link="${V.link}"><div class="wb-ambient" aria-hidden="true"><div class="wb-orb"></div></div>${top}<div class="wb-view" id="wb-view" tabindex="-1"${V.away ? ' inert' : ''}>${V.page ? projectPage(D, V) : `<div class="wb-thread" data-t="thread">${turns}</div>`}</div>${V.away ? '' : dock(D, V)}${away}</div>${agent}</div>`;
}

// ------------------------------------------------------------------ what a rendered screen shows

/**
 * The facts a rendered screen shows, measured on its markup, as the observation tests measure them: the turns and occurrences drawn, how
 * many disclosures are open, the live line, whether the way back to the latest is offered, what's queued, the draft, the connection, the
 * destination open over the conversation, the conversations working in the background, and the revisions the open lines show.
 * @param {string} html
 */
export function observe(html) {
  const text = (/** @type {string} */ s) => s.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
  const lives = [...html.matchAll(/<div class="ca-live[^"]*">([\s\S]*?)<\/div>/g)];
  const draft = /<textarea[^>]*data-form="prompt"[^>]*>([\s\S]*?)<\/textarea>/.exec(html);
  const away = /<section class="ca-away" aria-label="([^"]*)"/.exec(html);
  return {
    turns: (html.match(/<article class="wb-turn"/g) ?? []).length,
    entries: (html.match(/ data-entry="/g) ?? []).length,
    open: (html.match(/<details class="ca-d[^"]*"[^>]*\sopen[\s>]/g) ?? []).length,
    live: lives.length ? text(lives[lives.length - 1][1]) : '',
    latest: html.includes('data-t="act:latest"'),
    queued: (html.match(/data-t="unqueue:/g) ?? []).length,
    draft: draft ? text(draft[1]) : '',
    link: /data-link="([a-z]+)"/.exec(html)?.[1] ?? '',
    away: away ? text(away[1]) : null,
    working: (html.match(/wb-conv-state wb-st-running/g) ?? []).length,
    revisions: [...html.matchAll(/<details class="ca-d[^"]*"[^>]*\sopen><summary[^>]*>(?:(?!<\/summary>)[\s\S])*?<span class="ca-rev" data-rev="(\d+)"/g)].map((m) => Number(m[1])),
  };
}
