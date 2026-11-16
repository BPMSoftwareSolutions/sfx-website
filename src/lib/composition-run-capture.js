// @ts-check
/** Whole-run derivation. A retained execution is an occurrence, never a capability-deduplicated card.
 * Graph definitions share their digest; invocation order and parentage remain in the run. Captured graph
 * ports and edge testimony establish flow, not field-level argument expressions or permission to replay.
 */
import { runCalls } from './run-calls.js';
import { canonicalJson } from './composition.js';

/** @typedef {{runId:string, eventsDigest:string, readAt:string, readBy:string}} CaptureSource */
/** @typedef {{digest:string, cells:Record<string, any>[], edges:Record<string, any>[]}} CapturedGraph */
/** @typedef {{cursor:number, sourceCellExecutionId:string, edgeId:string, destinationCellId:string, logicalOrder?:number, admissionDisposition?:string, iterationId?:string}} CapturedFlow */
/** @typedef {{source:CaptureSource, run:import('./run-calls.js').RunCalls, graphs:CapturedGraph[], flow:CapturedFlow[], bindingState:'flow-only'|'unavailable'}} RunCapture */

/**
 * Preserve every root/nested execution and every retained graph, including repeated calls at one operation.
 * Refuse disconnected/ambiguous evidence rather than silently deriving a smaller run.
 * @param {readonly import('./run-calls.js').RunEvent[]} events
 * @param {CaptureSource} source
 * @returns {{runCapture:RunCapture}|{error:'not-found'|'no-graph'|'incomplete-evidence'}}
 */
export function captureRun(events, source) {
  const run = runCalls(events);
  if (!run.root.capabilityId || !run.root.rootExecutionId) return { error:'not-found' };
  if (!events.some(e=>e.kind==='run.exited')) return { error:'incomplete-evidence' };
  if (events.filter(e=>e.kind==='nested-capability-invocation.v1').length !== run.calls.length) return { error:'incomplete-evidence' };
  const roots = new Set([run.root.rootExecutionId]);
  for (const call of run.calls) {
    if (roots.has(call.rootExecutionId) || !call.parentRootExecutionId || !roots.has(call.parentRootExecutionId) || !call.invokingCellId || !call.invokingCellExecutionId) return { error:'incomplete-evidence' };
    roots.add(call.rootExecutionId);
  }
  if (run.executions.some(e=>!e.graph || !e.graphDigest)) return { error:'no-graph' };
  /** @type {Map<string,CapturedGraph>} */
  const graphs = new Map();
  const seenRoots = new Set();
  for (const event of [...events].sort((a,b)=>a.cursor-b.cursor)) {
    if (event.kind !== 'execution-graph-captured.v1') continue;
    const p=event.payload;
    if (!roots.has(p.rootExecutionId) || seenRoots.has(p.rootExecutionId)) return { error:'incomplete-evidence' };
    seenRoots.add(p.rootExecutionId);
    const graph={digest:p.canonicalGraphDigest,cells:p.cells,edges:p.edges};
    if (!Array.isArray(graph.cells) || !Array.isArray(graph.edges)) return { error:'no-graph' };
    const prior=graphs.get(graph.digest);
    if (prior && canonicalJson(prior)!==canonicalJson(graph)) return { error:'incomplete-evidence' };
    graphs.set(graph.digest,graph);
  }
  for (const call of run.calls) {
    const parent=run.executions.find(e=>e.rootExecutionId===call.parentRootExecutionId);
    const graph=parent?.graphDigest ? graphs.get(parent.graphDigest) : undefined;
    if (!graph?.cells.some(c=>c.cellId===call.invokingCellId)) return { error:'incomplete-evidence' };
  }
  /** @type {CapturedFlow[]} */
  const flow=[];
  for (const event of [...events].sort((a,b)=>a.cursor-b.cursor)) {
    const p=event.payload;
    if (p.testimonyType !== 'edge-execution-testimony.v1') continue;
    if (typeof p.sourceCellExecutionId!=='string' || typeof p.edgeId!=='string' || typeof p.destinationCellId!=='string') return { error:'incomplete-evidence' };
    flow.push({cursor:event.cursor,sourceCellExecutionId:p.sourceCellExecutionId,edgeId:p.edgeId,destinationCellId:p.destinationCellId,
      ...(typeof p.logicalOrder==='number'?{logicalOrder:p.logicalOrder}:{}),
      ...(typeof p.admissionDisposition==='string'?{admissionDisposition:p.admissionDisposition}:{}),
      ...(typeof p.iterationId==='string'?{iterationId:p.iterationId}:{})});
  }
  return {runCapture:{source,run,graphs:[...graphs.values()],flow,bindingState:flow.length?'flow-only':'unavailable'}};
}

/**
 * The call a whole-run derivation takes its declaration from: the root's own call that reached the capability the
 * run's output names as what produced its outcome (the last, when the root reached it more than once). None when the
 * output names no capability the root called: the run's work is then the root's own declaration. The root's other
 * calls stay in the capture; cloning the root of a pursuit would reproduce its router, not its work.
 * @param {import('./run-calls.js').RunCalls} run @param {unknown} producer what the output names, as read
 * @returns {import('./run-calls.js').Call | undefined}
 */
export function producerCall(run, producer) {
  if (typeof producer !== 'string') return undefined;
  return run.calls.filter((c) => c.parent === null && c.capabilityId === producer).at(-1);
}

