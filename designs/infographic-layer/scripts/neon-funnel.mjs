// @ts-check
/**
 * The funnel prop's VectorCraft recipe (data/crafted/prop-funnel.json): the bottleneck of the neon poster, a translucent wireframe glass funnel
 * lying on its side. A wide elliptical mouth at the left holds many small glowing dots (machine-scale creation); the body narrows smoothly into a
 * long thin tube at the right through which dots pass one at a time (human-scale management). Four layers, each a moving part of data/types/prop-funnel.json:
 * glass (body, rim, rings, lengthwise lines, tube and end cap), swarm (the dots in the mouth and body, denser and smaller toward the neck),
 * crowd (the cluster jammed at the neck) and stream (the single-file dots in the tube, spaced SPACING apart). Seeded, so the same recipe comes out every time.
 *
 *   node designs/infographic-layer/scripts/neon-funnel.mjs           write data/crafted/prop-funnel.json
 *   node designs/infographic-layer/scripts/neon-funnel.mjs <dir>     write it into <dir> as a draft (crafted.mjs <dir>/prop-funnel.json --preview <out>)
 */
import { T, S, fileNew, layerNew, glowFx, opacity, recipe, layerMap, pyRound, Rng, linear, fillG, fillC, noFill, noStroke, strokeC, ell, pathD, writeRecipes } from './neon-props.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const W = 900, H = 250, CY = 125;
const MX = 30, NECK = 470, TUBE_END = 886, HALF_MOUTH = 114, HALF_TUBE = 9;
/** The distance between two single-file dots; the stream's run slides exactly this far. */
export const SPACING = 48;
const f = (/** @type {number} */ n) => pyRound(n, 1);
/** The funnel's half height at x: a trumpet flare from the mouth to the tube. */
const half = (/** @type {number} */ x) => {
  if (x >= NECK) return HALF_TUBE;
  const t = (x - MX) / (NECK - MX);
  return HALF_TUBE + (HALF_MOUTH - HALF_TUBE) * Math.pow(1 - Math.pow(t, 2.8), 1.15);
};
/** Half width of a cross-section ring's ellipse at x: it narrows with the funnel. */
const ringRx = (/** @type {number} */ x) => 4 + 17 * (half(x) - HALF_TUBE) / (HALF_MOUTH - HALF_TUBE);
const circ = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => `M${f(x - r)} ${f(y)}a${r} ${r} 0 1 0 ${f(2 * r)} 0a${r} ${r} 0 1 0 ${f(-2 * r)} 0Z`;
const TONES = /** @type {const} */ (['cyan', 'violet', 'orange', 'pink', 'teal']);

/** Dots of one tone as two paths (a glowing body and a bright core), pushed onto the steps. */
function paintDots(/** @type {any[]} */ st, /** @type {Record<string, [number, number, number][]>} */ byTone, glow = 6) {
  for (const tn of TONES) {
    const list = byTone[tn];
    if (!list || !list.length) continue;
    const tone = T[tn];
    st.push(pathD(list.map(([x, y, r]) => circ(x, y, r)).join('')), fillC(tone.e), noStroke(), glowFx(tone.g, 85, glow));
    st.push(pathD(list.map(([x, y, r]) => circ(x, y, r * 0.5)).join('')), fillC(tone.c), noStroke());
  }
}

