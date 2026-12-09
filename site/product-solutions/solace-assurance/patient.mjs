import {patients,plans,eobs,caseCategories,owners} from './fixtures.mjs?v=3678077adff8';
import {patientFor,explainCoverage,visible,eobValid,slots} from './domain.mjs?v=3678077adff8';
import {escape,money,formatDate,label,link,panel,heading,tag,note,empty,select,hidden,check,form,click,table,metrics,history,hint} from './ui.mjs?v=3678077adff8';

export function patientPage(state){
  const patient=patientFor(state.patient);
  const active=state.cases.filter(item=>item.patient===patient.id&&!['resolved','cancelled'].includes(item.status));
  const claims=state.claims.filter(item=>item.patient===patient.id);
  return heading('Patient dashboard','A clear next step',escape(patient.name)+' · Fictional patient account')+
    metrics([['Coverage type','Fictional Medicare Advantage'],['Preferred channel',patient.channel],['Current advocate',patient.advocate],['Open advocacy cases',active.length]])+
    panel('Your coverage and preferences',`<p>${escape(patient.plan)} · 2026 fictional NY service area. Accessibility preference: ${escape(patient.access)}.</p>
      ${link('/demo/check','Review coverage','button')}`)+
    panel('What you can do',`<div class="toolbar">${link('/demo/claims','Understand a denial','button')}${link('/demo/billing','Review bills and estimates')}${link('/demo/cases','Track advocacy cases')}</div>
      <p>Choose any example without entering personal information.</p>${form('education','','Mark orientation complete')}
      ${state.journeys[patient.id]?note('Voluntary advocacy request · '+label(state.journeys[patient.id])):
        form('advocacy-interest',check('consent','I want to open a local, fictional advocacy request.',true),'Request advocacy support')}`)+
    panel('Approved actions',table(['Claim','Workflow','Authorization'],claims.map(item=>[link('/demo/claims/'+item.id,item.ref),tag(item.status),
      item.consent&&!item.consent.revoked&&item.consent.expires>state.clock?'Active until '+formatDate(item.consent.expires):'No active authorization'])))+
    panel('Current cases',table(['Case','Category','Owner','Next action'],active.map(item=>[link('/demo/cases/'+item.id,item.id),escape(item.category),escape(item.owner),escape(item.next)])));
}
export function coveragePage(state,query){
  const patient=patientFor(state.patient), selected=state.checks[patient.id];
  const plan=plans.find(item=>item.name===selected?.plan);
  const response=query?explainCoverage(query):null;
  const quiz=state.comprehension[patient.id];
  return heading('Coverage education','Understand the demo plan','Check fictional coverage details and prepare questions. Eligibility, actual benefits and treatment are outside this demo.')+
    panel('Coverage health check',form('coverage',
      '<div class="form-grid">'+select('plan','Fictional plan',plans.map(item=>item.name),plan?.name??patient.plan)+
      select('budget','Budget priority',['Monthly cost','Provider continuity'],selected?.budget)+
      select('provider','Preferred provider',['Provider A','Any provider'],selected?.provider)+
      select('medication','Medication alias',['Medication X','None'],selected?.medication)+
      select('travel','Travel needs',['Local','Travel often'],selected?.travel)+
      select('access','Accessibility preference',['Large text','Written recap','Captions'],selected?.access)+'</div>','Run coverage check'))+
    (plan?panel('Coverage check results',`<p>2026 · Fictional NY service area · ${escape(plan.source)} · v1 · verified Dec 8, 2026.</p>`+
      table(['Category','Fixture result'],[
        ['Provider',escape(selected.provider==='Any provider'?'No preferred provider selected':plan.provider)],
        ['Medication',escape(selected.medication==='None'?'No medication selected':plan.medication)],
        ['Travel coverage','Unknown · out-of-area details not provided'],
        ['Budget and accessibility',escape(selected.budget+' · '+selected.access)+' · availability needs verification']
      ])+note('Ask the payer to confirm provider participation, drug listing, accessibility and out-of-area costs. Unknown does not mean unavailable.')):'')+
    panel('Ask about a policy excerpt',form('coverage-explain',select('plan','Policy source',plans.map(item=>item.name),query?.plan??patient.plan)+
      select('question','Question',[['provider','Is the fictional provider listed?'],['medication','What does the fixture say about Medication X?'],
        ['policy','What documentation does review require?'],['eligibility','Am I eligible?'],['clinical','Can you give medical advice?'],
        ['emergency','What if this is an emergency?'],['enroll','Can I enroll here?']],query?.question),'Explain with source')+
      (response?note('Simulated AI · '+response.summary)+(response.source?`<p>Source ${escape(response.source)} · v1 · Dec 8, 2026</p><blockquote>${escape(response.excerpt)}</blockquote><p>Next question: Can the payer confirm these details for the relevant service and date?</p>`:''):''))+
    panel('Check your understanding',form('comprehension',
      select('invoice','An EOB shows estimated responsibility. What confirms the balance?',['Confirm with a bill','Pay the estimate immediately'])+
      select('unknown','A coverage field is unknown. What comes next?',['Assume it is excluded','Verify with the payer'])+
      select('authority','What permits a reviewed packet to be submitted in the demo?',['An AI draft alone','Patient authorization'])+
      select('trust','Was the next step clear?',['Prefer not to answer','Clear','Unclear']),'Check answers')+
      (quiz?note(Object.values(quiz.answers).filter(Boolean).length+' of 3 correct. Confirm a balance with an invoice, verify unknown benefits with the payer, and obtain patient authorization before simulated submission.'):''));
}

