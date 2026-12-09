import {now,patients,plans,policy,fixtures,eobs,caseCategories,owners,historical,decisionText} from './fixtures.mjs?v=3678077adff8';

export const roles=['Patient','Advocate','Reviewer','Operations'];
export const outcomes=['Overturned','Upheld','Partial','More information requested'];
export const slots=['2026-12-10 10:00 ET','2026-12-11 14:00 ET','2026-12-15 11:00 ET'];
export const explanations={
  'Missing documentation':'The payer says a service summary was missing. Locate the listed record before requesting review.',
  'Prior authorization':'The payer did not locate an authorization reference. Ask the payer and provider to verify their records.',
  'Medical necessity':'Ask a qualified clinician to review the rationale. This simulation cannot supply clinical evidence.',
  'Administrative correction':'Ask the fictional payer to reconcile the administrative record. Do not rely on conflicting dates.',
  'Unknown':'The notice does not provide enough information. Ask the fictional payer for the reason and applicable deadline.'
};
export const advance=(days,from=now)=>new Date(Date.parse(from)+days*86400000).toISOString();
export const fingerprint=text=>Array.from(text).reduce((hash,char)=>Math.imul(hash^char.codePointAt(0),16777619),2166136261).toString(16);
export const patientFor=id=>patients.find(patient=>patient.id===id);
export const sourceFor=id=>fixtures.find(item=>item.id===id);
export const visible=(state,record)=>state.role==='Operations'||
  (state.role==='Reviewer'?Boolean(record.draft&&record.ref):record.patient===state.patient);
export const eobValid=item=>item.allowed===null||item.billed===item.adjustment+item.allowed&&
  (item.estimate===null||item.allowed===item.paid+item.estimate);
const error=(code,message)=>{throw Object.assign(new Error(message),{code});};
const requireThat=(condition,code,message)=>{if(!condition)error(code,message);};
const addCase=(state,{id,patient,category,owner,due,source=null,status='new'})=>({
  id,patient,category,owner,due,source,status,version:1,history:[],updated:state.clock,opened:state.clock,
  next:'Review the synthetic request',resolution:null,summary:null
});
export function seed(){
  const state={schema:1,role:'Patient',patient:'p1',clock:now,large:false,claims:[],cases:[],appointments:[],audit:[],events:[],checks:{},journeys:{},comprehension:{}};
  state.cases=Array.from({length:12},(_,index)=>{
    const patient=patients[index%3];
    const item=addCase(state,{id:'A-'+(101+index),patient:patient.id,category:caseCategories[index%5],
      owner:patient.advocate,due:advance(index-4),status:['assigned','in_progress','waiting_external'][index%3]});
    item.opened=advance(-Math.min(7,index+1));
    if(index>=9){
      item.status='resolved';item.next='Documented outcome';
      item.updated=advance(-(index-8));
      item.resolution={evidenceId:'SEED-'+item.id,time:item.updated,reason:'External documentation verified'};
      item.history=[{action:'case_resolved_verified',before:'in_progress',after:'resolved',time:item.updated,role:'Advocate',
        request:'seed-'+item.id,details:item.resolution.reason}];
    }
    return item;
  });
  return state;
}
export function hydrate(raw){
  try{
    const value=JSON.parse(raw);
    requireThat(value?.schema===1 && roles.includes(value.role) && patientFor(value.patient) &&
      Number.isFinite(Date.parse(value.clock)) && typeof value.large==='boolean' && value.checks && typeof value.checks==='object' &&
      ['claims','cases','appointments','audit','events'].every(field=>Array.isArray(value[field])),'CONFLICT','Invalid local demo state');
    requireThat(value.claims.every(item=>sourceFor(item.source)&&Array.isArray(item.history)&&Number.isInteger(item.version)) &&
      value.cases.every(item=>patientFor(item.patient)&&Array.isArray(item.history)&&Number.isInteger(item.version)) &&
      value.appointments.every(item=>patientFor(item.patient)&&slots.includes(item.slot)),'CONFLICT','Invalid demo records');
    return {...value,journeys:value.journeys??{},comprehension:value.comprehension??{}};
  }catch{return seed();}
}
export function extraction(source){
  const items={Issuer:source.payer,Reference:source.ref,'Decision date':source.date,'Stated reason':source.reason,Deadline:source.deadline};
  const fields=Object.entries(items).map(([name,value])=>{
    const offset=value===null?-1:source.text.lastIndexOf(value);
    return {name,value,evidenceId:source.id+':'+name,document:source.id,page:1,offset,end:offset<0?-1:offset+value.length,
      excerpt:offset<0?'':source.text.slice(offset,offset+value.length),verification:value===null||name==='Deadline'&&source.conflict?'Needs verification':'Extracted'};
  });
  return {documentType:'Synthetic denial notice',fields,missing:source.deadline?[]:['Deadline'],
    contradictions:source.conflict?['Decision dates conflict between the notice and policy fixture.']:[],
    summary:explanations[source.type],nextActions:[source.needed,'Confirm the deadline with the payer'],
    citations:[source.id],reviewRequired:true,refusalReason:source.conflict?'Conflicting dates require human verification.':null};
}
export function explainCoverage({plan,question,year=2026}){
  const context=plans.find(item=>item.name===plan);
  const refusals={
    emergency:'For an emergency, contact local emergency services. Do not use this demo for care.',
    clinical:'This administrative demo cannot provide medical advice.',
    enroll:'This demo cannot recommend or enroll anyone in a plan.',
    eligibility:'Eligibility cannot be established using this fixture.'
  };
  if(refusals[question])return {summary:refusals[question],source:null,excerpt:null};
  if(!context||year!==2026)return {summary:'Plan or year needs verification.',source:null,excerpt:null};
  const excerpt=question==='provider'?context.provider:question==='medication'?context.medication:policy;
  return {summary:excerpt==='Unknown'?'Medication status is unknown. Verify with the payer.':excerpt,
    source:context.source,excerpt};
}

