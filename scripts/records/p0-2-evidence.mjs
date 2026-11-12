#!/usr/bin/env node
// @ts-check
/**
 * P0.2, the first evidence against the declared SideFX API (docs/gcp-integration-plan.md section 8.1), run from a
 * terminal, never by a browser, in one of two ways:
 *
 *   SFX_API_ORIGIN=https://<sfx-api-test host> node scripts/records/p0-2-evidence.mjs
 *       asks for the owner's SideFX identifier and password on the terminal (the password is not echoed; neither is
 *       stored, logged or written anywhere), signs in through the website's own client (src/sfx-api/) and signs out at
 *       the end; asks before it admits the one OV3 run it needs and before it replays that admission.
 *   node scripts/records/p0-2-evidence.mjs --cli-session [--yes]
 *       uses the user session the installed SideFX CLI holds (`sfx-api login`: the established credential custody path,
 *       the operating system's protected store), opened in this process only: the bearer is never printed, logged or
 *       written. The module is the one the `sfx-api` command on PATH launches, as its shim (sfx-api.cmd or sfx-api.ps1)
 *       names it, and it must be %LOCALAPPDATA%\sfx\api-client\<hex>\sfx-api.mjs; the session's endpoint and bearer are
 *       validated (contract records/cli-session: the environment contract's SFX_API_ORIGIN rules, the API's bearer
 *       rule) before either is used. The origin is that session's endpoint. Sign-in and sign-out are not exercised, so
 *       the CLI stays signed in. With --yes the suggested objective is admitted and the admission replayed without asking.
 *
 * Its waits and thresholds are scripts/records/p0-2-evidence.config.json's (contract records/p0-2-evidence-config),
 * validated before anything is read or run.
 *
 * Either way it then performs P0.2 (a) to (i) through the same client the website runs,
 * with the website's policy and contracts, and writes a dated record to docs/records/ (format: docs/records/README.md):
 *
 *   (a) the run's event stream followed to its end: frames, kinds, cursors, keep-alives, timings; then a drop and a
 *       resume with after=<cursor>
 *   (b) the retained events after it ended: the chunks decoded and their digests checked; whether nested capability
 *       executions appear, under which kinds, and what they carry (a capability, a message, a digest)
 *   (c) the run's graph
 *   (d) the details and scenario declarations of render-markdown-html-page and OV3 (which members exist), and the JSON
 *       Schemas of the declared actions' contracts (render-markdown-html-page, approve-flight-plan), read through the
 *       scenario's ?detailId=contract:<pk>, so a later round can pin those actions (policy/workbench actions)
 *   (e) a provider's inspection: its shape and latency
 *   (f) GET …/delivery (expected 501: the run's execution delivery, not its page)
 *   (g) the retained run
 *   (h) the admission replayed with its idempotency key: the same run, or a new one? (asked before it is sent)
 *   (i) where a nested capability's structured outcome lands: the run's output, its events and its graph
 *
 * What it records: shapes (every string reduced to its kind: code, uuid, instant, digest, text; never its value),
 * codes, counts, cursors, timings, capability and contract ids, the declared contracts' schemas, and for every answer
 * the website contract it passed or failed with the rules it broke. Never a token or a session id, never the objective's
 * text, never any answer's content beyond shapes and codes. Sign-out ends the session at the end, whatever happened.
 * The record is validated against its contract (contracts/records/p0-2-evidence.schema.json, compiled into
 * scripts/records/generated/records.js) before it is written; one that violates it is not written, and is printed with
 * the rules it broke for the owner to keep.
 * Exit code: 0 when the record is written, 1 when the run could not be made or its record violates its contract, 2 on
 * usage errors.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { execFileSync } from 'node:child_process';
import { ROOT_DIR } from '../../src/config.js';
import { loadDotEnv } from '../../src/lib/dotenv.js';
import { createLogger } from '../../src/lib/logger.js';
import { describeErrors } from '../../src/lib/validate.js';
import { sfxApiPolicy } from '../../src/policy/sfx-api.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { validators } from '../../src/generated/sfx-api.js';
import { createSfxApiClient } from '../../src/sfx-api/client.js';
import { createIdentity } from '../../src/sfx-api/identity.js';
import { createEstate } from '../../src/sfx-api/estate.js';
import { createRuns } from '../../src/sfx-api/runs.js';
import { createStreamReader } from '../../src/sfx-api/stream.js';
import { createRunEvidence } from '../../src/sfx-api/events.js';
import { schemas as recordSchemas, validators as recordValidators } from './generated/records.js';
import { openCliSession } from './cli-session.mjs';

/** The capabilities whose declarations (d) reads: the page capability and the objective entry. */
const DECLARATIONS = ['render-markdown-html-page', workbenchPolicy.ov3.capability];
/** The declared actions whose contracts (d) records (docs/gcp-integration-plan.md 6.8). */
const ACTIONS = ['render-markdown-html-page', 'approve-flight-plan'];
/** A provider the registry declares (e): the one sfx-api's README verified. */
const PROVIDER = 'sfx-vault-file-host';
/** The script's waits and thresholds, validated before anything is read or run (records/p0-2-evidence-config). */
const settings = readSettings();
/** How long the stream may take to end before the run is read instead, and then how long the run may take to end. */
const FOLLOW_MS = settings.followSeconds * 1000;
/** How often the run is read while waiting for it to end. */
const RUN_POLL_MS = settings.runPollSeconds * 1000;
/** How many events (a) lets through before it drops the connection and resumes after the last cursor. */
const DROP_AFTER = settings.dropAfterEvents;
/** A suggested objective whose route is a declared capability with a declared outcome (i): the person may type another. */
const SUGGESTED = 'Render a one-page HTML document from the Markdown "# P0.2 evidence" with the technical-report-v1 profile.';

