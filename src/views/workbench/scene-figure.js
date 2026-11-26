// @ts-check
/**
 * An infographic's Spatial view: the same infographic stood up as a scene of the scene layer (src/lib/infographic/spatial.js sceneOf),
 * held to the scene's contract (content/scene, at runtime), and the scene layer's own figure of it (designs/scene-layer, approved by the
 * owner 2026-11-22): its canvas, labels, camera and time controls, chapter, caption, clock and a card for each thing, and the data
 * public/js/scene.js plays (data-sl-data). The figure is told what to show by the infographic's own figure around it (sl-show, sl-hide,
 * sl-end), on the same clock. A scene projected from an infographic has no voices, no sound effects and no ways; their settings are
 * carried as the runtime reads them, empty. Every word is the scene layer's, every glyph the workbench's own.
 *
 * An infographic with a world plays a run of a model (the SRE spatial simulation product specification,
 * designs/simulation-layer/SRE-Spatial-Simulation-Product-Specification.md): the figure resolves the model at the situation it is shown in (a
 * workspace's simulation, else the model's defaults) and carries it (data-sl-data's model, with the engine's script), and public/js/scene.js runs it in
 * the page with the same engine: every member of every population its own object, every item its own token, each with its card. The scene's time is
 * the run's window at the world's pace.
 *
 *   sceneFigure(L, X, time, simulation)   { figure, found, flatOnly }: the scene layer's figure of an infographic laid out through the layer L, or
 *                                         what its contract finds in it; simulation is the workspace's run ({ file, params, words }) when one shows it
 */
import { html, raw } from '../../lib/html.js';
import { sceneOf } from '../../lib/infographic/spatial.js';
import { containmentProblems } from '../../lib/scene-containment.js';
import { fill } from '../../lib/infographic/engine.js';
import { validate as validScene } from '../../generated/validators/scene.js';
import { infographicLayer, ARTWORK_PATH, MODEL_SCRIPT } from '../../policy/infographic.js';
import { resolveModel, modelProblems } from '../../lib/simulation.js';
import { sceneLayer as S } from '../../policy/scene-figure.js';
import { jsonAttribute } from '../../policy/learning-spatial.js';
import { icon } from './icons.js';
import { artworkUrl, isMarkReference, markArt } from '../../lib/marks.js';

/** A six-digit hex color as [r, g, b] in 0 to 1, rounded to thousandths. @param {string} hex */
const rgb = (hex) => [1, 3, 5].map((i) => Math.round((parseInt(hex.slice(i, i + 2), 16) / 255) * 1000) / 1000);

/**
 * The scene layer's figure of a laid-out infographic (or a sheet laid out as one), or what the scene's contract finds in it.
 * @param {any} L the layer that laid it out (one that reads a declared diagram for its request, or the shared one) @param {any} X @param {any} time
 * @param {{ file: string, params: Record<string, unknown>, words: Record<string, string> } | null} [simulation] the run a workspace shows it in
 * @returns {{ figure: string, found: string[], flatOnly: string[] }}
 */
