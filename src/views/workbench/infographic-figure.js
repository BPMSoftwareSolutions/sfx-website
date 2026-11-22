// @ts-check
/**
 * A Reveal flow's figure in one of its layouts (designs/infographic-layer, approved by the owner 2026-11-22): the infographic or sheet
 * that is that layout of the diagram (src/policy/infographic.js), drawn at rest as one SVG by the layer's renderer, with its Layout
 * drop-down, Flat | Spatial and Dark | Light in its bar, its trace chips, its camera and time controls, its Spatial view (the scene
 * layer's own figure of the same infographic, ./scene-figure.js) and its text version. Without a script it is the drawing at rest,
 * the parts off the picked trace dimmed, every switch a link or a form; public/js/infographic.js plays it from the data it carries
 * (data-ig-data) on the scene layer's clock. Every word comes from the layer's words, every glyph is the workbench's own.
 *
 *   infographicFigure(paths, project, diagram, state)   the figure's HTML, or null for a diagram the layer offers no layouts on
 */
import { html, raw } from '../../lib/html.js';
import { expand, timeOf, stepWords, fill } from '../../lib/infographic/engine.js';
import { drawSvg, dimOf } from '../../lib/infographic/draw.js';
import { sheetOf } from '../../lib/infographic/sheet.js';
import { infographicLayer as L, layoutsOf } from '../../policy/infographic.js';
import { jsonAttribute } from '../../policy/learning-spatial.js';
import { icon } from './icons.js';
import { sceneFigure } from './scene-figure.js';

/**
 * What the figure stands at when drawn: the query's members a Reveal flow carries (contracts/query/workbench-learning v5).
 * @typedef {{ layout?: string, trace?: string, step?: string, t?: string, view?: string, theme?: string, play?: string, tour?: string, expand?: string, part?: string }} FigureState
 */

/** An address with one more of its query's members. @param {string} url @param {string} key @param {string} value */
const withParam = (url, key, value) => `${url}${url.includes('?') ? '&' : '?'}${key}=${encodeURIComponent(value)}`;

/**
 * The data the figure carries for its runtime: its time on the scene layer's clock, where each thing stands and how its type moves,
 * the channels, camera, controls' settings and words, and what it starts at.
 * @param {any} X @param {any} time @param {Record<string, unknown>} start
 */
function figureData(X, time, start) {
  const Tk = X.look.tokens;
  /** @type {Record<string, any>} */
  const types = {};
  /** @type {Record<string, any>} */
  const things = {};
  for (const t of X.things) {
    const type = L.types[t.object], vars = { ...(type.defaults ?? {}), ...(t.vars ?? {}) };
    if (type.rig && !types[t.object]) types[t.object] = { joints: type.rig.joints.map((/** @type {any} */ j) => ({ id: j.id, type: j.type, axis: j.axis ?? null, home: j.home, parent: j.parent ?? null })), actions: type.rig.actions };
    const [x, y, w, h] = t.box;
    const pivots = Object.fromEntries((type.rig?.joints ?? []).filter((/** @type {any} */ j) => j.at).map((/** @type {any} */ j) => [j.id, [x + dimOf(j.at[0], { w, h, tokens: Tk, vars }), y + dimOf(j.at[1], { w, h, tokens: Tk, vars })]]));
    things[t.id] = { box: t.box, type: t.object, pivots, ...(t.artwork?.backdrop ? { backdrop: true } : {}) };
  }
  const trail = L.types[X.dot].trail, d = (/** @type {any} */ v) => dimOf(v, { w: 0, h: 0, tokens: Tk, vars: {} });
  const W = L.words;
  return {
    id: X.id, W: X.W, H: X.H, trace: X.trace, dim: X.look.dim,
    scene: time.scene, settings: time.settings, opened: time.opened,
    flows: time.options.map((/** @type {any} */ o) => ({ id: o.id, label: o.label, from: o.from, to: o.to,
      chapters: time.scene.chapters.filter((/** @type {any} */ c) => c.start >= o.from && c.start < o.to).map((/** @type {any} */ c) => c.id) })),
    captions: X.time.captions ?? false, tour: Boolean(X.time.tour ?? L.layer.time.tour),
    things, types, channels: L.layer.channels, camera: L.layer.camera, time: L.layer.time, parallax: X.ig.backdrop?.parallax ?? 0,
    dot: { count: Math.round(d(trail.count)), lag: d(trail.lag) }, flow: { arrive: L.layer.flow.arrive, pick: L.layer.flow.pick },
    words: { speed: W.speed, stepOf: W.spatial?.stepOf ?? '{k} / {n}', play: W.spatial?.play, pause: W.spatial?.pause, still: W.stillHint, opening: W.opening },
    start,
  };
}

