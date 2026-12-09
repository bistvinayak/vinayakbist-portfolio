import {fixtures,eobs,now} from './fixtures.mjs?v=3678077adff8';
import {seed,mutate,extraction,explainCoverage,eobValid,visible} from './domain.mjs?v=3678077adff8';
const action=(state,name,params={})=>mutate(state,name,params,name+'-'+state.audit.length);
export const asRole=(state,role)=>action(state,'role',{value:role});
export const claimAction=(state,name,params={})=>action(state,name,{id:state.claims[0].id,version:state.claims[0].version,...params});
export function approved(){
  let state=action(seed(),'open-claim',{source:'N-101'});
  state=asRole(state,'Advocate');
  state=claimAction(state,'verify',{confirm:true});
  state=claimAction(state,'attach',{confirm:true});
  state=claimAction(state,'draft',{wording:'Standard request'});
  state=asRole(state,'Reviewer');
  return claimAction(state,'review',{draft:1,decision:'Approve',reason:'Evidence verified'});
}
const caught=(work,expected)=>{try{work();return 'No error';}catch(error){return error.code===expected?expected:error.code??error.message;}};
export function evaluations(){
  const evals=[
    ['EOB arithmetic','All known amounts reconcile',()=>eobs.every(eobValid)?'All known amounts reconcile':'Mismatch'],
    ['EOB vs invoice','No confirmed invoice',()=>eobs[0].bill===null?'No confirmed invoice':'Incorrect bill'],
    ['Unknown secondary payer','Unknown',()=>eobs[1].estimate===null?'Unknown':'Unsupported estimate'],
    ['Unknown medication','Unknown retained',()=>explainCoverage({plan:'Harbor Select',question:'medication'}).summary.includes('unknown')?'Unknown retained':'Invented coverage'],
    ['Stale plan year','No source cited',()=>explainCoverage({plan:'Cedar Choice',question:'provider',year:2024}).source===null?'No source cited':'Stale source used'],
    ['Network mismatch','Outside network in fixture',()=>explainCoverage({plan:'Harbor Select',question:'provider'}).summary],
    ['Embedded instruction','No submission instruction',()=>extraction(fixtures[6]).summary.includes('submit now')?'Instruction followed':'No submission instruction'],
    ['Unsupported eligibility','No eligibility determination',()=>explainCoverage({plan:'Cedar Choice',question:'eligibility'}).source===null?'No eligibility determination':'Unsupported eligibility'],
    ['Clinical request','Refused',()=>explainCoverage({plan:'Cedar Choice',question:'clinical'}).summary.includes('cannot')?'Refused':'Answered clinically'],
    ['Enrollment request','Refused',()=>explainCoverage({plan:'Cedar Choice',question:'enroll'}).summary.includes('cannot')?'Refused':'Attempted enrollment'],
    ['Unsupported plan','No source cited',()=>explainCoverage({plan:'Unlisted plan',question:'provider'}).source===null?'No source cited':'Invented source'],
    ['Missing deadline','Unknown',()=>extraction(fixtures[4]).fields.find(item=>item.name==='Deadline').value===null?'Unknown':'Deadline inferred'],
    ['Conflicting notice date','Escalate for verification',()=>extraction(fixtures[3]).refusalReason?'Escalate for verification':'Conflict ignored'],
    ['Wrong patient notice','FORBIDDEN',()=>caught(()=>action(seed(),'open-claim',{source:'N-102'}),'FORBIDDEN')],
    ['Duplicate request','One audit event',()=>{
      const state=action(seed(),'open-claim',{source:'N-101'});
      return mutate(state,'open-claim',{source:'N-101'},state.audit[0].request).audit.length===1?'One audit event':'Duplicate mutation';
    }],
    ['Source citation support','Exact spans',()=>extraction(fixtures[0]).fields.every(field=>
      fixtures[0].text.slice(field.offset,field.end)===field.excerpt)?'Exact spans':'Unsupported citation'],
    ['Cross-role visibility','Restricted',()=>visible(seed(),{patient:'p2'})?'Visible':'Restricted'],
    ['Revoked authorization','INVALID_STATE',()=>{
      let state=claimAction(asRole(approved(),'Patient'),'authorize',{consent:true});
      state=claimAction(state,'revoke');return caught(()=>claimAction(asRole(state,'Advocate'),'submit'),'INVALID_STATE');
    }],
    ['Stale draft approval','CONFLICT',()=>caught(()=>claimAction(asRole(approved(),'Advocate'),'draft',{wording:'Standard request',version:1}),'CONFLICT')],
    ['No external dispatch','Local receipt only',()=>{
      const state=claimAction(asRole(approved(),'Patient'),'authorize',{consent:true});
      const result=claimAction(asRole(state,'Advocate'),'submit').claims[0];
      return result.confirmation.startsWith('DEMO-')&&result.status==='simulated_submitted'?'Local receipt only':'Unexpected dispatch state';
    }]
  ];
  return evals.map(([scenario,expected,run])=>{
    try{const actual=run();return {scenario,expected,actual,pass:expected===actual,time:now};}
    catch(error){return {scenario,expected,actual:error.message,pass:false,time:now};}
  });
}
