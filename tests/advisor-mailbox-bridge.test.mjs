import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,chmodSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {resolveAdvisorTrip} from '../server/booking/advisor-trip-lookup.mjs';
import {writeMailboxTrips} from '../server/booking/mailbox/intake.mjs';
const trip={
 id:'a'.repeat(24),importedUtc:'2026-12-20T19:00:00.000Z',
 flights:[{carrier:'DL',flightNumber:'123',date:'2026-12-23',origin:'STL',dest:'ATL',
  departureLocal:'12:20',arrivalLocal:'15:00',arrivalDateKnown:false,
  scheduleVersion:'EMAIL_AT_IMPORT_NOT_ORIGINAL_T_MINUS',status:'UNVERIFIED',source:'booking-mailbox'}]
};
test('real private 0600 mailbox file is optional for local advisor handoff, never an automatic connection',()=>{
 const root=mkdtempSync(join(tmpdir(),'pilot-advisor-synthetic-'));
 try{
  const file=join(root,'source.json');
  writeMailboxTrips(file,[trip]);
  assert.equal(resolveAdvisorTrip(trip.id,{operatorTrips:[]}),null);
  assert.equal(resolveAdvisorTrip(trip.id,{operatorTrips:[],mailboxPath:file}).flights[0].status,'UNVERIFIED');
  assert.equal(resolveAdvisorTrip(trip.id,{operatorTrips:[{id:trip.id,flights:[]}],mailboxPath:file}).flights.length,0);
  assert.equal(resolveAdvisorTrip('b'.repeat(24),{operatorTrips:[],mailboxPath:file}),null);
  assert.equal(resolveAdvisorTrip('ABC123',{operatorTrips:[],mailboxPath:file}),null);
  chmodSync(file,0o644);
  assert.throws(()=>resolveAdvisorTrip(trip.id,{operatorTrips:[],mailboxPath:file}),/non-private/);
  assert.equal(resolveAdvisorTrip(trip.id,{operatorTrips:[{id:trip.id,flights:[]}],mailboxPath:file}).flights.length,0);
 } finally{rmSync(root,{recursive:true,force:true});}
});
test('source must remain mailbox-unverified and no source should create or validate live records',()=>{
 assert.throws(()=>resolveAdvisorTrip(trip.id,{
  operatorTrips:[],mailboxPath:'/synthetic',readMailbox:()=>[{
   ...trip,flights:[{...trip.flights[0],status:'CONFIRMED'}]
  }]}),/Refuse unverified/);
 assert.throws(()=>resolveAdvisorTrip(trip.id,{
  operatorTrips:[],mailboxPath:'/synthetic',readMailbox:()=>[{
   ...trip,flights:[{...trip.flights[0],scheduleVersion:'REAL_VERIFIED_T2'}]
  }]}),/Refuse unverified/);
 assert.equal(resolveAdvisorTrip(trip.id,{operatorTrips:[],mailboxPath:'/synthetic',readMailbox:()=>[]}),null);
});
