// @ts-check
/**
 * The infographic layer's pages, built when they are asked for (scripts/serve.mjs) from the data and nothing else; no page and no page data is ever
 * written to a file. An infographic is its data (data/infographics/<id>.json) and what it names, read where it lives: nothing exists for it beside it.
 * Its page draws it at rest as one SVG (scripts/draw.mjs), which shows with no script: every part in place, the parts off the picked trace dimmed, its
 * traces as links, its steps as text. The runtime (scripts/play.js) then plays its time over that same SVG, on the scene layer's clock, from the
 * data the page carries. Every word comes from the data (data/layer.json words, read first where the Learning Studio keeps its figure's words; the
 * infographic's own; its structure's); every glyph is the app's, named in the data. A model writes an infographic's JSON; it never writes a page.
 *
 *   import { pageOf, sheetPageOf, refusedOf, reviewOf, stillOf, sheetStillOf, todayOf } from './pages.mjs';
 *   pageOf(L, id, { trace })   the page of an infographic that holds every check (the caller checks first: scripts/layer.mjs problems)
 *   sheetPageOf(L, id)         the page of a sheet that holds every check (scripts/sheet.mjs sheetProblems): the same figure, every trace at once
 *   refusedOf(L, id, found)    the page that says why one that breaks its checks is not drawn
 *   reviewOf(L)                the review page: what the design proves, every infographic and sheet, and today's render beside this layer's
 *   stillOf(L, id)             its SVG at rest, on its own (an image); sheetStillOf(L, id), a sheet's
 *   todayOf(L, id)             the app's own renderer's SVG of the diagram it reads, on its own (an image), for the review's parity
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { renderDiagram } from '../../../src/lib/learning-diagram.js';
import { ROOT, BASE, ARTWORK_PATH, expand, timeOf, fill, stepWords, lookOf } from './layer.mjs';
import { drawSvg, dimOf, tokenAt, wordsOn } from './draw.mjs';
import { spatialView } from './spatial.mjs';
import { sheetOf } from './sheet.mjs';

const { icon, iconSprite } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
const esc = (/** @type {unknown} */ s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const str = (/** @type {unknown} */ v) => String(v);
export { BASE, ARTWORK_PATH };
const pageUrl = (/** @type {string} */ id) => `${BASE}infographics/${encodeURIComponent(id)}`;
const spatialUrl = (/** @type {string} */ id) => `${BASE}infographics/${encodeURIComponent(id)}?view=spatial`;
const sheetUrl = (/** @type {string} */ id) => `${BASE}sheets/${encodeURIComponent(id)}`;
const flowUrl = (/** @type {string} */ diagram) => `${BASE}flows/${encodeURIComponent(diagram)}`;
const STUDIO_URL = `${BASE}studio`;
/** An address with one more of its query's members. @param {string} url @param {string} key @param {string} value */
const withParam = (url, key, value) => `${url}${url.includes('?') ? '&' : '?'}${key}=${encodeURIComponent(value)}`;

const head = (/** @type {string} */ title, /** @type {string[]} */ more = [], theme = 'dark') => `<!doctype html>
<!-- built by designs/infographic-layer/scripts/pages.mjs when asked for; a design never ships -->
<html lang="en" data-theme="${esc(theme)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="${esc(theme)}">
<title>${esc(title)}</title>
<link rel="stylesheet" href="/public/css/site.css">
<link rel="stylesheet" href="/public/css/workbench.css">
<link rel="stylesheet" href="${BASE}styles/infographic.css">
${more.map((href) => `<link rel="stylesheet" href="${href}">\n`).join('')}</head>`;
/**
 * The theme switch every page carries, where the person works: in the figure's bar beside Flat and Spatial (in sight when the figure is expanded),
 * or, on the review page, at the top of its header. A link per theme to this page drawn in it (it works with no script; the server remembers the
 * pick, and the runtime carries the trace, the view and the moment across). @param {any} L @param {string} here @param {string} theme
 */
const themes = (L, here, theme) => `    <nav class="ig-views ig-themes" aria-label="${esc(L.words.theme)}">
${L.layer.themes.list.map((/** @type {any} */ t) => `      <a class="ig-view" href="${withParam(here, 'theme', t.id)}" data-ig-theme="${t.id}"${t.id === theme ? ' aria-current="page"' : ''}>${esc(t.label)}</a>`).join('\n')}
    </nav>
`;
const header = (/** @type {any} */ W, /** @type {string} */ title, /** @type {string} */ about, back = true, switcher = '') => `  <header class="ig-head">
${switcher}    <p class="ig-badge">${esc(W.design)}</p>
    <h1>${esc(title)}</h1>
    <p>${esc(about)}</p>
${back ? `    <p><a href="${BASE}">${esc(W.back)}</a></p>\n` : ''}  </header>`;

