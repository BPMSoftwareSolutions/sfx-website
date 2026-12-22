// @ts-check
/**
 * The foundry's checks, in seconds. The bundle holds every document to its contract (every SEJ source to circuit maintenance's, every
 * feature spec to its contract) and runs every case on every writing through the Java kernel; then this holds what the design promises:
 *
 *   - approve() is written by rule: no hole at either revision of the rules, one form the model read at revision 1 and none at revision 2,
 *     and every step and outcome credited to a rule, a plain read, the model or the module boundary, with the lines it was read from;
 *   - every file of the repository is placed in exactly one area;
 *   - the modules are faithful: each writing at a revision of the rules ends every case where the method written whole does, and the merge
 *     writes the session check once; at revision 1 exactly the cases that taught the learned rule differ, and at revision 2 every case holds
 *     and every outcome is reached;
 *   - the replacement keeps the method's annotations and head, and pins the composition's digest;
 *   - approve()'s flow is whole, upstream to downstream (docs/scenario-driven-architecture.md): every product a module requires is the
 *     experience's input or one an earlier module establishes, every product is consumed downstream but the result its consumer requires,
 *     and the cases that protect the experience are the method's own; on every case at most one admission is attempted, each after its
 *     claim, and an end the rows can hold is retained before it is returned; and the claim's race, explored over every interleaving of its
 *     contenders, lets at most one send, where the unconditional claim (the negative control) lets more;
 *   - the experience is the first upstream contract (docs/scenario-driven-architecture.md): every scene has a feature file of its own
 *     (data/features), every beat is one of its scenarios by id, its caption written from that scenario's Given, When and Then with the
 *     providers that drive its effects marked, and its evidence (`shows`) drawing all three from the state with captions off; the features
 *     name nothing of the example repository; every downstream consumer, the agent and the model included, holds a consumer contract, each
 *     on a path from a feature's input to an outcome, and every side of the service and every provider is met by a need;
 *   - every glyph the data names is one of the app's sprite;
 *   - every scene: replayed as the player plays it, each part a beat names is on the screen at that beat (reached the way a person reaches
 *     it); the agent's words name only the bundle's facts; its narration is written to be heard (src/policy/video-production.json speech);
 *     it ends complete, at the state it declares (`ends`); every need names beats that exist; a tie pressed opens on its drawing, over
 *     its ends, never in a band between panels;
 *   - every box the shell's sheet and this design's sheet give a fixed size holds its words as circuit maintenance's data/fit.json and this
 *     design's say (circuit maintenance's js/fit.js), read from the sheets with no browser;
 *   - the integration plans written for sfx-platform still hold (docs/integration).
 *
 *   node designs/sidefx-foundry/scripts/check.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { bundle, DESIGN, DESIGNS } from './bundle.mjs';
import { beatsOf, begin, apply, initial, targets, typeIn, typedOf, viaOf, shellHtml, visualData } from '../js/view.js';
import { visualFindings } from '../../circuit-maintenance/js/visual.js';
import { captionOf } from '../../circuit-maintenance/js/feature.js';
import { captionHtml } from '../../language-foundry/js/player.js';
import { measure, said } from '../../../scripts/video/speech.mjs';

const ROOT = path.resolve(DESIGNS, '..');
let n = 0;
/** @param {any} cond @param {string} msg */
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };
const t0 = Date.now();
const D = bundle();
n++;

// ---------------------------------------------------------------- written by rule
for (const [id, w] of Object.entries(D.writings)) {
  ok(w.holes.length === 0, `${id}: holes ${JSON.stringify(w.holes)}`);
  ok((w.forms.model ?? 0) === (w.rules === 1 ? 1 : 0), `${id}: the model read ${w.forms.model ?? 0} forms`);
  for (const [sid, src] of Object.entries(w.sources)) {
    const cr = w.credits[sid];
    for (const st of /** @type {any} */ (src).steps) ok(!!cr[`operation:${st.name}`], `${id}/${sid}: step ${st.name} is credited to nothing`);
    for (const oc of /** @type {any} */ (src).outcomes) ok(!!cr[`outcome:${oc.id}`] || oc.classification === 'success', `${id}/${sid}: outcome ${oc.id} is credited to nothing`);
  }
}

// ---------------------------------------------------------------- every file accounted for
ok(D.measures.placed === D.measures.files, `placed ${D.measures.placed} of ${D.measures.files}`);
ok(D.repository.areas.reduce((a, /** @type {any} */ x) => a + x.count, 0) === D.repository.files, 'every file in exactly one area');

