// @ts-check
/**
 * The values a run's stage shows (contracts/live.draft.schema.json), read where the estate retains them: the run's own output, read once with the
 * website's own reads (src/sfx-api readRunOutput) and the session the installed SideFX CLI keeps (`sfx login`), and the value at each pointer the
 * stage names (data/stages/<run>.json pointers), by the pointer's id: words or a number, or, where the pointer names a document the output
 * carries, the part its selection picks (or all of it, for a document read whole), set as blocks by document.mjs; for a chart, the figures it names
 * (each a value or a document's cell, or the rows of a document's table) laid out by chart.mjs, and the figures as a table. A value a region's
 * panel reads from an execution's kept outcome (a source's own response) is read from the run's events (src/sfx-api readRunEvents, once, and only
 * when a panel asks), where the events keep that outcome inline; the kept timeline names which execution it is. The design's server holds what this answers in memory (data/layer.json live)
 * while it runs; nothing is written, logged or printed but the count of values read. The bearer is never printed. No run is admitted.
 *
 *   import { hold, readLive } from './live.mjs';
 *   const doc = await hold(file);        // the live read data/layer.json names by file: its run's stage, read (the layer's server calls it once)
 *   const doc = await readLive(stage);   // { read: { run, at, through } | null, because: string | null, values: { v1: …, … } }
 *   const doc = example(file);           // what the check draws the pages with beside the absent read: every value the stage names, in its own
 *                                        // labels, a document part as one of every block and mark; nothing of a run, nothing read
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, load } from './model.mjs';
import { select, whole } from './document.mjs';
import { draw, example as chartExample } from './chart.mjs';

const imported = (/** @type {string} */ p) => import(pathToFileURL(path.join(ROOT, p)).href);
const THROUGH = 'src/sfx-api readRunOutput, with the session of the installed SideFX CLI';

/** The value at a JSON pointer, or undefined. @param {any} doc @param {string} pointer */
const at = (doc, pointer) => pointer.split('/').slice(1).map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~')).reduce((/** @type {any} */ o, k) => (o == null ? undefined : Array.isArray(o) ? o[Number(k)] : o[k]), doc);

/** The plain words of runs. @param {{ t: string }[]} runs */
const plain = (runs) => runs.map((r) => r.t).join('').trim();

/**
 * A chart from the run's output: each item's figure (a value, or a document's cell), or the first table of the part of a document selected, laid out
 * by chart.mjs to the width its panel gives it; null when the output has none of it. @param {any} output @param {any} ref @param {any} K
 */
function chartOf(output, ref, K) {
  const C = ref.chart, ctx = { policy: K.stage.chart, words: K.words, label: C.label, w: C.w };
  if (C.items) {
    const items = C.items.map((/** @type {any} */ it) => {
      const v = at(output, it.pointer);
      const text = it.from ? (typeof v === 'string' ? select(v, it.from) : null) : typeof v === 'string' || typeof v === 'number' ? String(v) : null;
      return { label: it.label, text: typeof text === 'string' ? text : null, ...(it.step ? { step: it.step } : {}), ...(it.role ? { role: it.role } : {}) };
    });
    return items.some((/** @type {any} */ x) => x.text != null) ? draw(C, items, ctx) : null;
  }
  // The figures are the first table of the part selected; under the chart stands that part as the document writes it (its table, and its notes),
  // or its figures as a table, as the vocabulary says of the chart.
  const v = at(output, ref.pointer), picked = typeof v === 'string' ? select(v, ref.from) : null;
  const t = picked?.blocks?.find((/** @type {any} */ b) => 'table' in b)?.table;
  const under = K.charts.find((/** @type {any} */ c) => c.id === C.form)?.under;
  return t ? draw(C, { head: t.head.map((/** @type {any} */ c) => plain(c.runs)), rows: t.rows.map((/** @type {any} */ r) => r.cells.map((/** @type {any} */ c) => plain(c.runs))) }, ctx, under === 'part' ? picked.blocks : undefined) : null;
}

/**
 * The kept outcomes the stage's pointers name, each read where the run's events keep it inline: the first execution of the capability that the
 * operation by invoked (the kept timeline names them), its operation cell's outcome. A map from the pointer's kept to the outcome, or a reason.
 * @param {any} stage @param {any} client @param {any} session @param {any} logger
 */