/** The thing a trace ends at: the last of its links' far end. @param {any} X @param {string} id */
const endOf = (X, id) => {
  const f = X.flows.find((/** @type {any} */ x) => x.id === id), last = f?.steps.flat().at(-1);
  return X.links.find((/** @type {any} */ l) => l.id === last)?.to ?? null;
};
/**
 * A drawing whose traces open from the things that end them (its time's opens), as a presentation's buttons: each such thing marked with the trace it
 * opens (every group of it), its first group a button the keyboard reaches and a screen reader names; and nothing dimmed, no trace picked at rest.
 * @param {string} svg @param {any} X @param {any} W @param {boolean} traceSelected
 */
const opened = (svg, X, W, traceSelected) => {
  if (!X.time?.opens) return svg;
  let out = traceSelected ? svg : svg.replace(/ class="ig-part is-off"/g, ' class="ig-part"');
  for (const f of X.flows) {
    const end = endOf(X, f.id);
    if (!end) continue;
    let first = true;
    out = out.replace(new RegExp(`<g data-ig-thing="${end}"`, 'g'), (m) => {
      const more = first ? ` tabindex="0" role="button" aria-label="${esc(fill(W.openTrace, { trace: f.label }))}"` : '';
      first = false;
      return `${m} data-ig-opens="${esc(f.id)}"${more}`;
    });
  }
  return out;
};
/**
 * A drawing's things that sink under a press (their type declares the layer's press action) and open no trace, marked as buttons of their own
 * (data-ig-presses): the pointer turns to a hand over them, the keyboard reaches the group drawn in the type's own layer, and a screen reader names
 * it by the thing's label. The runtime presses and clicks them.
 * @param {string} svg @param {any} X @param {import('./layer.mjs').Layer} L
 */
const pressable = (svg, X, L) => {
  let out = svg;
  const order = /** @type {string[]} */ (L.layer.layers);
  for (const t of X.things) {
    const type = L.types[t.object];
    if (!type?.rig?.actions?.[L.layer.flow.press] || out.includes(`<g data-ig-thing="${t.id}" data-ig-opens=`)) continue;
    // Its groups come in the layers' order: the one in the type's own layer follows one for each layer below it that its parts are drawn in.
    const own = order.indexOf(type.layer), below = new Set(type.parts.map((/** @type {any} */ p) => p.layer ?? type.layer).filter((/** @type {string} */ l) => order.indexOf(l) < own)).size;
    let k = 0;
    out = out.replace(new RegExp(`<g data-ig-thing="${t.id}"`, 'g'), (m) => `${m} data-ig-presses${k++ === below ? ` tabindex="0" role="button" aria-label="${esc(t.label)}"` : ''}`);
  }
  return out;
};

/**
 * The data an infographic's page carries for its runtime: its time on the scene layer's clock, where each thing stands and how its type moves, the
 * channels, camera, controls' settings and words.
 * @param {import('./layer.mjs').Layer} L @param {import('./layer.mjs').Expanded} X @param {ReturnType<typeof timeOf>} time
 */
function pageData(L, X, time) {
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
  const dot = L.types[X.dot], trail = dot.trail, d = (/** @type {any} */ v) => dimOf(v, { w: 0, h: 0, tokens: Tk, vars: {} });
  const W = L.words;
  return {
    id: X.id, W: X.W, H: X.H, trace: X.together ? null : X.trace, dim: X.look.dim,
    // The color its buttons glow in, hovered: the look's token the layer names, when the look has one (else the stylesheet's own).
    hot: L.layer.flow.hot ? (L.layer.flow.hot.split('.').reduce((/** @type {any} */ o, /** @type {string} */ k) => o?.[k], Tk) ?? null) : null,
    scene: time.scene, settings: time.settings, opened: time.opened,
    flows: time.options.map((/** @type {any} */ o) => ({ id: o.id, label: o.label, from: o.from, to: o.to,
      chapters: time.scene.chapters.filter((/** @type {any} */ c) => c.start >= o.from && c.start < o.to).map((/** @type {any} */ c) => c.id) })),
    captions: X.time.captions ?? false, tour: Boolean(X.time.tour ?? L.layer.time.tour),
    things, types, channels: L.layer.channels, camera: L.layer.camera, time: L.layer.time, parallax: X.ig.backdrop?.parallax ?? 0,
    hover: L.layer.flow.hover,
    dot: { count: Math.round(d(trail.count)), lag: d(trail.lag) }, flow: { arrive: L.layer.flow.arrive, pick: L.layer.flow.pick, press: L.layer.flow.press, click: L.layer.flow.click },
    words: { speed: W.speed, stepOf: W.spatial?.stepOf ?? '{k} / {n}', play: W.spatial?.play, pause: W.spatial?.pause, still: W.stillHint, opening: W.opening },
  };
}

