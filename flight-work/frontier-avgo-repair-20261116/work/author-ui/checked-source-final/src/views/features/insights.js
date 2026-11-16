// @ts-check
/*
 * Insights illustrations (decorative product mock, not real data). Series data and labels come from
 * the page content; chart geometry lives here.
 * Series colors validated for the dark surface with the dataviz palette validator:
 *   people #7880e0, agents #199e70 (CVD ΔE 17.4, normal-vision ΔE 22.9, ≥3:1 contrast).
 * Colors are applied via classes in product.css (.p-viz .s-people / .s-agents).
 * Contracts: contracts/content/features/{dashboard-mock,bottleneck-mock}.schema.json
 */
import { html, raw, escapeHtml } from '../../lib/html.js';
import { mockWindow } from '../components.js';

const PLOT = { left: 30, right: 262, top: 12, base: 122 };

/** Path for a bar with 4px-rounded top (data end) and square base. */
function roundedTopBar(/** @type {number} */ x, /** @type {number} */ yTop, /** @type {number} */ w, /** @type {number} */ yBottom, r = 4) {
  const rr = Math.min(r, (yBottom - yTop) / 2, w / 2);
  return `M${x},${yBottom}V${yTop + rr}Q${x},${yTop} ${x + rr},${yTop}H${x + w - rr}Q${x + w},${yTop} ${x + w},${yTop + rr}V${yBottom}Z`;
}

/** Path for a horizontal bar with 4px-rounded right end and square left. */
function roundedRightBar(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, r = 4) {
  const rr = Math.min(r, h / 2, w / 2);
  return `M${x},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h - rr}Q${x + w},${y + h} ${x + w - rr},${y + h}H${x}Z`;
}

const f1 = (/** @type {number} */ n) => Math.round(n * 10) / 10;
const t = escapeHtml;

/**
 * @typedef {{weeks: string[], people: number[], agents: number[], peopleLabel: string, agentsLabel: string}} Throughput
 */

/** @param {Throughput} d */
function throughputChart(d) {
  const max = 50;
  const h = (/** @type {number} */ v) => (v / max) * (PLOT.base - PLOT.top);
  const slot = (PLOT.right - PLOT.left) / d.weeks.length;
  const bw = 16;
  const gap = 2;
  let marks = '';
  d.weeks.forEach((wk, i) => {
    const x = f1(PLOT.left + i * slot + (slot - bw) / 2);
    const hp = h(d.people[i]);
    const ha = h(d.agents[i]);
    const yPeople = f1(PLOT.base - hp);
    marks += `<rect class="s-people" x="${x}" y="${yPeople}" width="${bw}" height="${f1(hp)}"/>`;
    const agentsBottom = f1(PLOT.base - hp - gap);
    const agentsTop = f1(PLOT.base - hp - ha);
    marks += `<path class="s-agents" d="${roundedTopBar(x, agentsTop, bw, agentsBottom)}"/>`;
    if (i % 2 === 0) marks += `<text class="axis" x="${f1(x + bw / 2)}" y="${PLOT.base + 14}" text-anchor="middle">${t(wk)}</text>`;
  });
  const grid = [0, 25, 50]
    .map((v) => {
      const y = f1(PLOT.base - h(v));
      return `<line class="grid" x1="${PLOT.left}" x2="${PLOT.right}" y1="${y}" y2="${y}"/><text class="axis" x="${PLOT.left - 6}" y="${y + 3}" text-anchor="end">${v}</text>`;
    })
    .join('');
  const last = d.weeks.length - 1;
  const lastX = PLOT.left + last * slot + (slot - bw) / 2 + bw + 6;
  const labels =
    `<text class="dlabel" x="${f1(lastX)}" y="${f1(PLOT.base - h(d.people[last]) / 2 + 3)}">${t(d.peopleLabel)} ${d.people[last]}</text>` +
    `<text class="dlabel" x="${f1(lastX)}" y="${f1(PLOT.base - h(d.people[last]) - h(d.agents[last]) / 2 + 3)}">${t(d.agentsLabel)} ${d.agents[last]}</text>`;
  return raw(`<svg class="p-viz" viewBox="0 0 320 140" aria-hidden="true">${grid}${marks}${labels}</svg>`);
}

