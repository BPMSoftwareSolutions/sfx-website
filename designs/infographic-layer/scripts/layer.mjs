// @ts-check
/**
 * The infographic layer's loader and checks (designs/infographic-layer). Everything an infographic needs is read from data and held to the layer's
 * draft contracts, and no infographic, type or look is named here. check.mjs prints what it finds; serve.mjs refuses to draw an infographic it finds
 * anything in. These are the checks the consumer's agent loop would hold a model's infographic to, so an agent and the loop build one with the same
 * tools (docs/contract-driven-spatial.md, a scene is data).
 *
 *   import { loadLayer, problems, expand, timeOf } from './layer.mjs';
 *   const L = loadLayer();        // the layer's settings and words, the types, looks, effects, artwork catalogs, hooks, recipes and every infographic
 *   problems(L, id)               // -> string[] (and .checked): every way the infographic breaks its contract, a reference it makes, a token it draws
 *                                 //    with, a rig rule of a type it uses, a rule of its time on any trace, or the geometry its structure is held to
 *   expand(L, id)                 // the infographic laid out: its things in their boxes, its links along their routes, its flows (a diagram read
 *                                 //    where it lives and laid out by the app's own layoutDiagram in its look), and the document as the contract has it
 *   timeOf(L, X)                  // its time as the scene layer's clock plays it: the flows' steps, lights and captions, the opening, its own tracks
 *
 * Its time is the scene layer's (designs/scene-layer/scripts/timeline.js): one clock plays a scene and an infographic alike. Its references are
 * resolved by the scene layer's one resolver (references(), x-ids, x-ref, x-ref-keys), so a new member that names something is checked by declaring it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { layoutDiagram, describe, lintDiagram } from '../../../src/lib/learning-diagram.js';
import { references } from '../../scene-layer/scripts/layer.mjs';
import { dimOf, tokenAt, routeLength, drawSvg, wordsOn, drawn as partDrawn } from './draw.mjs';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '..', '..');
/** Where the pages, the runtime and the retained artwork are served. */
export const BASE = '/designs/infographic-layer/';
export const ARTWORK_PATH = `${BASE}artwork/`;
const json = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const withoutSchema = (/** @type {any} */ d) => { const { $schema, ...rest } = d; return rest; };
const { iconNames } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
await import(pathToFileURL(path.join(ROOT, 'designs/scene-layer/scripts/timeline.js')).href);
/** @type {any} */
const TIMELINE = /** @type {any} */ (globalThis).SFXTimeline;

/** The contracts the layer holds its data to, as their files stand, compiled again whenever one changes. */
const DRAFTS = ['infographic', 'type', 'look', 'effects', 'layer', 'hooks', 'recipe', 'artwork', 'sheet'];
const FILES = [...DRAFTS.map((n) => path.join(DESIGN, 'contracts', `${n}.draft.schema.json`)), path.join(ROOT, 'contracts/editor/ui/hooks.schema.json'), path.join(ROOT, 'designs/scene-layer/contracts/artwork.draft.schema.json')];
/** @type {{ stamp: string, SCHEMAS: Record<string, any>, validators: Record<string, import('ajv').ValidateFunction>, ajv: any }} */
let compiled = { stamp: '', SCHEMAS: {}, validators: {}, ajv: null };
export function contracts() {
  const stamp = FILES.map((f) => fs.statSync(f).mtimeMs).join(' ');
  if (stamp === compiled.stamp) return compiled;
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  for (const keyword of ['x-ids', 'x-ref', 'x-ref-keys']) ajv.addKeyword({ keyword });
  ajv.addSchema(json(FILES[DRAFTS.length]), 'hooks');
  /** @type {Record<string, any>} */
  const SCHEMAS = Object.fromEntries(DRAFTS.map((n, i) => [n, json(FILES[i])]));
  for (const n of DRAFTS) ajv.addSchema(SCHEMAS[n], `${n}.draft.schema.json`);
  ajv.addSchema(json(FILES[DRAFTS.length + 1]), 'scene-artwork');
  const validators = Object.fromEntries([...DRAFTS.map((n) => [n, ajv.getSchema(`${n}.draft.schema.json`)]), ['scene-artwork', ajv.getSchema('scene-artwork')]]);
  compiled = { stamp, SCHEMAS, validators, ajv };
  return compiled;
}

/** What a validator found, one line each. @param {string} subject @param {any} errors */
const said = (subject, errors) => (errors ?? []).map((/** @type {any} */ e) => `${subject} ${e.instancePath || '/'}: ${e.message}${e.params?.additionalProperty ? ` (${e.params.additionalProperty})` : ''}${e.params?.allowedValues ? ` (${e.params.allowedValues.join(', ')})` : ''}`);

/** Objects merged member by member, the later over the earlier; anything else replaced. @param {any} a @param {any} b @returns {any} */
const merge = (a, b) => {
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) || Array.isArray(b)) return structuredClone(b);
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = k in a ? merge(a[k], v) : structuredClone(v);
  return out;
};
/** A folder's JSON files, by their names. @param {string} dir */
const folder = (dir) => Object.fromEntries(fs.readdirSync(dir).filter((n) => n.endsWith('.json')).sort().map((n) => [path.basename(n, '.json'), json(path.join(dir, n))]));
/** Fill {placeholders} from values. @param {string} template @param {Record<string, unknown>} values */
export const fill = (template, values) => template.replace(/\{(\w+)\}/g, (m, k) => (values[k] === undefined ? m : String(values[k])));

