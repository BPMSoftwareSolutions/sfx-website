import fs from 'node:fs';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
const input=JSON.parse(process.argv[2]);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const git=(args,options={})=>execFileSync('git',args,{encoding:'utf8',maxBuffer:20*1024*1024,...options}).trim();
for(const p of input.pins)if(sha(fs.readFileSync(p.path))!==p.digest)throw Error('Changed pin: '+p.path);
const inventory=fs.readFileSync(input.inventory,'utf8').trim().split(/\r?\n/).slice(1).map(l=>{const[kind,path,bytes,digest]=l.split('\t');return{kind,path,bytes:Number(bytes),digest};});
function verifyCommit(){
 const commit=git(['rev-parse','HEAD']);
 if(git(['rev-parse','HEAD^'])!==input.base)throw Error('Release parent differs');
 const paths=git(['diff-tree','--no-commit-id','--name-only','-r','HEAD']).split(/\r?\n/).sort();
 if(JSON.stringify(paths)!==JSON.stringify(inventory.map(r=>r.path).sort()))throw Error('Release path set differs');
 for(const r of inventory){const b=execFileSync('git',['cat-file','blob',`HEAD:${r.path}`],{maxBuffer:20*1024*1024});if(b.length!==r.bytes||sha(b)!==r.digest)throw Error('Release blob differs: '+r.path);}
 return commit;
}
if(input.mode==='commit'){
 if(git(['rev-parse','HEAD'])!==input.base)throw Error('Base moved');
 const staged=JSON.parse(execFileSync(process.execPath,[input.stager,'--stage'],{encoding:'utf8',maxBuffer:20*1024*1024}));
 if(!staged.ok||staged.stagedFiles!==inventory.length)throw Error('Staging acceptance failed');
 git(['commit','-m','Show objective fulfillment and actual outcome producer in Workbench']);
 const commit=verifyCommit();
 console.log(JSON.stringify({ok:true,stage:'commit',commit,tree:git(['rev-parse','HEAD^{tree}']),files:inventory.length,workingFilesWritten:0}));
}else if(input.mode==='push'){
 const commit=verifyCommit();
 if(git(['ls-remote','origin','refs/heads/main']).split(/\s/)[0]!==input.remoteBefore)throw Error('Remote main moved; re-evaluate release before pushing');
 const result=git(['push','origin','HEAD:refs/heads/main']);
 console.log(JSON.stringify({ok:true,stage:'push',commit,result}));
}else if(input.mode==='verify'){
 const commit=verifyCommit();
 const health=await(await fetch('https://www.sidefx.io/healthz')).json();
 const ready=await(await fetch('https://www.sidefx.io/healthz/ready')).json();
 const ok=health.build===commit.slice(0,12)&&ready.store==='azure-table';
 console.log(JSON.stringify({ok,stage:'verify',commit,health,ready}));
}else throw Error('Unknown release stage');