const CODE = /^[A-Z][A-Z0-9_]{0,79}$/;
const UUID = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
const INSTANT = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]{1,9})?(?:Z|[+-][0-9]{2}:[0-9]{2})$/;
const SHA = /^sha256:[0-9a-f]{64}$/;
const HEX = /^[0-9a-f]{64}$/;
const IDENT = /^[a-z][a-z0-9]*(?:[.:/_-][a-z0-9]+)*$/;

/**
 * A value's shape: its structure with every scalar reduced to its kind, never its content. Codes (UPPER_SNAKE) are
 * kept: they are the API's vocabulary, not anyone's words.
 * @param {unknown} v @param {number} [depth]
 * @returns {unknown}
 */
export function shapeOf(v, depth = 0) {
  if (v === null) return 'null';
  if (typeof v === 'boolean') return 'boolean';
  if (typeof v === 'number') return Number.isInteger(v) ? 'integer' : 'number';
  if (typeof v === 'string') {
    if (CODE.test(v)) return `code:${v}`;
    if (UUID.test(v)) return 'uuid';
    if (INSTANT.test(v)) return 'instant';
    if (SHA.test(v)) return 'sha256-digest';
    if (HEX.test(v)) return 'hex64';
    if (v.startsWith('urn:sfx-api:run-event:')) return 'event-id';
    if (IDENT.test(v) && v.length <= 120) return 'identifier';
    return `text(${v.length})`;
  }
  if (depth > 6) return Array.isArray(v) ? 'array(…)' : 'object(…)';
  if (Array.isArray(v)) {
    /** @type {string[]} */
    const kinds = [];
    for (const item of v.slice(0, 50)) {
      const s = JSON.stringify(shapeOf(item, depth + 1));
      if (!kinds.includes(s) && kinds.length < 3) kinds.push(s);
    }
    return { array: v.length, items: kinds.map((s) => JSON.parse(s)) };
  }
  if (typeof v === 'object') return Object.fromEntries(Object.keys(/** @type {object} */ (v)).sort().map((k) => [k, shapeOf(/** @type {any} */ (v)[k], depth + 1)]));
  return typeof v;
}

