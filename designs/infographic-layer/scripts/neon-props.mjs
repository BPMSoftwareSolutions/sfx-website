// @ts-check
/**
 * The neon props' VectorCraft recipes (data/crafted/prop-<id>.json), written from their generators: 25 pictures the cards and posters stand on, in
 * dark glass with neon edge light. Each is `file.new`, then layers of paths, shapes, gradients and effects, then `select.none`, with a `layers` map
 * naming each layer a type's parts can use. Anything computed stays computed here: the starfield's seeded stars and haze, the planet's blotches and
 * craters (seeded the way the original Python generator seeded them, so the same sequence comes out), the earth's clouds and city lights, the world
 * map's dot grid from its continent silhouettes, a tile's frame and a chip's faces from their few numbers. One table holds the tones. The types that
 * use these recipes (data/types/prop-*.json) are data kept by hand and are not written here. scripts/crafted.mjs then makes each one.
 *
 *   node designs/infographic-layer/scripts/neon-props.mjs                write every neon prop's recipe into data/crafted
 *   node designs/infographic-layer/scripts/neon-props.mjs <dir>          write them into <dir> instead, as drafts (crafted.mjs <dir>/<id>.json --preview <out>)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DESIGN } from './layer.mjs';

/** The tones: edge, glow, light and core of each neon colour. */
const T = {
  cyan: { e: '#38D6F5', g: '#22C7F0', l: '#8FE6FA', c: '#C9F6FF' },
  violet: { e: '#9D7BFF', g: '#8B5CF6', l: '#C3B1FF', c: '#E4DBFF' },
  teal: { e: '#34E0B4', g: '#1FD1A0', l: '#95F2D8', c: '#CFFFF0' },
  orange: { e: '#FF9F43', g: '#FB8A1E', l: '#FFC98F', c: '#FFE4C7' },
  red: { e: '#FF4D5E', g: '#F43F5E', l: '#FF9AA5', c: '#FFD3D8' },
  blue: { e: '#6C8CFF', g: '#4F6BFF', l: '#A9BBFF', c: '#DCE3FF' },
  pink: { e: '#EE64AE', g: '#E04595', l: '#F7A3CF', c: '#FFDCEE' },
  amber: { e: '#F2C14E', g: '#E8A92A', l: '#F8DC8E', c: '#FFF2CC' },
  white: { e: '#DCE6F5', g: '#A9C2E6', l: '#EEF3FB', c: '#FFFFFF' },
};
const GLASS = { gradient: { kind: 'linear', angle: -60, stops: [{ offset: 0, color: '#0A1A33' }, { offset: 1, color: '#060C1C' }] } };
const STEEL = { l: '#C9D1E2', m: '#7482A0', d: '#2A3350', k: '#141A2E' };

/** A recipe step. @param {string} command @param {any} [params] */
const S = (command, params = {}) => ({ command, params });
const layerNew = (/** @type {string} */ n) => S('layer.new', { name: n, top: true });
const fileNew = (/** @type {string} */ id, /** @type {number} */ w, /** @type {number} */ h) => S('file.new', { name: id, width: w, height: h, units: 'Pixels', backgroundContents: 'transparent', created: 1767225600 });
const glowFx = (/** @type {string} */ color, /** @type {number} */ opacity, /** @type {number} */ blur) => S('effect.apply', { effect: 'stylize.outerGlow', params: { color, opacity, blur } });
const blurFx = (/** @type {number} */ radius) => S('effect.apply', { effect: 'blur.gaussian', params: { radius } });
const opacity = (/** @type {number} */ v) => S('transparency.set', { opacity: v });
/** The finished recipe. @param {string} id @param {string} description @param {any[]} steps @param {Record<string, any>} layers */
const recipe = (id, description, steps, layers) => ({ $schema: '../../contracts/crafted.draft.schema.json', id, description, scale: 2, steps, layers });
/** A layers map: each [layer, description] under `<id>-<layer>`. @param {string} id @param {[string, string][]} list */
const layerMap = (id, list) => Object.fromEntries(list.map(([l, d]) => [`${id}-${l}`, { layer: l, description: d }]));

// ---- Python's number formatting and its random generator (the seeded things below were first made with them) ----

/** Python's `format(x, '.<d>f')`: exact decimal rounding, ties to even. @param {number} x @param {number} d */
const fixed = (x, d) => {
  const ax = Math.abs(x), long = ax.toFixed(d + 40), cut = long.indexOf('.') + 1 + d, tail = long.slice(cut);
  const tie = /^50*$/.test(tail);
  if (!tie) return x.toFixed(d);
  const kept = long.slice(0, cut).replace(/\.$/, ''), last = Number(kept[kept.length - 1]);
  const r = last % 2 === 0 ? kept : ax.toFixed(d);
  return (x < 0 ? '-' : '') + r;
};
/** Python's `round(x, d)`. @param {number} x @param {number} d */
const pyRound = (x, d) => Number(fixed(x, d));

/** Python's Mersenne Twister (random.Random), so a seed gives the sequence the first generators drew. */
class Rng {
  /** @param {number} seed */
  constructor(seed) {
    this.mt = new Array(624).fill(0); this.i = 625;
    this.initGenrand(19650218);
    const key = [seed >>> 0];
    let i = 1, j = 0;
    for (let k = Math.max(624, key.length); k > 0; k--) {
      const prev = this.mt[i - 1] ^ (this.mt[i - 1] >>> 30);
      this.mt[i] = ((this.mt[i] ^ Math.imul(prev, 1664525)) + key[j] + j) >>> 0;
      i++; j++; if (i >= 624) { this.mt[0] = this.mt[623]; i = 1; } if (j >= key.length) j = 0;
    }
    for (let k = 623; k > 0; k--) {
      const prev = this.mt[i - 1] ^ (this.mt[i - 1] >>> 30);
      this.mt[i] = ((this.mt[i] ^ Math.imul(prev, 1566083941)) - i) >>> 0;
      i++; if (i >= 624) { this.mt[0] = this.mt[623]; i = 1; }
    }
    this.mt[0] = 0x80000000; this.i = 624;
  }
  /** @param {number} s */
  initGenrand(s) {
    this.mt[0] = s >>> 0;
    for (let k = 1; k < 624; k++) { const prev = this.mt[k - 1] ^ (this.mt[k - 1] >>> 30); this.mt[k] = (Math.imul(1812433253, prev) + k) >>> 0; }
    this.i = 624;
  }
  u32() {
    if (this.i >= 624) {
      for (let k = 0; k < 624; k++) {
        const y = (this.mt[k] & 0x80000000) | (this.mt[(k + 1) % 624] & 0x7fffffff);
        this.mt[k] = (this.mt[(k + 397) % 624] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0)) >>> 0;
      }
      this.i = 0;
    }
    let y = this.mt[this.i++];
    y ^= y >>> 11; y ^= (y << 7) & 0x9d2c5680; y ^= (y << 15) & 0xefc60000; y ^= y >>> 18;
    return y >>> 0;
  }
  random() { const a = this.u32() >>> 5, b = this.u32() >>> 6; return (a * 67108864 + b) / 9007199254740992; }
  /** @param {number} a @param {number} b */
  uniform(a, b) { return a + (b - a) * this.random(); }
  /** @param {number} n */
  below(n) { const k = 32 - Math.clz32(n); let r = this.u32() >>> (32 - k); while (r >= n) r = this.u32() >>> (32 - k); return r; }
  /** @param {number} a @param {number} b */
  randint(a, b) { return a + this.below(b - a + 1); }
  /** @template T @param {T[]} list @returns {T} */
  choice(list) { return list[this.below(list.length)]; }
}

// ---- the space props: planet, satellite, starfield, earth horizon ----

/** @param {[number, string, number | null][]} stops @param {Record<string, number>} [more] */
const radial = (stops, more = {}) => ({ kind: 'radial', stops: stops.map(([offset, color, o]) => ({ offset, color, ...(o !== null ? { opacity: o } : {}) })), ...more });
/** @param {number} angle @param {[number, string, number | null][]} stops */
const linear = (angle, stops) => ({ kind: 'linear', angle, stops: stops.map(([offset, color, o]) => ({ offset, color, ...(o !== null ? { opacity: o } : {}) })) });
const fillG = (/** @type {any} */ gradient) => S('paint.setFill', { gradient });
const fillC = (/** @type {string} */ color) => S('paint.setFill', { color });
const noFill = () => S('paint.setFill', { none: true });
const noStroke = () => S('paint.setStroke', { none: true });
const strokeC = (/** @type {string} */ color, /** @type {number} */ weight, cap = 'round') => [S('paint.setStroke', { color }), S('stroke.set', { weight, cap, join: 'round' })];
/** An ellipse by centre and radii. @param {number} cx @param {number} cy @param {number} rx @param {number} ry @param {number} [rot] */
const ell = (cx, cy, rx, ry, rot = 0) => S('shape.ellipse', { x: pyRound(cx - rx, 2), y: pyRound(cy - ry, 2), width: pyRound(2 * rx, 2), height: pyRound(2 * ry, 2), rotation: rot });
const pathD = (/** @type {string} */ d) => S('path.create', { d });
const rad = (/** @type {number} */ deg) => deg * Math.PI / 180;

