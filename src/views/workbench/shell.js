// @ts-check
/**
 * The workbench's shell around every view (designs/agentic-workbench): the icon rail, the sidebar (Pinned,
 * Projects with their conversations, Conversations by day, the account menu), the top bar (breadcrumb, title
 * or page name, the OV3 pill), the post's notice as a toast (with Undo where the change can be undone), the
 * keyboard shortcuts dialog and the command palette. Everything works without a script: links, forms and
 * disclosures. public/js/workbench.js (contracts/ui/workbench-hooks.json) adds the keyboard, the palette, the
 * phone drawer, dragging conversations onto projects and live run state.
 *
 * The incident operations' seams (docs/incident-operations-plan.md 6.7, the incident track's ./incidents.js): the top
 * bar's incident pill (incidentPill: the viewer's own last read, never a live probe) and the command palette's operations
 * entries (operationsPalette), both from ctx.data.nav.operations; every workbench page links
 * /css/workbench-operations.css.
 *
 * ctx.data: contracts/workbench/view.schema.json (every view has token, nav, network, notice?);
 * ctx.viewer: contracts/identity/view.schema.json viewer.
 */
import { html, raw, cx } from '../../lib/html.js';
import { layout } from '../layout.js';
import { authorCopy, composeCopy, declareCopy, designsCopy, libraryCopy } from '../../content/workbench.js';
import { ui, notices, fill, conversationCount } from './copy.js';
import { icon, iconSprite } from './icons.js';
import { hidden, post, UNDO_FIELD } from './forms.js';
import { menu, conversationMenu, projectMenu, soonItem, paths } from './menus.js';
import { initials } from './format.js';
import { incidentPill, operationsPalette } from './incidents.js';
import { learningPalette, learningProject, studioFoldLabel, studioRows } from './learning-nav.js';

/** @typedef {import('../layout.js').PageContext} PageContext */
/**
 * Where a page is. entry: a Learning Studio page under its hosting project (./learning-nav.js), the sidebar entry
 * that is current; inside: the page sits inside that entry (a lesson inside its course), so the entry is its location.
 * @typedef {{kind: 'home'|'conversation'|'project'|'projects'|'capabilities'|'network'|'archived'|'compose'|'author'|'declare'|'library'|'designs', id?: string, entry?: string, inside?: boolean}} Where
 */

const CURRENT = raw(' aria-current="page"');

/** Keys as keycaps; the modifier says ⌘ on a Mac once the script runs. @param {...string} ks */
export const keys = (...ks) => html`<span class="wb-keys">${ks.map((k) => html`<kbd${k === ui.keys.ctrl ? html` data-wb-mod` : ''}>${k}</kbd>`)}</span>`;

/** What a sidebar row's attention dot says. @type {Record<string, string>} */
const ATTENTION = { ready: ui.side.needsApproval, admitting: ui.side.starting, running: ui.side.running };

/** Notice tones: a change made (ok), something to check (warn), something that failed (error). @type {Record<string, 'ok'|'warn'|'error'>} */
const TONE = {
  expired: 'warn', busy: 'warn', conflict: 'warn', 'limit-conversations': 'warn', 'limit-turns': 'warn', 'limit-admissions': 'warn',
  'needs-identity': 'warn', disabled: 'warn', ended: 'warn', refused: 'error', uncertain: 'warn', unavailable: 'error', 'not-found': 'error',
  'proposal-stale': 'warn', 'proposal-not-applicable': 'warn',
  // The capability drafts' notices (content/workbench-author notices): every refusal is something to check.
  stale: 'warn', 'limit-drafts': 'warn', 'limit-checks': 'warn', 'too-large': 'warn', 'not-json': 'warn', 'unsupported-grammar': 'warn',
  'outside-grammar': 'warn', 'check-too-large': 'warn', 'draft-unchanged': 'warn',
};
/** The capability drafts' own notice words, for a code the workbench's copy does not hold. @type {Record<string, string>} */
const AUTHOR_NOTICES = authorCopy.notices;
const TONE_ICON = { ok: 'check-circle', warn: 'info', error: 'alert' };
/**
 * The Capability Composer's notices of a change of meaning that Undo takes back (docs/capability-composer-plan.md 6.8:
 * "Delete removes with Undo"): its own page posts compose-undo at the candidate revision it shows (CD18).
 */