// ---------------------------------------------------------------- faithful modules, and the rule the differences taught
for (const w of Object.values(D.writings)) for (const k of D.cases.cases) {
  const whole = D.runs[`r${w.rules}-b1`][k.id].observed, mine = D.runs[w.id][k.id].observed;
  ok(JSON.stringify(whole) === JSON.stringify(mine), `${w.id}: ${k.id} ends otherwise than the method written whole`);
}
const learned = D.rules.revisions.find((/** @type {any} */ r) => r.learned);
ok(D.parity['r1-b3'].differ.includes(learned.case), `the case that taught ${learned.learned} differs at revision 1`);
ok(D.parity['r2-b3'].differ.length === 0, `every case holds at revision 2: ${D.parity['r2-b3'].differ.join(', ')}`);
ok(D.parity['r2-b3'].reached.length === D.parity['r2-b3'].outcomes.length, 'every outcome reached at revision 2');
ok(D.measures.structure['r2-b3'].sites === 1 && D.measures.structure['r2-b1'].sites === 3, 'the merge writes the session check once');

// ---------------------------------------------------------------- the replacement
const R = D.replacement;
const head = D.code.lines.slice(R.lines[0] - 1, D.code.method.line).join('\n');
ok(R.after.startsWith(head.slice(0, head.lastIndexOf('{')).trimEnd()), 'the replacement keeps the annotations and the head');
ok(/^sha256:[0-9a-f]{64}$/.test(R.pins.doc[D.writings['r2-b3'].root].digest), 'the composition is pinned by digest');

// ---------------------------------------------------------------- approve()'s flow is whole, upstream to downstream
{
  const X = D.boundary.experience, mods = D.boundary.revisions.find((/** @type {any} */ r) => r.modules && r.modules.every((/** @type {any} */ m) => m.establishes)).modules;
  const made = new Set([X.input]), used = new Set();
  for (const m of mods) {
    for (const p of m.requires) ok(made.has(p), `${m.id} requires ${p}, which neither the experience nor an earlier module establishes`);
    ok(!made.has(m.establishes), `${m.id} establishes ${m.establishes} again`);
    made.add(m.establishes); m.requires.forEach((/** @type {string} */ p) => used.add(p));
  }
  ok(JSON.stringify([...made].filter((p) => !used.has(p))) === JSON.stringify([X.result]), `every product but ${X.result} is consumed downstream: ${[...made].filter((p) => !used.has(p)).join(', ')} are not`);
  const cases = new Map(D.cases.cases.map((/** @type {any} */ k) => [k.id, k.original]));
  for (const p of X.protects) ok(cases.has(p), `the experience is protected by ${p}, which is no case of the method`);
  // Over every case: at most one attempt, each after its claim (every retained row set starts at the one claim), and an end the rows can
  // hold retained as the last row before it is returned.
  const claims = new Set([...cases.values()].filter((o) => o.rows.length).map((o) => o.rows[0])), states = new Set([...cases.values()].flatMap((o) => o.rows));
  ok(claims.size === 1, `every retained row set starts at one claim, not ${[...claims].join(', ')}`);
  for (const [id, o] of cases) {
    ok(o.admissions <= 1 && (o.admissions === 0 || o.rows.length > 0), `${id} attempts ${o.admissions} admissions${o.rows.length ? '' : ' without a claim'}`);
    if (states.has(o.ends)) ok(o.rows.at(-1) === o.ends, `${id} returns ${o.ends} without retaining it`);
  }
  // The claim's race, explored whole within its bounds: every order of the contenders' steps, each contender's in its own order.
  const B = D.boundary.bounded;
  ok(mods.some((/** @type {any} */ m) => m.id === B.module), `the bounded exploration is of ${B.module}, which is no module`);
  const who = Array.from({ length: B.contenders }, (_, i) => i), orders = new Set();
  (function perm(/** @type {number[]} */ left, /** @type {number[]} */ seq) { if (!left.some((x) => x > 0)) return orders.add(seq.join('')); left.forEach((x, i) => { if (x > 0) perm(left.map((y, j) => (j === i ? y - 1 : y)), [...seq, i]); }); })(who.map(() => B.steps.length), []);
  const sends = (/** @type {string} */ order, /** @type {boolean} */ conditional) => {
    let ready = true; const at = who.map(() => 0), won = who.map(() => false), sent = [];
    for (const c of order) { const i = Number(c), step = B.steps[at[i]++]; if (step === B.steps[0]) { won[i] = conditional ? ready : true; if (won[i]) ready = false; } else if (won[i]) sent.push(i); }
    return sent.length;
  };
  ok(orders.size > 1 && [...orders].every((o) => sends(o, true) <= 1), `the claim lets more than one contender send in some order of ${orders.size}`);
  ok([...orders].some((o) => sends(o, false) > 1), 'the negative control finds no order where the unconditional claim lets two send');
}

