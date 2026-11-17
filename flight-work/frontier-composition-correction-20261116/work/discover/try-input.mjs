// Discovery for the composition correction: which form maps the composition's own request into a provider operation.
// Read-only compiles of the proof source with one candidate `input` line each; prints the disposition, the diagnostics
// and the request-building statement the compiler generated. Nothing is declared; nothing is kept (CE2).
//   node flight-work/frontier-composition-correction-20261116/work/discover/try-input.mjs
import fs from 'node:fs';
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';

const base = fs.readFileSync(new URL('proof.dsl', import.meta.url), 'utf8').trimEnd().split('\n');
const at = base.findIndex((l) => l.startsWith('operation ')) + 1;
const candidates = process.argv.slice(2).length ? process.argv.slice(2) : [
  'input ticker from request $.ticker',
  'input ticker from input $.ticker',
  'input ticker from scenario $.ticker',
  'input ticker from compose-by-reference-proof $.ticker',
  'input ticker from $.ticker',
];
for (const line of candidates) {
  const source = `${[...base.slice(0, at), line, ...base.slice(at)].join('\n')}\n`;
  const r = await observe('compile-capability-dsl', { source }, { timeout: 300 });
  const out = r.output ?? {};
  const doc = out.document ?? {};
  const compose = (doc.scenarios ?? []).flatMap((s) => s.portBindings ?? []).find((b) => b.portId.endsWith('-report-compose'));
  console.log(JSON.stringify({ line, runId: r.runId, status: out.status ?? null, diagnostics: (out.diagnostics ?? []).map((d) => `${d.code ?? ''} ${d.message ?? d.detail ?? JSON.stringify(d)}`.slice(0, 260)), statement: compose?.configuration?.statement?.slice(0, 420), error: r.error ? r.error.slice(0, 300) : undefined }));
}