const COMPOSE_UNDO = new Set(['card-removed', 'unbound', 'card-placed', 'bound', 'card-repinned', 'card-repinned-unbound', 'revision-restored', 'proposal-meaning-applied']);
/** The composer's own words for the palette (content/workbench-compose frame). @type {any} */
const CF = composeCopy.frame;

/** @param {Where} where @param {...Where['kind']} kinds */
const at = (where, ...kinds) => kinds.includes(where.kind);

/* ------------------------------------------------------------------ rail */

/** @param {string} href @param {string} ic @param {string} label @param {boolean} current @param {unknown} [extra] */
const railLink = (href, ic, label, current, extra) =>
  html`<a class="wb-rail-btn" href="${href}" aria-label="${label}" data-tip="${label}"${current ? CURRENT : ''}>${icon(ic)}${extra ?? ''}</a>`;

/** @param {PageContext} ctx @param {any} d @param {Where} where @param {boolean} sideClosed the sidebar starts folded */
function rail(ctx, d, where, sideClosed) {
  const toggle = sideClosed ? ui.rail.openSidebar : ui.rail.closeSidebar;
  return html`<nav class="wb-rail" aria-label="${ui.rail.label}">
    <a class="wb-rail-brand" href="${paths.home()}" aria-label="${ui.rail.brand}" data-tip="${ui.brand}">${icon('brand')}</a>
    <button class="wb-rail-btn" type="button" aria-controls="wb-side" aria-expanded="${sideClosed ? 'false' : 'true'}" aria-label="${toggle}" data-tip="${toggle}" data-wb-side-toggle data-wb-open-label="${ui.rail.openSidebar}" data-wb-close-label="${ui.rail.closeSidebar}" hidden>${icon('sidebar')}</button>
    <span class="wb-rail-div" aria-hidden="true"></span>
    ${railLink(paths.home(), 'home', ui.rail.home, at(where, 'home', 'conversation'))}
    ${railLink(paths.projects(), 'folders', ui.rail.projects, at(where, 'projects', 'project'), html`<span class="wb-rail-soon" aria-hidden="true"></span>`)}
    ${railLink(paths.compose(), 'canvas', ui.rail.compose, at(where, 'compose'))}
    ${railLink(paths.author(), 'pencil', authorCopy.nav.rail, at(where, 'author'))}
    ${railLink(paths.declare(), 'braces', declareCopy.nav.rail, at(where, 'declare'))}
    ${railLink(paths.capabilities(), 'hexagons', ui.rail.capabilities, at(where, 'capabilities'), html`<span class="wb-rail-soon" aria-hidden="true"></span>`)}
    ${railLink(paths.network(), 'network', ui.rail.network, at(where, 'network'), html`<span class="${cx('wb-rail-dot', `wb-state-${d.network.state}`)}" aria-hidden="true"></span>`)}
    ${railLink(paths.libraryLogos(), 'product-mark', libraryCopy.nav.rail, at(where, 'library'))}
    ${railLink(paths.designs(), 'layout', designsCopy.nav.rail, at(where, 'designs'))}
    ${railLink(paths.archived(), 'archive', ui.rail.archived, at(where, 'archived'))}
    <span class="wb-rail-sep"></span>
    <button class="wb-rail-btn" type="button" aria-label="${ui.rail.keys}" data-tip="${ui.rail.keys}" data-wb-keys hidden>${icon('keyboard')}</button>
    ${accountMenu(ctx, 'rail')}
  </nav>`;
}

/* --------------------------------------------------------------- account */

