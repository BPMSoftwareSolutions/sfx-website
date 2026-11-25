// @ts-check
/**
 * The workspace layer's figures (designs/workspace-layer): what a workspace places from the infographic layer, by reference, through that layer's own
 * modules read where they live. A figure is a Reveal flow of a Learning Studio diagram in a layout, an infographic, or a sheet; a workspace may lay
 * its own words, marks and tones over an infographic's things (a derived figure: the infographic read as the layer flattened it, each override merged
 * into the thing it names, held to the infographic layer's own checks, and kept under an id of its own while the page is served). Every diagram a
 * workspace places is offered every layout, as the infographic layer offers its own. Nothing of the infographic layer's data is changed.
 *
 *   import { figuresOf } from './figures.mjs';
 *   const F = figuresOf();             // the infographic layer read now
 *   F.flowsOf(diagram)                 // -> { G, list } that layer with the diagram laid out in every layout, and the layouts offered
 *   F.infographicOf(id)                // -> { G, doc } an infographic the layer has, a Reveal flow's in a layout (<diagram>--<layout>), or a derived one
 *   F.sizeOf(figure)                   // -> [W, H] of the figure's canvas, or null
 *   F.markOf(asset)                    // -> the retained PNG's address, or null when no catalog the layer reads has it
 *   F.derive(ws, figure, overrides)    // -> { G, id } the infographic with the overrides laid over its things, under a derived id, in a layer that holds it
 *   F.held(id)                         // -> the derived id's layer, while it is kept
 *   F.problemsOf(G, kind, id)          // the infographic layer's own findings for an infographic or a sheet
 */
import { createHash } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './layer.mjs';

const IG = path.join(ROOT, 'designs/infographic-layer/scripts');
const ig = {
  layer: await import(pathToFileURL(path.join(IG, 'layer.mjs')).href),
  sheet: await import(pathToFileURL(path.join(IG, 'sheet.mjs')).href),
  layouts: await import(pathToFileURL(path.join(IG, 'layouts.mjs')).href),
  engine: await import(pathToFileURL(path.join(ROOT, 'src/lib/infographic/engine.js')).href),
};
export const ARTWORK_PATH = ig.layer.ARTWORK_PATH;
export const INFOGRAPHIC_BASE = ig.layer.BASE;
const DRAFT = { infographic: '../../contracts/infographic.draft.schema.json', sheet: '../../contracts/sheet.draft.schema.json' };

/** Derived figures by id, while the server runs, each with the layer its base came from: a derived figure's own page links back to it by id alone. @type {Map<string, { doc: any, G: any }>} */
const held = new Map();

/** @typedef {{ kind: 'diagram' | 'infographic' | 'sheet', ref: string, layout?: string, things?: any[] }} Figure */

