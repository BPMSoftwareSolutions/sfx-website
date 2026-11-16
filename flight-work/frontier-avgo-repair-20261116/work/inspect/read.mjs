import fs from 'node:fs';
import crypto from 'node:crypto';
import {openCliSession} from '../../../../scripts/records/cli-session.mjs';
import {createSfxApiClient} from '../../../../src/sfx-api/client.js';
import {sfxApiPolicy} from '../../../../src/policy/sfx-api.js';
const input=JSON.parse(process.argv[2]);
const session=await openCliSession();if('why' in session)throw Error(session.why);
const client=createSfxApiClient({origin:session.endpoint,policy:sfxApiPolicy,logger:{debug(){},warn(){}}});
const result=[];
const catalogue=await client.call('readCircuits',{answer:'circuits',token:session.token});
if(catalogue.kind!=='answer')throw Error(JSON.stringify(catalogue));
fs.mkdirSync(input.directory,{recursive:true});
const keep=(name,body)=>{const text=JSON.stringify(body,null,2)+'\n';const path=`${input.directory}/${name}.json`;fs.writeFileSync(path,text);return {path,bytes:Buffer.byteLength(text),digest:`sha256:${crypto.createHash('sha256').update(text).digest('hex')}`};};
result.push(keep('catalogue',catalogue.body));
for(const capabilityId of input.capabilities){
  const detail=await client.call('readCircuitDetails',{answer:'details',token:session.token,params:{capabilityId}});
  const scenario=await client.call('readCircuitScenario',{answer:'scenario',token:session.token,params:{capabilityId}});
  if(detail.kind!=='answer'||scenario.kind!=='answer')throw Error(JSON.stringify({capabilityId,detailKind:detail.kind,scenarioKind:scenario.kind}));
  result.push(keep(`${capabilityId}.details`,detail.body),keep(`${capabilityId}.scenario`,scenario.body));
}
console.log(JSON.stringify({ok:true,artifacts:result,catalogueDigest:catalogue.digest,readAt:new Date().toISOString()}));
