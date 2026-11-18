import fs from 'node:fs';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
const dir='flight-work/frontier-derive-root-20261116/work/';
const result=JSON.parse(fs.readFileSync(dir+'result-verify.json','utf8'));
if(!result.ok)throw Error('Verification has not passed');
for(const file of result.source.files){const digest='sha256:'+crypto.createHash('sha256').update(fs.readFileSync(file.path)).digest('hex');if(digest!==file.digest)throw Error('Unverified change: '+file.path);}
const git=args=>execFileSync('git',args,{encoding:'utf8',windowsHide:true}).trim();
if(git(['branch','--show-current'])!=='codex/derive-root-composition')throw Error('Unexpected branch');
if(git(['rev-parse','origin/main'])!==result.base)throw Error('Main advanced; integrate and verify first');
git(['add','--',...result.source.files.map(x=>x.path)]);
console.log(git(['diff','--cached','--stat']));
console.log(git(['commit','-m','Fix whole-run composition derivation from the root']));
const record={head:git(['rev-parse','HEAD']),branch:git(['branch','--show-current']),main:git(['rev-parse','origin/main']),sourceDigest:result.source.digest,files:result.source.files.length,pushed:false};
fs.writeFileSync(dir+'commit.json',JSON.stringify(record,null,2)+'\n');console.log(JSON.stringify(record));
