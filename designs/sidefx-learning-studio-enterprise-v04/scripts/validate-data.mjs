// Validates the design's authored data against its draft contracts and against what it names: the handoff package's
// own files (their bytes pinned by MANIFEST.json), the briefs in specs/curriculum.json, the reference index in
// references/OFFICIAL-SOURCES.md, and the Spring source at the course's pinned revision (read with git, never copied).
//
//   node designs/sidefx-learning-studio-enterprise-v04/scripts/validate-data.mjs [--only labs/<id>|courses|references|case-study|languages]
//
// Exits non-zero with every problem listed. Run from anywhere; paths resolve from this file.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Ajv from 'ajv/dist/2020.js';

export const design = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const website = resolve(design, '../..');
export const springCheckout = resolve(website, '../sfx-springboot');
export const springRevision = '607713693aaf1c1b07edf671294db7158c9dafbd';

const json = async (file) => JSON.parse(await readFile(file, 'utf8'));

export function makeAjv() {
  const ajv = new Ajv({ allErrors: true, strict: false });
  ajv.addFormat('date', { type: 'string', validate: (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(v).toISOString().slice(0, 10) === v });
  ajv.addFormat('uri', { type: 'string', validate: (v) => /^\w[\w+.-]*:[^\s]*$/.test(v) && URL.canParse(v) });
  return ajv;
}

/** The package's own files must still be the bytes MANIFEST.json pins; otherwise every derived screen is held. */
export async function checkManifest() {
  const manifest = await json(join(design, 'MANIFEST.json'));
  const problems = [];
  for (const [name, { sha256, size }] of Object.entries(manifest.files)) {
    const bytes = await readFile(join(design, name));
    const digest = createHash('sha256').update(bytes).digest('hex');
    if (digest !== sha256 || bytes.length !== size) problems.push(`${name}: bytes differ from MANIFEST.json (held)`);
  }
  return { manifest, problems };
}

/** The Spring file at the pinned revision, by reference: its text and digest. Cached per path. */
const springFiles = new Map();
export function springFile(path) {
  if (!springFiles.has(path)) {
    const text = execFileSync('git', ['-C', springCheckout, 'show', `${springRevision}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 22 });
    springFiles.set(path, { text, digest: 'sha256:' + createHash('sha256').update(text, 'utf8').digest('hex'), lines: text.replace(/\n$/, '').split('\n') });
  }
  return springFiles.get(path);
}

/** The reference index's rows: id, address, what it can and cannot support. */
export async function officialSources() {
  const text = await readFile(join(design, 'references/OFFICIAL-SOURCES.md'), 'utf8');
  const rows = new Map();
  for (const m of text.matchAll(/^\| `([a-z0-9-]+)` \| (https:\/\/\S+) \| (.+?) \| (.+?) \|$/gm)) rows.set(m[1], { id: m[1], url: m[2], can: m[3], cannot: m[4] });
  return rows;
}

export async function curriculum() {
  return json(join(design, 'specs/curriculum.json'));
}

/** Every pattern in a grammar must be valid and every token must join back to the text it classified. */
export async function languageProfiles() {
  const { compileGrammar } = await import(pathToFileURL(join(website, 'src/lib/source-syntax.js')).href);
  const file = join(design, 'data/source-languages.json');
  if (!existsSync(file)) return { profiles: {}, compile: () => null };
  const data = await json(file);
  return { data, compile: (id) => (data.languages[id] ? compileGrammar(data.languages[id].grammar ?? {}) : null) };
}

async function main() {
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
  const want = (key) => !only || only === key || (key.startsWith('labs/') && only === 'labs');
  const ajv = makeAjv();
  const problems = [];
  const fail = (where, message) => problems.push(`${where}: ${message}`);
  const compiled = new Map();
  const validate = async (where, value, schemaFile) => {
    if (!compiled.has(schemaFile)) compiled.set(schemaFile, ajv.compile(await json(join(design, 'contracts', schemaFile))));
    const check = compiled.get(schemaFile);
    if (!check(value)) for (const e of check.errors) fail(where, `${e.instancePath || '/'} ${e.message}${e.params ? ' ' + JSON.stringify(e.params) : ''}`);
  };

  const { problems: held } = await checkManifest();
  held.forEach((p) => fail('MANIFEST', p));

  const C = await curriculum();
  const briefs = new Map(C.paths.flatMap((p) => p.modules.flatMap((m) => m.lessons.map((l) => [l.id, { ...l, module: m.id, path: p.id }]))));
  const modules = new Map(C.paths.flatMap((p) => p.modules.map((m) => [m.id, { ...m, path: p.id }])));
  const sources = await officialSources();
  if (sources.size !== 17) fail('references/OFFICIAL-SOURCES.md', `expected 17 indexed sources, read ${sources.size}`);

  const labDir = join(design, 'data/labs');
  const labFiles = existsSync(labDir) ? (await readdir(labDir)).filter((f) => f.endsWith('.json')) : [];
  const labs = new Map();
  for (const f of labFiles) labs.set(f.replace(/\.json$/, ''), await json(join(labDir, f)));

  // Languages first: the labs' examples are classified with them.
  const languages = await languageProfiles();
  if (want('languages') && languages.data) {
    const policySchema = await json(join(website, 'contracts/policy/learning-source.schema.json'));
    const check = ajv.compile({ ...policySchema, $id: 'policy-language-draft', properties: { ...policySchema.properties, $schema: { type: 'string' } }, required: ['languages'] });
    if (!check({ $schema: 'draft', languages: { plain: { kind: 'code', extensions: [], fences: ['text'], tabWidth: 4 }, ...languages.data.languages } })) {
      for (const e of check.errors) fail('data/source-languages.json', `${e.instancePath} ${e.message}`);
    }
  }

  for (const [id, lab] of labs) {
    const where = `data/labs/${id}.json`;
    if (!want(`labs/${id}`)) continue;
    await validate(where, lab, 'lab-lesson.draft.schema.json');
    if (lab.id !== id) fail(where, `id ${lab.id} differs from its file name`);
    if (!existsSync(join(design, lab.sourceDocument))) fail(where, `sourceDocument ${lab.sourceDocument} does not exist`);
    else if (!lab.sourceDocument.includes(id)) fail(where, `sourceDocument ${lab.sourceDocument} is not this lab's specimen`);
    for (const b of lab.relatedBriefs ?? []) if (!briefs.has(b)) fail(where, `related brief ${b} is not in specs/curriculum.json`);
    const code = lab.code ?? {};
    const used = new Set();
    const need = (ids, at) => (ids ?? []).forEach((c) => { used.add(c); if (!code[c]) fail(where, `${at} names code ${c}, which the lab does not declare`); });
    if (lab.explore?.path) need([lab.explore.path], 'explore.path');
    (lab.explore?.reveals ?? []).forEach((r, i) => {
      need(r.code, `explore.reveals[${i}]`);
      for (const c of r.code ?? []) if (code[c] && code[c].kind !== r.kind) fail(where, `explore.reveals[${i}] is ${r.kind} but its code ${c} is ${code[c].kind}`);
      if (r.kind === 'framework-standard' && r.code?.length) fail(where, `explore.reveals[${i}] is a standard and carries code`);
    });
    need(lab.predict?.code, 'predict');
    (lab.predict?.answers ?? []).forEach((a, i) => need(a.code, `predict.answers[${i}]`));
    if (lab.predict && lab.predict.correct >= lab.predict.answers.length) fail(where, 'predict.correct is past the last answer');
    (lab.compare?.rows ?? []).forEach((r, i) => (r.code ?? []).forEach((lane, k) => need(lane, `compare.rows[${i}] lane ${k}`)));
    (lab.compare?.drills?.items ?? []).forEach((d, i) => need(d.code, `compare.drills[${i}]`));
    need(lab.explain?.code, 'explain');
    need(lab.check?.code, 'check');
    for (const c of Object.keys(code)) if (!used.has(c)) fail(where, `code ${c} is declared but never shown`);
    // Pinned ranges must exist in the file at the revision.
    const texts = [];
    for (const [cid, x] of Object.entries(code)) {
      if (x.kind === 'repository-source') {
        let file;
        try { file = springFile(x.path); } catch { fail(where, `code ${cid}: ${x.path} is not in sfx-springboot at ${springRevision}`); continue; }
        if (x.last < x.first) fail(where, `code ${cid}: last line before first`);
        if (x.last - x.first + 1 > 40) fail(where, `code ${cid}: excerpt longer than 40 lines`);
        if (x.last > file.lines.length) fail(where, `code ${cid}: ${x.path} has ${file.lines.length} lines, not ${x.last}`);
        texts.push(file.lines.slice(x.first - 1, x.last).join('\n'));
      } else {
        texts.push(x.lines.join('\n'));
        if (['xml', 'sql', 'hcl'].includes(x.language) && !languages.data?.languages?.[x.language]) console.warn(`warning: ${where} code ${cid}: no drafted grammar for ${x.language} yet (data/source-languages.json); it draws as plain text`);
        const classify = languages.compile(x.language);
        if (classify) {
          const lines = classify(x.lines.join('\n'));
          const joined = lines.map((tokens) => tokens.map((t) => t.text).join('')).join('\n');
          if (joined !== x.lines.join('\n')) fail(where, `code ${cid}: the ${x.language} grammar does not reproduce the text exactly`);
        }
      }
    }
    for (const t of lab.explore?.terms ?? []) {
      const pattern = new RegExp(`(?<![\\w$@-])${t.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w$-])`);
      if (!texts.some((x) => pattern.test(x))) fail(where, `term ${t.label} appears in none of the lab's code`);
    }
    const ids = (lab.explore?.terms ?? []).map((t) => t.id);
    if (new Set(ids).size !== ids.length) fail(where, 'two terms share an id');
  }

  if (want('courses')) {
    const file = join(design, 'data/courses.json');
    if (existsSync(file)) {
      const courses = await json(file);
      await validate('data/courses.json', courses, 'course-overlay.draft.schema.json');
      const navTitles = new Set();
      for (const [cid, c] of Object.entries(courses.courses ?? {})) {
        if (navTitles.has(c.navTitle)) fail('data/courses.json', `two courses share the sidebar name ${c.navTitle}`);
        navTitles.add(c.navTitle);
        for (const l of c.labs ?? []) if (labs.size && (!labs.has(l) || labs.get(l).course !== cid)) fail('data/courses.json', `${cid} owns lab ${l}, but the lab names another course or does not exist`);
        for (const l of c.sharedLabs ?? []) if (labs.size && (!labs.has(l) || !(labs.get(l).alsoIn ?? []).includes(cid))) fail('data/courses.json', `${cid} lists lab ${l}, but the lab does not list ${cid} in alsoIn`);
      }
      for (const [lid, lab] of labs) {
        if (!(courses.courses?.[lab.course]?.labs ?? []).includes(lid)) fail('data/courses.json', `lab ${lid} is not listed by its course ${lab.course}`);
      }
    }
  }

  if (want('references')) {
    const file = join(design, 'data/references.json');
    if (existsSync(file)) {
      const refs = await json(file);
      await validate('data/references.json', refs, 'references.draft.schema.json');
      for (const id of sources.keys()) if (!refs.references?.[id]) fail('data/references.json', `no entry for indexed source ${id}`);
      for (const [id, r] of Object.entries(refs.references ?? {})) {
        if (r.excerpt && sources.get(id) && new URL(r.excerpt.url).origin !== new URL(sources.get(id).url).origin) fail('data/references.json', `${id}: excerpt read from another site than the indexed address`);
      }
    }
  }

  if (want('case-study')) {
    const file = join(design, 'data/case-study.json');
    if (existsSync(file)) {
      const cs = await json(file);
      await validate('data/case-study.json', cs, 'case-study.draft.schema.json');
      for (const inv of cs.invariants ?? []) {
        for (const b of inv.briefs) if (!briefs.has(b)) fail('data/case-study.json', `${inv.id}: brief ${b} is not in specs/curriculum.json`);
        for (const l of inv.labs) if (labs.size && !labs.has(l)) fail('data/case-study.json', `${inv.id}: lab ${l} does not exist`);
      }
      for (const p of cs.providers ?? []) for (const m of p.modules) if (!modules.has(m)) fail('data/case-study.json', `${p.name}: module ${m} is not in specs/curriculum.json`);
    }
  }

  if (want('diagrams')) {
    const themeFile = join(design, 'data/diagram-theme.json');
    if (existsSync(themeFile)) await validate('data/diagram-theme.json', await json(themeFile), 'diagram-theme.draft.schema.json');
    const dir = join(design, 'data/diagrams');
    const files = existsSync(dir) ? (await readdir(dir)).filter((f) => f.endsWith('.json')) : [];
    const ids = new Set(files.map((f) => f.replace(/\.json$/, '')));
    for (const f of files) {
      const where = `data/diagrams/${f}`;
      const d = await json(join(dir, f));
      await validate(where, d, 'diagram.draft.schema.json');
      if (d.id !== f.replace(/\.json$/, '')) fail(where, `id ${d.id} differs from its file name`);
      const nodeIds = new Set((d.nodes ?? []).map((n) => n.id));
      const grouped = (d.groups ?? []).flatMap((g) => g.nodes);
      for (const id of grouped) if (!nodeIds.has(id)) fail(where, `a group names node ${id}, which the diagram does not declare`);
      for (const id of nodeIds) if (grouped.filter((x) => x === id).length !== 1) fail(where, `node ${id} must sit in exactly one group`);
      const edgeIds = new Set((d.edges ?? []).map((e) => e.id));
      for (const e of d.edges ?? []) for (const end of [e.from, e.to]) if (!nodeIds.has(end)) fail(where, `edge ${e.id} names node ${end}, which the diagram does not declare`);
      for (const id of d.flow ?? []) if (!edgeIds.has(id)) fail(where, `the flow names edge ${id}, which the diagram does not declare`);
      for (const n of d.notes ?? []) if (!nodeIds.has(n.node)) fail(where, `a note hangs under ${n.node}, which the diagram does not declare`);
      const lab = labs.get(d.derivedFrom?.lab);
      if (!lab) fail(where, `derivedFrom names lab ${d.derivedFrom?.lab}, which does not exist`);
      else if (!lab.code?.[d.derivedFrom.code]) fail(where, `derivedFrom names code ${d.derivedFrom.code}, which lab ${lab.id} does not declare`);
      else if (lab.explore?.path !== d.derivedFrom.code) fail(where, `derivedFrom names ${d.derivedFrom.code}, which is not lab ${lab.id}'s path figure`);
    }
    for (const [lid, lab] of labs) if (lab.explore?.diagram && !ids.has(lab.explore.diagram)) fail(`data/labs/${lid}.json`, `explore.diagram ${lab.explore.diagram} is not in data/diagrams/`);
    for (const [lid, lab] of labs) if (lab.explore?.diagram && !lab.explore.path) fail(`data/labs/${lid}.json`, 'a lab with a diagram keeps its path figure as the text version');
  }

  if (problems.length) {
    console.error(problems.join('\n'));
    process.exitCode = 1;
  } else {
    console.log(`ok: ${labs.size} labs${only ? ' (' + only + ')' : ''}`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
