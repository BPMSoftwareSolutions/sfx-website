// The learning infographic renderer (design draft, never shipped as is). A declared diagram
// (data/diagrams/<id>.json, contracts/diagram.draft.schema.json) is drawn as one SVG in the visual system of
// data/diagram-theme.json, which was measured from the reference image in diagrams/reference/. The spec carries
// content (groups, nodes, edges, notes, the flow) and, where fidelity needs it, pinned geometry; the theme carries every
// color, size and effect; text is laid out with Inter's recorded advance widths (data/diagram-font-metrics.json), so
// Node places it where a browser draws it.
//
// The flow animates: a glowing dot travels each edge of spec.flow in its direction, node to node, and each node (and
// its note) lights as the dot arrives. It is SMIL, so it runs in an inline SVG and in a standalone .svg file alike;
// prefers-reduced-motion hides it, and a page can hide it with a control (.dg-motion).
//
//   node designs/sidefx-learning-studio-enterprise-v04/scripts/diagram.mjs data/diagrams/<id>.json [--out <file.svg>] [--png <file.png>] [--static]
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const designDir = resolve(here, '..');

/** The theme and the font metrics every diagram draws with. */
export function loadKit() {
  return {
    theme: JSON.parse(readFileSync(join(designDir, 'data/diagram-theme.json'), 'utf8')),
    metrics: JSON.parse(readFileSync(join(designDir, 'data/diagram-font-metrics.json'), 'utf8')),
  };
}

/* ------------------------------------------------------------------ text */

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = (n) => String(Math.round(n * 100) / 100);

/** A run of text's advance width in px, from the recorded metrics. */
export function textWidth(metrics, text, size, weight = 400, italic = false, letterSpacing = 0) {
  const table = metrics.faces[`${weight}${italic ? 'i' : ''}`] ?? metrics.faces[String(weight)] ?? metrics.faces['400'];
  let units = 0;
  for (const ch of text) units += table[ch] ?? table.n ?? 560;
  return (units * size) / 1000 + letterSpacing * Math.max(0, [...text].length - 1);
}
const capOf = (metrics, size, weight) => ((metrics.capHeight[String(weight)] ?? 727) * size) / 1000;

/** A label as lines: as declared, or split at the space that balances two lines when it is long. */
function linesOf(metrics, node, size, weight) {
  if (node.lines) return node.lines;
  const words = node.label.split(' ');
  if (node.label.length <= 10 || words.length < 2) return [node.label];
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ');
    const b = words.slice(i).join(' ');
    const w = Math.max(textWidth(metrics, a, size, weight), textWidth(metrics, b, size, weight));
    if (!best || w < best.w) best = { lines: [a, b], w };
  }
  return best.lines;
}

/* ------------------------------------------------------------------ geometry */

const box = (b) => (Array.isArray(b) ? { x: b[0], y: b[1], w: b[2], h: b[3] } : b);
const cx = (b) => b.x + b.w / 2;
const cy = (b) => b.y + b.h / 2;

