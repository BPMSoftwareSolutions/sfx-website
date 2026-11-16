// Flight frontier-compose-orchestration-f1-20261115, authoring the foundation: the derived composition the contract's
// example shows (workbench/composition v5), made by the Ring 0 it describes from real reads: run 94573e62's events (the
// derivation, call 150, OV3's act), the imported source of generate-executive-financial-report r4952561 (the pinned
// declaration read of test/fixtures/composition-promotion-cases), and each card's pin: its definition digest as the
// catalogue baseline of 2026-11-11 answered it (docs/gcp-integration/catalogue-baseline-2026-11-11.json), its revision
// and contracts as the design's reads of 2026-11-15 answered them (designs/compose-orchestration/js/data.js caps: the
// estate model, run ead0217a, and read-declared-capability-document). Writes derived-composition.json beside this script.
import fs from 'node:fs';
import vm from 'node:vm';
import { runCalls } from '../../../../src/lib/run-calls.js';
import { calleesOf, deriveScenario, applyDerivation } from '../../../../src/lib/composition-derive.js';
import { emptyCandidate, integrityProblems } from '../../../../src/lib/composition.js';

const root = new URL('../../../../', import.meta.url);
const here = new URL('.', import.meta.url);
const events = JSON.parse(fs.readFileSync(new URL('events-94573e62.json', here), 'utf8')).events;
const baseline = JSON.parse(fs.readFileSync(new URL('docs/gcp-integration/catalogue-baseline-2026-11-11.json', root), 'utf8'));
const clone = JSON.parse(fs.readFileSync(new URL('test/fixtures/composition-promotion-cases/generate-executive-financial-report.json', root), 'utf8'));
const RUN = '94573e62-be18-41c2-e323-8a39bb79d7a6';
const ME = '565de6d4-ebcd-408b-9359-04d21dc62183';
const READ_AT = '2026-11-15T14:05:40.000Z';

const run = runCalls(events);
const d = calleesOf(run, 150);
if ('error' in d) throw new Error(d.error);
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(new URL('designs/compose-orchestration/js/data.js', root), 'utf8'), sandbox);
const caps = sandbox.window.OC_DATA.caps;
/** A card as the person's catalog and details reads resolve it (CC3), from the reads named above. */
const card = (id, capabilityId) => {
  const row = baseline.capabilities.find((r) => r.capabilityId === capabilityId);
  const read = caps[capabilityId];
  if (!row || !read || !row.definitionDigest.startsWith(read.digest)) throw new Error(`no agreeing read of ${capabilityId}`);
  return {
    id,
    kind: 'capability',
    capability: { capabilityId, namespaceId: row.namespaceId, definitionDigest: row.definitionDigest, revision: read.rev, readAt: READ_AT, readBy: ME },
    contracts: [
      { role: 'INPUT', contractId: read.input },
      { role: 'OUTCOME', contractId: read.outcome },
    ],
  };
};
// The authority abridged to its identity and its scenario's operations (what the scenario copies); documentDigest stays
// the estate's digest of the whole document, and the candidate's digest is Ring 0's over what is kept.
const whole = clone.source.document;
const document = { document: whole.document, capabilityId: whole.capabilityId, scenarios: whole.scenarios.map((s) => ({ scenarioId: s.scenarioId, name: s.name, root: s.root, operations: s.operations })) };
const source = {
  capabilityId: clone.source.capabilityId,
  namespaceId: clone.source.namespaceId,
  capabilityRevision: clone.source.capabilityRevision,
  documentDigest: clone.source.documentDigest,
  document,
  readRunId: 'b1e10d4b-5f2a-4c87-9d3e-6a0f2c4e8b71',
  readAt: READ_AT,
  readBy: ME,
};
const cards = [card('c1', source.capabilityId), ...d.callees.map((c, i) => card(`c${i + 2}`, c.capabilityId))];
const derived = deriveScenario(run, { runId: RUN, call: 150, readAt: READ_AT, readBy: ME }, new Map(cards.slice(1).map((c) => [c.capability.capabilityId, c.id])), 400);
if ('error' in derived) throw new Error(derived.error);
const candidate = applyDerivation(emptyCandidate(), { source, cards, scenario: derived.scenario }, { cardsMax: 200 });
if ('error' in candidate) throw new Error(candidate.error);
const layout = { revision: 1, positions: [{ card: 'c1', x: 0, y: 0 }], expanded: [] };
const problems = integrityProblems(candidate, layout, { inputs: ['INPUT'], products: ['OUTCOME'] });
if (problems.length) throw new Error(problems.join('; '));
const doc = {
  id: `p${ME.replace(/-/g, '')}.m4rk7q2v9x1p3`,
  compositionId: 'm4rk7q2v9x1p3',
  principalId: ME,
  title: 'Financial performance report',
  createdAt: '2026-11-15T14:02:11.000Z',
  updatedAt: READ_AT,
  conversationId: 'c8w3n6q1t4y7z',
  counters: { card: cards.length, binding: 0 },
  history: { undo: [0], redo: [] },
  candidate,
  layout,
};
fs.writeFileSync(new URL('derived-composition.json', here), `${JSON.stringify(doc, null, 2)}\n`);
console.log(JSON.stringify({ revision: candidate.revision, digest: candidate.digest, cards: cards.map((c) => `${c.id}:${c.capability.capabilityId}@${c.capability.revision}`), operations: derived.scenario.operations.length }));
