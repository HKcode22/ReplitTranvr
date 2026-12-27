import test from 'node:test';
import assert from 'node:assert/strict';
import {prospectiveObservation} from '../server/ml/prospective-observation.mjs';
import {reviewNoaaForSchedule} from '../server/ml/noaa-shadow-join.mjs';
const H='a'.repeat(64);
const now=new Date('2026-12-20T00:00:00.000Z');
const input=(origin='STL')=>prospectiveObservation({
 schema:'travnr-pilot-schedule-capture-v1',sourceKind:'MANUAL_OPERATOR_ENTRY',
 flight:{operatingCarrier:'AA',flightNumber:'1234',origin,dest:origin==='BOS'?'STL':'BOS',
 scheduledDepartureUtc:'2026-12-20T06:00:00.000Z'}
},new Date('2026-12-19T23:59:50.000Z'));
const source=()=>({schema:'travnr-pilot-noaa-research-originals-v1',
 status:'PROSPECTIVE_PUBLIC_SOURCE_CUSTODY_ONLY_NO_MODEL',
 provider:'NOAA_AWC_EXISTING_PUBLIC_SOURCE',
 sourceIssueClocksAuthenticatedIndependently:false,
 operatingFlightAssociationVerified:false,qualifiedTMinusPredictions:0,
 flightRecordsBound:0,promotionAllowed:false,customerReady:false,
 products:[
 {product:'taf',status:'ORIGINAL_FETCHED_RESEARCH_ONLY',originalFile:'taf.json',
  originalBytesVerifiedAfterFsync:true,originalBodySha256:H,originalBytes:120,
  fetchedStartedUtc:'2026-12-19T23:59:59.100Z',
  fetchedFinishedUtc:'2026-12-19T23:59:59.300Z',
  durableReadbackUtc:'2026-12-19T23:59:59.700Z',
  rows:[{stationIcao:'KSTL',clockCandidate:true,originalRowSha256:H,
   sourceIssuedUtc:'2026-12-19T23:00:00.000Z',
   validFromUtc:'2026-12-19T23:30:00.000Z',
   validUntilUtc:'2026-12-20T11:30:00.000Z',
   asOfFlightEligible:false,airlineScheduleAuthenticated:false,
   externalPayloadAuthenticationVerified:false,sourceRightsCommercialVerified:false}]},
 {product:'metar',status:'ORIGINAL_FETCHED_RESEARCH_ONLY',originalFile:'metar.json',
  originalBytesVerifiedAfterFsync:true,originalBodySha256:H,originalBytes:120,
  fetchedStartedUtc:'2026-12-19T23:59:59.100Z',
  fetchedFinishedUtc:'2026-12-19T23:59:59.300Z',
  durableReadbackUtc:'2026-12-19T23:59:59.700Z',
  rows:[{stationIcao:'KSTL',clockCandidate:true,originalRowSha256:H,
   sourceIssuedUtc:null,observedAtUtc:'2026-12-19T22:30:00.000Z',
   upstreamReceiptUtc:'2026-12-19T22:31:00.000Z',
   asOfFlightEligible:false,airlineScheduleAuthenticated:false,
   externalPayloadAuthenticationVerified:false,sourceRightsCommercialVerified:false}]}
 ]});
