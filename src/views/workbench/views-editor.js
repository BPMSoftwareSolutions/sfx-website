// @ts-check
import { html, cx } from '../../lib/html.js';
import { fill, ui } from './copy.js';
import { hidden, post } from './forms.js';
import { icon } from './icons.js';
import { crumb, pageTitle, paths, workbenchPage } from './shell.js';
import { time, utcText } from './format.js';
import { viewsCopy as c, viewsStylesheet } from './views-navigation.js';
import { networkTabs } from './network-tabs.js';
import { operationsCopy as opsCopy } from '../../content/workbench.js';

/** @typedef {import('../layout.js').PageContext} PageContext */

/** @param {string | {name: string}} actor */
export const editorName = (actor) => typeof actor === 'string' ? actor : actor.name;

/** @param {string} state @param {number} [revision] */
export const revisionLabel = (state, revision) => state === 'missing' ? c.missing : fill(c[state], { revision: revision ?? 0 });

/** @param {string} state @param {number} [revision] */
function badge(state, revision) {
  return html`<span class="${cx('wv-state', state === 'published' && 'wv-published', state === 'draft' && 'wv-draft')}">${revisionLabel(state, revision)}</span>`;
}

/** @param {PageContext} ctx */
export function viewsIndex(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const entries = /** @type {any[]} */ (d.views);
  const counts = [
    [c.publishedCount, entries.filter((entry) => entry.publishedRevision).length],
    [c.draftCount, entries.filter((entry) => entry.state === 'draft').length],
    [c.missingCount, entries.filter((entry) => !entry.publishedRevision && entry.sampleCount).length],
  ];
  return workbenchPage(ctx, {
    title: `${c.views} · ${ui.brand}`, where: { kind: 'network' }, top: pageTitle('network', ui.side.network), styles: ['/css/workbench-machinery.css', viewsStylesheet],
    body: html`<div class="wb-page">
      <div class="wb-page-head"><div><h1>${c.heading}</h1><p class="wb-lede">${c.intro}</p></div></div>
      ${networkTabs(d.tabs)}
      ${entries.length ? html`<dl class="wv-counts">${counts.map(([label, count]) => html`<div><dt>${label}</dt><dd>${count}</dd></div>`)}</dl>
      <div class="wv-scroll"><table class="wv-table">
        <thead><tr><th scope="col">${c.contract}</th><th scope="col">${c.view}</th><th scope="col">${c.state}</th><th scope="col">${c.blocks}</th><th scope="col">${c.runs}</th><th scope="col">${c.actions}</th></tr></thead>
        <tbody>${entries.map((entry) => html`<tr>
          <th scope="row"><code>${entry.contractId}</code>${entry.lastSeen ? html`<small>${time(entry.lastSeen)}</small>` : ''}</th>
          <td>${entry.name ? html`<strong>${entry.name}</strong><small>${editorName(entry.updatedBy)} · ${time(entry.updatedAt)}</small>` : '—'}</td>
          <td><div class="wv-badges">${entry.publishedRevision && entry.state !== 'published' ? badge('published', entry.publishedRevision) : ''}${badge(entry.state, entry.revision)}</div></td>
          <td>${entry.blockCount ?? '—'}</td><td>${entry.sampleCount}</td>
          <td><a class="${cx('wb-btn', entry.name ? 'wb-btn-ghost' : 'wb-btn-accent')}" href="${paths.withQuery(paths.view(entry.contractId), { sample: entry.sample })}">${entry.name ? c.edit : c.design}</a></td>
        </tr>`)}</tbody>
      </table></div>` : html`<p class="wv-empty">${c.empty}</p>`}
    </div>`,
  });
}

/** @param {any} checks */
function checksOf(checks) {
  const { blocking, warnings, unaccounted } = checks;
  return html`<div id="wv-checks" aria-live="polite">
    <h2>${c.checks}</h2>
    ${blocking.length ? html`<ul class="wv-issues">${blocking.map((/** @type {any} */ issue) => html`<li>${fill(c.checkIssue, { pointer: issue.pointer || c.root, expected: issue.expected, actual: issue.actual })}</li>`)}</ul>`
      : !unaccounted.length ? html`<p class="wv-passed">${icon('check-circle', 'wb-i-sm')}${c.clear}</p>` : ''}
    ${unaccounted.length ? html`<details class="wv-unaccounted" open><summary>${c.unaccounted} (${unaccounted.length})</summary><ul>${unaccounted.map((/** @type {string} */ pointer) => html`<li><code>${pointer}</code></li>`)}</ul></details>` : ''}
    ${warnings.length ? html`<ul class="wv-warnings">${warnings.map((/** @type {string} */ warning) => html`<li>${warning}</li>`)}</ul>` : ''}
  </div>`;
}

/** @param {string} action @param {string} intent @param {string} token @param {string} etag @param {string} text @param {boolean} [accent] @param {Record<string, string>} [fields] */
function postAction(action, intent, token, etag, text, accent, fields) {
  return post({ action, intent, token, fields: { etag, ...fields }, body: html`<button class="${cx('wb-btn', accent ? 'wb-btn-accent' : 'wb-btn-ghost')}" type="submit">${text}</button>` });
}

