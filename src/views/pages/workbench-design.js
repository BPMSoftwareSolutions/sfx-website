// @ts-check
/**
 * One design (/admin/workbench/designs/<name>; policy/designs), served on this machine: a tab for each of its pages, and the page asked for
 * framed where it is served, filling the view, with its address and a link that opens it in its own tab. A design whose server is still
 * starting says so and asks again (the response's Refresh header, with a Check again link); one whose server didn't start says why, with
 * what that server printed last; one with nothing to serve says so. Every word is the page's copy (content/workbench-designs); every value
 * is the view's data.
 *
 * ctx.data: contracts/workbench/design-view.schema.json.
 */
import { html } from '../../lib/html.js';
import { workbenchPage, pageTitle, crumb } from '../workbench/shell.js';
import { emptyState } from '../workbench/lists.js';
import { icon } from '../workbench/icons.js';
import { fill } from '../workbench/copy.js';
import { designsCopy as C } from '../../content/workbench.js';

const D = C.design;

/** What stands under the tabs, for each state. @param {any} d */
function shown(d) {
  if (d.state === 'serving') {
    return html`<div class="wb-des-bar">
        <span class="wb-des-address">${fill(D.address, { address: d.address })}</span>
        <a class="wb-btn wb-btn-sm" href="${d.frame}" target="_blank" rel="noopener">${icon('external', 'wb-i-xs')}<span>${D.open}</span></a>
      </div>
      <iframe class="wb-des-frame" src="${d.frame}" title="${fill(D.frame, { title: d.title })}"></iframe>`;
  }
  if (d.state === 'starting') {
    return html`<div class="wb-des-note" role="status">${icon('hourglass', 'wb-i-lg')}<b>${D.starting}</b><span>${fill(D.startingHint, { seconds: d.refresh })}</span>
      <a class="wb-btn wb-btn-sm" href="${d.pages.find((/** @type {any} */ p) => p.current)?.href ?? d.pages[0].href}">${icon('refresh', 'wb-i-xs')}<span>${D.check}</span></a></div>`;
  }
  if (d.state === 'failed') {
    const why = d.seconds ? fill(D.timedOut, { seconds: d.seconds }) : d.code !== null ? fill(D.exited, { code: d.code }) : '';
    return html`<div class="wb-des-note wb-des-fail" role="alert">${icon('alert', 'wb-i-lg')}<b>${D.failed}</b>${why ? html`<span>${why}</span>` : ''}
      <div class="wb-des-printed"><span class="wb-des-printed-h">${D.printed}</span>${d.output.length ? html`<pre>${d.output.join('\n')}</pre>` : html`<span class="wb-muted">${D.silent}</span>`}</div>
      <span>${D.again}</span></div>`;
  }
  return emptyState('page', D.nothing, D.nothingHint);
}

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data).design;
  return workbenchPage(ctx, {
    title: `${d.title} · ${C.title}`,
    where: { kind: 'designs' },
    top: html`${crumb(d.list, 'layout', C.crumb)}${pageTitle(d.kind === 'server' ? 'plug' : 'file', d.title)}`,
    styles: ['/css/workbench-designs.css'],
    body: html`<div class="wb-des wb-des-one wb-des-is-${d.state}">
      <div class="wb-des-head"><h1>${d.title}</h1>
        ${d.pages.length > 1 ? html`<nav class="wb-des-tabs" aria-label="${D.pagesLabel}">${d.pages.map((/** @type {any} */ p) => html`<a class="wb-des-tab" href="${p.href}"${p.current ? html` aria-current="page"` : ''}>${p.label}</a>`)}</nav>` : ''}
      </div>
      ${shown(d)}
    </div>`,
  });
}
