// X3: descriptive same-leg paired advisor notice timing, no provider/DB calls.
const SHA=/^[a-f0-9]{64}$/;
const ISO=/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/;
const fail=()=>{throw Error('PILOT_NOTICE_AUDIT_REFUSED: invalid scope, record or chronology')};
function exact(x,fields){
 if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).sort().join('|')!==fields.slice().sort().join('|'))fail();
}
function sha(x){if(typeof x!=='string'||!SHA.test(x))fail();}
function clock(x){
 if(typeof x!=='string'||!ISO.test(x))fail();
 const d=new Date(x);
 if(!Number.isFinite(+d)||d.toISOString().slice(0,19)!==x.slice(0,19))fail();
 return +d;
}
function notice(x,start,end){
 exact(x,['state','coverageReceiptSha256','firstUsefulNoticeUtc','noticeReceiptSha256']);
 if(!['NOTICE','NO_NOTICE','UNKNOWN'].includes(x.state))fail();
 if(x.state==='UNKNOWN'){
  if(x.coverageReceiptSha256!==null||x.firstUsefulNoticeUtc!==null||x.noticeReceiptSha256!==null)fail();
  return {state:x.state,time:null};
 }
 sha(x.coverageReceiptSha256);
 if(x.state==='NO_NOTICE'){
  if(x.firstUsefulNoticeUtc!==null||x.noticeReceiptSha256!==null)fail();
  return {state:x.state,time:null};
 }
 sha(x.noticeReceiptSha256);
 const t=clock(x.firstUsefulNoticeUtc);
 if(t<start||t>end)fail();
 return {state:x.state,time:t};
}
const summary=xs=>{if(!xs.length)return null;const s=[...xs].sort((a,b)=>a-b);const m=Math.floor(s.length/2);return {count:s.length,meanMinutes:s.reduce((a,b)=>a+b,0)/s.length,medianMinutes:s.length%2?s[m]:(s[m-1]+s[m])/2,minMinutes:s[0],maxMinutes:s.at(-1)};};
export function auditPairedAdvisorNotice(input){
 exact(input,['schema','scope','records']);
 if(input.schema!=='travnr-pilot-paired-advisor-notice-v1'||input.scope!=='UNVERIFIED_RESEARCH_ONLY'||!Array.isArray(input.records)||input.records.length<1||input.records.length>10000)fail();
 const seen=new Set(), states=['NOTICE','NO_NOTICE','UNKNOWN'];
 const matrix=Object.fromEntries(states.map(a=>[a,Object.fromEntries(states.map(b=>[b,0]))]));
 const cohorts=Object.fromEntries(['material','nonmaterial','unknown'].map(k=>[k,{rows:0,both:0,travnrOnly:0,incumbentOnly:0,neither:0,incomplete:0,travnrEarlier:0,incumbentEarlier:0,tied:0,deltas:[]}]));
 for(const r of input.records){
  exact(r,['legSha256','scheduleSha256','scheduledDepartureUtc','windowStartUtc','windowEndUtc','outcome','travnr','incumbent']);
  sha(r.legSha256);sha(r.scheduleSha256);
  if(seen.has(r.legSha256))fail();seen.add(r.legSha256);
  const d=clock(r.scheduledDepartureUtc),start=clock(r.windowStartUtc),end=clock(r.windowEndUtc);
  // Same preregistered 24-hour observation window, ending at scheduled departure.
  if(d-start!==24*3600000||end!==d)fail();
  exact(r.outcome,['material60','finalizedAtUtc','receiptSha256']);
  const y=r.outcome.material60;
  if(![0,1,null].includes(y))fail();
  if(y===null){if(r.outcome.finalizedAtUtc!==null||r.outcome.receiptSha256!==null)fail();}
  else{sha(r.outcome.receiptSha256);if(clock(r.outcome.finalizedAtUtc)<end)fail();}
  const a=notice(r.travnr,start,end),b=notice(r.incumbent,start,end);
  matrix[a.state][b.state]++;
  const c=cohorts[y===1?'material':y===0?'nonmaterial':'unknown'];c.rows++;
  if(a.state==='UNKNOWN'||b.state==='UNKNOWN'){c.incomplete++;continue;}
  if(a.state==='NOTICE'&&b.state==='NOTICE'){
   c.both++;const delta=(b.time-a.time)/60000;c.deltas.push(delta);
   if(delta>0)c.travnrEarlier++;else if(delta<0)c.incumbentEarlier++;else c.tied++;
  }else if(a.state==='NOTICE')c.travnrOnly++;
  else if(b.state==='NOTICE')c.incumbentOnly++;
  else c.neither++;
 }
 return {schema:'travnr-pilot-paired-advisor-notice-result-v1',status:'DESCRIPTIVE_UNVERIFIED_RESEARCH_ONLY',scheduledLegs:seen.size,noticeStateMatrix:matrix,
  byOutcome:Object.fromEntries(Object.entries(cohorts).map(([k,{deltas,...c}])=>[k,{...c,pairedNoticeAdvantageMinutes:summary(deltas)}])),
  definition:'Positive paired minutes means Travnr notice was earlier. No imputed time for absent or unknown notices. Full 24h common window required; supplied completeness and usefulness claims not authenticated.',
  providerAuthenticityVerified:false,partnerAuthorizationVerified:false,prospectiveAccuracyVerified:false,customerReady:false,promotionAllowed:false,liveAlertsAllowed:false};
}
