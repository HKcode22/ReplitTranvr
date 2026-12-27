import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,readFileSync,statSync,existsSync,readdirSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {withBookingIndexWrite,replaceBookingIndex} from '../server/booking/booking-index-transaction.mjs';
function local(fn){const root=mkdtempSync(join(tmpdir(),'booking-txn-'));try{fn(join(root,'index.json'),root)}finally{rmSync(root,{recursive:true,force:true})}}
test('exclusive transaction refuses nested writer and preserves current bytes',()=>local(p=>{
 withBookingIndexWrite(p,()=>{
  replaceBookingIndex(p,'first');
  assert.throws(()=>withBookingIndexWrite(p,()=>replaceBookingIndex(p,'lost')),/BUSY/);
  assert.equal(readFileSync(p,'utf8'),'first');
 });
 assert.equal(existsSync(p+'.lock'),false);
 withBookingIndexWrite(p,()=>replaceBookingIndex(p,'second'));
 assert.equal(readFileSync(p,'utf8'),'second');assert.equal(statSync(p).mode&0o777,0o600);
}));
test('failed transaction releases own lock and preserves old index',()=>local((p,root)=>{
 writeFileSync(p,'old',{mode:0o600});
 assert.throws(()=>withBookingIndexWrite(p,()=>{throw Error('fail')}),/fail/);
 assert.equal(readFileSync(p,'utf8'),'old');assert.deepEqual(readdirSync(root),['index.json']);
}));
test('existing lock and symlink lock are not removed or followed',()=>local((p,root)=>{
 const lock=p+'.lock';writeFileSync(lock,'retained');
 assert.throws(()=>withBookingIndexWrite(p,()=>{}),/BUSY/);assert.equal(readFileSync(lock,'utf8'),'retained');
 rmSync(lock);const target=join(root,'target');writeFileSync(target,'keep');symlinkSync(target,lock);
 assert.throws(()=>withBookingIndexWrite(p,()=>{}),/BUSY/);assert.equal(readFileSync(target,'utf8'),'keep');
}));
test('rename failure cleans own temporary bytes without deleting existing directory',()=>local((p,root)=>{
 withBookingIndexWrite(join(p,'nested'),()=>{});
 assert.throws(()=>withBookingIndexWrite(p,()=>replaceBookingIndex(p,'new')));
 assert.deepEqual(readdirSync(root),['index.json']);assert.equal(statSync(p).isDirectory(),true);
}));
