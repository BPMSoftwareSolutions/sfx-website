// The learning infographic renderer (design draft, never shipped as is). A declared diagram
// (data/diagrams/<id>.json, contracts/diagram.draft.schema.json) is drawn as one SVG in the visual system of
// data/diagram-theme.json, which was measured from the reference image in diagrams/reference/. The spec carries
// content (groups, nodes on a grid, edges, notes, the flows) and, only where fidelity to a reference needs it, pinned
// geometry; the theme carries every color, size and effect; text is laid out with Inter's recorded advance widths
// (data/diagram-font-metrics.json), so Node places it where a browser draws it. DIAGRAMS.md is the standard.
//
// The flows animate: for each named path (spec.flows, or the one spec.flow) a glowing dot travels its edges in order,
// node to node, and each node (and its note) lights as the dot arrives. With several flows every part says which it lies
// on (data-on), so a page can show one flow and dim the rest (scripts/diagram-reveal.css). It is SMIL, so it runs in an
// inline SVG and in a standalone .svg file alike; prefers-reduced-motion hides it, and a page can hide it (.dg-motion).
//
//   node scripts/diagram.mjs data/diagrams/<id>.json [--out <file.svg>] [--png <file.png>] [--static] [--frames <ms,ms>]
//   node scripts/diagram.mjs --check                          lint every diagram in data/diagrams/
//   node scripts/diagram.mjs --lint <spec.json...>            lint the named diagrams
//   node scripts/diagram.mjs --sheet <out.png> <spec.json...> a contact sheet: each diagram drawn still, with its lint result
//   node scripts/diagram.mjs --format <spec.json...>          rewrite specs in the one layout specs are kept in
//
// Paths are relative to the design folder (designs/sidefx-learning-studio-enterprise-v04).
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

/** A group label pill's width: its icon's ink, the gap, the bold label and its regular detail. */
function labelWidth(T, M, g) {
  const L = T.groupLabel;
  const textW = textWidth(M, g.label, L.size, L.weight) + (g.detail ? textWidth(M, ` ${g.detail}`, L.detailSize, L.detailWeight) : 0);
  return L.padLeft + inkOf(g.icon, L.iconSize).width + L.gap + textW + L.padRight;
}

/** Each node's lines, text width and content width (icon, gap, text) at its size. */
function measure(nodes, T, M) {
  for (const n of nodes.values()) {
    const S = T.node.sizes[n.size];
    n.lines = linesOf(M, n, S.text, T.node.weight);
    n.textWidth = Math.max(...n.lines.map((l) => textWidth(M, l, S.text, T.node.weight)));
    n.contentWidth = inkOf(n.icon, S.iconSize).width + S.iconGap + n.textWidth;
  }
}

/** Notes hang under their node, centered, on a dashed leader. */
function placeNotes(spec, nodes, T, M) {
  return (spec.notes ?? []).map((note) => {
    const n = nodes.get(note.node);
    const N = T.note;
    const w = N.padLeft + inkOf(note.icon, N.iconSize).width + N.gap + textWidth(M, note.label, N.size, N.weight) + N.padRight;
    const b = note.box ? box(note.box) : { x: cx(n.box) - w / 2, y: n.box.y + n.box.h + N.offset, w, h: N.height };
    const lx = note.leaderX ?? cx(n.box);
    return { ...note, box: b, leader: { x: lx, y1: n.box.y + n.box.h + N.leader.gapTop, y2: b.y - N.leader.gapBottom } };
  });
}

/** An edge's drawn line, its motion route and its arrowhead: a small gap at the source, the tip just short of the target. */
function finishEdge(points, T) {
  const inset = T.edge.inset;
  const [p0, p1] = points;
  const d0 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  points[0] = [p0[0] + ((p1[0] - p0[0]) / d0) * inset, p0[1] + ((p1[1] - p0[1]) / d0) * inset];
  const q1 = points[points.length - 2];
  const q0 = points[points.length - 1];
  const d1 = Math.hypot(q0[0] - q1[0], q0[1] - q1[1]);
  const tip = [q0[0] - ((q0[0] - q1[0]) / d1) * inset, q0[1] - ((q0[1] - q1[1]) / d1) * inset];
  const dir = [(q0[0] - q1[0]) / d1, (q0[1] - q1[1]) / d1];
  const back = T.edge.head.length - T.edge.head.notch - 0.5;
  const lineEnd = [tip[0] - dir[0] * back, tip[1] - dir[1] * back];
  return { line: [...points.slice(0, -1), lineEnd], motion: [...points.slice(0, -1), tip], tip, dir };
}

/** An edge label's pill width. */
function edgeLabelWidth(T, M, label) {
  const LB = T.edgeLabel;
  return LB.padLeft + inkOf(label.icon ?? 'bolt', LB.iconSize).width + LB.gap + textWidth(M, label.text, LB.size, LB.weight) + LB.padRight;
}

/** A label beside an edge's first long vertical run, its leader meeting the run a little below the label's middle (the reference's placement). */
function labelBesideRun(e, line, T, M) {
  const A = T.auto;
  const w = edgeLabelWidth(T, M, e.label);
  const run = line.findIndex((p, i) => i > 0 && Math.abs(p[0] - line[i - 1][0]) < 0.5 && Math.abs(p[1] - line[i - 1][1]) > 40);
  const runX = run > 0 ? line[run][0] : line[0][0];
  const runTop = run > 0 ? Math.min(line[run][1], line[run - 1][1]) : line[0][1];
  const lb = e.label.box ? box(e.label.box) : { x: runX + A.labelOffset[0], y: runTop + A.labelOffset[1], w, h: T.edgeLabel.height };
  const junction = e.label.junction ?? [runX, cy(lb) + A.junctionDrop];
  return { ...e.label, box: lb, junction, cap: [lb.x, cy(lb)] };
}

/** The flows a diagram animates: its named paths, or its one flow, or every edge in order. */
function flowsOf(spec) {
  if (spec.flows?.length) return spec.flows;
  return [{ id: 'flow', label: spec.title, edges: spec.flow ?? spec.edges.map((e) => e.id) }];
}

/**
 * Positions every piece. A diagram whose groups are pinned (lab 01's, fitted to its reference) keeps its geometry; any
 * other is laid out on a grid (layoutGrid).
 */
export function layoutDiagram(spec, kit) {
  return spec.groups.every((g) => g.box) ? layoutPinned(spec, kit) : layoutGrid(spec, kit);
}

