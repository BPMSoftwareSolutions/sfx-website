import fs from 'node:fs';
import {spawnSync,execFileSync} from 'node:child_process';
const dir='flight-work/frontier-promote-inquiry-20261116/work/';
const verification=JSON.parse(fs.readFileSync(dir+'result-verify.json'));
const commit=JSON.parse(fs.readFileSync(dir+'result-commit.json'));
if(!verification.ok||!commit.ok)throw Error('Verified committed material required');
const changed=execFileSync('git',['diff','--name-only','a73e89c','HEAD'],{encoding:'utf8'}).trim().split(/\r?\n/);
const paths=[dir+'plan/mission.json',dir+'plan/open-result.jsonl',dir+'result-implementation.json',dir+'result-verify.json',dir+'commands-verify.json',dir+'result-verify-attempt1.json',dir+'commands-verify-attempt1.json',dir+'result-commit.json',dir+'schema-version-map.json',dir+'inspect-estate-result.jsonl',
 ...changed.filter(p=>!p.includes('/generated/')&&!p.includes('/editor/')&&!p.startsWith('test/fixtures/'))];
const input={
 flight:{agentId:'frontier-promote-restore-20261116',flightRecordingId:'d59e01c3-dc6c-490f-bcd8-d306ac43a061',planRevision:1,planDigest:'2ddf909ab0882b2450c2fe8d5f63d5cdf50970f845009881192251de3cc9989b'},
 stepId:'commit',state:'completed',runIds:[],paths,
 observations:{ownerSteering:['Keep the regression fix simple; restore the existing promotion flow, no new estate mechanism.','Stay on main and preserve the derive-root-composition fix, all 55 executions / 54 calls, hierarchy, order and flow.'],
  implementation:'Removed capture-only guard. Whole-run derivation proposes the existing root declaration read; saved captures import on their existing composition. Applying source retains runCapture. Existing source-form promotion protocol unchanged.',
  checks:'Shared rendered HTTP crawl covers saved and new captures, exact capture equality through import, history, preparation and admission, stale approval, duplicate admission and result. Existing independent root/hierarchy/order/graph/flow observations retained. Generation, type, compatibility and registered tests passed.',
  sourceRun:{runId:'34193871-4572-f179-b63c-a192a3714ebc',executions:55,calls:54,graphs:17,flowConnections:948,fixtureEventsUnchanged:true},
  independentReview:'promotion_inquiry reviewed the scoped service/UI diff and found no blocking issue.',
  estate:'Read-only discovery only. No promotion execution or estate mutation for this fix; control/evidence recording calls excluded from product effects.',
  limitation:'Restores existing declaration promotion semantics; does not introduce frozen execution replay or operations-form promotion.',
  sourceMaterial:verification.source,commit:commit.head,pushed:false},
 output:{commit:commit.head,branch:'main',verified:true,pushed:false,capturePreserved:true,promotionRestored:true},
 deviations:['Initial verification failed because duplicate-click observation used the post-admission page after the approval form disappeared. Corrected it to resubmit the original rendered approval form; full checks rerun successfully.','The owner narrowed the task to restoring existing source-form promotion; no estate protocol revision or live promoted-capability reuse proof was performed.'],
 remainingWork:['Owner push to main deploys the fix for production user testing.']
};
fs.writeFileSync(dir+'landing-input.json',JSON.stringify(input,null,2)+'\n');
const r=spawnSync(process.execPath,['flight-work/frontier-derive-root-20261116/work/record-step.mjs'],{input:JSON.stringify(input),encoding:'utf8',windowsHide:true,maxBuffer:8*1024*1024});
fs.writeFileSync(dir+'landing-result.jsonl',r.stdout+(r.stderr??''));
process.stdout.write(r.stdout);if(r.stderr)process.stderr.write(r.stderr);process.exitCode=r.status??1;