function planet() {
  const id = 'prop-planet', R = 150, cx = 205, cy = 215;
  /** @type {any[]} */
  const st = [fileNew(id, 420, 420), layerNew('body')];
  st.push(ell(cx, cy, R, R), fillG(radial([[0, '#F0A468', null], [0.4, '#C2662F', null], [0.8, '#6E2F17', null], [1, '#3A160A', null]], { cx: 0.32, cy: 0.3, r: 0.95 })), noStroke());
  const rnd = new Rng(7);
  const blot = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ rx, /** @type {number} */ ry, /** @type {string} */ c, /** @type {number} */ o, /** @type {number} */ b, rot = 0) =>
    st.push(ell(x, y, rx, ry, rot), fillC(c), noStroke(), opacity(o), blurFx(b));
  for (const [x, y, rx, ry, r] of [[140, 170, 60, 34, -20], [170, 300, 70, 38, 15], [120, 250, 40, 50, 0], [215, 130, 50, 22, 10], [235, 255, 40, 26, 30]]) blot(x, y, rx, ry, '#E8A06A', 38, 10, r);
  for (const [x, y, rx, ry, r] of [[255, 200, 44, 56, 10], [300, 250, 40, 30, 0], [250, 315, 36, 44, -15], [190, 215, 30, 22, 20], [285, 160, 34, 26, 0], [160, 330, 30, 20, 0], [100, 210, 22, 30, 0]]) blot(x, y, rx, ry, '#3A1509', 75, 8, r);
  for (let i = 0; i < 14; i++) {
    const x = rnd.uniform(90, 300), y = rnd.uniform(110, 340);
    if ((x - cx) ** 2 + (y - cy) ** 2 < (R - 12) ** 2) {
      const rx = rnd.uniform(6, 16), ry = rnd.uniform(5, 12), c = rnd.choice(['#3B160A', '#D98A55']), o = rnd.randint(30, 50), rot = rnd.uniform(0, 90);
      blot(x, y, rx, ry, c, o, 3.5, rot);
    }
  }
  for (const [d, w, o, b] of /** @type {[string, number, number, number][]} */ ([['M112 318 C135 308 150 322 175 312 C198 302 212 318 238 308 C250 304 262 310 272 300', 3.2, 70, 1.4], ['M126 332 C150 326 165 336 190 328', 1.6, 55, 1], ['M150 290 C158 300 170 296 176 306', 1.4, 50, 1]]))
    st.push(pathD(d), noFill(), ...strokeC('#2E1008', w), opacity(o), blurFx(b));
  for (const [x, y, r] of [[118, 195, 11], [176, 232, 9], [222, 170, 7], [150, 262, 6], [262, 285, 8], [205, 305, 5], [240, 225, 6], [130, 150, 5]]) {
    st.push(ell(x, y, r, r * 0.88), fillC('#5A2512'), noStroke(), opacity(60), blurFx(0.8));
    st.push(ell(x + r * 0.12, y + r * 0.12, r * 0.8, r * 0.7), noFill(), ...strokeC('#F0B07C', 1.1), opacity(55));
    st.push(ell(x - r * 0.1, y - r * 0.1, r * 0.9, r * 0.8), noFill(), ...strokeC('#2A0F06', 1.2), opacity(60));
  }
  st.push(ell(cx, cy, R, R), fillC('#8A5A3A'), noStroke(), opacity(14), S('effect.apply', { effect: 'texture.grain', params: { intensity: 25, contrast: 30 } }));
  st.push(ell(cx + 120, cy + 95, 270, 270), fillG(radial([[0, '#020100', 97], [0.45, '#050200', 92], [0.6, '#0A0402', 66], [0.78, '#150703', 24], [1, '#150703', 0]], { cx: 0.5, cy: 0.5, r: 0.5 })), noStroke());
  st.push(ell(cx, cy, R, R), fillC('#000000'), noStroke());
  st.push(S('select.all'), S('object.clippingMask.make'));
  // the lit limb: nine arcs, widening and brightening toward the middle, each softened
  const on = (/** @type {number} */ a) => [cx + R * Math.cos(rad(a)), cy + R * Math.sin(rad(a))];
  st.push(layerNew('rim'));
  for (let i = 0; i < 9; i++) {
    const f = i / 8, p = on(118 + f * 50), q = on(300 - f * 80);
    st.push(pathD(`M${fixed(p[0], 1)} ${fixed(p[1], 1)} A${R} ${R} 0 0 1 ${fixed(q[0], 1)} ${fixed(q[1], 1)}`), noFill(), ...strokeC(f < 0.5 ? '#FF9A52' : '#FFD2A0', pyRound((1.2 + f * 0.9) * 2.4, 4)), opacity(26 + f * 14), blurFx(2.6));
  }
  // the orbit: a tilted ellipse's arc, three strokes
  const oc = [cx + 10, cy - 5], orx = 205, ory = 172, rot = -14;
  const pt = (/** @type {number} */ a) => { const t = rad(a), x = orx * Math.cos(t), y = ory * Math.sin(t), r = rad(rot); return [oc[0] + x * Math.cos(r) - y * Math.sin(r), oc[1] + x * Math.sin(r) + y * Math.cos(r)]; };
  st.push(layerNew('orbit'));
  const oarc = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ w, /** @type {number} */ o, /** @type {boolean} */ g, col = '#BFD6FF') => {
    const p = pt(a), q = pt(b), lg = b - a > 180 ? 1 : 0;
    st.push(pathD(`M${fixed(p[0], 1)} ${fixed(p[1], 1)} A${orx} ${ory} ${rot} ${lg} 1 ${fixed(q[0], 1)} ${fixed(q[1], 1)}`), noFill(), ...strokeC(col, w), opacity(o), ...(g ? [glowFx('#7FA8FF', 70, 6)] : []));
  };
  oarc(205, 385, 1.0, 35, true); oarc(230, 360, 1.4, 55, false); oarc(255, 335, 1.8, 70, false, '#E4EEFF');
  st.push(S('select.none'));
  return recipe(id, 'A photographic red planet lit from the upper left: rust surface, craters, a canyon scar, deep terminator shadow, a warm limb glow and a thin glowing orbit line.', st, layerMap(id, [
    ['body', 'The sphere: rust surface, craters, canyon and the shadowed night side.'], ['rim', 'The warm glow along the lit limb.'], ['orbit', 'The thin faint orbit arc around the planet, with a soft glow.']]));
}

function satellite() {
  const id = 'prop-satellite';
  /** @type {any[]} */
  const st = [fileNew(id, 120, 80), layerNew('trail')];
  st.push(pathD('M60 40 L6 62 L8 58 Z'), fillG(linear(160, [[0, '#9FC4FF', 0], [1, '#E8F2FF', 85]])), noStroke(), glowFx('#6FA0FF', 60, 4));
  st.push(pathD('M60 40 C40 48 24 56 10 61'), noFill(), ...strokeC('#CFE2FF', 1.0), opacity(80), glowFx('#7FA8FF', 80, 3));
  st.push(layerNew('craft'));
  /** A gridded solar wing over four corners. @param {[number, number][]} pts @param {number} cells */
  const wing = (pts, cells) => {
    st.push(pathD('M' + pts.map(([x, y]) => `${x} ${y}`).join(' L') + ' Z'), fillG(linear(-60, [[0, '#4F6FA8', null], [1, '#22345E', null]])), ...strokeC('#AFC4E8', 0.6));
    const [p0, p1, p2, p3] = pts;
    let g = '';
    for (let i = 1; i < cells; i++) {
      const f = i / cells, a = [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f], b = [p3[0] + (p2[0] - p3[0]) * f, p3[1] + (p2[1] - p3[1]) * f];
      g += `M${fixed(a[0], 1)} ${fixed(a[1], 1)} L${fixed(b[0], 1)} ${fixed(b[1], 1)} `;
    }
    for (const f of [0.34, 0.67]) {
      const a = [p0[0] + (p3[0] - p0[0]) * f, p0[1] + (p3[1] - p0[1]) * f], b = [p1[0] + (p2[0] - p1[0]) * f, p1[1] + (p2[1] - p1[1]) * f];
      g += `M${fixed(a[0], 1)} ${fixed(a[1], 1)} L${fixed(b[0], 1)} ${fixed(b[1], 1)} `;
    }
    st.push(pathD(g), noFill(), ...strokeC('#0E1A38', 0.5), opacity(80));
  };
  wing([[74, 34], [98, 20], [110, 26], [86, 40]], 5);
  wing([[48, 42], [28, 58], [40, 66], [60, 50]], 4);
  st.push(pathD('M70 37 L78 33 M52 45 L46 49'), noFill(), ...strokeC('#C9D1E2', 1.4));
  st.push(pathD('M52 38 L66 30 L78 38 L78 46 L64 54 L52 46 Z'), fillG(linear(-50, [[0, '#F4F7FF', null], [0.55, '#C9D1E2', null], [1, '#7482A0', null]])), ...strokeC('#2A3350', 0.6));
  st.push(pathD('M52 38 L64 46 L78 38 M64 46 L64 54'), noFill(), ...strokeC('#7482A0', 0.7));
  st.push(pathD('M54 41 L63 46.5 L63 52 L54 46.6 Z'), fillC('#E4B84A'), noStroke(), opacity(80));
  st.push(pathD('M66 30 L68 22'), noFill(), ...strokeC('#C9D1E2', 1.0));
  st.push(pathD('M60 20 Q68 26 76 19 Q68 17 60 20 Z'), fillC('#F4F7FF'), ...strokeC('#7482A0', 0.6));
  st.push(ell(68, 18.6, 1.1, 1.1), fillC('#FFFFFF'), noStroke(), glowFx('#9FC4FF', 80, 2));
  st.push(S('select.none'));
  return recipe(id, 'A small white-steel satellite with two blue-grey solar-panel wings, a dish and a faint light trail behind it.', st, layerMap(id, [
    ['craft', 'The satellite: body, two gridded solar wings and a dish.'], ['trail', 'The light trail streaming behind it.']]));
}

