// Renders the pages of the 3D estate engineering design: the app's own shell (src/views/workbench/shell.js) around the
// engineering scene, every value from data under a contract. A design never ships.
//
//   node designs/3d-estate-engineering/scripts/render.mjs
//
// Stops with a clear message on the first step that fails:
//   a. compiles every schema of contracts/ (Ajv 2020, with the spatial vocabulary's contract so its refs resolve); every
//      contract's own examples must validate.
//   b. validates the data: catalog, changes, kinds/<family>, assemblies/<id>, screens/<page>, screen-facts, trial. A data file
//      that does not exist yet is reported as missing, and the render stops.
//   c. resolves every name, by JSON Schemas built from the data itself (enums of the ids the data declares).
//   d. gates on the trial: while verified.json does not hold (absent, invalid, or a contract or renderer digest changed) only
//      the pages data/trial.json names are drawn (the two pages and the sheet); while it holds, every screen with a data file.
//   e. writes screens/estate-data-<page>.js and screens/<page>.html for each page (and removes any other file in screens/);
//   f. writes preview/cost.json: bytes raw and gzip per page and what it loads, and each assembly's bytes and counts.
// It boots nothing: the shell is the app's own module, called with a fixture context and a fake identity.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import Ajv2020Import from 'ajv/dist/2020.js';
import { DESIGN, GENERATED, SPATIAL, approvalState, design, makeAjv, pageScripts, readJson, root } from './approval.mjs';

const Ajv = Ajv2020Import.default ?? Ajv2020Import;
const data = (...p) => join(design, 'data', ...p);
const spatial = (...p) => join(root, SPATIAL, ...p);
const stop = (message) => { console.error(`render.mjs: ${message}`); process.exit(1); };
const gz = (text) => gzipSync(Buffer.from(text)).length;
const list = (dir, ext = '.json') => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(ext)).sort() : []);
const idOf = (file) => file.replace(/\.[a-z]+$/, '');
const show = (items, max = 12) => `${items.slice(0, max).join('\n  ')}${items.length > max ? `\n  ... and ${items.length - max} more` : ''}`;

/* ---------------------------------------------------------------- a. the contracts */
const { ajv, validator } = makeAjv();
{
  const bad = [];
  for (const file of list(join(design, 'contracts'), '.schema.json')) {
    const schema = readJson(join(design, 'contracts', file));
    let validate;
    try { validate = ajv.getSchema(schema.$id) ?? ajv.compile(schema); } catch (error) { bad.push(`contracts/${file} does not compile: ${error.message}`); continue; }
    for (const [i, example] of (schema.examples ?? []).entries()) {
      if (!validate(example)) bad.push(`contracts/${file}: its example ${i} does not validate: ${ajv.errorsText(validate.errors)}`);
    }
  }
  if (bad.length) stop(`a contract fails:\n  ${show(bad)}`);
}

/* ---------------------------------------------------------------- b. the data, and what is not there yet */
const missing = [];
const need = (path) => { if (!existsSync(path)) { missing.push(relative(design, path).replaceAll('\\', '/')); return false; } return true; };
const catalog = need(data('catalog.json')) ? readJson(data('catalog.json')) : null;
const changes = need(data('changes.json')) ? readJson(data('changes.json')) : null;
const trial = need(data('trial.json')) ? readJson(data('trial.json')) : null;
need(data('screen-facts.json'));
if (catalog) for (const family of catalog.families ?? []) need(data('kinds', `${family}.json`));
if (trial) for (const page of [...trial.pages, trial.sheet]) need(data('screens', `${idOf(page)}.json`));
if (missing.length) stop(`data that does not exist yet:\n  ${show(missing, 40)}`);

