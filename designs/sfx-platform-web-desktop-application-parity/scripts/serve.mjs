// @ts-check
/**
 * Serves the web and desktop parity design on this machine only (127.0.0.1): the workspace layer's own server (designs/workspace-layer/scripts/serve.mjs)
 * with this design's folder as its root, so the review page and every screen (today, the shell, the contract) are built when asked for from this
 * design's data (data/layer.json, data/blocks, data/workspaces, and the documents they read) with that layer's contracts, renderer, runtime and hooks.
 * Nothing is written for a page; data is read on every request and --watch restarts on a change to the engine's code. Ctrl+C stops it. It reads
 * nothing from the estate and nothing from sfx-platform.
 *
 *   node --watch designs/sfx-platform-web-desktop-application-parity/scripts/serve.mjs [--port <port>]   then open the address it prints (default 4188)
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { start } from '../../workspace-layer/scripts/serve.mjs';
import { loadLayer } from '../../workspace-layer/scripts/layer.mjs';

/** This design's folder. */
export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2), at = args.indexOf('--port');
  const s = await start(at >= 0 ? Number(args[at + 1]) : 4188, DESIGN);
  const L = loadLayer(DESIGN);
  console.log(`${L.words.title}: ${s.url} (Ctrl+C stops it)`);
  for (const id of Object.keys(L.workspaces)) console.log(`  ${s.url}workspaces/${id}`);
}
