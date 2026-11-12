// @ts-check
/**
 * The review panel's Basis tab (docs/gcp-integration-plan.md 6.7, J4; screen 7): what produced the delivered result,
 * from the run's retained evidence (view review.basis). Rows are grouped by the part of the lineage their key names
 * (request, route, sources, review, renderer, presentation, delivery, anything else), in the copy's order of those
 * parts; each row's label and value are the run's own (X1), and a row is there only when the outcome or the graph
 * carried it (X8). The five questions' marks attach to the parts whose rows answer them. Opening the tab ran nothing.
 */
import { html } from '../../lib/html.js';
import { ui, fillHtml } from './copy.js';
import { icon } from './icons.js';
import { time, shortDigest } from './format.js';
import { copyButton } from './outcome.js';

/** Each lineage part's icon and tint (journey basisRow key). */
const PART = /** @type {Record<string, {icon: string, tint: string}>} */ ({
  request: { icon: 'user', tint: 'wb-tint-0' },
  route: { icon: 'route', tint: 'wb-tint-0' },
  source: { icon: 'statement', tint: 'wb-tint-1' },
  review: { icon: 'contract', tint: 'wb-tint-0' },
  renderer: { icon: 'cube', tint: 'wb-tint-3' },
  profile: { icon: 'page', tint: 'wb-tint-0' },
  delivery: { icon: 'verified', tint: 'wb-tint-1' },
  other: { icon: 'info', tint: 'wb-tint-more' },
});

/** @param {any} row */
const rowView = (row) => html`<div class="wb-lin-item">
  <div class="wb-lin-h"><b>${row.label}</b></div>
  <p class="wb-lin-d">${row.value}</p>
  ${row.digest || row.at
    ? html`<div class="wb-lin-chips">${row.digest ? html`<span class="wb-rc" title="${row.digest}">${icon('digest', 'wb-i-xs')}<code>${shortDigest(row.digest)}</code>${copyButton(row.digest, row.label)}</span>` : ''}${row.at ? html`<span class="wb-rc">${icon('clock', 'wb-i-xs')}${time(row.at)}</span>` : ''}</div>`
    : ''}
</div>`;

/** @param {'quiet'|'warn'} tone @param {string} ic @param {unknown} text */
export const panelNote = (tone, ic, text) => html`<div class="wb-note wb-note-${tone}">${icon(ic, 'wb-i-sm')}<div class="wb-note-body"><p>${text}</p></div></div>`;

/** The Basis tab's body. @param {any} r view review */
export function basisTab(r) {
  const b = r.basis;
  /** @type {string[]} */
  const parts = Object.keys(ui.basis.keys);
  const groups = parts
    .map((key) => ({ key, rows: b.rows.filter((/** @type {any} */ row) => row.key === key) }))
    .filter((g) => g.rows.length);
  const shown = b.state === 'ok' || b.state === 'partial';
  return html`<section class="wb-rd-sec" aria-labelledby="wb-basis-h">
    <div class="wb-rd-h"><h3 id="wb-basis-h">${ui.basis.title}</h3><span>${ui.basis.sub}${b.readAt ? html` · ${fillHtml(ui.basis.readAt, { time: time(b.readAt) })}` : ''}</span></div>
    ${shown ? html`<p class="wb-rd-lede">${ui.basis.lede}</p>` : ''}
    ${b.state === 'ok' ? '' : panelNote(b.state === 'partial' ? 'warn' : 'quiet', b.state === 'partial' ? 'alert' : 'info', ui.basis.state[b.state] ?? b.state)}
    ${shown && !groups.length ? panelNote('quiet', 'info', ui.basis.empty) : ''}
    ${groups.length
      ? html`<ol class="wb-lin">${groups.map((g) => {
          const part = PART[g.key] ?? PART.other;
          const question = ui.basis.questions[g.key];
          return html`<li class="wb-lin-row ${part.tint}"><span class="wb-lin-ico" aria-hidden="true">${icon(part.icon, 'wb-i-sm')}</span><div class="wb-lin-card">
            <div class="wb-lin-h"><span class="wb-eyebrow">${ui.basis.keys[g.key] ?? g.key}</span>${question ? html`<span class="wb-q-ans">${icon('target', 'wb-i-xs')}${question}</span>` : ''}</div>
            ${g.rows.map(rowView)}
          </div></li>`;
        })}</ol>`
      : ''}
    ${b.truncated ? html`<p class="wb-trunc">${icon('alert', 'wb-i-xs')}<span>${ui.basis.truncated}</span></p>` : ''}
    ${shown ? html`<p class="wb-basis-note">${icon('lock', 'wb-i-sm')}<span>${ui.basis.note}</span></p>` : ''}
  </section>`;
}
