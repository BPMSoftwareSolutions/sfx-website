import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {cpSync,copyFileSync,readFileSync,mkdirSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const here=fileURLToPath(new URL('.',import.meta.url))
const root=join(process.cwd(),'foundry-checkout')
if (existsSync(root)) throw Error('foundry-checkout already exists. Choose an empty working directory.')
const work=join(root,'work'),repo=join(work,'tiny-svg-editor'),dest=join(work,'proof')
mkdirSync(work,{recursive:true})
function run(cwd,cmd,args){
 const r=spawnSync(cmd,args,{cwd,encoding:'utf8',stdio:'inherit',shell:cmd==='npm'&&process.platform==='win32'})
 if(r.status!==0)throw r.error||Error(cmd+' failed, exit '+r.status)
}
const ref='fe49bb40c12d551e304fd48560f25be55365f81c'
run(work,'git',['clone','--no-checkout','--config','core.autocrlf=false','https://github.com/BPMSoftwareSolutions/tiny-svg-editor.git',repo])
run(repo,'git',['checkout','--detach',ref])
copyFileSync(join(here,'source/base.json'),join(root,'tsconfig.json'))
copyFileSync(join(here,'source/package-lock.json'),join(repo,'package-lock.json'))
run(repo,'npm',['ci','--ignore-scripts','--no-audit','--no-fund'])
run(repo,'npm',['run','build'])
run(repo,'npm',['test','--','--maxWorkers=1','--minWorkers=1'])
run(repo,'git',['diff','--exit-code','HEAD'])
mkdirSync(dest)
for(const p of ['source','runtime','app.mjs','frame.html','hosts.mjs','bundle.mjs','generate.mjs','rules.json','serve.mjs','cases.json','LICENSE'])cpSync(join(here,p),join(dest,p),{recursive:true})
for(const [original,target] of [['src/index.ts','index.ts'],['dist/index.js','index.js']])copyFileSync(join(repo,original),join(dest,'source',target))
run(dest,process.execPath,['generate.mjs'])
run(dest,process.execPath,['bundle.mjs'])
const hash=(folder,f)=>createHash('sha256').update(readFileSync(join(folder,f))).digest('hex')
for (const f of ['source/index.ts','source/index.js','node.sej.json','program.sej.json'])assert.equal(hash(dest,f),hash(here,f),f+' differs')
console.log('Rebuilt and matched the pinned sources and declarations in '+dest)