/** A polyline as a path with rounded corners (arcs of radius r, or less where segments are short). */
function roundedPath(points, r) {
  let d = `M${num(points[0][0])} ${num(points[0][1])}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i - 1];
    const [x, y] = points[i];
    const [nx, ny] = points[i + 1];
    const inLen = Math.hypot(x - px, y - py);
    const outLen = Math.hypot(nx - x, ny - y);
    const k = Math.min(r, inLen / 2, outLen / 2);
    const ax = x - ((x - px) / inLen) * k;
    const ay = y - ((y - py) / inLen) * k;
    const bx = x + ((nx - x) / outLen) * k;
    const by = y + ((ny - y) / outLen) * k;
    const sweep = (x - px) * (ny - y) - (y - py) * (nx - x) > 0 ? 1 : 0;
    d += ` L${num(ax)} ${num(ay)} A${num(k)} ${num(k)} 0 0 ${sweep} ${num(bx)} ${num(by)}`;
  }
  const last = points[points.length - 1];
  return d + ` L${num(last[0])} ${num(last[1])}`;
}

/** A rounded polyline's length: straight runs less what each corner cuts, plus its arcs. */
function pathLength(points, r) {
  let length = 0;
  for (let i = 1; i < points.length; i++) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  for (let i = 1; i < points.length - 1; i++) {
    const inLen = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    const outLen = Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]);
    const k = Math.min(r, inLen / 2, outLen / 2);
    length += -2 * k + (Math.PI * k) / 2;
  }
  return length;
}

/** Where a line from p leaves box b toward the side p faces. */
function anchor(b, toward) {
  const [x, y] = toward;
  if (y >= b.y && y <= b.y + b.h) return x >= cx(b) ? [b.x + b.w, y] : [b.x, y];
  return y >= cy(b) ? [x, b.y + b.h] : [x, b.y];
}

/* ------------------------------------------------------------------ layout */

/**
 * Positions every piece. Pinned geometry in the spec wins; anything unpinned follows the theme's rules, measured from
 * the reference: groups stack as tiers, the first against the left margin and the last against the right; a tier's
 * nodes sit in a row; a node's icon and text are one block centered in it; notes hang under their node; an edge between
 * neighbours is straight, and one between tiers runs out of its source, down the gutter, and into its target from above,
 * or from the left when the target's group label is in the way.
 */
export function layoutDiagram(spec, kit) {
  const { theme: T, metrics: M } = kit;
  const [W, H] = spec.size ?? T.canvas.size;
  const nodes = new Map(spec.nodes.map((n) => [n.id, { ...n, box: n.box ? box(n.box) : null }]));
  const groups = spec.groups.map((g) => ({ ...g, size: g.size ?? 'md', box: g.box ? box(g.box) : null }));
  for (const g of groups) for (const id of g.nodes) Object.assign(nodes.get(id), { group: g, size: g.size });

  // Lines and widths of every node's content.
  for (const n of nodes.values()) {
    const S = T.node.sizes[n.size];
    n.lines = linesOf(M, n, S.text, T.node.weight);
    n.textWidth = Math.max(...n.lines.map((l) => textWidth(M, l, S.text, T.node.weight)));
    n.contentWidth = inkOf(n.icon, S.iconSize).width + S.iconGap + n.textWidth;
  }

  // Tiers that are not pinned.
  let top = 227;
  groups.forEach((g, i) => {
    const S = T.node.sizes[g.size];
    const members = g.nodes.map((id) => nodes.get(id));
    if (!members.every((n) => n.box)) {
      const widths = members.map((n) => Math.max(S.minWidth, n.contentWidth + 2 * S.padX));
      const rowWidth = widths.reduce((a, b) => a + b, 0) + S.gap * (members.length - 1);
      const gw = g.box?.w ?? rowWidth + 2 * T.group.padSide[g.size];
      const gx = g.box?.x ?? (groups.length === 1 ? 44.5 : 44.5 + ((W - 34.5 - gw - 44.5) * i) / (groups.length - 1));
      const gy = g.box?.y ?? top;
      let x = gx + (gw - rowWidth) / 2;
      members.forEach((n, k) => {
        n.box = { x, y: gy + T.group.padTop[g.size], w: widths[k], h: S.height };
        x += widths[k] + S.gap;
      });
      if (!g.box) {
        const hasNotes = (spec.notes ?? []).some((note) => g.nodes.includes(note.node));
        const below = hasNotes ? T.note.offset + T.note.height + T.group.padBottom : g.caption ? T.group.captionGap + T.group.captionBottom : T.group.padBottom;
        g.box = { x: gx, y: gy, w: gw, h: T.group.padTop[g.size] + S.height + below };
      }
    }
    top = g.box.y + g.box.h + 65.5;
  });

  // Group labels and captions.
  for (const g of groups) {
    const L = T.groupLabel;
    const textW = textWidth(M, g.label, L.size, L.weight) + (g.detail ? textWidth(M, ` ${g.detail}`, L.detailSize, L.detailWeight) : 0);
    g.labelBox = g.labelBox ? box(g.labelBox) : { x: g.box.x + L.inset, y: g.box.y - L.height / 2 - 2, w: L.padLeft + inkOf(g.icon, L.iconSize).width + L.gap + textW + L.padRight, h: L.height };
    if (g.caption) g.captionAt = { x: cx(g.box), baseline: g.box.y + g.box.h - T.group.captionBottom };
  }

  // Notes.
  const notes = (spec.notes ?? []).map((note) => {
    const n = nodes.get(note.node);
    const N = T.note;
    const w = N.padLeft + N.iconSize + N.gap + textWidth(M, note.label, N.size, N.weight) + N.padRight;
    const b = note.box ? box(note.box) : { x: cx(n.box) - w / 2, y: n.box.y + n.box.h + N.offset, w, h: N.height };
    const lx = note.leaderX ?? cx(n.box);
    return { ...note, box: b, leader: { x: lx, y1: n.box.y + n.box.h + N.leader.gapTop, y2: b.y - N.leader.gapBottom } };
  });

  // Edges.
  const inset = T.edge.inset;
  const edges = spec.edges.map((e) => {
    const a = nodes.get(e.from).box;
    const b = nodes.get(e.to).box;
    let points;
    if (e.via?.length) {
      const first = e.via[0];
      const last = e.via[e.via.length - 1];
      points = [anchor(a, first), ...e.via, anchor(b, last)];
    } else if (nodes.get(e.from).group === nodes.get(e.to).group) {
      const y = (cy(a) + cy(b)) / 2;
      points = b.x >= a.x + a.w ? [[a.x + a.w, y], [b.x, y]] : [[a.x, y], [b.x + b.w, y]];
    } else {
      // Between tiers: out of the source's right side, down the gutter, then into the target.
      const gutter = Math.max(a.x + a.w + 97, nodes.get(e.from).group.box.x + nodes.get(e.from).group.box.w + 70);
      const tg = nodes.get(e.to).group;
      const channel = (nodes.get(e.from).group.box.y + nodes.get(e.from).group.box.h + tg.labelBox.y) / 2;
      const entryX = cx(b);
      const blocked = entryX >= tg.labelBox.x - 20 && entryX <= tg.labelBox.x + tg.labelBox.w + 20;
      points = blocked
        ? [[a.x + a.w, cy(a)], [gutter, cy(a)], [gutter, channel], [tg.box.x - 24.5, channel], [tg.box.x - 24.5, cy(b)], [b.x, cy(b)]]
        : [[a.x + a.w, cy(a)], [gutter, cy(a)], [gutter, b.y]];
      if (!blocked && Math.abs(entryX - gutter) > 1) points = [[a.x + a.w, cy(a)], [gutter, cy(a)], [gutter, channel], [entryX, channel], [entryX, b.y]];
    }
    // Leave a small gap at the source's border and stop the arrow's tip just short of the target's.
    const [p0, p1] = points;
    const d0 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    points[0] = [p0[0] + ((p1[0] - p0[0]) / d0) * inset, p0[1] + ((p1[1] - p0[1]) / d0) * inset];
    const q1 = points[points.length - 2];
    const q0 = points[points.length - 1];
    const d1 = Math.hypot(q0[0] - q1[0], q0[1] - q1[1]);
    const tip = [q0[0] - ((q0[0] - q1[0]) / d1) * inset, q0[1] - ((q0[1] - q1[1]) / d1) * inset];
    const dir = [(q0[0] - q1[0]) / d1, (q0[1] - q1[1]) / d1];
    const lineEnd = [tip[0] - dir[0] * (T.edge.head.length - T.edge.head.notch - 0.5), tip[1] - dir[1] * (T.edge.head.length - T.edge.head.notch - 0.5)];
    const line = [...points.slice(0, -1), lineEnd];
    const motion = [...points.slice(0, -1), tip];

    let label = null;
    if (e.label) {
      const LB = T.edgeLabel;
      const w = LB.padLeft + LB.iconSize + LB.gap + textWidth(M, e.label.text, LB.size, LB.weight) + LB.padRight;
      // The label sits beside the first vertical run, its leader meeting that run a little below the label's middle.
      const run = line.findIndex((p, i) => i > 0 && Math.abs(p[0] - line[i - 1][0]) < 0.5 && Math.abs(p[1] - line[i - 1][1]) > 40);
      const runX = run > 0 ? line[run][0] : line[0][0];
      const runTop = run > 0 ? Math.min(line[run][1], line[run - 1][1]) : line[0][1];
      const lb = e.label.box ? box(e.label.box) : { x: runX + 42, y: runTop + 50, w, h: LB.height };
      const junction = e.label.junction ?? [runX, cy(lb) + 19.5];
      label = { ...e.label, box: lb, junction, cap: [lb.x, cy(lb)] };
    }
    return { ...e, line, motion, tip, dir, label };
  });

  return { id: spec.id, W, H, spec, title: spec.title, subtitle: spec.subtitle, icon: spec.icon, groups, nodes, notes, edges, flow: spec.flow ?? spec.edges.map((e) => e.id) };
}

/* ------------------------------------------------------------------ icons (24-unit line glyphs, the reference's style) */

const ICONS = {
  user: '<circle cx="12" cy="6.9" r="4.9"/><path d="M2.6 21.3c0-4.7 4.2-7.5 9.4-7.5s9.4 2.8 9.4 7.5c0 .6-.4 1-1 1H3.6c-.6 0-1-.4-1-1z"/>',
  'shield-lock': '<path d="M12 1.4c2.6 1.6 5.6 2.5 8.6 2.8v7.1c0 5.5-3.6 9.9-8.6 11.5-5-1.6-8.6-6-8.6-11.5V4.2C6.4 3.9 9.4 3 12 1.4z"/><path d="M9.6 11.9v-1.6a2.4 2.4 0 0 1 4.8 0v1.6"/><rect x="8.1" y="11.9" width="7.8" height="6.2" rx="1.2" class="dg-fill"/><path d="M12 14.2v1.6" class="dg-cut"/>',
  browser: '<rect x="-0.6" y="1.5" width="25.2" height="21" rx="3.1"/><path d="M-0.6 7.1h25.2"/><circle cx="3.3" cy="4.3" r="1.05" class="dg-dot"/><circle cx="6.3" cy="4.3" r="1.05" class="dg-dot"/><circle cx="9.3" cy="4.3" r="1.05" class="dg-dot"/>',
  nodes: '<circle cx="12" cy="4.6" r="3.4"/><circle cx="3.9" cy="19.2" r="3.4"/><circle cx="20.1" cy="19.2" r="3.4"/><path d="M10.4 7.6L5.6 16.2M13.6 7.6l4.8 8.6"/>',
  cube: '<path d="M12 1.2l9.9 5.6v10.4L12 22.8l-9.9-5.6V6.8z"/><path d="M2.1 6.8L12 12.3l9.9-5.5M12 12.3v10.5"/>',
  database: '<ellipse cx="12" cy="4.6" rx="10.2" ry="3.4"/><path d="M1.8 4.6v14.6c0 1.9 4.6 3.4 10.2 3.4s10.2-1.5 10.2-3.4V4.6"/><path d="M1.8 10.1c0 1.9 4.6 3.4 10.2 3.4s10.2-1.5 10.2-3.4M1.8 14.8c0 1.9 4.6 3.4 10.2 3.4s10.2-1.5 10.2-3.4"/>',
  lock: '<path d="M6.7 10.2V7a5.3 5.3 0 0 1 10.6 0v3.2"/><rect x="3.4" y="10.2" width="17.2" height="12.2" rx="2.5"/><circle cx="12" cy="16.3" r="1.3" class="dg-dot"/>',
  layers: '<path d="M12 2.2l9.8 5.1L12 12.4 2.2 7.3z"/><path d="M2.2 12l9.8 5.1 9.8-5.1M2.2 16.6l9.8 5.1 9.8-5.1"/>',
  'shield-check': '<path d="M12 1.4c2.6 1.6 5.6 2.5 8.6 2.8v7.1c0 5.5-3.6 9.9-8.6 11.5-5-1.6-8.6-6-8.6-11.5V4.2C6.4 3.9 9.4 3 12 1.4z"/><path d="M8.1 12.3l2.8 2.8 5.1-5.3"/>',
  key: '<path d="M15.3 1.3a7.2 7.2 0 1 1-3.1 13.7l-1.8 1.8H8v2.6H5.4V22H2.8l-.9-.9v-3.2l8-8a7.2 7.2 0 0 1 5.4-8.6z"/><circle cx="17.1" cy="6.6" r="1.5" class="dg-dot"/>',
  bolt: '<path d="M14.3 1.1L4.5 13.9h7l-1.9 9 9.9-13.4h-7.1z" class="dg-solid"/>',
  cloud: '<path d="M7 19.6h10.6a4.6 4.6 0 0 0 .6-9.1 6.3 6.3 0 0 0-12.2 1.6A3.8 3.8 0 0 0 7 19.6z"/>',
  server: '<rect x="2.5" y="2.8" width="19" height="8" rx="2"/><rect x="2.5" y="13.2" width="19" height="8" rx="2"/><path d="M6.5 6.8h.01M6.5 17.2h.01"/>',
  file: '<path d="M14.2 1.8H6.4a2 2 0 0 0-2 2v16.4a2 2 0 0 0 2 2h11.2a2 2 0 0 0 2-2V7.2z"/><path d="M14.2 1.8v5.4h5.4"/>',
  gear: '<circle cx="12" cy="12" r="3.4"/><path d="M12 1.8v3M12 19.2v3M22.2 12h-3M4.8 12h-3M19.2 4.8l-2.1 2.1M6.9 17.1l-2.1 2.1M19.2 19.2l-2.1-2.1M6.9 6.9L4.8 4.8"/>',
  clock: '<circle cx="12" cy="12" r="9.6"/><path d="M12 6.6V12l3.6 2.2"/>',
};

const INK = {
  user: [1.8, 22.2], 'shield-lock': [2.6, 21.4], browser: [-1.4, 25.4], nodes: [-0.3, 24.3], cube: [1.3, 22.7], database: [1, 23],
  lock: [2.6, 21.4], layers: [1.4, 22.6], 'shield-check': [2.6, 21.4], key: [1.1, 23.2], bolt: [4.5, 19.3],
  cloud: [1.5, 23.2], server: [1.7, 22.3], file: [3.6, 20.4], gear: [1, 23], clock: [1.6, 22.4],
};
/** A glyph's ink at a size: where it starts in its box and how wide it is. */
export const inkOf = (name, size) => { const [l, r] = INK[name] ?? [0, 24]; return { left: (l * size) / 24, width: ((r - l) * size) / 24 }; };

/** The header's stacked plates (the reference's title glyph), lowest first, in a 60-unit box. */
function plates(id) {
  const one = (cy, face, side, rim) => {
    const top = `M30 ${cy - 12.4}L56 ${cy}L30 ${cy + 12.4}L4 ${cy}Z`;
    const thick = `M4 ${cy}L30 ${cy + 12.4}L56 ${cy}L56 ${cy + 3.6}L30 ${cy + 16}L4 ${cy + 3.6}Z`;
    return `<path d="${thick}" fill="${side}" stroke="${side}" stroke-width="2.4" stroke-linejoin="round"/>`
      + `<path d="${top}" fill="url(#${face})" stroke="url(#${face})" stroke-width="2.6" stroke-linejoin="round"/>`
      + `<path d="M5.4 ${cy - 0.6}L29.3 ${cy - 12}" stroke="${rim}" stroke-width="1.2" stroke-linecap="round" opacity=".9"/>`;
  };
  return one(44.4, `${id}-plate3`, '#3b2ba3', '#9a8bff') + one(29.4, `${id}-plate2`, '#2b42bd', '#7d9dff') + one(14.4, `${id}-plate1`, '#2f5bd2', '#cfe6ff');
}

function icon(name, x, y, size, color, theme, extra = '', stroke = theme.icons.stroke) {
  const s = size / 24;
  const width = stroke;
  const body = (ICONS[name] ?? ICONS.file)
    .replaceAll('class="dg-fill"', `fill="${color}" stroke="none"`)
    .replaceAll('class="dg-cut"', `stroke="#0f1a2f" stroke-width="1.6"`)
    .replaceAll('class="dg-dot"', `fill="${color}" stroke="none"`)
    .replaceAll('class="dg-solid"', `fill="${extra || color}" stroke="none"`);
  return `<g transform="translate(${num(x)} ${num(y)}) scale(${num(s)})" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
}

