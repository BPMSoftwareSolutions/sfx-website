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
 * its template's own source, its call step bound to nothing that runs yet. Its beats'
 * edits (`sej`): typing the capability's id creates it with its inputs and examples and no expression; each expression typed or pasted is a
 * step or outcome edit with exactly that text's expression; opening the bind tab of a capability its command calls binds it into the
 * command's call step (the fractal). Every other beat carries none. Each scene is then replayed with circuit maintenance's
 * scripts/from-sej-try.mjs --edits <scene>.
 *
 * The other scenes are replayed through the screens (js/scene.js act, the code the player runs), and each beat that adds a command made
 * from a template kept as SEJ (data/kinds.json templates[].source) carries a `create` of that command's source, filled as the screens fill
 * it (js/model.js newCommandOf, from the editor's own commit); a beat that authors a capability whole through the catalogue (an authored
 * make) carries a `create` of its source; a beat that retires a command read from sfx-api carries its `drop`, the scene starting with
 * the command's source as read (each operation, naming the port it calls, with no expression: nothing is invented). With --move, an authored make's SEJ moves into data/sej too: an invocation step written with no
 * request takes the expression of the step before it that composes it, the example is its trial with each answer worked out as the value
 * the call returns, and the make keeps a reference. A template still kept as a circuit becomes its source: each call step's request is the
 * dispatchRequest its request step composes, each other step its own expression, each outcome its selection, its example the template's
 * trial worked out, drawn in whichever shape of circuit maintenance's data/sej.json derives reproduces its operations (the step names, slots,
 * providers, calls and dispatch), else it is left as it is.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, bundle } from './bundle.mjs';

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
    // Each fixture's expected outcome moves into its example in the source (`expect`), where the fixture run reads it.
    if (d.declaration.sej.source && d.fixtures) {
      const src = read(d.declaration.sej.source);
      d.fixtures.forEach((/** @type {any} */ f, /** @type {number} */ i) => { src.examples[i].expect ??= { outcome: f.outcome }; });
      write(d.declaration.sej.source, src);
      delete d.fixtures;
    }
    if (d.declaration.sej.source) continue;
    write(fileOf(d.id), sources[d.id]);
    const providers = Object.fromEntries(d.declaration.sej.steps.filter((/** @type {any} */ s) => s.provider).map((/** @type {any} */ s) => [s.name, s.provider.kind]));
    d.declaration.given = { contract: d.declaration.given.contract };
    d.declaration.sej = { source: fileOf(d.id), providers };
    d.fixtures = d.fixtures.map((/** @type {any} */ f) => ({ outcome: f.outcome }));
  }
  const { preview } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/sej.js')).href);
  for (const m of C.makes.filter((/** @type {any} */ x) => x.kind === 'authored' && !x.declaration.sej.source)) {
    const st = m.declaration.sej.steps, steps = [];
    for (const [i, x] of st.entries()) {
      const next = st[i + 1];
      if (x.kind === 'transformation' && next?.kind === 'invocation' && !next.expression) {
        const reads = JSON.stringify([...st.filter((/** @type {any} */ y) => y !== x && y !== next), ...m.declaration.sej.outcomes]);
        if (reads.includes(`"path":"${x.name}`)) throw Error(`${m.id}: ${x.name} is read by another step`);
        continue;
      }
      const prev = st[i - 1];
      steps.push({ name: x.name, ...(x.kind === 'invocation' ? { provider: x.calls } : {}), expression: x.expression ?? prev.expression });
    }
    const src = {
      id: m.id,
      given: m.declaration.given.fields.map((/** @type {any} */ f) => ({ name: f.name, type: f.type })),
      steps,
      outcomes: m.declaration.sej.outcomes,
      examples: [{ label: `api-catalogue-maintenance/agent-authoring#authored`, given: m.trial.input, answers: Object.fromEntries(Object.entries(m.trial.answers).map(([k, v]) => [k, preview(v, { input: m.trial.input }).value])) }],
    };
    write(fileOf(m.id), src);
    m.declaration.sej = { source: fileOf(m.id) };
    delete m.trial;
  }
  write(CONSUMER, C);
  const { circuitDocOfSej } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/from-sej.js')).href);
  const { programOfCircuit, worked } = await import(pathToFileURL(path.join(DESIGN, 'js/sej-view.js')).href);
  const K = read('data/kinds.json'), derives = JSON.parse(fs.readFileSync(path.join(ROOT, 'designs/circuit-maintenance/data/sej.json'), 'utf8')).derives;
  let text = fs.readFileSync(at('data/kinds.json'), 'utf8');
  for (const t of K.templates.filter((/** @type {any} */ x) => x.circuit)) {
    const ops = t.circuit.operations, expr = (/** @type {any} */ o) => JSON.parse(o.binding).expression, steps = [];
    for (const [i, o] of ops.entries()) {
      if (o.kind === 'invocation') continue;
      const n = ops[i + 1];
      steps.push(n?.kind === 'invocation' ? { name: n.name, provider: n.calls, expression: expr(o).fields.dispatchRequest } : { name: o.name, expression: expr(o) });
    }
    const R = worked(programOfCircuit(t.circuit), t.trial.input, t.trial.answers);
    const base = { id: t.circuit.id, intent: t.circuit.words.intent, given: t.circuit.given.fields.map((/** @type {any} */ f) => ({ name: f.name, type: f.type })), steps, outcomes: t.circuit.then.variants.map((/** @type {any} */ v) => ({ id: v.id, classification: v.classification, when: v.when.expression })), examples: [{ label: 'An example declaration', given: t.trial.input, answers: Object.fromEntries(Object.keys(t.trial.answers).map((k) => [k, R.held[k]])) }] };
    const key = (/** @type {any} */ c) => JSON.stringify(c.operations.map((/** @type {any} */ o) => [o.name, o.slot, o.provider, o.dispatch]));
    const shape = Object.keys(derives.shapes ?? {}).find((sh) => key(circuitDocOfSej({ ...base, shape: sh }, { derives })) === key(t.circuit));
    if (!shape) { console.log(`template ${t.id}: no shape reproduces its circuit, left as it is`); continue; }
    const src = { id: base.id, shape, ...base };
    const i = text.indexOf('"circuit": {', text.indexOf(`"id": "${t.id}"`)), j = text.indexOf('      "trial": {', i);
    text = text.slice(0, i) + '"source": ' + JSON.stringify(src, null, 2).replace(/\n/g, '\n      ') + ',\n' + text.slice(j);
    console.log(`template ${t.id}: its source, shape ${shape}`);
  }
  if (!dry) fs.writeFileSync(at('data/kinds.json'), text);
  // Each feature spec (data/features) in its canonical Gherkin, and on the source of the capability it specifies: the inputs' schemas its
  // source keeps, and in step with its SEJ (featureOfSource), as the editor's edits leave it; its purpose is the source's intent.
  const FS = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/feature.js')).href);
  for (const f of fs.readdirSync(at('data/features')).filter((x) => x.endsWith('.feature'))) {
    const spec = FS.featureOfGherkin(fs.readFileSync(at(`data/features/${f}`), 'utf8')).spec;
    if (!dry) fs.writeFileSync(at(`data/features/${f}`), FS.gherkinOf(spec));
    const d = [...C.declarations, ...C.makes].find((/** @type {any} */ x) => x.id === spec.id && x.declaration?.sej?.source);
    if (!d) continue;
    const src = read(d.declaration.sej.source), schema = new Map(src.given.map((/** @type {any} */ g) => [g.name, g.schema]));
    let next = { ...spec, input: { ...spec.input, fields: spec.input.fields.map((/** @type {any} */ x) => ({ ...x, ...(schema.get(x.name) ? { schema: schema.get(x.name) } : {}) })) } }, was = '';
    while (JSON.stringify(next) !== was) { was = JSON.stringify(next); next = FS.featureOfSource(next, src); }
    write(d.declaration.sej.source, { id: src.id, intent: spec.purpose.slice(0, 300), ...src, feature: next });
  }
}

