// @ts-check
/**
 * Compose orchestrations in the shared crawl (docs/compose-orchestration-plan.md 7.4, 9; flight
 * frontier-compose-orchestration-f1-20261115): every derivation case of test/fixtures/composition-promotion-cases is driven
 * through what a person sees and does, the rendered pages and forms only, against the declared API fake whose runs carry
 * the case's own events (sfx-api-fake.js RunPlan script): an OV3 objective approved, its turn's link to the run's
 * Orchestration tab, every card opened by its rendered link and the derived call's steps shown, the derive sheet from
 * the run bar's Derive and its post, the declaration read approved in the composition's OV3 panel (a turn of its own
 * conversation, the approval answering back to the composition) and the derivation applied, the composition's
 * scenario, an operation inspected, the outline and the review, the claims compared with the run and with a run whose
 * call differs, a claimed card kept, the promotion proposed, the segment removed (a change of meaning: the earlier
 * preparation is refused at approval), undone, proposed again, approved, and its answer drawn. The states no run or read
 * of the fake can be made to reach (a tree cut at its bound, a run that called nothing, one still running, an events
 * read unavailable, a comparison with nothing to compare) are drawn through the real views from the case's own data, as
 * the compose crawl draws its other fixtures (./workbench-compose.js composeViews).
 *
 * A whole-run case (derive.call root) is driven the same way from the run bar's Derive: the whole run kept, and the
 * declaration read proposed for what produced the run's outcome (the root's call that reached the capability the run's
 * output names, with its derivation kept pending; the root's own declaration when the output names none), never the
 * root's when the run has a producer; that read cancelled and proposed again from the composition itself; approved from
 * the review's own step; applied (the derivation with its scenario and cards, or the declaration alone) with the capture
 * kept; and that declaration promoted.
 *
 * The facts (contracts/observed/compose-orchestration.schema.json screens) are measured here on the page each step
 * drew (the context its view was drawn from, and the words in its markup) against what the case states and what its
 * events show, computed independently below; never by restating a schema rule. The case's data selects everything: the
 * same observations evaluate every case.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { endpoints } from '../../src/policy/endpoints.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { candidateDigest } from '../../src/lib/composition.js';
import { runCalls } from '../../src/lib/run-calls.js';
import { orchestrationView } from '../../src/lib/orchestration-view.js';
import { identityMapping } from './composition-promotion.js';
import { compositionIn, linksIn, noticeIn } from './workbench-compose.js';
import { approveRead, inline, readsFor } from './workbench-compose-promotion.js';
import { workbenchForm } from './workbench-forms.js';
import composeCopy from '../../src/content/workbench-compose.json' with { type: 'json' };

const paths = workbenchPaths(endpoints.adminWorkbench);
const declared = workbenchPolicy.compose.promotion;
const kinds = workbenchPolicy.compose.callKinds;
const INVOKED = 'nested-capability-invocation.v1';
const GRAPH = 'execution-graph-captured.v1';
const sha = (/** @type {string} */ t) => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
/** The operation a cell names: what follows cell:<altitude>:. @param {string} cellId */
const opOf = (cellId) => cellId.split(':').slice(2).join(':');
/** Equal as JSON. @param {unknown} a @param {unknown} b */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** The conversation a path names. @param {string} location */
const conversationIn = (location) => /** @type {string} */ (/\/c\/(c[0-9a-z]{12})(?:[/?]|$)/.exec(location)?.[1]);

/** Every case of the directory. */
const allCases = () => {
  const dir = new URL('../fixtures/composition-promotion-cases/', import.meta.url);
  return fs.readdirSync(dir).filter((n) => n.endsWith('.json')).sort().map((n) => JSON.parse(fs.readFileSync(new URL(n, dir), 'utf8')));
};
/** The derivation cases (workbench/composition-promotion-case v2's second form: a run's events and the call derived from). */
export const derivationCases = () => allCases().filter((c) => 'events' in c);

/**
 * What the case's events show, computed here, independently of src/lib/run-calls.js: every call in cursor order with its
 * parent call, the operation that made it (its local name in its caller), the capability it reached and the word its
 * kind is drawn with (policy/workbench compose.callKinds over the calling cell's port, as the caller's kept graph names
 * it; the port itself when no kind maps it).
 * @param {any[]} events
 */
export function callsShown(events) {
  const invocations = events.filter((e) => e.kind === INVOKED).sort((a, b) => a.cursor - b.cursor);
  const root = events.find((e) => e.kind === 'run.admitted')?.payload.capability.subject;
  const byRoot = new Map(invocations.map((e) => [e.payload.rootExecutionId, e]));
  const graphs = new Map(events.filter((e) => e.kind === GRAPH).map((e) => [e.payload.rootExecutionId, e.payload]));
  return invocations.map((e) => {
    const parent = byRoot.get(e.payload.parentRootExecutionId);
    const caller = parent ? parent.payload.capabilityId : root;
    const op = opOf(e.payload.invokingCellId);
    const local = op.startsWith(`${caller}.`) ? op.slice(caller.length + 1) : op;
    const cell = graphs.get(e.payload.parentRootExecutionId)?.cells.find((/** @type {any} */ x) => x.cellId === e.payload.invokingCellId);
    const port = typeof cell?.authorityId === 'string' ? cell.authorityId.replace(/^operation:/, '') : undefined;
    const kind = port === undefined ? undefined : kinds.platforms[port];
    const word = port === undefined ? undefined : kind !== undefined && kinds.kinds[kind] ? kinds.kinds[kind].word : port;
    return { cursor: e.cursor, parent: parent ? parent.cursor : null, capabilityId: e.payload.capabilityId, local, word, rootExecutionId: e.payload.rootExecutionId };
  });
}

