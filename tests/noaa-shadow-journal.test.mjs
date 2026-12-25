import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {prospectiveObservation} from '../server/ml/prospective-observation.mjs';
import {auditNoaaManualJournal,verifyNoaaOriginalBodies,reviewVerifiedTafSegment,resolveLocalWeatherAudit} from '../scripts/review-noaa-shadow-journal.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const now=new Date('2026-12-20T00:00:00Z');
const canonicalRow=v=>Array.isArray(v)?
 '['+v.map(canonicalRow).join(',')+']':
 v&&typeof v==='object'?
 '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonicalRow(v[k])).join(',')+'}':
 JSON.stringify(v);
const rowSha=v=>sha(Buffer.from(canonicalRow(v),'utf8'));
const manual=(time='2026-12-19T23:59:50Z',kind='MANUAL_OPERATOR_ENTRY',departure='2026-12-20T06:00:00Z')=>
 prospectiveObservation({schema:'travnr-pilot-schedule-capture-v1',sourceKind:kind,
 flight:{operatingCarrier:'AA',flightNumber:'1234',origin:'STL',dest:'BOS',
  scheduledDepartureUtc:departure}},new Date(time));
function fixtures(){
 const taf=Buffer.from(JSON.stringify([{icaoId:'KSTL',
  issueTime:'2026-12-19T23:00:00Z',
  validTimeFrom:'2026-12-19T23:30:00Z',validTimeTo:'2026-12-20T11:00:00Z',
  rawTAF:'TEST ORIGINAL'}]));
 const metar=Buffer.from(JSON.stringify([{icaoId:'KSTL',
  obsTime:'2026-12-19T22:30:00Z',receiptTime:'2026-12-19T22:31:00Z',
  rawOb:'TEST METAR'}]));
 const start='2026-12-19T23:59:59.100Z',end='2026-12-19T23:59:59.300Z',durable='2026-12-19T23:59:59.700Z';
 const product=(name,raw,row)=>({product:name,status:'ORIGINAL_FETCHED_RESEARCH_ONLY',
  originalFile:name+'.json',originalBodySha256:sha(raw),originalBytes:raw.length,
  originalBytesVerifiedAfterFsync:true,fetchedStartedUtc:start,fetchedFinishedUtc:end,
  durableReadbackUtc:durable,rows:[{stationIcao:'KSTL',originalRowSha256:rowSha(JSON.parse(raw.toString('utf8'))[0]),
    clockCandidate:true,asOfFlightEligible:false,airlineScheduleAuthenticated:false,
    externalPayloadAuthenticationVerified:false,sourceRightsCommercialVerified:false,...row}]});
 const manifest={schema:'travnr-pilot-noaa-research-originals-v1',
  status:'PROSPECTIVE_PUBLIC_SOURCE_CUSTODY_ONLY_NO_MODEL',
  provider:'NOAA_AWC_EXISTING_PUBLIC_SOURCE',
  customerReady:false,promotionAllowed:false,flightRecordsBound:0,
  qualifiedTMinusPredictions:0,operatingFlightAssociationVerified:false,
  sourceIssueClocksAuthenticatedIndependently:false,products:[
   product('taf',taf,{sourceIssuedUtc:'2026-12-19T23:00:00.000Z',
    observedAtUtc:null,upstreamReceiptUtc:null,
    validFromUtc:'2026-12-19T23:30:00.000Z',
    validUntilUtc:'2026-12-20T11:00:00.000Z',
    clockAssessment:'TAF_BOUNDED_PROVIDER_CLOCK_CANDIDATE'}),
   product('metar',metar,{sourceIssuedUtc:null,
    observedAtUtc:'2026-12-19T22:30:00.000Z',
    upstreamReceiptUtc:'2026-12-19T22:31:00.000Z',
    validFromUtc:null,validUntilUtc:null,
    clockAssessment:'METAR_OBSERVATION_AND_UPSTREAM_RECEIPT_CANDIDATE'})]};
 return {manifest,bodies:{taf,metar}};
}
test('actual-source-shape body SHA verification and current deduplicated local shadow census',()=>{
 const f=fixtures();
 const exact=verifyNoaaOriginalBodies(f.manifest,f.bodies);
 assert.equal(exact.originalFiles,2);assert.equal(exact.sourceRows,2);
 const entries=[manual(),manual('2026-12-19T23:59:55Z'),
  manual('2026-12-19T23:59:56Z','SYNTHETIC_EXAMPLE')];
 const a=auditNoaaManualJournal(entries,f.manifest,f.bodies,now);
 assert.equal(a.allJournalLines,3);
 assert.equal(a.uniqueManualScheduleKeysHistorical,1);
 assert.equal(a.currentlyDistinctScheduleVersionsReviewed,1);
 assert.equal(a.syntheticExcludedFromManualDenominator,1);
 assert.equal(a.tafWholeProductTimeCandidates,1);
 assert.equal(a.metarObservedTimeCandidates,1);
 assert.equal(a.currentWindowScheduleKeys.T_MINUS_6,1);
 assert.equal(a.modelScoringPerformed,false);
 assert.equal(a.customerReady,false);
 assert.equal(a.qualifiedDynamicModelFeatures,0);
});
test('no local private schedule does NOT mean zero observed flight disruption',()=>{
 const f=fixtures(),a=auditNoaaManualJournal([],f.manifest,f.bodies,now);
 assert.equal(a.status,'NO_CURRENT_VERIFIABLE_MANUAL_SCHEDULES_NOT_ZERO_DISRUPTIONS');
 assert.equal(a.currentlyDistinctScheduleVersionsReviewed,0);
 assert.equal(a.reviewerOutcomeLabels,0);
});
test('invalid raw body, reversed provider inventory and invented source rights fail closed',()=>{
 const f=fixtures();
 assert.throws(()=>verifyNoaaOriginalBodies(f.manifest,{taf:Buffer.from('{}'),metar:f.bodies.metar}),/SHA/);
 const bad=fixtures();bad.manifest.products[0].rows[0].stationIcao='KBOS';
 assert.throws(()=>verifyNoaaOriginalBodies(bad.manifest,bad.bodies),/identity/);
 const forged=fixtures();forged.manifest.products[0].rows[0].sourceRightsCommercialVerified=true;
 assert.throws(()=>verifyNoaaOriginalBodies(forged.manifest,forged.bodies),/identity/);
});
test('manifest clock rows cannot be silently replaced while original provider JSON bytes remain fixed',()=>{
 const forged=fixtures();
 forged.manifest.products[0].rows[0].sourceIssuedUtc='2026-12-19T22:00:00.000Z';
 assert.throws(()=>verifyNoaaOriginalBodies(forged.manifest,forged.bodies),/issue\/observation clock/);
 const fake=fixtures();
 fake.manifest.products[1].rows[0].observedAtUtc='2026-12-19T23:00:00.000Z';
 assert.throws(()=>verifyNoaaOriginalBodies(fake.manifest,fake.bodies),/issue\/observation clock/);
 const validFlag=fixtures();
 validFlag.manifest.products[0].rows[0].clockCandidate=false;
 assert.throws(()=>verifyNoaaOriginalBodies(validFlag.manifest,validFlag.bodies),/issue\/observation clock/);
});