/** An expanded infographic standing as a stand of the layer's says (a review's ?stand), else as its own data says. @param {any} L @param {any} X @param {string | undefined} stand */
export const standing = (L, X, stand) => (stand && Object.hasOwn(L.layer.spatial.stands ?? {}, stand) ? Object.assign(X, { ig: { ...X.ig, spatial: { ...(X.ig.spatial ?? {}), stand } } }) : X);

/**
 * The page of an infographic that holds every check, in a theme, its flows one at a time or all at once (together; absent, as its time says), and,
 * for a review, standing in Spatial as another stand says (stand: ?stand=relief tries any infographic in relief without changing its data).
 * @param {import('./layer.mjs').Layer} L @param {string} id @param {{ trace?: string, theme?: string, together?: boolean, embed?: boolean, stand?: string }} [options]
 */
export function pageOf(L, id, options = {}) {
  const X = standing(L, expand(L, id, options), options.stand), opens = Boolean(L.infographics[id]?.time?.together);
  // The flows as the viewer asked, where that is not how the infographic opens, stay on its address, so the theme and the view keep them; embedded
  // (as a workspace holds it, designs/workspace-layer), the page is the figure alone and its addresses keep that too.
  const asked = options.together === undefined || options.together === opens ? null : options.together ? 'all' : 'one';
  const base = options.embed ? withParam(pageUrl(id), 'embed', '') : pageUrl(id);
  const flat = asked ? withParam(base, 'flows', asked) : base;
  return figurePage(L, X, timeOf(L, X), { prefix: `ig-${id}`, flat, spatial: withParam(flat, 'view', 'spatial'), sheet: false, trace: options.trace, embed: Boolean(options.embed), flows: { base, opens } });
}

/** The page of a sheet that holds every check, in a theme: its panels, every trace at once, in both views; embedded, the figure alone. @param {import('./layer.mjs').Layer} L @param {string} id @param {{ theme?: string, embed?: boolean }} [options] */
export function sheetPageOf(L, id, options = {}) {
  const { X, time } = sheetOf(L, id, options), flat = options.embed ? withParam(sheetUrl(id), 'embed', '') : sheetUrl(id);
  return figurePage(L, /** @type {any} */ (X), time, { prefix: `sheet-${id}`, flat, spatial: withParam(flat, 'view', 'spatial'), sheet: true, embed: Boolean(options.embed) });
}

/**
 * A Reveal flow's page in one of its layouts (scripts/layouts.mjs): the infographic or sheet that is that layout of the diagram, with the Layout
 * drop-down in its figure's bar beside Flat | Spatial and Dark | Light. Embedded (as the Learning Studio holds it, in its Reveal flow), the page is
 * the figure alone. @param {import('./layouts.mjs').Layered} L @param {string} diagram @param {string} [layout]
 * @param {{ trace?: string, theme?: string, embed?: boolean }} [options]
 */
export function flowPageOf(L, diagram, layout, options = {}) {
  const list = /** @type {any[]} */ (L.flowLayouts.get(diagram));
  const y = list.find((x) => x.layout === layout) ?? list.find((x) => x.layout === L.layer.layouts.default) ?? list[0];
  const here = withParam(flowUrl(diagram), 'layout', y.layout), flat = options.embed ? withParam(here, 'embed', '') : here;
  const at = { prefix: `flow-${diagram}`, flat, spatial: withParam(flat, 'view', 'spatial'), sheet: y.kind === 'sheet', trace: options.trace, embed: Boolean(options.embed), layouts: { diagram, current: y.layout, list } };
  if (y.kind === 'sheet') { const { X, time } = sheetOf(L, y.id, { theme: options.theme }); return figurePage(L, /** @type {any} */ (X), time, at); }
  const X = expand(L, y.id, { trace: options.trace, theme: options.theme });
  return figurePage(L, X, timeOf(L, X), at);
}

/**
 * The Learning Studio's Reveal flows as a learner meets them, with the Layout drop-down: each Reveal flow the layouts are offered on (data/layer.json
 * layouts flows) in its Reveal flow disclosure, its figure embedded there as the studio would hold it, so a layout is picked in place and the page
 * around it stays. @param {import('./layouts.mjs').Layered} L @param {{ theme?: string }} [options]
 */
export function studioOf(L, options = {}) {
  const W = L.words, theme = options.theme ?? L.layer.themes.default;
  const sections = L.layer.layouts.flows.map((/** @type {string} */ diagram) => {
    const list = /** @type {any[]} */ (L.flowLayouts.get(diagram)), title = expand(L, list[0].id).title;
    const src = withParam(withParam(flowUrl(diagram), 'layout', L.layer.layouts.default), 'embed', '');
    return `  <section class="ig-lesson">
    <h2>${esc(title)}</h2>
    <p class="ig-note">${esc(fill(W.studioFlow, { n: list.length, layouts: list.map((x) => x.label).join(', ') }))}</p>
    <details class="ig-reveal" open>
      <summary>${esc(W.revealFlow)}</summary>
      <iframe class="ig-embed" src="${src}" title="${esc(title)}" loading="lazy"></iframe>
    </details>
  </section>`;
  }).join('\n');
  return `${head(W.studioTitle, [], theme)}
<body class="ig-page">
<main class="ig-main ig-review">
${header(W, W.studioTitle, W.studioAbout, true, themes(L, STUDIO_URL, theme))}
${sections}
</main>
</body>
</html>
`;
}

