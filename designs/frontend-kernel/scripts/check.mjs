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
 * A scene that inspects a conversion (data/inspections) ends complete: what it ends on is selected with its three answers given, tied exactly,
 * and every case it applied that differs had its first difference opened; a link it opens is one a scene copied. Each inspection's original
 * side is worked out again from its zone's own rule and its tick unit, never read from the original's code: each visit's input is its
 * case's, the page's mocked answers are the instants the rule finds, each return and state is what that rule makes of them, the chip is
 * what the explorer draws from that state, and the read sent is that state as JSON writes it.
 *
 * A scene of a project (data/projects) in the IDE ends complete: the draft is the revision last run, read whole, with nothing found, every
 * fixture ending where it should and saying what it should, every property holding on every path, and the receipt covering the draft where the
 * project runs live; what a press drew is credited to one line each time it is traced; every provider of every circuit it reads stands under its
 * kernel; and the IDE's loop and the frontend kernel's own (js/kernel.js) reach the same state and the same page on every fixture.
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
import { canonical, sha256 } from '../../circuit-maintenance/js/declaration.js';
import { kernelsDoc } from './kernels.mjs';
import { createKernel, fixtureRun } from '../js/kernel.js';
import { commandCircuit, commandRuns } from '../js/catalogue.js';
import { boardOf, circuitFor, here } from '../js/ide.js';
import { composed, readProject, runApp, uiOf, admissionOf } from '../js/project.js';
import { addressOf, answersOf, inspectKey, boardCoherence } from '../js/inspect.js';
import { opFits } from '../../circuit-maintenance/js/draw.js';
import { apply, begin, beatsOf, boardSource, docFixtures, fixtureRuns, givenOf, initial, runnable, shellHtml, sourceBoard, sourcesAt, targets, typeIn, viaOf } from '../js/view.js';
import { holdIntegration, integrationHolds } from '../../../docs/integration/scripts/coverage.mjs';
import { glyphCheck } from '../../circuit-maintenance/scripts/glyph-check.mjs';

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
// The review's: its consumers, questions, comparisons, declarations and decision.
const Cw = D.surface.catalogue, Cd = D.catalogue;
named.push(...Cd.consumers.map((/** @type {any} */ c) => c.glyph), ...Cw.questions.map((/** @type {any} */ q) => q.glyph), ...Object.values(Cw.inspection.groups).map((/** @type {any} */ c) => c.glyph), ...Cd.declarations.map((/** @type {any} */ d) => d.glyph), ...Cd.decision.map((/** @type {any} */ d) => d.glyph));
// The IDE's: its panes, its groups, the steps of a press, its findings, what the agent looked at, and each project's.
named.push(D.ide.view.glyph, ...D.ide.panes.map((/** @type {any} */ p) => p.glyph), ...[D.ide.board.groups, D.ide.path.kinds, D.ide.findings, D.ide.dock.evidence].flatMap((x) => Object.values(x).map((/** @type {any} */ y) => y.glyph)), ...Object.values(D.projects).flatMap((/** @type {any} */ p) => [p.glyph, ...p.operations, ...p.intent.properties].map((x) => (typeof x === 'string' ? x : x.glyph))));
// The code names roles of data/glyphs.json, never glyphs (circuit maintenance's glyph guard), and every role's glyph is the sprite's.
{ const found = await glyphCheck(DESIGN); ok(found.length === 0, `every glyph is a role of data/glyphs.json:\n  ${found.join('\n  ')}`); }
// The inspection's: its view, its three questions and their states, the file's verdicts, the pair and every role.
const Wi = D.inspect;
named.push(Wi.view.glyph, Wi.pair.glyph, ...Object.values(Wi.questions).flatMap((/** @type {any} */ q) => [q.glyph, ...Object.values(q.states).map((/** @type {any} */ x) => x.glyph)]), ...Object.values(Wi.file).map((/** @type {any} */ x) => x.glyph), ...Object.values(Wi.roles).map((/** @type {any} */ x) => x.glyph));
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

