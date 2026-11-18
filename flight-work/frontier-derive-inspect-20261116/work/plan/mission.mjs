// Local authoring only. This plan does not retrofit the disclosed bootstrap reads.
import fs from 'node:fs';
import crypto from 'node:crypto';
const d='flight-work/frontier-derive-inspect-20261116/work/';
const sha=v=>'sha256:'+crypto.createHash('sha256').update(v).digest('hex');
const snap=(id,schema)=>{const schemaText=JSON.stringify(schema);return{id,revision:'1',schemaText,digest:sha(schemaText)};};
const runId='34193871-4572-f179-b63c-a192a3714ebc',selectedCursor=150;
const exactUrl=`https://www.sidefx.io/admin/workbench/network/runs/${runId}?tab=orchestration&derive=${selectedCursor}`;
const bootstrap={scope:'Read-only planning bootstrap already performed before this plan; disclosed as prior work, not retroactively authorized by it.',
 reads:['Parent read flight-work/README.md and docs/authoring-flight-foundation.md.','Parent used rg to locate src/views/workbench/orchestration.js, src/server/workbench/runs.js and content text.','Plan author read prior delivery plan/open/read helpers and source path/derive references to prepare the existing fixed-read boundary.'],estateCalls:0,deriveSubmissions:0};
fs.writeFileSync(d+'plan/bootstrap-observation.json',JSON.stringify(bootstrap,null,2)+'\n');
const mission={contractId:'flight-mission.v2',class:'general',principalId:'565de6d4-ebcd-408b-9359-04d21dc62183',
 agentId:'frontier-derive-inspect-20261116',promiseId:'derive-inspect-20261116',workClass:'owner-authorized-read-only-investigation',
 objective:'Investigate why the specified orchestration derive sheet for cursor150 presents one step from read-dsl-authoring-fingerprint when the user expects a larger composition. Establish what the selected source actually denotes from retained run/graph evidence, current generic contracts/code and the exact live dialog. Do not derive, compose, fix or deploy.',
 inputs:{ownerRequest:'Investigate this run orchestration derive selection; it shows only one step with source read-dsl-authoring-fingerprint, but derive composition was expected to contain more steps.',runId,selectedCursor,exactUrl,
  priorPreferences:'Estate-only; no new deployment and no scope expansion.',bootstrap,
  localWork:['After opening, read only the existing run/output/events/graph through fixed APIs; preserve digests and selected-call identities without duplicating the native full trace.',
   'Inspect current derive rendering, orchestration projection, derive handler, related schemas and content with local file reads; no repository edits except this flight working evidence.',
   'Use read-only CUA navigation/snapshot/screenshot of the exact URL/dialog and its currently displayed source/step count. Do not submit the form or trigger derivation.',
   'Record the actual source interpretation, browser observation and limits in local working artifacts, then retain them through the existing record-step.mjs and complete/read recording owners.']},
 obligations:[{obligationId:'captured',statement:'Existing retained run/graph/events and current local source identities are captured for exact run/cursor150; the executor completes the static and read-only live-dialog interpretation before landing.'}],
 steps:[{stepId:'inspect-derive',purpose:'Capture fixed API evidence, inspect the selected source and current generic contracts, and observe the exact live derive sheet with read-only Frontier tools.',dependsOn:[],executor:'frontier',
  action:{script:d+'inspect/read.mjs',scriptDigest:sha(fs.readFileSync(d+'inspect/read.mjs')),cwd:'C:/lab/repos/sfx-website',
   input:snap('derive-inspection-input.v1',{const:{runId,selectedCursor}}),output:snap('derive-inspection-output.v1',{type:'object',required:['ok','runId','selectedCursor'],properties:{ok:{type:'boolean'},runId:{const:runId},selectedCursor:{const:selectedCursor}}})},
  input:{runId,selectedCursor},acceptance:{path:'$.ok',equals:true},establishes:['captured']}],
 constraints:['Existing fixed readRun/readRunOutput/readRunEvents/readRunGraph only; no new Host API operation or data-reader/authority admission.',
  'No derive POST, no new composition, no objective/provider/report run, no code fix, no estate mutation and no deployment. Only existing flight plan/evidence/recording operations are admitted for this investigation.',
  'Read-only CUA stays on the specified run and its derive dialog; opening, reading and closing the dialog is allowed, submitting it is not.',
  'Capture actual call parent/operation and child counts; do not infer whole-run coverage from the selected source label alone.',
  'Preserve bootstrap-read chronology without treating this plan as retroactive authorization.',
  'Local source and browser analysis are Frontier work under this step and must be reflected in the final retained observation; the API capture is not a claim that the diagnosis is complete.',
  'Retain compact actual observations/source digests; reference native run evidence rather than copying its full trace. Use existing record-step.mjs with runIds:[] to avoid reassignment of existing run owners.',
  'Any fix or derive/composition action requires a separate concrete scoped request/plan; none is authorized here.']};
fs.writeFileSync(d+'plan/mission.json',JSON.stringify(mission,null,2)+'\n');
let opener=fs.readFileSync('flight-work/frontier-avgo-delivery-20261116/work/plan/open.mjs','utf8')
 .replaceAll('frontier-avgo-delivery-20261116','frontier-derive-inspect-20261116');
opener=opener.replace(/ownerStatement:'[^']*'/,"ownerStatement:'The owner requested a narrow read-only investigation of run34193871-4572-f179-b63c-a192a3714ebc orchestration derive cursor150 showing one fingerprint source step. Read existing API evidence, current local contracts/code and the exact live dialog. No derive submission, new composition, fix, provider run or deployment is authorized; only existing plan/evidence/recording operations support the investigation.'");
fs.writeFileSync(d+'plan/open.mjs',opener);
console.log(JSON.stringify({agentId:mission.agentId,scriptDigest:mission.steps[0].action.scriptDigest,exactUrl,estateCalls:0}));