/** A pinned diagram: every box as declared, edges along their declared waypoints, the canvas the reference's. */
function layoutPinned(spec, kit) {
  const { theme: T, metrics: M } = kit;
  const A = T.auto;
  const nodes = new Map(spec.nodes.map((n) => [n.id, { ...n, box: box(n.box) }]));
  const groups = spec.groups.map((g) => ({ ...g, size: g.size ?? 'md', box: box(g.box) }));
  for (const g of groups) for (const id of g.nodes) Object.assign(nodes.get(id), { group: g, size: g.size });
  measure(nodes, T, M);
  const [W, H] = spec.size ?? T.canvas.size;
  for (const g of groups) {
    if (g.caption) g.captionAt = { x: cx(g.box), baseline: g.box.y + g.box.h - T.group.captionBottom };
    g.labelBox = g.labelBox ? box(g.labelBox) : { x: g.box.x + T.groupLabel.inset, y: g.box.y - T.groupLabel.height / 2 - A.labelLift, w: labelWidth(T, M, g), h: T.groupLabel.height };
  }
  const notes = placeNotes(spec, nodes, T, M);
  const edges = spec.edges.map((e) => {
    const a = nodes.get(e.from).box;
    const b = nodes.get(e.to).box;
    const ga = nodes.get(e.from).group;
    const gb = nodes.get(e.to).group;
    let points;
    if (e.via?.length) points = [anchor(a, e.via[0]), ...e.via, anchor(b, e.via[e.via.length - 1])];
    else if (ga === gb) {
      const y = (cy(a) + cy(b)) / 2;
      points = b.x >= a.x + a.w ? [[a.x + a.w, y], [b.x, y]] : [[a.x, y], [b.x + b.w, y]];
    } else {
      const gutter = a.x + a.w + A.gutter;
      const channel = (ga.box.y + ga.box.h + gb.labelBox.y) / 2;
      const lane = gb.box.x - A.channelInset;
      points = [[a.x + a.w, cy(a)], [gutter, cy(a)], [gutter, channel], [lane, channel], [lane, cy(b)], [b.x, cy(b)]];
    }
    const fin = finishEdge(points, T);
    return { ...e, ...fin, kind: e.via ? 'via' : ga === gb ? 'row' : 'stair', label: e.label ? labelBesideRun(e, fin.line, T, M) : null };
  });
  const flows = flowsOf(spec);
  return { id: spec.id, W, H, spec, pinned: true, title: spec.title, subtitle: spec.subtitle, icon: spec.icon, groups, nodes, notes, edges, flows, flow: flows[0].edges };
}

/**
 * A diagram laid out on a grid by the reference's rules (theme.auto). Every node sits in a cell [row, col]: as declared
 * (`at`), or each group a row in order with its cards from the left, a row that the previous row's last card steps
 * down into starting one column in. Cards in a column share its width; each row's groups share its height, with its
 * dashed outline, the label pill over the top edge, notes under their cards and the caption under the row. Edges are
 * orthogonal: along a row between neighbours; straight down (or up) between rows in one column; the reference's
 * staircase from a row's last card to the next row's first; otherwise an elbow through the channel between the rows.
 * A label sits beside a vertical run with its dashed leader. The canvas fits the content.
 */
