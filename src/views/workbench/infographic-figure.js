// @ts-check
/**
 * The Learning Studio's teaching figure (designs/infographic-layer, approved by the owner 2026-11-22): every diagram the studio places, at every
 * placement, is the infographic layer's figure of it. A placement names the diagram, where it stands (its section), the flows it offers in its
 * order, the trace it opens on, the edges a piece of code carries out (focus), a note above the drawing and more text after the text version.
 * The figure draws the diagram in the layout its address asks for (src/policy/infographic.js: every diagram has every layout), as one SVG at
 * rest by the layer's renderer, with its Layout drop-down, Flat | Spatial and Dark | Light in its bar, its trace chips for the flows offered,
 * its camera and time controls, its Spatial view (the scene layer's own figure of the same infographic, ./scene-figure.js), its text version
 * and the legend of what its lines and outlines mean. Without a script it is the drawing at rest, the parts off the picked trace dimmed and
 * the edges in focus marked, every switch a link or a form; public/js/infographic.js plays it from the data it carries (data-ig-data) on the
 * scene layer's clock and builds each swap from the address it carries (data-ig-href). Every word comes from the layer's words, every glyph is
 * the workbench's own.
 *
 *   learningFigure(placement, state)   the figure's HTML, open in the page (or on a page of its own, at the state its address carries)
 *   lazyFigure(placement)              what a closed Reveal flow holds where the figure goes: a link to the figure's address, which
 *                                      public/js/infographic.js fetches and puts in its place when the Reveal flow first opens
 *   stepWords(step, marked)            one step of a flow in words, an edge a piece of code carries out marked
 */
import { html, raw } from '../../lib/html.js';
import { expand, timeOf, fill } from '../../lib/infographic/engine.js';
import { drawSvg, dimOf } from '../../lib/infographic/draw.js';
import { sheetOf } from '../../lib/infographic/sheet.js';
import { layoutsFor, withDiagram } from '../../lib/infographic/layouts.js';
import { steps as stepsOf } from '../../lib/learning-diagram.js';
import { learningCopy } from '../../content/workbench.js';
import { infographicLayer as L } from '../../policy/infographic.js';
import { diagramKit, learningDiagrams } from '../../policy/learning-diagram.js';
import { jsonAttribute, figurePrefix } from '../../policy/learning-spatial.js';
import { icon } from './icons.js';
import { fillHtml } from './copy.js';
import { paths } from './shell.js';
import { sceneFigure } from './scene-figure.js';

/**
 * What the figure stands at when drawn: the query's members its address carries (contracts/query/workbench-learning, contracts/query/scene-builder).
 * @typedef {{ layout?: string, trace?: string, step?: string, t?: string, view?: string, theme?: string, play?: string, tour?: string, expand?: string, part?: string }} FigureState
 */
/**
 * Where a diagram stands: the Learning Studio's diagram by id, or a declared one (a Scene Builder's landed scene: its spec and the object type
 * of each node) with the address of the page that draws it; its section (a stable name); the flows it offers by id, in its order (all the
 * diagram's own when absent); the trace it opens on (the first offered when absent); the edges in focus; a sentence above the drawing; more text
 * after the text version.
 * @typedef {{ diagram: string | { id: string, title: string, spec: any, objects: Record<string, string> }, section: string, part?: string, href?: string, flows?: string[], trace?: string, focus?: string[], note?: unknown, extra?: unknown }} Placement
 */

/** The studio's words for a step and what its edge means (the learning copy's diagram words, the layer's own over them). @type {any} */
const W = L.words;

/**
 * One step of a flow in words: each edge's ends, its label and what it means; a fork's or a join's edges together. An edge the code beside a
 * Reveal flow carries out is marked.
 * @param {{id: string, from: string, to: string, label: string | null, means: string}[]} step @param {ReadonlySet<string>} [marked]
 */
export const stepWords = (step, marked) => {
  const said = step.map((s) => {
    const words = html`${fill(W.step, { from: s.from, to: s.to })} <span class="dg-muted">(${s.label ? `${s.label} · ` : ''}${W.meanings.edges[s.means]})</span>`;
    return marked?.has(s.id) ? html`<mark class="dg-mark">${words}</mark>` : words;
  });
  return step.length > 1 ? fillHtml(W.together, { edges: said.map((x, i) => html`${i ? '; ' : ''}${x}`) }) : said[0];
};

/** An address with the members given set in its query. @param {string} address @param {Record<string, string>} members */
const withMembers = (address, members) => {
  const [path, query = ''] = address.split('?');
  const q = new URLSearchParams(query);
  for (const [k, v] of Object.entries(members)) q.set(k, v);
  const s = q.toString();
  return s ? `${path}?${s}` : path;
};

