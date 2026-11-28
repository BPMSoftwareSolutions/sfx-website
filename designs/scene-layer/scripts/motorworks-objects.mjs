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

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// The test bay (after the cut-outs test-cell-motor, test-console and motor-frame-castings): the test cell, its console, the raw frame castings, the caged wall lantern.
/** The motor test cell (after the cut-out test-cell-motor): a yellow-posted steel enclosure open at the front, a test motor bolted on its bed, run up on test. */
function testbayCell() {
  const W = 2.6, D = 2.2, H = 2.4, YEL = 'gold', MX = -0.3;
  const TEAL = mix('blue', 'teal', 0.35), ORANGE = mix('warn', 'stop', 0.35);
  /** @type {any[]} */
  const parts = [];
  // The floor plate, four yellow corner posts, the top frame, the mid rails on the back and sides.
  parts.push(P('box', [0, 0.04, 0], [W, 0.08, D], 'dark', 'graphite-alloy'));
  parts.push(P('box', [-(W / 2 - 0.05), H / 2, -(D / 2 - 0.05)], [0.1, H, 0.1], YEL, 'safety-yellow', { repeat: { count: 2, step: [W - 0.1, 0, 0] } }));
  parts.push(P('box', [-(W / 2 - 0.05), H / 2, D / 2 - 0.05], [0.1, H, 0.1], YEL, 'safety-yellow', { repeat: { count: 2, step: [W - 0.1, 0, 0] } }));
  parts.push(P('box', [0, H - 0.05, -(D / 2 - 0.05)], [W, 0.1, 0.1], YEL, 'safety-yellow', { repeat: { count: 2, step: [0, 0, D - 0.1] } }));
  parts.push(P('box', [-(W / 2 - 0.05), H - 0.05, 0], [0.1, 0.1, D - 0.2], YEL, 'safety-yellow', { repeat: { count: 2, step: [W - 0.1, 0, 0] } }));
  parts.push(P('box', [0, 1.0, -(D / 2 - 0.05)], [W - 0.2, 0.06, 0.08], YEL, 'safety-yellow'));
  parts.push(P('box', [-(W / 2 - 0.05), 1.0, -0.05], [0.08, 0.06, D - 0.3], YEL, 'safety-yellow', { repeat: { count: 2, step: [W - 0.1, 0, 0] } }));
  parts.push(P('box', [0, H - 0.05, 0], [0.06, 0.08, D - 0.2], YEL, 'safety-yellow'));
  // Perforated stainless lower panels (back and sides) with their rows of slots; tinted glass above them.
  parts.push(P('box', [0, 0.53, -(D / 2 - 0.06)], [W - 0.2, 0.9, 0.03], 'metal', 'machined-aluminium'));
  parts.push(P('box', [-(W / 2 - 0.06), 0.53, -0.05], [0.03, 0.9, D - 0.3], 'metal', 'machined-aluminium', { repeat: { count: 2, step: [W - 0.12, 0, 0] } }));
  for (let r = 0; r < 5; r++) {
    const y = 0.2 + r * 0.17;
    parts.push(P('box', [-1.105, y, -(D / 2 - 0.06) + 0.016], [0.06, 0.03, 0.006], 'dark', 'gasket', { repeat: { count: 18, step: [0.13, 0, 0] } }));
    for (const s of [-1, 1]) parts.push(P('box', [s * (W / 2 - 0.06 - 0.016), y, -0.9], [0.006, 0.03, 0.06], 'dark', 'gasket', { repeat: { count: 15, step: [0, 0, 0.13] } }));
  }
  parts.push(P('box', [0, 1.68, -(D / 2 - 0.06)], [W - 0.2, 1.28, 0.02], 'ice', 'tinted-glass'));
  parts.push(P('box', [-(W / 2 - 0.06), 1.68, -0.05], [0.02, 1.28, D - 0.3], 'ice', 'tinted-glass', { repeat: { count: 2, step: [W - 0.12, 0, 0] } }));
  // The bed: its base, its top plate with T-slots, its four feet and the bearing block for the load shaft.
  parts.push(P('box', [0, 0.26, 0], [1.9, 0.36, 0.8], 'metal', 'machined-steel'));
  parts.push(P('box', [0, 0.465, 0], [2.0, 0.05, 0.9], 'metal', 'machined-steel'));
  parts.push(P('box', [0, 0.4915, -0.3], [1.9, 0.004, 0.022], 'dark', 'gasket', { repeat: { count: 4, step: [0, 0, 0.2] } }));
  parts.push(P('box', [-0.9, 0.26, 0.405], [0.05, 0.3, 0.012], 'dark', 'graphite-alloy', { repeat: { count: 4, step: [0.6, 0, 0] } }));
  parts.push(P('box', [0.84, 0.545, 0], [0.16, 0.09, 0.2], 'metal', 'cast-iron'));
  parts.push(P('cylinder', [0.84, 0.735, 0], [0.07, 0.16, 0.07], 'metal', 'cast-iron', { rotate: [0, 0, QUARTER] }));
  // The test motor: a smaller TEFC, axis along x, bolted to the bed.
  const AX = 0.735, R = 0.2;
  const E = (/** @type {string} */ mesh, /** @type {number[]} */ at, /** @type {number[]} */ size, /** @type {Record<string, any>} */ o = {}) => P(mesh, [at[0] + MX, at[1], at[2]], size, TEAL, 'motor-enamel', o);
  const S = (/** @type {string} */ mesh, /** @type {number[]} */ at, /** @type {number[]} */ size, /** @type {any} */ color, /** @type {string} */ fin, /** @type {Record<string, any>} */ o = {}) => P(mesh, [at[0] + MX, at[1], at[2]], size, color, fin, o);
  for (const s of [-1, 1]) {
    parts.push(E('box', [0, 0.5125, s * 0.17], [0.52, 0.045, 0.1]));
    parts.push(E('box', [0, 0.6, s * 0.15], [0.46, 0.14, 0.04], { rotate: [s * 0.3, 0, 0] }));
    parts.push(S('hex', [-0.2, 0.545, s * 0.17], [0.016, 0.02, 0.016], 'metal', 'machined-steel', { repeat: { count: 2, step: [0.4, 0, 0] } }));
  }
  parts.push(E('cylinder', [-0.02, AX, 0], [R, 0.6, R], { rotate: [0, 0, QUARTER] }));
  for (let deg = -125; deg <= 125; deg += 12) {
    const t = deg * DEG;
    parts.push(E('box', [-0.02, AX + (R + 0.014) * Math.cos(t), (R + 0.014) * Math.sin(t)], [0.54, 0.03, 0.012], { rotate: [t, 0, 0] }));
  }
  parts.push(E('cylinder', [0.3, AX, 0], [R + 0.008, 0.08, R + 0.008], { rotate: [0, 0, QUARTER] }));
  for (let k = 0; k < 16; k++) {
    const t = k * 22.5 * DEG;
    parts.push(E('box', [0.345, AX + 0.14 * Math.cos(t), 0.14 * Math.sin(t)], [0.02, 0.1, 0.012], { rotate: [t, 0, 0] }));
  }
  parts.push(E('cylinder', [0.36, AX, 0], [0.075, 0.04, 0.075], { rotate: [0, 0, QUARTER] }));
  parts.push(E('cylinder', [-0.34, AX, 0], [R + 0.008, 0.06, R + 0.008], { rotate: [0, 0, QUARTER] }));
  parts.push(E('cylinder', [-0.44, AX, 0], [R - 0.012, 0.15, R - 0.012], { rotate: [0, 0, QUARTER] }));
  parts.push(S('cylinder', [-0.518, AX, 0], [R - 0.04, 0.006, R - 0.04], 'dark', 'gasket', { rotate: [0, 0, QUARTER] }));
  for (const r of [0.15, 0.09]) parts.push(E('ring', [-0.52, AX, 0], [r, 0.2, r], { rotate: [0, 0, QUARTER] }));
  for (let k = 0; k < 4; k++) parts.push(E('box', [-0.521, AX, 0], [0.012, 0.31, 0.016], { rotate: [k * 45 * DEG, 0, 0] }));
  // Terminal box on its pad, a lid, and its gland; the orange test leads run down to the bed.
  parts.push(E('box', [0, AX + R + 0.01, 0], [0.18, 0.04, 0.18]));
  parts.push(E('box', [0, AX + R + 0.085, 0], [0.22, 0.12, 0.2]));
  parts.push(E('box', [0, AX + R + 0.15, 0], [0.24, 0.02, 0.22]));
  parts.push(S('hex', [0, AX + R + 0.162, 0.09], [0.01, 0.008, 0.01], 'metal', 'machined-steel', { repeat: { count: 2, step: [0, 0, -0.18] } }));
  parts.push(S('cylinder', [-0.05, AX + R + 0.085, 0.108], [0.016, 0.02, 0.016], 'metal', 'machined-steel', { rotate: [QUARTER, 0, 0], repeat: { count: 3, step: [0.05, 0, 0] } }));
  for (const x of [-0.05, 0, 0.05]) {
    const pts = [[x, 1.02, 0.12], [x, 1.0, 0.2], [x, 0.9, 0.29], [x, 0.74, 0.34], [x, 0.58, 0.36], [x, 0.5, 0.35]];
    for (let i = 0; i < pts.length - 1; i++) parts.push(rod([pts[i][0] + MX, pts[i][1], pts[i][2]], [pts[i + 1][0] + MX, pts[i + 1][1], pts[i + 1][2]], 0.011, ORANGE, 'cable-orange'));
    parts.push(S('box', [x, 0.505, 0.35], [0.03, 0.01, 0.04], 'metal', 'machined-steel'));
  }
  // The nameplate on the front of the barrel.
  parts.push(S('box', [-0.1, AX, R + 0.004], [0.12, 0.06, 0.006], 'metal', 'brushed-housing'));

  // The shaft with its coupling half, key and bolts turns; the driven stub beyond it carries the other half.
  const spinParts = [
    S('cylinder', [0.5, AX, 0], [0.032, 0.28, 0.032], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] }),
    S('box', [0.5, AX + 0.034, 0], [0.12, 0.012, 0.016], 'metal', 'graphite-alloy'),
    S('cylinder', [0.6, AX, 0], [0.07, 0.1, 0.07], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] }),
    S('cylinder', [0.667, AX, 0], [0.065, 0.034, 0.065], ORANGE, 'cable-orange', { rotate: [0, 0, QUARTER] }),
    S('cylinder', [0.73, AX, 0], [0.07, 0.09, 0.07], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] }),
    S('cylinder', [0.83, AX, 0], [0.028, 0.12, 0.028], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] }),
  ];
  for (let k = 0; k < 6; k++) {
    const t = k * 60 * DEG;
    spinParts.push(S('hex', [0.6, AX + 0.055 * Math.cos(t), 0.055 * Math.sin(t)], [0.01, 0.024, 0.01], 'dark', 'graphite-alloy', { rotate: [0, 0, QUARTER] }));
    spinParts.push(S('hex', [0.73, AX + 0.055 * Math.cos(t), 0.055 * Math.sin(t)], [0.01, 0.024, 0.01], 'dark', 'graphite-alloy', { rotate: [0, 0, QUARTER] }));
  }
  // The violet LED strips along the top inside, a lens-like diffuser on each.
  const leds = [
    P('box', [0, H - 0.115, -(D / 2 - 0.12)], [W - 0.3, 0.03, 0.03], 'violet', null, { glow: 0.9 }),
    P('box', [-(W / 2 - 0.12), H - 0.115, -0.05], [0.03, 0.03, D - 0.5], 'violet', null, { glow: 0.9, repeat: { count: 2, step: [W - 0.24, 0, 0] } }),
    P('box', [0, H - 0.115, D / 2 - 0.12], [W - 0.3, 0.03, 0.03], 'violet', null, { glow: 0.9 }),
  ];
  return {
    label: 'Motor test cell', labelHeight: 2.75,
    meaning: 'A motor test cell: yellow posts, perforated panels, tinted glass, open front, a blue test motor on its bed; violet lights come up and the shaft runs (after the cut-out test-cell-motor).',
    parts,
    rig: {
      joints: [
        J('leds', 'The violet strip lights', 'light', { min: 0, max: 1, home: 0, parts: leds }),
        J('spin', 'The shaft and coupling turn', 'revolute', { axis: 'x', at: [0.4 + MX, AX, 0], min: 0, max: 4000, home: 0, parts: spinParts }),
      ],
      actions: {
        run: {
          label: 'Lights up, motor run up and down', seconds: 7, ease: 'smooth',
          keys: [
            { at: 0, joints: { leds: 0, spin: 0 } },
            { at: 0.2, joints: { leds: 1 } },
            { at: 0.3, joints: { spin: 0 } },
            { at: 0.55, joints: { spin: 1800 } },
            { at: 0.75, joints: { spin: 2700, leds: 1 } },
            { at: 0.9, joints: { spin: 3000 } },
            { at: 1, joints: { leds: 0.75, spin: 3000 } },
          ],
        },
      },
    },
  };
}

/** The test console (after the cut-out test-console): a grey cabinet on casters with a sloped control deck of buttons, an emergency stop and lamps. */
function testbayConsole() {
  const GREY = 'white', TH = 0.42, SIN = Math.sin(TH), COS = Math.cos(TH);
  /** @type {any[]} */
  const parts = [];
  /** A point on the deck: u across, n out of its face, t down its slope toward the front. */
  const D = (/** @type {number} */ u, /** @type {number} */ n, /** @type {number} */ t) => [u, 1.07 + n * COS - t * SIN, 0.02 + n * SIN + t * COS];
  parts.push(P('box', [0, 0.54, 0], [0.56, 0.8, 0.5], GREY, 'machine-cabinet'));
  parts.push(P('box', [0, 0.14, 0], [0.6, 0.06, 0.54], 'dark', 'graphite-alloy'));
  parts.push(P('box', [0, 1.0, -0.13], [0.58, 0.2, 0.28], GREY, 'machine-cabinet'));
  parts.push(P('box', [0, 1.07, 0.02], [0.58, 0.05, 0.4], GREY, 'machine-cabinet', { rotate: [TH, 0, 0] }));
  parts.push(P('box', [0, 0.97, 0.26], [0.58, 0.1, 0.03], GREY, 'machine-cabinet'));
  parts.push(P('box', [0, 1.18, -0.2], [0.58, 0.03, 0.12], GREY, 'machine-cabinet'));
  // Two doors under the deck with their handles and seams, lock cylinders; a vent grille at the foot.
  parts.push(P('box', [0, 0.72, 0.256], [0.5, 0.2, 0.012], mix('white', 'slate', 0.25), 'machine-cabinet'));
  parts.push(P('box', [0, 0.38, 0.256], [0.5, 0.5, 0.012], mix('white', 'slate', 0.25), 'machine-cabinet'));
  parts.push(P('box', [0.17, 0.72, 0.266], [0.07, 0.014, 0.012], 'metal', 'machined-aluminium'));
  parts.push(P('box', [0.19, 0.4, 0.266], [0.014, 0.12, 0.012], 'metal', 'machined-aluminium'));
  parts.push(P('cylinder', [-0.17, 0.4, 0.266], [0.014, 0.01, 0.014], 'metal', 'machined-steel', { rotate: [QUARTER, 0, 0] }));
  parts.push(P('box', [0, 0.2, 0.258], [0.3, 0.012, 0.006], 'dark', 'gasket', { repeat: { count: 3, step: [0, 0.025, 0] } }));
  // Casters: a fork and a black wheel under each corner.
  for (const x of [-0.24, 0.24]) for (const z of [-0.2, 0.2]) {
    parts.push(P('box', [x, 0.095, z], [0.07, 0.02, 0.07], 'metal', 'machined-steel'));
    parts.push(P('box', [x - 0.034, 0.055, z], [0.008, 0.07, 0.05], 'metal', 'machined-steel'));
    parts.push(P('box', [x + 0.034, 0.055, z], [0.008, 0.07, 0.05], 'metal', 'machined-steel'));
    parts.push(P('cylinder', [x, 0.05, z], [0.05, 0.036, 0.05], 'dark', 'gasket', { rotate: [0, 0, QUARTER] }));
  }
  // The deck: two button bezels, three lamp bezels, the e-stop collar and a label strip.
  parts.push(P('cylinder', [...D(-0.16, 0.03, 0.02)], [0.036, 0.012, 0.036], 'dark', 'bezel', { rotate: [TH, 0, 0] }));
  parts.push(P('cylinder', [...D(-0.1, 0.03, 0.02)], [0.036, 0.012, 0.036], 'dark', 'bezel', { rotate: [TH, 0, 0] }));
  parts.push(P('cylinder', [...D(0.12, 0.032, 0.03)], [0.062, 0.016, 0.062], 'gold', 'safety-yellow', { rotate: [TH, 0, 0] }));
  parts.push(P('box', [...D(0, 0.027, 0.15)], [0.46, 0.004, 0.05], 'white', 'ceramic-white', { rotate: [TH, 0, 0] }));
  for (let i = 0; i < 3; i++) parts.push(P('cylinder', [...D(-0.17 + i * 0.05, 0.03, -0.09)], [0.016, 0.01, 0.016], 'dark', 'bezel', { rotate: [TH, 0, 0] }));
  // The leads hang from the right side: a black and a red one, looping to the floor.
  for (const [z, c] of /** @type {[number, any][]} */ ([[0.04, 'dark'], [-0.02, 'stop']])) {
    const pts = [[0.28, 0.8, z], [0.34, 0.78, z], [0.38, 0.65, z + 0.02], [0.39, 0.45, z + 0.05], [0.36, 0.25, z + 0.09], [0.3, 0.1, z + 0.14]];
    for (let i = 0; i < pts.length - 1; i++) parts.push(rod(pts[i], pts[i + 1], 0.012, c, 'gasket'));
    parts.push(P('sphere', [0.3, 0.1, z + 0.14], [0.02, 0.02, 0.02], c, 'gasket'));
  }
  parts.push(P('cylinder', [0.285, 0.8, 0.01], [0.022, 0.03, 0.022], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] }));

  const start = J('start', 'The green start button sinks', 'prismatic', {
    axis: '-y', at: [...D(-0.16, 0.04, 0.02)], min: 0, max: 0.012, home: 0,
    parts: [P('cylinder', [...D(-0.16, 0.044, 0.02)], [0.03, 0.026, 0.03], 'ok', 'gloss', { rotate: [TH, 0, 0] })],
  });
  const stop = J('stop', 'The red stop button sinks', 'prismatic', {
    axis: '-y', at: [...D(-0.1, 0.04, 0.02)], min: 0, max: 0.012, home: 0,
    parts: [P('cylinder', [...D(-0.1, 0.044, 0.02)], [0.03, 0.026, 0.03], 'stop', 'gloss', { rotate: [TH, 0, 0] })],
  });
  const estop = J('estop', 'The emergency stop mushroom', 'prismatic', {
    axis: '-y', at: [...D(0.12, 0.04, 0.03)], min: 0, max: 0.02, home: 0,
    parts: [
      P('cylinder', [...D(0.12, 0.05, 0.03)], [0.045, 0.034, 0.045], 'stop', 'gloss', { rotate: [TH, 0, 0] }),
      P('cylinder', [...D(0.12, 0.074, 0.03)], [0.034, 0.012, 0.034], 'stop', 'gloss', { rotate: [TH, 0, 0] }),
    ],
  });
  const startLit = J('startlit', 'The start lamp lights', 'light', {
    min: 0, max: 1, home: 0, parts: [P('cylinder', [...D(-0.16, 0.058, 0.02)], [0.022, 0.006, 0.022], 'ok', null, { glow: 0.95, rotate: [TH, 0, 0] })],
  });
  const lamps = ['ok', 'ok', 'warn'].map((c, i) => J(`lamp${i + 1}`, `Status lamp ${i + 1}`, 'light', {
    min: 0, max: 1, home: 0, parts: [P('sphere', [...D(-0.17 + i * 0.05, 0.036, -0.09)], [0.013, 0.013, 0.008], c, null, { glow: 0.9, rotate: [TH, 0, 0] })],
  }));
  return {
    label: 'Test console', labelHeight: 1.45,
    meaning: 'A grey test console cabinet on casters with a sloped deck of green start and red stop buttons, an emergency-stop mushroom and status lamps, two doors below (after the cut-out test-console).',
    parts,
    rig: {
      joints: [start, stop, estop, startLit, ...lamps],
      actions: {
        run: {
          label: 'Start, lamps step on, stop', seconds: 7, ease: 'smooth',
          keys: [
            { at: 0, joints: { start: 0, stop: 0, estop: 0, startlit: 0, lamp1: 0, lamp2: 0, lamp3: 0 } },
            { at: 0.1, joints: { start: 0.012 } },
            { at: 0.16, joints: { startlit: 1 } },
            { at: 0.22, joints: { start: 0 } },
            { at: 0.36, joints: { lamp1: 1 } },
            { at: 0.5, joints: { lamp2: 1 } },
            { at: 0.64, joints: { lamp3: 1 } },
            { at: 0.78, joints: { stop: 0 } },
            { at: 0.84, joints: { stop: 0.012 } },
            { at: 0.88, joints: { startlit: 0, lamp1: 0, lamp2: 0, lamp3: 0 } },
            { at: 1, joints: { stop: 0 } },
          ],
        },
      },
    },
  };
}

