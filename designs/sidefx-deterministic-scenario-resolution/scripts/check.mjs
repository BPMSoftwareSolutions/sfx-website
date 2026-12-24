// @ts-check
/**
 * Deterministic scenario resolution's checks, in seconds. The bundle holds every document to its contract (every SEJ source and edit to
 * circuit maintenance's, every declaration's spec to the feature spec's, the taken file and the qualification by their bytes); then this
 * holds what the design promises:
 *
 *   - the resolver is the research's rule: on the first revision, with the add an item obligation in scope, the five add controls are
 *     proposed and the rest aren't, and its scenario claims the steps the qualification's projection claimed; every fixture reaches the
 *     disposition it declares, and a fixture's twin with the declarations reversed reaches the same answer;
 *   - every glyph the data names is one of the app's sprite;
 *   - every scene: replayed as the player plays it, each part a beat names is on the screen at that beat (reached the way a person reaches
 *     it), and every part the screen draws for pressing does something when pressed; the agent's words name only the facts the state has;
 *     its narration is written to be heard (src/policy/video-production.json speech); a tie pressed opens on its drawing, over its ends;
 *     it ends complete, at the state it declares (`ends`): every action it resolved standing for a feature, every step claimed or given its
 *     reason by rule (none, where it says so), the scenarios and digests it names, verified with every fixture holding or published where
 *     it says so; and on what it saves the person (the way before beside this way, worked out from its runs, with the records behind it),
 *     and a scene that saves nothing fails;
 *   - Build: it plays as a scene of its own and ends built (every fixture holding, the software assembled and run); every feature it
 *     builds is canonical; it sends its feature's input and ends on its feature's outcome, a provider of it making the manifest; its
 *     contracts' examples are what the scene ends on, and the result of the software it built names that software's manifest
 *     (scripts/build-examples.mjs); its fixtures are the fixture generator's on the recorded answers (scripts/generate-fixtures.mjs);
 *     every document a fixture mocks is one Transform produces or a contract's example holds, by digest;
 *     the feature typed ends as the example's file, which the Gherkin compiler compiles; its SEJ never drifts from it at any beat; every
 *     completion is what the bound ports' contracts give (completionsOf), and every condition, fixture and breakpoint typed is the data's;
 *   - Arrange: every window of the workspace is laid out by circuit maintenance's windows engine (js/windows.js) from data/windows.json;
 *     each drag and key is replayed as the person makes it (the tab, sash or floating window's title it picks up on the screen, every
 *     guide it drops on a part the screen draws); at every beat each mode's arrangement holds the windows contract's $defs/arrangement and
 *     no window stands under its least size at the document's frame; it ends arranged, a layout kept and applied to the same set;
 *   - the debugger: the screens are what the project's own code draws at each step (scripts/screens.mjs), every declared run captured and
 *     the recorded application's screen among them; a breakpoint and its condition change no file's digest; a condition reading a later
 *     step or no kernel operator can't be kept; debugging every fixture pauses exactly in the fixtures where the kernel finds the condition
 *     true on that fixture's scope and passes every other; run to cursor pauses at each later step it is set on; the screen beside each
 *     pause is the one captured after the last step that ran, and a CLI project's terminal stands there as a UI project's screen does;
 *   - every need names beats that exist, and what meets a need is named once; a need met by consumers names exactly the steps whose
 *     scenarios tag them; every use case plays in a scene;
 *   - the experience contract is upstream of every beat: every scene has a feature file of its own, each beat serves a scenario of its
 *     scene's feature and names only obligations the design declares; every scenario of each feature and every obligation is demonstrated
 *     by a beat; each feature's story is the service's consumer; and what realizes each side of the service, and each provider of a feature,
 *     is what a need is met by;
 *   - every consumer downstream of the experience holds a consumer contract, the agents and models included: each side's `by` and each
 *     provider has one, a consumer serves exactly the scenarios whose captions name it, a feature's providers are exactly the ones its
 *     captions name, each of its consumer's kind, and the flow is derived from the contracts they consume and produce (every contract
 *     consumed is an input or produced, every contract produced is consumed or is an outcome; within each scene every provider stands on a
 *     path from its input to its outcome, which has one producer and reaches the engineer through a micro frontend serving the scene);
 *   - every contract a consumer names has its schema in contracts/flow, one per id: a versioned one requires its own contractId, a
 *     scene's request is exactly its feature's input, its outcome's statuses exactly its feature's outcomes; every example holds, and the
 *     scenarios document, resolution record, assembly, inferences and outputs the design computes hold theirs; every word a model labels a
 *     scenario with is the project's own, its feature's or a plain word data/wording.json lists; each provider row's spec is its own id
 *     and it takes exactly the contracts it consumes that are its scene's input or another of the scene's providers produces; one pattern
 *     names a project in every contract; every outcome counts what it handled; and a scene is played as an agent's turn only where an
 *     agent consumes its input;
 *   - nothing the data holds (an obligation, a scenario, a disposition, an act, a fixture, a revision, an action, a case, a change or a
 *     glyph) is written in the design's code;
 *   - every box the shell's sheet and this design's sheet give a fixed size holds its words as circuit maintenance's data/fit.json and this
 *     design's say (circuit maintenance's js/fit.js), read from the sheets with no browser;
 *   - the integration plans hold and the coverage map includes the kernels and profiles the design draws.
 *
 *   node designs/sidefx-deterministic-scenario-resolution/scripts/check.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { bundle, validator, hold, DESIGN, DESIGNS } from './bundle.mjs';
import { workspaceApi, beatsOf, advanceIntegrated, startIntegrated, begin, apply, initial, targets, typeIn, typedOf, viaOf, shellHtml, terminalHtml, besideScreen, visualData, spansOf, factsOf, gainOf, ctx, fixtureRun, proofOf, pressesOf, presentOf, arrangedOf } from '../js/view.js';
import { langDocs } from '../js/language.js';
import { underOf } from '../../circuit-maintenance/js/windows.js';
import { bufferOf, projectFiles } from '../js/project-files.js';
import { sha256, canonical } from '../../circuit-maintenance/js/declaration.js';
import { visualFindings } from '../../circuit-maintenance/js/visual.js';
import { measure, said } from '../../../scripts/video/speech.mjs';
import { captionHtml } from '../../language-foundry/js/player.js';
import { captionOf, gherkinOf } from '../../circuit-maintenance/js/feature.js';
import { buildData, buildManifest, buildResult, buildType, syncOf, worldOf, completionsOf, compileOf } from '../js/build.js';
import { checkedDefault } from '../js/resolve.js';
import { preview } from '../../circuit-maintenance/js/sej.js';

const ROOT = path.resolve(DESIGNS, '..');
let n = 0;
/** @type {string[]} */
const failed = [];
/** @param {any} cond @param {string} msg */
const ok = (cond, msg) => { if (cond) n++; else failed.push(msg); };
const t0 = Date.now();
const D = bundle();
n++;
const R = ctx(D);
const ajv = validator();
/** Held to its contract: the check counts it, or names what breaks it. @param {string} name @param {any} doc @param {string} where */
const holds = (name, doc, where) => { try { hold(ajv, name, doc, where); n++; } catch (e) { failed.push(/** @type {Error} */ (e).message); } };

// ---------------------------------------------------------------- the resolver is the research's rule
{
  const rev = D.project.revisions[0].id, first = D.obligations.obligations[0].id;
  const s = { ...initial(D, Object.keys(D.scenes)[0]), rev, observed: [rev], resolved: [rev], inScope: [first], members: [], supplied: [], accepted: {} };
  const res = R.resolution(s), doc = R.document(s);
  const proposed = res.filter((/** @type {any} */ r) => r.disposition === D.ruleset.proposes).map((/** @type {any} */ r) => r.trigger.action).sort();
  const measured = [...JSON.parse(fs.readFileSync(path.join(DESIGN, D.evidence.real.file), 'utf8')).matchedControls].sort();
  ok(measured.length > 0 && JSON.stringify(proposed) === JSON.stringify(measured), `the resolver proposes ${proposed.join(', ')} where the qualification fitted ${measured.join(', ')}`);
  ok(doc.coverage.claimed === D.qualification.coverage.claimed && doc.coverage.steps === D.qualification.coverage.steps, `the scenario claims ${doc.coverage.claimed} of ${doc.coverage.steps} steps where the qualification's projection claimed ${D.qualification.coverage.claimed} of ${D.qualification.coverage.steps}`);
  for (const f of D.fixtures.fixtures) {
    const r = fixtureRun(D, f);
    ok(r.holds && !r.caught, `fixture ${f.id} reaches ${r.outcome ?? (r.caught ? `a refusal at ${r.caught.step}` : 'no outcome')}, not ${f.expect}`);
    if (f.twin) { const t = D.fixtures.fixtures.find((/** @type {any} */ x) => x.id === f.twin), u = fixtureRun(D, t); ok(JSON.stringify(u.result?.ids) === JSON.stringify(r.result?.ids) && u.outcome === r.outcome, `fixture ${f.id} and its reversed twin answer differently`); }
  }
}

// ---------------------------------------------------------------- glyphs are data the sprite holds
const { iconSprite } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
const sprite = new Set([...String(iconSprite().value ?? iconSprite()).matchAll(/id="i-([a-z0-9-]+)"/g)].map((m) => m[1]));
const glyphs = new Set();
(function walk(/** @type {any} */ x) { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) return x.forEach(walk); for (const [k, v] of Object.entries(x)) { if (k === 'glyph' && typeof v === 'string') glyphs.add(v); else walk(v); } })({ s: D.surface, o: D.obligations, d: D.dispositions, a: D.acts, p: D.project, sc: D.scenes,  sh: D.shell.places, sb: D.shell.bar, b: D.build, w: D.windows.windows });
for (const g of [...glyphs, ...Object.values(D.prove.glyphs), ...Object.values(D.windows.glyphs), ...Object.entries(D.glyphs).filter(([k]) => !k.startsWith('$')).map(([, v]) => v), ...D.look.camera.controls]) ok(sprite.has(g), `no glyph ${g} in the app's sprite`);

