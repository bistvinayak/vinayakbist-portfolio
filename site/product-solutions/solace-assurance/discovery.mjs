import {escape,link,panel,select,table,tag,hint} from './ui.mjs?v=3678077adff8';
import {benchmarks,research} from './public.mjs?v=3678077adff8';
import {sources,records,problems,queries,codebook,dimensions,features,alternatives,benchmarkMap,defaultWeights,
  defaultFilters,filterRecords,themeCounts,rank,validateDiscovery} from './discovery-data.mjs?v=3678077adff8';

validateDiscovery();
const src=id=>sources.find(item=>item.id===id);
const problem=id=>problems.find(item=>item.id===id);
const anchor=(kind,id,title=id)=>`<a href="#discovery-${kind}-${escape(id)}">${escape(title)}</a>`;
const external=(url,title)=>`<a href="${escape(url)}">${escape(title)}</a>`;
const referenceLinks=(recordIds,sourceIds)=>[
  ...recordIds.map(id=>anchor('record',id)),...sourceIds.map(id=>anchor('source',id))
].join(' · ');
const sourceRows=sources.map(item=>[`<span id="discovery-source-${item.id}" tabindex="-1">${item.id}</span>`,external(item.url,item.title),
  escape(item.kind),escape(item.retrievedAt??'Individual retrieval date not recorded'),escape(item.limitation)]);
const labels=Object.keys(codebook);
const baseline=rank(defaultWeights);
const priorityNames={PR01:'Billing clarity',PR02:'Appointment control',PR03:'Follow-up and communication',
  PR04:'Denied claims',PR05:'Advocate continuity',PR06:'Insurance choice'};
const priorityLink=id=>anchor('problem',id,priorityNames[id]+' ('+id+')');
const percent=(amount,total)=>total?(100*amount/total).toFixed(1)+'%':'N/A';
const initialFilters={...defaultFilters};
let filters=initialFilters;
let weights={...defaultWeights};

function evidenceResults(){
  const filtered=filterRecords(filters);
  const counts=themeCounts(filtered);
  const active=Object.entries(filters).filter(([field,value])=>value&&value!==defaultFilters[field]).map(([field,value])=>field+': '+value);
  return `<p role="status"><strong>${filtered.length} matching records</strong> out of ${records.length} curated records · ${filters.group==='issue'?'Issue sample':filters.group==='positive'?'Positive comparisons':'All curated records'}.
    ${active.length?' Active filters: '+escape(active.join(' · '))+'.':''}</p>
  <h3>Theme mentions ${hint('Theme chart')}</h3>
  <div class="theme-chart" aria-label="Multi-label theme counts">
    ${counts.map(({code,count})=>`<div title="${escape(codebook[code][1])}"><span>${escape(codebook[code][0])} (${code})</span>
      <meter min="0" max="${Math.max(1,filtered.length)}" value="${count}" aria-label="${escape(codebook[code][0])} mentions"></meter>
      <strong>${count} · ${percent(count,filtered.length)}</strong></div>`).join('')}
  </div>
  <p>Denominator: ${filtered.length} filtered records. Each record can have several themes. HELP captures positive signals, including in mixed records.</p>
  <h3>Sentiment ${hint('Sentiment')}</h3><div class="theme-chart" aria-label="Sentiment by filtered record">
    ${['negative','mixed','positive'].map(sentiment=>{
      const count=filtered.filter(item=>item.sentiment===sentiment).length;
      return `<div><span>${sentiment}</span><meter min="0" max="${Math.max(1,filtered.length)}" value="${count}" aria-label="${sentiment} records"></meter>
        <strong>${count} · ${percent(count,filtered.length)}</strong></div>`;
    }).join('')}</div>
  <details><summary>Theme counts in a table</summary>${table(['Theme','Records','Share of filtered records'],counts.map(({code,count})=>
    [escape(codebook[code][0]),count,percent(count,filtered.length)]))}</details>
  ${filtered.length?`<div class="evidence-records">${filtered.map(item=>`<article class="mini" id="discovery-record-${item.id}" tabindex="-1">
      <h3>${item.id} · ${escape(item.stage)} ${tag(item.sentiment)}</h3>
      <p>${escape(item.paraphrase)}</p>
      <p><strong>Codes:</strong> ${item.themes.map(code=>`<abbr title="${escape(codebook[code][1])}">${code}</abbr>`).join(' · ')}</p>
      <p>${item.sourceIds.map(id=>external(src(id).url,id+' · '+src(id).title)).join(' · ')}</p>
      <details><summary>Source context and date</summary>
        <p>Date: ${escape(item.date??'Date not established')} · Paraphrased selected record.</p>
        ${item.responseNote?`<p><strong>Company response:</strong> ${escape(item.responseNote)}</p>`:''}
        <p>${escape(item.sourceIds.map(id=>src(id).limitation).join(' '))}</p>
      </details></article>`).join('')}</div>`:'<p class="empty">No feedback matches these filters.</p>'}`;
}

