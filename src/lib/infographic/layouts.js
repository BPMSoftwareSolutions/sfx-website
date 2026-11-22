// @ts-check
/**
 * The layouts a Reveal flow offers in its Layout drop-down (data/layer.json layouts): each a way to show any diagram's scenarios, one trace at a time
 * in a look, or every trace at once in a sheet. For a Reveal flow (a Learning Studio diagram) and a layout, the infographic or sheet that is that
 * layout of it: the one the data names (an infographic or sheet whose layout and diagram they are, such as module 04 at night with the seal on its
 * Host), else one made from the layout's members and the diagram by reference when asked for, and never written. A layout that shows every trace at
 * once reads the one-at-a-time layout it names (its types, its bound artwork), and a diagram with fewer than two traces has nothing to put side by
 * side, so it is not offered. Every layout of every Reveal flow is held to every check an infographic or sheet is held to (scripts/check.mjs).
 *
 *   import { withLayouts } from './layouts.mjs';
 *   const L2 = withLayouts(L);          // the layer with every Reveal flow's layouts in L2.infographics and L2.sheets
 *   L2.flowLayouts.get(diagram)         // [{ layout, label, about, kind: 'infographic' | 'sheet', id }] in the layouts' order
 */
import { expand } from './engine.js';

/**
 * The layer with every Reveal flow's layouts: the ones its data names, and the others made from the layouts' members.
 * @param {import('./engine.js').Layer} L
 */
export function withLayouts(L) {
  const Y = L.layer.layouts, infographics = { ...L.infographics }, sheets = { ...L.sheets };
  /** @type {Map<string, { layout: string, label: string, about: string, kind: 'infographic' | 'sheet', id: string }[]>} */
  const flowLayouts = new Map();
  const diagramOf = (/** @type {string} */ id) => infographics[id]?.structure?.diagram;
  for (const diagram of Y.flows) {
    /** @type {{ layout: string, label: string, about: string, kind: 'infographic' | 'sheet', id: string }[]} */
    const list = [];
    for (const y of Y.list) {
      if (y.infographic) {
        const named = Object.values(L.infographics).find((/** @type {any} */ ig) => ig.layout === y.id && ig.structure?.diagram === diagram);
        const id = named?.id ?? `${diagram}--${y.id}`;
        if (!named) {
          const P = structuredClone(y.infographic);
          infographics[id] = {
            $schema: '../../contracts/infographic.draft.schema.json', id, layout: y.id, about: y.about,
            source: { description: `The Learning Studio's diagram ${diagram} in the ${y.label} layout, made from the layout's members when asked for.`, from: `${L.layer.diagrams}/${diagram}.json` },
            ...P, structure: { diagram, ...(P.structure ?? {}) },
          };
        }
        list.push({ layout: y.id, label: y.label, about: y.about, kind: 'infographic', id });
        continue;
      }
      const from = list.find((x) => x.layout === y.sheet.from && x.kind === 'infographic');
      if (!from) continue;
      const X = expand({ ...L, infographics }, from.id);
      if (X.flows.length < 2) continue;
      const named = Object.values(L.sheets).find((/** @type {any} */ sh) => sh.layout === y.id && sh.panels.every((/** @type {any} */ p) => diagramOf(p.infographic) === diagram));
      const id = named?.id ?? `${diagram}--${y.id}`;
      if (!named) {
        sheets[id] = {
          $schema: '../../contracts/sheet.draft.schema.json', id, layout: y.id, title: X.title, about: y.about,
          look: y.sheet.look ?? infographics[from.id].look, ...(y.sheet.backdrop ? { backdrop: structuredClone(y.sheet.backdrop) } : {}),
          frame: y.sheet.frame, columns: y.sheet.columns, panels: X.flows.map((/** @type {any} */ f) => ({ infographic: from.id, trace: f.id })),
        };
      }
      list.push({ layout: y.id, label: y.label, about: y.about, kind: 'sheet', id });
    }
    flowLayouts.set(diagram, list);
  }
  return { ...L, infographics, sheets, flowLayouts };
}
/** @typedef {ReturnType<typeof withLayouts>} Layered */
