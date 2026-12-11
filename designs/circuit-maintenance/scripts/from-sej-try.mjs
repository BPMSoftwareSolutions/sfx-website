// node designs/circuit-maintenance/scripts/from-sej-try.mjs [<source.json>]
// node designs/circuit-maintenance/scripts/from-sej-try.mjs --edits <file.json>
// node designs/circuit-maintenance/scripts/from-sej-try.mjs --feature <file.feature | spec.json>
//   With --feature, starts where authoring starts: the canonical feature spec (contracts/feature-spec.draft.schema.json), read from its
//   Gherkin (js/feature.js featureOfGherkin) or given as JSON, held to its contract and read back from the Gherkin it projects (the round
//   trip must hold). Then the first SEJ scaffolded from it (a `feature` edit, js/from-sej.js applySejEdits), the circuit that SEJ creates,
//   the telemetry the spec and the SEJ emit, where the spec and the SEJ disagree (js/feature.js featureFindingsOf), and the document
//   projected from it. Exits 1 when the spec doesn't hold or doesn't round-trip.
//   With --edits, replays SEJ edits as data (contracts/sej-edit.draft.schema.json) step by step: the file is { "world": { key: source },
//   "steps": [{ "name", "edits": [...] }] }, or a scene whose beats carry `sej` edits (each beat a step). For each step it prints what the
//   shared strip says the step did (js/sej-strip.js stripOfWorld): each source changed, each change at its pointer, what it put on the
//   circuit (slots, providers, outcomes, bindings) and what each changed expression answers on the source's examples, before and after.
//   Resolves a capability's expressions into its circuit (js/from-sej.js circuitOfSej and circuitDocOfSej), holds the document to the
//   circuit contract (contracts/circuit.draft.schema.json), lays it out with the circuit engine (js/layout.js) and prints the parts each
//   expression created: operations with their slots and providers, the given fields, the event and the outcomes. With no argument it
//   resolves capital intensity, written from scratch in the sej scene, then binds it as the provider of another capability's call step
//   (bindAsProvider) to show the binding through its port and that capability's slot. Exits 1 when a document doesn't hold the contract.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv/dist/2020.js';
import { circuitOfSej, circuitDocOfSej, bindAsProvider } from '../js/from-sej.js';
import { layoutCircuit } from '../js/layout.js';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const ajv = new Ajv({ strict: false, allErrors: true });
ajv.addFormat('date', /^\d{4}-\d{2}-\d{2}$/);
ajv.addFormat('date-time', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/);
const holds = ajv.compile(JSON.parse(fs.readFileSync(here('../contracts/circuit.draft.schema.json'), 'utf8')));
const look = JSON.parse(fs.readFileSync(here('../data/look.json'), 'utf8'));
const P = (path, from) => ({ op: 'path', ...(from ? { from } : {}), path });
const L = (value) => ({ op: 'literal', value });
const capital = {
  id: 'assess-capital-intensity',
  given: [{ name: 'ticker', schema: { type: 'string', pattern: '^[A-Z][A-Z.]{0,9}$' } }],
  steps: [
    { name: 'read-statements', provider: 'read-yahoo-financial-statements', expression: { op: 'object', fields: { ticker: P('ticker') } } },
    {
      name: 'work-share',
      expression: {
        op: 'let',
        bindings: { cfo: P('read-statements.cashFlow.operatingCashFlow.0'), capex: { op: 'subtract', left: L(0), right: P('read-statements.cashFlow.capitalExpenditure.0') } },
        value: { op: 'divide', left: { op: 'multiply', left: P('', 'capex'), right: L(10000) }, right: P('', 'cfo') },
      },
    },
  ],
  outcomes: [
    { id: 'CAPITAL_LIGHT', classification: 'success', when: { op: 'greater-than', left: L(4000), right: P('work-share') } },
    { id: 'CAPITAL_HEAVY', classification: 'success', when: { op: 'greater-than', left: P('work-share'), right: L(3999) } },
  ],
};
const show = (name, doc) => {
  const ok = holds(doc),
    l = layoutCircuit(doc, [], look.layout, { edit: false, kernels: JSON.parse(fs.readFileSync(here("../data/kernels.json"), "utf8")) }),
    kinds = {};
  for (const p of l.parts) kinds[p.kind] = (kinds[p.kind] || 0) + 1;
  console.log(`${ok ? 'holds' : 'DOES NOT HOLD'} ${name}: ${JSON.stringify(kinds)}, ${l.wires.length} wires`);
  for (const o of doc.operations) console.log(`  ${o.name} (${o.kind}) on ${o.slot}${o.provider ? ' → ' + o.provider : ''}`);
  if (!ok) {
    console.log(JSON.stringify(holds.errors, null, 2));
    process.exitCode = 1;
  }
};
if (process.argv[2] === '--feature') {
  const { featureOfGherkin, gherkinOf, telemetryOf, documentOf } = await import('../js/feature.js');
  const { applySejEdits } = await import('../js/from-sej.js');
  const text = fs.readFileSync(process.argv[3], 'utf8');
  const read = process.argv[3].endsWith('.json') ? { spec: JSON.parse(text) } : featureOfGherkin(text);
  if ('refused' in read) { console.log(`✗ line ${read.line}: ${read.refused}`); process.exit(1); }
  const spec = read.spec;
  const specOk = ajv.compile(JSON.parse(fs.readFileSync(here('../contracts/feature-spec.draft.schema.json'), 'utf8')));
  if (!specOk(spec)) { console.log('✗ the spec breaks its contract:', JSON.stringify(specOk.errors?.slice(0, 3))); process.exit(1); }
  const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
  const back = featureOfGherkin(gherkinOf(spec));
  if ('refused' in back || JSON.stringify(sorted(back.spec)) !== JSON.stringify(sorted(spec))) { console.log('✗ the spec does not read back from the Gherkin it projects'); process.exit(1); }
  console.log(`✓ ${spec.id}: the spec holds its contract and reads back from its Gherkin\n`);
  console.log(gherkinOf(spec));
  const src = applySejEdits({}, [{ source: spec.id, feature: spec }])[spec.id];
  console.log('The first SEJ, scaffolded from the spec:');
  for (const st of src.steps) console.log(`  step ${st.name}${st.provider ? ` calls ${st.provider}` : ''}: ${JSON.stringify(st.expression)}`);
  for (const o of src.outcomes) console.log(`  outcome ${o.id}: ${JSON.stringify(o.when)}`);
  const doc = circuitDocOfSej(src);
  if (!holds(doc)) { console.log('✗ the circuit breaks its contract:', JSON.stringify(holds.errors?.slice(0, 3))); process.exit(1); }
  console.log(`\nThe circuit it creates: ${doc.given.fields.map((f) => f.name).join(', ')} in; ${doc.operations.map((o) => `${o.name} on ${o.slot}`).join(', ')}; ${doc.then.variants.map((v) => v.id).join(', ')} out`);
  const t = telemetryOf(spec, src);
  console.log(`\nThe telemetry it emits: ${t.signals.map((s) => s.name + (s.labels ? '{' + Object.values(s.labels).join(',') + '}' : '')).join(', ')}`);
  for (const l of t.levels) console.log(`  ${l.id}: ${l.sli}, ${l.slo}, reads ${l.reads ?? 'nothing: its signal is gone'}`);
  const W = JSON.parse(fs.readFileSync(here('../data/surface.json'), 'utf8')).panels.feature;
  const { featureFindingsOf } = await import('../js/feature.js');
  const levels = JSON.parse(fs.readFileSync(here('../data/sej.json'), 'utf8')).feature.rules;
  const found = featureFindingsOf(src.feature, src, {});
  console.log(`\nWhere the spec and the SEJ disagree (${found.length}):`);
  for (const f of found) console.log(`  ${levels[f.rule].level} ${f.rule} on ${f.part} at ${f.at ?? '-'}: ${W.rules[f.rule].replace(/\{(\w+)\}/g, (m, k) => f.vars[k] ?? m)}`);
  console.log('\n' + documentOf(spec, src, W));
  process.exit(0);
}
if (process.argv[2] === '--edits') {
  const { applySejEdits } = await import('../js/from-sej.js');
  const { stripOfWorld } = await import('../js/sej-strip.js');
  const D = { sej: JSON.parse(fs.readFileSync(here('../data/sej.json'), 'utf8')) };
  const file = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
  const steps = file.steps ?? (file.chapters ?? []).flatMap((/** @type {any} */ c) => c.beats ?? c.steps ?? []).filter((/** @type {any} */ b) => b.sej).map((/** @type {any} */ b) => ({ name: b.id, edits: b.sej }));
  let world = file.world ?? file.sejWorld ?? {};
  for (const st of steps) {
    const before = world;
    world = applySejEdits(world, st.edits);
    const said = stripOfWorld(before, world, { D });
    console.log(`${st.name}: ${said.length ? '' : 'changes no expression'}`);
    for (const x of said) {
      console.log(`  ${x.cap}${x.isNew ? ' (new)' : x.removed ? ' (removed)' : ''}: ${x.changes.map((c) => c.at + (c.has.before ? '' : ' (written)')).join(', ') || 'no expression changed'}`);
      const d = x.drawn;
      if (d) for (const [k, v] of Object.entries(d)) if (v.length) console.log(`    puts on the circuit, ${k}: ${v.map((y) => (typeof y === 'string' ? y : Object.values(y).join(' '))).join('; ')}`);
      for (const r of x.roots) for (const q of r.runs) console.log(`    ${r.at} on ${JSON.stringify(q.given)}: ${q.before ? JSON.stringify(q.before.value ?? { refused: q.before.refused }) + ' → ' : ''}${JSON.stringify(q.after?.value ?? (q.after ? { refused: q.after.refused } : null))}`);
    }
  }
  process.exit(0);
}
const source = process.argv[2] ? JSON.parse(fs.readFileSync(process.argv[2], 'utf8')) : capital;
console.log('what each expression creates:', JSON.stringify(circuitOfSej(source)));
const doc = circuitDocOfSej(source);
show(source.id, doc);
if (!process.argv[2]) {
  const caller = circuitDocOfSej({
    id: 'screen-capital-light-companies',
    given: [{ name: 'ticker' }],
    steps: [{ name: 'intensity', provider: 'a-capability-to-bind', expression: { op: 'object', fields: { ticker: P('ticker') } } }],
    outcomes: [{ id: 'SCREENED', classification: 'success', when: { op: 'equals', left: P('intensity.outcome'), right: L('CAPITAL_LIGHT') } }],
  });
  const bound = bindAsProvider(caller, 'intensity', doc);
  console.log('bound as a provider:', JSON.stringify(bound.binding));
  show(bound.doc.id + ' with ' + doc.id + ' bound', bound.doc);
}
