// @ts-check
/**
 * The contract gate's VectorCraft recipes, the centre of the model-agnostic poster, in two props that stand in one box.
 *
 * prop-contract-gate (data/crafted/prop-contract-gate.json): five currents of light, one per colour, run in from the left to a slab of glass etched with a
 * schema's fields (the contract); a few answers bounce back off its face on short arcs (findings sent back until the answer holds); a scan line runs
 * down the glass (the check); and out of its right side come identical dots in three even lanes to a bar of light (what lands: the same every time).
 * Four layers, each a moving part of data/types/prop-contract-gate.json: glass (the currents, the slab, its fields, the lanes and the landing bar),
 * returns (the answers sent back and their arcs), scan (the line that runs down the glass) and stream (the lanes' dots, SPACING apart).
 *
 * prop-answer-wave (data/crafted/prop-answer-wave.json): the answers themselves, glowing dots of five colours and every size along the currents, in
 * WAVES layers (w1, w2 ...) of dots that never share a place. Each layer is one thing of data/types/prop-answer-wave.json, whose run glides its dots
 * TRAVEL toward the glass, bobbing as they go, fading in at the start and out at the glass; the poster starts each wave's loop a part of the run
 * after the one before, so answers stream in without end. Each dot is drawn where its glide starts, TRAVEL / 2 short of the place it stands at rest.
 *
 * Seeded, so the same recipes come out every time.
 *
 *   node designs/infographic-layer/scripts/neon-gate.mjs           write both recipes into data/crafted
 *   node designs/infographic-layer/scripts/neon-gate.mjs <dir>     write them into <dir> as drafts (crafted.mjs <dir>/<id>.json --preview <out>)
 */
import { T, S, fileNew, layerNew, glowFx, opacity, recipe, layerMap, pyRound, Rng, linear, fillG, fillC, noFill, noStroke, strokeC, pathD, writeRecipes } from './neon-props.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const W = 820, H = 220, CY = 110;
/** The gate's front face (x0..x1, y0..y1) and how far its side and top recede. */
const G = { x0: 400, x1: 462, y0: 14, y1: 206, depth: 16, rise: 10 };
/** The three lanes out of the gate, the first dot's x and the landing bar's x. */
const LANES = [80, 110, 140], OUT = 490, BAR = 800;
/** The distance between two dots in a lane; the stream's run slides twice this (the prop stands at twice its document's size). */
export const SPACING = 40;
/** Where the scan line starts and ends on the glass; its run slides twice the distance. */
export const SCAN = { from: 20, to: 200 };
const f = (/** @type {number} */ n) => pyRound(n, 1);
const circ = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => `M${f(x - r)} ${f(y)}a${r} ${r} 0 1 0 ${f(2 * r)} 0a${r} ${r} 0 1 0 ${f(-2 * r)} 0Z`;
const TONES = /** @type {const} */ (['cyan', 'violet', 'orange', 'pink', 'teal']);
/** The answer waves: how many layers, how many dots each, and how far (document units) a dot glides in one run. */
export const WAVES = 4, PER_WAVE = 38, TRAVEL = 60;
/** The five currents, one per tone: each a cubic from the left edge to the glass, spread wide at the left and gathered at the glass. */
const STARTS = [26, 66, 112, 156, 196], ENDS = [64, 88, 110, 132, 156];
const CURRENTS = TONES.map((_, i) => [[8, STARTS[i]], [150, STARTS[i]], [260, ENDS[i]], [G.x0 - 6, ENDS[i]]]);

/** The point at t on a cubic from p0 to p3. @param {number[][]} p @param {number} t */
const bez = (p, t) => [0, 1].map((k) => (1 - t) ** 3 * p[0][k] + 3 * (1 - t) ** 2 * t * p[1][k] + 3 * (1 - t) * t ** 2 * p[2][k] + t ** 3 * p[3][k]);

/** Dots of one tone as two paths (a glowing body and a bright core), pushed onto the steps. */
function paintDots(/** @type {any[]} */ st, /** @type {Record<string, [number, number, number][]>} */ byTone, glow = 6) {
  for (const tn of Object.keys(byTone)) {
    const list = byTone[tn], tone = T[/** @type {keyof typeof T} */ (tn)];
    if (!list.length) continue;
    st.push(pathD(list.map(([x, y, r]) => circ(x, y, r)).join('')), fillC(tone.e), noStroke(), glowFx(tone.g, 85, glow));
    st.push(pathD(list.map(([x, y, r]) => circ(x, y, r * 0.5)).join('')), fillC(tone.c), noStroke());
  }
}

