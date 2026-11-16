// Flight-specific observation of actual finance outputs, judged by the candidate's explicit acceptance schemas.
// This is not a provider implementation or a test of JSON Schema rules. No estate effect is performed.
import fs from 'node:fs';
import {evaluateDeclared} from '../../../../src/lib/json-schema.js';
import {evaluationProfile} from '../../../../src/policy/authoring-evaluation.js';
import {workbenchPolicy} from '../../../../src/policy/workbench.js';
const cases=JSON.parse(fs.readFileSync(new URL('./proof-cases.json',import.meta.url),'utf8'));
const judge=(schema,value)=>{const r=evaluateDeclared(schema,[value],{profile:evaluationProfile,timeoutMs:workbenchPolicy.authoring.evaluationMs});return {state:r.state,valid:r.state==='supported'&&r.results?.[0]?.valid===true,diagnostics:r.results?.[0]?.errors};};
export function observeFinance(module,output){
  const c=cases.find(c=>c.input.module===module);if(!c)throw Error('No declared finance proof case');
  const judged=judge(c.outputSchema,output);const financialValues=[];const names=new Set(c.financialMetricNames);
  function walk(value,path=[],metric=null){
    if(typeof value==='number'&&Number.isFinite(value)&&metric!==null)financialValues.push({metric,path:'/'+path.map(s=>String(s).replace(/~/g,'~0').replace(/\//g,'~1')).join('/'),value});
    if(value!==null&&typeof value==='object')for(const[k,v]of Object.entries(value))walk(v,[...path,k],names.has(k)?k:metric);
  }
  walk(output?.response,['response']);
  const observation={module,outputValid:judged.valid,financialValues};
  const accepted=judge(c.observationSchema,observation);
  return {ok:accepted.valid,observation,outputJudgment:judged,observationJudgment:accepted};
}
if(process.argv[1]&&new URL(import.meta.url).pathname.endsWith(process.argv[1].replace(/\\/g,'/').split('/').pop())){
  const input=JSON.parse(fs.readFileSync(0,'utf8'));const result=observeFinance(input.module,input.output);console.log(JSON.stringify(result));if(!result.ok)process.exitCode=1;
}
