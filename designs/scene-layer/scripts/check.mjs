// @ts-check
/**
 * Everything the scene layer holds, checked in seconds, with no browser and no estate; it prints what it finds, one line each, and exits 1 when anything
 * is found. Nothing an agent (or anyone) writes escapes it:
 *
 *   - every scene: its contract, every reference it makes, its time, its rules on every path its choices take, and the rig rules of the types it uses
 *     (scripts/layer.mjs problems: the checks the consumer's agent loop will hold a model's scene to);
 *   - every page and page data on disk is exactly what the layer builds from that data (scripts/pages.mjs), and no other file sits beside them;
 *   - the runtime (scripts/scene.js) uses exactly the hooks data/hooks.json declares, read from its own text the way the app reads its scripts'
 *     (test/helpers/markup.js scriptHooks), and every selector it declares is found in the pages the layer writes;
 *   - every class the layer's stylesheet styles is drawn by a page or toggled by the runtime, and every class a page draws is styled.
 *
 *   node designs/scene-layer/scripts/check.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, loadLayer, problems, holdHooks } from './layer.mjs';
import { buildPages } from './pages.mjs';

const { scriptHooks, selectorParts, renderedHookTargets, renderedClasses } = await import(pathToFileURL(path.join(ROOT, 'test/helpers/markup.js')).href);
const L = loadLayer();
const read = (/** @type {string} */ p) => fs.readFileSync(p, 'utf8');
let found = 0;
const report = (/** @type {string} */ what, /** @type {string[]} */ list, /** @type {string} */ held) => { found += list.length; console.log(list.length ? `${what}: ${list.length} found\n  ${list.join('\n  ')}` : `${what}: holds (${held})`); };

// The scenes.
for (const id of Object.keys(L.scenes)) {
  const p = problems(L, id), s = L.scenes[id];
  report(id, p, `${s.things.length} things, ${s.objects.length} object types, ${s.tracks.length} tracks, ${p.checked} references resolved`);
}

// The pages: what is on disk is what the layer builds from the data, and nothing else is beside it.
const { files } = buildPages(L);
const pageFindings = [];
for (const [file, text] of files) {
  const full = path.join(DESIGN, file);
  if (!fs.existsSync(full)) pageFindings.push(`${file}: missing; render.mjs writes it`);
  else if (read(full) !== text) pageFindings.push(`${file}: not what the layer writes from the data; render.mjs writes it from data that holds its checks, and nothing else does`);
}
for (const name of fs.existsSync(path.join(DESIGN, 'scenes')) ? fs.readdirSync(path.join(DESIGN, 'scenes')) : []) {
  if (!files.has(`scenes/${name}`)) pageFindings.push(`scenes/${name}: no scene of the layer's data makes it`);
}
report('pages', pageFindings, `${files.size} files, each what the layer writes`);

// The runtime's hooks: exactly what it declares, every selector found in the pages, every toggled class styled.
const hooks = JSON.parse(read(path.join(DESIGN, 'data/hooks.json')));
const hookFindings = holdHooks(hooks);
if (!hookFindings.length) {
  const used = scriptHooks(read(path.join(ROOT, hooks.script)));
  const declared = {
    selectors: new Set(hooks.selectors.map((/** @type {any} */ s) => s.selector)),
    toggled: new Set(hooks.toggledClasses.map((/** @type {any} */ t) => t.class)),
    containsChecks: new Set(hooks.checkedClasses.map((/** @type {any} */ t) => t.class)),
    readAttrs: new Set(hooks.readAttributes.map((/** @type {any} */ a) => a.attribute)),
    setAttrs: new Set(hooks.setAttributes.map((/** @type {any} */ a) => a.attribute)),
    setVars: new Set(hooks.customProperties.map((/** @type {any} */ p) => p.name)),
  };
  for (const key of /** @type {(keyof typeof declared)[]} */ (Object.keys(declared))) {
    for (const v of used[key]) if (!declared[key].has(v)) hookFindings.push(`${hooks.script} uses ${key} ${v}, which data/hooks.json does not declare`);
    for (const v of declared[key]) if (!used[key].has(v)) hookFindings.push(`data/hooks.json declares ${key} ${v}, which ${hooks.script} does not use`);
  }
  const pages = [...files].filter(([file]) => file.startsWith('scenes/') && file.endsWith('.html')).map(([, text]) => renderedHookTargets(text));
  const markup = { classes: new Set(pages.flatMap((m) => [...m.classes])), ids: new Set(pages.flatMap((m) => [...m.ids])), attrs: new Set(pages.flatMap((m) => [...m.attrs])), tags: new Set(pages.flatMap((m) => [...m.tags])) };
  for (const selector of declared.selectors) {
    const p = selectorParts(selector);
    const ok = p.classes.every((/** @type {string} */ c) => markup.classes.has(c) || declared.toggled.has(c)) && p.ids.every((/** @type {string} */ i) => markup.ids.has(i))
      && p.attrs.every((/** @type {string} */ a) => markup.attrs.has(a) || declared.setAttrs.has(a)) && p.tags.every((/** @type {string} */ t) => markup.tags.has(t));
    if (!ok) hookFindings.push(`${selector}: no page the layer writes has it`);
  }
  hooks.used = declared;
}
report('hooks', hookFindings, `${hooks.selectors.length} selectors, ${hooks.customProperties.length} custom properties, each used and found`);

// The stylesheet: every class it styles is drawn or toggled, and every class drawn is styled by it or the app's own stylesheets.
const cssClasses = (/** @type {string} */ css) => new Set([...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]));
const own = cssClasses(read(path.join(DESIGN, 'styles/scene.css')));
const app = new Set(['public/css/site.css', 'public/css/workbench.css'].flatMap((f) => [...cssClasses(read(path.join(ROOT, f)))]));
const drawn = new Set([...files.values()].filter((_, i) => [...files.keys()][i].endsWith('.html')).flatMap((text) => [...renderedClasses(text)]));
const toggled = new Set(hooks.toggledClasses.map((/** @type {any} */ t) => t.class));
const styleFindings = [];
for (const c of own) if (!drawn.has(c) && !toggled.has(c)) styleFindings.push(`styles/scene.css styles .${c}, which no page draws and the runtime does not toggle`);
for (const c of drawn) if (!own.has(c) && !app.has(c)) styleFindings.push(`a page draws class ${c}, which no stylesheet styles`);
report('stylesheet', styleFindings, `${own.size} classes, each drawn or toggled; every class drawn is styled`);

process.exit(found ? 1 : 0);