const held = (schemaId, value, where) => {
  const validate = validator(schemaId);
  if (!validate(value)) return [`${where} breaks ${schemaId}: ${ajv.errorsText(validate.errors, { dataVar: '' })}`];
  return [];
};
const problems = [];
const loadAll = (dir, schemaId, kind) => {
  const out = {};
  for (const file of list(data(dir))) {
    const value = readJson(data(dir, file));
    problems.push(...held(schemaId, value, `data/${dir}/${file}`));
    out[idOf(file)] = value;
  }
  return out;
};
problems.push(...held('estate-catalog.draft.schema.json', catalog, 'data/catalog.json'));
problems.push(...held('estate-changes.draft.schema.json', changes, 'data/changes.json'));
problems.push(...held('trial.draft.schema.json', trial, 'data/trial.json'));
problems.push(...held('screen-facts.draft.schema.json', readJson(data('screen-facts.json')), 'data/screen-facts.json'));
const familyFiles = loadAll('kinds', 'estate-kinds.draft.schema.json');
const assemblies = loadAll('assemblies', 'estate-assembly.draft.schema.json');
const screens = loadAll('screens', 'estate-screen.draft.schema.json');
if (problems.length) stop(`the data breaks its contracts:\n  ${show(problems)}`);

/* ---------------------------------------------------------------- c. every name resolves */
const N = new Ajv({ allErrors: true, strict: false, verbose: true });
/** A validator of the names a list holds; an empty list holds none. */
const oneOf = (names) => N.compile(names.length ? { enum: [...names] } : false);
const fail = [];
/** Holds a value to a schema built from the data; names every place it breaks. @param {any} schema @param {any} value @param {string} where */
function holds(schema, value, where) {
  const validate = N.compile(schema);
  if (validate(value)) return;
  for (const e of validate.errors ?? []) {
    const data = e.keyword === 'uniqueItems' ? e.data?.[e.params.i] : e.data;
    fail.push(`${where}${e.instancePath} ${typeof data === 'string' ? `"${data}" ` : ''}${e.keyword === 'uniqueItems' ? 'appears twice' : e.keyword === 'enum' ? 'names nothing the data declares' : e.message}`);
  }
}
const is = (names, value, where) => { if (!oneOf(names)(value)) fail.push(`${where}: "${value}" names nothing the data declares`); };

const spatialCatalog = readJson(spatial('data/spatial-objects.json'));
const palette = Object.keys(spatialCatalog.palette);
const vocabulary = {};
for (const file of list(spatial('data/objects'))) Object.assign(vocabulary, readJson(spatial('data/objects', file)).types);
const { iconNames } = await import(pathToFileURL(join(root, 'src/views/workbench/icons.js')).href);

// The catalog's families are the family files, one each, each named for its family.
holds({ type: 'array', minItems: catalog.families.length, maxItems: catalog.families.length, uniqueItems: true, items: { enum: catalog.families } }, Object.keys(familyFiles), 'data/kinds files');
for (const [name, family] of Object.entries(familyFiles)) is([name], family.family, `data/kinds/${name}.json family`);

// Kinds: unique ids across families; no two draw the same object; borrowed types exist.
const kinds = {};
const families = catalog.families.map((id) => familyFiles[id]);
for (const family of families) for (const [id, kind] of Object.entries(family.kinds)) (kinds[id] ??= []).push({ ...kind, id, family: family.family });
holds({ type: 'array', uniqueItems: true }, Object.entries(kinds).flatMap(([id, k]) => k.map(() => id)), 'kind ids across families');
const kind = Object.fromEntries(Object.entries(kinds).map(([id, k]) => [id, k[0]]));
const kindIds = Object.keys(kind);
const hash = (v) => JSON.stringify(v);
const drawn = Object.values(kind).map((k) => {
  if ('type' in k.object) { is(Object.keys(vocabulary), k.object.type, `kind ${k.id} borrows`); return `${k.id} draws ${hash(vocabulary[k.object.type]?.parts)}`; }
  return `${k.id} draws ${hash([k.object.parts, k.object.rig?.joints.map((j) => j.parts) ?? []])}`;
});
{
  const seen = new Map();
  for (const entry of drawn) {
    const [id, parts] = [entry.split(' draws ')[0], entry.split(' draws ').slice(1).join(' draws ')];
    if (seen.has(parts)) fail.push(`kinds ${seen.get(parts)} and ${id} draw the same object`); else seen.set(parts, id);
  }
}

