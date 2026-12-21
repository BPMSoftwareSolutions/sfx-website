import {project} from './project.mjs';
import d from './bindings.json' with {type:'json'};
import o from './observations.json' with {type:'json'};
import assert from 'node:assert/strict';
import test from 'node:test';
test('no authority in the raw export',()=>{const p=project(null,o);assert.equal(p.state,'unresolved');assert.equal(p.chips.length+p.edges.length,0);assert.equal(p.inventory.steps,778)});
test('static membership survives every overlay',()=>{
 const a=project(d,o);assert.equal(a.chips.length,4);assert.equal(a.edges.length,4);assert.equal(a.visits.length,0);
 for(const t of o.traces){const b=project(d,o,t);assert.deepEqual(b.chips.map(x=>x.id),a.chips.map(x=>x.id));assert.deepEqual(b.edges.map(e=>e.op),a.edges.map(e=>e.op))}
});
test('two read visits use one chip, two call sites and different identities',()=>{
 const a=project(d,o,o.traces[0]);assert.equal(a.visits.length,5);const reads=a.chips.filter(c=>c.id==='read-project-file');assert.equal(reads.length,1);
 assert.deepEqual(reads[0].visits.map(x=>x.via),['check','readback']);assert.equal(new Set(reads[0].visits.map(x=>x.id)).size,2)
});
test('busy path touches no storage',()=>{
 const a=project(d,o,o.traces[1]);assert.equal(a.visits.length,2); assert.deepEqual(a.edges.filter(e=>e.invocations.length).map(e=>e.op),['capture']);
 assert.equal(a.visits[0].result,'refused');assert.equal(o.traces[1].capture.at(-1).outcome,'RETURNED')
});
test('readback, not KEPT, proves the save',()=>{for(const t of [o.traces[0],o.traces[2]]){
 const a=project(d,o,t);const [, , ,w,r]=a.visits;
 assert.equal(w.result,'kept');assert.equal(w.digest===r.digest,a.visits[0].result==='saved')
}});
test('array position cannot create a caller',()=>{const t=structuredClone(o.traces[0]);t.visits.reverse();assert.deepEqual(project(d,o,t).edges,project(d,o,o.traces[0]).edges)});
test('byte stable on repeated input',()=>{assert.equal(JSON.stringify(project(d,o)),JSON.stringify(project(d,o)))});
for (const [msg,edit] of [
 ['stale revision',a=>a.revision='old'],['bad chip',a=>a.chips.push(a.chips[0])],
 ['stale binding',a=>a.chips[1].ops[0][4][0][2]='gone'],['unknown endpoint',a=>a.bindings[0][2]='absent'],
 ['contract mismatch',a=>a.bindings[0][3]='unrelated.v1'],['duplicate binding',a=>a.bindings.push(a.bindings[0])],
 ['missing binding',a=>a.bindings.pop()],['duplicate visit',(_,t)=>t.visits.push(t.visits[1])],
 ['invalid ancestry',(_,t)=>t.visits[1].parent=t.visits[1].id],['unbound visit',(_,t)=>t.visits[1].via='write'],
 ['unknown result',(_,t)=>t.visits[0].result='RETURNED']
])test('reject '+msg,()=>{const a=structuredClone(d),t=structuredClone(o.traces[0]);edit(a,t);assert.throws(()=>project(a,o,t),new RegExp(msg))});
test('11 chips and 30 visits retain distinct invocation IDs including 12 visits to one chip',()=>{
 // Cardinality-only synthetic graph. No assertion about the photographed run's actual edges.
 const x=structuredClone(d), counts=[1,1,12,2,1,1,1,1,2,1,7];
 x.chips=counts.map((_,i)=>({...d.chips[3],id:'test-'+i,ops:[['record','Record','fixture','Observe']]}));x.bindings=[];
 const root=x.chips[0],t={revision:x.revision,visits:[{id:'v0',chip:root.id,via:null,parent:null,result:'kept'}]};
 root.ops=[];
 for(const [i,c] of x.chips.entries()){
  if(!i)continue;
  const key='call-'+i; root.ops.push([key,'Call',c.id,'Fixture call']);x.bindings.push([root.id,key,c.id,c.input,c.out]);
  for(let j=0;j<counts[i];j++)t.visits.push({id:'v'+t.visits.length,chip:c.id,via:key,parent:'v0',result:'kept'});
 }
 const b=project(x,o,t);assert.equal(b.chips.length,11);assert.equal(b.visits.length,30);
 assert.equal(b.chips[2].visits.length,12);assert.equal(b.edges[1].invocations.length,12);
 assert.equal(b.edges.flatMap(e=>e.invocations).length,29);
});
