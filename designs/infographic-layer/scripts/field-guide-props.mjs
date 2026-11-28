// @ts-nocheck
/**
 * The AI Techniques field guide's moving props: VectorCraft recipes (data/crafted/prop-<id>.json, held to contracts/crafted.draft.schema.json) that
 * redraw the objects of its three illustrated posters with their moving parts as layers, each drawn after the cut-outs it redraws (its `after`).
 * Five makers drew them at once from one brief, each with a generator of their own; each generator stands here whole, in a function of its own, so
 * what it computes (a mesh of foil facets from a fixed seed, rows of fins, a route's segments) stays computed here, and its recipes are exactly
 * what it returns. The suitcase on its belt (prop-baggage-belt) and the ready gate (prop-ready-gate) are recipe data kept by hand, as the types that
 * move all of these are (data/types/prop-*.json); they are not written here. scripts/crafted.mjs then makes each one.
 *
 *   node designs/infographic-layer/scripts/field-guide-props.mjs          write every recipe below into data/crafted
 *   node designs/infographic-layer/scripts/field-guide-props.mjs <dir>    write them into <dir> instead, as drafts (crafted.mjs <dir>/<id>.json --preview <out>)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DESIGN = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** The delayed-bag poster's machines: the baggage scanner (a suitcase rides in under its magenta beam) and the security camera (it pans and its cone settles). */
function machines() {
// Generator for the a-machines props (prop-baggage-scanner, prop-security-camera). No imports; deterministic.
// drawing helpers for the a-machines props (scratch generator)
function mk(id,w,h){
  const steps=[];const layers={};
  const c=(command,params)=>steps.push({command,params});
  c('file.new',{name:id,width:w,height:h,units:'Pixels',backgroundContents:'transparent',created:1767225600});
  const api={steps,layers,c,
    layer(n,desc){c('layer.new',{name:n,top:true});layers[id+'-'+n]={layer:n,description:desc};},
    grad(kind,angle,stops){return {gradient:{kind,angle,stops:stops.map((s,i)=>({offset:s[0],color:s[1]}))}};},
    draw(cmd,p,o={}){c(cmd,p);
      const f=o.fill;
      c('paint.setFill',f===undefined?{none:true}:(typeof f==='string'?{color:f}:f));
      if(o.stroke){c('paint.setStroke',{color:o.stroke});c('stroke.set',{weight:o.sw||1,cap:'round',join:'round'});}
      else c('paint.setStroke',{none:true});
      if(o.op!==undefined)c('transparency.set',{opacity:o.op});
      if(o.blur)c('effect.apply',{effect:'blur.gaussian',params:{radius:o.blur}});
      if(o.glow)c('effect.apply',{effect:'stylize.outerGlow',params:{color:o.glow[0],opacity:o.glow[1]||80,blur:o.glow[2]||6}});
    },
    path(d,o){api.draw('path.create',{d},o);},
    rect(x,y,w,h,r,o){api.draw('shape.rectangle',{x,y,width:w,height:h,radius:r||0},o);},
    ell(x,y,w,h,o){api.draw('shape.ellipse',{x,y,width:w,height:h},o);},
    write(desc,after){c('select.none',{});
      return {$schema:'../../contracts/crafted.draft.schema.json',id,description:desc,after,scale:2,steps,layers};}
  };
  return api;
}
function scanner(){
const a=mk('prop-baggage-scanner',270,240);
const L=(x,y)=>x+' '+y;
// ---- back: tunnel interior, belt floor, rollers
a.layer('back','The scanner arch\'s back: dark tunnel interior with its left wall, and the roller belt running through and out to the left.');
a.path('M66 66L102 44L102 178L66 196Z',{fill:a.grad('linear',0,[[0,'#1B2340'],[1,'#2A3350']])});
a.rect(102,44,128,134,0,{fill:a.grad('linear',90,[[0,'#0B1226'],[1,'#141A2E']])});
a.path('M102 44L230 44L230 178L102 178Z',{stroke:'#3A4766',sw:1.4});
a.path('M104 60L228 60',{stroke:'#E04595',sw:1,op:35});
// belt floor
a.path('M6 200L218 200L254 178L42 178Z',{fill:a.grad('linear',90,[[0,'#0E1A30'],[1,'#060C1A']])});
a.path('M10 199L216 199L250 179L44 179Z',{fill:'#22C7F0',op:22,blur:5});
for(let i=0;i<13;i++){const x=16+i*17;
  a.path(`M${x} 199L${x+34} 179`,{stroke:'#3A4766',sw:5});
  a.path(`M${x-1} 197.8L${x+33} 177.8`,{stroke:'#C9D6EE',sw:1.2,op:80});}
a.path('M42 178L254 178',{stroke:'#7482A0',sw:1.4});
a.rect(6,200,212,9,1.5,{fill:a.grad('linear',90,[[0,'#7482A0'],[1,'#2A3350']])});
a.path('M10 202.2L214 202.2',{stroke:'#8FE6FA',sw:1.2,glow:['#22C7F0',80,5]});
a.path('M218 200L254 178L254 187L218 209Z',{fill:'#1A2240'});
a.rect(14,209,8,24,1,{fill:a.grad('linear',0,[[0,'#2A3350'],[1,'#141A2E']])});
a.rect(190,209,8,24,1,{fill:a.grad('linear',0,[[0,'#2A3350'],[1,'#141A2E']])});
// ---- suitcase
a.layer('suitcase','A yellow ribbed hard-shell suitcase with navy strap, top and side handles, wheels, gloss, a magenta rim and a white pink-banded tag, standing on the rollers under the arch.');
a.ell(96,185,86,10,{fill:'#000000',op:55,blur:3});
for(const x of [106,158])a.ell(x,187,8,8,{fill:'#141A2E',stroke:'#3A4766',sw:1});
a.ell(176,172,8,8,{fill:'#141A2E',stroke:'#3A4766',sw:1});
a.path('M99 166Q92 166 92 173Q92 180 99 180',{stroke:'#5A6788',sw:2.6});
a.path('M165 158Q166 156.5 167.5 155.5L181 147.5Q184 146 184 149V181Q184 184 182 185.5L167.5 192Q165 193.5 165 190Z',{fill:a.grad('linear',0,[[0,'#C99318'],[1,'#8E6207']])});
a.path('M104 156H163Q166 156 168 155L181 147Q183 145.5 180 145.5H122Q119 145.5 117.5 146.6L103 155Q101.5 156 104 156Z',{fill:a.grad('linear',90,[[0,'#FFE68A'],[1,'#F4C93E']])});
a.path('M120 146Q120 137 129 137H147Q156 137 156 146',{stroke:'#5A6788',sw:2.6});
a.rect(100,155,66,37,6,{fill:a.grad('linear',90,[[0,'#FAD24C'],[0.55,'#EDB927'],[1,'#C9931A']])});
a.path('M109 158V189M119 158V189M129 158V189M141 158V189M151 158V189',{stroke:'#A97808',sw:1.4,op:75});
a.path('M110.6 158V189M120.6 158V189M130.6 158V189M142.6 158V189M152.6 158V189',{stroke:'#FFF0B0',sw:0.8,op:60});
a.path('M100 171H166V177H100Z',{fill:a.grad('linear',90,[[0,'#2A3A5C'],[1,'#121A30']])});
a.path('M166 171L184 161V167L166 177Z',{fill:'#0E1528'});
a.path('M104 158H123Q125 158 125 160V169H104Z',{fill:'#FFFFFF',op:34,blur:2.5});
a.rect(104,157.5,60,1.8,0.9,{fill:'#FFF6C8',op:75});
a.path('M166 160V190',{stroke:'#F7A3CF',sw:1.4,op:80,glow:['#E04595',70,5]});
a.path('M100 184Q100 191 105 191',{stroke:'#FFE68A',sw:0.8,op:60});
// tag
a.path('M154 147L158 147L160 175L156 175Z',{fill:a.grad('linear',0,[[0,'#FFFFFF'],[1,'#DDE6F5']]),stroke:'#C9D1E2',sw:0.5});
a.path('M154.3 154L158.7 154L158.9 158L154.5 158Z',{fill:'#E04595'});
a.path('M154.9 168L159.2 168L159.4 172L155.1 172Z',{fill:'#E04595'});
a.path('M155.4 161H159M155.6 164H159.2',{stroke:'#9AA6C0',sw:0.6});
// ---- front: pillars, lintel
a.layer('front','The arch\'s steel front pillars, right side, top and lintel with its housing, lamp socket and vents; the suitcase passes behind them.');
// right side face + top
a.path('M220 40L256 18L256 188L220 210Z',{fill:a.grad('linear',0,[[0,'#2A3350'],[1,'#141A2E']])});
a.path('M40 40L220 40L256 18L76 18Z',{fill:a.grad('linear',90,[[0,'#C9D1E2'],[1,'#7482A0']])});
a.path('M78 19.5L254 19.5',{stroke:'#FFFFFF',sw:1,op:60,blur:0.5});
// pillars
a.rect(40,40,26,170,2,{fill:a.grad('linear',0,[[0,'#C9D1E2'],[0.25,'#7482A0'],[1,'#2A3350']])});
a.rect(194,40,26,170,2,{fill:a.grad('linear',0,[[0,'#7482A0'],[0.7,'#3A4766'],[1,'#2A3350']])});
a.rect(41.5,44,3,160,1.5,{fill:'#FFFFFF',op:45,blur:1});
a.path('M66 66L66 200M194 66L194 200',{stroke:'#141A2E',sw:1.5});
// lintel
a.rect(40,40,180,26,2,{fill:a.grad('linear',90,[[0,'#A9B5CE'],[0.5,'#7482A0'],[1,'#3A4766']])});
a.path('M42 42H218',{stroke:'#FFFFFF',sw:1,op:55});
a.path('M66 66H194',{stroke:'#E04595',sw:1.2,op:70,glow:['#E04595',70,5]});
// housing panels, vents, rivets
a.rect(76,46,36,14,2,{fill:a.grad('linear',90,[[0,'#2A3350'],[1,'#141A2E']]),stroke:'#8A97B3',sw:0.8});
a.path('M82 50H106M82 53.5H106M82 57H106',{stroke:'#7482A0',sw:1});
a.rect(170,46,36,14,2,{fill:a.grad('linear',90,[[0,'#2A3350'],[1,'#141A2E']]),stroke:'#8A97B3',sw:0.8});
a.ell(176,50,6,6,{fill:'#E8A92A',glow:['#E8A92A',70,4]});
a.ell(188,50,6,6,{fill:'#1FD17A',glow:['#1FD17A',70,4]});
for(const [x,y] of [[46,48],[60,48],[46,196],[60,196],[200,48],[214,48],[200,196],[214,196]])a.ell(x-1.5,y-1.5,3,3,{fill:'#C9D1E2',stroke:'#141A2E',sw:0.6});
a.path('M48 90H58M48 94H58M48 98H58M48 102H58',{stroke:'#141A2E',sw:1.2,op:70});
a.rect(138,12,26,8,2,{fill:a.grad('linear',90,[[0,'#7482A0'],[1,'#3A4766']]),stroke:'#141A2E',sw:0.8});
a.path('M140 11Q151 -2 162 11Z',{fill:a.grad('linear',90,[[0,'#8A97B3'],[1,'#2A3350']]),stroke:'#141A2E',sw:0.8});
a.rect(40,66,26,2,0,{fill:'#141A2E',op:60,blur:1});
// ---- beam
a.layer('beam','The magenta scan beam: a soft fan of light dropping from the top of the opening to the belt, with a bright core line.');
a.path('M135 68L78 189L196 189Z',{fill:a.grad('linear',90,[[0,'#FFDCEE'],[0.3,'#F7A3CF'],[1,'#E04595']]),op:12,blur:2.5});
a.path('M135 68L106 189L164 189Z',{fill:'#FFDCEE',op:6,blur:3});
a.path('M135 68L78 189M135 68L196 189',{stroke:'#F7A3CF',sw:1.2,glow:['#E04595',80,6]});
a.path('M135 68V189',{stroke:'#FFDCEE',sw:1.4,glow:['#E04595',90,6]});
a.path('M74 189H200',{stroke:'#FFDCEE',sw:1.8,glow:['#E04595',90,7]});
a.ell(128,64,14,8,{fill:'#FFDCEE',glow:['#E04595',90,8]});
// ---- lamp
a.layer('lamp','The amber lamp glowing on top of the arch.');
a.ell(146,10,10,6,{fill:'#F8DC8E',op:70,blur:5});
a.ell(142,2,18,14,{fill:'#E8A92A',op:50,blur:6});
a.path('M142 11Q151 -1 160 11Z',{fill:a.grad('radial',0,[[0,'#FFFFFF'],[0.4,'#F8DC8E'],[1,'#E8A92A']]),glow:['#E8A92A',90,8]});
return a.write('A steel baggage-scanner arch in three-quarter view with rollers, a magenta scan beam fanning from its lintel and an amber lamp on top; a yellow suitcase rides through. Layers: back, suitcase, front, beam, lamp.',['baggage-scanner']);
}
function camera(){
const a=mk('prop-security-camera',340,230);
a.layer('bracket','A short steel wall bracket: a wall plate with bolts, a horizontal arm and a ball pivot the camera head sits on.');
a.rect(4,86,18,96,3,{fill:a.grad('linear',0,[[0,'#C9D1E2'],[0.5,'#7482A0'],[1,'#2A3350']])});
a.rect(6,90,3,88,1.5,{fill:'#FFFFFF',op:45,blur:1});
for(const y of [96,134,172])a.ell(10,y-3,7,7,{fill:'#141A2E',stroke:'#C9D1E2',sw:0.8});
a.rect(20,132,92,14,5,{fill:a.grad('linear',90,[[0,'#C9D1E2'],[0.45,'#7482A0'],[1,'#2A3350']])});
a.rect(24,134,84,2,1,{fill:'#FFFFFF',op:60});
a.rect(100,126,16,22,3,{fill:a.grad('linear',0,[[0,'#7482A0'],[1,'#2A3350']])});
a.ell(97,123,22,22,{fill:a.grad('radial',0,[[0,'#C9D1E2'],[0.55,'#7482A0'],[1,'#2A3350']])});
a.ell(103,127,7,5,{fill:'#FFFFFF',op:55,blur:1});
a.layer('head','The CCTV camera head: a white housing in three-quarter view with a sun visor, screws and a dark lens in a pink ring.');
a.ell(84,128,150,18,{fill:'#000000',op:0});
// body faces
a.path('M50 110L220 158L220 106L50 58Z',{fill:a.grad('linear',90,[[0,'#F4F0F6'],[0.6,'#D9CFE0'],[1,'#B6A9C3']])});
a.path('M50 58L220 106L256 92L86 44Z',{fill:a.grad('linear',0,[[0,'#D6E0FF'],[0.55,'#EBDDF5'],[1,'#F7A3CF']])});
a.path('M220 106L256 92L256 144L220 158Z',{fill:a.grad('linear',0,[[0,'#8C8199'],[1,'#4A4258']])});
// visor tip
a.path('M220 106L256 92L282 104L246 120Z',{fill:a.grad('linear',0,[[0,'#C9BDD6'],[1,'#8A7E9C']])});
a.path('M246 120L282 104L282 124L252 142Z',{fill:'#2A2338'});
a.path('M50 58L220 106',{stroke:'#FFFFFF',sw:1.2,op:80});
a.path('M52 62L218 110',{stroke:'#FFFFFF',sw:5,op:25,blur:2});
a.path('M60 104L214 148',{stroke:'#8C8199',sw:1,op:70});
a.path('M60 70L210 112L210 136L60 94Z',{fill:'#FFFFFF',op:16,blur:3});
for(const [x,y] of [[62,92],[186,129]])a.ell(x-3,y-3,6,6,{fill:a.grad('radial',0,[[0,'#E7E1EE'],[1,'#6B6078']]),stroke:'#4A4258',sw:0.7});
a.path('M60 74L205 116',{stroke:'#E04595',sw:0.8,op:45});
// lens
a.ell(222,108,38,50,{fill:a.grad('linear',90,[[0,'#2A2338'],[1,'#0E0A18']])});
a.ell(226,114,30,40,{fill:a.grad('radial',0,[[0,'#6B7BD8'],[0.35,'#1B2350'],[1,'#05050F']]),stroke:'#E04595',sw:3,glow:['#E04595',80,5]});
a.ell(231,119,20,28,{fill:'#0A0F1E',stroke:'#F7A3CF',sw:0.8});
a.ell(233,122,8,10,{fill:'#FFFFFF',op:55,blur:1.5});
a.ell(244,138,4,5,{fill:'#8FE6FA',op:60,blur:1});
a.layer('cone','The camera\'s magenta view cone: a soft fan of light from the lens with a bright rim and core.');
a.path('M246 136L326 98Q340 150 322 202Z',{fill:a.grad('linear',0,[[0,'#FFDCEE'],[0.35,'#F7A3CF'],[1,'#E04595']]),op:34,blur:2.5});
a.path('M246 136L322 112Q330 150 318 188Z',{fill:'#FFDCEE',op:16,blur:3});
a.path('M246 136L326 98M246 136L322 202',{stroke:'#F7A3CF',sw:1.2,glow:['#E04595',80,6]});
a.path('M326 98Q340 150 322 202',{stroke:'#FFDCEE',sw:1.6,glow:['#E04595',90,7]});
a.path('M246 136L334 150',{stroke:'#FFDCEE',sw:1,op:70});
a.layer('lamp','A small red recording lamp on the housing, glowing.');
a.ell(64,66,14,12,{fill:'#FF3B4A',op:55,blur:4});
a.ell(67,68,8,8,{fill:a.grad('radial',0,[[0,'#FFFFFF'],[0.4,'#FF8A8A'],[1,'#E0242F']]),glow:['#FF3B4A',90,6]});
return a.write('A white CCTV camera head with a dark lens and sun visor on a short steel wall bracket, in three-quarter view, its magenta view cone and a red recording lamp. Layers: bracket, head, cone, lamp.',['security-camera']);
}

function recipes() {
  return [scanner(), camera()];
}
return recipes();
}

