// @ts-check
/**
 * Makes the craft suite's pieces from their recipes (data/recipes/<id>.json, held to contracts/recipe.draft.schema.json), each with its own Craft
 * app. A recipe's data files are written into its folder (made/<id>/, kept out of git), its steps in the form its app's driver takes
 * (data/apps.json driver), and the app's CLI (data/suite.json; scripts/install.mjs) runs the driver's invocations, or the recipe's own, there. Each
 * output is recorded in data/made.json by its SHA-256: images, sound and documents (data/apps.json keep) kept once under that digest in
 * data/made/<sha256>.<ext>, video made again from the data. An input is another recipe's output, read where that recipe made it (made first when it
 * is missing or is not the digest the catalog has), and the catalog records the digest each piece was made from. A refusal the app clears by itself
 * is waited out and run again, as its driver says. Every invocation's output is logged beside the piece (made/<id>/run-<n>.log).
 *
 *   node designs/craft-suite/scripts/craft.mjs [<recipe> ...]               make these recipes (default every recipe), and what they need first
 *   node designs/craft-suite/scripts/craft.mjs <recipe|draft.json> --preview <dir>   make it into <dir>/<id>/ only (throwaway), writing no catalog;
 *                                                                           a draft is a recipe file not in data/recipes yet, held to the same contract
 *   node designs/craft-suite/scripts/craft.mjs --check [<recipe> ...]       make each again into a scratch folder and compare every output's digest
 *                                                                           with the catalog, writing nothing
 *   node designs/craft-suite/scripts/craft.mjs --steps <recipe|draft.json>  print the steps file and the invocations it would run, running nothing
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { DESIGN, loadSuite, cliOf } from './suite.mjs';

const args = process.argv.slice(2);
const option = (/** @type {string} */ f) => { const i = args.indexOf(f); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };
const flag = (/** @type {string} */ f) => { const i = args.indexOf(f); if (i < 0) return false; args.splice(i, 1); return true; };
const preview = option('--preview'), check = flag('--check'), stepsOnly = flag('--steps');
const wanted = args.filter((a) => !a.startsWith('--'));
const die = (/** @type {string} */ m) => { console.error(m); process.exit(2); };
if (preview && check) die('--preview makes into a folder and --check compares with the catalog: one or the other');

const json = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const sha = (/** @type {string} */ p) => createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const ajv = new Ajv2020({ allErrors: true, strict: false });
const validRecipe = ajv.compile(json(path.join(DESIGN, 'contracts/recipe.draft.schema.json')));
const validApps = ajv.compile(json(path.join(DESIGN, 'contracts/apps.draft.schema.json')));
const suite = loadSuite();
const apps = json(path.join(DESIGN, 'data/apps.json'));
if (!validApps(apps)) die(`data/apps.json: ${ajv.errorsText(validApps.errors, { separator: '; ' })}`);
const CATALOG = path.join(DESIGN, 'data/made.json'), KEPT = path.join(DESIGN, 'data/made'), WORK = path.join(DESIGN, 'made');
const catalog = fs.existsSync(CATALOG) ? json(CATALOG) : { $schema: '../contracts/made.draft.schema.json', recipes: {} };

// Every recipe, and any draft named on the command line (a draft only ever previews or prints its steps).
/** @type {Map<string, any>} */
const recipes = new Map();
const RECIPES = path.join(DESIGN, 'data/recipes');
for (const f of fs.existsSync(RECIPES) ? fs.readdirSync(RECIPES).filter((x) => x.endsWith('.json')).sort() : []) recipes.set(f.slice(0, -5), json(path.join(RECIPES, f)));
const ids = wanted.map((w) => {
  if (!w.endsWith('.json')) return w;
  if (!preview && !stepsOnly) die(`${w}: a draft recipe is only made into --preview <dir> or printed with --steps`);
  const id = path.basename(w, '.json');
  recipes.set(id, json(w));
  return id;
});

