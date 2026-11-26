// @ts-check
/**
 * The craft suite's review page, built when it is asked for from the design's data and nothing else: the suite's pins (data/suite.json), the apps'
 * icons (data/marks.json), what we learned about each app (data/apps.json), the recipes (data/recipes), what they made (data/made.json) and the
 * page's own words, order and glyphs (data/page.json). Every word drawn is one of those files'. Every guide is an app's own icon or a glyph of the
 * app's icon set (src/views/workbench/icons.js), and opens a popup on hover or keyboard focus saying what it stands for, with no script. A piece shows
 * its outputs: kept ones from data/made by their digest, the others (video) from made/<recipe>/ only while they are the digest the catalog has, and
 * otherwise the command that makes them. Data that breaks its contract is drawn as what was found, not as a page.
 *
 *   import { loadModel, reviewOf } from './pages.mjs';
 *   reviewOf(loadModel(), { theme: 'light' })     the page's HTML
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { escapeHtml as esc } from '../../../src/lib/html.js';
import { icon, iconSprite } from '../../../src/views/workbench/icons.js';
import { DESIGN } from './suite.mjs';

export const BASE = '/designs/craft-suite/';
const json = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(path.join(DESIGN, p), 'utf8'));
/** @type {Map<string, {key: string, sha: string}>} */
const digests = new Map();
/** A file's SHA-256, worked out again only when its size or time changes. @param {string} p */
export function digestOf(p) {
  const st = fs.statSync(p), key = `${st.size}:${st.mtimeMs}`, was = digests.get(p);
  if (was?.key === key) return was.sha;
  const sha = createHash('sha256').update(fs.readFileSync(p)).digest('hex');
  digests.set(p, { key, sha });
  return sha;
}

/** Every file the page draws from, each held to its contract; what breaks one is listed in problems. */
export function loadModel() {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const problems = /** @type {string[]} */ ([]);
  const held = (/** @type {string} */ file, /** @type {string} */ contract) => {
    if (!fs.existsSync(path.join(DESIGN, file))) return null;
    const data = json(file), valid = ajv.compile(json(contract));
    if (!valid(data)) problems.push(`${file}: ${ajv.errorsText(valid.errors, { separator: '; ' })}`);
    return data;
  };
  const suite = held('data/suite.json', 'contracts/suite.draft.schema.json');
  const marks = held('data/marks.json', 'contracts/marks.draft.schema.json');
  const apps = held('data/apps.json', 'contracts/apps.draft.schema.json');
  const page = held('data/page.json', 'contracts/page.draft.schema.json');
  const made = held('data/made.json', 'contracts/made.draft.schema.json') ?? { recipes: {} };
  const recipes = /** @type {Map<string, any>} */ (new Map());
  const dir = path.join(DESIGN, 'data/recipes');
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort() : []) {
    const r = held(`data/recipes/${f}`, 'contracts/recipe.draft.schema.json');
    if (r) recipes.set(f.slice(0, -5), r);
  }
  return { suite, marks, apps, page, made, recipes, problems };
}

/** @param {string} s @param {Record<string, string | number>} vars */
const words = (s, vars = {}) => s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
const glyph = (/** @type {string} */ name, /** @type {string} */ cls = 'cs-g') => String(icon(name, cls));
const fileOf = (/** @type {any} */ o) => (typeof o === 'string' ? o : o.file);
const extOf = (/** @type {string} */ f) => path.extname(f).slice(1).toLowerCase();
const IMAGE = new Set(['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp']), VIDEO = new Set(['mp4', 'webm', 'mov']), AUDIO = new Set(['wav', 'mp3', 'aac']);

/**
 * A guide: something drawn small that stands for more, with its popup.
 * @param {string} face the drawn face (an icon or a glyph) @param {string} tip the popup's markup @param {string} label its accessible name
 * @param {string} [href] where it leads @param {string} [cls]
 */
function guide(face, tip, label, href, cls = '') {
  const tag = href ? 'a' : 'span', go = href ? ` href="${esc(href)}"` : ' tabindex="0"';
  return `<${tag} class="cs-guide ${cls}"${go} aria-label="${esc(label)}">${face}<span class="cs-tip" role="tooltip">${tip}</span></${tag}>`;
}

/** @param {any} M @param {string} app @param {'lg' | 'md' | 'sm'} size */
function markOf(M, app, size) {
  const m = M.marks?.marks?.[app], P = M.page;
  return m?.sha256
    ? `<img class="cs-mark cs-mark-${size}" src="${BASE}data/marks/${m.sha256}.png" alt="" width="${size === 'lg' ? 56 : size === 'md' ? 40 : 24}" height="${size === 'lg' ? 56 : size === 'md' ? 40 : 24}" loading="lazy">`
    : `<span class="cs-mark cs-mark-${size} cs-mark-withheld">${glyph(P.glyphs.withheld)}</span>`;
}