/** The fuzzy-logic poster's workshop: the electric motor (its windings warm, its coupling spins up), the thermal imager (its heat comes up, its reticle locks) and the diagnostic tablet (its tiles light, a finger presses one). */
function workshop() {
// Self-contained generator for the workshop props: prop-electric-motor, prop-thermal-camera, prop-diagnostic-tablet.
// Usage: import {recipes} from './workshop.gen.mjs'; recipes() returns the three recipe objects (deterministic, no imports).
// Draft helper for building recipes (scratch tool; not for the repository).
class R {
  constructor(id, desc, after, w, h) {
    this.id = id; this.desc = desc; this.after = after; this.s = []; this.layers = {};
    this.s.push({command:'file.new',params:{name:id,width:w,height:h,units:'Pixels',backgroundContents:'transparent',created:1767225600}});
  }
  layer(name, desc) { this.s.push({command:'layer.new',params:{name,top:true}}); this.layers[`${this.id}-${name}`]={layer:name,description:desc}; return this; }
  fill(f){ this.s.push({command:'paint.setFill',params: f===null?{none:true}: typeof f==='string'?{color:f}:{gradient:f}}); }
  stroke(c,w=1,cap='round'){ if(c===null){this.s.push({command:'paint.setStroke',params:{none:true}});return;} this.s.push({command:'paint.setStroke',params:{color:c}}); this.s.push({command:'stroke.set',params:{weight:w,cap,join:'round'}}); }
  fx(o){ if(o.op!==undefined) this.s.push({command:'transparency.set',params:{opacity:o.op}});
    if(o.blur) this.s.push({command:'effect.apply',params:{effect:'blur.gaussian',params:{radius:o.blur}}});
    if(o.glow) this.s.push({command:'effect.apply',params:{effect:'stylize.outerGlow',params:{color:o.glow[0],opacity:o.glow[1],blur:o.glow[2]}}});
    if(o.shadow) this.s.push({command:'effect.apply',params:{effect:'stylize.dropShadow',params:{opacity:o.shadow[0],x:o.shadow[1],y:o.shadow[2],blur:o.shadow[3],color:'#000000'}}}); }
  path(d,fill,stroke,o={}){ this.s.push({command:'path.create',params:{d}}); this.fill(fill); if(stroke) this.stroke(stroke[0],stroke[1]); else this.stroke(null); this.fx(o); return this; }
  rect(x,y,w,h,r,fill,stroke,o={}){ this.s.push({command:'shape.rectangle',params:{x,y,width:w,height:h,radius:r}}); this.fill(fill); if(stroke) this.stroke(stroke[0],stroke[1]); else this.stroke(null); this.fx(o); return this; }
  ell(cx,cy,rx,ry,fill,stroke,o={}){ this.s.push({command:'shape.ellipse',params:{x:cx-rx,y:cy-ry,width:2*rx,height:2*ry}}); this.fill(fill); if(stroke) this.stroke(stroke[0],stroke[1]); else this.stroke(null); this.fx(o); return this; }
  obj(){ this.s.push({command:'select.none',params:{}}); return {$schema:'../../contracts/crafted.draft.schema.json',id:this.id,description:this.desc,after:this.after,scale:2,steps:this.s,layers:this.layers}; }
}
const lin=(angle,...st)=>({kind:'linear',angle,stops:st.map(([o,c])=>({offset:o,color:c}))});
const rad=(...st)=>({kind:'radial',stops:st.map(([o,c,op])=>op===undefined?{offset:o,color:c}:{offset:o,color:c,opacity:op})});

function motorRecipe(){
const r=new R('prop-electric-motor','An industrial cast-iron electric motor in three-quarter view, as in its poster: finned housing, eyebolt, terminal box, spoked end bell and shaft; layers windings, housing, coupling, heat.',['electric-motor'],310,280);
// windings (behind the fins)
r.layer('windings','The copper windings glowing orange behind the cooling fins.');
r.rect(100,100,118,128,10,lin(90,[0,'#C8691A'],[0.5,'#FF9A2E'],[1,'#B85A14']),null);
for(let i=0;i<14;i++){ const x=104+i*8; r.path(`M${x} 104 L${x} 224`,null,['#FFD27A',2],{op:55}); }
r.rect(120,130,80,70,30,rad([0,'#FFE9A8'],[0.6,'#FFB347'],[1,'#FF8A1E']),null,{op:75,blur:8});
// housing
r.layer('housing','The cast-iron housing: left fan cowl, deep fins, terminal box, eyebolt, spoked end bell, shaft and feet.');
r.ell(150,262,86,9,'#000000',null,{op:45,blur:6});
r.path('M62 232 L222 232 L236 252 L48 252 Z',lin(90,[0,'#3A4766'],[1,'#141A2E']),['#7482A0',1]);
r.path('M62 232 L222 232 L228 240 L56 240 Z',lin(90,[0,'#7482A0'],[1,'#2A3350']),null);
for(const x of [66,214]) r.ell(x,246,5,3,lin(90,[0,'#C9D1E2'],[1,'#2A3350']),['#141A2E',1]);
// cowl: cast-iron fan cover, a dark ribbed dome with a vent grille and a cyan rim light
r.path('M74 80 C32 84 6 120 10 168 C12 192 32 206 74 202 Z',lin(0,[0,'#141A2E'],[0.45,'#2A3350'],[1,'#3A4766']),['#0A0F1E',1.2],{shadow:[55,-3,2,4]});
for(let i=0;i<6;i++){ const x=18+i*9; r.path(`M${x} ${150+i*1} C${x+6} ${112-i*3} ${x+18} ${92-i*1} 74 ${84+i*2}`,null,['#0A0F1E',2.2],{op:70}); r.path(`M${x+2} ${150+i*1} C${x+8} ${112-i*3} ${x+20} ${92-i*1} 74 ${86+i*2}`,null,['#7482A0',1],{op:45}); }
r.path('M14 170 C18 190 36 200 72 198',null,['#0A0F1E',9],{op:55});
for(let i=0;i<7;i++) r.path(`M${14+i*2} ${172+i*4} L${34+i*3} ${172+i*4}`,null,['#9AA7C4',1.4],{op:60});
r.ell(20,128,3,3,lin(90,[0,'#C9D1E2'],[1,'#2A3350']),['#141A2E',0.8]);
r.ell(64,186,3,3,lin(90,[0,'#C9D1E2'],[1,'#2A3350']),['#141A2E',0.8]);
r.path('M10 168 C6 120 32 84 74 80',null,['#8FE6FA',2.2],{glow:['#22C7F0',75,5]});
r.path('M12 150 C14 120 34 92 60 84',null,['#C9F6FF',1],{op:70});
// body frame
r.rect(70,86,30,150,3,lin(0,[0,'#1B2340'],[1,'#3A4766']),null);
r.rect(70,86,152,16,2,lin(90,[0,'#7482A0'],[1,'#2A3350']),null);
r.rect(70,224,152,14,2,lin(90,[0,'#3A4766'],[1,'#141A2E']),null);
for(let i=0;i<9;i++){ const y=104+i*13.5; r.rect(70,y,156,8,2,lin(90,[0,'#7482A0'],[0.45,'#3A4766'],[1,'#141A2E']),null,{shadow:[60,0,2,2]}); r.path(`M72 ${y+1} L224 ${y+1}`,null,['#C9D1E2',1],{op:45}); }
r.rect(206,100,22,130,3,lin(0,[0,'#2A3350'],[1,'#141A2E']),null);
// terminal box
r.path('M104 88 L108 42 L194 42 L190 88 Z',lin(90,[0,'#3A4766'],[1,'#141A2E']),['#7482A0',1]);
r.path('M108 42 L120 32 L204 32 L194 42 Z',lin(90,[0,'#C9D1E2'],[1,'#7482A0']),null);
r.path('M194 42 L204 32 L200 80 L190 88 Z',lin(0,[0,'#2A3350'],[1,'#141A2E']),null);
r.path('M112 50 L186 50',null,['#C9D1E2',1.2],{op:40});
for(const [x,y] of [[116,58],[180,58],[116,80],[178,80]]) r.ell(x,y,3,3,lin(90,[0,'#C9D1E2'],[1,'#2A3350']),['#141A2E',0.8]);
// eyebolt
r.rect(143,24,14,12,2,lin(0,[0,'#7482A0'],[1,'#2A3350']),null);
r.ell(150,14,13,13,null,['#9AA7C4',6],{glow:['#22C7F0',35,5]});
r.ell(150,14,13,13,null,['#C9D1E2',1.2],{op:60});
// end bell
r.ell(236,162,52,82,lin(0,[0,'#141A2E'],[1,'#3A4766']),null,{shadow:[60,-4,0,6]});
r.ell(238,160,50,78,lin(45,[0,'#7482A0'],[0.5,'#3A4766'],[1,'#141A2E']),['#C9D1E2',1.5]);
r.ell(238,160,40,64,lin(45,[0,'#2A3350'],[1,'#141A2E']),['#7482A0',1]);
for(let i=0;i<16;i++){ const a=i*Math.PI/8; r.path(`M${(244+Math.cos(a)*26).toFixed(1)} ${(160+Math.sin(a)*42).toFixed(1)} L${(238+Math.cos(a)*40).toFixed(1)} ${(160+Math.sin(a)*64).toFixed(1)}`,null,['#9AA7C4',2.4],{}); }
r.ell(240,160,28,46,null,['#C9D1E2',1.3],{op:55});
r.ell(246,160,20,32,lin(45,[0,'#C9D1E2'],[0.5,'#7482A0'],[1,'#2A3350']),['#141A2E',1]);
for(let i=0;i<10;i++){ const a=i*Math.PI/5; r.ell(238+Math.cos(a)*48,160+Math.sin(a)*76,2.6,2.6,lin(90,[0,'#F8DC8E'],[1,'#8A5A1A']),null); }
// shaft
r.rect(248,148,34,24,6,lin(90,[0,'#E4EAF6'],[0.3,'#C9D1E2'],[0.7,'#7482A0'],[1,'#2A3350']),null);
r.ell(248,160,6,12,lin(0,[0,'#2A3350'],[1,'#7482A0']),null);
r.path('M250 152 L280 152',null,['#FFFFFF',1.5],{op:65,blur:0.5});
r.ell(236,122,16,4,'#FFFFFF',null,{op:18,blur:3});
// coupling
r.layer('coupling','A coupling disc with four keys on the shaft end, turning about the shaft axis.');
r.ell(286,160,15,21,lin(0,[0,'#8A5A1A'],[0.4,'#F8DC8E'],[1,'#B7802A']),['#FFD27A',1.2],{shadow:[60,2,2,4]});
r.ell(286,160,9,13,lin(45,[0,'#C9D1E2'],[1,'#2A3350']),['#141A2E',1]);
for(const [x,y] of [[286,142],[303,160],[286,178],[269,160]].map(([x,y])=>[x,y])) r.rect(x-2.5,y-2.5,5,5,1,'#FFE9A8',['#8A5A1A',0.8]);
r.path('M284 150 L288 150 L288 170 L284 170 Z','#141A2E',null,{op:70});
r.ell(284,152,4,6,'#FFFFFF',null,{op:35,blur:2});
// heat
r.layer('heat','A soft orange heat haze over the fins and windings.');
r.ell(156,150,66,82,rad([0,'#FFB347'],[0.6,'#FF8A1E'],[1,'#FF8A1E',0]),null,{op:45,blur:10});
r.ell(150,130,60,24,rad([0,'#FFD27A'],[1,'#FF8A1E',0]),null,{op:40,blur:8});
return r.obj();
}

function thermalRecipe(){
const r=new R('prop-thermal-camera','A handheld thermal imager without the hand, as in its poster: rubberised body, grip, three buttons and a screen showing a motor in purple-to-orange heat; layers body, heat, reticle.',['thermal-camera'],270,300);
r.layer('body','The dark rubberised body with its grip, bezel, dark glass and three buttons.');
r.ell(132,292,60,6,'#000000',null,{op:45,blur:5});
// side (right) thickness
r.path('M226 18 C246 22 256 36 256 56 L256 170 C256 192 246 204 230 210 L196 222 L196 190 L240 196 Z',lin(0,[0,'#2A3350'],[1,'#0A0F1E']),null,{});
r.path('M256 56 L256 170',null,['#F7A3CF',1.5],{op:60,glow:['#E04595',60,4]});
// grip
r.path('M80 186 L196 186 C200 220 198 250 192 276 C190 286 182 290 172 290 L112 290 C100 290 92 286 90 276 C84 250 80 220 80 186 Z',lin(0,[0,'#141A2E'],[0.45,'#2A3350'],[1,'#0E1426']),['#3A4766',1.2],{shadow:[50,2,3,5]});
for(let i=0;i<5;i++) r.path(`M88 ${222+i*13} Q138 ${228+i*13} 190 ${222+i*13}`,null,['#0A0F1E',3],{op:70});
r.path('M96 200 C94 230 96 258 100 280',null,['#C9D1E2',1.5],{op:25,blur:1.5});
r.ell(138,282,16,3,'#0A0F1E',null,{op:60});
// upper body
r.rect(16,14,224,184,26,lin(90,[0,'#2A3350'],[0.5,'#1B2340'],[1,'#10162A']),['#4A5878',1.5],{shadow:[55,0,4,6]});
r.path('M34 18 C80 12 170 12 222 18',null,['#C9D1E2',2],{op:45,blur:1});
r.path('M16 60 L16 160',null,['#22C7F0',1.5],{op:55,glow:['#22C7F0',50,4]});
// bezel
r.rect(30,26,196,134,16,lin(90,[0,'#10162A'],[1,'#0A0F1E']),['#3A4766',1.5],{});
// screen
r.rect(38,34,180,118,10,lin(90,[0,'#1E0B4A'],[0.6,'#120733'],[1,'#0A0420']),['#22C7F0',1],{glow:['#22C7F0',40,5]});
// buttons
for(const [x,w,h,y] of [[50,40,22,166],[106,44,30,162],[166,40,22,166]]){
  r.rect(x,y,w,h,7,lin(90,[0,'#3A4766'],[1,'#10162A']),['#0A0F1E',1.2],{shadow:[60,0,2,3]});
  r.rect(x+4,y+3,w-8,h-9,5,lin(90,[0,'#2A3350'],[1,'#141A2E']),null);
  r.path(`M${x+8} ${y+3} L${x+w-8} ${y+3}`,null,['#C9D1E2',1.2],{op:45});
}
r.rect(116,170,24,14,4,null,['#0A0F1E',1.5],{op:70});
r.ell(35,32,2.5,2.5,'#22C7F0',null,{glow:['#22C7F0',60,3]});
// heat
r.layer('heat','The screen: a motor in thermal colours, purple at the cool edges to orange at the hot windings and end cap.');
// body of motor
r.ell(120,92,70,42,rad([0,'#5B1FD6',0],[1,'#5B1FD6',0]),null,{op:0});
r.rect(66,60,70,58,16,lin(0,[0,'#3B0F9A'],[1,'#8A2BE0']),null,{op:85,blur:3});
r.rect(94,44,38,20,4,lin(90,[0,'#7A2AD8'],[1,'#5A1CC0']),null,{op:90,blur:2});
r.rect(84,66,88,56,12,lin(0,[0,'#B02EC0'],[0.5,'#FF6A2E'],[1,'#FFA83A']),null,{blur:2});
for(let i=0;i<7;i++) r.path(`M92 ${72+i*7} L164 ${72+i*7}`,null,['#FFE08A',2],{op:70});
r.ell(172,94,24,34,rad([0,'#FFF2B0'],[0.3,'#FFB347'],[0.7,'#FF5A3A'],[1,'#B02EC0']),null,{blur:2});
r.ell(172,94,18,28,null,['#FFD27A',2],{op:70});
r.rect(190,88,16,13,2,lin(90,[0,'#FFB347'],[1,'#FF6A2E']),null,{blur:1.5});
r.path('M78 124 L96 124 L100 134 L72 134 Z','#6A24D0',null,{op:80,blur:2});
r.path('M164 128 L186 128 L190 138 L160 138 Z','#6A24D0',null,{op:80,blur:2});
r.ell(122,92,92,52,rad([0,'#FF8A1E',0],[0.7,'#FF8A1E',0],[1,'#7A2AD8']),null,{op:25,blur:8});
// reticle
r.layer('reticle','A crosshair and a locked spot over the hottest point of the screen.');
const cx=172, cy=94;
r.ell(cx,cy,17,17,null,['#8FE6FA',1.8],{glow:['#22C7F0',70,5]});
for(const [a,b,c,d] of [[cx,cy-26,cx,cy-11],[cx,cy+11,cx,cy+26],[cx-26,cy,cx-11,cy],[cx+11,cy,cx+26,cy]]) r.path(`M${a} ${b} L${c} ${d}`,null,['#C9F6FF',2],{glow:['#22C7F0',70,4]});
r.ell(cx,cy,3.5,3.5,'#FFFFFF',null,{glow:['#FFD27A',90,6]});
return r.obj();
}

function tabletRecipe(){
const r=new R('prop-diagnostic-tablet','A rugged diagnostic tablet with four status tiles (green check, amber warning, red gear and bolt, red thermometer) and an index fingertip pressing in, as in its poster; layers tablet, four tile lights, finger.',['diagnostic-tablet'],350,320);
const T={check:[94,93],warning:[196,93],gear:[94,201],thermo:[196,201]};
const col={check:['#1FD17A','#7DF5B4'],warning:['#E8A92A','#F8DC8E'],gear:['#FF3B4E','#FF8A96'],thermo:['#FF3B4E','#FF8A96']};
function icon(k,lit){
  const [cx,cy]=T[k],[c,l]=col[k];
  const dim=lit?{}:{op:28}; const gl=lit?{glow:[c,85,7]}:{};
  const o=lit?gl:dim;
  if(k==='check'){ r.ell(cx,cy,28,28,null,[c,3.5],o); r.path(`M${cx-13} ${cy+1} L${cx-3} ${cy+11} L${cx+15} ${cy-11}`,null,[lit?l:c,5],o); }
  if(k==='warning'){ r.path(`M${cx} ${cy-30} L${cx+31} ${cy+22} L${cx-31} ${cy+22} Z`,null,[c,4],o); r.path(`M${cx} ${cy-10} L${cx} ${cy+6}`,null,[lit?l:c,4.5],o); r.ell(cx,cy+14,2.8,2.8,lit?l:c,null,o); }
  if(k==='gear'){ let d=''; const n=8; for(let i=0;i<n;i++){ const a=i*2*Math.PI/n; const pt=(rr,da)=>`${(cx+Math.cos(a+da)*rr).toFixed(1)} ${(cy+Math.sin(a+da)*rr).toFixed(1)}`; d+=(i?'L':'M')+pt(21,-0.2)+' L'+pt(30,-0.13)+' L'+pt(30,0.13)+' L'+pt(21,0.2)+' L'+pt(21,Math.PI/n)+' ';} d+='Z';
    r.path(d,lin(90,[0,lit?l:c],[1,c]),null,o); r.ell(cx,cy,14,14,'#14091E',null,lit?{}:{op:90}); r.path(`M${cx+3} ${cy-12} L${cx-7} ${cy+2} L${cx-1} ${cy+2} L${cx-4} ${cy+12} L${cx+8} ${cy-3} L${cx+1} ${cy-3} Z`,lit?l:c,null,o); }
  if(k==='thermo'){ r.rect(cx-7,cy-34,14,50,7,null,[c,3.5],o); r.ell(cx,cy+16,11,11,lit?l:c,[c,2.5],o); r.rect(cx-2,cy-12,4,28,2,lit?l:c,null,o); for(let i=0;i<3;i++) r.path(`M${cx+16} ${cy-26+i*9} L${cx+24} ${cy-26+i*9}`,null,[c,2],lit?{glow:[c,70,4]}:{op:25}); }
}
r.layer('tablet','The rugged tablet: rubber case, glass, and the four tiles with their icons dim.');
r.ell(150,294,120,6,'#000000',null,{op:45,blur:5});
r.rect(20,10,252,278,24,lin(90,[0,'#2A1A3A'],[0.5,'#1B1030'],[1,'#10081C']),['#E04595',2],{shadow:[60,3,4,8],glow:['#E04595',45,8]});
r.rect(20,10,252,40,24,lin(90,[0,'#E04595'],[1,'#E04595']),null,{op:12});
for(const [x,y] of [[30,22],[262,22],[30,276],[262,276]]) r.rect(x-9,y-9,18,18,6,lin(90,[0,'#3A4766'],[1,'#141A2E']),null);
r.rect(36,30,220,238,14,lin(90,[0,'#14102E'],[1,'#0A0618']),['#7A4FD6',1.2],{});
r.ell(146,22,2.5,2.5,'#22C7F0',null,{op:70});
r.path('M44 38 C100 32 190 32 250 38',null,['#FFFFFF',1],{op:20,blur:1});
const tc={check:'#1FD17A',warning:'#E8A92A',gear:'#B16BFF',thermo:'#E04595'};
for(const k of Object.keys(T)){ const [cx,cy]=T[k]; r.rect(cx-45,cy-47,90,94,14,lin(90,[0,'#1E1840'],[1,'#10092A']),[tc[k],1.5],{glow:[tc[k],35,4]}); }
for(const k of Object.keys(T)) icon(k,false);
for(const k of Object.keys(T)){ r.layer('tile-'+k,`The ${k} tile lit: its icon bright with a glow.`); const [cx,cy]=T[k]; r.rect(cx-45,cy-47,90,94,14,rad([0,col[k][0]],[1,col[k][0],0]),null,{op:25,blur:6}); icon(k,true); }
r.layer('finger','An index finger and the back of the hand coming in from the lower right to press the thermometer tile.');
const th=40*Math.PI/180, ux=Math.cos(th), uy=Math.sin(th); const tip=[240,232], L=96, W=16;
const nx=-uy, ny=ux; const P=(t,s)=>`${(tip[0]+ux*t+nx*s*W).toFixed(1)} ${(tip[1]+uy*t+ny*s*W).toFixed(1)}`;
const skin=lin(55,[0,'#F2C4A6'],[0.45,'#D49A7A'],[1,'#7A4636']);
// back of the hand behind the finger: a rounded shape that ends inside the document
r.path(`M${P(40,-1)} C${P(60,-1.5)} ${P(76,-2.0)} ${P(88,-1.5)} C${P(100,-1)} ${P(100,1)} ${P(88,1.6)} C${P(76,2.1)} ${P(58,1.5)} ${P(40,1.1)} Z`,lin(60,[0,'#D49A7A'],[0.5,'#B87A5C'],[1,'#6A3A2C']),['#F7A3CF',1],{shadow:[55,-3,4,6]});
r.path(`M${P(60,-1.5)} C${P(72,-1.9)} ${P(82,-1.9)} ${P(90,-1.4)}`,null,['#F7A3CF',2],{op:60,glow:['#E04595',50,4]});
r.ell(tip[0]+ux*84-nx*14,tip[1]+uy*84-ny*14,8,5,'#F2C4A6',null,{op:30,blur:3});
// finger
r.path(`M${P(W,-1)} A${W} ${W} 0 0 0 ${P(W,1)} L${P(L,1.05)} L${P(L,-1.05)} Z`,skin,null,{shadow:[55,-3,4,6]});
r.path(`M${P(W,-1)} L${P(L-10,-1.05)}`,null,['#F7A3CF',2],{op:70,glow:['#E04595',55,4]});
// warm shadow along the underside
r.path(`M${P(W,0.55)} L${P(L,0.6)}`,null,['#6A2E22',7],{op:35,blur:3});
// pad highlight and nail
r.ell(tip[0]+ux*10-nx*4,tip[1]+uy*10-ny*4,9,5,'#FFF1E4',null,{op:45,blur:2});
r.path(`M${P(8,-0.5)} C${P(8,-0.78)} ${P(40,-0.78)} ${P(40,-0.5)} L${P(40,0.5)} C${P(40,0.78)} ${P(8,0.78)} ${P(8,0.5)} Z`,lin(60,[0,'#F8DCCB'],[1,'#D9A58E']),['#B87A5C',1],{});
r.ell(tip[0]+ux*20-nx*5,tip[1]+uy*20-ny*5,9,3,'#FFFFFF',null,{op:60,blur:1.5});
// knuckle creases
for(const [t,w] of [[56,0.6],[70,0.5],[96,0.55]]) r.path(`M${P(t,-w)} Q${P(t+3,0)} ${P(t,w)}`,null,['#7A4636',1.6],{op:70});
return r.obj();
}

// Flat displays for the 3D thermal imager and tablet: only what the screen shows, edge to edge.
function screenThermalRecipe(){
const r=new R('screen-thermal','What the thermal imager shows, flat and square: a dark display with a dim motor silhouette, its hot purple-to-orange heat image, and the locked reticle; layers screen, heat, reticle.',['thermal-camera'],240,180);
const k=4/3, X=x=>((x-38)*k).toFixed(1), Y=y=>((y-34)*k+11).toFixed(1), S=v=>v*k;
const motor=(dim)=>{
  const o=(op,blur)=>dim?{op:Math.round(op*0.35),blur}:{op,blur};
  const c=(a,b)=>dim?'#3A1C7A':null;
  r.rect(+X(66),+Y(60),S(70),S(58),S(16),dim?'#2A1466':lin(0,[0,'#3B0F9A'],[1,'#8A2BE0']),null,o(85,3));
  r.rect(+X(94),+Y(44),S(38),S(20),S(4),dim?'#2A1466':lin(90,[0,'#7A2AD8'],[1,'#5A1CC0']),null,o(90,2));
  r.rect(+X(84),+Y(66),S(88),S(56),S(12),dim?'#341A7E':lin(0,[0,'#B02EC0'],[0.5,'#FF6A2E'],[1,'#FFA83A']),null,dim?{op:30,blur:2}:{blur:2});
  for(let i=0;i<7;i++) r.path(`M${X(92)} ${Y(72+i*7)} L${X(164)} ${Y(72+i*7)}`,null,[dim?'#5A32A8':'#FFE08A',2*k],dim?{op:30}:{op:70});
  r.ell(+X(172),+Y(94),S(24),S(34),dim?'#3A1C7A':rad([0,'#FFF2B0'],[0.3,'#FFB347'],[0.7,'#FF5A3A'],[1,'#B02EC0']),null,dim?{op:30,blur:2}:{blur:2});
  if(!dim) r.ell(+X(172),+Y(94),S(18),S(28),null,['#FFD27A',2*k],{op:70});
  r.rect(+X(190),+Y(88),S(16),S(13),S(2),dim?'#341A7E':lin(90,[0,'#FFB347'],[1,'#FF6A2E']),null,dim?{op:30,blur:1.5}:{blur:1.5});
  r.path(`M${X(78)} ${Y(124)} L${X(96)} ${Y(124)} L${X(100)} ${Y(134)} L${X(72)} ${Y(134)} Z`,dim?'#2A1466':'#6A24D0',null,{op:dim?30:80,blur:2});
  r.path(`M${X(164)} ${Y(128)} L${X(186)} ${Y(128)} L${X(190)} ${Y(138)} L${X(160)} ${Y(138)} Z`,dim?'#2A1466':'#6A24D0',null,{op:dim?30:80,blur:2});
};
r.layer('screen','The dark display glass with the motor as a dim heat silhouette.');
r.rect(0,0,240,180,0,lin(90,[0,'#1E0B4A'],[0.6,'#120733'],[1,'#0A0420']),null);
motor(true);
r.layer('heat','The motor in full thermal colour, purple at the cool edges to orange at the hot windings and end cap.');
motor(false);
r.ell(+X(122),+Y(92),S(92),S(52),rad([0,'#FF8A1E',0],[0.7,'#FF8A1E',0],[1,'#7A2AD8']),null,{op:25,blur:8});
r.layer('reticle','A crosshair and a locked spot over the hottest point of the screen.');
const cx=+X(172), cy=+Y(94);
r.ell(cx,cy,S(17),S(17),null,['#8FE6FA',1.8*k],{glow:['#22C7F0',70,5]});
for(const [a,b,c2,d] of [[cx,cy-S(26),cx,cy-S(11)],[cx,cy+S(11),cx,cy+S(26)],[cx-S(26),cy,cx-S(11),cy],[cx+S(11),cy,cx+S(26),cy]]) r.path(`M${a} ${b} L${c2} ${d}`,null,['#C9F6FF',2*k],{glow:['#22C7F0',70,4]});
r.ell(cx,cy,S(3.5),S(3.5),'#FFFFFF',null,{glow:['#FFD27A',90,6]});
return r.obj();
}

function screenTabletRecipe(){
const r=new R('screen-tablet','What the rugged tablet shows, flat and square: dark glass with four status tiles (check, warning, gear and bolt, thermometer) dim, and each tile lit; layers screen and four tiles.',['diagnostic-tablet'],240,300);
const T={check:[60,76],warning:[180,76],gear:[60,224],thermo:[180,224]};
const col={check:['#1FD17A','#7DF5B4'],warning:['#E8A92A','#F8DC8E'],gear:['#FF3B4E','#FF8A96'],thermo:['#FF3B4E','#FF8A96']};
const tc={check:'#1FD17A',warning:'#E8A92A',gear:'#B16BFF',thermo:'#E04595'};
const q=1.15, f=v=>+(v*q).toFixed(1);
function icon(k,lit){
  const [cx,cy]=T[k],[c,l]=col[k]; const o=lit?{glow:[c,85,7]}:{op:28};
  if(k==='check'){ r.ell(cx,cy,f(28),f(28),null,[c,3.5*q],o); r.path(`M${cx-f(13)} ${cy+f(1)} L${cx-f(3)} ${cy+f(11)} L${cx+f(15)} ${cy-f(11)}`,null,[lit?l:c,5*q],o); }
  if(k==='warning'){ r.path(`M${cx} ${cy-f(30)} L${cx+f(31)} ${cy+f(22)} L${cx-f(31)} ${cy+f(22)} Z`,null,[c,4*q],o); r.path(`M${cx} ${cy-f(10)} L${cx} ${cy+f(6)}`,null,[lit?l:c,4.5*q],o); r.ell(cx,cy+f(14),f(2.8),f(2.8),lit?l:c,null,o); }
  if(k==='gear'){ let d=''; const n=8; for(let i=0;i<n;i++){ const a=i*2*Math.PI/n; const pt=(rr,da)=>`${(cx+Math.cos(a+da)*f(rr)).toFixed(1)} ${(cy+Math.sin(a+da)*f(rr)).toFixed(1)}`; d+=(i?'L':'M')+pt(21,-0.2)+' L'+pt(30,-0.13)+' L'+pt(30,0.13)+' L'+pt(21,0.2)+' L'+pt(21,Math.PI/n)+' ';} d+='Z';
    r.path(d,lin(90,[0,lit?l:c],[1,c]),null,o); r.ell(cx,cy,f(14),f(14),'#14091E',null,lit?{}:{op:90}); r.path(`M${cx+f(3)} ${cy-f(12)} L${cx-f(7)} ${cy+f(2)} L${cx-f(1)} ${cy+f(2)} L${cx-f(4)} ${cy+f(12)} L${cx+f(8)} ${cy-f(3)} L${cx+f(1)} ${cy-f(3)} Z`,lit?l:c,null,o); }
  if(k==='thermo'){ r.rect(cx-f(7),cy-f(34),f(14),f(50),f(7),null,[c,3.5*q],o); r.ell(cx,cy+f(16),f(11),f(11),lit?l:c,[c,2.5*q],o); r.rect(cx-f(2),cy-f(12),f(4),f(28),f(2),lit?l:c,null,o); for(let i=0;i<3;i++) r.path(`M${cx+f(16)} ${cy-f(26)+i*f(9)} L${cx+f(24)} ${cy-f(26)+i*f(9)}`,null,[c,2*q],lit?{glow:[c,70,4]}:{op:25}); }
}
r.layer('screen','The dark glass and the four status tiles with their icons dim.');
r.rect(0,0,240,300,0,lin(90,[0,'#14102E'],[1,'#0A0618']),null);
for(const k of Object.keys(T)){ const [cx,cy]=T[k]; r.rect(cx-52,cy-68,104,136,14,lin(90,[0,'#1E1840'],[1,'#10092A']),[tc[k],1.5],{glow:[tc[k],35,4]}); }
for(const k of Object.keys(T)) icon(k,false);
for(const k of Object.keys(T)){ r.layer('tile-'+k,`The ${k} tile lit: its icon bright with a glow.`); const [cx,cy]=T[k]; r.rect(cx-52,cy-68,104,136,14,rad([0,col[k][0]],[1,col[k][0],0]),null,{op:25,blur:6}); icon(k,true); }
return r.obj();
}

function recipes(){ return [motorRecipe(), thermalRecipe(), tabletRecipe(), screenThermalRecipe(), screenTabletRecipe()]; }
return recipes();
}