/** What is wrong with a recipe: its contract, its app and driver, and every input naming a recipe's output. @param {string} id */
function problems(id) {
  const r = recipes.get(id), found = [];
  if (!r) return [`${id}: no such recipe (data/recipes/${id}.json)`];
  if (!validRecipe(r)) found.push(`${id}: ${ajv.errorsText(validRecipe.errors, { separator: '; ' })}`);
  if (!suite.apps[r.app]) found.push(`${id}: app ${r.app} is not pinned in data/suite.json`);
  else if (!apps.apps[r.app]) found.push(`${id}: app ${r.app} has no driver in data/apps.json`);
  for (const [name, ref] of Object.entries(r.inputs ?? {})) {
    const up = recipes.get(ref.recipe);
    if (!up) found.push(`${id}: input ${name} names recipe ${ref.recipe}, which does not exist`);
    else if (!up.outputs?.[ref.output]) found.push(`${id}: input ${name} names ${ref.recipe}'s output ${ref.output}, which it does not make`);
  }
  return found;
}
/** The recipes an id needs, upstream first; a cycle is refused. @param {string} id @param {string[]} order @param {string[]} stack */
function order(id, out = /** @type {string[]} */ ([]), stack = /** @type {string[]} */ ([])) {
  if (out.includes(id)) return out;
  if (stack.includes(id)) die(`a cycle of inputs: ${[...stack, id].join(' → ')}`);
  for (const ref of Object.values(recipes.get(id)?.inputs ?? {})) order(/** @type {any} */ (ref).recipe, out, [...stack, id]);
  out.push(id);
  return out;
}
const targets = ids.length ? ids : [...recipes.keys()];
const all = targets.reduce((acc, id) => order(id, acc), /** @type {string[]} */ ([]));
const broken = all.flatMap(problems);
if (broken.length) die(broken.join('\n'));

const producers = /** @type {Record<string, string>} */ ({});
const producerOf = (/** @type {string} */ app) => (producers[app] ??= execFileSync(cliOf(suite, app), ['--version'], { encoding: 'utf8' }).trim().split('\n')[0]);
const pause = (/** @type {number} */ s) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, s * 1000);
const extOf = (/** @type {string} */ f) => path.extname(f).slice(1).toLowerCase();
/** An output's file: its name, or {file, varies}. @param {any} o */
const fileOf = (o) => (typeof o === 'string' ? o : o.file);

/**
 * A recipe's steps file and invocations, every placeholder filled.
 * @param {string} id @param {string} work @param {Record<string, string>} ins
 */
function plan(id, work, ins) {
  const r = recipes.get(id), d = apps.apps[r.app].driver;
  const out = Object.fromEntries(Object.entries(r.outputs).map(([n, f]) => [n, path.join(work, fileOf(f))]));
  const stepsFile = path.join(work, `steps${d.steps.ext}`);
  const text = (/** @type {string} */ s) => s.replace(/\{(work|base|steps|in:[a-z0-9-]+|out:[a-z0-9-]+)\}/g, (_, k) => {
    if (k === 'work') return work;
    if (k === 'base') return path.dirname(work);
    if (k === 'steps') return stepsFile;
    const v = k.startsWith('in:') ? ins[k.slice(3)] : out[k.slice(4)];
    if (v === undefined) die(`${id}: {${k}} names no ${k.startsWith('in:') ? 'input' : 'output'} of the recipe`);
    return v;
  });
  /** @param {any} v @returns {any} */
  const fill = (v) => typeof v === 'string' ? text(v) : Array.isArray(v) ? v.map(fill) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x)])) : v;
  const steps = r.steps.map((/** @type {any} */ s) => ({ command: s.command, params: fill(s.params ?? {}) }));
  const one = (/** @type {any} */ s, /** @type {number} */ i) => ({ ...(d.steps.count ? { [d.steps.count]: i + 1 } : {}), [d.steps.key ?? 'command']: s.command, [d.steps.params ?? 'params']: s.params });
  /** @type {string[] | null} */
  let expanded = null, body = '';
  if (d.steps.form === 'json') body = `${JSON.stringify(d.steps.wrap ? { ...fill(r.wrap ?? {}), [d.steps.wrap]: steps.map(one) } : steps.map(one), null, 1)}\n`;
  else if (d.steps.form === 'jsonl') body = `${steps.map((s, i) => JSON.stringify(one(s, i))).join('\n')}\n`;
  else if (d.steps.form === 'lines') body = `${steps.map((s) => `${s.command}${d.steps.sep ?? ' '}${JSON.stringify(s.params)}`).join('\n')}\n`;
  else {
    expanded = steps.flatMap((s) => d.steps.each.map((/** @type {string} */ e) => e.replace(/\{(id|params)\}/g, (_, k) => (k === 'id' ? s.command : JSON.stringify(s.params)))));
    body = `${JSON.stringify(steps, null, 1)}\n`;
  }
  // An invocation is its arguments, or {argv, stdin, stdout}: a file given on standard input, a file standard output is written to.
  const runs = (r.runs ?? d.runs).map((/** @type {any} */ run) => {
    const { argv, stdin, stdout } = Array.isArray(run) ? { argv: run, stdin: undefined, stdout: undefined } : run;
    return {
      argv: argv.flatMap((/** @type {any} */ x) => (x === '{steps}' && expanded ? expanded : [typeof x === 'object' ? JSON.stringify(fill(x)) : text(String(x))])),
      stdin: stdin === undefined ? undefined : text(stdin),
      stdout: stdout === undefined ? undefined : text(stdout),
    };
  });
  const files = Object.fromEntries(Object.entries(r.files ?? {}).map(([p, v]) => [p, typeof v === 'string' ? text(v) : `${JSON.stringify(fill(v), null, 1)}\n`]));
  return { r, d, out, stepsFile, body, runs, files };
}

