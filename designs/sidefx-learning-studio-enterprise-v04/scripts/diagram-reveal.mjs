// Learning diagrams on a page (DIAGRAMS.md 5 and 6). Both previews draw every diagram through this module, by reference:
// a section names its placement in data/diagram-placements.json, the placement names a diagram in data/diagrams/ and
// the flows it shows, and this module draws the figure: the animated SVG (an image with its own title and
// description), a picker when the diagram has several flows (one radio per flow; the stylesheet shows the picked
// flow's dot and dims what is off its path, with no script), a stop control, and a text version of every flow shown.
// A closed "Reveal flow" holds a figure where the section's text comes first. Styles: scripts/diagram-reveal.css.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { html, raw } from '../../../src/lib/html.js';
import { icon } from '../../../src/views/workbench/icons.js';
import { designDir, layoutDiagram, loadKit, renderDiagram } from './diagram.mjs';

const read = (p) => JSON.parse(readFileSync(join(designDir, p), 'utf8'));
const kit = loadKit();
const copy = read('data/copy.json').diagram;
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

/** Every placement, by section. */
export const placements = new Map(read('data/diagram-placements.json').sections.map((p) => [p.section, p]));
const specs = new Map();
/** A diagram spec by id, read once. */
export function diagramSpec(id) {
  if (!specs.has(id)) specs.set(id, read(`data/diagrams/${id}.json`));
  return specs.get(id);
}
/** The font the diagrams draw with, for a page's head. */
export const diagramFont = kit.theme.font.stylesheet;

/**
 * A diagram figure. o.flows: the flow ids to offer, in order (the first is picked); o.idPrefix: unique on the page;
 * o.tag: the evidence tag markup (a plain label otherwise); o.note: a sentence above the drawing; o.extra: more text
 * version (a lab's sketch).
 */
export function diagramFigure(id, o = {}) {
  const spec = diagramSpec(id);
  const L = layoutDiagram(spec, kit);
  const prefix = o.idPrefix ?? `dg-${id}`;
  const all = L.flows.map((f, i) => ({ ...f, n: i + 1 }));
  const shown = o.flows?.length ? o.flows.map((fid) => all.find((f) => f.id === fid)).filter(Boolean) : all;
  const picker = all.length > 1;
  const name = (nid) => L.nodes.get(nid).label;
  const walk = (f) => f.edges.map((eid) => L.edges.find((e) => e.id === eid)).filter(Boolean);
  // Drawn at the theme's page scale, so every diagram's type is one size wherever it fits.
  const svg = renderDiagram(spec, kit, { idPrefix: prefix, scale: kit.theme.page.scale });
  return html`<figure class="dg-figure" data-evidence="teaching-example" data-diagram="${id}"${o.section ? html` data-section="${o.section}"` : ''}>
    <figcaption class="dg-cap">${o.tag ?? html`<span class="dg-tag">${copy.tag}</span>`}<b>${spec.title}</b><span class="dg-meta">${copy.animated}</span></figcaption>
    ${o.note ? html`<p class="dg-note">${o.note}</p>` : ''}
    ${picker ? html`<fieldset class="dg-picks"><legend>${copy.trace}</legend>${shown.map((f, i) => html`<label class="dg-pick"><input type="radio" class="dg-pick-input" name="${prefix}-flow" value="${String(f.n)}"${i === 0 ? raw(' checked') : ''}><span>${f.label}</span></label>`)}</fieldset>` : ''}
    <div class="dg-frame" tabindex="0" role="region" aria-label="${spec.title}">${raw(svg)}</div>
    <div class="dg-tools"><label class="dg-stop"><input type="checkbox" class="dg-stop-input" data-dg-motion> ${copy.stop}</label><span class="dg-hint">${copy.motionNote}</span></div>
    <details class="dg-text"><summary>${icon('chev-right', 'wb-i-xs')}<span>${copy.text}</span></summary><div class="dg-text-body">
      ${L.groups.map((g) => html`<p><b>${g.label}${g.detail ? ` ${g.detail}` : ''}:</b> ${g.nodes.map(name).join(', ')}.${g.caption ? html` <span class="dg-muted">${g.caption}</span>` : ''}</p>`)}
      ${shown.map((f) => html`${picker ? html`<p class="dg-flow-name"><b>${f.label}</b></p>` : ''}<ol class="dg-steps">${walk(f).map((e) => html`<li>${fill(copy.step, { from: name(e.from), to: name(e.to) })}${e.label ? html` <span class="dg-muted">(${e.label.text})</span>` : ''}</li>`)}</ol>`)}
      ${L.notes.length ? html`<p>${L.notes.map((n, i) => html`${i ? ' ' : ''}<b>${name(n.node)}:</b> ${n.label}.`)}</p>` : ''}
      ${o.extra ?? ''}
    </div></details>
  </figure>`;
}

/** The figure a section's placement names, or nothing when the placement records none. */
export function diagramFor(section, o = {}) {
  const p = placements.get(section);
  if (!p) throw new Error(`No placement for ${section} in data/diagram-placements.json`);
  if (!p.diagram) return '';
  return diagramFigure(p.diagram, { flows: p.flows, section, idPrefix: `dg-${section.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`, ...o });
}

/** A closed "Reveal flow" holding a section's figure, or nothing when the placement records none. */
export function diagramReveal(section, context, o = {}) {
  const figure = diagramFor(section, o);
  if (!figure) return '';
  return html`<details class="dg-reveal" data-flow-reveal data-section="${section}"><summary>${icon('chev-right', 'wb-i-xs')}<span>${copy.reveal}<span class="visually-hidden"> ${fill(copy.revealFor, { context })}</span></span></summary><div class="dg-reveal-body">${figure}</div></details>`;
}
