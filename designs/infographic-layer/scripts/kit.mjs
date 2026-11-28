// @ts-check
/**
 * A poster's objects, each standing alone: reads an infographic and every prop it places (a thing whose type is a VectorCraft prop: data/types/prop-*.json
 * with its recipe in data/crafted), in the order the poster first places them, and writes an object kit infographic, data/infographics/<id>-objects.json,
 * that stands each one by itself in a grid cell at its own document's proportions, with the art the poster binds to it, a short name from its id and
 * its id under it, with how many tones its recipe draws it in (on a line of their own where the id line, measured in the poster's face, is wider than
 * its cell; its type's label is its accessible name). The kit plays every object's run in turn and
 * loops, and picking one plays it again, so each prop is seen to work on its own before another poster places it by a box. The kit is data like any
 * infographic: check.mjs holds it, and nothing about a prop is copied into it but the asset ids the poster already binds.
 *
 *   node designs/infographic-layer/scripts/kit.mjs <infographic-id>          write data/infographics/<infographic-id>-objects.json
 *   node designs/infographic-layer/scripts/kit.mjs <infographic-id> <dir>    write it into <dir> instead, as a draft
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLayer, lookOf } from './layer.mjs';
import { textWidth } from '../../../src/lib/learning-diagram.js';

const DESIGN = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const [id, dir] = process.argv.slice(2);
if (!id) { console.error('usage: kit.mjs <infographic-id> [<dir>]'); process.exit(2); }
const read = (/** @type {string} */ f) => JSON.parse(fs.readFileSync(path.join(DESIGN, f), 'utf8'));
const poster = read(`data/infographics/${id}.json`);
// The poster's own face and detail style, to measure an object's id line: a line wider than its cell sets its tones on a line of their own.
const look = lookOf(loadLayer(), poster.look), detail = look.tokens.neon.type.detail;
const fits = (/** @type {string} */ words, /** @type {number} */ width) => textWidth(look.metrics, words, detail.size, detail.weight) <= width;

// The grid: five to a row, each cell an area the object is fitted into at its own proportions, no larger than `grow` times its document.
const K = { width: poster.canvas.size[0], margin: 64, columns: 5, top: 300, cell: [420, 440], area: [300, 240], grow: 1.6, step: 0.9 };

/** @type {Map<string, any>} */
const props = new Map();
for (const t of poster.things ?? []) if (/^prop-/.test(t.object ?? '') && fs.existsSync(path.join(DESIGN, `data/crafted/${t.object}.json`)) && !props.has(t.object)) props.set(t.object, t);
if (!props.size) { console.error(`${id} places no VectorCraft prop`); process.exit(1); }

const n = (/** @type {number} */ v) => Math.round(v * 10) / 10;
const things = [], tracks = [];
things.push(
  { id: 'kit-title', role: 'header', object: 'neon-text', box: [K.margin, 40, K.width - 2 * K.margin, 130], label: `${poster.title}: its objects`, vars: { style: 'heading', tone: 'white' } },
  { id: 'kit-about', role: 'header', object: 'neon-text', box: [K.margin, 168, K.width - 2 * K.margin, 60], label: `Each object is a VectorCraft prop of its own, placed on any poster by a box. ${props.size} objects; pick one to watch it act.`, vars: { style: 'detail', tone: 'muted' } },
);
[...props.entries()].forEach(([object, placed], i) => {
  const type = read(`data/types/${object}.json`), recipe = read(`data/crafted/${object}.json`), { width: W, height: H } = recipe.steps[0].params;
  const s = Math.min(K.area[0] / W, K.area[1] / H, K.grow), w = W * s, h = H * s;
  const x0 = K.margin + (i % K.columns) * K.cell[0], y0 = K.top + Math.floor(i / K.columns) * K.cell[1], cx = x0 + K.cell[0] / 2, cy = y0 + 30 + K.area[1] / 2;
  const key = object.replace(/^prop-/, '');
  // A tone is a layer drawn once per colour at the same spot: a layer named for no face (cube's cyan), or a face's layer with a prefix (layers' cyan-top).
  const faces = new Set((type.faces ?? []).map((/** @type {any} */ f) => f.id));
  const tones = new Set(Object.values(recipe.layers).map((/** @type {any} */ l) => l.layer).filter((/** @type {string} */ l) => !faces.has(l)).map((/** @type {string} */ l) => (faces.has(l.split('-').at(-1) ?? '') ? l.split('-').slice(0, -1).join('-') : l))).size;
  things.push(
    { id: key, role: 'node', object, box: [n(cx - w / 2), n(cy - h / 2), n(w), n(h)], label: type.label.replace(/^Prop: */, ''), artwork: placed.artwork },
    { id: `${key}-name`, role: 'note', object: 'neon-text-center', box: [x0 + 10, y0 + 290, K.cell[0] - 20, 50], label: key.split('-').map((w) => (w === 'ai' ? 'AI' : w)).join(' ').replace(/^./, (c) => c.toUpperCase()), vars: { style: 'step', tone: 'white' } },
    ...[tones > 1 ? `${object} · ${tones} tones` : object].map((label) => (fits(label, K.cell[0] - 20)
      ? { id: `${key}-id`, role: 'note', object: 'neon-text-center', box: [x0 + 10, y0 + 340, K.cell[0] - 20, 46], label, vars: { style: 'detail', tone: 'muted' } }
      : { id: `${key}-id`, role: 'note', object: 'neon-text-center', box: [x0 + 10, y0 + 336, K.cell[0] - 20, 2 * detail.leading - 6], label, lines: [object, `${tones} tones`], vars: { style: 'detail', tone: 'muted' } })),
  );
  tracks.push({ act: key, action: 'run', start: n(i * K.step), repeat: 'once' });
});
const rows = Math.ceil(props.size / K.columns);
const kit = {
  $schema: '../../contracts/infographic.draft.schema.json',
  id: `${id}-objects`,
  title: `${poster.title}: its objects`,
  about: `Every object ${id} places, each standing alone as the prop it is, with the art the poster binds to it, playing its own run in turn.`,
  source: { description: `Written by scripts/kit.mjs from ${id}: its props, each in its own cell at its document's proportions.`, from: `designs/infographic-layer/data/infographics/${id}.json` },
  look: poster.look,
  canvas: { size: [K.width, K.top + rows * K.cell[1] + 40] },
  opening: false,
  things,
  tracks,
  time: { autoplay: true, loop: true, captions: false },
};
const out = dir ? path.join(dir, `${kit.id}.json`) : path.join(DESIGN, `data/infographics/${kit.id}.json`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify(kit, null, 1)}\n`);
console.log(`${out}: ${props.size} objects, ${things.length} things`);