async function keptOutcomes(stage, client, session, logger) {
  /** @type {Map<string, any>} */
  const out = new Map();
  const wants = Object.values(/** @type {Record<string, any>} */ (stage.pointers)).filter((r) => r.kept);
  if (!wants.length) return out;
  const { sfxApiPolicy } = await imported('src/policy/sfx-api.js');
  const { createRunEvidence } = await imported('src/sfx-api/events.js');
  const { runCalls } = await imported('src/lib/run-calls.js');
  const read = await createRunEvidence({ client, maxDecodedBytes: sfxApiPolicy.operations.readRunEvents.maxDecodedBytes, logger }).readEvents({ runId: stage.run, token: session.token });
  const run = runCalls(read.events ?? []), T = load().timelines.get(stage.id);
  for (const { kept } of wants) {
    const key = JSON.stringify(kept);
    if (out.has(key)) continue;
    const x = T?.executions.find((/** @type {any} */ e) => e.capability === kept.capability && (kept.by == null || e.by === kept.by));
    const root = run.executions.find((/** @type {any} */ e) => e.key === x?.key)?.rootExecutionId;
    const cell = (read.events ?? []).find((/** @type {any} */ e) => root && e.payload?.rootExecutionId === root && String(e.payload?.cellId ?? '').endsWith(`.${kept.cell}`) && e.payload?.outcomeShape?.payload);
    out.set(key, cell?.payload.outcomeShape.payload ?? null);
  }
  return out;
}

/** @param {any} stage a run's stage (kind run) @returns {Promise<{ read: { run: string, at: string, through: string } | null, because: string | null, values: Record<string, any> }>} */
export async function readLive(stage) {
  const none = (/** @type {string} */ because) => ({ read: null, because, values: {} });
  if (!stage?.run || !stage.pointers) return none('The stage names no run to read.');
  const { sfxApiPolicy } = await imported('src/policy/sfx-api.js');
  const { createSfxApiClient } = await imported('src/sfx-api/client.js');
  const { openCliSession } = await imported('scripts/records/cli-session.mjs');
  const session = await openCliSession();
  if ('why' in session) return none(String(session.why).slice(0, 240));
  const quiet = () => {};
  const logger = { info: quiet, warn: quiet, error: quiet, debug: quiet };
  const client = createSfxApiClient({ origin: session.endpoint, policy: sfxApiPolicy, logger, now: Date.now });
  /** @type {any} */
  let answer;
  try { answer = await client.call('readRunOutput', { answer: 'output', token: session.token, params: { runId: stage.run } }); }
  catch (error) { return none(`The run's output could not be read: ${/** @type {Error} */ (error).message}`.slice(0, 240)); }
  const output = answer?.body?.output;
  if (!output || typeof output !== 'object') return none(`The run's output answered ${answer?.kind ?? answer?.status ?? 'nothing'}.`.slice(0, 240));
  /** @type {Record<string, any>} */
  const values = {};
  const K = load().kinds;
  /** @type {Map<string, any>} */
  let kept = new Map();
  try { kept = await keptOutcomes(stage, client, session, logger); } catch { /* the run's events could not be read: what they keep is not shown */ }
  for (const [id, ref] of Object.entries(/** @type {Record<string, any>} */ (stage.pointers))) {
    // Where the value is read: an execution's kept outcome, or the run's own output.
    const doc = ref.kept ? kept.get(JSON.stringify(ref.kept)) : output;
    if (doc == null) continue;
    if (ref.chart) { const drawn = chartOf(doc, ref, K); if (drawn) values[id] = drawn; continue; }
    const v = at(doc, ref.pointer);
    if (ref.from || ref.whole) {
      const picked = typeof v !== 'string' ? null : ref.whole ? whole(v) : select(v, ref.from);
      if (picked != null) values[id] = picked;
    } else if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') values[id] = v;
  }
  return { read: { run: stage.run, at: new Date().toISOString(), through: THROUGH }, because: null, values };
}

/**
 * The example the layer's check draws (data/layer.json live example): the stage's own labels as its values, so every state a read draws is held to
 * the checks; a part of a document stands as a heading, a paragraph in every mark, a list item and a table, and a chart as its form laid out from
 * made-up figures that draw every mark it has. Never served; nothing in it is read.
 * @param {string} file
 */
export function example(file) {
  const M = load(), stage = M.stages.get(path.basename(file, '.json'));
  if (!stage?.run) return null;
  /** @type {Record<string, any>} */
  const values = {};
  for (const v of stage.values) {
    const t = v.label, C = stage.pointers[v.id]?.chart;
    if (C) { values[v.id] = chartExample(C, { policy: M.kinds.stage.chart, words: M.kinds.words, label: C.label, w: C.w, tones: M.kinds.statuses.map((/** @type {any} */ x) => x.id) }); continue; }
    values[v.id] = !v.rich ? t : { blocks: [
      { h: [{ t }], level: 1 }, { h: [{ t }], level: 2 }, { h: [{ t }], level: 3 }, { h: [{ t }], level: 4 },
      { p: [{ t }, { t, m: 'b' }, { t, m: 'i' }, { t, m: 'bi' }, { t, m: 'c' }] },
      { li: [{ t }] },
      { table: { head: [{ runs: [{ t }] }], rows: [{ cells: [{ runs: [{ t }] }] }] } },
    ] };
  }
  const T = M.timelines.get(stage.id);
  return { read: { run: stage.run, at: T?.read?.at ?? '2026-01-01T00:00:00.000Z', through: THROUGH }, because: null, values };
}

/** The live read the layer names by file (designs/capability-experience/live/<run>.json): the stage of that run, read. @param {string} file */
export const hold = (file) => readLive(load().stages.get(path.basename(file, '.json')));
