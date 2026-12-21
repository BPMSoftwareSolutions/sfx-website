import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const [input, base]=process.argv.slice(2);
if (!input || !base) throw Error('Pass the revision 1 SEJ path and the sfx-platform/live-circuit/circuit directory');
const read=id=>fs.readFileSync(path.join(base,id),'utf8');
const load=id=>import(pathToFileURL(path.resolve(base,id)).href);
const sha=data=>'sha256:'+createHash('sha256').update(data).digest('hex');
const bytes=fs.readFileSync(input);
assert.equal(sha(bytes),'sha256:9f4aa7adadebd6a0855b0af87ecb117f28df054c9808f3528b544b30cb0cb547','Unexpected export bytes');
const {modules, digest}=JSON.parse(bytes);
const {openPage}=await load('kernel/js/project-page.js');
const {projectRequest, accepts}=await load('kernel/js/page-policy.js');
const {checkedRows,saveDrawing,readDrawing}=await load('agent/js/drawings.js');
const kernel=JSON.parse(read('kernel/data/kernel.json')), id=kernel.kernel.id;
const digestOfController=sha(read('kernel/js/controller.js').replaceAll('\r\n','\n'));
const contracts={embody:{request:projectRequest,answer:kernel.hosts.find(h=>h.id==='embody').answer}};
const profiles={embody:{kernel:id,profile:id+'/embody',entry:'kernel/js/controller.js#embody',digest:digestOfController}};
for(const {written} of modules) for(const src of Object.values(written.sources)) for(const step of src.steps)
 if(step.provider) assert(step.provider==='embody' && accepts(step.expression.fields));
// In-memory boundary fixture. Supports just the SVG operations used by these cases.
class Matrix { constructor(a=1,e=0,f=0){Object.assign(this,{a,d:a,e,f})} }
class Pointer {constructor(type,target,x,y){Object.assign(this,{target,type,button:0,pointerId:1,clientX:x,clientY:y})}}
class Element {
 constructor(tag,namespaceURI=''){Object.assign(this,{localName:tag,namespaceURI,children:[],attrs:new Map(),handlers:new Map(),textContent:''})}
 get childElementCount(){return this.children.length}
 setAttribute(k,v){this.attrs.set(k,String(v))}
 getAttribute(k){return this.attrs.get(k)??null}
 addEventListener(k,fn){this.handlers.set(k,fn)}
 removeEventListener(k,fn){if(this.handlers.get(k)===fn)this.handlers.delete(k)}
 setPointerCapture(k){this.captured=k}
 append(...items){for(const item of items){const p=item.parentElement;if(p)p.children=p.children.filter(c=>c!==item); this.children.push(item);item.parentElement=this}}
 replaceChildren(...items){for(const c of this.children)c.parentElement=null;this.children=[];this.append(...items)}
 contains(target){return target===this || this.children.some(c=>c.contains(target))}
 matches(selector){
  if(selector.startsWith('[')){const [field,value]=selector.slice(1,-1).split('=');return this.attrs.has(field) && (!value||JSON.parse(value)===this.getAttribute(field))}
  return selector.split(', ').includes(this.localName)
 }
 closest(selector){return this.matches(selector)?this:this.parentElement?.closest(selector)??null}
 querySelectorAll(selector){
  if(selector.startsWith(':scope > ')){const parts=selector.slice(9).split(' > ');return parts.reduce((parents,k)=>parents.flatMap(n=>n.children.filter(c=>c.localName==='g' && (k==='g'||c.matches(k.slice(1))))),[this])}
  return this.children.flatMap(c=>[...(c.matches(selector)?[c]:[]),...c.querySelectorAll(selector)])
 }
 querySelector(selector){return this.querySelectorAll(selector)[0]??null}
 getScreenCTM(){
  const p=this.parentElement?.getScreenCTM()??new Matrix();let {a,e,f}=p;
  for(const [,op,arg] of (this.getAttribute('transform')??'').matchAll(/(translate|scale)\(([^)]*)\)/g)){
   const [x,y=0]=arg.trim().split(/[, ]+/).map(Number);
   if(op==='translate'){e+=a*x;f+=a*y}else a*=x
  }
  return new Matrix(a,e,f)
 }
}
const body=new Element('body'), listeners=new Map(), document={body,createElement:tag=>new Element(tag),createElementNS:(ns,tag)=>new Element(tag,ns),elementFromPoint:()=>document.hit??null,querySelector:s=>body.querySelector(s)};
const win={document,Node:Element,Element,SVGGraphicsElement:Element,DOMMatrixReadOnly:Matrix,PointerEvent:Pointer,Math,Object,String,addEventListener:(k,f)=>listeners.set(k,f)};
let log=[];
const ask=await openPage({entry:'src/main.js',modules,profiles,contracts},win,(src,run)=>log.push({src,outcome:run.outcome,result:run.result,providers:run.steps.filter(s=>s.calls?.length).map(s=>s.name)}));
const board=body.querySelector('svg');
const click=name=>{listeners.get('click')();body.children.find(c=>c.textContent===name).handlers.get('click')()};
const pointer=(type,target,x,y)=>{const ev=new Pointer(type,target,x,y);listeners.get(type)(ev);board.handlers.get(type)(ev)};
const snapshot=()=>ask('save'),restore=rows=>ask('open',checkedRows(rows));
const take=()=>{const events=log; log=[];return events};
// The harness explicitly declares and records its four proposed call boundaries.
// It never infers an invocation edge from the order of the SEJ completions.
const project=JSON.parse(bytes);
const sources=Object.assign({},...modules.map(m=>m.written.sources));
const srcs=Object.values(sources);
const inventory={project:project.project,revision:project.side,digest,exportHash:sha(bytes),
  modules:modules.length,ports:modules.reduce((n,m)=>n+Object.keys(m.written.app.ports).length,0),
  sources:srcs.length, steps:srcs.reduce((n,s)=>n+s.steps.length,0)};
