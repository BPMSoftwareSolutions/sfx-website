/**
 * SideFX Design / Build · offline engineering experiment
 * Run with Node 24 and a JDK 21 java launcher, using a trusted sfx-website checkout.
 *   node SideFX-Build-Roundtrip.mjs /path/to/sfx-website
 * Baseline 45ee4823f08aea952c12e26ce00eee8a06328dad
 * No package install, model, repository writes or provider calls. Reads the example and
 * imports the design's own modules. Only the small experiment uses a temporary directory.
 * Diagnostics describe the checkout. Test failures in the Java experiment throw.
 * This file is a test harness, not a production resolver or an application artifact.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';

const base = path.resolve(process.argv[2] ?? '.', 'designs/sidefx-deterministic-scenario-resolution/');
const use = p => import(pathToFileURL(path.resolve(base,p)).href);
const B = await use('js/build.js');
const {applySejEdits} = await use('../circuit-maintenance/js/from-sej.js');
const {sha256,canonical} = await use('../circuit-maintenance/js/declaration.js');
const digest = x => sha256(canonical(x));

// Recreate the data shape in scripts/bundle.mjs without its UI and schema tooling.
// As in the design, follow the fixture's flow reference and leave out schema examples.
const read = p => fs.readFileSync(path.resolve(base,p),'utf8');
const json = p => JSON.parse(read(p));
const build = json('data/build.json');
const D = {build, surface:json('data/surface.json'), cm:{kernels:json('../frontend-kernel/data/kernels.json')}};
const text = read(build.features[0]);
const {spec} = B.compileOf(D,text);
build.features = [{spec,text,path:build.features[0]}];
build.stages = build.stages.map(s=>{
  const kept = json(s.edits);
  const edits = JSON.parse(JSON.stringify(kept),(k,v)=>{
    if(!v?.$ref?.startsWith('flow/'))return v;
    const {examples,...schema} = json('contracts/'+v.$ref+'.draft.schema.json');
    return schema;
  });
  return {...s,kept,edits};
});
assert.equal(spec.id, 'transformation-agent');
// Set the already completed edit stages in memory. No browser actions are simulated.
const s = {build:{...B.buildStart(),name:build.project,iface:build.interface,created:true,feature:text,spec,done:build.stages.map(x=>x.id)},ide:{expanded:[],tabs:[]},form:{},runs:[]};
const src=B.worldOf(D,s.build)[spec.id];

console.log('Circuit',src.id, 'steps',src.steps.map(x=>x.name).join(' -> '));
for (const fixture of src.examples) {
  const observed = B.runOf(D,src,fixture);
  assert.equal(observed.holds,true,fixture.label);
  console.log('Fixture',fixture.label,observed.outcome);
}
const run = B.buildPress(D,s,'run-fixtures');
const built = B.buildPress(D,run,'assemble');
const before = B.buildResult(D,built);
assert.equal(before.status,'BUILT');
const draft = text.replace(/(\| field .*?)\|\n/,'$1\n');
const bad = B.buildType(D,built,'input:build-feature',draft);
assert.ok(B.compileOf(D,draft).refused);
const after = B.buildResult(D,bad);
console.log('Refused draft',B.compileOf(D,draft), {
  status:after.status, sameCircuit:before.features[0]?.circuit===after.features[0]?.circuit,
  before:before.manifest, after:after.manifest
});
if(after.status==='BUILT' && before.manifest!==after.manifest)
  console.warn('FINDING: the refused draft changed the manifest under BUILT.');

// Only these two input fields and nonnegative signed Java int values are in scope.
// The Java strings represent the editable return expressions of two fixed methods.
const variables = new Map([['decide.open','open'],['decompose.unassigned','unassigned']]);
function project(x) {
  switch(x.op){
    case 'path': if(variables.has(x.path)) return variables.get(x.path); break;
    case 'literal':
      if(typeof x.value==='boolean'||(Number.isInteger(x.value)&&x.value>=0&&x.value<=2147483647))
        return String(x.value);
      break;
    case 'equals': return '('+project(x.left)+' == '+project(x.right)+')';
    case 'greater-than': return '('+project(x.left)+' > '+project(x.right)+')';
    case 'if': return '('+project(x.when)+' ? '+project(x.then)+' : '+project(x.else)+')';
  }
  throw Error('Outside the Java projection profile: '+JSON.stringify(x));
}
const ids=src.outcomes.map(o=>o.id);
assert.deepEqual(ids,['TRANSFORMED','EXCEPTION']);
const original=src.outcomes.map(o=>project(o.when));
const baseDigest=digest(src);
console.log('Original in-memory source',baseDigest);
ids.forEach((id,i)=>console.log(id,original[i]));
const cases=[
  {label:'unchanged',exprs:original},
  {label:'swapped equality operands',exprs:[original[0].replace('open == 0','0 == open'),original[1]]},
  {label:'changed threshold',exprs:[original[0],original[1].replace('open > 0','open > 1')]}
];

// Read each expression with the JDK parser. Accept only the subtrees listed below.
// Java type checking applies to the reconstructed projection. No edited string is executed.
const parser=String.raw`
import java.util.*;
import java.net.URI;
import javax.tools.*;
import com.sun.source.tree.*;
import com.sun.source.util.JavacTask;
class ReadRule {
  static String read(ExpressionTree t) {
    return switch(t.getKind()) {
      case PARENTHESIZED -> read(((ParenthesizedTree)t).getExpression());
      case IDENTIFIER -> {
        String p = switch (t.toString()) {
          case "open" -> "decide.open";
          case "unassigned" -> "decompose.unassigned";
          default -> throw new IllegalArgumentException();
        };
        yield "{\"op\":\"path\",\"path\":\""+p+"\"}";
      }
      case INT_LITERAL, BOOLEAN_LITERAL -> {
        Object v = ((LiteralTree)t).getValue();
        if(v instanceof Integer i && i < 0) throw new IllegalArgumentException();
        yield "{\"op\":\"literal\",\"value\":"+v+"}";
      }
      case EQUAL_TO, GREATER_THAN -> {
        BinaryTree b=(BinaryTree)t;
        String op=t.getKind()==Tree.Kind.EQUAL_TO?"equals":"greater-than";
        yield "{\"op\":\""+op+"\",\"left\":"+read(b.getLeftOperand())+",\"right\":"+read(b.getRightOperand())+"}";
      }
      case CONDITIONAL_EXPRESSION -> {
        ConditionalExpressionTree c=(ConditionalExpressionTree)t;
        yield "{\"op\":\"if\",\"when\":"+read(c.getCondition())+",\"then\":"+read(c.getTrueExpression())+",\"else\":"+read(c.getFalseExpression())+"}";
      }
      default -> throw new IllegalArgumentException("Unsupported "+t.getKind());
    };
  }
  static String parse(String expr) throws Exception {
    if(!expr.matches("[A-Za-z0-9_ ().?:=>+*-]+")) throw new IllegalArgumentException();
    var file = new SimpleJavaFileObject(URI.create("string:///Rule.java"),JavaFileObject.Kind.SOURCE) {
      public CharSequence getCharContent(boolean ignoreEncodingErrors) {
        return "class Rule {boolean test(int open,int unassigned){return "+expr+";}}";
      }
    };
    var diagnostics = new DiagnosticCollector<JavaFileObject>();
    var task=(JavacTask)ToolProvider.getSystemJavaCompiler().getTask(null,null,diagnostics,List.of("-proc:none"),null,List.of(file));
    var unit=task.parse().iterator().next();
    if(!diagnostics.getDiagnostics().isEmpty()) throw new IllegalArgumentException();
    ClassTree cl=(ClassTree)unit.getTypeDecls().get(0);
    MethodTree m=(MethodTree)cl.getMembers().get(0);
    return read(((ReturnTree)m.getBody().getStatements().get(0)).getExpression());
  }
  public static void main(String[] args) throws Exception {
    for(String expr:args) {
      try { System.out.println(parse(expr)); }
      catch(IllegalArgumentException ex) {System.out.println("null");}
    }
  }
}
`;
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'sfx-roundtrip-'));
function java(name,body,args=[]) {
  fs.writeFileSync(path.join(tmp,name+'.java'),body);
  return execFileSync('java',[name+'.java',...args],{cwd:tmp,encoding:'utf8',timeout:30000})
    .trim().split(/\r?\n/);
}
function candidate(base,expected,conditions) {
  if(digest(base)!==expected) throw Error('Stale projection');
  const edits=conditions.flatMap((when,i)=>canonical(base.outcomes[i].when)===canonical(when)?[]:
    [{source:base.id,change:'/outcomes/'+ids[i]+'/when',to:when}]);
  const result=applySejEdits({[base.id]:base},edits)[base.id];
  const other=({outcomes,...rest})=>rest;
  assert.deepEqual(other(result),other(base));
  assert.deepEqual(result.outcomes,base.outcomes.map((o,i)=>({...o,when:conditions[i]})));
  return {result,edits};
}
try {
  const parsed=java('ReadRule',parser,[...cases.flatMap(c=>c.exprs),'Math.abs(open) > 0','unknown > 0']).map(x=>JSON.parse(x));
  assert.deepEqual(parsed.splice(-2),[null,null]);
  const methods=[];
  const checks=[];
  const counts=[0,1,3];
  const expected=[];
  for(const [k,c] of cases.entries()){
    const conditions=parsed.slice(2*k,2*k+2);
    assert.ok(conditions.every(Boolean));
    assert.deepEqual(conditions.map(project),c.exprs,'Reprojected Java must match the tested expressions');
    const {result,edits}=candidate(src,baseDigest,conditions);
    if(k===0) assert.equal(digest(result),baseDigest);
    else {
      assert.equal(edits.length,1);
      assert.equal(edits[0].change,k===1?'/outcomes/TRANSFORMED/when':'/outcomes/EXCEPTION/when');
      assert.throws(()=>candidate(result,baseDigest,conditions),/Stale projection/);
    }
    const held=result.examples.filter(f=>B.runOf(D,result,f).holds).length;
    console.log(c.label,'edits',edits.map(e=>e.change),'held',held,'of',result.examples.length);
    if(k===2) assert.ok(held < result.examples.length);
    else assert.equal(held,result.examples.length);
    conditions.forEach((x,i)=>methods.push('static boolean rule'+k+'_'+i+'(int open,int unassigned){return '+project(x)+';}'));
    for(const open of counts) for(const unassigned of counts) {
      const f=structuredClone(src.examples[open===0?0:1]);
      f.answers.decide.open=open;
      f.answers.decompose.unassigned=unassigned;
      const r=B.runOf(D,result,f);
      assert.equal(r.caught,null);
      const tag=k+','+open+','+unassigned+':';
      expected.push(tag+(r.outcome??'NONE'));
      if(!k && r.outcome===null) console.warn('FINDING: no selected outcome', {open,unassigned});
      const call=i=>'rule'+k+'_'+i+'('+open+','+unassigned+')';
      checks.push('show("'+tag+'",'+call(0)+','+call(1)+');');
    }
  }
  const actual=java('Rules','class Rules {\n'+methods.join('\n')+
    '\nstatic void show(String tag,boolean ok,boolean ex){System.out.println(tag+(ok&&ex?"OVERLAP":ok?"TRANSFORMED":ex?"EXCEPTION":"NONE"));}'+
    '\npublic static void main(String[] a){\n'+checks.join('\n')+'\n}}');
  assert.deepEqual(actual,expected);
  assert.equal(digest(src),baseDigest);
  console.log('PASS',actual.length,'Java / SEJ outcome comparisons, including missing outcomes. Unsupported expressions and stale edits refused.');
  console.log('Scope: two predicates, three versions, nine synthetic count pairs each. Agreement does not prove business correctness.');
} finally {
  fs.rmSync(tmp,{recursive:true,force:true});
}
