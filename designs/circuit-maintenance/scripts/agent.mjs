// @ts-check
/**
 * The authoring agent's loop, live (data/agent.json; AGENTS.md rule 20; docs/authoring-flight-foundation.md 5.1). A person asks to run a capability and
 * the agent chooses among the catalogue's candidates (the choose station). When none does it, the person describes it; the agent writes short phrases
 * for what it must do (the look station), the catalogue is ranked for each, and the agent writes its scenario circuit blueprint specification from
 * what that offers (the specify station, contracts/specification.draft.schema.json). Each station is its own conversation with
 * the model. Every answer is held to its contract and to the harness's rules (js/agent.js). What they find goes back into the same conversation until
 * the answer holds or a round changes nothing. No cap on rounds. The models are asked through the Host API's own admission, output and evidence
 * operations (src/sfx-api), as the signed-in person, whose session comes on stdin from scripts/proof/cli-session.mjs and is never shown or written.
 * The session lands in data/agent/sessions/<id>.json: the request, the description, the search, each station's rounds (every run by id and digest,
 * with its model, time, tokens and findings) and the answer the harness held. The model's own text stays in the estate, by run id.
 *
 *   node scripts/proof/cli-session.mjs | node designs/circuit-maintenance/scripts/agent.mjs <session-id> --request "<words>" --description <file> [--again]
 *       a session, live: choose, then specify when no candidate does it. A session already there is left alone unless --again.
 *   node designs/circuit-maintenance/scripts/agent.mjs --check
 *       every kept session held again, with no session and no run: each held answer to its contract and to the harness's rules as they are now.
 *   node scripts/proof/cli-session.mjs | node designs/circuit-maintenance/scripts/agent.mjs --try <capability> --input '<json>'
 *       one live run of a declared capability, as the person, its input held to its declared input contract: what it answered, as the names and
 *       types of its members (three levels), its size and its digest, never its values. It admits one run; nothing is written.
 *   node scripts/proof/cli-session.mjs | node designs/circuit-maintenance/scripts/agent.mjs --read <run-id> [--around <n>]
 *       one run's answer as the estate keeps it: its disposition, model and the length of its text, and the text itself (or 400 characters either
 *       side of --around). Reads only; nothing is admitted or written.
 *
 * It admits real ask-model runs, in the person's run table: run it for a live verification (docs/sdlc.md), not to check the design.
 */
