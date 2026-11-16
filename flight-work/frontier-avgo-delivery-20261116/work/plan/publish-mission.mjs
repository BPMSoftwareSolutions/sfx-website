import fs from 'node:fs';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';

const dir='flight-work/frontier-avgo-delivery-20261116/work/';
const sha=value=>'sha256:'+crypto.createHash('sha256').update(value).digest('hex');
const pin=path=>({path,digest:sha(fs.readFileSync(path))});
const ids=['executive-financial-report.v1','objective-pursuit.v1'];
const schema=(id,value)=>{const schemaText=JSON.stringify(value);return{id,revision:'1',schemaText,digest:sha(schemaText)};};
const base=JSON.parse(fs.readFileSync(dir+'plan/mission.json','utf8'));
const head=spawnSync('git',['rev-parse','HEAD'],{encoding:'utf8',windowsHide:true});
if(head.status!==0)throw Error('Cannot pin HEAD');
const input={
  contractId:'publish-existing-outcome-views.v1',baseCommit:head.stdout.trim(),
  store:{blobEndpoint:'https://sfxweb878efc24.blob.core.windows.net',contentContainer:'content'},
  actor:{principalId:base.principalId,name:'Sidney Jones'},
  root:{runId:'7955274c-2678-a7ed-7bff-ba223d0e9344',outputDigest:'sha256:e36b471065e195e694a0cbdcbab260fa12ec36c3a19c195561ae11138faba0f6'},
  source:{readRunId:'0762151c-cece-eaaa-b335-aedbdc973510',path:dir+'inspect/report-source.json',artifactKind:'objective-pursuit:611bcfe7-75a6-482a-9d61-05c80d0dde4f#3',retainedDigest:'sha256:06f620b7bd03f862ae51661d75f32022b03a6a5d8428993b304dd3a21fc41553'},
  report:{bodyDigest:'sha256:864216df58414e9c675d3d9b5c2fe12eef3488da8360b1594f80eee6aa96dbc6',bodyBytes:28172},
  views:ids.map(contractId=>({contractId,path:dir+'view/'+contractId+'.json',expectedEtag:'new'})),
  files:[...ids.map(id=>pin(dir+'view/'+id+'.json')),pin(dir+'inspect/report-source.json'),pin('designs/report-outcome-delivery/index.html')]
};
const script=dir+'view/publish.mjs';
const mission={
  ...base,agentId:'frontier-avgo-delivery-publish-20261116',promiseId:'avgo-delivery-publish-20261116',
  workClass:'owner-authorized-existing-outcome-view-publication',
  objective:'Publish the report and generic objective outcome views through the existing view lifecycle, validated against the actual retained MSFT report and run 7955274c-2678-a7ed-7bff-ba223d0e9344, without altering historical execution or deploying consumer code.',
  inputs:{ownerRequest:base.inputs.ownerRequest,publication:input,preview:{path:'designs/report-outcome-delivery/index.html',digest:input.files.at(-1).digest,scope:'Actual retained report, unpublished local preview; browser file navigation was blocked, so no screenshot inspection is claimed.'}},
  obligations:[{obligationId:'published-verified',statement:'Both existing-schema view declarations are conditionally published from the observed new state, read back with exact revision and digest, and render their actual retained samples with no missing fields or binding errors.'}],
  steps:[{
    stepId:'publish-views',purpose:'Validate every pinned candidate and actual sample before any mutation; save and publish the two views with existing lifecycle etags; verify published readback and render the actual report body and actual root-selected child.',dependsOn:[],executor:'frontier',
    action:{script,scriptDigest:sha(fs.readFileSync(script)),cwd:'C:/lab/repos/sfx-website',input:schema('outcome-view-publication-input.v1',{const:input}),output:schema('outcome-view-publication-output.v1',{type:'object',required:['ok','receipts'],properties:{ok:{type:'boolean'},receipts:{type:'array'},error:{type:'string'}}})},
    input,acceptance:{path:'$.ok',equals:true},establishes:['published-verified']
  }],
  constraints:[
    'Publish only the two pinned declaration documents through createOutcomeViews, with existing contract, bounds and actual-sample inspection checks before the first write.',
    'Both view heads must still be absent before publication. Use etag-conditional save and publish; a conflict or failed readback stops without retry or overwrite.',
    'No report admission, finance fetch, objective continuation, artifact retrieval, website source change or deployment.',
    'Keep run 7955274c-2678-a7ed-7bff-ba223d0e9344 truthful: its final selected child remains the completion declaration and its root remains not fulfilled.',
    'Retain actual effect receipts, readback revisions, canonical digests, evidence locators and any partial failure in the identity database through the established flight recording.'
  ]
};
fs.writeFileSync(dir+'plan/publish-mission.json',JSON.stringify(mission,null,2)+'\n');
let opener=fs.readFileSync(dir+'plan/open.mjs','utf8').replaceAll("const agentId='frontier-avgo-delivery-20261116'","const agentId='frontier-avgo-delivery-publish-20261116'").replaceAll('work/plan/mission.json','work/plan/publish-mission.json');
opener=opener.replace(/ownerStatement:'[^']*'/,"ownerStatement:'The owner requested a professional visual report driven by the outcome view. Publish exactly the reviewed report and objective view declarations through the existing lifecycle; retain actual readback and keep historical run status unchanged.'");
fs.writeFileSync(dir+'plan/publish-open.mjs',opener);
console.log(JSON.stringify({draftOnly:true,agentId:mission.agentId,baseCommit:input.baseCommit,scriptDigest:mission.steps[0].action.scriptDigest,files:input.files}));
