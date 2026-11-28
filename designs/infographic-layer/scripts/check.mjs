// @ts-check
/**
 * Everything the infographic layer holds, checked in seconds, with no browser and no estate; it prints what it finds, one line each, and exits 1 when
 * anything is found:
 *
 *   - every infographic: its contract, every name it uses, every token it draws with in its look, its types' rig rules, its time on every trace, and
 *     the geometry its structure is held to (scripts/layer.mjs problems: the checks an agent loop would hold a model's infographic to);
 *   - its Spatial view: the same infographic stood up as a scene (scripts/spatial.mjs) holds the scene layer's own checks;
 *   - every sheet (scripts/sheet.mjs sheetProblems): its contract, every name it uses, each panel's infographic's own checks and the trace it names,
 *     and, laid out as one infographic, every check above; its Spatial view the scene layer's own checks;
 *   - every type and look on its own, used or not: its contract, its faces and its rig;
 *   - nothing exists for an infographic but its data: no page, page data or other generated file sits in the design;
 *   - the artwork: every asset of the layer's catalogs retained by a digest that holds, made from a recipe of its set whose motifs put in place hold the
 *     recipe contract, nothing else in data/artwork, every motif used, and each emblem naming its estate object once, no two drawn the same;
 *   - the pages hold no inline style and no inline script (the app's CSP is style-src and script-src 'self');
 *   - the runtime (scripts/play.js) uses exactly the hooks data/hooks.json declares, read from its own text the way the app reads its scripts'
 *     (test/helpers/markup.js scriptHooks), and every selector it declares is found in the pages the layer builds;
 *   - every class the stylesheet styles is drawn by a page or toggled by the runtime, and every class a page draws is styled (the Spatial view's
 *     figure by the scene layer's stylesheet, which the page loads for it).
 *
 *   - every card picture's storyboard (scripts/storyboard.mjs): held to its contract, and its picture's run, start, artwork and props as it writes them.
 *   - every source text (scripts/sections.mjs): its source.json held to its contract, and its section documents as it writes them.
 *
 *   node designs/infographic-layer/scripts/check.mjs [<infographic> ...]
 *
 * Named infographics are checked alone, in seconds: each in both views, in every theme and both ways its flows play, and its storyboard. The checks of
 * the whole layer (the sheets, the pages and their hooks and styles, the files, the artwork) run only when none is named.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, loadLayer, problems, rigProblems, expand, timeOf, standingProblems, contracts, findings, recipeOps, traceButton } from './layer.mjs';
import { pageOf, sheetPageOf, flowPageOf, studioOf, refusedOf, reviewOf, galleryOf, stillOf, sheetStillOf, standing } from './pages.mjs';
import { sceneOf } from './spatial.mjs';
import { sheetOf, sheetProblems } from './sheet.mjs';
import { withLayouts } from './layouts.mjs';
import { storyboards } from './storyboard.mjs';
import { sources, sections } from './sections.mjs';

const { scriptHooks, selectorParts, renderedHookTargets, renderedClasses } = await import(pathToFileURL(path.join(ROOT, 'test/helpers/markup.js')).href);
const scenes = await import(pathToFileURL(path.join(ROOT, 'designs/scene-layer/scripts/layer.mjs')).href);
const started = Date.now();
const L = loadLayer();
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
for (const id of only) if (!L.infographics[id]) { console.error(`${id}: none of the layer's infographics`); process.exit(2); }
const named = (/** @type {string} */ id) => !only.length || only.includes(id);
const read = (/** @type {string} */ p) => fs.readFileSync(p, 'utf8');
/** The Finder's folder settings, which macOS leaves in any folder it opens and the repository ignores (.gitignore): never the design's. */
const finder = (/** @type {string} */ name) => name === '.DS_Store';
let found = 0;
const report = (/** @type {string} */ what, /** @type {string[]} */ list, /** @type {string} */ held) => { found += list.length; console.log(list.length ? `${what}: ${list.length} found\n  ${list.join('\n  ')}` : `${what}: holds (${held})`); };

