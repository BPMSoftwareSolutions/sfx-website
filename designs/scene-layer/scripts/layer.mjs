// @ts-check
/**
 * The scene layer's loader and checks (designs/scene-layer). Everything a scene needs is read from data and held to the layer's draft contracts, and no
 * scene is named here. check.mjs prints what it finds; serve.mjs refuses to draw a scene it finds anything in. These are the checks the consumer's
 * agent loop will hold a model's scene to, so an agent and the loop build a scene with the same tools (docs/contract-driven-spatial.md, a scene is data).
 *
 *   import { loadLayer, problems } from './layer.mjs';
 *   const L = loadLayer();          // the layer's settings, the catalog of object types, the spatial settings and every scene, from disk
 *   problems(L, sceneId)            // -> string[] (and .checked): every way the scene breaks its contract, a reference it makes, a rule of its time
 *                                   //    or of its series, or a rig rule of a type it uses; [] when it holds
 *   linesOf(L, scene)               // each line with the voice it is spoken in and its clip, where scripts/voice.mjs has spoken it (L.clips)
 *   timeOf(L, scene)                // the scene's time as its page plays it (scripts/timeline.js), each spoken line given room for its voice
 *   clipFile(text, voice, pitch, pace), holdClips(list, file)   // a clip's name; what a list of clips breaks of contracts/voice.draft.schema.json
 *
 * References are the contract's: an array marked x-ids names a collection (its strings, or its items' ids, each once; added to a collection given
 * under the same name); a value marked x-ref names a member of one ("catalog", "views" and "units" are given: the catalog's types, the spatial
 * policy's camera presets and the layer's units; "glyphs" the app's icons, for the layer's own file), or, as { actionOfThing: <member> }, an action of
 * the type of the thing its sibling member names, or, as { idOf: <member> }, the id of an item of its sibling array; an object marked x-ref-keys takes
 * as keys the members of a collection (a string, its name) or, as { faceOfObject: <member> }, the faces of the type its sibling member names. A new
 * member that names something is checked by declaring it in the contract.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '..', '..');
const app = (/** @type {string} */ p) => import(pathToFileURL(path.join(ROOT, p)).href);
const json = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(p, 'utf8'));

const { rigProblems } = await app('src/lib/spatial-rig.js');
const { spatialPolicy, resolvePalette } = await app('src/policy/learning-spatial.js');
const { iconNames } = await app('src/views/workbench/icons.js');
await import(pathToFileURL(path.join(DESIGN, 'scripts/timeline.js')).href);
/** @type {any} */
const TIMELINE = /** @type {any} */ (globalThis).SFXTimeline;

/** The contracts the layer holds its data to: its drafts, then the shipped ones they name. */
const DRAFTS = ['scene', 'objects', 'layer', 'hooks', 'carry', 'voice'];
const CONTRACT_FILES = [...DRAFTS.map((name) => path.join(DESIGN, 'contracts', `${name}.draft.schema.json`)),
  path.join(ROOT, 'contracts/editor/content/workbench-learning-objects.schema.json'), path.join(ROOT, 'contracts/editor/ui/hooks.schema.json')];
/** @type {{ stamp: string, SCHEMAS: Record<string, any>, validators: Record<string, import('ajv').ValidateFunction> }} */
let compiled = { stamp: '', SCHEMAS: {}, validators: {} };
/** The contracts compiled as their files stand, again whenever one changes, so a running server holds the data to the contracts on disk. */
const contracts = () => {
  const stamp = CONTRACT_FILES.map((f) => fs.statSync(f).mtimeMs).join(' ');
  if (stamp === compiled.stamp) return compiled;
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  for (const keyword of ['x-ids', 'x-ref', 'x-ref-keys', 'x-uniqueBy']) ajv.addKeyword({ keyword });
  ajv.addSchema(json(CONTRACT_FILES[DRAFTS.length]), 'objects');
  ajv.addSchema(json(CONTRACT_FILES[DRAFTS.length + 1]), 'hooks');
  /** @type {Record<string, any>} */
  const SCHEMAS = Object.fromEntries(DRAFTS.map((name, i) => [name, json(CONTRACT_FILES[i])]));
  ajv.addSchema(SCHEMAS.objects, 'objects-draft');
  const validators = {
    scene: ajv.compile(SCHEMAS.scene),
    layer: ajv.compile(SCHEMAS.layer),
    hooks: ajv.compile(SCHEMAS.hooks),
    carry: ajv.compile(SCHEMAS.carry),
    voice: ajv.compile(SCHEMAS.voice),
    objects: /** @type {import('ajv').ValidateFunction} */ (ajv.getSchema('objects-draft')),
    type: ajv.compile({ $ref: 'objects-draft#/$defs/type' }),
  };
  compiled = { stamp, SCHEMAS, validators };
  return compiled;
};
/** What the layer's hooks file breaks of its contract; [] when it holds. @param {any} hooks @returns {string[]} */
export const holdHooks = (hooks) => { const { validators: v } = contracts(); return v.hooks(hooks) ? [] : said('data/hooks.json', v.hooks.errors); };
/** What a carry profile breaks of its contract or of the catalog it names objects from; [] when it holds.
 * @param {any} profile @param {string} file @param {Record<string, any>} catalog @returns {string[]} */