/** The chaining poster's packing station: the barcode scanner (it tips out and reads), the parcel box (its flaps fold shut and are taped) and the gold mailer (its barcode is scanned and checked). */
function packing() {
// Generator for the packing props: prop-barcode-scanner, prop-parcel-box, prop-gold-mailer.
// Usage: import {recipes} from './packing.gen.mjs'; write each r as JSON.stringify(r, null, 1) + "\n" to <r.id>.json.
// Self-contained and deterministic: no imports, randomness from a fixed seed.
const lin=(angle,...cols)=>({gradient:{kind:'linear',angle,stops:cols.map((c,i)=>({offset:cols.length==1?0:i/(cols.length-1),color:c}))}});
const paint=f=>f==null?{none:true}:typeof f==='string'?{color:f}:f;
const seeded=seed=>{let s=seed;return()=>(s=(s*16807)%2147483647)/2147483647};

function builder(id,w,h){
  const steps=[{command:'file.new',params:{name:id,width:w,height:h,units:'Pixels',backgroundContents:'transparent',created:1767225600}}];
  const fin=o=>{
    steps.push({command:'paint.setFill',params:paint(o.fill)});
    steps.push({command:'paint.setStroke',params:paint(o.stroke)});
    if(o.stroke)steps.push({command:'stroke.set',params:{weight:o.w??1,cap:'round',join:'round'}});
    if(o.op!=null)steps.push({command:'transparency.set',params:{opacity:o.op}});
    if(o.blur)steps.push({command:'effect.apply',params:{effect:'blur.gaussian',params:{radius:o.blur}}});
    if(o.glow)steps.push({command:'effect.apply',params:{effect:'stylize.outerGlow',params:{color:o.glow[0],opacity:o.glow[1],blur:o.glow[2]}}});
    if(o.shadow)steps.push({command:'effect.apply',params:{effect:'stylize.dropShadow',params:{opacity:o.shadow[0],x:o.shadow[1],y:o.shadow[2],blur:o.shadow[3],color:o.shadow[4]||'#000000'}}});
  };
  return {
    layer:n=>steps.push({command:'layer.new',params:{name:n,top:true}}),
    P:(d,o={})=>{steps.push({command:'path.create',params:{d}});fin(o)},
    E:(x,y,width,height,o={})=>{steps.push({command:'shape.ellipse',params:{x,y,width,height}});fin(o)},
    done:(description,after,layers)=>{
      steps.push({command:'select.none',params:{}});
      const L={};for(const [n,d] of Object.entries(layers))L[`${id}-${n}`]={layer:n,description:d};
      return {$schema:'../../contracts/crafted.draft.schema.json',id,description,after,scale:2,steps,layers:L};
    }
  };
}

function scanner(){
  const {layer,P,E,done}=builder('prop-barcode-scanner',300,280);
  layer('cradle');
  P('M20 262Q120 282 224 254Q120 236 20 262Z',{fill:'#000000',op:45,blur:8});
  // base thickness and top
  P('M24 238Q26 256 64 262L178 256Q214 250 216 236L216 250Q214 266 178 272L64 278Q24 274 24 256Z',{fill:lin(0,'#0A0F1E','#222B47','#070B16')});
  P('M24 238Q24 224 62 220L180 216Q218 220 216 234Q212 248 176 252L64 258Q26 254 24 238Z',{fill:lin(90,'#46537A','#1B2340'),stroke:'#8FE6FA',w:0.8});
  P('M25 256Q26 274 64 278L178 272Q214 266 216 250',{fill:null,stroke:'#22C7F0',w:1.2,glow:['#22C7F0',0.8,5]});
  P('M50 230Q120 220 190 230Q130 240 50 230Z',{fill:'#C9D1E2',op:18,blur:3});
  // cup the grip stands in
  P('M52 232Q52 220 88 218Q126 220 126 232Q126 244 88 246Q52 244 52 232Z',{fill:lin(90,'#2A3350','#05080F'),stroke:'#5C6A8C',w:0.8});
  E(164,236,9,4,{fill:'#7DF5B4',glow:['#1FD17A',0.9,5]});
  layer('scanner');
  // grip: curved, flaring into the cradle
  P('M92 112Q84 170 66 214Q56 228 54 234Q88 242 124 234Q122 224 120 214Q124 176 148 128Z',{fill:lin(0,'#05080F','#1B2340','#070B16'),shadow:[40,3,3,8]});
  // grip gloss and rim
  P('M96 122Q88 170 72 214',{fill:null,stroke:'#C9D1E2',w:3,op:55,blur:1.5});
  P('M142 138Q124 176 120 214',{fill:null,stroke:'#22C7F0',w:1,op:70,glow:['#22C7F0',0.7,4]});
  // trigger
  P('M120 150Q140 150 140 160Q136 172 122 172Q114 160 120 150Z',{fill:lin(0,'#05080F','#46537A'),stroke:'#5C6A8C',w:0.6});
  // head: domed body tapering to the window
  P('M64 62Q70 24 136 20Q196 18 234 42L238 100Q200 124 150 130Q100 134 82 112Q60 92 64 62Z',{fill:lin(90,'#2A3350','#0E1424','#05080F'),stroke:'#3A4766',w:0.8,shadow:[40,3,3,8]});
  // glossy dome highlights
  P('M82 44Q110 28 170 28Q206 30 222 42',{fill:null,stroke:'#FFFFFF',w:5,op:45,blur:2.5});
  P('M76 62Q80 50 96 44',{fill:null,stroke:'#FFFFFF',w:2,op:60,blur:1});
  P('M80 100Q100 116 150 120',{fill:null,stroke:'#8FE6FA',w:1.2,op:70,glow:['#22C7F0',0.7,4]});
  // nose taper and window bezel
  P('M172 46Q214 34 236 46L240 100Q206 114 176 118Q166 84 172 46Z',{fill:lin(0,'#0A0F1E','#222B47'),stroke:'#FFB45A',w:0.9,glow:['#FF8A1E',0.5,4]});
  P('M180 56Q212 46 228 54L231 94Q208 102 182 108Q174 82 180 56Z',{fill:lin(0,'#0A6B44','#1FD17A','#7DF5B4'),glow:['#1FD17A',0.9,9]});
  P('M188 64Q210 58 222 62L224 84Q206 90 190 94Z',{fill:'#C9FFE2',op:50,blur:4});
  layer('beam');
  P('M200 84L298 36L298 150Z',{fill:lin(0,'#7DF5B4','#1FD17A'),op:42,blur:3});
  P('M200 84L298 70L298 106Z',{fill:'#C9FFE2',op:45,blur:2});
  P('M200 84L298 88',{fill:null,stroke:'#C9FFE2',w:1.6,glow:['#1FD17A',0.9,6]});
  return done('A black glossy pistol-grip barcode scanner with a green-lit window standing in its charging cradle, as in the poster: the cradle, the scanner and its green scan beam are each a layer.',['barcode-scanner'],{cradle:'The steel-and-black charging cradle with its cyan edge light and status lamp.',scanner:'The glossy black scanner: curved grip, domed head and its green-lit window, standing in the cradle.',beam:'The green scan fan that leaves the scanner window as it reads.'});
}

function parcel(){
  const {layer,P,done}=builder('prop-parcel-box',300,230);
  layer('box');
  P('M20 214L240 214L292 190L80 190Z',{fill:'#000000',op:50,blur:7});
  P('M30 100L220 100L275 66L85 62Z',{fill:lin(90,'#1A0F08','#3A2414')});
  P('M30 100L220 100L220 205L30 205Z',{fill:lin(90,'#B07C4E','#946238','#7A4F2C')});
  P('M220 100L275 66L275 166L220 205Z',{fill:lin(0,'#6E4527','#4A2D17')});
  P('M30 112L220 112',{fill:null,stroke:'#D9A774',w:0.8,op:35});
  P('M30 196L220 196',{fill:null,stroke:'#4A2D17',w:1,op:40});
  P('M40 108L150 108L140 150L40 160Z',{fill:'#FFD9A8',op:14,blur:6});
  P('M30 100L30 205',{fill:null,stroke:'#F7A3CF',w:1.2,op:80,glow:['#E04595',0.8,5]});
  P('M275 66L275 166',{fill:null,stroke:'#22C7F0',w:1,op:80,glow:['#22C7F0',0.7,4]});
  P('M30 205L220 205L275 166',{fill:null,stroke:'#22C7F0',w:1,op:55,glow:['#22C7F0',0.6,4]});
  P('M30 100L220 100',{fill:null,stroke:'#E8C79A',w:1,op:70});
  layer('flap-left');
  P('M30 100L125 100L180 64L85 62Z',{fill:lin(45,'#D6A877','#BE8D5B','#A87846'),stroke:'#E8C79A',w:0.8});
  P('M36 98L120 98L172 66L92 64Z',{fill:'#FFFFFF',op:14,blur:4});
  P('M44 92L100 90',{fill:null,stroke:'#8A5A35',w:0.8,op:50});
  P('M30 100L85 62',{fill:null,stroke:'#F7A3CF',w:1.4,glow:['#E04595',0.9,5]});
  layer('flap-right');
  P('M125 100L220 100L275 66L180 64Z',{fill:lin(45,'#C79A68','#B2824F','#966A3B'),stroke:'#E8C79A',w:0.8});
  P('M140 98L216 98L262 70L190 67Z',{fill:'#FFFFFF',op:10,blur:4});
  P('M180 90L240 86',{fill:null,stroke:'#8A5A35',w:0.8,op:50});
  P('M220 100L275 66',{fill:null,stroke:'#F7A3CF',w:1.2,op:85,glow:['#E04595',0.8,4]});
  layer('tape');
  P('M116 100L136 100L191 64L172 64Z',{fill:lin(0,'#D9B36E','#B8924F'),stroke:'#F0D9A8',w:0.6,shadow:[40,0,2,2]});
  P('M116 100L136 100L136 138L116 138Z',{fill:lin(0,'#CDA55F','#A98440'),stroke:'#F0D9A8',w:0.6,shadow:[40,0,2,2]});
  P('M118 102L124 102L180 64',{fill:null,stroke:'#FFF0C8',w:1,op:50});
  return done('A taped corrugated cardboard box in three-quarter view, as in the poster: the box with its open top, two top flaps that fold shut about their hinges, and the tape strip across them.',['cardboard-box'],{box:'The cardboard box body, front and side faces and its dark open top.','flap-left':'The left top flap, hinged along the left top edge, closed at rest.','flap-right':'The right top flap, hinged along the right top edge, closed at rest.',tape:'The brown packing tape across the seam of the closed flaps and down the front.'});
}

function mailer(){
  const {layer,P,E,done}=builder('prop-gold-mailer',340,190);
  const rnd=seeded(11);
  const f=n=>n.toFixed(1);
  layer('mailer');
  const top='M52 38Q176 14 296 32Q326 40 330 70L322 116Q172 152 24 118Q14 76 52 38Z';
  P('M22 150Q172 178 326 136L330 146Q176 188 20 160Z',{fill:'#000000',op:40,blur:9});
  // thin front edge, crimped
  P('M24 118Q172 152 322 116L326 132Q172 170 20 136Z',{fill:lin(90,'#C47A12','#6A3C04'),stroke:'#FFD27A',w:0.6});
  for(let x=34;x<316;x+=14){const y=122+34*Math.sin((x-24)/298*Math.PI)*0.48;P(`M${x} ${f(y+8)}L${x+3} ${f(y+14)}`,{fill:null,stroke:'#FFE27A',w:0.8,op:60});}
  // pillow top face
  P(top,{fill:lin(70,'#FFE27A','#E8A92A','#B47410','#8A5A0C'),stroke:'#FFE9A0',w:1});
  // crimped seams at both ends
  for(let i=0;i<9;i++){P(`M${f(36+i*1.5)} ${f(52+i*7)}L${f(46+i*1.5)} ${f(56+i*7)}`,{fill:null,stroke:i%2?'#FFF0B0':'#6A3C04',w:1.2,op:70});P(`M${f(318-i*1.2)} ${f(48+i*7)}L${f(308-i*1.2)} ${f(53+i*7)}`,{fill:null,stroke:i%2?'#FFF0B0':'#6A3C04',w:1.2,op:70});}
  // foil crinkles: a jittered mesh of triangles sharing edges, denser toward the edges, each lit or shadowed
  const inside=(x,y)=>((x-176)/146)**2+((y-80)/48)**2<0.9;
  const NX=17,NY=7,pts=[];
  const warp=t=>{const s=t*2-1;return 0.5+0.5*Math.sign(s)*Math.abs(s)**0.75;};
  for(let j=0;j<=NY;j++){pts.push([]);for(let i=0;i<=NX;i++){
    const cx=34+warp(i/NX)*298,cy=28+warp(j/NY)*104;
    const edge=Math.max(Math.abs(i/NX*2-1),Math.abs(j/NY*2-1));
    const jit=3+7*(1-edge);
    pts[j].push([cx+(rnd()-0.5)*jit*2,cy+(rnd()-0.5)*jit*1.2]);}}
  const tones=[['#FFF1B0','#FFE27A'],['#FFE27A','#E8A92A'],['#E8A92A','#B8740E'],['#B8740E','#8A5A0C'],['#FFE27A','#B8740E'],['#8A5A0C','#6A3C04'],['#FFF1B0','#E8A92A']];
  const tri=(A,B,C)=>{
    const cx=(A[0]+B[0]+C[0])/3,cy=(A[1]+B[1]+C[1])/3;if(!inside(cx,cy))return;
    const ed=Math.min(1,Math.hypot((cx-176)/146,(cy-80)/48));
    const k=rnd(),calm=ed<0.45&&cx>84&&cx<262;
    const t=calm?tones[1+Math.floor(k*3)]:tones[Math.floor(k*tones.length)];
    P(`M${f(A[0])} ${f(A[1])}L${f(B[0])} ${f(B[1])}L${f(C[0])} ${f(C[1])}Z`,{fill:lin(Math.floor(rnd()*360),t[0],t[1]),stroke:'#6A3C04',w:0.5,op:88});
  };
  for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){
    const a=pts[j][i],b=pts[j][i+1],c=pts[j+1][i+1],d=pts[j+1][i];
    if(rnd()<0.5){tri(a,b,c);tri(a,c,d);}else{tri(a,b,d);tri(b,c,d);}
  }
  // sharp specular glints on facet edges
  for(let n=0;n<26;n++){
    const j=Math.floor(rnd()*NY),i=Math.floor(rnd()*NX),a=pts[j][i],b=pts[j][i+1];
    if(!inside(a[0],a[1])||!inside(b[0],b[1]))continue;
    P(`M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}`,{fill:null,stroke:'#FFFFFF',w:1.1,op:85});
  }
  // broad sheen streaks
  P('M70 44Q130 30 200 34',{fill:null,stroke:'#FFFFFF',w:3,op:50,blur:2});
  P('M230 118Q280 110 312 92',{fill:null,stroke:'#FFF3C8',w:2.5,op:45,blur:2});
  // label lying on the top face in the same perspective
  const lab=(u,v)=>{const x0=104-16*v,x1=246+16*v;return `${f(x0+(x1-x0)*u)} ${f(44+54*v)}`;};
  const q=(u0,v0,u1,v1)=>`M${lab(u0,v0)}L${lab(u1,v0)}L${lab(u1,v1)}L${lab(u0,v1)}Z`;
  P(`M${lab(0,0)}L${lab(1,0)}L${lab(1,1)}L${lab(0,1)}Z`,{fill:'#000000',op:35,blur:3});
  P(q(0,0,1,1),{fill:lin(90,'#FFFFFF','#DDE3EE'),stroke:'#C9D1E2',w:0.8});
  P(`${q(0.06,0.12,0.5,0.17)}${q(0.06,0.24,0.38,0.29)}${q(0.06,0.36,0.58,0.41)}`,{fill:'#2A3350'});
  P(`${q(0.64,0.12,0.94,0.17)}${q(0.64,0.24,0.86,0.29)}`,{fill:'#7482A0'});
  P(`M${lab(0.03,0.5)}L${lab(0.97,0.5)}`,{fill:null,stroke:'#C9D1E2',w:0.8});
  const bw=[2,1,3,1,2,2,1,3,2,1,1,3,1,2,3,1,2,1,2,3,1,1,2,3,1,2,1,2,3,1,2,1,3,2,1,2,1,3,1,2,2,1,3,1,2,1,3,2,1,2,1,3];
  const tot=bw.reduce((a,b)=>a+b*1.1+0.5,0);let u=0.08,d='';
  bw.forEach((w,i)=>{const du=(w*1.1)/tot*0.84;if(i%2==0)d+=q(u,0.58,u+du,0.92);u+=(w*1.1+0.5)/tot*0.84;});
  P(d,{fill:'#0A0F1E'});
  P(`M${lab(0,0)}L${lab(1,0)}L${lab(0.9,0.4)}L${lab(0,0.45)}Z`,{fill:'#FFFFFF',op:28,blur:3});
  layer('scanline');
  P(`M${lab(0.1,0.52)}L${lab(0.1,0.98)}`,{fill:null,stroke:'#FF4040',w:2,glow:['#FF2020',0.95,6]});
  P(`M${lab(0.1,0.56)}L${lab(0.1,0.94)}`,{fill:null,stroke:'#FFD0D0',w:0.8});
  layer('check');
  E(222,46,20,20,{fill:lin(90,'#7DF5B4','#1FD17A'),stroke:'#C9FFE2',w:1,glow:['#1FD17A',0.9,7]});
  P('M227 56L231 60L238 51',{fill:null,stroke:'#05301C',w:2.4});
  return done('A puffy crinkled gold foil mailer lying on a counter in three-quarter view with its white shipping label and barcode, as in the poster: the mailer, a red scan line over the barcode and a green check badge.',['gold-mailer'],{mailer:'The puffy gold foil pouch with crimped seams, thin front edge and its white label and barcode on the top face.',scanline:'A red laser line across the barcode, at its left end at rest.',check:'A small green check badge on the label, shown when the scan succeeds.'});
}

