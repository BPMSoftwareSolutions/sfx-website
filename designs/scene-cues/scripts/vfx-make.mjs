// @ts-check
/**
 * Writes the visual effects (designs/scene-cues/data/vfx.json) from their recipes, and checks and measures what it wrote.
 *
 *   node designs/scene-cues/scripts/vfx-make.mjs            write data/vfx.json
 *   node designs/scene-cues/scripts/vfx-make.mjs --check    hold the file on disk to its contract, each type to the scene layer's objects contract and the rig
 *                                                           rules, and every effect to its own rules (hidden at home and at both ends of its run, seconds)
 *   node designs/scene-cues/scripts/vfx-make.mjs --report   print each effect's seconds, colours, parts and the box it fills while it plays
 *
 * Every effect is an object type in the scene layer's part and rig grammar, in metres, drawn by the same engine. A particle is a handful of parts on a
 * joint chain of its own: a revolute joint turns it to its heading (yaw) and its elevation (pitch), a prismatic joint throws it out along the way it
 * faces, another lets it fall or rise, a scale joint grows or shrinks it, and a light joint shows it as much as its value says (0 shows nothing). Every
 * action eases smoothly (a key names only the joints it moves), so a burst of bits staggered in time reads as many bits and not one blob.
 *
 * The rig rules (src/lib/spatial-rig.js) hold a sliding joint's parts to what they slide on, at both ends of the slide, measured on the parts' bounding
 * spheres. A particle thrown a metre from its pivot would break them, so each sliding joint rides a "reach" joint: a light joint that is never lit (its
 * value is always 0, so it is never drawn), carrying a sliver of a sphere as long as the slide. The anchor, the one part that stays, is a tenth of a
 * millimetre across. Nothing is drawn but the lit particles.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, hold } from './design.mjs';

const FILE = path.join(DESIGN, 'data/vfx.json');
const EPS = 1e-4;
/** A scale joint's home: the declared size of what it carries is its size at this value, and a key says k times the declared size as k times this. */
const SCALE_HOME = 0.2;
/** @param {number} n @param {number} [k] */
const round = (n, k = 1e4) => Math.round(n * k) / k;
/** A seeded stream of numbers in [0, 1), so the file is the same each time it is made. @param {number} seed */
const stream = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** @typedef {{ mesh: string, at: number[], size: number[], color: any, glow?: number, rotate?: number[], repeat?: { count: number, step: number[] } }} Part */

