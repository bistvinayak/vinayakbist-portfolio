import {patients} from './fixtures.mjs?v=3678077adff8';
import {hydrate,mutate,roles,visible,sourceFor,extraction} from './domain.mjs?v=3678077adff8';
import {csv} from './analytics.mjs?v=3678077adff8';
import {escape,formatDate,link,panel,heading,note,select,check,form,click,showHint,hint} from './ui.mjs?v=3678077adff8';
import {claimsPage,claimDetail} from './claims.mjs?v=3678077adff8';
import {patientPage,coveragePage,billingPage,casesPage,advocatePage} from './patient.mjs?v=3678077adff8';
import {opsPage,qualityPage,auditPage,economicsPage,economicsDefaults,filteredEvents,eventSheet} from './operations.mjs?v=3678077adff8';
import {research,benchmarks,roadmap,painPoints} from './public.mjs?v=3678077adff8';
import {discoverySection,bindDiscovery,focusDiscovery} from './discovery.mjs?v=3678077adff8';
import {features,problems,records} from './discovery-data.mjs?v=3678077adff8';

const disclaimer='Independent concept prototype by Vinayak Bist; not affiliated with Solace. Fictional data and simulated workflows. Not insurance or medical advice.';
const key='solace-assurance-v1';
const root=document.querySelector('#app');
const feedback=document.querySelector('#feedback');
const route=()=>location.hash.startsWith('#/')?location.hash.slice(1).split('?')[0]:'/';
const links=[
  ['/demo/home','Patient dashboard',['Patient']],['/demo/check','Coverage education',['Patient']],
  ['/demo/claims','Claims Copilot',roles],['/demo/billing','Billing Intelligence',['Patient','Advocate']],
  ['/demo/cases','Advocacy cases',['Patient','Advocate','Operations']],['/demo/advocate','Advocate workspace',['Advocate','Reviewer']],
  ['/demo/ops','Operations analytics',['Operations']],['/demo/evals','AI evaluations',['Operations','Reviewer']],
  ['/demo/audit','Audit history',['Operations']],['/demo/economics','Business simulator',['Operations']],
  ['/demo/settings','Demo settings',roles]
];
const home={Patient:'/demo/home',Advocate:'/demo/advocate',Reviewer:'/demo/claims',Operations:'/demo/ops'};
const read=()=>{try{return hydrate(localStorage.getItem(key));}catch{return hydrate(null);}};
let state=read();
let query=null, billing=null, caseFilter='All', evaluationFilter='All';
let ops={channel:'All',cohort:'All',window:'All',drill:null};
let economics={...economicsDefaults};

const sourceList=items=>`<div class="grid three">${items.map(([title,text,url])=>`<article class="mini"><h3>${escape(title)}</h3>
  <p>${escape(text)}</p><a href="${url}">Source: ${escape(title)}</a></article>`).join('')}</div>`;