/**
 * The Layout drop-down a Reveal flow's figure carries: a form, so it works with no script (its button shows the layout picked), and with the runtime
 * a pick shows that layout in place of this one, on the same trace and step. @param {any} L @param {{ diagram: string, current: string, list: any[] }} layouts @param {boolean} embed
 */
const layoutPicker = (L, layouts, embed) => `      <form class="ig-layout" method="get" action="${flowUrl(layouts.diagram)}">
        <label class="ig-layout-label"><span>${esc(L.words.layout)}</span>
          <select name="layout" data-ig-layout>
${layouts.list.map((x) => `            <option value="${esc(x.layout)}" title="${esc(x.about)}"${x.layout === layouts.current ? ' selected' : ''}>${esc(x.label)}</option>`).join('\n')}
          </select>
        </label>
${embed ? '        <input type="hidden" name="embed" value="">\n' : ''}        <button type="submit" class="ig-layout-go" data-ig-layout-go>${esc(L.words.layoutGo)}</button>
      </form>
`;

/**
 * The page of an infographic, or of a sheet laid out as one: one figure holding both views, the drawing at rest with its controls, and the text
 * version. A sheet's panels play every trace at once, so it has no trace to pick and no chapter to step to. A Reveal flow's page carries the Layout
 * drop-down; embedded, the page is its figure alone.
 * @param {import('./layer.mjs').Layer} L @param {any} X @param {ReturnType<typeof timeOf>} time
 * @param {{ prefix: string, flat: string, spatial: string, sheet: boolean, trace?: string, embed?: boolean, layouts?: { diagram: string, current: string, list: any[] }, flows?: { base: string, opens: boolean } }} at
 */