/** @param {PageContext} ctx @param {'rail'|'side'} where */
function accountMenu(ctx, where) {
  const v = ctx.viewer;
  if (!v) return '';
  const sub = v.kind === 'identity' ? ui.account.identity : ui.account.basic;
  const avatar = html`<span class="wb-avatar" aria-hidden="true">${initials(v.name)}</span>`;
  const body = html`<div class="wb-pop-head">${avatar}<div><b>${v.name}</b><span>${sub}</span></div></div>
    ${soonItem('sliders', ui.account.settings)}
    <button class="wb-mi" type="button" data-wb-keys hidden>${icon('keyboard', 'wb-i-sm')}<span class="wb-mi-text">${ui.account.shortcuts}</span><span class="wb-mi-end">${keys(ui.keys.ctrl, '/')}</span></button>
    <a class="wb-mi" href="/">${icon('globe', 'wb-i-sm')}<span class="wb-mi-text">${ui.account.site}</span></a>
    ${v.signOut
      ? html`<div class="wb-msep" role="separator"></div><form class="wb-form wb-mform" method="post" action="${v.signOut.action}">${hidden('_token', v.signOut.token)}<button class="wb-mi" type="submit">${icon('logout', 'wb-i-sm')}<span class="wb-mi-text">${ui.account.signOut}</span></button></form>`
      : ''}`;
  if (where === 'rail') {
    return menu({ cls: 'wb-account-menu wb-rail-account', place: 'right-end', summaryCls: 'wb-rail-btn', summary: avatar, label: fill(ui.rail.account, { name: v.name }), body });
  }
  return menu({
    cls: 'wb-account-menu',
    place: 'above-start',
    summaryCls: 'wb-account',
    summary: html`${avatar}<span class="wb-who"><span class="wb-who-name">${v.name}</span><span class="wb-who-sub">${sub}</span></span>${icon('chev-updown', 'wb-i-sm')}`,
    label: fill(ui.rail.account, { name: v.name }),
    body,
  });
}

/* --------------------------------------------------------------- sidebar */

/**
 * One conversation in the sidebar: its link and its menu.
 * @param {any} d @param {any} s a conversation summary @param {Where} where @param {boolean} showProject
 */
function convRow(d, s, where, showProject) {
  const current = where.kind === 'conversation' && where.id === s.id;
  const p = showProject && s.projectId ? d.nav.projects.find((/** @type {any} */ x) => x.id === s.projectId) : null;
  return html`<div class="${cx('wb-conv', current && 'wb-current')}" data-wb-conv="${s.id}">
    <a class="wb-conv-link" href="${paths.conversation(s.id)}"${current ? CURRENT : ''}>${p ? html`<span class="${cx('wb-conv-pdot', `wb-pc-${p.color}`)}" aria-hidden="true"></span>` : ''}<span class="wb-conv-title">${s.title}</span>${s.attention ? html`<span class="${cx('wb-conv-state', `wb-st-${s.attention}`)}" role="img" aria-label="${ATTENTION[s.attention] ?? s.attention}"></span>` : ''}</a>
    ${conversationMenu(d, s, 'side')}
  </div>`;
}

/** @param {any} d @param {any} p a nav project @param {Where} where */
function projectRow(d, p, where) {
  const studio = p.id === learningProject;
  const inProject = where.kind === 'project' && where.id === p.id;
  // A Learning Studio page is inside the project: its entry is current, not the project's own page.
  const current = inProject && !where.entry;
  const holdsCurrent = (inProject && Boolean(where.entry)) || (where.kind === 'conversation' && (d.conversation?.projectId === p.id || p.conversations.some((/** @type {any} */ s) => s.id === where.id)));
  return html`<div class="${cx('wb-proj', `wb-pc-${p.color}`, current && 'wb-current')}" data-wb-drop="${p.id}">
    <details class="wb-proj-fold"${current || holdsCurrent ? raw(' open') : ''}>
      <summary class="wb-proj-toggle" aria-label="${studio ? studioFoldLabel(p.name) : fill(ui.side.showProject, { project: p.name })}">${icon('folder', 'wb-i-sm wb-fold')}${icon('chev-right', 'wb-i-sm wb-chev')}</summary>
      <div class="wb-proj-list">${studio ? studioRows(p.id, where) : ''}${p.conversations.length ? p.conversations.map((/** @type {any} */ s) => convRow(d, s, where, false)) : html`<p class="wb-proj-empty">${ui.side.emptyProject}</p>`}</div>
    </details>
    <a class="wb-proj-link" href="${paths.project(p.id)}" data-wb-drop-label="${ui.side.moveHere}"${current ? CURRENT : ''}><span>${p.name}</span></a>
    <span class="wb-proj-count"><span aria-hidden="true">${p.count}</span><span class="visually-hidden">${conversationCount(p.count)}</span></span>
    ${projectMenu(p)}
  </div>`;
}

