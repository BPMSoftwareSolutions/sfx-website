// @ts-check
/**
 * Everything the circuit maintenance design holds, checked in seconds with no browser and no network. Prints one line per check and exits 1 on
 * any finding.
 *
 *   node designs/circuit-maintenance/scripts/check.mjs
 *
 * What it holds:
 *   - the draft contracts compile, each under its own $id, and every data file holds the contract its $schema names;
 *   - every glyph the data or the code names is one of the app's sprite (src/views/workbench/icons.js), and every emblem a circuit names is an
 *     image the infographic layer keeps;
 *   - every reference resolves: a role's capability, its steps and its selected provider; a kind's actions and its refs; a check's kind and its
 *     editor; the run's capabilities; a step template's glyph and needs; the story's scenes, screens, parts and beats;
 *   - every scene plays: each beat replayed from the start (js/scene.js, the code the player runs), each click, hover and field held to the screen
 *     the state before it draws (a target that is not drawn, or is disabled, is a finding), and every screen it passes through drawn with no
 *     undefined, NaN, [object or unfilled {name} (what a person types into a box, and its example, is theirs: a {field} written into the
 *     words of a UI/UX contract names an input);
 *   - the scenes end where they say: troubleshoot's trial run returns a success, compose's new capability holds no finding (its form, event
 *     views and outcome views among them, each in line with its circuit), every review
 *     finding the ontology scene keeps from coming back is one its change set cleared, and the MCP scene's objective leads with the tool that
 *     calls a server, its role reaches tools the objective names, and its call answers;
 *   - each provider scene ends with the provider it made clean: every port it declared verified, no finding left on it or its ports, no
 *     finding of weight on a circuit it scaffolded, and its change set submitted;
 *   - every scene's narration reads as speech: each step's line holds the speech rules of the production policy (src/policy/video-production.json) (scripts/speech.mjs);
 *   - data/circuits and data/run.json are what scripts/seed.mjs reads from the estate's captured declarations now (seed.mjs --check);
 *   - every box the shell's sheet gives a fixed size holds its words as data/fit.json says (js/fit.js), so nothing bleeds by design;
 *   - the code names no glyph: where a glyph goes (data/glyph-forms.json) it names a role of data/glyphs.json (js/glyph-guard.js).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { DESIGN, ROOT, bundle } from './bundle.mjs';
import { findingsOf as heardFindingsOf } from './speech.mjs';
import { holdIntegration, integrationHolds } from '../../../docs/integration/scripts/coverage.mjs';
import { glyphCheck } from './glyph-check.mjs';

const { iconNames } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
const { beatsOf, act } = await import(pathToFileURL(path.join(DESIGN, 'js/scene.js')).href);
const { initial, view } = await import(pathToFileURL(path.join(DESIGN, 'js/app.js')).href);
const { estateFindingsOf, findingsOf, itemOf, live } = await import(pathToFileURL(path.join(DESIGN, 'js/model.js')).href);
const { offerOf } = await import(pathToFileURL(path.join(DESIGN, 'js/mcp.js')).href);
const { clearedOf } = await import(pathToFileURL(path.join(DESIGN, 'js/ontology.js')).href);
const { sejPreview } = { sejPreview: (await import(pathToFileURL(path.join(DESIGN, 'js/sej.js')).href)).preview };
const { declarationOf, profileOf, providerRequestOf, selectsOf, configurationOf } = await import(pathToFileURL(path.join(DESIGN, 'js/declaration.js')).href);
const { loadEngine } = await import(pathToFileURL(path.join(DESIGN, 'js/panels.js')).href);

let failed = 0;
/** @param {string} what @param {string[]} findings */
function report(what, findings) {
  if (findings.length) { failed += 1; console.log(`✗ ${what}`); for (const f of findings.slice(0, 20)) console.log(`    ${f}`); if (findings.length > 20) console.log(`    … and ${findings.length - 20} more`); }
  else console.log(`✓ ${what}`);
}
const rel = (/** @type {string} */ p) => path.relative(ROOT, p).replace(/\\/g, '/');

// ------------------------------------------------------------------ contracts
const ajv = new Ajv2020({ allErrors: true, strict: false });
ajv.addFormat('date', /^\d{4}-\d{2}-\d{2}$/);
ajv.addFormat('date-time', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/);
const CONTRACTS = path.join(DESIGN, 'contracts');
/** @type {Map<string, any>} */
const validators = new Map();
{
  const found = [];
  // Every contract is added first, so one can name another by its $id (a session's drafts are specifications).
  const files = fs.readdirSync(CONTRACTS).filter((x) => x.endsWith('.draft.schema.json'));
  const schemas = files.map((f) => /** @type {[string, any]} */ ([f, JSON.parse(fs.readFileSync(path.join(CONTRACTS, f), 'utf8'))]));
  for (const [, s] of schemas) ajv.addSchema(s);
  for (const [f, s] of schemas) {
    const n = f.replace('.draft.schema.json', '');
    if (s.$id !== `https://www.sidefx.io/designs/circuit-maintenance/${n}.draft.json`) found.push(`${f}: $id is ${s.$id}`);
    try { const v = ajv.getSchema(s.$id); if (!v) throw new Error('not compiled'); validators.set(path.join(CONTRACTS, f), v); } catch (e) { found.push(`${f}: ${/** @type {Error} */ (e).message}`); }
  }
  report(`the ${validators.size} draft contracts compile under their own $id`, found);
}
{
  const found = [];
  const files = [...['data'], 'data/circuits', 'data/scenes', 'data/mcp', 'data/agent/sessions', 'data/trials', 'data/graphs'].filter((d) => fs.existsSync(path.join(DESIGN, d))).flatMap((d) => fs.readdirSync(path.join(DESIGN, d)).filter((f) => f.endsWith('.json')).map((f) => path.join(DESIGN, d, f)));
  for (const file of files) {
    const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!doc.$schema) { found.push(`${rel(file)}: names no $schema`); continue; }
    const v = validators.get(path.resolve(path.dirname(file), doc.$schema));
    if (!v) { found.push(`${rel(file)}: its $schema ${doc.$schema} is not a contract here`); continue; }
    if (!v(doc)) for (const e of v.errors ?? []) found.push(`${rel(file)}${e.instancePath}: ${e.message}`);
  }
  report(`every one of the ${files.length} data files holds its contract`, found);
}

const D = bundle();
const K = D.kinds;
// The panels draw with the capability experience's own engines; without a kept run each draws its form from the engine's example.
if (!(await loadEngine(D))) report('the chart and document engines of the capability experience load', ['data/experience.json engine: they did not load']);

// ------------------------------------------------------------------ glyphs and emblems
{
  const found = [];
  const known = new Set(iconNames);
  /** @param {any} v @param {string} at */
  const walk = (v, at) => {
    if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${at}[${i}]`));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'glyph' && typeof x === 'string' && !known.has(x)) found.push(`${at}.glyph: ${x}`); walk(x, `${at}.${k}`); }
  };
  for (const n of ['kinds', 'checks', 'models', 'surface', 'story', 'providers', 'repairs']) walk(D[n], n);
  for (const [k, g] of Object.entries(K.outcomes)) if (!known.has(g)) found.push(`kinds.outcomes.${k}: ${g}`);
  // The code names roles, never glyphs: each role is data/glyphs.json's, drawn by a glyph of the sprite (js/glyph-guard.js).
  found.push(...await glyphCheck(DESIGN));
  report('every glyph named is one of the app\'s sprite, and the code names a role of data/glyphs.json, never a glyph', found);
}
{
  const found = [];
  const art = (/** @type {string} */ sha) => fs.existsSync(path.join(ROOT, 'designs/infographic-layer/data/artwork', `${sha}.png`));
  for (const c of Object.values(D.circuits)) {
    if (c.emblem && !art(c.emblem.sha256)) found.push(`${c.id}: its emblem ${c.emblem.id}`);
    for (const p of c.providers) if (p.emblem && !art(p.emblem.sha256)) found.push(`${c.id}: ${p.id}'s emblem ${p.emblem.id}`);
  }
  report('every emblem a circuit names is kept by the infographic layer', found);
}