function layoutGrid(spec, kit) {
  const { theme: T, metrics: M } = kit;
  const A = T.auto;
  const GL = T.groupLabel;
  const EL = T.edgeLabel;
  const nodes = new Map(spec.nodes.map((n) => [n.id, { ...n }]));
  const list = [...nodes.values()];
  const groups = spec.groups.map((g) => ({ ...g }));
  for (const g of groups) for (const id of g.nodes) nodes.get(id).group = g;

  // Cells.
  if (list.some((n) => n.at)) for (const n of list) [n.row, n.col] = n.at ?? [0, 0];
  else {
    let offset = 0;
    groups.forEach((g, r) => {
      const prev = groups[r - 1];
      const steps = prev && spec.edges.some((e) => e.from === prev.nodes.at(-1) && e.to === g.nodes[0]);
      offset = steps && offset === 0 && g.nodes.length < 4 ? 1 : 0;
      g.nodes.forEach((id, c) => Object.assign(nodes.get(id), { row: r, col: c + offset }));
    });
  }
  const nRows = Math.max(...list.map((n) => n.row)) + 1;
  const nCols = Math.max(...list.map((n) => n.col)) + 1;
  const size = nCols >= 4 ? 'md' : 'lg';
  for (const g of groups) g.size = g.size ?? size;
  for (const n of list) n.size = n.group.size;
  measure(nodes, T, M);
  const inRow = (r) => list.filter((n) => n.row === r);
  const rightmost = (r) => Math.max(...inRow(r).map((n) => n.col));
  const leftmost = (r) => Math.min(...inRow(r).map((n) => n.col));
  const kindOf = (e) => {
    if (e.via?.length) return 'via';
    const a = nodes.get(e.from);
    const b = nodes.get(e.to);
    if (a.row === b.row) return 'row';
    if (a.col === b.col) return 'drop';
    if (b.row === a.row + 1 && b.col < a.col && a.col === rightmost(a.row) && b.col === leftmost(b.row)) return 'stair';
    return 'elbow';
  };

  // Columns: each as wide as its widest card; neighbours a card's gap apart, or wider where two groups meet in a row.
  const colW = Array.from({ length: nCols }, (_, c) => {
    const ws = list.filter((n) => n.col === c).map((n) => {
      const S = T.node.sizes[n.size];
      return Math.min(A.maxNodeWidth[n.size], Math.max(S.minWidth, n.contentWidth + 2 * S.padX));
    });
    return ws.length ? Math.max(...ws) : A.emptyColumn;
  });
  // How far a group's outline reaches past a card's side: its padding, or further where the card's note is wider than it.
  const noteOf = new Map((spec.notes ?? []).map((note) => [note.node, note]));
  const noteWidth = (n) => {
    const note = noteOf.get(n.id);
    if (!note) return 0;
    const N = T.note;
    return N.padLeft + inkOf(note.icon, N.iconSize).width + N.gap + textWidth(M, note.label, N.size, N.weight) + N.padRight;
  };
  const reach = (n) => Math.max(T.group.padSide[n.group.size], noteWidth(n) / 2 - colW[n.col] / 2 + A.noteInset);
  const gapAfter = (c) => {
    let gap = T.node.sizes[size].gap;
    for (let r = 0; r < nRows; r++) {
      const l = list.find((n) => n.row === r && n.col === c);
      const q = list.find((n) => n.row === r && n.col === c + 1);
      if (l && q && l.group !== q.group) gap = Math.max(gap, reach(l) + A.groupGap + reach(q));
    }
    return gap;
  };
  const colX = [];
  let x = A.left + T.group.padSide[size];
  for (let c = 0; c < nCols; c++) {
    colX.push(x);
    x += colW[c] + gapAfter(c);
  }

  // Rows: the header, then each row's band of cards, notes and captions, then the channel to the next row.
  const rowTop = [];
  const rowBottom = [];
  let y = spec.header === false ? A.topBare : A.top;
  for (let r = 0; r < nRows; r++) {
    const members = inRow(r);
    const gs = groups.filter((g) => nodes.get(g.nodes[0]).row === r);
    const height = Math.max(...members.map((n) => T.node.sizes[n.size].height));
    const top = y + Math.max(...gs.map((g) => T.group.padTop[g.size]));
    for (const n of members) {
      const S = T.node.sizes[n.size];
      n.box = { x: colX[n.col], y: top + (height - S.height) / 2, w: colW[n.col], h: S.height };
    }
    let bottom = top + height;
    if ((spec.notes ?? []).some((note) => nodes.get(note.node).row === r)) bottom += T.note.offset + T.note.height;
    let groupBottom = bottom + T.group.padBottom;
    for (const g of gs) {
      if (!g.caption) continue;
      g.captionBaseline = bottom + A.captionBelow;
      groupBottom = Math.max(groupBottom, g.captionBaseline + A.captionAbove);
    }
    rowTop.push(y);
    rowBottom.push(groupBottom);
    const between = spec.edges.filter((e) => {
      const ra = nodes.get(e.from).row;
      const rb = nodes.get(e.to).row;
      return Math.min(ra, rb) === r && Math.max(ra, rb) === r + 1;
    });
    let channel = A.tierGap;
    if (between.some((e) => e.label && kindOf(e) === 'drop')) channel = Math.max(channel, EL.height + 2 * A.labelMargin + GL.height / 2 + A.labelLift);
    if (between.some((e) => kindOf(e) === 'elbow')) channel = Math.max(channel, A.elbowChannel);
    y = groupBottom + channel;
  }

  // Groups: around their cards and the notes hanging under them, wide enough for their label.
  const notes = placeNotes(spec, nodes, T, M);
  for (const g of groups) {
    const ms = g.nodes.map((id) => nodes.get(id));
    const own = notes.filter((n) => g.nodes.includes(n.node));
    const r = ms[0].row;
    const pad = T.group.padSide[g.size];
    const left = Math.min(...ms.map((n) => n.box.x - pad), ...own.map((n) => n.box.x - A.noteInset));
    const right = Math.max(...ms.map((n) => n.box.x + n.box.w + pad), ...own.map((n) => n.box.x + n.box.w + A.noteInset));
    // A label wider than the cards widens the outline toward the side with room: left in the last column when the row is
    // empty there, else right.
    const w = Math.max(right - left, labelWidth(T, M, g) + 2 * GL.inset);
    const before = list.filter((n) => n.row === r && n.group !== g && n.col < Math.min(...ms.map((m) => m.col)));
    const room = before.length ? Math.max(...before.map((n) => n.box.x + n.box.w + reach(n))) + A.groupGap : A.left;
    const x0 = ms.some((n) => n.col === nCols - 1) && right - w >= room ? right - w : left;
    g.box = { x: x0, y: rowTop[r], w, h: rowBottom[r] - rowTop[r] };
    if (g.caption) g.captionAt = { x: x0 + w / 2, baseline: g.captionBaseline };
  }
  // Nothing starts left of the margin: if an outline would, the drawing moves right.
  const dx = A.left - Math.min(...groups.map((g) => g.box.x));
  if (dx > 0) {
    for (const n of list) n.box.x += dx;
    for (const g of groups) { g.box.x += dx; if (g.captionAt) g.captionAt.x += dx; }
    for (const n of notes) { n.box.x += dx; n.leader.x += dx; }
  }

  // Edges.
  const elbows = new Map();
  const edges = spec.edges.map((e) => {
    const na = nodes.get(e.from);
    const nb = nodes.get(e.to);
    const a = na.box;
    const b = nb.box;
    const kind = kindOf(e);
    let points;
    if (kind === 'via') points = [anchor(a, e.via[0]), ...e.via, anchor(b, e.via[e.via.length - 1])];
    else if (kind === 'row') {
      const yy = (cy(a) + cy(b)) / 2;
      points = b.x >= a.x + a.w ? [[a.x + a.w, yy], [b.x, yy]] : [[a.x, yy], [b.x + b.w, yy]];
    } else if (kind === 'drop') {
      points = nb.row > na.row ? [[cx(a), a.y + a.h], [cx(b), b.y]] : [[cx(a), a.y], [cx(b), b.y + b.h]];
    } else if (kind === 'stair') {
      const gutter = a.x + a.w + A.gutter;
      const channel = (rowBottom[na.row] + rowTop[nb.row] - GL.height / 2 - A.labelLift) / 2;
      const lane = nb.group.box.x - A.channelInset;
      points = [[a.x + a.w, cy(a)], [gutter, cy(a)], [gutter, channel], [lane, channel], [lane, cy(b)], [b.x, cy(b)]];
    } else {
      const upper = Math.min(na.row, nb.row);
      const k = elbows.get(upper) ?? 0;
      elbows.set(upper, k + 1);
      const run = rowBottom[upper] + A.elbowDrop + k * A.elbowStagger;
      points = nb.row > na.row
        ? [[cx(a), a.y + a.h], [cx(a), run], [cx(b), run], [cx(b), b.y]]
        : [[cx(a), a.y], [cx(a), run], [cx(b), run], [cx(b), b.y + b.h]];
    }
    const fin = finishEdge(points, T);
    let label = null;
    if (e.label && kind === 'drop') {
      // Beside the run, centered in the channel above the next row's label pills.
      const upper = Math.min(na.row, nb.row);
      const top = rowBottom[upper];
      const bottom = rowTop[upper + 1] - GL.height / 2 - A.labelLift;
      const runX = fin.line[0][0];
      const lb = e.label.box ? box(e.label.box) : { x: runX + A.labelOffset[0], y: (top + bottom) / 2 - EL.height / 2, w: edgeLabelWidth(T, M, e.label), h: EL.height };
      label = { ...e.label, box: lb, junction: e.label.junction ?? [runX, Math.min(cy(lb) + A.junctionDrop, bottom - 4)], cap: [lb.x, cy(lb)] };
    } else if (e.label) label = labelBesideRun(e, fin.line, T, M);
    return { ...e, ...fin, kind, label };
  });

  // Group label pills: at the left inset, or wherever along the top edge no edge passes through them and no edge label sits on them.
  const segments = edges.flatMap((e) => e.line.slice(1).map((p, i) => [e.line[i], p]));
  for (const g of groups) {
    const w = labelWidth(T, M, g);
    const yy = g.box.y - GL.height / 2 - A.labelLift;
    const ms = g.nodes.map((id) => nodes.get(id)).sort((p, q) => p.box.x - q.box.x);
    const candidates = [g.box.x + GL.inset, ...ms.slice(1).map((n, i) => (cx(ms[i].box) + cx(n.box)) / 2 - w / 2), g.box.x + g.box.w - GL.inset - w];
    const clear = (xx) => !segments.some(([p, q]) => crosses(p, q, { x: xx - 10, y: yy, w: w + 20, h: GL.height }, 0));
    // Not stacked under an edge's label pill either, where the top edge has room elsewhere.
    const apart = (xx) => !edges.some((e) => e.label && overlaps({ x: xx, y: yy, w, h: GL.height }, e.label.box, A.pillClearance));
    let px = candidates.find((xx) => clear(xx) && apart(xx)) ?? candidates.find(clear);
    if (px === undefined) {
      // No room along the top edge (one card with an arrow into its top): the outline grows left, and the pill sits
      // beside the arrows that cross that edge.
      const across = segments.filter(([p, q]) => Math.abs(p[0] - q[0]) < 0.5 && Math.min(p[1], q[1]) < yy + GL.height && Math.max(p[1], q[1]) > yy
        && p[0] > g.box.x && p[0] < g.box.x + g.box.w).map(([p]) => p[0]);
      px = Math.min(...across) - A.labelOffset[0] / 2 - w;
      const grow = g.box.x + GL.inset - px;
      if (grow > 0) {
        g.box.x -= grow;
        g.box.w += grow;
        if (g.captionAt) g.captionAt.x -= grow / 2;
      }
    }
    g.labelBox = { x: px, y: yy, w, h: GL.height };
  }
  // A drop's label that sits on a group's pill, or reaches past the widest canvas, moves to the other side of its run,
  // where that side is free.
  const pills = groups.map((g) => g.labelBox);
  for (const e of edges) {
    if (!e.label || e.kind !== 'drop' || spec.edges.find((x) => x.id === e.id).label.box) continue;
    const tooWide = e.label.box.x + e.label.box.w > T.canvas.size[0] - A.right;
    if (!tooWide && !pills.some((p) => overlaps(p, e.label.box, A.pillClearance))) continue;
    const b = e.label.box;
    const flipped = { x: e.line[0][0] - A.labelOffset[0] - b.w, y: b.y, w: b.w, h: b.h };
    const solid = [...list.map((n) => n.box), ...notes.map((n) => n.box), ...edges.filter((x) => x !== e && x.label).map((x) => x.label.box)];
    if (flipped.x < A.left / 2 || solid.some((s) => overlaps(s, flipped, 6)) || pills.some((p) => overlaps(p, flipped, A.pillClearance))) continue;
    if (segments.some(([p, q]) => crosses(p, q, flipped, 0))) continue;
    e.label = { ...e.label, box: flipped, cap: [flipped.x + flipped.w, cy(flipped)] };
  }

  // The canvas fits its content: the furthest right piece, the header, and the reference's margins.
  const Hd = T.header;
  const right = [
    ...groups.map((g) => Math.max(g.box.x + g.box.w, g.labelBox.x + g.labelBox.w)),
    ...notes.map((n) => n.box.x + n.box.w),
    ...edges.filter((e) => e.label).map((e) => e.label.box.x + e.label.box.w),
    ...edges.flatMap((e) => e.line.map((p) => p[0] + T.edge.width)),
    spec.header === false ? 0 : Hd.title.x + textWidth(M, spec.title, Hd.title.size, Hd.title.weight),
  ];
  const W = Math.max(A.minWidth, Math.ceil(Math.max(...right) + A.right));
  const H = Math.ceil(rowBottom[nRows - 1] + A.bottom);
  const flows = flowsOf(spec);
  return { id: spec.id, W, H, spec, pinned: false, title: spec.title, subtitle: spec.subtitle, icon: spec.icon, groups, nodes, notes, edges, flows, flow: flows[0].edges, rows: nRows, cols: nCols };
}