/**
 * The catalog rows and declared reads the case needs, added to the fake (the person's own catalog lists every capability
 * a derived card pins, CC3); returns what restores the fake.
 * @param {any} fake @param {any} c the derivation case @param {any} source the clone case its pinned source comes from
 */
function setUp(fake, c, source) {
  const before = fake.catalog();
  const shown = callsShown(c.events);
  // The call derived from: the case's own, or for a whole run the root's call its declaration is expected from (none
  // when the declaration is the root's own).
  const from = c.derive.call === 'root' ? c.expect.declaration.call : c.derive.call;
  const derived = from === undefined ? undefined : shown.find((x) => x.cursor === from);
  const callees = from === undefined ? [] : [...new Set(shown.filter((x) => x.parent === from).map((x) => x.capabilityId))];
  const row = (/** @type {string} */ id) => ({ capabilityId: id, namespaceId: 'sidefx:capabilities', definitionDigest: `sha256:${sha(`pin:${id}`)}`, name: id, scenarioCount: 1, circuitAvailable: true });
  const ids = [...new Set([declared.import.capability, declared.promote.capability, source.source.capabilityId, ...(derived ? [derived.capabilityId] : []), ...callees])];
  const rows = (Array.isArray(before) ? before : []).filter((/** @type {any} */ r) => !ids.includes(r.capabilityId));
  fake.setCatalog([...rows, ...ids.map(row)]);
  const importSchema = { type: 'object', additionalProperties: false, required: ['capabilityId', 'namespaceId'], properties: { capabilityId: { type: 'string', minLength: 1 }, namespaceId: { type: 'string', minLength: 1 } } };
  fake.setDeclaredReads(declared.import.capability, readsFor(declared.import.capability, 700, { id: 'read-declared-capability-document-request.v1', schema: importSchema }, null));
  fake.setDeclaredReads(declared.promote.capability, readsFor(declared.promote.capability, 5253218, { id: 'composition-promotion-request.v1', schema: inline('workbench/compose/promotion-request.schema.json') }, { id: 'composition-promotion-result.v1' }));
  const src = source.source;
  const input = src.document.contracts.find((/** @type {any} */ k) => k.id === src.document.cli.input.contract);
  const outcome = src.document.scenarios.find((/** @type {any} */ s) => s.root)?.outcomeContract;
  fake.setDeclaredReads(src.capabilityId, readsFor(src.capabilityId, Number(src.capabilityRevision), { id: input.id, schema: input.schema }, { id: outcome }));
  return () => {
    fake.setCatalog(before);
    for (const id of [declared.import.capability, declared.promote.capability, src.capabilityId]) fake.setDeclaredReads(id, null);
  };
}

/**
 * @param {import('./workbench-compose.js').ComposeDrive & {facts?: any[]}} drive
 * @returns {Promise<Map<string, Record<string, any>>>} each case's screen facts, by its id
 */
