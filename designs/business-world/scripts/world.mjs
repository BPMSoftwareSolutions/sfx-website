// The business world's data, loaded and resolved once, for every script of this design (check, render, film).
//
//   import { loadWorld, resolved, textOf, timeline } from './world.mjs';
//   const W = loadWorld();             // every data file, the lesson it cites and the proposed diagram
//   resolved(W.episode)                // the same structure with every text replaced by its words
//   timeline(W.episode, W.stage)       // each beat's start and each flow step's start and end, in seconds, on the story's own path
//
// A text is {"authored": …} (this design's copy), {"from": "src/content/….json", "pointer": "/…"} (a content file's own words),
// {"from": "design-discussion.md", "quote": "…"} (the owner's words, found verbatim) or {"composed": …, "run": …} (words the estate's ask-model
// wrote in a recorded run). Nothing here writes a file.
//
// The world has every episode in data/episodes/, in file-name order. A script draws one: the one BW_EPISODE names, else the first. The first
// episode's pages are screens/, every other's screens-<episode>/ (W.screens), at the same depth so every relative path holds.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const DESIGN = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = resolve(DESIGN, '..', '..');

// The story's timeline is written once, in the script the pages play it with (scripts/story.js), and read here the way the pages read it.
await import(pathToFileURL(join(DESIGN, 'scripts/story.js')).href);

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
  return keys === 'authored' || keys === 'from,pointer' || keys === 'from,quote' || keys === 'composed,run';
}

let brief = null;
/**
 * A text's words and where they come from; throws when a pointer reaches no string or a quote is not the owner's.
 * @param {any} t @returns {{text: string, kind: 'authored'|'lesson'|'brief'|'composed', from?: string, pointer?: string, run?: string}}
 */
export function textOf(t) {
  if ('authored' in t) return { text: t.authored, kind: 'authored' };
  if ('composed' in t) return { text: t.composed, kind: 'composed', run: t.run };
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
 * Each beat's start and end, and each of its flow steps' start and end, in seconds from the episode's start; the episode's length. A beat an
 * unchosen option plays is skipped. choices: { [decisionId]: optionId }; a decision not given goes the way the story takes it (its chosen).
 * @param {any} episode @param {any} stage @param {Record<string, string>} [choices]
 */
export const timeline = (episode, stage, choices) => globalThis.SFXStory.timeline(episode, stage, choices);

/** Every data file of this design, the lesson it teaches and the diagrams it proposes. */
export function loadWorld() {
  const episodes = readdirSync(join(DESIGN, 'data/episodes')).filter((f) => f.endsWith('.json')).sort().map((f) => readDesign(`data/episodes/${f}`));
  const want = process.env.BW_EPISODE;
  const episode = want ? episodes.find((e) => e.id === want) : episodes[0];
  if (!episode) throw new Error(`BW_EPISODE ${want} is no episode in data/episodes/`);
  const diagrams = designHas('data/diagrams') ? Object.fromEntries(readdirSync(join(DESIGN, 'data/diagrams')).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), readDesign(`data/diagrams/${f}`)])) : {};
  // An episode's own floor (data/floors/): drawn as a diagram is, held to contracts/floor.draft.schema.json, not to a teaching diagram's limits.
  const floors = designHas('data/floors') ? Object.fromEntries(readdirSync(join(DESIGN, 'data/floors')).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), readDesign(`data/floors/${f}`)])) : {};
  const scenes = designHas('data/scenes') ? Object.fromEntries(readdirSync(join(DESIGN, 'data/scenes')).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), readDesign(`data/scenes/${f}`)])) : {};
  const lab = at(readRoot(episode.conditions.from), episode.conditions.pointer);
  return {
    cast: readDesign('data/cast.json'),
    // The characters' figures: data/objects/cast.json, and one file each for the people later episodes add (data/objects/people/), authored
    // apart so several can be made at once; held to the Studio's objects contract and the rig rules as one set.
    objects: designHas('data/objects/cast.json') ? (() => { const cast = readDesign('data/objects/cast.json'); const more = designHas('data/objects/people') ? readdirSync(join(DESIGN, 'data/objects/people')).filter((f) => f.endsWith('.json')).sort().map((f) => readDesign(`data/objects/people/${f}`).types) : []; return { ...cast, types: Object.assign({}, cast.types, ...more) }; })() : null,
    // The world's machines and places (a robot, a forklift, a conveyor, a shelf, a dock, a truck): Learning Studio entity types this design
    // proposes, one file each in data/objects/world/, held to the Studio's objects contract and rig rules as the characters are.
    world: { types: Object.assign({}, ...(designHas('data/objects/world') ? readdirSync(join(DESIGN, 'data/objects/world')).filter((f) => f.endsWith('.json')).sort().map((f) => readDesign(`data/objects/world/${f}`).types) : [])) },
    episodes,
    episode,
    screens: episode === episodes[0] ? 'screens' : `screens-${episode.id}`,
    // The episode's film (its own, else data/film.json's) and the folder its footage is rendered into, each the episode's own.
    filmFile: episode.film?.file ?? readDesign('data/film.json').export.file,
    footage: episode === episodes[0] ? `${readDesign('data/film.json').workdir}-footage` : `${readDesign('data/film.json').workdir}-footage-${episode.id}`,
    stage: readDesign('data/stage.json'),
    editions: readDesign('data/editions.json'),
    broadcast: readDesign('data/broadcast.json'),
    film: readDesign('data/film.json'),
    tabletop: readDesign(`data/tabletop/${episode.id}.json`),
    words: readDesign('data/words.json'),
    facts: readDesign('data/screen-facts.json'),
    diagrams,
    floors,
    scenes,
    diagram: diagrams[episode.scene.diagram] ?? floors[episode.scene.diagram] ?? null,
    onFloor: episode.scene.diagram in floors,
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
