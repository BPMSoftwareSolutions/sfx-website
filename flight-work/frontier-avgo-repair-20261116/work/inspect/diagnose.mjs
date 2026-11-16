import fs from 'node:fs';
import crypto from 'node:crypto';
import {observe,eventsOf} from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const input=JSON.parse(process.argv[2]);const reads=[];
for(const q of input.reads){
 const r=await observe(q.capability,q.input,{timeout:120});const ok=r.exitCode===0&&r.output!==null;
 console.error(JSON.stringify({label:q.label,runId:r.runId,ok}));
 const record={label:q.label,runId:r.runId,ok,error:r.error};reads.push(record);
 if(!ok){console.log(JSON.stringify({ok:false,reads,diagnostic:null}));process.exit(0);}
 const source=q.sourceMember?r.output[q.sourceMember]:r.output;const bytes=JSON.stringify(source??null,null,2)+'\n';fs.writeFileSync(q.sourcePath,bytes);
 record.source={path:q.sourcePath,bytes:Buffer.byteLength(bytes),digest:`sha256:${crypto.createHash('sha256').update(bytes).digest('hex')}`};
}
const r=await observe(input.diagnostic.capability,input.diagnostic.input,{timeout:120});
const events=r.runId?await eventsOf(r.runId):null;
const failures=(events?.events??[]).filter(e=>e.kind==='execution-failure-testimony.v1'||(e.kind==='observation'&&e.payload?.disposition==='failed'));
const diagnostic={runId:r.runId,exitCode:r.exitCode,error:r.error,output:r.output,eventsRead:events!==null,eventCount:events?.events?.length??0,failures};
const captured=!!r.runId&&events!==null&&(failures.length>0||r.output?.status==='FETCHED'||r.output?.status==='FAILED');
console.log(JSON.stringify({ok:captured,reads,diagnostic}));
