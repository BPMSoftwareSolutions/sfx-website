// @ts-check
/**
 * Everything the ontology maintenance design holds, checked in seconds with no browser and no estate: the workspace layer's own check
 * (designs/workspace-layer/scripts/check.mjs) run with this design's folder as its root, so its layer, block types, workspaces, stylesheet and words
 * are held to that layer's contracts and rules, and every document its workspaces read (data/layer.json documents) to its draft contract here;
 * then the documents the lay-out tool computes with no read (the trend charts, the identity map) compared with what it lays out now
 * (scripts/ontology.mjs --check). Prints what it finds, one line each, and exits 1 when anything is found.
 *
 *   node designs/ontology-maintenance/scripts/check.mjs
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { check } from '../../workspace-layer/scripts/check.mjs';
import { DESIGN } from './serve.mjs';

const found = await check(DESIGN);
const laid = spawnSync(process.execPath, [path.join(DESIGN, 'scripts', 'ontology.mjs'), '--check'], { stdio: 'inherit' });
process.exit(found || laid.status ? 1 : 0);
