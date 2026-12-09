import {fixtures,policy} from './fixtures.mjs?v=3678077adff8';
import {extraction,sourceFor,visible,outcomes} from './domain.mjs?v=3678077adff8';
import {escape,formatDate,label,link,panel,heading,tag,note,empty,select,hidden,check,form,click,table,history,hint} from './ui.mjs?v=3678077adff8';

const guide={
  draft:'Review the notice and identify the supporting record.',
  evidence_needed:'Ask the advocate to verify and attach the supporting record.',
  ready_for_review:'A separate reviewer must check the current draft.',
  approved:'The patient can review and authorize this version.',
  authorized:'The advocate can simulate local submission while consent is active.',
  simulated_submitted:'Record that the simulated packet is waiting for a response.',
  waiting_external:'Wait for a synthetic payer decision. Internal targets do not promise a response date.',
  decision_received:'Read the documented outcome and decide whether to close or request more evidence.',
  closed:'The documented outcome remains in the case history.',
  cancelled:'Restart the fictional case if needed.'
};
export function claimsPage(state){
  const notices=fixtures.filter(item=>item.patient===state.patient);
  const selected=state.claims.filter(item=>visible(state,item)&&(state.role==='Operations'||state.role==='Reviewer'||item.patient===state.patient));
  return heading('Claims Copilot','Understand a denial','Select a fictional notice. No uploads or real claim submissions.')+
    (['Patient','Advocate'].includes(state.role)?panel('Synthetic notice gallery',`<div class="grid">${notices.map(item=>`<article class="mini">
      <h3>${escape(item.type)}${item.revision?' · Revised notice':''}</h3><p>${item.id} · ${item.ref}</p>
      <p>${escape(extraction(item).summary)}</p>${form('open-claim',hidden('source',item.id),'Open notice')}</article>`).join('')}</div>`):'')+
    panel('Claim cases',table(['Reference','Status','Owner','Verified deadline','Updated'],selected.map(item=>[
      link('/demo/claims/'+item.id,item.ref),tag(item.status),escape(item.owner),escape(formatDate(item.verifiedDeadline)),escape(formatDate(item.updated))
    ])));
}

const fields=[
  ['Patient alias','patient'],['Fictional insurer','insurer'],['Notice reference','reference'],['Decision date','date'],
  ['Stated reason','reason'],['Requested review','request'],['Supporting records','records'],
  ['Missing records','missing'],['Recipient placeholder','recipient']
];
const packet=claim=>claim.draft?table(['Packet field','Value'],fields.map(([name,key])=>[name,escape(
  Array.isArray(claim.draft[key])?claim.draft[key].join(', ')||'None identified':claim.draft[key])])):empty('No appeal packet yet. An advocate must verify and attach evidence first.');
