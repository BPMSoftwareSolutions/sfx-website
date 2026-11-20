// @ts-check
/**
 * Renders the screens of the spatial design: every page of the Learning Studio while the owner's approval (verified.json) holds, each
 * its own data under the approved visuals; while it does not, the visuals are being revised and only the pages data/trial.json names
 * (the Spring course and the Spanner lab) are drawn, every link to another page opening outside.html. Beside them,
 * screens/objects.html (every entity type's object, each family on its own plate) and screens/outside.html. The pages come from the
 * app's own modules (src/), every teaching figure given the structure the spatial layer needs (named pieces, a stage, view data v4).
 * The theme comes from src/policy and the objects from data/.
 *
 *   node designs/sidefx-learning-studio-spatial-v05/scripts/render.mjs                    the pages, the sheet, outside.html
 *   node designs/sidefx-learning-studio-spatial-v05/scripts/render.mjs --family edge      one family's sheet only (for its modeler)
 *
 * It boots the app in-process with the fixture data and a fake identity (the way scripts/learning/page-weight.mjs does), signs in,
 * and GETs each route once (the catalog's page, which only lends its shell, and the pages it draws). Every route must answer 200, or the
 * render stops. Then:
 *
 *   - Each page opens from the checkout over file://: the app's asset URLs point at public/, a link to a page drawn here points at
 *     its file, any other link into the app opens outside.html, the diagram theme's font and the spatial layer
 *     (../scripts/spatial.css; on a page with a figure also spatial-objects.js, ../scripts/spatial-renderer.js and
 *     ../scripts/spatial.js) are added to the head, and a "Design preview" pill follows the network pill.
 *   - The objects are data. data/spatial-objects.json (contracts/spatial-objects.draft.schema.json) lists the families in order and
 *     declares the palette, base, plates, floor, arcs and camera; data/objects/<family>.json (contracts/spatial-object-types.draft.schema.json)
 *     declares each family's entity types with their objects; data/scenes/<diagram>.json (contracts/spatial-scene.draft.schema.json)
 *     declares which type each node of a diagram is. The render stops unless: every family file validates and is named for a family
 *     the catalog lists (every family has its file); every type has a family that exists and a unique id; every scene validates and
 *     names declared types; every palette name resolves, to a token of designs/tokens.json or a value of the diagram theme, with no
 *     cycle; every color named anywhere is in the palette (or is "tint" where a plate's tint applies); every rendered figure's
 *     diagram has a scene, every node of it is declared with a type that exists and the scene names no node the diagram lacks; and
 *     the layer's files add up to at most 100 KiB.
 *   - Each figure.dg-figure: its drawing's standing pieces (nodes and notes only) are wrapped as named groups (data-sp,
 *     data-id), the SVG sits in div.sp-stage, and the view data v4 (contracts/spatial-view.draft.schema.json) is the figure's
 *     last child. Group and edge label pills are structure and stay unwrapped on the board. The holds stop the render, naming the
 *     page, the figure and the piece: the page's SVG is the one the app's renderer draws; taking the wrappers out gives the app's
 *     SVG back exactly (the named parts are lossless); every piece is wrapped exactly once; every edge and flow edge exists in the
 *     drawing; the view data is valid and within its budget.
 *   - Writes the pages, screens/outside.html, screens/objects.html (the sheet: each family a plate with every type of it, each
 *     labeled with its word, its meaning in the inspector), screens/spatial-objects.js (window.SFXSpatialObjects: the catalog merged,
 *     with its palette resolved), a figure page's own screens/spatial-objects-<page>.js (the types it draws, written compactly; the
 *     render stops unless it evaluates to exactly those values), screens/spatial-theme.css (the face and the label styles, from the
 *     catalog) and view.json (contracts/view.draft.schema.json); removes any other file in screens/. Prints one row per screen.
 *   - With --family <id>: validates everything above that needs no page, renders only screens/objects-<id>.html and the catalog of
 *     that family alone (screens/spatial-objects-<id>.js), writes screens/spatial-theme.css when it differs, and touches nothing else:
 *     the pages, view.json and the other families' sheets stay as they are. A full render removes the family sheets again.
 *
 * Generated files say so on their first line: a design never ships. Stops everything it started, even on failure.
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv/dist/2020.js';

import { defaultViewLoader } from '../../../src/app.js';
import { endpoints } from '../../../src/policy/endpoints.js';
import { workbenchPaths } from '../../../src/lib/workbench-paths.js';
import { learningCopy, learningCatalog, learningCaseStudy, learningLabs } from '../../../src/content/workbench.js';
import { diagramKit, learningDiagrams } from '../../../src/policy/learning-diagram.js';
import { layoutDiagram, renderDiagram } from '../../../src/lib/learning-diagram.js';
import { PUBLIC_DIR } from '../../../test/helpers/real-app.js';
import { bootIdentity, signIn } from '../../../test/helpers/identity.js';
import { startApp } from '../../../test/helpers/server-harness.js';
import { workbenchBrowser } from '../../../test/helpers/workbench-admin.js';

const design = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(design, '../..');
const screens = join(design, 'screens');
const paths = workbenchPaths(endpoints.adminWorkbench);
/** @type {any} */ const C = learningCopy;
/** @type {any} */ const K = learningCatalog;
const P = C.project;
let code = 0;
const GENERATED = 'generated by designs/sidefx-learning-studio-spatial-v05/scripts/render.mjs; a design never ships';

/** What the render cleans up when it ends, in reverse. @type {(() => unknown)[]} */
const cleanups = [];
const context = { after: (/** @type {() => unknown} */ fn) => { cleanups.push(fn); } };

/**
 * Budgets (SPEC 16): bytes per figure. The wrappers' budget is a hold. The view data's is a cost: a figure over it is listed (in
 * view.json's totals.overBudget and in the run's last lines, and the run exits 2), never hidden and never given a larger bound.
 * The layer (the scripts, the stylesheets and the catalog every figure page links, cached once) holds to 100 KiB raw: a hold.
 * @type {{viewData: number, wrappers: number, layer: number}}
 */
const BUDGET = { viewData: 2560, wrappers: 1024, layer: 102400 };
/** The files of the spatial layer, by path from the design folder; the render adds the sizes of the two it writes. */
const LAYER_FILES = ['scripts/spatial.js', 'scripts/spatial-renderer.js', 'scripts/spatial.css'];
/** Figures whose view data passes its budget. @type {{file: string, section: string, viewBytes: number}[]} */
const over = [];

/* ------------------------------------------------------------------ the screens */

/** @typedef {{file: string, route: string}} Screen */
/**
 * The screens to render: the catalog's page (the shell outside.html and objects.html wear, never written) and either every page of the
 * studio (a course, a lesson, a worked lab, the practice lab, the case study), looked up among the app's own and never typed here, or,
 * while the visuals are being revised, only the pages data/trial.json names.
 * @param {string[] | null} pages the files data/trial.json names, or null for every page @returns {{shell: Screen, list: Screen[]}}
 */
function screenList(pages) {
  /** @type {Screen[]} */
  const every = K.courses.map((/** @type {any} */ c) => ({ file: `course-${c.id}.html`, route: paths.learningCourse(P, c.id) }));
  for (const c of K.courses) if (c.lesson?.id) every.push({ file: `lesson-${c.lesson.id.replace('.', '-')}.html`, route: paths.learningLesson(P, c.id, c.lesson.id) });
  for (const lab of learningLabs) every.push({ file: `lab-${lab.id}.html`, route: paths.learningLesson(P, lab.course, lab.id) });
  every.push({ file: `practice-${K.lab.id}.html`, route: paths.learningLab(P, K.lab.id) });
  every.push({ file: 'case-study.html', route: paths.learningCaseStudy(P, learningCaseStudy.id) });
  for (const file of pages ?? []) if (!every.some((s) => s.file === file)) throw new Error(`data/trial.json names ${file}, which the app has no page for`);
  const list = pages ? every.filter((s) => pages.includes(s.file)) : every;
  return { shell: { file: 'catalog.html', route: paths.learning(P) }, list };
}

