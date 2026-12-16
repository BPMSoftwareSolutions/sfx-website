// @ts-check
/**
 * Everything the capability experience design holds, checked in seconds with no browser and no estate: the workspace layer's own check
 * (designs/workspace-layer/scripts/check.mjs) with this design's folder as its root, so its layer, block types, workspaces, stylesheet and words are held
 * to that layer's contracts and rules and every document its workspaces read to its draft contract; then every UI/UX contract held to its capability,
 * its scenario circuit, the kept runs and the vocabulary (scripts/align.mjs); and every derived contract and laid-out stage held to what its data
 * derives and lays out (scripts/derive.mjs --check, scripts/stage.mjs --check); and the repair agent's dock on every page
 * of the walk (scripts/dock-check.mjs). Prints what it finds, one line each, and exits 1 when anything is found.
 *
 *   node designs/capability-experience/scripts/check.mjs
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { check } from '../../workspace-layer/scripts/check.mjs';
import { DESIGN } from './serve.mjs';
import { load } from './model.mjs';
import { align } from './align.mjs';
import { panelsHold } from '../../capability-maintenance/scripts/panels-check.mjs';
import { dockHolds } from './dock-check.mjs';
import { hold } from './dock.mjs';
import { held } from '../../workspace-layer/scripts/layer.mjs';
import { holdIntegration, integrationHolds } from '../../../docs/integration/scripts/coverage.mjs';

let failed = (await check(DESIGN)) ? 1 : 0;
const A = align(load());
for (const p of A.problems) console.log(`align: ${p}`);
console.log(`align: ${A.problems.length ? `${A.problems.length} problems` : 'every UI/UX contract aligns with its capability, its circuit and the kept runs'}`);
if (A.problems.length) failed = 1;
for (const tool of ['derive.mjs', 'stage.mjs']) {
  try { execFileSync(process.execPath, [path.join(DESIGN, 'scripts', tool), '--check'], { stdio: 'inherit' }); console.log(`${tool}: every document is what its data makes`); }
  catch { failed = 1; }
}
// The panels as the server draws them: with the docks it holds (data/layer.json live).
held.set('designs/capability-experience/live/docks.json', hold());
if (panelsHold(DESIGN)) failed = 1;
held.delete('designs/capability-experience/live/docks.json');
if (dockHolds()) failed = 1;
// The plans written for sfx-platform follow this design: their maps, sections, facts, needs tables and references (docs/integration/README.md).
if (!integrationHolds()) failed = 1;
process.exit(failed);
