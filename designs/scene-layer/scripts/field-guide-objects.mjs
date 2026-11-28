// @ts-check
/**
 * The AI Techniques field guide's objects as 3D types for world scenes (data/objects/field-guide.json, held to contracts/objects.draft.schema.json),
 * written from their generators: each object of the guide's illustrated posters in the one part and rig grammar, every part wearing one of the layer's
 * physical finishes (data/layer.json solid.finishes) and only what really gives light glowing, its `run` acting out what the object does, as its 2D prop
 * does (designs/infographic-layer/data/types/prop-<id>.json). Anything computed stays computed here: a belt's rollers, a leaf's bars, a suitcase's ribs.
 * The scene that stands them (data/scenes/field-guide-objects.json) is data kept by hand and is not written here.
 *
 *   node designs/scene-layer/scripts/field-guide-objects.mjs          write data/objects/field-guide.json
 *   node designs/scene-layer/scripts/field-guide-objects.mjs <dir>    write it into <dir> instead, as a draft
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA = '../../contracts/objects.draft.schema.json';
const QUARTER = Math.PI / 2;

const round = (/** @type {number} */ n) => Number(n.toFixed(4));
/**
 * A part: its shape, where its centre stands, its size, its colour and finish; `o` adds glow, rotate or repeat. A part that gives light names no finish.
 * @param {string} mesh @param {number[]} at @param {number[]} size @param {any} color @param {string | null} finish @param {Record<string, any>} [o]
 */
const P = (mesh, at, size, color, finish, o = {}) => {
  /** @type {Record<string, any>} */
  const p = { mesh, at: at.map(round), size: size.map(round), color };
  if (finish) p.finish = finish;
  if (o.glow !== undefined) p.glow = o.glow;
  if (o.rotate) p.rotate = o.rotate.map(round);
  if (o.repeat) p.repeat = { count: o.repeat[0], step: o.repeat[1].map(round) };
  return p;
};
const box = (/** @type {number[]} */ at, /** @type {number[]} */ size, /** @type {any} */ color, /** @type {string | null} */ finish, o = {}) => P('box', at, size, color, finish, o);
const cyl = (/** @type {number[]} */ at, /** @type {number[]} */ size, /** @type {any} */ color, /** @type {string | null} */ finish, o = {}) => P('cylinder', at, size, color, finish, o);
const mix = (/** @type {string} */ a, /** @type {string} */ b, /** @type {number} */ s) => ({ mix: [a, b, s] });
/** A rig joint: its identity, then what the type needs (axis, at, parent, limits, parts). */
const J = (/** @type {string} */ id, /** @type {string} */ label, /** @type {string} */ type, /** @type {Record<string, any>} */ o) => ({ id, label, type, ...o });
/** A run's keys: one row per moment, `[at, value of each named joint ...]`. */
const keys = (/** @type {string[]} */ names, /** @type {number[][]} */ rows) => rows.map(([at, ...v]) => ({ at, joints: Object.fromEntries(names.map((n, i) => [n, v[i]])) }));

const NAVY = mix('dark', 'blue', 0.3);
const RIB = mix('gold', 'dark', 0.22);

/**
 * A roller belt's frame, bed, rollers and lit rails, running along x (`along` 'x') or z, centred on the foot, its rollers' tops at 0.72.
 * @param {'x' | 'z'} along @param {number} length @param {number} centre where its middle stands along its run
 */
