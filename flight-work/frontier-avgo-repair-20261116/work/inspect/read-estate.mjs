import fs from 'node:fs';
import crypto from 'node:crypto';
import {observe} from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const input=JSON.parse(process.argv[2]);
const reads=[];
for(const request of input.requests){
 const payload=request.fromLanguage?{language:reads.find(x=>x.label===request.fromLanguage)?.output?.language}:request.input;
 const r=await observe(request.capability,payload,{timeout:120});
 const ok=r.exitCode===0&&r.output!==null;
 console.error(JSON.stringify({label:request.label,capability:request.capability,runId:r.runId,ok,error:ok?undefined:r.error}));
 const reading={label:request.label,capability:request.capability,runId:r.runId,ok,output:r.output,error:r.error};
 reads.push(reading);
 if(!ok)break;
 if(request.sourcePath){const source=request.sourceMember?r.output[request.sourceMember]:r.output;const bytes=JSON.stringify(source??null,null,2)+'\n';fs.writeFileSync(request.sourcePath,bytes);reading.source={path:request.sourcePath,bytes:Buffer.byteLength(bytes),digest:`sha256:${crypto.createHash('sha256').update(bytes).digest('hex')}`};}
}
console.log(JSON.stringify({ok:reads.length===input.requests.length&&reads.every(x=>x.ok),reads:reads.map(({output,...r})=>({...r,outputKeys:Object.keys(output??{}),language:output?.language,documentInstalled:output?.documentInstalled,documentDigest:output?.documentDigest,status:output?.status}))}));
