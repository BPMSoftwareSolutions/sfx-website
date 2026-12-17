// @ts-check
/**
 * Every check this design holds, in seconds, with no browser and nothing read from the estate or a model: the data holds its contracts
 * (the bundle throws on the first that fails); every reference resolves (passages, units, routes, checks, rules, needs, beats, glyphs, the
 * icons the pages draw); every excerpt is the source's text now, by its SHA-256; every reviewed wording keeps its placeholders and the names
 * its passage keeps, and holds every rule that applies to it; every refused alternative is refused by the check it names; each rule's fixtures
 * come out as declared, passages held out of it among them; every revision is projected by the projector itself (project.py, on Python, as
 * the Python kernel runs it) to exactly the wording the catalogue gives; the publish examples carry that wording and its bundle's digest;
 * every capability example reaches the outcome it declares through its kernel, and every circuit stands a kernel over each provider; each
 * scene's words are written to be heard; and each scene, replayed beat by beat as the player plays it, presses only what the screen draws,
 * agrees with seek at every beat and ends complete.
 *
 *   node designs/language-foundry/scripts/check.mjs
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { iconNames } from '../../../src/views/workbench/icons.js';
import { measure, said } from '../../../scripts/video/speech.mjs';
import { sha256 } from '../../circuit-maintenance/js/declaration.js';
import { kernelOfProvider } from '../../circuit-maintenance/js/layout.js';
import { bundle, DESIGN, DESIGNS, read } from './bundle.mjs';
import { apply, begin, beatsOf, circuitOf, complete, seek, targets, typeIn, viaOf } from '../js/view.js';
import { applies, heldBy, sameSlots } from '../js/rules.js';

const D = bundle();
const glyphs = new Set(iconNames);
const speech = JSON.parse(fs.readFileSync(path.resolve(DESIGNS, '../src/policy/video-production.json'), 'utf8')).speech.rules;
let n = 0;
const ok = (/** @type {boolean} */ c, /** @type {string} */ m) => { assert(c, m); n++; };
const g = (/** @type {string} */ x, /** @type {string} */ where) => ok(glyphs.has(x), `${where} wears ${x}, which the app has no glyph for`);

// Glyphs: every one the data names, and every one the pages draw.
for (const p of D.shell.places) g(p.glyph, `place ${p.id}`);
for (const v of D.surface.views) g(v.glyph, `view ${v.id}`);
for (const r of D.surface.review.rules) g(r.glyph, 'review rule');
for (const u of D.uses) g(u.glyph, `use ${u.id}`);
for (const x of [...D.rules.checks, ...D.rules.routes, ...D.rules.rules]) g(x.glyph, x.id);
for (const inv of Object.values(D.inventories)) for (const x of [inv, ...inv.facts, ...inv.units, ...inv.moments]) g(x.glyph, `${inv.id} ${x.id}`);
for (const w of Object.values(D.work)) for (const t of w.turns) g(t.glyph, `${w.id} turn ${t.id}`);
// The camera's controls wear their own glyphs, and each has its words.
for (const k of D.look.camera.controls) { g(k, `camera control ${k}`); ok(!!D.surface.run.cam[k], `camera control ${k} has no words`); }

const checks = new Set(D.rules.checks.map((/** @type {any} */ c) => c.id)), routes = new Set(D.rules.routes.map((/** @type {any} */ r) => r.id));
for (const r of D.rules.routes) if (r.model) ok(D.cm.models.providers.some((/** @type {any} */ m) => m.id === r.model), `route ${r.id} asks ${r.model}, a model circuit maintenance doesn't keep`);

