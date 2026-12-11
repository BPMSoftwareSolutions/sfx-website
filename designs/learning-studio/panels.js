// The studio's panels resize by their edge (docs/sdlc.md, No frozen panels): the designs' one splitter over panels.json.
import { resizable } from '../circuit-maintenance/js/splitter.js';

const { words, panels } = await (await fetch(new URL('panels.json', import.meta.url))).json();
resizable(document.body, panels, { key: 'learning-studio.panels', words });
