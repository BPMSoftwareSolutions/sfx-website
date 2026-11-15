// Step 5.2-5.3 (deploy-and-prove-reuse), executed by the Frontier executor: the live Compose draft created with the
// website's own Compose code against the live consumer content store (src/store/content, Azure CLI auth as the module
// provides locally; every document validated against workbench/composition v4 and composition-revision v2 on write and
// read), the source imported from the declaration read run under the flight's authenticated session, and the promotion
// request built from the saved candidate exactly as src/server/workbench/compose-promotion.js builds it, then run.
//   node compose-draft.mjs <caseId> [--promote]
// Prints a JSON summary. Run outputs stay in the identity database (their runs), never on disk.
import fs from 'node:fs';
import { createContentStore } from '../../../../src/store/content/index.js';
import { createCompositions } from '../../../../src/server/workbench/compositions.js';
import { canonicalCandidate, candidateDigest, moveTo, nextIds, place, refused, revised, sourceMeaning } from '../../../../src/lib/composition.js';
import { workbenchPolicy } from '../../../../src/policy/workbench.js';
import { validate as validateImported } from '../../../../src/generated/validators/workbench-compose-imported-declaration.js';
import { validate as validateRequest } from '../../../../src/generated/validators/workbench-compose-promotion-request.js';
import { validate as validateResult } from '../../../../src/generated/validators/workbench-compose-promotion-result.js';
import { observe, failureOf } from '../pin-inputs-and-reuse/estate.mjs';

const [caseId, ...flags] = process.argv.slice(2);
const c = JSON.parse(fs.readFileSync(new URL(`../../../../test/fixtures/composition-promotion-cases/${caseId}.json`, import.meta.url), 'utf8'));
const principal = '565de6d4-ebcd-408b-9359-04d21dc62183';
const policy = workbenchPolicy.compose;
const store = createContentStore({ storage: { blobEndpoint: 'https://sfxweb878efc24.blob.core.windows.net', contentContainer: 'content' }, identity: {} });
const logger = { info: (m, f) => console.error(`[compose] ${m} ${JSON.stringify(f ?? {})}`), warn: (m, f) => console.error(`[compose] WARN ${m} ${JSON.stringify(f ?? {})}`), error: (m, f) => console.error(`[compose] ERROR ${m} ${JSON.stringify(f ?? {})}`) };
const compositions = createCompositions({ store, declarations: /** @type {any} */ (null), policy, logger: /** @type {any} */ (logger), now: Date.now });
const summary = { caseId, store: store.describe, runs: {} };

// 1. The declaration read (policy compose.promotion.import), under the flight's authenticated session.
const read = await observe(policy.promotion.import.capability, { capabilityId: c.source.capabilityId, namespaceId: policy.promotion.import.namespace });
summary.runs.read = read.runId;
const answer = read.output;
if (read.exitCode !== 0 || !validateImported(answer) || answer.capabilityId !== c.source.capabilityId || answer.document.capabilityId !== c.source.capabilityId) {
  console.log(JSON.stringify({ ...summary, state: 'IMPORT_ANSWER_INVALID', error: read.error })); process.exit(2);
}
// 2. The source card's pins, as the estate declares the capability now (its current version and definition digest).
const pins = await observe('sql-database-reader', { dataSource: 'sfx-estate-database', resultColumn: 'value', statement: `SELECT (SELECT TOP (1) CONVERT(nvarchar(40), v.capability_version_pk) AS revision, LOWER(CONVERT(varchar(64), v.definition_digest, 2)) AS digestHex, CONVERT(nvarchar(max), v.definition_digest) AS digestText, v.name AS name FROM model.capability c JOIN model.capability_version v ON v.capability_pk = c.capability_pk WHERE c.capability_id = N'${c.source.capabilityId}' ORDER BY v.capability_version_pk DESC FOR JSON PATH, WITHOUT_ARRAY_WRAPPER) AS value;` });
summary.runs.pins = pins.runId;
const pin = pins.output?.value;
const hex = /^[0-9a-f]{64}$/.test(pin?.digestHex ?? '') ? pin.digestHex : /^(sha256:)?[0-9a-f]{64}$/.test(pin?.digestText ?? '') ? pin.digestText.replace(/^sha256:/, '') : null;
if (!pin || !hex || pin.revision !== c.source.capabilityRevision) { console.log(JSON.stringify({ ...summary, state: 'SOURCE_PIN_MISMATCH', pin })); process.exit(2); }
const root = answer.document.scenarios.find((/** @type {any} */ s) => s.root) ?? answer.document.scenarios[0];
const readAt = new Date().toISOString();
const card = (/** @type {string} */ id) => ({
  id, kind: 'capability',
  capability: { capabilityId: c.source.capabilityId, namespaceId: c.source.namespaceId, definitionDigest: `sha256:${hex}`, revision: pin.revision, ...(pin.name ? { name: String(pin.name).slice(0, 200) } : {}), readAt, readBy: principal, scenarioCount: answer.document.scenarios.length },
  contracts: [{ role: 'INPUT', contractId: root.inputContract }, { role: 'OUTCOME', contractId: root.outcomeContract }],
});
const source = { capabilityId: c.source.capabilityId, namespaceId: c.source.namespaceId, capabilityRevision: pin.revision, documentDigest: answer.documentDigest, document: answer.document, readRunId: read.runId, readAt, readBy: principal };

