// @ts-check
/**
 * The scene layer's pages, built when they are asked for (scripts/serve.mjs) from the data and nothing else; no page and no page data is ever written to
 * a file. A scene is its data (data/scenes/<id>.json) and the object types it names, read where they live: nothing exists for a scene beside it. A
 * scene's page carries the data its runtime plays (the scene, the types it uses, the spatial and the layer's settings, and the clip each spoken line is
 * heard in, where scripts/voice.mjs has spoken it) as JSON in the page, and what
 * the page holds follows the layers the scene declares (chapters, captions, a readout, choices, cards) and the controls the layer's data declares, never
 * which scene it is. Every word comes from the data (data/layer.json words, the scene's own words, its types' labels and meanings); every glyph is the
 * app's own, named in the data. A model writes a scene's JSON; it never writes a page.
 *
 *   import { pageOf, reviewOf, refusedOf } from './pages.mjs';
 *   pageOf(L, id)              the page of a scene that holds every check (the caller checks first: scripts/layer.mjs problems)
 *   refusedOf(L, id, found)    the page that says why a scene that breaks its checks is not drawn
 *   reviewOf(L)                the review page: what the design proves, and every scene
 *   figuresOf(L)               the figures' page: each kind of figure, and its gallery (scripts/gallery.mjs)
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, artworkUsed, effectsOf, linesOf, waysOf, passagePlanes, modelOf, MODEL_SCRIPT } from './layer.mjs';
import { usesSolids } from './solids.mjs';
import { galleryId, kindsOf } from './gallery.mjs';

const { icon, iconSprite } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
const esc = (/** @type {unknown} */ s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const str = (/** @type {unknown} */ v) => String(v);
const fill = (/** @type {string} */ s, /** @type {Record<string, unknown>} */ v) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
/** Where the server serves the layer, the app's public files and the layer's own scripts and stylesheet. */
export const BASE = '/designs/scene-layer/';
export const ARTWORK_PATH = `${BASE}artwork/`;
export const SOUND_PATH = `${BASE}sound/`;
const head = (/** @type {string} */ title) => `<!doctype html>
<!-- built by designs/scene-layer/scripts/pages.mjs when asked for; a design never ships -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="stylesheet" href="/public/css/site.css">
<link rel="stylesheet" href="/public/css/workbench.css">
<link rel="stylesheet" href="${BASE}styles/scene.css">
</head>`;
const header = (/** @type {any} */ W, /** @type {string} */ title, /** @type {string} */ about) => `  <header class="sl-head">
    <p class="sl-badge">${esc(W.design)}</p>
    <h1>${esc(title)}</h1>
    <p>${esc(about)}</p>
  </header>`;
const sceneUrl = (/** @type {string} */ id) => `${BASE}scenes/${encodeURIComponent(id)}`;
const collectionUrl = (/** @type {string} */ id) => `${BASE}collections/${encodeURIComponent(id)}`;
export const FIGURES_PATH = `${BASE}figures`;
const sceneEntry = (/** @type {any} */ s) => `    <li><a href="${sceneUrl(s.id)}">${esc(s.title)}</a><span>${esc(s.about)}</span></li>`;

/** The page of a scene that holds every check. @param {import('./layer.mjs').Layer} L @param {string} id */
export function pageOf(L, id) {
  const W = L.layer.words, scene = L.scenes[id], { figure, data, scripts } = figureOf(L, id);
  const trail = L.collections.filter((/** @type {any} */ c) => c.scenes.includes(id)).map((/** @type {any} */ c) => {
    const next = L.scenes[c.scenes[c.scenes.indexOf(id) + 1]];
    return `<nav aria-label="${esc(c.label)}"><ul class="sl-scenes">
    <li><a href="${collectionUrl(c.id)}">${esc(c.label)}</a></li>
    ${next ? sceneEntry(next) : ''}
  </ul></nav>`;
  }).join('\n');
  return `${head(scene.title)}
<body class="sl-page">
${str(iconSprite())}
<main class="sl-main">
${header(W, scene.title, scene.about)}
${figure}
${trail}
</main>
${data}
${scripts.map((src) => `<script src="${src}"></script>`).join('\n')}
</body>
</html>
`;
}