assert.deepEqual([inventory.modules,inventory.ports,inventory.sources,inventory.steps],[2,31,31,778]);
assert.equal(project.assembly,undefined);
const startup=take();
const traces=[];
for (const test of ['saved','busy','mismatch']){
  const trace={test,revision:digest,visits:[],capture:[]};
  const visit=(chip,via)=>{const x={id:test+'-'+(trace.visits.length+1),chip,parent:via?trace.visits[0].id:null,via};trace.visits.push(x);return x};
  const item=board.querySelector('[data-name="Rectangle 1"]');
  if(test==='busy'){pointer('pointerdown',item,84,85);take()}
  const root=visit('save-drawing',null);
  const capture=visit('capture-drawing','capture');
  const rows=snapshot();
  trace.capture=take().map(e=>({source:e.src,outcome:e.outcome,providers:e.providers}));
  assert.equal(trace.capture.at(-1).source,'src-main-save-drawing');
  assert.equal(trace.capture.at(-1).outcome,'RETURNED');
  let file,reads=0,writes=0;
  if(rows===false){
    capture.result='drag-active';root.result='refused';
    assert.equal(test,'busy');pointer('pointercancel',item,84,85);take();
  }else{
    assert.equal(rows.length,4);checkedRows(rows);
    capture.result='captured';capture.rows=rows.length;
    try{
      const content=await saveDrawing({name:'Demo',current:()=>true,rows,
        read:async name=>{
          const x=visit('read-project-file',reads++===0?'check':'readback');
          assert.equal(name,'drawings/Demo.drawing.json');
          const value=test==='mismatch'&&file!==undefined?'different':file;
          x.result=value===undefined?'absent':'read';
          if(value!==undefined)x.digest=sha(value);
          return value;
        },
        write:async ({file:name,write})=>{
          const x=visit('write-project-file','write');writes++;
          assert.equal(name,'drawings/Demo.drawing.json');
          file=write[0]+'\n';x.result='kept';x.digest=sha(file);
          return {status:'KEPT'};
        }});
      assert.deepEqual(readDrawing(content),rows);
      root.result='saved';assert.equal(test,'saved');
    }catch(err){
      if(test!=='mismatch'||err.message!=='unverified')throw err;
      root.result='unverified';
    }
  }
  assert.equal(reads,test==='busy'?0:2);assert.equal(writes,test==='busy'?0:1);
  assert.equal(root.result,({saved:'saved',busy:'refused',mismatch:'unverified'})[test]);
  traces.push(trace);
}
console.log(JSON.stringify({inventory,traces,
  runtime:{kernel:id,controller:digestOfController,drawings:sha(read('agent/js/drawings.js')),page:sha(read('kernel/js/project-page.js'))},
  captureSteps:Object.fromEntries(['src-main-save-drawing','src-main-each-line-192'].map(k=>[k,sources[k].steps]))
},null,2));
