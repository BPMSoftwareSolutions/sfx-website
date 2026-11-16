// Flight frontier-compose-orchestration-f1-20261115, authoring the screens: a working probe while authoring (not a test):
// what the foundation's view builders give the screens for the derivation case's run, so the views draw real shapes.
import fs from 'node:fs';
import { runCalls } from '../../../../src/lib/run-calls.js';
import { orchestrationView } from '../../../../src/lib/orchestration-view.js';
import { workbenchPolicy } from '../../../../src/policy/workbench.js';

const here = new URL('.', import.meta.url);
const c = JSON.parse(fs.readFileSync(new URL('../../../../test/fixtures/composition-promotion-cases/derive-msft-report-94573e62.json', here), 'utf8'));
const run = runCalls(c.events);
const { callKinds: kinds, tree } = workbenchPolicy.compose;
const metrics = tree;
const show = (label, v) => {
  console.log(`\n== ${label}: ${v.cards.length} cards, ${v.links.length} links, extent ${v.extent.width}x${v.extent.height}, kinds ${v.kinds.map((k) => k.kind ?? k.port).join(',')}`);
  for (const k of v.cards) console.log(`  ${k.key.padEnd(5)} ${k.capabilityId.padEnd(40)} open=${k.open} steps=${k.steps} rows=${k.rows.length} foot=${k.foot ?? '-'} inside=${k.inside} counts=${JSON.stringify(k.counts)} call=${k.call ? `${k.call.local}@${k.call.offsetMs}` : '-'} box=${JSON.stringify(k.box)}`);
};
console.log('root', run.root.capabilityId, 'calls', run.calls.length, 'startedAt', run.startedAt);
for (const x of run.calls) console.log(`  call ${x.cursor} depth ${x.depth} parent ${x.parent} ${x.operationId} -> ${x.capabilityId}`);
show('default', orchestrationView(run, { runId: c.run.runId, kinds, metrics, callsMax: tree.callsMax }));
show('open act, steps act, derive act', orchestrationView(run, { runId: c.run.runId, open: '150', steps: '150', derive: 150, kinds, metrics, callsMax: tree.callsMax }));
const deepest = [...run.calls].sort((a, b) => b.depth - a.depth || a.cursor - b.cursor)[0];
show(`open deepest ${deepest.cursor}`, orchestrationView(run, { runId: c.run.runId, open: String(deepest.cursor), kinds, metrics, callsMax: tree.callsMax }));
const v = orchestrationView(run, { runId: c.run.runId, open: '150', steps: '150', derive: 150, kinds, metrics, callsMax: tree.callsMax });
console.log('\nderive sheet', JSON.stringify(v.derive));
console.log('act rows', JSON.stringify(v.cards.find((k) => k.key === '150').rows.slice(0, 3), null, 1));
console.log('root rows', JSON.stringify(v.cards.find((k) => k.key === 'root').rows.slice(0, 2), null, 1));
console.log('links', JSON.stringify(v.links.slice(0, 2)));
