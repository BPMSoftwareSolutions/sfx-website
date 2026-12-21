// Limited in-memory DOM for the editor qualification cases. No layout engine.
export function isolatedWindow(){
class Matrix { constructor(a=1,e=0,f=0){Object.assign(this,{a,d:a,e,f})} }
class Pointer {constructor(type,init){Object.assign(this,{type},init)}}
class Element {
 constructor(tag,namespaceURI=''){Object.assign(this,{localName:tag,namespaceURI,children:[],attrs:new Map(),handlers:new Map(),textContent:''})}
 get attributes(){return [...this.attrs].map(([name,value])=>({name,value}))}
 click(){this.dispatchEvent({type:'click'})}
 dispatchEvent(e){e.target=this;listeners.get(e.type)?.(e);for(let n=this;n;n=n.parentElement)n.handlers.get(e.type)?.(e)}
 getBoundingClientRect(){const m=this.getScreenCTM();return {left:m.e,top:m.f,width:0,height:0}}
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
const body=new Element('body'), listeners=new Map(), document={body,createElement:tag=>new Element(tag),createElementNS:(ns,tag)=>new Element(tag,ns),elementFromPoint:()=>document.hit??null,querySelector:s=>body.querySelector(s),querySelectorAll:s=>s==='svg text'?body.querySelector('svg').querySelectorAll('text'):body.querySelectorAll(s)};
const win={document,Node:Element,Element,SVGGraphicsElement:Element,DOMMatrixReadOnly:Matrix,PointerEvent:Pointer,Math,Object,String,addEventListener:(k,f)=>listeners.set(k,f)};
return win;
}
