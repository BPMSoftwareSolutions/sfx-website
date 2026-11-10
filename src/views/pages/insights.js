// @ts-check
import { html, raw } from '../../lib/html.js';
import { layout } from '../layout.js';
import { pageHero, section, sectionHead, featureGrid, split, ctaBand, mockWindow } from '../components.js';

/*
 * Illustrative dashboard visuals (decorative product mock, not real data).
 * Series colors validated for the dark surface with the dataviz palette validator:
 *   people #7880e0, agents #199e70 (CVD ΔE 17.4, normal-vision ΔE 22.9, ≥3:1 contrast).
 * Colors are applied via classes in product.css (.p-viz .s-people / .s-agents).
 */

const WEEKS = ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8'];
const PEOPLE = [22, 24, 23, 25, 24, 26, 25, 27];
const AGENTS = [6, 8, 10, 12, 14, 15, 18, 19];
const CYCLE_DAYS = [5.1, 4.8, 4.6, 4.2, 3.9, 3.6, 3.4, 3.2];

const PLOT = { left: 30, right: 262, top: 12, base: 122 };

/** Path for a bar with 4px-rounded top (data end) and square base. */
function roundedTopBar(x, yTop, w, yBottom, r = 4) {
  const rr = Math.min(r, (yBottom - yTop) / 2, w / 2);
  return `M${x},${yBottom}V${yTop + rr}Q${x},${yTop} ${x + rr},${yTop}H${x + w - rr}Q${x + w},${yTop} ${x + w},${yTop + rr}V${yBottom}Z`;
}

/** Path for a horizontal bar with 4px-rounded right end and square left. */
function roundedRightBar(x, y, w, h, r = 4) {
  const rr = Math.min(r, h / 2, w / 2);
  return `M${x},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h - rr}Q${x + w},${y + h} ${x + w - rr},${y + h}H${x}Z`;
}

const f1 = (n) => Math.round(n * 10) / 10;

function throughputChart() {
  const max = 50;
  const h = (v) => (v / max) * (PLOT.base - PLOT.top);
  const slot = (PLOT.right - PLOT.left) / WEEKS.length;
  const bw = 16;
  const gap = 2;
  let marks = '';
  WEEKS.forEach((wk, i) => {
    const x = f1(PLOT.left + i * slot + (slot - bw) / 2);
    const hp = h(PEOPLE[i]);
    const ha = h(AGENTS[i]);
    const yPeople = f1(PLOT.base - hp);
    marks += `<rect class="s-people" x="${x}" y="${yPeople}" width="${bw}" height="${f1(hp)}"/>`;
    const agentsBottom = f1(PLOT.base - hp - gap);
    const agentsTop = f1(PLOT.base - hp - ha);
    marks += `<path class="s-agents" d="${roundedTopBar(x, agentsTop, bw, agentsBottom)}"/>`;
    if (i % 2 === 0) marks += `<text class="axis" x="${f1(x + bw / 2)}" y="${PLOT.base + 14}" text-anchor="middle">${wk}</text>`;
  });
  const grid = [0, 25, 50]
    .map((v) => {
      const y = f1(PLOT.base - h(v));
      return `<line class="grid" x1="${PLOT.left}" x2="${PLOT.right}" y1="${y}" y2="${y}"/><text class="axis" x="${PLOT.left - 6}" y="${y + 3}" text-anchor="end">${v}</text>`;
    })
    .join('');
  const last = WEEKS.length - 1;
  const lastX = PLOT.left + last * slot + (slot - bw) / 2 + bw + 6;
  const labels =
    `<text class="dlabel" x="${f1(lastX)}" y="${f1(PLOT.base - h(PEOPLE[last]) / 2 + 3)}">People ${PEOPLE[last]}</text>` +
    `<text class="dlabel" x="${f1(lastX)}" y="${f1(PLOT.base - h(PEOPLE[last]) - h(AGENTS[last]) / 2 + 3)}">Agents ${AGENTS[last]}</text>`;
  return raw(`<svg class="p-viz" viewBox="0 0 320 140" aria-hidden="true">${grid}${marks}${labels}</svg>`);
}

