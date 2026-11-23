// @ts-check
/**
 * The catalog's figures as galleries (designs/scene-layer): one scene for each kind of figure, the figures that share the kit they are built on first
 * (a provider's figure: its body), stood in rows on the gallery's floor, each named by its subject, a wave running through them as each plays its run
 * in turn. How a gallery stands is data (data/layer.json gallery) and every word is the layer's; the scene is built when it is asked for, held to every
 * check a scene is, and never written.
 *
 *   import { kindsOf, galleryOf } from './gallery.mjs';
 *   kindsOf(L)          [{ kit, label, says, figures: [id ...] }]: the kinds of figure, in the order their first figure stands in the catalog
 *   galleryOf(L, kit)   the scene of one kind's gallery, or undefined when there is no such kind
 */

/** @param {number} v */
const round = (v) => Math.round(v * 1000) / 1000;
const fill = (/** @type {string} */ s, /** @type {Record<string, unknown>} */ v) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));

/** The kinds of figure: the kit each is built on first, with the figures built on it. @param {import('./layer.mjs').Layer} L */
export function kindsOf(L) {
  /** @type {Map<string, string[]>} */
  const kinds = new Map();
  for (const [id, f] of Object.entries(L.figures)) {
    const kit = f.kits[0];
    if (!kinds.has(kit)) kinds.set(kit, []);
    /** @type {string[]} */ (kinds.get(kit)).push(id);
  }
  return [...kinds].map(([kit, figures]) => ({ kit, label: L.kits[kit]?.label ?? kit, says: L.kits[kit]?.says ?? '', figures }));
}

/** The scene id of a kind's gallery. @param {string} kit */
export const galleryId = (kit) => `figures-${kit}`;

/**
 * One kind's gallery, as a scene under the scene contract: its figures in rows, each named by its subject and playing its run as the wave reaches it.
 * @param {import('./layer.mjs').Layer} L @param {string} kit
 */
export function galleryOf(L, kit) {
  const kind = kindsOf(L).find((k) => k.kit === kit), G = L.layer.gallery, W = L.layer.words;
  if (!kind || !G) return undefined;
  const n = kind.figures.length, cols = Math.min(G.row, n), rows = Math.ceil(n / G.row);
  const things = kind.figures.map((id, i) => ({
    id,
    object: id,
    at: [round(((i % G.row) - (cols - 1) / 2) * G.spacing[0]), 0, round((Math.floor(i / G.row) - (rows - 1) / 2) * G.spacing[1])],
    label: L.figures[id].subject?.id ?? id,
  }));
  return {
    $schema: '../../contracts/scene.draft.schema.json',
    id: galleryId(kit),
    title: fill(W.figureKind, { kind: kind.label, count: n }),
    about: `${kind.says}. ${W.figuresAbout}`,
    source: { description: `The ${n} figures built on ${kit}, each stood up from its recipe by ${L.sourceOf[kind.figures[0]]}; built when it is asked for, never written.` },
    objects: [G.floor, ...kind.figures],
    things: [{ id: 'floor', object: G.floor, at: [0, 0, 0], ground: true }, ...things],
    time: { seconds: round(n * G.wave + G.rest), loop: true, autoplay: true },
    tracks: things.map((t, i) => ({ act: t.id, action: L.layer.pick.action, start: round(i * G.wave), repeat: 'once' })),
    camera: { view: G.view, frame: things.map((t) => t.id) },
  };
}