function figurePage(L, X, time, at) {
  const W = L.words, data = pageData(L, X, time);
  const { thing, link, marchSeconds, color } = data.hover;
  const halo = (/** @type {{ blur: number, opacity: number }} */ h) => `drop-shadow(0 0 ${h.blur}px color-mix(in srgb,var(--ig-hot,${color}) ${h.opacity * 100}%,transparent))`;
  const hoverStyle = `--ig-thing-halo:${halo(thing)};--ig-link-halo:${halo(link)};--ig-march-time:${marchSeconds}s`;
  const traceSelected = !X.time?.opens || Boolean(at.trace && at.trace === X.trace);
  const svg = pressable(opened(drawSvg(X, { prefix: at.prefix }), X, W, traceSelected), X, L);
  // Its Spatial view: the scene layer's own figure of it, in this figure beside the Flat view, or what the scene layer finds in it.
  const sp = spatialView(L, X, time);
  const spatial = sp.found.length
    ? `<div class="ig-spatial" data-ig-spatial hidden><p class="ig-note">${esc(W.spatialRefused)}</p><ul class="ig-found">${sp.found.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`
    : `<div class="ig-spatial" data-ig-spatial hidden>\n${sp.figure}\n${sp.flatOnly.length ? `<p class="ig-note">${esc(fill(W.flatOnly, { art: sp.flatOnly.join(', ') }))}</p>` : ''}</div>`;
  const scripts = [...new Set(['/designs/scene-layer/scripts/timeline.js', ...sp.scripts, `${BASE}scripts/play.js`])];
  const follows = Boolean((X.direction?.rules ?? L.layer.direction.rules).length);
  /** A camera tool: one the data marks a toggle says whether it is on. @param {any} c */
  const tool = (c) => `<button type="button" class="wb-icon-btn ig-tool" data-ig-tool="${c.id}" aria-label="${esc(c.label)}" title="${esc(c.label)}"${c.toggle ? ' aria-pressed="false"' : ''}>${str(icon(c.glyph, 'wb-i-sm'))}</button>`;
  /**
   * A time control: a toggle carries its words for each state; one with a pressed glyph (Play) shows it while pressed; one that shows its speed or its
   * label says it beside its glyph. @param {any} c @param {string} [more] a class it takes besides
   */
  const timeControl = (c, more = '') => {
    const states = c.toggle ? ` aria-pressed="false" data-ig-label-off="${esc(c.label)}" data-ig-label-on="${esc(c.pressedLabel ?? c.label)}"` : '';
    const word = c.shows === 'speed' ? fill(W.speed, { speed: L.layer.time.speeds[0] }) : c.shows === 'label' ? c.label : '';
    const glyphs = c.pressedGlyph ? `${str(icon(c.glyph, 'wb-i-sm ig-when-off'))}${str(icon(c.pressedGlyph, 'wb-i-sm ig-when-on'))}`
      : `${str(icon(c.glyph, 'wb-i-sm'))}${word ? `<span class="ig-word" data-ig-word>${esc(word)}</span>` : ''}`;
    return `<button type="button" class="wb-icon-btn ig-tool${more ? ` ${more}` : ''}" data-ig-time="${c.id}"${states} aria-label="${esc(c.label)}" title="${esc(c.label)}">${glyphs}</button>`;
  };
  // A control shows where it has something to work on: Follow where the camera follows, Previous and Next where the time has chapters.
  const timeControls = L.layer.controls.time.filter((/** @type {any} */ c) => (c.needs === 'direction' ? follows : c.needs === 'chapters' ? time.scene.chapters.length > 0 : true));
  // The trace chips, and the toggle that plays every trace in turn (in sight in both views; the runtime presses it as the page's time says).
  const tour = L.layer.controls.tour;
  const traces = X.flows.length > 1 && !at.sheet && !X.together ? `    <nav class="ig-traces" aria-label="${esc(W.trace)}">
      <span class="ig-traces-word">${esc(W.trace)}</span>
${X.flows.map((/** @type {any} */ f) => `      <a class="ig-trace" href="${withParam(at.flat, 'trace', f.id)}" data-ig-trace="${esc(f.id)}"${f.id === X.trace && traceSelected ? ' aria-current="true"' : ''}>${esc(f.label)}</a>`).join('\n')}
${tour ? `      ${timeControl(tour, 'ig-tour')}\n` : ''}    </nav>
` : '';
  // One at a time | All at once: a standard option of every figure with more than one flow, two links like the theme's, the one shown current.
  const F = at.flows;
  const flowsSwitch = F && X.flows.length > 1 ? `    <nav class="ig-views ig-flows" aria-label="${esc(W.flows.label)}">
${/** @type {[string, boolean][]} */ ([['one', false], ['all', true]]).map(([k, on]) => `      <a class="ig-view" href="${on === F.opens ? F.base : withParam(F.base, 'flows', k)}" data-ig-flows="${k}"${on === Boolean(X.together) ? ' aria-current="page"' : ''}>${esc(W.flows[k])}</a>`).join('\n')}
    </nav>
` : '';
  return `${head(X.title, sp.found.length ? [] : ['/designs/scene-layer/styles/scene.css'], X.look.theme)}
<body class="ig-page${at.embed ? ' is-embed' : ''}">
${str(iconSprite())}
<main class="ig-main${at.sheet ? ' is-sheet' : ''}${at.embed ? ' is-embed' : ''}">
${at.embed ? '' : header(W, X.title, X.ig.about)}
  <figure class="ig-figure${at.sheet ? ' is-sheet' : ''}${X.together && !at.sheet ? ' is-together' : ''}" data-ig-figure style="${esc(hoverStyle)}">
    <figcaption class="ig-cap">
${X.tag ? `      <span class="ig-tag">${esc(W.tag)}</span>\n` : ''}      <span class="ig-title">${esc(X.title)}</span>
${X.flows.length ? `      <span class="ig-meta">${esc(at.sheet ? fill(W.panels, { n: X.flows.length }) : W.animated)}</span>\n` : ''}${at.layouts ? layoutPicker(L, at.layouts, Boolean(at.embed)) : ''}      <nav class="ig-views" aria-label="${esc(W.views)}">
        <a class="ig-view" href="${at.flat}" data-ig-view="flat" aria-current="page">${esc(W.spatial.flat)}</a>
        <a class="ig-view" href="${at.spatial}" data-ig-view="spatial">${esc(W.spatial.spatial)}</a>
      </nav>
  ${flowsSwitch}${themes(L, at.flat, X.look.theme)}    </figcaption>
${traces}    <div class="ig-frame" data-ig-frame tabindex="0" role="region" aria-label="${esc(X.title)}">
      ${svg}
      <p class="ig-caption" data-ig-caption aria-live="polite" hidden></p>
      <div class="ig-toolbar" data-ig-toolbar role="toolbar" aria-label="${esc(W.camera)}">
        ${L.layer.controls.camera.map(tool).join('')}
        <span class="ig-sep" aria-hidden="true"></span>
        <span role="group" aria-label="${esc(W.time)}">${timeControls.map((/** @type {any} */ c) => timeControl(c)).join('')}</span>
      </div>
      <p class="ig-step" data-ig-step aria-live="off"></p>
    </div>
    ${spatial}
    <div class="ig-tools" data-ig-tools>
      <label class="ig-still"><input type="checkbox" data-ig-still> ${esc(W.stop)}</label>
      <span class="ig-hint">${esc(W.hint)}</span>
    </div>
${textVersion(L, X)}
  </figure>
</main>
<script type="application/json" data-ig-data>${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>
${sp.data}
${scripts.map((src) => `<script src="${src}"></script>`).join('\n')}
</body>
</html>
`;
}