// ------------------------------------------------------------------ references
{
  const found = [];
  const caps = D.circuits, providers = new Set(D.models.providers.map((/** @type {any} */ p) => p.id));
  for (const r of D.models.roles) {
    const c = caps[r.capability];
    if (!c) { found.push(`role ${r.id}: no circuit ${r.capability}`); continue; }
    for (const op of r.ops) if (!c.operations.some((/** @type {any} */ o) => o.name === op)) found.push(`role ${r.id}: ${r.capability} has no step ${op}`);
    if (!providers.has(r.selection)) found.push(`role ${r.id}: no model provider ${r.selection}`);
    if (!D.models.providers.some((/** @type {any} */ p) => p.id === r.selection && p.via === r.via)) found.push(`role ${r.id}: ${r.selection} is not asked through ${r.via}`);
  }
  for (const p of D.models.providers) if (!caps[p.via]) found.push(`provider ${p.id}: asked through ${p.via}, which is no circuit`);
  const actions = D.surface.lens.actions;
  for (const [id, k] of Object.entries(K.kinds)) {
    for (const a of /** @type {any} */ (k).actions) if (!actions[a]) found.push(`kind ${id}: no action ${a} in surface.lens.actions`);
    for (const r of /** @type {any} */ (k).refs ?? []) if (!K.kinds[r.kind]) found.push(`kind ${id}: refers to no kind ${r.kind}`);
  }
  for (const r of D.checks.rules) {
    if (!K.kinds[r.kind]) found.push(`check ${r.id}: no kind ${r.kind}`);
    if (r.repair.editor && !Object.values(actions).some((/** @type {any} */ a) => a.editor === r.repair.editor || a.panel === r.repair.editor)) found.push(`check ${r.id}: no action opens the ${r.repair.editor} editor`);
  }
  for (const x of D.run.executions) if (!caps[x.capability]) found.push(`run: execution ${x.key} of ${x.capability}, which is no circuit`);
  if (!caps[D.run.root]) found.push(`run: its root ${D.run.root} is no circuit`);
  for (const c of Object.values(caps)) for (const o of c.operations) {
    if (o.slot && !c.slots.some((/** @type {any} */ s) => s.id === o.slot)) found.push(`${c.id}: step ${o.name} calls through no slot ${o.slot}`);
    for (const p of [o.provider, o.calls]) if (p && !c.providers.some((/** @type {any} */ x) => x.id === p)) found.push(`${c.id}: step ${o.name} names no provider ${p}`);
  }
  // The providers: what the view stands on, each kind's capability and choices, each dialect's and offer's circuit by its name, the estate's own.
  const PV = D.providers, entries = new Set((D.mcp.tooling ?? []).map((/** @type {any} */ e) => e.id));
  for (const [k, id] of Object.entries(PV.circuits)) if (!caps[id] && !entries.has(id)) found.push(`providers.circuits.${k}: ${id} is no circuit and no catalogue entry`);
  for (const id of PV.order) if (!PV.kinds[id]) found.push(`providers.order: no kind ${id}`);
  for (const [id, k] of Object.entries(PV.kinds)) {
    const x = /** @type {any} */ (k);
    if (x.via && !caps[x.via]) found.push(`providers kind ${id}: asked through ${x.via}, which is no circuit`);
    for (const f of x.source) if (f.choices && !PV[f.choices]) found.push(`providers kind ${id}: ${f.name} chooses from no ${f.choices}`);
    if (x.key && !x.source.some((/** @type {any} */ f) => f.name === x.key)) found.push(`providers kind ${id}: its key ${x.key} is none of its source fields`);
  }
  for (const [id, d] of Object.entries(PV.dialects)) if (!caps[/** @type {any} */ (d).port.circuit]) found.push(`providers dialect ${id}: its port's circuit ${/** @type {any} */ (d).port.circuit} is no circuit`);
  for (const [key, src] of Object.entries(PV.sources)) {
    const x = /** @type {any} */ (src);
    if (x.answers && !PV.dialects[x.answers]) found.push(`providers source ${key}: answers in no dialect ${x.answers}`);
    for (const o of x.offers) if (caps[o.circuit]) found.push(`providers source ${key}: offer ${o.id} would scaffold ${o.circuit}, already a circuit`);
  }
  for (const d of PV.list) if (!PV.kinds[d.kind]) found.push(`providers list ${d.id}: no kind ${d.kind}`);
  const T = D.story;
  for (const id of T.scenes) if (!D.scenes[id]) found.push(`story: no scene ${id}`);
  for (const id of Object.keys(D.scenes)) if (!T.scenes.includes(id)) found.push(`story: scene ${id} is not on the review page`);
  const beat = (/** @type {string} */ s, /** @type {string} */ b) => !!D.scenes[s] && beatsOf(D.scenes[s]).some((/** @type {any} */ x) => x.id === b);
  for (const x of T.screens) if (!beat(x.scene, x.after)) found.push(`story screen ${x.title}: ${x.scene} has no beat ${x.after}`);
  for (const p of T.parts) { if (!K.kinds[p.kind]) found.push(`story part ${p.kind}: no such kind`); for (const [s, b] of p.beats) if (!beat(s, b)) found.push(`story part ${p.word ?? p.kind}: ${s} has no beat ${b}`); }
  for (const s of Object.values(D.scenes)) { const ids = beatsOf(s).map((/** @type {any} */ b) => b.id); for (const id of ids) if (ids.indexOf(id) !== ids.lastIndexOf(id)) found.push(`scene ${s.id}: two beats are ${id}`); }
  // Only the agent takes a turn, and the agent only takes turns and waits: it never works the person's controls.
  for (const s of Object.values(D.scenes)) for (const b of beatsOf(s)) for (const x of b.do) { if (b.by !== 'agent' && x.turn) found.push(`scene ${s.id}: beat ${b.id} takes the agent's turn`); if (b.by === 'agent' && !x.turn && !x.wait) found.push(`scene ${s.id}: the agent's beat ${b.id} works the person's controls`); }
  const grouped = D.surface.sej.groups.flatMap((/** @type {any} */ g) => g.ops);
  for (const o of D.kernel.sej.operators) { const n = grouped.filter((/** @type {string} */ x) => x === o.op).length; if (n !== 1) found.push(`sej operator ${o.op} is in ${n} groups`); if (!D.surface.sej.ops[o.op]) found.push(`sej operator ${o.op} says nothing of what it does`); }
  for (const x of grouped) if (!D.kernel.sej.operators.some((/** @type {any} */ o) => o.op === x)) found.push(`sej group names ${x}, which the kernels don't evaluate`);
  report('every role, kind, check, run, step and story reference resolves', found);
}

