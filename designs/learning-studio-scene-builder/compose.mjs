// @ts-check
// Usage: node designs/learning-studio-scene-builder/compose.mjs <scene-id> ["description"] [--from-record]
//
// A description becomes a scene in the 3D estate engineering grammar (estate.mjs): the estate's ask-model composes its plan, System One types
// every structural fact of that plan, and the scene is assembled and drawn by the estate design's own renderer. Two estate runs, through the
// installed sfx-api command and the session `sfx login` keeps (estate-cli.mjs): no password is asked for and the session is never shown.
// What both answered is recorded in data/estate/<scene-id>.json (the description, each run's id, the plan and its digest, System One's
// answers), and the scene's page is written from that record: estate/<scene-id>.html with estate/estate-data-<scene-id>.js, opened from the
// files on disk. Without a description, the recorded one is composed again. With --from-record nothing is asked: the page is drawn again from
// the record, as after a change to the words or to the estate design; a record whose answers were given to other questions is refused.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { observe } from './estate-cli.mjs';
import { LAST, Q, assembleEstate, digestOf, estateVocabulary, planRequest, typeRequest, unresolved } from './estate.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const readJson = (/** @type {string} */ file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const args = process.argv.slice(2);
const fromRecord = args.includes('--from-record');
const [id, given] = args.filter((a) => !a.startsWith('--'));
if (!id || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
  console.error('Usage: node designs/learning-studio-scene-builder/compose.mjs <scene-id> ["description"] [--from-record]');
  process.exit(2);
}
const recordFile = path.join(here, 'data/estate', `${id}.json`);
const stop = (/** @type {string} */ message) => { console.error(message); process.exit(1); };

const vocab = estateVocabulary();
const ajv = new Ajv2020({ allErrors: true, strict: false });
for (const name of ['estate-plan.schema.json', 'estate-questions.schema.json', 'estate-record.schema.json']) ajv.addSchema(readJson(path.join(here, 'contracts', name)));
const check = (/** @type {string} */ schemaId, /** @type {unknown} */ value, /** @type {string} */ what) => {
  const validate = /** @type {any} */ (ajv.getSchema(schemaId));
  if (!validate(value)) stop(`${what} breaks its contract:\n  ${validate.errors.slice(0, 12).map((/** @type {any} */ e) => `${e.instancePath || '(root)'} ${e.message}`).join('\n  ')}`);
};
check('https://www.sidefx.io/designs/learning-studio-scene-builder/estate-questions.draft.schema.json', vocab.questions, 'data/estate-questions.json');

/** @type {any} */
let record;
if (fromRecord) {
  if (!fs.existsSync(recordFile)) stop(`No record for ${id}: compose it first.`);
  record = readJson(recordFile);
} else {
  const description = (given ?? (fs.existsSync(recordFile) ? readJson(recordFile).description : '')).replace(/\r\n?/g, '\n').trim();
  if (!description) stop(`No description: give one, or compose ${id} first.`);

  // 1. ask-model composes the plan.
  const C = vocab.questions.compose;
  const composed = await observe(C.capability, C.namespace, planRequest(description, vocab));
  const o = composed.outcome;
  const plan = o?.normalizedResponse?.structuredValue;
  if (composed.code !== 0 || !composed.run || o?.disposition !== 'MODEL_RESPONSE_OBTAINED' || !plan) {
    stop(`ask-model did not compose a plan (exit ${composed.code}${composed.run ? `, run ${composed.run}` : ''}${o?.disposition ? `, ${o.disposition}` : ''}).\n${composed.err.slice(0, 1200)}`);
  }
  check('https://www.sidefx.io/designs/learning-studio-scene-builder/estate-plan.draft.schema.json', plan, `The plan of ask-model run ${composed.run}`);
  console.log(`ask-model     run ${composed.run}, ${o.resolvedProvider}, ${composed.seconds}s, ${o.usage?.inputTokens} tokens in, ${o.usage?.outputTokens} out`);

  // 2. System One types every structural fact of it.
  const T = vocab.questions.type;
  const typing = typeRequest(description, plan, vocab);
  const typed = await observe(T.capability, T.namespace, typing);
  const t = typed.outcome;
  if (typed.code !== 0 || !typed.run || t?.status !== 'ANSWERED') {
    stop(`System One did not answer (exit ${typed.code}${typed.run ? `, run ${typed.run}` : ''}${t?.status ? `, ${t.status}` : ''}).\n${(t?.detail ? JSON.stringify(t.detail) : typed.err).slice(0, 1200)}`);
  }
  console.log(`System One    run ${typed.run}, ${t.model}, ${typed.seconds}s, ${Object.keys(typing.questions).length} questions, ${t.usage?.input_tokens} tokens in, ${t.usage?.output_tokens} out`);
  /** @param {any} a */
  const kept = (a) => (a.type === 'noul' ? { type: 'noul', noul: a.noul } : {
    type: a.type, choice: a.choice, ...(a.confidence !== undefined ? { confidence: a.confidence } : {}),
    probabilities: Object.fromEntries(Object.entries(/** @type {Record<string, number>} */ (a.probabilities ?? { [a.choice]: 1 })).sort((x, y) => y[1] - x[1]).slice(0, 5)),
  });
  record = {
    $schema: '../../contracts/estate-record.schema.json',
    id,
    description,
    compose: { run: composed.run, provider: o.resolvedProvider, model: o.resolvedModel, planDigest: digestOf(plan), usage: o.usage },
    plan,
    type: { run: typed.run, model: t.model, requestDigest: digestOf(typing), usage: t.usage },
    answers: Object.fromEntries(Object.entries(t.answers).map(([q, a]) => [q, kept(a)])),
  };
  fs.mkdirSync(path.dirname(recordFile), { recursive: true });
  fs.writeFileSync(recordFile, `${JSON.stringify(record, null, 2)}\n`);
}

