// Resolve a production by reference. Used by produce.mjs check and render.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validators } from './generated/video.js';
import { narrationFindings } from './speech.mjs';
import { loadLayer, problems } from '../../designs/scene-layer/scripts/layer.mjs';

import { withCues } from '../../designs/scene-cues/scripts/compile.mjs';
import { load as loadCues } from '../../designs/scene-cues/scripts/design.mjs';

export const here = path.dirname(fileURLToPath(import.meta.url));
export const json = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
export function checked(kind, value, file) {
  const validate = validators[kind];
  if (!validate(value))
    throw new Error(file + ': ' + validate.errors.map((e) => e.instancePath + ' ' + e.message).join('\n'));
  return value;
}
export const settings = checked(
  'settings',
  json(path.resolve(here, '../../src/policy/video-production.json')),
  'video production policy'
);
export function readProduction(input) {
  const file = /^[a-z][a-z0-9-]*$/.test(input) ? path.join(here, 'productions', input + '.json') : path.resolve(input);
  return checked('production', json(file), file);
}

export function resolveEdition(production, edition, layer = loadLayer()) {
  const profileFile = path.join(here, 'profiles', edition.profile + '.json');
  const profile = checked('profile', json(profileFile), profileFile);
  const scene = structuredClone(layer.scenes[production.scene]);
  if (!scene) throw new Error('Unknown source scene ' + production.scene);
  if (scene.model || scene.tracks.some((t) => t.sound))
    throw new Error(
      'This renderer accepts authored spatial timelines with speech. Model runs and standalone sound tracks need their own audio/time mapping.'
    );
  const duration = scene.time.seconds,
    range = edition.range ?? { from: 0, to: duration };
  if (range.to > duration || range.from >= range.to) throw new Error('Edition range must be inside the source timeline.');
  const cuts = [];
  for (const [id, option] of Object.entries(edition.choices ?? {})) {
    const choice = scene.choices?.find((c) => c.id === id);
    if (!choice?.options.some((o) => o.id === option)) throw new Error('Unknown scene choice ' + id + '/' + option);
    cuts.push(...choice.options.filter((o) => o.id !== option));
  }
  const ranges = [];
  let head = range.from;
  for (const cut of cuts.sort((a, b) => a.from - b.from)) {
    if (cut.to <= head || cut.from >= range.to) continue;
    if (head < cut.from) ranges.push({ from: head, to: cut.from });
    head = Math.max(head, cut.to);
  }
  if (head < range.to) ranges.push({ from: head, to: range.to });
  if (!ranges.length) throw new Error('The chosen options remove the entire edition.');
  for (const line of edition.narration.lines ?? []) {
    if (!ranges.some((r) => r.from <= line.start && line.start < r.to))
      throw new Error('Script line outside the selected footage at ' + line.start);
  }
  // A spoken edition says only lines that read as speech (the policy's speech rules).
  const unspoken = narrationFindings(edition, scene, settings.speech.rules);
  if (unspoken.length)
    throw new Error('The narration does not read as speech (src/policy/video-production.json speech):\n  ' + unspoken.join('\n  '));
  const custom = edition.scene ?? {};
  if (custom.title) scene.title = custom.title;
  if (custom.exposure !== undefined) {
    const { direction, ambient, diffuse } = layer.spatial.lighting;
    scene.lighting = { ...(scene.lighting ?? { direction, ambient, diffuse }), exposure: custom.exposure };
  }
  for (const { id, ...change } of custom.placements ?? []) {
    const thing = scene.things.find((t) => t.id === id);
    if (!thing) throw new Error('Unknown placement ' + id);
    Object.assign(thing, change);
  }
  // An edition may supply its own camera track. Other scene tracks still drive the working environment.
  if (edition.shots) {
    const shots = [...edition.shots].sort((a, b) => a.start - b.start);
    for (const [i, shot] of shots.entries()) {
      if (shot.start + shot.seconds > duration || shot.start + shot.seconds > (shots[i + 1]?.start ?? Infinity) + 1e-8)
        throw new Error('Overlapping or out-of-bounds camera shot at ' + shot.start);
    }
    scene.tracks = [...scene.tracks.filter((t) => !t.shot), ...shots.map((t) => ({ ...t, fixed: true, glide: 0 }))];
  }
  const found = problems({ ...layer, scenes: { ...layer.scenes, [scene.id]: scene } }, scene.id);
  if (found.length) throw new Error(found.join('\n'));
  // The title card and the thumbnail's card: the edition's words (and the card's times), a house style of the policy's, and the site's own mark,
  // typeface and name, read where it keeps them.
  const site = path.resolve(here, '../..');
  const cardOf = (words, style) =>
    words && {
      ...words,
      style,
      name: json(path.join(site, 'src/content/site.json')).name,
      mark: fs.readFileSync(path.join(site, style.mark.src), 'utf8'),
      font: fs.readFileSync(path.join(site, style.font.src)).toString('base64')
    };
  const card = cardOf(edition.titleCard, settings.titleCard) ?? null;
  const thumbnail = edition.thumbnail ? { at: edition.thumbnail.at, card: cardOf(edition.thumbnail, settings.thumbnail.card) } : null;
  if (thumbnail && !ranges.some((r) => r.from <= thumbnail.at && thumbnail.at < r.to))
    throw new Error('Thumbnail second outside the selected footage at ' + thumbnail.at);
  const plan = { production: production.id, edition, profile, scene, ranges, layer, card, thumbnail };
  const design = loadCues();
  if (!Object.hasOwn(design.cues, scene.id)) return plan;
  const compiled = withCues(scene.id, null, { L: { ...layer, scenes: { ...layer.scenes, [scene.id]: scene } }, D: design });
  if (compiled.found.length) throw new Error(compiled.found.join('\n'));
  return { ...plan, scene: compiled.scene, layer: compiled.L, cuePlan: compiled.plan };
}

// Convert a chapter or shot boundary to film time, including voice holds and removed branches.
export function filmTime(spans, at) {
  for (const s of spans) {
    if (at <= s.from) return s.start;
    if (at < s.to) return s.start + ((at - s.from) / (s.to - s.from)) * (s.end - s.start);
  }
  return spans.at(-1).end;
}
export function chaptersFor(scene, mix) {
  const chapters = scene.chapters ?? [];
  return chapters.flatMap((c, i) => {
    const start = Math.round(1000 * filmTime(mix.spans, c.start));
    const end = Math.round(1000 * filmTime(mix.spans, chapters[i + 1]?.start ?? scene.time.seconds));
    return end > start ? [{ title: c.title, start, end }] : [];
  });
}