/**
 * A collapsible sidebar section.
 * @param {string} key @param {string} label @param {unknown} body @param {{extra?: unknown, drop?: boolean}} [o]
 */
function section(key, label, body, o = {}) {
  return html`<details class="wb-sec" data-wb-sec="${key}" open${o.drop ? html` data-wb-drop="none"` : ''}>
    <summary class="wb-sec-head"${o.drop ? html` data-wb-drop-label="${ui.side.moveOut}"` : ''}><span class="wb-sec-toggle">${label}${icon('chev-down', 'wb-i-xs')}</span></summary>
    ${o.extra ?? ''}
    <div class="wb-sec-body">${body}</div>
  </details>`;
}

/** @param {string} href @param {string} ic @param {string} label @param {boolean} current @param {unknown} [end] */
const destRow = (href, ic, label, current, end) =>
  html`<a class="wb-side-row" href="${href}"${current ? CURRENT : ''}>${icon(ic, 'wb-i-sm')}<span>${label}</span>${end ?? ''}</a>`;

/** @param {PageContext} ctx @param {any} d @param {Where} where */
function sidebar(ctx, d, where) {
  const n = d.nav;
  const soon = html`<span class="wb-badge-soon wb-end-badge">${ui.soon}</span>`;
  const groups = n.groups.map((/** @type {any} */ g) => html`<p class="wb-sec-group">${ui.side.groups[g.key] ?? g.key}</p>${g.conversations.map((/** @type {any} */ s) => convRow(d, s, where, false))}`);
  return html`<aside class="wb-side" id="wb-side" aria-label="${ui.side.label}">
    <div class="wb-side-inner">
      <div class="wb-side-head">
        <a class="wb-side-brand" href="${paths.home()}">${icon('brand')}<span>${ui.brand}</span></a><span class="wb-side-tag">${ui.tag}</span><span class="wb-grow"></span>
        <a class="wb-icon-btn wb-sm wb-only-phone" href="#" aria-label="${ui.side.closeNavigation}" data-wb-drawer-close>${icon('x', 'wb-i-sm')}</a>
      </div>
      <div class="wb-side-actions">
        <a class="wb-side-row wb-new" href="${paths.home()}" data-wb-new${where.kind === 'home' ? CURRENT : ''}>${icon('compose', 'wb-i-sm')}<span>${ui.side.newObjective}</span><span class="wb-end">${keys(ui.keys.ctrl, ui.keys.shift, 'O')}</span></a>
        <button class="wb-side-row" type="button" data-wb-search hidden>${icon('search', 'wb-i-sm')}<span>${ui.side.search}</span><span class="wb-end">${keys(ui.keys.ctrl, 'K')}</span></button>
      </div>
      <nav class="wb-side-dest" aria-label="${ui.side.destinations}">
        ${destRow(paths.projects(), 'folders', ui.side.projects, at(where, 'projects', 'project'), soon)}
        ${destRow(paths.compose(), 'canvas', ui.side.compose, at(where, 'compose'))}
        ${destRow(paths.author(), 'pencil', authorCopy.nav.side, at(where, 'author'))}
        ${destRow(paths.declare(), 'braces', declareCopy.nav.side, at(where, 'declare'))}
        ${destRow(paths.capabilities(), 'hexagons', ui.side.capabilities, at(where, 'capabilities'), soon)}
        ${destRow(paths.network(), 'network', ui.side.network, at(where, 'network'))}
        ${destRow(paths.libraryLogos(), 'product-mark', libraryCopy.nav.side, at(where, 'library'))}
        ${destRow(paths.designs(), 'layout', designsCopy.nav.side, at(where, 'designs'))}
        ${destRow(paths.archived(), 'archive', ui.side.archived, at(where, 'archived'), n.archivedCount ? html`<span class="wb-end-count">${n.archivedCount}</span>` : '')}
      </nav>
      <nav class="wb-side-scroll" aria-label="${ui.side.nav}">
        ${n.pinned.length ? section('pinned', ui.side.pinned, n.pinned.map((/** @type {any} */ s) => convRow(d, s, where, true))) : ''}
        ${section('projects', ui.side.projectsSection, n.projects.map((/** @type {any} */ p) => projectRow(d, p, where)), {
          extra: html`<a class="wb-sec-add" href="${paths.projects()}" aria-label="${ui.side.newProject}" title="${ui.side.newProject}">${icon('plus', 'wb-i-sm')}</a>`,
        })}
        ${section('conversations', ui.side.conversations, n.groups.length ? groups : html`<p class="wb-proj-empty">${ui.side.empty}</p>`, { drop: true })}
        ${n.archivedCount ? html`<a class="wb-side-row wb-side-archived" href="${paths.archived()}"${at(where, 'archived') ? CURRENT : ''}>${icon('archive', 'wb-i-sm')}<span>${ui.side.archived}</span><span class="wb-end-count">${n.archivedCount}</span></a>` : ''}
      </nav>
      <div class="wb-side-foot">${accountMenu(ctx, 'side')}</div>
    </div>
  </aside>`;
}

