// @ts-check
/**
 * A sheet (designs/infographic-layer/data/sheets/<id>.json): several infographics' traces at once, each in its own panel, all playing together on
 * one clock, so nobody picks them one at a time. A sheet names what it shows by reference (an infographic and one of its traces per panel) and says
 * nothing else of it: each panel is the window of that infographic's one orchestrated diagram that its trace reaches, every card standing where the
 * diagram has it, at one scale for the whole sheet; never a diagram of its own (designs/sidefx-learning-studio-enterprise-v04/DIAGRAMS.md §2). A
 * panel's tab says the trace's own unit and name; its foot says each step as the trace plays it (a caption: Captions puts it away).
 *
 * The sheet is laid out as one infographic is (sheetOf): its panels' parts offset into their places on one canvas, their ids prefixed by panel, the
 * panels' frames, tabs and captions things of the layer's types, its time every trace at once from the end of the opening (scripts/layer.mjs timeOf,
 * together). So the one renderer (scripts/draw.mjs), the one runtime (scripts/play.js) and the one Spatial projection (scripts/spatial.mjs) take it as
 * they take an infographic, and nothing is written for it: its page is built when asked for. Sizes, types and tones are data (data/layer.json sheet,
 * the look's tokens).
 *
 *   import { sheetOf, sheetProblems } from './sheet.mjs';
 *   sheetOf(L, id)         -> { X, time }: the sheet laid out as one infographic, and its time on the scene layer's clock
 *   sheetProblems(L, id)   -> string[] (and .checked): its contract, every name it uses, each panel's infographic's own checks and the trace it names,
 *                             and the checks a laid-out infographic is held to (layer.mjs standingProblems)
 */
import { textWidth } from '../../../src/lib/learning-diagram.js';
import { references } from '../../scene-layer/scripts/layer.mjs';
import { contracts, expand, findings, kitOf, lookOf, problems, standingProblems, stepWords, timeOf } from './layer.mjs';
import { dimOf, tokenAt, wordsOn } from './draw.mjs';

/** A box moved by dx, dy. @param {number[]} b @param {number} dx @param {number} dy */
const moved = (b, dx, dy) => [b[0] + dx, b[1] + dy, b[2], b[3]];

/**
 * How wide a type's row of words stands, as the renderer lays it out: its pad either side, its words and the words after them.
 * @param {any} look @param {any} type @param {string} part @param {Record<string, unknown>} faces @param {Record<string, string>} vars
 */
function rowWidth(look, type, part, faces, vars) {
  const R = type.parts.find((/** @type {any} */ p) => p.id === part).row, scope = { w: 0, h: 0, tokens: look.tokens, vars: { ...(type.defaults ?? {}), ...vars } };
  const d = (/** @type {any} */ v) => dimOf(v, scope), t = { faces };
  const words = wordsOn(t, R.words.face) ?? [], detail = R.detail ? wordsOn(t, R.detail.face) : null;
  const wordsW = Math.max(0, ...words.map((/** @type {string} */ l) => textWidth(look.metrics, l, d(R.words.size), d(R.words.weight))));
  const detailW = detail ? textWidth(look.metrics, ` ${detail.join(' ')}`, d(R.detail.size), d(R.detail.weight)) : 0;
  return 2 * d(R.pad ?? 0) + wordsW + detailW;
}

/** How wide a line of words stands in a type's text part. @param {any} look @param {any} type @param {string} part @param {string} words */
function textPartWidth(look, type, part, words) {
  const T = type.parts.find((/** @type {any} */ p) => p.id === part).text, d = (/** @type {any} */ v) => dimOf(v, { w: 0, h: 0, tokens: look.tokens, vars: {} });
  return textWidth(look.metrics, words, d(T.size), d(T.weight), Boolean(T.italic));
}

/**
 * A sheet laid out as one infographic: its canvas, title block and panels on one canvas, each panel's window of its diagram moved into its place
 * with its ids prefixed, and its time, every trace at once.
 * @param {import('./layer.mjs').Layer} L @param {string} id @param {{ theme?: string }} [options]
 */
