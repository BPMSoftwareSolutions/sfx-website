// @ts-check
/**
 * Programs (docs/gcp-integration-plan.md GD7, section 6.10; pure: no store, no API, no request): a declared program's
 * board. Track PA (2026-11-14; docs/consumer-stability-audit.md F02, migration step 2; docs/consumer-stability-contract.md
 * C05, C09, C10): the board computes no progression and no assessment. It shows two different things, visibly apart:
 *
 *   a unit           its own run's progress: its newest conversation's latest turn phase, or not-started without one.
 *                    Local state that decides nothing (C10): a completed run is a transport fact, never done or
 *                    answered (C09). A unit the plan has the owner do outside the workbench is owner: the workbench
 *                    can't see it, so it shows its retained receipts and offers no composer.
 *   a demonstration  the estate's assessment, as the viewer's latest kept decision for the program names it, with its
 *                    receipt; not-issued while no decision names it. Never the aggregate of its units' runs (C05).
 *   a question       the estate's answer state (answered or open), likewise with its receipt; not-issued otherwise.
 *   next             the unit the decision names next, with its receipt; absent otherwise, and the board picks none.
 *
 * The decision is what an approved run of the declared estate capability delivered through the established transport
 * (admitRun, then readRunOutput) and kept (workbench/query-capture surface program; ./captures.js): the consumer's grammar
 * of a decision is workbench/program-decision v1, so the estate's own contract identity and revision are carried as
 * delivered. A receipt (workbench/program-decision receipt) is built only from that kept decision: its contract identity
 * and revision, then the approved run that delivered it, the estate run whose outcome it is and the record's digest, then
 * the claim's own evidence as the estate cited it. Nothing here attaches estate metadata to a local calculation.
 *
 * Only the viewer's own decision is used (W6): a kept decision whose approved run was another person's, or that names
 * another person or program, is not. Conversations stay the viewer's own: the board only ever links the viewer's own. An
 * archived conversation still counts for its unit's run progress, and the newest conversation started for a unit is the
 * one that counts.
 */
import { latestOf } from './service.js';

/** @typedef {import('../../content/workbench.js').WorkbenchProgram} WorkbenchProgram */
/** @typedef {import('../../content/workbench.js').ProgramUnit} ProgramUnit */
/**
 * What the board is given about the estate's decisions: the viewer's own latest kept decision for the program
 * (workbench/query-capture, surface program), whose approved run delivered it and when (operations-defs asRead), and
 * whether a declared action keeps program (the viewer can ask the estate).
 * @typedef {{kept?: Record<string, any>, asRead?: Record<string, any>, query: {state: 'not-declared'|'ok'}}} DecisionInput
 */

/** A unit as a query, a post and a view name it. @param {number} d @param {number} u */
export const unitKey = (d, u) => `${d}.${u}`;

/** Newest first: created later, then the larger id, so the order never depends on the store's. @param {any} a @param {any} b */
const newer = (a, b) => a.createdAt > b.createdAt || (a.createdAt === b.createdAt && a.conversationId > b.conversationId);

/** Each value once, in order. @template T @param {T[]} values @returns {T[]} */
const once = (values) => [...new Set(values)];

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
 * The viewer's own latest kept decision for a program (W6): of the kept decisions (workbench/query-capture surface
 * program, subject the program; oldest first), the newest whose approved run was the viewer's and whose answer names the
 * viewer and the program, its record too when it holds one. Undefined when there is none.
 * @param {readonly Record<string, any>[]} kept @param {string} programId @param {string | null} principalId
 * @returns {Record<string, any> | undefined}
 */
export function ownDecision(kept, programId, principalId) {
  if (!principalId) return undefined;
  const me = principalId.toLowerCase();
  const about = (/** @type {any} */ x) => x.programId === programId && x.principalId === me;
  return kept
    .filter((doc) => doc.surface === 'program' && doc.subject === programId && doc.capturedBy?.principalId === me && about(doc.outcome) && (doc.outcome.decision === null || about(doc.outcome.decision.record)))
    .reduce((/** @type {Record<string, any> | undefined} */ last, doc) => (!last || doc.sequence > last.sequence ? doc : last), undefined);
}

/**
 * The payload of the declared action that asks the estate for a program's decision: each member its body contract
 * requires, from what a decision is about in the consumer's grammar (workbench/program-decision: principalId, programId);
 * null when the body contract requires a member the board can't supply, so nothing is offered (X8).
 * @param {readonly string[]} members the members the action's body contract requires (src/sfx-api/runs.js payloadMembers)
 * @param {{principalId: string, programId: string}} about
 * @returns {Record<string, string> | null}
 */
export function payloadFor(members, about) {
  if (!members.length) return null;
  /** @type {Record<string, string>} */
  const payload = {};
  for (const member of members) {
    if (!Object.hasOwn(about, member)) return null;
    payload[member] = /** @type {Record<string, string>} */ (about)[member];
  }
  return payload;
}

/**
 * What the board says about the estate's decisions (view program decision), and the receipt each claim the decision
 * makes rests on: built only from the kept decision (C05/C09).
 * @param {DecisionInput} input
 * @returns {{view: Record<string, any>, record: Record<string, any> | null, receiptOf: (evidence: readonly string[]) => Record<string, any>}}
 */
