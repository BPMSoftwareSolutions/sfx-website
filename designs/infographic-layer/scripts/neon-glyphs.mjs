// @ts-check
/**
 * The neon glyph props' VectorCraft recipes (data/crafted/prop-neon-<name>.json): a line icon of the poster glyph library (data/looks/poster-icons.json
 * icons.glyphs, a 24-unit box; scripts/glyphs.mjs draws them) drawn as neon light, every stroke in its tone's light with a glow in its tone's glow
 * (scripts/neon-props.mjs T), so an icon exists once, as data, and a poster or a world simulation places its prop by a box. Each glyph's shapes are
 * grouped into faces, the parts its type's rig moves (a robot's head and its eyes, a lock's shackle and its shield), and each face is drawn once per
 * tone at the same spot, a layer `<tone>-<face>`: a poster binds the tone it wants. A new glyph prop is a row of PROPS; a new tone of one is a word in
 * its tones. The types that use these recipes (data/types/prop-neon-*.json) are data kept by hand. scripts/crafted.mjs then makes each one.
 *
 *   node designs/infographic-layer/scripts/neon-glyphs.mjs                write every neon glyph prop's recipe into data/crafted
 *   node designs/infographic-layer/scripts/neon-glyphs.mjs <dir>          write them into <dir> instead, as drafts (crafted.mjs <dir>/<id>.json --preview <out>)
 */
import fs from 'node:fs';
import path from 'node:path';
import { DESIGN } from './layer.mjs';
import { T, S, layerNew, fileNew, glowFx, pathD, recipe, writeRecipes } from './neon-props.mjs';

/** @type {Record<string, { shapes: any[] }>} */
const GLYPHS = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/looks/poster-icons.json'), 'utf8')).tokens[0].set.icons.glyphs;

/** The document: a 24-unit glyph drawn K times larger, with room round it for its glow. */
const SIZE = 120, K = 4, AT = (SIZE - 24 * K) / 2, WEIGHT = 5.2, BLUR = 7;

/**
 * Each prop: its glyph, what it is, its faces (the indexes of the glyph's shapes each holds, and what that part is) and its tones.
 * @type {Record<string, { glyph: string, about: string, faces: Record<string, [number[], string]>, tones: (keyof typeof T)[] }>}
 */
const PROPS = {
  'prop-neon-robot': { glyph: 'robot', about: 'a robot head with an antenna, ears, a smile and two round eyes: an AI agent', faces: { head: [[0, 1, 2, 3, 4], 'The head, antenna, ears and smile.'], eyes: [[5, 6], 'The two round eyes, so they can blink.'] }, tones: ['cyan'] },
  'prop-neon-code': { glyph: 'code', about: 'angle brackets and a slash: source code', faces: { brackets: [[0, 1], 'The two angle brackets.'], slash: [[2], 'The slash between them.'] }, tones: ['violet', 'white', 'cyan'] },
  'prop-neon-workflow': { glyph: 'workflow-tree', about: 'a box branching down to three boxes: a workflow', faces: { tree: [[0, 1], 'The first box and the branches.'], nodes: [[2, 3, 4], 'The three boxes the work fans out to.'] }, tones: ['violet'] },
  'prop-neon-plug': { glyph: 'plug', about: 'a plug reaching up and right on its cord: an API connection', faces: { plug: [[0, 1], 'The plug and its prongs.'], cord: [[2], 'The cord trailing down and left.'] }, tones: ['orange'] },
  'prop-neon-database': { glyph: 'app-database', about: 'a database drum: data', faces: { drum: [[0, 1], 'The drum: its top and sides.'], band: [[2], 'The band round its middle.'] }, tones: ['pink', 'white'] },
  'prop-neon-wrench': { glyph: 'wrench', about: 'an open-ended wrench: a tool', faces: { wrench: [[0], 'The wrench.'] }, tones: ['teal', 'white'] },
  'prop-neon-crosshair': { glyph: 'crosshair', about: 'a ring crossed by four ticks: a scope taking aim', faces: { ring: [[0], 'The ring.'], ticks: [[1], 'The four ticks crossing it.'] }, tones: ['white'] },
  'prop-neon-bars': { glyph: 'bars-rise', about: 'four bars under a rising arrow: growth', faces: { bars: [[0, 1, 2, 3], 'The four bars.'], trend: [[4, 5], 'The rising arrow over them.'] }, tones: ['cyan'] },
  'prop-neon-people': { glyph: 'people', about: 'a person with two more beside: a workforce', faces: { lead: [[0, 1], 'The person in front.'], team: [[2, 3, 4, 5], 'The two beside.'] }, tones: ['violet'] },
  'prop-neon-shield-lock': { glyph: 'shield-lock', about: 'a padlock in a shield: a control that holds', faces: { shield: [[0], 'The shield.'], lock: [[1, 2], 'The padlock: its body and shackle.'] }, tones: ['teal'] },
  'prop-neon-layers': { glyph: 'app-layers', about: 'three stacked plates: a managed estate of capabilities', faces: { top: [[0], 'The top plate.'], stack: [[1, 2], 'The two plates under it.'] }, tones: ['cyan'] },
  'prop-neon-globe': { glyph: 'app-globe', about: 'a globe with its equator and a meridian: anywhere', faces: { rim: [[0, 1], 'The globe and its equator.'], meridian: [[2], 'The meridian.'] }, tones: ['cyan'] },
  'prop-neon-checklist': { glyph: 'app-checklist', about: 'three lines each ticked: rules written down once', faces: { lines: [[0], 'The three lines.'], ticks: [[1], 'The three ticks beside them.'] }, tones: ['cyan', 'white'] },
  'prop-neon-braces': { glyph: 'braces', about: 'curly braces round three fields: a JSON document under its contract', faces: { left: [[0], 'The opening brace.'], right: [[1], 'The closing brace.'], fields: [[2], 'The three fields between them.'] }, tones: ['white', 'cyan', 'violet'] },
  'prop-neon-cog': { glyph: 'cog', about: 'an eight-toothed cog round its hub: one engine', faces: { teeth: [[0], 'The toothed wheel.'], hub: [[1], 'The hub.'] }, tones: ['white'] },
  'prop-neon-rig': { glyph: 'rig-arm', about: 'an arm jointed at its shoulder and elbow on a base: a rig of joints', faces: { base: [[0, 1], 'The base and the shoulder joint.'], upper: [[2, 3], 'The upper arm and the elbow joint.'], forearm: [[4], 'The forearm and its grip.'] }, tones: ['white'] },
  'prop-neon-clock': { glyph: 'app-clock', about: 'a clock face and its hands: one clock', faces: { rim: [[0], 'The clock face.'], hands: [[1], 'The two hands.'] }, tones: ['white'] },
  'prop-neon-eye': { glyph: 'app-eye', about: 'an open eye and its pupil: seeing it work', faces: { lid: [[0], 'The eye\'s outline.'], pupil: [[1], 'The pupil.'] }, tones: ['cyan'] },
};

