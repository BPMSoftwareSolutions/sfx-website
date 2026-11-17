// Planning discovery for the composition correction: read back an existing run's retained output (a GET, no admission)
// and print how the compiler expanded a `uses provider` operation: each operation's port, platform and configuration,
// and the provider bindings the compile answered. Nothing is kept here; the run retains it (CE2).
//   node flight-work/frontier-composition-correction-20261116/work/discover/read-run.mjs <runId>
import { runOutput } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';

const r = await runOutput(process.argv[2]);
const out = r.output?.output ?? r.output ?? {};
const doc = out.document ?? {};
console.log(JSON.stringify({ exitCode: r.exitCode, status: out.status, sourceDigest: out.sourceDigest, documentDigest: out.documentDigest, documentKeys: Object.keys(doc), diagnostics: out.diagnostics }).slice(0, 700));
console.log('providerBindings', JSON.stringify(out.providerBindings).slice(0, 1500));
for (const s of doc.scenarios ?? []) {
  console.log('scenario', JSON.stringify({ scenarioId: s.scenarioId, root: s.root, terminal: s.terminal, inputContract: s.inputContract, outcomeContract: s.outcomeContract, keys: Object.keys(s) }));
  const bindings = new Map((s.portBindings ?? []).map((b) => [b.portId, b]));
  for (const op of s.operations ?? []) {
    const b = bindings.get(op.portId) ?? {};
    console.log('  op', op.operationId.split('.').pop().padEnd(20), (b.platformCapabilityId ?? '').padEnd(36), JSON.stringify(b.config ?? {}).slice(0, 420));
  }
}