/** The layer, read: its settings and words, every type, look, effect, artwork asset, recipe and infographic, and what was found reading them. */
export function loadLayer() {
  const found = [], { validators } = contracts();
  const layer = json(path.join(DESIGN, 'data/layer.json'));
  if (!validators.layer(layer)) found.push(...said('data/layer.json', validators.layer.errors));
  /** @type {any} */
  let words = {};
  for (const w of layer.words ?? []) {
    if (w.set) { words = merge(words, w.set); continue; }
    const at = /** @type {string} */ (w.at).split('/').filter(Boolean).reduce((/** @type {any} */ o, k) => o?.[k], json(path.join(ROOT, w.from)));
    if (at === undefined) found.push(`data/layer.json words: ${w.from} has nothing at ${w.at}`); else words = merge(words, at);
  }
  const types = folder(path.join(ROOT, layer.types));
  for (const [id, t] of Object.entries(types)) {
    if (!validators.type(t)) found.push(...said(`${layer.types}/${id}.json`, validators.type.errors));
    else if (t.id !== id) found.push(`${layer.types}/${id}.json: its id is ${t.id}, not its file's name`);
  }
  const looks = folder(path.join(ROOT, layer.looks));
  for (const [id, l] of Object.entries(looks)) {
    if (!validators.look(l)) found.push(...said(`${layer.looks}/${id}.json`, validators.look.errors));
    else if (l.id !== id) found.push(`${layer.looks}/${id}.json: its id is ${l.id}, not its file's name`);
  }
  const effects = json(path.join(DESIGN, 'data/effects.json'));
  if (!validators.effects(effects)) found.push(...said('data/effects.json', validators.effects.errors));
  const hooks = json(path.join(DESIGN, 'data/hooks.json'));
  if (!validators.hooks(hooks)) found.push(...said('data/hooks.json', validators.hooks.errors));
  // The artwork catalogs, each held to the contract its $schema names, every asset one id across them all.
  /** @type {Record<string, { sha256: string, description: string, producer: string, recipe?: string, size?: number[], dir: string, catalog: string }>} */
  const artwork = {};
  for (const file of layer.artwork ?? []) {
    const doc = json(path.join(ROOT, file)), contract = path.resolve(path.dirname(path.join(ROOT, file)), doc.$schema ?? '');
    const validator = contract === FILES[DRAFTS.indexOf('artwork')] ? validators.artwork : contract === FILES[DRAFTS.length + 1] ? validators['scene-artwork'] : null;
    if (!validator) { found.push(`${file}: its $schema is not an artwork contract the layer reads`); continue; }
    if (!validator(doc)) { found.push(...said(file, validator.errors)); continue; }
    for (const [id, asset] of Object.entries(doc.assets)) {
      if (artwork[id]) found.push(`${file}: artwork ${id} is already declared in ${artwork[id].catalog}`);
      artwork[id] = { ...asset, dir: path.join(path.dirname(path.join(ROOT, file)), 'artwork'), catalog: file };
    }
  }
  const recipes = folder(path.join(DESIGN, 'data/recipes'));
  for (const [id, r] of Object.entries(recipes)) {
    if (!validators.recipe(r)) found.push(...said(`data/recipes/${id}.json`, validators.recipe.errors));
    else if (r.id !== id) found.push(`data/recipes/${id}.json: its id is ${r.id}, not its file's name`);
  }
  const infographics = folder(path.join(DESIGN, 'data/infographics'));
  // The sheets, each held to its contract when it is checked (scripts/sheet.mjs sheetProblems), as an infographic is.
  const sheets = layer.sheet ? folder(path.join(ROOT, layer.sheet.folder)) : {};
  const diagrams = new Set(fs.readdirSync(path.join(ROOT, layer.diagrams)).filter((n) => n.endsWith('.json')).map((n) => path.basename(n, '.json')));
  return { layer, words, types, looks, effects: effects.effects ?? {}, hooks, artwork, recipes, infographics, sheets, diagrams, found };
}
/** @typedef {ReturnType<typeof loadLayer>} Layer */

/** A look's own token entries, each read where it lives or set in place. @param {any} entry */
const entryTokens = (entry) => (entry.from ? withoutSchema(json(path.join(ROOT, entry.from))) : entry.set);

/** The theme a page is drawn in: the one asked for, when the layer has it, else the layer's default. @param {Layer} L @param {string | null | undefined} asked */
export const themeOf = (L, asked) => (L.layer.themes.list.some((/** @type {any} */ x) => x.id === asked) ? /** @type {string} */ (asked) : L.layer.themes.default);

/**
 * A look resolved: its tokens layered (the look it is over, then each entry), its paints over that look's, its face's metrics. Drawn in a theme other
 * than the one it is drawn for (data/layer.json themes), that theme's look's own tokens (its colors, not what it is over) are laid over its tokens,
 * and that look's dim taken, so a dark look draws on a light page and a light one on a dark page.
 * @param {Layer} L @param {string} id @param {string} [theme]
 */
export function lookOf(L, id, theme, seen = /** @type {string[]} */ ([])) {
  const raw = L.looks[id];
  if (!raw) throw new Error(`there is no look ${id}`);
  if (seen.includes(id)) throw new Error(`look ${id} is drawn over itself through ${seen.join(', ')}`);
  const base = raw.over ? lookOf(L, raw.over, undefined, [...seen, id]) : { tokens: {}, paints: {}, font: raw.font, metrics: null, dim: 0.3 };
  let tokens = base.tokens, dim = raw.dim ?? base.dim;
  for (const entry of raw.tokens) tokens = merge(tokens, entryTokens(entry));
  const drawnFor = raw.theme ?? 'dark', T = theme && theme !== drawnFor ? L.layer.themes.list.find((/** @type {any} */ x) => x.id === theme) : null;
  if (T) {
    const lay = L.looks[T.lay];
    if (!lay) throw new Error(`the ${theme} theme lays the look ${T.lay}, which there is not`);
    for (const entry of [...lay.tokens, ...(T.tokens ?? [])]) tokens = merge(tokens, entryTokens(entry));
    dim = lay.dim ?? dim;
  }
  return { id, label: raw.label, about: raw.about, tokens, paints: { ...base.paints, ...(raw.paints ?? {}) }, font: raw.font ?? base.font, metrics: json(path.join(ROOT, raw.metrics)), dim, theme: theme ?? drawnFor };
}

/** A Learning Studio diagram, read where it lives. @param {Layer} L @param {string} id */
const diagramOf = (L, id) => withoutSchema(json(path.join(ROOT, L.layer.diagrams, `${id}.json`)));

const boxArray = (/** @type {{x: number, y: number, w: number, h: number}} */ b) => [b.x, b.y, b.w, b.h];
const centre = (/** @type {number[]} */ b) => [b[0] + b[2] / 2, b[1] + b[3] / 2];