// ------------------------------------------------------------------ the scenes, played
{
  const bad = /undefined|NaN|\[object |\{[a-zA-Z][a-zA-Z0-9.]*\}/;
  // A box's text is the person's, and its example says how to write it: a {field} written into the words of a UI/UX contract names one of
  // the capability's inputs, filled when its page runs. A string inside JSON drawn as code (a binding, a declaration) is data: an expression's
  // format template holds its {names} by design, and so does the same template drawn as code in the guided expression editor's tree. Every
  // other word drawn is the screen's, and holds no template left unfilled.
  const typed = (/** @type {string} */ h) => h
    .replace(/&quot;(?:[^&<]|&(?!quot;))*?&quot;/g, '&quot;&quot;')
    .replace(/(class="sej-at"(?:(?!<\/button>)[\s\S])*?<code>)[^<]*(<\/code>)/g, '$1$2')
    .replace(/<input data-t="[^"]*" data-form="[^"]*"[^>]*>/g, (t) => t.replace(/ (value|placeholder)="[^"]*"/g, ''))
    .replace(/(<textarea data-t="[^"]*" data-form="[^"]*"[^>]*?) placeholder="[^"]*">[^<]*<\/textarea>/g, '$1></textarea>');
  // Every panel the workbench declares (data/look.json panels) is drawn by some screen of the scenes: its selector's last part is in the markup.
  const probe = (/** @type {string} */ sel) => { const last = sel.trim().split(/\s+|>/).filter(Boolean).pop() ?? ''; const cls = [...last.matchAll(/\.([a-z][a-z0-9-]*)/g)].map((m) => m[1]), attr = /\[([a-z-]+)="([^"]+)"\]/.exec(last); return (/** @type {string} */ h) => cls.every((c) => new RegExp(`class="(?:[^"]* )?${c}[ "]`).test(h)) && (!attr || h.includes(`${attr[1]}="${attr[2]}"`)); };
  const panels = D.look.panels.workbench.map((/** @type {any} */ p) => ({ id: p.id, test: probe(p.selector), seen: false }));
  for (const id of D.story.scenes) {
    const scene = D.scenes[id];
    const found = [];
    let S = initial(D, scene.start);
    const beats = beatsOf(scene);
    let screens = 0;
    for (const [i, b] of beats.entries()) {
      for (const a of b.do) {
        const html = view(S, D);
        screens += 1;
        for (const p of panels) if (!p.seen && p.test(html)) p.seen = true;
        const m = bad.exec(typed(html));
        if (m) found.push(`before beat ${i + 1} (${b.id}): the screen draws “${html.slice(Math.max(0, m.index - 60), m.index + 20).replace(/\s+/g, ' ')}”`);
        try { S = act(S, a, D, html); } catch (e) { found.push(`beat ${i + 1} (${b.id}): ${/** @type {Error} */ (e).message}`); break; }
      }
      if (found.length) break;
    }
    if (!found.length) { const m = bad.exec(typed(view(S, D))); if (m) found.push(`the last screen draws ${m[0]}`); }
    if (!found.length && id === 'troubleshoot' && S.serial === D.surface.serial) found.push('its change set was not submitted');
    report(`scene ${id}: all ${beats.length} beats play, every target drawn and enabled, ${screens} screens clean`, found);
    if (!found.length && id === 'troubleshoot') {
      const S2 = (() => { let s = initial(D, scene.start); for (const b of beats.slice(0, beats.findIndex((/** @type {any} */ x) => x.id === 'go') + 1)) for (const a of b.do) s = act(s, a, D); return s; })();
      report('scene troubleshoot: its trial run returns a success', S2.run?.result.outcome.classification === 'success' ? [] : [`it ended ${S2.run?.result.outcome.id}`]);
    }
    if (!found.length && id === 'ontology') {
      const at = beats.findIndex((/** @type {any} */ b) => b.do.some((/** @type {any} */ a) => a.click === 'changes:submit'));
      let s = initial(D, scene.start);
      for (const b of beats.slice(0, at)) for (const a of b.do) s = act(s, a, D);
      const cleared = new Set(clearedOf(s, D).map((/** @type {any} */ x) => x.rule.id));
      const kept = beats.flatMap((/** @type {any} */ b) => b.do).map((/** @type {any} */ a) => /^keep:([a-z0-9-]+):/.exec(a.click ?? '')?.[1]).filter(Boolean);
      report('scene ontology: every review finding it keeps from coming back is one its change set cleared', kept.filter((/** @type {string} */ r) => !cleared.has(r)).map((/** @type {string} */ r) => `${r} is not cleared`).concat(kept.length ? [] : ['it keeps none']));
    }
    if (!found.length && id === 'mcp') {
      // The objective it tries leads with the tool that calls a server once that tool declares its keywords, the role then reaches server tools
      // the objective names, the call answers, and the change set is submitted.
      const at = (/** @type {string} */ b) => { let s = initial(D, scene.start); for (const x of beats.slice(0, beats.findIndex((/** @type {any} */ y) => y.id === b) + 1)) for (const a of x.do) s = act(s, a, D); return s; };
      const named = at('named'), role = named.E.roles.find((/** @type {any} */ r) => r.id === 'objective-selection');
      const o = offerOf(named, D, role, named.form.objective ?? '');
      const went = at('go');
      report('scene mcp: its objective leads with the tool that calls a server, the role reaches tools the objective names, and the call answers', [
        ...(o.order[0]?.e.id === D.mcp.circuits.call ? [] : [`the first tool offered is ${o.order[0]?.e.id}`]),
        ...(o.fits.length ? [] : ['the role reaches no tool the objective names']),
        ...(went.run?.result.outcome.classification === 'success' ? [] : [`the call ended ${went.run?.result.outcome.id}`]),
        ...(S.serial !== D.surface.serial ? [] : ['its change set was not submitted']),
      ]);
    }
    if (!found.length && id.startsWith('provider-')) {
      // The provider it made is clean when it ends: its ports verified, nothing left on it or them, nothing of weight on a circuit it scaffolded.
      const mine = S.E.providers.list.filter((/** @type {any} */ d) => !D.providers.list.some((/** @type {any} */ x) => x.id === d.id));
      const ports = S.E.providers.ports.filter((/** @type {any} */ p) => mine.some((/** @type {any} */ d) => d.id === p.dependency));
      const made = Object.keys(S.E.circuits).filter((c) => !D.circuits[c]);
      report(`scene ${id}: the provider it made ends clean, every port verified, and its change set is submitted`, [
        ...(mine.length === 1 ? [] : [`it made ${mine.length} providers`]),
        ...(ports.length ? [] : ['it declared no port']),
        ...ports.filter((/** @type {any} */ p) => p.verdict !== 'PASS').map((/** @type {any} */ p) => `port ${p.id} is not verified`),
        ...estateFindingsOf(S.E, D, 'providers').filter((/** @type {any} */ f) => mine.some((/** @type {any} */ d) => f.t === `dependency:${d.id}`) || ports.some((/** @type {any} */ p) => f.t === `port:${p.id}`)).map((/** @type {any} */ f) => `${f.rule.id} is left on ${f.t}`),
        ...made.flatMap((c) => findingsOf(S.E, c, D).filter((/** @type {any} */ f) => f.rule.severity !== 'info').map((/** @type {any} */ f) => `${f.rule.id} is left on ${c}`)),
        ...(S.changes.length === 0 && S.serial !== D.surface.serial ? [] : ['its change set was not submitted']),
      ]);
    }
    if (!found.length && beats.some((/** @type {any} */ b) => b.do.some((/** @type {any} */ a) => a.click === 'changes:submit'))) {
      // Every capability it composes, as it is about to be submitted, is a whole declaration: the authority document's contract holds, every
      // check of the completeness profile holds, and no step binds SDA's built-in SQL reader.
      const at = beats.findIndex((/** @type {any} */ b) => b.do.some((/** @type {any} */ a) => a.click === 'changes:submit'));
      let s = initial(D, scene.start);
      for (const b of beats.slice(0, at)) for (const a of b.do) s = act(s, a, D);
      // A later scenario is declared within the capability whose source names it, not on its own.
      const made = Object.keys(s.E.circuits).filter((c) => !D.circuits[c] && s.E.circuits[c]._state === 'added' && !s.E.circuits[c].scenarioOf);
      const v = validators.get(path.join(CONTRACTS, 'authority.draft.schema.json'));
      const problems = made.flatMap((c) => {
        const d = declarationOf(s.E, D, c);
        return [
          ...(v(d) ? [] : (v.errors ?? []).map((/** @type {any} */ e) => `${c}${e.instancePath}: ${e.message}`)),
          ...profileOf(s.E, D, c).filter((/** @type {any} */ p) => !p.ok).map((/** @type {any} */ p) => `${c}: ${p.word} does not hold (${p.against.map((/** @type {any} */ x) => x.rule.id).join(', ')})`),
        ];
      });
      if (made.length) report(`scene ${id}: what it composes is declared whole before Submit (${made.join(', ')}: the authority document's contract and the completeness profile)`, problems);
      // Every provider it changes goes to author-provider with every level of its pin chain whole.
      const pvs = [...new Set(s.changes.filter((/** @type {any} */ ch) => ch.kind === 'dependency' || ch.kind === 'port').map((/** @type {any} */ ch) => ch.cap))];
      if (pvs.length) report(`scene ${id}: every provider it changes is authored with its whole pin chain (${pvs.join(', ')})`, pvs.flatMap((p) => providerRequestOf(s.E, D, p, s.changes).levels.filter((/** @type {any} */ l) => l.missing.length).map((/** @type {any} */ l) => `${p}: level ${l.n}, ${l.word}, lacks its ${l.missing.join(', ')}`)));
    }
    if (!found.length && id === 'sej') {
      // The capability authored in SEJ does what the scene says: its step answers 3034 on McDonald's kept statements, its trial run ends light, the
      // gap at exactly 4000 is real in revision 1 and mended in revision 2, and both revisions are submitted.
      const cap = 'assess-capital-intensity';
      const upTo = (/** @type {string} */ b) => { let s = initial(D, scene.start); for (const x of beats.slice(0, beats.findIndex((/** @type {any} */ y) => y.id === b) + 1)) for (const a of x.do) s = act(s, a, D); return s; };
      const kept = D.trials[cap].runs[0].answers;
      const at = (/** @type {any} */ s, /** @type {string} */ v, /** @type {number} */ n) => sejPreview(selectsOf(s.E.circuits[cap].then.variants.find((/** @type {any} */ x) => x.id === v).when), { input: { 'work-share': n } }).value;
      const r1 = upTo('submitted'), r2 = upTo('resubmitted'), ran = upTo('run');
      const step = r1.E.circuits[cap].operations.find((/** @type {any} */ o) => o.name === 'work-share');
      report('scene sej: its step answers 3034 on the kept statements, its trial ends light, the gap at 4000 is found and mended, and both revisions are submitted', [
        ...(sejPreview(configurationOf(r1.E, D, cap, step).expression, { input: { ticker: 'MCD', 'read-statements': kept['read-statements'] } }).value === 3034 ? [] : ['the share is not 3034']),
        ...(ran.run?.result.outcome.id === 'CAPITAL_LIGHT' && ran.run.worked?.['work-share'] === 3034 ? [] : ['the trial run does not end CAPITAL_LIGHT at 3034']),
        ...(at(r1, 'CAPITAL_HEAVY', 4000) === false && at(r1, 'CAPITAL_LIGHT', 4000) === false ? [] : ['revision 1 selects an outcome at 4000']),
        ...(at(r1, 'CAPITAL_LIGHT', 3999) === true && at(r1, 'CAPITAL_HEAVY', 4001) === true ? [] : ['revision 1 does not select at 3999 and 4001']),
        ...(at(r2, 'CAPITAL_HEAVY', 4000) === true && at(r2, 'CAPITAL_LIGHT', 4000) === false && at(r2, 'CAPITAL_LIGHT', 3999) === true ? [] : ['revision 2 does not select exactly one outcome at 4000']),
        ...(r1.serial === D.surface.serial + 1 && r2.serial === D.surface.serial + 2 ? [] : ['the two revisions are not both submitted']),
      ]);
    }
    if (!found.length && id === 'compose') {
      const cap = Object.keys(S.E.circuits).find((c) => !D.circuits[c]);
      const left = cap ? findingsOf(S.E, cap, D).map((/** @type {any} */ f) => f.rule.id) : ['no new capability'];
      report('scene compose: its new capability holds every check', left);
    }
  }
  const page = fs.readFileSync(path.join(DESIGN, 'index.html'), 'utf8'), rv = D.look.panels.review.map((/** @type {any} */ p) => ({ id: p.id, test: probe(p.selector) }));
  report(`every one of the ${panels.length + rv.length} panels the workbench and the review page declare is resizable and in the markup they draw`, [...panels.filter((p) => !p.seen).map((p) => `${p.id} is never drawn`), ...rv.filter((p) => !p.test(page)).map((p) => `${p.id} is not on the review page`)]);
}

// ------------------------------------------------------------------ the strip: what every step did to the expression
{
  const { stripOf, stripPanelOf, sejView, withNamed, isSej } = await import(pathToFileURL(path.join(DESIGN, 'js/strip.js')).href);
  const { stripAt } = await import(pathToFileURL(path.join(DESIGN, 'js/app.js')).href);
  const { paintOf } = await import(pathToFileURL(path.join(ROOT, 'designs/coding-agent/js/syntax.js')).href);
  const { runBuilt } = await import(pathToFileURL(path.join(DESIGN, 'js/agent.js')).href);
  const { esc } = await import(pathToFileURL(path.join(DESIGN, 'js/draw.js')).href);
  const IDS = ['id', 'portId', 'operationId', 'scenarioId'];
  /** The SEJ leaves of a declaration, each at a path told apart by identity, never by place in a list. @param {any} x @param {string} at @param {boolean} inSej @param {Map<string, string>} out */
  const leaves = (x, at, inSej, out) => {
    const here = inSej || isSej(x, D);
    if (x !== null && typeof x === 'object') {
      if (Array.isArray(x)) { const k = IDS.find((n) => x.length && x.every((y) => y && typeof y[n] === 'string')); x.forEach((y, i) => leaves(y, `${at}${k ? `[${y[k]}]` : `/${i}`}`, here, out)); if (here) out.set(`${at}#length`, String(x.length)); }
      else { for (const [k, v] of Object.entries(x)) leaves(v, `${at}/${k}`, here, out); if (here) out.set(`${at}#keys`, Object.keys(x).sort().join()); }
    } else if (here) out.set(at, JSON.stringify(x));
    return out;
  };
  /** The node a path names. @param {any} v @param {string} via */
  const lookup = (v, via) => {
    for (const m of via.matchAll(/\/([^/[]+)|\[([^\]]+)\]/g)) {
      if (v == null) return undefined;
      v = m[1] !== undefined ? v[m[1]] : Array.isArray(v) ? v.find((y) => IDS.some((n) => y?.[n] === m[2])) : undefined;
    }
    return v;
  };
  // A declaration is worked out from its circuit and the estate's roles (js/declaration.js), and an edit replaces only what it changes, so each
  // is worked out once for each circuit and roles it is read from, not again on every action of every scene.
  /** @type {WeakMap<any, WeakMap<any, any>>} */ const declared = new WeakMap(), NO_ROLES = {};
  const declOf = (/** @type {any} */ E, /** @type {string} */ cap) => {
    const c = E.circuits[cap];
    if (!c) return null;
    let m = declared.get(c);
    if (!m) declared.set(c, (m = new WeakMap()));
    const k = E.roles ?? NO_ROLES;
    if (!m.has(k)) { let v = null; try { v = live(c) ? sejView(withNamed(declarationOf(E, D, cap), c), D) : null; } catch { v = null; } m.set(k, v); }
    return m.get(k);
  };
  const wordsOfChange = /\b(expression|request|selection|selects|reads)\b[^.]*\b(now|changes?|changed|rewritten|becomes|swap(?:ped)?|mended|replaced|cut down)\b|\bnow (reads|selects|answers|carries|calls)\b/i;
  for (const id of D.story.scenes) {
    const found = [];
    let S = initial(D, D.scenes[id].start);
    let shown = 0, beatsChanging = 0, sejBeats = 0;
    for (const [i, b] of beatsOf(D.scenes[id]).entries()) {
      /** @type {any} */ let last = null;
      let sej = false, changed = false;
      for (const a of b.do) {
        const S0 = S;
        S = act(S0, a, D);
        const caps = S.E === S0.E ? [] : Object.keys(S.E.circuits).filter((c) => { const x = declOf(S0.E, c), y = declOf(S.E, c); return (y && x !== y && JSON.stringify(x) !== JSON.stringify(y)) || (S0.E.circuits[c]?.fixtures !== S.E.circuits[c]?.fixtures && JSON.stringify(S0.E.circuits[c]?.fixtures ?? null) !== JSON.stringify(S.E.circuits[c]?.fixtures ?? null)); });
        if (!caps.length) { if (S.strip !== S0.strip) found.push(`beat ${i + 1} (${b.id}): the strip changed with no declaration changed`); continue; }
        changed = true;
        const strip = S.strip;
        if (!strip || JSON.stringify(strip.items.map((/** @type {any} */ x) => x.cap).sort()) !== JSON.stringify([...caps].sort())) { found.push(`beat ${i + 1} (${b.id}): the strip names ${strip?.items.map((/** @type {any} */ x) => x.cap).join(', ') ?? 'nothing'}, the declarations that changed are ${caps.join(', ')}`); continue; }
        if (JSON.stringify(strip) !== JSON.stringify(stripAt(S0.E, S.E, D))) found.push(`beat ${i + 1} (${b.id}): the strip is not what the declarations before and after give`);
        last = strip;
        for (const it of strip.items) {
          // What the source keeps beside its declaration (its fixtures, its providers' contracts) is held below, against the world it writes.
          if (it.fixtures) { if (it.changes.length) sej = true; continue; }
          const was = declOf(S0.E, it.cap), now = declOf(S.E, it.cap);
          // Sound: every SEJ leaf that differs lies inside one change; each change's before and after are what the declarations hold there.
          const lb = was ? leaves(was, '', false, new Map()) : new Map(), la = leaves(now, '', false, new Map());
          // A change named by its place in a list (portBindings/3) is the same place as the item named by its identity.
          const canon = (/** @type {string} */ via) => { let v = now, out = ''; for (const m of via.matchAll(/\/([^/[]+)|\[([^\]]+)\]/g)) { const k = Array.isArray(v) && m[1] !== undefined && /^\d+$/.test(m[1]) ? IDS.find((n) => v.length && v.every((y) => y && typeof y[n] === 'string')) : null; out += k ? `[${v[Number(m[1])][k]}]` : m[0]; v = v == null ? v : m[1] !== undefined ? v[m[1]] : Array.isArray(v) ? v.find((y) => IDS.some((n) => y?.[n] === m[2])) : undefined; } return out; };
          const vias = it.changes.map((/** @type {any} */ ch) => ({ ...ch, via: canon(ch.via) }));
          for (const p of new Set([...lb.keys(), ...la.keys()])) if (lb.get(p) !== la.get(p) && !vias.some((/** @type {any} */ ch) => p === ch.via || p.startsWith(ch.via + '/') || p.startsWith(ch.via + '[') || p.startsWith(ch.via + '#') || (/#(keys|length)$/.test(p) && ch.via.startsWith(p.replace(/#(keys|length)$/, ''))))) found.push(`beat ${i + 1} (${b.id}): ${it.cap} ${p} changed and the strip does not show it`);
          for (const ch of it.changes) {
            const b0 = was ? lookup(was, ch.via) : undefined, a0 = lookup(now, ch.via);
            if (JSON.stringify(b0 ?? null) !== JSON.stringify(ch.before) || JSON.stringify(a0 ?? null) !== JSON.stringify(ch.after)) found.push(`beat ${i + 1} (${b.id}): ${it.cap} ${ch.at} is not what the declarations hold there`);
          }
          if (it.changes.length) sej = true;
          // Each selection previews as the kernels answer it on the example's whole run.
          const ex = it.example ? (D.trials[it.cap] ?? Object.values(D.trials).find((/** @type {any} */ t) => t.capability === it.cap)) : null;
          if (ex) for (const r of it.roots.filter((/** @type {any} */ x) => /\/variants\/\d+\/when$/.test(x.at))) for (const [n, run] of /** @type {any} */ (ex).runs.entries()) {
            const ran = runBuilt(S.E, D, it.cap, run.given, (/** @type {any} */ op) => run.answers[op.name]);
            const idx = Number(/variants\/(\d+)/.exec(r.at)?.[1]);
            const v = S.E.circuits[it.cap].then.variants.filter(live)[idx];
            if (!v?.when) continue;
            const want = sejPreview(selectsOf(v.when), { input: { ...ran.state, ...run.answers } });
            const got = r.runs[n].after;
            if (JSON.stringify(got?.value) !== JSON.stringify(want.value)) found.push(`beat ${i + 1} (${b.id}): the preview of ${r.at} on run ${n + 1} is ${JSON.stringify(got?.value)}, the kernels answer ${JSON.stringify(want.value)}`);
          }
        }
      }
      if (changed) beatsChanging += 1;
      if (sej) sejBeats += 1;
      if (last) {
        // What the screen shows at the end of the beat holds the strip, wherever the capability is open.
        const html = view(S, D);
        for (const it of last.items) {
          if (!(S.view === 'agent' || ((S.view === 'circuit' || S.view === 'around' || S.view === 'versions') && S.cap === it.cap))) continue;
          shown += 1;
          if (!it.changes.length && !html.includes('data-t="strip-none"')) found.push(`beat ${i + 1} (${b.id}): ${it.cap} changed no expression and the screen does not say so`);
          for (const ch of it.changes) {
            if (!html.includes(`data-at="${esc(ch.at)}"`)) found.push(`beat ${i + 1} (${b.id}): the strip does not show ${ch.at}`);
            for (const side of ['before', 'after']) if (ch[side] !== null && !html.includes(paintOf(D, 'json', JSON.stringify(ch[side], null, 2)))) found.push(`beat ${i + 1} (${b.id}): ${ch.at} ${side} is not drawn in colour`);
          }
        }
      }
      if (wordsOfChange.test(b.say) && !sej && /\b(S E J|expression)\b/i.test(b.say)) {
        found.push(`beat ${i + 1} (${b.id}): its narration says an expression changed, and no step of it changes one: “${b.say.slice(0, 90)}”`);
      }
    }
    if (beatsChanging) report(`scene ${id}: the strip shows what each of its ${beatsChanging} declaration-changing beats did to the expression (${sejBeats} change one, ${shown} drawn at the end of their beat), each against the declarations before and after, in colour`, found);
  }
}

// ------------------------------------------------------------------ click a component, reveal its expression
{
  const { paintOf } = await import(pathToFileURL(path.join(ROOT, 'designs/coding-agent/js/syntax.js')).href);
  const PART = /^(operation|variant|then|named|unmatched|given|event|slot|provider|model|field)(:.*)?$/;
  const { sourceOfWritten } = await import(pathToFileURL(path.join(DESIGN, 'js/app.js')).href);
  const { specOfPart } = await import(pathToFileURL(path.join(DESIGN, 'js/feature.js')).href);
  const { esc } = await import(pathToFileURL(path.join(DESIGN, 'js/draw.js')).href);
  for (const id of D.story.scenes) {
    const found = [];
    /** @type {Map<string, any>} */
    const seen = new Map();
    let S = initial(D, D.scenes[id].start);
    let revealed = 0, clicks = 0, linked = 0;
    for (const [i, b] of beatsOf(D.scenes[id]).entries()) {
      for (const a of b.do) S = act(S, a, D);
      if (S.view === 'circuit' && S.cap) seen.set(S.cap, S);
      if (b.do.some((/** @type {any} */ a) => PART.test(a.click ?? '') && /^(operation|variant|then|named|unmatched)\b/.test(a.click)) && /data-t="reveal"/.test(view(S, D)) && S.sel && !S.editor) clicks += 1;
    }
    let parts = 0;
    for (const [cap, S0] of seen) {
      const base = { ...S0, sel: null, editor: null, panel: null };
      const html = view(base, D);
      const ts = [...new Set([...html.matchAll(/data-t="([^"]+)" data-cmd="([^"]*)"/g)].filter((m) => PART.test(m[1]) && /&quot;sel&quot;:&quot;/.test(m[2]) && m[2].includes(`&quot;sel&quot;:&quot;${m[1]}&quot;`)).map((m) => m[1]))];
      for (const t of ts) {
        parts += 1;
        let S2;
        try { S2 = act(base, { click: t }, D, html); } catch (e) { found.push(`${cap}: ${t}: ${/** @type {Error} */ (e).message}`); continue; }
        const h2 = view(S2, D);
        const [kind, ...r] = t.split(':'), key = r.join(':');
        const c = S2.E.circuits[cap];
        /** @type {any} */ let expr = null;
        if (kind === 'operation') { const op = (c.operations ?? []).filter(live).find((/** @type {any} */ o) => o.name === key); expr = op ? configurationOf(S2.E, D, cap, op)?.expression ?? null : null; }
        else if (kind === 'variant') { const v = (c.then?.variants ?? []).filter(live).find((/** @type {any} */ x) => x.id === key); expr = v?.when ? selectsOf(v.when) : null; }
        else if (kind === 'then' || kind === 'named' || kind === 'unmatched') expr = { then: true };
        // A capability that keeps its spec reveals the piece of it the part comes from beside its SEJ, linked (linkedRevealHtmlOf of specOfPart).
        const spec = sourceOfWritten(S2.E, D, cap).feature;
        if (spec) { linked += 1; const piece = specOfPart(spec, t, { requestSuffix: D.sej.derives.requestSuffix }); if (!h2.includes(`data-t="reveal-linked" data-part="${esc(t)}"`) || !h2.includes(`data-t="reveal-spec" data-at="${esc(piece?.at ?? '')}"`)) found.push(`${cap}: ${t} does not reveal the spec it comes from beside its SEJ`); }
        if (expr) {
          if (!/data-t="reveal"/.test(h2) || /data-reveal="none"/.test(h2)) found.push(`${cap}: ${t} holds an expression and its click reveals none`);
          else if (!expr.then && !h2.includes(paintOf(D, 'json', JSON.stringify(expr, null, 2)))) found.push(`${cap}: ${t}: the expression it reveals is not the one it holds, in colour`);
          else revealed += 1;
        } else if (!/data-reveal="none"/.test(h2)) found.push(`${cap}: ${t} holds no expression and its click does not say so`);
      }
    }
    if (seen.size) report(`scene ${id}: every component of the ${seen.size} circuit(s) it draws reveals what it holds on a click (${parts} parts, ${revealed} reveal an expression in colour, ${linked} beside the piece of its spec it comes from), and a beat clicks one`, [...found, ...(clicks ? [] : ['no beat clicks a component and has its expression revealed'])]);
  }
}

// ------------------------------------------------------------------ every beat that builds or updates a circuit carries its edits to the SEJ, and they make the world the engine holds
{
  const { applySejEdits, circuitDocOfSej } = await import(pathToFileURL(path.join(DESIGN, 'js/from-sej.js')).href);
  const { worldOf, MEMBERS } = await import(pathToFileURL(path.join(DESIGN, 'scripts/sej-edits.mjs')).href);
  const { featureFindingsOf } = await import(pathToFileURL(path.join(DESIGN, 'js/feature.js')).href);
  const { specsOf } = await import(pathToFileURL(path.join(DESIGN, 'js/app.js')).href);
  const { writtenOf } = await import(pathToFileURL(path.join(DESIGN, 'js/app.js')).href);
  const { fixtureRunOf } = await import(pathToFileURL(path.join(DESIGN, 'js/from-sej.js')).href);
  const { fixtureHtmlOf } = await import(pathToFileURL(path.join(DESIGN, 'js/sej-strip.js')).href);
  const { paintOf } = await import(pathToFileURL(path.join(ROOT, 'designs/coding-agent/js/syntax.js')).href);
  const { icon } = await import(pathToFileURL(path.join(DESIGN, 'js/lens.js')).href);
  const ids = (/** @type {any[]} */ l, /** @type {string} */ k) => (l ?? []).map((x) => x[k]).sort().join();
  // A spec is held by what it says, not by the order its members were written in.
  const sorted = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)));
  const norm = (/** @type {any} */ w) => JSON.stringify(Object.fromEntries(Object.entries(w).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, s]) => [k, { id: s.id, given: (s.given ?? []).map((/** @type {any} */ f) => ({ name: f.name, type: f.type ?? 'string', schema: f.schema ?? null })), steps: s.steps.map((/** @type {any} */ x) => ({ name: x.name, provider: x.provider ?? null, expression: x.expression ?? null, each: x.each ?? null, as: x.as ?? null, limit: x.limit ?? null, role: x.role ?? null })), outcomes: s.outcomes.map((/** @type {any} */ o) => ({ id: o.id, classification: o.classification ?? null, when: o.when })), rest: MEMBERS.map(([m]) => s[m] ?? []), answer: s.answer ?? null, feature: s.feature ? sorted(s.feature) : null }])));
  for (const id of D.sej.authors) {
    const found = [];
    let S = initial(D, D.scenes[id].start), world = D.scenes[id].sejWorld ?? {}, edited = 0, drawn = 0, fixtures = 0, panels = 0, eaches = 0, scenarios = 0, specced = 0;
    for (const [i, b] of beatsOf(D.scenes[id]).entries()) {
      for (const a of b.do) S = act(S, a, D);
      try { world = applySejEdits(world, b.sej ?? []); } catch (e) { found.push(`beat ${i + 1} (${b.id}): ${/** @type {Error} */ (e).message}`); continue; }
      if (b.sej?.length) edited += 1;
      if (norm(world) !== norm(worldOf(S, D, Object.keys(D.scenes[id].sejWorld ?? {})))) found.push(`beat ${i + 1} (${b.id}): the SEJ its edits make is not what the engine holds`);
      // The circuit is created from that SEJ: its operations, slots and outcomes are the ones circuitDocOfSej makes of the source.
      for (const [k, src] of Object.entries(world)) {
        if (S.E.circuits[k]?._state !== 'added') continue;
        // A scenario circuit is held to the capability's checks its kind lists, and no other capability-level finding is raised on it.
        // Where its spec and its SEJ disagree is what js/feature.js featureFindingsOf finds on the world's source, raised on the part it sits on.
        if (/** @type {any} */ (src).feature) {
          const runs = Object.fromEntries((/** @type {any} */ (src).examples ?? []).map((/** @type {any} */ x) => [x.label, fixtureRunOf(src, x)]));
          const at = (/** @type {any} */ f) => { const r = D.checks.rules.find((/** @type {any} */ x) => x.test.spec === f.rule); return `${f.rule} ${f.part.split(':')[0] === r?.kind ? f.part : r?.kind}`; };
          const want = featureFindingsOf(/** @type {any} */ (src).feature, src, { runs, specs: specsOf(D) }).map(at).sort(), got = findingsOf(S.E, k, D).filter((f) => f.rule.test.spec).map((f) => `${f.rule.test.spec} ${f.t}`).sort();
          specced += 1;
          if (JSON.stringify(want) !== JSON.stringify(got)) found.push(`beat ${i + 1} (${b.id}): the findings of ${k} are not what featureFindingsOf finds: ${got.join('; ')} against ${want.join('; ')}`);
        }
        if (S.E.circuits[k].scenarioOf) { scenarios += 1; for (const f of findingsOf(S.E, k, D).filter((f) => f.kind === 'capability' && !(D.kinds.kinds.scenario.rules ?? []).includes(f.rule.id))) found.push(`beat ${i + 1} (${b.id}): the scenario ${k} raises the capability's finding ${f.rule.id}`); }
        const w = writtenOf(S.E, D, k), want = circuitDocOfSej(src, { derives: D.sej.derives });
        if (!w || ids(w.operations, 'name') !== ids(want.operations, 'name') || ids(w.slots, 'id') !== ids(want.slots, 'id') || ids(w.then.variants, 'id') !== ids(want.then.variants, 'id')) found.push(`beat ${i + 1} (${b.id}): the circuit of ${k} is not created from its expressions`);
        else drawn += 1;
        // A call made once for each item (a later scenario's for-each) carries its list and its limit on the circuit drawn.
        for (const st of /** @type {any} */ (src).steps.filter((/** @type {any} */ x) => x.each)) { eaches += 1; const op = w?.operations.find((/** @type {any} */ o) => o.name === st.name && o.kind === 'invocation'); if (JSON.stringify(op?.each ?? null) !== JSON.stringify({ items: st.each, as: st.as ?? 'item', limit: st.limit })) found.push(`beat ${i + 1} (${b.id}): the call ${st.name} of ${k} does not carry its each`); }
        // Every fixture it keeps holds: run with every provider mocked, it ends where it expects.
        for (const ex of /** @type {any} */ (src).examples ?? []) { fixtures += 1; if (!fixtureRunOf(src, ex, { world }).holds) found.push(`beat ${i + 1} (${b.id}): the fixture ${ex.label} of ${k} does not hold`); }
      }
      // The fixtures drawn are the runs of the world's fixtures, each as fixtureHtmlOf draws it.
      if (S.run?.fixtures && S.panel === 'run' && world[S.cap]) {
        panels += 1;
        const want = (world[S.cap].examples ?? []).map((/** @type {any} */ ex) => fixtureRunOf(world[S.cap], ex, { world, kernels: D.kernels })), html = view(S, D);
        if (JSON.stringify(want) !== JSON.stringify(S.run.fixtures)) found.push(`beat ${i + 1} (${b.id}): the fixture runs shown are not the runs of its fixtures`);
        for (const r of want) if (!html.includes(fixtureHtmlOf(r, { D, W: D.surface.panels.fixture, paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D, l, t), icon, kernels: D.kernels.kernels }))) found.push(`beat ${i + 1} (${b.id}): the run of ${r.label} is not drawn as fixtureHtmlOf draws it`);
        // A fixture run is resolved through a kernel, as a real run is: the run names its kernel, and every call its resolution.
        for (const r of want) { if (!r.kernel || !html.includes(`fx-run-kernel" data-kernel="${r.kernel}"`)) found.push(`beat ${i + 1} (${b.id}): the run of ${r.label} names no kernel`); for (const st of r.steps.filter((/** @type {any} */ x) => x.kind === 'call')) if (!st.resolution) found.push(`beat ${i + 1} (${b.id}): ${r.label}'s call ${st.name} is resolved by no kernel`); }
      }
    }
    report(`scene ${id}: after every beat the SEJ the beats' edits make is the SEJ the engine holds (${edited} beats carry edits), and the circuit is created from it (${drawn} circuits, ${eaches} calls made for each item carrying it, ${scenarios} scenario circuits raising no capability-only finding, ${specced} sources whose spec findings are featureFindingsOf's); ${fixtures} fixtures hold, ${panels} fixture panels drawn as fixtureHtmlOf draws them`, found);
  }
}

