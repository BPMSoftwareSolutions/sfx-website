// @ts-check
/**
 * The layouts every Learning Studio diagram is offered in (the layer's settings, layouts): each a way to show a diagram's scenarios, one trace at a
 * time in a look, or every trace at once in a sheet. For a diagram and a layout, the infographic or sheet that is that layout of it: the one the data
 * names (an infographic or sheet whose layout and diagram they are, such as module 04 at night with the seal on its Host), else one made from the
 * layout's members and the diagram by reference, the first time it is asked for, and never written. A layout that shows every trace at once reads
 * the one-at-a-time layout it names (its types, its bound artwork); a diagram with fewer than two traces has nothing to put side by side, so it is
 * not offered one. A diagram not in the Learning Studio's folder (a Scene Builder's declared diagram) is laid out through a layer that reads it.
 *
 *   import { layoutsFor, withDiagram } from './layouts.js';
 *   layoutsFor(L, diagram)                    [{ layout, label, about, kind: 'infographic' | 'sheet', id }] in the layouts' order, made once
 *   withDiagram(L, { id, spec, objects })     a layer that reads a declared diagram and its scene map, for one request
 */
import { expand } from './engine.js';

/** @typedef {{ layout: string, label: string, about: string, kind: 'infographic' | 'sheet', id: string }} Layout */

/** Each layer's layouts, by diagram, made the first time a diagram is asked for. @type {WeakMap<object, Map<string, Layout[]>>} */
const made = new WeakMap();

/**
 * A diagram's layouts in a layer: the ones its data names, and the others made from the layouts' members (kept in the layer's infographics and
 * sheets, so the engine finds them by id).
 * @param {import('./engine.js').Layer} L @param {string} diagram
 * @returns {Layout[]}
 */
export function layoutsFor(L, diagram) {
  let byDiagram = made.get(L);
  if (!byDiagram) { byDiagram = new Map(); made.set(L, byDiagram); }
  const known = byDiagram.get(diagram);
  if (known) return known;
  const Y = L.layer.layouts, { infographics, sheets } = L;
  const diagramOf = (/** @type {string} */ id) => infographics[id]?.structure?.diagram;
  /** @type {Layout[]} */
  const list = [];
  for (const y of Y.list) {
    if (y.infographic) {
      const named = Object.values(infographics).find((/** @type {any} */ ig) => ig.layout === y.id && ig.structure?.diagram === diagram);
      const id = named?.id ?? `${diagram}--${y.id}`;
      if (!named) {
        const P = structuredClone(y.infographic);
        infographics[id] = {
          id, layout: y.id, about: y.about,
          source: { description: `The Learning Studio's diagram ${diagram} in the ${y.label} layout, made from the layout's members when asked for.`, from: `${L.layer.diagrams}/${diagram}.json` },
          ...P, structure: { diagram, ...(P.structure ?? {}) },
        };
      }
      list.push({ layout: y.id, label: y.label, about: y.about, kind: 'infographic', id });
      continue;
    }
    const from = list.find((x) => x.layout === y.sheet.from && x.kind === 'infographic');
    if (!from) continue;
    const X = expand(L, from.id);
    if (X.flows.length < 2) continue;
    const named = Object.values(sheets).find((/** @type {any} */ sh) => sh.layout === y.id && sh.panels.every((/** @type {any} */ p) => diagramOf(p.infographic) === diagram));
    const id = named?.id ?? `${diagram}--${y.id}`;
    if (!named) {
      sheets[id] = {
        id, layout: y.id, title: X.title, about: y.about,
        look: y.sheet.look ?? infographics[from.id].look, ...(y.sheet.backdrop ? { backdrop: structuredClone(y.sheet.backdrop) } : {}),
        frame: y.sheet.frame, columns: y.sheet.columns, panels: X.flows.map((/** @type {any} */ f) => ({ infographic: from.id, trace: f.id })),
      };
    }
    list.push({ layout: y.id, label: y.label, about: y.about, kind: 'sheet', id });
  }
  byDiagram.set(diagram, list);
  return list;
}

/**
 * A layer that reads one declared diagram (a Scene Builder's landed scene: its spec and the object type of each node) where it reads a Learning
 * Studio diagram and its scene map, for one request: its infographics and sheets its own, so what is made for it stays with it.
 * @param {import('./engine.js').Layer} L @param {{ id: string, spec: any, objects: Record<string, string> }} declared
 */
export function withDiagram(L, declared) {
  const file = `${L.layer.diagrams}/${declared.id}.json`, map = `${L.layer.spatial.objects}/${declared.id}.json`;
  return {
    ...L,
    infographics: { ...L.infographics }, sheets: { ...L.sheets },
    read: (/** @type {string} */ p) => (p === file ? declared.spec : p === map ? { diagram: declared.id, objects: declared.objects } : L.read(p)),
    exists: (/** @type {string} */ p) => p === file || p === map || L.exists(p),
  };
}