const executiveSummary=()=>`<section class="panel executive-summary" aria-labelledby="executive-heading">
  <div class="eyebrow">Executive summary</div><h2 id="executive-heading">Make advocacy easier to trust and follow</h2>
  <p><strong>What I’d pilot first:</strong> Show patients what they may owe, what they’ve agreed to, and who owns the next step. Exploratory public feedback points to those three areas. Test free claims education separately as a way for people facing a denial to discover advocacy.</p>
  <div class="executive-facts">
    <div><strong>${records.length} feedback records</strong><span>${records.filter(item=>item.group==='issue').length} issue-focused and ${records.filter(item=>item.group==='positive').length} positive comparisons</span></div>
    <div><strong>${problems.length} problem areas</strong><span>Ranked using analyst judgments</span></div>
    <div><strong>${new Set(benchmarks.map(([title])=>title.split(' · ').at(1)).filter(Boolean)).size} benchmark countries</strong><span>Including the United States</span></div>
    <div><strong>60-day proposed plan</strong><span>Validate, pilot if ready, then decide</span></div>
  </div>
  <div class="toolbar">${link('/demo/claims','Explore product demo','button')}<a href="#discovery">See customer evidence</a>
    <a href="#discovery-business">Business case</a><a href="#discovery-plan">Execution plan</a></div>
</section>`;
const technicalDesign=()=>panel('Technical Product Design',`<details><summary>See the workflow, controls and measurements</summary>
  <p><strong>In the demo:</strong> Cases, consent, evidence documents, tasks, drafts, reviews, outcomes and audit events are synthetic. Role controls simulate permissions; they do not authenticate users.</p>
  <ol class="technical-flow" aria-label="Proposed production workflow"><li>Patient or caregiver starts a permissioned case</li><li>Advocate verifies source evidence</li><li>AI assists with a draft</li><li>A human reviewer approves the current version</li><li>Patient authorizes the action</li><li>Advocate verifies the outcome</li></ol>
  <p>A case can progress from draft to review, approval, recorded submission and resolution. New evidence can reopen or escalate it. A material draft change invalidates the existing approval and authorization.</p>
  <p><strong>Consent and reliability:</strong> Record the actor, scope, timestamp, revocation and linked action. Check permission at action time. Use idempotency keys, duplicate detection, retryable failures and an audit trail. Uncertain outputs go to human review.</p>
  <p><strong>AI quality:</strong> On a labeled evaluation set, measure correct extractions per field, supported statements per statement reviewed, and reviewer corrections per draft. Track uncertain drafts escalated for review. These are proposed production measures.</p>
  <p><strong>Instrumentation:</strong> Link <code>assessment_started</code>, <code>evidence_added</code>, <code>consent_confirmed</code>, <code>draft_reviewed</code>, <code>case_escalated</code> and <code>outcome_verified</code> to timestamped cases and cohorts. Deduplicate retries by event ID and attribute outcomes to the verified case. Keep document text out of analytics.</p>
  <p>Production requires legal, privacy, security and operational review before handling real patient data or actions.</p></details>`);
