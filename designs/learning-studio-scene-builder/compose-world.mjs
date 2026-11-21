// @ts-check
// Usage: node designs/learning-studio-scene-builder/compose-world.mjs <episode-id> [--description-file <file>] [--from-record | --typing | --continue | --from-runs brief:<run>,plan:<run>[,review:<run>...]]
//
// A description that tells a living business becomes an episode of the business world (designs/business-world), played on its stage and in
// its editions. The estate's ask-model works as a conveyor that refines its own output until it holds (the owner, 2026-11-21: "create a
// conveyor of models that refine the outputs (briefs, etc.) until high-fidelity is achieved"), each station an agent loop (agent-loop.mjs:
// "produce JSON, validate it, fix it, validate and move on"): the director's brief, the plan composed from the description and the brief
// and held to world.mjs's rules, and reviews of the plan against the description whose gaps go back to the plan's own conversation, round
// after round, with no cap. Then System One types its structure (run A) and grounds each choice in the lesson's own words (run B). Every run goes through the installed
// sfx-api command and the session `sfx login` keeps (estate-cli.mjs): no password is asked for and the session is never shown. What the
// estate answered is recorded in data/world/<episode-id>.json, and the episode is assembled from the record into the business world:
//   data/episodes/<id>.json, data/floors/<id>.json (the episode's own floor), data/scenes/<id>.json, data/tabletop/<id>.json, and in data/cast.json and
//   data/film.json the places, roles, characters and voices it adds (what an earlier run of the same episode added is replaced).
// The description goes into the business world's design-discussion.md once, as the owner's words, so the episode can quote it.
// A person the world does not have yet needs a figure of their own (data/objects/cast.json): their briefs are written to
// data/world/<id>.figures.json and the command stops, to be run again with --from-record once the figures are authored.
// With --from-record nothing is asked: the episode is assembled again from the record, as after a change to the assembly or the voices.
// What the conveyor composed (the description, the brief, the plan, its runs) is kept in data/world/<id>.composed.json before System One is
// asked, so --typing asks System One again without composing again; --from-runs rebuilds it from the estate's retained runs, as after a
// client that stopped while System One was asked. --continue takes the conveyor up again from what it composed: the plan agent's
// conversation starts from the kept plan, with what today's rules find in it and what the last review left as its next findings, and the
// reviews go on from there.
// Then: BW_EPISODE=<id> node designs/business-world/scripts/check.mjs, film.mjs --voice, render.mjs.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { agent, askModel } from './agent-loop.mjs';
import { observe, readRun } from './estate-cli.mjs';
import { parseAnswer } from './agent-loop.mjs';
import { BW, Q, assembleWorld, briefRequest, digestOf, groundRequest, normalize, planProblems, planRequest, reviewRequest, typeRequest, worldVocabulary } from './world.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const readJson = (/** @type {string} */ file) => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
const args = process.argv.slice(2);
const fromRecord = args.includes('--from-record');
const typingOnly = args.includes('--typing');
const carryOn = args.includes('--continue');
const fromRuns = args.includes('--from-runs') ? args[args.indexOf('--from-runs') + 1] : null;
const descFile = args.includes('--description-file') ? args[args.indexOf('--description-file') + 1] : null;
const id = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--description-file' && args[i - 1] !== '--from-runs');
const stop = (/** @type {string} */ message, code = 1) => { console.error(message); process.exit(code); };
if (!id || !/^[a-z][a-z0-9-]*$/.test(id)) stop('Usage: node designs/learning-studio-scene-builder/compose-world.mjs <episode-id> [--description-file <file>] [--from-record]', 2);
const recordFile = path.join(here, 'data/world', `${id}.json`);