import { randomUUID, createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { DESIGN, ROOT, bundle } from './bundle.mjs';
import { searchOf, candidatesOf, choiceFindingsOf, specifyFindingsOf, verbsOf, domainsOf, closersMended } from '../js/agent.js';
import { initial } from '../js/app.js';

const app = (/** @type {string} */ p) => import(pathToFileURL(path.join(ROOT, p)).href);
const json = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const A = json(path.join(DESIGN, 'data/agent.json'));
const SESSIONS = path.join(DESIGN, 'data/agent/sessions');
const args = process.argv.slice(2);
const option = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined; };
const fill = (/** @type {string} */ s, /** @type {Record<string, unknown>} */ v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
const sha = (/** @type {string} */ s) => `sha256:${createHash('sha256').update(s).digest('hex')}`;

// ------------------------------------------------------------------ contracts

const ajv = new Ajv2020({ allErrors: true, strict: false });
/** A draft contract, compiled, and as the model is sent it (its $id left off). @param {string} name */
function contractNamed(name) {
  const schema = json(path.join(DESIGN, `contracts/${name}.draft.schema.json`));
  const validate = ajv.getSchema(schema.$id) ?? (ajv.addSchema(schema), ajv.getSchema(schema.$id));
  const { $id, $schema, ...wire } = schema;
  return { validate: /** @type {import('ajv').ValidateFunction} */ (validate), wire };
}
/** What a contract finds in a value, in the loop's words. @param {import('ajv').ValidateFunction} v @param {unknown} value */
const contractFindings = (v, value) => (v(value) ? [] : (v.errors ?? []).map((e) => fill(A.words.contract, { path: e.instancePath || '/', message: `${e.message ?? ''}${e.params && 'allowedValues' in e.params ? ` (${e.params.allowedValues.join(', ')})` : e.params && 'additionalProperty' in e.params ? ` (${e.params.additionalProperty})` : ''}` })));

// ------------------------------------------------------------------ check

if (args.includes('--check')) {
  const D = bundle();
  const files = fs.existsSync(SESSIONS) ? fs.readdirSync(SESSIONS).filter((f) => f.endsWith('.json')) : [];
  let bad = 0;
  for (const f of files) {
    const s = json(path.join(SESSIONS, f));
    for (const st of s.stations) {
      if (!st.held) continue;
      const c = contractNamed({ choose: 'agent-choice', look: 'agent-look', specify: 'specification' }[/** @type {'choose'|'look'|'specify'} */ (st.station)]);
      const found = [...contractFindings(c.validate, st.held), ...(st.station === 'specify' ? specifyFindingsOf(st.held, { ...initial(D), changes: [] }, D, A) : st.station === 'choose' ? choiceFindingsOf(st.held, st.offered ?? [], A) : [])];
      if (found.length) { bad += 1; console.log(`${f} ${st.station}: ${found.length} findings`); for (const x of found) console.log(`    ${x}`); }
    }
  }
  console.log(bad ? `${bad} held answers no longer hold` : `${files.length} sessions hold`);
  process.exit(bad ? 1 : 0);
}

// ------------------------------------------------------------------ the person's session, and the Host API

const reading = option('--read');
const trying = option('--try');
const id = args[0];
const request = option('--request');
const descriptionFile = option('--description');
if (!reading && !trying && (!id || id.startsWith('--') || !request || !descriptionFile)) { console.error('usage: node scripts/proof/cli-session.mjs | node designs/circuit-maintenance/scripts/agent.mjs <session-id> --request "<words>" --description <file> [--again]'); process.exit(2); }
const out = path.join(SESSIONS, `${id}.json`);
if (!reading && !trying && fs.existsSync(out) && !args.includes('--again')) { console.error(`${path.relative(ROOT, out)} is there already: --again to make it again`); process.exit(2); }
if (process.stdin.isTTY) { console.error('Pipe the session in: node scripts/proof/cli-session.mjs | node designs/circuit-maintenance/scripts/agent.mjs ...'); process.exit(2); }
let token = '';
{
  let text = '';
  for await (const chunk of process.stdin) text += chunk;
  token = JSON.parse(text).token;
  if (typeof token !== 'string' || !token) { console.error('No session came on stdin: run sfx-api login, then pipe scripts/proof/cli-session.mjs in.'); process.exit(2); }
}
const { proof } = await app('scripts/proof/env.mjs');
const { createSfxApiClient } = await app('src/sfx-api/client.js');
const { createEstate } = await app('src/sfx-api/estate.js');
const { createRuns } = await app('src/sfx-api/runs.js');
const { createInvocations } = await app('src/server/workbench/invocations.js');
const { sfxApiPolicy } = await app('src/policy/sfx-api.js');
const { workbenchPolicy } = await app('src/policy/workbench.js');
const { parseModelObject } = await app('src/lib/learning-scene-agent.js');
/** A logger that says what failed and never what was sent. */
const safe = (/** @type {any} */ f) => (f ? ` (${['operation', 'outcome', 'status', 'code', 'reason', 'ms'].filter((k) => f[k] !== undefined).map((k) => `${k} ${f[k]}`).join(', ')})` : '');
const logger = { debug() {}, info() {}, warn: (/** @type {string} */ m, /** @type {any} */ f) => console.error(`warning: ${m}${safe(f)}`), error: (/** @type {string} */ m, /** @type {any} */ f) => console.error(`error: ${m}${safe(f)}`) };
const client = createSfxApiClient({ origin: proof.SFX_API_ORIGIN, policy: sfxApiPolicy, logger });
const estate = createEstate({ client });
const runs = createRuns({ client, policy: workbenchPolicy });
const reads = { readCatalog: (/** @type {string} */ t) => estate.read('readCircuits', t), readDetails: (/** @type {any} */ r) => estate.readDetails(r), readScenario: (/** @type {any} */ r) => estate.readScenario(r) };
const invocations = createInvocations({ reads, policy: workbenchPolicy, now: Date.now });
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));


if (reading) {
  const o = await runs.readOutput({ runId: reading, token });
  if (o.kind !== 'output') { console.error(`run ${reading}: ${o.kind}`); process.exit(1); }
  const model = o.output?.normalizedResponse ?? o.output?.response;
  const text = !model ? JSON.stringify(o.output) : typeof model.text === 'string' ? model.text : JSON.stringify(model.structuredValue ?? null);
  console.log(`run ${reading}: ${o.output?.disposition} ${o.output?.resolvedModel ?? ''}, ${text.length} characters, usage ${JSON.stringify(o.output?.usage ?? {})}`);
  const around = Number(option('--around') ?? NaN);
  console.log(Number.isFinite(around) ? text.slice(Math.max(0, around - 400), around + 400) : text);
  process.exit(0);
}

/** @type {Map<string, any>} */
const bound = new Map();
/**
 * One run of a declared capability (the writing model, or a step's provider in a trial): its input held to the capability's declared input contract
 * (read and pinned once), admitted as the person, followed until it ends or its wait runs out, and its outcome read. Never retried here.
 * @param {Record<string, unknown>} input @param {{ capability: string, namespace: string, input: string }} [model]
 * @returns {Promise<{ state: string, runId?: string, outcome?: any, digest?: string, seconds?: number }>}
 */
