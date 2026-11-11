// @ts-check
/**
 * Shared pieces of the content-management views (src/views/pages/admin-content*.js): the editor shell
 * (navigation, notice), form fields with their errors, and the messages for refusals. All copy comes from
 * src/content/cms-admin.json; every editor URL from src/lib/editor-paths.js, the same module the server
 * routes with. No inline styles or scripts: the CSP forbids them, and the editor needs no JavaScript.
 */
import { html, raw, cx } from '../../lib/html.js';
import { editorPaths } from '../../lib/editor-paths.js';
import { layout } from '../layout.js';
import { brandMark } from '../components.js';
import { site } from '../../content/site.js';
import { loadContent } from '../../content/load.js';
import { endpoints } from '../../policy/endpoints.js';
import { viewerBar } from './viewer.js';

export { actorName } from './viewer.js';

/** Editor copy (contracts/content/cms-admin.schema.json). */
export const copy = loadContent('cms-admin.json');

/** The editor's URL space (shared with src/server/cms/admin.js). */
export const paths = editorPaths(endpoints.adminContent);

/** The stylesheet every editor page adds to the base one. */
const STYLES = ['/css/admin-content.css'];

/**
 * @typedef {{field: string, rule: string, keyword?: string, params?: Record<string, any>}} FieldError
 */

/** Fill `{name}` placeholders. @param {string} template @param {Record<string, unknown>} values */
export function fill(template, values) {
  return template.replace(/\{([a-zA-Z]+)\}/g, (m, k) => (values[k] === undefined || values[k] === null ? m : String(values[k])));
}

/** `YYYY-MM-DD HH:MM UTC`. @param {string | undefined} iso */
export function formatDate(iso) {
  const d = new Date(String(iso ?? ''));
  if (Number.isNaN(d.getTime())) return String(iso ?? '');
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)} UTC`;
}

/** Megabytes, for limits. @param {number} bytes */
export const megabytes = (bytes) => Math.round((bytes / 1048576) * 10) / 10;

/**
 * The form field a refusal belongs to: nested document paths map to the form's flat field names.
 * @param {FieldError} e
 */
export function fieldOf(e) {
  const path = String(e.params?.path ?? '');
  const [, top, sub] = path.split('/');
  /** @type {Record<string, Record<string, string>>} */
  const nested = {
    seo: { title: 'seoTitle', description: 'seoDescription', image: 'seoImage', noindex: 'seoNoindex', '': 'seoImage' },
    heroImage: { alt: 'heroAlt', mediaId: 'heroImage', '': 'heroImage' },
    avatar: { alt: 'avatarAlt', mediaId: 'avatar', '': 'avatar' },
    thumbnail: { alt: 'thumbnailAlt', mediaId: 'thumbnail', '': 'thumbnail' },
    youtubeChannel: { name: 'channelName', url: 'channelUrl', '': 'channelUrl' },
  };
  const t = top || e.field;
  if (nested[t]) return nested[t][sub ?? ''] ?? nested[t][''];
  return t;
}

/**
 * The sentence for a refusal.
 * @param {FieldError} e @param {{maxBytes?: number}} [ctx]
 */
export function message(e, ctx = {}) {
  const p = e.params ?? {};
  const template = e.rule === 'contract' ? (copy.errors.keywords[e.keyword ?? ''] ?? copy.errors.rules.contract) : (copy.errors.rules[e.rule] ?? copy.errors.rules.contract);
  return fill(template, {
    limit: p.limit,
    id: p.id,
    slug: p.slug,
    status: p.status ? (copy.status[p.status] ?? p.status) : undefined,
    megabytes: p.maxBytes !== undefined ? megabytes(Number(p.maxBytes)) : ctx.maxBytes !== undefined ? megabytes(ctx.maxBytes) : undefined,
  });
}

/**
 * Refusals split into the ones a field on this form shows and the rest (shown above the form).
 * @param {FieldError[]} errors @param {string[]} fields
 */
export function splitErrors(errors, fields) {
  /** @type {Record<string, FieldError[]>} */
  const byField = {};
  /** @type {FieldError[]} */
  const general = [];
  for (const e of errors) {
    const f = fieldOf(e);
    if (fields.includes(f)) (byField[f] ??= []).push(e);
    else general.push(e);
  }
  return { byField, general };
}

/** @param {string} token */
export const tokenInput = (token) => html`<input type="hidden" name="_token" value="${token}">`;

/**
 * One labelled form field with its hint and errors.
 * @param {{name: string, label: string, hint?: string, control: unknown, errors?: FieldError[], wide?: boolean}} f
 */
export function field({ name, label, hint, control, errors = [], wide = false }) {
  return html`<div class="${cx('field', errors.length > 0 && 'has-error', wide && 'field-wide')}">
  <label for="${`f-${name}`}">${label}</label>
  ${control}
  ${hint ? html`<p class="field-hint" id="${`f-${name}-hint`}">${hint}</p>` : ''}
  ${errors.map((e) => html`<p class="field-error">${message(e)}</p>`)}