/** The infographic read as text: its frames and what is in them, and each trace's steps in the Learning Studio's words. @param {any} X */
function textVersion(X) {
  const W = L.words, things = new Map(X.things.map((/** @type {any} */ t) => [t.id, t]));
  const name = (/** @type {string} */ tid) => { const t = things.get(tid); return t?.label ?? t?.lines?.join(' ') ?? tid; };
  const links = new Map(X.links.map((/** @type {any} */ l) => [l.id, l]));
  return html`<details class="ig-text"><summary>${icon('chev-right', 'wb-i-xs')}<span>${W.text}</span></summary>
      ${X.spec ? html`<ul class="ig-text-frames">${X.spec.groups.map((/** @type {any} */ g) => html`<li><b>${g.label}</b>: ${g.nodes.map(name).join(', ')}</li>`)}</ul>` : ''}
      ${X.flows.map((/** @type {any} */ f) => html`<p class="ig-text-flow"><b>${f.label}</b></p><ol class="ig-text-steps">${f.steps.map((/** @type {string[]} */ s) => html`<li>${stepWords(L, X, s.map((lid) => links.get(lid)))}</li>`)}</ol>`)}
    </details>`;
}

/**
 * The figure of a Reveal flow's diagram in a layout, at the state its address carries; null when the layer offers the diagram no layouts.
 * @param {string} flowUrl the Reveal flow's own address (its route, no query) @param {string} diagram @param {FigureState} state
 */