// ------------------------------------------------------------------ the expressions come first: they create the circuit
{
  const { circuitOfSej, circuitDocOfSej, bindAsProvider, scaffoldSej, applySejEdits } = await import(pathToFileURL(path.join(DESIGN, 'js/from-sej.js')).href);
  const { featureOfGherkin, formatGherkin } = await import(pathToFileURL(path.join(DESIGN, 'js/feature.js')).href);
  const { writtenOf, sourceOfWritten, newScaffoldOf, circuitOf } = await import(pathToFileURL(path.join(DESIGN, 'js/app.js')).href);
  // The scenes that author a capability expressions first. No beat of one creates a step or an outcome by a form; each is made by saving the
  // expression that writes it, and the circuit it leaves is the one circuitOfSej draws from its expressions.
  const FIRST = ['sej', 'kernels', 'compose', 'provider-cloud', 'provider-library', 'provider-scraper', 'provider-service', 'troubleshoot'];
  report('the ports and slots an expression lands on (data/sej.json derives) are the ones js/from-sej.js gives a caller that reads no data', JSON.stringify((await import(pathToFileURL(path.join(DESIGN, 'js/from-sej.js')).href)).DERIVES) === JSON.stringify((({ shapes, ...rest }) => rest)(D.sej.derives)) ? [] : ['they differ']);
  const sourceOf_ = (/** @type {any} */ E, /** @type {string} */ cap) => {
    const c = E.circuits[cap];
    const ops = (c.operations ?? []).filter(live);
    const steps = ops.filter((/** @type {any} */ o) => !o.for).map((/** @type {any} */ o) => {
      const writer = o.dispatch ? ops.find((/** @type {any} */ x) => x.name === o.request) : o;
      return { name: o.name, provider: o.dispatch ? o.calls : null, expression: writer ? configurationOf(E, D, cap, writer)?.expression ?? null : null };
    });
    return { id: cap, given: (c.given?.fields ?? []).filter(live), steps, outcomes: (c.then?.variants ?? []).filter(live).map((/** @type {any} */ v) => ({ id: v.id, when: v.when ? selectsOf(v.when) : null })) };
  };
  for (const id of FIRST) {
    const found = [];
    let S = initial(D, D.scenes[id].start);
    let made = 0, drawn_ = 0, bindings_ = 0, kerneled_ = 0;
    for (const [i, b] of beatsOf(D.scenes[id]).entries()) {
      for (const a of b.do) {
        const S0 = S;
        S = act(S0, a, D);
        const scaffold = !!S0.editor && D.sej.scaffolds.includes(S0.editor.id) && a.click === 'ok';
        for (const cap of Object.keys(S.E.circuits).filter((c) => (!D.circuits[c] || (S0.editor?.id === 'sej' && a.click === 'ok' && c === S0.cap)) && (S0.E.circuits[c] || scaffold))) {
          const was = S0.E.circuits[cap] ?? {};
          const had = new Set([...(was.operations ?? []).filter(live).map((/** @type {any} */ o) => 'step ' + o.name), ...(was.then?.variants ?? []).filter(live).map((/** @type {any} */ v) => 'outcome ' + v.id)]);
          const now = [...(S.E.circuits[cap].operations ?? []).filter(live).map((/** @type {any} */ o) => 'step ' + o.name), ...(S.E.circuits[cap].then?.variants ?? []).filter(live).map((/** @type {any} */ v) => 'outcome ' + v.id)];
          const added = now.filter((n) => !had.has(n));
          if (!added.length) continue;
          made += added.length;
          if (!((S0.editor?.id === 'sej' && a.click === 'ok') || scaffold)) found.push(`beat ${i + 1} (${b.id}): ${added.join(', ')} made by something other than saving the expression that writes it`);
          const src = sourceOf_(S.E, cap), drawn = circuitOfSej(src);
          // A scaffold writes the expressions scaffoldSej gives for what the port declares, and they are the ones saved.
          if (scaffold) {
            const P = await import(pathToFileURL(path.join(DESIGN, 'js/providers.js')).href), p = S0.editor.id === 'new' ? null : P.partsOf(S0, D).ports.find((/** @type {any} */ x) => `port:${x.id}` === S0.sel);
            if (!p && S0.editor.id !== 'new') found.push(`beat ${i + 1} (${b.id}): the scaffold's port is not the selected one`);
            else {
              // A new capability's scaffold is the one its beat's edit carries: scaffoldSej of what it was named with.
              // A capability that begins with its feature spec: the saved source is applySejEdits of the beat's feature edit, and that is the spec pasted.
              const fed = S0.editor.id === 'new' && String(S0.form.feature ?? '').trim() ? featureOfGherkin(formatGherkin(S0.form.feature)).spec : S0.editor.id === 'pv-scaffold' ? P.specOfPort(D, p, itemOf(S0.E, null, 'dependency', p.dependency, D), cap) : null;
              const spec = fed ? null : S0.editor.id === 'new' ? newScaffoldOf(S0, D) : { id: cap, given: [], calls: [], outcomes: [{ id: S0.form.code, step: p.op, path: D.authoring.answers.default, is: S0.form.code }] };
              const fe = b.sej?.find((/** @type {any} */ e) => e.source === cap && e.feature);
              if (fed && (!fe || JSON.stringify(applySejEdits({}, [fe])[cap].steps) !== JSON.stringify(applySejEdits({}, [{ source: cap, feature: fed }])[cap].steps))) found.push(`beat ${i + 1} (${b.id}): its feature edit is not the spec pasted`);
              if (!fed && S0.editor.id === 'new' && JSON.stringify(b.sej?.find((/** @type {any} */ e) => e.source === cap && e.scaffold)?.scaffold) !== JSON.stringify(spec)) found.push(`beat ${i + 1} (${b.id}): its scaffold edit is not what ${cap} was named with`);
              const want = fed ? applySejEdits({}, [{ source: cap, feature: fed }])[cap] : scaffoldSej(spec);
              for (const st of want.steps) if (JSON.stringify(src.steps.find((x) => x.name === st.name)?.expression) !== JSON.stringify(st.expression)) found.push(`beat ${i + 1} (${b.id}): step ${st.name} is not the expression scaffoldSej writes`);
              for (const o of want.outcomes) if (JSON.stringify(src.outcomes.find((x) => x.id === o.id)?.when) !== JSON.stringify(o.when)) found.push(`beat ${i + 1} (${b.id}): outcome ${o.id} is not the selection scaffoldSej writes`);
            }
          }
          // A capability the estate already declares is not rebuilt from its expressions: what a save wrote into it is the expression, held above.
          if (!D.circuits[cap]) {
            for (const s of src.steps) if (!s.expression) found.push(`beat ${i + 1} (${b.id}): step ${s.name} has no expression`);
            for (const o of src.outcomes) if (!o.when) found.push(`beat ${i + 1} (${b.id}): outcome ${o.id} has no expression`);
            const stepNames = (S.E.circuits[cap].operations ?? []).filter(live).filter((/** @type {any} */ o) => !o.for).map((/** @type {any} */ o) => o.name);
            if (JSON.stringify(drawn.steps.map((x) => x.name)) !== JSON.stringify(stepNames)) found.push(`beat ${i + 1} (${b.id}): the circuit's steps are not the ones its expressions create`);
            if (JSON.stringify(drawn.outcomes.map((x) => x.id)) !== JSON.stringify(src.outcomes.map((x) => x.id))) found.push(`beat ${i + 1} (${b.id}): the circuit's outcomes are not the ones its expressions create`);
            const call = (S.E.circuits[cap].operations ?? []).filter(live).filter((/** @type {any} */ o) => o.dispatch).map((/** @type {any} */ o) => o.name).sort().join();
            if (drawn.steps.filter((x) => x.kind === 'invocation').map((x) => x.name).sort().join() !== call) found.push(`beat ${i + 1} (${b.id}): the steps that call a provider are not the ones its expressions create`);
          }
        }
      }
      // What is on the screen at the end of the beat: the circuit its saved expressions create, part for part.
      if (S.view === 'circuit' && S.cap && S.E.circuits[S.cap]?._state === 'added' && !S.editor) {
        const w = writtenOf(S.E, D, S.cap);
        if (!w) { if ((S.E.circuits[S.cap].operations ?? []).filter(live).length) found.push(`beat ${i + 1} (${b.id}): the circuit is not drawn from its expressions`); }
        else {
          drawn_ += 1;
          const want = circuitDocOfSej(sourceOfWritten(S.E, D, S.cap), { namespace: S.E.circuits[S.cap].namespace, derives: D.sej.derives });
          const mine = S.E.circuits[S.cap];
          const ids = (/** @type {any[]} */ l, /** @type {string} */ k) => (l ?? []).filter(live).map((/** @type {any} */ x) => x[k]).sort().join();
          if (ids(w.operations, 'name') !== ids(want.operations, 'name') || ids(w.slots, 'id') !== ids(want.slots, 'id') || ids(w.providers, 'id') !== ids(want.providers, 'id') || ids(w.then.variants, 'id') !== ids(want.then.variants, 'id')) found.push(`beat ${i + 1} (${b.id}): the drawn circuit is not circuitDocOfSej of what is saved`);
          // The saved circuit holds what the document does: the slots with their ports, the providers, the outcomes.
          for (const s of want.slots) if (!(mine.slots ?? []).filter(live).some((/** @type {any} */ x) => x.id === s.id && x.platform === s.platform)) found.push(`beat ${i + 1} (${b.id}): slot ${s.id} on ${s.platform} is not in the circuit`);
          for (const p of want.providers) if (!(mine.providers ?? []).filter(live).some((/** @type {any} */ x) => x.id === p.id)) found.push(`beat ${i + 1} (${b.id}): provider ${p.id} is not in the circuit`);
          for (const o of want.operations) { const x = (mine.operations ?? []).filter(live).find((/** @type {any} */ y) => y.name === o.name); if (!x || x.slot !== o.slot) found.push(`beat ${i + 1} (${b.id}): step ${o.name} is not on slot ${o.slot}`); }
          // Every call is bound the way bindAsProvider binds it: the provider into the call step's slot, through the port its request contract gives.
          let bound = 0;
          for (const o of (mine.operations ?? []).filter(live).filter((/** @type {any} */ x) => x.dispatch && x.calls)) {
            const src = sourceOfWritten(S.E, D, S.cap);
            const placeholder = { ...src, steps: src.steps.map((/** @type {any} */ s) => (s.name === o.name ? { ...s, provider: 'a-capability-to-bind' } : s)) };
            const r = bindAsProvider(circuitDocOfSej(placeholder, { namespace: mine.namespace, derives: D.sej.derives }), o.name, { id: o.calls, given: { contract: S.E.circuits[o.calls]?.given?.contract } }, D.sej.derives);
            bound += 1;
            const ids = (/** @type {any[]} */ l, /** @type {string} */ k) => l.map((/** @type {any} */ x) => x[k]).sort().join();
            if (ids(r.doc.operations, 'name') !== ids(want.operations, 'name') || ids(r.doc.slots, 'id') !== ids(want.slots, 'id') || ids(r.doc.providers, 'id') !== ids(want.providers, 'id')) found.push(`beat ${i + 1} (${b.id}): the circuit bound to ${o.calls} is not the one bindAsProvider makes`);
            if (r.binding.slot !== o.slot || r.binding.provider !== o.calls || r.binding.platform !== (mine.slots ?? []).find((/** @type {any} */ s) => s.id === o.slot)?.platform) found.push(`beat ${i + 1} (${b.id}): step ${o.name} is not bound on slot ${r.binding.slot} to ${r.binding.provider}`);
            for (const x of (S.strip?.items ?? []).filter((/** @type {any} */ y) => y.cap === S.cap).flatMap((/** @type {any} */ y) => y.drawn?.bindings ?? [])) if (x.step === o.name && (x.port !== r.binding.port || x.slot !== r.binding.slot || x.platform !== r.binding.platform || x.provider !== r.binding.provider)) found.push(`beat ${i + 1} (${b.id}): the strip's binding of ${o.name} is not bindAsProvider's`);
          }
          bindings_ += bound;
          const html = view(S, D);
          // A provider whose port declares an entry in a language is drawn wired to that language's kernel.
          for (const pt of (S.E.providers?.ports ?? []).filter(live).filter((/** @type {any} */ x) => x.entries?.length && want.providers.some((/** @type {any} */ p) => p.id === x.provider))) {
            const k = D.kernels.kernels.find((/** @type {any} */ x) => x.language === pt.entries[0].language);
            if (!k) { found.push(`beat ${i + 1} (${b.id}): provider ${pt.provider} runs in ${pt.entries[0].language}, which no kernel runs`); continue; }
            kerneled_ += 1;
            const lay = circuitOf(S, D).lay;
            if (!html.includes(`data-t="kernel:${k.id}"`) || !lay.wires.some((/** @type {any} */ w) => w.kind === 'kernel' && w.from === `provider:${pt.provider}` && w.to === `kernel:${k.id}`)) found.push(`beat ${i + 1} (${b.id}): provider ${pt.provider} is not drawn wired to the ${k.id} kernel its ${pt.entries[0].language} entry names`);
          }
          for (const t of [...want.operations.map((/** @type {any} */ o) => `operation:${o.name}`), ...want.slots.map((/** @type {any} */ s) => `slot:${s.id}`), ...want.providers.map((/** @type {any} */ p) => `provider:${p.id}`), ...want.then.variants.map((/** @type {any} */ v) => `variant:${v.id}`)]) if (!html.includes(`data-t="${t}"`)) found.push(`beat ${i + 1} (${b.id}): ${t} is not drawn`);
        }
      }
    }
    report(`scene ${id}: the circuit drawn is circuitDocOfSej of what is saved (${drawn_} drawings, ${bindings_} bindings each as bindAsProvider makes it, ${kerneled_} providers wired to the kernel their language names), every step, slot, provider and outcome of it a part on the screen`, found);
    report(`scene ${id}: the expressions come first, ${made} steps and outcomes each made by saving the expression that writes it, and the circuit is what circuitOfSej draws from them`, [...found, ...(made ? [] : ['it makes no step or outcome'])]);
  }
}