// ---------------------------------------------------------------- every scene, replayed as the player plays it
const speech = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/policy/video-production.json'), 'utf8')).speech.rules;
const beatIds = new Set();
/** @type {Record<string, any>} */ const finals = {};
const kinds = new Set(D.project.reading.unassigned.map((/** @type {any} */ u) => u.kind));
for (const [id, scene] of Object.entries(D.scenes)) {
  const beats = beatsOf(scene);
  for (const b of beats) beatIds.add(`${id}#${b.chapter}/${b.id}`);
  const spoken = measure(beats, speech, (x) => said(x, { measured: true }));
  ok(spoken.length === 0, `${id}: narration\n    ${spoken.map((x) => JSON.stringify(x)).join('\n    ')}`);
  let s = initial(D, id);
  const start = s;
  // Source review must work on the whole transformed repository, including components outside the narrated example.
  if (beats.some(b => b.shows.require['review.linked'])) {
    const circuits = R.document(start).scenarios;
    ok(circuits.length > 0, `${id}: no transformed circuits to inspect`);
    for (const sc of circuits) {
      const chip = apply(D, start, `chip:${sc.obligation}`);
      // A fixture standing in the chip's Given is the scenario runner's, not a component of the source: pressed, it runs its case there.
      const all = [...targets(D, chip)], fixtures = all.filter(t => /^part:fixture:/.test(t)), parts = all.filter(t => t.startsWith('part:') && !/^part:fixtures?(:|$)/.test(t));
      ok(parts.length > 0, `${sc.id}: no selectable components`);
      for (const t of fixtures) { const ran = apply(D, chip, t); ok(ran.chip === chip.chip && !!ran.run && ran.run !== chip.run, `${sc.id} / ${t.slice(5)}: the fixture pressed on its chip doesn't run its case`); }
      for (const t of parts) {
        const selected = apply(D, chip, t), part = t.slice(5);
        const spans = spansOf(D, chip, sc, part);
        ok(selected.sel === t && selected.chip === chip.chip && selected.run === chip.run && selected.review?.component === part && spans.length > 0,
          `${sc.id} / ${part}: source review lost its circuit or source`);
        for (const x of spans) {
          const project = D.project.from, f = project.files.find((/** @type {any} */ file) => file.path === x.path);
          const origin = f.origin ?? { ...project, path: f.path }, first = origin.first ?? 1;
          const [from, to] = x.lines, url = new URL(x.link);
          const lines = D.code[x.path].split('\n').slice(from - first, to - first + 1);
          ok(url.origin === 'https://github.com' && url.pathname === `/${origin.repo}/blob/${origin.commit}/${origin.path}` &&
            url.hash === `#L${from}-L${to}` && from >= first && lines.length === to - from + 1 && lines.join('').trim(),
            `${sc.id} / ${part}: wrong repository, revision, path or line range in ${x.link}`);
        }
      }
    }
  }
  for (const [k, b] of beats.entries()) {
    s = begin(D, s, k);
    if (b.agent) {
      const t = s.said.at(-1), facts = factsOf(D, s);
      for (const m of b.agent.says.matchAll(/\{([a-zA-Z_]+)\}/g)) ok(facts[m[1]] != null, `${id} ${b.id}: the agent names ${m[1]}, a fact the state doesn't have`);
      ok(!/\{[a-zA-Z_]+\}/.test(t.says), `${id} ${b.id}: the agent's words keep a hole: ${t.says}`);
      ok(b.do.some((/** @type {any} */ a) => a.turn), `${id} ${b.id}: an agent's beat takes its turn`);
      for (const e of t.evidence) ok(e.value != null, `${id} ${b.id}: the agent rests on ${e.label}, which holds nothing`);
    }
    for (const a of b.do) {
      // A drag picks up a part the screen draws (a window's tab, a sash) and lets go on parts it draws when it lets go (a dock guide); a key
      // presses what the workspace answers it with, where its part is.
      if (a.drag || a.key) {
        if (a.drag) { const [kind, ...rest] = a.drag.split(':'), w = rest.join(':'); ok(shellHtml(D, s).includes(kind === 'window' ? `data-window="${w}"` : kind === 'float' ? `data-place="${w}"` : `data-sash="${w}"`), `${id} beat ${k + 1} (${b.id}): ${a.drag} is not on the screen to pick up`); }
        if (a.on) ok(targets(D, s).has(a.on), `${id} beat ${k + 1} (${b.id}): the key's part ${a.on} is not on the screen`);
        const ps = pressesOf(D, s, a);
        ok(ps.length > 0, `${id} beat ${k + 1} (${b.id}): ${a.key ?? a.drag} presses nothing here`);
        for (const [i, p] of ps.entries()) {
          if (a.drag?.startsWith('window:') && i > 0) ok(targets(D, s).has(p), `${id} beat ${k + 1} (${b.id}): ${p} is not on the screen to let go on`);
          try { s = apply(D, s, p); } catch (e) { ok(false, `${id} beat ${k + 1} (${b.id}): ${p} fails: ${/** @type {any} */ (e).message}`); break; }
        }
        continue;
      }
      const t = a.click ?? a.hover ?? a.type;
      if (!t) continue;
      if (!targets(D, s).has(t)) { const v = viaOf(D, s, t); if (v) s = apply(D, s, v); }
      ok(targets(D, s).has(t) && shellHtml(D, s).includes(`data-t="${t}"`), `${id} beat ${k + 1} (${b.id}): ${t} is not on the screen`);
      if (!targets(D, s).has(t)) break;
      if (a.click) s = apply(D, s, a.click); else if (a.type) s = typeIn(s, a.type, typedOf(D, s, a), D);
    }
    // Every window stands at its least size or more at the frame the windows document gives, laid out by an arrangement its contract holds.
    {
      const L = D.windows, a = arrangedOf(D, s), under = underOf(L, a, new Set(presentOf(D, s)), L.frame.w, L.frame.h);
      ok(under.length === 0, `${id} beat ${k + 1} (${b.id}): ${under.join(', ')} stand under their least size at ${L.frame.w} by ${L.frame.h}`);
      holds('https://www.sidefx.io/designs/circuit-maintenance/windows.draft.json#/$defs/arrangement', a, `${id} beat ${k + 1} (${b.id}) arrangement`);
    }
    // Every document the language edit writes holds its flow contract at every beat: request, projection, draft, change, verification, decision and result.
    for (const [name, x] of Object.entries(langDocs(D, s) ?? {})) if (x?.contractId) holds(`flow/${x.contractId}`, x, `${id} beat ${k + 1} (${b.id}) ${name}`);
    // Every element the screen draws for pressing does something when pressed: what is displayed is selectable, and pressed shows its data.
    // (The tab already open is the one press allowed to change nothing; the camera and the theme act on the page, not the state.)
    const html = shellHtml(D, s);
    const data = visualData(D, s), problems = visualFindings(b, data);
    ok(data.explorer.visible === html.includes('id="project-explorer"') && (!data.explorer.visible ||
      html.includes('ed-file'+(s.ide.enabled?' seg-b':'')+' on" title="'+data.explorer.path+'"')),
      `${id} ${b.id}: Explorer must reveal the selected project path, including during execution`);
    if (s.trial?.invalid) {
      ok(!data.output && !data.visits && !html.includes('data-output=') && html.includes('aria-invalid="true"') && html.includes('role="alert"'),
        `${id} ${b.id}: invalid data must clear the run and identify the field`);
    } else if (s.executed.includes(s.rev) && s.run) {
      const tr = s.trial?.trace ?? R.trace(s, s.run), result = data.output;
      const invocation = s.trial?.record.run ?? s.run;
      ok(result && result.run === invocation && result.record.revision === tr?.revision && result.visit === tr?.visits[0]?.id &&
        html.includes(`data-run="${invocation}" data-visit="${result.visit}" data-view="${result.view}"`) && (s.ide.enabled ? html.includes('class="ed-flow"') && html.includes('class="ed-code"') : html.includes('class="sr-canvas"')),
        `${id} ${b.id}: expected this run’s output beside its circuit`);
      if (result?.kind === 'ui') {
        ok(html.includes(result.frame.image),
          `${id} ${b.id}: the application must display the recorded state`);
        ok(html.includes('data-t="output:reopened"') === !!result.record.reopened && html.includes('data-t="output:file"') === !!result.record.file,
          `${id} ${b.id}: the available artifacts must belong to this run`);
      }
    }
    if (s.issue) {
      const x = data.issue;
      ok(x && x.reproduced && html.includes('data-diagnosis=') && html.includes(x.expected) && html.includes(x.failure),
        `${id} ${b.id}: retain the failing comparison while debugging`);
      ok(targets(D, s).has('publish') === x.ready && !s.published.includes(s.rev),
        `${id} ${b.id}: publication must be separate and gated on successful regression checks`);
      if (x.proposed) ok(html.includes('class="sr-diff"') && x.affected.every((/** @type {string} */ k) => html.includes(k)),
        `${id} ${b.id}: show the proposed change and affected consumers`);
      if (x.applied) ok(x.failedDigest !== x.workingDigest && s.published.includes(s.issue.spec.baseline),
        `${id} ${b.id}: isolate the working revision and retain the original`);
    }
    if (s.review) {
      const review = data.review;
      ok(s.sel === `part:${review.component}` && s.chip === s.review.scenario.obligation && html.includes(`data-original="${review.component}"`) && review.linked,
        `${id} ${b.id}: source must appear alongside the selected circuit component`);
      for (const x of review.spans) {
        if (!x.held) ok(html.includes('data-baseline="true"') && html.includes(D.review.words.baseline),
          `${id} ${b.id}: label the original commit when a working edit has changed its content`);
        const [from, to] = x.lines;
        const excerpt = html.split(`href="${x.link}"`)[1]?.split('</details>')[0] ?? '';
        const lines = [...excerpt.matchAll(/sr-source-line selected" data-line="(\d+)"/g)].map(m => Number(m[1]));
        ok(excerpt.includes('data-copy-source') && lines.length === to - from + 1 && lines.every((n, i) => n === from + i),
          `${id} ${b.id}: highlighted lines and copy action must match ${x.link}`);
      }
    }
    ok(problems.length === 0, `${id} ${b.id}: ${problems.join(', ')}`);
    // A project's feature and its SEJ never drift: every provider row a step, every outcome in the SEJ and nothing else, at every beat.
    // A draft the proof ran for real holds the projection verifier to it: every fixture its native run parted on is one the verifier named.
    { const nv = /** @type {any} */ (visualData(D, s)).lang?.native; if (nv) ok(nv.holds, `${id} beat ${k + 1} (${b.id}): the draft run natively parts on ${nv.parted}${nv.others ? ` and its projection parts in ${nv.others}` : ''}, which the projection verifier doesn't name`); }
    if (s.build?.spec) { const y = syncOf(D, s.build); ok(y.drift.length === 0, `${id} beat ${k + 1} (${b.id}): the SEJ drifted from its feature: ${y.drift.join(', ')}`); }
    const visual = html.split(`<section class="step-show" data-scenario="${b.id}">`)[1]?.split('</section>')[0] ?? '';
    const phases = [...visual.matchAll(/data-visual="(\w+)"/g)].map(m => m[1]);
    ok(phases.join(',') === 'given,when,then', `${id} ${b.id}: missing visual evidence for a clause`);
    for (const part of visual.split('data-visual="').slice(1)) {
      ok(part.includes('data-fact="') && !/\b(?:undefined|null)\b|\{[\w.-]+\}/.test(part), `${id} ${b.id}: empty visual value`);
    }
    const effects = [...visual.matchAll(/data-effect="([^"]+)"/g)].map(m => m[1]);
    ok(JSON.stringify(effects) === JSON.stringify(b.providers.map((/** @type {any} */ x) => x.id)), `${id} ${b.id}: the visual omits a provider`);
    for (const m of html.matchAll(/<(button|g|div|span|li)\b[^>]*?data-t="([^"]+)"[^>]*>/g)) {
      const t = m[2].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
      if (t === 'theme' || t.startsWith('cam:') || t.startsWith('input:') || /class="[^"]*\bseg-b[^"]*\bon\b/.test(m[0])) continue;
      let after; try { after = apply(D, s, t); } catch (e) { ok(false, `${id} beat ${k + 1} (${b.id}): ${t} fails when pressed: ${/** @type {any} */ (e).message}`); continue; }
      ok(JSON.stringify({ ...after, at: 0 }) !== JSON.stringify({ ...s, at: 0 }), `${id} beat ${k + 1} (${b.id}): ${t} changes nothing when pressed`);
    }
    // A tie pressed opens on its drawing, over its ends, each end its callout: a verification stands on the circuit.
    if (s.tie && s.trigger && s.chip && s.view === D.surface.views[0].id) {
      const at = html.indexOf('class="lens sr-run sr-asml'), lensHtml = at < 0 ? '' : html.slice(at), o = lensHtml.slice(lensHtml.indexOf('<g class="sr-tieon'));
      ok(lensHtml.includes('<g class="sr-tieon') && o.split('<rect class="sr-call-end"').length - 1 === o.split('<foreignObject').length - 1 && o.includes('<foreignObject'), `${id} beat ${k + 1} (${b.id}): the tie pressed (${s.tie}) doesn't open on its drawing over its ends`);
    }
  }
  // It ends where it says, complete: every action it resolved retained, every step accounted for.
  const E = scene.ends ?? {};
  ok(Object.keys(E).length > 0, `${id} declares where it ends`);
  if (E.rev) ok(s.rev === E.rev, `${id} ends at ${s.rev}, not ${E.rev}`);
  const res = s.resolved.includes(s.rev) ? R.resolution(s) : [];
  for (const [a, want] of Object.entries(E.dispositions ?? {})) { const r = res.find((/** @type {any} */ x) => x.trigger.action === a); ok(r?.disposition === want, `${id} ends with ${a} at ${r?.disposition ?? 'never resolved'}, not ${want}`); }
  for (const r of res) ok(D.ruleset.resolved.includes(r.disposition), `${id} ends with ${r.trigger.action} open at ${r.disposition}`);
  if (E.verified) { const p = proofOf(D, s); ok(s.verified.includes(s.rev) && p && p.held === p.cases, `${id} ends unverified: ${p ? `${p.held} of ${p.cases}` : 'never run'}`); }
  if (E.published) ok(s.published.includes(s.rev), `${id} ends unpublished at ${s.rev}`);
  if (E.executed) ok(s.executed.includes(s.rev) && !!s.run, `${id} ends unexecuted at ${s.rev}`);
  if (E.built) { const d = buildData(D, s); ok(d?.built && s.build.executed, `${id} ends unbuilt: ${d ? `${d.held} of ${d.total} fixtures hold${s.build.assembled ? '' : ', never assembled'}` : 'no project'}`); }
  if (E.arranged) { const y = visualData(D, s).layout; ok(y.under === 0 && y.kept > 0 && !!y.same, `${id} ends unarranged: ${y.under} windows under their least size, ${y.kept} layouts kept${y.same ? '' : ', none applied'}`); }
  // The proof ends proven: every kernel agreeing on every backend fixture, every projection agreeing with its kernel, every end-to-end case the same on every kernel.
  if (E.proven) { const d = /** @type {any} */ (visualData(D, s)).prove; ok(!!d?.proven && d.agree === d.fixtures && d.projections?.agree === d.fixtures && d.every?.agree === d.every?.cases, `${id} ends unproven: ${d ? `${d.agree} of ${d.fixtures} agree, ${d.projections?.agree ?? 0} projections, ${d.every?.agree ?? 0} of ${d.every?.cases ?? 0} end to end` : 'no proof'}`); }
  if (E.edited) { const r = s.lang?.result; ok(r?.status === D.language.outcomes.applied && r.revision !== r.was, `${id} ends unedited: ${r ? `${r.status} on ${r.revision.slice(0, 10)}` : 'nothing decided'}`); }
  finals[id] = s;
  const doc = s.resolved.includes(s.rev) ? R.document(s) : null;
  if (doc) {
    // What sfx-platform keeps is held to the flow contracts its consumers name: the scenarios document, the resolution beside it and the assembly.
    holds('flow/project-scenarios.v1', doc, `${id}'s scenarios document`);
    holds('flow/project-resolution.v1', R.record(s), `${id}'s resolution record`);
    const A = R.assembly(s);
    holds('flow/project-assembly.v1', { contractId: 'project-assembly.v1', revision: doc.revision, scenarios: sha256(canonical(doc)), edges: A.edges, open: A.open, broken: A.broken, calls: A.calls }, `${id}'s assembly`);
    ok(doc.coverage.claimed + doc.unassigned.reduce((k, /** @type {any} */ u) => k + u.steps, 0) === doc.coverage.steps && doc.unassigned.every((/** @type {any} */ u) => kinds.has(u.kind)), `${id} ends with a step neither claimed nor given its reason by rule`);
    if (E.unassigned != null) ok(doc.unassigned.reduce((k, /** @type {any} */ u) => k + u.steps, 0) === E.unassigned, `${id} ends with ${doc.coverage.unassigned} steps no feature accounts for, not ${E.unassigned}`);
    if (E.scenarios) ok(JSON.stringify(doc.scenarios.map((/** @type {any} */ x) => x.id).sort()) === JSON.stringify([...E.scenarios].sort()), `${id} ends with scenarios ${doc.scenarios.map((/** @type {any} */ x) => x.id).join(', ')}, not ${E.scenarios.join(', ')}`);
    const d0 = start.resolved.includes(start.rev) ? R.document(start) : null;
    if (E.semantic && d0) ok((doc.digests.semantic === d0.digests.semantic) === (E.semantic === 'same'), `${id} ends with its meaning ${E.semantic === 'same' ? 'moved' : 'unmoved'}`);
    if (E.binding && d0) ok((doc.digests.binding === d0.digests.binding) === (E.binding === 'same'), `${id} ends with its binding ${E.binding === 'same' ? 'moved' : 'unmoved'}`);
  }
  if (E.fixtures) ok(s.ranFixtures && D.fixtures.fixtures.every((/** @type {any} */ f) => fixtureRun(D, f).holds), `${id} ends without every fixture holding`);
  // It ends on what it saves the person, shown with the records behind it: the way before beside this way, and never nothing.
  const g = gainOf(D, s);
  ok(g && g.saved > 0 && g.before > g.here, `${id} saves nothing: ${JSON.stringify(g && { before: g.before, here: g.here })}`);
  ok(s.focus === 'gain' && shellHtml(D, s).includes('class="sr-gain"'), `${id} doesn't end on what it saves, its records beside it`);
}
for (const x of D.needs) for (const b of x.beats) ok(beatIds.has(b), `need ${x.id}: no beat ${b}`);
{
  /** @type {Map<string, string>} */ const met = new Map();
  for (const x of D.needs) for (const c of x.by) { ok(!met.has(c), `${c} meets ${met.get(c)} and ${x.id}`); met.set(c, x.id); }
  for (const a of D.acts) ok(D.needs.some((/** @type {any} */ x) => x.by.includes(a.by)), `act ${a.id} is met by ${a.by}, which no need names`);
  // A need met by consumers of the experience lists exactly the steps whose scenarios those consumers drive, as each feature tags them.
  const consumers = new Set(D.experience.consumers.map((/** @type {any} */ c) => c.id));
  const tagged = new Map(/** @type {any[]} */ (D.experience.features).flatMap((f) => f.feature.scenarios.map((/** @type {any} */ x) => [x.id, x.providers])));
  const steps = Object.entries(D.scenes).flatMap(([sid, S]) => /** @type {any} */ (S).chapters.flatMap((/** @type {any} */ ch) => ch.beats.map((/** @type {any} */ b) => ({ ref: `${sid}#${ch.id}/${b.id}`, scenario: b.serves.scenario }))));
  for (const x of D.needs) {
    const own = x.by.filter((/** @type {string} */ c) => consumers.has(c));
    if (!own.length) continue;
    const want = steps.filter((st) => (tagged.get(st.scenario) ?? []).some((/** @type {string} */ p) => own.includes(p))).map((st) => st.ref);
    ok([...x.beats].sort().join(' ') === [...want].sort().join(' '), `need ${x.id} lists ${x.beats.filter((/** @type {string} */ b) => !want.includes(b)).join(', ') || 'no extra step'} and leaves out ${want.filter((b) => !x.beats.includes(b)).join(', ') || 'no step'}`);
  }
}
for (const u of D.uses) ok(!!D.scenes[u.scene], `use ${u.id}: no scene ${u.scene}`);

// Exercise edited external answers independently of the narrated example.
// Keep the original fixture and verification intact across retries and the suite.
{
  const suite = D.assembly.runs.suite;
  const scene = D.uses.find((/** @type {any} */ u) => D.scenes[u.scene].ends.executed).scene;
  const baseline = JSON.stringify([D.assembly.runs, D.output.records, D.obligations.cases]);
  const first = suite.cases.find((/** @type {any} */ c) => c.id === c.onMatch);
  const state = apply(D, initial(D, scene), 'execute');
  const copy = apply(D, state, 'trial:' + first.id);
  const earlier = typeIn(copy, 'input:trial-answer', 'a', D);
  const latest = typeIn(earlier, 'input:trial-answer', 'ab', D);
  ok(!latest.trial.matches && latest.trial.record.file.text === 'ab' &&
    latest.trial.record.inputDigest !== earlier.trial.record.inputDigest && latest.trial.record.root !== earlier.trial.record.root,
    'each edit must execute its own input and replace the returned bytes');
  const invalid = typeIn(latest, 'input:trial-request', '', D);
  ok(invalid.trial.invalid && !invalid.trial.trace && !invalid.trial.record && startIntegrated(D, invalid, true) === invalid,
    'invalid input clears output and cannot launch a suite');
  const restored = apply(D, invalid, 'restore');
  ok(!restored.trial.dirty && restored.trial.matches && restored.trial.record.inputDigest === copy.trial.record.inputDigest &&
    restored.trial.record.run !== copy.trial.record.run, 'reset must rerun the original case');
  let live = startIntegrated(D, latest, true);
  const paused = apply(D, live, 'freeze');
  ok(advanceIntegrated(D, paused) === paused, 'pausing an integrated run must hold the event');
  live = apply(D, paused, 'freeze');
  const events = [];
  while (live.playback) {
    const { event } = live.playback;
    if (event.count && !event.complete) events.push(live.trial.trace.visits[event.count - 1].id);
    else if (!event.count) ok(event.frame.image && event.frame.facts, 'a gesture must have its application frame');
    live = advanceIntegrated(D, live);
  }
  const visits = live.batch.flatMap((/** @type {any} */ r) => r.trace.visits);
  ok(JSON.stringify(events) === JSON.stringify(visits.map((/** @type {any} */ v) => v.id)) &&
    visits.every((/** @type {any} */ v) => v.kernel && v.returned === v.variant.outcome), 'animated calls must correspond to executed kernel visits in order');
  ok(live.batch.length === suite.cases.length && live.batch.every((/** @type {any} */ c) => c.matches === (c.id !== first.id)) &&
    new Set(live.batch.map((/** @type {any} */ c) => c.record.run)).size === suite.cases.length, 'a difference must survive the remaining isolated cases');
  ok(baseline === JSON.stringify([D.assembly.runs, D.output.records, D.obligations.cases]) && proofOf(D, state) === proofOf(D, live),
    'fixture edits and integrated runs must leave the baseline and proof intact');
}

// Follow the declarations into the file workspace. Change a real executable
// expression, rerun its fixture, and check the stale revision stays isolated.
{
  const state = initial(D, 'publish'), api = workspaceApi(D,state);
  const files = projectFiles(D,api), paths = D.surface.workspace.paths;
  const scenarios = Object.values(files).filter(f=>f.sc);
  const items = files[paths.manifest].value.files;
  ok(scenarios.length === api.doc.scenarios.length && items.length === Object.values(files).filter(f=>!['manifest','import'].includes(f.kind)).length,
    'every scenario has its own file and all transformed files appear in the manifest');
  for (const item of items) {
    const file = files[item.path];
    ok(file && file.kind!=='import' && sha256(file.text)===item.digest, 'wrong working project path or digest '+item.path);
    if (!file.sc) continue;
    const selected = apply(D,state,'ide:open:'+file.path);
    for (const c of file.cases) {
      const visit = apply(D,apply(D,selected,'ide:fixture:'+c.id),'ide:run').ide.result;
      ok(visit?.holds && visit.digest===item.digest.slice(7,19) && visit.id===c.id,
        'wrong case or source in the file run '+file.path+' '+c.id);
    }
    ok(files[item.feature]?.kind==='feature' && files[item.fixtures]?.kind==='cases' && item.calls.every((/** @type {any} */ c) =>
      files[c.target]?.sc.obligation===file.sc.operations.find((/** @type {any} */ op)=>op.id===c.operation)?.invokes),
      'feature, fixture or call missing from '+file.path);
  }
  const published = visualData(D,apply(D,state,'publish')).published;
  ok(published.manifest.digest === files[paths.manifest].digest &&
    published.features.every((/** @type {any} */ entry)=>files[paths.circuits+'/'+entry.scenario+paths.sej].digest===entry.circuit),
    'the published project must match the reviewed manifest and SEJ file digests');
  const file = files[D.surface.workspace.entry];
  const opened = apply(D,state,'ide:open:'+file.path);
  const assembly = apply(D,opened,'view:'+D.surface.views[0].id);
  const initialTree = shellHtml(D,assembly);
  ok(initialTree.includes('id="project-explorer"') && !initialTree.includes('data-t="ide:files"') &&
    visualData(D,assembly).explorer.path===paths.manifest, 'the assembly must keep Explorer and reveal the project manifest');
  const collapsed = apply(D,assembly,'ide:folder:'+paths.circuits);
  for (const f of scenarios) {
    const selected = apply(D,collapsed,'chip:'+f.sc.obligation);
    const shown = shellHtml(D,selected);
    ok(!selected.ide.enabled && selected.chip===f.sc.obligation && selected.ide.expanded.includes(paths.circuits) &&
      shown.includes('ed-file on" title="'+f.path+'"') && shown.includes('class="sr-canvas"'), 'cannot follow the selection in Explorer for '+f.path);
  }
  const root = apply(D,assembly,'chip:'+file.sc.obligation);
  const hidden = apply(D,root,'explorer');
  const edge = file.calls.find((/** @type {any} */ c)=>c.target);
  const nested = apply(D,hidden,'call:'+edge.operation);
  const restoredSidebar = apply(D,nested,'explorer');
  ok(!shellHtml(D,nested).includes('id="project-explorer"') && nested.chip===files[edge.target].sc.obligation &&
    visualData(D,restoredSidebar).explorer.path===edge.target && !restoredSidebar.ide.enabled &&
    restoredSidebar.trail.length===1, 'restoring Explorer must reveal the current callee without navigating away');
  // The Explorer folds to its edge as the view changes; slid out, as a person presses its tab, it still holds the tracked file.
  const rules = apply(D,apply(D,restoredSidebar,'view:'+D.surface.views[1].id),'lay:peek:explorer');
  ok(shellHtml(D,rules).includes('ed-file on" title="'+edge.target+'"'), 'Rules must retain the tracked file');
  const paused = apply(D,opened,'ide:debug');
  const enter = apply(D,apply(D,paused,'explorer'),'ide:into');
  const back = apply(D,enter,'explorer');
  ok(enter.ide.frames.length===2 && back.ide.frames===enter.ide.frames && back.ide.file===edge.target &&
    !back.ide.hidden && back.ide.tabs.includes(file.path), 'Explorer must retain tabs and the exact paused frame across a call');
  const baseline = apply(D,opened,'ide:run');
  const changed = JSON.parse(file.text), original = baseline.ide.result;
  const other = changed.outcomes.find((/** @type {any} */ o)=>o.id!==original.outcome);
  changed.steps.at(-1).expression.fields[D.ruleset.scenario.change] = {op:'literal',value:other.id};
  const draft = typeIn(baseline,'input:sej',JSON.stringify(changed),D);
  const redisplayed = apply(D,apply(D,draft,'explorer'),'explorer');
  ok(redisplayed.ide.edits===draft.ide.edits && redisplayed.ide.file===draft.ide.file, 'collapsing Explorer must preserve unsaved edits');
  ok(original.holds && !draft.ide.result && !targets(D,draft).has('publish'), 'editing must invalidate old results and block publication');
  const next = apply(D,draft,'ide:run'), working = bufferOf(D,files,next.ide,paths.manifest);
  const digest = working.value.files.find((/** @type {any} */ x)=>x.path===file.path).digest;
  ok(next.ide.result?.outcome===other.id && !next.ide.result.holds && next.ide.result.digest===digest.slice(7,19) &&
    file.digest!==digest && sha256(file.text)===file.digest, 'a changed SEJ expression must reach the new outcome under its own digest');
  const invalid = typeIn(next,'input:sej','{',D);
  ok(!invalid.ide.result && !targets(D,invalid).has('ide:run') && !targets(D,invalid).has('publish'), 'an incomplete edit must clear the run and block execution');
  const restored = apply(D,invalid,'ide:revert');
  ok(apply(D,restored,'ide:run').ide.result.digest===original.digest && targets(D,restored).has('publish'), 'reverting must restore the verified contents');
}

// A CLI uses the same output contract. Verify literal streams, empty output and non-zero status independently of the UI recording.
{
  const accepts = ajv.getSchema('https://www.sidefx.io/designs/sidefx-deterministic-scenario-resolution/run-output.draft.json#/$defs/output');
  const { root, run, revision, circuit, trace, outcome, input, inputDigest } = D.output.records[0];
  for (const exitCode of [0, 2]) {
    const terminal = { root, run, revision, circuit, trace, outcome, input, inputDigest, kind: 'cli', command: 'tool --check', stdout: exitCode ? '' : 'one\\ntwo\\n', stderr: exitCode ? '<error> & details' : '', exitCode };
    const rendered = terminalHtml(terminal, D.output.words);
    ok(accepts?.(terminal) && rendered.includes(terminal.command) && rendered.includes(`data-exit="${exitCode}"`) &&
      rendered.includes('data-stream="stdout"') && rendered.includes('data-stream="stderr"') &&
      rendered.includes(exitCode ? '&lt;error&gt; &amp; details' : terminal.stdout), 'CLI output must preserve command, separate literal streams and exit status');
  }
}

// ---------------------------------------------------------------- the debugger, and the application beside the paused step
{
  const { written } = await import(pathToFileURL(path.join(DESIGN, 'scripts/screens.mjs')).href);
  ok(await written(D) === fs.readFileSync(path.join(DESIGN, 'data/screens.json'), 'utf8'), "data/screens.json must be what the project's own code draws (node designs/sidefx-deterministic-scenario-resolution/scripts/screens.mjs)");
  const captureOf = (/** @type {any} */ r) => D.screens.captures.find((/** @type {any} */ c) => c.revision === r.revision && c.circuit === r.circuit && c.case === r.case);
  for (const r of D.screens.runs) ok(captureOf(r), `${r.circuit} ${r.case} at ${r.revision} must be captured`);
  const factsOfScreen = (/** @type {any} */ f) => { const { caption, ...rest } = f; return canonical(rest); };
  for (const rec of D.output.records) for (const c of D.screens.captures.filter((/** @type {any} */ c) => c.circuit === rec.circuit && c.case === rec.run))
    ok(factsOfScreen(D.screens.frames[Object.values(c.after).at(-1)].facts) === factsOfScreen(rec.ui.facts), `the screen captured for ${c.circuit} ${c.case} at ${c.revision} must be the recorded application's`);

  // The scene's own session, to the beat that keeps its condition.
  const W = D.surface.workspace.words, beats = beatsOf(D.scenes.debug);
  const set = beats.findIndex((/** @type {any} */ b) => b.do.some((/** @type {any} */ a) => a.click?.startsWith('ide:point:')));
  const kept = beats.findIndex((/** @type {any} */ b) => b.do.some((/** @type {any} */ a) => a.type === 'input:condition'));
  let s = initial(D, 'debug');
  for (let k = 0; k <= kept; k++) { s = begin(D, s, k); for (const a of beats[k].do) s = a.click ? apply(D, s, a.click) : a.type ? typeIn(s, a.type, a.text ?? '', D) : s; }
  const plain = (() => { let x = initial(D, 'debug'); for (let k = 0; k < set; k++) { x = begin(D, x, k); for (const a of beats[k].do) if (a.click) x = apply(D, x, a.click); } return apply(D, x, 'ide:open:' + s.ide.file); })();
  const digests = (/** @type {any} */ x) => { const files = projectFiles(D, workspaceApi(D, x)); return canonical(Object.keys(files).map((p) => bufferOf(D, files, x.ide, p).digest)); };
  const [[path0, points]] = Object.entries(s.ide.points), [[step, point]] = Object.entries(/** @type {any} */ (points));
  ok(point.condition && digests(s) === digests(plain), 'a breakpoint and its condition must change no file and no digest');
  const file = bufferOf(D, projectFiles(D, workspaceApi(D, s)), s.ide, path0), steps = file.value.steps.map((/** @type {any} */ x) => x.name);
  const later = steps[steps.indexOf(step) + 1], editing = apply(D, s, `ide:condition:${path0}#${step}`);
  for (const [text, says] of [[JSON.stringify({ op: 'path', path: later }), W.conditionUnread], [JSON.stringify({ op: 'not-an-operator' }), W.conditionOperator]]) {
    const typed = typeIn(editing, 'input:condition', text, D);
    ok(!targets(D, typed).has('ide:keep') && String(visualData(D, typed).workspace.conditionError).startsWith(says), `a condition (${text}) the kernel can't evaluate at ${step} must not be kept`);
  }
  // Where the kernel finds the condition true, on each fixture's own scope at the breakpoint, and nowhere else.
  const expected = file.cases.filter((/** @type {any} */ c) => {
    const at = apply(D, apply(D, plain, 'ide:fixture:' + c.id), 'ide:debug').ide.frames[0].events.find((/** @type {any} */ e) => e.name === step);
    return preview(JSON.parse(point.condition), { input: at.scope }).value === true;
  }).map((/** @type {any} */ c) => c.id);
  let x = apply(D, s, 'ide:every'); const paused = [], first = x;
  for (let guard = 0; x.ide.frames.length && guard < 1000; guard++) { if (x.ide.hit) paused.push(x.ide.frames[0].id); x = apply(D, x, 'ide:resume'); }
  ok(expected.length > 0 && expected.length < file.cases.length && canonical(paused) === canonical(expected) && x.ide.results.length === file.cases.length &&
    canonical(x.ide.skipped.map((/** @type {any} */ k) => k.fixture)) === canonical(file.cases.map((/** @type {any} */ c) => c.id).filter((/** @type {string} */ id) => !expected.includes(id))),
    `debugging every fixture must pause exactly where the condition holds (${expected.join(', ')}), not at ${paused.join(', ')}`);
  // Run to cursor, to every later step; the application beside each pause is the screen captured after the last step that ran.
  const top = first.ide.frames.at(-1), world = R.world(first.rev).digest;
  const capture = D.screens.captures.find((/** @type {any} */ c) => c.digest === world && c.circuit === file.sc.id && c.case === top.id);
  ok(capture, `the paused fixture ${top.id} of ${file.sc.id} must have its screens captured at its revision`);
  for (const ev of top.events.slice(top.index + 1)) {
    const cursor = apply(D, first, 'ide:cursor:' + ev.name), there = apply(D, cursor, 'ide:to-cursor'), at = there.ide.frames.at(-1), done = at.events[at.index - 1].name;
    const drawn = shellHtml(D, there);
    ok(targets(D, cursor).has('ide:to-cursor') && there.ide.focus === ev.name && at.events[at.index].name === ev.name, `run to cursor must pause at ${ev.name}`);
    ok(drawn.includes(`data-step="${done}"`) && drawn.includes(`data-screen="${at.events[at.index - 1].screen?.ref}"`) && capture?.after[done] === at.events[at.index - 1].screen?.ref,
      `the application beside ${ev.name} must be the screen captured after ${done}`);
  }
  // A CLI project's terminal stands beside the step as a UI project's screen does.
  const contract = JSON.parse(fs.readFileSync(path.join(DESIGN, 'contracts/screens.draft.schema.json'), 'utf8'));
  for (const example of contract.examples ?? []) {
    holds('screens', example, "the screens contract's example");
    for (const [ref, frame] of Object.entries(/** @type {any} */ (example.frames)).filter(([, f]) => /** @type {any} */ (f).command != null)) {
      const swapped = { ...first, ide: { ...first.ide, frames: [...first.ide.frames.slice(0, -1), { ...top, events: top.events.map((/** @type {any} */ e, /** @type {number} */ i) => i === top.index - 1 ? { ...e, screen: { ref, ...frame } } : e) }] } };
      const drawn = besideScreen(D, swapped, '');
      ok(drawn.includes('data-output="cli"') && drawn.includes(`data-screen="${ref}"`) && drawn.includes('data-command') && drawn.includes('data-stream="stdout"'), "a CLI project's terminal must stand beside the paused step");
    }
  }
}

// ---------------------------------------------------------------- Build: software built from a new SEJ project, proved on its fixtures
{
  const B = D.build, X = D.experience, id = Object.keys(D.scenes).find((k) => D.scenes[k].start?.build), s = id ? finals[id] : null;
  const F = X.features.find((/** @type {any} */ f) => f.scene === id)?.feature;
  ok(!!F && !!s?.build, 'Build plays as a scene of its own, speaking for its feature');
  if (F && s?.build) {
    // Every feature it builds is canonical: its file is what its spec writes.
    for (const f of B.features) ok(gherkinOf(f.spec) === f.text, `${f.path} isn't canonical: its Gherkin isn't what its spec writes`);
    // What the engineer typed is the data's, never other words: the feature ends as the example's file, compiled to its spec.
    ok(s.build.feature === B.features[0].text && canonical(s.build.spec) === canonical(B.features[0].spec), `the feature Build types isn't ${B.features[0].path}`);
    ok(!!compileOf(D, B.features[0].text)?.spec, `the Gherkin compiler refuses ${B.features[0].path}`);
    // Every completion the editor offers is the rule's, from the bound ports' contracts: each edit a completion writes is what completionsOf gives.
    const bound = worldOf(D, { spec: B.features[0].spec, done: B.stages.filter((/** @type {any} */ st) => st.how === 'press').map((/** @type {any} */ st) => st.id), typed: {} })[B.features[0].spec.id];
    for (const st of B.stages.filter((/** @type {any} */ x) => x.how === 'complete')) for (const e of st.edits) {
      const [, , step, , , field] = e.change.split('/'), c = completionsOf(bound, step).find((x) => x.field === field);
      ok(!!c && canonical(c.to) === canonical(e.to), `${st.file} ${e.change}: the completion the bound ports' contracts give is ${c ? JSON.stringify(c.to) : 'none'}`);
    }
    // Each condition and fixture typed is the data's, and so is the breakpoint's condition.
    for (const st of B.stages.filter((/** @type {any} */ x) => x.how === 'type')) for (const e of st.edits) {
      const g = e.change ? e.change.split('/')[2] : e.example.expect?.outcome, v = s.build.typed[`${st.id}:${g}`];
      ok(canonical(v) === canonical(e.change ? e.to : e.example), `${st.file}: what the engineer typed for ${g} isn't the data's`);
    }
    ok(!!s.build.condition && canonical(s.build.condition.when) === canonical(B.condition.when), 'the breakpoint condition Build types isn’t data/build.json’s');
    // What was built stays what was built. A table row broken after assembly is refused, the SEJ stays as it last compiled, the kept
    // manifest is unchanged, and the working project answers UNBUILT on the side the change is on, naming the build it keeps.
    {
      const kept = buildResult(D, s), row = s.build.feature.split('\n').findIndex((/** @type {string} */ l) => /^\s*\|.*\|\s*$/.test(l));
      const draft = s.build.feature.split('\n').map((/** @type {string} */ l, /** @type {number} */ i) => i === row ? l.replace(/\|\s*$/, '') : l).join('\n');
      const after = buildType(D, s, 'input:build-feature', draft), r = buildResult(D, after);
      ok(kept.status === B.outcomes.built && !!compileOf(D, draft)?.refused, 'a table row broken after assembly must be refused by the Gherkin compiler');
      ok(r.status === B.outcomes.unbuilt && r.kept === kept.manifest && r.failed?.side === B.outcomes.changed && canonical(buildManifest(D, after)) === canonical(buildManifest(D, s)),
        `a refused feature after assembly must leave the build it kept and answer ${B.outcomes.unbuilt}: it answers ${r.status}, keeping ${r.kept ?? 'nothing'}`);
      holds(`flow/${B.contracts.result}`, r, 'the result of a project changed since its build');
    }
    // The request it sends is its feature's input and the result it reaches its feature's outcome; the manifest is made by a provider of it.
    ok(B.contracts.request === F.input.contract && B.contracts.result === F.outcomeContract, `Build sends ${B.contracts.request} and ends on ${B.contracts.result}, and ${F.id} takes ${F.input.contract} and answers ${F.outcomeContract}`);
    ok(X.consumers.some((/** @type {any} */ c) => c.produces.includes(B.contracts.manifest) && F.providers.some((/** @type {any} */ p) => p.id === c.id)), `no provider of ${F.id} produces ${B.contracts.manifest}`);
    // What the scene ends on is its contracts' examples, and the scene that ends on the built software's outcome names that software (scripts/build-examples.mjs).
    const { written } = await import(pathToFileURL(path.join(DESIGN, 'scripts/build-examples.mjs')).href);
    for (const [f, text] of written(D)) ok(fs.readFileSync(f, 'utf8') === text, `${path.relative(DESIGN, f)} isn't what Build ends on (node designs/sidefx-deterministic-scenario-resolution/scripts/build-examples.mjs)`);
    // Build's fixtures are the fixture generator's on the recorded answers, never typed: only each one's name and note are the engineer's.
    const { generated } = await import(pathToFileURL(path.join(DESIGN, 'scripts/generate-fixtures.mjs')).href), g = generated(D);
    ok(fs.readFileSync(g.file, 'utf8') === g.text, `${path.relative(DESIGN, g.file)} isn't what the fixture generator writes (node designs/sidefx-deterministic-scenario-resolution/scripts/generate-fixtures.mjs)`);
    const agent = sha256(canonical(buildManifest(D, s)));
    for (const f of B.features) ok(X.features.some((/** @type {any} */ x) => x.scene !== id && x.feature.outcomeContract === f.spec.outcomeContract), `${f.spec.id} answers ${f.spec.outcomeContract}, which no scene ends on`);
    // Every document a fixture mocks is one Transform produces or a contract's example holds, by digest and contract: the fixtures are the agent's real answers.
    /** @type {Map<string, string>} */ const made = new Map();
    const T = Object.keys(D.scenes).find((k) => X.features.find((/** @type {any} */ x) => x.scene === k)?.feature.outcomeContract === B.features[0].spec.outcomeContract);
    if (T) {
      const t0 = apply(D, initial(D, T), D.scenes[T].chapters[0].beats[0].do.find((/** @type {any} */ a) => a.click)?.click ?? ''), tN = finals[T];
      for (const x of [t0, tN]) { made.set(sha256(canonical(R.document(x))), 'project-scenarios.v1'); made.set(sha256(canonical(R.record(x))), 'project-resolution.v1'); }
    }
    made.set(sha256(canonical(D.inference)), 'scenario-inference.v1');
    const dirOf = path.join(DESIGN, 'contracts/flow');
    for (const f of fs.readdirSync(dirOf)) for (const e of JSON.parse(fs.readFileSync(path.join(dirOf, f), 'utf8')).examples ?? []) {
      if (e.contractId) made.set(sha256(canonical(e)), e.contractId);
      for (const d of e.documents ?? []) made.set(d.digest, d.contract);
      if (e.contractId === B.features[0].spec.outcomeContract) ok(e.agent === agent, `${f}'s example names ${e.agent ?? 'no agent'}, and Build built ${agent}`);
    }
    const fixtures = B.stages.flatMap((/** @type {any} */ st) => st.kept).filter((/** @type {any} */ e) => e.example).map((/** @type {any} */ e) => e.example);
    ok(fixtures.length > 0, 'Build writes no fixture');
    for (const f of fixtures) for (const [step, a] of Object.entries(f.answers ?? {})) for (const [k, v] of Object.entries(/** @type {any} */ (a))) {
      if (!v?.digest) continue;
      ok(made.get(v.digest) === v.contract, `fixture ${f.label}: ${step}'s ${k} (${v.contract} ${v.digest.slice(7, 19)}) is no document Transform produces or a contract holds`);
    }
  }
}

// ---------------------------------------------------------------- the experience contract is upstream of every beat
{
  const X = D.experience, FS = /** @type {any[]} */ (X.features).map((f) => f.feature), subjects = new Set(D.obligations.obligations.map((/** @type {any} */ o) => o.id));
  const scenarios = new Set(FS.flatMap((f) => f.scenarios.map((/** @type {any} */ x) => x.id)));
  const served = new Set(), touched = new Set();
  // The engineering contract survives replacing the example repository. Sample identities
  // belong to the scenes and their subject features, never to the service's Gherkin.
  const normal = (/** @type {string} */ value) => ' ' + value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  const examples = new Set([
    D.project.name, ...D.project.from.files.map((/** @type {any} */ file) => file.path),
    ...R.reading(D.project.revisions[0].id).triggers.map((/** @type {any} */ t) => t.action),
    ...D.obligations.obligations.flatMap((/** @type {any} */ o) => [o.id, o.title, o.intent.scenario]),
    ...D.obligations.cases.map((/** @type {any} */ c) => c.label)
  ]);
  const roles = new Map(/** @type {[string, string[]][]} */ (X.consumers.map((/** @type {any} */ c) => [c.id, c.serves])));
  for (const { scene, feature } of X.features) {
    const text = normal(fs.readFileSync(path.join(DESIGN, D.featureFiles[scene]), 'utf8'));
    for (const name of examples) ok(!text.includes(normal(name)), `${feature.id}: move the project example "${name}" into the scene or fixture`);
    for (const p of feature.providers) ok(roles.has(p.id), `${feature.id}: ${p.id} needs a service consumer contract`);
    for (const sc of feature.scenarios) for (const p of sc.providers) {
      ok(roles.get(p)?.includes(sc.id), `${feature.id} / ${sc.id}: ${p} must serve the process independently of the sample project`);
    }
  }
  ok(Object.keys(D.scenes).length === X.features.length && Object.keys(D.scenes).every((id) => X.features.some((/** @type {any} */ f) => f.scene === id)), 'every scene has a feature file of its own, and every feature file speaks for a scene');
  for (const [id, scene] of Object.entries(D.scenes)) for (const b of beatsOf(scene)) {
    const F = X.features.find((/** @type {any} */ f) => f.scene === id)?.feature;
    const sc = F?.scenarios.find((/** @type {any} */ x) => x.id === b.serves.scenario);
    ok(!!sc, `${id} ${b.id} serves ${b.serves.scenario}, which ${F?.id ?? 'no feature of this scene'} has no scenario for`);
    if (!sc) continue;
    const html = captionHtml(b);
    const visible = html.replace(/<[^>]+>/g, '').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&');
    const marked = [...html.matchAll(/data-provider="([^"]+)"/g)].map(m => m[1]);
    ok(b.id === sc.id && !served.has(sc.id) && visible === captionOf(sc), `${id} ${b.id} must show its own canonical Given, When and Then`);
    ok(JSON.stringify(marked) === JSON.stringify(sc.providers), `${id} ${b.id} must highlight the providers of its effects`);
    for (const o of b.serves.subjects) ok(subjects.has(o), `${id} ${b.id} touches ${o}, which no obligation declares`);
    served.add(b.serves.scenario); b.serves.subjects.forEach((/** @type {string} */ o) => touched.add(o));
  }
  for (const F of FS) for (const x of F.scenarios) ok(served.has(x.id), `no beat demonstrates ${F.id}'s scenario ${x.id}`);
  for (const o of subjects) ok(touched.has(o), `no beat touches the obligation ${o}`);
  for (const F of FS) ok(F.story.as.toLowerCase() === X.service.consumer.toLowerCase(), `${F.id}'s story is for ${F.story.as}, and the service is for ${X.service.consumer}`);
  const met = new Set(D.needs.flatMap((/** @type {any} */ x) => x.by));
  for (const side of X.service.sides) for (const b of side.by) ok(met.has(b), `the service's ${side.side} is realized by ${b}, which no need is met by`);
  for (const F of FS) for (const pr of F.providers) ok(met.has(pr.id), `${F.id} consumes ${pr.id}, which no need is met by`);
}
ok(Object.keys(D.scenes).every((id) => D.uses.some((/** @type {any} */ u) => u.scene === id)), 'every scene plays a use case');

// The model selects the default before the resolver sees the alternatives. Neither
// the response nor its order is part of the facts the kernel is allowed to test.
for (const rec of D.inference.inferences) {
  const rev = D.project.revisions.find((/** @type {any} */ r) => R.world(r.id).digest === rec.revision)?.id;
  if (!rev) throw new Error(`${rec.action} has no revision for its recommendation`);
  const state = { rev, observed: [rev], inScope: rec.candidates, supplied: [], accepted: {} };
  const trigger = R.reading(rev).triggers.find((/** @type {any} */ t) => t.action === rec.action);
  const facts = R.factsOf(state, trigger), declarations = R.declarations(state);
  for (const order of [declarations, [...declarations].reverse()]) {
    const result = R.run(facts, order);
    const selected = checkedDefault(rec, { ...result, tried: result.disposition, trigger, facts }, D.ruleset);
    ok(selected === rec.default, `${rec.action} default must agree with the resolver in either order`);
  }
}

// ---------------------------------------------------------------- every consumer downstream holds a consumer contract
{
  const X = D.experience, FS = /** @type {any[]} */ (X.features).map((f) => f.feature), cs = /** @type {any[]} */ (X.consumers), ids = new Set(cs.map((c) => c.id));
  const scen = new Map(FS.flatMap((F) => F.scenarios.map((/** @type {any} */ x) => [x.id, F.id])));
  ok(ids.size === cs.length, 'every consumer contract is named once');
  for (const side of X.service.sides) for (const b of side.by) ok(cs.some((c) => c.id === b && c.side === side.side), `${b} realizes the service's ${side.side} and holds no consumer contract there`);
  for (const c of cs) ok(X.service.sides.some((/** @type {any} */ x) => x.side === c.side && x.by.includes(c.id)), `${c.id} holds a consumer contract, and no side of the service is realized by it`);
  for (const F of FS) for (const pr of F.providers) ok(ids.has(pr.id), `${F.id} consumes ${pr.id}, which holds no consumer contract`);
  ok(cs.some((c) => c.kind === 'agent'), 'the agents involved hold consumer contracts');
  for (const c of cs) for (const x of c.serves) ok(scen.has(x), `${c.id} serves ${x}, which no feature has a scenario for`);
  for (const [x, F] of scen) ok(cs.some((c) => c.serves.includes(x)), `no consumer serves ${F}'s scenario ${x}`);
  // A consumer serves exactly the scenarios whose captions name it, and a feature's providers are exactly the ones its captions name, each of its consumer's kind.
  for (const c of cs) for (const x of c.serves) ok(FS.some((F) => F.scenarios.some((/** @type {any} */ sc) => sc.id === x && sc.providers.includes(c.id))), `${c.id} serves ${x}, whose caption doesn't name it`);
  for (const F of FS) {
    const tagged = new Set(F.scenarios.flatMap((/** @type {any} */ x) => x.providers)), table = new Set(F.providers.map((/** @type {any} */ p) => p.id));
    ok(tagged.size === table.size && [...tagged].every((p) => table.has(p)), `${F.id}'s providers are ${[...table].join(', ')}, and its captions name ${[...tagged].join(', ')}`);
    for (const p of F.providers) ok(cs.find((c) => c.id === p.id)?.kind === p.kind, `${F.id} names ${p.id} a ${p.kind}, and its consumer contract says ${cs.find((c) => c.id === p.id)?.kind}`);
  }
  // Each feature has its own input and outcome, and every contract consumed is an input or produced, every contract produced consumed or an outcome.
  const IN = new Set(FS.map((F) => F.input.contract)), OUT = new Set(FS.map((F) => F.outcomeContract)), made = new Set(cs.flatMap((c) => c.produces)), read = new Set(cs.flatMap((c) => c.consumes));
  ok(IN.size === FS.length && OUT.size === FS.length, 'every feature has an input contract and an outcome contract of its own');
  for (const c of cs) for (const k of c.consumes) ok(IN.has(k) || made.has(k), `${c.id} consumes ${k}, which no consumer produces and isn't a feature's input`);
  for (const c of cs) for (const k of c.produces) ok(OUT.has(k) || read.has(k), `${c.id} produces ${k}, which no consumer consumes and isn't a feature's outcome`);
  for (const F of FS) {
    // Within its scene: a provider fires on any one contract that is the scene's input or produced in the scene (reading the rest by identity and digest),
    // producing the input is where the path starts and consuming or producing the outcome where it ends, and every provider stands on a path.
    const mine = new Set(F.scenarios.map((/** @type {any} */ x) => x.id)), S = cs.filter((c) => c.serves.some((/** @type {string} */ x) => mine.has(x)));
    const down = new Set(S.filter((c) => c.produces.includes(F.input.contract)).map((c) => c.id)), have = new Set([F.input.contract]);
    for (let grew = true; grew;) { grew = false; for (const c of S) if (!down.has(c.id) && c.consumes.some((/** @type {string} */ k) => have.has(k))) { down.add(c.id); c.produces.forEach((/** @type {string} */ k) => have.add(k)); grew = true; } }
    const up = new Set(S.filter((c) => c.consumes.includes(F.outcomeContract) || c.produces.includes(F.outcomeContract)).map((c) => c.id)), need = new Set([F.outcomeContract]);
    for (const c of S) if (up.has(c.id)) c.consumes.forEach((/** @type {string} */ k) => need.add(k));
    for (let grew = true; grew;) { grew = false; for (const c of S) if (!up.has(c.id) && c.produces.some((/** @type {string} */ k) => need.has(k))) { up.add(c.id); c.consumes.forEach((/** @type {string} */ k) => need.add(k)); grew = true; } }
    for (const c of S) ok(down.has(c.id) && up.has(c.id), `${F.id}: ${c.id} stands on no path from ${F.input.contract} to ${F.outcomeContract}${down.has(c.id) ? '' : ' (nothing it consumes reaches it)'}${up.has(c.id) ? '' : ' (nothing it produces reaches the outcome)'}`);
    ok(S.some((c) => c.side === 'micro-frontend' && (c.consumes.includes(F.outcomeContract) || c.produces.includes(F.outcomeContract))), `${F.id}'s outcome ${F.outcomeContract} reaches the engineer through no micro frontend serving its scene`);
    ok(cs.filter((c) => c.produces.includes(F.outcomeContract)).length === 1, `${F.id}'s outcome ${F.outcomeContract} has one producer, the consumer that decides it`);
  }
}

// ---------------------------------------------------------------- every contract a consumer names has its schema
// contracts/flow/<id>.draft.schema.json, one per id: a versioned one requires its own contractId; a scene's request is exactly its feature's input fields;
// a scene's outcome states exactly its feature's outcomes; every example holds, and what has no example is held as the design computes it.
{
  const X = D.experience, FS = /** @type {any[]} */ (X.features).map((f) => f.feature), cs = /** @type {any[]} */ (X.consumers);
  const named = new Set([...FS.flatMap((F) => [F.input.contract, F.outcomeContract]), ...cs.flatMap((c) => [...c.consumes, ...c.produces])]);
  const dirOf = path.join(DESIGN, 'contracts/flow'), files = fs.readdirSync(dirOf).filter((/** @type {string} */ f) => f.endsWith('.draft.schema.json'));
  const flow = new Map(files.map((/** @type {string} */ f) => [f.replace('.draft.schema.json', ''), JSON.parse(fs.readFileSync(path.join(dirOf, f), 'utf8'))]));
  for (const id of named) ok(flow.has(id), `${id} is named by a consumer and has no contracts/flow/${id}.draft.schema.json`);
  for (const id of flow.keys()) ok(named.has(id), `contracts/flow/${id} is named by no consumer or feature`);
  const constOf = (/** @type {any} */ s) => s.properties?.contractId?.const ?? s.allOf?.map((/** @type {any} */ x) => x.properties?.contractId?.const).find(Boolean);
  const requires = (/** @type {any} */ s) => s.required?.includes('contractId') || s.allOf?.some((/** @type {any} */ x) => x.required?.includes('contractId'));
  for (const [id, s] of flow) {
    ok(s.$id === `https://www.sidefx.io/designs/sidefx-deterministic-scenario-resolution/flow/${id}.draft.json`, `contracts/flow/${id}'s $id names another contract`);
    if (/\.v\d+$/.test(id)) ok(constOf(s) === id && requires(s), `${id} must require its own contractId`);
    const v = ajv.getSchema(s.$id);
    for (const e of s.examples ?? []) ok(v?.(e), `${id}'s example breaks it: ${ajv.errorsText(v?.errors)}`);
  }
  const bare = (/** @type {any} */ x) => JSON.stringify(x, (k, v) => (k === 'description' ? undefined : v));
  for (const F of FS) {
    const r = flow.get(F.input.contract), o = flow.get(F.outcomeContract);
    if (r) {
      const fields = Object.keys(r.properties ?? {}).filter((k) => k !== 'contractId');
      ok(r.additionalProperties === false && bare(fields) === bare(F.input.fields.map((/** @type {any} */ f) => f.name)), `${F.input.contract} carries ${fields.join(', ')}, and ${F.id}'s input is ${F.input.fields.map((/** @type {any} */ f) => f.name).join(', ')}`);
      for (const f of F.input.fields) ok(bare(r.properties[f.name]) === bare(f.schema), `${F.input.contract}'s ${f.name} differs from ${F.id}'s input`);
      ok(bare([...r.required].sort()) === bare(['contractId', ...F.input.fields.filter((/** @type {any} */ f) => f.required !== false).map((/** @type {any} */ f) => f.name)].sort()), `${F.input.contract} requires other fields than ${F.id}'s input`);
      ok((r.examples ?? []).length > 0, `${F.input.contract} has no example`);
    }
    if (o) {
      ok(bare(o.properties?.status?.enum) === bare(F.outcomes.map((/** @type {any} */ x) => x.id)), `${F.outcomeContract}'s statuses aren't ${F.id}'s outcomes`);
      ok((o.examples ?? []).length > 0, `${F.outcomeContract} has no example`);
    }
  }
  // Every provider row names its own spec and the contracts it is handed in its scene: the scene's request, or what another provider of the
  // scene produces, never another scene's request.
  const inputs = new Set(FS.map((F) => F.input.contract));
  for (const F of FS) for (const p of F.providers) {
    const c = cs.find((x) => x.id === p.id), others = cs.filter((x) => x.id !== p.id && F.providers.some((/** @type {any} */ q) => q.id === x.id));
    const want = (c?.consumes ?? []).filter((/** @type {string} */ k) => k === F.input.contract || (!inputs.has(k) && others.some((o) => o.produces.includes(k))));
    ok(p.spec === p.id && bare(p.takes ?? []) === bare(want), `${F.id}'s provider ${p.id} takes ${(p.takes ?? []).join(', ') || 'nothing'} with spec ${p.spec}, and is handed ${want.join(', ')}`);
  }
  // One project id: every contract holds a project to the same pattern, identity's, which a digit first and a capital pass.
  {
    /** @type {Set<string>} */ const patterns = new Set();
    const walk = (/** @type {any} */ o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === 'project' && v && typeof v === 'object' && /** @type {any} */ (v).pattern) patterns.add(/** @type {any} */ (v).pattern); walk(v); } };
    for (const dir of ['contracts', 'contracts/flow']) for (const f of fs.readdirSync(path.join(DESIGN, dir)).filter((/** @type {string} */ x) => x.endsWith('.json'))) walk(JSON.parse(fs.readFileSync(path.join(DESIGN, dir, f), 'utf8')));
    ok(patterns.size === 1, `contracts hold a project id to ${patterns.size} patterns: ${[...patterns].join(' ')}`);
    const [pattern] = patterns, ids = ['f6180f81-0b5e-4f0e-9a51-1c2d3e4f5a6b', '0a1b2c3d-4e5f-6a7b-8c9d-0e1f2a3b4c5d', 'TinySvgEditor'];
    ok(!!pattern && ids.every((x) => new RegExp(pattern).test(x)), `the project pattern ${pattern} refuses an id identity issues`);
  }
  // Each scene's outcome carries what its producer handled, the counts the Saves tile reads (gainOf's record), so no view works one out.
  {
    const counts = ['compared', 'placed', 'checked', 'traced', 'proved', 'stored'];
    for (const F of FS) { const h = flow.get(F.outcomeContract)?.properties?.handled; ok(!!h && flow.get(F.outcomeContract).required.includes('handled') && bare(h.required) === bare(counts), `${F.outcomeContract} doesn't carry what its producer handled`); }
  }
  // Only a scene an agent consumes the request of is played as an agent's turn: Execute's request goes straight to the scenario runner.
  for (const F of FS) {
    const byAgent = cs.some((c) => c.kind === 'agent' && c.consumes.includes(F.input.contract)), S = Object.values(D.scenes).find((/** @type {any} */ x) => x.chapters.some((/** @type {any} */ ch) => ch.beats.some((/** @type {any} */ b) => F.scenarios.some((/** @type {any} */ y) => y.id === b.serves.scenario))));
    const turns = /** @type {any} */ (S)?.chapters.flatMap((/** @type {any} */ ch) => ch.beats.filter((/** @type {any} */ b) => b.do.some((/** @type {any} */ a) => a.turn))) ?? [];
    ok(byAgent || !turns.length, `${F.id} is no agent's turn, and ${turns.map((/** @type {any} */ b) => b.id).join(', ')} play one`);
  }
  // What the design computes, and the contracts with no example, are held to the contracts the consumers name.
  for (const rec of D.inference.inferences) holds('flow/scenario-inference.v1', { ...rec, contractId: 'scenario-inference.v1' }, `the inference for ${rec.action}`);
  for (const rec of D.output.records) holds('flow/run-output.v1', { ...rec, contractId: 'run-output.v1' }, `the output of ${rec.run}`);
  for (const [id, s] of flow) ok((s.examples ?? []).length || ['project-scenarios.v1', 'project-resolution.v1', 'project-assembly.v1', 'scenario-inference.v1', 'run-output.v1', 'sej-source', 'feature-spec'].includes(id), `${id} has neither an example nor a computed record held to it`);
  // The integration plan binds every consumer in one section, so none is left out of what sfx-platform holds.
  const plan = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/integration/plans/scenario-resolution.json'), 'utf8'));
  const all = cs.map((c) => c.id).sort().join(' ');
  ok(Object.values(plan.binds.sections).some((/** @type {any} */ s) => [...(s.consumers ?? [])].sort().join(' ') === all), 'no section of the integration plan binds every consumer of the experience contract');
  // Every word of a model's label is the project's own, its feature's, or a plain word the wording data lists.
  const words = (/** @type {string} */ t) => t.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const vocab = new Set([...D.project.from.files.flatMap((/** @type {any} */ f) => words(fs.readFileSync(path.join(DESIGN, f.file), 'utf8'))), ...D.wording.plain]);
  for (const [id, { label }] of Object.entries(D.wording.scenarios)) {
    const o = D.obligations.obligations.find((/** @type {any} */ x) => x.id === id), own = new Set(words(JSON.stringify([o?.title, o?.spec?.title, o?.spec?.story]))), off = words(label).filter((w) => !vocab.has(w) && !own.has(w));
    ok(!!o && !off.length, `the wording of ${id} uses ${off.join(', ')}, which neither the project nor its feature says`);
  }
}

