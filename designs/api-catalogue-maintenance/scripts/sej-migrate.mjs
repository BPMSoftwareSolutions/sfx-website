// @ts-check
/**
 * Puts the design's capabilities and scenes on the shared SEJ foundation (circuit maintenance's contracts/sej-source and sej-edit), from
 * this design's own data, inventing nothing:
 *
 *   node designs/api-catalogue-maintenance/scripts/sej-migrate.mjs            writes every declare scene's start world and beat edits
 *   node designs/api-catalogue-maintenance/scripts/sej-migrate.mjs --move     also moves each declaration's SEJ into data/sej/<id>.json
 *                                                                             (its inputs, steps, outcomes and examples) and leaves a reference
 *   node designs/api-catalogue-maintenance/scripts/sej-migrate.mjs --dry      prints what it would write
 *
 * A declaration's source: its given fields (name, type, schema), each step with the id of the provider it calls and its expression, each
 * outcome's selection, and an example for each fixture (its input, each call's answer as the value the fixture's literal keeps, labelled by
 * the beat it comes from). A scene's start world (`sejWorld`): the source of each command a declaration of the scene is bound into,
 * scaffolded (circuit maintenance's scaffoldSej) from the command's first fixture, its call step bound to nothing that runs yet. Its beats'
 * edits (`sej`): typing the capability's id creates it with its inputs and examples and no expression; each expression typed or pasted is a
 * step or outcome edit with exactly that text's expression; opening the bind tab of a capability its command calls binds it into the
 * command's call step (the fractal). Every other beat carries none. Each scene is then replayed with circuit maintenance's
 * scripts/from-sej-try.mjs --edits <scene>.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT } from './bundle.mjs';

const { scaffoldSej } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/from-sej.js')).href);
const dry = process.argv.includes('--dry'), move = process.argv.includes('--move');
const at = (/** @type {string} */ p) => path.join(DESIGN, p);
const read = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(at(p), 'utf8'));
const write = (/** @type {string} */ p, /** @type {any} */ v) => { if (dry) console.log('would write', p); else fs.writeFileSync(at(p), JSON.stringify(v, null, 2) + '\n'); };
const CONSUMER = 'data/consumers/coding-agent.json';
const C = read(CONSUMER);
const lit = (/** @type {any} */ x) => (x && x.op === 'literal' ? x.value : x);
const fileOf = (/** @type {string} */ id) => `data/sej/${id}.json`;

/** A declaration's source: read where it is kept, or built from the declaration that still holds its SEJ. @param {any} d */
function sourceOf(d) {
  if (d.declaration.sej.source) return read(d.declaration.sej.source);
  return {
    id: d.id,
    given: d.declaration.given.fields.map((/** @type {any} */ f) => ({ name: f.name, type: f.type, ...(f.schema ? { schema: f.schema } : {}) })),
    steps: d.declaration.sej.steps.map((/** @type {any} */ s) => ({ name: s.name, ...(s.provider ? { provider: s.provider.id } : {}), expression: s.expression })),
    outcomes: d.declaration.sej.outcomes.map((/** @type {any} */ o) => ({ id: o.id, classification: o.classification, when: o.when })),
    examples: d.fixtures.map((/** @type {any} */ f) => ({ label: f.from, given: f.input, answers: Object.fromEntries(Object.entries(f.answers ?? {}).map(([k, v]) => [k, lit(v)])) })),
  };
}
const sources = Object.fromEntries(C.declarations.map((/** @type {any} */ d) => [d.id, sourceOf(d)]));

// The SEJ moves into its source, and the declaration keeps a reference: the source file, and the kind of provider each call step binds.
if (move) {
  if (!dry) fs.mkdirSync(at('data/sej'), { recursive: true });
  for (const d of C.declarations) {
    if (d.declaration.sej.source) continue;
    write(fileOf(d.id), sources[d.id]);
    const providers = Object.fromEntries(d.declaration.sej.steps.filter((/** @type {any} */ s) => s.provider).map((/** @type {any} */ s) => [s.name, s.provider.kind]));
    d.declaration.given = { contract: d.declaration.given.contract };
    d.declaration.sej = { source: fileOf(d.id), providers };
    d.fixtures = d.fixtures.map((/** @type {any} */ f) => ({ outcome: f.outcome }));
  }
  write(CONSUMER, C);
}

