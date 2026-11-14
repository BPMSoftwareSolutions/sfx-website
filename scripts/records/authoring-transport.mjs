#!/usr/bin/env node
// @ts-check
/**
 * The authoring transport's release qualification (docs/authoring-conformance-plan.md 6.6, 10): an authorized execution
 * and readback on the established path, which no fake can prove. Run from a terminal, by the owner's approval, never by CI:
 *
 *   node scripts/records/authoring-transport.mjs --cli-session --principal <your SideFX principal id> --yes
 *
 * It uses the user session the installed SideFX CLI holds (`sfx-api login`), opened in this process only through
 * scripts/records/cli-session.mjs, against that session's endpoint; the bearer is never printed, logged or written.
 * Sign-in and sign-out are never called. It ADMITS TWO RUNS of OV3 (--yes states that this is intended; without it the
 * script says what it would do and stops), each carrying one request as the payload of objective-pursuit-request.v1,
 * through the website's own admission code (the delivery src/server/workbench/authoring-requests.js admissionFor builds
 * and measures, then src/sfx-api/runs.js admit, with the website's policy and contracts):
 *
 *   large      the largest request the accepted document domain projects (policy authoring.projection.outputMaxBytes)
 *   expanding  the same size made of quotes and backslashes, so the admission's string embedding doubles it
 *
 * It then waits (bounded) for each run, reads its output back and compares the input of the output's final CALL with
 * the request admitted. The record (docs/records/authoring-transport-<date>[-n].json, contract
 * records/authoring-transport) holds byte counts, digests, dispositions and verdicts, never a token, a principal, a run id
 * or any content, and is validated before it is written. `qualified` is true only when both were offered within the
 * budgets, admitted, read back and forwarded exactly; false leaves the qualification open. Exit code: 0 when the record
 * is written and qualified, 1 when it is written unqualified or violates its contract, 2 on usage errors or when the CLI
 * session cannot be opened.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ROOT_DIR } from '../../src/config.js';
import { createLogger } from '../../src/lib/logger.js';
import { describeErrors } from '../../src/lib/validate.js';
import { sfxApiPolicy } from '../../src/policy/sfx-api.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { authorCopy } from '../../src/content/workbench.js';
import { createSfxApiClient } from '../../src/sfx-api/client.js';
import { createRuns } from '../../src/sfx-api/runs.js';
import { createRequests } from '../../src/server/workbench/authoring-requests.js';
import { principalOf } from '../../src/server/workbench/store.js';
import { sha256 } from '../../src/lib/authoring.js';
import { schemas as recordSchemas, validators as recordValidators } from './generated/records.js';
import { openCliSession } from './cli-session.mjs';

/** How long a run is awaited, and how often it is read meanwhile. */
const WAIT_SECONDS = 240;
const POLL_SECONDS = 5;
const PRINCIPAL = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The two requests, each of exactly `bytes` bytes. @param {number} bytes */
export function requestsOf(bytes) {
  /** Varied but plain text: many distinct words, so nothing about it is special to a transport. */
  const word = (/** @type {number} */ i) => `w${(i * 2654435761 >>> 0).toString(36)}`;
  let prose = '';
  for (let i = 0; prose.length < bytes; i++) prose += `${word(i)} `;
  const sized = (/** @type {string} */ head, /** @type {string} */ filler) => {
    const wrap = (/** @type {string} */ value) => JSON.stringify({ qualification: head, value });
    let lo = 0;
    let hi = filler.length;
    // The longest prefix of the filler whose document still fits, then plain padding to the exact size.
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (Buffer.byteLength(wrap(filler.slice(0, mid))) <= bytes) lo = mid;
      else hi = mid - 1;
    }
    const prefix = filler.slice(0, lo);
    const text = wrap(prefix + 'x'.repeat(bytes - Buffer.byteLength(wrap(prefix))));
    if (Buffer.byteLength(text) !== bytes) throw new Error(`could not size a request to ${bytes} bytes`);
    return text;
  };
  return [
    { kind: /** @type {const} */ ('large'), text: sized('large', prose) },
    { kind: /** @type {const} */ ('expanding'), text: sized('expanding', '"\\'.repeat(bytes)) },
  ];
}

/**
 * The text a final CALL received as its input: the contract's own members, `input` or `payload.input`, a string.
 * @param {any} output
 * @returns {string | undefined}
 */
