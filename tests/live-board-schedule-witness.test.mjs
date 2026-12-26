import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fakeAdb,FAKE_NOW} from '../server/live/fake-sources.mjs';
import {createOriginalReceiptWriter} from '../server/live/source-receipt.mjs';
import {legsFromBoard,mergeLegs} from '../server/live/normalize.mjs';
import {boardScheduleRequest,verifyBoardScheduleWitness} from '../server/live/board-schedule-witness.mjs';
const T=FAKE_NOW;
async function setup(){
 const root=mkdtempSync(join(tmpdir(),'pilot-board-witness-'));
 const {adb}=fakeAdb(),raw=await adb.board('STL','2026-12-22T12:00');
 const body=Buffer.from(JSON.stringify(raw));
 const receipt=createOriginalReceiptWriter(root,()=>T)({provider:'apimarket',kind:'board',
   path:boardScheduleRequest('STL','2026-12-22',1),status:200,requestedAt:T-200,receivedAt:T-100,body});
 const {receiptId,kind,originalSha256,receivedAtUtc,bodyDurableReadbackUtc}=receipt;
 const record={airport:'STL',date:'2026-12-22',half:1,pulledAt:T,responseShapeQualified:true,responseAirportScopeQualified:true,
   latestOriginalResponse:{receiptId,kind,originalSha256,receivedAtUtc,bodyDurableReadbackUtc}};
 const target=mergeLegs(legsFromBoard(raw,{airport:'STL',seenAt:T})).find(l=>l.flight==='WN1234'&&l.dest==='DEN');
 assert.ok(target);
 return {root,record,target,body,receiptId};
}
test('original board bytes witness only the exact selected schedule tuple, not inherited features',async()=>{
 const x=await setup();try{
  const w=verifyBoardScheduleWitness(x.root,x.record,x.target,{},T);
  assert.equal(w.receiptId,x.receiptId);assert.equal(w.scheduleTupleReverified,true);
  assert.equal(w.allMergedFieldsVerified,false);assert.equal(w.independentlyAuthenticatedProvider,false);
  assert.equal(verifyBoardScheduleWitness(x.root,x.record,{...x.target,schedArr:x.target.schedArr+60000},{},T),null);
  assert.equal(verifyBoardScheduleWitness(x.root,x.record,{...x.target,identityConflict:true},{},T),null);
  assert.equal(verifyBoardScheduleWitness(x.root,x.record,x.target,{},T-1),null);
  assert.equal(verifyBoardScheduleWitness(x.root,{...x.record,latestOriginalResponse:null},x.target,{},T),null);
  assert.equal(verifyBoardScheduleWitness(x.root,x.record,{...x.target,reg:'UNRELATED'}, {},T).allMergedFieldsVerified,false);
 }finally{rmSync(x.root,{recursive:true,force:true})}
});
test('wrong request scope and changed original bytes cannot grant schedule witness',async()=>{
 const x=await setup();try{
  assert.throws(()=>verifyBoardScheduleWitness(x.root,{...x.record,half:0},x.target,{},T),/scope mismatch/);
  assert.throws(()=>verifyBoardScheduleWitness(x.root,{...x.record,latestOriginalResponse:{...x.record.latestOriginalResponse,originalSha256:'0'.repeat(64)}},x.target,{},T),/scope mismatch/);
  writeFileSync(join(x.root,'provider-originals',x.receiptId,'body.bin'),Buffer.concat([x.body,Buffer.from(' ')]));
  assert.throws(()=>verifyBoardScheduleWitness(x.root,x.record,x.target,{},T),/integrity HOLD/);
 }finally{rmSync(x.root,{recursive:true,force:true})}
});
