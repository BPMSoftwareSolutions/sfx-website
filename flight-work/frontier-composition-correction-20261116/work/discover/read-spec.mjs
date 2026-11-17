// Discovery for the composition correction: the estate's declared DSL specification (read-only), searched for the forms
// a by-reference composition needs. Prints only the matching lines; the specification stays in the estate (CE2).
//   node flight-work/frontier-composition-correction-20261116/work/discover/read-spec.mjs
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';

const r = await observe('read-capability-dsl-specification', {}, { timeout: 180 });
const out = r.output ?? {};
const strings = [];
(function walk(v, at) { if (typeof v === 'string') strings.push([at, v]); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${at}/${k}`); })(out, '');
console.log(JSON.stringify({ runId: r.runId, exitCode: r.exitCode, status: out.status ?? null, keys: Object.keys(out).slice(0, 14), bytes: JSON.stringify(out).length, strings: strings.length, error: r.error ? r.error.slice(0, 400) : undefined }));
const wanted = /uses provider|input contract|output contract|outcome from|input .* from|variant|config:|platform bind|kind invoke|contract <|DSL_[A-Z_]+/;
const seen = new Set();
for (const [at, s] of strings) {
  for (const line of s.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || !wanted.test(t) || seen.has(t)) continue;
    seen.add(t);
    console.log(`${at.slice(0, 60)} :: ${t.slice(0, 300)}`);
  }
}
