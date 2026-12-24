#!/usr/bin/env node
// Proves the Prove scene's capabilities for real, on every kernel, and records what was proven by digest (data/prove/proof.json).
//
//   node scripts/prove/prove.mjs [--sda <scenario-driven-architecture checkout>] [--kernels node,python,java,csharp] [--write]
//                                [--java-home <JDK>] [--dotnet <dotnet>] [--python <python3>] [--cache <dir>]
//
// What it proves is data/prove/plan.json: a backend project and a frontend project, each read as the bundle reads it (data/projects, its
// canonical feature compiled and every step's SEJ edits written over the scaffold), so the page and the proof run one project.
// The backend capability is turned into an SDA program, one transformation for each step's condition and
// expression and each outcome's condition, and admitted by each kernel's own program contract, as the kernel loads it. Each fixture then runs
// on each kernel named: the SEJ on SDA's TransformationProgram, each provider call on that language's own implementation
// (the project's implementations, each named as the language profile's file rule names it) against a fresh copy of the project's database.
// The same circuit is projected into each language by the design's projection engine (circuit-maintenance/js/expression.js) and the
// projected file is compiled and run natively on the same fixtures and implementations. Every run's outcome, answer and database rows are
// compared: each kernel with every other, each projection with its kernel. The provider before its repair (the project's repair, applied
// backwards) runs too, and the first pointer where it parts from the others is recorded. The Edit scene's drafts (the plan's) run on
// every kernel and are compiled and run in every language, and the fixtures where each projection parts from its kernel are recorded. The frontend capability runs on its fixtures through the design's SEJ evaluator, its providers mocked, then end to end: its
// call to the backend made on each kernel for real, its page provider real, and each mocked answer must be what the real run answered.
//
// Nothing is mocked in a kernel run or a projection run. Toolchains: Node 22.5+ (node:sqlite), Python 3.10+, a JDK 21, the .NET 10 SDK;
// Java's SQLite driver is downloaded once by the pins in data/prove/toolchain.json and held to their sha256. Builds are kept in --cache
// (default ~/.cache/sidefx-prove) by the digest of what they build.
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import '../../../circuit-maintenance/js/operators.js';
import { nodeAt, projectCircuit, readExpression } from '../../../circuit-maintenance/js/expression.js';
import { applySejEdits, fixtureRunOf } from '../../../circuit-maintenance/js/from-sej.js';
import { seedsOf } from '../../../circuit-maintenance/js/adapter.js';
import { fixturesOf, trialsOf } from '../../../circuit-maintenance/js/paths.js';
import { validate } from '../../../circuit-maintenance/js/schema.js';
import { preview } from '../../../circuit-maintenance/js/sej.js';
import { hold, ID, projectsOf, validator } from '../bundle.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const design = path.resolve(here, '../..');
const data = path.join(design, 'data');
const prove = path.join(data, 'prove');
const engines = ['operators.js', 'expression.js', 'from-sej.js', 'sej.js', 'adapter.js', 'paths.js'].map((f) => path.resolve(design, '../circuit-maintenance/js', f));

// ------------------------------------------------------------------ arguments and toolchains
const argv = process.argv.slice(2);
const arg = (name, fallback = null) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : fallback; };
const sda = path.resolve(arg('sda', process.env.SDA_HOME ?? path.resolve(design, '../../../scenario-driven-architecture')));
const cache = path.resolve(arg('cache', path.join(os.homedir(), '.cache', 'sidefx-prove')));
const kernels = arg('kernels', 'node,python,java,csharp').split(',');
const write = argv.includes('--write');
const javaHome = arg('java-home', process.env.JAVA_HOME ?? null);
const javaBin = (tool) => (javaHome ? path.join(javaHome, 'bin', tool) : tool);
const dotnet = arg('dotnet', fs.existsSync(path.join(os.homedir(), '.dotnet', 'dotnet')) ? path.join(os.homedir(), '.dotnet', 'dotnet') : 'dotnet');
const python = arg('python', 'python3');

const read = (file) => fs.readFileSync(file, 'utf8');
const json = (file) => JSON.parse(read(file));
const digest = (text) => `sha256:${crypto.createHash('sha256').update(text).digest('hex')}`;
const canonical = (v) => (v === null || typeof v !== 'object' ? JSON.stringify(v) : Array.isArray(v) ? `[${v.map(canonical).join(',')}]` : `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`);
const run = (cmd, args, o = {}) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28, ...o });
  if (r.status !== 0) throw new Error(`${cmd} ${args.slice(0, 4).join(' ')} … failed (${r.status ?? r.error?.message}):\n${(r.stderr || '') + (r.stdout || '')}`.slice(0, 6000));
  return r.stdout;
};
const say = (line) => process.stderr.write(`${line}\n`);

