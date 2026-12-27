// Explicit source-clock research envelope around the existing combined-v2 LightGBM.
// Does not alter teammate frozen models or claim actual provider authenticated receipts.
// *Each predictor* needs its own source SHA, publish/receive/durable before horizon.
// The public BTS historical schedule is not itself an issued airline schedule.
import {scoreCombined} from '../server/ml/combined/combined-model.mjs';
import {provenanceGroup} from './audit-pilot-v2-feature-provenance.mjs';
const ok=(condition,msg)=>{if(!condition)throw Error('PILOT_COMBINED_ASOF_REFUSED: '+msg)};
const dynamic=new Set(['inboundBucket','inboundDelayMin','slackBucket','chainDelayMin','chainCancelled']);
const safe=new Set(['carrier','origin','dest','flight','date','depMin','distanceMiles',
  'recent','counts','weather','extra',...dynamic]);
const H=new Map([[1440,24],[360,6],[120,2]]);
function clock(t){
 ok(typeof t==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(t),
   'UTC canonical timestamp required');
 const ms=Date.parse(t);
 ok(Number.isFinite(ms)&&new Date(ms).toISOString()===(t.length===20?t.slice(0,-1)+'.000Z':t),
   'Nonexistent or invalid timestamp');
 return ms;
}
function evidence(e,cutoff,target){
 if(e===undefined||e===null)return {eligible:false,reason:'NO_ORIGINAL_SOURCE_PROOF'};
 ok(typeof e==='object'&&!Array.isArray(e)&&
   Object.keys(e).sort().join('|')===
     ['originalSha256','observedAtUtc','publishedAtUtc','receivedAtUtc','durableAtUtc',
      'validFromUtc','validToUtc','rightsScope'].sort().join('|'),
   'Source proof exact fields required; no PII/secret extras');
 ok(typeof e.originalSha256==='string'&&/^[0-9a-f]{64}$/.test(e.originalSha256)
   &&e.rightsScope==='RESEARCH_ONLY','Original data body hash and research-only rights');
 const o=clock(e.observedAtUtc),p=clock(e.publishedAtUtc),r=clock(e.receivedAtUtc),
 d=clock(e.durableAtUtc);
 ok(o<=p&&p<=r&&r<=d,'Source issue/receive/durable chronology');
 if(d>cutoff)return {eligible:false,reason:'NOT_DURABLE_BY_ISSUE_CUTOFF'};
 if(e.validFromUtc!==null||e.validToUtc!==null){
  ok(e.validFromUtc!==null&&e.validToUtc!==null,'Complete forecast validity interval required');
  const a=clock(e.validFromUtc),b=clock(e.validToUtc);
  ok(a<b,'Positive forecast validity interval');
  if(!(a<=target&&target<b))return {eligible:false,reason:'NOT_VALID_FOR_TARGET_CLOCK'};
 }
 return {eligible:true,reason:'SELF_DECLARED_RESEARCH_ENVELOPE_BEFORE_CUTOFF'};
}
export function researchScoreCombinedAsOf(bundle,input,proofs,{scheduledDepartureUtc,horizonMinutes}={}){
 ok(['travnr-combined-v2','travnr-combined-v3'].includes(bundle?.manifest?.version),
   'Only genuine existing combined v2 or independently frozen v3 research weights');
 const isV3=bundle.manifest.version==='travnr-combined-v3';
 ok(typeof input==='object'&&input!==null&&!Array.isArray(input)&&
  Object.keys(input).every(k=>safe.has(k)),'Only flight schedule and model allowlisted inputs; no PNR');
 ok(typeof proofs==='object'&&proofs!==null&&!Array.isArray(proofs)&&
  Object.keys(proofs).length<=250,'Bounded feature-source proof map required');
 ok(typeof input.carrier==='string'&&/^[A-Z0-9]{2,3}$/.test(input.carrier)&&
  typeof input.origin==='string'&&/^[A-Z]{3}$/.test(input.origin)&&
  typeof input.dest==='string'&&/^[A-Z]{3}$/.test(input.dest)&&
  input.origin!==input.dest&&typeof input.flight==='string'&&
  /^[A-Z0-9]{2,3}[0-9]{1,5}$/.test(input.flight)&&
  typeof input.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(input.date)&&
  Number.isSafeInteger(input.depMin)&&input.depMin>=0&&input.depMin<1440,
  'Original public flight schedule fields required');
 const departure=clock(scheduledDepartureUtc);
 if(!H.has(horizonMinutes))return {
   status:'UNTRAINED_INDEPENDENT_HORIZON',horizonMinutes,
   modelVersion:bundle.manifest.version,reason:'No separate model trained at requested exact time',
   customerReady:false,qualifiedLivePrediction:false,sourceProvenanceIndependentlyVerified:false,
   noModelScore:true};
 const cutoff=departure-horizonMinutes*60000;
 const ignored=[],included=[],masked=Object.fromEntries(Object.keys(input).map(k=>[k,input[k]]));
 const apply=(path,value,set)=>{
  if(value===undefined)return;
  const decision=evidence(proofs[path],cutoff,departure);
  if(decision.eligible){included.push(path);set(value);}
  else ignored.push({path,reason:decision.reason});
 };
 const schedule=evidence(proofs['schedule'],cutoff,departure);
 if(!schedule.eligible)return {
  status:'NO_QUALIFIED_ORIGINAL_SCHEDULE_AT_ISSUE',modelVersion:bundle.manifest.version,
  requestedCutoffUtc:new Date(cutoff).toISOString(),reason:schedule.reason,
  customerReady:false,qualifiedLivePrediction:false,
  originalAirlineIssuedScheduleVerified:false,
  sourceProvenanceIndependentlyVerified:false,noModelScore:true};
 // v3 uses the eventual BTS aircraft's immediately preceding leg. A final
 // operated tail is NOT an original as-of assignment. Require a separate
 // self-declared ORIGINAL assignment/issue/receive/durable envelope before
 // a research score is even emitted at T2 or T6. Never call this live proof.
 if(isV3 && (horizonMinutes===120||horizonMinutes===360)){
   const assignment=evidence(proofs.operatingTailAssignment,cutoff,departure);
   if(!assignment.eligible)return {
     status:'V3_ORIGINAL_OPERATING_TAIL_ASSIGNMENT_NOT_EVIDENCED',
     modelVersion:bundle.manifest.version,horizonMinutes,
     requestedCutoffUtc:new Date(cutoff).toISOString(),reason:assignment.reason,
     noModelScore:true,customerReady:false,qualifiedLivePrediction:false,
     originalAirlineIssuedScheduleVerified:false,
     originalOperatingTailAssignmentIndependentlyVerified:false,
     sourceProvenanceIndependentlyVerified:false,commercialUseAuthorized:false};
 }
 for(const k of dynamic){delete masked[k];apply('inbound.'+k,input[k],v=>masked[k]=v);}
 if(input.recent!==undefined){
  ok(input.recent&&typeof input.recent==='object'&&!Array.isArray(input.recent)&&
    Object.keys(input.recent).every(k=>['n','disrupted'].includes(k))&&
    Number.isSafeInteger(input.recent.n)&&input.recent.n>=0&&
    Number.isSafeInteger(input.recent.disrupted)&&input.recent.disrupted>=0&&
    input.recent.disrupted<=input.recent.n,'Recent status count proof');
  delete masked.recent;apply('recent',input.recent,v=>masked.recent=v);
 }
 if(input.counts!==undefined){
  ok(input.counts&&typeof input.counts==='object'&&!Array.isArray(input.counts),'counts object');
  masked.counts={};
  for(const [key,value] of Object.entries(input.counts)){
   ok(/^[a-z0-9_]{1,30}$/.test(key),'unsafe counts key');
   ok(value&&typeof value==='object'&&!Array.isArray(value)&&
     Object.keys(value).every(k=>['n','bad'].includes(k))&&
     Number.isSafeInteger(value.n)&&value.n>=0&&
     Number.isSafeInteger(value.bad)&&value.bad>=0&&value.bad<=value.n,
     'Published count sample bounded by eligible rows');
   apply('counts.'+key,value,v=>{masked.counts[key]=v;});
  }
 }
 if(input.weather!==undefined){
  ok(input.weather&&typeof input.weather==='object'&&!Array.isArray(input.weather),'weather object');
  masked.weather={};
  for(const [key,value] of Object.entries(input.weather)){
   ok(['wxo','wxd','wxfo','wxfd'].includes(key),'unexpected weather source');
   ok(value&&typeof value==='object'&&!Array.isArray(value)&&
     Object.keys(value).every(k=>['cat','ts','fz','windy','tts','tifr'].includes(k))&&
     (value.cat===undefined||['UNKNOWN','VFR','MVFR','IFR','LIFR'].includes(value.cat))&&
     Object.entries(value).every(([k,v])=>k==='cat'||typeof v==='boolean'),
     'Weather feature must be one bounded original-source category and boolean flags');
   apply('weather.'+key,value,v=>masked.weather[key]=v);
  }
 }
 if(input.extra!==undefined){
  ok(input.extra&&typeof input.extra==='object'&&!Array.isArray(input.extra)&&
    Object.keys(input.extra).length<=180,'bounded extra features');
  masked.extra={};
  for(const [key,value] of Object.entries(input.extra)){
   ok(/^[a-z][a-z0-9_]*$/.test(key)&&!['PNR','secret'].includes(key),'No private extra field');
   ok(value===null||(typeof value==='number'&&Number.isFinite(value)),
     'Provenance-tagged extra features must be finite numeric or absent');
   if(provenanceGroup(key)==='UNCLASSIFIED_SOURCE_PROVENANCE_BLOCKER'){
    ignored.push({path:'extra.'+key,reason:'UNKNOWN_FEATURE_SOURCE'});
    continue;
   }
   apply('extra.'+key,value,v=>{masked.extra[key]=v;});
  }
 }
 // Actual saved team LightGBM tree tests on 40 original parity rows show
 // strong dependence on exact-aircraft / previous-leg features at T2/T6:
 // simulating those inputs missing moved material probability by mean ~0.87
 // and ~0.92, respectively (research sensitivity, not accuracy). Therefore
 // it is unsafe to publish a *v2 T2/T6 score* when any supplied aircraft
 // feature lacks timely source proof, or when zero aircraft facts are proven.
 // A separately fitted static baseline may remain available elsewhere;
 // do NOT silently use the T24 model as a new T90/T2 calibrated release.
 if(horizonMinutes===120||horizonMinutes===360){
   const aircraft=x=>x.startsWith('inbound.')||
     (x.startsWith('extra.z_in_')&&!x.startsWith('extra.z_in_o_'))||
     x.startsWith('extra.z_tail')||x.startsWith('extra.z_prev')||
     x.startsWith('extra.z_type60')||x.startsWith('extra.z_legs_today')||
     x.startsWith('extra.z_seats')||x.startsWith('extra.z_age')||
     x.startsWith('extra.z_eng')||x.startsWith('extra.z_mfr')||
     x.startsWith('extra.z_model');
   const lateAircraft=ignored.filter(x=>aircraft(x.path));
   const provedAircraft=included.filter(aircraft);
   if(lateAircraft.length||provedAircraft.length===0){
     return {status:'CRITICAL_AIRCRAFT_PROVENANCE_MISSING_RESEARCH_ABSTAIN',
       modelVersion:bundle.manifest.version,horizonMinutes,
       requestedCutoffUtc:new Date(cutoff).toISOString(),
       provedAircraftFeaturePaths:provedAircraft,
       rejectedAircraftFeaturePaths:lateAircraft,
       ignoredInputPaths:ignored,
       noModelScore:true,
       sourceProvenanceIndependentlyVerified:false,
       originalAirlineIssuedScheduleVerified:false,
       qualifiedLivePrediction:false,customerReady:false,
       commercialUseAuthorized:false};
   }
 }
 // v3 has a separate learned inbound-leg block; one contemporaneous
 // tail-assignment receipt is insufficient if no real inbound schedule/status
 // fields have their OWN proven as-of clocks. For the new 2/6h model, require
 // the shared core original inputs before any numerical research inference.
 if(isV3&&(horizonMinutes===120||horizonMinutes===360)){
   const required=['z_in_turn','z_in_left','z_in_late_vs_turn'];
   const missing=required.filter(k=>!included.includes('extra.'+k));
   const left=masked.extra?.z_in_left;
   const turn=masked.extra?.z_in_turn;
   const depdelay=masked.extra?.z_in_depdelay;
   const overdue=masked.extra?.z_in_overdue;
   const lateVsTurn=masked.extra?.z_in_late_vs_turn;
   const departed=left===1,waiting=left===0;
   // These original v3 predecessor features are algebraically coupled.
   // Per-field source timestamps alone cannot make contradictory values true.
   const invalidDeparted=departed&&
     (!Number.isFinite(depdelay)||Number.isFinite(overdue));
   const invalidWaiting=waiting&&
     (!Number.isFinite(overdue)||overdue<0||Number.isFinite(depdelay));
   const contradictory=invalidDeparted||invalidWaiting;
   const expectedLate=departed?depdelay-turn:waiting?overdue-turn:NaN;
   const arithmeticMismatch=(departed||waiting)&&
     Number.isFinite(turn)&&Number.isFinite(lateVsTurn)&&
     Number.isFinite(expectedLate)&&Math.abs(expectedLate-lateVsTurn)>1e-6;
   const incomplete=missing.length||(!departed&&!waiting)||
     !Number.isFinite(turn)||!Number.isFinite(lateVsTurn)||
     !Number.isFinite(expectedLate)||contradictory||arithmeticMismatch;
   if(incomplete){
     return {status:'V3_INBOUND_ORIGINAL_STATUS_OR_CLOCK_NOT_QUALIFIED',
       modelVersion:bundle.manifest.version,horizonMinutes,
       requestedCutoffUtc:new Date(cutoff).toISOString(),
       missingCoreInboundPaths:missing.map(k=>'extra.'+k),
       inconsistentDepartedAndOverdueState:contradictory,
       inboundDerivedArithmeticMismatch:arithmeticMismatch,
       inboundStateNotBinary:!departed&&!waiting,
       noModelScore:true,customerReady:false,qualifiedLivePrediction:false,
       originalOperatingTailAssignmentIndependentlyVerified:false,
       sourceProvenanceIndependentlyVerified:false,commercialUseAuthorized:false};
   }
 }
 // Reusing historical weights with a self-declared source envelope is *never*
 // production / operational proof, even if the envelope chronology is coherent.
 const score=scoreCombined(bundle,masked,H.get(horizonMinutes));
 return {status:'SOURCE_CLOCK_GATED_RESEARCH_SCORE_ONLY',
  modelVersion:bundle.manifest.version,horizonMinutes,
  requestedCutoffUtc:new Date(cutoff).toISOString(),
  includedInputPaths:included,maskedInputPaths:ignored,
  noOriginalUnqualifiedSourceUsedAsIfKnown:true,
  score,customerReady:false,qualifiedLivePrediction:false,
  originalAirlineIssuedScheduleVerified:false,
  sourceProvenanceIndependentlyVerified:false,commercialUseAuthorized:false};
}
