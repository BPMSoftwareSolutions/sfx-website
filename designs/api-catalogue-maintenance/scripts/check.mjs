// @ts-check
/**
 * Everything the API catalogue maintenance design holds, checked in seconds with no browser. Prints one line per check and exits 1 on any
 * finding.
 *
 *   node designs/api-catalogue-maintenance/scripts/check.mjs [--api <sfx-api folder>]
 *
 * What it holds:
 *   - the draft contracts compile, each under its own $id (a circuit's is the circuit maintenance design's, by reference), and every data file
 *     holds the contract its $schema names; a new command's circuit, filled from the template, holds the circuit contract too;
 *   - every glyph the data or the code names is one of the app's sprite (src/views/workbench/icons.js), and every picture it names by asset id
 *     (an `art`) is in one of the infographic layer's catalogs (kinds.json art.catalogs), with its file;
 *   - every reference resolves: each command and each of the catalogue's own circuits has its circuit, each circuit's steps name its slots and
 *     providers, a rollback returns to a generation the record holds, a check's repair is an editor an action opens, the story's scenes,
 *     screens and parts name beats the scenes hold, and no scene has two beats of one id;
 *   - every scene plays: each beat replayed from the start (js/scene.js, the code the player runs), each click, hover and field held to the
 *     screen the state before it draws (a target that is not drawn, or is disabled, is a finding), and every screen drawn with no undefined,
 *     NaN, [object or a counted word left unfilled ({n|change|changes}; a route's {name} is sfx-api's own path syntax, so a bare brace is no
 *     finding here);
 *   - the scenes end where they say: the catalogue scene's candidate activates verified (every command compiles, every fixture ends as it
 *     expects) and its rollback puts the pointer back on the record's active generation; the retire scene's activated catalogue no longer names
 *     the retired command, and its last change set cannot be published while a refusing finding stands; the sql scene's change runs with F5, its
 *     rollback puts the object's original digest back, its new object stands created, the object changed outside the record is recorded and
 *     its drift clears, and the record holds its four changes; the ssms scene's Execute is the square that cancels while its query runs, and
 *     cancelling stops it with its need, Shift selects five whole rows, Copy with Headers copies them under their header, the CSV is the whole
 *     grid, Results to Text prints as text, Reset Window Layout puts the layout back and Script as Execute opens its EXEC; the engineering scene's file is applied from its plan, its credential is stored
 *     as the next version, and after a release the revision before is served again; the scale scene applies every change it stages from its
 *     own plan, ends with no finding standing and stage 4's exit holding, and its load test at the proposed cost needs fewer Pods at 10K users
 *     than at today's;
 *   - every consumer (data/consumers) holds its contract and resolves: each of its needs (its own and those it shares with circuit maintenance) has
 *     exactly one make, each beat a need is seen at is one of the consumer's scenes, each catalogue capability's target is an estate capability or one the
 *     catalogue needs, each fixture's outcome is one of its template's, each file a fixture reads matches its sha256, each foundation names a
 *     contract, each SQL make creates the objects it says, and an authored make comes after makes that exist;
 *   - a scene that makes a consumer's needs ends with them served: its commands active with their fixtures, its foundations in the active
 *     generation, its stores installed, its authored capability stored, nothing left staged, more use cases ready than it started with, and the
 *     last scene of a chain (a scene starts where another ends, start.after) has every use case ready;
 *   - every capability's SEJ is kept once, in its source (data/sej, circuit maintenance's sej-source contract), and every beat of every scene
 *     that builds or updates a circuit (data/flow.json builds) carries its SEJ edits (sej-edit): they apply to the world the scene has at that
 *     beat (its sejWorld with every earlier beat's edits), each changes something, the shared strip (js/sej-strip.js) draws what it did under
 *     the beat's work, what the beat types or pastes is exactly its edits' expressions, the circuit the editor draws is circuitDocOfSej of the
 *     scene's own world at that beat, and a declare scene's edits end at each capability's source with it bound into its catalogue capability's call step;
 *   - data/catalogue.json and data/circuits are what scripts/read.mjs reads from sfx-api now (read.mjs --check), and data/platform.json is what
 *     scripts/platform-read.mjs reads (platform-read.mjs --check).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { DESIGN, ROOT, artNamed, bundle } from './bundle.mjs';
import { holdIntegration, integrationHolds } from '../../../docs/integration/scripts/coverage.mjs';
import { glyphCheck } from '../../circuit-maintenance/scripts/glyph-check.mjs';

const { iconNames } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
const { beatsOf, act, targetIn, startOf, worldAt, stripAt } = await import(pathToFileURL(path.join(DESIGN, 'js/scene.js')).href);
const { consumerOf, caseFacts, statusOf } = await import(pathToFileURL(path.join(DESIGN, 'js/consumer.js')).href);
const { initial, view } = await import(pathToFileURL(path.join(DESIGN, 'js/app.js')).href);
const { activeOf, commandOf, findingsOf, genOf, newCommandOf, operationWord, verifyOf } = await import(pathToFileURL(path.join(DESIGN, 'js/model.js')).href);
const { objectOf, fileOf, revisionsOf, sourceOf } = await import(pathToFileURL(path.join(DESIGN, 'js/engineering.js')).href);
const { secretsOf } = await import(pathToFileURL(path.join(DESIGN, 'js/vault.js')).href);
const { tabOf, scriptOf, spanOf, uiOf } = await import(pathToFileURL(path.join(DESIGN, 'js/sql.js')).href);
const { findingsAll, stageMet } = await import(pathToFileURL(path.join(DESIGN, 'js/gcp.js')).href);
const { estimateOf } = await import(pathToFileURL(path.join(DESIGN, 'js/bill.js')).href);
const PB = await import(pathToFileURL(path.join(DESIGN, 'js/publishing.js')).href);
const { costOf, publishingLensOf } = await import(pathToFileURL(path.join(DESIGN, 'js/publishing-draw.js')).href);
const RD = await import(pathToFileURL(path.join(DESIGN, 'js/readiness.js')).href);

let failed = 0;
/** @param {string} what @param {string[]} findings */
function report(what, findings) {
  if (findings.length) { failed += 1; console.log(`✗ ${what}`); for (const f of findings.slice(0, 20)) console.log(`    ${f}`); if (findings.length > 20) console.log(`    … and ${findings.length - 20} more`); }
  else console.log(`✓ ${what}`);
}
const rel = (/** @type {string} */ p) => path.relative(ROOT, p).replace(/\\/g, '/');

