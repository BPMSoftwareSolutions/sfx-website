// Planning discovery for the composition correction: read back an existing run's retained output (a GET, no admission)
// and print how the compiler expanded a `uses provider` operation: each port binding's members, shortened. Nothing is
// kept here; the run retains it (CE2).
//   node flight-work/frontier-composition-correction-20261116/work/discover/read-run.mjs <runId> [operation suffix ...]
import { runOutput } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';

const [runId, ...only] = process.argv.slice(2);
const r = await runOutput(runId);
const out = r.output?.output ?? r.output ?? {};
const doc = out.document ?? {};
console.log(JSON.stringify({ exitCode: r.exitCode, status: out.status, documentDigest: out.documentDigest, contracts: (doc.contracts ?? []).map((c) => c.id), diagnostics: out.diagnostics }).slice(0, 500));
const short = (v, n = 900) => { const s = JSON.stringify(v); return s.length > n ? `${s.slice(0, n)} …(${s.length})` : s; };
for (const s of doc.scenarios ?? []) {
  const ops = new Map((s.operations ?? []).map((o) => [o.portId, o]));
  for (const b of s.portBindings ?? []) {
    const op = ops.get(b.portId);
    const name = (op?.operationId ?? b.portId).split('.').pop();
    if (only.length && !only.includes(name)) continue;
    console.log(`\n== ${name}`);
    console.log('operation', short(op, 500));
    console.log('binding  ', short(b, 2200));
  }
}
