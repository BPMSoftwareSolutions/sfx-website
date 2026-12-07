// @ts-check
/**
 * The kept evidence a UI/UX contract is previewed with (data/experience.json preview): one kept run, read where the estate retains it with the
 * website's own reads (src/sfx-api readRunOutput, and the run's events) and the session the installed SideFX CLI keeps (`sfx login`). The
 * design's server reads it once when it starts and holds it in memory; nothing is written, and nothing but counts and sizes is printed. The
 * bearer is never printed. No run is admitted.
 *
 * What it answers, for the page's preview:
 *   - values: the kept value at each pointer the binds read, once each, by the run's own pointer (a bind says which pointer of the
 *     capability's output it stands for);
 *   - calls: every call the run made, with the capability, the operation that made it, its depth, its time and the end it reached, so a region
 *     gathers the sources a capability reached beneath it and each tile shows its time and its end;
 *   - kept: each call's outcome where the run's events keep it inline, at the cells the preview names, so a region's panel reads a source's
 *     own answer.
 * Without a session, or when a read fails, it answers why, and every value stays unread.
 *
 *   node designs/circuit-maintenance/scripts/evidence.mjs        read it once and print what it holds: counts and bytes, never a figure
 *   import { readEvidence } from './evidence.mjs';
 *   const ev = await readEvidence(preview);   // { read: { run, label, at, through } | null, because, values, calls, kept }
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, readJson } from './bundle.mjs';

const THROUGH = 'src/sfx-api readRunOutput and the run’s events, with the session of the installed SideFX CLI';
const imported = (/** @type {string} */ p) => import(pathToFileURL(path.join(ROOT, p)).href);

/** The value at a JSON pointer, or undefined. @param {any} doc @param {string} pointer */
const at = (doc, pointer) => pointer.split('/').slice(1).map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~')).reduce((/** @type {any} */ o, k) => (o == null ? undefined : Array.isArray(o) ? o[Number(k)] : o[k]), doc);

/** Nothing read, and why. @param {string} because */
export const none = (because) => ({ read: null, because: because.slice(0, 240), values: {}, calls: [], kept: [] });

/**
 * Read a preview's kept run. @param {any} preview data/experience.json preview
 * @returns {Promise<{ read: any, because: string | null, values: Record<string, any>, calls: any[], kept: any[] }>}
 */
export async function readEvidence(preview) {
  if (!preview?.run) return none('The design names no kept run to preview with.');
  const { sfxApiPolicy } = await imported('src/policy/sfx-api.js');
  const { createSfxApiClient } = await imported('src/sfx-api/client.js');
  const { createRunEvidence } = await imported('src/sfx-api/events.js');
  const { runCalls } = await imported('src/lib/run-calls.js');
  const { openCliSession } = await imported('scripts/records/cli-session.mjs');
  const session = await openCliSession();
  if ('why' in session) return none(String(session.why));
  const quiet = () => {};
  const logger = { info: quiet, warn: quiet, error: quiet, debug: quiet };
  const client = createSfxApiClient({ origin: session.endpoint, policy: sfxApiPolicy, logger, now: Date.now });
  /** @type {any} */
  let answer;
  try { answer = await client.call('readRunOutput', { answer: 'output', token: session.token, params: { runId: preview.run } }); }
  catch (error) { return none(`The run's output could not be read: ${/** @type {Error} */ (error).message}`); }
  const output = answer?.body?.output;
  if (!output || typeof output !== 'object') return none(`The run's output answered ${answer?.kind ?? answer?.status ?? 'nothing'}.`);
  /** @type {Record<string, any>} */
  const values = {};
  for (const b of preview.binds) { const v = at(output, b.kept); if (v !== undefined) values[b.kept] = v; }
  /** @type {any[]} */
  let calls = [], kept = [];
  try {
    const read = await createRunEvidence({ client, maxDecodedBytes: sfxApiPolicy.operations.readRunEvents.maxDecodedBytes, logger }).readEvents({ runId: preview.run, token: session.token });
    const events = read.events ?? [];
    const run = runCalls(events);
    const index = new Map(run.calls.map((/** @type {any} */ c, /** @type {number} */ i) => [c.cursor, i]));
    calls = run.calls.map((/** @type {any} */ c) => ({
      capability: c.capabilityId,
      by: String(c.operationId ?? '').split('.').slice(-1)[0] || null,
      parent: c.parent == null ? null : index.get(c.parent) ?? null,
      depth: c.depth,
      ms: c.returned ? Math.max(0, Date.parse(c.returned.at) - Date.parse(c.at)) : null,
      variant: c.returned?.outcomeVariant ?? c.returned?.disposition ?? null,
    }));
    const cells = new Set(preview.cells ?? []);
    run.calls.forEach((/** @type {any} */ c, /** @type {number} */ i) => {
      for (const e of events) {
        const p = e.payload;
        const cell = String(p?.cellId ?? '').split('.').slice(-1)[0];
        if (p?.rootExecutionId === c.rootExecutionId && cells.has(cell) && p.outcomeShape?.payload) kept.push({ call: i, capability: c.capabilityId, by: calls[i].by, cell, outcome: p.outcomeShape.payload });
      }
    });
  } catch { /* the run's events could not be read: the calls and the outcomes they keep stay unread */ }
  return { read: { run: preview.run, label: preview.label, at: new Date().toISOString(), through: THROUGH }, because: null, values, calls, kept };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const ev = await readEvidence(readJson('data/experience.json').preview);
  if (!ev.read) { console.log(`Nothing read: ${ev.because}`); process.exit(0); }
  console.log(`Read run ${ev.read.run}: ${Object.keys(ev.values).length} bound values (${JSON.stringify(ev.values).length} bytes), ${ev.calls.length} calls, ${ev.kept.length} kept outcomes (${JSON.stringify(ev.kept).length} bytes).`);
}