export function finalCallInput(output) {
  const call = Array.isArray(output?.turns) ? output.turns.filter((/** @type {any} */ t) => t?.action === 'CALL').at(-1) : undefined;
  const input = call?.input;
  if (input === null || typeof input !== 'object') return undefined;
  const value = input.input !== undefined ? input.input : input.payload?.input;
  return typeof value === 'string' ? value : undefined;
}

/**
 * Qualify the transport: admit the two requests through the consumer's own code and read each back.
 * @param {{
 *   client: import('../../src/sfx-api/client.js').SfxApiClient, token: string, principalId: string,
 *   policy?: import('../../src/policy/workbench.js').WorkbenchPolicy, words?: any,
 *   waitSeconds?: number, pollSeconds?: number, sleep?: (ms: number) => Promise<void>, log?: (line: string) => void,
 * }} deps
 */
export async function qualify({ client, token, principalId, policy = workbenchPolicy, words = authorCopy, waitSeconds = WAIT_SECONDS, pollSeconds = POLL_SECONDS, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), log = () => {} }) {
  const runs = createRuns({ client, policy });
  const requests = createRequests({ policy, profiles: /** @type {any} */ ({ selectionOf: async () => ({ source: 'grammar', applicable: false }) }) });
  const budget = policy.authoring.delivery;
  const size = policy.authoring.projection.outputMaxBytes;
  /** @type {any[]} */
  const cases = [];
  for (const { kind, text } of requestsOf(size)) {
    const digest = sha256(text);
    const bytes = Buffer.byteLength(text, 'utf8');
    const delivery = await requests.admissionFor(principalOf(principalId), /** @type {any} */ ({ concern: 'proof', projected: true, text, digest, bytes, form: { source: 'grammar', id: 'qualification', revision: '1', digest }, omitted: [], omittedCount: 0, diagnostics: [] }), words);
    const facts = { kind, requestBytes: bytes, requestDigest: digest, objectiveChars: [...delivery.objective].length, admissionBytes: delivery.admissionBytes ?? 0 };
    const expansion = facts.admissionBytes / bytes;
    if (!delivery.fits || !delivery.attachment) {
      log(`${kind}: not offered (${facts.admissionBytes} bytes against ${budget.admissionMaxBytes}); nothing sent.`);
      cases.push({ ...facts, expansion, offered: false, admitted: false, admission: 'not-sent', readBack: false, forwardedExact: false });
      continue;
    }
    const admission = await runs.admit({ objective: delivery.objective, token, idempotencyKey: crypto.randomUUID(), attachment: { text: delivery.attachment.text, principalId: principalOf(principalId) } });
    log(`${kind}: ${bytes} bytes as ${facts.admissionBytes} on the wire; admission ${admission.kind}.`);
    /** @type {any} */
    const result = { ...facts, expansion, offered: true, admission: admission.kind, admitted: admission.kind === 'admitted', readBack: false, forwardedExact: false };
    if (admission.kind === 'refused') Object.assign(result, { refusalStatus: admission.status, refusalCode: admission.code });
    if (admission.kind !== 'admitted') {
      cases.push(result);
      continue;
    }
    // Wait (bounded) for the run to end, then read its output.
    let state = 'running';
    let read = false;
    for (let waited = 0; ; waited += pollSeconds) {
      const r = await runs.read({ runId: admission.runId, token });
      if (r.kind === 'run') {
        read = true;
        const s = /** @type {any} */ (r.run)?.state;
        if (s === 'completed' || s === 'failed') {
          state = s;
          break;
        }
      }
      if (waited >= waitSeconds) break;
      await sleep(pollSeconds * 1000);
    }
    result.run = state === 'running' && !read ? 'unread' : state;
    if (state === 'completed' || state === 'failed') {
      const out = await runs.readOutput({ runId: admission.runId, token });
      // Why a readback fails is part of the evidence: the read's answer, the calls, and what the final one carried.
      result.outputRead = out.kind;
      if (out.kind === 'output') {
        const turns = Array.isArray(/** @type {any} */ (out.output)?.turns) ? /** @type {any} */ (out.output).turns : [];
        const calls = turns.filter((/** @type {any} */ t) => t?.action === 'CALL');
        result.callCount = calls.length;
        const last = calls.at(-1);
        if (last && typeof last.capability === 'string') {
          const input = last.input && typeof last.input === 'object' ? (last.input.input !== undefined ? last.input.input : last.input.payload?.input) : undefined;
          result.finalCall = { capability: last.capability.slice(0, 200), input: typeof input === 'string' ? 'text' : input !== undefined && input !== null ? 'structured' : 'absent' };
        }
        const code = [/** @type {any} */ (out.output)?.objectiveFulfillment, /** @type {any} */ (out.output)?.disposition].find((c) => typeof c === 'string' && /^[A-Za-z][A-Za-z0-9_.-]{0,79}$/.test(c));
        if (code) result.outcome = code;
      }
      // The run id goes to the console only (never the record), so the run can be read again by its owner.
      log(`${kind}: run ${admission.runId} ended ${state}; output read: ${out.kind}.`);
      const forwarded = out.kind === 'output' ? finalCallInput(out.output) : undefined;
      if (forwarded !== undefined) {
        result.readBack = true;
        result.finalCallInputBytes = Buffer.byteLength(forwarded, 'utf8');
        result.finalCallInputDigest = sha256(forwarded);
        result.forwardedExact = result.finalCallInputDigest === digest;
      }
    }
    log(`${kind}: run ${result.run}; read back ${result.readBack}; forwarded exactly ${result.forwardedExact}.`);
    cases.push(result);
  }
  return {
    budget: { admissionMaxBytes: budget.admissionMaxBytes, attachmentMaxBytes: budget.attachmentMaxBytes },
    cases,
    qualified: cases.every((c) => c.offered && c.admitted && c.readBack && c.forwardedExact),
  };
}