const vocab = await worldVocabulary();
// The world as it was before this episode: what an earlier composing of the same episode added to it (its places, roles, characters and
// voices) is set aside before anything is asked or assembled, so the models see the world without the episode's own earlier self, and the
// episode is assembled again with the same ids.
const addedFile = path.join(here, 'data/world', `${id}.added.json`);
const before = fs.existsSync(addedFile) ? readJson(addedFile) : { places: [], roles: [], characters: [], voices: [] };
vocab.cast = { ...vocab.cast, places: vocab.cast.places.filter((/** @type {any} */ p) => !before.places.includes(p.id)), roles: vocab.cast.roles.filter((/** @type {any} */ r) => !before.roles.includes(r.id)), characters: vocab.cast.characters.filter((/** @type {any} */ c) => !before.characters.includes(c.id)).map((/** @type {any} */ c) => ({ ...c, episodes: c.episodes.filter((/** @type {string} */ e) => e !== id) })) };
vocab.film = { ...vocab.film, voices: Object.fromEntries(Object.entries(vocab.film.voices).filter(([k]) => !before.voices.includes(k))) };
const ajv = new Ajv2020({ allErrors: true, strict: false });
for (const name of ['world-brief.schema.json', 'world-plan.schema.json', 'world-review.schema.json', 'world-questions.schema.json', 'world-record.schema.json']) ajv.addSchema(readJson(path.join(here, 'contracts', name)));
const errorsOf = (/** @type {string} */ schemaId, /** @type {unknown} */ value) => {
  const validate = /** @type {any} */ (ajv.getSchema(schemaId));
  return validate(value) ? [] : validate.errors.slice(0, 16).map((/** @type {any} */ e) => `${e.instancePath || '(root)'} ${e.message}${e.params?.allowedValues ? ` (${e.params.allowedValues.join(', ')})` : ''}${e.params?.additionalProperty ? ` (${e.params.additionalProperty})` : ''}`);
};
const PLAN = 'https://www.sidefx.io/designs/learning-studio-scene-builder/world-plan.draft.schema.json';
const BRIEF = 'https://www.sidefx.io/designs/learning-studio-scene-builder/world-brief.draft.schema.json';
const REVIEW = 'https://www.sidefx.io/designs/learning-studio-scene-builder/world-review.draft.schema.json';
const bad = errorsOf('https://www.sidefx.io/designs/learning-studio-scene-builder/world-questions.draft.schema.json', vocab.questions);
if (bad.length) stop(`data/world-questions.json breaks its contract:\n  ${bad.join('\n  ')}`);

/**
 * System One's answers to a request, kept as the record keeps them (each answer's choice and its five likeliest options): asked in batches
 * of type.batch questions over the same state, each run waited on type.wait seconds at most; a batch that does not answer is asked again as
 * a new run (the one that hung stays in the estate), and three in a row stop the work.
 * @param {any} request @param {string} what
 */
async function typed(request, what) {
  const T = vocab.questions.type;
  const ids = Object.keys(request.questions);
  /** @type {string[]} */
  const runs = [];
  /** @type {Record<string, any>} */
  const answers = {};
  let model = '';
  for (let k = 0; k < ids.length; k += T.batch) {
    const part = { ...request, questions: Object.fromEntries(ids.slice(k, k + T.batch).map((q) => [q, request.questions[q]])) };
    for (let tries = 1; ; tries++) {
      const r = await observe(T.capability, T.namespace, part, { wait: T.wait });
      const t = r.outcome;
      if (r.code === 0 && r.run && t?.status === 'ANSWERED') {
        runs.push(r.run); model = t.model;
        for (const [q, a] of Object.entries(t.answers)) answers[q] = { choice: /** @type {any} */ (a).choice ?? String(/** @type {any} */ (a).noul), ...(/** @type {any} */ (a).confidence !== undefined ? { confidence: /** @type {any} */ (a).confidence } : {}), probabilities: Object.fromEntries(Object.entries(/** @type {Record<string, number>} */ (/** @type {any} */ (a).probabilities ?? {})).sort((x, y) => y[1] - x[1]).slice(0, 5)) };
        console.log(`System One    ${what} ${Math.floor(k / T.batch) + 1} of ${Math.ceil(ids.length / T.batch)}: run ${r.run}, ${t.model}, ${r.seconds}s, ${Object.keys(part.questions).length} questions`);
        break;
      }
      const why = r.timedOut ? `no answer in ${T.wait}s` : `no answer (exit ${r.code}${t?.status ? `, ${t.status}` : ''})`;
      if (tries >= 3) stop(`System One gave ${what} ${why} three times in a row${r.run ? ` (last run ${r.run})` : ''}.\n${(t?.detail ? JSON.stringify(t.detail) : r.err).slice(0, 800)}`);
      console.log(`System One    ${what}: ${why}${r.run ? ` (run ${r.run})` : ''}; asking again`);
    }
  }
  return { run: runs[0], runs, model, requestDigest: digestOf(request), answers };
}

