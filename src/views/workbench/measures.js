// @ts-check
/**
 * The measures (docs/incident-operations-plan.md 6.3 screen 20; RI15, RD12, LR2): the health track's view. The six
 * measures side by side, each with its count, the service's and the rehearsals' apart (never summed, never one score),
 * from the latest kept evaluation that answers them, said to be as read (whose approved run, when, its digest); then each
 * kept evaluation over time, counted: a small multiple per measure and cohort (a column per evaluation, its own scale,
 * counts not rates), with the same counts as a table. No evaluation kept: none has been made (7.4).
 *
 * Interface: measuresSection(s, nextId); s: the health part's serviceLevels (its measures block). The measures are frame
 * members of the kept evaluation (workbench/evaluation measures), not record codes, so the frame draws them (RI12).
 */
import { html, cx } from '../../lib/html.js';
import { fill, fillHtml } from './copy.js';
import { icon } from './icons.js';
import { time, duration } from './format.js';
import { absence, asRead, opsCopy, rehearsalBand, stateMark } from './operations-frame.js';
import { counted, section } from './signals.js';

const SIX = /** @type {const} */ (['attainment', 'recognition', 'response', 'restoration', 'repeated', 'rehearsals']);
const ICONS = /** @type {Record<string, string>} */ ({ attainment: 'target', recognition: 'signal', response: 'act', restoration: 'restoration', repeated: 'loop', rehearsals: 'rehearsal' });

/** A share, one decimal. @param {number} x */
const pct = (x) => `${(Math.round(x * 1000) / 10).toLocaleString('en-US', { maximumFractionDigits: 1 })}%`;

/** One measure's tile: its value with its count, never a composite. @param {string} key @param {any} m */
function tile(key, m) {
  const M = opsCopy.health.measures;
  let value;
  let small = '';
  if (Number.isInteger(m.eligible)) {
    value = html`<b>${m.good.toLocaleString('en-US')}</b><span>${fill(M.ofEligible, { eligible: m.eligible.toLocaleString('en-US') })}</span>`;
    small = m.eligible ? fill(M.share, { share: pct(m.good / m.eligible) }) : M.emptyCohort;
  } else if (Array.isArray(m.values)) {
    value = m.values.length ? html`${m.values.map((/** @type {number} */ v, /** @type {number} */ i) => html`${i ? html`<i aria-hidden="true">·</i>` : ''}<b>${duration(v)}</b>`)}` : html`<b>${m.count.toLocaleString('en-US')}</b>`;
    small = m.values.length > 1 ? fill(M.eachShown, { count: m.count.toLocaleString('en-US') }) : counted(m.count, M.countOne, M.countMany);
  } else {
    value = html`<b>${m.count.toLocaleString('en-US')}</b>`;
  }
  return html`<article class="wb-hl-m"><h3>${icon(ICONS[key], 'wb-i-xs')}${M.six[key]}</h3><p class="wb-hl-m-v">${value}</p>${small ? html`<p class="wb-hl-m-n">${small}</p>` : ''}${m.note ? html`<p class="wb-hl-m-note">${m.note}</p>` : ''}</article>`;
}

/** One cohort's six, apart from the other's (RI15). @param {'service'|'rehearsal'} cohort @param {any} six */
function cohortBlock(cohort, six) {
  const M = opsCopy.health.measures;
  return html`<section class="${cx('wb-hl-cohort', `wb-hl-cohort-${cohort}`)}" aria-label="${M.cohorts[cohort]}">
    <div class="wb-section-h wbm-wrap"><h2>${M.cohorts[cohort]}</h2>${cohort === 'rehearsal' ? stateMark('rehearsal') : ''}</div>
    ${cohort === 'rehearsal' ? rehearsalBand() : ''}
    <div class="wb-hl-six">${SIX.map((k) => tile(k, six[k]))}</div>
  </section>`;
}

