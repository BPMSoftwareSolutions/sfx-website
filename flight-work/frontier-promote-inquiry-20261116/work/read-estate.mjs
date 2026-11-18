import fs from 'node:fs';
import {openCliSession} from '../../../scripts/records/cli-session.mjs';
import {createSfxApiClient} from '../../../src/sfx-api/client.js';
import {createEstate} from '../../../src/sfx-api/estate.js';
import {sfxApiPolicy} from '../../../src/policy/sfx-api.js';
const dir='flight-work/frontier-promote-inquiry-20261116/work/inspect/';fs.mkdirSync(dir,{recursive:true});
const auth=await openCliSession();if('why'in auth)throw Error('SESSION_REQUIRED');
const logger={debug(){},info(){},warn(){},error(){}};
const estate=createEstate({client:createSfxApiClient({origin:auth.endpoint,policy:sfxApiPolicy,logger})});
const catalog=await estate.read('readCircuits',auth.token);if(catalog.disposition!=='answer')throw Error(catalog.disposition);
fs.writeFileSync(dir+'catalog.json',JSON.stringify({at:new Date().toISOString(),...catalog},null,2)+'\n');
const names=catalog.body.map(r=>r.capabilityId);
console.log(JSON.stringify({catalogCount:names.length,relevant:names.filter(n=>/compos|promot|declared-capability-document|artifact|run-evidence/.test(n))}));
for(const capabilityId of ['promote-capability-composition','read-declared-capability-document','request-capability-from-objective-v3']){
 if(!names.includes(capabilityId))continue;
 const details=await estate.readDetails({capabilityId,token:auth.token});if(details.disposition!=='answer')throw Error(capabilityId+':'+details.disposition);
 const root=details.body.sets.scenarios.find(r=>r.is_root===true);
 const contracts=details.body.sets.contracts.filter(r=>r.scenario_id===root.scenario_id&&r.contract_role==='INPUT');
 const schemas=[];
 for(const c of contracts){const answer=await estate.readScenario({capabilityId,token:auth.token,detailId:'contract:'+c.contract_version_pk});if(answer.disposition!=='answer')throw Error(answer.disposition);schemas.push({contractId:c.contract_id,revision:c.contract_version_pk,...answer});}
 fs.writeFileSync(dir+capabilityId+'.json',JSON.stringify({details,schemas},null,2)+'\n');
 console.log(JSON.stringify({capabilityId,revision:details.body.capabilityVersionPk,contracts:schemas.map(s=>({id:s.contractId,revision:s.revision,schema:s.body.detail.body}))}));
}
