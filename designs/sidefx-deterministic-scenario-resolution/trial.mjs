// Offline qualification only. Inputs are explicitly restricted to the supplied page fixture.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import {resolve} from './resolution.mjs'
import { isolatedWindow } from './dom.mjs'
const [input, dir] = process.argv.slice(2)
if (!dir || !input) throw Error('Usage: node trial.mjs <revision 1 download> <sfx-platform/live-circuit/circuit>')
const read = p => fs.readFileSync(path.resolve(dir,p),'utf8')
const load = p => import(pathToFileURL(path.resolve(dir,p)).href)
const file = p => fs.readFileSync(new URL(p, import.meta.url),'utf8')
const hash = x => 'sha256:'+createHash('sha256').update(x).digest('hex')
const bytes = fs.readFileSync(input)
assert.equal(hash(bytes),'sha256:9f4aa7adadebd6a0855b0af87ecb117f28df054c9808f3528b544b30cb0cb547')
const page = JSON.parse(bytes)
const profile = JSON.parse(file('profile.json')), feature = JSON.parse(file('feature-spec.json'))
const {canonical} = await load('sej/js/declaration.js')
const {problems} = await load('contract-check.js')
const {SCENARIOS,readScenarios,eventSourceOf} = await load('agent/js/scenarios.js')
const {openPage,opened,runFixture} = await load('kernel/js/project-page.js')
const {projectRequest, accepts} = await load('kernel/js/page-policy.js')
const {telemetryOf,gherkinOf} = await load('sej/js/feature.js')
const kernel=JSON.parse(read('kernel/data/kernel.json'))
const schema=JSON.parse(read('agent/frontend/contracts/project-scenarios.schema.json'))
assert.deepEqual(problems(JSON.parse(read('sej/contracts/feature-spec.schema.json')),feature),[])
const provider=profile.admission.provider
const contracts={[provider]:{request:projectRequest,answer:kernel.hosts.find(h=>h.id===provider).answer}}
const profiles={[provider]:{kernel:kernel.kernel.id,profile:kernel.kernel.id+'/'+provider,entry:'kernel/js/controller.js#embody',digest:hash(read('kernel/js/controller.js').replaceAll('\r\n','\n'))}}
const sourcesOf=p=>Object.fromEntries(p.modules.flatMap(m=>Object.entries(m.written.sources)))
const world=sourcesOf(page), fields=feature.input.fields
const adapter=profile.adapter, limit=fields.find(f=>f.name==='drawing').schema.maxItems
const sorted=xs=>[...new Set(xs)].sort()
const digest=v=>hash(canonical(v))
const tests=[]
function pass(name){tests.push(name)}
assert.equal(feature.id,profile.ownership.feature)
assert.equal(feature.event.id,profile.ownership.event)
assert.equal(feature.scenarios.length,1)
assert.equal(feature.scenarios[0].id,profile.ownership.scenario)
for(const src of Object.values(world))for(const step of src.steps)
 if(step.provider)assert(step.provider===provider && accepts(step.expression.fields))
