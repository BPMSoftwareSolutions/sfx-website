#!/usr/bin/env node
// Offline checks of the shared scene contract. This does not exercise WebGL or a live estate.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(root, 'spatial-scenes.js');
const expectedScenes = ['spring-approval', 'settlement', 'gke-rollout', 'enterprise-patching'];
const expectedLayers = ['experience', 'application', 'data', 'provider'];
const context = vm.createContext({ window: {} });
const errors = [];
const check = (condition, message) => { if (!condition) errors.push(message); };
const text = value => typeof value === 'string' && value.trim().length > 0;
const list = value => Array.isArray(value) ? value : [];
const vector = value => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
const stepIndex = value => Number.isInteger(value) && value >= 0 && value < 6;
const hexColor = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

function uniqueIds(items, label, globalIds) {
  const ids = new Set();
  for (const [index, item] of items.entries()) {
    const id = item?.id;
    check(text(id), `${label}[${index}] needs an ID`);
    check(!ids.has(id), `${label} has duplicate ID ${id}`);
    if (globalIds) {
      check(!globalIds.has(id), `${label} reuses global component/edge ID ${id}`);
      globalIds.add(id);
    }
    ids.add(id);
  }
  return ids;
}

function references(value, ids, label) {
  check(Array.isArray(value), `${label} must be an array`);
  check(new Set(list(value)).size === list(value).length, `${label} repeats an ID`);
  for (const id of list(value)) check(ids.has(id), `${label} references missing ID ${id}`);
}

try {
  vm.runInContext(fs.readFileSync(sourcePath, 'utf8'), context, {
    filename: sourcePath,
    timeout: 1000
  });
} catch (error) {
  console.error(`SPATIAL_REVEAL_CHECKS_FAILED: ${error.message}`);
  process.exit(1);
}

const scenes = context.window.SFXSpatialScenes;
check(Array.isArray(scenes), 'spatial-scenes.js must expose window.SFXSpatialScenes');
check(list(scenes).length === expectedScenes.length, 'Expected four learning scenes');
const sceneIds = uniqueIds(list(scenes), 'scenes');
for (const id of expectedScenes) check(sceneIds.has(id), `Missing required scene ${id}`);
const allNodeIds = new Set(), allEdgeIds = new Set();
let stepCount = 0;

for (const scene of list(scenes)) {
  const prefix = scene.id || '(unnamed scene)';
  for (const key of ['title', 'question', 'description', 'status', 'sourceLabel']) {
    check(text(scene[key]), `${prefix}.${key} is required`);
  }
  const layers = list(scene.layers), nodes = list(scene.nodes), edges = list(scene.edges), steps = list(scene.steps);
  check(layers.length === 4, `${prefix} needs four declared layers`);
  check(nodes.length > 0, `${prefix} needs components`);
  check(edges.length > 0, `${prefix} needs declared connections`);
  check(steps.length === 6, `${prefix} needs six ordered playback steps`);
  const layerIds = uniqueIds(layers, `${prefix}.layers`);
  const nodeIds = uniqueIds(nodes, `${prefix}.nodes`, allNodeIds);
  const edgeIds = uniqueIds(edges, `${prefix}.edges`, allEdgeIds);
  const edgeById = new Map(edges.map(edge => [edge.id, edge]));
  for (const id of expectedLayers) check(layerIds.has(id), `${prefix} is missing layer ${id}`);
  for (const layer of layers) {
    check(text(layer.label), `${prefix}.${layer.id} needs a layer label`);
    check(Number.isFinite(layer.y), `${prefix}.${layer.id} needs a finite layer elevation`);
    check(hexColor(layer.color), `${prefix}.${layer.id} needs a valid layer color`);
  }
  for (const node of nodes) {
    const label = `${prefix}.${node.id}`;
    for (const key of ['label', 'kind', 'detail']) check(text(node[key]), `${label}.${key} is required`);
    check(layerIds.has(node.layer), `${label} references missing layer ${node.layer}`);
    check(vector(node.position), `${label}.position must contain three finite coordinates`);
    check(vector(node.physicalPosition), `${label}.physicalPosition must contain three finite coordinates`);
    check(hexColor(node.color), `${label} needs a valid component color`);
    check(stepIndex(node.step), `${label}.step must be a zero-based index from 0 to 5`);
    for (const key of ['file', 'language', 'origin', 'code', 'explanation']) {
      check(text(node.source?.[key]), `${label}.source.${key} is required`);
    }
    if (node.source?.lineStart !== undefined) {
      check(Number.isInteger(node.source.lineStart) && node.source.lineStart > 0,
        `${label}.source.lineStart must be a positive integer`);
    }
  }
  for (const edge of edges) {
    check(nodeIds.has(edge.from), `${prefix}.${edge.id} has missing source ${edge.from}`);
    check(nodeIds.has(edge.to), `${prefix}.${edge.id} has missing target ${edge.to}`);
    check(stepIndex(edge.step), `${prefix}.${edge.id}.step must be a zero-based index from 0 to 5`);
  }
  const revealedNodes = new Set(), revealedEdges = new Set();
  for (const [index, step] of steps.entries()) {
    stepCount++;
    const label = `${prefix}.steps[${index}]`;
    check(text(step.title), `${label} needs a title`);
    check(text(step.explanation), `${label} needs an explanation`);
    references(step.activeNodeIds, nodeIds, `${label}.activeNodeIds`);
    references(step.activeEdgeIds, edgeIds, `${label}.activeEdgeIds`);
    check(list(step.activeNodeIds).length > 0, `${label} needs an active component`);
    check(nodeIds.has(step.sourceNodeId), `${label} references missing source node ${step.sourceNodeId}`);
    check(list(step.activeNodeIds).includes(step.sourceNodeId), `${label} source node must be active`);
    for (const id of list(step.activeNodeIds)) revealedNodes.add(id);
    for (const id of list(step.activeEdgeIds)) {
      revealedEdges.add(id);
      const edge = edgeById.get(id);
      if (!edge) continue;
      check(list(step.activeNodeIds).includes(edge.from) && list(step.activeNodeIds).includes(edge.to),
        `${label} activates ${id} without both connected components`);
      check(edge.step <= index, `${label} activates ${id} before its declared reveal step`);
    }
  }
  for (const id of nodeIds) check(revealedNodes.has(id), `${prefix}.${id} is never revealed by playback`);
  for (const edge of edges) {
    check(revealedEdges.has(edge.id), `${prefix}.${edge.id} is never revealed by playback`);
    check(list(steps[edge.step]?.activeEdgeIds).includes(edge.id),
      `${prefix}.${edge.id} is absent from its declared reveal step`);
  }
  if (scene.comparison) {
    check(text(scene.comparison.title) && text(scene.comparison.note), `${prefix}.comparison needs its title and provenance note`);
    check(list(scene.comparison.steps).length === 6, `${prefix}.comparison needs six ordered steps`);
    for (const [index, step] of list(scene.comparison.steps).entries()) {
      check(text(step.title) && text(step.explanation), `${prefix}.comparison.steps[${index}] is incomplete`);
    }
  }
}

if (errors.length) {
  console.error(`SPATIAL_REVEAL_CHECKS_FAILED (${errors.length})`);
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log('SPATIAL_REVEAL_CHECKS_PASS');
  console.log(`${scenes.length} scenes; ${allNodeIds.size} components; ${allEdgeIds.size} connections; ${stepCount} ordered steps.`);
  console.log('IDs, graph references, layer membership, source provenance, coordinates and playback/source bindings are consistent.');
}
