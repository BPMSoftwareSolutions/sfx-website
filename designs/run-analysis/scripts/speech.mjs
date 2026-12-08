// @ts-check
/**
 * A scene's narration measured as it is heard: every step's line held to the speech rules of the repository's production policy (data/voice.json
 * names it: src/policy/video-production.json speech), by the producer's own measure (scripts/video/speech.mjs), so this design's narration and
 * every film's are held to one language structure. A written form the policy's says lists (an acronym, letter by letter) is measured as said.
 * scripts/check.mjs fails on any finding.
 *
 *   node designs/run-analysis/scripts/speech.mjs [--only invisible,…]   every finding, one a line; exits 1 if there is one
 *   import { findingsOf } from './speech.mjs';   findingsOf('invisible')   // ['invisible 3 ask · A mark written only for the eye: ":"', …]
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, readJson } from './bundle.mjs';

const V = readJson('data/voice.json');
const rules = JSON.parse(fs.readFileSync(path.join(ROOT, V.policy), 'utf8')).speech.rules;
const producer = await import(pathToFileURL(path.join(ROOT, 'scripts/video/speech.mjs')).href);

/** Every step of a scene, in order, and its about as the line before the first. @param {string} id */
export const stepsOf = (id) => { const s = JSON.parse(fs.readFileSync(path.join(DESIGN, `data/scenes/${id}.json`), 'utf8')); return s.chapters.flatMap((/** @type {any} */ c) => c.beats); };

/** A scene's findings, each naming its step. @param {string} id @returns {string[]} */
export const findingsOf = (id) => producer.measure(stepsOf(id), rules, (/** @type {string} */ s) => producer.said(s, { measured: true })).map((/** @type {any} */ f) => `${id} ${f.k + 1} ${f.id} · ${f.finding}`);

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--only');
  const only = at >= 0 ? args[at + 1].split(',') : fs.readdirSync(path.join(DESIGN, 'data/scenes')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  let n = 0;
  for (const id of only) {
    const found = findingsOf(id);
    n += found.length;
    console.log(`${id}: ${found.length ? `${found.length} findings on ${new Set(found.map((f) => f.split(' · ')[0])).size} of ${stepsOf(id).length} lines` : `all ${stepsOf(id).length} lines read as speech`}`);
    for (const f of found) console.log(`  ${f}`);
  }
  process.exit(n ? 1 : 0);
}
