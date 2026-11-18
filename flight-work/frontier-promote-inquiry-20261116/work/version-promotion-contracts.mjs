import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {stripAnnotations} from '../../../scripts/contracts/compat.mjs';
const base='a73e89cdfeb460110d1c3ea7a51c0a99fa2ccc5b';
const paths=execFileSync('rg',['--files','contracts'],{encoding:'utf8'}).trim().split(/\r?\n/).map(p=>p.replaceAll('\\','/')).filter(p=>p.endsWith('.schema.json')&&!p.startsWith('contracts/generated/')&&!p.startsWith('contracts/editor/'));
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,canonical(x)])):v;
const meaning=s=>JSON.stringify(canonical(stripAnnotations(s)));
const files=paths.map(p=>{
 const text=fs.readFileSync(p,'utf8'),schema=JSON.parse(text);
 let was;try{was=JSON.parse(execFileSync('git',['show',`${base}:${p}`],{encoding:'utf8',stdio:['ignore','pipe','ignore']}));}catch{}
 return {p,text,schema,was};
});
const changed=new Map();
let again=true;
while(again){
 again=false;
 for(const f of files){
  if(!f.was || meaning(f.schema)===meaning(f.was))continue;
  const old=f.was.$id;
  if(!changed.has(old)){
   const next=old===f.schema.$id?old.replace(/\/v(\d+)\.json$/,(_,n)=>`/v${Number(n)+1}.json`):f.schema.$id;
   if(next===old)throw Error(`No versioned ID: ${f.p}`);
   changed.set(old,next);again=true;
  }
 }
 for(const f of files){
  let text=f.text;
  for(const [from,to] of changed)text=text.replaceAll(from,to);
  if(text!==f.text){f.text=text;f.schema=JSON.parse(text);}
 }
}
for(const f of files)if(fs.readFileSync(f.p,'utf8')!==f.text)fs.writeFileSync(f.p,f.text);
// Registries and hard-coded schema identities refer to the same published versions.
const refs=execFileSync('rg',['--files','contracts','src','test','scripts'],{encoding:'utf8'}).trim().split(/\r?\n/).map(p=>p.replaceAll('\\','/')).filter(p=>/\.(?:json|js|mjs)$/.test(p)&&!p.startsWith('src/generated/')&&!p.startsWith('contracts/generated/')&&!p.startsWith('contracts/editor/'));
for(const p of refs){
 let text=fs.readFileSync(p,'utf8'),updated=text;
 for(const [from,to] of changed)updated=updated.replaceAll(from,to);
 if(updated!==text)fs.writeFileSync(p,updated);
}
fs.writeFileSync('flight-work/frontier-promote-inquiry-20261116/work/schema-version-map.json',JSON.stringify(Object.fromEntries(changed),null,2)+'\n');
console.log(JSON.stringify({versions:changed.size,changed:Object.fromEntries(changed)},null,2));