export const holdCarry = (profile, file, catalog) => {
  const { validators: v, SCHEMAS } = contracts();
  return v.carry(profile) ? references(SCHEMAS.carry, profile, { catalog: new Set(Object.keys(catalog)) }, catalog).map((p) => `${file} ${p}`) : said(file, v.carry.errors);
};
/** What a list of spoken clips breaks of its contract; [] when it holds. @param {any} list @param {string} file @returns {string[]} */
export const holdClips = (list, file) => { const { validators: v } = contracts(); return v.voice(list) ? [] : said(file, v.voice.errors); };

/** A spoken clip's name: its words, voice, pitch and pace, so a line said alike is one clip, and one said otherwise another.
 * @param {string} text @param {string} voice @param {string} pitch @param {number} pace */
export const clipFile = (text, voice, pitch, pace) => `${createHash('sha256').update(JSON.stringify([text, voice, pitch, pace])).digest('hex').slice(0, 20)}.wav`;
/**
 * Each line of a scene, with the voice it is spoken in (its own, else its speaker's: FilmCraft's natural and built-in voice, its pitch and pace) and the
 * clip spoken for it, when one is: the natural voice's, else the built-in one's. A line with no voice is a caption alone.
 * @param {Layer} L @param {any} scene
 * @returns {{ i: number, text: string, voice: { natural: string, basic: string, pitch: string, pace: number } | null, clip: { file: string, seconds: number, voice: string, open: number[] } | null }[]}
 */
export function linesOf(L, scene) {
  const voices = new Map((scene.voices ?? []).map((/** @type {any} */ v) => [v.id, v])), things = new Map(scene.things.map((/** @type {any} */ t) => [t.id, t]));
  const clips = new Map(L.clips.map((c) => [c.file, c]));
  return scene.tracks.flatMap((/** @type {any} */ x, /** @type {number} */ i) => {
    if (x.say === undefined) return [];
    const v = voices.get(x.voice ?? things.get(x.who)?.voice);
    const voice = v ? { natural: v.natural, basic: v.basic, pitch: v.pitch ?? 'default', pace: v.pace ?? 1 } : null;
    const clip = voice ? (clips.get(clipFile(x.say, voice.natural, voice.pitch, voice.pace)) ?? clips.get(clipFile(x.say, voice.basic, voice.pitch, voice.pace)) ?? null) : null;
    return [{ i, text: x.say, voice, clip }];
  });
}
/** A scene's time, as its page plays it: the layer's motion, flow, line, direction and pacing, the room each spoken line's clip takes, and how open a
 * mouth saying it is, moment by moment. @param {Layer} L @param {any} scene */
export const timeOf = (L, scene) => {
  const spoken = linesOf(L, scene).filter((l) => l.clip), clip = (/** @type {any} */ l) => l.clip;
  return TIMELINE.make(scene, {
    turnSeconds: L.layer.motion.turnSeconds, dwell: L.layer.flow.dwell, arrive: L.layer.flow.arrive, say: L.layer.say, direction: L.layer.direction, pacing: L.layer.pacing,
    voice: { gap: L.layer.voice.gap, rate: L.layer.voice.open.rate, seconds: Object.fromEntries(spoken.map((l) => [l.i, clip(l).seconds])), open: Object.fromEntries(spoken.map((l) => [l.i, clip(l).open])) },
  });
};