/**
 * Whether the owner's approval (verified.json, written by approve.mjs) holds for what this render draws: every contract and renderer
 * file it records still has its digest, the catalog and the theme counted as this render writes them. The pages it names are what
 * the owner saw; they are not inputs, so they are not compared.
 * @param {any} loaded the objects (loadObjects) @param {string} faces the theme's faces @returns {Promise<boolean>}
 */
async function approvalCurrent(loaded, faces) {
  const record = await json(join(design, 'verified.json'));
  if (!(await contract('verified.draft.schema.json'))(record)) throw new Error('verified.json breaks contracts/verified.draft.schema.json');
  const at = relative(root, design).replaceAll('\\', '/');
  /** @type {Record<string, string>} */
  const generated = { [`${at}/screens/spatial-objects.js`]: objectsScript(loaded, null), [`${at}/screens/spatial-theme.css`]: themeCss(faces, loaded.cat.labels) };
  const sha = (/** @type {string} */ path) => createHash('sha256').update(generated[path] ?? readFileSync(join(root, path))).digest('hex');
  return [...record.contracts, ...record.renderer].every((/** @type {{path: string, sha256: string}} */ f) => (f.path in generated || existsSync(join(root, f.path))) && sha(f.path) === f.sha256);
}

/* ------------------------------------------------------------------ contracts */

const json = async (/** @type {string} */ file) => JSON.parse(await readFile(file, 'utf8'));
const ajv = new Ajv({ allErrors: true, strict: false });
/** Compile a draft contract and check its own examples. @param {string} name */
async function contract(name) {
  const schema = await json(join(design, 'contracts', name));
  const validate = ajv.compile(schema);
  for (const [i, example] of (schema.examples ?? []).entries()) {
    if (!validate(example)) throw new Error(`contracts/${name}: its example ${i} does not validate\n${ajv.errorsText(validate.errors, { separator: '\n' })}`);
  }
  return validate;
}

/* ------------------------------------------------------------------ the drawing's pieces */