/** The infographic read as text: its frames and what is in them, and each trace's steps in the Learning Studio's words. @param {any} L @param {any} X */
function textVersion(L, X) {
  const W = L.words, things = new Map(X.things.map((/** @type {any} */ t) => [t.id, t]));
  const name = (/** @type {string} */ tid) => { const t = things.get(tid); return t?.label ?? t?.lines?.join(' ') ?? tid; };
  const frames = X.spec ? X.spec.groups.map((/** @type {any} */ g) => `        <li><b>${esc(g.label)}</b>: ${esc(g.nodes.map(name).join(', '))}</li>`).join('\n') : '';
  const links = new Map(X.links.map((/** @type {any} */ l) => [l.id, l]));
  const flows = X.flows.map((/** @type {any} */ f) => `      <p class="ig-text-flow"><b>${esc(f.label)}</b></p>
      <ol class="ig-text-steps" data-ig-text="${esc(f.id)}">
${f.steps.map((/** @type {string[]} */ s) => `        <li>${esc(stepWords(L, X, s.map((lid) => links.get(lid))))}</li>`).join('\n')}
      </ol>`).join('\n');
  return `    <details class="ig-text">
      <summary>${esc(W.text)}</summary>
${frames ? `      <ul class="ig-text-frames">\n${frames}\n      </ul>\n` : ''}${flows}
    </details>`;
}

/** The page of an infographic that breaks its checks: what was found, and no drawing. @param {any} L @param {string} id @param {string[]} found @param {string} [words] @param {string} [theme] */
export function refusedOf(L, id, found, words, theme = L.layer.themes.default) {
  const W = L.words, title = L.infographics[id]?.title ?? L.sheets?.[id]?.title ?? id;
  return `${head(title, [], theme)}
<body class="ig-page">
<main class="ig-main ig-review">
${header(W, title, words ?? W.refused)}
  <ul class="ig-found">
${found.map((f) => `    <li>${esc(f)}</li>`).join('\n')}
  </ul>
</main>
</body>
</html>
`;
}

/** An infographic at rest, on its own, in a theme: its SVG with its font. @param {any} L @param {string} id @param {{ theme?: string }} [options] */
export function stillOf(L, id, options = {}) {
  // An image's SVG fetches nothing, so the artwork it draws travels inside it, each PNG as a data URI (images: 'self' or data:, as the app allows).
  return carried(L, expand(L, id, options), `still-${id}`);
}
/** A sheet at rest, on its own, in a theme: every panel at the start of its trace. @param {any} L @param {string} id @param {{ theme?: string }} [options] */
export function sheetStillOf(L, id, options = {}) {
  return carried(L, sheetOf(L, id, options).X, `still-sheet-${id}`);
}
/** A drawing that fetches nothing: each PNG it draws carried inside it as a data URI. @param {any} L @param {any} X @param {string} prefix */
function carried(L, X, prefix) {
  for (const asset of Object.keys(X.artwork)) {
    const a = L.artwork[asset], bytes = fs.readFileSync(path.join(a.dir, `${a.sha256}.png`));
    X.artwork[asset] = `data:image/png;base64,${bytes.toString('base64')}`;
  }
  return drawSvg(X, { prefix });
}
/** An infographic's title: its own, else its structure's. @param {any} L @param {string} id */
const titleOf = (L, id) => { try { return expand(L, id).title; } catch { return L.infographics[id].title ?? id; } };

/** The app's own renderer's drawing of the diagram an infographic reads, at rest, on its own: its font the look's, as the studio's stylesheet sets it. @param {any} L @param {string} id */
export function todayOf(L, id) {
  const X = expand(L, id);
  if (!X.spec) return null;
  const svg = renderDiagram(X.spec, { theme: X.look.tokens, metrics: X.look.metrics }, { idPrefix: `today-${id}` });
  return svg.replace('<svg ', `<svg font-family="${esc(tokenAt(X.look.tokens, X.look.font))}" `);
}

/**
 * The review page, in a theme: what the design proves; every infographic and sheet, at rest in that theme; today's render beside this layer's (the
 * studio's renderer draws dark only, so that pair stays dark); the types, looks, effects and artwork.
 * @param {any} L @param {{ theme?: string }} [options]
 */