/**
 * The diagram a placement names, with what the figure reads of it: its text (groups, flows' steps, notes), its spec, the layer that lays it out
 * (the shared one, or one that reads a declared diagram for this call) and the address it is drawn at.
 * @param {Placement} placement
 */
function diagramOf(placement) {
  const d = placement.diagram;
  const declared = typeof d === 'string' ? null : d;
  const known = declared ? null : /** @type {import('../../policy/learning-diagram.js').LearningDiagram} */ (learningDiagrams.get(/** @type {string} */ (d)));
  const id = declared ? declared.id : /** @type {string} */ (d);
  const all = (known?.steps ?? stepsOf(/** @type {any} */ (declared).spec, diagramKit));
  const offered = placement.flows ?? all.flows.map((/** @type {{id: string}} */ f) => f.id);
  const part = placement.part ?? figurePrefix(placement.section);
  // The figure's own address: the flow page of a studio diagram, the page's own for a declared one, with the placement's own members.
  const members = {
    ...(declared ? {} : { part }),
    ...(placement.flows && placement.flows.join() !== all.flows.map((/** @type {{id: string}} */ f) => f.id).join() ? { flows: placement.flows.join(',') } : {}),
    ...(placement.trace ? { trace: placement.trace } : {}),
    ...(placement.focus?.length ? { focus: placement.focus.join(',') } : {}),
  };
  const base = declared ? /** @type {string} */ (placement.href) : paths.learningFlow(learningCopy.project, id);
  return {
    id, title: declared ? declared.title : /** @type {any} */ (known).title, spec: declared ? declared.spec : /** @type {any} */ (known).spec, text: all, offered, part,
    layer: declared ? withDiagram(L, declared) : L, href: withMembers(base, members),
  };
}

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

/**
 * The diagram read as text: its groups and what is in them, and for each flow offered (its name when the diagram has several) its steps in the
 * studio's words, an edge in focus marked; then the notes, and the placement's extra last.
 * @param {ReturnType<typeof diagramOf>} D @param {ReadonlySet<string>} marked @param {unknown} extra
 */
function textVersion(D, marked, extra) {
  const text = D.text, several = text.flows.length > 1;
  const shown = D.offered.map((/** @type {string} */ id) => text.flows.find((/** @type {{id: string}} */ f) => f.id === id));
  return html`<details class="ig-text"><summary>${icon('chev-right', 'wb-i-xs')}<span>${W.text}</span></summary><div class="ig-text-body">
      ${text.groups.map((/** @type {any} */ g) => html`<p><b>${g.label}${g.detail ? ` ${g.detail}` : ''}:</b> ${g.nodes.join(', ')}.${g.caption ? html` <span class="dg-muted">${g.caption}</span>` : ''}</p>`)}
      ${shown.map((/** @type {any} */ flow) => html`${several ? html`<p class="ig-text-flow"><b>${flow.label}</b></p>` : ''}<ol class="ig-text-steps">${flow.steps.map((/** @type {any[]} */ step) => html`<li${step.some((s) => marked.has(s.id)) ? raw(' class="dg-focus"') : ''}>${stepWords(step, marked)}</li>`)}</ol>`)}
      ${text.notes.length ? html`<p>${text.notes.map((/** @type {any} */ n, /** @type {number} */ i) => html`${i ? ' ' : ''}<b>${n.node}:</b> ${n.label}.`)}</p>` : ''}
      ${extra ? html`<div data-ig-own="extra">${extra}</div>` : html`<span data-ig-slot="extra" hidden></span>`}
    </div></details>`;
}

/**
 * What the diagram's lines and outlines mean: one sample of each meaning it draws, its dash, color and width the figure's look's, its word the
 * studio's.
 * @param {any} spec the diagram @param {any} look the look the figure is drawn in
 */
function legend(spec, look) {
  const T = look.tokens;
  const edges = [...new Set(spec.edges.map((/** @type {any} */ e) => e.means))];
  const groups = [...new Set(spec.groups.map((/** @type {any} */ g) => g.means))];
  // A sample is drawn as the page draws the figure: the look's stroke, width and dash at the page's scale.
  const at = (/** @type {number} */ x) => String(Math.round(x * T.page.scale * 100) / 100);
  const sample = (/** @type {number[]} */ dash, /** @type {string} */ stroke, /** @type {number} */ width) => html`<svg class="dg-legend-line" viewBox="0 0 36 8" aria-hidden="true" focusable="false"><line x1="0" y1="4" x2="36" y2="4" stroke="${stroke}" stroke-width="${at(width)}"${dash.length ? raw(` stroke-dasharray="${dash.map(at).join(' ')}"`) : ''}></line></svg>`;
  return html`<div class="dg-legend"><p class="dg-legend-h">${W.meaningsHeading}</p><ul>${edges.map((m) => html`<li>${sample(T.meanings.edges[/** @type {string} */ (m)].dash, T.edge.color, T.edge.width)}${W.meanings.edges[/** @type {string} */ (m)]}</li>`)}</ul>
    <p class="dg-legend-h">${W.groupsHeading}</p><ul>${groups.map((m) => html`<li>${sample(T.meanings.groups[/** @type {string} */ (m)].dash, T.group.stroke, T.group.width)}<b>${W.meanings.groups[/** @type {string} */ (m)].word}</b> ${W.meanings.groups[/** @type {string} */ (m)].says}</li>`)}</ul></div>`;
}

