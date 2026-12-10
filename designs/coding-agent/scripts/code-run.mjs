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
 * A program read from a repository (data/repos) runs with every other use case of that repository in the repository's own application,
 * built by its own build under the system's temporary folder (a Spring Boot repository under scripts/code/spring/Harness.java, with Maven:
 * MVN, mvn on the PATH, or the one Maven's wrapper keeps), and is current while no file of the repository has changed. A repository that runs
 * under Node (run.harness) has each member a capability stands in for run in this process, on its examples, called with its parameters; and
 * the repository's own tests (run.tests) run twice under the system's temporary folder: on the code as it is, and on the code with those
 * members replaced by calls of their capabilities (js/replace.js), the runner the platform would publish stood in for by one that runs each
 * circuit at its pinned revision with this design's engine (scripts/programs.mjs runnerOf). What each test did both times is kept under the
 * repository (repos), with the digests of every file it ran.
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
import { bundle } from './bundle.mjs';
import { replacedOf } from '../js/replace.js';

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
    deps: Object.fromEntries(Object.entries(P.entry.deps ?? {}).map(([name, step]) => {
      const a = ex.answers[step], call = P.calls.find((/** @type {any} */ c) => c.step === step);
      return [name, { answer: a?.from ? sourceAt(a.from) : a ?? null, ...(call?.gives ? { gives: call.gives } : {}), ...(call?.raises ? { raises: call.raises } : {}) }];
    })),
  }));
  const req = { file, entry: P.entry.name ?? P.entry.member, ...(P.entry.params ? { params: P.entry.params } : {}), cases };
  const got = await harness(req);
  return { file: P.file, digest: digestOf(text), runtime: got.runtime, observed: got.results };
}

