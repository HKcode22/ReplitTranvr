import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readdirSync, readFileSync, chmodSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createOriginalReceiptWriter, readBoundedOriginal, MAX_ADB_ORIGINAL_BYTES } from '../server/live/source-receipt.mjs';
const T=Date.parse('2026-12-24T07:00:00Z');
const input = { provider:'rapidapi',kind:'flight',path:'/flights/number/TEST/2026-12-24',status:200,requestedAt:T,receivedAt:T+1,body:Buffer.from('{ "x": 1 }\n') };
function local(fn){const d=mkdtempSync(join(tmpdir(),'travnr-original-'));try{return fn(d)}finally{rmSync(d,{recursive:true,force:true})}}
test('original bytes, UTC clocks, hash and separate immutable receipt directories',()=>local(d=>{
 const write=createOriginalReceiptWriter(d,()=>T+2);const r=write(input),r2=write(input);
 const {receiptId,...manifest}=r;assert.notEqual(receiptId,r2.receiptId);
 const base=join(d,'provider-originals');const entries=readdirSync(base);assert.equal(entries.length,2);
 for(const e of entries){assert.deepEqual(readFileSync(join(base,e,'body.bin')),input.body);assert.deepEqual(JSON.parse(readFileSync(join(base,e,'receipt.json'))),manifest)}
 assert.equal(r.originalSha256,createHash('sha256').update(input.body).digest('hex'));assert.equal(r.customerReady,false);assert.equal(r.qualifiedTMinusPrediction,false);
}));
test('invalid receipt input and reversed durable clock cannot produce a completed receipt',()=>local(d=>{
 const write=createOriginalReceiptWriter(d,()=>T);
 assert.throws(()=>write({...input,receivedAt:T-1}),/Invalid/);
 assert.throws(()=>write(input),/clock reversed/);
 const base=join(d,'provider-originals');assert.equal(readdirSync(base).length,1);
 assert.deepEqual(readdirSync(join(base,readdirSync(base)[0])),['body.bin']);
}));
test('refuse permissive directory and symlink evidence directory',()=>local(d=>{
 chmodSync(d,0o755);assert.throws(()=>createOriginalReceiptWriter(d),/not private/);chmodSync(d,0o700);
 symlinkSync(d,join(d,'provider-originals'));assert.throws(()=>createOriginalReceiptWriter(d),/not private/);
}));
test('read exact response bytes and reject oversize or aborted body',async()=>{
 const b=Buffer.from([0,255,10,13]);assert.deepEqual(await readBoundedOriginal(new Response(b)),b);
 assert.equal((await readBoundedOriginal(new Response(null,{status:204}))).length,0);
 await assert.rejects(readBoundedOriginal(new Response(Buffer.alloc(MAX_ADB_ORIGINAL_BYTES+1))),/byte limit/);
 const c=new AbortController();c.abort();await assert.rejects(readBoundedOriginal(new Response('x'),c.signal),/aborted/);
});