export function sheetOf(L, id, options = {}) {
  const sh = L.sheets[id], look = lookOf(L, sh.look, options.theme), Tk = look.tokens, Z = L.layer.sheet;
  const size = (/** @type {string} */ k) => Number(tokenAt(Tk, Z.sizes[k]));
  const margin = size('margin'), gutter = size('gutter'), pad = size('pad'), band = size('band'), inset = size('inset'), captionH = size('caption'), headerH = size('header');
  const panelType = L.types[Z.types.panel], captionType = L.types[Z.types.caption], captionFace = captionType.faces[0].id;
  /** @type {Map<string, any>} */
  const laidOut = new Map();
  const infographic = (/** @type {string} */ iid) => { if (!laidOut.has(iid)) laidOut.set(iid, expand(L, iid)); return laidOut.get(iid); };

  // Each panel: what it draws of its infographic (what its trace reaches, or the whole diagram), the window around that, its words, and how wide
  // its tab and its longest step stand.
  const whole = sh.frame === 'whole';
  const panels = sh.panels.map((/** @type {any} */ p, /** @type {number} */ k) => {
    const X = infographic(p.infographic), f = X.flows.find((/** @type {any} */ x) => x.id === p.trace);
    const things = X.things.filter((/** @type {any} */ t) => (whole ? t.role !== 'canvas' && t.role !== 'header' : t.on?.includes(f.id)));
    const links = X.links.filter((/** @type {any} */ l) => whole || l.on?.includes(f.id));
    const xs = [...things.flatMap((/** @type {any} */ t) => [t.box[0], t.box[0] + t.box[2]]), ...links.flatMap((/** @type {any} */ l) => l.route.map((/** @type {number[]} */ q) => q[0]))];
    const ys = [...things.flatMap((/** @type {any} */ t) => [t.box[1], t.box[1] + t.box[3]]), ...links.flatMap((/** @type {any} */ l) => l.route.map((/** @type {number[]} */ q) => q[1]))];
    const win = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
    const unit = f.unit && f.label.startsWith(`${f.unit} `) ? f.unit : null;
    const faces = unit ? { tag: unit, title: f.label.slice(unit.length).trim() } : { tag: f.label };
    const tone = Z.tones[k % Z.tones.length];
    const byId = new Map(X.links.map((/** @type {any} */ l) => [l.id, l]));
    const said = f.steps.map((/** @type {string[]} */ s) => stepWords(L, X, s.map((lid) => byId.get(lid))));
    const tab = rowWidth(look, panelType, 'name', faces, { tone });
    const need = Math.max(win[2] + 2 * pad, tab + 2 * inset, ...said.map((/** @type {string} */ w) => textPartWidth(look, captionType, 'words', w) + 2 * pad));
    const tall = inset + band + pad + win[3] + pad + captionH;
    return { k, id: `p${k + 1}`, source: p, X, flow: f, things, links, win, faces, tone, tab, need, tall };
  });

  // The grid: the sheet's columns, each as wide as its widest panel, each row as tall as its tallest; a last row with fewer panels stands centred.
  const C = sh.columns, rows = Math.ceil(panels.length / C);
  const colW = Array.from({ length: C }, (_, c) => Math.max(0, ...panels.filter((p) => p.k % C === c).map((p) => p.need)));
  const rowH = Array.from({ length: rows }, (_, r) => Math.max(...panels.filter((p) => Math.floor(p.k / C) === r).map((p) => p.tall)));
  const full = colW.reduce((a, w) => a + w, 0) + (C - 1) * gutter, W = Math.ceil(2 * margin + full);
  const H = Math.ceil(headerH + rowH.reduce((a, h) => a + h, 0) + (rows - 1) * gutter + margin);

  /** @type {any[]} */ const things = [];
  /** @type {any[]} */ const links = [];
  /** @type {any[]} */ const flows = [];
  /** @type {Map<string, string[]>} */ const notes = new Map();
  /** @type {Map<string, string>} */ const labels = new Map();
  things.push({ id: 'canvas', role: 'canvas', object: Z.types.canvas, box: [0, 0, W, H],
    ...(sh.backdrop ? { artwork: { backdrop: { asset: sh.backdrop.asset, ...(sh.backdrop.opacity !== undefined ? { opacity: sh.backdrop.opacity } : {}), ...(sh.backdrop.fit ? { fit: sh.backdrop.fit } : {}) } } } : {}) });
  things.push({ id: 'title', role: 'header', object: Z.types.header, box: [0, 0, W, headerH], faces: { title: sh.title, ...(sh.subtitle ? { subtitle: sh.subtitle } : {}) } });
  for (const p of panels) {
    const r = Math.floor(p.k / C), c = p.k % C, inRow = panels.filter((q) => Math.floor(q.k / C) === r);
    const rowWidthNow = inRow.reduce((a, q) => a + colW[q.k % C], 0) + (inRow.length - 1) * gutter;
    const x = margin + (full - rowWidthNow) / 2 + colW.slice(0, c).reduce((a, w) => a + w, 0) + c * gutter;
    const y = headerH + rowH.slice(0, r).reduce((a, h) => a + h, 0) + r * gutter;
    const w = colW[c], h = rowH[r];
    // Its window stands in the middle of the panel's body: under its tab, over its caption.
    const top = y + inset + band + pad, bottom = y + h - captionH - pad;
    const dx = x + (w - p.win[2]) / 2 - p.win[0], dy = top + (bottom - top - p.win[3]) / 2 - p.win[1];
    const id = (/** @type {string} */ part) => `${p.id}-${part}`;
    const caption = id('said');
    things.push({ id: id('panel'), role: 'group', object: Z.types.panel, box: [x, y, w, h], boxes: { tab: [x + inset, y + inset, p.tab, band] }, faces: p.faces, vars: { tone: p.tone }, label: p.flow.label });
    // A part its trace reaches stands lit; one it does not (a whole diagram's) stands dimmed (on no trace), as the infographic's own figure draws it.
    const lit = (/** @type {string[] | undefined} */ on) => !on || on.includes(p.flow.id);
    for (const t of p.things) {
      const { on, ...rest } = t;
      things.push({
        ...structuredClone(rest), id: id(t.id), box: moved(t.box, dx, dy), from: { diagram: p.X.spec?.id ?? null, id: t.id }, ...(lit(on) ? {} : { on: [] }),
        ...(t.boxes ? { boxes: Object.fromEntries(Object.entries(t.boxes).map(([k, b]) => [k, moved(/** @type {number[]} */ (b), dx, dy)])) } : {}),
        ...(t.points ? { points: Object.fromEntries(Object.entries(t.points).map(([k, q]) => [k, [/** @type {number[]} */ (q)[0] + dx, /** @type {number[]} */ (q)[1] + dy]])) } : {}),
      });
    }
    things.push({ id: caption, role: 'note', object: Z.types.caption, box: [x + pad, y + h - captionH, w - 2 * pad, captionH], faces: { [captionFace]: '' } });
    for (const l of p.links) {
      const { on, ...rest } = l;
      links.push({ ...structuredClone(rest), id: id(l.id), from: id(l.from), to: id(l.to), route: l.route.map((/** @type {number[]} */ q) => [q[0] + dx, q[1] + dy]), ...(lit(on) ? {} : { on: [] }) });
    }
    for (const [node, list] of p.X.notes) if (p.things.some((/** @type {any} */ t) => t.id === node)) notes.set(id(node), list.filter((/** @type {string} */ n) => p.things.some((/** @type {any} */ t) => t.id === n)).map(id));
    for (const [edge, lid] of p.X.labels) if (p.links.some((/** @type {any} */ l) => l.id === edge) && p.things.some((/** @type {any} */ t) => t.id === lid)) labels.set(id(edge), id(lid));
    flows.push({ id: id(p.flow.id), label: p.flow.label, ...(p.flow.unit ? { unit: p.flow.unit } : {}), steps: p.flow.steps.map((/** @type {string[]} */ s) => s.map(id)), said: { thing: caption, face: captionFace } });
  }
  const opening = L.layer.opening;
  if (opening.steps.some((/** @type {any} */ s) => s.of === 'links' && s.channel === 'draw')) for (const l of links) l.drawn = true;
  const kit = kitOf(L, look, things, links);
  const first = panels[0].X;
  const X = {
    id, scene: `sheet-${id}`, together: true, sheet: { panels: panels.map((p) => ({ id: p.id, infographic: p.source.infographic, trace: p.source.trace, flow: `${p.id}-${p.flow.id}` })) },
    ig: { about: sh.about, source: { description: `A sheet of ${panels.length} traces read from ${[...laidOut.keys()].join(', ')} (designs/infographic-layer).` }, ...(sh.backdrop ? { backdrop: sh.backdrop } : {}) },
    doc: null, spec: null, look, title: sh.title, description: sh.about, tag: first.tag, W, H, things, links, flows, trace: null, opening, notes, labels,
    pool: panels.reduce((a, p) => a + Math.max(1, ...p.flow.steps.map((/** @type {string[]} */ s) => s.length)), 0),
    types: L.types, effects: L.effects, layers: L.layer.layers, glyphs: L.layer.glyphs, dot: first.dot, radius: kit.radius, drawWidth: kit.drawWidth, artwork: kit.artwork,
    paths: [], tracks: [], chapters: [], series: [], direction: undefined, pacing: undefined, time: { captions: true, ...(sh.time ?? {}) },
  };
  return { X, time: timeOf(L, /** @type {any} */ (X)) };
}

