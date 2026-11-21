// @ts-check
/**
 * A composition drawn in Spatial (?view=spatial; docs/estate-engineering-plan.md; designs/3d-estate-engineering; ctx.data spatial and
 * spatialCatalog, contracts/workbench/compose/spatial and spatial-catalog): every card as its capability's board on a floor you can
 * turn, the circuit its operations make drawn as small machines, the calls between the cards as quiet paths that light only while a
 * payload moves. This module draws the markup contracts/ui/workbench-estate-hooks.json names and public/js/workbench-estate.js reads:
 * the stage with its scene (data-ee-view) and the kinds it draws (data-ee-catalog), the canvas, every label, leader and tag (the server
 * draws every word; the script places, shows and marks them), the tools, the player and its text version, and the legend. It holds no
 * geometry, color or setting of its own: the settings are policy/workbench-estate's and the words content/workbench-estate's (CC14).
 *
 *   viewSwitch(d)    Flat and Spatial, as links, on every toolbar of a derived composition
 *   spatialStage(d)  the stage and everything beside it, and what a reader without the scene reads
 *
 * Picking a part is following its label's link to that card's inspector (?card=): it works without a script. What the run did not
 * keep is said where it would be drawn: a card with no circuit read, a run that cannot be read now, a port no kind names (consumer
 * stability C11: a machine not yet represented, never a stand-in).
 */
import { html, raw } from '../../../lib/html.js';
import { icon } from '../icons.js';
import { fill } from '../copy.js';
import { estateCopy } from '../../../content/workbench.js';
import { estateKinds, estateSettings } from '../../../policy/workbench-estate.js';
import { jsonAttribute } from '../../../policy/learning-spatial.js';
import { paths, labelsQuery } from './frame.js';
import { here } from './inspector.js';

/** The Spatial view's words (content/workbench-estate). @type {any} */
const W = estateCopy;
/** The scene's settings (policy/workbench-estate). @type {any} */
const S = estateSettings;

/**
 * Flat and Spatial: two links on the composition's own page, offered while it was derived from a run and holds a card (the only
 * composition the Spatial view draws). The selection and the outline stay as they are.
 * @param {any} d ctx.data (composition, selection, outline, view)
 */
export function viewSwitch(d) {
  if (!d.composition.derivedFrom || !d.composition.candidate.cards) return '';
  const at = paths.composition(d.composition.id);
  const kept = { card: d.selection.card, binding: d.selection.binding, ...(d.outline ? { outline: '1' } : {}) };
  const spatial = d.view === 'spatial';
  /** @param {string} ic @param {string} label @param {boolean} on @param {string} href */
  const link = (ic, label, on, href) => html`<a class="${on ? 'wb-cc-tool wb-cc-tool-wide is-on' : 'wb-cc-tool wb-cc-tool-wide'}" href="${href}"${on ? html` aria-current="true"` : ''}>${icon(ic, 'wb-i-sm')}<span>${label}</span></a>`;
  return html`<span class="wb-cc-tgroup" role="group" aria-label="${W.viewSwitch}">${link('figure', W.viewFlat, !spatial, paths.withQuery(at, kept))}${link('cube', W.viewSpatial, spatial, paths.withQuery(at, { ...kept, view: 'spatial' }))}</span>`;
}

/** A card's inspector, where a part's label leads (and where a pick on the scene goes). @param {any} d @param {string} card */
const inspect = (d, card) => (d.sceneAddress ?? ((/** @type {any} */ query) => here(d, query)))({ card, binding: undefined });

/**
 * The words a card's circuit is said in: how many operations it draws, that the run did not execute it, or that the run cannot be read.
 * @param {any} v the view data @param {any} card
 */
const circuitSaid = (v, card) => (card.circuit.state === 'read'
  ? fill(W.circuitSays, { n: card.circuit.scenarios.reduce((/** @type {number} */ n, /** @type {any} */ s) => n + s.operations.length, 0) })
  : v.run.state === 'unread' ? W.circuitUnread : W.circuitNone);

/** What an operation is, in the words of its port's kind: its name, or that no kind names the port. @param {any} op */
const machine = (op) => (op.kind in estateKinds ? estateKinds[op.kind].label : fill(W.notRepresented, { port: op.kind }));

/**
 * Every label over the scene, and the leaders from each part's foot to its label: a plate label for each card that holds others, a
 * pill for each card and each operation of every circuit read, a tag for each port, a tag for each link the run named. The script
 * places them, shows the ones the selection and the labels call for, and hides the layer when the labels are off.
 * @param {any} d ctx.data (spatial)
 */