function priorityResults(current=weights){
  const result=rank(current);
  if(!result)return '<p role="status" class="notice">Enter weights from 0 to 100 with a total greater than zero. No ranking is shown.</p>';
  const changed=dimensions.some(([id])=>current[id]!==defaultWeights[id]);
  return `<p role="status"><strong>${changed?'Ranking with your weights':'Ranking with original weights'}</strong> · Weight total ${result.total}.
      Normalized weights: ${dimensions.map(([,label],index)=>label+' '+percent(result.factors[index],result.total)).join(' · ')}.</p>
    <div class="theme-chart">${result.scores.map(item=>`<div>
      <span>${priorityLink(item.id)}</span><meter min="0" max="5" value="${item.score}" aria-label="${priorityNames[item.id]} weighted score"></meter>
      <strong>${item.score.toFixed(2)}</strong></div>`).join('')}</div>
    ${table(['Problem','Original score','Current score','Change'],result.scores.map(item=>{
      const original=baseline.scores.find(entry=>entry.id===item.id).score;
      const change=Number((item.score-original).toFixed(2));
      return [priorityLink(item.id),original.toFixed(2),item.score.toFixed(2),
        change===0?'No change':(change>0?'+':'−')+Math.abs(change).toFixed(2)];
    }))}
    <details><summary>Why each score was assigned</summary>${table(['Problem',...dimensions.map(([,name])=>name)],result.scores.map(item=>[
      priorityLink(item.id),...item.rationale.map((reason,index)=>escape(item.values[index]+'/5 · '+reason))
    ]))}</details>`;
}

