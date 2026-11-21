// The business world's data, loaded and resolved once, for every script of this design (check, render, film).
//
//   import { loadWorld, resolved, textOf, timeline } from './world.mjs';
//   const W = loadWorld();             // every data file, the lesson it cites and the proposed diagram
//   resolved(W.episode)                // the same structure with every text replaced by its words
//   timeline(W.episode, W.stage)       // each beat's start and each flow step's start and end, in seconds
//
// A text is {"authored": …} (this design's copy), {"from": "src/content/….json", "pointer": "/…"} (a content file's own words) or
// {"from": "design-discussion.md", "quote": "…"} (the owner's words, found verbatim). Nothing here writes a file.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DESIGN = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = resolve(DESIGN, '..', '..');

const cache = new Map();
/** A JSON file by its path from the repository root, read once. @param {string} rel */
export function readRoot(rel) {
  if (!cache.has(rel)) cache.set(rel, JSON.parse(readFileSync(join(ROOT, rel), 'utf8').replace(/^﻿/, '')));
  return cache.get(rel);
}
/** A JSON file of this design by its path from the design folder. @param {string} rel */
export const readDesign = (rel) => readRoot(join('designs/business-world', rel).replaceAll('\\', '/'));
/** Whether a design file exists. @param {string} rel */
export const designHas = (rel) => existsSync(join(DESIGN, rel));

/** The value a JSON pointer names. @param {any} doc @param {string} pointer */
export function at(doc, pointer) {
  return pointer.split('/').slice(1).map((k) => k.replaceAll('~1', '/').replaceAll('~0', '~')).reduce((v, k) => (v == null ? undefined : v[k]), doc);
}

/** Whether a value is one of the three kinds of text. @param {any} v */
export function isText(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const keys = Object.keys(v).sort().join(',');
  return keys === 'authored' || keys === 'from,pointer' || keys === 'from,quote';
}

let brief = null;
/**
 * A text's words and where they come from; throws when a pointer reaches no string or a quote is not the owner's.
 * @param {any} t @returns {{text: string, kind: 'authored'|'lesson'|'brief', from?: string, pointer?: string}}
 */
export function textOf(t) {
  if ('authored' in t) return { text: t.authored, kind: 'authored' };
  if ('quote' in t) {
    brief ??= readFileSync(join(DESIGN, 'design-discussion.md'), 'utf8');
    if (!brief.includes(t.quote)) throw new Error(`"${t.quote}" is not in design-discussion.md`);
    return { text: t.quote, kind: 'brief', from: t.from };
  }
  const v = at(readRoot(t.from), t.pointer);
  if (typeof v !== 'string') throw new Error(`${t.from}#${t.pointer} reaches ${v === undefined ? 'nothing' : typeof v}, not words`);
  return { text: v, kind: 'lesson', from: t.from, pointer: t.pointer };
}

/** The same structure with every text replaced by its words. @param {any} v @returns {any} */
export function resolved(v) {
  if (isText(v)) return textOf(v).text;
  if (Array.isArray(v)) return v.map(resolved);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolved(x)]));
  return v;
}

/** Every text in a value with where it sits, for the checks and the review page. @param {any} v @param {string} [path] */
export function textsIn(v, path = '') {
  if (isText(v)) return [{ path, ...v }];
  if (Array.isArray(v)) return v.flatMap((x, i) => textsIn(x, `${path}/${i}`));
  if (v && typeof v === 'object') return Object.entries(v).flatMap(([k, x]) => textsIn(x, `${path}/${k}`));
  return [];
}

/**
 * Each beat's start and end, and each of its flow steps' start and end, in seconds from the episode's start; the episode's length.
 * @param {any} episode @param {any} stage
 */
export function timeline(episode, stage) {
  let t = 0;
  const beats = episode.beats.map((b, n) => {
    const start = t;
    t += b.seconds;
    const steps = (b.steps ? b.steps.edges : []).map((edges, k) => {
      const s = b.steps.at + k * (stage.dots.stepSeconds + stage.dots.dwell);
      return { edges, start: start + s, end: start + s + stage.dots.stepSeconds };
    });
    return { id: b.id, n: n + 1, start, end: t, steps };
  });
  return { beats, seconds: t };
}

/** Every data file of this design, the lesson it teaches and the diagrams it proposes. */
export function loadWorld() {
  const episodes = readdirSync(join(DESIGN, 'data/episodes')).filter((f) => f.endsWith('.json')).map((f) => readDesign(`data/episodes/${f}`));
  const episode = episodes[0];
  const diagrams = designHas('data/diagrams') ? Object.fromEntries(readdirSync(join(DESIGN, 'data/diagrams')).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), readDesign(`data/diagrams/${f}`)])) : {};
  const scenes = designHas('data/scenes') ? Object.fromEntries(readdirSync(join(DESIGN, 'data/scenes')).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), readDesign(`data/scenes/${f}`)])) : {};
  const lab = at(readRoot(episode.conditions.from), episode.conditions.pointer);
  return {
    cast: readDesign('data/cast.json'),
    objects: designHas('data/objects/cast.json') ? readDesign('data/objects/cast.json') : null,
    episodes,
    episode,
    stage: readDesign('data/stage.json'),
    editions: readDesign('data/editions.json'),
    broadcast: readDesign('data/broadcast.json'),
    film: readDesign('data/film.json'),
    tabletop: readDesign('data/tabletop.json'),
    words: readDesign('data/words.json'),
    facts: readDesign('data/screen-facts.json'),
    diagrams,
    scenes,
    diagram: diagrams[episode.scene.diagram] ?? null,
    scene: scenes[episode.scene.diagram] ?? null,
    conditions: new Map(lab.map((c) => [c.id, c])),
    appObjects: readRoot('src/content/workbench-learning-objects.json'),
    tokens: readRoot('designs/tokens.json'),
  };
}

/** The flow a diagram declares as steps of edge ids (a step of several is a fork or a join). @param {any} diagram @param {string} id */
export function flowSteps(diagram, id) {
  const f = diagram.flows.find((x) => x.id === id);
  if (!f) return null;
  return f.steps ?? f.edges.map((e) => [e]);
}