function starfield() {
  const id = 'prop-starfield', W = 1114, H = 1398;
  const rnd = new Rng(11);
  /** @type {any[]} */
  const st = [fileNew(id, W, H), layerNew('space')];
  st.push(S('shape.rectangle', { x: 0, y: 0, width: W, height: H, radius: 0 }), fillG(linear(90, [[0, '#03060F', null], [0.5, '#050A18', null], [1, '#070B1A', null]])), noStroke());
  // the haze: five soft ellipses; a stop's opacity is a fraction (VectorCraft reads values up to 1 as fractions), kept to three places
  const pct = (/** @type {number} */ v) => pyRound(v / 100, 3);
  for (const [x, y, r, c, o] of /** @type {[number, number, number, string, number][]} */ ([[250, 300, 420, '#4B2A9A', 16], [900, 700, 480, '#1E3FA0', 15], [300, 1100, 520, '#3A2386', 14], [850, 1250, 380, '#22408F', 12], [560, 60, 300, '#3B2A8A', 12]])) {
    const rot = rnd.randint(0, 170);
    st.push(ell(x, y, r, r * 0.7, rot), fillG(radial([[0, c, pct(o)], [0.35, c, pct(o * 0.6)], [0.65, c, pct(o * 0.22)], [0.85, c, pct(o * 0.06)], [1, c, 0]])), noStroke());
  }
  // the dim stars, grouped by colour and brightness into one compound path each
  const circ = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => `M${fixed(x - r, 2)} ${fixed(y, 2)} a${fixed(r, 2)} ${fixed(r, 2)} 0 1 0 ${fixed(2 * r, 2)} 0 a${fixed(r, 2)} ${fixed(r, 2)} 0 1 0 ${fixed(-2 * r, 2)} 0 Z `;
  /** @type {Map<string, {col: string, o: number, d: string}>} */
  const groups = new Map();
  for (let i = 0; i < 520; i++) {
    const x = rnd.uniform(4, W - 4), y = rnd.uniform(4, H - 4);
    const r = rnd.random() < 0.9 ? rnd.choice([0.25, 0.3, 0.35, 0.4, 0.5, 0.6, 0.8]) : rnd.uniform(0.7, 0.8);
    const col = rnd.choice(['#FFFFFF', '#DCE6FF', '#BFD0FF', '#FFE8D0']), o = rnd.choice([40, 55, 70, 85, 100]);
    const key = `${col}|${o}`;
    if (!groups.has(key)) groups.set(key, { col, o, d: '' });
    /** @type {any} */ (groups.get(key)).d += circ(pyRound(x, 1), pyRound(y, 1), r);
  }
  for (const { col, o, d } of groups.values()) st.push(pathD(d), fillC(col), noStroke(), opacity(o));
  // the brighter stars that twinkle, each a soft halo and a core, every fourth with a cross
  st.push(layerNew('twinkle'));
  const rnd2 = new Rng(5);
  for (let i = 0; i < 26; i++) {
    const x = rnd2.uniform(20, W - 20), y = rnd2.uniform(20, H - 20), r = rnd2.uniform(0.8, 1.6), col = rnd2.choice(['#FFFFFF', '#CFE0FF', '#FFF1DC']);
    st.push(ell(x, y, r * 2.6, r * 2.6), fillG(radial([[0, col, 70], [1, col, 0]])), noStroke());
    st.push(ell(x, y, r, r), fillC(col), noStroke());
    if (i % 4 === 0) st.push(pathD(`M${fixed(x - r * 5, 1)} ${fixed(y, 1)} L${fixed(x + r * 5, 1)} ${fixed(y, 1)} M${fixed(x, 1)} ${fixed(y - r * 5, 1)} L${fixed(x, 1)} ${fixed(y + r * 5, 1)}`), noFill(), ...strokeC(col, 0.4), opacity(60));
  }
  st.push(S('select.none'));
  return recipe(id, 'A near-black navy space backdrop with faint violet and blue nebula haze, hundreds of tiny stars and a few brighter glowing ones that can twinkle.', st, layerMap(id, [
    ['space', 'The dark ground, nebula haze and dim stars.'], ['twinkle', 'The brighter glowing stars, which twinkle.']]));
}

function earthHorizon() {
  const id = 'prop-earth-horizon', W = 340, R = 520, cx = 170, cy = 135 + R;
  /** @type {any[]} */
  const st = [fileNew(id, W, 200), layerNew('earth')];
  st.push(ell(cx, cy, R, R), fillG(radial([[0, '#02050C', null], [0.9, '#040A18', null], [0.97, '#0A1830', null], [1, '#16305A', null]], { cx: 0.5, cy: 0.5, r: 0.5 })), noStroke());
  const rnd = new Rng(3);
  for (let i = 0; i < 22; i++) {
    const x = rnd.uniform(-20, W + 20), y = rnd.uniform(150, 198);
    const rx = rnd.uniform(18, 46), ry = rnd.uniform(1.5, 3.5), rot = rnd.uniform(-8, 8);
    st.push(ell(x, y, rx, ry, rot), fillC('#6C86B8'), noStroke(), opacity(rnd.randint(8, 18)), blurFx(2));
  }
  let d = '';
  for (let i = 0; i < 46; i++) { const x = rnd.uniform(20, 320), y = rnd.uniform(160, 198); d += `M${fixed(x, 1)} ${fixed(y, 1)} a0.6 0.6 0 1 0 1.2 0 a0.6 0.6 0 1 0 -1.2 0 Z `; }
  st.push(pathD(d), fillC('#FFC878'), noStroke(), opacity(80), glowFx('#FF9A3C', 60, 2));
  st.push(layerNew('dawn'));
  const lim = (/** @type {number} */ x) => cy - Math.sqrt(R * R - (x - cx) ** 2);
  const seg = (/** @type {number} */ x0, /** @type {number} */ x1, /** @type {number} */ w, /** @type {number} */ o, /** @type {string} */ col, /** @type {number} */ g) => {
    const pts = Array.from({ length: 25 }, (_, i) => { const x = x0 + (x1 - x0) * i / 24; return [x, lim(x)]; });
    st.push(pathD('M' + pts.map(([x, y]) => `${fixed(x, 1)} ${fixed(y, 1)}`).join(' L')), noFill(), ...strokeC(col, w), opacity(o), ...(g ? [glowFx('#5FA8FF', 70, g)] : []));
  };
  for (let i = 0; i < 7; i++) { const f = i / 6; seg(20 + f * 100, 320 - f * 100, 1.0 + f * 1.1, 18 + f * 55, f < 0.7 ? '#8FC4FF' : '#EAF6FF', i === 0 ? 6 : 0); }
  st.push(ell(170, lim(170) + 1, 70, 5), fillG(radial([[0, '#CFE8FF', 60], [1, '#5FA8FF', 0]])), noStroke());
  st.push(layerNew('arc'));
  st.push(pathD('M24 92 Q170 -6 316 92'), noFill(), ...strokeC('#BFD6FF', 1.0), opacity(40), glowFx('#7FA8FF', 60, 4));
  st.push(S('select.none'));
  return recipe(id, 'Earth seen from orbit: a dark night-side limb with faint clouds and city lights, a bright blue-white sunrise atmosphere line, and a thin glowing arc above.', st, layerMap(id, [
    ['earth', 'The night-side Earth with clouds and city lights.'], ['dawn', 'The bright atmosphere line, brightest at the centre.'], ['arc', 'The thin glowing arc spanning above the Earth.']]));
}