test('false qualified manual journal and private fields never enter source review',()=>{
 const f=fixtures(),a=manual();
 assert.throws(()=>auditNoaaManualJournal([{...a,sourceReceiptProven:true}],f.manifest,f.bodies,now),/journal/);
 assert.throws(()=>auditNoaaManualJournal([{...a,flight:{...a.flight,passengerName:'PRIVATE'}}],f.manifest,f.bodies,now),/journal/);
});
test('already departed schedule is excluded from current time-window counts',()=>{
 const f=fixtures();
 const ago=manual('2026-12-19T23:00:00Z','MANUAL_OPERATOR_ENTRY','2026-12-19T23:30:00Z');
 const a=auditNoaaManualJournal([ago],f.manifest,f.bodies,now);
 assert.equal(a.expiredOrFutureCaptureSkipped,1);
 assert.equal(a.currentlyDistinctScheduleVersionsReviewed,0);
 assert.equal(a.customerReady,false);
});

test('a future capture cannot mask an earlier available observation of the same schedule',()=>{
 const f=fixtures(),earlier=manual(),later=manual('2026-12-20T00:01:00Z');
 for(const records of [[earlier,later],[later,earlier]]){
  const a=auditNoaaManualJournal(records,f.manifest,f.bodies,now);
  assert.equal(a.currentlyDistinctScheduleVersionsReviewed,1);
  assert.equal(a.currentWindowScheduleKeys.T_MINUS_6,1);
  assert.equal(a.futureCaptureRowsExcluded,1);
  assert.equal(a.expiredOrFutureCaptureSkipped,0);
  assert.equal(a.tafWholeProductTimeCandidates,1);
  assert.equal(a.customerReady,false);
 }
 const onlyFuture=auditNoaaManualJournal([later],f.manifest,f.bodies,now);
 assert.equal(onlyFuture.currentlyDistinctScheduleVersionsReviewed,0);
 assert.equal(onlyFuture.futureCaptureRowsExcluded,1);
 assert.equal(onlyFuture.expiredOrFutureCaptureSkipped,1);
});