report('layer', L.found, `${Object.keys(L.types).length} types, ${Object.keys(L.looks).length} looks, ${Object.keys(L.effects).length} effects, ${Object.keys(L.artwork).length} artwork assets, ${Object.keys(L.recipes).length} recipes`);

// Every type on its own: its faces, its kind's parts and, for a mark, its rig with the actions an arrival, a pick and a light play.
const wanted = [...new Set([L.layer.flow.arrive, L.layer.flow.pick, L.layer.flow.lights.action])];
report('types', Object.values(L.types).flatMap((/** @type {any} */ t) => (t.kind === 'mark' ? rigProblems(t, wanted) : [])), `every mark moves: ${wanted.join(', ')} declared`);

// The infographics, their Spatial views, and the pages the layer builds from those that hold.
/** @type {string[]} */
const pages = [];
const S = scenes.loadLayer();
const holding = new Set();
for (const id of Object.keys(L.infographics)) {
  if (!named(id)) continue;
  const p = problems(L, id);
  if (p.length) { report(id, p, ''); continue; }
  holding.add(id);
  const X = expand(L, id), time = timeOf(L, X), { flatOnly, made = [], ...scene } = sceneOf(L, X, time, S.catalog, S.artwork, S);
  S.scenes[scene.id] = scene;
  const spatial = [...made, ...scenes.problems(S, scene.id)].map((/** @type {string} */ f) => `Spatial: ${f}`);
  report(id, spatial, `${X.things.length} things, ${X.links.length} links, ${X.flows.length} traces over ${time.scene.time.seconds.toFixed(1)} s, ${time.scene.tracks.length} tracks, ${p.checked} references and moments; Spatial: ${scene.things.length} things as a scene, the scene layer's checks hold${flatOnly.length ? `; flat only, as no catalog the scene layer reads lists it: ${flatOnly.join(', ')}` : ''}`);
  pages.push(pageOf(L, id), stillOf(L, id));
}
// The sheets: each held to its contract, its panels' infographics' own checks and every check a laid-out infographic is held to; its Spatial view
// the scene layer's own checks; its page built.
for (const id of only.length ? [] : Object.keys(L.sheets)) {
  const p = sheetProblems(L, id);
  if (p.length) { report(`sheet ${id}`, p, ''); continue; }
  const { X, time } = sheetOf(L, id), { flatOnly, made: madeHere = [], ...scene } = sceneOf(L, /** @type {any} */ (X), time, S.catalog, S.artwork, S);
  S.scenes[scene.id] = scene;
  const spatial = scenes.problems(S, scene.id).map((/** @type {string} */ f) => `Spatial: ${f}`);
  const from = new Set(X.sheet.panels.map((q) => q.infographic));
  report(`sheet ${id}`, spatial, `${X.sheet.panels.length} panels from ${from.size} infographic${from.size > 1 ? 's' : ''}, ${X.things.length} things, ${X.links.length} links, every trace at once over ${time.scene.time.seconds.toFixed(1)} s, ${time.scene.tracks.length} tracks, ${p.checked} references and moments; Spatial: ${scene.things.length} things as a scene, the scene layer's checks hold${flatOnly.length ? `; flat only, as no catalog the scene layer reads lists it: ${flatOnly.join(', ')}` : ''}`);
  pages.push(sheetPageOf(L, id), sheetStillOf(L, id));
}
// Every infographic and sheet draws in every theme: its look laid with the other theme's colors still resolves every token and draws every number
// as one; and its Spatial view stands in that theme's palette by the scene layer's checks.
const themeFindings = [];
let themed = 0;
for (const T of L.layer.themes.list) {
  const own = (/** @type {string} */ look) => (L.looks[look]?.theme ?? 'dark') === T.id;
  for (const id of Object.keys(L.infographics)) {
    if (!named(id) || own(L.infographics[id].look) || problems(L, id).length) continue;
    const X = expand(L, id, { theme: T.id }), file = `data/infographics/${id}.json in the ${T.id} theme`;
    themeFindings.push(...standingProblems(L, file, X));
    const { flatOnly, made: madeHere = [], ...scene } = sceneOf(L, X, timeOf(L, X), S.catalog, S.artwork, S);
    S.scenes[scene.id] = scene;
    themeFindings.push(...scenes.problems(S, scene.id).map((/** @type {string} */ f) => `${file} Spatial: ${f}`));
    themed += 1;
  }
  for (const id of only.length ? [] : Object.keys(L.sheets)) {
    if (own(L.sheets[id].look) || sheetProblems(L, id).length) continue;
    const { X, time } = sheetOf(L, id, { theme: T.id }), file = `data/sheets/${id}.json in the ${T.id} theme`;
    themeFindings.push(...standingProblems(L, file, X));
    const { flatOnly, made: madeHere = [], ...scene } = sceneOf(L, /** @type {any} */ (X), time, S.catalog, S.artwork, S);
    S.scenes[scene.id] = scene;
    themeFindings.push(...scenes.problems(S, scene.id).map((/** @type {string} */ f) => `${file} Spatial: ${f}`));
    themed += 1;
  }
  const first = Object.keys(L.infographics)[0], sheet = Object.keys(L.sheets)[0];
  if (!only.length) pages.push(pageOf(L, first, { theme: T.id }), ...(sheet ? [sheetPageOf(L, sheet, { theme: T.id })] : []));
}
report('themes', themeFindings, `${themed} drawings in a theme other than their look's, every token resolved, every number one, both views; pages in ${L.layer.themes.list.map((/** @type {any} */ t) => t.label).join(' and ')}`);
// Every infographic with more than one flow plays them one at a time or all at once (its page's switch): the other way from how its time opens, it
// is laid out and held to every check a drawing is held to, its Spatial view to the scene layer's, and its page is built for the checks below.
const flowFindings = [];
let switched = 0;
for (const id of holding) {
  const together = !L.infographics[id].time?.together, X = expand(L, id, { together });
  if (X.flows.length < 2) continue;
  const file = `data/infographics/${id}.json ${together ? 'all at once' : 'one at a time'}`;
  flowFindings.push(...standingProblems(L, file, X));
  const { flatOnly, made: madeHere = [], ...scene } = sceneOf(L, X, timeOf(L, X), S.catalog, S.artwork, S);
  S.scenes[scene.id] = scene;
  flowFindings.push(...scenes.problems(S, scene.id).map((/** @type {string} */ f) => `${file} Spatial: ${f}`));
  pages.push(pageOf(L, id, { together }));
  switched += 1;
}
report('flows', flowFindings, `${switched} infographics with more than one flow, each also held the other way (one at a time, or all at once), both views, its page built`);
// A Flat trace button and the drawing it lights must survive the relief projection when the flows share one timeline.
const hoverFindings = [];
let buttons = 0;
for (const id of holding) {
  if (!L.infographics[id].time?.opens) continue;
  const X = standing(L, expand(L, id, { together: true }), 'relief');
  const relief = sceneOf(L, X, timeOf(L, X), S.catalog, S.artwork, S);
  const drawn = new Map(relief.things.map(t => [t.id, t]));
  const targets = new Map(X.flows.map(f => [traceButton(X, f), f.id]));
  for (const [target, trace] of targets) {
    if (drawn.get(target)?.opens?.option !== trace) hoverFindings.push(`${id}: ${target} does not open ${trace} with all flows playing together`);
  }
  const thingIds = new Set(X.things.map(t => t.id));
  const members = [...X.things.map(t => [t.id, t.on]), ...X.links.map(l => [thingIds.has(l.id) ? l.id + '-link' : l.id, l.on])];
  for (const [key, on] of members) {
    if (drawn.has(key) && JSON.stringify(drawn.get(key).trace?.options ?? []) !== JSON.stringify(on ?? [])) hoverFindings.push(`${id}: ${key} lights different traces in Flat and relief`);
  }
  buttons += targets.size;
}
report('trace hover', hoverFindings, `${buttons} Flat trace buttons and their drawn members in All at once relief`);
// Every card picture's storyboard: held to its contract, and its picture's run, start, artwork and props as scripts/storyboard.mjs writes them.
const boards = storyboards(L).filter((b) => named(b.name)), boardFindings = [];
for (const b of boards) {
  boardFindings.push(...b.problems);
  for (const [file, text] of b.writes ?? []) if (!fs.existsSync(file) || read(file) !== text) boardFindings.push(`${path.relative(DESIGN, file)}: not what data/storyboards/${b.name}.json makes (node designs/infographic-layer/scripts/storyboard.mjs ${b.name})`);
}
report('storyboards', boardFindings, `${boards.length} card pictures, each its storyboard's: one beat a step, as the dot reaches it`);
// Every source text: its source.json held to its contract, and its section documents as scripts/sections.mjs writes them, beside nothing else.
if (!only.length) {
  const sourceFindings = [];
  let documents = 0;
  for (const topic of sources()) {
    const s = sections(topic);
    sourceFindings.push(...s.found);
    for (const [file, text] of s.writes) {
      documents++;
      if (!fs.existsSync(file) || read(file) !== text) sourceFindings.push(`${path.relative(DESIGN, file)}: not what data/${topic}/source.json makes (node designs/infographic-layer/scripts/sections.mjs ${topic})`);
    }
    // Beside them, only what was supplied for the subject as it was given: folders of images and the text that indexes them (a crop recipe cuts
    // its objects out of one, crop.from).
    const own = new Set(['source.json', s.text, ...s.writes.map(([file]) => path.basename(file))]);
    const supplied = (/** @type {string} */ dir) => fs.readdirSync(dir, { withFileTypes: true }).filter((e) => !finder(e.name))
      .flatMap((e) => (e.isDirectory() ? supplied(path.join(dir, e.name)) : /\.(png|jpe?g|txt)$/i.test(e.name) ? [] : [path.relative(DESIGN, path.join(dir, e.name))]));
    if (s.writes.length) for (const e of fs.readdirSync(path.join(DESIGN, 'data', topic), { withFileTypes: true })) {
      if (finder(e.name) || own.has(e.name)) continue;
      if (!e.isDirectory()) sourceFindings.push(`data/${topic}/${e.name}: not its text, its source.json or a document they make`);
      else for (const f of supplied(path.join(DESIGN, 'data', topic, e.name))) sourceFindings.push(`${f}: not an image or text supplied for the subject`);
    }
  }
  report('sources', sourceFindings, `${sources().length} source texts, ${documents} section documents, each as its source.json makes it`);
}
if (only.length) {
  console.log(`${found ? `${found} found` : 'everything holds'} in ${((Date.now() - started) / 1000).toFixed(1)} s for ${only.join(', ')}`);
  process.exit(found ? 1 : 0);
}
const galleries = L.layer.photocraft.sets.filter((/** @type {any} */ s) => s.gallery).map((/** @type {any} */ s) => s.gallery);
const others = [...L.layer.themes.list.flatMap((/** @type {any} */ t) => [reviewOf(L, { theme: t.id }), ...galleries.map((/** @type {string} */ g) => galleryOf(L, g, { theme: t.id }))]), refusedOf(L, Object.keys(L.infographics)[0], ['a finding'])];