/** Where a line from p leaves box b toward the side p faces (the app's anchor). @param {number[]} b @param {number[]} p */
const anchor = (b, [x, y]) => (y >= b[1] && y <= b[1] + b[3] ? (x >= b[0] + b[2] / 2 ? [b[0] + b[2], y] : [b[0], y]) : (y >= b[1] + b[3] / 2 ? [x, b[1] + b[3]] : [x, b[1]]));

/**
 * A link's route between two boxes where it declares none: through its via points, or straight across where the boxes face each other, or out the
 * side that faces the second and in at the first's height; its start a little off the first box and its tip a little short of the second (inset).
 * @param {number[]} a @param {number[]} b @param {number[][] | undefined} via @param {number} inset
 */
function routeBetween(a, b, via, inset) {
  /** @type {number[][]} */
  let points;
  if (via?.length) points = [anchor(a, via[0]), ...via, anchor(b, via[via.length - 1])];
  else {
    const top = Math.max(a[1], b[1]), bottom = Math.min(a[1] + a[3], b[1] + b[3]), left = Math.max(a[0], b[0]), right = Math.min(a[0] + a[2], b[0] + b[2]);
    if (bottom > top) { const y = (top + bottom) / 2; points = b[0] >= a[0] + a[2] ? [[a[0] + a[2], y], [b[0], y]] : [[a[0], y], [b[0] + b[2], y]]; }
    else if (right > left) { const x = (left + right) / 2; points = b[1] >= a[1] + a[3] ? [[x, a[1] + a[3]], [x, b[1]]] : [[x, a[1]], [x, b[1] + b[3]]]; }
    else {
      const [ax, ay] = centre(a), [bx, by] = centre(b), out = bx > ax ? a[0] + a[2] : a[0], mid = (out + (bx > ax ? b[0] : b[0] + b[2])) / 2;
      points = [[out, ay], [mid, ay], [mid, by], [bx > ax ? b[0] : b[0] + b[2], by]];
    }
  }
  const [p0, p1] = points, d0 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  points[0] = [p0[0] + ((p1[0] - p0[0]) / d0) * inset, p0[1] + ((p1[1] - p0[1]) / d0) * inset];
  const q1 = points[points.length - 2], q0 = points[points.length - 1], d1 = Math.hypot(q0[0] - q1[0], q0[1] - q1[1]);
  points[points.length - 1] = [q0[0] - ((q0[0] - q1[0]) / d1) * inset, q0[1] - ((q0[1] - q1[1]) / d1) * inset];
  return points;
}

/**
 * An infographic laid out: its things in their boxes, its links along their routes and its flows, from its structure (a diagram read where it lives,
 * laid out by the app's layoutDiagram in its look) with its own things, links and flows declared over that; with what the renderer and the clock need
 * besides (its look, the types, effects, layers and glyph settings, its artwork's URLs, the dot pool's size), and the document as its contract has it
 * (doc), for the resolver. Throws when its look, its structure or a token its layout reads is missing.
 * @param {Layer} L @param {string} id @param {{ trace?: string, theme?: string }} [options]
 */