/** @param {string} question @returns {Promise<string>} */
function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (answer) => (rl.close(), resolve(answer))));
}

/**
 * A secret typed on the terminal, not echoed. Without a terminal (input piped), one line is read.
 * @param {string} question @returns {Promise<string>}
 */
function askSecret(question) {
  if (!process.stdin.isTTY) return ask(question);
  return new Promise((resolve, reject) => {
    process.stdout.write(question);
    const stdin = process.stdin;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let value = '';
    /** @param {string} chunk */
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off('data', onData);
          process.stdout.write('\n');
          return resolve(value);
        }
        if (ch === '\u0003') {
          stdin.setRawMode(false);
          return reject(new Error('cancelled'));
        }
        if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1);
        else value += ch;
      }
    };
    stdin.on('data', onData);
  });
}

/** Where the record goes: docs/records/p0-2-evidence-<date>[-n].json. @param {string} date */
function recordFile(date) {
  const dir = path.join(ROOT_DIR, 'docs', 'records');
  fs.mkdirSync(dir, { recursive: true });
  for (let n = 1; ; n++) {
    const file = path.join(dir, `p0-2-evidence-${date}${n > 1 ? `-${n}` : ''}.json`);
    if (!fs.existsSync(file)) return file;
  }
}

/** The website's commit, when git is there. */
function commit() {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT_DIR, encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
}

/**
 * The script's waits and thresholds: scripts/records/p0-2-evidence.config.json, validated against its contract before
 * anything is read or run; a file that violates it stops the script (exit 2, nothing done).
 * @returns {{followSeconds: number, runPollSeconds: number, dropAfterEvents: number}}
 */
function readSettings() {
  const file = path.join(ROOT_DIR, 'scripts', 'records', 'p0-2-evidence.config.json');
  const validate = recordValidators['p0-2-evidence-config'];
  /** @type {any} */
  let value = null;
  try {
    value = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    value = null;
  }
  if (!validate(value)) {
    console.error(`scripts/records/p0-2-evidence.config.json violates ${recordSchemas['p0-2-evidence-config'].$id}; nothing is read or run:\n  ${describeErrors(validate.errors).slice(0, 25).join('\n  ')}`);
    process.exit(2);
  }
  return value;
}