// Code in colour (AGENTS.md rule 6): the shared palette's values are set only inside the painter's own frames (.ca-code, .ca-json, .ca-paint,
// .ca-edit-paint, circuit-maintenance/styles/circuit.css), so a token painted outside one falls back to the shell's colours. The tokens a screen
// draws, each inside its frame: the count of those that aren't.
const VOID = new Set(['br', 'wbr', 'input', 'img', 'hr', 'meta', 'link', 'col', 'source', 'area', 'base', 'embed', 'track', 'param']);
const unpainted = (/** @type {string} */ html) => {
  /** @type {{ tag: string, scoped: boolean }[]} */ const stack = [];
  let miss = 0;
  for (const m of html.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*)>/g)) {
    const [, close, tag, attrs] = m, top = stack.at(-1);
    if (close) { const at = stack.map((x) => x.tag).lastIndexOf(tag); if (at >= 0) stack.length = at; continue; }
    const scoped = !!top?.scoped || /class="[^"]*\b(ca-code|ca-json|ca-paint|ca-edit-paint)\b/.test(attrs);
    if (/class="[^"]*\bwb-ls-syn-/.test(attrs) && !scoped) miss++;
    if (!VOID.has(tag.toLowerCase()) && !attrs.endsWith('/')) stack.push({ tag, scoped });
  }
  return miss;
};