// ---------------------------------------------------------------- nothing the data holds is written in code
// The design's code is what sfx-platform takes as its pattern: it names no obligation, scenario, disposition, act, fixture, revision, action,
// case or change as a literal, and no glyph (each glyph is a role in data/glyphs.json). Each is read from the data.
{
  const ids = new Set([
    ...D.obligations.obligations.flatMap((/** @type {any} */ o) => [o.id, o.intent.scenario, ...o.contracts.variants.map((/** @type {any} */ v) => v.outcome)]),
    ...D.obligations.cases.map((/** @type {any} */ c) => c.id), ...D.obligations.supplied.map((/** @type {any} */ x) => x.id),
    ...D.dispositions.dispositions.map((/** @type {any} */ x) => x.id), ...D.acts.map((/** @type {any} */ a) => a.id), ...D.fixtures.fixtures.map((/** @type {any} */ f) => f.id),
    ...D.project.revisions.map((/** @type {any} */ r) => r.id), ...R.reading(D.project.revisions[0].id).triggers.map((/** @type {any} */ t) => t.action),
    ...Object.keys(D.surface.changes), ...kinds,
    // Build's example: the project, the features it builds, their fixtures and outcomes, never written in the code that builds any software.
    D.build.project, D.build.name, ...D.build.features.flatMap((/** @type {any} */ f) => [f.spec.id, f.spec.input.contract, f.spec.outcomeContract, ...f.spec.outcomes.map((/** @type {any} */ o) => o.id), ...f.spec.scenarios.map((/** @type {any} */ x) => x.id)]),
    ...D.build.stages.flatMap((/** @type {any} */ st) => st.kept).filter((/** @type {any} */ e) => e.example).map((/** @type {any} */ e) => e.example.label), ...Object.values(D.build.outcomes),
    // The language edit's example: its profiles, its outcomes and the documents it writes, read from data/language.json.
    ...Object.keys(D.language.profiles), ...Object.values(D.language.profiles).flatMap((/** @type {any} */ p) => [p.language, p.file]), ...Object.values(D.language.outcomes), ...Object.values(D.language.contracts),
    // The proof's example: its projects, their capabilities, outcomes, scenarios and fixtures, and the cases it admits, read from the data.
    ...Object.values(D.projects).flatMap((/** @type {any} */ P) => [P.project, P.name, ...P.features.flatMap((/** @type {any} */ f) => [f.spec.id, f.spec.input.contract, f.spec.outcomeContract, ...f.spec.outcomes.map((/** @type {any} */ o) => o.id), ...f.spec.scenarios.map((/** @type {any} */ x) => x.id), ...f.spec.providers.map((/** @type {any} */ x) => x.id)]),
      ...P.stages.flatMap((/** @type {any} */ st) => st.kept).filter((/** @type {any} */ e) => e.example).map((/** @type {any} */ e) => e.example.label), ...P.implementations.map((/** @type {any} */ x) => x.port)]),
    ...D.prove.plan.admission.map((/** @type {any} */ a) => a.label), D.prove.proof.verdict,
  ]);
  /** @type {string[]} */ const found = [];
  for (const f of ['js/view.js', 'js/project-files.js', 'js/editor.js', 'js/trials.js', 'js/resolve.js', 'js/mount.js', 'js/camera.js', 'js/review.js', 'js/build.js', 'js/language.js', 'js/prove.js', 'scripts/bundle.mjs']) {
    fs.readFileSync(path.join(DESIGN, f), 'utf8').split('\n').forEach((l, i) => {
      if (/^\s*(\/\/|\*)/.test(l)) return;
      for (const m of l.matchAll(/'([^'\\]{2,80})'|"([^"\\]{2,80})"/g)) { const v = m[1] ?? m[2]; if (ids.has(v)) found.push(`${f}:${i + 1} names ${v}, which the data holds`); }
    });
  }
  const { glyphCheck } = await import(pathToFileURL(path.join(DESIGNS, 'circuit-maintenance/scripts/glyph-check.mjs')).href);
  found.push(...await glyphCheck(DESIGN));
  ok(found.length === 0, `nothing the data holds is written in the design's code:\n  ${found.join('\n  ')}`);
}

