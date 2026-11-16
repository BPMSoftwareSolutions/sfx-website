// Flight frontier-compose-promotion-20261115: one admitted estate call through the installed sfx-api client
// (the same client and profile the sfx-api command wrapper uses), JSON built in memory, a fresh idempotency key.
// Library: observe(capabilityId, input) -> {runId, key, exitCode, output, text}. Command line:
//   node estate.mjs <capabilityId> '<json>' [outFile]      (outFile: a working input, removed once retained)
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CLIENT_DIR = path.join(os.homedir(), 'AppData', 'Local', 'sfx', 'api-client');
const CLIENT = path.join(CLIENT_DIR, '2d41ff928c0c3bcca3e41d6f7d8526e6bb3fb9c7582b885fd1b520a6c29d190a', 'sfx-api.mjs');
const CONFIG = process.env.SFX_API_CONFIG || path.join(CLIENT_DIR, 'config.json');

/** One CLI call; a call that outlives its timeout by 30 s is ended and answers nothing (exit null). @param {string[]} argv @param {string | null} stdin */
function client(argv, stdin) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [CLIENT, '--argv-stdin'], { env: { ...process.env, SFX_API_CONFIG: CONFIG, SFX_API_ARGV_B64: '' } });
    const seconds = Number(argv[argv.indexOf('--timeout') + 1]) || 600;
    const limit = setTimeout(() => child.kill(), (seconds + 30) * 1000);
    child.on('close', () => clearTimeout(limit));
    let out = '', err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('close', (code) => resolve({ code, out, err }));
    child.stdin.end(JSON.stringify({ argv, stdin }));
  });
}

/** @param {string} capabilityId @param {unknown} input @param {{timeout?: number, key?: string}} [opts] */
export async function observe(capabilityId, input, opts = {}) {
  const key = opts.key ?? randomUUID();
  const text = typeof input === 'string' ? input : JSON.stringify(input);
  const r = await client(['capability', 'observe', capabilityId, '--namespace', 'sidefx:capabilities', '--input', '-', '--input-type', 'json', '--json', '--timeout', String(opts.timeout ?? 600), '--idempotency-key', key], text);
  const runId = /Run ([0-9a-f-]{36})/.exec(r.err)?.[1] ?? null;
  let output = null;
  try { output = JSON.parse(r.out); } catch { /* not JSON: kept as text */ }
  return { capabilityId, runId, key, exitCode: r.code, output, text: r.out, error: r.err.replace(/\[sfx-api\] Run [0-9a-f-]{36}\s*/g, '').trim() };
}

/** The failing cells' messages of a finished run, from its retained events. @param {string} runId */
export async function failureOf(runId) {
  const r = await client(['run', runId, '--events', '--timeout', '120'], null);
  try {
    const j = JSON.parse(r.out);
    return j.events
      .filter((e) => e.kind === 'observation' && e.payload?.disposition === 'failed' && e.payload?.outcomeShape?.payload)
      .map((e) => `${e.payload.semanticAddress}: ${JSON.stringify(e.payload.outcomeShape.payload)}`);
  } catch {
    return [r.err.trim()];
  }
}

/** A finished run's retained events (sfx-api-run-evidence.v1 envelope), or null. @param {string} runId */
export async function eventsOf(runId) {
  const r = await client(['run', runId, '--events', '--timeout', '300'], null);
  try { return JSON.parse(r.out); } catch { return null; }
}

/** The retained output of a run by id. @param {string} runId */
export async function runOutput(runId, opts = {}) {
  const r = await client(['run', runId, '--json', '--timeout', String(opts.timeout ?? 120)], null);
  let output = null;
  try { output = JSON.parse(r.out); } catch { /* not JSON */ }
  return { runId, exitCode: r.code, output, text: r.out, error: r.err.trim() };
}

/** The client's authenticated session ({sessionId, principalId, expiresAt}), or null when it has none. */
export async function session() {
  const r = await client(['whoami', '--json'], null);
  try { const s = JSON.parse(r.out); return r.code === 0 && s.disposition === 'AUTHENTICATED' ? s : null; } catch { return null; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) {
  const [cap, json, outFile] = process.argv.slice(2);
  const input = json.startsWith('@') ? fs.readFileSync(json.slice(1), 'utf8') : json;
  const r = await observe(cap, input);
  console.error(`[estate] ${cap} run=${r.runId} key=${r.key} exit=${r.exitCode}${r.error ? ' error=' + r.error : ''}`);
  if (outFile) fs.writeFileSync(outFile, r.text);
  else process.stdout.write(r.text);
  process.exitCode = r.exitCode ?? 1;
}