function recipes(){return [scanner(),parcel(),mailer()];}
return recipes();
}

/** Three of the delayed-bag poster's monitors: search (the route lights to the plane), logic (each rule's result pops) and probability (the likely spot moves after a scan). */
function searchLogicProbability() {
// Generator for the three monitor props (route, rules, probability screens). No imports; deterministic.
// helpers for the three monitor props (scratch generator)
const TL=[12,20],TR=[288,46],BR=[288,158],BL=[12,188];
const P=(u,v)=>{const t=[TL[0]+(TR[0]-TL[0])*u,TL[1]+(TR[1]-TL[1])*u],b=[BL[0]+(BR[0]-BL[0])*u,BL[1]+(BR[1]-BL[1])*u];return [t[0]+(b[0]-t[0])*v,t[1]+(b[1]-t[1])*v]};
let FLAT=false;
const G=(u,v)=>FLAT?[u*320,v*200]:P(0.035+0.93*u,0.07+0.86*v);
const f=n=>Math.round(n*10)/10;
const pt=p=>f(p[0])+' '+f(p[1]);
const poly=(pts,close=true)=>'M'+pts.map(pt).join('L')+(close?'Z':'');
const rpoly=(uvs,r=0.035)=>{ // rounded polyline through uv waypoints
  let d='';const n=uvs.length;
  for(let i=0;i<n;i++){
    const c=uvs[i];
    if(i==0){d+='M'+pt(G(...c));continue}
    if(i==n-1){d+='L'+pt(G(...c));continue}
    const a=uvs[i-1],b=uvs[i+1];
    const un=(p,q)=>{const dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy);return [dx/l,dy/l]};
    const u1=un(c,a),u2=un(c,b);
    const s=[c[0]+u1[0]*r,c[1]+u1[1]*r],e=[c[0]+u2[0]*r,c[1]+u2[1]*r];
    d+='L'+pt(G(...s))+'Q'+pt(G(...c))+' '+pt(G(...e));
  }
  return d;
};
const S=[];
const cmd=(command,params={})=>S.push({command,params});
const layer=name=>cmd('layer.new',{name,top:true});
const fillGrad=(angle,stops,kind='linear')=>cmd('paint.setFill',{gradient:{kind,angle,stops:stops.map((c,i)=>({offset:i/(stops.length-1),color:c}))}});
const fill=c=>cmd('paint.setFill',c?{color:c}:{none:true});
const stroke=(c,w,cap='round')=>{cmd('paint.setStroke',c?{color:c}:{none:true});if(c)cmd('stroke.set',{weight:w,cap,join:'round'})};
const glow=(color,opacity,blur)=>cmd('effect.apply',{effect:'stylize.outerGlow',params:{color,opacity,blur}});
const blur=r=>cmd('effect.apply',{effect:'blur.gaussian',params:{radius:r}});
const op=o=>cmd('transparency.set',{opacity:o});
const path=d=>cmd('path.create',{d});
const ell=(c,rx,ry)=>cmd('shape.ellipse',{x:f(c[0]-rx),y:f(c[1]-ry),width:f(rx*2),height:f(ry*2)});
const line=(d,c,w,o)=>{path(d);fill(null);stroke(c,w);if(o!=null)op(o)};
const start=name=>cmd('file.new',{name,width:FLAT?320:300,height:200,units:'Pixels',backgroundContents:'transparent',created:1767225600});
// monitor body: frame, side, glass, edge, reflection
function monitor(){
  const sh=7;
  path(poly([BL,BR,[BR[0],BR[1]+sh],[BL[0],BL[1]+sh]]));fillGrad(90,['#2A3350','#0C1122']);stroke(null);
  path(poly([TR,[TR[0]+4,TR[1]+3],[BR[0]+4,BR[1]+sh-2],BR]));fillGrad(0,['#2A3350','#141A2E']);stroke(null);
  path(poly([TL,TR,BR,BL]));fillGrad(100,['#C9D1E2','#7482A0','#2A3350']);stroke('#141A2E',1);
  path(poly([TL,TR,[TR[0],TR[1]+1.5],[TL[0],TL[1]+1.5]]));fill('#E6ECF8');stroke(null);op(70);
  const g=(u,v)=>P(0.035+0.93*u,0.07+0.86*v);
  path(poly([g(0,0),g(1,0),g(1,1),g(0,1)]));fillGrad(70,['#0A1A33','#060C1C']);stroke('#22C7F0',1.2);glow('#22C7F0',45,3);
  // faint grid
  for(let i=1;i<10;i++){line('M'+pt(G(i/10,0))+'L'+pt(G(i/10,1)),'#22C7F0',0.5,14)}
  for(let i=1;i<6;i++){line('M'+pt(G(0,i/6))+'L'+pt(G(1,i/6)),'#22C7F0',0.5,14)}
  // glass sheen
  path(poly([G(0,0),G(0.55,0),G(0.25,1),G(0,1)]));fill('#FFFFFF');stroke(null);op(5);
}
function glass(){
  path('M0 0L320 0L320 200L0 200Z');fillGrad(70,['#0A1A33','#060C1C']);stroke(null);
  for(let i=1;i<16;i++){line('M'+(i*20)+' 0L'+(i*20)+' 200','#22C7F0',0.5,14)}
  for(let i=1;i<10;i++){line('M0 '+(i*20)+'L320 '+(i*20),'#22C7F0',0.5,14)}
  path('M0 0L190 0L80 200L0 200Z');fill('#FFFFFF');stroke(null);op(5);
  path('M1 1L319 1L319 199L1 199Z');fill(null);stroke('#22C7F0',1.2);glow('#22C7F0',45,3);op(70);
}
const node=(c,r,col='#C9F6FF',gl='#22C7F0')=>{ell(c,r,r*0.9);fillGrad(90,[ '#FFFFFF',col],'radial');stroke('#FFFFFF',1);glow(gl,85,5)};
const finish=(id,description,after,layers)=>({"$schema":"../../contracts/crafted.draft.schema.json",id,description,after,scale:2,steps:[...S,{command:'select.none',params:{}}],layers:Object.fromEntries(layers.map(([l,d])=>[id+'-'+l,{layer:l,description:d}]))});

