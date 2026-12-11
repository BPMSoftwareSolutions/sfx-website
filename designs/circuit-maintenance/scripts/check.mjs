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
 *   - data/circuits and data/run.json are what scripts/seed.mjs reads from the estate's captured declarations now (seed.mjs --check).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { DESIGN, ROOT, bundle } from './bundle.mjs';
import { findingsOf as heardFindingsOf } from './speech.mjs';

const { iconNames } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
const { beatsOf, act } = await import(pathToFileURL(path.join(DESIGN, 'js/scene.js')).href);
const { initial, view } = await import(pathToFileURL(path.join(DESIGN, 'js/app.js')).href);
const { estateFindingsOf, findingsOf } = await import(pathToFileURL(path.join(DESIGN, 'js/model.js')).href);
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
  const files = [...['data'], 'data/circuits', 'data/scenes', 'data/mcp', 'data/agent/sessions', 'data/trials'].filter((d) => fs.existsSync(path.join(DESIGN, d))).flatMap((d) => fs.readdirSync(path.join(DESIGN, d)).filter((f) => f.endsWith('.json')).map((f) => path.join(DESIGN, d, f)));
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
  for (const n of ['kinds', 'checks', 'models', 'surface', 'story', 'providers']) walk(D[n], n);
  for (const [k, g] of Object.entries(K.outcomes)) if (!known.has(g)) found.push(`kinds.outcomes.${k}: ${g}`);
  for (const f of fs.readdirSync(path.join(DESIGN, 'js'))) {
    const s = fs.readFileSync(path.join(DESIGN, 'js', f), 'utf8');
    for (const m of s.matchAll(/\b(?:icon|glyph)\('([a-z][a-z0-9-]*)'/g)) if (!known.has(m[1])) found.push(`js/${f}: ${m[1]}`);
  }
  report('every glyph named is one of the app\'s sprite', found);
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
      const made = Object.keys(s.E.circuits).filter((c) => !D.circuits[c] && s.E.circuits[c]._state === 'added');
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
}

// ------------------------------------------------------------------ the narration, as it is heard
for (const id of D.story.scenes) report(`scene ${id}: its narration reads as speech (the production policy's speech rules)`, heardFindingsOf(id));

// ------------------------------------------------------------------ the seed
{
  const r = spawnSync(process.execPath, [path.join(DESIGN, 'scripts/seed.mjs'), '--check'], { encoding: 'utf8', cwd: ROOT });
  report('data/circuits and data/run.json are what scripts/seed.mjs reads now', r.status === 0 ? [] : (r.stdout + r.stderr).trim().split('\n'));
}

console.log(failed ? `${failed} check(s) found something.` : 'Everything holds.');
process.exit(failed ? 1 : 0);