export function expand(L, id, options = {}) {
  const ig = L.infographics[id], look = lookOf(L, ig.look, options.theme), Tk = look.tokens;
  const S = { ...L.layer.structure, ...(ig.structure?.types ?? {}) };
  /** @type {any[]} */ let things = [];
  /** @type {any[]} */ let links = [];
  /** @type {any[]} */ let flows = [];
  let W, H, title = ig.title, description = ig.about, tag = null, spec = null;
  /** @type {Map<string, string[]>} */ const notes = new Map();
  /** @type {Map<string, string>} */ const labels = new Map();
  if (ig.structure) {
    spec = diagramOf(L, ig.structure.diagram);
    const D = layoutDiagram(spec, { theme: Tk, metrics: look.metrics });
    W = D.W; H = D.H; title = ig.title ?? D.title; description = spec.description ?? describe(D); tag = spec.kind;
    things.push({ id: 'canvas', role: 'canvas', object: S.canvas, box: [0, 0, W, H] });
    if (spec.header !== false) {
      const top = Math.min(...D.groups.map((/** @type {any} */ g) => g.labelBox.y));
      things.push({ id: 'title', role: 'header', object: S.header, box: [0, 0, W, top], faces: { title, ...(D.subtitle?.length ? { subtitle: D.subtitle } : {}) } });
    }
    for (const g of D.groups) {
      things.push({
        id: g.id, role: 'group', object: S.group, box: boxArray(g.box), boxes: { label: boxArray(g.labelBox) }, label: g.label, glyph: g.icon, vars: { means: g.means },
        ...(g.captionAt ? { points: { caption: [g.captionAt.x, g.captionAt.baseline] } } : {}),
        ...((g.detail || g.caption) ? { faces: { ...(g.detail ? { detail: g.detail } : {}), ...(g.caption ? { caption: g.caption } : {}) } } : {}),
        ...(g.labelNudge ? { nudge: [g.labelNudge[0], 0] } : {}),
      });
    }
    for (const n of D.nodes.values()) {
      things.push({ id: n.id, role: 'node', object: S.node, box: boxArray(n.box), label: n.label, lines: n.lines, glyph: n.icon, vars: { tone: n.tone ?? S.tones[n.size], size: n.size }, ...(n.nudge ? { nudge: n.nudge } : {}) });
    }
    for (const note of D.notes) {
      const nid = `${note.node}-note`;
      things.push({ id: nid, role: 'note', object: S.note, box: boxArray(note.box), points: { top: [note.leader.x, note.leader.y1], bottom: [note.leader.x, note.leader.y2] }, label: note.label, glyph: note.icon, ...(note.nudge ? { nudge: [note.nudge[0], 0] } : {}) });
      notes.set(note.node, [...(notes.get(note.node) ?? []), nid]);
    }
    for (const e of D.edges.filter((/** @type {any} */ x) => x.label)) {
      const lid = `${e.id}-label`;
      things.push({ id: lid, role: 'label', object: S.label, box: boxArray(e.label.box), points: { junction: e.label.junction, cap: e.label.cap }, label: e.label.text, glyph: e.label.icon ?? tokenAt(Tk, 'edgeLabel.glyph') });
      labels.set(e.id, lid);
    }
    links = D.edges.map((/** @type {any} */ e) => ({ id: e.id, from: e.from, to: e.to, object: S.edge, means: e.means, route: e.motion }));
    flows = D.flows.map((/** @type {any} */ f) => ({ id: f.id, label: f.label, ...(f.unit ? { unit: f.unit } : {}), steps: f.steps }));
  } else {
    [W, H] = ig.canvas.size;
    things.push({ id: 'canvas', role: 'canvas', object: S.canvas, box: [0, 0, W, H] });
  }
  // The infographic's own things, links and flows over its structure's: one of the structure's ids takes what is declared over it.
  const over = (/** @type {any[]} */ list, /** @type {any[]} */ own) => {
    const out = list.map((x) => ({ ...x }));
    for (const o of own ?? []) {
      const i = out.findIndex((x) => x.id === o.id);
      if (i < 0) out.push(structuredClone(o)); else out[i] = merge(out[i], o);
    }
    return out;
  };
  things = over(things, ig.things);
  flows = over(flows, ig.flows);
  const byId = new Map(things.map((t) => [t.id, t]));
  const inset = tokenAt(Tk, 'edge.inset');
  links = over(links, ig.links).map((l) => ({ object: S.edge, ...l, route: l.route ?? (byId.get(l.from)?.box && byId.get(l.to)?.box ? routeBetween(byId.get(l.from).box, byId.get(l.to).box, l.via, inset) : undefined) }));
  if (ig.backdrop) {
    const canvas = byId.get('canvas');
    canvas.artwork = { ...(canvas.artwork ?? {}), backdrop: { asset: ig.backdrop.asset, ...(ig.backdrop.opacity !== undefined ? { opacity: ig.backdrop.opacity } : {}), ...(ig.backdrop.fit ? { fit: ig.backdrop.fit } : {}) } };
  }
  // Which flows each part lies on, so the page can dim what is off the picked trace: a link on a flow that crosses it, a thing on one that reaches or
  // leaves it, a note with its thing, a label with its link.
  const flowLinks = flows.map((f) => new Set(f.steps.flat()));
  for (const l of links) l.on = flows.filter((f, i) => flowLinks[i].has(l.id)).map((f) => f.id);
  const touching = new Map();
  for (const l of links) for (const end of [l.from, l.to]) touching.set(end, [...new Set([...(touching.get(end) ?? []), ...l.on])]);
  if (flows.length) {
    for (const t of things) if (touching.has(t.id)) t.on = flows.filter((f) => touching.get(t.id).includes(f.id)).map((f) => f.id);
    for (const [node, list] of notes) for (const nid of list) byId.get(nid).on = byId.get(node).on ?? [];
    for (const [edge, lid] of labels) byId.get(lid).on = links.find((l) => l.id === edge).on;
  }
  const opening = ig.opening === false ? null : ig.opening ?? L.layer.opening;
  const drawn = new Set([...(opening?.steps.some((/** @type {any} */ s) => s.of === 'links' && s.channel === 'draw') ? links.map((l) => l.id) : []),
    ...(ig.tracks ?? []).filter((/** @type {any} */ x) => x.tween !== undefined && x.channel === 'draw').map((/** @type {any} */ x) => x.tween)]);
  for (const l of links) if (drawn.has(l.id)) l.drawn = true;
  const kit = kitOf(L, look, things, links);
  const pool = Math.max(1, ...flows.flatMap((f) => f.steps.map((/** @type {string[]} */ s) => s.length)), ...(ig.tracks ?? []).filter((/** @type {any} */ x) => x.flow).map((/** @type {any} */ x) => x.flow.length));
  const trace = options.trace && flows.some((f) => f.id === options.trace) ? options.trace : flows[0]?.id ?? null;
  // The document as the contract has it: the structure written out, so the one resolver checks every name it uses.
  const doc = {
    $schema: ig.$schema, id: ig.id, title, about: ig.about, source: ig.source, look: ig.look, canvas: { size: [W, H] },
    ...(ig.structure ? { structure: ig.structure } : {}), ...(ig.backdrop ? { backdrop: ig.backdrop } : {}),
    things: things.map(({ on, role, ...t }) => t), links: links.map(({ on, drawn, ...l }) => l), flows,
    ...Object.fromEntries(['paths', 'tracks', 'chapters', 'series', 'direction', 'pacing', 'time'].filter((k) => ig[k] !== undefined).map((k) => [k, ig[k]])),
    ...(ig.opening !== undefined ? { opening: ig.opening } : {}),
  };
  return {
    id, ig, doc, spec, look, title, description, tag, W, H, things, links, flows, trace, opening, pool, notes, labels,
    types: L.types, effects: L.effects, layers: L.layer.layers, glyphs: L.layer.glyphs, dot: S.dot, radius: kit.radius, drawWidth: kit.drawWidth, artwork: kit.artwork,
    paths: ig.paths ?? [], tracks: ig.tracks ?? [], chapters: ig.chapters ?? [], series: ig.series ?? [], direction: ig.direction, pacing: ig.pacing, time: ig.time ?? {},
  };
}
/** @typedef {ReturnType<typeof expand>} Expanded */

/**
 * What the renderer needs besides the parts, in a look: how round each link's route is, how far the widest link reaches (the masks that draw links
 * in), and the URL of every artwork asset the things and the look's paints bind. An infographic and a sheet are given it alike.
 * @param {Layer} L @param {any} look @param {any[]} things @param {any[]} links
 */
export function kitOf(L, look, things, links) {
  const Tk = look.tokens, linkType = (/** @type {any} */ l) => L.types[l.object];
  const radius = (/** @type {any} */ l) => {
    const route = linkType(l).parts.find((/** @type {any} */ p) => p.route);
    return route ? dimOf(route.route.r, { w: 0, h: 0, tokens: Tk, vars: {} }) : 0;
  };
  const reach = Math.max(1, ...links.flatMap((l) => linkType(l).parts.flatMap((/** @type {any} */ p) => [p.width, p.head?.width].filter((v) => v !== undefined)
    .map((v) => dimOf(v, { w: 0, h: 0, tokens: Tk, vars: { means: l.means ?? linkType(l).defaults?.means } })))));
  const art = new Set([...things.flatMap((t) => Object.values(t.artwork ?? {}).map((/** @type {any} */ a) => a.asset)), ...Object.values(look.paints).filter((/** @type {any} */ p) => p.pattern).map((/** @type {any} */ p) => p.pattern.asset)]);
  return { radius, drawWidth: reach * 2 + 8, artwork: Object.fromEntries([...art].filter((a) => L.artwork[a]).map((a) => [a, `${ARTWORK_PATH}${L.artwork[a].sha256}.png`])) };
}