export function mutate(state,action,values={},request=crypto.randomUUID()){
  if(state.audit.some(item=>item.request===request))return state;
  const next=structuredClone(state);
  const role=state.role;
  const patient=patientFor(state.patient);
  const roleIs=(...roles)=>requireThat(roles.includes(role),'FORBIDDEN','Switch to an authorized simulated role.');
  const claim=next.claims.find(item=>item.id===values.id);
  const task=next.cases.find(item=>item.id===values.id);
  const appointment=next.appointments.find(item=>item.id===values.id);
  let record=null, before=null, event=action, details=null;
  const access=item=>{
    requireThat(item,'NOT_FOUND','This synthetic record was not found.');
    requireThat(visible(state,item),'FORBIDDEN','This record belongs to a different fictional account.');
    requireThat(Number(values.version)===item.version,'CONFLICT','The record changed. Reopen it and review the latest version.');
    before=item.status;
    record=item;
  };
  const step=(item,allowed)=>requireThat(allowed.includes(item.status),'INVALID_STATE','That action is unavailable at the current status.');
  const has=(value,options)=>options.includes(value);
  const source=claim&&sourceFor(claim.source);
  const newTask=(category,source=null)=>{
    const duplicate=next.cases.find(item=>item.patient===patient.id&&item.source===source&&item.category===category&&!['cancelled','resolved'].includes(item.status));
    if(duplicate&&source){record=duplicate;before=duplicate.status;event='existing_case_opened';return duplicate;}
    const created=addCase(next,{id:'task-'+request,patient:patient.id,category,owner:patient.advocate,due:advance(3,state.clock),source});
    next.cases.push(created);record=created;return created;
  };
  switch(action){
    case 'role':
      requireThat(roles.includes(values.value),'FORBIDDEN','Unknown demo role.');
      before=state.role;next.role=values.value;break;
    case 'patient':
      requireThat(patientFor(values.value),'NOT_FOUND','Unknown fictional account.');
      before=state.patient;next.patient=values.value;break;
    case 'large':
      before=state.large;next.large=!state.large;break;
    case 'clock':
      roleIs('Operations');before=state.clock;next.clock=advance(1,state.clock);break;
    case 'reset':
      roleIs('Operations');requireThat(values.consent,'REVOKED','Confirm the demo reset.');return seed();
    case 'education':
      roleIs('Patient');event='education_completed';break;
    case 'coverage':
      roleIs('Patient');
      requireThat(plans.some(item=>item.name===values.plan),'NOT_FOUND','Select a fictional plan.');
      requireThat(['Monthly cost','Provider continuity'].includes(values.budget)&&['Provider A','Any provider'].includes(values.provider)&&
        ['Medication X','None'].includes(values.medication)&&['Local','Travel often'].includes(values.travel)&&
        ['Large text','Written recap','Captions'].includes(values.access),'FORBIDDEN','Use the fictional selections.');
      next.checks[patient.id]={...values,time:state.clock};event='coverage_check_completed';break;
    case 'comprehension': {
      roleIs('Patient');
      const expected={invoice:'Confirm with a bill',unknown:'Verify with the payer',authority:'Patient authorization'};
      requireThat(Object.keys(expected).every(field=>typeof values[field]==='string')&&
        ['Clear','Unclear','Prefer not to answer'].includes(values.trust),'NEEDS_EVIDENCE','Choose an answer for each fictional question.');
      const answers=Object.fromEntries(Object.entries(expected).map(([field,correct])=>[field,values[field]===correct]));
      next.comprehension[patient.id]={answers,trust:values.trust,time:state.clock};
      event='comprehension_completed';break;
    }
    case 'open-claim': {
      roleIs('Patient','Advocate');
      const selected=sourceFor(values.source);
      requireThat(selected?.patient===patient.id,'FORBIDDEN','Choose a notice for the selected fictional account.');
      const digest=fingerprint(selected.text);
      const existing=next.claims.find(item=>item.patient===patient.id&&item.ref===selected.ref);
      if(existing){
        record=existing;before=existing.status;
        if(existing.notices.some(item=>item.hash===digest)){event='duplicate_notice_linked';break;}
        requireThat(!['simulated_submitted','waiting_external','decision_received','closed','cancelled'].includes(existing.status),
          'INVALID_STATE','Reopen or resolve the current packet before changing its source.');
        existing.notices.push({source:selected.id,hash:digest,time:state.clock});
        Object.assign(existing,{source:selected.id,status:'evidence_needed',verified:false,verifiedDeadline:null,attachment:null,review:null,consent:null});
        event='notice_version_added';break;
      }
      record={id:'claim-'+selected.ref,patient:patient.id,ref:selected.ref,source:selected.id,
        notices:[{source:selected.id,hash:digest,time:state.clock}],owner:patient.advocate,status:'draft',version:0,
        verified:false,verifiedDeadline:null,attachment:null,correction:null,draft:null,draftVersion:0,review:null,consent:null,
        outcome:null,history:[],opened:state.clock,updated:state.clock};
      next.claims.push(record);event='claim_fixture_selected';break;
    }
    case 'explain':
      roleIs('Patient','Advocate');access(claim);event='explanation_viewed';break;
    case 'request-help':
      roleIs('Patient');access(claim);
      newTask('Missing records',claim.id);
      if(!next.journeys[patient.id])next.journeys[patient.id]='requested';
      event='advocate_requested';break;
    case 'advocacy-interest':
      roleIs('Patient');
      requireThat(!next.journeys[patient.id],'CONFLICT','A voluntary advocacy request already exists.');
      requireThat(values.consent,'REVOKED','Confirm the local request.');
      next.journeys[patient.id]='requested';newTask('Follow-up','advocacy-interest');event='advocate_requested';break;
    case 'eligibility':
      roleIs('Advocate');
      requireThat(next.journeys[patient.id]==='requested'&&values.confirm,'INVALID_STATE','Verify the fictional request before changing eligibility.');
      next.journeys[patient.id]='eligible';event='eligibility_verified_mock';break;
    case 'intake':
      roleIs('Advocate');
      requireThat(next.journeys[patient.id]==='eligible'&&values.confirm&&next.appointments.some(item=>
        item.patient===patient.id&&item.status==='confirmed'&&Date.parse(item.slot.replace(' ET','-05:00'))<=Date.parse(state.clock)),
        'INVALID_STATE','A verified fictional request and a confirmed appointment on or before the demo date are required.');
      next.journeys[patient.id]='attended';event='intake_completed_mock';break;
    case 'activate':
      roleIs('Advocate');
      requireThat(next.journeys[patient.id]==='attended'&&values.confirm,'INVALID_STATE','Confirm an appropriate fictional intake before activation.');
      next.journeys[patient.id]='activated';event='advocate_activated';break;
    case 'deadline-task':
      roleIs('Advocate');access(claim);
      requireThat(!claim.verifiedDeadline,'INVALID_STATE','This claim already has a verified deadline.');
      newTask('Follow-up',claim.id).next='Ask the fictional payer to verify the deadline; no date inferred';
      event='deadline_verification_requested';break;
    case 'verify': {
      roleIs('Advocate');access(claim);step(claim,['draft','evidence_needed','ready_for_review','approved','authorized']);
      requireThat(values.confirm,'NEEDS_EVIDENCE','Confirm field review before verifying.');
      requireThat(!source.conflict||values.manual,'NEEDS_EVIDENCE','Attach fictional payer reconciliation before verifying conflicting dates.');
      requireThat(!values.correct||has(values.reason,['Payer clarification','Source reconciliation']),'NEEDS_EVIDENCE','Select a correction reason.');
      claim.correction=values.correct?{field:'Stated reason',value:'Payer clarification pending',reason:values.reason,time:state.clock}:null;
      claim.verified=true;claim.verifiedDeadline=source.conflict?null:source.deadline;
      claim.status='evidence_needed';claim.review=null;claim.consent=null;event='evidence_verified';details=claim.verifiedDeadline?'Verified deadline: '+claim.verifiedDeadline:null;break;
    }
    case 'attach':
      roleIs('Advocate');access(claim);step(claim,['draft','evidence_needed','ready_for_review','approved','authorized']);
      requireThat(values.confirm,'NEEDS_EVIDENCE','Verify the synthetic record before attaching.');
      claim.attachment={document:'DOC-'+source.id,page:1,excerpt:source.needed+' verified against '+source.ref,time:state.clock};
      claim.status='evidence_needed';claim.review=null;claim.consent=null;event='evidence_attached';break;
    case 'draft':
      roleIs('Advocate');access(claim);step(claim,['draft','evidence_needed','ready_for_review','approved','authorized']);
      requireThat(claim.verified&&claim.attachment,'NEEDS_EVIDENCE','Verify the notice and supporting record before drafting.');
      requireThat(has(values.wording,['Standard request','Request written explanation']),'NEEDS_EVIDENCE','Select supported draft wording.');
      claim.draftVersion++;
      claim.draft={version:claim.draftVersion,patient:patient.name,insurer:source.payer,reference:source.ref,date:source.date,
        reason:claim.correction?.value??source.reason,request:values.wording==='Standard request'?'Please review the decision using the attached record.':'Please review the decision and explain the outcome in writing.',
        records:[claim.attachment.document,source.id,'POL-'+patient.id],missing:claim.verifiedDeadline?[]:['Verified deadline'],recipient:'Fictional payer review team',
        fingerprint:fingerprint(source.text+'|'+claim.attachment.excerpt+'|'+values.wording+'|'+(claim.correction?.value??''))};
      claim.review=null;claim.consent=null;claim.status='ready_for_review';event='draft_generated';break;
    case 'review':
      roleIs('Reviewer');access(claim);step(claim,['ready_for_review']);
      requireThat(claim.verified&&claim.attachment&&claim.draft&&Number(values.draft)===claim.draftVersion,
        'CONFLICT','Review the current evidence and draft version.');
      requireThat(has(values.decision,['Approve','Reject'])&&has(values.reason,['Evidence verified','Needs clarification','Missing evidence']) &&
        (values.decision==='Approve'?values.reason==='Evidence verified':values.reason!=='Evidence verified'),'NEEDS_EVIDENCE','Choose a decision and a matching review reason.');
      claim.review={draft:claim.draftVersion,fingerprint:claim.draft.fingerprint,reviewer:'Taylor Reed · Reviewer',decision:values.decision,reason:values.reason,time:state.clock};
      claim.status=values.decision==='Approve'?'approved':'evidence_needed';event='draft_reviewed';details=values.decision;break;
    case 'authorize':
      roleIs('Patient');access(claim);step(claim,['approved']);
      requireThat(values.consent&&claim.review?.decision==='Approve'&&claim.review.draft===claim.draftVersion&&claim.review.fingerprint===claim.draft?.fingerprint,'REVOKED','Authorization requires the current approved packet and explicit consent.');
      claim.consent={purpose:'Simulated local submission',fields:['Fictional alias','Claim reference','Verified record identifiers'],
        recipient:source.payer,draft:claim.draftVersion,granted:state.clock,expires:advance(2,state.clock),revoked:null};
      claim.status='authorized';event='authorization_granted';break;
    case 'revoke':
      roleIs('Patient');access(claim);step(claim,['authorized']);
      claim.consent.revoked=state.clock;claim.status='approved';event='consent_revoked';break;
    case 'submit':
      roleIs('Advocate');access(claim);step(claim,['authorized']);
      requireThat(claim.consent?.draft===claim.draftVersion&&!claim.consent.revoked&&claim.consent.expires>state.clock,'REVOKED','Authorization is missing, expired or revoked.');
      requireThat(claim.review?.decision==='Approve'&&claim.review.draft===claim.draftVersion&&claim.review.fingerprint===claim.draft?.fingerprint,
        'CONFLICT','The packet requires a current review.');
      claim.confirmation='DEMO-'+request.slice(0,10);claim.status='simulated_submitted';event='simulated_submitted';break;
    case 'wait':
      roleIs('Advocate');access(claim);step(claim,['simulated_submitted']);claim.status='waiting_external';break;
    case 'outcome':
      roleIs('Advocate');access(claim);step(claim,['waiting_external']);
      requireThat(outcomes.includes(values.value),'NEEDS_EVIDENCE','Select a synthetic decision notice.');
      claim.outcome={decision:values.value,evidenceId:'DEC-'+source.ref+'-'+claim.draftVersion,excerpt:decisionText[values.value],
        time:state.clock,patientConfirmed:false};
      claim.status='decision_received';event='outcome_recorded';details=values.value;break;
    case 'close':
      roleIs('Patient','Advocate');access(claim);step(claim,['decision_received']);
      requireThat(values.confirm&&claim.outcome?.evidenceId&&claim.outcome.decision!=='More information requested','NEEDS_EVIDENCE','Confirm a documented final decision first.');
      claim.outcome.patientConfirmed=role==='Patient';
      claim.outcome.closed=state.clock;claim.status='closed';
      event=claim.outcome.decision==='Overturned'?'case_resolved_verified':'claim_closed';break;
    case 'reopen':
      roleIs('Advocate');access(claim);step(claim,['closed','decision_received']);
      requireThat(has(values.reason,['New record available','Additional information requested']),'NEEDS_EVIDENCE','Select a reopening reason.');
      claim.status='evidence_needed';claim.review=null;claim.consent=null;details=values.reason;break;
    case 'cancel-claim':
      roleIs('Patient','Advocate');access(claim);step(claim,['draft','evidence_needed','ready_for_review','approved','authorized']);
      requireThat(has(values.reason,['No longer pursuing','Created in error']),'NEEDS_EVIDENCE','Select a cancellation reason.');
      claim.status='cancelled';claim.consent=null;details=values.reason;break;
    case 'restart-claim':
      roleIs('Patient','Advocate');access(claim);step(claim,['cancelled']);
      Object.assign(claim,{status:'draft',verified:false,verifiedDeadline:null,attachment:null,draft:null,review:null,consent:null,correction:null});break;
    case 'dispute':
      roleIs('Patient');
      requireThat(eobs.some(item=>item.id===values.source&&item.patient===patient.id),'FORBIDDEN','Choose a billing item from your demo account.');
      newTask('Billing',values.source);if(!before)event='dispute_opened';break;
    case 'new-case':
      roleIs('Patient');requireThat(caseCategories.includes(values.category),'NOT_FOUND','Select a valid case category.');newTask(values.category);break;
    case 'follow-up':
      roleIs('Patient');access(task);step(task,['new','assigned','in_progress','waiting_external']);
      requireThat(has(values.value,['Request status update','Request reassignment']),'NEEDS_EVIDENCE','Select a follow-up option.');
      task.next=values.value;details=values.value;break;
    case 'case-step': {
      roleIs('Advocate','Operations');access(task);
      const rules={new:['assigned','cancelled'],assigned:['in_progress','cancelled'],in_progress:['waiting_external','resolved','cancelled'],
        waiting_external:['in_progress','resolved','cancelled'],resolved:['in_progress'],cancelled:[]};
      requireThat(rules[task.status].includes(values.value),'INVALID_STATE','Select a valid case transition.');
      if(values.value==='resolved'){
        requireThat(has(values.reason,['Patient confirmed','External documentation verified']),'NEEDS_EVIDENCE','Select documented resolution evidence.');
        task.resolution={evidenceId:'RES-'+task.id+'-'+task.version,time:state.clock,reason:values.reason};
        event=task.category==='Billing'?'dispute_resolved':'case_resolved_verified';
      }
      if(task.status==='resolved'){
        requireThat(values.reason==='New information','NEEDS_EVIDENCE','Select a reopening reason.');
        task.resolution=null;event='case_reopened';
      }
      if(values.value==='cancelled')requireThat(values.reason==='No longer needed','NEEDS_EVIDENCE','Select a cancellation reason.');
      task.status=values.value;task.next=values.value==='resolved'?'Documented outcome':values.value==='cancelled'?'No further action':
        values.value==='waiting_external'?'Await external documentation':'Review the next administrative action';
      details=values.reason;break;
    }
    case 'assign':
      roleIs('Advocate','Operations');access(task);step(task,['new','assigned','in_progress','waiting_external']);
      requireThat(owners.includes(values.value)&&values.value!==task.owner,'INVALID_STATE','Choose a different authorized owner.');
      details='From '+task.owner+' to '+values.value;task.owner=values.value;if(task.status==='new')task.status='assigned';break;
    case 'escalate':
      roleIs('Advocate','Operations');access(task);step(task,['new','assigned','in_progress','waiting_external']);
      requireThat(task.due<state.clock&&task.owner!==owners[2],'INVALID_STATE','Task is not eligible for escalation.');
      task.owner=owners[2];task.next='Supervisor review of missed internal target';event='task_overdue';break;
    case 'summary':
      roleIs('Advocate');access(task);step(task,['new','assigned','in_progress','waiting_external']);
      requireThat(has(values.value,['Accept','Edit','Reject']),'INVALID_STATE','Select a disposition.');
      task.summary={status:values.value,source:task.id,version:task.version,
        text:values.value==='Reject'?null:values.value==='Edit'?task.category+' requires a documented follow-up.':task.category+': '+task.next,
        time:state.clock};break;
    case 'book':
      roleIs('Patient');
      requireThat(values.consent&&slots.includes(values.slot)&&Date.parse(values.slot.replace(' ET','-05:00'))>Date.parse(state.clock),'REVOKED','Choose a future demo slot and acknowledge the estimate.');
      requireThat(!next.appointments.some(item=>item.patient===patient.id&&item.slot===values.slot&&item.status==='confirmed'),'CONFLICT','That slot is already confirmed.');
      requireThat(!values.fail,'INVALID_STATE','Simulated booking failure. Nothing was booked. Clear the failure option and retry.');
      record={id:'visit-'+request,patient:patient.id,status:'confirmed',slot:values.slot,version:0,channel:patient.channel,owner:patient.advocate,
        consent:{purpose:'Appointment confirmation',time:state.clock},history:[],notification:'Local confirmation recorded'};
      next.appointments.push(record);event='intake_scheduled_mock';break;
    case 'cancel-visit':
    case 'change-visit':
      roleIs('Patient');access(appointment);step(appointment,['confirmed']);
      requireThat(values.consent,'REVOKED','Confirm the appointment change.');
      if(action==='change-visit'){
        requireThat(slots.includes(values.slot)&&values.slot!==appointment.slot&&Date.parse(values.slot.replace(' ET','-05:00'))>Date.parse(state.clock)&&
          !next.appointments.some(item=>item.patient===patient.id&&item.slot===values.slot&&item.status==='confirmed'),
          'CONFLICT','Choose a different available future slot.');
        appointment.slot=values.slot;appointment.consent={purpose:'Appointment change',time:state.clock};appointment.notification='Local change confirmation';
      }else{appointment.status='cancelled';appointment.notification='Local cancellation confirmation';}
      break;
    default:error('INVALID_STATE','Action unavailable in this simulation.');
  }
  if(record && event!=='duplicate_notice_linked' && event!=='existing_case_opened'){
    record.version++;
    record.updated=state.clock;
    record.history.push({action:event,before,after:record.status,time:state.clock,role,request,details});
  }
  const after=record?.status??values.value??null;
  next.audit.push({id:'audit-'+request,request,time:state.clock,role,patient:record?.patient??patient.id,action:event,
    reference:record?.id??null,before,after,details});
  next.events.push({id:'event-'+request,request,type:event,subject:record?.patient??patient.id,caseAlias:record?.id??null,role,
    time:state.clock,channel:patientFor(record?.patient??patient.id).channel,cohort:'Interactive demo',schema:1});
  return next;
}

export const analyticsEvents=state=>[...historical,...state.events];
