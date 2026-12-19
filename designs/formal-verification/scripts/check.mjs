// @ts-check
/**
 * Formal verification's checks, in seconds. The bundle holds every document to its contract (every SEJ source to circuit maintenance's,
 * every taken file to the take's digests); then this holds what the design promises:
 *
 *   - every glyph the data names is one of the app's sprite;
 *   - every scene: replayed as the player plays it, each part a beat names is on the screen at that beat (reached the way a person reaches
 *     it), and every part the screen draws for pressing does something when pressed; the agent's words name only the facts the state has;
 *     its narration is written to be heard (src/policy/video-production.json speech); a tie pressed opens on its drawing, over its ends,
 *     never in a band between panels; it ends complete, at the state it declares (`ends`), with nothing of its capability left open
 *     (no obligation at a counterexample, an assumption, unobserved, stale or never run), on what it saves the person (the way before
 *     beside this way, worked out from its runs, with the records behind it), and a scene that saves nothing fails;
 *   - every need names beats that exist, and what meets a need is named once; every use case plays in a scene;
 *   - nothing the data holds (a capability, a state, an obligation, an outcome, a provider, an act, a disposition, a record or a
 *     glyph) is written in the design's code;
 *   - every box the shell's sheet and this design's sheet give a fixed size holds its words as circuit maintenance's data/fit.json and this
 *     design's say (circuit maintenance's js/fit.js), read from the sheets with no browser;
 *   - the integration plans written for sfx-platform still hold (docs/integration).
 *
 *   node designs/formal-verification/scripts/check.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { bundle, DESIGN, DESIGNS } from './bundle.mjs';
import { beatsOf, begin, apply, initial, targets, typeIn, typedOf, viaOf, shellHtml, factsOf, gainOf } from '../js/view.js';
import * as VF from '../js/verify.js';
import { measure, said } from '../../../scripts/video/speech.mjs';

const ROOT = path.resolve(DESIGNS, '..');
let n = 0;
/** @type {string[]} */
const failed = [];
/** @param {any} cond @param {string} msg */
const ok = (cond, msg) => { if (cond) n++; else failed.push(msg); };
const t0 = Date.now();
const D = bundle();
n++;
const V = VF.contextOf(D);

// ---------------------------------------------------------------- glyphs are data the sprite holds
const { iconSprite } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
const sprite = new Set([...String(iconSprite().value ?? iconSprite()).matchAll(/id="i-([a-z0-9-]+)"/g)].map((m) => m[1]));
const glyphs = new Set();
(function walk(/** @type {any} */ x) { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) return x.forEach(walk); for (const [k, v] of Object.entries(x)) { if (k === 'glyph' && typeof v === 'string') glyphs.add(v); else walk(v); } })({ s: D.surface, c: D.capabilities, d: D.dispositions, a: D.acts, sc: D.scenes, sh: D.shell.places, sb: D.shell.bar });
for (const g of [...glyphs, ...Object.entries(D.glyphs).filter(([k]) => !k.startsWith('$')).map(([, v]) => v)]) ok(sprite.has(g), `no glyph ${g} in the app's sprite`);