/**
 * Makes one recipe into base/<id>/, its inputs already made; returns where each output is and its digest.
 * @param {string} id @param {string} base @param {Record<string, string>} ins @param {Record<string, string>} from
 */
function make(id, base, ins, from) {
  const work = path.join(base, id);
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });
  const p = plan(id, work, ins);
  for (const [rel, content] of Object.entries(p.files)) { fs.mkdirSync(path.dirname(path.join(work, rel)), { recursive: true }); fs.writeFileSync(path.join(work, rel), content); }
  fs.writeFileSync(p.stepsFile, p.body);
  const cli = cliOf(suite, p.r.app), started = Date.now();
  p.runs.forEach((/** @type {{argv: string[], stdin?: string, stdout?: string}} */ run, /** @type {number} */ n) => {
    const { argv } = run;
    for (let attempt = 0; ; attempt += 1) {
      const res = spawnSync(cli, argv, { cwd: work, encoding: 'utf8', timeout: apps.timeout * 1000, maxBuffer: 512 * 1024 * 1024, ...(run.stdin ? { input: fs.readFileSync(run.stdin) } : {}) });
      const said = `${res.stdout ?? ''}${res.stderr ?? ''}`;
      fs.writeFileSync(path.join(work, `run-${n + 1}.log`), `$ ${path.basename(cli)} ${argv.join(' ')}${run.stdin ? ` < ${path.basename(run.stdin)}` : ''}\n${said}`);
      if (run.stdout && res.status === 0) fs.writeFileSync(run.stdout, res.stdout ?? '');
      const failedStep = p.d.fail && said.includes(p.d.fail);
      if (res.status === 0 && !res.error && !failedStep) break;
      const retry = p.d.retry;
      if (retry && said.includes(retry.match) && attempt < retry.times) { pause(retry.wait); continue; }
      const why = res.error ? res.error.message : failedStep ? `it answered ${p.d.fail}` : `exit ${res.status}${res.signal ? ` (${res.signal})` : ''}`;
      const tail = said.trim().split('\n').filter((l) => !failedStep || l.includes(p.d.fail)).slice(-8).join(' | ').slice(0, 1500);
      throw new Error(`${id}: ${path.basename(cli)} ${argv[0]} failed, ${why}: ${tail}\n  (${path.relative(DESIGN, work)}/run-${n + 1}.log)`);
    }
  });
  const outputs = /** @type {Record<string, any>} */ ({});
  for (const [name, file] of Object.entries(p.out)) {
    if (!fs.existsSync(file) || fs.statSync(file).size === 0) throw new Error(`${id}: ${p.r.app} wrote no ${path.basename(file)} (output ${name}); see ${path.relative(DESIGN, work)}/run-*.log`);
    const varies = typeof p.r.outputs[name] === 'string' ? undefined : p.r.outputs[name].varies;
    outputs[name] = { file: path.basename(file), path: file, sha256: sha(file), bytes: fs.statSync(file).size, kept: apps.keep.includes(extOf(file)), ...(varies ? { varies } : {}) };
  }
  return { id, outputs, from, seconds: (Date.now() - started) / 1000 };
}

/** Whether a recipe's folder under base still holds what the catalog says it made. @param {string} id @param {string} base */
function current(id, base) {
  const was = catalog.recipes[id];
  if (!was) return null;
  const outputs = /** @type {Record<string, any>} */ ({});
  for (const [name, o] of Object.entries(was.outputs)) {
    const p = path.join(base, id, /** @type {any} */ (o).file);
    if (!fs.existsSync(p) || sha(p) !== /** @type {any} */ (o).sha256) return null;
    outputs[name] = { ...(/** @type {any} */ (o)), path: p };
  }
  return { id, outputs, from: was.from ?? {}, seconds: 0 };
}

if (stepsOnly) {
  for (const id of ids) {
    const ins = Object.fromEntries(Object.entries(recipes.get(id).inputs ?? {}).map(([n, ref]) => [n, path.join(WORK, /** @type {any} */ (ref).recipe, fileOf(recipes.get(/** @type {any} */ (ref).recipe).outputs[/** @type {any} */ (ref).output]))]));
    const p = plan(id, path.join(preview ?? WORK, id), ins);
    console.log(`# ${id}: ${p.r.app}, steps file ${path.basename(p.stepsFile)}\n${p.body}`);
    for (const [rel, c] of Object.entries(p.files)) console.log(`# file ${rel}\n${c}`);
    for (const run of p.runs) console.log(`$ ${path.basename(cliOf(suite, p.r.app))} ${run.argv.map((/** @type {string} */ a) => (/[\s"'{}]/.test(a) ? `'${a}'` : a)).join(' ')}${run.stdin ? ` < ${run.stdin}` : ''}${run.stdout ? ` > ${run.stdout}` : ''}`);
  }
  process.exit(0);
}

