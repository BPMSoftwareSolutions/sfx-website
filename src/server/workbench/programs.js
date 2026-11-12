// @ts-check
/**
 * Programs (docs/gcp-integration-plan.md GD7, section 6.10; pure): a declared program's board, with each unit's,
 * demonstration's and question's state derived from the viewer's own conversations that were started for its
 * units (conversation `unit`), never typed (GD7). No store, no API, no request.
 *
 *   a unit         its conversation's latest turn phase (not-started without one); owner when the owner does it
 *                  outside the workbench
 *   a demonstration  done when every unit completed or is the owner's; in progress once any started
 *   a question     answered when a unit it names has a completed conversation
 *
 * FOUNDATION: a working first version; agent C owns and refines it.
 */
import { latestOf } from './service.js';

/** @typedef {import('../../content/workbench.js').WorkbenchProgram} WorkbenchProgram */

/** @param {number} d @param {number} u */
export const unitKey = (d, u) => `${d}.${u}`;

/**
 * The newest conversation of the viewer's started for each unit of `program`, by unit key.
 * @param {WorkbenchProgram} program @param {any[]} docs
 * @returns {Map<string, any>}
 */
function conversationsByUnit(program, docs) {
  /** @type {Map<string, any>} */
  const out = new Map();
  for (const doc of docs) {
    if (!doc.unit || doc.unit.programId !== program.id || doc.archived) continue;
    const key = unitKey(doc.unit.demonstration, doc.unit.unit);
    const seen = out.get(key);
    if (!seen || seen.updatedAt < doc.updatedAt) out.set(key, doc);
  }
  return out;
}

/**
 * A program's board (contracts/workbench/view.schema.json program).
 * @param {WorkbenchProgram} program @param {any[]} docs the viewer's conversations
 * @returns {Record<string, any>}
 */
export function boardOf(program, docs) {
  const byUnit = conversationsByUnit(program, docs);
  /** @type {Map<string, string>} */
  const states = new Map();
  /** @type {string | undefined} */
  let next;
  const demonstrations = program.demonstrations.map((d) => {
    const units = d.units.map((u) => {
      const key = unitKey(d.number, u.number);
      const doc = byUnit.get(key);
      const state = u.owner ? 'owner' : doc ? latestOf(doc).phase : 'not-started';
      states.set(key, state);
      if (!next && state === 'not-started') next = key;
      return {
        key,
        number: u.number,
        title: u.title,
        request: u.request,
        ...(u.detail ? { detail: u.detail } : {}),
        ...(u.owner ? { owner: true } : {}),
        state,
        ...(doc ? { conversationId: doc.conversationId } : {}),
      };
    });
    const done = units.every((u) => u.state === 'completed' || u.state === 'owner');
    const started = units.some((u) => u.state !== 'not-started' && u.state !== 'owner');
    return { number: d.number, title: d.title, ...(d.detail ? { detail: d.detail } : {}), state: done && units.length ? 'done' : started ? 'in-progress' : 'not-started', depths: d.depths ?? [], units };
  });
  return {
    id: program.id,
    title: program.title,
    source: program.source,
    doneWhen: program.doneWhen,
    questions: program.questions.map((q) => ({ id: q.id, text: q.text, state: q.answeredBy.some((k) => states.get(k) === 'completed') ? 'answered' : 'open', answeredBy: q.answeredBy })),
    demonstrations,
    inputs: program.inputs,
    ...(next ? { next } : {}),
  };
}

/**
 * A program's After the MVP tab (view after).
 * @param {WorkbenchProgram} program
 */
export function afterOf(program) {
  return { id: program.id, title: program.title, source: program.source, ...program.after };
}

/**
 * The unit a key names in `program`, with its demonstration, or null.
 * @param {WorkbenchProgram} program @param {string} key
 */
export function unitOf(program, key) {
  const [d, u] = key.split('.').map(Number);
  const demonstration = program.demonstrations.find((x) => x.number === d);
  const unit = demonstration?.units.find((x) => x.number === u);
  return demonstration && unit && !unit.owner ? { demonstration: d, unit: u, request: unit.request } : null;
}
