import fs from 'node:fs';
import crypto from 'node:crypto';
const dir='flight-work/frontier-derive-root-20261116/work/';
const previous=JSON.parse(fs.readFileSync(dir+'qualify-plan/open-result.jsonl','utf8').trim().split(/\r?\n/).at(-1));
const flight={principalId:'565de6d4-ebcd-408b-9359-04d21dc62183',agentId:previous.agentId,flightRecordingId:previous.flightRecordingId,planDigest:previous.planDigest};
const paths=['src/views/pages/workbench-compose.js','src/views/pages/workbench-compose-list.js'];
const deviation={kind:'checkpoint-path-omission',paths,actual:'The first compatibility inventory omitted an already-authored composer page, and final UI review also corrected its list page. Both are required generic composition UI changes, but neither passed the explicit checkpoint list. Original checkpoint refusal names the first page; this successor checkpoint refuses both. No check was bypassed.',resolution:'Retain the failed checkpoint and actual source. Final successor names both existing page paths before qualification/commit. No further feature change.'};
const input={flight,stepId:'verify',state:'failed',observations:{checkpoint:JSON.parse(fs.readFileSync(dir+'checkpoint-scope.jsonl')),deviation},output:{ok:false,status:'QUALIFICATION_SCOPE_REFUSED'},paths:[dir+'qualify-plan/mission.json',dir+'checkpoint-scope.jsonl',...paths],runIds:[],deviations:[deviation],remainingWork:['Qualify exact candidate including both required existing page modules, run registered checks, commit locally and land final evidence.']};
fs.writeFileSync(dir+'scope-landing-input.json',JSON.stringify(input,null,2)+'\n');
const mission=JSON.parse(fs.readFileSync(dir+'qualify-plan/mission.json'));
mission.agentId='frontier-derive-root-final-20261116';mission.promiseId='derive-root-final-20261116';
mission.inputs.predecessors=[mission.inputs.predecessor,{flight,deviation}];delete mission.inputs.predecessor;
mission.inputs.localWork.push('Explicitly include src/views/pages/workbench-compose.js and src/views/pages/workbench-compose-list.js, the existing composer page modules. All earlier source remains disclosed preexisting candidate material.');
for(const step of mission.steps){step.input.allowedFiles.push(...paths);const schema=JSON.parse(step.action.input.schemaText);schema.properties.allowedFiles.const.push(...paths);step.action.input.schemaText=JSON.stringify(schema);step.action.input.digest='sha256:'+crypto.createHash('sha256').update(step.action.input.schemaText).digest('hex');}
fs.mkdirSync(dir+'final-plan',{recursive:true});fs.writeFileSync(dir+'final-plan/mission.json',JSON.stringify(mission,null,2)+'\n');
let open=fs.readFileSync(dir+'qualify-plan/open.mjs','utf8').replaceAll('frontier-derive-root-qualify-20261116','frontier-derive-root-final-20261116').replace('work/qualify-plan/mission.json','work/final-plan/mission.json');fs.writeFileSync(dir+'final-plan/open.mjs',open);
let record=fs.readFileSync('flight-work/frontier-avgo-repair-20261116/work/record-step.mjs','utf8').replace('state:input.state,eventCount','state:input.state,exitCode:input.state===\'completed\'?0:1,eventCount');fs.writeFileSync(dir+'record-step.mjs',record);
console.log(JSON.stringify({ready:true,paths}));