/* ---------------------------------------------------------------- topbar */

/** The OV3 pill: the API's last known state, or "running" while this page polls a run. @param {any} d @param {boolean} busy */
function netPill(d, busy) {
  const state = busy ? 'running' : d.network.state;
  return html`<a class="${cx('wb-net-pill', `wb-state-${state}`)}" href="${paths.network()}" title="${ui.top.netTitle}"><span class="${cx('wb-pulse', busy && 'wb-busy')}" aria-hidden="true"></span><b>${ui.tag}</b><span class="wb-sep" aria-hidden="true"></span><span class="wb-pill-lbl">${ui.top.net[state] ?? state}</span></a>`;
}

/* ---------------------------------------------------------------- notice */

/**
 * The post's outcome as a toast. Undo is a one-click post where the view knows what it undoes: on a conversation's own
 * page, the notice's undo; on a composition's own page, a change of meaning its notice names, undone as the next
 * revision (compose-undo at the candidate revision the page shows) while there is one to undo. Dismiss is a link to the
 * page without the notice, so it works without a script too.
 * @param {PageContext} ctx @param {any} d @param {string | undefined} conversationPath @param {string | undefined} compositionPath
 */
function toast(ctx, d, conversationPath, compositionPath) {
  const n = d.notice;
  if (!n) return '';
  const tone = TONE[n.code] ?? 'ok';
  const words = fill(notices[n.code] ?? AUTHOR_NOTICES[n.code] ?? n.code, { project: n.project ?? '' });
  const act = html`<button class="wb-toast-act" type="submit">${icon('undo', 'wb-i-xs')}${ui.toast.undo}</button>`;
  const c = d.composition;
  const undo = n.undo && conversationPath
    ? post({ cls: 'wb-toast-undo', action: conversationPath, intent: n.undo.intent, token: d.token, undo: true, fields: { [UNDO_FIELD[n.undo.intent]]: n.undo.value }, body: act })
    : compositionPath && c?.canUndo && COMPOSE_UNDO.has(n.code)
      ? post({ cls: 'wb-toast-undo', action: compositionPath, intent: 'compose-undo', token: d.token, undo: true, fields: { at: String(c.candidate.revision) }, body: act })
      : '';
  return html`<div class="wb-toasts"><div class="${cx('wb-toast', `wb-tone-${tone}`)}" role="${tone === 'ok' ? 'status' : 'alert'}" data-wb-toast="${tone}">
    ${icon(TONE_ICON[tone], 'wb-i-sm wb-toast-i')}<span class="wb-toast-tx">${words}</span>${undo}<a class="wb-toast-x" href="${ctx.path}" aria-label="${ui.toast.dismiss}" title="${ui.toast.dismiss}" data-wb-dismiss>${icon('x', 'wb-i-xs')}</a>
  </div></div>`;
}

