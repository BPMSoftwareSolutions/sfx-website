// @ts-check
/**
 * What each attached code file really returns: runs every program's function (data/programs) on each of its examples in the file's own
 * language, with each outside call answered by the example's simulated answer the way the code's own client reads it, and keeps what came
 * back in data/code-runs.json, under the file's digest and the runtime that ran it. The circuit is checked against these (scripts/check.mjs:
 * a file changed since it was run is a finding), so nothing the code returns is ever typed. Calls no model and no network: the answers are
 * the examples'.
 *
 *   node designs/coding-agent/scripts/code-run.mjs                 run every program and write data/code-runs.json
 *   node designs/coding-agent/scripts/code-run.mjs triage-ticket   run one program, keeping the others as they are
 *
 * Each language runs under its harness (scripts/code/): a Node file in this process, a Python file with `python -I -B`, a C# file built beside
 * scripts/code/csharp/Program.cs with `dotnet build` and run with `dotnet`, and a Java file compiled beside scripts/code/java/Harness.java with
 * `javac -parameters` and run with `java`. What a build makes goes under the system's temporary folder, and nothing is written beside the file
 * or into the repository but data/code-runs.json. Each needs its runtime on the PATH: Node 20, Python 3, the .NET 10 SDK and a JDK 21.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runCases } from './code/run-node.mjs';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(DESIGN, '../..');
const OUT = path.join(DESIGN, 'data/code-runs.json');
const BUILT = path.join(os.tmpdir(), 'sfx-coding-agent-code-run');
const CODE = path.join(DESIGN, 'scripts/code');
/** A command run to its end, its output answered. @param {string} cmd @param {string[]} args @param {string} [input] */
function run(cmd, args, input) {
  const r = spawnSync(cmd, args, { input, encoding: 'utf8', cwd: DESIGN, maxBuffer: 64 << 20 });
  if (r.status !== 0) throw new Error(`${cmd} ${args[0]} failed\n${r.stderr || r.stdout || r.error}`);
  return r.stdout;
}
/** The harness each language runs under: the request in, what came back out. @type {Record<string, (req: any) => Promise<any>>} */
const HARNESS = {
  node: runCases,
  python: async (req) => JSON.parse(run('python', ['-I', '-B', path.join(CODE, 'run_python.py')], JSON.stringify(req))),
  csharp: async (req) => {
    const out = path.join(BUILT, 'csharp');
    run('dotnet', ['build', path.join(CODE, 'csharp/Harness.csproj'), `-p:Attached=${req.file}`, '--artifacts-path', out, '-nologo', '-v', 'q']);
    return JSON.parse(run('dotnet', [path.join(out, 'bin/Harness/debug/Harness.dll')], JSON.stringify(req)));
  },
  java: async (req) => {
    const out = path.join(BUILT, 'java');
    fs.rmSync(out, { recursive: true, force: true });
    run('javac', ['-parameters', '-d', out, path.join(CODE, 'java/Harness.java'), req.file]);
    return JSON.parse(run('java', ['-cp', out, 'Harness'], JSON.stringify(req)));
  },
};

const readJson = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const at = (/** @type {any} */ doc, /** @type {string} */ p) => (!p ? doc : p.split('/').slice(1).map((k) => k.replace(/~1/g, '/').replace(/~0/g, '~')).reduce((o, k) => o?.[k], doc));
/** The digest of a file's text, as the pages take it (circuit maintenance's js/declaration.js sha256). @param {string} text */
export const digestOf = (text) => `sha256:${crypto.createHash('sha256').update(text, 'utf8').digest('hex')}`;

const sources = Object.fromEntries(readJson(path.join(DESIGN, 'data/sources.json')).sources.map((/** @type {any} */ s) => [s.id, s]));
/** An answer read from a source by reference: name#/pointer. @param {string} ref */
function sourceAt(ref) {
  const [name, p] = ref.split('#'), s = sources[name];
  if (!s) throw new Error(`no source ${name}`);
  return at(at(readJson(path.join(ROOT, s.path)), s.pointer ?? ''), p);
}

/** One program run on every example. @param {any} P */
async function runProgram(P) {
  const harness = HARNESS[P.language];
  if (!harness) throw new Error(`${P.id}: no harness for ${P.language}`);
  const file = path.join(DESIGN, P.file), text = fs.readFileSync(file, 'utf8');
  const cases = P.examples.map((/** @type {any} */ ex) => ({
    id: ex.id,
    args: ex.args,
    deps: Object.fromEntries(Object.entries(P.entry.deps).map(([name, step]) => {
      const a = ex.answers[step], call = P.calls.find((/** @type {any} */ c) => c.step === step);
      return [name, { answer: a?.from ? sourceAt(a.from) : a ?? null, ...(call?.gives ? { gives: call.gives } : {}), ...(call?.raises ? { raises: call.raises } : {}) }];
    })),
  }));
  const req = { file, entry: P.entry.name, cases };
  const got = await harness(req);
  return { file: P.file, digest: digestOf(text), runtime: got.runtime, observed: got.results };
}

/** Run the programs named (all with none) and write what each returned. @param {string[]} only */
export async function codeRun(only = []) {
  const programs = fs.readdirSync(path.join(DESIGN, 'data/programs')).filter((f) => f.endsWith('.json')).sort().map((f) => readJson(path.join(DESIGN, 'data/programs', f)));
  const kept = fs.existsSync(OUT) ? readJson(OUT).programs : {};
  /** @type {Record<string, any>} */
  const out = {};
  for (const P of programs) {
    if (only.length && !only.includes(P.id)) { if (kept[P.id]) out[P.id] = kept[P.id]; continue; }
    const t0 = Date.now();
    out[P.id] = await runProgram(P);
    const n = Object.keys(out[P.id].observed).length, raised = Object.values(out[P.id].observed).filter((/** @type {any} */ x) => x.raised).length;
    console.log(`✓ ${P.id}: ${P.file} on ${n} examples under ${out[P.id].runtime}, ${raised} raised (${Date.now() - t0} ms)`);
  }
  fs.writeFileSync(OUT, `${JSON.stringify({ $schema: '../contracts/code-runs.draft.schema.json', about: 'What each attached code file returned or raised on each of its program\'s examples, run in its own language by scripts/code-run.mjs, under the digest of the file it ran and the runtime that ran it. Written by that tool, never by hand.', programs: out }, null, 2)}\n`);
  console.log(`wrote ${path.relative(ROOT, OUT).replace(/\\/g, '/')}`);
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) await codeRun(process.argv.slice(2));