/**
 * What the conveyor composed, rebuilt from the estate's retained runs: the brief's and the plan's answers, read again and held to their
 * contracts and rules as the conveyor held them, and what the last review found. @param {string} spec brief:<run>,plan:<run>,review:<run>...
 */
async function retained(spec) {
  const named = spec.split(',').map((x) => x.split(':'));
  const text = async (/** @type {string} */ run) => {
    const r = await readRun(run);
    const t = r.outcome?.normalizedResponse?.text ?? r.outcome?.response?.text;
    if (!t) stop(`run ${run} keeps no answer (exit ${r.code}).\n${r.err.slice(0, 400)}`);
    const read = parseAnswer(t);
    if ('error' in read) stop(`run ${run}: ${read.error}`);
    return read.value;
  };
  const runOf = (/** @type {string} */ k) => named.filter(([s]) => s === k).map(([, r]) => r);
  const [briefRun] = runOf('brief'), [planRun] = runOf('plan');
  if (!briefRun || !planRun) stop('--from-runs needs brief:<run> and plan:<run>');
  const brief = await text(briefRun), plan = await text(planRun);
  const broken = [...errorsOf(BRIEF, brief), ...(() => { normalize(plan); const e = errorsOf(PLAN, plan); return e.length ? e : planProblems(plan, vocab); })()];
  if (broken.length) stop(`the retained brief and plan do not hold:\n  ${broken.join('\n  ')}`);
  const reviews = runOf('review');
  const last = reviews.length ? await text(reviews[reviews.length - 1]) : { gaps: [] };
  return { brief, plan, run: planRun, runs: named.map(([station, run]) => ({ station, run })), unresolved: last.gaps ?? [] };
}

/**
 * The episode landed in the business world from a record: held to the record's contract and digests, assembled, and written there (its files,
 * and the places, roles, characters and voices it adds; the description into design-discussion.md once). Returns the assembly.
 * @param {any} record
 */