export function sceneFigure(L, X, time, simulation = null) {
  const W = S.layer.words, SP = infographicLayer.words.spatial;
  // The scene's artwork: the scene layer's own, and every product logo a thing binds (`mark:<id>`), each standing at its tile's proportions and
  // resolved by the one rule every drawing uses (src/lib/marks.js), for the ground the infographic's look stands on.
  const ground = X.look.theme ?? 'dark';
  const marks = Object.fromEntries(X.things.flatMap((/** @type {any} */ t) => Object.values(t.artwork ?? {}).map((/** @type {any} */ a) => a.asset))
    .filter(isMarkReference).flatMap((/** @type {string} */ a) => { const art = markArt(a, ground); return art ? [[a, { size: art.size }]] : []; }));
  // A world plays the run of the situation it is shown in: a workspace's own when it runs the same model, else the model's defaults.
  const own = simulation && X.ig.world && simulation.file === X.ig.world.model.file ? simulation : null;
  const { flatOnly, ...scene } = sceneOf(L, X, time, S.catalog, { ...S.artwork, ...marks }, own?.words ?? {});
  /** @type {string[]} */
  const found = [];
  /** @type {any} */
  let R = null;
  if (scene.model) {
    const run = resolveModel(scene.model.file, own?.params ?? {});
    R = run.R;
    found.push(...R.found.map((/** @type {string} */ f) => `/model: ${f}`), ...modelProblems(scene, run.model, R).map((f) => `/model: ${f}`));
    if (simulation && !own) found.push(`/model: the world plays ${scene.model.file}; the workspace runs ${simulation.file}`);
    // The scene's time is the run's window, at the world's pace.
    scene.time = { ...scene.time, seconds: Number(Math.max(1, (R.time.window[1] - R.time.window[0]) / scene.model.pace).toFixed(4)) };
  }
  if (!validScene(scene)) for (const e of validScene.errors ?? []) found.push(`${e.instancePath || '/'}: ${e.message}`);
  found.push(...containmentProblems(scene.things));
  for (const o of scene.objects) if (!S.catalog[o]) found.push(`/objects: ${o} is none of the scene layer's object types`);
  if (found.length) return { figure: '', found, flatOnly };
  // The theme's colors laid over the spatial palette by name (its ground, floor, grid, rim ...), so both views stand on one ground.
  const T = L.layer.themes.list.find((/** @type {any} */ x) => x.id === (X.look.theme ?? 'dark'));
  const palette = { ...S.spatial.palette, ...Object.fromEntries(Object.entries(T.spatial.palette ?? {}).map(([name, hex]) => [name, rgb(/** @type {string} */ (hex))])) };
  const spatial = { ...S.spatial, palette, lighting: { ...S.spatial.lighting, ...(/** @type {any} */ (scene).lighting ?? {}) } };
  const V = S.layer.voice;
  const used = new Set(scene.things.flatMap((/** @type {any} */ t) => Object.values(t.artwork ?? {}).map((/** @type {any} */ f) => f.asset)));
  const artwork = Object.fromEntries([...used].map((id) => [id, artworkUrl(id, S.artwork, ARTWORK_PATH, ground)]));
  const types = Object.fromEntries(scene.objects.map((/** @type {string} */ o) => [o, S.catalog[o]]));
  const { pick, flow, say, motion, direction, pacing, follow, labels, print, time: clock, dots, arrows, layout } = S.layer;
  const data = {
    scene, types, spatial, artwork, ways: {},
    // The run: the model at the situation, and the engine's script the page runs it with.
    ...(R ? { model: R, engine: MODEL_SCRIPT } : {}),
    voice: { clips: {}, gap: V.gap, rate: V.open.rate, drift: V.drift, volume: V.volume, shown: V.shown, captions: V.captions },
    sound: { ...S.layer.effects, clips: {} },
    layer: { pick, flow, say, motion, direction, pacing, follow, labels, print, time: clock, dots, arrows, layout, words: { clock: W.clock, idle: W.idle, said: W.said, chapter: W.chapter, units: W.units, speed: W.speed } },
  };
  /** A camera tool: one the data marks a toggle says whether it is on. @param {any} c */
  const tool = (c) => html`<button type="button" class="wb-icon-btn sl-tool" data-sl-tool="${c.id}" aria-label="${c.label}" title="${c.label}"${c.toggle ? raw(' aria-pressed="false"') : ''}>${icon(c.glyph, 'wb-i-sm')}</button>`;
  /** A time control: a toggle carries its words for each state; one with a pressed glyph (Play) shows it while pressed. @param {any} c */
  const timeControl = (c) => {
    const word = c.shows === 'speed' ? fill(W.speed, { speed: S.layer.time.speeds[0] }) : c.shows === 'label' ? c.label : '';
    const glyphs = c.pressedGlyph ? html`${icon(c.glyph, 'wb-i-sm sl-when-off')}${icon(c.pressedGlyph, 'wb-i-sm sl-when-on')}`
      : html`${icon(c.glyph, 'wb-i-sm')}${word ? html`<span class="sl-word" data-sl-word>${word}</span>` : ''}`;
    return html`<button type="button" class="wb-icon-btn sl-tool" data-sl-time="${c.id}"${c.toggle ? html` aria-pressed="false" data-sl-off="${c.label}" data-sl-on="${c.pressedLabel ?? c.label}"` : ''} aria-label="${c.label}" title="${c.label}">${glyphs}</button>`;
  };
  const things = new Map(scene.things.map((/** @type {any} */ t) => [t.id, t]));
  // A thing is named by its label; one with none by the words printed on it (a sign), so two of a type are told apart; else by its type.
  const printed = (/** @type {any} */ t) => Object.values(t.faces ?? {}).flatMap((/** @type {any} */ f) => f.lines ?? []).map((/** @type {any} */ l) => l.text).join(' ');
  const nameOf = (/** @type {string} */ tid) => { const t = things.get(tid); return t.label ?? (printed(t) || S.catalog[t.object].label); };
  const links = scene.links ?? [];
  const row = (/** @type {string} */ k, /** @type {unknown} */ v) => html`<dt>${k}</dt><dd>${v}</dd>`;
  const ends = (/** @type {any[]} */ list, /** @type {'from' | 'to'} */ end) => html`<ul class="sl-links">${list.map((l) => html`<li>${l.label ? fill(W.link, { thing: nameOf(l[end]), label: l.label }) : nameOf(l[end])}</li>`)}</ul>`;
  // The card of every thing that can be picked: its kind, its name, what it is, the links in and out, what it does now and Follow.
  const cards = scene.things.filter((/** @type {any} */ t) => !t.ground).map((/** @type {any} */ t) => {
    const type = S.catalog[t.object], into = links.filter((/** @type {any} */ l) => l.to === t.id), out = links.filter((/** @type {any} */ l) => l.from === t.id);
    return html`<section class="sl-part" data-sl-part="${t.id}" hidden>
          <p class="sl-card-kind">${fill(W.kind, { kind: type.label })}</p>
          <h2>${nameOf(t.id)}</h2>
          <p>${type.meaning}</p>
          <dl>${(t.facts ?? []).map((/** @type {{label: string, text: string}} */ f) => row(f.label, f.text))}${into.length ? row(W.takesIn, ends(into, 'from')) : ''}${out.length ? row(W.sendsOut, ends(out, 'to')) : ''}${row(W.now, html`<output data-sl-now>${W.idle}</output>`)}</dl>
          <p><button type="button" class="wb-btn wb-btn-ghost wb-btn-sm sl-follow" data-sl-follow="${t.id}" aria-pressed="false" aria-label="${W.follow}" title="${W.follow}" data-sl-off="${W.follow}" data-sl-on="${W.following}">${icon(S.layer.glyphs.follow, 'wb-i-sm')}<span data-sl-word>${W.follow}</span></button></p>
        </section>`;
  });
  // The components, each a button that picks its object, and the keys, as a disclosure: the learning copy's words.
  const chips = scene.things.filter((/** @type {any} */ t) => !t.ground);
  const labeled = scene.things.filter((/** @type {any} */ t) => t.label);
  const says = scene.tracks.some((/** @type {any} */ x) => x.say !== undefined);
  // A scene's lines: its captions, said or printed as said (a print track marked said, words on a face that Captions puts away too).
  const lines = says || scene.tracks.some((/** @type {any} */ x) => x.said === true);
  const timeControls = S.layer.controls.time.filter((/** @type {any} */ c) => !c.needs || (c.needs === 'lines' ? lines : (/** @type {any} */ (scene)[c.needs] ?? []).length > 0));
  // The words of a run's card and its find, the world's own.
  const run = scene.model ? scene.model.words : null;
  const figure = html`<figure class="sl-figure" data-sl-figure data-sl-data='${raw(jsonAttribute(data))}'>
    <div class="sl-host" data-sl-host>
      <canvas class="sl-canvas" data-sl-canvas role="img" aria-label="${W.scene}"></canvas>
      <div class="sl-labels">${labeled.map((/** @type {any} */ t) => html`<button type="button" class="sl-pill" data-sl-label="${t.id}" aria-pressed="false" hidden>${t.label}</button>`)}</div>
      <div class="sl-toolbar" role="toolbar" aria-label="${W.camera}">${S.layer.controls.camera.map(tool)}<span class="sl-sep" aria-hidden="true"></span><span role="group" aria-label="${W.time}">${timeControls.map(timeControl)}</span></div>
      ${(scene.chapters ?? []).length ? html`<p class="sl-chapter" data-sl-chapter aria-live="polite" hidden></p>` : ''}
      ${says ? html`<p class="sl-caption" data-sl-caption aria-live="polite" hidden></p>` : ''}
      <p class="sl-clock" data-sl-clock aria-live="off"></p>
      <aside class="sl-card" data-sl-card hidden>
        <button type="button" class="wb-icon-btn sl-card-close" data-sl-card-close aria-label="${W.close}" title="${W.close}">${icon(S.layer.glyphs.close, 'wb-i-sm')}</button>
        ${cards}
        ${run ? html`<section class="sl-part sl-run-card" data-sl-model-card hidden>
          <p class="sl-card-kind" data-sl-mc-kind></p>
          <h2 data-sl-mc-title></h2>
          <dl data-sl-mc-rows></dl>
          <template data-sl-mc-row><dt></dt><dd></dd></template>
          <p class="sl-run-actions"><button type="button" class="wb-btn wb-btn-ghost wb-btn-sm sl-follow" data-sl-follow-run aria-pressed="false" aria-label="${W.follow}" title="${W.follow}" data-sl-off="${W.follow}" data-sl-on="${W.following}">${icon(S.layer.glyphs.follow, 'wb-i-sm')}<span data-sl-word>${W.follow}</span></button>
          <button type="button" class="wb-btn wb-btn-ghost wb-btn-sm" data-sl-open-run aria-pressed="false" data-sl-off="${run?.show}" data-sl-on="${run?.hide}" hidden><span data-sl-word>${run?.show}</span></button></p>
        </section>` : ''}
      </aside>
    </div>
    ${run ? html`<div class="sl-find" data-sl-find role="search"><label class="sl-find-label"><span>${run.find}</span><input type="search" class="sl-find-input" data-sl-find-input autocomplete="off" spellcheck="false"></label><button type="button" class="wb-btn wb-btn-ghost wb-btn-sm" data-sl-find-go>${run.findButton}</button><output class="sl-find-said" data-sl-find-said aria-live="polite"></output></div>` : ''}
    <ul class="sl-chips" aria-label="${SP.components}">${chips.map((/** @type {any} */ t) => html`<li><button type="button" class="sl-chip" data-sl-chip="${t.id}" aria-pressed="false">${nameOf(t.id)}</button></li>`)}</ul>
    <details class="sl-keys"><summary>${SP.keys}</summary><dl>${SP.keyList.map((/** @type {{key: string, does: string}} */ k) => html`<dt>${k.key}</dt><dd>${k.does}</dd>`)}</dl></details>
    <figcaption class="sl-hint">${W.hint}</figcaption>
  </figure>`;
  return { figure: String(figure), found, flatOnly };
}