// ------------------------------------------------------------------ contracts
const ajv = new Ajv2020({ allErrors: true, strict: false });
ajv.addFormat('date-time', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/);
const ENGINE = path.join(ROOT, 'designs/circuit-maintenance');
for (const c of ['circuit', 'feature-spec', 'sej-source', 'sej-edit', 'panels', 'glyphs', 'glyph-forms']) ajv.addSchema(JSON.parse(fs.readFileSync(path.join(ENGINE, `contracts/${c}.draft.schema.json`), 'utf8')));
const CONTRACTS = path.join(DESIGN, 'contracts');
/** @type {Map<string, any>} */
const validators = new Map();
{
  const found = [];
  for (const f of fs.readdirSync(CONTRACTS).filter((x) => x.endsWith('.draft.schema.json'))) {
    const s = JSON.parse(fs.readFileSync(path.join(CONTRACTS, f), 'utf8'));
    const n = f.replace('.draft.schema.json', '');
    if (s.$id !== `https://www.sidefx.io/designs/api-catalogue-maintenance/${n}.draft.json`) found.push(`${f}: $id is ${s.$id}`);
    try { validators.set(path.join(CONTRACTS, f), ajv.compile(s)); } catch (e) { found.push(`${f}: ${/** @type {Error} */ (e).message}`); }
  }
  report(`the ${validators.size} draft contracts compile under their own $id`, found);
  // Circuit maintenance's glyph contracts, which data/glyphs.json and data/glyph-forms.json name.
  for (const c of ['glyphs', 'glyph-forms']) validators.set(path.join(ENGINE, `contracts/${c}.draft.schema.json`), ajv.getSchema(`https://www.sidefx.io/designs/circuit-maintenance/${c}.draft.json`));
}
{
  const found = [];
  const files = ['data', 'data/circuits', 'data/scenes', 'data/consumers', 'data/sources/estate', 'data/sources/identity', 'data/readiness'].flatMap((d) => fs.readdirSync(path.join(DESIGN, d)).filter((f) => f.endsWith('.json')).map((f) => path.join(DESIGN, d, f)));
  for (const file of files) {
    const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!doc.$schema) { found.push(`${rel(file)}: names no $schema`); continue; }
    const v = validators.get(path.resolve(path.dirname(file), doc.$schema));
    if (!v) { found.push(`${rel(file)}: its $schema ${doc.$schema} is not a contract here`); continue; }
    if (!v(doc)) for (const e of v.errors ?? []) found.push(`${rel(file)}${e.instancePath}: ${e.message}`);
  }
  report(`every one of the ${files.length} data files holds its contract`, found);
}
{
  // Every capability's SEJ is kept once, in its source (data/sej), under circuit maintenance's sej-source contract.
  const found = [], v = /** @type {any} */ (ajv.getSchema('https://www.sidefx.io/designs/circuit-maintenance/sej-source.draft.json'));
  const files = fs.readdirSync(path.join(DESIGN, 'data/sej')).filter((f) => f.endsWith('.json'));
  for (const f of files) { const doc = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/sej', f), 'utf8')); if (doc.id !== f.slice(0, -5)) found.push(`data/sej/${f}: holds ${doc.id}`); if (!v(doc)) for (const e of v.errors ?? []) found.push(`data/sej/${f}${e.instancePath}: ${e.message}`); }
  // And every fixture of every source holds, run virtually (circuit maintenance's fixtureRunOf): each request and mocked answer held to its provider's contract, and the run ending as it expects.
  const { fixtureRunOf } = await import(pathToFileURL(path.join(ENGINE, 'js/from-sej.js')).href);
  const KERNELS = JSON.parse(fs.readFileSync(path.join(ENGINE, 'data/kernels.json'), 'utf8'));
  for (const f of files) { const doc = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/sej', f), 'utf8')); for (const ex of doc.examples ?? []) { const r = fixtureRunOf(doc, ex, { kernels: KERNELS }); if (!r.kernel || r.steps.some((/** @type {any} */ x) => x.kind === 'call' && !x.skipped && !x.resolution)) found.push(`data/sej/${f}: its fixture ${ex.label} runs through no kernel, or a call resolved by none`); if (!r.holds) found.push(`data/sej/${f}: its fixture ${ex.label} ends ${r.outcome ?? JSON.stringify(r.caught)}, not as it expects`); } }
  report(`every one of the ${files.length} SEJ sources holds circuit maintenance's sej-source contract, and every fixture it keeps holds when run through a kernel with its providers mocked, the run naming its kernel and every call its resolution`, found);
  // Every feature spec (data/features) holds feature-spec and is its own canonical Gherkin, and a source that carries one carries that spec.
  const FS = await import(pathToFileURL(path.join(ENGINE, 'js/feature.js')).href), vf = /** @type {any} */ (ajv.getSchema('https://www.sidefx.io/designs/circuit-maintenance/feature-spec.draft.json')), bad = [];
  const feats = fs.readdirSync(path.join(DESIGN, 'data/features')).filter((f) => f.endsWith('.feature'));
  for (const f of feats) {
    const text = fs.readFileSync(path.join(DESIGN, 'data/features', f), 'utf8'), r = FS.featureOfGherkin(text);
    if (!r.spec) { bad.push(`data/features/${f}: line ${r.line} can't be read: ${r.refused}`); continue; }
    if (!vf(r.spec)) for (const e of vf.errors ?? []) bad.push(`data/features/${f}${e.instancePath}: ${e.message}`);
    if (FS.gherkinOf(r.spec) !== text) bad.push(`data/features/${f} is not the Gherkin its spec reads back as`);
    for (const g of files) { const doc = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/sej', g), 'utf8')); if (doc.feature?.id === r.spec.id && FS.gherkinOf(doc.feature) !== text) bad.push(`data/sej/${g} carries a spec other than data/features/${f}`); }
  }
  report(`every one of the ${feats.length} feature specs holds feature-spec, reads back as its own Gherkin, and is the spec its capability's source carries`, bad);
}

const D = bundle();
const K = D.kinds;
{
  const found = [];
  const v = validators.get(path.join(CONTRACTS, 'circuit.draft.schema.json'));
  for (const t of K.templates) {
    const { circuit } = newCommandOf(D, { template: t.id, id: 'a-new-command', target: D.estate[0], domain: Object.keys(K.domains)[0], method: K.methods[0], path: '/a/new/command', callers: ['user'] });
    if (!v(circuit)) for (const e of v.errors ?? []) found.push(`template ${t.id}${e.instancePath}: ${e.message}`);
    const vs = /** @type {any} */ (ajv.getSchema('https://www.sidefx.io/designs/circuit-maintenance/sej-source.draft.json'));
    const { source } = newCommandOf(D, { template: t.id, id: 'a-new-command', target: D.estate[0], domain: Object.keys(K.domains)[0], method: K.methods[0], path: '/a/new/command', callers: ['user'] });
    if (!vs(source)) for (const e of vs.errors ?? []) found.push(`template ${t.id}'s source${e.instancePath}: ${e.message}`);
  }
  report(`a new capability's circuit, from each of the ${K.templates.length} templates, holds the circuit contract, and its source holds the sej-source contract once filled`, found);
}

// ------------------------------------------------------------------ glyphs
{
  const found = [];
  const known = new Set(iconNames);
  /** @param {any} v @param {string} at */
  const walk = (v, at) => {
    if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${at}[${i}]`));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'glyph' && typeof x === 'string' && !known.has(x)) found.push(`${at}.glyph: ${x}`); walk(x, `${at}.${k}`); }
  };
  for (const n of ['kinds', 'checks', 'surface', 'story', 'scale', 'consumers']) walk(D[n], n);
  // The code names roles of data/glyphs.json, never glyphs (circuit maintenance's glyph guard).
  found.push(...await glyphCheck(DESIGN));
  report('every glyph named is one of the app\'s sprite, and the code names a role of data/glyphs.json, never a glyph', found);
}

// ------------------------------------------------------------------ pictures
{
  const found = [];
  const named = artNamed(D);
  for (const id of named) {
    const A = D.art[id];
    if (!A) found.push(`${id}: in none of the infographic layer's catalogs`);
    else if (!fs.existsSync(path.join(ROOT, A.url.replace(/^\//, '')))) found.push(`${id}: no file at ${A.url}`);
  }
  report(`every one of the ${named.size} pictures named is retained, with its file`, found);
}

// ------------------------------------------------------------------ the bill
{
  // Every line's tier, price and setting is one the data has; every stage sets settings to choices they have; a cited doc exists.
  const found = [];
  const Sc = D.scale, B = Sc.bill, tier = (/** @type {string} */ id) => Sc.tiers.find((/** @type {any} */ t) => t.id === id);
  const setting = (/** @type {string} */ t, /** @type {string} */ s) => tier(t)?.settings.find((/** @type {any} */ x) => x.id === s);
  /** @param {any} c @param {string} where */
  const cond = (c, where) => { if (c.all || c.any) (c.all ?? c.any).forEach((/** @type {any} */ x) => cond(x, where)); else if (c.not) cond(c.not, where); else if (c.tier && !setting(c.tier, c.setting)) found.push(`${where}: no setting ${c.tier}.${c.setting}`); };
  for (const l of B.lines) {
    if (!tier(l.tier)) { found.push(`line ${l.id}: no tier ${l.tier}`); continue; }
    if (l.when) cond(l.when, `line ${l.id}`);
    for (const x of l.terms) {
      for (const p of typeof x.price === 'string' ? [x.price] : Object.values(x.price.prices)) if (!B.prices[/** @type {string} */ (p)]) found.push(`line ${l.id}: no price ${p}`);
      for (const s of [x.setting, x.double?.setting, typeof x.price === 'object' ? x.price.setting : null].filter(Boolean)) if (!setting(l.tier, s)) found.push(`line ${l.id}: no setting ${l.tier}.${s}`);
      if (x.when) cond(x.when, `line ${l.id}`);
      for (const b of x.by ?? []) cond(b.when, `line ${l.id}`);
    }
  }
  for (const st of Sc.stages) for (const [t, set] of Object.entries(st.set ?? {})) for (const [s, v] of Object.entries(/** @type {any} */ (set))) {
    const x = setting(t, s);
    if (!x) found.push(`stage ${st.n}: no setting ${t}.${s}`);
    else if (!x.choices.some((/** @type {any} */ c) => c.value === v)) found.push(`stage ${st.n}: ${t}.${s} has no choice ${JSON.stringify(v)}`);
  }
  for (const st of Sc.stages) if (st.cost && !Sc.load.costs.some((/** @type {any} */ c) => c.id === st.cost)) found.push(`stage ${st.n}: no cost of a request ${st.cost}`);
  const docs = path.resolve(ROOT, '..', 'sfx-api', 'docs', 'scale');
  const cited = new Set([...Object.values(B.prices).map((/** @type {any} */ p) => p.from), ...B.commitments.map((/** @type {any} */ c) => c.from), ...B.lines.flatMap((/** @type {any} */ l) => l.terms.flatMap((/** @type {any} */ x) => (x.by ?? []).map((/** @type {any} */ b) => b.from)))].filter(Boolean));
  if (fs.existsSync(docs)) for (const c of cited) { const [file, anchor] = String(c).split('#'); const md = path.join(docs, file); if (!fs.existsSync(md)) found.push(`${c}: no ${file} in sfx-api's docs/scale`); else if (!fs.readFileSync(md, 'utf8').split('\n').some((h) => /^#+ /.test(h) && h.replace(/^#+ /, '').toLowerCase().replace(/[^a-z0-9 -]/g, '').trim().replace(/ /g, '-') === anchor)) found.push(`${c}: ${file} has no heading ${anchor}`); }
  report(`the bill: its ${B.lines.length} lines, ${Object.keys(B.prices).length} prices and the stages' settings name what the data holds, and every price it cites is a heading of sfx-api's docs`, found);
}

// ------------------------------------------------------------------ references
{
  const found = [];
  const C = D.catalogue, caps = D.circuits;
  for (const c of C.commands) if (!caps[c.id]) found.push(`capability ${c.id}: no circuit`);
  for (const id of Object.values(C.circuits)) if (!caps[id]) found.push(`the catalogue's circuit ${id}: no circuit`);
  for (const id of Object.keys(caps)) if (!C.commands.some((/** @type {any} */ c) => c.id === id) && !Object.values(C.circuits).includes(id)) found.push(`circuit ${id}: neither a command nor one of the catalogue's circuits`);
  for (const c of Object.values(caps)) for (const o of c.operations) {
    if (o.slot && !c.slots.some((/** @type {any} */ s) => s.id === o.slot)) found.push(`${c.id}: step ${o.name} calls through no slot ${o.slot}`);
    for (const p of [o.provider, o.calls]) if (p && !c.providers.some((/** @type {any} */ x) => x.id === p)) found.push(`${c.id}: step ${o.name} names no provider ${p}`);
  }
  const gens = new Set(C.generations.map((/** @type {any} */ g) => g.id));
  for (const g of C.generations) if (g.rolledBack && !gens.has(g.rolledBack.to)) found.push(`generation ${g.id}: rolled back to ${g.rolledBack.to}, which the record does not hold`);
  if (C.generations.filter((/** @type {any} */ g) => g.state === 'active').length !== 1) found.push('the record does not name exactly one active generation');
  const actions = D.surface.lens.actions;
  for (const r of D.checks.rules) {
    if (!K.kinds[r.kind]) found.push(`check ${r.id}: no kind ${r.kind}`);
    if (r.repair.editor && !Object.values(actions).some((/** @type {any} */ a) => a.editor === r.repair.editor)) found.push(`check ${r.id}: no action opens the ${r.repair.editor} editor`);
    if (r.refuses && !C.refusals.some((/** @type {any} */ x) => x.code === r.refuses)) found.push(`check ${r.id}: the publisher has no refusal ${r.refuses}`);
  }
  for (const code of Object.values(D.checks.lifecycle)) if (!C.refusals.some((/** @type {any} */ x) => x.code === code)) found.push(`lifecycle: the publisher has no refusal ${code}`);
  const T = D.story;
  for (const id of T.scenes) if (!D.scenes[id]) found.push(`story: no scene ${id}`);
  for (const id of Object.keys(D.scenes)) if (!T.scenes.includes(id)) found.push(`story: scene ${id} is not on the review page`);
  const beat = (/** @type {string} */ s, /** @type {string} */ b) => !!D.scenes[s] && beatsOf(D.scenes[s]).some((/** @type {any} */ x) => x.id === b);
  for (const x of T.screens) if (!beat(x.scene, x.after)) found.push(`story screen ${x.title}: ${x.scene} has no beat ${x.after}`);
  for (const p of T.parts) for (const [s, b] of p.beats) if (!beat(s, b)) found.push(`story part ${p.word}: ${s} has no beat ${b}`);
  for (const s of Object.values(D.scenes)) { const ids = beatsOf(s).map((/** @type {any} */ b) => b.id); for (const id of ids) if (ids.indexOf(id) !== ids.lastIndexOf(id)) found.push(`scene ${s.id}: two beats are ${id}`); }
  report('every capability, circuit, generation, check and story reference resolves', found);
}

// Every route drawn shows its operation (the product contract, 2026-12-18): each method a route here uses has an operation kind, a
// capability with no route of its own has one, and the words fill whole for every route the catalogue, its bootstrap and a consumer draw.
{
  const found = [], O = K.operations;
  const routes = [...D.catalogue.commands.map((/** @type {any} */ c) => c.route), ...D.catalogue.bootstrap.flatMap((/** @type {any} */ b) => b.routes), ...Object.values(D.consumers).flatMap((/** @type {any} */ c) => c.makes.filter((/** @type {any} */ m) => m.path).map((/** @type {any} */ m) => ({ method: m.method, path: m.path, result: m.result }))), null];
  for (const m of K.methods) if (!O.kinds[O.byMethod[m]]) found.push(`method ${m} has no operation kind`);
  for (const r of routes) { const w = operationWord(D, r); if (/[{}]|undefined/.test(w)) found.push(`${r ? `${r.method} ${r.path}` : 'a run'}: ${w}`); }
  report(`every route drawn shows its operation: ${Object.keys(O.kinds).length} kinds, ${routes.length} routes and runs`, found);
}

// ------------------------------------------------------------------ consumers
{
  // Every need a consumer has is met by exactly one make, and every beat, file, capability, domain, contract and object a make names resolves.
  const found = [];
  for (const C of /** @type {any[]} */ (Object.values(D.consumers))) {
    const at = (/** @type {string} */ b) => { const [s, x] = b.split('#'); return !!C.cases.find((/** @type {any} */ c) => c.id === s)?.beats.includes(x); };
    const ids = new Set(C.needs.map((/** @type {any} */ n) => n.id));
    for (const n of C.needs) {
      const by = C.makes.filter((/** @type {any} */ m) => m.meets.includes(n.id));
      if (by.length !== 1) found.push(`${C.id}: need ${n.id} is met by ${by.length} makes, not one`);
      for (const b of n.seen) if (!at(b)) found.push(`${C.id}: need ${n.id} is seen at ${b}, which its scenes do not hold`);
    }
    for (const id of C.every.needs) if (!ids.has(id)) found.push(`${C.id}: every use case relies on ${id}, which it does not need`);
    for (const id of Object.keys(C.shared)) if (!C.needs.some((/** @type {any} */ n) => n.id === id && n.shared)) found.push(`${C.id}: shares ${id}, which its needs.json does not`);
    for (const l of C.lanes) if (!C.makes.some((/** @type {any} */ m) => m.kind === l.id)) found.push(`${C.id}: nothing is made in its lane ${l.id}`);
    for (const m of C.makes) {
      for (const id of m.meets) if (!ids.has(id)) found.push(`${C.id}: ${m.id} meets ${id}, which it does not need`);
      for (const f of m.fixtures ?? []) {
        if (!at(f.from)) found.push(`${C.id}: ${m.id}'s fixture comes from ${f.from}, which its scenes do not hold`);
        if (f.input.file && f.input.sha256) { const file = path.join(ROOT, C.design.path, 'data/code', f.input.file); if (!fs.existsSync(file) || createHash('sha256').update(fs.readFileSync(file)).digest('hex') !== f.input.sha256) found.push(`${C.id}: ${m.id}'s fixture names ${f.input.file} by a digest it does not have`); }
      }
      if (m.kind === 'command') {
        const T = K.templates.find((/** @type {any} */ x) => x.id === m.template), target = m.target ?? T.calls;
        if (!D.estate.includes(target) && !D.needed.includes(target)) found.push(`${C.id}: ${m.id} answers from ${target}, which neither the estate nor a need declares`);
        if (!K.domains[m.domain] || !C.domains.includes(m.domain)) found.push(`${C.id}: ${m.id}'s domain ${m.domain} is not one of its domains in kinds.json`);
        const variants = T.source.outcomes.map((/** @type {any} */ v) => v.id);
        for (const f of m.fixtures) if (!variants.includes(f.outcome)) found.push(`${C.id}: ${m.id}'s fixture ends at ${f.outcome}, which its template's circuit cannot`);
      }
      if (m.kind === 'foundation' && !C.contracts[m.contract]) found.push(`${C.id}: ${m.id} adds to no contract ${m.contract}`);
      if (m.kind === 'sql') { const text = m.lines.join('\n'); for (const o of m.objects) if (!new RegExp(`CREATE\\s+(TABLE|PROCEDURE|FUNCTION|VIEW)\\s+${o.replace('.', '\\.')}\\b`, 'i').test(text)) found.push(`${C.id}: ${m.id} names ${o}, which its script does not create`); }
      if (m.kind === 'authored') for (const id of m.after) if (!C.makes.some((/** @type {any} */ x) => x.id === id)) found.push(`${C.id}: ${m.id} is authored after ${id}, which nothing makes`);
    }
  }
  report(`every consumer's need is met by exactly one make, and every beat, file digest, capability, domain, contract and object its makes name resolves`, found);
}

// ------------------------------------------------------------------ the SEJ of every command a consumer makes
{
  const { programOfCircuit, trialOfCircuit, worked } = await import(pathToFileURL(path.join(DESIGN, 'js/sej-view.js')).href);
  const found = [];
  for (const C of Object.values(D.consumers)) for (const m of C.makes) {
    if (m.kind === 'command') for (const [i, f] of m.fixtures.entries()) {
      const { circuit } = newCommandOf(D, { template: m.template, id: m.id, target: m.target ?? '', domain: m.domain, method: m.method, path: m.path, callers: m.callers });
      const r = worked(programOfCircuit(circuit), f.input, trialOfCircuit(D, circuit).answers);
      if (r.selected !== f.outcome) found.push(`${m.id} fixture ${i + 1}: its SEJ selects ${r.selected ?? 'no outcome'}, the fixture expects ${f.outcome}${r.steps.find((/** @type {any} */ s) => s.refused)?.refused ? ` (refused ${r.steps.find((/** @type {any} */ s) => s.refused).refused})` : ''}`);
    }
    if (m.kind === 'authored') {
      const { fixtureRunOf } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/from-sej.js')).href);
      for (const ex of m.source.examples) {
        const r = fixtureRunOf(m.source, ex, { kernels: D.engine.kernels });
        if (!r.outcome || !r.holds) found.push(`${m.id}: its declaration's SEJ selects ${r.outcome ?? 'no outcome'} on its example ${ex.label}`);
      }
    }
  }
  report('the SEJ of every capability and declaration a consumer makes selects the outcome its fixture expects, on the kernels\' evaluator', found);
}

// ------------------------------------------------------------------ the circuit a declaration's expressions resolve into
const { circuitDocOfSej, circuitOfSej, bindAsProvider } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/from-sej.js')).href);
const { layoutCircuit, kernelOfProvider } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/layout.js')).href);
const { stripOfWorld } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/sej-strip.js')).href);
const { templateOf } = await import(pathToFileURL(path.join(DESIGN, 'js/sej-view.js')).href);
const { textOf: textOfWriting, findingsOf: specFindingsOf } = await import(pathToFileURL(path.join(DESIGN, 'js/declare.js')).href);
const { revealHtmlOf } = await import(pathToFileURL(path.join(DESIGN, 'js/declare-draw.js')).href);
const { applySejEdits } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/from-sej.js')).href);
/** The parts a circuit document lays out as, sorted: what the circuit engine draws for it. @param {any} doc */
const partsOf = (doc) => layoutCircuit(doc, [], D.engine.look.layout, { edit: false, kernels: D.engine.kernels }).parts.map((/** @type {any} */ p) => p.t).sort();
/** The parts, wires and the binding a drawn svg holds, read from its markup. @param {string} svg */
const drawnParts = (svg) => ({ parts: [...svg.matchAll(/class="part [^"]*" data-t="([^"]+)"/g)].map((m) => m[1]).sort(), wires: [...svg.matchAll(/data-from="([^"]+)" data-to="([^"]+)"/g)].map((m) => `${m[1]}>${m[2]}`).sort() });
/** What the circuit drawn in an editor holds. @param {string} html */
const drawnCircuit = (html) => {
  const block = /data-circuit-of="[^"]*" data-written="\d+"[\s\S]*?<svg class="bp[\s\S]*?<\/svg>/.exec(html)?.[0] ?? '';
  return { ...drawnParts(block), found: !!block };
};
/** The circuit a source creates (circuitDocOfSej), as the circuit engine lays it out. @param {any} source */
const createdBy = (source) => {
  const doc = circuitDocOfSej(source);
  const lay = layoutCircuit(doc, [], D.engine.look.layout, { edit: false, kernels: D.engine.kernels });
  return { doc, parts: partsOf(doc), wires: lay.wires.map((/** @type {any} */ w) => `${w.from}>${w.to}`).sort() };
};

// ------------------------------------------------------------------ every circuit stands its runtime kernels over its providers
{
  // Every circuit the page draws (each command's, and every SEJ source it keeps, as circuitDocOfSej draws it) stands the runtime kernel that runs
  // each provider over it, wired to it: its profile's, else the run's, through the generic capability invocation; each kernel with its mark.
  const { drawCircuit } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/draw.js')).href);
  const found = [], K = D.engine.kernels;
  const docs = [...Object.values(initial(D).E.circuits), ...fs.readdirSync(path.join(DESIGN, 'data/sej')).filter((f) => f.endsWith('.json')).map((f) => circuitDocOfSej(JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/sej', f), 'utf8'))))];
  let wired = 0;
  for (const doc of docs) {
    const lay = layoutCircuit(doc, [], D.engine.look.layout, { edit: false, kernels: K });
    const svg = drawCircuit(lay, { D: D.engine, c: doc, cap: doc.id, mini: false });
    for (const pr of lay.parts.filter((/** @type {any} */ x) => x.kind === 'provider')) {
      const want = kernelOfProvider(K, pr.key)?.kernel, into = lay.wires.filter((/** @type {any} */ w) => w.from === pr.t && w.kind === 'kernel');
      if (into.length !== 1 || into[0].to !== `kernel:${want}`) found.push(`${doc.id}: provider ${pr.key} stands under ${into.map((/** @type {any} */ w) => w.to).join(', ') || 'no kernel'}, the kernel that runs it is ${want}`); else wired += 1;
    }
    for (const k of lay.parts.filter((/** @type {any} */ x) => x.kind === 'kernel')) if (!D.engine.art[k.item.art] || !svg.includes(D.engine.art[k.item.art].url)) found.push(`${doc.id}: kernel ${k.key} is drawn without its mark ${k.item.art}`);
  }
  report(`every one of the ${docs.length} circuits the page draws stands a runtime kernel over each of its providers (${wired} providers, each wired to the kernel that runs it, its language's mark drawn)`, found);
}

// ------------------------------------------------------------------ the capabilities a consumer has declared behind its commands
{
  const { declsOf, checksOf, commandRun, digestOf, fixtureRun, docOf, runOf } = await import(pathToFileURL(path.join(DESIGN, 'js/declare.js')).href);
  const { apply } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/model.js')).href);
  const found = [];
  const vc = validators.get(path.join(CONTRACTS, 'circuit.draft.schema.json'));
  for (const C of /** @type {any[]} */ (Object.values(D.consumers))) for (const dec of C.declarations ?? []) {
    const m = C.makes.find((/** @type {any} */ x) => x.id === dec.command && x.kind === 'command');
    const w = (/** @type {string} */ s) => found.push(`${dec.id}: ${s}`);
    if (!m) { w(`its catalogue capability ${dec.command} is not one the consumer makes`); continue; }
    // The circuit it resolves into is its expressions' circuit document, and holds the circuit contract.
    { const doc = docOf(D.flow, dec); if (!vc(doc)) for (const e of vc.errors ?? []) w(`its circuit document${e.instancePath}: ${e.message}`); }
    if (dec.providerOf) {
      // A provider of another's call step: authored first, bound by that declaration into its step.
      const tgt = C.declarations.find((/** @type {any} */ x) => x.id === dec.providerOf.declaration), at = tgt?.source.steps.find((/** @type {any} */ s) => s.name === dec.providerOf.step);
      if (!tgt || tgt.command !== dec.command) w(`it is the provider of ${dec.providerOf.declaration}, which is not a declaration ${dec.command} calls`);
      else if (!at || at.provider !== dec.id) w(`${dec.providerOf.declaration}'s step ${dec.providerOf.step} does not call it`);
      else if (C.declarations.indexOf(tgt) < C.declarations.indexOf(dec)) w(`it is authored after ${tgt.id}, which binds it`);
      if (dec.run || dec.bind) w('a provider of a call step has no run and no bind of its own');
      if (!D.needed.includes(dec.id)) w('no capability list names it as what the backend must add');
      if (!dec.source.steps.some((/** @type {any} */ s) => s.name === dec.returns)) w(`${dec.returns} is not one of its steps`);
      for (const c of checksOf(D, dec, dec.id)) if (!c.ok) w(`its check ${c.id} does not hold: ${JSON.stringify(c.found)}`);
      dec.source.examples.forEach((/** @type {any} */ f, /** @type {number} */ i) => { const r = fixtureRun(dec, i, D); if (!r.ok) w(`fixture ${f.label} ends ${r.selected ?? JSON.stringify(r.caught)}, not as it expects ${JSON.stringify(f.expect)}`); });
      continue;
    }
    // Every capability that is the provider of one of its call steps is declared behind the same command, before it.
    for (const s of dec.source.steps.filter((/** @type {any} */ x) => x.provider && dec.declaration.sej.providers[x.name] === 'catalogue')) {
      const p = C.declarations.find((/** @type {any} */ x) => x.id === s.provider);
      if (p && p.command === dec.command && (p.providerOf?.declaration !== dec.id || p.providerOf?.step !== s.name)) w(`${s.provider} is declared, but not as the provider of its step ${s.name}`);
    }
    if (C.declarations.filter((/** @type {any} */ x) => x.command === dec.command && !x.providerOf).length !== 1) w('more than one capability is the one its catalogue capability calls');
    if (dec.declaration.id !== dec.id) w(`its declaration is named ${dec.declaration.id}`);
    if (!D.needed.includes(dec.id)) w('no capability list names it as what the backend must add');
    if (!dec.source.steps.some((/** @type {any} */ s) => s.name === dec.returns)) w(`${dec.returns} is not one of its steps`);
    if (dec.source.id !== dec.id) w(`its source is named ${dec.source.id}`);
    if (dec.source.examples.some((/** @type {any} */ e) => !e.expect)) w('a fixture of its source expects nothing');
    for (const p of dec.pasted ?? []) if (!dec.source.examples.some((/** @type {any} */ e) => e.label === p)) w(`it pastes ${p}, which its source keeps no fixture of`);
    for (const f of [...(dec.source.examples ?? []).map((/** @type {any} */ e) => ({ from: dec.fixturesFrom?.[e.label] ?? e.label, input: e.given })), dec.run]) {
      const [design, rest] = f.from.split('/'), [scene, beat] = rest.split('#');
      const file = path.join(ROOT, 'designs', design, 'data/scenes', `${scene}.json`);
      if (!fs.existsSync(file) || !JSON.stringify(JSON.parse(fs.readFileSync(file, 'utf8'))).includes(`"id":"${beat}"`)) w(`a fixture comes from ${f.from}, which no scene holds`);
      if (f.input.file && f.input.sha256) { const file2 = path.join(ROOT, C.design.path, 'data/code', f.input.file); if (!fs.existsSync(file2) || createHash('sha256').update(fs.readFileSync(file2)).digest('hex') !== String(f.input.sha256).replace(/^sha256:/, '')) w(`its fixture names ${f.input.file} by a digest it does not have`); }
    }
    for (const c of checksOf(D, dec, dec.id)) if (!c.ok) w(`its check ${c.id} does not hold: ${JSON.stringify(c.found)}`);
    dec.source.examples.forEach((/** @type {any} */ f, /** @type {number} */ i) => { const r = fixtureRun(dec, i, D); if (!r.ok) w(`fixture ${f.label} ends ${r.selected ?? JSON.stringify(r.caught)}, not as it expects ${JSON.stringify(f.expect)}`); });
    if (!dec.source.examples[dec.run.use]?.expect?.outcome) w('the run uses a fixture it does not have, or one that ends at no outcome');
    // The pin applies to the circuit the command is made from, which still holds the circuit contract, and the command ends where it should.
    const { circuit } = newCommandOf(D, { template: m.template, id: m.id, target: m.target ?? '', domain: m.domain, method: m.method, path: m.path, callers: m.callers });
    let E = { circuits: { [m.id]: { ...circuit, _state: 'added' } }, commands: [], roles: [] };
    try { for (const e of dec.bind.edits) E = apply(E, { verb: 'set', cap: m.id, ...e, value: e.value.replaceAll('{digest}', digestOf(dec)) }, D.engine).estate; } catch (e) { w(`its pin does not apply: ${/** @type {Error} */ (e).message}`); continue; }
    const pinned = JSON.parse(JSON.stringify(E.circuits[m.id], (k, v) => (k === '_state' || k === '_edits' ? undefined : v)));
    if (!vc(pinned)) for (const e of vc.errors ?? []) w(`its pinned circuit${e.instancePath}: ${e.message}`);
    const held = commandRun(D, circuit, dec, false), done = commandRun(D, pinned, dec, true);
    if (!held.holds || held.at !== dec.bind.step) w(`before it is declared the catalogue capability does not hold at ${dec.bind.step} (it holds at ${held.at})`);
    if (done.holds || done.selected !== dec.run.outcome) w(`once declared the command ends at ${done.selected ?? 'no outcome'}, not ${dec.run.outcome}`);
  }
  // The circuit its editor draws once every expression is written is the circuit its expressions resolve into, drawn by the circuit engine.
  {
    const { openDeclare, declareEditorOf, fixtureView } = await import(pathToFileURL(path.join(DESIGN, 'js/declare-draw.js')).href);
    const { writingsOf } = await import(pathToFileURL(path.join(DESIGN, 'js/declare.js')).href);
    const { fixtureRunOf } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/from-sej.js')).href);
    const { fixtureHtmlOf } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/sej-strip.js')).href);
    const { paintOf } = await import(pathToFileURL(path.join(ROOT, 'designs/coding-agent/js/syntax.js')).href);
    const { icon } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/lens.js')).href);
    const S0 = initial(D);
    for (const dec of declsOf(D)) {
      const n = writingsOf(D.flow, dec).length;
      const S1 = openDeclare(S0, dec.id, D); S1.editor = { ...S1.editor, tab: 'write', wrote: n };
      const drawn = drawnCircuit(declareEditorOf(S1, D)), made = createdBy(dec.source);
      // Its fixtures tab draws every fixture's virtual run, as circuit maintenance's fixtureHtmlOf draws it.
      const fx = declareEditorOf({ ...S1, editor: { ...S1.editor, tab: 'fixtures' } }, D), paint = (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D, l, t);
      // Where its spec and its SEJ disagree is drawn on its checks tab, each finding featureFindingsOf raises.
      if (dec.source.feature) { const ck = declareEditorOf({ ...S1, editor: { ...S1.editor, tab: 'checks' } }, D); if ([...ck.matchAll(/data-rule="([^"]+)"/g)].map((m) => m[1]).join() !== specFindingsOf(D, dec).map((/** @type {any} */ x) => x.rule).join() || !ck.includes('data-t="feature-findings"')) found.push(`${dec.id}: its checks tab draws other findings than featureFindingsOf raises`); }
      // Its paste field stands on the fixtures tab only while a fixture it pastes is the next to be written (a repair it calls for is written after it).
      const field = `data-form="${D.flow.expression.field}"`, pasteAt = (/** @type {number} */ k) => declareEditorOf({ ...S1, editor: { ...S1.editor, tab: 'fixtures', wrote: k } }, D).includes(field);
      if (!dec.pasted?.length && [0, n].some(pasteAt)) found.push(`${dec.id}: pastes no fixture, and its fixtures tab draws a paste field`);
      if (dec.pasted?.length && (writingsOf(D.flow, dec).some((/** @type {any} */ x, /** @type {number} */ j) => !!x.example !== pasteAt(j)) || pasteAt(n))) found.push(`${dec.id}: its fixtures tab draws its paste field other than while a fixture it pastes is still to be written`);
      for (const l of Object.keys(dec.fixturesFrom ?? {})) if (!dec.source.examples.some((/** @type {any} */ e) => e.label === l)) found.push(`${dec.id}: says where ${l} comes from, which its source keeps no fixture of`);
      for (const ex of dec.source.examples) if (!fx.includes(fixtureView(D, runOf(D, dec.source, ex))) || !fx.includes('fx-run-kernel')) found.push(`${dec.id}: its fixtures tab does not draw the run of ${ex.label}`);
      if (!drawn.found || JSON.stringify({ parts: drawn.parts, wires: drawn.wires }) !== JSON.stringify({ parts: made.parts, wires: made.wires })) found.push(`${dec.id}: the circuit its editor draws is not the circuit its expressions resolve into`);
      const shape = circuitOfSej(dec.source).wires.map((w) => `${w.from}>${w.to}`);
      if (!shape.length || dec.source.outcomes.some((/** @type {any} */ o) => !shape.some((w) => w.endsWith(`>variant:${o.id}`)))) found.push(`${dec.id}: an outcome is selected by an expression that reads no answer, so nothing is wired to it`);
      if (!dec.source.steps.some((/** @type {any} */ s) => made.parts.includes(`provider:${s.provider}`) || !s.provider)) found.push(`${dec.id}: a provider is bound in no slot of its circuit`);
    }
  }
  report('every capability a consumer declares for a catalogue capability to call holds: its checks, its fixtures on the kernels\' evaluator, its pin on the catalogue capability\'s circuit, and the catalogue capability holding before it and ending at its outcome after', found);
}

// Every capability a consumer authors and every command template carries its feature spec, each scenario names the fixtures that prove it,
// every source a scene creates carries one, and a capability a scene authors begins from it (its first edit is its spec).
{
  const bad = [], decls = Object.values(D.consumers).flatMap((/** @type {any} */ c) => [...(c.declarations ?? []), ...c.makes.filter((/** @type {any} */ m) => m.source)]);
  for (const [id, s] of [...decls.map((d) => [d.id, d.source]), ...D.kinds.templates.map((/** @type {any} */ t) => [t.id, t.source])]) for (const sc of s.feature?.scenarios ?? [{ title: 'none: it carries no spec' }]) if (!sc.fixtures?.length) bad.push(`${id}: scenario ${sc.title} names no fixture`);
  for (const sc of /** @type {any[]} */ (Object.values(D.scenes))) {
    const first = /** @type {Record<string, any>} */ ({});
    for (const b of beatsOf(sc)) for (const e of b.sej ?? []) { first[e.source] ??= e; if (e.create && !e.create.feature) bad.push(`${sc.id} ${b.id}: creates ${e.source} with no feature spec`); }
    for (const d of decls) if (first[d.id] && !sc.sejWorld?.[d.id] && !first[d.id].feature && !first[d.id].create) bad.push(`${sc.id}: ${d.id} begins from no spec`);
  }
  report('every capability authored and every capability template carries its feature spec, each scenario names its fixtures, and every one a scene creates or authors begins from its spec', bad);
}

// Security (js/vault.js): a secret value a scene types is nowhere once it is sealed (not in the state, the SEJ world, a strip, the agent's
// context or anything drawn); every credential the data names is a reference; a value is entered, rotated or revoked only on a person's
// turn; and no scene ends with a classified input reaching a model step unredacted.
{
  const { modelSeesOf } = await import(pathToFileURL(path.join(DESIGN, 'js/vault.js')).href), { featureFindingsOf } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/feature.js')).href);
  const { worldOf, focusOf } = await import(pathToFileURL(path.join(DESIGN, 'js/dock.js')).href), { repairOf: repairOfE, proveRepair: proveE } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/repair.js')).href), { rid } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/dock.js')).href);
  const dockBad = D.look.panels.some((/** @type {any} */ x) => x.id === 'agent' && x.selector.includes('.ag-dock')) ? [] : ['the dock is no panel data/look.json declares'];
  const bad = [], kernelBad = [], re = new RegExp(D.security.reference.pattern), A = D.security.agent, typed = new Set();
  for (const id of D.story.scenes) {
    const scene = D.scenes[id], beats = beatsOf(scene);
    let S = startOf(D, scene);
    for (const [i, b] of beats.entries()) {
      for (const a of b.do) {
        if (a.type === 'input:secret') typed.add(a.text);
        const value = a.type === 'input:secret' || ['seal', 'store', 'revoke'].includes(a.click), t = S.V?.turn ? A.turns[S.V.turn - 1] : null;
        if (value && t && t.by !== 'person') bad.push(`${id} ${b.id}: a value is entered, rotated or revoked on the agent's turn ${t.id}`);
        S = act(S, a, D, view(S, D));
      }
      // The repair agent's dock: on every view; each repair it draws is repairOf's, each proof proveRepair's; a pattern approved holds.
      const html = view(S, D);
      // (SQL's full screen, the person's own choice, hides every bar.)
      if (!html.includes('data-t="top:agent"') && !S.Q?.ui?.full) dockBad.push(`${id} ${b.id}: its screen has no way to the agent`);
      const key = S.R?.open ? focusOf(S, D) : null, w = key ? worldOf(S, D) : {};
      if (key && w[key]?.feature) for (const f of featureFindingsOf(w[key].feature, w[key], { specs: D.features })) {
        const rp = repairOfE(f, w[key], { recipes: D.engine.repairs.recipes, world: w }), it = rid(key, f), pr = rp.edits.length ? proveE(w, key, rp.edits, { specs: D.features }) : null;
        if (rp.edits.length && !html.includes(`data-repair="${it}"`)) dockBad.push(`${id} ${b.id}: the dock doesn't draw repairOf's repair of ${it}`);
        if (pr && !html.includes(`data-proof="${pr.cleared.length}:${pr.raised.length}:${pr.fixtures.changed.length}"`)) dockBad.push(`${id} ${b.id}: the dock's proof of ${it} isn't proveRepair's`);
      }
      for (const a of b.do) if (String(a.click ?? '').startsWith('rp-approve-rule:')) { const rule = a.click.slice(16), k = focusOf(S, D), x = worldOf(S, D)[k]; if (x?.feature && featureFindingsOf(x.feature, x, { specs: D.features }).some((f) => f.rule === rule)) dockBad.push(`${id} ${b.id}: the pattern approved leaves ${rule} standing on ${k}`); }
      // Every fixture run a screen draws names the kernel that resolved it, and every call its resolution.
      const runs = (html.match(/class="fx-run"/g) ?? []).length, calls = (html.match(/class="fx-call"/g) ?? []).length, ks = (html.match(/class="fx-kernel( fx-run-kernel)?" data-kernel=/g) ?? []).length;
      if (runs && ((html.match(/fx-run-kernel/g) ?? []).length < runs || ks < runs + calls)) kernelBad.push(`${id} ${b.id}: it draws ${runs} fixture runs and ${calls} calls, and ${ks} kernels resolving them`);
      const seen = [JSON.stringify({ ...S, form: {} }), JSON.stringify(worldAt(scene, i + 1)), stripAt(D, scene, i), view({ ...S, form: {} }, D, stripAt(D, scene, i)), JSON.stringify(modelSeesOf(S, D))].join('\n');
      for (const v of typed) if (S.form?.secret !== v && seen.includes(v)) bad.push(`${id} ${b.id}: a secret value it typed is still to be read after it was sealed`);
    }
    for (const [k, src] of Object.entries(worldAt(scene, beats.length))) for (const f of /** @type {any} */ (src).feature ? featureFindingsOf(/** @type {any} */ (src).feature, src).filter((x) => x.rule === 'classified-to-model') : []) bad.push(`${id} ends with ${k}'s ${f.vars.field} reaching ${f.vars.step} unredacted`);
  }
  // Every credential the data names is a reference, and no value a scene types is kept in any data file but the scene that types it.
  /** @param {any} x @param {string} at */
  const walk = (x, at) => { if (Array.isArray(x)) x.forEach((y, i) => walk(y, `${at}/${i}`)); else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { if (/^(credential|secret|token|api[-_]?key|password)$/i.test(k) && typeof v === 'string' && !re.test(v)) bad.push(`${at}/${k} names a credential by something other than a reference`); walk(v, `${at}/${k}`); } };
  for (const dir of ['data/sej', 'data/consumers', 'data/scenes']) for (const f of fs.readdirSync(path.join(DESIGN, dir)).filter((x) => x.endsWith('.json'))) {
    const text = fs.readFileSync(path.join(DESIGN, dir, f), 'utf8'), doc = JSON.parse(text);
    walk(dir === 'data/scenes' ? { sejWorld: doc.sejWorld, sej: beatsOf(doc).map((/** @type {any} */ b) => b.sej ?? []) } : doc, `${dir}/${f}`);
    for (const v of typed) if (text.includes(v) && !beatsOf(dir === 'data/scenes' ? doc : { chapters: [] }).some((/** @type {any} */ b) => b.do.some((/** @type {any} */ a) => a.type === 'input:secret' && a.text === v))) bad.push(`${dir}/${f} keeps a secret value a scene types`);
  }
  report('every fixture run a scene draws names the kernel that resolved it, and every call its resolution', kernelBad);
  report("the repair agent's dock: a declared panel, reached on every screen, each repair it draws repairOf's and each proof proveRepair's, and every pattern approved holds", dockBad);
  report(`security: the ${typed.size} secret values the scenes type are nowhere a model can read once sealed, every credential named is a reference, a value moves only on a person's turn, and no classified input reaches a model unredacted`, bad);
}

// The spec audit (scripts/spec-audit.mjs): every beat of every scene reaches the feature spec of what it changes, inspects or offers.
{
  const { auditOf } = await import(pathToFileURL(path.join(DESIGN, 'scripts/spec-audit.mjs')).href), R = auditOf(D);
  report(`the spec audit: all ${R.length} beats reach the spec of what they change, inspect or offer (${['a', 'b', 'c', 'd'].map((k) => `${k} ${R.filter((r) => r.kind === k).length}`).join(', ')})`, R.flatMap((r) => r.short.map((s) => `${r.scene} ${r.beat} [${r.kind}]: ${s}`)));
}

// ------------------------------------------------------------------ the scenes, played
// No frozen panels: every panel data/look.json declares is drawn on a screen the scenes pass through (its selector's classes on one element
// and its attributes, :not() aside), and the stylesheet sizes it by its variable, never by a fixed width or height of its own.
/** @type {Map<string, boolean>} */
const panelSeen = new Map(D.look.panels.map((/** @type {any} */ p) => [p.id, false]));
/** The publishing contracts, by their name. @param {string} n */
const contractOf = (n) => validators.get(path.join(CONTRACTS, `${n}.draft.schema.json`));
/** A value against a publishing contract: its findings. @param {string} n @param {any} v @param {string} where */
const holds = (n, v, where) => { const c = contractOf(n); return c(v) ? [] : (c.errors ?? []).slice(0, 3).map((/** @type {any} */ e) => `${where}${e.instancePath}: ${e.message}`); };

/**
 * A publishing scene: every request a screen shows, every plan it opens and every receipt it leaves holds its contract (the change request,
 * the activation plan, the receipt); no run it plays and no state of its service levels board contradicts what the evidence says its
 * objective can reach (js/publishing.js reachOf): a figure misses only an objective that is not reachable, narrow or unverified, and holds
 * none that is not reachable (a publication in 20 s and a roll back in 10 s are not, through the publisher's floor); no delivery passes the
 * kernel's limit; its request carries only what it changes; and each scene ends where it says.
 * @param {string} id @param {any} scene @param {any[]} beats @param {Record<string, any>} after @param {any} S
 */
/**
 * A readiness scene ends complete at the stage it leaves open: the objective with every scene translated, the graph with nothing missing,
 * the composition with nothing found, the scenarios and the report with every scene passing, the publication with every scene ready; and
 * every receipt it leaves holds the receipt contract.
 * @param {string} id @param {any} S
 */
function readinessHolds(id, S) {
  const Y = S.Y, objectives = RD.objectivesOf(D), R = RD.reportOf(D, { ...Y, ran: true });
  /** @type {Record<string, () => string[]>} */
  const ends = {
    objective: () => objectives.filter((/** @type {any} */ o) => !Y.world[o.acceptance]).map((/** @type {any} */ o) => `${o.scene} is not translated`),
    graph: () => RD.graphOf(D, Y).missing.map((/** @type {string} */ m) => `${m} is still missing`),
    composition: () => RD.compositionOf(D, Y).findings.map((/** @type {any} */ x) => `${x.source}.${x.step}: ${x.rule}`),
    scenarios: () => R.rows.filter((/** @type {any} */ r) => r.now.state === 'fails' || r.now.state === 'unverified').map((/** @type {any} */ r) => `${r.o.scene} ${r.now.state}`),
    report: () => [...(Y.reported ? [] : ['the report is not made']), ...ends.scenarios()],
    publication: () => (Y.exercised && R.ready === objectives.length ? [] : [`${R.ready} of ${objectives.length} ready`]),
  };
  // It ends on what its stage saves, shown with the records behind it, and no stage saves nothing.
  const gain = RD.gainOf(D, Y, Y.open), saves = gain && gain.saved > 0 && gain.before > gain.here ? [] : [`${Y.open} saves nothing`];
  if (!Y.gain) saves.push('it does not end on what its stage saves');
  const bad = [...saves, ...(Y.open ? ends[Y.open]() : ['it ends on no stage']), ...Y.receipts.filter(Boolean).flatMap((/** @type {any} */ r, /** @type {number} */ i) => holds('receipt', r, `receipt ${i + 1}`))];
  report(`scene ${id}: it ends complete at ${Y.open ?? 'no stage'}, on what that stage saves, and every receipt it leaves holds its contract`, bad);
}

function publishingHolds(id, scene, beats, after, S) {
  const bad = [], L = D.publishing.limits;
  // Replayed again, each screen's request, open plan and new receipts held to their contracts.
  let T = startOf(D, scene);
  /** @type {Set<string>} */ const seen = new Set();
  const check = (/** @type {any} */ s, /** @type {string} */ where) => {
    const P = s.P;
    if (!P) return;
    if (P.open === 'request' && PB.pickedOf(P).length) {
      const req = PB.requestOf(P, D);
      bad.push(...holds('change-request', req, `${where} request`));
      const index = PB.activeIndex(P, D), named = new Set(req.changes.map((/** @type {any} */ c) => c.capability));
      // Only what changes is sent: a document for each add or revise, nothing of a command it does not name.
      if (req.changes.some((/** @type {any} */ c) => !named.has(c.capability) || (c.action === 'retire' && c.document))) bad.push(`${where}: the request carries more than its changes`);
      if (PB.sentOf(P, req).bytes >= PB.wholeOf(D).bytes && index.length > req.changes.length) bad.push(`${where}: the request is the whole catalogue's size`);
    }
    const g = String(P.open ?? '').startsWith('gen:') ? PB.genAt(P, Number(String(P.open).slice(4))) : null;
    if (g?.made === 'design' && !seen.has(`plan:${g.generation}:${P.person}`)) {
      seen.add(`plan:${g.generation}:${P.person}`);
      const plan = PB.planOf(P, D, g.generation);
      bad.push(...holds('plan', plan, `${where} plan ${g.generation}`));
      // A reused fixture names the run and revision its evidence came from; an empty or failed answer is never reused.
      for (const r of plan.reused) for (const f of r.fixtures) if (!f.observed?.run || !f.observed?.revision || !f.observed.passed || f.observed.outcome == null) bad.push(`${where} plan ${g.generation}: ${r.capability}'s reused fixture has no passed evidence named by run and revision`);
    }
    for (const r of P.runs) {
      if (seen.has(r.run)) continue;
      seen.add(r.run);
      const x = r.receipt;
      if (!x) continue;
      bad.push(...holds('receipt', x, `${where} receipt ${x.operation}`));
      if (x.cost && x.cost.kernelMs >= L.delivery.ms) bad.push(`${where}: a delivery took ${x.cost.kernelMs} ms, past the kernel's limit`);
      for (const o of D.publishing.objectives.filter((/** @type {any} */ y) => y.of === 'run' && y.where.includes(x.operation))) {
        const j = PB.judgeOf(o, { values: PB.receiptValues(x) }), v = PB.reachOf(o).verdict;
        if (j.state === 'misses' && v === 'reachable') bad.push(`${where}: ${x.operation} misses ${o.id}, which its evidence says is reachable (${j.checks.filter((/** @type {any} */ c) => c.state === 'misses').map((/** @type {any} */ c) => `${c.value} ${c.v} past ${c.max}`).join(', ')})`);
        if (j.state === 'holds' && v === 'not-reachable') bad.push(`${where}: ${x.operation} holds ${o.id}, which its evidence says is not reachable`);
      }
      if (x.status === 'ACTIVATED' && x.findings.some((/** @type {any} */ f) => PB.genAt(P, x.generation)?.changes.some((/** @type {any} */ c) => c.capability === f.capability))) bad.push(`${where}: a capability it changed did not end as it expects`);
    }
  };
  // The board never draws a state its objective's verdict rules out: it misses nothing reachable, and holds no run objective that is not
  // reachable (every run pays the publisher's floor). A read can hold where the verdict is not reachable: a document far smaller than the
  // ones the best is stated for reads in a warm request.
  const board = (/** @type {any} */ s, /** @type {string} */ where) => {
    if (!s.P) return;
    for (const b of PB.serviceOf(D, PB.observationsOf(s.P))) {
      const v = PB.reachOf(b.o).verdict, k = `board:${b.id}:${b.state}`;
      if (seen.has(k)) continue;
      if ((b.state === 'holds' && v === 'not-reachable' && b.o.of === 'run') || (b.state === 'misses' && v === 'reachable')) { seen.add(k); bad.push(`${where}: the board draws ${b.id} ${b.state}, which its evidence says is ${v}`); }
    }
  };
  check(T, 'start'); board(T, 'start');
  for (const [i, b] of beats.entries()) { for (const a of b.do) { T = act(T, a, D); check(T, `beat ${i + 1} (${b.id})`); board(T, `beat ${i + 1} (${b.id})`); } }
  const P = S.P, rs = P.runs.map((/** @type {any} */ r) => r.receipt).filter(Boolean), st = (/** @type {string} */ s) => rs.filter((/** @type {any} */ r) => r.status === s);
  const end = [];
  // Every scene ends complete: nothing staged, no candidate waiting, no run open.
  if (P.staged.length) end.push(`it ends with ${P.staged.length} changes staged`);
  if (P.gens.some((/** @type {any} */ g) => g.state === 'candidate')) end.push('it ends with a candidate not activated');
  if (PB.unansweredOf(P, D).some((/** @type {any} */ r) => !r.store && PB.writingOf(P, D, r))) end.push('it ends with a run of its own that may still be writing');
  const E = /** @type {Record<string, () => string[]>} */ ({
    'publish-open': () => [
      ...(PB.readsOf(P, D).documents === 2 ? [] : [`${PB.readsOf(P, D).documents} documents read, not the 2 opened`]),
      ...(P.reads.filter((/** @type {any} */ r) => r.what === 'index').length === 2 ? [] : ['the index was not read on opening and on Read again alone']),
      ...(P.reads.filter((/** @type {any} */ r) => r.what === 'outlines').length === 1 ? [] : ['the outlines were read again though the page held them']),
      ...(P.runs.length ? ['Read again admitted a run'] : []),
      ...(!D.publishing.people.find((/** @type {any} */ p) => p.id === P.person)?.operator && !['pub:retire', 'input:pub-route', 'pub:stage', 'pub:publish'].some((t) => targetIn(view(S, D), t)) ? [] : ['it does not end on a reader offered nothing that changes the catalogue']),
    ],
    'publish-one': () => (P.pointer.generation === 84 && PB.genAt(P, 84).changes.length === 1 ? [] : ['generation 84 is not active with one change']),
    'publish-several': () => (PB.genAt(P, 84)?.changes.length === 2 && PB.genAt(P, 85)?.changes.length === 4 && P.pointer.generation === 85 ? [] : ['the six did not go as two of six, then four']),
    'publish-verify': () => {
      const plan = PB.planOf({ ...after.apart.P }, D, 85), why = new Set(plan.fresh.map((/** @type {any} */ f) => f.why));
      const moved = new Set(PB.planOf({ ...after.moved.P }, D, 86).fresh.map((/** @type {any} */ f) => f.why));
      const refused = (/** @type {string} */ code) => st('REFUSED').some((/** @type {any} */ r) => r.refusals.some((/** @type {any} */ f) => f.code === code));
      return [...['changed', 'caller', 'shared', 'unknown', 'authority', 'incomplete'].filter((w) => !why.has(w)).map((w) => `generation 85's plan verifies nothing fresh for ${w}`), ...(moved.has('route') ? [] : ["generation 86's plan verifies no moved route fresh"]), ...(PB.genAt(P, 85).state === 'refused' && refused('CALLER_BROKEN') && refused('SHARED_BROKEN') ? [] : ['the retirements that break a caller and a reader were not both refused']), ...(P.pointer.generation === 86 ? [] : ['generation 86 is not active'])];
    },
    'publish-revise': () => {
      const w = (/** @type {number} */ n) => rs.find((/** @type {any} */ r) => r.operation === 'publish' && r.generation === n);
      return [...(PB.genAt(P, 86)?.changes[0]?.action === 'fixtures' ? [] : ['86 is not a fixture-only change']), ...(PB.genAt(P, 87)?.changes[0]?.action === 'retire' && !w(87).writes.some((/** @type {any} */ x) => x.object === 'document') ? [] : ['87 is not a retirement that writes no document']), ...(PB.genAt(P, 88)?.changes[0]?.action === 'revise' && w(88).writes.filter((/** @type {any} */ x) => x.object !== 'manifest').every((/** @type {any} */ x) => x.status === 'found') ? [] : ['88 is not a revision found by digest'])];
    },
    'publish-two-people': () => [...(st('REFUSED').filter((/** @type {any} */ r) => r.refusals.some((/** @type {any} */ f) => f.code === 'HOST_CATALOG_CHANGED')).length === 2 ? [] : ['the pointer did not move under each person once']), ...(after.which?.P.moved?.conflicts.length === 1 ? [] : ['the conflict was not named']), ...(P.pointer.generation === 86 && !P.staged.length ? [] : ['it does not end on 86 with nothing staged'])],
    'publish-failed': () => {
      const lost = P.runs.find((/** @type {any} */ r) => r.lost), again = lost && PB.answeredBy(P, D, lost);
      const S0 = startOf(D, scene), blocked = PB.serviceOf(D, PB.observationsOf(P)).find((/** @type {any} */ x) => x.o.of === 'blocked');
      return [...(D.runs.runs.filter((/** @type {any} */ r) => !r.receipt).every((/** @type {any} */ r) => !PB.writingOf(S0.P, D, r)) ? [] : ['a store run with no receipt may still be writing as it opens']), ...(P.runs.every((/** @type {any} */ r) => r.receipt?.operation !== 'read') ? [] : ['Read again admitted a run']), ...(blocked?.state === 'holds' ? [] : ['something is blocked']), ...(again?.receipt.status === 'ALREADY_PUBLISHED' && again.receipt.candidate === PB.genAt(P, lost.lost.generation)?.digest ? [] : ['the retry did not answer the lost run with its candidate']), ...(st('REFUSED').some((/** @type {any} */ r) => r.refusals.some((/** @type {any} */ f) => f.code === 'NO_SUCCESS_PROOF')) ? [] : ['the unproven document was not refused'])];
    },
    'publish-rollback': () => [...(st('ROLLED_BACK').length === 2 && st('ROLLED_BACK').every((/** @type {any} */ r) => r.checks.every((/** @type {any} */ c) => c.ok) && r.fixtures.fresh === 0) ? [] : ['the roll backs did not check first and verify nothing again']), ...(P.pointer.generation === 84 ? [] : ['it does not end on 84'])],
    'publish-release': () => {
      const plan = PB.planOf({ ...after.why.P }, D, 84), act84 = rs.find((/** @type {any} */ r) => r.operation === 'activate' && r.generation === 84 && r.status === 'ACTIVATED');
      const o = PB.objectiveOf(D, 'activate', 'ms'), back = st('REFUSED').find((/** @type {any} */ r) => r.operation === 'rollback'), next = rs.find((/** @type {any} */ r) => r.operation === 'activate' && r.generation === 85 && r.status === 'ACTIVATED');
      return [
        ...(plan.reused.length === 0 && plan.fresh.some((/** @type {any} */ f) => f.why === 'revision') && plan.evidence.image === P.serving.image ? [] : ["generation 84's plan reuses evidence from the image before"]),
        ...(act84 && PB.judgeOf(o, { values: PB.receiptValues(act84) }).scope?.outside ? [] : ["84's activation is not outside the activation objective"]),
        ...(back?.refusals.some((/** @type {any} */ f) => f.code === 'NOT_KEPT' && f.because.includes('revisions')) ? [] : ['rolling back across the release was not refused by its image']),
        ...(next && PB.judgeOf(o, { values: PB.receiptValues(next) }).state === 'holds' ? [] : ["85's activation does not hold the activation objective"]),
        ...(P.pointer.generation === 85 ? [] : ['it does not end on 85']),
      ];
    },
    'publish-reach': () => {
      const op = (/** @type {string} */ o) => rs.find((/** @type {any} */ r) => r.operation === o && r.status !== 'REFUSED'), judge = (/** @type {string} */ o) => { const r = op(o); return r ? PB.judgeOf(PB.objectiveOf(D, o, 'ms'), { values: PB.receiptValues(r) }).state : null; };
      const lensed = new Set(beats.flatMap((/** @type {any} */ b) => b.do.map((/** @type {any} */ a) => a.click)).filter((/** @type {any} */ c) => String(c).startsWith('tile:slo-')).map((/** @type {string} */ c) => c.slice(9)));
      const wanted = new Set(D.publishing.objectives.map((/** @type {any} */ o) => PB.reachOf(o).verdict));
      const shown = new Set([...lensed].map((id) => PB.reachOf(D.publishing.objectives.find((/** @type {any} */ o) => o.id === id)).verdict));
      return [
        ...[...wanted].filter((v) => !shown.has(v)).map((v) => `no objective whose verdict is ${v} is opened`),
        ...(judge('publish') === 'misses' && judge('activate') === 'holds' && judge('rollback') === 'misses' ? [] : ['its publication and roll back do not miss and its activation hold, as their evidence says']),
        ...(P.runs.every((/** @type {any} */ r) => r.before > 0 && r.admitted === r.clicked + r.before) ? [] : ['a run has no wait before admission from its click']),
        ...(P.pointer.generation === 83 ? [] : ['it does not end on 83']),
      ];
    },
    'publish-cost': () => {
      const same = PB.sameChangeOf(P, D, 83), pub = rs.find((/** @type {any} */ r) => r.operation === 'publish' && r.generation === 83), act = rs.find((/** @type {any} */ r) => r.operation === 'activate' && r.generation === 83);
      return [...(same && pub && act && pub.cost.ms < same.publish.ms && act.cost.ms < same.activate.ms ? [] : ['the revision did not cost less than the same change did whole']), ...(P.pointer.generation === 84 ? [] : ['it does not end on 84'])];
    },
  });
  report(`scene ${id}: every request, plan and receipt holds its contract, no run and no board contradicts what its objective can reach, and it ends complete where it says`, [...bad.slice(0, 12), ...end, ...(E[id]?.() ?? [])]);
}

{
  // CAT-SIGNALS: every figure the cost strip judges is drawn in its state's tone at its objective's target and missing one past it, by the
  // same rule as the ledger (js/publishing.js judgeOf); the headroom objective's targets are half the kernel's delivery limit and the Pod's
  // request; and the board's four states are the words' four.
  const tileOf = { ms: 'cost-time', kernelMs: 'cost-kernel', memoryBytes: 'cost-memory' }, G = D.surface.publishing.signals.states, missed = [];
  const toneOf = (/** @type {string} */ html, /** @type {string} */ id) => html.match(new RegExp(`tile tone-([a-z]+)"[^>]*data-t="tile:${id}"`))?.[1];
  for (const o of D.publishing.objectives.filter((/** @type {any} */ y) => y.of === 'run')) for (const op of o.where) for (const c of o.checks) for (const [v, want] of [[c.max, 'holds'], [c.max + 1, 'misses']]) {
    const value = /** @type {keyof typeof tileOf} */ (c.value), field = { ms: 'ms', kernelMs: 'kernelMs', memoryBytes: 'memory' }[value];
    const receipt = { operation: op, generation: null, changes: [], writes: [], fixtures: { fresh: 1, passed: 1, reused: 0, apart: 0 }, cost: { sent: 1, written: 0, read: 0, ms: 1, memory: 1, deliveries: 1, largest: 1, kernelMs: 1, [field]: v } };
    const tone = toneOf(costOf({}, D, receipt), tileOf[value]);
    if (tone !== G[want].tone) missed.push(`${o.id} ${op} ${c.value} ${v}: drawn ${tone}, ${want} is ${G[want].tone}`);
  }
  const H = D.publishing.objectives.find((/** @type {any} */ y) => y.checks.some((/** @type {any} */ c) => c.value === 'kernelMs')), max = (/** @type {string} */ v) => H?.checks.find((/** @type {any} */ c) => c.value === v)?.max;
  report('publishing: every figure the cost strip judges holds at its objective\'s target and misses past it, and headroom is half the delivery limit and the Pod\'s request', [
    ...missed,
    ...(max('kernelMs') === D.publishing.limits.delivery.ms / 2 ? [] : [`kernel time's target ${max('kernelMs')} is not half the ${D.publishing.limits.delivery.ms} ms limit`]),
    ...(max('memoryBytes') === D.publishing.limits.memory.request ? [] : [`memory's target ${max('memoryBytes')} is not the Pod's request`]),
    ...(Object.keys(G).join() === 'holds,misses,unverified,unavailable' ? [] : ['the words do not name the contract\'s four states']),
  ]);
}

{
  // What each objective can reach (CAT-SIGNALS' feasibility): every value it checks has its best; every figure that is not inferred or
  // assumed names where it is retained, and what this design holds of it is the figure its quote gives (a pointer into the data, or a run
  // the store keeps, by its time from admission); the simulation starts every publisher run from the run that wrote nothing, and what it
  // takes for the store's own read is the assumption the evidence names; and the board draws each objective's verdict in the words' four.
  const bad = [], Rw = D.surface.publishing.reach;
  const at = (/** @type {string} */ p) => p.split('/').slice(1).reduce((/** @type {any} */ v, /** @type {string} */ k) => v?.[k], D);
  const says = (/** @type {number} */ v, /** @type {string} */ text) => [String(v), v.toLocaleString('en-US'), String(v / 1000)].some((w) => text.includes(w));
  for (const o of D.publishing.objectives) {
    const f = o.feasibility, values = o.checks.map((/** @type {any} */ c) => c.value);
    if (Object.keys(f.best).sort().join() !== [...values].sort().join()) bad.push(`${o.id}: its best names ${Object.keys(f.best).join(', ')}, not what it checks (${values.join(', ')})`);
    for (const [k, b] of Object.entries(f.best)) if (/** @type {any} */ (b).low > /** @type {any} */ (b).high) bad.push(`${o.id}: its best ${k} runs from high to low`);
    for (const e of f.evidence) {
      if (e.held) { const v = at(e.held); if (v == null) bad.push(`${o.id}: ${e.held} holds nothing`); else if (e.quote && !says(v, `${e.quote} ${e.claim}`)) bad.push(`${o.id}: ${e.held} holds ${v}, which its quote and claim do not`); }
      if (e.run) { const r = D.runs.runs.find((/** @type {any} */ x) => x.run === e.run); if (!r) bad.push(`${o.id}: the store keeps no run ${e.run}`); else if (![0, 1].some((d) => e.quote.includes(((PB.runMsOf(D, e.run) + d) / 1000).toFixed(3)))) bad.push(`${o.id}: run ${e.run} took ${PB.runMsOf(D, e.run)} ms, not what its quote says`); }
      if (!Rw.classes[e.class]) bad.push(`${o.id}: no words for evidence ${e.class}`);
    }
    for (const x of f.options) if (!Rw.owners[x.owner]) bad.push(`${o.id}: no words for the owner ${x.owner}`);
  }
  const floor = D.runs.runs.find((/** @type {any} */ r) => r.run === D.publishing.measured.floor.run);
  if (!floor?.receipt || floor.receipt.operation !== 'read' || floor.receipt.writes?.length) bad.push(`the publisher's floor ${D.publishing.measured.floor.run} is not a read that wrote nothing`);
  if (PB.ratesOf(D).floorMs !== PB.runMsOf(D, D.publishing.measured.floor.run)) bad.push('the simulation does not start a publisher run from its floor');
  if (!D.publishing.objectives.some((/** @type {any} */ o) => o.feasibility.evidence.some((/** @type {any} */ e) => e.class === 'assumed' && e.held === '/publishing/simulate/storeMs'))) bad.push("the simulation's store read is no assumption the evidence names");
  if (Object.keys(Rw.verdicts).join() !== 'reachable,narrow,not-reachable,unverified') bad.push('the words do not name the four verdicts');
  const html = publishingLensOf({ P: PB.publishingOf(D), view: 'publish' }, D);
  for (const o of D.publishing.objectives) { const m = html.match(new RegExp(`data-t="tile:slo-${o.id}"[\\s\\S]*?</button>`)); if (!m || !m[0].includes(Rw.verdicts[PB.reachOf(o).verdict].word)) bad.push(`the board does not draw ${o.id}'s verdict`); }
  report(`publishing: what each of the ${D.publishing.objectives.length} objectives can reach is computed from its best and its evidence, every figure this design holds is the one its quote gives, the simulation starts from the measured floor, and the board draws each verdict`, bad);
}

{
  // The publishing data names only what the store holds: each authority outcome is a fixture's expected outcome, each revision a change the
  // store recorded at its generation.
  const outcomes = new Set(D.active.commands.flatMap((/** @type {any} */ c) => c.fixtures.map((/** @type {any} */ f) => f.outcome)));
  report('publishing: each authority outcome is a fixture\'s, and each revision is a change the store recorded', [
    ...D.publishing.authority.outcomes.filter((/** @type {string} */ o) => !outcomes.has(o)).map((/** @type {string} */ o) => `${o} is no fixture's expected outcome`),
    ...D.publishing.revisions.filter((/** @type {any} */ r) => !D.active.generations.find((/** @type {any} */ g) => g.generation === r.generation)?.changed?.detail?.some((/** @type {any} */ d) => d.id === r.capability)).map((/** @type {any} */ r) => `${r.capability} at ${r.generation} is no change the store recorded`),
  ]);
}

{
  // Readiness (data/readiness.json): every capability the change set and the consumer's needs name is a source here, in the store at the basis,
  // a staged draft or a kernel profile, and every scene's acceptance is a source; as drafted, declaration validation finds exactly the
  // declaration defects, and once they are repaired each behavior defect fails a scene that runs it and each gap is found on its tie;
  // repaired and filled, nothing is found, every scene passes with its end-to-end ties waiting, and none runs on the basis alone, though the
  // basis's own fixtures are marked passing; published (the receipt lost and asked again by the same key), activated and exercised, every
  // scene is ready.
  const bad = [], objectives = RD.objectivesOf(D), have = new Set(Object.keys(D.readySej)), basis = RD.basisIds(D);
  const known = (/** @type {string} */ c) => have.has(c) || basis.has(c) || D.readiness.changeSet.drafts.includes(c) || D.readiness.kernels[c];
  for (const c of [...D.readiness.changeSet.proposed, ...Object.values(D.readiness.needs).flat()]) if (!known(c)) bad.push(`${c} is no source, no capability at ${D.readiness.basis}, no draft and no kernel profile`);
  for (const o of objectives) if (!have.has(o.acceptance)) bad.push(`${o.scene}: its acceptance ${o.acceptance} is no source`);
  let Y = RD.addMissingOf(RD.translateOf(RD.readinessOf(D), D), D);
  const found = RD.compositionOf(D, Y).findings.map((/** @type {any} */ x) => `${x.source}.${x.step}`).sort().join();
  const declared = D.readiness.defects.filter((/** @type {any} */ d) => d.level === 'declaration').map((/** @type {any} */ d) => `${d.source}.${d.step}`).sort().join();
  if (found !== declared) bad.push(`as drafted, validation finds ${found || 'nothing'}, not the declaration defects ${declared}`);
  for (const d of D.readiness.defects.filter((/** @type {any} */ x) => x.level === 'declaration')) Y = RD.repairOf(Y, D, d.id);
  Y = { ...Y, composed: true, ran: true };
  for (const d of D.readiness.defects.filter((/** @type {any} */ x) => x.level === 'behavior')) if (!objectives.some((/** @type {any} */ o) => { const st = RD.standingOf(D, Y, o); return st.state === 'fails' && st.run.steps.some((/** @type {any} */ s) => s.scenario === d.source); })) bad.push(`${d.id} fails no scene that runs ${d.source}`);
  for (const g of D.readiness.gaps) { const o = RD.objectiveOf(D, g.objective), t = RD.standingOf(D, Y, o).ties.find((/** @type {any} */ x) => x.id === g.tie); if (!t?.gap) bad.push(`${g.id}: ${g.objective}.${g.tie} is not found a gap`); }
  for (const d of D.readiness.defects.filter((/** @type {any} */ x) => x.level === 'behavior')) Y = RD.repairOf(Y, D, d.id);
  for (const g of D.readiness.gaps) Y = RD.fillOf(Y, D, g.id);
  const C = RD.compositionOf(D, Y), R = RD.reportOf(D, Y);
  if (C.findings.length) bad.push(`repaired, validation still finds ${C.findings.length}`);
  for (const r of R.rows) if (r.now.state !== 'passes') bad.push(`repaired, ${r.o.scene} ${r.now.state}`);
  if (R.e2e.held) bad.push(`${R.e2e.held} end-to-end ties hold before any activation`);
  if (R.basisReady) bad.push(`${R.basisReady} scenes run on generation ${D.readiness.basis} alone`);
  if (R.basisFixtures.n === 0 || R.basisFixtures.passed !== R.basisFixtures.n) bad.push(`generation ${D.readiness.basis}'s activation marks ${R.basisFixtures.passed} of ${R.basisFixtures.n} fixtures passing`);
  Y = RD.publishOf({ ...Y, reported: true }, D);
  const lost = Y.receipts.at(-1) === null;
  Y = RD.publishOf(Y, D);
  const again = Y.receipts.at(-1);
  if (!lost || again?.status !== 'ALREADY_PUBLISHED' || again.generation !== RD.candidateOf(Y)) bad.push(`the lost publication asked again by its key answers ${again?.status} ${again?.generation}`);
  Y = RD.exerciseOf(RD.activateOf(Y, D));
  if (Y.P.pointer.generation !== RD.candidateOf(Y)) bad.push(`activation leaves the pointer on ${Y.P.pointer.generation}`);
  const Rx = RD.reportOf(D, Y);
  if (Rx.ready !== objectives.length || Rx.e2e.held !== Rx.e2e.n) bad.push(`exercised, ${Rx.ready} of ${objectives.length} ready and ${Rx.e2e.held} of ${Rx.e2e.n} end-to-end ties hold`);
  report(`readiness: ${objectives.length} scenes of ${D.readiness.objective.design}; drafted, the ${D.readiness.defects.length} defects and ${D.readiness.gaps.length} gap are caught at their levels; repaired, all pass and none on ${D.readiness.basis} alone (its ${R.basisFixtures.n} fixtures marked passing, ${R.basisFixtures.empty.length} with no outcome); published once by its key, activated and exercised, all ready`, bad);
}

{
  // Every module the pages import, and every JSON file a module imports, is one the server answers (scripts/serve.mjs moduleFileOf): a module
  // it doesn't serve stops the page in the browser before it draws, and nothing else here runs in a browser to see it.
  const { moduleFileOf } = await import(pathToFileURL(path.join(DESIGN, 'scripts/serve.mjs')).href);
  const base = '/designs/api-catalogue-maintenance/', bad = [], seen = new Set(), queue = ['js/prototype.js', 'js/review.js'].map((m) => base + m);
  while (queue.length) {
    const p = /** @type {string} */ (queue.shift());
    if (seen.has(p)) continue;
    seen.add(p);
    const file = moduleFileOf(p);
    if (!file) { bad.push(`${p} is imported and not served`); continue; }
    if (!p.endsWith('.js')) continue;
    for (const m of fs.readFileSync(file, 'utf8').matchAll(/(?:^|\n)\s*(?:import|export)\b[^'"\n;]*?\bfrom\s*['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)) { const q = m[1] ?? m[2]; if (q.startsWith('.')) queue.push(new URL(q, `http://127.0.0.1${p}`).pathname); }
  }
  report(`the pages' ${seen.size} modules are each one the server answers`, bad);
}

const panelTokens = (/** @type {string} */ sel) => sel.replace(/:not\([^)]*\)/g, '').split(/\s*[>+~ ]\s*/).filter(Boolean).map((c) => ({ classes: [...c.matchAll(/\.([\w-]+)/g)].map((m) => m[1]), attrs: [...c.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]) }));
const seePanels = (/** @type {string} */ html) => { for (const p of D.look.panels) if (!panelSeen.get(p.id) && panelTokens(p.selector).every((c) => c.attrs.every((a) => html.includes(a)) && (!c.classes.length || [...html.matchAll(/class="([^"]*)"/g)].some((m) => c.classes.every((k) => m[1].split(/\s+/).includes(k)))))) panelSeen.set(p.id, true); };
{
  const bad = /undefined|NaN|\[object |\{\w+\|[^}]*\}/;
  const active = D.catalogue.generations.find((/** @type {any} */ g) => g.state === 'active').id;
  for (const id of D.story.scenes) {
    const scene = D.scenes[id];
    const found = [];
    let S = startOf(D, scene);
    const beats = beatsOf(scene);
    /** @type {Record<string, any>} */
    const after = {};
    let screens = 0;
    /** @type {string[]} */
    const sejFound = [];
    for (const [i, b] of beats.entries()) {
      for (const a of b.do) {
        const html = view(S, D);
        seePanels(html);
        // Where a scene adds a command or authors a capability, the SEJ is on the screen it does it from, in colour.
        if (a.click === 'ok' && (S.editor?.id === 'new' || (S.editor?.id === 'fixture' && S.E.circuits[S.editor.key]?._state === 'added') || (S.editor?.make && consumerOf(S, D)?.makes.find((/** @type {any} */ m) => m.id === S.editor.make)?.kind === 'authored')) && !(html.includes('data-sej') && (/class="ca-json"/.test(html) || /class="strip-item" data-strip=/.test(html)))) sejFound.push(`beat ${i + 1} (${b.id}): ${S.editor.id} is committed with no SEJ on the screen`);
        screens += 1;
        const m = bad.exec(html);
        if (m) found.push(`before beat ${i + 1} (${b.id}): the screen draws “${html.slice(Math.max(0, m.index - 60), m.index + 20).replace(/\s+/g, ' ')}”`);
        try { S = act(S, a, D, html); } catch (e) { found.push(`beat ${i + 1} (${b.id}): ${/** @type {Error} */ (e).message}`); break; }
      }
      after[b.id] = S;
      if (found.length) break;
    }
    if (!found.length) { const m = bad.exec(view(S, D)); if (m) found.push(`the last screen draws ${m[0]}`); }
    report(`scene ${id}: all ${beats.length} beats play, every target drawn and enabled, ${screens} screens clean`, found);
    if (!found.length) report(`scene ${id}: every capability it adds or authors shows its SEJ, in colour, where it does it`, sejFound);
    if (found.length) continue;
    // Every step that builds or updates a circuit shows its SEJ transformation, as data: each beat whose action writes SEJ (data/flow.json builds)
    // carries its edits, they apply to the world before it, each changes what it says it does and is drawn under its work by the shared strip,
    // and a typed or pasted expression is exactly its edit's.
    {
      const bad = [], builds = (/** @type {any} */ a) => D.flow.builds.some((/** @type {any} */ v) => Object.entries(v).every(([k, t]) => a[k] === t));
      const kindOf = (/** @type {any} */ e) => D.flow.writings.map((/** @type {any} */ w) => w.as).find((k) => e[k]);
      const fields = new Set(D.flow.writings.map((/** @type {any} */ w) => 'input:' + (w.field ?? D.flow.expression.field)));
      const typed = (/** @type {any} */ e) => textOfWriting(D.flow, { [/** @type {string} */ (kindOf(e))]: e[/** @type {string} */ (kindOf(e))] });
      for (const [i, b] of beats.entries()) {
        if (b.do.some(builds) && !b.sej) bad.push(`beat ${b.id} builds a circuit and carries no edits`);
        if (!b.sej) continue;
        let views = [];
        try { views = stripOfWorld(worldAt(scene, i), worldAt(scene, i + 1), { D: D.engine }); } catch (e) { bad.push(`beat ${b.id}: its edits do not apply: ${/** @type {Error} */ (e).message}`); continue; }
        if (!views.length) bad.push(`beat ${b.id} carries edits that change nothing`);
        const html = stripAt(D, scene, i), drawn = view(after[b.id], D, html);
        if ([...html.matchAll(/class="strip-item" data-strip="([^"]*)"/g)].map((m) => m[1]).join() !== views.map((/** @type {any} */ v) => v.cap).join() || !drawn.includes('data-t="strip"')) bad.push(`beat ${b.id} does not show the strip its edits make under its work`);
        // Each text typed or pasted into a writing's field is the text of one of its edits (a spec's Gherkin, a step's or a fixture's JSON).
        const texts = b.do.filter((/** @type {any} */ a) => fields.has(a.type ?? a.paste)).map((/** @type {any} */ a) => a.text), written = new Set(b.sej.filter(kindOf).map(typed));
        if (texts.some((t) => !written.has(t))) bad.push(`beat ${b.id}: what it types or pastes is not its edits' expressions`);
      }
      // A source a scene starts from for a circuit read from sfx-api is that circuit's operations as read: each naming the port it calls, holding no expression.
      for (const [k, src] of Object.entries(scene.sejWorld ?? {})) {
        const c = D.circuits[k];
        if (c && JSON.stringify(/** @type {any} */ (src).steps) !== JSON.stringify(c.operations.map((/** @type {any} */ o) => ({ name: o.name, provider: o.provider })))) bad.push(`its source for ${k} is not that circuit's operations as read`);
      }
      // Every circuit a beat adds from a template kept as SEJ is written first: the beat creates its source, and the circuit the screens hold is
      // exactly what circuitDocOfSej resolves that source into.
      for (const [i, b] of beats.entries()) {
        const was = i ? after[beats[i - 1].id] : startOf(D, scene), now = after[b.id], world = worldAt(scene, i + 1);
        for (const k of Object.keys(now.E.circuits).filter((x) => !was.E.circuits[x])) {
          const tpl = templateOf(D, now.E.circuits[k]);
          if (!tpl) continue;
          if (!b.sej?.some((/** @type {any} */ e) => e.source === k && e.create)) { bad.push(`beat ${b.id} adds ${k} and creates no source for it`); continue; }
          const held = JSON.stringify(now.E.circuits[k], (key, v) => (key === '_state' || key === '_edits' ? undefined : v));
          if (held !== JSON.stringify(circuitDocOfSej(world[k], { derives: D.engine.sej.derives, ...K.engine.drawn }))) bad.push(`beat ${b.id} adds a circuit for ${k} other than the one its source creates`);
        }
      }
      // A capability its spec begins is scaffolded from it: the world its feature edit leaves is applySejEdits of that edit; a part clicked on its
      // circuit reveals its spec beside its SEJ (linkedRevealHtmlOf); and it ends with no finding between its spec and its SEJ that blocks it.
      for (const [i, b] of beats.entries()) {
        const e = (b.sej ?? []).find((/** @type {any} */ x) => x.feature && !worldAt(scene, i)[x.source]);
        if (e && JSON.stringify(applySejEdits(worldAt(scene, i), [e])[e.source].steps) !== JSON.stringify(applySejEdits({}, [e])[e.source].steps)) bad.push(`beat ${b.id}: its spec scaffolds other than applySejEdits does`);
        const s = after[b.id], src = s.editor?.part && D.flow.tabs.find((/** @type {any} */ t) => t.id === s.editor.tab)?.panels.includes('reveal') ? worldAt(scene, i + 1)[s.editor.declare] : null;
        if (src && !view(s, D).includes(revealHtmlOf(D, circuitDocOfSej(src), s.editor.part, src.feature, src.id))) bad.push(`beat ${b.id}: the part clicked is not revealed with its spec as linkedRevealHtmlOf draws it`);
      }
      for (const [k, src] of Object.entries(worldAt(scene, beats.length))) {
        const dec = Object.values(D.consumers).flatMap((/** @type {any} */ c) => c.declarations ?? []).find((/** @type {any} */ d) => d.id === k);
        for (const x of dec ? specFindingsOf(D, dec, src) : []) if (D.engine.sej.feature.rules[x.rule].level === 'block') bad.push(`it ends with ${k}'s finding ${x.rule} at ${x.at}`);
      }
      if (scene.covers.includes('declare')) {
        // The scene's SEJ ends as each capability it authors is kept (data/sej), and each one its catalogue capability calls is bound into that capability's call step.
        const end = worldAt(scene, beats.length), sorted = (/** @type {any} */ x) => JSON.stringify(x, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([p], [q]) => (p < q ? -1 : 1))) : v));
        for (const dec of Object.values(D.consumers).flatMap((/** @type {any} */ c) => c.declarations ?? []).filter((/** @type {any} */ d) => end[d.id])) {
          if (sorted(end[dec.id]) !== sorted(dec.source)) bad.push(`its edits leave ${dec.id} other than its source, ${dec.declaration.sej.source}`);
          if (dec.bind && end[dec.command]?.steps.find((/** @type {any} */ x) => x.name === dec.bind.step)?.provider !== dec.id) bad.push(`its edits never bind ${dec.id} into ${dec.command}'s ${dec.bind.step} step`);
          // A command written as SEJ ends as its own source: what its circuit was created from, with the capability bound in its call step.
          const m = dec.bind ? Object.values(D.consumers).flatMap((/** @type {any} */ c) => c.makes).find((/** @type {any} */ x) => x.id === dec.command) : null;
          const own = m ? newCommandOf(D, { template: m.template, id: m.id, target: m.target ?? '', domain: m.domain, method: m.method, path: m.path, callers: m.callers }).source : null;
          if (own && sorted(end[dec.command]) !== sorted(own)) bad.push(`its edits leave ${dec.command} other than the source its circuit was created from`);
        }
      }
      report(`scene ${id}: every beat that builds or updates a circuit carries its SEJ edits, each applies and is shown under its work by the shared strip, and what is typed is its edit`, bad);
    }
    // A consumer's scene ends complete: everything it makes is served (commands with their fixtures), nothing is left staged, more of the
    // consumer's use cases can run than when it started, and the last scene of a chain ends with every one ready.
    if (scene.covers.includes('consumer')) {
      const S0 = startOf(D, scene), C = consumerOf(S, D);
      const ready = (/** @type {any} */ s) => C.cases.filter((/** @type {any} */ x) => caseFacts(s, D, C, x.id).ready).length;
      const made = C.makes.filter((/** @type {any} */ m) => statusOf(S0, D, m) === 'open' && statusOf(S, D, m) !== 'open');
      const last = !Object.values(D.scenes).some((/** @type {any} */ s) => s.start.after === id);
      report(`scene ${id}: everything it makes is served, nothing is left staged, and ${ready(S) - ready(S0)} more of ${C.word}'s use cases can run (${ready(S)} of ${C.cases.length})`, [
        ...(made.length ? [] : ['it makes nothing']),
        ...made.filter((/** @type {any} */ m) => statusOf(S, D, m) !== 'served').map((/** @type {any} */ m) => `${m.id} ends ${statusOf(S, D, m)}, not served`),
        ...made.filter((/** @type {any} */ m) => m.kind === 'command' && (commandOf(S.E, m.id)?.fixtures.length ?? 0) !== m.fixtures.length).map((/** @type {any} */ m) => `${m.id} is served without its ${m.fixtures.length} fixtures`),
        ...(S.changes.length + S.found.length ? [`it ends with ${S.changes.length + S.found.length} left staged`] : []),
        ...(ready(S) > ready(S0) ? [] : [`it ends with ${ready(S)} use cases ready, as it started`]),
        ...(last && ready(S) !== C.cases.length ? [`the last scene of its chain ends with ${ready(S)} of ${C.cases.length} use cases ready`] : []),
      ]);
    }
    // A scene that declares a capability starts with its command holding, and ends with the capability served, the command pinned and run to its outcome.
    if (scene.covers.includes('declare')) {
      const { declsOf, declStatus, commandRun } = await import(pathToFileURL(path.join(DESIGN, 'js/declare.js')).href);
      const states = beats.map((/** @type {any} */ b) => after[b.id]);
      const decs = declsOf(D).filter((/** @type {any} */ d) => states.some((s) => declStatus(s, d.id) === 'staged'));
      // The expressions create the circuit, in that order: each is typed or pasted into the editor and resolved, one at a time, and at every beat the circuit drawn is the one the
      // expressions resolved so far create. What is typed is the next expression's own text, and the binding drawn on the bind tab is bindAsProvider's.
      {
        const { declsOf: all, writingsOf, textOf, bindingsOf, docOf } = await import(pathToFileURL(path.join(DESIGN, 'js/declare.js')).href);
        const bad = [];
        let prev = 0;
        for (const [i, s] of states.entries()) {
          const ed = s.editor?.declare ? s.editor : null;
          if (!ed) { prev = 0; continue; }
          const dec = all(D).find((/** @type {any} */ d) => d.id === ed.declare), ws = writingsOf(D.flow, dec), k = Math.min(ed.wrote, ws.length);
          if (ed.wrote - prev > 1) bad.push(`beat ${beats[i].id} resolves ${ed.wrote - prev} expressions at once`);
          if (ed.said) bad.push(`beat ${beats[i].id} resolves something that is not the next expression`);
          for (const a of beats[i].do) if ((a.type || a.paste) && String(a.type ?? a.paste).startsWith('input:expr') && a.text !== textOf(D.flow, ws[prev])) bad.push(`beat ${beats[i].id} types or pastes text that is not the next expression`);
          if (ed.wrote > prev && !beats[i].do.some((a) => a.type || a.paste)) bad.push(`beat ${beats[i].id} resolves an expression that was never typed or pasted`);
          prev = ed.wrote;
          if (ed.tab === 'contract' || ed.tab === 'write') {
            // The circuit drawn is the one the scene's own SEJ creates at that beat: its start world with every beat's edits so far applied.
            const src = worldAt(scene, i + 1)[dec.id], drawn = drawnCircuit(view(s, D)), made = src ? createdBy(src) : null;
            if (made && JSON.stringify({ parts: drawn.parts, wires: drawn.wires }) !== JSON.stringify({ parts: made.parts, wires: made.wires })) bad.push(`beat ${beats[i].id} draws a circuit the ${k} expressions its edits wrote so far do not create`);
          }
          if (ed.tab === 'bind') {
            const html = view(s, D), expected = bindingsOf(s, D, dec);
            const blocks = [...html.matchAll(/data-fractal="(inner|command)" data-step="([^"]+)" data-provider="([^"]+)" data-slot="([^"]+)" data-platform="([^"]+)" data-port="([^"]+)"[\s\S]*?<figure data-before>([\s\S]*?)<\/figure><figure data-after>([\s\S]*?)<\/figure>/g)];
            if (blocks.length !== expected.length) bad.push(`beat ${beats[i].id} draws ${blocks.length} bindings, not the ${expected.length} the capability makes`);
            expected.forEach((e, n) => {
              const b = blocks[n];
              if (!b) return;
              const same = (/** @type {string} */ svg, /** @type {any} */ doc) => JSON.stringify(drawnParts(svg)) === JSON.stringify({ parts: partsOf(doc), wires: layoutCircuit(doc, [], D.engine.look.layout, { edit: false, kernels: D.engine.kernels }).wires.map((/** @type {any} */ w) => `${w.from}>${w.to}`).sort() });
              if (b[1] !== e.kind || b[2] !== e.step || b[3] !== e.binding.provider || b[4] !== e.binding.slot || b[5] !== e.binding.platform || b[6] !== e.binding.port) bad.push(`beat ${beats[i].id} draws ${b[3]} arriving in ${b[4]} through ${b[6]}, not ${e.binding.provider} in ${e.binding.slot} through ${e.binding.port}`);
              if (!same(b[7], e.before) || !same(b[8], e.after)) bad.push(`beat ${beats[i].id} draws a ${e.kind} circuit that is not bindAsProvider of the circuit before and the capability's`);
              if (e.kind === 'inner' && JSON.stringify(e.after) !== JSON.stringify(bindAsProvider(docOf(D.flow, dec), e.step, docOf(D.flow, all(D).find((/** @type {any} */ x) => x.id === e.provider))).doc)) bad.push(`beat ${beats[i].id} binds ${e.provider} other than by bindAsProvider`);
            });
            if (!expected.length && !html.includes('data-fractal="ready"')) bad.push(`beat ${beats[i].id} shows no capability ready to be bound`);
          }
        }
        report(`scene ${id}: each expression is typed or pasted then resolved into the circuit, one at a time, and each capability arrives as a provider through its port as bindAsProvider gives it`, bad);
      }
      report(`scene ${id}: the catalogue capability holds before the capability it calls is declared, then that capability is served, the catalogue capability pinned to its digest and run to its outcome, with nothing left staged`, [
        ...(decs.length ? [] : ['it declares nothing']),
        ...decs.filter((/** @type {any} */ d) => d.providerOf).flatMap((/** @type {any} */ d) => (declStatus(states.at(-1), d.id) === 'served' ? [] : [`${d.id} ends ${declStatus(states.at(-1), d.id)}, not served`])),
        ...decs.filter((/** @type {any} */ d) => !d.providerOf).flatMap((/** @type {any} */ d) => {
          const ran = states.filter((s) => s.ran?.id === d.id), first = ran[0], last = states.at(-1);
          const at = (/** @type {any} */ s) => commandRun(D, s.E.circuits[d.command], d, declStatus(s, d.id) === 'served');
          const pin = last.E.circuits[d.command].operations.find((/** @type {any} */ o) => o.name === d.bind.step)?.binding ?? '';
          return [
            ...(first && at(first).holds ? [] : [`${d.command} was not run, held, before ${d.id} was declared`]),
            ...(declStatus(last, d.id) === 'served' ? [] : [`${d.id} ends ${declStatus(last, d.id)}, not served`]),
            ...(pin.includes('capabilityDigest') ? [] : [`${d.command}'s ${d.bind.step} is not pinned`]),
            ...(last.ran?.id === d.id && at(last).selected === d.run.outcome ? [] : [`${d.command} was not run again to ${d.run.outcome}`]),
            ...(last.changes.length + last.found.length + last.decl.length ? [`${last.changes.length + last.found.length + last.decl.length} changes are left staged`] : []),
          ];
        }),
      ]);
    }
    if (id === 'catalogue') {
      const pub = after.published, done = after.activated;
      const cand = pub?.gens.at(-1);
      const v = cand ? verifyOf(pub, D, cand.id) : null;
      report('scene catalogue: its candidate activates verified, and the rollback puts the pointer back on the active generation', [
        ...(v?.ok ? [] : [`its candidate ${cand?.id} is refused: ${(v?.refusals ?? []).map((/** @type {any} */ r) => r.code).join(', ')}`]),
        ...(v && v.fixtures.length && v.fixtures.every((/** @type {any} */ f) => f.ok) ? [] : ['no fixture held under it']),
        ...(done?.pointer === cand?.id ? [] : [`activation left the pointer on ${done?.pointer}`]),
        ...(S.pointer === active ? [] : [`it ends with the pointer on ${S.pointer}, not ${active}`]),
      ]);
    }
    if (id === 'retire') {
      const retired = beatsOf(scene).flatMap((/** @type {any} */ b) => b.do).map((/** @type {any} */ a) => /^command:(.+)$/.exec(a.click ?? '')?.[1]).filter(Boolean)[0];
      const done = after.activated, served = genOf(done, done.pointer);
      const refusing = findingsOf(S.E, D).filter((/** @type {any} */ f) => f.rule.refuses);
      const publish = targetIn(view(S, D), 'top:publish');
      report('scene retire: its activated catalogue no longer names the retired capability, and its last change set cannot be published', [
        ...(served && !served.commands.includes(retired) ? [] : [`the active catalogue still names ${retired}`]),
        ...(refusing.length ? [] : ['no refusing finding stands at its end']),
        ...(publish?.disabled ? [] : ['Publish is not disabled at its end']),
      ]);
    }
    if (id === 'sql') {
      const S0 = initial(D, scene.start), key = (/** @type {any} */ s) => String(tabOf(s)?.key ?? '');
      const opened = key(after.open), drifted = key(S);
      const made = Object.keys(after.created.X.installed).find((k) => after.created.X.installed[k].created) ?? '';
      const was = objectOf(S0, D, opened)?.digest, first = scriptOf(D, sourceOf(S0, D, opened) ?? '');
      report('scene sql: F5 installs its change, its history puts the source back, its new object stands, and the drift it records clears', [
        ...(objectOf(after.execute, D, opened)?.digest !== was ? [] : [`executing left ${opened} at its original digest`]),
        ...(sourceOf(after['rollback-run'], D, opened) === first ? [] : [`putting it back left ${opened} other than the source it was opened with`]),
        ...(objectOf(after.created, D, made)?.state === 'created' ? [] : [`${made || 'no object'} was not created`]),
        ...(objectOf(S0, D, drifted)?.drift && !objectOf(S, D, drifted)?.drift ? [] : [`${drifted} did not go from changed outside the record to recorded`]),
        ...(S.X.record.length === S0.X.record.length + 5 ? [] : [`the record holds ${S.X.record.length - S0.X.record.length} new changes, not 5 (the change, its rollback, the new procedure, the grant, the recording)`]),
      ]);
    }
    if (id === 'ssms') {
      const t = (/** @type {any} */ s) => tabOf(s);
      const ran = view(after.execute, D), pick = t(after.rows)?.pick, span = pick ? spanOf(pick) : null, csv = after.csv?.fx?.download;
      report('scene ssms: Execute is the square while it runs and cancels it, Shift selects rows, they copy with headers and save whole, and the layout resets', [
        ...(t(after.execute)?.run && targetIn(ran, 'sql:cancel') && !targetIn(ran, 'sql:exec') ? [] : ['while it runs, Execute is not the square that cancels it']),
        ...(t(after.cancel)?.out?.state === 'canceled' && t(after.cancel).out.msgs.some((/** @type {any} */ m) => m.need === 'sql-cancel') ? [] : ['cancelling did not stop it with its need']),
        ...(span?.rows.length === 5 && span.cols.length === t(after.rows).out.grids[0].cols.length ? [] : [`Shift selected ${span?.rows.length ?? 0} whole rows, not 5`]),
        ...(String(after.copy?.fx?.copy ?? '').split('\r\n').length === 6 ? [] : ['Copy with Headers did not copy a header and 5 rows']),
        ...(String(csv?.name ?? '').endsWith('.csv') && String(csv?.text ?? '').trim().split(/\r?\n/).length === t(after.csv).out.grids[0].rows.length + 1 ? [] : ['the CSV is not the whole grid']),
        ...(t(after.text)?.out?.to === 'text' ? [] : ['Results to Text did not print as text']),
        ...(JSON.stringify(after.reset?.Q.ui) === JSON.stringify(uiOf(D)) ? [] : ['Reset Window Layout left the layout changed']),
        ...(String(t(S)?.text ?? '').includes('EXEC @return_value') ? [] : ['Script as Execute did not open its EXEC']),
      ]);
    }
    if (id === 'engineering') {
      const S0 = initial(D, scene.start), file = String(after.cluster?.sel ?? '').replace(/^file:/, ''), ref = String(after.rapid?.sel ?? '').replace(/^cred:/, '');
      report('scene engineering: its file is applied from its plan, its secret is rotated to its next version, and the revision before is served again', [
        ...(fileOf(S, D, file) && fileOf(S, D, file).digest !== fileOf(S0, D, file)?.digest && S.X.receipts[file]?.plan?.length ? [] : [`${file} was not applied from a plan`]),
        ...(secretsOf(S, D).find((/** @type {any} */ x) => x.reference === ref)?.version === D.security.secrets[ref].version + 1 ? [] : [`${ref} is not rotated to its next version`]),
        ...(revisionsOf(S, D).length === revisionsOf(S0, D).length + 1 ? [] : ['no revision was released']),
        ...(S.X.active === S0.X.active ? [] : [`it ends serving revision ${S.X.active}, not ${S0.X.active}`]),
      ]);
    }
    if (S.P) publishingHolds(id, scene, beats, after, S);
    if (S.Y) readinessHolds(id, S);
    // A scene of the estimate says only amounts its screens show: each, cents and all, on the screen its beat leaves.
    const saidOff = !scene.covers.includes('estimate') ? [] : beats.flatMap((/** @type {any} */ b) => [...String(b.say).matchAll(/\$\d+(?:,\d{3})*(?:\.\d+)?/g)].map((m) => [b.id, m[0]]).filter(([bid, amt]) => !view(after[bid], D).includes(amt)).map(([bid, amt]) => `beat ${bid} says ${amt}, which its screen does not show`));
    if (scene.covers.includes('estimate')) report(`scene ${id}: every amount it says is on the screen its beat leaves`, saidOff);
    /** The Pods a side runs, in all. @param {any} s @param {'down' | 'up'} end */
    const podsAt = (s, end) => estimateOf(s, D).scaled.est[end].pods.reduce((a, /** @type {any} */ p) => a + p.n, 0);
    if (id === 'real-prices') {
      const R = D.scale.bill.reads, cmds = [R.via, R.capability];
      /** A line on the bill with a price that is assumed and not read. @param {any} X */
      const unread = (X) => [...X.now.lines, ...X.est.lines].filter((/** @type {any} */ l) => l.on && l.terms.some((/** @type {any} */ x) => x.price.assumed && !x.price.read));
      const X0 = estimateOf(after.disk, D), X1 = estimateOf(S, D);
      report('scene real-prices: the estimate assumes until both capabilities are activated with their fixtures, then reads every Google price, and puts Azure SQL as billed beside Cloud SQL read from Google', [
        ...(!X0.read && unread(X0).length ? [] : ['before the capabilities, the estimate marks nothing as assumed']),
        ...cmds.filter((c) => !activeOf(S)?.commands.includes(c)).map((c) => `${c} is not in the active catalogue`),
        ...cmds.filter((c) => !S.E.commands.find((/** @type {any} */ x) => x.id === c)?.fixtures.length).map((c) => `${c} has no fixture`),
        ...(X1.read ? [] : ['the estimate does not read prices once estimate-gcp-cost is served']),
        ...unread(X1).map((/** @type {any} */ l) => `${l.id} still prices at an assumption`),
        // Today's SQL Server on Azure beside tomorrow's on Cloud SQL: one on each side, Azure's as billed, Cloud SQL's read from Google.
        ...(() => { const X = estimateOf(after.databases, D), az = X.now.lines.find((/** @type {any} */ l) => l.tier === 'data' && l.on), cs = X.est.lines.find((/** @type {any} */ l) => l.tier === 'data' && l.on); return az && cs && az.id !== cs.id && az.terms.every((/** @type {any} */ x) => !x.price.read) && cs.terms.every((/** @type {any} */ x) => x.price.read) ? [] : ['the databases are not Azure as billed today beside Cloud SQL read from Google tomorrow']; })(),
      ]);
    }
    if (id === 'scaled-up') {
      const X5 = estimateOf(after['stage-5'], D), cap = estimateOf(after['most-16'], D).scaled.est.up.pods.find((/** @type {any} */ p) => p.tier === 'request')?.n;
      report('scene scaled-up: today scales neither way, stage 5 scales up past its floor and costs more an hour up than down, and a cap holds the request tier to it', [
        ...(podsAt(after.open, 'up') === podsAt(after.open, 'down') ? [] : ['today scales up']),
        ...(podsAt(after['stage-5'], 'up') > podsAt(after['stage-5'], 'down') && X5.scaled.est.up.hour > X5.scaled.est.down.hour ? [] : ['stage 5 does not scale up past its floor, or costs no more an hour up']),
        ...(cap === 16 ? [] : [`capped at 16, the request tier runs ${cap} Pods at the peak`]),
      ]);
    }
    if (id === 'scaled-down') {
      const h = (/** @type {any} */ s) => estimateOf(s, D).scaled.est.down.hour;
      report('scene scaled-down: each step down costs less an hour, the workers reach zero, too far down raises its finding and the repair clears it', [
        ...(h(after.zero) < h(after.down) && h(after.smaller) < h(after.repair) && h(after.commit) < h(after.smaller) ? [] : ['a step down did not cost less an hour']),
        ...(estimateOf(after.zero, D).scaled.est.down.pods.find((/** @type {any} */ p) => p.tier === 'workers')?.n === 0 ? [] : ['the workers did not scale to zero']),
        ...(estimateOf(after['floor-1'], D).found.length && !estimateOf(after.repair, D).found.length ? [] : ['one Pod at rest raised no finding, or its repair left one standing']),
      ]);
    }
    if (id === 'estimate') {
      // The estimate starts as today; its last change is staged as the estimate had it.
      const X0 = estimateOf(after.estimate, D), last = beats.findLast((/** @type {any} */ b) => b.do.some((/** @type {any} */ a) => a.click === 'stage'));
      const ch = after[last?.id ?? '']?.X.staged.at(-1), was = estimateOf(after[beats[beats.indexOf(last) - 2]?.id ?? ''], D);
      report('scene estimate: it starts as today, and the change it stages carries the estimate\'s values', [
        ...(Math.round(X0.est.month) === Math.round(X0.now.month) && !X0.changed.length ? [] : ['the estimate does not start as today']),
        ...(ch && JSON.stringify(ch.now) === JSON.stringify(was.Q[ch.key]) ? [] : [`the staged change ${ch?.key ?? '(none)'} is not the estimate's values`]),
        ...(estimateOf(S, D).E.basis === 'staged' && estimateOf(S, D).changed.every((/** @type {any} */ c) => c.tier === ch?.key) ? [] : ['the estimate from what is staged is not the staged change']),
      ]);
    }
    if (id === 'scale') {
      const receipts = Object.entries(S.G.receipts), four = D.scale.stages.find((/** @type {any} */ st) => st.n === 4);
      const today = after['load-today']?.G.load, target = S.G.load, peak = (/** @type {any} */ L) => L?.phases.at(-1)?.pods ?? Infinity;
      report('scene scale: every change it stages is applied from its own plan, no finding stands, stage 4\'s exit holds, and the proposed cost needs fewer Pods than today\'s', [
        ...(receipts.length ? [] : ['nothing was applied']),
        ...receipts.filter(([, r]) => !/** @type {any} */ (r).ok || !/** @type {any} */ (r).plan?.length).map(([k]) => `${k} was not applied from its plan`),
        ...(S.X.staged.some((/** @type {any} */ c) => c.area === 'gcp') ? ['a change is left staged'] : []),
        ...findingsAll(S, D).map((/** @type {any} */ r) => `the finding ${r.id} still stands`),
        ...(four && stageMet(after['stage-4-holds'], D, four) && stageMet(S, D, four) ? [] : ['stage 4\'s exit does not hold']),
        ...(today?.cost !== target?.cost && peak(target) < peak(today) ? [] : [`at 10K users the proposed cost needs ${peak(target)} Pods, today's ${peak(today)}`]),
      ]);
    }
  }
}

{
  const css = fs.readFileSync(path.join(DESIGN, 'styles/catalogue.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
  const bad = [...panelSeen].filter(([, s]) => !s).map(([id]) => `the panel ${id} is drawn on no screen the scenes pass through`);
  for (const p of D.look.panels) {
    const axis = p.edge === 'left' || p.edge === 'right' ? 'width' : 'height', last = p.selector.split(/\s*[>+~ ]\s*/).at(-1).replace(/:[\w-]+(\([^)]*\))?/g, '').match(/^[\w-]*(\.[\w-]+)?/)[0];
    if (!rules.some((r) => r.body.includes(`var(${p.variable}`))) bad.push(`no rule sizes the panel ${p.id} by ${p.variable}`);
    for (const r of rules) for (const s of r.sel.split(',')) if (s.trim().split(/\s*[>+~ ]\s*/).at(-1).replace(/:[\w-]+(\([^)]*\))?/g, '').endsWith(last.replace(/^[\w-]*(?=\.)/, ''))) for (const [, prop, v] of r.body.matchAll(/(?:^|;)\s*((?:max-)?(?:width|height))\s*:\s*([^;]+)/g)) if (prop.endsWith(axis) && /\d(px|vh|vw|%)/.test(v) && !v.includes('var(')) bad.push(`${s.trim()} gives the panel ${p.id} a fixed ${prop} (${v.trim()}), not its ${p.variable}`);
  }
  report(`no frozen panels: each of the ${D.look.panels.length} panels data/look.json declares is drawn on a screen the scenes pass through, and the stylesheet sizes it by its variable alone`, bad);
}

// ------------------------------------------------------------------ the reader
{
  const i = process.argv.indexOf('--api');
  const r = spawnSync(process.execPath, [path.join(DESIGN, 'scripts/read.mjs'), ...(i > 0 ? ['--api', process.argv[i + 1]] : []), '--check'], { encoding: 'utf8', cwd: ROOT });
  report('data/catalogue.json and data/circuits are what scripts/read.mjs reads from sfx-api now', r.status === 0 ? [] : (r.stdout + r.stderr).trim().split('\n'));
  const p = spawnSync(process.execPath, [path.join(DESIGN, 'scripts/platform-read.mjs'), ...(i > 0 ? ['--api', process.argv[i + 1]] : []), '--check'], { encoding: 'utf8', cwd: ROOT });
  report('data/platform.json is what scripts/platform-read.mjs reads from sfx-api now', p.status === 0 ? [] : (p.stdout + p.stderr).trim().split('\n'));
}

// The plans written for sfx-platform follow this design: their maps, sections, facts, needs tables and references (docs/integration/README.md).
if (!integrationHolds()) failed++;
console.log(failed ? `${failed} check(s) found something.` : 'Everything holds.');
process.exit(failed ? 1 : 0);
