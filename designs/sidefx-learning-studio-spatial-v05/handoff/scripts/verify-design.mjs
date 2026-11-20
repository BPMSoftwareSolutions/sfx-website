#!/usr/bin/env node
// Standalone, no network, no dependencies. This checks design *structure*, not competency or production proof.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = name => JSON.parse(fs.readFileSync(path.join(root,name),'utf8'));
const assert = (p,m) => { if(!p) throw new Error(m); };
const principal=read('principal-path.json'), cases=read('incident-cases.json'), course=read('course-outline.json'), facts=read('screen-facts.json');
const axisIds=new Set(principal.competencies.map(x=>x.id));
assert(principal.designStatus==='DRAFT_NOT_ADMITTED','Principal path must remain draft');
assert(axisIds.size===7,'Need seven distinct principal competencies');
assert(principal.stages.length===5,'Need five stages');
assert(principal.demonstrations.length===7,'Need seven demonstrations');
const lessons=course.modules.flatMap(m=>m.lessons.map(x=>x.id));
assert(lessons.length===36 && new Set(lessons).size===36,'Spring course must have 36 unique lessons');
assert(principal.springCrosswalk.length===lessons.length,'Every Spring lesson needs a principal mapping');
for(const item of principal.springCrosswalk){
 assert(lessons.includes(item.lessonId),'Crosswalk references missing lesson '+item.lessonId);
 assert(item.principalPressure.length>29,'Shallow principal pressure '+item.lessonId);
 assert(item.competencies.length>0&&item.competencies.every(x=>axisIds.has(x)),'Unknown competency for '+item.lessonId);
 assert(item.sourceRefs.length>0,'Source reference missing for '+item.lessonId);
}
assert(cases.cases.length===4,'Expected four curated cases');
for(const c of cases.cases){assert(c.uncertainty.length>20,'Case missing uncertainty '+c.id);assert(c.requiredEvidence.length>=4,'Case missing proof '+c.id);if(c.type==='hypothetical-composite')assert(c.sources.length===0,'Hypothetical case must not pretend to be sourced incident');else assert(c.sources.length>=2,'Historical case needs sources '+c.id)}
const caseIds=new Set(cases.cases.map(x=>x.id));assert(caseIds.has('R-01')&&caseIds.has('S-01')&&caseIds.has('R-02')&&caseIds.has('M-01'),'Required cases missing');
const expected=['catalog','path','course','lesson','compare','assessment','incident','modernize','review'];
const html=fs.readFileSync(path.join(root,'workbench.html'),'utf8');
for(const screen of expected){assert(html.includes(`data-screen="${screen}"`),'Missing screen '+screen);assert(facts.screens.includes(screen),'Screen acceptance missing '+screen)}
assert(facts.facts.length>=26,'Missing acceptance facts');
for(const name of ['PRINCIPAL-PATH.md','PRINCIPAL-CAPSTONE.md','RELIABILITY-CASES.md','INTEGRATION.md','COURSE.md','DESIGN.md','index.html','studio.css','principal.css'])assert(fs.existsSync(path.join(root,name)),'Missing design artifact: '+name);
for(const script of ['studio.js','principal.js','design-data.js']){const check=spawnSync(process.execPath,['--check',path.join(root,script)],{encoding:'utf8'});assert(check.status===0,`Invalid JS: ${script}\n${check.stderr}`)}
console.log('DESIGN_ONLY_CHECKS_PASS');
console.log('Principal competencies:',axisIds.size,'progression stages:',principal.stages.length,'demonstrations:',principal.demonstrations.length);
console.log('Spring lessons crosswalked:',principal.springCrosswalk.length,'cases:',cases.cases.length,'screens:',expected.length,'acceptance facts:',facts.facts.length);
console.log('No compilation, Java tests, live SideFX estate call, production deployment, grade or credential is claimed.');
