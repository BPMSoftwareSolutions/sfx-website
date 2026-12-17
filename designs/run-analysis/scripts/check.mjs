#!/usr/bin/env node
// @ts-check
/**
 * The run analysis design's checks, all cheap and deterministic (no browser, no network, no model):
 *   - the draft contracts compile, each under its own $id, and every data file holds the contract its $schema names;
 *   - every reply the SQL agent's recording holds the contract its harness holds it to, read alike by ajv and the page;
 *   - what the data names exists: the story's scenes and steps, the needs' scenes and steps, every need the inventory and the proposed
 *     objects name, every family and kind;
 *   - every glyph named, in the data and in the code, is one of the app's sprite (src/views/workbench/icons.js);
 *   - every word the pages read is in data/surface.json: the sweep of states (scripts/words.mjs), and every scene's every step;
 *   - every panel the shared splitter resizes (data/look.json panels) is drawn by a view, and no rule fixes its size past its variable;
 *   - every scene holds, step by step, acting only through what the screen draws (scripts/scene.mjs);
 *   - every line of narration reads as speech under the repository's production policy (scripts/speech.mjs);
 *   - every component of every circuit a scene draws reveals the expression it exists because of when clicked, in colour, or says it holds none (a
 *     step whose binding is an expression, a statement, a provider's call, a named transformation, an outcome, a boundary), for every part of
 *     every circuit the design holds; and every scene that draws a circuit has a beat where the person clicks one of its components;
 *   - Open as SQL answers what the explorer shows: at every step of every scene where the explorer is open, its query run on the design's
 *     database returns the same page, in the same order, and counts the same whole;
 *   - every beat whose action builds or updates a circuit (data/commands.json builds) carries its edits to the SEJ, they apply to the scene's
 *     starting sources (each the capability circuit maintenance's data/circuits keeps, with the fixture's pins), and the beat shows circuit
 *     maintenance's shared strip of what it did, no other; a beat that carries none draws none;
 *   - every fixture run a scene draws is resolved through a kernel: it names the kernel, each call the kernel that resolved it, and says its
 *     values are synthetic; and no scene ends with a classified (pii, phi) input reaching a model step unredacted;
 *   - the repair agent's dock: each repair it draws is repairOf's and each proof proveRepair's, every repair approved as a pattern holds (its
 *     finding clears, and none whose proof fails is applied), autopilot only on a stable pattern, and it is a declared panel drawn on every view;
 *   - the T-SQL engine answers every vector in data/sql-vectors.json (scripts/sql-check.mjs).
 *
 *   node designs/run-analysis/scripts/check.mjs                      exits 1 on any finding
 *   node designs/run-analysis/scripts/check.mjs --only glyphs,words  only those sections, to rerun what a fix touched
 *   sections: contracts data agent names glyphs words panels scenes speech reveal steps sej fixtures dock sql engine
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { bundle, DESIGN, ROOT } from './bundle.mjs';
import { holdIntegration, integrationHolds } from '../../../docs/integration/scripts/coverage.mjs';
import { glyphCheck } from '../../circuit-maintenance/scripts/glyph-check.mjs';

const { default: Ajv2020 } = await import(pathToFileURL(path.join(ROOT, 'node_modules/ajv/dist/2020.js')).href);
const { iconNames } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);

const only = process.argv.includes('--only') ? new Set(process.argv[process.argv.indexOf('--only') + 1].split(',')) : null;
const on = (/** @type {string} */ n) => !only || only.has(n);
let failed = 0;
/** @param {string} what @param {string[]} found */
function report(what, found) {
  if (found.length) { failed += 1; console.log(`✗ ${what}`); for (const f of found.slice(0, 40)) console.log(`    ${f}`); if (found.length > 40) console.log(`    … and ${found.length - 40} more`); }
  else console.log(`✓ ${what}`);
}
const rel = (/** @type {string} */ f) => path.relative(DESIGN, f).replace(/\\/g, '/');