function cycleTimeChart() {
  const max = 6;
  const y = (v) => f1(PLOT.base - (v / max) * (PLOT.base - PLOT.top));
  const step = (PLOT.right - PLOT.left) / (CYCLE_DAYS.length - 1);
  const pts = CYCLE_DAYS.map((v, i) => `${f1(PLOT.left + i * step)},${y(v)}`).join(' ');
  const grid = [0, 3, 6]
    .map(
      (v) =>
        `<line class="grid" x1="${PLOT.left}" x2="${PLOT.right}" y1="${y(v)}" y2="${y(v)}"/><text class="axis" x="${PLOT.left - 6}" y="${y(v) + 3}" text-anchor="end">${v}d</text>`
    )
    .join('');
  const lx = PLOT.right;
  const ly = y(CYCLE_DAYS[CYCLE_DAYS.length - 1]);
  return raw(
    `<svg class="p-viz" viewBox="0 0 320 140" aria-hidden="true">${grid}` +
      `<polyline class="s-line" points="${pts}"/>` +
      `<circle class="s-marker" cx="${lx}" cy="${ly}" r="4"/>` +
      `<text class="dlabel" x="${lx + 8}" y="${ly + 4}">${CYCLE_DAYS[CYCLE_DAYS.length - 1]}d</text>` +
      `<text class="axis" x="${PLOT.left}" y="${PLOT.base + 14}">W1</text><text class="axis" x="${PLOT.right}" y="${PLOT.base + 14}" text-anchor="end">W8</text>` +
      `</svg>`
  );
}

function bottleneckChart() {
  const rows = [
    ['Triage', 0.4],
    ['Spec', 1.1],
    ['Build', 1.6],
    ['Review', 2.3],
  ];
  const x0 = 70;
  const maxW = 145; // leaves room for the "· longest wait" label inside the 320 viewBox
  const max = 2.5;
  let out = '';
  rows.forEach(([label, v], i) => {
    const yy = 10 + i * 28;
    const w = f1((Number(v) / max) * maxW);
    out += `<text class="axis-strong" x="${x0 - 10}" y="${yy + 10}" text-anchor="end">${label}</text>`;
    out += `<path class="s-people" d="${roundedRightBar(x0, yy, w, 13)}"/>`;
    out += `<text class="dlabel" x="${f1(x0 + w + 6)}" y="${yy + 10}">${v}d${i === rows.length - 1 ? ' · longest wait' : ''}</text>`;
  });
  return raw(`<svg class="p-viz" viewBox="0 0 320 120" aria-hidden="true"><line class="grid" x1="${x0}" x2="${x0}" y1="4" y2="118"/>${out}</svg>`);
}