/** A step in words, from the Learning Studio's own words for a step and a meaning. @param {Layer} L @param {Expanded} X @param {any[]} ls */
export function stepWords(L, X, ls) {
  const W = L.words, things = new Map(X.things.map((t) => [t.id, t]));
  const name = (/** @type {string} */ id) => { const t = things.get(id); return t?.label ?? t?.lines?.join(' ') ?? id; };
  const one = (/** @type {any} */ l) => {
    const step = fill(W.step, { from: name(l.from), to: name(l.to) }), means = l.means ? W.meanings?.edges?.[l.means] : null, lid = X.labels.get(l.id);
    const label = lid ? things.get(lid)?.label : null;
    const about = label && means ? fill(W.stepAbout, { label, means }) : label ?? means;
    return about ? fill(W.stepSaid, { step, about }) : step;
  };
  return ls.length > 1 ? fill(W.together, { edges: ls.map(one).join(W.stepJoin) }) : one(ls[0]);
}

/**
 * The infographic's time as the scene layer's clock plays it (SFXTimeline.make(scene, settings)): the opening first, played once; then each flow
 * as one option of the trace choice, its steps one after another (a step as long as its longest link takes at the look's speed, never shorter than
 * its least), each step a flow track (one dot per link, in step), a caption in the Learning Studio's words and a chapter, and the lights as the dot
 * passes (the first step's sources, a note after its thing, a label at its step's middle); then the infographic's own tracks, a trace's counted
 * from its start. Every timing is the look's (data/layer.json flow.timing names the tokens).
 * @param {Layer} L @param {Expanded} X
 */
export function timeOf(L, X) {
  const Tk = X.look.tokens, F = L.layer.flow, n = (/** @type {string} */ p) => Number(tokenAt(Tk, p));
  const lead = n(F.timing.lead), minStep = n(F.timing.minStep), speed = n(F.timing.speed), dwell = n(F.timing.dwell), rest = n(F.timing.rest), after = n(F.timing.after);
  const sources = n(F.lights.sources), noteDelay = n(F.lights.notes), labelBefore = n(F.lights.labels);
  const links = new Map(X.links.map((l) => [l.id, l]));
  /** @type {any[]} */ const tracks = [];
  /** @type {any[]} */ const chapters = [];
  let t = 0;
  // The opening: each step brings its parts from their channel's away value home, one after another in reading order (stagger), each step after the
  // one before it starts (after). Every part an opening brings in stands away from the start.
  if (X.opening) {
    // The parts each step brings in, by what they are in the structure; a thing the infographic places itself comes in with the things.
    const ofKind = {
      header: X.things.filter((th) => th.role === 'header'),
      frames: X.things.filter((th) => th.role === 'group'),
      things: X.things.filter((th) => th.role === 'node' || !th.role),
      labels: X.things.filter((th) => th.role === 'note' || th.role === 'label'),
      links: X.links,
      backdrop: X.things.filter((th) => th.artwork?.backdrop),
    };
    const order = (/** @type {any[]} */ list) => list.slice().sort((a, b) => {
      const pa = a.box ? [a.box[1], a.box[0]] : [a.route[0][1], a.route[0][0]], pb = b.box ? [b.box[1], b.box[0]] : [b.route[0][1], b.route[0][0]];
      return Math.round(pa[0] / 40) - Math.round(pb[0] / 40) || pa[1] - pb[1];
    });
    let stepStart = 0, end = 0;
    for (const s of X.opening.steps) {
      stepStart += s.after ?? 0;
      const C = L.layer.channels[s.channel];
      order(/** @type {any} */ (ofKind)[s.of]).forEach((part, k) => {
        const start = stepStart + k * (s.stagger ?? 0);
        tracks.push({ fade: part.id, face: s.channel, start: 0, seconds: 1e-3, from: C.away, to: C.away, easing: 'linear' });
        tracks.push({ fade: part.id, face: s.channel, start, seconds: s.seconds, from: C.away, to: C.home, easing: 'smooth' });
        end = Math.max(end, start + s.seconds);
      });
    }
    t = end;
  }
  const opened = t;
  /** @type {any[]} */ const options = [];
  // One trace at a time (an infographic: its flows are options of the trace choice, one after another) or every trace at once (a sheet, together:
  // each flow starts as the opening ends, no choice skips any, and the time lasts as long as the longest).
  const together = Boolean(/** @type {any} */ (X).together);
  for (const f of X.flows) {
    const from = together ? opened : t;
    let s = from + lead;
    /** @type {{ ls: any[], start: number, end: number }[]} */
    const windows = [];
    f.steps.forEach((/** @type {string[]} */ step, /** @type {number} */ k) => {
      const ls = step.map((id) => links.get(id));
      const seconds = Math.max(minStep, ...ls.map((l) => routeLength(l.route, X.radius(l)) / speed));
      const words = stepWords(L, X, ls);
      tracks.push({ flow: step, start: s, seconds });
      // Its words said in the one caption, or, where the flow says them on a face (a sheet's panel), printed there as a caption.
      if (f.said) tracks.push({ print: f.said.thing, face: f.said.face, start: s, show: words, said: true });
      else tracks.push({ say: words, by: '', start: s, seconds: seconds + dwell });
      // Chapters step one trace at a time; traces playing together have none (their steps overlap).
      if (!together) chapters.push({ id: `${f.id}--${k + 1}`, title: words, start: s });
      windows.push({ ls, start: s, end: s + seconds });
      s += seconds + dwell;
    });
    const end = s - dwell + rest;
    for (const id of new Set(windows[0].ls.map((l) => l.from))) tracks.push({ act: id, action: F.lights.action, start: Math.max(from, windows[0].start - sources), repeat: 'once' });
    for (const w of windows) {
      for (const to of new Set(w.ls.map((l) => l.to))) for (const note of X.notes.get(to) ?? []) tracks.push({ act: note, action: F.lights.action, start: w.end + noteDelay, repeat: 'once' });
      for (const l of w.ls) { const lid = X.labels.get(l.id); if (lid) tracks.push({ act: lid, action: F.lights.action, start: Math.max(w.start, (w.start + w.end) / 2 - labelBefore), repeat: 'once' }); }
    }
    options.push({ id: f.id, label: f.label, from, to: end });
    t = together ? Math.max(t, end) : end;
  }
  if (!X.flows.length) t = Math.max(t, ...X.tracks.map((x) => x.start + (x.seconds ?? 0)), 1);
  // The infographic's own tracks, as the clock has them: a tween is a fade of that channel; a trace's counted from the trace's start.
  for (const x of X.tracks) {
    const o = x.trace ? options.find((p) => p.id === x.trace) : null, start = x.start + (o ? o.from : 0), { trace, ...rest } = x;
    if (rest.tween !== undefined) { const { tween, channel, easing, ...more } = rest; tracks.push({ ...more, fade: tween, face: channel, easing: easing ?? 'smooth', start }); }
    else if (rest.say !== undefined) tracks.push({ ...rest, by: rest.who ? X.things.find((th) => th.id === rest.who)?.label ?? '' : '', start });
    else if (rest.shot !== undefined) tracks.push({ ...rest, view: null, start });
    else tracks.push({ ...rest, start });
  }
  for (const c of X.chapters) { const o = c.trace ? options.find((p) => p.id === c.trace) : null; chapters.push({ id: c.id, title: c.title, start: c.start + (o ? o.from : 0) }); }
  const scene = {
    things: X.things.map((th) => { const [x, y] = centre(th.box); return { id: th.id, object: th.object, at: [x, 0, y] }; }),
    links: X.links.map((l) => ({ id: l.id, from: l.from, to: l.to })),
    paths: X.paths.map((/** @type {any} */ p) => ({ id: p.id, points: p.points.map((/** @type {number[]} */ q) => [q[0], 0, q[1]]) })),
    tracks, chapters,
    choices: X.flows.length && !together ? [{ id: F.choice, ask: L.words.trace, stop: false, chosen: X.trace, options }] : [],
    series: X.series,
    time: { seconds: t, loop: X.time.loop ?? true, autoplay: X.time.autoplay ?? true },
    ...(X.direction ? { direction: X.direction } : {}), ...(X.pacing ? { pacing: X.pacing } : {}),
  };
  const settings = { dwell: after, arrive: F.arrive, direction: L.layer.direction, pacing: L.layer.pacing };
  return { scene, settings, opened, options };
}

