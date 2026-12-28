import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,chmodSync,writeFileSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {resolveAdvisorTrip} from '../server/booking/advisor-trip-lookup.mjs';
import {loadWatchlist} from '../server/live/feed.mjs';
import {writeMailboxTrips,readMailboxTrips} from '../server/booking/mailbox/intake.mjs';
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

test('private mailbox read refuses duplicates, malformed scalar values, invalid date and unsafe bytes',()=>{
 const root=mkdtempSync(join(tmpdir(),'pilot-mailbox-privacy-'));
 try{
  const file=join(root,'source.json'),link=join(root,'alias.json');
  const persist=trips=>writeFileSync(file,JSON.stringify({schema:'travnr-mailbox-trips-v1',trips}),{mode:0o600});
  writeMailboxTrips(file,[trip]);
  symlinkSync(file,link);assert.throws(()=>readMailboxTrips(link),/symlink/);
  persist([trip,trip]);assert.throws(()=>readMailboxTrips(file),/Duplicate/);
  assert.throws(()=>writeMailboxTrips(file,[trip,trip]),/Duplicate/);
  for(const change of [{flightNumber:123},{flightNumber:'0'},{date:'2026-02-30'}]){
   persist([{...trip,flights:[{...trip.flights[0],...change}]}]);
   assert.throws(()=>readMailboxTrips(file),/Malformed/);
  }
  writeFileSync(file,Buffer.from([0xff]),{mode:0o600});
  assert.throws(()=>readMailboxTrips(file),/UTF-8/);
  writeFileSync(file,Buffer.alloc(4*1024*1024+1,32),{mode:0o600});
  assert.throws(()=>readMailboxTrips(file),/bounded/);
 }finally{rmSync(root,{recursive:true,force:true})}
});

test('live watchlist and advisor share strict mailbox validation; ambiguous trip identities refuse',async()=>{
 const root=mkdtempSync(join(tmpdir(),'pilot-watchlist-privacy-'));
 try{
  const file=join(root,'watch.json'),alias=join(root,'alias.json');
  const load=(readTrips=null,watchlistFile=file)=>loadWatchlist({readTrips,watchlistFile});
  writeMailboxTrips(file,[trip]);
  const watch=await load();assert.equal(watch.length,1);assert.equal(watch[0].f.status,'UNVERIFIED');
  await assert.rejects(()=>load(()=>[trip]),/Duplicate watchlist trip identity/);
  chmodSync(file,0o644);await assert.rejects(()=>load(),/non-private/);chmodSync(file,0o600);
  symlinkSync(file,alias);await assert.rejects(()=>load(null,alias),/Unsafe/);
  const persist=trips=>writeFileSync(file,JSON.stringify({schema:'travnr-mailbox-trips-v1',trips}),{mode:0o600});
  persist([trip,trip]);await assert.rejects(()=>load(),/Duplicate/);
  persist([{...trip,flights:[{...trip.flights[0],status:'CONFIRMED'}]}]);await assert.rejects(()=>load(),/Malformed/);
  writeFileSync(file,Buffer.from([0xff]),{mode:0o600});await assert.rejects(()=>load(),/UTF-8/);
  assert.deepEqual(await load(null,join(root,'absent.json')),[]);
 }finally{rmSync(root,{recursive:true,force:true})}
});
test('legacy private watchlist keeps only valid anonymous schedule fields, not asserted source provenance',async()=>{
 const root=mkdtempSync(join(tmpdir(),'pilot-legacy-watchlist-'));
 try{
  const file=join(root,'legacy.json');
  const f={carrier:'WN',flightNumber:'1234',date:'2026-12-22',origin:'STL',dest:'DEN',departureLocal:'12:00',arrivalLocal:'13:25'};
  const persist=flight=>writeFileSync(file,JSON.stringify({trips:[{id:trip.id,flights:[flight]}]}),{mode:0o600});
  const load=()=>loadWatchlist({readTrips:null,watchlistFile:file});
  persist(f);assert.deepEqual((await load())[0].f,f);
  for(const patch of [{date:'2026-02-30'},{flightNumber:'0'},{status:'VERIFIED'},{source:'booking-mailbox'},{passenger:'not-retained'}]){
   persist({...f,...patch});await assert.rejects(load,/Malformed|Invalid/);
  }
 }finally{rmSync(root,{recursive:true,force:true})}
});

test('advisor refuses conflicting or duplicate opaque trip identities before using any arbitrary itinerary',()=>{
 const changed={...trip,flights:[{...trip.flights[0],departureLocal:'13:20'}]};
 let reads=0;
 const lookup=operatorTrips=>resolveAdvisorTrip(trip.id,{operatorTrips,mailboxPath:'/synthetic',readMailbox:()=>{reads++;return [trip];}});
 for(const pair of [[trip,changed],[changed,trip],[trip,trip]])assert.throws(()=>lookup(pair),/Ambiguous private advisor trip identity/);
 assert.equal(reads,0);
 assert.throws(()=>resolveAdvisorTrip(trip.id,{operatorTrips:[],mailboxPath:'/synthetic',readMailbox:()=>[trip,changed]}),/Ambiguous private advisor trip identity/);
 assert.equal(lookup([changed]),changed);assert.equal(reads,0);
 assert.equal(lookup([]).flights[0].departureLocal,'12:20');assert.equal(reads,1);
});
