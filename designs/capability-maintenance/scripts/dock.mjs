// @ts-check
/**
 * The repair agent's dock on the console (docs/sdlc.md, "Every screen has an agent that authors and repairs circuits"): laid out as view data
 * (each circuit document's `dock`, contracts/circuit.draft.schema.json, written by scripts/circuit.mjs) by circuit maintenance's one shared dock (designs/circuit-maintenance/js/dock.js),
 * read by reference and never copied. The world is worldOfCircuits over the circuits the console draws (its two capabilities and the 14 its
 * last run executed), as circuit maintenance keeps them, with their kept feature specs; the recipes, words and kept examples are circuit
 * maintenance's (data/repairs.json, data/surface.json agent.repair and panels.strip). The console has no scene player, so the repair is walked
 * as states of the page's `agent` input, each the dock's own command applied by this design's handler (stepOf) to the state before it:
 *
 *   open      the agent opens its findings on the capability: each repair repairOf writes, each proof proveRepair's
 *   repair    the agent opens the first pattern that proves: its repairs written, each SEJ change before and after (the strip)
 *   approved  the person approves the pattern: its edits join the change set (this design's edit path), what it learned kept
 *   estate    repair across the estate: estateViewOf's rows and pattern cards over every circuit the console draws
 *   pattern   the person approves the pattern across the estate: every repair that holds applied, the plan read again, nothing left open
 *
 *   node designs/capability-maintenance/scripts/dock.mjs            hold the docks data/circuits and the catalogue keep to the walk (scripts/check.mjs runs it)
 *   node designs/capability-maintenance/scripts/dock.mjs --write    lay out the catalogue's dock (data/catalogue/catalogue.json dock): repair across its capabilities
 *   import { worldOf, docOf } from './dock.mjs';                     what scripts/circuit.mjs lays out into each console circuit
 *
 * No estate call, no network, deterministic.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { iconNames } from '../../../src/views/workbench/icons.js';
import { bundle } from '../../circuit-maintenance/scripts/bundle.mjs';
import * as dock from '../../circuit-maintenance/js/dock.js';
import { repairOf, proveRepair, repairPlanOf } from '../../circuit-maintenance/js/repair.js';
import { stripOfSources } from '../../circuit-maintenance/js/sej-strip.js';
import { fill } from '../../circuit-maintenance/js/model.js';
import { compileGrammar } from '../../../src/lib/source-syntax.js';
import { loadLayer } from '../../workspace-layer/scripts/layer.mjs';
import { workspacePageOf } from '../../workspace-layer/scripts/pages.mjs';
import { figuresOf } from '../../workspace-layer/scripts/figures.mjs';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(DESIGN, 'data/circuits'), CATALOGUE = path.join(DESIGN, 'data/catalogue/catalogue.json');
/** Where the world is read, by reference. */
export const FROM = { circuits: 'designs/circuit-maintenance/data/circuits', features: 'designs/circuit-maintenance/data/features', recipes: 'designs/circuit-maintenance/data/repairs.json', words: 'designs/circuit-maintenance/data/surface.json' };
/** The walk, in order: each state the one before it with one of the dock's commands applied. */
export const STATES = ['open', 'repair', 'approved', 'estate', 'pattern'];
/** What the Agent button does in each state: opens the dock when it is closed, closes it otherwise. */
const TOGGLE = { closed: 'agent=open', ...Object.fromEntries(STATES.map((s) => [s, 'agent=closed'])) };
/**
 * JSON in colour: classified by the app's own lexer (src/lib/source-syntax.js) with the JSON profile the coding agent's design drafts under the
 * app's profile contract, read by reference where circuit maintenance names it (data/kinds.json languages), so the dock carries each line's
 * tokens with their roles and the block draws each in the shared palette (wb-ls-syn-<role>). The layer's own code part reads the app's
 * profiles only (src/policy/learning-source.json), which keep no JSON yet: the build adds the drafted one there.
 */
