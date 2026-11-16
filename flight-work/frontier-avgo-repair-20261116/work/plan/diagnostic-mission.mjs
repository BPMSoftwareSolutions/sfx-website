import fs from 'node:fs';
import crypto from 'node:crypto';
import {selectedFinanceAuthorityRequest} from '../finance/diagnostic-requests.mjs';
const base=JSON.parse(fs.readFileSync(new URL('read-mission.json',import.meta.url),'utf8'));
const agentId='frontier-avgo-repair-diagnostic-20261116';
const dir='flight-work/frontier-avgo-repair-20261116/work/source';
const script='flight-work/frontier-avgo-repair-20261116/work/inspect/diagnose.mjs';
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
const snap=(id,schema)=>{const schemaText=JSON.stringify(schema);return {id,revision:'1',schemaText,digest:`sha256:${sha(schemaText)}`};};
const reads=[
 {label:'selected-finance',capability:'sql-database-reader',input:selectedFinanceAuthorityRequest,sourceMember:'value',sourcePath:`${dir}/selected-finance.json`},
 {label:'closure-support',capability:'sql-database-reader',input:{dataSource:'sfx-estate-database',resultColumn:'value',statement:"SELECT (SELECT v.name,OBJECT_DEFINITION(OBJECT_ID(v.name)) AS definition FROM (VALUES(N'analysis.objective_tool_selection_v1'),(N'analysis.objective_contract_entry_v1'),(N'analysis.objective_outcome_contract_v1'))v(name) FOR JSON PATH, INCLUDE_NULL_VALUES) AS value;"},sourceMember:'value',sourcePath:`${dir}/closure-support.json`},
 {label:'fulfillment-verifier',capability:'read-declared-capability-document',input:{capabilityId:'verify-objective-fulfillment',namespaceId:'sidefx:capabilities'},sourceMember:'document',sourcePath:`${dir}/verify-objective-fulfillment.authority.json`}
];
const diagnostic={capability:'fetch-finance15-module',input:{ticker:'AVGO',module:'financial-data'}};
const request={type:'object',required:['capability','input'],properties:{capability:{type:'string'},input:{type:'object'}}};
const inputSchema={type:'object',additionalProperties:false,required:['reads','diagnostic'],properties:{reads:{type:'array',items:request},diagnostic:request}};
const outputSchema={type:'object',additionalProperties:false,required:['ok','reads','diagnostic'],properties:{ok:{type:'boolean'},reads:{type:'array'},diagnostic:{type:['object','null']}}};
const action={script,scriptDigest:`sha256:${sha(fs.readFileSync(script))}`,cwd:'C:/lab/repos/sfx-website',input:snap('repair-diagnostic-input.v1',inputSchema),output:snap('repair-diagnostic-output.v1',outputSchema)};
const mission={...base,agentId,promiseId:'avgo-repair-diagnostic-20261116',objective:'Read current selected finance binding and the exact closure support/verifier sources, then capture one small pre-repair finance execution to establish the underlying exchange failure. No report generation or repair mutation.',inputs:{ownerRequest:base.inputs.ownerRequest,parentFlight:'frontier-avgo-repair-20261116',rationale:'The original trace lost outcome payloads after cursor443. A bounded standalone finance diagnostic captures actual success/failure and preserves its error. This is one planned diagnostic, never an automatic retry.'},obligations:[{obligationId:'diagnostic-captured',statement:'The selected source reads return and one actual finance attempt has retained evidence establishing either success or failure; failure remains a diagnostic fact, not provider success.'}],steps:[{stepId:'diagnose',purpose:'Read current bindings and verification owners, then make one planned finance diagnostic and inspect its retained failure or returned result.',dependsOn:[],executor:'frontier',action,input:{reads,diagnostic},acceptance:{path:'$.ok',equals:true},establishes:['diagnostic-captured']}],constraints:['Only these three source reads and one standalone financial-data diagnostic, plus its existing run-evidence GET read.','No report generation, repair mutation, automatic retry, fallback, push or deployment.','Preserve vault credential custody; never print credential payloads.','Candidates continue in the parent flight; mutations require their exact recorded successor.']};
fs.writeFileSync(new URL('diagnostic-mission.json',import.meta.url),JSON.stringify(mission,null,2)+'\n');console.log(JSON.stringify({agentId,scriptDigest:action.scriptDigest}));