for (const inv of Object.values(D.inventories)) {
  const ids = new Set(inv.passages.map((/** @type {any} */ p) => p.id)), facts = new Set(inv.facts.map((/** @type {any} */ f) => f.id));
  ok(ids.size === inv.passages.length, `${inv.id}: a passage id is used twice`);
  for (const p of inv.passages) {
    ok(p.held, `${inv.id}: ${p.id}'s source changed under its review (${inv.from} ${p.pointer} is no longer sha256 ${p.excerpt.slice(0, 12)}…)`);
    for (const f of p.facts) ok(facts.has(f), `${inv.id}: ${p.id} states ${f}, not among the screen's facts`);
    for (const k of p.keep ?? []) ok(p.text.includes(k), `${inv.id}: ${p.id} keeps “${k}”, which its source doesn't say`);
  }
  for (const m of inv.moments) { ok(!!D.frames[inv.id][m.id].src, `${inv.id}: moment ${m.id} has no page`); ok(ids.has(m.focus), `${inv.id}: moment ${m.id} is about ${m.focus}, no such passage`); }
  const cat = D.catalogues[inv.id];
  ok(!!cat, `${inv.id}: no catalogue`);
  for (const r of cat.revisions) {
    const changed = Object.keys(r.changes);
    ok(!!D.scenes[r.scene], `${inv.id} revision ${r.n}: no scene ${r.scene}`);
    if (r.n === 1) ok([...changed, ...r.kept.ids].sort().join() === [...ids].sort().join(), `${inv.id} revision 1 doesn't decide every passage once: changed or kept`);
    for (const id of [...changed, ...r.kept.ids]) ok(ids.has(id), `${inv.id} revision ${r.n} names ${id}, no such passage`);
    ok(routes.has(r.kept.route), `${inv.id} revision ${r.n}: no route ${r.kept.route}`);
    for (const [id, c] of Object.entries(r.changes)) {
      const p = inv.passages.find((/** @type {any} */ x) => x.id === id), x = /** @type {any} */ (c);
      ok(routes.has(x.route), `${id}: no route ${x.route}`);
      ok(sameSlots(p.text, x.text), `${id}: “${x.text}” changes the placeholders of “${p.text}”`);
      for (const k of p.keep ?? []) ok(x.text.includes(k), `${id}: “${x.text}” drops “${k}”, which the passage keeps`);
      for (const rule of D.rules.rules.filter((/** @type {any} */ y) => applies(y, p.unit, p.role))) ok(heldBy(rule, p, x.text).holds, `${id}: “${x.text}” breaks ${rule.id}`);
      for (const a of x.alternatives ?? []) {
        ok(checks.has(a.refused.check), `${id}: refused by ${a.refused.check}, no such check`);
        if (a.refused.check === 'placeholders') ok(!sameSlots(p.text, a.text), `${id}: “${a.text}” is said to change the placeholders, and doesn't`);
        if (a.refused.check === 'facts') ok(D.rules.rules.some((/** @type {any} */ y) => applies(y, p.unit, p.role) && !heldBy(y, p, a.text).holds), `${id}: “${a.text}” is said to state a fact the passage doesn't have, and no rule finds one`);
      }
    }
  }

  // The projector itself, on every revision: project.py, run by Python as the Python kernel runs it, gives exactly the catalogue's wording.
  const records = inv.passages.map((/** @type {any} */ p) => ({ id: p.id, surface: 'screen', basis: p.basis, source: `${inv.from} ${p.pointer}`, facts: p.facts, before: p.text }));
  const py = (/** @type {any} */ catalog) => {
    const r = spawnSync('python', ['-I', '-B', '-c', `import sys, json; sys.path.insert(0, ${JSON.stringify(DESIGN)}); from project import project\nx = json.loads(sys.stdin.buffer.read().decode('utf-8'))\ntry:\n  sys.stdout.buffer.write(json.dumps({'wording': project(x['records'], x['catalog'])}, ensure_ascii=False).encode('utf-8'))\nexcept ValueError as e:\n  sys.stdout.buffer.write(json.dumps({'refused': str(e)}).encode('utf-8'))`], { input: JSON.stringify({ records, catalog }), encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`project.py didn't run: ${r.error?.message ?? r.stderr}`);
    return JSON.parse(r.stdout);
  };
  const catalogOf = (/** @type {Record<string, string>} */ wording) => Object.fromEntries(inv.passages.map((/** @type {any} */ p) => [p.id, { surface: 'screen', basis: p.basis, source: `${inv.from} ${p.pointer}`, facts: p.facts, wording: wording[p.id], excerptSha256: p.excerpt }]));
  for (const r of cat.revisions) {
    const out = py(catalogOf(D.wording[inv.id][r.n]));
    assert.deepEqual(out, { wording: D.wording[inv.id][r.n] }, `${inv.id} revision ${r.n}: the projector doesn't give the catalogue's wording`);
    n++;
    for (const [id, c] of Object.entries(r.changes)) for (const a of /** @type {any} */ (c).alternatives ?? []) if (a.refused.check === 'placeholders') {
      const refused = py(catalogOf({ ...D.wording[inv.id][r.n], [id]: a.text }));
      ok(/changed placeholders/.test(refused.refused ?? ''), `${id}: the projector doesn't refuse “${a.text}”`);
    }
  }
  // Each revision as publish seals it: the publish example carries its wording, the store and select its digest.
  for (const ex of D.capabilities['publish-surface-wording'].examples.filter((/** @type {any} */ e) => e.answers.store)) {
    const k = ex.given.revision, b = D.bundles[inv.id][k];
    assert.deepEqual(ex.answers.project.wording, D.wording[inv.id][k], `publish “${ex.label}”: the projector's mocked answer isn't revision ${k}'s wording`);
    ok(ex.answers.store.digest === b.digest && ex.answers.select.digest === b.digest, `publish “${ex.label}”: the digest should be ${b.digest}`);
  }
  for (const ex of D.capabilities['select-content-revision'].examples.filter((/** @type {any} */ e) => e.expect.outcome === 'SELECTED')) ok(ex.given.digest === D.bundles[inv.id][ex.given.revision].digest, `select “${ex.label}”: the digest should be ${D.bundles[inv.id][ex.given.revision].digest}`);
}

// The rules: each fixture comes out as declared; some are held out, and some must be refused.
for (const r of D.rules.rules) {
  for (const u of r.applies.units) ok(Object.values(D.inventories).some((/** @type {any} */ i) => i.units.some((/** @type {any} */ x) => x.id === u)), `${r.id} applies to ${u}, no such unit`);
  for (const [i, f] of r.fixtures.entries()) {
    const p = Object.values(D.inventories).flatMap((/** @type {any} */ x) => x.passages).find((/** @type {any} */ x) => x.id === f.passage);
    ok(!!p && applies(r, p.unit, p.role), `${r.id} fixture ${i}: ${f.passage} isn't a passage the rule applies to`);
    ok(heldBy(r, p, f.text).holds === f.holds, `${r.id} fixture ${i}: “${f.text}” ${f.holds ? 'should hold' : 'should be refused'}`);
  }
  ok(r.fixtures.filter((/** @type {any} */ f) => f.heldOut && f.holds).length >= 3, `${r.id}: fewer than three passages held out of it`);
  ok(r.fixtures.some((/** @type {any} */ f) => !f.holds), `${r.id}: no fixture it must refuse`);
  for (const id of r.from) ok(Object.values(D.catalogues).some((/** @type {any} */ c) => c.revisions.some((/** @type {any} */ x) => x.changes[id])), `${r.id} is drawn from ${id}, which no review decided`);
}

// The capabilities: every example reaches its outcome through its kernel; every provider stands under a kernel the circuit draws.
for (const [k, r] of Object.entries(D.runs)) ok(r.holds, `${k} doesn't reach its declared outcome (${r.outcome}${r.caught ? `, caught ${JSON.stringify(r.caught).slice(0, 200)}` : ''})`);
for (const [cap, src] of Object.entries(D.capabilities)) {
  const { lay } = circuitOf(D, cap), parts = new Set(lay.parts.map((/** @type {any} */ p) => p.t));
  for (const p of new Set(src.steps.filter((/** @type {any} */ s) => s.provider).map((/** @type {any} */ s) => s.provider))) {
    const k = kernelOfProvider(D.cm.kernels, /** @type {string} */ (p), D.profiles.kernel);
    ok(!!k && parts.has(`kernel:${k.kernel}`), `${cap}: ${p} stands under no kernel`);
  }
}
const pyProfile = D.profiles.profiles['project-wording'];
ok(sha256(fs.readFileSync(path.resolve(DESIGNS, '..', pyProfile.file), 'utf8').replace(/\r\n/g, '\n')) === pyProfile.digest, `project-wording's profile pins ${pyProfile.digest}, not project.py as it is`);

// The needs and the use cases.
for (const x of D.needs) for (const ref of x.beats) { const [sc, beat] = ref.split('#'); ok(!!D.scenes[sc] && beatsOf(D.scenes[sc]).some((/** @type {any} */ b) => b.id === beat), `need ${x.id} cites ${ref}, no such beat`); }
for (const u of D.uses) { for (const r of u.routes) ok(routes.has(r), `${u.id}: no route ${r}`); if (u.scene) ok(D.scenes[u.scene]?.use === u.id, `${u.id} names scene ${u.scene}, which doesn't play it`); }
ok(new Set(D.uses.map((/** @type {any} */ u) => u.kind)).size >= 4, 'the use cases are fewer than four kinds of writing');

for (const [id, scene] of Object.entries(D.scenes)) {
  const w = D.work[scene.use];
  ok(!!w, `${id} plays ${scene.use}, which has no work`);
  for (const t of w.turns) for (const x of t.shows ?? []) {
    if (x.rule) ok(D.rules.rules.some((/** @type {any} */ r) => r.id === x.rule), `${id} turn ${t.id}: no rule ${x.rule}`);
    if (x.need) ok(D.needs.some((/** @type {any} */ y) => y.id === x.need), `${id} turn ${t.id}: no need ${x.need}`);
    if (x.counts) for (const r of Object.keys(x.counts)) ok(routes.has(r), `${id} turn ${t.id}: no route ${r}`);
  }
  const runs = [...w.turns.map((/** @type {any} */ t) => t.run), w.runs.publish, ...Object.values(w.runs.select ?? {}), w.edit?.run].filter(Boolean);
  for (const r of runs) ok(!!D.runs[`${r.capability}#${r.example}`], `${id}: no example “${r.example}” of ${r.capability}`);
  const beats = beatsOf(scene);
  ok(beats.filter((/** @type {any} */ b) => b.do.some((/** @type {any} */ a) => a.turn)).length === w.turns.length, `${id}: the agent's beats don't take its ${w.turns.length} turns one each`);
  assert.deepEqual(measure(beats, speech, (x) => said(x, { measured: true })), [], `${id}: narration`);
  n++;

  // Replayed as the player plays it: each beat begun, a part not shown reached the way a person reaches it, and then it must be there.
  let s = { ...seek(D, id, 0) };
  for (const [k, b] of beats.entries()) {
    s = begin(D, s, k);
    for (const a of b.do) {
      const t = a.click ?? a.hover ?? a.type;
      if (!t) continue;
      if (!targets(D, s).has(t)) { const v = viaOf(D, s, t); if (v) { ok(targets(D, s).has(v), `${id} beat ${k + 1} ${b.id}: ${t} is reached by ${v}, which isn't on the screen either`); s = apply(D, s, v); } }
      ok(targets(D, s).has(t), `${id} beat ${k + 1} ${b.id}: ${t} isn't on the screen (${s.view}); it shows ${[...targets(D, s)].filter((x) => !x.startsWith('part:')).join(', ')}`);
      if (a.click) s = apply(D, s, a.click);
      else if (a.type) s = typeIn(s, a.type, a.text);
    }
    const back = seek(D, id, k + 1);
    assert.deepEqual({ ...back, at: 0 }, { ...s, at: 0 }, `${id} beat ${k + 1}: seek and replay disagree`);
    n++;
  }
  ok(complete(D, s) && s.done, `${id} doesn't end complete`);
  // The person's own wording is the catalogue's, written by the person.
  if (w.edit) {
    const c = D.catalogues[w.surface].revisions.find((/** @type {any} */ r) => r.n === w.revision).changes[w.edit.passage];
    ok(c?.route === 'person' && c.text === s.form.wording, `${id}: the wording typed isn't revision ${w.revision}'s for ${w.edit.passage}`);
  }
}
ok(read('language-foundry/data/surface.json').shell.rail.includes('foundry'), 'Language foundry is not on the rail');
// The code names roles of data/glyphs.json, never glyphs (circuit maintenance's glyph guard).
{ const { glyphCheck } = await import('../../circuit-maintenance/scripts/glyph-check.mjs'); const found = await glyphCheck(DESIGN); ok(found.length === 0, `every glyph is a role of data/glyphs.json:\n  ${found.join('\n  ')}`); }
console.log(`language foundry: ${n} checks hold`);
