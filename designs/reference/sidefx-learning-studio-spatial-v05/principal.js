/* Learning Studio v0.2 design-only interactions. This is not the website runtime. */
(() => {
  'use strict';
  const data = window.SFXLearningDesignData;
  if (!data) { console.warn('Design-data bridge not found'); return; }
  const stages = data.principal.stages;
  const competency = data.principal.competencies;
  const demos = data.principal.demonstrations;
  const cases = data.cases.cases;
  const el = id => document.getElementById(id);
  const node = (name, cls, text) => { const n = document.createElement(name); if (cls) n.className = cls; if (text!==undefined) n.textContent = text; return n; };
  const fill = (parent, ...children) => { parent.replaceChildren(...children); return parent; };

  // 01: The principal path is the authority spine; it is not a generic progress meter.
  let stageIndex=0;
  const stageDetail=el('stageDetail');
  function drawStage(index) {
    stageIndex=index;
    document.querySelectorAll('[data-stage]').forEach(b=>{ const active=Number(b.dataset.stage)===index;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active)); });
    const s=stages[index], wrap=node('div','stage-content'), kicker=node('div','stage-label',s.id + ' · PROGRESSION');
    const h=node('h2','',s.label), p=node('p','',s.outcome), proof=node('div','stage-proof');
    proof.append(node('strong','','WHAT MUST BE PRODUCED'),node('p','',s.evidence));
    const caut=node('div','stage-guard');caut.append(node('strong','','FAILURE OF THE STAGE'),node('p','',s.guardrail));
    const row=node('div','stage-cells');row.append(proof,caut);
    wrap.append(kicker,h,p,row);fill(stageDetail,wrap);
  }
  document.querySelectorAll('[data-stage]').forEach(b=>b.addEventListener('click',()=>drawStage(Number(b.dataset.stage))));drawStage(0);
  const grid=el('competencyGrid');
  for (const c of competency) {
    const card=node('article','competency-card');card.append(node('small','',c.id),node('h3','',c.title),node('p','',c.question));
    const warning=node('p','anti','TRAP · '+c.antiPattern);card.append(warning);grid.append(card);
  }
  const demoGrid=el('demoGrid');
  for (const d of demos) {
    const card=node('article','demo-card');const meta=node('div','demo-meta');meta.append(node('span','',d.id+' · '+d.competencies.join(' / ')),node('span','', 'DESIGN ONLY'));
    card.append(meta,node('h3','',d.title),node('p','',d.expectedOutcome),node('div','demo-proof', 'PROOF · '+d.proofRequired));demoGrid.append(card);
  }

  // 02: Case-backed resilience clinic. Source facts are curated and versioned in incident-cases.json.
  function drawCase(id) {
    document.querySelectorAll('[data-case]').forEach(b=>{const active=b.dataset.case===id;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
    const c=cases.find(c=>c.id===id);if(!c)return;
    const fact=node('div','case-fact-inner');fact.append(node('div','stage-label',c.type==='hypothetical-composite'?'HYPOTHETICAL COMPOSITE':'HISTORICAL EVIDENCE · '+c.date),node('h2','',c.title),node('p','',c.fact));fill(el('caseFact'),fact);
    el('caseQuestion').textContent=c.prompt;el('caseExperience').textContent='PROMISED EXPERIENCE · '+c.businessExperience;el('caseUnknown').textContent=c.uncertainty;
    fill(el('caseEvidence'),...c.requiredEvidence.map(s=>node('li','',s)));
    const sources=el('caseSources');sources.replaceChildren();c.sources.forEach((url,i)=>{const a=node('a','','Source '+(i+1)+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';sources.append(a)});
    document.querySelectorAll('input[name="incidentAnswer"]').forEach(x=>x.checked=false);const feedback=el('incidentFeedback');feedback.textContent='';feedback.className='feedback';
  }
  document.querySelectorAll('[data-case]').forEach(b=>b.addEventListener('click',()=>drawCase(b.dataset.case)));
  drawCase('R-01');
  el('checkIncident').addEventListener('click',()=>{const answer=document.querySelector('input[name="incidentAnswer"]:checked')?.value;const feedback=el('incidentFeedback');feedback.className='feedback';
    if (!answer) {feedback.textContent='Choose a claim to evaluate.';return;}
    if(answer==='b'){feedback.classList.add('good');feedback.textContent='Correct. Historical evidence establishes a bounded observation; proposed remediation still needs a proof of effect, scope and limits. This does not award a competency.';}
    else{feedback.classList.add('bad');feedback.textContent='Unsupported. Neither one incident nor one healthy process establishes that a preferred architecture would prevent failure or fulfill the user promise. Separate verified fact from design hypothesis.';}
  });

  // 03: Modernization is an evidence-based choice, not a preselected pattern.
  const decisions={
    keep:{name:'Preserve and repair in place',benefit:'Avoids unnecessary migration cost and preserves already approved operating procedures.',risk:'May retain expensive coupled change or an unsafe unsupported runtime. Must check upgrade viability and support horizon.',evidence:'A current exposure/operability baseline; supported patch path; observed SLO; cost of ongoing maintenance; migration trigger.',hold:'Hold if the legacy runtime cannot meet a nonnegotiable security or compatibility obligation.'},
    slice:{name:'Bounded replacement behind a stable read contract',benefit:'Limits the first cutover, permits shadow comparisons, and preserves provider optionality.',risk:'Temporary dual reads, translation logic and data-model divergence can increase complexity; parity must be demonstrated.',evidence:'Source-of-truth declaration, representative/adversarial fixtures, shadow diff, canary/rollback, auth parity, ownership.',hold:'Hold if read-side business meaning or authorization cannot be preserved while switching the provider.'},
    rewrite:{name:'Broader replacement',benefit:'May be necessary when there is no safe supported legacy substrate or when an integrated, nonseparable boundary fails mandatory obligations.',risk:'High coordination and migration scope; potential data, security and release risk across many teams.',evidence:'Failure of smaller alternatives, whole-domain migration inventory, acceptance/differential corpus, cross-team execution plan, exit and rollback.',hold:'Hold if current behavior, data-of-record and delivery constraints are not mapped and proven.'},
    hold:{name:'Insufficient evidence — no admission',benefit:'Protects the product from speculative commitments and preserves the option to investigate.',risk:'Current reliability/security burden continues during investigation; urgent fixes cannot wait indefinitely.',evidence:'A named missing fact, time-bounded observation or mitigation, accountable owner and decision-revisit condition.',hold:'Maintain containment/security obligations while gathering data; “hold” is not permission to ignore an active threat.'}
  };
  document.querySelectorAll('[data-decision]').forEach(b=>b.addEventListener('click',()=>{const id=b.dataset.decision,d=decisions[id];document.querySelectorAll('[data-decision]').forEach(x=>{const active=x===b;x.classList.toggle('active',active);x.setAttribute('aria-pressed',String(active))});
    const box=el('modernOutcome');const wrap=node('div','modern-selection');wrap.append(node('div','stage-label','DESIGN ALTERNATIVE · '+id.toUpperCase()),node('h3','',d.name));
    for(const [title,val] of [['POTENTIAL BENEFIT',d.benefit],['COST / RISK',d.risk],['PROOF REQUIRED',d.evidence],['HOLD CONDITION',d.hold]]){const sec=node('div','modern-eval');sec.append(node('strong','',title),node('p','',val));wrap.append(sec)}
    wrap.append(node('p','uncertainty','Reasoned candidate evaluation only. No deployment, shadow traffic, test or runtime evidence occurred in this prototype.'));fill(box,wrap);
  }));
  const milestones=[
    ['Establish the baseline','Trace one true customer journey, its source of record, identities, current failure cases and measured constraints before changing architecture.'],
    ['Pin the compatibility contract','Declare domain meaning, auth, source of truth, ordering/precision rules and refused/ambiguous outcomes; write negative fixtures.'],
    ['Run an authorized shadow comparison','Evaluate read-only results on representative fixtures. Preserve divergence as evidence, never assume both sides agree or replicate a side effect.'],
    ['Gate the progressive switch','Canary one bounded cohort; define SLI/abort and quick rollback, including late data and degraded providers. A successful HTTP reply is not the experience.'],
    ['Review and promote—or hold','Produce receipts and decision, counterevidence, support ownership and a second-consumer adoption plan; withhold broad cutover if evidence is incomplete.']
  ];
  function setMilestone(index){document.querySelectorAll('[data-milestone]').forEach(x=>{const active=Number(x.dataset.milestone)===index;x.classList.toggle('active',active);x.setAttribute('aria-pressed',String(active));});
    const wrap=node('div','milestone-text');wrap.append(node('div','stage-label','GATE '+String(index+1)+' / 5'),node('h3','',milestones[index][0]),node('p','',milestones[index][1]));fill(el('milestoneDetail'),wrap);
  }
  document.querySelectorAll('[data-milestone]').forEach(b=>b.addEventListener('click',()=>setMilestone(Number(b.dataset.milestone))));setMilestone(0);

  // 04: Review board tracks *presence of claimed artifacts*, not competence or qualification.
  const dims=data.principal.rubric.dimensions, checklist=el('reviewChecklist');
  dims.forEach((d,i)=>{const label=node('label','review-checkbox');const box=node('input');box.type='checkbox';box.name='artifact-'+d.id;box.value=d.id;const content=node('span','review-copy');content.append(node('small','',d.id+(i<6?' · CRITICAL':' · REQUIRED REVIEW')),node('strong','',d.name),node('span','',d.required));label.append(box,content);checklist.append(label);});
  function updateReview(){const checks=[...checklist.querySelectorAll('input[type="checkbox"]')];const marked=checks.filter(c=>c.checked);el('reviewCount').textContent=String(marked.length);
    const missing=checks.filter(c=>!c.checked).map(c=>c.value), disp=el('reviewDisposition');
    if(missing.length){disp.textContent='HELD · Missing claimed materials: '+missing.join(', ');disp.dataset.status='held';}
    else{disp.textContent='READY FOR HUMAN REVIEW · All categories claimed; no evidence inspected or competency awarded';disp.dataset.status='review';}
  }
  checklist.addEventListener('change',updateReview);el('resetReview').addEventListener('click',()=>{checklist.querySelectorAll('input').forEach(i=>i.checked=false);updateReview()});updateReview();
})();
