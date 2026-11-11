// @ts-check
/**
 * Ring 0 behavior: dependency direction. Foundations never depend on variability:
 *   - src/lib/**, src/store/**, src/generated/** never import src/content/** or src/views/** at runtime
 *     (JSDoc type-only imports live in comments and are allowed)
 *   - src/server/** never imports src/content/** or src/views/**: content is injected by the
 *     composition root (src/app.js) and views are loaded by path
 *   - src/lib/**, src/store/**, src/generated/** never import src/server/** (lower rings don't reach up)
 *   - none of lib, store, generated or server reaches content or views TRANSITIVELY either
 *   - src/lib/** never reaches src/policy/** (policy values are injected, so lib stays policy-free)
 *   - page modules never import other page modules (shared pieces live in views/ or content/)
 *   - nothing under src/ imports scripts/ or test/ (the production image ships src/ only)
 *   - the SideFX API client (src/sfx-api/**) is a foundation too: it never reaches content, views, server or
 *     policy; only the composition root imports it (everything else receives it injected), and only it
 *     imports the API's contracts (src/generated/sfx-api.js), so no other module can call the API
 *     (docs/sfx-api-integration-plan.md H1–H3; G1 extension approved 2026-11-11)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../../src/config.js';

const SRC = path.join(ROOT_DIR, 'src');

/** @param {string} dir @returns {string[]} */
const jsFiles = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? jsFiles(p) : /\.(m?js)$/.test(e.name) ? [p] : [];
  });

/** Repo-relative, forward slashes. @param {string} file */
const rel = (file) => path.relative(ROOT_DIR, file).split(path.sep).join('/');

/**
 * Runtime import specifiers of a module: static imports, re-exports and string-literal dynamic
 * imports. Comments are stripped first, so JSDoc `import('...')` type references don't count.
 * @param {string} source
 */
function runtimeImports(source) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const specs = [];
  // The import/export clause never contains quotes or semicolons, so it can't run into the next statement.
  for (const m of code.matchAll(/^\s*(?:import|export)\s+(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]/gm)) specs.push(m[1]);
  for (const m of code.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)) specs.push(m[1]);
  return specs;
}

/** Every runtime import edge between repo files: [from, to] (repo-relative). */
function edges() {
  const out = [];
  for (const file of [...jsFiles(SRC), path.join(ROOT_DIR, 'server.js')]) {
    for (const spec of runtimeImports(fs.readFileSync(file, 'utf8'))) {
      if (!spec.startsWith('.')) continue; // node: built-ins (the app has no packages)
      out.push([rel(file), rel(path.resolve(path.dirname(file), spec))]);
    }
  }
  return out;
}

const all = edges();

/** @param {(from: string, to: string) => boolean} bad */
const violations = (bad) => all.filter(([from, to]) => bad(from, to)).map(([from, to]) => `${from} -> ${to}`);

test('the import graph was read (sanity)', () => {
  assert.ok(all.length > 50, `found ${all.length} runtime imports`);
});

test('foundations (lib, store, generated, sfx-api) never import content or views', () => {
  const foundation = /^src\/(lib|store|generated|sfx-api)\//;
  const variable = /^src\/(content|views)\//;
  assert.deepEqual(violations((from, to) => foundation.test(from) && variable.test(to)), []);
});

test('server modules never import content or views (the composition root injects them)', () => {
  const server = /^src\/server\//;
  const variable = /^src\/(content|views)\//;
  assert.deepEqual(violations((from, to) => server.test(from) && variable.test(to)), []);
});

test('foundations never import server modules', () => {
  const foundation = /^src\/(lib|store|generated|sfx-api)\//;
  assert.deepEqual(violations((from, to) => foundation.test(from) && /^src\/server\//.test(to)), []);
});

/** Adjacency list of the runtime import graph. */
const graph = new Map();
for (const [from, to] of all) graph.set(from, [...(graph.get(from) ?? []), to]);

/**
 * Every module reachable from `start` through runtime imports, with the path that reaches it.
 * @param {string} start @returns {Map<string, string[]>} reached module -> import chain
 */
function reachable(start) {
  const seen = new Map([[start, [start]]]);
  const queue = [start];
  while (queue.length) {
    const at = /** @type {string} */ (queue.shift());
    for (const next of graph.get(at) ?? []) {
      if (seen.has(next)) continue;
      seen.set(next, [...(/** @type {string[]} */ (seen.get(at))), next]);
      queue.push(next);
    }
  }
  return seen;
}

/** @param {RegExp} fromRe @param {RegExp} toRe */
const transitiveViolations = (fromRe, toRe) =>
  [...graph.keys()].filter((f) => fromRe.test(f)).flatMap((f) =>
    [...reachable(f)].filter(([to]) => to !== f && toRe.test(to)).map(([, chain]) => chain.join(' -> ')));

test('foundations and server modules never reach content or views, even transitively', () => {
  // Re-exports and helper modules can smuggle variability into a foundation; the direct-edge rules above
  // would miss that. Ring 0/server code must stay out of the blast radius of content and view changes.
  assert.deepEqual(transitiveViolations(/^src\/(lib|store|generated|server|sfx-api)\//, /^src\/(content|views)\//), []);
});

test('lib and the SideFX API client never depend on policy (policy values are injected by their callers)', () => {
  assert.deepEqual(transitiveViolations(/^src\/(lib|sfx-api)\//, /^src\/policy\//), []);
});

test('only the composition root imports the SideFX API client, and only the client imports its contracts', () => {
  // Everything else receives the client injected (src/app.js), so no module can call the API on its own, and
  // the API's request and answer contracts are used in exactly one place (plan H3: no generic proxy).
  assert.deepEqual(violations((from, to) => /^src\/sfx-api\//.test(to) && !/^src\/sfx-api\//.test(from) && from !== 'src/app.js'), []);
  assert.deepEqual(violations((from, to) => to === 'src/generated/sfx-api.js' && !/^src\/sfx-api\//.test(from)), []);
});

test('page modules never import other page modules', () => {
  const page = /^src\/views\/pages\//;
  assert.deepEqual(violations((from, to) => page.test(from) && page.test(to)), []);
});

test('the shipped code (server.js, src/) never imports scripts/ or test/', () => {
  assert.deepEqual(violations((from, to) => /^(src\/|server\.js$)/.test(from) && /^(scripts|test)\//.test(to)), []);
});

test('every runtime import resolves to a file', () => {
  assert.deepEqual(violations((_from, to) => !fs.existsSync(path.join(ROOT_DIR, to))), []);
});
