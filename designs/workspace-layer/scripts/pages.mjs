// @ts-check
/**
 * The workspace layer's pages, built when they are asked for (scripts/serve.mjs) from the data and nothing else; no page and no page data is ever written
 * to a file. A workspace is its data (data/workspaces/<id>.json) and what it names, read where it lives: nothing exists for it beside it. Its page is
 * the workbench's page language (the app's own stylesheets) around the blocks the renderer draws (scripts/render.mjs), with the design's own header: the
 * badge, the way back and the theme switch. Every word is the data's: the workspace's sources, or the layer's own words (data/layer.json words).
 *
 *   import { workspacePageOf, todayPageOf, reviewOf, refusedOf } from './pages.mjs';
 *   workspacePageOf(L, id, { theme })   the page of a workspace that holds every check (the caller checks first: scripts/render.mjs problems)
 *   todayPageOf(L, id, body, { theme }) the app's own page body in this layer's shell, for the review's parity pane
 *   await reviewOf(L, { theme })        the review page: what the design proves, every workspace, the parity, the block types, the reads, the costs
 *   refusedOf(L, id, found, { theme })  the page that says why a workspace that breaks its checks is not drawn
 *
 * Every address starts from where the layer is served (L.base: its data/layer.json served), so another design's layer is served under its own folder.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, fill } from './layer.mjs';
import { renderWorkspace, effective } from './render.mjs';
import { todayOf, comparable, compare } from './today.mjs';

const { iconSprite } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
const esc = (/** @type {unknown} */ s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export const workspaceUrl = (/** @type {import('./layer.mjs').Layer} */ L, /** @type {string} */ id) => `${L.base}workspaces/${encodeURIComponent(id)}`;
export const todayUrl = (/** @type {import('./layer.mjs').Layer} */ L, /** @type {string} */ id) => `${L.base}today/${encodeURIComponent(id)}`;
/** An address with one more of its query's members. @param {string} url @param {string} key @param {string} value */
const withParam = (url, key, value) => `${url}${url.includes('?') ? '&' : '?'}${key}=${encodeURIComponent(value)}`;

/** @param {import('./layer.mjs').Layer} L @param {string} title @param {string} theme */
const head = (L, title, theme) => `<!doctype html>
<!-- built by designs/workspace-layer/scripts/pages.mjs when asked for; a design never ships -->
<html lang="en" data-theme="${esc(theme)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="${esc(theme)}">
<title>${esc(title)}</title>
${L.layer.styles.map((/** @type {string} */ href) => `<link rel="stylesheet" href="${esc(href)}">`).join('\n')}
</head>`;

/** The theme switch: a link per theme to this page drawn in it, so it works with no script; the server remembers the pick, and the links carry the situation. @param {import('./layer.mjs').Layer} L @param {string} here @param {string} theme */
const themes = (L, here, theme) => `<nav class="ws-themes" aria-label="${esc(L.words.theme)}" data-ws-themes>${L.layer.themes.list.map((/** @type {any} */ t) => `<a class="ws-theme" href="${withParam(here, 'theme', t.id)}"${t.id === theme ? ' aria-current="page"' : ''}>${esc(t.label)}</a>`).join('')}</nav>`;

/** The design's header over a workspace's page: the badge, the way back, the theme switch. @param {import('./layer.mjs').Layer} L @param {string} here @param {string} theme */
const designHead = (L, here, theme) => `<header class="ws-head">
${themes(L, here, theme)}
<p class="ws-badge"><span>${esc(L.words.design)}</span><a class="ws-back" href="${L.base}">${esc(L.words.back)}</a></p>
</header>`;

/**
 * A side panel: a disclosure the person can collapse, that stays in view while the page scrolls, with a splitter between it and the page that the
 * runtime drags (or the arrow keys move) to resize it; its body is what the runtime puts in place again when the situation changes (the right one,
 * which follows from it). Without the script, the browser's own handle at the panel's foot resizes it.
 * @param {import('./layer.mjs').Layer} L @param {string} side @param {{ title: string, open: boolean, html: string }} p
 */