/** What a validator found, one sentence each, by where. @param {string} subject @param {any[] | null | undefined} errors */
const said = (subject, errors) => (errors ?? []).map((e) => {
  const p = e.params ?? {};
  const more = p.allowedValues ? ` (${p.allowedValues.join(', ')})` : p.additionalProperty ? ` (${p.additionalProperty})` : '';
  return `${subject} ${e.instancePath || '/'}: ${e.message}${more}`;
});
/** The spatial policy, as a page draws with it. */
const spatial = () => ({ palette: resolvePalette(spatialPolicy.palette), tints: spatialPolicy.tints, lighting: spatialPolicy.lighting, camera: spatialPolicy.camera, controls: spatialPolicy.controls, edges: spatialPolicy.edges, dot: spatialPolicy.dot });

/**
 * Every reference a document makes, resolved against the collections its contract declares (x-ids) and the ones given.
 * @param {any} root the contract @param {any} doc the document @param {Record<string, Set<string>>} given @param {Record<string, any>} catalog
 * @returns {string[] & {checked: number}} what was found, and how many references were resolved
 */
export function references(root, doc, given, catalog) {
  /** @type {string[]} */
  const out = [];
  let checked = 0;
  /** @type {Map<string, Map<string, any>>} */
  const sets = new Map(Object.entries(given).map(([k, v]) => [k, new Map([...v].map((id) => [id, id]))]));
  const pointer = (/** @type {string} */ ref) => ref.slice(2).split('/').map((k) => k.replace(/~1/g, '/').replace(/~0/g, '~')).reduce((/** @type {any} */ o, k) => o?.[k], root);
  /** A schema with its $refs inside this contract followed, the annotations beside each $ref kept. @param {any} s */
  const resolve = (s) => {
    let x = s;
    const notes = {};
    for (let n = 0; x && typeof x === 'object' && typeof x.$ref === 'string' && n < 32; n++) {
      const { $ref, ...rest } = x;
      Object.assign(notes, Object.fromEntries(Object.entries(rest).filter(([k]) => k.startsWith('x-'))));
      x = $ref.startsWith('#/') ? pointer($ref) : null;
    }
    return x ? { ...x, ...notes } : Object.keys(notes).length ? notes : null;
  };
  /** @param {any} s @param {any} value @param {string} at @param {any} owner @param {(s: any, value: any, at: string, owner: any) => void} visit */
  const walk = (s, value, at, owner, visit) => {
    const r = resolve(s);
    if (!r || value === undefined) return;
    visit(r, value, at, owner);
    for (const key of ['oneOf', 'anyOf']) {
      if (!Array.isArray(r[key])) continue;
      const fits = (/** @type {any} */ b) => b && (b.type === undefined || (b.type === 'array') === Array.isArray(value)) && (!b.required || (value && typeof value === 'object' && b.required.every((/** @type {string} */ k) => k in value)));
      const branch = r[key].map(resolve).find(fits);
      if (branch) walk(branch, value, at, owner, visit);
    }
    for (const b of r.allOf ?? []) walk(b, value, at, owner, visit);
    if (Array.isArray(value) && r.items && typeof r.items === 'object') value.forEach((v, i) => walk(r.items, v, `${at}/${i}`, owner, visit));
    else if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [k, v] of Object.entries(value)) {
        const ps = r.properties?.[k] ?? (r.additionalProperties && typeof r.additionalProperties === 'object' ? r.additionalProperties : null);
        if (ps) walk(ps, v, `${at}/${k}`, value, visit);
      }
    }
  };
  // The collections the document declares.
  walk(root, doc, '', doc, (s, value, at) => {
    if (typeof s['x-ids'] !== 'string' || !Array.isArray(value)) return;
    const items = new Map(sets.get(s['x-ids']) ?? []);
    const own = new Set();
    for (const v of value) {
      const id = typeof v === 'string' ? v : v?.id;
      if (typeof id !== 'string') continue;
      if (own.has(id)) out.push(`${at}: ${id} is declared twice`);
      own.add(id);
      items.set(id, v);
    }
    sets.set(s['x-ids'], items);
  });
  const typeOfThing = (/** @type {string} */ id) => { const t = sets.get('things')?.get(id); return t && catalog[t.object] ? { thing: t, type: catalog[t.object] } : null; };
  // Every member that names one.
  walk(root, doc, '', doc, (s, value, at, owner) => {
    const ref = s['x-ref'];
    if (ref !== undefined && typeof value === 'string') {
      checked += 1;
      if (typeof ref === 'string') {
        const set = sets.get(ref);
        if (!set) out.push(`${at}: the contract names ${ref}, which nothing declares`);
        else if (!set.has(value)) out.push(`${at}: ${value} is none of the ${ref}${set.size <= 24 ? ` (${[...set.keys()].join(', ')})` : ''}`);
      } else if (ref.actionOfThing) {
        const found = typeOfThing(owner[ref.actionOfThing]);
        if (found && !found.type.rig.actions[value]) out.push(`${at}: ${value} is no action of ${found.thing.object} (${Object.keys(found.type.rig.actions).join(', ')})`);
      } else if (ref.idOf) {
        const ids = (Array.isArray(owner[ref.idOf]) ? owner[ref.idOf] : []).map((/** @type {any} */ o) => o?.id);
        if (!ids.includes(value)) out.push(`${at}: ${value} is none of its ${ref.idOf} (${ids.join(', ')})`);
      }
    }
    const keys = s['x-ref-keys'];
    if (typeof keys === 'string' && value && typeof value === 'object') {
      const set = sets.get(keys);
      for (const k of Object.keys(value)) { checked += 1; if (!set) out.push(`${at}: the contract names ${keys}, which nothing declares`); else if (!set.has(k)) out.push(`${at}/${k}: ${k} is none of the ${keys}`); }
    } else if (keys?.faceOfObject && value && typeof value === 'object') {
      const type = catalog[owner[keys.faceOfObject]], faces = new Set((type?.faces ?? []).map((/** @type {any} */ f) => f.id));
      for (const k of Object.keys(value)) { checked += 1; if (!faces.has(k)) out.push(`${at}/${k}: ${owner[keys.faceOfObject]} has no face ${k}${faces.size ? ` (${[...faces].join(', ')})` : ''}`); }
    }
  });
  return Object.assign(out, { checked });
}

