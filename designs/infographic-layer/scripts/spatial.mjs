// @ts-check
/**
 * An infographic's Spatial view (designs/infographic-layer): the same infographic stood up as a scene of the scene layer and drawn by the scene layer's
 * own runtime, in the infographic's own figure beside its Flat view, held to the scene layer's own checks. One infographic, both views, one clock: the
 * scene plays the same time on the same clock values as the Flat view (scripts/layer.mjs timeOf): its flows, steps, captions, chapters, lights and trace
 * choice, less what only a flat drawing can show (its opening's tweens, which bring 2D parts in). How it stands is data (data/layer.json spatial): each
 * card as the object its diagram's own scene map names (src/content/workbench-learning-scenes, the Learning Studio's Spatial view reads the same), a
 * frame as a plate on the ground, a note as a sign printed with its words, a link label as the link's words, the backdrop and a bound face's artwork
 * where the profile stands them; positions are the flat layout's, unit canvas units to a world unit. The scene is built when it is asked for and never
 * written.
 *
 *   import { sceneOf, spatialView } from './spatial.mjs';
 *   sceneOf(L, X, time, catalog, artwork, S)   the scene an expanded infographic stands as (S, the scene layer, for one that stands in relief: its
 *                                              types are made into S.catalog, and what the objects contract finds in them comes back as made)
 *   spatialView(L, X, time)                  { figure, data, scripts, found, flatOnly }: the scene layer's figure of it, for the infographic's page,
 *                                            or what the scene layer finds in it
 *
 * An infographic that stands in relief (its spatial.stand: relief) stands as its own Flat drawing on the page instead (scripts/relief.mjs): every part
 * the renderer draws, where it paints it, so its Spatial view cannot disagree with its Flat one.
 */
import { sceneOf as standUp, objectsOf } from '../../../src/lib/infographic/spatial.js';
import { wordsOn, tokenAt } from '../../../src/lib/infographic/draw.js';
import * as scenes from '../../scene-layer/scripts/layer.mjs';
import { figureOf } from '../../scene-layer/scripts/pages.mjs';
import { traceButton } from './layer.mjs';
import { standsInRelief, reliefScene } from './relief.mjs';

/**
 * The scene an expanded infographic stands as (the app's sceneOf), with each card that wears an emblem stood as its provider's figure
 * (data/layer.json spatial figure).
 * @param {any} L @param {any} X @param {any} time @param {Record<string, any>} catalog @param {Record<string, any>} artwork
 */
