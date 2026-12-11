// No frozen panels (docs/sdlc.md): every screen's panels (panels.json, from data/panels.json) resize by their edge through the designs'
// one splitter. render.mjs copies this beside the screens.
import { resizable } from '../../circuit-maintenance/js/splitter.js';

const { words, panels } = await (await fetch(new URL('panels.json', import.meta.url))).json();
resizable(document.body, panels, { key: 'learning-studio-enterprise.panels', words });
