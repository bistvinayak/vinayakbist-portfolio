export const queries=[
  'Solace Health patient advocate billing charges unexpected EOB',
  'Solace Health BBB complaints cancellation billing advocate intake',
  'site:reddit.com Solace patient advocacy appointments consent billing charges',
  'site:reddit.com Solace advocate follow up communication handoff patient experience'
];
export const sources=[
  ['S01','Solace Trustpilot profile','https://www.trustpilot.com/review/solace.health','Platform aggregate and AI summary','Self-selected reviews and platform-generated synthesis; excluded from coded records.'],
  ['S02','Solace BBB complaints (Redwood City)','https://www.bbb.org/us/ca/redwood-city/profile/health-advocate/solace-1116-959448/complaints','Complaints and company responses','Allegations are not independently verified. Responses provide context only.'],
  ['S03','Medicare discussion','https://www.reddit.com/r/medicare/comments/1roniil/experiences_with_solace_health_patient/','Self-reported experience','Thread-level link; authorship and account details are unverified.'],
  ['S04','AgingParents discussion','https://www.reddit.com/r/AgingParents/comments/1twsser/anyone_have_any_experience_with_solace_healthcare/','Self-reported experience','Several individual comments; thread-level link.'],
  ['S05','COVID long haulers discussion','https://www.reddit.com/r/covidlonghaulers/comments/1v419vk/solace_patient_advocates_do_charge_but_wont_tell/','Self-reported experience','Thread-level link; date not established for the selected record.'],
  ['S06','ChronicIllness discussion','https://www.reddit.com/r/ChronicIllness/comments/1uo8vk4/solace_patient_advocates_are_kinda_scammy/','Self-reported experience','Thread-level link; charges were reported, not verified.'],
  ['S07','Ehlers-Danlos discussion','https://www.reddit.com/r/ehlersdanlos/comments/1te39eo/solace_has_anyone_used/','Self-reported experience','Thread-level link; date not established for the selected record.'],
  ['S08','Solace EOB help article','https://solacesupport.zendesk.com/hc/en-us/articles/27108201996571-Explanation-of-Benefits-EOB','Official workflow context','Published guidance does not establish individual billing facts.'],
  ['S09','Solace scope of advocacy','https://solacesupport.zendesk.com/hc/en-us/articles/25140392772379-What-can-a-Solace-Advocate-do-and-not-do','Official workflow context','Public description; not a complete inventory of internal capabilities.'],
  ['S10','KFF claims denials and appeals','https://www.kff.org/patient-consumer-protections/claims-denials-and-appeals-in-aca-marketplace-plans-in-2024/','External market research','2024 HealthCare.gov plans; not evidence of Solace complaint prevalence.'],
  ['S11','KFF insurance experience survey','https://www.kff.org/affordable-care-act/kff-survey-of-consumer-experiences-with-health-insurance/','External market research','National survey context; not Solace-specific.']
].map(([id,title,url,kind,limitation])=>({id,title,url,kind,limitation,retrievedAt:['S01','S02'].includes(id)?'Dec 9, 2026 (recorded, unverified)':null}));

