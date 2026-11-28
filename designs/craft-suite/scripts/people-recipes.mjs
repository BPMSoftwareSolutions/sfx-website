// @ts-check
/**
 * The night shift's three people as SolidCraft recipes: sculpted, anatomically proportioned figures in real workwear, one body per segment of the
 * rig that carries them (designs/scene-layer/data/objects/motorworks-people.json, a recipe: each joint carries the bodies whose names begin with its
 * prefix, Torso- on the torso, Left-hand- on the left forearm), modelled where each stands at home in the type's frame
 * (millimetres: the type's metres x 1000, y up, front +z). A body is a loft through sections (ellipses where the surface must be smooth, polygons where
 * it is small or flat) so the body plan is data: this file holds the proportions, the workwear and the details, and writes the recipes.
 *
 * A body's name starts with the joint that carries it, which is how the generator hangs it on the rig: Pelvis (the root), Torso (body), Head, Mouth,
 * Left-arm, Right-arm, Left-forearm, Right-forearm, Left-hand and Right-hand (the forearm's, or the wrist's for the thermal technician), Left-leg,
 * Right-leg, Tool (the right forearm's), Imager (the wrist's).
 *
 *   node designs/craft-suite/scripts/people-recipes.mjs            write data/recipes/solidcraft-mw-<person>.json for the three people
 *   node designs/craft-suite/scripts/people-recipes.mjs <dir>      write them into <dir> instead (a draft to preview with craft.mjs --preview)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PI = Math.PI;

/** What each person is: the build the type's joints were set from (the same numbers as the generator's peopleFigure), and who they are. */
const PEOPLE = {
  'winding-technician': {
    title: 'Winding technician in solids', H: 1.68, hw: 0.082, sw: 0.185, thR: 0.07, shR: 0.05, hipRx: 0.152, hipRz: 0.098, waistRx: 0.128, waistRz: 0.088,
    chestRx: 0.165, chestRz: 0.1, headFwd: 0.012, hs: 0.95, armR: 0.043, build: 'her',
    about: 'A woman of about 1.68 m in navy coveralls with a reflective chest band, safety glasses and a tied-back bun, white work gloves and a lacing tool.',
  },
  'rotor-rigger': {
    title: 'Rotor rigger in solids', H: 1.8, hw: 0.108, sw: 0.245, thR: 0.088, shR: 0.062, hipRx: 0.2, hipRz: 0.125, waistRx: 0.195, waistRz: 0.13,
    chestRx: 0.232, chestRz: 0.135, headFwd: 0.04, hs: 1.02, armR: 0.055, build: 'him',
    about: 'A broad, slightly stooped man of about 1.8 m with a full beard, a flat cap, round glasses, a navy work shirt and trousers, kneepads and white gloves.',
  },
  'thermal-technician': {
    title: 'Thermal technician in solids', H: 1.78, hw: 0.1, sw: 0.235, thR: 0.088, shR: 0.064, hipRx: 0.19, hipRz: 0.125, waistRx: 0.185, waistRz: 0.125,
    chestRx: 0.222, chestRz: 0.13, headFwd: 0.005, hs: 1.0, armR: 0.046, build: 'him',
    about: 'A tall, lean man of about 1.78 m in navy coveralls with reflective sleeve and leg bands, a ball cap with a long brim, glasses, a short beard and a thermal imager.',
  },
};

/** Bodies drawn through fewer sections than their data lists: a loft costs about a thousand vertices a section, so a body keeps only as many as its shape needs. */
/** Bodies under cloth or hair, or small and dark, drawn through polygon sections of 48 sides: smooth at viewing size, a third of a smooth section's vertices. */
const KIND = { 'Head-hair': 'p48', 'Head-bun': 'p48', 'Head-cap-crown': 'p48', 'Head-cap-peak': 'p32', 'Head-cap-brim': 'p32', 'Pelvis-hips': 'p48', 'leg-boot-foot': 'p48', 'leg-boot-shaft': 'p48', 'Head-beard-chin': 'p48' };

const THIN = {
  'Head-hair': 5, 'Head-bun': 3, 'Head-cap-crown': 4, 'Head-cap-peak': 2, 'Head-cap-brim': 3, 'Head-beard-chin': 4, 'Head-ear-Left': 3, 'Head-ear-Right': 3, 'Torso-zip-tape': 3, 'Torso-placket': 3,
  'Torso-body': [0, 2, 3, 4, 5, 6], 'leg-trouser': [0, 1, 3, 4, 6, 7], 'leg-boot-shaft': 2, 'leg-boot-foot': [0, 2, 4], 'arm-sleeve': [0, 1, 2, 3, 5, 6], 'forearm-sleeve': [0, 2, 4],
  'Torso-collar-Left': 3, 'Torso-collar-Right': 3,
};

/** Looks: colour and the physical response SolidCraft keeps on a body. */
const LOOK = {
  twill: ['#1D2B4C', 0.86, 0], twillDark: ['#141F38', 0.88, 0], twillShirt: ['#283A60', 0.85, 0], twillPants: ['#18233E', 0.87, 0],
  skinLight: ['#E2B393', 0.55, 0], skinTan: ['#C4906E', 0.58, 0], skinBrown: ['#8A5B3E', 0.55, 0],
  lip: ['#B5685F', 0.45, 0], lipTan: ['#A5594F', 0.45, 0], lipBrown: ['#6E3A32', 0.45, 0], mouth: ['#3A1A1A', 0.6, 0], teeth: ['#EDEAE0', 0.35, 0],
  eyeWhite: ['#F1F0EC', 0.3, 0], irisBrown: ['#4A3022', 0.25, 0], irisBlue: ['#5D7C96', 0.25, 0], irisDark: ['#241810', 0.25, 0], pupil: ['#050505', 0.2, 0],
  hairDark: ['#2B1D15', 0.55, 0], hairGrey: ['#5C5853', 0.6, 0], hairBlack: ['#17110D', 0.55, 0],
  beardSalt: ['#6B635B', 0.7, 0], beardDark: ['#241A14', 0.7, 0],
  glove: ['#ECEBE6', 0.82, 0], boot: ['#111214', 0.45, 0], rubber: ['#0B0B0C', 0.92, 0], leather: ['#2A2321', 0.5, 0],
  tape: ['#CDD2D8', 0.3, 0.35], metal: ['#B9BEC6', 0.3, 1], brass: ['#C6A04A', 0.35, 1], lens: ['#C6D8E6', 0.06, 0], lensTint: ['#7C8A96', 0.08, 0],
  capNavy: ['#17233F', 0.88, 0], capCharcoal: ['#2D3035', 0.88, 0], capBrimNavy: ['#121B30', 0.7, 0],
  yellow: ['#E3B21F', 0.4, 0], imager: ['#2B2F35', 0.55, 0], imagerGlass: ['#2A1740', 0.1, 0], screen: ['#07090C', 0.15, 0],
  plastic: ['#0F1114', 0.5, 0], rope: ['#EDEDE8', 0.85, 0], pocket: ['#1A2744', 0.87, 0], gold: ['#D9A721', 0.35, 0], blue: ['#2D5FA8', 0.4, 0], white: ['#F2F2EE', 0.5, 0],
  red: ['#C23B30', 0.4, 0], padNavy: ['#15171C', 0.8, 0],
};

/**
 * The recipe of one person.
 * @param {string} id @param {typeof PEOPLE['winding-technician']} o
 */
