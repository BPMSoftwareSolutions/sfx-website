import fs from 'node:fs';
import {openCliSession} from '../../../../scripts/records/cli-session.mjs';
import {createSfxApiClient} from '../../../../src/sfx-api/client.js';
import {sfxApiPolicy} from '../../../../src/policy/sfx-api.js';
const auth=await openCliSession();if('why' in auth)throw Error(auth.why);
const client=createSfxApiClient({origin:auth.endpoint,policy:sfxApiPolicy,logger:{debug(){},warn(){}}});
const dir=new URL('../source/',import.meta.url);
await Promise.all(process.argv.slice(2).map(async capabilityId=>{
 const d=await client.call('readCircuitDetails',{answer:'details',token:auth.token,params:{capabilityId}});
 if(d.kind!=='answer')throw Error(`${capabilityId}: ${d.kind}`);
 fs.writeFileSync(new URL(`${capabilityId}.details.json`,dir),JSON.stringify(d.body,null,2)+'\n');
 const inputs=(d.body.sets.contracts??[]).filter(c=>c.contract_role==='INPUT');
 for(const c of inputs){const result=await client.call('readCircuitScenario',{answer:'scenario',token:auth.token,params:{capabilityId},query:{detailId:`contract:${c.contract_version_pk}`}});if(result.kind!=='answer')throw Error(`${capabilityId} input: ${result.kind}`);fs.writeFileSync(new URL(`${capabilityId}.${c.contract_id}.json`,dir),JSON.stringify(result.body,null,2)+'\n');console.log(JSON.stringify({capabilityId,contractId:c.contract_id,file:`${capabilityId}.${c.contract_id}.json`,detail:result.body.detail??null}));}
}));
