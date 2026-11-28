// @ts-check
/**
 * Everything the scene layer holds, checked in seconds, with no browser and no estate; it prints what it finds, one line each, and exits 1 when anything
 * is found:
 *
 *   - every scene: its contract, every reference it makes, its time, its rules on every path its choices take, and the rig rules of the types it uses
 *     (scripts/layer.mjs problems: the checks the consumer's agent loop will hold a model's scene to);
 *   - every figure the catalog stands up from recipes (data/figures.json, put together from data/kits): the type contract, the rig rules and the
 *     artwork it wears; and each kind's gallery (scripts/gallery.mjs), built as it is when asked for, held to every check a scene is;
 *   - nothing exists for a scene but its data: no page, page data or other generated file sits in the design, since every page is built when it is
 *     asked for (scripts/serve.mjs, pages.mjs) and a model can only ever write a scene's JSON; the clips its lines are spoken in (scripts/voice.mjs,
 *     never committed) are each named once by their list, and how many of each scene's lines are spoken is said;
 *   - the runtime (scripts/scene.js) uses exactly the hooks data/hooks.json declares, read from its own text the way the app reads its scripts'
 *     (test/helpers/markup.js scriptHooks), and every selector it declares is found in the pages the layer builds;
 *   - every class the layer's stylesheet styles is drawn by a page or toggled by the runtime, and every class a page draws is styled.
 *
 *   node designs/scene-layer/scripts/check.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ARTWORK_DIR, SOUND_DIR, DESIGN, ROOT, artworkBytes, soundBytes, loadLayer, problems, holdHooks, linesOf, figureProblems } from './layer.mjs';
import { collectionOf, figuresOf, pageOf, refusedOf, reviewOf } from './pages.mjs';
import { galleryId, galleryOf, kindsOf } from './gallery.mjs';

const { scriptHooks, selectorParts, renderedHookTargets, renderedClasses } = await import(pathToFileURL(path.join(ROOT, 'test/helpers/markup.js')).href);
const L = loadLayer();
const read = (/** @type {string} */ p) => fs.readFileSync(p, 'utf8');
let found = 0;
const report = (/** @type {string} */ what, /** @type {string[]} */ list, /** @type {string} */ held) => { found += list.length; console.log(list.length ? `${what}: ${list.length} found\n  ${list.join('\n  ')}` : `${what}: holds (${held})`); };

// The scenes, and the pages the layer builds from those that hold.
/** @type {string[]} */
const scenePages = [];
for (const id of Object.keys(L.scenes)) {
  const p = problems(L, id), s = L.scenes[id], lines = linesOf(L, s), voiced = lines.filter((l) => l.voice).length, heard = lines.filter((l) => l.clip).length;
  report(id, p, `${s.things.length} things, ${s.objects.length} object types, ${s.tracks.length} tracks, ${p.checked} references resolved${voiced ? `, ${heard} of ${voiced} lines spoken` : ''}`);
  if (!p.length) scenePages.push(pageOf(L, id));
}
const otherPages = [reviewOf(L), refusedOf(L, Object.keys(L.scenes)[0], ['a finding']), ...L.collections.map((/** @type {any} */ c) => collectionOf(L, c))];

// The figures, whole, and each kind's gallery as the server builds it when it is asked for (then gone again: it is never written).
const kinds = kindsOf(L);
report('figures', figureProblems(L), `${Object.keys(L.figures).length} figures of ${kinds.length} kinds, put together from ${Object.keys(L.kits).length} kits`);
if (kinds.length) otherPages.push(figuresOf(L));
for (const k of kinds) {
  const id = galleryId(k.kit);
  L.scenes[id] = galleryOf(L, k.kit);
  const p = problems(L, id);
  report(id, p, `${k.figures.length} figures, ${p.checked} references resolved`);
  if (!p.length) scenePages.push(pageOf(L, id));
  delete L.scenes[id];
}