/** The files a catalog source names: a folder's JSON files in order, or the one file. @param {string} p */
const filesOf = (p) => {
  const full = path.join(ROOT, p);
  return fs.statSync(full).isDirectory() ? fs.readdirSync(full).filter((n) => n.endsWith('.json')).sort().map((n) => `${p}/${n}`) : [p];
};

/** The layer's settings, its catalog, the spatial settings and every scene, as they stand on disk, with what loading them found. */
export function loadLayer() {
  const found = [], { validators, SCHEMAS } = contracts();
  const layer = json(path.join(DESIGN, 'data/layer.json'));
  if (!validators.layer(layer)) found.push(...said('data/layer.json', validators.layer.errors));
  else found.push(...references(SCHEMAS.layer, layer, { glyphs: new Set(iconNames) }, {}).map((p) => `data/layer.json ${p}`));
  /** @type {Record<string, any>} */
  const catalog = {};
  /** @type {Record<string, string>} */
  const sourceOf = {};
  for (const source of layer.catalog ?? []) {
    for (const file of filesOf(source.path)) {
      const doc = json(path.join(ROOT, file));
      if (source.held === 'file' && !validators.objects(doc)) { found.push(...said(file, validators.objects.errors)); continue; }
      for (const [id, type] of Object.entries(doc.types ?? {})) {
        if (source.held === 'types' && !validators.type(type)) { found.push(...said(`${file} /types/${id}`, validators.type.errors)); continue; }
        if (catalog[id]) found.push(`${file}: ${id} is already declared in ${sourceOf[id]}`);
        catalog[id] = type;
        sourceOf[id] = file;
      }
    }
  }
  const dir = path.join(DESIGN, 'data/scenes');
  const scenes = Object.fromEntries(fs.readdirSync(dir).filter((n) => n.endsWith('.json')).sort().map((n) => [path.basename(n, '.json'), json(path.join(dir, n))]));
  // The clips spoken for the scenes' lines, when any are (scripts/voice.mjs), as their list says.
  const listFile = path.join(DESIGN, layer.voice?.dir ?? 'voice', 'clips.json');
  /** @type {{ file: string, text: string, voice: string, pitch: string, pace: number, seconds: number, open: number[] }[]} */
  let clips = [];
  if (fs.existsSync(listFile)) {
    const list = json(listFile), held = holdClips(list, path.relative(DESIGN, listFile).replaceAll('\\', '/'));
    if (held.length) found.push(...held); else clips = list.clips;
  }
  return { layer, catalog, sourceOf, scenes, clips, spatial: spatial(), found };
}
/** @typedef {ReturnType<typeof loadLayer>} Layer */

