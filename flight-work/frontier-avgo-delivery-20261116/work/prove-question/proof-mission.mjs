// Local composition only; reuse the original proof's complete source inventory and checks.
// Fill install/readback with actual accepted {runId,path,outputDigest,accepted:true} evidence.
// install.sourceDigest and readback.candidateDigest must equal helperSourceDigest.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const dir='flight-work/frontier-avgo-delivery-20261116/work/prove-question/';
const configPath=process.argv[2]??dir+'proof-input.json';
const sha=value=>'sha256:'+crypto.createHash('sha256').update(value).digest('hex');
const config=JSON.parse(fs.readFileSync(configPath,'utf8'));
assert.equal(sha(fs.readFileSync(config.baseMissionPath)),config.baseMissionDigest);
const base=JSON.parse(fs.readFileSync(config.baseMissionPath,'utf8'));
const priorInput=base.steps[0].input,repair=config.acceptanceQuestionRepair;
assert.equal(priorInput.expectedControllerRevision,'sha256:be54af1b400355976b719416b5504eaebe44bf48b4e14e47985595bb87db4e74');
assert.equal(sha(fs.readFileSync(repair.policyPath)),repair.policyDigest);
assert.equal(sha(fs.readFileSync(repair.helperSourcePath)),repair.helperSourceDigest);
for(const pin of priorInput.pins)assert.equal(sha(fs.readFileSync(pin.path)),pin.digest);
const validRef=ref=>Boolean(ref?.accepted===true
 && typeof ref.runId==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(ref.runId)
 && typeof ref.path==='string'&&/^sha256:[a-f0-9]{64}$/.test(ref.outputDigest)
 && sha(fs.readFileSync(ref.path))===ref.outputDigest);
const ready=base.inputs.readyToOpen===true&&validRef(repair.install)&&validRef(repair.readback)
 &&repair.install.sourceDigest===repair.helperSourceDigest&&repair.readback.candidateDigest===repair.helperSourceDigest;
const extraPaths=[configPath,config.baseMissionPath,repair.policyPath,repair.helperSourcePath,
 ...[repair.install,repair.readback].filter(ref=>ref?.path).map(ref=>ref.path)];
const extraPins=[...new Set(extraPaths)].map(path=>({path,digest:sha(fs.readFileSync(path))}));
const input={...priorInput,caseId:'avgo-delivery-question',proofAgentId:config.proofAgentId,
 acceptancePolicyPath:repair.policyPath,acceptanceQuestionRepair:repair,
 pins:[...priorInput.pins,...extraPins],
 prerequisiteRepairEvidence:[...priorInput.prerequisiteRepairEvidence,
  ...[repair.install,repair.readback].filter(Boolean)]};
const snap=(id,schema)=>{const schemaText=JSON.stringify(schema);return{id,revision:'1',schemaText,digest:sha(schemaText)};};
const inputSchema={type:'object',additionalProperties:false,required:Object.keys(input),
 properties:Object.fromEntries(Object.entries(input).map(([key,value])=>[key,{const:value}]))};
const outputSchema=JSON.parse(base.steps[0].action.output.schemaText);
outputSchema.properties.caseId.const=input.caseId;
const script=dir+'fly-proof.mjs';
const mission={...base,agentId:config.proofAgentId,promiseId:config.promiseId,
 objective:'Verify one natural AVGO objective after the narrowly qualified acceptance-question correction: preserve every existing finance, artifact, semantic closure and published-UI proof requirement.',
 inputs:{...base.inputs,readyToOpen:ready,
  previousProof:'The previous natural AVGO proof did not close: JEV returned ESTABLISHED below the unchanged 0.9 confidence threshold. The installed be54 controller exercised its structured bridge at turn 4. This successor changes only the acceptance question policy used by the same proof.',
  acceptanceQuestionRepair:repair,prerequisiteRepairEvidence:input.prerequisiteRepairEvidence,
  reusedProofMission:{path:config.baseMissionPath,digest:config.baseMissionDigest},additionalSourcePins:extraPins,
  diagnosticOutput:'Caught action failures return ok:false at process exit 0 so the existing execution wrapper retains the JSON. Flight acceptance remains $.ok === true; every proof check remains intact.'},
 steps:[{...base.steps[0],action:{...base.steps[0].action,script,scriptDigest:sha(fs.readFileSync(script)),
  input:snap('avgo-delivery-question-proof-input.v1',inputSchema),output:snap('avgo-delivery-question-proof-output.v1',outputSchema)},input}],
 constraints:[...base.constraints,
  'The candidate policy path and digest are exact; Choice, confidence threshold and all deterministic gates remain unchanged.',
  'Do not open until the new exact helper candidate has a successful install and readback, supplied as required actual run/path/digest evidence; placeholders cannot authorize proof admission.',
  'Use the existing be54 controller and exact published revision 2 views. No forced ATOMIC entry, extra report, retry, deployment or acceptance weakening.',
  'The action diagnostic exit-code change preserves ok:false and the unchanged acceptance predicate; it does not make a failed proof successful.']};
fs.writeFileSync(dir+'proof-mission.json',JSON.stringify(mission,null,2)+'\n');
console.log(JSON.stringify({readyToOpen:ready,agentId:mission.agentId,scriptDigest:mission.steps[0].action.scriptDigest,
 acceptancePolicyPath:input.acceptancePolicyPath,policyDigest:repair.policyDigest,
 sourcePinsReused:input.sourcePinsPath,newSourcePins:extraPins.length,steps:mission.steps.length}));
