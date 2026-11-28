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

// The other twelve, as the makers who drew them alongside wrote them: each generator whole in a function of its own (its own helpers, the same
// grammar), returning its types.

/** The delayed-bag poster's machines: the baggage scanner (the suitcase rides in under its magenta beam) and the security camera (it pans and its beam settles). */
function airport() {
// @ts-check
// Airport group 3D objects: fg-baggage-scanner, fg-security-camera. Usage: node airport.gen3d.mjs (run from the repository root)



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

/** @type {Record<string, any>} */
const T = {};

const ROOT = process.cwd();
const STEEL = mix('slate', 'metal', 0.45);

// ---------- the baggage scanner ----------
function scannerParts() {
  const p = [...rollerBelt('x', 3.2, 0), ...railLights('x', 3.2, 0, 'ice')];
  // gantry: four pillars, kick plates, the head housing over the belt
  p.push(box([-0.3, 1.17, 0.64], [0.16, 0.9, 0.14], STEEL, 'brushed-housing', { repeat: [2, [0.6, 0, 0]] }));
  p.push(box([-0.3, 1.17, -0.64], [0.16, 0.9, 0.14], STEEL, 'brushed-housing', { repeat: [2, [0.6, 0, 0]] }));
  p.push(box([0, 0.86, 0.665], [0.76, 0.2, 0.04], 'dark', 'powder-coat'));
  p.push(box([0, 0.86, -0.665], [0.76, 0.2, 0.04], 'dark', 'powder-coat'));
  p.push(box([0, 1.85, 0], [0.84, 0.46, 1.5], STEEL, 'brushed-housing'));
  p.push(box([0, 1.64, 0], [0.9, 0.05, 1.56], 'metal', 'machined-aluminium'));       // underside trim
  p.push(box([0, 2.09, 0], [0.9, 0.04, 1.56], 'metal', 'machined-aluminium'));       // top trim
  p.push(box([0, 1.85, 0.755], [0.9, 0.5, 0.03], 'metal', 'machined-aluminium', { repeat: [2, [0, 0, -1.51]] })); // face trims
  p.push(box([-0.28, 2.125, 0], [0.04, 0.03, 1.2], 'dark', 'bezel', { repeat: [5, [0.14, 0, 0]] })); // roof vents
  p.push(box([-0.3, 1.17, 0.725], [0.1, 0.1, 0.03], 'gold', 'enamel', { repeat: [2, [0.6, 0, 0]] })); // pillar brackets
  p.push(box([-0.3, 1.17, -0.725], [0.1, 0.1, 0.03], 'gold', 'enamel', { repeat: [2, [0.6, 0, 0]] }));
  p.push(cyl([-0.34, 0.66, 0.69], [0.018, 0.02, 0.018], 'metal', 'machined-aluminium', { rotate: [QUARTER, 0, 0], repeat: [2, [0.68, 0, 0]] }));
  p.push(cyl([-0.34, 0.66, -0.69], [0.018, 0.02, 0.018], 'metal', 'machined-aluminium', { rotate: [QUARTER, 0, 0], repeat: [2, [0.68, 0, 0]] }));
  p.push(cyl([-0.4, 2.12, 0.7], [0.02, 0.02, 0.02], 'metal', 'machined-aluminium', { repeat: [2, [0.8, 0, 0]] }));
  p.push(cyl([-0.4, 2.12, -0.7], [0.02, 0.02, 0.02], 'metal', 'machined-aluminium', { repeat: [2, [0.8, 0, 0]] }));
  p.push(box([0, 1.595, 0], [0.56, 0.04, 0.2], 'dark', 'bezel'));                    // the beam's emitter
  // the lamp's mount
  p.push(cyl([0, 2.135, 0], [0.075, 0.05, 0.075], 'dark', 'anodized'));
  p.push(cyl([0, 2.22, 0], [0.085, 0.02, 0.085], 'dark', 'gasket'));
  // the indicator panel on the front (+z)
  p.push(box([0, 1.86, 0.775], [0.6, 0.32, 0.03], 'dark', 'bezel'));
  p.push(box([0, 1.93, 0.795], [0.44, 0.11, 0.01], 'dark', 'gloss'));
  p.push(cyl([-0.18, 1.78, 0.795], [0.028, 0.02, 0.028], 'ok', null, { glow: 0.8, rotate: [QUARTER, 0, 0], repeat: [3, [0.18, 0, 0]] }));
  return p;
}
const beamParts = [
  box([0, 1.57, 0], [0.5, 0.012, 0.16], 'orchid', null, { glow: 1 }),
  { ...cone([0, 1.17, 0], [0.16, 0.8, 0.5], 'orchid', 0.05), glow: 0.3 },
  { ...cone([0, 1.17, 0], [0.05, 0.8, 0.18], 'white', 0.1), glow: 0.6 },
  box([0, 0.742, 0], [0.34, 0.008, 0.96], 'orchid', null, { glow: 0.8 }),
  box([0, 1.93, 0.803], [0.4, 0.014, 0.006], 'orchid', null, { glow: 1 }),
];
const lampParts = [
  P('sphere', [0, 2.275, 0], [0.065, 0.06, 0.065], 'warn', null, { glow: 1 }),
  P('sphere', [0, 2.275, 0], [0.09, 0.085, 0.09], 'warn', null, { glow: 0.3 }),
];
T['fg-baggage-scanner'] = {
  label: 'Baggage scanner over a roller belt',
  meaning: 'A steel baggage-scanner arch over a roller belt: a yellow suitcase rides in under its magenta scan beam, which flares twice as it scans, its lamp lighting.',
  labelHeight: 2.6,
  parts: scannerParts(),
  rig: {
    joints: [
      J('beam', 'The scan beam lighting', 'light', { min: 0, max: 1, home: 0.35, parts: beamParts }),
      J('lamp', 'The roof lamp lighting', 'light', { min: 0, max: 1, home: 0.3, parts: lampParts }),
      J('ride', 'The suitcase rides the rollers', 'prismatic', { axis: 'x', at: [0, 0.72, 0], min: -1.1, max: 0, home: 0, parts: suitcase(0.72) }),
    ],
    actions: {
      run: {
        label: 'Suitcase rides in, the beam flares twice',
        seconds: 4,
        keys: keys(['ride', 'beam', 'lamp'], [[0, -1.1, 0.35, 0.3], [0.08, -1.08, 0.2, 0.3], [0.3, -0.55, 0.2, 0.5], [0.46, -0.07, 0.25, 0.9], [0.52, 0, 0.55, 1], [0.58, 0, 1, 1],
          [0.66, 0, 0.45, 1], [0.74, 0, 1, 1], [0.84, 0, 0.4, 0.8], [0.92, 0, 0.38, 0.5], [1, 0, 0.35, 0.3]]),
      },
    },
  },
};

// ---------- the security camera ----------
const PITCH = 0.3, SP = Math.sin(PITCH), CP = Math.cos(PITCH);
const H = [0, 1.62, 0.72];
/** A part given in head coordinates (u right, v up, w forward along the lens axis), pitched down with the head. axis: 'w' for a cylinder along the lens. */
function hp(mesh, [u, v, w], size, color, finish, o = /** @type {any} */ ({})) {
  const at = [H[0] + u, H[1] + v * CP - w * SP, H[2] + v * SP + w * CP];
  const rotate = o.axis === 'w' ? [QUARTER + PITCH, 0, 0] : [PITCH, 0, 0];
  return P(mesh, at, size, color, finish, { ...o, rotate });
}
function cone(at, size, color, taper) { return { ...P('cone', at, size, color, null, {}), taper }; }
const BALL = [0, 1.5, 0.4];
const headParts = [
  P('sphere', BALL, [0.1, 0.1, 0.1], 'metal', 'machined-aluminium'),
  cyl([0, 1.5, 0.24], [0.04, 0.34, 0.04], 'metal', 'machined-aluminium', { rotate: [QUARTER, 0, 0] }),
  hp('box', [0, 0, 0], [0.38, 0.3, 0.82], 'white', 'ceramic-white'),
  hp('box', [0, 0.15, 0.06], [0.4, 0.03, 0.98], 'white', 'ceramic-white'),     // sun visor
  hp('box', [0, 0.12, 0.06], [0.34, 0.025, 0.9], 'metal', 'machined-aluminium'),
  hp('box', [0.19, 0.1, 0.06], [0.02, 0.1, 0.95], 'white', 'ceramic-white', { repeat: [2, [-0.38, 0, 0]] }), // visor side lips follow the pitch only roughly
  hp('box', [0, 0.0, 0.42], [0.42, 0.34, 0.03], 'metal', 'machined-aluminium'),  // front bezel plate
  hp('cylinder', [0, -0.01, 0.47], [0.15, 0.1, 0.15], 'dark', 'bezel', { axis: 'w' }),
  hp('cylinder', [0, -0.01, 0.53], [0.115, 0.03, 0.115], 'dark', 'gloss', { axis: 'w' }),
  hp('sphere', [0, -0.01, 0.52], [0.09, 0.09, 0.05], 'blue', 'gloss'),
  hp('cylinder', [0, -0.01, 0.485], [0.18, 0.01, 0.18], 'orchid', null, { axis: 'w', glow: 0.8 }),
  hp('box', [0, -0.15, -0.1], [0.3, 0.03, 0.6], 'slate', 'graphite-alloy'),
  hp('cylinder', [0, -0.02, -0.45], [0.05, 0.08, 0.05], 'dark', 'gasket', { axis: 'w' }),
  hp('box', [0, 0.0, -0.1], [0.325, 0.012, 0.012], 'slate', 'matte', { repeat: [4, [0, 0.0, 0.14]] }),
  hp('box', [-0.12, 0.07, 0.43], [0.03, 0.03, 0.01], 'ok', null, { glow: 0.4 }),
];
const camParts = [
  cyl([0, 0.02, 0], [0.34, 0.04, 0.34], 'dark', 'powder-coat'),
  cyl([0, 0.8, 0], [0.07, 1.6, 0.07], 'slate', 'graphite-alloy'),
  cyl([0, 0.08, 0], [0.11, 0.1, 0.11], 'slate', 'graphite-alloy'),
  cyl([0.2, 0.045, 0.0], [0.03, 0.03, 0.03], 'metal', 'machined-aluminium', { repeat: [2, [-0.4, 0, 0]] }),
  box([0, 1.5, 0.095], [0.4, 0.5, 0.04], 'metal', 'machined-aluminium'),          // wall plate
  box([0, 1.5, 0.12], [0.34, 0.44, 0.012], 'slate', 'brushed-housing'),
  cyl([-0.14, 1.68, 0.12], [0.018, 0.02, 0.018], 'metal', 'machined-aluminium', { rotate: [QUARTER, 0, 0], repeat: [2, [0.28, 0, 0]] }),
  cyl([-0.14, 1.32, 0.12], [0.018, 0.02, 0.018], 'metal', 'machined-aluminium', { rotate: [QUARTER, 0, 0], repeat: [2, [0.28, 0, 0]] }),
  box([0, 1.5, 0.27], [0.09, 0.09, 0.3], 'metal', 'machined-aluminium'),           // the arm
  box([0, 1.4, 0.2], [0.05, 0.05, 0.28], 'metal', 'machined-aluminium', { rotate: [-0.45, 0, 0] }),   // its brace
  cyl([0, 1.45, 0.4], [0.07, 0.1, 0.07], 'slate', 'graphite-alloy'),               // socket under the ball
];
const coneLen = 0.75, coneBase = 0.3;
const apexW = 0.55;
const apexPt = [H[0], H[1] - 0.01 * CP - apexW * SP, H[2] - 0.01 * SP + apexW * CP];
const cMid = [apexPt[0], apexPt[1] - (coneLen / 2) * SP, apexPt[2] + (coneLen / 2) * CP];
const viewCone = [
  { ...cone(cMid, [coneBase, coneLen, coneBase * 0.7], 'orchid', 0.02), rotate: [PITCH - QUARTER, 0, 0], glow: 0.12 },
  { ...cone(cMid, [coneBase * 0.3, coneLen, coneBase * 0.2], 'orchid', 0.02), rotate: [PITCH - QUARTER, 0, 0], glow: 0.3 },
];
const recLamp = [hp('sphere', [0.12, 0.07, 0.43], [0.03, 0.03, 0.03], 'stop', null, { glow: 1 }), hp('sphere', [0.12, 0.07, 0.43], [0.045, 0.045, 0.045], 'stop', null, { glow: 0.3 })];
T['fg-security-camera'] = {
  label: 'CCTV camera on a wall bracket',
  meaning: 'A white CCTV camera on a steel wall bracket and post: its head pans across and back, its magenta view cone brightening as it settles, its red lamp blinking.',
  labelHeight: 2.05,
  parts: camParts,
  rig: {
    joints: [
      J('pan', 'The head pans about the ball joint', 'revolute', { axis: 'y', at: BALL, min: -40, max: 40, home: 0, parts: headParts }),
      J('cone', 'The view cone brightens', 'light', { parent: 'pan', min: 0.1, max: 0.55, home: 0.2, parts: viewCone }),
      J('lamp', 'The recording lamp blinks', 'light', { parent: 'pan', min: 0, max: 1, home: 1, parts: recLamp }),
    ],
    actions: {
      run: {
        label: 'Pans across and back, the lamp blinking',
        seconds: 4,
        keys: keys(['pan', 'cone', 'lamp'], [[0, 0, 0.2, 1], [0.12, -10, 0.14, 0.2], [0.3, -32, 0.1, 1], [0.5, 7, 0.1, 0.2], [0.62, 28, 0.17, 1], [0.7, 32, 0.35, 1],
          [0.76, 25, 0.55, 0.2], [0.84, 28, 0.55, 1], [0.92, 10, 0.4, 0.2], [1, 0, 0.2, 1]]),
      },
    },
  },
};

// ---------- files ----------
const names = Object.keys(T);
function types() { return T; }
const rows = [['scanner', 'fg-baggage-scanner', -2, 'Baggage scanner'], ['camera', 'fg-security-camera', 1.8, 'Security camera']];
const scene = {
  $schema: '../../contracts/scene.draft.schema.json', id: 'fg-draft-airport', title: 'Airport objects, in 3D (draft)',
  about: 'A baggage scanner scanning a suitcase and a security camera panning: the airport group of the field guide objects, a draft.',
  source: { description: 'Made from the airport posters\' props prop-baggage-scanner and prop-security-camera.' },
  objects: ['studio-floor', ...names],
  lighting: { direction: [-2, 1.6, 1.6], ambient: 0.36, diffuse: 0.72, exposure: 1.22, shadow: { size: 1024, softness: 0, bias: 0.0008, strength: 0.7 }, fill: { direction: [0.4, 0.45, 1], color: '#e2e9f1', intensity: 1.15 } },
  background: '#030409',
  views: [{ id: 'close', tilt: 66, azimuth: -18 }, { id: 'side', tilt: 40, azimuth: 70 }, { id: 'back', tilt: 50, azimuth: 150 }],
  things: [{ id: 'floor', object: 'studio-floor', at: [0, 0, 0], ground: true }, ...rows.map(([id, object, x, label]) => ({ id, object, at: [x, 0, 0], label }))],
  time: { seconds: 6, loop: true, autoplay: true },
  tracks: rows.map(([id]) => ({ act: id, action: 'run', start: 0.5, repeat: 'loop' })),
  camera: { view: process.env.VIEW ?? 'close', frame: rows.map((r) => r[0]) },
};
return types();
}

