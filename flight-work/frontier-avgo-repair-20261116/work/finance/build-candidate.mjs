// Source-only candidate authoring. This file performs no estate invocation or provider request.
import fs from 'node:fs';
import crypto from 'node:crypto';
import {canonicalJson} from '../../../../src/lib/composition.js';
const dir=new URL('./',import.meta.url);
const source=new URL('../source/',import.meta.url);
const read=name=>JSON.parse(fs.readFileSync(new URL(name,source),'utf8'));
const sha=value=>`sha256:${crypto.createHash('sha256').update(value).digest('hex')}`;
const original=read('fetch-finance15-module.authority.json');
const selected=read('selected-finance.json');
const selectedPorts=new Map(selected.filter(r=>r.objectKind==='PORT').map(r=>[r.declaredId,JSON.parse(r.definitionJson).semantics]));
const candidate=structuredClone(original);
const scenario=candidate.scenarios[0];
// Reconcile the canonical document with the exact currently selected active ports, never with stale installed bindings.
scenario.portBindings=scenario.operations.map(op=>structuredClone(selectedPorts.get(op.portId)));
if(scenario.portBindings.some(p=>!p))throw Error('An active port has no selected source');
const get=id=>scenario.portBindings.find(p=>p.portId===`fetch-finance15-module-${id}`);
const literal=value=>({op:'literal',value});
const path=value=>({op:'path',from:'input',path:value});
const object=fields=>({op:'object',fields});
const previousPrepare=get('prepare-request');
const legacyFields=previousPrepare.configuration.expression.fields;
const requestUrl=structuredClone(legacyFields.requestUrl);
// The called capability's existing input contract owns this shape. Only references enter the envelope.
previousPrepare.configuration.expression=object({
  executionTarget:literal('http-exchange'),
  executionNamespace:literal('sidefx:capabilities'),
  executionScenario:literal('http-exchange'),
  inputType:literal('json'),
  dispatchRequest:object({
    method:structuredClone(legacyFields.method),
    url:requestUrl,
    credentialReference:path('credentialReference'),
    credentialHeader:literal('X-RapidAPI-Key'),
    safeHeaderName:literal('x-rapidapi-host'),
    safeHeaderValue:literal(legacyFields.safeHeaders.value['x-rapidapi-host']),
    context:object({
      invocationIdentity:path('invocationIdentity'),
      requestingCapabilityId:path('requestingCapabilityId'),
      endpointAuthorityDigest:path('endpointAuthorityDigest'),
      effectScope:path('effectScope'),
      effectLineage:path('effectLineage')
    })
  })
});
const exchange=get('exchange');
exchange.platformCapabilityId='generic-capability-invocation.v1';
exchange.configuration.providerId='ScenarioKernel.NodePlatform';
// Other dispatch settings and the selected result.* projection are preserved byte-semantically.
scenario.given='the estate-native http-exchange capability and the RAPID_API_KEY vault credential are configured';
scenario.when='the named HTTP capability receives the module request and performs its vault-held credential exchange';
const contracts=new Map(candidate.contracts.map(c=>[c.id,c.schema]));
const dsl=[
  `capability ${candidate.capabilityId}`,
  `intent: ${candidate.meaning.intent}`,
  `outcome: ${candidate.meaning.outcome}`,
  ...candidate.inquiries.map(i=>`inquiry: ${i}`),
  `input contract ${scenario.inputContract} ${JSON.stringify(contracts.get(scenario.inputContract))}`,
  `output contract ${scenario.outcomeContract} ${JSON.stringify(contracts.get(scenario.outcomeContract))}`,
  'cli display outcome as json',
  `scenario ${scenario.scenarioId} root terminal`,
  `given: ${scenario.given}`,
  `when: ${scenario.when}`,
  `then: ${scenario.then}`,
  ...scenario.operations.map(o=>`operation ${o.operationId} kind ${o.kind} port ${o.portId}`),
  ...scenario.portBindings.flatMap(p=>[`platform bind ${p.portId}`,`platform: ${p.platformCapabilityId}`,`config: ${JSON.stringify(p.configuration)}`]),
  ''
].join('\n');
const verification=kind=>({verificationCapabilityId:'read-harness-authoring-state',preflight:{input:{changeKind:kind,includeDefinitions:true},expected:{disposition:'terminated'}},route:{resolvedDisposition:'terminated'}});
const requests={
  compile:{capability:'compile-capability-dsl',input:{source:dsl}},
  // The owner of the successor plan must bind the actual current catalogue flag before admitting this candidate.
  declare:{capability:'apply-declared-change',requiresCurrentMetadata:['isMcpTooling'],input:{contractId:'declared-change.v1',changeKind:'capability-from-dsl',payload:{contractId:'capability-from-dsl-change.v1',source:dsl,...verification('capability-from-dsl')}}},
  readBack:{capability:'read-declared-capability-document',input:{capabilityId:candidate.capabilityId,namespaceId:'sidefx:capabilities'}},
  proofs:['financial-data','statistics'].map(module=>({capability:candidate.capabilityId,input:{ticker:'AVGO',module}}))
};
const selectedActive=original.scenarios[0].operations.map(o=>selectedPorts.get(o.portId));
const candidateChanges=scenario.portBindings.flatMap((p,i)=>canonicalJson(p)===canonicalJson(selectedActive[i])?[]:[{portId:p.portId,before:sha(canonicalJson(selectedActive[i])),after:sha(canonicalJson(p))}]);
const responseFacts=get('result').configuration.expression.then.fields;
const metrics={
  'financial-data':['currentPrice','targetHighPrice','targetLowPrice','targetMeanPrice','targetMedianPrice','totalCash','totalCashPerShare','totalDebt','totalRevenue','revenuePerShare','freeCashflow','operatingCashflow','returnOnAssets','returnOnEquity','revenueGrowth','earningsGrowth','grossMargins','operatingMargins','profitMargins','ebitda','ebitdaMargins'],
  statistics:['marketCap','enterpriseValue','sharesOutstanding','floatShares','trailingEps','forwardEps','bookValue','priceToBook','enterpriseToRevenue','enterpriseToEbitda','trailingPE','forwardPE','pegRatio','beta','52WeekChange','fiftyTwoWeekLow','fiftyTwoWeekHigh','heldPercentInsiders','heldPercentInstitutions']
};
const proofCases=requests.proofs.map(p=>({
  caseId:`avgo-${p.input.module}`,input:p.input,requestContract:scenario.inputContract,
  outputSchema:{type:'object',required:['status','providerId','bindingId','endpointAuthorityDigest','httpStatus','responseBodyHash','response'],properties:{status:{const:'FETCHED'},providerId:{const:responseFacts.providerId.value},bindingId:{const:responseFacts.bindingId.value},endpointAuthorityDigest:{const:responseFacts.endpointAuthorityDigest.value},httpStatus:{type:'integer',minimum:200,maximum:299},responseBodyHash:{type:'string',pattern:'^sha256:[0-9a-f]{64}$'},response:{type:'object',minProperties:1}}},
  financialMetricNames:metrics[p.input.module],
  observationSchema:{
    type:'object',required:['module','outputValid','financialValues'],
    properties:{
      module:{const:p.input.module},outputValid:{const:true},
      financialValues:{type:'array',minItems:1,items:{type:'object',required:['metric','path','value'],properties:{metric:{enum:metrics[p.input.module]},path:{type:'string'},value:{type:'number'}}}}
    }
  },
  evidence:['Direct capability run must satisfy the output schema and expose a finite value for an expected financial metric, not only HTTP metadata','Full report run must call the same admitted revision successfully with zero failed finance exchanges']
}));
const files={'candidate-authority.json':JSON.stringify(candidate,null,2)+'\n','fetch-finance15-module.dsl':dsl,'requests.json':JSON.stringify(requests,null,2)+'\n','proof-cases.json':JSON.stringify(proofCases,null,2)+'\n'};
for(const[name,text]of Object.entries(files))fs.writeFileSync(new URL(name,dir),text);
console.log(JSON.stringify({sourceDefinitionDigests:selected.filter(r=>r.objectKind==='PORT'&&scenario.operations.some(o=>o.portId===r.declaredId)).map(r=>({id:r.declaredId,digest:sha(r.definitionJson)})),candidateChanges,dslDigest:sha(dsl),candidateDigest:sha(canonicalJson(candidate)),files:Object.entries(files).map(([path,text])=>({path,digest:sha(text),bytes:Buffer.byteLength(text)})),requestDigests:Object.fromEntries(Object.entries(requests).filter(([k])=>k!=='proofs').map(([k,r])=>[k,sha(canonicalJson(r.input))]))}));
