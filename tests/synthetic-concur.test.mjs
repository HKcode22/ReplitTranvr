import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectSyntheticTouchlessBooking as inspect} from '../server/integration/synthetic-concur.mjs';
const segment={carrier:'AA',flightNumber:'0123',date:'2027-01-04',origin:'ORD',dest:'DFW',departureLocal:'09:00',arrivalLocal:'11:30',
 originTimeZone:'America/Chicago',destTimeZone:'America/Chicago',arrivalDate:'2027-01-04',
 operatingCarrier:'YX',operatingFlightNumber:'4567',scheduleVersion:'SYNTHETIC-V1'};
const fixture=(over={})=>({schema:'TRAVNR_SYNTHETIC_CONCUR_STYLE_V1',fixtureId:'SYNTHETIC-001',
 bookingChannel:'UNATTENDED',revision:1,status:'confirmed',segments:[{...segment}],...over});
test('fictional unattended and unknown channel route to human review, never automate',()=>{
 for(const channel of ['UNATTENDED','UNKNOWN','ADVISOR_ASSISTED']){
  const r=inspect(fixture({bookingChannel:channel}));
  assert.equal(r.needsHumanReview,true);assert.equal(r.segmentCount,1);
  assert.equal(r.operatingSegments[0].carrier,'YX');assert.equal(r.operatingSegments[0].flightNumber,'4567');
  assert.equal(r.operatingSegments[0].departureUtc,'2027-01-04T15:00:00.000Z');
  assert.equal(r.actualConcurFormatVerified,false);assert.equal(r.partnerAuthorized,false);
  assert.equal(r.bookingActionAuthorized,false);assert.equal(r.notificationAllowed,false);
 }
});
test('fictional cancelled revision has no operating segment or action',()=>{
 const r=inspect(fixture({revision:2,status:'cancelled',segments:[]}));
 assert.equal(r.needsHumanReview,false);assert.equal(r.segmentCount,0);
 assert.equal(r.bookingActionAuthorized,false);
});
test('refuse private fields, arbitrary ids, unsupported formats, duplicates and malformed revisions',()=>{
 for(const f of [fixture({travelerName:'PRIVATE'}),fixture({fixtureId:'REAL-123'}),fixture({schema:'CONCUR_REAL'}),
  fixture({revision:0}),fixture({bookingChannel:'AUTO_BOOK'}),fixture({segments:[{...segment,recordLocator:'PRIVATE'}]}),
  fixture({segments:[{...segment},{...segment}]}),fixture({status:'cancelled'}),fixture({segments:[{...segment,arrivalLocal:'08:00'}]})])
  assert.throws(()=>inspect(f),/SYNTHETIC_TOUCHLESS_INTAKE_REFUSED/);
});
test('missing source timezone or arrival date remains unknown',()=>{
 const {originTimeZone,destTimeZone,arrivalDate,...s}=segment;
 const r=inspect(fixture({segments:[s]}));
 assert.equal(r.operatingSegments[0].departureUtc,null);assert.equal(r.operatingSegments[0].arrivalUtc,null);
 assert.equal(r.operatingSegments[0].arrivalDateKnown,false);assert.equal(r.needsHumanReview,true);
});
