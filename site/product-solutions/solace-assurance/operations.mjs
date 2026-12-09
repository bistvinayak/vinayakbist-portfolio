import {analyticsEvents} from './domain.mjs?v=3678077adff8';
import {patientFor} from './domain.mjs?v=3678077adff8';
import {funnel,percentile,economics,rate} from './analytics.mjs?v=3678077adff8';
import {evaluations} from './evaluation.mjs?v=3678077adff8';
import {escape,money,formatDate,label,link,panel,heading,tag,empty,note,select,form,click,table,metrics,hint} from './ui.mjs?v=3678077adff8';
import {caseRows} from './patient.mjs?v=3678077adff8';

const percent=value=>value===null?'N/A':value.toFixed(1)+'%';
const duration=value=>value===null?'N/A':value.toFixed(1)+' hours';
const age=(first,last)=>(Date.parse(last)-Date.parse(first))/3600000;
export const economicsDefaults={traffic:10000,completion:40,request:25,eligibility:60,activation:70,perActivation:200,assessment:5,fixed:40000,cases:2000,minutes:20,hourly:40};
export const eventSheet=items=>[['Event ID','Type','Anonymous subject','Case alias','Role','UTC','Channel','Cohort','Request ID','Schema'],
  ...items.map(item=>[item.id,item.type,item.subject,item.caseAlias,item.role,item.time,item.channel,item.cohort,item.request,item.schema])];