/** Every file of a repository, by its path from the design and its digest: a repository run is current while none of them changed. @param {string} root */
function filesOf(root) {
  /** @type {Record<string, string>} */
  const out = {};
  const walk = (/** @type {string} */ dir) => {
    for (const e of fs.readdirSync(path.join(DESIGN, dir), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const rel = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(rel); else out[rel] = digestOf(fs.readFileSync(path.join(DESIGN, rel), 'utf8'));
    }
  };
  walk(root);
  return out;
}

/** Maven, where the build is a pom.xml: MVN when it is set, else mvn on the PATH, else the newest one Maven's wrapper keeps under ~/.m2. */
function mavenOf() {
  if (process.env.MVN) return process.env.MVN;
  const win = process.platform === 'win32', name = win ? 'mvn.cmd' : 'mvn';
  for (const dir of (process.env.PATH ?? '').split(path.delimiter)) if (dir && fs.existsSync(path.join(dir, name))) return path.join(dir, name);
  const dists = path.join(os.homedir(), '.m2/wrapper/dists');
  const found = fs.existsSync(dists) ? fs.readdirSync(dists).filter((d) => d.startsWith('apache-maven-')).sort().reverse()
    .flatMap((d) => fs.readdirSync(path.join(dists, d)).map((h) => path.join(dists, d, h, 'bin', name))).filter((p) => fs.existsSync(p)) : [];
  if (!found.length) throw new Error('no Maven: set MVN, put mvn on the PATH, or run the repository\'s own ./mvnw once');
  return found[0];
}
/** A command a shell runs (Windows runs a .cmd only through one), each argument quoted. @param {string} cmd @param {string[]} args @param {string} cwd */
function shell(cmd, args, cwd) {
  const q = (/** @type {string} */ s) => (/[\s"]/.test(s) ? `"${s.replace(/"/g, '\\"')}"` : s);
  const r = spawnSync([cmd, ...args].map(q).join(' '), { shell: true, encoding: 'utf8', cwd, maxBuffer: 64 << 20 });
  if (r.status !== 0) throw new Error(`${path.basename(cmd)} failed\n${r.stdout}\n${r.stderr}`);
  return r.stdout;
}

/**
 * What a case starts from, read from the example's own answers the way the code reads them: the rows each call that reads a table was
 * answered with (a shared capability's calls through its answers too), the database down where a read failed, and the answer the remote
 * end gives where the code calls one over HTTP.
 * @param {Record<string, any>} byId @param {any} P @param {any} answers @param {{ seed: Record<string, any[]>, down: boolean, http: any }} into
 */
function startOf(byId, P, answers, into) {
  for (const c of P.calls) {
    const a = answers?.[c.step];
    if (a == null) continue;
    if (c.binds === 'group') { startOf(byId, byId[c.capability], a, into); continue; }
    if (a.status === 'FAILED') into.down = true;
    if (c.table && Array.isArray(a.value)) for (const row of a.value) {
      const rows = (into.seed[c.table] ??= []);
      if (!rows.some((r) => JSON.stringify(r) === JSON.stringify(row))) rows.push(row);
    }
    if (c.capability === 'http-exchange') into.http = { statusCode: a.statusCode, contentType: a.contentType, body: a.body };
  }
  return into;
}

/**
 * Every use case of a repository run in its own application at once (scripts/code/spring/Harness.java): the repository copied under the
 * system's temporary folder, built by its own build, and started once with an in-memory database its own schema makes, each example a case.
 * @param {any} R the repository (data/repos) @param {any[]} programs its programs
 */
async function runRepo(R, programs) {
  const work = path.join(BUILT, 'repo', R.id), src = path.join(work, 'src'), harness = path.join(work, 'harness'), cpFile = path.join(work, 'cp.txt');
  fs.rmSync(work, { recursive: true, force: true });
  fs.cpSync(path.join(DESIGN, R.root), src, { recursive: true });
  shell(mavenOf(), ['-q', '-B', '-DskipTests', 'compile', 'dependency:build-classpath', `-Dmdep.outputFile=${cpFile}`, '-Dmdep.includeScope=runtime'], src);
  const cp = [path.join(src, 'target/classes'), fs.readFileSync(cpFile, 'utf8').trim()].join(path.delimiter);
  run('javac', ['-parameters', '-encoding', 'UTF-8', '-cp', cp, '-d', harness, path.join(CODE, 'spring/Harness.java')]);
  const byId = Object.fromEntries(programs.map((P) => [P.id, P]));
  const schema = fs.readFileSync(path.join(DESIGN, R.root, R.run.schema), 'utf8');
  const req = {
    application: R.run.application,
    tables: [...schema.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?([A-Za-z_][A-Za-z0-9_]*)/gi)].map((m) => m[1]),
    supplierProperty: R.run.remote.property,
    supplierPath: R.run.remote.path,
    properties: R.run.properties,
    cases: R.programs.flatMap((/** @type {string} */ id) => {
      const P = byId[id];
      const entry = P.entry.trigger === 'route' ? { trigger: 'route', method: P.entry.verb, path: P.entry.path } : { trigger: P.entry.trigger, class: P.entry.class, method: P.entry.member };
      return P.examples.map((/** @type {any} */ ex) => ({ program: id, id: ex.id, entry, args: ex.args, ...startOf(byId, P, ex.answers, { seed: {}, down: false, http: null }) }));
    }),
  };
  const got = JSON.parse(run('java', ['-cp', [harness, cp].join(path.delimiter), 'Harness'], JSON.stringify(req)));
  const files = filesOf(R.root);
  return Object.fromEntries(programs.map((P) => [P.id, { file: P.file, digest: files[P.file], files, runtime: got.runtime, observed: got.results[P.id] ?? {} }]));
}

/** What node:test said of each test of a run, from its TAP: every top-level test by its name, and whether it passed. @param {string} tap */
const testsOf = (tap) => [...tap.matchAll(/^(not )?ok \d+ - (.+)$/gm)].map((m) => ({ name: m[2].trim(), ok: !m[1] }));

/**
 * A Node repository's own tests, run on its code as it is and on its code with the members its capabilities stand in for replaced by calls of
 * them, each copy under the system's temporary folder. The runner the replacement imports is the platform's to publish (a need); here it is
 * one that runs each circuit at its pinned revision with this design's engine.
 * @param {any} R
 */
function testRepo(R) {
  const D = bundle(), B = D.repos[R.id], n = B.revisions.at(-1).n, reading = B.readings[n];
  const pins = Object.fromEntries(R.programs.map((/** @type {string} */ id) => { const at = B.revisions.at(-1).programs[id]; return [id, { revision: at, digest: D.programs[id].built.revisions[at].digest }]; }));
  const rep = replacedOf(B, reading, B.files, D.profiles, D.programs, pins);
  const runner = `${R.root}/${R.replace.runner}`;
  const engine = pathToFileURL(path.join(DESIGN, 'scripts/programs.mjs')).href;
  const shim = `// This design's stand-in for the platform's runner: each circuit at its pinned revision, run by the design's engine.\nimport { readFileSync } from 'node:fs';\nimport { runnerOf } from '${engine}';\nconst pins = JSON.parse(readFileSync(new URL('./${R.replace.pins.split('/').pop()}', import.meta.url), 'utf8'));\nconst ids = ${JSON.stringify(Object.fromEntries(R.programs.map((/** @type {string} */ id) => [D.programs[id].specification.capability.id, id])))};\nconst run = runnerOf();\n// An outcome the code raised as an error, as its pin names it, is raised again, with the message the circuit carries.\nexport const capability = (id) => (input) => { const r = run(ids[id], pins[id].revision, input), as = pins[id].raises?.[r.status]; if (as) throw new (globalThis[as] ?? Error)(r.message); return r; };\n`;
  /** @param {string} name @param {Record<string, string>} changed */
  const runTests = (name, changed) => {
    const work = path.join(BUILT, 'tests', R.id, name);
    fs.rmSync(work, { recursive: true, force: true });
    fs.cpSync(path.join(DESIGN, R.root), work, { recursive: true });
    for (const [f, text] of Object.entries(changed)) fs.writeFileSync(path.join(work, f.slice(R.root.length + 1)), f === runner ? shim : text);
    const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...R.run.tests], { cwd: work, encoding: 'utf8', maxBuffer: 64 << 20 });
    const tests = testsOf(r.stdout);
    if (!tests.length) throw new Error(`${R.id}: no tests ran on the code ${name}\n${r.stdout}\n${r.stderr}`);
    return tests;
  };
  return { runtime: `Node ${process.version.slice(1)}`, files: filesOf(R.root), tests: R.run.tests, code: runTests('as-is', {}), replaced: runTests('replaced', rep.files), pins };
}

/** Run the programs named (all with none) and write what each returned. @param {string[]} only */
export async function codeRun(only = []) {
  const programs = fs.readdirSync(path.join(DESIGN, 'data/programs')).filter((f) => f.endsWith('.json')).sort().map((f) => readJson(path.join(DESIGN, 'data/programs', f)));
  const keptAll = fs.existsSync(OUT) ? readJson(OUT) : { programs: {}, repos: {} };
  const kept = keptAll.programs;
  /** @type {Record<string, any>} */
  const repoOut = { ...(keptAll.repos ?? {}) };
  /** @type {Record<string, any>} */
  const out = {};
  const repos = Object.fromEntries(fs.readdirSync(path.join(DESIGN, 'data/repos')).filter((f) => f.endsWith('.json')).map((f) => readJson(path.join(DESIGN, 'data/repos', f))).map((R) => [R.id, R]));
  /** @type {Record<string, any>} */
  const ranRepo = {};
  for (const P of programs) {
    // A repository's use cases run together in its one application: naming any of them runs them all.
    const mates = P.repo ? programs.filter((Q) => Q.repo === P.repo) : [P];
    if (only.length && !mates.some((Q) => only.includes(Q.id))) { if (kept[P.id]) out[P.id] = kept[P.id]; continue; }
    const t0 = Date.now();
    if (P.repo && repos[P.repo].run.harness === 'node') out[P.id] = { ...(await runProgram(P)), files: filesOf(repos[P.repo].root) };
    else if (P.repo) out[P.id] = (ranRepo[P.repo] ??= await runRepo(repos[P.repo], mates))[P.id];
    else out[P.id] = await runProgram(P);
    const n = Object.keys(out[P.id].observed).length, raised = Object.values(out[P.id].observed).filter((/** @type {any} */ x) => x.raised).length;
    console.log(`✓ ${P.id}: ${P.file} on ${n} examples under ${out[P.id].runtime}, ${raised} raised (${Date.now() - t0} ms)`);
  }
  // Written first, so the replaced code's runner reads what the members returned when it builds the circuits; then each Node repository's tests.
  const write = () => fs.writeFileSync(OUT, `${JSON.stringify({ $schema: '../contracts/code-runs.draft.schema.json', about: 'What each attached code file returned or raised on each of its program\'s examples, run in its own language by scripts/code-run.mjs, under the digest of the file it ran and the runtime that ran it; and what each Node repository\'s own tests did on its code as it is and with its capabilities standing in. Written by that tool, never by hand.', programs: out, repos: repoOut }, null, 2)}\n`);
  write();
  for (const R of Object.values(repos).filter((x) => x.run.harness === 'node' && (!only.length || x.programs.some((/** @type {string} */ id) => only.includes(id))))) {
    repoOut[R.id] = testRepo(R);
    const t = repoOut[R.id];
    console.log(`✓ ${R.id}: its own tests, ${t.code.filter((/** @type {any} */ x) => x.ok).length} of ${t.code.length} on the code, ${t.replaced.filter((/** @type {any} */ x) => x.ok).length} of ${t.replaced.length} with its capabilities standing in`);
  }
  write();
  console.log(`wrote ${path.relative(ROOT, OUT).replace(/\\/g, '/')}`);
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) await codeRun(process.argv.slice(2));
