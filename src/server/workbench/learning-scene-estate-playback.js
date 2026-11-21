// @ts-check
import { objectFootprint } from '../../lib/learning-scene-noise.js';
import { estateKinds, estateSettings, pageCatalog } from '../../policy/workbench-estate.js';
import { worldPolicy } from '../../policy/learning-world.js';
import { estateQuestions } from '../../policy/learning-scene-conveyor.js';

/** Project a contracted teaching assembly into the shared Estate stage and its declared playback program.
 * @param {{assembly:any,screen:any}} artifact
 * @param {{story?:string, card?:string, labels?:boolean, flat?:boolean}} [options]
 */
export function estatePlayback({ assembly, screen }, { story, card, labels = true, flat = false } = {}) {
  const available = new Map(assembly.flows.map((/** @type {any} */ flow) => [flow.id, flow]));
  const chosen = available.get(story) ?? assembly.flows[0];
  const circuits = new Map(assembly.circuits.map((/** @type {any} */ circuit) => [circuit.card, circuit]));
  /** @param {string} name */
  function part(name) {
    const [card, operation] = name.split(':');
    return { card, ...(operation ? { operation } : {}) };
  }
  const cards = assembly.cards.map((/** @type {any} */ board) => {
    const { id, kind, capabilityId, within, ports } = board;
    const scenarios = circuits.get(id).scenarios.map((/** @type {any} */ s) => ({
      id: s.id,
      operations: s.cells.map((/** @type {any} */ c) => ({ id: c.id, label: c.label, kind: c.kind, role: c.role })),
    }));
    const clearance = estateQuestions.page.noise.clearance;
    const footprint = Math.max(estateKinds[kind].object.miniature.footprint,
      ...scenarios.flatMap((/** @type {any} */ scenario) => scenario.operations.map((/** @type {any} */ operation) =>
        2 * objectFootprint(estateKinds[operation.kind].object) + clearance)));
    return { id, kind, capabilityId, within, ports, circuit: { state: 'read', scenarios, footprint } };
  });
  const links = assembly.links.map((/** @type {any} */ link) => ({ ...link, from: part(link.from), to: part(link.to) }));
  const bindings = assembly.bindings;
  const routes = new Map([...links, ...bindings].map((link) => [link.id, link]));
  const kinds = cards.flatMap((/** @type {any} */ board) => [board.kind, ...board.circuit.scenarios.flatMap((/** @type {any} */ s) => s.operations.map((/** @type {any} */ c) => c.kind))]);
  const active = new Set((chosen?.steps ?? []).flat());
  const spatial = {
    run: { state: 'read' },
    cards,
    bindings,
    // The circuit already draws its internal joins. Publish paths have their own declaration in this artifact.
    links: links.filter((/** @type {any} */ link) => link.shown === 'run' && active.has(link.id)).map((/** @type {any} */ link) => {
      const { id, from, to, label } = link;
      return { id, from, to, label, kind: estateQuestions.page.playbackLinkKinds[link.kind] ?? link.kind };
    }),
    layout: { camera: estateSettings.camera.start, positions: assembly.layout.positions },
    selection: cards.some((/** @type {any} */ board) => board.id === card) ? { card } : {},
    labels, labelBudget: estateQuestions.page.noise.labelBudget, labelMeasure: worldPolicy.label,
    program: (chosen?.steps ?? []).map((/** @type {string[]} */ step) => step.map((ref) => {
      const { from, to } = /** @type {any} */ (routes.get(ref));
      return { ref, from, to };
    })),
  };
  const names = new Map(cards.flatMap((/** @type {any} */ board) => [
    [board.id, board.capabilityId],
    ...board.circuit.scenarios.flatMap((/** @type {any} */ scenario) => scenario.operations.map((/** @type {any} */ op) => [`${board.id}:${op.id}`, op.label])),
  ]));
  const name = (/** @type {any} */ part) => names.get(part.operation ? `${part.card}:${part.operation}` : part.card);
  const stepText = spatial.program.map((/** @type {any[]} */ step) => step.map(({ from, to }) => `${name(from)} → ${name(to)}`).join(' · '));
  return {
    flat, spatial, spatialCatalog: pageCatalog(kinds), selection: spatial.selection, screen,
    stories: screen.states.filter((/** @type {any} */ state) => state.set.flow),
    story: chosen?.id, stepText, outcome: assembly.outcomes.find((/** @type {any} */ outcome) => outcome.flow === chosen?.id),
  };
}
