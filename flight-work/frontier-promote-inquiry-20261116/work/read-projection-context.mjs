import fs from 'node:fs';
import {openCliSession} from '../../../scripts/records/cli-session.mjs';
import {createSfxApiClient} from '../../../src/sfx-api/client.js';
import {createEstate} from '../../../src/sfx-api/estate.js';
import {sfxApiPolicy} from '../../../src/policy/sfx-api.js';
const dir='flight-work/frontier-promote-inquiry-20261116/work/inspect/';
const auth=await openCliSession();if('why'in auth)throw Error('SESSION_REQUIRED');
const logger={debug(){},info(){},warn(){},error(){}};
const estate=createEstate({client:createSfxApiClient({origin:auth.endpoint,policy:sfxApiPolicy,logger})});
for(const capabilityId of ['project-flow-composition','read-declared-composition','compose-canonical-scenario-graph','read-declared-execution-graph','run-declared-graph','read-run-graphs','compile-capability-dsl']){
 const details=await estate.readDetails({capabilityId,token:auth.token});if(details.disposition!=='answer'){console.log(JSON.stringify({capabilityId,disposition:details.disposition}));continue;}
 const root=details.body.sets.scenarios.find(r=>r.is_root===true);
 const contracts=details.body.sets.contracts.filter(r=>r.scenario_id===root.scenario_id);
 const schemas=[];
 for(const c of contracts){const answer=await estate.readScenario({capabilityId,token:auth.token,detailId:'contract:'+c.contract_version_pk});if(answer.disposition!=='answer')throw Error(answer.disposition);schemas.push({contractId:c.contract_id,role:c.contract_role,revision:c.contract_version_pk,...answer});}
 fs.writeFileSync(dir+capabilityId+'.json',JSON.stringify({details,schemas},null,2)+'\n');
 console.log(JSON.stringify({capabilityId,revision:details.body.capabilityVersionPk,contracts:schemas.map(s=>({id:s.contractId,role:s.role,revision:s.revision,schema:s.body.detail.body})),sets:Object.keys(details.body.sets)}));
}
