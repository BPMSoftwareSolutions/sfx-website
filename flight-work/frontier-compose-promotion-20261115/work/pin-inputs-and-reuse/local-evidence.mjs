// Flight frontier-compose-promotion-20261115: retain one group of local work as run evidence in sfx-identity-database
// through the existing capabilities (plan section 5): register-run-evidence -> append-run-trace-chunks (Brotli JSON
// event arrays, base64, SHA-256 of the compressed bytes, contiguous cursors from 1, chunks under 1 MiB) ->
// complete-run-evidence -> attach-run-to-recording -> read-run-evidence (verify). Also attaches the flight's API runs.
//   node local-evidence.mjs <evidence.json>   where evidence.json = {stepId, title, events:[...], output:{...}, attachRuns:[...]}
import crypto from 'node:crypto';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { observe, session } from './estate.mjs';

// The evidence session is the client's current one, read when the work is retained: a session named here expires
// (EVIDENCE_SESSION_REQUIRED, flight frontier-compose-orchestration-f1-20261115 revision 1).
export const FLIGHT = Object.freeze({
  principalId: '565de6d4-ebcd-408b-9359-04d21dc62183',
  flightRecordingId: '640e2446-c193-448f-b004-6cea208d977e',
  agentId: 'frontier-compose-promotion-20261115',
  writerId: 'frontier',
  planRevision: 10,
  planDigest: '6e645b0a340d89c1ddabae96390fb7834f467528b3ebe41630522bfa6eab195f',
});
const CHUNK_MAX = 900 * 1024;

/** @param {string} cap @param {unknown} input */
async function must(cap, input, ok) {
  const r = await observe(cap, input);
  const status = r.output?.status;
  if (r.exitCode !== 0 || !ok.includes(status)) throw new Error(`${cap} failed (run ${r.runId}, exit ${r.exitCode}, status ${status}): ${r.error || r.text.slice(0, 400)}`);
  return r;
}

/** Brotli chunks of whole events, each under the compressed limit. @param {unknown[]} events */
function chunksOf(events) {
  const chunks = [];
  let start = 0;
  while (start < events.length) {
    let end = events.length;
    let bytes;
    for (;;) {
      bytes = zlib.brotliCompressSync(Buffer.from(JSON.stringify(events.slice(start, end)), 'utf8'));
      if (bytes.length <= CHUNK_MAX || end - start === 1) break;
      end = start + Math.max(1, Math.floor((end - start) / 2));
    }
    chunks.push({ firstCursor: start + 1, lastCursor: end, recordCount: end - start, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), content: bytes.toString('base64') });
    start = end;
  }
  return chunks;
}

/**
 * @param {{stepId: string, title: string, events: any[], output: any, state?: 'completed'|'failed', attachRuns?: string[], startedAt?: string, endedAt?: string}} e
 */
export async function retainLocalWork(e) {
  // The flight this work belongs to (its agent, recording and plan pin); the promotion flight's when none is named.
  const current = await session();
  if (!current) throw new Error('no authenticated sfx-api session: run sfx login');
  const F = { ...FLIGHT, sessionId: current.sessionId, ...(e.flight ?? {}) };
  const runId = `local-${crypto.randomUUID()}`;
  const ledger = [];
  const reg = await must('register-run-evidence', { runId, principalId: F.principalId, sessionId: F.sessionId, capabilityId: F.agentId, namespaceId: 'frontier:local-work', writerId: F.writerId }, ['REGISTERED']);
  ledger.push(reg.runId);
  const events = e.events.map((ev, i) => ({ cursor: i + 1, flight: F.agentId, planRevision: F.planRevision, planDigest: F.planDigest, stepId: e.stepId, ...ev }));
  const chunks = chunksOf(events);
  const app = await must('append-run-trace-chunks', { runId, writerId: F.writerId, chunks }, ['STORED']);
  ledger.push(app.runId);
  const runJson = JSON.stringify({ runId, kind: 'frontier:local-work', stepId: e.stepId, title: e.title, state: e.state ?? 'completed', startedAt: e.startedAt ?? events[0]?.at, endedAt: e.endedAt ?? new Date().toISOString(), eventCount: events.length, executor: 'frontier', model: 'claude-opus-5-5', tool: 'claude-code' });
  const done = await must('complete-run-evidence', { runId, writerId: F.writerId, runJson, outputJson: JSON.stringify(e.output), latestCursor: events.length }, ['STORED']);
  ledger.push(done.runId);
  // Attach calls are independent: eight at a time instead of one after another. Every run is tried: a refusal (a run
  // another recording already holds answers FLIGHT_RECORDING_RUN_CONFLICT) is reported with its code and the rest still
  // attach (F1 compose orchestrations revision 2's close stopped at the first one).
  const ids = [...new Set([runId, ...(e.attachRuns ?? []), ...ledger])];
  const attached = [];
  const refused = [];
  for (let i = 0; i < ids.length; i += 8) {
    const answers = await Promise.all(ids.slice(i, i + 8).map(async (id) => ({ id, r: await observe('attach-run-to-recording', { principalId: F.principalId, runId: id, flightRecordingId: F.flightRecordingId }) })));
    for (const { id, r } of answers) {
      if (r.exitCode === 0 && r.output?.status === 'ATTACHED') attached.push({ runId: id, attachRun: r.runId });
      else refused.push({ runId: id, attachRun: r.runId, status: r.output?.status ?? null, code: r.output?.detail?.message ?? r.output?.code ?? (r.error || null) });
    }
  }
  const read = await must('read-run-evidence', { principalId: F.principalId, runId }, ['READ']);
  const verified = read.output.captureStatus === 'complete' && read.output.traceComplete === true && read.output.latestCursor === events.length;
  return { runId, verified, materialDigest: done.output.materialDigest, captureStatus: read.output.captureStatus, latestCursor: read.output.latestCursor, attached: attached.length, refused, evidenceRuns: { register: reg.runId, append: app.runId, complete: done.runId, read: read.runId } };
}

if (process.argv[1] && new URL(import.meta.url).pathname.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop()) && process.argv[2]) {
  const e = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const r = await retainLocalWork(e);
  console.log(JSON.stringify(r));
  if (!r.verified) process.exitCode = 1;
}