// ------------------------------------------------------------------ the kernels: each provider's profile names the kernel that runs it
{
  const { layoutCircuit, kernelOfProvider } = await import(pathToFileURL(path.join(DESIGN, 'js/layout.js')).href);
  const { drawCircuit, esc } = await import(pathToFileURL(path.join(DESIGN, 'js/draw.js')).href);
  const { routeOf, lightsOf } = await import(pathToFileURL(path.join(DESIGN, 'js/lights.js')).href);
  const { writtenOf } = await import(pathToFileURL(path.join(DESIGN, 'js/app.js')).href);
  const { replay } = await import(pathToFileURL(path.join(DESIGN, 'js/scene.js')).href);
  const KN = D.kernels, runs = JSON.parse(fs.readFileSync(path.join(ROOT, 'designs/coding-agent/data/code-runs.json'), 'utf8')).programs;
  {
    // The profiles: a language the kernels know, exactly the entry fields its schema asks for, and what the code itself kept.
    const found = [];
    const languages = D.kernel.languages;
    for (const k of KN.kernels) {
      if (!languages[k.language]) found.push(`kernel ${k.id}: no language ${k.language} in data/kernel.json`);
      if (!D.art[k.art]) found.push(`kernel ${k.id}: its mark ${k.art} is not one the infographic layer keeps`);
      if (![...iconNames].includes(k.glyph)) found.push(`kernel ${k.id}: no glyph ${k.glyph}`);
    }
    for (const [id, p] of Object.entries(KN.profiles)) {
      const k = KN.kernels.find((/** @type {any} */ x) => x.id === p.kernel), lang = k && languages[k.language], kept = runs[p.source];
      if (!k) { found.push(`profile ${id}: names no kernel ${p.kernel}`); continue; }
      const asked = lang.entry, extra = k.language === 'java' ? ['method', 'export'] : [];
      for (const f of asked) if (!(f in p.entry)) found.push(`profile ${id}: its ${k.language} entry lacks ${f}`);
      for (const f of Object.keys(p.entry)) if (!asked.includes(f) && !extra.includes(f)) found.push(`profile ${id}: its ${k.language} entry holds ${f}, which that schema doesn't ask for`);
      if (!D.circuits[id]) found.push(`profile ${id}: no circuit wraps its code`);
      if (!kept) { found.push(`profile ${id}: code-runs.json keeps no program ${p.source}`); continue; }
      if (p.runtime !== k.runtime || kept.runtime !== k.runtime) found.push(`profile ${id}: ran in ${kept.runtime}, its kernel is ${k.runtime}`);
      if (p.digest !== kept.digest) found.push(`profile ${id}: digest ${p.digest} is not the kept ${kept.digest}`);
      if (JSON.stringify(p.answer) !== JSON.stringify(kept.observed[p.example]?.returned)) found.push(`profile ${id}: its answer is not what the code returned on ${p.example}`);
    }
    report(`every one of the ${Object.keys(KN.profiles).length} provider profiles names a kernel of ${KN.kernels.length}, asks for the entry fields its language's schema does, and keeps the code's own digest, runtime and answer`, found);
  }
  {
    // The kernels scene's circuit, as it ends: every provider with a profile wired to exactly the kernel its language designates; each kernel in its
    // own row with its language's mark; every part inside the drawing; the dot's route walking only wires the drawing has.
    const found = [];
    const S = replay(D, D.scenes.kernels);
    const cap = 'review-customer-account', c = writtenOf(S.E, D, cap) ?? S.E.circuits[cap];
    const lay = layoutCircuit(c, [], D.look.layout, { edit: true, kernels: KN });
    const svg = drawCircuit(lay, { D, c, cap, mini: false });
    const kernels = lay.parts.filter((/** @type {any} */ p) => p.kind === 'kernel'), provs = lay.parts.filter((/** @type {any} */ p) => p.kind === 'provider');
    const wanted = new Set(provs.filter((/** @type {any} */ p) => KN.profiles[p.key]).map((/** @type {any} */ p) => KN.profiles[p.key]?.kernel).filter(Boolean));
    if (kernels.length !== wanted.size || kernels.length !== 4) found.push(`${kernels.length} kernels drawn, ${wanted.size} designated, 4 languages in the scene`);
    const called = new Set((c.operations ?? []).filter(live).map((/** @type {any} */ o) => o.calls).filter(Boolean));
    for (const p of provs.filter((/** @type {any} */ x) => called.has(x.key))) {
      const want = KN.profiles[p.key]?.kernel, into = lay.wires.filter((/** @type {any} */ w) => w.from === p.t && w.kind === 'kernel');
      if (!want) { found.push(`provider ${p.key}: no profile`); continue; }
      if (into.length !== 1 || into[0].to !== `kernel:${want}`) found.push(`provider ${p.key}: wired to ${into.map((/** @type {any} */ w) => w.to).join(', ') || 'no kernel'}, its profile names ${want}`);
    }
    for (const k of kernels) {
      if (!svg.includes(esc(D.art[k.item.art].url))) found.push(`kernel ${k.key}: its mark ${k.item.art} is not drawn`);
      if (!svg.includes(esc(k.item.runtime))) found.push(`kernel ${k.key}: its runtime ${k.item.runtime} is not drawn`);
    }
    for (const p of lay.parts) if (p.x < 0 || p.y < 0 || p.x + p.w > lay.w || p.y + p.h > lay.h) found.push(`${p.t} lies outside the drawing`);
    const ks = kernels.map((/** @type {any} */ k) => k).sort((/** @type {any} */ a, /** @type {any} */ b) => a.x - b.x);
    for (let i = 0; i + 1 < ks.length; i += 1) if (ks[i].x + ks[i].w > ks[i + 1].x) found.push(`kernels ${ks[i].key} and ${ks[i + 1].key} overlap`);
    // The run: its route goes provider to kernel and back along wires the drawing has, each kernel ends lit, every answer is the code's own.
    const run = S.last[cap];
    if (!run) found.push('the scene ends with no run of the circuit');
    else {
      const route = routeOf(S.E, D, cap, run), hops = new Set(lay.wires.flatMap((/** @type {any} */ w) => [`${w.from}>${w.to}`, `${w.to}>${w.from}`]));
      const walked = route.filter((/** @type {any} */ r) => /^(operation|slot|provider|kernel):/.test(r.t));
      for (let i = 0; i + 1 < walked.length; i += 1) { const a = walked[i].t, b = walked[i + 1].t; if (a !== b && (a.startsWith('kernel:') || b.startsWith('kernel:')) && !hops.has(`${a}>${b}`)) found.push(`the dot goes from ${a} to ${b}, which no wire draws`); }
      const lights = lightsOf(S.E, D, cap, run, null);
      for (const k of kernels) if (lights.get(k.t) !== 'lt-ok') found.push(`${k.t} ends ${lights.get(k.t) ?? 'dark'}, not lit as done`);
      const trial = D.trials['review-customer-account'].runs[0].answers;
      for (const op of (c.operations ?? []).filter((/** @type {any} */ o) => o.kind === 'invocation')) {
        const id = [op.provider, op.calls].find((p) => KN.profiles[p]);
        if (!id) { found.push(`step ${op.name}: its provider has no profile`); continue; }
        const step = run.steps.find((/** @type {any} */ s) => s.op === op.name);
        if (step?.result !== 'ok') found.push(`step ${op.name}: ${step?.result ?? 'not run'}`);
        if (JSON.stringify(trial[op.name]) !== JSON.stringify(runs[KN.profiles[id].source].observed[KN.profiles[id].example].returned)) found.push(`step ${op.name}: the answer it takes is not what ${id}'s code returned`);
      }
      if (run.outcome.id !== 'PRIORITY_ACCOUNT') found.push(`the review ends ${run.outcome.id}, not PRIORITY_ACCOUNT`);
    }
    report(`scene kernels: its circuit draws ${kernels.length} kernels, each provider wired to the one its profile names, the dot going out to each and back along those wires, every answer the code's own`, found);
  }
  {
    // Every circuit stands a runtime kernel over each of its providers, wired to it: the kernel its profile names, else the run's, which
    // invokes it through the generic capability invocation (layout.js kernelOfProvider); each kernel drawn with its language's mark; and
    // every part inside the drawing.
    const found = [];
    let wired = 0;
    for (const c of Object.values(D.circuits)) {
      const lay = layoutCircuit(c, [], D.look.layout, { edit: false, kernels: KN });
      for (const p of lay.parts) if (p.x < 0 || p.y < 0 || p.x + p.w > lay.w || p.y + p.h > lay.h) found.push(`${c.id}: ${p.t} lies outside the drawing`);
      const svg = drawCircuit(lay, { D, c, cap: c.id, mini: false });
      for (const p of lay.parts.filter((/** @type {any} */ x) => x.kind === 'provider')) {
        const want = kernelOfProvider(KN, p.key)?.kernel, into = lay.wires.filter((/** @type {any} */ w) => w.from === p.t && w.kind === 'kernel');
        if (into.length !== 1 || into[0].to !== `kernel:${want}` || !lay.parts.some((/** @type {any} */ k) => k.t === `kernel:${want}`)) found.push(`${c.id}: provider ${p.key} stands under ${into.map((/** @type {any} */ w) => w.to).join(', ') || 'no kernel'}, the kernel that runs it is ${want}`);
        else wired += 1;
      }
      for (const k of lay.parts.filter((/** @type {any} */ x) => x.kind === 'kernel')) if (!svg.includes(esc(D.art[k.item.art].url))) found.push(`${c.id}: kernel ${k.key} is drawn without its mark ${k.item.art}`);
    }
    report(`every one of the ${Object.keys(D.circuits).length} circuits stands a runtime kernel over each of its providers (${wired} providers, each wired to the kernel that runs it, its language's mark drawn) and lays out inside its drawing`, found);
  }
}

