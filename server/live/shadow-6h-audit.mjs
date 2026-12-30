// Source-free aggregate readback of already saved shadow scores and grades.
// This is not a source attestation, a complete eligible-flight census, or a release gate.
import {canonical,sha256,HOUR} from './util.mjs';
import {gradeableShadow6} from './shadow-6h-evidence.mjs';
import {gradeRows} from './grading.mjs';
const SHA=/^[0-9a-f]{64}$/;
const HEADS=['dot','cancel','material'];
const safeInt=n=>Number.isSafeInteger(n)&&n>=0;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const digest=v=>sha256(canonical(v));
function scoreIdentity(s,asOf){
 return object(s)&&s.schema==='travnr-shadow-6h-score-v1'&&s.evidenceVersion==='travnr-shadow-6h-artifact-v1'&&
  s.horizonHours===6&&typeof s.model==='string'&&/^[A-Za-z0-9_.-]{1,128}$/.test(s.model)&&
  typeof s.modelArtifactSetSha256==='string'&&SHA.test(s.modelArtifactSetSha256)&&
  s.independentlyQualified===false&&s.promotionAllowed===false&&date(s.date)&&
  typeof s.flight==='string'&&/^[A-Z0-9]{2,3}[0-9]{1,5}$/.test(s.flight)&&
  typeof s.origin==='string'&&/^[A-Z]{3}$/.test(s.origin)&&typeof s.dest==='string'&&/^[A-Z]{3}$/.test(s.dest)&&s.origin!==s.dest&&
  s.flightKey===s.flight+'|'+s.origin+'|'+s.date&&object(s.identity)&&s.identity.flight===s.flight&&
  s.identity.origin===s.origin&&s.identity.dest===s.dest&&typeof s.identity.carrier==='string'&&
  /^[A-Z0-9]{2,3}$/.test(s.identity.carrier)&&s.flight.startsWith(s.identity.carrier)&&
  safeInt(s.scoredAt)&&s.scoredAt<=asOf&&safeInt(s.departure)&&safeInt(s.scheduledArrival)&&
  s.scheduledArrival>s.departure&&s.hoursLeft>5.75&&s.hoursLeft<=6&&
  Math.abs((s.departure-s.scoredAt)/HOUR-s.hoursLeft)<1e-7&&typeof s.liveComplete==='boolean';
}
function gradeMatches(g,s,hash,asOf){
 if(!object(g)||g.schema!=='travnr-shadow-ui-grade-v1'||g.evidenceVersion!==s.evidenceVersion||g.horizonHours!==6||
  g.model!==s.model||g.modelArtifactSetSha256!==s.modelArtifactSetSha256||g.scoreRecordSha256!==hash||
  g.flightKey!==s.flightKey||g.scoredAt!==s.scoredAt||g.liveComplete!==s.liveComplete||
  g.independentlyQualified!==false||g.promotionAllowed!==false||!safeInt(g.gradedAt)||
  g.gradedAt<=s.scheduledArrival+HOUR||g.gradedAt>asOf||canonical(g.p)!==canonical(s.p)||
  !object(g.outcome)||!HEADS.every(k=>[0,1,null].includes(g.outcome[k])))return false;
 // Provider outcome proxy: operated Material60 remains unknown, not zero.
 const y=g.outcome;
 return y.cancel===1?y.dot===1&&y.material===1:
    y.cancel===0&&(y.dot===0||y.dot===1)&&y.material===null;
}
export function auditShadow6({scores,grades,asOf}={}){
 if(!Array.isArray(scores)||!Array.isArray(grades)||scores.length>20000||grades.length>20000||
  !safeInt(asOf))throw Error('PILOT_SHADOW_6H_AUDIT_REFUSED: bounded arrays and explicit asOf required');
 const scoreGroups=new Map(),gradeGroups=new Map(),knownHashes=new Set(),models=new Map();
 let invalidScoreRecords=0,duplicateScoreRecords=0,conflictingScoreFlights=0,invalidGradeRecords=0,orphanGradeRecords=0,duplicateGradeRecords=0,conflictingGradeFlights=0;
 // An invalid row sharing a usable flight key must not let a contradictory valid copy win.
 for(const s of scores){
  if(!object(s)||typeof s.flightKey!=='string'||!s.flightKey||s.flightKey.length>128){invalidScoreRecords++;continue;}
  const valid=!!scoreIdentity(s,asOf),hash=valid?digest(s):null;
  if(!valid)invalidScoreRecords++;
  else knownHashes.add(hash);
  if(!scoreGroups.has(s.flightKey))scoreGroups.set(s.flightKey,[]);
  scoreGroups.get(s.flightKey).push({s,valid,hash});
 }
 for(const g of grades){
  if(!object(g)||typeof g.scoreRecordSha256!=='string'||!SHA.test(g.scoreRecordSha256)){invalidGradeRecords++;continue;}
  if(!knownHashes.has(g.scoreRecordSha256)){orphanGradeRecords++;continue;}
  if(!gradeGroups.has(g.scoreRecordSha256))gradeGroups.set(g.scoreRecordSha256,[]);
  gradeGroups.get(g.scoreRecordSha256).push(g);
 }
 let rejectedValidScoreRecords=0,quarantinedScoreConflictGradeRecords=0,conflictingValidGradeRecords=0;
 for(const group of scoreGroups.values()){
  const first=group[0];
  if(group.some(v=>!v.valid||v.hash!==first.hash)){
   if(group.length>1)conflictingScoreFlights++;
   rejectedValidScoreRecords+=group.filter(v=>v.valid).length;
   for(const h of new Set(group.filter(v=>v.valid).map(v=>v.hash)))
    quarantinedScoreConflictGradeRecords+=(gradeGroups.get(h)??[]).length;
   continue;
  }
  duplicateScoreRecords+=group.length-1;
  const {s,hash}=first,key=JSON.stringify([s.model,s.modelArtifactSetSha256]);
  if(!models.has(key))models.set(key,{model:s.model,modelArtifactSetSha256:s.modelArtifactSetSha256,recordedFlights:0,
    incomplete:0,abstained:0,invalidScoreState:0,scored:0,ungradedScored:0,conflictingGrades:0,graded:0,rows:[]});
  const m=models.get(key);m.recordedFlights++;
  const gs=gradeGroups.get(hash)??[];
  if(!gradeableShadow6(s)){
   if(s.scoreStatus==='INCOMPLETE_SOURCE_INPUTS'&&s.abstain===true&&Array.isArray(s.gaps)&&s.gaps.length&&!Object.hasOwn(s,'p'))m.incomplete++;
   else if(s.scoreStatus==='ABSTAINED_RESEARCH_ONLY'&&s.abstain===true&&Array.isArray(s.gaps)&&s.gaps.length===0&&
     object(s.p)&&HEADS.every(k=>Number.isFinite(s.p[k])&&s.p[k]>=0&&s.p[k]<=1))m.abstained++;
   else m.invalidScoreState++;
   invalidGradeRecords+=gs.length;continue;
  }
  m.scored++;
  if(!gs.length){m.ungradedScored++;continue;}
  const valid=gs.filter(g=>gradeMatches(g,s,hash,asOf));
  invalidGradeRecords+=gs.length-valid.length;
  if(valid.length!==gs.length||valid.some(g=>digest(g)!==digest(valid[0]))){
   conflictingValidGradeRecords+=valid.length;
   m.conflictingGrades++;conflictingGradeFlights++;continue;
  }
  duplicateGradeRecords+=valid.length-1;
  const g=valid[0];m.graded++;
  m.rows.push({flightKey:s.flightKey,horizon:6,modelVersion:s.model,modelArtifactSetSha256:s.modelArtifactSetSha256,
    score:{...s.p,abstain:false},outcome:g.outcome,gradedAt:g.gradedAt});
 }
 const byModel=[...models.values()].map(({rows,...m})=>({...m,
  observedGradeShareOfRecorded:m.recordedFlights?m.graded/m.recordedFlights:null,
  metrics:gradeRows(rows).byHorizon[6]})).sort((a,b)=>a.modelArtifactSetSha256.localeCompare(b.modelArtifactSetSha256)||a.model.localeCompare(b.model));
 const admittedScoreRecords=byModel.reduce((n,m)=>n+m.recordedFlights,0);
 const admittedGradeRecords=byModel.reduce((n,m)=>n+m.graded,0);
 // Mutually exclusive raw-record dispositions; do not confuse records with unique flights.
 const scoreRecordsAccounted=invalidScoreRecords+rejectedValidScoreRecords+duplicateScoreRecords+admittedScoreRecords;
 const gradeRecordsAccounted=invalidGradeRecords+orphanGradeRecords+quarantinedScoreConflictGradeRecords+
  conflictingValidGradeRecords+duplicateGradeRecords+admittedGradeRecords;
 if(scoreRecordsAccounted!==scores.length||gradeRecordsAccounted!==grades.length)
  throw Error('PILOT_SHADOW_6H_AUDIT_REFUSED: record reconciliation failed');
 return {schema:'travnr-pilot-shadow-6h-aggregate-audit-v1',asOf,rawScoreRecords:scores.length,rawGradeRecords:grades.length,
  invalidScoreRecords,duplicateScoreRecords,conflictingScoreFlights,invalidGradeRecords,orphanGradeRecords,duplicateGradeRecords,conflictingGradeFlights,
  rejectedValidScoreRecords,quarantinedScoreConflictGradeRecords,conflictingValidGradeRecords,
  admittedScoreRecords,admittedGradeRecords,scoreRecordsAccounted,gradeRecordsAccounted,
  byModel,denominator:'RECORDED_SHADOW_FLIGHTS_ONLY',totalEligibleFlights:null,pooledModelMetrics:null,
  sourceTruthVerified:false,physicalGateOutLabelsVerified:false,independentProspectiveValidation:false,customerReady:false,promotionAllowed:false};
}
