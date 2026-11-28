// @ts-check
/**
 * The sovereignty world's three object files (data/objects/sovereignty-hub.json, sovereignty-sources.json, sovereignty-signals.json), written from
 * their generators. Each file is `{ "$schema", "types" }`: one type per object, with its parts, faces, rig joints and actions. Anything computed stays
 * computed here: repeated edge strips, key rows, gear teeth, the churn arrows, the globe's meridians,
 * the satellite's solar wings and the terminal's tilted parts. One table holds the colour
 * mixes the types share, and one helper draws the neon edge recipe (a thin glowing strip) so every type frames its glass the same way. Types are
 * written one after another so each stays readable; the scene that stands them (data/scenes/sovereignty-world.json) is data kept by hand and is
 * not written here.
 *
 *   node designs/scene-layer/scripts/sovereignty-objects.mjs          write the three object files into data/objects
 *   node designs/scene-layer/scripts/sovereignty-objects.mjs <dir>    write them into <dir> instead, as drafts
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA = '../../contracts/objects.draft.schema.json';

/** The colour mixes more than one type uses: `{ mix: [a, b, share of b] }`. */
const mix = (a, b, s) => ({ mix: [a, b, s] });
const GLASS = mix('dark', 'slate', 0.35);
const GLASS_EDGE = mix('dark', 'slate', 0.2);

/**
 * A part maker that rounds its numbers to `dec` places. `glow` and `rotate` are optional; any other field goes in `o`.
 * @param {number} dec
 */
function makers(dec) {
  const f = 10 ** dec;
  const round = (/** @type {number} */ n) => Number((Math.round(n * f) / f).toFixed(dec));
  /** a rotation is rounded only where the type's own numbers are exact to four places (the signals); the others keep what they compute */
  const turn = (/** @type {number} */ n) => (dec === 4 ? round(n) : n);
  /** @type {(mesh:string, at:number[], size:number[], color:any, o?:Record<string,any>) => Record<string,any>} */
  const P = (mesh, at, size, color, o = {}) => {
    const { glow, rotate, ...rest } = o;
    /** @type {Record<string,any>} */
    const p = { mesh, at: at.map(round), size: size.map(round), color };
    if (glow !== undefined) p.glow = glow;
    if (rotate) p.rotate = rotate.map(turn);
    return Object.assign(p, rest);
  };
  const box = (/** @type {number[]} */ at, /** @type {number[]} */ size, /** @type {any} */ color, o) => P('box', at, size, color, o);
  const cyl = (/** @type {number[]} */ at, /** @type {number[]} */ size, /** @type {any} */ color, o) => P('cylinder', at, size, color, o);
  const sph = (/** @type {number[]} */ at, /** @type {number[]} */ size, /** @type {any} */ color, o) => P('sphere', at, size, color, o);
  /**
   * The neon edge recipe: a glowing strip along the four sides of a rectangle lying flat at height y, centred on x=z=0.
   * Strips along x sit at +z then -z (length lx), strips along z at +x then -x (length lz); t is the strip's width, h its height.
   */
  const rim = (y, hx, hz, lx, lz, t, h, color, glow) => [
    box([0, y, hz], [lx, h, t], color, { glow }), box([0, y, -hz], [lx, h, t], color, { glow }),
    box([hx, y, 0], [t, h, lz], color, { glow }), box([-hx, y, 0], [t, h, lz], color, { glow }),
  ];
  return { P, box, cyl, sph, rim };
}
const key = (/** @type {number} */ at, /** @type {Record<string,number>} */ joints) => ({ at, joints });
/** A rig joint: its identity, then whatever else the type needs (axis, at, parent, limits, parts). */
const J = (/** @type {string} */ id, /** @type {string} */ label, /** @type {string} */ type, o) => ({ id, label, type, ...o });

/**
 * The station's finishes on a type's parts (data/layer.json solid.finishes), so every object of the world is built as the station and the arm are.
 * A part that names its own finish keeps it. A small lamp or bead that gives light (a sphere, cylinder or cone no larger than 0.2 that glows at 0.5 or
 * more) keeps its glow, and so does every part of a light joint (its value is how much light it gives) and of the joints named in `lit`. Any other
 * glowing part was the neon edge recipe: it becomes a physical trim, bright metal for a pale tone and anodizing in its own tone for the others. Every
 * other part wears the finish of its colour: powder coat for dark, graphite for slate, machined aluminium for metal, ceramic for white, gasket for a
 * shadow, amber anodizing for gold, solar glass for blue, gloss in its own mix for a mix, enamel in its own tone for a tone. `own` gives a part a
 * finish of the type's own choosing first (a globe's glass, a console's keys).
 * @param {any} type @param {{ lit?: string[], own?: (p: any) => string | undefined }} [o]
 */
const BODY = /** @type {Record<string, string>} */ ({ dark: 'powder-coat', slate: 'graphite-alloy', metal: 'machined-aluminium', white: 'ceramic-white', shadow: 'gasket', gold: 'anodized-amber', blue: 'solar-glass', bg: 'matte' });
const TRIM = /** @type {Record<string, string>} */ ({ dot: 'aluminium-alloy', ice: 'aluminium-alloy', white: 'aluminium-alloy', edge: 'aluminium-alloy', slate: 'graphite-alloy', metal: 'aluminium-alloy', gold: 'anodized-amber' });
function dress(type, o = {}) {
  const lit = new Set([...(type.rig?.joints ?? []).filter((/** @type {any} */ j) => j.type === 'light').map((/** @type {any} */ j) => j.id), ...(o.lit ?? [])]);
  const one = (/** @type {any} */ p) => {
    if (p.finish || p.mesh === 'solid' || p.mesh === 'drawing') return p;
    const own = o.own?.(p);
    const lamp = p.glow >= 0.5 && ['sphere', 'cylinder', 'cone'].includes(p.mesh) && Math.max(...p.size) <= 0.2;
    if (!own && lamp) return p;
    const { glow, ...q } = p, tone = typeof p.color === 'string' ? p.color : null;
    q.finish = own ?? (glow !== undefined && glow > 0.25 ? (tone && TRIM[tone]) || 'anodized' : (tone ? BODY[tone] ?? 'enamel' : 'gloss'));
    return q;
  };
  type.parts = type.parts.map(one);
  for (const j of type.rig?.joints ?? []) if (!lit.has(j.id)) j.parts = j.parts.map(one);
  return type;
}