/** The chaining poster's packing station: the barcode scanner (it tips out and reads), the parcel box (its flaps fold shut and are taped) and the gold mailer (its barcode is scanned and checked). */
function packing() {
// Packing-bench objects as 3D types: barcode scanner in cradle, parcel box, gold mailer.
//   node packing.gen3d.mjs   writes data/objects/fg-draft-packing.json and data/scenes/fg-draft-packing.json



const REPO = '/Users/sidney/source/repos/bpm/sfx-website/designs/scene-layer';
const Q = Math.PI / 2;
const round = (n) => Number(n.toFixed(4));
const P = (mesh, at, size, color, finish, o = {}) => {
  const p = { mesh, at: at.map(round), size: size.map(round), color };
  if (finish) p.finish = finish;
  if (o.glow !== undefined) p.glow = o.glow;
  if (o.rotate) p.rotate = o.rotate.map(round);
  if (o.repeat) p.repeat = { count: o.repeat[0], step: o.repeat[1].map(round) };
  return p;
};
const box = (at, size, color, finish, o = {}) => P('box', at, size, color, finish, o);
const cyl = (at, size, color, finish, o = {}) => P('cylinder', at, size, color, finish, o);
const sph = (at, size, color, finish, o = {}) => P('sphere', at, size, color, finish, o);
const mix = (a, b, s) => ({ mix: [a, b, s] });
const J = (id, label, type, o) => ({ id, label, type, ...o });
const keys = (names, rows) => rows.map(([at, ...v]) => ({ at, joints: Object.fromEntries(names.map((n, i) => [n, v[i]])) }));
const rad = (d) => (d * Math.PI) / 180;
/** Parts turned about a z-parallel axis through pivot [x,y] by deg (centres, own turn and repeat steps). */
function turnedZ(parts, pivot, deg) {
  const t = rad(deg), c = Math.cos(t), s = Math.sin(t);
  const turn = (x, y) => [x * c - y * s, x * s + y * c];
  return parts.map((p) => {
    const [x, y] = turn(p.at[0] - pivot[0], p.at[1] - pivot[1]);
    const q = { ...p, at: [round(pivot[0] + x), round(pivot[1] + y), p.at[2]] };
    const r = p.rotate ?? [0, 0, 0];
    q.rotate = [r[0], r[1], round(r[2] + t)];
    if (p.repeat) { const [sx, sy] = turn(p.repeat.step[0], p.repeat.step[1]); q.repeat = { count: p.repeat.count, step: [round(sx), round(sy), p.repeat.step[2]] }; }
    return q;
  });
}

const types = {};
const BLK = mix('dark', 'slate', 0.45);

// ---------- 1. Barcode scanner in its cradle ----------
const PIV = [0, 0.17];
function scannerLocal() {
  // upright frame; head parts are then tipped down a little, everything leaned back-to-front
  const handle = [
    box([0, 0.42, 0], [0.17, 0.52, 0.22], BLK, 'gloss'),
    box([0.09, 0.42, 0], [0.012, 0.5, 0.18], 'slate', 'gloss'),
    box([0, 0.3, 0.113], [0.15, 0.012, 0.006], 'slate', 'gasket', { repeat: [6, [0, 0.055, 0]] }),
    box([0, 0.3, -0.113], [0.15, 0.012, 0.006], 'slate', 'gasket', { repeat: [6, [0, 0.055, 0]] }),
    cyl([0, 0.19, 0], [0.075, 0.05, 0.1], 'dark', 'gasket'),
    box([0.1, 0.5, 0], [0.04, 0.1, 0.05], 'dark', 'powder-coat'),
    box([0.115, 0.435, 0], [0.04, 0.012, 0.07], 'dark', 'powder-coat'),
    box([0.138, 0.4, 0], [0.012, 0.09, 0.07], 'dark', 'powder-coat'),
    box([0.062, 0.31, 0], [0.012, 0.03, 0.08], 'ok', 'enamel'),
  ];
  const head = [
    box([0.12, 0.8, 0], [0.4, 0.24, 0.28], BLK, 'gloss'),
    box([0.34, 0.795, 0], [0.12, 0.2, 0.24], BLK, 'gloss'),
    box([0.14, 0.915, 0], [0.4, 0.025, 0.22], 'slate', 'gloss'),
    sph([-0.08, 0.8, 0], [0.13, 0.12, 0.14], BLK, 'gloss'),
    sph([0.12, 0.92, 0], [0.2, 0.05, 0.12], BLK, 'gloss'),
    box([0.395, 0.8, 0], [0.04, 0.19, 0.25], 'dark', 'bezel'),
    box([0.4, 0.8, 0], [0.046, 0.13, 0.19], 'slate', 'powder-coat'),
    box([0.426, 0.8, 0], [0.012, 0.11, 0.17], 'ok', null, { glow: 1 }),
    box([0.14, 0.69, 0.131], [0.4, 0.008, 0.006], 'slate', 'machined-aluminium'),
    box([0.14, 0.69, -0.131], [0.4, 0.008, 0.006], 'slate', 'machined-aluminium'),
    box([0.05, 0.915, 0], [0.06, 0.012, 0.1], 'slate', 'bezel'),
  ];
  const beam = [P('wedge', [0.67, 0.8, 0], [0.45, 0.01, 0.5], 'ok', null, { glow: 0.45, rotate: [0, Math.PI, 0] }), box([0.46, 0.8, 0], [0.04, 0.012, 0.2], 'ok', null, { glow: 1 })];
  const f = (parts) => turnedZ(turnedZ(parts, [0, 0.7], -8), PIV, -10);
  return { body: f([...handle, ...head]), beam: f(beam) };
}
const sc = scannerLocal();
types['fg-barcode-scanner'] = {
  label: 'Barcode scanner in its cradle',
  meaning: 'A glossy black pistol-grip barcode scanner standing in its charging cradle on a counter; it tips out, its green beam flashes as it reads, and it settles back.',
  labelHeight: 1.3,
  parts: [
    box([0, 0.03, 0], [1, 0.06, 0.7], mix('slate', 'dark', 0.55), 'matte'),
    box([0, 0.1, 0], [0.4, 0.08, 0.3], 'dark', 'powder-coat'),
    box([0, 0.145, 0.16], [0.4, 0.02, 0.012], 'slate', 'machined-aluminium'),
    box([-0.17, 0.22, 0], [0.06, 0.2, 0.3], 'dark', 'bezel'),
    box([0, 0.15, 0], [0.3, 0.012, 0.24], 'slate', 'gasket'),
    cyl([0, 0.2, 0], [0.1, 0.12, 0.12], 'dark', 'gasket'),
    box([0.18, 0.1, 0.101], [0.05, 0.015, 0.012], 'ok', null, { glow: 1 }),
    box([0.205, 0.1, -0.1], [0.012, 0.045, 0.012], 'slate', 'gasket', { repeat: [2, [0, 0, 0]] }),
  ].slice(0, 7),
  rig: {
    joints: [
      J('tilt', 'The scanner tips out of the cradle', 'revolute', { axis: 'z', at: [PIV[0], PIV[1], 0], min: -20, max: 8, home: 0, parts: sc.body }),
      J('read', 'The green beam flashes as it reads', 'light', { parent: 'tilt', min: 0, max: 1, home: 0, parts: sc.beam }),
    ],
    actions: {
      run: {
        label: 'Tips out, beam flashes, settles back',
        seconds: 3,
        keys: keys(['tilt', 'read'], [[0, 0, 0], [0.1, 3, 0], [0.28, -11, 0], [0.38, -10, 1], [0.46, -11, 0.1], [0.54, -11, 1], [0.62, -10, 0.2], [0.7, -11, 0], [0.82, 2, 0], [0.92, -1, 0], [1, 0, 0]]),
      },
    },
  },
};

// ---------- 2. Parcel box ----------
const CARD = mix('gold', 'stop', 0.32), CARD2 = mix('gold', 'stop', 0.4), TAPE = mix('gold', 'stop', 0.22);
const BW = 1, BH = 0.6, BD = 0.8, FT = 0.014;
/** A flap hinged at x=hinge, reaching w toward the middle, closed, then turned open about z by deg. */
const flap = (hinge, w, deg) => {
  const s = Math.sign(w);
  return turnedZ([
    box([hinge + w / 2, BH + FT / 2, 0], [Math.abs(w), FT, BD], CARD, 'matte'),
    box([hinge + w / 2, BH + FT + 0.002, -0.34], [Math.abs(w) - 0.06, 0.004, 0.012], CARD2, 'matte', { repeat: [9, [0, 0, 0.085]] }),
    box([hinge + w - s * 0.004, BH + FT / 2, 0], [0.008, FT + 0.004, BD], CARD2, 'matte'),
  ], [hinge, BH], deg);
};
types['fg-parcel-box'] = {
  label: 'Cardboard parcel box',
  meaning: 'A corrugated cardboard parcel box: its two long top flaps stand open, fold shut one after the other with a small bounce, and a strip of tape seals them.',
  labelHeight: 1.15,
  parts: [
    box([0, BH / 2 - 0.01, 0], [BW, BH - 0.02, BD], CARD, 'matte'),
    box([0, 0.012, 0], [BW + 0.02, 0.024, BD + 0.02], CARD2, 'matte'),
    box([0, BH - 0.015, BD / 2 + 0.001], [BW - 0.02, 0.03, 0.006], CARD2, 'matte'),
    box([0, BH - 0.015, -BD / 2 - 0.001], [BW - 0.02, 0.03, 0.006], CARD2, 'matte'),
    box([0, BH + 0.005, BD / 2 - 0.003], [0.9, 0.012, 0.012], CARD2, 'matte'),
    box([0, BH + 0.005, -BD / 2 + 0.003], [0.9, 0.012, 0.012], CARD2, 'matte'),
  ],
  rig: {
    joints: [
      J('fold-left', 'The left flap folds about its hinge', 'revolute', { axis: 'z', at: [-BW / 2, BH, 0], min: -10, max: 100, home: 0, parts: flap(-BW / 2, BW / 2 - 0.004, 0) }),
      J('fold-right', 'The right flap folds about its hinge', 'revolute', { axis: 'z', at: [BW / 2, BH, 0], min: -100, max: 10, home: 0, parts: flap(BW / 2, -(BW / 2 - 0.004), 0) }),
      J('seal', 'The tape seals across the flaps', 'light', { min: 0, max: 1, home: 1, parts: [
        box([0, BH + FT + 0.004, 0], [0.13, 0.006, BD + 0.01], TAPE, 'gloss'),
        box([0, BH - 0.1, BD / 2 + 0.006], [0.13, 0.22, 0.005], TAPE, 'gloss'),
        box([0, BH + FT + 0.004, -BD / 2 - 0.003], [0.13, 0.006, 0.02], TAPE, 'gloss'),
        box([0, BH - 0.1, -BD / 2 - 0.006], [0.13, 0.22, 0.005], TAPE, 'gloss'),
      ] }),
    ],
    actions: {
      run: {
        label: 'Flaps fold shut, then the tape seals',
        seconds: 3.4,
        keys: keys(['fold-left', 'fold-right', 'seal'], [[0, 70, -70, 0], [0.12, 70, -70, 0], [0.34, -6, -70, 0], [0.4, 5, -70, 0], [0.45, 0, -70, 0], [0.56, 0, 6, 0],
          [0.68, 0, -6, 0], [0.74, 0, 0, 0], [0.84, 0, 0, 1], [1, 0, 0, 1]]),
      },
    },
  },
};

// ---------- 3. Gold mailer ----------
const BARS = [];
{
  let x = -0.27;
  const w = [1, 2, 1, 1, 3, 1, 2, 1, 1, 2, 3, 1, 1, 2, 1, 3, 1, 1, 2, 1, 1, 3, 2, 1, 1, 2, 1, 1, 3, 1, 2, 1];
  w.forEach((u, i) => { const bw = 0.006 * u; if (i % 2 === 0) BARS.push(box([x + bw / 2, 0.2105, 0.1], [bw, 0.003, 0.11], 'dark', 'matte')); x += bw + 0.006 * 0.9; });
}
const FOIL = 'gold';
types['fg-gold-mailer'] = {
  label: 'Gold foil mailer being scanned',
  meaning: 'A puffy gold foil mailer lying flat with its white shipping label and barcode: a red scan line sweeps the barcode and back, then a green check lights.',
  labelHeight: 0.6,
  parts: [
    box([0, 0.1, 0], [1, 0.2, 0.74], FOIL, 'anodized'),
    sph([-0.5, 0.1, 0], [0.17, 0.1, 0.37], FOIL, 'anodized'),
    sph([0.5, 0.1, 0], [0.17, 0.1, 0.37], FOIL, 'anodized'),
    sph([0, 0.17, 0.3], [0.5, 0.055, 0.1], FOIL, 'gloss'),
    sph([0, 0.17, -0.3], [0.5, 0.055, 0.1], FOIL, 'gloss'),
    box([-0.69, 0.1, 0], [0.04, 0.05, 0.76], mix('gold', 'dark', 0.3), 'anodized'),
    box([0.69, 0.1, 0], [0.04, 0.05, 0.76], mix('gold', 'dark', 0.3), 'anodized'),
    box([-0.71, 0.1, -0.32], [0.012, 0.04, 0.03], mix('gold', 'dark', 0.4), 'anodized', { repeat: [11, [0, 0, 0.064]] }),
    box([0.71, 0.1, -0.32], [0.012, 0.04, 0.03], mix('gold', 'dark', 0.4), 'anodized', { repeat: [11, [0, 0, 0.064]] }),
    box([0, 0.03, 0.375], [1.3, 0.05, 0.02], mix('gold', 'dark', 0.3), 'anodized'),
    box([-0.45, 0.2, -0.28], [0.3, 0.012, 0.012], mix('gold', 'white', 0.4), 'gloss', { rotate: [0, 0.5, 0.05] }),
    box([0.45, 0.2, 0.28], [0.3, 0.012, 0.012], mix('gold', 'white', 0.4), 'gloss', { rotate: [0, -0.4, -0.05] }),
    box([0.5, 0.2, -0.28], [0.25, 0.012, 0.012], mix('gold', 'dark', 0.3), 'gloss', { rotate: [0, -0.7, 0] }),
    box([-0.5, 0.2, 0.26], [0.25, 0.012, 0.012], mix('gold', 'dark', 0.3), 'gloss', { rotate: [0, 0.6, 0] }),
    box([0, 0.2, -0.05], [0.8, 0.012, 0.44], 'white', 'matte'),
    box([0, 0.2, -0.05], [0.82, 0.008, 0.46], 'slate', 'matte'),
    box([-0.3, 0.2085, -0.2], [0.34, 0.003, 0.014], 'dark', 'matte'),
    box([-0.3, 0.2085, -0.16], [0.24, 0.003, 0.012], 'slate', 'matte'),
    box([-0.3, 0.2085, -0.12], [0.3, 0.003, 0.012], 'slate', 'matte'),
    box([0, 0.2085, 0.0], [0.76, 0.003, 0.004], 'slate', 'matte'),
    ...BARS,
  ],
  rig: {
    joints: [
      J('sweep', 'The scan line sweeps the barcode', 'prismatic', { axis: 'x', at: [-0.28, 0.21, 0.1], min: 0, max: 0.56, home: 0, parts: [box([-0.28, 0.2, 0.1], [0.012, 0.004, 0.17], 'white', 'matte')] }),
      J('laser', 'The scan line shows while it reads', 'light', { parent: 'sweep', min: 0, max: 1, home: 0, parts: [
        box([-0.28, 0.216, 0.1], [0.012, 0.008, 0.17], 'stop', null, { glow: 1 }),
        box([-0.28, 0.212, 0.1], [0.03, 0.002, 0.15], mix('stop', 'dark', 0.5), null, { glow: 0.4 }),
      ] }),
      J('verified', 'The green check lights', 'light', { min: 0, max: 1, home: 0, parts: [
        cyl([0.3, 0.212, -0.17], [0.05, 0.006, 0.05], 'ok', null, { glow: 0.8 }),
        box([0.285, 0.217, -0.165], [0.03, 0.004, 0.012], 'white', null, { glow: 1, rotate: [0, -0.785, 0] }),
        box([0.315, 0.217, -0.175], [0.06, 0.004, 0.012], 'white', null, { glow: 1, rotate: [0, 0.785, 0] }),
      ] }),
    ],
    actions: {
      run: {
        label: 'The barcode is scanned and checked',
        seconds: 3.2,
        keys: keys(['sweep', 'laser', 'verified'], [[0, 0, 0, 0], [0.1, 0, 1, 0], [0.4, 0.56, 1, 0], [0.62, 0, 1, 0], [0.7, 0, 0, 0], [0.78, 0, 0, 1], [0.93, 0, 0, 1], [1, 0, 0, 0]]),
      },
    },
  },
};

function types_fn() { return types; }
return types_fn();
}

