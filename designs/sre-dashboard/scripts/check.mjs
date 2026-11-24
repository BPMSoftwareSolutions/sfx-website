// @ts-check
/**
 * Everything the SRE dashboard design holds, checked in seconds with no browser and no estate: the workspace layer's own check
 * (designs/workspace-layer/scripts/check.mjs) run with this design's folder as its root, so its layer, block types, dashboards, signals, charts,
 * stylesheet and words are held to that layer's contracts and rules. Prints what it finds, one line each, and exits 1 when anything is found.
 *
 *   node designs/sre-dashboard/scripts/check.mjs
 */
import { check } from '../../workspace-layer/scripts/check.mjs';
import { DESIGN } from './serve.mjs';

process.exit((await check(DESIGN)) ? 1 : 0);