test('an empty journal cannot bypass source receipt ordering or release flags',()=>{
 const f=fixtures();
 f.manifest.products[0].durableReadbackUtc='2026-12-19T23:59:59.200Z';
 assert.throws(()=>auditNoaaManualJournal([],f.manifest,f.bodies,now),/custody\/timestamps/);
 const g=fixtures();g.manifest.qualifiedTMinusPredictions=1;
 assert.throws(()=>auditNoaaManualJournal([],g.manifest,g.bodies,now),/Unknown\/forged/);
});
test('equivalent departure clock spellings use one NOAA journal review slot',()=>{
 const f=fixtures();
 const a=auditNoaaManualJournal([manual(),manual('2026-12-19T23:59:55Z',
  'MANUAL_OPERATOR_ENTRY','2026-12-20T06:00:00.000Z')],f.manifest,f.bodies,now);
 assert.equal(a.uniqueManualScheduleKeysHistorical,1);
 assert.equal(a.currentlyDistinctScheduleVersionsReviewed,1);
 assert.equal(a.tafWholeProductTimeCandidates,1);
});

test('bounded TAF decoding is bound to original HTTP body and existing temporal review',()=>{
 const f=fixtures(),raw=JSON.parse(f.bodies.taf.toString('utf8'));
 const start=Date.parse(raw[0].validTimeFrom)/1000,end=Date.parse(raw[0].validTimeTo)/1000;
 // Actual AWC segment clock representation is Unix seconds.
 raw[0].validTimeFrom=start;raw[0].validTimeTo=end;
 raw[0].fcsts=[{timeFrom:start,timeTo:end,fcstChange:null,wspd:12,visib:'6+'}];
 f.bodies.taf=Buffer.from(JSON.stringify(raw));
 f.manifest.products[0].originalBytes=f.bodies.taf.length;
 f.manifest.products[0].originalBodySha256=sha(f.bodies.taf);
 f.manifest.products[0].rows[0].originalRowSha256=rowSha(raw[0]);
 const r=reviewVerifiedTafSegment(manual(),f.manifest,f.bodies,now);
 assert.equal(r.status,'BOUNDED_PREVAILING_SEGMENT_RESEARCH_ONLY');
 assert.equal(r.values.windSpeedKts,12);assert.equal(r.qualifiedModelFeatureCount,0);
 assert.throws(()=>reviewVerifiedTafSegment(manual(),f.manifest,{...f.bodies,taf:Buffer.from('[]')},now),/SHA/);
 f.manifest.products[0].durableReadbackUtc='2026-12-20T00:00:01Z';
 assert.equal(reviewVerifiedTafSegment(manual(),f.manifest,f.bodies,now).values,null);
});