/**
 * Every way a sheet breaks its contract, a name it uses, a panel's infographic's own checks or the trace a panel names, or what a laid-out
 * infographic is held to; [] when it holds.
 * @param {import('./layer.mjs').Layer} L @param {string} id @returns {string[] & { checked: number }}
 */
export function sheetProblems(L, id) {
  const file = `data/sheets/${id}.json`, sh = L.sheets[id], out = [...L.found], { validators, SCHEMAS } = contracts();
  const stop = (/** @type {number} */ checked) => Object.assign(out, { checked });
  if (!sh) return Object.assign([`${file}: there is no such sheet`], { checked: 0 });
  if (!validators.sheet(sh)) return Object.assign([...out, ...findings(file, validators.sheet.errors)], { checked: 0 });
  if (sh.id !== id) out.push(`${file}: its id is ${sh.id}, not its file's name`);
  const given = { looks: new Set(Object.keys(L.looks)), artwork: new Set(Object.keys(L.artwork)), infographics: new Set(Object.keys(L.infographics)) };
  const refs = references(SCHEMAS.sheet, sh, given, L.types);
  out.push(...refs.map((p) => `${file} ${p}`));
  if (out.length > L.found.length) return stop(refs.checked);
  // Each panel's infographic holds its own checks, and the trace the panel names is one of its traces; no trace stands twice.
  /** @type {Map<string, string[]>} */
  const held = new Map();
  const seen = new Set();
  for (const [k, p] of sh.panels.entries()) {
    if (!held.has(p.infographic)) held.set(p.infographic, problems(L, p.infographic));
    const found = /** @type {string[]} */ (held.get(p.infographic));
    if (found.length) { out.push(`${file} /panels/${k}: its infographic ${p.infographic} breaks its own checks (${found.length} found: node designs/infographic-layer/scripts/check.mjs)`); continue; }
    const traces = expand(L, p.infographic).flows.map((/** @type {any} */ f) => f.id);
    if (!traces.includes(p.trace)) out.push(`${file} /panels/${k}/trace: ${p.trace} is none of ${p.infographic}'s traces (${traces.join(', ')})`);
    const key = `${p.infographic} ${p.trace}`;
    if (seen.has(key)) out.push(`${file} /panels/${k}: ${p.infographic}'s trace ${p.trace} already stands in a panel before it`);
    seen.add(key);
  }
  if (out.length > L.found.length) return stop(refs.checked);
  /** @type {any} */
  let S;
  try { S = sheetOf(L, id); } catch (e) { return Object.assign([...out, `${file}: it cannot be laid out: ${/** @type {Error} */ (e).message}`], { checked: refs.checked }); }
  const standing = standingProblems(L, file, S.X);
  out.push(...standing);
  return stop(refs.checked + standing.checked);
}