const panel = (L, side, p) => {
  const box = `<details class="ws-panel ws-panel-${side}" data-ws-panel="${side}"${p.open ? ' open' : ''}>
<summary class="ws-panel-title">${esc(p.title)}</summary>
<div class="ws-panel-body" data-ws-panel-body="${side}">${p.html}</div>
</details>`;
  const bar = `<div class="ws-splitter" data-ws-splitter="${side}" role="separator" aria-orientation="vertical" aria-label="${esc(fill(L.words.resize, { panel: p.title }))}" tabindex="0"></div>`;
  return side === 'left' ? `${box}\n${bar}` : `${bar}\n${box}`;
};

/**
 * A page of the workbench's page language around what a workspace drew: the design's header; then, side by side, the left panel, the view (the top
 * bar the workspace declares, then the page) and the right panel, as one form when there is anything to set; then the layer's runtime.
 * @param {import('./layer.mjs').Layer} L @param {string} title @param {string} here @param {string} theme
 * @param {{ top: string, html: string, panels: Record<string, { title: string, open: boolean, html: string }>, form: boolean }} drawn
 */
const shell = (L, title, here, theme, drawn) => `${head(L, title, theme)}
<body class="wb-body ws-body">
${String(iconSprite())}
${designHead(L, here, theme)}
${drawn.form ? `<form class="ws-split" method="get" action="" aria-label="${esc(title)}" data-ws-split data-ws-inputs data-ws-lit="${L.layer.lit.ms}">` : `<div class="ws-split" data-ws-split data-ws-lit="${L.layer.lit.ms}">`}
${drawn.panels.left ? `${panel(L, 'left', drawn.panels.left)}\n` : ''}<div class="ws-view" data-ws-view>
${drawn.top ? `<div class="ws-top">${drawn.top}</div>\n` : ''}<div class="wb-page wb-ls-page">
${drawn.html}
</div>
</div>
${drawn.panels.right ? `${panel(L, 'right', drawn.panels.right)}\n` : ''}${drawn.form ? '</form>' : '</div>'}
${L.layer.scripts.map((/** @type {string} */ src) => `<script src="${esc(src)}"></script>`).join('\n')}
</body>
</html>
`;

/**
 * The page of a workspace that holds every check, in a theme, at the situation given (the page's address carries it, so the theme switch keeps it).
 * @param {import('./layer.mjs').Layer} L @param {string} id @param {{ theme?: string, inputs?: Record<string, string>, figures?: any }} [options]
 */
export function workspacePageOf(L, id, options = {}) {
  const theme = options.theme ?? L.workspaces[id]?.theme ?? L.layer.themes.default;
  const drawn = renderWorkspace(L, id, { theme, inputs: options.inputs, figures: options.figures });
  const query = new URLSearchParams(drawn.query);
  const here = query.size ? `${workspaceUrl(L, id)}?${query}` : workspaceUrl(L, id);
  return { html: shell(L, drawn.title, here, theme, drawn), drawn };
}

/** The app's own page body in this layer's shell, for the review's parity pane. @param {import('./layer.mjs').Layer} L @param {string} id @param {string} body @param {{ theme?: string }} [options] */
export function todayPageOf(L, id, body, options = {}) {
  const theme = options.theme ?? L.layer.themes.default;
  return shell(L, L.words.today, todayUrl(L, id), theme, { top: '', html: body, panels: {}, form: false });
}