function personRecipe(id, o) {
  /** @type {any[]} */
  const steps = [];
  /** @type {Map<string, string>} */
  const bodies = new Map();
  let n = 0;
  const k = o.H / 1.65;
  const Y = (/** @type {number} */ v) => v * k;
  const mm = (/** @type {number} */ v) => Math.round(v * 1e5) / 100; // metres to millimetres, to 0.01
  const hipY = Y(0.865), kneeY = Y(0.47), shY = Y(1.267), neckY = Y(1.4);
  const hs = o.hs, hc = neckY + 0.112 * hs + 0.004, ua = Y(0.29), fa = Y(0.26), elbowY = shY - ua, wristY = elbowY - fa;
  const lean = (o.headFwd - 0.01) * 0.8, hz = o.headFwd * 0.9;
  const cz0 = (/** @type {number} */ y) => lean * Math.max(0, (y - Y(0.95)) / Y(0.45)) ** 1.5;
  const lerp = (/** @type {number[][]} */ tab, /** @type {number} */ t, /** @type {number} */ col) => {
    if (t <= tab[0][0]) return tab[0][col];
    for (let i = 1; i < tab.length; i++) if (t <= tab[i][0]) { const a = tab[i - 1], b = tab[i], f = (t - a[0]) / (b[0] - a[0]); return a[col] + f * (b[col] - a[col]); }
    return tab[tab.length - 1][col];
  };

  // ---- the SolidCraft DSL: a body is a loft through sections -------------------------------------------------------------------------------------
  // SolidCraft's world is Z up and exports to glTF as (x, z, -y): the model's y (height) is its z, and its front (+z) is its -y. So a section across the
  // height is drawn on the XY plane at its height, one across the depth on XZ at minus its depth, and one across the width on YZ at its width.
  /**
   * A section's sketch: shape 'e' ellipse, 'p<N>' polygon, 'r' rectangle, 'rr' rounded rectangle; centre c and radii r in metres, in the axis's own
   * pair of world coordinates (y: x,z; z: x,y; x: y,z); a hole is a smaller concentric shape.
   * @param {'x'|'y'|'z'} axis @param {number} t @param {string} kind @param {number[]} c @param {number[]} r @param {number} rad @param {number[]|undefined} hole
   */
  function section(axis, t, kind, c, r, rad, hole) {
    const name = `s${n++}`;
    const plane = axis === 'y' ? 'XY' : axis === 'z' ? 'XZ' : 'YZ', off = axis === 'z' ? -t : t;
    const [cx, cy] = axis === 'x' ? [-mm(c[1]), mm(c[0])] : [mm(c[0]), -mm(c[1])];
    steps.push({ command: 'sketch.create', params: { plane, offset: mm(off), name } });
    for (const rr of hole ? [r, hole] : [r]) {
      const [a, b] = axis === 'x' ? [mm(rr[1]), mm(rr[0])] : [mm(rr[0]), mm(rr[1])];
      if (kind === 'e') steps.push({ command: 'sketch.ellipse', params: { center: [cx, cy], major: [cx + a, cy], minor_radius: b, axes: false } });
      else if (kind === 'r') steps.push({ command: 'sketch.rectangle.two_point', params: { p0: [cx - a, cy - b], p1: [cx + a, cy + b] } });
      else if (kind === 'rr') steps.push({ command: 'sketch.rectangle.rounded', params: { p0: [cx - a, cy - b], p1: [cx + a, cy + b], radius: mm(rad) } });
      else {
        const m = Number(kind.slice(1));
        const pts = Array.from({ length: m }, (_, i) => [Math.round((cx + a * Math.cos((2 * PI * i) / m)) * 1000) / 1000, Math.round((cy + b * Math.sin((2 * PI * i) / m)) * 1000) / 1000]);
        for (let i = 0; i < m; i++) steps.push({ command: 'sketch.line', params: { points: [pts[i], pts[(i + 1) % m]] } });
      }
    }
    steps.push({ command: 'sketch.finish', params: {} });
    return name;
  }
  /**
   * A body: a loft through sections [t, c0, c1, r0, r1] along an axis (metres).
   * @param {string} name @param {'x'|'y'|'z'} axis @param {number[][]} secs @param {string} look @param {{kind?:string, rad?:number, hole?:number}} [w]
   */
  function loft(name, axis, secs, look, w = {}) {
    const kind = w.kind ?? KIND[name] ?? KIND[name.replace(/^(Left|Right)-/, '')] ?? 'e', thin = THIN[name] ?? THIN[name.replace(/^(Left|Right)-/, '')];
    if (Array.isArray(thin)) secs = thin.filter((i) => i < secs.length).map((i) => secs[i]);
    else if (thin && secs.length > thin) secs = Array.from({ length: thin }, (_, i) => secs[Math.round((i * (secs.length - 1)) / (thin - 1))]);
    const names = secs.map((s) => section(axis, s[0], kind, [s[1], s[2]], [s[3], s[4]], w.rad ?? 0.004, w.hole ? [s[3] * w.hole, s[4] * w.hole] : undefined));
    steps.push({ command: 'solid.loft', params: { sections: names.map((s) => ({ sketch: s })), body_name: name } });
    bodies.set(name, look);
  }
  /**
   * A flat-sided slab along an axis: the rounded rectangle (or the rectangle) of radii r at centre c, from t0 to t1 (and r1 at the far end for a taper).
   * @param {string} name @param {'x'|'y'|'z'} axis @param {number} t0 @param {number} t1 @param {number[]} c @param {number[]} r @param {string} look
   * @param {{rad?:number, r1?:number[], c1?:number[]}} [w]
   */
  function slab(name, axis, t0, t1, c, r, look, w = {}) {
    const kind = w.rad ? 'rr' : 'r';
    loft(name, axis, [[t0, c[0], c[1], r[0], r[1]], [t1, (w.c1 ?? c)[0], (w.c1 ?? c)[1], (w.r1 ?? r)[0], (w.r1 ?? r)[1]]], look, { kind, rad: w.rad });
  }

  // ---- the build ----------------------------------------------------------------------------------------------------------------------------------
  const skinLook = o.build === 'her' ? 'skinLight' : id === 'rotor-rigger' ? 'skinTan' : 'skinBrown';
  const lipLook = o.build === 'her' ? 'lip' : id === 'rotor-rigger' ? 'lipTan' : 'lipBrown';
  const shirt = id === 'rotor-rigger' ? 'twillShirt' : 'twill', pants = id === 'rotor-rigger' ? 'twillPants' : 'twill';
  const { hw, sw, thR, shR, armR } = o;
  // leg sections [y, rx, rz, cz]
  const leg = [
    [Y(0.915), thR * 1.0, thR * 0.98, 0], [Y(0.80), thR * 1.07, thR * 1.05, 0], [Y(0.62), thR * 0.9, thR * 0.9, 0.003], [Y(0.47), thR * 0.74, thR * 0.8, 0.005],
    [Y(0.34), shR * 1.12, shR * 1.12, -0.007], [Y(0.2), shR * 0.93, shR * 0.96, -0.002], [Y(0.105), shR * 0.93 + 0.008, shR * 0.96 + 0.008, 0], [Y(0.075), shR * 0.95 + 0.013, shR * 0.98 + 0.013, 0.001],
  ];
  const legAt = (/** @type {number} */ y, /** @type {number} */ pad = 0) => [lerp(leg, y, 1) + pad, lerp(leg, y, 2) + pad, lerp(leg, y, 3)];
  // torso sections [y, rx, rz, cz]
  const tors = [
    [Y(0.955), o.waistRx, o.waistRz, 0], [Y(1.03), o.waistRx * 0.97, o.waistRz * 0.97, 0.002], [Y(1.17), o.chestRx, o.chestRz, 0.007], [Y(1.24), o.chestRx * 1.01, o.chestRz * 0.92, 0.005],
    [Y(1.285), sw - 0.01, o.chestRz * 0.66, 0.002], [Y(1.345), 0.1, 0.075, 0], [Y(1.405), 0.05, 0.054, 0],
  ].map((s) => [s[0], s[1], s[2], s[3] + cz0(s[0])]);
  const torsAt = (/** @type {number} */ y, /** @type {number} */ pad = 0) => [lerp(tors, y, 1) + pad, lerp(tors, y, 2) + pad, lerp(tors, y, 3)];
  /** The front of the torso at (x, y). */
  const torsoZ = (/** @type {number} */ x, /** @type {number} */ y) => { const [rx, rz, cz] = torsAt(y); return 0.004 + cz + rz * Math.sqrt(Math.max(0.05, 1 - (x / rx) ** 2)); };
  const ring = (/** @type {string} */ name, /** @type {number[][]} */ tab, /** @type {number} */ y0, /** @type {number} */ y1, /** @type {number} */ pad, /** @type {string} */ look, /** @type {number} */ cx = 0, /** @type {string} */ kind = 'p64') => {
    const at = (/** @type {number} */ y) => [lerp(tab, y, 1) + pad, lerp(tab, y, 2) + pad, lerp(tab, y, 3)];
    loft(name, 'y', [y0, y1].map((y) => [y, cx, at(y)[2], at(y)[0], at(y)[1]]), look, { kind });
  };

  // pelvis: the hips the legs and the body pivot on
  loft('Pelvis-hips', 'y', [[Y(0.79), 0, -0.004, o.hipRx * 0.86, o.hipRz * 0.8], [Y(0.88), 0, 0, o.hipRx, o.hipRz], [Y(1.0), 0, 0, o.waistRx, o.waistRz]], pants);
  // body: the torso in its workwear, the neck, and the collar
  loft('Torso-body', 'y', tors.map((s) => [s[0], 0, s[3], s[1], s[2]]), id === 'rotor-rigger' ? shirt : 'twill');
  loft('Torso-neck', 'y', [
    [Y(1.33), 0, cz0(Y(1.33)), 0.056, 0.06], [neckY + 0.02, 0, cz0(Y(1.4)) * 0.8 + hz * 0.3, 0.049, 0.053], [hc - 0.03 * hs, 0, hz * 0.8 + 0.004, 0.044 * hs, 0.05 * hs],
  ], skinLook);

  // ---- legs: one body per segment the leg turns about the hip with ------------------------------------------------------------------------------
  for (const [S, s] of /** @type {const} */ ([['Left', 1], ['Right', -1]])) {
    const x = s * hw, L = `${S}-leg`;
    loft(`${L}-trouser`, 'y', leg.map((p) => [p[0], x, p[3], p[1], p[2]]), pants);
    // a seam down the outer side of the leg
    loft(`${L}-seam`, 'y', [Y(0.9), Y(0.7), Y(0.5), Y(0.3), Y(0.12)].map((y) => { const [rx, rz, cz] = legAt(y); return [y, x + s * (rx + 0.0005), cz, 0.0035, 0.004 + rz * 0.0]; }), 'twillDark', { kind: 'p8' });
    // boot: shaft, foot, toe cap, sole, laces
    loft(`${L}-boot-shaft`, 'y', [[0.045, x, 0, shR * 0.86, shR * 0.92], [0.11, x, 0, shR * 0.85 + 0.003, shR * 0.91 + 0.003], [Y(0.133) + 0.012, x, 0, shR * 0.88 + 0.005, shR * 0.93 + 0.005]], 'boot');
    loft(`${L}-boot-foot`, 'z', [[-0.095, x, 0.05, 0.03, 0.04], [-0.03, x, 0.058, 0.043, 0.056], [0.05, x, 0.052, 0.047, 0.048], [0.14, x, 0.04, 0.044, 0.034], [0.205, x, 0.034, 0.02, 0.02]], 'boot');
    loft(`${L}-boot-toecap`, 'z', [[0.1, x, 0.0485, 0.0475, 0.0425], [0.16, x, 0.040, 0.0445, 0.0345], [0.209, x, 0.034, 0.021, 0.021]], 'rubber', { kind: 'p24' });
    loft(`${L}-boot-sole`, 'y', [[0, x, 0.055, 0.049, 0.15], [0.012, x, 0.055, 0.0505, 0.152], [0.024, x, 0.055, 0.047, 0.147]], 'rubber', { kind: 'p24' });
    slab(`${L}-boot-laces`, 'z', 0.02, 0.1, [x, 0.112], [0.016, 0.0035], 'leather', { c1: [x, 0.092], r1: [0.015, 0.0035] });
    if (id === 'thermal-technician') {
      for (const [b, y] of [['upper', 0.64], ['lower', 0.27]]) ring(`${L}-reflective-${b}`, leg.map((p) => [p[0], p[1], p[2], p[3]]), Y(y) - 0.022, Y(y) + 0.022, 0.0035, 'tape', x);
      // cargo pocket on the left thigh, a flap and a snap
      if (s === 1) {
        const px = x + thR * 0.86, pz = 0.004;
        slab(`${L}-cargo-pocket`, 'x', px - 0.004, px + 0.019, [Y(0.68), pz], [0.075, 0.06], 'pocket', { c1: [Y(0.68), pz], r1: [0.07, 0.056] });
        slab(`${L}-cargo-flap`, 'x', px + 0.012, px + 0.024, [Y(0.745), pz], [0.026, 0.063], 'twillDark');
        loft(`${L}-cargo-snap`, 'x', [[px + 0.023, Y(0.725), pz, 0.006, 0.006], [px + 0.028, Y(0.725), pz, 0.005, 0.005]], 'metal', { kind: 'p10' });
      }
    }
    if (id === 'rotor-rigger') {
      const [krx, krz, kcz] = legAt(kneeY);
      const fz = kcz + krz;
      slab(`${L}-kneepad`, 'z', fz - 0.008, fz + 0.026, [x, kneeY + 0.012], [0.052, 0.067], 'padNavy', { rad: 0.02, r1: [0.047, 0.061] });
      for (const [i, dy] of [[1, 0.1], [2, -0.07]]) ring(`${L}-kneepad-strap-${i}`, leg.map((p) => [p[0], p[1], p[2], p[3]]), kneeY + dy - 0.008, kneeY + dy + 0.008, 0.004, 'leather', x);
      void krx;
    }
  }

  // ---- the torso's workwear ---------------------------------------------------------------------------------------------------------------------
  const zipX = 0;
  const frontPath = (/** @type {number} */ y, /** @type {number} */ x = zipX, /** @type {number} */ out = 0.0015) => torsoZ(x, y) + out;
  if (id === 'rotor-rigger') {
    // open-collared work shirt: collar leaves, button placket, flap pockets, yoke seam, heavy belt
    for (const [S, s] of /** @type {const} */ ([['Left', 1], ['Right', -1]])) {
      loft(`Torso-collar-${S}`, 'y', [[Y(1.388), s * 0.03, 0.062 + lean * 0.9, 0.022, 0.004], [Y(1.37), s * 0.04, 0.074 + lean * 0.9, 0.024, 0.0045], [Y(1.345), s * 0.05, 0.088 + lean * 0.8, 0.022, 0.0045], [Y(1.33), s * 0.056, 0.093 + lean * 0.8, 0.016, 0.0045]], shirt, { kind: 'e' });
    }
    ring('Torso-collar-stand', tors, Y(1.372), Y(1.4), 0.006, shirt, 0);
    loft('Torso-placket', 'y', [Y(1.34), Y(1.2), Y(1.1), Y(1.02), Y(0.97)].map((y) => [y, 0, frontPath(y, 0, 0.003) - 0.0035, 0.018, 0.0045]), 'twillDark', { kind: 'p10' });
    for (let i = 0; i < 5; i++) { const y = Y(1.3 - i * 0.068); loft(`Torso-button-${i + 1}`, 'z', [[frontPath(y, 0, 0.004), 0, y, 0.0065, 0.0065], [frontPath(y, 0, 0.0085), 0, y, 0.0058, 0.0058]], 'white', { kind: 'p10' }); }
    for (const [S, sx] of /** @type {const} */ ([['Left', 0.105], ['Right', -0.105]])) {
      const y = Y(1.17), z = torsoZ(sx, y);
      slab(`Torso-pocket-${S}`, 'z', z - 0.004, z + 0.006, [sx, y], [0.044, 0.046], 'pocket');
      slab(`Torso-pocket-flap-${S}`, 'z', z - 0.004, z + 0.01, [sx, y + 0.045], [0.047, 0.016], 'twillDark');
      loft(`Torso-pocket-button-${S}`, 'z', [[z + 0.009, sx, y + 0.038, 0.0065, 0.0065], [z + 0.0135, sx, y + 0.038, 0.0058, 0.0058]], 'white', { kind: 'p10' });
    }
  } else {
    // coverall: standing collar, a zip down the front, a chest pocket with a flap
    ring('Torso-collar', tors, Y(1.355), Y(1.403), 0.0065, id === 'thermal-technician' ? 'twill' : 'twill', 0);
    loft('Torso-zip-tape', 'y', [Y(1.36), Y(1.28), Y(1.2), Y(1.12), Y(1.05), Y(0.97)].map((y) => [y, 0, frontPath(y, 0, 0.0015) - 0.003, 0.0095, 0.004]), 'twillDark', { kind: 'p10' });
    loft('Torso-zip-teeth', 'y', [Y(1.34), Y(1.2), Y(1.08), Y(0.98)].map((y) => [y, 0, frontPath(y, 0, 0.0025) - 0.0015, 0.0028, 0.0035]), 'metal', { kind: 'p8' });
    slab('Torso-zip-pull', 'z', frontPath(Y(1.335), 0, 0.0035), frontPath(Y(1.335), 0, 0.0075), [0, Y(1.318)], [0.0045, 0.012], 'metal');
  }
  // belts, pockets and the rest, each to its person
  if (id === 'winding-technician') {
    const cy = Y(1.17);
    ring('Torso-reflective-chest', tors, cy - 0.022, cy + 0.022, 0.006, 'tape');
    ring('Torso-reflective-waist', tors, Y(1.025) - 0.009, Y(1.025) + 0.009, 0.005, 'tape');
    const px = 0.075, py = cy + 0.1, pz = torsoZ(px, py);
    slab('Torso-pocket', 'z', pz - 0.004, pz + 0.006, [px, py], [0.04, 0.038], 'pocket');
    slab('Torso-pocket-flap', 'z', pz - 0.004, pz + 0.01, [px, py + 0.035], [0.042, 0.013], 'twillDark');
    slab('Torso-pen', 'z', pz + 0.004, pz + 0.011, [px + 0.02, py + 0.024], [0.0035, 0.026], 'red');
    const bx = -0.07, by = cy + 0.07, bz = torsoZ(bx, by);
    slab('Torso-badge', 'z', bz - 0.002, bz + 0.004, [bx, by], [0.026, 0.036], 'white', { rad: 0.003 });
    slab('Torso-badge-photo', 'z', bz + 0.004, bz + 0.0065, [bx, by + 0.008], [0.016, 0.013], 'blue');
    slab('Torso-badge-clip', 'z', bz - 0.002, bz + 0.005, [bx, by + 0.04], [0.007, 0.006], 'metal');
    // belt, a pouch on it, a tool and a pencil in the pouch
    ring('Torso-belt', tors, Y(0.985) - 0.017, Y(0.985) + 0.017, 0.004, 'leather');
    const bz2 = torsoZ(0, Y(0.985)) + 0.004;
    slab('Torso-buckle', 'z', bz2, bz2 + 0.006, [0, Y(0.985)], [0.022, 0.016], 'metal', { rad: 0.004 });
    const ox = -0.2;
    slab('Torso-pouch', 'x', ox - 0.036, ox + 0.036, [Y(0.935), 0.0], [0.072, 0.062], 'leather', { rad: 0.012, r1: [0.07, 0.062] });
    slab('Torso-pouch-flap', 'x', ox - 0.038, ox + 0.038, [Y(0.99), 0.0], [0.024, 0.066], 'leather');
    loft('Torso-pouch-pencil', 'y', [[Y(1.0), ox - 0.012, 0.02, 0.006, 0.006], [Y(1.06), ox - 0.012, 0.02, 0.006, 0.006]], 'metal', { kind: 'p8' });
    loft('Torso-pouch-driver', 'y', [[Y(1.0), ox + 0.008, 0.045, 0.011, 0.011], [Y(1.05), ox + 0.008, 0.045, 0.011, 0.011], [Y(1.1), ox + 0.008, 0.045, 0.004, 0.004]], 'gold', { kind: 'p10' });
  } else if (id === 'rotor-rigger') {
    ring('Torso-belt', tors, Y(0.985) - 0.02, Y(0.985) + 0.02, 0.005, 'leather');
    const bz = torsoZ(0, Y(0.985)) + 0.005;
    slab('Torso-buckle', 'z', bz, bz + 0.008, [0, Y(0.985)], [0.03, 0.021], 'metal', { rad: 0.004 });
    slab('Torso-buckle-tongue', 'z', bz + 0.006, bz + 0.0095, [0, Y(0.985)], [0.019, 0.012], 'leather');
    // on the belt: a coil of tag line, a tape measure, a radio on the left hip
    for (let i = 0; i < 4; i++) loft(`Torso-tagline-${i + 1}`, 'y', [[Y(0.9) + i * 0.013, 0.215, 0, 0.066, 0.066], [Y(0.9) + i * 0.013 + 0.011, 0.215, 0, 0.066, 0.066]], 'brass', { kind: 'p20', hole: 0.8 });
    slab('Torso-radio', 'z', 0.08, 0.14, [-0.12, Y(0.9)], [0.044, 0.038], 'plastic', { rad: 0.006 });
    loft('Torso-radio-antenna', 'y', [[Y(0.9), -0.145, 0.115, 0.004, 0.004], [Y(0.9) + 0.11, -0.145, 0.115, 0.0035, 0.0035]], 'plastic', { kind: 'p8' });
    slab('Torso-radio-speaker', 'z', 0.14, 0.146, [-0.12, Y(0.9) - 0.01], [0.03, 0.022], 'metal');
    slab('Torso-radio-knob', 'y', Y(0.9) + 0.038, Y(0.9) + 0.05, [-0.1, 0.11], [0.007, 0.007], 'red', { rad: 0.003 });
    slab('Torso-tape-measure', 'x', -0.24, -0.17, [Y(0.935), 0.03], [0.05, 0.035], 'gold', { rad: 0.012 });
    slab('Torso-tape-measure-clip', 'x', -0.245, -0.235, [Y(0.99), 0.03], [0.015, 0.015], 'metal');
  } else {
    // thermal technician's coverall: a cinched waist with a belt, a chest pocket and flap, a reflective back band, a standing collar
    ring('Torso-belt', tors, Y(1.0) - 0.022, Y(1.0) + 0.022, 0.0065, 'twillDark');
    const bz = torsoZ(0, Y(1.0)) + 0.0065;
    slab('Torso-buckle', 'z', bz, bz + 0.006, [0, Y(1.0)], [0.03, 0.018], 'metal', { rad: 0.003 });
    const px = 0.105, py = Y(1.17) + 0.065, pz = torsoZ(px, py);
    slab('Torso-pocket', 'z', pz - 0.004, pz + 0.007, [px, py], [0.05, 0.05], 'pocket');
    slab('Torso-pocket-flap', 'z', pz - 0.004, pz + 0.012, [px, py + 0.048], [0.052, 0.016], 'twillDark');
    loft('Torso-pocket-snap', 'z', [[pz + 0.011, px, py + 0.043, 0.006, 0.006], [pz + 0.0165, px, py + 0.043, 0.005, 0.005]], 'metal', { kind: 'p10' });
    const by = Y(1.1), bz2 = lerp(tors, by, 3) - lerp(tors, by, 2);
    slab('Torso-reflective-back', 'z', bz2 - 0.004, bz2 + 0.001, [0, by + 0.02], [0.14, 0.04], 'tape');
    slab('Torso-radio-clip', 'z', torsoZ(-0.11, Y(1.17)) - 0.003, torsoZ(-0.11, Y(1.17)) + 0.007, [-0.11, Y(1.17) + 0.03], [0.012, 0.02], 'plastic');
  }

  // ---- arms ----------------------------------------------------------------------------------------------------------------------------------------
  const sleeveLook = shirt;
  for (const [S, s] of /** @type {const} */ ([['Left', 1], ['Right', -1]])) {
    const x = s * sw, A = `${S}-arm`, F = `${S}-forearm`, r1 = armR, r2 = armR * 0.8, rw = Math.max(0.03, armR * 0.64);
    loft(`${A}-sleeve`, 'y', [
      [shY + 0.046, x - s * 0.006, 0, 0.022, 0.022], [shY + 0.03, x - s * 0.002, 0, r1 * 0.88, r1 * 0.85], [shY - 0.01, x, 0, r1 * 1.02, r1 * 0.98], [shY - ua * 0.55, x, 0.001, r1 * 0.93, r1 * 0.9],
      [elbowY + 0.03, x, 0.002, r2 * 1.12, r2 * 1.1], [elbowY - 0.012, x, 0.002, r2 * 0.98, r2 * 0.96], [elbowY - 0.028, x, 0.002, r2 * 0.3, r2 * 0.3],
    ], sleeveLook);
    loft(`${A}-seam`, 'y', [shY + 0.02, shY - 0.1, shY - ua * 0.6, elbowY + 0.04].map((y) => [y, x + s * (r1 * 0.97 - (shY - y) * 0.03), 0, 0.0028, 0.004]), 'twillDark', { kind: 'p8' });
    loft(`${F}-sleeve`, 'y', [
      [elbowY + 0.022, x, 0.002, r2 * 0.4, r2 * 0.4], [elbowY - 0.02, x, 0.003, r2 * 1.08, r2 * 1.06], [(elbowY + wristY) / 2, x, 0.0, rw * 1.25, rw * 1.2], [wristY + 0.06, x, 0.0, rw * 1.08, rw * 1.05], [wristY + 0.032, x, 0.0, rw + 0.004, rw + 0.004],
    ], sleeveLook);
    loft(`${F}-cuff`, 'y', [[wristY + 0.052, x, 0, rw + 0.0065, rw + 0.0065], [wristY + 0.014, x, 0, rw + 0.0075, rw + 0.0075]], 'twillDark', { kind: 'p24' });
    if (id === 'thermal-technician') {
      loft(`${A}-reflective`, 'y', [shY - ua * 0.52 + 0.025, shY - ua * 0.52 - 0.025].map((y) => [y, x, 0.0, r1 * 0.93 + 0.0035, r1 * 0.91 + 0.0035]), 'tape', { kind: 'p24' });
      loft(`${F}-reflective`, 'y', [wristY + 0.1 * k + 0.02, wristY + 0.1 * k - 0.02].map((y) => [y, x, 0, rw * 1.1 + 0.004, rw * 1.08 + 0.004]), 'tape', { kind: 'p24' });
    }
  }
  // her chest and his shoulders carry their own detail above; hands now
  /**
   * A gloved hand hanging from the wrist at (x, wy): the gauntlet, a palm with four fingers and a thumb, or a fist closed round a grip through it.
   * @param {string} S @param {number} s @param {number} x @param {number} wy @param {boolean} fist @param {string} joint
   */
  function hand(S, s, x, wy, fist, joint) {
    const H = `${S}-hand`, rw = Math.max(0.03, armR * 0.64);
    void joint;
    loft(`${H}-gauntlet`, 'y', [[wy + 0.024, x, 0, rw + 0.0085, rw + 0.0085], [wy - 0.016, x, 0, rw + 0.0095, rw * 0.95 + 0.0065]], 'glove', { kind: 'p24' });
    const palmEnd = fist ? 0.088 : 0.1;
    loft(`${H}-palm`, 'y', [[wy - 0.008, x, 0.0, rw + 0.004, rw * 0.78 + 0.003], [wy - 0.055, x, 0.002, 0.0425, 0.0205], [wy - palmEnd, x, 0.004, 0.039, 0.019]], 'glove', { kind: 'p24' });
    if (fist) {
      for (let i = 0; i < 4; i++) {
        const y = wy - 0.07 - i * 0.0185;
        const zs = [-0.026, -0.013, 0, 0.013, 0.026].map((d) => [d, 0.031 * Math.sqrt(1 - (d / 0.034) ** 2)]);
        loft(`${H}-finger-${i + 1}`, 'x', zs.map(([d, z]) => [x + d, y, z, 0.0092, 0.0092]), 'glove', { kind: 'p10' });
      }
      loft(`${H}-thumb`, 'x', [[-0.04, 0.012], [-0.025, 0.026], [-0.01, 0.033], [0.006, 0.034]].map(([d, z]) => [x + s * d, wy - 0.045, z, 0.0115, 0.0115]).sort((p, q) => p[0] - q[0]), 'glove', { kind: 'p10' });
      return;
    }
    // four fingers, each a little longer or shorter, hanging relaxed and curling a little forward
    const lens = [0.074, 0.083, 0.077, 0.063];
    for (let i = 0; i < 4; i++) {
      const fx = x + s * (-0.0277 + i * 0.0185), len = lens[i], y0 = wy - 0.088;
      loft(`${H}-finger-${i + 1}`, 'y', [0, 0.55, 1].map((f) => [y0 - f * len, fx, 0.003 + 0.02 * f * f * (len / 0.074), 0.0094 * (1 - 0.3 * f), 0.01 * (1 - 0.28 * f)]), 'glove', { kind: 'p10' });
    }
    loft(`${H}-thumb`, 'y', [[wy - 0.035, x - s * 0.034, 0.008], [wy - 0.075, x - s * 0.048, 0.022], [wy - 0.114, x - s * 0.052, 0.04]].map(([t, cx, cz], i) => [t, cx, cz, 0.0125 - i * 0.0028, 0.0125 - i * 0.0026]), 'glove', { kind: 'p10' });
  }
  const wy = wristY;
  hand('Left', 1, sw, wy, false, 'left-forearm');
  const rightFist = id !== 'rotor-rigger';
  hand('Right', -1, -sw, wy, rightFist, id === 'thermal-technician' ? 'right-wrist' : 'right-forearm');

  // ---- the head: skull and jaw, features, then what each wears ------------------------------------------------------------------------------
  // skull sections [dy, rx, rz, cz], in head units (times hs)
  const sk = [
    [0.114, 0.012, 0.014, -0.012], [0.108, 0.05, 0.062, -0.012], [0.095, 0.067, 0.082, -0.012], [0.07, 0.077, 0.095, -0.012], [0.03, 0.08, 0.099, -0.012], [0.0, 0.078, 0.097, -0.008],
    [-0.03, 0.075, 0.092, -0.002], [-0.06, 0.066, 0.082, 0.006], [-0.09, 0.05, 0.062, 0.018], [-0.108, 0.03, 0.038, 0.03], [-0.115, 0.01, 0.014, 0.033],
  ].map((p) => [p[0] * hs, p[1] * hs * (o.build === 'her' ? 0.95 : 1), p[2] * hs, p[3] * hs]);
  const skAt = (/** @type {number} */ dy, /** @type {number} */ col) => lerp(sk.slice().reverse(), dy, col);
  /** The front of the face at x, dy (metres from the head's middle). */
  const faceZ = (/** @type {number} */ x, /** @type {number} */ dy) => { const rx = skAt(dy, 1); return hz + skAt(dy, 3) + skAt(dy, 2) * Math.sqrt(Math.max(0.04, 1 - (x / rx) ** 2)); };
  const hy = (/** @type {number} */ dy) => hc + dy * hs;
  loft('Head-skull', 'y', [0.114, 0.1, 0.07, 0.025, -0.03, -0.065, -0.095, -0.115].map((d) => [hc + d * hs, 0, hz + skAt(d * hs, 3), skAt(d * hs, 1), skAt(d * hs, 2)]), skinLook);
  /**
   * A beard: a shell over the jaw whose front lies under the skin at the cheeks and mouth and comes out below the lip, and whose sides stand off as whiskers; k scales how full.
   * @param {string} look @param {number} k
   */
  const beard = (look, k) => loft('Head-beard-chin', 'y', [-0.02, -0.05, -0.075, -0.1, -0.125, -0.142].map((d, i) => {
    const f = [-0.007, -0.005, 0.004 * k, 0.01 * k, 0.009 * k, 0.003 * k][i], sd = [0.006, 0.006, 0.007, 0.008, 0.006, 0.002][i] * k;
    return [hy(d), 0, hz + skAt(d * hs, 3), skAt(d * hs, 1) + sd, skAt(d * hs, 2) + f];
  }), look);
  // nose: bridge, tip, wings
  {
    const nz = (/** @type {number} */ dy) => faceZ(0, dy * hs);
    loft('Head-nose', 'y', [
      [hy(0.03), 0, nz(0.03) - 0.002, 0.0075 * hs, 0.009 * hs], [hy(0.003), 0, nz(0.003) + 0.007 * hs, 0.0095 * hs, 0.017 * hs], [hy(-0.022), 0, nz(-0.022) + 0.0125 * hs, 0.013 * hs, 0.02 * hs], [hy(-0.038), 0, nz(-0.038) + 0.008 * hs, 0.01 * hs, 0.01 * hs],
    ], skinLook, { kind: 'p12' });
  }
  // brows, eye sockets, eyes
  const irisLook = o.build === 'her' ? 'irisBrown' : id === 'rotor-rigger' ? 'irisBlue' : 'irisDark';
  const hairLook = o.build === 'her' ? 'hairDark' : id === 'rotor-rigger' ? 'hairGrey' : 'hairBlack';
  for (const [S, s] of /** @type {const} */ ([['Left', 1], ['Right', -1]])) {
    const ex = s * 0.034 * hs, ey = 0.006;
    const fz = faceZ(ex, ey * hs);
    // the brow: an arch from the nose outward, resting on the brow ridge
    const ax = [0.01, 0.022, 0.036, 0.05], ad = [0.026, 0.03, 0.0315, 0.027];
    loft(`Head-brow-${S}`, 'x', ax.map((a, i) => { const bx = s * a * hs, byy = hy(ad[i]); return [bx, byy, faceZ(bx, ad[i] * hs) + 0.0015, 0.0048 * hs * (1 - i * 0.12), 0.0042 * hs]; }).sort((p, q) => p[0] - q[0]), hairLook, { kind: 'p8' });
    // eye socket: a soft shadow of the lid, then the eyeball, iris and pupil
    loft(`Head-eyelid-${S}`, 'z', [[fz - 0.004, ex, hy(ey) + 0.0015, 0.0138 * hs, 0.0098 * hs], [fz + 0.0005, ex, hy(ey) + 0.0015, 0.0138 * hs, 0.0098 * hs]], skinLook, { kind: 'p16' });
    loft(`Head-eye-${S}`, 'z', [[fz - 0.002, ex, hy(ey), 0.0112 * hs, 0.0076 * hs], [fz + 0.0014, ex, hy(ey), 0.0112 * hs, 0.0076 * hs]], 'eyeWhite', { kind: 'p16' });
    loft(`Head-iris-${S}`, 'z', [[fz + 0.0012, ex, hy(ey), 0.0056 * hs, 0.0056 * hs], [fz + 0.0024, ex, hy(ey), 0.0056 * hs, 0.0056 * hs]], irisLook, { kind: 'p16' });
    loft(`Head-pupil-${S}`, 'z', [[fz + 0.0022, ex, hy(ey), 0.0026 * hs, 0.0026 * hs], [fz + 0.003, ex, hy(ey), 0.0026 * hs, 0.0026 * hs]], 'pupil', { kind: 'p12' });
    // the ear: pinna on the side of the head, a little behind the middle
    const ez = hz - 0.006 * hs, erx = skAt(-0.012 * hs, 1);
    loft(`Head-ear-${S}`, 'y', [[hy(0.022), s * (erx + 0.002), ez, 0.0045 * hs, 0.012 * hs], [hy(0.005), s * (erx + 0.007 * hs), ez - 0.002, 0.0062 * hs, 0.0155 * hs], [hy(-0.02), s * (erx + 0.008 * hs), ez, 0.0062 * hs, 0.0145 * hs], [hy(-0.04), s * (erx + 0.004 * hs), ez + 0.003, 0.004 * hs, 0.009 * hs]], skinLook, { kind: 'p12' });
  }
  // brow ridge across the forehead and the philtrum shadow are the skull; the mouth: upper lip, dark opening, teeth on the head, the lower lip on the jaw
  {
    const lipz = (/** @type {number} */ x, /** @type {number} */ dy) => faceZ(x, dy * hs);
    const xs = [-0.022, -0.011, 0, 0.011, 0.022];
    loft('Head-lip-upper', 'x', xs.map((x) => [x * hs, hy(-0.051), lipz(x * hs, -0.051) + 0.002, 0.0034 * hs * (1 - (Math.abs(x) / 0.025) ** 2 * 0.7) + 0.0008, 0.005 * hs * (1 - (Math.abs(x) / 0.025) ** 2 * 0.5)]), lipLook, { kind: 'p10' });
    slab('Head-mouth-cavity', 'z', lipz(0, -0.057) - 0.012, lipz(0, -0.057) - 0.0035, [0, hy(-0.0585)], [0.02 * hs, 0.0085 * hs], 'mouth');
    loft('Mouth-lip-lower', 'x', xs.map((x) => [x * hs, hy(-0.0645), lipz(x * hs, -0.0645) + 0.0015, 0.0042 * hs * (1 - (Math.abs(x) / 0.025) ** 2 * 0.7) + 0.0008, 0.0055 * hs * (1 - (Math.abs(x) / 0.025) ** 2 * 0.5)]), lipLook, { kind: 'p10' });
  }
  // what each wears on the head
  if (id === 'winding-technician') {
    // safety glasses: two wide lenses in a dark frame, side shields, temples to the ears
    const gy = hy(0.006), gz = faceZ(0, 0.006 * hs) + 0.016;
    for (const [S, s] of /** @type {const} */ ([['Left', 1], ['Right', -1]])) {
      slab(`Head-glasses-lens-${S}`, 'z', gz, gz + 0.003, [s * 0.036 * hs, gy], [0.034, 0.021], 'lens', { rad: 0.011 });
      loft(`Head-glasses-rim-${S}`, 'z', [[gz - 0.001, s * 0.036 * hs, gy, 0.0375, 0.024], [gz + 0.0045, s * 0.036 * hs, gy, 0.0375, 0.024]], 'plastic', { kind: 'rr', rad: 0.012, hole: 0.9 });
      slab(`Head-glasses-temple-${S}`, 'z', hz - 0.01 * hs, gz, [s * 0.0815 * hs, gy + 0.004], [0.0035, 0.007], 'plastic', { c1: [s * 0.07 * hs, gy + 0.004] });
    }
    slab('Head-glasses-bridge', 'z', gz - 0.001, gz + 0.004, [0, gy + 0.008], [0.009, 0.0045], 'plastic');
    // hair, drawn back over the crown into a bun with a band
    loft('Head-hair', 'y', [
      [hc + 0.12 * hs, 0, hz - 0.014 * hs, 0.02 * hs, 0.024 * hs], [hc + 0.1 * hs, 0, hz - 0.012 * hs, 0.07 * hs, 0.088 * hs], [hc + 0.07 * hs, 0, hz - 0.01 * hs, 0.083 * hs, 0.103 * hs],
      [hc + 0.02 * hs, 0, hz - 0.04 * hs, 0.083 * hs, 0.1 * hs], [hc - 0.04 * hs, 0, hz - 0.058 * hs, 0.055 * hs, 0.078 * hs], [hc - 0.075 * hs, 0, hz - 0.058 * hs, 0.015 * hs, 0.025 * hs],
    ], 'hairDark');
    const by = hc + 0.07 * hs, bzz = hz - 0.138 * hs;
    loft('Head-bun', 'y', [[by + 0.06 * hs, 0, bzz, 0.01 * hs, 0.01 * hs], [by + 0.045 * hs, 0, bzz, 0.03 * hs, 0.03 * hs], [by + 0.022 * hs, 0, bzz, 0.044 * hs, 0.044 * hs], [by - 0.004 * hs, 0, bzz, 0.042 * hs, 0.042 * hs], [by - 0.022 * hs, 0, bzz + 0.008, 0.03 * hs, 0.03 * hs], [by - 0.032 * hs, 0, bzz + 0.015, 0.016 * hs, 0.016 * hs]], 'hairDark');
    loft('Head-bun-band', 'y', [[by - 0.018 * hs, 0, bzz + 0.004, 0.034 * hs, 0.034 * hs], [by - 0.0075 * hs, 0, bzz + 0.002, 0.037 * hs, 0.037 * hs], [by + 0.003 * hs, 0, bzz, 0.035 * hs, 0.035 * hs]], 'red', { kind: 'p16' });
  } else if (id === 'rotor-rigger') {
    // round glasses in thin metal frames
    const gy = hy(0.006), gz = faceZ(0, 0.006 * hs) + 0.013;
    for (const [S, s] of /** @type {const} */ ([['Left', 1], ['Right', -1]])) {
      loft(`Head-glasses-rim-${S}`, 'z', [[gz, s * 0.036 * hs, gy, 0.0255, 0.0255], [gz + 0.0025, s * 0.036 * hs, gy, 0.0255, 0.0255]], 'metal', { kind: 'p24', hole: 0.9 });
      loft(`Head-glasses-lens-${S}`, 'z', [[gz + 0.0005, s * 0.036 * hs, gy, 0.0235, 0.0235], [gz + 0.0018, s * 0.036 * hs, gy, 0.0235, 0.0235]], 'lens', { kind: 'p24' });
      slab(`Head-glasses-temple-${S}`, 'z', hz - 0.01 * hs, gz + 0.001, [s * 0.0815 * hs, gy + 0.004], [0.0018, 0.0022], 'metal', { c1: [s * 0.07 * hs, gy + 0.004] });
    }
    slab('Head-glasses-bridge', 'x', -0.012, 0.012, [gy + 0.008, gz + 0.001], [0.0022, 0.0022], 'metal');
    // flat cap: a full crown, stitched panels, a short stiff peak
    loft('Head-cap-crown', 'y', [
      [hc + 0.04 * hs, 0, hz - 0.006 * hs, 0.088 * hs, 0.108 * hs], [hc + 0.066 * hs, 0, hz - 0.006 * hs, 0.095 * hs, 0.119 * hs], [hc + 0.088 * hs, 0, hz + 0.004 * hs, 0.092 * hs, 0.118 * hs],
      [hc + 0.103 * hs, 0, hz + 0.01 * hs, 0.08 * hs, 0.103 * hs], [hc + 0.112 * hs, 0, hz + 0.014 * hs, 0.055 * hs, 0.07 * hs], [hc + 0.116 * hs, 0, hz + 0.014 * hs, 0.022 * hs, 0.03 * hs],
    ], 'capCharcoal');
    loft('Head-cap-peak', 'y', [[hc + 0.04 * hs, 0, hz + 0.108 * hs, 0.052 * hs, 0.042 * hs], [hc + 0.0455 * hs, 0, hz + 0.112 * hs, 0.054 * hs, 0.046 * hs], [hc + 0.051 * hs, 0, hz + 0.108 * hs, 0.05 * hs, 0.04 * hs]], 'capCharcoal');
    loft('Head-cap-button', 'y', [[hc + 0.115 * hs, 0, hz + 0.014 * hs, 0.007, 0.007], [hc + 0.12 * hs, 0, hz + 0.014 * hs, 0.005, 0.005]], 'capCharcoal', { kind: 'p10' });
    // grey hair at the sides and back under the cap
    loft('Head-hair', 'y', [[hc + 0.05 * hs, 0, hz - 0.02 * hs, 0.083 * hs, 0.104 * hs], [hc + 0.02 * hs, 0, hz - 0.032 * hs, 0.083 * hs, 0.103 * hs], [hc - 0.01 * hs, 0, hz - 0.04 * hs, 0.08 * hs, 0.098 * hs], [hc - 0.04 * hs, 0, hz - 0.044 * hs, 0.063 * hs, 0.088 * hs], [hc - 0.062 * hs, 0, hz - 0.044 * hs, 0.03 * hs, 0.05 * hs]], 'hairGrey');
    // full beard: chin and jaw, cheeks, a moustache over the lip
    beard('beardSalt', 1.25);
    loft('Head-moustache', 'x', [-0.026, -0.013, 0, 0.013, 0.026].map((x) => [x * hs, hy(-0.046), faceZ(x * hs, -0.046 * hs) + 0.005, 0.0075 * hs * (1 - (Math.abs(x) / 0.03) ** 2 * 0.6), 0.0085 * hs]), 'beardSalt', { kind: 'p10' });
  } else {
    // thermal technician: rectangular glasses, a ball cap with a long brim, a short beard
    const gy = hy(0.006), gz = faceZ(0, 0.006 * hs) + 0.013;
    for (const [S, s] of /** @type {const} */ ([['Left', 1], ['Right', -1]])) {
      loft(`Head-glasses-rim-${S}`, 'z', [[gz, s * 0.036 * hs, gy, 0.0255, 0.0185], [gz + 0.0028, s * 0.036 * hs, gy, 0.0255, 0.0185]], 'plastic', { kind: 'rr', rad: 0.006, hole: 0.88 });
      slab(`Head-glasses-lens-${S}`, 'z', gz + 0.0004, gz + 0.0018, [s * 0.036 * hs, gy], [0.0225, 0.0155], 'lens', { rad: 0.005 });
      slab(`Head-glasses-temple-${S}`, 'z', hz - 0.01 * hs, gz + 0.001, [s * 0.0815 * hs, gy + 0.004], [0.0018, 0.0024], 'plastic', { c1: [s * 0.07 * hs, gy + 0.004] });
    }
    slab('Head-glasses-bridge', 'x', -0.011, 0.011, [gy + 0.007, gz + 0.001], [0.0025, 0.0022], 'plastic');
    loft('Head-cap-crown', 'y', [
      [hc + 0.03 * hs, 0, hz - 0.006 * hs, 0.089 * hs, 0.109 * hs], [hc + 0.06 * hs, 0, hz - 0.008 * hs, 0.093 * hs, 0.114 * hs], [hc + 0.09 * hs, 0, hz - 0.008 * hs, 0.083 * hs, 0.103 * hs],
      [hc + 0.108 * hs, 0, hz - 0.006 * hs, 0.05 * hs, 0.062 * hs], [hc + 0.118 * hs, 0, hz - 0.006 * hs, 0.014 * hs, 0.018 * hs],
    ], 'capNavy');
    loft('Head-cap-brim', 'y', [[hc + 0.047 * hs, 0, hz + 0.128 * hs, 0.058 * hs, 0.068 * hs], [hc + 0.039 * hs, 0, hz + 0.138 * hs, 0.062 * hs, 0.072 * hs], [hc + 0.03 * hs, 0, hz + 0.14 * hs, 0.052 * hs, 0.066 * hs], [hc + 0.026 * hs, 0, hz + 0.138 * hs, 0.045 * hs, 0.06 * hs]], 'capBrimNavy');
    slab('Head-cap-strap', 'z', hz - 0.128 * hs, hz - 0.1 * hs, [0, hc + 0.035 * hs], [0.034, 0.012], 'capBrimNavy');
    slab('Head-cap-patch', 'z', hz + 0.112 * hs, hz + 0.118 * hs, [0, hc + 0.07 * hs], [0.026, 0.018], 'yellow', { rad: 0.003 });
    loft('Head-cap-button', 'y', [[hc + 0.117 * hs, 0, hz - 0.006 * hs, 0.007, 0.007], [hc + 0.122 * hs, 0, hz - 0.006 * hs, 0.005, 0.005]], 'capNavy', { kind: 'p10' });
    // short dark hair at the sides and nape
    loft('Head-hair', 'y', [[hc + 0.05 * hs, 0, hz - 0.018 * hs, 0.082 * hs, 0.103 * hs], [hc + 0.02 * hs, 0, hz - 0.032 * hs, 0.082 * hs, 0.102 * hs], [hc - 0.01 * hs, 0, hz - 0.042 * hs, 0.078 * hs, 0.097 * hs], [hc - 0.04 * hs, 0, hz - 0.044 * hs, 0.06 * hs, 0.082 * hs], [hc - 0.06 * hs, 0, hz - 0.042 * hs, 0.03 * hs, 0.05 * hs]], 'hairBlack');
    // a short beard along the jaw, a goatee shadow
    beard('beardDark', 0.55);
    loft('Head-moustache', 'x', [-0.024, -0.012, 0, 0.012, 0.024].map((x) => [x * hs, hy(-0.045), faceZ(x * hs, -0.045 * hs) + 0.003, 0.006 * hs * (1 - (Math.abs(x) / 0.028) ** 2 * 0.6), 0.0065 * hs]), 'beardDark', { kind: 'p10' });
  }

  // ---- what each carries -----------------------------------------------------------------------------------------------------------------------
  if (id === 'winding-technician') {
    // the lacing tool in her right fist: a handle through it, a collar, a long needle with a hook, a length of cord
    const x = -sw;
    loft('Tool-handle', 'y', [[wy - 0.002, x, 0, 0.0225, 0.0225], [wy - 0.03, x, 0, 0.0235, 0.0235], [wy - 0.08, x, 0, 0.0245, 0.0245], [wy - 0.14, x, 0, 0.0225, 0.0225]], 'gold');
    loft('Tool-collar', 'y', [[wy - 0.139, x, 0, 0.0245, 0.0245], [wy - 0.1525, x, 0, 0.0255, 0.0255], [wy - 0.166, x, 0, 0.0135, 0.0135]], 'metal', { kind: 'p16' });
    loft('Tool-needle', 'y', [[wy - 0.164, x, 0, 0.0052, 0.0052], [wy - 0.28, x, 0, 0.0042, 0.0042], [wy - 0.372, x, 0, 0.0032, 0.0032], [wy - 0.392, x, 0.004, 0.0026, 0.0026], [wy - 0.404, x, 0.012, 0.002, 0.002], [wy - 0.408, x, 0.017, 0.0012, 0.0012]], 'metal', { kind: 'p8' });
    loft('Tool-cord', 'y', [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [wy - 0.07 - i * 0.05, x - 0.034 + 0.016 * Math.sin(i * 1.2), 0.012 + 0.012 * Math.cos(i * 0.9), 0.0034, 0.0034]), 'rope', { kind: 'p8' });
  }
  if (id === 'thermal-technician') {
    // the imager in his right hand: a pistol grip through the fist, a yellow shell, rubber bumpers, a lens barrel and a screen facing him
    const x = -sw, by = wy + 0.075, bz = 0.03, YL = 'yellow';
    loft('Imager-grip', 'y', [[wy - 0.145, x, 0, 0.025, 0.028], [wy - 0.1, x, 0, 0.0275, 0.03], [wy - 0.04, x, 0, 0.028, 0.031], [wy + 0.03, x, 0, 0.03, 0.033]], 'imager');
    slab('Imager-trigger', 'z', 0.024, 0.048, [x, wy - 0.03], [0.006, 0.025], 'plastic', { rad: 0.003 });
    slab('Imager-button', 'z', 0.044, 0.07, [x, wy], [0.008, 0.008], YL, { rad: 0.003 });
    slab('Imager-body', 'z', bz - 0.125, bz + 0.125, [x, by], [0.049, 0.054], 'imager', { rad: 0.012, r1: [0.048, 0.052] });
    slab('Imager-shell', 'z', bz - 0.078, bz + 0.15, [x, by + 0.03], [0.052, 0.031], YL, { rad: 0.012, r1: [0.05, 0.03] });
    slab('Imager-bumper-bottom', 'z', bz - 0.127, bz + 0.127, [x, by - 0.056], [0.053, 0.006], 'rubber', { rad: 0.003 });
    for (const [S, s] of /** @type {const} */ ([['left', 1], ['right', -1]])) slab(`Imager-bumper-${S}`, 'z', bz - 0.1, bz + 0.1, [x + s * 0.053, by], [0.003, 0.045], 'rubber');
    loft('Imager-lens-barrel', 'z', [[bz + 0.12, x, by + 0.005, 0.04, 0.04], [bz + 0.18, x, by + 0.005, 0.04, 0.04], [bz + 0.226, x, by + 0.005, 0.04, 0.04]], 'imager', { kind: 'p24' });
    loft('Imager-lens-ring', 'z', [[bz + 0.224, x, by + 0.005, 0.0435, 0.0435], [bz + 0.24, x, by + 0.005, 0.0435, 0.0435]], 'metal', { kind: 'p24' });
    loft('Imager-lens-glass', 'z', [[bz + 0.238, x, by + 0.005, 0.03, 0.03], [bz + 0.246, x, by + 0.005, 0.028, 0.028], [bz + 0.248, x, by + 0.005, 0.02, 0.02]], 'imagerGlass', { kind: 'p20' });
    slab('Imager-sight', 'z', bz + 0.11, bz + 0.13, [x, by + 0.065], [0.007, 0.008], 'plastic');
    const sz = bz - 0.125 - 0.001;
    slab('Imager-bezel', 'z', sz - 0.01, sz, [x, by + 0.004], [0.047, 0.05], 'imager', { rad: 0.006 });
    slab('Imager-dial', 'z', sz - 0.013, sz - 0.01, [x, by - 0.038], [0.008, 0.005], 'metal');
    for (let i = 0; i < 3; i++) slab(`Imager-key-${i + 1}`, 'z', sz - 0.0125, sz - 0.01, [x - 0.03 + i * 0.03, by - 0.04], [0.007, 0.005], 'plastic');
  }

  // ---- appearances: one per look, on every body that wears it -------------------------------------------------------------------------------------
  /** @type {Map<string, string[]>} */
  const byLook = new Map();
  for (const [b, l] of bodies) byLook.set(l, [...(byLook.get(l) ?? []), b]);
  for (const [l, bs] of byLook) {
    const [color, rough, metal] = /** @type {any} */ (LOOK)[l];
    const glassy = l === 'lens' || l === 'lensTint' || l === 'imagerGlass';
    steps.push({ command: 'appearance.assign', params: glassy && l !== 'imagerGlass' ? { bodies: bs, color, opacity: l === 'lens' ? 0.35 : 0.55 } : { bodies: bs, color, pbr: { metallic: metal, roughness: rough, dielectric_ior: 1.5 } } });
  }
  return {
    $schema: '../../contracts/recipe.draft.schema.json', app: 'solidcraft', title: o.title, about: o.about,
    shows: 'Lofted ellipse and polygon sections for sculpted body segments, one body per rig segment, workwear details as thin bodies, and an appearance per body.',
    feeds: ['scene'], steps, outputs: { model: 'model.glb' },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = path.resolve(process.argv[2] ?? path.join(HERE, '../data/recipes'));
  fs.mkdirSync(dir, { recursive: true });
  for (const [id, o] of Object.entries(PEOPLE)) {
    const r = personRecipe(id, o);
    fs.writeFileSync(path.join(dir, `solidcraft-mw-${id}.json`), `${JSON.stringify(r, null, 1)}\n`);
    console.log(`solidcraft-mw-${id}: ${r.steps.length} steps`);
  }
}