// ------------------------------------------------------------------ the feature specs
{
  const { featureOfGherkin, gherkinOf, formatGherkin } = await import(pathToFileURL(path.join(DESIGN, 'js/feature.js')).href);
  const v = validators.get(path.join(CONTRACTS, 'feature-spec.draft.schema.json')), found = [];
  for (const [id, text] of Object.entries(D.features)) {
    const r = featureOfGherkin(text);
    if (r.refused) { found.push(`${id}: line ${r.line}: ${r.refused}`); continue; }
    if (!v(r.spec)) for (const e of v.errors ?? []) found.push(`${id}${e.instancePath}: ${e.message}`);
    if (gherkinOf(r.spec) !== text) found.push(`${id}: its Gherkin does not read back as written`);
    if (r.spec.id !== id) found.push(`${id}: its @capability tag names ${r.spec.id}`);
  }
  for (const id of Object.keys(D.circuits)) if (!D.features[id]) found.push(`${id}: no feature spec (node designs/circuit-maintenance/scripts/features-read.mjs)`);
  report(`every one of the ${Object.keys(D.features).length} feature specs holds its contract and reads back from its Gherkin, and every circuit has one`, found);
  // Every capability a scene creates begins from its spec: the one the scene keeps (data/features), pasted whole or written by the agent, or
  // the one its port's contract writes; and it ends holding it.
  for (const id of D.sej.authors.filter((/** @type {string} */ x) => x !== 'sej')) {
    const made = [];
    let S = initial(D, D.scenes[id].start);
    for (const b of beatsOf(D.scenes[id])) for (const a of b.do) { const S0 = S; S = act(S0, a, D); if (a.click === 'ok' && S0.editor?.id === 'new' && String(S0.form.feature ?? '').trim()) { const t = formatGherkin(S0.form.feature), cap = featureOfGherkin(t).spec?.id; made.push(...(t === D.features[cap] ? [] : [`${cap}: the spec pasted is not data/features/${cap}.feature`])); } }
    const caps = Object.keys(S.E.circuits).filter((c) => !D.circuits[c] && !S.E.circuits[c].scenarioOf);
    report(`scene ${id}: every capability it creates (${caps.join(', ') || 'none'}) begins from its feature spec and keeps it`, [...made, ...caps.filter((c) => !S.E.circuits[c].feature).map((c) => `${c} has no feature spec`)]);
  }
}

