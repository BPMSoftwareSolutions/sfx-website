// One-flight verification driver. Uses the repository's existing generator and checks on HEAD + owned.patch.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync,spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../../../..');
const head='7b52b80f16531049821eee89a93664fe3131fcbd';
const patch=path.join(here,'owned.patch');
const expected='32c4ba9f449b9b22697063ed9f87d5fdcb9a263e70490950d27a7699d9bbc60c';
const digest=data=>crypto.createHash('sha256').update(data).digest('hex');
if(digest(fs.readFileSync(patch))!==expected)throw Error('Owned patch differs from approved input');
const snapshot=path.join(here,'checked-source-final');
const logs=path.join(here,'validation-final');
fs.mkdirSync(logs,{recursive:true});
if(fs.existsSync(snapshot))throw Error('Snapshot already exists; preserve it and inspect before another build');
fs.mkdirSync(snapshot);
console.log(JSON.stringify({phase:'materializing',head,patchSha256:expected,snapshot}));
const archive=execFileSync('git',['archive',head],{cwd:root,maxBuffer:512*1024*1024});
execFileSync('tar',['-xf','-','-C',snapshot],{input:archive,maxBuffer:1024*1024});
// Existing authoring measurements read installed package metadata at ROOT/node_modules, not through Node resolution.
fs.symlinkSync(path.join(root,'node_modules'),path.join(snapshot,'node_modules'),'junction');
// Git reads resolve the original repository's objects while all paths resolve against this source snapshot.
// No index, branch or repository metadata is written.
const env={...process.env,GIT_DIR:path.join(root,'.git'),GIT_WORK_TREE:snapshot};
execFileSync('git',['apply','--check',patch],{cwd:snapshot,env});
execFileSync('git',['apply',patch],{cwd:snapshot,env});
console.log(JSON.stringify({phase:'materialized',files:execFileSync('git',['ls-tree','-r','--name-only',head],{cwd:snapshot,env,encoding:'utf8'}).trim().split('\n').length}));
const outcomes=[];
async function run(name,args){
 const log=path.join(logs,`${name}.log`);const fd=fs.openSync(log,'w');const started=Date.now();
 console.log(JSON.stringify({phase:'check-started',name,args,log}));
 const exit=await new Promise((resolve,reject)=>{const child=spawn(process.execPath,args,{cwd:snapshot,env,windowsHide:true,stdio:['ignore',fd,fd]});child.once('error',reject);child.once('exit',(code,signal)=>resolve({code,signal}));});
 fs.closeSync(fd);const result={name,...exit,durationMs:Date.now()-started,log};outcomes.push(result);
 console.log(JSON.stringify({phase:'check-finished',...result}));
 return exit.code;
}
const generated=await run('generate',['scripts/contracts/generate.mjs']);
if(generated!==0)throw Error('Generation failed; downstream checks cannot use unbuilt contracts');
await run('generate-check',['scripts/contracts/generate.mjs','--check']);
await run('typecheck',[path.join(root,'node_modules/typescript/bin/tsc'),'-p','.']);
await run('compat',['scripts/contracts/compat.mjs','--base',head,'--require-base']);
const tests=fs.readdirSync(path.join(snapshot,'test'),{withFileTypes:true}).filter(e=>e.isDirectory()).flatMap(e=>fs.readdirSync(path.join(snapshot,'test',e.name)).filter(n=>n.endsWith('.test.js')).map(n=>`test/${e.name}/${n}`)).sort();
await run('full-tests',['--test',...tests]);
const authored=fs.readFileSync(patch,'utf8').split('\n').filter(s=>s.startsWith('diff --git ')).map(s=>s.match(/ b\/(.+)$/)[1]);
const generatedPaths=fs.readFileSync(path.join(logs,'generate.log'),'utf8').split(/\r?\n/).map(s=>s.trim()).filter(s=>s && fs.existsSync(path.join(snapshot,s)) && fs.statSync(path.join(snapshot,s)).isFile());
const candidates=[...new Set([...authored,...generatedPaths])].sort().map(file=>{const bytes=fs.readFileSync(path.join(snapshot,file));return {file,kind:authored.includes(file)?'authored':'generated',bytes:bytes.length,sha256:digest(bytes)};});
const report=['kind\tfile\tbytes\tsha256',...candidates.map(c=>`${c.kind}\t${c.file}\t${c.bytes}\t${c.sha256}`)].join('\n')+'\n';
fs.writeFileSync(path.join(logs,'candidate-files.tsv'),report);
console.log(JSON.stringify({phase:'complete',outcomes,candidateFiles:candidates.length,authoredFiles:authored.length,generatedFiles:generatedPaths.length,candidateManifest:path.join(logs,'candidate-files.tsv'),candidateManifestSha256:digest(report)}));
process.exitCode=outcomes.every(o=>o.code===0)?0:1;
