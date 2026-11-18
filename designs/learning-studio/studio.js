/* SideFX Learning Studio — design prototype only. No API, local storage, identity or execution. */
(() => {
  'use strict';
  const modules = [
    ['00','Orientation: Follow a Real Request','Source topology, execution authority, reading tests','M00 · FOUNDATION','From HTTP request to SideFX Host output'],
    ['01','Java 21 Semantics & Spring IoC','Records, final, dependency injection, bean creation','M01 · LANGUAGE','Trace an injected bean from constructor to use'],
    ['02','Spring MVC & Delivery Contracts','Controllers, argument binding, Thymeleaf, error surfaces','M02 · WEB','Follow POST /interactions from form to service'],
    ['03','Identity, Sessions & Method Security','Filter chains, authentication, CSRF, owner scoping','M03 · SECURITY','Show why a direct unauthorized service call fails'],
    ['04','JDBC, Transactions & Remote Effects','JdbcClient, propagation, idempotency, uncertain status','M04 · CONSISTENCY','Compare explicit transaction with private self-call'],
    ['05','Host Integration, Timeouts & Streaming','RestClient, retries, SSE, cancellation and boundaries','M05 · INTEGRATION','Predict admission on lost HTTP response'],
    ['06','Modulith, Tests & Architectural Pressure','Spring Modulith, JUnit, MockMvc, integration proof','M06 · CONFORMANCE','Find an illegal module dependency'],
    ['07','Observability, Configuration & JavaFX','Actuator, Micrometer, profiles, task executors','M07 · OPERATIONS','Separate JVM readiness from SideFX Host availability'],
    ['08','Capstone: Govern an Enterprise Change','Contract, failure, design alternatives and evidence','M08 · CAPSTONE','Produce an architecture review with proof boundaries']
  ];
  const syllabus = document.getElementById('syllabus');
  modules.forEach(([num,title,detail,theme,lab]) => {
    const el = document.createElement('article'); el.className = 'module';
    const n = document.createElement('span'); n.className='number'; n.textContent=num;
    const body=document.createElement('div'); const b=document.createElement('strong'); b.textContent=title; const p=document.createElement('p');p.textContent=detail;
    const a=document.createElement('a');a.href=num==='04'?'#lesson':'#course';a.textContent=num==='04'?'Open worked lab →':'Design syllabus ↗';body.append(b,p,a);
    const aside=document.createElement('span');aside.className='theme';aside.textContent=theme;el.append(n,body,aside);syllabus.append(el);
  });
  const terms = {
    final:{kind:'Java language',title:'final',meaning:'On a field, final prevents reassignment of that field after initialization. It does not automatically make the referenced object immutable.',here:'The WorkbenchService.transactions field keeps the same TransactionTemplate reference throughout the service object\'s lifetime.',caution:'Do not equate “final reference” with thread safety or immutable internal state.',example:'private final TransactionTemplate transactions;'},
    private:{kind:'Java access modifier',title:'private',meaning:'Restricts member access to the enclosing class (with Java nestmate access rules). It does not make code secure against all reflective or runtime mechanisms.',here:'The actual transactions field is private. The hypothetical private helper is important because proxy-based @Transactional advice cannot intercept the internal self-call.',caution:'Private is not an authorization boundary. Spring Security belongs at an actual advised boundary.',example:'private void claimSubmission(...) { ... }'},
    Service:{kind:'Spring stereotype',title:'@Service',meaning:'Marks a class as a service component eligible for component scanning; the application context manages its instance and dependencies.',here:'WorkbenchService is a Spring-managed service used by web and desktop delivery surfaces.',caution:'@Service does not itself make a method transactional, authenticated, or distributed.',example:'@Service\npublic class WorkbenchService { ... }'},
    PreAuthorize:{kind:'Spring Security',title:'@PreAuthorize',meaning:'Declares a method-authorization expression evaluated through method-security interception when the advised method is reached through the Spring proxy.',here:'The class-level rule requires the workbench authority for externally invoked service methods.',caution:'Self-invocation can bypass method-security advice as well. Do not confuse authentication with transaction success.',example:'@PreAuthorize("hasAuthority(\'workbench\')")'},
    TransactionTemplate:{kind:'Spring transaction API',title:'TransactionTemplate',meaning:'Programmatic Spring transaction demarcation. executeWithoutResult runs its callback under the configured transaction propagation and commits or rolls back when the callback exits.',here:'The approval workflow uses a template that starts a fresh local transaction for the SUBMITTING claim before calling the remote Host.',caution:'The template coordinates local transactional resources, not the remote HTTP side effect.',example:'transactions.executeWithoutResult(tx -> { updateClaim(); });'},
    RequiresNew:{kind:'Spring propagation',title:'PROPAGATION_REQUIRES_NEW',meaning:'Requires a new independent physical transaction at the transaction-manager boundary; an existing participating transaction is suspended where supported.',here:'The configured TransactionTemplate commits each local claim/write independently of the outer approval call.',caution:'This guarantee requires an actual invocation through transaction infrastructure; annotating a private helper does not create it.',example:'setPropagationBehavior(PROPAGATION_REQUIRES_NEW);'},
    Transactional:{kind:'Spring AOP / transactions',title:'@Transactional',meaning:'Declarative transactional metadata interpreted by Spring transaction advice on eligible calls through its proxy (assuming standard proxy mode and an available manager).',here:'The actual public approve method declares NOT_SUPPORTED, so its remote operation is not enclosed by an ambient local Spring transaction.',caution:'A method annotation is metadata, not an execution receipt. Private methods and this.method() self-calls bypass proxy-based advice.',example:'@Transactional(propagation = Propagation.NOT_SUPPORTED)'},
    NotSupported:{kind:'Spring propagation',title:'Propagation.NOT_SUPPORTED',meaning:'Executes the advised method non-transactionally and suspends an existing transaction if one is present and the manager supports suspension.',here:'An external invocation of WorkbenchService.approve() does not keep a local transaction open during Host admission.',caution:'It does not prohibit explicitly starting a new transaction inside the method with TransactionTemplate.',example:'@Transactional(propagation = Propagation.NOT_SUPPORTED)'},
  };
  function showInsight(key){const info=terms[key];if(!info)return;
    document.querySelectorAll('.code .token').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.term===key)));
    const pane=document.getElementById('insightContent');pane.textContent='';
    const wrap=document.createElement('div');wrap.className='insight-content';
    const kind=document.createElement('div');kind.className='flavor';kind.textContent=info.kind;
    const title=document.createElement('h3');title.textContent=info.title;
    wrap.append(kind,title);
    for(const [head,txt] of [['DEFINITION',info.meaning],['IN THIS REPOSITORY',info.here],['ARCHITECTURAL TRAP',info.caution],['SYNTAX',info.example]]){
      const h=document.createElement('h4');h.textContent=head;const p=document.createElement('p');if(head==='SYNTAX'){const code=document.createElement('code');code.style.whiteSpace='pre-wrap';code.textContent=txt;p.append(code)}else p.textContent=txt;wrap.append(h,p);
    }
    pane.append(wrap);document.querySelector('.insight').classList.add('is-open');
  }
  document.querySelectorAll('[data-term]').forEach(el=>el.addEventListener('click',()=>showInsight(el.dataset.term)));
  const reset=()=>{document.getElementById('insightContent').innerHTML='<div class="insight-empty">↗<h3>Select a symbol</h3><p>Choose <code>final</code>, <code>@Transactional</code>, <code>@PreAuthorize</code> or another highlighted term. The explanation will connect language syntax to the exact code context.</p></div>';document.querySelectorAll('.code .token').forEach(b=>b.setAttribute('aria-pressed','false'));document.querySelector('.insight').classList.remove('is-open')};
  document.getElementById('resetInsight').addEventListener('click',reset);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){reset();document.getElementById('side').classList.remove('visible')}});
  const flowA=[
    ['External invocation','WorkbenchService bean reference is called'],
    ['Method security','Proxy advice checks workbench authority'],
    ['Outer transaction rule','NOT_SUPPORTED: no ambient local transaction'],
    ['Explicit local claim','TransactionTemplate(REQUIRES_NEW) commits SUBMITTING'],
    ['Remote admission','HostGateway sends one admitRun attempt'],
    ['Retain the disposition','Fresh local transaction records ADMITTED / REFUSED / UNCERTAIN']
  ];
  const flowB=[
    ['External invocation','WorkbenchService bean reference is called'],
    ['Method security','Proxy advice checks workbench authority'],
    ['Outer transaction rule','NOT_SUPPORTED: no ambient local transaction'],
    ['Private self-call','this.claimSubmission() does not pass through the proxy'],
    ['Missing advice','REQUIRES_NEW annotation is not intercepted here'],
    ['Remote admission risk','No proven independent claim transaction before admitRun']
  ];
  let step=0;
  function drawFlow(){document.getElementById('flowCount').textContent=`Step ${step+1} / ${flowA.length}`;
    for(const [arr,id,issueAt] of [[flowA,'flowA',-1],[flowB,'flowB',3]]){
      const host=document.getElementById(id);host.textContent='';arr.forEach(([title,detail],i)=>{const row=document.createElement('div');row.className='flow-step'+(i<=step?' reached':'')+(issueAt!==-1&&i>=issueAt?' issue':'');const n=document.createElement('span');n.className='num';n.textContent=String(i+1);const body=document.createElement('div'),b=document.createElement('strong'),p=document.createElement('p');b.textContent=title;p.textContent=detail;body.append(b,p);row.append(n,body);host.append(row)})
    }
    const reasons=['Both paths begin at the same external Spring-managed bean reference.','External proxy advice can enforce the class-level workbench authorization.','NOT_SUPPORTED keeps the outer invocation outside an ambient local transaction.','The designs diverge: TransactionTemplate executes the first claim inside a new transaction. The private self-call does not go through advice.','The real template commits the claim before HTTP. The refactor has no Spring transaction advice for the helper.','A lost remote answer must not be treated as a rollback. In the actual implementation, outcome recording uses another explicit transaction.'];
    document.getElementById('flowExplanation').textContent=reasons[step];document.getElementById('flowBack').disabled=step===0;document.getElementById('flowNext').disabled=step===flowA.length-1;
  }
  document.getElementById('flowBack').addEventListener('click',()=>{step=Math.max(0,step-1);drawFlow()});document.getElementById('flowNext').addEventListener('click',()=>{step=Math.min(flowA.length-1,step+1);drawFlow()});document.getElementById('flowReset').addEventListener('click',()=>{step=0;drawFlow()});drawFlow();
  document.getElementById('checkPrediction').addEventListener('click',()=>{const val=document.querySelector('input[name="prediction"]:checked')?.value;const el=document.getElementById('predictionFeedback');el.className='feedback';if(!val){el.textContent='Select a prediction first.';return}if(val==='no'){el.classList.add('good');el.textContent='Correct. The internal call bypasses transactional proxy advice. The helper annotation alone supplies no new transaction.'}else{el.classList.add('bad');el.textContent='Reconsider the call topology. A private self-call bypasses Spring proxy advice; NOT_SUPPORTED does not forbid an explicitly created new transaction.'}});
  document.getElementById('submitQuiz').addEventListener('click',()=>{const val=document.querySelector('input[name="quiz"]:checked')?.value;const el=document.getElementById('quizFeedback');el.className='feedback';if(!val){el.textContent='Choose an answer first.';return}if(val==='b'){el.classList.add('good');el.textContent='Correct. The proxy is the boundary. The private helper is not intercepted, while the outer externally invoked method can still be secured.'}else{el.classList.add('bad');el.textContent='Not quite. The key is that this.claimSubmission() bypasses transactional advice. Spring cannot roll back a remote HTTP effect with the local database manager.'}});
  document.getElementById('reviewAnswer').addEventListener('click',()=>{const rubric=document.getElementById('rubric');rubric.hidden=!rubric.hidden});
  document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{const tab=b.dataset.tab;document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('[data-lesson-tab]').forEach(x=>x.hidden=x.dataset.lessonTab!==tab)}));
  document.getElementById('learningTree').addEventListener('click',()=>{const el=document.getElementById('learningTree');const open=el.getAttribute('aria-expanded')==='true';el.setAttribute('aria-expanded',String(!open));document.getElementById('learningChildren').hidden=open;document.getElementById('treeChev').textContent=open?'›':'⌄'});
  document.getElementById('closeMenu').addEventListener('click',()=>{document.getElementById('side').classList.remove('visible');document.getElementById('menu').setAttribute('aria-expanded','false')});
  const menu=document.getElementById('menu');menu.addEventListener('click',()=>{const showing=document.getElementById('side').classList.toggle('visible');menu.setAttribute('aria-expanded',String(showing))});
  document.getElementById('help').addEventListener('click',()=>{alert('DESIGN PROTOTYPE ONLY\n\nNo network calls, persisted learner progress, grading, live estate access or source execution are present. Reliability case sources are linked, and comparative flows are hypothetical or reasoned. No competencies or credentials are awarded.')});
  const screens=new Set(['catalog','path','course','lesson','compare','assessment','incident','modernize','review']);const titles={catalog:'Catalog',path:'Principal engineering path',course:'Spring Bootcamp',lesson:'The approval boundary',compare:'Flow comparison',assessment:'Knowledge check',incident:'Reliability clinic',modernize:'Modernization lab',review:'Principal review'};
  function navigate(){const hash=location.hash.replace(/^#/,'');const route=hash.split('+')[0];const where=screens.has(route)?route:'catalog';document.querySelectorAll('[data-screen]').forEach(e=>e.hidden=e.dataset.screen!==where);document.querySelectorAll('.child[data-route]').forEach(e=>e.classList.toggle('active',e.dataset.route===where));document.getElementById('crumb').textContent=titles[where];document.title=titles[where]+' · SideFX Learning Studio';document.getElementById('side').classList.remove('visible');menu.setAttribute('aria-expanded','false');window.scrollTo({top:0,behavior:'instant'});if(where==='compare')drawFlow();if(hash.includes('embed'))document.body.classList.add('embed');else document.body.classList.remove('embed')}
  window.addEventListener('hashchange',navigate);navigate();
})();
