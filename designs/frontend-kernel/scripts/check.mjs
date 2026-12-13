// @ts-check
/**
 * Every check this design holds, in seconds, with no browser and nothing read live: the data holds its contracts (the bundle throws on the
 * first that fails, the owner's listing and the use cases included); every glyph it names is one of the app's sprite; every need a beat files
 * and every operator's need is in needs.json; each scene's words are written to be heard (src/policy/video-production.json speech); each
 * source carries its feature spec, in step with its SEJ; the SEJ a scene lands is exactly what the writer wrote by rule at the revision it
 * ends at (the scene's own data holds none), with no node left to the model; every circuit the scenes draw stands the frontend kernel over each host provider it
 * calls, by the kernels document scripts/kernels.mjs writes (fresh); the reading by rule (data/mechanics.json) names only operators a kernel
 * evaluates, and every mechanic its rules find in a converted file is written into that file's SEJ; each scene, replayed beat by beat as the player plays it, presses only what the screen draws and ends complete (parity held on the
 * last revision, the file replaced); parity is fresh by digest, its last revision holding on every example at every step; and every
 * fixture, fresh by digest, holds through both runners (the shared engine's fixture law and the frontend kernel's own), each ending where
 * it expects, every source's spec proved by the fixtures its scenarios name.
 *
 *   node designs/frontend-kernel/scripts/check.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { iconNames } from '../../../src/views/workbench/icons.js';
import { measure, said } from '../../../scripts/video/speech.mjs';
import { featureFindingsOf } from '../../circuit-maintenance/js/feature.js';
import { circuitDocOfSej } from '../../circuit-maintenance/js/from-sej.js';
import { layoutCircuit } from '../../circuit-maintenance/js/layout.js';
import { bundle } from './bundle.mjs';
import { DESIGN, writtenOf } from './compose.mjs';
import { validator, sejSchema } from './bundle.mjs';
import { canonical } from '../../circuit-maintenance/js/declaration.js';
import { kernelsDoc } from './kernels.mjs';
import { fixtureRun } from '../js/kernel.js';
import { apply, begin, beatsOf, docFixtures, fixtureRuns, givenOf, initial, runnable, shellHtml, sourcesAt, targets, typeIn, viaOf } from '../js/view.js';

const t0 = Date.now();
const D = JSON.parse(JSON.stringify(bundle()));
const glyphs = new Set(iconNames);
const speech = JSON.parse(fs.readFileSync(path.resolve(DESIGN, '../../src/policy/video-production.json'), 'utf8')).speech.rules;
let n = 0;
const ok = (/** @type {boolean} */ c, /** @type {string} */ m) => { assert(c, m); n++; };

// Glyphs: the data's and every literal the screens draw.
const named = [
  ...D.surface.shell.views.map((/** @type {any} */ v) => v.glyph), D.surface.shell.here.glyph,
  ...Object.values(D.surface.files.states).map((/** @type {any} */ s) => s.glyph),
  ...D.surface.review.rules.map((/** @type {any} */ r) => r.glyph),
  D.kernel.kernel.glyph, ...D.kernel.loop.map((/** @type {any} */ x) => x.glyph), ...D.kernel.hosts.map((/** @type {any} */ h) => h.glyph), ...D.kernel.shapes.map((/** @type {any} */ s) => s.glyph),
  ...D.mechanics.mechanics.map((/** @type {any} */ g) => g.glyph), ...D.uses.map((/** @type {any} */ u) => u.glyph), ...D.inventory.folders.map((/** @type {any} */ f) => f.glyph),
  ...Object.values(D.modules).flatMap((/** @type {any} */ m) => m.live.controls.map((/** @type {any} */ c) => c.glyph)),
  ...Object.values(D.surface.sejFile.kinds).map((/** @type {any} */ k) => k.glyph), ...Object.values(D.surface.sejFile.load.checks).map((/** @type {any} */ k) => k.glyph),
];
for (const f of ['js/view.js', 'js/review.js']) for (const x of fs.readFileSync(path.join(DESIGN, f), 'utf8').matchAll(/icon\('([a-z-]+)'\)/g)) named.push(x[1]);
for (const g of named) ok(glyphs.has(g), `the app has no glyph ${g}`);