// ------------------------------------------------------------------ contracts
const CONTRACTS = path.join(DESIGN, 'contracts');
const ajv = new Ajv2020({ allErrors: true, strict: false });
ajv.addFormat('date', /^\d{4}-\d{2}-\d{2}$/);
ajv.addFormat('date-time', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/);
/** @type {Map<string, any>} */
const validators = new Map();
if (on('contracts') || on('data') || on('agent')) {
  const found = [];
  const files = fs.readdirSync(CONTRACTS).filter((x) => x.endsWith('.draft.schema.json'));
  const schemas = files.map((f) => /** @type {[string, any]} */ ([f, JSON.parse(fs.readFileSync(path.join(CONTRACTS, f), 'utf8'))]));
  // Circuit maintenance's SEJ source and edit contracts, which a scene's starting sources and its beats' edits are held to.
  for (const c of ['feature-spec', 'sej-source', 'sej-edit', 'panels', 'glyphs', 'glyph-forms']) ajv.addSchema(JSON.parse(fs.readFileSync(path.join(ROOT, `designs/circuit-maintenance/contracts/${c}.draft.schema.json`), 'utf8')));
  for (const [, s] of schemas) ajv.addSchema(s);
  for (const [f, s] of schemas) {
    const n = f.replace('.draft.schema.json', '');
    if (s.$id !== `https://www.sidefx.io/designs/run-analysis/${n}.draft.json`) found.push(`${f}: $id is ${s.$id}`);
    try { const v = ajv.getSchema(s.$id); if (!v) throw new Error('not compiled'); validators.set(path.join(CONTRACTS, f), v); } catch (e) { found.push(`${f}: ${/** @type {Error} */ (e).message}`); }
  }
  report(`the ${validators.size} draft contracts compile under their own $id`, found);
  // Circuit maintenance's glyph contracts, which data/glyphs.json and data/glyph-forms.json name.
  for (const c of ['glyphs', 'glyph-forms']) validators.set(path.join(ROOT, `designs/circuit-maintenance/contracts/${c}.draft.schema.json`), ajv.getSchema(`https://www.sidefx.io/designs/circuit-maintenance/${c}.draft.json`));
}
if (on('data')) {
  const found = [];
  const files = ['data', 'data/scenes', 'data/captured', 'data/identity'].flatMap((d) => fs.readdirSync(path.join(DESIGN, d)).filter((f) => f.endsWith('.json')).map((f) => path.join(DESIGN, d, f)));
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

// ------------------------------------------------------------------ the SQL agent's replies
if (on('agent')) {
  // Every recorded reply holds its contract, and the page's harness reads the contract the same way ajv does: a reply the page would pass,
  // ajv passes. (Whether a reply's statements hold is worked out in the page, by the scenes.)
  const { holdsTo } = await import('../js/sqlagent.js');
  const v = validators.get(path.join(CONTRACTS, 'sql-draft.draft.schema.json'));
  const found = [];
  if (!v) found.push('contracts/sql-draft.draft.schema.json did not compile');
  else for (const c of D.sqlagent.conversations) c.turns.forEach((/** @type {any} */ t, /** @type {number} */ i) => {
    const ajvSays = v(t.reply), pageSays = holdsTo(D.contracts['sql-draft'], t.reply).length === 0;
    if (!ajvSays) found.push(`${c.id} round ${i + 1}: ${(v.errors ?? []).map((/** @type {any} */ e) => `${e.instancePath} ${e.message}`).join('; ')}`);
    if (ajvSays !== pageSays) found.push(`${c.id} round ${i + 1}: ajv says ${ajvSays ? 'holds' : 'fails'}, the page's harness says ${pageSays ? 'holds' : 'fails'}`);
  });
  report(`every recorded reply of the SQL agent holds its contract, read alike by ajv and the page`, found);
}
const { beatsOf, replay, act } = await import('../js/scene.js');
const { view, activeOf, worldOf, dbOf, sqlFor, batchesOf } = await import('../js/app.js');
const { answer } = await import('../js/runs.js');

// ------------------------------------------------------------------ what the data names
if (on('names')) {
  const found = [];
  const steps = (/** @type {string} */ id) => (D.scenes[id] ? beatsOf(D.scenes[id]).map((/** @type {any} */ b) => b.id) : null);
  /** @param {string} at @param {string} id @param {string | null} beat */
  const step = (at, id, beat) => { const s = steps(id); if (!s) found.push(`${at}: no scene ${id}`); else if (beat != null && !s.includes(beat)) found.push(`${at}: ${id} has no step ${beat}`); };
  const T = D.story, N = D.needs;
  for (const id of T.scenes) step('story.scenes', id, null);
  for (const id of Object.keys(D.scenes)) if (!T.scenes.includes(id)) found.push(`story.scenes: scene ${id} is not on the review page`);
  for (const x of T.screens) step(`story.screens ${x.title}`, x.scene, x.after);
  for (const p of T.parts) for (const [id, beat] of p.beats) step(`story.parts ${p.word}`, id, beat);
  const ids = new Set(N.needs.map((/** @type {any} */ n) => n.id));
  if (ids.size !== N.needs.length) found.push('needs: an id is used twice');
  for (const n of N.needs) {
    step(`needs ${n.id}`, n.scene, n.beat);
    if (!N.families[n.family]) found.push(`needs ${n.id}: no family ${n.family}`);
    if (!N.kinds[n.kind]) found.push(`needs ${n.id}: no kind ${n.kind}`);
    for (const o of n.objects) if (!D.proposed.objects.some((/** @type {any} */ x) => `${x.schema}.${x.name}` === o)) found.push(`needs ${n.id}: ${o} is not a proposed object`);
  }
  for (const x of N.inventory) for (const id of (x.lacks ?? '').split(', ').filter(Boolean)) if (!ids.has(id)) found.push(`needs.inventory ${x.contract}: no need ${id}`);
  for (const o of D.proposed.objects) {
    if (!ids.has(o.need)) found.push(`proposed ${o.schema}.${o.name}: no need ${o.need}`);
    else if (!N.needs.find((/** @type {any} */ n) => n.id === o.need).objects.includes(`${o.schema}.${o.name}`)) found.push(`proposed ${o.schema}.${o.name}: need ${o.need} doesn't list it`);
  }
  for (const id of new Set([...JSON.stringify(D.grains).matchAll(/N-\d{2}/g), ...JSON.stringify(D.surface).matchAll(/N-\d{2}/g)].map((m) => m[0]))) if (!ids.has(id)) found.push(`a word names ${id}, which the register doesn't have`);
  report(`what the story and the ${N.needs.length} needs name exists`, found);
}

// ------------------------------------------------------------------ glyphs
if (on('glyphs')) {
  const found = [];
  const known = new Set(iconNames);
  /** @param {any} v @param {string} at */
  const walk = (v, at) => {
    if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${at}[${i}]`));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) {
      if (k === 'glyph' && typeof x === 'string' && !known.has(x)) found.push(`${at}.glyph: ${x}`);
      if (/[gG]lyphs$/.test(k) && x && typeof x === 'object') for (const [kk, g] of Object.entries(x)) if (typeof g === 'string' && !known.has(g)) found.push(`${at}.${k}.${kk}: ${g}`);
      walk(x, `${at}.${k}`);
    }
  };
  for (const n of ['surface', 'story', 'needs', 'commands', 'grains', 'claims', 'look']) walk(D[n], n);
  // The code names roles of data/glyphs.json, never glyphs (circuit maintenance's glyph guard).
  found.push(...await glyphCheck(DESIGN));
  report(`every glyph named is one of the app's ${known.size}, and the code names a role of data/glyphs.json, never a glyph`, found);
}

// ------------------------------------------------------------------ words, scenes, narration, Open as SQL
const { sweep, recorder } = await import('./words.mjs');
if (on('words')) {
  const r = await sweep(bundle());
  report(`every word the sweep of ${r.read.length} paths reads is in data/surface.json`, [...r.errors, ...r.missing]);
}
if (on('panels')) {
  // Every panel the shared splitter resizes (data/look.json panels) is drawn by a view of the sweep, and the stylesheet sizes it only through its variable.
  const { SWEEP } = await import('./words.mjs');
  const { initial, step } = await import('../js/app.js');
  const R = bundle(), found = [];
  const html = SWEEP.map(([, cmds]) => /** @type {any[]} */ (cmds).reduce((S, c) => step(S, c, R), initial(R))).map((S) => view(S, R)).join('');
  const css = fs.readFileSync(path.join(DESIGN, 'styles/run-analysis.css'), 'utf8');
  for (const p of R.look.panels) {
    const cls = p.selector.slice(1), size = p.edge === 'left' || p.edge === 'right' ? 'width' : 'height';
    if (!new RegExp(`class="(?:[^"]* )?${cls}[ "]`).test(html)) found.push(`${p.id}: no view draws ${p.selector}`);
    if (!css.includes(`var(${p.variable})`)) found.push(`${p.id}: the stylesheet never reads ${p.variable}`);
    for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) if (m[1].split(',').some((x) => new RegExp(`\\.${cls}$`).test(x.trim())) && new RegExp(`(^|;)\\s*(max-)?${size}:\\s*[1-9]`).test(m[2])) found.push(`${p.id}: ${m[1].trim()} fixes its ${size}`);
  }
  report(`all ${R.look.panels.length} declared panels are drawn by a view and sized only by their variable, none frozen`, found);
}
if (on('scenes')) {
  const { holdScene } = await import('./scene.mjs');
  const found = [];
  for (const id of Object.keys(D.scenes)) found.push(...holdScene(id));
  report(`all ${Object.keys(D.scenes).length} scenes hold, ${Object.values(D.scenes).reduce((n, s) => n + beatsOf(s).length, 0)} steps acting only through what the screen draws`, found);
}
if (on('speech')) {
  const { findingsOf } = await import('./speech.mjs');
  const found = Object.keys(D.scenes).flatMap((id) => findingsOf(id));
  report('every line of narration reads as speech under the production policy', found);
}
if (on('reveal')) {
  const { sejSection } = await import('../js/views/run.js');
  const { layoutCircuit } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/layout.js')).href);
  const { word } = await import('../js/ui.js');
  const L = D.surface.run.lens;
  const found = [];
  let parts = 0, holding = 0;
  const { kernelOfProvider } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/layout.js')).href);
  const kfound = [];
  let kerneled = 0;
  for (const [cap, c] of Object.entries(D.circuits)) {
    const lay = layoutCircuit(c, [], D.cm.look.layout, { edit: false, kernels: D.cm.kernels });
    // Every provider stands under the runtime kernel that runs it, wired to it, each kernel with its language's mark.
    for (const pr of lay.parts.filter((/** @type {any} */ x) => x.kind === 'provider')) {
      const want = kernelOfProvider(D.cm.kernels, pr.key)?.kernel, into = lay.wires.filter((/** @type {any} */ w) => w.from === pr.t && w.kind === 'kernel');
      if (into.length !== 1 || into[0].to !== `kernel:${want}`) kfound.push(`${cap}: provider ${pr.key} stands under ${into.map((/** @type {any} */ w) => w.to).join(', ') || 'no kernel'}, the kernel that runs it is ${want}`); else kerneled += 1;
    }
    for (const k of lay.parts.filter((/** @type {any} */ x) => x.kind === 'kernel')) if (!D.cm.art?.[k.item.art]?.url) kfound.push(`${cap}: kernel ${k.key} has no mark ${k.item.art}`);
    for (const p of lay.parts.filter((/** @type {any} */ x) => x.kind !== 'add')) {
      parts += 1;
      const [kind, name] = p.t.split(/:(.*)/s);
      const steps = kind === 'operation' ? (c.operations ?? []).filter((/** @type {any} */ d) => d.name === name) : kind === 'slot' || kind === 'provider' ? (c.operations ?? []).filter((/** @type {any} */ d) => d.slot === name || d.provider === name) : [];
      const holds = steps.some((/** @type {any} */ d) => d.kind === 'transformation' && /^\s*\{\s*"expression"/.test(d.binding));
      const html = sejSection(D, { lens: 'text' }, L, p.t, steps.map((/** @type {any} */ d) => ({ d })), kind === 'then' || kind === 'variant' || kind === 'unmatched' ? 'outcome' : 'boundary');
      if (/undefined|NaN|‹/.test(html.replace(/<[^>]*>/g, ''))) found.push(`${cap} ${p.t}: draws a hole`);
      if (holds) { holding += 1; if (!/wb-ls-syn-/.test(html)) found.push(`${cap} ${p.t}: holds an expression and doesn't reveal it in colour`); }
      else if (!html.includes(word(D, 'run.lens.sejNone', { part: p.t }))) found.push(`${cap} ${p.t}: holds none and doesn't say so`);
    }
  }
  report(`every provider of the ${Object.keys(D.circuits).length} circuits stands under the runtime kernel that runs it (${kerneled}), each kernel with its language's mark`, kfound);
  report(`each of the ${parts} components of the ${Object.keys(D.circuits).length} circuits reveals the expression it exists because of in colour (${holding} hold one), and the others say they hold none`, found);
  // Every scene that draws a circuit has the person click one of its components, and the screen then reveals what it holds.
  const found2 = [];
  const { view, activeOf } = await import('../js/app.js');
  const { inspected } = await import('../js/views/run.js');
  const partClick = /^(operation|slot|provider|model|variant|field):|^(then|given|event|unmatched)$/;
  for (const [id, scene] of Object.entries(D.scenes)) {
    let S = replay(D, scene, 0), drew = false, revealed = false, revealedExpr = false, holdsAny = false;
    for (const b of beatsOf(scene)) {
      for (const a of b.do) {
        const was = view(S, D);
        S = act(S, a, D, was);
        if (/cx-canvas/.test(was)) drew = true;
        if (/cx-canvas/.test(was)) {
          const t = activeOf(S);
          if (t?.run) holdsAny ||= inspected(S, D, t.run, S.now).execs.some((/** @type {any} */ e) => (D.circuits[e.cap]?.operations ?? []).some((/** @type {any} */ d) => d.kind === 'transformation' && /^\s*\{\s*"expression"/.test(d.binding)));
        }
        if (/cx-canvas/.test(was) && typeof a.click === 'string' && partClick.test(a.click) && view(S, D).includes(word(D, 'run.lens.sejH', { part: a.click }))) revealed = true;
        const after = typeof a.click === 'string' && partClick.test(a.click) ? view(S, D) : '';
        const at = after.indexOf(word(D, 'run.lens.sejH', { part: a.click }));
        if (at >= 0 && /wb-ls-syn-/.test(after.slice(at, after.indexOf('</section>', at)))) revealedExpr = true;
        // A capability with a feature spec reveals the clicked part's spec beside its SEJ, raises its spec's findings, and a fork it binds runs its fixture first.
        const cap = (/** @type {string} */ h) => (h.match(/data-t="canvas"[^>]*aria-label="([^"]*)"/)?.[1] ?? '').split(' ').pop() ?? '';
        if (at >= 0 && D.features[cap(after)] && !after.includes('data-t="reveal-linked"')) found2.push(`${id}: ${a.click} reveals its SEJ with no spec beside it`);
        if (/cx-canvas/.test(was) && D.features[cap(was)] && !was.includes('data-t="spec-findings"')) found2.push(`${id}: ${cap(was)}'s circuit raises no spec findings`);
        if (String(a.choose ?? '').startsWith('nr:bind:') && !view(S, D).includes('data-t="fixture"')) found2.push(`${id}: a fork is bound and runs no fixture`);
      }
    }
    if (drew && holdsAny && !revealedExpr) found2.push(`${id}: a circuit it draws holds an expression, and no click reveals one in colour`);
    if (drew && !revealed) found2.push(`${id}: draws a circuit and never has the person click a component to reveal its expression`);
  }
  report('every scene that draws a circuit has a beat where a click on a component reveals the expression it holds, beside its spec where its capability has one, with the spec\'s findings, and a bound fork runs its fixture', found2);
}
if (on('steps')) {
  // Every step of every scene, drawn with the words behind a recorder: a word a scene reaches that the sweep doesn't is still held.
  const R = bundle();
  const read = new Set(), missing = new Set();
  const words = R.surface;
  R.surface = recorder(words, read, missing);
  const found = [];
  for (const [id, scene] of Object.entries(R.scenes)) {
    const beats = beatsOf(scene);
    let S = replay(R, scene, 0);
    for (let k = 0; k <= beats.length; k += 1) {
      try { for (const m of view(S, R).matchAll(/‹([^›]+)›/g)) missing.add(m[1]); } catch (e) { found.push(`${id} ${k}: ${/** @type {Error} */ (e).message}`); break; }
      if (k < beats.length) for (const a of beats[k].do) S = act(S, a, R);
    }
  }
  R.surface = words;
  found.push(...[...missing].filter((p) => !/\(\)|\.(map|join|filter|find|slice|replace|split|length|includes)$/.test(p)).map((p) => `missing: ${p}`));
  report('every word every scene step draws is in data/surface.json', found);
}
if (on('sql')) {
  // Open as SQL: the explorer's own query, run on a database made fresh at the same instant, gives the same page and the same count.
  const found = [];
  let n = 0;
  for (const [id, scene] of Object.entries(D.scenes)) {
    const beats = beatsOf(scene);
    let S = replay(D, scene, 0);
    for (let k = 0; k <= beats.length; k += 1) {
      const t = activeOf(S);
      if (t?.kind === 'explorer' && D.grains.grains[t.q.grain]?.sql) {
        n += 1;
        const fresh = { ...S, engine: { db: null, writer: null, to: S.now, clock: { t: S.now } } };
        const db = dbOf(fresh, D);
        const spid = db.open({ login: 'check', program: 'check', host: 'check' }).spid;
        const answers = batchesOf(sqlFor(fresh, D, t)).map((b) => db.execute(spid, b.sql, { plan: 'none', line: b.line }));
        const results = answers.flatMap((a) => a.results ?? []);
        const errors = answers.flatMap((a) => (a.messages ?? []).filter((/** @type {any} */ m) => m.kind === 'error').map((/** @type {any} */ m) => m.text));
        const A = answer(worldOf(S, D), D, t.q, S.now);
        const page = results[0]?.rows.map((/** @type {any[]} */ r) => String(r[0])) ?? [];
        const want = A.rows.map((/** @type {any} */ r) => String(r.key));
        const matched = Number(results[results.length - 1]?.rows[0]?.[0]);
        if (errors.length) found.push(`${id} ${k} (${t.q.grain}): ${errors[0]}`);
        else if (matched !== A.matched) found.push(`${id} ${k} (${t.q.grain}): the database counts ${matched}, the explorer ${A.matched}`);
        else if (page.slice(0, want.length).join() !== want.join()) found.push(`${id} ${k} (${t.q.grain}): the page differs from row ${page.findIndex((x, i) => x !== want[i]) + 1}`);
      }
      if (k < beats.length) for (const a of beats[k].do) S = act(S, a, D);
    }
  }
  report(`Open as SQL answers what the explorer shows at all ${n} explorer steps`, found);
}

// ------------------------------------------------------------------ every step that builds or updates a circuit shows what it did to the SEJ
if (on('sej')) {
  const { applySejEdits } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/from-sej.js')).href);
  const { stripOfWorld, stripHtmlOf } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/sej-strip.js')).href);
  const { worldAt, stripAt } = await import('../js/scene.js');
  const { paintOf } = await import(pathToFileURL(path.join(ROOT, 'designs/coding-agent/js/syntax.js')).href);
  const found = [];
  let edited = 0;
  for (const [id, scene] of Object.entries(D.scenes)) {
    // The starting sources are the capabilities as circuit maintenance keeps them: their inputs, and each call with its provider, a pinned model where the fixture pins one.
    for (const [key, src] of Object.entries(scene.sejWorld ?? {})) {
      const c = D.circuits[key], pins = D.fixture.pins[key] ?? {};
      if (!c) { found.push(`${id}: ${key} is no circuit circuit maintenance keeps`); continue; }
      const want = { given: c.given.fields.map((/** @type {any} */ f) => f.name), steps: c.operations.map((/** @type {any} */ o) => [o.name, pins[o.name]?.model ?? o.provider]) };
      const got = { given: /** @type {any} */ (src).given.map((/** @type {any} */ f) => f.name), steps: /** @type {any} */ (src).steps.map((/** @type {any} */ s) => [s.name, s.provider]) };
      if (JSON.stringify(want) !== JSON.stringify(got)) found.push(`${id}: ${key}'s source is not its circuit with the fixture's pins`);
    }
    let w = scene.sejWorld ?? {};
    for (const [k, b] of beatsOf(scene).entries()) {
      const builds = b.do.some((/** @type {any} */ a) => D.commands.builds.some((/** @type {string} */ t) => String(a.choose ?? a.click ?? '').startsWith(t)));
      const edits = b.sej ?? [];
      if (builds && !edits.length) found.push(`${id}#${b.id}: builds or updates a circuit but carries no edits`);
      const w0 = w;
      try { w = applySejEdits(w, edits); } catch (e) { found.push(`${id}#${b.id}: its edits don't apply: ${/** @type {Error} */ (e).message}`); continue; }
      const html = stripAt(D, scene, k);
      if (!edits.length) { if (html) found.push(`${id}#${b.id}: changes nothing but draws a strip`); continue; }
      edited += 1;
      const items = stripOfWorld(w0, w, { D: D.cm });
      if (!items.length) found.push(`${id}#${b.id}: carries edits that change nothing`);
      if (edits.some((/** @type {any} */ e) => w[e.source]?.feature) && !html.includes('data-t="strip-spec"')) found.push(`${id}#${b.id}: changes a capability that carries its spec, and the strip shows no spec line`);
      for (const it of items) if (!html.includes(stripHtmlOf(it, { D: D.cm, W: D.cm.strip, paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D, l, t) }))) found.push(`${id}#${b.id}: the strip under its work is not the shared strip of ${it.cap}`);
      // A binding chosen on the screen is the binding the edit makes.
      for (const a of b.do) for (const e of edits) if (e.bind && String(a.choose ?? '') === `nr:bind:${e.bind.step}` && a.value !== e.bind.provider) found.push(`${id}#${b.id}: chooses ${a.value} but binds ${e.bind.provider}`);
    }
  }
  report(`every beat that builds or updates a circuit carries its edits to the SEJ, ${edited} of them, each applying and showing circuit maintenance's shared strip under its work`, found);
}

// ------------------------------------------------------------------ every fixture run is resolved through a kernel, on synthetic values
if (on('fixtures')) {
  const { worldAt } = await import('../js/scene.js');
  const { featureFindingsOf } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/feature.js')).href);
  const { view } = await import('../js/app.js');
  const kernels = new Set(D.cm.kernels.kernels.map((/** @type {any} */ k) => k.id));
  const found = [];
  let runs = 0, calls = 0;
  for (const [id, scene] of Object.entries(D.scenes)) {
    const beats = beatsOf(scene);
    let S = replay(D, scene, 0);
    for (const b of beats) {
      for (const a of b.do) S = act(S, a, D, view(S, D));
      // Every fixture run drawn names its kernel, every call it makes the kernel that resolved it, and says its values are synthetic.
      const html = view(S, D);
      for (const m of html.matchAll(/<section class="fx-run"[^>]*data-fixture="([^"]*)"[\s\S]*?<\/section>/g)) {
        runs += 1;
        const k = m[0].match(/class="fx-kernel fx-run-kernel" data-kernel="([^"]*)"/)?.[1];
        if (!k || !kernels.has(k)) found.push(`${id}#${b.id}: the fixture run ${m[1]} names no kernel the host keeps`);
        for (const li of m[0].split('<li class="fx-step"').slice(1).filter((x) => x.includes('class="fx-call"'))) {
          calls += 1;
          const r = li.match(/class="fx-kernel" data-kernel="([^"]*)"/)?.[1];
          if (!r || !kernels.has(r)) found.push(`${id}#${b.id}: a call of ${m[1]} (${li.match(/<b>([^<]*)<\/b>/)?.[1]}) names no kernel that resolved it`);
        }
        if (!html.includes('data-t="nr:synthetic"')) found.push(`${id}#${b.id}: the fixture run ${m[1]} doesn't say its values are synthetic`);
        // A fixture is a real execution through a kernel: it holds only at the declared outcome it expects, and no refusal or catch passes.
        if (!/data-holds="true"/.test(m[0].slice(0, 300))) found.push(`${id}#${b.id}: the fixture run ${m[1]} does not end at the declared outcome it expects`);
      }
    }
    // No scene ends with a classified (pii, phi) input reaching a model step unredacted.
    for (const [k, src] of Object.entries(worldAt(scene, beats.length))) for (const f of /** @type {any} */ (src).feature ? featureFindingsOf(/** @type {any} */ (src).feature, src).filter((/** @type {any} */ x) => x.rule === 'classified-to-model') : []) found.push(`${id} ends with ${k}'s ${f.vars.field} reaching ${f.vars.step} unredacted`);
  }
  if (!runs) found.push('no scene draws a fixture run');
  report(`every fixture run the scenes draw (${runs}, ${calls} calls) names the kernel that resolved it and each call's resolution, ends at the declared outcome it expects, on synthetic values, and no scene ends with a classified input reaching a model unredacted`, found);
}