/** The fuzzy-logic poster's workshop: the electric motor (its windings warm, its coupling spins up), the thermal imager (its heat comes up, its reticle locks) and the diagnostic tablet (its tiles light, a finger presses one). */
function workshop() {
/**
 * Workshop objects as 3D types: an electric motor, a thermal camera on its dock, a diagnostic tablet pressed by a finger.
 *   n workshop.gen3d.mjs   writes data/objects/fg-draft-workshop.json and data/scenes/fg-draft-workshop.json
 */



const REPO = '/Users/sidney/source/repos/bpm/sfx-website/designs/scene-layer';
const Q = Math.PI / 2, D2R = Math.PI / 180;
const round = (n) => Number(n.toFixed(4));
const P = (mesh, at, size, color, finish, o = {}) => {
  const p = { mesh, at: at.map(round), size: size.map(round), color };
  if (finish) p.finish = finish;
  if (o.glow !== undefined) p.glow = o.glow;
  if (o.rotate) p.rotate = o.rotate.map(round);
  if (o.repeat) p.repeat = { count: o.repeat[0], step: o.repeat[1].map(round) };
  return p;
};
const box = (at, size, color, finish, o = {}) => P('box', at, size, color, finish, o);
const cyl = (at, size, color, finish, o = {}) => P('cylinder', at, size, color, finish, o);
const sph = (at, size, color, finish, o = {}) => P('sphere', at, size, color, finish, o);
const hex = (at, size, color, finish, o = {}) => P('hex', at, size, color, finish, o);
const mix = (a, b, s) => ({ mix: [a, b, s] });
const J = (id, label, type, o) => ({ id, label, type, ...o });
const keys = (names, rows) => rows.map(([at, ...v]) => ({ at, joints: Object.fromEntries(names.map((n, i) => [n, v[i]])) }));
/** Expand repeats into single parts. */
const flat = (parts) => parts.flatMap((p) => {
  if (!p.repeat) return [p];
  const { count, step } = p.repeat; const { repeat, ...q } = p;
  return Array.from({ length: count }, (_, i) => ({ ...q, at: q.at.map((v, k) => round(v + step[k] * i)) }));
});
/** Parts (rotations about x only, or none) turned about x through `pivot` by `a` radians. */
const tiltX = (parts, pivot, a) => flat(parts).map((p) => {
  const y = p.at[1] - pivot[1], z = p.at[2] - pivot[2], c = Math.cos(a), s = Math.sin(a);
  const r = p.rotate ?? [0, 0, 0];
  return { ...p, at: [p.at[0], round(pivot[1] + y * c - z * s), round(pivot[2] + y * s + z * c)], rotate: [round(r[0] + a), r[1], r[2]] };
});
const tiltPt = (pt, pivot, a) => { const y = pt[1] - pivot[1], z = pt[2] - pivot[2]; return [pt[0], pivot[1] + y * Math.cos(a) - z * Math.sin(a), pivot[2] + y * Math.sin(a) + z * Math.cos(a)]; };

const types = {};

// ---------------------------------------------------------------- electric motor
const YC = 0.62, FINS = 9, FIN0 = -0.46, FINSTEP = 0.115;
const IRON = mix('slate', 'metal', 0.2), FIN = mix('slate', 'metal', 0.1), NAVY = mix('dark', 'blue', 0.4);
const COPPER = mix('warn', 'stop', 0.5);
const spokes = Array.from({ length: 16 }, (_, i) => { const t = (i / 16) * 2 * Math.PI; return box([0.705, YC + 0.27 * Math.cos(t), 0.27 * Math.sin(t)], [0.03, 0.27, 0.045], 'metal', 'machined-aluminium', { rotate: [t, 0, 0] }); });
const bellBolts = [45, 135, 225, 315].map((d) => { const t = d * D2R; return hex([0.72, YC + 0.4 * Math.cos(t), 0.4 * Math.sin(t)], [0.035, 0.03, 0.035], 'metal', 'machined-aluminium', { rotate: [0, 0, Q] }); });
const keysLugs = [0, 90, 180, 270].map((d) => { const t = d * D2R; return box([0.97, YC + 0.215 * Math.cos(t), 0.215 * Math.sin(t)], [0.08, 0.05, 0.05], 'metal', 'machined-aluminium', { rotate: [t, 0, 0] }); });
const couplingBolts = [45, 135, 225, 315].map((d) => { const t = d * D2R; return hex([1.015, YC + 0.14 * Math.cos(t), 0.14 * Math.sin(t)], [0.03, 0.025, 0.03], 'dark', 'powder-coat', { rotate: [0, 0, Q] }); });
types['fg-electric-motor'] = {
  label: 'Industrial electric motor',
  meaning: 'A finned cast-iron electric motor on its feet: its copper windings warm and glow as it starts and its shaft coupling spins up.',
  labelHeight: 1.75,
  parts: [
    box([0.4, 0.035, 0], [0.34, 0.07, 0.86], 'slate', 'graphite-alloy', { repeat: [2, [-0.8, 0, 0]] }),
    box([0.4, 0.17, 0], [0.3, 0.2, 0.7], IRON, 'graphite-alloy', { repeat: [2, [-0.8, 0, 0]] }),
    box([0, 0.09, 0], [1.1, 0.04, 0.5], IRON, 'graphite-alloy'),
    hex([0.4, 0.09, 0.32], [0.04, 0.04, 0.04], 'metal', 'machined-aluminium', { repeat: [2, [-0.8, 0, 0]] }),
    hex([0.4, 0.09, -0.32], [0.04, 0.04, 0.04], 'metal', 'machined-aluminium', { repeat: [2, [-0.8, 0, 0]] }),
    cyl([0, YC, 0], [0.38, 1.1, 0.38], IRON, 'graphite-alloy', { rotate: [0, 0, Q] }),
    cyl([FIN0, YC, 0], [0.47, 0.035, 0.47], FIN, 'graphite-alloy', { rotate: [0, 0, Q], repeat: [FINS, [FINSTEP, 0, 0]] }),
    cyl([-0.52, YC, 0], [0.42, 0.04, 0.42], FIN, 'graphite-alloy', { rotate: [0, 0, Q] }),
    // dull windings between the fins
    cyl([-0.43, YC, 0], [0.43, 0.025, 0.43], mix('warn', 'dark', 0.55), 'enamel', { rotate: [0, 0, Q], repeat: [21, [0.043, 0, 0]] }),
    // fan cover
    cyl([-0.7, YC, 0], [0.41, 0.3, 0.41], NAVY, 'enamel', { rotate: [0, 0, Q] }),
    sph([-0.85, YC, 0], [0.14, 0.4, 0.4], NAVY, 'enamel'),
    cyl([-0.64, YC, 0], [0.425, 0.022, 0.425], mix('dark', 'blue', 0.3), 'enamel', { rotate: [0, 0, Q], repeat: [6, [-0.045, 0, 0]] }),
    box([-0.72, YC + 0.12, 0.42], [0.22, 0.02, 0.012], 'dark', 'gasket', { repeat: [5, [0, -0.06, 0]] }),
    box([-0.72, YC + 0.12, -0.42], [0.22, 0.02, 0.012], 'dark', 'gasket', { repeat: [5, [0, -0.06, 0]] }),
    cyl([-0.55, YC, 0], [0.44, 0.03, 0.44], mix('dark', 'blue', 0.3), 'enamel', { rotate: [0, 0, Q] }),
    // end bell
    cyl([0.62, YC, 0], [0.47, 0.12, 0.47], NAVY, 'enamel', { rotate: [0, 0, Q] }),
    cyl([0.695, YC, 0], [0.47, 0.03, 0.47], 'slate', 'graphite-alloy', { rotate: [0, 0, Q] }),
    cyl([0.692, YC, 0], [0.42, 0.02, 0.42], 'dark', 'gasket', { rotate: [0, 0, Q] }),
    ...spokes, ...bellBolts,
    cyl([0.73, YC, 0], [0.15, 0.09, 0.15], 'metal', 'machined-aluminium', { rotate: [0, 0, Q] }),
    cyl([0.775, YC, 0], [0.1, 0.05, 0.1], 'metal', 'brushed-housing', { rotate: [0, 0, Q] }),
    // terminal box, lid, gland, eyebolt
    box([-0.05, 1.065, 0], [0.4, 0.06, 0.42], IRON, 'graphite-alloy'),
    box([-0.05, 1.2, 0], [0.34, 0.22, 0.36], IRON, 'graphite-alloy'),
    box([-0.05, 1.335, 0], [0.4, 0.05, 0.42], 'slate', 'graphite-alloy'),
    hex([-0.18, 1.365, 0.17], [0.025, 0.02, 0.025], 'metal', 'machined-aluminium', { repeat: [2, [0.26, 0, 0]] }),
    hex([-0.18, 1.365, -0.17], [0.025, 0.02, 0.025], 'metal', 'machined-aluminium', { repeat: [2, [0.26, 0, 0]] }),
    cyl([-0.05, 1.2, 0.2], [0.055, 0.1, 0.055], 'metal', 'brushed-housing', { rotate: [Q, 0, 0] }),
    cyl([-0.05, 1.395, 0], [0.025, 0.06, 0.025], 'metal', 'machined-aluminium'),
    P('ring', [-0.05, 1.5, 0], [0.085, 0.03, 0.085], 'metal', 'machined-aluminium', { rotate: [Q, 0, 0] }),
  ],
  rig: {
    joints: [
      J('warm', 'The copper windings warm up', 'light', { min: 0, max: 1, home: 1, parts: [
        cyl([-0.43, YC, 0], [0.436, 0.025, 0.436], COPPER, null, { glow: 1, rotate: [0, 0, Q], repeat: [21, [0.043, 0, 0]] }),
        cyl([0, YC, 0], [0.4, 0.9, 0.4], mix('warn', 'stop', 0.3), null, { glow: 0.8, rotate: [0, 0, Q] }),
      ] }),
      J('heat', 'Heat glow rising over the fins', 'light', { min: 0, max: 1, home: 0.5, parts: [
        cyl([FIN0, YC, 0], [0.478, 0.037, 0.478], 'warn', null, { glow: 0.18, rotate: [0, 0, Q], repeat: [FINS, [FINSTEP, 0, 0]] }),
      ] }),
      J('spin', 'The coupling spins on the shaft', 'revolute', { axis: 'x', at: [0.97, YC, 0], min: 0, max: 1080, home: 0, parts: [
        cyl([1.0, YC, 0], [0.055, 0.45, 0.055], 'metal', 'machined-aluminium', { rotate: [0, 0, Q] }),
        box([0.88, YC + 0.058, 0], [0.12, 0.02, 0.04], 'metal', 'brushed-housing'),
        cyl([0.97, YC, 0], [0.2, 0.08, 0.2], 'slate', 'brushed-housing', { rotate: [0, 0, Q] }),
        ...keysLugs, ...couplingBolts,
        box([1.014, YC + 0.1, 0], [0.01, 0.1, 0.03], 'white', 'ceramic-white'),
      ] }),
    ],
    actions: {
      run: {
        label: 'Starts, warms up and spools up',
        seconds: 4.5,
        keys: keys(['warm', 'heat', 'spin'], [
          [0, 0, 0, 0], [0.12, 0.05, 0, 3], [0.3, 0.45, 0.2, 180], [0.5, 0.9, 0.7, 560], [0.68, 1, 0.85, 880], [0.78, 1, 0.6, 940], [0.9, 1, 0.5, 1000], [1, 1, 0.5, 1000]]),
      },
    },
  },
};
// the coupling's value wraps visually every 90 degrees: it ends at 1000 = 280 mod 360 ... keep ends on a quarter turn
types['fg-electric-motor'].rig.actions.run.keys.at(-1).joints.spin = 1080;
types['fg-electric-motor'].rig.actions.run.keys.at(-2).joints.spin = 990;

// ---------------------------------------------------------------- thermal camera
const RUB = mix('slate', 'dark', 0.5), BZ = mix('slate', 'dark', 0.75);
const DW = 0.48, DH = 0.36, DY = 1.1, DZ = 0.12;
const tFace = (id, z, joint) => ({ id, at: [0, DY, z], size: [round(DW), round(DH)], ...(joint ? { joint } : {}) });
types['fg-thermal-camera'] = {
  label: 'Handheld thermal imager on its dock',
  meaning: 'A rugged handheld thermal camera standing on its charging dock: its display fills with heat and its reticle closes in and locks.',
  labelHeight: 1.6,
  parts: [
    // dock
    box([0, 0.03, 0], [0.74, 0.06, 0.6], BZ, 'enamel'),
    box([0, 0.075, 0], [0.64, 0.03, 0.5], 'slate', 'graphite-alloy'),
    box([0, 0.17, -0.1], [0.46, 0.16, 0.18], BZ, 'matte'),
    box([0, 0.17, 0.13], [0.46, 0.16, 0.08], BZ, 'matte'),
    box([-0.17, 0.17, 0.03], [0.1, 0.16, 0.14], BZ, 'matte', { repeat: [2, [0.34, 0, 0]] }),
    box([0, 0.252, 0.03], [0.34, 0.012, 0.14], 'dark', 'gasket'),
    box([0, 0.032, 0.305], [0.1, 0.02, 0.012], 'ok', null, { glow: 1 }),
    // grip and body
    box([0, 0.49, -0.01], [0.23, 0.5, 0.26], RUB, 'matte'),
    box([0.118, 0.5, -0.01], [0.012, 0.4, 0.2], BZ, 'matte', { repeat: [2, [-0.236, 0, 0]] }),
    box([0, 0.38, 0.125], [0.2, 0.012, 0.012], BZ, 'matte', { repeat: [4, [0, 0.07, 0]] }),
    box([0, 0.62, 0.15], [0.07, 0.11, 0.06], mix('slate', 'dark', 0.3), 'matte'),
    box([0, 1.02, 0], [0.66, 0.72, 0.24], BZ, 'matte'),
    box([0, 1.02, 0], [0.7, 0.62, 0.2], RUB, 'matte'),
    box([-0.33, 1.38, 0.0], [0.06, 0.06, 0.26], mix('slate', 'dark', 0.3), 'matte', { repeat: [2, [0.66, 0, 0]] }),
    box([-0.33, 0.67, 0.0], [0.06, 0.06, 0.26], mix('slate', 'dark', 0.3), 'matte', { repeat: [2, [0.66, 0, 0]] }),
    // raised bezel round the display
    box([0, DY + DH / 2 + 0.03, DZ], [DW + 0.12, 0.05, 0.03], BZ, 'matte'),
    box([0, DY - DH / 2 - 0.03, DZ], [DW + 0.12, 0.05, 0.03], BZ, 'matte'),
    box([-(DW / 2 + 0.03), DY, DZ], [0.05, DH + 0.06, 0.03], BZ, 'matte', { repeat: [2, [DW + 0.06, 0, 0]] }),
    box([0, DY, 0.122], [DW, DH, 0.008], 'dark', 'gloss'),
    // buttons below the display
    box([-0.17, 0.81, 0.128], [0.12, 0.07, 0.03], mix('slate', 'dark', 0.3), 'matte', { rotate: [0, 0, 0.18] }),
    box([0.17, 0.81, 0.128], [0.12, 0.07, 0.03], mix('slate', 'dark', 0.3), 'matte', { rotate: [0, 0, -0.18] }),
    box([0, 0.81, 0.124], [0.15, 0.115, 0.022], BZ, 'matte'),
    box([0, 0.81, 0.14], [0.115, 0.08, 0.025], mix('slate', 'dark', 0.3), 'matte'),
    // lens housing on the back
    cyl([0.14, 1.2, -0.17], [0.11, 0.12, 0.11], BZ, 'enamel', { rotate: [Q, 0, 0] }),
    cyl([0.14, 1.2, -0.235], [0.075, 0.02, 0.075], 'metal', 'machined-aluminium', { rotate: [Q, 0, 0] }),
    cyl([0.14, 1.2, -0.248], [0.055, 0.012, 0.055], 'dark', 'gloss', { rotate: [Q, 0, 0] }),
    box([-0.12, 1.3, -0.14], [0.08, 0.04, 0.04], 'dark', 'gasket'),
  ],
  rig: {
    joints: [
      J('heat', 'The display fills with heat', 'light', { min: 0, max: 1, home: 1, parts: [box([-0.2, 1.405, 0.1], [0.07, 0.012, 0.03], 'warn', null, { glow: 1 })] }),
      J('lock', 'The reticle closes in and locks', 'scale', { axis: 'z', at: [0, DY, 0.1325], min: 0.95, max: 1.4, home: 1, parts: [box([0, DY, 0.1325], [0.014, 0.014, 0.004], 'ok', null, { glow: 1 })] }),
    ],
    actions: {
      run: {
        label: 'Heat comes up, the reticle locks',
        seconds: 4,
        keys: keys(['heat', 'lock'], [[0, 0, 1.4], [0.1, 0, 1.4], [0.45, 1, 1.35], [0.62, 1, 1.05], [0.72, 1, 1.0], [0.8, 1, 1.12], [0.88, 1, 1.0], [0.94, 1, 1.05], [1, 1, 1]]),
      },
    },
  },
  faces: [tFace('screen', 0.131), tFace('heat', 0.1325, 'heat'), tFace('reticle', 0.134, 'lock')],
};

// ---------------------------------------------------------------- diagnostic tablet
const TILT = -12 * D2R, TW = 0.96, TH = 1.2, TD = 0.13, GW = 0.8, GH = 1.0;
const T0 = [0, 0.66, 0]; // the tablet's centre when upright, which it tilts about
const caseParts = [
  box([0, 0, 0], [TW, TH, TD], mix('slate', 'dark', 0.6), 'matte'),
  box([0, 0, -0.07], [TW - 0.1, TH - 0.1, 0.02], 'dark', 'gasket'),
  box([0, 0, 0.0], [TW + 0.02, TH - 0.2, 0.1], RUBR(), 'matte'),
  box([0, 0, 0.0], [TW - 0.2, TH + 0.02, 0.1], RUBR(), 'matte'),
  box([-(TW / 2 - 0.06), TH / 2 - 0.06, 0.0], [0.17, 0.17, 0.15], RUBR(), 'matte', { repeat: [2, [TW - 0.12, 0, 0]] }),
  box([-(TW / 2 - 0.06), -(TH / 2 - 0.06), 0.0], [0.17, 0.17, 0.15], RUBR(), 'matte', { repeat: [2, [TW - 0.12, 0, 0]] }),
  box([0, 0, 0.0655], [GW + 0.02, GH + 0.02, 0.004], 'dark', 'bezel'),
  box([0, 0, 0.069], [GW, GH, 0.008], mix('dark', 'violet', 0.25), 'gloss'),
  // magenta lit edge
  box([0, TH / 2 + 0.002, 0.03], [TW - 0.2, 0.012, 0.012], 'orchid', null, { glow: 1, repeat: [2, [0, -TH - 0.004, 0]] }),
  box([-(TW / 2 + 0.002), 0, 0.03], [0.012, TH - 0.2, 0.012], 'orchid', null, { glow: 1, repeat: [2, [TW + 0.004, 0, 0]] }),
  cyl([0, TH / 2 - 0.045, 0.067], [0.012, 0.006, 0.012], 'dark', 'gloss', { rotate: [Q, 0, 0] }),
];
function RUBR() { return mix('slate', 'dark', 0.45); }
const place = (parts) => tiltX(parts.map((p) => ({ ...p, at: [p.at[0], p.at[1] + T0[1], p.at[2]] })), T0, TILT);
const tabletFaces = [['screen', null, 0.0755], ['tile-check', 'check', 0.077], ['tile-warning', 'warning', 0.0785], ['tile-gear', 'gear', 0.08], ['tile-thermo', 'thermo', 0.0815]];
const faceAt = (z) => { const p = tiltPt([0, T0[1], z], T0, TILT); return p.map(round); };
const faces = tabletFaces.map(([id, joint, z]) => ({ id, at: faceAt(z), size: [GW, GH], rotate: [round(TILT), 0, 0], ...(joint ? { joint } : {}) }));
// kickstand: a leg from the back of the case to the floor behind
const H = tiltPt([0, T0[1] + 0.2, -0.075], T0, TILT), F = [0, 0.0, -0.5];
const legLen = Math.hypot(H[1] - F[1], H[2] - F[2]), legRot = Math.atan2(H[2] - F[2], H[1] - F[1]);
const legMid = [0, (H[1] + F[1]) / 2, (H[2] + F[2]) / 2];
const stand = [
  box(legMid, [0.6, legLen, 0.03], 'slate', 'graphite-alloy', { rotate: [legRot, 0, 0] }),
  box([0, 0.02, F[2] - 0.0], [0.62, 0.04, 0.08], 'dark', 'gasket'),
  cyl([-0.3, H[1], H[2] - 0.02], [0.03, 0.62, 0.03], 'metal', 'machined-aluminium', { rotate: [0, 0, Q] }),
].map((p) => { delete p.repeat; return p; });
// the finger: a rounded index finger and the back of a hand, pointing at the lower right tile
const SKIN = mix('gold', 'white', 0.68), NAIL = mix('white', 'orchid', 0.12);
const TIP = tiltPt([0.2, T0[1] - 0.22, 0.0815 + 0.0], T0, TILT);
const fa = -30 * D2R, ft = 62 * D2R;
const dir = [-Math.sin(ft) * Math.cos(fa), Math.cos(ft) * Math.cos(fa), Math.sin(fa)];
const nrm = (() => { const y = -Math.sin(fa), z = Math.cos(fa); return [-y * Math.sin(ft), y * Math.cos(ft), z]; })();
const along = (s, o = 0) => [0, 1, 2].map((k) => round(TIP[k] - dir[k] * s * 0.8 + nrm[k] * o));
const frot = [fa, 0, ft];
const R = 0.048;
const finger = [
  sph(along(0.0), [R, R * 1.05, R], SKIN, 'matte', { rotate: frot }),
  cyl(along(0.09), [R, 0.144, R], SKIN, 'matte', { rotate: frot }),
  sph(along(0.18), [R * 1.04, R * 1.04, R * 1.04], SKIN, 'matte'),
  cyl(along(0.3), [R * 1.05, 0.16, R * 1.05], SKIN, 'matte', { rotate: frot }),
  sph(along(0.4), [R * 1.1, R * 1.1, R * 1.1], SKIN, 'matte'),
  cyl(along(0.56), [R * 1.12, 0.24, R * 1.12], SKIN, 'matte', { rotate: frot }),
  sph(along(0.72), [0.1, 0.1, 0.1], SKIN, 'matte'),
  sph(along(0.9, 0.02), [0.11, 0.17, 0.05], SKIN, 'matte', { rotate: frot }),
  cyl(along(1.12), [0.065, 0.24, 0.065], SKIN, 'matte', { rotate: frot }),
  box(along(0.045, R * 0.8), [0.05, 0.07, 0.012], NAIL, 'gloss', { rotate: frot }),
];
const led = (x, color) => place([box([x, -0.545, 0.067], [0.05, 0.016, 0.012], color, null, { glow: 1 })]);
types['fg-diagnostic-tablet'] = {
  label: 'Rugged diagnostic tablet and a finger',
  meaning: 'A rugged tablet on its kickstand: its status tiles light in turn, then a finger presses the thermometer tile and that tile lights.',
  labelHeight: 1.6,
  parts: [...place(caseParts), ...stand],
  rig: {
    joints: [
      J('check', 'The check tile lights', 'light', { min: 0, max: 1, home: 1, parts: led(-0.12, 'ok') }),
      J('warning', 'The warning tile lights', 'light', { min: 0, max: 1, home: 1, parts: led(-0.04, 'warn') }),
      J('gear', 'The gear tile lights', 'light', { min: 0, max: 1, home: 1, parts: led(0.04, 'stop') }),
      J('thermo', 'The thermometer tile lights', 'light', { min: 0, max: 1, home: 1, parts: led(0.12, 'orchid') }),
      J('press', 'The finger presses the lower right tile', 'prismatic', { axis: 'z', at: [TIP[0], TIP[1], TIP[2]], min: -0.02, max: 0.5, home: 0, parts: finger }),
    ],
    actions: {
      run: {
        label: 'Tiles light, the finger presses a tile',
        seconds: 5.5,
        keys: keys(['check', 'warning', 'gear', 'thermo', 'press'], [
          [0, 0, 0, 0, 0, 0.5], [0.06, 0, 0, 0, 0, 0.5], [0.12, 1, 0, 0, 0, 0.5], [0.22, 1, 1, 0, 0, 0.5], [0.32, 1, 1, 1, 0, 0.5],
          [0.55, 1, 1, 1, 0, 0.22], [0.68, 1, 1, 1, 0, 0.05], [0.74, 1, 1, 1, 0, -0.015], [0.78, 1, 1, 1, 1, -0.015], [0.88, 1, 1, 1, 1, 0.0], [1, 1, 1, 1, 1, 0]]),
      },
    },
  },
  faces,
};

function types_() { return types; }
return types_();
}

