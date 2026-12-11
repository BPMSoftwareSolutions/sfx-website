// The Lifecycle view's data, assembled and held to its contracts: data() is what the page reads as lifecycle.json, validator()
// compiles this design's contracts with the sibling contracts they reference. Served by scripts/serve.mjs; checked by scripts/check.mjs.
import { answerOf } from './answer.mjs';
import fs from 'node:fs';
import length from 'ajv/dist/runtime/ucs2length.js';
import Ajv from 'ajv/dist/2020.js';
import standalone from 'ajv/dist/standalone/index.js';
const root = new URL('../', import.meta.url);
export const read = (p) => JSON.parse(fs.readFileSync(new URL(p, root)));
export function validator() {
  const a = new Ajv({ strict: false, allErrors: true, code: { source: true, esm: true } });
  a.addFormat('date-time', /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/);
  for (const [dir, names] of [
    ['../circuit-maintenance', 'circuit run scene'],
    ['../api-catalogue-maintenance', 'story'],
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
  const u = d.uses.uses[0];
  d.scene = read('data/scenes/' + u.plays.scene + '.json');
  d.runs = group('data/runs/', u.runs);
  d.paths = Object.fromEntries(
    [
      'designs/capability-foundation/' + d.lifecycle.circuit,
      ...[...d.lifecycle.foundations.flatMap((f) => f.providers), ...d.lifecycle.nested]
        .map((p) => p.circuit)
        .filter(Boolean),
    ].map((p) => [p.split('/').pop().slice(0, -5), p]),
  );
  d.circuits = Object.fromEntries(Object.entries(d.paths).map(([id, p]) => [id, read('../../' + p)]));
  d.engine = group('../circuit-maintenance/data/', ['look', 'surface', 'kinds']);
  d.languages = { json: read('../coding-agent/data/languages.json').languages.json };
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
  for (const r of Object.values(d.runs))
    if (r.answer) {
      const answer = answerOf(r.answer, u.request);
      if (answer.digest !== r.answer.digest) throw Error('Cited answer changed');
      d.answers[r.id] = answer;
    }
  d.frames = {};
  for (const ref of [
    ...u.plays.opens,
    ...Object.values(d.runs).flatMap((r) => r.stages.map((s) => s.beat).filter(Boolean)),
  ]) {
    const [design, scene, beat] = ref.split(/[/#]/),
      beats = read('../' + design + '/data/scenes/' + scene + '.json').chapters.flatMap((c) => c.beats),
      at = beats.findIndex((b) => b.id === beat) + 1;
    if (!at) throw Error(ref);
    d.frames[beat] = '/designs/' + design + '/prototype.html?scene=' + scene + '&at=' + at + '&play=0&framed=1';
  }
  const validate = validator();
  for (const [name, value] of [
    ...['candidates', 'bindings'].map((n) => [n, read('data/' + n + '.json')]),
    ...['lifecycle', 'uses', 'scene', 'look', 'surface', 'kinds'].map((n) => [n, d[n]]),
    ...Object.values(d.runs).map((x) => ['run', x]),
    ...Object.values(d.circuits).map((x) => ['circuit', x]),
  ]) {
    const test = validate(name);
    if (!test(value)) throw Error(name + ' ' + JSON.stringify(test.errors));
  }
  return d;
}