/** The command a declaration is bound into, as its source: its template's own (or, for a template kept only as a circuit, scaffolded from the command's first fixture), its call step bound to nothing yet. @param {any} d */
function commandSource(d) {
  const make = C.makes.find((/** @type {any} */ m) => m.id === d.command), takes = Object.keys(make.fixtures[0].input);
  // A command made from a template kept as SEJ: its own source as the screens wrote it, its call step not yet bound to what it calls.
  const T = read('data/kinds.json').templates.find((/** @type {any} */ t) => t.id === make.template);
  {
    const own = JSON.parse(JSON.stringify(T.source).replaceAll('{id}', make.id).replaceAll('{target}', make.target));
    delete own.steps.find((/** @type {any} */ x) => x.name === d.bind.step).provider;
    return own;
  }
  throw Error(`${make.id}: its template keeps no source`);
}

// The declare scenes: each edit is what the editor writes (js/declare.js worldOf, writingsOf, textOf), matched to what the beat types or pastes.
const D = bundle();
const { editsOf, writingsOf, textOf, writingOf } = await import(pathToFileURL(path.join(DESIGN, 'js/declare.js')).href);
const decs = Object.values(D.consumers).flatMap((/** @type {any} */ c) => c.declarations ?? []);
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
        cur = decs.find((/** @type {any} */ d) => d.id === a.text);
        if (!cur) throw Error(`${f} ${b.id}: no declaration ${a.text}`);
        edits.push(...editsOf(D.flow, cur, 0).map((e) => ({ ...e, note: 'Naming it creates the capability with its inputs and the fixtures it comes with, and no expression yet.' })));
        if (cur.bind && !world[cur.command]) world[cur.command] = commandSource(cur);
      } else if (D.flow.writings.some((/** @type {any} */ w) => (a.paste ?? a.type) === 'input:' + (w.field ?? D.flow.expression.field))) {
        // What is typed or pasted is the next writing of the capability open (a spec opens its own): the edits it adds are the editor's.
        const at = (/** @type {any} */ d) => writingsOf(D.flow, d).findIndex((/** @type {any} */ x) => textOf(D.flow, x) === a.text);
        if (!cur || at(cur) < 0) cur = decs.find((/** @type {any} */ d) => at(d) >= 0) ?? cur;
        const j = cur ? at(cur) : -1;
        if (j < 0) throw Error(`${f} ${b.id}: the text typed or pasted is nothing ${cur?.id} is written with`);
        edits.push(...editsOf(D.flow, cur, j + 1).slice(editsOf(D.flow, cur, j).length));
        if (cur.bind && !world[cur.command]) world[cur.command] = commandSource(cur);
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

// The other scenes: each beat that adds a command written as SEJ, or authors a capability whole, carries the create of its source.
const { beatsOf, act, startOf } = await import(pathToFileURL(path.join(DESIGN, 'js/scene.js')).href);
const { commitOf } = await import(pathToFileURL(path.join(DESIGN, 'js/lens.js')).href);
const { newCommandOf } = await import(pathToFileURL(path.join(DESIGN, 'js/model.js')).href);
const makes = Object.values(D.consumers).flatMap((/** @type {any} */ c) => c.makes);
const more = [];
for (const f of fs.readdirSync(at('data/scenes')).filter((x) => !x.startsWith('declare-'))) {
  const p = `data/scenes/${f}`, scene = read(p), beats = scene.chapters.flatMap((/** @type {any} */ c) => c.beats);
  let S = startOf(D, scene), n = 0;
  const world = /** @type {Record<string, any>} */ ({});
  for (const b of beats) {
    delete b.sej;
    const edits = [];
    for (const a of b.do) {
      const m = S.editor?.make ? makes.find((/** @type {any} */ x) => x.id === S.editor.make) : null;
      if (a.click === 'ok' && (S.editor?.id === 'new' || m?.kind === 'command')) {
        const r = commitOf(S, D), src = r.add ? newCommandOf(D, r.add).source : null;
        if (src) edits.push({ source: src.id, create: src, note: 'Adding the command writes its source from its template, and its circuit is what that source creates.' });
      }
      // Retiring a command read from sfx-api: its source is its operations as read, each naming the port it calls and holding no expression.
      if (a.click === 'ok' && S.editor?.id === 'retire' && D.circuits[S.editor.key]) {
        const c = D.circuits[S.editor.key];
        world[c.id] = { id: c.id, given: c.given.fields.map((/** @type {any} */ x) => ({ name: x.name, type: x.type })), steps: c.operations.map((/** @type {any} */ o) => ({ name: o.name, provider: o.provider })), outcomes: [], ...(D.features[c.id] ? { feature: D.features[c.id] } : {}) };
        edits.push({ source: c.id, drop: true, note: 'Retired: the command leaves the catalogue, and every step it held goes with it, and so does its feature spec.' });
      }
      if (a.click === 'ok' && m?.kind === 'authored' && m.source) edits.push({ source: m.id, create: m.source, note: 'Authored whole through the catalogue: every expression is written at once.' });
      S = act(S, a, D);
    }
    if (edits.length) { b.sej = edits; n += 1; }
  }
  const { $schema, id, short, title, about, covers, start, chapters, sejWorld: _was, ...rest } = scene;
  if (n || _was) write(p, { $schema, id, short, title, about, covers, start, ...(n ? { sejWorld: world } : {}), chapters, ...rest });
  more.push(`${f}: ${n} of ${beats.length} beats carry edits`);
}
console.log(more.join('\n'));
