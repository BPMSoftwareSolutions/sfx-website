// @ts-check
/**
 * Programs (docs/gcp-integration-plan.md GD7, section 6.10; Ring 0, pure): a declared program's board, with each
 * unit's, demonstration's and question's state derived from the viewer's own conversations started for its units
 * (the conversation's `unit`, journey unitRef), never typed (GD7). No store, no API, no request.
 *
 *   a unit           its newest conversation's latest turn phase, or not-started without one. A unit the plan has
 *                    the owner do outside the workbench is owner: the workbench can't see it, so it derives nothing
 *                    for it and offers no composer.
 *   a demonstration  done when every unit the workbench starts for it completed; in progress once any of them has a
 *                    conversation; not started otherwise. The owner's units count neither way.
 *   a question       answered when the demonstration the plan names for it is done ("No answer yet" otherwise, X8)
 *   next             the first unit, in order, that the workbench can start and nobody has started
 *
 * Conversations stay the viewer's own (W6): the board only ever links the viewer's own. An archived conversation
 * still counts for its unit (archiving files it away; its run happened), and the newest conversation started for a
 * unit is the one that counts.
 */
import { latestOf } from './service.js';

/** @typedef {import('../../content/workbench.js').WorkbenchProgram} WorkbenchProgram */
/** @typedef {import('../../content/workbench.js').ProgramUnit} ProgramUnit */

/** A unit as a query, a post and a view name it. @param {number} d @param {number} u */
export const unitKey = (d, u) => `${d}.${u}`;

/** Newest first: created later, then the larger id, so the order never depends on the store's. @param {any} a @param {any} b */
const newer = (a, b) => a.createdAt > b.createdAt || (a.createdAt === b.createdAt && a.conversationId > b.conversationId);

/**
 * The newest of the viewer's conversations started for each unit of `program`, by unit key.
 * @param {WorkbenchProgram} program @param {any[]} docs
 * @returns {Map<string, any>}
 */
function conversationsByUnit(program, docs) {
  /** @type {Map<string, any>} */
  const out = new Map();
  for (const doc of docs) {
    if (!doc.unit || doc.unit.programId !== program.id) continue;
    const key = unitKey(doc.unit.demonstration, doc.unit.unit);
    const seen = out.get(key);
    if (!seen || newer(doc, seen)) out.set(key, doc);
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
  /** @type {string | undefined} */
  let next;
  const demonstrations = program.demonstrations.map((d) => {
    const units = d.units.map((u) => {
      const key = unitKey(d.number, u.number);
      // PG1 (the health track, shared edit): the plan item a unit is, its kind and what it waits on, as declared.
      const shown = { key, number: u.number, title: u.title, ...(u.id ? { id: u.id } : {}), ...(u.kind ? { kind: [...u.kind] } : {}), ...(u.detail ? { detail: u.detail } : {}), ...(u.waits?.length ? { waits: [...u.waits] } : {}) };
      // An owner unit's state is the owner's; its retained receipts travel with it, and decide nothing (GD7).
      if (u.owner) return { ...shown, owner: /** @type {const} */ (true), state: 'owner', ...(u.evidence?.length ? { evidence: u.evidence } : {}) };
      const doc = byUnit.get(key);
      const state = doc ? latestOf(doc).phase : 'not-started';
      if (!next && state === 'not-started') next = key;
      return { ...shown, request: /** @type {string} */ (u.request), state, ...(doc ? { conversationId: doc.conversationId } : {}) };
    });
    const ours = units.filter((u) => !('owner' in u));
    const state = ours.length && ours.every((u) => u.state === 'completed') ? 'done' : ours.some((u) => u.state !== 'not-started') ? 'in-progress' : 'not-started';
    return {
      number: d.number,
      title: d.title,
      ...(d.detail ? { detail: d.detail } : {}),
      state,
      depths: [...d.depths],
      ...(d.firstEvidence ? { firstEvidence: [...d.firstEvidence] } : {}),
      units,
    };
  });
  const byNumber = new Map(demonstrations.map((d) => [d.number, d]));
  return {
    id: program.id,
    title: program.title,
    source: { ...program.source },
    doneWhen: program.doneWhen,
    afterLabel: program.after.label,
    questions: program.questions.map((q) => {
      const d = byNumber.get(q.demonstration);
      return {
        id: q.id,
        text: q.text,
        ...(q.detail ? { detail: q.detail } : {}),
        demonstration: q.demonstration,
        ...(q.onward ? { onward: q.onward } : {}),
        state: d?.state === 'done' ? 'answered' : 'open',
        answeredBy: d ? d.units.filter((u) => !('owner' in u)).map((u) => u.key) : [],
      };
    }),
    demonstrations,
    inputs: program.inputs.map((i) => ({ title: i.title, ...(i.detail ? { detail: i.detail } : {}), state: i.state })),
    ...(program.inputsNote ? { inputsNote: program.inputsNote } : {}),
    ...(next ? { next } : {}),
  };
}

/**
 * A program's After the MVP tab (view after).
 * @param {WorkbenchProgram} program
 */
export function afterOf(program) {
  return { id: program.id, title: program.title, source: { ...program.source }, ...structuredClone(program.after) };
}

/**
 * The unit a key names in `program`, when the workbench can start it (it is not the owner's), or null.
 * @param {WorkbenchProgram} program @param {string} key
 * @returns {{demonstration: number, unit: number, title: string, request: string} | null}
 */
export function unitOf(program, key) {
  const [d, u] = key.split('.').map(Number);
  const demonstration = program.demonstrations.find((x) => x.number === d);
  const unit = demonstration?.units.find((x) => x.number === u);
  return demonstration && unit && !unit.owner && unit.request ? { demonstration: d, unit: u, title: unit.title, request: unit.request } : null;
}
