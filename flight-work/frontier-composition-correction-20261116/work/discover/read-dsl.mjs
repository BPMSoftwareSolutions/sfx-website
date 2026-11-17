// Planning discovery for the composition correction (docs/composition-by-reference.md, CE5: look before building).
// One read-only estate run: the retained DSL source of a capability that already composes by provider binding, so the
// reference form is read from the estate's own text and not guessed. Nothing is declared or changed.
//   node flight-work/frontier-composition-correction-20261116/work/discover/read-dsl.mjs <capabilityId>
// Prints the run id, the disposition, and the lines of the source that carry the provider form. The source itself is
// not kept in this folder: it is retained by the estate and named by the run id (CE2).
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';

const capabilityId = process.argv[2];
if (!/^[a-z0-9][a-z0-9.-]{0,199}$/.test(capabilityId ?? '')) { console.error('usage: node read-dsl.mjs <capabilityId>'); process.exit(64); }
const r = await observe('read-capability-dsl-source', { capabilityId }, { timeout: 120 });
const out = r.output ?? {};
const text = JSON.stringify(out);
// Whatever member carries the source text: the longest string that looks like DSL.
const strings = [];
(function walk(v) { if (typeof v === 'string') strings.push(v); else if (v && typeof v === 'object') for (const x of Object.values(v)) walk(x); })(out);
const source = strings.filter((s) => /^capability\s/m.test(s)).sort((a, b) => b.length - a.length)[0] ?? '';
const lines = source.split(/\r?\n/);
const wanted = lines.filter((l) => /^\s*(capability|scenario|operation|input\s|outcome\s|output contract|input contract|platform|uses|config:)/.test(l));
console.log(JSON.stringify({ runId: r.runId, exitCode: r.exitCode, status: out.status ?? out.disposition ?? null, keys: Object.keys(out).slice(0, 12), answerBytes: text.length, sourceBytes: source.length, sourceLines: lines.length, error: r.error || undefined }));
for (const l of wanted) console.log(l.length > 230 ? `${l.slice(0, 230)} …(${l.length} chars)` : l);