export function gate() {
  const id = 'prop-contract-gate';
  /** @type {any[]} */
  const st = [fileNew(id, W, H)];

  // ---- glass: the slab with its depth, the schema's fields etched in it, the lanes out and the landing bar ----
  st.push(layerNew('glass'));
  const { x0, x1, y0, y1, depth, rise } = G;
  const pt = (/** @type {number[]} */ p) => p.map(f).join(' ');
  TONES.forEach((tn, i) => { const [a, b, c, d] = CURRENTS[i]; st.push(pathD(`M${pt(a)}C${pt(b)} ${pt(c)} ${pt(d)}`), noFill(), ...strokeC(T[tn].l, 1.1), opacity(30), glowFx(T[tn].g, 60, 4)); });
  const side = `M${x1} ${y0}L${x1 + depth} ${y0 - rise}L${x1 + depth} ${y1 - rise}L${x1} ${y1}Z`;
  const top = `M${x0} ${y0}L${x0 + depth} ${y0 - rise}L${x1 + depth} ${y0 - rise}L${x1} ${y0}Z`;
  st.push(pathD(side), fillG(linear(0, [[0, '#8FE6FA', 0.16], [1, '#38D6F5', 0.05]])), noStroke());
  st.push(pathD(top), fillG(linear(90, [[0, '#C9F6FF', 0.22], [1, '#8FE6FA', 0.08]])), noStroke());
  st.push(pathD(`M${x0} ${y0}H${x1}V${y1}H${x0}Z`), fillG(linear(90, [[0, '#8FE6FA', 0.14], [0.5, '#38D6F5', 0.05], [1, '#8FE6FA', 0.14]])), noStroke());
  // the schema: a key and a field on each row, an opening and a closing brace mark
  const rows = Array.from({ length: 7 }, (_, i) => 44 + i * 22);
  st.push(pathD(rows.map((y) => circ(x0 + 12, y, 1.6)).join('')), fillC('#C9F6FF'), noStroke(), opacity(70));
  st.push(pathD(rows.map((y, i) => `M${x0 + 19} ${y}H${x0 + (i % 3 === 1 ? 40 : 50)}`).join('')), noFill(), ...strokeC('#8FE6FA', 1.6), opacity(60));
  st.push(pathD(`M${x0 + 14} 24h-4v8M${x1 - 14} 24h4v8M${x0 + 14} 196h-4v-8M${x1 - 14} 196h4v-8`), noFill(), ...strokeC('#C9F6FF', 1.4), opacity(70));
  // the edges, lit: the front face, the side's far edge and the top
  for (const [w, o, glow] of /** @type {[number, number, boolean][]} */ ([[2, 90, true], [0.8, 100, false]])) {
    st.push(pathD(`M${x0} ${y0}H${x1}V${y1}H${x0}Z`), noFill(), ...strokeC(glow ? '#8FE6FA' : '#E6FAFF', w), opacity(o), ...(glow ? [glowFx(T.cyan.g, 70, 6)] : []));
    st.push(pathD(`M${x1} ${y0}L${x1 + depth} ${y0 - rise}V${y1 - rise}L${x1} ${y1}M${x0} ${y0}L${x0 + depth} ${y0 - rise}H${x1 + depth}`), noFill(), ...strokeC(glow ? '#8FE6FA' : '#E6FAFF', w * 0.8), opacity(o * 0.8), ...(glow ? [glowFx(T.cyan.g, 50, 5)] : []));
  }
  // the lanes: faint guides from the glass to the bar, and the bar where every answer lands the same
  st.push(pathD(LANES.map((y) => `M${x1 + depth} ${y}H${BAR}`).join('')), noFill(), ...strokeC('#8FE6FA', 0.8), opacity(22));
  st.push(pathD(`M${BAR} ${LANES[0] - 22}V${LANES[2] + 22}`), noFill(), ...strokeC('#C9F6FF', 3), opacity(95), glowFx(T.cyan.g, 85, 9));

  // ---- returns: answers the contract does not hold, sent back off the glass on short arcs ----
  st.push(layerNew('returns'));
  const back = [[58, 'pink'], [96, 'amber'], [128, 'pink'], [170, 'amber']], REACH = 72, LIFT = 24;
  for (const [y, tn] of /** @type {[number, keyof typeof T][]} */ (back)) {
    const ey = y - LIFT, ex = x0 - REACH;
    st.push(pathD(`M${x0 - 3} ${y}C${x0 - 22} ${y - 5} ${x0 - 44} ${y - LIFT} ${ex} ${ey}`), noFill(), ...strokeC(T[tn].l, 2.2), opacity(85), glowFx(T[tn].g, 80, 5));
    st.push(pathD(`M${ex + 9} ${ey - 6}L${ex} ${ey}L${ex + 9} ${ey + 5}`), noFill(), ...strokeC(T[tn].l, 2.2), opacity(90));
  }
  /** @param {string} tone */
  const landed = (tone) => back.filter(([, t]) => t === tone).map(([y]) => /** @type {[number, number, number]} */ ([x0 - REACH - 10, /** @type {number} */ (y) - LIFT, 4.6]));
  paintDots(st, { pink: landed('pink'), amber: landed('amber') }, 7);

  // ---- scan: the check, a line of light across the glass that runs down it ----
  st.push(layerNew('scan'));
  st.push(pathD(`M${x0 + 1} ${SCAN.from - 5}H${x1 + depth - 1}V${SCAN.from + 5}H${x0 + 1}Z`), fillG(linear(90, [[0, '#8FE6FA', 0], [0.5, '#C9F6FF', 0.35], [1, '#8FE6FA', 0]])), noStroke());
  st.push(pathD(`M${x0 - 6} ${SCAN.from}H${x1 + depth + 4}`), noFill(), ...strokeC('#FFFFFF', 2.2), opacity(100), glowFx(T.cyan.g, 95, 8));

  // ---- stream: identical dots, single file in each lane, one more than the lane shows so the run's slide brings the next into place ----
  st.push(layerNew('stream'));
  /** @type {[number, number, number][]} */
  const out = [];
  for (const y of LANES) for (let i = 0; i < 7; i++) out.push([OUT + SPACING * i, y, 4.2]);
  paintDots(st, { cyan: out }, 7);

  st.push(S('select.none'));
  return recipe(id, 'A neon contract gate: five currents of light run in to a slab of glass etched with a schema; a few answers bounce back, a scan runs down the glass, and identical dots leave in three even lanes.', st, layerMap(id, [
    ['glass', 'Five faint currents of light from the left, a slab of glass with its side and top and a schema etched in it, the three lanes out and the landing bar.'],
    ['returns', 'Four dots sent back off the glass on short arcs with arrowheads, pink and amber.'],
    ['scan', 'A bright line of light across the glass with a soft band round it, at the top of its run.'],
    ['stream', 'Identical cyan dots in three even lanes, seven to a lane, evenly spaced.']]));
}