function rollerBelt(along, length, centre) {
  const X = along === 'x', at = (/** @type {number} */ u, /** @type {number} */ y, /** @type {number} */ v) => (X ? [centre + u, y, v] : [v, y, centre + u]);
  const size = (/** @type {number} */ u, /** @type {number} */ y, /** @type {number} */ v) => (X ? [u, y, v] : [v, y, u]);
  const step = (/** @type {number} */ s) => (X ? [s, 0, 0] : [0, 0, s]);
  const n = Math.round(length / 0.2), legs = length - 0.5;
  return [
    box(at(-legs / 2, 0.015, 0.42), size(0.14, 0.03, 0.14), 'shadow', 'gasket', { repeat: [2, step(legs)] }),
    box(at(-legs / 2, 0.015, -0.42), size(0.14, 0.03, 0.14), 'shadow', 'gasket', { repeat: [2, step(legs)] }),
    box(at(-legs / 2, 0.31, 0.42), size(0.08, 0.58, 0.08), 'slate', 'graphite-alloy', { repeat: [2, step(legs)] }),
    box(at(-legs / 2, 0.31, -0.42), size(0.08, 0.58, 0.08), 'slate', 'graphite-alloy', { repeat: [2, step(legs)] }),
    box(at(0, 0.2, 0.42), size(legs, 0.04, 0.04), 'slate', 'graphite-alloy'),
    box(at(0, 0.2, -0.42), size(legs, 0.04, 0.04), 'slate', 'graphite-alloy'),
    box(at(0, 0.6, 0), size(length, 0.06, 0.96), 'dark', 'powder-coat'),
    cyl(at(-length / 2 + 0.1, 0.67, 0), [0.05, 0.98, 0.05], 'metal', 'aluminium-alloy', { rotate: X ? [QUARTER, 0, 0] : [0, 0, QUARTER], repeat: [n, step(0.2)] }),
    box(at(0, 0.68, 0.52), size(length + 0.04, 0.14, 0.06), 'metal', 'machined-aluminium'),
    box(at(0, 0.68, -0.52), size(length + 0.04, 0.14, 0.06), 'metal', 'machined-aluminium'),
    box(at(-length / 2 - 0.02, 0.66, 0), size(0.04, 0.16, 1.1), 'metal', 'machined-aluminium'),
    box(at(length / 2 + 0.02, 0.66, 0), size(0.04, 0.16, 1.1), 'metal', 'machined-aluminium'),
  ];
}
/** The rails' light strips along a belt (they give light, so they glow and name no finish). */
const railLights = (/** @type {'x' | 'z'} */ along, /** @type {number} */ length, /** @type {number} */ centre, /** @type {string} */ color) => (along === 'x'
  ? [box([centre, 0.755, 0.495], [length, 0.012, 0.016], color, null, { glow: 0.9 }), box([centre, 0.755, -0.495], [length, 0.012, 0.016], color, null, { glow: 0.9 })]
  : [box([0.495, 0.755, centre], [0.016, 0.012, length], color, null, { glow: 0.9 }), box([-0.495, 0.755, centre], [0.016, 0.012, length], color, null, { glow: 0.9 })]);

/** The yellow hard-shell suitcase, standing on its wheels on a surface at height `y0`, its middle at x = 0. */
function suitcase(/** @type {number} */ y0) {
  const y = y0 + 0.07 + 0.31;
  return [
    cyl([-0.36, y0 + 0.035, 0.13], [0.035, 0.03, 0.035], 'dark', 'gasket', { rotate: [QUARTER, 0, 0], repeat: [2, [0.72, 0, 0]] }),
    cyl([-0.36, y0 + 0.035, -0.13], [0.035, 0.03, 0.035], 'dark', 'gasket', { rotate: [QUARTER, 0, 0], repeat: [2, [0.72, 0, 0]] }),
    box([0, y, 0], [0.9, 0.62, 0.34], 'gold', 'gloss'),
    box([-0.33, y, 0.172], [0.018, 0.52, 0.01], RIB, 'gloss', { repeat: [7, [0.11, 0, 0]] }),
    box([-0.33, y, -0.172], [0.018, 0.52, 0.01], RIB, 'gloss', { repeat: [7, [0.11, 0, 0]] }),
    box([0, y - 0.02, 0], [0.912, 0.08, 0.352], NAVY, 'matte'),
    box([0, y + 0.37, 0], [0.26, 0.035, 0.06], 'dark', 'gasket'),
    box([-0.11, y + 0.34, 0], [0.035, 0.06, 0.05], 'dark', 'gasket', { repeat: [2, [0.22, 0, 0]] }),
    box([-0.465, y + 0.02, 0], [0.03, 0.2, 0.1], 'dark', 'gasket'),
  ];
}
/** The suitcase's bag tag, hanging from the handle over its front, a string, two pink bands and three printed lines. */
function bagTag(/** @type {number} */ y0) {
  const top = y0 + 0.07 + 0.31 + 0.33;
  return [
    box([0.15, top - 0.03, 0.19], [0.008, 0.06, 0.008], 'white', 'matte'),
    box([0.15, top - 0.21, 0.19], [0.09, 0.32, 0.008], 'white', 'ceramic-white'),
    box([0.15, top - 0.12, 0.1955], [0.09, 0.03, 0.004], 'orchid', 'enamel', { repeat: [2, [0, -0.16, 0]] }),
    box([0.15, top - 0.19, 0.1955], [0.06, 0.008, 0.004], 'slate', 'matte', { repeat: [3, [0, -0.03, 0]] }),
  ];
}