export function billingPage(state,selected){
  const patient=patientFor(state.patient);
  const records=eobs.filter(item=>item.patient===patient.id);
  const eob=records.find(item=>item.id===selected)??records[0];
  const visits=state.appointments.filter(item=>item.patient===patient.id);
  const disputes=state.cases.filter(item=>item.patient===patient.id&&item.category==='Billing'&&item.source===eob.id);
  const estimate=eob.estimate===null?'Unknown · coverage or payer status unverified':'Estimated · '+money(eob.estimate)+' from fictional EOB';
  return heading('Billing Intelligence','Understand costs before and after a visit','Separate what was estimated, what the payer processed, and what an actual invoice says.')+
    panel('Before an appointment',note('Cost status: '+estimate+'. Source '+eob.id+', '+formatDate(eob.date)+'. This estimate is not a guarantee. No actual cancellation fees apply in the demo.')+
      form('book',select('slot','Fictional appointment slot',slots)+'<p>Purpose: administrative billing review · Channel: '+escape(patient.channel)+'</p>'+
      check('consent','I understand the estimate and confirm this fictional slot.',true)+check('fail','Demonstrate a failed booking before retrying'),'Confirm demo appointment')+
      (visits.length?visits.map(item=>`<article class="mini"><h3>${escape(item.slot)} · ${tag(item.status)}</h3><p>${escape(item.notification)}</p>${
        item.status==='confirmed'?form('change-visit',select('slot','Replacement slot',slots,item.slot)+check('consent','Confirm this local appointment change.',true),'Change appointment',item)+
          form('cancel-visit',check('consent','Confirm this local cancellation.',true),'Cancel appointment',item):''}</article>`).join(''):empty('No fictional appointment has been booked.')))+
    panel('Explanation of benefits','<p>How to read an EOB '+hint('EOB and invoice')+'</p>'+select('billing-record','Synthetic EOB',records.map(item=>[item.id,item.id+' · '+item.status]),eob.id)+
      `<div class="grid two"><article class="mini"><h3>Original synthetic EOB</h3><p>${eob.id} · ${formatDate(eob.date)} · ${escape(eob.status)}</p>${
        table(['EOB field','Amount'],[['Billed',money(eob.billed)],['Adjustment',money(eob.adjustment)],['Allowed',money(eob.allowed)],
          ['Insurer paid',money(eob.paid)],['Estimated patient responsibility',money(eob.estimate)]])}</article>
      <article class="mini"><h3>Plain-language reading</h3>${note('Simulated AI · An EOB is not an invoice.')}<p>${escape(eob.estimate===null?
       'The actual patient amount cannot be established from this document. Ask the payer to verify missing information.':
       'The payer lists '+money(eob.estimate)+' as estimated patient responsibility. Verify the actual balance with a confirmed invoice.')}</p>
       <p><strong>Actual bill:</strong> ${eob.bill===null?'No confirmed invoice in this fixture':money(eob.bill)}</p>
       <p>Source ${eob.id} · ${eobValid(eob)?'Known EOB amounts checked':'Conflicting amounts need human review'}.</p></article></div>`+
       (state.role==='Patient'?form('dispute',hidden('source',eob.id),'Open a local billing review'):'')+
       disputes.map(item=>`<p>${link('/demo/cases/'+item.id,'Review '+item.id)} · ${escape(item.owner)} · ${tag(item.status)}</p>`).join(''))+
    panel('Billing and service timeline',`<ol class="timeline"><li><strong>Service documented</strong><span>Administrative review · 20 minutes · synthetic receipt</span></li>
      <li><strong>Claim and EOB</strong><span>${formatDate(eob.date)} · ${escape(eob.status)}</span></li>
      <li><strong>Invoice</strong><span>${eob.bill===null?'No confirmed invoice':money(eob.bill)+' confirmed in fixture'}</span></li>
      ${disputes.map(item=>`<li><strong>Billing inquiry · ${escape(label(item.status))}</strong><span>${escape(item.owner+' · '+item.next)}</span></li>`).join('')}</ol>`);
}