function labels(d) {
  const v = d.spatial;
  /** @type {Map<string, any>} */
  const byId = new Map(v.cards.map((/** @type {any} */ c) => [c.id, c]));
  const holders = [...new Set(v.cards.map((/** @type {any} */ c) => c.within).filter(Boolean))];
  const parts = v.cards.flatMap((/** @type {any} */ c) => [c.id, ...(c.circuit.scenarios ?? []).flatMap((/** @type {any} */ s) => s.operations.map((/** @type {any} */ op) => `${c.id}:${op.id}`))]);
  const cardPill = (/** @type {any} */ c) => html`<a class="ee-pill" data-ee-part="${c.id}" href="${inspect(d, c.id)}" title="${circuitSaid(v, c)}"><span class="ee-pill-name">${c.capabilityId}</span>${c.circuit.state === 'read' ? '' : html`<small class="ee-pill-kind">${v.run.state === 'unread' ? W.circuitUnread : W.circuitNone}</small>`}</a>`;
  const opPill = (/** @type {any} */ c, /** @type {any} */ op) => html`<a class="ee-pill" data-ee-part="${c.id}:${op.id}" href="${inspect(d, c.id)}" title="${op.label}"><span class="ee-pill-name">${op.label}</span><small class="ee-pill-kind">${machine(op)}</small>${op.calls ? html`<small class="ee-pill-kind">${W.callsWord} ${op.calls.map((/** @type {string} */ id) => /** @type {any} */ (byId.get(id)).capabilityId).join(', ')}</small>` : ''}</a>`;
  return html`<div class="${v.program ? 'ee-labels ee-shot-labels' : 'ee-labels'}"${v.labels ? '' : raw(' hidden')}><svg class="ee-leaders" aria-hidden="true" focusable="false">${parts.map((/** @type {string} */ id) => html`<line data-ee-leader="${id}"></line><circle data-ee-tip="${id}"></circle>`)}</svg>${holders.map((/** @type {any} */ id) => html`<a class="ee-plate-label" data-ee-plate="${id}" href="${inspect(d, id)}">${/** @type {any} */ (byId.get(id)).capabilityId}</a>`)}${v.cards.map((/** @type {any} */ c) => html`${cardPill(c)}${(c.circuit.scenarios ?? []).flatMap((/** @type {any} */ s) => s.operations).map((/** @type {any} */ op) => opPill(c, op))}`)}${v.cards.flatMap((/** @type {any} */ c) => c.ports.map((/** @type {any} */ p) => html`<span class="ee-tag" data-ee-port="${c.id}.${p.id}">${p.contractId}</span>`))}${v.links.filter((/** @type {any} */ l) => l.label).map((/** @type {any} */ l) => html`<span class="ee-link-tag" data-ee-link="${l.id}">${l.label}</span>`)}</div>`;
}

/**
 * The tools over the scene (policy tools): the controls every Spatial diagram carries, as the Learning Studio's figures have them (Top view,
 * Tilted view, Zoom out, Zoom in, Fit, Expand), and Labels. A camera view's tool is pressed while the camera stands at it. Expand stays pressed
 * while the scene is laid over the view, its label then data-ee-on's and its icon its pressedIcon. Labels is a link (?labels, written only where it
 * differs from the policy default; the other state leads, this one in data-ee-alt, so the script can keep the choice without a reload).
 * @param {any} d ctx.data (spatial, spatialCatalog, selection, outline)
 */
function tools(d) {
  const v = d.spatial, views = d.spatialCatalog.camera.presets;
  const address = d.sceneAddress ?? ((/** @type {any} */ query) => here(d, query));
  const labels = (/** @type {boolean} */ shown) => v.program ? { labels: shown ? 'on' : 'off' } : labelsQuery(shown);
  const kept = { card: d.selection.card, binding: d.selection.binding };
  /** @param {{id: string, icon: string, key: string, pressedIcon?: string}} t */
  const tool = (t) => {
    const label = W.tools[t.id];
    const title = fill(W.toolTitle, { label, key: t.key });
    if (t.id === 'labels') return html`<a class="wb-icon-btn ee-tool" data-ee-tool="${t.id}" href="${address({ ...kept, labels: undefined, ...labels(!v.labels) })}" data-ee-alt="${address({ ...kept, labels: undefined, ...labels(v.labels) })}" aria-pressed="${v.labels ? 'true' : 'false'}" aria-label="${label}" title="${title}">${icon(t.icon, 'wb-i-sm')}</a>`;
    if (t.pressedIcon) return html`<button type="button" class="wb-icon-btn ee-tool" data-ee-tool="${t.id}" aria-pressed="false" aria-label="${label}" title="${title}" data-ee-off="${label}" data-ee-on="${W.collapse}">${icon(t.icon, 'wb-i-sm ee-tool-off')}${icon(t.pressedIcon, 'wb-i-sm ee-tool-on')}</button>`;
    return html`<button type="button" class="wb-icon-btn ee-tool" data-ee-tool="${t.id}"${t.id in views ? raw(` aria-pressed="${t.id === v.layout.camera ? 'true' : 'false'}"`) : ''} aria-label="${label}" title="${title}">${icon(t.icon, 'wb-i-sm')}</button>`;
  };
  return html`<div class="ee-tools" role="toolbar" aria-label="${W.toolbar}">${S.tools.map(tool)}</div>`;
}