export function figuresOf() {
  const G = ig.layer.loadLayer();
  /** @type {Map<string, { G: any, list: any[] }>} */
  const laid = new Map();
  /** @type {Map<string, number[] | null>} */
  const sizes = new Map();
  const F = {
    G,
    /** The layer with the diagram laid out in every layout, and the layouts it is offered (the app's own list). @param {string} diagram */
    flowsOf(diagram) {
      if (laid.has(diagram)) return /** @type {{ G: any, list: any[] }} */ (laid.get(diagram));
      if (!G.diagrams.has(diagram)) { const none = { G, list: [] }; laid.set(diagram, none); return none; }
      const G2 = { ...G, infographics: { ...G.infographics }, sheets: { ...G.sheets } };
      const list = ig.layouts.layoutsFor(G2, diagram);
      for (const y of list) {
        const made = y.kind === 'sheet' ? G2.sheets : G2.infographics, given = y.kind === 'sheet' ? G.sheets : G.infographics;
        if (!Object.hasOwn(given, y.id)) made[y.id] = { $schema: DRAFT[y.kind], ...made[y.id] };
      }
      // The layer's own page builder reads a Reveal flow's layouts from the layer (its flowLayouts, as its withLayouts keeps them).
      G2.flowLayouts = new Map([[diagram, list]]);
      const out = { G: G2, list };
      laid.set(diagram, out);
      return out;
    },
    /**
     * An infographic with the layer that holds it: the layer's own, a Reveal flow's in a layout (<diagram>--<layout>, laid out by the layer's own
     * layouts, so a workspace binds a diagram's nodes as it binds a poster's things), or a derived one while it is kept. @param {string} id
     */
    infographicOf(id) {
      if (Object.hasOwn(G.infographics, id)) return { G, doc: G.infographics[id] };
      const m = /^(.+)--([a-z0-9-]+)$/.exec(id);
      if (m && G.diagrams.has(m[1])) { const { G: G2 } = F.flowsOf(m[1]); if (Object.hasOwn(G2.infographics, id)) return { G: G2, doc: G2.infographics[id] }; }
      const kept = held.get(id);
      return kept ? { G: kept.G, doc: kept.doc } : null;
    },
    /** The figure's canvas, laid out: [W, H], or null when the figure is not there. @param {Figure} figure */
    sizeOf(figure) {
      const key = `${figure.kind}:${figure.ref}:${figure.layout ?? ''}`;
      if (sizes.has(key)) return /** @type {number[] | null} */ (sizes.get(key));
      /** @type {number[] | null} */
      let size = null;
      try {
        if (figure.kind === 'diagram') {
          const { G: G2, list } = F.flowsOf(figure.ref), y = list.find((x) => x.layout === figure.layout);
          if (y) { const X = y.kind === 'sheet' ? ig.sheet.sheetOf(G2, y.id).X : ig.engine.expand(G2, y.id); size = [X.W, X.H]; }
        } else if (figure.kind === 'sheet') {
          if (G.sheets[figure.ref]) { const { X } = ig.sheet.sheetOf(G, figure.ref); size = [X.W, X.H]; }
        } else {
          const x = F.infographicOf(figure.ref);
          if (x) { const X = ig.engine.expand(x.G, figure.ref); size = [X.W, X.H]; }
        }
      } catch { size = null; }
      sizes.set(key, size);
      return size;
    },
    /** The retained PNG of an artwork asset the infographic layer's catalogs hold (a mark), by its digest. @param {string} asset */
    markOf(asset) {
      const a = G.artwork[asset];
      if (!a) return null;
      return `${a.catalog.startsWith('designs/scene-layer') ? '/designs/scene-layer/artwork/' : ARTWORK_PATH}${a.sha256}.png`;
    },
    /**
     * An infographic with a workspace's overrides laid over its things, each merged into the thing it names (as the engine lays an infographic's own
     * things over its structure's), under an id of its own, in a layer that holds it.
     * @param {string} ws @param {string} figureId @param {string} base @param {any[]} overrides @param {string[]} [without]
     */
    derive(ws, figureId, base, overrides, without = []) {
      const x = F.infographicOf(base);
      if (!x) return null;
      const doc = x.doc;
      const digest = createHash('sha256').update(JSON.stringify([overrides, without])).digest('hex').slice(0, 10);
      const id = `ws-${ws}-${figureId}-${digest}`.slice(0, 64).replace(/-+$/, '');
      const things = (doc.things ?? []).map((/** @type {any} */ t) => ({ ...t }));
      for (const o of overrides) {
        const i = things.findIndex((t) => t.id === o.id);
        if (i < 0) things.push(structuredClone(o)); else things[i] = ig.engine.merge(things[i], o);
      }
      const derived = { ...doc, id, things, ...(without.length ? { without: [...(doc.without ?? []), ...without] } : {}), source: { ...doc.source, description: `${doc.source?.description ?? ''} Drawn by the workspace ${ws} (designs/workspace-layer), its words, marks and tones bound to what the workspace reads and decides.`.trim() } };
      held.set(id, { doc: derived, G: x.G });
      return { G: F.held(id), id };
    },
    /** The layer that holds a derived figure, by id: the layer its base came from (a Reveal flow's carries its layouts), with the derived one in it. @param {string} id */
    held(id) {
      const kept = held.get(id);
      return kept ? { ...kept.G, infographics: { ...kept.G.infographics, [id]: kept.doc } } : null;
    },
    /** The infographic layer's own findings for a figure. @param {any} G2 @param {'infographic' | 'sheet'} kind @param {string} id */
    problemsOf(G2, kind, id) {
      return kind === 'sheet' ? ig.sheet.sheetProblems(G2, id) : ig.layer.problems(G2, id);
    },
  };
  return F;
}

/** Whether an id names a derived figure. @param {string} id */
export const isDerived = (id) => id.startsWith('ws-') && held.has(id);