test('real-time source report + manually entered schedule yields candidates but NEVER ML weather features',()=>{
 const r=reviewNoaaForSchedule(input(),source(),now);
 assert.equal(r.status,'RESEARCH_SOURCE_TIME_CANDIDATES_NOT_MODEL_FEATURES');
 assert.deepEqual(r.horizonWindowCandidates,['T_MINUS_6']);
 assert.equal(r.tafWholeProductValidityCandidates,1);
 assert.equal(r.metarFreshObservationTimeCandidates,1);
 assert.equal(r.originalSourceRowsInventoried,2);
 for(const name of ['weatherDecodedFeatureCount','qualifiedModelFeatureCount'])
  assert.equal(r[name],0);
 assert.equal(r.sourceRightsCommercialVerified,false);
 assert.equal(r.genuineFlightTMinusQualified,false);
 assert.equal(r.modelInferencePerformed,false);
 assert.equal(r.customerReady,false);
});
test('latest source durable AFTER decision does not become a historical T-minus receipt',()=>{
 const src=source();src.products[0].durableReadbackUtc='2026-12-20T00:00:01.000Z';
 const r=reviewNoaaForSchedule(input(),src,now);
 assert.equal(r.tafWholeProductValidityCandidates,0);
 assert.equal(r.metarFreshObservationTimeCandidates,1);
});
test('source issuance after requested prediction time, station mismatch and forecast expiry reject',()=>{
 const later=source();later.products[0].rows[0].sourceIssuedUtc='2026-12-20T00:01:00.000Z';
 assert.equal(reviewNoaaForSchedule(input(),later,now).tafWholeProductValidityCandidates,0);
 const expired=source();expired.products[0].rows[0].validUntilUtc='2026-12-20T05:00:00.000Z';
 assert.equal(reviewNoaaForSchedule(input(),expired,now).tafWholeProductValidityCandidates,0);
 assert.equal(reviewNoaaForSchedule(input('BOS'),source(),now).tafWholeProductValidityCandidates,0);
});
test('unknown station and independently unavailable NOAA products abstain rather than invent forecasts',()=>{
 const src=source();
 for(const p of src.products){
  p.status='SOURCE_UNAVAILABLE';p.rows=[];p.originalFile=null;
  p.originalBytesVerifiedAfterFsync=false;
 }
 const r=reviewNoaaForSchedule(input('ORD'),src,now);
 assert.equal(r.status,'ABSTAIN_UNSUPPORTED_STATION_RESEARCH_ONLY');
 assert.deepEqual(r.unavailableProducts,['metar','taf']);
 assert.equal(r.customerReady,false);
});
test('forged receipt rights, PII, missing originals or backwards clocks fail closed',()=>{
 const a=source();a.products[0].rows[0].sourceRightsCommercialVerified=true;
 assert.throws(()=>reviewNoaaForSchedule(input(),a,now),/Row provenance/);
 const b=source();b.products[0].originalBodySha256='nope';
 assert.throws(()=>reviewNoaaForSchedule(input(),b,now),/Original product custody/);
 const c=source();c.products[0].durableReadbackUtc='2026-12-19T22:00:00Z';
 assert.throws(()=>reviewNoaaForSchedule(input(),c,now),/Original product custody/);
 const d=source();d.customerReady=true;
 assert.throws(()=>reviewNoaaForSchedule(input(),d,now),/Unknown\/forged/);
 const e=input();e.flight.passengerName='REDACTED';
 assert.throws(()=>reviewNoaaForSchedule(e,source(),now),/unsupported fields/);
 assert.throws(()=>reviewNoaaForSchedule(input(),source(),new Date('2026-12-19T23:00:00Z')),/Decision clock/);
});

