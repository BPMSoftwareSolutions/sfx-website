// @ts-check
/**
 * Product hub features: the flow pipeline (hero visual) and the stage cards. Stage data comes from
 * src/content/stages.json; labels from the page content.
 * Contracts: contracts/content/features/{flow-pipeline,stage-cards}.schema.json
 */
import { html, raw } from '../../lib/html.js';
import { icon } from '../components.js';
import { stages } from '../../content/stages.js';

/**
 * intent → contract → execution → evidence → gates → reviewable output
 * @param {{label: string, steps: {title: string, state: string}[]}} p
 */
export function flowPipeline(p) {
  return html`<div class="p-pipeline" role="img" aria-label="${p.label}">
  ${p.steps.map(
    (s, i) => html`<div class="p-pipe-step"><span class="p-pipe-n">${String(i + 1).padStart(2, '0')}</span><strong>${s.title}</strong><span class="p-pipe-state">${s.state}</span></div>`
  )}
</div>`;
}

/** Small decorative illustration per stage (inline SVG, aria-hidden; styled by product.css). */
const MINI = /** @type {Record<string, string>} */ ({
  '/intake':
    '<rect class="m-line" x="8" y="8" width="70" height="8" rx="4"/><rect class="m-line" x="8" y="24" width="56" height="8" rx="4"/><rect class="m-line" x="8" y="40" width="64" height="8" rx="4"/><path class="m-stroke" d="M84 12c14 0 14 16 26 16M84 28h26M84 44c14 0 14-16 26-16"/><circle class="m-accent" cx="114" cy="28" r="6"/>',
  '/plan':
    '<rect class="m-line" x="8" y="8" width="52" height="8" rx="4"/><rect class="m-accent" x="34" y="24" width="60" height="8" rx="4"/><rect class="m-dash" x="70" y="40" width="50" height="8" rx="4"/><path class="m-stroke" d="M60 12h8v16M94 28h6v16"/>',
  '/agents':
    '<circle class="m-ring" cx="64" cy="28" r="22"/><circle class="m-accent" cx="64" cy="28" r="8"/><circle class="m-gold" cx="86" cy="28" r="4"/><circle class="m-teal" cx="48" cy="12" r="3.5"/><circle class="m-line" cx="50" cy="46" r="3"/>',
  '/build':
    '<path class="m-stroke" d="M16 10v36M16 18c0 12 30 6 30 22M46 40h30"/><circle class="m-line" cx="16" cy="10" r="5"/><circle class="m-line" cx="16" cy="46" r="5"/><circle class="m-accent" cx="46" cy="40" r="5"/><circle class="m-teal" cx="80" cy="40" r="6"/><path class="m-check" d="m77 40 2.2 2.2 4-4.4"/><rect class="m-line" x="94" y="36" width="26" height="8" rx="4"/>',
});

/**
 * One card per product stage, linking to the stage page.
 * @param {{moreLabel: string}} p
 */
export function stageCards(p) {
  return html`<div class="p-stages">${stages.map(
    (s) => html`<article class="p-stage-card" data-reveal>
  <svg class="p-mini" viewBox="0 0 128 56" aria-hidden="true">${raw(MINI[s.href] ?? '')}</svg>
  <div class="p-stage-head">${icon(s.icon)}<span class="fig">${s.fig}</span></div>
  <h3>${s.label}</h3>
  <p>${s.text}</p>
  <a class="p-more" href="${s.href}">${p.moreLabel} ${s.label}<span aria-hidden="true"> →</span></a>
</article>`
  )}</div>`;
}