function publicPage(){
  return `<div class="public"><header><a class="wordmark" href="#/">Solace Assurance</a>${link('/demo/claims','Launch interactive demo','button')}</header>
    <main id="main" tabindex="-1"><p class="disclaimer">${disclaimer}</p>
    <section class="hero"><div><div class="eyebrow">Healthcare advocacy · Independent portfolio concept</div>
      <h1>From healthcare uncertainty to verified resolution.</h1>
      <p>A trust-first product concept exploring how Solace could turn patient advocacy into clearer insurance decisions, more transparent costs and responsible long-term growth.</p>
      <div class="toolbar">${link('/demo/claims','Launch interactive demo','button')}<a href="#discovery">Explore research</a></div></div>
      <aside class="hero-example"><div class="eyebrow">A fictional denial notice</div><h2>A document is missing. What happens next?</h2>
      <ol><li>Read the notice and its source.</li><li>Ask an advocate to verify the paperwork.</li><li>Review the packet, authorize it and track a simulated decision.</li></ol></aside>
    </section>
    ${executiveSummary()}
    <div id="strategy" tabindex="-1">
    ${panel('Why start with advocacy?', '<p>Solace helps patients navigate healthcare with the support of human advocates. This concept preserves that relationship and makes administrative steps easier to see: who owns the issue, what a charge means, and what evidence supports the next action.</p>')}
    ${discoverySection()}
    ${panel('Product walkthrough: five fictional patient journeys',`<p>These scenarios show how the prototype works and what we would measure in a pilot. They are separate from the customer feedback dataset above.</p>
      <div class="pain-map">${painPoints.map(item=>`<article class="pain-card">
        <div><span class="eyebrow">The pain point</span><h3>${escape(item.title)}</h3><p>${escape(item.example)}</p></div>
        <div><span class="eyebrow">The proposed solution</span><p>${escape(item.solution)}</p>
          <p class="pain-metric"><strong>What to measure</strong> ${escape(item.measure)}</p>
          ${link(item.route,item.cta)}</div>
      </article>`).join('')}</div>`)}
    ${panel('Further reading','<details><summary>Market research and original benchmark register</summary>'+sourceList(research)+sourceList(benchmarks)+'</details>')}
    <div id="discovery-business" tabindex="-1">${panel('Business opportunity',`<p>Offer free claims education to people with a concrete administrative need. Patients who want help can opt in to advocacy. Measure appropriate activation and verified resolution before considering additional services.</p>
      <ul><li><strong>Acquire</strong> through free claims explanation and track appropriate activation (<a href="#discovery-problem-PR04">PR04</a>).</li>
      <li><strong>Retain</strong> with cost clarity, permission and visible follow-up. Track billing disputes and responsiveness (<a href="#discovery-problem-PR01">PR01</a>, <a href="#discovery-problem-PR02">PR02</a>, <a href="#discovery-problem-PR03">PR03</a>).</li>
      <li><strong>Scale</strong> administrative work with supervised drafting. Measure verified reviewer time and unsupported statements (<a href="#discovery-problem-PR04">PR04</a>).</li>
      <li><strong>Expand</strong> through consented household and provider channels. Measure useful collaboration. Licensed partnerships remain gated (<a href="#discovery-problem-PR05">PR05</a>, <a href="#discovery-problem-PR06">PR06</a>).</li></ul>
      <p>Track qualified starts per eligible visitor, appropriate activations per eligible start, and disputes per 100 active patients. Keep caregiver collaboration and licensed advisory separate. Evaluate informed decisions and patient outcomes before any future revenue test.</p>
      <p>The simulator models assumptions, including adoption and operating costs, separately from hypothetical staff capacity. It excludes commissions, reimbursement and actual Solace economics.</p><button class="button" type="button" data-click="open-economics">Open business simulator as Operations</button>`)}</div>
    ${panel('What to build next',tableRoadmap())}
    ${technicalDesign()}
    <div id="discovery-plan" tabindex="-1">${panel('First 60 days',`<p>Proposed plan. A supervised pilot requires readiness checks and approval.</p><ol class="roadmap">${roadmap.map(([days,text])=>`<li><strong>${days}</strong><p>${text}</p></li>`).join('')}</ol>`)}</div>
    ${panel('Measure verified resolution', '<p>North star: count each patient once per calendar month when an advocate verifies at least one successful outcome against case evidence. Closing a case or recording an upheld denial does not qualify by itself. If a case reopens before reporting, remove it from the verified total until an advocate confirms a new outcome. A second case or repeat event still counts as one patient that month.</p><p>Directional hypotheses, all relative to a measured starting point: 25% fewer billing complaints per 100 active patients, 30% shorter median time to first response, 40% fewer median reviewer minutes per document case, and 10% higher appropriate activation per eligible start. Set the observation window and sample size first. Monitor unsupported coverage explanations, unauthorized actions, unresolved billing disputes and completion by communication channel.</p>')}
    ${panel('Methodology and limits','<p>The PRD’s research register separates surveys, company descriptions, self-reports and hypotheses. Public reviews cannot establish frequency or causality. Validate complaint themes through approved interviews and internal data before investing.</p><p>This prototype uses only seeded documents and deterministic simulated AI. There is no real patient intake, insurance advice, dispatch, enrollment or payment. Real rollout would require qualified review, verified sources, privacy and security approvals, partner agreements and an incident response process.</p>')}
    </div></main><footer><p>${disclaimer}</p><a href="/product-solutions/">Vinayak Bist · Product Solutions</a></footer></div>`;
}
const tableRoadmap=()=>`<div class="grid three"><article class="mini"><h3>P0 · Core pilot and separate claims experiment</h3><p>Test cost clarity, appointment consent and accountable follow-up first. Evaluate claims education separately as a potential route into advocacy.</p></article>
<article class="mini"><h3>P1 · Continuity</h3><p>Benefits intelligence, care memory, caregiver permissions and a scoped administrative assistant.</p></article>
<article class="mini"><h3>P2 · Future research</h3><p>Separately governed, licensed plan support or distribution. No live recommendation or enrollment.</p></article></div>`;

