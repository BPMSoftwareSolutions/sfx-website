// @ts-check
/**
 * Estate readings (docs/sfx-api-integration-plan.md, Phase 2): every reading kind src/policy/estate-readings.json
 * declares, with the request it makes and how its value is computed; its latest reading, the one public pages
 * render, with its provenance (when it was observed, the digest of the API's answer, who captured it, from
 * where); its history; and a capture form. A capture reads the SideFX API with the editor's own session, so the
 * page says plainly when it can't: SideFX sign-in is off, or the viewer has no SideFX session.
 * ctx.data: contracts/cms/editor-view.schema.json#/$defs/readings.
 */
import { html } from '../../lib/html.js';
import { actorName, copy, editorPage, fill, formatDate, generalErrors, paths, tokenInput } from '../admin/editor.js';

const t = copy.readings;

/**
 * @typedef {import('../../server/cms/readings.js').Reading} Reading
 * @typedef {import('../../server/cms/readings.js').KindView & {history: Reading[]}} KindData
 */

/** A reading's value as shown: numbers with digit grouping, everything else as stored. @param {string | number | boolean} v */
const shown = (v) => (typeof v === 'number' ? v.toLocaleString('en-US') : String(v));

/** How a kind's value is computed from the answer. @param {import('../../lib/projection.js').Projection} p */
const projection = (p) => fill(t.projection[p.kind], { target: p.pointer ? fill(t.projection.at, { pointer: p.pointer }) : t.projection.root });

/** The heading id of a kind, which its capture button is described by. @param {string} kind */
const headingId = (kind) => `reading-${kind}`;

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = ctx.data ?? {};
  /** @type {KindData[]} */
  const kinds = d.kinds ?? [];
  // Why capture isn't offered, once above every kind; a refused capture of the same reason isn't repeated below.
  const reason = d.capture === 'available' ? undefined : t.refusals[d.capture];

  /** @param {KindData} k */
  const kindSection = (k) => {
    const [latest] = k.history;
    const refused = d.refused?.kind === k.kind && d.refused.disposition !== d.capture ? t.refusals[d.refused.disposition] : undefined;
    const history = html`<div class="table-scroll">
    <table class="data-table">
      <caption class="visually-hidden">${t.historyCaption}</caption>
      <thead>
        <tr>
          <th scope="col">${t.columns.value}</th>
          <th scope="col">${t.columns.observed}</th>
          <th scope="col">${t.columns.by}</th>
          <th scope="col">${t.columns.digest}</th>
        </tr>
      </thead>
      <tbody>
        ${k.history.map((r) => html`<tr>
          <td>${shown(r.value)}</td>
          <td>${formatDate(r.observedAt)}</td>
          <td>${actorName(r.capturedBy)}</td>
          <td><code class="snippet">${r.digest}</code></td>
        </tr>`)}
      </tbody>
    </table>
  </div>`;
    return html`<section class="reading-kind" aria-labelledby="${headingId(k.kind)}">
  <h2 class="editor-subhead" id="${headingId(k.kind)}">${k.title}</h2>
  <p class="editor-meta">${fill(t.request, { method: k.method, path: k.path })} · ${projection(k.projection)}</p>
  ${refused ? html`<div class="form-notice error" role="alert"><p>${refused}</p></div>` : ''}
  ${latest
    ? html`<h3 class="reading-heading">${t.latest}</h3>
  <dl class="revision-fields">
    <dt>${t.fields.value}</dt><dd class="reading-value">${shown(latest.value)}</dd>
    <dt>${t.fields.observed}</dt><dd>${formatDate(latest.observedAt)}</dd>
    <dt>${t.fields.by}</dt><dd>${actorName(latest.capturedBy)}</dd>
    <dt>${t.fields.digest}</dt><dd><code class="snippet">${latest.digest}</code></dd>
    <dt>${t.fields.origin}</dt><dd>${latest.source.origin}</dd>
  </dl>`
    : html`<p class="admin-empty">${t.empty}</p>`}
  ${d.capture === 'available'
    ? html`<form method="post" action="${paths.readings()}">
    ${tokenInput(d.token)}
    <input type="hidden" name="intent" value="capture">
    <input type="hidden" name="kind" value="${k.kind}">
    <div class="form-actions"><button class="btn primary" type="submit" aria-describedby="${headingId(k.kind)}">${t.capture}</button><p class="field-hint">${t.captureHint}</p></div>
  </form>`
    : ''}
  ${k.history.length ? html`<h3 class="reading-heading">${t.historyCaption}</h3>
  ${history}` : ''}
</section>`;
  };

  const body = html`<p class="reading-intro">${t.intro}</p>
  ${generalErrors(d.errors ?? [])}
  ${reason ? html`<div class="form-notice info" role="status"><p>${reason}</p></div>` : ''}
  ${kinds.length ? kinds.map(kindSection) : html`<p class="admin-empty">${t.noKinds}</p>`}`;
  return editorPage(ctx, { heading: copy.pages.readings.title, body });
}