/* ------------------------------------------------------------------ drawing */

/** The diagram as one SVG document: static, then the flow's motion on top unless options.static. */
export function renderDiagram(spec, kit, options = {}) {
  const { theme: T, metrics: M } = kit;
  const L = layoutDiagram(spec, kit);
  const id = options.idPrefix ?? `dg-${spec.id}`;
  const F = T.font.family;
  const parts = [];
  const defs = [];
  const grad = (gid, stops, x2 = 0, y2 = 1) => `<linearGradient id="${gid}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map((c, i) => `<stop offset="${num(i / (stops.length - 1))}" stop-color="${c}"/>`).join('')}</linearGradient>`;

  // Background: the reference's vertical fall-off and its faint, non-square grid.
  defs.push(grad(`${id}-bg`, T.canvas.background));
  const G = T.canvas.grid;
  let grid = '';
  for (let x = G.x0; x < L.W; x += G.dx) grid += `M${num(x)} 0V${L.H}`;
  for (let y = G.y0; y < L.H; y += G.dy) grid += `M0 ${num(y)}H${L.W}`;
  parts.push(`<rect width="${L.W}" height="${L.H}" fill="url(#${id}-bg)"/><path d="${grid}" stroke="${G.color}" stroke-opacity="${G.opacity}" stroke-width="${G.width}" fill="none"/>`);

  // Filters: soft blur for shadows and glows.
  defs.push(`<filter id="${id}-blur3" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${T.node.shadow.blur}"/></filter>`);
  defs.push(`<filter id="${id}-blur9" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="${T.node.glow.blur}"/></filter>`);
  defs.push(`<filter id="${id}-edgeglow" x="-10%" y="-10%" width="120%" height="120%" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="${T.edge.glow.blur}"/></filter>`);
  defs.push(`<filter id="${id}-pulse" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="${T.motion.pulse.blur}"/></filter>`);

  // Header: the stacked plates, a divider, the title and the spaced subtitle.
  const Hd = T.header;
  defs.push(grad(`${id}-plate1`, ['#78b0ff', '#4a86f7', '#3b6cf0'], 1, 1), grad(`${id}-plate2`, ['#5d84f6', '#4466e6', '#3653d6'], 1, 1), grad(`${id}-plate3`, ['#7466f0', '#5a4bdb', '#4a3cc6'], 1, 1));
  parts.push(`<g transform="translate(${Hd.icon.x} ${Hd.icon.y}) scale(${num(Hd.icon.size / 60)})">${plates(id)}</g>`);
  parts.push(`<path d="M${Hd.divider.x} ${Hd.divider.y1}V${Hd.divider.y2}" stroke="${Hd.divider.color}" stroke-width="${Hd.divider.width}"/>`);
  parts.push(`<text x="${Hd.title.x}" y="${Hd.title.baseline}" font-size="${Hd.title.size}" font-weight="${Hd.title.weight}" fill="${Hd.title.color}">${esc(L.title)}</text>`);
  if (L.subtitle?.length) {
    // Tracked words with a centered dot between them, each placed: the reference spaces its dots wider than its words.
    const St = Hd.subtitle;
    let x = St.x;
    const runs = [];
    L.subtitle.forEach((item, i) => {
      const word = item.toUpperCase();
      runs.push(`<tspan x="${num(x)}">${esc(word)}</tspan>`);
      x += textWidth(M, word, St.size, St.weight, false, St.letterSpacing) + St.letterSpacing;
      if (i < L.subtitle.length - 1) {
        x += St.separatorGap;
        runs.push(`<tspan x="${num(x)}">·</tspan>`);
        x += textWidth(M, '·', St.size, St.weight) + St.separatorGap;
      }
    });
    parts.push(`<text y="${St.baseline}" font-size="${St.size}" font-weight="${St.weight}" fill="${St.color}" letter-spacing="${St.letterSpacing}">${runs.join('')}</text>`);
  }

  // Pill gradients.
  const GL = T.groupLabel;
  const EL = T.edgeLabel;
  const N = T.note;
  defs.push(grad(`${id}-gl-fill`, GL.fill), grad(`${id}-gl-stroke`, GL.stroke), grad(`${id}-el-fill`, EL.fill), grad(`${id}-el-stroke`, EL.stroke), grad(`${id}-note-fill`, N.fill), grad(`${id}-note-stroke`, N.stroke), grad(`${id}-bolt`, EL.icon));
  for (const [tone, t] of Object.entries(T.node.tones)) {
    defs.push(grad(`${id}-${tone}-fill`, t.fill), `<linearGradient id="${id}-${tone}-stroke" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.stroke[0]}"/><stop offset=".14" stop-color="${t.stroke[1]}"/><stop offset=".55" stop-color="${t.stroke[2]}"/><stop offset="1" stop-color="${t.stroke[3]}"/></linearGradient>`);
    defs.push(`<radialGradient id="${id}-${tone}-inner" cx=".1" cy="0" r=".95" gradientTransform="translate(.1 0) scale(.75 1) translate(-.1 0)"><stop offset="0" stop-color="${t.inner}" stop-opacity=".55"/><stop offset=".45" stop-color="${t.inner}" stop-opacity=".12"/><stop offset="1" stop-color="${t.inner}" stop-opacity="0"/></radialGradient>`);
  }

  // Groups: a dashed outline, the label pill over its top edge, the caption.
  for (const g of L.groups) {
    const b = g.box;
    parts.push(`<rect x="${num(b.x)}" y="${num(b.y)}" width="${num(b.w)}" height="${num(b.h)}" rx="${T.group.radius}" fill="none" stroke="${T.group.stroke}" stroke-width="${T.group.width}" stroke-dasharray="${T.group.dash.join(' ')}"/>`);
  }

  // Edges under the cards: a soft glow, the line, the arrowhead.
  const head = (e) => {
    const [tx, ty] = e.tip;
    const [dx, dy] = e.dir;
    const { length: hl, width: hw, notch } = T.edge.head;
    const bx = tx - dx * hl;
    const by = ty - dy * hl;
    const nx = -dy;
    const ny = dx;
    return `M${num(tx)} ${num(ty)}L${num(bx + nx * hw / 2)} ${num(by + ny * hw / 2)}L${num(tx - dx * (hl - notch))} ${num(ty - dy * (hl - notch))}L${num(bx - nx * hw / 2)} ${num(by - ny * hw / 2)}Z`;
  };
  for (const e of L.edges) {
    const d = roundedPath(e.line, T.edge.radius);
    parts.push(`<path d="${d}" fill="none" stroke="${T.edge.glow.color}" stroke-width="${T.edge.glow.width}" stroke-opacity="${T.edge.glow.opacity}" stroke-linecap="round" stroke-linejoin="round" filter="url(#${id}-edgeglow)"/>`);
    parts.push(`<path id="${id}-edge-${e.id}" d="${d}" fill="none" stroke="${T.edge.color}" stroke-width="${T.edge.width}" stroke-linecap="round" stroke-linejoin="round"/>`);
    parts.push(`<path d="${head(e)}" fill="${T.edge.color}" stroke="${T.edge.color}" stroke-width="1" stroke-linejoin="round"/>`);
    // The motion runs to the arrow's tip.
    defs.push(`<path id="${id}-route-${e.id}" d="${roundedPath(e.motion, T.edge.radius)}"/>`);
  }

  // Nodes: a dark halo, a faint glow in the tone, the card with its inner light, the icon and the label.
  const nodeShape = (b, extra = '') => `<rect x="${num(b.x)}" y="${num(b.y)}" width="${num(b.w)}" height="${num(b.h)}" rx="${T.node.radius}" ${extra}/>`;
  for (const n of L.nodes.values()) {
    const b = n.box;
    const tone = T.node.tones[n.tone ?? (n.group.size === 'lg' ? 'cyan' : 'blue')] ? (n.tone ?? (n.group.size === 'lg' ? 'cyan' : 'blue')) : 'blue';
    const t = T.node.tones[tone];
    const S = T.node.sizes[n.size];
    parts.push(nodeShape({ x: b.x - 1.5, y: b.y - 0.5, w: b.w + 3, h: b.h + 3 }, `fill="${T.node.shadow.color}" opacity="${T.node.shadow.opacity}" filter="url(#${id}-blur3)"`));
    parts.push(nodeShape(b, `fill="none" stroke="${t.glow}" stroke-width="6" opacity="${T.node.glow.opacity}" filter="url(#${id}-blur9)"`));
    parts.push(nodeShape(b, `fill="url(#${id}-${tone}-fill)"`));
    parts.push(nodeShape(b, `fill="url(#${id}-${tone}-inner)"`));
    parts.push(nodeShape({ x: b.x + 0.5, y: b.y + 0.5, w: b.w - 1, h: b.h - 1 }, `fill="none" stroke="url(#${id}-${tone}-stroke)" stroke-width="${T.node.strokeWidth}"`));
    // Content: the icon and the text as one block, centered in the card (a pinned nudge moves the block).
    const [ndx, ndy] = n.nudge ?? [0, 0];
    const left = cx(b) - n.contentWidth / 2 + ndx;
    const middle = cy(b) + ndy;
    const ink = inkOf(n.icon, S.iconSize);
    parts.push(icon(n.icon, left - ink.left, middle - S.iconSize / 2, S.iconSize, t.icon, T, '', S.iconStroke ?? T.icons.stroke));
    const cap = capOf(M, S.text, T.node.weight);
    const first = middle - ((n.lines.length - 1) * S.lineHeight) / 2 + cap / 2 - (n.lines.length > 1 ? T.node.twoLineLift : 0);
    n.lines.forEach((line, i) => parts.push(`<text x="${num(left + ink.width + S.iconGap)}" y="${num(first + i * S.lineHeight)}" font-size="${S.text}" font-weight="${T.node.weight}" fill="${T.node.color}">${esc(line)}</text>`));
    n.tone = tone;
  }

  // Group labels over the dashed outline, and captions.
  for (const g of L.groups) {
    const b = g.labelBox;
    parts.push(`<rect x="${num(b.x)}" y="${num(b.y)}" width="${num(b.w)}" height="${num(b.h)}" rx="${GL.radius}" fill="url(#${id}-gl-fill)" stroke="url(#${id}-gl-stroke)" stroke-width="${GL.strokeWidth}"/>`);
    const gInk = inkOf(g.icon, GL.iconSize);
    const ix = b.x + GL.padLeft + (g.labelNudge?.[0] ?? 0);
    parts.push(icon(g.icon, ix - gInk.left, cy(b) - GL.iconSize / 2, GL.iconSize, GL.icon, T));
    const tx = ix + gInk.width + GL.gap;
    const base = cy(b) + capOf(M, GL.size, GL.weight) / 2;
    parts.push(`<text x="${num(tx)}" y="${num(base)}" fill="${GL.color}"><tspan font-size="${GL.size}" font-weight="${GL.weight}">${esc(g.label)}</tspan>${g.detail ? `<tspan font-size="${GL.detailSize}" font-weight="${GL.detailWeight}" fill="${GL.detailColor}"> ${esc(g.detail)}</tspan>` : ''}</text>`);
    if (g.captionAt) {
      const C = T.caption;
      parts.push(`<text x="${num(g.captionAt.x)}" y="${num(g.captionAt.baseline)}" text-anchor="middle" font-size="${C.size}" font-weight="${C.weight}" font-style="${C.style}" fill="${C.color}">${esc(g.caption)}</text>`);
    }
  }

  // Notes under their nodes: a dashed leader and a pill.
  for (const note of L.notes) {
    const b = note.box;
    const Ld = N.leader;
    parts.push(`<path d="M${num(note.leader.x)} ${num(note.leader.y1)}V${num(note.leader.y2)}" stroke="${Ld.color}" stroke-width="${Ld.width}" stroke-dasharray="${Ld.dash.join(' ')}"/>`);
    parts.push(`<rect x="${num(b.x)}" y="${num(b.y)}" width="${num(b.w)}" height="${num(b.h)}" rx="${N.radius}" fill="url(#${id}-note-fill)" stroke="url(#${id}-note-stroke)" stroke-width="${N.strokeWidth}"/>`);
    const nInk = inkOf(note.icon, N.iconSize);
    const content = nInk.width + N.gap + textWidth(M, note.label, N.size, N.weight);
    const ix = cx(b) - content / 2 + (note.nudge?.[0] ?? 0);
    parts.push(icon(note.icon, ix - nInk.left, cy(b) - N.iconSize / 2, N.iconSize, N.icon, T));
    parts.push(`<text x="${num(ix + nInk.width + N.gap)}" y="${num(cy(b) + capOf(M, N.size, N.weight) / 2)}" font-size="${N.size}" font-weight="${N.weight}" fill="${N.color}">${esc(note.label)}</text>`);
  }

  // Edge labels: a junction on the line, a dashed leader, a rounded pill.
  for (const e of L.edges.filter((x) => x.label)) {
    const { box: b, junction: [jx, jy], cap: [kx, ky] } = e.label;
    const Ld = EL.leader;
    parts.push(`<path d="M${num(jx)} ${num(jy)}L${num(kx)} ${num(ky)}" stroke="${Ld.color}" stroke-width="${Ld.width}" stroke-dasharray="${Ld.dash.join(' ')}" stroke-linecap="round"/>`);
    parts.push(`<circle cx="${num(jx)}" cy="${num(jy)}" r="${EL.junction.radius}" fill="${EL.junction.fill}"/>`);
    parts.push(`<rect x="${num(b.x)}" y="${num(b.y)}" width="${num(b.w)}" height="${num(b.h)}" rx="${num(b.h / 2)}" fill="url(#${id}-el-fill)" stroke="url(#${id}-el-stroke)" stroke-width="${EL.strokeWidth}"/>`);
    parts.push(`<circle cx="${num(kx)}" cy="${num(ky)}" r="${EL.cap.radius}" fill="${EL.leader.color}"/>`);
    const lInk = inkOf(e.label.icon ?? 'bolt', EL.iconSize);
    const content = lInk.width + EL.gap + textWidth(M, e.label.text, EL.size, EL.weight);
    const ix = cx(b) - content / 2;
    parts.push(icon(e.label.icon ?? 'bolt', ix - lInk.left, cy(b) - EL.iconSize / 2, EL.iconSize, EL.icon[1], T, `url(#${id}-bolt)`));
    parts.push(`<text x="${num(ix + lInk.width + EL.gap)}" y="${num(cy(b) + capOf(M, EL.size, EL.weight) / 2)}" font-size="${EL.size}" font-weight="${EL.weight}" fill="${EL.color}">${esc(e.label.text)}</text>`);
  }

  // The flow: a dot that travels each edge in order, and the nodes and notes it reaches light up.
  let motion = '';
  if (!options.static) motion = flowMotion(L, kit, id);

  const description = spec.description ?? describe(L);
  const css = `text{font-family:${F};font-kerning:normal;text-rendering:geometricPrecision}@media (prefers-reduced-motion:reduce){.dg-motion{display:none}}`;
  const font = options.standalone ? `@import url('${T.font.stylesheet}');` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L.W} ${L.H}" width="${L.W}" height="${L.H}" role="img" aria-labelledby="${id}-title ${id}-desc" class="dg" data-diagram="${esc(spec.id)}">`
    + `<title id="${id}-title">${esc(spec.title)}</title><desc id="${id}-desc">${esc(description)}</desc>`
    + `<style>${font}${css}</style><defs>${defs.join('')}</defs>${parts.join('')}${motion}</svg>`;
}