/**
 * A scene's figure, for its own page and for any page that shows the scene beside another view of it (an infographic's Spatial view): the figure
 * (its canvas, labels, controls, chapter, readout, caption, clock, choices and cards), the data its runtime plays, and the scripts that play it, in
 * order. The page that holds it gives it the app's icon sprite and the layer's stylesheet. A scene that plays a model carries the model resolved at
 * a situation (a host that holds the scene in one gives it, resolved; else the model's defaults), the engine that runs it, and a card the runtime fills
 * for a member, a unit or a pile picked. @param {import('./layer.mjs').Layer} L @param {string} id @param {{ model?: any }} [options]
 * @returns {{ figure: string, data: string, scripts: string[] }}
 */
export function figureOf(L, id, options = {}) {
  const W = L.layer.words, scene = L.scenes[id], V = L.layer.voice, model = scene.model ? options.model ?? modelOf(scene) : null;
  // Each line spoken so far (scripts/voice.mjs), by its place among the scene's tracks: where its clip is served, how long it lasts, and how open a
  // mouth saying it is, moment by moment.
  const clips = Object.fromEntries(linesOf(L, scene).filter((l) => l.clip).map((l) => { const c = /** @type {any} */ (l.clip); return [l.i, { file: `${BASE}${V.dir}/${c.file}`, seconds: c.seconds, open: c.open }]; }));
  const unspoken = !Object.keys(clips).length;
  /** A camera tool: one the data marks a toggle says whether it is on. @param {any} c */
  const tool = (c) => `<button type="button" class="wb-icon-btn sl-tool" data-sl-tool="${c.id}" aria-label="${esc(c.label)}" title="${esc(c.label)}"${c.toggle ? ' aria-pressed="false"' : ''}>${str(icon(c.glyph, 'wb-i-sm'))}</button>`;
  /** A time control: a toggle carries its words for each state, and one with a pressed glyph (Play) shows it while pressed. On a scene whose lines are
   * not spoken yet, Voice says so and cannot be pressed. Captions always can: they are the viewer's to put away. @param {any} c */
  const timeControl = (c) => {
    const off = c.id === 'voice' && unspoken, label = off ? W.unspoken : c.label;
    const states = c.toggle ? ` aria-pressed="false" data-sl-off="${esc(label)}" data-sl-on="${esc(c.pressedLabel ?? label)}"` : '';
    const word = c.shows === 'speed' ? fill(W.speed, { speed: L.layer.time.speeds[0] }) : c.shows === 'label' ? label : '';
    const glyphs = c.pressedGlyph ? `${str(icon(c.glyph, 'wb-i-sm sl-when-off'))}${str(icon(c.pressedGlyph, 'wb-i-sm sl-when-on'))}`
      : `${str(icon(c.glyph, 'wb-i-sm'))}${word ? `<span class="sl-word" data-sl-word>${esc(word)}</span>` : ''}`;
    return `<button type="button" class="wb-icon-btn sl-tool" data-sl-time="${c.id}"${states} aria-label="${esc(label)}" title="${esc(label)}"${off ? ' disabled' : ''}>${glyphs}</button>`;
  };
  const things = new Map(scene.things.map((/** @type {any} */ t) => [t.id, t]));
  const nameOf = (/** @type {string} */ tid) => { const t = things.get(tid); return t.label ?? L.catalog[t.object].label; };
  const links = scene.links ?? [];
  const row = (/** @type {string} */ k, /** @type {string} */ v) => `<dt>${esc(k)}</dt><dd>${v}</dd>`;
  const ends = (/** @type {any[]} */ list, /** @type {'from' | 'to'} */ end) => `<ul class="sl-links">${list.map((l) => `<li>${esc(l.label ? fill(W.link, { thing: nameOf(l[end]), label: l.label }) : nameOf(l[end]))}</li>`).join('')}</ul>`;
  // The card of every thing that can be picked: its kind, its name, what it is, what the scene says of it, the links in and out, what it does now and
  // Follow.
  const cards = scene.things.filter((/** @type {any} */ t) => !t.ground).map((/** @type {any} */ t) => {
    const type = L.catalog[t.object], into = links.filter((/** @type {any} */ l) => l.to === t.id), out = links.filter((/** @type {any} */ l) => l.from === t.id);
    const facts = (t.facts ?? []).map((/** @type {any} */ f) => row(f.label, esc(f.text))).join('');
    return `        <section class="sl-part" data-sl-part="${t.id}" hidden>
          <p class="sl-card-kind">${esc(fill(W.kind, { kind: type.label }))}</p>
          <h2>${esc(nameOf(t.id))}</h2>
          <p>${esc(type.meaning)}</p>
          <dl>${facts}${into.length ? row(W.takesIn, ends(into, 'from')) : ''}${out.length ? row(W.sendsOut, ends(out, 'to')) : ''}${row(W.now, `<output data-sl-now>${esc(W.idle)}</output>`)}</dl>
          <p><button type="button" class="wb-btn wb-btn-ghost wb-btn-sm sl-follow" data-sl-follow="${t.id}" aria-pressed="false" aria-label="${esc(W.follow)}" title="${esc(W.follow)}" data-sl-off="${esc(W.follow)}" data-sl-on="${esc(W.following)}">${str(icon(L.layer.glyphs.follow, 'wb-i-sm'))}<span data-sl-word>${esc(W.follow)}</span></button></p>
        </section>`;
  }).join('\n');
  // The readout of a scene that declares one: its title, and a row for each series, with a meter for one that has a most.
  const byId = new Map((scene.series ?? []).map((/** @type {any} */ s) => [s.id, s]));
  const readout = scene.readout ? `      <aside class="sl-readout" data-sl-readout aria-label="${esc(scene.readout.title)}">
        <h2>${esc(scene.readout.title)}</h2>
${scene.readout.series.map((/** @type {string} */ sid) => { const s = byId.get(sid); return `        <div class="sl-row" data-sl-series="${sid}"><span class="sl-row-label">${esc(s.label)}</span><output data-sl-value></output>${s.most ? '<span class="sl-meter"><span data-sl-meter></span></span>' : ''}</div>`; }).join('\n')}
      </aside>
` : '';
  // A panel for each choice that stops for the person: the question, the options (the scene's chosen one checked) and the button that plays on.
  const choices = (scene.choices ?? []).filter((/** @type {any} */ c) => c.stop).map((/** @type {any} */ c) => `      <form class="sl-choice" data-sl-choice="${c.id}" hidden>
        <fieldset>
          <legend>${esc(c.ask)}</legend>
${c.options.map((/** @type {any} */ o) => `          <label><input type="radio" name="sl-choice-${c.id}" value="${o.id}"${o.id === c.chosen ? ' checked' : ''}> ${esc(o.label)}</label>`).join('\n')}
        </fieldset>
        <button type="submit" class="wb-btn wb-btn-primary">${esc(W.choose)}</button>
      </form>
`).join('');
  const types = Object.fromEntries(scene.objects.map((/** @type {string} */ o) => [o, L.catalog[o]]));
  const { pick, flow, say, motion, direction, pacing, follow, labels, print, time, dots, arrows, layout } = L.layer;
  const voice = { clips, gap: V.gap, rate: V.open.rate, drift: V.drift, volume: V.volume, shown: V.shown, captions: V.captions };
  const artwork = Object.fromEntries([...artworkUsed(scene, L.catalog)].map((id) => [id, `${ARTWORK_PATH}${L.artwork[id].sha256}.png`]));
  const clipsOfEffects = Object.fromEntries(Object.entries(effectsOf(L, scene)).map(([id, clip]) =>
    [id, { file: `${SOUND_PATH}${clip.sha256}.wav`, seconds: clip.seconds }]));
  const sound = { ...L.layer.effects, clips: clipsOfEffects };
  // A scene whose types hold a solid is lit by the engine's next members (data/layer.json solid): physically based, with shadows and glass; every
  // other scene keeps the shared engine's light as it is (two pages first).
  const solids = Boolean(L.layer.solid) && (usesSolids(types) || scene.things.some((/** @type {any} */ t) => t.wears));
  const light = L.layer.solid?.light;
  // The finishes its parts wear (data/layer.json solid.finishes), each grain's maps by the address its digest is served at: only those its types wear.
  const F = L.layer.solid?.finishes;
  const worn = new Set([...Object.values(types).flatMap((/** @type {any} */ t) => [...(t.parts ?? []), ...(t.rig?.joints ?? []).flatMap((/** @type {any} */ j) => j.parts ?? [])]).map((/** @type {any} */ p) => p.finish),
    ...scene.things.flatMap((/** @type {any} */ t) => Object.values(t.wears ?? {}))].filter(Boolean));
  const mapOf = (/** @type {string} */ id) => `${ARTWORK_PATH}${L.artwork[id].sha256}.png`;
  const finishes = F && worn.size ? {
    list: Object.fromEntries([...worn].map((n) => [n, F.list[n]])),
    grains: Object.fromEntries([...new Set([...worn].map((n) => F.list[n].grain))].map((g) => [g, { normal: mapOf(F.grains[g].normal), finish: mapOf(F.grains[g].finish) }])),
  } : null;
  const palette = scene.background ? { ...L.spatial.palette, bg: [1, 3, 5].map((i) => parseInt(scene.background.slice(i, i + 2), 16) / 255) } : L.spatial.palette;
  // A world with no ground may let its camera pass under it (scene.camera.tiltMax); its sky stands beyond its geometry (scene.sky).
  const camera = scene.camera.tiltMax === undefined ? L.spatial.camera : { ...L.spatial.camera, limits: { ...L.spatial.camera.limits, tiltMax: scene.camera.tiltMax } };
  const spatial = { ...L.spatial, camera, ...(scene.sky ? { sky: scene.sky } : {}), palette, lighting: { ...L.spatial.lighting, ...scene.lighting, ...(solids ? {
    solid: { ...(scene.lighting ? { ...light, key: { ...light.key, direction: scene.lighting.direction, shadow: scene.lighting.shadow ?? light.key.shadow },
      exposure: scene.lighting.exposure ?? light.exposure, fill: scene.lighting.fill ?? light.fill } : light), ...(finishes ? { finishes } : {}) }
  } : {}) } };
  const data = { scene, types, spatial, voice, artwork, sound, ways: waysOf(L, scene), ...(scene.passages ? { planes: passagePlanes(scene) } : {}), layer: { pick, flow, say, motion, direction, pacing, follow, labels, print, time, dots, arrows, layout, words: { clock: W.clock, idle: W.idle, said: W.said, chapter: W.chapter, units: W.units, speed: W.speed } } };
  const labeled = scene.things.filter((/** @type {any} */ t) => t.label);
  const says = scene.tracks.some((/** @type {any} */ x) => x.say !== undefined);
  // A scene's lines: its captions, said or printed as said (a print track marked said, words on a face that Captions puts away too).
  const lines = says || scene.tracks.some((/** @type {any} */ x) => x.said === true);
  const timeControls = L.layer.controls.time.filter((/** @type {any} */ c) => !c.needs || (c.needs === 'lines' ? lines : (scene[c.needs] ?? []).length > 0));
  const figure = `  <figure class="sl-figure" data-sl-figure>
    <div class="sl-host" data-sl-host>
      <canvas class="sl-canvas" data-sl-canvas role="img" aria-label="${esc(W.scene)}"></canvas>
      <div class="sl-labels">
${labeled.map((/** @type {any} */ t) => `        <button type="button" class="sl-pill" data-sl-label="${t.id}"${scene.labels === 'focus' ? ' data-sl-focus-only' : ''} aria-pressed="false" hidden>${esc(t.label)}</button>`).join('\n')}
      </div>
      <div class="sl-toolbar" role="toolbar" aria-label="${esc(W.camera)}">
        ${L.layer.controls.camera.map(tool).join('')}
        <span class="sl-sep" aria-hidden="true"></span>
        <span role="group" aria-label="${esc(W.time)}">${timeControls.map(timeControl).join('')}</span>
      </div>
${(scene.chapters ?? []).length ? '      <p class="sl-chapter" data-sl-chapter aria-live="polite" hidden></p>\n' : ''}${readout}${says ? '      <p class="sl-caption" data-sl-caption aria-live="polite" hidden></p>\n' : ''}      <p class="sl-clock" data-sl-clock aria-live="off"></p>
${choices}      <aside class="sl-card" data-sl-card hidden>
        <button type="button" class="wb-icon-btn sl-card-close" data-sl-card-close aria-label="${esc(W.close)}" title="${esc(W.close)}">${str(icon(L.layer.glyphs.close, 'wb-i-sm'))}</button>
${cards}
${model ? `        <section class="sl-part sl-run-card" data-sl-model-card hidden>
          <p class="sl-card-kind" data-sl-mc-kind></p>
          <h2 data-sl-mc-title></h2>
          <dl data-sl-mc-rows></dl>
          <template data-sl-mc-row><dt></dt><dd></dd></template>
          <p class="sl-run-actions"><button type="button" class="wb-btn wb-btn-ghost wb-btn-sm sl-follow" data-sl-follow-run aria-pressed="false" aria-label="${esc(W.follow)}" title="${esc(W.follow)}" data-sl-off="${esc(W.follow)}" data-sl-on="${esc(W.following)}">${str(icon(L.layer.glyphs.follow, 'wb-i-sm'))}<span data-sl-word>${esc(W.follow)}</span></button>
          <button type="button" class="wb-btn wb-btn-ghost wb-btn-sm" data-sl-open-run aria-pressed="false" data-sl-off="${esc(scene.model.words.show)}" data-sl-on="${esc(scene.model.words.hide)}" hidden><span data-sl-word>${esc(scene.model.words.show)}</span></button></p>
        </section>
` : ''}      </aside>
    </div>
${model ? `    <div class="sl-find" data-sl-find role="search"><label class="sl-find-label"><span>${esc(scene.model.words.find)}</span><input type="search" class="sl-find-input" data-sl-find-input autocomplete="off" spellcheck="false"></label><button type="button" class="wb-btn wb-btn-ghost wb-btn-sm" data-sl-find-go>${esc(scene.model.words.findButton)}</button><output class="sl-find-said" data-sl-find-said aria-live="polite"></output></div>
` : ''}    <figcaption class="sl-hint">${esc(W.hint)}</figcaption>
  </figure>`;
  return {
    figure,
    data: `<script type="application/json" data-sl-data>${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>${model ? `\n<script type="application/json" data-sl-model>${JSON.stringify(model).replaceAll('<', '\\u003c')}</script>` : ''}`,
    scripts: ['/public/js/spatial-engine.js', ...(solids ? [`${BASE}${L.layer.solid.engine}`] : []), `${BASE}scripts/timeline.js`, ...(model ? [MODEL_SCRIPT] : []), `${BASE}scripts/scene.js`],
  };
}

