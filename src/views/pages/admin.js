// @ts-check
/**
 * /admin — lead inbox (Basic-auth protected by the server; never indexed).
 *
 * ctx.data = {
 *   leads: Lead[],                       newest first, already filtered by `type`
 *   type: 'all' | <lead form id>,
 *   counts: {all: number, [formId]: number},   within the most recent `limit` leads
 *   limit: number,                       max rows fetched
 *   error?: string                       storage problem message
 * }
 */
import { html, raw } from '../../lib/html.js';
import { layout } from '../layout.js';
import { brandMark } from '../components.js';
import { topics, formLabels, formIds } from '../../content/forms.js';
import { findRole } from '../../content/careers.js';

/** One filter per lead form, derived from the contracts (src/content/forms.js formIds). */
const FILTERS = [{ value: 'all', label: 'All' }, ...formIds.map((id) => ({ value: id, label: formLabels[id] }))];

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
  if (lead.topic) parts.push(`Topic: ${topics[/** @type {keyof typeof topics} */ (lead.topic)] ?? lead.topic}`);
  if (lead.role) parts.push(`Role: ${lead.role}`);
  if (lead.position) parts.push(`Applying for: ${findRole(lead.position)?.title ?? lead.position}`);
  if (lead.teamSize) parts.push(`Team: ${lead.teamSize}`);
  if (lead.updates === 'yes') parts.push('Opted in to updates');
  return parts;
}

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const { leads = [], type = 'all', counts = {}, limit = 0, error } = ctx.data ?? {};

  const table = html`<div class="table-scroll">
  <table class="data-table">
    <caption class="visually-hidden">Leads, newest first</caption>
    <thead>
      <tr><th scope="col">Received</th><th scope="col">Type</th><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Company</th><th scope="col">Details</th><th scope="col">Message</th></tr>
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
  <header class="admin-head">
    <a class="brand" href="/">${brandMark()}<span>SideFX</span></a>
    <h1>Leads</h1>
    <a class="btn ghost" href="${`/admin/leads.csv?type=${encodeURIComponent(type)}`}">Download CSV</a>
  </header>
  <nav class="admin-filters" aria-label="Filter leads">
    ${FILTERS.map(
      (f) => html`<a href="${`/admin?type=${f.value}`}"${f.value === type ? raw(' aria-current="page"') : ''}>${f.label} <span class="count">${counts[f.value] ?? 0}</span></a>`
    )}
  </nav>
  ${error ? html`<p class="admin-error" role="alert">${error}</p>` : ''}
  ${leads.length === 0 && !error ? html`<p class="admin-empty">No leads yet. Submissions from /get-started and /contact appear here.</p>` : ''}
  ${leads.length > 0 ? table : ''}
  ${limit && leads.length >= limit ? html`<p class="admin-note">Showing the ${limit} most recent. Download the CSV for the full export.</p>` : ''}
</div>`;

  return layout(ctx, { body, bare: true, noindex: true, title: 'Leads' });
}