/** Where the record goes: docs/records/authoring-transport-<date>[-n].json. @param {string} date */
function recordFile(date) {
  const dir = path.join(ROOT_DIR, 'docs', 'records');
  fs.mkdirSync(dir, { recursive: true });
  for (let n = 1; ; n++) {
    const file = path.join(dir, `authoring-transport-${date}${n > 1 ? `-${n}` : ''}.json`);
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
 * The record for one run, validated against its contract.
 * @param {{origin: string, recordedAt: string, seconds: number, result: Awaited<ReturnType<typeof qualify>>}} run
 */
export function recordOf({ origin, recordedAt, seconds, result }) {
  const record = { record: 'authoring-transport', format: 1, recordedAt, api: new URL(origin).host, website: commit(), signIn: 'cli-session', ...result, seconds };
  const validate = recordValidators['authoring-transport'];
  return { record, problems: validate(record) ? [] : describeErrors(/** @type {any} */ (validate.errors)).slice(0, 25) };
}

async function main() {
  const args = process.argv.slice(2);
  const principalId = args[args.indexOf('--principal') + 1] ?? '';
  if (!args.includes('--cli-session') || !args.includes('--principal') || !PRINCIPAL.test(principalId)) {
    console.error('Usage: node scripts/records/authoring-transport.mjs --cli-session --principal <your SideFX principal id (a lower-case uuid)> --yes\n  It admits two OV3 runs through the user session the installed SideFX CLI holds (run `sfx-api login` first): a large request and an expanding request, each carried as the payload of the objective-pursuit request, then reads each run back. --yes states that this is intended.');
    return 2;
  }
  if (!args.includes('--yes')) {
    console.error('This admits two runs of OV3 on the established path (a large and an expanding request) and reads them back. Run it again with --yes to do that.');
    return 2;
  }
  const session = await openCliSession();
  if ('why' in session) {
    console.error(session.why);
    return 2;
  }
  const started = Date.now();
  const recordedAt = new Date().toISOString();
  const client = createSfxApiClient({ origin: session.endpoint, policy: sfxApiPolicy, logger: createLogger({ level: 'silent' }), fetch });
  console.log(`Authoring transport qualification against ${new URL(session.endpoint).host}: two OV3 runs are admitted through the installed CLI's session and read back.`);
  const result = await qualify({ client, token: session.token, principalId, log: (line) => console.log(line) });
  const { record, problems } = recordOf({ origin: session.endpoint, recordedAt, seconds: (Date.now() - started) / 1000, result });
  if (problems.length) {
    console.error(`The record violates ${recordSchemas['authoring-transport'].$id}, so it is not written:\n  ${problems.join('\n  ')}`);
    console.error(`Its content, for you to keep (counts, digests and verdicts only):\n${JSON.stringify(record)}`);
    return 1;
  }
  const file = recordFile(recordedAt.slice(0, 10));
  fs.writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
  console.log(`Recorded: ${path.relative(ROOT_DIR, file)}${result.qualified ? '' : ' (NOT qualified: transport qualification stays open)'}`);
  return result.qualified ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().then(
    (code) => process.exit(code),
    (err) => {
      console.error(err instanceof Error ? err.message : 'failed');
      process.exit(1);
    }
  );
}
