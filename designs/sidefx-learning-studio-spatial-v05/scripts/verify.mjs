// Verifies every page of the spatial design by computation: no browser is opened and no screenshot is read (docs/testing.md rule 9).
// The owner's look at the first pages is the expensive verification, recorded by digest in verified.json (scripts/approve.mjs).
// Every render is checked against that record from the files alone: screens/*.html, view.json, the layer's scripts and styles.
//
//   node designs/sidefx-learning-studio-spatial-v05/scripts/verify.mjs
//
// It validates screen-facts.json, view.json and verified.json against their contracts, then prints one line per every-render
// fact and exits 1 when any fails. Facts whose check is render.mjs are held when the render runs (it stops on a failure and
// writes view.json); this script lists them as held when view.json is valid and says it. Facts of scope approved are the
// owner's, held by the record. It fails on an every-render fact it has no check for and on a check it has no fact for.
// It writes preview/cost.json: the layer's bytes and every figure's view data.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import Ajv from 'ajv/dist/2020.js';

const design = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(design, '../..');
const json = async (file) => JSON.parse(await readFile(join(design, file), 'utf8'));
const read = (file) => readFileSync(join(design, file), 'utf8');
const ajv = new Ajv({ allErrors: true, strict: false });
const contract = async (name) => {
  const schema = await json(`contracts/${name}`);
  const validate = ajv.compile(schema);
  for (const [i, example] of (schema.examples ?? []).entries()) {
    if (!validate(example)) throw new Error(`contracts/${name}: its example ${i} does not validate: ${ajv.errorsText(validate.errors)}`);
  }
  return validate;
};
const held = async (name, file, value) => {
  const validate = await contract(name);
  if (!validate(value)) throw new Error(`${file} breaks contracts/${name}: ${ajv.errorsText(validate.errors)}`);
};

// Budgets (AGENTS.md rule 13: a limit passed is a stop).
const BUDGET = { viewData: 2560, layer: 102400 };
// The layer a figure page loads: the files every page shares, cached once, and the catalog of the types that page draws.
const SHARED = ['scripts/spatial.js', 'scripts/spatial-renderer.js', 'scripts/spatial.css', 'screens/spatial-theme.css'];
const pageCatalog = (file) => (file === 'objects.html' ? 'spatial-objects.js' : `spatial-objects-${file.replace(/.html$/, '')}.js`);

const facts = await json('screen-facts.json');
await held('screen-facts.draft.schema.json', 'screen-facts.json', facts);
const view = await json('view.json');
await held('view.draft.schema.json', 'view.json', view);
const verified = await json('verified.json');
const catalog = await json('data/spatial-objects.json');
// The vocabulary: every family's entity types, each with its own object (data/objects/<family>.json).
const types = {};
for (const file of await readdir(join(design, 'data/objects'))) Object.assign(types, (await json(`data/objects/${file}`)).types);

const screens = [...view.screens.map((s) => s.file), ...view.support.filter((f) => f.endsWith('.html'))];
const pages = new Map();
for (const file of await readdir(join(design, 'screens'))) if (file.endsWith('.html')) pages.set(file, read(`screens/${file}`));
const onDisk = [...pages.keys()].sort().join();
if (onDisk !== [...screens].sort().join()) throw new Error(`screens/ holds ${onDisk}; view.json names ${screens.sort().join()}`);

// Every figure, once: its screen, its view data and its markup.
const figures = [];
for (const [file, html] of pages) {
  for (const m of html.matchAll(/<figure class="dg-figure"[\s\S]*?<\/figure>/g)) {
    const data = /<script type="application\/json" class="sp-data">([\s\S]*?)<\/script>/.exec(m[0])?.[1];
    figures.push({ file, markup: m[0], data, view: data ? JSON.parse(data) : null });
  }
}

const sha = (path) => createHash('sha256').update(readFileSync(join(root, path))).digest('hex');
const done = (items, text, max = 4) => (items.length ? { ok: false, text: `${items.length} problem(s): ${items.slice(0, max).join('; ')}${items.length > max ? '; ...' : ''}` } : { ok: true, text });
const at = (f) => `${f.file} ${f.view?.diagram ?? 'figure'}`;