export async function driveOrchestration(drive) {
  const { owner, clock, b, expect, submit, postBody, stored, views } = drive;
  /** @type {Map<string, Record<string, any>>} */
  const facts = new Map();
  const cases = allCases();
  const conversations = async () => (await owner.app.content.list('workbench')).map((/** @type {any} */ r) => r.doc);
  /** The context the last page was drawn from. */
  const drawn = () => views.last()?.ctx?.data;
  const settle = async (/** @type {string} */ label, /** @type {string} */ conversationId) => {
    for (let i = 0; i < 8; i++) {
      clock.t += (workbenchPolicy.stateCacheSeconds + 1) * 1000;
      const state = await expect(b, `${label}: poll ${i}`, paths.state(conversationId), 200);
      if (JSON.parse(state.text).turns.every((/** @type {any} */ x) => x.terminal)) return;
    }
  };
  /** Approve a turn through its rendered card. @param {string} label @param {string} conversationId @param {string} turnId */
  const approve = async (label, conversationId, turnId) => {
    const at = paths.conversation(conversationId);
    const page = await expect(b, `${label}: the conversation`, at, 200);
    const done = await submit(b, label, page, at, { intent: 'approve', turn: turnId });
    return { notice: noticeIn(done.location), page: done.page, approvalPage: page };
  };
  /** Pursue the objective as OV3 does, its run carrying a script and, when the case keeps one, answering its output: the run's id, once it ended. @param {string} label @param {string} objective @param {any[]} script @param {Record<string, unknown>} [output] */
  const pursue = async (label, objective, script, output) => {
    owner.fake.planRuns({ script, retained: 'complete', ...(output ? { given: output } : {}) });
    const home = await expect(b, `${label}: the workbench`, paths.home(), 200);
    const started = await submit(b, `${label}: the objective`, home, paths.home(), { intent: 'objective' }, { set: { objective } });
    const conversationId = conversationIn(started.location);
    const turn = (await conversations()).find((x) => x.conversationId === conversationId)?.turns.at(-1);
    const ran = await approve(`${label}: approve`, conversationId, turn.turnId);
    assert.equal(ran.notice, 'admitted', `${label}: the objective is admitted by its approval`);
    await settle(label, conversationId);
    owner.fake.planRuns();
    const runId = (await conversations()).find((x) => x.conversationId === conversationId)?.turns.at(-1)?.runId;
    assert.ok(runId, `${label}: the turn keeps its run`);
    return { conversationId, runId };
  };
  /** Follow a link the page renders: the first whose path and query hold every entry. @param {string} label @param {{text: string}} page @param {string} path @param {Record<string, string>} has */
  const follow = async (label, page, path, has) => {
    const href = linksIn(page.text).find((h) => {
      const u = new URL(h, 'http://page.invalid');
      return u.pathname === path && Object.entries(has).every(([k, v]) => u.searchParams.get(k) === v);
    });
    assert.ok(href, `${label}: the page links to ${path} with ${JSON.stringify(has)} (it links to ${linksIn(page.text).filter((h) => h.startsWith(path)).join(', ')})`);
    return { href: /** @type {string} */ (href), page: await expect(b, label, /** @type {string} */ (href), 200) };
  };
  /** A GET form the page renders, posted as a browser does: its fields in the URL. @param {string} label @param {{text: string}} page @param {string} action @param {Record<string, string>} match @param {Record<string, string>} set */
  const ask = async (label, page, action, match, set) => {
    const fields = workbenchForm(page.text, action, match);
    assert.ok(fields, `${label}: the page renders the form ${JSON.stringify(match)} on ${action}`);
    for (const [k, v] of Object.entries(set)) fields.set(k, v);
    return expect(b, label, `${action}?${fields}`, 200);
  };

  /** The entire-run variant of the same rendered-form crawl: the whole run kept, and its declaration read from what
   * produced the run's outcome (the case's expect.declaration, computed again here from its events and output).
   * @param {any} c */
  const driveRoot = async (c) => {
    const L = (/** @type {string} */ s) => `orchestration case ${c.caseId}: ${s}`;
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
    const tab = paths.networkRun(first.runId);
    const top = await expect(b,L('the orchestration'),paths.withQuery(tab,{tab:'orchestration'}),200);
    const defaultRoot = drawn()?.run?.orchestration?.work === 'root';
    const rootLinks = linksIn(top.text).filter((h) => { const u=new URL(h,'http://page.invalid'); return u.pathname===tab&&u.searchParams.get('derive')==='root'; });
    const child = callsShown(c.events)[0];
    const childSheet = await follow(L('the explicit child sheet'),top,tab,{derive:String(child.cursor)});
    const childKept = drawn()?.run?.orchestration?.derive?.call===child.cursor && childSheet.page.text.includes(child.capabilityId);
    const sheet = await follow(L('the entire-run sheet'),top,tab,{derive:'root'});
    const offered=drawn()?.run?.orchestration?.derive;
    const graphs=c.events.filter((/** @type {any} */ e)=>e.kind===GRAPH);
    const expectedOperations=graphs.reduce((/** @type {number} */ n,/** @type {any} */ e)=>n+e.payload.cells.filter((/** @type {any} */ x)=>e.payload.cells.some((/** @type {any} */ p)=>p.kind==='scenario'&&p.cellId===x.parentCellId)&&x.kind!=='scenario').length,0);
    const admissionsBefore=owner.fake.admissions.length;
    const countBefore=(await stored()).length+1;
    const derived=await submit(b,L('derive the entire run'),sheet.page,paths.compose(),{intent:'compose-derive',call:'root'},{set:{title:c.run.objective.slice(0,workbenchPolicy.compose.titleMaxChars)}}).catch((error)=>{throw new Error(`${error.message}\n${JSON.stringify(owner.app.logs().slice(-4))}`,{cause:error});});
    assert.equal(noticeIn(derived.location),'act-proposed',L('the whole capture is kept and its declaration read is proposed'));
    const id=compositionIn(derived.location),at=paths.composition(id);
    const doc=(await stored()).find((x)=>x.compositionId===id);
    const capture=structuredClone(doc.candidate.runCapture);
    const initialData=drawn();
    const derivedWithoutAdmission=owner.fake.admissions.length===admissionsBefore&&!!capture&&capture.source.runId===first.runId&&capture.run.root.capabilityId===c.expect.capabilityId&&pendingAsExpected(doc)&&!doc.candidate.source&&!doc.candidate.scenario&&doc.candidate.cards.length===0;
    const sheetNamesDeclaration=offered?.capabilityId===want.capabilityId&&sheet.page.text.includes(want.capabilityId);

    // Open every nested card through its own rendered navigation. Each occurrence has a cursor, even when the
    // capability and invoking operation are repeated; no capability-name set can satisfy this relation.
    const seen=new Map();
    const queue=[at],visited=new Set([at]);
    let words=true,ordered=true;
    while(queue.length) {
      const href=/** @type {string} */(queue.shift());
      const page=await expect(b,L(`captured hierarchy ${href}`),href,200);
      const view=drawn()?.runCapture?.orchestration;
      if(!view) break;
      const cards=new Map(view.cards.map((/** @type {any} */ x)=>[x.key,x]));
      for(const card of view.cards) {
        if(!card.open) continue;
        const cursors=card.rows.flatMap((/** @type {any} */ r)=>r.calls.map((/** @type {any} */ x)=>x.cursor));
        ordered&&=card.steps||cursors.every((/** @type {number} */ x,/** @type {number} */ i)=>i===0||cursors[i-1]<x);
        for(const row of card.rows) for(const x of row.calls) {
          const reached=cards.get(String(x.cursor));
          seen.set(x.cursor,{parent:card.key==='root'?null:Number(card.key),local:row.local,capabilityId:reached?.capabilityId});
          words&&=page.text.includes(row.local)&&(!reached||page.text.includes(reached.capabilityId));
        }
      }
      for(const card of view.cards.filter((/** @type {any} */ x)=>!x.open&&x.inside>0)) {
        const next=linksIn(page.text).find((h)=>{const u=new URL(h,'http://page.invalid');return u.pathname===at&&u.searchParams.get('open')===card.key&&!u.searchParams.has('steps');});
        if(next&&!visited.has(next)){visited.add(next);queue.push(next);}
      }
    }
    const hierarchyDrawn=ordered&&words&&shown.every((x)=>{const kept=seen.get(x.cursor);return kept&&kept.parent===x.parent&&kept.local===x.local&&kept.capabilityId===x.capabilityId;})&&seen.size===shown.length;
    const rootPage=await expect(b,L('captured root'),at,200);
    const stepped=await follow(L('captured root steps'),rootPage,at,{steps:'root'});
    const root=drawn()?.runCapture?.orchestration?.cards.find((/** @type {any} */ x)=>x.key==='root');
    const sourceRootGraph=c.events.find((/** @type {any} */ e)=>e.kind===GRAPH&&e.payload.rootExecutionId===capture.run.root.rootExecutionId)?.payload;
    const sourceOps=sourceRootGraph.cells.filter((/** @type {any} */ x)=>sourceRootGraph.cells.some((/** @type {any} */ p)=>p.kind==='scenario'&&p.cellId===x.parentCellId)&&x.kind!=='scenario');
    const rowAt=new Map((root?.rows??[]).map((/** @type {any} */ x,/** @type {number} */ i)=>[x.operationId,i]));
    const stepsAndFlowDrawn=!!root?.steps&&sourceOps.every((/** @type {any} */ x)=>rowAt.has(opOf(x.cellId)))
      &&sourceRootGraph.edges.filter((/** @type {any} */ x)=>x.kind==='sequence'&&rowAt.has(opOf(x.from.cellId))&&rowAt.has(opOf(x.to.cellId))).every((/** @type {any} */ x)=>Number(rowAt.get(opOf(x.from.cellId)))<Number(rowAt.get(opOf(x.to.cellId))))
      &&same(drawn()?.runCapture?.capture.flow,capture.flow)&&same(drawn()?.runCapture?.capture.graphs,capture.graphs)
      &&stepped.page.text.includes(capture.source.eventsDigest)&&stepped.page.text.includes(capture.flow.at(-1).edgeId)&&stepped.page.text.includes(composeCopy.runCapture.details);
    const bindingTruth=initialData?.runCapture?.capture.bindingState==='flow-only'&&derived.page.text.includes(composeCopy.runCapture.flowOnly)&&initialData.ov3!==undefined;
    const undone=await submit(b,L('undo capture'),derived.page,at,{intent:'compose-undo'});
    const empty=(await stored()).find((x)=>x.compositionId===id);
    const redone=await submit(b,L('redo capture'),undone.page,at,{intent:'compose-redo'});
    const restored=(await stored()).find((x)=>x.compositionId===id);
    const historyWhole=noticeIn(undone.location)==='undone'&&!empty.candidate.runCapture&&noticeIn(redone.location)==='redone'&&same(restored.candidate.runCapture,capture)&&restored.candidate.digest===doc.candidate.digest;
    // A read that ended is proposed again from the composition itself (its review's own step): the same declaration, no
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
    const kept=(await owner.app.content.list('composition-revisions')).map((/** @type {any} */ r)=>r.doc).find((r)=>r.compositionId===id&&r.candidate.revision===imported.candidate.revision);
    let capturePreserved=same(imported.candidate.runCapture,capture)&&same(kept?.candidate.runCapture,capture)&&candidateDigest(imported.candidate)===imported.candidate.digest;
    const target=c.promotion.target.capabilityId;
    let review=await expect(b,L('review captured run and declaration'),paths.composeReview(id),200);
    const proposed=await submit(b,L('propose promotion'),review,at,{intent:'compose-promote'},{set:{target}});
    const firstPromotion=(await stored()).find((x)=>x.compositionId===id).promotion;
    const request=(await conversations()).find((x)=>x.conversationId===firstPromotion.conversationId)?.turns.find((/** @type {any} */ t)=>t.turnId===firstPromotion.turnId)?.invocation?.body.input;
    const promotionPrepared=noticeIn(proposed.location)==='act-proposed'&&request?.candidate.source?.capabilityId===want.capabilityId&&request?.candidate.revision===imported.candidate.revision&&request?.candidate.digest===imported.candidate.digest&&same(request?.candidate.source?.document,src.document)&&request?.candidate.source?.documentDigest===src.documentDigest&&request?.target.capabilityId===target;
    capturePreserved&&=same((await stored()).find((x)=>x.compositionId===id).candidate.runCapture,capture);
    const card=imported.candidate.cards[0];
    const removed=await postBody(b,L('remove the source card'),review,at,{intent:'compose-remove',at:String(imported.candidate.revision),card:card.id});
    const stale=await approve(L('approve the promotion prepared before the edit'),firstPromotion.conversationId,firstPromotion.turnId);
    const changed=(await stored()).find((x)=>x.compositionId===id);
    const semanticEditInvalidates=noticeIn(removed.location)==='card-removed'&&stale.notice==='conflict'&&same(changed.candidate.runCapture,capture);
    await submit(b,L('undo the source card removal'),removed.page,at,{intent:'compose-undo'});
    const back=(await stored()).find((x)=>x.compositionId===id);
    capturePreserved&&=same(back.candidate.runCapture,capture)&&back.candidate.digest===imported.candidate.digest;
    review=await expect(b,L('review restored candidate'),paths.composeReview(id),200);
    const again=await submit(b,L('propose promotion again'),review,at,{intent:'compose-promote'},{set:{target}});
    const promotion=(await stored()).find((x)=>x.compositionId===id).promotion;
    const result={contractId:'composition-promotion-result.v1',status:'PROMOTED',principalId:request.principalId,compositionId:id,
      candidate:{revision:promotion.revision,digest:promotion.digest},source:{capabilityId:src.capabilityId,namespaceId:src.namespaceId,capabilityRevision:src.capabilityRevision,documentDigest:src.documentDigest},
      target:{capabilityId:target,namespaceId:'sidefx:capabilities'},mapping:identityMapping(src.document,target),
      dsl:{digest:`sha256:${'4'.repeat(64)}`,bytes:1,text:`capability ${target}`},compiled:{status:'COMPILED'},
      proof:[{kind:'compiled-equivalence',passed:true,comparedNodes:1,differences:null},{kind:'installed-equivalence',passed:true,comparedNodes:1,differences:null}],
      proofCases:declared.proofCases,disposition:'COMMITTED',admission:{disposition:'COMMITTED'},installed:{documentInstalled:true,documentDigest:`sha256:${'5'.repeat(64)}`,capabilityRevision:'1'},isMcpTooling:true};
    owner.fake.planRuns({given:result});
    const beforePromotion=owner.fake.admissions.length;
    const admitted=await approve(L('approve the promotion'),promotion.conversationId,promotion.turnId);
    const promotionAdmitted=noticeIn(again.location)==='act-proposed'&&admitted.notice==='admitted'&&promotion.digest===back.candidate.digest;
    await submit(b,L('approve the promotion twice'),admitted.approvalPage,paths.conversation(promotion.conversationId),{intent:'approve',turn:promotion.turnId});
    const duplicateSingle=owner.fake.admissions.length===beforePromotion+1;
    await settle(L('the promotion'),promotion.conversationId);
    owner.fake.planRuns();
    review=await expect(b,L('the promotion result'),paths.composeReview(id),200);
    const after=(await stored()).find((x)=>x.compositionId===id);
    capturePreserved&&=same(after.candidate.runCapture,capture)&&after.candidate.digest===back.candidate.digest&&after.candidate.revision===back.candidate.revision;
    const resultDrawn=drawn()?.review?.admission?.result?.status==='PROMOTED'&&review.text.includes(target)&&same(drawn()?.runCapture?.capture,capture);
    facts.set(c.caseId,{rootDefault:defaultRoot&&rootLinks.length>=2&&childKept&&offered?.call==='root'&&offered.derivable&&offered.counts.executions===shown.length+1&&offered.counts.calls===shown.length&&offered.counts.operations===expectedOperations,derivedWithoutAdmission,declarationFromProducer,hierarchyDrawn,stepsAndFlowDrawn,bindingTruth,historyWhole,sourceApplied,capturePreserved,promotionPrepared,semanticEditInvalidates,promotionAdmitted,duplicateSingle,resultDrawn});
    restore();
  };

  for (const c of derivationCases()) {
    if(c.derive.call==='root'){await driveRoot(c);continue;}
    const L = (/** @type {string} */ s) => `orchestration case ${c.caseId}: ${s}`;
    const source = cases.find((x) => x.caseId === c.derive.sourceCase);
    assert.ok(source, L('the case names the clone case its source is pinned in'));
    const restore = setUp(owner.fake, c, source);
    const shown = callsShown(c.events);
    clock.t += (workbenchPolicy.declarationCacheSeconds + 1) * 1000;

    // ------------------------------------------------ the objective, pursued: its run carries the case's events
    const first = await pursue(L('the pursuit'), c.run.objective, c.events);
    const conversation = await expect(b, L('the conversation'), paths.conversation(first.conversationId), 200);
    const tab = paths.networkRun(first.runId);
    let view = await follow(L("the turn's orchestration"), conversation, tab, { tab: 'orchestration' });

    // Every card opened by its rendered link, breadth first: every call drawn, from the operation that made it, with its
    // kind, in order, leading to the card of the capability it reached.
    /** @type {Map<number, {local: string, word?: string, capabilityId?: string}>} */
    const seen = new Map();
    let ordered = true;
    let worded = true;
    const queue = [view.href];
    const visited = new Set([view.href]);
    while (queue.length) {
      const href = /** @type {string} */ (queue.shift());
      const page = await expect(b, L(`the orchestration at ${href}`), href, 200);
      // Measured on the page just drawn: the context its view was drawn from, and its words.
      const o = drawn()?.run?.orchestration;
      if (!o || !['ok', 'partial'].includes(o.state)) break;
      const cards = new Map(o.cards.map((/** @type {any} */ k) => [k.key, k]));
      for (const card of o.cards) {
        if (!card.open) continue;
        const cursors = card.rows.flatMap((/** @type {any} */ r) => r.calls.map((/** @type {any} */ x) => x.cursor));
        ordered &&= card.steps || cursors.every((x, i) => i === 0 || cursors[i - 1] < x);
        for (const r of card.rows) {
          for (const x of r.calls) {
            const reached = cards.get(String(x.cursor));
            seen.set(x.cursor, { local: r.local, word: r.kind?.word, capabilityId: reached?.capabilityId });
            worded &&= page.text.includes(r.local) && (!reached || page.text.includes(reached.capabilityId));
          }
        }
      }
      for (const card of o.cards.filter((/** @type {any} */ k) => !k.open && k.inside > 0)) {
        const next = linksIn(page.text).find((h) => {
          const u = new URL(h, 'http://page.invalid');
          return u.pathname === tab && u.searchParams.get('open') === card.key && !u.searchParams.has('derive') && !u.searchParams.has('steps');
        });
        if (next && !visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    const orchestrationDrawn = ordered && worded && shown.every((x) => {
      const s = seen.get(x.cursor);
      return !!s && s.local === x.local && s.capabilityId === x.capabilityId && (x.word === undefined || s.word === x.word);
    });

    // The derived call's own operations, with its steps shown: opened, then its steps link.
    const opened = await expect(b, L('the orchestration'), paths.withQuery(tab, { tab: 'orchestration', open: String(c.derive.call) }), 200);
    view = await follow(L('show the steps of the derived call'), opened, tab, { tab: 'orchestration', steps: String(c.derive.call) });
    const stepped = drawn()?.run?.orchestration?.cards.find((/** @type {any} */ k) => k.key === String(c.derive.call));
    const stepsInOrder = !!stepped && stepped.steps && same(stepped.rows.map((/** @type {any} */ r) => r.local), c.expect.operations) && c.expect.operations.every((/** @type {string} */ op) => view.page.text.includes(op));
    // The outline in the canvas's place, its link the canvas's.
    await follow(L('the outline'), view.page, tab, { tab: 'orchestration', outline: '1' });
    const outlined = drawn()?.run?.orchestration?.outline === true;

    // ------------------------------------------------ derive: the run bar's Derive, its sheet, its post
    const top = await expect(b, L('the orchestration again'), paths.withQuery(tab, { tab: 'orchestration' }), 200);
    // The toolbar now offers the whole run; this case still exercises its explicit numeric call selector.
    const byDefault = drawn()?.run?.orchestration?.work === 'root';
    const sheet = await follow(L('the derive sheet'), top, tab, { tab: 'orchestration', derive: String(c.derive.call) });
    const offered = drawn()?.run?.orchestration?.derive;
    const proposed = await submit(b, L('derive'), sheet.page, paths.compose(), { intent: 'compose-derive', call: String(c.derive.call) }, { set: { title: c.run.objective.slice(0, workbenchPolicy.compose.titleMaxChars) } });
    assert.equal(noticeIn(proposed.location), 'act-proposed', L('the derivation proposes its declaration read'));
    const id = compositionIn(proposed.location);
    const at = paths.composition(id);
    let doc = (await stored()).find((d) => d.compositionId === id);
    const pending = doc?.derivation && doc.import ? { ...doc.import, derivation: doc.derivation } : null;
    assert.ok(pending, L('the composition keeps the derivation pending beside its import read'));
    // The read is a turn of the composition's own conversation (CD8, OD11), approved in its OV3 panel.
    const own = (await conversations()).find((x) => x.conversationId === pending.conversationId);
    assert.ok(doc.conversationId === pending.conversationId && own?.compositionId === id, L("the declaration read is a turn of the composition's own conversation"));
    const src = source.source;
    owner.fake.planRuns({ given: { capabilityId: src.capabilityId, documentInstalled: true, documentDigest: src.documentDigest, document: src.document } });
    const read = await approveRead(drive, L('approve the declaration read'), proposed.page, id, pending);
    assert.equal(read.notice, 'admitted', L('the declaration read is admitted by its approval'));
    await settle(L('the declaration read'), pending.conversationId);
    owner.fake.planRuns();
    const band = await expect(b, L('the composition, its derivation pending'), at, 200);
    const applied = await submit(b, L('apply the derivation'), band, at, { intent: 'compose-derive-apply' });
    assert.equal(noticeIn(applied.location), 'composition-derived', L('the derivation is applied'));
    doc = (await stored()).find((d) => d.compositionId === id);
    const scenario = doc.candidate.scenario;
    const derived = byDefault && !!offered && offered.derivable && !!scenario && doc.candidate.source?.capabilityId === c.expect.capabilityId && scenario.derivedFrom.runId === first.runId && scenario.derivedFrom.call === c.derive.call && doc.derivation === undefined && doc.import === undefined;

    // ------------------------------------------------ the composition: its operations in order, every call claimed
    const page = applied.page;
    const data = drawn();
    const ops = data?.scenario?.operations ?? [];
    const operationsInOrder = stepsInOrder && same(ops.map((/** @type {any} */ o) => o.local), c.expect.operations) && ops.every((/** @type {any} */ o, /** @type {number} */ i) => o.position === i + 1 && page.text.includes(o.local));
    const firstCallOf = (/** @type {string} */ local) => shown.filter((x) => x.parent === c.derive.call && x.local === local).sort((a, b2) => a.cursor - b2.cursor)[0];
    const claims = ops.filter((/** @type {any} */ o) => o.role === 'call');
    const claimsRendered = same(claims.map((/** @type {any} */ o) => ({ local: o.local, capabilityId: o.claim?.capabilityId })), c.expect.calls) && claims.every((/** @type {any} */ o) => {
      const call = firstCallOf(o.local);
      return !!call && o.claim.shownBy.runId === first.runId && o.claim.shownBy.call === call.cursor && page.text.includes(o.claim.capabilityId);
    });
    // An operation inspected by its row's link; the outline; the review.
    const call = claims[0];
    await follow(L('inspect a claimed call'), page, at, { inspect: 'operation', op: call.id });
    const inspected = drawn()?.operation;
    const inspectedWell = inspected?.id === call.id && inspected.claim?.capabilityId === call.claim.capabilityId && drawn()?.ov3 !== undefined;
    const outline = await follow(L('the outline'), page, at, { outline: '1' });
    const listed = drawn()?.outline === true && ops.every((/** @type {any} */ o) => outline.page.text.includes(o.local));
    const review = await expect(b, L('review'), paths.composeReview(id), 200);
    const reviewed = drawn()?.scenario;
    const claimsFromRun = claimsRendered && inspectedWell && listed && !!reviewed && same(reviewed.operations.filter((/** @type {any} */ o) => o.claim).map((/** @type {any} */ o) => o.claim.capabilityId), c.expect.calls.map((/** @type {any} */ x) => x.capabilityId)) && c.expect.calls.every((/** @type {any} */ x) => review.text.includes(x.capabilityId));

    // ------------------------------------------------ claims beside a run: the run itself, and a run whose call differs
    const compared = await ask(L('compare with the derivation run'), page, at, { compare: first.runId }, {});
    const sameRun = drawn()?.compare;
    const firstClaimed = firstCallOf(call.local);
    const elsewhere = [...new Set(shown.map((x) => x.capabilityId))].find((x) => x !== call.claim.capabilityId && x !== c.expect.capabilityId);
    const differing = c.events.map((/** @type {any} */ e) => (e.kind === INVOKED && e.cursor === firstClaimed?.cursor ? { ...e, payload: { ...e.payload, capabilityId: elsewhere } } : e));
    const second = await pursue(L('a pursuit whose call differs'), c.run.objective, differing);
    await ask(L('compare with the run that differs'), compared, at, { compare: first.runId }, { compare: second.runId });
    const otherRun = drawn()?.compare;
    const claimsCompared = sameRun?.state === 'ok' && sameRun.counts.equal === claims.length && sameRun.counts.differs === 0 && sameRun.counts.missing === 0
      && otherRun?.state === 'ok' && otherRun.claims.every((/** @type {any} */ x) => (x.id === call.id ? x.state === 'differs' && x.called?.capabilityId === elsewhere : x.state === 'equal'));

    // ------------------------------------------------ meaning: the digest covers the scenario
    const ops2 = scenario.operations;
    const digestCoversScenario = candidateDigest(doc.candidate) === doc.candidate.digest
      && candidateDigest({ ...doc.candidate, scenario: { ...scenario, operations: [ops2[1], ops2[0], ...ops2.slice(2)] } }) !== doc.candidate.digest;

    // ------------------------------------------------ a claimed card stays; the segment goes whole
    const claimed = call.claim.card;
    const cardPage = await follow(L('a claimed card, selected'), page, at, { card: claimed });
    const noRemove = workbenchForm(cardPage.page.text, at, { intent: 'compose-remove', card: claimed }) === null;
    const kept = await postBody(b, L('remove a claimed card (a post its page does not offer)'), cardPage.page, at, { intent: 'compose-remove', at: String(doc.candidate.revision), card: claimed });
    const stays = noticeIn(kept.location) === 'card-called' && (await stored()).find((d) => d.compositionId === id).candidate.digest === doc.candidate.digest;

    // ------------------------------------------------ promotion: proposed, the meaning changed, refused, undone, admitted
    const target = source.target.capabilityId;
    let reviewPage = await expect(b, L('review, to propose'), paths.composeReview(id), 200);
    const promote = await submit(b, L('propose promotion'), reviewPage, at, { intent: 'compose-promote' }, { set: { target } });
    assert.equal(noticeIn(promote.location), 'act-proposed', L('the promotion is proposed'));
    const firstPromotion = (await stored()).find((d) => d.compositionId === id).promotion;
    const segmentPage = await expect(b, L('the composition, to remove its segment'), at, 200);
    const removed = await submit(b, L('remove the segment'), segmentPage, at, { intent: 'compose-segment-remove' });
    const cleared = (await stored()).find((d) => d.compositionId === id);
    const removedWhole = noticeIn(removed.location) === 'segment-removed' && cleared.candidate.scenario === undefined && same(cleared.candidate.cards, doc.candidate.cards) && same(cleared.candidate.source, doc.candidate.source);
    const stale = await approve(L('approve the promotion prepared before the change'), firstPromotion.conversationId, firstPromotion.turnId);
    const semanticEditInvalidates = removedWhole && stale.notice === 'conflict';
    const undone = await submit(b, L('undo the removal'), removed.page, at, { intent: 'compose-undo' });
    const back = (await stored()).find((d) => d.compositionId === id);
    const segmentsWhole = noRemove && stays && removedWhole && noticeIn(undone.location) === 'undone' && same(back.candidate.scenario?.operations.map((/** @type {any} */ o) => [o.id, o.operationId, o.claim?.card]), scenario.operations.map((/** @type {any} */ o) => [o.id, o.operationId, o.claim?.card]));
    reviewPage = await expect(b, L('review, to propose again'), paths.composeReview(id), 200);
    const again = await submit(b, L('propose promotion again'), reviewPage, at, { intent: 'compose-promote' }, { set: { target } });
    const promotion = (await stored()).find((d) => d.compositionId === id).promotion;
    const request = (await conversations()).find((x) => x.conversationId === promotion.conversationId)?.turns.find((/** @type {any} */ x) => x.turnId === promotion.turnId)?.invocation?.body.input;
    const result = {
      contractId: 'composition-promotion-result.v1', status: 'PROMOTED', principalId: request?.principalId ?? null, compositionId: id,
      candidate: { revision: promotion.revision, digest: promotion.digest }, source: { capabilityId: src.capabilityId, namespaceId: src.namespaceId, capabilityRevision: back.candidate.source.capabilityRevision, documentDigest: src.documentDigest },
      target: { capabilityId: target, namespaceId: declared.promote.namespace }, mapping: identityMapping(src.document, target),
      dsl: { digest: `sha256:${'4'.repeat(64)}`, bytes: 1, text: `capability ${target}` }, compiled: { status: 'COMPILED' },
      proof: [{ kind: 'compiled-equivalence', passed: true, comparedNodes: 1, differences: null }, { kind: 'installed-equivalence', passed: true, comparedNodes: 1, differences: null }],
      proofCases: declared.proofCases, disposition: 'COMMITTED', admission: { disposition: 'COMMITTED' },
      installed: { documentInstalled: true, documentDigest: `sha256:${'5'.repeat(64)}`, capabilityRevision: '1' }, isMcpTooling: true,
    };
    owner.fake.planRuns({ given: result });
    const admitted = await approve(L('approve the promotion'), promotion.conversationId, promotion.turnId);
    const promotionAdmitted = noticeIn(again.location) === 'act-proposed' && admitted.notice === 'admitted' && promotion.digest === back.candidate.digest;
    await settle(L('the promotion run'), promotion.conversationId);
    owner.fake.planRuns();
    reviewPage = await expect(b, L('review, the promotion answered'), paths.composeReview(id), 200);
    const resultDrawn = drawn()?.review?.admission?.result?.status === 'PROMOTED' && reviewPage.text.includes(target) && reviewPage.text.includes('PROMOTED') && !!drawn()?.scenario;

    // ------------------------------------------------ the states a run or a read can't be made to reach here, drawn
    // through the real views from the case's own data (the compose crawl's fixture patch: page-context holds each)
    await expect(b, L('the orchestration, to patch'), paths.withQuery(tab, { tab: 'orchestration' }), 200);
    const runData = drawn();
    const { callKinds, tree } = workbenchPolicy.compose;
    const cut = orchestrationView(runCalls(c.events), { runId: first.runId, kinds: callKinds, metrics: tree, callsMax: 2, open: String(c.derive.call) });
    const bare = c.events.filter((/** @type {any} */ e) => e.kind !== INVOKED);
    const alone = orchestrationView(runCalls(bare), { runId: first.runId, kinds: callKinds, metrics: tree, callsMax: tree.callsMax });
    const runStates = [
      { label: 'cut at its bound', orchestration: { state: 'ok', ...cut } },
      { label: 'a run that called nothing', orchestration: { state: 'ok', ...alone } },
      { label: 'a run still running', orchestration: { state: 'partial', ...orchestrationView(runCalls(c.events.filter((/** @type {any} */ e) => e.kind !== 'run.exited')), { runId: first.runId, kinds: callKinds, metrics: tree, callsMax: tree.callsMax }) } },
      ...['none', 'unavailable', 'needs-identity', 'disabled'].map((state) => ({ label: `its events ${state}`, orchestration: { state, runId: first.runId } })),
    ];
    for (const s of runStates) {
      views.set({ label: L(`the orchestration, ${s.label}`), key: 'workbench-network-run', data: { run: { ...runData.run, orchestration: s.orchestration } } });
      await expect(b, L(`the orchestration, ${s.label}`), paths.withQuery(tab, { tab: 'orchestration' }), 200);
    }
    views.set(null);
    const compData = (await expect(b, L('the composition, to patch'), at, 200), drawn());
    for (const state of ['none', 'unavailable', 'needs-identity', 'disabled']) {
      views.set({ label: L(`the claims beside a run, ${state}`), key: 'workbench-compose', data: { compare: { runId: second.runId, state }, scenario: compData.scenario } });
      await expect(b, L(`the claims beside a run, ${state}`), paths.withQuery(at, { compare: second.runId }), 200);
    }
    views.set(null);

    facts.set(c.caseId, {
      orchestrationDrawn: orchestrationDrawn && outlined,
      derived,
      operationsInOrder,
      claimsFromRun,
      claimsCompared,
      segmentsWhole,
      digestCoversScenario,
      semanticEditInvalidates,
      promotionAdmitted,
      resultDrawn,
    });
    restore();
    clock.t += (workbenchPolicy.declarationCacheSeconds + 1) * 1000;
  }
  return facts;
}