function settings(){
  return heading('Demo settings','Control the simulation','Role switching is a demonstration control, not authentication.')+
    panel('Accessibility and clock',click('large',state.large?'Use standard text':'Use larger text')+
      (state.role==='Operations'?form('clock','','Advance simulated clock one day'):'<p>Operations can advance the fixed simulation clock.</p>'))+
    panel('Reset synthetic data',state.role==='Operations'?form('reset',check('consent','Restore the exact default fixture and clear local activity.',true),'Reset demo'):note('Switch to Operations to reset this browser’s synthetic activity.'));
}
const solutionExplanations={
  F01:'See what the insurer processed, what the EOB estimates, and whether there is a confirmed bill.',
  F02:'Understand a fictional appointment before agreeing to it, and keep a record if it changes or is canceled.',
  F03:'See who is responsible for a case and what they’ll do next, even after a handoff.',
  F04:'Turn a fictional denial notice into an evidence checklist and a packet a human can review.'
};
function solutionContext(path){
  const page=path.split('/').slice(0,3).join('/');
  if(!links.some(([url,,allowed])=>url===page&&allowed.includes(state.role)))return '';
  const shown=features.filter(([id,,,,,,destination])=>solutionExplanations[id]&&
    (page===destination||id==='F03'&&page==='/demo/advocate'&&state.role==='Advocate'));
  if(!shown.length)return '';
  return `<aside class="solution-context" aria-labelledby="solution-context-title">
    <h2 id="solution-context-title">Why we built this</h2>
    ${shown.map(([id,name,problemIds])=>`<div class="solution-context-item">
      <div><strong>${escape(name)}</strong> ${hint(name)}</div>
      <p>${escape(solutionExplanations[id])}</p>
      ${problemIds.map(problemId=>{
        const evidence=problems.find(item=>item.id===problemId);
        return `<a href="#discovery-problem-${problemId}">View problem statement (${problemId})</a>
          <p class="solution-evidence">${escape(evidence.statement)} ${problemId==='PR04'?'Market evidence.':'Exploratory customer feedback.'}</p>`;
      }).join('')}
    </div>`).join('')}
  </aside>`;
}
function screen(path){
  const [, ,name,id,tab]=path.split('/');
  const kind='/demo/'+name;
  const entry=links.find(item=>item[0]===kind);
  if(!entry||!entry[2].includes(state.role))return heading('Simulated access','This view needs another role','Switch the role in the header to use this screen.')+
    link(home[state.role],'Return to your workspace','button');
  const pages={home:()=>patientPage(state),check:()=>coveragePage(state,query),claims:()=>id?claimDetail(state,id,tab):claimsPage(state),
    billing:()=>billingPage(state,billing),cases:()=>casesPage(state,caseFilter,id),advocate:()=>state.role==='Reviewer'?
      heading('Reviewer workspace','Review synthetic appeal drafts','Evidence verification belongs to the advocate. Review the saved version before deciding.')+link('/demo/claims','Open review queue','button'):advocatePage(state),
    ops:()=>opsPage(state,ops),evals:()=>qualityPage(state,evaluationFilter),audit:()=>auditPage(state),economics:()=>economicsPage(economics),settings};
  return pages[name]();
}
function render(){
  document.documentElement.classList.toggle('large',state.large);
  const path=route();
  if(path==='/'){root.innerHTML=publicPage();return;}
  root.innerHTML=`<div class="workspace"><header class="appbar"><div><a class="wordmark" href="#/">Solace Assurance</a><span class="badge">Synthetic workspace</span></div>
    <div class="toolbar">${select('role','Simulated role',roles,state.role)}${select('patient','Fictional account',patients.map(item=>[item.id,item.name]),state.patient)}
      <span class="clock">Demo date: ${formatDate(state.clock)}</span></div></header><p class="disclaimer">${disclaimer}</p>
    <div class="workgrid"><nav class="sidenav" aria-label="Demo views">${links.filter(item=>item[2].includes(state.role)).map(([url,title])=>
      `<a href="#${url}" ${path===url||path.startsWith(url+'/')?'aria-current="page"':''}>${escape(title)}</a>`).join('')}
      ${link('/','Public case study')}</nav><main id="main" tabindex="-1">${screen(path)}</main></div><footer>${disclaimer}</footer></div>`;
  const solution=solutionContext(path);
  if(solution)root.querySelector('#main > .heading')?.insertAdjacentHTML('afterend',solution);
}
function perform(action,values){
  const current=read();
  if(current.role!==state.role||current.patient!==state.patient){
    state=current; render(); throw Error('The simulated account changed in another tab. Review the selected role and retry.');
  }
  const apply=()=>{
    const next=mutate(current,action,values);
    localStorage.setItem(key,JSON.stringify(next));state=next;
  };
  apply();
  if(action==='open-claim'){
    const item=state.claims.find(item=>item.ref===sourceFor(values.source).ref&&item.patient===state.patient);
    location.hash='/demo/claims/'+item.id;
  }
  if(action==='role'){
    const base=route().split('/').slice(0,3).join('/');
    if(!links.some(item=>item[0]===base&&item[2].includes(state.role)))location.hash=home[state.role];
  }
  if(action==='reset'){query=null;billing=null;caseFilter='All';evaluationFilter='All';ops={channel:'All',cohort:'All',window:'All',drill:null};location.hash='/demo/home';}
  render();
}
function safe(work,success=''){
  feedback.textContent='';
  feedback.classList.remove('error');
  try{work();if(success)feedback.textContent=success;}
  catch(error){feedback.textContent=(error.code?error.code+' · ':'')+error.message;feedback.classList.add('error');}
}
function save(name,text,type='text/csv'){
  const url=URL.createObjectURL(new Blob([text],{type}));
  const anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
document.addEventListener('submit',event=>{
  const form=event.target;
  if(!form.dataset.action)return;
  event.preventDefault();
  const action=form.dataset.action;
  const values=Object.fromEntries(new FormData(form));
  safe(()=>{
    if(action==='coverage-explain'){query=values;render();return;}
    if(action==='economics'){
      if(state.role!=='Operations')throw Error('Switch to Operations.');
      const numeric=Object.fromEntries(Object.entries(values).map(([field,value])=>[field,Number(value)]));
      if(Object.entries(numeric).some(([field,value])=>!Number.isFinite(value)||value<0||value>(['completion','request','eligibility','activation'].includes(field)?100:100000000)))throw Error('Use nonnegative values within the displayed limits.');
      economics=numeric;render();return;
    }
    perform(action,values);
  },'Demo updated.');
});
document.addEventListener('change',event=>{
  const {name,value}=event.target;
  safe(()=>{
    if(['role','patient'].includes(name)){query=null;billing=null;perform(name,{value});return;}
    if(name==='billing-record')billing=value;
    else if(name==='case-filter')caseFilter=value;
    else if(name==='evaluation-filter')evaluationFilter=value;
    else if(['channel','cohort','window'].includes(name)){ops[name]=value;ops.drill=null;}
    else return;
    render();
    document.querySelector('select[name="'+name+'"]')?.focus();
  });
});
document.addEventListener('click',event=>{
  if(event.target.closest('.skip')){event.preventDefault();document.querySelector('#main')?.focus();return;}
  const hintButton=event.target.closest('[data-hint]');
  if(hintButton){showHint(hintButton.dataset.hint);return;}
  const button=event.target.closest('[data-click]');
  if(!button)return;
  const {click:action,value}=button.dataset;
  safe(()=>{
    if(action==='open-economics'){if(state.role!=='Operations')perform('role',{value:'Operations'});location.hash='/demo/economics';return;}
    if(action==='large'){perform('large',{});return;}
    if(action==='economics-reset'){economics={...economicsDefaults};render();return;}
    if(action==='drill'){ops.drill=Number(value);render();return;}
    if(action==='events'&&state.role==='Operations'){save('solace-assurance-synthetic-events.csv',csv(eventSheet(filteredEvents(state,ops))));return;}
    if(action==='audit'&&state.role==='Operations'){
      save('solace-assurance-demo-audit.csv',csv([['Request','Role','Action','Reference','Before','After','UTC'],
        ...state.audit.map(item=>[item.request,item.role,item.action,item.reference,item.before,item.after,item.time])]));return;
    }
    if(action==='worksheet'){
      const claim=state.claims.find(item=>item.id===value&&visible(state,item)&&state.role!=='Operations');
      if(!claim)throw Error('Worksheet is unavailable for this role.');
      const source=sourceFor(claim.source);
      save('DEMO-'+claim.ref+'-worksheet.txt',[
        'DEMO · NOT FOR SUBMISSION',disclaimer,source.text,'Evidence checklist: '+extraction(source).nextActions.join('; '),
        'Supporting record: '+(claim.attachment?.document??'Missing'),claim.draft?JSON.stringify(claim.draft,null,2):'No draft'
      ].join('\n\n'),'text/plain');return;
    }
  });
});
window.addEventListener('hashchange',()=>{
  if(location.hash.startsWith('#discovery')){
    if(!root.querySelector('.public'))render();
    focusDiscovery(location.hash);return;
  }
  render();document.querySelector('#main')?.focus();window.scrollTo(0,0);
});
bindDiscovery();
render();
focusDiscovery(location.hash);
