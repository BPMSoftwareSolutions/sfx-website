// DRAFT: root executes only as the recorded release step. No commit, push, checkout, or working-source write.
// Default invocation is read-only; --stage writes only verified object blobs and the original Git index.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../../../..');
const snapshot=path.join(here,'checked-source-final');
const expectedHead='7b52b80f16531049821eee89a93664fe3131fcbd';
const expectedPatch='32c4ba9f449b9b22697063ed9f87d5fdcb9a263e70490950d27a7699d9bbc60c';
const expectedInventory='fa306f7fb95a94590189964bf1045e47293cc7281c144179972d4e1099e5d0e7';
const expectedSuite='207f348c34b2bac9e30bdb9124faa88e05fa6fa8bfb4380930708632e6db1c23';
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const git=(args,opts={})=>execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:64*1024*1024,...opts}).trim();
const args=process.argv.slice(2);
if(args.length>1)throw Error('Expected one canonical JSON input argument or --stage');
let stage=false;
if(args[0]==='--stage')stage=true;
else if(args.length){const input=JSON.parse(args[0]);if(!input||Array.isArray(input)||Object.keys(input).join()!=='stage'||typeof input.stage!=='boolean')throw Error('Input must be {stage:boolean}');stage=input.stage;}
if(process.env.GIT_INDEX_FILE)throw Error('Refusing an alternate inherited index');
if(path.resolve(git(['rev-parse','--show-toplevel'])).toLowerCase()!==root.toLowerCase())throw Error('Unexpected Git worktree');
const indexPath=path.resolve(root,git(['rev-parse','--git-path','index']));
function cleanBase(){
 if(git(['rev-parse','HEAD'])!==expectedHead)throw Error('HEAD differs from the tested base');
 if(git(['ls-files','-u']))throw Error('Index has unresolved entries');
 try{git(['diff','--cached','--quiet']);}catch{throw Error('Original index is not clean; preserve it and stop');}
}
cleanBase();
const indexBefore=sha(fs.readFileSync(indexPath));
function pinned(file,expected){const bytes=fs.readFileSync(path.join(here,file));if(sha(bytes)!==expected)throw Error(`Pinned input changed: ${file}`);return bytes;}
pinned('owned.patch',expectedPatch);
const inventory=pinned('validation-final/candidate-files.tsv',expectedInventory).toString('utf8');
const suite=pinned('validation-final/full-tests-dependency-ready.log',expectedSuite).toString('utf8');
if(!suite.includes('# pass 711')||!suite.includes('# fail 0')||!suite.includes('# skipped 0'))throw Error('Required full suite is not the recorded passing result');
const rows=inventory.trim().split(/\r?\n/).slice(1).map(line=>{
 const[kind,file,count,digest]=line.split('\t');
 if(!['authored','generated'].includes(kind)||!file||file.includes('\\')||file.startsWith('/')||file.split('/').some(p=>p==='.'||p==='..'))throw Error('Unsafe candidate path');
 const source=path.resolve(snapshot,...file.split('/'));
 if(!source.startsWith(snapshot+path.sep)||!fs.lstatSync(source).isFile())throw Error('Candidate is not a regular snapshot file');
 const bytes=fs.readFileSync(source);
 if(bytes.length!==Number(count)||sha(bytes)!==digest)throw Error(`Candidate changed: ${file}`);
 const entry=git(['ls-tree',expectedHead,'--',file]);
 const match=/^(100644|100755) blob ([0-9a-f]+)\t(.+)$/.exec(entry);
 if(!match||match[3]!==file)throw Error(`Candidate mode/path not present at tested HEAD: ${file}`);
 return {kind,file,bytes,mode:match[1],sha256:digest};
});
if(rows.length!==68||rows.filter(r=>r.kind==='authored').length!==27||new Set(rows.map(r=>r.file)).size!==68)throw Error('Candidate inventory differs from the reviewed 27 authored + 41 generated files');
if(!stage){
 console.log(JSON.stringify({ok:true,dryRun:true,head:expectedHead,indexBefore,candidates:rows.length,patchSha256:expectedPatch,inventorySha256:expectedInventory,fullSuiteSha256:expectedSuite}));
 process.exit(0);
}
// Blob creation cannot change any working file. Recheck shared HEAD/index before the one index update.
for(const row of rows)row.oid=git(['hash-object','-w','--stdin'],{input:row.bytes});
cleanBase();
if(sha(fs.readFileSync(indexPath))!==indexBefore)throw Error('Index changed during preparation; stop without updating it');
const indexInfo=rows.map(r=>`${r.mode} ${r.oid}\t${r.file}\0`).join('');
git(['update-index','-z','--index-info'],{input:indexInfo});
if(git(['rev-parse','HEAD'])!==expectedHead)throw Error('HEAD moved during staging; do not commit');
const staged=git(['diff','--cached','--name-only','-z']).split('\0').filter(Boolean).sort();
const expected=rows.map(r=>r.file).sort();
if(JSON.stringify(staged)!==JSON.stringify(expected))throw Error('Staged path set differs; do not commit or clear another user’s index changes');
for(const row of rows){
 const record=git(['ls-files','--stage','--',row.file]);
 if(record!==`${row.mode} ${row.oid} 0\t${row.file}`)throw Error(`Staged blob differs: ${row.file}`);
}
git(['diff','--cached','--check']);
console.log(JSON.stringify({ok:true,dryRun:false,head:expectedHead,indexBefore,indexAfter:sha(fs.readFileSync(indexPath)),stagedFiles:rows.length,patchSha256:expectedPatch,inventorySha256:expectedInventory,fullSuiteSha256:expectedSuite,workingFilesWritten:0,committed:false,pushed:false}));
