// @ts-check
/**
 * Capability groups (/admin/workbench/capabilities): coming soon. What a group will be, how it will work, and
 * what OV3 uses today (every capability the estate declares, on the network page). No capability is named
 * that the catalog didn't declare (WD6).
 * ctx.data: contracts/workbench/view.schema.json#/$defs/capabilities.
 */
import { html } from '../../lib/html.js';
import { workbenchPage, pageTitle, paths } from '../workbench/shell.js';
import { groupsArt } from '../workbench/art.js';
import { icon } from '../workbench/icons.js';
import { ui, pageCopy } from '../workbench/copy.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const c = ui.capabilitiesPage;
  const s = c.steps;
  return workbenchPage(ctx, {
    title: `${pageCopy.capabilities.title} · ${ui.brand}`,
    where: { kind: 'capabilities' },
    top: pageTitle('hexagons', ui.side.capabilities),
    body: html`<div class="wb-page">
      <div class="wb-page-head">
        <div><p class="wb-kicker">${icon('hexagons', 'wb-i-xs')}${c.kicker}</p><h1>${c.title} <span class="wb-soon">${icon('sparkle', 'wb-i-xs')}${ui.comingSoon}</span></h1><p class="wb-lede">${c.lede}</p></div>
        <div class="wb-row"><button class="wb-btn wb-btn-ghost" type="button" aria-disabled="true">${icon('plus', 'wb-i-sm')}${c.newGroup}<span class="wb-badge-soon">${ui.soon}</span></button></div>
      </div>
      <div class="wb-soon-hero">
        <div class="wb-soon-copy"><h2>${c.heroTitle}</h2><p>${c.heroText}</p><p class="wb-today">${icon('info', 'wb-i-xs')}<span>${c.today}</span></p><div class="wb-row"><a class="wb-btn wb-btn-primary" href="${paths.network()}">${icon('network', 'wb-i-sm')}${c.viewNetwork}</a></div></div>
        ${groupsArt({ title: ui.side.capabilities, sub: ui.comingSoon })}
      </div>
      <div class="wb-section-h"><h2>${c.how}</h2></div>
      <ol class="wb-how"><li><b>${s.pick.title}</b><p>${s.pick.text}</p></li><li><b>${s.scope.title}</b><p>${s.scope.text}</p></li><li><b>${s.attach.title}</b><p>${s.attach.text}</p></li></ol>
    </div>`,
  });
}