const metrics=[
  ['E1 · Upfront cost clarity','Compare comprehension and billing complaints against baseline.'],
  ['E2 · Consent ledger','Measure complete consent records and disputed appointments.'],
  ['E3 · Case ownership','Measure first response and overdue tasks by communication channel.'],
  ['E4 · Claims Copilot','Measure reviewer time, supported statements, appropriate activation and verified successful outcomes.']
];
const journey=[
  ['Discover or check eligibility','PR03'],['Physician intake','PR01, PR02, PR03'],['Advocate activation','PR03'],
  ['Ongoing advocacy','PR02, PR03, PR05'],['Billing, follow-up or exit','PR01, PR02, PR03'],['Separate entry: denied claim','PR04'],
  ['Future entry: annual coverage review','PR06']
];
const featureBenchmarks={F04:['Claimable','ClaimBuddy'],F05:['Alice'],F06:['Pipo'],F07:['Wellthy','Onit'],F08:['Pair Team'],F09:['Chapter','Ditto']};
const problemCard=item=>{
  const related=features.filter(feature=>feature[2].includes(item.id));
  const market=item.id==='PR04'?'Market evidence only · outside the coded review sample':
    item.id==='PR06'?'Future hypothesis · insurance distribution deferred':'Customer feedback · exploratory';
  const extra=item.id==='PR06'?external(research.find(entry=>entry[0]==='Enrollment context')[2],'KFF Medicare enrollment context')+' · '+
    external(benchmarks.find(entry=>entry[0].startsWith('Ditto ·'))[2],'Ditto')+' · '+
    external(benchmarks.find(entry=>entry[0].startsWith('Chapter ·'))[2],'Chapter'):'';
  return `<article class="mini" id="discovery-problem-${item.id}" tabindex="-1"><div class="eyebrow">${item.id} · ${market}</div>
    <h3>${escape(item.statement)}</h3><p>${escape(item.segment)}</p>
    <p><strong>Evidence:</strong> ${referenceLinks(item.evidenceIds,item.sourceIds)}${extra}</p>
    <p><strong>Root cause hypothesis:</strong> ${escape(item.hypothesis)}</p><p><strong>Business implication:</strong> ${escape(item.impact)}</p>
    <p><strong>Unknowns:</strong> ${escape(item.unknown)}</p><p><strong>Validation:</strong> ${escape(item.validation)}</p>
    <p><strong>Features:</strong> ${related.map(feature=>anchor('feature',feature[0],feature[1])).join(' · ')}</p></article>`;
};
export const discoverySection=()=>`<section id="discovery" tabindex="-1" aria-labelledby="discovery-heading">
  <div class="heading"><div class="eyebrow">Customer discovery</div><h2 id="discovery-heading">What the feedback suggests and what it cannot tell us</h2></div>
  ${panel('Research scope and methodology',`<p>Research cutoff: December 2026. The addendum records December 9, 2026 for these platform figures. The source time zone and the difference from the December 8 PDF export could not be verified. Treat the date as recorded and unverified. These figures are historical platform totals, not the sample analyzed here.</p>
    <div class="discovery-stats"><div><h3>Public platform snapshot ${hint('Public platform snapshot')}</h3><p><strong>1,652 reviews · 4.6/5</strong> on ${external(src('S01').url,'Trustpilot')}.
    <strong>8 complaints in three years · 7 in twelve months</strong> on ${external(src('S02').url,'BBB')}. The periods overlap. The platforms are separate.</p></div>
    <div><h3>Curated records analyzed ${hint('Coded sample')}</h3><p><strong>${records.filter(item=>item.group==='issue').length} negative or mixed records</strong> and
    <strong>${records.filter(item=>item.group==='positive').length} positive comparison records</strong> from BBB and
    ${external(src('S04').url,'Reddit discussions')}. ${records.length} distinct feedback records. Authorship is unverified.</p></div></div>
    <p>The addendum documents a targeted, issue-focused public search and manual multi-label coding. We included distinguishable customer or caregiver reports about Solace and excluded speculation, unrelated companies, duplicates, employee-only remarks and corporate replies as new records. Positive comparisons were set aside. Unknown dates stay unknown. Selected entries summarize only relevant parts of reports.</p>
    <p>Company guidance and KFF provide workflow and market context. They are not feedback records. There were no interviews, internal funnel measurements, representative sampling or measured product effects in this analysis.</p>
    <details open><summary>Search queries and what was logged</summary><p>The original collection query strings were not preserved in the addendum. The following exact queries were run to verify the existing sources during implementation of the discovery section. They did not expand the sample.</p>
      <ul>${queries.map(query=>'<li><code>'+escape(query)+'</code></li>').join('')}</ul></details>
    <p><strong>Proposed follow-up study:</strong> target 100–150 accessible, deduplicated public records across platforms, ratings and time periods. Record exact queries, collection dates, exclusions and missing metadata. Have a second reviewer independently code a subset, then reconcile differences. Validate with approved interviews and authorized internal data before deciding whether to roll out.</p>`)}
  ${panel('Voice of the customer',`<p>These are paraphrases of public reports, not testimony verified by this project. The default view contains only the issue sample.</p>
    <form class="discovery-controls" data-discovery-filters>
      <div class="form-grid">
      ${select('group','Record group',[['issue','Issue sample'],['positive','Positive comparisons'],['all','All curated records']],filters.group)}
      ${select('source','Source',[['','All sources'],...sources.filter(item=>records.some(record=>record.sourceIds.includes(item.id))).map(item=>[item.id,item.title])],filters.source)}
      ${select('sentiment','Sentiment',[['','All sentiments'],'negative','mixed','positive'],filters.sentiment)}
      ${select('stage','Journey stage',[['','All stages'],'intake','ongoing','billing','offboarding'],filters.stage)}
      ${select('theme','Theme',[['','All themes'],...labels.map(code=>[code,codebook[code][0]])],filters.theme)}
      <div class="discovery-search">
        <label>Search paraphrase or ID<input name="search" type="search" value="${escape(filters.search)}" aria-describedby="discovery-search-examples"></label>
        <p id="discovery-search-examples">Try a record ID or a phrase from the feedback.</p>
        <div class="toolbar" aria-label="Search examples">${['R02','unexpected bill','appointments','follow-up'].map(example=>
          `<button type="button" class="search-example" data-search-example="${example}">${example}</button>`).join('')}</div>
      </div>
      </div><button type="reset">Reset filters</button>
    </form><div id="discovery-evidence-results">${evidenceResults()}</div>
    <p><strong>Coding note:</strong> Communication has three coded records (R02, R03, R05), correcting the earlier narrative count of two. Insurance mentions do not imply a denial or appeal.</p>
    <details><summary>Codebook</summary>${table(['Code','Theme','Definition'],labels.map(code=>[code,...codebook[code].map(escape)]))}</details>
    <div class="mini"><h3>Keep what works: human support</h3><p>${anchor('record','P01')} and ${anchor('record','P02')} describe fast follow-through and helpful scheduling.
      The ${anchor('source','S01','Trustpilot platform summary')} also describes empathy and reduced burden. That summary is AI-generated and contributes no extra records.</p></div>`)}
  ${panel('Problem statements and customer journey',`<p>These are hypotheses. The prototype does not establish what Solace currently offers in every workflow or how often a problem occurs.</p>
    <div class="grid two problem-grid">${problems.map(problemCard).join('')}</div>
    <h3>Where friction could arise</h3>${table(['Journey stage','Problem'],journey.map(([stage,ids])=>[escape(stage),ids.split(', ').map(id=>anchor('problem',id)).join(' · ')]))}
    <p>The claims route is a separate prospective or existing-patient entry point. Individuals need not follow every step.</p>`)}
  ${panel('Which problems should we tackle first?',`<p>Change the weights to see what rises or falls in the ranking. The <strong>original score</strong> stays fixed. The <strong>current score</strong> uses your weights. Both scores are out of 5 and reflect analyst judgments. ${hint('Weighted score')}</p>
    <form class="discovery-controls" data-discovery-weights><div class="form-grid">${dimensions.map(([id,label])=>`<label>${label} weight
      <input name="${id}" type="number" min="0" max="100" step="1" value="${weights[id]}" required></label>`).join('')}</div><button type="reset">Restore original weights</button></form>
    <div id="discovery-priority-results">${priorityResults()}</div>
    <div class="print-only">${priorityResults(defaultWeights)}</div>
    <details><summary>How the scores are calculated</summary><p>Multiply each criterion score by its weight, add the results, then divide by the total weight. A feasibility score of 5 means easier to prototype. Verified reach and effort data are unavailable.</p>${table(['Criterion','Scale'],dimensions.map(([,name,,rubric])=>[escape(name),escape(rubric)]))}</details>
    <p>The scenario does not change the selected scope. Patient authorization, evidence reliability and safe administrative scope override rank. Claims remains a scoped P0 growth experiment. Licensed distribution stays deferred.</p>`)}
  ${panel('Benchmark capabilities mapped to problems',table(['Benchmark and source','Reported capability','Problem','Proposed adaptation and caveat'],
    benchmarkMap.map(([name,ids,adaptation])=>{
      const [title,reported,url]=benchmarks.find(item=>item[0].startsWith(name+' ·'));
      return [external(url,title),escape(reported),ids.split(', ').map(id=>anchor('problem',id)).join(' · '),escape(adaptation)];
    }))+'<p>Benchmarks describe reported capabilities in different payer and regulatory systems. They are inspiration, not comparative evidence that another product performs better.</p>')}
  ${panel('Alternatives and MVP decision',table(['Alternative','Trade-off'],alternatives.map(row=>row.map(escape))))}
  ${panel('From evidence to features',`<div class="grid two">${features.map(([id,name,ids,sourceIds,priority,measure,route])=>{
    const evidence=[...new Set(ids.flatMap(problemId=>problem(problemId).evidenceIds))];
    const context=(featureBenchmarks[id]??[]).map(name=>{
      const [title,,url]=benchmarks.find(item=>item[0].startsWith(name+' ·'));
      return external(url,title);
    });
    return `<article class="mini" id="discovery-feature-${id}" tabindex="-1"><div class="eyebrow">${id} · ${escape(priority)}</div>
      <h3>${escape(name)}</h3><p>Problem: ${ids.map(problemId=>anchor('problem',problemId)).join(' · ')}.</p>
      <p>Evidence: ${[referenceLinks(evidence,sourceIds),...context].filter(Boolean).join(' · ')||'See linked problem and benchmark references'}.</p>
      <p><strong>Success measure:</strong> ${escape(measure)}.</p>
      ${route?link(route,'Open '+name+' in the demo'):'<p>Proposed capability on the roadmap.</p>'}</article>`;
  }).join('')}</div>`)}
  ${panel('Experiments to validate the decisions',table(['Proposed experiment','Primary measures'],metrics.map(row=>row.map(escape)))+
    '<p>Set the baseline, eligible cohort, unit, time window and sample size before running a pilot. The target is verified successful resolutions, with unauthorized actions, unsupported advice, wrongful closure and enrollment pressure as guardrails.</p>')}
  ${panel('Source appendix',table(['ID','Source','Type','Retrieval snapshot','Limitation'],sourceRows))}
</section>`;

