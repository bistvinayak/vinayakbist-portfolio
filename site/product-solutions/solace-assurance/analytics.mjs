import {stages} from './fixtures.mjs?v=3678077adff8';
export const rate=(n,d)=>d?100*n/d:null;
export function funnel(events,{channel='All',cohort='All',after='',before='9999'}={}){
  const ordered=events.filter(item=>(channel==='All'||item.channel===channel)&&(cohort==='All'||item.cohort===cohort)&&item.time>=after&&item.time<before)
    .slice().sort((left,right)=>left.time.localeCompare(right.time));
  const people=new Map();
  for(const item of ordered){
    const current=people.get(item.subject)??{stage:-1,started:null,activated:null};
    const index=stages.indexOf(item.type);
    if(index!==current.stage+1||index>=stages.length)continue;
    if(current.stage>=0&&current.time>item.time)continue;
    if(index===0)current.started=item.time;
    if(index===stages.length-1)current.activated=item.time;
    current.stage=index;current.time=item.time;people.set(item.subject,current);
  }
  const rows=stages.map((stage,index)=>{
    const matching=[...people].filter(([,status])=>status.stage>=index);
    return {stage,count:matching.length,subjects:matching.map(([subject])=>subject)};
  });
  return {rows:rows.map((row,index)=>({...row,conversion:index?rate(row.count,rows[index-1].count):null})),
    activation:rate(rows.at(-1).count,rows[0].count),
    activatedWithinSeven:rate([...people.values()].filter(item=>item.activated&&Date.parse(item.activated)-Date.parse(item.started)<=604800000).length,rows[0].count)};
}
export const percentile=(values,ratio)=>{
  if(!values.length)return null;
  const sorted=values.slice().sort((left,right)=>left-right);
  const index=(sorted.length-1)*ratio;
  return sorted[Math.floor(index)]+(sorted[Math.ceil(index)]-sorted[Math.floor(index)])*(index-Math.floor(index));
};
export function economics({traffic,completion,request,eligibility,activation,perActivation,assessment,fixed,cases,minutes,hourly}){
  const complete=traffic*completion/100;
  const interested=complete*request/100;
  const eligible=interested*eligibility/100;
  const activated=eligible*activation/100;
  const gross=Math.round(activated*perActivation*100);
  const variable=Math.round(complete*assessment*100);
  const net=gross-variable-Math.round(fixed*100);
  const hours=cases*minutes/60;
  return {complete,interested,eligible,activated,gross,variable,net,hours,capacity:Math.round(hours*hourly*100)};
}
export const csv=rows=>rows.map(row=>row.map(value=>'"'+String(value??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