// Nothing exists for a scene but its data: the design holds its contracts, its data, its tools, its stylesheet and the briefs scenes are written from
// (prose a person wrote, longer than a scene's source can carry), and no page or page data; and the clips its lines are spoken in, never committed,
// with their list, which names every clip there once and no other.
const voiceDir = L.layer.voice.dir;
const kept = new Set(['README.md', 'visual-art-scenes.md', '.gitignore', 'briefs', 'contracts', 'data', 'scripts', 'styles', voiceDir]);
const fileFindings = [];
for (const name of fs.readdirSync(DESIGN)) if (!kept.has(name)) fileFindings.push(`${name}: the design keeps no page or page data; every page is built when it is asked for`);
for (const name of fs.readdirSync(path.join(DESIGN, 'scripts'))) if (!/\.(mjs|js)$/.test(name)) fileFindings.push(`scripts/${name}: not a tool or the runtime`);
// A retained model can name the tool that made it. Its source lives beside the GLBs and is never served by the player.
const imports = L.layer.solid?.imports;
if (imports) {
  const sourceDir = path.join(ROOT, imports.dir, 'sources');
  const declared = new Set(Object.values(imports.assets).flatMap((/** @type {any} */ asset) => asset.generator ? [asset.generator] : []));
  const sources = new Set();
  if (fs.existsSync(sourceDir)) {
    for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
      if (entry.isFile() && declared.has(entry.name)) sources.add(entry.name);
      else fileFindings.push(`${imports.dir}/sources/${entry.name}: no retained model declares this source file`);
    }
  }
  for (const name of declared) if (!sources.has(name)) fileFindings.push(`${imports.dir}/sources/${name}: missing model generator`);
}
if (fs.existsSync(path.join(DESIGN, 'briefs'))) for (const name of fs.readdirSync(path.join(DESIGN, 'briefs'))) if (!name.endsWith('.md')) fileFindings.push(`briefs/${name}: not a brief`);
for (const dir of ['styles']) for (const name of fs.readdirSync(path.join(DESIGN, dir))) if (!name.endsWith('.css')) fileFindings.push(`${dir}/${name}: not a stylesheet`);
if (fs.existsSync(path.join(DESIGN, voiceDir))) {
  const there = new Set(fs.readdirSync(path.join(DESIGN, voiceDir)).filter((n) => n !== 'clips.json')), listed = new Set();
  if (!fs.existsSync(path.join(DESIGN, voiceDir, 'clips.json'))) fileFindings.push(`${voiceDir}/: no clips.json lists its clips`);
  for (const c of L.clips) {
    if (listed.has(c.file)) fileFindings.push(`${voiceDir}/clips.json lists ${c.file} twice`);
    listed.add(c.file);
    if (!there.has(c.file)) fileFindings.push(`${voiceDir}/clips.json lists ${c.file}, which is not there`);
    // How open a mouth saying it is: a moment for every 1/rate of a second of it, as the layer measures now (else voice.mjs measures it again).
    if (Math.abs(c.open.length - c.seconds * L.layer.voice.open.rate) > 1) fileFindings.push(`${voiceDir}/clips.json: ${c.file} has ${c.open.length} moments of opening for its ${c.seconds} s at ${L.layer.voice.open.rate} a second: run voice.mjs`);
  }
  for (const n of there) if (!listed.has(n)) fileFindings.push(`${voiceDir}/${n}: no clip of the list`);
}
report('files', fileFindings, `nothing for a scene but its data${L.clips.length ? `, and ${L.clips.length} spoken clips, each listed` : ''}`);

const digests = new Set(Object.values(L.artwork).map((a) => a.sha256));
const artworkFindings = [...digests].flatMap((digest) => artworkBytes(digest) ? [] : [`${digest}.png: missing or invalid retained artwork`]);
for (const file of fs.readdirSync(ARTWORK_DIR)) {
  if (!file.endsWith('.png') || !digests.has(file.slice(0, -4))) artworkFindings.push(`${file}: outside the shared artwork catalog`);
}
report('artwork', artworkFindings, `${digests.size} retained PNGs held by digest`);

