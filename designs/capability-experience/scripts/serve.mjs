// @ts-check
/**
 * Serves the capability experience design on this machine only (127.0.0.1): the workspace layer's own server (designs/workspace-layer/scripts/serve.mjs)
 * with this design's folder as its root, so the run as the person lives it, each capability's UI/UX contract beside its circuit and the vocabulary are
 * built when asked for from this design's data (data/layer.json, data/blocks, data/workspaces, and the documents they read: data/kinds,
 * data/experiences, data/timelines, data/stages, and the capability console design's capabilities, by reference). Before it serves, that server reads
 * each run's output where the estate retains it with the reader data/layer.json live names (scripts/live.mjs, the owner's `sfx login` session) and
 * holds the values its stage shows in memory; without a session every value says it was not read, and why. Nothing is written. Ctrl+C stops it.
 *
 *   node designs/capability-experience/scripts/serve.mjs [--port <port>]   then open the address it prints (default port 4185)
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { start } from '../../workspace-layer/scripts/serve.mjs';
import { loadLayer } from '../../workspace-layer/scripts/layer.mjs';

/** This design's folder. */
export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2), at = args.indexOf('--port');
  const s = await start(at >= 0 ? Number(args[at + 1]) : 4185, DESIGN);
  const L = loadLayer(DESIGN);
  console.log(`${L.words.title}: ${s.url} (Ctrl+C stops it)`);
  for (const d of /** @type {{ file: string }[]} */ (L.layer.live ?? [])) { const doc = L.read(d.file); console.log(`  ${d.file}: ${doc.read ? `${Object.keys(doc.values).length} values read from run ${doc.read.run}` : `not read: ${doc.because}`}`); }
  for (const id of Object.keys(L.workspaces)) console.log(`  ${s.url}workspaces/${id}`);
}