export const codebook={
  BILL:['Billing clarity','Concern about charges, pricing, insurance billing or responsibility. No actual debt inferred.'],
  CONTROL:['Appointment control','Permission, unwanted appointments, cancellation or expectation that an interaction was not billable.'],
  COMM:['Communication','Follow-up, channel or accessibility. Billing explanation alone is coded BILL.'],
  CONT:['Continuity','Inconsistent advocate experience, turnover or repeated handoff.'],
  HELP:['Helpful support','Perceived assistance, successful scheduling or reduced burden.']
};
/** @type {[string,string,string|null,string,string,string,string[],string?][]} */
const recordRows=[
  ['R01','S02','2026-10-28','negative','offboarding','Customer reported continuing insurance claims after attempting to end services and dissatisfaction with support.',['BILL','CONTROL'],'Solace stated its billing policy and requested account details to investigate.'],
  ['R02','S02','2026-09-15','negative','intake','Customer expected information rather than a billable physician intake and reported repeated follow-up before resolution.',['BILL','CONTROL','COMM'],'The company later reversed the invoice.'],
  ['R03','S03',null,'mixed','ongoing','Customer appreciated scheduling assistance, questioned charges, and preferred email or text rather than calls.',['BILL','COMM','HELP']],
  ['R04','S04','2026-09-23','negative','ongoing','Commenter reported appointments scheduled without asking and subsequent charges.',['BILL','CONTROL']],
  ['R05','S04','2026-06-04','negative','ongoing','Commenter described inconsistent advocate experience and phone-based support limitations.',['COMM','CONT']],
  ['R06','S05',null,'mixed','ongoing','Poster valued advocate assistance but reported uncertain costs and a difficult restart after advocate departure.',['BILL','CONT','HELP']],
  ['R07','S06',null,'mixed','billing','Poster valued the advocate but reported an unexpected bill.',['BILL','HELP']],
  ['R08','S07',null,'negative','intake','Poster reported difficulty obtaining clear billing explanations.',['BILL']],
  ['P01','S04','2026-06-11','positive','ongoing','Commenter reported requests resolved quickly.',['HELP']],
  ['P02','S04','2026-06-11','positive','ongoing','Caregiver praised scheduling support for their mother and felt well supported.',['HELP']]
];
export const records=recordRows.map(([id,source,date,sentiment,stage,paraphrase,themes,responseNote=null])=>({
  id,sourceIds:[source],date,sentiment,stage,paraphrase,themes,responseNote,group:id.startsWith('P')?'positive':'issue'
}));

export const problems=[
  ['PR01','Patients may not know what is billable or what they could owe.','New and existing patients · intake and billing',['R01','R02','R03','R04','R06','R07','R08'],['S08'],
   'Cost expectations may be unclear before and after care.','Uncertainty could delay activation or generate disputes.','Actual charges, coverage, prevalence and current disclosure practices.','Test comprehension and classify authorized billing contacts around intake and service.'],
  ['PR02','Patients may not clearly control appointments or understand what happens after cancellation.','Patients and caregivers · intake, ongoing and exit',['R01','R02','R04'],[],
   'Permission and subsequent activity may not be visible in one place.','Confirmation and cancellation history could reduce disputed interactions.','How consent currently works and whether events or charges were authorized.','Observe authorized appointment and cancellation workflows and audit consent completeness.'],
  ['PR03','Patients may lack a clear follow-up status or accessible ways to communicate.','Patients and caregivers · intake and ongoing',['R02','R03','R05'],['S01'],
   'Ownership, channel preferences and escalation may be hard to see.','Clearer follow-through could improve trust and reduce repeat contacts.','Current response SLAs and channel-level completion.','Compare response times, status comprehension and completion by channel.'],
  ['PR04','People facing a denied claim may struggle to gather evidence and prepare an appeal.','Prospective and current patients · separate insurance issue entry point',[],['S10'],
   'Requirements in denial notices can be hard to translate into a checklist.','Free explanation and supervised draft preparation could create an appropriate acquisition path.','Solace-specific demand, case suitability, preparation cost and accuracy.','Test review time, evidence support, eligible activation and verified resolution. Market-driven opportunity only.'],
  ['PR05','Patients may have to repeat context when advocates change.','Current patients · ongoing support and handoff',['R05','R06'],[],
   'Relevant preferences and open tasks may not transfer consistently.','Better handoffs could reduce repeated work.','How common handoffs are and what context already transfers.','Measure handoff time and repeated information requests with consent.'],
  ['PR06','People may need help comparing insurance choices.','Patients considering annual coverage review',[],[],
   'Coverage comparisons can be hard to interpret.','Licensed advisory is a separate expansion hypothesis.','Demand, partner feasibility, conflicts and regulation.','Validate informed decisions and opt-in demand before any compliance review of distribution. Deferred.']
].map(([id,statement,segment,evidenceIds,sourceIds,hypothesis,impact,unknown,validation])=>({
  id,statement,segment,evidenceIds,sourceIds,hypothesis,impact,unknown,validation
}));