/** @param {{days: number[], unit: string, startLabel: string, endLabel: string}} d */
function cycleTimeChart(d) {
  const max = 6;
  const y = (/** @type {number} */ v) => f1(PLOT.base - (v / max) * (PLOT.base - PLOT.top));
  const step = (PLOT.right - PLOT.left) / (d.days.length - 1);
  const pts = d.days.map((v, i) => `${f1(PLOT.left + i * step)},${y(v)}`).join(' ');
  const u = t(d.unit);
  const grid = [0, 3, 6]
    .map(
      (v) =>
        `<line class="grid" x1="${PLOT.left}" x2="${PLOT.right}" y1="${y(v)}" y2="${y(v)}"/><text class="axis" x="${PLOT.left - 6}" y="${y(v) + 3}" text-anchor="end">${v}${u}</text>`
    )
    .join('');
  const lx = PLOT.right;
  const ly = y(d.days[d.days.length - 1]);
  return raw(
    `<svg class="p-viz" viewBox="0 0 320 140" aria-hidden="true">${grid}` +
      `<polyline class="s-line" points="${pts}"/>` +
      `<circle class="s-marker" cx="${lx}" cy="${ly}" r="4"/>` +
      `<text class="dlabel" x="${lx + 8}" y="${ly + 4}">${d.days[d.days.length - 1]}${u}</text>` +
      `<text class="axis" x="${PLOT.left}" y="${PLOT.base + 14}">${t(d.startLabel)}</text><text class="axis" x="${PLOT.right}" y="${PLOT.base + 14}" text-anchor="end">${t(d.endLabel)}</text>` +
      `</svg>`
  );
}

/** @param {{rows: {label: string, value: number}[], unit: string, lastNote: string}} d */
function bottleneckChart(d) {
  const x0 = 70;
  const maxW = 145; // leaves room for the last-row note inside the 320 viewBox
  const max = 2.5;
  let out = '';
  d.rows.forEach(({ label, value }, i) => {
    const yy = 10 + i * 28;
    const w = f1((value / max) * maxW);
    out += `<text class="axis-strong" x="${x0 - 10}" y="${yy + 10}" text-anchor="end">${t(label)}</text>`;
    out += `<path class="s-people" d="${roundedRightBar(x0, yy, w, 13)}"/>`;
    out += `<text class="dlabel" x="${f1(x0 + w + 6)}" y="${yy + 10}">${value}${t(d.unit)}${i === d.rows.length - 1 ? ` · ${t(d.lastNote)}` : ''}</text>`;
  });
  return raw(`<svg class="p-viz" viewBox="0 0 320 120" aria-hidden="true"><line class="grid" x1="${x0}" x2="${x0}" y1="4" y2="118"/>${out}</svg>`);
}

/**
 * Dashboard mock (tiles + throughput and cycle-time charts) with a caption below it.
 * @param {{windowTitle: string, tiles: {label: string, value: string, delta: string}[], throughput: Throughput & {title: string}, cycle: {title: string, days: number[], unit: string}, note: string}} p
 */
export function dashboardMock(p) {
  const weeks = p.throughput.weeks;
  const mock = mockWindow({
    title: p.windowTitle,
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <div class="p-dash-tiles">
    ${p.tiles.map((tile) => html`<div class="p-tile"><span class="p-tile-label">${tile.label}</span><span class="p-tile-value">${tile.value}</span><span class="p-tile-delta">${tile.delta}</span></div>`)}
  </div>
  <div class="p-dash-charts">
    <div class="p-chart">
      <div class="p-chart-head"><span class="p-chart-title">${p.throughput.title}</span>
        <span class="p-legend"><span class="p-key people">${p.throughput.peopleLabel}</span><span class="p-key agents">${p.throughput.agentsLabel}</span></span></div>
      ${throughputChart(p.throughput)}
    </div>
    <div class="p-chart">
      <div class="p-chart-head"><span class="p-chart-title">${p.cycle.title}</span></div>
      ${cycleTimeChart({ days: p.cycle.days, unit: p.cycle.unit, startLabel: weeks[0], endLabel: weeks[weeks.length - 1] })}
    </div>
  </div>
</div>`,
  });
  return html`${mock}<p class="p-note">${p.note}</p>`;
}

/**
 * Bottleneck mock: median wait before each stage, with a footer.
 * @param {{windowTitle: string, title: string, rows: {label: string, value: number}[], unit: string, lastNote: string, foot: {chips: {text: string, tone?: string}[], text?: string}}} p
 */
export function bottleneckMock(p) {
  return mockWindow({
    title: p.windowTitle,
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <div class="p-chart">
    <div class="p-chart-head"><span class="p-chart-title">${p.title}</span></div>
    ${bottleneckChart(p)}
  </div>
  <div class="p-mock-foot">${p.foot.chips.map((c) => html`<span class="${c.tone ? `p-chip ${c.tone}` : 'p-chip'}">${c.text}</span>`)}${p.foot.text ? html`<span>${p.foot.text}</span>` : ''}</div>
</div>`,
  });
}
