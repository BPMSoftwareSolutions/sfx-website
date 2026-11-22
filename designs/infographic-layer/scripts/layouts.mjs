// @ts-check
/**
 * A Reveal flow's layouts are the app's (src/lib/infographic/layouts.js): the design offers the ones the app ships. The design's pages and checks read
 * every offered Reveal flow's layouts at once (withLayouts); each list is the app's own layoutsFor, so the design and the app lay out the same. What it
 * makes is held to the design's drafts, so each made document names its draft as the design's own documents do.
 */
import { layoutsFor } from '../../../src/lib/infographic/layouts.js';

export * from '../../../src/lib/infographic/layouts.js';

const DRAFT = { infographic: '../../contracts/infographic.draft.schema.json', sheet: '../../contracts/sheet.draft.schema.json' };

/**
 * The layer with each Reveal flow it offers (its layouts' flows) laid out in every layout, by diagram (flowLayouts). What is made for a layout is
 * kept in this layer's own copies of the infographics and sheets, never in the layer it was given.
 * @param {any} L
 */
export function withLayouts(L) {
  const L2 = { ...L, infographics: { ...L.infographics }, sheets: { ...L.sheets } };
  const flowLayouts = new Map(L.layer.layouts.flows.map((/** @type {string} */ d) => [d, layoutsFor(L2, d)]));
  for (const list of flowLayouts.values()) for (const y of list) {
    const made = y.kind === 'sheet' ? L2.sheets : L2.infographics, given = y.kind === 'sheet' ? L.sheets : L.infographics;
    if (!Object.hasOwn(given, y.id)) made[y.id] = { $schema: DRAFT[y.kind], ...made[y.id] };
  }
  return { ...L2, flowLayouts };
}