export function reviewOf(L, options = {}) {
  const W = L.words, theme = options.theme ?? L.layer.themes.default, inTheme = `?theme=${encodeURIComponent(theme)}`;
  const entries = Object.keys(L.infographics).map((id) => {
    const ig = L.infographics[id], look = L.looks[ig.look];
    return `    <li class="ig-entry">
      <a class="ig-entry-still" href="${pageUrl(id)}"><img src="${BASE}stills/${encodeURIComponent(id)}.svg${inTheme}" alt="" loading="lazy"></a>
      <div>
        <h3><a href="${pageUrl(id)}">${esc(titleOf(L, id))}</a></h3>
        <p>${esc(ig.about)}</p>
        <p class="ig-entry-facts">${esc(look?.label ?? ig.look)} · <code>data/infographics/${esc(id)}.json</code> · ${esc(fs.statSync(path.join(ROOT, 'designs/infographic-layer/data/infographics', `${id}.json`)).size)} bytes · <a href="${spatialUrl(id)}">${esc(W.spatial.spatial)}</a></p>
      </div>
    </li>`;
  }).join('\n');
  const sheets = Object.keys(L.sheets ?? {}).map((id) => {
    const sh = L.sheets[id], look = L.looks[sh.look], bytes = fs.statSync(path.join(ROOT, L.layer.sheet.folder, `${id}.json`)).size;
    return `    <li class="ig-entry">
      <a class="ig-entry-still" href="${sheetUrl(id)}"><img src="${sheetUrl(id)}.svg${inTheme}" alt="" loading="lazy"></a>
      <div>
        <h3><a href="${sheetUrl(id)}">${esc(sh.title)}</a></h3>
        <p>${esc(sh.about)}</p>
        <p class="ig-entry-facts">${esc(fill(W.panels, { n: sh.panels.length }))} · ${esc(look?.label ?? sh.look)} · <code>data/sheets/${esc(id)}.json</code> · ${esc(bytes)} bytes · <a href="${sheetUrl(id)}?view=spatial">${esc(W.spatial.spatial)}</a></p>
      </div>
    </li>`;
  }).join('\n');
  const parity = Object.keys(L.infographics).filter((id) => L.infographics[id].structure && L.infographics[id].look === 'studio').map((id) => `    <figure class="ig-parity">
      <figcaption>${esc(titleOf(L, id))}</figcaption>
      <div><p>${esc(W.today)}</p><img src="${BASE}today/${encodeURIComponent(id)}.svg" alt=""></div>
      <div><p>${esc(W.layer)}</p><img src="${BASE}stills/${encodeURIComponent(id)}.svg?theme=dark" alt=""></div>
    </figure>`).join('\n');
  const types = Object.values(L.types).map((/** @type {any} */ t) => `    <li><b>${esc(t.label)}</b> <code>${esc(t.id)}</code> · ${esc(t.kind)}<span>${esc(t.meaning)}</span></li>`).join('\n');
  const looks = Object.values(L.looks).map((/** @type {any} */ l) => `    <li><b>${esc(l.label)}</b> <code>${esc(l.id)}</code>${l.over ? ` · over <code>${esc(l.over)}</code>` : ''}<span>${esc(l.about)}</span></li>`).join('\n');
  const effects = Object.entries(L.effects).map(([k, e]) => `    <li><code>${esc(k)}</code><span>${esc(/** @type {any} */ (e).about)}</span></li>`).join('\n');
  // A set with a gallery of its own is linked, not listed.
  const galleries = (L.layer.photocraft?.sets ?? []).filter((/** @type {any} */ s) => s.gallery);
  const inGallery = new Set(galleries.map((/** @type {any} */ s) => s.catalog));
  const linked = galleries.map((/** @type {any} */ s) => `    <li><b><a href="${BASE}${s.gallery}">${esc(W.galleries[s.gallery].title)}</a></b><span>${esc(fill(W.galleryLink, { n: piecesOf(L, s).length }))}</span></li>`);
  const art = [...linked, ...Object.entries(L.artwork).filter(([, a]) => !inGallery.has(a.catalog)).map(([k, a]) => `    <li class="ig-art"><img src="${a.catalog.startsWith('designs/scene-layer') ? '/designs/scene-layer/artwork/' : ARTWORK_PATH}${a.sha256}.png" alt="" loading="lazy"><div><b><code>${esc(k)}</code></b><span>${esc(a.description)}</span><span class="ig-entry-facts">${esc(a.producer)}${a.recipe ? ` · recipe <code>${esc(`${L.recipeSet[a.recipe]?.recipes ?? ''}/${a.recipe}.json`.replace('designs/infographic-layer/', ''))}</code>` : ''} · ${esc(a.catalog)} · ${esc(a.sha256.slice(0, 12))}</span></div></li>`)].join('\n');
  return `${head(W.title, [], theme)}
<body class="ig-page">
<main class="ig-main ig-review">
${header(W, W.title, W.about, false, themes(L, BASE, theme))}
  <ul class="ig-proves">
${(W.proves ?? []).map((/** @type {string} */ p) => `    <li>${esc(p)}</li>`).join('\n')}
  </ul>
  <h2>${esc(W.flowsHeading)}</h2>
  <p class="ig-note">${esc(W.flowsAbout)}</p>
  <ul class="ig-list">
    <li><b><a href="${STUDIO_URL}">${esc(W.studioTitle)}</a></b><span>${esc(W.studioAbout)}</span></li>
${L.layer.layouts.flows.map((/** @type {string} */ d) => { const ig = Object.values(L.infographics).find((/** @type {any} */ x) => x.structure?.diagram === d); return `    <li><b><a href="${flowUrl(d)}">${esc(ig ? titleOf(L, ig.id) : d)}</a></b> <code>${esc(d)}</code><span>${esc(fill(W.flowLayouts, { layouts: L.layer.layouts.list.map((/** @type {any} */ y) => y.label).join(', ') }))}</span></li>`; }).join('\n')}
  </ul>
  <h2>${esc(W.infographics)}</h2>
  <ul class="ig-entries">
${entries}
  </ul>
${sheets ? `  <h2>${esc(W.sheets)}</h2>\n  <p class="ig-note">${esc(W.sheetsAbout)}</p>\n  <ul class="ig-entries">\n${sheets}\n  </ul>\n` : ''}${parity ?`  <h2>${esc(W.parity)}</h2>\n  <p class="ig-note">${esc(W.parityAbout)}</p>\n${parity}\n` : ''}  <h2>${esc(W.typesHeading)}</h2>
  <ul class="ig-list">
${types}
  </ul>
  <h2>${esc(W.looksHeading)}</h2>
  <ul class="ig-list">
${looks}
  </ul>
  <h2>${esc(W.effectsHeading)}</h2>
  <ul class="ig-list">
${effects}
  </ul>
  <h2>${esc(W.artworkHeading)}</h2>
  <ul class="ig-list ig-arts">
${art}
  </ul>
</main>
</body>
</html>
`;
}

