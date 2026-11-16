// @ts-check
/**
 * The Capability Composer's import and promotion in the shared crawl (flight frontier-compose-promotion-20261115, step
 * 4): every JSON case in test/fixtures/composition-promotion-cases is driven through the same path with the declared
 * API fake, through the rendered forms only: import the case's pinned source into a new composition, approve the
 * declaration read in the composition's OV3 panel (a turn of its own conversation, the approval answering back to the
 * composition: approveRead), apply its answer, move a card (layout), propose the promotion from the review
 * page, change the meaning (the earlier preparation must then be refused at approval), propose again, approve, refuse a
 * duplicate approval, and draw the result. The facts are measured here, independently (./composition-promotion.js), and
 * held to contracts/observed/composition-promotion.schema.json. The case's source identity selects only data: the same
 * observations evaluate every case.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { endpoints } from '../../src/policy/endpoints.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { candidateDigest } from '../../src/lib/composition.js';
import { evaluateDeclared } from '../../src/lib/json-schema.js';
import { evaluationProfile } from '../../src/policy/authoring-evaluation.js';
import { canonical, compareAuthorities, identityMapping, mapAuthority, mapId, sharedOf } from './composition-promotion.js';
import { compositionIn, linksIn, noticeIn, schemaOf } from './workbench-compose.js';
import { workbenchForm } from './workbench-forms.js';

const paths = workbenchPaths(endpoints.adminWorkbench);
const declared = workbenchPolicy.compose.promotion;
const sha = (/** @type {string} */ t) => crypto.createHash('sha256').update(t, 'utf8').digest('hex');

/**
 * The pinned clone cases (workbench/composition-promotion-case v2's first form). A derivation case (its second form: a
 * run's events and the call derived from) is measured by ./compose-orchestration.js (observed/compose-orchestration).
 */
export const promotionCases = () => {
  const dir = new URL('../fixtures/composition-promotion-cases/', import.meta.url);
  return fs.readdirSync(dir).filter((n) => n.endsWith('.json')).sort().map((n) => JSON.parse(fs.readFileSync(new URL(n, dir), 'utf8'))).filter((c) => !('events' in c));
};

/** A declared capability's reads, in the details and scenario contracts' shapes: one root scenario, its input contract. */
export function readsFor(/** @type {string} */ capabilityId, /** @type {number} */ revision, /** @type {{id: string, schema: any}} */ input, /** @type {{id: string} | null} */ outcome) {
  const pk = revision + 1;
  const contracts = [{ result_set: 'contracts', row_state: 'ROW', capability_id: capabilityId, contract_role: 'INPUT', contract_id: input.id, contract_version_pk: pk, definition_digest: 'a'.repeat(64), schema_digest: sha(JSON.stringify(input.schema)), scenario_id: capabilityId }];
  if (outcome) contracts.push({ result_set: 'contracts', row_state: 'ROW', capability_id: capabilityId, contract_role: 'OUTCOME', contract_id: outcome.id, contract_version_pk: pk + 1, definition_digest: 'b'.repeat(64), schema_digest: 'c'.repeat(64), scenario_id: capabilityId });
  return {
    details: { contractId: 'capability-details.v1', status: 'READ', capabilityId, namespaceId: 'sidefx:capabilities', estateModelPk: 34, capabilityVersionPk: revision, readingDefinitionSha256: 'd'.repeat(64), readAt: '2026-11-15T12:00:00.0000000Z',
      sets: { scenarios: [{ result_set: 'scenarios', row_state: 'ROW', capability_id: capabilityId, scenario_id: capabilityId, is_root: true, scenario_name: capabilityId, variants: 'COMPLETE' }], contracts } },
    scenarios: { [`contract:${pk}`]: { contractId: 'live-scenario-circuit.v1', status: 'AVAILABLE', capabilityId, namespaceId: 'sidefx:capabilities', identity: { capabilityVersionPk: String(revision) }, navigation: { items: [] }, detail: { id: `contract:${pk}`, kind: 'contract', label: input.id, status: 'DECLARED', body: input.schema } } },
  };
}

/** A contract file as the estate declares it inline: without its metadata. @param {string} file */
export const inline = (file) => { const { $schema, $id, title, description, $comment, examples, ...s } = schemaOf(file); return s; };

/**
 * Approve a composition's pending declaration read (an import's or a derivation's) the way its page leads (CD8): the
 * band's link to the read's turn in the composition's OV3 panel, that turn's approval card there, and the approval
 * answering back to the composition. The notice, and the composition as it answered.
 * @param {import('./workbench-compose.js').ComposeDrive} drive @param {string} label
 * @param {{text: string}} page the composition as drawn @param {string} id @param {{conversationId: string, turnId: string}} read
 */