// ---------------------------------------------------------------- every scene, replayed as the player plays it
const speech = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/policy/video-production.json'), 'utf8')).speech.rules;
const beatIds = new Set();
const open = new Set([...D.dispositions.failing, D.dispositions.stale]);
for (const [id, scene] of Object.entries(D.scenes)) {
  const beats = beatsOf(scene);
  for (const b of beats) beatIds.add(`${id}#${b.chapter}/${b.id}`);
  const spoken = measure(beats, speech, (x) => said(x, { measured: true }));
  ok(spoken.length === 0, `${id}: narration\n    ${spoken.map((x) => JSON.stringify(x)).join('\n    ')}`);
  let s = initial(D, id);
  for (const [k, b] of beats.entries()) {
    s = begin(D, s, k);
    if (b.agent) {
      const t = s.said.at(-1), facts = factsOf(D, s);
      for (const m of b.agent.says.matchAll(/\{([a-zA-Z]+)\}/g)) ok(facts[m[1]] != null, `${id} ${b.id}: the agent names ${m[1]}, a fact the state doesn't have`);
      ok(!/\{[a-zA-Z]+\}/.test(t.says), `${id} ${b.id}: the agent's words keep a hole: ${t.says}`);
      ok(b.do.some((/** @type {any} */ a) => a.turn), `${id} ${b.id}: an agent's beat takes its turn`);
      for (const e of t.evidence) ok(e.value != null, `${id} ${b.id}: the agent rests on ${e.label}, which holds nothing`);
    }
    for (const a of b.do) {
      const t = a.click ?? a.hover ?? a.type;
      if (!t) continue;
      if (!targets(D, s).has(t)) { const v = viaOf(D, s, t); if (v) s = apply(D, s, v); }
      const html = shellHtml(D, s);
      ok(targets(D, s).has(t) && html.includes(`data-t="${t}"`), `${id} beat ${k + 1} (${b.id}): ${t} is not on the screen`);
      if (!targets(D, s).has(t)) break;
      if (a.click) s = apply(D, s, a.click); else if (a.type) s = typeIn(s, a.type, typedOf(D, s, a));
    }
    // Every element the screen draws for pressing (a button, a chip, a tile, a guide, a cell, a part) does something when pressed: what
    // is displayed is selectable, and pressed shows its data. (The tab already open is the one press allowed to change nothing.)
    for (const m of shellHtml(D, s).matchAll(/<(button|g|div|span|li)\b[^>]*?data-t="([^"]+)"[^>]*>/g)) {
      const t = m[2];
      if (t === 'theme' || t.startsWith('cam:') || t.startsWith('input:') || /class="[^"]*\bseg-b on\b/.test(m[0])) continue;
      let after; try { after = apply(D, s, t); } catch (e) { ok(false, `${id} beat ${k + 1} (${b.id}): ${t} fails when pressed: ${/** @type {any} */ (e).message}`); continue; }
      ok(JSON.stringify({ ...after, at: 0 }) !== JSON.stringify({ ...s, at: 0 }), `${id} beat ${k + 1} (${b.id}): ${t} changes nothing when pressed`);
    }
    // A tie pressed opens on its drawing, over its ends, each end its callout: a verification stands on the circuit, never in a band between panels.
    if (s.tie && s.view === D.surface.views[0].id) {
      const h = shellHtml(D, s), at = h.indexOf('class="fv-canvas"'), drawing = at < 0 ? '' : h.slice(at, h.indexOf('</svg></div>', at));
      const o = drawing.slice(drawing.indexOf('<g class="fv-tieon'));
      ok(drawing.includes('<g class="fv-tieon') && o.split('<rect class="fv-call-end"').length - 1 === o.split('<foreignObject').length - 1 && o.includes('<foreignObject'), `${id} beat ${k + 1} (${b.id}): the tie pressed (${s.tie}) doesn't open on its drawing over its ends`);
    }
  }
  // It ends where it says, complete: nothing of its capability is left open.
  const E = scene.ends ?? {};
  ok(Object.keys(E).length > 0, `${id} declares where it ends`);
  for (const [c, st] of Object.entries(E.st ?? {})) ok(s.st[c] === st, `${id} ends with ${c} at ${s.st[c]}, not ${st}`);
  const cap = V.cap(s.cap), obs = s.derived.includes(s.cap) ? VF.obligationsOf(V, cap, s) : [];
  for (const [o, want] of Object.entries(E.dispositions ?? {})) {
    const ob = obs.find((/** @type {any} */ x) => x.id === o);
    ok(ob && VF.dispositionOf(V, cap, ob, s).id === want, `${id} ends with ${o} at ${ob ? VF.dispositionOf(V, cap, ob, s).id : 'no such obligation'}, not ${want}`);
  }
  for (const ob of obs) { const d = VF.dispositionOf(V, cap, ob, s).id; ok(d !== null && !open.has(d), `${id} ends with ${ob.id} open (${d ?? 'never run'})`); }
  for (const r of E.retained ?? []) ok((s.retained[s.cap] ?? []).some((/** @type {any} */ x) => x.id === r), `${id} ends without ${r} retained`);
  // It ends on what it saves the person, shown with the records behind it: the way before beside this way, and never nothing.
  const g = gainOf(D, s);
  ok(g && g.saved > 0 && g.before > g.here, `${id} saves nothing: ${JSON.stringify(g && { before: g.before, here: g.here })}`);
  ok(s.focus === 'gain' && shellHtml(D, s).includes('class="fv-gain"'), `${id} doesn't end on what it saves, its records beside it`);
}
for (const x of D.needs) for (const b of x.beats) ok(beatIds.has(b), `need ${x.id}: no beat ${b}`);
{
  /** @type {Map<string, string>} */ const met = new Map();
  for (const x of D.needs) for (const c of x.by) { ok(!met.has(c), `${c} meets ${met.get(c)} and ${x.id}`); met.set(c, x.id); }
}
for (const u of D.uses) ok(!!D.scenes[u.scene], `use ${u.id}: no scene ${u.scene}`);
ok(Object.keys(D.scenes).every((id) => D.uses.some((/** @type {any} */ u) => u.scene === id)), 'every scene plays a use case');