// ---------------------------------------------------------------- glyphs are data the sprite holds
const { iconSprite } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
const sprite = new Set([...String(iconSprite().value ?? iconSprite()).matchAll(/id="i-([a-z0-9-]+)"/g)].map((m) => m[1]));
const glyphs = new Set();
(function walk(/** @type {any} */ x) { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) return x.forEach(walk); for (const [k, v] of Object.entries(x)) { if (k === 'glyph' && typeof v === 'string') glyphs.add(v); else walk(v); } })({ s: D.surface, b: D.boundary, a: D.repository.areas, r: D.rules.profiles, sc: D.scenes, sh: D.shell.places });
for (const g of glyphs) ok(sprite.has(g), `no glyph ${g} in the app's sprite`);

// ---------------------------------------------------------------- every scene, replayed as the player plays it
const speech = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/policy/video-production.json'), 'utf8')).speech.rules;
const beatIds = new Set();
for (const [id, scene] of Object.entries(D.scenes)) {
  const beats = beatsOf(scene);
  for (const b of beats) beatIds.add(`${id}#${b.chapter}/${b.id}`);
  assert.deepEqual(measure(beats, speech, (x) => said(x, { measured: true })), [], `${id}: narration`); n++;
  let s = initial(D, id);
  for (const [k, b] of beats.entries()) {
    s = begin(D, s, k);
    if (b.agent) { const t = s.said.at(-1); ok(!/\{[a-zA-Z]+\}/.test(JSON.stringify(t)), `${id} ${b.id}: the agent names a fact the bundle doesn't have: ${t.says}`); ok(b.do.some((/** @type {any} */ a) => a.turn), `${id} ${b.id}: an agent's beat takes its turn`); }
    for (const a of b.do) {
      const t = a.click ?? a.hover ?? a.type;
      if (!t) continue;
      if (!targets(D, s).has(t)) { const v = viaOf(D, s, t); if (v) s = apply(D, s, v); }
      ok(targets(D, s).has(t), `${id} beat ${k + 1} (${b.id}): ${t} is not on the screen`);
      ok(shellHtml(D, s).includes(`data-t="${t}"`), `${id} beat ${k + 1} (${b.id}): ${t} is not drawn`);
      if (a.click) s = apply(D, s, a.click); else if (a.type) s = typeIn(s, a.type, typedOf(D, s, a), D);
    }
    // The beat's evidence: its Given, When and Then drawn in the dock from the state, every value a field the state holds, the providers its
    // caption marks named on the clause they act in, so the screen shows the scenario with captions off.
    {
      const html = shellHtml(D, s), problems = visualFindings(b, visualData(D, s));
      ok(problems.length === 0, `${id} ${b.id}: ${problems.join(', ')}`);
      const visual = html.split(`<section class="step-show" data-scenario="${b.id}">`)[1]?.split('</section>')[0] ?? '';
      ok(s.showing && [...visual.matchAll(/data-visual="(\w+)"/g)].map((m) => m[1]).join(',') === 'given,when,then', `${id} ${b.id}: its Given, When and Then aren't all on the screen`);
      for (const part of visual.split('data-visual="').slice(1)) ok(part.includes('data-fact="') && !/\b(?:undefined|null)\b|\{[\w.-]+\}/.test(part), `${id} ${b.id}: empty evidence`);
      ok(JSON.stringify([...visual.matchAll(/data-effect="([^"]+)"/g)].map((m) => m[1])) === JSON.stringify(b.providers.map((/** @type {any} */ x) => x.id)), `${id} ${b.id}: the evidence leaves out a provider its caption marks`);
    }
    // Every button the screen draws does something when pressed: a control that changes nothing is a defect, never a style.
    // Every element the screen draws for pressing (a button, a chip, a tile, a guide, a line, a part) does something when pressed: what is
    // displayed is selectable, and pressed shows its data. (The tab already open is the one press allowed to change nothing; a field takes typing.)
    for (const m of shellHtml(D, s).matchAll(/<(button|g|div|span|li)\b[^>]*?data-t="([^"]+)"[^>]*>/g)) {
      const t = m[2];
      if (t === 'theme' || t.startsWith('cam:') || t.startsWith('input:') || /class="[^"]*\bseg-b on\b/.test(m[0]) || !targets(D, s).has(t)) continue;
      ok(JSON.stringify({ ...apply(D, s, t), at: 0 }) !== JSON.stringify({ ...s, at: 0 }), `${id} beat ${k + 1} (${b.id}): ${t} changes nothing when pressed`);
    }
    // A tie pressed opens on its drawing, over its ends, each end its callout: a verification stands on the circuit, never in a band between panels.
    if (s.tie) {
      const h = shellHtml(D, s), at = h.indexOf('class="fy-canvas"'), drawing = at < 0 ? '' : h.slice(at, h.indexOf('</svg></div>', at));
      const open = drawing.slice(drawing.indexOf('<g class="fy-tieon'));
      ok(drawing.includes('<g class="fy-tieon') && open.split('<rect class="fy-call-end"').length - 1 === open.split('<foreignObject').length - 1 && open.includes('<foreignObject'), `${id} beat ${k + 1} (${b.id}): the tie pressed (${s.tie}) doesn't open on its drawing over its ends`);
    }
    // A beat that lands a writing draws exactly that writing, the writer's: the scene holds no SEJ of its own.
    if (b.write) { for (const w of b.write) ok(!!D.writings[w], `${id} ${b.id}: no writing ${w}`); ok(s.writing === b.write.at(-1), `${id} ${b.id}: draws ${s.writing}, not the writing it lands (${b.write.at(-1)})`); }
  }
  // The workspace's state ends with the members the scene names (its tabs, its file, what is attached), each as named.
  for (const [key, want] of Object.entries(scene.ends ?? {})) {
    if (key === D.workspace.doc.state) { for (const [m, v] of Object.entries(/** @type {any} */ (want))) ok(JSON.stringify(s[key]?.[m]) === JSON.stringify(v), `${id} ends with ${key}.${m} ${JSON.stringify(s[key]?.[m])}, not ${JSON.stringify(v)}`); continue; }
    ok(JSON.stringify(s[key]) === JSON.stringify(want), `${id} ends with ${key} ${JSON.stringify(s[key])}, not ${JSON.stringify(want)}`);
  }
  ok(Object.keys(scene.ends ?? {}).length > 0, `${id} declares where it ends`);
}
for (const x of D.needs) for (const b of x.beats) ok(beatIds.has(b), `need ${x.id}: no beat ${b}`);
// What meets a need is named once: one name, one need.
{
  /** @type {Map<string, string>} */ const met = new Map();
  for (const x of D.needs) for (const c of x.by) { ok(!met.has(c), `${c} meets ${met.get(c)} and ${x.id}`); met.set(c, x.id); }
}
for (const u of D.uses) if (u.scene) ok(!!D.scenes[u.scene], `use ${u.id}: no scene ${u.scene}`);