// Every Reveal flow's layouts (scripts/layouts.mjs): the layouts' own data (each Reveal flow a diagram there is, the default and each sheet's from a
// one-at-a-time layout); each layout its data names is checked above; each made from a layout's members is held here to the same checks, in both
// themes and both views; and the Reveal flows' pages, embedded and not, and the Learning Studio's, are built for the checks below.
const Y = L.layer.layouts, layoutFindings = [];
for (const d of Y.flows) if (!L.diagrams.has(d)) layoutFindings.push(`data/layer.json layouts: ${d} is none of the Learning Studio's diagrams`);
if (!Y.list.some((/** @type {any} */ y) => y.id === Y.default)) layoutFindings.push(`data/layer.json layouts: its default ${Y.default} is none of its layouts`);
for (const y of Y.list) if (y.sheet && !Y.list.some((/** @type {any} */ x) => x.id === y.sheet.from && x.infographic)) layoutFindings.push(`data/layer.json layouts ${y.id}: it reads ${y.sheet.from}, which is no one-at-a-time layout`);
const L2 = withLayouts(L);
let offered = 0, made = 0;
for (const [diagram, list] of L2.flowLayouts) for (const y of list) {
  offered += 1;
  if (y.kind === 'sheet' ? L.sheets[y.id] : L.infographics[y.id]) continue;
  made += 1;
  const file = `${diagram} in the ${y.layout} layout`, p = y.kind === 'sheet' ? sheetProblems(L2, y.id) : problems(L2, y.id);
  layoutFindings.push(...p.map((f) => `${file}: ${f}`));
  if (p.length) continue;
  const own = L.looks[(y.kind === 'sheet' ? L2.sheets[y.id] : L2.infographics[y.id]).look]?.theme ?? 'dark';
  for (const T of L.layer.themes.list) {
    /** @type {any} */
    let built;
    if (y.kind === 'sheet') built = sheetOf(L2, y.id, { theme: T.id }); else { const X = expand(L2, y.id, { theme: T.id }); built = { X, time: timeOf(L2, X) }; }
    // In its look's own theme its checks above drew it; in the other, it is drawn and held here.
    if (T.id !== own) layoutFindings.push(...standingProblems(L2, `${file} in the ${T.id} theme`, built.X));
    const { flatOnly, made: madeHere = [], ...scene } = sceneOf(L2, built.X, built.time, S.catalog, S.artwork, S);
    S.scenes[scene.id] = scene;
    layoutFindings.push(...scenes.problems(S, scene.id).map((/** @type {string} */ f) => `${file} in the ${T.id} theme, Spatial: ${f}`));
  }
}
// The Learning Studio's contracts drafted with this design (contracts/flow-layouts*.draft.schema.json): each Reveal flow's view data for its Layout
// drop-down, and what a crawl measures on its pages (a select in a form, its options the layouts in order, the one shown selected, before Flat |
// Spatial and Dark | Light), held on the pages this design builds.
const { validators: drafts } = contracts();
const observedOf = (/** @type {string} */ html) => {
  const form = /<form class="ig-layout"[\s\S]*?<\/form>/.exec(html)?.[0] ?? '', cap = /<figcaption class="ig-cap">([\s\S]*?)<\/figcaption>/.exec(html)?.[1] ?? '';
  const inBar = /** @type {[string, number][]} */ ([['layout', cap.indexOf('class="ig-layout"')], ['views', cap.indexOf('class="ig-views"')], ['themes', cap.indexOf('class="ig-views ig-themes"')]])
    .filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1]).map(([k]) => k);
  return { picker: /<select[^>]*data-ig-layout/.test(form) && /<button type="submit"/.test(form) ? 'select-in-form' : 'none', options: [...form.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]),
    selected: /<option value="([^"]+)"[^>]*\sselected/.exec(form)?.[1] ?? '', inBar };
};
for (const d of Y.flows) {
  const list = L2.flowLayouts.get(d) ?? [];
  if (list.length < 2) continue;
  for (const [current, embed] of /** @type {[string, boolean][]} */ ([[Y.default, false], [list[list.length - 1].layout, true]])) {
    const view = { diagram: d, current, layouts: list };
    if (!drafts['flow-layouts'](view)) layoutFindings.push(...findings(`${d} (${current}) view data`, drafts['flow-layouts'].errors));
    const page = flowPageOf(L2, d, current, { embed }), seen = observedOf(page);
    if (!drafts['flow-layouts-observed'](seen)) layoutFindings.push(...findings(`${d} (${current}${embed ? ', embedded' : ''}) page`, drafts['flow-layouts-observed'].errors));
    if (seen.options.join(' ') !== list.map((x) => x.layout).join(' ') || seen.selected !== current) layoutFindings.push(`${d} (${current}) page: its drop-down offers ${seen.options.join(', ')} with ${seen.selected} picked, not its layouts in order with ${current}`);
    pages.push(page);
  }
}
others.push(...L.layer.themes.list.map((/** @type {any} */ t) => studioOf(L2, { theme: t.id })));
report('layouts', layoutFindings, `${Y.flows.length} Reveal flows, ${offered} layouts offered, ${made} made from a layout's members and held to every check in both themes and both views; each Reveal flow's view data and pages held to the Learning Studio's drafted contracts`);

