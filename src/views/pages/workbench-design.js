// @ts-check
/**
 * One published design (/admin/workbench/designs/<name>; policy/designs): a tab for each of its pages, and the page asked for framed where
 * this app serves it (policy/endpoints designs), filling the view, with when it was published and a link that opens it in its own tab. One
 * with nothing to serve says so. Every word is the page's copy (content/workbench-designs); every value
 * is the view's data.
 *
 * ctx.data: contracts/workbench/design-view.schema.json.
 */
import { html } from '../../lib/html.js';
import { workbenchPage, pageTitle, crumb } from '../workbench/shell.js';
import { emptyState } from '../workbench/lists.js';
import { icon } from '../workbench/icons.js';
import { fill, fillHtml } from '../workbench/copy.js';
import { time } from '../workbench/format.js';
import { designsCopy as C } from '../../content/workbench.js';

const D = C.design;

/** What stands under the tabs: the page shown, framed, or that there is nothing to show. @param {any} d */
function shown(d) {
  if (d.state === 'empty') return emptyState('page', D.nothing, D.nothingHint);
  return html`<div class="wb-des-bar">
      <span class="wb-des-when">${fillHtml(C.published, { date: time(d.publishedAt) })}</span>
      <a class="wb-btn wb-btn-sm" href="${d.frame}" target="_blank" rel="noopener">${icon('external', 'wb-i-xs')}<span>${D.open}</span></a>
    </div>
    <iframe class="wb-des-frame" src="${d.frame}" title="${fill(D.frame, { title: d.title })}"></iframe>`;
}

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data).design;
  return workbenchPage(ctx, {
    title: `${d.title} · ${C.title}`,
    where: { kind: 'designs' },
    top: html`${crumb(d.list, 'layout', C.crumb)}${pageTitle(d.kind === 'server' ? 'plug' : 'file', d.title)}`,
    styles: ['/css/workbench-designs.css'],
    body: html`<div class="wb-des wb-des-one">
      <div class="wb-des-head"><h1>${d.title}</h1>
        ${d.pages.length > 1 ? html`<nav class="wb-des-tabs" aria-label="${D.pagesLabel}">${d.pages.map((/** @type {any} */ p) => html`<a class="wb-des-tab" href="${p.href}"${p.current ? html` aria-current="page"` : ''}>${p.label}</a>`)}</nav>` : ''}
      </div>
      ${shown(d)}
    </div>`,
  });
}
