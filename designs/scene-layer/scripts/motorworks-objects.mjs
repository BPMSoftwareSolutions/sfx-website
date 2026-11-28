// @ts-check
/**
 * The objects of the motor repair shop at night (designs/infographic-layer/data/real-world-workflows/Night Shift at Great Lakes Motorworks.png) as 3D
 * types for real-world scenes (data/objects/motorworks.json, held to contracts/objects.draft.schema.json), written from their generators: each in the
 * one part and rig grammar at full size in metres, every part wearing one of the layer's physical finishes (data/layer.json solid.finishes: the
 * motor's teal enamel, the crane's safety yellow, machined and electrical steel, copper, rough-sawn timber, sling webbing), only what gives light
 * glowing, its `run` acting out what the object does in the shop. Each is drawn after its cut-out in the infographic layer's catalog, named in its
 * meaning. Anything computed stays computed here: a frame's cooling fins, an end shield's ribs, a rotor's laminations and bars, a chain's links.
 * The scene that stands them (data/scenes/motorworks-objects.json) is data kept by hand and is not written here.
 *
 *   node designs/scene-layer/scripts/motorworks-objects.mjs          write data/objects/motorworks.json
 *   node designs/scene-layer/scripts/motorworks-objects.mjs <dir>    write it into <dir> instead, as a draft
 *
 * Its part helpers (P, J, mix, rod, link) are exported for a maker drawing a new object in a draft of its own.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA = '../../contracts/objects.draft.schema.json';
export const QUARTER = Math.PI / 2;
export const DEG = Math.PI / 180;

export const round = (/** @type {number} */ n) => Number(n.toFixed(4));
/**
 * A part: its shape, where its centre stands, its size, its colour and finish; `o` adds glow, rotate, taper or repeat. A part that gives light names
 * no finish.
 * @param {string} mesh @param {number[]} at @param {number[]} size @param {any} color @param {string | null} finish @param {Record<string, any>} [o]
 */
export const P = (mesh, at, size, color, finish, o = {}) => {
  /** @type {Record<string, any>} */
  const p = { mesh, at: at.map(round), size: size.map(round), color };
  if (finish) p.finish = finish;
  if (o.glow !== undefined) p.glow = o.glow;
  if (o.rotate) p.rotate = o.rotate.map(round);
  if (o.taper !== undefined) p.taper = o.taper;
  if (o.repeat) p.repeat = { count: o.repeat.count, step: o.repeat.step.map(round) };
  return p;
};
/** A rig joint: its identity, then what the type needs (axis, at, parent, limits, parts). */
export const J = (/** @type {string} */ id, /** @type {string} */ label, /** @type {string} */ type, /** @type {Record<string, any>} */ o) => ({ id, label, type, ...o });
export const mix = (/** @type {string} */ a, /** @type {string} */ b, /** @type {number} */ t) => ({ mix: [a, b, t] });

/**
 * A round bar from point a to point b, as a cylinder turned so its axis runs along them: about x by asin of the run's z, then about z so its y and x
 * follow (rotations apply about x, then y, then z).
 * @param {number[]} a @param {number[]} b @param {number} r @param {any} color @param {string} finish
 */
export function rod(a, b, r, color, finish) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(d[0], d[1], d[2]), [dx, dy, dz] = d.map((v) => v / len);
  const ax = Math.asin(Math.max(-1, Math.min(1, dz))), c = Math.cos(ax), az = c < 1e-6 ? 0 : Math.atan2(-dx / c, dy / c);
  return P('cylinder', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [r, len, r], color, finish, { rotate: [ax, 0, az] });
}

/**
 * A chain link: a stadium of round bar `r` thick, `w` half as wide inside its bar's middle and `h` half as tall, standing upright at `c` in the x-y
 * plane or, `across`, the z-y plane; its round ends drawn as four straight pieces each.
 * @param {number[]} c @param {number} w @param {number} h @param {number} r @param {boolean} across @param {any} color @param {string} finish
 */
