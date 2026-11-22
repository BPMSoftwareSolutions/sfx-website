// @ts-check
/**
 * Every workbench post, built one way so the form conventions hold everywhere (docs/workbench-plan.md
 * section 9; the observation tests find forms by them, test/helpers/workbench-forms.js):
 *   - method="post", the action (src/lib/workbench-paths.js), data-intent="<intent>", hidden _token and intent;
 *   - approve, cancel and restore: data-turn="<turnId>" and a hidden turn field;
 *   - move: one form per target, data-project="<project id|none>" and a hidden project field;
 *   - pin and archive: a hidden pinned or archived field ("true" or "false"), on the conversation's path;
 *   - delete: rendered only with ?confirm=delete, a hidden confirm field "delete";
 *   - a notice's Undo: data-undo, posting the undo intent with its field (move: project, pin: pinned,
 *     archive: archived).
 * The objective composer (composer.js) and the sign-out form (shell.js) follow the same rules.
 */
import { html, cx } from '../../lib/html.js';

/** @param {string} name @param {string} value */
export const hidden = (name, value) => html`<input type="hidden" name="${name}" value="${value}">`;

/**
 * @typedef {{
 *   action: string,
 *   intent: string,
 *   token: string,
 *   cls?: string,
 *   fields?: Record<string, string>,
 *   turn?: string,
 *   project?: string,
 *   undo?: boolean,
 *   body: unknown,
 * }} PostForm
 */

/** @param {PostForm} f */
export function post(f) {
  const fields = { ...(f.turn ? { turn: f.turn } : {}), ...(f.project ? { project: f.project } : {}), ...(f.fields ?? {}) };
  return html`<form class="${cx('wb-form', f.cls)}" method="post" action="${f.action}" data-intent="${f.intent}"${f.turn ? html` data-turn="${f.turn}"` : ''}${f.project ? html` data-project="${f.project}"` : ''}${f.undo ? html` data-undo` : ''}>${hidden('_token', f.token)}${hidden('intent', f.intent)}${Object.entries(fields).map(([k, v]) => hidden(k, v))}${f.body}</form>`;
}

/** The field each undoable intent posts. @type {Record<string, string>} */
export const UNDO_FIELD = { move: 'project', pin: 'pinned', archive: 'archived' };