export const dimensions=[
  ['customer','Customer impact',30,'1: inconvenience · 3: meaningful friction · 5: material financial or access concern'],
  ['evidence','Evidence',25,'1: conjecture · 3: limited direct signal · 5: several selected records with context'],
  ['business','Business impact',20,'1: limited · 3: plausible · 5: meaningful trust, activation or efficiency leverage'],
  ['alignment','Alignment',15,'1: peripheral · 3: adjacent · 5: core advocacy'],
  ['feasibility','Feasibility',10,'1: major regulated dependency · 3: moderate · 5: readily prototyped']
];
/** @type {[string,number[],string[]][]} */
export const priorities=[
  ['PR01',[5,5,5,5,4],['Financial uncertainty','Seven coded records and official EOB context','Trust and activation','Core advocacy','Depends on reliable cost sources']],
  ['PR02',[5,4,5,5,4],['Control of potentially billable activity','Three coded records','Trust and fewer disputes','Patient agency','Consent events need clear ownership']],
  ['PR03',[5,4,4,5,5],['Access and follow-through','Three coded records plus aggregate context','Potentially fewer repeat contacts','Core advocacy','Task visibility and preferences']],
  ['PR04',[5,4,5,5,2],['Potential material access issue','External market evidence, not review prevalence','Possible appropriate acquisition','Administrative advocacy','Evidence quality and review dependencies']],
  ['PR05',[4,3,4,5,4],['Repeat work at handoff','Two coded records','Continuity and retention','Advocate relationship','Permissioned context required']],
  ['PR06',[3,2,5,3,1],['Complex choice','Indirect precedent','Possible new revenue','Adjacent to advocacy','Licensed partners and compliance gates']]
];
export const features=[
  ['F01','Billing Intelligence',['PR01'],['S08'],'P0 core','Billing comprehension and complaints per 100 active patients','/demo/billing'],
  ['F02','Consent and appointment control',['PR02'],[],'P0 core','Consent completeness and disputed interactions','/demo/billing'],
  ['F03','Case Tracker',['PR03'],['S01'],'P0 core','Task update SLA and first-response time','/demo/cases'],
  ['F04','Claims Copilot',['PR04'],['S10'],'P0 growth hypothesis','Appropriate activation, reviewed-draft time and verified resolution','/demo/claims'],
  ['F05','Care Memory',['PR05'],[],'P1 roadmap','Handoff time and repeated information requests',null],
  ['F06','Benefits Intelligence',['PR01'],['S08'],'P1 roadmap','Verified benefit access',null],
  ['F07','Family Care',['PR03','PR05'],[],'P1 roadmap','Consented collaboration and useful actions',null],
  ['F08','AI Advocate',['PR03'],['S01'],'P1 roadmap','Routine handling time and safe escalation',null],
  ['F09','Licensed advisory',['PR06'],[],'P2 deferred','Informed decisions without pressure to enroll',null]
];
export const alternatives=[
  ['A · Education only','Low build cost and useful orientation, but limited support when a case stalls.'],
  ['B · Billing clarity, consent and tracker','Addresses the three most visible review-derived issues. Start here for a real pilot, subject to validation.'],
  ['C · Claims Copilot only','Useful growth hypothesis, but it does not address billing and follow-up complaints on its own. Review and accuracy add risk.'],
  ['D · Full insurance marketplace','Possible expansion revenue with weak direct evidence and substantial regulatory and partner dependencies. Deferred.'],
  ['E · Chosen portfolio MVP: B plus scoped C','Demonstrate the trust workflows alongside a separate human-reviewed claims entry point. This is a portfolio decision, not Solace approval.']
];
export const benchmarkMap=[
  ['Ditto','PR01, PR02, PR06','Trust-first explanation and opt-in; no automatic sales.'],
  ['ClaimBuddy','PR04','Evidence checklist and possible provider-referral entry point.'],
  ['Insurance Samadhan','PR04','Supervised appeal preparation; local grievance rules differ.'],
  ['Pipo','PR01','Benefits verification and explanation; local coverage structures differ.'],
  ['Alice','PR05','Permissioned continuity; do not adopt clinical or underwriting workflows.'],
  ['Onit','PR02, PR03','Consented case visibility; described by a development partner.'],
  ['Ping An','PR03, PR05','Administrative assistant with human handoff; no diagnosis.'],
  ['Goodbill','PR01','Document clarity and dispute tracking; no copied economics.'],
  ['Claimable','PR04','Evidence-grounded draft preparation with human verification.'],
  ['Wellthy','PR03, PR05','Task ownership, handoffs and scoped caregiver access.'],
  ['Pair Team','PR03','Human escalation for questions automation cannot resolve.'],
  ['Chapter','PR06','Future independent licensed workflow only.']
];
export const defaultWeights=Object.fromEntries(dimensions.map(([id,,weight])=>[id,weight]));
export const defaultFilters={group:'issue',source:'',sentiment:'',stage:'',theme:'',search:''};

