// @ts-check
/**
 * The scene layer's agent loop: a request in words made into a scene in data by the estate's models, held by the layer's own checks (docs/
 * contract-driven-spatial.md, a scene is data; AGENTS.md rule 20). It writes data/scenes/<id>.json and nothing else. Its models, waits and what each
 * station's model is told are data (data/loop.json, contracts/loop.draft.schema.json); it asks the models through the Host API's own admission, output
 * and evidence operations (src/sfx-api), as the signed-in person, whose session comes on stdin from scripts/proof/cli-session.mjs and is never shown or
 * written. The scene a model writes is held to the scene contract and every check the layer has (scripts/layer.mjs problems), the same checks an agent's
 * scene is held to.
 *
 *   node scripts/proof/cli-session.mjs | node designs/scene-layer/scripts/loop.mjs <scene-id> --request "<words>" [--again]
 *       the conveyor: the brief (the writing model: title, about and every item the scene must show, contracts/brief.draft.schema.json), then the work
 *       (the writing model: the scene, under the scene contract, its findings told back in its conversation until it holds) and the review (the
 *       typesafe judge: each item asked of the scene told in words; an item it does not find told back to the work's conversation), each its own loop
 *       with no cap on rounds, stopping when a round changes nothing; then data/scenes/<scene-id>.json, the scene's one file. A scene already there
 *       is left alone unless --again. Every run is the person's, in their run table; a provider's refusal or failure stops the loop, as it is.
 *   node designs/scene-layer/scripts/loop.mjs --account <scene-id>
 *       the scene told in words as the judge reads it (data/loop.json review.account): no session, no run
 *   node scripts/proof/cli-session.mjs | node designs/scene-layer/scripts/loop.mjs --declared
 *       the models' declared input and outcome contracts, read from the estate: no run is admitted
 *   node scripts/proof/cli-session.mjs | node designs/scene-layer/scripts/loop.mjs --once <scene-id> --request "<words>" --out <file>
 *       one run of the writing model asked for the scene straight from the request, its answer held to every check and written to <file> (a probe:
 *       nothing is written in the design)
 */
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT, boxOf, contractOf, faceFacing, holdBrief, holdLoop, loadLayer, problems, toWorld } from './layer.mjs';

const app = (/** @type {string} */ p) => import(pathToFileURL(path.join(ROOT, p)).href);
const json = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const { proof } = await app('scripts/proof/env.mjs');
const { createSfxApiClient } = await app('src/sfx-api/client.js');
const { createEstate } = await app('src/sfx-api/estate.js');
const { createRuns } = await app('src/sfx-api/runs.js');
const { createInvocations } = await app('src/server/workbench/invocations.js');
const { sfxApiPolicy } = await app('src/policy/sfx-api.js');
const { workbenchPolicy } = await app('src/policy/workbench.js');

const args = process.argv.slice(2);
const option = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined; };
const LOOP = json(path.join(DESIGN, 'data/loop.json'));
const held = holdLoop(LOOP);
if (held.length) { console.error(held.join('\n')); process.exit(1); }

// The person's session, from the CLI's sign-in: read from stdin, held in memory, never shown. Saying a scene's account needs none.
const offline = args.includes('--account');
let token = '';
if (!offline) {
  if (process.stdin.isTTY) { console.error('Pipe the session in: node scripts/proof/cli-session.mjs | node designs/scene-layer/scripts/loop.mjs ...'); process.exit(2); }
  let text = '';
  for await (const chunk of process.stdin) text += chunk;
  token = JSON.parse(text).token;
  if (typeof token !== 'string' || !token) { console.error('No session came on stdin: run sfx-api login, then pipe scripts/proof/cli-session.mjs in.'); process.exit(2); }
}

