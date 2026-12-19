import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parseBookingEmail} from '../server/booking/parse-email.mjs';
import {importEmail,readTrips} from '../server/booking/store.mjs';
const secret='s'.repeat(64),eml=readFileSync(new URL('../examples/itinerary-synthetic.eml',import.meta.url));
test('strict two-leg operator email emits only anonymous schedule fields',()=>{
 const a=parseBookingEmail(eml,{secret});
 assert.equal(a.flightCount,2);
 const s=JSON.stringify(a);
 for(const x of ['discarded@example.invalid','Demonstration Only','demo@example.invalid','DEMO-TEST','test-id@example.invalid'])assert.ok(!s.includes(x),x);
 assert.equal(a.status,'UNVERIFIED_SCHEDULE_ONLY');
 assert.equal(parseBookingEmail(eml,{secret}).id,a.id);
 assert.throws(()=>parseBookingEmail(eml,{secret:'short'}),/KEY/);
});
test('deduplicate private index without raw email, messages, PNR or email addresses',()=>{
 const root=mkdtempSync(join(tmpdir(),'booking-private-')),path=join(root,'private','bookings.json');
 try{
 const one=importEmail(eml,{secret,path}),two=importEmail(eml,{secret,path});
 assert.equal(one.duplicate,false);assert.equal(two.duplicate,true);
 assert.equal(readTrips(path).length,1);
 const s=JSON.stringify(readTrips(path));
 assert.ok(!s.includes('@'));assert.ok(!s.includes('Demo'));assert.ok(!s.includes('DEMO-TEST'));assert.ok(s.includes('STL'));
 }finally{rmSync(root,{recursive:true,force:true});}
});
test('unsupported and dangerous email formats fail closed',()=>{
 const raw=eml.toString();
 assert.throws(()=>parseBookingEmail(raw.replace('FLIGHT: AA 1234','FLIGHT: AA XXXX'),{secret}),/Unrecognized/);
 assert.throws(()=>parseBookingEmail(raw.replace('Content-Type: text/plain','Content-Type: text/html'),{secret}),/HTML/);
 assert.throws(()=>parseBookingEmail(raw+'a'.repeat(550000),{secret}),/512/);
});

test('bounded synthetic ViewTrip-style plain text extracts only verified-looking schedule shapes',()=>{
 const view=readFileSync(new URL('../examples/itinerary-viewtrip-synthetic.eml',import.meta.url));
 const result=parseBookingEmail(view,{secret});
 assert.equal(result.flightCount,1);assert.equal(result.format,'VIEWTRIP_TEXT_STYLE_UNVERIFIED');
 assert.deepEqual(result.flights.map(f=>[f.carrier,f.flightNumber,f.date,f.origin,f.dest,f.departureLocal,f.arrivalLocal]),
  [['AA','1234','2026-12-21','STL','BOS','06:15','10:12']]);
 const data=JSON.stringify(result);
 assert.ok(!data.includes('FAKE-PNR'));assert.ok(!data.includes('First Last'));assert.ok(!data.includes('@'));
 const wrong=view.toString().replace('10:12 AM — BOS','10:12 AM — ORD');
 assert.throws(()=>parseBookingEmail(wrong,{secret}),/airport mismatch/);
 const wrongDay=view.toString().replace('MON, DEC 21','TUE, DEC 21');
 assert.throws(()=>parseBookingEmail(wrongDay,{secret}),/weekday/);
});