/** One effect's rig being put together: its joints, each joint's values in time, and the longest slide any joint makes. */
class Rig {
  /** @param {string} fixedColor */
  constructor(fixedColor = 'dark') {
    /** @type {any[]} */ this.joints = [];
    /** @type {Map<string, number[][]>} */ this.track = new Map();
    /** @type {Part[]} */ this.slivers = [];
    this.need = 0.05;
    this.fixedColor = fixedColor;
    // The root reach: every chain starts under it.
    this.reach = this.guide(undefined, [0, 0, 0], 'reach', 'Reach (never lit)');
  }
  /** A reach joint: a light that is never lit, carrying a sliver whose bounding sphere spans the slides below it. @param {string | undefined} parent @param {number[]} at @param {string} id @param {string} label */
  guide(parent, at, id, label) {
    /** @type {Part} */
    const sliver = { mesh: 'sphere', at: [...at], size: [1, EPS, EPS], color: this.fixedColor };
    this.slivers.push(sliver);
    const j = { id, label, ...(parent ? { parent } : {}), type: 'light', min: 0, max: 1, home: 0, parts: [sliver] };
    this.joints.push(j);
    return id;
  }
  /** @param {number[]} at @returns {Part} */
  dot(at) { return { mesh: 'sphere', at: [...at], size: [EPS, EPS, EPS], color: this.fixedColor }; }
  /** Values of one joint in time, as [share of the run, value] pairs. @param {string} id @param {number[][]} points */
  set(id, points) {
    const rounded = points.map(([t, v]) => [round(t, 1e3), round(v)]);
    rounded.forEach(([t], i) => { if (t < 0 || t > 1 || (i && t <= rounded[i - 1][0])) throw new Error(`${id}: its values run forward in time, from 0 to 1 (${JSON.stringify(rounded)})`); });
    this.track.set(id, rounded);
  }
  /** A sliding or growing joint, ranged to cover what its values reach. @param {any} j @param {number[][]} points */
  add(j, points) {
    // A growth is a size against the joint's home: its home is small, so a part that grows several times over slides only a short way in the rig rules'
    // reckoning (a scale joint's value is measured as a slide along its axis).
    if (j.type === 'scale') { j.home = SCALE_HOME; points = points.map(([t, v]) => [t, v * SCALE_HOME]); }
    const vs = points.map((p) => p[1]);
    if (j.type === 'revolute') { j.min = -360; j.max = 360; } else { j.min = round(Math.min(j.home, ...vs) - 0.05); j.max = round(Math.max(j.home, ...vs) + 0.05); this.need = Math.max(this.need, Math.abs(j.min - j.home), Math.abs(j.max - j.home)); }
    this.joints.push(j);
    this.set(j.id, points);
    return j.id;
  }
  /**
   * One particle: parts that stand at its start, thrown out, dropped or lifted, grown, and shown by a light.
   * @param {string} id @param {string} label
   * @param {{ at?: number[], parts: Part[], yaw?: number, up?: number, throw?: number[][], drop?: number[][], grow?: { from: number, to: number, t0: number, t1: number, round?: boolean, axis?: string }, show: number[][], parent?: string }} s
   *   at: where it starts; yaw: degrees about the vertical; up: degrees above the floor plane it is thrown; throw: [share, metres out along its way];
   *   drop: [share, metres down from the start, negative to rise]; grow: size against its start over a span; show: [share, 0..1]
   */
  particle(id, label, s) {
    const o = s.at ?? [0, 0, 0];
    let parent = s.parent ?? this.reach;
    let n = 0;
    const lift = (/** @type {string} */ under, /** @type {string} */ what) => this.guide(under, o, `${id}-g${++n}`, `${label} ${what} reach`);
    if (s.yaw !== undefined || s.up !== undefined || s.throw) {
      parent = this.add({ id: `${id}-yaw`, label: `${label} heading`, parent, type: 'revolute', axis: 'y', at: o, min: 0, max: 0, home: 0, parts: [this.dot(o)] }, [[0, s.yaw ?? 0]]);
    }
    if (s.drop) {
      parent = this.add({ id: `${id}-fall`, label: `${label} fall`, parent: lift(parent, 'fall'), type: 'prismatic', axis: 'y', at: o, min: 0, max: 0, home: 0, parts: [this.dot(o)] }, s.drop.map(([t, d]) => [t, -d]));
    }
    if (s.yaw !== undefined || s.up !== undefined || s.throw) {
      parent = this.add({ id: `${id}-tilt`, label: `${label} elevation`, parent, type: 'revolute', axis: 'x', at: o, min: 0, max: 0, home: 0, parts: [this.dot(o)] }, [[0, -(s.up ?? 0)]]);
    }
    if (s.throw) {
      parent = this.add({ id: `${id}-throw`, label: `${label} throw`, parent: lift(parent, 'throw'), type: 'prismatic', axis: 'z', at: o, min: 0, max: 0, home: 0, parts: [this.dot(o)] }, s.throw);
    }
    if (s.grow) {
      const { from, to, t0, t1 } = s.grow;
      // Round: the three growths each grow two of the sides, so each carries the square root of the size and all three sides end at the size itself.
      const axes = s.grow.round ? ['y', 'x', 'z'] : [s.grow.axis ?? 'y'];
      for (const axis of axes) {
        const k = s.grow.round ? Math.sqrt : (/** @type {number} */ v) => v;
        parent = this.add({ id: `${id}-grow${axes.length > 1 ? axis : ''}`, label: `${label} growth`, parent: lift(parent, 'growth'), type: 'scale', axis, at: o, min: 0, max: 0, home: 1, parts: [this.dot(o)] }, [[t0, k(from)], [t1, k(to)]]);
      }
    }
    const shown = `${id}-show`;
    this.joints.push({ id: shown, label: `${label} shown`, parent, type: 'light', min: 0, max: 1, home: 0, parts: s.parts.map((p) => ({ ...p, at: p.at.map((v, i) => round(v + o[i])) })) });
    this.set(shown, s.show);
    return shown;
  }
  /**
   * A lit set of parts that stays where it is (a bar, a sheet), optionally slid, grown, and shown by a light.
   * @param {string} id @param {string} label @param {{ parts: Part[], show: number[][], slide?: { axis: string, points: number[][], at?: number[] }, grow?: { axis: string, points: number[][], at?: number[] } }} s
   */
  piece(id, label, s) {
    let parent = this.reach;
    const at = s.slide?.at ?? s.grow?.at ?? [0, 0, 0];
    if (s.slide) parent = this.add({ id: `${id}-slide`, label: `${label} slide`, parent: this.guide(parent, at, `${id}-g1`, `${label} slide reach`), type: 'prismatic', axis: s.slide.axis, at, min: 0, max: 0, home: 0, parts: [this.dot(at)] }, s.slide.points);
    if (s.grow) parent = this.add({ id: `${id}-grow`, label: `${label} growth`, parent: this.guide(parent, at, `${id}-g2`, `${label} growth reach`), type: 'scale', axis: s.grow.axis, at, min: 0, max: 0, home: 1, parts: [this.dot(at)] }, s.grow.points);
    this.joints.push({ id: `${id}-show`, label: `${label} shown`, parent, type: 'light', min: 0, max: 1, home: 0, parts: s.parts });
    this.set(`${id}-show`, s.show);
    return `${id}-show`;
  }
  /** The finished rig: the reach slivers as long as the longest slide, and a run action keyed from what each joint says. @param {number} seconds @param {string} label */
  finish(seconds, label) {
    for (const j of this.joints) for (const p of j.parts) this.need = Math.max(this.need, Math.hypot(...p.at) + (p.repeat ? Math.hypot(...p.repeat.step) * p.repeat.count : 0));
    const R = Math.ceil((this.need + 0.1) * 10) / 10;
    for (const s of this.slivers) s.size[0] = R;
    const lights = this.joints.filter((j) => j.type === 'light');
    for (const j of lights) {
      const points = this.track.get(j.id);
      if (points && (points[0][0] !== 0 || points[0][1] !== 0 || points.at(-1)?.[0] !== 1 || points.at(-1)?.[1] !== 0)) throw new Error(`${j.id}: a light must run from 0 at the start to 0 at the end`);
    }
    /** @type {Map<number, Record<string, number>>} */
    const at = new Map([[0, {}], [1, {}]]);
    for (const [id, points] of this.track) for (const [t, v] of points) { if (!at.has(t)) at.set(t, {}); /** @type {any} */ (at.get(t))[id] = v; }
    for (const j of lights) for (const t of [0, 1]) /** @type {any} */ (at.get(t))[j.id] = 0;
    const keys = [...at].sort((a, b) => a[0] - b[0]).map(([t, joints]) => ({ at: t, joints }));
    return { joints: this.joints, actions: { run: { label, seconds, ease: 'smooth', keys } } };
  }
}

/** A part's lump of colour and light. @param {string} mesh @param {number[]} at @param {number[]} size @param {any} color @param {number} [glow] @param {number[]} [rotate] @returns {Part} */
const P = (mesh, at, size, color, glow, rotate) => ({ mesh, at: at.map((v) => round(v)), size: size.map((v) => round(v)), ...(rotate ? { rotate } : {}), color, ...(glow !== undefined ? { glow } : {}) });
/** A value between a and b. @param {() => number} r @param {number} a @param {number} b */
const between = (r, a, b) => a + (b - a) * r();

// ---------------------------------------------------------------------------------------------------------------------------------------------- the effects