const n2 = (/** @type {number} */ v) => Math.round(v * 100) / 100;
const X = (/** @type {number} */ v) => n2(AT + v * K);
/** A glyph path in the document: every coordinate scaled K times and moved to the document's margin (a relative one only scaled); an arc's radii scaled, its flags kept. @param {string} d */
const placed = (d) => {
  let out = '';
  for (const [, cmd, nums] of d.matchAll(/([MmLlHhVvCcSsQqTtAaZz])([^MmLlHhVvCcSsQqTtAaZz]*)/g)) {
    const n = (nums.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? []).map(Number), rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
    const v = (/** @type {number} */ x) => (rel ? n2(x * K) : X(x));
    if (C === 'Z') { out += cmd; continue; }
    if (C === 'A') { const g = []; for (let i = 0; i + 7 <= n.length; i += 7) g.push(n2(n[i] * K), n2(n[i + 1] * K), n[i + 2], n[i + 3], n[i + 4], v(n[i + 5]), v(n[i + 6])); out += `${cmd}${g.join(' ')}`; continue; }
    // A path's first move is from the origin even when it is relative: it is placed like an absolute one, and the pairs after it stay relative lines.
    if (cmd === 'm' && !out) { out += `M${X(n[0])} ${X(n[1])}${n.length > 2 ? `l${n.slice(2).map(v).join(' ')}` : ''}`; continue; }
    out += `${cmd}${n.map(v).join(' ')}`;
  }
  return out;
};
/** One glyph shape as neon light in a tone: its outline in the tone's light, filled where the glyph fills it, glowing in the tone's glow. @param {any} s @param {keyof typeof T} tone */
const shape = (s, tone) => {
  const c = T[tone], fill = s.paint === 'fill' ? { color: c.l } : { none: true };
  const draw = s.path ? pathD(placed(s.path))
    : s.circle ? S('shape.ellipse', { x: X(s.circle[0] - s.circle[2]), y: X(s.circle[1] - s.circle[2]), width: n2(2 * s.circle[2] * K), height: n2(2 * s.circle[2] * K) })
      : s.ellipse ? S('shape.ellipse', { x: X(s.ellipse[0] - s.ellipse[2]), y: X(s.ellipse[1] - s.ellipse[3]), width: n2(2 * s.ellipse[2] * K), height: n2(2 * s.ellipse[3] * K) })
        : S('shape.rectangle', { x: X(s.rect[0]), y: X(s.rect[1]), width: n2(s.rect[2] * K), height: n2(s.rect[3] * K), radius: n2((s.rect[4] ?? 0) * K) });
  return [draw, S('paint.setFill', fill), S('paint.setStroke', { color: c.l }), S('stroke.set', { weight: WEIGHT, cap: 'round', join: 'round' }), glowFx(c.g, 85, BLUR)];
};

/** @param {string} id */
const make = (id) => {
  const P = PROPS[id], g = GLYPHS[P.glyph];
  if (!g) throw new Error(`${id}: the poster glyph library has no ${P.glyph}`);
  const used = Object.values(P.faces).flatMap(([i]) => i).sort((a, b) => a - b);
  if (used.join() !== g.shapes.map((_, i) => i).join()) throw new Error(`${id}: its faces hold shapes ${used.join(',')} of ${P.glyph}'s ${g.shapes.length}; each must be in one face`);
  /** @type {any[]} */
  const steps = [fileNew(id, SIZE, SIZE)];
  /** @type {Record<string, { layer: string, description: string }>} */
  const layers = {};
  for (const tone of P.tones) for (const [face, [idx, what]] of Object.entries(P.faces)) {
    steps.push(layerNew(`${tone}-${face}`), ...idx.flatMap((i) => shape(g.shapes[i], tone)));
    layers[`${id}-${tone}-${face}`] = { layer: `${tone}-${face}`, description: `${what.replace(/\.$/, '')}, in ${tone} neon light.` };
  }
  steps.push(S('select.none'));
  return recipe(id, `A neon line icon of ${P.about} (the poster glyph ${P.glyph}), in ${P.tones.join(', ')} light, each tone at the same spot.`, steps, layers);
};

writeRecipes(Object.fromEntries(Object.keys(PROPS).map((id) => [id, () => make(id)])), 'neon glyph prop recipes');