export function focusDiscovery(hash){
  if(!hash.startsWith('#discovery'))return false;
  const id=hash.slice(1);
  let element=document.getElementById(id);
  if(!element&&id.startsWith('discovery-record-')&&records.some(record=>'discovery-record-'+record.id===id)){
    filters={...defaultFilters,group:'all'};
    const filterForm=document.querySelector('[data-discovery-filters]');
    for(const [name,value] of Object.entries(filters))filterForm.elements.namedItem(name).value=value;
    document.querySelector('#discovery-evidence-results').innerHTML=evidenceResults();element=document.getElementById(id);
  }
  element?.focus({preventScroll:true});
  element?.scrollIntoView({block:'start'});
  return Boolean(element);
}

export function bindDiscovery(){
  document.addEventListener('submit',event=>{
    if(event.target.matches('[data-discovery-filters], [data-discovery-weights]'))event.preventDefault();
  });
  function update(form){
    const values=Object.fromEntries(new FormData(form));
    if(form.matches('[data-discovery-filters]')){
      filters=values;
      document.querySelector('#discovery-evidence-results').innerHTML=evidenceResults();
    }else{
      weights=Object.fromEntries(Object.entries(values).map(([field,value])=>[field,value===''?NaN:Number(value)]));
      document.querySelector('#discovery-priority-results').innerHTML=priorityResults();
    }
  }
  document.addEventListener('input',event=>{
    const form=event.target.closest('[data-discovery-filters], [data-discovery-weights]');
    if(form)update(form);
  });
  document.addEventListener('reset',event=>{
    const form=event.target;
    if(!form.matches('[data-discovery-filters], [data-discovery-weights]'))return;
    event.preventDefault();
    const values=form.matches('[data-discovery-filters]')?defaultFilters:defaultWeights;
    for(const [field,value] of Object.entries(values))form.elements.namedItem(field).value=value;
    update(form);
  });
  document.addEventListener('click',event=>{
    const example=event.target.closest('[data-search-example]');
    if(example){
      const form=example.closest('[data-discovery-filters]');
      const input=form.elements.namedItem('search');
      input.value=example.dataset.searchExample;
      update(form);
      input.focus();
      return;
    }
    const anchor=event.target.closest('a[href^="#discovery"]');
    if(anchor&&anchor.hash===location.hash){event.preventDefault();focusDiscovery(anchor.hash);}
  });
}