// 3. The scene, assembled from the record, held to the estate design's contracts, its names resolved.
check('https://www.sidefx.io/designs/learning-studio-scene-builder/estate-record.draft.schema.json', record, `data/estate/${id}.json`);
const asked = typeRequest(record.description, record.plan, vocab);
if (digestOf(asked) !== record.type.requestDigest) stop(`${id} was typed with other questions than today's words compose: run compose.mjs ${id} again.`);
const { assembly, screen } = assembleEstate({ ...record, runs: { compose: record.compose.run, type: record.type.run } }, vocab);
const { makeAjv } = await import(pathToFileURL(path.join(root, 'designs/3d-estate-engineering/scripts/approval.mjs')).href);
const estate = makeAjv();
for (const [schema, value, what] of [['estate-assembly.draft.schema.json', assembly, 'The assembly'], ['estate-screen.draft.schema.json', screen, 'The screen']]) {
  const validate = estate.validator(schema);
  if (!validate(value)) stop(`${what} breaks the estate's contract:\n  ${validate.errors.slice(0, 12).map((/** @type {any} */ e) => `${e.instancePath || '(root)'} ${e.message}`).join('\n  ')}`);
}
const loose = unresolved(assembly, screen, vocab);
if (loose.length) stop(`Names that do not resolve:\n  ${loose.join('\n  ')}`);