/** Two raw cast motor frames (after the cut-out motor-frame-castings) on a timber pallet, an inspection tag turning from amber to green. */
function testbayCastings() {
  /** @type {any[]} */
  const parts = [];
  const IRON = mix('slate', 'metal', 0.3), TIMBER = mix('gold', 'dark', 0.45);
  const R = 0.3, AX = 0.52, TAG = { x: -0.21, y: AX + 0.3 };
  // The pallet: three runners, nine deck boards, three bottom boards.
  parts.push(P('box', [-0.5, 0.045, 0], [0.1, 0.09, 1.3], TIMBER, 'rough-timber', { repeat: { count: 3, step: [0.5, 0, 0] } }));
  parts.push(P('box', [0, 0.105, -0.6], [1.15, 0.03, 0.12], TIMBER, 'rough-timber', { repeat: { count: 9, step: [0, 0, 0.15] } }));
  parts.push(P('box', [0, 0.005, -0.6], [1.15, 0.02, 0.1], TIMBER, 'rough-timber', { repeat: { count: 3, step: [0, 0, 0.6] } }));
  /** One cast frame: barrel and its cooling fins, a foot each side, the bolt flange round its big bore. */
  const frame = (/** @type {number} */ zf, /** @type {boolean} */ front) => {
    const zb = zf - 0.54, zm = (zf - 0.1 + zb) / 2, L = zf - 0.1 - zb;
    parts.push(P('cylinder', [0, AX, zm], [R, L, R], IRON, 'cast-iron', { rotate: [QUARTER, 0, 0] }));
    for (let deg = -130; deg <= 130; deg += 11) {
      const t = deg * DEG;
      parts.push(P('box', [(R + 0.02) * Math.sin(t), AX + (R + 0.02) * Math.cos(t), zm], [0.012, 0.045, L - 0.04], IRON, 'cast-iron', { rotate: [0, 0, -t] }));
    }
    for (const s of [-1, 1]) {
      parts.push(P('box', [s * 0.26, 0.16, zm], [0.16, 0.06, L + 0.02], IRON, 'cast-iron'));
      parts.push(P('box', [s * 0.24, 0.24, zm], [0.04, 0.2, L - 0.06], IRON, 'cast-iron', { rotate: [0, 0, s * -0.2] }));
      parts.push(P('cylinder', [s * 0.3, 0.195, zf - 0.24], [0.016, 0.01, 0.016], 'dark', 'gasket'));
      parts.push(P('cylinder', [s * 0.3, 0.195, zb + 0.14], [0.016, 0.01, 0.016], 'dark', 'gasket'));
    }
    // Flange rim: a hollow ring of segments round the bore, the bore floor dark, its outer flange with bolt holes.
    const n = 32;
    for (let k = 0; k < n; k++) {
      const t = (k / n) * 2 * Math.PI;
      parts.push(P('box', [0.27 * Math.cos(t), AX + 0.27 * Math.sin(t), zf - 0.05], [0.07, 0.04, 0.1], IRON, 'cast-iron', { rotate: [0, 0, t + QUARTER] }));
      parts.push(P('box', [0.335 * Math.cos(t), AX + 0.335 * Math.sin(t), zf - 0.06], [0.1, 0.045, 0.06], IRON, 'cast-iron', { rotate: [0, 0, t + QUARTER] }));
    }
    for (let k = 0; k < 16; k++) {
      const t = ((k + 0.5) / 16) * 2 * Math.PI;
      parts.push(P('cylinder', [0.335 * Math.cos(t), AX + 0.335 * Math.sin(t), zf - 0.029], [0.014, 0.005, 0.014], 'dark', 'gasket', { rotate: [QUARTER, 0, 0] }));
    }
    parts.push(P('cylinder', [0, AX, zf - 0.19], [0.235, 0.01, 0.235], 'dark', 'gasket', { rotate: [QUARTER, 0, 0] }));
    parts.push(P('ring', [0, AX, zf - 0.2], [0.18, 0.1, 0.18], 'slate', 'cast-iron', { rotate: [QUARTER, 0, 0] }));
    if (front) parts.push(P('cylinder', [TAG.x, TAG.y - 0.06, zf - 0.028], [0.011, 0.008, 0.011], 'metal', 'machined-steel', { rotate: [QUARTER, 0, 0] }));
    parts.push(P('box', [0, AX + R + 0.075, zm], [0.1, 0.05, 0.14], IRON, 'cast-iron'));
    parts.push(P('cylinder', [0, AX + R + 0.1, zm], [0.02, 0.02, 0.02], 'dark', 'gasket', { rotate: [QUARTER, 0, 0] }));
  };
  frame(0.62, true);
  frame(-0.5 + 0.1, false);
  const tagY = TAG.y - 0.06, zf = 0.62;
  const tag = [
    rod([TAG.x, tagY + 0.012, zf - 0.03], [TAG.x, tagY - 0.04, zf - 0.03], 0.003, 'metal', 'machined-steel'),
    P('box', [TAG.x, tagY - 0.095, zf - 0.03], [0.08, 0.1, 0.004], 'white', 'matte'),
  ];
  const amber = P('box', [TAG.x, tagY - 0.095, zf - 0.026], [0.07, 0.09, 0.004], 'warn', null, { glow: 0.4 });
  const green = P('box', [TAG.x, tagY - 0.095, zf - 0.026], [0.07, 0.09, 0.004], 'ok', null, { glow: 0.4 });
  return {
    label: 'Raw motor frame castings', labelHeight: 1.05,
    meaning: 'Two raw cast motor frames, finned, with bolt flanges round their bores, on a timber pallet; an inspection tag on the front one (after the cut-out motor-frame-castings).',
    parts,
    rig: {
      joints: [
        J('swing', 'The inspection tag swings', 'revolute', {
          axis: 'z', at: [TAG.x, tagY + 0.012, zf - 0.03], min: -30, max: 30, home: 0, parts: tag,
          // children: the two colour lights ride the swing
        }),
        J('amber', 'Tag amber: awaiting inspection', 'light', { parent: 'swing', min: 0, max: 1, home: 1, parts: [amber] }),
        J('green', 'Tag green: passed', 'light', { parent: 'swing', min: 0, max: 1, home: 0, parts: [green] }),
      ],
      actions: {
        run: {
          label: 'Tag swings and turns green', seconds: 5, ease: 'smooth',
          keys: [
            { at: 0, joints: { swing: 0, amber: 1, green: 0 } },
            { at: 0.15, joints: { swing: 18 } },
            { at: 0.3, joints: { swing: -12 } },
            { at: 0.5, joints: { swing: 8, amber: 1, green: 0 } },
            { at: 0.62, joints: { amber: 0, green: 1 } },
            { at: 0.8, joints: { swing: -3 } },
            { at: 1, joints: { swing: 0, amber: 0, green: 1 } },
          ],
        },
      },
    },
  };
}

/** A caged industrial wall lantern (after the lanterns in the picture): a wall plate, a gooseneck arm, a conical hood, a wire cage round a glass globe. */
function testbayLantern() {
  /** @type {any[]} */
  const parts = [];
  const IRON = 'dark', ZC = 0.24, GY = 0.2;
  parts.push(P('box', [0, 0.1, 0.012], [0.1, 0.2, 0.024], IRON, 'powder-coat'));
  parts.push(P('box', [0, 0.1, 0.027], [0.07, 0.17, 0.006], IRON, 'graphite-alloy'));
  parts.push(P('hex', [0, 0.04, 0.032], [0.01, 0.01, 0.01], 'metal', 'machined-steel', { rotate: [QUARTER, 0, 0], repeat: { count: 2, step: [0, 0.12, 0] } }));
  // The gooseneck: straight up the wall, then a half ellipse out over the lantern, ending in the hood's top.
  const pts = [[0, 0.2, 0.05], [0, 0.34, 0.05]];
  for (let k = 1; k <= 10; k++) { const a = Math.PI - (k / 10) * Math.PI; pts.push([0, 0.34 + 0.2 * Math.sin(a), 0.05 + 0.095 * (1 + Math.cos(a)) * 1 + 0]); }
  const zTop = 0.05 + 0.19;
  for (let i = 0; i < pts.length - 1; i++) parts.push(rod(pts[i], pts[i + 1], 0.013, IRON, 'powder-coat'));
  parts.push(P('sphere', [0, 0.34 + 0.0, 0.05], [0.017, 0.017, 0.017], IRON, 'powder-coat'));
  // The hood and its stem, the cap and the cage's base.
  parts.push(P('cylinder', [0, 0.355, zTop], [0.02, 0.07, 0.02], IRON, 'powder-coat'));
  parts.push(P('cone', [0, 0.31, zTop], [0.12, 0.11, 0.12], IRON, 'powder-coat', { taper: 0.18 }));
  parts.push(P('ring', [0, 0.257, zTop], [0.115, 0.01, 0.115], IRON, 'graphite-alloy'));
  parts.push(P('cylinder', [0, 0.266, zTop], [0.075, 0.016, 0.075], IRON, 'graphite-alloy'));
  parts.push(P('cylinder', [0, 0.1, zTop], [0.07, 0.03, 0.07], IRON, 'graphite-alloy'));
  parts.push(P('cylinder', [0, 0.078, zTop], [0.03, 0.026, 0.03], IRON, 'powder-coat'));
  // The wire cage: ten uprights bowed round the globe and three hoops.
  const GZ = zTop;
  for (let k = 0; k < 10; k++) {
    const t = (k / 10) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t);
    const prof = [[0.272, 0.062], [0.24, 0.084], [0.2, 0.09], [0.16, 0.084], [0.118, 0.062]];
    for (let i = 0; i < prof.length - 1; i++) parts.push(rod([prof[i][1] * c, prof[i][0], GZ + prof[i][1] * s], [prof[i + 1][1] * c, prof[i + 1][0], GZ + prof[i + 1][1] * s], 0.0034, 'metal', 'machined-steel'));
  }
  for (const [y, r] of [[0.22, 0.087], [0.18, 0.088], [0.14, 0.074]]) parts.push(P('ring', [0, y, GZ], [r, 0.04, r], 'metal', 'machined-steel', { rotate: [0, 0, 0] }));
  // The globe off, glass, and the warm lit globe and bulb.
  parts.push(P('sphere', [0, GY, GZ], [0.064, 0.07, 0.064], 'dark', 'tinted-glass'));
  const bulb = [
    P('sphere', [0, GY, GZ], [0.07, 0.074, 0.07], mix('gold', 'warn', 0.3), null, { glow: 0.55 }),
    P('sphere', [0, GY, GZ], [0.03, 0.04, 0.03], 'white', null, { glow: 1 }),
  ];
  return {
    label: 'Caged wall lantern', labelHeight: 0.78,
    meaning: 'A caged industrial wall lantern: a wall plate, a gooseneck arm, a conical hood and a wire cage round a glass globe whose warm bulb flickers on (after the lanterns of the picture).',
    parts,
    rig: {
      joints: [J('bulb', 'The bulb and glass glow', 'light', { min: 0, max: 1, home: 0, parts: bulb })],
      actions: {
        run: {
          label: 'The bulb flickers on and settles', seconds: 4, ease: 'smooth',
          keys: [
            { at: 0, joints: { bulb: 0 } },
            { at: 0.12, joints: { bulb: 0.7 } },
            { at: 0.2, joints: { bulb: 0.1 } },
            { at: 0.3, joints: { bulb: 0.9 } },
            { at: 0.38, joints: { bulb: 0.2 } },
            { at: 0.5, joints: { bulb: 1 } },
            { at: 0.58, joints: { bulb: 0.55 } },
            { at: 0.72, joints: { bulb: 1 } },
            { at: 1, joints: { bulb: 0.85 } },
          ],
        },
      },
    },
  };
}

T['mw-test-cell'] = testbayCell();
T['mw-test-console'] = testbayConsole();
T['mw-frame-castings'] = testbayCastings();
T['mw-wall-lantern'] = testbayLantern();

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// The machines (the hydraulic press behind its fence, the CNC lathe through the doorway, after the picture) and the tool cart (after the cut-outs tool-cart and cordless-drill).
/** The hydraulic press: an H-frame press in grey-green enamel with its yellow ram, control box, beacon, mesh fence and a roller table of rings. */
function mwHydraulicPress() {
  const E = (/** @type {string} */ m, /** @type {number[]} */ at, /** @type {number[]} */ s, /** @type {Record<string, any>} */ o = {}) => P(m, at, s, 'slate', 'press-enamel', o);
  const Y = (/** @type {string} */ m, /** @type {number[]} */ at, /** @type {number[]} */ s, /** @type {Record<string, any>} */ o = {}) => P(m, at, s, 'gold', 'safety-yellow', o);
  const S = (/** @type {string} */ m, /** @type {number[]} */ at, /** @type {number[]} */ s, /** @type {Record<string, any>} */ o = {}) => P(m, at, s, 'metal', 'machined-steel', o);
  const D = (/** @type {string} */ m, /** @type {number[]} */ at, /** @type {number[]} */ s, /** @type {Record<string, any>} */ o = {}) => P(m, at, s, 'dark', 'powder-coat', o);
  const parts = [];
  const CX = 0.75, TRAVEL = 0.75, DIE_TOP = 0.6, DIE_HOME = DIE_TOP + 0.02 + TRAVEL;

  // Base plinth, bed, bolster with T-slots and the lower die.
  parts.push(D('box', [0, 0.08, 0], [2.1, 0.16, 1.0]));
  parts.push(E('box', [0, 0.23, 0], [1.9, 0.14, 0.9]));
  parts.push(E('box', [0, 0.35, 0], [1.1, 0.1, 0.7]));
  parts.push(Y('box', [0, 0.45, 0], [0.9, 0.1, 0.6]));
  parts.push(D('box', [-0.3, 0.505, 0], [0.04, 0.012, 0.58], { repeat: { count: 4, step: [0.2, 0, 0] } }));
  parts.push(D('box', [0, DIE_TOP - 0.05, 0], [0.5, 0.1, 0.35]));
  parts.push(S('box', [0, DIE_TOP + 0.002, 0], [0.4, 0.006, 0.25]));
  // Two heavy side plates: raised front pads, bolt rows, outer ribs, slide wear strips on the inner faces, nameplate.
  for (const s of [-1, 1]) {
    parts.push(E('box', [s * CX, 1.55, 0], [0.4, 2.5, 0.9]));
    parts.push(E('box', [s * CX, 1.5, 0.455], [0.3, 2.1, 0.02]));
    parts.push(S('hex', [s * CX - 0.1, 0.55, 0.47], [0.02, 0.012, 0.02], { rotate: [QUARTER, 0, 0], repeat: { count: 9, step: [0, 0.2, 0] } }));
    parts.push(S('hex', [s * CX + 0.1, 0.55, 0.47], [0.02, 0.012, 0.02], { rotate: [QUARTER, 0, 0], repeat: { count: 9, step: [0, 0.2, 0] } }));
    parts.push(E('box', [s * (CX + 0.215), 1.1, 0], [0.03, 1.8, 0.7], {}));
    parts.push(E('box', [s * (CX + 0.235), 1.0, 0], [0.02, 0.1, 0.6], { repeat: { count: 4, step: [0, 0.4, 0] } }));
    parts.push(S('box', [s * (CX - 0.205), 1.45, 0], [0.01, 1.25, 0.5]));
    parts.push(E('box', [s * CX, 0.45, -0.46], [0.36, 0.3, 0.03]));
  }
  parts.push(P('box', [-CX, 2.3, 0.465], [0.2, 0.1, 0.006], 'white', 'brushed-housing'));
  parts.push(P('box', [-CX, 2.3, 0.469], [0.16, 0.012, 0.002], 'dark', 'bezel', { repeat: { count: 3, step: [0, -0.025, 0] } }));
  // Crown, cylinder housing and flange with its bolts, lifting eyes, gland, valve block and hoses.
  parts.push(E('box', [0, 2.9, 0], [1.9, 0.4, 0.9]));
  parts.push(E('box', [0, 2.7, 0.455], [1.9, 0.04, 0.02]));
  parts.push(E('cylinder', [0, 3.25, 0], [0.3, 0.3, 0.3]));
  parts.push(E('cylinder', [0, 3.12, 0], [0.34, 0.04, 0.34]));
  for (let k = 0; k < 12; k++) { const t = k * 30 * DEG; parts.push(S('hex', [0.31 * Math.cos(t), 3.15, 0.31 * Math.sin(t)], [0.02, 0.02, 0.02])); }
  parts.push(E('cylinder', [0, 3.41, 0], [0.12, 0.04, 0.12]));
  parts.push(E('cylinder', [0, 2.475, 0], [0.2, 0.45, 0.2]));
  parts.push(D('cylinder', [0, 2.262, 0], [0.205, 0.025, 0.205]));
  parts.push(E('box', [0.62, 3.19, -0.15], [0.3, 0.14, 0.24]));
  parts.push(D('cylinder', [0.62, 3.2, 0.0], [0.025, 0.06, 0.025], { rotate: [QUARTER, 0, 0] }));
  parts.push(rod([0.3, 3.28, -0.05], [0.5, 3.28, -0.1], 0.016, 'dark', 'gasket'));
  parts.push(rod([0.88, 3.19, -0.15], [0.9, 2.9, -0.4], 0.016, 'dark', 'gasket'));
  parts.push(rod([0.9, 2.9, -0.4], [0.9, 1.0, -0.42], 0.016, 'dark', 'gasket'));
  // The beacon stand on the crown; the lamp itself lights in its joint.
  parts.push(D('cylinder', [-0.7, 3.13, 0.25], [0.07, 0.06, 0.07]));
  parts.push(P('cylinder', [-0.7, 3.2, 0.25], [0.075, 0.12, 0.075], mix('stop', 'dark', 0.6), 'gloss'));
  parts.push(D('cylinder', [-0.7, 3.275, 0.25], [0.04, 0.03, 0.04]));
  // Control box on the right plate: screen, keypad, lit push buttons, mushroom stop.
  parts.push(E('box', [1.08, 1.3, 0.3], [0.26, 0.56, 0.3]));
  parts.push(D('box', [1.08, 1.43, 0.455], [0.22, 0.18, 0.012], {}));
  parts.push(P('box', [1.08, 1.43, 0.463], [0.18, 0.13, 0.004], 'ice', null, { glow: 0.85 }));
  parts.push(P('box', [1.08, 1.43, 0.468], [0.14, 0.008, 0.002], 'dark', null, { repeat: { count: 3, step: [0, -0.03, 0] } }));
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) parts.push(D('box', [1.0 + c * 0.053, 1.27 - r * 0.045, 0.456], [0.04, 0.03, 0.012]));
  parts.push(P('cylinder', [1.0, 1.1, 0.455], [0.016, 0.012, 0.016], 'ok', null, { rotate: [QUARTER, 0, 0], glow: 0.9 }));
  parts.push(P('cylinder', [1.05, 1.1, 0.455], [0.016, 0.012, 0.016], 'warn', null, { rotate: [QUARTER, 0, 0], glow: 0.7 }));
  parts.push(Y('cylinder', [1.14, 1.1, 0.455], [0.034, 0.012, 0.034], { rotate: [QUARTER, 0, 0] }));
  parts.push(P('cylinder', [1.14, 1.1, 0.468], [0.026, 0.02, 0.026], 'stop', 'gloss', { rotate: [QUARTER, 0, 0] }));
  parts.push(S('box', [1.08, 1.02, 0.34], [0.04, 0.1, 0.03]));

  // The mesh safety fence: yellow posts and rails with a wire mesh, two front sections and the sides.
  /** A mesh panel from a to b ([x, z]), either along x or along z. */
  const fence = (/** @type {number[]} */ a, /** @type {number[]} */ b) => {
    const alongX = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]), len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], H = 1.3;
    const dir = alongX ? [1, 0] : [0, 1], dim = (/** @type {number} */ l, /** @type {number} */ h, /** @type {number} */ t) => (alongX ? [l, h, t] : [t, h, l]);
    parts.push(Y('box', [a[0], H / 2, a[1]], [0.06, H, 0.06]), Y('box', [b[0], H / 2, b[1]], [0.06, H, 0.06]));
    parts.push(Y('box', [mid[0], H - 0.03, mid[1]], dim(len, 0.04, 0.04)), Y('box', [mid[0], 0.1, mid[1]], dim(len, 0.2, 0.012)));
    const n = Math.floor(len / 0.06);
    parts.push(S('box', [a[0] + dir[0] * 0.06, 0.65, a[1] + dir[1] * 0.06], dim(0.006, 1.1, 0.006), { repeat: { count: n - 1, step: [dir[0] * 0.06, 0, dir[1] * 0.06] } }));
    parts.push(S('box', [mid[0], 0.25, mid[1]], dim(len - 0.06, 0.006, 0.006), { repeat: { count: 9, step: [0, 0.11, 0] } }));
  };
  fence([-1.1, 0.85], [-0.35, 0.85]); fence([0.35, 0.85], [1.1, 0.85]);
  fence([-1.1, 0.85], [-1.1, 0.35]); fence([1.1, 0.85], [1.1, 0.35]);

  // The roller table in front of the press: frame, braces, rollers, and round parts lying on them.
  for (const x of [-0.75, 0.75]) for (const z of [0.52, 0.78]) parts.push(S('box', [x, 0.29, z], [0.04, 0.58, 0.04]));
  for (const z of [0.52, 0.78]) parts.push(S('box', [0, 0.57, z], [1.58, 0.06, 0.03]), S('box', [0, 0.2, z], [1.5, 0.03, 0.03]));
  parts.push(S('box', [-0.75, 0.2, 0.65], [0.03, 0.03, 0.26], { repeat: { count: 2, step: [1.5, 0, 0] } }));
  parts.push(S('cylinder', [-0.72, 0.62, 0.65], [0.025, 0.3, 0.025], { rotate: [QUARTER, 0, 0], repeat: { count: 15, step: [0.103, 0, 0] } }));
  parts.push(P('cylinder', [-0.6, 0.765, 0.65], [0.09, 0.15, 0.09], 'metal', 'cast-iron', { rotate: [0, 0, QUARTER], repeat: { count: 5, step: [0.3, 0, 0] } }));
  parts.push(P('cylinder', [-0.6, 0.765, 0.65], [0.04, 0.152, 0.04], 'dark', 'gasket', { rotate: [0, 0, QUARTER], repeat: { count: 5, step: [0.3, 0, 0] } }));

  const crossBolts = S('hex', [-0.4, 1.78, 0.355], [0.02, 0.012, 0.02], { rotate: [QUARTER, 0, 0], repeat: { count: 5, step: [0.2, 0, 0] } });
  const ram = J('ram', 'The ram comes down onto the bolster', 'prismatic', {
    axis: '-y', at: [0, 1.6, 0], min: 0, max: TRAVEL, home: 0,
    parts: [
      D('box', [0, DIE_HOME + 0.05, 0], [0.5, 0.1, 0.35]),
      Y('box', [0, DIE_HOME + 0.17, 0], [1.0, 0.14, 0.6]),
      E('box', [0, DIE_HOME + 0.41, 0], [1.1, 0.34, 0.7]),
      Y('box', [0, DIE_HOME + 0.58, 0], [1.1, 0.04, 0.72]),
      crossBolts,
      S('box', [-0.565, DIE_HOME + 0.41, 0], [0.03, 0.3, 0.5], { repeat: { count: 2, step: [1.13, 0, 0] } }),
      S('cylinder', [0, DIE_HOME + 0.58 + 0.575, 0], [0.1, 1.15, 0.1]),
    ],
  });
  const beacon = J('beacon', 'The warning beacon lights', 'light', { min: 0, max: 1, home: 0,
    parts: [P('cylinder', [-0.7, 3.2, 0.25], [0.05, 0.1, 0.05], 'stop', null, { glow: 1 }), P('sphere', [-0.7, 3.22, 0.25], [0.1, 0.1, 0.1], 'stop', null, { glow: 0.35 })],
  });
  return {
    label: 'Hydraulic press',
    meaning: 'A large grey-green H-frame hydraulic press: its yellow ram comes down onto the bolster behind a yellow mesh safety fence, with a roller table of rings in front.',
    labelHeight: 3.75,
    parts,
    rig: {
      joints: [ram, beacon],
      actions: {
        run: {
          label: 'Beacon on, ram presses and rises', seconds: 8, ease: 'smooth',
          keys: [
            { at: 0, joints: { beacon: 0, ram: 0 } },
            { at: 0.08, joints: { beacon: 1 } },
            { at: 0.18, joints: { ram: 0 } },
            { at: 0.5, joints: { ram: TRAVEL } },
            { at: 0.62, joints: { ram: TRAVEL } },
            { at: 0.9, joints: { ram: 0 } },
            { at: 0.94, joints: { beacon: 1 } },
            { at: 1, joints: { beacon: 0 } },
          ],
        },
      },
    },
  };
}