/** @type {Record<string, any>} */
const types = {};

// The suitcase on its belt (prop-baggage-belt): the belt stays; the suitcase rides in from the left to its stop, its tag swinging back as it sets
// off and forward as it stops.
types['fg-baggage-belt'] = {
  label: 'Suitcase on a roller belt',
  meaning: 'A yellow hard-shell suitcase riding a steel roller belt, a bag moving through the system: it rides in to its stop, its tag swinging.',
  labelHeight: 1.75,
  parts: [...rollerBelt('x', 3.2, 0), ...railLights('x', 3.2, 0, 'ice')],
  rig: {
    joints: [
      J('ride', 'The suitcase rides the belt', 'prismatic', { axis: 'x', at: [0, 0.72, 0], min: -1, max: 0, home: 0, parts: suitcase(0.72) }),
      J('swing', 'The tag swings from the handle', 'revolute', { parent: 'ride', axis: 'z', at: [0.15, 1.43, 0.19], min: -20, max: 20, home: 0, parts: bagTag(0.72) }),
    ],
    actions: {
      run: {
        label: 'Rides in to its stop, the tag swinging',
        seconds: 3,
        keys: keys(['ride', 'swing'], [[0, -1, 0], [0.12, -0.94, 12], [0.35, -0.6, 5], [0.62, -0.15, 3], [0.72, 0, -12], [0.82, 0, 7], [0.91, 0, -3], [1, 0, 0]]),
      },
    },
  },
};

/** A gate leaf hung at `hinge` (its x), reaching `w` toward the middle (negative: to the left), its bars lit green. */
function leaf(/** @type {number} */ hinge, /** @type {number} */ w) {
  const z = 0.13, mid = hinge + w / 2, s = Math.sign(w), far = hinge + w - s * 0.02;
  return [
    box([hinge + s * 0.02, 1.45, z], [0.04, 1.3, 0.04], 'metal', 'machined-aluminium'),
    box([far, 1.45, z], [0.04, 1.3, 0.04], 'metal', 'machined-aluminium'),
    box([mid, 2.08, z], [Math.abs(w), 0.04, 0.04], 'metal', 'machined-aluminium'),
    box([mid, 0.82, z], [Math.abs(w), 0.04, 0.04], 'metal', 'machined-aluminium'),
    box([mid, 1.45, z], [Math.abs(w), 0.03, 0.03], 'metal', 'machined-aluminium'),
    cyl([hinge + s * 0.1, 1.45, z], [0.012, 1.22, 0.012], 'ok', null, { glow: 0.55, repeat: [7, [s * 0.09, 0, 0]] }),
    box([mid, 2.1, z + 0.025], [Math.abs(w), 0.012, 0.012], 'ok', null, { glow: 1 }),
    box([mid, 0.8, z + 0.025], [Math.abs(w), 0.012, 0.012], 'ok', null, { glow: 1 }),
    box([far, 1.45, z + 0.025], [0.012, 1.3, 0.012], 'ok', null, { glow: 1 }),
  ];
}
/**
 * Parts turned about an upright axis through `pivot` by `deg` degrees (a joint's parts are declared where they stand at home): each centre, its own
 * turn and its repeat's step turned alike.
 * @param {any[]} parts @param {number[]} pivot @param {number} deg
 */
