// Local plan authorship only. No application edits or estate calls before opening.
import fs from 'node:fs';
import crypto from 'node:crypto';
const dir='flight-work/frontier-derive-root-20261116/work/',base='9a0c5dcae0d9fa264a49e2bea16c9adda1aab429';
const sha=b=>'sha256:'+crypto.createHash('sha256').update(b).digest('hex');
const snap=(id,schema)=>{const schemaText=JSON.stringify(schema);return{id,revision:'1',schemaText,digest:sha(schemaText)};};
const allowedPrefixes=['contracts/','src/lib/','src/server/workbench/','src/views/workbench/','src/content/','src/policy/','src/generated/','test/helpers/','test/fixtures/composition-promotion-cases/'];
const allowedFiles=['docs/testing.md','docs/compose-orchestration-plan.md'];
const testFiles=['test/contracts/boundaries.test.js','test/contracts/contracts.test.js','test/contracts/observed.test.js','test/contracts/runtime-data.test.js','test/critical/outage.test.js','test/invariants/deps.test.js','test/invariants/identity.test.js','test/invariants/security.test.js','test/invariants/storage.test.js'];
const checks=[[process.execPath,['scripts/contracts/generate.mjs','--check']],[process.execPath,['node_modules/typescript/bin/tsc','-p','.']],
 [process.execPath,['scripts/contracts/compat.mjs','--base',base,'--require-base']],[process.execPath,['--test',...testFiles]]];
const phases=['implementation','verify','commit'];
const purpose={implementation:'Implement the scoped whole-run derivation across shared contracts/core/service/UI and existing observations/crawl fixtures, preserving root, hierarchy, order and data bindings; regenerate declared artifacts.',
 verify:'Run existing generation, type, version and registered test checks over the exact implementation, including actual-run evidence and related contract-derived fixtures.',
 commit:'Commit the independently reviewed, verified source through ordinary local Git tools; verify the committed tree matches the tested material and do not push.'};
const action={script:dir+'checkpoint.mjs',scriptDigest:sha(fs.readFileSync(dir+'checkpoint.mjs')),cwd:'C:/lab/repos/sfx-website',
 input:snap('derive-root-checkpoint-input.v1',{type:'object',additionalProperties:false,required:['phase','base','allowedPrefixes','allowedFiles','checks'],properties:{phase:{enum:phases},base:{const:base},allowedPrefixes:{const:allowedPrefixes},allowedFiles:{const:allowedFiles},checks:{const:checks}}}),
 output:snap('derive-root-checkpoint-output.v1',{type:'object',required:['ok','phase','base','source','pushed'],properties:{ok:{type:'boolean'},phase:{enum:phases},base:{const:base},source:{type:['object','null']},pushed:{const:false}}})};
const mission={contractId:'flight-mission.v2',class:'general',principalId:'565de6d4-ebcd-408b-9359-04d21dc62183',agentId:'frontier-derive-root-20261116',promiseId:'derive-root-20261116',workClass:'owner-authorized-bounded-consumer-fix',
 objective:'Implement proper whole-run composition derivation for the owner-selected orchestration, preserving root identity, nested hierarchy, execution order and data bindings. Qualify it through shared contracts and existing observations/HTTP cases, commit locally and land truthful evidence for user testing. No push or deployment.',
 inputs:{ownerRequest:'Fix whole-run derive properly, preserving root, hierarchy, order and data bindings, and keep it scoped and ready for user testing.',base,
  evidenceRunId:'34193871-4572-f179-b63c-a192a3714ebc',priorInspection:'flight-work/frontier-derive-inspect-20261116/work',
  bootstrap:{description:'Parent read rules/testing/current derive sources to prepare this successor; plan author read existing plan/check commands and test register. These preceding reads are disclosed, not retroactively authorized.',estateCalls:0,applicationEdits:0},
  localWork:['After opening, perform bounded source discovery and existing fixed GET reads of the specified native run/events/graph as needed to inspect exact graph and data-binding semantics. No additional run/provider/composition admission.',
   'Use ordinary local editing tools for shared contract/core/service/UI changes and generated artifacts. Preserve concurrent work and current architecture boundaries.',
   'Extend the existing composition observation and HTTP crawl with the actual run evidence and related synthetic cases. Contracts decide acceptance; no per-capability behavior or mirrored schema assertions.',
   'An independent agent reviews implementation and shared test observations after interfaces are agreed. Correct findings within this scope before verification/commit.',
   'Run generation during implementation, then checkpoint existing checks; commit only the verified scoped files with normal Git tools. Checkpoints retain source fingerprints and command results.',
   'Retain actual source/verification/commit evidence and land through existing record-step and recording owners; ask the owner before any push because main deploys production.']},
 obligations:phases.map(phase=>({obligationId:phase,statement:purpose[phase]})),
 steps:phases.map((phase,i)=>({stepId:phase,purpose:purpose[phase],dependsOn:i?[phases[i-1]]:[],executor:'frontier',action,input:{phase,base,allowedPrefixes,allowedFiles,checks},acceptance:{path:'$.ok',equals:true},establishes:[phase]})),
 constraints:['No new Host API operation, runtime, estate feature, provider abstraction or lifecycle/compiler expansion. Reuse current generic composition/derivation primitives.',
  'Whole-run derivation must preserve actual root, hierarchy, ordered operations and explicit data bindings; refuse unsupported/incomplete evidence truthfully rather than guessing or silently flattening.',
  'No application edit, fixed API read or test execution occurs before this successor is opened. Local plan/checkpoint authorship is the only preparatory write.',
  'Scope source changes to declared contracts, generic core/service/UI/content/policy, generated artifacts and existing observation/crawl helper/case data. Preserve existing checks and immutable schema-version rules.',
  'Tests must use existing shared contract observations and HTTP crawl; retain actual-run provenance and related synthetic cases without a capability-specific path or new test framework.',
  'Run registered checks appropriate to the changed boundaries and stop on unmet acceptance. Do not delete, skip or weaken checks to get green.',
  'Do not admit a report, derive POST, composition, provider run or estate mutation for this coding flight; existing plan/evidence/recording operations are permitted for the flight itself.',
  'Commit locally after verification and independent review. Do not push or deploy until the owner gives the explicit release word.',
  'Use existing evidence retention and complete/read-flight-recording for truthful landing, with references rather than reassignment of already-owned runs. No new executor or orchestration framework.']};
fs.writeFileSync(dir+'plan/mission.json',JSON.stringify(mission,null,2)+'\n');
let opener=fs.readFileSync('flight-work/frontier-derive-inspect-20261116/work/plan/open.mjs','utf8').replaceAll('frontier-derive-inspect-20261116','frontier-derive-root-20261116');
opener=opener.replace(/ownerStatement:'[^']*'/,"ownerStatement:'The owner explicitly authorized the scoped whole-run derive fix preserving root, hierarchy, order and data bindings, shared-contract and existing-crawl verification, local commit and truthful landing for testing. Use existing fixed reads only for evidence. No new Host API/runtime/estate feature, no new business run, and no push or deployment until the owner separately authorizes release.'");
fs.writeFileSync(dir+'plan/open.mjs',opener);console.log(JSON.stringify({agentId:mission.agentId,steps:phases,scriptDigest:action.scriptDigest,estateCalls:0,applicationEdits:0}));
