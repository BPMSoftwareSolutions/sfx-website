// @ts-check
/**
 * Everything the capability console design holds, checked in seconds with no browser and no estate: the workspace layer's own check
 * (designs/workspace-layer/scripts/check.mjs) run with this design's folder as its root, so its layer, block types, workspaces, stylesheet and words
 * are held to that layer's contracts and rules, and every document its workspaces read (data/layer.json documents) to its draft contract here;
 * every panel resizable (scripts/panels-check.mjs); and the repair agent's dock (scripts/dock.mjs): its repairs repairOf's, its proofs
 * proveRepair's, every approved repair holding, and the dock on every view.
 * Prints what it finds, one line each, and exits 1 when anything is found.
 *
 *   node designs/capability-maintenance/scripts/check.mjs
 */
import { check } from '../../workspace-layer/scripts/check.mjs';
import { DESIGN } from './serve.mjs';
import { panelsHold } from './panels-check.mjs';
import { dockHolds, dockDrawn } from './dock.mjs';
import { holdIntegration, integrationHolds } from '../../../docs/integration/scripts/coverage.mjs';

const found = await check(DESIGN);
const panels = panelsHold(DESIGN), docks = dockHolds() + dockDrawn();
// The plans written for sfx-platform follow this design: their maps, sections, facts, needs tables and references (docs/integration/README.md).
const plans = integrationHolds();
process.exit(found || panels || docks || !plans ? 1 : 0);