// Rigs: each joint after its parent and its home inside its range; the tool and every action name the kind's own joints, inside their ranges.
const rangeOf = (rig) => Object.fromEntries(rig.joints.map((j) => [j.id, { type: 'number', minimum: j.min, maximum: j.max }]));
const holdsKeys = (rig, keys, where) => {
  holds({ type: 'array', items: { properties: { joints: { propertyNames: { enum: rig.joints.map((j) => j.id) }, properties: rangeOf(rig) } } } }, keys, where);
  const at = keys.map((x) => x.at);
  if (at[0] !== 0 || at.at(-1) !== 1 || at.some((v, i) => i && v < at[i - 1])) fail.push(`${where}: keys run from at 0 to at 1, in order`);
};
for (const k of Object.values(kind)) {
  const rig = !('type' in k.object) && k.object.rig;
  for (const v of k.volumes ?? []) if (v.joint !== undefined) is(rig ? rig.joints.map((j) => j.id) : [], v.joint, `kind ${k.id} volume joint`);
  for (const port of k.ports) if (port.joint !== undefined) is(rig ? rig.joints.map((j) => j.id) : [], port.joint, `kind ${k.id} port ${port.id} joint`);
  for (const v of k.volumes ?? []) if (v.sizedBy !== undefined) is(k.parameters.items.filter((q) => q.type === 'region').map((q) => q.id), v.sizedBy, `kind ${k.id} volume sizedBy (a region parameter of the kind)`);
  if (!rig) continue;
  const ids = rig.joints.map((j) => j.id);
  holds({ uniqueItems: true }, ids, `kind ${k.id} joint ids`);
  rig.joints.forEach((j, i) => {
    if (j.parent !== undefined) is(ids.slice(0, i), j.parent, `kind ${k.id} joint ${j.id} parent (a joint before it)`);
    holds({ type: 'number', minimum: j.min, maximum: j.max }, j.home, `kind ${k.id} joint ${j.id} home (inside its range)`);
    if (!(j.min < j.max)) fail.push(`kind ${k.id} joint ${j.id}: min is below max`);
  });
  if (rig.tool) is(ids, rig.tool.joint, `kind ${k.id} tool joint`);
  for (const [name, a] of Object.entries(rig.actions ?? {})) holdsKeys(rig, a.keys, `kind ${k.id} action ${name}`);
}

// Colors: a name of the spatial palette; "tint" only inside an object's parts, volumes and miniature.
const colorsOf = (node, inParts, found) => {
  if (Array.isArray(node)) { for (const n of node) colorsOf(n, inParts, found); return found; }
  if (!node || typeof node !== 'object') return found;
  for (const [key, value] of Object.entries(node)) {
    if (key === 'words') continue;
    const inside = inParts || key === 'parts' || key === 'volumes' || key === 'miniature';
    if (key === 'color' || key === 'toward') found.push(...(typeof value === 'string' ? [[value, inParts]] : [[value.mix[0], inParts], [value.mix[1], inParts]]));
    else colorsOf(value, inside, found);
  }
  return found;
};
const plain = oneOf(palette), tinted = oneOf([...palette, 'tint']);
const colorsIn = (where, value) => { for (const [name, inParts] of colorsOf(value, false, [])) if (!(inParts ? tinted : plain)(name)) fail.push(`${where}: the color "${name}" is no name of the spatial palette`); };
colorsIn('data/catalog.json', catalog);
for (const [name, family] of Object.entries(familyFiles)) colorsIn(`data/kinds/${name}.json`, family);

// Changes: ids unique; every kind edit and tool change is one.
const changeIds = changes.changes.map((c) => c.id);
holds({ uniqueItems: true }, changeIds, 'data/changes.json ids');
for (const k of Object.values(kind)) holds({ items: { enum: changeIds } }, k.edits, `kind ${k.id} edits`);
// A miniature's sample circuit names kinds.
for (const k of Object.values(kind)) if (k.object.miniature) holds({ items: { items: { enum: kindIds } } }, k.object.miniature.sample, `kind ${k.id} miniature sample`);
const toolIds = catalog.tools.map((t) => t.id);
holds({ uniqueItems: true }, toolIds, 'data/catalog.json tool ids');
for (const t of catalog.tools) {
  if (t.change !== undefined) is(changeIds, t.change, `tool ${t.id} change`);
  is(iconNames, t.icon, `tool ${t.id} icon (the workbench sprite)`);
}
const cameras = [...Object.keys(catalog.camera.presets), ...Object.keys(spatialCatalog.camera.presets)];
is(cameras, catalog.camera.start, 'data/catalog.json camera start');

