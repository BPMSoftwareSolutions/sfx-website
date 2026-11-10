// @ts-check
import { html, raw } from '../../lib/html.js';
import { section } from '../components.js';
import { stageTour } from '../../content/stages.js';

/**
 * Previous / next navigation between product stages, with a progress track.
 * Used by the stage pages (intake, plan, agents, build); data from src/content/stages.js.
 * @param {string} href  the current stage path
 */
export function stageNav(href) {
  const { start, stages, end } = stageTour;
  const i = stages.findIndex((s) => s.href === href);
  if (i < 0) throw new Error(`stageNav: ${href} is not a stage in src/content/stages.js`);
  const prev = i === 0 ? start : stages[i - 1];
  const next = i === stages.length - 1 ? end : stages[i + 1];
  return section({
    className: 'p-stage-nav-section',
    body: html`<nav class="p-stage-nav" aria-label="Product stages" data-reveal>
  <a class="p-stage-link prev" href="${prev.href}"><span class="p-stage-dir">Previous</span><span class="p-stage-name">${prev.label}</span></a>
  <ol class="p-stage-track">
    ${stages.map((s) => html`<li><a href="${s.href}"${s.href === href ? raw(' aria-current="step"') : ''}>${s.label}</a></li>`)}
  </ol>
  <a class="p-stage-link next" href="${next.href}"><span class="p-stage-dir">Next</span><span class="p-stage-name">${next.label}</span></a>
</nav>`,
  });
}
