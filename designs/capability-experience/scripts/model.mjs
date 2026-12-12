// @ts-check
/**
 * What the experience is drawn from, read where it lives through this design's layer (data/layer.json documents): the vocabulary
 * (data/kinds), every capability's UI/UX contract (data/experiences), every kept run's timeline (data/timelines), every laid-out stage
 * (data/stages), and the capabilities themselves as the capability console design keeps them (its data/estate and data/capabilities, by
 * reference: nothing is copied). Each folder is found by the contract the layer holds it to, so no folder is named here.
 *
 *   import { load } from './model.mjs';
 *   const M = load();   // { layer, kinds, capabilities, experiences, timelines, stages, graphs, icons, emblems, folders }
 *   circuitOf(M, cap)   // every operation of the capability's circuit: all the scenarios its graph lists (data/graphs), else its declaration's
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { iconNames } from '../../../src/views/workbench/icons.js';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '..', '..');
const json = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const own = (/** @type {string} */ name) => `designs/capability-experience/contracts/${name}.draft.schema.json`;
/** The capability console's capability contract, which holds the documents read by reference. */
export const CAPABILITY = 'designs/capability-maintenance/contracts/capability.draft.schema.json';
/** The runtime kernels and the providers' profiles (circuit maintenance's kernels document), by reference: which kernel runs each provider. */
export const KERNELS = 'designs/circuit-maintenance/data/kernels.json';
/** The artwork the infographic layer retains (PhotoCraft tiles and marks), by asset id. */
export const EMBLEMS = 'designs/infographic-layer/data/emblems.json';

/** Every JSON document of a folder, by file name. @param {string} dir */
const folder = (dir) => Object.fromEntries(fs.readdirSync(path.join(ROOT, dir)).filter((n) => n.endsWith('.json')).sort().map((n) => [path.basename(n, '.json'), json(path.join(ROOT, dir, n))]));

/** The folders the layer holds to a contract. @param {any} layer @param {string} contract */
const foldersOf = (layer, contract) => (layer.documents ?? []).filter((/** @type {any} */ d) => d.contract === contract).map((/** @type {any} */ d) => d.folder);

export function load() {
  const layer = json(path.join(DESIGN, 'data/layer.json'));
  const folders = {
    kinds: foldersOf(layer, own('kinds'))[0],
    experiences: foldersOf(layer, own('experience'))[0],
    timelines: foldersOf(layer, own('timeline'))[0],
    stages: foldersOf(layer, own('stage'))[0],
    graphs: foldersOf(layer, own('graph'))[0],
    capabilities: foldersOf(layer, CAPABILITY),
  };
  const kinds = Object.values(folder(folders.kinds))[0];
  /** @type {Map<string, any>} */
  const capabilities = new Map();
  for (const dir of folders.capabilities) for (const doc of Object.values(folder(dir))) if (!capabilities.has(doc.id)) capabilities.set(doc.id, doc);
  const experiences = new Map(Object.entries(folder(folders.experiences)));
  const timelines = new Map(Object.entries(folder(folders.timelines)));
  const stages = folders.stages && fs.existsSync(path.join(ROOT, folders.stages)) ? new Map(Object.entries(folder(folders.stages))) : new Map();
  const graphs = folders.graphs && fs.existsSync(path.join(ROOT, folders.graphs)) ? new Map(Object.entries(folder(folders.graphs))) : new Map();
  const emblems = new Set(Object.keys(json(path.join(ROOT, EMBLEMS)).assets ?? {}));
  const kernels = json(path.join(ROOT, KERNELS));
  return { layer, kinds, capabilities, experiences, timelines, stages, graphs, icons: new Set(iconNames), emblems, kernels, folders };
}

/** A capability's operations as its current declaration has them, by name. @param {any} cap @returns {any[]} */
export const declared = (cap) => cap?.authority?.operations ?? [];

/**
 * A capability's circuit is all its scenarios: every operation of each scenario its graph lists (data/graphs, read from the estate), or only
 * those `only` names in its order, each with its scenario, the estate's operation kind (`does`), the port it is bound through, the scenario it runs, and the
 * declaration's platform and kind where the console's document has it. With no graph read, the declaration's own operations, each an invoke-port.
 * @param {ReturnType<typeof load>} M @param {any} cap @param {string[]} [only] @returns {any[]}
 */
export const circuitOf = (M, cap, only) => {
  const g = M.graphs.get(cap.id), by = new Map(declared(cap).map((o) => [o.name, o]));
  if (!g) return declared(cap).map((o) => ({ ...o, does: 'invoke-port', scenario: cap.scenario.id }));
  return (only ? only.map((id) => g.scenarios.find((/** @type {any} */ s) => s.id === id)).filter(Boolean) : g.scenarios).flatMap((/** @type {any} */ s) => s.operations.map((/** @type {any} */ o) => ({
    kind: null, platform: null, ...by.get(o.name), name: o.name, does: o.kind, scenario: s.id, port: o.port ?? null, ...(o.kind === 'invoke-scenario' ? { runs: o.runs } : {}), ...(o.kind === 'for-each' ? { body: o.body ?? null, bound: o.bound ?? null } : {}),
  })));
};

/** Every execution of a capability across the kept runs, with its run. @param {ReturnType<typeof load>} M @param {string} id */
export const executionsOf = (M, id) => [...M.timelines.values()].flatMap((t) => t.executions.filter((/** @type {any} */ x) => x.capability === id).map((/** @type {any} */ x) => ({ run: t, x })));

/** An operation's name made words, for a derived draft: its words are the estate's name, spaced and capitalized. @param {string} name */
export const spoken = (name) => (name.charAt(0).toUpperCase() + name.slice(1)).replace(/-/g, ' ');

/** A capability's artwork: its own emblem, else the retained asset of its id, else none. @param {ReturnType<typeof load>} M @param {any} cap */
export const emblemOf = (M, cap) => cap?.emblem ?? (M.emblems.has(cap?.id) ? cap.id : null);