/** @type {Set<string>} */ const copied = new Set(), applied = new Set();
for (const [id, scene] of Object.entries(D.scenes)) {
  const beats = beatsOf(scene);
  assert.deepEqual(measure(beats, speech, (x) => said(x, { measured: true })), [], `${id}: narration`);
  n++;

  // Replayed as the player plays it: each beat begins (its SEJ lands), then each part it names is reached (through the place it is on) and
  // pressed, and every part it presses or rests on is one the screen draws.
  let S = initial(D, id);
  const opened = new Set(), firsts = new Set();
  for (let k = 0; k < beats.length; k++) {
    S = begin(D, S, k);
    for (const a of beats[k].do) {
      const t = a.click ?? a.hover ?? a.type ?? a.on;
      if (!t) continue;
      const drawn = () => targets(D, S).has(t) && shellHtml(D, S).includes(`data-t="${t}"`);
      if (!drawn()) { const v = viaOf(D, S, t); if (v) S = apply(D, S, v); }
      ok(drawn(), `${id} beat ${k + 1} (${beats[k].id}) presses ${t}, which the screen doesn't draw`);
      // A key does what its keys say where the focus is: that press must be one the screen draws too.
      const press = a.key ? inspectKey(D, S, a.key, a.on) : null;
      if (a.key) ok(!!press && (press === a.on || targets(D, S).has(press)), `${id} beat ${k + 1} (${beats[k].id}) presses ${a.key} on ${a.on}, which does nothing there`);
      if ((a.click ?? press) === 'first' && S.insp?.applied) firsts.add(S.insp.applied);
      if (a.click === 'link:copy') copied.add(addressOf(D, S));
      if (a.click) S = apply(D, S, a.click);
      else if (press) S = apply(D, S, press);
      else if (a.type) S = typeIn(D, S, a.type, a.text, a);
      if ((a.click ?? press) === 'apply' && S.insp?.applied) applied.add(`${id}|${S.insp.applied}`);
      // A tie pressed on a verification board has both its ends drawn on that board, in view with it.
      if (a.click?.startsWith('tie:')) {
        const tie = S.ide ? boardOf(D, S).ties.find((/** @type {any} */ x) => x.id === t.slice(4)) : Object.values(D.catalogue.boards).flatMap((/** @type {any} */ b) => b.ties).find((/** @type {any} */ x) => x.id === t.slice(4)) ?? (boardSource(D, S) ? sourceBoard(D, S, boardSource(D, S)).ties.find((/** @type {any} */ x) => x.id === t.slice(4)) : null);
        ok(!!tie, `${id} beat ${k + 1} (${beats[k].id}) presses ${t}, which no board on the screen ties`);
        const html = shellHtml(D, S), from = html.indexOf(S.ide ? 'fk-idboard' : 'fk-board'), board = html.slice(from, html.indexOf('</section>', from));
        const marked = new Set([...board.matchAll(/data-tie="([^"]+)"/g)].flatMap((x) => x[1].split(' ')));
        for (const e of tie?.ends ?? []) ok(marked.has(e), `${id} beat ${k + 1} (${beats[k].id}) presses ${t}, and its board draws no ${e}`);
      }
      if (S.screen === 'doc') opened.add(S.doc);
      // What a press drew, traced, opens at the line that drew it.
      if (/^hop:(draw|shows)$/.test(a.click ?? '')) ok(!!S.ide?.hit, `${id} beat ${k + 1} (${beats[k].id}) traces what a press drew, and no one line of the files drew it`);
    }
    // Only a coherent circuit is ever drawn (data/coherence.json): named by its interpretation, every step named, readable whole or
    // drawn as its purposes, every name drawn whole, never empty, its title never a rule's sentence, an identifier or the unknown mark.
    if (S.screen === 'inspect' && S.insp?.mode === 'code') {
      const b = boardCoherence(D, S), C = D.coherence, at = `${id} beat ${k + 1} (${beats[k].id}) draws ${b.circuit}`;
      ok(b.ops >= C.steps, `${at}, an empty circuit`);
      ok(b.interpreted, `${at}, which no interpretation names`);
      ok(!b.unnamed.length, `${at} with ${b.unnamed.length} steps no interpretation names (${b.unnamed.slice(0, 4).join(', ')})`);
      ok(b.covered, `${at} as purposes that don't cover its steps`);
      ok(b.kind === 'composed' || (b.ops <= C.operations && b.decisions <= C.decisions), `${at} whole, ${b.ops} steps and ${b.decisions} decisions, over the bounds`);
      for (const n of b.names) ok(opFits(n.name, n.w), `${at} with ${n.name} cut`);
      ok(b.title !== b.circuit && b.title !== D.inspect.known.mark && !Object.values(D.reader.rules).some((/** @type {any} */ r) => b.title.includes(r.says.split('{')[0].trim())), `${at} titled ${b.title}, not by its interpretation`);
    }
    const bare = unpainted(shellHtml(D, S));
    ok(!bare, `${id} beat ${k + 1} (${beats[k].id}) draws ${bare} code tokens outside the shared palette's frame, so they lose their colour`);
  }
  if (/** @type {any} */ (scene).inspects) { inspected(/** @type {any} */ (scene), S, firsts); continue; }
  if (/** @type {any} */ (scene).loads) { loaded(/** @type {any} */ (scene), opened); continue; }
  if (/** @type {any} */ (scene).reviews) { reviewed(/** @type {any} */ (scene), S); continue; }
  if (/** @type {any} */ (scene).project) { await projected(/** @type {any} */ (scene), S); continue; }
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
  for (const src of Object.values(sources)) heldOnBoard(`${id}: ${/** @type {any} */ (src).id}`, sourceBoard(D, { ...S, screen: 'file', source: /** @type {any} */ (src).id }, src));
  const last = m.parity.revisions.find((/** @type {any} */ r) => r.n === m.revisions.at(-1).n);
  ok(last?.holds && last.examples.every((/** @type {any} */ e) => e.steps.every((/** @type {any} */ s) => s.same)), `${m.id}: its last revision doesn't hold`);
}
/**
 * A source's board, as a scene ends on it: every tie the rules write for it reaches and holds, on one of its fixtures' runs or on the records
 * it keeps, so no tie stands for a check nothing exercises. No tie it writes takes the id of one of the review's ties.
 * @param {string} where @param {any} M
 */
function heldOnBoard(where, M) {
  const review = Object.values(D.catalogue.boards).flatMap((/** @type {any} */ b) => b.ties.map((/** @type {any} */ t) => t.id));
  for (const t of M.ties) ok(!review.includes(t.id), `${where}: its tie ${t.id} takes the id of a tie of the review`);
  for (const r of M.runs ?? []) ok(r.holds && r.outcome === r.expect, `${where}: its fixture "${r.label}" ends at ${r.outcome}, expecting ${r.expect}`);
  for (const t of M.ties) {
    const on = [...(M.runs ?? []).map((/** @type {any} */ r) => r.ties[t.id]), t.reached ? t : null].filter((v) => v?.reached);
    ok(on.length > 0, `${where}: the tie ${t.id} is reached on no run and stands on no record`);
    ok(on.some((v) => v.same), `${where}: the tie ${t.id} holds on no run: ${JSON.stringify(on[0]?.expected)} against ${JSON.stringify(on[0]?.observed)}`);
  }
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
  const rests = new Set(beatsOf(scene).filter((/** @type {any} */ b) => b.do.some((/** @type {any} */ a) => (a.hover ?? a.click) === 'tie:contract')).map((/** @type {any} */ b) => `${scene.id}#${b.id}`));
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
    for (const sid of d.order) { const S1 = { ...initial(D, scene.id), screen: 'doc', doc: d.id, source: sid }; heldOnBoard(`${d.id}: ${sid}`, sourceBoard(D, S1, d.sources[sid])); }
    if (fx.some((y) => y.retained)) ok(d.retained.length > 0, `${d.id}: a fixture names its inputs by digest, and the document retains none`);
  }
}
/**
 * A scene of a project ends complete, and its project runs the same here and in the frontend kernel. @param {any} scene @param {any} S
 */
