// @ts-check
/**
 * Everything the parity design holds, checked in seconds with no browser, no estate and nothing of sfx-platform read: the workspace layer's own
 * check (designs/workspace-layer/scripts/check.mjs) run with this design's folder as its root, so its layer, block types, workspaces, stylesheet and
 * words are held to that layer's contracts and rules, and every document its workspaces read (data/layer.json documents) to its draft contract here;
 * then the parity check itself (scripts/parity.mjs --check): the navigation's own rules, the shells, every observed page of this design in both
 * apps' frames held to the navigation, and the documents it lays out compared with what it lays out now. Prints what it finds, one line each, and
 * exits 1 when anything is found.
 *
 *   node designs/sfx-platform-web-desktop-application-parity/scripts/check.mjs
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { check } from '../../workspace-layer/scripts/check.mjs';
import { DESIGN } from './serve.mjs';
import { panelsHold } from '../../capability-maintenance/scripts/panels-check.mjs';
import { holdIntegration, integrationHolds } from '../../../docs/integration/scripts/coverage.mjs';

const found = await check(DESIGN);
const parity = spawnSync(process.execPath, [path.join(DESIGN, 'scripts', 'parity.mjs'), '--check'], { stdio: 'inherit' });
const frozen = panelsHold(DESIGN);
// The plans written for sfx-platform follow this design: their maps, sections, facts, needs tables and references (docs/integration/README.md).
const plans = integrationHolds();
process.exit(found || parity.status || frozen || !plans ? 1 : 0);