// Nothing exists for an infographic but its data: the design holds its contracts, data, tools, runtime and stylesheet, and no page or page data.
// The owner's examples an infographic is drawn to stand at the design's root as they were given, and the images made from it to post (a poster's
// PNG, its animated GIF): images, never a page.
// The faces a look may name are kept in fonts/, each with its license.
const kept = new Set(['README.md', '.gitignore', 'contracts', 'data', 'scripts', 'styles', 'fonts']);
const fileFindings = [];
for (const name of fs.readdirSync(DESIGN)) if (!kept.has(name) && !/\.(png|jpe?g|webp|gif)$/i.test(name)) fileFindings.push(`${name}: the design keeps no page or page data; every page is built when it is asked for`);
if (fs.existsSync(path.join(DESIGN, 'fonts'))) for (const name of fs.readdirSync(path.join(DESIGN, 'fonts'))) if (!/\.woff2$/.test(name) && name !== 'OFL.txt') fileFindings.push(`fonts/${name}: not a face or its license`);
for (const name of fs.readdirSync(path.join(DESIGN, 'scripts'))) if (!/\.(mjs|js)$/.test(name)) fileFindings.push(`scripts/${name}: not a tool or the runtime`);
for (const name of fs.readdirSync(path.join(DESIGN, 'styles'))) if (!name.endsWith('.css')) fileFindings.push(`styles/${name}: not a stylesheet`);
// Every PhotoCraft set's recipes folder and catalog are kept by its declaration (data/layer.json photocraft sets), so a new set is data only.
const setKept = [...L.layer.photocraft.sets, ...(L.layer.vectorcraft ? [L.layer.vectorcraft] : [])].flatMap((/** @type {any} */ s) => [path.basename(s.recipes), path.basename(s.catalog)]);
// A folder of illustrations supplied to the design where they were given (data/real-world-workflows) is kept while a recipe cuts from it, and holds
// images only.
const given = new Set(Object.values(L.recipes).map((r) => r.crop?.from?.split('/')).filter((p) => p?.[0] === 'data' && p.length > 2).map((p) => p[1]));
for (const name of given) if (!sources().includes(name)) for (const file of fs.readdirSync(path.join(DESIGN, 'data', name))) if (!finder(file) && !/\.(png|jpe?g)$/i.test(file)) fileFindings.push(`data/${name}/${file}: a folder of supplied illustrations holds images only`);
const dataKept = new Set(['infographics', 'sheets', 'types', 'looks', 'motifs', 'artwork', 'originals', 'metrics', 'marks', 'landscapes', 'storyboards', 'layer.json', 'effects.json', 'hooks.json', ...setKept, ...sources(), ...given]);
for (const name of fs.readdirSync(path.join(DESIGN, 'data'))) if (!dataKept.has(name) && !finder(name)) fileFindings.push(`data/${name}: no contract holds it`);
for (const dir of ['infographics', 'sheets', 'types', 'looks', 'motifs', 'metrics', 'marks', 'landscapes', 'storyboards', ...setKept.filter((n) => !n.endsWith('.json'))]) for (const name of fs.readdirSync(path.join(DESIGN, 'data', dir))) if (!name.endsWith('.json')) fileFindings.push(`data/${dir}/${name}: not a JSON document under its contract`);
report('files', fileFindings, 'nothing for an infographic but its data');