/** @returns {any} */
function dustPuff() {
  const r = stream(11), g = new Rig();
  const dust = [{ mix: ['gold', 'slate', 0.62] }, { mix: ['gold', 'slate', 0.5] }, { mix: ['gold', 'slate', 0.7] }];
  // Fourteen puffs kicked out round the foot, low to the floor, each a lump of two overlapping clouds that spreads as it goes and drifts up a little.
  for (let i = 0; i < 14; i++) {
    const a = (360 / 14) * i + between(r, -11, 11), r0 = between(r, 0.065, 0.1), ts = between(r, 0, 0.07), te = ts + between(r, 0.5, 0.72), c = dust[i % 3];
    g.particle(`puff${i + 1}`, `Puff ${i + 1}`, {
      at: [0, 0.05, 0], yaw: a, up: between(r, 10, 32),
      throw: [[ts, 0], [te, between(r, 0.42, 0.9)]],
      grow: { from: 0.55, to: between(r, 2.8, 3.6), t0: ts, t1: te + 0.1 },
      parts: [P('sphere', [0, 0, 0], [r0, r0 * 0.75, r0], c, 0.06), P('sphere', [r0 * 0.5, r0 * 0.12, -r0 * 0.35], [r0 * 0.7, r0 * 0.55, r0 * 0.7], c, 0.05)],
      show: [[0, 0], [ts + 0.03, 0], [ts + 0.12, between(r, 0.42, 0.58)], [ts + 0.4, 0.3], [Math.min(0.99, te + 0.32), 0], [1, 0]],
    });
  }
  // Four slow, big billows over the middle, which hang the longest.
  for (let i = 0; i < 4; i++) {
    const a = 45 + 90 * i + between(r, -20, 20), r0 = between(r, 0.1, 0.14), ts = between(r, 0.02, 0.1);
    g.particle(`billow${i + 1}`, `Billow ${i + 1}`, {
      at: [0, 0.08, 0], yaw: a, up: between(r, 38, 52),
      throw: [[ts, 0], [0.9, between(r, 0.3, 0.5)]],
      grow: { from: 0.6, to: between(r, 3.8, 4.6), t0: ts, t1: 0.95 },
      parts: [P('sphere', [0, 0, 0], [r0, r0 * 0.7, r0], dust[(i + 1) % 3], 0.05), P('sphere', [-r0 * 0.5, r0 * 0.15, r0 * 0.3], [r0 * 0.75, r0 * 0.55, r0 * 0.75], dust[i % 3], 0.04)],
      show: [[0, 0], [ts + 0.05, 0], [ts + 0.22, 0.34], [0.6, 0.24], [0.99, 0], [1, 0]],
    });
  }
  // Grit thrown up and out, falling back to the floor.
  for (let i = 0; i < 12; i++) {
    const a = between(r, 0, 360), s0 = between(r, 0.012, 0.02), ts = between(r, 0, 0.06), te = ts + between(r, 0.3, 0.45);
    g.particle(`grit${i + 1}`, `Grit ${i + 1}`, {
      at: [0, 0.05, 0], yaw: a, up: between(r, 25, 60),
      throw: [[ts, 0], [te, between(r, 0.4, 1)]],
      drop: [[ts, 0], [Math.min(1, te + 0.35), between(r, 0.18, 0.34)]],
      parts: [P('sphere', [0, 0, 0], [s0, s0, s0], { mix: ['dark', 'gold', 0.4] })],
      show: [[0, 0], [ts + 0.02, 0], [ts + 0.05, 0.95], [te + 0.18, 0.9], [Math.min(0.99, te + 0.3), 0], [1, 0]],
    });
  }
  // The ring of air thrown flat across the floor, faint and wide.
  g.piece('wave', 'Floor wave', {
    parts: [P('ring', [0, 0.02, 0], [0.25, 0.12, 0.25], { mix: ['gold', 'slate', 0.6] }, 0.04)],
    grow: { axis: 'y', points: [[0, 0.5], [0.55, 3.4]], at: [0, 0.02, 0] },
    show: [[0, 0], [0.04, 0.3], [0.3, 0.16], [0.6, 0], [1, 0]],
  });
  return { label: 'Dust puff', meaning: 'Dust kicked up where something heavy meets the floor: a ring of soft puffs thrown out low, spreading and rising, with grit falling back.', glyph: 'download', stands: 'foot',
    type: { label: 'Dust puff', meaning: 'A ring of soft dust puffs thrown out low and wide, spreading and rising, with grit that falls back to the floor.', labelHeight: 0.8, parts: [g.dot([0, 0, 0])], rig: g.finish(1.6, 'Kick up dust') } };
}

