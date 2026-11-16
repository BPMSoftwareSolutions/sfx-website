// Local composition only. Parent fills successful install/readback and view-publication evidence before opening.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const basePath='flight-work/frontier-avgo-repair-20261116/work/plan/read-mission.json';
const base=JSON.parse(fs.readFileSync(basePath,'utf8'));
const dir='flight-work/frontier-avgo-delivery-20261116/work/prove/';
const prior='flight-work/frontier-avgo-repair-20261116/work/';
const configPath=process.argv[2]??dir+'proof-input.json';
const config=JSON.parse(fs.readFileSync(configPath,'utf8'));
const sha=bytes=>'sha256:'+crypto.createHash('sha256').update(bytes).digest('hex');
const snap=(id,schema)=>{const schemaText=JSON.stringify(schema);return{id,revision:'1',schemaText,digest:sha(schemaText)};};
const filesUnder=directory=>fs.readdirSync(directory,{withFileTypes:true}).flatMap(entry=>{
 const file=path.posix.join(directory,entry.name);return entry.isDirectory()?filesUnder(file):[file];
});
const rootAuthorityPath=prior+'source/request-capability-from-objective-v3.authority.json';
const artifactAuthorityPath=prior+'source/read-retained-artifact.authority.json';
const acceptancePolicyPath=prior+'closure-v2/acceptance-policy.json';
const financeAuthorityPath=prior+'finance/candidate-authority.json';
const script=dir+'fly-proof.mjs';
const files=[...['fly-proof.mjs','read-proof.mjs','report-proof.mjs','render-readback.mjs','published-views.mjs','timing-proof.mjs'].map(name=>dir+name),
 rootAuthorityPath,artifactAuthorityPath,acceptancePolicyPath,...config.sourcePaths,
 'scripts/records/cli-session.mjs','scripts/records/generated/records.js',
 'flight-work/frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs',
 ...filesUnder('src'),...filesUnder('contracts'),...filesUnder('public/css')];
const sourcePins=[...new Set(files)].sort().map(file=>({path:file,digest:sha(fs.readFileSync(file))}));
const sourcePinsPath=dir+'source-pins.json';
fs.writeFileSync(sourcePinsPath,JSON.stringify(sourcePins,null,2)+'\n');
const input={caseId:'avgo-delivery',proofAgentId:'frontier-avgo-delivery-proof-20261116',
 objective:'Generate the executive financial report for AVGO.',ticker:'AVGO',modules:['financial-data','statistics'],
 requestTemplate:config.requestTemplate,requireReport:true,requireUi:true,objectiveTimeoutSeconds:600,retentionChunkLimit:921600,
 rootAuthorityPath,artifactAuthorityPath,acceptancePolicyPath,financeAuthorityPath,artifactDigestInput:'contentDigest',
 reportLedgerPolicy:config.reportLedgerPolicy,sourcePinsPath,pins:[{path:sourcePinsPath,digest:sha(fs.readFileSync(sourcePinsPath))}],
 contentStore:config.contentStore??null,publishedViews:config.publishedViews??[],
 expectedControllerRevision:config.expectedControllerRevision??null,
 prerequisiteRepairEvidence:config.prerequisiteRepairEvidence??[]};
const schema={type:'object',additionalProperties:false,required:Object.keys(input),
 properties:Object.fromEntries(Object.entries(input).map(([key,value])=>[key,{const:value}]))};
const outputSchema={type:'object',required:['ok','caseId','stage','runs'],properties:{ok:{type:'boolean'},caseId:{const:input.caseId},
 stage:{type:'string'},runs:{type:'array',items:{type:'string'}},parent:{type:'object'},finance:{type:'array'},report:{type:'object'},
 ui:{type:'object'},inference:{type:'object'},evidence:{type:'object'}}};