Object.assign(types, airport(), packing(), workshop());
// The coupling's four keys repeat every quarter turn: its run ends on whole turns (1080°), so the run ends where the coupling stands at home.
// The displays wear their screens' pictures, drawn front-on for them (designs/infographic-layer/data/crafted/screen-thermal.json, screen-tablet.json),
// each face the layer of its name.
for (const [id, art] of [['fg-thermal-camera', 'screen-thermal'], ['fg-diagnostic-tablet', 'screen-tablet']]) for (const f of types[id].faces) f.artwork = `${art}-${f.id}`;

// ---- The delayed-bag world: the winding belt, the bags that ride it, the lit post (data/scenes/delayed-bag-world.json) ----

/**
 * The winding belt's centreline: an S through the hall from the back wall to the front, through the three places the bag stops between the poster's
 * pairs of stations (search and logic, probability and classification, recognition and the reply). A Catmull-Rom curve through these points, in the
 * hall's own units (x across, z toward the viewer), sampled by its length.
 */
const BELT = { points: [[0.6, -12], [1.2, -9.4], [0.2, -6.6], [-1.6, -4], [-1.8, -1.5], [-0.3, 0.6], [1.6, 2.6], [1.4, 4.8], [-0.2, 6.6], [-0.9, 9.2], [0, 12.4]], stops: [2, 5, 8], top: 0.76, step: 0.4 };
function beltLine() {
  const P = BELT.points, fine = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < 40; k++) {
      const t = k / 40, t2 = t * t, t3 = t2 * t;
      const c = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ cc, /** @type {number} */ d) => 0.5 * (2 * b + (-a + cc) * t + (2 * a - 5 * b + 4 * cc - d) * t2 + (-a + 3 * b - 3 * cc + d) * t3);
      fine.push({ x: c(p0[0], p1[0], p2[0], p3[0]), z: c(p0[1], p1[1], p2[1], p3[1]), knot: k === 0 ? i : -1 });
    }
  }
  fine.push({ x: P.at(-1)[0], z: P.at(-1)[1], knot: P.length - 1 });
  // Resampled every `step` along its length; each sample keeps which control point it passed (the stops).
  const out = [{ ...fine[0], s: 0 }];
  let s = 0, next = BELT.step;
  for (let i = 1; i < fine.length; i++) {
    const a = fine[i - 1], b = fine[i], d = Math.hypot(b.x - a.x, b.z - a.z);
    if (b.knot >= 0) out.push({ x: b.x, z: b.z, s: s + d, knot: b.knot });
    s += d;
    while (s >= next) { const f = 1 - (s - next) / d; out.push({ x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, s: next, knot: -1 }); next += BELT.step; }
  }
  return out.sort((a, b) => a.s - b.s);
}