/* ------------------------------------------------------------------ lint: the standard's geometry gates (DIAGRAMS.md 6.3) */

const overlaps = (a, b, pad = 0) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
/** Whether an axis-aligned segment passes through a box (not merely touching its edge). */
function crosses([x1, y1], [x2, y2], b, pad = 1) {
  const minX = Math.min(x1, x2); const maxX = Math.max(x1, x2); const minY = Math.min(y1, y2); const maxY = Math.max(y1, y2);
  return maxX > b.x + pad && minX < b.x + b.w - pad && maxY > b.y + pad && minY < b.y + b.h - pad;
}

/** Every way a diagram breaks the standard, as messages; none means it may ship. */
export function lintDiagram(spec, kit) {
  const { theme: T, metrics: M } = kit;
  const L = layoutDiagram(spec, kit);
  const issues = [];
  const say = (m) => issues.push(m);
  const list = [...L.nodes.values()];
  const ids = new Set(list.map((n) => n.id));
  const edgeIds = new Set(L.edges.map((e) => e.id));

  // Size: a diagram a learner can read in one look.
  if (list.length < 3 || list.length > 9) say(`has ${list.length} nodes; a diagram holds 3 to 9`);
  if (L.notes.length > 4) say(`has ${L.notes.length} notes; at most 4`);
  if (L.flows.length > 6) say(`has ${L.flows.length} flows; at most 6`);
  const perNode = new Map();
  for (const n of L.notes) perNode.set(n.node, (perNode.get(n.node) ?? 0) + 1);
  for (const [id, k] of perNode) if (k > 1) say(`node ${id} carries ${k} notes; at most one`);
  for (const g of L.groups) for (const id of g.nodes) if (!ids.has(id)) say(`group ${g.id} names a missing node ${id}`);
  const grouped = L.groups.flatMap((g) => g.nodes);
  for (const n of list) if (grouped.filter((id) => id === n.id).length !== 1) say(`node ${n.id} must sit in exactly one group`);
  for (const e of L.edges) for (const end of [e.from, e.to]) if (!ids.has(end)) say(`edge ${e.id} names a missing node ${end}`);
  for (const f of L.flows) {
    if (!f.edges.length) say(`flow ${f.id} has no edges`);
    for (const id of f.edges) if (!edgeIds.has(id)) say(`flow ${f.id} names a missing edge ${id}`);
  }
  for (const n of L.notes) if (!ids.has(n.node)) say(`a note names a missing node ${n.node}`);

  if (!L.pinned) {
    // The grid: one cell per node, each group in one row, at most four cards a row and three rows.
    if (spec.nodes.some((n) => n.at) && spec.nodes.some((n) => !n.at)) say('declares cells for some nodes but not all');
    const cells = new Map();
    for (const n of list) {
      const key = `${n.row},${n.col}`;
      if (cells.has(key)) say(`nodes ${cells.get(key)} and ${n.id} share cell ${key}`);
      cells.set(key, n.id);
    }
    for (const g of L.groups) if (new Set(g.nodes.map((id) => L.nodes.get(id).row)).size > 1) say(`group ${g.id} spans more than one row`);
    for (let r = 0; r < L.rows; r++) if (list.filter((n) => n.row === r).length > 4) say(`row ${r} holds more than four cards`);
    if (L.rows > 3) say(`has ${L.rows} rows; at most three`);
    for (const e of L.edges) {
      const a = L.nodes.get(e.from);
      const b = L.nodes.get(e.to);
      if (e.kind === 'row' && Math.abs(a.col - b.col) !== 1) say(`edge ${e.id} joins cards that are not neighbours in row ${a.row}`);
      if (e.kind !== 'row' && e.kind !== 'via' && Math.abs(a.row - b.row) !== 1) say(`edge ${e.id} jumps more than one row`);
      if (e.label && !['drop', 'stair', 'via'].includes(e.kind)) say(`edge ${e.id} is labeled, but only a drop between rows or the staircase carries a label`);
    }
    if (L.W > T.canvas.size[0]) say(`is ${L.W} wide, wider than the reference's ${T.canvas.size[0]}: shorten labels or move a card to another row`);
  }

  // Text fits its card.
  for (const n of list) {
    const S = T.node.sizes[n.size];
    const room = n.box.w - 2 * A_PAD - inkOf(n.icon, S.iconSize).width - S.iconGap;
    if (n.textWidth > room + 0.5) say(`label of ${n.id} ("${n.lines.join(' / ')}") is ${Math.round(n.textWidth)} px for ${Math.round(room)} px of card: shorten it or split it over two lines`);
    if (n.lines.length > 2) say(`label of ${n.id} runs to ${n.lines.length} lines`);
  }
  for (const g of L.groups) if (g.caption && textWidth(M, g.caption, T.caption.size, T.caption.weight, true) > g.box.w - 60) say(`caption of ${g.id} is wider than its group`);
  // Notes and label pills stay inside their group's outline; no edge or note crosses a caption.
  for (const n of L.notes) {
    const g = L.nodes.get(n.node).group;
    const b = g.box;
    if (n.box.x < b.x + 4 || n.box.x + n.box.w > b.x + b.w - 4 || n.box.y + n.box.h > b.y + b.h - 4) say(`the note on ${n.node} runs past the outline of ${g.id}`);
  }
  for (const g of L.groups) {
    if (g.labelBox.x < g.box.x + 8 || g.labelBox.x + g.labelBox.w > g.box.x + g.box.w - 8) say(`the label of ${g.id} runs past its outline`);
    if (!g.captionAt) continue;
    const w = textWidth(M, g.caption, T.caption.size, T.caption.weight, true);
    const cap = { x: g.captionAt.x - w / 2, y: g.captionAt.baseline - T.caption.size, w, h: T.caption.size * 1.35 };
    for (const e of L.edges) for (let i = 1; i < e.line.length; i++) if (crosses(e.line[i - 1], e.line[i], cap, 0)) say(`edge ${e.id} crosses the caption of ${g.id}`);
    for (const n of L.notes) if (overlaps(n.box, cap, 4)) say(`the note on ${n.node} collides with the caption of ${g.id}`);
  }
  // Nothing outside the canvas.
  const all = [
    ...list.map((n) => ['node ' + n.id, n.box]), ...L.notes.map((n) => ['note on ' + n.node, n.box]),
    ...L.groups.map((g) => ['group ' + g.id, g.box]), ...L.groups.map((g) => ['label of ' + g.id, g.labelBox]),
    ...L.edges.filter((e) => e.label).map((e) => ['label of edge ' + e.id, e.label.box]),
  ];
  for (const [name, b] of all) if (b.x < 0 || b.y < 0 || b.x + b.w > L.W || b.y + b.h > L.H) say(`${name} lies outside the ${L.W} x ${L.H} canvas`);
  // No two pieces collide.
  const solid = [
    ...list.map((n) => ['node ' + n.id, n.box]), ...L.notes.map((n) => ['note on ' + n.node, n.box]),
    ...L.groups.map((g) => ['label of ' + g.id, g.labelBox]), ...L.edges.filter((e) => e.label).map((e) => ['label of edge ' + e.id, e.label.box]),
  ];
  for (let i = 0; i < solid.length; i++) for (let k = i + 1; k < solid.length; k++) if (overlaps(solid[i][1], solid[k][1], 6)) say(`${solid[i][0]} collides with ${solid[k][0]}`);
  for (let i = 0; i < L.groups.length; i++) for (let k = i + 1; k < L.groups.length; k++) if (overlaps(L.groups[i].box, L.groups[k].box, 12)) say(`groups ${L.groups[i].id} and ${L.groups[k].id} overlap`);
  // Edges cross no card or pill but their own ends, and no two arrive at or leave from one point.
  for (const e of L.edges) {
    const ends = new Set([e.from, e.to]);
    for (let i = 1; i < e.line.length; i++) {
      for (const n of list) if (!ends.has(n.id) && crosses(e.line[i - 1], e.line[i], n.box)) say(`edge ${e.id} crosses node ${n.id}`);
      for (const n of L.notes) if (crosses(e.line[i - 1], e.line[i], n.box)) say(`edge ${e.id} crosses the note on ${n.node}`);
      for (const g of L.groups) if (crosses(e.line[i - 1], e.line[i], g.labelBox)) say(`edge ${e.id} crosses the label of ${g.id}`);
      for (const x of L.edges) if (x.label && crosses(e.line[i - 1], e.line[i], x.label.box)) say(`edge ${e.id} crosses the label of edge ${x.id}`);
    }
    for (const n of L.notes) if (ends.has(n.node) && Math.abs(e.line[0][0] - n.leader.x) < 1 && e.line[0][1] > L.nodes.get(n.node).box.y) say(`edge ${e.id} runs down the leader of the note on ${n.node}`);
  }
  for (let i = 0; i < L.edges.length; i++) {
    for (let k = i + 1; k < L.edges.length; k++) {
      const p = L.edges[i];
      const q = L.edges[k];
      if (Math.hypot(p.tip[0] - q.tip[0], p.tip[1] - q.tip[1]) < 8) say(`edges ${p.id} and ${q.id} arrive at the same point`);
      if (Math.hypot(p.line[0][0] - q.line[0][0], p.line[0][1] - q.line[0][1]) < 8) say(`edges ${p.id} and ${q.id} leave from the same point`);
    }
  }
  if (L.pinned) {
    for (const e of L.edges) {
      const ga = L.nodes.get(e.from).group;
      const gb = L.nodes.get(e.to).group;
      if (ga === gb && Math.abs(ga.nodes.indexOf(e.from) - ga.nodes.indexOf(e.to)) !== 1) say(`edge ${e.id} joins cards that are not neighbours in ${ga.id}`);
    }
  }
  return issues;
}
const A_PAD = 22;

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
  "users": '<circle cx="9" cy="7.6" r="3.9"/><path d="M1.6 20.8c0-4 3.3-6.6 7.4-6.6s7.4 2.6 7.4 6.6c0 .5-.4.9-.9.9H2.5c-.5 0-.9-.4-.9-.9z"/><path d="M15.4 3.9a3.7 3.7 0 0 1 0 7.3M18.4 14.6c2.4.8 4 2.8 4 5.6"/>',
  "envelope": '<rect x="1.8" y="4.4" width="20.4" height="15.2" rx="2.4"/><path d="M2.6 6l9.4 7.1L21.4 6"/>',
  "refresh": '<path d="M20.4 11.2a8.4 8.4 0 0 0-15-4.6L3.4 9"/><path d="M3.4 3.6V9h5.4"/><path d="M3.6 12.8a8.4 8.4 0 0 0 15 4.6l2-2.4"/><path d="M20.6 20.4V15h-5.4"/>',
  "alert": '<path d="M10.3 3.4L1.9 18.2a2 2 0 0 0 1.7 3h16.8a2 2 0 0 0 1.7-3L13.7 3.4a2 2 0 0 0-3.4 0z"/><path d="M12 9.2v4.6"/><circle cx="12" cy="17.2" r="1.1" class="dg-dot"/>',
  "check-circle": '<circle cx="12" cy="12" r="10"/><path d="M7.4 12.3l3.1 3.1 6.1-6.4"/>',
  "x-circle": '<circle cx="12" cy="12" r="10"/><path d="M8.4 8.4l7.2 7.2M15.6 8.4l-7.2 7.2"/>',
  "gauge": '<path d="M3.2 17.6a9.6 9.6 0 1 1 17.6 0"/><path d="M12 15l4.6-5.6"/><circle cx="12" cy="15" r="1.6" class="dg-dot"/><path d="M5.6 20.6h12.8"/>',
  "route": '<circle cx="5" cy="5" r="2.6"/><circle cx="19" cy="19.4" r="2.6"/><path d="M7.6 5h8.2a3.6 3.6 0 0 1 0 7.2H8.2a3.6 3.6 0 0 0 0 7.2h8.2"/>',
  "terminal": '<rect x="1.8" y="3.4" width="20.4" height="17.2" rx="2.6"/><path d="M6.2 9.2l3.6 3-3.6 3M11.8 15.4h5.8"/>',
  "package": '<path d="M12 1.6l9.4 5.2v10.4L12 22.4l-9.4-5.2V6.8z"/><path d="M2.6 6.8L12 12l9.4-5.2M12 12v10.4M7.3 4.2l9.4 5.2"/>',
  "branch": '<circle cx="6" cy="5" r="2.6"/><circle cx="6" cy="19" r="2.6"/><circle cx="18" cy="7.6" r="2.6"/><path d="M6 7.6v8.8M18 10.2c0 4.2-3.4 6.4-9.4 7.2"/>',
  "bucket": '<ellipse cx="12" cy="5.4" rx="9.2" ry="3"/><path d="M2.8 5.4l2 13.4c.3 2 3.4 3.4 7.2 3.4s6.9-1.4 7.2-3.4l2-13.4"/>',
  "chip": '<rect x="5" y="5" width="14" height="14" rx="2.2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 1.8V5M15 1.8V5M9 19v3.2M15 19v3.2M1.8 9H5M1.8 15H5M19 9h3.2M19 15h3.2"/>',
  "document": '<path d="M14 1.8H6.4a2 2 0 0 0-2 2v16.4a2 2 0 0 0 2 2h11.2a2 2 0 0 0 2-2V7.4z"/><path d="M14 1.8v5.6h5.6M8.4 12.2h7.2M8.4 16.4h7.2"/>',
  "funnel": '<path d="M2.6 3.6h18.8l-7.2 8.6v7.2l-4.4 2.2v-9.4z"/>',
  "scale": '<path d="M12 3v18M7 21h10M4.4 6.6h15.2"/><path d="M4.4 6.6L1.8 13a3.2 3.2 0 0 0 5.2 0zM19.6 6.6L17 13a3.2 3.2 0 0 0 5.2 0z"/>',
  "globe": '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2c2.8 2.8 4.2 6.2 4.2 10s-1.4 7.2-4.2 10c-2.8-2.8-4.2-6.2-4.2-10S9.2 4.8 12 2z"/>',
  "queue": '<rect x="2.4" y="3" width="19.2" height="4.6" rx="1.4"/><rect x="2.4" y="9.7" width="19.2" height="4.6" rx="1.4"/><rect x="2.4" y="16.4" width="19.2" height="4.6" rx="1.4"/>',
  "eye": '<path d="M1.8 12s3.8-7 10.2-7 10.2 7 10.2 7-3.8 7-10.2 7S1.8 12 1.8 12z"/><circle cx="12" cy="12" r="3.2"/>',
  "undo": '<path d="M8.6 4.4L3.6 9.4l5 5"/><path d="M3.6 9.4h10.8a6.4 6.4 0 0 1 0 12.8H9.4"/>',
};