/** The page of a scene that breaks its checks: what was found, and no scene. @param {import('./layer.mjs').Layer} L @param {string} id @param {string[]} found */
export function refusedOf(L, id, found) {
  const W = L.layer.words, scene = L.scenes[id];
  return `${head(scene?.title ?? id)}
<body class="sl-page">
<main class="sl-main sl-review">
${header(W, scene?.title ?? id, fill(W.refused, { n: found.length }))}
  <ul class="sl-found">
${found.map((f) => `    <li>${esc(f)}</li>`).join('\n')}
  </ul>
</main>
</body>
</html>
`;
}

/** The review page: what the design proves, and every scene. @param {import('./layer.mjs').Layer} L */
export function reviewOf(L) {
  const W = L.layer.words;
  return `${head(W.title)}
<body class="sl-page">
<main class="sl-main sl-review">
${header(W, W.title, W.about)}
  <ul class="sl-proves">
${W.proves.map((/** @type {string} */ p) => `    <li>${esc(p)}</li>`).join('\n')}
  </ul>
  <h2>${esc(W.scenes)}</h2>
  <ul class="sl-scenes">
${L.collections.map((/** @type {any} */ c) => `    <li><a href="${collectionUrl(c.id)}">${esc(c.title)}</a><span>${esc(c.label)}</span></li>`).join('\n')}
${Object.values(L.scenes).filter((s) => !L.collections.some((/** @type {any} */ c) => c.scenes.includes(s.id))).map(sceneEntry).join('\n')}
  </ul>
${W.figures && Object.keys(L.figures).length ? `  <h2>${esc(W.figures)}</h2>
  <ul class="sl-scenes">
    <li><a href="${FIGURES_PATH}">${esc(W.figures)}</a><span>${esc(W.figuresAbout)}</span></li>
  </ul>
` : ''}</main>
</body>
</html>
`;
}

