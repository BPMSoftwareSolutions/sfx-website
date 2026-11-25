// @ts-check
/**
 * The infographic layer's engine: an infographic laid out from its data, its look resolved in a theme, and its time on the scene layer's clock. It
 * names no infographic, type or look; everything it reads comes through the layer it is given (L), whose read(path) returns a data file the layer
 * names (a look's tokens and metrics, a Learning Studio diagram), so the app reads each through its contract (src/lib/infographic/layer.js) and the
 * design surface (designs/infographic-layer) reads its own the same way, with this one engine.
 *
 *   lookOf(L, id, theme)     a look resolved: its tokens layered, its paints, its metrics, its dim, laid over by another theme's look where asked
 *   expand(L, id, options)   an infographic laid out: its things in their boxes, its links along their routes, its flows (a diagram laid out by the
 *                            app's own layoutDiagram in its look), and the document as the contract has it
 *   kitOf(L, look, things, links)   what the renderer needs besides the parts: link rounding, the draw masks' reach, the artwork's URLs
 *   timeOf(L, X)             its time as the scene layer's clock plays it: the opening, the flows' steps, lights and captions, its own tracks
 *   stepWords(L, X, links)   a step in the Learning Studio's words
 */
import { layoutDiagram, describe } from '../learning-diagram.js';
import { dimOf, tokenAt, routeLength } from './draw.js';
import { artworkUrl, isMarkReference } from '../marks.js';

/** The layer an engine call is given: its settings and words, types, looks, effects, artwork, infographics and sheets, read(path) for a data file it
 * names, and artworkPath, where its artwork is served. @typedef {any} Layer */
const withoutSchema = (/** @type {any} */ d) => { const { $schema, ...rest } = d; return rest; };

/** Objects merged member by member, the later over the earlier; anything else replaced. @param {any} a @param {any} b @returns {any} */
export const merge = (a, b) => {
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) || Array.isArray(b)) return structuredClone(b);
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = k in a ? merge(a[k], v) : structuredClone(v);
  return out;
};

/** Resolve a placement's omissions against the assembled graph, before drawing either view.
 * @param {any[]} things @param {any[]} links @param {any[]} flows @param {string[]} without
 */
export function omittedParts(things, links, flows, without) {
  const left = new Set(without);
  const children = new Map();
  for (const t of things) if (t.spatial?.on) {
    const parent = t.spatial.on;
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(t.id);
  }
  for (const id of left) for (const child of children.get(id) ?? []) left.add(child);
  const goneLinks = new Set(links.filter((l) => left.has(l.id) || left.has(l.from) || left.has(l.to)).map((l) => l.id));
  const goneFlows = new Set(flows.filter((f) => f.steps.flat().some((/** @type {string} */ id) => goneLinks.has(id))).map((f) => f.id));
  const goneTrack = (/** @type {any} */ t) => goneFlows.has(t.trace) || ['act', 'print', 'who', 'move', 'tween'].some((k) => left.has(t[k]))
    || goneLinks.has(t.tween) || t.shot?.some((/** @type {string} */ id) => left.has(id)) || t.flow?.some((/** @type {string} */ id) => goneLinks.has(id));
  return { left, goneLinks, goneFlows, goneTrack };
}

/** Fill {placeholders} from values. @param {string} template @param {Record<string, unknown>} values */
export const fill = (template, values) => template.replace(/\{(\w+)\}/g, (m, k) => (values[k] === undefined ? m : String(values[k])));

/** A look's own token entries, each read where it lives or set in place. @param {any} L @param {any} entry */
const entryTokens = (L, entry) => (entry.from ? withoutSchema(L.read(entry.from)) : entry.set);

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
  for (const entry of raw.tokens) tokens = merge(tokens, entryTokens(L, entry));
  const drawnFor = raw.theme ?? 'dark', T = theme && theme !== drawnFor ? L.layer.themes.list.find((/** @type {any} */ x) => x.id === theme) : null;
  if (T) {
    const lay = L.looks[T.lay];
    if (!lay) throw new Error(`the ${theme} theme lays the look ${T.lay}, which there is not`);
    for (const entry of [...lay.tokens, ...(T.tokens ?? [])]) tokens = merge(tokens, entryTokens(L, entry));
    dim = lay.dim ?? dim;
  }
  return { id, label: raw.label, about: raw.about, tokens, paints: { ...base.paints, ...(raw.paints ?? {}) }, font: raw.font ?? base.font, metrics: L.read(raw.metrics), dim, theme: theme ?? drawnFor };
}

/** A Learning Studio diagram, read where it lives. @param {any} L @param {string} id */
export const diagramOf = (L, id) => withoutSchema(L.read(`${L.layer.diagrams}/${id}.json`));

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
 * (doc), for the resolver. Throws when its look, its structure or a token its layout reads is missing. Placed in a page, it shows only the flows the
 * placement offers, in its order (options.flows), and marks the links a piece of code carries out (options.focus: their parts of mark focus show).
 * A group's thing is `<group>--group`, apart from any card's (a diagram may give a group and a node one id; its ids never hold `--`).
 * @param {Layer} L @param {string} id @param {{ trace?: string, theme?: string, flows?: string[], focus?: string[] }} [options]
 */
