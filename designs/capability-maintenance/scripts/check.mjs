// @ts-check
/**
 * Everything the capability console design holds, checked in seconds with no browser and no estate: the workspace layer's own check
 * (designs/workspace-layer/scripts/check.mjs) run with this design's folder as its root, so its layer, block types, workspaces, stylesheet and words
 * are held to that layer's contracts and rules, and every document its workspaces read (data/layer.json documents) to its draft contract here.
 * Prints what it finds, one line each, and exits 1 when anything is found.
 *
 *   node designs/capability-maintenance/scripts/check.mjs
 */
import { check } from '../../workspace-layer/scripts/check.mjs';
import { DESIGN } from './serve.mjs';
import { panelsHold } from './panels-check.mjs';

const found = await check(DESIGN);
process.exit(found || panelsHold(DESIGN) ? 1 : 0);
