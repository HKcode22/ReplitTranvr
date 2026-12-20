// Offline research metric for paired, anonymous same-case observations.
// No live notification, customer record, booking, or proof of counterfactual benefit.
const clock=s=>{
 if(typeof s!=='string'||! /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(s))throw Error('Expected UTC timestamp');
 const d=new Date(s);
 if(!Number.isFinite(d.getTime())||d.toISOString()!==(s.length===20?s.replace('Z','.000Z'):s))throw Error('Invalid UTC timestamp');
 return d.getTime();
};
const permitted=new Set(['COMPARABLE_NOTICE','NO_NOTICE_COMPLETE_MONITORING','UNKNOWN_MONITORING']);
const exactKeys=(obj,keys,label)=>{
 if(!obj||typeof obj!=='object'||Array.isArray(obj)||
    Object.keys(obj).length!==keys.length||
    Object.keys(obj).some(key=>!keys.includes(key)))
  throw Error(label+' must contain only the anonymous comparison fields; extra/private fields forbidden');
};
function notice(x,from,to){
 exactKeys(x,['status','noticeUtc'],'Notice');
 if(!permitted.has(x.status))throw Error('Invalid monitoring status');
 if(x.status==='COMPARABLE_NOTICE'){
  const t=clock(x.noticeUtc);
  if(t<from||t>to)throw Error('Notice outside declared observation window');
  return {status:x.status,t};
 }
 if(x.noticeUtc!==null)throw Error('No or unknown notice must carry null timestamp');
 return {status:x.status,t:null};
}
function leadSummary(values){
 const s=[...values].sort((a,b)=>a-b),i=Math.floor(s.length/2);
 return {n:s.length,median:s.length?(s.length%2?s[i]:(s[i-1]+s[i])/2):null,
  min:s.length?s[0]:null,max:s.length?s[s.length-1]:null};
}
export function pairedComparison(rows){
 if(!Array.isArray(rows)||!rows.length)throw Error('Nonempty case array required');
 const ids=new Set(),paired=[];
 const newContrast=()=>({knownOutcomes:0,bothComplete:0,bothNotice:0,
  travnrOnly:0,incumbentOnly:0,neither:0,unknownMonitoring:0,
  lowerDifferenceCount:0,upperDifferenceCount:0});
 const contrasts={MATERIAL:newContrast(),NOT_MATERIAL:newContrast()};
 const counts={total:0,bothComparable:0,travnrOnly:0,incumbentOnly:0,neither:0,unknownMonitoring:0,
  earlier:0,tied:0,later:0,materialObserved:0,materialUnknown:0,materialTravnrNotice:0,materialIncumbentNotice:0,
  materialTravnrUnknownMonitoring:0,materialIncumbentUnknownMonitoring:0,
  nonmaterialObserved:0,nonmaterialTravnrNotice:0,nonmaterialIncumbentNotice:0,
  nonmaterialTravnrUnknownMonitoring:0,nonmaterialIncumbentUnknownMonitoring:0};
 const matched={bothMonitoringComplete:0,knownOutcomeBothComplete:0,materialCases:0,nonmaterialCases:0,
  travnrMaterialNotices:0,incumbentMaterialNotices:0,
  travnrNonmaterialNotices:0,incumbentNonmaterialNotices:0};
 for(const r of rows){
  exactKeys(r,['caseId','outcome','windowStartUtc','windowEndUtc','travnr','incumbent'],'Case');
  if(typeof r.caseId!=='string'||!/^CASE-[A-Z0-9-]{1,40}$/.test(r.caseId)||ids.has(r.caseId))throw Error('Invalid or duplicate anonymous case ID');
  ids.add(r.caseId);
  if(!['MATERIAL','NOT_MATERIAL','UNKNOWN'].includes(r.outcome))throw Error('Unknown outcome classification');
  const from=clock(r.windowStartUtc),to=clock(r.windowEndUtc);
  if(from>=to)throw Error('Invalid observation window');
  const a=notice(r.travnr,from,to),b=notice(r.incumbent,from,to);
  counts.total++;
  const yes='COMPARABLE_NOTICE',unknown='UNKNOWN_MONITORING';
  const bothComplete=a.status!==unknown&&b.status!==unknown;
  if(!bothComplete)counts.unknownMonitoring++;
  else if(a.status===yes&&b.status===yes){
   counts.bothComparable++;
   const delta=(b.t-a.t)/60000;
   paired.push(delta);counts[delta>0?'earlier':delta<0?'later':'tied']++;
  }else if(a.status===yes)counts.travnrOnly++;
  else if(b.status===yes)counts.incumbentOnly++;
  else counts.neither++;
  if(bothComplete){
   matched.bothMonitoringComplete++;
   if(r.outcome!=='UNKNOWN'){
    matched.knownOutcomeBothComplete++;
    const material=r.outcome==='MATERIAL';
    matched[material?'materialCases':'nonmaterialCases']++;
    if(a.status===yes)matched[material?'travnrMaterialNotices':'travnrNonmaterialNotices']++;
    if(b.status===yes)matched[material?'incumbentMaterialNotices':'incumbentNonmaterialNotices']++;
   }
  }
  if(r.outcome==='UNKNOWN'){counts.materialUnknown++;continue;}
  const c=contrasts[r.outcome];
  c.knownOutcomes++;
  const aYes=Number(a.status===yes),bYes=Number(b.status===yes);
  // For unknown monitoring, do not pretend that a notice was absent.
  // Bound the within-case Travnr minus incumbent notice indicator in [-1,1].
  c.lowerDifferenceCount+=aYes-(b.status===unknown?1:bYes);
  c.upperDifferenceCount+=(a.status===unknown?1:aYes)-bYes;
  if(bothComplete){
   c.bothComplete++;
   c[aYes&&bYes?'bothNotice':aYes?'travnrOnly':bYes?'incumbentOnly':'neither']++;
  }else c.unknownMonitoring++;
  const prefix=r.outcome==='MATERIAL'?'material':'nonmaterial';
  counts[prefix+'Observed']++;
  if(a.status===yes)counts[prefix+'TravnrNotice']++;
  if(b.status===yes)counts[prefix+'IncumbentNotice']++;
  if(a.status===unknown)counts[prefix+'TravnrUnknownMonitoring']++;
  if(b.status===unknown)counts[prefix+'IncumbentUnknownMonitoring']++;
 }
 const rate=(numerator,denominator)=>denominator?numerator/denominator:null;
 const contrastReport=Object.fromEntries(Object.entries(contrasts).map(([key,c])=>[key,{
  ...c,completePairNoticeRateDifference:rate(c.travnrOnly-c.incumbentOnly,c.bothComplete),
  allKnownOutcomeNoticeRateDifferenceBounds:{
   lower:rate(c.lowerDifferenceCount,c.knownOutcomes),
   upper:rate(c.upperDifferenceCount,c.knownOutcomes)
  }
 }]));
 return {status:'RESEARCH_PAIRED_DESCRIPTIVE_ONLY',counts,pairedLeadMinutes:leadSummary(paired),
  matchedKnownOutcome:{...matched,
   travnrMaterialNoticeRate:rate(matched.travnrMaterialNotices,matched.materialCases),
   incumbentMaterialNoticeRate:rate(matched.incumbentMaterialNotices,matched.materialCases),
   travnrNonmaterialNoticeRate:rate(matched.travnrNonmaterialNotices,matched.nonmaterialCases),
   incumbentNonmaterialNoticeRate:rate(matched.incumbentNonmaterialNotices,matched.nonmaterialCases)},
  pairedOutcomeNoticeContrast:{
   byOutcome:contrastReport,
   interpretation:'Travnr minus incumbent notice rate. Bounds assign all possible notice statuses to incomplete monitoring on known outcomes; they are NOT confidence intervals, causal estimates or evidence of qualified monitoring. Positive for nonmaterial outcomes indicates more false-review notices, not benefit.'
  },
  interpretation:'Positive paired lead means earlier comparable notice. Only cases with two actual comparable timestamps enter lead-time statistics. Descriptive notice rates use only cases with both monitoring records complete and known outcomes; one-sided and unknown monitoring are separate. This does not establish causal savings, actual policy eligibility or customer readiness.'};
}
