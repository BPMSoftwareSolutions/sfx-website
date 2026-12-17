// @ts-check
/**
 * Every check this design holds, in seconds, with no browser and nothing read from the estate: the data holds its contracts (the bundle
 * throws on the first that fails); every reference resolves (screens, places, angles, needs, beats, glyphs); the use cases are diverse (no
 * two share both where they start and what they turn out to be); each scene's words are written to be heard (src/policy/video-production.json
 * speech); and each scene, replayed beat by beat as the player plays it, presses only what the screen draws and ends complete: its cause
 * established from enough places, every fix made, every fix checked from enough places, the symptom's among them, and the investigation closed.
 *
 *   node designs/troubleshooting/scripts/check.mjs
 */
import assert from 'node:assert/strict';
import { iconNames } from '../../../src/views/workbench/icons.js';
import { measure, said } from '../../../scripts/video/speech.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { bundle, DESIGN } from './bundle.mjs';
import { apply, beatsOf, checkedFrom, complete, initial, invOf, seek, statusOf, targets, typeIn } from '../js/view.js';
import { holdIntegration, integrationHolds } from '../../../docs/integration/scripts/coverage.mjs';
import { glyphCheck } from '../../circuit-maintenance/scripts/glyph-check.mjs';

const D = bundle();
const glyphs = new Set(iconNames);
const speech = JSON.parse(fs.readFileSync(path.resolve(DESIGN, '../../src/policy/video-production.json'), 'utf8')).speech.rules;
const places = new Set(D.shell.places.map((/** @type {any} */ p) => p.id));
let n = 0;
const ok = (/** @type {boolean} */ c, /** @type {string} */ m) => { assert(c, m); n++; };

for (const p of D.shell.places) ok(glyphs.has(p.glyph), `place ${p.id} wears ${p.glyph}, which the app has no glyph for`);
for (const x of D.surface.shell.sections.workspace) ok(glyphs.has(x.glyph), `section ${x.id}: no glyph ${x.glyph}`);
for (const r of D.surface.review.rules) ok(glyphs.has(r.glyph), `review rule: no glyph ${r.glyph}`);
for (const k of ['statuses', 'bears', 'who']) for (const v of Object.values(D.surface.dock[k])) ok(glyphs.has(/** @type {any} */ (v).glyph), `dock ${k}: no glyph`);

// The screens: each on a place of the shell; a held page's beat resolved by the bundle.
for (const s of Object.values(D.screens)) ok(places.has(s.place), `screen ${s.id} stands on ${s.place}, which the shell has no place for`);

// The use cases: diverse, each starting on a place it's checked from, each with a scene played there.
const seen = new Set();
for (const u of D.uses) {
  ok(u.entry.place === 'dock' || places.has(u.entry.place), `${u.id} starts on ${u.entry.place}`);
  for (const a of u.angles) ok(places.has(a), `${u.id} names ${a}`);
  const key = `${u.entry.place}|${u.fault}`;
  ok(!seen.has(key), `${u.id} starts where another starts and turns out the same: ${key}`);
  seen.add(key);
  if (u.scene) ok(D.scenes[u.scene]?.use === u.id, `${u.id} names scene ${u.scene}, which doesn't play it`);
}
ok(new Set(D.uses.map((/** @type {any} */ u) => u.entry.place)).size >= 5, 'the use cases start on fewer than five places');
ok(new Set(D.uses.map((/** @type {any} */ u) => u.fix)).size >= 6, 'the use cases end fewer than six ways');

// The needs: each beat they cite is a beat of a scene.
for (const x of D.needs) for (const ref of x.beats) {
  const [sc, beat] = ref.split('#');
  ok(!!D.scenes[sc] && beatsOf(D.scenes[sc]).some((/** @type {any} */ b) => b.id === beat), `need ${x.id} cites ${ref}, no such beat`);
}