export function filteredEvents(state,controls){
  return analyticsEvents(state).filter(item=>(controls.channel==='All'||controls.channel===item.channel)&&
    (controls.cohort==='All'||controls.cohort===item.cohort)&&(controls.window==='All'||item.time.startsWith('2026-12')));
}
export function opsPage(state,controls){
  const events=filteredEvents(state,controls);
  const result=funnel(events);
  const include=item=>controls.cohort!=='December baseline'&&(controls.channel==='All'||patientFor(item.patient)?.channel===controls.channel)&&
    (controls.window==='All'||item.opened.startsWith('2026-12'));
  const cases=state.cases.filter(include);
  const claims=state.claims.filter(include);
  const overdue=cases.filter(item=>!['resolved','cancelled'].includes(item.status)&&item.due<state.clock);
  const verified=new Set([...cases.filter(item=>item.status==='resolved'&&item.resolution?.time.startsWith(state.clock.slice(0,7))),
    ...claims.filter(item=>item.status==='closed'&&item.outcome?.decision==='Overturned'&&item.outcome.closed?.startsWith(state.clock.slice(0,7)))].map(item=>item.patient));
  const resolved=cases.filter(item=>item.resolution).map(item=>age(item.opened,item.resolution.time));
  const responses=cases.flatMap(item=>{
    const first=item.history.find(event=>['Advocate','Operations'].includes(event.role));
    return first?[age(item.opened,first.time)]:[];
  });
  const reviewEvents=events.filter(item=>item.type==='draft_reviewed');
  const rejected=state.audit.filter(item=>item.action==='draft_reviewed'&&item.details==='Reject'&&events.some(event=>event.request===item.request)).length;
  const atRisk=claims.filter(item=>!['closed','cancelled'].includes(item.status)&&item.verifiedDeadline&&
    age(state.clock,item.verifiedDeadline+'T23:59:59.000Z')<=168);
  const backlog=claims.filter(item=>!['closed','cancelled'].includes(item.status)&&(!item.verified||!item.attachment||item.status==='waiting_external'));
  const activeSubjects=new Set(events.filter(item=>item.type==='advocate_activated').map(item=>item.subject));
  const complaintSubjects=new Set(events.filter(item=>item.type==='dispute_opened'&&activeSubjects.has(item.subject)).map(item=>item.subject));
  const quizzes=Object.entries(state.comprehension).filter(([id,item])=>controls.cohort!=='December baseline'&&
    (controls.channel==='All'||patientFor(id)?.channel===controls.channel)&&(controls.window==='All'||item.time.startsWith('2026-12'))).map(([,item])=>item);
  return heading('Operations Analytics','Resolution and follow-through','Synthetic records only. The baseline funnel and interactive case events are separate cohorts.')+
    panel('Scope and exports','<div class="toolbar">'+select('channel','Communication channel',['All','Phone','Text','Video'],controls.channel)+
      select('cohort','Cohort',['All','December baseline','Interactive demo'],controls.cohort)+select('window','Time window',['All','December 2026'],controls.window)+
      click('events','Export filtered events CSV')+'</div>')+
    metrics([['Unique verified successes this month',verified.size],['Cases closed',cases.filter(item=>item.status==='resolved').length+claims.filter(item=>item.status==='closed').length],
      ['7-day activation',percent(result.activatedWithinSeven)],['Overdue internal tasks',overdue.length],
      ['Median case resolution',duration(percentile(resolved,.5))],['Median / P90 first response',duration(percentile(responses,.5))+' / '+duration(percentile(responses,.9))],
      ['Review rework',percent(rate(rejected,reviewEvents.length))],['Billing disputes per 100 activated patients',percent(rate(complaintSubjects.size,activeSubjects.size))],
      ['Coverage comprehension',percent(rate(quizzes.flatMap(item=>Object.values(item.answers)).filter(Boolean).length,quizzes.length*3))],
      ['Reported next-step clarity',percent(rate(quizzes.filter(item=>item.trust==='Clear').length,quizzes.filter(item=>item.trust!=='Prefer not to answer').length))]])+
    panel('Advocacy funnel',table(['Ordered stage','Unique subjects','Conversion from previous stage','Drill-down'],result.rows.map((row,index)=>[
      escape(label(row.stage)),row.count,percent(row.conversion),click('drill','Inspect stage',index)
    ]))+'<p>Stage rates use the prior eligible stage. Started but incomplete records may be pending. Advisory enrollment is outside this demo.</p>'+
      (controls.drill!==null?note('Anonymized subjects: '+(result.rows[controls.drill]?.subjects.join(', ')||'None')):''))+
    panel('Claims requiring attention',table(['Reference','Deadline','Status','Evidence'],[...new Set([...atRisk,...backlog])].map(item=>[
      link('/demo/claims/'+item.id,item.ref),formatDate(item.verifiedDeadline),tag(item.status),
      item.verified&&item.attachment?'Verified source and supporting record':'Missing verification or record'
    ])))+
    panel('Overdue tasks by owner',table(['Owner','Overdue tasks'],[...new Set(overdue.map(item=>item.owner))].map(owner=>[escape(owner),overdue.filter(item=>item.owner===owner).length]))+
      caseRows(overdue))+
    panel('Outcomes and guardrails','<p>What counts as verified resolution '+hint('Verified resolution')+'</p>'+table(['Metric','Observed synthetic count'],[
      ...['Overturned','Upheld','Partial','More information requested'].map(name=>[name,claims.filter(item=>item.outcome?.decision===name).length]),
      ['Reopened cases',events.filter(item=>['reopen','case_reopened'].includes(item.type)).length],
      ['Consent revoked',events.filter(item=>item.type==='consent_revoked').length],
      ['Cancelled appointments',state.appointments.filter(item=>include({...item,opened:item.consent.time})&&item.status==='cancelled').length]
    ])+'<p>Verified success requires outcome evidence. Upheld or merely submitted claims are excluded. Unauthorized actions are blocked and tested in the evaluation suite.</p>');
}
export function qualityPage(state,filter){
  const results=evaluations();
  const shown=results.filter(item=>filter==='All'||(filter==='Passed'?item.pass:!item.pass));
  return heading('AI Evaluation Dashboard','Check evidence and safeguards','Actual results from deterministic synthetic fixtures. These are not live model performance claims.')+
    metrics([['Scenario fixtures executed',results.length],['Passed',results.filter(item=>item.pass).length],
      ['Failed',results.filter(item=>!item.pass).length],['Case backlog',state.cases.filter(item=>!['resolved','cancelled'].includes(item.status)).length]])+
    panel('Evaluation results',select('evaluation-filter','Evaluation outcome',['All','Passed','Failed'],filter)+
      table(['Scenario','Expected','Observed','Result'],shown.map(item=>[escape(item.scenario),escape(item.expected),escape(item.actual),tag(item.pass?'Pass':'Fail')])))+
    panel('Qualitative review themes','<p>Billing clarity, responsiveness, accessibility, appointment consent and continuity are hypotheses to validate in interviews. The synthetic data contains no review quotes or representative frequency claims.</p>');
}
export function auditPage(state){
  return heading('Operations','Audit history','Append-only local action evidence. No notice text is included in exports.')+
    panel('Recorded actions',click('audit','Export audit CSV')+table(['Local date','Role','Action','Reference','Previous','Result','Request ID'],state.audit.slice().reverse().map(item=>
      [formatDate(item.time),item.role,label(item.action),item.reference,item.before,item.after,item.request].map(escape))));
}
export function economicsPage(values){
  const result=economics(values);
  const labels=['Education prospects','Complete review (%)','Request advocacy (%)','Appropriate eligibility (%)','Activate (%)',
    'Contribution per activation (USD)','Cost per assessment (USD)','Fixed build cost (USD)','Cases handled','Minutes recovered per case','Labor value per hour (USD)'];
  return heading('Business Opportunity Simulator','Model a trust-first pathway','Explore assumptions for appropriate advocacy activation. No actual insurance, pricing or reimbursement data.')+
    panel('Adjust the assumptions',form('economics','<div class="form-grid">'+Object.keys(economicsDefaults).map((field,index)=>
      `<label>${labels[index]}<input name="${field}" type="number" min="0" max="${index>=1&&index<=4?100:100000000}" step=".01" required value="${escape(values[field])}"></label>`).join('')+'</div>','Recalculate')+
      click('economics-reset','Restore example assumptions'))+
    panel('Expected advocacy economics',metrics([['Completed assessments',result.complete.toLocaleString()],['Appropriately activated',result.activated.toLocaleString()],
      ['Contribution from activation',money(result.gross)],['Variable assessment cost',money(result.variable)],['Modeled net contribution',money(result.net)]])+
      '<p>Per-activation contribution assumes ordinary advocacy service costs are already deducted. Future insurance partner revenue is excluded.</p>')+
    panel('Separate operational capacity',metrics([['Hours recovered',result.hours.toFixed(1)],['Theoretical capacity value',money(result.capacity)]])+
      '<p>Recovered staff time is not realized cash savings. It is excluded from the contribution total.</p>');
}