/** @returns {any} */
function sparkBurst() {
  const r = stream(23), g = new Rig();
  const hot = [{ mix: ['gold', 'white', 0.55] }, { mix: ['gold', 'white', 0.8] }, 'gold'];
  // The arc itself: a white flash that flickers, with a blue halo round it.
  g.particle('arc', 'Arc', {
    parts: [P('sphere', [0, 0, 0], [0.05, 0.05, 0.05], 'white', 1)],
    grow: { from: 0.8, to: 1.5, t0: 0, t1: 0.2, round: true },
    show: [[0, 0], [0.02, 1], [0.06, 0.4], [0.1, 0.95], [0.16, 0.3], [0.22, 0.7], [0.3, 0], [1, 0]],
  });
  g.particle('halo', 'Halo', {
    grow: { from: 0.7, to: 2.6, t0: 0, t1: 0.3, round: true },
    parts: [P('sphere', [0, 0, 0], [0.12, 0.12, 0.12], 'blue', 0.7)],
    show: [[0, 0], [0.03, 0.5], [0.12, 0.3], [0.3, 0], [1, 0]],
  });
  // Fourteen hot streaks, thrown fast and slowing, falling as they cool, shortening as they go dim.
  for (let i = 0; i < 14; i++) {
    const a = (360 / 14) * i + between(r, -14, 14), ts = between(r, 0, 0.05), te = ts + between(r, 0.38, 0.55), end = te + between(r, 0.12, 0.3);
    g.particle(`spark${i + 1}`, `Spark ${i + 1}`, {
      yaw: a, up: between(r, -5, 70),
      throw: [[ts, 0], [te, between(r, 0.7, 1.7)]],
      drop: [[ts, 0], [1, between(r, 0.5, 1.2)]],
      grow: { from: 1, to: 0.3, t0: ts + 0.1, t1: end, axis: 'x' },
      parts: [P('box', [0, 0, 0], [0.006, 0.006, between(r, 0.05, 0.085)], hot[i % 3], 1)],
      show: [[0, 0], [ts + 0.04, 0], [ts + 0.06, 1], [te, 0.85], [Math.min(0.98, end), 0], [1, 0]],
    });
  }
  // Eight slower embers that hang on and glow warm.
  for (let i = 0; i < 8; i++) {
    const a = between(r, 0, 360), s0 = between(r, 0.011, 0.016), ts = between(r, 0.02, 0.1), te = ts + between(r, 0.4, 0.6);
    g.particle(`ember${i + 1}`, `Ember ${i + 1}`, {
      yaw: a, up: between(r, 10, 75),
      throw: [[ts, 0], [te, between(r, 0.35, 0.9)]],
      drop: [[ts, 0], [1, between(r, 0.7, 1.4)]],
      parts: [P('sphere', [0, 0, 0], [s0, s0, s0], 'warn', 0.9)],
      show: [[0, 0], [ts + 0.05, 0], [ts + 0.08, 0.95], [te, 0.8], [Math.min(0.98, te + between(r, 0.2, 0.35)), 0], [1, 0]],
    });
  }
  return { label: 'Spark burst', meaning: 'Sparks flying from an electrical fault: a white-blue arc flash, hot streaks thrown out and falling, and embers that hang on and glow.', glyph: 'bolt', stands: 'top',
    type: { label: 'Spark burst', meaning: 'An arc flash with hot streaks thrown out and falling as they cool, and a few slow embers.', labelHeight: 0.4, parts: [g.dot([0, 0, 0])], rig: g.finish(1, 'Fly out and fall') } };
}

/** @returns {any} */
function scanSweep() {
  const g = new Rig();
  const sheet = (/** @type {any} */ color, /** @type {number} */ glow, /** @type {number} */ y) => [P('box', [0, y, 0], [1.1, 0.012, 0.9], color, glow)];
  const frame = [
    P('box', [0, 0, 0.45], [1.1, 0.02, 0.02], 'white', 1), P('box', [0, 0, -0.45], [1.1, 0.02, 0.02], 'white', 1),
    P('box', [0.55, 0, 0], [0.02, 0.02, 0.9], 'white', 1), P('box', [-0.55, 0, 0], [0.02, 0.02, 0.9], 'white', 1),
    { ...P('box', [-0.5, 0.004, 0], [0.006, 0.006, 0.9], 'ice', 1), repeat: { count: 11, step: [0.1, 0, 0] } },
  ];
  const down = (/** @type {number} */ lag) => [[0.06 + lag, 0], [0.6 + lag, -1], [0.66 + lag, -1], [Math.min(0.985, 0.9 + lag * 0.6), 0]];
  // The bright sheet goes down through the opening and back up, a little dimmer; three fainter copies trail it by a moment each.
  g.piece('lead', 'Lead sheet', { parts: [...sheet('ice', 0.9, 0), ...frame], slide: { axis: 'y', points: down(0) }, show: [[0, 0], [0.1, 0.95], [0.55, 0.95], [0.66, 0.7], [0.9, 0.7], [1, 0]] });
  [[0.045, 0.4], [0.09, 0.26], [0.135, 0.14]].forEach(([lag, peak], i) => {
    g.piece(`wake${i + 1}`, `Wake ${i + 1}`, { parts: sheet('blue', 0.6, 0), slide: { axis: 'y', points: down(lag) }, show: [[0, 0], [0.1 + lag, peak], [0.55 + lag, peak], [0.66 + lag, peak * 0.6], [0.93, 0], [1, 0]] });
  });
  return { label: 'Scan sweep', meaning: "A scanner's light sweeping across what passes through it: a thin bright sheet drops through the arch and back, with fainter copies trailing it.", glyph: 'search', stands: 'top',
    type: { label: 'Scan sweep', meaning: 'A thin glowing sheet, a metre wide, that sweeps down through an opening and back up, with fainter copies trailing it.', labelHeight: 0.3, parts: [g.dot([0, 0, 0])], rig: g.finish(1.4, 'Sweep down and back') } };
}

/** @returns {any} */
function beamFlash() {
  const g = new Rig();
  const y = 0.05;
  g.piece('core', 'Beam core', { parts: [P('box', [0, y, 0], [1, 0.008, 0.008], 'white', 1)], show: [[0, 0], [0.12, 1], [0.3, 0.55], [0.75, 0.12], [1, 0]] });
  g.piece('glow', 'Beam glow', { parts: [P('box', [0, y, 0], [1, 0.03, 0.03], 'stop', 0.8)], grow: { axis: 'x', points: [[0, 1], [0.4, 2.2]], at: [0, y, 0] }, show: [[0, 0], [0.1, 0.6], [0.35, 0.3], [0.8, 0], [1, 0]] });
  g.piece('left', 'Left eye', { parts: [P('box', [-0.5, y, 0], [0.05, 0.05, 0.05], 'stop', 1)], show: [[0, 0], [0.08, 1], [0.6, 0.6], [1, 0]] });
  g.piece('right', 'Right eye', { parts: [P('box', [0.5, y, 0], [0.05, 0.05, 0.05], 'stop', 1)], show: [[0, 0], [0.08, 1], [0.6, 0.6], [1, 0]] });
  g.particle('flare', 'Break flare', { at: [0, y, 0], parts: [P('sphere', [0, 0, 0], [0.05, 0.05, 0.05], 'white', 1)], grow: { from: 0.6, to: 1.8, t0: 0, t1: 0.3, round: true }, show: [[0, 0], [0.06, 1], [0.3, 0], [1, 0]] });
  return { label: 'Beam flash', meaning: 'A sensing beam across a belt lighting as something breaks it: a thin red bar a metre long that flares white where it is broken, then fades.', glyph: 'eye', stands: 'foot',
    type: { label: 'Beam flash', meaning: 'A thin bar one metre long along x, with an eye at each end, that lights, flares white at the middle and fades.', labelHeight: 0.3, parts: [g.dot([0, 0, 0])], rig: g.finish(0.5, 'Light and fade') } };
}