// The plan, its toolchain and both projects, each held to its contract as the bundle holds it.
const ajv = validator();
const toolchain = json(path.join(prove, 'toolchain.json')), plan = json(path.join(prove, 'plan.json'));
hold(ajv, `${ID('prove')}#/$defs/toolchain`, toolchain, 'data/prove/toolchain.json');
hold(ajv, `${ID('prove')}#/$defs/plan`, plan, 'data/prove/plan.json');
const { projects, worlds } = projectsOf(ajv);
const B = projects[plan.backend], F = projects[plan.frontend];
if (!B || !F) throw new Error(`data/prove/plan.json names ${!B ? plan.backend : plan.frontend}, which no project is`);
const backend = worlds[B.project][B.features[0].spec.id], frontend = worlds[F.project][F.features[0].spec.id];
const repair = B.repair;
if (repair) hold(ajv, `${ID('prove')}#/$defs/repair`, { rules: repair.rules, about: repair.about, edits: repair.edits }, repair.path);
const fixtures = { admission: plan.admission, backend: backend.examples ?? [], frontend: frontend.examples ?? [] };
const schema = path.join(design, B.database.schema);
const profiles = Object.fromEntries(kernels.map((k) => [k, json(path.join(data, 'languages', `${k}.json`))]));
const sdaProfile = path.join(sda, toolchain.sda.profile);

// ------------------------------------------------------------------ the program: the circuit's SEJ as SDA transformations
const semanticId = (s) => String(s).toLowerCase().replace(/[^a-z0-9._:-]+/g, '-');
/** The SDA program of a circuit and the steps and outcomes that name its transformations. @param {any} src */
function programOf(src) {
  const transformations = [];
  const add = (id, expression) => { transformations.push({ id, expression }); return id; };
  for (const t of src.named ?? []) add(semanticId(t.id), t.expression);
  const steps = src.steps.map((s) => ({
    name: s.name,
    when: s.when ? add(`${semanticId(s.name)}.when`, s.when) : null,
    expression: add(`${semanticId(s.name)}.expression`, s.expression),
    provider: s.provider ?? null,
  }));
  const outcomes = src.outcomes.map((o) => ({ id: o.id, entry: o.when === true ? null : add(`outcome.${semanticId(o.id)}`, o.when) }));
  return { authority: { authorityType: 'semantic-transformation-authority.v1', transformations }, steps, outcomes };
}

// ------------------------------------------------------------------ the database
const template = path.join(cache, `${B.project}.db`);
function freshDatabase(name) {
  if (!fs.existsSync(template) || fs.statSync(template).mtimeMs < fs.statSync(schema).mtimeMs) {
    fs.rmSync(template, { force: true });
    const db = new DatabaseSync(template);
    db.exec(read(schema));
    db.close();
  }
  const file = path.join(cache, 'runs', `${name}.db`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.copyFileSync(template, file);
  return file;
}
function rowsOf(file) {
  const db = new DatabaseSync(file, { readOnly: true });
  const rows = { orders: db.prepare('SELECT id, sku, quantity, total_cents FROM orders ORDER BY id').all(), items: db.prepare('SELECT sku, stock FROM items ORDER BY sku').all() };
  db.close();
  return JSON.parse(JSON.stringify(rows));
}

// ------------------------------------------------------------------ builds, one per language
fs.mkdirSync(cache, { recursive: true });
const program = programOf(backend);
const work = path.join(cache, 'work');
fs.mkdirSync(work, { recursive: true });
const programFile = path.join(work, 'program.json');
fs.writeFileSync(programFile, JSON.stringify(program.authority, null, 1));

/**
 * The implementation of a port in a kernel's language, as the bundle reads the project: the file it keeps, or what the adapter generator
 * wrote from the port's recipe by that language's adapter rules. Its file is named as the language profile's file rule names the port, so
 * the projected circuit reaches it by that name: a file named otherwise can't be projected, and the proof stops there.
 */
function implementationOf(k, profile, port, Type) {
  const x = B.implementations.find((i) => i.port === port && i.kernel === k);
  if (!x) throw new Error(`${B.project} implements the ${port} port in no file for the ${k} kernel`);
  const named = profile.file.replace('{file}', port.replace(/-/g, profile.names.file === 'snake' ? '_' : '-')).replace('{id}', port).replace('{Type}', Type);
  if (path.basename(x.path) !== named) throw new Error(`${x.path}: the ${k} profile names the ${port} port's file ${named}`);
  return x;
}
const sourceHash = (files) => digest(files.map((f) => `${f}\n${read(f)}`).join('\n')).slice(7, 23);
const listFiles = (dir, ext) => fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(ext)).map((f) => path.join(dir, f)).sort();

/**
 * One build of a language: the projected circuit, its plan and how to start its host; the backend as written, or a draft of it, its
 * source the projection's or the text the engineer typed. @param {string} k @param {{ variant?: string, adapters?: Record<string, string>, circuit?: any, text?: string }} [o]
 */
