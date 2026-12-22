// @ts-check
// The design bundle and the integration map read the same .feature files: one for each scene, its
// scenarios the scene's steps. Only the projection command writes the JSON features other contract readers need.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { captionOf, featureOfGherkin, gherkinOf, providerSpans } from '../js/feature.js';

/**
 * The experience contract with each scene's feature read from its .feature file. `sources` maps each scene to its file.
 * @param {string} dir @param {boolean} [write]
 */
export function readExperience(dir, write = false) {
  const file = path.join(dir, 'data/experience-contract.json');
  const contract = JSON.parse(fs.readFileSync(file, 'utf8'));
  /** @type {Record<string, string>} */ const sources = {};
  const features = contract.features.map((/** @type {any} */ { scene, feature }) => {
    const id = feature.id;
    if (!/^[a-z][a-z0-9.-]*$/.test(id)) throw new Error(`${file}: invalid feature identity ${id}`);
    if (sources[scene]) throw new Error(`${file}: scene ${scene} has two features`);
    if (Object.values(sources).some((s) => s.endsWith(`/${id}.feature`))) throw new Error(`${file}: ${id} speaks for two scenes`);
    const source = `data/features/${id}.feature`;
    const text = fs.readFileSync(path.join(dir, source), 'utf8').replace(/\r\n/g, '\n');
    const parsed = featureOfGherkin(text);
    if ('refused' in parsed) throw new Error(`${source}:${parsed.line} ${parsed.refused}`);
    const spec = parsed.spec;
    if (spec.id !== id || gherkinOf(spec) !== text) throw new Error(`${source}: expected @capability:${id} and canonical Gherkin in Given, When, Then order`);
    // The feature grammar carries the event's responsibility. Its existing service identity lives in the contract.
    spec.event.id = feature.event.id;
    if (!write && gherkinOf(feature) !== text) {
      throw new Error(`${file} is out of sync with ${source}. Run node designs/circuit-maintenance/scripts/experience.mjs "${dir}" --write`);
    }
    sources[scene] = source;
    return { scene, feature: spec };
  });
  if (write) fs.writeFileSync(file, JSON.stringify({ ...contract, features }, null, 1) + '\n');
  return { experience: { ...contract, features }, sources };
}

/**
 * Join every step once, before the player or coverage reads it. Providers belong to
 * this scenario's downstream contracts or to a subject feature this step demonstrates.
 * @param {any} xp @param {any[]} scenes @param {any[]} subjects
 */
export function stepCaptions(xp, scenes, subjects) {
  const scenarios = new Map(), featureOf = new Map();
  for (const { scene, feature } of xp.features) for (const sc of feature.scenarios) {
    if (scenarios.has(sc.id)) throw new Error(`duplicate @scenario:${sc.id}`);
    for (const key of ['given', 'when', 'then']) {
      if (!sc[key]?.length || sc[key].some((/** @type {string} */ s) => !s.trim())) throw new Error(`${sc.id} has no ${key}`);
    }
    scenarios.set(sc.id, sc); featureOf.set(sc.id, { scene, id: feature.id });
  }
  for (const { scene, feature } of xp.features) if (!scenes.some((s) => s.id === scene)) throw new Error(`${feature.id} speaks for ${scene}, which is no scene`);
  const captions = new Map();
  for (const scene of scenes) for (const ch of scene.chapters) for (const b of ch.beats) {
    const where = `${scene.id}#${ch.id}/${b.id}`, sc = scenarios.get(b.serves?.scenario);
    const own = xp.features.find((/** @type {any} */ f) => f.scene === scene.id)?.feature.id;
    if (!own) throw new Error(`${scene.id} has no feature file of its own`);
    if (sc && featureOf.get(sc.id).scene !== scene.id) throw new Error(`${where} demonstrates @scenario:${sc.id} of ${featureOf.get(sc.id).id}, not of its own feature ${own}`);
    if (!sc || sc.id !== b.id || captions.has(sc.id)) throw new Error(`${where} must demonstrate its own unique @scenario:${b.id}`);
    if ('say' in b || 'caption' in b) throw new Error(`${where} overrides the feature caption`);
    const caption = captionOf(sc);
    if (b.shows) {
      const source = createHash('sha256').update(JSON.stringify([caption, sc.providers])).digest('hex');
      if (source !== b.shows.source) throw new Error(`${where}: the feature or providers changed. Align the three visuals, then pin shows.source to ${source}`);
    }
    const calls = new Set();
    for (const id of b.serves.subjects) {
      const subject = subjects.find(o => o.id === id);
      if (!subject) throw new Error(`${where} names unknown subject ${id}`);
      for (const p of subject.spec.providers) calls.add(p.id);
    }
    if (!sc.providers?.length || new Set(sc.providers).size !== sc.providers.length) throw new Error(`${where} needs distinct @providers`);
    const providers = sc.providers.map((/** @type {string} */ id) => {
      const consumer = xp.consumers.find((/** @type {any} */ c) => c.id === id && c.serves.includes(sc.id));
      const name = consumer?.word ?? (calls.has(id) ? xp.providerNames?.[id] : undefined);
      if (!name) throw new Error(`${where}: ${id} must serve this scenario or be declared by its subject`);
      return { id, name };
    });
    // Speak the exact clauses as sentences. The Gherkin keywords are visual labels.
    const given = sc.given.join(' and ');
    const say = `${given[0].toUpperCase()}${given.slice(1)}. When ${sc.when.join(' and ')}, ${sc.then.join(' and ')}.`;
    captions.set(sc.id, { caption, providers: providerSpans(caption, providers), say });
  }
  for (const id of scenarios.keys()) if (!captions.has(id)) throw new Error(`no step demonstrates @scenario:${id}`);
  return captions;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2] || process.argv[3] !== '--write') throw new Error('usage: node designs/circuit-maintenance/scripts/experience.mjs <design-dir> --write');
  readExperience(path.resolve(process.argv[2]), true);
}