// ---------------------------------------------------------------- the experience contract is upstream of every beat
{
  const X = D.experience, FS = /** @type {any[]} */ (X.features).map((f) => f.feature), served = new Set();
  // A feature holds for any project: the example's names (its organization, repositories, files, method, functions, modules, cases, fixtures,
  // tests, ways in and operations) live in the scenes and their data, never in a scenario.
  const normal = (/** @type {string} */ v) => ' ' + v.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  const WP = D.workspace.project, TF = D.workspace.transform;
  const examples = new Set([D.org.id, D.repository.id, D.repository.depends.repository, D.subject.method, D.code.file, WP.repository.id, ...WP.repository.files,
    ...Object.values(D.writings).flatMap((/** @type {any} */ w) => Object.keys(w.sources)), ...D.boundary.proposals.map((/** @type {any} */ p) => p.id),
    ...D.cases.cases.map((/** @type {any} */ k) => k.id), ...D.replacement.tests, ...D.repository.ways.map((/** @type {any} */ w) => w.id), ...D.repository.operations.map((/** @type {any} */ o) => o.op),
    ...(TF ? [...Object.keys(TF.runs), ...Object.values(TF.writ).map((/** @type {any} */ w) => w.fn)] : [])].filter((x) => x && x.length > 2));
  const roles = new Map(/** @type {[string, string[]][]} */ (X.consumers.map((/** @type {any} */ c) => [c.id, c.serves])));
  for (const { scene, feature } of X.features) {
    const text = normal(fs.readFileSync(path.join(DESIGN, D.featureFiles[scene]), 'utf8'));
    for (const name of examples) ok(!text.includes(normal(name)), `${feature.id}: move the example's "${name}" into the scene or its data`);
    for (const p of feature.providers) ok(roles.has(p.id), `${feature.id}: ${p.id} holds no consumer contract`);
    for (const sc of feature.scenarios) for (const p of sc.providers) ok(roles.get(p)?.includes(sc.id), `${feature.id} / ${sc.id}: ${p} doesn't serve the scenario it drives`);
  }
  ok(Object.keys(D.scenes).length === X.features.length && Object.keys(D.scenes).every((id) => X.features.some((/** @type {any} */ f) => f.scene === id)), 'every scene has a feature file of its own, and every feature file speaks for a scene');
  for (const [id, scene] of Object.entries(D.scenes)) for (const b of beatsOf(scene)) {
    const F = X.features.find((/** @type {any} */ f) => f.scene === id)?.feature, sc = F?.scenarios.find((/** @type {any} */ x) => x.id === b.serves.scenario);
    ok(!!sc, `${id} ${b.id} serves ${b.serves.scenario}, which ${F?.id ?? 'no feature of this scene'} has no scenario for`);
    if (!sc) continue;
    const html = captionHtml(b), visible = html.replace(/<[^>]+>/g, '').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&');
    ok(b.id === sc.id && !served.has(sc.id) && visible === captionOf(sc), `${id} ${b.id} must show its own canonical Given, When and Then`);
    ok(JSON.stringify([...html.matchAll(/data-provider="([^"]+)"/g)].map((m) => m[1])) === JSON.stringify(sc.providers), `${id} ${b.id} must mark the providers of its effects`);
    served.add(sc.id);
  }
  for (const F of FS) for (const x of F.scenarios) ok(served.has(x.id), `no beat demonstrates ${F.id}'s scenario ${x.id}`);
  for (const F of FS) ok(F.story.as.toLowerCase() === X.service.consumer.toLowerCase(), `${F.id}'s story is for ${F.story.as}, and the service is for ${X.service.consumer}`);
  const met = new Set(D.needs.flatMap((/** @type {any} */ x) => x.by));
  for (const side of X.service.sides) for (const b of side.by) ok(met.has(b), `the service's ${side.side} is realized by ${b}, which no need is met by`);
  for (const F of FS) for (const pr of F.providers) ok(met.has(pr.id), `${F.id} consumes ${pr.id}, which no need is met by`);
}

// ---------------------------------------------------------------- every consumer downstream holds a consumer contract
{
  const X = D.experience, FS = /** @type {any[]} */ (X.features).map((f) => f.feature), cs = /** @type {any[]} */ (X.consumers), ids = new Set(cs.map((c) => c.id));
  const scen = new Map(FS.flatMap((F) => F.scenarios.map((/** @type {any} */ x) => [x.id, F.id])));
  ok(ids.size === cs.length, 'every consumer contract is named once');
  for (const side of X.service.sides) for (const b of side.by) ok(cs.some((c) => c.id === b && c.side === side.side), `${b} realizes the service's ${side.side} and holds no consumer contract there`);
  for (const c of cs) ok(X.service.sides.some((/** @type {any} */ x) => x.side === c.side && x.by.includes(c.id)), `${c.id} holds a consumer contract, and no side of the service is realized by it`);
  for (const F of FS) for (const pr of F.providers) ok(ids.has(pr.id), `${F.id} consumes ${pr.id}, which holds no consumer contract`);
  ok(cs.some((c) => c.kind === 'agent') && cs.some((c) => c.kind === 'model'), 'the agent and the model involved hold consumer contracts');
  for (const c of cs) if (c.kind === 'agent' || c.kind === 'model') ok(c.never?.length > 0 && c.proven?.by === 'loop', `${c.id}: an agent or model holds what it never does, proven in the agent loop`);
  for (const c of cs) for (const x of c.serves) ok(scen.has(x), `${c.id} serves ${x}, which no feature has a scenario for`);
  for (const [x, F] of scen) ok(cs.some((c) => c.serves.includes(x)), `no consumer serves ${F}'s scenario ${x}`);
  // Each feature has its own input and outcome: the flow runs from every feature's input to every feature's outcome.
  const IN = new Set(FS.map((F) => F.input.contract)), OUT = new Set(FS.map((F) => F.outcomeContract)), made = new Set(cs.flatMap((c) => c.produces)), read = new Set(cs.flatMap((c) => c.consumes));
  for (const c of cs) for (const k of c.consumes) ok(IN.has(k) || made.has(k), `${c.id} consumes ${k}, which no consumer produces and isn't a feature's input`);
  for (const c of cs) for (const k of c.produces) ok(OUT.has(k) || read.has(k), `${c.id} produces ${k}, which no consumer consumes and isn't a feature's outcome`);
  for (const F of FS) ok(read.has(F.input.contract), `no consumer reads ${F.id}'s input ${F.input.contract}`);
  for (const F of FS) ok(cs.some((c) => c.side === 'micro-frontend' && c.produces.includes(F.outcomeContract)), `${F.id}'s outcome ${F.outcomeContract} reaches no one through the micro frontend`);
  // Every consumer stands on a path from an input to an outcome: reached from an input, and reaching an outcome.
  const walk = (/** @type {Set<string>} */ start, /** @type {'consumes' | 'produces'} */ inn, /** @type {'consumes' | 'produces'} */ out) => {
    const have = new Set(start), on = new Set();
    for (let grew = true; grew;) { grew = false; for (const c of cs) if (!on.has(c.id) && c[inn].some((/** @type {string} */ k) => have.has(k))) { on.add(c.id); c[out].forEach((/** @type {string} */ k) => have.add(k)); grew = true; } }
    return on;
  };
  const down = walk(IN, 'consumes', 'produces'), up = walk(OUT, 'produces', 'consumes');
  for (const c of cs) ok(down.has(c.id) && up.has(c.id), `${c.id} stands on no path from a feature's input to an outcome`);
}

// ---------------------------------------------------------------- nothing the data holds is written in code
// The design's code is what sfx-platform takes as its pattern: it names no subject, writing, provider, module, proposal, case, outcome or
// repository, and no glyph (each glyph is a role in data/glyphs.json), as a literal. Each is read from the data.
{
  const ids = new Set([D.subject.repo, D.subject.method, D.subject.kernel, D.subject.language, D.subject.depends.repository, D.subject.entry.outcome,
    ...D.subject.writings.map((/** @type {any} */ w) => w.id), ...D.subject.measures.effects, ...D.subject.measures.identity, D.subject.measures.duplicated, D.subject.measures.shared,
    ...Object.values(D.writings).flatMap((/** @type {any} */ w) => Object.values(w.sources).flatMap((/** @type {any} */ x) => [x.id, ...x.steps.filter((/** @type {any} */ y) => y.provider).map((/** @type {any} */ y) => y.provider), ...x.outcomes.map((/** @type {any} */ o) => o.id)])),
    ...D.boundary.proposals.map((/** @type {any} */ p) => p.id), D.boundary.handsBack, ...D.cases.cases.map((/** @type {any} */ k) => k.id), ...D.repository.operations.map((/** @type {any} */ o) => o.op)]);
  const found = [];
  for (const f of ['js/view.js', 'js/work.js', 'js/mount.js', 'js/camera.js', 'js/review.js', 'js/writer.js', 'js/java.js', 'scripts/bundle.mjs', 'scripts/take.mjs']) {
    const lines = fs.readFileSync(path.join(DESIGN, f), 'utf8').split('\n');
    lines.forEach((l, i) => {
      if (/^\s*(\/\/|\*)/.test(l)) return;
      for (const m of l.matchAll(/'([^'\\]{2,80})'|"([^"\\]{2,80})"/g)) {
        const v = m[1] ?? m[2];
        if (ids.has(v)) found.push(`${f}:${i + 1} names ${v}, which the data holds`);
      }
    });
  }
  // Nor a glyph: the code names roles of data/glyphs.json (circuit maintenance's glyph guard, its forms with the design's own).
  const { glyphCheck } = await import(pathToFileURL(path.join(DESIGNS, 'circuit-maintenance/scripts/glyph-check.mjs')).href);
  found.push(...await glyphCheck(DESIGN));
  ok(found.length === 0, `nothing the data holds is written in the design's code:\n  ${found.join('\n  ')}`);
}

// ---------------------------------------------------------------- the explorer holds its contract (circuit maintenance's explorer.draft.json)
// Its document (data/explorer.json) is its UX and UI: the engine's own findings hold the tree, the marks, the open file, the records, the
// panel and the roles to it over the repository read; and the page draws what the document says, rows in its parts' order and states in
// its classes, every light it names drawn lit, and every key it names doing something on a row drawn.
{
  const EX = await import(pathToFileURL(path.join(DESIGNS, 'circuit-maintenance/js/explorer.js')).href);
  const X = D.explorer, roles = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/glyphs.json'), 'utf8')), C = X.row.states;
  const found = EX.explorerFindings(D, X, { panels: D.look.panels.map((/** @type {any} */ p) => p.id), roles });
  const read = Object.keys(D.scenes).map((/** @type {string} */ id) => initial(D, id)).find((/** @type {any} */ s) => s[X.panel.when]) ?? initial(D, Object.keys(D.scenes)[0]);
  const opened = { ...read, [X.panel.when]: true, [X.panel.shown]: true };
  // Every light: a key it has (the first its list gives, or a path), its files drawn lit when its folders open by themselves.
  for (const L of X.lights) {
    const on = L.on.focus ?? L.on.state, items = L.files.list ? EX.select(D, { list: L.files.list }) : [];
    const key = L.files.key ? EX.select(D, X.source.paths)[0] : L.files.match ? items.map((/** @type {any} */ x) => x[L.files.match]).find((/** @type {any} */ k) => { const n = EX.select(D, L.files, k).length; return n > 0 && n <= X.reveal.most; }) : 'any';
    if (key == null) { found.push(`light ${on}: no key lights at most ${X.reveal.most} files`); continue; }
    const s = L.on.focus ? { ...opened, focus: `${L.on.focus}:${key}` } : { ...opened, [on]: key };
    const html = shellHtml(D, s), want = EX.select(D, L.files, key);
    for (const f of want) if (!new RegExp(`<li class="[^"]*\\b${C.lit}\\b[^"]*"[^>]*><button[^>]*data-t="${X.targets.file}:${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`).test(html)) found.push(`light ${on} ${key}: ${f} is not drawn lit`);
  }
  // Rows draw their parts in the document's order.
  const V = EX.viewOf(D, X, { ...opened, view: X.editor.at(-1).views[0] }, roles), editor = V.rows.find((/** @type {any} */ r) => r.states.editor);
  if (!editor) found.push('the open file is drawn nowhere');
  else {
    const li = shellHtml(D, { ...opened, view: X.editor.at(-1).views[0] }).match(new RegExp(`<li class="[^"]*\\b${C.editor}\\b[^"]*"[^>]*>[\\s\\S]*?</li>`))?.[0] ?? '';
    const marks = { twistie: '', glyph: '<svg', name: 'fy-tn', marks: 'fy-tmk', dot: '' }, at = X.row.parts.filter((/** @type {string} */ k) => /** @type {any} */ (marks)[k]).map((/** @type {string} */ k) => li.indexOf(/** @type {any} */ (marks)[k]));
    if (at.some((/** @type {number} */ i) => i < 0) || at.some((/** @type {number} */ i, /** @type {number} */ j) => j && i < at[j - 1])) found.push(`the open file's row does not draw its parts in the order ${X.row.parts.join(', ')}`);
  }
  // Every key the document names does something on a row drawn: a move lands on a row, a press changes the state.
  const folderAt = V.rows.findIndex((/** @type {any} */ r) => r.kind === 'folder' && r.states.open), fileAt = V.rows.findIndex((/** @type {any} */ r) => r.kind === 'file');
  for (const key of Object.keys(X.keys)) {
    const k = [folderAt, fileAt, 1].map((i) => EX.keyOf(X, V.rows, i, key)).find(Boolean);
    if (!k) found.push(`the key ${JSON.stringify(key)} does nothing on any row`);
    else if ('move' in k && !V.rows[k.move]) found.push(`the key ${JSON.stringify(key)} moves to no row`);
    else if ('press' in k && JSON.stringify(apply(D, opened, k.press)) === JSON.stringify(opened)) found.push(`the key ${JSON.stringify(key)} presses ${k.press}, which changes nothing`);
  }
  ok(found.length === 0, `the explorer holds its contract:\n  ${found.join('\n  ')}`);
}

// ---------------------------------------------------------------- the workspace holds its contract (circuit maintenance's workspace.draft.json)
// Its document (data/workspace.json) is its UX and UI, and its project (data/projects) the record it works on, every file kept by digest and
// every run as it was recorded: the engine's findings hold the project to the document, the working copy's explorer holds the explorer
// contract, every key the document names presses something that changes the state, a failed build never stands as what runs, a build that
// holds does until the revision moves, and every word the page and the status line draw is the surface's.
{
  const WK = await import(pathToFileURL(path.join(DESIGNS, 'circuit-maintenance/js/workspace.js')).href);
  const EX = await import(pathToFileURL(path.join(DESIGNS, 'circuit-maintenance/js/explorer.js')).href);
  const WX = D.workspace.doc, P = WK.projectOf(D, WX), roles = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/glyphs.json'), 'utf8')), panels = D.look.panels.map((/** @type {any} */ p) => p.id);
  const found = [...WK.workspaceFindings(D, WX, { panels, roles }), ...EX.explorerFindings(D, D.workspace.explorer, { panels, roles })];
  const start = Object.keys(D.scenes).map((/** @type {string} */ id) => initial(D, id)).find((/** @type {any} */ x) => x[WX.state]?.file);
  if (!start) found.push('no scene starts with a file open in the workspace');
  else {
    const file = start[WX.state].file, typed = { ...start, form: { ...start.form, [WK.fieldOf(WX, file)]: `${WK.textOf(D, WX, start, file)}\n` } };
    for (const k of WX.keys) {
      const t = WK.keyOf(D, WX, { key: k.chord.key, ctrlKey: !!k.chord.ctrl, shiftKey: !!k.chord.shift });
      if (!t || !targets(D, typed).has(t)) { found.push(`the key ${JSON.stringify(k.chord)} presses no target the workspace draws`); continue; }
      if (JSON.stringify(apply(D, typed, t)) === JSON.stringify(typed)) found.push(`the key ${JSON.stringify(k.chord)} presses ${t}, which changes nothing`);
    }
    // Every build run: one that failed never stands as what runs; one that holds does, until a save or an attach moves the revision.
    for (const task of P.tasks.filter((/** @type {any} */ x) => x.kind === WX.tasks.artifact.task)) for (const run of P.runs.filter((/** @type {any} */ r) => r.task === task.id)) {
      const at = { ...start, [WX.state]: { ...start[WX.state], attached: run.with, made: true, installed: true, ran: [{ run: run.id, rev: 0 }], rev: 0 } };
      const A = WK.artifactOf(D, WX, at), held = run.exit === WX.tasks.artifact.exit;
      if ((A.why === 'held') !== held) found.push(`run ${run.id} (exit ${run.exit}) ${held ? 'doesn\'t stand' : 'stands'} as what runs`);
      if (held && WK.artifactOf(D, WX, { ...at, [WX.state]: { ...at[WX.state], rev: 1 } }).why !== 'stale') found.push(`run ${run.id} still stands as what runs after the revision moved`);
    }
  }
  // Every word the work page names is the surface's: each status item, view, tab, task and target, and each record a press shows.
  const S = D.surface.work, has = (/** @type {string} */ k) => k.split('.').reduce((/** @type {any} */ x, p) => x?.[p], S) != null;
  for (const k of [...WX.editor.modes.flatMap((/** @type {any} */ m) => [`modes.${m.id}.label`, `modes.${m.id}.about`]), ...WX.panel.tabs.map((/** @type {any} */ x) => `panel.${x.id}`), ...WX.panel.tabs.map((/** @type {any} */ x) => `panel.empty.${x.id}`),
    ...WX.tasks.kinds.flatMap((/** @type {any} */ x) => [`tasks.${x.id}`, `tasks.${x.id}About`]), ...WX.run.targets.flatMap((/** @type {any} */ x) => [`targets.${x.id}`, `targets.${x.id}About`]), ...WX.status.map((/** @type {any} */ x) => `status.about.${x.id}`),
    ...['remote', 'worktree'].map((c) => `copies.${c}`), ...['none', 'failed', 'stale', 'held'].map((a) => `status.artifact.${a}`), ...['none', 'failed', 'stale', 'held', 'transformed'].map((a) => `needs.${a}.title`), ...['ran', 'problem', 'attach', 'status'].map((r) => `records.${r}.label`)])
    if (!has(k)) found.push(`the surface has no work.${k}`);
  ok(found.length === 0, `the workspace holds its contract:\n  ${found.join('\n  ')}`);
}

// ---------------------------------------------------------------- words stay inside what holds them, by contract
{
  const { fitFindings } = await import(pathToFileURL(path.join(DESIGNS, 'circuit-maintenance/js/fit.js')).href);
  const shared = JSON.parse(fs.readFileSync(path.join(DESIGNS, 'circuit-maintenance/data/fit.json'), 'utf8')), own = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/fit.json'), 'utf8'));
  const sheets = [['circuit-maintenance/styles/circuit.css'], ['sidefx-foundry/styles/foundry.css']].map(([p]) => ({ name: p, text: fs.readFileSync(path.join(DESIGNS, p), 'utf8') }));
  const variables = [...Object.values(JSON.parse(fs.readFileSync(path.join(DESIGNS, 'circuit-maintenance/data/look.json'), 'utf8')).panels).flat(), ...D.look.panels].map((/** @type {any} */ p) => p.variable);
  const found = fitFindings(sheets, { modes: shared.modes, boxes: [...shared.boxes, ...own.boxes] }, { variables });
  ok(found.length === 0, `every box holds its words as data/fit.json says:\n  ${found.join('\n  ')}`);
}

// ---------------------------------------------------------------- the integration plans hold
const coverage = path.join(ROOT, 'docs/integration/scripts/coverage.mjs');
if (fs.existsSync(coverage)) { const { integrationHolds } = await import(pathToFileURL(coverage).href); ok(integrationHolds(), 'the integration plans written for sfx-platform hold (node docs/integration/scripts/coverage.mjs)'); }

console.log(`${n} checks hold (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
