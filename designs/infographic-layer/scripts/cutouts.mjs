// @ts-check
/**
 * The cut-outs of supplied illustrations, on one page: reads every PhotoCraft recipe (data/recipes) whose crop cuts an object out of an image in the
 * given folder (crop.from under it, with a cut), and writes an inventory infographic, data/infographics/<page-id>.json, that stands each object alone in
 * a grid cell at its own proportions with the `cutout` type, its name from its id and its asset id under it (the id a poster or world binds), grouped under the image it was cut from
 * (named from the image's file name), in the order the image shows them, top to bottom; and after them, “In motion”, every VectorCraft prop drawn
 * after them (data/crafted, its `after` naming one of them), by its type of the same id. The page plays every object's run in turn and loops, and
 * picking one plays it again. It is data like any infographic: check.mjs holds it, and nothing of an object is copied into it but its asset id (its
 * description stays in the catalog).
 *
 *   node designs/infographic-layer/scripts/cutouts.mjs <page-id> <folder> "<title>"          write data/infographics/<page-id>.json
 *   node designs/infographic-layer/scripts/cutouts.mjs <page-id> <folder> "<title>" <dir>    write it into <dir> instead, as a draft
 *
 * <folder> is a path inside the design, as crop.from names it (e.g. data/artificial-intelligence/AI-Techniques-Neon-Infographics/00-Illustrated-posters).
 */
import fs from 'node:fs';
import path from 'node:path';
import { DESIGN } from './layer.mjs';

