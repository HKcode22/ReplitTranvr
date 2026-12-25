#!/usr/bin/env node
// Audit CURRENT clock against previously captured private manual schedules
// and an ephemeral genuine NOAA artifact. No model, passenger output or provider call.
import {lstatSync} from 'node:fs';
import {readBoundedAuditFile,parseAuditJson,decodeAuditUtf8,noaaOriginalInventory} from './read-bounded-audit-file.mjs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {readPrivateProspectiveJournal} from './read-private-prospective-journal.mjs';
import {auditProspectiveObservations,scheduleKey} from '../server/ml/prospective-audit.mjs';
import {reviewNoaaForSchedule,validateNoaaSourceReport,latestStationRow,noaaRequestedStations} from '../server/ml/noaa-shadow-join.mjs';
import {decodeBoundedTafSegment} from '../server/ml/taf-segment.mjs';

const hash=b=>createHash('sha256').update(b).digest('hex');
const sha=/^[0-9a-f]{64}$/;
// Source producer (Python) hashes json.dumps(row, sort_keys=True,
// separators=(',', ':'), ensure_ascii=False). Verify those declared row
// fingerprints independently from original bytes before any latest-TAF
// selection. Parsing/normalization is conservative: if a source encodes a
// number differently across JSON runtimes (e.g., integral-valued floats),
// fail closed rather than certify a hash we cannot reproduce.
function sourceRowCanonicalJson(v){
 if(Array.isArray(v))return '['+v.map(sourceRowCanonicalJson).join(',')+']';
 if(v&&typeof v==='object')
  return '{'+Object.keys(v).sort().map(k=>
   JSON.stringify(k)+':'+sourceRowCanonicalJson(v[k])).join(',')+'}';
 return JSON.stringify(v);
}
function refuse(s){throw Error('NOAA_SHADOW_JOURNAL_REFUSED: '+s)}
function utcClock(v,{epoch=false}={}){
 if(epoch&&Number.isSafeInteger(v)&&v>=1577836800&&v<=2082758400)
  return new Date(v*1000).toISOString();
 if(typeof v!=='string'||!/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|\+00:00)$/.test(v))
  return null;
 const normalized=v.replace(' ','T').replace('+00:00','Z');
 const d=new Date(normalized);
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,19)===normalized.slice(0,19)?
  d.toISOString():null;
}
function originalClockProof(source,report,product,stations){
 const station=source.icaoId??source.stationId;
 const expectedStation=stations.includes(station)?station:null;
 const issued=product==='taf'?utcClock(source.issueTime):null;
 const observed=product==='metar'?utcClock(source.obsTime,{epoch:true}):null;
 const upstream=product==='metar'?utcClock(source.receiptTime):null;
 const validStart=product==='taf'?utcClock(source.validTimeFrom,{epoch:true}):null;
 const validEnd=product==='taf'?utcClock(source.validTimeTo,{epoch:true}):null;
 const allow=expectedStation!==null;
 const first=utcClock(report.fetchedStartedUtc);
 const candidate=product==='taf'?
  allow&&issued!==null&&issued<=first&&validStart!==null&&validEnd!==null&&validStart<validEnd:
  allow&&observed!==null&&upstream!==null&&observed<=upstream&&upstream<=first;
 const state=product==='taf'?
  (candidate?'TAF_BOUNDED_PROVIDER_CLOCK_CANDIDATE':'TAF_UNQUALIFIED_CLOCK_OR_STATION'):
  (candidate?'METAR_OBSERVATION_AND_UPSTREAM_RECEIPT_CANDIDATE':'METAR_UNQUALIFIED_CLOCK_OR_STATION');
 return {stationIcao:expectedStation,sourceIssuedUtc:issued,
  observedAtUtc:observed,upstreamReceiptUtc:upstream,
  validFromUtc:validStart,validUntilUtc:validEnd,
  clockAssessment:state,clockCandidate:!!candidate};
}
export function verifyNoaaOriginalBodies(manifest,bodies){
 const stations=noaaRequestedStations(manifest);
 if(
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
  try{parsed=parseAuditJson(raw)}catch{refuse('Original bytes not valid JSON')}
  if(!Array.isArray(parsed)||parsed.length!==p.rows.length||
     parsed.some(x=>!x||typeof x!=='object'||Array.isArray(x)))
   refuse('Original source row denominator mismatch');
  for(let i=0;i<parsed.length;i++){
   const station=parsed[i].icaoId??parsed[i].stationId;
   const expected=stations.includes(station)?station:null;
   const row=p.rows[i];
   const realRowDigest=hash(Buffer.from(sourceRowCanonicalJson(parsed[i]),'utf8'));
   if(row?.originalRowSha256!==realRowDigest)
    refuse('Original row SHA mismatch with provider JSON body');
   const clock=originalClockProof(parsed[i],p,p.product,stations);
   if(row?.stationIcao!==expected||
     !sha.test(row?.originalRowSha256||'')||
     Object.entries(clock).some(([key,value])=>row[key]!==value)||
     row?.asOfFlightEligible!==false||
     row?.airlineScheduleAuthenticated!==false||
     row?.sourceRightsCommercialVerified!==false||
     row?.externalPayloadAuthenticationVerified!==false)
    refuse('Original row identity, issue/observation clock or release flags not verified');
  }
  originalFiles++;sourceRows+=parsed.length;totalBytes+=raw.length;
 }
 // Verify product chronology and research-only envelope even if the local
 // journal is empty or every schedule is outside the supported station scope.
 validateNoaaSourceReport(manifest);
 return {status:'ORIGINAL_HTTP_BODY_SHA256_REVERIFIED_RESEARCH_ONLY',
  originalFiles,sourceRows,totalBytes,customerReady:false,
  independentlySignedProviderPayload:false};
}
// Same original-body verification and latest-row selection as the journal.
// Returns research diagnostics, never a forecast feature or a risk score.
export function reviewVerifiedTafSegment(observation,manifest,bodies,now=new Date()){
 verifyNoaaOriginalBodies(manifest,bodies);
 const review=reviewNoaaForSchedule(observation,manifest,now);
 const absent={status:'NO_WHOLE_PRODUCT_TIME_CANDIDATE',values:null,
  qualifiedModelFeatureCount:0,customerReady:false};
 if(review.tafWholeProductValidityCandidates!==1)return absent;
 const product=manifest.products.find(p=>p.product==='taf');
 const {row}=latestStationRow(product,review.stationIcao,Date.parse(product.fetchedStartedUtc));
 if(!row)return absent;
 const raw=parseAuditJson(bodies.taf)[product.rows.indexOf(row)];
 return decodeBoundedTafSegment(raw,new Date(observation.flight.scheduledDepartureUtc));
}
export function auditNoaaManualJournal(records,manifest,bodies,now=new Date()){
 const source=verifyNoaaOriginalBodies(manifest,bodies);
 if(!(now instanceof Date)||!Number.isFinite(now.getTime()))
  refuse('System decision clock invalid');
 const audit=auditProspectiveObservations(records,{asOf:now.getTime()});
 if(audit.rejected!==audit.futureExcluded)refuse('Private schedule journal has invalid evidence rows');
 // Repeated entries at several candidate horizons do not inflate the
 // current distinct-entered-schedule denominator.
 const last=new Map(),futureCaptureKeys=new Set();
 let syntheticExcluded=0,futureCaptureRowsExcluded=0;
 for(const record of records){
  if(record.sourceKind!=='MANUAL_OPERATOR_ENTRY'){syntheticExcluded++;continue}
  const key=scheduleKey(record.flight);
  // An observation made after this decision cannot supersede an earlier
  // available observation of the same schedule version.
  if(new Date(record.observedAtUtc).getTime()>now.getTime()){
   futureCaptureRowsExcluded++;futureCaptureKeys.add(key);continue
  }
  const earlier=last.get(key);
  if(!earlier||record.observedAtUtc>earlier.observedAtUtc)last.set(key,record);
 }
 let notFuture=[...futureCaptureKeys].filter(key=>!last.has(key)).length,
  unknownAirport=0,reviewed=0,taf=0,metar=0;
 const counts={T_MINUS_24:0,T_MINUS_6:0,T_MINUS_2:0,T_MINUS_90:0,NO_WINDOW:0};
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
  // The current-time review above answers "what can be observed NOW?".
  // It cannot certify which NOAA original existed when the operator actually
  // entered a schedule at T-6/T-2. Keep a *separate* chronology-safe
  // historical capture-horizon denominator, never a hindsight NOAA join.
  // Earliest capture for each anonymous schedule VERSION and horizon wins:
  // later source arrivals cannot silently replace an initially unavailable
  // source and make an older prediction look historically supported.
  const captured=new Map();
  let futureCaptureExcluded=0,outsideCaptureWindows=0,ambiguousCaptureWindows=0;
  for(const record of records){
   if(record.sourceKind!=='MANUAL_OPERATOR_ENTRY')continue;
   if(Date.parse(record.observedAtUtc)>now.getTime()){
    futureCaptureExcluded++;continue;
   }
   const horizons=record.horizonWindowCandidates;
   if(horizons.length===0){outsideCaptureWindows++;continue}
   if(horizons.length!==1){ambiguousCaptureWindows++;continue}
   const key=scheduleKey(record.flight)+'|'+horizons[0];
   const prior=captured.get(key);
   if(!prior||record.observedAtUtc<prior.observedAtUtc)
    captured.set(key,record);
  }
  const perCaptureHorizon=Object.fromEntries(
   ['T_MINUS_24','T_MINUS_6','T_MINUS_2','T_MINUS_90']
    .map(name=>[name,{distinctScheduleVersionHorizonCaptures:0,
      supportedStationCaptures:0,tafWholeProductCandidatesAtActualCapture:0,
      metarObservationCandidatesAtActualCapture:0}]));
  let captureUnsupported=0;
  for(const [key,record] of captured){
   const horizon=key.slice(key.lastIndexOf('|')+1);
   const counters=perCaptureHorizon[horizon];
   if(!counters)refuse('Unsupported original capture horizon');
   counters.distinctScheduleVersionHorizonCaptures++;
   // This invokes the same NOAA source clock and durable custody tests, but
   // at the IMMUTABLE recorded operator-entry time, not the later audit time.
   const reviewAtCapture=reviewNoaaForSchedule(
    record,manifest,new Date(record.observedAtUtc));
   if(reviewAtCapture.stationIcao===null){captureUnsupported++;continue}
   counters.supportedStationCaptures++;
   counters.tafWholeProductCandidatesAtActualCapture+=
    reviewAtCapture.tafWholeProductValidityCandidates;
   counters.metarObservationCandidatesAtActualCapture+=
    reviewAtCapture.metarFreshObservationTimeCandidates;
  }
  const originalCaptureHorizonEvidence={
   status:'RETROSPECTIVE_REPLAY_AT_REAL_MANUAL_ENTRY_CLOCK_NO_QUALIFIED_FLIGHT',
   distinctScheduleVersionHorizonCaptures:captured.size,
   captureHorizonOverlapsExcluded:ambiguousCaptureWindows,
   manualEntriesOutsidePredeclaredWindows:outsideCaptureWindows,
   futureDatedManualEntriesExcluded:futureCaptureExcluded,
   unsupportedStationCaptures:captureUnsupported,
   byHorizon:perCaptureHorizon,
   duplicatePolicy:'EARLIEST_CAPTURE_PER_ANONYMOUS_SCHEDULE_VERSION_AND_HORIZON',
   originalAirlineIssuedScheduleAuthenticated:false,
   sourcePayloadIndependentlyAuthenticated:false,
   commercialSourceRightsVerified:false,
   actualFlightRiskForecasts:0,modelInferencePerformed:false,
   customerReady:false};
 return {schema:'travnr-pilot-local-manual-shadow-noaa-audit-v1',
  status:reviewed?'PRIVATE_MANUAL_SCHEDULES_REVIEWED_NO_LIVE_FORECAST':
    'NO_CURRENT_VERIFIABLE_MANUAL_SCHEDULES_NOT_ZERO_DISRUPTIONS',
  source,allJournalLines:records.length,
  originalCaptureHorizonEvidence,
  syntheticExcludedFromManualDenominator:syntheticExcluded,
  uniqueManualScheduleKeysHistorical:audit.uniqueManualScheduleKeys,
  historicalManualScheduleCountExcludesFutureCaptures:true;
  currentlyDistinctScheduleVersionsReviewed:reviewed,
  expiredOrFutureCaptureSkipped:notFuture,
  futureCaptureRowsExcluded,
  unsupportedOriginSkipped:unknownAirport,
  currentWindowScheduleKeys:counts,
  tafWholeProductTimeCandidates:taf,metarObservedTimeCandidates:metar,
  reviewerOutcomeLabels:0,qualifiedDynamicModelFeatures:0,
  independentlyAuthenticatedAirlineSchedules:0,
  realCustomerDisruptionWarnings:0,modelScoringPerformed:false,
  sourceRightsCommercialVerified:false,customerReady:false,
  note:'Current-time manual schedule and real publicly fetched weather clock feasibility only. Duplicates/fictional schedule excluded. No operating-leg receipts, valid TAF segment weather, customer permission, outcome labels or trained model score.'};
}
export function resolveLocalWeatherAudit(args,{stat=lstatSync}={}){
 if(args.length!==0&&args.length!==2)
  refuse('Usage: npm run shadow:weather:audit [-- NOAAMANIFEST.json NOAAORIGINALS_DIRECTORY]');
 if(args.length===2)return {paths:args};
 const manifest='pilot-artifacts/noaa/prospective-originals.json';
 const originals='pilot-artifacts/noaa/originals';
 const exists=p=>{
  try{stat(p);return true}catch(e){if(e.code==='ENOENT')return false;throw e}
 };
 if(exists(manifest))return {paths:[manifest,originals]};
 // Never silently discard orphaned original bytes, unreadable files or a broken symlink.
 if(exists(originals))refuse('Originals directory present but default NOAA manifest missing; preserve and inspect evidence');
 return {paths:null,status:'NO_LOCAL_NOAA_EVIDENCE',sourceFilesVerified:0,
  sourceRowsVerified:0,qualifiedTMinusPredictions:0,customerReady:false,
  customerReleaseStatus:'LIVE_CUSTOMER_HOLD',
  note:'No default local NOAA bundle. No provider call performed; missing evidence is not zero weather hazards or disruptions.'};
}
export function readNoaaOriginalBundle(manifestPath,originalsPath){
 const manifest=parseAuditJson(readBoundedAuditFile(manifestPath,1024*1024));
 const inventory=noaaOriginalInventory(manifest);
 validateNoaaSourceReport(manifest);
 const bodies={};
 for(const {product,filename} of inventory)
  bodies[product]=readBoundedAuditFile(join(originalsPath,filename),1024*1024);
 return {manifest,bodies};
}
async function main(){
 const selected=resolveLocalWeatherAudit(process.argv.slice(2));
 if(!selected.paths){console.log(JSON.stringify(selected,null,2));return}
 const args=selected.paths;
 const {manifest,bodies}=readNoaaOriginalBundle(args[0],args[1]);
 let records=[];
 const raw=readPrivateProspectiveJournal();
 if(raw.length){
  const lines=decodeAuditUtf8(raw).split('\n');
  if(lines.at(-1)==='')lines.pop();
  if(lines.length>10000)refuse('Too many private journal rows');
  records=lines.map(line=>parseAuditJson(Buffer.from(line,'utf8')));
 }
 const result=auditNoaaManualJournal(records,manifest,bodies);
 console.log(JSON.stringify(result,null,2));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 main().catch(()=>{console.error('SHADOW_NOAA_AUDIT_FAILED: inspect bounded original files, manifest, journal and custody clocks locally.');process.exitCode=1});
}