// ------------------------------------------------------------------ the repair agent: what it draws is js/repair.js's
{
  const { repairOf, proveRepair, repairPlanOf } = await import(pathToFileURL(path.join(DESIGN, 'js/repair.js')).href);
  const { keptWorldOf, draftOf, stableOf, patternOf } = await import(pathToFileURL(path.join(DESIGN, 'js/agentview.js')).href);
  const { specsOf } = await import(pathToFileURL(path.join(DESIGN, 'js/app.js')).href);
  const { featureFindingsOf } = await import(pathToFileURL(path.join(DESIGN, 'js/feature.js')).href);
  const { paintOf } = await import(pathToFileURL(path.join(ROOT, 'designs/coding-agent/js/syntax.js')).href);
  const unesc = (/** @type {string} */ s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  for (const id of ['repair', 'repair-estate']) {
    const found = [], n = { repairs: 0, proofs: 0, rows: 0, auto: 0, drafts: 0, cards: 0 };
    let S = initial(D, D.scenes[id].start);
    for (const [i, b] of beatsOf(D.scenes[id]).entries()) {
      for (const a of b.do) {
        const S0 = S;
        S = act(S0, a, D);
        // Every repair approved at once holds: its finding cleared, nothing new raised, the fixtures as they were.
        const rule = /^rp-(?:auto|pilot):(.+)$/.exec(a.click ?? '')?.[1], pilot = /^rp-pilot:/.test(a.click ?? '');
        // Autopilot runs only a stable pattern, and applies only the repairs whose proof holds.
        if (pilot && !stableOf(S0, D, rule)) found.push(`beat ${i + 1} (${b.id}): ${rule} went on autopilot before it was stable`);
        if (rule) { const recipes = D.repairs.recipes.map((/** @type {any} */ r) => (S0.repair?.auto?.[r.rule] ? { ...r, auto: true } : r)), w = keptWorldOf(S0, D), P = repairPlanOf(w, { recipes, specs: specsOf(D) }); for (const it of P.items.filter((x) => x.finding.rule === rule && x.auto)) { n.auto += 1; if (!it.proof?.holds) found.push(`beat ${i + 1} (${b.id}): ${it.key}'s ${rule} was approved at once and does not hold`); }
          // A rule promoted from what was learned: each drafted word, proved the same way.
          for (const it of P.items.filter((x) => x.finding.rule === rule && pilot && x.repair.recipe?.kind === 'say' && !findingsOf(S0.E, x.key, D).some((f) => f.rule.severity === 'danger'))) { const words = draftOf(S0, D, { ...it, id: '' }).words, still = featureFindingsOf(keptWorldOf(S, D)[it.key].feature, keptWorldOf(S, D)[it.key], { specs: specsOf(D) }).some((f) => f.rule === rule && f.at === it.finding.at); if (still) continue; n.auto += 1; if (!proveRepair(w, it.key, [{ source: it.key, change: `/feature${it.finding.at}/says`, to: words }], { specs: specsOf(D) }).holds) found.push(`beat ${i + 1} (${b.id}): autopilot applied ${it.key}'s ${rule}, whose proof does not hold`); } }
      }
      const html = view(S, D), w = keptWorldOf(S, D), recipes = D.repairs.recipes.map((/** @type {any} */ r) => (S.repair?.auto?.[r.rule] ? { ...r, auto: true } : r));
      for (const m of html.matchAll(/data-t="rp:([^"]+)"[^]*?(?=data-t="rp:|<\/ol>)/g)) {
        const [key, r, at] = m[1].split(':'), f = w[key]?.feature ? featureFindingsOf(w[key].feature, w[key], { specs: specsOf(D) }).find((x) => x.rule === r && String(x.at).replace(/\//g, '.') === at) : null;
        if (!f) continue;
        const want = repairOf(f, w[key], { recipes, world: w });
        if (want.edits.length) { n.repairs += 1; if (!m[0].includes(paintOf(D, 'json', JSON.stringify(want.edits, null, 2)))) found.push(`beat ${i + 1} (${b.id}): the repair drawn for ${m[1]} is not repairOf's`); const p = proveRepair(w, key, want.edits, { specs: specsOf(D) }); n.proofs += 1; if (!m[0].includes(`data-proof="${p.cleared.length}:${p.raised.length}:${p.fixtures.changed.length}"`)) found.push(`beat ${i + 1} (${b.id}): the proof drawn for ${m[1]} is not proveRepair's`); }
        // Every draft cites the examples of its rule it came from.
        const cites = /data-cites="([^"]*)"/.exec(m[0]);
        if (cites) { n.drafts += 1; const want = [...(D.repairs.learned ?? []), ...(S.repair?.learned ?? [])].filter((x) => x.rule === r && x.words).map((x) => x.id).join(' '); if (unesc(cites[1]) !== want) found.push(`beat ${i + 1} (${b.id}): the draft for ${m[1]} cites ${cites[1] || 'nothing'}, not ${want || 'nothing'}`); }
      }
      // No pattern card is drawn empty, each card's proved count is how many of its repairs proveRepair proves, and a words card holds words.
      for (const [, r, nAll, nProved, , words] of html.matchAll(/data-t="rp-card:([^"]+)" data-card="(\d+):(\d+)"( data-words="([^"]*)")?/g)) {
        n.cards += 1;
        if (Number(nAll) === 0) found.push(`beat ${i + 1} (${b.id}): the ${r} card is drawn empty`);
        const its = patternOf(S, D, r), proved = its.filter((x) => proveRepair(w, x.key, x.edits, { specs: specsOf(D) }).holds).length;
        if (Number(nAll) !== its.length || Number(nProved) !== proved) found.push(`beat ${i + 1} (${b.id}): the ${r} card counts ${nAll}:${nProved}, and proveRepair proves ${proved} of ${its.length}`);
        if (words !== undefined && !unesc(words).trim()) found.push(`beat ${i + 1} (${b.id}): the ${r} card's learned words are empty`);
      }
      // What autopilot did is drawn as cards, never as JSON.
      if (/<pre[^>]*data-t="rp-digest/.test(html) || ((S.repair?.digest ?? []).length && S.panel === 'repairs' && !S.repair.digest.every((/** @type {any} */ g) => html.includes(`data-t="rp-digest:${g.rule}"`)))) found.push(`beat ${i + 1} (${b.id}): what autopilot did is not drawn as its cards`);
      // The batch counts are repairPlanOf's.
      const rows = [...html.matchAll(/data-t="rp-rule:([^"]+)" data-counts="(\d+):(\d+):(\d+):(\d+)"/g)];
      if (rows.length) { const P = repairPlanOf(w, { recipes, specs: specsOf(D) }); for (const [, r, ...c] of rows) { n.rows += 1; const x = P.byRule[r]; if (!x || c.join(':') !== [x.found, x.proved, x.auto, x.held].join(':')) found.push(`beat ${i + 1} (${b.id}): the counts of ${r} are not repairPlanOf's`); } }
    }
    report(`scene ${id}: every repair drawn is repairOf's (${n.repairs}), every proof proveRepair's (${n.proofs}), every rule's counts repairPlanOf's (${n.rows}), every repair approved as a pattern or on autopilot holds (${n.auto}), every draft cites the examples it came from (${n.drafts}), and no pattern card is empty, each proved count proveRepair's and each words card's words written (${n.cards})`, found);
  }
}
// ------------------------------------------------------------------ the sweep across both designations: one route per class, every repair proved
{
  const { sweepViewOf } = await import(pathToFileURL(path.join(DESIGN, 'js/dock.js')).href), { replay } = await import(pathToFileURL(path.join(DESIGN, 'js/scene.js')).href);
  const found = [], v = sweepViewOf(D.sweep, { classes: D.repairs.classes, state: {}, kernels: D.kernels });
  // Every class the sweep finds has a route, and every author-route class's worked repair clears its finding with every fixture at its declared outcome.
  for (const f of D.sweep.findings) if (!D.repairs.classes.some((/** @type {any} */ c) => c.class === f.class)) found.push(`${f.class}: no class in data/repairs.json`);
  for (const c of v.classes) { if (c.route === 'author' && !c.r?.holds) found.push(`${c.class}: its worked repair does not hold`); if (c.need && !D.needs.needs.some((/** @type {any} */ n) => n.id === c.need)) found.push(`${c.class}: no need ${c.need}`); if (c.w && !D.sweep.designations.some((/** @type {any} */ d) => d.id === c.w.designation)) found.push(`${c.class}: no designation ${c.w.designation}`); }
  // The scene ends with every class settled: read, or approved and landed.
  if (D.story.scenes.includes('sweep')) { const end = replay(D, D.scenes.sweep); if (!sweepViewOf(D.sweep, { classes: D.repairs.classes, state: end.repair?.sweep ?? {}, kernels: D.kernels }).done) found.push('the sweep scene ends with a class still open'); }
  report(`the sweep: each of the ${v.classes.length} declaration classes has one route, every authored repair clears its finding with every fixture at its declared outcome through a kernel, and the scene ends with nothing open`, found);
}

