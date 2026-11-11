// @ts-check
/**
 * The workbench's public front door, /workbench (docs/workbench-plan.md, WD1): the same page for every visitor
 * (plan H6, W8). It never reads the session and never calls the API; "Sign in" is the header's configured link.
 * FOUNDATION STUB: agent C (front door) replaces it with the designed page (designs/agentic-workbench/).
 */
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { pageHero } from '../primitives.js';
import { frontDoorCopy } from '../../content/workbench.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const t = frontDoorCopy;
  return layout(ctx, {
    body: html`${pageHero({ title: t.hero.title, sub: t.hero.sub, actions: ctx.signIn ? [{ href: ctx.signIn.href, label: 'Sign in' }] : [] })}`,
  });
}
