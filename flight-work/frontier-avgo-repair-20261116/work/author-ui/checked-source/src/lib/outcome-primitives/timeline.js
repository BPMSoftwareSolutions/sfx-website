// @ts-check
/**
 * The timeline primitive's resolver (contracts/workbench/primitives/timeline.schema.json; docs/incident-operations-plan.md
 * 6.8): an incident's history, a response's acts, a run's turns. One entry per object of the bound array, in the record's
 * order, each read through the same bindings as a table's cells: a time, an actor, a kind, a line and its evidence.
 *
 *   group  RI13: consecutive entries that read the same in everything but their time are one row, with how many and
 *          when the last was. Every entry is still read, so each is accounted for (V5) and a mismatch in any is named.
 *   day    when every time falls on one UTC day, that day is said once and each entry shows its time only.
 *
 * Interface (src/lib/outcome-view.js calls it from resolveView with the view's own helpers):
 *   resolveTimeline(block, display, ctx) -> the display model (workbench/primitives/timeline#/$defs/model)
 *   ctx.rowsOf(binding)           the bound array as accounted rows {row, path}, or {absence} when it is not an array of objects
 *   ctx.read(binding, row, path)  one binding read relative to a row: a display value (absent when it fails)
 *   ctx.bounds                    policy/workbench outcomes (maxTableRows bounds the rows shown)
 */

/** @typedef {import('../outcome-view.js').PrimitiveContext} PrimitiveContext */
/** @typedef {import('../outcome-display.js').DisplayValue} DisplayValue */
/** @typedef {{at?: DisplayValue, actor?: DisplayValue, kind?: DisplayValue, line: DisplayValue, evidence?: DisplayValue, count?: number, lastAt?: DisplayValue}} Entry */

const dayFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
const clockFormat = new Intl.DateTimeFormat('en-US', { timeStyle: 'medium', timeZone: 'UTC' });

/** A date-time display value that carries a time of day (not a date alone). @param {DisplayValue | undefined} v */
const timeOfDay = (v) => v?.kind === 'date-time' && typeof v.detail === 'string' && v.detail.length > 10;

/** @param {DisplayValue} v @returns {DisplayValue} */
const clockOnly = (v) => ({ ...v, text: `${clockFormat.format(new Date(/** @type {string} */ (v.detail)))} UTC` });

/** @param {Record<string, any>} block @param {import('../outcome-view.js').Block} display @param {PrimitiveContext} ctx */
export function resolveTimeline(block, display, { rowsOf, read, bounds }) {
  const shell = { ...display, ...(block.empty ? { empty: block.empty } : {}) };
  const got = rowsOf(block.entries);
  if ('absence' in got) return { ...shell, entries: [], total: 0, remaining: 0, absence: got.absence };
  /** @type {Entry[]} */
  const rows = [];
  let previous = '';
  for (const { row, path } of got.rows) {
    /** @type {Entry} */
    const entry = {
      ...(block.at ? { at: read(block.at, row, path) } : {}),
      ...(block.actor ? { actor: read(block.actor, row, path) } : {}),
      ...(block.kind ? { kind: read(block.kind, row, path) } : {}),
      line: read(block.line, row, path),
      ...(block.evidence ? { evidence: read(block.evidence, row, path) } : {}),
    };
    // Everything an entry shows but its time: two entries alike in all of it are a repeat (RI13).
    const same = JSON.stringify([entry.actor, entry.kind, entry.line, entry.evidence]);
    const last = rows[rows.length - 1];
    if (block.group && last && same === previous) {
      last.count = (last.count ?? 1) + 1;
      if (entry.at) last.lastAt = entry.at;
    } else {
      rows.push(entry);
    }
    previous = same;
  }
  const times = rows.flatMap((e) => [e.at, e.lastAt]).filter(Boolean);
  const days = new Set(times.map((v) => (timeOfDay(v) ? /** @type {string} */ (v?.detail).slice(0, 10) : '')));
  const oneDay = times.length > 0 && days.size === 1 && !days.has('');
  const entries = oneDay ? rows.map((e) => ({ ...e, ...(e.at ? { at: clockOnly(e.at) } : {}), ...(e.lastAt ? { lastAt: clockOnly(e.lastAt) } : {}) })) : rows;
  const shown = entries.slice(0, bounds.maxTableRows);
  return {
    ...shell,
    ...(oneDay ? { day: dayFormat.format(new Date(`${[...days][0]}T00:00:00Z`)) } : {}),
    entries: shown,
    total: got.rows.length,
    remaining: entries.length - shown.length,
  };
}