function turnedY(parts, pivot, deg) {
  const t = (deg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
  const turn = (/** @type {number} */ x, /** @type {number} */ z) => [x * c + z * s, -x * s + z * c];
  return parts.map((p) => {
    const [x, z] = turn(p.at[0] - pivot[0], p.at[2] - pivot[2]), q = { ...p, at: [round(pivot[0] + x), p.at[1], round(pivot[2] + z)] };
    const r = p.rotate ?? [0, 0, 0];
    q.rotate = [r[0], round(r[1] + t), r[2]];
    if (p.repeat) { const [sx, sz] = turn(p.repeat.step[0], p.repeat.step[2]); q.repeat = { count: p.repeat.count, step: [round(sx), p.repeat.step[1], round(sz)] }; }
    return q;
  });
}
/** The ready gate's lit state in one colour: the sign's wash, the pillars' inner strips and the cabinets' lamps. */
const lit = (/** @type {string} */ color) => [
  box([0, 2.66, 0.052], [0.94, 0.28, 0.004], mix('dark', color, 0.35), null, { glow: 0.5 }),
  box([-0.755, 1.15, 0], [0.012, 1.9, 0.05], color, null, { glow: 1 }),
  box([0.755, 1.15, 0], [0.012, 1.9, 0.05], color, null, { glow: 1 }),
  box([-1.22, 0.95, 0.255], [0.16, 0.05, 0.01], color, null, { glow: 1 }),
  box([1.22, 0.95, 0.255], [0.16, 0.05, 0.01], color, null, { glow: 1 }),
];

// The ready gate (prop-ready-gate): the portal and the belt through it stay; the sign and strips turn from red to green and the two barred leaves
// swing open on their hinges toward the viewer, as the poster's stand open.
types['fg-ready-gate'] = {
  label: 'Ready gate over a roller belt',
  meaning: "The packing line's ready gate, the rule's conclusion: its sign turns from red to green and its two barred leaves swing open, letting the belt run through.",
  labelHeight: 3.05,
  parts: [
    ...rollerBelt('z', 3, -0.1),
    box([-0.86, 1.15, 0], [0.2, 2.3, 0.24], 'metal', 'machined-aluminium'),
    box([0.86, 1.15, 0], [0.2, 2.3, 0.24], 'metal', 'machined-aluminium'),
    box([0, 2.38, 0], [2.1, 0.2, 0.28], 'metal', 'brushed-housing'),
    box([-1.22, 0.6, 0], [0.44, 1.2, 0.5], 'dark', 'powder-coat'),
    box([1.22, 0.6, 0], [0.44, 1.2, 0.5], 'dark', 'powder-coat'),
    box([-0.3, 2.51, 0], [0.04, 0.06, 0.04], 'metal', 'machined-aluminium', { repeat: [2, [0.6, 0, 0]] }),
    box([0, 2.66, 0], [1, 0.34, 0.1], 'dark', 'bezel'),
  ],
  rig: {
    joints: [
      J('red', 'Not ready: the sign and strips red', 'light', { min: 0, max: 1, home: 0, parts: [...lit('stop'), box([0, 2.66, 0.056], [0.34, 0.06, 0.008], 'stop', null, { glow: 1 })] }),
      J('green', 'Ready: the sign lit green', 'light', { min: 0, max: 1, home: 1, parts: [
        ...lit('ok'), ...railLights('z', 3, -0.1, 'ok'),
        box([-0.07, 2.63, 0.056], [0.13, 0.04, 0.008], 'ok', null, { glow: 1, rotate: [0, 0, -0.8] }),
        box([0.045, 2.665, 0.056], [0.25, 0.04, 0.008], 'ok', null, { glow: 1, rotate: [0, 0, 0.85] }),
      ] }),
      J('left', 'The left leaf swings open', 'revolute', { axis: 'y', at: [-0.75, 1.45, 0.13], min: -80, max: 0, home: -75, parts: turnedY(leaf(-0.75, 0.74), [-0.75, 1.45, 0.13], -75) }),
      J('right', 'The right leaf swings open', 'revolute', { axis: 'y', at: [0.75, 1.45, 0.13], min: 0, max: 80, home: 75, parts: turnedY(leaf(0.75, -0.74), [0.75, 1.45, 0.13], 75) }),
    ],
    actions: {
      run: {
        label: 'Turns green and swings open',
        seconds: 3.4,
        keys: keys(['red', 'green', 'left', 'right'], [[0, 1, 0, 0, 0], [0.18, 1, 0, 0, 0], [0.26, 0.4, 0.55, 0, 0], [0.3, 0.5, 0.2, 0, 0], [0.36, 0, 1, 0, 0],
          [0.44, 0, 1, -3, 3], [0.78, 0, 1, -80, 80], [0.88, 0, 1, -72, 72], [1, 0, 1, -75, 75]]),
      },
    },
  },
};

const dir = process.argv[2] ?? path.join(HERE, '../data/objects');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, 'field-guide.json');
fs.writeFileSync(file, `${JSON.stringify({ $schema: SCHEMA, types }, null, 1)}\n`);
console.log(`${file}: ${Object.keys(types).length} types, ${Object.keys(types).join(', ')}`);