const INK = {
  user: [1.8, 22.2], 'shield-lock': [2.6, 21.4], browser: [-1.4, 25.4], nodes: [-0.3, 24.3], cube: [1.3, 22.7], database: [1, 23],
  lock: [2.6, 21.4], layers: [1.4, 22.6], 'shield-check': [2.6, 21.4], key: [1.1, 23.2], bolt: [4.5, 19.3],
  cloud: [1.5, 23.2], server: [1.7, 22.3], file: [3.6, 20.4], gear: [1, 23], clock: [1.6, 22.4],
  "users": [1.1, 22.9], "envelope": [1, 23], "refresh": [2.6, 21.4], "alert": [1, 23], "check-circle": [1.2, 22.8], "x-circle": [1.2, 22.8], "gauge": [1.6, 22.4], "route": [1.6, 22.4], "terminal": [1, 23], "package": [1.8, 22.2], "branch": [2.6, 21.4], "bucket": [2, 22], "chip": [1, 23], "document": [3.6, 20.4], "funnel": [1.8, 22.2], "scale": [1, 23], "globe": [1.2, 22.8], "queue": [1.6, 22.4], "eye": [1, 23], "undo": [2.8, 21.6],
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

  // With several flows, each part says which flows it lies on (data-on), so a page can dim the rest.
  const multi = L.flows.length > 1;
  const onEdge = (eid) => L.flows.map((f, i) => (f.edges.includes(eid) ? i + 1 : 0)).filter(Boolean);
  const onNode = (nid) => L.flows.map((f, i) => (f.edges.some((eid) => { const e = L.edges.find((x) => x.id === eid); return e && (e.from === nid || e.to === nid); }) ? i + 1 : 0)).filter(Boolean);
  const part = (on, body) => (multi ? `<g class="dg-part" data-on="${on.join(' ')}">${body}</g>` : body);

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
    parts.push(part(onEdge(e.id), `<path d="${d}" fill="none" stroke="${T.edge.glow.color}" stroke-width="${T.edge.glow.width}" stroke-opacity="${T.edge.glow.opacity}" stroke-linecap="round" stroke-linejoin="round" filter="url(#${id}-edgeglow)"/>`
      + `<path id="${id}-edge-${e.id}" d="${d}" fill="none" stroke="${T.edge.color}" stroke-width="${T.edge.width}" stroke-linecap="round" stroke-linejoin="round"/>`
      + `<path d="${head(e)}" fill="${T.edge.color}" stroke="${T.edge.color}" stroke-width="1" stroke-linejoin="round"/>`));
    // The motion runs to the arrow's tip.
    defs.push(`<path id="${id}-route-${e.id}" d="${roundedPath(e.motion, T.edge.radius)}"/>`);
  }

  // Nodes: a dark halo, a faint glow in the tone, the card with its inner light, the icon and the label.
  const nodeShape = (b, extra = '') => `<rect x="${num(b.x)}" y="${num(b.y)}" width="${num(b.w)}" height="${num(b.h)}" rx="${T.node.radius}" ${extra}/>`;
  for (const n of L.nodes.values()) {
    const b = n.box;
    const start = parts.length;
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
    if (multi) parts.splice(start, parts.length - start, part(onNode(n.id), parts.slice(start).join('')));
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
    const start = parts.length;
    parts.push(`<path d="M${num(note.leader.x)} ${num(note.leader.y1)}V${num(note.leader.y2)}" stroke="${Ld.color}" stroke-width="${Ld.width}" stroke-dasharray="${Ld.dash.join(' ')}"/>`);
    parts.push(`<rect x="${num(b.x)}" y="${num(b.y)}" width="${num(b.w)}" height="${num(b.h)}" rx="${N.radius}" fill="url(#${id}-note-fill)" stroke="url(#${id}-note-stroke)" stroke-width="${N.strokeWidth}"/>`);
    const nInk = inkOf(note.icon, N.iconSize);
    const content = nInk.width + N.gap + textWidth(M, note.label, N.size, N.weight);
    const ix = cx(b) - content / 2 + (note.nudge?.[0] ?? 0);
    parts.push(icon(note.icon, ix - nInk.left, cy(b) - N.iconSize / 2, N.iconSize, N.icon, T));
    parts.push(`<text x="${num(ix + nInk.width + N.gap)}" y="${num(cy(b) + capOf(M, N.size, N.weight) / 2)}" font-size="${N.size}" font-weight="${N.weight}" fill="${N.color}">${esc(note.label)}</text>`);
    if (multi) parts.splice(start, parts.length - start, part(onNode(note.node), parts.slice(start).join('')));
  }

  // Edge labels: a junction on the line, a dashed leader, a rounded pill.
  for (const e of L.edges.filter((x) => x.label)) {
    const { box: b, junction: [jx, jy], cap: [kx, ky] } = e.label;
    const start = parts.length;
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
    if (multi) parts.splice(start, parts.length - start, part(onEdge(e.id), parts.slice(start).join('')));
  }

  // The flow: a dot that travels each edge in order, and the nodes and notes it reaches light up.
  let motion = '';
  if (!options.static) {
    const D = T.motion.dot;
    motion = `<defs><radialGradient id="${id}-halo"><stop offset="0" stop-color="${D.color}" stop-opacity=".9"/><stop offset=".35" stop-color="${D.color}" stop-opacity=".35"/><stop offset="1" stop-color="${D.color}" stop-opacity="0"/></radialGradient></defs>`
      + L.flows.map((f, i) => flowMotion(L, kit, id, f.edges, multi ? i + 1 : 0)).join('');
  }

  const description = spec.description ?? describe(L);
  // A page shows one flow at a time (its picker); alone, a diagram shows its first.
  const solo = multi && options.standalone ? '.dg-flow:not([data-flow="1"]){display:none}.dg-part:not([data-on~="1"]){opacity:.3}' : '';
  const css = `text{font-family:${F};font-kerning:normal;text-rendering:geometricPrecision}${multi ? '.dg-part{transition:opacity .3s}' : ''}${solo}@media (prefers-reduced-motion:reduce){.dg-motion{display:none}}`;
  const font = options.standalone ? `@import url('${T.font.stylesheet}');` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L.W} ${L.H}" width="${num(L.W * (options.scale ?? 1))}" height="${num(L.H * (options.scale ?? 1))}" role="img" aria-labelledby="${id}-title ${id}-desc" class="dg" data-diagram="${esc(spec.id)}">`
    + `<title id="${id}-title">${esc(spec.title)}</title><desc id="${id}-desc">${esc(description)}</desc>`
    + `<style>${font}${css}</style><defs>${defs.join('')}</defs>${parts.join('')}${motion}</svg>`;
}

