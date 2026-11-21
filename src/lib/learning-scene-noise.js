// @ts-check
import '../../public/js/spatial-engine.js';
import { textWidth } from './learning-diagram.js';
import { fill } from './learning-scene-world-plan.js';

const engineRoot = /** @type {any} */ (globalThis);
const { geometry, math, parts } = engineRoot.SFXSpatialEngine;
const { model, xform } = math;
/** @type {Map<string, number[][]>} */
const primitives = new Map();
/** @type {WeakMap<object, number>} */
const partRadii = new WeakMap();
/** @type {WeakMap<object, number>} */
const footprints = new WeakMap();

/** The vertices used by both painters, with identical shared vertices retained only once. @param {any} part */
function verticesOf(part) {
  const parameter = parts.meshParameter(part), key = `${part.mesh}:${parameter}`;
  let vertices = primitives.get(key);
  if (!vertices) {
    const { positions } = geometry(part.mesh, parameter);
    const unique = new Map();
    for (let i = 0; i < positions.length; i += 3) {
      const point = positions.slice(i, i + 3);
      unique.set(point.join(','), point);
    }
    vertices = [...unique.values()];
    primitives.set(key, vertices);
  }
  return vertices;
}

/** @param {object} part */
function partRadius(part) {
  if (partRadii.has(part)) return partRadii.get(part);
  let squared = 0;
  for (const instance of parts.expand([part])) {
    const transform = model(instance.at, instance.size, instance.rotate);
    for (const point of verticesOf(instance)) {
      const [x, , z] = xform(transform, point);
      squared = Math.max(squared, x * x + z * z);
    }
  }
  const radius = Math.sqrt(squared);
  partRadii.set(part, radius);
  return radius;
}

/** Horizontal bounding radius around the object foot. Joint geometry is authored in the object's coordinates at home.
 * A joint's transform at its own home value is identity, including when the home value is nonzero.
 * @param {{parts: object[], rig?: {joints: {parts: object[]}[]}}} type
 */
export function objectFootprint(type) {
  if (footprints.has(type)) return footprints.get(type);
  const geometryAtHome = [...type.parts, ...(type.rig?.joints ?? []).flatMap((joint) => joint.parts)];
  const radius = Math.max(0, ...geometryAtHome.map(partRadius));
  footprints.set(type, radius);
  return radius;
}

/** @param {string} text @param {any} metrics @param {{width:number,font:number,weight:number}} label */
function lineCount(text, metrics, label) {
  const fits = (/** @type {string} */ line) => textWidth(metrics, line, label.font, label.weight) <= label.width;
  let lines = 1, pending = '';
  for (const word of text.trim().split(/\s+/u)) {
    const next = pending ? `${pending} ${word}` : word;
    if (fits(next)) { pending = next; continue; }
    if (pending) {
      lines++;
      pending = '';
    }
    for (const ch of word) {
      if (pending && !fits(pending + ch)) { lines++; pending = ''; }
      pending += ch;
    }
  }
  return lines;
}

/** @typedef {string | {name:string,subtitle:string}} Label */

/** Is there a positive-length intersection between the segment and the box interior?
 * @param {number[]} a @param {number[]} b @param {number[]} box
 */
function crosses(a, b, box) {
  let enter = 0, leave = 1;
  for (let axis = 0; axis < 2; axis++) {
    const delta = b[axis] - a[axis];
    const start = box[axis], end = start + box[axis + 2];
    if (delta === 0) {
      if (a[axis] <= start || a[axis] >= end) return false;
      continue;
    }
    const x = (start - a[axis]) / delta, y = (end - a[axis]) / delta;
    enter = Math.max(enter, Math.min(x, y));
    leave = Math.min(leave, Math.max(x, y));
  }
  return leave > enter;
}

/**
 * Measured feedback for a generated floor without launching a renderer. Its bounds and the words of its findings are policy data the
 * caller passes in limits (policy/learning-world-noise: clearance, labelBudget, pickedLabels, label, maximumPlaceArea,
 * maximumLinkDistance and findings), so a finding the model reads is never code.
 * @param {{view:any, shots?:{id:string,labels:string[]}[], positions?:{id:string,objects:{id:string,at:number[],radius:number}[]}[],
 * unit:number, limits:any, metrics?:any, labels?:Label[]}} input
 */
export function sceneNoise({ view, shots = [], positions = [], unit, limits, metrics, labels = [] }) {
  const said = limits.findings;
  const findings = new Set();
  for (const { id, objects } of positions) for (let i = 0; i < objects.length; i++) {
    const a = objects[i];
    for (const b of objects.slice(i + 1)) {
      if (Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) < a.radius + b.radius + limits.clearance) {
        findings.add(fill(said.overlap, { id, a: a.id, b: b.id }));
      }
    }
  }
  const allLabels = new Set([...labels, ...shots.flatMap((shot) => {
    if (shot.labels.length + limits.pickedLabels > limits.labelBudget) findings.add(fill(said.labelBudget, { id: shot.id }));
    return shot.labels;
  })]);
  if (metrics) {
    const measure = { ...limits.label, font: Number.parseFloat(limits.label.font) };
    for (const label of allLabels) {
      const { name, subtitle } = typeof label === 'string' ? { name: label, subtitle: '' } : label;
      const lines = lineCount(name, metrics, measure) + (subtitle ? lineCount(subtitle, metrics, measure) : 0);
      const height = lines * measure.lineHeight;
      if (height > measure.height) findings.add(fill(said.labelTall, { name, typed: subtitle ? fill(said.labelTyped, { type: subtitle }) : '', height }));
    }
  }
  if (view) {
    const nodes = new Map(view.nodes.map((/** @type {any} */ node) => [node.id, node]));
    for (const group of view.groups) {
      if (group.box[2] * group.box[3] / (unit * unit) > limits.maximumPlaceArea) findings.add(fill(said.placeArea, { place: group.label }));
    }
    const centre = (/** @type {number[]} */ rect) => [rect[0] + rect[2] / 2, rect[1] + rect[3] / 2];
    for (const edge of view.edges) {
      const from = /** @type {any} */ (nodes.get(edge.from)), to = /** @type {any} */ (nodes.get(edge.to));
      const a = centre(from.box), b = centre(to.box);
      const places = view.groups.filter((/** @type {any} */ group) => group.id !== from.group && group.id !== to.group && crosses(a, b, group.box));
      if (places.length || Math.hypot(a[0] - b[0], a[1] - b[1]) / unit > limits.maximumLinkDistance) {
        const route = places.length ? fill(said.linkCrosses, { places: places.map((/** @type {any} */ place) => place.label).join(', ') }) : said.linkSpans;
        findings.add(fill(said.linkFar, { link: edge.id, from: from.label, to: to.label, route }));
      }
    }
  }
  return [...findings];
}