/** A logger that says what failed and never what was sent: only the call's operation, outcome, status, code, reason and time are printed, never a token. */
const safe = (/** @type {any} */ f) => (f ? ` (${['operation', 'outcome', 'status', 'code', 'reason', 'ms'].filter((k) => f[k] !== undefined).map((k) => `${k} ${f[k]}`).join(', ')})` : '');
const logger = { debug() {}, info() {}, warn: (/** @type {string} */ m, /** @type {any} */ f) => console.error(`warning: ${m}${safe(f)}`), error: (/** @type {string} */ m, /** @type {any} */ f) => console.error(`error: ${m}${safe(f)}`) };
const client = createSfxApiClient({ origin: proof.SFX_API_ORIGIN, policy: sfxApiPolicy, logger });
const estate = createEstate({ client });
const runs = createRuns({ client, policy: workbenchPolicy });
const reads = { readCatalog: (/** @type {string} */ t) => estate.read('readCircuits', t), readDetails: (/** @type {any} */ r) => estate.readDetails(r), readScenario: (/** @type {any} */ r) => estate.readScenario(r) };
const invocations = createInvocations({ reads, policy: workbenchPolicy, now: Date.now });
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

/**
 * A model's declared contracts, as the estate declares its root scenario: each contract's id, role and revision, and the JSON Schema of its input and
 * outcome, read by revision. Reads only.
 * @param {{capability: string, namespace: string, input: string}} model
 */
async function declaredOf(model) {
  const details = await estate.readDetails({ capabilityId: model.capability, token });
  if (details.disposition !== 'answer') return { state: details.disposition };
  const b = /** @type {any} */ (details.body);
  if (b.namespaceId !== model.namespace) return { state: 'not-declared', namespace: b.namespaceId };
  const roots = (b.sets?.scenarios ?? []).filter((/** @type {any} */ r) => r.is_root === true);
  if (roots.length !== 1) return { state: 'unavailable', roots: roots.length };
  const listed = (b.sets?.contracts ?? []).filter((/** @type {any} */ r) => r.scenario_id === roots[0].scenario_id);
  const contracts = [];
  for (const c of listed) {
    const entry = { id: c.contract_id, role: c.contract_role, revision: String(c.contract_version_pk), schema: /** @type {any} */ (null) };
    if (workbenchPolicy.compose.roles.inputs.includes(c.contract_role) || /OUTPUT|OUTCOME/i.test(c.contract_role)) {
      const read = await estate.readScenario({ capabilityId: model.capability, token, detailId: `contract:${c.contract_version_pk}` });
      entry.schema = read.disposition === 'answer' ? /** @type {any} */ (read.body)?.detail?.body ?? null : `(${read.disposition})`;
    }
    contracts.push(entry);
  }
  return { state: 'read', capability: model.capability, revision: String(b.capabilityVersionPk), declares: model.input, contracts };
}

/** @type {Map<string, any>} */
const bound = new Map();
/**
 * One run of a model: its input held to the model's declared input contract (read and pinned once), admitted as the person, followed until it ends or
 * its wait runs out, and its outcome read. Never retried here: a run with no answer is the caller's to ask again as a new run.
 * @param {'write' | 'judge'} role @param {Record<string, unknown>} input
 * @returns {Promise<{ state: string, runId?: string, outcome?: any, digest?: string, seconds?: number }>}
 */
async function ask(role, input) {
  const model = LOOP.models[role];
  if (!bound.has(role)) {
    const b = await invocations.bindAll([{ capabilityId: model.capability, namespaceId: model.namespace, inputContract: model.input }], token);
    if (b.disposition !== 'bound') return { state: b.disposition };
    bound.set(role, b.providers[0]);
  }
  const body = bound.get(role).body(input);
  if (!body) return { state: 'invalid-request' };
  const t0 = Date.now(), admitted = await runs.admitDeclared({ body, token, idempotencyKey: randomUUID() });
  if (admitted.kind !== 'admitted') return { state: admitted.kind };
  const runId = admitted.runId, until = t0 + LOOP.wait.seconds * 1000;
  let ended = null;
  while (Date.now() < until) {
    const r = await runs.read({ runId, token });
    if (r.kind === 'ended') return { state: 'ended', runId };
    if (r.kind === 'run' && r.run && (r.run.state === 'completed' || r.run.state === 'failed')) { ended = String(r.run.state); break; }
    await sleep(LOOP.wait.poll * 1000);
  }
  if (!ended) return { state: 'no-answer', runId, seconds: (Date.now() - t0) / 1000 };
  const o = await runs.readOutput({ runId, token });
  if (o.kind !== 'output') return { state: ended === 'failed' ? 'failed' : o.kind, runId };
  return { state: ended, runId, outcome: o.output, digest: o.digest, seconds: (Date.now() - t0) / 1000 };
}