/** @param {any} e @param {string} action @param {string} token */
function actionBar(e, action, token) {
  return html`<div class="wv-actions">
    ${e.revision ? html`<a class="wb-btn wb-btn-ghost" href="${paths.viewHistory(e.contractId)}">${c.history}</a>` : ''}
    ${e.canArchive ? postAction(action, 'view-archive', token, e.etag, c.archive) : ''}
    <button class="wb-btn wb-btn-ghost" type="submit" form="wv-draft" name="mode" value="preview">${c.preview}</button>
    <button class="wb-btn wb-btn-ghost" type="submit" form="wv-draft">${c.save}</button>
    <div id="wv-publish">${e.canPublish ? postAction(action, 'view-publish', token, e.etag, c.publish, true) : ''}</div>
  </div>`;
}

/**
 * The preview's sample: one of the editor's own retained turns, or (V8 as docs/incident-operations-plan.md 4.5 restates
 * it) one record of a kept incident, offered only to an editor who also holds operations, and said to be one. Words for a
 * kept record: src/content/workbench-operations.json views.
 * @param {any} e
 */
function sampleControl(e) {
  const kept = opsCopy.views;
  const selected = e.samples.find((/** @type {any} */ sample) => sample.id === e.selectedSample);
  const own = e.samples.filter((/** @type {any} */ sample) => !sample.incidentId);
  const records = e.samples.filter((/** @type {any} */ sample) => sample.incidentId);
  // The control names what it offers: the editor's own runs, a kept incident's records, or both, each in its own group.
  const label = records.length ? (own.length ? kept.sampleEither : kept.keptRecord) : c.sample;
  /** @param {any} sample */
  const option = (sample) => html`<option value="${sample.id}"${sample.id === e.selectedSample ? html` selected` : ''}>${utcText(sample.at)} · ${sample.id}</option>`;
  return e.samples.length ? html`<form class="wv-samples" method="get" action="${paths.view(e.contractId)}">
    <label for="wv-sample">${label}</label>
    <select id="wv-sample" name="sample">${own.length && records.length
      ? html`<optgroup label="${kept.ownSamples}">${own.map(option)}</optgroup><optgroup label="${kept.keptSamples}">${records.map(option)}</optgroup>`
      : e.samples.map(option)}</select>
    <button class="wb-btn wb-btn-ghost" type="submit">${c.chooseSample}</button>
    ${selected?.incidentId ? html`<a href="${paths.networkIncident(selected.incidentId)}">${kept.openIncident}</a>`
      : selected ? html`<a href="${paths.conversation(selected.conversationId)}#turn-${selected.id}">${c.openRun}</a>` : ''}
  </form>${selected?.incidentId ? html`<p class="wv-kept">${icon('info', 'wb-i-xs')}<span>${kept.keptRecordNote}</span></p>` : ''}` : '';
}

