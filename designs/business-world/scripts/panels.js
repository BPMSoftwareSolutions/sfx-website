// No frozen panels: every panel these pages draw (the app's sidebar, the stage's inspector) is resized, hidden and brought back by the one
// splitter the designs share (designs/circuit-maintenance/js/splitter.js), from the panels data/stage.json declares and the words of
// data/words.json (group panels). Loaded last on every page; a page served over file:// keeps its panels at their declared sizes.
(() => {
  'use strict';
  const W = window.SFXBusinessWorld;
  import('../../circuit-maintenance/js/splitter.js')
    .then(({ resizable }) => resizable(document.body, W.stage.panels, { key: 'business-world.panels', words: W.words.panels }))
    .catch(() => {});
})();