function dashboardMock() {
  const tiles = [
    { label: 'Cycle time (median)', value: '3.2 days', delta: '↓ 0.4 vs last cycle' },
    { label: 'Throughput', value: '46 / week', delta: '↑ 6 vs last cycle' },
    { label: 'Agent contribution', value: '41%', delta: 'of closed issues' },
    { label: 'Evidence coverage', value: '94%', delta: 'of merged changes' },
  ];
  return mockWindow({
    title: 'sidefx / insights (illustrative data)',
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <div class="p-dash-tiles">
    ${tiles.map((t) => html`<div class="p-tile"><span class="p-tile-label">${t.label}</span><span class="p-tile-value">${t.value}</span><span class="p-tile-delta">${t.delta}</span></div>`)}
  </div>
  <div class="p-dash-charts">
    <div class="p-chart">
      <div class="p-chart-head"><span class="p-chart-title">Issues closed per week</span>
        <span class="p-legend"><span class="p-key people">People</span><span class="p-key agents">Agents</span></span></div>
      ${throughputChart()}
    </div>
    <div class="p-chart">
      <div class="p-chart-head"><span class="p-chart-title">Cycle time, median days</span></div>
      ${cycleTimeChart()}
    </div>
  </div>
</div>`,
  });
}

function bottleneckMock() {
  return mockWindow({
    title: 'sidefx / insights / flow (illustrative data)',
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <div class="p-chart">
    <div class="p-chart-head"><span class="p-chart-title">Median wait before each stage</span></div>
    ${bottleneckChart()}
  </div>
  <div class="p-mock-foot"><span class="p-chip warn">Review is the constraint this cycle</span><span>3 changes waiting on one reviewer</span></div>
</div>`,
  });
}

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const body = html`
${pageHero({
  kicker: 'Insights',
  title: 'See how work actually flows',
  sub: 'Cycle time, throughput, agent contribution and evidence coverage — computed from what really happened, not from what someone remembered to update.',
  actions: [
    { href: '/get-started', label: 'Get started' },
    { href: '#metrics', label: 'Explore the metrics', variant: 'ghost' },
  ],
  visual: html`${dashboardMock()}<p class="p-note">Illustrative data. Your dashboards are computed from your own receipts.</p>`,
})}

${section({
  id: 'metrics',
  body: html`${sectionHead({
    kicker: 'Metrics that matter',
    title: 'Four numbers that tell you how the system is doing',
    sub: 'Each one drills down to the issues, receipts and decisions behind it.',
  })}
  ${featureGrid(
    [
      { icon: 'clock', title: 'Cycle time', text: 'From accepted to shipped, per team, project and agent — with the slowest stage called out.' },
      { icon: 'chart', title: 'Throughput', text: 'Issues closed per cycle, split by who did the work, so capacity planning reflects reality.' },
      { icon: 'agent', title: 'Agent contribution', text: 'What your agents delivered, how often their work passed review first time, and where they needed help.' },
      { icon: 'shield', title: 'Evidence coverage', text: 'The share of merged changes with complete receipts — and a list of the ones that are missing evidence.' },
    ],
    { cols: 4 }
  )}`,
})}

${section({
  id: 'bottlenecks',
  body: html`${sectionHead({
    kicker: 'Flow',
    title: 'Find the bottleneck before it finds you',
  })}
  ${split({
    title: 'See where work waits, not just where it is',
    text: 'SideFX measures the time work spends waiting between stages — for triage, for a spec, for a reviewer. When one stage starts to dominate, you see it while there is still time to rebalance the cycle.',
    bullets: [
      'Waiting time by stage, team and reviewer',
      'Alerts when a stage exceeds the target you set',
      html`Routing changes you can trial in <a href="/intake">Intake</a> and measure here`,
    ],
    visual: bottleneckMock(),
  })}`,
})}

${section({
  id: 'trust',
  body: html`${sectionHead({
    kicker: 'Built on receipts',
    title: 'Numbers you can defend',
    sub: 'Every metric is derived from the same receipts that record the work itself.',
  })}
  ${featureGrid([
    {
      icon: 'receipt',
      title: 'Observed, not reported',
      text: 'No status meetings feeding a spreadsheet. Metrics come from the events and evidence the work produced.',
    },
    {
      icon: 'users',
      title: 'People and agents, side by side',
      text: html`Compare like with like: the same contracts and gates apply to everyone. Learn more about <a href="/agents">agents in SideFX</a>.`,
    },
    {
      icon: 'eye',
      title: 'Views for every audience',
      text: 'Save views for a team, an initiative or the leadership review, and share them without exporting a thing.',
    },
  ])}`,
})}

${ctaBand({
  title: 'Measure the system, not the people in it.',
  sub: 'Connect your first team and get a baseline from your own history.',
})}
`;
  return layout(ctx, { body, styles: ['/css/product.css'] });
}