const PROFILES = JSON.parse(fs.readFileSync(path.join(DESIGN, '../circuit-maintenance/data/kinds.json'), 'utf8')).languages;
const JSON_PROFILE = JSON.parse(fs.readFileSync(path.join(DESIGN, '../..', PROFILES.path), 'utf8')).languages.json;
const classify = compileGrammar(JSON_PROFILE.grammar);
/** A JSON text as the dock draws it: each line's tokens, each with its role where it has one, words of no role run together. @param {string} text */
const code = (text) => ({ language: 'json', profile: PROFILES.path, lines: classify(text).map((tokens) => ({ tokens: tokens.reduce((/** @type {any[]} */ out, t) => {
  const role = t.role && t.role !== 'plain' ? t.role : null, last = out[out.length - 1];
  if (!role && last && !last.role) last.text += t.text; else out.push(role ? { text: t.text, role } : { text: t.text });
  return out;
}, []) })) });

/** The console's capabilities and every capability its last run executed: the circuits it draws. */
export function capsOf() {
  const ids = (/** @type {string} */ d) => fs.readdirSync(path.join(DESIGN, d)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
  return { console: ids('data/capabilities'), all: [...ids('data/capabilities'), ...ids('data/estate')] };
}

/** The world, the dock's options and the words, from circuit maintenance's data. */
export function worldOf(/** @type {string[] | undefined} */ ids = undefined, D = bundle()) {
  const caps = capsOf(), keys = ids ?? caps.all;
  const world = dock.worldOfCircuits(Object.fromEntries(keys.map((k) => [k, D.circuits[k]])), { features: Object.fromEntries(keys.map((k) => [k, D.features[k]])), D });
  const specs = Object.fromEntries(Object.entries(world).filter(([, s]) => s.feature).map(([k, s]) => [k, s.feature]));
  const o = { recipes: D.repairs.recipes, specs, learned: D.repairs.learned ?? [], stable: D.repairs.stable, drafts: D.surface.agent.repair.drafts, noStep: D.surface.agent.repair.noStep };
  return { D, caps, world, specs, o, W: D.surface.agent.repair, S: D.surface.panels.strip };
}

/** A glyph held to the app's glyphs. @param {string | undefined} g */
const glyph = (g) => (g && iconNames.includes(g) ? g : 'wand');
/** @param {unknown} v */
const json = (v) => JSON.stringify(v, null, 2);

/**
 * The design's handler for the dock's commands (circuit maintenance's js/agentview.js repairStep, on this design's state): what the person or
 * the agent does, applied to the world and the dock's state. Applying edits is this design's edit path: they join the change set.
 * @param {any} X worldOf's answer @param {{ world: any, R: any, joined: any[] }} T @param {string} cap @param {any} c
 */
export function stepOf(X, T, cap, c) {
  const R = { items: {}, learned: [], auto: {}, done: {}, ...T.R }, o = { ...X.o, learned: [...X.o.learned, ...R.learned], state: R };
  const apply = (/** @type {any} */ world, /** @type {string} */ key, /** @type {any[]} */ edits) => proveRepair(world, key, edits, { specs: X.specs }).world;
  if (c.start) {
    const its = dock.dockViewOf(T.world, cap, o).items.filter((x) => x.finding.rule === c.start && x.repair.edits.length && x.proof?.holds);
    return { ...T, R: { ...R, items: { ...R.items, ...Object.fromEntries(its.map((x) => [x.id, { ...x, state: 'proved' }])) } } };
  }
  if (c.approveRule) {
    let world = T.world; const items = { ...R.items }, learned = [...R.learned], joined = [...T.joined];
    for (const it of Object.values(R.items).filter((/** @type {any} */ x) => x.key === cap && x.finding.rule === c.approveRule && x.state === 'proved')) {
      world = apply(world, it.key, it.repair.edits); items[it.id] = { ...it, state: 'approved' }; joined.push(...it.repair.edits);
      learned.push({ id: `learned-${learned.length + X.o.learned.length + 1}`, rule: it.finding.rule, vars: dock.varsOf(T.world, it, X.o.noStep), edits: it.repair.edits, by: 'person' });
    }
    return { world, R: { ...R, items, learned }, joined };
  }
  if (c.auto) {
    let world = T.world, n = 0; const joined = [...T.joined];
    for (const it of dock.patternOf(T.world, repairPlanOf(T.world, { recipes: X.o.recipes, specs: X.specs }), c.auto, o)) { if (!it.holds) continue; world = apply(world, it.key, it.edits); joined.push(...it.edits); n += 1; }
    return { world, R: { ...R, done: { ...R.done, [c.auto]: (R.done[c.auto] ?? 0) + n } }, joined };
  }
  return T;
}

/** A repair's SEJ changes, before and after, as the strip names them. @param {any} X @param {any} before @param {any} after */
const stripOf = (X, before, after) => stripOfSources(before, after, { D: X.D }).changes.map((/** @type {any} */ ch) => ({
  where: ch.where ? `${X.S[ch.where.word] ?? ch.where.word} ${ch.where.id}` : ch.at,
  ...(ch.before === null ? { beforeWord: X.S.added } : { before: code(json(ch.before)) }),
  ...(ch.after === null ? { afterWord: X.S.removed } : { after: code(json(ch.after)) }),
}));

/** One repair as the dock lists it. @param {any} X @param {any} world @param {any} it @param {{ to?: string, label?: string, strip?: boolean }} a */
function itemOf(X, world, it, a) {
  const W = X.W, d = it.draft, held = it.repair.held && X.D.repairs.held[it.repair.held];
  return {
    id: it.id, rule: it.finding.rule, does: fill(it.repair.recipe?.does ?? '', it.finding.vars),
    ...(it.repair.edits.length ? { edits: code(json(it.repair.edits)) } : {}),
    ...(it.proof ? { proof: { text: fill(W.proof, { cleared: it.proof.cleared, raised: it.proof.raised, fixtures: it.proof.changed.length ? W.fixturesChanged : W.fixturesSame }), holds: it.proof.holds, counts: `${it.proof.cleared}:${it.proof.raised}:${it.proof.changed.length}` } } : {}),
    ...(held && !d ? { held: fill(W.held, { why: held }) } : {}),
    ...(d ? { draft: { note: fill(W.draft, { from: d.cites.length ? fill(W.fromExamples, { n: d.cites.length }) : W.fromData }), words: d.words, cites: d.cites.join(' ') } } : {}),
    ...(it.state === 'approved' ? { done: W.approved } : {}),
    ...(a.to ? { act: { label: a.label, to: a.to } } : {}),
    ...(a.strip ? { strip: stripOf(X, world[it.key], proveRepair(world, it.key, it.repair.edits, { specs: X.specs }).world[it.key]) } : {}),
  };
}

/** The dock on one capability, in one state. @param {any} X @param {any} T @param {string} cap @param {string} state @param {string} rule */
function panelOf(X, T, cap, state, rule) {
  const W = X.W, o = { ...X.o, learned: [...X.o.learned, ...T.R.learned], state: T.R };
  // The world the panel reads its findings in: before the approval, so a repair the person approved stays listed as approved.
  const v = dock.dockViewOf(state === 'approved' ? T.before : T.world, cap, o);
  const next = { open: 'agent=repair', repair: 'agent=approved' }[state];
  const items = v.items.map((it) => {
    const walked = it.finding.rule === rule && it.repair.edits.length && it.proof?.holds;
    const a = walked && state === 'open' && it === v.items.find((x) => x.finding.rule === rule) ? { to: next, label: W.start } : walked && state === 'repair' && !v.groups.length ? { to: next, label: W.approve } : {};
    return itemOf(X, state === 'approved' ? T.before : T.world, it, { ...a, strip: walked && state !== 'open' });
  });
  return {
    title: fill(W.title, { cap }), ask: W.ask,
    groups: state === 'repair' ? v.groups.map((g) => ({ label: fill(W.approveRule, { n: g.n }), to: next })) : [],
    items,
    ...(T.joined.length ? { joined: { label: X.D.surface.agent.repair.submitNote, edits: code(json(T.joined)) } } : {}),
    ...(T.R.learned.length ? { learned: { label: W.learned, text: code(json(T.R.learned)) } } : {}),
    estate: { label: W.estate, to: 'agent=estate' },
    close: 'agent=closed',
  };
}

/** Repair across the estate, in one state. @param {any} X @param {any} T @param {string} state */
function estateOf(X, T, state, back = true) {
  const W = X.W, o = { ...X.o, state: T.R }, v = dock.estateViewOf(T.world, o);
  const rules = Object.fromEntries(X.D.checks.rules.filter((/** @type {any} */ r) => r.test?.spec).map((/** @type {any} */ r) => [r.test.spec, { short: r.short, glyph: glyph(X.D.kinds.kinds[r.kind]?.glyph) }]));
  const chips = X.D.look.agent.checks * 2, total = Object.values(v.done).reduce((/** @type {number} */ a, b) => a + Number(b), 0);
  return {
    title: W.estate,
    counts: fill(W.counts, { caps: v.keys.length, entries: X.D.review.review.figures.entries, done: total, held: v.plan.items.length }),
    note: W.submitNote, heads: W.rows,
    rows: Object.entries(v.plan.byRule).map(([r, b]) => ({ rule: r, found: String(b.found), proved: String(b.proved), auto: String(b.auto), held: String(b.held), done: String(v.done[r] ?? 0) })),
    cards: v.cards.map((/** @type {any} */ c) => ({
      rule: c.rule, short: rules[c.rule]?.short ?? c.rule, glyph: rules[c.rule]?.glyph ?? 'wand',
      card: fill(W.card, { n: c.its.length, caps: c.caps.length }), totals: fill(W.totals, { holds: c.proved, fails: c.its.length - c.proved }), holds: c.proved === c.its.length,
      counts: `${c.its.length}:${c.proved}`,
      caps: c.caps.slice(0, chips), ...(c.caps.length > chips ? { more: fill(W.more, { n: c.caps.length - chips }) } : {}),
      sample: fill(W.sample, { cap: c.sample.key }), strip: stripOf(X, c.sample.before, c.sample.after),
      ...(c.proved && state === 'estate' ? { act: { label: fill(W.autoAll, { n: c.proved }), to: 'agent=pattern' } } : {}),
    })),
    ...(back ? { back: { label: W.panel, to: 'agent=open' } } : {}),
    close: 'agent=closed',
  };
}

/** The walk on one capability: each state with the command that made it. @param {any} X @param {string} cap */
export function walkOf(X, cap) {
  const o = { ...X.o, state: {} };
  // The pattern walked: the first rule on this capability whose repairs the engine writes and proves.
  const rule = dock.dockViewOf(X.world, cap, o).items.find((x) => x.repair.edits.length && x.proof?.holds)?.finding.rule ?? null;
  const T0 = { world: X.world, R: { items: {}, learned: [], auto: {}, done: {} }, joined: [] };
  const T1 = rule ? stepOf(X, T0, cap, { start: rule }) : T0;
  const T2 = rule ? { ...stepOf(X, T1, cap, { approveRule: rule }), before: X.world } : { ...T1, before: X.world };
  // Across the estate: the first pattern whose repairs prove, approved as one.
  const est = dock.estateViewOf(X.world, o).cards.find((/** @type {any} */ c) => c.proved)?.rule ?? null;
  const T4 = est ? stepOf(X, T0, cap, { auto: est }) : T0;
  return { rule, estate: est, T: { open: T0, repair: T1, approved: T2, estate: T0, pattern: T4 } };
}

/** One console capability's dock document. @param {any} X @param {string} cap */
export function docOf(X, cap) {
  const w = walkOf(X, cap);
  const digest = crypto.createHash('sha256').update(JSON.stringify(X.world)).digest('hex');
  return {
    capability: cap,
    world: { ...FROM, capabilities: X.caps.all, digest: `sha256:${digest}` },
    walks: { capability: w.rule, estate: w.estate },
    agent: { label: X.W.open, about: X.W.ask, found: String(dock.dockViewOf(X.world, cap, { ...X.o, state: {} }).items.length) },
    toggle: TOGGLE,
    words: { title: X.S.title, before: X.S.before, after: X.S.after },
    states: Object.fromEntries(STATES.map((s) => [s, s === 'estate' || s === 'pattern' ? { estate: estateOf(X, w.T[s], s) } : { panel: panelOf(X, w.T[s], cap, s, w.rule) }])),
  };
}

/** The catalogue's capabilities whose circuits circuit maintenance keeps: the world the catalogue's dock repairs across. @param {any} D */
export const catalogueIdsOf = (D) => Object.keys(JSON.parse(fs.readFileSync(CATALOGUE, 'utf8')).rows).filter((k) => D.circuits[k]).sort();
/** What the Agent button does on the catalogue, which opens on the estate: it has no capability open. */
const CATALOGUE_TOGGLE = { closed: 'agent=estate', estate: 'agent=closed', pattern: 'agent=closed' };

/** The catalogue's dock: repair across the estate, and the pattern that proves approved as one. @param {any} X a world of the catalogue's capabilities */
export function catalogueDockOf(X) {
  const keys = Object.keys(X.world), T0 = { world: X.world, R: { items: {}, learned: [], auto: {}, done: {} }, joined: [] };
  const v = dock.estateViewOf(X.world, { ...X.o, state: {} }), est = v.cards.find((/** @type {any} */ c) => c.proved)?.rule ?? null;
  const T = est ? stepOf(X, T0, '', { auto: est }) : T0;
  return {
    world: { ...FROM, capabilities: keys, digest: `sha256:${crypto.createHash('sha256').update(JSON.stringify(X.world)).digest('hex')}` },
    walks: { capability: null, estate: est },
    agent: { label: X.W.open, about: X.W.ask, found: String(v.plan.items.length) },
    toggle: CATALOGUE_TOGGLE,
    words: { title: X.S.title, before: X.S.before, after: X.S.after },
    states: { estate: { estate: estateOf(X, T0, 'estate', false) }, pattern: { estate: estateOf(X, T, 'pattern', false) } },
  };
}

/**
 * The dock's checks, from data: each repair drawn is repairOf's and each proof proveRepair's, on the world as it stood; every repair approved as
 * a pattern holds; what is written is what the walk lays out. Prints one line, answers the count found. @param {any} [X]
 */
export function dockHolds(X = worldOf()) {
  const found = [];
  let repairs = 0, proofs = 0, approved = 0;
  for (const cap of X.caps.console) {
    const kept = JSON.parse(fs.readFileSync(path.join(OUT, `${cap}.json`), 'utf8')).dock, src = X.world[cap];
    if (JSON.stringify(kept) !== JSON.stringify(docOf(X, cap))) found.push(`${cap}: its dock is not what the walk lays out; run scripts/circuit.mjs`);
    const findings = new Map((dock.dockViewOf(X.world, cap, { ...X.o, state: {} }).items).map((x) => [x.id, x.finding]));
    for (const it of kept.states.open.panel.items) {
      const f = findings.get(it.id);
      if (!f) { found.push(`${cap}: ${it.id} is drawn but nothing finds it`); continue; }
      const r = repairOf(f, src, { recipes: X.o.recipes, world: X.world });
      if (JSON.stringify(it.edits ?? null) !== JSON.stringify(r.edits.length ? code(json(r.edits)) : null)) found.push(`${cap}: ${it.id}'s repair is not repairOf's`); else repairs += 1;
      if (r.edits.length) { const p = proveRepair(X.world, cap, r.edits, { specs: X.specs }); if (it.proof?.counts !== `${p.cleared.length}:${p.raised.length}:${p.fixtures.changed.length}` || it.proof?.holds !== p.holds) found.push(`${cap}: ${it.id}'s proof is not proveRepair's`); else proofs += 1; }
    }
    // Every repair approved, on the capability or as a pattern across the estate, holds.
    const w = walkOf(X, cap);
    for (const it of Object.values(w.T.approved.R.items ?? {})) { approved += 1; if (!proveRepair(X.world, cap, /** @type {any} */ (it).repair.edits, { specs: X.specs }).holds) found.push(`${cap}: ${/** @type {any} */ (it).id} was approved and its proof fails`); }
    if (w.estate) for (const it of dock.patternOf(X.world, repairPlanOf(X.world, { recipes: X.o.recipes, specs: X.specs }), w.estate, { ...X.o, state: {} }).filter((x) => x.holds)) { approved += 1; if (!proveRepair(X.world, it.key, it.edits, { specs: X.specs }).holds) found.push(`${it.id} was approved in the pattern and its proof fails`); }
    // The walk ends with nothing open: the pattern approved on the capability leaves none of its repairs waiting, and the estate's none that holds.
    if (w.rule && kept.states.approved.panel.items.some((/** @type {any} */ x) => x.rule === w.rule && !x.done)) found.push(`${cap}: the approved walk leaves a ${w.rule} repair open`);
    if (w.estate && kept.states.pattern.estate.cards.some((/** @type {any} */ c) => c.rule === w.estate && c.act)) found.push(`${cap}: the pattern walk leaves ${w.estate} to approve`);
  }
  // The catalogue's: what it keeps is what the walk lays out over its world, and every repair the pattern approves holds.
  const C = worldOf(catalogueIdsOf(X.D), X.D), kept = JSON.parse(fs.readFileSync(CATALOGUE, 'utf8')).dock;
  if (JSON.stringify(kept) !== JSON.stringify(catalogueDockOf(C))) found.push('the catalogue: its dock is not what the walk lays out; run scripts/dock.mjs --write');
  if (kept?.walks.estate) for (const it of dock.patternOf(C.world, repairPlanOf(C.world, { recipes: C.o.recipes, specs: C.specs }), kept.walks.estate, { ...C.o, state: {} }).filter((x) => x.holds)) { approved += 1; if (!proveRepair(C.world, it.key, it.edits, { specs: C.specs }).holds) found.push(`the catalogue: ${it.id} was approved in the pattern and its proof fails`); }
  if (kept?.walks.estate && kept.states.pattern.estate.cards.some((/** @type {any} */ c) => c.rule === kept.walks.estate && c.act)) found.push(`the catalogue: the pattern walk leaves ${kept.walks.estate} to approve`);
  for (const f of found) console.log(`dock: ${f}`);
  console.log(`dock: ${found.length ? `${found.length} found` : `${repairs} repairs drawn, each repairOf's; ${proofs} proofs, each proveRepair's; ${approved} approved repairs, each holding; nothing left open`}`);
  return found.length;
}

/**
 * The dock on every view, from data: the console workspace declares it a resizable panel (its panels block, the shared splitter's contract), every
 * view of every capability draws the Agent button, and every state of the agent input draws the dock on every view. Prints one line, answers
 * the count found.
 */
export function dockDrawn() {
  const L = loadLayer(DESIGN), F = figuresOf(), found = [], ws = L.workspaces.capability;
  const panel = ws.blocks.find((/** @type {any} */ b) => b.block === 'panels')?.panels.find((/** @type {any} */ p) => p.id === 'agent');
  if (!panel || panel.selector !== '.ag-dock') found.push('the console declares no agent panel on .ag-dock');
  const looks = ws.inputs.look.options.map((/** @type {any} */ o) => o.id), states = ws.inputs.agent.options.map((/** @type {any} */ o) => o.id);
  let pages = 0;
  for (const cap of capsOf().console) for (const look of looks) for (const agent of states) {
    if (agent !== 'open' && agent !== 'closed' && look !== 'wide') continue;
    const html = workspacePageOf(L, 'capability', { figures: F, inputs: { cap, look, agent } }).html; pages += 1;
    if (!/<a class="cm-tool" href="[^"]*agent=(open|closed)"/.test(html)) found.push(`${cap} ${look} ${agent}: no Agent button`);
    if ((agent === 'closed') === /class="ag-dock /.test(html)) found.push(`${cap} ${look} ${agent}: the dock is ${agent === 'closed' ? 'drawn closed' : 'not drawn'}`);
  }
  const cw = L.workspaces.catalogue;
  if (!cw.blocks.find((/** @type {any} */ b) => b.block === 'panels')?.panels.some((/** @type {any} */ p) => p.id === 'agent' && p.selector === '.ag-dock')) found.push('the catalogue declares no agent panel on .ag-dock');
  for (const agent of cw.inputs.agent.options.map((/** @type {any} */ o) => o.id)) {
    const html = workspacePageOf(L, 'catalogue', { figures: F, inputs: { agent } }).html; pages += 1;
    if (!/<a class="cm-tool" href="[^"]*agent=(estate|closed)"/.test(html)) found.push(`the catalogue ${agent}: no Agent button`);
    if ((agent === 'closed') === /class="ag-dock /.test(html)) found.push(`the catalogue ${agent}: the dock is ${agent === 'closed' ? 'drawn closed' : 'not drawn'}`);
  }
  for (const f of found) console.log(`dock: ${f}`);
  console.log(`dock: ${found.length ? `${found.length} found` : `the agent panel declared and resizable; the Agent button and the dock on ${pages} pages: the catalogue and every view of the console, at every step of the walk`}`);
  return found.length;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  if (process.argv.includes('--write')) {
    // The catalogue's dock, kept beside the rows scripts/capture.mjs reads (which keeps it when it reads them again).
    const D = bundle(), cat = JSON.parse(fs.readFileSync(CATALOGUE, 'utf8'));
    fs.writeFileSync(CATALOGUE, `${JSON.stringify({ ...cat, dock: catalogueDockOf(worldOf(catalogueIdsOf(D), D)) })}\n`);
    console.log('data/catalogue/catalogue.json dock');
  } else process.exit(dockHolds() + dockDrawn() ? 1 : 0);
}
