import fs from 'node:fs';
import { bundle } from './bundle.mjs';
import { inspectionOf } from '../js/inspect.js';
import { canonical, sha256 } from '../../circuit-maintenance/js/declaration.js';
import { styled } from './json-style.mjs';
const D = JSON.parse(JSON.stringify(bundle()));
const I = inspectionOf(D, 'run-analysis-app', { pair: 'modules' });
const get = id => I.circuits.find(c => c.id === id);
const M = JSON.parse(fs.readFileSync('data/meaning.json', 'utf8'));
const m = M.inspections['run-analysis-app'];
const ea = m.circuits['run-analysis-app-export-answered'].steps;
const b = get('run-analysis-app-export-page-request');
const steps = {};
for (const s of b.source.steps) steps[s.name] = s.name === 'answer' ? ['Hand back the read', 'The read and its key, for the caller to send or to match an answer against.'] : ea[s.name];
m.pairs.modules = {
  says: 'What inference proposed on the writing at boundary revision 2: the shared builder whole, and the call that runs it at each place.',
  circuits: {
    'run-analysis-app-export-page-request': { basis: sha256(canonical(b.source)), origin: 'inferred', title: 'Build the export page request', purpose: "Given the tab's query and pending export, the zone and the page sizes, answer the read for the export's next page and its key, the same way wherever it's asked for.", steps },
    'run-analysis-app-export-answered': { basis: sha256(canonical(get('run-analysis-app-export-answered').source)), steps: { 'call-1': ['Build the expected request', "Run the shared builder for the read this export is waiting for."] } },
    'run-analysis-app-reads-of': { basis: sha256(canonical(get('run-analysis-app-reads-of').source)), steps: { 'call-121': ['Build the next page read', "Run the shared builder for the export's next page, while the export is pending."] } },
  },
};
fs.writeFileSync('data/meaning.json', styled(M));
console.log(Object.keys(steps).length, JSON.stringify(m.pairs.modules.circuits['run-analysis-app-export-answered']));
