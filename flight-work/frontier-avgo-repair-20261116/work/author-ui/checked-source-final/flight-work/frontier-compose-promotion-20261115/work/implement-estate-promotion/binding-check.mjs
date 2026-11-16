// Step 2 readback of the executable binding through the real runtime, with no effect: a request whose target is
// already declared is refused in prepare (PROMOTION_TARGET_EXISTS) before any dispatch.
import fs from 'node:fs';
import { observe, failureOf } from '../pin-inputs-and-reuse/estate.mjs';
import { requestOf } from './harness.mjs';
const c = JSON.parse(fs.readFileSync(new URL('../../../../test/fixtures/composition-promotion-cases/analysis-read-estate-model-identity.json', import.meta.url), 'utf8'));
const request = requestOf(c, 'generate-executive-financial-report', { compositionId: 'm000000000000' });
const r = await observe('promote-capability-composition', request);
console.log('run', r.runId, 'exit', r.exitCode, (await failureOf(r.runId)).join(' ').slice(0, 600));
