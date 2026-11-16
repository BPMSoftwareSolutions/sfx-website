import fs from 'node:fs';
import {readBase,readHead,compareSchemaSets} from '../../../../scripts/contracts/compat.mjs';
const base=readBase('origin/main');const changed=[];
for(;;){const violations=compareSchemaSets(base,readHead());if(!violations.length)break;
 const changes=[];
 for(const v of violations){if(v.kind!=='changed-without-bump')throw Error(JSON.stringify(v));const schema=JSON.parse(fs.readFileSync(v.file,'utf8'));const old=schema.$id;schema.$id=old.replace(/\/v([0-9]+)\.json$/,(_m,n)=>`/v${Number(n)+1}.json`);fs.writeFileSync(v.file,JSON.stringify(schema,null,2)+'\n');changes.push([old,schema.$id]);changed.push(v.file);}
 function visit(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){if(['generated','editor','legacy'].includes(e.name))continue;const p=`${dir}/${e.name}`;if(e.isDirectory())visit(p);else if(e.name.endsWith('.json')){const before=fs.readFileSync(p,'utf8');let after=before;for(const[a,b]of changes)after=after.replaceAll(a,b);if(after!==before)fs.writeFileSync(p,after);}}}visit('contracts');
}
console.log(JSON.stringify({versionedReferences:changed}));