/**
 * The scene contract as one schema a model answers in: its references to the objects contract written into it (as objects.<name>), and the layer's
 * own annotations (x-*), which only the checks read, left out.
 */
function sceneSchema() {
  const scene = json(path.join(DESIGN, 'contracts/scene.draft.schema.json')), objects = json(path.join(ROOT, 'contracts/editor/content/workbench-learning-objects.schema.json'));
  /** @type {Record<string, any>} */
  const brought = {};
  const bring = (/** @type {string} */ name) => { const key = `objects.${name}`; if (!(key in brought)) { brought[key] = null; brought[key] = rewrite(objects.$defs[name], true); } return key; };
  /** @param {any} v @param {boolean} inObjects @returns {any} */
  const rewrite = (v, inObjects) => {
    if (Array.isArray(v)) return v.map((x) => rewrite(x, inObjects));
    if (!v || typeof v !== 'object') return v;
    /** @type {Record<string, any>} */
    const out = {};
    for (const [k, x] of Object.entries(v)) {
      if (k.startsWith('x-')) continue;
      if (k === '$ref' && typeof x === 'string' && x.startsWith('objects#/$defs/')) out.$ref = `#/$defs/${bring(x.slice(15))}`;
      else if (k === '$ref' && typeof x === 'string' && inObjects && x.startsWith('#/$defs/')) out.$ref = `#/$defs/${bring(x.slice(8))}`;
      else out[k] = rewrite(x, inObjects);
    }
    return out;
  };
  const top = rewrite(scene, false);
  top.$defs = { ...top.$defs, ...brought };
  return top;
}
/** The work's answer as one schema: the scene under scene (the scene contract's own members, its definitions at the top), and under declined the
 * brief's items no scene of the layer can show, each with why. */
function workSchema() {
  const { $defs, $schema, title, description, ...scene } = sceneSchema();
  return {
    $schema, type: 'object', additionalProperties: false, required: ['scene'],
    properties: {
      scene: { ...scene, description },
      declined: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['item', 'why'], properties: { item: { type: 'string', minLength: 1, description: 'The brief\'s item, word for word.' }, why: { type: 'string', minLength: 1, description: 'Why no scene of this layer can show it.' } } }, description: 'The brief\'s items no scene of this layer can show (light, weather, sounds other than speech), each with why. Absent: none.' },
    },
    $defs,
  };
}

/** The catalog as a model chooses from it: each type's id, name, meaning, family, size, whether things stand on it, its ways, its actions, its faces.
 * @param {import('./layer.mjs').Layer} L */
