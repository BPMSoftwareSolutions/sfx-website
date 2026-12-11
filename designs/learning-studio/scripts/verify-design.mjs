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
const expected=['catalog','path','course','lesson','predict','compare','explain','assessment','incident','modernize','review'];
// v0.2 drew the lesson's activities on fewer screens; its record keeps the screens it had.
const historical=['catalog','path','course','lesson','compare','assessment','incident','modernize','review'];
const legacy=fs.readFileSync(path.join(root,'workbench-v0.2.html'),'utf8');
const review=fs.readFileSync(path.join(root,'index.html'),'utf8');
const view=read('studio-view.json');
assert(view.screens.length===expected.length,'Unexpected number of screens in the new review');
const tabScreens=['lesson','predict','compare','explain','assessment'];
for(const screen of expected){
 if(historical.includes(screen))assert(legacy.includes(`data-screen="${screen}"`),'Missing historical screen '+screen);
 assert(facts.screens.includes(screen),'Screen acceptance missing '+screen);
 const entry=view.screens.find(item=>item.id===screen);
 assert(entry && review.includes(`href="${entry.file}"`),'Review cannot reach '+screen);
 const page=fs.readFileSync(path.join(root,entry.file),'utf8');
 assert(page.includes(`data-studio-screen="${screen}"`),'Missing rendered screen '+screen);
 for(const sheet of ['site.css','workbench.css','workbench-machinery.css'])assert(page.includes(`href="../../public/css/${sheet}"`),`Missing SideFX ${sheet} on ${screen}`);
 // The Workbench's page head: a kicker, the title and a lede, once (src/views/pages/workbench-projects.js and its kin).
 const body=page.slice(page.indexOf(`data-studio-screen="${screen}"`));
 assert(/^[^>]*>\s*<div class="wb-page-head"><div><p class="wb-kicker">[\s\S]*?<\/p><h1>[^<]+<\/h1><p class="wb-lede">/.test(body),'Page head is not the Workbench kicker, title and lede on '+screen);
 assert((body.match(/<h1[ >]/g)||[]).length===1,'One title per page on '+screen);
 // The CSP allows no inline style: every screen styles through classes only.
 assert(!/\sstyle="/.test(page),'Inline style on '+screen);
 // The lesson's tabs are the OV3 network's section tabs (src/views/workbench/network-tabs.js): a nav of links, each a
 // Tab stop with or without a script, the open one current.
 const bar=page.match(/<nav class="wbm-tabs ls-tabs" aria-label="Lesson activities">([\s\S]*?)<\/nav>/);
 if(tabScreens.includes(screen)){
  assert(bar,'The lesson tab bar is missing on '+screen);
  const tabs=bar[1].match(/<a class="wbm-tab"[^>]*>/g)||[];
  assert(tabs.length===view.lessonTabs.length,'The lesson tab bar must draw every declared tab on '+screen);
  assert(tabs.every(tab=>!/\s(?:role|tabindex)=/.test(tab)),'Lesson tabs must be plain links on '+screen);
  const current=tabs.filter(tab=>tab.includes('aria-current="page"'));
  assert(current.length===1 && current[0].includes(`href="${entry.file}"`),'Exactly the screen\'s own tab is current on '+screen);
  // A tab is part of the lesson's route (?tab=); a GET form replaces its action's query, so a tab's form carries the tab.
  const tabId=entry.route.split('?tab=')[1];
  for(const form of body.match(/<form [^>]*method="get"[\s\S]*?<\/form>/g)||[])assert(!tabId || form.includes(`<input type="hidden" name="tab" value="${tabId}">`),'A form on the '+screen+' tab must carry its tab');
 } else assert(!bar && !page.includes('class="wbm-tab"'),'Only a lesson draws the lesson tab bar: '+screen);
}
const investigation=read('code-analysis.json');
const analysisPage=fs.readFileSync(path.join(root,view.analysis.file),'utf8');
const coursePage=fs.readFileSync(path.join(root,'course.html'),'utf8');
// Diagrams (../sidefx-learning-studio-enterprise-v04/DIAGRAMS.md): one per module where its placement names one, never one
// per investigation, never inside a code reveal, and nothing left of the earlier per-step flows.
const placements=new Map(JSON.parse(fs.readFileSync(path.join(root,'../sidefx-learning-studio-enterprise-v04/data/diagram-placements.json'),'utf8')).sections.map((p)=>[p.section,p]));
for(const [section,p] of placements){
 if(!/^spring-(module|lesson):/.test(section)) continue;
 const page=section.startsWith('spring-lesson:')?fs.readFileSync(path.join(root,'lesson.html'),'utf8'):coursePage;
 const drawn=page.includes(`<details class="dg-reveal" data-flow-reveal data-section="${section}">`);
 assert(drawn===Boolean(p.diagram),p.diagram?`${section} does not draw ${p.diagram}`:`${section} is placed with none but draws a diagram`);
}
for(const [, investigation] of coursePage.matchAll(/data-investigation="[^"]*">([\s\S]*?)<\/article>/g)) assert(!investigation.includes('class="dg-figure"'),'An investigation carries its own diagram');
for(const page of [analysisPage,...view.screens.map(({file})=>fs.readFileSync(path.join(root,file),'utf8'))]){
 for(const [reveal] of page.matchAll(/<details class="ls-rationale ls-code-reveal">[\s\S]*?<\/details>/g)) assert(!reveal.includes('class="dg-figure"'),'A code reveal holds a diagram');
 assert(!/wb-flow-|data-flow-pair/.test(page),'A per-step flow from the earlier design remains');
}
const readerName=path.basename(investigation.subject.path)+'.html';
const pinnedReader=fs.readFileSync(path.join(root,'source',readerName),'utf8');
assert(review.includes(`href="${view.analysis.file}"`),'Review cannot reach the code investigation');
assert(pinnedReader.includes(`href="${path.basename(view.analysis.file)}"`),'The source reader cannot open its investigation');
assert(analysisPage.includes(`href="${readerName}#L${investigation.subject.line}"`),'Analysis must return to its pinned source line');
for(const lens of view.analysis.lenses){
 assert(analysisPage.includes(`href="#${lens}"`)&&analysisPage.includes(`id="${lens}"`),'Missing analysis view '+lens);
}
// Typography and color: the studio's stylesheet only lays out content. Every font size is one the Workbench already
// uses, families come from the tokens, colors are tokens, and nothing overrides with !important.
const studioCss=fs.readFileSync(path.join(root,'learning-studio.css'),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
const siteCss=['workbench.css','workbench-machinery.css','workbench-operations.css'].map(name=>fs.readFileSync(path.join(root,'../../public/css',name),'utf8')).join('\n');
const sizesOf=css=>new Set([...css.matchAll(/font-size:\s*([\d.]+)px/g),...css.matchAll(/font:\s*(?:[a-z0-9-]+\s+)*?([\d.]+)px/g)].map(match=>match[1]));
const siteSizes=sizesOf(siteCss);
for(const size of sizesOf(studioCss))assert(siteSizes.has(size),`learning-studio.css uses ${size}px, a size the Workbench does not use`);
assert(!/font-family\s*:/.test(studioCss),'learning-studio.css must not set a font family');
for(const [shorthand] of studioCss.matchAll(/font:[^;}]+/g))assert(/var\(--(?:mono|font)\)/.test(shorthand),'Font shorthand without a family token: '+shorthand);
assert(!/#[0-9a-fA-F]{3,8}\b/.test(studioCss),'learning-studio.css must use color tokens, not hex colors');
assert(!/rgba?\(\s*\d/.test(studioCss),'learning-studio.css must use color tokens, not rgb() literals');
assert(!/!important/.test(studioCss),'learning-studio.css must not use !important');
// Compare marks exactly the declared step where the paths diverge.
const compare=fs.readFileSync(path.join(root,'compare.html'),'utf8');
const activities=read('activities.json');
assert((compare.match(/class="ls-step ls-step-diverges"/g)||[]).length===1 && compare.includes(`class="ls-step ls-step-diverges" id="step-${activities.divergesAt}"`),'Compare must mark exactly the declared divergence');
// No frozen panels: every declared panel is drawn on a page that loads the splitter, and its size comes from its variable.
const {panels}=read('panels.json');
const shellCss=fs.readFileSync(path.join(root,'../../public/css/workbench.css'),'utf8');
const rendered=[...view.screens.map(({file})=>file),'project.html','projects.html'].map(file=>fs.readFileSync(path.join(root,file),'utf8'));
assert(rendered.every(page=>page.includes('<script type="module" src="panels.js">')),'A page does not load its resizable panels');
for(const p of panels){
 const cls=p.selector.slice(1);
 assert(rendered.some(page=>new RegExp(`class="(?:[^"]*\\s)?${cls}[\\s"]`).test(page)),'No page draws the declared panel '+p.id);
 assert((studioCss+shellCss).includes(`var(${p.variable}`),'No layout reads the size of panel '+p.id+' from '+p.variable);
 assert(!new RegExp(`\\${p.selector}\\{[^}]*(?:^|;)(?:width|height):\\s*\\d`).test(studioCss),'A fixed size on panel '+p.id);
}
assert(facts.facts.length>=26,'Missing acceptance facts');
for(const name of ['PRINCIPAL-PATH.md','PRINCIPAL-CAPSTONE.md','RELIABILITY-CASES.md','INTEGRATION.md','COURSE.md','DESIGN.md','index.html','studio.css','principal.css'])assert(fs.existsSync(path.join(root,name)),'Missing design artifact: '+name);
for(const script of ['studio.js','principal.js','design-data.js','learning-studio.js','scripts/render-design.mjs','scripts/screens.mjs']){const check=spawnSync(process.execPath,['--check',path.join(root,script)],{encoding:'utf8'});assert(check.status===0,`Invalid JS: ${script}\n${check.stderr}`)}
console.log('DESIGN_ONLY_CHECKS_PASS');
console.log('Principal competencies:',axisIds.size,'progression stages:',principal.stages.length,'demonstrations:',principal.demonstrations.length);
console.log('Spring lessons crosswalked:',principal.springCrosswalk.length,'cases:',cases.cases.length,'screens:',expected.length,'acceptance facts:',facts.facts.length);
console.log('Resizable panels:',panels.map(p=>p.id).join(', '));
console.log('No compilation, Java tests, live SideFX estate call, production deployment, grade or credential is claimed.');
