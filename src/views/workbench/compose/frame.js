// @ts-check
/**
 * The Capability Composer's frame (docs/capability-composer-plan.md 6.7, 6.8; designs/capability-composer core.js
 * CC.page, CC.modes, CC.compTitle, CC.absence): the page in the workbench's shell with its sidebar folded, the
 * breadcrumb and the composition's menu (rename, duplicate, delete with a confirmation), the modes (Compose, Simulate,
 * Review: each a URL), and an absence as the page states it (6.4: never a blank, never a healthy default).
 *
 * Every word is the frame's own (src/content/workbench-compose.json frame) or arrives as data (CC14). Every action is a
 * link or a form post (CC16); the script only enhances.
 */
import { html, cx } from '../../../lib/html.js';
import { composeCopy } from '../../../content/workbench.js';
import { workbenchPage, crumb, paths } from '../shell.js';
import { icon } from '../icons.js';
import { menu } from '../menus.js';
import { hidden, post } from '../forms.js';
import { ui } from '../copy.js';
import { SPATIAL_ENGINE } from '../../../policy/learning-spatial.js';
import { ESTATE_SCRIPT, ESTATE_STYLES, estateSettings } from '../../../policy/workbench-estate.js';

/** The composer's words (contracts/content/workbench-compose.schema.json). @type {any} */
export const cc = composeCopy;

/** The stylesheets every composer page adds (the machinery's tabs, the outcome views' records, the composer's own). */
const STYLES = ['/css/workbench-machinery.css', '/css/workbench-views.css', '/css/workbench-compose.css'];

/**
 * @typedef {{
 *   title: string,
 *   top: unknown,
 *   bar?: unknown,
 *   body: unknown,
 *   mode?: 'compose'|'simulate'|'review'|'assembly'|'list',
 *   mainClass?: string,
 *   raw?: boolean,
 *   busy?: boolean,
 *   undoAt?: string,
 *   spatial?: boolean,
 * }} ComposePage
 *   raw: the body is the composer's own regions (<div class="wb-cc" id="wb-view">), as on a composition's pages; the
 *   compositions page is an ordinary view. busy: the composition's own conversation has a turn in flight (the OV3 pill
 *   says running). undoAt: the composition a change of meaning's notice offers Undo on (its own page, 6.8). spatial: the page draws the
 *   Spatial view, so it loads the shared 3D engine, the view's script and its stylesheet (and no other page does).
 */

/**
 * A Capability Composer page in the workbench's shell (6.7): the rail stays; the sidebar folds while a composition is
 * open, as it does beside the review panel.
 * @param {import('../../layout.js').PageContext} ctx @param {ComposePage} p
 */
export function composePage(ctx, p) {
  const open = p.mode !== undefined && p.mode !== 'list';
  return workbenchPage(ctx, {
    title: p.title,
    where: { kind: 'compose' },
    top: p.top,
    bar: p.bar,
    body: p.body,
    raw: p.raw,
    // The simulate page's layout differs on a phone (its banner stays in view); no other mode has a style of its own.
    mainClass: open ? cx('wb-cc-main', p.mode === 'simulate' && 'mode-simulate', p.mainClass) : p.mainClass,
    sideClosed: open,
    busy: p.busy,
    compositionPath: p.undoAt,
    styles: p.spatial ? [...STYLES, ESTATE_STYLES] : STYLES,
    scripts: p.spatial ? ['/js/workbench-compose.js', SPATIAL_ENGINE, ESTATE_SCRIPT] : ['/js/workbench-compose.js'],
  });
}

/**
 * What a link on a composition's page keeps of how it is drawn: Spatial (?view=spatial) and its labels off (?labels=off), so a
 * selection, a search or a panel does not return the person to Flat or bring the labels back. Nothing in Flat.
 * @param {any} d ctx.data
 * @returns {Record<string, string>}
 */
export const viewKept = (d) => (d.view === 'spatial' ? { view: 'spatial', ...labelsQuery(d.spatial.labels) } : {});

/**
 * The labels key for a state (query/workbench labels): the value only when it differs from the setting's own default
 * (policy/workbench-estate labels.shown), so the default page's address carries none.
 * @param {boolean} on
 * @returns {{labels?: 'on'|'off'}}
 */
export const labelsQuery = (on) => (on === estateSettings.labels.shown ? {} : { labels: on ? 'on' : 'off' });

/** The breadcrumb's first step: Compose. */
export const composeCrumb = () => crumb(paths.compose(), 'canvas', cc.frame.compose);

/**
 * The composition's title with its menu (rename, duplicate, delete): the top bar of a composition's pages.
 * @param {any} d ctx.data (token, composition)
 */