test('duplicate original row counts once; conflicting latest rows abstain',()=>{
 const a=source();a.products[0].rows.push({...a.products[0].rows[0]});
 const dup=reviewNoaaForSchedule(input(),a,now);
 assert.equal(dup.tafWholeProductValidityCandidates,1);
 assert.equal(dup.originalSourceRowsInventoried,3);
 const b=source();b.products[0].rows.push({...b.products[0].rows[0],originalRowSha256:'b'.repeat(64)});
 const ambiguous=reviewNoaaForSchedule(input(),b,now);
 assert.equal(ambiguous.tafWholeProductValidityCandidates,0);
 assert.equal(ambiguous.latestStationRowSelection.taf,'AMBIGUOUS_LATEST_STATION_ROW');
 assert.equal(ambiguous.metarFreshObservationTimeCandidates,1);
});
test('newer forecast that no longer covers departure cannot fall back to older forecast',()=>{
 const a=source();a.products[0].rows.push({...a.products[0].rows[0],
  originalRowSha256:'b'.repeat(64),sourceIssuedUtc:'2026-12-19T23:30:00.000Z',
  validUntilUtc:'2026-12-20T05:30:00.000Z'});
 for(const rows of [a.products[0].rows,[...a.products[0].rows].reverse()]){
  a.products[0].rows=rows;
  const r=reviewNoaaForSchedule(input(),a,now);
  assert.equal(r.tafWholeProductValidityCandidates,0);
  assert.equal(r.metarFreshObservationTimeCandidates,1);
 }
});
test('latest observation with unqualified upstream clock cannot be replaced by older weather',()=>{
 const a=source();a.products[1].rows.push({...a.products[1].rows[0],
  originalRowSha256:'b'.repeat(64),observedAtUtc:'2026-12-19T23:30:00.000Z',
  upstreamReceiptUtc:null,clockCandidate:false});
 const r=reviewNoaaForSchedule(input(),a,now);
 assert.equal(r.metarFreshObservationTimeCandidates,0);
 assert.equal(r.latestStationRowSelection.metar,'LATEST_ROW_CLOCK_UNQUALIFIED');
 assert.equal(r.tafWholeProductValidityCandidates,1);
 assert.equal(r.customerReady,false);
});
test('unresolved source clock at selected station cannot establish latest product',()=>{
 const a=source();a.products[0].rows.push({...a.products[0].rows[0],
  originalRowSha256:'b'.repeat(64),sourceIssuedUtc:null,clockCandidate:false});
 const r=reviewNoaaForSchedule(input(),a,now);
 assert.equal(r.latestStationRowSelection.taf,'UNRESOLVED_STATION_ROW_CLOCK');
 assert.equal(r.tafWholeProductValidityCandidates,0);
});

test('T minus two hours checks existing NOAA receipt at actual decision time, not a claimed live prediction',()=>{
 const decision=new Date('2026-12-20T04:00:00.000Z');
 const obs=prospectiveObservation({schema:'travnr-pilot-schedule-capture-v1',
  sourceKind:'SYNTHETIC_EXAMPLE',flight:{operatingCarrier:'ZZ',flightNumber:'9999',
  origin:'STL',dest:'BOS',scheduledDepartureUtc:'2026-12-20T06:00:00.000Z'}},
  new Date('2026-12-20T03:59:50.000Z'));
 const r=reviewNoaaForSchedule(obs,source(),decision);
 assert.deepEqual(r.horizonWindowCandidates,['T_MINUS_2']);
 assert.equal(r.tafWholeProductValidityCandidates,1);
 assert.equal(r.metarFreshObservationTimeCandidates,0);
 assert.equal(r.qualifiedModelFeatureCount,0);
 assert.equal(r.genuineFlightTMinusQualified,false);
 assert.equal(r.customerReady,false);
});


test('newer in-body weather clock after fetch start holds without older-row backfill',()=>{
 const a=source();
 for(const p of a.products){
  const r=p.rows[0],clock=p.product==='taf'?'sourceIssuedUtc':'observedAtUtc';
  p.rows.push({...r,[clock]:'2026-12-19T23:59:59.200Z',clockCandidate:false,
   originalRowSha256:'b'.repeat(64)});
 }
 for(const reverse of [false,true]){
  if(reverse)for(const p of a.products)p.rows.reverse();
  const r=reviewNoaaForSchedule(input(),a,now);
  assert.equal(r.tafWholeProductValidityCandidates,0);
  assert.equal(r.metarFreshObservationTimeCandidates,0);
  assert.equal(r.latestStationRowSelection.taf,'NEWER_ROW_AFTER_FETCH_START_HOLD');
  assert.equal(r.latestStationRowSelection.metar,'NEWER_ROW_AFTER_FETCH_START_HOLD');
  assert.equal(r.customerReady,false);
 }
 const isolated=source();
 isolated.products[0].rows.push({...isolated.products[0].rows[0],stationIcao:'KBOS',
  sourceIssuedUtc:'2026-12-19T23:59:59.200Z',clockCandidate:false,originalRowSha256:'b'.repeat(64)});
 assert.equal(reviewNoaaForSchedule(input(),isolated,now).tafWholeProductValidityCandidates,1);
});
