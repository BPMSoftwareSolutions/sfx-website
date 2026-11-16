// Read-only observation of the actual resolver against the flight's captured declaration, with a mismatched product.
import fs from 'node:fs';
import crypto from 'node:crypto';
import {createDeclarations} from '../../../../src/server/workbench/declarations.js';
import {workbenchPolicy} from '../../../../src/policy/workbench.js';
const body=JSON.parse(fs.readFileSync(new URL('../source/declare-objective-outcome.details.json',import.meta.url),'utf8'));
const calls=[];
const reader=createDeclarations({store:null,reads:{async readDetails(request){calls.push(request.capabilityId);return {disposition:'answer',body,digest:`sha256:${crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex')}`};}},policy:workbenchPolicy,services:[],providers:[],logger:{info(){}},now:Date.now});
const variant=body.sets.capability_intent.find(r=>r.scope==='ROOT_SCENARIO'&&r.field==='variant').value;
const product=body.sets.contracts.find(r=>workbenchPolicy.compose.roles.products.includes(r.contract_role)).contract_id;
const other=body.sets.contracts.find(r=>workbenchPolicy.compose.roles.inputs.includes(r.contract_role)).contract_id;
const principal=JSON.parse(fs.readFileSync(new URL('../plan/mission.json',import.meta.url),'utf8')).principalId;
const matched=await reader.meaning({capabilityId:body.capabilityId,contractId:product},variant,principal,'observation-only');
const mismatched=await reader.meaning({capabilityId:body.capabilityId,contractId:other},variant,principal,'observation-only');
console.log(JSON.stringify({producer:body.capabilityId,variant,product,meaning:matched??null,mismatchedContract:other,mismatchedMeaning:mismatched??null,readCapabilities:calls}));
// The same resolver against the contract's explicit mapping and adversarial shared-contract declaration.
const examples=JSON.parse(fs.readFileSync(new URL('../../../../contracts/external/sfx-api/details.schema.json',import.meta.url),'utf8')).examples;
for(const declaration of examples.filter(d=>d.sets)){
 const resolver=createDeclarations({store:null,reads:{async readDetails(){return {disposition:'answer',body:declaration,digest:`sha256:${crypto.createHash('sha256').update(JSON.stringify(declaration)).digest('hex')}`};}},policy:workbenchPolicy,services:[],providers:[],logger:{info(){}},now:Date.now});
 const product=declaration.sets.contracts.find(r=>workbenchPolicy.compose.roles.products.includes(r.contract_role)).contract_id;
 for(const row of declaration.sets.capability_intent.filter(r=>r.scope==='ROOT_SCENARIO'&&r.field==='variant'))console.log(JSON.stringify({producer:declaration.capabilityId,variant:row.value,product,meaning:(await resolver.meaning({capabilityId:declaration.capabilityId,contractId:product},row.value,principal,'observation-only'))??null}));
}