/** The SMIL timeline: one period; each edge's dot moves in its window, each arrival lights its node and note. */
function flowMotion(L, kit, id) {
  const { theme: T } = kit;
  const Mo = T.motion;
  const edges = L.flow.map((eid) => L.edges.find((e) => e.id === eid)).filter(Boolean);
  if (!edges.length) return '';
  const windows = [];
  let t = 0.3;
  for (const e of edges) {
    const duration = Math.max(0.55, pathLength(e.motion, T.edge.radius) / Mo.speed);
    windows.push({ e, start: t, end: t + duration });
    t += duration + Mo.dwell;
  }
  const period = t - Mo.dwell + Mo.rest;
  const f = (s) => Math.min(1, Math.max(0, s / period));
  const keys = (...xs) => {
    const out = [];
    for (const x of xs) out.push(out.length ? Math.max(x, out[out.length - 1] + 0.0005) : x);
    return out.map((x) => num(Math.min(1, x) * 10000) / 10000).join(';');
  };
  const dur = `${num(period)}s`;
  const D = Mo.dot;
  let out = `<defs><radialGradient id="${id}-halo"><stop offset="0" stop-color="${D.color}" stop-opacity=".9"/><stop offset=".35" stop-color="${D.color}" stop-opacity=".35"/><stop offset="1" stop-color="${D.color}" stop-opacity="0"/></radialGradient></defs><g class="dg-motion" aria-hidden="true">`;

  // Pulses: the first node as the dot sets out, then every node and note as it arrives.
  const pulse = (b, rx, at, extra = 0) => {
    const a = f(at - 0.05);
    const p = f(at + 0.12);
    const z = f(at + Mo.dwell + 0.55 + extra);
    return `<rect x="${num(b.x)}" y="${num(b.y)}" width="${num(b.w)}" height="${num(b.h)}" rx="${num(rx)}" fill="none" stroke="${Mo.pulse.color}" stroke-width="${Mo.pulse.width}" opacity="0" filter="url(#${id}-pulse)"><animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" calcMode="linear" values="0;0;.95;0;0" keyTimes="${keys(0, a, p, z, 1)}"/></rect>`;
  };
  const first = L.nodes.get(edges[0].e?.from ?? edges[0].from);
  out += pulse(first.box, T.node.radius, windows[0].start - 0.15);
  for (const w of windows) {
    const target = L.nodes.get(w.e.to);
    out += pulse(target.box, T.node.radius, w.end);
    for (const note of L.notes.filter((x) => x.node === w.e.to)) out += pulse(note.box, T.note.radius, w.end + 0.15, 0.2);
    if (w.e.label) out += pulse(w.e.label.box, w.e.label.box.h / 2, (w.start + w.end) / 2 - 0.2, 0.3);
  }

  // Dots: a halo and a bright core on each edge's route, with a short trail behind.
  for (const w of windows) {
    for (let k = D.trail; k >= 0; k--) {
      const lag = k * 0.055;
      const s = w.start + lag;
      const e2 = w.end + lag;
      const r = k ? D.radius * (1 - k * 0.28) : D.radius;
      const op = k ? 0.55 - k * 0.18 : 1;
      const timing = `dur="${dur}" repeatCount="indefinite" calcMode="linear"`;
      const move = `<animateMotion ${timing} keyPoints="0;0;1;1" keyTimes="${keys(0, f(s), f(e2), 1)}"><mpath href="#${id}-route-${w.e.id}"/></animateMotion>`;
      const show = `<animate attributeName="opacity" ${timing} values="0;0;${op};${op};0;0" keyTimes="${keys(0, f(s), f(s + 0.06), f(e2 - 0.04), f(e2 + 0.02), 1)}"/>`;
      out += `<g opacity="0">${k ? '' : `<circle r="${D.halo}" fill="url(#${id}-halo)"/>`}<circle r="${num(r)}" fill="${k ? D.color : D.core}"/>${move}${show}</g>`;
    }
  }
  return out + '</g>';
}