async function ask(input, model = A.models.write) {
  if (!bound.has(model.capability)) {
    const b = await invocations.bindAll([{ capabilityId: model.capability, namespaceId: model.namespace, inputContract: model.input }], token);
    if (b.disposition !== 'bound') return { state: b.disposition };
    bound.set(model.capability, b.providers[0]);
  }
  const body = bound.get(model.capability).body(input);
  if (!body) return { state: 'invalid-request' };
  const t0 = Date.now(), admitted = await runs.admitDeclared({ body, token, idempotencyKey: randomUUID() });
  if (admitted.kind !== 'admitted') return { state: admitted.kind };
  const runId = admitted.runId, until = t0 + A.wait.seconds * 1000;
  let ended = null;
  while (Date.now() < until) {
    const r = await runs.read({ runId, token });
    if (r.kind === 'ended') return { state: 'ended', runId };
    if (r.kind === 'run' && r.run && (r.run.state === 'completed' || r.run.state === 'failed')) { ended = String(r.run.state); break; }
    await sleep(A.wait.poll * 1000);
  }
  if (!ended) return { state: 'no-answer', runId, seconds: (Date.now() - t0) / 1000 };
  const o = await runs.readOutput({ runId, token });
  if (o.kind !== 'output') return { state: ended === 'failed' ? 'failed' : o.kind, runId };
  return { state: ended, runId, outcome: o.output, digest: o.digest, seconds: (Date.now() - t0) / 1000 };
}

if (trying) {
  const D0 = bundle(), c = D0.circuits[trying];
  const a = await ask(JSON.parse(option('--input') ?? '{}'), { capability: trying, namespace: c?.namespace ?? 'sidefx:capabilities', input: c?.given?.contract ?? `${trying}-request.v1` });
  const keys = (/** @type {any} */ v, d = 0) => (v && typeof v === 'object' && d < 3 ? Object.entries(v).map(([k, x]) => `${'  '.repeat(d)}${k}: ${Array.isArray(x) ? `[${x.length}]` : typeof x}
${Array.isArray(x) ? keys(x[0], d + 1) : keys(x, d + 1)}`).join('') : '');
  console.log(`run ${a.runId ?? '-'} ${a.state} in ${Math.round(a.seconds ?? 0)} s, ${JSON.stringify(a.outcome ?? null).length} bytes, ${a.digest ?? ''}`);
  console.log(keys(a.outcome));
  process.exit(a.state === 'completed' ? 0 : 1);
}

/** A written answer: one the provider gave, whether or not it met the schema (one that did not is mended in the loop). */
const WRITTEN = new Set(['MODEL_RESPONSE_OBTAINED', 'RESPONSE_FORMAT_NOT_SATISFIED']);

/**
 * A station's loop, in its own conversation with the writing model: each answer held to its contract and its rules, what they find told back in the
 * same conversation, until it holds or a round changes nothing (the same answer, or the same findings, again). A run that gives no answer is asked
 * again as a new run, up to data/agent.json wait.noAnswer in a row; a provider's refusal or failure stops it, as it is.
 * @param {{ name: 'choose' | 'look' | 'specify', user: any, contract: string, check: (value: any) => string[] }} w
 */
