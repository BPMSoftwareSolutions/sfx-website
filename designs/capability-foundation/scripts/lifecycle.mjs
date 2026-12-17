// The Lifecycle view's data, assembled and held to its contracts: data() is what the page reads as lifecycle.json, validator()
// compiles this design's contracts with the sibling contracts they reference. Served by scripts/serve.mjs; checked by scripts/check.mjs.
import { answerOf } from './answer.mjs';
import { featureOfGherkin, scaffoldOfFeature, undecidedOf } from '../../circuit-maintenance/js/feature.js';
import { scaffoldSej } from '../../circuit-maintenance/js/from-sej.js';
import { artOf } from '../../circuit-maintenance/scripts/bundle.mjs';
import fs from 'node:fs';
import length from 'ajv/dist/runtime/ucs2length.js';
import Ajv from 'ajv/dist/2020.js';
import standalone from 'ajv/dist/standalone/index.js';
import GL from '../data/glyphs.json' with { type: 'json' };
const root = new URL('../', import.meta.url);
export const read = (p) => JSON.parse(fs.readFileSync(new URL(p, root)));
export function validator() {
  const a = new Ajv({ strict: false, allErrors: true, code: { source: true, esm: true } });
  a.addFormat('date-time', /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/);
  for (const [dir, names] of [
    ['../circuit-maintenance', 'circuit run scene feature-spec sej-source sej-edit panels'],
    ['../api-catalogue-maintenance', 'story look'],
    ['.', 'candidates bindings lifecycle circuit uses run scene needs view kinds surface look story screens'],
  ])
    for (const n of names.split(' ')) a.addSchema(read(dir + '/contracts/' + n + '.draft.schema.json'));
  const get = (n) => a.getSchema('https://www.sidefx.io/designs/capability-foundation/' + n + '.draft.json');
  get.module = (n) =>
    standalone(a, get(n)).replaceAll(
      'require("ajv/dist/runtime/ucs2length").default',
      '(' + length.default.toString() + ')',
    );
  return get;
}
export function data() {
  const group = (dir, names) => Object.fromEntries(names.map((n) => [n, read(dir + n + '.json')]));
  const d = group('data/', ['lifecycle', 'uses', 'surface', 'kinds', 'look']);
  // LIFECYCLE_USES=<id>[,<id>] narrows the use cases to those named, so one scene is built and checked on its own.
  if (process.env.LIFECYCLE_USES)
    d.uses.uses = d.uses.uses.filter((u) => process.env.LIFECYCLE_USES.split(',').includes(u.id));
  // Every use case's scene, keyed by the use it plays, and every run they follow; the first use case opens.
  d.scenes = Object.fromEntries(d.uses.uses.map((u) => [u.id, read('data/scenes/' + u.plays.scene + '.json')]));
  d.scene = d.scenes[d.uses.uses[0].id];
  d.runs = group(
    'data/runs/',
    d.uses.uses.flatMap((u) => u.runs),
  );
  // An expression a run shows is kept where it was written, by reference ({"$ref": "designs/<file>#<pointer>"}), and read from there.
  const kept = new Map(),
    at = (ref) => {
      const [file, pointer = ''] = ref.split('#');
      if (!kept.has(file))
        kept.set(file, file.endsWith('.feature') ? featureOfGherkin(fs.readFileSync(new URL('../../' + file, root), 'utf8')).spec : read('../../' + file));
      return pointer
        .split('/')
        .slice(1)
        .map((x) => x.replace(/~1/g, '/').replace(/~0/g, '~'))
        .reduce((v, k) => {
          if (v === undefined || v === null || !(k in Object(v))) throw Error('Nothing kept at ' + ref);
          return v[k];
        }, kept.get(file));
    },
    resolve = (v) =>
      Array.isArray(v)
        ? v.map(resolve)
        : v && typeof v === 'object'
          ? Object.keys(v).length === 1 && typeof v.$ref === 'string'
            ? resolve(structuredClone(at(v.$ref)))
            : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolve(x)]))
          : v;
  // The capability a work's SEJ belongs to, where it's kept as a source of its own (an API catalogue's data/sej/<id>.json).
  d.capOf = {};
  for (const r of Object.values(d.runs))
    for (const w of r.work) {
      const cap = /data\/sej\/([a-z0-9-]+)\.json/.exec(JSON.stringify(w.sej ?? []))?.[1];
      if (cap) d.capOf[r.id + '/' + w.key] = cap;
      // A spec or fixtures kept in an SEJ source are named by the source, read once into d.sources; a .feature is read whole.
      const byId = (v) => (/data\/sej\/[a-z0-9-]+\.json$/.test(v?.$ref ?? '') ? { source: at(v.$ref).id } : resolve(v));
      if (w.sej) w.sej = resolve(w.sej);
      if (w.spec) w.spec = w.spec.map((x) => ({ before: byId(x.before), after: byId(x.after) }));
      if (w.fixtures) w.fixtures = w.fixtures.map(byId);
    }
  // Every capability's feature spec, read where it's kept: its SEJ source's own, else the API catalogue's, this design's or circuit
  // maintenance's data/features/<id>.feature. Its SEJ is the kept source, else the one its spec scaffolds, each outcome selected as the
  // runs wrote it (a selection of its own, or the whole selection answering the outcome).
  const own = Object.fromEntries([...kept].flatMap(([f, x]) => (/data\/sej\/[a-z0-9-]+\.json$/.test(f) ? [[x.id, x]] : [])));
  // Each source is carried once, its spec in d.specs.
  d.sources = Object.fromEntries(Object.entries(own).map(([id, { feature, ...x }]) => [id, x]));
  d.specs = {};
  for (const id of new Set([...d.uses.uses.map((u) => u.subject.id), ...Object.keys(d.sources), 'capability-lifecycle'])) {
    const file = ['api-catalogue-maintenance', 'capability-foundation', 'circuit-maintenance']
      .map((x) => '../' + x + '/data/features/' + id + '.feature')
      .find((p) => fs.existsSync(new URL(p, root)));
    const spec = own[id]?.feature ?? (file && featureOfGherkin(fs.readFileSync(new URL(file, root), 'utf8')).spec);
    if (!spec) continue;
    d.specs[id] = spec;
    if (d.sources[id]) continue;
    const written =
        id === 'capability-lifecycle'
          ? Object.entries(d.lifecycle.selects).map(([k, after]) => ({ at: '/outcomes/' + k + '/when', after }))
          : Object.values(d.runs).flatMap((r) => (r.subject.id === id ? r.work.flatMap((w) => w.sej ?? []) : [])),
      src = written.length && undecidedOf(spec, scaffoldSej(scaffoldOfFeature(spec))).source,
      whole = written.findLast((x) => x.at === '/then/selection')?.after;
    // A capability no run writes SEJ for keeps none here, and nothing is said of where its spec and its SEJ disagree.
    if (!src) continue;
    for (const o of src.outcomes)
      o.when = written.findLast((x) => x.at.endsWith('/' + o.id + '/when'))?.after ?? (whole && spec.outcomes.every((y) => !y.decidedBy) ? { op: 'equals', left: whole, right: { op: 'literal', value: o.id } } : o.when);
    d.sources[id] = src;
  }
  d.paths = Object.fromEntries(
    [
      'designs/capability-foundation/' + d.lifecycle.circuit,
      ...[...d.lifecycle.foundations.flatMap((f) => f.providers), ...d.lifecycle.nested]
        .map((p) => p.circuit)
        .filter(Boolean),
    ].map((p) => [p.split('/').pop().slice(0, -5), p]),
  );
  d.circuits = Object.fromEntries(Object.entries(d.paths).map(([id, p]) => [id, read('../../' + p)]));
  d.engine = group('../circuit-maintenance/data/', ['look', 'surface', 'kinds', 'sej', 'kernels', 'repairs']);
  // Each runtime kernel's language mark, resolved as circuit maintenance resolves it: every circuit stands its kernels over its providers.
  d.engine.art = artOf({ kernels: d.engine.kernels });
  // The repair agent's dock reads circuit maintenance's recipes (repairs.json); each spec rule's short name and glyph from its checks, and
  // how many entries the catalogue index read, for the estate's counts.
  d.engine.repairRules = Object.fromEntries(
    read('../circuit-maintenance/data/checks.json').rules.filter((r) => r.test.spec).map((r) => [r.test.spec, { short: r.short, glyph: d.engine.kinds.kinds[r.kind]?.glyph ?? GL.wand }]),
  );
  d.engine.entries = read('../../' + d.lifecycle.read.index.path).capabilities.length;
  d.languages = { json: read('../coding-agent/data/languages.json').languages.json, gherkin: read('../../src/policy/learning-source.json').languages.gherkin };
  const needs = new Map();
  for (const f of d.lifecycle.foundations)
    for (const x of f.context)
      if (x.kind === 'need') {
        const [design, id] = x.ref.split('#');
        if (!needs.has(design)) needs.set(design, read('../' + design + '/data/needs.json').needs);
        const n = needs.get(design).find((n) => n.id === id);
        if (!n || n.word !== x.word) throw Error(x.ref);
      }
  d.answers = {};
  for (const u of d.uses.uses)
    for (const r of u.runs.map((id) => d.runs[id]))
      if (r.answer) {
        const answer = answerOf(r.answer, u.request);
        if (answer.digest !== r.answer.digest) throw Error('Cited answer changed');
        d.answers[r.id] = answer;
      }
  // A sibling's beat, opened framed: keyed by its whole reference (design/scene#beat), so no two scenes share a key.
  d.frames = {};
  for (const ref of new Set([
    ...d.uses.uses.flatMap((u) => u.plays.opens ?? []),
    ...Object.values(d.runs).flatMap((r) => [
      ...r.stages.map((s) => s.beat),
      ...r.work.map((w) => w.source),
      ...r.work.flatMap((w) => (w.sej ?? []).map((x) => x.source)),
    ]),
  ].filter(Boolean))) {
    const [design, scene, beat] = ref.split(/[/#]/),
      beats = read('../' + design + '/data/scenes/' + scene + '.json').chapters.flatMap((c) => c.beats),
      at = beats.findIndex((b) => b.id === beat) + 1;
    if (!at) throw Error(ref);
    d.frames[ref] = '/designs/' + design + '/prototype.html?scene=' + scene + '&at=' + at + '&play=0&framed=1';
  }
  const validate = validator();
  for (const [name, value] of [
    ...['candidates', 'bindings'].map((n) => [n, read('data/' + n + '.json')]),
    ...['lifecycle', 'uses', 'look', 'surface', 'kinds'].map((n) => [n, d[n]]),
    ...Object.values(d.scenes).map((x) => ['scene', x]),
    ...Object.values(d.runs).map((x) => ['run', x]),
    ...Object.values(d.circuits).map((x) => ['circuit', x]),
  ]) {
    const test = validate(name);
    if (!test(value)) throw Error(name + ' ' + JSON.stringify(test.errors));
  }
  return d;
}