/**
 * A recipe set's own pieces: those its recipes made, whichever catalog retains them (two sets of product marks share one catalog).
 * @param {any} L @param {any} set @returns {[string, any][]}
 */
function piecesOf(L, set) {
  return Object.entries(L.artwork).filter(([id, a]) => a.catalog === set.catalog && L.recipeSet[a.recipe ?? id] === set);
}

/**
 * A recipe set's own page (data/layer.json photocraft sets, its gallery): every piece its recipes made, grouped by the motif each stands on first (an
 * emblem's frame, the kind of provider it is), the largest group first, each piece with the estate object it stands for and what it is. Built when
 * asked for from the catalog, the recipes and the motifs; nothing is written for it.
 * @param {any} L @param {string} gallery @param {{ theme?: string }} [options]
 */
export function galleryOf(L, gallery, options = {}) {
  const W = L.words, theme = options.theme ?? L.layer.themes.default, set = L.layer.photocraft.sets.find((/** @type {any} */ s) => s.gallery === gallery);
  const G = W.galleries[gallery], pieces = piecesOf(L, set);
  /** @type {Map<string, [string, any][]>} */
  const groups = new Map();
  const motifs = new Set();
  let bytes = 0;
  for (const [id, a] of pieces) {
    const r = L.recipes[a.recipe] ?? { ops: [] };
    for (const op of r.ops) if (!Array.isArray(op)) motifs.add(op.motif);
    const lead = r.ops[0] && !Array.isArray(r.ops[0]) ? r.ops[0].motif : '';
    if (!groups.has(lead)) groups.set(lead, []);
    /** @type {[string, any][]} */ (groups.get(lead)).push([id, a]);
    bytes += fs.statSync(path.join(a.dir, `${a.sha256}.png`)).size;
  }
  const sections = [...groups].sort((x, y) => y[1].length - x[1].length || x[0].localeCompare(y[0])).map(([lead, list]) => `  <h2>${esc(fill(W.galleryGroup, { label: L.motifs[lead]?.label ?? W.galleryOther, n: list.length }))}</h2>
  <ul class="ig-emblems">
${list.map(([id, a]) => `    <li class="ig-emblem"><img src="${ARTWORK_PATH}${a.sha256}.png" alt="" width="128" height="128" loading="lazy"><code>${esc(L.recipes[a.recipe]?.subject?.id ?? id)}</code><span>${esc(a.description)}</span></li>`).join('\n')}
  </ul>`).join('\n');
  return `${head(G.title, [], theme)}
<body class="ig-page">
<main class="ig-main ig-review">
${header(W, G.title, G.about, true, themes(L, `${BASE}${gallery}`, theme))}
  <p class="ig-note">${esc(fill(W.galleryCount, { n: pieces.length, kb: Math.round(bytes / 1024).toLocaleString('en-US'), motifs: motifs.size }))}</p>
${sections}
</main>
</body>
</html>
`;
}

export { lookOf, wordsOn };