/** An app's guide: its icon, its name and what it is best at, leading to its section. @param {any} M @param {string} app @param {'lg' | 'md' | 'sm'} size */
function appGuide(M, app, size) {
  const s = M.suite.apps[app], a = M.apps.apps[app], m = M.marks?.marks?.[app];
  const tip = `<strong>${esc(s.name)}</strong> <span class="cs-tip-sub">${esc(words(M.page.labels.release, { version: s.version, license: s.license }))}</span><span>${esc(a.best)}</span>${m?.withheld ? `<span class="cs-tip-sub">${esc(words(M.page.labels.withheld, { why: m.withheld }))}</span>` : ''}`;
  return guide(markOf(M, app, size), tip, s.name, `#app-${app}`, `cs-guide-app cs-guide-${size}`);
}

/** Where an output is served from, or null when this machine does not hold it. @param {string} id @param {any} o */
function urlOf(id, o) {
  if (o.kept) return `${BASE}data/made/${o.sha256}.${extOf(o.file)}`;
  const p = path.join(DESIGN, 'made', id, o.file);
  return fs.existsSync(p) && digestOf(p) === o.sha256 ? `${BASE}made/${encodeURIComponent(id)}/${encodeURIComponent(o.file)}` : null;
}

/** One piece: its outputs drawn by their kind, what it is, what it proves, what it was made from and by. @param {any} M @param {string} id @param {boolean} large */
function pieceOf(M, id, large) {
  const r = M.recipes.get(id), P = M.page, L = P.labels;
  if (!r) return '';
  const made = M.made.recipes[id], command = `node designs/craft-suite/scripts/craft.mjs ${id}`;
  const media = [], others = [];
  // A piece's videos open on its own still, when it makes one, rather than on their first frame.
  const stillName = Object.keys(r.outputs).find((n) => ['png', 'jpg', 'jpeg'].includes(extOf(fileOf(r.outputs[n]))) && made?.outputs?.[n]);
  const poster = stillName ? urlOf(id, made.outputs[stillName]) : null;
  for (const [name, spec] of Object.entries(r.outputs)) {
    const o = made?.outputs?.[name], file = fileOf(spec), ext = extOf(file), url = o ? urlOf(id, o) : null;
    const alt = `${r.title}: ${name}`;
    if (!url) { others.push(`<li class="cs-out cs-out-missing">${glyph(P.glyphs.notMade)} <span>${esc(file)}</span></li>`); continue; }
    if (IMAGE.has(ext)) media.push(`<a class="cs-media-item" href="${url}"><img src="${url}" alt="${esc(alt)}" loading="lazy"></a>`);
    else if (VIDEO.has(ext)) media.push(`<video class="cs-media-item" src="${url}"${poster ? ` poster="${poster}"` : ''} controls preload="metadata" playsinline aria-label="${esc(alt)}"></video>`);
    else if (AUDIO.has(ext)) media.push(`<div class="cs-media-item cs-audio"><span class="cs-audio-name">${esc(name)}</span><audio src="${url}" controls preload="none" aria-label="${esc(alt)}"></audio></div>`);
    else others.push(`<li class="cs-out"><a href="${url}">${glyph(o.kept ? P.glyphs.kept : P.glyphs.remade)} ${esc(words(L.open, { file }))}</a></li>`);
  }
  const from = Object.entries(r.inputs ?? {}).map(([name, ref]) => {
    const up = M.recipes.get(ref.recipe), sha = made?.from?.[name];
    if (!up) return '';
    const tip = `<strong>${esc(up.title)}</strong><span class="cs-tip-sub">${esc(M.suite.apps[up.app]?.name ?? up.app)} · ${esc(ref.output)}${sha ? ` · sha256 ${sha.slice(0, 12)}` : ''}</span><span>${esc(up.about)}</span>`;
    return guide(markOf(M, up.app, 'sm'), tip, `${up.title}, ${ref.output}`, `#r-${ref.recipe}`, 'cs-guide-sm');
  }).join('');
  const feeds = r.feeds.map((/** @type {string} */ f) => guide(glyph(P.glyphs.feeds[f]), `<strong>${esc(L.feeds[f])}</strong>`, L.feeds[f], undefined, 'cs-feed')).join('');
  const table = made ? `<details class="cs-made"><summary>${esc(words(L.made, { producer: made.producer }))}</summary><table><tbody>${Object.entries(made.outputs).map(([n, o]) => {
    const state = o.varies ? `${glyph(P.glyphs.varies)} ${esc(words(L.varies, { why: o.varies }))}` : o.kept ? `${glyph(P.glyphs.kept)} ${esc(L.kept)}` : `${glyph(P.glyphs.remade)} ${esc(L.remade)}`;
    return `<tr><th scope="row">${esc(n)}</th><td>${esc(o.file)}</td><td class="cs-sha">${o.sha256.slice(0, 12)}</td><td class="cs-num">${(o.bytes / 1024).toFixed(0)} KB</td><td>${state}</td></tr>`;
  }).join('')}</tbody></table></details>` : `<p class="cs-not-made">${glyph(P.glyphs.notMade)} ${esc(words(L.notMade, { command }))}</p>`;
  return `<figure class="cs-piece${large ? ' cs-piece-lg' : ''}" id="r-${esc(id)}">
  ${media.length ? `<div class="cs-media cs-media-${Math.min(media.length, 4)}">${media.join('')}</div>` : ''}
  <figcaption>
    <p class="cs-piece-head">${appGuide(M, r.app, 'sm')}<strong>${esc(r.title)}</strong><span class="cs-feeds">${feeds}</span></p>
    <p>${esc(r.about)}</p>
    <p class="cs-shows">${glyph(P.glyphs.uses)} ${esc(r.shows)}</p>
    ${from ? `<p class="cs-from"><span>${glyph(P.glyphs.input)} ${esc(L.from)}</span>${from}</p>` : ''}
    ${others.length ? `<ul class="cs-outs">${others.join('')}</ul>` : ''}
    ${table}
  </figcaption>
</figure>`;
}

