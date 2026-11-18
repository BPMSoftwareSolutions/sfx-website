import fs from 'node:fs';
const base='https://www.sidefx.io/contracts/';
const local=n=>({$ref:`#/$defs/${n}`});
const orch=n=>({$ref:`${base}workbench/compose/orchestration-defs/v1.json#/$defs/${n}`});
const comp=n=>({$ref:`${base}workbench/compose-defs/v1.json#/$defs/${n}`});
const common=n=>({$ref:`${base}workbench/defs/v2.json#/$defs/${n}`});
const string=(maxLength=4000)=>({type:'string',minLength:1,maxLength});
const object=(properties,required=Object.keys(properties),extra=false)=>({type:'object',additionalProperties:extra,required,properties});
const array=(items,maxItems=20000)=>({type:'array',maxItems,items});
const cursors=array(orch('cursor'));
const nullable=s=>({anyOf:[{type:'null'},s]});
const defs={
  source:object({runId:common('runId'),eventsDigest:comp('digest'),readAt:common('timestamp'),readBy:common('principalId')}),
  port:object({portId:string(500),contractId:string(400),variants:array(string(200))},['portId'],true),
  cell:object({cellId:string(400),kind:string(64),authorityId:string(400),parentCellId:nullable(string(400)),ports:{type:'object',additionalProperties:local('port')}},['cellId'],true),
  end:object({cellId:string(400),portId:string(500)},['cellId'],true),
  edge:object({edgeId:string(500),kind:string(64),from:local('end'),to:local('end'),selectsVariant:string(200),groupId:string(500)},['edgeId','kind','from','to'],true),
  graph:object({digest:comp('digest'),cells:array(local('cell')),edges:array(local('edge'))}),
  returned:object({disposition:string(100),outcomeVariant:string(200),outcomeContractId:string(400),cursor:orch('cursor'),at:orch('instant')},['disposition','cursor','at']),
  operation:object({cellId:string(400),operationId:orch('operationId'),scenario:string(400),port:{type:'string',maxLength:400},role:orch('role'),calls:cursors}),
  execution:object({key:orch('executionKey'),capabilityId:comp('capabilityId'),namespaceId:comp('namespaceId'),scenarioId:string(400),rootExecutionId:string(),call:nullable(orch('cursor')),graph:{const:true},graphDigest:comp('digest'),operations:array(local('operation')),calls:cursors,returned:local('returned')},['key','capabilityId','rootExecutionId','call','graph','graphDigest','operations','calls']),
  call:object({cursor:orch('cursor'),at:orch('instant'),capabilityId:comp('capabilityId'),namespaceId:comp('namespaceId'),scenarioId:string(400),rootExecutionId:string(),parentRootExecutionId:string(),invokingCellId:string(400),invokingCellExecutionId:string(),operationId:orch('operationId'),parent:nullable(orch('cursor')),depth:{type:'integer',minimum:1,maximum:20000},children:cursors,returned:local('returned')},['cursor','at','capabilityId','rootExecutionId','parentRootExecutionId','invokingCellId','invokingCellExecutionId','operationId','parent','depth','children']),
  run:object({root:local('execution'),calls:{...array(local('call')),'x-uniqueBy':'cursor'},executions:{...array(local('execution')),minItems:1,'x-uniqueBy':'key'},startedAt:nullable(orch('instant')),endedAt:nullable(orch('instant'))}),
  flow:object({cursor:orch('cursor'),sourceCellExecutionId:string(),edgeId:string(500),destinationCellId:string(400),logicalOrder:{type:'integer',minimum:0,maximum:9007199254740991},admissionDisposition:string(100),iterationId:string()},['cursor','sourceCellExecutionId','edgeId','destinationCellId'])
};
defs.run.properties.root={allOf:[local('execution'),{type:'object',properties:{key:{const:'root'},call:{type:'null'}}}]};
const schema={
  $schema:'https://json-schema.org/draft/2020-12/schema',$id:`${base}workbench/compose/run-capture/v1.json`,
  title:'Whole-run composition capture',
  description:'The source run from its root: every invocation occurrence in cursor order, its hierarchy and invoking execution, shared graph definitions with their exact cells and port edges, and observed edge-execution flow. Reader identity and time are provenance. No field-level input mapping is inferred from port adjacency or observed payload values.',
  $comment:'Stored and versioned through the existing composition candidate and composition-revision boundaries. Graph cells/edges preserve declaration extensions; strict fields type what the consumer uses. Referential integrity is checked by captureRun before storage. This evidence form cannot be promoted as a clone of the root source declaration.',
  ...object({source:local('source'),run:local('run'),graphs:{...array(local('graph')),minItems:1,'x-uniqueBy':'digest'},flow:{...array(local('flow')),'x-uniqueBy':'cursor'},bindingState:{enum:['flow-only','unavailable']}}),
  allOf:[{if:{type:'object',required:['bindingState'],properties:{bindingState:{const:'flow-only'}}},then:{type:'object',properties:{flow:{type:'array',minItems:1}}},else:{type:'object',properties:{flow:{type:'array',maxItems:0}}}}],
  $defs:defs
};
fs.writeFileSync('contracts/workbench/compose/run-capture.schema.json',JSON.stringify(schema,null,2)+'\n');
const path='contracts/workbench/compose/orchestration-defs.schema.json';
const o=JSON.parse(fs.readFileSync(path));
o.$defs.candidate.properties.runCapture={$ref:schema.$id};
o.$defs.candidate.allOf=[{not:{required:['runCapture','source']}},{not:{required:['runCapture','scenario']}}];
o.$defs.deriveSheet.properties.call={anyOf:[{const:'root'},local('cursor')]};
o.$defs.deriveSheet.properties.refusal.enum.push('incomplete-evidence');
o.$defs.deriveSheet.properties.counts.properties.executions=local('count');
o.$defs.orchestration.properties.work={anyOf:[{const:'root'},local('cursor')],$comment:'The run-level action begins at the root. Numeric call selection remains available from individual cards.'};
o.$defs.deriveSheet.$comment='Derive from the entire run root, or a selected numeric call. A root capture preserves distinct invocations and their graph and observed flow; numeric call derivation retains its original single-segment form. Missing or disconnected evidence is refused explicitly.';
o.$defs.candidate.$comment='A composition candidate may carry a single source/scenario or an entire run capture. These forms cannot coexist: whole-run evidence is never silently promoted by cloning the source root declaration.';
fs.writeFileSync(path,JSON.stringify(o,null,2)+'\n');