export function sceneOf(L, X, time, catalog, artwork, S = undefined) {
  const base = standUp(L, X, time, catalog, artwork);
  const relief = standsInRelief(L, X);
  if (relief && !S) throw new Error(`${X.id} stands in relief: its scene is made with the scene layer (S)`);
  const scene = relief ? reliefScene(L, X, time, base, S) : base;
  // A slide whose traces open from the things that end them (its time's opens): each such thing opens its trace in Spatial too, as on the Flat drawing.
  const choice = scene.choices?.[0]?.id;
  if (X.time?.opens && (choice || relief)) for (const f of X.flows) {
    const end = traceButton(X, f), t = scene.things.find((/** @type {any} */ x) => x.id === end);
    if (t) t.opens = { ...(choice ? { choice } : {}), option: f.id };
  }
  if (relief) return scene;
  const face = L.layer.spatial.figure, otherwise = L.layer.spatial.otherwise;
  // An infographic that stands upright (its spatial.stand: a slide) stands as a page on the floor (data/layer.json spatial.stands): every thing on
  // the page where the Flat layout has it, facing the viewer, its links running along the page, and the scene opening on the page's face.
  const stand = X.ig.spatial?.stand ? L.layer.spatial.stands?.[X.ig.spatial.stand] : undefined;
  if (stand) {
    const unit = L.layer.spatial.unit, centre = stand.foot + X.H / 2 / unit, r = (/** @type {number} */ v) => Math.round(v * 1e4) / 1e4;
    for (const t of scene.things) if (!t.ground && !t.on) t.at = [t.at[0], r(centre - t.at[2]), r(stand.gap + t.at[1])];
    const k = [X.W / stand.page[0], X.H / stand.page[1]];
    scene.things.splice(1, 0, { id: 'stand-page', object: stand.board, at: [0, 0, 0], ...(k[0] !== 1 || k[1] !== 1 ? { scale: [r(k[0]), r(k[1]), 1] } : {}) });
    scene.views = [...(scene.views ?? []), { id: 'upright', ...stand.view }];
    scene.camera = { view: 'upright', frame: ['stand-page'] };
    for (const x of scene.tracks) if (x.shot) x.view = 'upright';
    scene.arrows = { ...(scene.arrows ?? {}), route: 'page' };
    // Its words are on its parts, as on the Flat drawing: no label floats over the page; each shows only while the keyboard is on its part.
    scene.labels = 'focus';
    scene.objects = objectsOf(scene);
  }
  // A state a 2D type plays (a finding's glow, a cell's regression, a chamber's verdict) that the object its part stands as has no action for plays
  // that object's own (data/layer.json spatial otherwise), so every change of state still shows in Spatial.
  if (otherwise) {
    const objectOf = new Map(scene.things.map((/** @type {any} */ t) => [t.id, t.object]));
    for (const x of scene.tracks) if (x.act !== undefined && !catalog[objectOf.get(x.act)]?.rig?.actions?.[x.action]) x.action = otherwise;
  }
  if (!face) return scene;
  // A card that wears an artwork on the profile's face (a provider's emblem) stands as the type of the catalog that wears that same artwork: the
  // provider's own figure (the scene layer stands one up from each emblem's recipe). Else it stands as it did.
  /** @type {Map<string, string>} */
  const wearer = new Map();
  for (const [id, type] of Object.entries(catalog)) for (const f of type.faces ?? []) if (f.artwork) wearer.set(f.artwork, id);
  const cards = new Map(X.things.map((/** @type {any} */ t) => [t.id, t]));
  for (const t of scene.things) {
    const card = cards.get(t.id);
    const asset = card?.artwork?.[face]?.asset;
    if (!card?.spatial && asset && wearer.has(asset)) t.object = wearer.get(asset);
  }
  // Its objects named again for the things as they now stand, its world's members' kept (the shared generator's objectsOf).
  return { ...scene, objects: objectsOf(scene) };
}

/**
 * Each thing's words, printed in Spatial as the Flat drawing prints them: on the face of its object named as the 2D face that holds them, in its 2D
 * type's own size, weight and ink (the look's token), with no ground, so the words stand on the solid itself. A header of a standing slide prints on
 * the page's head face, its lines in the order its type sets them. Sizes are the 2D's: a line's height on the face is its size in canvas units over the
 * face's height in canvas units, less the print's fill. @param {any} L @param {any} X @param {any} scene @param {any} S the scene layer
 */
function printWords(L, X, scene, S) {
  const unit = L.layer.spatial.unit, fill = S.layer.print.fill, byId = new Map(X.things.map((/** @type {any} */ t) => [t.id, t]));
  const r = (/** @type {number} */ v) => Math.round(v * 1e4) / 1e4;
  /** A 2D text part's line on a face of this height. @param {any} t2 @param {any} part @param {string[]} words @param {number} high */
  const linesOf = (t2, part, words, high) => {
    const type2 = X.types[t2.object], vars = { ...(type2.defaults ?? {}), ...(t2.vars ?? {}) }, txt = part.text;
    const ink = typeof txt.color === 'string' && txt.color.startsWith('$') ? tokenAt(X.look.tokens, txt.color.slice(1), vars) : txt.color;
    const weight = txt.weight >= 700 ? 800 : txt.weight >= 600 ? 600 : 400;
    return words.map((w) => ({ text: txt.upper ? w.toUpperCase() : w, height: r(Math.min(1, txt.size / fill / (high * unit))), color: { rgb: String(ink).slice(0, 7) }, weight }));
  };
  const textParts = (/** @type {any} */ t2) => (X.types[t2.object]?.parts ?? []).filter((/** @type {any} */ p) => p.text?.face);
  for (const st of scene.things) {
    const t2 = byId.get(st.id), faces = S.catalog[st.object]?.faces ?? [];
    if (!t2 || !faces.length) continue;
    for (const f of faces) {
      const part = textParts(t2).find((/** @type {any} */ p) => p.text.face === f.id), words = part ? wordsOn(t2, f.id) : null;
      if (!part || !words?.length) continue;
      st.faces = { ...(st.faces ?? {}), [f.id]: { ground: 'none', lines: linesOf(t2, part, words, f.size[1]) } };
    }
  }
  // A standing slide's header (its heading) on the page's head face: every text part of its type, top to bottom.
  const page = scene.things.find((/** @type {any} */ t) => t.id === 'stand-page'), head = page && (S.catalog[page.object]?.faces ?? []).find((/** @type {any} */ f) => f.id === 'head');
  if (head) for (const t2 of X.things.filter((/** @type {any} */ t) => t.role === 'header' && textParts(t).length)) {
    const parts = textParts(t2).sort((/** @type {any} */ a, /** @type {any} */ b) => Number(a.text.at[1]) - Number(b.text.at[1]));
    const lines = parts.flatMap((/** @type {any} */ p) => { const w = wordsOn(t2, p.text.face); return w?.length ? linesOf(t2, p, w, head.size[1]) : []; });
    if (lines.length) page.faces = { ...(page.faces ?? {}), head: { ground: 'none', lines } };
  }
}