const obligations=[
 {obligationId:'one-report',statement:'One fresh ordinary AVGO objective generates exactly one non-trial report, returns that actual report as its final nested outcome, and does not repeat or block any call.'},
 {obligationId:'finance',statement:'The report contains exactly one financial-data and one statistics FETCHED ledger receipt with HTTP2xx and source hashes, bound to its two nested successful finance executions with no finance failures.'},
 {obligationId:'closure',statement:'Root returns FULFILLED and ANSWERED with committed retention and no continuation. If structured acceptance executes, independently recomputed evidence must bind all admitted predicates and constraints. Record actual JEV, ask-model, report counts and facade timing.'},
 {obligationId:'artifact',statement:'Independently retrieved retained Markdown bytes match report identity, length, delivery digest and the inline body displayed to the user.'},
 {obligationId:'published-views',statement:'The production content store returns the exact pinned published report/root view revisions; current pinned UI code renders the actual final report body and truthful parent status through those declarations without unknown fields.'}
];
const ready=input.prerequisiteRepairEvidence.length>0 && input.publishedViews.length===2 && Boolean(input.contentStore?.blobEndpoint)
 && /^sha256:[a-f0-9]{64}$/.test(input.expectedControllerRevision);
const mission={...base,agentId:input.proofAgentId,promiseId:'avgo-delivery-proof-20261116',
 objective:'Verify one AVGO rerun after the finance/closure repair and outcome-view publication: exact nested finance successes, one report, root fulfillment, retained artifact digest, actual inference counts, and published report rendering.',
 inputs:{ownerRequest:base.inputs.ownerRequest,parentFlight:'frontier-avgo-delivery-20261116',originalRunId:'9e2ea824-c8ca-2d37-6972-c5b6352600f3',
  originalEntryEvidence:config.originalEntryEvidence,prerequisiteRepairEvidence:input.prerequisiteRepairEvidence,
  viewPublicationEvidence:config.viewPublicationEvidence??[],contentStore:input.contentStore,publishedViews:input.publishedViews,
  expectedControllerRevision:input.expectedControllerRevision,
  sourcePins:{path:sourcePinsPath,digest:sha(fs.readFileSync(sourcePinsPath)),files:sourcePins.length},
  uiProofScope:'Current pinned source renders actual retained API data using actual published content-store declarations. This is not a browser or deployed-conversation persistence claim.',readyToOpen:ready},
 obligations,steps:[{stepId:'prove-avgo',purpose:'Read current published views; admit the one original AVGO objective; verify complete retained proof and render its exact report.',dependsOn:[],executor:'frontier',
  action:{script,scriptDigest:sha(fs.readFileSync(script)),cwd:'C:/lab/repos/sfx-website',input:snap('avgo-delivery-proof-input.v1',schema),output:snap('avgo-delivery-proof-output.v1',outputSchema)},
  input,acceptance:{path:'$.ok',equals:true},establishes:obligations.map(row=>row.obligationId)}],
 constraints:['One natural AVGO objective only; no extra objectives, forced entry kind, scope grants, retries or report regeneration.',
  'Do not open until successful exact install/readback evidence and both published view identities/etags are supplied and the mission is regenerated.',
  'Content-store reads are GET-only through the existing adapter and qualified contracts. The proof does not publish content or mutate capability/provider declarations.',
  'Subsequent estate calls are the existing retained-turn and artifact reads, optional structured verifier evidence read, and identity-evidence retention of actual success or failure.',
  'Trace completeness is not payload completeness. Finance proof binds independently read report bytes and its deterministic source ledger to actual nested success observations.',
  'Record actual JEV and ask-model invocations with facade timestamps; report governed prose passes are distinct and must not be mislabeled as ask-model calls.',
  'Do not print report prose, tokens or credentials. Keep actual run/evidence references and digests. No push, deployment, production conversation write or extra testing workflow.']};
fs.writeFileSync(dir+'proof-mission.json',JSON.stringify(mission,null,2)+'\n');
console.log(JSON.stringify({readyToOpen:ready,agentId:mission.agentId,scriptDigest:mission.steps[0].action.scriptDigest,sourceFiles:sourcePins.length}));
