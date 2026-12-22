// @ts-check
// The design bundle and the integration map read the same .feature file. Only the projection
// command writes the JSON feature that other contract readers need.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { captionOf, featureOfGherkin, gherkinOf, providerSpans } from '../js/feature.js';

/** @param {string} dir @param {boolean} [write] */
export function readExperience(dir, write = false) {
  const file = path.join(dir, 'data/experience-contract.json');
  const contract = JSON.parse(fs.readFileSync(file, 'utf8'));
  const id = contract.feature.id;
  if (!/^[a-z][a-z0-9.-]*$/.test(id)) throw new Error(`${file}: invalid feature identity`);
  const source = `data/features/${id}.feature`;
  const text = fs.readFileSync(path.join(dir, source), 'utf8').replace(/\r\n/g, '\n');
  const parsed = featureOfGherkin(text);
  if ('refused' in parsed) throw new Error(`${source}:${parsed.line} ${parsed.refused}`);
  const spec = parsed.spec;
  if (spec.id !== id || gherkinOf(spec) !== text) throw new Error(`${source}: expected @capability:${id} and canonical Gherkin in Given, When, Then order`);
  // The feature grammar carries the event's responsibility. Its existing service identity lives in the contract.
  spec.event.id = contract.feature.event.id;
  if (write) {
    contract.feature = spec;
    fs.writeFileSync(file, JSON.stringify(contract, null, 1) + '\n');
  } else if (gherkinOf(contract.feature) !== text) {
    throw new Error(`${file} is out of sync with ${source}. Run node designs/circuit-maintenance/scripts/experience.mjs "${dir}" --write`);
  }
  return { experience: { ...contract, feature: spec }, source };
}

/**
 * Join every step once, before the player or coverage reads it. Providers belong to
 * this scenario's downstream contracts or to a subject feature this step demonstrates.
 * @param {any} xp @param {any[]} scenes @param {any[]} subjects
 */
export function stepCaptions(xp, scenes, subjects) {
  const scenarios = new Map();
  for (const sc of xp.feature.scenarios) {
    if (scenarios.has(sc.id)) throw new Error(`duplicate @scenario:${sc.id}`);
    for (const key of ['given', 'when', 'then']) {
      if (!sc[key]?.length || sc[key].some((/** @type {string} */ s) => !s.trim())) throw new Error(`${sc.id} has no ${key}`);
    }
    scenarios.set(sc.id, sc);
  }
  const captions = new Map();
  for (const scene of scenes) for (const ch of scene.chapters) for (const b of ch.beats) {
    const where = `${scene.id}#${ch.id}/${b.id}`, sc = scenarios.get(b.serves?.scenario);
    if (!sc || sc.id !== b.id || captions.has(sc.id)) throw new Error(`${where} must demonstrate its own unique @scenario:${b.id}`);
    if ('say' in b || 'caption' in b) throw new Error(`${where} overrides the feature caption`);
    const caption = captionOf(sc);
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
