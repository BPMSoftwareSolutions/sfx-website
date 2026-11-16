// @ts-check
/**
 * /admin — lead inbox (Basic-auth protected by the server; never indexed).
 *
 * ctx.data = {
 *   leads: Lead[],                       newest first, already filtered by `type`
 *   type: 'all' | <lead form id>,
 *   counts: {all: number, [formId]: number},   within the most recent `limit` leads
 *   limit: number,                       max rows fetched
 *   unreadable?: number                  stored records excluded because they violate the lead contract
 *   error?: string                       storage problem message
 * }
 * (contracts/page-context.schema.json $defs.adminData)
 */
import { html, raw } from '../../lib/html.js';
import { layout } from '../layout.js';
import { brandMark } from '../components.js';
import { topics, formLabels, formIds } from '../../content/forms.js';
import { findRole } from '../../content/careers.js';
import { site } from '../../content/site.js';
import { loadContent } from '../../content/load.js';
import { viewerBar } from '../admin/viewer.js';

/** Admin copy (contracts/content/messages.schema.json `admin`). */
const copy = loadContent('messages.json').admin;
const t = copy.view;

/** @param {string} template @param {string | number} value */
const fill = (template, value) => template.replace(/\{(?:value|limit|count)\}/g, String(value));

/** One filter per lead form, derived from the contracts (src/content/forms.js formIds). */
const FILTERS = [{ value: 'all', label: t.allFilter }, ...formIds.map((id) => ({ value: id, label: formLabels[id] }))];

const TYPE_LABELS = formLabels;

/** @param {string | undefined} iso */
function formatDate(iso) {
  const d = new Date(String(iso ?? ''));
  if (Number.isNaN(d.getTime())) return String(iso ?? '');
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)} UTC`;
}

/** @param {Record<string, string>} lead */
function details(lead) {
  const parts = [];
  const d = t.details;
  if (lead.topic) parts.push(fill(d.topic, topics[/** @type {keyof typeof topics} */ (lead.topic)] ?? lead.topic));
  if (lead.role) parts.push(fill(d.role, lead.role));
  if (lead.position) parts.push(fill(d.position, findRole(lead.position)?.title ?? lead.position));
  if (lead.teamSize) parts.push(fill(d.teamSize, lead.teamSize));
  if (lead.updates === 'yes') parts.push(d.updates);
  return parts;
}

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const { leads = [], type = 'all', counts = {}, limit = 0, unreadable = 0, error } = ctx.data ?? {};

  const table = html`<div class="table-scroll">
  <table class="data-table">
    <caption class="visually-hidden">${t.caption}</caption>
    <thead>
      <tr>${t.columns.map((/** @type {string} */ c) => html`<th scope="col">${c}</th>`)}</tr>
    </thead>
    <tbody>
      ${leads.map(
        (/** @type {Record<string, string>} */ lead) => html`<tr>
        <td class="cell-nowrap"><time datetime="${lead.createdAt}">${formatDate(lead.createdAt)}</time></td>
        <td>${TYPE_LABELS[lead.type] ?? lead.type}</td>
        <td>${lead.name}</td>
        <td><a href="${`mailto:${lead.email ?? ''}`}">${lead.email}</a></td>
        <td>${lead.company}</td>
        <td>${details(lead).map((d) => html`<div>${d}</div>`)}</td>
        <td class="cell-message">${lead.message || lead.useCase || ''}</td>
      </tr>`
      )}
    </tbody>
  </table>
</div>`;

  const body = html`<div class="admin wrap">
  ${viewerBar(ctx)}
  <header class="admin-head">
    <a class="brand" href="/">${brandMark()}<span>${site.name}</span></a>
    <h1>${copy.page.title}</h1>
    <a class="btn ghost" href="${`/admin/leads.csv?type=${encodeURIComponent(type)}`}">${t.downloadCsv}</a>
  </header>
  <nav class="admin-filters" aria-label="${t.filtersLabel}">
    ${FILTERS.map(
      (f) => html`<a href="${`/admin?type=${f.value}`}"${f.value === type ? raw(' aria-current="page"') : ''}>${f.label} <span class="count">${counts[f.value] ?? 0}</span></a>`
    )}
  </nav>
  ${error ? html`<p class="admin-error" role="alert">${error}</p>` : ''}
  ${leads.length === 0 && !error ? html`<p class="admin-empty">${t.empty}</p>` : ''}
  ${leads.length > 0 ? table : ''}
  ${limit && leads.length >= limit ? html`<p class="admin-note">${fill(t.limitNote, limit)}</p>` : ''}
  ${unreadable > 0 ? html`<p class="admin-note" role="status">${fill(t.unreadableNote, unreadable)}</p>` : ''}
</div>`;

  return layout(ctx, { body, bare: true, noindex: true, title: copy.page.title });
}