// 4. The page: the app's own shell around the estate view, as the estate design draws its pages (its scripts/render.mjs), from this folder.
const load = (/** @type {string} */ p) => import(pathToFileURL(path.join(root, p)).href);
const { html, raw } = await load('src/lib/html.js');
const { workbenchPage, crumb, pageTitle } = await load('src/views/workbench/shell.js');
const { endpoints } = await load('src/policy/endpoints.js');
const { workbenchPolicy } = await load('src/policy/workbench.js');
const { workbenchProjects } = await load('src/content/workbench.js');
const VIEW = readJson(path.join(root, 'contracts/workbench/view.schema.json')).$defs;
const ORIGIN = 'https://www.sidefx.io';
const ctx = {
  path: `/workbench/compose/${id}`,
  asset: (/** @type {string} */ p) => `../../../public${p}`,
  origin: ORIGIN,
  page: { path: `/workbench/compose/${id}`, key: `estate-${id}`, title: screen.title, description: screen.about, sitemap: false, noindex: true },
  data: {
    token: 'design',
    nav: { pinned: [], projects: workbenchProjects.map((/** @type {any} */ p) => ({ id: p.id, name: p.name, color: p.color, count: 0, conversations: [] })), groups: [], archivedCount: 0 },
    network: { state: VIEW.networkState.properties.state.enum[0], capability: workbenchPolicy.ov3.capability, namespace: workbenchPolicy.ov3.namespace },
  },
  viewer: { kind: 'identity', name: 'Sample engineer', roles: ['workbench'], signOut: { action: endpoints.adminSignOut, token: 'design' } },
};
const body = workbenchPage(ctx, {
  title: screen.title,
  where: { kind: 'compose' },
  top: html`${crumb('#', 'canvas', 'Compose')}${pageTitle('canvas', assembly.title)}`,
  bar: raw('<div class="wb-cc-bar ee-bar" data-ee-bar></div>'),
  body: raw(`<div class="wb-cc ee-root" id="wb-view" tabindex="-1" data-ee-page="${id}"></div>`),
  sideClosed: true,
  mainClass: 'wb-cc-main',
  raw: true,
  styles: ['/css/workbench-machinery.css', '/css/workbench-views.css', '/css/workbench-compose.css'],
});
const scripts = [
  '../../sidefx-learning-studio-spatial-v05/screens/spatial-objects.js',
  '../../sidefx-learning-studio-spatial-v05/scripts/spatial-renderer.js',
  `estate-data-${id}.js`,
  '../../3d-estate-engineering/scripts/estate-renderer.js',
  '../../3d-estate-engineering/scripts/estate.js',
].map((src) => `<script src="${src}" defer></script>`).join('\n');
const GENERATED = 'generated by designs/learning-studio-scene-builder/compose.mjs from a recorded description; a design never ships';
const page = String(body).split(ORIGIN).join('').replace('</head>', `<link rel="stylesheet" href="../../3d-estate-engineering/scripts/estate.css">\n${scripts}\n</head>`);
const out = path.join(here, 'estate');
fs.mkdirSync(out, { recursive: true });
const kinds = vocab.catalog.families.map((/** @type {string} */ f) => vocab.families[f]);
fs.writeFileSync(path.join(out, `estate-data-${id}.js`), `// ${GENERATED}\nwindow.SFXEstate = ${JSON.stringify({ catalog: vocab.catalog, changes: vocab.changes, kinds, assembly, screen })};\n`);
fs.writeFileSync(path.join(out, `${id}.html`), `<!-- ${GENERATED} -->\n${page}`);

// 5. What was decided, and by whom.
const a = record.answers;
const p = (/** @type {any} */ x) => (x?.probabilities?.[x.choice] ?? 0).toFixed(2);
const n = (/** @type {any} */ x) => (x?.noul ?? 0).toFixed(2);
console.log(`\n${assembly.title}: ${assembly.cards.length - 1} capabilities in ${record.plan.estate.name}, ${assembly.bindings.length} binding${assembly.bindings.length === 1 ? '' : 's'}, ${assembly.flows.length} flows`);
for (const b of record.plan.bindings) console.log(`  binding ${b.consumer} <- ${b.provider}: stated ${n(a[Q.stated(b.id)])}, ${a[Q.wire(b.id)]?.choice} (${p(a[Q.wire(b.id)])}), call ${a[Q.call(b.id)]?.choice} (${p(a[Q.call(b.id)])})`);
for (const c of record.plan.capabilities) {
  const stops = a[Q.stops(c.id)]?.choice;
  console.log(`  ${c.name.padEnd(16)} ends ${a[Q.ends(c.id)]?.choice} (${p(a[Q.ends(c.id)])}) at ${stops === LAST ? 'its last operation' : stops}, returns ${a[Q.returns(c.id)]?.choice}, published ${n(a[Q.publish(c.id)])}; machines ${c.operations.map((/** @type {any} */ op) => `${op.label}=${a[Q.machine(c.id, op.id)]?.choice}`).join(', ')}`);
}
for (const k of Object.keys(a).filter((q) => q.startsWith('together:'))) console.log(`  ${k}: ${n(a[k])}`);
for (const f of assembly.flows) console.log(`  flow ${f.id}: ${f.steps.map((/** @type {string[]} */ s) => s.join(' + ')).join(' -> ')}`);
console.log(`\nWrote ${path.relative(root, path.join(out, `${id}.html`))}`);
