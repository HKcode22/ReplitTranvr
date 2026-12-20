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
