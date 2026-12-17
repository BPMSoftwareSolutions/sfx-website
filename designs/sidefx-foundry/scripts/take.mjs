// @ts-check
/**
 * Takes what the foundry's scenes stand on, once, as text: the organization as GitHub lists it, and one repository as its checkout holds it.
 * Nothing the pages draw is read live; they read what this wrote into data/. Run it again to take a newer state, then the design's check.
 *
 *   node designs/sidefx-foundry/scripts/take.mjs org <github-org> [--name <repo>]  data/org.json: every repository the organization lists
 *                                                                                (--name keeps a private repository's name: one the owner names in
 *                                                                                public already, as the intent names sfx-springboot)
 *   node designs/sidefx-foundry/scripts/take.mjs repo <checkout> <id> <file>...    data/repos/<id>.json and data/code/<id>/: the files, where
 *                                                                                each is accounted, the ways in to the members the scenes
 *                                                                                read, the Host operations it calls; each <file> copied
 *
 * The organization: `gh repo list` (the GitHub CLI, signed in as the person). This design is published with the website, which is public, so
 * a private repository is kept by its language and size only, never its name. A repository: `git ls-files` and `git rev-parse` in its
 * checkout, and the text of the files named.
 */
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { typeOf } from '../js/java.js';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = (/** @type {string} */ cmd, /** @type {string[]} */ args, cwd = DESIGN) => execFileSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 64 << 20 });
const write = (/** @type {string} */ p, /** @type {any} */ doc) => { fs.mkdirSync(path.dirname(path.join(DESIGN, p)), { recursive: true }); fs.writeFileSync(path.join(DESIGN, p), JSON.stringify(doc, null, 2) + '\n'); };
const sha = (/** @type {string | Buffer} */ b) => 'sha256:' + crypto.createHash('sha256').update(b).digest('hex');
const today = new Date().toISOString().slice(0, 10);

const [what, ...rest] = process.argv.slice(2);
if (what === 'org') {
  const org = rest[0];
  const keep = new Set(rest.flatMap((a, i) => (rest[i - 1] === '--name' ? [a] : [])));
  const list = JSON.parse(run('gh', ['repo', 'list', org, '--limit', '1000', '--json', 'name,primaryLanguage,diskUsage,isPrivate,isArchived,pushedAt,isFork']));
  const repositories = list
    .map((/** @type {any} */ r) => ({
      ...(r.isPrivate && !keep.has(r.name) ? {} : { name: r.name }),
      private: r.isPrivate,
      language: r.primaryLanguage?.name ?? null,
      kb: r.diskUsage,
      pushed: String(r.pushedAt).slice(0, 10),
      ...(r.isArchived ? { archived: true } : {}),
      ...(r.isFork ? { fork: true } : {}),
    }))
    // Named ones by name; the private ones after them, by language and size, so the order never says which is which.
    .sort((/** @type {any} */ a, /** @type {any} */ b) => (Number(!a.name) - Number(!b.name)) || (a.name ?? '').localeCompare(b.name ?? '') || String(a.language).localeCompare(String(b.language)) || a.kb - b.kb);
  // The process the listing stands for in the product (the catalogue's capability), and the command that took it here.
  write('data/org.json', { $schema: '../contracts/org.draft.schema.json', id: org, provider: 'github', capability: 'list-source-repositories', taken: today, by: 'gh repo list', repositories });
  console.log(`data/org.json: ${repositories.length} repositories, ${repositories.filter((/** @type {any} */ r) => r.name).length} named`);
} else if (what === 'repo') {
  const [checkout, id, ...files] = rest;
  const commit = run('git', ['rev-parse', '--short', 'HEAD'], checkout).trim();
  const listed = run('git', ['ls-files'], checkout).split('\n').filter(Boolean);
  const copied = files.map((f) => {
    const bytes = fs.readFileSync(path.join(checkout, f));
    const to = `data/code/${id}/${path.basename(f)}`;
    fs.mkdirSync(path.dirname(path.join(DESIGN, to)), { recursive: true });
    fs.writeFileSync(path.join(DESIGN, to), bytes);
    return { path: f, kept: to, digest: sha(bytes), lines: bytes.toString('utf8').split('\n').length - 1 };
  });
  // Every Host operation the code calls, and the files that call it: what the repository depends on outside itself.
  /** @type {Map<string, Set<string>>} */
  const ops = new Map();
  for (const f of listed.filter((f) => f.endsWith('.java'))) {
    const text = fs.readFileSync(path.join(checkout, f), 'utf8');
    for (const m of text.matchAll(/host\.call(?:Response)?\("([A-Za-z]+)"/g)) { if (!ops.has(m[1])) ops.set(m[1], new Set()); /** @type {Set<string>} */ (ops.get(m[1])).add(f); }
  }
  // Every call site of the subject's members, by the field that holds it (data/subject.json sites), outside the tests.
  const S = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/subject.json'), 'utf8')).sites;
  const call = new RegExp(`\\b${S.field}\\.(${S.members.join('|')})\\(`);
  /** @type {any[]} */
  const sites = [];
  for (const f of listed.filter((f) => f.endsWith('.java') && !f.startsWith('src/test/') && !f.startsWith('src/desktop-test/'))) {
    fs.readFileSync(path.join(checkout, f), 'utf8').split('\n').forEach((line, i) => {
      const m = call.exec(line);
      if (m) sites.push({ file: f, line: i + 1, member: m[1], text: line.trim().slice(0, 160) });
    });
  }
  // The collaborators each copied type holds, read where the repository declares them: each public method's name, parameters and return,
  // so a call's request is named as the collaborator names what it takes.
  /** @type {Record<string, any>} */
  const types = {};
  for (const c of copied.filter((x) => x.path.endsWith('.java'))) {
    for (const f of typeOf(fs.readFileSync(path.join(checkout, c.path), 'utf8')).fields) {
      const file = listed.find((x) => x.endsWith(`/${f.type}.java`));
      if (!file || types[f.type]) continue;
      const t = typeOf(fs.readFileSync(path.join(checkout, file), 'utf8'));
      types[f.type] = { file, methods: t.methods.filter((m) => m.public).map((m) => ({ name: m.name, line: m.line, params: m.params, returns: m.returns })) };
    }
  }
  write(`data/repos/${id}.json`, {
    $schema: '../../contracts/repo.draft.schema.json',
    id, commit, capability: 'read-source-repository', taken: today, by: 'git ls-files',
    files: listed,
    copied,
    types,
    operations: [...ops].map(([op, by]) => ({ op, files: [...by].sort() })).sort((a, b) => a.op.localeCompare(b.op)),
    sites,
  });
  console.log(`data/repos/${id}.json: ${listed.length} files at ${commit}, ${sites.length} call sites, ${ops.size} Host operations, ${copied.length} copied`);
} else {
  console.error('usage: take.mjs org <github-org> | take.mjs repo <checkout> <id> <file>...');
  process.exit(1);
}