export function expand(L, id, options = {}) {
  let ig = L.infographics[id];
  const look = lookOf(L, ig.look, options.theme), Tk = look.tokens;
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
        id: `${g.id}--group`, role: 'group', object: S.group, box: boxArray(g.box), boxes: { label: boxArray(g.labelBox) }, label: g.label, glyph: g.icon, vars: { means: g.means },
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
  links = over(links, ig.links);
  if (ig.without?.length) {
    const parts = new Set([...things.filter((t) => t.role !== 'canvas'), ...links].map((p) => p.id));
    for (const part of ig.without) if (!parts.has(part)) throw new Error(`without: ${part} does not name a removable thing or link`);
    const { left, goneLinks, goneFlows, goneTrack } = omittedParts(things, links, flows, ig.without);
    for (const [node, list] of notes) if (left.has(node)) { list.forEach((n) => left.add(n)); notes.delete(node); }
    for (const [edge, label] of labels) if (goneLinks.has(edge) || left.has(label)) { left.add(label); labels.delete(edge); }
    for (const [node, list] of notes) notes.set(node, list.filter((n) => !left.has(n)));
    things = things.filter((t) => !left.has(t.id));
    links = links.filter((l) => !goneLinks.has(l.id));
    flows = flows.filter((f) => !goneFlows.has(f.id)).map((f) => {
      if (!left.has(f.said?.thing)) return f;
      const { said, ...flow } = f;
      return flow;
    });
    ig = {
      ...ig,
      tracks: ig.tracks?.filter((/** @type {any} */ t) => !goneTrack(t)),
      chapters: ig.chapters?.filter((/** @type {any} */ c) => !goneFlows.has(c.trace)),
      ...(ig.direction ? { direction: { ...ig.direction, rules: ig.direction.rules.map((/** @type {any} */ rule) =>
        rule.also ? { ...rule, also: rule.also.filter((/** @type {string} */ part) => !left.has(part)) } : rule) } } : {}),
    };
  }
  // The flows the placement offers, in its order: the rest are not this figure's traces.
  if (options.flows) flows = options.flows.map((fid) => flows.find((f) => f.id === fid)).filter((f) => f !== undefined);
  const byId = new Map(things.map((t) => [t.id, t]));
  const inset = tokenAt(Tk, 'edge.inset');
  links = links.map((l) => ({ object: S.edge, ...l, route: l.route ?? (byId.get(l.from)?.box && byId.get(l.to)?.box ? routeBetween(byId.get(l.from).box, byId.get(l.to).box, l.via, inset) : undefined) }));
  // The links a piece of code carries out (a Reveal flow beside a Reveal code), their parts of mark focus drawn.
  const marked = new Set(options.focus ?? []);
  for (const l of links) if (marked.has(l.id)) l.marks = ['focus'];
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
    things: things.map(({ on, role, ...t }) => t), links: links.map(({ on, drawn, marks, ...l }) => l), flows,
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
  // Every asset a thing binds or a paint patterns with, and every product logo a thing shows as its glyph (`mark:<id>`), each resolved by the
  // one rule (src/lib/marks.js): a logo as the tile its look's ground needs. What resolves to nothing is left out, and its part draws nothing.
  const art = new Set([...things.flatMap((t) => [...Object.values(t.artwork ?? {}).map((/** @type {any} */ a) => a.asset), ...(isMarkReference(t.glyph) ? [t.glyph] : [])]),
    ...Object.values(look.paints).filter((/** @type {any} */ p) => p.pattern).map((/** @type {any} */ p) => p.pattern.asset)]);
  const urls = [...art].map((a) => [a, artworkUrl(a, L.artwork, L.artworkPath, look.theme)]).filter(([, url]) => url);
  return { radius, drawWidth: reach * 2 + 8, artwork: Object.fromEntries(urls) };
}

/** A step in brief, its ends only, in the Learning Studio's words: what a Spatial chapter heading and a sign say (the caption says the whole step).
 * @param {Layer} L @param {Expanded} X @param {any[]} ls */
export function stepBrief(L, X, ls) {
  const W = L.words, things = new Map(X.things.map((t) => [t.id, t]));
  const name = (/** @type {string} */ id) => { const t = things.get(id); return t?.label ?? t?.lines?.join(' ') ?? id; };
  const one = (/** @type {any} */ l) => fill(W.step, { from: name(l.from), to: name(l.to) });
  return ls.length > 1 ? fill(W.together, { edges: ls.map(one).join(W.stepJoin) }) : one(ls[0]);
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
      const words = stepWords(L, X, ls), brief = stepBrief(L, X, ls);
      tracks.push({ flow: step, start: s, seconds });
      // Its words said in the one caption, or, where the flow says them on a face (a sheet's panel), printed there as a caption.
      if (f.said) tracks.push({ print: f.said.thing, face: f.said.face, start: s, show: words, brief, said: true });
      else tracks.push({ say: words, by: '', start: s, seconds: seconds + dwell });
      // Chapters step one trace at a time; traces playing together have none (their steps overlap).
      if (!together) chapters.push({ id: `${f.id}--${k + 1}`, title: brief, start: s });
      windows.push({ ls, start: s, end: s + seconds });
      s += seconds + dwell;
    });
    // A flow may stay longer after its last step than the look's rest, for what its own tracks play then (a card's panels popping out).
    const end = s - dwell + (f.rest ?? rest);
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
