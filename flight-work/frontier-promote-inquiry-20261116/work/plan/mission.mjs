// Mission authorship only. The existing flight foundation composes the executable plan at open.
import fs from 'node:fs';
import crypto from 'node:crypto';
const d='flight-work/frontier-promote-inquiry-20261116/work/';
const sha=v=>'sha256:'+crypto.createHash('sha256').update(v).digest('hex');
const snap=(id,schema)=>{const schemaText=JSON.stringify(schema);return{id,revision:'1',schemaText,digest:sha(schemaText)};};
const compositionId='m0mltqnw97dlf',exactUrl=`https://www.sidefx.io/admin/workbench/compose/${compositionId}`;
const observationPath=d+'inspect/observations.json';
const bootstrap={scope:'Disclosed prior planning/bootstrap work; not retrospectively claimed as plan execution.',
 reads:['Root read mandatory repository instructions and prior flight templates, discovered connected-tool availability, and read git state.','Root fetched origin/main and, as explicitly requested by the owner, switched to main and fast-forwarded to a73e89c. Working tree was clean.','Plan author read only prior investigation mission/open templates to prepare this bounded successor.'],estateCalls:0,applicationEdits:0};
fs.writeFileSync(d+'plan/bootstrap-observation.json',JSON.stringify(bootstrap,null,2)+'\n');
const input={compositionId,observationPath};
const mission={contractId:'flight-mission.v2',class:'general',principalId:'565de6d4-ebcd-408b-9359-04d21dc62183',
 agentId:'frontier-promote-inquiry-20261116',promiseId:'promote-inquiry-20261116',workClass:'owner-authorized-read-only-investigation',
 objective:'Explain what happened to promotion for composition m0mltqnw97dlf after the deployed whole-run derivation change. Establish the actual live state, the source/contract restriction that causes it, the existing promotion path and the current estate evidence needed to distinguish regression from unsupported projection. Stay on main. No product changes or promotion execution.',
 inputs:{ownerRequest:'I pushed it. We need to stay on main. Now, what happened to the ability to promote it?',compositionId,exactUrl,base:'a73e89c',bootstrap,
 localWork:['After opening, inspect the exact composition and its Review screen with read-only browser navigation, snapshots and screenshots. Do not submit any form or run an operation through the page.',
 'Read current generic composition/derive/promotion source, schemas, content, tests and relevant governing docs. Record exact source references and fingerprints explaining current versus prior behavior.',
 'Read the current full authorized catalogue, session and relevant capability details through existing fixed APIs as needed. If declaration contents require an estate read, use only an existing discovered read-declaration capability through normal admission/output/evidence, pinned to the observed declared input contract. Never invent a Host API operation or treat a read as authorization for promotion.',
 'Use flight-local scripts and working artifacts for these bounded reads and findings. Record actual evidence and uncertainty; do not manufacture an executable projection or claim historical evidence is current.',
 'Write inspect/observations.json with actual source/browser evidence and explanation, execute the declared finish checkpoint, retain working evidence through existing identity run-evidence and flight-recording capabilities, and land the exact diagnosis. No application source edits, commits or deployment.']},
 obligations:[{obligationId:'explained',statement:'The exact live composition promotion state and the source/contract behavior causing it are established with evidence; any claimed estate availability or absence is verified through current authorized reads.'}],
 steps:[{stepId:'inspect-promotion',purpose:'Inspect the specified composition, generic promotion restriction and current estate declarations as needed; retain an evidence-backed explanation without executing promotion or changing product behavior.',dependsOn:[],executor:'frontier',
 action:{script:d+'inspect/finish.mjs',scriptDigest:sha(fs.readFileSync(d+'inspect/finish.mjs')),cwd:'C:/lab/repos/sfx-website',
 input:snap('promotion-inquiry-input.v1',{const:input}),
 output:snap('promotion-inquiry-output.v1',{type:'object',additionalProperties:true,required:['ok','compositionId','explanation','sources','browser'],properties:{ok:{type:'boolean'},compositionId:{const:compositionId},explanation:{type:'string',minLength:1},sources:{type:'array',minItems:1,items:{type:'object'}},browser:{type:'object',required:['observed','url'],properties:{observed:{const:true},url:{type:'string'}}}}})},
 input,acceptance:{path:'$.ok',equals:true},establishes:['explained']}],
 constraints:['Stay on main; preserve concurrent work. No application or estate feature edit, commit, push or deployment.',
 'No promotion, derive, import, objective, report or provider execution. Only existing plan/evidence/recording operations and current discovered read-declaration operations are admitted for this investigation.',
 'Read-only CUA is limited to the supplied composition, its review and relevant source-run links. No POST or form submission.',
 'Use the existing fixed Host API surface and authorized session custody. Never print or retain credentials.',
 'Do not infer field-level binding expressions or executable composition from visual adjacency or payload similarity.',
 'Preserve bootstrap chronology and any actual failures/deviations; no retrospective plan claim.',
 'Use existing record-step.mjs with runIds:[] when native runs already have owners; reference those identities and digests rather than reassign them.']};
fs.writeFileSync(d+'plan/mission.json',JSON.stringify(mission,null,2)+'\n');
let open=fs.readFileSync('flight-work/frontier-derive-inspect-20261116/work/plan/open.mjs','utf8').replaceAll('frontier-derive-inspect-20261116','frontier-promote-inquiry-20261116');
open=open.replace(/ownerStatement:'[^']*'/,"ownerStatement:'The owner requests an explanation of promotion availability for the supplied composition after pushing the whole-run derive fix, and explicitly requires staying on main. Perform bounded read-only browser, source, current catalogue/session and relevant declaration reads through existing interfaces. No promotion, report, product fix, commit, push or deployment is authorized by this inquiry. Existing flight plan/evidence/recording operations and discovered read-declaration capability reads support it.'");
fs.writeFileSync(d+'plan/open.mjs',open);
console.log(JSON.stringify({prepared:true,agentId:mission.agentId,exactUrl,scriptDigest:mission.steps[0].action.scriptDigest,estateCalls:0}));
