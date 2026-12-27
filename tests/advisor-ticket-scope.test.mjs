import test from 'node:test';
import assert from 'node:assert/strict';
import {advisorScheduleBinding,advisorReviewContext,advisorTicketScope} from '../server/booking/advisor-schedule-binding.mjs';
const trip={id:'a'.repeat(24),flights:[{carrier:'AA',flightNumber:'100',date:'2026-12-28',origin:'STL',dest:'ORD',departureLocal:'07:00',arrivalLocal:'08:00'},
 {carrier:'AA',flightNumber:'200',date:'2026-12-28',origin:'ORD',dest:'LAX',departureLocal:'10:00',arrivalLocal:'12:00'}]};
const alert={id:'fictional',tripId:trip.id,flightIndex:0,scoredAt:100,rulesCheck:{tripId:trip.id,scheduleBinding:advisorScheduleBinding(trip,0),check:{affectedFlight:0}}};
test('exact itinerary scope exposes allowlisted schedule only and never assumes same ticket',()=>{
 const ctx=advisorReviewContext(alert,trip);assert.equal(ctx.ticketMembershipVerified,false);
 assert.deepEqual(ctx.segments.map(s=>s.index),[0,1]);assert.deepEqual(advisorTicketScope(ctx),[0]);
 assert.deepEqual(advisorTicketScope(ctx,[1,0]),[0,1]);
 for(const x of [[],[1],[0,0],[0,2],[0,'1'],null])assert.equal(advisorTicketScope(ctx,x),null);
 assert.equal(advisorReviewContext(alert,{...trip,flights:[...trip.flights].reverse()}),null);
 assert.ok(!JSON.stringify(ctx).includes(trip.id));assert.equal(ctx.bookingActionAuthorized,false);
});