async function session(p){
 const completed=[], win=isolatedWindow(), eventOnly=[]
 let inPress=false
 const drawing=await openPage({entry:profile.entry,modules:p.modules,contracts,profiles},win,(source,run)=>{
   const fact={source,outcome:run.outcome}
   completed.push(fact)
   if(inPress)eventOnly.push(fact)
 })
 const buttons=win.document.querySelectorAll('button')
 for(const button of buttons){
   const click=button.click.bind(button)
   button.click=()=>{inPress=true;try { click() } finally { inPress=false }}
 }
 return {win,...opened.get(win),drawing,completed,eventOnly,pace:0,controls:buttons.map(b=>b.textContent)}
}
const seed=n=>Array.from({length:n},(_,i)=>['Rectangle','Rectangle '+(i+1),'',84,85,'steelblue',i===0])
function setup(label,c){
 const given=[{call:adapter.restore,args:[seed(c==='full'?limit: c==='drag'?1:limit-1)]}]
 if(c==='drag')given.push({pointer:'down',on:{selector:adapter.itemSelector}})
 return {given,do:[{press:{text:label}}]}
}
async function measure(p,label,c){
 const ctx=await session(p)
 const of=c==='drag'?[{selector:adapter.itemSelector},{call:adapter.snapshot},{selector:'rect, circle, polygon'}]:[{call:adapter.snapshot},{selector:adapter.captionSelector}]
 const report=await runFixture({...setup(label,c),expect:of.map(of=>({of}))},ctx)
 if(report.error)throw Error(label+' / '+c+' / '+report.error)
 assert(ctx.eventOnly.length)
 assert.deepEqual(report.completed.slice(0,ctx.eventOnly.length),ctx.eventOnly)
 const afterProbe=report.completed.slice(ctx.eventOnly.length)
 const common={eventRoot:ctx.eventOnly.at(-1).source,eventSources:sorted(ctx.eventOnly.map(x=>x.source)),outer:ctx.eventOnly.at(-1).outcome,probeSources:sorted(afterProbe.map(x=>x.source)),eventCompletions:ctx.eventOnly.length,probeCompletions:afterProbe.length}
 const [before,extraBefore]=report.before,[after,extra]=report.after
 if(c==='drag')return {...common,change:extraBefore===false && extra===false && before.length>0 && canonical(before)===canonical(after) && canonical(report.before[2])===canonical(report.after[2])?'preserve-during-gesture':'other'}
 const {kind,identity,selected,width,capacityCaption}=adapter
 const initial=new Map(before.map(r=>[r[identity],r]))
 const newRows=after.filter(r=>!initial.has(r[identity]))
 const equal=canonical(before)===canonical(after)
 const sameContent=r=>r.filter((_,i)=>i!==selected)
 const unchangedOld=before.every(r=>after.some(t=>r[identity]===t[identity] && canonical(sameContent(r))===canonical(sameContent(t))))
 const insert=after.length===before.length+1 && newRows.length===1 && after.every(r=>r.length===width) &&
   new Set(after.map(r=>r[identity])).size===after.length && unchangedOld && newRows[0][selected]===true && after.filter(r=>r[selected]).length===1
 return {...common,before:before.length,after:after.length,addedKind:insert?newRows[0][kind]:null,
  change:insert?'insert-one-and-select':equal && extra[0].text===capacityCaption?'preserve-and-report-capacity':'other'}
}
async function observe(p){
 const {controls}=await session(p)
 assert.equal(sorted(controls).length,controls.length,'Ambiguous control locator')
 const samples=[]
 for(const control of sorted(controls)){
  const measurements={}
  for(const {when} of profile.expectedEffects)measurements[when]=await measure(p,control,when)
  samples.push({control,measurements})
 }
 return samples
}
const observed=await observe(page)
// Test the observed changes first. No label, source ID or previous scenario map selects this cohort.
// The test environment fixes a local, in-memory drawing surface with no external provider.
// Product deployments must resolve these shared constraints from independent binding evidence.
const environment={namespace:'drawing',scope:'local-test-only',invocation:'click',input:feature.input.contract,product:feature.outcomeContract,policy:'drawing.edit-local.v1'}
function ruleOf(rule){
 return {namespace:rule.ownership.namespace,scope:rule.admission.scope,invocation:'click',input:feature.input.contract,
  product:rule.result.contract,policy:rule.admission.contract,id:rule.ownership.obligation,
  requiredEffects:[rule.admission.effect],allowedEffects:[rule.admission.effect],
  expect:Object.fromEntries(rule.expectedEffects.map(e=>[e.when,e.change]))}
}
function classification(sample,rules){
 const facts={...environment,revision:page.digest,evidenceRevision:page.digest,effects:['drawing.update'],effectInventoryComplete:true,
  observations:Object.fromEntries(Object.entries(sample.measurements).map(([k,v])=>[k,v.change]))}
 return resolve(facts,rules.map(ruleOf))
}
function matches(sample,rule){return classification(sample,[rule]).status==='PROPOSED'}
function decide(sample,rules){
 const answer=classification(sample,rules)
 if(answer.status!=='PROPOSED')return answer.status
 const rule=rules.find(r=>r.ownership.obligation===answer.ids[0])
 if(!Object.hasOwn(rule.requestKinds,sample.control)) return 'INPUT_UNBOUND'
 if(rule.requestKinds[sample.control]!==sample.measurements.room.addedKind)return 'KIND_MISMATCH'
 return 'PROPOSED'
}
const cohort=observed.filter(x=>matches(x,profile))
assert.equal(cohort.length,5)
assert.equal(observed.length,7)
assert.equal(cohort.every(x=>decide(x,[profile])==='PROPOSED'),true)
assert.deepEqual(sorted(cohort.map(s=>s.measurements.room.addedKind)),sorted(fields.find(f=>f.name==='kind').schema.enum))
assert.equal(feature.outcomeContract,profile.result.contract)
pass('All seven button controls checked on three inputs each. Five share the addition behavior and independently match the requested kind.')
const arbitrary={...cohort[0],control:'Different label'}
assert(matches(arbitrary,profile))
assert.equal(decide(arbitrary,[profile]),'INPUT_UNBOUND')
assert.equal(decide(arbitrary,[{...profile,requestKinds:{'Different label':arbitrary.measurements.room.addedKind}}]),'PROPOSED')
pass('Changing display text leaves the behavior match intact. Changing the locator requires a fresh input binding.')
const extra=structuredClone(profile);extra.ownership.obligation='different-obligation'
for(const order of [[profile,extra],[extra,profile]])assert.equal(decide(cohort[0],order),'AMBIGUOUS')
pass('An ambiguous classification stays unresolved in either rule order.')
assert.equal(decide(cohort[0],[]),'NO_PROFILE')
assert.equal(decide({...cohort[0],measurements:{}},[profile]),'INCOMPLETE')
const bad=structuredClone(cohort[0]);bad.measurements.room.addedKind='Unrequested'
assert.equal(decide(bad,[profile]),'KIND_MISMATCH')
pass('Missing profile, missing observation and wrong requested kind each block the binding.')
// Static, bounded qualification pattern. A forwarding callback calls a guarded operation.
// Binding attribution follows calls and each handlers, never the callbacks registered for a later event.
function operationsOf(records,p){
 const universe=sourcesOf(p), sources=new Map()
 for(const m of p.modules)for(const src of Object.values(m.written.sources))sources.set(src.id,m.written)
 function target(id,fields){
  const w=sources.get(id)
  if(fields.action==='raise')return w.app.ports[fields.port].source
  if(fields.action==='import'){
   const b=w.controller.bindings.find(b=>b.local===fields.name)
   const dep=p.modules.find(m=>m.path===b.path).written
   return dep.app.ports[dep.original.out[b.name]].source
  }
  if(fields.action==='each'){
   const bind=universe[id].steps.find(t=>t.name===fields.handler.path.split('.')[0]).expression.fields
   assert.equal(bind.action,'bind')
   return w.app.ports[bind.port].source
  }
 }
 const areas=profile.operations.map(x=>({...x,basis:'derived',at:[]}))
 function own(index,id,from=0,to=universe[id].steps.length-1){
  const op=areas[index],steps=universe[id].steps,part=steps.slice(from,to+1)
  assert(part.length)
  const range=part.length===steps.length?{circuit:id}:{circuit:id,from:part[0].name,to:part.at(-1).name}
  if(op.at.some(a=>canonical(a)===canonical(range)))return
  op.at.push(range)
  if(index===0)return
  for(const t of part)if(t.provider){
   const next=target(id,t.expression.fields)
   if(next)own(index,next)
  }
 }
 for(const sample of records){
  const entry=sample.measurements.room.eventRoot
  const actions=universe[entry].steps.filter(t=>t.provider)
  assert.equal(actions.length,1,'Unsupported forwarding shape')
  assert.equal(actions[0].expression.fields.action,'raise')
  const handler=target(entry,actions[0].expression.fields),steps=universe[handler].steps
  const returns=steps.flatMap((t,i)=>t.expression?.then?.fields?.kind==='return'?[i]:[])
  const inserts=steps.flatMap((t,i)=>t.expression?.fields?.action==='method'&&t.expression.fields.name==='append'?[i]:[])
  assert(returns.length===1 && inserts.length===1 && inserts[0]>returns[0] && inserts[0]<steps.length-1,'Unsupported operation pattern')
  own(0,entry);own(1,handler,0,returns[0]);own(2,handler,returns[0]+1,inserts[0]);own(3,handler,inserts[0]+1)
 }
 for(const area of areas)area.at.sort((a,b)=>canonical(a)<canonical(b)?-1:canonical(a)>canonical(b)?1:0)
 return areas
}
const operations=operationsOf(cohort,page)
const claimed=sorted(operations.flatMap(o=>o.at.map(x=>x.circuit)))
const visited=sorted(cohort.flatMap(x=>Object.values(x.measurements).flatMap(y=>y.eventSources)))
assert.deepEqual(claimed,visited)
assert.deepEqual(operationsOf(cohort.slice().reverse(),page),operations)
pass('Static source scope for the four operations agrees with the observed button paths. Reverse discovery order has no effect.')
const fixtureFor=(s,rule)=>{
 const label=s.control, k=profile.requestKinds[label], when=rule.when
 const snapshot={call:adapter.snapshot}
 const ex=when==='room'?[
  {of:snapshot,at:['length'],equals:limit,says:'The last available place is filled.'},
  {of:snapshot,find:{[adapter.selected]:true},at:[adapter.kind],equals:k,says:'The selected item has the requested kind.'},
  {of:snapshot,find:{[adapter.selected]:true},at:[adapter.identity],equals:k+' '+(k==='Container'?1:limit),says:'The selected item has the new identity.'}
 ]:when==='full'?[
  {of:snapshot,unchanged:true,says:'The complete snapshot is unchanged.'},
  {of:{selector:adapter.captionSelector},at:[0,'text'],equals:adapter.capacityCaption,says:'The editor reports capacity.'}
 ]:[
  {of:{selector:adapter.itemSelector},unchanged:true,says:'The item list and its attributes stay unchanged during the gesture.'},
  {of:{selector:'rect, circle, polygon'},unchanged:true,says:'Graphic attributes stay unchanged.'},
  {of:snapshot,equals:false,says:'The editor still refuses capture during the gesture.'}
 ]
 return {id:k.toLowerCase()+'-'+when,label:k+' / '+when,outcome:rule.variant,...setup(label,when),expect:ex}
}
const outcomes=profile.result.variants.map(({feature:id,...o})=>{
 const v=feature.outcomes.find(v=>v.id===id)
 assert.equal(o.classification==='refusal'?null:o.classification,v.classification)
 return {...o,says:v.says}
})
const sc={id:feature.scenarios[0].id,label:feature.scenarios[0].title,identity:'proposed',basis:'derived',
 obligation:feature.event.responsibility,input:fields.map(({name,says})=>({name,says})),event:feature.scenarios[0].when[0],
 outcomes,operations,fixtures:cohort.flatMap(x=>profile.expectedEffects.map(r=>fixtureFor(x,r)))}