/** One app: who it is, what it is best at, how we drive it, whether it repeats, its MCP, uses, hand-offs, what tripped us, and its pieces. @param {any} M @param {string} app */
function appOf(M, app) {
  const s = M.suite.apps[app], a = M.apps.apps[app], P = M.page, L = P.labels, G = P.glyphs;
  const mine = [...M.recipes.keys()].filter((id) => M.recipes.get(id).app === app);
  const chip = (/** @type {string} */ g, /** @type {string} */ text, /** @type {string} */ tip, /** @type {string} */ cls = '') => guide(`${glyph(g)}<span>${esc(text)}</span>`, tip, text, undefined, `cs-chip ${cls}`);
  const handoff = (/** @type {any} */ h) => {
    const target = M.suite.apps[h.to] ? appGuide(M, h.to, 'sm') : `<span class="cs-target">${esc(h.to)}</span>`;
    return `<li>${glyph(h.proven ? G.proven : G.unproven, `cs-g ${h.proven ? 'cs-ok' : 'cs-open'}`)}${target}<span>${esc(h.how)}</span></li>`;
  };
  return `<article class="cs-app" id="app-${esc(app)}" data-app="${esc(app)}">
  <header class="cs-app-head">${markOf(M, app, 'lg')}<div><h3>${esc(s.name)}</h3><p class="cs-app-sub">${esc(s.does)} ${esc(words(L.release, { version: s.version, license: s.license }))}</p></div></header>
  <p class="cs-best">${esc(a.best)}</p>
  <div class="cs-chips">
    ${chip(G.deterministic, L.holds[a.deterministic.holds], `<strong>${esc(L.same)}</strong><span>${esc(a.deterministic.how)}</span>`, `cs-holds-${a.deterministic.holds}`)}
    ${chip(G.mcp, words(L.mcp, { n: a.mcp.tools ?? '?' }), `<strong>${esc(a.mcp.argv)}</strong><span>${esc(a.mcp.confined ? L.confined : L.unconfined)}; ${esc(a.mcp.verified ? L.probed : L.unprobed)}</span>`)}
    ${chip(G.commands, words(L.commands, { n: a.commands }), `<strong>${esc(words(L.commands, { n: a.commands }))}</strong><span>${esc(a.headless)}</span>`)}
  </div>
  <div class="cs-app-body">
    <section class="cs-facts">
      <h4>${glyph(G.drive)} ${esc(L.drive)}</h4><p>${esc(a.headless)}</p>
      <h4>${glyph(G.uses)} ${esc(L.uses)}</h4>
      <ul class="cs-uses">${a.uses.map((/** @type {any} */ u) => `<li>${guide(glyph(G.feeds[u.feeds]), `<strong>${esc(L.feeds[u.feeds])}</strong><span>${esc(L.value[u.value])}</span>`, L.feeds[u.feeds], undefined, `cs-feed cs-value-${u.value}`)}<span>${esc(u.use)}</span></li>`).join('')}</ul>
      ${a.handoffs.length ? `<h4>${glyph(G.handoff)} ${esc(L.handoffs)}</h4><ul class="cs-handoffs">${a.handoffs.map(handoff).join('')}</ul>` : ''}
      ${a.gotchas.length ? `<h4>${glyph(G.gotcha)} ${esc(L.gotchas)}</h4><ul class="cs-gotchas">${a.gotchas.map((/** @type {string} */ g) => `<li>${esc(g)}</li>`).join('')}</ul>` : ''}
    </section>
    <section class="cs-pieces-wrap"><h4>${esc(L.pieces)}</h4>${mine.length ? `<div class="cs-pieces">${mine.map((id) => pieceOf(M, id, false)).join('')}</div>` : `<p class="cs-muted">${esc(L.noPieces)}</p>`}</section>
  </div>
</article>`;
}

