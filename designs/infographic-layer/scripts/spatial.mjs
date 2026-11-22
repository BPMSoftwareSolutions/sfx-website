// @ts-check
/**
 * An infographic's Spatial view (designs/infographic-layer): the same infographic stood up as a scene of the scene layer and drawn by the scene layer's
 * own page and runtime, held to the scene layer's own checks, nothing of either layer changed. One infographic, both views, one clock: the scene plays
 * the same time the Flat view plays (scripts/layer.mjs timeOf), its flows, steps, captions, chapters, lights and trace choice, less what only a flat
 * drawing can show (its opening's tweens, which bring 2D parts in). How it stands is data (data/layer.json spatial): each card as the object its
 * diagram's own scene map names (src/content/workbench-learning-scenes, the Learning Studio's Spatial view reads the same), a frame as a plate on the
 * ground, a note as a sign printed with its words, a link label as the link's words; positions are the flat layout's, unit canvas units to a world unit.
 * The scene is built when it is asked for and never written.
 *
 *   import { sceneOf, spatialPage } from './spatial.mjs';
 *   sceneOf(L, X, time)          the scene an expanded infographic stands as
 *   await spatialPage(L, id)     { status, html }: the scene layer's page of it, or why the scene layer refuses it
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, BASE, expand, timeOf } from './layer.mjs';
import { refusedOf } from './pages.mjs';

/** The scene an expanded infographic stands as, under the scene layer's contract. @param {any} L @param {any} X @param {any} time */
export function sceneOf(L, X, time) {
  const P = L.layer.spatial, unit = P.unit, shift = time.opened;
  const map = X.spec && fs.existsSync(path.join(ROOT, P.objects, `${X.spec.id}.json`)) ? JSON.parse(fs.readFileSync(path.join(ROOT, P.objects, `${X.spec.id}.json`), 'utf8')).objects : {};
  const at = (/** @type {number[]} */ b) => [Number(((b[0] + b[2] / 2 - X.W / 2) / unit).toFixed(3)), 0, Number(((b[1] + b[3] / 2 - X.H / 2) / unit).toFixed(3))];
  const roles = new Map(X.things.map((/** @type {any} */ t) => [t.id, t.role]));
  /** @type {any[]} */
  const things = [{ id: 'floor', object: P.floor, at: [0, 0, 0], ground: true }];
  for (const t of X.things) {
    if (t.role === 'canvas' || t.role === 'header' || t.role === 'label') continue;
    const words = t.label ?? t.lines?.join(' ');
    if (t.role === 'group') things.push({ id: t.id, object: P.frame, at: at(t.box), scale: [Number((t.box[2] / unit).toFixed(3)), 1, Number((t.box[3] / unit).toFixed(3))], ground: true, ...(words ? { label: words } : {}) });
    else if (t.role === 'note') things.push({ id: t.id, object: P.note, at: at(t.box), faces: { [P.noteFace]: { ground: 'dark', lines: [{ text: words, height: 0.6, color: 'white' }] } } });
    else things.push({ id: t.id, object: map[t.id] ?? P.fallback, at: at(t.box), ...(words ? { label: words } : {}) });
  }
  const kept = new Set(things.map((t) => t.id));
  const labelOf = (/** @type {string} */ lid) => X.things.find((/** @type {any} */ t) => t.id === X.labels.get(lid))?.label;
  const links = X.links.filter((/** @type {any} */ l) => kept.has(l.from) && kept.has(l.to)).map((/** @type {any} */ l) => ({ id: l.id, from: l.from, to: l.to, ...(labelOf(l.id) ? { label: labelOf(l.id) } : {}) }));
  const traceAt = (/** @type {number} */ s) => time.options.find((/** @type {any} */ o) => s >= o.from && s < o.to)?.label ?? X.title;
  const typeOf = (/** @type {string} */ id) => things.find((t) => t.id === id)?.object;
  /** @type {any[]} */
  const tracks = [];
  for (const x of time.scene.tracks) {
    if (x.fade !== undefined || x.move !== undefined || x.go !== undefined || x.print !== undefined) continue;
    const start = Number(Math.max(0, x.start - shift).toFixed(4));
    if (x.flow) tracks.push({ flow: x.flow.filter((/** @type {string} */ id) => links.some((l) => l.id === id)), start, seconds: x.seconds });
    else if (x.say !== undefined) tracks.push({ say: x.say, by: traceAt(x.start), start, seconds: x.seconds });
    else if (x.act !== undefined && kept.has(x.act)) tracks.push({ act: x.act, action: x.action, start, repeat: x.repeat });
    else if (x.shot !== undefined) { const frame = x.shot.filter((/** @type {string} */ id) => kept.has(id)); if (frame.length) tracks.push({ shot: frame, view: P.view, start, ...(x.seconds ? { seconds: x.seconds } : {}), ...(x.zoom ? { zoom: x.zoom } : {}), ...(x.glide !== undefined ? { glide: x.glide } : {}), ...(x.fixed ? { fixed: true } : {}) }); }
  }
  const objects = [...new Set(things.map((t) => t.object))];
  const spans = time.scene.choices.map((/** @type {any} */ c) => ({ ...c, options: c.options.map((/** @type {any} */ o) => ({ ...o, from: Number((o.from - shift).toFixed(4)), to: Number((o.to - shift).toFixed(4)) })) }));
  return {
    $schema: '../../contracts/scene.draft.schema.json',
    id: `infographic-${X.id}`,
    title: X.title,
    about: X.ig.about,
    source: { description: `${X.ig.source.description} Stood up from the infographic ${X.id} (designs/infographic-layer).`, ...(X.ig.source.from ? { from: X.ig.source.from } : {}) },
    objects,
    things: things.filter((t) => t.object !== undefined),
    ...(links.length ? { links } : {}),
    time: { seconds: Number((time.scene.time.seconds - shift).toFixed(4)), loop: time.scene.time.loop, autoplay: time.scene.time.autoplay },
    tracks: tracks.filter((x) => !x.flow || x.flow.length),
    ...(time.scene.chapters.length ? { chapters: time.scene.chapters.map((/** @type {any} */ c) => ({ ...c, start: Number(Math.max(0, c.start - shift).toFixed(4)) })) } : {}),
    ...(spans.length && spans[0].options.length > 1 ? { choices: spans } : {}),
    camera: { view: P.view, frame: things.filter((t) => !t.ground && roles.get(t.id) !== 'note').map((t) => t.id) },
  };
}

/**
 * The scene layer's own page of an infographic's scene, after the scene layer's own checks; or the page that says why they refuse it. Its header
 * carries the way back to the Flat view.
 * @param {any} L @param {string} id
 */
export async function spatialPage(L, id) {
  const scenes = await import('../../scene-layer/scripts/layer.mjs'), pages = await import('../../scene-layer/scripts/pages.mjs');
  const X = expand(L, id), scene = sceneOf(L, X, timeOf(L, X)), S = scenes.loadLayer();
  S.scenes[scene.id] = scene;
  const found = scenes.problems(S, scene.id);
  if (found.length) return { status: 422, html: refusedOf(L, id, found, L.words.spatialRefused) };
  const back = `<nav class="sl-scenes" aria-label="${L.words.views}"><a href="${BASE}infographics/${encodeURIComponent(id)}">${L.words.spatialBack}</a></nav>`;
  return { status: 200, html: pages.pageOf(S, scene.id).replace('</main>', `${back}\n</main>`) };
}