const worksheet=claim=>click('worksheet','Download DEMO worksheet',claim.id);
const allowed=(status,states)=>states.includes(status);
export function claimDetail(state,id,tab){
  const claim=state.claims.find(item=>item.id===id&&visible(state,item));
  if(!claim)return heading('Claims Copilot','Claim unavailable','Choose an authorized fictional account.')+link('/demo/claims','Back to claims');
  const source=sourceFor(claim.source);
  const extracted=extraction(source);
  const edit=['draft','evidence_needed','ready_for_review','approved','authorized'];
  const isAdvocate=state.role==='Advocate';
  const isPatient=state.role==='Patient';
  const revocable=isPatient&&claim.status==='authorized';
  const shown=tab||'evidence';
  const tabs=['evidence','draft','timeline'];
  if(state.role==='Operations')return heading('Claims operations',escape(claim.ref),'Administrative status and ownership.')+
    link('/demo/ops','Back to operations')+
    panel('Status and schedule',tag(claim.status)+`<p>Owner: ${escape(claim.owner)} · Verified deadline: ${formatDate(claim.verifiedDeadline)}</p>
      <p>${escape(guide[claim.status])}</p>`)+panel('Administrative history',history(claim.history));
  const explanation=panel('Plain-language explanation',note('Simulated AI · grounded in the selected notice')+
    '<p>'+escape(extracted.summary)+'</p><p><strong>Next step</strong> '+escape(extracted.nextActions.join(' · '))+'</p>'+
    (extracted.refusalReason?note(extracted.refusalReason):'')+
    (extracted.missing.length?note('Deadline needs verification. No statutory date is inferred.'):'')+
    (isPatient?form('explain','','Mark explanation reviewed',claim)+form('request-help','','Request advocate help',claim):''));
  const evidence=explanation+panel('Source notice',`<p>${source.id} · Page 1 · ${escape(source.payer)} · ${formatDate(source.date)}</p><blockquote>${escape(source.text)}</blockquote>`+
    table(['Field','Extracted value','Document evidence','Verification'],extracted.fields.map(field=>[
      escape(field.name),escape(field.value??'Unknown'),escape(field.offset<0?'Not stated':field.document+' · page '+field.page+' · chars '+field.offset+'–'+field.end+' · '+field.excerpt),
      escape(claim.verified&&field.verification!=='Needs verification'?'Verified':field.verification)
    ]))+
    (claim.correction?note('Correction retained separately: '+claim.correction.value+' · '+claim.correction.reason):'')+
    '<p>Policy excerpt · POL-'+claim.patient+' · v1 · verified in fixture Dec 8, 2026</p><blockquote>'+escape(policy)+'</blockquote>'+
    (claim.attachment?note(claim.attachment.document+' · '+claim.attachment.excerpt):note('Supporting record missing: '+source.needed))+
    (isAdvocate&&allowed(claim.status,edit)?form('verify',
      check('confirm','I compared the extracted fields to the synthetic notice.',true)+
      (source.conflict?check('manual','Fictional payer reconciliation reviewed; deadline remains unknown.'):'')+
      check('correct','Mark stated reason as pending payer clarification')+
      select('reason','Correction reason',['Payer clarification','Source reconciliation']),'Verify extracted evidence',claim)+
      form('attach',check('confirm','I verified the seeded '+source.needed+' for this claim.',true),'Attach verified synthetic record',claim):''));
  const deadlineTask=isAdvocate&&!claim.verifiedDeadline&&allowed(claim.status,edit)?
    form('deadline-task','','Create deadline verification task',claim):'';
  const review=claim.review?note('Review: '+claim.review.decision+' · '+claim.review.reason+' · draft v'+claim.review.draft+' · '+claim.review.reviewer):'';
  const draft=panel('Appeal worksheet',note('DEMO · Simulated AI text, human verification required. Nothing leaves the browser.')+
    '<p>Review and patient authorization '+hint('Authorization')+'</p>'+packet(claim)+review+
    (isAdvocate&&allowed(claim.status,edit)?form('draft',select('wording','Draft wording',['Standard request','Request written explanation']),
      claim.draft?'Revise draft':'Generate draft',claim):'')+
    (state.role==='Reviewer'&&claim.status==='ready_for_review'?form('review',hidden('draft',claim.draftVersion)+
      select('decision','Review decision',['Approve','Reject'])+select('reason','Review reason',['Evidence verified','Needs clarification','Missing evidence']),'Record review',claim):'')+
    (isPatient&&claim.status==='approved'?form('authorize',
      note('Packet includes fictional alias, reference and record identifiers. Recipient: '+source.payer+'. Local consent expires after two simulated days.')+
      check('consent','Authorize this approved version for simulated submission.',true),'Authorize reviewed packet',claim):'')+
    (revocable?form('revoke','','Revoke authorization',claim):'')+
    (claim.consent?note('Authorization expires '+formatDate(claim.consent.expires)+(claim.consent.revoked?' · revoked':'')+'.'):'')+
    (isAdvocate&&claim.status==='authorized'?form('submit','','Simulate submission',claim):'')+
    (isAdvocate&&claim.status==='simulated_submitted'?form('wait','','Mark waiting for simulated response',claim):'')+
    (isAdvocate&&claim.status==='waiting_external'?form('outcome',select('value','Synthetic payer response',outcomes),'Record simulated decision',claim):'')+
    (claim.outcome?note(claim.outcome.decision+' · '+claim.outcome.evidenceId+
       (claim.outcome.decision==='Upheld'?' · Closed does not mean the issue was resolved successfully.':''))+
       '<blockquote>'+escape(claim.outcome.excerpt)+'</blockquote>':'')+
    ((isPatient||isAdvocate)&&claim.status==='decision_received'&&claim.outcome.decision!=='More information requested'?
      form('close',check('confirm',isPatient?'I acknowledge the documented decision.':'Objective decision evidence reviewed.',true),'Close documented case',claim):'')+
    (isAdvocate&&allowed(claim.status,['closed','decision_received'])?form('reopen',select('reason','Reopening reason',['New record available','Additional information requested']),'Reopen case',claim):'')+
    ((isPatient||isAdvocate)&&allowed(claim.status,edit)?form('cancel-claim',select('reason','Cancellation reason',['No longer pursuing','Created in error']),'Cancel workflow',claim):'')+
    ((isPatient||isAdvocate)&&claim.status==='cancelled'?form('restart-claim','','Restart workflow',claim):'')+
    (claim.confirmation?note('Local receipt: '+claim.confirmation+' · No information was transmitted.'):'')+worksheet(claim));
  const timeline=panel('Status history',history(claim.history)+table(['Notice version','Fingerprint','Added'],claim.notices.map(item=>
    [escape(item.source),escape(item.hash),escape(formatDate(item.time))])));
  return heading('Claims Copilot',escape(claim.ref),'Fictional notice · '+escape(source.type))+
    '<div class="toolbar">'+link('/demo/claims','Back to claims')+tag(claim.status)+'</div>'+
    panel('Next action',`<p>${escape(guide[claim.status])}</p><p>Owner: ${escape(claim.owner)} · Verified deadline: ${formatDate(claim.verifiedDeadline)} ${hint('Verified deadline')} · Updated: ${formatDate(claim.updated)}</p>`)+
    '<nav class="toolbar tabs" aria-label="Claim views">'+tabs.map(item=>link('/demo/claims/'+id+'/'+item,label(item),shown===item?'chosen':'')).join('')+'</nav>'+
    (shown==='draft'?draft:shown==='timeline'?timeline:evidence+deadlineTask);
}