function routeScreen(flat=false){
FLAT=flat;S.length=0;
const L=[[0.04,0.80],[0.28,0.80],[0.28,0.55],[0.50,0.55],[0.50,0.76],[0.78,0.76],[0.78,0.47]];
const top=[[0.04,0.24],[0.40,0.24],[0.40,0.38],[0.55,0.38],[0.55,0.24],[0.65,0.24]];
const stub=[[0.28,0.55],[0.28,0.40],[0.14,0.40]];
const box=[[0.68,0.08],[0.96,0.08],[0.96,0.46],[0.68,0.46]];
const bx=(a,b)=>G(a,b);
const planePts=()=>{ // plane silhouette in box
  const raw=[[1,0],[0.8,-0.14],[0.2,-0.16],[-0.3,-0.95],[-0.58,-0.95],[-0.45,-0.16],[-0.8,-0.15],[-0.95,-0.48],[-1.08,-0.48],[-1,0],[-1.08,0.48],[-0.95,0.48],[-0.8,0.15],[-0.45,0.16],[-0.58,0.95],[-0.3,0.95],[0.2,0.16],[0.8,0.14]];
  const a=-Math.PI/4,cs=Math.cos(a),sn=Math.sin(a);
  return raw.map(([x,y])=>{const X=x*cs-y*sn,Y=x*sn+y*cs;return G(0.82+X*0.075,0.27+Y*0.115)});
};
const boxPath=()=>poly(box.map(p=>bx(...p)));
const dimRoute=(pts)=>{const d=rpoly(pts);path(d);fill(null);stroke('#3A6AA8',10);op(55);path(d);fill(null);stroke('#0B1B38',7);path(d);fill(null);stroke('#5E8FD0',1);op(60);};
start(flat?'screen-route':'prop-route-screen');
layer('screen');flat?glass():monitor();
dimRoute(top);dimRoute(stub);dimRoute(L);
// arrow head at top lane end
path(poly([G(0.64,0.19),G(0.675,0.24),G(0.64,0.29)]));fill('#5E8FD0');stroke(null);op(70);
// dim plane box
path(boxPath());fillGrad(90,['#10284A','#08142A']);stroke('#3A6AA8',1.6);
path(poly(planePts()));fill('#4A648F');stroke(null);op(60);
// lit segments
const segs=[L.slice(0,3),L.slice(2,5),L.slice(4,7)];
segs.forEach((sg,i)=>{
  layer('route-'+(i+1));
  const d=rpoly(sg);
  path(d);fill(null);stroke('#22C7F0',6);glow('#22C7F0',80,7);
  path(d);fill(null);stroke('#8FE6FA',3);
  path(d);fill(null);stroke('#E8FDFF',1.2);
  node(G(...sg[sg.length-1]),4.4);
});
layer('plane');
path(boxPath());fill('#22C7F0');stroke(null);op(16);
path(boxPath());fill(null);stroke('#8FE6FA',2);glow('#22C7F0',85,7);
path(poly(planePts()));fillGrad(45,['#FFFFFF','#C9F6FF']);stroke('#8FE6FA',0.8);glow('#22C7F0',85,6);
const id=flat?'screen-route':'prop-route-screen';
const layers=[['screen','The steel-framed dark monitor in three-quarter view with the maze of track drawn dim across the glass and the plane in its box at the end, unlit.'],
['route-1','The first stretch of the found route in cyan light, ending in a bright node.'],['route-2','The second stretch of the route, lit, ending in a bright node.'],['route-3','The last stretch of the route up to the plane box, lit, ending in a bright node.'],['plane','The plane box lit: a cyan border and glow with the white plane icon.']];
const recipe=finish(id,flat?"Only what the glass of the route monitor shows, flat and square with no frame, the content of its prop. Layers: screen, route-1..3, plane.":'A steel-framed monitor in three-quarter view, as in the route-search poster: a maze of dim track whose cyan route lights in three stretches to a plane icon in a box. Layers: screen, route-1..3, plane.',['route-screen'],flat?layers.map(([l,t])=>[l,t.replace('The steel-framed dark monitor in three-quarter view with','The flat dark glass with')]):layers);
return recipe;
}

