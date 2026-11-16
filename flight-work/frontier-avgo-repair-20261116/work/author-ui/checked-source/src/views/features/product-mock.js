// @ts-check
/**
 * Product-illustration pieces (app-window chrome, illustrative label, issue rows, agent activity lines)
 * used by the home preview and the product pages. CSS lives in public/css/site.css (.mock, .mock-label,
 * .issue-row, .agent-line).
 */
import { html, cx } from '../../lib/html.js';
import { loadContent } from '../../content/load.js';

/** Mock label copy (contracts/content/messages.schema.json `illustrative`). */
const illustrative = loadContent('messages.json').illustrative;

/**
 * The visible "Illustrative" label every product-UI mock carries in its window chrome (mission
 * invariant M2: illustrative material is labeled as illustrative). Real text, not an attribute.
 */
export function illustrativeLabel() {
  return html`<span class="mock-label">${illustrative.label}</span>`;
}

/**
 * App-window chrome used for product illustrations. Always carries the illustrative label: visibly in
 * the bar, and at the start of the accessible name (the bar itself is hidden from assistive tech).
 * @param {{title: string, body: unknown, className?: string}} m
 */
export function mockWindow({ title, body, className }) {
  return html`<div class="${cx('mock', className)}" role="img" aria-label="${`${illustrative.label}: ${title}`}">
  <div class="mock-bar" aria-hidden="true"><i></i><i></i><i></i><span class="title">${title}</span>${illustrativeLabel()}</div>
  <div class="mock-content" aria-hidden="true">${body}</div>
</div>`;
}

/**
 * Issue row as in the hero mock.
 * @param {{state?: 'done'|'prog'|'todo'|'review', id: string, title: string, tag?: string}} r
 */
export function issueRow({ state = 'todo', id, title, tag }) {
  return html`<div class="issue-row"><span class="${cx('st', state !== 'todo' && state)}"></span><span class="id">${id}</span><span class="issue-title">${title}</span>${tag && html`<span class="tag">${tag}</span>`}</div>`;
}

/**
 * Agent activity line as in the hero mock. The agent's name is content (no default in code).
 * @param {{name: string, text: unknown}} a
 */
export function agentLine({ name, text }) {
  return html`<div class="agent-line"><span class="av"></span><div><strong>${name}</strong> — ${text}</div></div>`;
}