async function projected(scene, S) {
  const c = here(D, S), P = c.P, I = S.ide, id = scene.id;
  ok(c.R.ok && !c.R.holes.length && c.same, `${id}: it ends on a draft that isn't read whole, or isn't the revision last run`);
  ok(!c.draft.findings.length, `${id}: it ends with something found: ${c.draft.findings.map((/** @type {any} */ f) => f.id).join(', ')}`);
  ok(I.fixtures.length === P.fixtures.length, `${id}: it ends without ${P.fixtures.filter((/** @type {any} */ f) => !I.fixtures.includes(f.id)).map((/** @type {any} */ f) => f.id).join(', ')}`);
  for (const x of c.draft.runs) ok(x.holds, `${id}: "${x.f.label}" doesn't end where it should: ${x.outcome ?? JSON.stringify(x.caught)}`);
  for (const p of c.draft.properties) ok(!p.breaks.length, `${id}: ${p.id} is broken by ${p.breaks.map((/** @type {any} */ b) => b.provider).join(', ')}`);
  if (P.live) ok(!!I.receipt && canonical(I.receipt.admission) === canonical(admissionOf(P, c.R)), `${id}: it ends without a receipt that covers its draft`);
  for (const t of boardOf(D, S).ties) ok(!t.reached || t.same, `${id}: it ends with the tie ${t.id} open`);
  for (const src of Object.values(c.R.sources)) {
    const { lay } = circuitFor(D, P, src), at = new Set(lay.parts.map((/** @type {any} */ p) => p.t));
    for (const p of lay.parts.filter((/** @type {any} */ x) => x.kind === 'provider')) ok(!!p.kernel && at.has(`kernel:${p.kernel}`), `${id}: ${/** @type {any} */ (src).id} stands no kernel over ${p.t}`);
  }
  // Any view takes the whole screen: every other one is out of reach beneath it, what it names is drawn, and put back it is as it was.
  for (const w of Object.keys(D.ide.wide.what)) {
    const on = apply(D, S, `wide:${w}`), html = shellHtml(D, on), under = [...html.matchAll(/<section inert/g)].length, reach = targets(D, on);
    ok(html.includes('class="is-wide ') && under === (w === 'board' ? 3 : 4), `${id}: ${w} given the whole view leaves ${under} views beneath it out of reach`);
    ok(reach.has(`wide:${w}`) && reach.has('run:go') && [...reach].every((t) => html.includes(`data-t="${t}"`)), `${id}: ${w} given the whole view offers what the screen doesn't draw: ${[...reach].filter((t) => !html.includes(`data-t="${t}"`)).join(', ')}`);
    ok(shellHtml(D, apply(D, on, `wide:${w}`)) === shellHtml(D, S), `${id}: ${w} put back leaves the screen another than it was`);
  }
  // The same files, fixtures and presses through the frontend kernel's own loop: the same state, the same page.
  const R = readProject(D, P, I.files), profiles = { ...D.kernel.profiles, ...Object.fromEntries(P.operations.map((/** @type {any} */ o) => [o.provider, { ...P.kernels.profiles[o.provider], profile: o.provider }])) };
  for (const f of P.fixtures) {
    const mine = runApp(D, P, R, f, f.do);
    let tree = /** @type {any[]} */ ([]);
    const answers = Object.fromEntries(P.operations.map((/** @type {any} */ o) => [o.provider, () => f.answers[o.provider]])), count = (/** @type {any[]} */ xs) => xs.reduce((/** @type {number} */ s, x) => s + (typeof x === 'string' ? 0 : 1 + count(x.children ?? [])), 0);
    const kernel = createKernel({ app: R.app, sources: R.sources, profiles, hosts: { ...answers, embody: (/** @type {any} */ q) => { tree = q.view; return { drawn: count(q.view), digest: sha256(canonical(q.view)) }; } }, contracts: { ...D.kernel.contracts, ...P.contracts } });
    for (const v of R.app.views) await kernel.mount(v.region, /** @type {any} */ ({}));
    await kernel.raise(R.shape.kind === 'view' ? 'open' : M.writes.boundary.machine.load, composed(P, f.given));
    const open = new Set();
    for (const t of f.do) { const ui = uiOf(tree, open).get(t.slice(3)); ok(!!ui, `${id}: "${f.label}" presses ${t}, which the kernel's page doesn't draw`); if (ui?.event === 'toggle') { if (ui.data.open) open.add(ui.key); else open.delete(ui.key); } if (ui) await kernel.raise(ui.port, ui.data); }
    ok(canonical(kernel.state()) === canonical(mine.state) && canonical(tree) === canonical(mine.tree), `${id}: "${f.label}" ends on another state or page in the frontend kernel than in the IDE`);
  }
}
/**
 * A scene that reviews ends complete: every question it opened is in the review record with nothing open, and one that opened the inspection
 * ends with the decision reached, every declaration stored in order and the child run once. Then, once for the review: each command is its
 * SEJ under the shared source contract (the bundle holds it), its spec in step with its SEJ and proved by its fixtures; every fixture holds,
 * reaching the outcome it declares through the Node kernel, every outcome reached by one; the bound provider's call is resolved by its
 * profile, every other through the generic capability invocation; every circuit stands the kernel over each provider; the declarations
 * carry each other's digests in order; the receipt is the digest of the selection over every page; and the decision is the first row whose
 * facts hold.
 * @param {any} scene @param {any} S
 */