async function station(w) {
  const S = A.stations[w.name], c = contractNamed(w.contract);
  const messages = [{ role: 'system', content: S.system.join('\n\n') }, { role: 'user', content: JSON.stringify(w.user) }];
  /** @type {any[]} */
  const rounds = [];
  let lastText = null, lastFindings = null, quiet = 0;
  for (;;) {
    const a = await ask({ requestId: `circuit-agent:${w.name}:${randomUUID()}`, modelRequest: { interaction: { messages }, responsePolicy: { format: 'json', maximumOutputTokens: S.maximumOutputTokens, schema: c.wire } } });
    const u = a.outcome?.usage ?? {};
    const round = { run: a.runId ?? null, digest: a.digest ?? null, state: a.state, disposition: a.outcome?.disposition ?? null, model: a.outcome?.resolvedModel ?? null, provider: a.outcome?.resolvedProvider ?? null, seconds: a.seconds == null ? null : Math.round(a.seconds), tokens: { input: Number(u.inputTokens ?? u.input_tokens ?? 0), output: Number(u.outputTokens ?? u.output_tokens ?? 0) }, findings: /** @type {string[]} */ ([]) };
    rounds.push(round);
    console.log(`${w.name} ${rounds.length}: run ${round.run ?? '-'} ${a.state}${round.disposition ? ` ${round.disposition}` : ''}${round.model ? ` ${round.model}` : ''} in ${round.seconds ?? '-'} s, ${round.tokens.input}+${round.tokens.output} tokens`);
    if (a.state === 'no-answer' || round.disposition === 'MODEL_RESPONSE_EMPTY') {
      quiet += 1;
      if (quiet >= A.wait.noAnswer) return { rounds, held: null, stop: `${quiet} runs in a row gave no answer` };
      continue;
    }
    quiet = 0;
    if (a.state !== 'completed' || !WRITTEN.has(round.disposition)) return { rounds, held: null, stop: `${a.state} ${round.disposition ?? ''}`.trim() };
    const r = a.outcome.normalizedResponse ?? a.outcome.response ?? {};
    const text = typeof r.text === 'string' && r.text ? r.text : JSON.stringify(r.structuredValue ?? null);
    /** @type {any} */
    let value = r.structuredValue && typeof r.structuredValue === 'object' && !Array.isArray(r.structuredValue) ? r.structuredValue : null;
    // The consumer's own reader: fenced JSON, and an object closed one brace early mended mechanically (AGENTS.md rule 20).
    if (!value) { const p = parseModelObject(closersMended(text), { parse: A.words.notJson.replace('{why}', '{message}'), notObject: A.words.notObject }); if (p.value) value = p.value; else round.findings = p.findings ?? [A.words.notObject]; }
    if (value) { const k = contractFindings(c.validate, value); round.findings = k.length ? k : w.check(value); }
    messages.push({ role: 'assistant', content: text });
    if (!round.findings.length) { console.log(`${w.name} ${rounds.length}: holds`); return { rounds, held: value, stop: 'held' }; }
    console.log(`${w.name} ${rounds.length}: ${round.findings.length} findings`);
    for (const f of round.findings) console.log(`    ${f}`);
    const said = JSON.stringify([...round.findings].sort());
    if (text === lastText || said === lastFindings) return { rounds, held: null, stop: 'unchanged' };
    lastText = text; lastFindings = said;
    messages.push({ role: 'user', content: `${fill(S.mend, { n: round.findings.length })}\n- ${round.findings.join('\n- ')}` });
  }
}

// ------------------------------------------------------------------ the session

const D = bundle();
const description = fs.readFileSync(path.resolve(descriptionFile), 'utf8');
const session = {
  $schema: '../../../contracts/agent-session.draft.schema.json',
  id, recorded: new Date().toISOString(), estate: new URL(proof.SFX_API_ORIGIN).host,
  request, description: { file: path.relative(DESIGN, path.resolve(descriptionFile)).replace(/\\/g, '/'), digest: sha(description) },
  /** @type {any[]} */
  stations: [],
};
const land = () => { fs.mkdirSync(SESSIONS, { recursive: true }); fs.writeFileSync(out, `${JSON.stringify(session, null, 1)}\n`); console.log(`landed ${path.relative(ROOT, out)}`); };

const asked = searchOf(D, A, request);
const offeredChoice = candidatesOf(D, A, [asked], A.search.request).map(({ id: cid, does }) => ({ id: cid, does }));
const chose = await station({ name: 'choose', user: { request, candidates: offeredChoice }, contract: 'agent-choice', check: (v) => choiceFindingsOf(v, offeredChoice, A) });
session.stations.push({ station: 'choose', words: asked.words, offered: offeredChoice, ...chose });
if (!chose.held) { land(); console.log(`stopped at choose: ${chose.stop}`); process.exit(1); }
console.log(`choose: ${chose.held.capability} (${chose.held.why})`);
if (chose.held.capability !== 'none') { land(); process.exit(0); }

const looked = await station({ name: 'look', user: { request, description, verbs: verbsOf(D, A) }, contract: 'agent-look', check: () => [] });
session.stations.push({ station: 'look', ...looked });
if (!looked.held) { land(); console.log(`stopped at look: ${looked.stop}`); process.exit(1); }
const found = looked.held.phrases.map((/** @type {string} */ p) => searchOf(D, A, p));
for (const [i, p] of looked.held.phrases.entries()) console.log(`look: ${p} -> ${found[i].ranked.slice(0, A.search.phrase).map((x) => x.id).join(' ') || '(nothing)'}`);
const offered = candidatesOf(D, A, found, A.search.phrase);
const spec = await station({ name: 'specify', user: { request, description, candidates: offered, domains: domainsOf(D) }, contract: 'specification', check: (v) => specifyFindingsOf(v, { ...initial(D), changes: [] }, D, A) });
session.stations.push({ station: 'specify', offered: offered.map((x) => x.id), ...spec });
land();
const runsMade = session.stations.flatMap((s) => s.rounds);
console.log(`${runsMade.length} runs, ${runsMade.reduce((n, r) => n + r.tokens.input, 0)}+${runsMade.reduce((n, r) => n + r.tokens.output, 0)} tokens`);
process.exit(spec.held ? 0 : 1);