/** @returns {any} */
function cameraFlash() {
  const g = new Rig(), r = stream(37);
  g.particle('core', 'Core', { parts: [P('sphere', [0, 0, 0], [0.07, 0.07, 0.07], 'white', 1)], grow: { from: 0.7, to: 1.4, t0: 0, t1: 0.3, round: true }, show: [[0, 0], [0.05, 1], [0.3, 0.3], [0.75, 0], [1, 0]] });
  g.particle('halo', 'Halo', { grow: { from: 0.6, to: 2.2, t0: 0, t1: 0.8, round: true }, parts: [P('sphere', [0, 0, 0], [0.12, 0.12, 0.12], 'ice', 0.8)], show: [[0, 0], [0.06, 0.5], [0.4, 0.2], [0.85, 0], [1, 0]] });
  // The star: a long spike along each axis and a shorter pair on the diagonals.
  const spikes = [['x', [0.6, 0.012, 0.012], 0, 'ice', 'y'], ['y', [0.012, 0.6, 0.012], 0, 'ice', 'x'], ['z', [0.012, 0.012, 0.6], 0, 'ice', 'x'], ['d1', [0.38, 0.01, 0.01], 0.7854, 'white', 'z'], ['d2', [0.38, 0.01, 0.01], -0.7854, 'white', 'z']];
  // Each spike grows along its length: the growth that scales across the plane its axis is normal to takes an axis the spike is thin in.
  for (const [id, size, turn, color, axis] of /** @type {any[]} */ (spikes)) g.piece(`spike-${id}`, `Spike ${id}`, { parts: [P('box', [0, 0, 0], size, color, 1, turn ? [0, 0, turn] : undefined)], grow: { axis, points: [[0, 0.5], [0.3, 1.1]] }, show: [[0, 0], [0.06, 0.9], [0.35, 0.3], [0.65, 0], [1, 0]] });
  for (let i = 0; i < 6; i++) {
    const a = (360 / 6) * i + between(r, -20, 20), ts = between(r, 0, 0.05), te = ts + between(r, 0.3, 0.45);
    g.particle(`glint${i + 1}`, `Glint ${i + 1}`, { yaw: a, up: between(r, -20, 40), throw: [[ts, 0], [te, between(r, 0.25, 0.55)]], parts: [P('sphere', [0, 0, 0], [0.012, 0.012, 0.012], 'white', 1)], show: [[0, 0], [ts + 0.03, 0], [ts + 0.06, 1], [te, 0.5], [Math.min(0.95, te + 0.15), 0], [1, 0]] });
  }
  return { label: 'Camera flash', meaning: "A machine vision camera's strobe at capture: a white core that flares and fades, a star of spikes and a few glints thrown out.", glyph: 'sparkle', stands: 'top',
    type: { label: 'Camera flash', meaning: 'A bright white core with a halo, a star of spikes and a few glints, over four tenths of a second.', labelHeight: 0.4, parts: [g.dot([0, 0, 0])], rig: g.finish(0.4, 'Strobe') } };
}

/**
 * A ring spreading across the floor: echoes of one ring, a pool of light under them, a flash at the middle and motes drifting up.
 * @param {{ seed: number, color: string, ring: number[], rings: number[][], pool: number[][], flash: number[][], motes: number, crack?: boolean, mark?: boolean }} o
 */
function pulse(o) {
  const r = stream(o.seed), g = new Rig();
  o.rings.forEach(([ts, te, peak], i) => g.piece(`ring${i + 1}`, `Ring ${i + 1}`, {
    parts: [P('ring', [0, 0.012, 0], [0.5, o.ring[0], 0.5], o.color, o.ring[1])],
    grow: { axis: 'y', points: [[ts, 0.2], [te, o.ring[2]]], at: [0, 0.012, 0] },
    show: [[0, 0], [ts + 0.04, peak], [(ts + te) / 2, peak * 0.62], [Math.min(0.99, te + 0.05), 0], [1, 0]],
  }));
  g.piece('pool', 'Pool of light', { parts: [P('cylinder', [0, 0.006, 0], [0.5, 0.006, 0.5], o.color, 0.5)], grow: { axis: 'y', points: [[0, 0.2], [0.7, 2]], at: [0, 0.006, 0] }, show: [[0, 0], ...o.pool, [1, 0]] });
  g.piece('flash', 'Flash', { parts: [P('cylinder', [0, 0.02, 0], [0.14, 0.01, 0.14], { mix: [o.color, 'white', 0.5] }, 1)], grow: { axis: 'y', points: [[0, 0.6], [0.3, 1.8]], at: [0, 0.02, 0] }, show: [[0, 0], ...o.flash, [1, 0]] });
  for (let i = 0; i < o.motes; i++) {
    const a = between(r, 0, Math.PI * 2), rad = between(r, 0.08, 0.32), ts = between(r, 0.08, 0.45), s0 = between(r, 0.014, 0.022);
    g.particle(`mote${i + 1}`, `Mote ${i + 1}`, { at: [round(Math.cos(a) * rad), 0.04, round(Math.sin(a) * rad)], drop: [[ts, 0], [Math.min(1, ts + 0.6), -between(r, 0.35, 0.6)]], parts: [P('sphere', [0, 0, 0], [s0, s0, s0], o.color, 1)], show: [[0, 0], [ts + 0.02, 0], [ts + 0.1, 0.9], [ts + 0.45, 0.4], [Math.min(0.99, ts + 0.6), 0], [1, 0]] });
  }
  if (o.crack) for (let i = 0; i < 8; i++) {
    const ts = between(r, 0.02, 0.1), te = ts + between(r, 0.3, 0.45);
    g.particle(`shard${i + 1}`, `Shard ${i + 1}`, { at: [0, 0.03, 0], yaw: (360 / 8) * i + between(r, -10, 10), up: 0, throw: [[ts, 0], [te, between(r, 0.5, 0.95)]], parts: [P('box', [0, 0, 0], [0.03, 0.008, between(r, 0.14, 0.22)], o.color, 1)], show: [[0, 0], [ts + 0.02, 0], [ts + 0.05, 1], [te, 0.7], [Math.min(0.99, te + 0.2), 0], [1, 0]] });
  }
  if (o.mark) {
    for (const [id, turn] of [['a', 0.7854], ['b', -0.7854]]) g.piece(`cross-${id}`, `Cross ${id}`, { parts: [P('box', [0, 0.03, 0], [0.5, 0.012, 0.09], 'stop', 1, [0, /** @type {number} */ (turn), 0])], grow: { axis: 'y', points: [[0, 0.5], [0.2, 1]], at: [0, 0.03, 0] }, show: [[0, 0], [0.04, 1], [0.5, 0.9], [0.85, 0], [1, 0]] });
  }
  return g;
}

