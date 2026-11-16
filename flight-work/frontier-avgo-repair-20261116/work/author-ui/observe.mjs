// Focused use of the existing workbench HTTP observation driver and registered schemas, not a new test suite.
import test from 'node:test';
import {observeWorkbenchAdmin} from '../../../../test/helpers/workbench-admin.js';
import {contractId,assertContract} from '../../../../test/helpers/contracts.js';
test('existing workbench observations for the repaired outcome boundary',async t=>{
 let count=0;const continuity=[];
 await observeWorkbenchAdmin({t,add(file,label,value){assertContract(contractId(file),value,label);count++;if(file==='observed/consumer-outcome-continuity.schema.json')continuity.push(value);}});
 console.log(JSON.stringify({observations:count,continuityCases:continuity.length,parentStatusCases:continuity.reduce((n,c)=>n+c.parentStatus.length,0),statusMeaningCases:continuity.reduce((n,c)=>n+c.statusMeanings.length,0)}));
});
