// @ts-check
/**
 * The Craft App Suite as this design pins it (data/suite.json, held to contracts/suite.draft.schema.json), and where each app's CLI is: its
 * environment variable when set, else where scripts/install.mjs puts it. Read by the design's scripts; it runs nothing itself.
 *
 *   import { loadSuite, appOf, cliOf } from './suite.mjs';
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '../..');

/** @param {string} p */
const json = (p) => JSON.parse(fs.readFileSync(path.join(DESIGN, p), 'utf8'));
/** @param {string} template @param {Record<string, string>} vars */
const fill = (template, vars) => template.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? `{${k}}`);

/** The suite's data, held to its contract; a file that breaks it is refused with what was found. */
export function loadSuite() {
  const suite = json('data/suite.json');
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const valid = ajv.compile(json('contracts/suite.draft.schema.json'));
  if (!valid(suite)) throw new Error(`data/suite.json: ${ajv.errorsText(valid.errors, { separator: '; ' })}`);
  return suite;
}

/**
 * One app as installed: its pins, its folder under the suite's home, its zip and digests there, the URL of a file of its release, and its CLI.
 * @param {any} suite @param {string} app
 */
export function appOf(suite, app) {
  const pinned = suite.apps[app];
  if (!pinned) throw new Error(`${app}: the suite pins no such app (${Object.keys(suite.apps).join(', ')})`);
  const vars = { app, repo: pinned.repo, version: pinned.version };
  const folder = path.join(os.homedir(), suite.home.slice(2), fill(suite.release.folder, vars));
  const file = fill(suite.release.asset, vars);
  return {
    ...pinned, app, folder, file,
    zip: path.join(folder, file),
    sums: path.join(folder, suite.release.sums),
    cli: path.join(folder, fill(suite.release.binary, vars)),
    /** @param {string} f */
    url: (f) => fill(suite.release.download, { ...vars, file: f }),
  };
}

/** The CLI a script runs for an app: its environment variable when set, else where install.mjs puts it. @param {any} suite @param {string} app */
export function cliOf(suite, app) {
  const a = appOf(suite, app);
  return process.env[a.cliEnv] || a.cli;
}
