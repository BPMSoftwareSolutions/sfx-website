// @ts-check
/**
 * One run of the estate's ask-model, as the signed-in person, through the installed sfx-api CLI (designs/sre-coach). The request goes in a file
 * under the system's temporary folder (the CLI takes @file; standard input does not work with it), removed after. The answer is the carrier the
 * estate retains: it is read and held to what data/coach.json says a carrier is (its type, its requestId, a disposition that says a model answered),
 * and what came of the run is one of five states: output, unavailable, timeout, failed, invalid.
 *
 * A run the CLI admitted is never asked again: when the CLI printed a run id and then failed or ran out of time, the run is read where the estate
 * keeps it (`sfx-api run <id> --json`) instead of being sent a second time.
 *
 *   import { askModel, readCarrier } from './estate.mjs';
 *   const r = await askModel({ request, wait: 240 });   // -> { run, text, provider, model, usage, seconds, disposition, state }
 *
 * SFX_API names the command (default sfx-api); the design's checks use a stand-in of it, never the estate.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { coach } from './evaluate.mjs';

/** @typedef {{ run: string, text: string, provider: string, model: string, usage: { inputTokens: number, outputTokens: number }, seconds: number, disposition: string, state: 'output' | 'unavailable' | 'timeout' | 'failed' | 'invalid' }} Asked */

const command = () => process.env.SFX_API || 'sfx-api';

/** Run the CLI once. @param {string[]} args @returns {Promise<{ code: number | null, out: string, err: string }>} */
function cli(args) {
  return new Promise((resolve) => {
    const child = spawn(command(), args);
    let out = '', err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', (e) => resolve({ code: null, out, err: err + String(e.message) }));
    child.on('close', (code) => resolve({ code, out, err }));
  });
}

/** The first object in a CLI answer that says it is the carrier (members may hold JSON text). @param {unknown} v @param {string} type @returns {any} */
function findCarrier(v, type) {
  const pointer = coach().model.evidence.carrierPointer;
  if (typeof v === 'string' && v.trimStart().startsWith('{')) { try { return findCarrier(JSON.parse(v), type); } catch { return null; } }
  if (!v || typeof v !== 'object') return null;
  if (at(v, pointer) === type) return v;
  for (const x of Object.values(v)) { const r = findCarrier(x, type); if (r) return r; }
  return null;
}

/** @param {any} o @param {string} pointer */
const at = (o, pointer) => pointer.split('/').filter(Boolean).reduce((x, k) => (x && typeof x === 'object' ? x[k] : undefined), o);

/**
 * What a CLI answer comes to: the carrier found in it, held to the carrier policy (its type, its requestId echo, its disposition), and the model's text.
 * @param {unknown} outcome the CLI's JSON @param {string} requestId @returns {{ state: Asked['state'], disposition: string, text: string, provider: string, model: string, usage: Asked['usage'], run: string }}
 */
export function readCarrier(outcome, requestId) {
  const e = coach().model.evidence;
  const carrier = findCarrier(outcome, e.carrier);
  const none = { disposition: '', text: '', provider: '', model: '', usage: { inputTokens: 0, outputTokens: 0 }, run: '' };
  if (!carrier) return { state: 'invalid', ...none };
  const disposition = String(at(carrier, e.dispositionPointer) ?? '');
  const usage = at(carrier, e.usagePointer) ?? {};
  const read = {
    disposition, provider: String(at(carrier, e.providerPointer) ?? ''), model: String(at(carrier, e.modelPointer) ?? ''),
    usage: { inputTokens: Number(usage.inputTokens ?? 0), outputTokens: Number(usage.outputTokens ?? 0) }, run: '',
  };
  if (at(carrier, e.requestPointer) !== requestId) return { state: 'invalid', text: '', ...read };
  if (e.unavailable.includes(disposition)) return { state: 'unavailable', text: '', ...read };
  // The model's text is the answer whenever there is any, as the app's conveyor reads it (src/server/workbench/learning-scene-conveyor.js
  // modelText): a disposition such as RESPONSE_FORMAT_NOT_SATISFIED still carries what the model wrote, and the harness's own findings say what
  // is wrong with it, back in the same conversation. Only no text at all, from a run that did not succeed, is a failure.
  const structured = at(carrier, e.valuePointer);
  const text = at(carrier, e.textPointer) ?? at(carrier, e.fallbackTextPointer) ?? (structured === undefined ? undefined : JSON.stringify(structured));
  if (typeof text === 'string' && text !== '') return { state: 'output', text, ...read };
  if (disposition !== e.success) return { state: 'failed', text: '', ...read };
  return { state: 'invalid', text: '', ...read };
}

/** The run id a CLI printed or answered. @param {string} err @param {string} out */
const runIdOf = (err, out) => (/Run ([0-9a-f-]{36})/.exec(err) ?? /"runId"\s*:\s*"([0-9a-f-]{36})"/.exec(out))?.[1] ?? '';

/**
 * One ask-model run.
 * @param {{ request: { requestId: string }, wait: number }} o the request (model-ask-request.v1) and the client's wait, in seconds
 * @returns {Promise<Asked>}
 */
export async function askModel({ request, wait }) {
  const m = coach().model;
  const started = Date.now();
  const tmp = path.join(os.tmpdir(), `sre-coach-${randomUUID()}.json`);
  fs.writeFileSync(tmp, JSON.stringify(request));
  /** @type {{ code: number | null, out: string, err: string }} */
  let r;
  try { r = await cli(['capability', 'observe', m.capability, '--namespace', m.namespace, '--input', `@${tmp}`, '--input-type', 'json', '--json', '--timeout', String(wait)]); } finally { fs.rmSync(tmp, { force: true }); }
  const run = runIdOf(r.err, r.out);
  /** @type {any} */
  let outcome = null;
  try { outcome = JSON.parse(r.out); } catch { /* no JSON: the run did not answer */ }
  let read = outcome ? readCarrier(outcome, request.requestId) : null;
  // A run the CLI admitted and did not answer is read where the estate keeps it, never sent again.
  if ((!read || read.state === 'invalid') && run) {
    const again = await cli(['run', run, '--json']);
    try { read = readCarrier(JSON.parse(again.out), request.requestId); } catch { /* still no answer */ }
  }
  const seconds = Math.round((Date.now() - started) / 100) / 10;
  if (read && read.state !== 'invalid') return { ...read, run, seconds };
  // No usable answer. A CLI that failed after printing a run id was admitted and has not answered: that is a timeout, whatever it said; one that failed
  // before any run is a failure; one that finished and gave no carrier we can use is an invalid answer.
  const timedOut = /time(d)? ?out/i.test(r.err) || /deadline/i.test(r.err) || (run !== '' && r.code !== 0);
  return { run, text: '', provider: '', model: '', usage: { inputTokens: 0, outputTokens: 0 }, seconds, disposition: read?.disposition ?? '', state: r.code === 0 ? 'invalid' : timedOut ? 'timeout' : 'failed' };
}

/** The estate the CLI is signed in to, its host only. @returns {Promise<string>} */
export async function estateHost() {
  const r = await cli(['whoami', '--json']);
  try { return new URL(String(JSON.parse(r.out).endpoint)).host; } catch { return 'unknown'; }
}
