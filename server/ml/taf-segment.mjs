// Strict subset of the AWC decoded US TAF JSON. Research only.
// https://aviationweather.gov/help/data/ (initial/FM prevailing, TEMPO/PROB overlays)
// No inference of missing interval endpoints or weather values.
const epoch=x=>Number.isSafeInteger(x)&&x>=1577836800&&x<=2082758400?x*1000:null;
const bounded=(x,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=max;
const abstain=reason=>({status:reason,values:null,qualifiedModelFeatureCount:0,customerReady:false});
export function decodeBoundedTafSegment(raw,departureUtc){
 if(!(departureUtc instanceof Date)||!Number.isFinite(departureUtc.getTime()))
  return abstain('INVALID_DEPARTURE_CLOCK');
 const start=epoch(raw?.validTimeFrom),end=epoch(raw?.validTimeTo),at=departureUtc.getTime();
 if(start===null||end===null||start>=end||at<start||at>=end)
  return abstain('OUTSIDE_EXPLICIT_PRODUCT_VALIDITY');
 if(!Array.isArray(raw.fcsts)||!raw.fcsts.length||raw.fcsts.length>100)
  return abstain('MISSING_OR_UNBOUNDED_SEGMENTS');
 const prevailing=[],overlays=[];
 for(const s of raw.fcsts){
  if(!s||typeof s!=='object'||Array.isArray(s))return abstain('MALFORMED_SEGMENT');
  const lo=epoch(s.timeFrom),hi=epoch(s.timeTo);
  if(lo===null||hi===null||lo>=hi||lo<start||hi>end)
   return abstain('UNVERIFIED_SEGMENT_INTERVAL');
  const change=s.fcstChange;
  if((change===null||change==='FM')&&s.probability==null){
   prevailing.push({s,lo,hi});
  }else if(change==='TEMPO'||change==='PROB'||change==='PROB30'){
   overlays.push({lo,hi});
  }else return abstain('UNSUPPORTED_CHANGE_OR_PROBABILITY');
 }
 prevailing.sort((a,b)=>a.lo-b.lo);
 // Require an explicit continuous nonoverlapping prevailing partition.
 if(!prevailing.length||prevailing[0].lo!==start||prevailing.at(-1).hi!==end||
    prevailing.some((p,i)=>i>0&&(p.lo!==prevailing[i-1].hi||p.s.fcstChange!=='FM')))
  return abstain('AMBIGUOUS_OR_INCOMPLETE_PREVAILING_PARTITION');
 if(overlays.some(p=>p.lo<=at&&at<p.hi))return abstain('ACTIVE_TEMPORARY_OR_PROBABILITY_OVERLAY');
 const match=prevailing.find(p=>p.lo<=at&&at<p.hi);
 if(!match)return abstain('NO_UNAMBIGUOUS_PREVAILING_SEGMENT');
 const s=match.s;
 // Preserve lower-bound visibility, not an invented exact 6 SM.
 let visibility=null;
 if(bounded(s.visib,100))visibility={miles:s.visib,relation:'EXACT'};
 else if(typeof s.visib==='string'&&/^\d{1,2}(?:\.\d+)?\+$/.test(s.visib)){
  const v=Number(s.visib.slice(0,-1));
  if(bounded(v,100))visibility={miles:v,relation:'GREATER_THAN'};
 }
 if(!bounded(s.wspd,200)||visibility===null||
    (s.wgst!=null&&(!bounded(s.wgst,250)||s.wgst<s.wspd)))
  return abstain('MISSING_OR_INVALID_WIND_VISIBILITY');
 return {status:'BOUNDED_PREVAILING_SEGMENT_RESEARCH_ONLY',
  validFromUtc:new Date(match.lo).toISOString(),validUntilUtc:new Date(match.hi).toISOString(),
  values:{windSpeedKts:s.wspd,windGustKts:s.wgst??null,visibility},
  qualifiedModelFeatureCount:0,customerReady:false};
}