export function funnel() {
  const id = 'prop-funnel';
  const rnd = new Rng(17);
  /** @type {any[]} */
  const st = [fileNew(id, W, H)];
  const cy = CY;

  // ---- glass ----
  st.push(layerNew('glass'));
  const xs = Array.from({ length: 61 }, (_, i) => MX + (NECK - MX) * i / 60);
  const top = xs.map((x) => `${f(x)} ${f(cy - half(x))}`), bot = xs.map((x) => `${f(x)} ${f(cy + half(x))}`);
  const body = `M${top.join('L')}L${f(TUBE_END)} ${cy - HALF_TUBE}L${f(TUBE_END)} ${cy + HALF_TUBE}L${[...bot].reverse().join('L')}Z`;
  st.push(pathD(body), fillG(linear(90, [[0, '#8FE6FA', 0.09], [0.5, '#38D6F5', 0.03], [1, '#8FE6FA', 0.09]])), noStroke());
  // wireframe: faint lengthwise lines at several heights across the body
  for (const k of [-0.75, -0.4, 0, 0.4, 0.75]) {
    st.push(pathD('M' + xs.map((x) => `${f(x)} ${f(cy + k * half(x))}`).join('L') + `L${TUBE_END} ${f(cy + k * HALF_TUBE)}`), noFill(), ...strokeC('#8FE6FA', 0.7), opacity(k === 0 ? 14 : 22));
  }
  // cross-section rings along the body
  for (let i = 1; i <= 9; i++) {
    const x = MX + (NECK - MX) * (1 - Math.pow(1 - i / 10, 1.35)) * 0.97;
    st.push(ell(x, cy, ringRx(x), half(x)), noFill(), ...strokeC('#8FE6FA', 0.9), opacity(38));
  }
  // the outline: top and bottom contours, tube and end cap
  const edge = (/** @type {string[]} */ pts, /** @type {number} */ endY) => `M${pts.join('L')}L${TUBE_END} ${endY}`;
  for (const [w, o, gl] of /** @type {[number, number, boolean][]} */ ([[1.6, 90, true], [0.7, 100, false]])) {
    for (const d of [edge(top, cy - HALF_TUBE), edge(bot, cy + HALF_TUBE)]) {
      st.push(pathD(d), noFill(), ...strokeC(w === 1.6 ? '#8FE6FA' : '#E6FAFF', w), opacity(o), ...(gl ? [glowFx(T.cyan.g, 55, 5)] : []));
    }
  }
  st.push(ell(MX, cy, ringRx(MX), HALF_MOUTH), noFill(), ...strokeC('#C9F6FF', 1.6), opacity(95), glowFx(T.cyan.g, 60, 5));
  st.push(ell(MX, cy, ringRx(MX) - 3.5, HALF_MOUTH - 4), noFill(), ...strokeC('#8FE6FA', 0.7), opacity(30));
  st.push(ell(TUBE_END, cy, 8, HALF_TUBE), noFill(), ...strokeC('#C9F6FF', 1.4), opacity(95), glowFx(T.cyan.g, 60, 4));

  // ---- swarm: denser and smaller toward the neck ----
  st.push(layerNew('swarm'));
  /** @type {Record<string, [number, number, number][]>} */
  const swarm = {};
  /** @type {[number, number][]} */
  const placed = [];
  const lo = MX + 18, hi = NECK - 40;
  let guard = 0;
  while (placed.length < 125 && guard++ < 20000) {
    // x is drawn toward the neck (density rises), y uniform inside the local height
    const x = lo + (hi - lo) * Math.pow(rnd.random(), 0.72), h = half(x) * 0.88;
    const y = cy + (rnd.random() * 2 - 1) * h;
    const r = 1.7 + 2.4 * (half(x) - HALF_TUBE) / (HALF_MOUTH - HALF_TUBE);
    const gap = r * 2 + 2 + (x < 200 ? 4 : 0);
    if (placed.some(([px, py]) => Math.hypot(px - x, py - y) < gap)) continue;
    placed.push([x, y]);
    const tn = TONES[placed.length % TONES.length === 4 && rnd.random() < 0.5 ? 0 : rnd.randint(0, TONES.length - 1)];
    (swarm[tn] ||= []).push([f(x), f(y), pyRound(r, 2)]);
  }
  paintDots(st, swarm, 6);

  // ---- crowd: jammed at the neck ----
  st.push(layerNew('crowd'));
  /** @type {Record<string, [number, number, number][]>} */
  const crowd = {};
  const cp = [];
  guard = 0;
  while (cp.length < 24 && guard++ < 5000) {
    const x = NECK - 40 + 44 * Math.pow(rnd.random(), 0.9), h = Math.max(half(x) * 0.85, 4);
    const y = cy + (rnd.random() * 2 - 1) * h, r = 1.2 + 0.6 * rnd.random();
    if (cp.some(([px, py]) => Math.hypot(px - x, py - y) < r * 2 + 1.2)) continue;
    cp.push([x, y]);
    (crowd[rnd.choice([...TONES])] ||= []).push([f(x), f(y), pyRound(r, 2)]);
  }
  paintDots(st, crowd, 4);

  // ---- stream: single file in the tube, alternating colours ----
  st.push(layerNew('stream'));
  const order = ['cyan', 'orange', 'pink', 'violet', 'pink', 'cyan', 'violet', 'orange', 'teal'];
  /** @type {Record<string, [number, number, number][]>} */
  const stream = {};
  // nine dots, one more than the tube shows at rest: the run slides the row one SPACING right, and the dot at the left takes the place of the next
  for (let i = 0; i < 9; i++) (stream[order[i]] ||= []).push([444 + SPACING * i, cy, 3.4]);
  paintDots(st, stream, 7);

  st.push(S('select.none'));
  return recipe(id, 'A translucent wireframe glass funnel lying on its side: a wide elliptical mouth full of many small glowing coloured dots narrowing smoothly into a long thin tube through which dots pass in single file.', st, layerMap(id, [
    ['glass', 'The funnel: glass fill, flared outline, mouth rim, cross-section rings, lengthwise lines, tube and end cap.'],
    ['swarm', 'The many dots in the mouth and body, denser and smaller toward the neck.'],
    ['crowd', 'The tight cluster of small dots jammed at the neck.'],
    ['stream', 'The single-file dots in the tube, evenly spaced.']]));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) writeRecipes({ 'prop-funnel': funnel }, 'funnel recipe');
