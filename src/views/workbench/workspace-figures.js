// @ts-check
import { html } from '../../lib/html.js';
import { expand, merge, timeOf } from '../../lib/infographic/engine.js';
import { layoutsFor } from '../../lib/infographic/layouts.js';
import { sheetOf } from '../../lib/infographic/sheet.js';
import { infographicLayer as L } from '../../policy/infographic.js';
import { figurePrefix } from '../../policy/learning-spatial.js';
import { renderInfographicFigure } from './infographic-figure.js';
import { paths } from './shell.js';

/** @typedef {import('../../lib/workspace/render.js').PlacedFigure} PlacedFigure */

/** The referenced document and the layer that draws it. @param {string} ref */
function infographicOf(ref) {
  if (Object.hasOwn(L.infographics, ref)) return { doc: L.infographics[ref] };
  const match = /^(.+)--([a-z0-9-]+)$/.exec(ref);
  if (!match || !L.exists(`${L.layer.diagrams}/${match[1]}.json`)) return null;
  const picked = layoutsFor(L, match[1]).find((entry) => entry.layout === match[2] && entry.kind === 'infographic');
  return picked ? { doc: L.infographics[picked.id] } : null;
}

/**
 * The workspace's figure adapter reads artwork and figures from the infographic layer.
 * An override derives a transient figure at its own workspace URL.
 * @param {string} workspaceHref @param {Record<string, string>} state @param {string} [selectedId]
 */
export function workspaceFigures(workspaceHref, state, selectedId) {
  const figures = {
    G: L,
    selected: /** @type {unknown} */ (null),
    infographicOf,
    sizeOf: () => null,
    /** @param {string} id */
    markOf(id) {
      const asset = Object.hasOwn(L.artwork, id) ? L.artwork[id] : undefined;
      return asset ? `${L.artworkPath}${asset.sha256}.png` : null;
    },
    /** @param {PlacedFigure} placed @param {{theme: string, query: Record<string, string>}} options */
    render(placed, { theme, query }) {
      if (selectedId && placed.id !== selectedId) return '';
      /** @type {Record<string, string | undefined>} */
      const figureState = { view: placed.view, ...(selectedId ? state : { theme, ...(placed.play ? { play: '1', t: '0' } : {}) }) };
      const trace = figureState.trace ?? placed.trace;
      const flowScope = figureState.flows ?? placed.flows;
      const together = flowScope === 'all';
      const href = paths.withQuery(`${workspaceHref}/figures/${placed.id}`, { ...query, theme, flows: flowScope });
      const section = `${workspaceHref}:${placed.id}`;
      let doc = placed.kind === 'infographic' ? infographicOf(placed.ref)?.doc : null;
      let id = placed.ref;
      let sheet = placed.kind === 'sheet';
      if (placed.kind === 'diagram') {
        const layouts = layoutsFor(L, placed.ref);
        const layout = layouts.find((entry) => entry.layout === placed.layout) ?? layouts[0];
        id = layout.id;
        sheet = layout.kind === 'sheet';
        if (!sheet) doc = L.infographics[id];
      }
      const things = new Map((doc?.things ?? []).map((/** @type {any} */ t) => [t.id, t]));
      for (const t of placed.things ?? []) things.set(t.id, merge(things.get(t.id) ?? {}, t));
      // The base stays in its catalog. The overlays and their view state are scoped to this render.
      const Z = doc ? { ...L, infographics: { ...L.infographics, [id]: { ...doc, id, ...(placed.without ? { without: [...(doc.without ?? []), ...placed.without] } : {}), things: [...things.values()] } } } : L;
      const laid = sheet ? sheetOf(Z, id, { theme }) : (() => {
        const X = { ...expand(Z, id, { theme, ...(trace ? { trace } : {}) }), together };
        return { X, time: timeOf(Z, X) };
      })();
      const flowScopes = laid.X.flows.length > 1 && !sheet
        ? html`<nav class="ig-views" aria-label="${L.words.flows.label}">${['one', 'all'].map((flows) => html`<a class="ig-view" href="${paths.withQuery(`${workspaceHref}/figures/${placed.id}`, { ...query, theme, flows })}" data-ig-flow-scope="${flows}" aria-current="${(flows === 'all') === together ? 'page' : 'false'}">${L.words.flows[flows]}</a>`)}</nav>`
        : '';
      // The workspace's run goes with the figure, so a world it stands plays the situation's own run.
      const rendering = renderInfographicFigure({ layer: Z, ...laid, state: figureState, trace, sheet, id, partId: figurePrefix(section), href, section, flowScopes, initialView: placed.view, simulation: placed.simulation });
      if (selectedId) figures.selected = rendering;
      return rendering;
    },
  };
  return figures;
}
