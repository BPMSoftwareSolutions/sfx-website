// @ts-check
/**
 * Serves the ontology maintenance design on this machine only (127.0.0.1): the workspace layer's own server (designs/workspace-layer/scripts/serve.mjs)
 * with this design's folder as its root, so the review page and every screen (findings, explorer, declarations, classification, providers,
 * relationships, vocabulary, generations, consistency, quality trends, change sets) are built when asked for from this design's data (data/layer.json,
 * data/blocks, data/workspaces, and the documents they read) with that layer's contracts, renderer, runtime and hooks. Nothing is written for a page;
 * data is read on every request and --watch restarts on a change to the engine's code. Ctrl+C stops it. It reads nothing from the estate.
 *
 *   node --watch designs/ontology-maintenance/scripts/serve.mjs [--port <port>]   then open the address it prints (default port 4186)
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { start } from '../../workspace-layer/scripts/serve.mjs';
import { loadLayer } from '../../workspace-layer/scripts/layer.mjs';

/** This design's folder. */
export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2), at = args.indexOf('--port');
  const s = await start(at >= 0 ? Number(args[at + 1]) : 4186, DESIGN);
  const L = loadLayer(DESIGN);
  console.log(`${L.words.title}: ${s.url} (Ctrl+C stops it)`);
  for (const id of Object.keys(L.workspaces)) console.log(`  ${s.url}workspaces/${id}`);
}
