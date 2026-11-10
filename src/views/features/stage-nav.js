// @ts-check
import { html, raw } from '../../lib/html.js';
import { section } from '../components.js';
import { stageTour } from '../../content/stages.js';

/**
 * Previous / next navigation between product stages, with a progress track. The current stage is
 * the page being rendered; stage data comes from src/content/stages.json and the labels from the
 * page content. Contract: contracts/content/features/stage-nav.schema.json
 * @param {{label: string, previous: string, next: string}} p
 * @param {import('../blocks/index.js').Env} env
 */
export function stageNav(p, env) {
  const href = env.ctx.path;
  const { start, stages, end } = stageTour;
  const i = stages.findIndex((s) => s.href === href);
  if (i < 0) throw new Error(`stage-nav: ${href} is not a stage in src/content/stages.json`);
  const prev = i === 0 ? start : stages[i - 1];
  const next = i === stages.length - 1 ? end : stages[i + 1];
  return section({
    className: 'p-stage-nav-section',
    body: html`<nav class="p-stage-nav" aria-label="${p.label}" data-reveal>
  <a class="p-stage-link prev" href="${prev.href}"><span class="p-stage-dir">${p.previous}</span><span class="p-stage-name">${prev.label}</span></a>
  <ol class="p-stage-track">
    ${stages.map((s) => html`<li><a href="${s.href}"${s.href === href ? raw(' aria-current="step"') : ''}>${s.label}</a></li>`)}
  </ol>
  <a class="p-stage-link next" href="${next.href}"><span class="p-stage-dir">${p.next}</span><span class="p-stage-name">${next.label}</span></a>
</nav>`,
  });
}
