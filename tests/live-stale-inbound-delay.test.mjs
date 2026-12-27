import test from 'node:test';
import assert from 'node:assert/strict';
import {inboundState, buildInput} from '../server/live/inputs.mjs';

const M=60_000,T=Date.parse('2026-12-22T16:10:00Z');
const target={key:'WN101|STL|2026-12-22',flight:'WN101',carrier:'WN',
  origin:'STL',dest:'DEN',originTz:'UTC',destTz:'UTC',
  schedDep:T+110*M,schedArr:T+250*M,seenAt:T,distanceMiles:700};
const prev={key:'WN100|MDW|2026-12-22',flight:'WN100',carrier:'WN',origin:'MDW',
  dest:'STL',originTz:'UTC',destTz:'UTC',schedDep:T-80*M,schedArr:T+10*M,
  actDep:null,actArr:null,seenAt:T-85*M,status:'Scheduled',cancelled:false};

test('old predeparture predecessor board cannot invent 80m of inbound lateness',()=>{
 const x=inboundState(target,[prev,target],T);
 assert.equal(x.inboundBucket,'none_known');
 assert.equal(x.inboundDelayMin,0);
 assert.equal(x.sourceUncertain,true);
 const b=buildInput({T,target,planeLegs:[prev,target],network:[],log:[],covered:()=>false});
 assert.ok(b.missing.includes('inbound previous departure state'));
});
test('witnessed still-open status supports delay only through original receipt time',()=>{
 const five={...prev,seenAt:prev.schedDep+5*M};
 const s5=inboundState(target,[five,target],T);
 assert.equal(s5.inboundBucket,'late_0_15');
 assert.equal(s5.inboundDelayMin,5);
 const sixty={...five,seenAt:prev.schedDep+60*M};
 const s60=inboundState(target,[sixty,target],T);
 assert.equal(s60.inboundBucket,'late_60p');
 assert.equal(s60.inboundDelayMin,60);
 assert.ok(s60.inboundDelayMin<(T-prev.schedDep)/M);
});
test('departure actual later than first source receipt is not waiting or observed flight movement',()=>{
 const future={...prev,actDep:prev.schedDep+20*M,
   seenAt:prev.schedDep+5*M,status:'Departed'};
 const x=inboundState(target,[future,target],T);
 assert.equal(x.inboundBucket,'none_known');
 assert.equal(x.sourceUncertain,true);
 assert.equal(x.chainDelayMin,0);
});
test('authentic observed prior-leg movement and cancellation still propagate',()=>{
 const left={...prev,actDep:prev.schedDep+20*M,
   seenAt:prev.schedDep+30*M,status:'Departed'};
 const x=inboundState(target,[left,target],T);
 assert.equal(x.inboundBucket,'left_15_30');
 assert.equal(x.inboundDelayMin,20);
 assert.equal(x.chainDelayMin,20);
 assert.equal(x.sourceUncertain,false);
 const cancelled={...prev,cancelled:true,status:'Canceled',seenAt:prev.schedDep+20*M};
 const y=inboundState(target,[cancelled,target],T);
 assert.equal(y.inboundBucket,'prev_cancelled');
 assert.equal(y.chainCancelled,true);
 assert.equal(y.sourceUncertain,false);
});
test('departed or unknown status alone never establishes known lateness',()=>{
 for(const status of ['Departed','Unknown','EnRoute']){
  const x=inboundState(target,[{...prev,status,seenAt:prev.schedDep+30*M},target],T);
  assert.equal(x.inboundBucket,'none_known');
  assert.equal(x.sourceUncertain,true);
 }
});