// Assemblies.
for (const [id, a] of Object.entries(assemblies)) {
  const at = `data/assemblies/${id}.json`;
  is([id], a.id, `${at} id`);
  const cardIds = a.cards.map((c) => c.id);
  const top = a.cards.filter((c) => !c.within).map((c) => c.id);
  const kindOf = new Map();
  const ids = [];
  for (const c of a.cards) { ids.push(c.id); kindOf.set(c.id, c.kind); }
  for (const circuit of a.circuits) for (const s of circuit.scenarios) for (const cell of s.cells) { ids.push(`${circuit.card}:${cell.id}`); kindOf.set(`${circuit.card}:${cell.id}`, cell.kind); }
  for (const b of a.bodies ?? []) { ids.push(b.id); kindOf.set(b.id, b.kind); }
  for (const x of a.annotations ?? []) { ids.push(x.id); if (x.kind) kindOf.set(x.id, x.kind); }
  for (const x of [...(a.parameters ?? []), ...(a.frames ?? []), ...a.links, ...a.bindings]) ids.push(x.id);
  holds({ uniqueItems: true }, ids, `${at} ids`);
  const frameIds = (a.frames ?? []).map((f) => f.id);
  const parameterIds = (a.parameters ?? []).map((p) => p.id);
  const flowIds = (a.flows ?? []).map((f) => f.id);
  const outcomeIds = (a.outcomes ?? []).map((o) => o.id);
  const bindingIds = a.bindings.map((b) => b.id);

  // Every part's kind exists; a space's kind is a volume.
  for (const [ref, k] of kindOf) is(kindIds, k, `${at} ${ref} kind`);
  for (const x of (a.annotations ?? []).filter((s) => s.kind)) is(kindIds.filter((k) => kind[k].volumes?.length), x.kind, `${at} space ${x.id} kind (a kind drawn as a volume)`);
  // Cards: ports of their kind; within names a card that is itself inside none.
  const portsOf = (k) => Object.fromEntries((kind[k]?.ports ?? []).map((p) => [p.id, p.role]));
  for (const c of a.cards) {
    holds({ items: { properties: { id: { enum: Object.keys(portsOf(c.kind)).length ? Object.keys(portsOf(c.kind)) : ['<no ports>'] } } } }, c.ports, `${at} card ${c.id} ports`);
    if (c.within !== undefined) is(top, c.within, `${at} card ${c.id} within (a card that is itself inside none)`);
  }
  // Bindings: an outcome port to an input port of a different card. That neither card is inside another is held per
  // state below: a state draws only the bindings it names, and a card stands on its own once the card it was inside is removed.
  const portRole = (end, role) => a.cards.find((c) => c.id === end.card)?.ports.map((p) => p.id).filter((p) => portsOf('capability')[p] === role) ?? [];
  for (const b of a.bindings) {
    holds({ type: 'object', properties: {
      from: { type: 'object', properties: { card: { enum: cardIds }, port: oneOf(portRole(b.from, 'outcome')) ? { enum: portRole(b.from, 'outcome').length ? portRole(b.from, 'outcome') : ['<no outcome port>'] } : true } },
      to: { type: 'object', properties: { card: { allOf: [{ enum: cardIds }, { not: { const: b.from.card } }] }, port: { enum: portRole(b.to, 'input').length ? portRole(b.to, 'input') : ['<no input port>'] } } },
    } }, b, `${at} binding ${b.id}`);
  }
  // Every reference resolves to an id of the assembly.
  for (const l of a.links) { is(ids, l.from, `${at} link ${l.id} from`); is(ids, l.to, `${at} link ${l.id} to`); }
  for (const f of a.flows ?? []) for (const step of f.steps) for (const ref of step) is(ids, ref, `${at} flow ${f.id} step`);
  const rigOfPart = (ref) => { const k = kind[kindOf.get(ref)]; return k && !('type' in k.object) ? k.object.rig : undefined; };
  for (const o of a.outcomes ?? []) {
    is(flowIds, o.flow, `${at} outcome ${o.id} flow`);
    const items = (a.flows ?? []).find((f) => f.id === o.flow)?.steps.flat() ?? [];
    for (const m of o.motion ?? []) {
      const w = `${at} outcome ${o.id} motion ${m.part}`;
      is((a.bodies ?? []).map((b) => b.id), m.part, `${w} part (a body)`);
      is(items, m.after, `${w} after (an item of the outcome's flow)`);
      if (m.keys) { const rig = rigOfPart(m.part); if (rig) holdsKeys(rig, m.keys, w); else fail.push(`${w}: its kind has no rig`); }
      if (m.carry) {
        if (!kind[kindOf.get(m.part)]?.object.hold) fail.push(`${w}: its kind declares no hold`);
        if (!rigOfPart(m.carry.by)?.tool) fail.push(`${w}: ${m.carry.by} has no tool to carry it`);
        if (!(m.carry.from < m.carry.to)) fail.push(`${w}: it is gripped before it is released`);
        if (!(o.motion ?? []).some((x) => x.part === m.carry.by && x.keys)) fail.push(`${w}: ${m.carry.by} keeps no motion in this outcome`);
      }
    }
    for (const ref of Object.keys(o.lights)) is(ids, ref, `${at} outcome ${o.id} lights`);
    for (const e of o.evidence) is(ids, e.part, `${at} outcome ${o.id} evidence`);
  }
  for (const circuit of a.circuits) { is(cardIds, circuit.card, `${at} circuit card`); for (const s of circuit.scenarios) for (const cell of s.cells) if (cell.calls !== undefined) is(cardIds, cell.calls, `${at} cell ${cell.id} calls`); }
  for (const p of a.parameters ?? []) {
    is(ids, p.owner, `${at} parameter ${p.id} owner`);
    const declared = (kind[kindOf.get(p.owner)]?.parameters?.items ?? []).map((x) => x.id);
    is(declared, p.parameter, `${at} parameter ${p.id} (a parameter its owner's kind declares)`);
    if (p.frame !== undefined) is(frameIds, p.frame, `${at} parameter ${p.id} frame`);
  }
  for (const f of a.frames ?? []) if (f.parent !== undefined) is(frameIds, f.parent, `${at} frame ${f.id} parent`);
  for (const b of a.bodies ?? []) is(frameIds, b.frame, `${at} body ${b.id} frame`);
  for (const x of a.annotations ?? []) {
    is(frameIds, x.frame, `${at} annotation ${x.id} frame`);
    for (const end of x.measure ? [x.from, x.to] : []) if (typeof end === 'string') is(parameterIds, end, `${at} dimension ${x.id} point`);
  }
  // Layout: each card exactly once; what is open is a card.
  holds({ type: 'array', minItems: cardIds.length, maxItems: cardIds.length, uniqueItems: true, items: { enum: cardIds } }, a.layout.positions.map((p) => p.card), `${at} layout.positions (every card once)`);
  holds({ items: { enum: cardIds.length ? cardIds : ['<none>'] } }, a.layout.open, `${at} layout.open`);
  is(cameras, a.layout.camera, `${at} layout.camera`);
  for (const m of a.proposal?.layout ?? []) is(cardIds, m.card, `${at} proposal move`);
  for (const m of a.proposal?.meaning ?? []) { is(cardIds, m.from.card, `${at} proposal from`); is(cardIds, m.to.card, `${at} proposal to`); }
  a.ref = { ids, cardIds, bindingIds, flowIds, outcomeIds, kindOf };
  a.drawn = (set) => { const gone = set.removed ?? [], own = a.cards.filter((c) => !gone.includes(c.id) && (c.within === undefined || gone.includes(c.within))).map((c) => c.id); return { own: own.length ? own : ['<none>'], bindings: a.bindings.filter((b) => (set.bindings ?? bindingIds).includes(b.id)) }; };
}