export function compositionTitle(d) {
  const c = d.composition;
  const action = paths.composition(c.id);
  const M = cc.frame.menu;
  return html`<h1 class="wb-tb-title"><span class="wb-t">${c.title}</span></h1>${menu({
    cls: 'wb-title-menu',
    place: 'below-start',
    summaryCls: 'wb-icon-btn wb-sm wb-title-more',
    summary: icon('chev-down', 'wb-i-xs'),
    label: M.label,
    body: html`${post({
      cls: 'wb-mform wb-rename',
      action,
      intent: 'compose-rename',
      token: d.token,
      body: html`<label class="wb-mlabel" for="wb-cc-title">${M.rename}</label><span class="wb-rename-row"><input class="wb-minput" id="wb-cc-title" name="title" value="${c.title}" maxlength="200" required aria-label="${M.title}"><button class="wb-icon-btn wb-sm" type="submit" aria-label="${M.save}">${icon('check', 'wb-i-xs')}</button></span>`,
    })}
      <div class="wb-msep" role="separator"></div>
      ${post({ cls: 'wb-mform', action, intent: 'compose-duplicate', token: d.token, body: html`<button class="wb-mi" type="submit">${icon('copy', 'wb-i-sm')}<span class="wb-mi-text">${M.duplicate}</span></button>` })}
      <div class="wb-msep" role="separator"></div>
      <a class="wb-mi wb-mi-danger" href="${paths.withQuery(action, { confirm: 'delete' })}">${icon('trash', 'wb-i-sm')}<span class="wb-mi-text">${M.delete}</span></a>`,
  })}`;
}

/**
 * The modes (6.7): Compose, Simulate, Review, each a URL.
 * @param {string} id the composition @param {'compose'|'simulate'|'review'} active
 */
export function modeTabs(id, active) {
  const M = cc.frame.modes;
  /** @type {[string, string, string, string][]} */
  const tabs = [
    ['compose', 'canvas', M.compose, paths.composition(id)],
    ['simulate', 'play', M.simulate, paths.composeSimulate(id)],
    ['review', 'checklist', M.review, paths.composeReview(id)],
  ];
  return html`<nav class="wbm-tabs wb-cc-modes" aria-label="${M.label}">${tabs.map(([k, ic, label, href]) => html`<a class="wbm-tab" href="${href}"${k === active ? html` aria-current="page"` : ''}>${icon(ic, 'wb-i-sm')}<span>${label}</span></a>`)}</nav>`;
}

/**
 * The delete confirmation (?confirm=delete): works without a script.
 * @param {any} d
 */
export function deleteConfirm(d) {
  if (!d.confirmDelete) return '';
  const C = cc.frame.confirm;
  const action = paths.composition(d.composition.id);
  return html`<div class="wb-note wb-note-danger wb-cc-absence" role="alertdialog" aria-labelledby="wb-cc-del-h">${icon('trash', 'wb-i-sm')}<div class="wb-note-body"><p id="wb-cc-del-h"><b>${C.title}</b></p><p class="wb-note-sub">${C.text}</p><div class="wb-row">${post({
    cls: 'wb-inline-form',
    action,
    intent: 'compose-delete',
    token: d.token,
    body: html`<button class="wb-btn wb-btn-danger wb-btn-sm" type="submit">${icon('trash', 'wb-i-xs')}${C.delete}</button>`,
  })}<a class="wb-btn wb-btn-ghost wb-btn-sm" href="${action}">${C.cancel}</a></div></div></div>`;
}

/**
 * Why nothing can be read or asked here, when that is so (6.4: sign-in needed; SideFX sign-in off).
 * @param {{canRun: boolean, reason?: string}} run
 */
export function sessionNote(run) {
  if (run.canRun) return '';
  const S = cc.frame.session;
  return run.reason === 'disabled'
    ? absence({ icon: 'signal-off', title: S.disabled, text: S.disabledText, tone: 'warn' })
    : absence({ icon: 'key', title: S.needsIdentity, text: S.needsIdentityText, tone: 'warn' });
}

/**
 * An absence the page states (6.4, CC13): never a blank, never a healthy default.
 * @param {{icon?: string, title: unknown, text?: unknown, tone?: 'quiet'|'warn'|'danger', act?: unknown}} o
 */
export function absence(o) {
  return html`<div class="${cx('wb-note', `wb-note-${o.tone ?? 'quiet'}`, 'wb-cc-absence')}">${icon(o.icon ?? 'gap', 'wb-i-sm')}<div class="wb-note-body"><p><b>${o.title}</b></p>${o.text ? html`<p class="wb-note-sub">${o.text}</p>` : ''}${o.act ? html`<div class="wb-cc-absence-act">${o.act}</div>` : ''}</div></div>`;
}

/** A form field the composer's posts carry: the candidate revision a form was rendered at (plan 7.5). @param {any} composition */
export const atField = (composition) => hidden('at', String(composition.candidate.revision));

export { paths, ui };
