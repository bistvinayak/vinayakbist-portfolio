export const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const formatter=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
export const money=value=>value===null?'Unknown':formatter.format(value/100);
export const formatDate=value=>value?new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeZone:'America/New_York'}).format(new Date(value.length===10?value+'T12:00:00Z':value)):'Needs verification';
export const label=value=>String(value??'').replaceAll('_',' ').replace(/^[a-z]/,letter=>letter.toUpperCase());
export const link=(route,title,style='')=>`<a class="${style}" href="#${route}">${escape(title)}</a>`;
export const panel=(title,body)=>`<section class="panel"><h2>${title}</h2>${body}</section>`;
export const heading=(eyebrow,title,text)=>`<div class="heading"><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p>${text}</p></div>`;
export const tag=text=>`<span class="status">${escape(label(text))}</span>`;
const hints={
  'Public platform snapshot':'These counts were reported by individual platforms at the documented snapshot. They are not the number of feedback records coded here, and the BBB time windows overlap.',
  'Coded sample':'The issue sample has eight negative or mixed records. Two positive comparisons are separate. These are distinguishable reports with unverified authorship, not a representative sample of patients.',
  'Theme chart':'A report can receive more than one theme. Each report counts at most once for each theme. Percentages divide by the number of filtered reports, so they can add up to more than 100%.',
  'Sentiment':'Sentiment is assigned to the whole paraphrased record. Mixed means the record describes both help and a concern. HELP can therefore appear in a mixed record.',
  'Weighted score':'Each criterion score is multiplied by its weight. Those products are added and divided by the total weight. Changing weights explores a scenario and does not change the roadmap.',
  'Verified deadline':'An explicit date is reviewed against the synthetic notice. Missing or conflicting dates require manual verification. A case target does not establish a real appeal deadline.',
  'Authorization':'Reviewer approval covers the exact draft. Patient authorization is separate, can expire, and may be revoked before simulated submission. Changes to the packet require a fresh review.',
  'EOB and invoice':'An explanation of benefits describes how a claim was processed. A patient-responsibility estimate on an EOB is not a confirmed invoice.',
  'Case ownership':'The owner is the person expected to move the administrative task forward. A handoff keeps the prior updates and reasons visible.',
  'Verified resolution':'Closing a case records the outcome. It counts as a verified success only when the outcome meets the evidence criteria. An upheld denial is not counted as a success.',
  'Billing Intelligence':'Select a fictional EOB to compare the payer’s explanation with any confirmed bill. If a charge is unclear, open a local billing review that can be followed in the Case Tracker.',
  'Consent and appointment control':'Review the purpose, communication channel and cost status before picking a fictional slot. Confirm explicitly. You can then change or cancel the appointment and see a local confirmation.',
  'Case Tracker':'Open a case to see who owns it, what happens next and when it was last updated. Patients can request a follow-up. An advocate can record a handoff, escalate an overdue task or close a case with evidence.',
  'Claims Copilot':'Open a fictional denial notice to see the reason, any stated deadline and what records are missing. An advocate verifies the evidence, a reviewer checks the packet, and the patient authorizes the specific version before simulated submission.'
};
export const hint=title=>`<button type="button" class="tool-hint" data-hint="${escape(title)}" aria-label="Help: ${escape(title)}"
  aria-haspopup="dialog" title="${escape(hints[title])}">?</button>`;
export function showHint(title){
  const dialog=document.querySelector('#tool-hint-dialog');
  dialog.querySelector('h2').textContent=title;
  dialog.querySelector('p').textContent=hints[title];
  dialog.showModal();
}
export const note=text=>`<div class="notice">${escape(text)}</div>`;
export const empty=text=>`<p class="empty">${escape(text)}</p>`;
export const select=(field,title,options,value)=>`<label>${escape(title)}<select name="${field}">${options.map(option=>{
  const [id,text]=Array.isArray(option)?option:[option,option];
  return `<option value="${escape(id)}" ${String(id)===String(value)?'selected':''}>${escape(text)}</option>`;
}).join('')}</select></label>`;
export const hidden=(name,value)=>`<input type="hidden" name="${name}" value="${escape(value)}">`;
export const check=(name,title,required=false)=>`<label class="check"><input type="checkbox" name="${name}" ${required?'required':''}>${escape(title)}</label>`;
export const form=(action,body,title,record=null)=>`<form data-action="${action}">${record?hidden('id',record.id)+hidden('version',record.version):''}${body}<button class="button">${escape(title)}</button></form>`;
export const click=(action,text,value='')=>`<button type="button" data-click="${action}" data-value="${escape(value)}">${escape(text)}</button>`;
export const table=(head,rows)=>rows.length?`<div class="table-box" tabindex="0" aria-label="Scrollable records"><table><thead><tr>${head.map(item=>`<th scope="col">${escape(item)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:empty('No records match this view.');
export const metrics=rows=>`<div class="metrics">${rows.map(([name,value])=>`<div><span>${escape(name)}</span><strong>${escape(value)}</strong></div>`).join('')}</div>`;
export const history=items=>`<ol class="timeline">${items.slice().reverse().map(item=>`<li><strong>${escape(label(item.action))}</strong><span>${escape([formatDate(item.time),item.role,label(item.after),item.details].filter(Boolean).join(' · '))}</span></li>`).join('')}</ol>`||'';