/** @returns {any} */
function confirmPulse() {
  const g = pulse({ seed: 41, color: 'ok', ring: [0.1, 0.75, 2.4], rings: [[0, 0.75, 0.95], [0.12, 0.82, 0.65], [0.26, 0.92, 0.4]], pool: [[0.05, 0.32], [0.5, 0.12], [0.75, 0]], flash: [[0.03, 1], [0.15, 0.5], [0.3, 0]], motes: 7 });
  return { label: 'Confirm pulse', meaning: 'A green ring spreading from a device that confirms: a flash at the middle, three rings one after another, a pool of light and motes drifting up.', glyph: 'check-circle', stands: 'foot',
    type: { label: 'Confirm pulse', meaning: 'Three green rings spreading flat across the floor from a flash, over a pool of light, with motes drifting up.', labelHeight: 0.7, parts: [g.dot([0, 0, 0])], rig: g.finish(1.2, 'Spread and fade') } };
}

/** @returns {any} */
function faultPulse() {
  const g = pulse({ seed: 53, color: 'stop', ring: [0.2, 1, 2.2], rings: [[0, 0.5, 1], [0.38, 0.92, 0.85]], pool: [[0.03, 0.55], [0.1, 0.2], [0.16, 0.5], [0.3, 0.1], [0.4, 0.45], [0.7, 0]], flash: [[0.03, 1], [0.1, 0.4], [0.4, 1], [0.5, 0]], motes: 0, crack: true, mark: true });
  return { label: 'Fault pulse', meaning: 'A red ring spreading from something that fails: a flash and a cross at the middle, two hard rings one after the other, and shards thrown across the floor.', glyph: 'siren', stands: 'foot',
    type: { label: 'Fault pulse', meaning: 'Two hard red rings spreading flat from a flash and a cross, over a flickering pool of light, with shards thrown across the floor.', labelHeight: 0.7, parts: [g.dot([0, 0, 0])], rig: g.finish(1.2, 'Strike twice') } };
}

/** @returns {any} */
function exhaustPuff() {
  const r = stream(67), g = new Rig();
  const smoke = [{ mix: ['slate', 'dark', 0.5] }, { mix: ['slate', 'dark', 0.35] }, { mix: ['slate', 'dark', 0.62] }];
  // The engine's first cough is a spark of heat at the pipe.
  g.particle('cough', 'Cough', { grow: { from: 0.7, to: 2, t0: 0, t1: 0.15, round: true }, parts: [P('sphere', [0, 0, 0], [0.04, 0.04, 0.04], 'warn', 0.8)], show: [[0, 0], [0.02, 0.75], [0.12, 0], [1, 0]] });
  // Ten puffs, one after another, rising in a leaning column and growing as they go.
  for (let i = 0; i < 10; i++) {
    const ts = 0.02 + i * 0.055 + between(r, -0.01, 0.01), te = Math.min(1, ts + between(r, 0.42, 0.5)), r0 = between(r, 0.05, 0.075);
    g.particle(`puff${i + 1}`, `Puff ${i + 1}`, {
      yaw: 40 + between(r, -30, 30), up: between(r, 58, 80),
      throw: [[ts, 0], [te, between(r, 0.6, 1.15)]],
      grow: { from: 0.7, to: between(r, 4, 5), t0: ts, t1: Math.min(1, te + 0.2), round: true },
      parts: [P('sphere', [0, 0, 0], [r0, r0, r0], smoke[i % 3], 0), P('sphere', [r0 * 0.55, r0 * 0.2, -r0 * 0.3], [r0 * 0.7, r0 * 0.7, r0 * 0.7], smoke[(i + 1) % 3], 0)],
      show: [[0, 0], [ts + 0.02, 0], [ts + 0.1, i < 2 ? 0.62 : 0.5], [ts + 0.4, 0.24], [Math.min(0.99, ts + 0.6), 0], [1, 0]],
    });
  }
  return { label: 'Exhaust puff', meaning: 'A grey puff from an engine starting or straining: a flash of heat at the pipe, then a string of smoke puffs rising and growing.', glyph: 'cloud', stands: 'top',
    type: { label: 'Exhaust puff', meaning: 'A spark of heat at the pipe, then ten grey puffs one after another, rising in a leaning column and growing as they go.', labelHeight: 1.3, parts: [g.dot([0, 0, 0])], rig: g.finish(1.8, 'Cough and rise') } };
}