// ---- the tiles: a dark glass frame in one tone holding a line icon ----

const tline = (/** @type {string} */ d, /** @type {string} */ t, /** @type {number} */ w, gl = 5, /** @type {string | null} */ col = null) =>
  [pathD(d), noFill(), S('paint.setStroke', { color: col || T[/** @type {'cyan'} */ (t)].l }), S('stroke.set', { weight: w, cap: 'round', join: 'round' }), glowFx(T[/** @type {'cyan'} */ (t)].g, 80, gl)];
const tdot = (/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ r, /** @type {string} */ t, /** @type {boolean} */ fill) =>
  [S('shape.ellipse', { x: cx - r, y: cy - r, width: 2 * r, height: 2 * r }), S('paint.setFill', fill ? { color: T[/** @type {'cyan'} */ (t)].l } : { none: true }), S('paint.setStroke', { color: T[/** @type {'cyan'} */ (t)].l }), S('stroke.set', { weight: 3.5 }), glowFx(T[/** @type {'cyan'} */ (t)].g, 80, 5)];
const frame = (/** @type {string} */ t) => {
  const c = T[/** @type {'cyan'} */ (t)];
  return [layerNew('frame'), S('shape.rectangle', { x: 22, y: 22, width: 116, height: 116, radius: 22 }), S('paint.setFill', GLASS), S('paint.setStroke', { color: c.e }), S('stroke.set', { weight: 2, join: 'round' }), glowFx(c.g, 60, 6),
    S('shape.rectangle', { x: 27, y: 27, width: 106, height: 106, radius: 18 }), S('paint.setFill', { none: true }), S('paint.setStroke', { color: c.l }), S('stroke.set', { weight: 0.75 }), opacity(22)];
};
/** A circular arrow's path: an arc and the two barbs of its head. */
const arrowArc = (/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ r, /** @type {number} */ a0, /** @type {number} */ a1) => {
  const p = (/** @type {number} */ a) => [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)];
  const [x0, y0] = p(a0), [x1, y1] = p(a1), tx = -Math.sin(a1 * Math.PI / 180), ty = Math.cos(a1 * Math.PI / 180);
  const h = (/** @type {number} */ s) => { const c = Math.cos(s), sn = Math.sin(s), bx = -tx, by = -ty; return `L${(x1 + 9 * (bx * c - by * sn)).toFixed(1)} ${(y1 + 9 * (bx * sn + by * c)).toFixed(1)}`; };
  return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)} M${x1.toFixed(1)} ${y1.toFixed(1)} ${h(0.62)} M${x1.toFixed(1)} ${y1.toFixed(1)} ${h(-0.62)}`;
};
/** A tile recipe: file, steps, select.none, and the layers named for it. @param {string} id @param {string} desc @param {number} w @param {number} h @param {any[]} steps @param {Record<string, string>} layers */
const tile = (id, desc, w, h, steps, layers) => recipe(id, desc, [fileNew(id, w, h), ...steps, S('select.none')], layerMap(id, Object.entries(layers)));

function codeTile() {
  return tile('prop-code-tile', 'A neon tile for code: dark glass edged in cyan, holding angle brackets and a slash.', 160, 160,
    [...frame('cyan'), layerNew('icon'), ...tline('M64 60 L44 80 L64 100 M96 60 L116 80 L96 100 M87 54 L73 106', 'cyan', 4)],
    { frame: 'The tile: dark glass edged in cyan light.', icon: 'Angle brackets and a slash in cyan light.' });
}
function agentTile() {
  const v = T.violet;
  return tile('prop-agent-tile', 'A neon tile for an AI agent: dark glass edged in violet, holding a friendly robot head with antenna, ears and a blinking pair of eyes.', 160, 160,
    [...frame('violet'), layerNew('icon'),
      S('shape.rectangle', { x: 54, y: 68, width: 52, height: 40, radius: 12 }), noFill(), S('paint.setStroke', { color: v.l }), S('stroke.set', { weight: 4, join: 'round' }), glowFx(v.g, 80, 5),
      ...tline('M80 68 V57', 'violet', 4), ...tdot(80, 52, 4.5, 'violet', false), ...tline('M49 82 V94 M111 82 V94', 'violet', 4.5), ...tline('M70 97 Q80 103 90 97', 'violet', 3.5),
      layerNew('eyes'), ...tdot(68, 84, 4.5, 'violet', true), ...tdot(92, 84, 4.5, 'violet', true)],
    { frame: 'The tile: dark glass edged in violet light.', icon: 'The robot head: rounded head, antenna with ball, ear nubs and smile, in violet light.', eyes: 'The two round eyes alone, so they can blink.' });
}
function armTile() {
  return tile('prop-arm-tile', 'A neon tile for physical AI: dark glass edged in teal, holding a line icon of an industrial robot arm with a gripper.', 160, 160,
    [...frame('teal'), layerNew('icon'),
      ...tline('M44 116 H92 M52 116 V108 H84 V116', 'teal', 4), ...tline('M68 108 L60 76', 'teal', 4), ...tdot(60, 70, 5.5, 'teal', false), ...tline('M65 66 L100 56', 'teal', 4), ...tdot(104, 55, 3.5, 'teal', true), ...tline('M107 58 L111 76 Q111 84 104 82', 'teal', 3.5)],
    { frame: 'The tile: dark glass edged in teal light.', icon: 'The robot arm: base plate, lower arm, elbow, upper arm and hook, in teal light.' });
}
function churnTile() {
  return tile('prop-churn-tile', 'A neon tile for churn: dark glass edged in orange, holding two curved arrows chasing each other in a circle.', 160, 160,
    [...frame('orange'), layerNew('icon'), ...tline(arrowArc(80, 80, 27, -165, -30), 'orange', 4), ...tline(arrowArc(80, 80, 27, 15, 150), 'orange', 4)],
    { frame: 'The tile: dark glass edged in orange light.', icon: 'Two curved arrows chasing each other in a circle, in orange light.' });
}
function shieldCheck() {
  const sp = 'M70 18 L118 36 V76 C118 106 96 124 70 136 C44 124 22 106 22 76 V36 Z';
  return tile('prop-shield-check', 'A neon cyan shield with a check mark: a classic shield outline with a soft dark glass fill.', 140, 150,
    [layerNew('shield'), pathD(sp), S('paint.setFill', GLASS), S('paint.setStroke', { color: T.cyan.e }), S('stroke.set', { weight: 2.5, join: 'round' }), glowFx(T.cyan.g, 70, 8),
      layerNew('check'), ...tline('M48 76 L65 93 L94 58', 'cyan', 5, 6)],
    { shield: 'The shield outline in cyan light over dark glass.', check: 'The check mark in cyan light.' });
}
function cube() {
  /** @type {any[]} */
  const steps = [];
  for (const t of /** @type {('cyan' | 'violet')[]} */ (['cyan', 'violet'])) {
    steps.push(layerNew(t));
    for (const [d, o] of /** @type {[string, number][]} */ ([['M60 22 L93 41 L60 60 L27 41 Z', 30], ['M60 60 L93 41 L93 79 L60 98 Z', 18], ['M27 41 L60 60 L60 98 L27 79 Z', 9]]))
      steps.push(pathD(d), fillC(T[t].e), noStroke(), opacity(o));
    steps.push(...tline('M60 22 L93 41 V79 L60 98 L27 79 V41 Z M27 41 L60 60 L93 41 M60 60 V98 M93 41 L60 98', t, 3, 5, T[t].e));
  }
  return tile('prop-cube', 'An isometric line-art cube with faint tinted faces and neon edges, in two tones (cyan, violet) at the same spot.', 120, 120, steps,
    { cyan: 'The cube in cyan neon.', violet: 'The cube in violet neon.' });
}

// ---- the concepts: brain, layers, gear shield, globe, medallion, broken link ----

const cline = (/** @type {string} */ d, /** @type {string} */ col, /** @type {number} */ w, /** @type {string} */ g, o = 90, b = 6, /** @type {number | undefined} */ op) =>
  [pathD(d), noFill(), S('paint.setStroke', { color: col }), S('stroke.set', { weight: w, cap: 'round', join: 'round' }), ...(op ? [opacity(op)] : []), glowFx(g, o, b)];
const cfill = (/** @type {string} */ d, /** @type {any} */ fill, /** @type {string} */ col, /** @type {number} */ w, /** @type {string} */ g, o = 90, b = 6) =>
  [pathD(d), S('paint.setFill', fill.gradient ? fill : { color: fill }), S('paint.setStroke', { color: col }), S('stroke.set', { weight: w, cap: 'round', join: 'round' }), glowFx(g, o, b)];
const ccirc = (/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ r, /** @type {any} */ fill, /** @type {string} */ col, /** @type {number} */ w, /** @type {string} */ g, o = 90, b = 5) =>
  [S('shape.ellipse', { x: cx - r, y: cy - r, width: 2 * r, height: 2 * r }), S('paint.setFill', fill === null ? { none: true } : fill.gradient ? fill : { color: fill }), S('paint.setStroke', { color: col }), S('stroke.set', { weight: w }), glowFx(g, o, b)];
/** A concept recipe from step groups. @param {string} id @param {number} w @param {number} h @param {string} desc @param {any[][]} groups @param {[string, string][]} layers */
const concept = (id, w, h, desc, groups, layers) => recipe(id, desc, [fileNew(id, w, h), ...groups.flat(), S('select.none')], layerMap(id, layers));

function brain() {
  const c = T.cyan;
  const L = ['M68 26 C52 20 32 26 28 44 C18 50 18 66 24 72 C19 86 28 100 42 102 C48 114 62 116 68 110 Z',
    'M44 40 C52 36 58 44 54 52 C48 58 38 54 40 64', 'M60 48 C56 58 62 64 56 72 C50 78 40 74 36 82', 'M34 90 C42 86 50 92 48 100', 'M56 86 C62 82 64 92 60 98', 'M50 30 C46 38 52 40 60 36'];
  const R = L.map((d) => d.replace(/(-?\d+(\.\d+)?) (-?\d+(\.\d+)?)/g, (m, x, _a, y) => `${140 - x} ${y}`));
  const br = [...L, ...R].map((d, i) => cline(d, i % 6 === 0 ? c.e : c.l, i % 6 === 0 ? 3 : 2.2, c.g, 80, 5));
  const nodes = [];
  for (const [x1, y1, x2, y2, x3, y3] of [[44, 66, 34, 66, 34, 74], [96, 52, 106, 52, 106, 44], [96, 88, 108, 88, 108, 96], [44, 50, 36, 50, 36, 42]]) {
    nodes.push(cline(`M${x1} ${y1} L${x2} ${y2} L${x3} ${y3}`, c.l, 1.6, c.g, 80, 4)); nodes.push(ccirc(x3, y3, 3.6, '#060C1C', c.c, 2, c.g, 95, 5));
  }
  for (const [x, y] of [[70, 60], [70, 84]]) nodes.push(ccirc(x, y, 3, '#060C1C', c.c, 2, c.g, 95, 5));
  return concept('prop-brain', 140, 140, 'A neon line brain in two hemispheres with flowing gyri and small circuit nodes.', [[layerNew('brain')], ...br, [layerNew('nodes')], ...nodes],
    [['brain', 'The brain: two hemispheres and gyri in cyan light.'], ['nodes', 'Circuit nodes on short traces, lit separately.']]);
}
function layers() {
  const dia = (/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ w, /** @type {number} */ h) => `M${cx} ${cy - h} L${cx + w} ${cy} L${cx} ${cy + h} L${cx - w} ${cy} Z`;
  const plate = (/** @type {'violet' | 'cyan'} */ tn, /** @type {number} */ cy, /** @type {boolean} */ top) => {
    const c = T[tn];
    return cfill(dia(70, cy, 38, 19), top ? { gradient: { kind: 'linear', angle: -60, stops: [{ offset: 0, color: '#1B1240' }, { offset: 1, color: '#0A0A26' }] } } : '#0A0A26', top ? c.c : c.l, top ? 3 : 2.4, c.g, top ? 90 : 70, top ? 7 : 5);
  };
  /** @type {any[][]} */
  const steps = [[layerNew('ring')], ccirc(70, 70, 56, GLASS, T.violet.e, 2, T.violet.g, 70, 6)];
  /** @type {[string, string][]} */
  const names = [['ring', 'The thin violet circle of dark glass, used only in the strip.']];
  for (const tn of /** @type {('violet' | 'cyan')[]} */ (['violet', 'cyan'])) {
    steps.push([layerNew(tn + '-stack')], plate(tn, 92, false), plate(tn, 72, false), [layerNew(tn + '-top')], plate(tn, 42, true));
    names.push([tn + '-stack', 'The lower two plates in ' + tn + '.'], [tn + '-top', 'The top plate in ' + tn + '.']);
  }
  return concept('prop-layers', 140, 140, 'Three stacked isometric neon plates with gaps, top one fullest; ring and per-tone plates as layers.', steps, names);
}
function gearShield() {
  const c = T.teal, n = 8, ro = 22, ri = 17;
  const sh = 'M70 18 C58 28 42 30 30 30 L30 70 C30 94 50 108 70 120 C90 108 110 94 110 70 L110 30 C98 30 82 28 70 18 Z';
  /** @type {number[][]} */
  const pts = [];
  for (let i = 0; i < n; i++) { const a = i * Math.PI * 2 / n, w = 0.17; for (const [t, r] of [[a - w * 1.6, ri], [a - w, ro], [a + w, ro], [a + w * 1.6, ri]]) pts.push([70 + r * Math.sin(t), 68 - r * Math.cos(t)]); }
  const g = 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L') + ' Z';
  return concept('prop-gear-shield', 140, 140, 'A neon teal shield outline holding a gear of eight teeth with a center hole.',
    [[layerNew('shield')], cfill(sh, GLASS, c.e, 3, c.g, 85, 8), cline('M70 26 C60 34 46 36 36 36 L36 70 C36 90 52 102 70 112 C88 102 104 90 104 70 L104 36 C94 36 80 34 70 26 Z', c.l, 1, c.g, 0, 1, 30),
      [layerNew('gear')], cline(g, c.c, 3.6, c.g, 95, 6), ccirc(70, 68, 7, null, c.c, 3.2, c.g, 95, 5)],
    [['shield', 'The shield outline in teal glass.'], ['gear', 'The eight-toothed gear with its center hole.']]);
}
function globe() {
  const full = (/** @type {'orange' | 'cyan'} */ tn) => {
    const c = T[tn];
    const ring = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ sw) => [S('shape.ellipse', { x, y, width: w, height: h }), noFill(), S('paint.setStroke', { color: c.l }), S('stroke.set', { weight: sw }), glowFx(c.g, 70, 4)];
    return [layerNew(tn), ...ccirc(70, 70, 46, null, c.e, 3, c.g, 80, 7), ...ring(24, 62, 92, 16, 2.4), ...ring(34, 38, 72, 12, 2.2), ...ring(34, 90, 72, 12, 2.2),
      ...cline('M70 24 L70 116', c.l, 2.4, c.g, 70, 4), ...cline('M70 24 C46 44 46 96 70 116', c.l, 2.2, c.g, 70, 4), ...cline('M70 24 C94 44 94 96 70 116', c.l, 2.2, c.g, 70, 4)];
  };
  return concept('prop-globe', 140, 140, 'A neon wireframe globe in orange or cyan, with a white-cyan projection ring.', [full('orange'), full('cyan'), [layerNew('wave')], ccirc(70, 70, 54, null, '#E6FBFF', 1.6, '#8FE6FA', 90, 6)],
    [['orange', 'Orange wireframe globe.'], ['cyan', 'Cyan wireframe globe.'], ['wave', 'A thin white-cyan ring just outside the globe.']]);
}
function medallion() {
  /** @type {any[][]} */
  const st = [];
  /** @type {[string, string][]} */
  const ly = [];
  for (const tn of /** @type {('cyan' | 'violet' | 'blue' | 'red')[]} */ (['cyan', 'violet', 'blue', 'red'])) {
    const c = T[tn];
    st.push([layerNew(tn)], ccirc(75, 75, 60, { gradient: { kind: 'radial', stops: [{ offset: 0, color: '#12264A' }, { offset: 0.7, color: '#08122A' }, { offset: 1, color: '#050A18' }] } }, c.e, 2.2, c.g, 80, 10), ccirc(75, 75, 55, null, c.l, 1, c.g, 0, 1).concat([opacity(35)]));
    ly.push([tn, 'Round dark glass badge with a ' + tn + ' rim and glow.']);
  }
  return concept('prop-medallion', 150, 150, 'A round neon badge: dark glass disc with soft inner gradient, neon rim, outer glow, in four tones.', st, ly);
}
function brokenLink() {
  return concept('prop-broken-link', 140, 90, 'Two chain half-links pulled apart with a red X and sparks at the break.',
    [[layerNew('left')], ...cline('M60 30 L36 30 C20 30 20 60 36 60 L58 60', '#C9D1E2', 7, '#6C8CFF', 70, 8), ...cline('M60 30 L36 30 C20 30 20 60 36 60 L58 60', '#38D6F5', 1.6, '#38D6F5', 0, 1, 60),
      [layerNew('right')], ...cline('M80 30 L104 30 C120 30 120 60 104 60 L82 60', '#C9D1E2', 7, '#9D7BFF', 70, 8), ...cline('M80 30 L104 30 C120 30 120 60 104 60 L82 60', '#9D7BFF', 1.6, '#9D7BFF', 0, 1, 60),
      [layerNew('cut')], ...cline('M64 70 L76 82 M76 70 L64 82', T.red.e, 3.4, T.red.g, 95, 5), ...cline('M66 17 L63 8 M74 17 L78 9', '#FF8A4A', 2.4, T.red.g, 90, 4)],
    [['left', 'Left half-link.'], ['right', 'Right half-link.'], ['cut', 'The red X and the two spark ticks.']]);
}

// ---- the machines: AI chip, robot arm, conveyor, flask (a path with fill, stroke and effects, by options) ----

/** @param {number} a @param {...(string | [string, number])[]} s */
const lin = (a, ...s) => ({ gradient: { kind: 'linear', angle: a, stops: s.map((c, i) => ({ offset: i / (s.length - 1), color: c[0], ...(c[1] !== undefined ? { opacity: c[1] } : {}) })) } });
/** @param {...[string, number]} s */
const rad3 = (...s) => ({ gradient: { kind: 'radial', stops: s.map((c, i) => ({ offset: i / (s.length - 1), color: c[0], opacity: c[1] })) } });
const circPath = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => `M${x - r} ${y}A${r} ${r} 0 1 0 ${x + r} ${y}A${r} ${r} 0 1 0 ${x - r} ${y}Z`;
const f2 = (/** @type {number} */ n) => +n.toFixed(2);
/** The map of "u v" pairs in a path through a function. @param {string} d @param {(a: number, b: number) => number[]} fn */
const mapPath = (d, fn) => d.replace(/(-?[\d.]+)[ ,](-?[\d.]+)/g, (m, a, b) => { const [x, y] = fn(+a, +b); return `${f2(x)} ${f2(y)}`; });

/** A recipe built by drawing paths. */
class Draw {
  /** @param {string} id @param {number} w @param {number} h @param {string} desc */
  constructor(id, w, h, desc) { this.id = id; this.desc = desc; this.steps = [fileNew(id, w, h)]; /** @type {Record<string, any>} */ this.layers = {}; }
  /** @param {string} n @param {string} d */
  layer(n, d) { this.steps.push(layerNew(n)); this.layers[`${this.id}-${n}`] = { layer: n, description: d }; }
  /** @param {string} d @param {{ fill?: any, stroke?: string, w?: number, glow?: [string, number, number], blur?: number, op?: number }} [o] */
  p(d, o = {}) {
    const s = this.steps;
    s.push(pathD(d), S('paint.setFill', o.fill ? (typeof o.fill === 'string' ? { color: o.fill } : o.fill) : { none: true }));
    if (o.stroke) s.push(S('paint.setStroke', { color: o.stroke }), S('stroke.set', { weight: o.w ?? 1, cap: 'round', join: 'round' })); else s.push(noStroke());
    if (o.glow) s.push(glowFx(o.glow[0], o.glow[1], o.glow[2]));
    if (o.blur) s.push(blurFx(o.blur));
    if (o.op !== undefined) s.push(opacity(o.op));
  }
  done() { return recipe(this.id, this.desc, [...this.steps, S('select.none')], this.layers); }
}

function aiChip() {
  const V = T.violet;
  const r = new Draw('prop-ai-chip', 260, 230, 'A glowing isometric AI chip cube of dark violet glass with a brain on its left face, circuit marks on its right face, a faint grid on top, and circuit traces leaving it down to four feet and out to both sides.');
  const L = (/** @type {number} */ u, /** @type {number} */ v) => [75 + 55 * u, 47 + 27.5 * u + 66 * v], Rt = (/** @type {number} */ u, /** @type {number} */ v) => [130 + 55 * u, 74 - 27.5 * u + 66 * v];
  r.layer('glow', 'A soft violet bloom around the cube.');
  r.p(circPath(130, 85, 112), { fill: rad3(['#8B5CF6', 55], ['#8B5CF6', 18], ['#8B5CF6', 0]), op: 100 });
  r.p('M130 20L185 47L185 113L130 140L75 113L75 47Z', { fill: '#8B5CF6', op: 35, blur: 14 });
  r.layer('body', 'The cube: dark violet glass, neon edges, brain, circuit face and top grid.');
  const side = (/** @type {string} */ d, /** @type {number} */ a) => r.p(d, { fill: lin(a, ['#241650'], ['#0C0A26']), stroke: V.e, w: 2 });
  side('M75 47L130 74L130 140L75 113Z', -60);
  side('M130 74L185 47L185 113L130 140Z', -120);
  r.p('M130 20L185 47L130 74L75 47Z', { fill: lin(90, ['#3A2A7A'], ['#17103A']), stroke: V.e, w: 2, glow: [V.g, 80, 8] });
  for (let i = 1; i < 6; i++) { const t = i / 6; r.p(`M${f2(75 + 55 * t)} ${f2(47 - 27 * t)}L${f2(130 + 55 * t)} ${f2(74 - 27 * t)}`, { stroke: V.l, w: .7, op: 35 }); r.p(`M${f2(185 - 55 * t)} ${f2(47 - 27 * t)}L${f2(130 - 55 * t)} ${f2(74 - 27 * t)}`, { stroke: V.l, w: .7, op: 35 }); }
  const br = 'M.50 .20C.40 .12 .24 .16 .22 .30C.12 .34 .12 .50 .22 .56C.20 .70 .32 .80 .44 .76C.48 .84 .54 .84 .58 .78C.70 .80 .80 .70 .78 .56C.88 .50 .88 .34 .78 .30C.76 .16 .60 .12 .50 .20Z M.50 .20L.50 .76 M.50 .34C.42 .34 .36 .40 .36 .46 M.50 .52C.58 .52 .66 .48 .66 .40 M.50 .62C.42 .62 .34 .60 .30 .54 M.50 .46C.56 .46 .62 .52 .62 .60 M.36 .30C.40 .36 .44 .36 .50 .34 M.64 .30C.60 .36 .56 .38 .50 .34';
  r.p(mapPath(br, (a, b) => L(a, b)), { stroke: V.l, w: 2.2, glow: [V.g, 95, 6] });
  r.p(mapPath('M.50 .20L.50 .76', (a, b) => L(a, b)), { stroke: V.c, w: 1, op: 60 });
  [.18, .38, .58, .78].forEach((u, i) => {
    r.p(mapPath(`M${u} .14L${u} .86`, (a, b) => Rt(a, b)), { stroke: V.e, w: .8, op: 50 });
    for (let k = 0; k < 5; k++) { const v = .18 + k * .14, w = .05 + ((i + k) % 3) * .04; r.p(mapPath(`M${u - .0} ${v}L${f2(u + w)} ${v}`, (a, b) => Rt(a, b)), { stroke: V.l, w: 2.2, glow: [V.g, 90, 4] }); }
    const [px, py] = Rt(u + .0, .08);
    r.p(circPath(px, py, 1.8), { fill: V.c, glow: [V.g, 100, 4] });
  });
  r.p(mapPath('M.1 .9L.9 .9', (a, b) => Rt(a, b)), { stroke: V.l, w: 1.4, op: 60 });
  r.p('M130 74L130 140', { stroke: V.c, w: 1.6, glow: [V.g, 100, 7] });
  r.p('M75 47L75 113M185 47L185 113', { stroke: V.l, w: 1.2, op: 70 });
  r.layer('traces', 'Circuit traces and pads: four feet below, one trace out of each side.');
  for (const d of ['M108 127V160H40V211', 'M122 136V178H100V211', 'M138 136V178H160V211', 'M152 127V160H220V211', 'M75 82H44V70H10', 'M185 82H216V70H250']) r.p(d, { stroke: V.l, w: 1.6, glow: [V.g, 90, 5] });
  [[40, 211], [100, 211], [160, 211], [220, 211], [10, 70], [250, 70], [44, 82], [216, 82], [100, 178], [160, 178], [40, 160], [220, 160]].forEach(([x, y], i) => r.p(circPath(x, y, i < 6 ? 3.6 : 2.2), { fill: i < 6 ? V.c : '#0C0A26', stroke: V.l, w: 1.4, glow: [V.g, 100, 5] }));
  return r.done();
}
function robotArm() {
  const V = T.violet, S_ = STEEL;
  const r = new Draw('prop-robot-arm', 150, 200, 'An industrial robot arm: a plinth, base and turret, a lower arm to the elbow, an upper arm with a wrist and a two-finger gripper, in steel with violet edge light.');
  const link = (/** @type {number} */ x1, /** @type {number} */ y1, /** @type {number} */ x2, /** @type {number} */ y2, /** @type {number} */ w) => {
    r.p(`M${x1} ${y1}L${x2} ${y2}`, { stroke: S_.k, w: w + 4, glow: [V.g, 70, 6] }); r.p(`M${x1} ${y1}L${x2} ${y2}`, { stroke: S_.d, w });
    r.p(`M${x1 - 1} ${y1 - 1}L${x2 - 1} ${y2 - 1}`, { stroke: S_.m, w: w * .55 }); r.p(`M${x1 - 2} ${y1 - 2}L${x2 - 2} ${y2 - 2}`, { stroke: S_.l, w: w * .14, op: 80 });
  };
  const joint = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ rad_) => {
    r.p(circPath(x, y, rad_), { fill: lin(-50, [S_.l], [S_.m], [S_.k]), stroke: V.e, w: 1.6, glow: [V.g, 75, 5] }); r.p(circPath(x, y, rad_ * .38), { fill: S_.k, stroke: V.l, w: 1 });
  };
  r.layer('base', 'Plinth, base and turret.');
  r.p('M18 176Q18 168 28 168H122Q132 168 132 176V186Q132 192 124 192H26Q18 192 18 186Z', { fill: lin(90, [S_.m], [S_.d], [S_.k]), stroke: V.e, w: 1.6, glow: [V.g, 70, 6] });
  r.p('M28 169H122', { stroke: V.c, w: 1, op: 70 });
  r.p('M36 168L44 142H106L114 168Z', { fill: lin(0, [S_.d], [S_.m], [S_.d]), stroke: V.e, w: 1.6 });
  r.p('M44 142H106', { stroke: V.l, w: 1.2, op: 80 });
  r.p('M52 142L56 118H94L98 142Z', { fill: lin(0, [S_.d], [S_.l], [S_.m], [S_.d]), stroke: V.e, w: 1.6, glow: [V.g, 60, 5] });
  r.p('M61 130H89M61 136H89', { stroke: S_.k, w: 1.2, op: 70 });
  joint(75, 112, 11);
  r.layer('lower', 'Lower arm, shoulder to elbow.');
  link(75, 112, 98, 44, 13); joint(75, 112, 9); joint(98, 44, 9);
  r.layer('upper', 'Upper arm, wrist and two-finger gripper.');
  link(98, 44, 40, 62, 10); joint(98, 44, 6);
  r.p('M33 58H47V70H33Z', { fill: lin(90, [S_.l], [S_.m], [S_.d]), stroke: V.e, w: 1.4, glow: [V.g, 70, 4] });
  joint(40, 62, 5);
  r.p('M32 70H48V76H32Z', { fill: S_.d, stroke: V.e, w: 1.2 });
  r.p('M34 76L30 98L37 104M46 76L50 98L43 104', { stroke: S_.l, w: 4.5, glow: [V.g, 80, 5] });
  r.p('M34 76L30 98L37 104M46 76L50 98L43 104', { stroke: S_.m, w: 2 });
  return r.done();
}
function conveyor() {
  const V = T.violet, S_ = STEEL;
  const r = new Draw('prop-conveyor', 300, 120, 'A conveyor belt seen slightly from above: dark steel frame, lit rollers along the front, a dark belt with violet edge light, four boxes on it.');
  r.layer('belt', 'Frame, belt and rollers.');
  r.p('M30 54H270L292 82H8Z', { fill: lin(90, ['#1A2040'], ['#0B0F22']), stroke: V.e, w: 1.6, glow: [V.g, 70, 7] });
  r.p('M34 58H266', { stroke: V.l, w: 1, op: 50 });
  for (let i = 1; i < 9; i++) { const t = i / 9; r.p(`M${f2(30 + 240 * t + (-22) * t * 0)} 54L${f2(8 + 284 * t)} 82`, { stroke: V.e, w: .6, op: 18 }); }
  r.p('M8 82H292V104Q292 108 288 108H12Q8 108 8 104Z', { fill: lin(90, [S_.d], [S_.k]), stroke: V.e, w: 1.6, glow: [V.g, 60, 6] });
  r.p('M8 82H292', { stroke: V.c, w: 1.2, op: 80 });
  for (let i = 0; i < 12; i++) { const x = 24 + i * 22.5; r.p(circPath(x, 95, 6), { fill: lin(-50, [S_.m], [S_.k]), stroke: V.l, w: 1.6, glow: [V.g, 80, 4] }); r.p(circPath(x, 95, 2), { fill: S_.l, op: 80 }); }
  r.p('M30 108V116M270 108V116', { stroke: S_.m, w: 4 });
  r.layer('boxes', 'Four boxes spaced evenly on the belt.');
  for (let i = 0; i < 4; i++) {
    const x = 28 + i * 66, y = 78;
    r.p(`M${x} ${y - 24}H${x + 50}V${y}H${x}Z`, { fill: lin(90, ['#3B3560'], ['#1E1B3A']), stroke: V.e, w: 1.4 });
    r.p(`M${x} ${y - 24}L${x + 8} ${y - 32}H${x + 58}L${x + 50} ${y - 24}Z`, { fill: lin(0, ['#4B4380'], ['#2C2754']), stroke: V.l, w: 1.4, glow: [V.g, 70, 4] });
    r.p(`M${x + 50} ${y - 24}L${x + 58} ${y - 32}V${y - 8}L${x + 50} ${y}Z`, { fill: '#15122E', stroke: V.e, w: 1.2 });
    r.p(`M${x + 25} ${y - 24}V${y - 6}`, { stroke: V.l, w: 1, op: 55 });
    r.p(`M${x + 4} ${y - 4}H${x + 46}`, { stroke: V.c, w: .8, op: 30 });
  }
  return r.done();
}
function flask() {
  const B = T.blue;
  const r = new Draw('prop-flask', 100, 100, 'A laboratory Erlenmeyer flask in blue neon line art, with a liquid line and two bubbles.');
  r.layer('glass', 'The flask outline.');
  r.p('M43 20V40L22 80Q17 90 29 90H71Q83 90 78 80L57 40V20', { fill: lin(-60, ['#1E2A66', 40], ['#0A1A33', 20]), stroke: B.e, w: 2.6, glow: [B.g, 85, 8] });
  r.p('M38 13H62', { stroke: B.l, w: 3.4, glow: [B.g, 95, 6] });
  r.p('M43 20H57', { stroke: B.e, w: 1.4, op: 60 });
  r.p('M47 24V38', { stroke: B.c, w: 1.2, op: 55 });
  r.layer('liquid', 'The liquid and its bubbles.');
  r.p('M32.6 62Q41 57 50 62T67.4 62L78 80Q83 90 71 90H29Q17 90 22 80Z', { fill: lin(90, ['#6C8CFF', 70], ['#4F6BFF', 40]), glow: [B.g, 80, 7] });
  r.p('M32.6 62Q41 57 50 62T67.4 62', { stroke: B.c, w: 1.8, glow: [B.g, 90, 5] });
  r.p(circPath(44, 76, 3.2), { stroke: B.c, w: 1.4, glow: [B.g, 95, 4] });
  r.p(circPath(56, 70, 2.2), { stroke: B.c, w: 1.2, glow: [B.g, 95, 4] });
  return r.done();
}

// ---- the threats: terminal, warning, server, hacker, world map ----

/** A path step group: fill (or none), stroke (or none), opacity, then glow. @param {string} d @param {any} fill @param {string | null} stroke @param {number} w @param {string | null} [glow] @param {number} [gop] @param {number} [blur] @param {number | null} [op] */
const tpath = (d, fill, stroke, w, glow = null, gop = 85, blur = 7, op = null) => [
  pathD(d), S('paint.setFill', fill ? fill : { none: true }),
  ...(stroke ? [S('paint.setStroke', { color: stroke }), S('stroke.set', { weight: w, cap: 'round', join: 'round' })] : [noStroke()]),
  ...(op ? [opacity(op)] : []), ...(glow ? [glowFx(glow, gop, blur)] : [])];
const tcirc = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => `M${x - r} ${y} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z `;

function terminal() {
  const id = 'prop-terminal';
  const st = [layerNew('frame'), ...tpath('M28 14 H92 Q104 14 104 26 V74 Q104 86 92 86 H28 Q16 86 16 74 V26 Q16 14 28 14 Z', GLASS, '#38D6F5', 2, '#22C7F0', 80, 8),
    ...tpath('M28 19 H92 Q99 19 99 26 V74 Q99 81 92 81 H28 Q21 81 21 74 V26 Q21 19 28 19 Z', null, '#9BEBFF', 1, null, 85, 7, 25),
    layerNew('prompt'), ...tpath('M36 38 L52 50 L36 62', null, '#C9F6FF', 4.5, '#22C7F0', 90, 6),
    layerNew('cursor'), ...tpath('M60 64 L80 64', null, '#C9F6FF', 4.5, '#22C7F0', 90, 6)];
  return recipe(id, 'A neon terminal window: dark glass edged in cyan light, a prompt chevron and a cursor underscore.', [fileNew(id, 120, 100), ...st, S('select.none')],
    layerMap(id, [['frame', 'The window: dark glass edged in cyan.'], ['prompt', 'The prompt chevron.'], ['cursor', 'The cursor underscore.']]));
}
function warning() {
  const id = 'prop-warning';
  const st = [layerNew('triangle'), ...tpath('M52 24 Q60 12 68 24 L97 76 Q103 90 89 90 L31 90 Q17 90 23 76 Z', GLASS, '#FF4D5E', 2.5, '#F43F5E', 85, 9),
    layerNew('mark'), ...tpath('M60 42 L60 66', null, '#FFD3D8', 5, '#F43F5E', 95, 6), ...tpath(tcirc(60, 78, 3.2), { color: '#FFD3D8' }, null, 0, '#F43F5E', 95, 6)];
  return recipe(id, 'A rounded neon warning triangle in red with an exclamation mark.', [fileNew(id, 120, 110), ...st, S('select.none')],
    layerMap(id, [['triangle', 'The rounded warning triangle in red neon over dark glass.'], ['mark', 'The exclamation mark: a bar and a dot.']]));
}
function server() {
  const id = 'prop-server';
  const st = [layerNew('rack'), ...tpath('M24 12 H76 Q86 12 86 22 V90 Q86 100 76 100 H24 Q14 100 14 90 V22 Q14 12 24 12 Z', GLASS, '#C9D1E2', 2, '#FFFFFF', 45, 8)];
  for (const y of [20, 46, 72]) {
    st.push(...tpath(`M26 ${y} H74 Q78 ${y} 78 ${y + 4} V${y + 18} Q78 ${y + 22} 74 ${y + 22} H26 Q22 ${y + 22} 22 ${y + 18} V${y + 4} Q22 ${y} 26 ${y} Z`, null, '#7482A0', 1.2));
    st.push(...tpath(`M30 ${y + 11} H52`, null, '#C9D1E2', 3, '#FFFFFF', 40, 4));
  }
  st.push(layerNew('lamps'));
  for (const y of [20, 46, 72]) st.push(...tpath(tcirc(62, y + 11, 2.6) + tcirc(70, y + 11, 2.6), { color: '#FFFFFF' }, null, 0, '#FFFFFF', 70, 5));
  return recipe(id, 'A server rack unit in light steel lines with soft white glow: three slots, each with a bar and two lamps.', [fileNew(id, 100, 110), ...st, S('select.none')],
    layerMap(id, [['rack', 'The rack: three slots with their bars.'], ['lamps', 'The six lamp dots.']]));
}
function hacker() {
  const id = 'prop-hacker';
  const st = [layerNew('figure'), ...tpath('M55 14 C38 14 30 30 30 44 C30 53 33 59 37 63 L22 78 C16 83 14 90 14 97 L96 97 C96 90 94 83 88 78 L73 63 C77 59 80 53 80 44 C80 30 72 14 55 14 Z', GLASS, '#FF4D5E', 2.5, '#F43F5E', 80, 8),
    ...tpath('M55 27 C45 27 40 37 40 46 C40 56 46 63 55 63 C64 63 70 56 70 46 C70 37 65 27 55 27 Z', { color: '#04060E' }, '#FF4D5E', 1.2),
    ...tpath('M38 66 Q55 78 72 66', null, '#FF9AA5', 1.8, '#F43F5E', 60, 4),
    layerNew('eyes'), ...tpath('M44 44 L52 48 M66 44 L58 48', null, '#FFD3D8', 3.4, '#F43F5E', 100, 6)];
  return recipe(id, "A hooded figure front-on in red neon line art, face hidden in the hood's shadow except two glowing eyes.", [fileNew(id, 110, 110), ...st, S('select.none')],
    layerMap(id, [['figure', "The hood and shoulders, dark inside, in red neon."], ['eyes', 'The two glowing eyes.']]));
}
function worldMap() {
  const id = 'prop-world-map';
  /** @type {Record<string, [number, number][]>} */
  const polys = {
    na: [[20, 30], [50, 18], [85, 22], [100, 35], [98, 55], [88, 68], [80, 82], [70, 78], [62, 92], [55, 80], [40, 62], [25, 50]],
    gr: [[105, 12], [125, 10], [122, 28], [110, 30]],
    sa: [[78, 98], [100, 98], [118, 115], [108, 140], [95, 165], [88, 168], [84, 140], [74, 115]],
    eu: [[150, 35], [175, 28], [190, 38], [185, 55], [165, 62], [148, 55]],
    af: [[148, 68], [180, 64], [200, 80], [205, 100], [192, 130], [178, 145], [168, 128], [160, 100], [145, 85]],
    as: [[190, 30], [230, 18], [290, 22], [310, 40], [300, 62], [280, 78], [262, 98], [245, 85], [225, 78], [205, 70], [195, 55]],
    in: [[225, 78], [250, 86], [238, 112]],
    au: [[270, 130], [300, 125], [315, 140], [305, 160], [280, 162], [268, 148]],
  };
  /** Even-odd point in polygon. */
  const inside = (/** @type {number} */ x, /** @type {number} */ y, /** @type {[number, number][]} */ p) => {
    let c = false;
    for (let k = 0; k < p.length; k++) { const [x1, y1] = p[k], [x2, y2] = p[(k + p.length - 1) % p.length]; if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) c = !c; }
    return c;
  };
  /** @type {[number, number][]} */
  const pts = [], sp = 5;
  for (let y = 10, r = 0; y < 190; y += sp, r++) for (let x = 10 + (r % 2 ? Math.floor(sp / 2) : 0); x < 330; x += sp) if (Object.values(polys).some((p) => inside(x, y, p))) pts.push([x, y]);
  const glint = pts.filter((p) => Math.hypot(p[0] - 90, p[1] - 58) < 19).filter((_, k) => k % 3 === 0);
  const rest = pts.filter((p) => !glint.some((g) => g[0] === p[0] && g[1] === p[1]));
  const A = rest.filter((_, k) => (k * 7) % 3 !== 0), B = rest.filter((_, k) => (k * 7) % 3 === 0);
  const st = [layerNew('map'), ...tpath(A.map(([x, y]) => tcirc(x, y, 1.3)).join(''), { color: '#3A4A66' }, null, 0),
    ...tpath(B.map(([x, y]) => tcirc(x, y, 1.3)).join(''), { color: '#55678A' }, null, 0, null, 85, 7, 85),
    layerNew('glint'), ...tpath(glint.map(([x, y]) => tcirc(x, y, 1.9)).join(''), { color: '#FF4D5E' }, null, 0, '#F43F5E', 90, 6)];
  return recipe(id, 'A faint dotted world map: continents as a grid of small round dots in muted blue-grey, a few red dots glowing where a threat sits.', [fileNew(id, 340, 200), ...st, S('select.none')],
    layerMap(id, [['map', 'The continents as an even grid of dots.'], ['glint', 'A few brighter red dots.']]));
}

/** Every neon prop's recipe maker, by id. */
const MAKERS = {
  'prop-planet': planet, 'prop-satellite': satellite, 'prop-starfield': starfield, 'prop-earth-horizon': earthHorizon,
  'prop-code-tile': codeTile, 'prop-agent-tile': agentTile, 'prop-arm-tile': armTile, 'prop-churn-tile': churnTile, 'prop-shield-check': shieldCheck, 'prop-cube': cube,
  'prop-brain': brain, 'prop-layers': layers, 'prop-gear-shield': gearShield, 'prop-globe': globe, 'prop-medallion': medallion, 'prop-broken-link': brokenLink,
  'prop-ai-chip': aiChip, 'prop-robot-arm': robotArm, 'prop-conveyor': conveyor, 'prop-flask': flask,
  'prop-terminal': terminal, 'prop-warning': warning, 'prop-server': server, 'prop-hacker': hacker, 'prop-world-map': worldMap,
};

/** The tones and the step helpers, for the other neon prop makers (scripts/bottleneck-props.mjs), so every neon prop draws from one table. */
export { T, GLASS, STEEL, S, layerNew, fileNew, glowFx, blurFx, opacity, recipe, layerMap, pyRound, Rng, radial, linear, fillG, fillC, noFill, noStroke, strokeC, ell, pathD, rad,
  tline, tdot, frame, tile, cline, cfill, ccirc, concept, lin, circPath, f2, mapPath, Draw, tpath, tcirc };

/** Writes recipes into data/crafted, or into the folder given as a draft. @param {Record<string, () => any>} makers @param {string} what */
export function writeRecipes(makers, what) {
  const outDir = process.argv[2] ? path.resolve(process.argv[2]) : path.join(DESIGN, 'data', 'crafted');
  fs.mkdirSync(outDir, { recursive: true });
  for (const [id, make] of Object.entries(makers)) fs.writeFileSync(path.join(outDir, `${id}.json`), JSON.stringify(make(), null, 1) + '\n');
  console.log(`wrote ${Object.keys(makers).length} ${what} into ${outDir}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) writeRecipes(MAKERS, 'neon prop recipes');
