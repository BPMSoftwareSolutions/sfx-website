// @ts-check
// Usage: node designs/learning-studio-scene-builder/compose-any.mjs <id> --description-file <file> [--choose]
//
// The Scene Builder's front door: any description, and the scene it calls for. System One reads the description and chooses which of the
// design's grammars it asks for (data/grammars.json: a teaching pattern, a capability estate or a living business), and the chosen
// grammar's composer runs with it (ask.mjs then build.mjs, compose.mjs, or compose-world.mjs), each of which asks the estate what it needs
// and writes its scene. One System One run here, through the installed sfx-api command and the session `sfx login` keeps (estate-cli.mjs):
// no password is asked for and the session is never shown. The choice is recorded in data/grammar/<id>.json with its likelihoods; with
// --choose nothing else runs.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { observe } from './estate-cli.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const readJson = (/** @type {string} */ file) => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
const args = process.argv.slice(2);
const fileArg = args.includes('--description-file') ? args[args.indexOf('--description-file') + 1] : null;
const id = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--description-file');
const stop = (/** @type {string} */ message, code = 1) => { console.error(message); process.exit(code); };
if (!id || !/^[a-z][a-z0-9-]*$/.test(id) || !fileArg) stop('Usage: node designs/learning-studio-scene-builder/compose-any.mjs <id> --description-file <file>', 2);
const file = path.resolve(/** @type {string} */ (fileArg));
const description = fs.readFileSync(file, 'utf8').replace(/\r\n?/g, '\n').trim();

const G = readJson(path.join(here, 'data/grammars.json'));
const validate = new Ajv2020({ allErrors: true, strict: false }).compile(readJson(path.join(here, 'contracts/grammars.schema.json')));
if (!validate(G)) stop(`data/grammars.json breaks its contract: ${JSON.stringify(validate.errors)}`);

// 1. System One chooses the grammar.
const request = { state: { description }, questions: { grammar: { type: 'choice', instructions: G.ask, criteria: Object.fromEntries(Object.entries(G.grammars).map(([k, g]) => [k, /** @type {any} */ (g).says])) } }, model: G.model };
const r = await observe(G.capability, G.namespace, request);
const answer = r.outcome?.answers?.grammar;
if (r.code !== 0 || !r.run || r.outcome?.status !== 'ANSWERED' || !answer?.choice || !G.grammars[answer.choice]) stop(`System One did not choose a grammar (exit ${r.code}${r.run ? `, run ${r.run}` : ''}).\n${r.err.slice(0, 800)}`);
const choice = answer.choice;
console.log(`System One    grammar: ${choice} (run ${r.run}, ${r.seconds}s; ${Object.entries(answer.probabilities ?? {}).sort((a, b) => /** @type {number} */ (b[1]) - /** @type {number} */ (a[1])).map(([k, p]) => `${k} ${Math.round(/** @type {number} */ (p) * 100)}%`).join(', ')})`);
fs.mkdirSync(path.join(here, 'data/grammar'), { recursive: true });
fs.writeFileSync(path.join(here, 'data/grammar', `${id}.json`), `${JSON.stringify({ id, description, run: r.run, choice, probabilities: answer.probabilities ?? null }, null, 2)}\n`);

// 2. The chosen grammar's composer, then its next step when it has one.
if (args.includes('--choose')) process.exit(0);
const fillArg = (/** @type {string} */ a) => a.replace('{id}', id).replace('{description}', description).replace('{file}', file);
for (const step of [G.grammars[choice].run, G.grammars[choice].then].filter(Boolean)) {
  const [script, ...rest] = /** @type {string[]} */ (step);
  console.log(`running       ${script}`);
  const done = spawnSync(process.execPath, [path.join(here, script), ...rest.map(fillArg)], { stdio: 'inherit' });
  if (done.status !== 0) process.exit(done.status ?? 1);
}