// ---------------------------------------------------------------- nothing the data holds is written in code
// The design's code is what sfx-platform takes as its pattern: it names no capability, state, obligation, outcome, provider, act,
// disposition or record as a literal, and no glyph (each glyph is a role in data/glyphs.json). Each is read from the data.
{
  // A method's engine and an obligation's kind are the verifier's own vocabulary, as an operation and a variant are circuit maintenance's:
  // the code names them. An obligation whose id is one of them is named by its kind, never by its id.
  const engines = new Set([...Object.keys(D.surface.methods), ...D.obligations.derive.map((/** @type {any} */ o) => o.kind), ...D.obligations.declared.map((/** @type {any} */ o) => o.kind)]);
  const ids = new Set([
    ...D.capabilities.flatMap((/** @type {any} */ c) => [c.id, ...c.states.map((/** @type {any} */ x) => x.id)]),
    ...D.obligations.declared.map((/** @type {any} */ o) => o.id).filter((/** @type {string} */ o) => !engines.has(o)), ...D.obligations.derive.map((/** @type {any} */ o) => o.id).filter((/** @type {string} */ o) => !engines.has(o)),
    ...D.acts.map((/** @type {any} */ a) => a.id), ...D.dispositions.dispositions.map((/** @type {any} */ x) => x.id),
    ...D.evidence.fulfillment.records.map((/** @type {any} */ r) => r.id), ...D.providers.providers.map((/** @type {any} */ p) => p.id),
    ...Object.values(D.docs).flatMap((/** @type {any} */ x) => (x?.outcomes ?? []).map((/** @type {any} */ o) => o.id)),
  ]);
  /** @type {string[]} */ const found = [];
  for (const f of ['js/view.js', 'js/verify.js', 'js/mount.js', 'js/camera.js', 'js/review.js', 'js/reader.js', 'scripts/bundle.mjs', 'scripts/take.mjs']) {
    if (!fs.existsSync(path.join(DESIGN, f))) continue;
    fs.readFileSync(path.join(DESIGN, f), 'utf8').split('\n').forEach((l, i) => {
      if (/^\s*(\/\/|\*)/.test(l)) return;
      for (const m of l.matchAll(/'([^'\\]{2,80})'|"([^"\\]{2,80})"/g)) { const v = m[1] ?? m[2]; if (ids.has(v)) found.push(`${f}:${i + 1} names ${v}, which the data holds`); }
    });
  }
  const { glyphCheck } = await import(pathToFileURL(path.join(DESIGNS, 'circuit-maintenance/scripts/glyph-check.mjs')).href);
  found.push(...await glyphCheck(DESIGN));
  ok(found.length === 0, `nothing the data holds is written in the design's code:\n  ${found.join('\n  ')}`);
}

// ---------------------------------------------------------------- words stay inside what holds them, by contract
{
  const { fitFindings } = await import(pathToFileURL(path.join(DESIGNS, 'circuit-maintenance/js/fit.js')).href);
  const shared = JSON.parse(fs.readFileSync(path.join(DESIGNS, 'circuit-maintenance/data/fit.json'), 'utf8')), own = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/fit.json'), 'utf8'));
  const sheets = ['circuit-maintenance/styles/circuit.css', 'formal-verification/styles/formal-verification.css'].map((p) => ({ name: p, text: fs.readFileSync(path.join(DESIGNS, p), 'utf8') }));
  const variables = [...Object.values(JSON.parse(fs.readFileSync(path.join(DESIGNS, 'circuit-maintenance/data/look.json'), 'utf8')).panels).flat(), ...D.look.panels].map((/** @type {any} */ p) => p.variable);
  const found = fitFindings(sheets, { modes: shared.modes, boxes: [...shared.boxes, ...own.boxes] }, { variables });
  ok(found.length === 0, `every box holds its words as data/fit.json says:\n  ${found.join('\n  ')}`);
}

// ---------------------------------------------------------------- the integration plans hold
const coverage = path.join(ROOT, 'docs/integration/scripts/coverage.mjs');
if (fs.existsSync(coverage)) { const { integrationHolds } = await import(pathToFileURL(coverage).href); ok(integrationHolds(), 'the integration plans written for sfx-platform hold (node docs/integration/scripts/coverage.mjs)'); }

if (failed.length) { console.error(`${failed.length} checks fail:\n- ${failed.join('\n- ')}`); process.exit(1); }
console.log(`${n} checks hold (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
