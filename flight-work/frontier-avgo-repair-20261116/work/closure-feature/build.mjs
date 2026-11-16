import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const d='flight-work/frontier-avgo-repair-20261116/work/',out=d+'closure-feature/';
const sha=v=>'sha256:'+crypto.createHash('sha256').update(v).digest('hex');
const write=(name,value)=>fs.writeFileSync(out+name,typeof value==='string'?value:JSON.stringify(value,null,2)+'\n');
const sourcePath='flight-work/frontier-avgo-delivery-20261116/work/inspect/verifier-feature.json';
const sourceText=fs.readFileSync(sourcePath,'utf8');
assert.equal(sha(sourceText),'sha256:0cf12609b723c6971a73cfc3ee5257275aae63be98ae875b7f952da217d6be77');
const captured=JSON.parse(sourceText),originalFeatureDigest='sha256:7d21b2780b785cd5447792dce1978934e09e48f4db33897e7ae253ea5a6260e8';
assert.equal(captured.contentDigest,originalFeatureDigest);
assert.equal(captured.computedDigest,originalFeatureDigest);
assert.equal(sha(captured.featureText),originalFeatureDigest);
const originalDocumentPath=d+'closure-v2/verify-objective-fulfillment.candidate.authority.json';
const originalDocumentText=fs.readFileSync(originalDocumentPath,'utf8');
assert.equal(sha(originalDocumentText),'sha256:b6dd7b70f4cb2bc3ff3174fb35c08bcef84936bfedbbc7cf8f48be590ca4d7d0');
const originalDocument=JSON.parse(originalDocumentText);
assert.equal(originalDocument.feature.digest,originalFeatureDigest);
const replacements=[
 {scenarioId:'verify-objective-fulfillment',tag:'input-contract',before:'verify-objective-fulfillment-request.v1',after:'verify-objective-fulfillment-request.v2',occurrences:3},
 {scenarioId:'verify-objective-fulfillment',tag:'outcome-contract',before:'objective-verification-review.v1',after:'objective-verification-review.v2',occurrences:3},
 {scenarioId:'verify-objective-fulfillment-infer',tag:'input-contract',before:'objective-verification-review.v1',after:'objective-verification-review.v2',occurrences:1},
 {scenarioId:'verify-objective-fulfillment-hold',tag:'input-contract',before:'objective-verification-review.v1',after:'objective-verification-review.v2',occurrences:3}
];
const counts=new Map(replacements.map(r=>[r,0]));
let scenarioId=null;
const featureText=captured.featureText.split('\n').map(line=>{
 const scenario=line.match(/^  @scenario:([^\r]+)\r?$/);if(scenario)scenarioId=scenario[1];
 const match=replacements.find(r=>r.scenarioId===scenarioId&&line===`  @${r.tag}:${r.before}`);
 if(!match)return line;
 counts.set(match,counts.get(match)+1);
 return `  @${match.tag}:${match.after}`;
}).join('\n');
for(const r of replacements){
 assert.equal(counts.get(r),r.occurrences);
 const scenario=originalDocument.scenarios.find(s=>s.scenarioId===r.scenarioId);
 assert.equal(scenario[r.tag==='input-contract'?'inputContract':'outcomeContract'],r.after);
}
assert.equal(featureText.split('\n').length,captured.featureText.split('\n').length);
const changedLines=featureText.split('\n').flatMap((line,i)=>line===captured.featureText.split('\n')[i]?[]:[{line:i+1,before:captured.featureText.split('\n')[i],after:line}]);
assert.equal(changedLines.length,10);
const featureDigest=sha(featureText),documentText=originalDocumentText.replace(originalFeatureDigest,featureDigest),document=JSON.parse(documentText);
const restored=structuredClone(document);restored.feature.digest=originalFeatureDigest;assert.deepEqual(restored,originalDocument);
assert.equal(documentText.replace(featureDigest,originalFeatureDigest),originalDocumentText);
const documentDigest=sha(documentText);
const originalHandoffPath=d+'closure-install/verifier-document-install.sql',originalHandoff=fs.readFileSync(originalHandoffPath,'utf8');
assert.equal(sha(originalHandoff),'sha256:d09d0c64deae6bd81cf9ab981c43d9bba5a72ea8fc6a1a5e1718310ad9eee477');
const handoff=originalHandoff.replace(sha(originalDocumentText),documentDigest);
assert.equal(handoff.replace(documentDigest,sha(originalDocumentText)),originalHandoff);
assert.notEqual(handoff,originalHandoff);
const sourceDigest=sha(handoff),base=JSON.parse(fs.readFileSync(d+'closure-install/requests.json','utf8'));
const retain=(kind,text)=>{const r=structuredClone(base.retainDocument);Object.assign(r.input.payload,{artifactKind:kind,text});return r;};
const install=mode=>{const r=structuredClone(base.handoffPreflight);Object.assign(r.input.payload,{sourceDigest,mode,note:'AVGO closure repair: align four retained feature contract bindings with the v2 verifier authority; preserve all cases, assertions, operation metadata and the existing feature conformance gate.'});return r;};
const requests={retainFeature:retain('capability-feature:verify-objective-fulfillment',featureText),retainDocument:retain('capability-authority:verify-objective-fulfillment',documentText),retainHandoff:retain('engineering-source:verify-objective-fulfillment-document-install',handoff),handoffPreflight:install('preflight'),handoffCommit:install('commit'),readVerifier:base.readVerifier};
write('verify-objective-fulfillment.feature',featureText);
write('verify-objective-fulfillment.candidate.authority.json',documentText);
write('verifier-document-install.sql',handoff);
write('requests.json',requests);
write('handoff-provenance.json',{contractId:'closure-document-handoff-provenance.v1',sourceReadRunId:'2a29f094-5cae-b108-910c-07dbd6a9c3fc',sourcePath,sourceDigest:sha(sourceText),originalFeatureDigest,featurePath:out+'verify-objective-fulfillment.feature',featureDigest,changedBindings:replacements,changedLines,documentPath:out+'verify-objective-fulfillment.candidate.authority.json',documentDigest,originalDocumentPath,originalDocumentDigest:sha(originalDocumentText),handoffPath:out+'verifier-document-install.sql',handoffDigest:sourceDigest,handoffCharacters:handoff.length,originalHandoffPath,originalHandoffDigest:sha(originalHandoff),existingOwners:['analysis.engineering_change_apply','model.declare_capability_document','model.apply_capability_from_dsl'],admissionSource:d+'source/closure-v6-install-authority.json',mcpTooling:true,compiledDslInstalled:false,sourceProjection:'Only ten repeated contract version tags for four scenario bindings change in the retained feature. Every case body is unchanged. The full authority changes only its feature digest. The exact previously prepared document handoff changes only its pinned document digest; feature-conformance rejection remains intact.'});
console.log(JSON.stringify({featureDigest,documentDigest,sourceDigest,changedBindings:replacements.length,changedLines:changedLines.length,requests:Object.keys(requests)}));