export function link(c, w, h, r, across, color, finish) {
  const k = h - w, at = (/** @type {number} */ u, /** @type {number} */ v) => (across ? [c[0], c[1] + v, c[2] + u] : [c[0] + u, c[1] + v, c[2]]);
  const pts = [];
  for (let i = 0; i <= 4; i++) { const t = (i / 4) * Math.PI; pts.push(at(w * Math.cos(t), k + w * Math.sin(t))); }
  for (let i = 0; i <= 4; i++) { const t = Math.PI + (i / 4) * Math.PI; pts.push(at(w * Math.cos(t), -k + w * Math.sin(t))); }
  return pts.map((p, i) => rod(p, pts[(i + 1) % pts.length], r, color, finish));
}

/** @type {Record<string, any>} */
const T = {};

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// The crated motor (after the cut-out `crated-motor`): a large TEFC induction motor, rewound and tested, standing in its open timber shipping crate.
// Its axis runs along x, the shaft out to +x; it stands on two bearers across the crate. The front faces +z.
{
  const TEAL = mix('blue', 'teal', 0.35), TIMBER = mix('gold', 'dark', 0.45);
  const AX = 0.625, R = 0.33, BODY = [-0.45, 0.35];
  /** A part of the motor's frame in its teal enamel. */
  const E = (/** @type {string} */ mesh, /** @type {number[]} */ at, /** @type {number[]} */ size, /** @type {Record<string, any>} */ o = {}) => P(mesh, at, size, TEAL, 'motor-enamel', o);
  const parts = [];

  // The crate: three skids, a deck of boards across them, two heavy bearers under the motor's feet, a frame of stacked timbers round it on corner posts.
  parts.push(P('box', [0, 0.05, -0.5], [1.8, 0.1, 0.1], TIMBER, 'rough-timber', { repeat: { count: 3, step: [0, 0, 0.5] } }));
  parts.push(P('box', [-0.8, 0.115, 0], [0.14, 0.03, 1.2], TIMBER, 'rough-timber', { repeat: { count: 9, step: [0.2, 0, 0] } }));
  parts.push(P('box', [-0.33, 0.2, 0], [0.14, 0.14, 1.2], TIMBER, 'rough-timber', { repeat: { count: 2, step: [0.56, 0, 0] } }));
  for (const y of [0.2, 0.33]) {
    parts.push(P('box', [0, y, -0.55], [1.8, 0.12, 0.1], TIMBER, 'rough-timber', { repeat: { count: 2, step: [0, 0, 1.1] } }));
    parts.push(P('box', [-0.85, y, 0], [0.1, 0.12, 1.0], TIMBER, 'rough-timber', { repeat: { count: 2, step: [1.7, 0, 0] } }));
  }
  parts.push(P('box', [-0.86, 0.22, -0.56], [0.12, 0.44, 0.12], TIMBER, 'rough-timber', { repeat: { count: 2, step: [1.72, 0, 0] } }));
  parts.push(P('box', [-0.86, 0.22, 0.56], [0.12, 0.44, 0.12], TIMBER, 'rough-timber', { repeat: { count: 2, step: [1.72, 0, 0] } }));
  parts.push(P('hex', [-0.86, 0.445, -0.56], [0.018, 0.012, 0.018], 'metal', 'machined-steel', { repeat: { count: 2, step: [1.72, 0, 0] } }));
  parts.push(P('hex', [-0.86, 0.445, 0.56], [0.018, 0.012, 0.018], 'metal', 'machined-steel', { repeat: { count: 2, step: [1.72, 0, 0] } }));

  // The feet: a cast foot each side bolted to the bearers, a web leaning in to the frame, and the base between them.
  for (const s of [-1, 1]) {
    parts.push(E('box', [-0.05, 0.3, s * 0.27], [0.74, 0.06, 0.14]));
    parts.push(E('box', [-0.05, 0.43, s * 0.22], [0.62, 0.24, 0.05], { rotate: [s * 0.28, 0, 0] }));
    parts.push(E('box', [-0.33, 0.4, s * 0.25], [0.05, 0.18, 0.1], { repeat: { count: 2, step: [0.56, 0, 0] } }));
    parts.push(P('hex', [-0.33, 0.345, s * 0.3], [0.022, 0.03, 0.022], 'metal', 'machined-steel', { repeat: { count: 2, step: [0.56, 0, 0] } }));
  }
  parts.push(E('box', [-0.05, 0.36, 0], [0.62, 0.08, 0.36]));

  // The frame: its barrel, and its cooling fins all round but under it, where the feet are.
  parts.push(E('cylinder', [(BODY[0] + BODY[1]) / 2, AX, 0], [R, BODY[1] - BODY[0], R], { rotate: [0, 0, QUARTER] }));
  for (let deg = -125; deg <= 125; deg += 10) {
    const t = deg * DEG;
    parts.push(E('box', [(BODY[0] + BODY[1]) / 2, AX + (R + 0.025) * Math.cos(t), (R + 0.025) * Math.sin(t)], [0.76, 0.05, 0.016], { rotate: [t, 0, 0] }));
  }
  // The drive-end shield: its rim, its radial ribs, the bearing cap.
  parts.push(E('cylinder', [0.415, AX, 0], [R + 0.01, 0.13, R + 0.01], { rotate: [0, 0, QUARTER] }));
  for (let k = 0; k < 24; k++) {
    const t = k * 15 * DEG;
    parts.push(E('box', [0.495, AX + 0.215 * Math.cos(t), 0.215 * Math.sin(t)], [0.035, 0.17, 0.016], { rotate: [t, 0, 0] }));
  }
  parts.push(E('cylinder', [0.5, AX, 0], [0.12, 0.05, 0.12], { rotate: [0, 0, QUARTER] }));
  parts.push(E('cylinder', [0.535, AX, 0], [0.09, 0.03, 0.09], { rotate: [0, 0, QUARTER] }));
  parts.push(P('hex', [0.535, AX + 0.07, 0], [0.012, 0.03, 0.012], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER], repeat: { count: 2, step: [0, -0.14, 0] } }));
  // The non-drive end: its shield, and the fan cover over the cooling fan, a grille of rings and spokes on its end.
  parts.push(E('cylinder', [-0.47, AX, 0], [R + 0.01, 0.06, R + 0.01], { rotate: [0, 0, QUARTER] }));
  parts.push(E('cylinder', [-0.6, AX, 0], [R - 0.01, 0.2, R - 0.01], { rotate: [0, 0, QUARTER] }));
  parts.push(E('cylinder', [-0.715, AX, 0], [R - 0.03, 0.03, R - 0.03], { rotate: [0, 0, QUARTER] }));
  parts.push(P('cylinder', [-0.733, AX, 0], [R - 0.06, 0.006, R - 0.06], 'dark', 'gasket', { rotate: [0, 0, QUARTER] }));
  for (const r of [0.25, 0.18, 0.11]) parts.push(E('ring', [-0.735, AX, 0], [r, 0.28, r], { rotate: [0, 0, QUARTER] }));
  for (let k = 0; k < 4; k++) parts.push(E('box', [-0.735, AX, 0], [0.014, 0.52, 0.022], { rotate: [k * 45 * DEG, 0, 0] }));
  parts.push(E('cylinder', [-0.737, AX, 0], [0.05, 0.012, 0.05], { rotate: [0, 0, QUARTER] }));

  // The terminal box on its pad on top, three cable glands out of its drive-end side; the nameplate on the front.
  parts.push(E('box', [0.1, 0.99, 0], [0.3, 0.06, 0.3]));
  parts.push(E('box', [0.1, 1.12, 0], [0.36, 0.22, 0.4]));
  parts.push(E('box', [0.1, 1.12, 0], [0.38, 0.03, 0.42]));
  for (const z of [-0.11, 0, 0.11]) {
    parts.push(P('cylinder', [0.3, 1.1, z], [0.034, 0.05, 0.034], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] }));
    parts.push(P('hex', [0.33, 1.1, z], [0.042, 0.022, 0.042], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] }));
    parts.push(P('cylinder', [0.343, 1.1, z], [0.02, 0.008, 0.02], 'dark', 'gasket', { rotate: [0, 0, QUARTER] }));
  }
  parts.push(P('box', [-0.12, 0.72, R + 0.052], [0.18, 0.11, 0.006], 'metal', 'brushed-housing'));
  parts.push(P('box', [-0.12, 0.72, R + 0.056], [0.15, 0.012, 0.002], 'dark', 'bezel', { repeat: { count: 4, step: [0, -0.022, 0] } }));
  // Two lifting eyes on top: an eye on a shank.
  for (const x of [-0.3, 0.36]) {
    parts.push(P('cylinder', [x, AX + R + 0.045, 0], [0.016, 0.05, 0.016], 'metal', 'machined-steel'));
    parts.push(E('cylinder', [x, AX + R + 0.1, 0], [0.05, 0.024, 0.05], { rotate: [QUARTER, 0, 0] }));
    parts.push(P('cylinder', [x, AX + R + 0.1, 0], [0.028, 0.026, 0.028], 'dark', 'gasket', { rotate: [QUARTER, 0, 0] }));
  }

  // The shaft and its key turn together; the terminal lid lifts on its hinge, the three studs beneath it.
  const spin = J('spin', 'The shaft turns on test', 'revolute', {
    axis: 'x', at: [0.56, AX, 0], min: 0, max: 1800, home: 0,
    parts: [
      P('cylinder', [0.7, AX, 0], [0.06, 0.32, 0.06], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] }),
      P('cylinder', [0.86, AX, 0], [0.05, 0.012, 0.05], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] }),
      P('cylinder', [0.867, AX, 0], [0.012, 0.004, 0.012], 'dark', 'gasket', { rotate: [0, 0, QUARTER] }),
      P('box', [0.74, AX + 0.062, 0], [0.18, 0.016, 0.024], 'metal', 'graphite-alloy'),
    ],
  });
  const studs = [0.02, 0.1, 0.18].map((x) => P('cylinder', [x, 1.245, 0], [0.016, 0.03, 0.016], 'gold', 'anodized-amber'));
  const lid = J('lid', 'The terminal box lid lifts', 'revolute', {
    axis: '-x', at: [0.1, 1.26, -0.21], min: 0, max: 100, home: 0,
    parts: [E('box', [0.1, 1.245, 0], [0.38, 0.03, 0.42]), P('hex', [0.1, 1.264, 0.17], [0.012, 0.008, 0.012], 'metal', 'machined-steel', { repeat: { count: 2, step: [0, 0, -0.34] } })],
  });
  T['mw-crated-motor'] = {
    label: 'Crated TEFC motor',
    meaning: 'A large teal TEFC induction motor, rewound and tested, in its open timber shipping crate: its terminal lid lifts and its shaft runs up on test (after the cut-out crated-motor).',
    labelHeight: 1.6,
    parts: [...parts, ...studs],
    rig: {
      joints: [spin, lid],
      actions: {
        run: {
          label: 'Connected and run up on test', seconds: 6, ease: 'smooth',
          keys: [
            { at: 0, joints: { lid: 0, spin: 0 } },
            { at: 0.18, joints: { lid: 78 } },
            { at: 0.3, joints: { spin: 0 } },
            { at: 0.8, joints: { spin: 1800 } },
            { at: 0.86, joints: { lid: 78 } },
            { at: 1, joints: { lid: 0, spin: 1800 } },
          ],
        },
      },
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// The overhead crane (after the cut-out `hoisted-rotor`): a yellow single-girder bridge crane on its runway, its hoist carrying a rotor level on two
// violet slings from a spreader beam. The bridge spans x; it travels the runway along z, its hoist along the girder; the hook lowers.
{
  const YEL = 'gold', STEEL = 'metal', DARK = 'dark';
  const RUN = { x: 3.1, z: 1.45, top: 4.85 };
  const parts = [];
  // Four H columns on base plates, the runway beams along their tops, the rails on them, an end stop at each rail's end.
  for (const x of [-RUN.x, RUN.x]) {
    const h = RUN.top - 0.4;
    parts.push(P('box', [x, 0.015, -RUN.z], [0.42, 0.03, 0.42], DARK, 'graphite-alloy', { repeat: { count: 2, step: [0, 0, 2 * RUN.z] } }));
    parts.push(P('box', [x, h / 2, -RUN.z - 0.1], [0.24, h, 0.022], DARK, 'powder-coat', { repeat: { count: 2, step: [0, 0, 2 * RUN.z] } }));
    parts.push(P('box', [x, h / 2, -RUN.z + 0.1], [0.24, h, 0.022], DARK, 'powder-coat', { repeat: { count: 2, step: [0, 0, 2 * RUN.z] } }));
    parts.push(P('box', [x, h / 2, -RUN.z], [0.022, h, 0.2], DARK, 'powder-coat', { repeat: { count: 2, step: [0, 0, 2 * RUN.z] } }));
    parts.push(P('box', [x, h - 0.2, -RUN.z + 0.35], [0.1, 0.1, 0.6], DARK, 'powder-coat', { rotate: [-0.7, 0, 0] }));
    parts.push(P('box', [x, h - 0.2, RUN.z - 0.35], [0.1, 0.1, 0.6], DARK, 'powder-coat', { rotate: [0.7, 0, 0] }));
    parts.push(P('box', [x, h + 0.2, 0], [0.3, 0.4, 2 * RUN.z + 0.5], DARK, 'powder-coat'));
    parts.push(P('box', [x, RUN.top + 0.03, 0], [0.06, 0.06, 2 * RUN.z + 0.5], STEEL, 'machined-steel'));
    parts.push(P('box', [x, RUN.top + 0.08, -RUN.z - 0.2], [0.18, 0.16, 0.1], YEL, 'safety-yellow', { repeat: { count: 2, step: [0, 0, 2 * RUN.z + 0.4] } }));
  }

  // The bridge: the box girder, its stiffeners, the two end carriages on their wheels, a capacity plate on its front.
  const G = { y: 5.17, h: 0.5, d: 0.36 };
  const bridgeParts = [
    P('box', [0, G.y, 0], [2 * RUN.x + 0.1, G.h, G.d], YEL, 'safety-yellow'),
    P('box', [0, G.y + G.h / 2 + 0.01, 0], [2 * RUN.x + 0.1, 0.02, G.d + 0.1], YEL, 'safety-yellow'),
    P('box', [0, G.y - G.h / 2 - 0.01, 0], [2 * RUN.x + 0.1, 0.02, G.d + 0.12], YEL, 'safety-yellow'),
    P('box', [-RUN.x + 0.4, G.y, G.d / 2 + 0.006], [0.02, G.h - 0.04, 0.012], YEL, 'safety-yellow', { repeat: { count: 12, step: [(2 * RUN.x - 0.8) / 11, 0, 0] } }),
    P('box', [-RUN.x + 0.4, G.y, -G.d / 2 - 0.006], [0.02, G.h - 0.04, 0.012], YEL, 'safety-yellow', { repeat: { count: 12, step: [(2 * RUN.x - 0.8) / 11, 0, 0] } }),
    P('box', [0, G.y, G.d / 2 + 0.015], [0.7, 0.2, 0.008], 'white', 'ceramic-white'),
    P('box', [0, G.y, G.d / 2 + 0.02], [0.6, 0.03, 0.004], DARK, 'bezel', { repeat: { count: 3, step: [0, -0.055, 0] } }),
  ];
  for (const x of [-RUN.x, RUN.x]) {
    bridgeParts.push(P('box', [x, RUN.top + 0.24, 0], [0.34, 0.32, 1.2], YEL, 'safety-yellow'));
    bridgeParts.push(P('cylinder', [x, RUN.top + 0.12, -0.42], [0.1, 0.1, 0.1], STEEL, 'machined-steel', { rotate: [0, 0, QUARTER], repeat: { count: 2, step: [0, 0, 0.84] } }));
    bridgeParts.push(P('box', [x - Math.sign(x) * 0.22, RUN.top + 0.28, 0.4], [0.12, 0.2, 0.3], DARK, 'powder-coat'));
    bridgeParts.push(P('box', [x, RUN.top + 0.24, 0.62], [0.2, 0.18, 0.04], DARK, 'gasket', { repeat: { count: 2, step: [0, 0, -1.24] } }));
  }

  // The trolley under the girder: side plates gripping its lower flange, the hoist's housing, its rope drum, its motor and gearbox.
  const H = { y: 4.58 };
  const trolleyParts = [
    P('box', [0, G.y - 0.12, G.d / 2 + 0.04], [0.56, 0.46, 0.03], YEL, 'safety-yellow', { repeat: { count: 2, step: [0, 0, -G.d - 0.08] } }),
    P('cylinder', [-0.18, G.y - G.h / 2 + 0.02, G.d / 2 + 0.02], [0.05, 0.03, 0.05], STEEL, 'machined-steel', { rotate: [QUARTER, 0, 0], repeat: { count: 2, step: [0.36, 0, 0] } }),
    P('cylinder', [-0.18, G.y - G.h / 2 + 0.02, -G.d / 2 - 0.02], [0.05, 0.03, 0.05], STEEL, 'machined-steel', { rotate: [QUARTER, 0, 0], repeat: { count: 2, step: [0.36, 0, 0] } }),
    P('box', [0, H.y, 0], [0.82, 0.38, 0.46], YEL, 'safety-yellow'),
    P('cylinder', [0, H.y - 0.17, 0], [0.16, 0.66, 0.16], STEEL, 'machined-steel', { rotate: [0, 0, QUARTER] }),
    P('cylinder', [0, H.y - 0.17, 0], [0.165, 0.012, 0.165], DARK, 'graphite-alloy', { rotate: [0, 0, QUARTER], repeat: { count: 9, step: [0.07, 0, 0] } }),
    P('cylinder', [0.56, H.y, 0], [0.13, 0.3, 0.13], YEL, 'safety-yellow', { rotate: [0, 0, QUARTER] }),
    P('cylinder', [0.56, H.y, 0], [0.135, 0.014, 0.135], DARK, 'graphite-alloy', { rotate: [0, 0, QUARTER], repeat: { count: 6, step: [0.045, 0, 0] } }),
    P('box', [-0.52, H.y, 0], [0.22, 0.32, 0.34], YEL, 'safety-yellow'),
    P('box', [0.2, H.y + 0.06, 0.235], [0.22, 0.14, 0.012], DARK, 'bezel'),
    P('sphere', [0.27, H.y + 0.1, 0.243], [0.012, 0.012, 0.006], 'ok', null, { glow: 0.9 }),
  ];

  // What the hook lowers: four rope falls (long enough to stay in the drum and girder when it is down), the bottom block with its sheaves, and the
  // chain to the spreader beam.
  const B = { y: 2.95 }, drop = 0.9;
  const ropeTop = H.y - 0.17 + drop, ropeBottom = B.y + 0.18;
  const hookParts = [];
  for (const [x, z] of [[-0.07, -0.05], [-0.03, 0.05], [0.03, -0.05], [0.07, 0.05]]) hookParts.push(rod([x, ropeBottom, z], [x, ropeTop, z], 0.016, STEEL, 'machined-steel'));
  hookParts.push(
    P('box', [0, B.y, 0], [0.34, 0.36, 0.16], YEL, 'safety-yellow'),
    P('cylinder', [0, B.y + 0.03, 0], [0.16, 0.2, 0.16], YEL, 'safety-yellow', { rotate: [QUARTER, 0, 0] }),
    P('cylinder', [0, B.y + 0.03, 0], [0.04, 0.22, 0.04], STEEL, 'machined-steel', { rotate: [QUARTER, 0, 0] }),
    P('box', [0, B.y - 0.21, 0], [0.12, 0.06, 0.1], YEL, 'safety-yellow'),
  );
  // The load sways under the block: its chain, the spreader beam with its lugs, the two slings round the rotor, the rotor.
  const loadParts = [];
  const L1 = B.y - 0.31, L2 = L1 - 0.14, L3 = L2 - 0.14;
  loadParts.push(...link([0, L1, 0], 0.036, 0.092, 0.019, false, STEEL, 'graphite-alloy'));
  loadParts.push(...link([0, L2, 0], 0.036, 0.092, 0.019, true, STEEL, 'graphite-alloy'));
  loadParts.push(...link([0, L3, 0], 0.036, 0.092, 0.019, false, STEEL, 'graphite-alloy'));
  const S = { y: L3 - 0.17, half: 0.6 };
  loadParts.push(
    P('box', [0, S.y + 0.09, 0], [0.12, 0.12, 0.03], YEL, 'safety-yellow'),
    P('cylinder', [0, S.y + 0.1, 0], [0.026, 0.034, 0.026], DARK, 'gasket', { rotate: [QUARTER, 0, 0] }),
    P('box', [0, S.y, 0], [2 * S.half + 0.1, 0.12, 0.1], YEL, 'safety-yellow'),
    P('box', [0, S.y, 0.052], [2 * S.half, 0.03, 0.004], DARK, 'bezel'),
  );
  for (const s of [-1, 1]) loadParts.push(
    P('box', [s * S.half, S.y - 0.1, 0], [0.08, 0.12, 0.03], YEL, 'safety-yellow'),
    P('cylinder', [s * S.half, S.y - 0.11, 0], [0.022, 0.034, 0.022], DARK, 'gasket', { rotate: [QUARTER, 0, 0] }),
  );
  const RT = { y: 1.55, r: 0.26, half: 0.45 };
  for (const s of [-1, 1]) {
    const top = [s * S.half, S.y - 0.15, 0], wrap = s * 0.38;
    for (const z of [-0.035, 0.035]) loadParts.push(rod([top[0], top[1], z * 0.4], [wrap, RT.y + RT.r * 0.55, z + Math.sign(z) * RT.r * 0.8], 0.03, 'violet', 'sling-webbing'));
    loadParts.push(P('cylinder', [wrap, RT.y, 0], [RT.r + 0.012, 0.07, RT.r + 0.012], 'violet', 'sling-webbing', { rotate: [0, 0, QUARTER] }));
  }
  // The rotor: its core of laminations with their seams and skewed bars, the cast end rings, the fan on its stator end, the shaft long to that end.
  loadParts.push(P('cylinder', [0, RT.y, 0], [RT.r, 2 * RT.half, RT.r], STEEL, 'electrical-steel', { rotate: [0, 0, QUARTER] }));
  loadParts.push(P('cylinder', [-RT.half + 0.03, RT.y, 0], [RT.r + 0.002, 0.004, RT.r + 0.002], DARK, 'graphite-alloy', { rotate: [0, 0, QUARTER], repeat: { count: 30, step: [0.03, 0, 0] } }));
  for (let k = 0; k < 18; k++) {
    const t = (k / 18) * 2 * Math.PI;
    loadParts.push(P('box', [0, RT.y + (RT.r + 0.001) * Math.cos(t), (RT.r + 0.001) * Math.sin(t)], [2 * RT.half - 0.04, 0.008, 0.014], DARK, 'graphite-alloy', { rotate: [t, 0.06, 0] }));
  }
  for (const s of [-1, 1]) loadParts.push(P('cylinder', [s * (RT.half + 0.03), RT.y, 0], [RT.r - 0.02, 0.06, RT.r - 0.02], STEEL, 'aluminium-alloy', { rotate: [0, 0, QUARTER] }));
  loadParts.push(P('cylinder', [-RT.half - 0.09, RT.y, 0], [0.12, 0.1, 0.12], STEEL, 'aluminium-alloy', { rotate: [0, 0, QUARTER] }));
  for (let k = 0; k < 14; k++) {
    const t = (k / 14) * 2 * Math.PI;
    loadParts.push(P('box', [-RT.half - 0.08, RT.y + 0.17 * Math.cos(t), 0.17 * Math.sin(t)], [0.1, 0.12, 0.012], STEEL, 'aluminium-alloy', { rotate: [t, 0, 0] }));
  }
  loadParts.push(P('cylinder', [-0.2, RT.y, 0], [0.062, 1.5, 0.062], STEEL, 'machined-steel', { rotate: [0, 0, QUARTER] }));
  for (const x of [-0.62, 0.52]) loadParts.push(P('cylinder', [x, RT.y, 0], [0.075, 0.04, 0.075], STEEL, 'machined-steel', { rotate: [0, 0, QUARTER] }));
  loadParts.push(P('box', [0.5, RT.y + 0.062, 0], [0.1, 0.014, 0.02], DARK, 'graphite-alloy'));

  T['mw-overhead-crane'] = {
    label: 'Overhead crane with a rotor',
    meaning: 'A yellow single-girder bridge crane on its runway, its hoist carrying a laminated rotor level on violet slings from a spreader beam (after the cut-out hoisted-rotor).',
    labelHeight: 5.9,
    parts,
    rig: {
      joints: [
        J('bridge', 'The bridge travels the runway', 'prismatic', { axis: 'z', at: [0, G.y, 0], min: -1, max: 1, home: 0, parts: bridgeParts }),
        J('trolley', 'The hoist travels the girder', 'prismatic', { parent: 'bridge', axis: 'x', at: [0, H.y, 0], min: -2.2, max: 2.2, home: 0, parts: trolleyParts }),
        J('hoist', 'The hook lowers', 'prismatic', { parent: 'trolley', axis: '-y', at: [0, B.y, 0], min: 0, max: drop, home: 0, parts: hookParts }),
        J('sway', 'The load swings under the hook', 'revolute', { parent: 'hoist', axis: 'z', at: [0, B.y - 0.24, 0], min: -10, max: 10, home: 0, parts: loadParts }),
      ],
      actions: {
        run: {
          label: 'Carries the rotor over and lowers it', seconds: 10, ease: 'smooth',
          keys: [
            { at: 0, joints: { bridge: 0, trolley: 0, hoist: 0, sway: 0 } },
            { at: 0.3, joints: { bridge: 0.6, trolley: -1.4, sway: 5 } },
            { at: 0.4, joints: { sway: -3.5 } },
            { at: 0.5, joints: { sway: 1.5, hoist: 0 } },
            { at: 0.58, joints: { sway: 0 } },
            { at: 0.74, joints: { hoist: 0.8 } },
            { at: 0.84, joints: { bridge: 0.6, trolley: -1.4, hoist: 0.8 } },
            { at: 1, joints: { bridge: 0, trolley: 0, hoist: 0 } },
          ],
        },
      },
    },
  };
}

// Written only when run, so a maker's draft can import the helpers above.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = process.argv[2] ? path.resolve(process.argv[2], 'motorworks.json') : path.join(HERE, '../data/objects/motorworks.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `${JSON.stringify({ $schema: SCHEMA, types: T }, null, 1)}\n`);
  console.log(`${path.relative(process.cwd(), out)}: ${Object.keys(T).length} types, ${Object.entries(T).map(([k, t]) => `${k} ${t.parts.length + t.rig.joints.reduce((/** @type {number} */ n, /** @type {any} */ j) => n + j.parts.length, 0)} parts`).join(', ')}`);
}