// ---------------------------------------------------------------- all source in colour, wherever an editor paints it
// Every role the app's code palette colours (public/css/workbench-learning.css, .wb-ls-syn-<role>) reads a variable each editor of the
// design declares in both themes, on the editor or on its painted lines, so no keyword, tag or property is drawn in the text's own colour.
{
  const css = fs.readFileSync(path.join(DESIGN, 'styles/sidefx-deterministic-scenario-resolution.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const roles = new Set([...fs.readFileSync(path.join(ROOT, 'public/css/workbench-learning.css'), 'utf8').matchAll(/\.wb-ls-syn-[a-z-]+[^{]*\{[^}]*?color:\s*var\((--[a-z0-9-]+)\)/g)].map((m) => m[1]));
  const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ sel: m[1].trim(), vars: new Set([...m[2].matchAll(/(--[a-z0-9-]+)\s*:/g)].map((x) => x[1])) }));
  for (const editor of ['.ed-layout', '.sr-bcode']) for (const light of [false, true]) {
    const own = (/** @type {string} */ sel) => sel.split(/,(?![^(]*\))/).some((x) => x.includes(light ? '[data-theme="light"]' : '') && (light || !x.includes('[data-theme')) && (x.includes(editor) || /\.ed-paint\b/.test(x)));
    const declared = new Set(rules.filter((r) => own(r.sel)).flatMap((r) => [...r.vars]));
    const missing = [...roles].filter((v) => !declared.has(v));
    ok(roles.size > 0 && missing.length === 0, `${editor}${light ? ' (light)' : ''} paints code without ${missing.join(', ')}: a syntax role would take the text's own colour`);
  }
}