export function filterRecords(filters,input=records){
  const query=filters.search.trim().toLowerCase();
  return input.filter(item=>(filters.group==='all'||item.group===filters.group)&&
    (!filters.source||item.sourceIds.includes(filters.source))&&(!filters.sentiment||item.sentiment===filters.sentiment)&&
    (!filters.stage||item.stage===filters.stage)&&(!filters.theme||item.themes.includes(filters.theme))&&
    (!query||(item.id+' '+item.paraphrase).toLowerCase().includes(query)));
}
export function themeCounts(input){
  const distinct=[...new Map(input.map(item=>[item.id,item])).values()];
  return Object.keys(codebook).map((code,index)=>({code,index,count:distinct.filter(item=>item.themes.includes(code)).length}))
    .sort((left,right)=>right.count-left.count||left.index-right.index);
}
export function rank(weights,items=priorities){
  const factors=dimensions.map(([id])=>weights[id]);
  if(factors.some(value=>!Number.isFinite(value)||value<0||value>100))return null;
  const total=factors.reduce((sum,value)=>sum+value,0);
  if(!total)return null;
  const scores=items.map(([id,values,rationale])=>({id,values,rationale,score:values.reduce((sum,value,index)=>sum+value*factors[index],0)/total}));
  return {total,factors,scores:scores.sort((left,right)=>right.score-left.score||left.id.localeCompare(right.id))};
}
export function validateDiscovery({sourceList=sources,feedback=records,problemList=problems,featureList=features,priorityList=priorities}={}){
  const ids=values=>new Set(values);
  const sourceIds=ids(sourceList.map(item=>item.id));
  const recordIds=ids(feedback.map(item=>item.id));
  const problemIds=ids(problemList.map(item=>item.id));
  const known=(values,allowed)=>values.every(value=>allowed.has(value));
  if(sourceIds.size!==sourceList.length||recordIds.size!==feedback.length||problemIds.size!==problemList.length||
    ids(featureList.map(item=>item[0])).size!==featureList.length||ids(priorityList.map(item=>item[0])).size!==problemList.length||
    priorityList.length!==problemList.length)throw Error('Duplicate discovery ID or missing priority');
  for(const source of sourceList)if(new URL(source.url).protocol!=='https:')throw Error('Source must use HTTPS');
  for(const record of feedback){
    if(!record.sourceIds.length||!known(record.sourceIds,sourceIds)||!known(record.themes,ids(Object.keys(codebook))))throw Error('Invalid feedback reference');
  }
  for(const problem of problemList){
    if(!known(problem.evidenceIds,recordIds)||!known(problem.sourceIds,sourceIds))throw Error('Invalid problem reference');
  }
  for(const [, ,featureProblems,featureSources] of featureList){
    if(!known(featureProblems,problemIds)||!known(featureSources,sourceIds))throw Error('Invalid feature traceability');
  }
  for(const [id,values] of priorityList)if(!problemIds.has(id)||values.length!==dimensions.length||
    !values.every(value=>Number.isInteger(value)&&value>=1&&value<=5))throw Error('Invalid priority score');
  return true;
}
