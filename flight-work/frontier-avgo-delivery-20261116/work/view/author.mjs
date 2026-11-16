import fs from 'node:fs/promises';
import {validate} from '../../../../src/generated/validators/workbench-outcome-view.js';
import {validateViewBounds} from '../../../../src/lib/outcome-view.js';
import {workbenchPolicy} from '../../../../src/policy/workbench.js';

const at = new URL('./', import.meta.url);
const optional = (pointer, as = 'text', absence = 'Not supplied') => ({pointer, as, optional:true, absence});
const fact = (label, pointer, as = 'text') => ({label, value:optional(pointer,as)});
const retained = (pointer, reason) => ({pointer,reason});

const report = {
  contractId:'executive-financial-report.v1', name:'Executive financial report', revision:1, state:'draft',
  outcomeStatus:{pointer:'/status',map:'reportStatuses'},
  blocks:[
    {primitive:'headline',kicker:'Executive financial report',title:optional('/companyName'),subtitle:optional('/ticker')},
    {primitive:'callout',when:{pointer:'/trial',equals:true},tone:'caution',text:'Trial report. This result was generated in trial mode.'},
    {primitive:'callout',when:{pointer:'/status',equals:'NOT_RETAINED'},tone:'negative',text:'This report was not retained. Review the recorded delivery and retention details below.'},
    {primitive:'callout',when:{pointer:'/status',equals:'PARTIAL'},tone:'caution',text:'This report is partial. Read its qualifications and validation details before using it.'},
    {primitive:'callout',when:{pointer:'/analysisStatus',equals:'REFUSED'},tone:'caution',text:'The analysis step refused this company. Read the report\u2019s caveats before relying on the score.'},
    {primitive:'facts',label:'Qualifications',rows:[fact('Analysis','/analysisStatus'),fact('Validation','/validationStatus')]},
    {primitive:'score',label:'FPA score',value:{...optional('/fpaScore','decimal'),places:2},grade:optional('/fpaGrade')},
    {primitive:'markdown',label:'Report',value:optional('/delivery/content','text','No inline delivery text was supplied.')},
    {primitive:'facts',label:'Report details',rows:[
      fact('Retention','/retentionDisposition'),fact('Delivery','/deliveryDisposition'),
      fact('Generated','/generatedAt','date-time'),fact('File','/report/name'),fact('Media type','/report/mediaType'),fact('Size','/report/byteLength','bytes'),fact('Digest','/report/contentDigest','digest')
    ]}
  ],
  omitted:[
    retained('/report/artifactId','The retained artifact identity remains in Data beside its displayed digest.'),
    retained('/report/ownerPrincipalId','Ownership metadata remains in Data.'),
    retained('/report/action','Artifact retention mechanics remain in Data.'),
    retained('/delivery','The delivery receipt remains in Data; its report text is displayed above.'),
    retained('/markdown','Undelivered report text remains in Data when no inline delivery body was supplied.'),
    retained('/workspaceId','Workspace delivery metadata remains in Data.'),retained('/workspacePath','Workspace delivery metadata remains in Data.'),retained('/workspaceFile','The complete workspace receipt remains in Data.'),
    retained('/validation','The complete validation record remains in Data; its status is displayed above.'),
    retained('/rulesDigest','The rules digest remains in Data for audit.'),retained('/modelTestimony','The complete model testimony remains in Data for audit.'),retained('/startedAt','Execution start time remains in Data; the report generation time is displayed above.')
  ],
  maps:{reportStatuses:{GENERATED:{label:'Generated',tone:'positive'},PARTIAL:{label:'Partial',tone:'caution'},NOT_RETAINED:{label:'Not retained',tone:'negative'}}}
};

const fixture = JSON.parse(await fs.readFile(new URL('../../../../test/fixtures/record-views/objective-pursuit.v1.json',import.meta.url),'utf8'));
const pursuit = {
  contractId:'objective-pursuit.v1',name:'Objective outcome',revision:1,state:'draft',
  outcomeStatus:{pointer:'/objectiveFulfillment',map:'fulfillment'},
  blocks:[
    {primitive:'headline',kicker:'Objective outcome',title:optional('/objective','text','Objective outcome')},
    {primitive:'status',items:[
      {label:'Fulfillment',value:{pointer:'/objectiveFulfillment',as:'code',map:'fulfillment'}},
      {label:'Pursuit',value:{pointer:'/pursuitDisposition',as:'code',map:'pursuit'}},
      {label:'Disposition',value:{pointer:'/disposition',as:'code',map:'dispositions'}}
    ]},
    {primitive:'nested',label:'Returned outcome',pointer:'/invocationResult/result',optional:true,absence:'No capability outcome was returned.'},
    {primitive:'markdown',label:'Objective reason',value:optional('/reason','text','No separate reason was supplied.')},
    {primitive:'markdown',label:'Response',value:optional('/reply','text','No response text was supplied.')},
    {primitive:'nested',label:'Continuation',pointer:'/continuation',optional:true,absence:'No continuation was retained.'}
  ],
  omitted:[
    ...['conversationId','principalId','status','summaryStatus','summaryDisposition','summary','capabilityId','invocationDisposition','childDisposition','childStatus','turnCount','callsFailed','callsDeviated','calls','turns','lastCall','remembered','retention'].map(key=>retained('/'+key,'Execution and audit detail remains in Data and the run inspection tabs.')),
    retained('/verification','Objective verification evidence remains in Data; its fulfillment is displayed above.'),
    retained('/invocationResult','Invocation metadata remains in Data; its returned outcome is displayed above.')
  ],
  maps:{fulfillment:{...fixture.maps.fulfillment,UNVERIFIED:{label:'Unverified',tone:'caution'},NOT_ESTABLISHED:{label:'Not established',tone:'caution'}},pursuit:fixture.maps.pursuit,dispositions:{...fixture.maps.dispositions,CALL_FAILED:{label:'Call failed',tone:'negative'},CALL_DEVIATED:{label:'Call deviated',tone:'caution'}}}
};

for(const view of [report,pursuit]) {
  if(!validate(view)) throw Error(JSON.stringify(validate.errors));
  const issues=validateViewBounds(view,workbenchPolicy.outcomes);
  if(issues.length) throw Error(JSON.stringify(issues));
  await fs.writeFile(new URL(`${view.contractId}.json`,at),JSON.stringify(view,null,2)+'\n');
  console.log(JSON.stringify({contractId:view.contractId,schemaValid:true,withinPolicyBounds:true,blocks:view.blocks.length}));
}
