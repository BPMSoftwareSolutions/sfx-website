// No frozen panels (docs/sdlc.md): the page's panels (data/view.json `panels`, keyed by the page's data-panels) resize by their edge
// through the designs' one splitter.
import { resizable } from '../circuit-maintenance/js/splitter.js';

const { panels } = await (await fetch(new URL('data/view.json', import.meta.url))).json();
resizable(document.body, panels[document.body.dataset.panels], { key: 'scene-builder.panels', words: panels.words });