/** The diagram in words, for its <desc> and a page's text version. */
export function describe(L) {
  const name = (id) => L.nodes.get(id).label;
  const steps = L.flow.map((eid) => L.edges.find((e) => e.id === eid)).filter(Boolean)
    .map((e) => `${name(e.from)} to ${name(e.to)}${e.label ? ` (${e.label.text})` : ''}`);
  const groups = L.groups.map((g) => `${g.label}${g.detail ? ` ${g.detail}` : ''}: ${g.nodes.map(name).join(', ')}.`);
  const notes = L.notes.map((n) => `${name(n.node)}: ${n.label}.`);
  return [...groups, `Flow: ${steps.join('; ')}.`, ...notes].join(' ');
}

/** The diagram's flow as ordered steps, for a page's text version. */
export function steps(spec, kit) {
  const L = layoutDiagram(spec, kit);
  const name = (id) => L.nodes.get(id).label;
  return {
    groups: L.groups.map((g) => ({ label: g.label, detail: g.detail ?? null, nodes: g.nodes.map(name), caption: g.caption ?? null })),
    flow: L.flow.map((eid) => L.edges.find((e) => e.id === eid)).filter(Boolean).map((e) => ({ from: name(e.from), to: name(e.to), label: e.label?.text ?? null })),
    notes: L.notes.map((n) => ({ node: name(n.node), label: n.label })),
  };
}