// ---------------------------------------------------------------- words stay inside what holds them, by contract
{
  const { fitFindings } = await import(pathToFileURL(path.join(DESIGNS, 'circuit-maintenance/js/fit.js')).href);
  const shared = JSON.parse(fs.readFileSync(path.join(DESIGNS, 'circuit-maintenance/data/fit.json'), 'utf8')), own = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/fit.json'), 'utf8'));
  const sheets = ['circuit-maintenance/styles/circuit.css', 'sidefx-deterministic-scenario-resolution/styles/sidefx-deterministic-scenario-resolution.css'].map((p) => ({ name: p, text: fs.readFileSync(path.join(DESIGNS, p), 'utf8') }));
  const variables = [...Object.values(JSON.parse(fs.readFileSync(path.join(DESIGNS, 'circuit-maintenance/data/look.json'), 'utf8')).panels).flat(), ...D.look.panels].map((/** @type {any} */ p) => p.variable);
  const found = fitFindings(sheets, { modes: shared.modes, boxes: [...shared.boxes, ...own.boxes] }, { variables });
  ok(found.length === 0, `every box holds its words as data/fit.json says:\n  ${found.join('\n  ')}`);
}

// ---------------------------------------------------------------- the integration plans hold
const coverage = path.join(ROOT, 'docs/integration/scripts/coverage.mjs');
if (fs.existsSync(coverage)) {
  const { integrationHolds } = await import(pathToFileURL(coverage).href);
  ok(integrationHolds(), 'the integration plans written for sfx-platform hold (node docs/integration/scripts/coverage.mjs)');
  const { kernels } = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/integration/coverage/scenario-resolution.json'), 'utf8'));
  const { kernel, provider } = D.ruleset.scenario;
  ok(kernels.run === D.ruleset.kernel, 'coverage must default to the resolver kernel');
  ok(kernels.profiles[provider] === kernel, `coverage must bind ${provider} to the scenario kernel ${kernel}`);
  for (const drawn of D.cm.kernels.kernels) {
    ok(kernels.kernels.some((/** @type {any} */ k) => k.id === drawn.id && k.runtime === drawn.runtime),
      `coverage must include the runtime drawn for ${drawn.id}`);
  }
  for (const [id, profile] of Object.entries(D.cm.kernels.profiles)) {
    ok(kernels.profiles[id] === profile.kernel, `coverage must match the drawing's profile for ${id}`);
  }
}

if (failed.length) { console.error(`${failed.length} checks fail:\n- ${failed.join('\n- ')}`); process.exit(1); }
console.log(`${n} checks hold (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
