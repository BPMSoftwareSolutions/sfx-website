// @ts-check
// Usage: node designs/learning-studio-scene-builder/compose.mjs <scene-id> ["description"] [--from-record]
//
// A description becomes a scene in the 3D estate engineering grammar (estate.mjs). The plan is made in an agent loop (agent-loop.mjs): the
// estate's ask-model produces it, the harness holds it to contracts/estate-plan.schema.json and says in sentences, with the JSON path, every
// way it breaks, and the model mends it in the same conversation until it holds. Then System One types every structural fact of the plan
// (each run waited on type.wait seconds; a run that gives no answer is asked again as a new run, three in a row stop the work), the scene is
// assembled and held to the estate design's contracts (estate-assembly, estate-screen) and to its names resolving; whatever fails goes back
// to the plan's own conversation as findings, and the plan is typed, assembled and checked again, round after round, until the scene holds.
// A round that changes nothing (the plan comes back the same, or the same findings three rounds running) stops the work. Every call goes
// through the installed sfx-api command and the session `sfx login` keeps (estate-cli.mjs): no password is asked for and the session is
// never shown. What was answered is recorded in data/estate/<scene-id>.json (the description, every ask-model turn and System One run by id,
// the plan and its digest, the scene's rounds, System One's answers), and the page is written from that record: estate/<scene-id>.html with
// estate/estate-data-<scene-id>.js, opened from the files on disk.
// Flags: without a description, the recorded one is composed again. --from-record asks nothing: the page is drawn again from the record,
// as after a change to the words or to the estate design; a record whose answers were given to other questions is refused.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { agent, askModel } from './agent-loop.mjs';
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

  // 1. The plan, an agent loop: ask-model produces it, the harness holds it to the plan's contract, the model mends what is found.
  const C = vocab.questions.compose;
  const T = vocab.questions.type;
  const planCheck = /** @type {any} */ (ajv.getSchema('https://www.sidefx.io/designs/learning-studio-scene-builder/estate-plan.draft.schema.json'));
  const shorten = (/** @type {string} */ f) => (f.length > 600 ? `${f.slice(0, 600)}…` : f);
  const contractFindings = (/** @type {any} */ validate, /** @type {string} */ what) => validate.errors.slice(0, 16).map((/** @type {any} */ e) =>
    `${what} breaks its contract at ${e.instancePath || '(root)'}: ${e.message}${e.params?.allowedValues ? ` (${e.params.allowedValues.join(', ')})` : ''}${e.params?.additionalProperty ? ` (${e.params.additionalProperty})` : ''}.`);
  const validatePlan = (/** @type {any} */ v) => (planCheck(v) ? [] : contractFindings(planCheck, 'The plan'));
  const asking = askModel(C.capability, C.namespace, { wait: C.wait });
  /** @type {any} */
  let lastTurn = null;
  const ask = async (/** @type {any} */ request) => { const turn = await asking(request); if (!turn.timedOut) lastTurn = turn; return turn; };
  const planner = agent({ name: 'plan', request: planRequest(description, vocab), validate: validatePlan, ask, log: (line) => console.log(`ask-model     ${line}`) });

  /** System One types every structural fact; a run that gives no answer is asked again as a new run, three in a row stop the work. */
  const systemOneRuns = /** @type {string[]} */ ([]);
  const typePlan = async (/** @type {any} */ plan) => {
    const typing = typeRequest(description, plan, vocab);
    for (let tries = 1; ; tries++) {
      const typed = await observe(T.capability, T.namespace, typing, { wait: T.wait });
      if (typed.run) systemOneRuns.push(typed.run);
      const t = typed.outcome;
      if (typed.code === 0 && typed.run && t?.status === 'ANSWERED') {
        console.log(`System One    run ${typed.run}, ${t.model}, ${typed.seconds}s, ${Object.keys(typing.questions).length} questions, ${t.usage?.input_tokens} tokens in, ${t.usage?.output_tokens} out`);
        return { typing, typed, t };
      }
      const why = typed.timedOut ? `no answer in ${T.wait}s` : `no answer (exit ${typed.code}${t?.status ? `, ${t.status}` : ''})`;
      if (tries >= 3) stop(`System One gave ${why} three times in a row${typed.run ? ` (last run ${typed.run})` : ''}.\n${(t?.detail ? JSON.stringify(t.detail) : typed.err).slice(0, 800)}`);
      console.log(`System One    ${why}${typed.run ? ` (run ${typed.run})` : ''}; asking again`);
    }
  };
  /** @param {any} a */
  const kept = (a) => (a.type === 'noul' ? { type: 'noul', noul: a.noul } : {
    type: a.type, choice: a.choice, ...(a.confidence !== undefined ? { confidence: a.confidence } : {}),
    probabilities: Object.fromEntries(Object.entries(/** @type {Record<string, number>} */ (a.probabilities ?? { [a.choice]: 1 })).sort((x, y) => y[1] - x[1]).slice(0, 5)),
  });

  const { makeAjv } = await import(pathToFileURL(path.join(root, 'designs/3d-estate-engineering/scripts/approval.mjs')).href);
  const estateContracts = makeAjv();
  /** What breaks in the finished scene, as sentences about the plan that made it. */
  const sceneFindings = (/** @type {any} */ plan, /** @type {any} */ answers, /** @type {string} */ composeRun, /** @type {string} */ typeRun) => {
    try {
      const { assembly, screen } = assembleEstate({ id, plan, answers, runs: { compose: composeRun, type: typeRun } }, vocab);
      const found = /** @type {string[]} */ ([]);
      for (const [schema, value, what] of [['estate-assembly.draft.schema.json', assembly, 'The scene assembled from your plan'], ['estate-screen.draft.schema.json', screen, 'The screen drawn from your plan']]) {
        const validate = estateContracts.validator(schema);
        if (!validate(value)) found.push(...contractFindings(validate, what).map((f) => `${f} Change the plan so the scene holds.`));
      }
      found.push(...unresolved(assembly, screen, vocab).map((f) => `In the scene made from your plan: ${f}. Change the plan so every name resolves.`));
      return found;
    } catch (e) {
      return [`The scene could not be assembled from your plan: ${/** @type {Error} */ (e).message}. Change the plan so it can.`];
    }
  };

  let plan;
  try { plan = await planner.run(); } catch (e) { stop(/** @type {Error} */ (e).message); }
  /** @type {{round: number, found: string[]}[]} */
  const rounds = [];
  /** @type {any} */
  let made;
  for (let round = 1, same = 0, previous = ''; ; round++) {
    const now = await typePlan(plan);
    const answers = Object.fromEntries(Object.entries(now.t.answers).map(([q, a]) => [q, kept(a)]));
    const composeRun = planner.runs.filter((r) => !r.unanswered).at(-1).run;
    const found = sceneFindings(plan, answers, composeRun, now.typed.run);
    rounds.push({ round, found: found.map(shorten) });
    console.log(`scene         round ${round}: ${found.length ? `${found.length} found` : 'holds'}`);
    for (const f of found.slice(0, 12)) console.log(`              ${shorten(f).slice(0, 220)}`);
    if (!found.length) { made = { plan, now, answers, composeRun, turn: lastTurn }; break; }
    same = JSON.stringify(found) === previous ? same + 1 : 0;
    previous = JSON.stringify(found);
    if (same >= 2) stop(`The scene broke the same ${found.length} way(s) three rounds running; the plan is not mending:\n  ${found.join('\n  ')}`);
    try { plan = await planner.run(found); } catch (e) { stop(/** @type {Error} */ (e).message); }
  }
  record = {
    $schema: '../../contracts/estate-record.schema.json',
    id,
    description,
    compose: { run: made.composeRun, provider: made.turn.provider.split('/')[0], model: made.turn.provider.split('/').slice(1).join('/'), planDigest: digestOf(made.plan), usage: made.turn.usage ?? {}, runs: planner.runs },
    plan: made.plan,
    type: { run: made.now.typed.run, model: made.now.t.model, requestDigest: digestOf(made.now.typing), usage: made.now.t.usage, runs: systemOneRuns },
    scene: rounds,
    answers: made.answers,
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