test('private two-hour manual NOAA review does not turn stale METAR into a forecast',()=>{
 const f=fixtures();
 const record=manual('2026-12-20T03:59:50Z','MANUAL_OPERATOR_ENTRY','2026-12-20T06:00:00Z');
 const r=auditNoaaManualJournal([record],f.manifest,f.bodies,new Date('2026-12-20T04:00:00Z'));
 assert.equal(r.currentWindowScheduleKeys.T_MINUS_2,1);
 assert.equal(r.currentWindowScheduleKeys.T_MINUS_6,0);
 assert.equal(r.tafWholeProductTimeCandidates,1);
 assert.equal(r.metarObservedTimeCandidates,0);
 assert.equal(r.qualifiedDynamicModelFeatures,0);
 assert.equal(r.modelScoringPerformed,false);
});

test('original operator T-6 entry does not borrow NOAA bytes first durable seconds later',()=>{
 const f=fixtures();
 const entered=manual('2026-12-19T23:59:50Z');
 const audited=auditNoaaManualJournal([entered],f.manifest,f.bodies,now);
 // NOAA was written at 23:59:59.700Z: it is available at 00:00 NOW,
 // but it was NOT available at the original 23:59:50 operator capture.
 assert.equal(audited.currentWindowScheduleKeys.T_MINUS_6,1);
 assert.equal(audited.tafWholeProductTimeCandidates,1);
 assert.equal(audited.metarObservedTimeCandidates,1);
 const original=audited.originalCaptureHorizonEvidence;
 assert.equal(original.distinctScheduleVersionHorizonCaptures,1);
 assert.equal(original.byHorizon.T_MINUS_6.supportedStationCaptures,1);
 assert.equal(original.byHorizon.T_MINUS_6.tafWholeProductCandidatesAtActualCapture,0);
 assert.equal(original.byHorizon.T_MINUS_6.metarObservationCandidatesAtActualCapture,0);
 assert.equal(original.modelInferencePerformed,false);
 assert.equal(original.customerReady,false);
});

test('one real operator schedule keeps independent T-6 and T-2 snapshots and earliest same-horizon source state',()=>{
 const f=fixtures();
 const t6=manual('2026-12-19T23:59:50Z');
 const t6afterSource=manual('2026-12-20T00:00:00Z');
 const t2=manual('2026-12-20T03:59:50Z');
 const decision=new Date('2026-12-20T04:00:00Z');
 const review=auditNoaaManualJournal(
  [t2,t6afterSource,t6,t6afterSource],f.manifest,f.bodies,decision);
 assert.equal(review.currentlyDistinctScheduleVersionsReviewed,1);
 assert.equal(review.currentWindowScheduleKeys.T_MINUS_2,1);
 const evidence=review.originalCaptureHorizonEvidence;
 assert.equal(evidence.distinctScheduleVersionHorizonCaptures,2);
 assert.equal(evidence.byHorizon.T_MINUS_6.distinctScheduleVersionHorizonCaptures,1);
 assert.equal(evidence.byHorizon.T_MINUS_2.distinctScheduleVersionHorizonCaptures,1);
 assert.equal(evidence.byHorizon.T_MINUS_6.tafWholeProductCandidatesAtActualCapture,0);
 assert.equal(evidence.byHorizon.T_MINUS_2.tafWholeProductCandidatesAtActualCapture,1);
 assert.equal(evidence.byHorizon.T_MINUS_2.metarObservationCandidatesAtActualCapture,0);
 assert.equal(evidence.originalAirlineIssuedScheduleAuthenticated,false);
});

