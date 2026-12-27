import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,readFileSync,chmodSync,symlinkSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {readTrips,importEmail} from '../server/booking/store.mjs';
import {withBookingIndexWrite} from '../server/booking/booking-index-transaction.mjs';
const secret='test-only-booking-key-not-a-real-secret';
const eml=(number)=>'Content-Type: text/plain\r\n\r\nFLIGHT: AA '+number+' | 2026-12-28 | STL 10:00 -> BOS 14:00\r\n';
function local(fn){const root=mkdtempSync(join(tmpdir(),'booking-private-'));try{fn(join(root,'index.json'),root)}finally{rmSync(root,{recursive:true,force:true})}}
test('actual booking imports are serialized, idempotent, private and do not lose existing trips',()=>local(p=>{
 assert.deepEqual(readTrips(p),[]);
 const first=importEmail(eml('123'),{secret,path:p});
 assert.equal(first.total,1);assert.equal(first.duplicate,false);
 withBookingIndexWrite(p,()=>assert.throws(()=>importEmail(eml('124'),{secret,path:p}),/BUSY/));
 assert.equal(readTrips(p).length,1);
 assert.equal(importEmail(eml('124'),{secret,path:p}).total,2);
 assert.equal(importEmail(eml('123'),{secret,path:p}).duplicate,true);
 assert.equal(readTrips(p).length,2);
 assert.equal(readTrips(p)[0].status,'UNVERIFIED_SCHEDULE_ONLY');
}));
test('private index rejects malformed UTF-8, unsafe mode, symlink and duplicate identity without overwriting',()=>local((p,root)=>{
 importEmail(eml('123'),{secret,path:p});
 const bytes=readFileSync(p),data=JSON.parse(bytes);
 chmodSync(p,0o644);assert.throws(()=>readTrips(p),/non-private/);
 chmodSync(p,0o600);const link=join(root,'alias');symlinkSync(p,link);
 assert.throws(()=>readTrips(link),/symlink/);
 writeFileSync(p,Buffer.from([255]));assert.throws(()=>readTrips(p),/UTF-8/);
 assert.throws(()=>importEmail(eml('124'),{secret,path:p}),/UTF-8/);
 assert.deepEqual(readFileSync(p),Buffer.from([255]));
 data.trips.push(data.trips[0]);writeFileSync(p,JSON.stringify(data));
 assert.throws(()=>readTrips(p),/Duplicate private booking index/);
 writeFileSync(p,bytes);assert.equal(readTrips(p).length,1);
}));
