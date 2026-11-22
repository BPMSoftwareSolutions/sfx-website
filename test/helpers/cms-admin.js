// @ts-check
/**
 * Content-management interface pages for the observation tests: every kind of page the editor renders (dashboard,
 * editor, validation errors, conflicts, preview, revisions, media, authors, categories, videos, settings).
 *
 * The editor is driven over HTTP the way a browser drives it: Basic credentials, same-origin posts, and
 * every post built from the form the page actually rendered (its inputs, selected options, checked boxes
 * and textareas), with only the fields a person would type overridden. So the observation run proves the views post
 * what the input contracts accept. Seed documents come from the CMS contracts' own examples (exampleOf).
 */
import assert from 'node:assert/strict';
import { endpoints } from '../../src/policy/endpoints.js';
import { httpPolicy } from '../../src/policy/http.js';
import { editorPaths } from '../../src/lib/editor-paths.js';
import { readQuery } from '../../src/lib/validate.js';
import { schemas as inputSchemas } from '../../src/generated/cms-input.js';
import { schemas as querySchemas, validators as queryValidators } from '../../src/generated/query.js';
import { contractId, contractValidator, exampleOf } from './contracts.js';

const paths = editorPaths(endpoints.adminContent);

/**
 * An editor signed in with a SideFX identity, as stored content records them: the object example of
 * contracts/identity/actor.schema.json (a Basic actor is a plain user name, its other example).
 * @returns {{principalId: string, name: string}}
 */
export function identityActor() {
  const schema = /** @type {{examples?: unknown[]}} */ (contractValidator().getSchema(contractId('identity/actor.schema.json'))?.schema);
  const found = schema?.examples?.find((e) => e !== null && typeof e === 'object');
  if (!found) throw new Error('contracts/identity/actor.schema.json has no identity example');
  return /** @type {{principalId: string, name: string}} */ (found);
}

/** A value no query contract accepts: markup, a newline, far too long. */
const HOSTILE = `<x y="z">\n${'x'.repeat(300)}`;

/** @typedef {{status: number, text: string, headers: import('node:http').IncomingHttpHeaders}} Response */
/** @typedef {(label: string, req: import('./server-harness.js').RequestOptions) => Promise<Response>} Fetch */

/** @param {string} s */
const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

/** @param {string} password */
const basic = (password) => ({ Authorization: `Basic ${Buffer.from(`admin:${password}`).toString('base64')}` });

/** @param {string} attrs @param {string} name */
const attr = (attrs, name) => {
  const m = new RegExp(`\\s${name}="([^"]*)"`).exec(attrs);
  return m ? decode(m[1]) : undefined;
};
/** @param {string} attrs @param {string} name */
const flag = (attrs, name) => new RegExp(`\\s${name}(?=[\\s>]|$)`).test(attrs);

/**
 * What a rendered form submits: text/hidden/date inputs, checked boxes, selected options, textareas.
 * Submit buttons are left out (the caller presses one by setting `intent`).
 * @param {string} html @param {string} action @param {[string, string]} [marker]  a field the form must carry
 */
export function formFields(html, action, marker) {
  for (const m of html.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/g)) {
    if (attr(m[1], 'action') !== action) continue;
    const params = new URLSearchParams();
    const inner = m[2];
    for (const i of inner.matchAll(/<input\b([^>]*)>/g)) {
      const name = attr(i[1], 'name');
      const type = attr(i[1], 'type') ?? 'text';
      if (!name || type === 'file' || type === 'submit') continue;
      if (type === 'checkbox' && !flag(i[1], 'checked')) continue;
      params.append(name, attr(i[1], 'value') ?? '');
    }
    for (const s of inner.matchAll(/<select\b([^>]*)>([\s\S]*?)<\/select>/g)) {
      const name = attr(s[1], 'name');
      if (!name) continue;
      for (const o of s[2].matchAll(/<option\b([^>]*)>/g)) if (flag(o[1], 'selected')) params.append(name, attr(o[1], 'value') ?? '');
    }
    for (const ta of inner.matchAll(/<textarea\b([^>]*)>([\s\S]*?)<\/textarea>/g)) {
      const name = attr(ta[1], 'name');
      if (name) params.append(name, decode(ta[2]));
    }
    if (marker && params.get(marker[0]) !== marker[1]) continue;
    return params;
  }
  return null;
}

