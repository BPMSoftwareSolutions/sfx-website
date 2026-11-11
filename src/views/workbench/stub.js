// @ts-check
/**
 * FOUNDATION STUB of the workbench's views (docs/workbench-plan.md): unstyled and class-free, but with every
 * form, field and link the real views must keep. Agent B (workbench UI) replaces the page modules
 * (src/views/pages/workbench-*.js) with the designed views and removes this file.
 *
 * Form conventions (the engine's crawl finds forms by them, so the real views keep them exactly):
 *   - every post: method="post", the action below, data-intent="<intent>", hidden _token and intent fields;
 *   - a turn's approve, cancel and restore forms: also data-turn="<turnId>" and a hidden turn field;
 *   - one move form per target: data-project="<project id|none>" and a hidden project field;
 *   - pin and archive: a hidden pinned or archived field ("true" or "false"), on the conversation's path;
 *   - delete: only with ?confirm=delete, a hidden confirm field "delete";
 *   - the objective composer: a textarea named objective; on a project page also a hidden project field;
 *   - a notice's Undo: data-undo, posting the undo intent with its field (move: project, pin: pinned,
 *     archive: archived).
 * ctx.data: contracts/workbench/view.schema.json; ctx.viewer: contracts/identity/view.schema.json viewer.
 */
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { workbenchPaths } from '../../lib/workbench-paths.js';
import { endpoints } from '../../policy/endpoints.js';
import { workbenchCopy, workbenchProjects } from '../../content/workbench.js';

const paths = workbenchPaths(endpoints.adminWorkbench);
const t = workbenchCopy;

/** @param {string | null} id */
const projectName = (id) => workbenchProjects.find((p) => p.id === id)?.name ?? '';

/** @param {string} name @param {string} value */
const hidden = (name, value) => html`<input type="hidden" name="${name}" value="${value}">`;

/** The field an undo intent posts. @param {string} intent */
const UNDO_FIELD = (intent) => (intent === 'move' ? 'project' : intent === 'pin' ? 'pinned' : 'archived');

/**
 * @param {any} d ctx.data
 * @param {string | undefined} conversationPath where the notice's undo posts
 */
function notice(d, conversationPath) {
  if (!d.notice) return '';
  const words = String(t.notices[d.notice.code] ?? d.notice.code).replace('{project}', d.notice.project ?? '');
  const undo = d.notice.undo && conversationPath
    ? html`<form method="post" action="${conversationPath}" data-intent="${d.notice.undo.intent}" data-undo>${hidden('_token', d.token)}${hidden('intent', d.notice.undo.intent)}${hidden(UNDO_FIELD(d.notice.undo.intent), d.notice.undo.value)}<button type="submit">Undo</button></form>`
    : '';
  return html`<p role="status">${words}</p>${undo}`;
}

/** @param {any} s a conversation summary */
const summaryLink = (s) => html`<li><a href="${paths.conversation(s.id)}">${s.title}</a>${s.attention ? html` (${s.attention})` : ''}</li>`;

/** @param {any} d */
function nav(d) {
  const n = d.nav;
  return html`<nav aria-label="Workbench">
    <p><a href="${paths.home()}">${t.ui.brand}</a> · <a href="${paths.projects()}">Projects</a> · <a href="${paths.capabilities()}">Capability groups</a> · <a href="${paths.network()}">OV3 network</a> · <a href="${paths.archived()}">Archived (${n.archivedCount})</a> · OV3: ${d.network.state}</p>
    ${n.pinned.length ? html`<h2>Pinned</h2><ul>${n.pinned.map(summaryLink)}</ul>` : ''}
    <h2>Projects</h2>
    <ul>${n.projects.map((/** @type {any} */ p) => html`<li><a href="${paths.project(p.id)}">${p.name}</a> (${p.count})<ul>${p.conversations.map(summaryLink)}</ul></li>`)}</ul>
    ${n.groups.map((/** @type {any} */ g) => html`<h2>${g.key}</h2><ul>${g.conversations.map(summaryLink)}</ul>`)}
  </nav>`;
}

/** @param {import('../layout.js').PageContext} ctx */
function account(ctx) {
  const v = ctx.viewer;
  if (!v) return '';
  return html`<div>${v.name}${v.signOut ? html` <form method="post" action="${v.signOut.action}">${hidden('_token', v.signOut.token)}<button type="submit">Sign out</button></form>` : ''}</div>`;
}