/** The command a declaration is bound into, as its source: scaffolded from the command's first fixture, its call step bound to nothing yet. @param {any} d */
function commandSource(d) {
  const make = C.makes.find((/** @type {any} */ m) => m.id === d.command), takes = Object.keys(make.fixtures[0].input);
  const s = scaffoldSej({ id: make.id, given: takes.map((name) => ({ name })), calls: [{ name: d.bind.step, provider: 'unbound', takes }], outcomes: [{ id: d.run.outcome, step: d.bind.step, path: 'outcome', is: d.fixtures[d.run.use].outcome, classification: 'success' }] });
  delete s.open;
  delete s.steps[0].provider;
  return s;
}

/** The text a person types or pastes for an edit, as data/flow.json `written` reads it. */
const F = read('data/flow.json');
const textOf = (/** @type {any} */ e) => {
  const as = e.step ? 'step' : 'outcome', x = e.step ?? e.outcome;
  const get = (/** @type {any} */ o, /** @type {string} */ p) => p.split('.').reduce((v, k) => v?.[k], o);
  return JSON.stringify(Object.fromEntries(Object.entries(F.written[as]).map(([k, p]) => [k, get(x, /** @type {string} */ (p))]).filter(([, v]) => v !== undefined)), null, F.expression.indent);
};

const stats = [];
for (const f of fs.readdirSync(at('data/scenes')).filter((x) => x.startsWith('declare-'))) {
  const p = `data/scenes/${f}`, scene = read(p), beats = scene.chapters.flatMap((/** @type {any} */ c) => c.beats);
  /** @type {any} */
  let cur = null;
  const world = /** @type {Record<string, any>} */ ({});
  for (const b of beats) {
    delete b.sej;
    /** @type {any[]} */
    const edits = [];
    for (const a of b.do) {
      if (a.type === 'input:cap') {
        cur = C.declarations.find((/** @type {any} */ d) => d.id === a.text);
        if (!cur) throw Error(`${f} ${b.id}: no declaration ${a.text}`);
        const s = sources[cur.id];
        edits.push({ source: cur.id, create: { ...s, steps: [], outcomes: [] }, note: 'Naming it creates the capability with its inputs and examples, and no expression yet.' });
        if (cur.bind && !world[cur.command]) world[cur.command] = commandSource(cur);
      } else if ((a.paste ?? a.type) === 'input:expr') {
        const got = JSON.parse(a.text), s = sources[cur.id];
        const e = got.outcome ? { source: cur.id, outcome: s.outcomes.find((/** @type {any} */ o) => o.id === got.outcome) } : { source: cur.id, step: s.steps.find((/** @type {any} */ x) => x.name === got.name) };
        if (!(e.step ?? e.outcome)) throw Error(`${f} ${b.id}: ${cur.id} has no ${got.outcome ?? got.name}`);
        if (textOf(e) !== a.text) throw Error(`${f} ${b.id}: the text typed or pasted is not its edit's expression`);
        edits.push(e);
      } else if (a.click === 'decl:tab:bind' && cur?.bind) {
        edits.push({ source: cur.command, bind: { step: cur.bind.step, provider: cur.id }, note: 'The capability arrives in the command’s call slot through its own request port.' });
      }
    }
    if (edits.length) b.sej = edits;
  }
  const { $schema, id, short, title, about, covers, start, chapters, sejWorld: _was, ...rest } = scene;
  write(p, { $schema, id, short, title, about, covers, start, sejWorld: world, chapters, ...rest });
  stats.push(`${f}: ${beats.filter((/** @type {any} */ b) => b.sej).length} of ${beats.length} beats carry edits`);
}
console.log(stats.join('\n'));