/** @param {PageContext} ctx @param {{outcomeCard: (model: any, options: {id: string, preview: boolean}) => unknown, examples: Record<string, any>, formats: readonly string[]}} assets */
export function viewEditor(ctx, { outcomeCard, examples, formats }) {
  const { editor: e, token } = /** @type {any} */ (ctx.data);
  const action = paths.withQuery(paths.view(e.contractId), { sample: e.selectedSample });
  return workbenchPage(ctx, {
    title: `${e.name} · ${c.views} · ${ui.brand}`, where: { kind: 'network' }, styles: [viewsStylesheet], scripts: ['/js/workbench-views.js'],
    top: html`${crumb(paths.network(), 'network', ui.side.network)}${crumb(paths.views(), 'layers', c.views)}${pageTitle('pencil', e.name)}`,
    body: html`<div class="wv-editor" id="wv-editor" data-wv-refreshing="${c.refreshing}" data-wv-failed="${c.previewFailed}" data-wv-unsaved="${c.unsaved}">
      <header class="wv-editor-header"><div class="wv-editor-identity"><h1>${e.name}</h1><code>${e.contractId}</code><div class="wv-badges">${e.state === 'missing' ? html`<span class="wv-state wv-draft">${c.newDraft}</span>` : badge(e.state, e.revision)}${e.publishedRevision && e.state !== 'published' ? badge('published', e.publishedRevision) : ''}</div></div>${actionBar(e, action, token)}</header>
      <p class="wv-progress" id="wv-progress" role="status"></p>
      <div class="wv-workspace">
        <section class="wv-pane" id="wv-visual" hidden>
          <label class="wv-control"><span>${c.name}</span><input id="wv-name" type="text" maxlength="120" value="${e.name}"></label>
          <h2>${c.blocks}</h2>
          <ol class="wv-blocks" id="wv-blocks" data-wv-up="${c.up}" data-wv-down="${c.down}" data-wv-remove="${c.remove}"></ol>
          <label class="wv-control"><span>${c.addBlock}</span><select id="wv-add" data-wv-max-blocks="${e.maxBlocks}"><option value="">${c.addBlock}</option>${Object.entries(examples).map(([primitive, example]) => html`<option value="${JSON.stringify(example)}">${primitive}</option>`)}</select></label>
          <section class="wv-fields">
            <datalist id="wv-pointers">${e.checks.fields.map((/** @type {string} */ pointer) => html`<option value="${pointer}"></option>`)}</datalist>
            ${e.checks.fields.length ? html`<details><summary>${c.fields} (${e.checks.fields.length})</summary><ul>${e.checks.fields.map((/** @type {string} */ pointer) => html`<li><code>${pointer}</code></li>`)}</ul></details>` : ''}
          </section>
        </section>
        <section class="wv-pane wv-preview">
          <div class="wv-preview-bar">${sampleControl(e)}<div id="wv-size" class="wv-size" hidden><button type="button" id="wv-desktop" aria-pressed="true">${c.desktop}</button><button type="button" id="wv-phone" aria-pressed="false">${c.phone}</button></div></div>
          <div class="wv-canvas" id="wv-preview">${e.preview ? outcomeCard(e.preview, { id: 'wb-preview-outcome', preview: true }) : html`<p class="wv-empty">${e.samples.length ? c.invalidPreview : c.noSample}</p>`}</div>
        </section>
        <section class="wv-pane wv-settings">
          <div id="wv-options" hidden>
            <h2>${c.inspector}</h2><div id="wv-inspector" data-wv-empty="${c.selectBlock}" data-wv-add-item="${c.addItem}" data-wv-condition="${c.condition}"></div>
            <select id="wv-formats" hidden>${formats.map((format) => html`<option value="${format}">${format}</option>`)}</select>
            <h2>${c.maps}</h2>
            <div id="wv-maps" data-wv-code="${c.code}" data-wv-label="${c.label}" data-wv-tone="${c.tone}" data-wv-add-code="${c.addCode}"></div>
            <label class="wv-control"><span>${c.mapName}</span><input type="text" id="wv-map-name" maxlength="80"></label><button class="wb-btn wb-btn-ghost" id="wv-map-add" type="button">${c.addMap}</button>
          </div>
          ${checksOf(e.checks)}
        </section>
      </div>
      <details class="wv-json" id="wv-json" open><summary>${c.json}</summary>
        <form id="wv-draft" class="wb-form" method="post" action="${action}" data-intent="view-save">
          ${hidden('_token', token)}${hidden('intent', 'view-save')}${hidden('etag', e.etag)}
          <textarea id="wv-declaration" name="declaration" aria-label="${c.json}" spellcheck="false" data-wv-max-bytes="${e.maxViewBytes}">${e.declaration}</textarea>
        </form>
      </details>
    </div>`,
  });
}

/** @param {any} revision */
function actionLabel(revision) {
  const label = c[`${revision.action}Action`];
  return revision.restoredFrom ? `${label} · ${fill(c.restoredFrom, { revision: revision.restoredFrom })}` : label;
}

/** @param {PageContext} ctx */
export function viewHistory(ctx) {
  const { history: h, token } = /** @type {any} */ (ctx.data);
  const detail = h.detail;
  const edit = paths.view(h.contractId);
  const title = detail ? fill(c.revision, { revision: detail.revision }) : c.history;
  return workbenchPage(ctx, {
    title: `${title} · ${h.name} · ${ui.brand}`, where: { kind: 'network' }, styles: [viewsStylesheet],
    top: html`${crumb(paths.network(), 'network', ui.side.network)}${crumb(paths.views(), 'layers', c.views)}${crumb(edit, 'pencil', h.name)}${pageTitle('clock', c.history)}`,
    body: html`<div class="wb-page wv-history">
      <div class="wb-page-head"><div><h1>${title}</h1><p class="wb-lede">${h.name} · <code>${h.contractId}</code></p></div><a class="wb-btn wb-btn-ghost" href="${edit}">${c.edit}</a></div>
      ${detail ? html`<div class="wv-history-meta"><a class="wb-btn wb-btn-ghost" href="${paths.viewHistory(h.contractId)}">${c.history}</a>
        ${badge(detail.view.state, detail.revision)}<span>${actionLabel(detail)} · ${editorName(detail.by)} · ${time(detail.at)}</span>
        ${detail.revision < h.revision ? postAction(edit, 'view-restore', token, h.etag, c.restore, true, { revision: String(detail.revision) }) : ''}</div>
        <pre class="wv-revision-json"><code>${JSON.stringify(detail.view, null, 2)}</code></pre>`
      : html`<div class="wv-scroll"><table class="wv-table"><thead><tr><th scope="col">${c.view}</th><th scope="col">${c.action}</th><th scope="col">${c.by}</th><th scope="col">${c.when}</th></tr></thead><tbody>
        ${h.revisions.map((/** @type {any} */ revision) => html`<tr><th scope="row"><a href="${paths.viewRevision(h.contractId, revision.revision)}">${revisionLabel(revision.state, revision.revision)}</a></th><td>${actionLabel(revision)}</td><td>${editorName(revision.by)}</td><td>${time(revision.at)}</td></tr>`)}</tbody></table></div>`}
    </div>`,
  });
}