const base = check ? fs.mkdtempSync(path.join(os.tmpdir(), 'craft-check-')) : preview ? path.resolve(preview) : WORK;
/** @type {Map<string, ReturnType<typeof make>>} */
const done = new Map();
let failed = 0, differ = 0;
for (const id of all) {
  const r = recipes.get(id), target = targets.includes(id);
  // An input that is still what the catalog says it made is used as it is; otherwise it is made first. A preview or a check copies the outputs it
  // reuses into its own folder, so every app reads its inputs under one base ({base}) whatever its read roots.
  if (!target) {
    const kept = (base !== WORK ? current(id, base) : null) ?? current(id, WORK);
    if (kept) {
      if (base !== WORK && path.dirname(Object.values(kept.outputs)[0].path) !== path.join(base, id)) {
        fs.mkdirSync(path.join(base, id), { recursive: true });
        for (const o of Object.values(kept.outputs)) { const to = path.join(base, id, o.file); fs.copyFileSync(o.path, to); o.path = to; }
      }
      done.set(id, kept);
      continue;
    }
  }
  const ins = /** @type {Record<string, string>} */ ({}), from = /** @type {Record<string, string>} */ ({});
  let blocked = false;
  for (const [name, ref] of Object.entries(r.inputs ?? {})) {
    const up = done.get(/** @type {any} */ (ref).recipe);
    if (!up) { blocked = true; break; }
    ins[name] = up.outputs[/** @type {any} */ (ref).output].path;
    from[name] = up.outputs[/** @type {any} */ (ref).output].sha256;
  }
  if (blocked) { console.error(`${id}: not made, an input was not made`); failed += 1; continue; }
  try {
    const m = make(id, base, ins, from);
    done.set(id, m);
    const was = catalog.recipes[id];
    const lines = Object.entries(m.outputs).map(([n, o]) => {
      const before = was?.outputs?.[n]?.sha256;
      if (check && target) {
        if (o.varies) return `${n} varies (${o.varies})`;
        if (before !== o.sha256) differ += 1;
        return `${n} ${before === o.sha256 ? 'same' : before ? `differs (${before.slice(0, 12)} → ${o.sha256.slice(0, 12)})` : 'not in the catalog'}`;
      }
      return `${n} ${o.file} ${o.sha256.slice(0, 12)} ${(o.bytes / 1024).toFixed(0)} KB${o.kept ? '' : ' (made again, not kept)'}`;
    });
    console.log(`${id} (${r.app}, ${m.seconds.toFixed(1)} s): ${lines.join(' · ')}`);
  } catch (e) {
    failed += 1;
    console.error(/** @type {Error} */ (e).message);
  }
}
if (check) fs.rmSync(base, { recursive: true, force: true });

// The catalog: only a full make writes it, and only for the recipes made; a kept file no recipe names any more is removed.
if (!check && !preview) {
  for (const [id, m] of done) {
    if (!targets.includes(id) && catalog.recipes[id]) continue;
    const r = recipes.get(id);
    catalog.recipes[id] = {
      producer: producerOf(r.app),
      ...(Object.keys(m.from).length ? { from: m.from } : {}),
      outputs: Object.fromEntries(Object.entries(m.outputs).map(([n, o]) => [n, { file: o.file, sha256: o.sha256, bytes: o.bytes, kept: o.kept, ...(o.varies ? { varies: o.varies } : {}) }])),
    };
    for (const o of Object.values(m.outputs)) if (o.kept) { fs.mkdirSync(KEPT, { recursive: true }); fs.copyFileSync(o.path, path.join(KEPT, `${o.sha256}.${extOf(o.file)}`)); }
  }
  for (const id of Object.keys(catalog.recipes)) if (!recipes.has(id)) delete catalog.recipes[id];
  catalog.recipes = Object.fromEntries(Object.entries(catalog.recipes).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(CATALOG, `${JSON.stringify(catalog, null, 2)}\n`);
  const named = new Set(Object.values(catalog.recipes).flatMap((c) => Object.values(/** @type {any} */ (c).outputs).filter((o) => /** @type {any} */ (o).kept).map((o) => `${/** @type {any} */ (o).sha256}.${extOf(/** @type {any} */ (o).file)}`)));
  for (const f of fs.existsSync(KEPT) ? fs.readdirSync(KEPT) : []) if (!named.has(f)) fs.rmSync(path.join(KEPT, f));
}
if (failed || differ) { console.error(`\n${failed ? `${failed} not made` : ''}${failed && differ ? ', ' : ''}${differ ? `${differ} output(s) differ from the catalog` : ''}`); process.exit(1); }
