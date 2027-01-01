import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync,writeFileSync,chmodSync,symlinkSync} from 'node:fs';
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
 assert.ok(!Object.hasOwn(a,'importedBodyHash'),'raw-message digest is unnecessary booking metadata');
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
test('zero-only flight identifiers fail closed across canonical email, ViewTrip and private index',()=>{
 const canonical=n=>'Content-Type: text/plain\r\n\r\nFLIGHT: AA '+n+' | 2026-12-28 | STL 10:00 -> BOS 14:00\r\n';
 for(const zero of ['0','00','000','0000'])
  assert.throws(()=>parseBookingEmail(canonical(zero),{secret}),/Invalid itinerary schedule/);
 const valid=parseBookingEmail(canonical('0042'),{secret});
 assert.equal(valid.flights[0].flightNumber,'0042');
 const view=readFileSync(new URL('../examples/itinerary-viewtrip-synthetic.eml',import.meta.url),'utf8');
 assert.throws(()=>parseBookingEmail(view.replace('American Airlines (AA) 1234*','American Airlines (AA) 0000*'),{secret}),/ViewTrip invalid flight number/);
 const dir=mkdtempSync(join(tmpdir(),'pilot-zero-flight-')),path=join(dir,'index.json');
 try{
  const unsafe={...valid,flights:valid.flights.map(f=>({...f,flightNumber:'0000'}))};
  writeFileSync(path,JSON.stringify({schema:'travnr-private-trip-index-v1',trips:[unsafe]}),{mode:0o600});
  assert.throws(()=>readTrips(path),/privacy-unsafe private flight metadata/);
 }finally{rmSync(dir,{recursive:true,force:true})}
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

test('ambiguous repeated ViewTrip flight, departure or arrival lines fail closed',()=>{
 const view=readFileSync(new URL('../examples/itinerary-viewtrip-synthetic.eml',import.meta.url),'utf8');
 const flight=view.replace('American Airlines (AA) 1234*',
  'American Airlines (AA) 1234*\nAmerican Airlines (AA) 5678*');
 const departure=view.replace('DEPART:\n6:15 AM — STL',
  'DEPART:\n6:15 AM — STL\nDEPART:\n6:20 AM — STL');
 const arrival=view.replace('ARRIVE:\n10:12 AM — BOS',
  'ARRIVE:\n10:12 AM — BOS\nARRIVE:\n10:20 AM — BOS');
 assert.notEqual(flight,view);assert.notEqual(departure,view);assert.notEqual(arrival,view);
 assert.throws(()=>parseBookingEmail(flight,{secret}),/ViewTrip ambiguous multiple airline flight lines/);
 assert.throws(()=>parseBookingEmail(departure,{secret}),/ViewTrip ambiguous repeated depart/);
 assert.throws(()=>parseBookingEmail(arrival,{secret}),/ViewTrip ambiguous repeated arrive/);
 assert.equal(parseBookingEmail(view,{secret}).flightCount,1);
});

test('private index read strips legacy extra fields and no raw-body hashes survive rewrite',()=>{
 const dir=mkdtempSync(join(tmpdir(),'pilot-privacy-')),path=join(dir,'index.json');
 try{
  const trip=parseBookingEmail(eml,{secret});
  writeFileSync(path,JSON.stringify({schema:'travnr-private-trip-index-v1',trips:[{
   ...trip,importedBodyHash:'SENSITIVE_UNNECESSARY_HASH',pnr:'PRIVATE-PNR',
   flights:trip.flights.map(f=>({...f,passengerEmail:'private@example.invalid'}))
  }]}),{mode:0o600});
  const safe=readTrips(path);const text=JSON.stringify(safe);
  assert.equal(safe.length,1);
  for(const marker of ['importedBodyHash','PRIVATE-PNR','passengerEmail','private@example.invalid'])assert.ok(!text.includes(marker));
  const other=eml.toString().replace('AA 1234','AA 2222');
  const added=importEmail(other,{secret,path});
  assert.equal(added.total,2);
  const onDisk=readFileSync(path,'utf8');
  assert.ok(!onDisk.includes('SENSITIVE_UNNECESSARY_HASH'));
  assert.ok(!onDisk.includes('PRIVATE-PNR'));
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('legacy allowed keys containing personal values cannot cross private read boundary',()=>{
 const dir=mkdtempSync(join(tmpdir(),'pilot-privacy-unsafe-')),path=join(dir,'index.json');
 try{
  const trip=parseBookingEmail(eml,{secret});
  const save=t=>writeFileSync(path,JSON.stringify({
   schema:'travnr-private-trip-index-v1',trips:[t]}),{mode:0o600});
  for(const changed of [
   {...trip,parseSource:'private@example.invalid'},
   {...trip,flights:trip.flights.map(f=>({...f,source:'person@example.invalid'}))},
   {...trip,flights:trip.flights.map(f=>({...f,carrier:'@XX'}))},
   {...trip,id:'PRIVATEPNR'},
   {...trip,flights:trip.flights.map(f=>({...f,departureLocal:'99:99'}))}
  ]){
   save(changed);
   assert.throws(()=>readTrips(path),/privacy-unsafe/);
  }
  assert.throws(()=>parseBookingEmail(eml,{secret,source:'person@example.invalid'}),/non-personal/);
  assert.throws(()=>parseBookingEmail(eml,{secret,source:'not safe @ all'}),/non-personal/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('private booking indexes reject symlink and group/world permissions before reading',()=>{
 const dir=mkdtempSync(join(tmpdir(),'pilot-index-mode-')),
  file=join(dir,'index.json'),link=join(dir,'link');
 try{
  const trip=parseBookingEmail(eml,{secret});
  writeFileSync(file,JSON.stringify({schema:'travnr-private-trip-index-v1',
   trips:[trip]}),{mode:0o600});
  assert.equal(readTrips(file).length,1);
  chmodSync(file,0o644);
  assert.throws(()=>readTrips(file),/non-private/);
  chmodSync(file,0o600);
  symlinkSync(file,link);
  assert.throws(()=>readTrips(link),/symlink/);
  assert.equal(readTrips(file).length,1);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('mixed canonical and ViewTrip air segments and repeated same-leg revisions refuse',()=>{
 const view=readFileSync(new URL('../examples/itinerary-viewtrip-synthetic.eml',import.meta.url),'utf8');
 const line='FLIGHT: AA 42 | 2026-12-28 | STL 10:00 -> BOS 14:00';
 assert.throws(()=>parseBookingEmail(view+'\n'+line+'\n',{secret}),/mixed itinerary/);
 const email=body=>'Content-Type: text/plain\r\n\r\n'+body;
 assert.throws(()=>parseBookingEmail(email(line+'\n'+line),{secret}),/repeated flight segment/);
 assert.throws(()=>parseBookingEmail(email(line+'\n'+line.replace('AA 42','AA 0042').replace('10:00','11:00')),{secret}),/repeated flight segment/);
});
test('arrival revision with same stable import ID is not an unchanged duplicate and leaves index intact',()=>{
 const dir=mkdtempSync(join(tmpdir(),'pilot-revision-')),path=join(dir,'index.json');
 try{
  const raw='Content-Type: text/plain\r\n\r\nFLIGHT: AA 42 | 2026-12-28 | STL 10:00 -> BOS 14:00\r\n';
  const revised=raw.replace('14:00','15:00');
  assert.equal(parseBookingEmail(raw,{secret}).id,parseBookingEmail(revised,{secret}).id);
  importEmail(raw,{secret,path});const before=readFileSync(path);
  assert.throws(()=>importEmail(revised,{secret,path}),/BOOKING_SCHEDULE_CONFLICT/);
  assert.deepEqual(readFileSync(path),before);
  assert.equal(importEmail(raw,{secret,path}).duplicate,true);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
