import test from 'node:test'
import assert from 'node:assert/strict'
import {resolve} from './resolution.mjs'
// Second domain. These are synthetic contract examples, not estate evidence.
const types={namespace:'inventory',scope:'store',invocation:'reserve',input:'stock-request.v1',product:'reservation.v1',policy:'stock-policy.v2'}
const rule={...types,id:'inventory.stock.reserve',requiredEffects:['stock-hold'],allowedEffects:['stock-hold'],expect:{available:'one-hold',empty:'unchanged'}}
const other={...rule,id:'inventory.order.reserve'}
const facts={...types,revision:'test-2',evidenceRevision:'test-2',effectInventoryComplete:true,effects:['stock-hold'],observations:{available:'one-hold',empty:'unchanged'}}
const cases=[
 ['Unique complete match is only a proposal',{},[rule],'PROPOSED'],
 ['No contract',{},[],'NO_PROFILE'],
 ['Missing negative case',{observations:{available:'one-hold'}},[rule],'INCOMPLETE'],
 ['An incompletely observed competitor prevents a unique match',{},[rule,{...other,expect:{...other.expect,partial:'unchanged'}}],'INCOMPLETE'],
 ['A competing obligation creates ambiguity',{},[rule,other],'AMBIGUOUS'],
 ['Undeclared financial effect blocks the match',{effects:['stock-hold','charge']},[rule],'NO_MATCH'],
 ['Unknown effects leave no claim',{effectInventoryComplete:false},[rule],'INCOMPLETE'],
 ['Different product',{product:'reservation.v2'},[rule],'NO_MATCH'],
 ['Different policy',{policy:'stock-policy.v3'},[rule],'NO_MATCH'],
 ['Changed evidence revision',{revision:'test-3'},[rule],'STALE'],
 ['Accepted identity is preserved',{acceptedId:rule.id},[rule,other],'RETAINED'],
 ['No fallback from a contradicted accepted identity',{acceptedId:rule.id},[other],'CONFLICT'],
 ['Duplicate IDs are invalid',{},[rule,rule],'INVALID_RULESET'],
 ['Names, helper counts and presentation have no semantic weight',{caption:'new',port:'process',color:'new',helpers:224},[rule],'PROPOSED']
]
for(const [name,delta,rules,want] of cases)test(name,()=>{
 const input={...facts,...delta}, actual=resolve(input,rules)
 assert.equal(actual.status,want);assert.deepEqual(actual,resolve(input,[...rules].reverse()))
})