// ============================== the hub: deck, core, provider, gate, globe, site, planet, satellite ==============================
function hub() {
  const { P, box: B } = makers(3);
  /** @type {Record<string, any>} */
  const T = {};
  /** Each type, dressed in the station's finishes: the core's meaning cluster and the globe's wave are light, the globe itself is glass. */
  const OWN = /** @type {Record<string, any>} */ ({ 'sv-core': { lit: ['meaning'] }, 'sv-globe': { lit: ['wave'], own: (/** @type {any} */ p) => (p.mesh === 'sphere' && p.size[0] > 1 ? 'gloss' : undefined) } });
  const e = (/** @type {string} */ id, /** @type {any} */ t) => { T[id] = dress(t, OWN[id]); };

  // the core: a glass column on a hex plinth, two rings turning, a meaning cluster that swells
  {
    const hexRing = (/** @type {number} */ i) => [0.8 * Math.cos(i * Math.PI / 3), 2.25, 0.8 * Math.sin(i * Math.PI / 3)];
    const six = [0, 1, 2, 3, 4, 5];
    /** a ring tilted about x, with beads at the given angles around it */
    const rb = (y, rad, col, tilt, angs) => [P('ring', [0, y, 0], [rad, 0.05, rad], col, { glow: 0.85, rotate: [tilt, 0, 0] }),
      ...angs.map((a) => P('sphere', [rad * Math.cos(a), y + rad * Math.sin(a) * Math.sin(tilt), rad * Math.sin(a) * Math.cos(tilt)], [0.11, 0.11, 0.11], col, { glow: 1 }))];
    const cluster = [P('sphere', [0, 2.2, 0], [0.3, 0.3, 0.3], 'dot', { glow: 0.9 }), P('ring', [0, 2.2, 0], [0.5, 0.04, 0.5], 'violet', { glow: 0.9 }),
      P('ring', [0, 2.2, 0], [0.5, 0.04, 0.5], 'violet', { glow: 0.9, rotate: [1.5708, 0, 0] }), P('ring', [0, 2.2, 0], [0.5, 0.04, 0.5], 'dot', { glow: 0.9, rotate: [0, 0, 1.5708] }),
      P('sphere', [0, 2.75, 0], [0.1, 0.1, 0.1], 'white', { glow: 1 }), P('sphere', [0, 1.65, 0], [0.1, 0.1, 0.1], 'white', { glow: 1 }),
      P('sphere', [0.5, 2.2, 0], [0.09, 0.09, 0.09], 'violet', { glow: 1 }), P('sphere', [-0.5, 2.2, 0], [0.09, 0.09, 0.09], 'violet', { glow: 1 })];
    e('sv-core', {
      label: 'The durable thing', meaning: 'The capability core at the centre of the world: a glass column holding its meaning, ringed and crested, on a hex plinth.', labelHeight: 4.4,
      parts: [P('hex', [0, 0.1, 0], [1.9, 0.2, 1.9], 'shadow'), P('hex', [0, 0.6, 0], [1.6, 0.8, 1.6], 'dark'), P('hex', [0, 0.2, 0], [1.7, 0.04, 1.7], 'dot', { glow: 0.9 }),
        P('ring', [0, 1.03, 0], [1.5, 0.05, 1.5], 'dot', { glow: 0.9 }), P('hex', [0, 1.05, 0], [1.2, 0.1, 1.2], 'slate'),
        P('hex', [0, 1.14, 0], [1.0, 0.06, 1.0], 'violet', { glow: 0.8 }),
        // the crest plaque on the plinth's front
        B([0, 0.62, 1.46], [1.2, 1.15, 0.14], 'dark'), B([0, 1.2, 1.54], [1.1, 0.04, 0.02], 'dot', { glow: 1 }), B([0, 0.04, 1.54], [1.1, 0.04, 0.02], 'dot', { glow: 1 }),
        B([-0.55, 0.62, 1.54], [0.04, 1.1, 0.02], 'dot', { glow: 1 }), B([0.55, 0.62, 1.54], [0.04, 1.1, 0.02], 'dot', { glow: 1 }),
        ...six.map((i) => P('cylinder', hexRing(i), [0.045, 2.2, 0.045], 'metal')), P('ring', [0, 1.3, 0], [0.82, 0.05, 0.82], 'ice', { glow: 0.5 }), P('ring', [0, 2.25, 0], [0.82, 0.04, 0.82], 'ice', { glow: 0.4 }), P('ring', [0, 3.25, 0], [0.82, 0.05, 0.82], 'ice', { glow: 0.5 }),
        P('hex', [0, 3.4, 0], [0.95, 0.2, 0.95], 'dark'), P('ring', [0, 3.52, 0], [0.9, 0.04, 0.9], 'dot', { glow: 0.9 }),
        P('cone', [0, 3.8, 0], [0.3, 0.55, 0.3], 'metal', { taper: 0.1 }), P('sphere', [0, 4.1, 0], [0.08, 0.08, 0.08], 'white', { glow: 1 })],
      faces: [{ id: 'crest', at: [0, 0.62, 1.56], size: [0.9, 1.0] }, { id: 'meaning', at: [0, 2.2, 0.8], size: [1.0, 1.0] }],
      rig: { joints: [
        J('meaning', 'Meaning cluster', 'scale', { axis: 'y', at: [0, 2.2, 0], min: 0.7, max: 1.4, home: 1, parts: cluster }),
        J('ring-a', 'Inner ring', 'revolute', { axis: 'y', at: [0, 2.2, 0], min: -720, max: 720, home: 0, parts: rb(2.2, 1.15, 'dot', 0.35, [0, 2.1, 4.2]) }),
        J('ring-b', 'Outer ring', 'revolute', { axis: 'y', at: [0, 2.2, 0], min: -720, max: 720, home: 0, parts: rb(2.2, 1.4, 'violet', -0.45, [1, 3.1, 5.2]) }),
        J('column-glow', 'Column glow', 'light', { min: 0, max: 1, home: 0.4, parts: six.map((i) => P('cylinder', hexRing(i), [0.06, 2.22, 0.06], 'ice', { glow: 1 })) })],
      actions: { run: { label: 'Rings turn, the meaning pulses', seconds: 4, keys: [
        key(0, { meaning: 1, 'ring-a': 0, 'ring-b': 0, 'column-glow': 0.4 }), key(0.25, { meaning: 1.3, 'ring-a': 120, 'ring-b': -90, 'column-glow': 1 }),
        key(0.5, { meaning: 0.85, 'ring-a': 240, 'ring-b': -180, 'column-glow': 0.5 }), key(0.75, { meaning: 1.3, 'ring-a': 330, 'ring-b': -270, 'column-glow': 1 }),
        key(1, { meaning: 1, 'ring-a': 360, 'ring-b': -360, 'column-glow': 0.4 })] } } },
    });
  }

  // the provider: three stacked plates in violet neon, a status lamp, a badge; it serves, powers down and powers up
  {
    // each plate's edges are violet anodized trims; what lights as it serves is a thin LED bar along each plate's front
    const neon = [], plates = [];
    [0.43, 0.89, 1.35].forEach((y) => {
      plates.push(B([0, y, 0], [1.4, 0.38, 1.0], 'dark'));
      plates.push(B([0, y + 0.19, 0.5], [1.42, 0.035, 0.035], 'violet', { finish: 'anodized' }), B([0, y - 0.19, 0.5], [1.42, 0.035, 0.035], 'violet', { finish: 'anodized' }),
        B([0.71, y, 0.5], [0.035, 0.4, 0.035], 'violet', { finish: 'anodized' }), B([-0.71, y, 0.5], [0.035, 0.4, 0.035], 'violet', { finish: 'anodized' }),
        B([0.71, y + 0.19, 0], [0.035, 0.035, 1.0], 'violet', { finish: 'anodized' }), B([-0.71, y + 0.19, 0], [0.035, 0.035, 1.0], 'violet', { finish: 'anodized' }));
      neon.push(B([0, y + 0.15, 0.506], [1.2, 0.014, 0.01], 'violet', { glow: 0.9 }));
    });
    const st = (lit, pulse, lamp, stop) => ({ lit, pulse, lamp, stop });
    e('sv-provider', {
      label: 'Replaceable provider', meaning: 'A stacked provider module that docks to the core: three plates trimmed in violet, an LED bar on each that lights as it serves, a status lamp, a badge.', labelHeight: 2.2,
      parts: [B([0, 0.1, 0], [1.5, 0.2, 1.1], 'shadow'), B([0, 0.2, 0], [1.44, 0.03, 1.04], 'slate'), ...plates,
        B([0, 0.9, 0.53], [0.72, 0.72, 0.05], 'shadow'), B([0, 1.62, 0], [1.44, 0.05, 1.04], 'metal'),
        B([0.55, 1.5, 0.35], [0.06, 0.22, 0.06], 'metal'), P('cylinder', [0.55, 1.68, 0.35], [0.08, 0.1, 0.08], 'dark'),
        B([-0.5, 0.9, -0.5], [0.12, 1.4, 0.04], 'slate')],
      faces: [{ id: 'badge', at: [0, 0.9, 0.57], size: [0.6, 0.6] }],
      rig: { joints: [
        J('lit', 'Serving lights', 'light', { min: 0, max: 1, home: 1, parts: neon }),
        J('pulse', 'Plate pulse', 'light', { min: 0, max: 1, home: 0.3, parts: [B([0, 0.89, 0.505], [0.8, 0.03, 0.01], 'ice', { glow: 1 }), B([0, 1.35, 0.505], [0.8, 0.03, 0.01], 'ice', { glow: 1 }), B([0, 0.43, 0.505], [0.8, 0.03, 0.01], 'ice', { glow: 1 })] }),
        J('lamp', 'Serving lamp', 'light', { min: 0, max: 1, home: 1, parts: [P('sphere', [0.55, 1.8, 0.35], [0.12, 0.12, 0.12], 'ok', { glow: 1 })] }),
        J('stop', 'Stop lamp', 'light', { min: 0, max: 1, home: 0, parts: [P('sphere', [0.55, 1.8, 0.35], [0.14, 0.14, 0.14], 'stop', { glow: 1 })] })],
      actions: {
        run: { label: 'The provider serves', seconds: 3, keys: [key(0, st(1, 0.3, 1, 0)), key(0.2, st(0.7, 1, 0, 0)), key(0.4, st(1, 0.3, 1, 0)), key(0.6, st(0.7, 1, 0, 0)), key(0.8, st(1, 0.3, 1, 0)), key(1, st(1, 0.3, 1, 0))] },
        off: { label: 'The provider powers down', seconds: 2.5, keys: [key(0, st(1, 0.3, 1, 0)), key(0.5, st(0.3, 0, 0.4, 0)), key(0.7, st(0, 0, 0, 1)), key(0.8, st(0, 0, 0, 0.3)), key(1, st(0, 0, 0, 1))] },
        on: { label: 'The provider powers up', seconds: 2.5, keys: [key(0, st(0, 0, 0, 1)), key(0.3, st(0, 0, 0, 0)), key(0.6, st(0.6, 1, 0.3, 0)), key(1, st(1, 0.3, 1, 0))] } } },
    });
  }

  // the gate: an arch with a gear crown, a light curtain, an admit lamp and a barrier that drops to refuse
  {
    const teeth = [];
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; teeth.push(B([Math.cos(a) * 0.5, 3.6 + Math.sin(a) * 0.5, 0.0], [0.14, 0.18, 0.2], 'metal', { rotate: [0, 0, a - Math.PI / 2 + Math.PI / 2] })); }
    const stripes = [];
    for (let i = 0; i < 4; i++) stripes.push(B([-0.85, 1.4 + 0.2 + i * 0.4, 0.62], [0.14, 0.2, 0.12], i % 2 ? 'white' : 'stop'));
    const g = (gear, curtain, red, ok, alarm, bar) => ({ gear, curtain, 'curtain-red': red, ok, alarm, bar });
    e('sv-gate', {
      label: 'Governed execution gate', meaning: 'An arch the work passes through: gear-crowned, with a light curtain, an ok lamp, and a barrier that drops to refuse.', labelHeight: 4.3,
      parts: [B([-1.2, 1.15, 0], [0.6, 2.3, 1.0], 'dark'), B([1.2, 1.15, 0], [0.6, 2.3, 1.0], 'dark'), B([0, 2.75, 0], [3.0, 0.9, 1.0], 'dark'),
        B([-1.2, 0.08, 0], [0.8, 0.16, 1.2], 'shadow'), B([1.2, 0.08, 0], [0.8, 0.16, 1.2], 'shadow'),
        B([-0.9, 1.15, 0.4], [0.035, 2.3, 0.035], 'teal', { glow: 0.9 }), B([0.9, 1.15, 0.4], [0.035, 2.3, 0.035], 'teal', { glow: 0.9 }),
        B([-1.5, 1.15, 0.4], [0.035, 2.3, 0.035], 'teal', { glow: 0.9 }), B([1.5, 1.15, 0.4], [0.035, 2.3, 0.035], 'teal', { glow: 0.9 }),
        B([0, 3.22, 0.5], [3.02, 0.035, 0.035], 'teal', { glow: 0.9 }), B([0, 2.3, 0.5], [3.02, 0.035, 0.035], 'teal', { glow: 0.9 }),
        B([0, 3.22, -0.5], [3.02, 0.035, 0.035], 'teal', { glow: 0.5 }),
        B([0, 2.75, 0.54], [1.0, 0.84, 0.08], 'shadow'),
        B([0, 0.03, 0.0], [1.8, 0.05, 1.0], 'slate'), B([0, 0.06, 0], [1.8, 0.02, 0.04], 'teal', { glow: 0.8 }),
        P('cylinder', [0, 3.3, 0], [0.35, 0.2, 0.35], 'metal', { rotate: [1.5708, 0, 0] }), B([-0.9, 1.4, 0.55], [0.1, 0.1, 0.1], 'metal'),
        P('sphere', [-1.2, 2.75, 0.56], [0.12, 0.12, 0.12], 'shadow'), P('sphere', [1.2, 2.75, 0.56], [0.12, 0.12, 0.12], 'shadow')],
      faces: [{ id: 'crest', at: [0, 2.75, 0.6], size: [0.8, 0.8] }],
      rig: { joints: [
        J('gear', 'Gear', 'revolute', { axis: 'z', at: [0, 3.65, 0], min: -720, max: 720, home: 0, parts: [P('ring', [0, 3.65, 0], [0.42, 0.14, 0.42], 'metal', { rotate: [1.5708, 0, 0] }), P('ring', [0, 3.65, 0], [0.3, 0.16, 0.3], 'teal', { glow: 0.8, rotate: [1.5708, 0, 0] }),
          ...teeth.map((t) => ({ ...t, at: [t.at[0], t.at[1] + 0.35, t.at[2]] })), P('sphere', [0, 3.65, 0], [0.14, 0.14, 0.14], 'dot', { glow: 1 })] }),
        J('curtain', 'Light curtain', 'light', { min: 0, max: 1, home: 0.35, parts: [B([0, 1.15, 0], [1.8, 2.3, 0.03], 'teal', { glow: 0.8 })] }),
        J('curtain-red', 'Refusal curtain', 'light', { min: 0, max: 1, home: 0, parts: [B([0, 1.15, 0.03], [1.8, 2.3, 0.03], 'stop', { glow: 0.9 })] }),
        J('ok', 'Admit lamp', 'light', { min: 0, max: 1, home: 0, parts: [P('sphere', [1.2, 2.75, 0.56], [0.14, 0.14, 0.14], 'ok', { glow: 1 })] }),
        J('alarm', 'Refusal lamp', 'light', { min: 0, max: 1, home: 0, parts: [P('sphere', [-1.2, 2.75, 0.56], [0.14, 0.14, 0.14], 'stop', { glow: 1 })] }),
        J('bar', 'Barrier bar', 'revolute', { axis: 'z', at: [-0.9, 1.4, 0.62], min: -90, max: 0, home: 0, parts: [B([-0.9, 2.25, 0.62], [0.12, 1.7, 0.1], 'metal'), ...stripes, P('sphere', [-0.9, 1.4, 0.62], [0.1, 0.1, 0.1], 'stop', { glow: 0.5 })] })],
      actions: {
        run: { label: 'Work is admitted', seconds: 3, keys: [key(0, g(0, 0.35, 0, 0, 0, 0)), key(0.4, g(180, 1, 0, 1, 0, 0)), key(0.8, g(360, 0.5, 0, 1, 0, 0)), key(1, g(360, 0.35, 0, 0, 0, 0))] },
        refuse: { label: 'Work is refused', seconds: 3, keys: [key(0, g(0, 0.35, 0, 0, 0, 0)), key(0.3, g(0, 0, 1, 0, 1, -90)), key(0.5, g(0, 0, 0.6, 0, 0.3, -90)), key(0.7, g(0, 0, 1, 0, 1, -90)), key(1, g(0, 0, 1, 0, 1, -90))] } } },
    });
  }

  // the globe: a dark sphere on a stand, ringed in gold parallels and meridians; it turns and sends a wave
  {
    const R = 1.12, cy = 1.9, G = [];
    [0, 0.55, -0.55, 0.9, -0.9].forEach((h) => { const rad = Math.sqrt(R * R - h * h) + 0.01; G.push(P('ring', [0, cy + h, 0], [rad, 0.03, rad], 'gold', { glow: 0.9 })); });
    [0, 60, 120].forEach((d) => G.push(P('ring', [0, cy, 0], [R + 0.01, 0.03, R + 0.01], 'gold', { glow: 0.9, rotate: [1.5708, d * Math.PI / 180, 0] })));
    e('sv-globe', {
      label: 'Portable projection globe', meaning: 'A globe on a stand ringed in orange meridians: the capability projected to where it is needed.', labelHeight: 3.4,
      parts: [P('cylinder', [0, 0.1, 0], [0.9, 0.2, 0.9], 'shadow'), P('cylinder', [0, 0.24, 0], [0.7, 0.08, 0.7], 'dark'), P('ring', [0, 0.3, 0], [0.72, 0.04, 0.72], 'gold', { glow: 0.8 }),
        P('cylinder', [0, 0.62, 0], [0.14, 0.8, 0.14], 'metal'), P('cylinder', [0, 1.9, 0], [0.05, 2.6, 0.05], 'gold', { glow: 0.7 }), P('cylinder', [0, 0.95, 0], [0.35, 0.1, 0.35], 'slate'), P('ring', [0, 1.0, 0], [0.37, 0.03, 0.37], 'gold', { glow: 0.8 })],
      rig: { joints: [
        J('turn', 'Globe turn', 'revolute', { axis: 'y', at: [0, cy, 0], min: -720, max: 720, home: 0, parts: [P('sphere', [0, cy, 0], [R, R, R], 'dark', { glow: 0.08 }), ...G,
          P('sphere', [0.5, cy + 0.6, 0.8], [0.08, 0.08, 0.08], 'white', { glow: 1 }), P('sphere', [-0.7, cy - 0.1, 0.85], [0.08, 0.08, 0.08], 'white', { glow: 1 })] }),
        J('wave', 'Wave ring', 'scale', { axis: 'y', at: [0, 0.05, 0], min: 1, max: 3.5, home: 1, parts: [P('ring', [0, 0.06, 0], [0.95, 0.03, 0.95], 'gold', { glow: 0.35 })] }),
        J('wave-fade', 'Wave fade', 'light', { parent: 'wave', min: 0, max: 1, home: 0, parts: [P('ring', [0, 0.06, 0], [0.95, 0.04, 0.95], 'gold', { glow: 1 })] })],
      actions: { run: { label: 'The globe turns and sends a wave', seconds: 4, keys: [key(0, { turn: 0, wave: 1, 'wave-fade': 0 }), key(0.1, { turn: 36, wave: 1, 'wave-fade': 1 }), key(0.9, { turn: 324, wave: 3.4, 'wave-fade': 0 }), key(1, { turn: 360, wave: 1, 'wave-fade': 0 })] } } },
    });
  }

  // the site: a slim beacon pylon with a small dish; its gold lamp lights when the projection reaches it
  e('sv-site', {
    label: 'Projection site', meaning: 'A slim beacon pylon with a small dish; its gold lamp lights when the projection reaches it.', labelHeight: 2.2,
    parts: [B([0, 0.1, 0], [0.6, 0.2, 0.6], 'shadow'), B([0, 0.22, 0], [0.5, 0.04, 0.5], 'gold', { glow: 0.5 }), P('cylinder', [0, 0.8, 0], [0.1, 1.2, 0.1], 'dark'),
      P('ring', [0, 0.5, 0], [0.13, 0.04, 0.13], 'gold', { glow: 0.7 }), P('ring', [0, 1.0, 0], [0.13, 0.04, 0.13], 'gold', { glow: 0.7 }),
      P('cylinder', [0, 1.45, 0], [0.16, 0.1, 0.16], 'metal'),
      P('cone', [0.18, 1.15, 0], [0.2, 0.1, 0.2], 'metal', { taper: 1, rotate: [0, 0, -1.1] }), B([0.1, 1.1, 0], [0.2, 0.03, 0.03], 'metal')],
    rig: { joints: [J('lamp', 'Beacon lamp', 'light', { min: 0, max: 1, home: 0.2, parts: [P('sphere', [0, 1.65, 0], [0.17, 0.17, 0.17], 'gold', { glow: 1 }), P('ring', [0, 1.65, 0], [0.26, 0.02, 0.26], 'gold', { glow: 0.8 })] })],
      actions: { run: { label: 'The beacon lights and stays lit', seconds: 1.5, keys: [key(0, { lamp: 0.2 }), key(0.5, { lamp: 1 }), key(1, { lamp: 1 })] } } },
  });

  // the satellite: a metal body on a stand, blue solar wings with grid lines, a dish and a blinking lamp; its wings tilt
  {
    /** one solar wing, s = -1 for left, +1 for right: its arm, its panel, and the panel's grid lines */
    const wing = (s) => [B([s * 0.275, 1.2, 0], [0.05, 0.06, 0.1], 'metal'), B([s * 0.55, 1.2, 0], [0.5, 0.04, 0.45], 'blue'),
      B([s * 0.55, 1.226, -0.15], [0.5, 0.012, 0.012], 'dot', { glow: 0.5, repeat: { count: 4, step: [0, 0, 0.1] } }),
      B([s * 0.4, 1.226, 0], [0.012, 0.012, 0.45], 'dot', { glow: 0.5, repeat: { count: 3, step: [s * 0.15, 0, 0] } })];
    const w = (l, r, lamp) => ({ 'wing-l': l, 'wing-r': r, lamp });
    e('sv-satellite', {
      label: 'Satellite', meaning: 'A small satellite on a stand: metal body, blue solar wings with grid lines, a dish and a blinking lamp.', labelHeight: 2.1,
      parts: [P('cylinder', [0, 0.05, 0], [0.3, 0.1, 0.3], 'dark'), P('cylinder', [0, 0.55, 0], [0.05, 1.0, 0.05], 'metal'), P('cone', [0, 0.9, 0], [0.2, 0.4, 0.2], 'slate', { taper: 0.3 }),
        B([0, 1.2, 0], [0.5, 0.45, 0.5], 'white'), B([0, 1.2, 0.255], [0.46, 0.4, 0.01], 'slate'), B([0, 1.43, 0], [0.52, 0.03, 0.52], 'metal'), B([0, 0.98, 0], [0.52, 0.03, 0.52], 'metal'),
        P('cylinder', [0, 1.5, 0], [0.04, 0.1, 0.04], 'metal'), P('cone', [0, 1.65, 0.05], [0.22, 0.1, 0.22], 'metal', { taper: 1, rotate: [-0.6, 0, 0] }),
        P('sphere', [0, 1.7, 0.1], [0.04, 0.04, 0.04], 'dot', { glow: 0.9 }), B([0.1, 1.2, 0.262], [0.12, 0.03, 0.01], 'violet', { glow: 0.8 })],
      rig: { joints: [J('wing-l', 'Left wing', 'revolute', { axis: 'x', at: [-0.3, 1.2, 0], min: -30, max: 30, home: 0, parts: wing(-1) }),
        J('wing-r', 'Right wing', 'revolute', { axis: 'x', at: [0.3, 1.2, 0], min: -30, max: 30, home: 0, parts: wing(1) }),
        J('lamp', 'Beacon lamp', 'light', { min: 0, max: 1, home: 1, parts: [P('sphere', [-0.12, 1.2, 0.262], [0.05, 0.05, 0.05], 'ok', { glow: 1 }), P('sphere', [0, 1.76, 0.1], [0.035, 0.035, 0.035], 'stop', { glow: 1 })] })],
      actions: { run: { label: 'Wings tilt, lamp blinks', seconds: 3, keys: [key(0, w(0, 0, 1)), key(0.25, w(20, -20, 0)), key(0.5, w(-15, 15, 1)), key(0.75, w(10, -10, 0)), key(1, w(0, 0, 1))] } } },
    });
  }
  return { $schema: SCHEMA, types: T };
}