export async function approveRead({ b, expect, submit }, label, page, id, read) {
  const at = paths.composition(id);
  const href = linksIn(page.text).find((h) => {
    const u = new URL(h, 'http://page.invalid');
    return u.pathname === at && u.searchParams.get('panel') === 'ov3' && u.hash === `#turn-${read.turnId}`;
  });
  assert.ok(href, `${label}: the composition links to the read's turn in its OV3 panel`);
  const panel = await expect(b, `${label}: the OV3 panel at the read's turn`, href.split('#')[0], 200);
  assert.ok(panel.text.includes(`id="turn-${read.turnId}"`), `${label}: the OV3 panel draws the read's turn`);
  const done = await submit(b, label, panel, paths.conversation(read.conversationId), { intent: 'approve', turn: read.turnId });
  assert.equal(new URL(done.location, 'http://redirect.invalid').pathname, at, `${label}: the approval answers back to the composition`);
  return { notice: noticeIn(done.location), page: done.page };
}

/**
 * @param {import('./workbench-compose.js').ComposeDrive & {facts?: any[]}} drive
 */
export async function driveImportPromotion(drive) {
  const { owner, clock, b, expect, submit, postBody, stored } = drive;
  const conversations = async () => (await owner.app.content.list('workbench')).map((/** @type {any} */ r) => r.doc);
  const turnOf = async (/** @type {string} */ conversationId) => (await conversations()).find((c) => c.conversationId === conversationId)?.turns.at(-1);
  const settle = async (/** @type {string} */ label, /** @type {string} */ conversationId) => {
    for (let i = 0; i < 8; i++) {
      clock.t += (workbenchPolicy.stateCacheSeconds + 1) * 1000;
      const state = await expect(b, `${label}: poll ${i}`, paths.state(conversationId), 200);
      if (JSON.parse(state.text).turns.every((/** @type {any} */ x) => x.terminal)) return;
    }
  };
  /** Approve a turn through its rendered card; the notice. */
  const approve = async (/** @type {string} */ label, /** @type {string} */ conversationId, /** @type {string} */ turnId) => {
    const at = paths.conversation(conversationId);
    const page = await expect(b, `${label}: the conversation`, at, 200);
    const done = await submit(b, label, page, at, { intent: 'approve', turn: turnId });
    return { notice: noticeIn(done.location), page };
  };
  const facts = [];
  const requestSchema = inline('workbench/compose/promotion-request.schema.json');
  const importSchema = { type: 'object', additionalProperties: false, required: ['capabilityId', 'namespaceId'], properties: { capabilityId: { type: 'string', minLength: 1 }, namespaceId: { type: 'string', minLength: 1 } } };
  for (const c of promotionCases()) {
    const L = (/** @type {string} */ s) => `promotion case ${c.caseId}: ${s}`;
    const src = c.source;
    const catalogBefore = owner.fake.catalog();
    const row = (/** @type {string} */ id, /** @type {string} */ digest) => ({ capabilityId: id, namespaceId: 'sidefx:capabilities', definitionDigest: `sha256:${digest}`, name: id, scenarioCount: 1, circuitAvailable: true });
    owner.fake.setCatalog([...(Array.isArray(catalogBefore) ? catalogBefore : []), row(declared.import.capability, '1'.repeat(64)), row(declared.promote.capability, '2'.repeat(64)), row(src.capabilityId, '3'.repeat(64))]);
    owner.fake.setDeclaredReads(declared.import.capability, readsFor(declared.import.capability, 700, { id: 'read-declared-capability-document-request.v1', schema: importSchema }, null));
    owner.fake.setDeclaredReads(declared.promote.capability, readsFor(declared.promote.capability, 5253218, { id: 'composition-promotion-request.v1', schema: requestSchema }, { id: 'composition-promotion-result.v1' }));
    const inputContract = src.document.contracts.find((/** @type {any} */ k) => k.id === src.document.cli.input.contract);
    const outcomeContract = src.document.scenarios.find((/** @type {any} */ s) => s.root)?.outcomeContract;
    owner.fake.setDeclaredReads(src.capabilityId, readsFor(src.capabilityId, Number(src.capabilityRevision), { id: inputContract.id, schema: inputContract.schema }, { id: outcomeContract }));
    clock.t += (workbenchPolicy.declarationCacheSeconds + 1) * 1000;

    // Import: a new composition and the declaration read proposed in its conversation.
    const list = await expect(b, L('compositions'), paths.compose(), 200);
    const proposedImport = await submit(b, L('import'), list, paths.compose(), { intent: 'compose-import' }, { set: { title: `Imported ${src.capabilityId}`.slice(0, 80), capabilityId: src.capabilityId } });
    assert.equal(noticeIn(proposedImport.location), 'act-proposed', L('the import is proposed'));
    const id = compositionIn(proposedImport.location);
    const at = paths.composition(id);
    const proposedDoc = (await stored()).find((d) => d.compositionId === id);
    const pending = proposedDoc?.import;
    assert.ok(pending, L('the composition keeps the proposed import'));
    // The read is a turn of the composition's own conversation (CD8), approved in its OV3 panel.
    const own = (await conversations()).find((x) => x.conversationId === pending.conversationId);
    assert.ok(proposedDoc.conversationId === pending.conversationId && own?.compositionId === id, L("the declaration read is a turn of the composition's own conversation"));
    const answer = { capabilityId: src.capabilityId, documentInstalled: true, documentDigest: src.documentDigest, document: src.document };
    owner.fake.planRuns({ given: answer });
    const readApproval = await approveRead(drive, L('approve the declaration read'), proposedImport.page, id, pending);
    assert.equal(readApproval.notice, 'admitted', L('the declaration read is admitted by its approval'));
    await settle(L('the declaration read'), pending.conversationId);
    owner.fake.planRuns();
    const composer = await expect(b, L('the composition, its import read'), at, 200);
    const before = (await stored()).find((d) => d.compositionId === id);
    const applied = await submit(b, L('apply the import'), composer, at, { intent: 'compose-import-apply' });
    assert.equal(noticeIn(applied.location), 'card-placed', L('the imported declaration is applied'));
    let doc = (await stored()).find((d) => d.compositionId === id);
    const kept = (await owner.app.content.list('composition-revisions')).map((/** @type {any} */ r) => r.doc).find((r) => r.compositionId === id && r.candidate.revision === doc.candidate.revision);
    const altered = structuredClone(doc.candidate);
    altered.source.document = { ...altered.source.document, inquiries: [...(altered.source.document.inquiries ?? []), 'changed'] };

    // Layout is not meaning: moving the source card changes no digest.
    const card = doc.candidate.cards[0];
    const digestBeforeMove = doc.candidate.digest;
    await postBody(b, L('move the source card'), applied.page, at, { intent: 'compose-move', card: card.id, x: '2', y: '1' });
    doc = (await stored()).find((d) => d.compositionId === id);
    const layoutPreserves = doc.candidate.digest === digestBeforeMove && doc.layout.revision > 0;

    // Promote from the review page; then change the meaning: the earlier preparation must be refused at approval.
    const target = c.target.capabilityId;
    let review = await expect(b, L('review'), paths.composeReview(id), 200);
    const proposed = await submit(b, L('propose promotion'), review, at, { intent: 'compose-promote' }, { set: { target } });
    assert.equal(noticeIn(proposed.location), 'act-proposed', L('the promotion is proposed'));
    doc = (await stored()).find((d) => d.compositionId === id);
    const first = doc.promotion;
    const firstTurn = await turnOf(first.conversationId);
    const request = firstTurn?.invocation?.body.input;
    const verdict = evaluateDeclared(requestSchema, [request], { profile: evaluationProfile, timeoutMs: workbenchPolicy.authoring.evaluationMs });
    const removed = await postBody(b, L('remove the source card (a change of meaning)'), review, at, { intent: 'compose-remove', at: String(doc.candidate.revision), card: card.id });
    const staleApproval = await approve(L('approve the stale promotion'), first.conversationId, first.turnId);
    const semanticEditInvalidates = noticeIn(removed.location) === 'card-removed' && staleApproval.notice === 'conflict';
    const undone = await postBody(b, L('undo the removal'), removed.page, at, { intent: 'compose-undo', at: String((await stored()).find((d) => d.compositionId === id).candidate.revision) });
    void undone;
    doc = (await stored()).find((d) => d.compositionId === id);
    review = await expect(b, L('review again'), paths.composeReview(id), 200);
    const again = await submit(b, L('propose promotion again'), review, at, { intent: 'compose-promote' }, { set: { target } });
    doc = (await stored()).find((d) => d.compositionId === id);
    const second = doc.promotion;
    const mapping = identityMapping(src.document, target);
    const installed = mapAuthority(src.document, mapId(src.capabilityId, target));
    const result = {
      contractId: 'composition-promotion-result.v1', status: 'PROMOTED', principalId: request?.principalId ?? null, compositionId: id,
      candidate: { revision: second.revision, digest: second.digest }, source: { capabilityId: src.capabilityId, namespaceId: src.namespaceId, capabilityRevision: src.capabilityRevision, documentDigest: src.documentDigest },
      target: { capabilityId: target, namespaceId: 'sidefx:capabilities' }, mapping,
      dsl: { digest: `sha256:${'4'.repeat(64)}`, bytes: 1, text: `capability ${target}` }, compiled: { status: 'COMPILED' },
      proof: [{ kind: 'compiled-equivalence', passed: true, comparedNodes: 1, differences: null }, { kind: 'installed-equivalence', passed: true, comparedNodes: 1, differences: null }],
      proofCases: declared.proofCases, disposition: 'COMMITTED', admission: { disposition: 'COMMITTED' },
      installed: { documentInstalled: true, documentDigest: `sha256:${'5'.repeat(64)}`, capabilityRevision: '1' }, isMcpTooling: true,
    };
    owner.fake.planRuns({ given: result });
    const admissionsBefore = owner.fake.admissions.length;
    const promoteApproval = await approve(L('approve the promotion'), second.conversationId, second.turnId);
    const afterFirst = owner.fake.admissions.length;
    // The same card posted again, from the page it was rendered on: nothing more is admitted (W2).
    await submit(b, L('approve the promotion twice'), promoteApproval.page, paths.conversation(second.conversationId), { intent: 'approve', turn: second.turnId });
    const duplicateSingle = owner.fake.admissions.length === afterFirst && afterFirst === admissionsBefore + 1;
    await settle(L('the promotion run'), second.conversationId);
    owner.fake.planRuns();
    review = await expect(b, L('review, the promotion finished'), paths.composeReview(id), 200);
    const drawn = review.text.includes(target) && review.text.includes('PROMOTED');
    const comparison = compareAuthorities(src.document, installed, target, mapping);

    facts.push({
      caseId: c.caseId,
      importProposed: Boolean(pending) && pending.capabilityId === src.capabilityId,
      importApplied: before?.candidate.source === undefined && doc.candidate.source?.capabilityId === src.capabilityId && doc.import === undefined,
      sourceLossless: canonical(doc.candidate.source?.document) === canonical(src.document) && JSON.stringify(doc.candidate.source?.document) === JSON.stringify(src.document) && canonical(kept?.candidate.source?.document) === canonical(src.document),
      sourcePinned: doc.candidate.source?.capabilityRevision === src.capabilityRevision && doc.candidate.source?.documentDigest === src.documentDigest,
      digestCoversSource: candidateDigest(doc.candidate) === doc.candidate.digest && candidateDigest(altered) !== candidateDigest(doc.candidate),
      layoutPreserves,
      requestCarriesCandidate: !!request && request.compositionId === id && request.candidate.revision === first.revision && request.candidate.digest === first.digest && JSON.stringify(request.candidate.source.document) === JSON.stringify(src.document) && request.target.capabilityId === target,
      requestConforms: verdict.state === 'supported' && verdict.results[0]?.valid === true,
      semanticEditInvalidates,
      reproposed: noticeIn(again.location) === 'act-proposed' && second.turnId !== first.turnId && second.digest === doc.candidate.digest,
      promotionAdmitted: promoteApproval.notice === 'admitted',
      duplicateSingle,
      resultDrawn: drawn,
      mappingComplete: mapping.length === 1 + src.document.scenarios.reduce((/** @type {number} */ n, /** @type {any} */ s) => n + 1 + (s.operations ?? []).length + new Set([...(s.operations ?? []).map((/** @type {any} */ o) => o.portId), ...(s.portBindings ?? []).map((/** @type {any} */ p) => p.portId)].filter(Boolean)).size, 0),
      identityNormalizedEqual: comparison.equal && comparison.identityOwned,
      sharedDependenciesUnchanged: comparison.sharedUnchanged && canonical(sharedOf(installed)) === canonical(sharedOf(src.document)),
    });
    owner.fake.setCatalog(catalogBefore);
    for (const cap of [declared.import.capability, declared.promote.capability, src.capabilityId]) owner.fake.setDeclaredReads(cap, null);
    clock.t += (workbenchPolicy.declarationCacheSeconds + 1) * 1000;
  }
  drive.facts = facts;
  return facts;
}