types['fg-winding-belt'] = (() => {
  const line = beltLine(), parts = [], lights = [];
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 0.05) continue;
    const tx = (b.x - a.x) / len, tz = (b.z - a.z) / len, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, turn = [0, Math.atan2(-tz, tx), 0];
    const off = (/** @type {number} */ d) => [mx - tz * d, mz + tx * d];
    const at = (/** @type {number} */ d, /** @type {number} */ y) => { const [x, z] = off(d); return [x, y, z]; };
    parts.push(
      box(at(0, 0.42), [len + 0.22, 0.6, 1.1], 'dark', 'powder-coat', { rotate: turn }),
      box(at(0, BELT.top - 0.02), [len + 0.06, 0.04, 1.0], mix('dark', 'ice', 0.4), null, { glow: 0.55, rotate: turn }),
      box(at(0.58, BELT.top), [len + 0.2, 0.16, 0.06], 'metal', 'machined-aluminium', { rotate: turn }),
      box(at(-0.58, BELT.top), [len + 0.2, 0.16, 0.06], 'metal', 'machined-aluminium', { rotate: turn }),
    );
    if (i % 5 === 0) parts.push(box(at(0.4, 0.06), [0.16, 0.12, 0.16], 'shadow', 'gasket', { rotate: turn }), box(at(-0.4, 0.06), [0.16, 0.12, 0.16], 'shadow', 'gasket', { rotate: turn }));
    lights.push(box(at(0.54, BELT.top + 0.075), [len + 0.16, 0.024, 0.024], 'ice', null, { glow: 1, rotate: turn }), box(at(-0.54, BELT.top + 0.075), [len + 0.16, 0.024, 0.024], 'ice', null, { glow: 1, rotate: turn }));
  }
  // Its ways: the whole run, and the legs between the places the bag stops (one point a metre or so, enough to follow the curve).
  const pt = (/** @type {any} */ p) => [round(p.x), BELT.top, round(p.z)];
  const stops = BELT.stops.map((k) => line.findIndex((p) => p.knot === k));
  const span = (/** @type {number} */ from, /** @type {number} */ to) => line.slice(from, to + 1).filter((p, i, all) => i === 0 || i === all.length - 1 || i % 3 === 0).map(pt);
  const ends = [0, ...stops, line.length - 1];
  return {
    label: 'Winding baggage belt',
    meaning: 'The hall\'s winding belt, lit cyan along its rails, carrying the bags from the back wall to the front through every station.',
    labelHeight: 1.2,
    parts,
    ways: [
      { id: 'whole', label: 'The whole belt', points: span(0, line.length - 1) },
      ...ends.slice(0, -1).map((from, k) => ({ id: `leg-${k + 1}`, label: `Leg ${k + 1}`, points: span(from, ends[k + 1]) })),
    ],
    rig: {
      joints: [J('lit', 'The rail lights', 'light', { min: 0, max: 1, home: 1, parts: lights })],
      actions: { run: { label: 'Its rail lights pulse as it runs', seconds: 2, keys: keys(['lit'], [[0, 1], [0.3, 0.55], [0.6, 1], [1, 1]]) } },
    },
  };
})();