// ============================== the sources: coding station, agent bot, arm, churn, pillar, chain ==============================
function sources() {
  const { P, box, cyl, sph } = makers(3);
  /** @type {Record<string, any>} */
  const types = {};
  const R90 = 1.5708;

  // the coding station: a desk with a monitor of code, a keyboard whose two rows of keys type, and a sign panel above. Every part wears the finish
  // its real counterpart would (data/layer.json solid.finishes): a powder-coated frame, a ceramic worktop, aluminium trims, a gloss bezel.
  {
    const parts = [
      box([0, 0.72, 0], [2.0, 0.07, 1.1], 'dark', { finish: 'powder-coat' }), box([0, 0.77, 0.0], [1.94, 0.03, 1.04], 'slate', { finish: 'ceramic-white' }),
      box([0, 0.745, 0.55], [2.02, 0.025, 0.025], 'metal', { finish: 'machined-aluminium' }),
      box([-0.99, 0.36, 0], [0.06, 0.7, 1.0], 'dark', { finish: 'powder-coat' }), box([0.99, 0.36, 0], [0.06, 0.7, 1.0], 'dark', { finish: 'powder-coat' }),
      box([0, 0.4, -0.45], [1.9, 0.6, 0.05], 'dark', { finish: 'powder-coat' }),
      box([-0.99, 0.36, 0.5], [0.03, 0.7, 0.025], 'metal', { finish: 'machined-aluminium' }), box([0.99, 0.36, 0.5], [0.03, 0.7, 0.025], 'metal', { finish: 'machined-aluminium' }),
      box([0, 0.03, 0], [2.0, 0.06, 1.05], 'shadow'),
      // the monitor's arm and body, in a thin gloss bezel
      box([0, 0.81, -0.2], [0.5, 0.03, 0.3], 'metal', { finish: 'machined-aluminium' }), box([0, 0.98, -0.22], [0.1, 0.35, 0.06], 'metal', { finish: 'machined-aluminium' }),
      box([0, 1.38, -0.22], [1.46, 0.9, 0.07], 'dark', { finish: 'bezel' }),
      box([0, 1.38, -0.255], [1.5, 0.94, 0.03], 'slate', { finish: 'powder-coat' }),
      box([0, 0.93, -0.18], [1.46, 0.025, 0.03], 'dark', { finish: 'bezel' }),
      box([-0.73, 1.38, -0.18], [0.025, 0.9, 0.03], 'dark', { finish: 'bezel' }), box([0.73, 1.38, -0.18], [0.025, 0.9, 0.03], 'dark', { finish: 'bezel' }),
      box([0, 1.83, -0.18], [1.46, 0.025, 0.03], 'dark', { finish: 'bezel' }),
      // the sign post and its panel, framed in violet anodizing
      box([0, 1.95, -0.24], [0.12, 0.2, 0.08], 'metal', { finish: 'machined-aluminium' }),
      box([0, 2.42, -0.24], [0.74, 0.74, 0.07], 'dark', { finish: 'bezel' }),
      box([0, 2.42, -0.2], [0.68, 0.68, 0.02], 'shadow'),
      box([0, 2.8, -0.2], [0.74, 0.025, 0.03], 'violet', { finish: 'anodized' }), box([0, 2.04, -0.2], [0.74, 0.025, 0.03], 'violet', { finish: 'anodized' }),
      box([-0.37, 2.42, -0.2], [0.025, 0.76, 0.03], 'violet', { finish: 'anodized' }), box([0.37, 2.42, -0.2], [0.025, 0.76, 0.03], 'violet', { finish: 'anodized' }),
      // the keyboard: an aluminium deck, its keys in rubber
      box([0, 0.8, 0.3], [0.74, 0.035, 0.28], 'slate', { finish: 'aluminium-alloy' }),
      box([0, 0.802, 0.3], [0.7, 0.03, 0.24], 'shadow'),
      box([0, 0.79, 0.445], [0.76, 0.012, 0.012], 'metal', { finish: 'machined-aluminium' }),
      // the mouse and the lamp, its bulb the one light on the desk
      box([0.6, 0.8, 0.32], [0.1, 0.035, 0.16], 'slate', { finish: 'ceramic-white' }), box([0.6, 0.822, 0.32], [0.1, 0.012, 0.16], 'dark', { finish: 'gasket' }),
      cyl([-0.8, 0.78, 0.1], [0.12, 0.035, 0.12], 'metal', { finish: 'machined-aluminium' }), cyl([-0.8, 0.9, 0.1], [0.015, 0.22, 0.015], 'metal', { finish: 'machined-aluminium' }),
      sph([-0.8, 1.02, 0.1], [0.07, 0.05, 0.07], 'gold', { glow: 0.9 }),
      box([-0.7, 0.82, 0.35], [0.14, 0.05, 0.14], 'dark', { finish: 'gasket' }), box([-0.7, 0.85, 0.35], [0.08, 0.01, 0.08], 'gold', { glow: 0.8 }),
    ];
    /** a row of seven keys, repeated across by 0.1 */
    const keyRow = (x, z) => box([x, 0.83, z], [0.05, 0.03, 0.05], 'ice', { repeat: { count: 7, step: [0.1, 0, 0] }, finish: 'insulating-collar' });
    const keysA = [keyRow(-0.3, 0.2), keyRow(-0.3, 0.35)];
    const keysB = [keyRow(-0.25, 0.275), box([-0.15, 0.83, 0.35], [0.38, 0.03, 0.05], 'white', { finish: 'insulating-collar' })];
    const k = (a, b, glow) => ({ 'keys-a': a, 'keys-b': b, glow });
    types['sv-coding-station'] = {
      label: 'AI coding station', meaning: 'A developer workstation where AI coding assistants write code: a monitor of code, a keyboard and a tile above.', labelHeight: 3.1, parts,
      rig: { joints: [
        { id: 'keys-a', label: 'Keys, first hand', type: 'prismatic', axis: '-y', at: [0, 0.82, 0.3], min: 0, max: 0.03, home: 0, parts: keysA },
        { id: 'keys-b', label: 'Keys, second hand', type: 'prismatic', axis: '-y', at: [0, 0.82, 0.3], min: 0, max: 0.03, home: 0, parts: keysB },
        { id: 'glow', label: 'Screen glow', type: 'light', min: 0, max: 1, home: 0.55, parts: [
          box([0, 1.38, -0.172], [1.3, 0.78, 0.012], mix('dark', 'dot', 0.22), { glow: 0.5 }), box([0, 1.38, -0.21], [1.52, 0.96, 0.012], 'violet', { glow: 0.35 })] }],
      actions: { run: { label: 'Typing; the screen brightens', seconds: 3, keys: [
        key(0, k(0, 0, 0.45)), key(0.15, k(0.025, 0, 0.7)), key(0.3, k(0, 0.025, 0.9)), key(0.45, k(0.025, 0, 0.8)),
        key(0.6, k(0, 0.025, 1)), key(0.75, k(0.025, 0, 0.9)), key(0.9, k(0, 0.025, 0.8)), key(1, k(0, 0, 0.55))] } } },
      faces: [{ id: 'screen', at: [0, 1.38, -0.16], size: [1.2, 0.7] }, { id: 'sign', at: [0, 2.42, -0.185], size: [0.6, 0.6] }],
    };
  }

  // the agent bot: a friendly robot that nods, waves and blinks, an agent badge on its chest. Built as the service arm beside it is: a ceramic shell,
  // machined aluminium limbs, rubber collars at its joints, a gloss visor, violet anodizing and enamel for its accents; only its eyes, mouth, badge
  // and antenna tip give light.
  {
    const parts = [
      box([-0.17, 0.06, 0.04], [0.26, 0.12, 0.42], 'slate', { finish: 'graphite-alloy' }), box([0.17, 0.06, 0.04], [0.26, 0.12, 0.42], 'slate', { finish: 'graphite-alloy' }),
      box([-0.17, 0.125, 0.2], [0.26, 0.012, 0.012], 'violet', { finish: 'anodized' }), box([0.17, 0.125, 0.2], [0.26, 0.012, 0.012], 'violet', { finish: 'anodized' }),
      cyl([-0.17, 0.4, 0], [0.07, 0.55, 0.07], 'metal', { finish: 'machined-aluminium' }), cyl([0.17, 0.4, 0], [0.07, 0.55, 0.07], 'metal', { finish: 'machined-aluminium' }),
      sph([-0.17, 0.68, 0], [0.1, 0.08, 0.1], 'slate', { finish: 'insulating-collar' }), sph([0.17, 0.68, 0], [0.1, 0.08, 0.1], 'slate', { finish: 'insulating-collar' }),
      box([0, 0.82, 0], [0.5, 0.25, 0.34], 'dark', { finish: 'graphite-alloy' }),
      box([0, 1.1, 0], [0.66, 0.5, 0.4], 'dark', { finish: 'graphite-alloy' }),
      box([0, 1.1, 0], [0.7, 0.46, 0.36], 'slate', { finish: 'ceramic-white' }),
      box([0, 1.1, 0.205], [0.5, 0.46, 0.02], 'shadow', { finish: 'bezel' }),
      box([0, 1.34, 0.2], [0.68, 0.02, 0.02], 'violet', { finish: 'anodized' }), box([0, 0.86, 0.2], [0.68, 0.02, 0.02], 'violet', { finish: 'anodized' }),
      box([-0.34, 1.1, 0.2], [0.02, 0.5, 0.02], 'violet', { finish: 'anodized' }), box([0.34, 1.1, 0.2], [0.02, 0.5, 0.02], 'violet', { finish: 'anodized' }),
      box([0, 1.1, 0.21], [0.44, 0.44, 0.012], mix('dark', 'violet', 0.45), { glow: 0.3 }),
      box([0, 0.72, 0.17], [0.4, 0.02, 0.02], 'violet', { finish: 'anodized' }),
      cyl([0, 1.4, 0], [0.12, 0.12, 0.12], 'metal', { finish: 'machined-aluminium' }),
      sph([-0.38, 1.28, 0], [0.12, 0.12, 0.12], 'metal', { finish: 'graphite-alloy' }), sph([0.38, 1.28, 0], [0.12, 0.12, 0.12], 'metal', { finish: 'graphite-alloy' }),
    ];
    const head = [
      box([0, 1.62, 0], [0.6, 0.44, 0.46], 'dark', { finish: 'ceramic-white' }), sph([0, 1.62, 0], [0.33, 0.25, 0.22], 'dark', { finish: 'ceramic-white' }),
      box([0, 1.62, 0.235], [0.54, 0.38, 0.02], 'shadow', { finish: 'bezel' }),
      box([0, 1.84, 0.2], [0.5, 0.02, 0.02], 'violet', { finish: 'anodized' }), box([0, 1.4, 0.2], [0.5, 0.02, 0.02], 'violet', { finish: 'anodized' }),
      cyl([-0.32, 1.62, 0], [0.07, 0.1, 0.07], 'violet', { rotate: [0, 0, R90], finish: 'enamel' }), cyl([0.32, 1.62, 0], [0.07, 0.1, 0.07], 'violet', { rotate: [0, 0, R90], finish: 'enamel' }),
      box([0, 1.54, 0.25], [0.2, 0.035, 0.015], 'violet', { glow: 0.6 }),
      cyl([0, 1.92, 0], [0.015, 0.14, 0.015], 'metal', { finish: 'machined-aluminium' }), sph([0, 2.0, 0], [0.055, 0.055, 0.055], 'violet', { glow: 1 }),
    ];
    const eyes = [sph([-0.12, 1.67, 0.24], [0.045, 0.045, 0.025], 'dot', { glow: 0.9 }), sph([0.12, 1.67, 0.24], [0.045, 0.045, 0.025], 'dot', { glow: 0.9 }),
      sph([-0.12, 1.67, 0.235], [0.075, 0.075, 0.02], 'dark', { finish: 'bezel' }), sph([0.12, 1.67, 0.235], [0.075, 0.075, 0.02], 'dark', { finish: 'bezel' })];
    /** one arm, s = -1 for left, +1 for right */
    const arm = (s) => [sph([s * 0.38, 1.28, 0], [0.1, 0.1, 0.1], 'violet', { finish: 'enamel' }), cyl([s * 0.42, 0.98, 0], [0.065, 0.6, 0.065], 'metal', { finish: 'machined-aluminium' }),
      box([s * 0.42, 0.9, 0], [0.12, 0.04, 0.12], 'violet', { finish: 'anodized' }), sph([s * 0.42, 0.64, 0], [0.09, 0.09, 0.09], 'white', { finish: 'ceramic-white' })];
    const b = (head, eyes, l, r) => ({ head, eyes, 'arm-l': l, 'arm-r': r });
    types['sv-agent-bot'] = {
      label: 'Agent robot', meaning: 'A friendly agent robot that does the work you ask of it: it nods, waves and blinks, with an agent badge on its chest.', labelHeight: 2.3, parts,
      rig: { joints: [
        { id: 'head', label: 'Head nod', type: 'revolute', axis: 'x', at: [0, 1.42, 0], min: -20, max: 25, home: 0, parts: head },
        { id: 'eyes', label: 'Eyes', type: 'light', parent: 'head', min: 0, max: 1, home: 1, parts: eyes },
        { id: 'arm-l', label: 'Left arm', type: 'revolute', axis: 'x', at: [-0.38, 1.28, 0], min: -60, max: 60, home: 0, parts: arm(-1) },
        { id: 'arm-r', label: 'Right arm wave', type: 'revolute', axis: 'z', at: [0.38, 1.28, 0], min: -10, max: 150, home: 0, parts: arm(1) }],
      actions: { run: { label: 'Nods, waves and blinks', seconds: 3.2, keys: [
        key(0, b(0, 1, 0, 0)), key(0.12, b(18, 1, 0, 100)), key(0.24, b(-8, 0, 0, 130)), key(0.3, b(0, 1, -20, 100)), key(0.45, b(12, 1, -20, 135)),
        key(0.6, b(-6, 1, 0, 100)), key(0.7, b(0, 0, 0, 130)), key(0.76, b(0, 1, 0, 100)), key(1, b(0, 1, 0, 0))] } } },
      faces: [{ id: 'badge', at: [0, 1.1, 0.222], size: [0.4, 0.4] }],
    };
  }

  // churn: two orange arrows chasing each other in a circle on a pedestal; the arcs and their heads are computed
  {
    const parts = [
      box([0, 0.06, 0], [1.2, 0.12, 1.0], 'shadow'), box([0, 0.17, 0], [1.1, 0.1, 0.9], 'dark'), box([0, 0.235, 0.43], [1.1, 0.025, 0.025], 'gold', { glow: 0.95 }),
      box([0, 0.55, 0.0], [0.8, 0.7, 0.5], 'dark'), box([0, 0.55, 0.27], [0.76, 0.66, 0.04], 'slate'), box([0, 0.55, 0.3], [0.56, 0.56, 0.02], 'shadow'),
      box([0, 0.9, 0.28], [0.8, 0.025, 0.025], 'gold', { glow: 0.95 }),
      box([-0.4, 0.55, 0.28], [0.025, 0.7, 0.025], 'gold', { glow: 0.9 }), box([0.4, 0.55, 0.28], [0.025, 0.7, 0.025], 'gold', { glow: 0.9 }),
      box([0, 1.05, -0.15], [0.3, 0.4, 0.25], 'dark'),
      cyl([0, 1.12, -0.05], [0.66, 0.06, 0.66], 'shadow', { rotate: [R90, 0, 0] }),
      cyl([0, 1.12, -0.01], [0.6, 0.02, 0.6], 'slate', { rotate: [R90, 0, 0] }),
      sph([0, 1.12, 0.0], [0.08, 0.08, 0.06], 'gold', { glow: 0.7 }),
    ];
    const R = 0.5, cz = 0.04;
    const arrows = [cyl([0, 1.12, 0.04], [0.1, 0.06, 0.1], 'gold', { rotate: [R90, 0, 0], glow: 0.9 }), cyl([0, 1.12, 0.04], [0.17, 0.02, 0.17], 'white', { rotate: [R90, 0, 0], glow: 0.6 })];
    /** an arc of eight links from a0 to a1 degrees, and its arrowhead just past the end */
    const arc = (a0, a1) => {
      const n = 7;
      for (let i = 0; i <= n; i++) {
        const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180;
        arrows.push(box([R * Math.cos(a), 1.12 + R * Math.sin(a), cz], [0.15, 0.2, 0.1], 'gold', { rotate: [0, 0, a], glow: 0.9 }));
        arrows.push(box([R * Math.cos(a), 1.12 + R * Math.sin(a), cz + 0.04], [0.05, 0.15, 0.03], 'white', { rotate: [0, 0, a], glow: 0.9 }));
      }
      const a = a1 * Math.PI / 180 + 0.12;
      arrows.push(P('cone', [R * Math.cos(a), 1.12 + R * Math.sin(a), cz], [0.18, 0.26, 0.07], 'gold', { rotate: [0, 0, a - 0.35], taper: 0, glow: 1 }));
    };
    arc(15, 150); arc(195, 330);
    types['sv-churn'] = {
      label: 'Provider churn', meaning: 'Two orange arrows chasing each other in a circle on a pedestal: providers coming and going, churn.', labelHeight: 1.95, parts,
      rig: { joints: [{ id: 'spin', label: 'Arrows spin', type: 'revolute', axis: 'z', at: [0, 1.12, 0.0], min: -720, max: 720, home: 0, parts: arrows }],
        actions: { run: { label: 'The arrows spin a full turn and settle', seconds: 2.4, keys: [key(0, { spin: 0 }), key(0.8, { spin: 340 }), key(1, { spin: 360 })] } } },
      faces: [{ id: 'sign', at: [0, 0.55, 0.3], size: [0.5, 0.5] }],
    };
  }

  // the pillar: a medallion on a pillar with a glowing rim that carries a provider mark; the disc turns and the rim flares
  {
    const parts = [
      cyl([0, 0.06, 0], [0.5, 0.12, 0.5], 'shadow'), cyl([0, 0.15, 0], [0.4, 0.08, 0.4], 'dark'), cyl([0, 0.2, 0], [0.41, 0.015, 0.41], 'tint', { glow: 0.9 }),
      cyl([0, 0.7, 0], [0.3, 1.0, 0.3], 'dark'), cyl([0, 0.7, 0], [0.32, 0.06, 0.32], 'slate'),
      box([0, 0.7, 0.285], [0.06, 0.9, 0.02], 'tint', { glow: 0.9 }),
      cyl([0, 1.3, 0], [0.34, 0.1, 0.34], 'slate'), cyl([0, 1.37, 0], [0.35, 0.015, 0.35], 'tint', { glow: 0.9 }),
      cyl([0, 1.6, 0], [0.22, 0.45, 0.22], 'dark'),
    ];
    const face = { rotate: [R90, 0, 0] };
    const disc = [
      cyl([0, 1.95, 0], [0.68, 0.12, 0.68], 'tint', { ...face, glow: 0.8 }),
      cyl([0, 1.95, 0.02], [0.62, 0.14, 0.62], 'dark', face),
      cyl([0, 1.95, 0.085], [0.56, 0.03, 0.56], mix('slate', 'dark', 0.5), face), cyl([0, 1.95, 0.1], [0.5, 0.012, 0.5], 'tint', { ...face, glow: 0.8 }), cyl([0, 1.95, 0.108], [0.485, 0.012, 0.485], mix('slate', 'dark', 0.6), face),
      cyl([0, 1.95, -0.09], [0.5, 0.04, 0.5], 'slate', face),
    ];
    const flare = cyl([0, 1.95, -0.02], [0.74, 0.1, 0.74], 'tint', { ...face, glow: 1 });
    types['sv-pillar'] = {
      label: 'Provider medallion', meaning: 'A round medallion on a pillar with a glowing rim that carries a provider mark: a model provider or environment.', labelHeight: 2.9, parts,
      rig: { joints: [
        { id: 'disc', label: 'Medallion turn', type: 'revolute', axis: 'y', at: [0, 1.95, 0], min: -40, max: 40, home: 0, parts: disc },
        { id: 'rim', label: 'Rim flare', type: 'light', parent: 'disc', min: 0, max: 1, home: 0.2, parts: [flare] }],
      actions: { run: { label: 'The rim flares and the disc turns', seconds: 2.4, keys: [
        key(0, { disc: 0, rim: 0.2 }), key(0.3, { disc: 25, rim: 1 }), key(0.6, { disc: -20, rim: 0.7 }), key(1, { disc: 0, rim: 0.2 })] } } },
      faces: [{ id: 'emblem', at: [0, 1.95, 0.1], size: [0.8, 0.8], joint: 'disc' }],
    };
  }

  // the chain: a link split in two halves with a red X and sparks in the gap
  {
    /** one half of the link, s = -1 for left, +1 for right */
    const half = (s) => {
      const x = (v) => s * v;
      return [
        cyl([x(0.91), 1.05, 0], [0.12, 0.8, 0.12], 'metal'),
        cyl([x(0.6), 1.45, 0], [0.1, 0.8, 0.1], 'metal', { rotate: [0, 0, R90] }), cyl([x(0.6), 0.65, 0], [0.1, 0.8, 0.1], 'metal', { rotate: [0, 0, R90] }),
        sph([x(0.91), 1.45, 0], [0.1, 0.1, 0.1], 'metal'), sph([x(0.91), 0.65, 0], [0.1, 0.1, 0.1], 'metal'),
        box([x(0.6), 1.45, 0.1], [0.7, 0.03, 0.015], 'dot', { glow: 0.95 }), box([x(0.6), 0.65, 0.1], [0.7, 0.03, 0.015], 'dot', { glow: 0.95 }),
        box([x(0.91), 1.05, 0.1], [0.03, 0.7, 0.015], 'dot', { glow: 0.95 }),
        cyl([x(0.6), 1.45, 0], [0.115, 0.5, 0.115], 'slate', { rotate: [0, 0, R90] }), cyl([x(0.6), 0.65, 0], [0.115, 0.5, 0.115], 'slate', { rotate: [0, 0, R90] }),
      ];
    };
    const parts = [
      box([0, 0.07, 0], [2.1, 0.14, 0.7], 'shadow'), box([0, 0.17, 0], [1.95, 0.07, 0.6], 'dark'), box([0, 0.215, 0.28], [1.95, 0.02, 0.02], 'dot', { glow: 0.9 }),
      box([0, 0.42, 0], [0.5, 0.4, 0.3], 'dark'), box([0, 0.4, 0.16], [0.4, 0.3, 0.02], 'slate'),
      box([-0.7, 0.45, 0], [0.18, 0.5, 0.18], 'slate'), box([0.7, 0.45, 0], [0.18, 0.5, 0.18], 'slate'),
      box([0, 0.58, 0], [2.0, 0.07, 0.28], 'metal'),
    ];
    const xmark = [box([0, 1.05, 0.2], [0.12, 0.7, 0.07], 'stop', { rotate: [0, 0, 0.785], glow: 0.55 }), box([0, 1.05, 0.2], [0.12, 0.7, 0.07], 'stop', { rotate: [0, 0, -0.785], glow: 0.55 }),
      box([0, 1.05, 0.17], [0.2, 0.2, 0.05], 'gold', { glow: 0.7, rotate: [0, 0, 0.785] })];
    const sparks = [[0, 1.6], [0.5, 1.55], [-0.5, 1.52], [0.0, 0.45], [0.45, 0.5]].map(([sx, sy], i) => P('wedge', [sx * 0.35, sy * 0.99, 0.1], [0.1, 0.26, 0.06], i % 2 ? 'gold' : 'stop', { rotate: [0, 0, (i - 2) * 0.7], glow: 1 }));
    const c = (l, r, x, sp) => ({ 'half-l': l, 'half-r': r, x, sparks: sp });
    types['sv-chain'] = {
      label: 'Broken provider link', meaning: 'A chain link split in two halves with a red X and sparks in the gap: a provider relationship that has broken.', labelHeight: 2.0, parts,
      rig: { joints: [
        { id: 'half-l', label: 'Left half', type: 'prismatic', axis: 'x', at: [-0.6, 0.65, 0], min: 0, max: 0.2, home: 0, parts: half(-1) },
        { id: 'half-r', label: 'Right half', type: 'prismatic', axis: '-x', at: [0.6, 0.65, 0], min: 0, max: 0.2, home: 0, parts: half(1) },
        { id: 'x', label: 'Red X', type: 'light', min: 0, max: 1, home: 1, parts: xmark },
        { id: 'sparks', label: 'Sparks', type: 'light', min: 0, max: 1, home: 1, parts: sparks }],
      actions: {
        run: { label: 'The halves spring apart; the X pops in', seconds: 2.6, keys: [
          key(0, c(0.2, 0.2, 0, 0)), key(0.25, c(0.2, 0.2, 0, 0)), key(0.5, c(0, 0, 1, 1)), key(0.65, c(0.04, 0.04, 1, 0.7)), key(0.8, c(0, 0, 1, 1)), key(1, c(0, 0, 1, 1))] },
        hold: { label: 'The halves locked together', seconds: 1.2, keys: [key(0, c(0.2, 0.2, 0, 0)), key(1, c(0.2, 0.2, 0, 0))] },
        break: { label: 'Together to apart, with the X', seconds: 1.6, keys: [key(0, c(0.2, 0.2, 0, 0)), key(0.5, c(0, 0, 1, 1)), key(1, c(0, 0, 1, 1))] } } },
    };
  }
  for (const id of ['sv-churn', 'sv-pillar', 'sv-chain']) dress(types[id]);
  return { $schema: SCHEMA, types };
}