/**
 * The figure of a placement at the state its address carries: the infographic or sheet that is the layout asked for, a trace chip for each flow
 * offered, the edges in focus, the placement's note and extra, and the text version and legend.
 * @param {Placement} placement @param {FigureState} [state]
 */
export function learningFigure(placement, state = {}) {
  const D = diagramOf(placement), Z = D.layer, Y = L.layer.layouts;
  const span = D.text.flows.map((/** @type {{id: string}} */ f) => f.id);
  const whole = D.offered.length === span.length && D.offered.every((/** @type {string} */ f, /** @type {number} */ i) => f === span[i]);
  // A sheet puts the flows offered side by side, in the placement's order: it needs two or more of them.
  const panelsOf = (/** @type {{id: string}} */ x) => { const sh = Z.sheets[x.id]; return whole ? sh.panels : D.offered.map((/** @type {string} */ t) => sh.panels.find((/** @type {any} */ p) => p.trace === t)).filter((/** @type {any} */ p) => p !== undefined); };
  const list = layoutsFor(Z, D.id).filter((x) => x.kind !== 'sheet' || panelsOf(x).length > 1);
  const y = list.find((x) => x.layout === state.layout) ?? list.find((x) => x.layout === Y.default) ?? list[0];
  const theme = L.layer.themes.list.some((/** @type {any} */ x) => x.id === state.theme) ? /** @type {string} */ (state.theme) : null;
  const sheet = y.kind === 'sheet';
  const trace = state.trace ?? placement.trace;
  /** @type {{ X: any, time: any }} */
  let laid;
  if (sheet) {
    const panels = panelsOf(y), sh = Z.sheets[y.id];
    laid = sheetOf(whole ? Z : { ...Z, sheets: { ...Z.sheets, [y.id]: { ...sh, panels } } }, y.id, { ...(theme ? { theme } : {}) });
  } else {
    const X = expand(Z, y.id, { flows: D.offered, ...(trace ? { trace } : {}), ...(theme ? { theme } : {}), ...(placement.focus ? { focus: placement.focus } : {}) });
    laid = { X, time: timeOf(Z, X) };
  }
  return renderInfographicFigure({
    layer: Z, ...laid, state, trace, sheet, id: D.id, partId: D.part,
    href: D.href, section: placement.section, note: placement.note, y, list,
    details: html`${textVersion(D, new Set(placement.focus ?? []), placement.extra)}${legend(D.spec, laid.X.look)}`,
  });
}