/** A hard-shell suitcase standing on its wheels at its foot, in its tone: its body and ribs, the strap, handles and wheels. */
function bag(/** @type {any} */ body, /** @type {string} */ finish, /** @type {any} */ rib) {
  return suitcase(0).map((p) => (p.color === 'gold' ? { ...p, color: body, finish } : JSON.stringify(p.color) === JSON.stringify(RIB) ? { ...p, color: rib, finish } : p));
}
/** A bag that rides: it rocks on its wheels as it goes over the rollers, its tag swinging (its run plays while it moves). */
const rider = (/** @type {string} */ label, /** @type {string} */ meaning, /** @type {any[]} */ shell, /** @type {any[]} */ tag) => ({
  label, meaning, labelHeight: 1.05,
  parts: [...shell.slice(0, 2), box([0, 0.05, 0], [0.6, 0.04, 0.22], 'dark', 'gasket')],
  rig: {
    joints: [
      J('rock', 'It rocks over the rollers', 'revolute', { axis: 'z', at: [0, 0.07, 0], min: -3, max: 3, home: 0, parts: shell.slice(2) }),
      ...(tag.length ? [J('swing', 'The tag swings from the handle', 'revolute', { parent: 'rock', axis: 'z', at: [0.15, 0.71, 0.19], min: -20, max: 20, home: 0, parts: tag })] : []),
    ],
    actions: { run: { label: 'Rocks over the rollers', seconds: 1.2, keys: keys(tag.length ? ['rock', 'swing'] : ['rock'], tag.length
      ? [[0, 0, 0], [0.2, 1.5, 6], [0.4, -1, -4], [0.65, 1.2, 5], [0.85, -0.5, -2], [1, 0, 0]]
      : [[0, 0], [0.2, 1.5], [0.4, -1], [0.65, 1.2], [0.85, -0.5], [1, 0]]) } },
  },
});
types['fg-delayed-bag'] = rider('The delayed bag', 'The yellow hard-shell suitcase the poster follows, its bag tag on the handle: the delayed bag every technique reasons about.', suitcase(0), bagTag(0));
types['fg-bag-olive'] = rider('Olive suitcase', 'An olive hard-shell suitcase riding the belt with the others.', bag(mix('gold', 'slate', 0.55), 'enamel', mix('gold', 'dark', 0.55)), []);
types['fg-bag-steel'] = rider('Steel suitcase', 'A brushed-steel hard-shell suitcase riding the belt with the others.', bag('metal', 'machined-aluminium', mix('metal', 'dark', 0.3)), []);
types['fg-bag-graphite'] = rider('Graphite suitcase', 'A graphite hard-shell suitcase riding the belt with the others.', bag('slate', 'graphite-alloy', mix('slate', 'dark', 0.4)), []);