/** A round top for the axis: 1, 2, 2.5 or 5 times a power of ten. @param {number} m */
const niceMax = (m) => {
  if (!(m > 0)) return 1;
  if (m <= 5) return Math.ceil(m);
  const p = 10 ** Math.floor(Math.log10(m));
  for (const k of [1, 2, 2.5, 5, 10]) if (m <= k * p) return k * p;
  return 10 * p;
};

/**
 * One small multiple: a column per kept evaluation, one series, its own scale; the latest and the largest labelled; every
 * column a focus target with its value (no script: its tip shows on hover and focus).
 * @param {number[]} values @param {string[]} labels @param {{aria: string, hatch: boolean, id: string}} o
 */
function columns(values, labels, o) {
  const W = 300; const H = 158; const L = 30; const R = 10; const T = 28; const B = 26;
  const pw = W - L - R; const ph = H - T - B; const base = T + ph; const n = values.length;
  const max = Math.max(0, ...values); const top = niceMax(max);
  const band = pw / Math.max(n, 1); const bw = Math.min(24, band * 0.5);
  const yOf = (/** @type {number} */ x) => base - (x / top) * ph;
  const iMax = values.indexOf(max);
  const f = (/** @type {number} */ x) => x.toFixed(2);
  const cols = values.map((x, i) => {
    const cx0 = L + band * i + band / 2; const bx = cx0 - bw / 2; const h = (x / top) * ph;
    const r = Math.min(4, h, bw / 2); const t = base - h;
    const d = `M${f(bx)},${base}V${f(t + r)}Q${f(bx)},${f(t)} ${f(bx + r)},${f(t)}H${f(bx + bw - r)}Q${f(bx + bw)},${f(t)} ${f(bx + bw)},${f(t + r)}V${base}Z`;
    const mark = x > 0
      ? html`<path class="wb-hl-bar" d="${d}"/>${o.hatch ? html`<path class="wb-hl-hatch" fill="url(#${o.id})" d="${d}"/>` : ''}`
      : html`<rect class="wb-hl-zero" x="${f(bx)}" y="${base - 2}" width="${f(bw)}" height="2" rx="1"/>`;
    const v = x.toLocaleString('en-US');
    const tw = Math.round((v.length + labels[i].length) * 6.3 + 26);
    const tx = Math.min(Math.max(cx0 - tw / 2, 1), W - tw - 1);
    const label = (i === n - 1 || (i === iMax && x > 0)) ? html`<text class="wb-hl-val" x="${f(cx0)}" y="${f(yOf(x) - 7)}" text-anchor="middle">${v}</text>` : '';
    return html`<g class="wb-hl-col" tabindex="0" role="img" aria-label="${`${labels[i]}: ${v}`}"><rect class="wb-hl-hit" x="${f(L + band * i + 2)}" y="${T - 6}" width="${f(band - 4)}" height="${ph + 8}" rx="6"/>${mark}${label}<text class="wb-hl-xl" x="${f(cx0)}" y="${H - 8}" text-anchor="middle">${labels[i]}</text>
      <g class="wb-hl-tip" aria-hidden="true"><rect x="${f(tx)}" y="1" width="${tw}" height="22" rx="6"/><text x="${f(tx + 9)}" y="16"><tspan class="wb-hl-tip-v">${v}</tspan><tspan dx="7">${labels[i]}</tspan></text></g></g>`;
  });
  const defs = o.hatch ? html`<defs><pattern id="${o.id}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line class="wb-hl-hatch-l" x1="0" y1="0" x2="0" y2="5"/></pattern></defs>` : '';
  return html`<svg class="wb-hl-cols" viewBox="0 0 ${W} ${H}" role="group" aria-label="${o.aria}">${defs}<line class="wb-hl-grid" x1="${L}" x2="${W - R}" y1="${yOf(top)}" y2="${yOf(top)}"/><line class="wb-hl-axis" x1="${L}" x2="${W - R}" y1="${base}" y2="${base}"/><text class="wb-hl-tick" x="${L - 7}" y="${yOf(top) + 4}" text-anchor="end">${top.toLocaleString('en-US')}</text><text class="wb-hl-tick" x="${L - 7}" y="${base + 4}" text-anchor="end">0</text>${cols}</svg>`;
}

