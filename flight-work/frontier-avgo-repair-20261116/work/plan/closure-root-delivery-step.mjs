import fs from 'node:fs';
import crypto from 'node:crypto';
import {observe} from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
const input=JSON.parse(process.argv[2]),sha=v=>'sha256:'+crypto.createHash('sha256').update(v).digest('hex');
for(const p of input.pins)if(sha(fs.readFileSync(p.path))!==p.digest)throw Error('Pinned source changed: '+p.path);
const requests=JSON.parse(fs.readFileSync(input.requestsPath,'utf8')),request=requests[input.mode];
const r=await observe(request.capability,request.input,{timeout:120});
let ok=r.exitCode===0&&r.output!==null,receipt=null;
if(ok&&input.mode==='retain')ok=r.output.disposition==='COMMITTED';
else if(ok&&['preflight','commit'].includes(input.mode)){
 const receipts=[];for(const set of r.output.result??[])for(const row of Array.isArray(set)?set:[]){if(typeof row?.value!=='string')continue;try{const v=JSON.parse(row.value);if(v.contractId==='engineering-change-receipt.v1')receipts.push(v);}catch{}}
 receipt=receipts[0]??null;
 ok=r.output.disposition==='COMMITTED'&&receipts.length===1&&receipt.mode===input.mode&&receipt.sourceDigest===request.input.payload.sourceDigest&&receipt.disposition===(input.mode==='preflight'?'APPLIED_AND_ROLLED_BACK':'APPLIED')&&receipt.ledger?.disposition===(input.mode==='preflight'?'NOT_RECORDED_PREFLIGHT':'RECORDED');
}else if(ok&&input.mode==='readback'){
 const normalize=s=>s.replaceAll('\r\n','\n').replace(/^(CREATE\s+(OR\s+ALTER\s+)?|ALTER\s+)PROCEDURE/i,'CREATE PROCEDURE').trim();
 ok=typeof r.output.value?.definition==='string'&&normalize(r.output.value.definition)===normalize(fs.readFileSync(input.sourcePath,'utf8'))&&r.output.value.canExecute===1;
}
const value=JSON.stringify(r.output,null,2)+'\n';fs.writeFileSync(input.outputPath,value);
console.log(JSON.stringify({ok,stage:input.mode,runId:r.runId,outputPath:input.outputPath,outputDigest:sha(value),engineeringReceipt:receipt,error:r.error??null}));
