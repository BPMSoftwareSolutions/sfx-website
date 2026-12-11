// The panels a design's page declares (the panels block's hidden list, from the design's data/panels under
// designs/circuit-maintenance/contracts/panels.draft.schema.json), handed to the one splitter the designs share
// (designs/circuit-maintenance/js/splitter.js, served beside this design), and again after every redraw: no panel is frozen.
(() => {
  const list = document.querySelector('[data-panels]');
  if (!list) return;
  const num = (/** @type {string | undefined} */ v) => Number(v);
  const panels = [...list.querySelectorAll('[data-panel-id]')].map((/** @type {any} */ p) => ({ id: p.dataset.panelId, selector: p.dataset.panelSelector, edge: p.dataset.panelEdge, variable: p.dataset.panelVariable, min: num(p.dataset.panelMin), max: num(p.dataset.panelMax), size: num(p.dataset.panelSize) }));
  const o = { key: list.getAttribute('data-panels'), words: { handle: list.getAttribute('data-panels-handle'), collapsed: '' } };
  import('/designs/circuit-maintenance/js/splitter.js').then(({ resizable }) => {
    const run = () => resizable(document.documentElement, panels, o);
    run();
    new MutationObserver(run).observe(document.body, { childList: true, subtree: true });
  });
})();