/**
 * Each kept evaluation over time, counted (oldest first along the axis): a small multiple per measure and cohort, and the
 * same counts as a table. An evaluation that answered no measures is a column at no value, said in the table.
 * @param {any[]} history newest first
 */
function overTime(history) {
  const M = opsCopy.health.measures;
  const rows = history.slice().reverse();
  const labels = rows.map((h) => fill(M.evaluationN, { n: h.sequence }));
  /** @type {{cohort: 'service'|'rehearsal', key: string, values: number[]}[]} */
  const series = [];
  for (const cohort of /** @type {const} */ (['service', 'rehearsal'])) for (const key of SIX) series.push({ cohort, key, values: rows.map((h) => h.measures?.[cohort]?.[key]?.count ?? 0) });
  // Only evaluations that answered the measures are drawn as columns: one that answered none is never a zero (RI5).
  const drawn = rows.map((h, j) => (h.measures ? j : -1)).filter((j) => j >= 0);
  const mults = drawn.length < 2 ? '' : html`<div class="wb-hl-mults">${series.map((x, i) => {
    const values = drawn.map((j) => x.values[j]);
    const marks = drawn.map((j) => labels[j]);
    const rh = x.cohort === 'rehearsal';
    return html`<figure class="${cx('wb-hl-mult', rh && 'wb-hl-mult-rh')}"><figcaption><b>${M.six[x.key]}</b>${rh ? stateMark('rehearsal') : html`<span class="wb-hl-coh">${M.cohorts.service}</span>`}</figcaption>${columns(values, marks, { hatch: rh, id: `wb-hl-hatch-${i}`, aria: fill(M.chartAria, { measure: M.six[x.key], cohort: M.cohorts[x.cohort], values: values.map((v, j) => `${marks[j]} ${v}`).join(', ') }) })}</figure>`;
  })}</div>`;
  const table = html`<details class="wbm-more wb-hl-tview"><summary>${M.asTable}</summary><div class="wb-tbl-wrap"><table class="wb-tbl"><thead><tr><th scope="col">${M.evaluation}</th><th scope="col">${M.windowEnds}</th>${series.map((x) => html`<th scope="col" class="wb-n">${M.six[x.key]}${x.cohort === 'rehearsal' ? html` · ${M.cohorts.rehearsal}` : ''}</th>`)}</tr></thead><tbody>${rows.map((h, j) => html`<tr><td>${labels[j]}</td><td>${h.window ? time(h.window.to) : time(h.readAt)}</td>${h.measures ? series.map((x) => html`<td class="wb-n">${x.values[j].toLocaleString('en-US')}</td>`) : html`<td colspan="${series.length}">${M.noMeasuresRow}</td>`}</tr>`)}</tbody></table></div></details>`;
  return html`${mults}${table}`;
}

/**
 * The Measures section (screen 20).
 * @param {any} s the health part's serviceLevels
 */
export function measuresSection(s) {
  const M = opsCopy.health.measures;
  const m = s.measures;
  if (m.state === 'not-declared') return absence('not-declared', { title: M.noneTitle, text: opsCopy.health.noMeasures });
  if (m.state !== 'as-read' && m.state !== 'none') return absence(m.state);
  const history = m.history ?? [];
  const head = html`<div class="wb-hl-mhead"><p class="wbm-tab-lede">${M.lede}</p>
    ${m.window ? html`<p class="wb-hl-mwin"><span class="wb-rc">${icon('calendar', 'wb-i-xs')}${fillHtml(M.window, { from: time(m.window.from), to: time(m.window.to) })}</span></p>` : ''}
    ${asRead(m.asRead)}</div>`;
  const current = m.state === 'as-read' ? html`${cohortBlock('service', m.measures.service)}${cohortBlock('rehearsal', m.measures.rehearsal)}` : absence('none', { title: M.notAnsweredTitle, text: M.notAnswered });
  return html`${head}${current}
    ${history.length ? section(M.overTime, overTime(history), { aside: fill(M.overTimeAside, { count: history.length }) }) : ''}`;
}