/* ------------------------------------------------------ dialog, palette */

function shortcutsDialog() {
  const k = ui.keys;
  const rows = [
    [k.search, keys(k.ctrl, 'K')],
    [k.newObjective, keys(k.ctrl, k.shift, 'O')],
    [k.sidebar, keys(k.ctrl, k.shift, 'S')],
    [k.focus, keys('/')],
    [k.send, keys(k.enter)],
    [k.newline, keys(k.shift, k.enter)],
    [k.escape, keys(k.esc)],
    [k.help, keys(k.ctrl, '/')],
  ];
  return html`<dialog class="wb-dlg" id="wb-keys" aria-labelledby="wb-keys-h">
    <div class="wb-dlg-inner">
      <form method="dialog"><button class="wb-icon-btn wb-sm wb-dlg-x" type="submit" aria-label="${k.close}">${icon('x', 'wb-i-sm')}</button></form>
      <div class="wb-dlg-art">${icon('keyboard', 'wb-i-lg')}</div>
      <h2 id="wb-keys-h">${k.title}</h2>
      <table class="wb-kbd-table"><tbody>${rows.map(([label, ks]) => html`<tr><td>${label}</td><td>${ks}</td></tr>`)}</tbody></table>
    </div>
    <form class="wb-dlg-actions" method="dialog"><button class="wb-btn wb-btn-ghost" type="submit">${k.close}</button></form>
  </dialog>`;
}

/**
 * The command palette: every destination, project and conversation of the sidebar, filtered by the script; New
 * composition and the latest composition on every page, and on a composition's pages its Walkthrough, Review and Check
 * (docs/capability-composer-plan.md 6.8). Check is drawn unavailable, with why, while no check is published to this
 * consumer (U31), as the menus draw what is not there yet.
 * @param {any} d
 */