// Screens: their scene, their tools, their states.
for (const [id, s] of Object.entries(screens)) {
  const at = `data/screens/${id}.json`;
  is([id], s.page, `${at} page`);
  const a = 'assembly' in s.scene ? assemblies[s.scene.assembly] : null;
  if ('assembly' in s.scene) is(Object.keys(assemblies), s.scene.assembly, `${at} scene assembly`);
  holds({ items: { enum: toolIds } }, s.tools, `${at} tools`);
  holds({ uniqueItems: true }, s.states.map((x) => x.id), `${at} state ids`);
  for (const st of s.states) {
    const w = `${at} state ${st.id}`, set = st.set;
    holds({ items: { enum: changeIds } }, st.shows ?? [], `${w} shows`);
    holds({ items: { properties: { change: { enum: changeIds } } } }, set.ledger ?? [], `${w} ledger`);
    if (set.camera !== undefined) is(cameras, set.camera, `${w} camera`);
    if (set.tool !== undefined) is(s.tools, set.tool, `${w} tool`);
    if (set.select !== undefined) is(a ? a.ref.ids : kindIds.map((k) => `kind:${k}`), set.select, `${w} select`);
    if (set.act) is([...new Set(Object.values(kind).flatMap((k) => Object.keys(('type' in k.object ? null : k.object.rig?.actions) ?? {})))], set.act.action, `${w} act (an action some kind declares)`);
    for (const ref of set.frame ?? []) is(a ? a.ref.ids : kindIds.map((k) => `kind:${k}`), ref, `${w} frame`);
    for (const [ref, vals] of Object.entries(set.pose ?? {})) {
      const kindId = a ? a.ref.kindOf.get(ref) : ref.replace(/^kind:/, ''), k = kind[kindId], rig = k && !('type' in k.object) ? k.object.rig : undefined;
      if (!rig) { fail.push(`${w} pose ${ref}: names no part whose kind has a rig`); continue; }
      holdsKeys(rig, [{ at: 0, joints: vals }, { at: 1, joints: vals }], `${w} pose ${ref}`);
    }
    if (!a) continue;
    for (const [key, names] of [['enter', a.ref.cardIds], ['flow', a.ref.flowIds], ['outcome', a.ref.outcomeIds]]) if (set[key] !== undefined) is(names, set[key], `${w} ${key}`);
    for (const [key, names] of [['open', a.ref.cardIds], ['removed', a.ref.cardIds], ['bindings', a.ref.bindingIds]]) holds({ items: { enum: names.length ? names : ['<none>'] } }, set[key] ?? [], `${w} ${key}`);
    for (const m of set.moved ?? []) is(a.ref.ids, m.id, `${w} moved`);
    if (set.at) is((a.flows ?? []).find((f) => f.id === set.flow)?.steps.flat() ?? [], set.at.after, `${w} at (an item of the state's flow)`);
    const drawn = a.drawn(set);
    for (const b of drawn.bindings) holds({ properties: { from: { properties: { card: { enum: drawn.own } } }, to: { properties: { card: { enum: drawn.own } } } } }, b, `${w} binding ${b.id} (neither end inside another card)`);
  }
}
for (const page of [...trial.pages, trial.sheet]) is(Object.keys(screens), idOf(page), 'data/trial.json page');
if (fail.length) stop(`a name does not resolve:\n  ${show(fail, 30)}`);
for (const a of Object.values(assemblies)) { delete a.ref; delete a.drawn; }