// The lit steel post by the reply station, with its amber light strip and its yellow safety rail on top.
types['fg-lit-post'] = {
  label: 'Lit equipment post',
  meaning: 'A brushed steel equipment post by the belt, its amber light strip lit and a yellow safety rail on its top.',
  labelHeight: 1.9,
  parts: [
    box([0, 0.03, 0], [0.62, 0.06, 0.5], 'shadow', 'gasket'),
    box([0, 0.72, 0], [0.56, 1.32, 0.44], 'metal', 'brushed-housing'),
    box([0, 1.4, 0], [0.6, 0.05, 0.48], 'metal', 'machined-aluminium'),
    box([0.28, 0.72, 0], [0.012, 1.3, 0.44], 'dark', 'gasket'),
    cyl([-0.26, 1.62, -0.2], [0.025, 0.4, 0.025], 'gold', 'enamel', { repeat: [2, [0.52, 0, 0]] }),
    cyl([-0.26, 1.62, 0.2], [0.025, 0.4, 0.025], 'gold', 'enamel', { repeat: [2, [0.52, 0, 0]] }),
    box([0, 1.82, -0.2], [0.58, 0.05, 0.05], 'gold', 'enamel'),
    box([0, 1.82, 0.2], [0.58, 0.05, 0.05], 'gold', 'enamel'),
    box([-0.26, 1.82, 0], [0.05, 0.05, 0.4], 'gold', 'enamel'),
    box([0.26, 1.82, 0], [0.05, 0.05, 0.4], 'gold', 'enamel'),
  ],
  rig: {
    joints: [J('lamp', 'The amber strip', 'light', { min: 0, max: 1, home: 1, parts: [box([0, 1.12, 0.225], [0.34, 0.06, 0.012], 'warn', null, { glow: 1 })] })],
    actions: { run: { label: 'Its amber strip pulses', seconds: 1.6, keys: keys(['lamp'], [[0, 1], [0.3, 0.35], [0.6, 1], [1, 1]]) } },
  },
};