// ------------------------------------------------------------------ the repair agent's dock
if (on('dock')) {
  const { repairWorldOf } = await import('../js/dock.js');
  const { repairOf, proveRepair } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/repair.js')).href);
  const { featureFindingsOf } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/feature.js')).href);
  const { rid, patternOf, stableOf } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/dock.js')).href);
  const { repairPlanOf } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/repair.js')).href);
  const { paintOf } = await import(pathToFileURL(path.join(ROOT, 'designs/coding-agent/js/syntax.js')).href);
  const { SWEEP } = await import('./words.mjs');
  const { initial, step } = await import('../js/app.js');
  const found = [];
  let rows = 0, proofs = 0, patterns = 0, views = 0;
  const unesc = (/** @type {string} */ s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  /** Each repair the dock draws for a finding that stands is repairOf's, its proof proveRepair's. @param {any} S @param {string} html @param {string} at */
  const hold = (S, html, at) => {
    const w = repairWorldOf(S, D);
    for (const m of html.matchAll(/<li class="rp-item[^"]*" data-t="rp:([^"]*)">([\s\S]*?)<\/li>/g)) {
      const id = unesc(m[1]), key = Object.keys(w).find((k) => id.startsWith(`${k}:`));
      const f = key && w[key].feature ? featureFindingsOf(w[key].feature, w[key], { specs: D.features }).find((x) => rid(key, x) === id) : null;
      if (!f) continue;
      rows += 1;
      const r = repairOf(f, w[key], { recipes: D.repairs.recipes, world: w });
      if (r.edits.length && !m[2].includes(paintOf(D, 'json', JSON.stringify(r.edits, null, 2)))) found.push(`${at}: the repair drawn for ${id} is not repairOf's`);
      const p = m[2].match(/data-proof="(\d+):(\d+):(\d+)"/);
      if (r.edits.length) { proofs += 1; const q = proveRepair(w, key, r.edits, { specs: D.features }); if (!p || `${p[1]}:${p[2]}:${p[3]}` !== `${q.cleared.length}:${q.raised.length}:${q.fixtures.changed.length}`) found.push(`${at}: the proof drawn for ${id} is not proveRepair's`); }
    }
  };
  for (const [id, scene] of Object.entries(D.scenes)) {
    let S = replay(D, scene, 0);
    for (const b of beatsOf(scene)) {
      for (const a of b.do) {
        const html = view(S, D), rule = String(a.click ?? '').match(/^rp-(?:auto|pilot):(.*)$/)?.[1];
        hold(S, html, `${id}#${b.id}`);
        const was = repairWorldOf(S, D);
        S = act(S, a, D, html);
        if (!rule) continue;
        // Every repair approved as a pattern holds: each one applied clears its finding, and none whose proof fails is applied.
        const o = { recipes: D.repairs.recipes, specs: D.features, learned: D.repairs.learned ?? [], stable: D.repairs.stable, drafts: D.cm.repair.drafts, noStep: D.cm.repair.noStep, state: {} };
        const plan = repairPlanOf(was, o), its = patternOf(was, plan, rule, { ...o, plan }), now = repairWorldOf(S, D);
        if (a.click.startsWith('rp-pilot') && !stableOf(plan, rule, o)) found.push(`${id}#${b.id}: autopilot on ${rule}, which isn't stable`);
        for (const x of its) {
          patterns += 1;
          const left = featureFindingsOf(now[x.key].feature, now[x.key], { specs: D.features }).some((f) => rid(x.key, f) === x.id);
          if (x.holds && left) found.push(`${id}#${b.id}: ${x.id} was approved with the pattern and its finding still stands`);
          if (!x.holds && !left) found.push(`${id}#${b.id}: ${x.id}'s proof fails and it was applied with the pattern`);
        }
      }
    }
  }
  // The dock is a declared panel, reached from the top bar and drawn on every view.
  if (!D.look.panels.some((/** @type {any} */ p) => p.selector === '.ag-dock')) found.push('data/look.json panels declares no .ag-dock');
  for (const [name, cmds] of SWEEP) {
    const S = [...cmds, { repair: { open: true } }].reduce((s, c) => step(s, c, D), initial(D)), html = view(S, D);
    views += 1;
    if (!html.includes('data-t="top:agent"')) found.push(`${name}: no Agent button in the top bar`);
    if (!/<aside class="ag-dock/.test(html)) found.push(`${name}: the dock isn't drawn when open`);
    hold(S, html, name);
  }
  report(`the repair agent's dock: ${rows} repairs drawn are repairOf's and ${proofs} proofs proveRepair's, all ${patterns} repairs approved as a pattern hold, and it is a declared panel drawn on all ${views} views`, found);
}

// ------------------------------------------------------------------ the T-SQL engine
if (on('engine')) {
  const r = spawnSync(process.execPath, [path.join(DESIGN, 'scripts/sql-check.mjs')], { encoding: 'utf8' });
  report('the T-SQL engine answers every vector (scripts/sql-check.mjs)', r.status === 0 ? [] : (r.stdout + r.stderr).split('\n').filter((l) => l.startsWith('✗') || /Error/.test(l)));
}

// The plans written for sfx-platform follow this design: their maps, sections, facts, needs tables and references (docs/integration/README.md).
if (!integrationHolds()) failed++;
console.log(failed ? `\n${failed} check${failed > 1 ? 's' : ''} failed` : '\nevery check holds');
process.exit(failed ? 1 : 0);