/**
 * The objective composer.
 * @param {any} d @param {string} action @param {string | undefined} project
 */
function composer(d, action, project) {
  const c = d.composer;
  return html`<form method="post" action="${action}" data-intent="objective">
    ${hidden('_token', d.token)}${hidden('intent', 'objective')}${project ? hidden('project', project) : ''}
    <label>Objective <textarea name="objective" maxlength="${c.maxChars}" required>${c.objective ?? ''}</textarea></label>
    ${c.error ? html`<p role="alert">${c.error}</p>` : ''}
    <button type="submit">Send</button>
    ${d.run && !d.run.canRun ? html`<p>${d.run.reason}</p>` : ''}
  </form>`;
}

/**
 * A turn-scoped post: approve, cancel or restore.
 * @param {any} d @param {string} action @param {'approve'|'cancel'|'restore'} intent @param {string} turnId @param {string} label
 */
const turnForm = (d, action, intent, turnId, label) => html`<form method="post" action="${action}" data-intent="${intent}" data-turn="${turnId}">${hidden('_token', d.token)}${hidden('intent', intent)}${hidden('turn', turnId)}<button type="submit">${label}</button></form>`;

/** @param {any} d @param {any} turn @param {string} action */
function turnView(d, turn, action) {
  const r = turn.result;
  return html`<article id="turn-${turn.turnId}">
    <p>${turn.objective}</p>
    <p>Phase: ${turn.phase}${turn.runId ? html` · Run ${turn.runId}` : ''}${turn.live?.runState ? html` · ${turn.live.runState}` : ''}${turn.live?.unavailable ? ' · status unavailable' : ''}${turn.refusal ? html` · refused ${turn.refusal.status} ${turn.refusal.code ?? ''}` : ''}${turn.uncertain ? html` · uncertain (${turn.uncertain.reason})` : ''}</p>
    ${turn.latest && turn.phase === 'ready'
      ? html`${d.run.canRun ? turnForm(d, action, 'approve', turn.turnId, 'Approve and run') : ''}${turnForm(d, action, 'cancel', turn.turnId, 'Cancel')}`
      : ''}
    ${turn.latest && turn.phase === 'cancelled' ? turnForm(d, action, 'restore', turn.turnId, 'Review the workplan again') : ''}
    ${r ? html`<section>
      <p>Run ${r.runState}${r.output?.objectiveFulfillment ? html` · ${r.output.objectiveFulfillment}` : ''}${r.output?.disposition ? html` · ${r.output.disposition}` : ''}${r.digest ? html` · ${r.digest}` : ''}</p>
      ${r.output?.reply ? html`<p>${r.output.reply}</p>` : r.output?.summary ? html`<p>${r.output.summary}</p>` : ''}
      ${r.output?.steps?.length ? html`<ol>${r.output.steps.map((/** @type {any} */ s) => html`<li>${s.turn} ${s.action ?? ''} ${s.capability ?? ''} ${s.disposition ?? ''} ${s.status ?? ''}</li>`)}</ol>` : ''}
      ${r.failure ? html`<p>${r.failure.code ?? ''} ${r.failure.message ?? ''}</p>` : ''}
    </section>` : ''}
  </article>`;
}