// A local authoring fixture. There is no catalogue run. Never manufacture a run identity.
const candidate={contractId:'project-scenarios.v1',revision:page.digest,proposed:null,scenarios:[sc],
 unassigned:Object.keys(world).sort().filter(id=>!claimed.includes(id)).map(circuit=>({at:{circuit},says:'Outside the addition profile.'}))}
function nativeRead(p,doc=candidate){
 return readScenarios({[SCENARIOS]:JSON.stringify(doc)},{digest:p.digest,sources:sourcesOf(p)},schema)
}
const parsed=nativeRead(page)
assert.equal(parsed.refused,undefined,JSON.stringify(parsed.refused))
assert.equal(parsed.same,true);assert.deepEqual(parsed.stale,[])
assert.equal(parsed.coverage.claimed+parsed.coverage.unassigned,parsed.coverage.steps)
const graph=eventSourceOf(parsed.scenarios[0])
assert.equal(graph.steps.length,4)
const signals=telemetryOf(feature,graph).signals
assert.equal(signals.filter(x=>x.kind==='count').length,3)
pass('The platform reads the native draft, covers all steps as bound or explicitly unassigned, and projects four Event operations and three outcome counters.')
// Rerun the generated fixture steps through the project runner. Only compare raw evidence here.
for(const fx of sc.fixtures){
 const ctx=await session(page)
 const result=await runFixture(fx,ctx)
 assert(!result.error,result.error)
 for(const [i,e] of fx.expect.entries()){
  if(e.unchanged){assert.deepEqual(result.after[i],result.before[i]);continue}
  let v=result.after[i]
  if(e.find) v=v.find(row=>Object.entries(e.find).every(([k,val])=>row[k]===val))
  for(const k of e.at??[])v=v[k]
  assert.deepEqual(v,e.equals)
 }
}
pass('All 15 native fixture inputs reran in fresh simulated windows and their raw observations matched. No live verifier dispositions are assigned.')
// Counterfactual change in an isolated in-memory copy. Find the threshold by its structural role.
const changed=structuredClone(page)
const narrowIndex=p=>Object.values(sourcesOf(p)).map(s=>({id:s.id,given:s.given.map(g=>g.name),steps:s.steps.map(y=>({name:y.name,...(y.provider?{provider:y.provider}:{})})),outcomes:s.outcomes.map(o=>o.id)}))
const hits=Object.values(sourcesOf(changed)).flatMap(s=>s.steps.map(t=>t.expression.fields).filter(f=>f?.action==='operate'&&f.name==='<'&&f.args.items[1].fields.item===limit))
assert.equal(hits.length,1)
hits[0].args.items[1].fields.item=limit+1
changed.digest=digest(changed.modules) // Synthetic test ID only. This is not a page revision digest.
assert.deepEqual(narrowIndex(page),narrowIndex(changed))
assert.notEqual(digest(page.modules),digest(changed.modules))
const reread=nativeRead(changed)
assert.equal(reread.same,false);assert.deepEqual(reread.stale,[])
assert.deepEqual(reread.coverage,parsed.coverage)
const circle=cohort.find(x=>x.measurements.room.addedKind==='Circle')
const counterexample=await measure(changed,circle.control,'full')
assert.equal(counterexample.after,limit+1)
assert.equal(decide({...circle,measurements:{...circle.measurements,full:counterexample}},[profile]),'NO_MATCH')
pass('An isolated capacity change leaves the source index and every named range intact but adds a 65th item. The behavior check rejects it.')
const sample=circle.measurements
assert.equal(sample.room.outer,sample.full.outer)
assert.equal(sample.room.outer,'RETURNED')
assert(sample.room.probeSources.length && sample.room.probeSources.every(s=>!claimed.includes(s)))
pass('Completion is distinct from fulfillment. Readback probe completions are excluded from the Event.')
const report={scope:'Offline qualification of one draft feature, seven controls and three contexts. No live acceptance, catalogue run or publication.',
 platform:'6f74cd01a3070a4b7ced1f6dbafcc5ac37e09961',revisionAsReported:page.digest,rawBytes:hash(bytes),moduleDigest:digest(page.modules),featureDigest:digest(feature),
 profileDigest:digest(profile),trialDigest:hash(file('trial.mjs')),ruleDigest:hash(file('resolution.mjs')),domDigest:hash(file('dom.mjs')),candidateDigest:digest(candidate),
 checks:tests,coverage:parsed.coverage,matchedControls:cohort.map(x=>x.control),outsideProfile:observed.filter(x=>!matches(x,profile)).map(x=>x.control),
 counterexample:{testOnly:true,change:'capacity 64 to 65',sameSourceIndex:true,oldRangeNamesStillResolve:true,observation:counterexample},observed}
console.log(JSON.stringify({report,candidate,gherkin:gherkinOf(feature)},null,2))