/** The figures' page: each kind of figure, how many, and the gallery it stands in. @param {import('./layer.mjs').Layer} L */
export function figuresOf(L) {
  const W = L.layer.words;
  return `${head(W.figures)}
<body class="sl-page">
<main class="sl-main sl-review">
${header(W, W.figures, W.figuresAbout)}
  <ul class="sl-scenes">
${kindsOf(L).map((k) => `    <li><a href="${sceneUrl(galleryId(k.kit))}">${esc(fill(W.figureKind, { kind: k.label, count: k.figures.length }))}</a><span>${esc(k.says)}</span></li>`).join('\n')}
  </ul>
</main>
</body>
</html>
`;
}

/** @param {import('./layer.mjs').Layer} L @param {any} collection */
export function collectionOf(L, collection) {
  const { label, title, about, source, scenes } = collection;
  return `${head(title)}
<body class="sl-page">
<main class="sl-main sl-review">
${header({ design: label }, title, about)}
  <ol class="sl-scenes">
${scenes.map((/** @type {string} */ id) => sceneEntry(L.scenes[id])).join('\n')}
  </ol>
  <p><a href="${esc(source.url)}" title="${esc(source.path + ' @ ' + source.revision)}">${esc(source.label)}</a></p>
</main>
</body>
</html>
`;
}