/** The conversation's own menu: rename, move, pin, archive and a link to delete. @param {any} d */
function conversationMenu(d) {
  const c = d.conversation;
  const action = paths.conversation(c.id);
  const move = (/** @type {string} */ target, /** @type {string} */ label) => html`<form method="post" action="${action}" data-intent="move" data-project="${target}">${hidden('_token', d.token)}${hidden('intent', 'move')}${hidden('project', target)}<button type="submit">${label}</button></form>`;
  return html`<section aria-label="Conversation options">
    <form method="post" action="${action}" data-intent="rename">${hidden('_token', d.token)}${hidden('intent', 'rename')}<label>Title <input name="title" value="${c.title}" required></label><button type="submit">Rename</button></form>
    ${workbenchProjects.filter((p) => p.id !== c.projectId).map((p) => move(p.id, `Move to ${p.name}`))}
    ${c.projectId ? move('none', `Remove from ${projectName(c.projectId)}`) : ''}
    <form method="post" action="${action}" data-intent="pin">${hidden('_token', d.token)}${hidden('intent', 'pin')}${hidden('pinned', c.pinned ? 'false' : 'true')}<button type="submit">${c.pinned ? 'Unpin' : 'Pin'}</button></form>
    <form method="post" action="${action}" data-intent="archive">${hidden('_token', d.token)}${hidden('intent', 'archive')}${hidden('archived', c.archived ? 'false' : 'true')}<button type="submit">${c.archived ? 'Restore from archive' : 'Archive'}</button></form>
    <a href="${paths.withQuery(action, { confirm: 'delete' })}">Delete</a>
    ${d.confirmDelete ? html`<form method="post" action="${action}" data-intent="delete">${hidden('_token', d.token)}${hidden('intent', 'delete')}${hidden('confirm', 'delete')}<button type="submit">Delete this conversation</button></form>` : ''}
  </section>`;
}

/**
 * Render one workbench page.
 * @param {import('../layout.js').PageContext} ctx
 * @param {'home'|'conversation'|'project'|'projects'|'capabilities'|'network'|'archived'} kind
 */
export function stubPage(ctx, kind) {
  const d = /** @type {any} */ (ctx.data);
  /** @type {unknown} */
  let main = '';
  if (kind === 'home') main = html`<h1>${t.pages.home.title}</h1>${notice(d, undefined)}${composer(d, paths.home(), undefined)}`;
  if (kind === 'conversation') {
    const c = d.conversation;
    const action = paths.conversation(c.id);
    main = html`<h1>${c.title}</h1>
      ${c.projectId ? html`<p><a href="${paths.project(c.projectId)}">${projectName(c.projectId)}</a></p>` : ''}
      ${notice(d, action)}
      ${conversationMenu(d)}
      ${c.turns.map((/** @type {any} */ turn) => turnView(d, turn, action))}
      ${d.polling ? html`<p data-wb-poll="${paths.state(c.id)}" data-wb-poll-seconds="${d.pollSeconds}">Running…</p>` : ''}
      ${composer(d, action, undefined)}`;
  }
  if (kind === 'project') {
    main = html`<h1>${d.project.name}</h1>${notice(d, undefined)}${composer(d, paths.project(d.project.id), d.project.id)}
      <ul>${d.conversations.map(summaryLink)}</ul>`;
  }
  if (kind === 'projects') main = html`<h1>${t.pages.projects.title}</h1><p>${t.pages.projects.description}</p><ul>${d.nav.projects.map((/** @type {any} */ p) => html`<li><a href="${paths.project(p.id)}">${p.name}</a> (${p.count})</li>`)}</ul>`;
  if (kind === 'capabilities') main = html`<h1>${t.pages.capabilities.title}</h1><p>${t.pages.capabilities.description}</p>`;
  if (kind === 'network') {
    main = html`<h1>${t.pages.network.title}</h1>
      <p>${d.entry.capability} · ${d.entry.namespace} · ${d.entry.inputContract}</p>
      <p>Catalog: ${d.catalog.state}${d.catalog.capabilities !== undefined ? html` · ${d.catalog.capabilities} capabilities` : ''}</p>
      ${d.catalog.namespaces ? html`<ul>${d.catalog.namespaces.map((/** @type {any} */ n) => html`<li>${n.id}: ${n.count}</li>`)}</ul>` : ''}
      <h2>Recent runs</h2><ul>${d.recent.map(summaryLink)}</ul>`;
  }
  if (kind === 'archived') {
    main = html`<h1>${t.pages.archived.title}</h1>${notice(d, undefined)}
      <ul>${d.conversations.map((/** @type {any} */ s) => html`<li><a href="${paths.conversation(s.id)}">${s.title}</a>
        <form method="post" action="${paths.conversation(s.id)}" data-intent="archive">${hidden('_token', d.token)}${hidden('intent', 'archive')}${hidden('archived', 'false')}<button type="submit">Restore</button></form></li>`)}</ul>`;
  }
  return layout(ctx, {
    body: html`${nav(d)}${account(ctx)}<div>${main}</div>`,
    bare: true,
    noindex: true,
    styles: ['/css/workbench.css'],
    scripts: ['/js/workbench.js'],
  });
}
