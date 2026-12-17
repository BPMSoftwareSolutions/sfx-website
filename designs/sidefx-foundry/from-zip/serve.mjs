import {createServer} from 'node:http'
import {readFileSync as read} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {loadTransformationProgram,programDigest} from './runtime/semantic-transformation-program.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const pins=JSON.parse(read('pins.json'))
for (const [path,hash] of Object.entries(pins)) if(programDigest(read(path))!==hash)throw Error('Revision changed: '+path)
const rule=JSON.parse(read('rules.json'))
const program=loadTransformationProgram(read('node.sej.json'),read('runtime/profile.json'),{authorityDigest:pins['node.sej.json'],profileDigest:pins['runtime/profile.json']})
const address='127.0.0.1:4179'
const page=read('SideFX-Foundry.html')
createServer(async(req,res)=>{
 const send=(status,body='',mime='text/plain')=>{res.writeHead(status,{'Content-Type':mime+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'});res.end(body)}
 if(req.headers.host!==address)return send(403)
 if(req.url==='/'&&req.method==='GET')return send(200,page,'text/html')
 if(req.url!=='/compute'||req.method!=='POST')return send(404)
 if(req.headers.origin!=='http://'+address||req.headers['content-type']!=='application/json')return send(403)
 try{
  let text=''
  for await (const c of req){text+=c;if(text.length>8192)return send(413)}
  const input=JSON.parse(text)
  if(!Number.isFinite(input.x)||!Number.isFinite(input.y)||typeof input.prev!=='string'||typeof input.condition!=='string'||Object.keys(input).length!==4)return send(400)
  const result=program.execute(rule.operation,input)
  const receipt={id:randomUUID(),operation:rule.operation,authority:pins['node.sej.json'],profile:pins['runtime/profile.json'],input,result}
  console.log(JSON.stringify(receipt))
  send(200,JSON.stringify(receipt),'application/json')
 }catch{send(422)}
}).listen(4179,'127.0.0.1',()=>console.log('Open http://'+address+'/  •  Ctrl+C to stop'))
