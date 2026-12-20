import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {prospectiveObservation} from '../server/ml/prospective-observation.mjs';
import {auditNoaaManualJournal,verifyNoaaOriginalBodies} from '../scripts/review-noaa-shadow-journal.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const H='a'.repeat(64),now=new Date('2026-12-20T00:00:00Z');
const manual=(time='2026-12-19T23:59:50Z',kind='MANUAL_OPERATOR_ENTRY',departure='2026-12-20T06:00:00Z')=>
 prospectiveObservation({schema:'travnr-pilot-schedule-capture-v1',sourceKind:kind,
 flight:{operatingCarrier:'AA',flightNumber:'1234',origin:'STL',dest:'BOS',
  scheduledDepartureUtc:departure}},new Date(time));
function fixtures(){
 const taf=Buffer.from(JSON.stringify([{icaoId:'KSTL',rawTAF:'TEST ORIGINAL'}]));
 const metar=Buffer.from(JSON.stringify([{icaoId:'KSTL',obsTime:1797738840,rawOb:'TEST METAR'}]));
 const start='2026-12-19T23:59:59.100Z',end='2026-12-19T23:59:59.300Z',durable='2026-12-19T23:59:59.700Z';
 const product=(name,raw,row)=>({product:name,status:'ORIGINAL_FETCHED_RESEARCH_ONLY',
  originalFile:name+'.json',originalBodySha256:sha(raw),originalBytes:raw.length,
  originalBytesVerifiedAfterFsync:true,fetchedStartedUtc:start,fetchedFinishedUtc:end,
  durableReadbackUtc:durable,rows:[{stationIcao:'KSTL',originalRowSha256:H,
    clockCandidate:true,asOfFlightEligible:false,airlineScheduleAuthenticated:false,
    externalPayloadAuthenticationVerified:false,sourceRightsCommercialVerified:false,...row}]});
 const manifest={schema:'travnr-pilot-noaa-research-originals-v1',
  status:'PROSPECTIVE_PUBLIC_SOURCE_CUSTODY_ONLY_NO_MODEL',
  provider:'NOAA_AWC_EXISTING_PUBLIC_SOURCE',
  customerReady:false,promotionAllowed:false,flightRecordsBound:0,
  qualifiedTMinusPredictions:0,operatingFlightAssociationVerified:false,
  sourceIssueClocksAuthenticatedIndependently:false,products:[
   product('taf',taf,{sourceIssuedUtc:'2026-12-19T23:00:00Z',
    validFromUtc:'2026-12-19T23:30:00Z',validUntilUtc:'2026-12-20T11:00:00Z'}),
   product('metar',metar,{sourceIssuedUtc:null,
    observedAtUtc:'2026-12-19T22:30:00Z',
    upstreamReceiptUtc:'2026-12-19T22:31:00Z'})]};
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