function rulesScreen(flat=false){
FLAT=flat;S.length=0;
const rows=[[0.06,0.30],[0.37,0.61],[0.68,0.92]];
const q=(u0,v0,u1,v1)=>poly([G(u0,v0),G(u1,v0),G(u1,v1),G(u0,v1)]);
const rbox=(u0,v0,u1,v1)=>rpoly([[u0,v0+0.03],[u0,v0],[u0+0.02,v0],[u1,v0],[u1,v1],[u0,v1],[u0,v0+0.03]],0.012)+'Z';
start(flat?'screen-rules':'prop-rules-screen');
layer('screen');flat?glass():monitor();
const resBox=i=>[0.79,rows[i][0]+0.025,0.95,rows[i][1]-0.025];
rows.forEach(([a,b],i)=>{
  const c=(a+b)/2;
  path(q(0.025,a,0.975,b));fillGrad(90,['#0F2850','#0A1A36']);stroke('#2F6AA8',1);
  // bag
  const bw=[0.065,0.175];
  path(poly([G(0.085,a+0.055),G(0.1,a+0.04),G(0.14,a+0.04),G(0.155,a+0.055)]));fill(null);stroke('#B8CCE8',1.6);
  path(q(0.065,a+0.055,0.175,b-0.04));fillGrad(90,['#F2F7FF','#AFC4E4']);stroke('#8FA6CC',0.8);
  path(poly([G(0.065,a+0.055),G(0.175,a+0.055),G(0.175,a+0.085),G(0.065,a+0.085)]));fill('#FFFFFF');stroke(null);op(45);
  line('M'+pt(G(0.095,a+0.075))+'L'+pt(G(0.095,b-0.05)),'#7B93BA',1);
  line('M'+pt(G(0.145,a+0.075))+'L'+pt(G(0.145,b-0.05)),'#7B93BA',1);
  // arrow
  line('M'+pt(G(0.25,c))+'L'+pt(G(0.355,c)),'#E8F0FF',2.6);
  path(poly([G(0.335,c-0.05),G(0.375,c),G(0.335,c+0.05)],false));fill(null);stroke('#E8F0FF',2.6);
  // belt
  const cl=i==0?[[0.45,c+0.06],[0.54,c+0.06],[0.62,c-0.06],[0.73,c-0.06]]:i==1?[[0.45,c],[0.73,c]]:[[0.45,c],[0.56,c]];
  const bd=(pts)=>{const d=rpoly(pts,0.04);path(d);fill(null);stroke('#7482A0',8);path(d);fill(null);stroke('#C9D1E2',5.5);path(d);fill(null);stroke('#3A4766',1.2);op(70);};
  bd(cl);
  if(i==2){bd([[0.56,c],[0.63,c],[0.69,c-0.07],[0.74,c-0.07]]);bd([[0.56,c],[0.63,c],[0.69,c+0.07],[0.74,c+0.07]]);}
  if(i==1){for(let k=0;k<12;k++){const u=0.46+k*0.0235;line('M'+pt(G(u,c-0.045))+'L'+pt(G(u,c+0.045)),'#3A4766',1.1)}}
  // empty result
  path(rbox(...resBox(i)));fillGrad(90,['#10284A','#0A1A36']);stroke('#3A6AA8',1.4);
});
const col={g:['#1FD17A','#7DF5B4','#0C3B2A'],p:['#E04595','#F7A3CF','#4A1634']};
const names=['result-1','result-2','result-3'];
const centers=[];
names.forEach((n,i)=>{
  const k=i==2?col.p:col.g,[u0,v0,u1,v1]=resBox(i),cx=(u0+u1)/2,cy=(v0+v1)/2;
  layer(n);
  path(rbox(u0,v0,u1,v1));fill(k[2]);stroke(null);op(85);
  path(rbox(u0,v0,u1,v1));fill(null);stroke(k[0],2);glow(k[0],85,6);
  const mark=i==2?['M'+pt(G(cx-0.03,cy-0.09))+'L'+pt(G(cx+0.03,cy+0.09)),'M'+pt(G(cx+0.03,cy-0.09))+'L'+pt(G(cx-0.03,cy+0.09))]:['M'+pt(G(cx-0.045,cy+0.0))+'L'+pt(G(cx-0.012,cy+0.09))+'L'+pt(G(cx+0.048,cy-0.09))];
  mark.forEach(d=>{path(d);fill(null);stroke(k[1],4.5);glow(k[0],90,6);path(d);fill(null);stroke('#FFFFFF',1.6)});
  const c=P(0.035+0.93*(0.035+0.93*cx)*0+0,0); // placeholder
  const m=G(cx,cy);centers.push([m[0]/300,m[1]/200]);
});
const id=flat?'screen-rules':'prop-rules-screen';
const layers=[['screen','The steel-framed dark monitor in three-quarter view with three rows, each a bag icon, an arrow and a belt shape, ending in an empty result box.'],['result-1','The first result box lit green with a check.'],['result-2','The second result box lit green with a check.'],['result-3','The third result box lit pink with a cross.']];
const recipe=finish(id,flat?"Only what the glass of the rules monitor shows, flat and square with no frame, the content of its prop. Layers: screen, result-1..3.":'A steel-framed monitor in three-quarter view, as in the routing-rules poster: three rows of bag, arrow and belt shape with result boxes: two green checks and a pink cross. Layers: screen, result-1..3.',['rules-screen'],flat?layers.map(([l,t])=>[l,t.replace('The steel-framed dark monitor in three-quarter view with','The flat dark glass with')]):layers);
return recipe;
}

function probabilityScreen(flat=false){
FLAT=flat;S.length=0;
const R=[[0.04,0.22],[0.40,0.22],[0.40,0.42],[0.12,0.42],[0.12,0.62],[0.60,0.62],[0.60,0.84],[0.30,0.84]];
const dimRoute=(pts)=>{const d=rpoly(pts,0.04);path(d);fill(null);stroke('#5A7FB8',10);op(55);path(d);fill(null);stroke('#0B1B38',7);path(d);fill(null);stroke('#8FAEE0',1);op(55);};
start(flat?'screen-probability':'prop-probability-screen');
layer('screen');flat?glass():monitor();
dimRoute(R);
// chart axes
line('M'+pt(G(0.70,0.18))+'L'+pt(G(0.70,0.86))+'L'+pt(G(0.96,0.86)),'#8FAEE0',1.6,80);
for(let i=1;i<4;i++)line('M'+pt(G(0.70,0.86-i*0.17))+'L'+pt(G(0.96,0.86-i*0.17)),'#5A7FB8',0.6,35);
layer('heat');
const spots=[[0.08,0.22,12],[0.40,0.36,10],[0.12,0.56,11],[0.60,0.64,13],[0.60,0.80,9]];
spots.forEach(([u,v,r])=>{const c=G(u,v);ell(c,r*1.5,r*1.2);fillGrad(90,['#E04595','#E04595'],'radial');stroke(null);op(55);blur(7);ell(c,r*0.8,r*0.65);fill('#FF6FB5');stroke(null);op(60);blur(4);});
// spot
const home=G(0.60,0.80),old=G(0.60,0.64);
layer('spot');
ell(home,12,10);fill('#E04595');stroke(null);op(55);blur(6);
ell(home,6.5,5.6);fillGrad(90,['#FFFFFF','#FFDCEE'],'radial');stroke('#FFDCEE',1);glow('#E04595',95,9);
const dy=Math.round((old[1]-home[1])*10)/10;
layer('bars');
const base=0.86,hs=[0.2,0.34,0.5,0.66],us=[0.73,0.80,0.87,0.94];
hs.forEach((h,i)=>{const u0=us[i]-0.025,u1=us[i]+0.025,v=base-h*0.9+0.04;
 path(poly([G(u0,base-0.02),G(u0,v),G(u1,v),G(u1,base-0.02)]));fillGrad(90,['#F7A3CF','#E04595','#9A2A68']);stroke('#FFDCEE',0.8);glow('#E04595',80,5);
 path(poly([G(u0,v),G(u1,v),G(u1,v+0.02),G(u0,v+0.02)]));fill('#FFFFFF');stroke(null);op(50);});
const bp=G(0.83,base-0.02);
const id=flat?'screen-probability':'prop-probability-screen';
const layers=[['screen','The steel-framed dark monitor in three-quarter view with the dim route and the empty axes of the small chart.'],['heat','The soft magenta heat spots over the route where the object may be.'],['spot','The bright most-likely spot on the route, at its updated place.'],['bars','The magenta bar chart, four bars rising.']];
const recipe=finish(id,flat?"Only what the glass of the probability monitor shows, flat and square with no frame, the content of its prop. Layers: screen, heat, spot, bars.":'A steel-framed monitor in three-quarter view, as in the probability poster: a route with soft magenta heat spots, one bright most-likely spot, and a small magenta bar chart. Layers: screen, heat, spot, bars.',['probability-screen'],flat?layers.map(([l,t])=>[l,t.replace('The steel-framed dark monitor in three-quarter view with','The flat dark glass with')]):layers);
return recipe;
}

function recipes(){return [routeScreen(),rulesScreen(),probabilityScreen(),routeScreen(true),rulesScreen(true),probabilityScreen(true)];}
return recipes();
}