/* ------------------------------------------------------------------ CLI: export a diagram as SVG and PNG */

async function main() {
  const args = process.argv.slice(2);
  const specPath = resolve(designDir, args[0]);
  const spec = JSON.parse(readFileSync(specPath, 'utf8'));
  const kit = loadKit();
  const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
  const out = resolve(designDir, opt('--out') ?? `preview/diagrams/${spec.id}.svg`);
  const svg = renderDiagram(spec, kit, { standalone: true, static: args.includes('--static') });
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, `<?xml version="1.0" encoding="UTF-8"?>\n${svg}\n`);
  console.log(out);
  const png = opt('--png');
  if (png !== null || args.includes('--png')) {
    const target = resolve(designDir, png && !png.startsWith('--') ? png : out.replace(/\.svg$/, '.png'));
    const dir = mkdtempSync(join(tmpdir(), 'lx-dg-'));
    const page = join(dir, 'frame.html');
    const still = renderDiagram(spec, kit, { static: true });
    writeFileSync(page, `<!doctype html><meta charset=utf-8><link rel=stylesheet href="${kit.theme.font.stylesheet}"><style>html,body{margin:0;background:#0b101a}svg{display:block}</style>${still}`);
    execFileSync('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${join(dir, 'p')}`, '--virtual-time-budget=6000', `--window-size=${spec.size?.[0] ?? 1672},${spec.size?.[1] ?? 941}`, `--screenshot=${target}`, pathToFileURL(page).href], { stdio: 'ignore' });
    rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
    console.log(target);
  }
  // Frames of the motion: Chrome's virtual clock stopped at each time (ms), at half size.
  const frames = opt('--frames');
  if (frames) {
    const dir = mkdtempSync(join(tmpdir(), 'lx-dg-'));
    const page = join(dir, 'frames.html');
    const [w, h] = spec.size ?? kit.theme.canvas.size;
    writeFileSync(page, `<!doctype html><meta charset=utf-8><link rel=stylesheet href="${kit.theme.font.stylesheet}"><style>html,body{margin:0;background:#0b101a}svg{display:block;width:${w / 2}px;height:auto}</style>${renderDiagram(spec, kit)}`);
    for (const t of frames.split(',').map(Number)) {
      const target = resolve(designDir, `preview/diagrams/frame-${t}.png`);
      execFileSync('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${join(dir, 'p' + t)}`, `--virtual-time-budget=${t}`, `--window-size=${w / 2},${Math.round(h / 2)}`, `--screenshot=${target}`, pathToFileURL(page).href], { stdio: 'ignore' });
      console.log(target);
    }
    rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
