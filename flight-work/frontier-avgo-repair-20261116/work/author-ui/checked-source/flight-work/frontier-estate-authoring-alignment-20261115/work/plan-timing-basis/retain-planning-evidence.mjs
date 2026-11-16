// Plan timing basis (planning stage): retain this planning measurement as run evidence in sfx-identity-database
// through the existing capabilities (plan section 6): register-run-evidence -> append-run-trace-chunks (one Brotli
// chunk of a UTF-8 JSON event array, base64, SHA-256 of the compressed bytes, cursors from 1) ->
// complete-run-evidence -> read-run-evidence (verify). No recording exists at the plan-only stage, so nothing is
// attached; the retained plan cites this run by identity. It is planning evidence, never flight execution.
//   node retain-planning-evidence.mjs <evidence.json>     evidence.json = {title, sessionId, startedAt, events:[...], output:{...}}
import crypto from 'node:crypto';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';

const PRINCIPAL = '565de6d4-ebcd-408b-9359-04d21dc62183';
const FLIGHT = 'frontier-estate-authoring-alignment-20261115';
const WRITER = 'frontier';

/** @param {string} cap @param {unknown} input @param {string[]} ok */
async function must(cap, input, ok) {
  const r = await observe(cap, input);
  if (r.exitCode !== 0 || !ok.includes(r.output?.status)) throw new Error(`${cap} failed (run ${r.runId}, exit ${r.exitCode}, status ${r.output?.status}): ${r.error || r.text.slice(0, 400)}`);
  return r;
}

const e = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const runId = `local-${crypto.randomUUID()}`;
const reg = await must('register-run-evidence', { runId, principalId: PRINCIPAL, sessionId: e.sessionId, capabilityId: FLIGHT, namespaceId: 'frontier:local-work', writerId: WRITER }, ['REGISTERED']);
const events = e.events.map((ev, i) => ({ cursor: i + 1, flight: FLIGHT, stage: 'plan-only', stepId: 'plan-timing-basis', ...ev }));
const bytes = zlib.brotliCompressSync(Buffer.from(JSON.stringify(events), 'utf8'));
const chunk = { firstCursor: 1, lastCursor: events.length, recordCount: events.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), content: bytes.toString('base64') };
const app = await must('append-run-trace-chunks', { runId, writerId: WRITER, chunks: [chunk] }, ['STORED']);
const runJson = JSON.stringify({ runId, kind: 'frontier:local-work', stage: 'plan-only', stepId: 'plan-timing-basis', title: e.title, state: 'completed', startedAt: e.startedAt, endedAt: new Date().toISOString(), eventCount: events.length, executor: 'frontier', model: 'claude-fable-5-2', tool: 'claude-code' });
const done = await must('complete-run-evidence', { runId, writerId: WRITER, runJson, outputJson: JSON.stringify(e.output), latestCursor: events.length }, ['STORED']);
const read = await must('read-run-evidence', { principalId: PRINCIPAL, runId }, ['READ']);
const verified = read.output.captureStatus === 'complete' && read.output.traceComplete === true && read.output.latestCursor === events.length;
console.log(JSON.stringify({ runId, verified, materialDigest: done.output.materialDigest, captureStatus: read.output.captureStatus, latestCursor: read.output.latestCursor, evidenceRuns: { register: reg.runId, append: app.runId, complete: done.runId, read: read.runId } }));
if (!verified) process.exitCode = 1;
