// Executes the pinned collector and emits bounded excerpts; the collector retains complete raw data in identity evidence.
import fs from 'node:fs';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {observe} from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';
import {evaluateDeclared} from '../../../../src/lib/json-schema.js';
import {evaluationProfile} from '../../../../src/policy/authoring-evaluation.js';
import {workbenchPolicy} from '../../../../src/policy/workbench.js';
const agentId='frontier-avgo-run-investigation-20261116';
const mission=JSON.parse(fs.readFileSync(`flight-work/${agentId}/work/plan/mission.json`,'utf8'));
const composed=JSON.parse(spawnSync(process.execPath,['scripts/flight/compose.mjs',`flight-work/${agentId}/work/plan/mission.json`],{encoding:'utf8'}).stdout);
const read=await observe('read-flight-plan',{principalId:mission.principalId,agentId},{timeout:120});
if(read.output?.planDigest!==composed.execution.recordDigest||read.output.stepsJson!==composed.execution.record.stepsJson)throw Error('Recorded plan differs');
const step=composed.plan.steps[0];
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
const valid=(schema,value)=>evaluateDeclared(JSON.parse(schema),[value],{profile:evaluationProfile,timeoutMs:workbenchPolicy.authoring.evaluationMs}).results?.[0]?.valid===true;
if(`sha256:${sha(fs.readFileSync(step.action.script))}`!==step.action.scriptDigest||!valid(step.action.input.schemaText,step.input))throw Error('Pinned script/input differs');
console.log(JSON.stringify({executing:true,planReadRun:read.runId,planDigest:read.output.planDigest}));
const ran=spawnSync(process.execPath,[step.action.script,JSON.stringify(step.input)],{encoding:'utf8',maxBuffer:32*1024*1024,windowsHide:true});
if(ran.status!==0){console.log(JSON.stringify({failed:true,status:ran.status,stdout:ran.stdout,stderr:ran.stderr}));process.exit(1);}
const data=JSON.parse(ran.stdout);
const short=(value,limit=1600)=>JSON.parse(JSON.stringify(value,(_k,v)=>typeof v==='string'&&v.length>limit?`${v.slice(0,limit)} [${v.length} characters total]`:v));
console.log(JSON.stringify({ok:data.ok,evidence:data.evidence,run:data.run,output:short(data.output,6000),catalogue:data.catalogue,eventsMeta:short(data.eventsMeta),eventIndex:data.events.map(e=>({cursor:e.cursor,kind:e.kind,payloadKeys:Object.keys(e.payload??{}),capabilityId:e.payload?.capabilityId,semanticAddress:e.payload?.semanticAddress,disposition:e.payload?.disposition})),relevantEvents:short(data.events.filter(e=>/failed|finance15|financial-report|objective-outcome|run.exited|delivery|artifact/i.test(JSON.stringify(e)))),declarations:short(data.declarations)}));