// The layer's artwork, in every set (data/layer.json photocraft sets): each asset retained once by a digest that holds, made from a recipe of its own
// set; no other file in data/artwork; every recipe made, its commands what its motifs come to; every motif used. An emblem names an estate object
// once, and no two are drawn the same.
const sets = L.layer.photocraft.sets, vectorcraft = L.layer.vectorcraft?.catalog, catalogs = new Set([...sets.map((/** @type {any} */ s) => s.catalog), ...(vectorcraft ? [vectorcraft] : [])]);
const own = Object.entries(L.artwork).filter(([, a]) => catalogs.has(a.catalog));
const artFindings = [];
const originals = new Set(Object.values(L.recipes).map((r) => r.original).filter(Boolean));
const originalsDir = path.join(DESIGN, 'data/originals');
if (fs.existsSync(originalsDir)) {
  for (const name of fs.readdirSync(originalsDir)) if (!originals.has(name)) artFindings.push(`data/originals/${name}: no recipe names it`);
}
for (const [id, a] of own) {
  const file = path.join(a.dir, `${a.sha256}.png`);
  const bytes = fs.existsSync(file) ? fs.readFileSync(file) : null;
  if (!bytes) artFindings.push(`${id}: no retained PNG ${a.sha256}`);
  else if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' || createHash('sha256').update(bytes).digest('hex') !== a.sha256) artFindings.push(`${id}: its PNG is not what its digest says`);
  if (a.catalog === vectorcraft && L.crafted[a.recipe]) { if (!L.crafted[a.recipe].layers[id]) artFindings.push(`${id}: its recipe ${L.layer.vectorcraft.recipes}/${a.recipe}.json makes no such layer`); }
  else if (a.recipe && (!L.recipes[a.recipe] || L.recipeSet[a.recipe].catalog !== a.catalog)) artFindings.push(`${id}: its recipe ${a.recipe} is not in the set ${a.catalog} is made from`);
}
const digests = new Set(own.map(([, a]) => a.sha256));
for (const name of fs.readdirSync(path.join(DESIGN, 'data/artwork'))) if (!name.endsWith('.png') || !digests.has(name.slice(0, -4))) artFindings.push(`data/artwork/${name}: outside the layer's artwork catalogs`);
const usedMotifs = new Set(), subjects = new Map(), drawnAs = new Map();
for (const [id, r] of Object.entries(L.recipes)) {
  const where = `${L.recipeSet[id].recipes}/${id}.json`;
  if (!own.some(([, a]) => a.recipe === id)) artFindings.push(`${where}: not made yet (node designs/infographic-layer/scripts/art.mjs ${id})`);
  for (const op of r.ops) if (!Array.isArray(op)) usedMotifs.add(op.motif);
  artFindings.push(...recipeOps(L, r).found.map((f) => `${where} ${f}`));
  if (!r.subject) continue;
  const key = `${r.subject.kind} ${r.subject.namespace} ${r.subject.id}`;
  if (subjects.has(key)) artFindings.push(`${where}: ${r.subject.id} already has an emblem, ${subjects.get(key)}`); else subjects.set(key, id);
  const sha = L.artwork[id]?.sha256;
  if (sha && drawnAs.has(sha)) artFindings.push(`${where}: drawn the same as ${drawnAs.get(sha)}`); else if (sha) drawnAs.set(sha, id);
}
for (const [id, r] of Object.entries(L.crafted)) for (const asset of Object.keys(r.layers)) if (L.artwork[asset]?.recipe !== id || L.artwork[asset]?.catalog !== vectorcraft) artFindings.push(`${L.layer.vectorcraft.recipes}/${id}.json: ${asset} not made yet (node designs/infographic-layer/scripts/crafted.mjs ${id})`);
for (const id of Object.keys(L.motifs)) if (!usedMotifs.has(id)) artFindings.push(`${L.layer.photocraft.motifs}/${id}.json: no recipe uses it`);
report('artwork', artFindings, `${own.length} PNGs made from ${Object.keys(L.recipes).length} PhotoCraft recipes of ${Object.keys(L.motifs).length} motifs and ${Object.keys(L.crafted).length} VectorCraft recipes and held by digest; ${subjects.size} estate objects, each drawn once and no two alike`);

