// @ts-check
/**
 * The app's own page, for the parity check and the review (designs/workspace-layer): rendered now by the app's own view module, from a context the
 * layer builds as the app's tests build one (test/helpers/contracts.js exampleOf for the chrome the view contract shapes; the workspace's parity data for
 * what the page draws). The page's `.wb-page` body is cut out of it, and both pages are made comparable the same way: the figures left aside (the
 * infographic layer draws them either way), the app's address removed from links, whitespace folded.
 *
 *   import { todayOf, comparable, compare } from './today.mjs';
 *   await todayOf(L, workspace)   -> { html, body } : the app's page and its .wb-page body
 *   comparable(html, origin)      -> the markup with figures as <figure/>, origin removed, whitespace folded
 *   compare(today, here)          -> null when the same, else { at, today, here } around the first difference
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './layer.mjs';

const { exampleOf } = await import(pathToFileURL(path.join(ROOT, 'test/helpers/contracts.js')).href);
const { defaultViewLoader } = await import(pathToFileURL(path.join(ROOT, 'src/app.js')).href);
const json = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

/** @param {import('./layer.mjs').Layer} L @param {any} ws */
export async function todayOf(L, ws) {
  const p = ws.parity;
  const view = json('contracts/workbench/view.schema.json').$id, learning = json('contracts/workbench/learning-view.schema.json').$id;
  const nav = exampleOf(`${view}#/$defs/nav`);
  /** @type {any} */
  let network;
  try { network = exampleOf(`${view}#/$defs/networkState`); } catch { network = { state: 'disabled', capability: 'ov3', namespace: 'sidefx' }; }
  /** @type {any} */
  let project = {};
  try { project = exampleOf(`${learning}#/$defs/project`); } catch { project = {}; }
  const { project: given, ...rest } = p.data;
  const data = { token: 'design-form-token.v1.signed', nav, network, project: { ...project, ...(given ?? {}) }, ...rest };
  const mod = await defaultViewLoader()(p.view);
  const ctx = { path: '/', asset: (/** @type {string} */ x) => x, origin: 'http://design.invalid', page: { path: '/', key: p.view, title: p.view, description: p.view, sitemap: false, noindex: true }, data };
  const html = String(mod.default(ctx));
  return { html, body: cut(html, /<div class="wb-page wb-ls-page">/, 'div') ?? '' };
}

/** The element that opens at the first match, whole, by depth of its tag. @param {string} html @param {RegExp} open @param {string} tag */
export function cut(html, open, tag) {
  const m = open.exec(html);
  if (!m) return null;
  const re = new RegExp(`<${tag}\\b|</${tag}>`, 'g');
  re.lastIndex = m.index;
  let depth = 0;
  for (let t = re.exec(html); t; t = re.exec(html)) {
    depth += t[0].startsWith('</') ? -1 : 1;
    if (depth === 0) return html.slice(m.index, t.index + t[0].length);
  }
  return null;
}

/** Every element opening at a match replaced, whole. @param {string} html @param {RegExp} open @param {string} tag @param {string} by */
function cutAll(html, open, tag, by) {
  let out = html;
  for (let piece = cut(out, open, tag); piece; piece = cut(out, open, tag)) out = out.replace(piece, by);
  return out;
}

/** The markup made comparable: figures as one token (the app's figure, its lazy link, this layer's figure and its embed), the origin removed, whitespace folded. @param {string} html @param {string} origin */
export function comparable(html, origin) {
  let out = cutAll(html, /<figure class="ws-figure"[\s>]/, 'figure', '<figure/>');
  out = cutAll(out, /<div class="ws-figure-frame">/, 'div', '<figure/>');
  out = cutAll(out, /<figure class="ig-figure[^"]*"/, 'figure', '<figure/>');
  out = out.replace(/<a class="ig-load"[^>]*>[^<]*<\/a>/g, '<figure/>').replace(/<iframe class="ws-figure-embed"[^>]*><\/iframe>/g, '<figure/>');
  return out.split(origin).join('').replace(/\s+/g, ' ').replace(/> </g, '><').trim();
}

/** Where two comparable markups first differ, with what each says there. @param {string} today @param {string} here */
export function compare(today, here) {
  if (today === here) return null;
  let at = 0;
  while (at < today.length && at < here.length && today[at] === here[at]) at += 1;
  const around = (/** @type {string} */ s) => s.slice(Math.max(0, at - 60), at + 100);
  return { at, today: around(today), here: around(here) };
}