/** @returns {any} */
function screenGlow() {
  const g = new Rig();
  const z = 0.003;
  g.piece('bloom', 'Bloom', { parts: [P('box', [0, 0, z - 0.002], [1.2, 1.2, 0.002], 'blue', 0.4)], show: [[0, 0], [0.1, 0.3], [0.5, 0.16], [1, 0]] });
  g.piece('plane', 'Screen', { parts: [P('box', [0, 0, z], [1, 1, 0.004], 'ice', 0.55)], show: [[0, 0], [0.08, 0.55], [0.35, 0.35], [1, 0]] });
  g.piece('band', 'Refresh band', { parts: [P('box', [0, 0, z + 0.003], [0.98, 0.07, 0.005], 'white', 1)], slide: { axis: 'y', points: [[0.05, 0.47], [0.5, -0.47]] }, show: [[0, 0], [0.07, 0.9], [0.45, 0.9], [0.56, 0], [1, 0]] });
  const lines = (/** @type {number} */ y, /** @type {number} */ w) => ({ ...P('box', [-(1 - w) * 0.3, y, z + 0.004], [w, 0.022, 0.004], 'white', 0.8), repeat: { count: 3, step: [0, -0.2, 0] } });
  g.piece('lines-a', 'Lines A', { parts: [lines(0.34, 0.7)], show: [[0, 0], [0.12, 0.8], [0.4, 0.5], [0.6, 0], [1, 0]] });
  g.piece('lines-b', 'Lines B', { parts: [lines(0.24, 0.5)], show: [[0, 0], [0.3, 0], [0.4, 0.8], [0.65, 0.5], [0.85, 0], [1, 0]] });
  return { label: 'Screen glow', meaning: 'A screen brightening as its content changes: the glass lights, a bright band refreshes down it, and its lines change in two waves.', glyph: 'desktop', stands: 'top', fits: 'face',
    type: { label: 'Screen glow', meaning: 'A one metre square of light facing front: it brightens, a band refreshes down it, its lines change, and it fades.', labelHeight: 0.6, parts: [g.dot([0, 0, 0])], rig: g.finish(1.2, 'Light and change') } };
}

/** @returns {any} */
function make() {
  return {
    $schema: '../contracts/vfx.draft.schema.json',
    idle: { below: 10000 },
    effects: { 'dust-puff': dustPuff(), 'spark-burst': sparkBurst(), 'scan-sweep': scanSweep(), 'beam-flash': beamFlash(), 'camera-flash': cameraFlash(), 'confirm-pulse': confirmPulse(), 'fault-pulse': faultPulse(), 'exhaust-puff': exhaustPuff(), 'screen-glow': screenGlow() },
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------------------- writing

/** The file's text: the structure open down to each joint and key, each of those on its own line. @param {any} v @param {number} depth @param {string} [key] */
function fmt(v, depth, key = '') {
  const pad = '  '.repeat(depth + 1), end = '  '.repeat(depth);
  if (Array.isArray(v)) {
    if (depth >= 5 && v.length > 1 && v.every((x) => x && typeof x === 'object')) return `[\n${v.map((x) => pad + JSON.stringify(x)).join(',\n')}\n${end}]`;
    return JSON.stringify(v);
  }
  if (v && typeof v === 'object') {
    if (depth <= 5 || key === 'run') return `{\n${Object.entries(v).map(([k, x]) => `${pad}${JSON.stringify(k)}: ${fmt(x, depth + 1, k)}`).join(',\n')}\n${end}}`;
    return JSON.stringify(v);
  }
  return JSON.stringify(v);
}

// ---------------------------------------------------------------------------------------------------------------------------------------------- measuring

/** The shared engine's own matrix math and joint move, so a pose is worked out as the engine works it out. */
function engine() {
  const w = /** @type {any} */ ({});
  w.window = w; w.document = {};
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'public/js/spatial-engine.js'), 'utf8'), w);
  const E = w.SFXSpatialEngine, M = E.math;
  /** The scene layer's engine: a light moves nothing and a scale grows what it carries across the plane its axis is normal to (solid-engine.js jointMove). */
  const move = (/** @type {any} */ j, /** @type {number} */ v) => {
    if (j.type === 'light') return M.ident();
    if (j.type === 'scale') {
      const k = v / (j.home || 1e-3), s = [k, k, k];
      s['xyz'.indexOf(j.axis.slice(-1))] = 1;
      return M.mul(M.mul(M.model(j.at, [1, 1, 1]), M.model([0, 0, 0], s)), M.model(M.scale(j.at, -1), [1, 1, 1]));
    }
    return E.prototype.jointMove.call({}, j, v);
  };
  return { M, move };
}

/** What a joint's keys say about it at a share of the run, as the scene layer plays an action that eases smoothly (scene.js smoothAt). @param {any[]} keys @param {number} u */
function valuesAt(keys, u) {
  const out = /** @type {Record<string, number>} */ ({});
  for (const j of new Set(keys.flatMap((k) => Object.keys(k.joints)))) {
    let a = null, b = null;
    for (const k of keys) { if (!(j in k.joints)) continue; if (k.at <= u) a = k; else { b = k; break; } }
    const s = (/** @type {number} */ x) => x * x * (3 - 2 * x);
    out[j] = !a ? b.joints[j] : !b ? a.joints[j] : a.joints[j] + (b.joints[j] - a.joints[j]) * s(Math.min(1, Math.max(0, (u - a.at) / Math.max(1e-6, b.at - a.at))));
  }
  return out;
}

/** The box an effect fills while it plays, from its lit parts at their places, and the colours it draws in. @param {any} type */
function extent(type) {
  const { M, move } = engine(), joints = new Map(type.rig.joints.map((/** @type {any} */ j) => [j.id, j]));
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], colors = new Set();
  let most = 0;
  const keys = type.rig.actions.run.keys;
  for (let i = 0; i <= 200; i++) {
    const values = valuesAt(keys, i / 200);
    for (const j of type.rig.joints) {
      if (j.type !== 'light' || (values[j.id] ?? j.home) < 0.02 || !j.parts.length || j.parts[0].size[1] === EPS) continue;
      most = Math.max(most, values[j.id]);
      const path = []; for (let q = j; q; q = q.parent ? joints.get(q.parent) : null) path.unshift(q);
      const m = path.reduce((a, q) => M.mul(a, move(q, values[q.id] ?? q.home)), M.ident());
      for (const p of j.parts) {
        colors.add(typeof p.color === 'string' ? p.color : p.color.mix.slice(0, 2).join('+'));
        // The part's bounding box, corner by corner, through its own turn and size and the chain it rides.
        const u = p.mesh === 'box' || p.mesh === 'wedge' ? [0.5, 0.5, 0.5] : p.mesh === 'cylinder' || p.mesh === 'hex' || p.mesh === 'cone' ? [1, 0.5, 1] : p.mesh === 'ring' ? [1.07, 0.07, 1.07] : [1, 1, 1];
        for (let k = 0; k < (p.repeat ? p.repeat.count : 1); k++) for (const c of [0, 1, 2, 3, 4, 5, 6, 7]) {
          const at = p.at.map((/** @type {number} */ v, /** @type {number} */ d) => v + (p.repeat ? p.repeat.step[d] * k : 0));
          const w = M.xform(M.mul(m, M.model(at, p.size, p.rotate)), [c & 1 ? u[0] : -u[0], c & 2 ? u[1] : -u[1], c & 4 ? u[2] : -u[2]]);
          for (let d = 0; d < 3; d++) { lo[d] = Math.min(lo[d], w[d]); hi[d] = Math.max(hi[d], w[d]); }
        }
      }
    }
  }
  return { lo, hi, colors: [...colors], most };
}

