#!/usr/bin/env node
// Audit CURRENT clock against previously captured private manual schedules
// and an ephemeral genuine NOAA artifact. No model, passenger output or provider call.
import {readFileSync,lstatSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {auditProspectiveObservations} from '../server/ml/prospective-audit.mjs';
import {reviewNoaaForSchedule} from '../server/ml/noaa-shadow-join.mjs';

const hash=b=>createHash('sha256').update(b).digest('hex');
const sha=/^[0-9a-f]{64}$/;
function refuse(s){throw Error('NOAA_SHADOW_JOURNAL_REFUSED: '+s)}
export function verifyNoaaOriginalBodies(manifest,bodies){
 if(manifest?.schema!=='travnr-pilot-noaa-research-originals-v1'||
   manifest.status!=='PROSPECTIVE_PUBLIC_SOURCE_CUSTODY_ONLY_NO_MODEL'||
   manifest.provider!=='NOAA_AWC_EXISTING_PUBLIC_SOURCE'||
   manifest.customerReady!==false||manifest.promotionAllowed!==false||
   !Array.isArray(manifest.products)||manifest.products.length!==2||
   manifest.products.map(p=>p?.product).sort().join(',')!=='metar,taf')
  refuse('Unexpected NOAA product manifest');
 let originalFiles=0,sourceRows=0,totalBytes=0;
 for(const p of manifest.products){
  const raw=bodies?.[p.product];
  if(p.status==='SOURCE_UNAVAILABLE'||p.status==='NO_SOURCE_ROWS'){
   if(raw!==null&&raw!==undefined)refuse('Absent provider cannot have invented original bytes');
   if(!Array.isArray(p.rows)||p.rows.length||p.originalFile!==null)refuse('Missing provider record forged');
   continue;
  }
  if(p.status!=='ORIGINAL_FETCHED_RESEARCH_ONLY'||
     p.originalFile!==p.product+'.json'||
     p.originalBytesVerifiedAfterFsync!==true||
     !sha.test(p.originalBodySha256||'')||
     !Buffer.isBuffer(raw)||raw.length<1||raw.length>1024*1024||
     raw.length!==p.originalBytes||hash(raw)!==p.originalBodySha256||
     !Array.isArray(p.rows)||p.rows.length>400)refuse('Original product SHA or size mismatch');
  let parsed;
  try{parsed=JSON.parse(raw.toString('utf8'))}catch{refuse('Original bytes not valid JSON')}
  if(!Array.isArray(parsed)||parsed.length!==p.rows.length||
     parsed.some(x=>!x||typeof x!=='object'||Array.isArray(x)))
   refuse('Original source row denominator mismatch');
  for(let i=0;i<parsed.length;i++){
   const station=parsed[i].icaoId??parsed[i].stationId;
   const expected=['KSTL','KBOS'].includes(station)?station:null;
   const row=p.rows[i];
   if(row?.stationIcao!==expected||
     !sha.test(row?.originalRowSha256||'')||
     row?.asOfFlightEligible!==false||
     row?.airlineScheduleAuthenticated!==false||
     row?.sourceRightsCommercialVerified!==false||
     row?.externalPayloadAuthenticationVerified!==false)
    refuse('Original row identity or release flags not verified');
  }
  originalFiles++;sourceRows+=parsed.length;totalBytes+=raw.length;
 }
 return {status:'ORIGINAL_HTTP_BODY_SHA256_REVERIFIED_RESEARCH_ONLY',
  originalFiles,sourceRows,totalBytes,customerReady:false,
  independentlySignedProviderPayload:false};
}
const scheduleKey=f=>[f.operatingCarrier,f.flightNumber,f.origin,
 f.dest,f.scheduledDepartureUtc].join('|');
export function auditNoaaManualJournal(records,manifest,bodies,now=new Date()){
 const source=verifyNoaaOriginalBodies(manifest,bodies);
 if(!(now instanceof Date)||!Number.isFinite(now.getTime()))
  refuse('System decision clock invalid');
 const audit=auditProspectiveObservations(records);
 if(audit.rejected)refuse('Private schedule journal has invalid evidence rows');
 // Repeated entries at several candidate horizons do not inflate the
 // current distinct-entered-schedule denominator.
 const last=new Map();let syntheticExcluded=0;
 for(const record of records){
  if(record.sourceKind!=='MANUAL_OPERATOR_ENTRY'){syntheticExcluded++;continue}
  const key=scheduleKey(record.flight),earlier=last.get(key);
  if(!earlier||record.observedAtUtc>earlier.observedAtUtc)last.set(key,record);
 }
 let notFuture=0,unknownAirport=0,reviewed=0,taf=0,metar=0;
 const counts={T_MINUS_24:0,T_MINUS_6:0,T_MINUS_90:0,NO_WINDOW:0};
 for(const record of last.values()){
  const capture=new Date(record.observedAtUtc).getTime();
  const departure=new Date(record.flight.scheduledDepartureUtc).getTime();
  if(capture>now.getTime()||departure<=now.getTime()){
   notFuture++;continue
  }
  const r=reviewNoaaForSchedule(record,manifest,now);
  if(r.stationIcao===null){unknownAirport++;continue}
  reviewed++;taf+=r.tafWholeProductValidityCandidates;
  metar+=r.metarFreshObservationTimeCandidates;
  if(r.horizonWindowCandidates.length)
   for(const w of r.horizonWindowCandidates)counts[w]++;
  else counts.NO_WINDOW++;
 }
 return {schema:'travnr-pilot-local-manual-shadow-noaa-audit-v1',
  status:reviewed?'PRIVATE_MANUAL_SCHEDULES_REVIEWED_NO_LIVE_FORECAST':
    'NO_CURRENT_VERIFIABLE_MANUAL_SCHEDULES_NOT_ZERO_DISRUPTIONS',
  source,allJournalLines:records.length,
  syntheticExcludedFromManualDenominator:syntheticExcluded,
  uniqueManualScheduleKeysHistorical:audit.uniqueManualScheduleKeys,
  currentlyDistinctScheduleVersionsReviewed:reviewed,
  expiredOrFutureCaptureSkipped:notFuture,unsupportedOriginSkipped:unknownAirport,
  currentWindowScheduleKeys:counts,
  tafWholeProductTimeCandidates:taf,metarObservedTimeCandidates:metar,
  reviewerOutcomeLabels:0,qualifiedDynamicModelFeatures:0,
  independentlyAuthenticatedAirlineSchedules:0,
  realCustomerDisruptionWarnings:0,modelScoringPerformed:false,
  sourceRightsCommercialVerified:false,customerReady:false,
  note:'Current-time manual schedule and real publicly fetched weather clock feasibility only. Duplicates/fictional schedule excluded. No operating-leg receipts, valid TAF segment weather, customer permission, outcome labels or trained model score.'};
}
function checkedFile(path,limit,privateOnly=false){
 const st=lstatSync(path);
 if(!st.isFile()||st.isSymbolicLink()||st.size<1||st.size>limit||
   (privateOnly&&(st.mode&0o077)!==0))refuse('Missing/oversize/permissive or nonregular source file');
 return readFileSync(path);
}
async function main(){
 const args=process.argv.slice(2);
 if(args.length!==2)refuse('Usage: npm run shadow:weather:audit -- NOAAMANIFEST.json NOAAORIGINALS_DIRECTORY');
 const manifest=JSON.parse(checkedFile(args[0],1024*1024));
 const bodies={};
 for(const p of manifest.products||[]){
  if(p.status==='ORIGINAL_FETCHED_RESEARCH_ONLY'){
   if(p.originalFile!==p.product+'.json')refuse('Noncanonical original filename');
   bodies[p.product]=checkedFile(join(args[1],p.originalFile),1024*1024);
  }
 }
 let records=[];
 try{
  const raw=checkedFile('pilot-private/prospective-observations.jsonl',2*1024*1024,true);
  const lines=raw.toString('utf8').split('\n');
  if(lines.at(-1)==='')lines.pop();
  if(lines.length>10000)refuse('Too many private journal rows');
  records=lines.map(line=>JSON.parse(line));
 }catch(e){if(e.code!=='ENOENT')throw e}
 const result=auditNoaaManualJournal(records,manifest,bodies);
 console.log(JSON.stringify(result,null,2));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 main().catch(e=>{console.error('SHADOW_NOAA_AUDIT_FAILED:',e.message);process.exitCode=1});
}
