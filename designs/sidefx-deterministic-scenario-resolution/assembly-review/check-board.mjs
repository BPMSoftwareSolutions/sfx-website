import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=fs.readFileSync(process.argv[2]??'SideFX-Integrated-Circuits.html','utf8');
const script=html.split('<script>')[1].split('</script>')[0];
class El{
 constructor(){this.children=[];this.attrs={};this.value=0;this.hidden=false;this.tagName='BUTTON'}
 add(o){this.children.push(o)}
 setAttribute(k,v){this.attrs[k]=v}
 querySelector(){return new El()}
 focus(){}
 addEventListener(){}
}
const dom=Object.fromEntries([...html.matchAll(/ id="([^"]*)"/g)].map(m=>[m[1],new El()]));
Object.assign(dom,{raw:new El(),rawpick:new El()});
dom.choices.children=Array.from({length:4},()=>new El());
let inner='';
Object.defineProperty(dom.inspector,'innerHTML',{get:()=>inner,set:x=>{inner=x;dom.rawpick=new El();dom.raw=new El()}});
const context=vm.createContext({document:{getElementById:id=>{assert(dom[id]);return dom[id]},addEventListener(){}},Option:class {constructor(t,i){this.value=i;this.text=t}}});
const run=s=>vm.runInContext(s,context,{timeout:1000});
run(script);
if(process.argv[3]==='--prerender'){
 const rendered=html.replace('<g id="world"></g>',()=>'<g id="world">'+dom.world.innerHTML+'</g>')
   .replace('<svg id="surface"',()=>'<svg id="surface" viewBox="'+dom.surface.attrs.viewBox+'"')
   .replace('<aside id="inspector"></aside>',()=>'<aside id="inspector">'+inner+'</aside>')
   .replace('id="summary" aria-live="polite"></div>',()=> 'id="summary" aria-live="polite">'+dom.summary.textContent+'</div>');
 assert.notEqual(html,rendered,'Only prerender a fresh build');
 fs.writeFileSync(process.argv[2],rendered);
}
function check(title){
 const out=dom.world.innerHTML;
 assert(!/NaN|undefined|Infinity|\[object Object\]/.test(out+inner));
 if(process.argv[3] && process.argv[3]!=='--prerender'){
 const defs=html.split('<defs>')[1].split('</defs>')[0];
 fs.writeFileSync(process.argv[3]+'/'+title+'.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+dom.surface.attrs.viewBox+'" width="1000" height="880"><defs>'+defs+'</defs>'+out+'</svg>');
 }
}
const cases=[0,4,1,4];
for(const [mode,b] of dom.choices.children.entries()){
 dom.choices.onclick({target:b,currentTarget:dom.choices});
 assert.equal((dom.world.innerHTML.match(/data-chip=/g)||[]).length,4);
 assert.equal((dom.world.innerHTML.match(/activewire/g)||[]).length,cases[mode]);
 if(!mode)assert(!dom.world.innerHTML.includes('class="chip hot"'));
 check('case'+mode);
 const frame=dom.surface.attrs.viewBox;
 dom.plus.onclick();assert.notEqual(frame,dom.surface.attrs.viewBox);dom.fit.onclick();assert.equal(frame,dom.surface.attrs.viewBox);
 let decls=new Set();
 for(const chip of run('D.chips')){
  dom.surface.onclick({target:{closest:()=>({dataset:{chip:chip.id}})}});
  assert.equal(dom.up.hidden,false);
  for(const [i,op] of chip.ops.entries()){
   dom.surface.onclick({target:{closest:()=>({dataset:{op:String(i)}})}});
   assert(inner.includes(op[3]));
   if(chip.id==='capture-drawing' && i===1)check('focus'+mode);
   if(op[4])for(const val of dom.rawpick.children){
    dom.rawpick.value=val.value;dom.rawpick.onchange();const a=JSON.parse(dom.raw.textContent);
    decls.add(a.source+':'+a.step.name);
   }
  }
  dom.up.onclick();assert.equal(dom.up.hidden,true);assert.equal(dom.surface.attrs.viewBox,frame);
 }
 assert.equal(decls.size,50);
 console.log(dom.summary.textContent+' · '+decls.size+' unique SEJ steps inspected');
}