const num = (/** @type {number} */ n) => String(Math.round(n * 100) / 100);
const esc = (/** @type {string} */ s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
const rect = (/** @type {any} */ b) => (Array.isArray(b) ? { x: b[0], y: b[1], w: b[2], h: b[3] } : b);

/** @typedef {{tag: string, attrs: Record<string, string>, start: number, end: number, open: number, inner: [number, number] | null}} El */

/**
 * The elements directly between two offsets of an SVG string: the renderer writes tags with nothing between them.
 * @param {string} s @param {number} from @param {number} to @returns {El[]}
 */
function elements(s, from, to) {
  /** @type {El[]} */
  const out = [];
  const openTag = /<([A-Za-z]+)((?:[^>"]|"[^"]*")*?)(\/?)>/y;
  let i = from;
  while (i < to) {
    if (s[i] !== '<') throw new Error(`stray text in the drawing at ${i}: ${s.slice(i, i + 30)}`);
    openTag.lastIndex = i;
    const m = openTag.exec(s);
    if (!m) throw new Error(`unreadable tag in the drawing at ${i}: ${s.slice(i, i + 30)}`);
    const tag = m[1];
    /** @type {Record<string, string>} */
    const attrs = {};
    for (const a of m[2].matchAll(/([\w:-]+)="([^"]*)"/g)) attrs[a[1]] = a[2];
    const open = openTag.lastIndex;
    if (m[3]) { out.push({ tag, attrs, start: i, end: open, open, inner: null }); i = open; continue; }
    const scan = new RegExp(`<(/?)${tag}(?=[\\s>/])[^>]*?(/?)>`, 'g');
    scan.lastIndex = open;
    let depth = 1;
    let close = -1;
    for (let k = scan.exec(s); k; k = scan.exec(s)) {
      if (k[1]) depth -= 1; else if (!k[2]) depth += 1;
      if (depth === 0) { close = k.index; scan.lastIndex = k.index + k[0].length; break; }
    }
    if (close < 0) throw new Error(`<${tag}> in the drawing at ${i} never closes`);
    out.push({ tag, attrs, start: i, end: scan.lastIndex, open, inner: [open, close] });
    i = scan.lastIndex;
  }
  return out;
}

/** Take the added wrapper groups out of an SVG string (an independent reading of what the render adds). @param {string} svg */
function unwrap(svg) {
  const re = /<g(?=[\s>/])[^>]*?(\/?)>|<\/g>/g;
  /** @type {boolean[]} */
  const stack = [];
  let out = '';
  let last = 0;
  for (let m = re.exec(svg); m; m = re.exec(svg)) {
    if (m[0] === '</g>') {
      if (stack.pop()) { out += svg.slice(last, m.index); last = m.index + 4; }
    } else if (!m[1]) {
      const added = /^<g data-sp="[a-z-]+" data-id="[^"]*">$/.test(m[0]);
      stack.push(added);
      if (added) { out += svg.slice(last, m.index); last = m.index + m[0].length; }
    }
  }
  return out + svg.slice(last);
}

/**
 * One figure's drawing wrapped, and its view data. Every hold names where it stands.
 * @param {string} at the page and figure, for a failure's message @param {string} svg the page's SVG
 * @param {string} id the diagram's id @param {string} prefix the SVG's id prefix
 */
function wrapFigure(at, svg, id, prefix) {
  const spec = /** @type {any} */ (learningDiagrams.get(id)?.spec);
  if (!spec) throw new Error(`${at}: diagram ${id} is not declared`);
  const scale = diagramKit.theme.page.scale;
  if (renderDiagram(spec, diagramKit, { idPrefix: prefix, scale }) !== svg) throw new Error(`${at}: the page's drawing is not the one the app's renderer draws for ${id} with prefix ${prefix}`);
  /** @type {any} */
  const L = layoutDiagram(spec, diagramKit);
  const multi = L.flows.length > 1;
  const nodes = [...L.nodes.values()];
  // The scene declares each node's type: every node, no node the diagram lacks, every type declared.
  const scene = scenes.get(id);
  if (!scene) throw new Error(`${at}: diagram ${id} has no scene file, data/scenes/${id}.json`);
  for (const n of nodes) {
    const type = scene.objects[n.id];
    if (!type) throw new Error(`${at}: node ${n.id} (${n.label}) is not declared in data/scenes/${id}.json`);
    if (!objects.types[type]) throw new Error(`${at}: node ${n.id} is the type "${type}", which no data/objects file declares`);
  }
  for (const nid of Object.keys(scene.objects)) if (!L.nodes.has(nid)) throw new Error(`${at}: data/scenes/${id}.json declares the node "${nid}", which the diagram does not have`);
  usedScenes.add(id);
  const onNode = (/** @type {string} */ nid) => L.flows.map((/** @type {any} */ f, /** @type {number} */ i) => (f.edges.some((/** @type {string} */ eid) => { const e = L.edges.find((/** @type {any} */ x) => x.id === eid); return e && (e.from === nid || e.to === nid); }) ? i + 1 : 0)).filter(Boolean);
  const onOf = (/** @type {string} */ key) => (multi ? onNode(key) : [1]);

  // The pieces that stand (nodes and notes), in the order the renderer draws them, each with the elements of its run (the renderer's own code is the reference).
  const expected = {
    node: nodes.map((n) => ({ id: n.id, length: 6 + n.lines.length })),
    note: L.notes.map((/** @type {any} */ n) => ({ id: n.node, length: 3 })),
  };
  const lead = { node: `url(#${prefix}-blur3)`, note: `url(#${prefix}-note-fill)` };
  const leadAttr = { node: 'filter', note: 'fill' };
  const next = { node: 0, note: 0 };
  /** @type {{kind: string, id: string, start: number, end: number, part: El | null, els: El[]}[]} */
  const runs = [];

  const body = elements(svg, svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));
  /** @param {El[]} list @param {El | null} part */
  const scan = (list, part) => {
    for (let i = 0; i < list.length; i += 1) {
      const el = list[i];
      if (el.tag === 'g' && el.attrs.class === 'dg-part' && el.inner) {
        if (part) throw new Error(`${at}: a dg-part holds a dg-part`);
        scan(elements(svg, el.inner[0], el.inner[1]), el);
        continue;
      }
      for (const kind of /** @type {const} */ (['node', 'note'])) {
        if (el.attrs[leadAttr[kind]] !== lead[kind] || (kind !== 'node' && el.tag !== 'rect')) continue;
        const want = expected[kind][next[kind]];
        if (!want) throw new Error(`${at}: the drawing has more ${kind} pieces than the layout's ${expected[kind].length}`);
        next[kind] += 1;
        const els = list.slice(i, i + want.length);
        if (els.length !== want.length) throw new Error(`${at}: ${kind} ${want.id}: the run is cut short`);
        runs.push({ kind, id: want.id, start: els[0].start, end: els[els.length - 1].end, part, els });
        i += want.length - 1;
        break;
      }
    }
  };
  scan(body, null);
  for (const kind of /** @type {const} */ (['node', 'note'])) {
    if (next[kind] !== expected[kind].length) throw new Error(`${at}: the layout has ${expected[kind].length} ${kind} pieces and the drawing ${next[kind]}`);
  }

  // Each run is the piece the layout says: its card rect and its words.
  const at4 = (/** @type {El} */ el) => ['x', 'y', 'width', 'height'].map((k) => el.attrs[k]).join(',');
  const boxAt = (/** @type {any} */ b) => { const r = rect(b); return [r.x, r.y, r.w, r.h].map(num).join(','); };
  const textOf = (/** @type {El} */ el) => svg.slice(el.inner?.[0] ?? 0, el.inner?.[1] ?? 0).replace(/<[^>]*>/g, '');
  for (const r of runs) {
    const where = `${at}: ${r.kind} ${r.id}`;
    if (r.kind === 'node') {
      const n = L.nodes.get(r.id);
      if (at4(r.els[2]) !== boxAt(n.box)) throw new Error(`${where}: the card is at ${at4(r.els[2])}, the layout puts it at ${boxAt(n.box)}`);
      const words = r.els.slice(6).map((e) => textOf(e)).join('|');
      if (words !== n.lines.map(esc).join('|')) throw new Error(`${where}: its words are "${words}", the layout's are "${n.lines.join('|')}"`);
    } else {
      const n = L.notes.find((/** @type {any} */ x) => x.node === r.id);
      if (at4(r.els[0]) !== boxAt(n.box)) throw new Error(`${where}: the pill is at ${at4(r.els[0])}, the layout puts it at ${boxAt(n.box)}`);
      if (textOf(r.els[2]) !== esc(n.label)) throw new Error(`${where}: its words differ from the layout's`);
    }
    if (r.part) {
      const want = onOf(r.id).join(' ');
      if (r.part.attrs['data-on'] !== want) throw new Error(`${where}: it sits on flows "${r.part.attrs['data-on']}" and the layout says "${want}"`);
    } else if (multi) throw new Error(`${where}: a several-flow diagram's piece sits outside a dg-part`);
  }

  // Wrap, from the end of the string back so the offsets hold.
  let wrapped = svg;
  let wrapperBytes = 0;
  for (const r of [...runs].sort((a, b) => b.start - a.start)) {
    const open = `<g data-sp="${r.kind}" data-id="${r.id}">`;
    wrapped = `${wrapped.slice(0, r.start)}${open}${wrapped.slice(r.start, r.end)}</g>${wrapped.slice(r.end)}`;
    wrapperBytes += open.length + 4;
  }
  if (unwrap(wrapped) !== svg) throw new Error(`${at}: taking the wrappers out does not give the app's SVG back`);
  /** @type {Map<string, number>} */
  const seen = new Map();
  for (const m of wrapped.matchAll(/<g data-sp="([a-z-]+)" data-id="([^"]*)">/g)) seen.set(`${m[1]}|${m[2]}`, (seen.get(`${m[1]}|${m[2]}`) ?? 0) + 1);
  for (const [kind, list] of Object.entries(expected)) {
    for (const p of list) if (seen.get(`${kind}|${p.id}`) !== 1) throw new Error(`${at}: ${kind} ${p.id} is wrapped ${seen.get(`${kind}|${p.id}`) ?? 0} times, not once`);
  }
  const total = Object.values(expected).reduce((n, list) => n + list.length, 0);
  if (seen.size !== total || runs.length !== total) throw new Error(`${at}: ${runs.length} wrapped, ${seen.size} distinct, ${total} expected`);
  if (/data-sp="[^"]*"[^>]*class="dg-part"|class="dg-part"[^>]*data-sp=/.test(wrapped)) throw new Error(`${at}: a wrapper carries dg-part`);

  // The view data v3: only what the page does not already show, every value from the app's layout. A box rounds outward to whole units.
  const whole = (/** @type {any} */ b) => { const r = rect(b); const x = Math.floor(r.x); const y = Math.floor(r.y); return [x, y, Math.ceil(r.x + r.w) - x, Math.ceil(r.y + r.h) - y]; };
  // The content: the union of every group's box and label box, node, note and edge label box. The header and the canvas are not content.
  const parts = [...L.groups.flatMap((/** @type {any} */ g) => [g.box, g.labelBox]), ...nodes.map((n) => n.box), ...L.notes.map((/** @type {any} */ n) => n.box), ...L.edges.filter((/** @type {any} */ e) => e.label).map((/** @type {any} */ e) => e.label.box)].map(rect);
  const x0 = Math.min(...parts.map((p) => p.x)), y0 = Math.min(...parts.map((p) => p.y));
  const content = whole({ x: x0, y: y0, w: Math.max(...parts.map((p) => p.x + p.w)) - x0, h: Math.max(...parts.map((p) => p.y + p.h)) - y0 });
  const view = {
    v: 4,
    diagram: id,
    prefix,
    viewBox: [L.W, L.H],
    content,
    scale,
    groups: L.groups.map((/** @type {any} */ g) => ({ id: g.id, label: g.detail ? `${g.label} ${g.detail}` : g.label, box: whole(g.box) })),
    nodes: nodes.map((n) => ({ id: n.id, label: n.label, group: n.group.id, object: scene.objects[n.id], box: whole(n.box) })),
    notes: L.notes.map((/** @type {any} */ n) => ({ node: n.node, label: n.label, box: whole(n.box) })),
    edges: L.edges.map((/** @type {any} */ e) => (e.label ? { id: e.id, from: e.from, to: e.to, label: e.label.text } : { id: e.id, from: e.from, to: e.to })),
    flows: L.flows.map((/** @type {any} */ f, /** @type {number} */ i) => ({ n: i + 1, edges: f.edges })),
  };
  // Every edge and flow edge is in the drawing, and its route.
  const has = (/** @type {string} */ domId) => svg.includes(`id="${domId}"`);
  for (const e of view.edges) {
    for (const kind of ['edge', 'route']) if (!has(`${prefix}-${kind}-${e.id}`)) throw new Error(`${at}: edge ${e.id} has no #${prefix}-${kind}-${e.id} in the drawing`);
  }
  for (const f of view.flows) {
    for (const eid of f.edges) {
      if (!view.edges.some((e) => e.id === eid)) throw new Error(`${at}: flow ${f.n} names edge ${eid}, which the diagram does not have`);
      if (!has(`${prefix}-route-${eid}`)) throw new Error(`${at}: flow ${f.n} edge ${eid} has no #${prefix}-route-${eid} in the drawing`);
    }
  }
  return { wrapped, view, wrapperBytes, counts: { nodes: view.nodes.length, flows: view.flows.length, edges: view.edges.length } };
}

/* ------------------------------------------------------------------ the objects catalog (data/spatial-objects.json) */

/** The catalog with its types merged in, once main has validated it; wrapFigure reads its types. @type {any} */
let objects;
/** Every scene file by diagram id (data/scenes). @type {Map<string, any>} */
const scenes = new Map();
/** The diagrams whose scene a figure used. @type {Set<string>} */
const usedScenes = new Set();

/**
 * Reads data/spatial-objects.json and every data/objects/<family>.json, holds them (see the header) and returns the catalog with the
 * types merged in (cat.types: id to {family, label, meaning, labelHeight, parts}, in the order of the families) and its palette
 * resolved to [r, g, b] in 0..1.
 * @param {(v: any) => boolean} validate the objects contract @param {(v: any) => boolean} validateTypes the family files' contract
 */
async function loadObjects(validate, validateTypes) {
  const at = 'data/spatial-objects.json';
  const cat = await json(join(design, at));
  if (!validate(cat)) throw new Error(`${at} breaks contracts/spatial-objects.draft.schema.json\n${ajv.errorsText(/** @type {any} */ (validate).errors, { separator: '\n' })}`);

  // Every family has its file, every file is a family's and holds types, and a type id is declared once.
  const ids = cat.families.map((/** @type {{id: string}} */ x) => x.id);
  if (new Set(ids).size !== ids.length) throw new Error(`${at}: a family is listed twice`);
  const dir = join(design, 'data/objects');
  const famFiles = (await readdir(dir)).filter((n) => n.endsWith('.json')).sort();
  /** @type {Record<string, any[]>} */
  const byFamily = {};
  for (const file of famFiles) {
    const where = `data/objects/${file}`;
    const doc = await json(join(dir, file));
    if (!validateTypes(doc)) throw new Error(`${where} breaks contracts/spatial-object-types.draft.schema.json\n${ajv.errorsText(/** @type {any} */ (validateTypes).errors, { separator: '\n' })}`);
    if (`${doc.family}.json` !== file) throw new Error(`${where}: its family is "${doc.family}"; the file is named for its family`);
    if (!ids.includes(doc.family)) throw new Error(`${where}: the family "${doc.family}" is not one ${at} lists`);
    byFamily[doc.family] = Object.entries(doc.types).map(([id, type]) => [id, { family: doc.family, ...type }]);
  }
  for (const id of ids) if (!byFamily[id]) throw new Error(`${at}: the family "${id}" has no data/objects/${id}.json`);
  /** @type {Record<string, any>} */
  const types = {};
  for (const id of ids) {
    for (const [type, body] of byFamily[id]) {
      if (types[type]) throw new Error(`data/objects/${id}.json: the type "${type}" is already declared in data/objects/${types[type].family}.json`);
      types[type] = body;
    }
  }
  cat.types = types;

  // Every type is drawn as the thing it is: two types that draw the same parts would make one of them a stand-in.
  /** @type {Map<string, string>} */
  const drawn = new Map();
  for (const [type, body] of Object.entries(types)) {
    const parts = JSON.stringify(body.parts);
    if (drawn.has(parts)) throw new Error(`data/objects/${body.family}.json: the type "${type}" draws the same parts as "${drawn.get(parts)}"; every type has its own object`);
    drawn.set(parts, type);
  }

  // The palette resolves, to a token or a value of the diagram theme, with no cycle.
  const tokens = new Map((await json(resolve(design, '../tokens.json'))).tokens.map((/** @type {any} */ t) => [t.name, t.value]));
  const theme = await json(resolve(design, '../../src/policy/learning-diagram-theme.json'));
  const hex = (/** @type {string} */ name, /** @type {unknown} */ value) => {
    const m = typeof value === 'string' ? /^#([0-9a-f]{6})$/i.exec(value) : null;
    if (!m) throw new Error(`${at}: the palette color "${name}" reaches ${JSON.stringify(value)}, which is not a six-digit hex color`);
    return [0, 2, 4].map((i) => parseInt(/** @type {string} */ (m[1]).slice(i, i + 2), 16) / 255);
  };
  const round = (/** @type {number} */ n) => Math.round(n * 1000) / 1000;
  if (Object.hasOwn(cat.palette, 'tint')) throw new Error(`${at}: "tint" is each plate's own color, not a palette entry`);
  /** @type {Map<string, number[]>} */
  const resolved = new Map();
  /** @param {string} name @param {string[]} stack @returns {number[]} */
  const color = (name, stack = []) => {
    const done = resolved.get(name);
    if (done) return done;
    const entry = cat.palette[name];
    if (!entry) throw new Error(`${at}: the palette has no color "${name}"${stack.length ? ` (named by ${stack.at(-1)})` : ''}`);
    if (stack.includes(name)) throw new Error(`${at}: the palette color "${name}" mixes itself (${[...stack, name].join(' > ')})`);
    let rgb;
    if (entry.token) {
      if (!tokens.has(entry.token)) throw new Error(`${at}: the palette color "${name}" names the token "${entry.token}", which designs/tokens.json does not have`);
      rgb = hex(name, tokens.get(entry.token));
    } else if (entry.theme) {
      const value = entry.theme.split('.').reduce((/** @type {any} */ o, /** @type {string} */ k) => (o == null ? o : o[k]), theme);
      rgb = hex(name, value);
    } else {
      const [a, b, t] = entry.mix;
      const [ca, cb] = [color(a, [...stack, name]), color(b, [...stack, name])];
      rgb = ca.map((v, i) => v + (/** @type {number[]} */ (cb)[i] - v) * t);
    }
    const out = rgb.map(round);
    resolved.set(name, out);
    return out;
  };
  for (const name of Object.keys(cat.palette)) color(name);

  // Every color named anywhere is in the palette; "tint" only where a plate's tint applies (a part).
  /** @param {string} where @param {any} ref @param {boolean} tintOk */
  const named = (where, ref, tintOk) => {
    for (const name of typeof ref === 'string' ? [ref] : ref.mix.slice(0, 2)) {
      if (name === 'tint' ? !tintOk : !cat.palette[name]) throw new Error(`${at}: ${where} names the color "${name}", which the palette does not have`);
    }
  };
  /** @param {string} where @param {any[]} parts */
  const check = (where, parts) => parts.forEach((p, i) => named(`${where}[${i}]`, p.color, true));

  for (const [type, k] of Object.entries(types)) check(`data/objects/${k.family}.json types.${type}.parts`, k.parts);
  check('base', Object.values(cat.base));
  check('selected', cat.selected);
  check('current', cat.current);
  for (const [where, ref] of [['plates.base', cat.plates.base], ['lighting.rim.color', cat.lighting.rim.color], ['dim.toward', cat.dim.toward], ['floor.slab.color', cat.floor.slab.color], ['floor.lines.color', cat.floor.lines.color], ['edges.color', cat.edges.color], ['dot.color', cat.dot.color], ['dot.core', cat.dot.core], ...cat.tints.map((/** @type {string} */ t, /** @type {number} */ i) => [`tints[${i}]`, t])]) named(where, ref, false);
  for (const group of Object.values(cat.labels)) {
    for (const key of ['color', 'background', 'border']) {
      const ref = /** @type {any} */ (group)[key];
      if (ref && !tokens.has(ref.token)) throw new Error(`${at}: a label style names the token "${ref.token}", which designs/tokens.json does not have`);
    }
  }
  return { cat, palette: Object.fromEntries(resolved) };
}

/**
 * The catalog the renderer reads: everything but the label styles (the page's stylesheet takes those), the palette resolved, and the
 * types the page draws: the ones a figure page's figures name, one family's types for that family's sheet, every type for the sheet.
 * @param {any} loaded @param {{family: string} | {types: Set<string>} | null} pick which types; null for every type
 */
function objectsScript(loaded, pick) {
  const { v, labels, palette, $schema, ...rest } = loaded.cat;
  const family = pick && 'family' in pick ? pick.family : null;
  const keep = (/** @type {string} */ id, /** @type {any} */ type) => !pick || (family ? type.family === family : /** @type {any} */ (pick).types.has(id));
  // Each part packed as [mesh, at, size, color, options?], a mix as its [a, b, amount]: the same declaration in about half the bytes.
  const pack = (/** @type {any} */ { mesh, at, size, color, ...more }) => [mesh, at, size, typeof color === 'string' ? color : color.mix, ...(Object.keys(more).length ? [more] : [])];
  // A page's catalog leaves out each type's family: only the sheet groups types by family.
  const page = Boolean(pick) && !family;
  rest.types = Object.fromEntries(Object.entries(rest.types).filter(([id, type]) => keep(id, type)).map(([id, { family: of, ...type }]) => [id, { ...(page ? {} : { family: of }), ...type, parts: type.parts.map(pack) }]));
  if (family) rest.families = rest.families.filter((/** @type {{id: string}} */ x) => x.id === family);
  else if (pick) delete rest.families;
  const what = family ? `the ${family} family` : pick ? 'the types of one page, written compactly' : 'every type';
  const value = { ...rest, palette: loaded.palette };
  return `/* ${GENERATED}. The spatial objects catalog (data/spatial-objects.json with ${Object.keys(rest.types).length} types of data/objects/*.json: ${what}), its palette resolved to [r, g, b] in 0..1. */\nwindow.SFXSpatialObjects=${page ? compact(value) : JSON.stringify(value)};\n`;
}

/**
 * A page's catalog as a script expression: exactly the values the sheet's catalog gives, in fewer bytes, so a page that draws many
 * types stays within the layer's budget. A string or a number that recurs (a mesh's name, a palette name, a size) is declared once
 * under a short name where that saves bytes, a key that is a name goes unquoted and a number drops its leading zero. Only strings and
 * numbers are named, so no two parts share an array or an object. The render stops unless the expression evaluates to exactly the
 * value it was written from.
 * @param {any} value plain data, as JSON holds it @returns {string}
 */
function compact(value) {
  const literal = (/** @type {string | number} */ v) => (typeof v === 'number' ? String(v).replace(/^(-?)0\./, '$1.') : JSON.stringify(v));
  /** @type {Map<string, {n: number, text: string}>} */
  const counts = new Map();
  const walk = (/** @type {any} */ v) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    else if (typeof v === 'string' || typeof v === 'number') {
      const seen = counts.get(`${typeof v}:${v}`);
      if (seen) seen.n += 1;
      else counts.set(`${typeof v}:${v}`, { n: 1, text: literal(v) });
    }
  };
  walk(value);
  // Short names: a to Z, then a0 to Z9; none is a reserved word. The value that saves most gets the shortest.
  const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const nameAt = (/** @type {number} */ i) => (i < letters.length ? letters[i] : `${letters[Math.floor((i - letters.length) / 10) % letters.length]}${(i - letters.length) % 10}`);
  /** @type {Map<string, {name: string, text: string}>} */
  const names = new Map();
  for (const [key, { n, text }] of [...counts].sort((a, b) => b[1].n * b[1].text.length - a[1].n * a[1].text.length)) {
    const name = nameAt(names.size);
    if (n * text.length - n * name.length - (name.length + text.length + 2) > 0) names.set(key, { name, text });
  }
  const lit = (/** @type {any} */ v) => {
    if (Array.isArray(v)) return `[${v.map(lit).join(',')}]`;
    if (v && typeof v === 'object') return `{${Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}:${lit(x)}`).join(',')}}`;
    if (typeof v === 'string' || typeof v === 'number') return names.get(`${typeof v}:${v}`)?.name ?? literal(v);
    return JSON.stringify(v);
  };
  const body = lit(value);
  const expression = names.size ? `(()=>{const ${[...names.values()].map(({ name, text }) => `${name}=${text}`).join(',')};return ${body}})()` : body;
  // The hold: what the page evaluates is what the sheet's catalog says.
  if (JSON.stringify(new Function(`return ${expression}`)()) !== JSON.stringify(value)) throw new Error('a page catalog, written compactly, does not evaluate to the catalog it was written from');
  return expression;
}

/**
 * Reads every data/scenes/<diagram>.json into scenes, holding each to its contract: named for its diagram, a diagram the app declares,
 * every node naming a declared type.
 * @param {(v: any) => boolean} validate the scene contract
 */
async function loadScenes(validate) {
  const dir = join(design, 'data/scenes');
  for (const file of (await readdir(dir)).filter((n) => n.endsWith('.json')).sort()) {
    const where = `data/scenes/${file}`;
    const scene = await json(join(dir, file));
    if (!validate(scene)) throw new Error(`${where} breaks contracts/spatial-scene.draft.schema.json\n${ajv.errorsText(/** @type {any} */ (validate).errors, { separator: '\n' })}`);
    if (`${scene.diagram}.json` !== file) throw new Error(`${where}: its diagram is "${scene.diagram}"; the file is named for its diagram`);
    if (!learningDiagrams.has(scene.diagram)) throw new Error(`${where}: the app declares no diagram "${scene.diagram}"`);
    for (const [node, type] of Object.entries(scene.objects)) if (!objects.types[/** @type {string} */ (type)]) throw new Error(`${where}: node ${node} is the type "${type}", which no data/objects file declares`);
    scenes.set(scene.diagram, scene);
  }
}

/* ------------------------------------------------------------------ pages */

/** @param {string} markup @param {RegExp | string} pattern @param {string | ((...a: any[]) => string)} replacement @param {string} what */
function replaceOnce(markup, pattern, replacement, what) {
  const updated = markup.replace(pattern, /** @type {any} */ (replacement));
  if (updated === markup) throw new Error(`Workbench slot missing: ${what}`);
  return updated;
}

/** The end of the element that opens at `start` (a <div>), by depth. @param {string} s @param {number} start */
function divEnd(s, start) {
  const re = /<(\/?)div(?=[\s>])[^>]*?(\/?)>/g;
  re.lastIndex = start;
  let depth = 0;
  for (let m = re.exec(s); m; m = re.exec(s)) {
    if (m[1]) depth -= 1; else if (!m[2]) depth += 1;
    if (depth === 0) return re.lastIndex;
  }
  throw new Error('a <div> never closes');
}

const decode = (/** @type {string} */ s) => s.replace(/&(amp|lt|gt|quot|#39|#x27|mdash|middot);/g, (_, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", '#x27': "'", mdash: '—', middot: '·' })[/** @type {'amp'} */ (k)] ?? _);
const attr = (/** @type {string} */ s) => s.replaceAll('&', '&amp;');

/**
 * One page, opened from the checkout: the app's URLs become files.
 * @param {string} markup @param {Map<string, string>} files route to screen file
 */
function localize(markup, files) {
  // The app's own address is a port that changes every run.
  markup = markup.replace(/http:\/\/127\.0\.0\.1:\d+/g, 'http://localhost');
  // A form's token is minted from the clock; a preview's forms post nowhere.
  markup = markup.replace(/(name="_token" value=")[^"]*"/g, '$1preview"');
  // Feeds and the manifest are the site's, not the studio's.
  markup = markup.replace(/<link rel="(?:alternate|manifest)"[^>]*>\n?/g, '');
  return markup.replace(/\b(href|src|action)="(\/[^"]*)"/g, (whole, name, value) => {
    const decoded = value.replaceAll('&amp;', '&');
    const hashAt = decoded.indexOf('#');
    const hash = hashAt < 0 ? '' : decoded.slice(hashAt);
    const rest = hashAt < 0 ? decoded : decoded.slice(0, hashAt);
    const [route, query = ''] = rest.split('?');
    const isFile = (() => { try { return statSync(join(PUBLIC_DIR, route)).isFile(); } catch { return false; } })();
    if (route !== '/' && isFile) return `${name}="../../../public${attr(route)}"`;
    const params = new URLSearchParams(query);
    const explore = !params.has('tab') || params.get('tab') === 'explore';
    const file = files.get(route);
    return `${name}="${attr(file && explore && !(params.get('mode') === 'assessment') ? file : 'outside.html')}${attr(hash)}"`;
  });
}

/** The scripts of the spatial layer, in the order they run: the catalog, the renderer, the controller. @param {string} catalog the catalog's file in screens/ */
const layerScripts = (catalog = 'spatial-objects.js') => `<script src="${catalog}" defer></script><script src="../scripts/spatial-renderer.js" defer></script><script src="../scripts/spatial.js" defer></script>`;

/**
 * The head's additions (the theme, which also carries the face a file:// page needs; the stylesheet; on a page with a figure the
 * scripts, with the page's own catalog) and the pill.
 * @param {string} markup @param {string | null} catalog the page's catalog file in screens/, or null for a page with no figure
 */
function dress(markup, catalog) {
  const head = `<link rel="stylesheet" href="spatial-theme.css"><link rel="stylesheet" href="../scripts/spatial.css">${catalog ? layerScripts(catalog) : ''}`;
  markup = replaceOnce(markup, '</head>', () => `${head}</head>`, 'head');
  const pill = '<a class="wb-pill wb-pill-quiet sp-preview-link" href="../index.html" data-design="preview">Design preview</a>';
  return replaceOnce(markup, /(<a class="wb-net-pill[^"]*"[\s\S]*?<\/a>)/, (/** @type {string} */ _, /** @type {string} */ network) => network + pill, 'network pill');
}

/**
 * The page's figures, given the spatial structure.
 * @param {string} page the screen's file @param {string} markup
 */
function spatial(page, markup, /** @type {(v: any) => boolean} */ validate) {
  /** @type {{diagram: string, section: string, prefix: string, nodes: number, flows: number, viewBytes: number, wrapperBytes: number}[]} */
  const figures = [];
  /** The types the page's figures draw. @type {Set<string>} */
  const used = new Set();
  const out = markup.replace(/<figure class="dg-figure"[^>]*>[\s\S]*?<\/figure>/g, (figure) => {
    const diagram = /data-diagram="([^"]+)"/.exec(figure)?.[1];
    const section = /data-section="([^"]+)"/.exec(figure)?.[1];
    if (!diagram || !section) throw new Error(`${page}: a figure has no data-diagram or data-section`);
    const at = `${page}, figure ${section} (${diagram})`;
    const frame = /(<div class="dg-frame"[^>]*>)(<svg [\s\S]*?<\/svg>)(<\/div>)/.exec(figure);
    if (!frame) throw new Error(`${at}: its frame holds no drawing`);
    const prefix = /<title id="([^"]+)-title">/.exec(frame[2])?.[1];
    if (!prefix) throw new Error(`${at}: its drawing has no title id to take the prefix from`);
    const made = wrapFigure(at, frame[2], diagram, prefix);
    for (const n of made.view.nodes) used.add(n.object);
    if (!validate(made.view)) throw new Error(`${at}: its view data breaks contracts/spatial-view.draft.schema.json\n${ajv.errorsText(/** @type {any} */ (validate).errors, { separator: '\n' })}`);
    const data = JSON.stringify(made.view).replaceAll('<', '\\u003c');
    if (data.length > BUDGET.viewData) over.push({ file: page, section, viewBytes: data.length });
    if (made.wrapperBytes > BUDGET.wrappers) throw new Error(`${at}: its piece wrappers are ${made.wrapperBytes} bytes; the budget is ${BUDGET.wrappers}`);
    figures.push({ diagram, section, prefix, nodes: made.counts.nodes, flows: made.counts.flows, viewBytes: data.length, wrapperBytes: made.wrapperBytes });
    const staged = figure.replace(frame[0], `${frame[1]}<div class="sp-stage">${made.wrapped}</div>${frame[3]}`);
    return staged.replace(/<\/figure>$/, `<script type="application/json" class="sp-data">${data}</script></figure>`);
  });
  const stray = (out.match(/<figure class="dg-figure"/g) ?? []).length;
  if (stray !== figures.length) throw new Error(`${page}: ${stray} figures, ${figures.length} given structure`);
  return { markup: out, figures, used };
}

/* ------------------------------------------------------------------ the theme, outside.html, view.json */

/**
 * The spatial layer's theme: the app's @font-face with relative paths (a file:// page cannot load /fonts) and the label styles
 * of data/spatial-objects.json as custom properties (--sp-pill-size, --sp-kind-color, ...), a token as var(--token). The
 * stylesheet reads them; it holds no size, weight or color of its own for a label.
 * @param {string} faces @param {any} labels
 */
function themeCss(faces, labels) {
  /** @type {string[]} */
  const rows = [];
  /** @param {string} path @param {any} value */
  const walk = (path, value) => {
    if (value && typeof value === 'object' && 'token' in value) rows.push(`  --sp-${path}: var(--${value.token});`);
    else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) walk(`${path}-${k}`, v);
    else rows.push(`  --sp-${path}: ${path.endsWith('weight') ? value : `${value}px`};`);
  };
  walk('', labels);
  return `/* ${GENERATED}. The label styles of data/spatial-objects.json as custom properties, and the app's @font-face with relative paths (a file:// page cannot load /fonts). */