test('historical capture count remains distinct from current departed flights; future and overlapping horizons excluded',()=>{
 const f=fixtures();
 const t2=manual('2026-12-20T03:59:50Z');
 const future=manual('2026-12-20T12:00:00Z',
  'MANUAL_OPERATOR_ENTRY','2026-12-20T18:00:00Z');
 // At exactly T-105m a single entry overlaps T-90 and T-120 windows.
 const overlap=manual('2026-12-20T04:15:00Z');
 const audit=auditNoaaManualJournal([t2,future,overlap],f.manifest,f.bodies,
  new Date('2026-12-20T11:00:00Z'));
 assert.equal(audit.currentlyDistinctScheduleVersionsReviewed,0);
 const original=audit.originalCaptureHorizonEvidence;
 assert.equal(original.distinctScheduleVersionHorizonCaptures,1);
 assert.equal(original.byHorizon.T_MINUS_2.tafWholeProductCandidatesAtActualCapture,1);
 assert.equal(original.futureDatedManualEntriesExcluded,1);
 assert.equal(original.captureHorizonOverlapsExcluded,1);
 assert.equal(original.actualFlightRiskForecasts,0);
 assert.equal(original.customerReady,false);
});

test('the original provider body, not a declared manifest string, controls per-row SHA and source selection',()=>{
 const f=fixtures();
 assert.equal(verifyNoaaOriginalBodies(f.manifest,f.bodies).sourceRows,2);
 const forged=fixtures();
 forged.manifest.products[0].rows[0].originalRowSha256='f'.repeat(64);
 assert.throws(()=>verifyNoaaOriginalBodies(forged.manifest,forged.bodies),/Original row SHA mismatch/);
 assert.throws(()=>reviewVerifiedTafSegment(manual(),forged.manifest,forged.bodies,now),
  /Original row SHA mismatch/);
 const more=fixtures();
 more.manifest.products[1].rows[0].originalRowSha256='0'.repeat(64);
 assert.throws(()=>auditNoaaManualJournal([],more.manifest,more.bodies,now),
  /Original row SHA mismatch/);
});

test('changed original weather body and updated body checksum cannot bypass row fingerprint proof',()=>{
 const altered=fixtures();
 const data=JSON.parse(altered.bodies.taf.toString('utf8'));
 data[0].rawTAF='ALTERED WEATHER STRING WITH SAME ISSUE CLOCK';
 altered.bodies.taf=Buffer.from(JSON.stringify(data));
 altered.manifest.products[0].originalBodySha256=sha(altered.bodies.taf);
 altered.manifest.products[0].originalBytes=altered.bodies.taf.length;
 assert.throws(()=>verifyNoaaOriginalBodies(altered.manifest,altered.bodies),
  /Original row SHA mismatch/);
});

test('operator default weather audit reports missing evidence, never a false pass',()=>{
 const missing=()=>{throw Object.assign(Error('missing'),{code:'ENOENT'})};
 const x=resolveLocalWeatherAudit([],{stat:missing});
 assert.equal(x.status,'NO_LOCAL_NOAA_EVIDENCE');
 assert.equal(x.customerReady,false);
 assert.equal(x.qualifiedTMinusPredictions,0);
 assert.deepEqual(resolveLocalWeatherAudit(['a.json','raw'],{stat:missing}).paths,['a.json','raw']);
 assert.throws(()=>resolveLocalWeatherAudit(['a.json']),/Usage/);
});
test('default weather audit refuses orphan originals and inaccessible manifests',()=>{
 const absent=()=>{throw Object.assign(Error('missing'),{code:'ENOENT'})};
 assert.throws(()=>resolveLocalWeatherAudit([],{stat:p=>p.endsWith('.json')?absent():{}}),/manifest missing/);
 assert.throws(()=>resolveLocalWeatherAudit([],{stat:()=>{throw Object.assign(Error('denied'),{code:'EACCES'})}}),/denied/);
 assert.deepEqual(resolveLocalWeatherAudit([],{stat:()=>({})}).paths,
  ['pilot-artifacts/noaa/prospective-originals.json','pilot-artifacts/noaa/originals']);
});

