// @ts-check
/**
 * The OV3 network (/admin/workbench/network), the network's Overview tab: the objective entry runs are admitted to,
 * the estate's circuit catalog as last read with the viewer's own session (how many capabilities it declares, per
 * namespace, with the digest and time of the read), the SideFX API's last known state, and the viewer's recent
 * runs. Nothing here is sampled or estimated (WD6): an unread catalog says why. The tabs lead to the declared
 * providers, for the operations role the service levels (docs/gcp-integration-plan.md 6.9), and for the views role
 * the outcome views (docs/outcome-views-plan.md 4.7).
 * ctx.data: contracts/workbench/view.schema.json#/$defs/network.
 */
import { html, cx } from '../../lib/html.js';
import { workbenchPage, pageTitle, paths } from '../workbench/shell.js';
import { conversationItem, emptyState } from '../workbench/lists.js';
import { networkGraph } from '../workbench/art.js';
import { networkTabs } from '../workbench/network-tabs.js';
import { icon } from '../workbench/icons.js';
import { ui, pageCopy, fill, fillHtml } from '../workbench/copy.js';
import { time, shortDigest } from '../workbench/format.js';
import { viewsStylesheet } from '../workbench/views-navigation.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const c = ui.networkPage;
  const cat = d.catalog;
  const ok = cat.state === 'ok';
  /** @type {{id: string, count: number}[]} */
  const namespaces = cat.namespaces ?? [];
  const max = Math.max(1, ...namespaces.map((n) => n.count));
  const sorted = [...namespaces].sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
  const capCount = (/** @type {number} */ n) => `${n}`;
  const canEditViews = ctx.viewer?.roles.includes('views');
  return workbenchPage(ctx, {
    title: `${pageCopy.network.title} · ${ui.brand}`,
    where: { kind: 'network' },
    styles: ['/css/workbench-machinery.css', ...(canEditViews ? [viewsStylesheet] : [])],
    top: pageTitle('network', ui.side.network),
    body: html`<div class="wb-page">
      <div class="wb-page-head"><div><p class="wb-kicker">${icon('network', 'wb-i-xs')}${c.kicker}</p><h1>${c.title}</h1><p class="wb-lede">${c.lede}</p></div></div>
      ${networkTabs(d.tabs, canEditViews)}
      <div class="wb-net-hero">
        ${networkGraph({ label: c.graph, core: ui.tag, ok, namespaces, more: (n) => fill(c.more, { count: n }), countLabel: capCount })}
        <div class="wb-net-side">
          <span class="${cx('wb-pill', ok ? 'wb-pill-done' : cat.state === 'unavailable' ? 'wb-pill-failed' : 'wb-pill-quiet')}">${ok ? html`<span class="wb-pulse" aria-hidden="true"></span>` : icon('info', 'wb-i-xs')}${c.catalogState[cat.state] ?? cat.state}</span>
          <p class="wb-status-line">${c.catalogText[cat.state] ?? ''}</p>
          <div class="wb-metrics">
            <div class="wb-metric"><b>${cat.capabilities ?? '–'}</b><span>${c.capabilities}</span></div>
            <div class="wb-metric"><b>${cat.namespaces ? namespaces.length : '–'}</b><span>${c.namespaces}</span></div>
          </div>
          <dl class="wb-entry">
            <div><dt>${c.entry}</dt><dd><code>${d.entry.capability}</code></dd></div>
            <div><dt>${c.namespace}</dt><dd><code>${d.entry.namespace}</code></dd></div>
            <div><dt>${c.input}</dt><dd><code>${d.entry.inputContract}</code></dd></div>
            <div><dt>${c.api}</dt><dd><span class="${cx('wb-api-state', `wb-state-${d.network.state}`)}"><span class="wb-dot" aria-hidden="true"></span>${c.apiState[d.network.state] ?? d.network.state}</span></dd></div>
          </dl>
          ${cat.readAt || cat.digest
            ? html`<div class="wb-receipts">${cat.readAt ? html`<span class="wb-rc">${icon('clock', 'wb-i-xs')}${fillHtml(c.readAt, { time: time(cat.readAt) })}</span>` : ''}${cat.digest ? html`<span class="wb-rc" title="${cat.digest}">${icon('shield', 'wb-i-xs')}${ui.turn.digest} <code>${shortDigest(cat.digest)}</code><button class="wb-copy" type="button" data-copy="${cat.digest}" hidden aria-label="${fill(ui.turn.copy, { what: ui.turn.digest })}">${icon('copy', 'wb-i-xs wb-copy-i')}${icon('check', 'wb-i-xs wb-copied-i')}</button></span>` : ''}</div>`
            : ''}
        </div>
      </div>
      ${sorted.length
        ? html`<div class="wb-section-h"><h2>${c.byNamespace}</h2><span class="wb-muted">${namespaces.length}</span></div>
          <ol class="wb-ns-list">${sorted.map((n, i) => html`<li class="wb-ns wb-tint-${i % 4}"><span class="wb-ns-id"><code>${n.id}</code></span><span class="wb-ns-bar" aria-hidden="true"><i class="wb-w-${Math.max(1, Math.round((n.count / max) * 20))}"></i></span><b class="wb-ns-n">${n.count}</b></li>`)}</ol>`
        : ''}
      <div class="wb-section-h"><h2>${c.recent}</h2><a href="${paths.home()}">${c.newObjective}</a></div>
      ${d.recent.length
        ? html`<div class="wb-conv-list">${d.recent.map((/** @type {any} */ s) => conversationItem(d, s))}</div>`
        : emptyState('network', c.recent, c.recentEmpty)}
    </div>`,
  });
}
