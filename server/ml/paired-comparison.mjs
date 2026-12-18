// Offline research metric for paired, anonymous same-case observations.
// No live notification, customer record, booking, or proof of counterfactual benefit.
const clock=s=>{
 if(typeof s!=='string'||! /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(s))throw Error('Expected UTC timestamp');
 const d=new Date(s);
 if(!Number.isFinite(d.getTime())||d.toISOString()!==(s.length===20?s.replace('Z','.000Z'):s))throw Error('Invalid UTC timestamp');
 return d.getTime();
};
const permitted=new Set(['COMPARABLE_NOTICE','NO_NOTICE_COMPLETE_MONITORING','UNKNOWN_MONITORING']);
function notice(x,from,to){
 if(!x||!permitted.has(x.status))throw Error('Invalid monitoring status');
 if(x.status==='COMPARABLE_NOTICE'){
  const t=clock(x.noticeUtc);
  if(t<from||t>to)throw Error('Notice outside declared observation window');
  return {status:x.status,t};
 }
 if(x.noticeUtc!==null)throw Error('No or unknown notice must carry null timestamp');
 return {status:x.status,t:null};
}
function median(values){
 const s=[...values].sort((a,b)=>a-b),i=Math.floor(s.length/2);
 return s.length?(s.length%2?s[i]:(s[i-1]+s[i])/2):null;
}
export function pairedComparison(rows){
 if(!Array.isArray(rows)||!rows.length)throw Error('Nonempty case array required');
 const ids=new Set(),paired=[];
 const counts={total:0,bothComparable:0,travnrOnly:0,incumbentOnly:0,neither:0,unknownMonitoring:0,
  earlier:0,tied:0,later:0,materialObserved:0,materialUnknown:0,materialTravnrNotice:0,materialIncumbentNotice:0,
  materialTravnrUnknownMonitoring:0,materialIncumbentUnknownMonitoring:0,
  nonmaterialObserved:0,nonmaterialTravnrNotice:0,nonmaterialIncumbentNotice:0,
  nonmaterialTravnrUnknownMonitoring:0,nonmaterialIncumbentUnknownMonitoring:0};
 for(const r of rows){
  if(typeof r.caseId!=='string'||!/^CASE-[A-Z0-9-]{1,40}$/.test(r.caseId)||ids.has(r.caseId))throw Error('Invalid or duplicate anonymous case ID');
  ids.add(r.caseId);
  if(!['MATERIAL','NOT_MATERIAL','UNKNOWN'].includes(r.outcome))throw Error('Unknown outcome classification');
  const from=clock(r.windowStartUtc),to=clock(r.windowEndUtc);
  if(from>=to)throw Error('Invalid observation window');
  const a=notice(r.travnr,from,to),b=notice(r.incumbent,from,to);
  counts.total++;
  const yes='COMPARABLE_NOTICE',unknown='UNKNOWN_MONITORING';
  if(a.status===unknown||b.status===unknown)counts.unknownMonitoring++;
  else if(a.status===yes&&b.status===yes){
   counts.bothComparable++;
   const delta=(b.t-a.t)/60000;
   paired.push(delta);counts[delta>0?'earlier':delta<0?'later':'tied']++;
  }else if(a.status===yes)counts.travnrOnly++;
  else if(b.status===yes)counts.incumbentOnly++;
  else counts.neither++;
  if(r.outcome==='UNKNOWN'){counts.materialUnknown++;continue;}
  const prefix=r.outcome==='MATERIAL'?'material':'nonmaterial';
  counts[prefix+'Observed']++;
  if(a.status===yes)counts[prefix+'TravnrNotice']++;
  if(b.status===yes)counts[prefix+'IncumbentNotice']++;
  if(a.status===unknown)counts[prefix+'TravnrUnknownMonitoring']++;
  if(b.status===unknown)counts[prefix+'IncumbentUnknownMonitoring']++;
 }
 return {status:'RESEARCH_PAIRED_DESCRIPTIVE_ONLY',counts,pairedLeadMinutes:{n:paired.length,median:median(paired),
   min:paired.length?Math.min(...paired):null,max:paired.length?Math.max(...paired):null},
  interpretation:'Positive paired lead means earlier comparable notice. Only cases with two actual comparable timestamps enter lead-time statistics; one-sided or unknown notices are counted separately. This does not establish causal savings, actual policy eligibility or customer readiness.'};
}