test('expanded exact six-hub-plus-BOS receipt scope never retroactively broadens v1',()=>{
 const f=fixtures();
 for(const p of f.manifest.products){
  const raw=JSON.parse(f.bodies[p.product].toString('utf8'))[0];raw.icaoId='KORD';
  f.bodies[p.product]=Buffer.from(JSON.stringify([raw]));
  p.originalBytes=f.bodies[p.product].length;p.originalBodySha256=sha(f.bodies[p.product]);
  p.rows[0].stationIcao='KORD';p.rows[0].originalRowSha256=rowSha(raw);
 }
 assert.throws(()=>verifyNoaaOriginalBodies(f.manifest,f.bodies),/identity/);
 f.manifest.schema='travnr-pilot-noaa-research-originals-v2';
 f.manifest.requestedStations=['KSTL','KBOS','KORD','KATL','KDEN','KDFW','KLAX'];
 assert.equal(verifyNoaaOriginalBodies(f.manifest,f.bodies).sourceRows,2);
 const record=prospectiveObservation({schema:'travnr-pilot-schedule-capture-v1',sourceKind:'MANUAL_OPERATOR_ENTRY',
  flight:{operatingCarrier:'AA',flightNumber:'1234',origin:'ORD',dest:'BOS',
    scheduledDepartureUtc:'2026-12-20T06:00:00Z'}},new Date('2026-12-19T23:59:50Z'));
 const a=auditNoaaManualJournal([record],f.manifest,f.bodies,now);
 assert.equal(a.tafWholeProductTimeCandidates,1);assert.equal(a.metarObservedTimeCandidates,1);
 assert.equal(a.qualifiedDynamicModelFeatures,0);assert.equal(a.customerReady,false);
 f.manifest.requestedStations.push('KJFK');
 assert.throws(()=>verifyNoaaOriginalBodies(f.manifest,f.bodies),/station scope/);
});


test('original verified body with newer unqualified issuance does not revive older TAF',()=>{
 const f=fixtures(),p=f.manifest.products[0],raw=JSON.parse(f.bodies.taf.toString('utf8'));
 raw.push({...raw[0],issueTime:'2026-12-19T23:59:59.200Z',rawTAF:'TEST LATER ORIGINAL'});
 p.rows.push({...p.rows[0],sourceIssuedUtc:'2026-12-19T23:59:59.200Z',clockCandidate:false,
  clockAssessment:'TAF_UNQUALIFIED_CLOCK_OR_STATION',originalRowSha256:rowSha(raw[1])});
 f.bodies.taf=Buffer.from(JSON.stringify(raw));
 p.originalBytes=f.bodies.taf.length;p.originalBodySha256=sha(f.bodies.taf);
 assert.equal(verifyNoaaOriginalBodies(f.manifest,f.bodies).sourceRows,3);
 const r=auditNoaaManualJournal([manual()],f.manifest,f.bodies,now);
 assert.equal(r.tafWholeProductTimeCandidates,0);assert.equal(r.metarObservedTimeCandidates,1);
 assert.equal(r.qualifiedDynamicModelFeatures,0);assert.equal(r.customerReady,false);
 assert.equal(reviewVerifiedTafSegment(manual(),f.manifest,f.bodies,now).values,null);
});

test('future-only manual journal cannot inflate historical schedule key denominator',()=>{
 const f=fixtures(),future=manual('2026-12-20T00:01:00Z','MANUAL_OPERATOR_ENTRY',
                                  '2026-12-20T06:15:00Z');
 const past=manual('2026-12-19T23:59:50Z');
 const result=auditNoaaManualJournal([past,future],f.manifest,f.bodies,now);
 assert.equal(result.allJournalLines,2);
 assert.equal(result.uniqueManualScheduleKeysHistorical,1);
 assert.equal(result.futureCaptureRowsExcluded,1);
 assert.equal(result.historicalManualScheduleCountExcludesFutureCaptures,true);
 assert.equal(result.currentlyDistinctScheduleVersionsReviewed,1);
 const only=auditNoaaManualJournal([future],f.manifest,f.bodies,now);
 assert.equal(only.uniqueManualScheduleKeysHistorical,0);
 assert.equal(only.currentlyDistinctScheduleVersionsReviewed,0);
 assert.equal(only.customerReady,false);
});