/** The controls and rendering shared by every infographic placement. @param {any} input */
export function renderInfographicFigure(input) {
  const { layer: Z, X, time, state, trace, sheet, id, partId, href, section, note, y, list = [], details, flowScopes, simulation } = input;
  const shownTheme = X.look.theme;
  const part = state.part ?? partId;
  // The figure's own address in this layout and theme; the trace chips, the views and the themes are links to it with one member more.
  const layout = y ? { layout: y.layout } : {};
  const here = withMembers(href, { ...layout, theme: shownTheme });
  const step = state.step ? Number(state.step) : undefined;
  const at = state.t ? Number(state.t) : undefined;
  const start = {
    ...(X.flows.some((/** @type {any} */ f) => f.id === trace) ? { trace } : {}),
    ...(step ? { step } : {}), ...(at !== undefined && Number.isFinite(at) ? { t: at } : {}),
    ...(state.view === 'spatial' ? { view: 'spatial' } : {}), ...(state.play ? { play: true } : {}),
    ...(state.tour === 'off' ? { tour: false } : {}), ...(state.expand ? { expand: true } : {}),
  };
  const data = figureData(X, time, start);
  const svg = drawSvg(X, { prefix: part });
  const sp = sceneFigure(Z, X, time, simulation ?? null);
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
      ${X.flows.map((/** @type {any} */ f) => html`<a class="ig-trace" href="${withMembers(here, { trace: f.id })}" data-ig-trace="${f.id}"${f.id === X.trace ? raw(' aria-current="true"') : ''}>${f.label}</a>`)}
      ${tour ? timeControl(tour, 'ig-tour') : ''}</nav>` : '';
  const spatial = sp.found.length
    ? html`<div class="ig-spatial" data-ig-spatial hidden><p class="ig-note">${W.spatialRefused}</p><ul class="ig-found">${sp.found.map((x) => html`<li>${x}</li>`)}</ul></div>`
    : html`<div class="ig-spatial" data-ig-spatial hidden>${raw(sp.figure)}${sp.flatOnly.length ? html`<p class="ig-note">${fill(W.flatOnly, { art: sp.flatOnly.join(', ') })}</p>` : ''}</div>`;
  // The form carries the figure's own members (its part, the flows it offers, the edges in focus) and the state it stands at, so it works with no script.
  const own = Object.entries({ ...Object.fromEntries(new URLSearchParams(href.split('?')[1] ?? '')), ...(X.flows.some((/** @type {any} */ f) => f.id === trace) ? { trace } : {}), theme: shownTheme });
  const form = href.split('?')[0];
  return html`<figure class="ig-figure${sheet ? ' is-sheet' : ''}" data-ig-figure data-evidence="teaching-example" data-diagram="${id}" data-section="${section}" data-theme="${shownTheme}" data-ig-part="${part}" data-ig-href="${href}" data-ig-data='${raw(jsonAttribute(data))}'>
    <figcaption class="ig-cap">
      ${X.tag ? html`<span class="ig-tag">${W.tag}</span>` : ''}<span class="ig-title">${X.title}</span>
      ${X.flows.length ? html`<span class="ig-meta">${sheet ? fill(W.panels, { n: X.flows.length }) : W.animated}</span>` : ''}
      ${y && list.length > 1 ? html`<form class="ig-layout" method="get" action="${form}">
        <label class="ig-layout-label"><span>${W.layout}</span><select name="layout" data-ig-layout>${list.map((x) => html`<option value="${x.layout}" title="${x.about}"${x.layout === y.layout ? raw(' selected') : ''}>${x.label}</option>`)}</select></label>
        ${own.map(([k, v]) => html`<input type="hidden" name="${k}" value="${v}">`)}
        <button type="submit" class="wb-btn wb-btn-ghost wb-btn-sm ig-layout-go" data-ig-layout-go>${W.layoutGo}</button>
      </form>` : ''}
      ${flowScopes}
      <nav class="ig-views" aria-label="${W.views}">
        <a class="ig-view" href="${input.initialView === 'spatial' ? withMembers(here, { view: 'flat' }) : here}" data-ig-view="flat" aria-current="page">${W.spatial.flat}</a>
        <a class="ig-view" href="${withMembers(here, { view: 'spatial' })}" data-ig-view="spatial">${W.spatial.spatial}</a>
      </nav>
      <nav class="ig-views ig-themes" aria-label="${W.theme}">${L.layer.themes.list.map((/** @type {any} */ t) => html`<a class="ig-view" href="${withMembers(href, { ...layout, theme: t.id })}" data-ig-theme="${t.id}"${t.id === shownTheme ? raw(' aria-current="page"') : ''}>${t.label}</a>`)}</nav>
    </figcaption>
    ${note ? html`<p class="ig-note-place" data-ig-own="note">${note}</p>` : html`<span data-ig-slot="note" hidden></span>`}
    ${traces}
    <div class="ig-frame" data-ig-frame tabindex="0" role="region" aria-label="${X.title}">
      ${raw(svg)}
      <p class="ig-caption" data-ig-caption aria-live="polite" hidden></p>
      <div class="ig-toolbar" role="toolbar" aria-label="${W.camera}">${L.layer.controls.camera.map(tool)}<span class="ig-sep" aria-hidden="true"></span><span role="group" aria-label="${W.time}">${timeControls.map((/** @type {any} */ c) => timeControl(c))}</span></div>
      <p class="ig-step" data-ig-step aria-live="off"></p>
    </div>
    ${spatial}
    <div class="ig-tools" data-ig-tools><label class="ig-still"><input type="checkbox" data-ig-still> ${W.stop}</label><span class="ig-hint">${W.hint}</span></div>
    ${details}
  </figure>`;
}

/**
 * What a closed Reveal flow holds where its figure goes: a link to the figure's address (the page of the figure, so it opens with no script), which
 * public/js/infographic.js fetches and puts in this place when the Reveal flow first opens. Nothing is fetched for one nobody opens.
 * @param {Placement} placement
 */
export function lazyFigure(placement) {
  const { href } = diagramOf(placement);
  return html`<a class="ig-load" href="${href}" data-ig-src="${href}">${W.openFigure}</a>`;
}
