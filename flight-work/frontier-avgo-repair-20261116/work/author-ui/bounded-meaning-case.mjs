// Extend the existing adversarial contract fixture, retaining the unmapped failure cases.
import fs from 'node:fs';
const file='contracts/external/sfx-api/details.schema.json';
const d=JSON.parse(fs.readFileSync(file,'utf8'));
const shared=d.examples.find(e=>e.sets?.capability_intent?.filter(r=>r.scope==='ROOT_SCENARIO'&&r.field==='variant').length>1);
const passage=shared.sets.scenario_outputs[0];
shared.sets.scenario_outputs=shared.sets.scenario_outputs.filter(r=>r.outcome_id!== 'COMPLETE');
shared.sets.scenario_outputs.push({...passage,ordinal:1,outcome_id:'COMPLETE',name:'COMPLETE',experience:` \t${passage.experience}\u0000 ${passage.experience.repeat(30)} \n `});
d.$comment=d.$comment.replace('The example-shared-outcome declaration has success and failure variants sharing one contract-level experience, with no status-specific mapping. It must not supply variant meaning.','The example-shared-outcome declaration has success and failure variants sharing one contract-level experience. The failure variants have no status-specific mapping and must not inherit the shared experience; the explicit success mapping exercises the declared passage normalization and length bound.');
fs.writeFileSync(file,JSON.stringify(d,null,2)+'\n');
