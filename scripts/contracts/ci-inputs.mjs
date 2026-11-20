// @ts-check
/**
 * What runs CI (docs/deploy.md, "What runs CI"): the files CI/CD reads, computed from what declares them, so a push or
 * pull request runs .github/workflows/ci-cd.yml when it changes one of them and never otherwise. The generator writes
 * the list into the workflow's two path lists (between the "@generated ci-inputs" markers), so `generate.mjs --check`
 * fails when the workflow's lists differ from it. No pattern is negated and none is typed by hand.
 *
 *   node scripts/contracts/ci-inputs.mjs      print the list, one path or pattern per line
 *
 * The files CI reads are:
 *   1. The folders it reads whole: the image's (.dockerignore's allow-list), test/ (npm test runs test/*\/*.test.js with
 *      their helpers and fixtures) and contracts/ (every check reads it).
 *   2. The files its own tools read: the workflow itself, package.json and package-lock.json (npm ci), tsconfig.json (the
 *      type check), the Dockerfile and .dockerignore (the image), and the files .dockerignore allows.
 *   3. Every script a workflow step runs (a .mjs, .js or .ps1 path in a `run:` command), and every module that it, every
 *      module in the folders of 1 and every module the manifest names imports, followed through every relative specifier
 *      of `import … from`, `export … from`, `import '…'` and `import('…')` with a literal. Read from the source text, so a
 *      specifier inside a comment counts too: the list can only grow, never miss an import.
 *   4. What the contract manifest names: source files, the JSON files of every folder it reads as a source or closes
 *      (as `<folder>/*.json`, so a new file there runs the checks that refuse it), the folders its enums, dispatches,
 *      fieldsets and bundles read (as `<folder>/*<suffix>`), its bundle outputs, and its design tokens and templates.
 *   5. The files the generator's sources open by name (READS): the one list kept by hand, each with the module that
 *      reads it; a source that starts reading another file adds it here in the same change.
 * Anything else (documents, designs, flight working files, a tool no step runs) changes nothing CI reads.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, loadManifest } from './lib.mjs';

export const WORKFLOW = '.github/workflows/ci-cd.yml';
export const CI_INPUTS_START = '# @generated ci-inputs:start';
export const CI_INPUTS_END = '# @generated ci-inputs:end';

/** Folders CI reads whole besides the image's, and why. */
const WHOLE = { test: 'npm test runs test/*/*.test.js with their helpers and fixtures', contracts: 'every check reads it' };
/** Files CI's own tools read. */
const TOOLS = [WORKFLOW, 'package.json', 'package-lock.json', 'tsconfig.json', 'Dockerfile', '.dockerignore'];
/** Files the generator's sources open by name, with the module that reads each (5 above). */
const READS = {
  'Dockerfile': 'scripts/contracts/sources/env.mjs',
  '.env.example': 'scripts/contracts/sources/env.mjs',
  '.env.proof': 'scripts/contracts/sources/env.mjs',
  'infra/resources.bicep': 'scripts/contracts/sources/env.mjs',
  'scripts/deploy-container.ps1': 'scripts/contracts/sources/env.mjs',
};

/** A static import's specifier: `from '…'` (import or export), a bare `import '…'`, or `import('…')` with a literal. */
const IMPORT = /\bfrom\s*['"]([^'"\n]+)['"]|\bimport\s*['"]([^'"\n]+)['"]|\bimport\s*\(\s*['"]([^'"\n]+)['"]\s*\)/g;
/** @param {string} file repository-relative, with forward slashes */
const exists = (file) => fs.existsSync(path.join(ROOT, file)) && fs.statSync(path.join(ROOT, file)).isFile();
/** @param {string} dir @returns {string[]} every file below it, repository-relative */
const filesIn = (dir) => {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) return [];
  return fs.readdirSync(full, { withFileTypes: true, recursive: true }).filter((e) => e.isFile())
    .map((e) => path.relative(ROOT, path.join(e.parentPath, e.name)).split(path.sep).join('/'));
};

/**
 * The files and patterns a change to which runs CI, sorted.
 * @returns {string[]}
 */