const catalogIndex = (L) => Object.entries(L.catalog).map(([id, t]) => {
  const b = boxOf(t), r2 = (/** @type {number} */ v) => Math.round(v * 100) / 100;
  return {
    id, label: t.label, meaning: t.meaning, ...(t.family ? { family: t.family } : {}),
    size: b.hi.map((v, i) => r2(v - b.lo[i])),
    ...(t.surface ? { surface: true } : {}),
    ...(t.ways ? { ways: Object.fromEntries(t.ways.map((/** @type {any} */ w) => [w.id, `${w.label}, from [${w.points[0]}] to [${w.points.at(-1)}]`])) } : {}),
    actions: Object.fromEntries(Object.entries(t.rig.actions).map(([a, x]) => [a, /** @type {any} */ (x).label])),
    ...(t.faces ? { faces: Object.fromEntries(t.faces.map((/** @type {any} */ f) => [f.id, f.corners ? `corners ${JSON.stringify(f.corners)}` : `at [${f.at}], ${f.size.join(' by ')}`])) } : {}),
  };
});
/** What a scene may name besides the catalog: the camera's views, the units values are written in, and the voices lines are spoken in. @param {import('./layer.mjs').Layer} L */
const layerFacts = (L) => ({ views: Object.keys(L.spatial.camera.presets), units: Object.keys(L.layer.words.units), voices: L.layer.voice.speech, actions: { picked: L.layer.pick.action, arrived: L.layer.flow.arrive, talking: L.layer.say.action } });
const fill = (/** @type {string} */ s, /** @type {Record<string, unknown>} */ v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
const tally = { runs: 0, inputTokens: 0, outputTokens: 0 };

/**
 * One model's answer to one input. A run that gives no answer is asked again as a new run, up to the loop's noAnswer in a row; a provider's refusal or
 * failure comes back as it is, never worked round (no other provider, no fallback).
 * @param {'write' | 'judge'} role @param {() => Record<string, unknown>} inputOf @param {string} label
 */
async function answer(role, inputOf, label) {
  for (let k = 1; ; k++) {
    const a = await ask(role, inputOf());
    tally.runs += 1;
    const u = a.outcome?.usage ?? {}, inTokens = u.inputTokens ?? u.input_tokens ?? 0, outTokens = u.outputTokens ?? u.output_tokens ?? 0;
    tally.inputTokens += inTokens; tally.outputTokens += outTokens;
    console.log(`${label}: run ${a.runId ?? '-'} ${a.state}${a.outcome?.disposition ? ` ${a.outcome.disposition}` : a.outcome?.status ? ` ${a.outcome.status}` : ''}${a.outcome?.resolvedModel ? ` ${a.outcome.resolvedModel}` : ''} in ${a.seconds?.toFixed(0) ?? '-'} s, ${inTokens}+${outTokens} tokens`);
    if (a.state !== 'no-answer' && a.outcome?.disposition !== 'MODEL_RESPONSE_EMPTY') return { ...a, stop: /** @type {string | undefined} */ (undefined) };
    if (k >= LOOP.wait.noAnswer) return { ...a, stop: `${k} runs in a row gave no answer` };
  }
}

/** A written answer: one the provider gave, whether or not it met the schema (one that did not is mended in the loop). */
const WRITTEN = new Set(['MODEL_RESPONSE_OBTAINED', 'RESPONSE_FORMAT_NOT_SATISFIED']);
/**
 * A writing station's loop, in its own conversation with the writing model: each answer held to its checks, what it breaks told back in the same
 * conversation, until it holds or a round changes nothing (the same answer, or the same findings, again). A provider's refusal or failure stops it.
 * @param {{ name: string, station: any, schema: any, messages: any[], check: (value: any) => string[] }} w
 * @returns {Promise<{ stop: 'held' | 'unchanged' | 'failed', value?: any, findings?: string[], why?: string }>}
 */
async function write(w) {
  /** @type {string | null} */
  let lastText = null, lastFindings = null;
  for (let round = 1; ; round++) {
    const a = await answer('write', () => ({ requestId: `scene-layer:${w.name}:${randomUUID()}`,
      modelRequest: { interaction: { messages: w.messages }, responsePolicy: { format: 'json', maximumOutputTokens: w.station.maximumOutputTokens, schema: w.schema } } }), `${w.name} ${round}`);
    if (a.stop || a.state !== 'completed' || !WRITTEN.has(a.outcome?.disposition)) return { stop: 'failed', why: a.stop ?? `${a.state} ${a.outcome?.disposition ?? ''}`.trim() };
    const r = a.outcome.normalizedResponse ?? a.outcome.response ?? {};
    const text = typeof r.text === 'string' && r.text ? r.text : JSON.stringify(r.structuredValue ?? null);
    let value = r.structuredValue && typeof r.structuredValue === 'object' ? r.structuredValue : null;
    if (!value) { try { value = JSON.parse(text); } catch { value = null; } }
    const findings = value && typeof value === 'object' ? w.check(value) : ['the answer is not JSON: answer with JSON alone, under the schema'];
    w.messages.push({ role: 'assistant', content: text });
    if (!findings.length) { console.log(`${w.name} ${round}: holds`); return { stop: 'held', value }; }
    console.log(`${w.name} ${round}: ${findings.length} findings`);
    for (const f of findings.slice(0, 12)) console.log(`    ${f}`);
    const said = JSON.stringify(findings);
    if (text === lastText || said === lastFindings) return { stop: 'unchanged', value, findings };
    lastText = text; lastFindings = said;
    w.messages.push({ role: 'user', content: `${fill(w.station.mend, { n: findings.length })}\n- ${findings.join('\n- ')}` });
  }
}

/** The judge's state: the scene told in words, line by line (data/loop.json review.account), what is there and what happens when, since a judge
 * reads a scene better told than as coordinates. @param {import('./layer.mjs').Layer} L @param {any} scene */
function accountOf(L, scene) {
  const A = LOOP.stations.review.account, things = new Map(scene.things.map((/** @type {any} */ t) => [t.id, t]));
  const nameOf = (/** @type {string} */ id) => { const t = things.get(id); return t ? t.label ?? L.catalog[t.object]?.label ?? id : id; };
  const typeOf = (/** @type {string} */ id) => L.catalog[things.get(id)?.object] ?? { rig: { actions: {} } };
  // Which way a printed face looks: toward, side-on to or away from the surface nearest the thing (the road it stands by) and the opening camera.
  const turned = (/** @type {string} */ id) => { const t = things.get(id); return (t.facing ?? 0) + (t.on ? turned(t.on) : 0); };
  const sideOf = (/** @type {number[]} */ front, /** @type {number[]} */ to) => { const n = Math.hypot(to[0], to[2]) || 1, c = (front[0] * to[0] + front[2] * to[2]) / n; return c > 0.5 ? 'toward' : c < -0.5 ? 'away' : 'side'; };
  const facingOf = (/** @type {any} */ t, /** @type {string} */ faceId) => {
    const face = (L.catalog[t.object].faces ?? []).find((/** @type {any} */ f) => f.id === faceId), { at, angle } = faceFacing(face), a = turned(t.id) * Math.PI / 180 + angle;
    const front = [Math.sin(a), 0, Math.cos(a)], p = toWorld(things, t.id, at), out = [];
    let near = null;
    for (const s of scene.things) {
      if (s.id === t.id || s.on || !L.catalog[s.object]?.surface) continue;
      const b = boxOf(L.catalog[s.object]), f = ((s.facing ?? 0) * Math.PI) / 180, sc = Array.isArray(s.scale) ? s.scale : [s.scale ?? 1, s.scale ?? 1, s.scale ?? 1];
      const dx = p[0] - s.at[0], dz = p[2] - s.at[2], lx = (dx * Math.cos(f) - dz * Math.sin(f)) / sc[0], lz = (dx * Math.sin(f) + dz * Math.cos(f)) / sc[2];
      const q = toWorld(things, s.id, [Math.max(b.lo[0], Math.min(b.hi[0], lx)), 0, Math.max(b.lo[2], Math.min(b.hi[2], lz))]), d = Math.hypot(q[0] - p[0], q[2] - p[2]);
      if (!near || d < near.d) near = { s, q, d };
    }
    if (near && near.d > 0.01) out.push([sideOf(front, [near.q[0] - p[0], 0, near.q[2] - p[2]]), nameOf(near.s.id)]);
    const view = (scene.views ?? []).find((/** @type {any} */ v) => v.id === scene.camera.view) ?? L.spatial.camera.presets[scene.camera.view], az = ((view?.azimuth ?? 0) * Math.PI) / 180;
    out.push([sideOf(front, [Math.sin(az), 0, Math.cos(az)]), A.camera]);
    return out;
  };
  const there = [];
  for (const t of scene.things) {
    if (t.ground) continue;
    const type = L.catalog[t.object];
    there.push(fill(A.thing, { name: nameOf(t.id), kind: type.label.toLowerCase(), meaning: type.meaning }));
    if (t.on) there.push(fill(A.on, { name: nameOf(t.id), holder: nameOf(t.on) }));
    for (const [face, print] of Object.entries(t.faces ?? {})) {
      there.push(fill(A.print, { name: nameOf(t.id), face, text: /** @type {any} */ (print).lines.map((/** @type {any} */ l) => l.text).join(' / ') }));
      there.push(...facingOf(t, face).map(([how, other]) => fill(A.faces, { name: nameOf(t.id), face, how: A.how[how], other })));
    }
  }
  const links = new Map((scene.links ?? []).map((/** @type {any} */ l) => [l.id, l]));
  const happens = [...scene.tracks].sort((a, b) => a.start - b.start).map((x) => {
    if (x.move !== undefined) {
      const route = x.path !== undefined ? x.path : `${nameOf(x.along.thing)}'s ${(typeOf(x.along.thing).ways ?? []).find((/** @type {any} */ w) => w.id === x.along.way)?.label.toLowerCase() ?? x.along.way}`;
      return fill(A.move, { from: x.start, to: x.start + x.seconds, name: nameOf(x.move), route });
    }
    if (x.go !== undefined) return fill(A.go, { from: x.start, name: nameOf(x.go), speed: x.speed });
    if (x.act !== undefined) return fill(A.act, { from: x.start, name: nameOf(x.act), action: (typeOf(x.act).rig.actions[x.action]?.label ?? x.action).toLowerCase() });
    if (x.flow !== undefined) return x.flow.map((/** @type {string} */ id) => fill(A.flow, { from: x.start, to: x.start + x.seconds, start: nameOf(links.get(id)?.from), end: nameOf(links.get(id)?.to) })).join('; ');
    if (x.say !== undefined) return fill(A.say, { from: x.start, by: x.by, text: x.say });
    if (x.shot !== undefined) return fill(A.shot, { from: x.start, names: x.shot.map(nameOf).join(', ') });
    return null;
  }).filter(Boolean);
  return { title: scene.title, about: scene.about, there, happens };
}

/**
 * The review: each of the brief's items asked of the scene as a statement (a noul: how likely it is true), over the scene told in words; and each item
 * the work declined, asked as the statement that no scene of the layer can show it, for the reason given. An item under the layer's yes is one the
 * judge does not find; a decline under it is one the judge does not accept, and the item is raised again.
 * @param {import('./layer.mjs').Layer} L @param {any} scene @param {any} brief @param {{item: string, why: string}[]} declined
 */
async function review(L, scene, brief, declined) {
  const R = LOOP.stations.review, why = new Map(declined.map((d) => [d.item, d.why]));
  const asked = brief.shows.map((/** @type {string} */ item, /** @type {number} */ i) => ({ key: `item-${i + 1}`, item, why: why.get(item) }));
  const questions = Object.fromEntries(asked.map((x) => [x.key, { type: 'noul', instructions: x.why === undefined ? fill(R.ask, { item: x.item }) : fill(R.declined, { item: x.item, why: x.why }) }]));
  const a = await answer('judge', () => ({ model: R.model, state: accountOf(L, scene), questions }), 'review');
  if (a.stop || a.state !== 'completed' || a.outcome?.status !== 'ANSWERED') return { stop: 'failed', why: a.stop ?? `${a.state} ${a.outcome?.status ?? ''} ${a.outcome?.detail ?? ''}`.trim() };
  const items = asked.map((x) => ({ ...x, p: Number(a.outcome.answers?.[x.key]?.noul) }));
  for (const x of items) console.log(`    ${x.p >= R.yes ? 'yes' : 'no '} ${Number.isFinite(x.p) ? x.p.toFixed(2) : '-   '}  ${x.why === undefined ? x.item : `declined: ${x.item} (${x.why})`}`);
  return { stop: 'answered', items, missing: items.filter((x) => !(x.p >= R.yes)) };
}

/** Why the loop stopped, said whole: the station, the cause, what it still found, and what the runs came to. @param {string} what @param {any} s */
const stopped = (what, s) => {
  console.log(`stopped at ${what}: ${s.stop}${s.why ? `: ${s.why}` : ''}`);
  for (const f of s.findings ?? []) console.log(`    ${f}`);
  console.log(`${tally.runs} runs, ${tally.inputTokens}+${tally.outputTokens} tokens`);
  return 1;
};

/**
 * A scene made from a request: the brief (its own loop), then the work and the review (each its own loop), the review's gaps told back to the work's
 * conversation until the review finds every item or finds the same gaps again, then the scene landed as data/scenes/<id>.json, its one file. What the
 * review still finds is said, never hidden.
 * @param {string} id @param {string} request
 */
async function make(id, request) {
  const L = loadLayer();
  const B = LOOP.stations.brief;
  const brief = await write({ name: 'brief', station: B, schema: contractOf('brief'), messages: [{ role: 'system', content: B.system.join('\n\n') }, { role: 'user', content: JSON.stringify({ request }) }], check: holdBrief });
  if (brief.stop !== 'held') return stopped('the brief', brief);
  console.log(`brief: ${brief.value.title}`);
  for (const s of brief.value.shows) console.log(`    ${s}`);
  const W = LOOP.stations.work, R = LOOP.stations.review, schema = workSchema();
  // The work's answer: the scene, held to every check the layer has, and the items it declines, each one of the brief's.
  const checks = (/** @type {any} */ v) => {
    const scene = v?.scene;
    if (!scene || typeof scene !== 'object') return ['the answer has no scene: answer with the scene under scene'];
    L.scenes[id] = scene;
    return [...problems(L, id).filter((f) => !L.found.includes(f)), ...(v.declined ?? []).filter((/** @type {any} */ d) => !brief.value.shows.includes(d.item)).map((/** @type {any} */ d) => fill(W.declined, { item: d.item }))];
  };
  const messages = [{ role: 'system', content: W.system.join('\n\n') }, { role: 'user', content: JSON.stringify({ scene: id, request, brief: brief.value, objects: catalogIndex(L), ...layerFacts(L) }) }];
  /** @type {any} */
  let scene = null, declined = /** @type {any[]} */ ([]), open = /** @type {any[]} */ ([]), lastGaps = '';
  for (;;) {
    const work = await write({ name: 'work', station: W, schema, messages, check: checks });
    if (work.stop !== 'held') return stopped('the scene', work);
    scene = work.value.scene; declined = work.value.declined ?? [];
    const r = await review(L, scene, brief.value, declined);
    if (r.stop !== 'answered') return stopped('the review', r);
    open = r.missing ?? [];
    const gaps = JSON.stringify(open.map((x) => [x.item, x.why ?? null]));
    if (!open.length || gaps === lastGaps) break;
    lastGaps = gaps;
    const told = open.map((x) => (x.why === undefined ? fill(R.unsure, { item: x.item, p: Number.isFinite(x.p) ? x.p.toFixed(2) : 'no answer' }) : fill(R.refused, { item: x.item, why: x.why, p: Number.isFinite(x.p) ? x.p.toFixed(2) : 'no answer' })));
    messages.push({ role: 'user', content: `${fill(W.missing, { n: open.length })}\n- ${told.join('\n- ')}` });
  }
  fs.writeFileSync(path.join(DESIGN, 'data/scenes', `${id}.json`), `${JSON.stringify(scene, null, 1)}\n`);
  console.log(`landed data/scenes/${id}.json: ${scene.things.length} things, ${scene.tracks.length} tracks; ${tally.runs} runs, ${tally.inputTokens}+${tally.outputTokens} tokens`);
  for (const d of declined) if (!open.some((x) => x.item === d.item)) console.log(`declined, and the review accepts why: ${d.item} (${d.why})`);
  if (open.length) { console.log(`the review still does not find ${open.length} of the brief's items:`); for (const x of open) console.log(`    ${x.item}${x.why === undefined ? '' : ` (declined: ${x.why})`} (${Number.isFinite(x.p) ? x.p.toFixed(2) : 'no answer'})`); }
  return 0;
}

if (offline) {
  const L = loadLayer(), id = option('--account') ?? '';
  if (!L.scenes[id]) { console.error(`no scene ${id}`); process.exit(2); }
  console.log(JSON.stringify(accountOf(L, L.scenes[id]), null, 1));
  process.exit(0);
}

if (args.includes('--declared')) {
  /** @type {Record<string, unknown>} */
  const out = {};
  for (const [role, model] of Object.entries(LOOP.models)) out[role] = await declaredOf(/** @type {any} */ (model));
  console.log(JSON.stringify(out, null, 1));
  process.exit(0);
}

if (args.includes('--once')) {
  const id = option('--once'), request = option('--request'), out = option('--out');
  if (!id || !request || !out) { console.error('Usage: ... loop.mjs --once <scene-id> --request "<words>" --out <file>'); process.exit(2); }
  const L = loadLayer(), schema = sceneSchema(), W = LOOP.stations.work;
  const facts = { scene: id, request, objects: catalogIndex(L), ...layerFacts(L) };
  const messages = [{ role: 'system', content: W.system.join('\n\n') }, { role: 'user', content: JSON.stringify(facts) }];
  const input = { requestId: `scene-layer:${id}:${randomUUID()}`, modelRequest: { interaction: { messages }, responsePolicy: { format: 'json', maximumOutputTokens: W.maximumOutputTokens, schema } } };
  console.log(`asking ${LOOP.models.write.capability}: ${Buffer.byteLength(JSON.stringify(input))} bytes (the schema ${Buffer.byteLength(JSON.stringify(schema))}, the catalog of ${facts.objects.length} types ${Buffer.byteLength(JSON.stringify(facts.objects))})`);
  const a = await answer('write', () => input, 'once');
  if (a.outcome) fs.writeFileSync(out.replace(/\.json$/, '.outcome.json'), JSON.stringify(a.outcome, null, 1));
  const r = a.outcome?.normalizedResponse ?? {};
  let scene = r.structuredValue && typeof r.structuredValue === 'object' ? r.structuredValue : null;
  if (!scene) { try { scene = JSON.parse(String(r.text ?? '')); } catch { scene = null; } }
  if (!scene) { console.log(`no scene: ${a.stop ?? a.state} ${a.outcome?.disposition ?? ''}`); process.exit(1); }
  fs.writeFileSync(out, `${JSON.stringify(scene, null, 1)}\n`);
  L.scenes[id] = scene;
  const found = problems(L, id).filter((f) => !L.found.includes(f));
  console.log(`the scene: ${scene.things?.length ?? 0} things, ${scene.tracks?.length ?? 0} tracks; ${found.length} findings`);
  for (const f of found.slice(0, 40)) console.log(`  ${f}`);
  process.exit(0);
}

const id = args.find((x) => !x.startsWith('--') && x !== option('--request')), request = option('--request');
if (!id || !request || !/^[a-z0-9][a-z0-9-]*$/.test(id)) {
  console.error('Usage: node scripts/proof/cli-session.mjs | node designs/scene-layer/scripts/loop.mjs <scene-id> --request "<words>" [--again]  (or --declared, or --once ...)');
  process.exit(2);
}
if (fs.existsSync(path.join(DESIGN, 'data/scenes', `${id}.json`)) && !args.includes('--again')) { console.error(`data/scenes/${id}.json is there already: pass --again to make it anew`); process.exit(2); }
process.exit(await make(id, request));
