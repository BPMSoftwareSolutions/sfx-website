// @ts-check
/**
 * Who is signed in to the admin surfaces, and who made a change (docs/sfx-api-integration-plan.md, I1.6).
 *
 *   viewerBar(ctx)    "Signed in as {name}" (ctx.viewer, contracts/identity/view.schema.json viewer) and, when the
 *                     viewer holds a session the website can end, a sign-out button: a plain POST form carrying
 *                     its signed token. No JavaScript and no inline style, so it is CSP-safe. Shown on the lead
 *                     inbox and on every editor page; a public page never receives a viewer (page-context v6).
 *   actorName(actor)  how a stored actor reads (contracts/identity/actor.schema.json): a Basic user name as it
 *                     is, a SideFX identity by the name the access policy gave it.
 *
 * Copy: src/content/identity.json `viewer`.
 */
import { html } from '../../lib/html.js';
import { loadContent } from '../../content/load.js';

/** Viewer copy (contracts/content/identity.schema.json `viewer`). @type {{signedInAs: string, signOut: string}} */
const copy = loadContent('identity.json').viewer;

/** @param {import('../layout.js').PageContext} ctx */
export function viewerBar(ctx) {
  const viewer = ctx.viewer;
  if (!viewer) return '';
  // A function replacement: a name is text, never a replacement pattern ($&, $1, ...).
  const label = copy.signedInAs.replace('{name}', () => viewer.name);
  return html`<div class="viewer-bar">
  <span class="viewer-name">${label}</span>
  ${viewer.signOut
    ? html`<form class="viewer-sign-out" method="post" action="${viewer.signOut.action}">
    <input type="hidden" name="_token" value="${viewer.signOut.token}">
    <button class="btn ghost" type="submit">${copy.signOut}</button>
  </form>`
    : ''}
</div>`;
}

/**
 * @param {string | {principalId: string, name: string} | null | undefined} actor
 * @returns {string}
 */
export function actorName(actor) {
  if (typeof actor === 'string') return actor;
  return actor?.name ?? '';
}