/** Three more of its screens: classification (the x-ray scan sweeps), recognition (the brackets close on the bag) and the language model (the record lights, the reply types). */
function classifyRecogniseReply() {
// Self-contained: recipes() returns the three recipe objects (no imports, deterministic).
const S=[];const p=(command,params={})=>S.push({command,params});
const fill=f=>typeof f==='string'?p('paint.setFill',{color:f}):f===null?p('paint.setFill',{none:true}):p('paint.setFill',{gradient:f});
const lin=(angle,...c)=>({kind:'linear',angle,stops:c.map((x,i)=>({offset:i/(c.length-1),color:x}))});
const rad=(...c)=>({kind:'radial',stops:c.map((x,i)=>({offset:i/(c.length-1),color:x}))});
const stroke=(c,w=1,cap='round')=>{if(c===null)p('paint.setStroke',{none:true});else{p('paint.setStroke',{color:c});p('stroke.set',{weight:w,cap,join:'round'});}};
const op=o=>p('transparency.set',{opacity:o});
const glow=(color,opacity,blur)=>p('effect.apply',{effect:'stylize.outerGlow',params:{color,opacity,blur}});
const blur=r=>p('effect.apply',{effect:'blur.gaussian',params:{radius:r}});
let TX={sx:1,sy:1,cx:0,cy:0,ox:0,oy:0};
const tx=x=>(x-TX.cx)*TX.sx+TX.ox,ty=y=>(y-TX.cy)*TX.sy+TX.oy;
const trd=d=>{let o='',i=0,t=d.match(/[A-Za-z]|-?\d*\.?\d+/g);for(const k of t){if(/[A-Za-z]/.test(k)){o+=k;i=0;}else{o+=(i%2?ty(+k):tx(+k)).toFixed(2)+' ';i++;}}return o.trim();};
const path=(d,f,s,w,extra)=>{p('path.create',{d:trd(d)});fill(f);stroke(s,w);extra&&extra();};
const rect=(x,y,w,h,r,f,s,sw,extra)=>{p('shape.rectangle',{x:tx(x),y:ty(y),width:w*TX.sx,height:h*TX.sy,radius:r*TX.sx});fill(f);stroke(s,sw);extra&&extra();};
const ell=(x,y,w,h,f,s,sw,extra)=>{p('shape.ellipse',{x:tx(x),y:ty(y),width:w*TX.sx,height:h*TX.sy});fill(f);stroke(s,sw);extra&&extra();};
const layer=n=>p('layer.new',{name:n,top:true});
const start=(n,w,h)=>{S.length=0;p('file.new',{name:n,width:w,height:h,units:'Pixels',backgroundContents:'transparent',created:1767225600});};
let OUT=[];
const save=(id,desc,after,layers)=>{p('select.none');const L={};for(const [k,d] of layers)L[`${id}-${k}`]={layer:k,description:d};
 OUT.push({$schema:'../../contracts/crafted.draft.schema.json',id,description:desc,after,scale:2,steps:[...S],layers:L});};
const types=()=>{};
const still={id:'still',label:'The panel stays',type:'light',min:0.9,max:1,home:1};
const lt=(id,label)=>({id,label,type:'light',min:0,max:1,home:1});
const keys=(names,rows)=>rows.map(([at,...v])=>({at,joints:Object.fromEntries(names.map((n,i)=>[n,v[i]]))}));

function recipes(){
// ---------- 1 xray
{start('prop-xray-scan',260,190);
layer('panel');
rect(8,8,244,174,12,lin(90,'#3A4766','#141A2E'),null);
rect(14,14,232,162,9,lin(90,'#0B2447','#050B1C'),'#22C7F0',1,()=>glow('#22C7F0',40,6));
rect(14,14,232,60,9,'#8FE6FA',null,0,()=>{op(5);blur(8)});
// suitcase faint outline
rect(34,44,192,118,14,lin(90,'#0F3A66','#071A38'),'#22C7F0',1.5,()=>{glow('#22C7F0',40,5)});
path('M100 44L100 32Q100 28 104 28L156 28Q160 28 160 32L160 44',null,'#22C7F0',2,()=>glow('#22C7F0',40,4));
rect(34,44,192,118,14,null,'#8FE6FA',0.6,()=>op(60));
rect(44,54,172,98,8,null,'#22C7F0',0.8,()=>op(40));
path('M60 156L60 164M200 156L200 164',null,'#22C7F0',3);
layer('contents');
const G=()=>glow('#22C7F0',85,6);
// shirt 1 (left, big)
path('M52 70L72 62Q85 70 98 62L118 70L128 100L116 104L112 98L112 146L58 146L58 98L54 104L42 100Z',lin(90,'#1B6FB5','#0B3F77'),'#8FE6FA',1.6,G);
path('M72 62Q85 80 98 62',null,'#C9F6FF',1.4);
path('M85 78L85 146M78 100L92 100M78 112L92 112M78 124L92 124',null,'#8FE6FA',0.8,()=>op(70));
// shirt 2 (right top)
path('M140 64L152 58Q162 64 172 58L184 64L192 84L184 88L182 84L182 112L142 112L142 84L140 88L132 84Z',lin(90,'#1B6FB5','#0B3F77'),'#8FE6FA',1.6,G);
path('M152 58Q162 72 172 58',null,'#C9F6FF',1.4);
// shoe
path('M138 140Q140 124 152 122L164 130Q176 134 192 138Q208 142 208 150Q208 154 202 154L144 154Q138 154 138 150Z',lin(90,'#1B6FB5','#0B3F77'),'#8FE6FA',1.6,G);
path('M142 148L206 148M158 132L162 138M166 135L170 141M174 138L178 144',null,'#C9F6FF',1.1);
// corner glows
ell(48,60,90,70,'#22C7F0',null,0,()=>{op(10);blur(14)});
layer('scanline');
rect(18,162,224,4,2,'#C9F6FF',null,0,()=>{glow('#22C7F0',100,10)});
rect(18,158,224,12,6,'#22C7F0',null,0,()=>{op(30);blur(6)});
save('prop-xray-scan','The blue x-ray view of an open suitcase on a dark panel: folded shirts and a shoe in glowing blue outline, and a cyan scan line; layers panel, contents and scanline.',['xray-suitcase'],
 [['panel','Dark panel with the suitcase\'s faint outline.'],['contents','Bright x-ray outlines of two shirts and a shoe.'],['scanline','Cyan scan line with a soft glow, drawn at the bottom edge.']]);
const N=['still','contents','scanline'];
types('prop-xray-scan','Prop: an x-ray scan of a suitcase','An x-ray panel showing a suitcase\'s contents; its run sweeps a scan line down the panel and the contents light up behind it, labelling the scan. Its art is data/crafted/prop-xray-scan.json.',
 [still,{id:'lit',label:'The x-ray contents light',type:'light',min:0,max:1,home:1},{id:'sweep',label:'The scan line sweeps down',type:'prismatic',axis:'y',min:-136,max:4,home:0}].map(j=>j),
 [['panel','still'],['contents','lit'],['scanline','sweep']],
 {label:'The scan line sweeps down and the contents light behind it',seconds:3,keys:keys(['still','lit','sweep'],[[0,1,0.05,-136],[0.1,1,0.1,-130],[0.3,1,0.35,-90],[0.5,1,0.65,-50],[0.7,1,0.9,-14],[0.85,1,1,2],[1,1,1,0]])});}

// ---------- 2 detection
{start('prop-detection-screen',260,190);
layer('panel');
rect(8,10,244,170,14,lin(90,'#3A4766','#141A2E'),null);
rect(13,15,234,160,11,lin(90,'#10264A','#060C1C'),'#22C7F0',1,()=>glow('#22C7F0',40,5));
path('M13 150Q80 128 140 140T247 130L247 164Q247 175 236 175L24 175Q13 175 13 164Z',lin(0,'#E04595','#6A3AC8'),null,0,()=>{op(30);blur(6)});
rect(13,15,234,50,11,'#8FE6FA',null,0,()=>{op(6);blur(8)});
// suitcase
ell(56,142,160,16,'#000000',null,0,()=>{op(55);blur(6)});
// right side face (dark)
path('M192 84L204 64Q210 60 210 68L210 124Q210 130 204 136L192 148Z',lin(0,'#C9931A','#6E4A0B'),null);
// top face (lit)
path('M66 84Q60 84 66 77L84 62Q88 58 94 58L198 58Q208 58 204 66L192 80Q190 84 184 84Z',lin(90,'#FFE98F','#FAD24C'),null);
for(const x of [92,112,132,152,172])path(`M${x} 60L${x-12} 82`,null,'#B8820F',1.3,()=>op(55));
// front face
rect(62,82,130,66,9,lin(90,'#FCDA5C','#EDB927','#C9931A'),null,0);
for(const x of [76,92,108,124,140,156,172]){path(`M${x} 88L${x} 142`,null,'#8A610F',2,()=>op(35));path(`M${x+2} 88L${x+2} 142`,null,'#FFF3B0',1,()=>op(45));}
// side ribs
for(const [x,y1,y2] of [[196,82,142],[202,78,134]])path(`M${x} ${y1}L${x} ${y2}`,null,'#8A610F',1.4,()=>op(40));
// navy strap round the middle (front + side)
path('M62 104L192 104L208 86L208 94L192 112L62 112Z',lin(90,'#3A4766','#1B2440','#141A2E'),null);
path('M62 105L192 105L207 88',null,'#7482A0',0.8,()=>op(70));
// handle
path('M122 60Q122 44 135 44Q148 44 148 60',null,'#141A2E',6,()=>{});
path('M123 58Q123 47 135 47Q147 47 147 58',null,'#5B6A8C',1.6,()=>op(90));
// side carry handle on the left end
rect(52,110,10,18,4,lin(0,'#3A4766','#141A2E'),null,0);
// gloss
path('M70 88L116 88L86 142L70 142Z','#FFFFFF',null,0,()=>{op(16);blur(3)});
path('M64 84L190 84',null,'#FFF8CC',1.4,()=>op(80));
ell(76,90,44,7,'#FFFFFF',null,0,()=>{op(28);blur(3)});
// wheels
rect(66,142,16,10,4,lin(90,'#3A4766','#0A0F1E'),null,0);rect(172,142,16,10,4,lin(90,'#3A4766','#0A0F1E'),null,0);
rect(196,138,10,8,3,lin(90,'#2A3350','#0A0F1E'),null,0);
path('M70 144L78 144M176 144L184 144',null,'#8FA0C4',1,()=>op(70));
// tag string and tag
path('M146 56Q166 70 182 95',null,'#F4F6FF',1.2,()=>op(85));
path('M172 96L190 94L194 142L176 144Z',lin(0,'#FFFFFF','#DDE4F5'),'#9AA8C8',0.6,()=>p('effect.apply',{effect:'stylize.dropShadow',params:{opacity:45,x:2,y:3,blur:3,color:'#000000'}}));
path('M176 112L192 110.5M176 124L192 122.5',null,'#E04595',4);
path('M177 104L188 103M177 132L190 130.5M177 138L186 137',null,'#9AA8C8',1.2);
// magenta rim from the brackets' light
path('M210 68L210 124Q210 130 204 136L192 148',null,'#E04595',1.6,()=>{glow('#E04595',80,5);op(80)});
path('M204 64Q208 60 210 68',null,'#F7A3CF',1.2,()=>{op(80)});
path('M62 90L62 140',null,'#E04595',1,()=>{op(40)});
layer('brackets');
const B=()=>glow('#E04595',90,6);
const bw=2.6;
path('M42 48L42 30L62 30',null,'#F7A3CF',bw,B);
path('M218 30L238 30L238 48',null,'#F7A3CF',bw,B);
path('M42 142L42 160L62 160',null,'#F7A3CF',bw,B);
path('M218 160L238 160L238 142',null,'#F7A3CF',bw,B);
path('M42 48L42 30L62 30M218 30L238 30L238 48M42 142L42 160L62 160M218 160L238 160L238 142',null,'#FFDCEE',0.8);
layer('lock');
rect(36,24,208,142,6,null,'#E04595',6,()=>{op(55);blur(7)});
rect(40,28,200,134,4,'#E04595',null,0,()=>{op(10);blur(10)});
save('prop-detection-screen','A glass detection panel showing the yellow suitcase with its tag, framed by four pink corner brackets and a pink lock glow; layers panel, brackets and lock.',['detection-screen'],
 [['panel','Dark glass panel with the yellow suitcase and its tag.'],['brackets','Four pink corner brackets round the suitcase.'],['lock','Pink glow round the brackets when the detection locks.']]);
types('prop-detection-screen','Prop: a camera detection screen','A glass screen with a yellow suitcase; its run closes four pink brackets from wide onto the bag, overshoots, settles, then flashes the lock glow. Its art is data/crafted/prop-detection-screen.json.',
 [still,{id:'close',label:'The brackets close in on the bag',type:'scale',at:['w * 0.5','h * 0.5'],min:0.8,max:1.5,home:1},{id:'locked',label:'The lock glow flashes',type:'light',min:0,max:1,home:1}],
 [['panel','still'],['brackets','close'],['lock','locked']],
 {label:'Brackets close in, overshoot, settle, then the lock glow flashes',seconds:2.6,keys:keys(['still','close','locked'],[[0,1,1.35,0],[0.45,1,0.94,0],[0.6,1,1.03,0],[0.7,1,1,0.9],[0.8,1,1,0.3],[0.9,1,1,0.8],[1,1,1,1]])});}

// ---------- 3 tracking
{start('prop-tracking-screen',340,200);
layer('screen');
rect(6,10,328,180,10,lin(90,'#7482A0','#2A3350','#141A2E'),null);
rect(12,16,316,168,7,lin(90,'#0C2142','#050B1C'),'#22C7F0',1,()=>glow('#22C7F0',45,5));
rect(20,24,300,152,5,null,'#22C7F0',0.6,()=>op(50));
rect(24,28,108,144,5,'#0E2A55','#22C7F0',0.9);
// bag icon
rect(60,38,28,20,4,'#E8EEFF',null);path('M68 38L68 34L80 34L80 38',null,'#E8EEFF',2);path('M60 46L88 46',null,'#7482A0',1);
// timeline
path('M74 66L74 148',null,'#3A6FB5',2);
for(const y of [86,110,134]){ell(68,y-6,12,12,'#0A1A33','#3A6FB5',1.6);
 path(`M90 ${y-3}L120 ${y-3}`,null,'#3A5A8A',2.4);path(`M90 ${y+5}L108 ${y+5}`,null,'#3A5A8A',2.4);}
// bubble empty
const bub='M156 44Q156 40 160 40L304 40Q308 40 308 44L308 118Q308 122 304 122L270 122L284 140L252 122L160 122Q156 122 156 118Z';
path(bub,lin(90,'#2B4A7C','#1A3358'),'#8FB0E8',1.2);
for(const [n,y] of [[1,86],[2,110],[3,134]]){
 layer('node-'+n);
 ell(68,y-6,12,12,lin(90,'#C9F6FF','#22C7F0'),'#8FE6FA',1.6,()=>glow('#22C7F0',90,6));
 path(`M90 ${y-3}L120 ${y-3}`,null,'#E8EEFF',2.4,()=>glow('#8FE6FA',50,3));path(`M90 ${y+5}L108 ${y+5}`,null,'#C9D1E2',2.4);
 if(n<3)path(`M74 ${y+6}L74 ${y+18}`,null,'#8FE6FA',2,()=>glow('#22C7F0',80,4));
}
for(const [n,y,x2] of [[1,56,296],[2,72,296],[3,88,296],[4,104,246]]){layer('reply-'+n);path(`M168 ${y}L${x2} ${y}`,null,'#E8EEFF',4,()=>glow('#8FE6FA',40,3));}
save('prop-tracking-screen','A tracking monitor: a bag icon over a three-node timeline with a line of record each, beside a speech bubble of four reply lines; layers screen, node-1 to node-3 and reply.',['tracking-screen'],
 [['screen','Monitor frame, glass, timeline, dim nodes and the empty speech bubble.'],['node-1','First timeline node lit, with its record line.'],['node-2','Second timeline node lit, with its record line.'],['node-3','Third timeline node lit, with its record line.'],['reply-1','Reply line 1.'],['reply-2','Reply line 2.'],['reply-3','Reply line 3.'],['reply-4','Reply line 4, shorter.']]);
const J=['still','n1','n2','n3','r1','r2','r3','r4'];
types('prop-tracking-screen','Prop: a tracking monitor drafting a reply','A monitor with a tracking timeline beside a speech bubble; its run lights the record nodes top to bottom, then types the reply lines in one by one. Its art is data/crafted/prop-tracking-screen.json.',
 [still,lt('n1','Record node 1 lights'),lt('n2','Record node 2 lights'),lt('n3','Record node 3 lights'),lt('r1','Reply line 1 types in'),lt('r2','Reply line 2 types in'),lt('r3','Reply line 3 types in'),lt('r4','Reply line 4 types in')],
 [['screen','still'],['node-1','n1'],['node-2','n2'],['node-3','n3'],['reply-1','r1'],['reply-2','r2'],['reply-3','r3'],['reply-4','r4']],
 {label:'Record nodes light top to bottom, then the reply types in',seconds:3.6,keys:keys(J,[[0,1,0,0,0,0,0,0,0],[0.08,1,0,0,0,0,0,0,0],[0.18,1,1,0,0,0,0,0,0],[0.3,1,1,1,0,0,0,0,0],[0.42,1,1,1,1,0,0,0,0],[0.52,1,1,1,1,1,0,0,0],[0.64,1,1,1,1,1,1,0,0],[0.76,1,1,1,1,1,1,1,0],[0.88,1,1,1,1,1,1,1,1],[1,1,1,1,1,1,1,1,1]])});
}

// ================= front-on screens (320 x 200, no frame)
{start('screen-xray',320,200);TX={sx:1,sy:1,cx:0,cy:0,ox:0,oy:0};
layer('panel');
rect(0,0,320,200,0,lin(90,'#0A1A33','#060C1C'),null,0);
rect(0,0,320,70,0,'#8FE6FA',null,0,()=>{op(5);blur(10)});
rect(30,40,260,146,16,lin(90,'#0F3A66','#071A38'),'#22C7F0',1.6,()=>glow('#22C7F0',40,5));
path('M126 40L126 24Q126 20 130 20L190 20Q194 20 194 24L194 40',null,'#22C7F0',2.2,()=>glow('#22C7F0',40,4));
rect(30,40,260,146,16,null,'#8FE6FA',0.7,()=>op(60));
rect(42,52,236,122,9,null,'#22C7F0',0.8,()=>op(40));
path('M62 178L62 190M258 178L258 190',null,'#22C7F0',3);
layer('contents');
TX={sx:1.2,sy:1.25,cx:42,cy:58,ox:62,oy:56};
const G=()=>glow('#22C7F0',85,6);
path('M52 70L72 62Q85 70 98 62L118 70L128 100L116 104L112 98L112 146L58 146L58 98L54 104L42 100Z',lin(90,'#1B6FB5','#0B3F77'),'#8FE6FA',1.6,G);
path('M72 62Q85 80 98 62',null,'#C9F6FF',1.4);
path('M85 78L85 146M78 100L92 100M78 112L92 112M78 124L92 124',null,'#8FE6FA',0.8,()=>op(70));
path('M140 64L152 58Q162 64 172 58L184 64L192 84L184 88L182 84L182 112L142 112L142 84L140 88L132 84Z',lin(90,'#1B6FB5','#0B3F77'),'#8FE6FA',1.6,G);
path('M152 58Q162 72 172 58',null,'#C9F6FF',1.4);
path('M138 140Q140 124 152 122L164 130Q176 134 192 138Q208 142 208 150Q208 154 202 154L144 154Q138 154 138 150Z',lin(90,'#1B6FB5','#0B3F77'),'#8FE6FA',1.6,G);
path('M142 148L206 148M158 132L162 138M166 135L170 141M174 138L178 144',null,'#C9F6FF',1.1);
ell(48,60,90,70,'#22C7F0',null,0,()=>{op(10);blur(14)});
TX={sx:1,sy:1,cx:0,cy:0,ox:0,oy:0};
layer('scanline');
rect(8,12,304,4,2,'#C9F6FF',null,0,()=>{glow('#22C7F0',100,10)});
rect(8,8,304,12,6,'#22C7F0',null,0,()=>{op(30);blur(6)});
save('screen-xray','Front-on glass of an x-ray screen: the suitcase outline, shirts and shoe in blue light and a cyan scan line drawn at the top; no frame. Layers panel, contents and scanline.',['xray-suitcase'],
 [['panel','Dark glass with the suitcase\'s faint outline.'],['contents','Bright x-ray outlines of two shirts and a shoe.'],['scanline','Cyan scan line with soft glow, at the top where the sweep starts.']]);}

{start('screen-detection',320,200);TX={sx:1,sy:1,cx:0,cy:0,ox:0,oy:0};
layer('panel');
rect(0,0,320,200,0,lin(90,'#0A1A33','#060C1C'),null,0);
path('M0 160Q80 136 160 150T320 140L320 200L0 200Z',lin(0,'#E04595','#6A3AC8'),null,0,()=>{op(30);blur(6)});
rect(0,0,320,60,0,'#8FE6FA',null,0,()=>{op(6);blur(8)});
TX={sx:1.25,sy:1.25,cx:131,cy:100,ox:160,oy:100};
// suitcase
ell(56,142,160,16,'#000000',null,0,()=>{op(55);blur(6)});
// right side face (dark)
path('M192 84L204 64Q210 60 210 68L210 124Q210 130 204 136L192 148Z',lin(0,'#C9931A','#6E4A0B'),null);
// top face (lit)
path('M66 84Q60 84 66 77L84 62Q88 58 94 58L198 58Q208 58 204 66L192 80Q190 84 184 84Z',lin(90,'#FFE98F','#FAD24C'),null);
for(const x of [92,112,132,152,172])path(`M${x} 60L${x-12} 82`,null,'#B8820F',1.3,()=>op(55));
// front face
rect(62,82,130,66,9,lin(90,'#FCDA5C','#EDB927','#C9931A'),null,0);
for(const x of [76,92,108,124,140,156,172]){path(`M${x} 88L${x} 142`,null,'#8A610F',2,()=>op(35));path(`M${x+2} 88L${x+2} 142`,null,'#FFF3B0',1,()=>op(45));}
// side ribs
for(const [x,y1,y2] of [[196,82,142],[202,78,134]])path(`M${x} ${y1}L${x} ${y2}`,null,'#8A610F',1.4,()=>op(40));
// navy strap round the middle (front + side)
path('M62 104L192 104L208 86L208 94L192 112L62 112Z',lin(90,'#3A4766','#1B2440','#141A2E'),null);
path('M62 105L192 105L207 88',null,'#7482A0',0.8,()=>op(70));
// handle
path('M122 60Q122 44 135 44Q148 44 148 60',null,'#141A2E',6,()=>{});
path('M123 58Q123 47 135 47Q147 47 147 58',null,'#5B6A8C',1.6,()=>op(90));
// side carry handle on the left end
rect(52,110,10,18,4,lin(0,'#3A4766','#141A2E'),null,0);
// gloss
path('M70 88L116 88L86 142L70 142Z','#FFFFFF',null,0,()=>{op(16);blur(3)});
path('M64 84L190 84',null,'#FFF8CC',1.4,()=>op(80));
ell(76,90,44,7,'#FFFFFF',null,0,()=>{op(28);blur(3)});
// wheels
rect(66,142,16,10,4,lin(90,'#3A4766','#0A0F1E'),null,0);rect(172,142,16,10,4,lin(90,'#3A4766','#0A0F1E'),null,0);
rect(196,138,10,8,3,lin(90,'#2A3350','#0A0F1E'),null,0);
path('M70 144L78 144M176 144L184 144',null,'#8FA0C4',1,()=>op(70));
// tag string and tag
path('M146 56Q166 70 182 95',null,'#F4F6FF',1.2,()=>op(85));
path('M172 96L190 94L194 142L176 144Z',lin(0,'#FFFFFF','#DDE4F5'),'#9AA8C8',0.6,()=>p('effect.apply',{effect:'stylize.dropShadow',params:{opacity:45,x:2,y:3,blur:3,color:'#000000'}}));
path('M176 112L192 110.5M176 124L192 122.5',null,'#E04595',4);
path('M177 104L188 103M177 132L190 130.5M177 138L186 137',null,'#9AA8C8',1.2);
// magenta rim from the brackets' light
path('M210 68L210 124Q210 130 204 136L192 148',null,'#E04595',1.6,()=>{glow('#E04595',80,5);op(80)});
path('M204 64Q208 60 210 68',null,'#F7A3CF',1.2,()=>{op(80)});
path('M62 90L62 140',null,'#E04595',1,()=>{op(40)});
TX={sx:1,sy:1,cx:0,cy:0,ox:0,oy:0};
layer('brackets');
const B2=()=>glow('#E04595',90,6);
const bd='M30 50L30 22L58 22M262 22L290 22L290 50M30 150L30 178L58 178M262 178L290 178L290 150';
path('M30 50L30 22L58 22',null,'#F7A3CF',2.8,B2);path('M262 22L290 22L290 50',null,'#F7A3CF',2.8,B2);
path('M30 150L30 178L58 178',null,'#F7A3CF',2.8,B2);path('M262 178L290 178L290 150',null,'#F7A3CF',2.8,B2);
path(bd,null,'#FFDCEE',0.9);
layer('lock');
rect(24,16,272,168,6,null,'#E04595',6,()=>{op(55);blur(7)});
rect(30,22,260,156,4,'#E04595',null,0,()=>{op(10);blur(10)});
save('screen-detection','Front-on glass of a detection screen: the yellow suitcase with its tag, four pink corner brackets and a pink lock glow; no frame. Layers panel, brackets and lock.',['detection-screen'],
 [['panel','Dark glass with the yellow suitcase and its tag.'],['brackets','Four pink corner brackets round the suitcase.'],['lock','Pink glow round the brackets when the detection locks.']]);}

{start('screen-tracking',320,200);TX={sx:1,sy:1,cx:0,cy:0,ox:0,oy:0};
layer('screen');
rect(0,0,320,200,0,lin(90,'#0A1A33','#060C1C'),null,0);
rect(10,10,300,180,6,null,'#22C7F0',0.7,()=>op(45));
rect(18,18,112,164,6,'#0E2A55','#22C7F0',1);
rect(56,28,36,26,5,'#E8EEFF',null,0);path('M66 28L66 23L82 23L82 28',null,'#E8EEFF',2.4);path('M56 40L92 40',null,'#7482A0',1.2);
path('M74 66L74 170',null,'#3A6FB5',2.4);
for(const y of [92,122,152]){ell(66,y-8,16,16,'#0A1A33','#3A6FB5',1.8);
 path(`M94 ${y-4}L122 ${y-4}`,null,'#3A5A8A',3);path(`M94 ${y+6}L112 ${y+6}`,null,'#3A5A8A',3);}
path('M148 32Q148 28 152 28L304 28Q308 28 308 32L308 142Q308 146 304 146L274 146L290 172L248 146L152 146Q148 146 148 142Z',lin(90,'#2B4A7C','#1A3358'),'#8FB0E8',1.4);
for(const [n,y] of [[1,92],[2,122],[3,152]]){
 layer('node-'+n);
 ell(66,y-8,16,16,lin(90,'#C9F6FF','#22C7F0'),'#8FE6FA',1.8,()=>glow('#22C7F0',90,6));
 path(`M94 ${y-4}L122 ${y-4}`,null,'#E8EEFF',3,()=>glow('#8FE6FA',50,3));path(`M94 ${y+6}L112 ${y+6}`,null,'#C9D1E2',3);
 if(n<3)path(`M74 ${y+8}L74 ${y+22}`,null,'#8FE6FA',2.4,()=>glow('#22C7F0',80,4));
}
for(const [n,y,x2] of [[1,52,292],[2,76,292],[3,100,292],[4,124,236]]){layer('reply-'+n);path(`M164 ${y}L${x2} ${y}`,null,'#E8EEFF',5,()=>glow('#8FE6FA',40,3));}
save('screen-tracking','Front-on glass of a tracking monitor: a bag icon over a three-node timeline with records, beside a speech bubble of four reply lines; no frame. Layers screen, node-1 to node-3, reply-1 to reply-4.',['tracking-screen'],
 [['screen','Glass, timeline, dim nodes and the empty speech bubble.'],['node-1','First timeline node lit, with its record line.'],['node-2','Second timeline node lit, with its record line.'],['node-3','Third timeline node lit, with its record line.'],['reply-1','Reply line 1.'],['reply-2','Reply line 2.'],['reply-3','Reply line 3.'],['reply-4','Reply line 4, shorter.']]);}

return OUT;
}
return recipes();
}

const recipes = [...machines(), ...workshop(), ...packing(), ...searchLogicProbability(), ...classifyRecogniseReply()];
const dir = process.argv[2] ?? path.join(DESIGN, 'data/crafted');
fs.mkdirSync(dir, { recursive: true });
for (const r of recipes) fs.writeFileSync(path.join(dir, `${r.id}.json`), `${JSON.stringify(r, null, 1)}\n`);
console.log(`${recipes.length} recipes written into ${dir}: ${recipes.map((r) => r.id).join(', ')}`);