/** The CNC lathe: a light-grey cabinet on a dark plinth with two sliding tinted-window door leaves, a pendant, chuck, tailstock, turret and a work lamp. */
function mwCncLathe() {
  const C = (/** @type {string} */ m, /** @type {number[]} */ at, /** @type {number[]} */ s, /** @type {Record<string, any>} */ o = {}) => P(m, at, s, 'ice', 'machine-cabinet', o);
  const D = (/** @type {string} */ m, /** @type {number[]} */ at, /** @type {number[]} */ s, /** @type {Record<string, any>} */ o = {}) => P(m, at, s, 'dark', 'powder-coat', o);
  const S = (/** @type {string} */ m, /** @type {number[]} */ at, /** @type {number[]} */ s, /** @type {Record<string, any>} */ o = {}) => P(m, at, s, 'metal', 'machined-steel', o);
  const parts = [];
  const AXY = 1.05;
  // Plinth, the two end blocks, the beam over the opening, the sill under it, panel details.
  parts.push(D('box', [0.1, 0.125, 0], [3.3, 0.25, 1.5]));
  parts.push(C('box', [-1.25, 1.025, 0], [0.5, 1.55, 1.6]));
  parts.push(C('box', [1.1, 1.025, 0], [0.8, 1.55, 1.6]));
  parts.push(C('box', [-0.15, 1.675, 0], [1.7, 0.25, 1.6]));
  parts.push(C('box', [-0.15, 0.425, 0], [1.7, 0.35, 1.6]));
  parts.push(D('box', [1.1, 0.55, 0.803], [0.5, 0.012, 0.006], { repeat: { count: 10, step: [0, 0.04, 0] } }));
  parts.push(D('box', [-0.15, 0.43, 0.803], [0.012, 0.3, 0.006], { repeat: { count: 3, step: [0.56, 0, 0] } }));
  parts.push(P('box', [-1.25, 1.55, 0.805], [0.3, 0.1, 0.006], 'white', 'ceramic-white'));
  parts.push(P('box', [-1.25, 1.55, 0.809], [0.24, 0.02, 0.002], 'dark', 'bezel', { repeat: { count: 2, step: [0, -0.04, 0] } }));
  for (const [w, h, y] of [[0.4, 0.012, 0.85], [0.4, 0.012, 1.35]]) parts.push(D('box', [-1.25, y, 0.803], [w, h, 0.006]));
  for (const x of [-1.45, -1.05]) parts.push(D('box', [x, 1.1, 0.803], [0.012, 0.5, 0.006]));
  parts.push(S('box', [-1.09, 1.1, 0.812], [0.02, 0.2, 0.02]));
  for (const y of [1.2, 1.5]) parts.push(D('box', [1.1, y, 0.803], [0.6, 0.012, 0.006]));
  parts.push(S('box', [0.78, 1.35, 0.812], [0.02, 0.2, 0.02]));
  // Tri-colour tower on the headstock end; its green lamp lit.
  parts.push(D('cylinder', [-1.35, 1.82, 0.5], [0.03, 0.04, 0.03]));
  parts.push(P('cylinder', [-1.35, 1.86, 0.5], [0.04, 0.04, 0.04], mix('stop', 'dark', 0.6), 'gloss'));
  parts.push(P('cylinder', [-1.35, 1.9, 0.5], [0.04, 0.04, 0.04], mix('warn', 'dark', 0.6), 'gloss'));
  parts.push(P('cylinder', [-1.35, 1.94, 0.5], [0.04, 0.04, 0.04], 'ok', null, { glow: 0.9 }));
  // Door track top and bottom.
  parts.push(S('box', [0.0, 1.585, 0.855], [2.2, 0.03, 0.03]), S('box', [0.0, 0.575, 0.855], [2.2, 0.03, 0.03]));
  // Interior: stainless splash back and tray, headstock with nose, bed with ways, carriage, turret, tool, tailstock and the coolant hose.
  parts.push(P('box', [-0.15, 1.075, -0.74], [1.7, 0.95, 0.04], 'metal', 'brushed-housing'));
  parts.push(P('box', [-0.15, 0.61, 0], [1.7, 0.02, 1.5], 'metal', 'brushed-housing'));
  parts.push(P('box', [-0.77, AXY, 0], [0.45, 0.75, 0.85], 'ice', 'machined-aluminium'));
  parts.push(S('cylinder', [-0.52, AXY, 0], [0.15, 0.1, 0.15], { rotate: [0, 0, QUARTER] }));
  parts.push(P('box', [0.075, 0.725, -0.05], [1.35, 0.25, 0.8], 'dark', 'cast-iron'));
  parts.push(S('box', [0.075, 0.87, -0.25], [1.35, 0.04, 0.06], { repeat: { count: 2, step: [0, 0, 0.4] } }));
  parts.push(S('box', [-0.05, 0.94, 0], [0.36, 0.1, 0.56]));
  parts.push(P('box', [-0.05, 0.96, 0.1], [0.3, 0.06, 0.2], 'metal', 'graphite-alloy'));
  parts.push(P('cylinder', [-0.05, 1.07, 0.18], [0.09, 0.12, 0.09], 'metal', 'graphite-alloy'));
  for (let k = 0; k < 6; k++) { const t = k * 60 * DEG; parts.push(S('box', [-0.05 + 0.1 * Math.cos(t), 1.1, 0.18 + 0.1 * Math.sin(t)], [0.03, 0.05, 0.03], { rotate: [0, -t, 0] })); }
  parts.push(P('box', [-0.05, 1.04, 0.115], [0.03, 0.03, 0.13], 'gold', 'anodized-amber'));
  parts.push(P('box', [0.52, 1.05, 0], [0.3, 0.3, 0.38], 'metal', 'graphite-alloy'));
  parts.push(P('box', [0.52, 0.9, 0], [0.34, 0.06, 0.5], 'metal', 'graphite-alloy'));
  parts.push(S('cylinder', [0.27, AXY, 0], [0.045, 0.2, 0.045], { rotate: [0, 0, QUARTER] }));
  parts.push(S('cylinder', [0.165, AXY, 0], [0.02, 0.04, 0.02], { rotate: [0, 0, QUARTER] }));
  parts.push(S('cylinder', [0.62, AXY, 0.0], [0.025, 0.06, 0.025], { rotate: [0, 0, QUARTER] }));
  parts.push(D('cylinder', [0.64, 1.15, 0.2], [0.03, 0.03, 0.03], { rotate: [QUARTER, 0, 0] }));
  const hose = [[-0.12, 1.55, 0.3], [-0.12, 1.3, 0.3], [-0.1, 1.17, 0.22], [-0.07, 1.1, 0.12]];
  for (let i = 0; i < hose.length - 1; i++) parts.push(rod(hose[i], hose[i + 1], 0.012, 'blue', 'powder-coat'));
  // Pendant on its swing arm at the right end: hinge post, arm, case, lit screen, keypad, mushroom stop.
  parts.push(S('cylinder', [1.55, 1.25, 0.62], [0.035, 0.6, 0.035]));
  parts.push(S('box', [1.6, 1.5, 0.62], [0.12, 0.04, 0.05]));
  parts.push(S('box', [1.6, 1.0, 0.62], [0.12, 0.04, 0.05]));
  parts.push(C('box', [1.74, 1.25, 0.62], [0.3, 0.52, 0.1]));
  parts.push(P('box', [1.74, 1.37, 0.672], [0.26, 0.2, 0.01], 'dark', 'bezel'));
  parts.push(P('box', [1.74, 1.37, 0.679], [0.22, 0.16, 0.004], 'ice', null, { glow: 0.9 }));
  parts.push(P('box', [1.74, 1.4, 0.682], [0.16, 0.01, 0.002], 'dark', null, { repeat: { count: 4, step: [0, -0.035, 0] } }));
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) parts.push(D('box', [1.64 + c * 0.05, 1.19 - r * 0.045, 0.673], [0.036, 0.03, 0.012]));
  parts.push(P('cylinder', [1.84, 1.0, 0.675], [0.03, 0.02, 0.03], 'stop', 'gloss', { rotate: [QUARTER, 0, 0] }));

  // A door leaf: frame, a solid lower band, its window's tinted glass seen at its edge (the engine draws no see-through glass, so the window is open
  // and the chuck shows as it runs), a vertical handle.
  /** @param {number} cx @param {number} z */
  const leaf = (cx, z) => [
    C('box', [cx, 0.65, z], [0.95, 0.2, 0.04]), C('box', [cx, 1.5, z], [0.95, 0.1, 0.04]),
    C('box', [cx - 0.46, 1.1, z], [0.04, 0.7, 0.04], {}), C('box', [cx + 0.46, 1.1, z], [0.04, 0.7, 0.04]),
    P('box', [cx, 1.43, z], [0.88, 0.03, 0.014], 'blue', 'tinted-glass', { repeat: { count: 2, step: [0, -0.66, 0] } }),
    P('box', [cx - 0.425, 1.1, z], [0.03, 0.63, 0.014], 'blue', 'tinted-glass', { repeat: { count: 2, step: [0.85, 0, 0] } }),
    S('box', [cx + 0.38, 1.1, z + 0.035], [0.025, 0.4, 0.025]),
  ];
  const doorA = J('door-a', 'The inner door leaf slides shut', 'prismatic', { axis: '-x', at: [0.475, 1.05, 0.83], min: 0, max: 1, home: 0, parts: leaf(0.475, 0.83) });
  const doorB = J('door-b', 'The outer door leaf slides shut', 'prismatic', { axis: '-x', at: [0.775, 1.05, 0.88], min: 0, max: 0.5, home: 0, parts: leaf(0.775, 0.88) });
  const lamp = J('lamp', 'The work lamp lights', 'light', { min: 0, max: 1, home: 0,
    parts: [P('box', [-0.15, 1.5, 0.5], [0.46, 0.012, 0.07], 'white', null, { glow: 1 }), P('box', [-0.15, 1.5, -0.3], [0.3, 0.012, 0.05], 'white', null, { glow: 0.6 })],
  });
  // The housing round the work lamps stays; the chuck and workpiece spin on the spindle.
  parts.push(D('box', [-0.15, 1.52, 0.5], [0.5, 0.04, 0.1]), D('box', [-0.15, 1.52, -0.3], [0.34, 0.04, 0.07]));
  const chuck = [
    S('cylinder', [-0.38, AXY, 0], [0.2, 0.14, 0.2], { rotate: [0, 0, QUARTER] }),
    P('cylinder', [-0.305, AXY, 0], [0.19, 0.012, 0.19], 'dark', 'graphite-alloy', { rotate: [0, 0, QUARTER] }),
    S('cylinder', [-0.1, AXY, 0], [0.06, 0.44, 0.06], { rotate: [0, 0, QUARTER] }),
    D('box', [-0.1, AXY, 0], [0.3, 0.125, 0.015]),
  ];
  for (let k = 0; k < 3; k++) {
    const t = (90 + k * 120) * DEG;
    chuck.push(P('box', [-0.28, AXY + 0.095 * Math.cos(t - 90 * DEG + 90 * DEG), 0.095 * Math.sin(t)], [0.07, 0.06, 0.05], 'dark', 'graphite-alloy', { rotate: [-t, 0, 0] }));
  }
  for (let k = 0; k < 6; k++) { const t = k * 60 * DEG; chuck.push(S('cylinder', [-0.3, AXY + 0.165 * Math.cos(t), 0.165 * Math.sin(t)], [0.012, 0.012, 0.012], { rotate: [0, 0, QUARTER] })); }
  const spindle = J('spindle', 'The chuck spins up with the workpiece', 'revolute', { axis: 'x', at: [-0.38, AXY, 0], min: 0, max: 9000, home: 0, parts: chuck });
  return {
    label: 'CNC lathe',
    meaning: 'An industrial CNC turning centre: a light-grey cabinet on a dark plinth, telescoping sliding doors with tinted windows, a swing-arm pendant, and a chuck, tailstock, turret and work lamp inside.',
    labelHeight: 2.2,
    parts,
    rig: {
      joints: [doorA, doorB, lamp, spindle],
      actions: {
        run: {
          label: 'Doors shut, chuck runs, doors open', seconds: 9, ease: 'smooth',
          keys: [
            { at: 0, joints: { 'door-a': 0, 'door-b': 0, lamp: 0, spindle: 0 } },
            { at: 0.18, joints: { 'door-a': 1, 'door-b': 0.5 } },
            { at: 0.24, joints: { lamp: 1 } },
            { at: 0.34, joints: { spindle: 0 } },
            { at: 0.46, joints: { spindle: 1800 } },
            { at: 0.62, joints: { spindle: 7200 } },
            { at: 0.78, joints: { spindle: 9000, 'door-a': 1, 'door-b': 0.5 } },
            { at: 0.9, joints: { 'door-a': 0, 'door-b': 0, lamp: 1 } },
            { at: 0.96, joints: { lamp: 0 } },
            { at: 1, joints: { lamp: 0 } },
          ],
        },
      },
    },
  };
}