/** The page of a workspace that breaks its checks: what was found, and no drawing. @param {import('./layer.mjs').Layer} L @param {string} id @param {string[]} found @param {{ theme?: string }} [options] */
export function refusedOf(L, id, found, options = {}) {
  const theme = options.theme ?? L.layer.themes.default, W = L.words;
  return `${head(L, id, theme)}
<body class="wb-body ws-body">
${designHead(L, workspaceUrl(L, id), theme)}
<main class="ws-main ws-review">
<h1>${esc(id)}</h1>
<p class="ws-note">${esc(W.refused)}</p>
<ul class="ws-found">
${found.map((f) => `<li>${esc(f)}</li>`).join('\n')}
</ul>
</main>
</body>
</html>
`;
}

/** What a read is, in words. @param {import('./layer.mjs').Layer} L @param {string} name @param {any} r */
const readWords = (L, name, r) => {
  const W = L.words;
  if (r.file) return fill(W.readFile, { name, path: r.file });
  if (r.folder) return fill(W.readFolder, { name, path: r.folder });
  const names = Object.keys(r.carry ?? {});
  return fill(W.readIndex, { name, path: r.index, key: r.key, carry: names.length ? fill(W.readCarry, { names: names.join(', ') }) : '' });
};

/**
 * The review page, in a theme: what the design proves; every workspace with its facts; the parity of each that draws a page of the app's, both pages
 * side by side; the block types with their slots; what each workspace reads; and what it costs.
 * @param {import('./layer.mjs').Layer} L @param {{ theme?: string, figures?: any }} [options]
 */