/** Every choice a set of choices can make. @param {any[]} choices @returns {Record<string, string>[]} */
const everyPath = (choices) => choices.reduce((/** @type {Record<string, string>[]} */ paths, c) => paths.flatMap((p) => c.options.map((/** @type {any} */ o) => ({ ...p, [c.id]: o.id }))), [{}]);

/**
 * What a 2D rig breaks of the one rig grammar's rules (src/lib/spatial-rig.js holds them for every Spatial object): every action an arrival, a pick
 * and a light play declared; each joint after its parent, at home within its range, a slide along an axis, a turn or a growth about a pivot, a light
 * within 0 to 1; each action's keys from at 0 to at 1 in order, every value within its joint's range; every part a joint carries is that joint's.
 * @param {any} type @param {string[]} wanted
 */
export function rigProblems(type, wanted) {
  const name = `type ${type.id}`, rig = type.rig, out = [];
  if (!rig) return [`${name} has no rig: every mark moves`];
  const missing = wanted.filter((a) => !rig.actions?.[a]);
  if (missing.length) out.push(`${name} declares no ${missing.join(', ')} action`);
  /** @type {Map<string, any>} */
  const joints = new Map();
  for (const j of rig.joints) {
    if (joints.has(j.id)) out.push(`${name} ${j.id}: declared twice`);
    if (j.parent && !joints.has(j.parent)) out.push(`${name} ${j.id}: its parent ${j.parent} is not a joint before it`);
    if (!(j.min < j.max && j.home >= j.min && j.home <= j.max)) out.push(`${name} ${j.id}: home ${j.home} is outside ${j.min} to ${j.max}`);
    if (j.type === 'prismatic' && !j.axis) out.push(`${name} ${j.id}: a slide names its axis`);
    if ((j.type === 'revolute' || j.type === 'scale') && !j.at) out.push(`${name} ${j.id}: a turn or a growth names its pivot (at)`);
    if (j.type === 'light' && (j.min < 0 || j.max > 1)) out.push(`${name} ${j.id}: a light runs within 0 to 1`);
    if (j.type === 'scale' && j.min <= 0) out.push(`${name} ${j.id}: a growth stays above 0`);
    joints.set(j.id, j);
  }
  for (const p of type.parts) if (p.joint && !joints.has(p.joint)) out.push(`${name} part ${p.id ?? '?'}: it rides ${p.joint}, which is no joint of it`);
  for (const j of joints.values()) if (!type.parts.some((/** @type {any} */ p) => p.joint === j.id) && ![...joints.values()].some((k) => k.parent === j.id)) out.push(`${name} ${j.id}: it carries no part`);
  for (const [action, a] of Object.entries(rig.actions ?? {})) {
    const at = a.keys.map((/** @type {any} */ x) => x.at);
    if (!(at[0] === 0 && at.at(-1) === 1 && at.every((/** @type {number} */ v, /** @type {number} */ i) => !i || v >= at[i - 1]))) out.push(`${name} action ${action}: keys run from at 0 to at 1, in order`);
    for (const key of a.keys) for (const [id, v] of Object.entries(key.joints)) {
      const j = joints.get(id);
      if (!j) out.push(`${name} action ${action}: ${id} is no joint of it`);
      else if (!(/** @type {number} */ (v) >= j.min && /** @type {number} */ (v) <= j.max)) out.push(`${name} action ${action}: ${id} ${v} is outside ${j.min} to ${j.max}`);
    }
  }
  return out;
}