/** The tool cart: a blue steel cart with a timber top on four casters, a red bin, socket tray, wrenches, rag and cordless drill above, two bins of fasteners below. */
function mwToolCart() {
  const B = (/** @type {string} */ m, /** @type {number[]} */ at, /** @type {number[]} */ s, /** @type {Record<string, any>} */ o = {}) => P(m, at, s, 'blue', 'shop-blue', o);
  const S = (/** @type {string} */ m, /** @type {number[]} */ at, /** @type {number[]} */ s, /** @type {Record<string, any>} */ o = {}) => P(m, at, s, 'metal', 'machined-steel', o);
  const TIMBER = mix('gold', 'dark', 0.45), TOP = 0.85;
  const parts = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

  // Frame: legs, top channels under the timber, lower shelf tray with lip and rails, corner gussets, bolt heads.
  for (const x of [-0.41, 0.41]) for (const z of [-0.21, 0.21]) parts.push(B('box', [x, 0.46, z], [0.045, 0.7, 0.045]));
  parts.push(B('box', [0, 0.765, 0.23], [0.9, 0.07, 0.04], {}), B('box', [0, 0.765, -0.23], [0.9, 0.07, 0.04]));
  parts.push(B('box', [-0.43, 0.765, 0], [0.04, 0.07, 0.42]), B('box', [0.43, 0.765, 0], [0.04, 0.07, 0.42]));
  parts.push(P('box', [0, 0.82, 0], [0.92, 0.04, 0.54], TIMBER, 'rough-timber'));
  parts.push(B('box', [0, 0.265, 0], [0.86, 0.016, 0.46]));
  parts.push(B('box', [0, 0.29, 0.23], [0.86, 0.04, 0.014], {}), B('box', [0, 0.29, -0.23], [0.86, 0.04, 0.014]));
  parts.push(B('box', [-0.43, 0.29, 0], [0.014, 0.04, 0.46]), B('box', [0.43, 0.29, 0], [0.014, 0.04, 0.46]));
  parts.push(B('box', [0, 0.23, 0.2], [0.86, 0.04, 0.03]), B('box', [0, 0.23, -0.2], [0.86, 0.04, 0.03]));
  for (const x of [-0.41, 0.41]) for (const z of [-0.21, 0.21]) {
    parts.push(B('box', [x - Math.sign(x) * 0.04, 0.72, z], [0.08, 0.06, 0.012], { rotate: [0, 0, Math.sign(x) * 0.5] }));
    parts.push(S('hex', [x, 0.75, z + Math.sign(z) * 0.025], [0.012, 0.008, 0.012], { rotate: [QUARTER, 0, 0] }));
    parts.push(S('hex', [x, 0.26, z + Math.sign(z) * 0.025], [0.012, 0.008, 0.012], { rotate: [QUARTER, 0, 0] }));
  }
  parts.push(S('hex', [-0.4, 0.8, 0.272], [0.01, 0.008, 0.01], { rotate: [QUARTER, 0, 0], repeat: { count: 3, step: [0.4, 0, 0] } }));

  // Casters: swivel plate, stem, fork and wheel; the front left one is on the swivel joint.
  /** The fixed top of a caster and its moving fork and wheel. @param {number} x @param {number} z */
  const caster = (x, z) => ({
    fixed: [S('box', [x, 0.118, z], [0.08, 0.012, 0.08]), P('cylinder', [x, 0.106, z], [0.03, 0.012, 0.03], 'dark', 'graphite-alloy')],
    moving: [
      S('box', [x, 0.09, z + 0.0195], [0.06, 0.08, 0.006]), S('box', [x, 0.09, z - 0.0195], [0.06, 0.08, 0.006]),
      P('cylinder', [x - 0.02, 0.05, z], [0.05, 0.03, 0.05], 'dark', 'gasket', { rotate: [QUARTER, 0, 0] }),
      S('cylinder', [x - 0.02, 0.05, z], [0.022, 0.034, 0.022], { rotate: [QUARTER, 0, 0] }),
    ],
  });
  for (const [x, z] of [[0.4, 0.2], [0.4, -0.2], [-0.4, -0.2]]) { const c = caster(x, z); parts.push(...c.fixed, ...c.moving); }
  const fc = caster(-0.4, 0.2);
  parts.push(...fc.fixed);
  const swivel = J('swivel', 'A front caster swivels', 'revolute', { axis: 'y', at: [-0.4, 0.1, 0.2], min: -90, max: 90, home: 0, parts: fc.moving });

  /** A plastic bin: floor, four walls leaning out, a rim, filled with `n` fasteners. */
  const bin = (/** @type {number} */ cx, /** @type {number} */ y, /** @type {number} */ cz, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ d, /** @type {any} */ col, /** @type {string} */ fin, /** @type {number} */ n) => {
    const t = 0.012, lean = 0.1;
    parts.push(P('box', [cx, y + t / 2, cz], [w - 0.03, t, d - 0.03], col, fin));
    parts.push(P('box', [cx, y + h / 2, cz + d / 2 - 0.01], [w, h, t], col, fin, { rotate: [-lean, 0, 0] }), P('box', [cx, y + h / 2, cz - d / 2 + 0.01], [w, h, t], col, fin, { rotate: [lean, 0, 0] }));
    parts.push(P('box', [cx - w / 2 + 0.01, y + h / 2, cz], [t, h, d], col, fin, { rotate: [0, 0, lean] }), P('box', [cx + w / 2 - 0.01, y + h / 2, cz], [t, h, d], col, fin, { rotate: [0, 0, -lean] }));
    parts.push(P('box', [cx, y + h + 0.004, cz + d / 2 + 0.005], [w + 0.014, 0.012, 0.014], col, fin), P('box', [cx, y + h + 0.004, cz - d / 2 - 0.005], [w + 0.014, 0.012, 0.014], col, fin));
    for (let i = 0; i < n; i++) {
      const x = cx + (rnd() - 0.5) * (w - 0.06), z = cz + (rnd() - 0.5) * (d - 0.06), yy = y + 0.02 + rnd() * 0.035;
      const r = rnd();
      if (r < 0.5) parts.push(S('hex', [x, yy, z], [0.011, 0.012, 0.011], { rotate: [rnd() * 3, rnd() * 3, rnd() * 3] }));
      else parts.push(S('cylinder', [x, yy, z], [0.005, 0.045, 0.005], { rotate: [rnd() * 3, rnd() * 3, rnd() * 3] }));
    }
  };
  bin(-0.2, 0.275, 0, 0.38, 0.14, 0.25, mix('blue', 'dark', 0.3), 'matte', 45);
  bin(0.22, 0.275, 0, 0.32, 0.12, 0.24, mix('slate', 'dark', 0.45), 'matte', 40);
  bin(-0.27, TOP, -0.07, 0.3, 0.1, 0.2, mix('stop', 'dark', 0.4), 'gloss', 8);

  // The socket tray: a black foam tray with two rows of chrome sockets and a rail.
  parts.push(P('box', [-0.04, TOP + 0.011, 0.12], [0.27, 0.022, 0.12], 'dark', 'gloss'));
  parts.push(S('cylinder', [-0.14, TOP + 0.04, 0.1], [0.009, 0.036, 0.009], { repeat: { count: 9, step: [0.0225, 0, 0] } }));
  parts.push(S('cylinder', [-0.14, TOP + 0.04, 0.14], [0.011, 0.036, 0.011], { repeat: { count: 9, step: [0.0225, 0, 0] } }));
  parts.push(P('cylinder', [-0.14, TOP + 0.059, 0.1], [0.0065, 0.004, 0.0065], 'dark', 'gasket', { repeat: { count: 9, step: [0.0225, 0, 0] } }));
  parts.push(S('box', [-0.04, TOP + 0.027, 0.17], [0.24, 0.012, 0.01]));
  // Two wrenches: a long handle, a ring head and an open jaw at either end.
  for (const [x, z, a, l] of [[0.02, -0.14, 0.3, 0.24], [0.04, -0.07, -0.2, 0.2]]) {
    const dx = Math.cos(a) * l / 2, dz = -Math.sin(a) * l / 2;
    parts.push(S('box', [x, TOP + 0.004, z], [l, 0.008, 0.022], { rotate: [0, a, 0] }));
    parts.push(S('cylinder', [x + dx, TOP + 0.004, z + dz], [0.02, 0.008, 0.02]));
    parts.push(P('cylinder', [x + dx, TOP + 0.005, z + dz], [0.009, 0.009, 0.009], 'dark', 'gasket'));
    parts.push(S('cylinder', [x - dx, TOP + 0.004, z - dz], [0.017, 0.008, 0.017]));
  }
  // The shop rag draped over the front edge in folds.
  const RAG = mix('slate', 'dark', 0.25);
  parts.push(P('box', [0.3, TOP + 0.006, 0.12], [0.24, 0.01, 0.2], RAG, 'matte', { rotate: [0, 0.08, 0] }));
  parts.push(P('cylinder', [0.3, TOP + 0.008, 0.272], [0.009, 0.24, 0.009], RAG, 'matte', { rotate: [0, 0, QUARTER] }));
  for (const [dx, w, dz, h] of [[-0.075, 0.09, 0.0, 0.26], [0.0, 0.08, 0.004, 0.31], [0.07, 0.085, -0.002, 0.24]]) {
    parts.push(P('box', [0.3 + dx, TOP + 0.006 - h / 2, 0.276 + dz], [w, h, 0.012], RAG, 'matte', { rotate: [0.04, 0, dx * 0.5] }));
  }
  parts.push(P('box', [0.3, TOP + 0.015, 0.2], [0.14, 0.02, 0.08], RAG, 'matte', { rotate: [0, -0.2, 0] }));

  // The cordless drill standing on its battery: battery, gold body with grip, motor housing and gear head; its chuck turns on a joint.
  const DX = 0.32, DZ = -0.12, DY = TOP + 0.2;
  parts.push(P('box', [DX, TOP + 0.03, DZ], [0.08, 0.06, 0.11], 'dark', 'gloss'));
  parts.push(P('box', [DX, TOP + 0.036, DZ], [0.083, 0.012, 0.113], 'gold', 'gloss'));
  parts.push(P('box', [DX, TOP + 0.06, DZ], [0.07, 0.012, 0.1], 'dark', 'gloss'));
  parts.push(P('box', [DX, TOP + 0.13, DZ], [0.05, 0.14, 0.05], 'dark', 'gloss'));
  parts.push(P('box', [DX - 0.025, TOP + 0.13, DZ], [0.012, 0.03, 0.02], 'gold', 'gloss'));
  parts.push(P('cylinder', [DX - 0.05, DY, DZ], [0.034, 0.14, 0.034], 'gold', 'gloss', { rotate: [0, 0, QUARTER] }));
  parts.push(P('cylinder', [DX + 0.03, DY, DZ], [0.035, 0.02, 0.035], 'dark', 'gloss', { rotate: [0, 0, QUARTER] }));
  parts.push(P('box', [DX - 0.03, DY - 0.04, DZ], [0.08, 0.02, 0.05], 'gold', 'gloss'));
  parts.push(P('cylinder', [DX - 0.135, DY, DZ], [0.027, 0.04, 0.027], 'dark', 'gloss', { rotate: [0, 0, QUARTER] }));
  parts.push(P('cylinder', [DX - 0.126, DY - 0.04, DZ], [0.014, 0.006, 0.014], 'white', 'gloss'));
  const CHX = DX - 0.17, CHY = DY;
  const chuck = J('chuck', 'The chuck spins up in a burst', 'revolute', {
    axis: 'x', at: [CHX, CHY, DZ], min: 0, max: 4000, home: 0,
    parts: [
      S('cylinder', [CHX, CHY, DZ], [0.021, 0.045, 0.021], { rotate: [0, 0, QUARTER] }),
      P('cylinder', [CHX + 0.012, CHY, DZ], [0.0245, 0.006, 0.0245], 'dark', 'gasket', { rotate: [0, 0, QUARTER], repeat: { count: 3, step: [-0.01, 0, 0] } }),
      S('cylinder', [CHX - 0.04, CHY, DZ], [0.004, 0.05, 0.004], { rotate: [0, 0, QUARTER] }),
      P('box', [CHX - 0.025, CHY + 0.006, DZ], [0.01, 0.02, 0.006], 'gold', 'anodized-amber'),
    ],
  });
  return {
    label: 'Tool cart',
    meaning: 'A blue steel tool cart with a timber top on casters: tools and a cordless drill above, fasteners in bins below (after the cut-outs tool-cart and cordless-drill).',
    labelHeight: 1.35,
    parts,
    rig: {
      joints: [swivel, chuck],
      actions: {
        run: {
          label: 'The drill spins up and a caster swivels', seconds: 5, ease: 'smooth',
          keys: [
            { at: 0, joints: { chuck: 0, swivel: 0 } },
            { at: 0.06, joints: { chuck: 0 } },
            { at: 0.26, joints: { chuck: 2880 } },
            { at: 0.34, joints: { chuck: 3600 } },
            { at: 0.5, joints: { swivel: 0 } },
            { at: 0.66, joints: { swivel: 80 } },
            { at: 0.82, joints: { swivel: -55 } },
            { at: 1, joints: { swivel: 0 } },
          ],
        },
      },
    },
  };
}