const [id, folder, title, dir] = process.argv.slice(2);
if (!id || !folder || !title) { console.error('usage: cutouts.mjs <page-id> <folder> "<title>" [<dir>]'); process.exit(2); }
const under = `${folder.replace(/\/+$/, '')}/`;
const recipes = fs.readdirSync(path.join(DESIGN, 'data/recipes')).filter((n) => n.endsWith('.json'))
  .map((n) => JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/recipes', n), 'utf8')))
  .filter((r) => r.crop?.cut && r.crop.from.startsWith(under));
if (!recipes.length) { console.error(`no recipe cuts an object out of an image in ${folder}`); process.exit(1); }
const cutIds = new Set(recipes.map((r) => r.id));
const props = fs.readdirSync(path.join(DESIGN, 'data/crafted')).filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/crafted', f), 'utf8')))
  .filter((r) => (r.after ?? []).some((/** @type {string} */ a) => cutIds.has(a)) && fs.existsSync(path.join(DESIGN, `data/types/${r.id}.json`)))
  .sort((a, b) => a.id.localeCompare(b.id))
  .map((recipe) => ({ recipe, type: JSON.parse(fs.readFileSync(path.join(DESIGN, `data/types/${recipe.id}.json`), 'utf8')) }));

// The grid, as kit.mjs lays a poster's objects: five to a row, each object fitted into its cell's area at its own proportions, no larger than `grow`
// times its own size; a heading over each image's objects.
const K = { width: 2228, margin: 64, columns: 5, top: 280, heading: 96, cell: [420, 400], area: [320, 250], grow: 1.6, step: 0.7 };
const n = (/** @type {number} */ v) => Math.round(v * 10) / 10;
const nameOf = (/** @type {string} */ s) => s.split('-').map((w) => (w === 'ai' ? 'AI' : w)).join(' ').replace(/^./, (c) => c.toUpperCase());
/** @type {Map<string, any[]>} */
const groups = new Map();
for (const r of recipes.sort((a, b) => a.crop.from.localeCompare(b.crop.from) || a.crop.at[1] - b.crop.at[1] || a.crop.at[0] - b.crop.at[0])) {
  if (!groups.has(r.crop.from)) groups.set(r.crop.from, []);
  /** @type {any[]} */ (groups.get(r.crop.from)).push(r);
}

const things = [], tracks = [];
things.push(
  { id: 'page-title', role: 'header', object: 'neon-text', box: [K.margin, 40, K.width - 2 * K.margin, 130], label: title, vars: { style: 'heading', tone: 'white' } },
  { id: 'page-about', role: 'header', object: 'neon-text', box: [K.margin, 160, K.width - 2 * K.margin, 60], label: `Cut out by PhotoCraft, ${recipes.length} objects; ${props.length} redrawn in VectorCraft to move. For any poster, infographic or world. Pick one to play it.`, vars: { style: 'detail', tone: 'muted' } },
);
let y = K.top, i = 0;
[...groups.entries()].forEach(([from, list], g) => {
  const image = path.basename(from).replace(/\.(png|jpe?g)$/i, '').replace(/^\d+-/, '').replace(/-/g, ' ');
  things.push({ id: `image-${g + 1}`, role: 'header', object: 'neon-text', box: [K.margin, y, K.width - 2 * K.margin, 70], label: image, vars: { style: 'source', tone: 'white' } });
  y += K.heading;
  list.forEach((r, k) => {
    const { width: W, height: H } = r.document, s = Math.min(K.area[0] / W, K.area[1] / H, K.grow), w = W * s, h = H * s;
    const x0 = K.margin + (k % K.columns) * K.cell[0], y0 = y + Math.floor(k / K.columns) * K.cell[1], cx = x0 + K.cell[0] / 2, cy = y0 + 10 + K.area[1] / 2;
    things.push(
      { id: r.id, role: 'node', object: 'cutout', box: [n(cx - w / 2), n(cy - h / 2), n(w), n(h)], label: nameOf(r.id), artwork: { picture: { asset: r.id } } },
      { id: `${r.id}-name`, role: 'note', object: 'neon-text-center', box: [x0 + 10, y0 + 272, K.cell[0] - 20, 50], label: nameOf(r.id), vars: { style: 'step', tone: 'white' } },
      { id: `${r.id}-id`, role: 'note', object: 'neon-text-center', box: [x0 + 10, y0 + 322, K.cell[0] - 20, 46], label: r.id, vars: { style: 'detail', tone: 'muted' } },
    );
    tracks.push({ act: r.id, action: 'run', start: n(i++ * K.step), repeat: 'once' });
  });
  y += Math.ceil(list.length / K.columns) * K.cell[1] + 24;
  // The VectorCraft props drawn after this image's cut-outs (data/crafted, their `after`), each by its type of the same id with every layer bound to
  // the face of that name, fitted at its document's proportions, and its own run in turn: the object in motion.
  const cut = new Set(list.map((r) => r.id)), moving = props.filter((p) => p.recipe.after.some((/** @type {string} */ a) => cut.has(a)));
  if (moving.length) {
    things.push({ id: `image-${g + 1}-moving`, role: 'header', object: 'neon-text', box: [K.margin, y, K.width - 2 * K.margin, 60], label: 'In motion', vars: { style: 'kicker', tone: 'muted' } });
    y += K.heading - 20;
    moving.forEach(({ recipe: r, type: t }, k) => {
      const { width: W, height: H } = r.steps[0].params, s = Math.min(K.area[0] / W, K.area[1] / H, K.grow), w = W * s, h = H * s;
      const x0 = K.margin + (k % K.columns) * K.cell[0], y0 = y + Math.floor(k / K.columns) * K.cell[1], cx = x0 + K.cell[0] / 2, cy = y0 + 10 + K.area[1] / 2;
      const key = r.id.replace(/^prop-/, ''), artwork = Object.fromEntries(Object.entries(r.layers).map(([asset, l]) => [/** @type {any} */ (l).layer, { asset }]));
      things.push(
        { id: r.id, role: 'node', object: r.id, box: [n(cx - w / 2), n(cy - h / 2), n(w), n(h)], label: t.label.replace(/^Prop: */, ''), artwork },
        { id: `${r.id}-name`, role: 'note', object: 'neon-text-center', box: [x0 + 10, y0 + 272, K.cell[0] - 20, 50], label: nameOf(key), vars: { style: 'step', tone: 'white' } },
        { id: `${r.id}-id`, role: 'note', object: 'neon-text-center', box: [x0 + 10, y0 + 322, K.cell[0] - 20, 46], label: r.id, vars: { style: 'detail', tone: 'muted' } },
      );
      tracks.push({ act: r.id, action: 'run', start: n(i++ * K.step), repeat: 'once' });
    });
    y += Math.ceil(moving.length / K.columns) * K.cell[1] + 24;
  }
});
// A page with no flows lasts until its last track starts (the engine's timeOf: an action names no length), so the page ends on one more beat, the title
// lit, as every object's run has ended: no run is cut off when the page loops.
const runOf = (/** @type {string} */ type) => JSON.parse(fs.readFileSync(path.join(DESIGN, `data/types/${type}.json`), 'utf8')).rig.actions.run.seconds;
const objectOf = new Map(things.map((t) => [t.id, t.object]));
tracks.push({ act: 'page-title', action: 'run', start: n(Math.max(...tracks.map((x) => x.start + runOf(/** @type {string} */ (objectOf.get(x.act)))))), repeat: 'once' });
const page = {
  $schema: '../../contracts/infographic.draft.schema.json',
  id,
  title,
  about: `Every object cut out of the illustrations in ${folder}, each standing alone as the artwork it is kept as, taken up in turn.`,
  source: { description: `Written by scripts/cutouts.mjs from the PhotoCraft recipes that cut objects out of the images in ${folder}.`, from: `designs/infographic-layer/${folder}` },
  look: 'sovereignty-poster',
  canvas: { size: [K.width, y + 16] },
  opening: false,
  things,
  tracks,
  time: { autoplay: true, loop: true, captions: false },
};
const out = dir ? path.join(dir, `${id}.json`) : path.join(DESIGN, `data/infographics/${id}.json`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify(page, null, 1)}\n`);
console.log(`${out}: ${recipes.length} objects from ${groups.size} images, ${things.length} things`);
