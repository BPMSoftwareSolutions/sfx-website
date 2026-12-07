// @ts-check
/**
 * A scene's narration measured as it is heard: every step's line held to data/speech.json, the language structure narration keeps (whole
 * sentences, nothing written for the eye, no ids read out, contractions, a breath's worth of commas, no clipped runs). A written form
 * data/voice.json says another way is measured as it is said. scripts/check.mjs fails on any finding; scripts/voice.mjs speaks no line with one.
 *
 *   node designs/circuit-maintenance/scripts/speech.mjs [--only compose,…]   every finding, one a line; exits 1 if there is one
 *   import { findingsOf, said } from './speech.mjs';   findingsOf('compose')   // ['compose 3 lacks · A mark written only for the eye: ":"', …]
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, readJson } from './bundle.mjs';

const S = readJson('data/speech.json');
const V = readJson('data/voice.json');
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

const sentencesOf = (/** @type {string} */ t) => t.split(/(?<=[.?!])\s+/).filter((x) => x.trim());
const wordsOf = (/** @type {string} */ t) => t.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w));
const bare = (/** @type {string} */ w) => w.toLowerCase().replace(/[^a-z0-9']/g, '');

/** What one rule finds on one heard line. @param {any} r @param {string} t @returns {string[]} */
function measured(r, t) {
  const sentences = sentencesOf(t);
  if (r.measure === 'pattern') {
    const re = new RegExp(r.pattern, `g${r.flags ?? ''}`);
    const parts = r.per === 'line' ? [t] : sentences;
    return parts.flatMap((p) => { const m = p.match(re) ?? []; return m.length > r.max ? [`${r.finding}: ${r.per === 'line' ? m.map((x) => JSON.stringify(x)).join(', ') : `"${p}"`}`] : []; });
  }
  if (r.measure === 'words') return sentences.flatMap((p) => { const n = wordsOf(p).length; return n < r.min || n > r.max ? [`${r.finding} (${n} words): "${p}"`] : []; });
  if (r.measure === 'short') {
    let run = [];
    for (const p of sentences) {
      run = wordsOf(p).length < r.under ? [...run, p] : [];
      if (run.length > r.most) return [`${r.finding}: ${run.map((x) => `"${x}"`).join(' ')}`];
    }
    return [];
  }
  if (r.measure === 'repeats') return sentences.flatMap((p) => {
    /** @type {Map<string, number>} */ const n = new Map();
    for (const w of wordsOf(p).map(bare)) if (!r.keep.includes(w)) n.set(w, (n.get(w) ?? 0) + 1);
    const over = [...n].filter(([, k]) => k > r.max);
    return over.length ? [`${r.finding} (${over.map(([w, k]) => `${w} ×${k}`).join(', ')}): "${p}"`] : [];
  });
  if (r.measure === 'size') {
    const w = wordsOf(t).length;
    return sentences.length > r.sentences || w > r.words ? [`${r.finding} (${sentences.length} sentences, ${w} words)`] : [];
  }
  return [];
}

/** Every finding on a list of lines, in order. @param {{ id: string, say: string }[]} lines @returns {{ k: number, id: string, finding: string }[]} */
export function measure(lines) {
  /** @type {{ k: number, id: string, finding: string }[]} */
  const found = [];
  const heard = lines.map((l) => said(l.say, { measured: true }).trim());
  heard.forEach((t, k) => { for (const r of S.rules) for (const f of measured(r, t)) found.push({ k, id: lines[k].id, finding: f }); });
  for (const r of S.rules.filter((/** @type {any} */ x) => x.measure === 'opens')) {
    let run = 0;
    heard.forEach((t, k) => {
      const first = bare(wordsOf(t)[0] ?? '');
      run = k > 0 && first === bare(wordsOf(heard[k - 1])[0] ?? '') ? run + 1 : 1;
      if (run > r.most) found.push({ k, id: lines[k].id, finding: `${r.finding}: ${run} in a row open with "${first}"` });
    });
  }
  return found.sort((a, b) => a.k - b.k);
}

/** Every step of a scene, in order. @param {string} id */
export const stepsOf = (id) => JSON.parse(fs.readFileSync(path.join(DESIGN, `data/scenes/${id}.json`), 'utf8')).chapters.flatMap((/** @type {any} */ c) => c.beats);

/** A scene's findings, each naming its step. @param {string} id @returns {string[]} */
export const findingsOf = (id) => measure(stepsOf(id)).map((f) => `${id} ${f.k + 1} ${f.id} · ${f.finding}`);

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