export function infographicFigure(flowUrl, diagram, state) {
  const list = layoutsOf(diagram);
  if (!list.length) return null;
  const W = L.words, Y = L.layer.layouts;
  const y = list.find((x) => x.layout === state.layout) ?? list.find((x) => x.layout === Y.default) ?? list[0];
  const theme = L.layer.themes.list.some((/** @type {any} */ x) => x.id === state.theme) ? /** @type {string} */ (state.theme) : null;
  const sheet = y.kind === 'sheet';
  /** @type {{ X: any, time: any }} */
  let laid;
  if (sheet) laid = sheetOf(L, y.id, { ...(theme ? { theme } : {}) });
  else { const X = expand(L, y.id, { ...(state.trace ? { trace: state.trace } : {}), ...(theme ? { theme } : {}) }); laid = { X, time: timeOf(L, X) }; }
  const { X, time } = laid;
  const shownTheme = X.look.theme;
  const part = state.part ?? `ig-${diagram}`;
  // The figure's own address in this layout and theme; the trace chips, the views and the themes are links to it with one member more.
  const here = withParam(withParam(withParam(flowUrl, 'layout', y.layout), 'part', part), 'theme', shownTheme);
  const step = state.step ? Number(state.step) : undefined;
  const at = state.t ? Number(state.t) : undefined;
  const start = {
    ...(X.flows.some((/** @type {any} */ f) => f.id === state.trace) ? { trace: state.trace } : {}),
    ...(step ? { step } : {}), ...(at !== undefined && Number.isFinite(at) ? { t: at } : {}),
    ...(state.view === 'spatial' ? { view: 'spatial' } : {}), ...(state.play ? { play: true } : {}),
    ...(state.tour === 'off' ? { tour: false } : {}), ...(state.expand ? { expand: true } : {}),
  };
  const data = figureData(X, time, start);
  const svg = drawSvg(X, { prefix: part });
  const sp = sceneFigure(X, time);
  const follows = Boolean((X.direction?.rules ?? L.layer.direction.rules).length);
  /** A camera tool: one the data marks a toggle says whether it is on. @param {any} c */
  const tool = (c) => html`<button type="button" class="wb-icon-btn ig-tool" data-ig-tool="${c.id}" aria-label="${c.label}" title="${c.label}"${c.toggle ? raw(' aria-pressed="false"') : ''}>${icon(c.glyph, 'wb-i-sm')}</button>`;
  /** A time control: a toggle carries its words for each state; one with a pressed glyph (Play) shows it while pressed. @param {any} c @param {string} [more] */
  const timeControl = (c, more = '') => {
    const word = c.shows === 'speed' ? fill(W.speed, { speed: L.layer.time.speeds[0] }) : c.shows === 'label' ? c.label : '';
    const glyphs = c.pressedGlyph ? html`${icon(c.glyph, 'wb-i-sm ig-when-off')}${icon(c.pressedGlyph, 'wb-i-sm ig-when-on')}`
      : html`${icon(c.glyph, 'wb-i-sm')}${word ? html`<span class="ig-word" data-ig-word>${word}</span>` : ''}`;
    return html`<button type="button" class="wb-icon-btn ig-tool${more ? ` ${more}` : ''}" data-ig-time="${c.id}"${c.toggle ? html` aria-pressed="false" data-ig-label-off="${c.label}" data-ig-label-on="${c.pressedLabel ?? c.label}"` : ''} aria-label="${c.label}" title="${c.label}">${glyphs}</button>`;
  };
  const timeControls = L.layer.controls.time.filter((/** @type {any} */ c) => (c.needs === 'direction' ? follows : c.needs === 'chapters' ? time.scene.chapters.length > 0 : true));
  const tour = L.layer.controls.tour;
  const traces = X.flows.length > 1 && !sheet ? html`<nav class="ig-traces" aria-label="${W.trace}"><span class="ig-traces-word">${W.trace}</span>
      ${X.flows.map((/** @type {any} */ f) => html`<a class="ig-trace" href="${withParam(here, 'trace', f.id)}" data-ig-trace="${f.id}"${f.id === X.trace ? raw(' aria-current="true"') : ''}>${f.label}</a>`)}
      ${tour ? timeControl(tour, 'ig-tour') : ''}</nav>` : '';
  const spatial = sp.found.length
    ? html`<div class="ig-spatial" data-ig-spatial hidden><p class="ig-note">${W.spatialRefused}</p><ul class="ig-found">${sp.found.map((x) => html`<li>${x}</li>`)}</ul></div>`
    : html`<div class="ig-spatial" data-ig-spatial hidden>${raw(sp.figure)}${sp.flatOnly.length ? html`<p class="ig-note">${fill(W.flatOnly, { art: sp.flatOnly.join(', ') })}</p>` : ''}</div>`;
  return html`<figure class="ig-figure${sheet ? ' is-sheet' : ''}" data-ig-figure data-diagram="${diagram}" data-theme="${shownTheme}" data-ig-part="${part}" data-ig-data='${raw(jsonAttribute(data))}'>
    <figcaption class="ig-cap">
      ${X.tag ? html`<span class="ig-tag">${W.tag}</span>` : ''}<span class="ig-title">${X.title}</span>
      ${X.flows.length ? html`<span class="ig-meta">${sheet ? fill(W.panels, { n: X.flows.length }) : W.animated}</span>` : ''}
      <form class="ig-layout" method="get" action="${flowUrl}">
        <label class="ig-layout-label"><span>${W.layout}</span><select name="layout" data-ig-layout>${list.map((x) => html`<option value="${x.layout}" title="${x.about}"${x.layout === y.layout ? raw(' selected') : ''}>${x.label}</option>`)}</select></label>
        <input type="hidden" name="part" value="${part}">${X.flows.some((/** @type {any} */ f) => f.id === state.trace) ? html`<input type="hidden" name="trace" value="${state.trace}">` : ''}
        <button type="submit" class="wb-btn wb-btn-ghost wb-btn-sm ig-layout-go" data-ig-layout-go>${W.layoutGo}</button>
      </form>
      <nav class="ig-views" aria-label="${W.views}">
        <a class="ig-view" href="${here}" data-ig-view="flat" aria-current="page">${W.spatial.flat}</a>
        <a class="ig-view" href="${withParam(here, 'view', 'spatial')}" data-ig-view="spatial">${W.spatial.spatial}</a>
      </nav>
      <nav class="ig-views ig-themes" aria-label="${W.theme}">${L.layer.themes.list.map((/** @type {any} */ t) => html`<a class="ig-view" href="${withParam(withParam(withParam(flowUrl, 'layout', y.layout), 'part', part), 'theme', t.id)}" data-ig-theme="${t.id}"${t.id === shownTheme ? raw(' aria-current="page"') : ''}>${t.label}</a>`)}</nav>
    </figcaption>
    ${traces}
    <div class="ig-frame" data-ig-frame tabindex="0" role="region" aria-label="${X.title}">
      ${raw(svg)}
      <p class="ig-caption" data-ig-caption aria-live="polite" hidden></p>
      <div class="ig-toolbar" role="toolbar" aria-label="${W.camera}">${L.layer.controls.camera.map(tool)}<span class="ig-sep" aria-hidden="true"></span><span role="group" aria-label="${W.time}">${timeControls.map((/** @type {any} */ c) => timeControl(c))}</span></div>
      <p class="ig-step" data-ig-step aria-live="off"></p>
    </div>
    ${spatial}
    <div class="ig-tools" data-ig-tools><label class="ig-still"><input type="checkbox" data-ig-still> ${W.stop}</label><span class="ig-hint">${W.hint}</span></div>
    ${textVersion(X)}
  </figure>`;
}

/** The layouts a Reveal flow of a diagram offers, for the studio's own figure's drop-down. */
export { layoutsOf };