export function ciInputs() {
  const manifest = /** @type {any} */ (loadManifest());

  // 1. Whole folders: the image's (every `!<folder>/**` .dockerignore allows) and WHOLE.
  const allowed = fs.readFileSync(path.join(ROOT, '.dockerignore'), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l.startsWith('!')).map((l) => l.slice(1));
  const whole = [...new Set([...allowed.filter((l) => l.endsWith('/**')).map((l) => l.slice(0, -3)), ...Object.keys(WHOLE)])].sort();
  const inWhole = (/** @type {string} */ file) => whole.some((dir) => file.startsWith(`${dir}/`));

  /** @type {Set<string>} */
  const inputs = new Set([...TOOLS, ...allowed.filter((l) => !l.endsWith('/') && !l.endsWith('/**')), ...Object.keys(READS)]);

  // 3. Scripts the workflow's steps run (only `run:` commands, never the path lists this writes), and every module
  // reachable from them, from the whole folders and from the manifest.
  const commands = [];
  const lines = fs.readFileSync(path.join(ROOT, WORKFLOW), 'utf8').replace(/\r\n/g, '\n').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const run = /^(\s*)(?:- )?run:\s*(.*)$/.exec(lines[i]);
    if (!run) continue;
    if (!/^[|>][+-]?$/.test(run[2])) { commands.push(run[2]); continue; }
    const indent = run[1].length;
    while (i + 1 < lines.length && (lines[i + 1].trim() === '' || /^\s*/.exec(lines[i + 1])?.[0].length > indent)) commands.push(lines[++i]);
  }
  const runs = [...new Set(commands.join('\n').match(/(?<![\w/.-])(?:\.\/)?(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.(?:mjs|js|ps1)\b/g) ?? [])]
    .map((f) => f.replace(/^\.\//, '')).filter(exists);
  const modules = [
    ...runs.filter((f) => /\.m?js$/.test(f)),
    'server.js',
    ...whole.flatMap(filesIn).filter((f) => /\.m?js$/.test(f)),
    ...manifest.sources.flatMap((/** @type {any} */ s) => (s.module ? [s.module] : [])),
    ...[...manifest.enums, ...(manifest.dispatches ?? [])].flatMap((/** @type {any} */ e) => (e.from.module ? [e.from.module] : [])),
  ];
  for (const f of runs) inputs.add(f);
  const seen = new Set();
  const queue = [...new Set(modules)];
  while (queue.length) {
    const file = /** @type {string} */ (queue.pop());
    if (seen.has(file) || !exists(file)) continue;
    seen.add(file);
    inputs.add(file);
    const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
    for (const m of source.matchAll(IMPORT)) {
      const specifier = m[1] ?? m[2] ?? m[3];
      if (!specifier.startsWith('.')) continue; // a package or a node: built-in, not a file in this repository
      queue.push(path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier)));
    }
  }

  // 4. What the contract manifest names.
  for (const s of manifest.sources) {
    if (s.file) inputs.add(s.file);
    if (s.dir) inputs.add(`${s.dir}/*.json`);
  }
  for (const dir of manifest.closedDirectories ?? []) inputs.add(`${dir}/*.json`);
  for (const e of [...manifest.enums, ...(manifest.dispatches ?? []), ...(manifest.fieldsets ?? []), ...(manifest.bundles ?? [])]) {
    if (e.from.dir) inputs.add(`${e.from.dir}/*${e.from.suffix ?? ''}`);
  }
  for (const b of manifest.bundles ?? []) inputs.add(b.out);
  for (const v of manifest.validators) inputs.add(v.out);
  for (const t of manifest.tokens ?? []) {
    for (const f of [t.source, t.css, t.js, ...(t.templates ?? []).flatMap((/** @type {any} */ x) => [x.from, x.to])]) inputs.add(f);
  }

  const listed = [...inputs].filter((f) => !inWhole(f));
  for (const f of listed) {
    if (/[[\]?+!{}\\]|\*\*/.test(f) || (f.includes('*') && !/\/\*[^/*]*$/.test(f))) throw new Error(`ci-inputs: ${f} is not a plain path or a <folder>/*<suffix> pattern`);
  }
  return [...whole.map((dir) => `${dir}/**`), ...listed].sort();
}

/**
 * The workflow with its two path lists set to the CI inputs: the full file, for the generator to write or check.
 * @returns {{file: string, contents: string}}
 */
export function ciWorkflow() {
  const file = path.join(ROOT, WORKFLOW);
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const inputs = ciInputs();
  const region = new RegExp(`^( *)${CI_INPUTS_START}[^\\n]*\\n[\\s\\S]*?^ *${CI_INPUTS_END}[^\\n]*$`, 'gm');
  let count = 0;
  const contents = text.replace(region, (_, indent) => {
    count += 1;
    const lines = [
      `${indent}${CI_INPUTS_START} (written by scripts/contracts/ci-inputs.mjs: the files CI reads; edit that, never this)`,
      `${indent}paths:`,
      ...inputs.map((p) => `${indent}  - '${p.replace(/'/g, "''")}'`),
      `${indent}${CI_INPUTS_END}`,
    ];
    return lines.join('\n');
  });
  if (count !== 2) throw new Error(`ci-inputs: ${WORKFLOW} must hold two "${CI_INPUTS_START}" regions (push and pull_request), found ${count}`);
  return { file, contents };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(ciInputs().join('\n'));
}