export async function reviewOf(L, options = {}) {
  const W = L.words, theme = options.theme ?? L.layer.themes.default, figures = options.figures;
  // The workspaces that draw a page of the app's first, then the ones made from them.
  const ids = Object.keys(L.workspaces).sort((a, b) => Number(Boolean(L.workspaces[b].parity)) - Number(Boolean(L.workspaces[a].parity)) || a.localeCompare(b));
  const drawn = Object.fromEntries(ids.map((id) => [id, renderWorkspace(L, id, { theme, figures })]));
  const bytes = (/** @type {string} */ id) => fs.statSync(path.join(ROOT, L.layer.workspaces, `${id}.json`)).size.toLocaleString('en-US');
  const entries = ids.map((id) => {
    const ws = L.workspaces[id], d = drawn[id], types = new Set(JSON.stringify([ws.blocks, ws.panels ?? {}]).match(/"block":"([a-z0-9-]+)"/g) ?? []);
    return `<li class="ws-entry">
<h3><a href="${workspaceUrl(L, id)}">${esc(d.title)}</a></h3>
<p>${esc(ws.about)}</p>
<p class="ws-facts">${esc(fill(W.facts, { bytes: bytes(id), blocks: d.blocks, types: types.size, figures: d.figures.length, reads: Object.keys(effective(L, ws).ws.reads ?? {}).length }))}</p>
</li>`;
  }).join('\n');
  const parity = [];
  for (const id of ids) {
    const ws = L.workspaces[id];
    if (!ws.parity) { parity.push(`<section class="ws-parity"><h3>${esc(drawn[id].title)}</h3><p class="ws-verdict">${esc(W.parityNone)}</p></section>`); continue; }
    const today = await todayOf(L, ws);
    const a = comparable(today.body, L.layer.app.replace(/\/admin\/workbench$/, '').replace(/^https?:\/\/[^/]+$/, (m) => m)), b = comparable(`<div class="wb-page wb-ls-page">${drawn[id].html}</div>`, new URL(L.layer.app).origin);
    const diff = compare(a, b);
    const verdict = diff ? fill(W.parityDiffers, { at: diff.at.toLocaleString('en-US'), today: diff.today, here: diff.here }) : fill(W.parityHolds, { n: a.length.toLocaleString('en-US') });
    parity.push(`<section class="ws-parity">
<h3>${esc(drawn[id].title)}</h3>
<p class="ws-verdict">${esc(verdict)}</p>
<div class="ws-panes">
<div class="ws-pane"><p class="ws-pane-label">${esc(W.today)}</p><iframe class="ws-pane-frame" src="${withParam(todayUrl(L, id), 'theme', theme)}" title="${esc(W.today)}" loading="lazy"></iframe></div>
<div class="ws-pane"><p class="ws-pane-label">${esc(W.layer)}</p><iframe class="ws-pane-frame" src="${withParam(workspaceUrl(L, id), 'theme', theme)}" title="${esc(W.layer)}" loading="lazy"></iframe></div>
</div>
</section>`);
  }
  const blocks = Object.values(L.blocks).map((/** @type {any} */ b) => {
    const slots = Object.entries(b.slots).map(([name, s]) => fill(W.slot, { name, kind: /** @type {any} */ (s).kind + (/** @type {any} */ (s).fields ? fill(W.fields, { fields: Object.entries(/** @type {any} */ (s).fields).map(([f, k]) => `${f}: ${k}`).join(', ') }) : ''), required: /** @type {any} */ (s).required ? W.requiredMark : '' }));
    return `<li><b>${esc(b.label)}</b> <code>${esc(b.id)}</code><span>${esc(b.meaning)}</span><span class="ws-slots">${esc(W.slots)}: ${esc(slots.join(' · '))}</span></li>`;
  }).join('\n');
  const reads = ids.map((id) => `<li><b>${esc(drawn[id].title)}</b><ul class="ws-reads">${Object.entries(effective(L, L.workspaces[id]).ws.reads ?? {}).map(([name, r]) => `<li>${esc(readWords(L, name, /** @type {any} */ (r)))}</li>`).join('')}</ul></li>`).join('\n');
  const situation = ids.map((id) => { const ws = effective(L, L.workspaces[id]).ws, n = Object.keys(ws.inputs ?? {}).length; return `<li>${esc(n ? fill(W.situationLine, { id, inputs: n, math: Object.keys(ws.math ?? {}).length + Object.keys(ws.derived ?? {}).length, decisions: Object.keys(ws.decisions ?? {}).length }) : fill(W.situationNone, { id }))}</li>`; }).join('\n');
  const costs = ids.map((id) => `<li>${esc(fill(W.costLine, { id, bytes: bytes(id), page: Math.round(workspacePageOf(L, id, { theme: 'dark', figures }).html.length / 1024).toLocaleString('en-US') }))}</li>`).join('\n');
  return `${head(L, W.title, theme)}
<body class="wb-body ws-body">
${String(iconSprite())}
<main class="ws-main ws-review">
<header class="ws-head">
${themes(L, L.base, theme)}
<p class="ws-badge"><span>${esc(W.design)}</span></p>
<h1>${esc(W.title)}</h1>
<p class="ws-about">${esc(W.about)}</p>
</header>
<ul class="ws-proves">
${(W.proves ?? []).map((/** @type {string} */ p) => `<li>${esc(p)}</li>`).join('\n')}
</ul>
<h2>${esc(W.workspaces)}</h2>
<p class="ws-note">${esc(W.workspacesAbout)}</p>
<ul class="ws-entries">
${entries}
</ul>
<h2>${esc(W.parityHeading)}</h2>
<p class="ws-note">${esc(W.parityAbout)}</p>
${parity.join('\n')}
<h2>${esc(W.blocksHeading)}</h2>
<p class="ws-note">${esc(W.blocksAbout)}</p>
<ul class="ws-list">
${blocks}
</ul>
<h2>${esc(W.readsHeading)}</h2>
<p class="ws-note">${esc(W.readsAbout)}</p>
<ul class="ws-list">
${reads}
</ul>
<h2>${esc(W.situationHeading)}</h2>
<p class="ws-note">${esc(W.situationAbout)}</p>
<ul class="ws-list">
${situation}
</ul>
<h2>${esc(W.costs)}</h2>
<p class="ws-note">${esc(W.costsAbout)}</p>
<ul class="ws-list">
${costs}
</ul>
</main>
</body>
</html>
`;
}
