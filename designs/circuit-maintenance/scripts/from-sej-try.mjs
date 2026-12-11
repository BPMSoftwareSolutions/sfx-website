// node designs/circuit-maintenance/scripts/from-sej-try.mjs [<source.json>]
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