${faces}
:root {
${rows.map((r) => r.replace('--sp--', '--sp-')).join('\n')}
}
`;
}

/** @typedef {{approved: boolean, pages: string[]}} Drawn what this render draws: every page while the approval holds, else data/trial.json's */
/** Buttons to the pages this design renders: the review's list of every page, or the trial's two pages. @param {Drawn} drawn */
const pageLinks = (drawn) => (drawn.approved
  ? '<a class="wb-btn wb-btn-primary" href="../index.html#pages">Every page drawn here</a>'
  : drawn.pages.map((file, i) => `<a class="wb-btn ${i ? 'wb-btn-ghost' : 'wb-btn-primary'}" href="${file}">${file.startsWith('course-') ? 'Open the Spring course' : 'Open the Spanner lab'}</a>`).join(''));

/** outside.html: the catalog page's shell with its content replaced by one short panel. @param {string} catalog the catalog screen's markup @param {Drawn} drawn */
function outside(catalog, drawn) {
  const start = catalog.indexOf('<div class="wb-page wb-ls-page');
  if (start < 0) throw new Error('catalog.html: the Learning Studio page slot is missing');
  const end = divEnd(catalog, start);
  const body = '<div class="wb-page wb-ls-page"><div class="wb-page-head"><div><h1>Not part of this preview</h1><p class="wb-lede">' + (drawn.approved ? 'Every Learning Studio page is drawn here, with its figures in Spatial. This link leaves them: a tab other than Explore, an assessment, or a page of the app outside the studio.' : 'The visuals are being revised, so only two Learning Studio pages and the object sheet are drawn here. This link leaves them: another page of the studio, a tab other than Explore, an assessment, or a page of the app outside the studio.') + ' It is unchanged in the app.</p></div></div>'
    + '<section class="wb-ls-panel wb-ls-stack"><p>Go to one of the pages drawn here, to the object sheet, or back to the design review.</p><div class="wb-row">' + pageLinks(drawn) + '<a class="wb-btn wb-btn-ghost" href="objects.html">Every object</a><a class="wb-btn wb-btn-ghost" href="../index.html">Design review</a></div></section></div>';
  let markup = catalog.slice(0, start) + body + catalog.slice(end);
  markup = replaceOnce(markup, /<title>[\s\S]*?<\/title>/, () => '<title>Not part of this preview · Learning Studio</title>', 'title');
  // The page is not the catalog: nothing in the shell says it is current.
  markup = markup.replace(/ aria-current="(?:page|location)"/g, '');
  return markup;
}

/**
 * objects.html (or objects-<family>.html): the catalog page's shell with the sheet of the objects contract, each family a plate with
 * every type of it standing on it, each named by its word; selecting one shows what it means in the inspector. The scene is drawn in
 * the browser by the same renderer as the figures (the element with data-sp-specimen); the lists under it say the same in words, so
 * the page reads without scripts.
 * @param {string} catalog the catalog screen's markup @param {any} cat the objects catalog @param {Drawn} drawn
 * @param {string | null} only a family's id for that family's sheet, or null
 */
function specimen(catalog, cat, drawn, only) {
  const start = catalog.indexOf('<div class="wb-page wb-ls-page');
  if (start < 0) throw new Error('catalog.html: the Learning Studio page slot is missing');
  const end = divEnd(catalog, start);
  const families = cat.families.filter((/** @type {{id: string}} */ x) => !only || x.id === only);
  const lists = families.map((/** @type {{id: string, label: string}} */ fam) => {
    const rows = Object.values(cat.types).filter((type) => /** @type {any} */ (type).family === fam.id).map((type) => `<li class="sp-kind-row"><b>${esc(/** @type {any} */ (type).label)}</b><span>${esc(/** @type {any} */ (type).meaning)}</span><span class="sp-kind-parts">${/** @type {any} */ (type).parts.length} ${/** @type {any} */ (type).parts.length === 1 ? 'part' : 'parts'}</span></li>`).join('');
    return `<section class="sp-family"><h2 class="sp-family-h">${esc(fam.label)}</h2><ul class="sp-kinds" aria-label="The types of the ${esc(fam.label)} family">${rows}</ul></section>`;
  }).join('');
  const what = only ? `the ${esc(families[0].label)} family` : 'every entity type';
  const body = `<div class="wb-page wb-ls-page"><div class="wb-page-head"><div><h1>Objects in Spatial${only ? `: ${esc(families[0].label)}` : ''}</h1><p class="wb-lede">The objects of ${what}, each with its own shape. Each family stands on its own plate, and each object is named by its type. Pick one to see what it means.</p></div></div>`
    + `<section class="wb-ls-panel wb-ls-stack"><div class="dg-frame sp-viewport sp-specimen" data-sp-specimen role="img" aria-label="The objects of ${what}, each family on its own plate"></div><section class="sp-inspector" data-sp-specimen-inspector aria-label="Object inspector" aria-live="polite"><p class="sp-empty">Pick an object to see what it means.</p></section>${lists}`
    + '<div class="wb-row">' + pageLinks(drawn) + '<a class="wb-btn wb-btn-ghost" href="../index.html">Design review</a></div></section></div>';
  let markup = catalog.slice(0, start) + body + catalog.slice(end);
  markup = replaceOnce(markup, /<title>[\s\S]*?<\/title>/, () => `<title>Objects in Spatial${only ? `: ${esc(families[0].label)}` : ''} · Learning Studio</title>`, 'title');
  markup = markup.replace(/ aria-current="(?:page|location)"/g, '');
  return replaceOnce(markup, '<link rel="stylesheet" href="../scripts/spatial.css">', (/** @type {string} */ link) => link + layerScripts(only ? `spatial-objects-${only}.js` : 'spatial-objects.js'), 'the stylesheet link');
}

/* ------------------------------------------------------------------ run */

/** @param {number} n */
const pad = (n, w = 8) => String(n).padStart(w);

/** Writes a file whole or not at all (a modeler's render may run beside another's), and not at all when it is already as it should be. @param {string} file @param {string} text */
async function writeWhole(file, text) {
  try { if ((await readFile(file, 'utf8')) === text) return false; } catch { /* not written yet */ }
  const temp = `${file}.${process.pid}.tmp`;
  await writeFile(temp, text);
  await rename(temp, file);
  return true;
}

async function main() {
  const at = process.argv.indexOf('--family');
  const only = at < 0 ? null : (process.argv[at + 1] ?? '');
  if (at >= 0 && (!only || only.startsWith('--'))) throw new Error('--family needs a family id, as data/spatial-objects.json lists it');
  const trial = await json(join(design, 'data/trial.json'));
  if (!(await contract('spatial-trial.draft.schema.json'))(trial)) throw new Error('data/trial.json breaks contracts/spatial-trial.draft.schema.json');
  const validateView = await contract('spatial-view.draft.schema.json');
  const validateIndex = await contract('view.draft.schema.json');
  const validateObjects = await contract('spatial-objects.draft.schema.json');
  const validateTypes = await contract('spatial-object-types.draft.schema.json');
  const validateScene = await contract('spatial-scene.draft.schema.json');
  const loaded = await loadObjects(validateObjects, validateTypes);
  objects = loaded.cat;
  await loadScenes(validateScene);
  if (only && !loaded.cat.families.some((/** @type {{id: string}} */ x) => x.id === only)) throw new Error(`--family ${only}: data/spatial-objects.json lists no such family (${loaded.cat.families.map((/** @type {{id: string}} */ x) => x.id).join(', ')})`);
  // The face: the learning stylesheet's @font-face rules, their paths relative to a screen.
  const faces = (await readFile(join(PUBLIC_DIR, 'css/workbench-learning.css'), 'utf8')).match(/@font-face\{[^}]*\}/g)?.map((rule) => rule.replace("url('/fonts/", "url('../../../public/fonts/")).join('\n') ?? '';
  if (!faces) throw new Error('public/css/workbench-learning.css declares no @font-face for the diagram face');
  // While the owner's approval holds, the visuals are the approved ones and every page of the studio is drawn, each its own data under
  // them. While it does not, the visuals are being revised and only data/trial.json's pages are (docs/sdlc.md, "A heavy visual is
  // tried on two pages first").
  const approved = await approvalCurrent(loaded, faces);
  const drawn = { approved, pages: trial.pages };
  const { shell, list } = screenList(approved ? null : trial.pages);
  const files = new Map(list.map((s) => [s.route, s.file]));

  const { app } = await bootIdentity(/** @type {any} */ (context), startApp, { roles: ['workbench'], boot: { loadView: defaultViewLoader(), publicDir: PUBLIC_DIR } });
  const { cookie } = await signIn(app);
  const browser = workbenchBrowser(app, (/** @type {string} */ _label, /** @type {any} */ req) => app.request(req), { cookie });

  /** @type {Map<string, string>} */
  const written = new Map();
  /** @type {{file: string, route: string, title: string, bytes: number, figures: any[]}[]} */
  const index = [];
  const rows = [];
  /** The catalog's page, localized: the shell outside.html and objects.html wear. It is never written. */
  let shellMarkup = '';
  /** The catalog file of each figure page. @type {Map<string, string>} */
  const pageCatalogs = new Map();
  for (const screen of only ? [shell] : [shell, ...list]) {
    const res = await app.request({ path: screen.route, headers: { Cookie: String(browser.cookie()), 'Accept-Encoding': 'identity' } });
    if (res.status !== 200) throw new Error(`${screen.file}: GET ${screen.route} answered ${res.status}, not 200`);
    const made = spatial(screen.file, res.text, validateView);
    const catalogFile = made.figures.length ? `spatial-objects-${screen.file.replace(/\.html$/, '')}.js` : null;
    const dressed = dress(localize(made.markup, files), catalogFile);
    if (screen === shell) { shellMarkup = dressed; continue; }
    const markup = `<!-- ${GENERATED} -->\n${dressed}`;
    written.set(screen.file, markup);
    if (catalogFile) { written.set(catalogFile, objectsScript(loaded, { types: made.used })); pageCatalogs.set(screen.file, catalogFile); }
    const title = decode(/<title>([\s\S]*?)<\/title>/.exec(markup)?.[1] ?? screen.file);
    const bytes = Buffer.byteLength(markup);
    index.push({ file: screen.file, route: screen.route, title, bytes, figures: made.figures });
    rows.push({ file: screen.file, bytes, figures: made.figures.length, view: made.figures.reduce((n, f) => n + f.viewBytes, 0) });
  }
  // With every page drawn, every scene belongs to a figure; during a trial the others wait for their pages.
  if (!only && approved) for (const id of scenes.keys()) if (!usedScenes.has(id)) throw new Error(`data/scenes/${id}.json: no page of the studio has the diagram "${id}"`);

  const theme = themeCss(faces, loaded.cat.labels);
  const counts = {
    families: loaded.cat.families.length,
    types: Object.keys(loaded.cat.types).length,
    parts: Object.values(loaded.cat.types).reduce((n, k) => n + /** @type {any} */ (k).parts.length, 0),
    scenes: scenes.size,
    palette: Object.keys(loaded.cat.palette).length,
  };

  if (only) {
    // One family's sheet for its modeler: nothing but its own files, and the theme when it differs.
    await mkdir(screens, { recursive: true });
    const sheet = `objects-${only}.html`, catalogFile = `spatial-objects-${only}.js`;
    const subset = Object.values(loaded.cat.types).filter((k) => /** @type {any} */ (k).family === only);
    await writeWhole(join(screens, catalogFile), objectsScript(loaded, { family: only }));
    await writeWhole(join(screens, sheet), `<!-- ${GENERATED} -->\n${specimen(shellMarkup, loaded.cat, drawn, only)}`);
    await writeWhole(join(screens, 'spatial-theme.css'), theme);
    console.log(`${only}: ${subset.length} types, ${subset.filter((k) => /** @type {any} */ (k).parts.length === 1).length} still one box; wrote screens/${sheet} and screens/${catalogFile}`);
    return;
  }

  written.set('outside.html', `<!-- ${GENERATED} -->\n${outside(shellMarkup, drawn)}`);
  written.set('objects.html', `<!-- ${GENERATED} -->\n${specimen(shellMarkup, loaded.cat, drawn, null)}`);
  written.set('spatial-objects.js', objectsScript(loaded, null));
  written.set('spatial-theme.css', theme);

  // The layer a figure page loads (the scripts and styles every page shares, cached once, and the catalog of the types it draws), within
  // its budget; the heaviest page is held. The sheet loads every type: its size is reported and never held, it is a design aid.
  /** @type {Record<string, number>} */
  const shared = {};
  for (const file of LAYER_FILES) shared[file] = (await stat(join(design, file))).size;
  shared['screens/spatial-theme.css'] = Buffer.byteLength(/** @type {string} */ (written.get('spatial-theme.css')));
  const sharedBytes = Object.values(shared).reduce((n, b) => n + b, 0);
  /** @type {{page: string, catalog: string, bytes: number} | null} */
  let heaviest = null;
  for (const [page, catalog] of pageCatalogs) {
    const bytes = sharedBytes + Buffer.byteLength(/** @type {string} */ (written.get(catalog)));
    if (!heaviest || bytes > heaviest.bytes) heaviest = { page, catalog, bytes };
  }
  if (!heaviest) throw new Error('no page drew a figure');
  const layer = { files: { ...shared, [`screens/${heaviest.catalog}`]: heaviest.bytes - sharedBytes }, bytes: heaviest.bytes, budget: BUDGET.layer };
  if (layer.bytes > layer.budget) throw new Error(`${heaviest.page} loads ${layer.bytes} bytes of the spatial layer (${Object.entries(layer.files).map(([file, b]) => `${file} ${b}`).join(', ')}); the budget is ${layer.budget}`);
  const sheetBytes = sharedBytes + Buffer.byteLength(/** @type {string} */ (written.get('spatial-objects.js')));

  const figures = index.flatMap((s) => s.figures);
  const view = {
    generated: GENERATED,
    screens: index.map(({ file, route, title, bytes, figures: figs }) => ({ file, route, title, bytes, figures: figs })),
    support: ['outside.html', 'objects.html', 'spatial-objects.js', 'spatial-theme.css', ...pageCatalogs.values()],
    layer,
    objects: counts,
    totals: {
      screens: index.length,
      figures: figures.length,
      diagrams: new Set(figures.map((f) => f.diagram)).size,
      nodes: figures.reduce((n, f) => n + f.nodes, 0),
      viewBytes: figures.reduce((n, f) => n + f.viewBytes, 0),
      largestViewBytes: Math.max(0, ...figures.map((f) => f.viewBytes)),
      largestWrapperBytes: Math.max(0, ...figures.map((f) => f.wrapperBytes)),
      overBudget: over,
    },
  };
  if (!validateIndex(view)) throw new Error(`view.json breaks contracts/view.draft.schema.json\n${ajv.errorsText(/** @type {any} */ (validateIndex).errors, { separator: '\n' })}`);

  // Every hold passed: write the set, and take away what this run did not write (the other pages, the family sheets).
  await mkdir(screens, { recursive: true });
  for (const [name, text] of written) await writeFile(join(screens, name), text);
  for (const name of await readdir(screens)) if (!written.has(name)) await rm(join(screens, name), { recursive: true, force: true });
  await writeFile(join(design, 'view.json'), `${JSON.stringify(view, null, 2)}\n`);

  console.log(`${'screen'.padEnd(52)} ${'bytes'.padStart(8)} ${'figures'.padStart(8)} ${'view data'.padStart(10)}`);
  for (const r of rows) console.log(`${r.file.padEnd(52)} ${pad(r.bytes)} ${pad(r.figures)} ${pad(r.view, 10)}`);
  console.log(`\n${index.length} screens, ${figures.length} figures of ${view.totals.diagrams} diagrams, ${view.totals.nodes} nodes; view data ${view.totals.viewBytes} bytes in all, largest ${view.totals.largestViewBytes}; wrappers largest ${view.totals.largestWrapperBytes} bytes`);
  console.log(`objects: ${counts.families} families, ${counts.types} types, ${counts.parts} parts, ${counts.scenes} scenes; heaviest page ${heaviest.page} loads ${layer.bytes} of ${layer.budget} bytes; the sheet loads ${sheetBytes} (not held)`);
  if (over.length) {
    console.log(`\nOVER BUDGET: ${over.length} figures pass the view data's ${BUDGET.viewData} bytes (SPEC 16):`);
    for (const o of over) console.log(`  ${o.file} ${o.section} ${o.viewBytes} bytes`);
    code = 2;
  }
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  code = 1;
} finally {
  for (const fn of cleanups.reverse()) await fn();
}
process.exit(code);