function reviewed(scene, S) {
  const C = D.catalogue, html = shellHtml(D, S);
  const opened = new Set(beatsOf(scene).flatMap((/** @type {any} */ b) => b.do.map((/** @type {any} */ a) => a.click ?? '')).filter((/** @type {string} */ t) => t.startsWith('q:')).map((/** @type {string} */ t) => t.slice(2)));
  for (const q of opened) {
    const rec = q === 'inspection' ? ['inspection', 'declare'] : q === 'trace' ? ['trace'] : [q];
    for (const r of rec) ok(html.includes(`data-t="record:${r}"`), `${scene.id}: it opened ${q}, and the record holds no ${r}`);
  }
  ok(!html.includes('fk-differs'), `${scene.id}: it ends with a comparison that differs`);
  if (opened.has('inspection')) {
    ok(S.selRead && C.boards.inspection.ties.every((/** @type {any} */ t) => S.checked.includes(t.id)), `${scene.id}: it ends before every tie of the inspection was checked`);
    ok(C.declarations.every((/** @type {any} */ d) => S.declared.includes(d.id)) && S.fx?.declare != null, `${scene.id}: it ends with the parser not declared and run`);
  }
  if (opened.has('activation')) ok(S.fxRan.some((/** @type {string} */ x) => x.startsWith('activation:') && C.boards.activation.runs[Number(x.split(':')[1])].outcome === 'ACTIVATED'), `${scene.id}: it ends before the change was activated and verified`);
  if (opened.has('request')) { const ran = S.fxRan.filter((/** @type {string} */ x) => x.startsWith('request:')); ok(ran.length > 0 && ran.every((/** @type {string} */ x) => C.boards.request.runs[Number(x.split(':')[1])].holds), `${scene.id}: it ends with a request not run to the end its fixture expects`); }
}
{
  const C = D.catalogue;
  const runs = commandRuns(D);
  for (const src of /** @type {any[]} */ (Object.values(C.commands))) {
    const mine = runs.filter((x) => x.source === src.id);
    const found = featureFindingsOf(src.feature, src, { runs: Object.fromEntries(mine.map((x) => [x.label, x.run])), specs: Object.fromEntries(Object.values(C.commands).map((/** @type {any} */ x) => [x.id, x.feature])) });
    ok(!found.length, `${src.id}: its spec and SEJ disagree: ${found.map((f) => f.rule + ' ' + JSON.stringify(f.vars)).join('; ')}`);
    for (const o of src.outcomes) ok(mine.some((x) => x.run.holds && x.run.outcome === o.id), `${src.id}: no fixture reaches ${o.id}`);
    for (const x of mine) {
      ok(x.run.holds, `${src.id}: "${x.label}" doesn't hold through the kernel: ${x.run.outcome ?? JSON.stringify(x.run.caught)}`);
      for (const st of x.run.steps.filter((/** @type {any} */ y) => y.provider && !y.skipped)) {
        const r = st.resolution ?? {};
        ok(r.kernel === C.bound.kernel, `${src.id}: "${x.label}" calls ${st.provider} outside the ${C.bound.kernel} kernel`);
        ok(st.provider === C.bound.provider ? r.profile === C.profile.host.providerProfileId && r.digest === C.program.digest : r.through === 'generic-capability-invocation', `${src.id}: "${x.label}" resolves ${st.provider} by the wrong route`);
      }
    }
    const { lay } = commandCircuit(D, src.id);
    const provs = lay.parts.filter((/** @type {any} */ p) => p.kind === 'provider');
    ok(provs.length > 0 && provs.every((/** @type {any} */ p) => p.kernel === C.bound.kernel), `${src.id}: a provider stands under no ${C.bound.kernel} kernel`);
    ok(lay.parts.some((/** @type {any} */ p) => p.t === `kernel:${C.bound.kernel}`), `${src.id}: its circuit stands no kernel`);
  }
  // The declarations carry each other's digests in order, and the binding the provider's.
  const by = Object.fromEntries(C.declarations.map((/** @type {any} */ d) => [d.id, d]));
  ok(by['frontend-parser-v1-binding'].definition.provider.digest === by['frontend-parser-v1-provider'].digest && by['frontend-parser-v1-provider'].definition.dependency.digest === by['frontend-parser-v1-dependency'].digest && by['frontend-parser-v1-port'].definition.implementation.digest === by['frontend-parser-v1-dependency'].digest, 'catalogue: the declarations don\'t carry each other\'s digests');
  ok(C.profile.host.providerProfileDigest === by['frontend-parser-v1-provider'].digest, 'catalogue: the profile is not the provider declared');
  const I = C.inspection;
  ok(I.receipt.count === I.keys && I.observed.count === I.keys && I.receipt.digest === I.observed.digest, 'catalogue: the receipt is not the selection over every page');
  ok(I.decided.id === C.decision.find((/** @type {any} */ d) => (d.reported === '*' || d.reported === I.reported) && Object.entries(d.if).every(([k, v]) => I.facts[k] === v))?.id, 'catalogue: the decision is not the first row whose facts hold');
  // The inspection's verification (the first check) is held to the review's table: every fixture of it ends at the outcome of the first row
  // its compared facts meet.
  for (const id of C.checks.slice(0, 1)) for (const x of runs.filter((r) => r.source === id)) {
    const val = (/** @type {string} */ n) => x.run.steps.find((/** @type {any} */ st) => st.name === n)?.value, facts = val('compare'), reported = val('decide')?.reported;
    const row = C.decision.find((/** @type {any} */ d) => (d.reported === '*' || d.reported === reported) && Object.entries(d.if).every(([k, v]) => facts?.[k] === v));
    ok(row && row.outcome === x.run.outcome, `${id}: "${x.label}" ends at ${x.run.outcome}, and the table decides ${row?.outcome}`);
  }
  ok(C.trace.evals.find((/** @type {any} */ e) => e.id === 'zero')?.value === 0, 'catalogue: the traced step doesn\'t keep a frame at zero');
  // Every board's tie-out holds: the trace's (an example tells the traced rule from its rival among them), which parser runs, and whether it
  // read the file (its digest computed again from the source the request carried). A tie's ends are parts the board marks.
  // A board its fixtures drive: every fixture reaches the outcome it declares, and one that ends in success differs on no tie it reached, so
  // no tie can pass a run its check should have stopped.
  for (const [q, b] of Object.entries(C.boards)) for (const r of /** @type {any[]} */ (b.runs ?? [])) {
    ok(r.holds && r.outcome === r.expect, `catalogue: the ${q} board's fixture "${r.label}" ends at ${r.outcome}, expecting ${r.expect}`);
    const ok2 = C.commands[b.command].outcomes.find((/** @type {any} */ o) => o.id === r.outcome)?.classification === 'success';
    if (ok2) for (const [id, t] of Object.entries(/** @type {Record<string, any>} */ (r.ties))) ok(!t.reached || t.same, `catalogue: the ${q} board's ${id} tie differs on "${r.label}", which ends in success`);
  }
  // A board's tie checks something: it is reached and holds on some run (a tie about some runs only, a rollback say, is off the rest), and a
  // board no fixture drives holds every tie as it stands.
  for (const [q, b] of Object.entries(C.boards)) for (const t of /** @type {any[]} */ (b.ties)) {
    if (!b.runs) { ok(t.same, `catalogue: the ${q} board's ${t.id} tie differs: ${JSON.stringify(t.expected)} against ${JSON.stringify(t.observed)}`); continue; }
    ok(b.runs.some((/** @type {any} */ r) => r.ties[t.id]?.reached && r.ties[t.id].same), `catalogue: the ${q} board's ${t.id} tie holds on no run`);
  }
  // Activation: each generation's digest covers what it adds and the one before it; every case is paired with a distinct observation in the
  // candidate generation and matches; the receipt is the candidate as a fresh read finds it. Each stage is held on its board, run by run.
  const A = C.activation, Gs = A.generations;
  Gs.forEach((/** @type {any} */ g, /** @type {number} */ i) => ok(g.digest === sha256(canonical({ n: g.n, previous: g.previous, adds: g.adds })) && (i === 0 || g.previous === Gs[i - 1].digest), `catalogue: generation ${g.n} doesn't chain to the one before it`));
  ok(A.pairs.length === C.cases.reduce((/** @type {number} */ a, /** @type {any} */ g) => a + g.count, 0) && A.pairs.every((/** @type {any} */ p) => p.same && p.observed?.generation === C.generations.candidate.n), 'catalogue: a case is unmatched or observed outside the candidate generation');
  ok(new Set(A.pairs.map((/** @type {any} */ p) => p.observed.run)).size === A.pairs.length && new Set(A.pairs.map((/** @type {any} */ p) => `${p.observed.command}#${p.observed.position}`)).size === A.pairs.length, 'catalogue: two cases share an observation');
  ok(A.receipt.generation === A.fresh.generation && A.receipt.digest === A.fresh.digest && A.fresh.digest === Gs.at(-1).digest && A.receipt.status === 'ACTIVATED' && !A.receipt.failures.length, 'catalogue: the receipt is not the candidate a fresh read finds');
}
// A link an inspection scene opens is one a scene copied.
for (const sc of /** @type {any[]} */ (Object.values(D.scenes))) if (sc.opens) ok(copied.has(sc.opens), `${sc.id} opens a link no scene copied: ${sc.opens}`);
for (const I of /** @type {any[]} */ (Object.values(D.inspections))) originalSide(I);

