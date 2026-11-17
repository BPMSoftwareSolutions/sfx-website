// Planning discovery for the composition correction: compile one DSL source with the estate's own compiler. Read-only:
// compile-capability-dsl answers the compiled document or DSL_* diagnostics and declares nothing.
//   node flight-work/frontier-composition-correction-20261116/work/discover/compile.mjs <file.dsl>
// Prints the run id, the disposition, the diagnostics, and for a compiled document its size and each operation with
// the provider its port is bound to. The compiled document is not kept here: the run retains it (CE2).
import fs from 'node:fs';
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';

const source = fs.readFileSync(process.argv[2], 'utf8');
const r = await observe('compile-capability-dsl', { source }, { timeout: 300 });
const out = r.output ?? {};
const doc = out.document ?? out.authority ?? null;
const diagnostics = out.diagnostics ?? out.refusals ?? out.errors ?? [];
console.log(JSON.stringify({ runId: r.runId, exitCode: r.exitCode, status: out.status ?? out.disposition ?? null, keys: Object.keys(out).slice(0, 14), sourceBytes: Buffer.byteLength(source), documentBytes: doc ? Buffer.byteLength(JSON.stringify(doc)) : 0, error: r.error ? r.error.slice(0, 600) : undefined }));
for (const d of Array.isArray(diagnostics) ? diagnostics : [diagnostics]) console.log('diagnostic', JSON.stringify(d).slice(0, 400));
if (doc) {
  for (const s of doc.scenarios ?? []) {
    const bindings = new Map((s.portBindings ?? []).map((b) => [b.portId, b]));
    for (const op of s.operations ?? []) {
      const b = bindings.get(op.portId) ?? {};
      console.log('operation', JSON.stringify({ operationId: op.operationId, kind: op.kind, portId: op.portId, platform: b.platformCapabilityId, provider: b.config?.providerCapabilityId ?? b.config?.providerId ?? b.providerId, config: b.config ? JSON.stringify(b.config).slice(0, 300) : undefined }));
    }
  }
}