/* ---------------------------------------------------------------- d. the trial */
const state = approvalState({ ajv });
const pages = state.approved ? Object.keys(screens) : [...trial.pages, trial.sheet].map(idOf);
console.log(state.approved ? `approved: every screen with a data file is drawn (${pages.length})` : `trial: only the pages data/trial.json names are drawn (${pages.length}); ${state.text}`);

/* ---------------------------------------------------------------- e. the pages */
const at = (path) => pathToFileURL(join(root, path)).href;
const load = (path) => import(at(path));
const { html, raw } = await load('src/lib/html.js');
const { workbenchPage, crumb, pageTitle } = await load('src/views/workbench/shell.js');
const { endpoints } = await load('src/policy/endpoints.js');
const { workbenchPolicy } = await load('src/policy/workbench.js');
const { workbenchProjects } = await load('src/content/workbench.js');
const VIEW = readJson(join(root, 'contracts/workbench/view.schema.json')).$defs;

const ORIGIN = 'https://www.sidefx.io';
const viewer = { kind: 'identity', name: 'Sample engineer', roles: ['workbench'], signOut: { action: endpoints.adminSignOut, token: 'design' } };
const base = {
  token: 'design',
  nav: { pinned: [], projects: workbenchProjects.map((p) => ({ id: p.id, name: p.name, color: p.color, count: 0, conversations: [] })), groups: [], archivedCount: 0 },
  network: { state: VIEW.networkState.properties.state.enum[0], capability: workbenchPolicy.ov3.capability, namespace: workbenchPolicy.ov3.namespace },
};
const STYLES = ['/css/workbench-machinery.css', '/css/workbench-views.css', '/css/workbench-compose.css'];
const screensDir = join(design, 'screens');
mkdirSync(screensDir, { recursive: true });
const written = new Map();
const write = (name, text) => { writeFileSync(join(screensDir, name), text); written.set(name, text); };
const kindFamilies = catalog.families.map((id) => familyFiles[id]);

