// @ts-check
/**
 * The workbench's new-objective page (/admin/workbench): the OV3 emblem, the question, the composer (a post
 * that starts a conversation with a workplan to approve), the declared services to start from (choosing one puts its
 * chip and its one declared input in the composer: ?service=<id>; docs/gcp-integration-plan.md 6.6) and the
 * objective entry it will run against.
 * ctx.data: contracts/workbench/view.schema.json#/$defs/home.
 */
import { html } from '../../lib/html.js';
import { workbenchPage, paths } from '../workbench/shell.js';
import { composer } from '../workbench/composer.js';
import { servicesList } from '../workbench/services.js';
import { emblem } from '../workbench/art.js';
import { icon } from '../workbench/icons.js';
import { ui, pageCopy } from '../workbench/copy.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const blocked = d.run.canRun ? '' : (ui.composer.blocked[d.run.reason ?? 'needs-identity'] ?? '');
  return workbenchPage(ctx, {
    title: `${pageCopy.home.title} · ${ui.brand}`,
    where: { kind: 'home' },
    top: '',
    body: html`<section class="wb-landing" aria-labelledby="wb-hero-h">
      <div class="wb-landing-center">
        ${emblem()}
        <h1 class="wb-hero-h" id="wb-hero-h">${ui.home.title}</h1>
        <p class="wb-hero-sub">${ui.home.lede}</p>
        <div class="wb-slot-composer">${composer(d, { action: paths.home(), placeholder: ui.composer.placeholder })}</div>
        ${blocked ? html`<p class="wb-blocked-note">${icon('lock', 'wb-i-xs')}<span>${blocked}</span></p>` : ''}
        ${servicesList(d, paths.home())}
        <a class="wb-net-strip wb-state-${d.network.state}" href="${paths.network()}"><span class="wb-strip-mark" aria-hidden="true">${icon('network', 'wb-i-sm')}<span class="wb-dot"></span></span><span class="wb-strip-txt"><b>${ui.tag}</b><code>${d.network.capability}</code></span><span class="wb-go">${ui.home.view}${icon('arrow-right', 'wb-i-xs')}</span></a>
      </div>
      <p class="wb-footnote">${icon('shield', 'wb-i-xs')}<span>${ui.home.footnote}</span></p>
    </section>`,
  });
}
