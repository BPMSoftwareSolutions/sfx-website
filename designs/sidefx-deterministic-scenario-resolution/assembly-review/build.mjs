import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import d from './bindings.json' with {type:'json'};
import o from './observations.json' with {type:'json'};
import {project} from './project.mjs';
const load=p=>import(pathToFileURL(resolve(process.argv[2],p)).href);
const {layoutEngine}=await load('console-layout.js');
const {estateGrid}=await load('sej/js/estate-grid.js');
const {V,sprite}=await load('console-data.js');
const {wideView}=layoutEngine({...V.words,unobserved:'No fixture selected','page-order':V.words['page-order'].replace('declared order','proposed order'), 'open-circuit':'Inspect operations', 'declared-provider':'PROPOSED PROVIDER','capability-provider':'PROPOSED CALL','kernel-kicker':'FIXTURE RUNTIME'});
const a=project(d,o), bps={}, used=new Set();
for(const c of a.chips){
 const ops=c.ops.map(([k,name,dest],i)=>({name,port:k,platform:dest==='embody'?'node-page':'Local fixture',kind:dest==='fixture'?'transformation':'invocation',provider:dest,id:c.id+'.'+k,ordinal:i+1}));
 const providers=[...new Set(ops.map(q=>q.provider))].map(id=>({id,name:({embody:'Page · embody',fixture:'Test harness'})[id]??id,role:a.chips.some(t=>t.id===id)?'capability':'platform'}));
 const bp=wideView({id:c.id,status:{},scenario:{event:{id:c.event}},given:{contract:c.input,fields:c.fields.map(name=>({name,required:true}))},then:{contract:c.out,variants:Object.entries(c.variants).map(([id,classification])=>({id,classification}))},providers,authority:{id:c.id+'.event',operations:ops}}, {runs:[]});
 for(const n of bp.nodes){
   delete n.pop;delete n.href;delete n.hit;
   for(const g of n.glyphs)used.add(g.name);
   if(n.part==='kernel'){
     n.words[1].text=c.id==='capture-drawing'?'node-page':'Node';
     n.words.at(-1).text=c.id==='capture-drawing'?'Page fixture':'Local harness';
     n.label=n.words[1].text+' • '+n.words.at(-1).text;
   }
   if(n.part==='outcome'&&c.variants[n.label]==='refusal'){
      n.class=n.class.replace('cm-k-red','cm-k-amber');
   }
 }
 bps[c.id]={box:bp.box,w:bp.width,h:bp.height,nodes:bp.nodes,frames:bp.frames,wires:bp.wires,words:bp.words};
}
const G=structuredClone(V.views.estate);
G.chip.head=73;G.chip.foot=76;G.chip.sub=0;G.grid.aspect=1.2;G.grid.gapX=112;G.grid.gapY=88;G.grid.lane=16;G.top=4;G.edge=25;
const C=G.chip;
const sizeOf=id=>({h:C.head+C.foot+bps[id].h*(C.width-C.pad*2)/bps[id].w});
const grid=estateGrid(G,a.chips.map(c=>c.id),sizeOf,new Map(a.edges.map(e=>[e.op,e])));
const chips=a.chips.map(c=>{const {r,c:i}=grid.at(c.id);return {...c,x:grid.colX(i),y:grid.rowTop(r),w:C.width,h:sizeOf(c.id).h,bp:bps[c.id]}});
const edges=a.edges.map(e=>{
 const F=chips.find(c=>c.id===e.from),T=chips.find(c=>c.id===e.to),{xl,yl}=grid.lane(e.from,e.to);
 const op=F.ops.findIndex(q=>q[0]===e.op),call=F.bp.nodes.find(n=>n.id==='call-'+(op+1)).shapes[0];
 const X=F.x+C.pad+(call.x+call.w/2)*(F.w-2*C.pad)/F.bp.w;
 const slot=a.edges.filter(q=>q.to===e.to).indexOf(e);
 const x=T.x+94+slot*68, y=T.y-34-slot*16;
 const points=[[X,F.y],[X,yl],[xl,yl],[xl,y],[x,y],[x,T.y-5]];
 return {...e,points}
});
const data={inventory:o.inventory,steps:o.captureSteps,config:C,width:grid.width,height:grid.height,chips,edges,
 overlays:o.traces.map(t=>({test:t.test,visits:project(d,o,t).visits,raw:t.capture}))};
const def=[...sprite.matchAll(/<symbol id="i-([^"]+)"[\s\S]*?<\/symbol>/g)].filter(m=>used.has(m[1])).map(m=>m[0]).join('');
const template=readFileSync(new URL('./board.template.html',import.meta.url),'utf8');
writeFileSync(process.argv[3]??'SideFX-Integrated-Circuits.html',template.replace('<!--SYMBOLS-->',()=>def).replace('/*PAYLOAD*/',()=>JSON.stringify(data).replaceAll('<','\\u003c')));
console.log('grid',grid.width,grid.height,chips.map(c=>[c.id,c.x,c.y,c.w,c.h]),edges.map(e=>e.points));
