// @ts-check
/**
 * A scene's narration measured as it is heard: every step's line held to the speech rules of the repository's production policy (data/voice.json
 * names it: src/policy/video-production.json speech), by the producer's own measure (scripts/video/speech.mjs), so a recording's narration
 * and a film's are held to one language structure. A written form data/voice.json says another way is measured as it is said. scripts/check.mjs
 * fails on any finding; scripts/voice.mjs speaks no line with one.
 *
 *   node designs/circuit-maintenance/scripts/speech.mjs [--only compose,…]   every finding, one a line; exits 1 if there is one
 *   import { findingsOf, said } from './speech.mjs';   findingsOf('compose')   // ['compose 3 lacks · A mark written only for the eye: ":"', …]
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, readJson } from './bundle.mjs';

const V = readJson('data/voice.json');
const rules = JSON.parse(fs.readFileSync(path.join(ROOT, V.policy), 'utf8')).speech.rules;
const { measure } = await import(pathToFileURL(path.join(ROOT, 'scripts/video/speech.mjs')).href);
const escaped = (/** @type {string} */ s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/**
 * A line as the narrator says it: each written form data/voice.json says another way, said that way. Measured, its pauses are left to the voice.
 * @param {string} s @param {{ measured?: boolean }} [o]
 */
export function said(s, o = {}) {
  let t = String(s);
  for (const x of V.says) t = t.replace(new RegExp(`(?<![A-Za-z0-9])${escaped(x.write)}(?![A-Za-z0-9])`, 'g'), o.measured ? x.say.replace(/[,.;:]/g, '') : x.say);
  return t;
}

/** Every step of a scene, in order. @param {string} id */
export const stepsOf = (id) => JSON.parse(fs.readFileSync(path.join(DESIGN, `data/scenes/${id}.json`), 'utf8')).chapters.flatMap((/** @type {any} */ c) => c.beats);

/** A scene's findings, each naming its step. @param {string} id @returns {string[]} */
export const findingsOf = (id) => measure(stepsOf(id), rules, (/** @type {string} */ s) => said(s, { measured: true })).map((/** @type {any} */ f) => `${id} ${f.k + 1} ${f.id} · ${f.finding}`);

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--only');
  const only = at >= 0 ? args[at + 1].split(',') : readJson('data/story.json').scenes;
  let n = 0;
  for (const id of only) {
    const found = findingsOf(id);
    n += found.length;
    console.log(`${id}: ${found.length ? `${found.length} findings on ${new Set(found.map((f) => f.split(' · ')[0])).size} of ${stepsOf(id).length} lines` : `all ${stepsOf(id).length} lines read as speech`}`);
    for (const f of found) console.log(`  ${f}`);
  }
  process.exit(n ? 1 : 0);
}
