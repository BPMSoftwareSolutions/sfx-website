// Local demonstration bindings. The two executions get separate document roots.
export function bind(root, element, evidence) {
 let selected
 return {
   resolve:({target})=>Boolean(selected=typeof target==='string'?root.querySelector(target):element),
   read:({key})=>selected.getAttribute(key),
   write:({key,value})=>{selected.setAttribute(key,value);return true},
   compute:async payload=>{
    const r=await fetch('/compute',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(3500)})
    if(!r.ok)throw Error('Node refused this run ('+r.status+')')
    const receipt=await r.json()
    evidence.push(receipt)
    return receipt.result
   }
 }
}
const str={type:'string'},bool={type:'boolean'},num={type:'number'}
const rec=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false})
export const contracts={
 resolve:{request:rec({target:{type:['string','object']}}),answer:bool},
 read:{request:rec({key:str}),answer:{type:['string','null']}},
 write:{request:rec({key:str,value:str}),answer:bool},
 compute:{request:rec({prev:str,condition:str,x:num,y:num}),answer:str}
}