/** A flow's SMIL timeline: one period; each edge's dot moves in its window, each arrival lights its node and note. */
function flowMotion(L, kit, id, flow, index) {
  const { theme: T } = kit;
  const Mo = T.motion;
  const edges = flow.map((eid) => L.edges.find((e) => e.id === eid)).filter(Boolean);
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
  let out = index ? `<g class="dg-motion dg-flow" data-flow="${index}" aria-hidden="true">` : '<g class="dg-motion" aria-hidden="true">';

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
  const walk = (flow) => flow.map((eid) => L.edges.find((e) => e.id === eid)).filter(Boolean)
    .map((e) => `${name(e.from)} to ${name(e.to)}${e.label ? ` (${e.label.text})` : ''}`).join('; ');
  const groups = L.groups.map((g) => `${g.label}${g.detail ? ` ${g.detail}` : ''}: ${g.nodes.map(name).join(', ')}.`);
  const notes = L.notes.map((n) => `${name(n.node)}: ${n.label}.`);
  const flows = L.flows.length > 1 ? L.flows.map((f) => `${f.label}: ${walk(f.edges)}.`) : [`Flow: ${walk(L.flow)}.`];
  return [...groups, ...flows, ...notes].join(' ');
}

/** The diagram's flow as ordered steps, for a page's text version. */
export function steps(spec, kit) {
  const L = layoutDiagram(spec, kit);
  const name = (id) => L.nodes.get(id).label;
  const walk = (flow) => flow.map((eid) => L.edges.find((e) => e.id === eid)).filter(Boolean).map((e) => ({ from: name(e.from), to: name(e.to), label: e.label?.text ?? null }));
  return {
    groups: L.groups.map((g) => ({ label: g.label, detail: g.detail ?? null, nodes: g.nodes.map(name), caption: g.caption ?? null })),
    flow: walk(L.flow),
    flows: L.flows.map((f) => ({ id: f.id, label: f.label, unit: f.unit ?? null, steps: walk(f.edges) })),
    notes: L.notes.map((n) => ({ node: name(n.node), label: n.label })),
  };
}

