// @ts-check
/**
 * The Learning Studio's diagram renderer (Ring 0, pure and deterministic; ported from the design's
 * designs/sidefx-learning-studio-enterprise-v04/scripts/diagram.mjs, DIAGRAMS.md is the standard). A declared diagram
 * (content/workbench-learning-diagram) is laid out on a grid, or on the geometry a diagram pins, and drawn as one SVG in
 * the visual system of policy/learning-diagram-theme; text is laid out with the recorded advance widths of the face the
 * stylesheet declares (policy/learning-diagram-metrics), so Node places it where a browser draws it. The spec carries
 * content (groups, nodes on a grid, edges, notes, the flows); the theme carries every color, size and effect.
 *
 * The flows animate: for each named path (spec.flows, or the one spec.flow) a glowing dot travels its edges in order,
 * node to node, and each node (and its note) lights as the dot arrives. With several flows every part says which it lies
 * on (data-on), so a page can show one flow and dim the rest. It is SMIL, so it runs in an inline SVG.
 *
 * The SVG carries no <style> element and no style attribute (the site's CSP is style-src 'self'): its font, its
 * reduced-motion rule, its parts' transition and the picked flow's display are rules in public/css/workbench-learning.css,
 * which names the classes drawn here (dg, dg-part, dg-motion, dg-flow).
 *
 *   layoutDiagram(spec, kit)  every piece positioned
 *   lintDiagram(spec, kit)    every way the diagram breaks the standard's geometry gates (none means it may ship)
 *   renderDiagram(spec, kit, {idPrefix, scale})  the SVG
 *   describe(layout)          the diagram in words, for its accessible description
 *   steps(spec, kit)          the groups, flows and notes as ordered words, for a page's text version
 *
 * `kit` is {theme, metrics}, the two policy files (src/policy/learning-diagram.js).
 */
import { isMarkReference, markArt } from './marks.js';

/**
 * @typedef {{theme: any, metrics: any}} DiagramKit
 * @typedef {any} DiagramSpec  content/workbench-learning-diagram
 * @typedef {any} DiagramLayout  the spec with every piece positioned
 */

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
  return L.padLeft + inkOf(T, g.icon, L.iconSize).width + L.gap + textW + L.padRight;
}

/** Each node's lines, text width and content width (icon, gap, text) at its size. */
function measure(nodes, T, M) {
  for (const n of nodes.values()) {
    const S = T.node.sizes[n.size];
    n.lines = linesOf(M, n, S.text, T.node.weight);
    n.textWidth = Math.max(...n.lines.map((l) => textWidth(M, l, S.text, T.node.weight)));
    n.contentWidth = inkOf(T, n.icon, S.iconSize).width + S.iconGap + n.textWidth;
  }
}