for (const page of pages) {
  const screen = screens[page];
  const assembly = 'assembly' in screen.scene ? assemblies[screen.scene.assembly] : null;
  write(`estate-data-${page}.js`, `// ${GENERATED}\nwindow.SFXEstate = ${JSON.stringify({ catalog, changes, kinds: kindFamilies, assembly, screen })};\n`);
  const ctx = {
    path: `/workbench/compose/${page}`,
    asset: (p) => `../../../public${p}`,
    origin: ORIGIN,
    page: { path: `/workbench/compose/${page}`, key: `estate-${page}`, title: screen.title, description: screen.about, sitemap: false, noindex: true },
    data: base,
    viewer,
  };
  const body = workbenchPage(ctx, {
    title: screen.title,
    where: { kind: 'compose' },
    top: html`${crumb('#', 'canvas', 'Compose')}${pageTitle('canvas', assembly ? assembly.title : screen.title)}`,
    bar: raw('<div class="wb-cc-bar ee-bar" data-ee-bar></div>'),
    body: raw(`<div class="wb-cc ee-root" id="wb-view" tabindex="-1" data-ee-page="${page}"></div>`),
    sideClosed: true,
    mainClass: 'wb-cc-main',
    raw: true,
    styles: STYLES,
  });
  let out = String(body).split(ORIGIN).join('');
  const scripts = pageScripts(page).map((src) => `<script src="${src}" defer></script>`).join('\n');
  if (!out.includes('</head>')) stop(`the shell's page for ${page} has no head`);
  out = out.replace('</head>', `<link rel="stylesheet" href="../scripts/estate.css">\n${scripts}\n</head>`);
  write(`${page}.html`, `<!-- ${GENERATED} -->\n${out}`);
}
for (const file of readdirSync(screensDir)) if (!written.has(file)) rmSync(join(screensDir, file), { recursive: true, force: true });

/* ---------------------------------------------------------------- f. the cost */
const size = (text) => ({ raw: Buffer.byteLength(text), gzip: gz(text) });
const cost = { generated: `${DESIGN}/scripts/render.mjs`, pages: {}, assemblies: {} };
for (const page of pages) {
  const markup = written.get(`${page}.html`);
  const loads = {};
  for (const m of markup.matchAll(/<(?:link rel="stylesheet" href|script src)="([^"]+\.(?:css|js))"/g)) {
    const file = resolve(screensDir, m[1]);
    loads[relative(root, file).replaceAll('\\', '/')] = existsSync(file) && statSync(file).isFile() ? size(readFileSync(file, 'utf8')) : { missing: true };
  }
  const present = Object.values(loads).filter((x) => !x.missing);
  const total = { raw: present.reduce((n, x) => n + x.raw, 0), gzip: present.reduce((n, x) => n + x.gzip, 0) };
  cost.pages[`${page}.html`] = { page: size(markup), data: size(written.get(`estate-data-${page}.js`)), loads, total: { raw: total.raw + size(markup).raw, gzip: total.gzip + size(markup).gzip } };
  const x = cost.pages[`${page}.html`];
  console.log(`${`${page}.html`.padEnd(44)} page ${x.page.raw} B (${x.page.gzip} gz), data ${x.data.raw} B (${x.data.gzip} gz), ${present.length} of ${Object.keys(loads).length} loaded files read, ${x.total.raw} B raw / ${x.total.gzip} B gz in all`);
}
for (const [id, a] of Object.entries(assemblies)) {
  const text = JSON.stringify(a);
  cost.assemblies[id] = { ...size(text), cards: a.cards.length, bindings: a.bindings.length, links: a.links.length, cells: a.circuits.reduce((n, c) => n + c.scenarios.reduce((m, s) => m + s.cells.length, 0), 0) };
}
mkdirSync(join(design, 'preview'), { recursive: true });
writeFileSync(join(design, 'preview/cost.json'), `${JSON.stringify(cost, null, 2)}\n`);
console.log(`wrote ${written.size} files to screens/ and preview/cost.json`);