function decisionOf({ kept, asRead, query }) {
  const read = kept?.outcome;
  const delivered = read?.decision ?? null;
  const record = delivered ? /** @type {Record<string, any>} */ (delivered.record) : null;
  const view = {
    state: !kept ? 'none' : record ? 'issued' : 'not-issued',
    query: { state: query.state },
    ...(kept && asRead ? { asRead, runId: kept.runId } : {}),
    ...(record ? { contractId: record.contractId, revision: record.revision, issuedAt: record.issuedAt } : {}),
  };
  const base = kept && delivered ? [kept.runId, delivered.run, delivered.recordDigest] : [];
  return {
    view,
    record,
    receiptOf: (evidence) => ({ owner: 'estate', contractId: record?.contractId, revision: record?.revision, evidenceRefs: once([...base, ...evidence]) }),
  };
}

/**
 * A program's board (contracts/workbench/view.schema.json program).
 * @param {WorkbenchProgram} program @param {any[]} docs the viewer's conversations
 * @param {DecisionInput} decisionInput the viewer's own kept decision for the program, and whether they can ask for one
 * @returns {Record<string, any>}
 */
export function boardOf(program, docs, decisionInput) {
  const byUnit = conversationsByUnit(program, docs);
  const decision = decisionOf(decisionInput);
  const { record } = decision;
  const demonstrations = program.demonstrations.map((d) => {
    const units = d.units.map((u) => {
      const key = unitKey(d.number, u.number);
      // PG1 (the health track, shared edit): the plan item a unit is, its kind and what it waits on, as declared.
      const shown = { key, number: u.number, title: u.title, ...(u.id ? { id: u.id } : {}), ...(u.kind ? { kind: [...u.kind] } : {}), ...(u.detail ? { detail: u.detail } : {}), ...(u.waits?.length ? { waits: [...u.waits] } : {}) };
      // An owner unit's state is the owner's; its retained receipts travel with it, and decide nothing (GD7).
      if (u.owner) return { ...shown, owner: /** @type {const} */ (true), state: 'owner', ...(u.evidence?.length ? { evidence: u.evidence } : {}) };
      const doc = byUnit.get(key);
      // The unit's own run progress: local, and never an assessment (C10).
      const state = doc ? latestOf(doc).phase : 'not-started';
      return { ...shown, request: /** @type {string} */ (u.request), state, ...(doc ? { conversationId: doc.conversationId } : {}) };
    });
    const decided = record?.demonstrations.find((/** @type {any} */ x) => x.number === d.number);
    return {
      number: d.number,
      title: d.title,
      ...(d.detail ? { detail: d.detail } : {}),
      state: decided ? decided.state : 'not-issued',
      ...(decided ? { authority: decision.receiptOf(decided.evidence) } : {}),
      depths: [...d.depths],
      ...(d.firstEvidence ? { firstEvidence: [...d.firstEvidence] } : {}),
      units,
    };
  });
  const questions = program.questions.map((q) => {
    const decided = record?.questions.find((/** @type {any} */ x) => x.id === q.id);
    return {
      id: q.id,
      text: q.text,
      ...(q.detail ? { detail: q.detail } : {}),
      demonstration: q.demonstration,
      ...(q.onward ? { onward: q.onward } : {}),
      state: decided ? decided.state : 'not-issued',
      ...(decided ? { authority: decision.receiptOf(decided.evidence) } : {}),
    };
  });
  // next: the unit the estate names, when it is one of this program's units; the board presents nothing it can't show.
  const declared = new Set(demonstrations.flatMap((d) => d.units.map((u) => u.key)));
  const next = record?.next && declared.has(record.next.unit) ? record.next : undefined;
  const receipts = [...demonstrations, ...questions].flatMap((x) => (x.authority ? [x.authority] : [])).concat(next ? [decision.receiptOf(next.evidence)] : []);
  return {
    id: program.id,
    title: program.title,
    source: { ...program.source },
    doneWhen: program.doneWhen,
    afterLabel: program.after.label,
    questions,
    demonstrations,
    inputs: program.inputs.map((i) => ({ title: i.title, ...(i.detail ? { detail: i.detail } : {}), state: i.state })),
    ...(program.inputsNote ? { inputsNote: program.inputsNote } : {}),
    decision: decision.view,
    ...(next ? { next: next.unit, authority: decision.receiptOf(next.evidence) } : {}),
    ...evidenceLinksOf(receipts, docs),
  };
}

/**
 * The receipts' evidence references that are the viewer's own runs, each with the conversation it ran in (W6), so the
 * board can link them; any other reference is shown as the estate named it.
 * @param {Record<string, any>[]} receipts @param {any[]} docs the viewer's conversations
 * @returns {{evidenceLinks?: {ref: string, conversationId: string}[]}}
 */
function evidenceLinksOf(receipts, docs) {
  /** @type {Map<string, string>} */
  const byRun = new Map();
  for (const doc of docs) for (const turn of doc.turns ?? []) if (typeof turn.runId === 'string' && !byRun.has(turn.runId)) byRun.set(turn.runId, doc.conversationId);
  const links = once(receipts.flatMap((r) => r.evidenceRefs))
    .filter((ref) => byRun.has(ref))
    .map((ref) => ({ ref, conversationId: /** @type {string} */ (byRun.get(ref)) }));
  return links.length ? { evidenceLinks: links } : {};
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