/**
 * The scene layer's own figure of an infographic's scene, after the scene layer's own checks, for the infographic's page to hold beside its Flat view;
 * or, where those checks find something, what they find.
 * @param {any} L @param {any} X @param {any} time
 */
export function spatialView(L, X, time) {
  const S = scenes.loadLayer(), R = standsInRelief(L, X);
  const { flatOnly, made = [], ...scene } = sceneOf(L, X, time, S.catalog, S.artwork, S);
  // The theme's colors laid over the scene layer's palette by name (its ground, floor, grid, rim ...), so both views stand on one ground.
  const T = L.layer.themes.list.find((/** @type {any} */ x) => x.id === (X.look.theme ?? 'dark')), rgb = (/** @type {string} */ hex) => [1, 3, 5].map((i) => Math.round((parseInt(hex.slice(i, i + 2), 16) / 255) * 1000) / 1000);
  if (T.spatial.palette) S.spatial = { ...S.spatial, palette: { ...S.spatial.palette, ...Object.fromEntries(Object.entries(T.spatial.palette).map(([name, hex]) => [name, rgb(/** @type {string} */ (hex))])) } };
  // The look's own Spatial colours (a slide's connectors and dots in its ink), from its tokens, over the theme's.
  const finish = L.looks[X.look.id]?.spatial;
  const own = finish?.palette;
  if (own) S.spatial = { ...S.spatial, palette: { ...S.spatial.palette, ...Object.fromEntries(Object.entries(own).map(([name, token]) => [name, rgb(String(tokenAt(X.look.tokens, String(token).slice(1))).slice(0, 7))])) } };
  // A standing slide draws its connectors as its Flat drawing does (solid, no arrowheads), and a part off the playing trace fades toward its page.
  const stand = X.ig.spatial?.stand && !R ? L.layer.spatial.stands?.[X.ig.spatial.stand] : undefined;
  if (stand) {
    const { focus, ...states } = stand.edges;
    S.spatial = { ...S.spatial, edges: { ...S.spatial.edges, states: { ...S.spatial.edges.states, ...states }, focus: { ...S.spatial.edges.focus, ...focus } } };
    if (S.layer.solid) S.layer.solid = { ...S.layer.solid, light: { ...S.layer.solid.light, fade: { rgb: stand.fade } } };
  }
  if (R) {
    // A drawing in relief: its words are its drawing's, its parts fade toward its page, and its key light comes the way its painted shadows fall.
    if (S.layer.solid) {
      const light = S.layer.solid.light;
      S.layer.solid = { ...S.layer.solid, light: { ...light, fade: { rgb: R.fade },
        drawing: { ...light.drawing, shadow: finish?.drawingShadow ?? light.drawing.shadow },
        key: { ...light.key, direction: R.light.direction, shadow: { ...light.key.shadow, bias: R.light.bias } },
      } };
    }
  } else printWords(L, X, scene, S);
  S.scenes[scene.id] = scene;
  const found = [...made, ...scenes.problems(S, scene.id)];
  if (found.length) return { figure: '', data: '', scripts: [], found, flatOnly };
  const view = figureOf(S, scene.id);
  if (R) view.scripts.splice(view.scripts.indexOf('/designs/scene-layer/scripts/scene.js'), 0, '/designs/infographic-layer/scripts/relief-pick.js');
  return { ...view, found: [], flatOnly };
}