// ------------------------------------------------------------------ every beat shows the spec and the SEJ it touches (scripts/spec-audit.mjs)
{
  const { auditOf } = await import(pathToFileURL(path.join(DESIGN, 'scripts/spec-audit.mjs')).href);
  const r = auditOf(D), kept = fs.readFileSync(path.join(DESIGN, 'data/spec-audit.json'), 'utf8');
  const short = r.scenes.flatMap((/** @type {any} */ s) => s.beats.filter((/** @type {any} */ b) => b.missing).map((/** @type {any} */ b) => `${s.scene} ${b.id} (${b.kind}): ${b.missing.join('; ')}`));
  report(`every one of the ${r.beats} beats shows the feature spec and the SEJ it touches (${Object.entries(r.byKind).map(([k, v]) => `${k} ${/** @type {any} */ (v).beats}`).join(', ')}), and data/spec-audit.json is that audit`, [...short, ...(kept === JSON.stringify(r, null, 2) + '\n' ? [] : ['data/spec-audit.json is not what the scenes show now (node designs/circuit-maintenance/scripts/spec-audit.mjs)'])]);
}

// ------------------------------------------------------------------ the narration, as it is heard
for (const id of D.story.scenes) report(`scene ${id}: its narration reads as speech (the production policy's speech rules)`, heardFindingsOf(id));

// ------------------------------------------------------------------ the seed
{
  const r = spawnSync(process.execPath, [path.join(DESIGN, 'scripts/seed.mjs'), '--check'], { encoding: 'utf8', cwd: ROOT });
  report('data/circuits and data/run.json are what scripts/seed.mjs reads now', r.status === 0 ? [] : (r.stdout + r.stderr).trim().split('\n'));
}

// ------------------------------------------------------------------ a circuit that played a run is never faded
{
  const found = [];
  let lit = 0;
  for (const [id, scene] of Object.entries(D.scenes)) {
    if (!JSON.stringify(scene).includes('run:go')) continue;
    let S = initial(D, scene.start);
    for (const [i, b] of beatsOf(scene).entries()) {
      for (const a of b.do) S = act(S, a, D);
      if (S.view !== 'circuit' || !S.run) continue;
      for (const m of view(S, D).matchAll(/<(?:g|path)[^>]*class="([^"]*)"/g)) {
        const cls = m[1].split(/\s+/);
        if (!cls.includes('part') && !cls.includes('w')) continue;
        if (cls.some((x) => /^lt-(ok|via|in|in-field|fail|current|busy|out)$/.test(x)) || cls.includes('w-lit')) { lit += 1; if (cls.includes('is-dim')) found.push(`scene ${id} beat ${i + 1} (${b.id}): a part the run lit is drawn faded`); }
      }
    }
  }
  report(`a circuit that played a run lights its parts at full strength, whatever is selected (${lit} lit parts and wires seen, none faded)`, [...new Set(found)]);
}

// Words stay inside what holds them, by contract: every box the shell's sheet gives a fixed size declares how it holds its words
// (data/fit.json), and every rule that writes it holds to that (js/fit.js), read from the sheet with no browser.
{
  const { fitFindings } = await import(pathToFileURL(path.join(DESIGN, 'js/fit.js')).href);
  const fit = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/fit.json'), 'utf8'));
  const look = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/look.json'), 'utf8'));
  const variables = Object.values(look.panels).flat().map((/** @type {any} */ p) => p.variable);
  report(`every box of the shell holds its words as data/fit.json says, and every panel is its splitter's (${fit.boxes.length} boxes declared)`, fitFindings([{ name: 'styles/circuit.css', text: fs.readFileSync(path.join(DESIGN, 'styles/circuit.css'), 'utf8') }], fit, { variables }));
}

// The plans written for sfx-platform follow this design: their maps, sections, facts, needs tables and references (docs/integration/README.md).
if (!integrationHolds()) failed++;
console.log(failed ? `${failed} check(s) found something.` : 'Everything holds.');
process.exit(failed ? 1 : 0);