// The kernels every circuit draws, and the coverage map holds every provider to, are what scripts/kernels.mjs writes from where each part is kept.
ok(JSON.stringify(JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/kernels.json'), 'utf8'))) === JSON.stringify(kernelsDoc()), 'data/kernels.json is stale; run node designs/frontend-kernel/scripts/kernels.mjs');

// The reading by rule: every SEJ form a rule or a plain read names is an operator the kernel evaluates; and in each converted file, every
// mechanic the rules found is written into its SEJ, by a form one of the rules that found it writes.
const M = D.mechanics, known = new Set(D.cm.kernel.sej.operators.map((/** @type {any} */ o) => o.op));
for (const g of [...M.mechanics, ...M.effects]) for (const r of g.rules) for (const op of r.sej?.op ?? []) ok(known.has(op), `mechanics: ${g.id}/${r.id} writes ${op}, which no kernel evaluates`);
for (const r of M.reads) for (const op of r.op) ok(known.has(op), `mechanics: ${r.node[0]} is read as ${op}, which no kernel evaluates`);
const writes = (/** @type {any} */ r) => [...(r.sej?.op ?? []).map((/** @type {string} */ x) => `op:${x}`), ...(r.sej?.provider ?? []).map((/** @type {string} */ x) => `provider:${x}`), ...(r.sej?.field ?? []).map((/** @type {string} */ x) => `field:${x}`), ...(r.sej?.when ? ['when'] : []), ...(r.sej?.failure ? ['failure'] : [])];
for (const m of /** @type {any[]} */ (Object.values(D.modules))) {
  const written = new Set(Object.values(m.authored).flat().flatMap((/** @type {any} */ e) => e.forms.map((/** @type {any} */ f) => f.form)));
  for (const g of M.mechanics) {
    const rules = g.rules.filter((/** @type {any} */ r) => m.reading.found.some((/** @type {any} */ f) => f.of === g.id && f.rule === r.id));
    if (rules.length) ok(rules.some((/** @type {any} */ r) => writes(r).some((x) => written.has(x))), `${m.id}: ${g.id} was found in ${m.file}, and nothing it writes is in its SEJ`);
  }
}

// Every source the design's writer writes, at every revision of the rules, holds the shared SEJ source contract the engine draws by, and
// the source definition of the schema sfx-platform holds its converted files to (as taken), as a converted file's sources must when they load.
const sourceOk = /** @type {any} */ (validator().getSchema('https://www.sidefx.io/designs/circuit-maintenance/sej-source.draft.json'));
const takenOk = sejSchema().source;
for (const m of /** @type {any[]} */ (Object.values(D.modules))) for (const r of M.writes.revisions) for (const src of Object.values(writtenOf(m.id, r.n).sources)) {
  ok(sourceOk(src), `${m.id}: revision ${r.n} writes ${/** @type {any} */ (src).id}, which breaks the SEJ source contract: ${JSON.stringify(sourceOk.errors?.slice(0, 2))}`);
  ok(takenOk(src), `${m.id}: revision ${r.n} writes ${/** @type {any} */ (src).id}, which the converted files' schema refuses: ${JSON.stringify(takenOk.errors?.slice(0, 2))}`);
}

// Needs: every one a beat files is kept, every beat a need names is a beat, and every operator names its need.
const beatIds = new Set(Object.values(D.scenes).flatMap((/** @type {any} */ s) => beatsOf(s).map((/** @type {any} */ b) => `${s.id}#${b.id}`)));
for (const x of D.needs) for (const b of x.beats) ok(beatIds.has(b), `need ${x.id} names ${b}, which no scene has`);
for (const o of D.kernel.operators) ok(D.needs.some((/** @type {any} */ x) => x.id === o.need), `operator ${o.op} names ${o.need}, not in needs.json`);

for (const [id, scene] of Object.entries(D.scenes)) {
  const beats = beatsOf(scene);
  assert.deepEqual(measure(beats, speech, (x) => said(x, { measured: true })), [], `${id}: narration`);
  n++;

  // Replayed as the player plays it: each beat begins (its SEJ lands), then each part it names is reached (through the place it is on) and
  // pressed, and every part it presses or rests on is one the screen draws.
  let S = initial(D, id);
  const opened = new Set();
  for (let k = 0; k < beats.length; k++) {
    S = begin(D, S, k);
    for (const a of beats[k].do) {
      const t = a.click ?? a.hover ?? a.type;
      if (!t) continue;
      const drawn = () => targets(D, S).has(t) && shellHtml(D, S).includes(`data-t="${t}"`);
      if (!drawn()) { const v = viaOf(D, S, t); if (v) S = apply(D, S, v); }
      ok(drawn(), `${id} beat ${k + 1} (${beats[k].id}) presses ${t}, which the screen doesn't draw`);
      if (a.click) S = apply(D, S, a.click);
      else if (a.type) S = typeIn(S, a.type, a.text);
      if (S.screen === 'doc') opened.add(S.doc);
    }
  }
  if (/** @type {any} */ (scene).loads) { loaded(/** @type {any} */ (scene), opened); continue; }
  const m = /** @type {any} */ (Object.values(D.modules).find((/** @type {any} */ x) => x.scene === id));
  ok(S.approved, `${id} ends with the file not replaced`);
  ok(S.parity === m.revisions.at(-1).n, `${id} ends without parity run on its last revision`);

  // What the scene lands is what the writer wrote by rule, at the revision of the rules it ends at, and nothing was left to the model.
  const sources = sourcesAt(D, S);
  const w = writtenOf(m.id, m.rules);
  const runs = Object.fromEntries(Object.entries(sources).map(([k, v]) => { const { feature, ...x } = /** @type {any} */ (v); return [k, x]; }));
  ok(canonical(runs) === canonical(w.sources), `${id}: the SEJ the scene lands is not what the writer wrote at revision ${m.rules}`);
  ok(!w.holes.length, `${m.id}: the writer left ${w.holes.length} nodes to the model: ${w.holes.map((/** @type {any} */ h) => `line ${h.line} ${h.node}`).join(', ')}`);
  ok(Object.values(m.authored).flat().every((/** @type {any} */ e) => e.forms.every((/** @type {any} */ x) => ['rule', 'read', 'model'].includes(x.by))), `${m.id}: a form is credited to no one`);

  // Every source carries its spec, in step with its SEJ; every circuit stands the frontend kernel over each host provider it calls.
  for (const src0 of Object.values(sources)) {
    const src = { ...src0, examples: m.fixtures.filter((/** @type {any} */ f) => f.source === src0.id).map((/** @type {any} */ f) => ({ label: f.label, given: givenOf(m, f), answers: f.answers, expect: f.expect })) };
    const found = featureFindingsOf(src.feature, src);
    ok(!found.length, `${id}: ${src.id}'s spec and SEJ disagree: ${found.map((f) => f.rule + ' ' + JSON.stringify(f.vars)).join('; ')}`);
    const hosts = (src.steps ?? []).filter((/** @type {any} */ s) => s.provider).map((/** @type {any} */ s) => s.provider);
    const lay = layoutCircuit(circuitDocOfSej(src, { derives: D.cm.sej.derives, namespace: 'sidefx:frontend' }), [], D.cm.look.layout, { edit: false, kernels: D.cm.kernels, kernel: D.kernel.kernel.id });
    for (const h of hosts) ok(D.kernel.profiles[h]?.kernel === D.kernel.kernel.id, `${src.id}: ${h} is not profiled onto the frontend kernel`);
    if (hosts.length) ok(lay.parts.some((/** @type {any} */ p) => p.t === `kernel:${D.kernel.kernel.id}`), `${src.id}: its circuit stands no frontend kernel over its providers`);
  }

  // Parity: fresh by digest, and the last revision holds on every example at every step.
  ok(!m.stale, `${m.id}: parity is stale; run node designs/frontend-kernel/scripts/parity.mjs ${m.id}`);
  // Fixtures: fresh, every outcome of every source proved, each held the same through both runners.
  ok(!m.fixturesStale, `${m.id}: its fixtures are stale; run node designs/frontend-kernel/scripts/fixtures.mjs ${m.id}`);
  const outcomes = Object.values(sources).flatMap((/** @type {any} */ x) => x.outcomes.map((/** @type {any} */ o) => `${x.id}#${o.id}`));
  const shown = fixtureRuns(D, S);
  for (const o of outcomes) ok(shown.some((x) => x.key === o), `${m.id}: no fixture reaches ${o}`);
  const world = runnable(D, sources);
  for (const x of shown) {
    ok(!!x.run?.holds, `${m.id}: "${x.f.label}" doesn't hold by the fixture law: ${x.run?.outcome ?? JSON.stringify(x.run?.caught)}`);
    ok(x.run.steps.filter((/** @type {any} */ st) => st.provider && !st.skipped).every((/** @type {any} */ st) => st.resolution?.kernel === D.kernel.kernel.id), `${m.id}: "${x.f.label}" has a call not resolved by the frontend kernel`);
    const k = await fixtureRun(world[x.f.source], { ...x.f, given: givenOf(m, x.f) }, { contractsOf: (/** @type {string} */ p) => D.kernel.contracts[p] ?? { request: null, answer: null }, resolutionOf: (/** @type {string} */ p) => D.kernel.profiles[p] ?? null, world });
    ok(k.holds && k.outcome === x.run.outcome, `${m.id}: "${x.f.label}" ends at ${k.outcome} through the kernel, ${x.run.outcome} by the fixture law`);
  }
  const last = m.parity.revisions.find((/** @type {any} */ r) => r.n === m.revisions.at(-1).n);
  ok(last?.holds && last.examples.every((/** @type {any} */ e) => e.steps.every((/** @type {any} */ s) => s.same)), `${m.id}: its last revision doesn't hold`);
}
/**
 * A scene that loads converted files ends with every document it loads opened. Every document kept loads as the boot loads it: its seal,
 * its boundary, its pins, its parity and the original it replaced all agree with what it holds, and what the schema it names finds in it
 * is filed as a need on a beat that shows it. Each source the scene opens stands the frontend kernel over every host provider it calls;
 * each fixture that carries its inputs holds here through the kernel, and those that name them by digest are the ones the proof counts.
 * @param {any} scene @param {Set<string>} opened
 */
function loaded(scene, opened) {
  for (const id of scene.loads) ok(opened.has(id), `${scene.id} never opens ${id}`);
  for (const d of /** @type {any[]} */ (Object.values(D.sejFiles))) {
    ok(!(scene.loads.includes(d.id) && d.summary), `${d.id}: opened by the scene, and carried only as a summary`);
    for (const c of d.loads.filter((/** @type {any} */ x) => x.id !== 'contract')) ok(c.holds, `${d.id}: ${c.id} doesn't agree with what the document holds`);
    ok(d.loads.find((/** @type {any} */ x) => x.id === 'contract').holds === !d.findings.length, `${d.id}: the contract check and its findings disagree`);
  }
  const rests = new Set(beatsOf(scene).filter((/** @type {any} */ b) => b.do.some((/** @type {any} */ a) => (a.hover ?? a.click) === 'check:contract')).map((/** @type {any} */ b) => `${scene.id}#${b.id}`));
  if (Object.values(D.sejFiles).some((/** @type {any} */ d) => d.findings.length)) ok(D.needs.some((/** @type {any} */ x) => x.beats.some((/** @type {string} */ b) => rests.has(b))), `${scene.id}: the documents' contract findings are filed as no need on a beat that shows them`);
  for (const id of scene.loads) {
    const d = D.sejFiles[id];
    for (const src of Object.values(d.sources)) {
      const hosts = (/** @type {any} */ (src).steps ?? []).filter((/** @type {any} */ x) => x.provider).map((/** @type {any} */ x) => x.provider);
      const lay = layoutCircuit(circuitDocOfSej(src, { derives: D.cm.sej.derives, namespace: 'sidefx:frontend' }), [], D.cm.look.layout, { edit: false, kernels: D.cm.kernels, kernel: D.kernel.kernel.id });
      for (const h of hosts) ok(D.kernel.profiles[h]?.kernel === D.kernel.kernel.id, `${d.id}: ${h} is not profiled onto the frontend kernel`);
      if (hosts.length) ok(lay.parts.some((/** @type {any} */ p) => p.t === `kernel:${D.kernel.kernel.id}`), `${d.id}: ${/** @type {any} */ (src).id} stands no frontend kernel over its providers`);
    }
    const fx = docFixtures(D, d);
    for (const x of fx.filter((y) => !y.retained)) {
      ok(!!x.run?.holds && x.run.outcome === x.f.expect.outcome, `${d.id}: "${x.key}" doesn't hold through the kernel: ${x.run?.outcome ?? JSON.stringify(x.run?.caught)}`);
      ok(x.run.steps.filter((/** @type {any} */ st) => st.provider && !st.skipped).every((/** @type {any} */ st) => st.resolution?.kernel === D.kernel.kernel.id), `${d.id}: "${x.key}" has a call not resolved by the frontend kernel`);
    }
    ok(d.proof.fixtures === fx.length, `${d.id}: its proof counts ${d.proof.fixtures} fixtures, and it carries ${fx.length}`);
    if (fx.some((y) => y.retained)) ok(d.retained.length > 0, `${d.id}: a fixture names its inputs by digest, and the document retains none`);
  }
}
console.log(`${n} checks held in ${Date.now() - t0} ms.`);