// The pages: no inline style and no inline script, as the app's CSP allows none.
const cspFindings = [];
for (const text of [...pages, ...others]) {
  if (/\sstyle="/.test(text)) cspFindings.push('a page carries a style attribute');
  if (/<style[\s>]/.test(text)) cspFindings.push('a page carries a style element');
  for (const m of text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) if (m[2].trim() && !/type="application\/json"/.test(m[1])) cspFindings.push('a page carries an inline script');
  if (/\son[a-z]+="/.test(text)) cspFindings.push('a page carries an inline event handler');
}
report('pages', [...new Set(cspFindings)], `${pages.length + others.length} pages and drawings, no inline style or script`);

// The runtime's hooks: exactly what it declares, every selector found in the pages, every toggled class styled.
const hooks = L.hooks;
const hookFindings = [];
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
const targets = pages.map((text) => renderedHookTargets(text));
const markup = { classes: new Set(targets.flatMap((m) => [...m.classes])), ids: new Set(targets.flatMap((m) => [...m.ids])), attrs: new Set(targets.flatMap((m) => [...m.attrs])), tags: new Set(targets.flatMap((m) => [...m.tags])) };
for (const selector of declared.selectors) {
  const p = selectorParts(selector);
  const ok = p.classes.every((/** @type {string} */ c) => markup.classes.has(c) || declared.toggled.has(c)) && p.ids.every((/** @type {string} */ i) => markup.ids.has(i))
    && p.attrs.every((/** @type {string} */ a) => markup.attrs.has(a) || declared.setAttrs.has(a)) && p.tags.every((/** @type {string} */ t) => markup.tags.has(t));
  if (!ok) hookFindings.push(`${selector}: no page the layer builds has it`);
}
report('hooks', hookFindings, `${hooks.selectors.length} selectors, ${hooks.setAttributes.length} attributes set, ${hooks.customProperties.length} custom property, each used and found`);

// The stylesheet: every class it styles is drawn or toggled, and every class drawn is styled by it, the app's own stylesheets, or (the Spatial view's
// figure, which the page loads it for) the scene layer's.
const cssClasses = (/** @type {string} */ css) => new Set([...css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\([^)]*\)/g, '').matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]));
const ownCss = cssClasses(read(path.join(DESIGN, 'styles/infographic.css')));
const app = new Set(['public/css/site.css', 'public/css/workbench.css', 'designs/scene-layer/styles/scene.css'].flatMap((f) => [...cssClasses(read(path.join(ROOT, f)))]));
const drawn = new Set([...pages, ...others].flatMap((text) => [...renderedClasses(text)]));
const toggled = new Set(hooks.toggledClasses.map((/** @type {any} */ t) => t.class));
const styleFindings = [];
for (const c of ownCss) if (!drawn.has(c) && !toggled.has(c)) styleFindings.push(`styles/infographic.css styles .${c}, which no page draws and the runtime does not toggle`);
for (const c of drawn) if (!ownCss.has(c) && !app.has(c)) styleFindings.push(`a page draws class ${c}, which no stylesheet styles`);
report('stylesheet', styleFindings, `${ownCss.size} classes, each drawn or toggled; every class drawn is styled`);

console.log(`${found ? `${found} found` : 'everything holds'} in ${((Date.now() - started) / 1000).toFixed(1)} s`);
process.exit(found ? 1 : 0);