/**
 * An inspection scene ends complete: what it ends on is selected, all three questions answered, tied exactly, and every case it applied
 * that differs had its first difference opened. @param {any} scene @param {any} S @param {Set<string>} firsts
 */
function inspected(scene, S, firsts) {
  ok(S.screen === 'inspect' && !!S.insp.sel && !S.insp.sel.none, `${scene.id} ends with nothing selected`);
  const A = answersOf(D, S);
  ok(!!A.saved && !!A.where && !!A.agree, `${scene.id} ends without its three answers`);
  ok(S.insp.precision === 'exact' && A.where?.id === 'exact', `${scene.id} ends on a selection that isn't tied exactly`);
  const I = D.inspections[scene.inspects];
  for (const k of [...applied].filter((x) => x.startsWith(`${scene.id}|`)).map((x) => x.split('|')[1])) {
    const c = I.cases.find((/** @type {any} */ x) => x.id === k);
    if (c.first >= 0) ok(firsts.has(k), `${scene.id} applies ${k}, which differs, and never opens its first difference`);
  }
}
/**
 * The original's side of every case, worked out again from the zone's own rule and the tick unit: never read from the original's code.
 * @param {any} I
 */
function originalSide(I) {
  const T = I.ticks, epoch = Date.parse(T.epoch);
  const instants = (/** @type {string} */ s, /** @type {any} */ z) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/.exec(s.trim());
    if (!m) return [];
    const [y, mo, d, h, mi, se] = m.slice(1).map(Number), wall = Date.UTC(y, mo - 1, d, h, mi, se);
    const nth = (/** @type {any} */ w) => { const first = new Date(Date.UTC(y, w.month - 1, 1)).getUTCDay(); return Date.UTC(y, w.month - 1, 1 + ((7 - first) % 7) + 7 * (w.sunday - 1), w.hour); };
    const on = nth(z.rule.starts) - z.standard * 60000, off = nth(z.rule.ends) - z.daylight * 60000;
    const at = (/** @type {number} */ t) => (t >= on && t < off ? z.daylight : z.standard);
    return [...new Set([z.daylight, z.standard].map((o) => wall - o * 60000).filter((t) => at(t) === (wall - t) / 60000))].sort((a, b) => a - b).map((t) => (t - epoch) * T.perMs);
  };
  const pad = (/** @type {number} */ x, w = 2) => String(x).padStart(w, '0');
  const iso7 = (/** @type {number} */ t) => { const ms = Math.floor(t / T.perMs), dt = new Date(epoch + ms), frac = dt.getUTCMilliseconds() * T.perMs + (t - ms * T.perMs); return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}T${pad(dt.getUTCHours())}:${pad(dt.getUTCMinutes())}:${pad(dt.getUTCSeconds())}.${pad(frac, 7)}Z`; };
  const typedOf = (/** @type {any} */ v) => (v === null ? { type: 'null' } : Number.isNaN(v) ? { type: 'NaN' } : { type: 'number', value: v });
  const same = (/** @type {any} */ a, /** @type {any} */ b) => a.type === b.type && JSON.stringify(a.value ?? null) === JSON.stringify(b.value ?? null);
  const valueOf = (/** @type {any} */ t) => (t.type === 'null' ? null : t.type === 'NaN' ? NaN : t.value);
  for (const c of I.cases) {
    const z = I.zones[c.zone], given = { from: c.from, to: c.to }, ret = /** @type {Record<string, any>} */ ({});
    for (const v of c.visits) {
      ok(v.given.s === /** @type {any} */ (given)[v.id], `${I.id}: ${c.id}'s visit ${v.id} reads ${JSON.stringify(v.given.s)}, and the case's ${v.id} is ${JSON.stringify(/** @type {any} */ (given)[v.id])}`);
      const xs = v.given.s ? instants(v.given.s, z) : null;
      ret[v.id] = xs === null ? null : xs.length ? xs[0] : NaN;
      // The page's mocked answers are the instants the rule finds.
      const A = v.answers;
      if (A['read-14']) ok(A['read-14'].value.item === xs?.length, `${I.id}: ${c.id}'s ${v.id} mocks xs.length as ${A['read-14'].value.item}, and the zone's rule finds ${xs?.length}`);
      if (A['read-23']) ok(A['read-23'].value.item === xs?.[0], `${I.id}: ${c.id}'s ${v.id} mocks xs[0] as ${A['read-23'].value.item}, and the zone's rule finds ${xs?.[0]}`);
      for (const o of c.observations.filter((/** @type {any} */ x) => x.visit === v.id)) {
        if (o.kind === 'return') ok(same(o.original, typedOf(ret[v.id])), `${I.id}: ${c.id}'s ${o.id} says the original returned ${JSON.stringify(o.original)}, and the zone's rule makes ${ret[v.id]}`);
        if (o.step === 'read-14') ok(same(o.original, typedOf(xs?.length ?? null)), `${I.id}: ${c.id}'s ${o.id} isn't the number of instants the rule finds`);
        if (o.step === 'read-23') ok(same(o.original, typedOf(xs?.[0] ?? null)), `${I.id}: ${c.id}'s ${o.id} isn't the first instant the rule finds`);
      }
    }
    const obs = (/** @type {string} */ id) => c.observations.find((/** @type {any} */ x) => x.id === id);
    for (const side of ['original', 'sej']) {
      const from = side === 'original' ? ret.from : valueOf(obs('state-from')[side]), to = side === 'original' ? ret.to : valueOf(obs('state-to')[side]);
      if (side === 'original') { ok(same(obs('state-from').original, typedOf(from)) && same(obs('state-to').original, typedOf(to)), `${I.id}: ${c.id}'s original state isn't what read returned`); }
      // The chip the explorer draws from that state, and the read it sends: the state as JSON writes it.
      const chip = obs('chip')[side], drawn = from != null || to != null;
      ok(drawn ? chip.type === 'string' && chip.value === `Admitted from ${from == null ? '…' : iso7(from)} to ${to == null ? '…' : iso7(to)}` : chip.type === 'absent', `${I.id}: ${c.id}'s ${side} chip isn't what the explorer draws from its state`);
      ok(JSON.stringify(obs('request')[side].value.time) === JSON.stringify({ field: 'admitted', from, to }), `${I.id}: ${c.id}'s ${side} read isn't its state as JSON writes it`);
    }
  }
}
// The plans written for sfx-platform follow this design: their maps, sections, facts, needs tables and references (docs/integration/README.md).
holdIntegration();
console.log(`${n} checks held in ${Date.now() - t0} ms.`);
