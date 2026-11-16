// Current-source GET only, within the recorded inspection/candidate-authoring step.
import fs from 'node:fs';
import {openCliSession} from '../../../../scripts/records/cli-session.mjs';
import {createSfxApiClient} from '../../../../src/sfx-api/client.js';
import {sfxApiPolicy} from '../../../../src/policy/sfx-api.js';
const [capabilityId,...ids]=process.argv.slice(2);
const auth=await openCliSession();if('why' in auth)throw Error(auth.why);
const client=createSfxApiClient({origin:auth.endpoint,policy:sfxApiPolicy,logger:{debug(){},warn(){}}});
for(const detailId of ids){
const r=await client.call('readCircuitScenario',{answer:'scenario',token:auth.token,params:{capabilityId},query:{detailId}});
if(r.kind!=='answer')throw Error(JSON.stringify({detailId,result:r}));
const path=new URL(`./${capabilityId}.${detailId.replace(':','-')}.json`,import.meta.url);fs.writeFileSync(path,JSON.stringify(r.body,null,2)+'\n');
console.log(JSON.stringify({detailId,digest:r.digest,keys:Object.keys(r.body),detail:r.body.detail},(_k,v)=>typeof v==='string'&&v.length>4000?`${v.slice(0,4000)} [${v.length} chars]`:v));
}