// ============================== the signals: chip, lab bench, terminal, beacon, server, intruder ==============================
function signals() {
  const { P, box, cyl, rim } = makers(4);
  /** @type {Record<string, any>} */
  const types = {};
  const R90 = 1.5707963;
  /** Light joints' ids: a light key at or under 0.03 is written as 0, so a lamp that is off is off. */
  const lights = new Set();
  /** @type {(label:string, seconds:number, keys:[number, Record<string,number>][]) => any} */
  const act = (label, seconds, keys) => ({
    label, seconds,
    keys: keys.map(([at, joints]) => ({ at, joints: Object.fromEntries(Object.entries(joints).map(([id, v]) => [id, lights.has(id) && v <= 0.03 ? 0 : v])) })),
  });
  /** A light joint (home lit unless `on` is false): its parts show by its value. */
  const lamp = (id, label, parts, on = true, parent) => {
    lights.add(id);
    return J(id, label, 'light', { ...(parent ? { parent } : {}), min: 0, max: 1, home: on ? 1 : 0, parts });
  };
  const V = 'violet';

  // the chip: a violet glass cube on a plinth that bobs, its core glowing, circuit traces running out across the floor
  {
    const cy = 1.3;
    const parts = [box([0, 0.06, 0], [1.6, 0.12, 1.6], 'dark'),
      ...rim(0.135, 0.745, 0.745, 1.5, 1.5, 0.012, 0.012, V, 1),
      box([0, 0.33, 0], [0.76, 0.36, 0.76], mix('dark', 'metal', 0.25)),
      box([0, 0.6, 0], [1.0, 0.1, 1.0], mix('dark', V, 0.8)),
      ...rim(0.655, 0.5, 0.5, 1.04, 1.0, 0.012, 0.012, V, 1)];
    for (const sx of [-0.37, 0.37]) for (const sz of [-0.37, 0.37]) parts.push(box([sx, 0.33, sz], [0.04, 0.36, 0.04], V, { glow: 0.35 }));
    parts.push(box([0, 0.2, 0.385], [0.6, 0.012, 0.012], V, { glow: 0.9 }), box([0, 0.46, 0.385], [0.6, 0.012, 0.012], V, { glow: 0.9 }));
    // the traces: down the plinth, across the base, off its front edge and out over the floor, and out to the left and right
    const T = 0.03, trace = [];
    const t = (at, size) => trace.push(box(at, size, V, { glow: 1 }));
    const dot = (at) => trace.push(P('cylinder', at, [0.07, 0.02, 0.07], V, { glow: 1 }));
    for (const x of [-0.22, 0, 0.22]) t([x, 0.33, 0.388], [T, 0.3, 0.012]);
    for (const x of [-0.22, 0, 0.22]) t([x, 0.152, 0.55], [T, 0.012, 0.7]);
    [-0.22, 0, 0.22].forEach((x, i) => { t([x, 0.075, 0.805], [T, 0.15, 0.012]); t([x, 0.012, 1.15 + i * 0.1], [T, 0.012, 0.7 + i * 0.2]); dot([x, 0.014, 1.5 + i * 0.2 + 0.12]); });
    for (const sgn of [-1, 1]) {
      [-0.25, 0.25].forEach((z, i) => { const L = 0.7 + i * 0.25; t([sgn * (0.8 + L / 2 - 0.02), 0.012, z], [L, 0.012, T]); dot([sgn * (0.8 + L), 0.014, z]); t([sgn * 0.82, 0.075, z], [0.012, 0.15, T]); });
      for (const z of [-0.25, 0.25]) t([sgn * 0.6, 0.152, z], [0.5, 0.012, T]);
    }
    for (const sgn of [-1, 1]) for (const z of [-0.25, 0.25]) t([sgn * 0.385, 0.33, z], [0.012, 0.3, T]);
    // the cube: glass, a neon cage, a gridded lid, a dark front face
    const body = [box([0, cy, 0], [1.3, 1.3, 1.3], mix('dark', V, 0.82))];
    for (const sy of [-1, 1]) for (const sz of [-1, 1]) body.push(box([0, cy + sy * 0.65, sz * 0.65], [1.34, 0.05, 0.05], V, { glow: 1 }));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) body.push(box([sx * 0.65, cy, sz * 0.65], [0.05, 1.3, 0.05], V, { glow: 1 }));
    for (const sy of [-1, 1]) for (const sx of [-1, 1]) body.push(box([sx * 0.65, cy + sy * 0.65, 0], [0.05, 0.05, 1.34], V, { glow: 1 }));
    body.push(box([0, cy + 0.652, 0], [1.2, 0.01, 1.2], 'dark'));
    for (let i = 0; i < 7; i++) { body.push(box([-0.54 + i * 0.18, cy + 0.66, 0], [0.01, 0.006, 1.14], V, { glow: 0.7 })); body.push(box([0, cy + 0.66, -0.54 + i * 0.18], [1.14, 0.006, 0.01], V, { glow: 0.7 })); }
    body.push(box([0, cy, 0.666], [1.1, 1.1, 0.02], 'dark'));
    body.push(box([0, cy, 0.678], [1.06, 1.06, 0.006], mix('dark', V, 0.5)));
    const core = [];
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 5; k++) core.push(box([sx * 0.668, cy - 0.4 + k * 0.2, 0], [0.012, 0.03, 0.8 - 0.1 * (k % 2)], V, { glow: 1 }));
      core.push(box([sx * 0.668, cy, 0], [0.012, 0.34, 0.34], 'white', { glow: 0.9 }));
    }
    for (let k = 0; k < 5; k++) core.push(box([0, cy - 0.4 + k * 0.2, -0.668], [0.8 - 0.1 * (k % 2), 0.03, 0.012], V, { glow: 1 }));
    core.push(box([0, cy, -0.668], [0.34, 0.34, 0.012], 'white', { glow: 0.9 }));
    const c = (bob, core, traces) => ({ bob, core, traces });
    types['sv-chip'] = {
      label: 'AI model chip', meaning: "The AI model's chip: a glowing violet glass cube on a plinth, its circuit traces running out across the floor.", labelHeight: 2.55,
      parts, faces: [{ id: 'front', at: [0, cy, 0.69], size: [1.0, 1.0], joint: 'bob' }],
      rig: { joints: [lamp('traces', 'Circuit traces', trace),
        J('bob', 'Cube bob', 'prismatic', { axis: 'y', at: [0, cy, 0], min: 0, max: 0.18, home: 0, parts: body }),
        lamp('core', 'Core glow', core, true, 'bob')],
      actions: { run: act('The chip bobs and its glow pulses', 3, [[0, c(0, 1, 1)], [0.25, c(0.1, 0.4, 0.45)], [0.5, c(0.17, 1, 1)], [0.75, c(0.1, 0.4, 0.45)], [1, c(0, 1, 1)]]) } },
    };
  }

  // the lab bench: a dark bench with glowing flasks, a test-tube rack, a pipette that dips and a small screen
  {
    const benchTop = rim(0.935, 0.99, 0.43, 2.0, 0.9, 0.03, 0.012, 'edge', 1);
    benchTop.push(benchTop.splice(2, 1)[0]); // the left strip comes before the right
    const parts = [box([0, 0.44, 0], [1.9, 0.88, 0.8], 'dark'),
      box([0, 0.9, 0], [2.0, 0.06, 0.9], mix('dark', 'slate', 0.3)),
      ...benchTop,
      box([0, 0.1, 0.405], [1.9, 0.02, 0.012], 'edge', { glow: 0.9 }), box([0, 0.8, 0.405], [1.9, 0.02, 0.012], 'edge', { glow: 0.9 }),
      box([0, 0.04, 0], [1.96, 0.08, 0.86], mix('dark', 'bg', 0.4)),
      // drawer lines and the sign panel
      box([0.5, 0.45, 0.405], [0.7, 0.012, 0.01], 'slate', { glow: 0.3 }), box([0.5, 0.2, 0.405], [0.7, 0.012, 0.01], 'slate', { glow: 0.3 }),
      box([0.15, 0.45, 0.405], [0.012, 0.7, 0.01], 'slate', { glow: 0.3 }), box([0.85, 0.45, 0.405], [0.012, 0.7, 0.01], 'slate', { glow: 0.3 }),
      box([-0.6, 0.5, 0.4], [0.5, 0.5, 0.012], mix('dark', 'edge', 0.9)),
      box([-0.6, 0.5, 0.418], [0.54, 0.54, 0.01], 'edge', { glow: 0 })];
    const blue = mix('blue', 'dark', 0.35);
    // three flasks (the glowing liquid in each is its own light joint)
    const liq = [];
    for (const x of [-0.75, -0.45, -0.15]) {
      parts.push(P('cone', [x, 1.04, 0.05], [0.14, 0.22, 0.14], blue, { glow: 0.12, taper: 0.25 }));
      parts.push(P('cylinder', [x, 1.2, 0.05], [0.04, 0.12, 0.04], blue, { glow: 0.12 }));
      parts.push(P('ring', [x, 1.265, 0.05], [0.05, 0.012, 0.05], 'ice', { glow: 0.5 }));
      parts.push(P('cylinder', [x, 0.945, 0.05], [0.14, 0.012, 0.14], 'blue', { glow: 0.6 }));
      liq.push(P('cone', [x, 0.995, 0.05], [0.138, 0.1, 0.138], 'dot', { glow: 1, taper: 0.62 }));
    }
    // the rack and four tubes
    parts.push(box([0.35, 0.965, 0.1], [0.5, 0.03, 0.16], 'slate'), box([0.35, 1.13, 0.1], [0.5, 0.03, 0.16], 'slate'));
    for (const sx of [-0.23, 0.23]) parts.push(box([0.35 + sx, 1.04, 0.1], [0.025, 0.15, 0.14], 'metal'));
    for (let i = 0; i < 4; i++) {
      const x = 0.2 + i * 0.1333;
      parts.push(P('cylinder', [x, 1.07, 0.1], [0.022, 0.2, 0.022], blue, { glow: 0.15 }));
      parts.push(P('cylinder', [x, 1.0, 0.1], [0.019, 0.06, 0.019], i % 2 === 0 ? 'dot' : 'teal', { glow: 0.9 }));
    }
    // the screen, framed in light, and the pipette stand
    parts.push(box([0.72, 1.0, -0.28], [0.2, 0.1, 0.2], 'slate'), box([0.72, 1.15, -0.3], [0.05, 0.3, 0.05], 'metal'),
      box([0.72, 1.5, -0.3], [0.6, 0.42, 0.05], 'dark'),
      box([0.72, 1.72, -0.3], [0.6, 0.012, 0.052], 'edge', { glow: 1 }), box([0.72, 1.28, -0.3], [0.6, 0.012, 0.052], 'edge', { glow: 1 }),
      box([0.42, 1.5, -0.3], [0.012, 0.42, 0.052], 'edge', { glow: 1 }), box([1.02, 1.5, -0.3], [0.012, 0.42, 0.052], 'edge', { glow: 1 }),
      box([-0.45, 0.93, -0.32], [0.2, 0.05, 0.2], 'slate'), P('cylinder', [-0.45, 1.4, -0.32], [0.025, 1.0, 0.025], 'metal'),
      box([-0.45, 1.56, -0.14], [0.04, 0.05, 0.4], 'metal'), box([-0.45, 1.56, 0.04], [0.07, 0.07, 0.07], 'slate'));
    const pip = [P('cylinder', [-0.45, 1.4, 0.05], [0.012, 0.28, 0.012], 'white', { glow: 0.35 }), P('sphere', [-0.45, 1.56, 0.05], [0.03, 0.04, 0.03], 'edge', { glow: 0.8 }),
      P('cone', [-0.45, 1.255, 0.05], [0.011, 0.03, 0.011], 'ice', { glow: 0.8, taper: 0.3 })];
    const l = (a, b, c, p) => ({ liquid0: a, liquid1: b, liquid2: c, pipette: p });
    types['sv-lab-bench'] = {
      label: 'Programmable lab bench', meaning: 'A programmable lab: a dark bench with glowing flasks, a test-tube rack, a pipette arm and a small screen.', labelHeight: 2.0,
      parts, faces: [{ id: 'screen', at: [0.72, 1.5, -0.272], size: [0.5, 0.35] }, { id: 'sign', at: [-0.6, 0.5, 0.428], size: [0.4, 0.4] }],
      rig: { joints: [...liq.map((p, n) => lamp('liquid' + n, 'Glowing liquid ' + (n + 1), [p])),
        J('pipette', 'Pipette dip', 'prismatic', { axis: '-y', at: [-0.45, 1.56, 0.05], min: 0, max: 0.12, home: 0, parts: pip })],
      actions: { run: act('Liquids glow up and the pipette dips', 3, [[0, l(1, 1, 1, 0)], [0.2, l(0.25, 0.25, 0.25, 0.08)], [0.45, l(1, 0.4, 0.25, 0)], [0.6, l(0.4, 1, 0.5, 0.12)], [0.8, l(1, 0.5, 1, 0)], [1, l(1, 1, 1, 0)]]) } },
    };
  }

  // the terminal: a standing console with an angled screen in a cyan-edged dark frame; its parts are placed in the screen's tilt
  {
    const rx = -0.35, c = [0, 1.17, 0];
    /** a point (x, y, z) in the screen's own frame, tilted about x by rx around c, as a world position */
    const tilt = (cc, loc) => { const [x, y, z] = loc, cs = Math.cos(rx), sn = Math.sin(rx); return [cc[0] + x, cc[1] + y * cs - z * sn, cc[2] + y * sn + z * cs]; };
    const sb = (loc, size, color, glow) => box(tilt(c, loc), size, color, { ...(glow !== undefined ? { glow } : {}), rotate: [rx, 0, 0] });
    const parts = [box([0, 0.05, 0], [1.0, 0.1, 0.7], 'dark'), ...rim(0.105, 0.48, 0.33, 0.96, 0.66, 0.012, 0.012, 'dot', 1),
      box([0, 0.55, -0.1], [0.36, 0.9, 0.28], mix('dark', 'slate', 0.2)),
      box([-0.1, 0.55, 0.05], [0.012, 0.8, 0.012], 'dot', { glow: 1 }), box([0.1, 0.55, 0.05], [0.012, 0.8, 0.012], 'dot', { glow: 1 }),
      box([0, 0.97, 0.04], [0.9, 0.05, 0.36], mix('dark', 'slate', 0.2)),
      box([0, 0.998, 0.04], [0.86, 0.008, 0.32], 'bg'),
      sb([0, 0, -0.06], [1.0, 0.7, 0.08], 'dark'),
      sb([0, 0.0, -0.1], [0.8, 0.6, 0.04], 'slate')];
    for (let i = 0; i < 5; i++) parts.push(box([-0.3 + i * 0.15, 1.0, 0.1], [0.1, 0.012, 0.07], 'dot', { glow: 0.3 }));
    for (let i = 0; i < 6; i++) parts.push(box([-0.35 + i * 0.14, 1.0, 0.01], [0.1, 0.012, 0.07], 'dot', { glow: 0.3 }));
    // the console's status light round its screen: dim at rest, flashing in its run
    const edge = [sb([0, 0.34, 0.0], [1.0, 0.03, 0.1], 'dot', 0.5), sb([0, -0.34, 0], [1.0, 0.03, 0.1], 'dot', 0.5),
      sb([-0.485, 0, 0], [0.03, 0.7, 0.1], 'dot', 0.5), sb([0.485, 0, 0], [0.03, 0.7, 0.1], 'dot', 0.5)];
    const cur = [sb([-0.26, -0.06, 0.025], [0.07, 0.12, 0.01], 'dot', 1)];
    const nrm = tilt([0, 0, 0], [0, 0, 0.07]);
    const k = (cursor, edge) => ({ cursor, edge });
    types['sv-terminal'] = {
      label: 'Coding agent terminal', meaning: 'A standing console with an angled screen in a cyan-edged dark frame: where a coding agent types its commands.', labelHeight: 1.95,
      parts, faces: [{ id: 'screen', at: [c[0] + nrm[0], c[1] + nrm[1] + 0.0, c[2] + nrm[2]], size: [0.9, 0.6], rotate: [rx, 0, 0] }],
      rig: { joints: [lamp('edge', 'Console edge', edge), lamp('cursor', 'Cursor bar', cur)],
        actions: { run: act('Cursor blinks twice, edge flashes', 2.4, [[0, k(1, 1)], [0.15, k(0.03, 0.4)], [0.3, k(1, 1)], [0.5, k(0.03, 0.4)], [0.65, k(1, 1)], [0.85, k(1, 0.5)], [1, k(1, 1)]]) } },
    };
  }

  // the beacon: a warning beacon on a pole, a red-edged triangle sign that shakes and a lamp that spins and flashes
  {
    const RED = 'stop';
    const parts = [box([0, 0.04, 0], [0.5, 0.08, 0.5], 'dark'), ...rim(0.09, 0.19, 0.19, 0.4, 0.4, 0.012, 0.012, RED, 1),
      P('cylinder', [0, 0.17, 0], [0.14, 0.1, 0.14], 'metal'),
      P('cylinder', [0, 1.2, -0.02], [0.06, 2.2, 0.06], mix('metal', 'dark', 0.5)), P('cylinder', [0, 0.55, -0.02], [0.065, 0.12, 0.065], RED, { glow: 0.5 }), P('cylinder', [0, 0.85, -0.02], [0.065, 0.12, 0.065], RED, { glow: 0.5 }), P('cylinder', [0, 1.15, -0.02], [0.065, 0.12, 0.065], RED, { glow: 0.5 }),
      P('cylinder', [0, 2.28, -0.02], [0.09, 0.1, 0.09], 'metal'),
      P('cylinder', [0, 2.36, -0.02], [0.13, 0.06, 0.13], 'dark')];
    for (const sx of [-0.2, 0.2]) for (const sz of [-0.2, 0.2]) parts.push(P('cylinder', [sx, 0.1, sz], [0.03, 0.04, 0.03], 'slate'));
    for (let i = 0; i < 4; i++) parts.push(box([-0.15 + i * 0.1, 0.092, 0.2], [0.05, 0.01, 0.012], 'gold', { glow: 0.8 }));
    const y0 = 1.45, H = 0.86, W = 0.96;
    const sign = [P('wedge', [0, y0 + H / 2, 0.0], [W, H, 0.05], RED, { glow: 1, apex: 0.5 }),
      // the outer neon, slightly larger and behind the plate
      P('wedge', [0, y0 + H / 2 + 0.0, -0.03], [W + 0.1, H + 0.1, 0.04], mix(RED, 'dark', 0.5), { glow: 0.3, apex: 0.5 }),
      P('wedge', [0, y0 + 0.05 + 0.34, 0.03], [0.82, 0.68, 0.04], 'dark', { apex: 0.5 }),
      box([0, y0 + 0.46, 0.056], [0.07, 0.28, 0.01], RED, { glow: 1 }),
      P('cylinder', [0, y0 + 0.2, 0.056], [0.04, 0.012, 0.04], RED, { glow: 1, rotate: [R90, 0, 0] })];
    parts.push(P('cylinder', [0, 2.43, -0.02], [0.11, 0.1, 0.11], mix(RED, 'dark', 0.35), { glow: 0.5 }));
    const beam = [box([0.12, 2.46, -0.02], [0.2, 0.06, 0.07], RED, { glow: 1 }), box([-0.12, 2.46, -0.02], [0.2, 0.06, 0.07], 'white', { glow: 0.9 }),
      P('cylinder', [0, 2.46, -0.02], [0.04, 0.12, 0.04], RED, { glow: 1 })];
    const lampParts = [P('sphere', [0, 2.47, -0.02], [0.12, 0.1, 0.12], RED, { glow: 0.85 })];
    const s = (spin, lamp, sign) => ({ spin, lamp, sign });
    types['sv-beacon'] = {
      label: 'Consequential action beacon', meaning: 'A warning beacon on a pole: a red-edged triangle sign and a spinning red lamp that mark a consequential action.', labelHeight: 2.85,
      parts, faces: [{ id: 'sign', at: [0, y0 + 0.4, 0.075], size: [0.9, 0.8], joint: 'sign' }],
      rig: { joints: [J('sign', 'Sign shake', 'revolute', { axis: 'z', at: [0, 1.7, 0], min: -8, max: 8, home: 0, parts: sign }),
        J('spin', 'Lamp spin', 'revolute', { axis: 'y', at: [0, 2.46, -0.02], min: 0, max: 1440, home: 0, parts: beam }),
        lamp('lamp', 'Alarm lamp', lampParts)],
      actions: { run: act('Lamp spins and flashes, sign shakes', 2.6, [[0, s(0, 1, 0)], [0.15, s(200, 0.2, 6)], [0.3, s(420, 1, -6)], [0.45, s(660, 0.2, 5)], [0.6, s(900, 1, -5)], [0.8, s(1200, 0.2, 3)], [1, s(1440, 1, 0)]]) } },
    };
  }

  // the server: a dark rack of four units, each with a green status lamp and a red breach lamp; the lamps are a light joint each
  {
    const parts = [box([0, 0.05, 0], [0.84, 0.1, 0.84], 'dark'), ...rim(0.101, 0.4, 0.4, 0.8, 0.8, 0.012, 0.012, 'ice', 0.9),
      box([0, 1.0, 0], [0.8, 1.8, 0.78], 'dark'), box([0, 1.96, 0], [0.84, 0.08, 0.84], mix('dark', 'slate', 0.6)),
      ...rim(2.005, 0.4, 0.4, 0.8, 0.8, 0.012, 0.012, 'ice', 0.9)];
    for (const sx of [-0.4, 0.4]) for (const sz of [-0.39, 0.39]) parts.push(box([sx, 1.0, sz * 0.99], [0.025, 1.8, 0.025], 'ice', { glow: 0.8 }));
    const green = [], red = [];
    for (let i = 0; i < 4; i++) {
      const y = 0.3 + i * 0.34;
      parts.push(box([0, y, 0.395], [0.7, 0.29, 0.03], GLASS),
        box([0, y + 0.15, 0.4], [0.7, 0.012, 0.035], 'white', { glow: 0.85 }), box([0, y - 0.15, 0.4], [0.7, 0.012, 0.035], 'ice', { glow: 0.6 }),
        box([-0.1, y + 0.04, 0.413], [0.44, 0.018, 0.01], 'bg'), box([-0.1, y - 0.04, 0.413], [0.44, 0.018, 0.01], 'bg'),
        P('sphere', [0.22, y, 0.412], [0.026, 0.026, 0.012], 'shadow'), P('sphere', [0.3, y, 0.412], [0.026, 0.026, 0.012], 'shadow'));
      for (let k = 0; k < 4; k++) parts.push(box([-0.28 + k * 0.06, y - 0.09, 0.413], [0.04, 0.025, 0.008], 'slate', { glow: 0.2 }));
      green.push(P('sphere', [0.22, y, 0.416], [0.03, 0.03, 0.016], 'ok', { glow: 1 }));
      red.push(P('sphere', [0.3, y, 0.416], [0.03, 0.03, 0.016], 'stop', { glow: 1 }));
    }
    parts.push(box([0, 1.72, 0.395], [0.7, 0.46, 0.03], mix('dark', 'slate', 0.25)));
    // the run: the four green lamps blink in a staggered wave; the breach: green goes out, red lights
    const run = [0, 0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84, 1].map((u) => {
      /** @type {Record<string,number>} */
      const d = {};
      for (let n = 0; n < 4; n++) { const x = Math.round((u * 4 - n * 0.5) * 2); d['g' + n] = u > 0 && u < 1 && ((x % 2) + 2) % 2 === 1 ? 0.1 : 1; }
      for (let n = 0; n < 4; n++) d['r' + n] = 0.03;
      return /** @type {[number, Record<string,number>]} */ ([u, d]);
    });
    const breach = [[0, 1, 0.03], [0.2, 0.1, 0.5], [0.35, 0.03, 0.1], [0.5, 0.03, 1], [0.7, 0.03, 0.3], [1, 0.03, 1]].map(([u, gs, rs]) => {
      /** @type {Record<string,number>} */
      const d = {};
      for (let n = 0; n < 4; n++) { d['g' + n] = Math.max(0.03, gs); d['r' + n] = rs; }
      return /** @type {[number, Record<string,number>]} */ ([u, d]);
    });
    const joints = [...green.map((p, n) => lamp('g' + n, 'Green lamp ' + (n + 1), [p])), ...red.map((p, n) => lamp('r' + n, 'Red lamp ' + (n + 1), [p], false))];
    types['sv-server'] = {
      label: 'Real system server', meaning: 'A dark server rack with four units, each with green status lamps and red breach lamps: a real system.', labelHeight: 2.3,
      parts, faces: [{ id: 'badge', at: [0, 1.72, 0.415], size: [0.4, 0.4] }],
      rig: { joints, actions: { run: act('Lamps blink as work lands', 2.4, run), breach: act('Breach: green out, red lit', 2.4, breach) } },
    };
  }

  // the intruder: a hooded figure in a long dark cloak, the face hidden, only two narrow red eyes glowing; it leans in
  {
    const cl = mix('dark', 'slate', 0.55);
    const c = [P('cone', [0, 0.66, 0], [0.4, 1.32, 0.3], cl, { taper: 0.34 }),
      P('cone', [0, 0.2, 0], [0.44, 0.4, 0.34], 'dark', { taper: 0.9 }),
      P('sphere', [0, 1.33, 0], [0.4, 0.16, 0.24], cl),
      P('sphere', [0, 1.52, -0.02], [0.27, 0.3, 0.27], cl),
      P('cone', [0, 1.66, -0.1], [0.22, 0.34, 0.22], cl, { taper: 0.12, rotate: [-0.35, 0, 0] }),
      P('sphere', [0, 1.52, 0.1], [0.17, 0.2, 0.14], 'bg'),
      P('ring', [0, 1.52, 0.15], [0.19, 0.025, 0.22], 'stop', { glow: 1, rotate: [R90, 0, 0] }),
      box([-0.33, 1.15, 0.04], [0.1, 0.55, 0.14], cl, { rotate: [0, 0, 0.15] }), box([0.33, 1.15, 0.04], [0.1, 0.55, 0.14], cl, { rotate: [0, 0, -0.15] }),
      box([0, 0.9, 0.29], [0.02, 0.9, 0.012], 'stop', { glow: 0.6, rotate: [-0.0, 0, 0] })];
    const eyes = [box([-0.065, 1.53, 0.19], [0.075, 0.016, 0.02], 'stop', { glow: 1, rotate: [0, 0, -0.15] }), box([0.065, 1.53, 0.19], [0.075, 0.016, 0.02], 'stop', { glow: 1, rotate: [0, 0, 0.15] }),
      box([-0.065, 1.53, 0.21], [0.04, 0.008, 0.01], 'white', { glow: 0.9 }), box([0.065, 1.53, 0.21], [0.04, 0.008, 0.01], 'white', { glow: 0.9 })];
    const parts = [P('cylinder', [0, 0.01, 0], [0.5, 0.02, 0.4], mix('dark', 'stop', 0.15), { glow: 0.15 }), P('ring', [0, 0.025, 0], [0.5, 0.01, 0.4], 'stop', { glow: 0.7 })];
    const i = (eye, lean) => ({ eye0: eye, eye1: eye, lean });
    types['sv-intruder'] = {
      label: 'Intruder', meaning: 'A hooded intruder in a long dark cloak: the face hidden in shadow, only two narrow red eyes glowing.', labelHeight: 2.1,
      parts, rig: { joints: [J('lean', 'Lean forward', 'revolute', { axis: 'x', at: [0, 0.05, 0], min: -20, max: 20, home: 0, parts: c }),
        ...[0, 1].map((n) => lamp('eye' + n, 'Eye ' + (n + 1), [eyes[n], eyes[n + 2]], false, 'lean'))],
      actions: { run: act('Eyes ignite and it leans in', 2.6, [[0, i(0.03, 0)], [0.2, i(1, 0)], [0.3, i(0.03, 2)], [0.4, i(0.4, 6)], [0.5, i(1, 12)], [0.75, i(1, 12)], [1, i(0.03, 0)]]) } },
    };
  }
  const cloak = (/** @type {any} */ p) => (typeof p.color === 'object' || p.color === 'dark' ? 'matte' : undefined);
  dress(types['sv-chip']); dress(types['sv-lab-bench']); dress(types['sv-server']);
  dress(types['sv-terminal'], { own: (p) => (p.size[1] === 0.012 && p.size[2] === 0.07 ? 'insulating-collar' : undefined) });
  dress(types['sv-beacon'], { lit: ['spin'] });
  dress(types['sv-intruder'], { own: (p) => (p.mesh !== 'ring' && !p.glow ? cloak(p) : undefined) });
  return { $schema: SCHEMA, types };
}

// ============================== write ==============================
const outDir = process.argv[2] ? path.resolve(process.argv[2]) : path.join(HERE, '..', 'data', 'objects');
fs.mkdirSync(outDir, { recursive: true });
for (const [name, file] of /** @type {[string, any][]} */ ([['hub', hub()], ['sources', sources()], ['signals', signals()]])) {
  const out = path.join(outDir, `sovereignty-${name}.json`);
  const text = JSON.stringify(file, null, 1);
  fs.writeFileSync(out, text + '\n');
  console.log(`wrote ${out} (${Object.keys(file.types).length} types)`);
}