/** Every set of choices a scene's choices can make. @param {any[]} choices @returns {Record<string, string>[]} */
const everyPath = (choices) => choices.reduce((/** @type {Record<string, string>[]} */ paths, c) => paths.flatMap((p) => c.options.map((/** @type {any} */ o) => ({ ...p, [c.id]: o.id }))), [{}]);

/**
 * Every way a scene breaks its contract, a reference it makes, a rule of its time or its series, or a rule of a type it uses; [] when it holds.
 * @param {ReturnType<typeof loadLayer>} L @param {string} id @returns {string[] & {checked: number}} what was found, and how many references resolved
 */
export function problems(L, id) {
  const scene = L.scenes[id], file = `data/scenes/${id}.json`;
  if (!scene) return Object.assign([`${file}: there is no such scene`], { checked: 0 });
  const out = [...L.found], { validators, SCHEMAS } = contracts();
  if (!validators.scene(scene)) return Object.assign([...out, ...said(file, validators.scene.errors)], { checked: 0 });
  if (scene.id !== id) out.push(`${file}: its id is ${scene.id}, not its file's name`);
  const given = { catalog: new Set(Object.keys(L.catalog)), views: new Set(Object.keys(L.spatial.camera.presets)), units: new Set(Object.keys(L.layer.words.units)), speech: new Set(L.layer.voice.speech) };
  const refs = references(SCHEMAS.scene, scene, given, L.catalog);
  out.push(...refs.map((p) => `${file} ${p}`));
  if (refs.length) return Object.assign(out, { checked: refs.checked });
  const T = scene.time.seconds;
  // What a thing stands on never leads back to it, and a thing that moves on the scene's own points (a path, a go) stands on nothing.
  const things = new Map(scene.things.map((/** @type {any} */ t) => [t.id, t]));
  const moving = new Set(scene.tracks.flatMap((/** @type {any} */ x) => [x.move, x.go]).filter(Boolean));
  for (const t of scene.things) {
    const seen = [t.id];
    for (let h = things.get(t.on); h; h = things.get(h.on)) {
      if (seen.includes(h.id)) { out.push(`${file} /things/${t.id}: it stands on itself through ${seen.join(', ')}`); break; }
      seen.push(h.id);
    }
    if (t.on && moving.has(t.id)) out.push(`${file} /things/${t.id}: it moves on the scene's own points, so it stands on nothing`);
  }
  // Every track, chapter and value is on the scene's time; every option's span is, and no two spans overlap.
  scene.tracks.forEach((/** @type {any} */ x, /** @type {number} */ i) => { if (x.start > T) out.push(`${file} /tracks/${i}: it starts at ${x.start}, after the scene's ${T} seconds`); });
  for (const c of scene.chapters ?? []) if (c.start > T) out.push(`${file} chapter ${c.id}: it starts at ${c.start}, after the scene's ${T} seconds`);
  const spans = (scene.choices ?? []).flatMap((/** @type {any} */ c) => c.options.map((/** @type {any} */ o) => ({ id: `${c.id}/${o.id}`, from: o.from, to: o.to }))).sort((a, b) => a.from - b.from);
  spans.forEach((s, i) => {
    if (!(s.from < s.to && s.to <= T)) out.push(`${file} option ${s.id}: its span ${s.from} to ${s.to} is not a span of the scene's ${T} seconds`);
    if (i && s.from < spans[i - 1].to - 1e-9) out.push(`${file} option ${s.id}: its span starts before ${spans[i - 1].id}'s ends`);
  });
  for (const s of scene.series ?? []) s.values.forEach((/** @type {number[]} */ v, /** @type {number} */ i) => { if (i && v[0] < s.values[i - 1][0]) out.push(`${file} series ${s.id}: its values are not in time order at ${i}`); });
  // A scene with voices has every line spoken: each names a voice, or is said by a thing that speaks in one.
  if (scene.voices) for (const l of linesOf(L, scene)) if (!l.voice) out.push(`${file} /tracks/${l.i}: a line of a scene with voices, and neither it nor ${scene.tracks[l.i].who ? `its speaker ${scene.tracks[l.i].who}` : 'a speaker'} names a voice`);
  // Every moment of every path the choices can take is a number: where each thing stands, how it is posed and where each dot is, at every track's
  // start and end and a hair either side of them, where time sums of a played clock land.
  const timeline = timeOf(L, scene);
  if (!out.length) {
    const finite = (/** @type {any} */ v) => (Array.isArray(v) ? v.every(finite) : typeof v === 'number' ? Number.isFinite(v) : v && typeof v === 'object' ? Object.values(v).every(finite) : true);
    const edges = [...new Set(scene.tracks.flatMap((/** @type {any} */ x) => [x.start, x.start + (x.seconds ?? 0)]).concat([0, T]))];
    const moments = [...new Set(edges.flatMap((m) => [m - 1e-10, m, m + 1e-10]).filter((m) => m >= 0 && m <= T))].sort((a, b) => a - b);
    for (const picked of everyPath(scene.choices ?? [])) {
      const P = timeline.path(picked), name = Object.values(picked).join(', ') || 'its one path', wrong = [];
      for (const m of moments) {
        const st = P.at(m);
        for (const [thing, v] of [...Object.entries(st.place), ...Object.entries(st.pose), ...Object.entries(st.over)]) if (!finite(v)) wrong.push(`${thing} at ${m} s`);
        for (const d of st.dots) if (!finite(d.u)) wrong.push(`a dot on ${d.link} at ${m} s`);
        if (st.focus && !finite([st.focus.zoom, st.focus.orbit, st.focus.glide, st.focus.since])) wrong.push(`the camera's focus at ${m} s`);
        if (st.voice && !finite([st.voice.at, st.voice.seconds])) wrong.push(`the voice of the line at ${scene.tracks[st.voice.line].start} s, at ${m} s`);
        if (!finite(st.now)) wrong.push(`the time as played at ${m} s`);
      }
      if (wrong.length) out.push(`${file} on ${name}: ${wrong.length} moments are not numbers, the first ${[...new Set(wrong)].slice(0, 3).join('; ')}`);
      // Every voice is heard whole: no two spoken lines start at once, and no chapter's limit is shorter than its lines need to be heard.
      for (const [a, b] of P.clashes) out.push(`${file} on ${name}: the lines at ${a.start} s and ${b.start} s start together, so their voices would be said at once`);
      for (const o of P.overruns) out.push(`${file} on ${name}: chapter ${o.chapter} plays ${o.seconds.toFixed(1)} s, past its limit of ${o.limit} s, so that its lines are heard whole`);
    }
  }
  // The series' rules hold on every path the choices can take, at every moment a value changes.
  if ((scene.rules ?? []).length && !out.length) {
    const moments = [...new Set((scene.series ?? []).flatMap((/** @type {any} */ s) => s.values.map((/** @type {number[]} */ v) => v[0])))].sort((a, b) => a - b);
    for (const picked of everyPath(scene.choices ?? [])) {
      const P = timeline.path(picked), name = Object.values(picked).join(', ') || 'its one path';
      /** @type {Record<string, number>} */
      const last = {};
      for (const m of moments) {
        const v = P.at(m).values;
        for (const r of scene.rules) {
          if (r.atMost && v[r.atMost[0]] !== undefined && v[r.atMost[1]] !== undefined && v[r.atMost[0]] > v[r.atMost[1]]) out.push(`${file} on ${name} at ${m} s: ${r.atMost[0]} is ${v[r.atMost[0]]}, more than ${r.atMost[1]}'s ${v[r.atMost[1]]}`);
          if (r.rising && v[r.rising] !== undefined && last[r.rising] !== undefined && v[r.rising] < last[r.rising]) out.push(`${file} on ${name} at ${m} s: ${r.rising} falls from ${last[r.rising]} to ${v[r.rising]}`);
        }
        Object.assign(last, v);
      }
    }
  }
  // Every type the scene uses holds the rig rules, with the actions a pick and an arrival play, and a type that says a line without naming its own
  // action the one a line plays.
  const wanted = [...new Set([L.layer.pick.action, L.layer.flow.arrive])];
  const speakers = new Set(scene.tracks.filter((/** @type {any} */ x) => x.say !== undefined && x.who && !x.action).map((/** @type {any} */ x) => things.get(x.who).object));
  for (const objectId of scene.objects) {
    const type = L.catalog[objectId];
    const its = speakers.has(objectId) ? [...new Set([...wanted, L.layer.say.action])] : wanted;
    if (type) out.push(...rigProblems(objectId, type.parts, type.rig, { wanted: its }).map((/** @type {string} */ p) => `${L.sourceOf[objectId]}: ${p}`));
  }
  return Object.assign(out, { checked: refs.checked });
}
