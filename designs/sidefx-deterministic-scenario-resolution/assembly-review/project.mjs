// Read-only and scoped to a single, explicitly proposed assembly revision.
// A consumer projection cannot adjudicate or promote a declaration.
export function project(def,obs,t=null){
  const fail=what=>{throw new Error(what)};
  if(!def)return {state:'unresolved',chips:[],edges:[],visits:[],inventory:obs.inventory};
  if(def.status!=='proposed'||def.version!==1)fail('proposal only');
  if(!def.revision||def.revision!==obs.inventory.digest||(t&&t.revision!==def.revision))fail('stale revision');
  const ids=new Map(), edges=new Map(), seen=new Map(), visits=[];
  for(const c of def.chips){
    if(!c.id||ids.has(c.id)||!c.input||!c.event||!c.out||!c.promise||!Object.keys(c.variants).length||!c.ops.length)fail('bad chip');
    const ops=new Map();
    for(const [key,,dest,,refs] of c.ops){
      if(!key||ops.has(key))fail('bad operation');
      ops.set(key,dest);
      for(const [src,a,b] of refs??[]){
        const names=obs.captureSteps[src]?.map(s=>s.name)??[];
        if(names.indexOf(a)<0||names.indexOf(b)<names.indexOf(a))fail('stale binding');
      }
    }
    ids.set(c.id,{c,ops})
  }
  for(const [from,op,to,input,output] of def.bindings){
    const dest=ids.get(to)?.c,key=JSON.stringify([from,op]);
    if(!dest||ids.get(from)?.ops.get(op)!==to)fail('unknown endpoint');
    if(input!==dest.input||output!==dest.out)fail('contract mismatch');
    if(edges.has(key))fail('duplicate binding');
    edges.set(key,{from,op,to,input,output,invocations:[]});
  }
  for(const [id,{ops}] of ids)for(const [op,dest] of ops){
    if(!['embody','fixture'].includes(dest)&&!edges.has(JSON.stringify([id,op])))fail('missing binding');
  }
  for(const x of t?.visits??[]){
    if(!x.id||seen.has(x.id))fail('duplicate visit');
    const c=ids.get(x.chip)?.c;
    if(!c||!Object.hasOwn(c.variants,x.result))fail('unknown result');
    seen.set(x.id,x);visits.push(x)
  }
  if(t&&visits.filter(x=>x.parent===null).length!==1)fail('expected one root');
  for(const x of visits){
    if(x.parent===null){if(x.via!==null)fail('bad root'); continue}
    const path=new Set([x.id]);let p=x;
    while(p.parent!==null){p=seen.get(p.parent);if(!p||path.has(p.id))fail('invalid ancestry');path.add(p.id)}
    const edge=edges.get(JSON.stringify([seen.get(x.parent).chip,x.via]));
    if(edge?.to!==x.chip)fail('unbound visit');
    edge.invocations.push(x.id);
  }
  return {state:def.status,chips:def.chips.map(c=>({...c,visits:visits.filter(x=>x.chip===c.id)})),edges:[...edges.values()],visits};
}