for (const [id, scene] of Object.entries(D.scenes)) {
  const inv = D.investigations[scene.use];
  ok(!!inv, `${id} plays ${scene.use}, which has no investigation`);
  for (const h of inv.hypotheses) ok(glyphs.has(h.glyph), `${id}: hypothesis ${h.id} wears ${h.glyph}`);
  for (const f of inv.findings) { ok(glyphs.has(f.glyph), `${id}: finding ${f.id} wears ${f.glyph}`); if (f.need) ok(D.needs.some((/** @type {any} */ x) => x.id === f.need), `${id}: finding ${f.id} files ${f.need}, not in needs.json`); }
  for (const r of inv.remedies) if (r.need) ok(D.needs.some((/** @type {any} */ x) => x.id === r.need), `${id}: remedy ${r.id} files ${r.need}`);
  for (const a of [...inv.angles, ...inv.remedies, ...inv.verify]) ok(!!D.screens[a.screen], `${id}: ${a.id} reads ${a.screen}, no such screen`);
  ok(inv.hypotheses.some((/** @type {any} */ h) => h.id === inv.cause), `${id}: the cause is no hypothesis`);
  for (const a of inv.angles) for (const h of Object.keys(a.bears)) ok(inv.hypotheses.some((/** @type {any} */ x) => x.id === h), `${id}: ${a.id} bears on ${h}, no such hypothesis`);
  for (const e of inv.angles.flatMap((/** @type {any} */ a) => a.evidence)) if (e.kind === 'source') ok(e.read.held, `${id}: ${e.read.object}'s kept source doesn't match its digest`);
  if (inv.person) ok(inv.angles.every((/** @type {any} */ a) => a.evidence.every((/** @type {any} */ e) => e.kind !== 'code' || !/[0-9a-f]{8}-[0-9a-f]{4}-/.test(e.text) || e.text.includes(inv.person.id))), `${id}: evidence names a principal other than ${inv.person.key}`);

  // Words to be heard.
  const beats = beatsOf(scene);
  assert.deepEqual(measure(beats, speech, (x) => said(x, { measured: true })), [], `${id}: narration`);
  n++;

  // Replayed as the player plays it: what covers a part is closed first, a part not shown is reached from its place, and then it must be there.
  let s = initial(D, id);
  for (const [k, b] of beats.entries()) {
    for (const a of b.do) {
      const t = a.click ?? a.hover ?? a.type;
      if (!t) continue;
      if (t.startsWith('in:')) { ok(!!D.screens[s.screen].held, `${id} beat ${k + 1} ${b.id}: ${t} on ${s.screen}, which holds no page`); if (a.click) s = apply(D, s, t); else if (a.type) s = typeIn(s, t, a.text); continue; }
      let have = targets(D, s);
      if (!have.has(t) && s.open && have.has('close')) { s = apply(D, s, 'close'); have = targets(D, s); }
      ok(have.has(t), `${id} beat ${k + 1} ${b.id}: ${t} isn't on the screen (${s.screen}); it shows ${[...have].filter((x) => !x.startsWith('place:')).join(', ')}`);
      if (a.click) s = apply(D, s, t);
      else if (a.type) s = typeIn(s, t, a.text);
    }
    // seek lands on the same state the replay reaches.
    const back = seek(D, id, k + 1);
    ok(back.screen === s.screen && back.read.join() === s.read.join(), `${id} beat ${k + 1}: seek and replay disagree`);
  }
  ok(complete(D, s) && s.done, `${id} doesn't end complete`);
  const cause = statusOf(D, inv, s, inv.cause);
  ok(cause.places.length >= D.look.troubleshoot.establishedFrom, `${id}: the cause stands on ${cause.places.length} place(s)`);
  ok(checkedFrom(D, inv, s).includes(D.screens[inv.symptom.screen].place), `${id}: the fix isn't checked where the symptom showed`);
  ok(inv.angles.every((/** @type {any} */ a) => s.read.includes(a.id)), `${id}: an angle is never read`);
  for (const h of inv.hypotheses) if (h.id !== inv.cause) ok(statusOf(D, inv, s, h.id).status !== 'standing', `${id}: ${h.id} is left standing`);
  ok(new Set(inv.angles.map((/** @type {any} */ a) => D.screens[a.screen].place)).size >= 3, `${id}: read from fewer than three places`);
  ok(invOf(D, s) === inv, `${id}`);
}
// The code names no glyph: each is a role of data/glyphs.json, held by circuit maintenance's glyph guard.
{ const found = await glyphCheck(DESIGN); ok(found.length === 0, `every glyph is a role of data/glyphs.json:\n  ${found.join('\n  ')}`); }
console.log(`troubleshooting: ${n} checks hold`);

// The plans written for sfx-platform follow this design: their maps, sections, facts, needs tables and references (docs/integration/README.md).
holdIntegration();