export const caseRows=items=>table(['Case','Category','Status','Owner','Next action','Due','Last updated'],items.map(item=>[
  link('/demo/cases/'+item.id,item.id.length>18?item.id.slice(0,17)+'…':item.id),escape(item.category),tag(item.status),
  escape(item.owner),escape(item.next),formatDate(item.due),formatDate(item.updated)
]));
export function casesPage(state,filter,id){
  const items=state.cases.filter(item=>visible(state,item));
  const item=items.find(item=>item.id===id);
  if(!id)return heading('Advocacy Case Tracker','Know who is doing what','See the next action, owner and internal target for every accessible fictional case.')+
    (state.role==='Patient'?panel('Request local support',form('new-case',select('category','Case category',caseCategories),'Create advocacy case')):'')+
    panel('Tracked cases',select('case-filter','Filter status',['All','new','assigned','in_progress','waiting_external','resolved','cancelled'],filter)+
      caseRows(items.filter(item=>filter==='All'||item.status===filter)));
  if(!item)return heading('Advocacy','Case unavailable','Switch to an authorized fictional account.')+link('/demo/cases','Back to cases');
  const staff=['Advocate','Operations'].includes(state.role);
  const active=!['resolved','cancelled'].includes(item.status);
  const options={new:['assigned','cancelled'],assigned:['in_progress','cancelled'],in_progress:['waiting_external','resolved','cancelled'],
    waiting_external:['in_progress','resolved','cancelled'],resolved:['in_progress'],cancelled:[]};
  return heading('Advocacy case',escape(item.category),escape(item.id)+' · '+escape(label(item.status)))+link('/demo/cases','Back to cases')+
    panel('Ownership and next action',metrics([['Owner',item.owner],['Internal target',formatDate(item.due)],['Last updated',formatDate(item.updated)]])+
      '<p>'+escape(item.next)+' '+hint('Case ownership')+'</p>'+
      (item.source?.startsWith('claim-')?link('/demo/claims/'+item.source,'Open linked claim'):'')+
      (item.resolution?note('Verified resolution: '+item.resolution.reason+' · '+item.resolution.evidenceId):'')+
      (state.role==='Patient'&&active?form('follow-up',select('value','Follow-up type',['Request status update','Request reassignment']),'Record follow-up request',item):'')+
      (staff&&options[item.status].length?form('case-step',select('value','Next status',options[item.status].map(value=>[value,label(value)]))+
        select('reason','Status evidence or reason',['Administrative update','Patient confirmed','External documentation verified','No longer needed','New information']),
        'Update case status',item):'')+
      (staff&&active?form('assign',select('value','Handoff owner',owners,item.owner),'Reassign case',item)+
        (item.due<state.clock&&item.owner!==owners[2]?form('escalate','','Escalate overdue task',item):''):'')+
      (state.role==='Advocate'&&active?note('Simulated AI task summary · '+item.id+': '+item.category+' · '+item.next)+
        form('summary',select('value','Summary decision',['Accept','Edit','Reject']),'Record summary review',item):'')+
      (item.summary?note('Summary '+item.summary.status+' · '+(item.summary.text??'No draft retained')+' · source '+item.summary.source):''))+
    panel('Case timeline',item.history.length?history(item.history):empty('No updates have been recorded. The seeded assignment is still visible.'));
}
export function advocatePage(state){
  const patient=patientFor(state.patient);
  const cases=state.cases.filter(item=>item.patient===state.patient&&!['resolved','cancelled'].includes(item.status));
  const journey=state.journeys[patient.id];
  return heading('Advocate workspace','Assigned work','Review administrative evidence and keep patients informed. No clinical prioritization or external actions.')+
    metrics([['Selected account',patient.name],['Assigned advocate',patient.advocate],['Communication',patient.channel],['Accessibility',patient.access]])+
    panel('Administrative queue',caseRows(cases))+
    panel('Advocacy intake',journey?note('Fictional intake · '+label(journey))+
      (journey==='requested'?form('eligibility',check('confirm','I checked the synthetic intake and eligibility fixture.',true),'Verify mock eligibility'):
       journey==='eligible'?form('intake',check('confirm','I verified attendance at the fictional appointment.',true),'Record completed intake'):
       journey==='attended'?form('activate',check('confirm','I verified this synthetic patient is appropriate for advocacy.',true),'Activate fictional advocacy'):''):
      empty('This account has not opted in to advocacy.'))+
    panel('Claims and billing clarification',`<div class="toolbar">${link('/demo/claims','Open case evidence','button')}${link('/demo/billing','Review EOB and estimate')}</div>`)+
    panel('Appointment confirmations',table(['Slot','Channel','Status'],state.appointments.filter(item=>item.patient===state.patient)
      .map(item=>[escape(item.slot),escape(item.channel),tag(item.status)])));
}