/** Notes hang under their node, centered, on a dashed leader. */
function placeNotes(spec, nodes, T, M) {
  return (spec.notes ?? []).map((note) => {
    const n = nodes.get(note.node);
    const N = T.note;
    const w = N.padLeft + inkOf(T, note.icon, N.iconSize).width + N.gap + textWidth(M, note.label, N.size, N.weight) + N.padRight;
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
  return LB.padLeft + inkOf(T, label.icon ?? T.edgeLabel.glyph, LB.iconSize).width + LB.gap + textWidth(M, label.text, LB.size, LB.weight) + LB.padRight;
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

/**
 * The flows a diagram animates: its named paths, or its one flow, or every edge in order; each with its steps, the edges that set out
 * together and arrive together (a step of several edges is a fork or a join), one edge a step when the diagram declares none.
 */
function flowsOf(spec) {
  const flows = spec.flows?.length ? spec.flows : [{ id: 'flow', label: spec.title, edges: spec.flow ?? spec.edges.map((e) => e.id) }];
  return flows.map((f) => ({ ...f, steps: f.steps ?? f.edges.map((e) => [e]) }));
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
    return N.padLeft + inkOf(T, note.icon, N.iconSize).width + N.gap + textWidth(M, note.label, N.size, N.weight) + N.padRight;
  };
  const reach = (n) => Math.max(T.group.padSide[n.group.size], noteWidth(n) / 2 - colW[n.col] / 2 + A.noteInset);
  const gapAfter = (c) => {
    let gap = Math.max(T.node.sizes[size].gap, A.floorColumns?.[c] ?? 0);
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
    let channel = Math.max(A.tierGap, A.floorRows?.[r] ?? 0);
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
  const concurrent = new RegExp(`\\b(?:${T.concurrency.words.map((w) => w.replace(/ /g, '\\s+')).join('|')})\\b`, 'i');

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
    // A flow's steps are its edges in order, grouped: each step the edges that set out and arrive together.
    if (f.steps.flat().join() !== f.edges.join()) say(`flow ${f.id}'s steps are not its edges in order`);
    // A flow whose name says its work runs at once draws it: a step of several edges, a fork or a join (the theme's concurrency words).
    const atOnce = concurrent.exec(f.label ?? '');
    if (atOnce && !f.steps.some((step) => step.length > 1)) say(`flow ${f.id} says it runs at once ("${atOnce[0]}"), but no step forks or joins`);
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
    const room = n.box.w - 2 * A_PAD - inkOf(T, n.icon, S.iconSize).width - S.iconGap;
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

/**
 * A glyph's ink at a size: where it starts in its 24-unit box and how wide it is. Every glyph is the theme's (icons.glyphs) and the
 * content contract names only those or a product's logo (`mark:<id>`, src/lib/marks.js), which stands as a square of the icon's size.
 * @param {any} T the theme @param {string} name @param {number} size
 */
const inkOf = (T, name, size) => {
  if (isMarkReference(name)) return { left: 0, width: size };
  const [l, r] = T.icons.glyphs[name].ink;
  return { left: (l * size) / 24, width: ((r - l) * size) / 24 };
};

/** The header's stacked plates (the reference's title glyph), lowest first, in a 60-unit box. */
function plates(id, plates) {
  const one = (cy, face, side, rim) => {
    const top = `M30 ${cy - 12.4}L56 ${cy}L30 ${cy + 12.4}L4 ${cy}Z`;
    const thick = `M4 ${cy}L30 ${cy + 12.4}L56 ${cy}L56 ${cy + 3.6}L30 ${cy + 16}L4 ${cy + 3.6}Z`;
    return `<path d="${thick}" fill="${side}" stroke="${side}" stroke-width="2.4" stroke-linejoin="round"/>`
      + `<path d="${top}" fill="url(#${face})" stroke="url(#${face})" stroke-width="2.6" stroke-linejoin="round"/>`
      + `<path d="M5.4 ${cy - 0.6}L29.3 ${cy - 12}" stroke="${rim}" stroke-width="1.2" stroke-linecap="round" opacity=".9"/>`;
  };
  // Lowest first, so the top plate is drawn last; each plate's face, side and rim are the theme's (header.plates, top first).
  return [2, 1, 0].map((i) => one(14.4 + 15 * i, `${id}-plate${i + 1}`, plates[i].side, plates[i].rim)).join('');
}

/** The SVG of one declared shape: a path, a circle [cx, cy, r], an ellipse [cx, cy, rx, ry] or a rect [x, y, width, height, rx]. @param {any} s */
const shapeSvg = (s) => (s.path !== undefined ? `<path d="${s.path}"` : s.circle ? `<circle cx="${s.circle[0]}" cy="${s.circle[1]}" r="${s.circle[2]}"` : s.ellipse ? `<ellipse cx="${s.ellipse[0]}" cy="${s.ellipse[1]}" rx="${s.ellipse[2]}" ry="${s.ellipse[3]}"` : `<rect x="${s.rect[0]}" y="${s.rect[1]}" width="${s.rect[2]}" height="${s.rect[3]}" rx="${s.rect[4]}"`);

/**
 * One glyph of the theme (icons.glyphs), drawn at a size in its color: each shape stroked, unless its paint fills it in the color
 * (fill, dot), in the extra color (solid) or cuts across a filled shape (cut, the theme's icons.cut).
 * @param {string} name @param {number} x @param {number} y @param {number} size @param {string} color @param {any} theme @param {string} [extra] @param {number} [stroke]
 */
function icon(name, x, y, size, color, theme, extra = '', stroke = theme.icons.stroke) {
  // A product's logo is its tile, by the one rule every drawing resolves a mark with; the studio's diagrams stand on a dark ground.
  if (isMarkReference(name)) {
    const art = markArt(name, 'dark');
    return art ? `<image href="${art.url}" x="${num(x)}" y="${num(y)}" width="${num(size)}" height="${num(size)}" preserveAspectRatio="xMidYMid meet"/>` : '';
  }
  const s = size / 24;
  const I = theme.icons;
  /** @type {Record<string, string>} */
  const paint = { fill: `fill="${color}" stroke="none"`, cut: `stroke="${I.cut.color}" stroke-width="${I.cut.width}"`, dot: `fill="${color}" stroke="none"`, solid: `fill="${extra || color}" stroke="none"` };
  const body = I.glyphs[name].shapes.map((/** @type {any} */ sh) => `${shapeSvg(sh)}${sh.paint ? ` ${paint[sh.paint]}` : ''}/>`).join('');
  return `<g transform="translate(${num(x)} ${num(y)}) scale(${num(s)})" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
}

/* ------------------------------------------------------------------ drawing */

/**
 * The diagram as one SVG: static, then each flow's motion on top. A page draws it at options.scale of its own units (the
 * theme's page scale, through width and height), with ids prefixed options.idPrefix so several share a page.
 * @param {DiagramSpec} spec @param {DiagramKit} kit @param {{idPrefix?: string, scale?: number}} [options]
 */
export function renderDiagram(spec, kit, options = {}) {
  const { theme: T, metrics: M } = kit;
  const L = layoutDiagram(spec, kit);
  const id = options.idPrefix ?? `dg-${spec.id}`;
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
  defs.push(...Hd.plates.map((/** @type {any} */ p, /** @type {number} */ i) => grad(`${id}-plate${i + 1}`, p.face, 1, 1)));
  parts.push(`<g transform="translate(${Hd.icon.x} ${Hd.icon.y}) scale(${num(Hd.icon.size / 60)})">${plates(id, Hd.plates)}</g>`);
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
  // Each node and note is one named part (data-sp, data-id) the Spatial view reads; with several flows it sits inside its dg-part.
  const named = (kind, pid, body) => `<g data-sp="${kind}" data-id="${esc(pid)}">${body}</g>`;

  // Groups: an outline drawn as what the group declares it is (the theme's meanings), the label pill over its top edge, the caption.
  for (const g of L.groups) {
    const b = g.box;
    const dash = T.meanings.groups[g.means].dash;
    parts.push(`<rect x="${num(b.x)}" y="${num(b.y)}" width="${num(b.w)}" height="${num(b.h)}" rx="${T.group.radius}" fill="none" stroke="${T.group.stroke}" stroke-width="${T.group.width}"${dash.length ? ` stroke-dasharray="${dash.join(' ')}"` : ''} data-means="${g.means}"/>`);
  }

  // Edges under the cards: a soft glow, the line, the arrowhead, one part (data-edge) a page marks when a Reveal flow's code carries it.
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
  const F = T.edge.focus;
  for (const e of L.edges) {
    const d = roundedPath(e.line, T.edge.radius);
    const dash = T.meanings.edges[e.means].dash.length ? ` stroke-dasharray="${T.meanings.edges[e.means].dash.join(' ')}"` : '';
    // The mark (dg-focus-line), hidden until a page marks the edge (data-dg-marked): the edge again in the theme's focus color, its dash kept.
    parts.push(part(onEdge(e.id), `<g data-edge="${e.id}"><path d="${d}" fill="none" stroke="${T.edge.glow.color}" stroke-width="${T.edge.glow.width}" stroke-opacity="${T.edge.glow.opacity}" stroke-linecap="round" stroke-linejoin="round" filter="url(#${id}-edgeglow)"/>`
      + `<path id="${id}-edge-${e.id}" d="${d}" fill="none" stroke="${T.edge.color}" stroke-width="${T.edge.width}" stroke-linecap="round" stroke-linejoin="round"${dash} data-means="${e.means}"/>`
      + `<path d="${head(e)}" fill="${T.edge.color}" stroke="${T.edge.color}" stroke-width="1" stroke-linejoin="round"/>`
      + `<path class="dg-focus-line" visibility="hidden" d="${d}" fill="none" stroke="${F.color}" stroke-width="${F.width}" stroke-opacity="${F.opacity}" stroke-linecap="round" stroke-linejoin="round"${dash}/>`
      + `<path class="dg-focus-line" visibility="hidden" d="${head(e)}" fill="${F.color}" fill-opacity="${F.opacity}" stroke="${F.color}" stroke-width="1" stroke-linejoin="round"/></g>`));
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
    const ink = inkOf(T, n.icon, S.iconSize);
    parts.push(icon(n.icon, left - ink.left, middle - S.iconSize / 2, S.iconSize, t.icon, T, '', S.iconStroke ?? T.icons.stroke));
    const cap = capOf(M, S.text, T.node.weight);
    const first = middle - ((n.lines.length - 1) * S.lineHeight) / 2 + cap / 2 - (n.lines.length > 1 ? T.node.twoLineLift : 0);
    n.lines.forEach((line, i) => parts.push(`<text x="${num(left + ink.width + S.iconGap)}" y="${num(first + i * S.lineHeight)}" font-size="${S.text}" font-weight="${T.node.weight}" fill="${T.node.color}">${esc(line)}</text>`));
    n.tone = tone;
    parts.splice(start, parts.length - start, part(onNode(n.id), named('node', n.id, parts.slice(start).join(''))));
  }

  // Group labels over the dashed outline, and captions.
  for (const g of L.groups) {
    const b = g.labelBox;
    parts.push(`<rect x="${num(b.x)}" y="${num(b.y)}" width="${num(b.w)}" height="${num(b.h)}" rx="${GL.radius}" fill="url(#${id}-gl-fill)" stroke="url(#${id}-gl-stroke)" stroke-width="${GL.strokeWidth}"/>`);
    const gInk = inkOf(T, g.icon, GL.iconSize);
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
    const nInk = inkOf(T, note.icon, N.iconSize);
    const content = nInk.width + N.gap + textWidth(M, note.label, N.size, N.weight);
    const ix = cx(b) - content / 2 + (note.nudge?.[0] ?? 0);
    parts.push(icon(note.icon, ix - nInk.left, cy(b) - N.iconSize / 2, N.iconSize, N.icon, T));
    parts.push(`<text x="${num(ix + nInk.width + N.gap)}" y="${num(cy(b) + capOf(M, N.size, N.weight) / 2)}" font-size="${N.size}" font-weight="${N.weight}" fill="${N.color}">${esc(note.label)}</text>`);
    parts.splice(start, parts.length - start, part(onNode(note.node), named('note', note.node, parts.slice(start).join(''))));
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
    const lInk = inkOf(T, e.label.icon ?? T.edgeLabel.glyph, EL.iconSize);
    const content = lInk.width + EL.gap + textWidth(M, e.label.text, EL.size, EL.weight);
    const ix = cx(b) - content / 2;
    parts.push(icon(e.label.icon ?? T.edgeLabel.glyph, ix - lInk.left, cy(b) - EL.iconSize / 2, EL.iconSize, EL.icon[1], T, `url(#${id}-bolt)`));
    parts.push(`<text x="${num(ix + lInk.width + EL.gap)}" y="${num(cy(b) + capOf(M, EL.size, EL.weight) / 2)}" font-size="${EL.size}" font-weight="${EL.weight}" fill="${EL.color}">${esc(e.label.text)}</text>`);
    if (multi) parts.splice(start, parts.length - start, part(onEdge(e.id), parts.slice(start).join('')));
  }

  // The flow: a dot that travels it a step at a time, splitting where a step fans out and rejoining where one fans in, and the nodes
  // and notes it reaches light up.
  const D = T.motion.dot;
  const motion = `<defs><radialGradient id="${id}-halo"><stop offset="0" stop-color="${D.color}" stop-opacity=".9"/><stop offset=".35" stop-color="${D.color}" stop-opacity=".35"/><stop offset="1" stop-color="${D.color}" stop-opacity="0"/></radialGradient></defs>`
    + L.flows.map((/** @type {any} */ f, /** @type {number} */ i) => flowMotion(L, kit, id, f.steps, multi ? i + 1 : 0)).join('');

  const description = spec.description ?? describe(L);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L.W} ${L.H}" width="${num(L.W * (options.scale ?? 1))}" height="${num(L.H * (options.scale ?? 1))}" role="img" aria-labelledby="${id}-title ${id}-desc" class="dg" data-diagram="${esc(spec.id)}">`
    + `<title id="${id}-title">${esc(spec.title)}</title><desc id="${id}-desc">${esc(description)}</desc>`
    + `<defs>${defs.join('')}</defs>${parts.join('')}${motion}</svg>`;
}

/** SMIL key times must rise strictly: neighbours that would be equal are nudged apart by this much (a format rule, not a timing). */
const NUDGE = 0.0005;

/**
 * A flow's SMIL timeline, a step at a time: one period; every edge of a step sets out at the step's start and arrives at its end, the
 * step lasting as long as its longest edge, so the dot splits where a step fans out and rejoins where one fans in (AGENTS.md rule 7).
 * Each arrival lights its node and note once, each edge label as its step passes it. Every timing is the theme's (motion.timing; the
 * owner, 2026-11-20: parallelism and concurrency are data under contract, never literals).
 */
function flowMotion(L, kit, id, steps, index) {
  const { theme: T } = kit;
  const Mo = T.motion;
  const Ti = Mo.timing;
  const windows = [];
  let t = Ti.lead;
  for (const step of steps) {
    const es = step.map((eid) => L.edges.find((e) => e.id === eid)).filter(Boolean);
    if (!es.length) continue;
    const duration = Math.max(Ti.minStep, ...es.map((e) => pathLength(e.motion, T.edge.radius) / Mo.speed));
    windows.push({ es, start: t, end: t + duration });
    t += duration + Mo.dwell;
  }
  if (!windows.length) return '';
  const period = t - Mo.dwell + Mo.rest;
  const f = (s) => Math.min(1, Math.max(0, s / period));
  const keys = (...xs) => {
    /** @type {number[]} */
    const out = [];
    for (const x of xs) out.push(out.length ? Math.max(x, out[out.length - 1] + NUDGE) : x);
    return out.map((x) => Number(num(Math.min(1, x) * 10000)) / 10000).join(';');
  };
  const dur = `${num(period)}s`;
  const D = Mo.dot;
  const P = Ti.pulse;
  let out = index ? `<g class="dg-motion dg-flow" data-flow="${index}" aria-hidden="true">` : '<g class="dg-motion" aria-hidden="true">';

  // Pulses: the first step's sources as the dot sets out, then every node and note as a step arrives, once however many edges arrive.
  const pulse = (b, rx, at, extra = 0) => {
    const a = f(at - P.rise);
    const p = f(at + P.peak);
    const z = f(at + Mo.dwell + P.hold + extra);
    return `<rect x="${num(b.x)}" y="${num(b.y)}" width="${num(b.w)}" height="${num(b.h)}" rx="${num(rx)}" fill="none" stroke="${Mo.pulse.color}" stroke-width="${Mo.pulse.width}" opacity="0" filter="url(#${id}-pulse)"><animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" calcMode="linear" values="0;0;.95;0;0" keyTimes="${keys(0, a, p, z, 1)}"/></rect>`;
  };
  for (const from of new Set(windows[0].es.map((e) => e.from))) out += pulse(L.nodes.get(from).box, T.node.radius, windows[0].start - P.lead);
  for (const w of windows) {
    for (const to of new Set(w.es.map((e) => e.to))) {
      out += pulse(L.nodes.get(to).box, T.node.radius, w.end);
      for (const note of L.notes.filter((x) => x.node === to)) out += pulse(note.box, T.note.radius, w.end + P.noteDelay, P.noteHold);
    }
    for (const e of w.es.filter((x) => x.label)) out += pulse(e.label.box, e.label.box.h / 2, (w.start + w.end) / 2 - P.labelBefore, P.labelHold);
  }

  // Dots: a halo and a bright core on each edge's route, with a short trail behind; a step's dots share its window.
  const R = Ti.trail;
  const S = Ti.show;
  for (const w of windows) for (const e of w.es) {
    for (let k = D.trail; k >= 0; k--) {
      const lag = k * R.lag;
      const s = w.start + lag;
      const e2 = w.end + lag;
      const r = k ? D.radius * (1 - k * R.shrink) : D.radius;
      const op = k ? R.opacity - k * R.fade : 1;
      const timing = `dur="${dur}" repeatCount="indefinite" calcMode="linear"`;
      const move = `<animateMotion ${timing} keyPoints="0;0;1;1" keyTimes="${keys(0, f(s), f(e2), 1)}"><mpath href="#${id}-route-${e.id}"/></animateMotion>`;
      const show = `<animate attributeName="opacity" ${timing} values="0;0;${op};${op};0;0" keyTimes="${keys(0, f(s), f(s + S.fadeIn), f(e2 - S.fadeOut), f(e2 + S.after), 1)}"/>`;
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

/**
 * The diagram's flow as ordered steps, for a page's text version: each step the edges that move together (one, but for a fork or a
 * join), each edge with its ends, its label and what it means.
 */
export function steps(spec, kit) {
  const L = layoutDiagram(spec, kit);
  const name = (id) => L.nodes.get(id).label;
  const edge = (eid) => L.edges.find((e) => e.id === eid);
  const said = (e) => ({ id: e.id, from: name(e.from), to: name(e.to), label: e.label?.text ?? null, means: e.means });
  const walk = (flow) => flow.map(edge).filter(Boolean).map(said);
  return {
    groups: L.groups.map((g) => ({ label: g.label, detail: g.detail ?? null, nodes: g.nodes.map(name), caption: g.caption ?? null, means: g.means })),
    flow: walk(L.flow),
    flows: L.flows.map((f) => ({ id: f.id, label: f.label, unit: f.unit ?? null, steps: f.steps.map((step) => step.map(edge).filter(Boolean).map(said)) })),
    notes: L.notes.map((n) => ({ node: name(n.node), label: n.label })),
  };
}