</div>`;
}

/**
 * @param {{name: string, value: string, type?: string, maxlength?: number, required?: boolean, readonly?: boolean, hint?: boolean}} f
 */
export function input({ name, value, type = 'text', maxlength, required = false, readonly = false, hint = false }) {
  return html`<input id="${`f-${name}`}" name="${name}" type="${type}" value="${value}"${maxlength ? raw(` maxlength="${maxlength}"`) : ''}${required ? raw(' required') : ''}${readonly ? raw(' readonly') : ''}${hint ? raw(` aria-describedby="f-${name}-hint"`) : ''}>`;
}

/** @param {{name: string, value: string, rows?: number, className?: string, maxlength?: number}} f */
export function textarea({ name, value, rows = 4, className, maxlength }) {
  return html`<textarea id="${`f-${name}`}" name="${name}" rows="${rows}"${className ? raw(` class="${className}"`) : ''}${maxlength ? raw(` maxlength="${maxlength}"`) : ''}>${value}</textarea>`;
}

/**
 * @param {{name: string, value: string | string[], options: {value: string, label: string}[], none?: string, multiple?: boolean, size?: number}} f
 */
export function select({ name, value, options, none, multiple = false, size }) {
  const chosen = new Set(Array.isArray(value) ? value : [value]);
  return html`<select id="${`f-${name}`}" name="${name}"${multiple ? raw(' multiple') : ''}${size ? raw(` size="${size}"`) : ''}>
  ${none !== undefined ? html`<option value=""${chosen.has('') ? raw(' selected') : ''}>${none}</option>` : ''}
  ${options.map((o) => html`<option value="${o.value}"${chosen.has(o.value) ? raw(' selected') : ''}>${o.label}</option>`)}
</select>`;
}

/** Media items as select options: file name and default alternative text. @param {{media: any}[]} media */
export const mediaOptions = (media) => media.map(({ media: m }) => ({ value: m.id, label: `${m.filename} (${m.alt})` }));

/** A status badge. @param {string} status */
export const statusBadge = (status) => html`<span class="${cx('status-badge', `status-${status}`)}">${copy.status[status] ?? status}</span>`;

/** Refusals no field shows, above a form. @param {FieldError[]} errors @param {{maxBytes?: number}} [ctx] */
export function generalErrors(errors, ctx) {
  if (!errors.length) return '';
  return html`<div class="form-notice error" role="alert">${errors.map((e) => html`<p>${message(e, ctx)}</p>`)}</div>`;
}

/**
 * A delete the service refused, with the articles still using the item.
 * @param {{id: string, articles: {id: string, title: string}[]} | undefined} refused
 */
export function refusedNotice(refused) {
  if (!refused) return '';
  return html`<div class="form-notice error" role="alert">
  <p>${copy.entities.refused}</p>
  <ul class="refused-list">${refused.articles.map((a) => html`<li><a href="${paths.article(a.id)}">${a.title}</a></li>`)}</ul>
</div>`;
}

const SECTIONS = /** @type {const} */ (['articles', 'authors', 'categories', 'videos', 'media', 'readings', 'settings']);

/** @param {(typeof SECTIONS)[number]} section */
function sectionHref(section) {
  if (section === 'articles') return paths.dashboard();
  if (section === 'media') return paths.media();
  if (section === 'readings') return paths.readings();
  if (section === 'settings') return paths.settings();
  return paths.list(section);
}

/**
 * The editor shell: brand, section navigation, heading, the notice of the last write, then the page.
 * @param {import('../layout.js').PageContext} ctx
 * @param {{heading: unknown, actions?: unknown, body: unknown}} page
 */
export function editorPage(ctx, { heading, actions = '', body }) {
  const data = ctx.data ?? {};
  const notice = data.notice ? copy.notices[data.notice] : undefined;
  const shell = html`<div class="admin editor wrap">
  ${viewerBar(ctx)}
  <header class="admin-head">
    <a class="brand" href="/">${brandMark()}<span>${site.name}</span></a>
    <nav class="editor-nav" aria-label="${copy.nav.label}">
      ${SECTIONS.map((s) => html`<a href="${sectionHref(s)}"${data.section === s ? raw(' aria-current="page"') : ''}>${copy.nav[s]}</a>`)}
      <a href="${endpoints.admin}">${copy.nav.leads}</a>
      <a href="/">${copy.nav.viewSite}</a>
    </nav>
  </header>
  <div class="editor-title">
    <h1>${heading}</h1>
    ${actions}
  </div>
  ${notice ? html`<p class="form-notice info" role="status">${notice}</p>` : ''}
  ${body}
</div>`;
  return layout(ctx, { body: shell, bare: true, noindex: true, styles: STYLES });
}
