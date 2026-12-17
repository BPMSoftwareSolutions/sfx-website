import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const ts=createRequire(new URL('../tiny-svg-editor/package.json',import.meta.url))('typescript')
const read=p=>fs.readFileSync(p,'utf8')
const out=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n')
const digest=s=>'sha256:'+createHash('sha256').update(s).digest('hex')
const src=read('source/index.ts')
const file=ts.createSourceFile('index.ts',src,ts.ScriptTarget.Latest,true)
const lines=node=>file.getLineAndCharacterOfPosition(node.getStart()).line+1
// This pilot accepts a single reviewed source shape. Reject drift before applying its mapping.
const rules=JSON.parse(read('rules.json'))
assert.equal(digest(src),rules.acceptedSource,'Unreviewed source revision')
assert.equal(file.parseDiagnostics.length,0)
const lit=value=>({op:'literal',value}), path=(path,from='input')=>({op:'path',path,from})
const obj=fields=>({op:'object',fields}), eq=(left,right)=>({op:'equals',left,right})
const choose=(when,yes,no)=>({op:'if',when,then:yes,else:no})
const join=items=>({op:'join',value:{op:'array',items},separator:''})
function expression(n){
 if(ts.isIdentifier(n))return path(n.text)
 if(ts.isStringLiteral(n)) return lit(n.text)
 if(ts.isTemplateExpression(n))return join([lit(n.head.text),...n.templateSpans.flatMap(s=>[expression(s.expression),lit(s.literal.text)])])
 if(ts.isConditionalExpression(n))return choose(path('condition'),expression(n.whenTrue),expression(n.whenFalse))
 if(ts.isCallExpression(n)&&n.expression.name?.text==='trim')return {op:'trim',value:expression(n.expression.expression)}
 if(n.kind===ts.SyntaxKind.FalseKeyword||n.kind===ts.SyntaxKind.TrueKeyword)return lit(n.kind===ts.SyntaxKind.TrueKeyword)
 throw Error('Unmapped expression at '+lines(n))
}
const local={},remote={},authority={authorityType:'semantic-transformation-authority.v1',transformations:[]}
for(const fn of file.statements.filter(ts.isFunctionDeclaration)){
 const id=fn.name.text, steps=[]
 const add=(node,rule,name,expr,provider,extra={})=>steps.push({name,expression:expr,...(provider?{provider}:{}),...extra,line:lines(node),rule})
 const [select,guard,...body]=fn.body.statements
 const sel=select.declarationList.declarations[0].initializer
 const fail=expression(guard.thenStatement.expression)
 const ok=expression(body.pop().expression)
 const found=path('found')
 add(select,'resolveTarget','found',obj({target:expression(sel.arguments[0])}),'resolve')
 for(const st of body){
  if(ts.isVariableStatement(st)){
   const d=st.declarationList.declarations[0], init=d.initializer
   if(ts.isBinaryExpression(init)&&init.operatorToken.kind===ts.SyntaxKind.QuestionQuestionToken){
    add(st,'readAttribute','raw',obj({key:expression(init.left.arguments[0])}),'read',{when:found})
    add(st,'nullish',d.name.text,choose(eq(path('raw'),lit(null)),expression(init.right),path('raw')))
   }else if(ts.isConditionalExpression(init)){
    add(st,'condition','condition',expression(init.condition))
    const value=expression(init)
    authority.transformations.push({id:rules.operation,expression:value})
    add(st,'template',d.name.text,choose(found,value,lit(null)))
   }else throw Error('Unknown assignment')
  }else if(ts.isExpressionStatement(st)){
   const [k,v]=st.expression.arguments
   add(st,'writeAttribute','written',obj({key:expression(k),value:expression(v)}),'write',{when:found})
  }else if(ts.isForOfStatement(st)){
   const entries=st.expression.arguments[0].text
   const [k,v]=st.initializer.declarations[0].name.elements.map(x=>x.name.text)
   const args=st.statement.expression.arguments
   assert.equal(args[0].text,k);assert.equal(args[1].arguments[0].text,v)
   add(st,'eachEntry','written',obj({key:path('0','entry'),value:join([path('1','entry')])}),'write',
     {when:found,each:path(entries),as:'entry',limit:Number.MAX_SAFE_INTEGER})
  }else throw Error('Unknown statement')
 }
 add(guard,'return','result',choose(found,ok,fail),null,{successLine:lines(fn.body.statements.at(-1))})
 local[id]={steps,outcomes:[{id:'UPDATED',when:eq(path('result'),lit(true))},{id:'MISSING',when:eq(path('result'),lit(false))}]}
 remote[id]=structuredClone(local[id])
 const step=remote[id].steps.find(s=>s.rule==='template')
 if(step) Object.assign(step,{provider:'compute',when:found,expression:obj(Object.fromEntries(rules.arguments.map(k=>[k,path(k)])))})
}
const ports=Object.fromEntries(Object.keys(local).map(id=>[id,{source:id,given:path('','event'),draws:false}]))
out('program.sej.json',{app:{state:{},ports},local,remote})
out('node.sej.json',authority)
out('pins.json',Object.fromEntries(['source/index.ts','source/index.js','runtime/kernel.mjs','runtime/profile.json','program.sej.json','node.sej.json','rules.json','hosts.mjs','cases.json','app.mjs','frame.html','runtime/semantic-transformation-evaluator.mjs','runtime/native-mechanic-primitives.mjs','runtime/semantic-transformation-program.mjs'].map(f=>[f,digest(fs.readFileSync(f))])))