function build(k, o = {}) {
  // o.adapters: a port's text in place of the project's (the adapter its rules wrote before the repair).
  const src = o.circuit ?? backend, prog = o.circuit ? programOf(o.circuit) : program;
  const profile = profiles[k], projected = projectCircuit(src, profile), calls = projected.calls;
  const dir = path.join(cache, k, o.variant ?? 'as-written');
  fs.mkdirSync(dir, { recursive: true });
  const progFile = o.circuit ? path.join(dir, 'program.json') : programFile;
  if (o.circuit) fs.writeFileSync(progFile, JSON.stringify(prog.authority, null, 1));
  const circuitFile = path.join(dir, projected.file);
  fs.writeFileSync(circuitFile, `${o.text ?? projected.text}\n`);
  const impl = calls.ports.map((q) => ({ ...q, x: implementationOf(k, profile, q.id, q.Type) }));
  for (const q of impl) {
    q.text = o.adapters?.[q.id] ?? q.x.text;
    q.built = path.join(dir, path.basename(q.x.path));
    fs.writeFileSync(q.built, q.text);
  }
  const module = (file) => (k === 'node' ? pathToFileURL(file).href : path.basename(file).replace(/\.[^.]+$/, ''));
  const plan = {
    steps: prog.steps.map((s) => {
      const c = calls.operations[s.provider];
      return { name: s.name, when: s.when, expression: s.expression, port: c?.port ?? null, method: c?.method ?? null, args: c?.args ?? [] };
    }),
    outcomes: prog.outcomes,
    ports: impl.map((q) => ({ port: q.id, class: q.Type, module: module(q.built) })),
    circuit: { class: calls.Type, request: calls.request, run: calls.entry, module: module(circuitFile) },
  };
  const planFile = path.join(dir, 'plan.json');
  fs.writeFileSync(planFile, JSON.stringify(plan, null, 1));
  const files = [circuitFile, ...impl.map((q) => q.built)];
  const out = { k, dir, plan, planFile, projected, circuitFile, implementations: impl.map((q) => ({ file: q.x.path, digest: digest(q.text), ...(q.x.recipe ? { recipe: q.x.recipe, rules: q.x.rules } : {}) })) };
  if (k === 'node') {
    const host = path.join(here, 'host.mjs'), kernelModule = pathToFileURL(path.join(sda, toolchain.sda.node)).href;
    return { ...out, compiler: `node ${process.version}`, start: (mode) => [process.execPath, [host, mode, planFile, ...(mode === 'projection' ? [] : [progFile, sdaProfile, kernelModule])], {}] };
  }
  if (k === 'python') {
    const env = { ...process.env, PYTHONPATH: [path.join(sda, toolchain.sda.python), dir].join(path.delimiter), PYTHONDONTWRITEBYTECODE: '1' };
    return { ...out, compiler: 'python3', start: (mode) => [python, [path.join(here, 'host.py'), mode, planFile, ...(mode === 'projection' ? [] : [progFile, sdaProfile])], { env }] };
  }
  if (k === 'java') {
    // SDA's Java kernel finds its contracts by walking up from its classes to a folder holding kernel/ and languages/: the build stands there.
    const kernelSources = listFiles(path.join(sda, toolchain.sda.java), '.java');
    const root = path.join(cache, 'java', `sda-${sourceHash(kernelSources)}`), kernelClasses = path.join(root, 'classes');
    if (!fs.existsSync(path.join(kernelClasses, '.built'))) {
      say('  java: compiling the SDA kernel');
      fs.mkdirSync(path.join(root, 'languages'), { recursive: true });
      if (!fs.existsSync(path.join(root, 'kernel'))) fs.symlinkSync(path.join(sda, 'kernel'), path.join(root, 'kernel'));
      const list = path.join(root, 'sources.txt');
      fs.writeFileSync(list, kernelSources.join('\n'));
      run(javaBin('javac'), ['--release', String(toolchain.java.release), '-nowarn', '-d', kernelClasses, `@${list}`]);
      fs.writeFileSync(path.join(kernelClasses, '.built'), '');
    }
    const jars = toolchain.java.libraries.map((l) => {
      const file = path.join(cache, 'lib', path.basename(l.url));
      if (!fs.existsSync(file)) {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        run('curl', ['-fsSL', '-o', file, l.url]);
      }
      const got = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
      if (got !== l.sha256) throw new Error(`${l.name}: sha256 ${got} is not the pinned ${l.sha256}`);
      return file;
    });
    const classes = path.join(dir, `classes-${sourceHash([...files, path.join(here, 'Host.java'), path.join(prove, 'toolchain.json')])}`);
    const cp = [kernelClasses, ...jars].join(path.delimiter);
    if (!fs.existsSync(path.join(classes, '.built'))) {
      say(`  java: compiling ${path.basename(circuitFile)}, the providers and the host`);
      run(javaBin('javac'), ['--release', String(toolchain.java.release), '-Xlint:all', '-Werror', '-cp', cp, '-d', classes, path.join(here, 'Host.java'), ...files]);
      fs.writeFileSync(path.join(classes, '.built'), '');
    }
    return { ...out, compiler: `javac --release ${toolchain.java.release} -Xlint:all -Werror`, start: (mode) => [javaBin('java'), ['-cp', [classes, cp].join(path.delimiter), 'Host', mode, planFile, ...(mode === 'projection' ? [] : [progFile, sdaProfile])], {}] };
  }
  if (k === 'csharp') {
    const sources = [path.join(here, 'Host.cs'), ...files];
    const project = path.join(dir, `host-${sourceHash([...sources, path.join(prove, 'toolchain.json'), fileURLToPath(import.meta.url)])}`), output = path.join(project, 'out');
    if (!fs.existsSync(path.join(output, 'Host.dll'))) {
      say(`  csharp: building ${path.basename(circuitFile)}, the providers and the host on the SDA kernel`);
      fs.mkdirSync(project, { recursive: true });
      fs.writeFileSync(path.join(project, 'Host.csproj'), [
        '<Project Sdk="Microsoft.NET.Sdk">',
        `  <PropertyGroup><OutputType>Exe</OutputType><TargetFramework>${toolchain.csharp.framework}</TargetFramework><Nullable>enable</Nullable><ImplicitUsings>enable</ImplicitUsings><AssemblyName>Host</AssemblyName><RootNamespace>Host</RootNamespace><EnableDefaultCompileItems>false</EnableDefaultCompileItems><TreatWarningsAsErrors>true</TreatWarningsAsErrors></PropertyGroup>`,
        `  <ItemGroup>${sources.map((f) => `<Compile Include="${f}" />`).join('')}</ItemGroup>`,
        `  <ItemGroup><ProjectReference Include="${path.join(sda, toolchain.sda.csharp)}" />${toolchain.csharp.packages.map((p) => `<PackageReference Include="${p.id}" Version="${p.version}" />`).join('')}</ItemGroup>`,
        '</Project>', '',
      ].join('\n'));
      run(dotnet, ['build', path.join(project, 'Host.csproj'), '-c', 'Release', '-o', output, '-nologo', '-v', 'q'], { env: { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1' } });
    }
    return { ...out, compiler: `dotnet build ${toolchain.csharp.framework} Nullable TreatWarningsAsErrors`, start: (mode) => [dotnet, [path.join(output, 'Host.dll'), mode, planFile, ...(mode === 'projection' ? [] : [progFile, sdaProfile])], { env: { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: '1' } }] };
  }
  throw new Error(`no build for ${k}`);
}

// ------------------------------------------------------------------ hosts: one process, one line per run
/** A host started in a mode, asked one run at a time. */
function startHost(b, mode) {
  const [cmd, args, o] = b.start(mode);
  const child = spawn(cmd, args, { ...o, stdio: ['pipe', 'pipe', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', (d) => { stderr += d; });
  const lines = readline.createInterface({ input: child.stdout });
  const waiting = [];
  lines.on('line', (l) => waiting.shift()?.resolve(JSON.parse(l)));
  child.on('exit', (code) => { for (const w of waiting.splice(0)) w.reject(new Error(`${b.k} ${mode} host exited ${code}: ${stderr.slice(-3000)}`)); });
  return {
    ask: (line) => new Promise((resolve, reject) => { waiting.push({ resolve, reject }); child.stdin.write(`${JSON.stringify(line)}\n`); }),
    stop: () => new Promise((resolve) => { child.on('close', resolve); child.stdin.end(); }),
  };
}
async function admit(b, authority) {
  const file = path.join(work, `admit-${digest(canonical(authority)).slice(7, 19)}.json`);
  fs.writeFileSync(file, JSON.stringify(authority));
  const [cmd, args, o] = b.start('admit');
  args[args.indexOf(programFile)] = file;
  const r = spawnSync(cmd, args, { ...o, encoding: 'utf8' });
  const line = r.stdout.trim().split('\n').at(-1);
  if (!line) throw new Error(`${b.k} admit gave nothing: ${r.stderr.slice(-2000)}`);
  return JSON.parse(line);
}

/** The first pointer where two values differ, or null. */
function firstDifference(a, b, at = '') {
  if (canonical(a) === canonical(b)) return null;
  if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
    for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])]) {
      const d = firstDifference(a[k], b[k], `${at}/${k}`);
      if (d) return d;
    }
  }
  return { pointer: at || '/', left: a ?? null, right: b ?? null };
}
const stepsByName = (steps) => Object.fromEntries((steps ?? []).map((s) => [s.name, s]));

// ------------------------------------------------------------------ the proof
const started = Date.now();
const proof = { proven: null, sda: {}, toolchains: {}, inputs: {}, program: {}, adapters: {}, generation: null, projections: {}, admission: [], backend: [], divergence: null, drafts: [], frontend: [], endToEnd: [] };
const failures = [];
const fail = (what) => { failures.push(what); say(`  ✗ ${what}`); };

say(`SDA ${sda}`);
const sdaRevision = run('git', ['-C', sda, 'rev-parse', 'HEAD']).trim();
const sdaDirty = run('git', ['-C', sda, 'status', '--porcelain']).trim() !== '';
proof.sda = { revision: sdaRevision, clean: !sdaDirty, contract: digest(read(path.join(sda, toolchain.sda.contract))), profile: { id: json(sdaProfile).profileId ?? null, digest: digest(read(sdaProfile)) } };
proof.program = { digest: digest(canonical(program.authority)), transformations: program.authority.transformations.length };

const builds = {};
for (const k of kernels) {
  const t = Date.now();
  builds[k] = build(k);
  // Each port the adapter generator wrote for this kernel: its file, its lines and the rules that wrote it, by digest.
  for (const x of B.implementations.filter((i) => i.kernel === k && i.recipe)) proof.adapters[k] = { port: x.port, file: x.path, lines: x.text.split('\n').length - 1, digest: x.digest, recipe: x.recipe, rules: x.rules, credited: x.credits.filter((c) => c.rules.length).length };
  // Every expression the projection writes reads back, by the same profile, to the SEJ it was written from.
  const p = builds[k].projected, read = p.ranges.filter((r) => !r.step && !r.opaque);
  const parted = read.filter((r) => { const got = readExpression(p.text.slice(r.from, r.to), profiles[k], backend, r.pointer); return !('sej' in got) || canonical(got.sej) !== canonical(nodeAt(backend, r.pointer)); });
  for (const r of parted) fail(`${k}: ${r.pointer} written as "${p.text.slice(r.from, r.to)}" doesn't read back to its SEJ`);
  proof.projections[k] = { file: p.file, lines: p.text.split('\n').length, digest: digest(p.text), compiler: builds[k].compiler, readBack: { expressions: read.length, held: read.length - parted.length }, implementations: builds[k].implementations };
  say(`built ${k} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
}

// Admission: the program as written is admitted by every kernel's contract; the draft with an operator the profile lacks is refused.
for (const a of fixtures.admission) {
  const authority = a.edit ? programOf(applySejEdits({ [backend.id]: backend }, [a.edit])[backend.id]).authority : program.authority;
  const row = { label: a.label, expect: a.expect, program: digest(canonical(authority)), transformations: authority.transformations.length, kernels: {} };
  for (const k of kernels) {
    row.kernels[k] = await admit(builds[k], authority);
    if (canonical(row.kernels[k]) !== canonical(a.expect)) fail(`admission "${a.label}" on ${k}: ${canonical(row.kernels[k])}`);
  }
  proof.admission.push(row);
  say(`admission "${a.label}": ${kernels.map((k) => `${k} ${row.kernels[k].admitted ? 'admitted' : row.kernels[k].refused}`).join(', ')}`);
}

// The fixture generator: every input the coverage verifier's boundaries and the database's seed rows give (read through the port's recipe),
// run for real on the backend's own kernel against a fresh database; for each path the run nearest its boundaries is kept, its answers
// recorded from that run. The project's fixtures are exactly these, each named by the engineer: a fixture nobody generated, or a path
// with no fixture, is a failure.
{
  const t = Date.now(), recipe = json(path.join(design, B.implementations.find((x) => x.recipe).recipe));
  const seedFile = freshDatabase('seed'), seed = new DatabaseSync(seedFile, { readOnly: true });
  const rows = Object.fromEntries(seed.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all().map(({ name }) => [name, JSON.parse(JSON.stringify(seed.prepare(`SELECT * FROM "${name}"`).all()))]));
  seed.close();
  const known = seedsOf(backend, recipe, rows), trials = trialsOf(backend, known), host = startHost(builds[B.kernel], 'kernel'), runs = [];
  for (const [i, trial] of trials.entries()) {
    const r = await host.ask({ input: trial.given, database: freshDatabase(`generate-${i}`) }), scope = { ...trial.given }, answers = {};
    for (const st of r.steps ?? []) { scope[st.name] = st.skipped ? null : st.answer; if (st.request !== undefined) answers[st.name] = st.answer; }
    runs.push({ given: trial.given, scope, answers, outcome: r.outcome ?? null, caught: r.error ?? null });
  }
  await host.stop();
  const gen = fixturesOf(backend, runs), sameAs = (/** @type {any} */ f) => canonical({ given: f.given, answers: f.answers ?? {}, expect: { outcome: f.expect.outcome } });
  const { providers, examples, feature, ...circuit } = backend;
  proof.generation = {
    kernel: B.kernel, recipe: path.relative(design, path.join(design, B.implementations.find((x) => x.recipe).recipe)), circuit: digest(canonical(circuit)),
    seeds: Object.fromEntries(Object.entries(rows).map(([t, r]) => [t, r.length])), known, tried: trials.length, caught: gen.caught, branches: gen.branches,
    fixtures: gen.fixtures.map((g) => ({ label: fixtures.backend.find((f) => sameAs(f) === sameAs(g))?.label ?? null, given: g.given, outcome: g.expect.outcome, slack: g.slack, tried: g.tried, path: g.path, answers: digest(canonical(g.answers)) })),
  };
  for (const g of gen.fixtures) if (!fixtures.backend.some((f) => sameAs(f) === sameAs(g))) fail(`the fixture generator's path to ${g.expect.outcome} (${canonical(g.given)}, slack ${canonical(g.slack)}) has no fixture: ${canonical({ given: g.given, answers: g.answers, expect: g.expect })}`);
  for (const f of fixtures.backend) if (!gen.fixtures.some((g) => sameAs(f) === sameAs(g))) fail(`fixture "${f.label}" is none the fixture generator wrote`);
  if (gen.branches.untaken.length) fail(`no generated fixture takes ${gen.branches.untaken.join(', ')}`);
  if (gen.caught) fail(`${gen.caught} of the generator's runs were caught before an outcome`);
  say(`generated ${gen.fixtures.length} fixtures from ${trials.length} runs on ${B.kernel}, ${gen.branches.taken} of ${gen.branches.all} branches: ${gen.fixtures.map((g) => `${g.expect.outcome} ${canonical(g.given)} slack ${canonical(g.slack)}`).join('; ')} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
}

// Backend: every fixture on every kernel and every projection, each on its own fresh database.
async function backendRuns(b, mode, tag) {
  const host = startHost(b, mode), out = [];
  for (const [i, f] of fixtures.backend.entries()) {
    const database = freshDatabase(`${tag}-${b.k}-${mode}-${i}`);
    const r = await host.ask({ input: f.given, database });
    out.push({ ...r, rows: rowsOf(database) });
  }
  await host.stop();
  return out;
}
const kernelRuns = {}, projectionRuns = {};
for (const k of kernels) {
  const t = Date.now();
  kernelRuns[k] = await backendRuns(builds[k], 'kernel', 'backend');
  projectionRuns[k] = await backendRuns(builds[k], 'projection', 'backend');
  say(`ran ${k}: ${fixtures.backend.map((f, i) => `${kernelRuns[k][i].outcome ?? kernelRuns[k][i].error?.code}/${projectionRuns[k][i].outcome ?? projectionRuns[k][i].error?.code}`).join(' ')} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
}
const first = kernels[0];
for (const [i, f] of fixtures.backend.entries()) {
  const row = { label: f.label, given: f.given, expect: f.expect, kernels: {}, projections: {} };
  for (const k of kernels) {
    const kr = kernelRuns[k][i], pr = projectionRuns[k][i];
    row.kernels[k] = { outcome: kr.outcome ?? null, result: kr.result ?? null, rows: digest(canonical(kr.rows)), ...(kr.error ? { error: kr.error } : {}) };
    row.projections[k] = { outcome: pr.outcome ?? null, result: pr.result ?? null, rows: digest(canonical(pr.rows)), ...(pr.error ? { error: pr.error } : {}) };
    if (kr.error) fail(`${f.label} on the ${k} kernel failed at ${kr.error.step}: ${kr.error.code}`);
    if (pr.error) fail(`${f.label} projected into ${k} failed: ${pr.error.code}`);
    if (kr.outcome !== f.expect.outcome) fail(`${f.label} on the ${k} kernel ended ${kr.outcome}, expected ${f.expect.outcome}`);
    const kd = firstDifference({ outcome: kr.outcome, result: kr.result, rows: kr.rows }, { outcome: pr.outcome, result: pr.result, rows: pr.rows });
    if (kd) fail(`${f.label}: ${k} projection parts from its kernel at ${kd.pointer} (${canonical(kd.right)} vs ${canonical(kd.left)})`);
    const fd = firstDifference({ outcome: kernelRuns[first][i].outcome, result: kernelRuns[first][i].result, rows: kernelRuns[first][i].rows, steps: stepsByName(kernelRuns[first][i].steps) }, { outcome: kr.outcome, result: kr.result, rows: kr.rows, steps: stepsByName(kr.steps) });
    if (fd) fail(`${f.label}: the ${k} kernel parts from ${first} at ${fd.pointer} (${canonical(fd.right)} vs ${canonical(fd.left)})`);
  }
  row.rows = kernelRuns[first][i].rows;
  row.agree = kernels.every((k) => canonical(row.kernels[k]) === canonical(row.kernels[first]) && canonical(row.projections[k]) === canonical(row.kernels[first]));
  proof.backend.push(row);
}

// The adapter before the repair, as its kernel's adapter rules wrote it before their revision: run on its kernel, and the first pointer
// where it parts from the rest is the divergence the engineer finds.
const repaired = B.implementations.find((x) => x.kernel === repair.rules && x.before);
if (repaired && kernels.includes(repair.rules)) {
  const b = build(repair.rules, { variant: 'before-repair', adapters: { [repaired.port]: repaired.before.text } });
  const runs = await backendRuns(b, 'kernel', 'before');
  const projected = await backendRuns(b, 'projection', 'before');
  const other = kernels.find((k) => k !== repair.rules) ?? repair.rules;
  const i = fixtures.backend.findIndex((_, n) => canonical({ o: runs[n].outcome, s: stepsByName(runs[n].steps) }) !== canonical({ o: kernelRuns[other][n].outcome, s: stepsByName(kernelRuns[other][n].steps) }));
  if (i < 0) fail(`the ${repair.rules} adapter before its rules' repair parts from no other kernel`);
  else {
    const d = firstDifference({ steps: stepsByName(kernelRuns[other][i].steps) }, { steps: stepsByName(runs[i].steps) });
    proof.divergence = {
      kernel: repair.rules, file: repaired.path, before: repaired.before.digest, after: repaired.digest, revisions: { before: repaired.before.revision, after: repaired.rules.revision },
      fixture: fixtures.backend[i].label, pointer: d.pointer, expected: d.left, observed: d.right,
      outcomes: { [repair.rules]: runs[i].outcome, others: kernelRuns[other][i].outcome },
      projection: { outcome: projected[i].outcome },
      fixturesParted: fixtures.backend.filter((_, n) => runs[n].outcome !== kernelRuns[other][n].outcome).map((f) => f.label),
      runs: fixtures.backend.map((f, n) => ({ label: f.label, outcome: runs[n].outcome ?? null, rows: digest(canonical(runs[n].rows)) })),
    };
    say(`before repair, ${repair.rules} parts at "${fixtures.backend[i].label}" ${d.pointer}: ${canonical(d.right)} where the others answer ${canonical(d.left)} (${runs[i].outcome} vs ${kernelRuns[other][i].outcome})`);
  }
}

// The Edit scene's drafts: each read into SEJ by its profile, as the expression reader reads it, then run on every kernel and compiled and
// run in every language on every fixture. Where a projection parts from its kernel is what each language really answers differently.
for (const d of plan.drafts ?? []) {
  const got = readExpression(d.text, profiles[d.profile], backend, d.pointer);
  if (!('sej' in got)) { fail(`draft "${d.label}" doesn't read in ${d.profile}: ${canonical(got.refused)}`); continue; }
  const circuit = applySejEdits({ [backend.id]: backend }, [{ source: backend.id, change: d.pointer, to: got.sej }])[backend.id];
  const row = { label: d.label, profile: d.profile, pointer: d.pointer, text: d.text, sej: got.sej, fixtures: fixtures.backend.map((f) => ({ label: f.label, kernels: {}, projections: {}, typed: null })), parted: {}, typedParted: [] };
  const same = (a, b) => canonical({ o: a.outcome, r: a.result, rows: a.rows }) === canonical({ o: b.outcome, r: b.result, rows: b.rows });
  const variant = `draft-${digest(canonical([d.pointer, got.sej])).slice(7, 19)}`;
  for (const k of kernels) {
    const b = build(k, { variant, circuit });
    const kr = await backendRuns(b, 'kernel', 'draft'), pr = await backendRuns(b, 'projection', 'draft');
    row.fixtures.forEach((x, i) => {
      x.kernels[k] = kr[i].outcome ?? null; x.projections[k] = pr[i].outcome ?? null;
      if (kr[i].error) fail(`draft "${d.label}": ${x.label} on the ${k} kernel failed at ${kr[i].error.step}: ${kr[i].error.code}`);
      if (pr[i].error) fail(`draft "${d.label}": ${x.label} projected into ${k} failed: ${pr[i].error.code}`);
    });
    // The draft's SEJ written again in every language means what the kernel runs: a projection that parts from it is a failure.
    row.parted[k] = row.fixtures.filter((_, i) => !same(kr[i], pr[i])).map((x) => x.label);
    for (const l of row.parted[k]) fail(`draft "${d.label}": its SEJ projected into ${k} parts from the ${k} kernel on ${l}`);
    if (k !== d.profile) continue;
    // The text as the engineer typed it, in its own file as written, compiled and run natively: where it parts from the kernel running
    // the SEJ it was read into is what the projection verifier must have named.
    const base = projectCircuit(backend, profiles[k]), at = base.ranges.find((r) => r.pointer === d.pointer);
    if (!at) { fail(`draft "${d.label}": ${d.pointer} has no range in the ${k} projection`); continue; }
    const typed = await backendRuns(build(k, { variant: `${variant}-typed`, circuit, text: `${base.text.slice(0, at.from)}${d.text}${base.text.slice(at.to)}` }), 'projection', 'typed');
    row.fixtures.forEach((x, i) => { x.typed = typed[i].outcome ?? null; if (typed[i].error) fail(`draft "${d.label}": ${x.label} as typed in ${k} failed: ${typed[i].error.code}`); });
    row.typedParted = row.fixtures.filter((_, i) => !same(kr[i], typed[i])).map((x) => x.label);
  }
  proof.drafts.push(row);
  say(`draft "${d.label}": projections ${kernels.map((k) => `${k} ${row.parted[k].length ? `part on ${row.parted[k].join(', ')}` : 'agree'}`).join(', ')}; as typed in ${d.profile} ${row.typedParted.length ? `parts on ${row.typedParted.join(', ')}` : 'agrees'}`);
}

// Frontend: its fixtures through the design's SEJ evaluator, every provider mocked and held to its contract.
const world = { [backend.id]: backend };
for (const f of fixtures.frontend) {
  const r = fixtureRunOf(frontend, f, { world });
  const holds = !r.caught && r.outcome === f.expect.outcome;
  if (!holds) fail(`frontend fixture "${f.label}" ended ${r.outcome} (caught ${canonical(r.caught)})`);
  proof.frontend.push({ label: f.label, given: f.given, expect: f.expect, outcome: r.outcome, holds });
}
say(`frontend fixtures: ${proof.frontend.map((f) => `${f.label} ${f.outcome}`).join(', ')}`);

// End to end: the frontend's steps on the design's evaluator, its call to the backend made on each kernel for real against a fresh
// database, its page provider real; every request held to its contract and every mocked answer the real one.
// The frontend's own providers, each its project's implementation for the page kernel, its one class made once.
const pageProviders = Object.fromEntries(await Promise.all(F.implementations.map(async (x) => {
  const m = await import(pathToFileURL(path.join(design, x.path)).href), Class = Object.values(m).find((v) => typeof v === 'function');
  return [x.port, new Class()];
})));
const contractOf = (id) => frontend.providers.find((p) => p.id === id);
const hosts = Object.fromEntries(kernels.map((k) => [k, startHost(builds[k], 'kernel')]));
for (const [i, f] of fixtures.frontend.entries()) {
  const row = { label: f.label, given: f.given, kernels: {} };
  for (const k of kernels) {
    const scope = { ...f.given }, steps = [];
    let caught = null, database = null;
    for (const st of frontend.steps) {
      if (st.when && preview(st.when, { input: scope }).value !== true) { scope[st.name] = null; steps.push({ name: st.name, skipped: true }); continue; }
      const v = preview(st.expression, { input: scope });
      if ('refused' in v) { caught = { step: st.name, refused: v.refused }; break; }
      let answer = v.value;
      if (st.provider === backend.id) {
        const held = validate(contractOf(backend.id).request, v.value);
        if (held.length) { caught = { step: st.name, request: held }; break; }
        database = freshDatabase(`e2e-${k}-${i}`);
        const r = await hosts[k].ask({ input: v.value, database });
        if (r.error) { caught = { step: st.name, error: r.error }; break; }
        answer = r.result;
        const answerHeld = validate(backend.answer, answer);
        if (answerHeld.length) { caught = { step: st.name, answer: answerHeld }; break; }
        steps.push({ name: st.name, kernel: k, request: v.value, answer, outcome: r.outcome });
      } else if (st.provider) {
        const c = contractOf(st.provider), held = validate(c.request, v.value);
        if (held.length) { caught = { step: st.name, request: held }; break; }
        const [port, operation] = st.provider.split('/');
        answer = pageProviders[port][operation](...Object.keys(c.request.properties).map((key) => v.value[key]));
        steps.push({ name: st.name, request: v.value, answer });
      } else steps.push({ name: st.name, value: answer });
      scope[st.name] = answer;
    }
    const outcome = caught ? null : frontend.outcomes.find((o) => o.when === true || preview(o.when, { input: scope }).value === true)?.id ?? null;
    const mocks = Object.entries(f.answers ?? {}).map(([name, mocked]) => ({ name, holds: canonical(mocked) === canonical(scope[name]) }));
    for (const m of mocks) if (!m.holds) fail(`end to end "${f.label}" on ${k}: the mocked ${m.name} is not what the real run answered (${canonical(scope[m.name])})`);
    if (caught) fail(`end to end "${f.label}" on ${k} caught at ${caught.step}: ${canonical(caught)}`);
    if (outcome !== f.expect.outcome) fail(`end to end "${f.label}" on ${k} ended ${outcome}, expected ${f.expect.outcome}`);
    row.kernels[k] = { outcome, shown: scope.notice?.shown ?? null, order: scope.order ?? null, rows: database ? rowsOf(database) : null, steps: steps.filter((x) => !x.skipped).map((x) => x.name), mocksHold: mocks.every((m) => m.holds) };
  }
  row.agree = kernels.every((k) => canonical(row.kernels[k]) === canonical(row.kernels[first]));
  if (!row.agree) fail(`end to end "${f.label}": the kernels disagree`);
  proof.endToEnd.push(row);
  say(`end to end "${f.label}": ${kernels.map((k) => `${k} ${row.kernels[k].outcome} "${row.kernels[k].shown}"`).join(' | ')}`);
}
await Promise.all(Object.values(hosts).map((h) => h.stop()));

// ------------------------------------------------------------------ what was proven, by digest
const versions = {
  node: process.version,
  python: run(python, ['-c', 'import sys, sqlite3; print(sys.version.split()[0], sqlite3.sqlite_version)']).trim(),
  ...(kernels.includes('java') ? { java: run(javaBin('java'), ['-version'], { stdio: ['ignore', 'pipe', 'pipe'] }) || spawnSync(javaBin('java'), ['-version'], { encoding: 'utf8' }).stderr.split('\n')[0] } : {}),
  ...(kernels.includes('csharp') ? { dotnet: run(dotnet, ['--version']).trim(), framework: toolchain.csharp.framework } : {}),
};
proof.toolchains = Object.fromEntries(Object.entries(versions).map(([k, v]) => [k, String(v).trim().split('\n')[0]]));
const rel = (f) => path.relative(design, f);
const projectFiles = (P) => [`data/projects/${P.project}.json`, ...P.features.map((f) => f.path), ...P.stages.map((st) => st.file), ...new Set(P.implementations.flatMap((x) => (x.recipe ? [x.recipe, x.rules.path] : [x.path]))),
  ...(P.database ? [P.database.schema] : []), ...(P.repair ? [P.repair.path] : [])].map((f) => path.join(design, f));
proof.inputs = Object.fromEntries([
  path.join(prove, 'plan.json'), path.join(prove, 'toolchain.json'), ...projectFiles(B), ...projectFiles(F), ...engines,
  ...kernels.map((k) => path.join(data, 'languages', `${k}.json`)), ...fs.readdirSync(here).sort().map((f) => path.join(here, f)),
].map((f) => [rel(f), digest(read(f))]));
proof.kernels = kernels;
proof.verdict = failures.length ? 'UNPROVEN' : 'PROVEN';
proof.failures = failures;
proof.proven = new Date().toISOString().slice(0, 10);
proof.seconds = Math.round((Date.now() - started) / 1000);
say(`\n${proof.verdict} in ${proof.seconds} s${failures.length ? `: ${failures.length} failure(s)` : ''}`);
if (write) fs.writeFileSync(path.join(prove, 'proof.json'), `${JSON.stringify(proof, null, 1)}\n`);
else process.stdout.write(`${JSON.stringify(proof, null, 1)}\n`);
process.exit(failures.length ? 1 : 0);