function palette(d) {
  const p = ui.palette;
  const n = d.nav;
  let i = 0;
  /** @param {string} href @param {string} ic @param {string} label @param {string} [hint] @param {string} [cls] */
  const item = (href, ic, label, hint, cls) =>
    html`<a class="${cx('wb-pal-item', cls)}" href="${href}" role="option" id="wb-pal-${i++}" tabindex="-1" aria-selected="false" data-wb-pal="${`${label} ${hint ?? ''}`.toLowerCase()}">${icon(ic, 'wb-i-sm')}<span class="wb-pal-t">${label}</span>${hint ? html`<span class="wb-pal-hint">${hint}</span>` : ''}</a>`;
  /** An entry that is not there yet: no target, disabled, and why. @param {string} ic @param {string} label @param {string} why */
  const unavailable = (ic, label, why) =>
    html`<div class="wb-pal-item wb-mi-soon" role="option" id="wb-pal-${i++}" tabindex="-1" aria-selected="false" aria-disabled="true" data-wb-pal="${`${label} ${why}`.toLowerCase()}">${icon(ic, 'wb-i-sm')}<span class="wb-pal-t wb-muted">${label}</span><span class="wb-pal-hint">${why}</span></div>`;
  // On a composition's pages: its Walkthrough, Review and Check (6.8).
  const c = d.composition;
  const composition = c
    ? [
        item(paths.withQuery(paths.composeSimulate(c.id), { kind: 'walkthrough' }), 'walkthrough', CF.palette.walkthrough, c.title),
        item(paths.composeReview(c.id), 'checklist', CF.palette.review, c.title),
        unavailable('check-ask', CF.palette.check, CF.palette.checkNone),
      ]
    : [];
  /** @param {string} label @param {unknown[]} items */
  const group = (label, items) => (items.length ? html`<div class="wb-pal-grp" role="group" aria-label="${label}"><p class="wb-pal-group" aria-hidden="true">${label}</p>${items}</div>` : '');
  /** @type {Map<string, {s: any, hint: string}>} */
  const conversations = new Map();
  for (const s of n.pinned) conversations.set(s.id, { s, hint: ui.side.pinned });
  for (const pr of n.projects) for (const s of pr.conversations) conversations.set(s.id, { s, hint: pr.name });
  for (const g of n.groups) for (const s of g.conversations) conversations.set(s.id, { s, hint: ui.side.groups[g.key] ?? g.key });
  // On a conversation, its latest run whose evidence was kept opens in the review panel (6.7).
  const reviewable = (d.conversation?.turns ?? []).filter((/** @type {any} */ t) => t.evidence);
  const latestReview = reviewable[reviewable.length - 1];
  return html`<dialog class="wb-pal" id="wb-pal" aria-label="${p.label}">
    <div class="wb-pal-search">${icon('search')}<input class="wb-pal-input" id="wb-pal-q" name="palette" type="text" role="combobox" aria-expanded="true" aria-controls="wb-pal-list" aria-autocomplete="list" aria-label="${p.placeholder}" placeholder="${p.placeholder}" autocomplete="off" spellcheck="false" data-wb-pal-input>${keys(ui.keys.esc)}</div>
    <div class="wb-pal-list" id="wb-pal-list" role="listbox" aria-label="${p.label}">
      ${group(p.actions, [
        item(paths.home(), 'compose', ui.side.newObjective),
        // New composition: the compositions page's New form, by its title field's id (a palette entry is a link).
        item(`${paths.compose()}#wb-cc-new`, 'plus', CF.newComposition),
        ...composition,
        ...(latestReview ? [item(paths.withQuery(paths.review(d.conversation.id), { tab: 'page', turn: latestReview.turnId }), 'panel-right', p.review, d.conversation.title)] : []),
      ])}
      ${group(p.goTo, [
        item(paths.network(), 'network', ui.side.network),
        item(paths.compose(), 'canvas', ui.side.compose),
        item(paths.composeLatest(), 'canvas', CF.palette.latest),
        item(paths.author(), 'pencil', authorCopy.nav.side),
        item(paths.declare(), 'braces', declareCopy.nav.side),
        item(paths.projects(), 'folders', ui.side.projects, ui.soon),
        item(paths.capabilities(), 'hexagons', ui.side.capabilities, ui.soon),
        item(paths.libraryLogos(), 'product-mark', libraryCopy.nav.palette, libraryCopy.nav.side),
        item(paths.designs(), 'layout', designsCopy.nav.palette),
        item(paths.archived(), 'archive', ui.side.archived, n.archivedCount ? String(n.archivedCount) : undefined),
      ])}
      ${operationsPalette(d, item, group)}
      ${learningPalette(d, item, group)}
      ${group(p.projects, n.projects.map((/** @type {any} */ pr) => item(paths.project(pr.id), 'folder', pr.name, conversationCount(pr.count), `wb-pc-${pr.color}`)))}
      ${group(p.conversations, [...conversations.values()].map(({ s, hint }) => item(paths.conversation(s.id), 'chat', s.title, hint)))}
      <p class="wb-pal-empty" hidden data-wb-pal-empty>${p.empty}</p>
    </div>
    <div class="wb-pal-foot"><span>${keys('↑', '↓')}${p.move}</span><span>${keys(ui.keys.enter)}${p.open}</span><span>${keys(ui.keys.esc)}${p.close}</span></div>
  </dialog>`;
}

/* ------------------------------------------------------------------ page */

/**
 * @typedef {{
 *   title: string,
 *   where: Where,
 *   top: unknown,
 *   topEnd?: unknown,
 *   body: unknown,
 *   dock?: unknown,
 *   overlay?: unknown,
 *   busy?: boolean,
 *   conversationPath?: string,
 *   compositionPath?: string,
 *   styles?: string[],
 *   theme?: string,
 *   scripts?: string[],
 *   panel?: unknown,
 *   sideClosed?: boolean,
 *   mainClass?: string,
 *   bar?: unknown,
 *   raw?: boolean,
 * }} ShellPage
 *   conversationPath: the conversation a notice's Undo posts to (its own page). compositionPath: the composition a
 *   change of meaning's Undo posts to (its own page; docs/capability-composer-plan.md 6.8). busy: a run is in flight,
 *   so the OV3 pill says running.
 *   styles: stylesheets a page adds after workbench.css (e.g. the machinery tabs' /css/workbench-machinery.css).
 *   scripts: scripts a page adds after workbench.js (the view editor's /js/workbench-views.js).
 *   panel: a panel beside the view and the dock (the review panel, docs/gcp-integration-plan.md 6.7).
 *   sideClosed: the sidebar starts folded (the review's page); the rail's toggle opens it as on any page.
 *   mainClass: classes on the main column (the Capability Composer's wb-cc-main and its mode). bar: a band between the
 *   top bar and the view (the composer's modes and status strip). raw: the body is the view itself and carries
 *   id="wb-view" (the composer's regions), instead of being wrapped in one.
 */

/**
 * Render a workbench page.
 * @param {PageContext} ctx
 * @param {ShellPage} p
 */
export function workbenchPage(ctx, p) {
  const d = /** @type {any} */ (ctx.data);
  return layout(ctx, {
    title: p.title,
    bodyClass: 'wb-body',
    theme: p.theme,
    bare: true,
    noindex: true,
    styles: ['/css/workbench.css', '/css/workbench-operations.css', ...(p.styles ?? [])],
    scripts: ['/js/workbench.js', ...(p.scripts ?? [])],
    body: html`<a class="wb-skip" href="#wb-view">${ui.skip}</a>
