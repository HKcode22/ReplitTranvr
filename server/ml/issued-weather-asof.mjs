// Research-only historical TAF issue-time join. An IEM archive issue timestamp
// is NOT proof that a flight operator received the forecast before its cutoff.
export const TAF_HORIZONS=Object.freeze([1440,360,120,90]);
const SHA=/^[0-9a-f]{64}$/;
function clock(x){
 if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(x))
  throw Error('Canonical UTC source clock required');
 const d=new Date(x);
 if(!Number.isFinite(d.getTime())||d.toISOString()!==
  (x.length===20?x.slice(0,-1)+'.000Z':x))
  throw Error('Invalid UTC source clock');
 return d.getTime();
}
const exact=(o,keys,what)=>{
 if(!o||typeof o!=='object'||Array.isArray(o)||
  Object.keys(o).sort().join('|')!==keys.slice().sort().join('|'))
  throw Error(what+' must have exact permitted fields');
};
function checkRow(r){
 exact(r,['station','issuedAtUtc','validFromUtc','validToUtc','sha256','source'], 'TAF original metadata');
 if(r.source!=='IEM_ARCHIVED_TAF_ISSUE_TIME_UNVERIFIED_RECEIPT'||
    !/^[A-Z]{4}$/.test(r.station)||!SHA.test(r.sha256))
  throw Error('Unknown TAF metadata or fingerprint');
 const issue=clock(r.issuedAtUtc),first=clock(r.validFromUtc),last=clock(r.validToUtc);
 if(first>=last||last-issue>8*86400_000||last<issue)
  throw Error('Impossible TAF source validity');
 return {issue,first,last};
}
export function auditArchivedTafAtHorizon(flight,rows,{horizonMinutes,assumedLagMinutes=30}={}){
 exact(flight,['scheduledDepartureUtc','originIcao'], 'anonymous flight schedule');
 if(!/^K[A-Z]{3}$/.test(flight.originIcao)||!TAF_HORIZONS.includes(horizonMinutes)||
   !Number.isSafeInteger(assumedLagMinutes)||assumedLagMinutes<0||assumedLagMinutes>180||
   !Array.isArray(rows)||rows.length>50000)
  throw Error('Bounded continental-US historical TAF research scope required');
 const depart=clock(flight.scheduledDepartureUtc),cutoff=depart-horizonMinutes*60000;
 const candidateCutoff=cutoff-assumedLagMinutes*60000;
 const candidates=[];
 for(const r of rows){
  const t=checkRow(r);
  if(r.station===flight.originIcao&&t.issue<=candidateCutoff)candidates.push({r,...t});
 }
 const answer={schema:'travnr-pilot-taf-historical-cutoff-research-v1',
  horizonMinutes,assumedLagMinutes,sourceIssuedAtCandidate:false,
  sourceReceiptProven:false,flightScheduleIssueProven:false,
  originOperatingLegProven:false,rightsForCommercialUseProven:false,
  customerReady:false,asOfHorizonQualified:false,modelFeatureAuthorized:false,
  noCustomerAlert:true,sourceType:'IEM_ARCHIVED_TAF_ISSUE_TIME_UNVERIFIED_RECEIPT'};
 if(!candidates.length)return {...answer,status:'NO_PRE_CUTOFF_TAF',selectedSha256:null};
 const lastIssue=Math.max(...candidates.map(x=>x.issue));
 const latest=candidates.filter(x=>x.issue===lastIssue);
 const unique=new Set(latest.map(x=>x.r.sha256));
 if(unique.size!==1)return {...answer,status:'AMBIGUOUS_LATEST_TAF_ISSUANCE',selectedSha256:null};
 if(!latest.some(x=>x.first<=depart&&depart<x.last))
  return {...answer,status:'LATEST_TAF_NOT_VALID_AT_DEPARTURE',selectedSha256:null};
 // If the same original contains contradictory segment validity, fail closed.
 if(latest.some(x=>!(x.first<=depart&&depart<x.last)))
  return {...answer,status:'AMBIGUOUS_LATEST_TAF_SEGMENTS',selectedSha256:null};
 return {...answer,status:'ISSUE_TIME_PROXY_ONLY',sourceIssuedAtCandidate:true,
  selectedSha256:latest[0].r.sha256,selectedIssueUtc:latest[0].r.issuedAtUtc,
  selectedValidFromUtc:latest[0].r.validFromUtc,
  selectedValidToUtc:latest[0].r.validToUtc};
}