const soundFiles = new Set(Object.values(L.sound).map((clip) => `${clip.sha256}.wav`));
const soundFindings = Object.entries(L.sound).flatMap(([id, clip]) => soundBytes(clip) ? [] : [`${id}: invalid WAV, duration or digest`]);
for (const file of fs.readdirSync(SOUND_DIR)) {
  if (!soundFiles.has(file)) soundFindings.push(`${file}: outside the shared sound catalog`);
}
report('sound', soundFindings, `${soundFiles.size} retained WAVs held by digest and duration`);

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
  const pages = scenePages.map((text) => renderedHookTargets(text));
  const markup = { classes: new Set(pages.flatMap((m) => [...m.classes])), ids: new Set(pages.flatMap((m) => [...m.ids])), attrs: new Set(pages.flatMap((m) => [...m.attrs])), tags: new Set(pages.flatMap((m) => [...m.tags])) };
  for (const selector of declared.selectors) {
    const p = selectorParts(selector);
    const ok = p.classes.every((/** @type {string} */ c) => markup.classes.has(c) || declared.toggled.has(c)) && p.ids.every((/** @type {string} */ i) => markup.ids.has(i))
      && p.attrs.every((/** @type {string} */ a) => markup.attrs.has(a) || declared.setAttrs.has(a)) && p.tags.every((/** @type {string} */ t) => markup.tags.has(t));
    if (!ok) hookFindings.push(`${selector}: no page the layer builds has it`);
  }
}
report('hooks', hookFindings, `${hooks.selectors.length} selectors, ${hooks.customProperties.length} custom properties, each used and found`);

// The runtime on the shared engine: a method of its own takes no name the engine uses unless it is an override the engine declares, and a property
// of its own takes no name of an engine method (twice a name shadowed the engine's, and the scene went blank: view, then framing).
const engineText = read(path.join(ROOT, 'public/js/spatial-engine.js')), runtimeText = read(path.join(DESIGN, 'scripts/scene.js'));
const classBody = (/** @type {string} */ text, /** @type {string} */ name) => { const at = text.indexOf(`class ${name}`); return at < 0 ? '' : text.slice(at, text.indexOf('\n}', at)); };
const methodsOf = (/** @type {string} */ body) => new Set([...body.matchAll(/^\t(\w+)\(/gm)].map((m) => m[1]).filter((n) => n !== 'constructor'));
const propsOf = (/** @type {string} */ body) => new Set([...body.matchAll(/this\.(\w+)\s*=(?!=)/g)].map((m) => m[1]));
const engineBody = classBody(engineText, 'SFXSpatialEngine'), runtimeBody = classBody(runtimeText, 'Scene');
const engineMethods = methodsOf(engineBody), engineProps = propsOf(engineBody), overrides = new Set(['paint', 'afterPaint', 'onResize', 'onLost']);
const runtimeFindings = [];
for (const m of methodsOf(runtimeBody)) if ((engineMethods.has(m) || engineProps.has(m)) && !overrides.has(m)) runtimeFindings.push(`scripts/scene.js: its method ${m} takes a name the engine uses`);
for (const p of propsOf(runtimeBody)) if (engineMethods.has(p)) runtimeFindings.push(`scripts/scene.js: its property ${p} takes the name of an engine method`);
report('runtime', runtimeFindings, `${methodsOf(runtimeBody).size} methods and ${propsOf(runtimeBody).size} properties, none shadowing the engine`);

// The stylesheet: every class it styles is drawn or toggled, and every class drawn is styled by it or the app's own stylesheets.
const cssClasses = (/** @type {string} */ css) => new Set([...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]));
const own = cssClasses(read(path.join(DESIGN, 'styles/scene.css')));
const app = new Set(['public/css/site.css', 'public/css/workbench.css'].flatMap((f) => [...cssClasses(read(path.join(ROOT, f)))]));
const drawn = new Set([...scenePages, ...otherPages].flatMap((text) => [...renderedClasses(text)]));
const toggled = new Set(hooks.toggledClasses.map((/** @type {any} */ t) => t.class));
const styleFindings = [];
for (const c of own) if (!drawn.has(c) && !toggled.has(c)) styleFindings.push(`styles/scene.css styles .${c}, which no page draws and the runtime does not toggle`);
for (const c of drawn) if (!own.has(c) && !app.has(c)) styleFindings.push(`a page draws class ${c}, which no stylesheet styles`);
report('stylesheet', styleFindings, `${own.size} classes, each drawn or toggled; every class drawn is styled`);

process.exit(found ? 1 : 0);