/** What a type breaks of the rest of its grammar: faces it names, its kind's parts. @param {any} type */
function typeProblems(type) {
  const name = `type ${type.id}`, out = [], faces = new Map((type.faces ?? []).map((/** @type {any} */ f) => [f.id, f.holds]));
  const needs = (/** @type {string | undefined} */ face, /** @type {string} */ holds, /** @type {string} */ part) => {
    if (face === undefined) return;
    if (!faces.has(face)) out.push(`${name} part ${part}: ${face} is no face of it`);
    else if (faces.get(face) !== holds) out.push(`${name} part ${part}: its face ${face} holds ${faces.get(face)}, not ${holds}`);
  };
  for (const p of type.parts) {
    const id = p.id ?? '?';
    if (p.when && !p.when.startsWith('@') && !faces.has(p.when)) out.push(`${name} part ${id}: ${p.when} is no face of it`);
    if (p.text) needs(p.text.face, 'words', id);
    if (p.row) { needs(p.row.glyph?.face, 'glyph', id); needs(p.row.words.face, 'words', id); if (p.row.detail) needs(p.row.detail.face, 'words', id); }
    if (p.glyph) needs(p.glyph.face, 'glyph', id);
    if (p.image) needs(p.image.face, 'artwork', id);
    const linkPart = Boolean(p.route || p.head);
    if (type.kind === 'link' && !linkPart) out.push(`${name} part ${id}: a link's parts are routes and heads`);
    if (type.kind !== 'link' && linkPart) out.push(`${name} part ${id}: only a link's parts follow a route`);
    if (type.kind === 'dot' && !p.circle) out.push(`${name} part ${id}: a dot is drawn in circles`);
  }
  if (type.kind === 'dot' && !type.trail) out.push(`${name}: a dot declares its trail`);
  return out;
}

/**
 * Every way an infographic breaks its contract, a name it uses, a token it draws with, a rule of a type it uses, a rule of its time on any trace, or
 * the geometry its structure is held to; [] when it holds.
 * @param {Layer} L @param {string} id @returns {string[] & { checked: number }}
 */
export function problems(L, id) {
  const file = `data/infographics/${id}.json`, ig = L.infographics[id], out = [...L.found], { validators, SCHEMAS } = contracts();
  const done = (/** @type {number} */ checked) => Object.assign(out, { checked });
  if (!ig) return Object.assign([`${file}: there is no such infographic`], { checked: 0 });
  if (!validators.infographic(ig)) return Object.assign([...out, ...said(file, validators.infographic.errors)], { checked: 0 });
  if (ig.id !== id) out.push(`${file}: its id is ${ig.id}, not its file's name`);
  if (!L.looks[ig.look]) return Object.assign([...out, `${file} /look: ${ig.look} is none of the looks (${Object.keys(L.looks).join(', ')})`], { checked: 0 });
  if (ig.structure && !L.diagrams.has(ig.structure.diagram)) return Object.assign([...out, `${file} /structure/diagram: ${ig.structure.diagram} is none of the Learning Studio's diagrams`], { checked: 0 });
  if (!ig.structure && (!ig.canvas || !ig.title)) out.push(`${file}: an infographic with no structure gives its canvas and its title`);
  /** @type {Expanded} */
  let X;
  try { X = expand(L, id); } catch (e) { return Object.assign([...out, `${file}: it cannot be laid out: ${/** @type {Error} */ (e).message}`], { checked: 0 }); }
  if (!validators.infographic(X.doc)) return Object.assign([...out, ...said(`${file} (as laid out)`, validators.infographic.errors)], { checked: 0 });
  for (const t of X.things) if (!t.object || !L.types[t.object]) out.push(`${file} thing ${t.id}: it has no type the layer declares`);
  for (const l of X.links) if (!l.route) out.push(`${file} link ${l.id}: it runs nowhere (its ends stand nowhere and it declares no route)`);
  if (out.length > L.found.length) return Object.assign(out, { checked: 0 });
  const glyphs = tokenAt(X.look.tokens, L.layer.glyphs.catalog);
  const given = {
    types: new Set(Object.keys(L.types)), looks: new Set(Object.keys(L.looks)), artwork: new Set(Object.keys(L.artwork)), glyphs: new Set(Object.keys(glyphs)),
    diagrams: L.diagrams, channels: new Set(Object.keys(L.layer.channels)), layers: new Set(L.layer.layers), effects: new Set(Object.keys(L.effects)),
  };
  const refs = references(SCHEMAS.infographic, X.doc, given, L.types);
  out.push(...refs.map((p) => `${file} ${p}`));
  if (refs.length) return done(refs.checked);
  const standing = standingProblems(L, file, X);
  out.push(...standing);
  return done(refs.checked + standing.checked);
}

/**
 * What a laid-out infographic, or a sheet laid out as one, breaks as it stands: each thing's and link's type the kind it is, each var a key of its
 * look's token, each type's rig rules and glyphs; every token, paint and effect it draws with (it is drawn once, here, as its page draws it); its time
 * on every path, every moment a number; a Learning Studio diagram's own gates; every thing inside the canvas. [] when it holds.
 * @param {Layer} L @param {string} file @param {any} X @returns {string[] & { checked: number }}
 */