/* ------------------------------------------------------------------ CLI: export a diagram as SVG and PNG */

/** A spec in the one layout every spec is kept in: a top-level member a line, each group, node, edge, note and flow on its own line. */
export function formatSpec(spec) {
  const compact = (v) => JSON.stringify(v, null, 1).replace(/\n\s*/g, ' ').replace(/\[ /g, '[').replace(/ \]/g, ']');
  const lines = Object.entries(spec).map(([k, v]) => (Array.isArray(v) && v.some((x) => x && typeof x === 'object' && !Array.isArray(x))
    ? `  ${JSON.stringify(k)}: [\n${v.map((x) => `    ${compact(x)}`).join(',\n')}\n  ]`
    : `  ${JSON.stringify(k)}: ${compact(v)}`));
  return `{\n${lines.join(',\n')}\n}\n`;
}

/** Every diagram spec in data/diagrams/, by id. */
export function allSpecs() {
  const dir = join(designDir, 'data/diagrams');
  return readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));
}

/**
 * A contact sheet: diagrams drawn still, two to a row at half size, each under its id and its lint result, written as
 * one PNG for a reviewer to look at (DIAGRAMS.md 6.4). Returns the PNG's path.
 */
export function contactSheet(specs, kit, out) {
  const dir = mkdtempSync(join(tmpdir(), 'lx-sheet-'));
  const page = join(dir, 'sheet.html');
  const cells = specs.map((spec) => {
    const issues = lintDiagram(spec, kit);
    const svg = renderDiagram(spec, kit, { static: true, idPrefix: `s-${spec.id}` });
    return `<figure><figcaption><b>${esc(spec.id)}</b> ${issues.length ? `<span class=bad>${issues.length} lint: ${esc(issues.join(' · '))}</span>` : '<span class=ok>lint ok</span>'}</figcaption>${svg.replace('<svg ', '<svg style="width:100%;height:auto;display:block" ')}</figure>`;
  });
  writeFileSync(page, `<!doctype html><meta charset=utf-8><link rel=stylesheet href="${kit.theme.font.stylesheet}"><style>html,body{margin:0;background:#1b1d22;font:13px system-ui;color:#c9d1dc}main{display:grid;grid-template-columns:repeat(2,820px);gap:14px;padding:14px;align-items:start}figure{margin:0}figcaption{margin:0 0 5px}.ok{color:#5fd39a}.bad{color:#ffb35c}</style><main>${cells.join('')}</main>`);
  const rows = Math.ceil(specs.length / 2);
  const heights = specs.map((s) => layoutDiagram(s, kit)).map((L) => (L.H * 820) / L.W + 30);
  let total = 28;
  for (let r = 0; r < rows; r++) total += Math.max(heights[2 * r], heights[2 * r + 1] ?? 0) + 14;
  mkdirSync(dirname(out), { recursive: true });
  execFileSync('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${join(dir, 'p')}`, '--virtual-time-budget=6000', `--window-size=1682,${Math.ceil(total)}`, `--screenshot=${out}`, pathToFileURL(page).href], { stdio: 'ignore' });
  rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const kit0 = loadKit();
  // --check: every diagram's lint. --lint <spec...>: the named ones. --sheet <out.png> <spec...>: a contact sheet.
  if (args[0] === '--check' || args[0] === '--lint') {
    const specs = args[0] === '--check' ? allSpecs() : args.slice(1).map((p) => JSON.parse(readFileSync(resolve(designDir, p), 'utf8')));
    let bad = 0;
    for (const spec of specs) {
      const issues = lintDiagram(spec, kit0);
      if (issues.length) { bad++; console.log(`${spec.id}:\n  - ${issues.join('\n  - ')}`); }
    }
    console.log(`${specs.length - bad} of ${specs.length} diagrams pass lint`);
    if (bad) process.exitCode = 1;
    return;
  }
  if (args[0] === '--format') {
    for (const p of args.slice(1)) {
      const file = resolve(designDir, p);
      writeFileSync(file, formatSpec(JSON.parse(readFileSync(file, 'utf8'))));
      console.log(file);
    }
    return;
  }
  if (args[0] === '--sheet') {
    const out = resolve(designDir, args[1]);
    const specs = args.slice(2).map((p) => JSON.parse(readFileSync(resolve(designDir, p), 'utf8')));
    console.log(contactSheet(specs, kit0, out));
    return;
  }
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
    execFileSync('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${join(dir, 'p')}`, '--virtual-time-budget=6000', `--window-size=${layoutDiagram(spec, kit).W},${layoutDiagram(spec, kit).H}`, `--screenshot=${target}`, pathToFileURL(page).href], { stdio: 'ignore' });
    rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
    console.log(target);
  }
  // Frames of the motion: Chrome's virtual clock stopped at each time (ms), at half size.
  const frames = opt('--frames');
  if (frames) {
    const dir = mkdtempSync(join(tmpdir(), 'lx-dg-'));
    const page = join(dir, 'frames.html');
    const { W: w, H: h } = layoutDiagram(spec, kit);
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
