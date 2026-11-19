// @ts-check
/**
 * Retain a course's pinned source in the image (designs/learning-studio, INTEGRATION.md v0.6): for every file the
 * Learning Studio's catalog declares (content/workbench-learning-catalog, the interactive course's source.files), read its exact bytes at
 * the course's pinned revision from a local checkout of the course's repository, resolve its qualified digest from
 * those bytes, and write the retained objects by digest (src/content/workbench-learning-sources.json) and each file's
 * digest into the catalog. A digest is never typed by hand: it is resolved here from the bytes the reader will draw.
 *
 *   node scripts/learning/retain-sources.mjs [<checkout>]      default checkout: ../sfx-springboot beside this repository
 *
 * Reads only the declared paths at the declared revision (git show <revision>:<path>); a path the catalog does not
 * declare is never read. Run it after changing the course's revision or its files, then the contract generation check.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourceDigest } from '../../src/lib/learning-sources.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CATALOG = path.join(ROOT, 'src/content/workbench-learning-catalog.json');
const SOURCES = path.join(ROOT, 'src/content/workbench-learning-sources.json');
const POLICY = path.join(ROOT, 'src/policy/learning-source.json');

const checkout = path.resolve(process.argv[2] ?? path.join(ROOT, '../sfx-springboot'));
const catalog = JSON.parse(fs.readFileSync(CATALOG, 'utf8'));
const { maxBytes } = JSON.parse(fs.readFileSync(POLICY, 'utf8'));
const { revision, files } = catalog.courses.find((/** @type {any} */ c) => c.maturity === 'interactive-lesson').source;

/** @type {Record<string, string>} */
const objects = {};
for (const file of files) {
  if (file.path.split('/').some((/** @type {string} */ segment) => !/^[A-Za-z0-9_][A-Za-z0-9._-]*$/.test(segment))) throw new Error(`Not a course path: ${file.path}`);
  const bytes = execFileSync('git', ['-C', checkout, 'show', `${revision}:${file.path}`], { maxBuffer: maxBytes + 1 });
  if (bytes.length > maxBytes) throw new Error(`${file.path} is ${bytes.length} bytes, over the reader's bound of ${maxBytes}`);
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  if (Buffer.compare(Buffer.from(text, 'utf8'), bytes) !== 0) throw new Error(`${file.path} does not round-trip as UTF-8`);
  file.digest = sourceDigest(text);
  objects[file.digest] = text;
}

fs.writeFileSync(SOURCES, JSON.stringify({ $schema: '../../contracts/editor/content/workbench-learning-sources.schema.json', objects }, null, 2) + '\n');
fs.writeFileSync(CATALOG, JSON.stringify(catalog, null, 2) + '\n');
console.log(`Retained ${files.length} files at ${revision.slice(0, 12)}: ${Object.values(objects).reduce((n, t) => n + Buffer.byteLength(t, 'utf8'), 0)} bytes.`);