// The hall itself, as its maker modelled it (its generator whole, in a function of its own): the concrete floor, the window wall and columns,
// the lit apron outside and the airliner parked on it, all in the hall's own units, so each stands at the hall's origin.
function hall() {
// The baggage hall's shell for the world scene (draft): floor, window wall, apron and a parked airliner. Deterministic; hall coordinates.
//   node hall.gen3d.mjs   writes designs/scene-layer/data/objects/fg-draft-hall.json and data/scenes/fg-draft-hall.json



const REPO = '/Users/sidney/source/repos/bpm/sfx-website/designs/scene-layer';
const Q = Math.PI / 2;
const round = (n) => Number(n.toFixed(4));
const P = (mesh, at, size, color, finish, o = {}) => {
  const p = { mesh, at: at.map(round), size: size.map(round), color };
  if (finish) p.finish = finish;
  if (o.glow !== undefined) p.glow = o.glow;
  if (o.taper !== undefined) p.taper = o.taper;
  if (o.rotate) p.rotate = o.rotate.map(round);
  if (o.repeat) p.repeat = { count: o.repeat[0], step: o.repeat[1].map(round) };
  return p;
};
const box = (at, size, color, finish, o) => P('box', at, size, color, finish, o);
const cyl = (at, size, color, finish, o) => P('cylinder', at, size, color, finish, o);
const sph = (at, size, color, finish, o) => P('sphere', at, size, color, finish, o);
const mix = (a, b, s) => ({ mix: [a, b, s] });
const J = (id, label, type, o) => ({ id, label, type, ...o });
const keys = (names, rows) => rows.map(([at, ...v]) => ({ at, joints: Object.fromEntries(names.map((n, i) => [n, v[i]])) }));
const light = (id, label, home, parts) => J(id, label, 'light', { min: 0, max: 1, home, parts });

function types() {
  const T = {};
  const STEEL = mix('metal', 'dark', 0.78), ALU = mix('metal', 'dark', 0.72), CONC = mix('dark', 'slate', 0.35);

  // 1. the floor
  {
    const lines = [], dots = [];
    const JOINT = mix('dark', 'shadow', 0.6);
    lines.push(box([-12, 0.002, 0], [0.03, 0.004, 26], JOINT, 'matte', { repeat: [9, [3, 0, 0]] }));
    lines.push(box([0, 0.002, -12], [30, 0.004, 0.03], JOINT, 'matte', { repeat: [9, [0, 0, 3]] }));
    for (const s of [-1, 1]) {
      lines.push(box([s * 11.3, 0.003, 0], [0.12, 0.004, 24], 'gold', 'matte'));
      lines.push(box([s * 11.7, 0.003, 0], [0.12, 0.004, 24], 'gold', 'matte'));
      lines.push(box([s * 11.5, 0.003, -12], [0.6, 0.004, 0.12], 'gold', 'matte', { repeat: [5, [0, 0, 6]] }));
      dots.push(cyl([s * 11.5, 0.008, -11.5], [0.045, 0.012, 0.045], mix('gold', 'white', 0.4), null, { glow: 1, repeat: [24, [0, 0, 1]] }));
    }
    T['fg-hall-floor'] = {
      label: 'Hall floor with walkway', surface: true, labelHeight: 0.6,
      meaning: 'The baggage hall floor: polished dark concrete with expansion joints and yellow safety walkways whose guide lights pulse.',
      parts: [box([0, -0.15, 0], [30, 0.3, 26], CONC, 'gloss'), ...lines],
      rig: {
        joints: [light('guide', 'Walkway guide lights', 0.35, dots)],
        actions: { run: { label: 'The guide lights pulse once', seconds: 2.4, keys: keys(['guide'], [[0, 0.35], [0.3, 1], [0.7, 0.2], [1, 0.35]]) } },
      },
    };
  }

  // 2. the window wall
  {
    const parts = [];
    const Z = -12.5;
    parts.push(box([0, 0.2, Z], [30, 0.4, 0.34], ALU, 'machined-aluminium'));
    parts.push(box([0, 6.6, Z], [30, 0.8, 0.5], ALU, 'brushed-housing'));
    parts.push(box([0, 6.2, Z + 0.1], [30, 0.04, 0.12], 'shadow', 'gasket'));
    parts.push(box([-15, 3.3, Z], [0.14, 5.8, 0.22], ALU, 'aluminium-alloy', { repeat: [13, [2.5, 0, 0]] }));
    for (const y of [2.0, 3.8, 5.5]) parts.push(box([0, y, Z], [30, 0.09, 0.16], ALU, 'aluminium-alloy'));
    parts.push(box([-15, 3.3, Z + 0.12], [0.03, 5.8, 0.03], mix('metal', 'dark', 0.3), 'machined-aluminium', { repeat: [13, [2.5, 0, 0]] }));
    // glass reflections on a few mullion edges, barely lit
    parts.push(box([-7.43, 3.3, Z + 0.115], [0.012, 4.6, 0.01], 'ice', null, { glow: 0.1, repeat: [4, [5, 0, 0]] }));
    parts.push(box([-4.93, 4.2, Z + 0.115], [0.012, 2.4, 0.01], 'ice', null, { glow: 0.07, repeat: [3, [5, 0, 0]] }));
    const lamps = [];
    for (const s of [-1, 1]) {
      parts.push(box([s * 14.6, 0.04, -12], [0.55, 0.08, 0.55], 'slate', 'graphite-alloy', { repeat: [7, [0, 0, 4]] }));
      parts.push(box([s * 14.6, 2.8, -12], [0.26, 5.6, 0.26], STEEL, 'brushed-housing', { repeat: [7, [0, 0, 4]] }));
      parts.push(box([s * 14.6, 2.8, -12], [0.32, 5.6, 0.05], STEEL, 'brushed-housing', { repeat: [7, [0, 0, 4]] }));
      parts.push(box([s * 14.45, 5.0, 0], [0.34, 0.3, 26], STEEL, 'brushed-housing'));
      parts.push(box([s * 14.45, 4.8, 0], [0.12, 0.1, 26], 'slate', 'graphite-alloy'));
      parts.push(box([s * 14.45, 4.4, -12], [0.14, 0.4, 0.14], 'slate', 'graphite-alloy', { repeat: [7, [0, 0, 4]] }));
      parts.push(cyl([s * 14.3, 4.5, -12], [0.09, 0.14, 0.09], 'dark', 'powder-coat', { repeat: [7, [0, 0, 4]] }));
      lamps.push(sph([s * 14.3, 4.5, -12], [0.075, 0.075, 0.075], 'warn', null, { glow: 1, repeat: [7, [0, 0, 4]] }));
    }
    T['fg-window-wall'] = {
      label: 'Glass curtain wall and columns', labelHeight: 7.6,
      meaning: 'The terminal curtain wall across the back of the hall, without panes so the apron shows through, and the steel side columns with their amber lamps.',
      parts,
      rig: {
        joints: [light('lamps', 'Column warning lamps', 0.15, lamps)],
        actions: { run: { label: 'The warning lamps blink once', seconds: 2.4, keys: keys(['lamps'], [[0, 0.15], [0.2, 0.15], [0.3, 1], [0.55, 1], [0.65, 0.15], [1, 0.15]]) } },
      },
    };
  }

  // 3. the apron
  {
    const parts = [];
    const edge = [], FLOOD = mix('white', 'warn', 0.25);
    parts.push(box([0, -0.3, -23.5], [60, 0.5, 21], mix('dark', 'shadow', 0.5), 'matte'));
    parts.push(box([0, -0.048, -31], [60, 0.004, 0.14], mix('gold', 'dark', 0.55), 'matte'));
    parts.push(box([-30, -0.048, -22], [0.03, 0.004, 21], mix('dark', 'shadow', 0.2), 'matte', { repeat: [11, [6, 0, 0]] }));
    for (const z of [-29, -33]) edge.push(sph([-30, -0.01, z], [0.09, 0.07, 0.09], 'blue', null, { glow: 1, repeat: [31, [2, 0, 0]] }));
    parts.push(sph([-28, -0.02, -15], [0.1, 0.07, 0.1], 'warn', null, { glow: 0.9, repeat: [15, [4, 0, 0]] }));
    parts.push(cyl([-28, -0.05, -15], [0.14, 0.02, 0.14], 'dark', 'powder-coat', { repeat: [15, [4, 0, 0]] }));
    for (const x of [-24, -12, 0, 19, 28]) {
      parts.push(cyl([x, 0.15, -26], [0.32, 0.3, 0.32], 'slate', 'graphite-alloy'));
      parts.push(cyl([x, 4.6, -26], [0.1, 9, 0.1], STEEL, 'machined-aluminium'));
      parts.push(cyl([x, 0.9, -26], [0.17, 1.6, 0.17], STEEL, 'brushed-housing'));
      parts.push(box([x, 9.15, -26], [1.7, 0.7, 0.3], 'slate', 'graphite-alloy'));
      parts.push(box([x, 9.15, -25.82], [1.55, 0.03, 0.08], 'dark', 'bezel'));
      for (const y of [9.3, 9.0]) parts.push(box([x - 0.5, y, -25.84], [0.34, 0.2, 0.04], FLOOD, null, { glow: 1, repeat: [3, [0.5, 0, 0]] }));
    }
    T['fg-apron'] = {
      label: 'Apron with taxiway lights', surface: true, labelHeight: 10,
      meaning: 'The dark airport apron beyond the hall: a faint taxiway centreline, blue edge lights, amber stand lights and tall floodlight masts.',
      parts,
      rig: {
        joints: [light('edge', 'Taxiway edge lights', 0.8, edge)],
        actions: { run: { label: 'The edge lights twinkle', seconds: 3, keys: keys(['edge'], [[0, 0.8], [0.18, 0.25], [0.34, 0.95], [0.5, 0.35], [0.68, 1], [0.84, 0.5], [1, 0.8]]) } },
      },
    };
  }

  // 4. the airliner (nose toward -x, left side toward the hall)
  {
    const CX = 6, CZ = -22, FY = 2.3, R = 0.8, WHITE = 'white';
    const parts = [];
    const rz = (u, v, th) => [u * Math.cos(th) - v * Math.sin(th), u * Math.sin(th) + v * Math.cos(th)];
    // fuselage
    parts.push(cyl([4.9, FY, CZ], [R, 8.2, R], WHITE, 'gloss', { rotate: [0, 0, Q] }));
    parts.push(sph([0.8, FY, CZ], [1.8, R, R], WHITE, 'gloss'));
    const th = -(Q - 0.12);
    parts.push(P('cone', [10.99, FY + 0.24, CZ], [R, 4.0, R], WHITE, 'gloss', { taper: 0.15, rotate: [0, 0, th] }));
    parts.push(sph([12.9, FY + 0.5, CZ], [0.12, 0.12, 0.12], 'slate', 'matte'));
    // belly and cheat line
    parts.push(cyl([5.4, FY - 0.1, CZ], [0.76, 5.0, 0.76], mix('white', 'slate', 0.45), 'matte', { rotate: [0, 0, Q] }));
    // cockpit windows and door
    parts.push(box([0.85, FY + 0.32, CZ + 0.78], [0.55, 0.2, 0.025], 'dark', 'bezel', { rotate: [0, 0.2, 0] }));
    parts.push(box([1.45, FY + 0.32, CZ + 0.796], [0.28, 0.2, 0.025], 'dark', 'bezel'));
    parts.push(box([-0.35, FY + 0.36, CZ], [0.6, 0.3, 1.1], 'dark', 'bezel', { rotate: [0, 0, -0.35] }));
    parts.push(box([2.7, FY - 0.05, CZ + 0.79], [0.7, 1.15, 0.03], mix('white', 'slate', 0.3), 'matte'));
    // lit cabin windows, a thin glowing strip of small panes
    parts.push(box([3.6, FY + 0.22, CZ + 0.775], [0.12, 0.15, 0.02], mix('gold', 'white', 0.55), null, { glow: 0.55, repeat: [30, [0.24, 0, 0]] }));
    // tail
    const finC = [11.0, FY + 1.7];
    parts.push(box([finC[0], finC[1], CZ], [1.9, 3.0, 0.12], WHITE, 'gloss', { rotate: [0, 0, -0.5] }));
    const [bx, by] = rz(0, 1.1, -0.5);
    parts.push(box([finC[0] + bx, finC[1] + by, CZ], [1.9, 0.8, 0.14], mix('stop', 'dark', 0.35), 'enamel', { rotate: [0, 0, -0.5] }));
    const [lx, ly] = rz(0, 1.5, -0.5);
    parts.push(box([finC[0] + lx, finC[1] + ly, CZ], [1.9, 0.05, 0.16], 'slate', 'matte', { rotate: [0, 0, -0.5] }));
    for (const s of [1, -1]) {
      parts.push(box([12.0 + 0.45 * 0 + 0.75, FY + 0.35, CZ + s * 1.55], [1.1, 0.07, 3.0], WHITE, 'gloss', { rotate: [0, s * 0.5, 0] }));
    }
    // wings, swept, with winglets
    for (const s of [1, -1]) {
      parts.push(box([6.0, 1.75, CZ + s * 3.4], [1.9, 0.12, 6.4], WHITE, 'gloss', { rotate: [0, s * 0.45, 0] }));
      parts.push(box([5.6, 1.69, CZ + s * 3.0], [1.1, 0.05, 4.6], mix('white', 'slate', 0.5), 'matte', { rotate: [0, s * 0.45, 0] }));
      parts.push(box([7.7, 1.95, CZ + s * 6.15], [0.7, 0.4, 0.05], WHITE, 'gloss', { rotate: [0, s * 0.45, 0] }));
      // engine, pylon, intake ring, fan, hub, exhaust
      const ez = CZ + s * 2.4, ex = 4.4;
      parts.push(cyl([ex, 1.2, ez], [0.42, 1.8, 0.42], WHITE, 'gloss', { rotate: [0, 0, Q] }));
      parts.push(cyl([ex - 0.93, 1.2, ez], [0.44, 0.1, 0.44], 'metal', 'machined-aluminium', { rotate: [0, 0, Q] }));
      parts.push(cyl([ex - 0.9, 1.2, ez], [0.34, 0.12, 0.34], 'dark', 'bezel', { rotate: [0, 0, Q] }));
      parts.push(sph([ex - 0.85, 1.2, ez], [0.11, 0.11, 0.11], 'metal', 'machined-aluminium'));
      parts.push(cyl([ex + 0.9, 1.2, ez], [0.3, 0.14, 0.3], 'slate', 'graphite-alloy', { rotate: [0, 0, Q] }));
      parts.push(box([ex + 0.1, 1.66, ez], [1.0, 0.16, 0.12], WHITE, 'gloss'));
      // main gear
      parts.push(cyl([6.3, 0.85, CZ + s * 0.9], [0.05, 1.3, 0.05], 'metal', 'machined-aluminium'));
      parts.push(cyl([6.3, 0.22, CZ + s * 0.9], [0.1, 0.9, 0.1], 'metal', 'machined-aluminium', { rotate: [0, 0, Q] }));
      parts.push(cyl([6.1, 0.2, CZ + s * 0.9 + 0.16], [0.2, 0.14, 0.2], 'dark', 'gasket', { rotate: [Q, 0, 0], repeat: [2, [0.4, 0, 0]] }));
      parts.push(cyl([6.1, 0.2, CZ + s * 0.9 - 0.16], [0.2, 0.14, 0.2], 'dark', 'gasket', { rotate: [Q, 0, 0], repeat: [2, [0.4, 0, 0]] }));
    }
    // nose gear
    parts.push(cyl([1.5, 0.85, CZ], [0.045, 1.3, 0.045], 'metal', 'machined-aluminium'));
    parts.push(cyl([1.5, 0.2, CZ + 0.1], [0.17, 0.12, 0.17], 'dark', 'gasket', { rotate: [Q, 0, 0] }));
    parts.push(cyl([1.5, 0.2, CZ - 0.1], [0.17, 0.12, 0.17], 'dark', 'gasket', { rotate: [Q, 0, 0] }));
    parts.push(box([1.5, 1.45, CZ], [0.7, 0.04, 0.5], 'slate', 'graphite-alloy'));
    // nav lights on a joint
    const nav = [
      sph([7.45, 1.78, CZ + 6.3], [0.1, 0.1, 0.1], 'stop', null, { glow: 1 }),
      sph([7.45, 1.78, CZ - 6.3], [0.1, 0.1, 0.1], 'ok', null, { glow: 1 }),
      sph([13.0, FY + 0.5, CZ], [0.09, 0.09, 0.09], 'white', null, { glow: 1 }),
      box([13.0, FY + 0.5, CZ + 0.0], [0.05, 0.05, 0.05], 'white', null, { glow: 0.5 }),
    ];
    const beacon = [sph([CX, FY + R + 0.04, CZ], [0.13, 0.08, 0.13], 'stop', null, { glow: 1 })];
    parts.push(cyl([CX, FY + R, CZ], [0.14, 0.04, 0.14], 'dark', 'bezel'));
    T['fg-airliner'] = {
      label: 'Parked airliner', labelHeight: 6,
      meaning: 'A white twin-engine airliner parked on the apron beyond the glass, its cabin windows lit, its tail banded dark red and its lights flashing.',
      parts,
      rig: {
        joints: [
          light('nav', 'Navigation lights', 0.75, nav),
          light('beacon', 'Red beacon on the fuselage', 0, beacon),
        ],
        actions: { run: { label: 'Beacon flashes twice, nav lights pulse', seconds: 3.2, keys: keys(['nav', 'beacon'], [
          [0, 0.75, 0], [0.1, 0.75, 1], [0.2, 0.75, 0], [0.32, 0.75, 0], [0.42, 0.75, 1], [0.52, 0.75, 0], [0.6, 0.75, 0],
          [0.72, 1, 0], [0.85, 0.35, 0], [1, 0.75, 0]]) } },
      },
    };
  }
  return T;
}

const labelledAt = { 'fg-hall-floor': 'Hall floor', 'fg-window-wall': 'Window wall', 'fg-apron': 'Apron', 'fg-airliner': 'Airliner' };
return types();
}
Object.assign(types, hall());
// The side columns stand as things of their own, one row a side (fg-hall-columns, the left row in its own units, placed again turned to stand on the
// right), so the window wall's box is the wall's and nothing in the hall stands inside it. The wall keeps its glass's faint reflections, which shimmer.
{
  const wall = types['fg-window-wall'], isLeft = (/** @type {any} */ p) => p.at[0] < -14;
  const isSide = (/** @type {any} */ p) => Math.abs(p.at[0]) >= 14 && Math.abs(p.at[2] + 12.5) > 0.2;
  // Each row stands clear of the wall: six columns from z −10 to 10, the gantry between them.
  const local = (/** @type {any} */ p) => {
    const q = { ...p, at: [round(p.at[0] + 14.6), p.at[1], p.at[2] === -12 ? -10 : p.at[2]] };
    if (p.repeat?.count === 7) q.repeat = { ...p.repeat, count: 6 };
    if (p.size[2] === 26) q.size = [p.size[0], p.size[1], 21];
    return q;
  };
  const lampsJoint = wall.rig.joints.find((/** @type {any} */ j) => j.id === 'lamps');
  types['fg-hall-columns'] = {
    label: 'Steel columns and gantry',
    meaning: 'A row of the hall\'s steel columns along one side, carrying a low gantry beam, each with a small amber warning lamp.',
    labelHeight: 6,
    parts: wall.parts.filter((/** @type {any} */ p) => isSide(p) && isLeft(p)).map(local),
    rig: { joints: [{ ...lampsJoint, parts: lampsJoint.parts.filter(isLeft).map(local) }], actions: { run: wall.rig.actions.run } },
  };
  const gleams = wall.parts.filter((/** @type {any} */ p) => !isSide(p) && p.glow !== undefined);
  types['fg-window-wall'] = {
    ...wall,
    label: 'Glass curtain wall',
    meaning: 'The terminal\'s curtain wall across the back of the hall, its mullions and transoms open to the lit apron beyond, the glass catching faint reflections.',
    parts: wall.parts.filter((/** @type {any} */ p) => !isSide(p) && p.glow === undefined),
    rig: {
      joints: [J('gleam', 'The glass catches the light', 'light', { min: 0, max: 1, home: 0.6, parts: gleams })],
      actions: { run: { label: 'Its reflections shimmer', seconds: 3, keys: keys(['gleam'], [[0, 0.6], [0.3, 1], [0.6, 0.35], [1, 0.6]]) } },
    },
  };
}

const dir = process.argv[2] ?? path.join(HERE, '../data/objects');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, 'field-guide.json');
fs.writeFileSync(file, `${JSON.stringify({ $schema: SCHEMA, types }, null, 1)}\n`);
console.log(`${file}: ${Object.keys(types).length} types, ${Object.keys(types).join(', ')}`);