export function waves() {
  const id = 'prop-answer-wave';
  const rnd = new Rng(29);
  /** @type {any[]} */
  const st = [fileNew(id, W, H)];
  /** @type {[string, string][]} */
  const layers = [];
  for (let w = 1; w <= WAVES; w++) {
    st.push(layerNew(`w${w}`));
    /** @type {Record<string, [number, number, number][]>} */
    const dots = {};
    /** @type {Record<string, string[]>} */
    const trails = {};
    /** @type {[number, number, number][]} */
    const placed = [];
    let guard = 0;
    while (placed.length < PER_WAVE && guard++ < 30000) {
      // where it stands at rest: on a current, spread wide at the left and gathered toward the glass; drawn TRAVEL / 2 short of it
      const i = rnd.randint(0, TONES.length - 1), tn = TONES[i], t = Math.pow(rnd.random(), 0.85) * 0.94;
      const [bx, by] = bez(CURRENTS[i], t), spread = 26 * (1 - t) + 4, r = rnd.uniform(2, 5.4);
      const x = bx + rnd.uniform(-8, 8) - TRAVEL / 2, y = by + rnd.uniform(-spread, spread);
      if (y < r + 4 || y > H - r - 4 || x < r + 6 || x + TRAVEL > G.x0 - r - 2) continue;
      if (placed.some(([px, py, pr]) => Math.hypot(px - x, py - y) < pr + r + 3)) continue;
      placed.push([x, y, r]);
      (dots[tn] ||= []).push([f(x), f(y), pyRound(r, 2)]);
      (trails[tn] ||= []).push(`M${f(x - r - 4 - r * 2.4)} ${f(y)}H${f(x - r)}`);
    }
    for (const tn of TONES) if (trails[tn]) st.push(pathD(trails[tn].join('')), noFill(), ...strokeC(T[tn].l, 1.2), opacity(35));
    paintDots(st, dots, 6);
    layers.push([`w${w}`, `Wave ${w} of the answers: ${PER_WAVE} glowing dots of five colours and every size with short trails, along the currents, where their glide starts.`]);
  }
  st.push(S('select.none'));
  return recipe(id, `The answers streaming to the contract gate: glowing dots of five colours and every size along five currents, in ${WAVES} waves, each a layer.`, st, layerMap(id, layers));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) writeRecipes({ 'prop-contract-gate': gate, 'prop-answer-wave': waves }, 'contract gate recipes');