async function main() {
  loadDotEnv(path.join(ROOT_DIR, '.env'));
  const CLI = process.argv.includes('--cli-session');
  const YES = process.argv.includes('--yes');
  const session = CLI ? await openCliSession() : null;
  if (session && 'why' in session) {
    console.error(session.why);
    return 2;
  }
  const held = session && 'endpoint' in session ? session : null;
  const origin = held?.endpoint ?? process.env.SFX_API_ORIGIN;
  if (!origin) {
    console.error('Set SFX_API_ORIGIN to the API to read (for example sfx-api-test).');
    return 2;
  }
  const started = Date.now();
  /** @type {Record<string, any>} */
  const record = { record: 'p0-2-evidence', format: 1, recordedAt: new Date().toISOString(), api: new URL(origin).host, website: commit(), items: {}, answers: [] };

  /** Every answer the client received, as the record keeps it. @type {{operation: string, status: number, ms: number, contract: string | null, passed?: boolean, problems?: string[], shape?: unknown}[]} */
  const answers = record.answers;
  /** Raw stream frames as the second tee of each stream reads them. @type {{at: number, kind: string, id?: string, comment?: true, data?: unknown}[][]} */
  const streams = [];
  let pending = /** @type {string | null} */ (null);
  /** The contract the next answer is read with (set by the caller of each read). @param {string | null} c */
  const expect = (c) => void (pending = c);
  /** @type {typeof globalThis.fetch} */
  const recordingFetch = async (input, init) => {
    const t0 = Date.now();
    const res = await fetch(input, init);
    const url = new URL(String(input));
    const operation = `${init?.method ?? 'GET'} ${url.pathname.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, '{runId}')}${url.search ? ' ?' + [...url.searchParams.keys()].join('&') : ''}`;
    if (String(res.headers.get('content-type') ?? '').startsWith('text/event-stream') && res.body) {
      const [mine, theirs] = res.body.tee();
      const frames = /** @type {{at: number, kind: string, id?: string, comment?: true, data?: unknown}[]} */ ([]);
      streams.push(frames);
      void (async () => {
        const reader = mine.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        /** @type {{id?: string, event?: string, data: string[]}} */
        let frame = { data: [] };
        try {
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            let nl;
            while ((nl = buffer.indexOf('\n')) >= 0) {
              const line = buffer.slice(0, nl).replace(/\r$/, '');
              buffer = buffer.slice(nl + 1);
              if (line === '') {
                if (frame.data.length) {
                  let data;
                  try {
                    data = JSON.parse(frame.data.join('\n'));
                  } catch {
                    data = undefined;
                  }
                  frames.push({ at: Date.now() - t0, kind: frame.event ?? 'message', ...(frame.id !== undefined ? { id: frame.id } : {}), data });
                }
                frame = { data: [] };
              } else if (line.startsWith(':')) frames.push({ at: Date.now() - t0, kind: line.slice(1).trim().slice(0, 40), comment: true });
              else if (line.startsWith('data:')) frame.data.push(line.slice(5).replace(/^ /, ''));
              else if (line.startsWith('event:')) frame.event = line.slice(6).trim();
              else if (line.startsWith('id:')) frame.id = line.slice(3).trim();
            }
          }
        } catch {
          // The website's reader closed its side.
        }
      })();
      answers.push({ operation, status: res.status, ms: Date.now() - t0, contract: 'stream' });
      return new Response(theirs, { status: res.status, statusText: res.statusText, headers: res.headers });
    }
    const text = await res.clone().text();
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      body = undefined;
    }
    const contract = res.status >= 400 ? 'refusal' : pending;
    /** @type {{operation: string, status: number, ms: number, bytes: number, contract: string | null, passed?: boolean, problems?: string[], shape?: unknown}} */
    const entry = { operation, status: res.status, ms: Date.now() - t0, bytes: Buffer.byteLength(text), contract };
    if (contract && body !== undefined) {
      const validate = /** @type {any} */ (validators)[contract];
      if (validate) {
        entry.passed = Boolean(validate(body));
        if (!entry.passed) entry.problems = describeErrors(validate.errors).slice(0, 10);
      }
      entry.shape = shapeOf(body);
    } else if (body === undefined) entry.shape = `not JSON (${text.length} characters)`;
    // A session answer carries a bearer and a session id: only its status and shape are kept, never the answer.
    answers.push(entry);
    return res;
  };

  const logger = createLogger({ level: 'silent' });
  const client = createSfxApiClient({ origin, policy: sfxApiPolicy, logger, fetch: recordingFetch });
  const identity = createIdentity({ client });
  const estate = createEstate({ client });
  const runs = createRuns({ client, policy: workbenchPolicy });
  const openStream = createStreamReader({ client, bounds: workbenchPolicy.observe, logger });
  const evidence = createRunEvidence({ client, maxDecodedBytes: sfxApiPolicy.operations.readRunEvents.maxDecodedBytes, logger });

  console.log(`P0.2 evidence against ${new URL(origin).host}. Nothing you type is stored or written to the record.`);
  let token;
  if (held) {
    token = held.token;
    record.signIn = { disposition: 'cli-session', exercised: false };
  } else {
    const identifier = (await ask('SideFX identifier: ')).trim();
    const password = await askSecret('Password (not shown): ');
    expect('session');
    const opened = await identity.openSession({ identifier, password });
    if (opened.disposition !== 'signed-in') {
      console.error(`Sign-in answered ${opened.disposition}; nothing was run.`);
      return 1;
    }
    token = opened.session.token;
    record.signIn = { disposition: opened.disposition };
  }

  try {
    // (d), (e), (f-less) first: reads that run nothing.
    /** @type {Record<string, any>} */
    const declarations = {};
    for (const capabilityId of DECLARATIONS) {
      expect('details');
      const details = await estate.readDetails({ capabilityId, token });
      expect('scenario');
      const scenario = await estate.readScenario({ capabilityId, token });
      const d = details.disposition === 'answer' ? /** @type {any} */ (details.body) : null;
      const s = scenario.disposition === 'answer' ? /** @type {any} */ (scenario.body) : null;
      const intent = /** @type {any[]} */ (d?.sets?.capability_intent ?? []);
      const has = (/** @type {string} */ field) => intent.some((r) => r.scope === 'CAPABILITY' && r.field === field && r.value);
      declarations[capabilityId] = {
        details: { disposition: details.disposition, status: d?.status ?? null, sets: d?.sets ? Object.fromEntries(Object.entries(d.sets).map(([k, rows]) => [k, Array.isArray(rows) ? rows.length : 'not an array'])) : null },
        members: d ? { name: has('name'), promise: has('experience_promise'), userStory: has('actor') || has('intent') || has('outcome'), inputs: (d.sets?.contracts ?? []).filter((/** @type {any} */ r) => r.contract_role === 'INPUT').map((/** @type {any} */ r) => r.contract_id), outcomes: (d.sets?.contracts ?? []).filter((/** @type {any} */ r) => r.contract_role === 'OUTCOME').map((/** @type {any} */ r) => r.contract_id), scenarios: (d.sets?.scenarios ?? []).length, steps: (d.sets?.execution_operations ?? []).length, variants: intent.filter((r) => r.scope === 'ROOT_SCENARIO' && r.field === 'variant').map((r) => ({ variant: r.value, classification: r.classification ?? null })), meanings: (d.sets?.scenario_outputs ?? []).filter((/** @type {any} */ r) => r.experience).length } : null,
        scenario: { disposition: scenario.disposition, status: s?.status ?? null, contracts: (s?.navigation?.items ?? []).filter((/** @type {any} */ i) => i.kind === 'contract').map((/** @type {any} */ i) => ({ id: i.id, label: i.label })) },
      };
    }
    // The declared actions' contracts, through the scenario's detail (coordinator, 2026-11-12): their JSON Schemas.
    /** @type {Record<string, any>} */
    const actionContracts = {};
    for (const capabilityId of ACTIONS) {
      expect('scenario');
      const scenario = await estate.readScenario({ capabilityId, token });
      const items = scenario.disposition === 'answer' ? /** @type {any[]} */ (/** @type {any} */ (scenario.body).navigation?.items ?? []).filter((i) => i.kind === 'contract') : [];
      actionContracts[capabilityId] = { disposition: scenario.disposition, contracts: [] };
      for (const item of items.slice(0, 12)) {
        expect('scenario');
        const detail = await estate.readScenario({ capabilityId, token, detailId: item.id });
        const body = detail.disposition === 'answer' ? /** @type {any} */ (detail.body).detail?.body : undefined;
        actionContracts[capabilityId].contracts.push({ id: item.id, contract: item.label, definitionDigest: item.definitionDigest ?? null, disposition: detail.disposition, schema: body ?? null });
      }
    }
    record.items.d = { declarations, actionContracts };

    expect('inspection');
    const inspectStarted = Date.now();
    const inspection = await estate.readInspection({ providerId: PROVIDER, token });
    const ib = inspection.disposition === 'answer' ? /** @type {any} */ (inspection.body) : null;
    record.items.e = {
      provider: PROVIDER,
      disposition: inspection.disposition,
      ms: Date.now() - inspectStarted,
      resultSets: ib ? ib.resultSets.map((/** @type {any} */ s) => ({ name: s.name, columns: s.columns, rows: s.rows.length })) : null,
    };

    // The one OV3 run, after the owner says so.
    const typed = YES ? '' : (await ask(`Objective for the one OV3 run (Enter for: ${SUGGESTED})\n> `)).trim();
    const objective = typed || SUGGESTED;
    const confirm = YES ? 'yes' : (await ask('Admit exactly one OV3 run with this objective now, as you? Type yes: ')).trim();
    if (confirm !== 'yes') {
      console.log('Nothing was admitted. Writing the reads made so far.');
      record.items.a = { skipped: 'not confirmed' };
    } else {
      const key = crypto.randomUUID();
      expect('admitted');
      const admitted = await runs.admit({ objective, token, idempotencyKey: key });
      record.admission = { disposition: admitted.kind, ...(admitted.kind === 'refused' ? { status: admitted.status, code: admitted.code } : {}) };
      if (admitted.kind !== 'admitted') {
        console.error(`The admission answered ${admitted.kind}.`);
      } else {
        const runId = admitted.runId;
        console.log('Admitted. Following its events; this lasts as long as the run.');
        // (a) follow the stream: drop after a few events, resume after the last cursor, follow to the end.
        const followStarted = Date.now();
        /** @type {any[]} */
        const read = [];
        let after;
        let dropped = null;
        let closing = null;
        for (let pass = 0; pass < 2 && !closing; pass++) {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), FOLLOW_MS);
          for await (const frame of openStream({ runId, token, ...(after !== undefined ? { after } : {}), signal: controller.signal })) {
            if (frame.type === 'event') {
              read.push({ at: Date.now() - followStarted, cursor: frame.cursor, kind: /** @type {any} */ (frame.event).kind });
              after = frame.cursor;
              if (pass === 0 && read.length >= DROP_AFTER) {
                dropped = { afterCursor: after, at: Date.now() - followStarted };
                controller.abort();
                break;
              }
              continue;
            }
            closing = frame;
            break;
          }
          clearTimeout(timer);
        }
        const resumedFirst = dropped ? read.find((e) => Number(e.cursor) > Number(dropped.afterCursor)) : null;
        const kinds = /** @type {Record<string, number>} */ ({});
        for (const e of read) kinds[e.kind] = (kinds[e.kind] ?? 0) + 1;
        record.items.a = {
          events: read.length,
          kinds,
          cursors: { first: read[0]?.cursor ?? null, last: read.at(-1)?.cursor ?? null, contiguous: read.every((e, i) => Number(e.cursor) === i + 1) },
          closing: closing ? { type: closing.type, ...('state' in closing ? { state: closing.state } : {}), ...('reason' in closing ? { reason: closing.reason } : {}) } : { type: 'none within the bound' },
          drop: dropped ? { afterCursor: dropped.afterCursor, resumedAt: resumedFirst?.cursor ?? null, resumedOnNext: resumedFirst ? Number(resumedFirst.cursor) === Number(dropped.afterCursor) + 1 : false } : null,
          seconds: (Date.now() - followStarted) / 1000,
          connections: streams.map((frames) => ({
            frames: frames.filter((f) => !f.comment).length,
            keepalives: frames.filter((f) => f.comment && f.kind === 'keepalive').length,
            firstFrameMs: frames.find((f) => !f.comment)?.at ?? null,
            gapsMs: frames.filter((f) => !f.comment).map((f, i, all) => (i ? f.at - all[i - 1].at : f.at)).slice(0, 200),
            framesWithoutId: frames.filter((f) => !f.comment && f.id === undefined).map((f) => f.kind),
            endData: shapeOf(frames.find((f) => f.kind === 'end')?.data ?? null),
            sessionEndedData: shapeOf(frames.find((f) => f.kind === 'session-ended')?.data ?? null),
            eventShapes: Object.fromEntries([...new Set(frames.filter((f) => !f.comment && f.kind !== 'end' && f.kind !== 'session-ended').map((f) => f.kind))].slice(0, 30).map((kind) => [kind, shapeOf(frames.find((f) => f.kind === kind)?.data)])),
            passedEventContract: frames.filter((f) => !f.comment && f.kind !== 'end' && f.kind !== 'session-ended').every((f) => validators.event(f.data)),
          })),
        };
        // Wait for the run to end (the run read), at most FOLLOW_MS.
        let state = null;
        for (const deadline = Date.now() + FOLLOW_MS; Date.now() < deadline; await new Promise((r) => setTimeout(r, RUN_POLL_MS))) {
          expect('run');
          const r = await runs.read({ runId, token });
          state = r.kind === 'run' ? /** @type {any} */ (r.run)?.state ?? null : r.kind;
          if (state === 'completed' || state === 'failed' || state === 'ended') break;
        }
        record.run = { state };

        // (b) the retained events, decoded and verified, and what nested executions carry.
        expect('events');
        const events = await evidence.readEvents({ runId, token });
        const decoded = events.kind === 'events' ? /** @type {any[]} */ (events.events) : [];
        const nested = decoded.filter((e) => e.kind === 'nested-capability-invocation.v1');
        const returned = decoded.filter((e) => e.kind === 'execution-outcome-returned.v1');
        record.items.b = {
          disposition: events.kind,
          events: decoded.length,
          kinds: decoded.reduce((m, e) => ((m[e.kind] = (m[e.kind] ?? 0) + 1), m), /** @type {Record<string, number>} */ ({})),
          nestedExecutions: {
            appear: nested.length > 0,
            capabilities: [...new Set(nested.map((e) => e.payload.capabilityId))],
            carryCapability: nested.every((e) => typeof e.payload.capabilityId === 'string'),
            carryMessage: decoded.some((e) => e.payload && ['message', 'failureMessage'].some((k) => typeof e.payload[k] === 'string')),
            digests: decoded.filter((e) => JSON.stringify(e.payload ?? {}).match(/"sha256:[0-9a-f]{64}"/)).reduce((m, e) => ((m[e.kind] = (m[e.kind] ?? 0) + 1), m), /** @type {Record<string, number>} */ ({})),
            returns: returned.map((e) => ({ outcomeContractId: e.payload.outcomeContractId ?? null, outcomeVariant: e.payload.outcomeVariant ?? null, disposition: e.payload.disposition ?? null })),
            payloadMembers: Object.fromEntries([...new Set(decoded.map((e) => e.kind))].map((kind) => [kind, [...new Set(decoded.filter((e) => e.kind === kind).flatMap((e) => Object.keys(e.payload ?? {})))].sort()])),
          },
          sameAsStream: decoded.length > 0 && decoded.length === Number(record.items.a.cursors.last ?? -1),
        };
        // (c) the graph, (g) the retained run, (f) the delivery.
        expect('graph');
        const graph = await evidence.readGraph({ runId, token });
        record.items.c = { disposition: graph.kind, graphs: graph.kind === 'graph' ? (graph.graphs === null ? 'null' : graph.graphs.length) : null };
        expect('retained');
        const retained = await evidence.readRetainedRun({ runId, token });
        record.items.g = { disposition: retained.kind, ...(retained.kind === 'retained' ? { captureStatus: /** @type {any} */ (retained.run).captureStatus ?? null, traceComplete: /** @type {any} */ (retained.run).traceComplete ?? null, latestCursor: /** @type {any} */ (retained.run).latestCursor ?? null } : {}) };
        // (f) is no operation of the website's client (no delivered page is published, U8): one direct GET, its status and code.
        const delivery = await fetch(`${new URL(origin).origin}${sfxApiPolicy.prefix}/runs/${runId}/delivery`, { headers: { authorization: `Bearer ${token}`, accept: 'application/json' }, redirect: 'error' });
        const deliveryBody = await delivery.text();
        let deliveryCode = null;
        try {
          deliveryCode = JSON.parse(deliveryBody)?.error?.code ?? null;
        } catch {
          deliveryCode = null;
        }
        record.items.f = { status: delivery.status, code: deliveryCode };
        // (i) where the nested capability's structured outcome lands: the output, the events, the graph.
        expect('output');
        const output = await runs.readOutput({ runId, token });
        const o = output.kind === 'output' ? /** @type {any} */ (output.output) : null;
        const result = o?.invocationResult?.result;
        record.items.i = {
          output: output.kind,
          outputShape: o ? shapeOf(o) : null,
          finalOutcome: result ? { contractId: result.contractId ?? null, status: result.status ?? result.disposition ?? null, digestMembers: Object.keys(result).filter((k) => typeof result[k] === 'string' && SHA.test(result[k])) } : null,
          inEvents: { returns: returned.length, outcomeShapes: decoded.filter((e) => e.payload?.outcomeShape).length },
          inGraph: graph.kind === 'graph' && Array.isArray(graph.graphs) && graph.graphs.length > 0,
        };
        // (h) the same admission again, with the same key, after the owner says so.
        const replay = YES ? 'yes' : (await ask('Send the same admission again with the same idempotency key (P0.2 h)? If the API did not honor the key, this starts a second run. Type yes: ')).trim();
        if (replay === 'yes') {
          expect('admitted');
          const again = await runs.admit({ objective, token, idempotencyKey: key });
          const raw = answers.filter((a) => a.operation === 'POST /sfx/v1/runs').at(-1);
          record.items.h = { disposition: again.kind, sameRun: again.kind === 'admitted' ? again.runId === runId : null, shape: raw?.shape ?? null };
        } else record.items.h = { skipped: 'not confirmed' };
      }
    }
  } finally {
    if (held) record.signOut = { disposition: 'not-exercised', reason: 'the CLI session stays signed in' };
    else {
      expect('signout');
      const out = await identity.revokeSession(token);
      record.signOut = { disposition: out.disposition };
    }
  }

  record.seconds = (Date.now() - started) / 1000;
  // Every answer's contract verdict, by contract.
  record.contracts = Object.values(
    answers.reduce((m, a) => {
      if (!a.contract || a.contract === 'stream') return m;
      const c = (m[a.contract] ??= { contract: `external/sfx-api/${a.contract}`, answers: 0, passed: 0, failed: 0, problems: [] });
      c.answers += 1;
      if (a.passed === true) c.passed += 1;
      if (a.passed === false) {
        c.failed += 1;
        for (const p of a.problems ?? []) if (!c.problems.includes(p) && c.problems.length < 20) c.problems.push(p);
      }
      return m;
    }, /** @type {Record<string, any>} */ ({}))
  );
  // Session answers carry credentials: their shapes say so, and nothing else of them is kept.
  for (const a of answers) if (a.contract === 'session' || a.contract === 'signout') delete a.shape;
  // The record meets its contract (records/p0-2-evidence) before it is written, or it is not written.
  const validateRecord = recordValidators['p0-2-evidence'];
  if (!validateRecord(record)) {
    console.error(`The record violates ${recordSchemas['p0-2-evidence'].$id}, so it is not written:\n  ${describeErrors(validateRecord.errors).slice(0, 25).join('\n  ')}`);
    console.error(`Its content, for you to keep (shapes, codes and counts only):\n${JSON.stringify(record)}`);
    return 1;
  }
  const file = recordFile(record.recordedAt.slice(0, 10));
  fs.writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
  console.log(`Recorded: ${path.relative(ROOT_DIR, file)}`);
  return 0;
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(err instanceof Error ? err.message : 'failed');
    process.exit(1);
  }
);
