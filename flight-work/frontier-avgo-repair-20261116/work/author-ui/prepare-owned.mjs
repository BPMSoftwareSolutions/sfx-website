// Planned build input: isolate this flight's authored UI patch against the recorded HEAD without touching the index/worktree.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(fileURLToPath(new URL('../../../../',import.meta.url)));
const here=path.dirname(fileURLToPath(import.meta.url));
const head='7b52b80f16531049821eee89a93664fe3131fcbd';
const git=(args,opts={})=>execFileSync('git',args,{cwd:root,encoding:'utf8',...opts}).replaceAll('\r\n','\n');
if(git(['rev-parse','HEAD']).trim()!==head)throw Error('HEAD moved; audit ownership before rebuilding');
const base=file=>git(['show',`${head}:${file}`]);
const current=file=>fs.readFileSync(path.join(root,file),'utf8').replaceAll('\r\n','\n');
const owned=new Map();
const complete=[
 'contracts/content/workbench.schema.json','contracts/external/sfx-api/details.schema.json',
 'contracts/external/sfx-api/output.schema.json','contracts/observed/consumer-outcome-continuity.schema.json',
 'contracts/policy/workbench.schema.json','contracts/workbench/retained-result.schema.json',
 'src/content/workbench.json','src/policy/workbench.js','src/policy/workbench.json',
 'src/server/workbench/declarations.js','src/views/workbench/turns.js',
 'test/helpers/consumer-continuity.js','test/helpers/workbench-admin.js','test/helpers/workbench-ops.js',
 'test/fixtures/record-views/objective-pursuit.v1.json',
];
for(const file of complete)owned.set(file,current(file));
// Only these UI-driven schema IDs move. Concurrent workbench-compose content additions/revisions remain out.
const versions=[
 ['workbench/retained-result',1,2],['workbench/conversation',7,8],['workbench/view',10,11],
 ['policy/workbench',12,13],['content/workbench',10,11],['observed/consumer-outcome-continuity',1,2],
 ['page-context',21,22],['workbench/author-view',6,7],['workbench/compose-view',9,10],
 ['workbench/compose/ask',7,8],['workbench/operations-view',5,6],['workbench/views-page',9,10],
].map(([name,old,next])=>[`https://www.sidefx.io/contracts/${name}/v${old}.json`,`https://www.sidefx.io/contracts/${name}/v${next}.json`]);
for(const file of [
 'contracts/manifest.json','contracts/boundaries.json','contracts/page-context.schema.json',
 'contracts/workbench/author-view.schema.json','contracts/workbench/compose-view.schema.json',
 'contracts/workbench/compose/ask.schema.json','contracts/workbench/conversation.schema.json',
 'contracts/workbench/operations-view.schema.json','contracts/workbench/view.schema.json','contracts/workbench/views-page.schema.json',
]){
 let text=base(file);for(const[from,to]of versions)text=text.replaceAll(from,to);owned.set(file,text);
}
// The registration is this flight's paragraph only; other documentation remains HEAD's.
const testing=current('docs/testing.md');
const registration=testing.split('\n\n').find(p=>p.startsWith('**Registered 2026-11-16, parent and child outcome separation'));
if(!registration)throw Error('Missing own testing registration');
owned.set('docs/testing.md',base('docs/testing.md').replace('# Testing policy\n\n',`# Testing policy\n\n${registration}\n\n`));
// Apply only the four owned service hunks. Concurrent proposeTurn compositionId edits are excluded.
const service='src/server/workbench/service.js';
const diff=git(['diff','--no-ext-diff','--unified=3',head,'--',service]);
const hunks=diff.split(/(?=^@@ )/m).slice(1).filter(h=>Number(/^@@ -(\d+)/.exec(h)?.[1])<800);
if(hunks.length!==4)throw Error(`Expected four UI service hunks, got ${hunks.length}`);
const lines=base(service).split('\n');let offset=0;
for(const h of hunks){
 const rows=h.split('\n');const match=/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(rows.shift());
 if(!match)throw Error('Malformed hunk');
 const before=[],after=[];
 for(const line of rows){if(line.startsWith(' ')||line.startsWith('-'))before.push(line.slice(1));if(line.startsWith(' ')||line.startsWith('+'))after.push(line.slice(1));}
 const at=Number(match[1])-1+offset;
 if(lines.slice(at,at+before.length).join('\n')!==before.join('\n'))throw Error('Service hunk context changed');
 lines.splice(at,before.length,...after);offset+=after.length-before.length;
}
owned.set(service,lines.join('\n'));
let patch='';
for(const[file,text]of [...owned].sort(([a],[b])=>a.localeCompare(b))){
 for(const[dir,body]of [['base',base(file)],['source',text]]){const dest=path.join(here,dir,file);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,body);}
 let change;try{change=git(['diff','--no-index','--no-ext-diff','--binary','--',`base/${file}`,`source/${file}`],{cwd:here});}catch(e){if(e.status!==1)throw e;change=e.stdout.replaceAll('\r\n','\n');}
 patch+=change.replaceAll('a/base/','a/').replaceAll('b/source/','b/');
}
fs.writeFileSync(path.join(here,'owned.patch'),patch);
console.log(JSON.stringify({head,files:[...owned.keys()].sort(),sha256:crypto.createHash('sha256').update(patch).digest('hex'),bytes:Buffer.byteLength(patch)}));