export function standingProblems(L, file, X) {
  /** @type {string[]} */ const out = [];
  let checked = 0;
  const done = () => Object.assign(out, { checked });
  const glyphs = tokenAt(X.look.tokens, L.layer.glyphs.catalog);
  // Each thing's and link's type is the kind it is; each var a key of its look's token; each part a type uses names a layer, effect and glyph there is.
  const used = new Set([...X.things.map((t) => t.object), ...X.links.map((l) => l.object), X.dot]);
  for (const t of X.things) {
    const type = L.types[t.object];
    if (type.kind !== 'mark') out.push(`${file} thing ${t.id}: ${t.object} is a ${type.kind}, not a mark`);
    if (!t.box) out.push(`${file} thing ${t.id}: it stands nowhere (no box)`);
    const drawn = type.parts.filter((/** @type {any} */ p) => partDrawn(p, t, X.look));
    for (const p of drawn) if (p.in && !t.boxes?.[p.in]) out.push(`${file} thing ${t.id}: its type draws in its ${p.in} box, which it has not`);
    for (const p of drawn) for (const ref of [p.line?.from, p.line?.to, p.circle?.at, p.ellipse?.at, p.text?.at, p.glyph?.at].filter((v) => typeof v === 'string')) {
      if (!t.points?.[ref.slice(1)]) out.push(`${file} thing ${t.id}: its type reaches its point ${ref.slice(1)}, which it has not`);
    }
    for (const [v, tokenPath] of Object.entries(type.vars ?? {})) {
      const value = t.vars?.[v] ?? type.defaults?.[v];
      checked += 1;
      if (value === undefined) out.push(`${file} thing ${t.id}: its ${v} is not given and ${t.object} has no default`);
      else if (!Object.hasOwn(tokenAt(X.look.tokens, /** @type {string} */ (tokenPath)), value)) out.push(`${file} thing ${t.id}: ${v} ${value} is none of the look's ${tokenPath}`);
    }
    for (const v of Object.keys(t.vars ?? {})) if (!type.vars?.[v]) out.push(`${file} thing ${t.id}: ${t.object} has no var ${v}`);
  }
  for (const l of X.links) {
    const type = L.types[l.object];
    if (type.kind !== 'link') out.push(`${file} link ${l.id}: ${l.object} is a ${type.kind}, not a link`);
    if (l.means !== undefined && type.vars?.means) { checked += 1; const meanings = tokenAt(X.look.tokens, type.vars.means); if (!Object.hasOwn(meanings, l.means)) out.push(`${file} link ${l.id}: it means ${l.means}, which the look's meanings do not draw`); }
  }
  if (L.types[X.dot]?.kind !== 'dot') out.push(`${file}: ${X.dot} is no dot`);
  const wanted = [...new Set([L.layer.flow.arrive, L.layer.flow.pick, L.layer.flow.lights.action])];
  for (const tid of used) {
    const type = L.types[tid];
    out.push(...typeProblems(type).map((p) => `${file} ${p}`));
    if (type.kind === 'mark') out.push(...rigProblems(type, wanted).map((p) => `${file} ${p}`));
    for (const p of type.parts) {
      const name = p.glyph?.name ?? p.row?.glyph?.name;
      if (name && !Object.hasOwn(glyphs, name)) out.push(`${file} type ${tid}: its glyph ${name} is none of the look's`);
    }
  }
  if (out.length) return done();
  // Every token, paint and effect it draws with resolves in its look: it is drawn once, here, as the page will draw it.
  /** @type {string} */
  let drawing;
  try { drawing = drawSvg(X, { prefix: 'check' }); } catch (e) { out.push(`${file}: it cannot be drawn in the ${X.look.id} look: ${/** @type {Error} */ (e).message}`); return done(); }
  // Every number it draws is one: a size its look's metrics cannot measure would otherwise draw nowhere, silently.
  const lost = /\s([a-z-]+)="[^"]*\b(NaN|Infinity)\b/.exec(drawing);
  if (lost) out.push(`${file}: it draws ${lost[1]} as ${lost[2]} in the ${X.look.id} look (a size, weight or token its look's metrics cannot measure)`);
  // Its time, on every trace: every track and chapter within it, every tween within its channel's range, every moment of every path a number.
  /** @type {any} */
  let time;
  try { time = timeOf(L, X); } catch (e) { out.push(`${file}: its time cannot be laid out: ${/** @type {Error} */ (e).message}`); return done(); }
  const S = time.scene;
  for (const [i, x] of (X.tracks ?? []).entries()) {
    if (!x.trace && X.flows.length && x.start + (x.seconds ?? 0) > time.opened + 1e-9) out.push(`${file} /tracks/${i}: with no trace it plays before the traces, in the opening (${time.opened} seconds)`);
    if (x.tween !== undefined) {
      const C = L.layer.channels[x.channel];
      if (![x.from, x.to].every((v) => v >= C.min && v <= C.max)) out.push(`${file} /tracks/${i}: ${x.channel} runs ${C.min} to ${C.max}`);
      if (!X.things.some((t) => t.id === x.tween) && !X.links.some((l) => l.id === x.tween)) out.push(`${file} /tracks/${i}: ${x.tween} is no thing or link of it`);
    }
    if (x.trace) { const o = time.options.find((/** @type {any} */ p) => p.id === x.trace); if (o && o.from + x.start + (x.seconds ?? 0) > o.to + 1e-9) out.push(`${file} /tracks/${i}: it runs past its trace's end (${(o.to - o.from).toFixed(2)} seconds)`); }
  }
  const T = TIMELINE.make(S, time.settings), finite = (/** @type {any} */ v) => typeof v !== 'number' || Number.isFinite(v);
  for (const picked of everyPath(S.choices)) {
    const P = T.path(picked);
    if (!(P.seconds > 0 && Number.isFinite(P.seconds))) { out.push(`${file}: on ${JSON.stringify(picked)} it lasts ${P.seconds} seconds`); continue; }
    const moments = [0, P.seconds, ...S.tracks.flatMap((/** @type {any} */ x) => [x.start, x.start + (x.seconds ?? 0)]).flatMap((a) => [a - 1e-10, a, a + 1e-10]).map((a) => P.played(Math.max(0, Math.min(S.time.seconds, a))))];
    for (const a of moments) {
      const at = P.at(P.authored(a));
      const bad = at.dots.some((/** @type {any} */ d) => !Number.isFinite(d.u)) || Object.values(at.opacity).some((v) => !finite(v)) || Object.values(at.values).some((v) => !finite(v))
        || Object.values(at.place).some((/** @type {any} */ p) => !p.at.every(Number.isFinite));
      if (bad) { out.push(`${file}: on ${JSON.stringify(picked)} at ${a.toFixed(3)} seconds a moment is not a number`); break; }
    }
    checked += moments.length;
  }
  // The geometry it is held to: a Learning Studio diagram's own gates (the app's lint, in this look); every thing inside the canvas.
  if (X.spec) for (const p of lintDiagram(X.spec, { theme: X.look.tokens, metrics: X.look.metrics })) out.push(`${file}: the diagram in the ${X.look.id} look: ${p}`);
  for (const t of X.things) {
    const [x, y, w, h] = t.box;
    if (x < -1e-6 || y < -1e-6 || x + w > X.W + 1e-6 || y + h > X.H + 1e-6) out.push(`${file} thing ${t.id}: it stands outside the canvas`);
  }
  return done();
}

/** The words a thing shows on a face, for the text version and the Spatial view's labels. */
export { wordsOn };
/** What a contract's validator found, one line each (a sheet's checks say it as an infographic's do). */
export { said as findings };
