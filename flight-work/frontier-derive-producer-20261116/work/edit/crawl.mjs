// Working file of this flight: the whole-run part of the shared crawl follows the corrected flow.
//   node flight-work/frontier-derive-producer-20261116/work/edit/crawl.mjs
import fs from 'node:fs';

const f = 'test/helpers/workbench-compose-orchestration.js';
let s = fs.readFileSync(f, 'utf8');
/** Replace one exact occurrence. */
const rep = (a, b) => {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 110)}`);
  s = s.replace(a, () => b);
};
/** Replace from the start of `a` up to (not including) `b`. */
const span = (a, b, next) => {
  const i = s.indexOf(a);
  const j = s.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error(`span not found: ${a.slice(0, 80)} … ${b.slice(0, 80)}`);
  s = s.slice(0, i) + next + s.slice(j);
};

// ---- the header: what a whole-run case is driven through now
rep(` * the compose crawl draws its other fixtures (./workbench-compose.js composeViews).
 *`, ` * the compose crawl draws its other fixtures (./workbench-compose.js composeViews).
 *
 * A whole-run case (derive.call root) is driven the same way from the run bar's Derive: the whole run kept, and the
 * declaration read proposed for what produced the run's outcome (the root's call that reached the capability the run's
 * output names, with its derivation kept pending; the root's own declaration when the output names none), never the
 * root's when the run has a producer; that read cancelled and proposed again from the composition itself; approved from
 * the review's own step; applied (the derivation with its scenario and cards, or the declaration alone) with the capture
 * kept; and that declaration promoted.
 *`);

// ---- the catalog a whole-run case needs: the capability its declaration is, and what that call called
rep(`  const derived = shown.find((x) => x.cursor === c.derive.call);
  const callees = [...new Set(shown.filter((x) => x.parent === c.derive.call).map((x) => x.capabilityId))];`,
  `  // The call derived from: the case's own, or for a whole run the root's call its declaration is expected from (none
  // when the declaration is the root's own).
  const from = c.derive.call === 'root' ? c.expect.declaration.call : c.derive.call;
  const derived = from === undefined ? undefined : shown.find((x) => x.cursor === from);
  const callees = from === undefined ? [] : [...new Set(shown.filter((x) => x.parent === from).map((x) => x.capabilityId))];`);

// ---- a pursuit may answer the case's own output
rep(`  /** Pursue the objective as OV3 does, its run carrying a script: the run's id, once it ended. @param {string} label @param {string} objective @param {any[]} script */
  const pursue = async (label, objective, script) => {
    owner.fake.planRuns({ script, retained: 'complete' });`,
  `  /** Pursue the objective as OV3 does, its run carrying a script and, when the case keeps one, answering its output: the run's id, once it ended. @param {string} label @param {string} objective @param {any[]} script @param {Record<string, unknown>} [output] */
  const pursue = async (label, objective, script, output) => {
    owner.fake.planRuns({ script, retained: 'complete', ...(output ? { given: output } : {}) });`);

// ---- the whole-run case: its start
span(`  /** The entire-run variant of the same rendered-form crawl. No declaration or promotion run is needed to keep`, `    const tab = paths.networkRun(first.runId);
    const top = await expect(b,L('the orchestration'),paths.withQuery(tab,{tab:'orchestration'}),200);
    const defaultRoot`,
  `  /** The entire-run variant of the same rendered-form crawl: the whole run kept, and its declaration read from what
   * produced the run's outcome (the case's expect.declaration, computed again here from its events and output).
   * @param {any} c */
  const driveRoot = async (c) => {
    const L = (/** @type {string} */ s) => \`orchestration case \${c.caseId}: \${s}\`;
    // The declaration's pinned source: the case's own, or the clone case it names. Fixture data: no frozen-replay claim.
    const src = c.promotion.source ?? cases.find((x) => x.caseId === c.promotion.sourceCase)?.source;
    assert.ok(src, L('the case pins the declaration its composition reads'));
    const restore = setUp(owner.fake, c, { source: src });
    const want = c.expect.declaration;
    const shown=callsShown(c.events);
    // What the events and the output show, computed here: the root's last call that reached what the output names at
    // the policy's pointer; none when the output names no capability the root called.
    const named = workbenchPolicy.retained.producerPointer.split('/').slice(1).reduce((/** @type {any} */ at, /** @type {string} */ key) => (at && typeof at === 'object' ? at[key] : undefined), c.run.output);
    const producing = shown.filter((x) => x.parent === null && x.capabilityId === named).at(-1);
    const evidenceAgrees = producing ? producing.capabilityId === want.capabilityId && producing.cursor === want.call : want.capabilityId === c.expect.capabilityId && want.call === undefined;
    /** The read pending for the declaration the case expects, its derivation beside it when it is a call's. @param {any} d */
    const pendingAsExpected = (d) => d.import?.capabilityId === want.capabilityId && (want.call === undefined ? !d.derivation : d.derivation?.call === want.call && d.derivation.runId === first.runId && d.derivation.capabilityId === want.capabilityId);
    clock.t += 60 * 60 * 1000; // Independent case; do not consume the preceding case's admission allowance.
    const first = await pursue(L('the pursuit'),c.run.objective,c.events,c.run.output);
`);

// ---- the sheet names the declaration; the post keeps it pending
rep(`    const derivedWithoutAdmission=owner.fake.admissions.length===admissionsBefore&&!!capture&&capture.source.runId===first.runId&&capture.run.root.capabilityId===c.expect.capabilityId&&doc.import?.capabilityId===c.expect.capabilityId&&!doc.derivation&&!doc.candidate.source&&!doc.candidate.scenario&&doc.candidate.cards.length===0;`,
  `    const derivedWithoutAdmission=owner.fake.admissions.length===admissionsBefore&&!!capture&&capture.source.runId===first.runId&&capture.run.root.capabilityId===c.expect.capabilityId&&pendingAsExpected(doc)&&!doc.candidate.source&&!doc.candidate.scenario&&doc.candidate.cards.length===0;
    const sheetNamesDeclaration=offered?.capabilityId===want.capabilityId&&sheet.page.text.includes(want.capabilityId);`);
rep(`    // Open every nested card through its own rendered navigation. Each occurrence has a cursor, even when the
    // capability and invoking operation are repeated; no capability-name set can satisfy this relation.
    const shown=callsShown(c.events);
`, `    // Open every nested card through its own rendered navigation. Each occurrence has a cursor, even when the
    // capability and invoking operation are repeated; no capability-name set can satisfy this relation.
`);

// ---- the read cancelled and proposed again from the composition; approved from the review; applied
span(`    // The existing declaration import and promotion stay available beside the complete retained run.`, `    const kept=(await owner.app.content.list('composition-revisions'))`,
  `    // A read that ended is proposed again from the composition itself (its review's own step): the same declaration, no
    // other composition, the capture as it was, nothing admitted.
    const firstRead=restored.import;
    const panel=await expect(b,L('the OV3 panel at the pending read'),paths.withQuery(at,{panel:'ov3'}),200);
    await submit(b,L('cancel the pending read'),panel,paths.conversation(firstRead.conversationId),{intent:'cancel',turn:firstRead.turnId});
    const ended=await expect(b,L('review, its read ended'),paths.composeReview(id),200);
    const reproposed=await submit(b,L('propose the declaration read again'),ended,at,{intent:'compose-derive'});
    const saved=(await stored()).find((x)=>x.compositionId===id);
    const proposedAgain=noticeIn(reproposed.location)==='act-proposed'&&compositionIn(reproposed.location)===id&&same(saved.candidate,restored.candidate)&&pendingAsExpected(saved)&&saved.import.turnId!==firstRead.turnId&&(await stored()).length===countBefore&&owner.fake.admissions.length===admissionsBefore;
    const declarationFromProducer=evidenceAgrees&&sheetNamesDeclaration&&proposedAgain;
    const pending=saved.import;
    assert.ok(pending,L('the declaration read is proposed'));
    // The review says what stands before the promotion and leads to it: the read is approved from its step.
    const waiting=await expect(b,L('review, its read pending'),paths.composeReview(id),200);
    owner.fake.planRuns({given:{capabilityId:src.capabilityId,documentInstalled:true,documentDigest:src.documentDigest,document:src.document}});
    const read=await approveRead(drive,L('approve the declaration read'),waiting,id,pending);
    assert.equal(read.notice,'admitted',L('the declaration read is admitted by approval'));
    await settle(L('the declaration read'),pending.conversationId);
    owner.fake.planRuns();
    const band=await expect(b,L('the declaration read completed'),at,200);
    // A call's declaration is applied with its scenario and cards (the derivation); the root's own, alone.
    const applied=await submit(b,L('apply the declaration'),band,at,{intent:want.call===undefined?'compose-import-apply':'compose-derive-apply'});
    const imported=(await stored()).find((x)=>x.compositionId===id);
    const called=want.call===undefined?[]:[...new Set(shown.filter((x)=>x.parent===want.call).map((x)=>x.capabilityId))].filter((x)=>x!==want.capabilityId);
    const producerGraph=want.call===undefined?undefined:graphs.find((/** @type {any} */ e)=>e.payload.rootExecutionId===producing?.rootExecutionId)?.payload;
    const producerOperations=producerGraph?producerGraph.cells.filter((/** @type {any} */ x)=>producerGraph.cells.some((/** @type {any} */ p)=>p.kind==='scenario'&&p.cellId===x.parentCellId)&&x.kind!=='scenario').length:0;
    const scenario=imported.candidate.scenario;
    const sourceApplied=noticeIn(applied.location)===(want.call===undefined?'card-placed':'composition-derived')&&imported.candidate.source?.capabilityId===want.capabilityId&&same(imported.candidate.source?.document,src.document)&&imported.candidate.source?.capabilityRevision===src.capabilityRevision&&imported.candidate.source?.documentDigest===src.documentDigest&&!imported.import&&!imported.derivation&&imported.candidate.cards.length===1+called.length
      &&(want.call===undefined?!scenario:scenario?.derivedFrom.runId===first.runId&&scenario.derivedFrom.call===want.call&&scenario.operations.length===producerOperations&&same([...new Set(scenario.operations.filter((/** @type {any} */ o)=>o.claim).map((/** @type {any} */ o)=>o.claim.capabilityId))].sort(),[...new Set(shown.filter((x)=>x.parent===want.call).map((x)=>x.capabilityId))].sort()));
`);
rep(`    const admissionsBefore=owner.fake.admissions.length;
    const derived=await submit(b,L('derive the entire run')`, `    const admissionsBefore=owner.fake.admissions.length;
    const countBefore=(await stored()).length+1;
    const derived=await submit(b,L('derive the entire run')`);

// ---- the promotion carries the declaration the case expects
rep(`    const promotionPrepared=noticeIn(proposed.location)==='act-proposed'&&request?.candidate.revision===imported.candidate.revision`,
  `    const promotionPrepared=noticeIn(proposed.location)==='act-proposed'&&request?.candidate.source?.capabilityId===want.capabilityId&&request?.candidate.revision===imported.candidate.revision`);
rep(`derivedWithoutAdmission,hierarchyDrawn,stepsAndFlowDrawn,bindingTruth,historyWhole,sourceApplied,capturePreserved,promotionPrepared,semanticEditInvalidates,promotionAdmitted,duplicateSingle,resultDrawn});
    restore();`,
  `derivedWithoutAdmission,declarationFromProducer,hierarchyDrawn,stepsAndFlowDrawn,bindingTruth,historyWhole,sourceApplied,capturePreserved,promotionPrepared,semanticEditInvalidates,promotionAdmitted,duplicateSingle,resultDrawn});
    restore();`);

fs.writeFileSync(f, s);
console.log('crawl ok');
