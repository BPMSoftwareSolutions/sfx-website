// @ts-check
/**
 * A design's own server, run for Workbench › Designs (src/server/workbench/design-host.js) exactly as `node <server> <args>` runs it, and
 * stopped when the app that started it stops: the app holds this process's standard input, and when the app ends, by any means, that input
 * closes and so does this process. The server is imported with the arguments it would have had, so its own check that it was run directly
 * holds as it would.
 *
 *   node src/server/workbench/design-child.js <a design's server, e.g. designs/<name>/scripts/serve.mjs> [its arguments]
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [entry, ...rest] = process.argv.slice(2);
if (!entry) {
  console.error('usage: node src/server/workbench/design-child.js <a design\'s server> [its arguments]');
  process.exit(2);
}
const file = path.resolve(entry);
process.argv = [process.argv[0], file, ...rest];
process.stdin.on('end', () => process.exit(0));
process.stdin.on('error', () => process.exit(0));
process.stdin.resume();
await import(pathToFileURL(file).href);
