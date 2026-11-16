import fs from 'node:fs';
import {recordSamples,RECORD_VIEWS} from './checked-source-final/test/helpers/workbench-ops-views.js';
import {inspectOutcomeView} from './checked-source-final/src/lib/outcome-view.js';
import {workbenchPolicy} from './checked-source-final/src/policy/workbench.js';
const views=new Map(RECORD_VIEWS.map(v=>[v.contractId,v]));
for(const[id,samples]of recordSamples()){
 const view=views.get(id);
 for(const[index,sample]of samples.entries()){
  const checks=inspectOutcomeView(view,[sample],{bounds:workbenchPolicy.outcomes,views:id=>views.get(id)});
  if(checks.blocking.length||checks.unaccounted.length)console.log(JSON.stringify({contractId:id,index,...checks}));
 }
}
