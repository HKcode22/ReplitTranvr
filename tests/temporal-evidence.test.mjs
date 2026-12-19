import test from 'node:test';
import assert from 'node:assert/strict';
import {qualifyPreIssueEvidence as check} from '../server/ml/temporal-evidence.mjs';
const sha='a'.repeat(64);
const ctx={issueUtc:'2026-12-17T12:00:00Z',operatingLegId:'AA:123:2026-12-17:STL:BOS',
 airportIcao:'KSTL',scheduledDepartureUtc:'2026-12-17T18:00:00Z',aircraftIcao24:'abc123'};
const clock={sourceIssuedUtc:'2026-12-17T10:00:00Z',receivedUtc:'2026-12-17T10:01:00Z',
 durableAvailableUtc:'2026-12-17T10:02:00Z',sourceReceiptSha256:sha};
test('source receipt must precede issue; late or reversed clocks reject',()=>{
 const e={...clock,kind:'operating_flight_status',operatingLegId:ctx.operatingLegId};
 assert.equal(check(e,ctx).eligible,true);
 assert.equal(check({...e,durableAvailableUtc:'2026-12-17T12:00:01Z'},ctx).eligible,false);
 assert.equal(check({...e,receivedUtc:'2026-12-17T09:00:00Z'},ctx).eligible,false);
 assert.equal(check({...e,sourceReceiptSha256:null},ctx).reason,'SOURCE_RECEIPT_NOT_PROVEN');
});
test('codeshare or similarly numbered service cannot replace operated identity',()=>{
 const e={...clock,kind:'operating_flight_status',operatingLegId:'MARKETING:123:2026-12-17:STL:BOS'};
 assert.equal(check(e,ctx).reason,'OPERATING_LEG_IDENTITY_MISMATCH');
});
test('issued TAF must be valid for exact selected departure and correct ICAO station',()=>{
 const e={...clock,kind:'taf',airportIcao:'KSTL',
 validFromUtc:'2026-12-17T15:00:00Z',validUntilUtc:'2026-12-17T22:00:00Z'};
 assert.equal(check(e,ctx).eligible,true);
 assert.equal(check({...e,airportIcao:'KBOS'},ctx).reason,'FORECAST_STATION_IDENTITY_MISMATCH');
 assert.equal(check({...e,validUntilUtc:'2026-12-17T17:59:59Z'},ctx).reason,'FORECAST_NOT_VALID_AT_DEPARTURE');
});
test('tail-chain needs explicit same aircraft, different verified previous leg and preissue arrival',()=>{
 const e={...clock,sourceIssuedUtc:'2026-12-17T11:59:10Z',
 receivedUtc:'2026-12-17T11:59:20Z',durableAvailableUtc:'2026-12-17T11:59:25Z',kind:'tail_previous_leg',priorOperatingLegId:'AA:122:2026-12-17:DFW:STL',
 aircraftIcao24:'abc123',linkVerified:true,linkEvidenceSha256:sha,
 priorLegArrivalKnownUtc:'2026-12-17T11:59:00Z'};
 assert.equal(check(e,ctx).eligible,true);
 assert.equal(check({...e,aircraftIcao24:'other'},ctx).reason,'TAIL_CHAIN_LINK_NOT_VERIFIED');
 assert.equal(check({...e,linkVerified:false},ctx).reason,'TAIL_CHAIN_LINK_NOT_VERIFIED');
 assert.equal(check({...e,sourceIssuedUtc:'2026-12-17T11:58:00Z'},ctx).reason,
 'PRIOR_AIRCRAFT_ARRIVAL_NOT_KNOWN_AS_OF_ISSUE');
 assert.equal(check({...e,priorLegArrivalKnownUtc:'2026-12-17T12:01:00Z'},ctx).reason,
 'PRIOR_AIRCRAFT_ARRIVAL_NOT_KNOWN_AS_OF_ISSUE');
});

test('normalized nonexistent UTC dates and sub-millisecond clocks never qualify as as-of receipts',()=>{
 const e={...clock,kind:'operating_flight_status',operatingLegId:ctx.operatingLegId};
 for(const value of ['2026-02-30T10:00:00Z','2026-12-17T24:00:00Z',
   '2026-12-17T10:00:00.0001Z','2026-12-17T10:00:00+00:00']){
  assert.equal(check(e,{...ctx,issueUtc:value}).reason,'ISSUE_UTC_MISSING_OR_INVALID');
  assert.equal(check({...e,sourceIssuedUtc:value},ctx).reason,'SOURCE_CLOCKS_NOT_PROVEN');
 }
 const taf={...clock,kind:'taf',airportIcao:'KSTL',
  validFromUtc:'2026-12-17T15:00:00Z',validUntilUtc:'2026-12-17T22:00:00Z'};
 assert.equal(check({...taf,validFromUtc:'2026-02-30T15:00:00Z'},ctx).reason,
  'FORECAST_NOT_VALID_AT_DEPARTURE');
 assert.equal(check({...e,sourceIssuedUtc:'2026-12-17T10:00:00.123Z',
  receivedUtc:'2026-12-17T10:00:01.123Z',
  durableAvailableUtc:'2026-12-17T10:00:02.123Z'},ctx).eligible,true);
});