${iconSprite()}
<div class="${cx('wb-app', p.sideClosed && 'wb-side-closed')}" id="wb-app">
  ${rail(ctx, d, p.where, p.sideClosed ?? false)}
  ${sidebar(ctx, d, p.where)}
  <a class="wb-scrim" href="#" tabindex="-1" aria-hidden="true" data-wb-scrim></a>
  <div class="${cx('wb-main', p.panel && 'wb-reading', p.mainClass)}" data-wb-route="${p.where.kind}">
    <div class="wb-ambient" aria-hidden="true"><div class="wb-orb"></div></div>
    <header class="wb-top">
      <div class="wb-tb-left">
        <a class="wb-icon-btn wb-only-phone" href="#wb-side" aria-controls="wb-side" aria-expanded="false" aria-label="${ui.top.openNavigation}" data-wb-drawer>${icon('menu')}</a>
        ${p.top}
      </div>
      <div class="wb-tb-right">
        ${incidentPill(d)}
        ${netPill(d, p.busy ?? false)}
        ${p.topEnd ?? ''}
        <a class="wb-icon-btn wb-only-phone" href="${paths.home()}" aria-label="${ui.top.newObjective}">${icon('compose')}</a>
      </div>
    </header>
    ${p.bar ?? ''}
    ${p.raw ? p.body : html`<div class="wb-view" id="wb-view" tabindex="-1">${p.body}</div>`}
    ${p.dock ? html`<div class="wb-dock">${p.dock}</div>` : ''}
    ${p.panel ?? ''}
  </div>
</div>
${toast(ctx, d, p.conversationPath, p.compositionPath)}
${p.overlay ?? ''}
${shortcutsDialog()}
${palette(d)}`,
  });
}

/** A page's name in the top bar. @param {string} ic @param {unknown} label @param {string} [cls] */
export const pageTitle = (ic, label, cls) => html`<span class="${cx('wb-page-title', cls)}">${icon(ic, 'wb-i-sm')}<span>${label}</span></span>`;

/** A breadcrumb link and its separator. @param {string} href @param {string} ic @param {string} label @param {string} [cls] */
export const crumb = (href, ic, label, cls) => html`<a class="${cx('wb-crumb', cls)}" href="${href}">${icon(ic, 'wb-i-sm')}<span>${label}</span></a><span class="wb-crumb-sep" aria-hidden="true">/</span>`;

export { conversationMenu, paths };
