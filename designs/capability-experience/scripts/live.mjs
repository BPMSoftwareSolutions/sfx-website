// @ts-check
/**
 * The values a run's stage shows (contracts/live.draft.schema.json), read where the estate retains them: the run's own output, read once with the
 * website's own reads (src/sfx-api readRunOutput) and the session the installed SideFX CLI keeps (`sfx login`), and the value at each pointer the
 * stage names (data/stages/<run>.json pointers), by the pointer's id: words or a number, or, where the pointer names a document the output
 * carries, the part its selection picks (or all of it, for a document read whole), set as blocks by document.mjs. The design's server holds what this answers in memory (data/layer.json live)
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

const imported = (/** @type {string} */ p) => import(pathToFileURL(path.join(ROOT, p)).href);
const THROUGH = 'src/sfx-api readRunOutput, with the session of the installed SideFX CLI';

/** The value at a JSON pointer, or undefined. @param {any} doc @param {string} pointer */
const at = (doc, pointer) => pointer.split('/').slice(1).map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~')).reduce((/** @type {any} */ o, k) => (o == null ? undefined : Array.isArray(o) ? o[Number(k)] : o[k]), doc);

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
  for (const [id, ref] of Object.entries(/** @type {Record<string, any>} */ (stage.pointers))) {
    const v = at(output, ref.pointer);
    if (ref.from || ref.whole) {
      const picked = typeof v !== 'string' ? null : ref.whole ? whole(v) : select(v, ref.from);
      if (picked != null) values[id] = picked;
    } else if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') values[id] = v;
  }
  return { read: { run: stage.run, at: new Date().toISOString(), through: THROUGH }, because: null, values };
}

/**
 * The example the layer's check draws (data/layer.json live example): the stage's own labels as its values, so every state a read draws is held to
 * the checks; a part of a document stands as a heading, a paragraph in every mark, a list item and a table. Never served; nothing in it is read.
 * @param {string} file
 */
export function example(file) {
  const M = load(), stage = M.stages.get(path.basename(file, '.json'));
  if (!stage?.run) return null;
  /** @type {Record<string, any>} */
  const values = {};
  for (const v of stage.values) {
    const t = v.label;
    values[v.id] = !v.rich ? t : { blocks: [
      { h: [{ t }], level: 1 }, { h: [{ t }], level: 2 }, { h: [{ t }], level: 3 },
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