T['mw-hydraulic-press'] = mwHydraulicPress();
T['mw-cnc-lathe'] = mwCncLathe();
T['mw-tool-cart'] = mwToolCart();

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// The winding bay (after the cut-outs motor-stator, parts-cart, copper-wire-reel, steel-coil and stator-core-cart): the stator on its rewinding stand, the parts cart, the wire reel, the steel coil, the core cart.
{
  const COPPER = mix('gold', 'stop', 0.5), COPPER_HOT = mix('gold', 'stop', 0.35);

  /** A large stator being rewound on its steel rewinding stand: it indexes on its saddle rollers while its copper windings warm. */
  function statorStand() {
    const AX = 1.12, R = 0.6, RR = 0.11, RZ = 0.34;
    const RY = AX - Math.sqrt((R + RR) ** 2 - RZ ** 2);
    const CAST = mix('slate', 'metal', 0.4), parts = [];
    /** @param {string} mesh @param {number[]} at @param {number[]} size @param {Record<string, any>} [o] */
    const frame = (mesh, at, size, o = {}) => P(mesh, at, size, mix('slate', 'metal', 0.45), 'powder-coat', o);
    // Base frame: two long beams, cross beams, levelling feet, a floor plate under the guard post.
    parts.push(frame('box', [0, 0.12, -0.42], [2.6, 0.16, 0.12], { repeat: { count: 2, step: [0, 0, 0.84] } }));
    parts.push(frame('box', [-0.9, 0.12, 0], [0.12, 0.16, 0.96], { repeat: { count: 4, step: [0.6, 0, 0] } }));
    parts.push(frame('box', [-1.25, 0.12, 0], [0.12, 0.16, 0.96], { repeat: { count: 2, step: [2.5, 0, 0] } }));
    for (const x of [-1.2, 1.2]) for (const z of [-0.42, 0.42]) {
      parts.push(P('cylinder', [x, 0.025, z], [0.05, 0.05, 0.05], 'metal', 'machined-steel'));
      parts.push(P('hex', [x, 0.045, z], [0.045, 0.014, 0.045], 'metal', 'machined-steel'));
    }
    // Saddle blocks: plummer blocks either side of each roller, on both rails.
    for (const z of [-RZ, RZ]) for (const x of [-0.38, 0.38]) {
      parts.push(frame('box', [x - 0.16, 0.36, z], [0.1, 0.32, 0.18]));
      parts.push(frame('box', [x + 0.16, 0.36, z], [0.1, 0.32, 0.18]));
      parts.push(frame('box', [x, 0.215, z], [0.42, 0.03, 0.22]));
      parts.push(P('hex', [x - 0.16, 0.535, z], [0.02, 0.02, 0.02], 'metal', 'machined-steel', { repeat: { count: 2, step: [0.32, 0, 0] } }));
      parts.push(P('cylinder', [x - 0.16, 0.36 + 0.1, z], [0.012, 0.03, 0.012], 'metal', 'machined-steel', { rotate: [QUARTER, 0, 0] }));
    }
    // The drive end: a gear box on the rail with its handwheel, and a tool tray on the other end.
    parts.push(P('box', [-1.12, 0.37, -0.42], [0.3, 0.42, 0.26], 'slate', 'machine-cabinet'));
    parts.push(P('box', [-1.12, 0.6, -0.42], [0.34, 0.04, 0.3], 'dark', 'powder-coat'));
    parts.push(P('cylinder', [-1.12, 0.38, -0.265], [0.07, 0.04, 0.07], 'metal', 'machined-steel', { rotate: [QUARTER, 0, 0] }));
    parts.push(P('ring', [-1.12, 0.38, -0.235], [0.12, 0.016, 0.12], 'metal', 'machined-steel', { rotate: [QUARTER, 0, 0] }));
    for (let k = 0; k < 3; k++) parts.push(P('box', [-1.12, 0.38, -0.235], [0.24, 0.014, 0.014], 'metal', 'machined-steel', { rotate: [0, 0, k * 60 * DEG] }));
    parts.push(P('sphere', [-1.12 + 0.12, 0.38, -0.215], [0.02, 0.02, 0.02], 'dark', 'gasket'));
    parts.push(frame('box', [1.1, 0.27, -0.42], [0.4, 0.04, 0.26]));
    parts.push(frame('box', [1.1, 0.35, -0.54], [0.4, 0.16, 0.02]));
    // The yellow guard post at the front corner: a post on a base plate, a wide yellow cap, reflective bands.
    parts.push(P('box', [1.25, 0.215, 0.44], [0.26, 0.03, 0.26], 'dark', 'graphite-alloy'));
    parts.push(P('cylinder', [1.25, 0.72, 0.44], [0.075, 1.0, 0.075], 'gold', 'safety-yellow'));
    parts.push(P('cylinder', [1.25, 1.24, 0.44], [0.09, 0.05, 0.09], 'gold', 'safety-yellow'));
    parts.push(P('cylinder', [1.25, 0.72, 0.44], [0.078, 0.07, 0.078], 'white', 'reflective-tape', { repeat: { count: 2, step: [0, 0.2, 0] } }));
    parts.push(P('hex', [1.25, 0.24, 0.44], [0.014, 0.014, 0.014], 'metal', 'machined-steel', { repeat: { count: 2, step: [0, 0, 0] } }));
    // A guard rail from the post to the stand's corner.
    parts.push(P('cylinder', [1.0, 0.95, 0.44], [0.022, 0.5, 0.022], 'gold', 'safety-yellow', { rotate: [0, 0, QUARTER] }));

    // The rollers: a steel roller with a dark tyre at each saddle, the pair on each rail sharing one axle.
    /** @param {number} z */
    const rollerSet = (z) => {
      const ps = [P('cylinder', [0, RY, z], [0.026, 1.28, 0.026], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] })];
      for (const x of [-0.38, 0.38]) {
        ps.push(P('cylinder', [x, RY, z], [RR, 0.2, RR], 'dark', 'gasket', { rotate: [0, 0, QUARTER] }));
        for (const s of [-1, 1]) ps.push(P('cylinder', [x + s * 0.1, RY, z], [RR - 0.01, 0.012, RR - 0.01], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] }));
        for (let k = 0; k < 4; k++) ps.push(P('box', [x + 0.108, RY, z], [0.006, 0.17, 0.02], 'dark', 'graphite-alloy', { rotate: [k * 45 * DEG, 0, 0] }));
      }
      return ps;
    };

    // The stator: cast frame, fins, end rims, lifting lugs, terminal box, core, slotted bore, end windings.
    const sp = [];
    const C = (/** @type {string} */ mesh, /** @type {number[]} */ at, /** @type {number[]} */ size, /** @type {Record<string, any>} */ o = {}) => P(mesh, at, size, CAST, 'cast-iron', o);
    sp.push(C('cylinder', [0, AX, 0], [R, 1.1, R], { rotate: [0, 0, QUARTER] }));
    for (let k = 0; k < 36; k++) {
      const t = k * 10 * DEG;
      sp.push(C('box', [0, AX + (R + 0.02) * Math.cos(t), (R + 0.02) * Math.sin(t)], [0.5, 0.05, 0.014], { rotate: [t, 0, 0] }));
    }
    for (const s of [-1, 1]) {
      sp.push(C('cylinder', [s * 0.535, AX, 0], [R + 0.025, 0.06, R + 0.025], { rotate: [0, 0, QUARTER] }));
      sp.push(C('cylinder', [s * 0.38, AX, 0], [R + 0.012, 0.17, R + 0.012], { rotate: [0, 0, QUARTER] }));
      sp.push(P('cylinder', [s * 0.585, AX, 0], [R - 0.07, 0.04, R - 0.07], 'slate', 'cast-iron', { rotate: [0, 0, QUARTER] }));
    }
    for (let k = 0; k < 16; k++) {
      const t = k * 22.5 * DEG;
      sp.push(P('hex', [0.575 * 1, AX + (R - 0.03) * Math.cos(t), (R - 0.03) * Math.sin(t)], [0.018, 0.02, 0.018], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] }));
    }
    for (const x of [-0.3, 0.3]) {
      sp.push(C('box', [x, AX + R + 0.07, 0], [0.07, 0.12, 0.05]));
      sp.push(C('cylinder', [x, AX + R + 0.14, 0], [0.06, 0.05, 0.06], { rotate: [QUARTER, 0, 0] }));
      sp.push(P('cylinder', [x, AX + R + 0.14, 0], [0.03, 0.052, 0.03], 'dark', 'gasket', { rotate: [QUARTER, 0, 0] }));
    }
    sp.push(C('box', [0.05, AX, R + 0.1], [0.26, 0.2, 0.2]));
    sp.push(C('box', [0.05, AX, R + 0.21], [0.3, 0.24, 0.03]));
    sp.push(P('hex', [0.05 - 0.12, AX + 0.09, R + 0.23], [0.014, 0.01, 0.014], 'metal', 'machined-steel', { rotate: [QUARTER, 0, 0], repeat: { count: 2, step: [0.24, 0, 0] } }));
    sp.push(P('hex', [0.05 - 0.12, AX - 0.09, R + 0.23], [0.014, 0.01, 0.014], 'metal', 'machined-steel', { rotate: [QUARTER, 0, 0], repeat: { count: 2, step: [0.24, 0, 0] } }));
    sp.push(P('box', [0.05, AX, R + 0.23], [0.12, 0.08, 0.004], 'metal', 'brushed-housing'));
    // The core: laminations (a steel barrel with seams), and the bore with its dark slots.
    sp.push(P('cylinder', [0, AX, 0], [0.46, 1.24, 0.46], 'metal', 'electrical-steel', { rotate: [0, 0, QUARTER] }));
    for (const s of [-1, 1]) {
      sp.push(P('cylinder', [s * 0.615, AX, 0], [0.34, 0.012, 0.34], 'dark', 'gasket', { rotate: [0, 0, QUARTER] }));
      for (let k = 0; k < 36; k++) {
        const t = k * 10 * DEG;
        sp.push(P('box', [s * 0.618, AX + 0.355 * Math.cos(t), 0.355 * Math.sin(t)], [0.012, 0.05, 0.02], 'dark', 'gasket', { rotate: [t, 0, 0] }));
      }
    }
    // End windings: leaning copper bundles flaring out of the slots, closed at a ring, each tied with white cord.
    /** @type {Record<string, any>[]} */
    const hot = [];
    const N = 48;
    for (const s of [-1, 1]) {
      const rr = (/** @type {number} */ d) => 0.39 + (d / 0.27) * 0.13;
      for (let k = 0; k < N; k++) {
        const t = (k / N) * 2 * Math.PI, dt = (2 * Math.PI / N) * 1.4;
        for (const lean of [1, -1]) {
          const a = [s * 0.6, AX + 0.39 * Math.cos(t), 0.39 * Math.sin(t)];
          const t2 = t + lean * dt;
          const b = [s * 0.87, AX + 0.52 * Math.cos(t2), 0.52 * Math.sin(t2)];
          sp.push(rod(a, b, 0.017, COPPER, 'copper-winding'));
          if (lean === 1 && k % 6 === 0) hot.push(rod(a, b, 0.021, COPPER_HOT, null));
        }
      }
      sp.push(P('ring', [s * 0.885, AX, 0], [0.52, 0.5, 0.52], COPPER, 'copper-winding', { rotate: [0, 0, QUARTER] }));
      for (const d of [0.1, 0.2]) {
        for (let k = 0; k < 24; k++) {
          const t = (k / 24) * 2 * Math.PI + (d > 0.15 ? 0.06 : 0);
          sp.push(P('box', [s * (0.6 + d), AX + (rr(d) + 0.02) * Math.cos(t), (rr(d) + 0.02) * Math.sin(t)], [0.012, 0.012, 0.075], 'white', 'ceramic-white', { rotate: [t, 0, 0] }));
        }
      }
      // Leads: copper cable tails from the ring to the terminal box side.
      sp.push(rod([s * 0.62, AX + 0.02, 0.45], [0.05 + s * 0.12, AX + 0.02, R + 0.05], 0.012, COPPER, 'copper-winding'));
    }

    // The warming copper: a few strands glow as the winding heats.
    const index = J('index', 'The stator indexes round on its rollers', 'revolute', { axis: 'x', at: [0, AX, 0], min: 0, max: 720, home: 0, parts: sp });
    const warm = J('warm', 'The copper windings warm', 'light', { parent: 'index', min: 0, max: 1, home: 0, parts: hot.map((h) => ({ ...h, glow: 0.55 })) });
    const rollL = J('roll-l', 'The left rollers turn', 'revolute', { axis: 'x', at: [0, RY, -RZ], min: -4000, max: 4000, home: 0, parts: rollerSet(-RZ) });
    const rollR = J('roll-r', 'The right rollers turn', 'revolute', { axis: 'x', at: [0, RY, RZ], min: -4000, max: 4000, home: 0, parts: rollerSet(RZ) });
    const k = (/** @type {number} */ at, /** @type {number} */ a, /** @type {number | undefined} */ w) => ({ at, joints: { index: a, 'roll-l': -a * 5.45, 'roll-r': -a * 5.45, ...(w === undefined ? {} : { warm: w }) } });
    return {
      label: 'Stator on a rewinding stand',
      meaning: 'A large motor stator being rewound, its slotted core and tied copper end windings cradled on a steel stand that indexes it round on its rollers as the copper warms (after the cut-out motor-stator).',
      labelHeight: 2.2,
      parts,
      rig: {
        joints: [index, warm, rollL, rollR],
        actions: {
          run: {
            label: 'Indexes round as the windings warm', seconds: 10, ease: 'smooth',
            keys: [k(0, 0, 0), k(0.25, 90, 0.5), k(0.4, 90, 0.8), k(0.65, 180, 1), k(0.75, 180, 1), k(0.95, 360, 0.2), k(1, 360, 0)],
          },
        },
      },
    };
  }

  /** A three-shelf blue parts cart on casters: a wire reel and two pots on top, orange and blue bins, a yellow bin below. */
  function partsCart() {
    const L = 0.8, D = 0.56, parts = [];
    const sx = L / 2 - 0.03, sz = D / 2 - 0.03, SH = [0.2, 0.52, 0.84];
    const B = (/** @type {string} */ mesh, /** @type {number[]} */ at, /** @type {number[]} */ size, /** @type {Record<string, any>} */ o = {}) => P(mesh, at, size, 'blue', 'shop-blue', o);
    for (const x of [-sx, sx]) for (const z of [-sz, sz]) parts.push(B('box', [x, 0.5, z], [0.04, 0.72, 0.04]));
    for (const y of SH) {
      parts.push(B('box', [0, y, 0], [L, 0.025, D]));
      parts.push(B('box', [0, y + 0.03, D / 2 - 0.006], [L, 0.04, 0.012]));
      parts.push(B('box', [0, y + 0.03, -D / 2 + 0.006], [L, 0.04, 0.012]));
      parts.push(B('box', [L / 2 - 0.006, y + 0.03, 0], [0.012, 0.04, D]));
      parts.push(B('box', [-L / 2 + 0.006, y + 0.03, 0], [0.012, 0.04, D]));
    }
    // Push handle at the back: two risers and a bar.
    parts.push(B('box', [-sx, 0.97, -sz - 0.02], [0.03, 0.2, 0.03], { repeat: { count: 2, step: [2 * sx, 0, 0] } }));
    parts.push(P('cylinder', [0, 1.08, -sz - 0.02], [0.016, 2 * sx, 0.016], 'dark', 'gasket', { rotate: [0, 0, QUARTER] }));
    // Bins: open boxes, a floor, four walls, a rim.
    /** @param {number} x @param {number} y @param {number} z @param {number} w @param {number} h @param {number} d @param {any} c @param {string} f */
    const bin = (x, y, z, w, h, d, c, f) => {
      parts.push(P('box', [x, y + 0.01, z], [w, 0.02, d], c, f));
      parts.push(P('box', [x, y + h / 2, z + d / 2 - 0.008], [w, h, 0.016], c, f, { rotate: [-0.05, 0, 0] }));
      parts.push(P('box', [x, y + h / 2, z - d / 2 + 0.008], [w, h, 0.016], c, f, { rotate: [0.05, 0, 0] }));
      parts.push(P('box', [x + w / 2 - 0.008, y + h / 2, z], [0.016, h, d], c, f));
      parts.push(P('box', [x - w / 2 + 0.008, y + h / 2, z], [0.016, h, d], c, f));
      parts.push(P('box', [x, y + h + 0.004, z + d / 2 + 0.004], [w * 0.5, 0.025, 0.012], 'dark', 'gasket'));
    };
    const ORANGE = mix('gold', 'stop', 0.5);
    const mid = SH[1] + 0.0125, low = SH[0] + 0.0125;
    bin(-0.2, mid, 0, 0.3, 0.2, 0.4, ORANGE, 'enamel');
    bin(0.15, mid, 0, 0.3, 0.2, 0.4, 'blue', 'enamel');
    bin(-0.02, low, 0, 0.5, 0.26, 0.42, 'gold', 'safety-yellow');
    // Nuts and fittings in the open bins.
    for (let i = 0; i < 6; i++) parts.push(P('hex', [-0.3 + (i % 3) * 0.09, mid + 0.04, -0.1 + Math.floor(i / 3) * 0.12], [0.03, 0.03, 0.03], 'metal', 'machined-steel'));
    // Two steel pots on the top shelf, lidded, with loop handles.
    const top = SH[2] + 0.0125;
    for (const [x, z] of [[0.17, 0.08], [0.17, -0.12]]) {
      parts.push(P('cylinder', [x, top + 0.07, z], [0.085, 0.14, 0.085], 'metal', 'machined-steel'));
      parts.push(P('cylinder', [x, top + 0.145, z], [0.09, 0.012, 0.09], 'metal', 'machined-steel'));
      parts.push(P('sphere', [x, top + 0.165, z], [0.02, 0.02, 0.02], 'dark', 'gasket'));
      parts.push(P('box', [x, top + 0.1, z], [0.2, 0.012, 0.018], 'metal', 'machined-steel'));
    }
    // The wire reel on top, on a spindle between two cheek plates, its payoff wire drawn off to the pots.
    const RX = -0.17, RY = top + 0.195, RRR = 0.175;
    parts.push(B('box', [RX, top + 0.04, 0], [0.26, 0.05, 0.3]));
    for (const s of [-1, 1]) parts.push(B('box', [RX + s * 0.115, top + 0.12, 0], [0.025, 0.16, 0.05]));
    parts.push(P('cylinder', [RX, RY, 0], [0.012, 0.26, 0.012], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] }));
    parts.push(rod([RX, RY + RRR - 0.004, 0.0], [RX + 0.05, top + 0.2, 0.2], 0.004, COPPER, 'copper-winding'));
    parts.push(rod([RX + 0.05, top + 0.2, 0.2], [RX + 0.15, top + 0.016, 0.27], 0.004, COPPER, 'copper-winding'));
    const reelParts = [
      P('cylinder', [RX, RY, 0], [0.12, 0.17, 0.12], COPPER, 'copper-winding', { rotate: [0, 0, QUARTER] }),
      P('cylinder', [RX, RY, 0], [RRR, 0.0, RRR].map((v, i) => (i === 1 ? 0.17 : v)), COPPER, 'copper-winding', { rotate: [0, 0, QUARTER] }),
      P('cylinder', [RX, RY, 0], [RRR + 0.002, 0.004, RRR + 0.002], 'dark', 'graphite-alloy', { rotate: [0, 0, QUARTER], repeat: { count: 8, step: [0.02, 0, 0] } }),
      ...[-1, 1].map((s) => P('cylinder', [RX + s * 0.1, RY, 0], [RRR + 0.025, 0.014, RRR + 0.025], 'dark', 'graphite-alloy', { rotate: [0, 0, QUARTER] })),
      ...[-1, 1].map((s) => P('box', [RX + s * 0.108, RY, 0], [0.006, 0.3, 0.03], 'metal', 'machined-steel', { rotate: [0, 0, 0] })),
      ...[-1, 1].map((s) => P('box', [RX + s * 0.108, RY, 0], [0.006, 0.03, 0.3], 'metal', 'machined-steel')),
    ];
    // Casters: rear ones fixed, front ones swivel (+z front).
    /** @param {number} x @param {number} z */
    const caster = (x, z) => [
      P('box', [x, 0.115, z], [0.07, 0.012, 0.07], 'metal', 'machined-steel'),
      P('cylinder', [x, 0.095, z], [0.012, 0.03, 0.012], 'metal', 'machined-steel'),
      P('box', [x - 0.03, 0.065, z], [0.008, 0.06, 0.04], 'metal', 'machined-steel', { repeat: { count: 2, step: [0.06, 0, 0] } }),
      P('cylinder', [x, 0.05, z], [0.05, 0.036, 0.05], 'dark', 'gasket', { rotate: [0, 0, QUARTER] }),
      P('cylinder', [x, 0.05, z], [0.018, 0.04, 0.018], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] }),
    ];
    for (const x of [-sx, sx]) parts.push(...caster(x, -sz));
    const swF = (/** @type {number} */ x) => J(x < 0 ? 'swivel-l' : 'swivel-r', 'A front caster swivels', 'revolute', { axis: 'y', at: [x, 0.1, sz], min: -90, max: 90, home: 0, parts: caster(x, sz) });
    const reel = J('reel', 'The wire reel turns as wire is drawn off', 'revolute', { axis: 'x', at: [RX, RY, 0], min: -2000, max: 2000, home: 0, parts: reelParts });
    return {
      label: 'Parts cart with a wire reel',
      meaning: 'A blue three-shelf parts cart on casters carrying a reel of copper magnet wire and two steel pots on top, orange and blue bins in the middle and a yellow bin below (after the cut-out parts-cart).',
      labelHeight: 1.45,
      parts,
      rig: {
        joints: [reel, swF(-sx), swF(sx)],
        actions: {
          run: {
            label: 'Wire drawn off, casters swivel', seconds: 6, ease: 'smooth',
            keys: [
              { at: 0, joints: { reel: 0, 'swivel-l': 0, 'swivel-r': 0 } },
              { at: 0.35, joints: { reel: -540, 'swivel-l': 35, 'swivel-r': 35 } },
              { at: 0.6, joints: { reel: -900, 'swivel-l': -25, 'swivel-r': -25 } },
              { at: 1, joints: { reel: -1440, 'swivel-l': 0, 'swivel-r': 0 } },
            ],
          },
        },
      },
    };
  }

  /** A large reel of bare copper magnet wire on dark flanges, on a blue payoff rack that lets it pay out. */
  function wireReel() {
    const AY = 0.52, W = 0.4, FR = 0.4, WR = 0.34, parts = [];
    const B = (/** @type {string} */ mesh, /** @type {number[]} */ at, /** @type {number[]} */ size, /** @type {Record<string, any>} */ o = {}) => P(mesh, at, size, 'blue', 'shop-blue', o);
    // Payoff rack: base channels, an A-frame each side holding a bearing block, a cross tie, a guide post with an eye, a tension brake.
    parts.push(B('box', [0, 0.05, -0.3], [0.8, 0.1, 0.07], { repeat: { count: 2, step: [0, 0, 0.6] } }));
    parts.push(B('box', [-0.33, 0.05, 0], [0.08, 0.1, 0.67], { repeat: { count: 2, step: [0.66, 0, 0] } }));
    for (const x of [-0.31, 0.31]) {
      for (const z of [-1, 1]) parts.push(rod([x, 0.08, z * 0.3], [x, AY - 0.03, z * 0.04], 0.03, 'blue', 'shop-blue'));
      parts.push(B('box', [x, AY, 0], [0.07, 0.1, 0.12]));
      parts.push(P('cylinder', [x + Math.sign(x) * 0.045, AY, 0], [0.04, 0.02, 0.04], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] }));
      parts.push(P('hex', [x, 0.115, -0.3], [0.025, 0.02, 0.025], 'metal', 'machined-steel', { repeat: { count: 2, step: [0, 0, 0.6] } }));
    }
    parts.push(rod([-0.31, 0.3, 0.18], [0.31, 0.3, 0.18], 0.018, 'blue', 'shop-blue'));
    parts.push(rod([-0.31, 0.3, -0.18], [0.31, 0.3, -0.18], 0.018, 'blue', 'shop-blue'));
    // Guide post in front, an eye ring on top, the wire drawn off the reel's top into it.
    parts.push(B('box', [0.0, 0.4, 0.55], [0.05, 0.7, 0.05]));
    parts.push(B('box', [0, 0.04, 0.55], [0.3, 0.08, 0.12]));
    parts.push(P('ring', [0, 0.74, 0.55], [0.07, 0.03, 0.07], 'metal', 'machined-steel', { rotate: [0, QUARTER, 0] }));
    parts.push(rod([0, AY + WR - 0.004, 0.0], [0, 0.74, 0.55], 0.004, COPPER, 'copper-winding'));
    parts.push(rod([0, 0.74, 0.55], [0, 0.76, 0.9], 0.004, COPPER, 'copper-winding'));
    // Brake: a knob on a threaded rod at the right bearing.
    parts.push(P('cylinder', [0.4, AY, 0], [0.012, 0.1, 0.012], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] }));
    parts.push(P('sphere', [0.46, AY, 0], [0.035, 0.035, 0.035], 'dark', 'gasket'));
    // The reel: dark flanges with lightening holes, a hub, the wound copper with its layers, a flange tail.
    const rp = [
      P('cylinder', [0, AY, 0], [WR, W, WR], COPPER, 'copper-winding', { rotate: [0, 0, QUARTER] }),
      P('cylinder', [0, AY, 0], [WR + 0.002, 0.003, WR + 0.002], 'dark', 'graphite-alloy', { rotate: [0, 0, QUARTER], repeat: { count: 26, step: [0.0152, 0, 0] } }),
      P('cylinder', [-0.0, AY, 0], [0.05, 0.64, 0.05], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] }),
    ];
    rp[1].at[0] = -0.19;
    for (const s of [-1, 1]) {
      rp.push(P('cylinder', [s * (W / 2 + 0.012), AY, 0], [FR, 0.024, FR], 'dark', 'powder-coat', { rotate: [0, 0, QUARTER] }));
      rp.push(P('cylinder', [s * (W / 2 + 0.028), AY, 0], [0.09, 0.016, 0.09], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] }));
      for (let k = 0; k < 8; k++) {
        const t = k * 45 * DEG;
        rp.push(P('cylinder', [s * (W / 2 + 0.025), AY + 0.2 * Math.cos(t), 0.2 * Math.sin(t)], [0.045, 0.006, 0.045], 'dark', 'gasket', { rotate: [0, 0, QUARTER] }));
        rp.push(P('box', [s * (W / 2 + 0.026), AY + 0.34 * Math.cos(t), 0.34 * Math.sin(t)], [0.006, 0.03, 0.01], 'metal', 'machined-steel', { rotate: [t, 0, 0] }));
      }
    }
    // Loose wire end wrapped on the outer layer, pegged to the flange.
    rp.push(rod([-0.1, AY + WR + 0.002, 0.0], [0.1, AY + WR + 0.002, 0.0], 0.006, COPPER, 'copper-winding'));
    const reel = J('reel', 'The reel turns, paying out wire', 'revolute', { axis: 'x', at: [0, AY, 0], min: -2000, max: 2000, home: 0, parts: rp });
    return {
      label: 'Copper wire reel on a payoff rack',
      meaning: 'A large reel of bare copper magnet wire on dark flanges, on a blue payoff rack whose bearings let it turn and pay out wire (after the cut-out copper-wire-reel).',
      labelHeight: 1.1,
      parts,
      rig: {
        joints: [reel],
        actions: {
          run: {
            label: 'Pays out wire', seconds: 6, ease: 'smooth',
            keys: [{ at: 0, joints: { reel: 0 } }, { at: 0.5, joints: { reel: -360 } }, { at: 1, joints: { reel: -1080 } }],
          },
        },
      },
    };
  }

  /** A coil of electrical sheet steel, slit into bright bands with a dark eye, on a yellow V-cradle of rollers. */
  function steelCoil() {
    const AY = 0.8, R = 0.5, EYE = 0.2, W = 0.56, parts = [];
    const Y = (/** @type {string} */ mesh, /** @type {number[]} */ at, /** @type {number[]} */ size, /** @type {Record<string, any>} */ o = {}) => P(mesh, at, size, 'gold', 'safety-yellow', o);
    const RR = 0.06, s2 = Math.SQRT1_2, rc = R + RR;
    const rolY = AY - s2 * rc, rolZ = s2 * rc;
    // Cradle: two long skids, four V uprights with sloping plates, and the roller axles' bearing blocks.
    parts.push(Y('box', [0, 0.06, -0.4], [0.9, 0.12, 0.1], { repeat: { count: 2, step: [0, 0, 0.8] } }));
    for (const x of [-0.3, 0.3]) {
      parts.push(Y('box', [x, 0.06, 0], [0.12, 0.12, 0.96]));
      for (const s of [-1, 1]) {
        parts.push(Y('box', [x, 0.2 + (rolY - 0.2) / 2, s * rolZ], [0.12, rolY - 0.2, 0.1]));
        parts.push(Y('box', [x, rolY - 0.07, s * (rolZ + 0.0)], [0.14, 0.04, 0.2]));
      }
      parts.push(Y('box', [x, 0.3, 0], [0.1, 0.36, 0.1]));
    }
    parts.push(rod([-0.3, 0.12, 0.35], [0.3, 0.12, 0.35], 0.016, 'gold', 'safety-yellow'));
    // A steadying bar through the coil's eye, held on two posts at the ends, so it turns round it without walking off the cradle.
    parts.push(P('cylinder', [0, AY, 0], [0.022, 0.84, 0.022], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] }));
    for (const x of [-0.38, 0.38]) {
      parts.push(Y('box', [x, AY / 2, 0], [0.05, AY, 0.05]));
      parts.push(Y('box', [x, 0.025, 0], [0.16, 0.05, 0.3]));
    }
    // The coil: slit bands on a mandrel-less eye, dark gaps, laps visible at the faces, two straps.
    const bands = [-0.19, 0, 0.19], coilParts = [];
    for (const x of bands) {
      coilParts.push(P('cylinder', [x, AY, 0], [R, 0.18, R], 'ice', 'aluminium-alloy', { rotate: [0, 0, QUARTER] }));
    }
    coilParts.push(P('cylinder', [0, AY, 0], [EYE, 0.62, EYE], 'dark', 'gasket', { rotate: [0, 0, QUARTER] }));
    for (const s of [-1, 1]) {
      for (let i = 1; i <= 6; i++) coilParts.push(P('ring', [s * (W / 2 + 0.002), AY, 0], [EYE + i * 0.05, 0.3, EYE + i * 0.05], 'dark', 'graphite-alloy', { rotate: [0, 0, QUARTER] }));
    }
    for (const x of [-0.19, 0.19]) for (const k of [0, 1]) coilParts.push(P('box', [x, AY + (R + 0.004) * Math.cos(k * 3.1), (R + 0.004) * Math.sin(k * 3.1)], [0.17, 0.005, 0.06], 'metal', 'machined-steel', { rotate: [k * 3.1, 0, 0] }));
    for (const x of [-0.1, 0.1]) {
      coilParts.push(P('ring', [x, AY, 0], [R + 0.005, 0.25, R + 0.005], 'dark', 'graphite-alloy', { rotate: [0, 0, QUARTER] }));
    }
    const coil = J('coil', 'The coil turns on its cradle rollers', 'revolute', { axis: 'x', at: [0, AY, 0], min: -90, max: 90, home: 0, parts: coilParts });
    // Rollers (a pair of axle lines, both x positions on the same line).
    /** @param {number} sign */
    const rollerSet = (sign) => [-0.3, 0.3].flatMap((x) => {
      const z = sign * rolZ;
      const ps = [P('cylinder', [x, rolY, z], [RR, 0.14, RR], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] })];
      for (let k = 0; k < 3; k++) ps.push(P('box', [x + 0.072, rolY, z], [0.006, 0.1, 0.016], 'dark', 'graphite-alloy', { rotate: [k * 60 * DEG, 0, 0] }));
      ps.push(P('cylinder', [x, rolY, z], [0.015, 0.18, 0.015], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] }));
      return ps;
    }).concat([P('cylinder', [0, rolY, sign * rolZ], [0.012, 0.6, 0.012], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] })]);
    const rl = J('roll-l', 'The left cradle rollers turn', 'revolute', { axis: 'x', at: [0, rolY, -rolZ], min: -2000, max: 2000, home: 0, parts: rollerSet(-1) });
    const rr = J('roll-r', 'The right cradle rollers turn', 'revolute', { axis: 'x', at: [0, rolY, rolZ], min: -2000, max: 2000, home: 0, parts: rollerSet(1) });
    // The drawn-off lap: a bright tail from the coil's top running out and down to the floor skid, with a hold-down clamp.
    parts.push(P('box', [0, AY + R + 0.004, 0.2], [W, 0.004, 0.4], 'ice', 'aluminium-alloy'));
    parts.push(P('box', [0, AY + R - 0.045, 0.52], [W, 0.004, 0.26], 'ice', 'aluminium-alloy', { rotate: [0.5, 0, 0] }));
    const kk = (/** @type {number} */ at, /** @type {number} */ a) => ({ at, joints: { coil: a, 'roll-l': -a * (R / RR), 'roll-r': -a * (R / RR) } });
    return {
      label: 'Steel coil on a roller cradle',
      meaning: 'A coil of electrical sheet steel, slit into bright bands round a dark eye, lying on a yellow V-cradle whose rollers turn it as the outer lap is drawn off (after the cut-out steel-coil).',
      labelHeight: 1.45,
      parts,
      rig: {
        joints: [coil, rl, rr],
        actions: {
          run: { label: 'Turns as its lap is drawn off, and back', seconds: 6, ease: 'smooth', keys: [kk(0, 0), kk(0.45, 55), kk(0.55, 55), kk(1, 0)] },
        },
      },
    };
  }

  /** A steel rolling rack on four wheels holding a row of slotted stator lamination cores standing on edge. */
  function statorCoreCart() {
    const AY = 0.74, R = 0.5, N = 9, STEP = 0.21, parts = [];
    const X0 = -((N - 1) * STEP) / 2, LEN = 2.1;
    const S = (/** @type {string} */ mesh, /** @type {number[]} */ at, /** @type {number[]} */ size, /** @type {Record<string, any>} */ o = {}) => P(mesh, at, size, mix('slate', 'metal', 0.4), 'powder-coat', o);
    const body = [];
    // Rack: bottom rails with cradle rails, cross frames, uprights, top rails.
    for (const z of [-0.32, 0.32]) {
      body.push(S('box', [0, 0.25, z], [LEN, 0.07, 0.07]));
      body.push(S('box', [0, 0.3, z * 0.85], [LEN - 0.1, 0.03, 0.05]));
    }
    for (const x of [-LEN / 2 + 0.05, -0.35, 0.35, LEN / 2 - 0.05]) {
      body.push(S('box', [x, 0.25, 0], [0.06, 0.07, 0.64]));
      for (const z of [-0.36, 0.36]) body.push(S('box', [x, 0.6, z], [0.04, 0.7, 0.04]));
    }
    for (const z of [-0.36, 0.36]) {
      body.push(S('box', [0, 0.92, z], [LEN, 0.04, 0.04]));
      body.push(S('box', [0, 0.62, z], [LEN, 0.03, 0.03]));
    }
    body.push(S('box', [-LEN / 2 + 0.05, 0.92, 0], [0.04, 0.04, 0.72]));
    body.push(S('box', [LEN / 2 - 0.05, 0.92, 0], [0.04, 0.04, 0.72]));
    // Push handle at the +x end.
    body.push(S('box', [LEN / 2 + 0.07, 0.75, 0], [0.03, 0.03, 0.6]));
    body.push(S('box', [LEN / 2 + 0.035, 0.7, -0.3], [0.07, 0.03, 0.03], { repeat: { count: 2, step: [0, 0, 0.6] } }));
    // The cores: a barrel each with a seam, the last with its face of bolt holes, teeth and bore.
    for (let i = 0; i < N; i++) {
      const x = X0 + i * STEP;
      body.push(P('cylinder', [x, AY, 0], [R, 0.17, R], 'metal', 'electrical-steel', { rotate: [0, 0, QUARTER] }));
      body.push(P('cylinder', [x + 0.095, AY, 0], [R - 0.01, 0.025, R - 0.01], 'dark', 'graphite-alloy', { rotate: [0, 0, QUARTER] }));
    }
    const xf = X0 + (N - 1) * STEP + 0.0875;
    body.push(P('cylinder', [xf + 0.004, AY, 0], [R, 0.008, R], 'slate', 'graphite-alloy', { rotate: [0, 0, QUARTER] }));
    body.push(P('cylinder', [xf + 0.009, AY, 0], [0.37, 0.006, 0.37], 'dark', 'gasket', { rotate: [0, 0, QUARTER] }));
    for (let k = 0; k < 48; k++) {
      const t = (k / 48) * 2 * Math.PI;
      body.push(P('box', [xf + 0.014, AY + 0.4 * Math.cos(t), 0.4 * Math.sin(t)], [0.008, 0.06, 0.028], 'metal', 'electrical-steel', { rotate: [t, 0, 0] }));
      if (k % 2 === 0) body.push(P('cylinder', [xf + 0.01, AY + 0.46 * Math.cos(t), 0.46 * Math.sin(t)], [0.012, 0.008, 0.012], 'dark', 'gasket', { rotate: [0, 0, QUARTER] }));
    }
    body.push(P('box', [xf + 0.016, AY, 0], [0.006, 0.06, 0.06], 'dark', 'gasket'));
    // Wheels: a pair on each axle line, with a fork, hub and spokes so the turning reads.
    const WR = 0.11, wy = WR;
    /** @param {number} x */
    const axle = (x) => {
      const ps = [P('cylinder', [x, wy, 0], [0.02, 0.8, 0.02], 'metal', 'machined-steel', { rotate: [QUARTER, 0, 0] })];
      for (const z of [-0.38, 0.38]) {
        ps.push(P('cylinder', [x, wy, z], [WR, 0.05, WR], 'dark', 'gasket', { rotate: [QUARTER, 0, 0] }));
        ps.push(P('cylinder', [x, wy, z + Math.sign(z) * 0.026], [WR - 0.02, 0.008, WR - 0.02], 'metal', 'machined-steel', { rotate: [QUARTER, 0, 0] }));
        ps.push(P('box', [x, wy, z + Math.sign(z) * 0.032], [0.02, 0.17, 0.006], 'dark', 'graphite-alloy'));
        ps.push(P('box', [x, wy, z + Math.sign(z) * 0.032], [0.17, 0.02, 0.006], 'dark', 'graphite-alloy'));
      }
      return ps;
    };
    for (const x of [-0.85, 0.85]) for (const z of [-0.4, 0.4]) {
      body.push(S('box', [x, 0.19, z], [0.1, 0.06, 0.04]));
      body.push(S('box', [x - 0.0, 0.14, z - Math.sign(z) * 0.0], [0.09, 0.08, 0.008]));
    }
    const wheelsA = J('wheels-a', 'The rear wheels turn', 'revolute', { parent: 'roll', axis: 'z', at: [-0.85, wy, 0], min: -3000, max: 3000, home: 0, parts: axle(-0.85) });
    const wheelsB = J('wheels-b', 'The front wheels turn', 'revolute', { parent: 'roll', axis: 'z', at: [0.85, wy, 0], min: -3000, max: 3000, home: 0, parts: axle(0.85) });
    const roll = J('roll', 'The cart rolls on its wheels', 'prismatic', { axis: 'x', at: [0, 0.5, 0], min: -0.8, max: 0.8, home: 0, parts: body });
    const d = 0.7, deg = (d / WR) / DEG;
    const kk = (/** @type {number} */ at, /** @type {number} */ f) => ({ at, joints: { roll: d * f, 'wheels-a': -deg * f, 'wheels-b': -deg * f } });
    return {
      label: 'Stator core cart',
      meaning: 'A steel rolling rack holding a row of slotted stator lamination cores standing on edge, on four wheels (after the cut-out stator-core-cart).',
      labelHeight: 1.3,
      parts: [P('box', [0, 0.006, 0.38], [3.4, 0.012, 0.14], 'slate', 'graphite-alloy', { repeat: { count: 2, step: [0, 0, -0.76] } })],
      rig: {
        joints: [roll, wheelsA, wheelsB],
        actions: { run: { label: 'Rolls forward a short way and back', seconds: 6, ease: 'smooth', keys: [kk(0, 0), kk(0.45, 1), kk(0.55, 1), kk(1, 0)] } },
      },
    };
  }

  T['mw-stator-stand'] = statorStand();
  T['mw-parts-cart'] = partsCart();
  T['mw-wire-reel'] = wireReel();
  T['mw-steel-coil'] = steelCoil();
  T['mw-stator-core-cart'] = statorCoreCart();
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// The night shift's people (after the cut-outs winding-technician, rotor-rigger and thermal-technician), on the walking engineer's body plan (data/objects/approval-studio.json), each with run, walk, talk and point.
{
  const PI = Math.PI;
  const NAVY = mix('blue', 'dark', 0.78), TAPE = mix('gold', 'white', 0.55), SKIN = mix('gold', 'slate', 0.35), BOOT = mix('dark', 'slate', 0.2);
  const GLOVE = mix('white', 'ice', 0.15);

  /**
   * Where the front of an ellipsoid stands (z) at an offset dx, dy from its centre: the place to set a pocket, a button or a badge on a torso.
   * @param {number[]} c centre @param {number[]} r radii @param {number} dx @param {number} dy
   */
  const peopleSurf = (c, r, dx, dy) => c[2] + r[2] * Math.sqrt(Math.max(0.02, 1 - (dx / r[0]) ** 2 - (dy / r[1]) ** 2));

  /**
   * A gloved hand at a wrist hanging down: cuff, palm, four fingers and a thumb, or a fist closed round a grip that runs up and down through it.
   * @param {number} x @param {number} wy wrist height @param {number} s side (+1 left, -1 right) @param {any} glove colour @param {string} finish
   * @param {boolean} fist @param {number} [scale]
   */
  function peopleHand(x, wy, s, glove, finish, fist, scale = 1) {
    const parts = [];
    const u = scale;
    parts.push(P('cylinder', [x, wy + 0.012, 0], [0.047 * u, 0.04, 0.047 * u], NAVY, 'workwear-navy'));
    parts.push(P('cylinder', [x, wy - 0.012, 0], [0.043 * u, 0.03, 0.043 * u], glove, finish));
    parts.push(P('box', [x, wy - 0.058 * u, 0], [0.082 * u, 0.075 * u, 0.04 * u], glove, finish));
    parts.push(P('sphere', [x, wy - 0.095 * u, 0.002], [0.044 * u, 0.034 * u, 0.024 * u], glove, finish));
    if (fist) {
      for (let i = 0; i < 4; i++) {
        parts.push(P('cylinder', [x, wy - 0.075 * u - i * 0.0185 * u, 0.043 * u], [0.0165 * u, 0.078 * u, 0.0165 * u], glove, finish, { rotate: [0, 0, QUARTER] }));
      }
      parts.push(P('cylinder', [x, wy - 0.055 * u, 0.02], [0.019 * u, 0.045 * u, 0.019 * u], glove, finish, { rotate: [0, 0, QUARTER] }));
    } else {
      parts.push(P('box', [x - 0.0263 * u, wy - 0.158 * u, 0.007 * u], [0.0165 * u, 0.078 * u, 0.026 * u], glove, finish, { rotate: [-0.14, 0, 0], repeat: { count: 4, step: [0.0175 * u, 0, 0] } }));
      parts.push(rod([x - s * 0.04 * u, wy - 0.045 * u, 0.012], [x - s * 0.05 * u, wy - 0.105 * u, 0.034 * u], 0.0125 * u, glove, finish));
    }
    return parts;
  }

  /**
   * The common body plan: two legs, a body, a head with a mouth and two arms with forearms, every part in navy workwear, skin and boots; `o` carries the
   * build (height, widths), the walk of the details and what each wears; returns the joints with their part lists open for the maker to add to.
   * @param {{H:number, hw:number, sw:number, thR:number, shR:number, hipRx:number, hipRz:number, waistRx:number, waistRz:number, chestRx:number, chestRz:number,
   *   headFwd:number, headScale:number, legBands?:boolean, sleeveBands?:boolean, kneePads?:boolean, cargo?:boolean, fistRight?:boolean, gloves:string, glove:any,
   *   bootShade?:number}} o
   */
  function peopleFigure(o) {
    const k = o.H / 1.65, Y = (/** @type {number} */ v) => v * k;
    const hipY = Y(0.865), kneeY = Y(0.47), ankleY = Y(0.12), shY = Y(1.267), neckY = Y(1.4);
    const hc = neckY + 0.112 * o.headScale + 0.004, hs = o.headScale;
    const ua = Y(0.29), fa = Y(0.26), elbowY = shY - ua, wristY = elbowY - fa;
    /** @type {Record<string, any>} */
    const f = { k, Y, hipY, shY, neckY, hc, hs, ua, fa, elbowY, wristY, o };
    const interp = (/** @type {number} */ y, /** @type {number} */ y0, /** @type {number} */ r0, /** @type {number} */ y1, /** @type {number} */ r1) => r0 + ((y - y0) / (y1 - y0)) * (r1 - r0);

    for (const [id, label, s] of /** @type {const} */ ([['left-leg', 'Left leg', 1], ['right-leg', 'Right leg', -1]])) {
      const x = s * o.hw, parts = [];
      const thTop = o.thR, thLow = o.thR * 0.74, shTop = o.shR * 1.1, shLow = o.shR * 0.82;
      parts.push(P('cone', [x, (hipY + kneeY) / 2, 0], [thTop, hipY - kneeY, thTop * 0.94], NAVY, 'workwear-navy', { rotate: [PI, 0, 0], taper: thLow / thTop }));
      parts.push(P('sphere', [x, kneeY, 0.004], [thLow * 1.04, thLow * 1.02, thLow * 1.0], NAVY, 'workwear-navy'));
      parts.push(P('cone', [x, (kneeY + ankleY) / 2, 0], [shTop, kneeY - ankleY, shTop * 0.95], NAVY, 'workwear-navy', { rotate: [PI, 0, 0], taper: shLow / shTop }));
      parts.push(P('cylinder', [x, ankleY + 0.02, 0.002], [shLow + 0.012, 0.05, shLow + 0.014], NAVY, 'workwear-navy'));
      // seams down the outside and inside of the leg
      parts.push(P('box', [x + s * (thTop * 0.93), (hipY + kneeY) / 2, 0], [0.004, hipY - kneeY, 0.01], mix('blue', 'dark', 0.9), 'matte'));
      // boots: shaft, foot, toe cap, sole, heel, laces
      parts.push(P('cylinder', [x, 0.075, 0], [shLow + 0.003, 0.12, shLow + 0.009], BOOT, 'boot-leather'));
      parts.push(P('box', [x, 0.036, 0.05], [0.094, 0.06, 0.2], BOOT, 'boot-leather'));
      parts.push(P('sphere', [x, 0.034, 0.145], [0.05, 0.032, 0.056], BOOT, 'boot-leather'));
      parts.push(P('box', [x, 0.012, 0.04], [0.1, 0.026, 0.285], 'dark', 'gasket'));
      parts.push(P('box', [x, 0.018, -0.07], [0.098, 0.036, 0.04], 'dark', 'gasket'));
      parts.push(P('box', [x, 0.07, 0.095], [0.05, 0.006, 0.012], 'metal', 'machined-steel', { repeat: { count: 3, step: [0, 0.018, -0.02] } }));
      if (o.legBands) {
        parts.push(P('cylinder', [x, Y(0.64), 0], [interp(Y(0.64), hipY, thTop, kneeY, thLow) + 0.004, 0.05, (interp(Y(0.64), hipY, thTop, kneeY, thLow) + 0.004) * 0.94], TAPE, 'reflective-tape'));
        parts.push(P('cylinder', [x, Y(0.27), 0], [interp(Y(0.27), kneeY, shTop, ankleY, shLow) + 0.004, 0.05, (interp(Y(0.27), kneeY, shTop, ankleY, shLow) + 0.004) * 0.95], TAPE, 'reflective-tape'));
      }
      if (o.kneePads) {
        parts.push(P('box', [x, kneeY + 0.01, thLow * 0.98], [0.1, 0.13, 0.04], mix('dark', 'slate', 0.2), 'matte'));
        parts.push(P('box', [x, kneeY + 0.01, thLow * 0.98 + 0.021], [0.075, 0.1, 0.006], mix('dark', 'slate', 0.5), 'matte'));
        parts.push(P('box', [x, kneeY + 0.075, thLow * 0.96], [0.1, 0.012, 0.03], 'dark', 'matte'));
      }
      if (o.cargo && s === 1) {
        parts.push(P('box', [x + s * (thTop * 0.78), Y(0.68), 0.01], [0.03, 0.15, 0.13], NAVY, 'workwear-navy'));
        parts.push(P('box', [x + s * (thTop * 0.78 + 0.018), Y(0.745), 0.01], [0.01, 0.045, 0.135], mix('blue', 'dark', 0.85), 'workwear-navy'));
        parts.push(P('cylinder', [x + s * (thTop * 0.78 + 0.02), Y(0.725), 0.01], [0.009, 0.006, 0.009], 'metal', 'machined-steel', { rotate: [0, 0, QUARTER] }));
      }
      f[id] = J(id, label, 'revolute', { axis: '-x', at: [x, hipY, 0], min: -30, max: 30, home: 0, parts });
    }

    // body
    {
      const parts = [], c = [0, Y(1.12), 0], r = [o.chestRx, Y(0.25), o.chestRz];
      f.chestC = c; f.chestR = r;
      parts.push(P('sphere', [0, Y(0.955), 0], [o.hipRx, Y(0.105), o.hipRz], NAVY, 'workwear-navy'));
      parts.push(P('cylinder', [0, Y(1.02), 0], [o.waistRx, Y(0.12), o.waistRz], NAVY, 'workwear-navy'));
      parts.push(P('sphere', c, r, NAVY, 'workwear-navy'));
      parts.push(P('sphere', [0, Y(1.275), -0.004], [o.sw + 0.04, Y(0.1), o.chestRz - 0.012], NAVY, 'workwear-navy'));
      parts.push(P('cylinder', [0, Y(0.985), 0], [o.hipRx * 0.99, 0.036, o.hipRz * 0.99], BOOT, 'boot-leather'));
      parts.push(P('cylinder', [0, neckY - 0.015, 0], [0.052, Y(0.125), 0.052], SKIN, 'skin'));
      parts.push(P('cylinder', [0, Y(1.345), 0], [0.075, 0.05, 0.07], NAVY, 'workwear-navy'));
      // zip down the front: segments that follow the surface
      for (let i = 0; i < 9; i++) {
        const dy = -0.2 * k + i * 0.045 * k;
        parts.push(P('box', [0, c[1] + dy, peopleSurf(c, r, 0, dy) + 0.002], [0.009, 0.034, 0.008], 'metal', 'machined-steel'));
      }
      f.body = J('body', 'Torso', 'revolute', { axis: '-x', at: [0, Y(0.9), 0], min: -30, max: 30, home: 0, parts });
    }
    // head and mouth
    f.head = J('head', 'Head', 'revolute', { axis: 'x', at: [0, neckY, o.headFwd], min: -35, max: 40, parent: 'body', home: 0, parts: [] });
    f.mouth = J('mouth', 'Mouth', 'prismatic', { axis: '-y', at: [0, hc - 0.062 * hs, 0.1 * hs + 0.003], min: 0, max: 0.015, parent: 'head', home: 0, parts: [
      P('box', [0, hc - 0.062 * hs, 0.1 * hs + 0.005], [0.04 * hs, 0.01, 0.012], mix('stop', 'dark', 0.6), 'matte'),
    ] });
    // arms
    for (const [id, label, fid, flabel, s] of /** @type {const} */ ([['left-arm', 'Left arm', 'left-forearm', 'Left forearm', 1], ['right-arm', 'Right arm', 'right-forearm', 'Right forearm', -1]])) {
      const x = s * o.sw, arm = [], fore = [];
      arm.push(P('sphere', [x, shY, 0], [0.066, 0.07, 0.066], NAVY, 'workwear-navy'));
      arm.push(P('cylinder', [x, shY - ua / 2 - 0.01, 0], [0.056, ua, 0.056], NAVY, 'workwear-navy'));
      arm.push(P('sphere', [x, elbowY, 0], [0.054, 0.05, 0.054], NAVY, 'workwear-navy'));
      arm.push(P('box', [x - s * 0.056, shY - 0.03, 0], [0.006, 0.07, 0.03], mix('blue', 'dark', 0.9), 'matte'));
      if (o.sleeveBands) {
        arm.push(P('cylinder', [x, shY - ua * 0.52, 0], [0.059, 0.05, 0.059], TAPE, 'reflective-tape'));
      }
      fore.push(P('cone', [x, (elbowY + wristY) / 2 + 0.015, 0], [0.052, fa - 0.03, 0.052], NAVY, 'workwear-navy', { rotate: [PI, 0, 0], taper: 0.8 }));
      if (o.sleeveBands) fore.push(P('cylinder', [x, wristY + 0.1 * k, 0], [0.047, 0.04, 0.047], TAPE, 'reflective-tape'));
      f[id] = J(id, label, 'revolute', { axis: '-x', at: [x, shY, 0], min: -20, max: 180, parent: 'body', home: 0, parts: arm });
      f[fid] = J(fid, flabel, 'revolute', { axis: '-x', at: [x, elbowY, 0], min: -5, max: 150, parent: id, home: 0, parts: fore });
    }
    const hand = (/** @type {number} */ s, /** @type {boolean} */ fist) => peopleHand(s * o.sw, wristY, s, o.glove, o.gloves, fist);
    f['left-forearm'].parts.push(...hand(1, false));
    if (!o.fistRight) f['right-forearm'].parts.push(...hand(-1, false));
    return f;
  }

  /**
   * The head of a figure: skull, jaw, ears, nose, eyes, brows and then what it wears: hair, a cap, glasses, a beard.
   * @param {Record<string, any>} f @param {{glasses:'safety'|'rect'|'round', cap?:'ball'|'flat', hair?:'bun', beard?:number, brow?:any, cove?:any}} w
   */
  function peopleHead(f, w) {
    const hc = f.hc, s = f.hs, parts = f.head.parts, C = [0, hc, 0.005], R = [0.092 * s, 0.112 * s, 0.1 * s];
    const zf = (/** @type {number} */ x, /** @type {number} */ y) => peopleSurf(C, R, x, y);
    parts.push(P('sphere', C, R, SKIN, 'skin'));
    parts.push(P('sphere', [0, hc - 0.07 * s, 0.02], [0.075 * s, 0.066 * s, 0.082 * s], SKIN, 'skin'));
    parts.push(P('sphere', [0.092 * s, hc - 0.005, 0], [0.012, 0.026, 0.018], SKIN, 'skin', { repeat: { count: 2, step: [-0.184 * s, 0, 0] } }));
    parts.push(P('sphere', [0, hc - 0.016 * s, zf(0, -0.016 * s) + 0.008], [0.014, 0.024, 0.02], SKIN, 'skin'));
    parts.push(P('sphere', [0, hc - 0.032 * s, zf(0, -0.03 * s) + 0.014], [0.013, 0.01, 0.012], SKIN, 'skin'));
    parts.push(P('sphere', [-0.036 * s, hc + 0.018 * s, zf(0.036 * s, 0.018 * s) - 0.004], [0.011, 0.009, 0.006], 'dark', 'gloss', { repeat: { count: 2, step: [0.072 * s, 0, 0] } }));
    const brow = w.brow || mix('dark', 'gold', 0.2);
    parts.push(P('box', [-0.036 * s, hc + 0.05 * s, zf(0.036 * s, 0.05 * s) + 0.003], [0.042 * s, 0.008, 0.01], brow, 'matte', { repeat: { count: 2, step: [0.072 * s, 0, 0] } }));
    // glasses
    const gz = zf(0.036 * s, 0.018 * s) + 0.004, gy = hc + 0.018 * s;
    if (w.glasses === 'safety') {
      parts.push(P('box', [0, gy, gz + 0.002], [0.15, 0.04, 0.008], mix('ice', 'dark', 0.7), 'tinted-glass'));
      parts.push(P('box', [0.085, gy, gz - 0.026], [0.006, 0.038, 0.05], mix('ice', 'dark', 0.7), 'tinted-glass', { rotate: [0, 1.2, 0], repeat: { count: 2, step: [-0.17, 0, 0] } }));
      parts.push(P('box', [0, gy + 0.023, gz + 0.004], [0.158, 0.008, 0.011], mix('dark', 'slate', 0.3), 'bezel'));
      parts.push(P('box', [0, gy - 0.022, gz + 0.004], [0.14, 0.005, 0.01], mix('dark', 'slate', 0.3), 'bezel'));
      parts.push(P('box', [0, gy + 0.004, gz + 0.004], [0.012, 0.03, 0.01], mix('dark', 'slate', 0.3), 'bezel'));
      parts.push(P('box', [0.091 * s, gy + 0.008, 0.04], [0.007, 0.012, 0.1], mix('dark', 'slate', 0.3), 'bezel', { repeat: { count: 2, step: [-0.182 * s, 0, 0] } }));
    } else if (w.glasses === 'rect') {
      parts.push(P('box', [-0.036 * s, gy, gz + 0.003], [0.05, 0.036, 0.008], mix('ice', 'dark', 0.75), 'tinted-glass', { repeat: { count: 2, step: [0.072 * s, 0, 0] } }));
      for (const [dx, dy, sx, sy] of [[0, 0.021, 0.06, 0.006], [0, -0.021, 0.06, 0.006], [-0.027, 0, 0.006, 0.042], [0.027, 0, 0.006, 0.042]]) {
        parts.push(P('box', [-0.036 * s + dx, gy + dy, gz + 0.004], [sx, sy, 0.01], 'dark', 'bezel', { repeat: { count: 2, step: [0.072 * s, 0, 0] } }));
      }
      parts.push(P('box', [0, gy + 0.008, gz + 0.004], [0.022, 0.006, 0.01], 'dark', 'bezel'));
      parts.push(P('box', [0.091 * s, gy + 0.008, 0.04], [0.006, 0.006, 0.1], 'dark', 'bezel', { repeat: { count: 2, step: [-0.182 * s, 0, 0] } }));
    } else {
      parts.push(P('cylinder', [-0.036 * s, gy, gz + 0.001], [0.03, 0.006, 0.03], mix('gold', 'dark', 0.5), 'bezel', { rotate: [QUARTER, 0, 0], repeat: { count: 2, step: [0.072 * s, 0, 0] } }));
      parts.push(P('cylinder', [-0.036 * s, gy, gz + 0.005], [0.025, 0.008, 0.025], mix('ice', 'dark', 0.75), 'tinted-glass', { rotate: [QUARTER, 0, 0], repeat: { count: 2, step: [0.072 * s, 0, 0] } }));
      parts.push(P('box', [0, gy + 0.008, gz + 0.003], [0.024, 0.005, 0.008], mix('gold', 'dark', 0.5), 'bezel'));
      parts.push(P('box', [0.091 * s, gy + 0.008, 0.04], [0.005, 0.005, 0.1], mix('gold', 'dark', 0.5), 'bezel', { repeat: { count: 2, step: [-0.182 * s, 0, 0] } }));
    }
    // beard
    if (w.beard) {
      const b = w.beard, bc = mix('dark', 'slate', 0.15);
      parts.push(P('sphere', [0, hc - 0.07 * s - 0.004 * b, 0.03], [0.082 * s, 0.05 * s + 0.018 * b, 0.07 * s], bc, 'matte'));
      parts.push(P('box', [0.085 * s, hc - 0.03 * s, 0.01], [0.012, 0.06 * s, 0.045], bc, 'matte', { repeat: { count: 2, step: [-0.17 * s, 0, 0] } }));
      parts.push(P('box', [0, hc - 0.045 * s, 0.1 * s + 0.002], [0.062 * s, 0.014, 0.022], bc, 'matte'));
    }
    // hair or cap
    if (w.hair === 'bun') {
      const hr = mix('dark', 'gold', 0.18);
      parts.push(P('sphere', [0, hc + 0.012, -0.026], [0.097, 0.11, 0.096], hr, 'matte'));
      parts.push(P('sphere', [0, hc + 0.085, 0.03], [0.09, 0.045, 0.07], hr, 'matte'));
      parts.push(P('sphere', [0, hc + 0.078, -0.118], [0.05, 0.046, 0.05], hr, 'matte'));
      parts.push(P('cylinder', [0, hc + 0.058, -0.1], [0.032, 0.012, 0.032], 'accent', 'gloss', { rotate: [1.0, 0, 0] }));
    } else if (w.cap === 'ball') {
      const cc = mix('dark', 'blue', 0.28);
      parts.push(P('sphere', [0, hc + 0.05, -0.005], [0.099, 0.084, 0.109], cc, 'matte'));
      parts.push(P('sphere', [0, hc + 0.132, -0.005], [0.011, 0.007, 0.011], cc, 'matte'));
      parts.push(P('box', [0.045, hc + 0.045, 0.118], [0.09, 0.009, 0.09], cc, 'matte', { rotate: [0.13, -0.32, 0], repeat: { count: 2, step: [-0.09, 0, 0] } }));
      parts.push(P('box', [0, hc + 0.025, -0.1], [0.06, 0.024, 0.012], mix('dark', 'slate', 0.4), 'matte'));
      parts.push(P('box', [0, hc + 0.075, 0.092], [0.05, 0.034, 0.006], mix('slate', 'dark', 0.5), 'matte', { rotate: [-0.5, 0, 0] }));
      parts.push(P('box', [0, hc + 0.085, 0.0], [0.003, 0.002, 0.2], mix('dark', 'slate', 0.5), 'matte', { rotate: [0, 0, 0] }));
    } else if (w.cap === 'flat') {
      const cc = mix('dark', 'slate', 0.2);
      parts.push(P('sphere', [0, hc + 0.07, 0.004], [0.108, 0.05, 0.118], cc, 'matte'));
      parts.push(P('cylinder', [0, hc + 0.04, 0.0], [0.097, 0.03, 0.105], cc, 'matte'));
      parts.push(P('box', [0, hc + 0.056, 0.112], [0.112, 0.008, 0.052], cc, 'matte', { rotate: [0.12, 0, 0] }));
      parts.push(P('sphere', [0, hc + 0.12, 0.004], [0.011, 0.007, 0.011], cc, 'matte'));
    }
  }

  /**
   * The actions every person has beside `run`: walk, talk and point, on the joints of the body plan (`carry`: the right arm holds something and keeps still).
   * @param {boolean} carry
   */
  function peopleActions(carry) {
    return {
      walk: { label: 'Walk', seconds: 1.2, ease: 'smooth', keys: [
        { at: 0, joints: { 'left-leg': 22, 'right-leg': -22, 'left-arm': -12, 'right-arm': carry ? 8 : 12, 'left-forearm': 6, 'right-forearm': carry ? 0 : 14 } },
        { at: 0.25, joints: { 'left-leg': 0, 'right-leg': 0, 'left-arm': 0, 'right-arm': carry ? 8 : 0, 'left-forearm': 12 } },
        { at: 0.5, joints: { 'left-leg': -22, 'right-leg': 22, 'left-arm': 12, 'right-arm': carry ? 8 : -12, 'left-forearm': 14, 'right-forearm': carry ? 0 : 6 } },
        { at: 0.75, joints: { 'left-leg': 0, 'right-leg': 0, 'left-arm': 0, 'right-arm': carry ? 8 : 0, 'right-forearm': carry ? 0 : 12 } },
        { at: 1, joints: { 'left-leg': 22, 'right-leg': -22, 'left-arm': -12, 'right-arm': carry ? 8 : 12, 'left-forearm': 6, 'right-forearm': carry ? 0 : 14 } },
      ] },
      talk: { label: 'Speak', seconds: 2.4, ease: 'smooth', keys: [
        { at: 0, joints: { mouth: 0, head: 0, 'left-arm': 0, 'left-forearm': 0 } },
        { at: 0.1, joints: { mouth: 0.014, head: 3 } }, { at: 0.2, joints: { mouth: 0.004 } },
        { at: 0.3, joints: { mouth: 0.013, head: -2, 'left-arm': 18, 'left-forearm': 40 } }, { at: 0.4, joints: { mouth: 0.003 } },
        { at: 0.5, joints: { mouth: 0.015, head: 4 } }, { at: 0.6, joints: { mouth: 0.004, 'left-arm': 14, 'left-forearm': 55 } },
        { at: 0.7, joints: { mouth: 0.012, head: -1 } }, { at: 0.8, joints: { mouth: 0.003 } },
        { at: 0.9, joints: { mouth: 0.013, head: 2 } },
        { at: 1, joints: { mouth: 0, head: 0, 'left-arm': 0, 'left-forearm': 0 } },
      ] },
      point: { label: 'Point ahead', seconds: 3, ease: 'smooth', keys: [
        { at: 0, joints: { body: 0, head: 0, 'left-arm': 0, 'left-forearm': 0 } },
        { at: 0.25, joints: { body: -3, head: 4, 'left-arm': 82, 'left-forearm': 8 } },
        { at: 0.75, joints: { body: -3, head: 4, 'left-arm': 82, 'left-forearm': 8 } },
        { at: 1, joints: { body: 0, head: 0, 'left-arm': 0, 'left-forearm': 0 } },
      ] },
    };
  }

  /** The winding technician: a woman in navy coveralls with a reflective chest band, safety glasses and a bun, white gloves, a lacing tool in her hand. */
  function peopleWindingTechnician() {
    const f = peopleFigure({ H: 1.68, hw: 0.082, sw: 0.185, thR: 0.07, shR: 0.05, hipRx: 0.152, hipRz: 0.098, waistRx: 0.128, waistRz: 0.088, chestRx: 0.165, chestRz: 0.1,
      headFwd: 0.012, headScale: 0.95, gloves: 'work-glove', glove: GLOVE, fistRight: true });
    const { Y, chestC, chestR, wristY, o } = f, hs = f.hs;
    peopleHead(f, { glasses: 'safety', hair: 'bun' });
    const body = f.body.parts;
    // reflective band round the chest, and a second thin one at the waist
    body.push(P('cylinder', [0, chestC[1] + 0.02, 0], [chestR[0] + 0.006, 0.045, chestR[2] + 0.006], TAPE, 'reflective-tape'));
    body.push(P('cylinder', [0, Y(1.02) + 0.0, 0], [o.waistRx + 0.004, 0.022, o.waistRz + 0.004], TAPE, 'reflective-tape'));
    // chest pocket with a pen, a badge on a clip, a tool pouch on the belt, a sleeve cuff roll
    const pk = (/** @type {number} */ dx, /** @type {number} */ dy) => peopleSurf(chestC, chestR, dx, dy);
    body.push(P('box', [0.075, chestC[1] + 0.1, pk(0.075, 0.1) + 0.003], [0.075, 0.07, 0.012], NAVY, 'workwear-navy'));
    body.push(P('box', [0.075, chestC[1] + 0.128, pk(0.075, 0.12) + 0.006], [0.075, 0.012, 0.012], mix('blue', 'dark', 0.9), 'workwear-navy'));
    body.push(P('box', [0.09, chestC[1] + 0.12, pk(0.09, 0.12) + 0.012], [0.006, 0.05, 0.006], 'accent', 'gloss'));
    body.push(P('box', [-0.07, chestC[1] + 0.07, pk(-0.07, 0.07) + 0.004], [0.052, 0.07, 0.006], 'white', 'ceramic-white'));
    body.push(P('box', [-0.07, chestC[1] + 0.09, pk(-0.07, 0.09) + 0.008], [0.04, 0.024, 0.004], 'blue', 'gloss'));
    body.push(P('box', [-0.2, Y(0.93), 0.0], [0.07, 0.15, 0.13], BOOT, 'boot-leather'));
    body.push(P('box', [-0.2, Y(0.995), 0.0], [0.074, 0.02, 0.135], mix('dark', 'slate', 0.3), 'boot-leather'));
    body.push(P('cylinder', [-0.208, Y(1.03), 0.02], [0.012, 0.09, 0.012], 'metal', 'machined-steel'));
    body.push(P('cylinder', [-0.19, Y(1.03), 0.045], [0.011, 0.11, 0.011], 'gold', 'gloss'));
    // the lacing tool in her right hand: a handle through the fist and a long needle with a hook, pointing down at home (forward when she reaches in)
    const x = -o.sw, ft = f['right-forearm'].parts;
    ft.push(...peopleHand(x, wristY, -1, GLOVE, 'work-glove', true));
    ft.push(P('cylinder', [x, wristY - 0.075, 0.0], [0.0215, 0.12, 0.0215], 'gold', 'gloss'));
    ft.push(P('cylinder', [x, wristY - 0.145, 0.0], [0.024, 0.012, 0.024], 'metal', 'machined-steel'));
    ft.push(P('cylinder', [x, wristY - 0.265, 0.0], [0.005, 0.24, 0.005], 'metal', 'machined-steel'));
    ft.push(P('box', [x, wristY - 0.4, 0.007], [0.004, 0.02, 0.012], 'metal', 'machined-steel', { rotate: [0.6, 0, 0] }));
    ft.push(rod([x, wristY - 0.382, 0.0], [x, wristY - 0.395, 0.016], 0.004, 'metal', 'machined-steel'));
    // a length of white lacing cord trailing from the tool hand
    ft.push(P('sphere', [x - 0.03, wristY - 0.2, 0.01], [0.012, 0.012, 0.012], 'white', 'gasket', { repeat: { count: 6, step: [-0.0, -0.045, 0.0] } }));

    // her run: reaches in with both hands and laces a coil, head following, then stands back
    /** @type {any[]} */
    const keys = [{ at: 0, joints: { body: 0, head: 0, 'left-arm': 0, 'right-arm': 0, 'left-forearm': 0, 'right-forearm': 0, 'left-leg': 0, 'right-leg': 0 } },
      { at: 0.18, joints: { body: -9, head: 10, 'left-arm': 52, 'right-arm': 56, 'left-forearm': 44, 'right-forearm': 52, 'left-leg': 7, 'right-leg': -5 } }];
    for (let i = 0; i < 8; i++) {
      const a = i % 2 === 0;
      keys.push({ at: Number((0.26 + i * 0.07).toFixed(3)), joints: {
        'right-forearm': a ? 40 : 56, 'right-arm': a ? 60 : 54, 'left-forearm': a ? 50 : 40, 'left-arm': a ? 50 : 56, head: a ? 12 : 8, body: a ? -10 : -8,
      } });
    }
    keys.push({ at: 0.9, joints: { body: -2, head: 2, 'left-arm': 14, 'right-arm': 14, 'left-forearm': 12, 'right-forearm': 14, 'left-leg': -6, 'right-leg': 5 } });
    keys.push({ at: 1, joints: { body: 0, head: 0, 'left-arm': 0, 'right-arm': 0, 'left-forearm': 0, 'right-forearm': 0, 'left-leg': 0, 'right-leg': 0 } });
    return {
      label: 'Winding technician',
      meaning: 'A woman in navy coveralls with a reflective chest band, safety glasses and a bun, in white gloves, lacing a coil with a hand tool (after the cut-out winding-technician).',
      labelHeight: 1.68 + 0.14,
      parts: peopleRoot(f),
      rig: { joints: jointsOf(f), actions: { run: { label: 'Laces a coil, then stands back', seconds: 6, ease: 'smooth', keys }, ...peopleActions(false) } },
    };
  }

  /**
   * What stands at the foot: the hips, which the legs and the body pivot on.
   * @param {Record<string, any>} f
   */
  function peopleRoot(f) {
    return [P('sphere', [0, f.hipY + 0.01, 0], [f.o.hipRx * 0.95, 0.07, f.o.hipRz * 0.95], NAVY, 'workwear-navy')];
  }

  /**
   * The joints of a figure in the order the contract needs (each after its parent), plus any extras.
   * @param {Record<string, any>} f @param {any[]} [extra]
   */
  function jointsOf(f, extra = []) {
    return ['left-leg', 'right-leg', 'body', 'head', 'mouth', 'left-arm', 'right-arm', 'left-forearm', 'right-forearm'].map((id) => f[id]).concat(extra);
  }

  /** The rotor rigger: a stooped, broad man in a dark flat cap, round glasses, a full beard, a navy work shirt and trousers, kneepads, a tag line on his belt, white gloves. */
  function peopleRotorRigger() {
    const f = peopleFigure({ H: 1.8, hw: 0.108, sw: 0.245, thR: 0.088, shR: 0.062, hipRx: 0.2, hipRz: 0.125, waistRx: 0.195, waistRz: 0.13, chestRx: 0.232, chestRz: 0.135,
      headFwd: 0.04, headScale: 1.02, gloves: 'work-glove', glove: GLOVE, kneePads: true });
    const { Y, chestC, chestR } = f;
    peopleHead(f, { glasses: 'round', cap: 'flat', beard: 1.3 });
    const body = f.body.parts, pk = (/** @type {number} */ dx, /** @type {number} */ dy) => peopleSurf(chestC, chestR, dx, dy);
    const SHIRT = mix('blue', 'dark', 0.7);
    // shirt: open collar, a button placket, two flap pockets, a yoke seam and a heavy belt with a buckle
    body.push(P('box', [0.04, Y(1.345) + 0.03, 0.06], [0.07, 0.03, 0.012], SHIRT, 'workwear-navy', { rotate: [-0.4, 0.5, 0.2], repeat: { count: 2, step: [-0.08, 0, 0] } }));
    for (let i = 0; i < 6; i++) {
      const dy = 0.17 * f.k - i * 0.065 * f.k;
      body.push(P('cylinder', [0, chestC[1] + dy, pk(0, dy) + 0.003], [0.009, 0.005, 0.009], 'white', 'ceramic-white', { rotate: [QUARTER, 0, 0] }));
    }
    body.push(P('box', [0, chestC[1] + 0.0, pk(0, 0) + 0.0015], [0.034, 0.4, 0.004], mix('blue', 'dark', 0.9), 'workwear-navy', { rotate: [0, 0, 0] }));
    for (const sx of [0.1, -0.1]) {
      body.push(P('box', [sx, chestC[1] + 0.09, pk(sx, 0.09) + 0.004], [0.085, 0.09, 0.012], SHIRT, 'workwear-navy'));
      body.push(P('box', [sx, chestC[1] + 0.125, pk(sx, 0.125) + 0.009], [0.088, 0.03, 0.012], mix('blue', 'dark', 0.85), 'workwear-navy'));
    }
    body.push(P('box', [0.1, chestC[1] + 0.155, pk(0.1, 0.15) + 0.015], [0.006, 0.05, 0.006], 'gold', 'gloss'));
    body.push(P('box', [0, Y(1.19), -0.1], [0.34, 0.012, 0.03], mix('blue', 'dark', 0.9), 'matte'));
    body.push(P('box', [0, Y(0.985), 0.125], [0.052, 0.04, 0.01], 'metal', 'machined-steel'));
    body.push(P('box', [0, Y(0.985), 0.131], [0.03, 0.024, 0.006], 'dark', 'gasket'));
    // on the belt: a coil of tag line, a tape measure, a radio
    body.push(P('ring', [0.215, Y(0.9), 0.0], [0.07, 0.03, 0.07], mix('gold', 'dark', 0.4), 'rough-timber', { repeat: { count: 4, step: [0, 0.012, 0] } }));
    body.push(P('box', [-0.205, Y(0.935), 0.03], [0.05, 0.1, 0.07], 'dark', 'matte'));
    body.push(P('box', [-0.205, Y(0.9), 0.07], [0.04, 0.05, 0.012], 'gold', 'gloss'));
    body.push(P('cylinder', [-0.205, Y(1.0) + 0.04, 0.03], [0.006, 0.07, 0.006], 'dark', 'matte'));
    body.push(P('box', [-0.12, Y(0.9), 0.1], [0.09, 0.075, 0.05], mix('gold', 'dark', 0.2), 'gloss'));
    body.push(P('box', [-0.12, Y(0.9), 0.127], [0.07, 0.03, 0.006], 'metal', 'machined-steel'));
    // hands: broader, bare knuckles under the gloves; a cuff band on each sleeve
    for (const id of ['left-forearm', 'right-forearm']) {
      const s = id.startsWith('left') ? 1 : -1;
      f[id].parts.push(P('cylinder', [s * f.o.sw, f.wristY + 0.035, 0], [0.05, 0.016, 0.05], mix('blue', 'dark', 0.9), 'workwear-navy'));
    }
    // run: both arms up to steady a hanging load, hold while it settles, lower and step back
    const A = (/** @type {number} */ l, /** @type {number} */ r, /** @type {number} */ fl, /** @type {number} */ fr) => ({ 'left-arm': l, 'right-arm': r, 'left-forearm': fl, 'right-forearm': fr });
    const keys = [
      { at: 0, joints: { ...A(0, 0, 0, 0), body: 0, head: 0, 'left-leg': 0, 'right-leg': 0 } },
      { at: 0.1, joints: { ...A(60, 60, 40, 40), body: -4, head: -8, 'left-leg': 6, 'right-leg': -4 } },
      { at: 0.24, joints: { ...A(152, 148, 14, 16), body: -3, head: -24, 'left-leg': 0, 'right-leg': 0 } },
      { at: 0.36, joints: A(158, 154, 10, 12) },
      { at: 0.44, joints: { ...A(150, 156, 18, 8), body: -2 } },
      { at: 0.52, joints: A(156, 150, 8, 18) },
      { at: 0.6, joints: A(153, 152, 12, 12) },
      { at: 0.68, joints: { ...A(154, 152, 12, 12), head: -22, body: -3 } },
      { at: 0.82, joints: { ...A(30, 30, 20, 20), body: 0, head: -4, 'left-leg': -13, 'right-leg': 8 } },
      { at: 0.92, joints: { ...A(6, 6, 4, 4), head: 0, 'left-leg': -4, 'right-leg': 2 } },
      { at: 1, joints: { ...A(0, 0, 0, 0), body: 0, head: 0, 'left-leg': 0, 'right-leg': 0 } },
    ];
    return {
      label: 'Rotor rigger',
      meaning: 'A broad, bearded rigger in a dark cap, glasses, a navy work shirt and trousers and white gloves, reaching up to steady a rotor hanging from the crane (after the cut-out rotor-rigger).',
      labelHeight: 1.8 + 0.14,
      parts: peopleRoot(f),
      rig: { joints: jointsOf(f), actions: { run: { label: 'Steadies a load, then steps back', seconds: 6.5, ease: 'smooth', keys }, ...peopleActions(false) } },
    };
  }

  /** The thermal technician: a tall man in navy coveralls with reflective bands on sleeves and legs, a ball cap, glasses, black boots, a handheld thermal imager in his right hand. */
  function peopleThermalTechnician() {
    const f = peopleFigure({ H: 1.78, hw: 0.1, sw: 0.235, thR: 0.088, shR: 0.064, hipRx: 0.19, hipRz: 0.125, waistRx: 0.185, waistRz: 0.125, chestRx: 0.222, chestRz: 0.13,
      headFwd: 0.005, headScale: 1.0, gloves: 'work-glove', glove: GLOVE, legBands: true, sleeveBands: true, cargo: true, fistRight: true });
    const { Y, chestC, chestR, wristY, o } = f;
    peopleHead(f, { glasses: 'rect', cap: 'ball', beard: 0.6 });
    const body = f.body.parts, pk = (/** @type {number} */ dx, /** @type {number} */ dy) => peopleSurf(chestC, chestR, dx, dy);
    // coverall: yoke and chest pocket, a cinched waist with a belt, a standing collar
    body.push(P('cylinder', [0, Y(1.0), 0], [o.waistRx + 0.01, 0.06, o.waistRz + 0.01], mix('blue', 'dark', 0.85), 'workwear-navy'));
    body.push(P('box', [0, Y(1.0), o.waistRz + 0.012], [0.07, 0.04, 0.01], 'metal', 'machined-steel'));
    body.push(P('box', [0.105, chestC[1] + 0.07, pk(0.105, 0.07) + 0.004], [0.095, 0.1, 0.012], NAVY, 'workwear-navy'));
    body.push(P('box', [0.105, chestC[1] + 0.12, pk(0.105, 0.115) + 0.008], [0.1, 0.03, 0.012], mix('blue', 'dark', 0.85), 'workwear-navy'));
    body.push(P('box', [-0.1, chestC[1] + 0.07, pk(-0.1, 0.07) + 0.002], [0.003, 0.12, 0.006], mix('blue', 'dark', 0.95), 'matte'));
    body.push(P('box', [0, Y(1.345) + 0.01, 0.045], [0.05, 0.035, 0.012], NAVY, 'workwear-navy', { rotate: [-0.3, 0.55, 0.15] }));
    body.push(P('box', [0, chestC[1] - 0.1, -chestR[2] - 0.003], [0.34, 0.08, 0.006], TAPE, 'reflective-tape'));
    body.push(P('box', [0, chestC[1] + 0.12, -chestR[2] * 0.9], [0.18, 0.012, 0.01], mix('blue', 'dark', 0.9), 'matte'));

    // the imager on the right wrist: held by the pistol grip; its screen faces him (-z), its lens faces out (+z)
    const x = -o.sw, wy = wristY;
    const rf = f['right-forearm'].parts;
    /** @type {any[]} */
    const hand = [];
    hand.push(...peopleHand(x, wy, -1, GLOVE, 'work-glove', true));
    const body0 = [x, wy - 0.065 + 0.14, 0.03], YEL = mix('gold', 'warn', 0.25), IMG = mix('dark', 'slate', 0.45);
    hand.push(P('cylinder', [x, wy - 0.075, 0.0], [0.027, 0.13, 0.03], IMG, 'matte'));
    hand.push(P('box', [x, wy - 0.03, 0.036], [0.012, 0.05, 0.02], 'dark', 'matte'));
    hand.push(P('box', [x, wy + 0.0, 0.058], [0.016, 0.016, 0.026], YEL, 'gloss'));
    // main body, rubber bumpers, yellow shell, lens barrel and its glass, the screen's bezel, glass and ports
    hand.push(P('box', body0, [0.1, 0.11, 0.25], IMG, 'matte'));
    hand.push(P('box', [x, body0[1] + 0.03, body0[2] + 0.02], [0.104, 0.06, 0.15], YEL, 'gloss'));
    hand.push(P('box', [x, body0[1] - 0.056, body0[2]], [0.106, 0.012, 0.254], 'dark', 'gasket'));
    hand.push(P('box', [x + 0.053, body0[1], body0[2]], [0.006, 0.09, 0.2], 'dark', 'gasket', { repeat: { count: 2, step: [-0.106, 0, 0] } }));
    hand.push(P('cylinder', [x, body0[1] + 0.005, body0[2] + 0.175], [0.04, 0.1, 0.04], IMG, 'bezel', { rotate: [QUARTER, 0, 0] }));
    hand.push(P('cylinder', [x, body0[1] + 0.005, body0[2] + 0.232], [0.043, 0.016, 0.043], 'metal', 'machined-aluminium', { rotate: [QUARTER, 0, 0] }));
    hand.push(P('cylinder', [x, body0[1] + 0.005, body0[2] + 0.242], [0.03, 0.006, 0.03], mix('dark', 'violet', 0.35), 'gloss', { rotate: [QUARTER, 0, 0] }));
    hand.push(P('box', [x, body0[1] + 0.065, body0[2] + 0.12], [0.014, 0.016, 0.02], 'dark', 'matte'));
    const sz = body0[2] - 0.125 - 0.001; // the screen on the rear face, toward him
    hand.push(P('box', [x, body0[1] + 0.004, sz - 0.004], [0.094, 0.1, 0.012], mix('dark', 'slate', 0.7), 'bezel'));
    hand.push(P('box', [x, body0[1] + 0.012, sz - 0.011], [0.082, 0.064, 0.004], 'dark', 'gloss'));
    hand.push(P('box', [x, body0[1] - 0.038, sz - 0.011], [0.016, 0.01, 0.004], 'metal', 'machined-steel'));
    hand.push(P('box', [x - 0.03, body0[1] - 0.04, sz - 0.01], [0.014, 0.01, 0.004], 'dark', 'gloss', { repeat: { count: 3, step: [0.03, 0, 0] } }));
    // light joint: the heat picture on the screen (cold ground, warm blob, hot core)
    const sy = body0[1] + 0.012, szz = sz - 0.0145;
    const heatParts = [
      P('box', [x, sy, szz], [0.078, 0.06, 0.002], mix('blue', 'violet', 0.5), null, { glow: 0.7 }),
      P('sphere', [x - 0.004, sy - 0.002, szz - 0.002], [0.032, 0.026, 0.002], 'orchid', null, { glow: 0.9 }),
      P('sphere', [x - 0.004, sy - 0.002, szz - 0.0035], [0.024, 0.02, 0.002], 'stop', null, { glow: 1 }),
      P('sphere', [x - 0.004, sy - 0.001, szz - 0.005], [0.015, 0.012, 0.002], 'warn', null, { glow: 1 }),
      P('sphere', [x - 0.004, sy, szz - 0.0065], [0.007, 0.006, 0.002], 'gold', null, { glow: 1 }),
      P('box', [x + 0.03, sy + 0.02, szz - 0.002], [0.006, 0.006, 0.002], 'ok', null, { glow: 1 }),
    ];
    const wrist = J('right-wrist', 'Right wrist', 'revolute', { axis: '-x', at: [x, wy, 0], min: -160, max: 30, parent: 'right-forearm', home: 0, parts: hand });
    const heat = J('heat', 'The screen lights up hot', 'light', { min: 0, max: 1, parent: 'right-wrist', home: 0, parts: heatParts });
    void rf;
    // run: raises the imager to aim, its screen lights up hot, he holds, and lowers it
    const keys = [
      { at: 0, joints: { 'right-arm': 0, 'right-forearm': 0, 'right-wrist': 0, heat: 0, body: 0, head: 0, 'left-arm': 0, 'left-leg': 0, 'right-leg': 0 } },
      { at: 0.24, joints: { 'right-arm': 52, 'right-forearm': 86, 'right-wrist': -126, body: -3, head: 6, 'left-arm': 12, 'left-leg': 4, 'right-leg': -3 } },
      { at: 0.36, joints: { heat: 0.0 } },
      { at: 0.5, joints: { heat: 1, 'right-wrist': -124, head: 4 } },
      { at: 0.62, joints: { 'right-arm': 54, 'right-wrist': -128 } },
      { at: 0.76, joints: { 'right-arm': 52, 'right-wrist': -125, heat: 1 } },
      { at: 0.84, joints: { heat: 0, head: 2 } },
      { at: 1, joints: { 'right-arm': 0, 'right-forearm': 0, 'right-wrist': 0, body: 0, head: 0, 'left-arm': 0, 'left-leg': 0, 'right-leg': 0 } },
    ];
    return {
      label: 'Thermal technician',
      meaning: 'A technician in navy coveralls with reflective sleeve and leg bands, a dark cap and glasses, aiming a handheld thermal imager whose screen shows heat (after the cut-out thermal-technician).',
      labelHeight: 1.78 + 0.14,
      parts: peopleRoot(f),
      rig: { joints: jointsOf(f, [wrist, heat]), actions: { run: { label: 'Aims the imager, reads the heat', seconds: 5.5, ease: 'smooth', keys }, ...peopleActions(true) } },
    };
  }

  T['mw-winding-technician'] = peopleWindingTechnician();
  T['mw-rotor-rigger'] = peopleRotorRigger();
  T['mw-thermal-technician'] = peopleThermalTechnician();
}

// Written only when run, so a maker's draft can import the helpers above.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = process.argv[2] ? path.resolve(process.argv[2], 'motorworks.json') : path.join(HERE, '../data/objects/motorworks.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `${JSON.stringify({ $schema: SCHEMA, types: T }, null, 1)}\n`);
  console.log(`${path.relative(process.cwd(), out)}: ${Object.keys(T).length} types, ${Object.entries(T).map(([k, t]) => `${k} ${t.parts.length + t.rig.joints.reduce((/** @type {number} */ n, /** @type {any} */ j) => n + j.parts.length, 0)} parts`).join(', ')}`);
}