/**
 * A posted form as the server builds it for its input contract: repeated fields are arrays exactly where
 * the contract declares one.
 * @param {URLSearchParams} params @param {string} contract
 */
function asInput(params, contract) {
  const schema = /** @type {any} */ (inputSchemas)[contract];
  /** @type {Record<string, unknown>} */
  const out = {};
  for (const name of new Set(params.keys())) out[name] = schema.properties?.[name]?.type === 'array' ? params.getAll(name) : params.get(name);
  return out;
}

/** A small PNG: signature and header chunk of a 1200x630 image (the type and size come from these bytes). */
function pngBytes() {
  const header = Buffer.alloc(25);
  header.writeUInt32BE(13, 0);
  header.write('IHDR', 4, 'latin1');
  header.writeUInt32BE(1200, 8);
  header.writeUInt32BE(630, 12);
  header.writeUInt8(8, 16);
  header.writeUInt8(2, 17);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), header, Buffer.alloc(64)]);
}

/** @param {Record<string, string>} fields @param {{name: string, filename: string, type: string, data: Buffer} | null} file */
function multipart(fields, file) {
  const boundary = `----sfx-observe-${Date.now().toString(36)}`;
  const parts = Object.entries(fields).map(([k, v]) => Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
  if (file) {
    parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${file.name}"; filename="${file.filename}"\r\nContent-Type: ${file.type}\r\n\r\n`), file.data, Buffer.from('\r\n'));
  }
  parts.push(Buffer.from(`--${boundary}--\r\n`));
  return { body: Buffer.concat(parts), contentType: `multipart/form-data; boundary=${boundary}` };
}

/**
 * Drive the editor through every kind of page it renders.
 * @param {{
 *   app: any,
 *   fetch: Fetch,
 *   auth: Record<string, string>,
 *   prefix: string,
 *   seeded: boolean,
 *   observe?: {query: (label: string, qs: string) => void, input: (contract: string, label: string, value: unknown) => void},
 * }} o  seeded: authors, categories, videos and media were written straight to the content store (the
 *        editor only reads them); otherwise the editor creates them over HTTP too
 */
async function driveEditor({ app, fetch, auth, prefix, seeded, observe }) {
  const form = { ...auth, 'Content-Type': 'application/x-www-form-urlencoded', Origin: app.origin };
  /** @param {string} label @param {string} path */
  const get = (label, path) => fetch(label, { path, headers: auth });
  /** @param {string} label @param {Response} res @param {number} status */
  const expect = (label, res, status) => assert.equal(res.status, status, `${label}: status`);
  /** @param {string} label @param {Response} res */
  const follow = async (label, res) => {
    expect(label, res, 303);
    const location = String(res.headers.location);
    assert.ok(location.startsWith(paths.base), `${label}: redirects within the editor`);
    const qs = location.split('?')[1];
    if (qs) observe?.query(`${location} (redirect after ${label})`, qs);
    return get(`${label} -> ${location}`, location);
  };

  /**
   * Post the form `page` renders for `action`, with what a person would type.
   * @param {string} label @param {string} page @param {string} action @param {string} contract
   * @param {Record<string, string | string[]>} [typed] @param {[string, string]} [marker]
   */
  const submit = async (label, page, action, contract, typed = {}, marker) => {
    const rendered = await get(`${label} (form)`, page);
    const params = formFields(rendered.text, action, marker);
    assert.ok(params, `${page} renders a form posting to ${action}`);
    for (const [k, v] of Object.entries(typed)) {
      params.delete(k);
      for (const x of [v].flat()) params.append(k, x);
    }
    observe?.input(contract, label, asInput(params, contract));
    return fetch(label, { method: 'POST', path: action, headers: form, body: params.toString() });
  };

  // Empty dashboard and section lists.
  await get('dashboard (empty)', paths.dashboard());
  for (const section of /** @type {const} */ (['authors', 'categories', 'videos'])) {
    await get(`${section} list`, paths.list(section));
    await get(`${section} new form`, paths.entityNew(section));
  }

  const ids = { author: `${prefix}-author`, category: `${prefix}-category`, video: '', media: '' };
  if (seeded) {
    const doc = (/** @type {string} */ file, /** @type {Record<string, unknown>} */ over) => ({ ...exampleOf(contractId(file)), ...over });
    ids.video = exampleOf(contractId('cms/video.schema.json')).id;
    const media = doc('cms/media.schema.json', {});
    ids.media = media.id;
    await app.content.put('authors', ids.author, doc('cms/author.schema.json', { id: ids.author }));
    await app.content.put('categories', ids.category, doc('cms/category.schema.json', { id: ids.category }));
    await app.content.put('videos', ids.video, doc('cms/video.schema.json', {}));
    await app.content.putBinary(ids.media, pngBytes(), media.contentType);
    await app.content.put('media', ids.media, media);
  }
  // Refused creates and saves write nothing.
  expect('author create (invalid)', await submit('author create (invalid)', paths.entityNew('authors'), paths.entityNew('authors'), 'author', { intent: 'save', id: `${prefix}-refused`, name: '' }), 422);
  expect('category create (invalid)', await submit('category create (invalid)', paths.entityNew('categories'), paths.entityNew('categories'), 'category', { intent: 'save', id: 'Not A Slug', name: 'x' }), 422);
  expect('video create (invalid)', await submit('video create (invalid)', paths.entityNew('videos'), paths.entityNew('videos'), 'video', { intent: 'save', id: 'https://example.com/not-a-video', title: 'x' }), 422);
  expect('settings save (invalid)', await submit('settings save (invalid)', paths.settings(), paths.settings(), 'settings', { channelName: 'SideFX', channelUrl: 'http://example.com/not-youtube' }), 422);
  const emptyLibrary = await get('media (before upload)', paths.media());
  const uploadToken = String(formFields(emptyLibrary.text, paths.media())?.get('_token'));
  /** @param {string} label @param {Buffer | null} data */
  const upload = async (label, data) => {
    const fields = { _token: uploadToken, alt: 'An observation diagram' };
    observe?.input('upload', label, fields);
    const { body, contentType } = multipart(fields, data ? { name: 'file', filename: 'diagram.png', type: 'image/png', data } : null);
    return fetch(label, { method: 'POST', path: paths.media(), headers: { ...auth, Origin: app.origin, 'Content-Type': contentType }, body });
  };
  expect('media upload (no file)', await upload('media upload (no file)', null), 422);
  if (!seeded) {
    await follow('author create', await submit('author create', paths.entityNew('authors'), paths.entityNew('authors'), 'author', { intent: 'save', id: ids.author, name: 'Observation Author', role: 'Editor', links: 'Website | https://www.sidefx.io' }));
    await follow('category create', await submit('category create', paths.entityNew('categories'), paths.entityNew('categories'), 'category', { intent: 'save', id: ids.category, name: 'Observation' }));
    const spare = `${prefix}-spare`;
    await follow('category create (spare)', await submit('category create (spare)', paths.entityNew('categories'), paths.entityNew('categories'), 'category', { intent: 'save', id: spare, name: 'Spare' }));
    await follow('category delete (unused)', await submit('category delete', paths.entity('categories', spare), paths.entity('categories', spare), 'delete', {}, ['intent', 'delete']));
    ids.video = exampleOf(contractId('cms/video.schema.json')).id;
    await follow('video create', await submit('video create', paths.entityNew('videos'), paths.entityNew('videos'), 'video', { intent: 'save', id: `https://www.youtube.com/watch?v=${ids.video}`, title: 'Observation video', topics: 'observability' }));
    await follow('settings save', await submit('settings save', paths.settings(), paths.settings(), 'settings', { channelName: 'SideFX', channelUrl: 'https://www.youtube.com/@sidefx' }));

    // A PNG generated from bytes.
    const after = await follow('media upload', await upload('media upload', pngBytes()));
    ids.media = /** @type {string} */ (after.text.match(/media:([a-f0-9]{24})/)?.[1]);
    assert.ok(ids.media, 'the media library shows the uploaded item');
  }
  for (const section of /** @type {const} */ (['authors', 'categories', 'videos'])) await get(`${section} list (filled)`, paths.list(section));
  await get('author edit', paths.entity('authors', ids.author));
  await get('video edit', paths.entity('videos', ids.video));
  await get('settings', paths.settings());
  await get('media', paths.media());

  // An article through its whole lifecycle.
  expect('article create (invalid)', await submit('article create (invalid)', paths.articleNew(), paths.articleNew(), 'article', { intent: 'save', title: '', slug: 'Not A Slug' }), 422);
  const created = await submit('article create', paths.articleNew(), paths.articleNew(), 'article', {
    intent: 'save',
    title: 'Observation article',
    slug: `${prefix}-article`,
    summary: 'An article the observation tests write through the editor.',
    body: `## The loop\n\nIntent, change, evidence.\n\n![A diagram](media:${ids.media})\n\n::video[${ids.video}]\n`,
    category: ids.category,
    tags: 'observability, delivery',
    authors: [ids.author],
    videos: [ids.video],
    heroImage: ids.media,
    seoDescription: 'What the observation tests publish.',
  });
  const location = String(created.headers.location);
  const articleId = location.split('?')[0].split('/').pop() ?? '';
  await follow('article create', created);
  const edit = paths.article(articleId);
  expect('article save (stale revision)', await submit('article save (stale revision)', edit, edit, 'article', { intent: 'save', revision: '999', title: 'Stale' }), 409);
  await follow('article save', await submit('article save', edit, edit, 'article', { intent: 'save', summary: 'Saved again by the observation tests.' }));
  await follow('article publish', await submit('article publish', edit, edit, 'article', { intent: 'publish' }));
  await get('article preview', paths.preview(articleId)); // the public article view: its status is public delivery's business
  await follow('article unpublish', await submit('article unpublish', edit, edit, 'article', { intent: 'unpublish' }));
  expect('article schedule (past)', await submit('article schedule (past)', edit, edit, 'article', { intent: 'schedule', publishAt: '2001-01-01T00:00' }), 422);
  await follow('article schedule', await submit('article schedule', edit, edit, 'article', { intent: 'schedule', publishAt: '2999-01-01T09:30' }));
  await follow('article publish (scheduled)', await submit('article publish (scheduled)', edit, edit, 'article', { intent: 'publish' }));
  await follow('article archive', await submit('article archive', edit, edit, 'article', { intent: 'archive' }));

  // History: the list, one revision, a restore.
  const history = await get('revisions', paths.revisions(articleId));
  assert.ok(history.text.includes(paths.revision(articleId, 1)), 'the history lists the first revision');
  await follow('revision restore', await submit('revision restore', paths.revision(articleId, 2), paths.revision(articleId, 2), 'restore'));
  await get('revision (current)', paths.revisions(articleId));

  // An editor signed in with a SideFX identity changes the article (through the publishing service, as the
  // editor does once the gate admits them): every view that shows who made a change shows them by name, and
  // the dashboard requested below shows them as its last editor.
  const actor = identityActor();
  const before = await app.app.cms.adminArticle(articleId);
  const republished = await app.app.cms.transition(articleId, 'publish', { actor, revision: before.revision });
  assert.ok(republished.ok, 'the publishing service records an identity actor');
  for (const [label, path] of [
    ['article (identity actor)', edit],
    ['revisions (identity actor)', paths.revisions(articleId)],
    ['revision (identity actor)', paths.revision(articleId, republished.value.revision)],
  ]) {
    assert.ok((await get(label, path)).text.includes(actor.name), `${label}: shows the identity actor by name`);
  }

  // Deletes refused while articles use the item.
  expect('author delete (in use)', await submit('author delete (in use)', paths.entity('authors', ids.author), paths.entity('authors', ids.author), 'delete', {}, ['intent', 'delete']), 409);
  const library = await get('media (in use)', paths.media());
  const token = String(formFields(library.text, paths.media())?.get('_token'));
  expect(
    'media delete (in use)',
    await fetch('media delete (in use)', { method: 'POST', path: paths.mediaItem(ids.media), headers: form, body: new URLSearchParams({ _token: token, intent: 'delete' }).toString() }),
    409
  );

  // The dashboard and every filter link it renders, plus a hostile query.
  const dashboard = await get('dashboard', paths.dashboard());
  for (const m of dashboard.text.matchAll(/\shref="([^"#]*\?[^"#]+)"/g)) {
    const link = decode(m[1]);
    if (!link.startsWith(paths.base)) continue;
    observe?.query(`${link} (linked from the dashboard)`, link.split('?')[1]);
    await get(`dashboard filter ${link}`, link);
  }
  const hostile = Object.keys(/** @type {any} */ (querySchemas).editor.properties).map((p) => `${p}=${encodeURIComponent(HOSTILE)}`).join('&');
  observe?.query(`${paths.dashboard()} (hostile query)`, hostile);
  await get('dashboard (hostile query)', `${paths.dashboard()}?${hostile}`);
  expect('unknown editor page', await get('unknown editor page', `${paths.base}/no-such-page`), 404);
}

/**
 * Render every kind of editor page (feeds G2 and the rendered-classes contract via real-app.js).
 * @param {{
 *   t: import('node:test').TestContext,
 *   grab: (app: any, label: string, req: import('./server-harness.js').RequestOptions) => Promise<{status: number, text: string, headers: import('node:http').IncomingHttpHeaders}>,
 *   bootReal: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 *   adminPassword: string,
 * }} ctx
 */
export async function renderCmsAdminPages({ t, grab, bootReal, adminPassword }) {
  const auth = basic(adminPassword);
  const app = await bootReal(t, { env: { ADMIN_PASSWORD: adminPassword } });
  await driveEditor({ app, fetch: (label, req) => grab(app, `editor: ${label}`, req), auth, prefix: 'render', seeded: false });

  // A form left open past the token lifetime: refused with the values kept, nothing written.
  let clock = Date.now();
  const timed = await bootReal(t, { env: { ADMIN_PASSWORD: adminPassword }, now: () => clock });
  const page = await timed.request({ path: paths.articleNew(), headers: auth });
  const params = formFields(page.text, paths.articleNew());
  assert.ok(params, 'the new-article page renders its form');
  params.set('intent', 'save');
  params.set('title', 'Left open too long');
  clock += (httpPolicy.formTokens.maxAgeSeconds + 1) * 1000;
  const expired = await grab(timed, 'editor: article create (expired form)', {
    method: 'POST',
    path: paths.articleNew(),
    headers: { ...auth, 'Content-Type': 'application/x-www-form-urlencoded', Origin: timed.origin },
    body: params.toString(),
  });
  assert.equal(expired.status, 422, 'an expired editor form is shown again, not accepted');
}

/**
 * Editor observations for the contract observation tests (test/helpers/observe.js), on the observation tests' own app: every page
 * context the editor renders (page-context contract), the editor's query contract on every link and
 * redirect it produces plus a hostile value, and the input contract of every form it posts.
 * @param {{
 *   t: import('node:test').TestContext,
 *   app: any,
 *   get: (label: string, req: import('./server-harness.js').RequestOptions, status?: number) => Promise<{status: number, text: string, headers: import('node:http').IncomingHttpHeaders}>,
 *   add: (file: string, label: string, value: unknown) => void,
 *   auth: Record<string, string>,
 * }} ctx
 */
export async function observeCmsAdmin({ app, get, add, auth }) {
  await driveEditor({
    app,
    fetch: (label, req) => get(`editor: ${label}`, req),
    auth,
    prefix: 'observe-admin',
    // Documents other than articles are seeded straight into the store here (see the report on log fields).
    seeded: true,
    observe: {
      query: (label, qs) => add('query/editor.schema.json', label, readQuery(/** @type {any} */ (querySchemas).editor, /** @type {any} */ (queryValidators).editor, new URLSearchParams(qs))),
      input: (contract, label, value) => add(`cms/input/${contract}.schema.json`, label, value),
    },
  });
}
