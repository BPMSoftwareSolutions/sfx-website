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
  ? [box([centre, 0.757, 0.5], [length, 0.022, 0.03], color, null, { glow: 1 }), box([centre, 0.757, -0.5], [length, 0.022, 0.03], color, null, { glow: 1 }), box([centre, 0.68, 0.556], [length, 0.03, 0.012], color, null, { glow: 1 }), box([centre, 0.68, -0.556], [length, 0.03, 0.012], color, null, { glow: 1 })]
  : [box([0.5, 0.757, centre], [0.03, 0.022, length], color, null, { glow: 1 }), box([-0.5, 0.757, centre], [0.03, 0.022, length], color, null, { glow: 1 }), box([0.556, 0.68, centre], [0.012, 0.03, length], color, null, { glow: 1 }), box([-0.556, 0.68, centre], [0.012, 0.03, length], color, null, { glow: 1 })]);

/** The yellow hard-shell suitcase, standing on its wheels on a surface at height `y0`, its middle at x = 0. */
function suitcase(/** @type {number} */ y0) {
  const y = y0 + 0.07 + 0.31;
  return [
    cyl([-0.36, y0 + 0.035, 0.13], [0.035, 0.03, 0.035], 'dark', 'gasket', { rotate: [QUARTER, 0, 0], repeat: [2, [0.72, 0, 0]] }),
    cyl([-0.36, y0 + 0.035, -0.13], [0.035, 0.03, 0.035], 'dark', 'gasket', { rotate: [QUARTER, 0, 0], repeat: [2, [0.72, 0, 0]] }),
    box([0, y, 0], [0.9, 0.62, 0.34], 'gold', 'gloss'),
    box([-0.33, y, 0.172], [0.018, 0.52, 0.01], RIB, 'gloss', { repeat: [7, [0.11, 0, 0]] }),
    box([-0.33, y, -0.172], [0.018, 0.52, 0.01], RIB, 'gloss', { repeat: [7, [0.11, 0, 0]] }),
    box([0, y - 0.02, 0], [0.916, 0.08, 0.364], NAVY, 'matte'),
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

// The poster's monitors (the delayed-bag poster's six, each an AI technique): a display on a pole, its picture the 2D prop's content drawn front-on
// for a screen (designs/infographic-layer/data/crafted/screen-<name>.json), one face for the glass and one for each layer that lights, a hair apart,
// each lit face on a light joint of its own; what moves across the glass (a spot, a scan line, brackets) is a lit part of its own on its joint.
const SCREEN = { w: 1.6, h: 1, y: 1.45, z: 0.0515 };
/** Where a point of a screen's picture (its 320 × 200 document, y down) stands on the glass. */
const onGlass = (/** @type {number} */ u, /** @type {number} */ v, /** @type {number} */ z = SCREEN.z) => [round(-SCREEN.w / 2 + (SCREEN.w * u) / 320), round(SCREEN.y + SCREEN.h / 2 - (SCREEN.h * v) / 200), z];
/** The monitor itself: a base, a pole, a bracket, the housing, the gloss bezel, the glass, the cyan light round its edge and a status lamp. */
function monitorBody() {
  const { w, h, y } = SCREEN, bw = 0.07;
  return [
    cyl([0, 0.02, -0.04], [0.32, 0.04, 0.32], 'dark', 'powder-coat'),
    cyl([0, 0.046, -0.04], [0.3, 0.012, 0.3], 'metal', 'machined-aluminium'),
    cyl([0, 0.475, -0.04], [0.035, 0.85, 0.035], 'metal', 'machined-aluminium'),
    box([0, y - h / 2 - 0.02, -0.06], [0.22, 0.14, 0.05], 'slate', 'graphite-alloy'),
    box([0, y, -0.01], [w + 2 * bw, h + 2 * bw, 0.1], 'dark', 'powder-coat'),
    box([0, y + h / 2 + bw / 2, 0.045], [w + 2 * bw, bw, 0.012], 'dark', 'bezel'),
    box([0, y - h / 2 - bw / 2, 0.045], [w + 2 * bw, bw, 0.012], 'dark', 'bezel'),
    box([-w / 2 - bw / 2, y, 0.045], [bw, h, 0.012], 'dark', 'bezel'),
    box([w / 2 + bw / 2, y, 0.045], [bw, h, 0.012], 'dark', 'bezel'),
    box([0, y, 0.046], [w, h, 0.008], 'dark', 'gloss'),
    box([0, y + h / 2 + bw, 0.052], [w + 2 * bw, 0.008, 0.006], 'ice', null, { glow: 0.8 }),
    box([0, y - h / 2 - bw, 0.052], [w + 2 * bw, 0.008, 0.006], 'ice', null, { glow: 0.8 }),
    box([-w / 2 - bw, y, 0.052], [0.008, h + 2 * bw, 0.006], 'ice', null, { glow: 0.8 }),
    box([w / 2 + bw, y, 0.052], [0.008, h + 2 * bw, 0.006], 'ice', null, { glow: 0.8 }),
    box([w / 2 + 0.01, y - h / 2 - bw / 2, 0.053], [0.03, 0.012, 0.006], 'ok', null, { glow: 1 }),
  ];
}
/**
 * A monitor type: its words, its picture (the screen recipe whose layers its faces wear), the faces lit by light joints in order, the joints that
 * move lit parts across the glass, and its run.
 * @param {{ label: string, meaning: string, art: string, base: string, lit: [string, string, string][], movers?: any[], run: { label: string, seconds: number, names: string[], rows: number[][] } }} o
 *   lit: [face (the picture's layer), joint id, joint label]
 */
function monitor(o) {
  const face = (/** @type {string} */ id, /** @type {number} */ i, /** @type {string | undefined} */ joint) => ({ id, at: [0, SCREEN.y, round(SCREEN.z + 0.0008 * i)], size: [SCREEN.w, SCREEN.h], ...(joint ? { joint } : {}), artwork: `${o.art}-${id}` });
  return {
    label: o.label,
    meaning: o.meaning,
    labelHeight: 2.2,
    parts: monitorBody(),
    faces: [face(o.base, 0), ...o.lit.map(([f, j], i) => face(f, i + 1, j))],
    rig: {
      // Each lit layer has its indicator lamp on the bezel below the glass, lighting with it.
      joints: [...o.lit.map(([, id, label], i) => J(id, label, 'light', { min: 0, max: 1, home: 1, parts: [
        box([-SCREEN.w / 2 + 0.06 + 0.07 * i, SCREEN.y - SCREEN.h / 2 - 0.035, 0.054], [0.03, 0.012, 0.006], 'ice', null, { glow: 1 }),
      ] })), ...(o.movers ?? [])],
      actions: { run: { label: o.run.label, seconds: o.run.seconds, keys: keys(o.run.names, o.run.rows) } },
    },
  };
}

types['fg-route-screen'] = monitor({
  label: 'Route monitor (search)',
  meaning: 'Search: a display on a pole where the route to the gate lights stretch by stretch until it reaches the plane.',
  art: 'screen-route', base: 'screen',
  lit: [['route-1', 'r1', 'The first stretch lights'], ['route-2', 'r2', 'The second stretch lights'], ['route-3', 'r3', 'The third stretch lights'], ['plane', 'arrive', 'The plane is reached']],
  run: { label: 'The route lights to the plane', seconds: 3.6, names: ['r1', 'r2', 'r3', 'arrive'],
    rows: [[0, 0, 0, 0, 0], [0.08, 0.3, 0, 0, 0], [0.22, 1, 0, 0, 0], [0.3, 1, 0.3, 0, 0], [0.44, 1, 1, 0, 0], [0.52, 1, 1, 0.3, 0], [0.68, 1, 1, 1, 0.1], [0.76, 1, 1, 1, 1], [0.82, 1, 1, 1, 0.55], [0.9, 1, 1, 1, 1], [1, 1, 1, 1, 1]] },
});

types['fg-rules-screen'] = monitor({
  label: 'Rules monitor (logic)',
  meaning: 'Logic: a display on a pole checking which routing rules apply, each row evaluated in turn: a check, a check, a cross.',
  art: 'screen-rules', base: 'screen',
  lit: [['result-1', 'row1', 'The first rule applies'], ['result-2', 'row2', 'The second rule applies'], ['result-3', 'row3', 'The third rule does not']],
  run: { label: 'Each rule is checked in turn', seconds: 3, names: ['row1', 'row2', 'row3'],
    rows: [[0, 0, 0, 0], [0.2, 0, 0, 0], [0.26, 1, 0, 0], [0.31, 0.6, 0, 0], [0.36, 1, 0, 0], [0.54, 1, 0, 0], [0.6, 1, 1, 0], [0.65, 1, 0.6, 0], [0.7, 1, 1, 0], [0.82, 1, 1, 0], [0.88, 1, 1, 1], [0.93, 1, 1, 0.6], [1, 1, 1, 1]] },
});

// The most likely place, a lit spot on the glass that moves down the route's lane to its new place after the scan.
const spotAt = onGlass(192, 160, SCREEN.z + 0.006);
types['fg-probability-screen'] = monitor({
  label: 'Probability monitor',
  meaning: 'Probability: a display on a pole where, after a scan, the heat pulses, the likely spot moves to its new place and the bars update.',
  art: 'screen-probability', base: 'screen',
  lit: [['heat', 'pulse', 'The heat pulses'], ['bars', 'update', 'The bars update']],
  movers: [J('spot', 'The likely spot moves', 'prismatic', { axis: 'y', at: spotAt, min: -0.01, max: 0.17, home: 0, parts: [
    P('sphere', spotAt, [0.032, 0.032, 0.012], 'white', null, { glow: 1 }),
    P('sphere', spotAt, [0.06, 0.06, 0.008], 'orchid', null, { glow: 0.6 }),
  ] })],
  run: { label: 'The likely spot moves after the scan', seconds: 3.6, names: ['pulse', 'update', 'spot'],
    rows: [[0, 1, 1, 0.16], [0.12, 0.3, 1, 0.16], [0.24, 1, 1, 0.16], [0.36, 0.4, 1, 0.16], [0.48, 1, 0.5, 0.16], [0.6, 0.7, 0.35, 0.1], [0.74, 0.9, 0.7, -0.008], [0.84, 1, 1, 0], [1, 1, 1, 0]] },
});

// The x-ray's scan line: a lit bar and its picture riding a slide down the glass, shown only while it sweeps.
const lineAt = onGlass(160, 14, SCREEN.z + 0.004);
types['fg-xray-scan'] = monitor({
  label: 'X-ray monitor (classification)',
  meaning: "Classification: a display on a pole where a scan line sweeps down the bag's x-ray and the contents light up behind it, ready to label.",
  art: 'screen-xray', base: 'panel',
  lit: [['contents', 'lit', 'The contents light up']],
  movers: [
    // A cursor slides down the bezel's left edge as the line sweeps; the line, lit only while it sweeps, reaches across the glass from it.
    J('sweep', 'The scan line sweeps down', 'prismatic', { axis: 'y', at: lineAt, min: -0.86, max: 0, home: 0, parts: [box([-SCREEN.w / 2 - 0.035, lineAt[1], 0.055], [0.03, 0.03, 0.008], 'ice', null, { glow: 1 })] }),
    J('line', 'The scan line shows', 'light', { parent: 'sweep', min: 0, max: 1, home: 0, parts: [box([-0.035, lineAt[1], lineAt[2]], [SCREEN.w + 0.07, 0.012, 0.004], 'ice', null, { glow: 1 })] }),
  ],
  run: { label: 'The scan line sweeps the contents', seconds: 3, names: ['lit', 'sweep', 'line'],
    rows: [[0, 0.05, 0, 0], [0.06, 0.05, 0, 1], [0.3, 0.35, -0.3, 1], [0.5, 0.65, -0.52, 1], [0.7, 0.9, -0.74, 1], [0.82, 1, -0.85, 1], [0.9, 1, -0.85, 0], [0.96, 1, 0, 0], [1, 1, 0, 0]] },
});
types['fg-xray-scan'].faces.push({ id: 'scanline', at: [0, SCREEN.y, round(SCREEN.z + 0.004)], size: [SCREEN.w, SCREEN.h], joint: 'line', artwork: 'screen-xray-scanline' });

// The detection's brackets: four lit corners on the glass, the left pair and the right pair sliding in on the bag from wide, then locking.
/** A bracket corner at a point of the picture, its two arms reaching in toward the bag (sx, sy: which way each arm runs, in the picture's units). */
const corner = (/** @type {number} */ u, /** @type {number} */ v, /** @type {number} */ sx, /** @type {number} */ sy) => {
  const [x, y, z] = onGlass(u, v, SCREEN.z + 0.006), arm = 0.13, t = 0.016;
  return [box([x + (sx * arm) / 2, y, z], [arm, t, 0.006], 'orchid', null, { glow: 1 }), box([x, y - (sy * arm) / 2, z], [t, arm, 0.006], 'orchid', null, { glow: 1 })];
};
types['fg-detection-screen'] = monitor({
  label: 'Detection monitor (neural net)',
  meaning: 'Neural networks: a display on a pole where the corner brackets close in on the bag in the camera frame and lock on.',
  art: 'screen-detection', base: 'panel',
  lit: [['lock', 'locked', 'The detection locks']],
  movers: [
    J('left', 'The left brackets close in', 'prismatic', { axis: 'x', at: onGlass(30, 100, SCREEN.z + 0.006), min: -0.22, max: 0.02, home: 0, parts: [...corner(30, 22, 1, 1), ...corner(30, 178, 1, -1)] }),
    J('right', 'The right brackets close in', 'prismatic', { axis: '-x', at: onGlass(290, 100, SCREEN.z + 0.006), min: -0.22, max: 0.02, home: 0, parts: [...corner(290, 22, -1, 1), ...corner(290, 178, -1, -1)] }),
  ],
  run: { label: 'The brackets close in and lock', seconds: 2.6, names: ['left', 'right', 'locked'],
    rows: [[0, -0.2, -0.2, 0], [0.45, 0.02, 0.02, 0], [0.6, -0.01, -0.01, 0], [0.68, 0, 0, 0.9], [0.8, 0, 0, 0.3], [0.9, 0, 0, 0.8], [1, 0, 0, 1]] },
});

types['fg-tracking-screen'] = monitor({
  label: 'Tracking monitor (language model)',
  meaning: "Language models: a display on a pole where the bag's tracking record lights step by step, then a reply is drafted from it line by line.",
  art: 'screen-tracking', base: 'screen',
  lit: [['node-1', 'n1', 'The first record lights'], ['node-2', 'n2', 'The second record lights'], ['node-3', 'n3', 'The third record lights'],
    ['reply-1', 'r1', 'The first line is drafted'], ['reply-2', 'r2', 'The second line is drafted'], ['reply-3', 'r3', 'The third line is drafted'], ['reply-4', 'r4', 'The fourth line is drafted']],
  run: { label: 'The record lights, the reply is drafted', seconds: 3.6, names: ['n1', 'n2', 'n3', 'r1', 'r2', 'r3', 'r4'],
    rows: [[0, 0, 0, 0, 0, 0, 0, 0], [0.08, 0, 0, 0, 0, 0, 0, 0], [0.18, 1, 0, 0, 0, 0, 0, 0], [0.3, 1, 1, 0, 0, 0, 0, 0], [0.42, 1, 1, 1, 0, 0, 0, 0], [0.52, 1, 1, 1, 1, 0, 0, 0],
      [0.64, 1, 1, 1, 1, 1, 0, 0], [0.76, 1, 1, 1, 1, 1, 1, 0], [0.88, 1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1, 1]] },
});

const dir = process.argv[2] ?? path.join(HERE, '../data/objects');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, 'field-guide.json');
fs.writeFileSync(file, `${JSON.stringify({ $schema: SCHEMA, types }, null, 1)}\n`);
console.log(`${file}: ${Object.keys(types).length} types, ${Object.keys(types).join(', ')}`);
