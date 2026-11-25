// @ts-check
import fs from 'node:fs';
import { loadData } from '../lib/data.js';
import { merge } from '../lib/infographic/engine.js';
import { effective } from '../lib/workspace/render.js';

const source = new URL('../../', import.meta.url);
const settings = loadData('policy/workspace.json');
/** The coach's policy (policy/workspace-coach): where the coaches are read, the estate capability, every word. */
export const workspaceCoachPolicy = loadData('policy/workspace-coach.json');
const docs = new Map();

/** Load declared data once, through the app's registry. @param {string} file */
function read(file) {
  if (!/^src\/(?:content|policy)\/[a-zA-Z0-9_/-]+\.json$/.test(file)) throw new Error(`Workspace source is not registered data: ${file}`);
  if (!docs.has(file)) docs.set(file, loadData(file.slice(4)));
  return docs.get(file);
}

/** @param {string} dir */
function readFolder(dir) {
  if (!/^src\/(?:content|policy)\/[a-zA-Z0-9_/-]+$/.test(dir)) throw new Error(`Workspace source directory is outside of content and policy: ${dir}`);
  return Object.fromEntries(fs.readdirSync(new URL(`${dir}/`, source))
    .filter((name) => name.endsWith('.json')).sort()
    .map((name) => [name.slice(0, -5), read(`${dir}/${name}`)]));
}

const words = settings.words.reduce((/** @type {any} */ out, /** @type {any} */ entry) => {
  const value = entry.set ?? entry.at.slice(1).split('/').reduce((/** @type {any} */ at, /** @type {string} */ key) => at?.[key], read(entry.from));
  if (value === undefined) throw new Error(`Workspace copy reference does not resolve: ${entry.from} ${entry.at}`);
  return merge(out, value);
}, {});
const blocks = readFolder(settings.blocks);
const workspaces = readFolder(settings.workspaces);
const choices = readFolder(settings.choices);
const placements = readFolder(settings.placements);
for (const [id, d] of [...Object.entries(blocks), ...Object.entries(workspaces), ...Object.entries(choices)]) {
  if (d.id !== id) throw new Error(`Workspace document ${id} declares ${d.id}`);
}
for (const [route, p] of Object.entries(placements)) {
  if (p.route !== route || !Object.hasOwn(workspaces, p.placement.workspace)) throw new Error(`Workspace placement ${route} does not resolve`);
}
const coaches = readFolder(workspaceCoachPolicy.coaches);
const reportStyle = fs.readFileSync(new URL(settings.report.style, source), 'utf8');

/** @type {import('../lib/workspace/bindings.js').Layer} */
export const workspaceLayer = Object.freeze({
  layer: settings, words, blocks, workspaces, choices,
  diagrams: new Set(fs.readdirSync(new URL(`${settings.diagrams}/`, source)).filter((name) => name.endsWith('.json')).map((name) => name.slice(0, -5))),
  read, readFolder, checkWorkspace: () => [], reportStyle: () => reportStyle,
});
for (const [id, coach] of Object.entries(coaches)) {
  if (coach.workspace !== id) throw new Error(`Workspace coach ${id} declares ${coach.workspace}`);
  if (!Object.hasOwn(workspaces, id)) throw new Error(`Workspace coach ${id} coaches a workspace that is not declared: there is no workspace ${id}`);
  const { ws } = effective(workspaceLayer, workspaces[id]);
  for (const name of Object.keys(ws.inputs ?? {})) {
    if (!Object.hasOwn(coach.roles.inputs, name)) throw new Error(`Workspace coach ${id} gives the input ${name} of its workspace no role`);
  }
}
/** The coaches, by the workspace each coaches (contract content/workspace-coach). */
export const workspaceCoaches = Object.freeze(coaches);
export const learningWorkspacePlacements = new Map(Object.entries(placements));
