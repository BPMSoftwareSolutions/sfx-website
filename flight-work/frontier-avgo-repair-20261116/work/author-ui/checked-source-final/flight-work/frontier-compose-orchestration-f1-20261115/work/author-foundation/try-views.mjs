// Flight frontier-compose-orchestration-f1-20261115, authoring the foundation: a working check while authoring (not a
// test): the Ring 0 view builders' output over the run's events, held to compose/orchestration-defs v1.
import fs from 'node:fs';
import { createAjv, formatErrors } from '../../../../scripts/contracts/lib.mjs';
import { runCalls } from '../../../../src/lib/run-calls.js';
import { orchestrationView, scenarioView, operationView, comparisonView, scenarioSummary } from '../../../../src/lib/orchestration-view.js';
import { deriveScenario, calleesOf, applyDerivation } from '../../../../src/lib/composition-derive.js';
import { emptyCandidate } from '../../../../src/lib/composition.js';

const here = new URL('.', import.meta.url);
const ev = JSON.parse(fs.readFileSync(new URL('events-94573e62.json', here), 'utf8')).events;
const run = runCalls(ev);
const ajv = createAjv();
const D = 'https://www.sidefx.io/contracts/workbench/compose/orchestration-defs/v1.json#/$defs/';
const check = (def, value, label) => { const v = ajv.getSchema(D + def); const ok = v(value); console.log(label, def, ok ? 'valid' : formatErrors(v.errors).slice(0, 2000)); };
const kinds = { platforms: { 'generic-capability-invocation.v1': 'REQUEST_NAMED', 'sda-node-consumer-runtime.v1': 'REQUEST_NAMED' }, kinds: { REQUEST_NAMED: { word: 'Named at run time', icon: 'question', tone: 'caution' } }, unmapped: { icon: 'route', tone: 'neutral' } };
const metrics = { width: 300, gap: 76, head: 46, row: 26, foot: 24, vgap: 18 };
const runId = '94573e62-be18-41c2-e323-8a39bb79d7a6';
for (const [open, steps, derive] of [[undefined, undefined, undefined], ['177', '150', 150], ['1606', 'root', 16], ['31', '31', 31]]) {
  check('orchestration', { state: 'ok', ...orchestrationView(run, { runId, open, steps, derive, kinds, metrics, callsMax: 200 }) }, `open=${open} steps=${steps} derive=${derive}`);
}
check('orchestration', { state: 'ok', ...orchestrationView(run, { runId, open: '1606', kinds, metrics, callsMax: 3 }) }, 'callsMax 3');
const src = JSON.parse(fs.readFileSync(new URL('../../../../test/fixtures/composition-promotion-cases/generate-executive-financial-report.json', here), 'utf8')).source;
const source = { capabilityId: src.capabilityId, namespaceId: src.namespaceId, capabilityRevision: src.capabilityRevision, documentDigest: src.documentDigest, document: src.document, readRunId: runId, readAt: '2026-11-15T12:00:00.000Z', readBy: '565de6d4-ebcd-408b-9359-04d21dc62183' };
const card = (id, capabilityId) => ({ id, kind: 'capability', capability: { capabilityId, namespaceId: 'sidefx:capabilities', definitionDigest: `sha256:${'0'.repeat(64)}`, revision: '4952552', readAt: '2026-11-15T12:00:00.000Z', readBy: '565de6d4-ebcd-408b-9359-04d21dc62183' }, contracts: [] });
const d = calleesOf(run, 150);
const cards = [card('c1', src.capabilityId), ...d.callees.map((c, i) => card(`c${i + 2}`, c.capabilityId))];
const r = deriveScenario(run, { runId, call: 150, readAt: '2026-11-15T12:00:00.000Z', readBy: '565de6d4-ebcd-408b-9359-04d21dc62183' }, new Map(cards.slice(1).map((c) => [c.capability.capabilityId, c.id])), 400);
const cand = applyDerivation(emptyCandidate(), { source, cards, scenario: r.scenario }, { cardsMax: 40 });
check('candidate', cand, 'derived');
check('scenarioView', scenarioView(cand, { kinds, metrics, viewer: '565de6d4-ebcd-408b-9359-04d21dc62183', inside: new Map([['c2', 15]]) }), 'derived');
check('operationView', operationView(cand, 'o1', kinds), 'o1');
check('operationView', operationView(cand, 'o17', kinds), 'o17');
check('comparison', comparisonView(cand.scenario, run, runId, ['x', src.capabilityId]), 'same run');
check('comparison', comparisonView(cand.scenario, run, runId, ['nothing']), 'none');
check('scenarioSummary', scenarioSummary(cand), 'summary');
fs.writeFileSync(new URL('derived-candidate.json', here), JSON.stringify(cand, null, 2));