/** The review page. @param {ReturnType<typeof loadModel>} M @param {{theme?: string}} [options] */
export function reviewOf(M, options = {}) {
  if (M.problems.length || !M.page || !M.suite || !M.apps) {
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Craft suite</title><link rel="stylesheet" href="/public/css/site.css"><link rel="stylesheet" href="${BASE}styles/suite.css"></head><body class="cs-page"><main class="cs-main"><h1>Craft suite</h1><ul class="cs-problems">${M.problems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></main></body></html>`;
  }
  const P = M.page, L = P.labels, sections = Object.fromEntries(P.sections.map((/** @type {any} */ s) => [s.id, s]));
  const theme = P.themes.list.some((/** @type {any} */ t) => t.id === options.theme) ? options.theme : P.themes.default;
  const order = [...P.order, ...Object.keys(M.suite.apps).filter((a) => !P.order.includes(a))];
  const head = (/** @type {string} */ id) => `<h2>${esc(sections[id].heading)}</h2><p class="cs-about">${esc(sections[id].about)}</p>`;
  const featured = P.featured.filter((/** @type {string} */ id) => M.recipes.has(id));
  const next = Object.keys(L.feeds).map((feed) => {
    const uses = order.flatMap((app) => M.apps.apps[app].uses.filter((/** @type {any} */ u) => u.feeds === feed && u.value === 'high').map((/** @type {any} */ u) => `<li>${appGuide(M, app, 'sm')}<span>${esc(u.use)}</span></li>`));
    return uses.length ? `<section class="cs-next-feed"><h3>${glyph(P.glyphs.feeds[feed])} ${esc(L.feeds[feed])}</h3><ul>${uses.join('')}</ul></section>` : '';
  }).join('');
  return `<!doctype html>
<html lang="en" data-theme="${esc(theme)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(P.title)}</title>
<link rel="stylesheet" href="/public/css/site.css">
<link rel="stylesheet" href="/public/css/workbench.css">
<link rel="stylesheet" href="${BASE}styles/suite.css">
</head>
<body class="cs-page">
${String(iconSprite())}
<a class="cs-skip" href="#main">${esc(L.skip)}</a>
<header class="cs-head">
  <nav class="cs-crumbs" aria-label="Breadcrumb"><span>${esc(P.crumb)}</span><span aria-hidden="true">›</span><span aria-current="page">${esc(P.title)}</span></nav>
  <div class="cs-themes" role="group" aria-label="${esc(L.themes)}">${P.themes.list.map((/** @type {any} */ t) => `<a href="?theme=${t.id}"${t.id === theme ? ' aria-current="true"' : ''}>${esc(t.label)}</a>`).join('')}</div>
  <h1>${esc(P.title)}</h1>
  <p class="cs-lede">${esc(P.lede)}</p>
  <nav class="cs-nav" aria-label="${esc(L.sectionsNav)}">${P.sections.map((/** @type {any} */ s) => `<a href="#${s.id}">${esc(s.heading)}</a>`).join('')}</nav>
</header>
<main id="main" class="cs-main">
  ${sections.featured && featured.length ? `<section id="featured" class="cs-section">${head('featured')}<div class="cs-featured">${featured.map((/** @type {string} */ id) => pieceOf(M, id, true)).join('')}</div></section>` : ''}
  ${sections.chain ? `<section id="chain" class="cs-section">${head('chain')}<ol class="cs-chain">${order.map((app) => `<li>${appGuide(M, app, 'md')}<span class="cs-chain-name">${esc(M.suite.apps[app].name)}</span></li>`).join('')}</ol></section>` : ''}
  ${sections.apps ? `<section id="apps" class="cs-section">${head('apps')}${order.map((app) => appOf(M, app)).join('')}</section>` : ''}
  ${sections.next ? `<section id="next" class="cs-section">${head('next')}<div class="cs-next">${next}</div></section>` : ''}
</main>
<footer class="cs-foot"><p>${esc(L.footer)}</p></footer>
</body>
</html>
`;
}
