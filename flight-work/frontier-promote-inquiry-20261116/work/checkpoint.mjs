// Flight-local checkpoints only; implementation and commit use ordinary Frontier local tools.
import fs from 'node:fs';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
const input=JSON.parse(process.argv[2]),dir='flight-work/frontier-promote-inquiry-20261116/work/';
const sha=b=>'sha256:'+crypto.createHash('sha256').update(b).digest('hex');
const runs=[];
function command(file,args){const started=Date.now(),r=spawnSync(file,args,{encoding:'utf8',windowsHide:true,maxBuffer:32*1024*1024});const row={file,args,exitCode:r.status,elapsedMilliseconds:Date.now()-started,stdout:r.stdout??'',stderr:r.stderr??'',error:r.error?.message??null};runs.push(row);return row;}
function git(args){const r=command('git',args);if(r.exitCode!==0)throw Error('GIT_READ_FAILED');return r.stdout.trim();}
function material(){const changed=git(['diff','--name-only',input.base]).split(/\r?\n/),newFiles=git(['ls-files','--others','--exclude-standard']).split(/\r?\n/);
 const paths=[...new Set([...changed,...newFiles].filter(p=>p&&!p.startsWith('flight-work/')))].sort();
 const bad=paths.filter(p=>!input.allowedPrefixes.some(prefix=>p.startsWith(prefix))&&!input.allowedFiles.includes(p));
 if(bad.length)throw Error('CHANGES_OUTSIDE_PLANNED_SOURCE_SCOPE: '+bad.join(', '));
 const files=paths.map(path=>({path,digest:fs.existsSync(path)?sha(fs.readFileSync(path)):null}));return{files,digest:sha(JSON.stringify(files))};}
let ok=false,code=null,before=null,head=null;
try{
 head=git(['rev-parse','HEAD']);if(git(['branch','--show-current'])!=='main')throw Error('OWNER_REQUIRES_MAIN');before=material();
 if(!before.files.length)throw Error('NO_SCOPED_IMPLEMENTATION');
 if(command('git',['diff','--check']).exitCode!==0)throw Error('WHITESPACE_CHECK_FAILED');
 if(input.phase==='verify'){
  for(const [file,args] of input.checks){if(command(file,args).exitCode!==0)throw Error('REGISTERED_CHECK_FAILED');}
  if(material().digest!==before.digest)throw Error('VERIFICATION_CHANGED_SOURCE');
 }else if(input.phase==='commit'){
  const verification=JSON.parse(fs.readFileSync(dir+'result-verify.json','utf8'));
  if(verification.ok!==true||verification.source.digest!==before.digest)throw Error('COMMIT_SOURCE_DIFFERS_FROM_VERIFIED_SOURCE');
  if(head===input.base||git(['status','--porcelain','--untracked-files=no'])!=='')throw Error('VERIFIED_CHANGES_NOT_COMMITTED');
 }else if(input.phase!=='implementation')throw Error('UNKNOWN_PHASE');
 ok=true;
}catch(error){code=error.message;}
const logPath=dir+'commands-'+input.phase+'.json';fs.writeFileSync(logPath,JSON.stringify(runs,null,2)+'\n');
const result={ok,phase:input.phase,code,base:input.base,head,source:before,commands:runs.map(({stdout,stderr,...r})=>r),log:{path:logPath,digest:sha(fs.readFileSync(logPath))},pushed:false};
fs.writeFileSync(dir+'result-'+input.phase+'.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
