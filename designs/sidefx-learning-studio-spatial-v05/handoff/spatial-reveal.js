/* One reveal session, two projections. Prototype presentation state only. */
(() => {
  'use strict';
  const scenes = window.SFXSpatialScenes || [];
  if (!scenes.length || !document.getElementById('spatialStage')) return;
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icons = {
    cube:'<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9Z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9M8 5.3l8 4.5"/>',
    diagram:'<rect x="8" y="2" width="8" height="6" rx="1"/><rect x="2" y="16" width="7" height="6" rx="1"/><rect x="15" y="16" width="7" height="6" rx="1"/><path d="M12 8v4M5.5 16v-4h13v4"/>',
    layers:'<path d="m12 3 9 5-9 5-9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
    play:'<path d="m8 5 11 7-11 7Z"/>',pause:'<path d="M8 5v14M16 5v14"/>',
    back:'<path d="m14 6-6 6 6 6"/>',next:'<path d="m10 6 6 6-6 6"/>',
    reset:'<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',
    top:'<path d="m12 4 9 8-9 8-9-8Z"/><path d="M12 8v8m-4-4h8"/>',
    expand:'<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>',
    cloud:'<path d="M6 18a5 5 0 0 1-1-10 7 7 0 0 1 13-1 5.5 5.5 0 0 1 0 11Z"/>',
    database:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
    shield:'<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z"/><path d="m8 12 3 3 5-6"/>'
  };
  const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.cube}</svg>`;
  document.querySelectorAll('[data-icon]').forEach(e => e.innerHTML=icon(e.dataset.icon));
  const query = new URLSearchParams(location.search);
  const initial = scenes.find(s => s.id===query.get('scene')) || scenes[0];
  const state = {
    scenarioId:initial.id, renderMode:query.get('mode')==='3d'?'3d':'2d', lens:'circuit',
    selectedId:initial.steps[0].sourceNodeId || initial.nodes[0].id, step:0,
    playing:false, speed:1, explode:.25, compare:false
  };
  let renderer=null, timer=null, rendering=false, currentSource=null, lastScene=null;
  const remembered=new Map();
  const importedModels=new Set();
  const scene=()=>scenes.find(s=>s.id===state.scenarioId);
  const activeStep=()=>scene().steps[state.step];
  const node=()=>scene().nodes.find(n=>n.id===state.selectedId) || scene().nodes[0];
  const routeActive=()=>location.hash.split('+')[0]==='#compare';
  function notify(){window.dispatchEvent(new CustomEvent('sfx:reveal-state',{detail:{...state,activeNodeIds:[...(activeStep().activeNodeIds||[])],sourceFile:node().source?.file}}));}
  function selectNode(id,{focus=false}={}) {
    if(!scene().nodes.some(n=>n.id===id))return;
    state.selectedId=id;render();if(focus && renderer && state.renderMode==='3d')renderer.focusNode(id);notify();
  }
  function setStep(step,follow=true){
    state.step=Math.max(0,Math.min(scene().steps.length-1,step));
    if(follow && activeStep().sourceNodeId)state.selectedId=activeStep().sourceNodeId;
    if(state.step===scene().steps.length-1 && state.playing)pause();
    render();notify();
  }
  function pause(){state.playing=false;clearTimeout(timer);timer=null;render();}
  function schedule(){clearTimeout(timer);if(!state.playing)return;timer=setTimeout(()=>{if(!routeActive()||document.hidden){schedule();return;}setStep(state.step+1);schedule();},3000/state.speed);}
  function play(){if(state.playing){pause();notify();return;}if(state.step>=scene().steps.length-1)setStep(0);state.playing=true;render();schedule();notify();}
  function setMode(mode){state.renderMode=mode;render();if(renderer)requestAnimationFrame(()=>renderer.resize());notify();}
  function switchScene(id){
    const next=scenes.find(s=>s.id===id);if(!next)return;
    remembered.set(state.scenarioId,{step:state.step,selectedId:state.selectedId});pause();
    state.scenarioId=id;const prior=remembered.get(id);state.step=prior?.step||0;
    state.selectedId=prior?.selectedId||next.steps[0].sourceNodeId||next.nodes[0].id;state.compare=false;
    $('modelStatus').textContent='';render();notify();
  }
  function ensureRenderer(){
    if(renderer)return true;
    try{
      if(!window.SFXSpatialRenderer)throw new Error('The 3D renderer did not load.');
      renderer=new window.SFXSpatialRenderer($('spatialStage'),{onSelect:id=>selectNode(id),onError:error=>{
        $('modelStatus').textContent=`3D is unavailable in this browser: ${String(error?.message||error)}. Your diagram, source and playback are still available.`;
      }});
      if(!renderer.supported){renderer.dispose?.();renderer=null;state.renderMode='2d';return false;}
      return true;
    }catch(error){
      $('modelStatus').textContent=`3D is unavailable in this browser: ${error.message}. You can continue in 2D.`;
      state.renderMode='2d';return false;
    }
  }
  function renderTabs(){
    const glyphs=['cube','database','cloud','shield'];
    $('scenarioTabs').innerHTML=scenes.map((s,i)=>`<button class="scenario-tab" role="tab" type="button" data-scene="${esc(s.id)}" aria-selected="${s.id===state.scenarioId}" aria-controls="revealViewport"><span class="tab-glyph">${icon(glyphs[i])}</span>${esc(s.tabTitle||(['Spring approval','Settlement','GKE release','Enterprise patching'][i]||s.title))}</button>`).join('');
    $('scenarioTabs').querySelectorAll('[data-scene]').forEach(b=>b.onclick=()=>switchScene(b.dataset.scene));
  }
  function renderInspector(){
    const n=node(), source=n.source||{file:'Scene declaration',language:'json',origin:'Scenario model',code:JSON.stringify({id:n.id,kind:n.kind,layer:n.layer},null,2),explanation:n.detail};
    currentSource=source;$('selectedKind').textContent=`${n.kind} / ${scene().layers.find(l=>l.id===n.layer)?.label||n.layer}`;
    $('selectedTitle').textContent=n.label;$('selectedDetail').textContent=n.detail;$('selectedIdentity').textContent=n.id;
    $('sourceFile').textContent=source.file;$('sourceLanguage').textContent=source.language||'source';
    const lines=String(source.code||'').split('\n');
    $('sourceCode').innerHTML=lines.map((l,i)=>`<span class="source-line"><span class="source-line-number">${source.lineNumbers?.[i]??(Number.isInteger(source.lineStart)?source.lineStart+i:i+1)}</span>${esc(l)}</span>`).join('');
    $('sourceOrigin').textContent=source.origin||scene().sourceLabel;$('sourceExplanation').textContent=source.explanation||'';
    $('selectionStatus').textContent=(activeStep().activeNodeIds||[]).includes(n.id)?'CURRENT STEP':'SELECTED';
    const relatedIds=new Set(scene().edges.filter(e=>e.from===n.id||e.to===n.id).flatMap(e=>[e.from,e.to]).filter(id=>id!==n.id));
    $('relatedNodes').innerHTML=scene().nodes.filter(item=>relatedIds.has(item.id)).map(item=>`<button type="button" data-related="${esc(item.id)}">${esc(item.label)}</button>`).join('')||'<span class="subtle">No declared connections</span>';
    $('relatedNodes').querySelectorAll('[data-related]').forEach(b=>b.onclick=()=>selectNode(b.dataset.related));
  }
  function renderLegacyComparison(){
    const old=window.SFXLegacyFlow;
    if(!old){renderDiagram();return;}
    const selected=state.selectedId;
    const lane=(rows,label,title,tone)=>`<article class="flow-lane"><div class="flow-lane-heading"><span class="flow-type ${tone}">${label}</span><h3>${title}</h3></div><div class="flow-steps">${rows.map(([name,detail],i)=>`<button type="button" class="flow-step ${i<=state.step?'reached':''} ${tone==='caution'&&i>=3?'issue':''} ${scene().steps[i]?.sourceNodeId===selected?'selected':''}" data-flow-step="${i}"><span class="num">${i+1}</span><span><strong>${esc(name)}</strong><p>${esc(detail)}</p></span></button>`).join('')}</div></article>`;
    $('diagramStage').innerHTML=`<div class="legacy-comparison">${lane(old.a,'EXISTING IMPLEMENTATION','A · Explicit transaction','passed')}${lane(old.b,'HYPOTHETICAL REFACTOR','B · Private helper','caution')}</div>`;
    $('diagramStage').querySelectorAll('[data-flow-step]').forEach(b=>b.onclick=()=>setStep(Number(b.dataset.flowStep)));
  }
  function diagramPositions(){
    const s=scene(),map=new Map(),layers=s.layers;
    layers.forEach((layer,li)=>{
      const members=s.nodes.filter(n=>n.layer===layer.id);
      members.forEach((n,i)=>map.set(n.id,{x:80+(i+.5)*(740/Math.max(1,members.length)),y:62+li*104,layer:li}));
    });
    s.nodes.filter(n=>!map.has(n.id)).forEach((n,i)=>map.set(n.id,{x:150+i*190,y:410,layer:3}));
    if(state.lens==='infrastructure'){
      const ordered=[...s.nodes].sort((a,b)=>(a.physicalPosition||a.position)[0]-(b.physicalPosition||b.position)[0]);
      const rows=Math.ceil(ordered.length/3);
      for(let column=0;column<3;column++){
        const members=ordered.slice(column*rows,(column+1)*rows).sort((a,b)=>(a.physicalPosition||a.position)[2]-(b.physicalPosition||b.position)[2]);
        members.forEach((n,i)=>map.set(n.id,{x:160+column*280,y:70+(i+.5)*(300/Math.max(1,members.length)),layer:column}));
      }
    }
    return map;
  }
  function renderDiagram(){
    const s=scene(),positions=diagramPositions(),current=activeStep();
    const activeNodes=new Set(current.activeNodeIds||[]),activeEdges=new Set(current.activeEdgeIds||[]);
    const layers=state.lens==='circuit'?s.layers.map((l,i)=>`<rect x="10" y="${12+i*104}" width="860" height="95" rx="10" fill="${esc(l.color||'#586792')}" fill-opacity=".055" stroke="${esc(l.color||'#586792')}" stroke-opacity=".16"/><text class="diagram-layer-label" x="25" y="${31+i*104}">${esc(l.label.toUpperCase())}</text>`).join(''):'';
    const edges=s.edges.map(e=>{
      const a=positions.get(e.from),b=positions.get(e.to);if(!a||!b)return'';
      let d;if(a.layer===b.layer&&state.lens==='circuit'){
        const dir=b.x>a.x?1:-1;d=`M${a.x+dir*75},${a.y} C${a.x+dir*110},${a.y-30} ${b.x-dir*110},${b.y-30} ${b.x-dir*75},${b.y}`;
      }else{const sign=b.y>=a.y?1:-1;d=`M${a.x},${a.y+sign*27} C${a.x},${(a.y+b.y)/2} ${b.x},${(a.y+b.y)/2} ${b.x},${b.y-sign*28}`;}
      return`<path class="diagram-link ${e.step<=state.step?'reached':''} ${activeEdges.has(e.id)?'active':''}" d="${d}" marker-end="url(#reveal-arrow)"/>`;
    }).join('');
    const nodes=s.nodes.map(n=>{
      const p=positions.get(n.id),selected=n.id===state.selectedId,active=activeNodes.has(n.id),color=n.color||'#8b93f0';
      return`<g class="diagram-node" tabindex="0" role="button" aria-label="Reveal ${esc(n.label)}" aria-pressed="${selected}" data-diagram-node="${esc(n.id)}" transform="translate(${p.x-76},${p.y-27})"><rect width="152" height="54" rx="7" fill="${selected?'#242c47':active?'#1b273d':'#111c2c'}" stroke="${selected?'#c0c6ff':active?color:'#354360'}" stroke-width="${selected?2:1}"/><rect x="0" y="9" width="3" height="35" rx="1" fill="${esc(color)}"/><text class="node-title" x="13" y="23">${esc(n.label.length>20?n.label.slice(0,19)+'…':n.label)}</text><text class="node-kind" x="13" y="40">${esc(n.kind)}</text>${active?'<circle cx="139" cy="39" r="3" fill="#9dafff"/>':''}</g>`;
    }).join('');
    $('diagramStage').innerHTML=`<svg class="diagram-svg" viewBox="0 0 880 440" role="group" aria-label="${esc(s.title)} component diagram"><defs><marker id="reveal-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 10 5 0 10Z" fill="#91a2c6"/></marker></defs>${layers}${edges}${nodes}</svg>`;
    $('diagramStage').querySelectorAll('[data-diagram-node]').forEach(el=>{el.onclick=()=>selectNode(el.dataset.diagramNode);el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectNode(el.dataset.diagramNode);}};});
  }
  function renderTimeline(){
    const s=scene(),current=activeStep();
    $('flowCount').textContent=`Step ${state.step+1} / ${s.steps.length}`;$('flowBack').disabled=state.step===0;$('flowNext').disabled=state.step===s.steps.length-1;
    $('revealPlayLabel').textContent=state.playing?'Pause':'Play flow';$('revealPlay').querySelector('[data-icon]').innerHTML=icon(state.playing?'pause':'play');
    $('timelineTrack').style.gridTemplateColumns=`repeat(${s.steps.length},minmax(0,1fr))`;
    $('timelineTrack').innerHTML=s.steps.map((step,i)=>`<button class="timeline-step ${i<=state.step?'reached':''}" type="button" ${i===state.step?'aria-current="step"':''} data-step="${i}"><b>${String(i+1).padStart(2,'0')}</b>${esc(step.title)}</button>`).join('');
    $('timelineTrack').querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{pause();setStep(Number(b.dataset.step));});
    $('stepNumber').textContent=String(state.step+1).padStart(2,'0');$('stepTitle').textContent=current.title;$('flowExplanation').textContent=current.explanation;
  }
  function render(){
    if(rendering)return;rendering=true;
    const focused=document.activeElement;
    const focusAttribute=['data-scene','data-step','data-select-node','data-diagram-node','data-related'].find(name=>focused?.hasAttribute?.(name));
    const focusValue=focusAttribute?focused.getAttribute(focusAttribute):null;
    try{
      const s=scene(),current=activeStep();
      $('revealQuestion').textContent=s.question;$('revealSceneName').textContent=s.title;$('revealProvenance').textContent=s.sourceLabel||'Teaching model';
      const lessonTarget=s.id==='spring-approval'?'#lesson':s.id==='enterprise-patching'?'SPATIAL-REVEAL-HANDOFF.md':s.sourcePath;
      const lessonLabel=s.id==='spring-approval'?'Open the original lesson':s.id==='enterprise-patching'?'Read the scenario notes':'Read the source lab';
      for(const id of ['revealLessonLink','revealFooterSource']){$(id).href=lessonTarget;$(id).textContent=lessonLabel;$(id).target=lessonTarget.startsWith('#')?'_self':'_blank';$(id).rel='noopener';}
      if(state.renderMode==='3d')ensureRenderer();
      const is3d=state.renderMode==='3d';
      $('spatialStage').hidden=!is3d;$('diagramStage').hidden=is3d;
      $('reveal2d').setAttribute('aria-pressed',String(!is3d));$('reveal3d').setAttribute('aria-pressed',String(is3d));
      $('lensCircuit').setAttribute('aria-pressed',String(state.lens==='circuit'));$('lensInfrastructure').setAttribute('aria-pressed',String(state.lens==='infrastructure'));
      $('viewportLabel').textContent=state.lens==='circuit'?(is3d?'Execution in space':'Declared flow'):'Infrastructure relationships';
      $('revealSceneCaption').textContent=is3d?'SPATIAL MODEL / SAME COMPONENT IDs':'DIAGRAM / SAME COMPONENT IDs';
      $('revealNavHint').textContent=is3d?'Drag to orbit · Scroll to zoom · Select a model':'Select a component · Follow its source and connections';
      $('explodeControl').hidden=!is3d;$('cameraIso').hidden=!is3d;$('cameraTop').hidden=!is3d;$('cameraReset').hidden=!is3d;
      $('focusModel').disabled=!is3d;$('focusModel').textContent=is3d?'Focus model':'View in 3D';$('focusModel').disabled=false;
      $('importModel').hidden=!is3d;$('toggleComparison').hidden=s.id!=='spring-approval';
      $('resetModel').hidden=!is3d||!importedModels.has(state.selectedId);
      $('toggleComparison').textContent=state.compare?'Show component diagram':'Compare the refactor';$('toggleComparison').setAttribute('aria-pressed',String(state.compare));
      $('sceneLegend').innerHTML=s.layers.map(l=>`<span><i style="--legend-color:${esc(l.color||'#8b93f0')}"></i>${esc(l.label)}</span>`).join('');
      $('revealViewport').classList.toggle('paused',!state.playing);
      if(!is3d){if(state.compare&&s.id==='spring-approval')renderLegacyComparison();else renderDiagram();}
      if(renderer){
        if(lastScene!==s.id){renderer.setScene(s);lastScene=s.id;renderer.setCamera('isometric');}
        renderer.setState({...state,activeNodeIds:current.activeNodeIds||[],activeEdgeIds:current.activeEdgeIds||[],visible:is3d&&routeActive()});
        if(is3d)requestAnimationFrame(()=>renderer.resize());
      }
      renderTabs();renderInspector();renderTimeline();
      $('revealNodeList').innerHTML=s.nodes.map(n=>`<button type="button" data-select-node="${esc(n.id)}" aria-pressed="${n.id===state.selectedId}">${esc(n.label)}</button>`).join('');
      $('revealNodeList').querySelectorAll('[data-select-node]').forEach(b=>b.onclick=()=>selectNode(b.dataset.selectNode));
      $('revealFooterOrigin').textContent=/synthetic/i.test(s.status)?'Synthetic enterprise scenario · one identity across every view.':'One component identity connects diagram, model, source and playback.';
      if(focusAttribute&&!focused.isConnected){const replacement=[...document.querySelectorAll(`[${focusAttribute}]`)].find(el=>el.getAttribute(focusAttribute)===focusValue);replacement?.focus({preventScroll:true});}
    }finally{rendering=false;}
  }
  $('reveal2d').onclick=()=>setMode('2d');$('reveal3d').onclick=()=>setMode('3d');
  $('lensCircuit').onclick=()=>{state.lens='circuit';render();notify();};$('lensInfrastructure').onclick=()=>{state.lens='infrastructure';render();notify();};
  $('flowBack').onclick=()=>{pause();setStep(state.step-1);};$('flowNext').onclick=()=>{pause();setStep(state.step+1);};$('flowReset').onclick=()=>{pause();setStep(0);};$('revealPlay').onclick=play;
  $('playbackSpeed').onchange=e=>{state.speed=Number(e.target.value);if(state.playing)schedule();notify();};
  $('explodeRange').oninput=e=>{state.explode=Number(e.target.value)/100;$('explodeValue').textContent=`${e.target.value}%`;if(renderer)renderer.setState({...state});notify();};
  $('cameraIso').onclick=()=>renderer?.setCamera('isometric');$('cameraTop').onclick=()=>renderer?.setCamera('top');$('cameraReset').onclick=()=>renderer?.setCamera('isometric');
  $('focusModel').onclick=()=>{if(state.renderMode!=='3d')setMode('3d');renderer?.focusNode(state.selectedId);};
  $('toggleComparison').onclick=()=>{state.compare=!state.compare;if(state.compare)state.renderMode='2d';render();notify();};
  $('expandViewport').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.querySelector('.reveal-viewport-card').requestFullscreen();}catch{$('modelStatus').textContent='Full-screen is not available here. Orbit and zoom remain available in the viewport.';}};
  document.addEventListener('fullscreenchange',()=>{const card=document.querySelector('.reveal-viewport-card');$('revealViewport').style.height=document.fullscreenElement?'calc(100vh - 155px)':'';card.style.width=document.fullscreenElement?'100%':'';renderer?.resize();});
  $('expandSource').onclick=()=>{$('dialogSourceTitle').textContent=currentSource.file;$('dialogSourceOrigin').textContent=currentSource.origin;$('dialogSourceCode').textContent=currentSource.code;$('dialogSourceMeaning').textContent=currentSource.explanation;$('sourceDialog').showModal();};
  $('closeSourceDialog').onclick=()=>$('sourceDialog').close();
  $('importModel').onclick=()=>{
    if(!renderer?.importGLB){$('modelStatus').textContent='This preview uses built-in component models. The scene manifest links future GLB assets to the same component IDs.';return;}
    $('modelFile').click();
  };
  $('resetModel').onclick=()=>{renderer?.clearModel(state.selectedId);importedModels.delete(state.selectedId);$('modelStatus').textContent=`The built-in model for ${node().label} is restored.`;render();};
  $('modelFile').onchange=async e=>{
    const file=e.target.files?.[0];if(!file)return;const targetScene=state.scenarioId,targetId=state.selectedId,targetName=node().label;
    try{if(file.size>25*1024*1024)throw new Error('Choose a GLB file smaller than 25 MB.');
      $('modelStatus').textContent=`Loading ${file.name} for ${targetName}…`;
      const bytes=await file.arrayBuffer();if(state.scenarioId!==targetScene)throw new Error('The scene changed. Select the intended component and load the model again.');
      const result=await renderer.importGLB(bytes,targetId);
      importedModels.add(targetId);$('resetModel').hidden=state.selectedId!==targetId||state.renderMode!=='3d';
      $('modelStatus').textContent=`${file.name} is bound to ${targetName}. Selection, source and playback keep the same identity.${result?.meshCount?` ${result.meshCount} mesh parts loaded.`:''}${result?.texturesIgnored?' Geometry and base colors are shown; texture images are not loaded in this preview.':''}`;
      renderer.focusNode(targetId);
    }catch(error){$('modelStatus').textContent=`Model could not be loaded: ${error.message}`;}finally{e.target.value='';}
  };
  $('exportScene').onclick=()=>{
    const payload={schema:'sidefx.learning.spatial-reveal/1',status:'design-preview',scene:scene(),session:{...state,playing:false},modelBindingRule:'scene.nodes[].id maps diagram, model, source and playback. Imported model bytes are session-local and are not included.'};
    const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=`sidefx-${state.scenarioId}-reveal.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  window.addEventListener('sfx:route',()=>{if(!routeActive())pause();if(renderer)renderer.setState({...state,visible:routeActive()&&state.renderMode==='3d'});if(routeActive()){render();renderer?.resize();}});
  window.addEventListener('hashchange',()=>{if(routeActive())render();else pause();});
  window.addEventListener('sfx:term-selected',e=>{const map={Transactional:'spring-approve',NotSupported:'spring-approve',TransactionTemplate:'spring-transaction-template',RequiresNew:'spring-transaction-template',PreAuthorize:'spring-method-security',Service:'spring-approve',final:'spring-transaction-template',private:'spring-approve'};const target=map[e.detail.key];if(target){if(state.scenarioId!=='spring-approval')switchScene('spring-approval');selectNode(target);}});
  window.SFXReveal=Object.freeze({getState:()=>JSON.parse(JSON.stringify(state)),getScene:()=>JSON.parse(JSON.stringify(scene())),setMode,selectNode,setStep,switchScene,play,pause,activate:render});
  render();notify();
})();
