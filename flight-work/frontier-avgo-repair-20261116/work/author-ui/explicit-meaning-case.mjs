import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));const write=(p,d)=>fs.writeFileSync(p,JSON.stringify(d,null,2)+'\n');
const path='contracts/external/sfx-api/details.schema.json';const schema=read(path);
const source=schema.examples[0];
const shared=JSON.parse(JSON.stringify(source).replaceAll(source.capabilityId,'example-shared-outcome'));
shared.sets.capability_intent=shared.sets.capability_intent.filter(r=>!(r.scope==='ROOT_SCENARIO'&&r.field==='variant'));
const template=source.sets.capability_intent.find(r=>r.scope==='ROOT_SCENARIO'&&r.field==='variant');
for(const[ordinal,value]of ['COMPLETE','NOT_RETAINED','PARTIAL'].entries())shared.sets.capability_intent.push({...template,capability_id:shared.capabilityId,ordinal,value,classification:ordinal===0?'success':'failure'});
shared.sets.capability_intent.push({...shared.sets.capability_intent.find(r=>r.scope==='CAPABILITY'),field:'root_scenario_id',value:shared.capabilityId});
// This experience belongs to the shared contract, not to any status. No variant may inherit it.
shared.sets.scenario_outputs[0].outcome_id='shared-output';shared.sets.scenario_outputs[0].name='The document and its receipt';
const passage=shared.sets.scenario_outputs[0];
shared.sets.scenario_outputs.push({...passage,ordinal:1,outcome_id:'COMPLETE',name:'COMPLETE',experience:` \t${passage.experience}\u0000 ${passage.experience.repeat(30)} \n `});
schema.examples.push(shared);schema.$comment+=' The example-shared-outcome declaration has success and failure variants sharing one contract-level experience. The failure variants have no status-specific mapping and must not inherit the shared experience; the explicit success mapping exercises the declared passage normalization and length bound.';write(path,schema);
const p='contracts/observed/consumer-outcome-continuity.schema.json';const observation=read(p);
observation.required.push('statusMeanings');observation.properties.statusMeanings={type:'array',items:{const:true},$comment:'Every displayed meaning must equal an explicit mapping for that exact variant in the actual producer declaration, whose product contract matches. An omitted meaning makes no semantic claim.'};
observation.examples.forEach(e=>e.statusMeanings=[]);write(p,observation);
console.log(JSON.stringify({detailsExamples:schema.examples.length,observation:observation.$id}));