// 3. The saved, principal-owned draft: a new composition, then the import applied as its next revision.
const made = await compositions.create(principal, `Import ${c.source.capabilityId}`.slice(0, policy.titleMaxChars));
if (made.disposition !== 'composition-created') { console.log(JSON.stringify({ ...summary, state: made.disposition })); process.exit(2); }
const id = made.compositionId;
const applied = await compositions.changeMeaning(principal, id, 0, (doc) => {
  const { card: cardId } = nextIds(doc.counters);
  const placed = place(doc.candidate, /** @type {any} */ (card(cardId)), compositions.bounds);
  if (refused(placed)) return placed;
  const p = /** @type {any} */ (placed);
  const moved = moveTo(doc.layout, cardId, 0, 0, compositions.layoutBounds);
  return { candidate: revised({ basis: p.basis, source, cards: p.cards, bindings: p.bindings }, p.revision), counters: { ...doc.counters, card: doc.counters.card + 1 }, ...(refused(moved) ? {} : { layout: /** @type {any} */ (moved) }), subject: cardId };
}, /** @type {any} */ ({ by: 'edit', intent: 'import' }));
if (applied.disposition !== 'ok') { console.log(JSON.stringify({ ...summary, compositionId: id, state: applied.disposition })); process.exit(2); }
const saved = (await compositions.get(principal, id))?.doc;
summary.draft = {
  compositionId: id, path: `/admin/workbench/compose/${id}`, review: `/admin/workbench/compose/${id}/review`,
  revision: saved.candidate.revision, digest: saved.candidate.digest, digestRecomputed: candidateDigest(saved.candidate) === saved.candidate.digest,
  sourceLossless: JSON.stringify(saved.candidate.source.document) === JSON.stringify(c.source.document), documentDigest: saved.candidate.source.documentDigest,
};

// 4. The promotion request from the saved candidate, as compose-promotion.js builds it; then the promotion run.
const cand = saved.candidate;
const canonical = JSON.parse(canonicalCandidate({ cards: cand.cards, bindings: cand.bindings, ...(cand.basis ? { basis: cand.basis } : {}) }));
const request = {
  contractId: 'composition-promotion-request.v1', principalId: principal, compositionId: id,
  candidate: { revision: cand.revision, digest: cand.digest, ...(canonical.basis ? { basis: canonical.basis } : {}), source: sourceMeaning(cand.source), cards: canonical.cards, bindings: canonical.bindings },
  target: { capabilityId: c.target.capabilityId, namespaceId: policy.promotion.promote.namespace },
  proof: { cases: policy.promotion.proofCases },
};
summary.request = { conforms: validateRequest(request), bytes: Buffer.byteLength(JSON.stringify(request)) };
if (flags.includes('--promote') && summary.request.conforms) {
  const run = await observe(policy.promotion.promote.capability, request, { timeout: 900 });
  summary.runs.promote = run.runId;
  summary.promotion = run.exitCode === 0 && validateResult(run.output)
    ? { status: run.output.status, disposition: run.output.disposition, mapped: run.output.mapping?.length, proof: run.output.proof, installed: run.output.installed, dsl: { digest: run.output.dsl?.digest, bytes: run.output.dsl?.bytes } }
    : { exitCode: run.exitCode, failure: run.exitCode === 0 ? 'result does not hold to composition-promotion-result.v1' : (await failureOf(run.runId)).join(' ').slice(0, 1500) };
}
console.log(JSON.stringify(summary));