/** Every rule an effect's type holds beyond its contract: the rig rules of the scene layer (a light moves nothing), and its own. @param {string} id @param {any} e */
async function problemsOf(id, e) {
  const { holdType } = await import(pathToFileURL(path.join(ROOT, 'designs/scene-layer/scripts/layer.mjs')).href);
  const out = [...holdType(e.type, `fx-${id}`)];
  const { rigProblems } = await import(pathToFileURL(path.join(ROOT, 'src/lib/spatial-rig.js')).href);
  // A light moves nothing, so the shipped rules know it as a joint that stays where it is (the scene layer's wrapper, designs/scene-layer/scripts/layer.mjs).
  const lights = new Set(e.type.rig.joints.filter((/** @type {any} */ j) => j.type === 'light').map((/** @type {any} */ j) => j.id));
  const still = {
    ...e.type.rig,
    joints: e.type.rig.joints.map((/** @type {any} */ j) => (lights.has(j.id) ? { ...j, type: 'prismatic', axis: 'y', min: 0, max: 1e-9, home: 0 } : j)),
    actions: Object.fromEntries(Object.entries(e.type.rig.actions).map(([k, a]) => [k, { ...(/** @type {any} */ (a)), keys: /** @type {any} */ (a).keys.map((/** @type {any} */ x) => ({ ...x, joints: Object.fromEntries(Object.entries(x.joints).filter(([q]) => !lights.has(q))) })) }])),
  };
  out.push(...rigProblems(`fx-${id}`, e.type.parts, still, { wanted: ['run'] }));
  const run = e.type.rig.actions.run, first = run.keys[0].joints, last = run.keys.at(-1).joints;
  for (const j of e.type.rig.joints) if (j.type === 'light') {
    if (j.home !== 0) out.push(`fx-${id} ${j.id}: a light is 0 at home`);
    if ((first[j.id] ?? j.home) !== 0 || (last[j.id] ?? j.home) !== 0) out.push(`fx-${id} ${j.id}: a light is 0 at the first and last keys`);
  }
  if (!(run.seconds >= 0.4 && run.seconds <= 2)) out.push(`fx-${id}: its run is ${run.seconds} s, not between 0.4 and 2`);
  return out;
}

const mode = process.argv[2];
if (!mode) {
  fs.writeFileSync(FILE, `${fmt(make(), 0)}\n`);
  console.log(`wrote ${path.relative(ROOT, FILE)} (${fs.statSync(FILE).size} bytes)`);
} else {
  const doc = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  if (mode === '--check') {
    const found = [...hold('vfx', doc, 'data/vfx.json')];
    for (const [id, e] of Object.entries(doc.effects)) found.push(...(await problemsOf(id, e)));
    const { iconNames } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
    for (const [id, e] of Object.entries(/** @type {Record<string, any>} */ (doc.effects))) if (!iconNames.includes(e.glyph)) found.push(`${id}: ${e.glyph} is not one of the app's glyphs`);
    console.log(found.length ? `${found.length} found:\n  ${found.join('\n  ')}` : `${Object.keys(doc.effects).length} effects hold the contract, the rig rules and their own`);
    process.exit(found.length ? 1 : 0);
  } else if (mode === '--path') {
    // Where the first part of a lit joint stands as the run goes: --path <effect> <joint>.
    const { M, move } = engine(), type = doc.effects[process.argv[3]].type, joints = new Map(type.rig.joints.map((/** @type {any} */ j) => [j.id, j]));
    const j = joints.get(process.argv[4]);
    for (let i = 0; i <= 10; i++) {
      const values = valuesAt(type.rig.actions.run.keys, i / 10), chain = []; for (let q = j; q; q = q.parent ? joints.get(q.parent) : null) chain.unshift(q);
      const m = chain.reduce((a, q) => M.mul(a, move(q, values[q.id] ?? q.home)), M.ident()), c = M.xform(m, j.parts[0].at);
      console.log(`${(i / 10).toFixed(1)}  shown ${(values[j.id] ?? 0).toFixed(2)}  at ${c.map((v) => v.toFixed(2)).join(', ')}`);
    }
  } else if (mode === '--report') {
    for (const [id, e] of Object.entries(/** @type {Record<string, any>} */ (doc.effects))) {
      const x = extent(e.type), joints = e.type.rig.joints, lit = joints.filter((/** @type {any} */ j) => j.type === 'light' && j.parts[0].size[1] !== EPS);
      const parts = lit.reduce((n, /** @type {any} */ j) => n + j.parts.reduce((m, /** @type {any} */ p) => m + (p.repeat ? p.repeat.count : 1), 0), 0);
      console.log(`${id} (${e.stands}${e.fits ? ', fits face' : ''}) ${e.type.rig.actions.run.seconds} s, ${joints.length} joints, ${lit.length} lit sets, ${parts} parts, ${e.type.rig.actions.run.keys.length} keys`);
      console.log(`   fills x ${x.lo[0].toFixed(2)}..${x.hi[0].toFixed(2)}  y ${x.lo[1].toFixed(2)}..${x.hi[1].toFixed(2)}  z ${x.lo[2].toFixed(2)}..${x.hi[2].toFixed(2)} m; colours ${x.colors.join(', ')}; brightest ${x.most}`);
    }
  }
}