function land(record) {
  const recordBad = errorsOf('https://www.sidefx.io/designs/learning-studio-scene-builder/world-record.draft.schema.json', record);
  if (recordBad.length) stop(`data/world/${id}.json breaks its contract:\n  ${recordBad.join('\n  ')}`);
  if (digestOf(record.plan) !== record.compose.planDigest) stop(`data/world/${id}.json's plan is not the plan ask-model composed.`);
  if (digestOf(typeRequest(record.description, record.plan, vocab)) !== record.typeA.requestDigest) stop(`${id} was typed with other questions than today's words ask: compose it again.`);
  if (digestOf(groundRequest(record.description, record.plan, record.answers[Q.exercise].choice, vocab)) !== record.typeB.requestDigest) stop(`${id} was grounded with other questions than today's words ask: compose it again.`);
  const out = assembleWorld({ ...record, compose: { run: record.compose.run } }, vocab);
  console.log(`floor         ${Object.keys(out.lay.cells).length} parts in ${out.lay.rows.length} rows (${out.lay.rows.join(', ')}), ${out.diagram.edges.length} links, ${out.diagram.flows.length} flows`);
  const write = (/** @type {string} */ rel, /** @type {unknown} */ value) => { fs.mkdirSync(path.dirname(path.join(BW, rel)), { recursive: true }); fs.writeFileSync(path.join(BW, rel), `${JSON.stringify(value, null, 2)}\n`); };
  write(`data/episodes/${id}.json`, out.episode);
  write(`data/floors/${id}.json`, out.diagram);
  write(`data/scenes/${id}.json`, out.scene);
  write(`data/tabletop/${id}.json`, out.tabletop);
  /** A list of objects, one to a line, as the business world's own files are laid out. @param {any} doc @param {string[]} lists */
  const layOut = (doc, lists) => {
    let text = `${JSON.stringify(doc, null, 2)}\n`;
    for (const key of lists) {
      const one = (/** @type {any} */ x) => JSON.stringify(x).replace(/^\{/, '{ ').replace(/\}$/, ' }').replace(/":/g, '": ').replace(/,"/g, ', "');
      const items = doc[key];
      const pretty = JSON.stringify(items, null, 2).split('\n').map((l, i) => (i ? `  ${l}` : l)).join('\n');
      text = text.replace(`"${key}": ${pretty}`, `"${key}": [\n${items.map((/** @type {any} */ x) => `    ${one(x)}`).join(',\n')}\n  ]`);
    }
    return text;
  };
  const castFile = path.join(BW, 'data/cast.json'), filmFile = path.join(BW, 'data/film.json');
  const cast = readJson(castFile), film = readJson(filmFile);
  cast.places = cast.places.filter((/** @type {any} */ p) => !before.places.includes(p.id));
  cast.roles = cast.roles.filter((/** @type {any} */ r) => !before.roles.includes(r.id));
  cast.characters = cast.characters.filter((/** @type {any} */ x) => !before.characters.includes(x.id)).map((/** @type {any} */ x) => ({ ...x, episodes: x.episodes.filter((/** @type {string} */ e) => e !== id) }));
  for (const v of before.voices) delete film.voices[v];
  cast.places.push(...out.world.places);
  cast.roles.push(...out.world.roles);
  cast.characters.push(...out.world.characters);
  for (const x of cast.characters) if (out.world.existing.includes(x.id) && !x.episodes.includes(id)) x.episodes.push(id);
  Object.assign(film.voices, out.voices);
  fs.writeFileSync(castFile, layOut(cast, ['roles', 'places', 'characters']));
  const filmText = fs.readFileSync(filmFile, 'utf8');
  const voicesBlock = `"voices": {\n${Object.entries(film.voices).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v).replace(/^\{/, '{ ').replace(/\}$/, ' }').replace(/":/g, '": ').replace(/,"/g, ', "')}`).join(',\n')}\n  }`;
  fs.writeFileSync(filmFile, filmText.replace(/"voices": \{[\s\S]*?\n {2}\}/, voicesBlock));
  fs.writeFileSync(addedFile, `${JSON.stringify({ places: out.world.places.map((/** @type {any} */ p) => p.id), roles: out.world.roles.map((/** @type {any} */ r) => r.id), characters: out.world.characters.map((/** @type {any} */ x) => x.id), voices: Object.keys(out.voices) }, null, 2)}\n`);
  const discussion = path.join(BW, 'design-discussion.md');
  if (!fs.readFileSync(discussion, 'utf8').includes(record.description)) {
    fs.appendFileSync(discussion, `\n---\n\nOn 2026-11-21, to the Scene Builder (designs/learning-studio-scene-builder): “A scene like this:”, with this description, from which the episode ${id} is composed:\n\n${record.description}\n`);
  }
  console.log(`wrote         designs/business-world/data/{episodes,floors,scenes,tabletop}/${id}.json; ${out.world.places.length} places, ${out.world.roles.length} roles, ${out.world.characters.length} characters and ${Object.keys(out.voices).length} voices added to the world`);
  if (out.figuresNeeded.length) fs.writeFileSync(path.join(here, 'data/world', `${id}.figures.json`), `${JSON.stringify(out.figuresNeeded, null, 2)}\n`);
  return out;
}

/** The business world's checks that a plan can change, run on the landed episode (and its retained run written): what each finds, as sentences. */
const EPISODE_CHECKS = ['contracts-hold', 'words-resolve', 'ids-resolve', 'beats-play-the-flow', 'records-follow-simulation', 'decisions-hold-once', 'branches-hold', 'population-holds', 'diagram-lints'];
function episodeChecks() {
  const done = spawnSync(process.execPath, [path.join(BW, 'scripts/check.mjs'), '--write', '--only', EPISODE_CHECKS.join(',')], { env: { ...process.env, BW_EPISODE: id }, encoding: 'utf8' });
  /** @type {string[]} */
  const found = [];
  let check = '';
  for (const line of String(done.stdout).split(/\r?\n/)) {
    const fail = /^FAIL (\S+)/.exec(line);
    if (fail) { check = fail[1]; continue; }
    if (/^ok /.test(line)) { check = ''; continue; }
    // A figure the world has yet to author is the figures' step, not the plan's.
    if (check && /^\s{3,}\S/.test(line) && !/\bno object\b|has no object/.test(line)) found.push(`${check}: ${line.trim()}`);
  }
  if (done.status !== 0 && !found.length && /Error|crashed/.test(String(done.stdout) + String(done.stderr))) found.push(`the checks crashed: ${String(done.stderr || done.stdout).slice(0, 400)}`);
  return found;
}

/** @type {any} */
let record;
/** @type {any} */
let out;
if (fromRecord) {
  if (!fs.existsSync(recordFile)) stop(`No record for ${id}: compose it first.`);
  record = readJson(recordFile);
  out = land(record);
  const found = episodeChecks();
  if (found.length) console.log(`checks        ${found.length} found in the landed episode:\n  ${found.join('\n  ')}`); else console.log('checks        the landed episode holds');
} else {
  const description = (descFile ? fs.readFileSync(descFile, 'utf8') : fs.existsSync(recordFile) ? readJson(recordFile).description : '').replace(/\r\n?/g, '\n').trim();
  if (!description) stop(`No description: give one with --description-file, or compose ${id} first.`);

  const composedFile = path.join(here, 'data/world', `${id}.composed.json`);
  /** @type {any} */
  let kept = null;
  if (fromRuns) kept = { description, ...(await retained(fromRuns)) };
  else if (typingOnly || carryOn) { if (!fs.existsSync(composedFile)) stop(`Nothing composed for ${id} yet: compose it first.`); kept = readJson(composedFile); }
  if (kept && !carryOn) fs.writeFileSync(composedFile, `${JSON.stringify(kept, null, 2)}\n`);

  // 1. The conveyor, each station an agent loop (agent-loop.mjs): the model produces JSON, the harness validates it, the model fixes what was
  // found, in one conversation, until it holds. The director's brief; then the plan, held to its contract and world.mjs's rules; then
  // reviews of the plan against the description, whose gaps go back to the plan's own conversation, round after round; what the plan cannot
  // hold it declines, with why, and the reviews see it. Nothing caps the rounds: a loop stops only when a turn changes nothing, and the
  // reviews when two in a row find no fewer gaps (what they still find is recorded).
  const C = vocab.questions.compose;
  const ask = askModel(C.capability, C.namespace, { wait: C.wait });
  const log = (/** @type {string} */ line) => console.log(`ask-model     ${line}`);
  const loop = async (/** @type {() => Promise<any>} */ go) => { try { return await go(); } catch (e) { return stop(/** @type {Error} */ (e).message); } };
  const validatePlan = (/** @type {any} */ v) => { normalize(v); const e = errorsOf(PLAN, v); return e.length ? e : planProblems(v, vocab); };
  const briefer = agent({ name: 'brief', request: briefRequest(description, vocab), validate: (v) => errorsOf(BRIEF, v), ask, log });
  const brief = kept ? kept.brief : await loop(() => briefer.run());
  const planner = agent({ name: 'plan', request: planRequest(description, vocab, brief), validate: validatePlan, ask, log, ...(kept ? { seed: JSON.stringify(kept.plan) } : {}) });
  /** @type {any} */
  let plan = kept ? kept.plan : null;
  /** @type {string[]} */
  let unresolved = kept?.unresolved ?? [];
  /** @type {any[]} */
  const reviews = [];
  const review = async () => {
    for (let found = Infinity, stalled = 0; ;) {
      const reviewer = agent({ name: 'review', request: reviewRequest(description, brief, plan, vocab), validate: (v) => errorsOf(REVIEW, v), ask, log });
      const { gaps } = await loop(() => reviewer.run());
      reviews.push(...reviewer.runs.map((r) => ({ ...r, gaps })));
      if (!gaps.length) { console.log('the review finds nothing missing'); unresolved = []; return; }
      console.log(`the review found ${gaps.length}:\n  ${gaps.map((g) => (g.length > 240 ? `${g.slice(0, 240)}…` : g)).join('\n  ')}`);
      stalled = gaps.length >= found ? stalled + 1 : 0;
      found = Math.min(found, gaps.length);
      unresolved = gaps;
      if (stalled >= 2) { console.log(`two reviews in a row found no fewer gaps; ${gaps.length} stay recorded`); return; }
      plan = await loop(() => planner.run(gaps));
    }
  };
  if (!kept) { plan = await loop(() => planner.run()); await review(); }
  else if (carryOn) {
    const found = [...validatePlan(structuredClone(kept.plan)), ...unresolved];
    console.log(`continuing from the kept plan: ${found.length} to mend`);
    if (found.length) plan = await loop(() => planner.run(found));
    await review();
  }

  // 2. The episode, made and checked in the same loop: System One types the plan (run A) and grounds each choice in the lesson (run B), the
  // episode is assembled and landed in the business world, and the business world's own checks run on it. What they find goes back to the
  // plan's conversation, and the plan is typed, landed and checked again, until the episode holds. A round that changes nothing stops it.
  for (let last = '', same = 0; ;) {
    const made = { description, brief, plan, run: planner.runs.length ? planner.runs[planner.runs.length - 1].run : kept?.run, runs: [...(kept ? kept.runs : briefer.runs), ...planner.runs, ...reviews], unresolved };
    fs.mkdirSync(path.dirname(composedFile), { recursive: true });
    fs.writeFileSync(composedFile, `${JSON.stringify(made, null, 2)}\n`);
    const a = await typed(typeRequest(description, plan, vocab), 'the structure');
    const b = await typed(groundRequest(description, plan, a.answers[Q.exercise].choice, vocab), 'the grounds');
    record = {
      $schema: '../../contracts/world-record.schema.json',
      id,
      description,
      compose: { run: made.run, runs: made.runs, briefDigest: digestOf(brief), planDigest: digestOf(plan), ...(unresolved.length ? { unresolved } : {}) },
      brief,
      plan,
      typeA: { run: a.run, runs: a.runs, model: a.model, requestDigest: a.requestDigest },
      typeB: { run: b.run, runs: b.runs, model: b.model, requestDigest: b.requestDigest },
      answers: { ...a.answers, ...b.answers },
    };
    fs.mkdirSync(path.dirname(recordFile), { recursive: true });
    fs.writeFileSync(recordFile, `${JSON.stringify(record, null, 2)}\n`);
    out = land(record);
    const found = episodeChecks();
    if (!found.length) { console.log('checks        the episode holds'); break; }
    console.log(`checks        ${found.length} found in the episode:\n  ${found.join('\n  ')}`);
    same = JSON.stringify(found) === last ? same + 1 : 0;
    last = JSON.stringify(found);
    if (same >= 2) stop(`Three rounds found the same in the episode; the plan is not mending it:\n  ${found.join('\n  ')}`);
    plan = await loop(() => planner.run(found.map((f) => `the finished episode: ${f}`)));
  }
}

if (out.figuresNeeded.length) stop(`The world has no figure yet for ${out.figuresNeeded.map((/** @type {any} */ f) => `${f.name}, the ${f.role} (${f.object})`).join('; ')}. Their briefs are in data/world/${id}.figures.json: author each as designs/business-world/data/objects/people/AUTHORING.md says, then run compose-world.mjs ${id} --from-record.`, 3);
console.log(`next          FILMCRAFT_CLI=... BW_EPISODE=${id} node designs/business-world/scripts/film.mjs --voice; node designs/learning-studio-scene-builder/compose-world.mjs ${id} --from-record (timed from the voices); node designs/business-world/scripts/render.mjs`);