/** Each check returns { ok, text }. */
const checks = {
  'approval-current': async () => {
    await held('verified.draft.schema.json', 'verified.json', verified);
    const changed = [...verified.contracts, ...verified.renderer].filter((f) => !existsSync(join(root, f.path)) || sha(f.path) !== f.sha256).map((f) => f.path);
    if (changed.length) return { ok: false, text: `${changed.length} file(s) differ from the digests the owner approved: ${changed.join(', ')}. The two pages are due for the owner again.` };
    return done([], `approved ${verified.approvedOn}: ${verified.contracts.length} contract and ${verified.renderer.length} renderer files hold their digests`);
  },
  'groups-contain-nodes': () => {
    const bad = [];
    for (const f of figures) {
      const groups = new Map(f.view.groups.map((g) => [g.id, g.box]));
      for (const n of f.view.nodes) {
        const g = groups.get(n.group);
        if (!g) { bad.push(`${at(f)}: node ${n.id} names the missing group ${n.group}`); continue; }
        const [x, y, w, h] = n.box;
        if (x < g[0] || y < g[1] || x + w > g[0] + g[2] || y + h > g[1] + g[3]) bad.push(`${at(f)}: node ${n.id} sticks out of group ${n.group}`);
      }
    }
    return done(bad, `${figures.length} figures, ${figures.reduce((n, f) => n + f.view.nodes.length, 0)} nodes inside their groups`);
  },
  'types-declared': () => {
    const used = new Set();
    const bad = [];
    for (const f of figures) {
      for (const n of f.view.nodes) {
        if (!types[n.object]) bad.push(`${at(f)}: node ${n.id} is the type "${n.object}", which no data/objects file declares`);
        else used.add(n.object);
      }
    }
    const drawn = new Map();
    for (const [id, type] of Object.entries(types)) {
      const parts = JSON.stringify(type.parts);
      if (drawn.has(parts)) bad.push(`the type ${id} draws the same object as ${drawn.get(parts)}`);
      else drawn.set(parts, id);
    }
    return done(bad, `${used.size} of ${Object.keys(types).length} types used, all declared, each drawn as its own object`);
  },
  'styles-use-tokens': async () => {
    const css = read('scripts/spatial.css').replace(/\/\*[\s\S]*?\*\//g, '');
    const bad = [];
    if (/#[0-9a-fA-F]{3,8}\b/.test(css)) bad.push('a hex color');
    if (/\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(\s*[\d.]/i.test(css)) bad.push('a color function with a literal value');
    for (const m of css.matchAll(/(?:^|[;{\s])(?:color|background(?:-color)?|border(?:-[a-z]+)*|outline(?:-color)?|fill|stroke|box-shadow|text-shadow)\s*:\s*([^;}]+)/g)) {
      if (/\b(?:white|black|red|green|blue|gray|grey|yellow|orange|purple|pink|cyan|magenta|silver|navy|teal)\b/i.test(m[1])) bad.push(`a named color in "${m[1].trim()}"`);
    }
    if (/letter-spacing/.test(css)) bad.push('letter-spacing');
    for (const m of css.matchAll(/transition\s*:\s*([^;}]+)/g)) {
      if (m[1].trim() !== 'none' && !m[1].split(',').every((part) => /var\(--ease\)/.test(part))) bad.push(`a transition without var(--ease): ${m[1].trim()}`);
    }
    // The type scale is the sizes the Workbench's own stylesheets already use.
    const scale = new Set();
    for (const f of (await readdir(join(root, 'public/css'))).filter((n) => /^workbench.*\.css$/.test(n))) {
      for (const m of readFileSync(join(root, 'public/css', f), 'utf8').matchAll(/font-size:\s*([\d.]+)px/g)) scale.add(m[1]);
    }
    for (const m of css.matchAll(/font-size:\s*([\d.]+)px/g)) if (!scale.has(m[1])) bad.push(`font-size ${m[1]}px is not in the Workbench's type scale`);
    for (const m of css.matchAll(/font(?:-size)?\s*:\s*[^;}]*?(?<![\w-])([\d.]+)px/g)) if (!scale.has(m[1]) && !/^font-size/.test(m[0].trim())) bad.push(`font size ${m[1]}px is not in the Workbench's type scale`);
    // Every custom property it reads is a design token, one of the Workbench's own, or one the layer or its theme defines.
    const tokens = new Set((JSON.parse(readFileSync(join(root, 'designs/tokens.json'), 'utf8')).tokens).map((t) => `--${t.name}`));
    const own = read('scripts/spatial.css') + read('screens/spatial-theme.css') + read('scripts/spatial.js') + read('scripts/spatial-renderer.js');
    const workbench = ['site.css', 'workbench.css'].map((n) => readFileSync(join(root, 'public/css', n), 'utf8')).join('\n');
    for (const name of new Set([...css.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]))) {
      if (!tokens.has(name) && !new RegExp(`${name}\\s*[:']`).test(own) && !new RegExp(`${name}\\s*:`).test(workbench)) bad.push(`var(${name}) is no token and no defined property`);
    }
    return done(bad, `no color literal, no letter-spacing, ${scale.size} type sizes, transitions ease with var(--ease)`);
  },
  'scripts-no-color': () => {
    const bad = [];
    for (const file of ['scripts/spatial.js', 'scripts/spatial-renderer.js']) {
      const code = read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
      if (/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/.test(code)) bad.push(`${file} has a hex color`);
      if (/\b(?:rgba?|hsla?)\(\s*[\d.]/i.test(code)) bad.push(`${file} has a color function with a literal value`);
    }
    return done(bad, 'spatial.js and spatial-renderer.js carry no color literal');
  },
  budgets: async () => {
    const bad = [];
    for (const f of figures) {
      const bytes = Buffer.byteLength(f.data ?? '');
      if (!f.data) bad.push(`${at(f)} has no view data`);
      if (bytes > BUDGET.viewData) bad.push(`${at(f)} view data is ${bytes} bytes, over ${BUDGET.viewData}`);
    }
    // Each figure page loads the shared files and its own catalog; the heaviest page is held.
    const size = (file) => { const buf = readFileSync(join(design, file)); return { raw: buf.length, gzip: gzipSync(buf).length }; };
    let heaviest = null;
    for (const file of new Set(figures.map((f) => f.file))) {
      const files = Object.fromEntries([...SHARED, `screens/${pageCatalog(file)}`].map((x) => [x, size(x)]));
      const raw = Object.values(files).reduce((n, x) => n + x.raw, 0);
      if (!heaviest || raw > heaviest.raw) heaviest = { page: file, files, raw, gz: Object.values(files).reduce((n, x) => n + x.gzip, 0) };
    }
    const { files, raw, gz } = heaviest;
    if (raw > BUDGET.layer) bad.push(`${heaviest.page} loads ${raw} bytes of the layer, over ${BUDGET.layer}`);
    const sizes = figures.map((f) => Buffer.byteLength(f.data ?? ''));
    const perScreen = view.screens.map((s) => ({ file: s.file, figures: s.figures.length, viewBytes: s.figures.reduce((n, f) => n + f.viewBytes, 0) }));
    const cost = {
      generated: 'by scripts/verify.mjs',
      budgets: { viewDataBytes: BUDGET.viewData, layerBytes: BUDGET.layer },
      layer: { page: heaviest.page, files, totalRaw: raw, totalGzip: gz },
      figures: { count: figures.length, diagrams: new Set(figures.map((f) => f.view.diagram)).size, viewBytes: sizes.reduce((a, b) => a + b, 0), largestViewBytes: Math.max(0, ...sizes), largestWrapperBytes: view.totals.largestWrapperBytes },
      screens: perScreen,
    };
    await mkdir(join(design, 'preview'), { recursive: true });
    await writeFile(join(design, 'preview/cost.json'), `${JSON.stringify(cost, null, 2)}\n`);
    return done(bad, `${figures.length} figures, largest view data ${cost.figures.largestViewBytes} of ${BUDGET.viewData} bytes; the heaviest page, ${heaviest.page}, loads ${raw} of ${BUDGET.layer} bytes of the layer raw (${gz} gzip)`);
  },
  'shell-kept': () => {
    const bad = [];
    for (const [file, html] of pages) {
      const figs = figures.filter((f) => f.file === file);
      if (!html.includes('<body class="wb-body"')) bad.push(`${file}: the Workbench body is missing`);
      if (!html.includes('class="wb-skip"')) bad.push(`${file}: the skip link is missing`);
      if (!html.includes('public/css/workbench.css')) bad.push(`${file}: workbench.css is not linked`);
      for (const css of ['spatial-theme.css', 'scripts/spatial.css']) if (!html.includes(`href="${css.includes('/') ? '../' : ''}${css}"`)) bad.push(`${file}: ${css} is not linked`);
      const needsScripts = figs.length > 0 || file === 'objects.html';
      for (const js of [pageCatalog(file), 'spatial-renderer.js', 'spatial.js']) if (html.includes(`${js}" defer`) !== needsScripts) bad.push(`${file}: ${js} ${needsScripts ? 'is not' : 'is'} linked`);
      for (const f of figs) {
        if ((f.markup.match(/class="sp-stage"/g) ?? []).length !== 1) bad.push(`${at(f)}: it has no single stage`);
        if ((f.markup.match(/class="sp-data"/g) ?? []).length !== 1) bad.push(`${at(f)}: it has no single view data`);
      }
    }
    return done(bad, `${pages.size} screens keep the shell and link the layer; ${figures.length} figures have a stage and view data`);
  },
};

// Run.
const everyRender = facts.facts.filter((f) => f.scope === 'every-render');
const verifyIds = everyRender.filter((f) => f.check === 'verify.mjs').map((f) => f.id);
let failed = 0;
for (const id of Object.keys(checks)) if (!verifyIds.includes(id)) { console.log(`FAIL  ${id}: this script has a check and screen-facts.json has no fact for it`); failed += 1; }
for (const fact of everyRender) {
  if (fact.check === 'render.mjs') {
    console.log(`ok    ${fact.id} (render.mjs; ${view.totals.screens} screens, ${view.totals.figures} figures of ${view.totals.diagrams} diagrams, view.json valid)`);
    continue;
  }
  if (!checks[fact.id]) { console.log(`FAIL  ${fact.id}: screen-facts.json names it and this script has no check for it`); failed += 1; continue; }
  let result;
  try { result = await checks[fact.id](); } catch (error) { result = { ok: false, text: error instanceof Error ? error.message : String(error) }; }
  if (result.ok) console.log(`ok    ${fact.id} (${result.text})`);
  else { console.log(`FAIL  ${fact.id}: ${result.text}`); failed += 1; }
}
const approved = facts.facts.filter((f) => f.scope === 'approved').length;
console.log(`${everyRender.length - failed} of ${everyRender.length} every-render facts hold; ${approved} approved facts are the owner's, recorded ${verified.approvedOn}.`);
process.exit(failed ? 1 : 0);
