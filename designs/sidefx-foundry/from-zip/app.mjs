import {createKernel} from './runtime/kernel.mjs'
import originalBundle from './source/browser.txt'
import {bind,contracts} from './hosts.mjs'
import program from './program.sej.json'
import nodeProgram from './node.sej.json'
import cases from './cases.json'
import source from './source/index.ts.txt'
import rules from './rules.json'
import pins from './pins.json'
const $=id=>document.getElementById(id)
const json=v=>JSON.stringify(v,null,2)
const button=(name,action)=>{const e=document.createElement('button');e.textContent=name;e.onclick=action;return e}
const live=location.origin==='http://127.0.0.1:4179'
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
let last,selected,tab='step',busy=false,all=[]
function fixture(c){
 const doc=document.implementation.createHTMLDocument()
 doc.body.innerHTML='<svg viewBox="-158 -81 316 162"><path d="M-160 0H160M0-90V90" stroke="#d2dce6" stroke-dasharray="3 3"/><rect x="-28" y="-20" width="56" height="40" rx="7" fill="none" stroke="#9baabc" stroke-dasharray="4 3"/><rect id="r" x="-28" y="-20" width="56" height="40" rx="7" fill="#008676"/></svg>'
 const el=doc.querySelector('#r')
 if(c.prev!==undefined)el.setAttribute('transform',c.prev)
 const changes=[]
 const observer=new MutationObserver(records=>changes.push(...records.map(r=>r.attributeName)))
 observer.observe(el,{attributes:true})
 const finish=result=>{
  changes.push(...observer.takeRecords().map(r=>r.attributeName));observer.disconnect()
  return {result,changes,attributes:[...el.attributes].map(a=>[a.name,a.value])}
 }
 return {doc,el,finish,svg:doc.querySelector('svg')}
}
async function run(c,remote){
 const a=fixture(c),b=fixture(c),op=c.attrs?'setAttrs':'translate'
 const target=c.missing?'#missing':'#r'
 const args=c.attrs?[c.attrs]:[c.x,c.y]
 const frame=document.createElement('iframe')
 frame.hidden=true
 document.body.append(frame)
 let originalResult
 try{
  const doc=frame.contentDocument
  doc.body.append(a.svg)
  const script=doc.createElement('script');script.textContent=originalBundle;doc.head.append(script)
  originalResult=a.finish(frame.contentWindow.baseline[op](c.direct?a.el:target,...args))
  a.svg.remove()
 }finally{frame.remove()}
 const receipts=[],hosts=bind(b.doc,b.el,receipts)
 const profiles=Object.fromEntries(Object.keys(hosts).map(entry=>[entry,{entry,profile:'local-pilot',kernel:'node-page',digest:pins['hosts.mjs']}]))
 const sources=remote?program.remote:program.local
 const kernel=createKernel({app:program.app,sources,hosts,profiles,contracts})
 const input={target:c.direct?{ref:'r'}:target,...(c.attrs?{attrs:Object.entries(c.attrs)}:{x:c.x,y:c.y})}
 const event=await kernel.raise(op,input)
 if(event.run.caught||!event.run.outcome)throw Error(json(event.run.caught||event.run))
 const observed=b.finish(event.run.result)
 const passed=json(originalResult)===json(observed)
 return {record:{case:c,op,mode:remote?'connected':'browser',passed,original:originalResult,circuit:observed,trace:kernel.runs,receipts},a:a.svg,b:b.svg,steps:sources[op].steps}
}
function inspect(i){
 selected=i
 const {record:r,steps}=last
 const def=steps[i],step=r.trace[0].steps[i]
 $('inspector').textContent=tab==='step'?json({source:'src/index.ts#L'+def.line,answer:step.calls?.map(c=>c.answer)??step.value,declaration:def,execution:step,...(def.provider==='compute'?{node:nodeProgram,receipts:r.receipts}:{})}):tab==='source'?source.split('\n').map((line,n)=>(def.line===n+1?'▸':' ')+String(n+1).padStart(2)+'  '+line).join('\n'):tab==='program'?json({source:(r.mode==='connected'?program.remote:program.local)[r.op],...(r.mode==='connected'?{node:nodeProgram}:{})}):json(r)
 $('inspector').scrollTop=tab==='source'?Math.max(0,(def.line-5)*19):0
 for(const el of $('steps').children)el.classList.toggle('active',+el.dataset.step===i)
 for(const el of $('tabs').children)el.classList.toggle('active',el.dataset.tab===tab)
}
function show(l){
 last=l
 const {record:r,steps}=l
 for(const [id,node,obs] of [['a',l.a,r.original],['b',l.b,r.circuit]]){
  $(id).replaceChildren(node.cloneNode(true))
  $(id).querySelector('#r').removeAttribute('id');$(id+'out').textContent=String(obs.result)+'  ·  '+(obs.changes.length?obs.changes.map(k=>k+'='+node.querySelector('rect#r').getAttribute(k)).join('  '):'no writes')
 }
 $('state').textContent=r.passed?'Match':'Difference'
 $('state').className=r.passed?'good':'bad'
 $('method').textContent=r.op+'()'
 $('steps').replaceChildren(...steps.map((s,i)=>{
  const t=r.trace[0].steps[i],btn=button('',()=>{tab='step';inspect(i)})
  btn.dataset.step=i
  btn.innerHTML='<small>'+String(i+1).padStart(2,'0')+'</small><span>'+esc(rules.labels[s.rule])+'</span><i>'+(t.skipped?'Skipped':s.provider==='compute'?'HTTP · Node':s.provider?'DOM':'SEJ')+'</i>'
  return btn
 }))
 $('receipt').textContent=r.receipts.length?'Node receipt  '+r.receipts[0].id.slice(0,8):'Browser only · no HTTP call'
 inspect(Math.max(0,steps.findIndex(s=>s.rule==='template'||s.rule==='eachEntry')))
}
function loadCase(i){
 const c=cases[i]
 $('case').value=i
 for(const v of ['x','y']){$(v).value=c[v]??0;$(v).disabled=!!c.attrs}
}
async function play(suite=false){
 if(busy)return
 busy=true
 $('state').textContent='Running…'
 $('state').className=''
 $('case').disabled=$('mode').disabled=$('run').disabled=$('suite').disabled=$('save').disabled=true
 $('error').hidden=true
 const connected=$('mode').value==='remote'
 $('x').disabled=$('y').disabled=true
 const c={...cases[+$('case').value]}
 if(!c.attrs){c.x=$('x').valueAsNumber;c.y=$('y').valueAsNumber}
 try{
  if(!suite&&!c.attrs&&![c.x,c.y].every(Number.isFinite))throw Error('Enter both offsets.')
  const list=suite?cases:[c]
  all=[]
  $('results').replaceChildren()
  for(const item of list){
   const l=await run(item,connected)
   all.push(l)
   const idx=all.length-1
   const el=button((l.record.passed?'✓ ':'× ')+item.title,()=>{if(suite)loadCase(idx);show(l)})
   if(!l.record.passed)el.className='bad'
   $('results').append(el)
  }
  show(all.find(l=>!l.record.passed)||all[0])
  if(suite){loadCase(all.indexOf(last));$('count').textContent=all.filter(l=>l.record.passed).length+' / '+list.length+' matched'}
  else $('count').textContent='Single run'
  $('save').disabled=false
 }catch(e){
  $('error').hidden=false;$('error').textContent='Run stopped. '+e.message
  for(const id of ['a','b','aout','bout','steps','inspector','receipt','count','results'])$(id).replaceChildren()
  $('state').textContent='Unverified';$('state').className='bad';last=null;all=[]
 }finally{$('x').disabled=$('y').disabled=!!cases[+$('case').value].attrs;busy=false;$('case').disabled=$('mode').disabled=$('run').disabled=$('suite').disabled=false}
}
for(const [i,c] of cases.entries())$('case').add(new Option(c.title,i))
$('mode').value=live?'remote':'local'
if(!live){$('mode').options[1].disabled=true;$('detail').textContent='Offline edition · open the Node package to connect the backend.'}
$('case').onchange=()=>{loadCase(+$('case').value);play()}
$('mode').onchange=()=>play()
$('run').onclick=()=>play()
$('suite').onclick=()=>play(true)
$('save').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([json({pins,runs:all.map(l=>l.record)})],{type:'application/json'}));a.download='foundry-evidence.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
for(const el of $('tabs').children)el.onclick=()=>{if(last){tab=el.dataset.tab;inspect(selected)}}
for(const k of ['x','y'])$(k).oninput=()=>{
 $('state').textContent='Inputs changed · run again';$('state').className=''
 $('save').disabled=true
 for(const id of ['a','b','aout','bout','steps','inspector','receipt','count','results'])$(id).replaceChildren()
 last=null
}
loadCase(0);play()