/** Whether there is a flow to play: a circuit read, its machines to move through (and the run's calls between the cards, when it made any). @param {any} v */
const playable = (v) => v.cards.some((/** @type {any} */ c) => c.circuit.state === 'read');

/**
 * Play, and its text version: the dot moves through the circuits machine to machine and along each call (the script's legs), and the
 * run's calls are listed in the order it made them, a sentence to a call. A projection of what was read; nothing is admitted and nothing
 * more is read. Drawn while a circuit is read.
 * @param {any} v the view data
 */
function player(v, /** @type {string[]} */ stepText) {
  if (!(v.program ? v.program.length : playable(v))) return '';
  /** @type {Map<string, any>} */
  const cardOf = new Map(v.cards.map((/** @type {any} */ c) => [c.id, c]));
  /** @type {Map<string, any>} */
  const linkOf = new Map(v.links.map((/** @type {any} */ l) => [l.id, l]));
  const said = (/** @type {any} */ l) => `${cardOf.get(l.from.card).capabilityId}${l.from.operation ? `: ${l.from.operation}` : ''} ${W.callsWord} ${cardOf.get(l.to.card).capabilityId}`;
  return html`<div class="ee-player" role="group" aria-label="${W.player}"><button type="button" class="wb-btn wb-btn-ghost wb-btn-sm ee-step-btn" data-ee-step="play" aria-pressed="false">${icon('play', 'ee-when-off')}${icon('pause', 'ee-when-on')}<span class="ee-when-off">${W.play}</span><span class="ee-when-on">${W.pause}</span></button><button type="button" class="wb-btn wb-btn-ghost wb-btn-sm ee-step-btn" data-ee-step="restart">${icon('refresh')}${W.restart}</button><span class="ee-step-count" data-ee-count="${W.stepOf}"></span><p class="ee-status" aria-live="polite"></p><ol class="ee-steps">${(stepText ?? (v.flow ? v.flow.steps : []).map((/** @type {string[]} */ step) => step.map((id) => said(linkOf.get(id))).join(' · '))).map((/** @type {string} */ step) => html`<li>${step}</li>`)}</ol></div>`;
}

/**
 * What each line and light on the scene means: the wire states the bindings drawn use, the kinds of call the links use, and the light
 * a payload's exchange makes while the run plays. Said empty when nothing with a line or a light is drawn.
 * @param {any} v the view data
 */
function legend(v) {
  const wires = [...new Set(v.bindings.map((/** @type {any} */ b) => b.state))];
  const links = [...new Set(v.links.map((/** @type {any} */ l) => l.kind))];
  const lights = playable(v) ? [S.lights.exchange] : [];
  /** @param {string} group @param {string} heading @param {string[]} ids @param {Record<string, string>} words */
  const section = (group, heading, ids, words) => (ids.length
    ? html`<div role="group" aria-label="${heading}"><b>${heading}</b><ul>${ids.map((id) => html`<li><span class="ee-swatch" data-ee-swatch="${group}:${id}"></span>${words[id]}</li>`)}</ul></div>`
    : '');
  return html`<section class="ee-legend" aria-label="${W.legend}">${wires.length + links.length + lights.length
    ? html`${section('wires', W.legendWires, /** @type {string[]} */ (wires), W.wires)}${section('links', W.legendLinks, /** @type {string[]} */ (links), W.links)}${section('lights', W.legendLights, lights, W.lights)}`
    : html`<p>${W.legendEmpty}</p>`}</section>`;
}

/**
 * The stage: the root that carries the kinds the page draws, the scene and its viewport (canvas, labels, tools), the player and the
 * legend beside it, and the note a reader without the scene sees, with the cards as links to their inspectors (the script hides it
 * once the scene is drawn).
 * @param {any} d ctx.data (spatial, spatialCatalog, selection, outline)
 */
export function spatialStage(d) {
  const v = d.spatial;
  return html`<div class="ee-root" data-ee-catalog=${raw(`'${jsonAttribute(d.spatialCatalog)}'`)}>
    <div class="ee-stage" data-ee-view=${raw(`'${jsonAttribute(v)}'`)}>
      <div class="ee-frame" tabindex="0" role="region" aria-label="${W.viewport}"><canvas class="ee-canvas" role="img" aria-label="${W.canvas}"></canvas>${v.program ? '' : labels(d)}${tools(d)}</div>
    </div>
    ${v.program ? labels(d) : ''}
    ${player(v, d.stepText)}${legend(v)}
    <div class="ee-note"><p>${W.noScene}</p><ul aria-label="${W.cardsList}">${v.cards.map((/** @type {any} */ c) => html`<li><a href="${inspect(d, c.id)}">${c.capabilityId}</a></li>`)}</ul></div>
  </div>`;
}
