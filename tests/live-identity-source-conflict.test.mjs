import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeLegs,depStateAt,arrStateAt,outcomeOf,consistentRotationRows} from '../server/live/normalize.mjs';
import {flightHistory,inboundState} from '../server/live/inputs.mjs';
const T=Date.parse('2026-12-22T16:00:00Z'),M=60000;
const l={key:'WN333|STL|2026-12-22',flight:'WN333',carrier:'WN',origin:'STL',
 dest:'DEN',originTz:'UTC',destTz:'UTC',schedDep:T-3*60*M,
 schedArr:T-60*M,actDep:T-2*60*M,actArr:T-30*M,
 status:'Arrived',cancelled:false,reg:'N3AB',seenAt:T-M};
test('same-key conflicting route cannot borrow a different route actual or tail',()=>{
 const other={...l,dest:'LAS',seenAt:T};
 const z=mergeLegs([l],[other])[0];
 assert.equal(z.identityConflict,true);
 assert.equal(z.dest,'LAS');
 assert.equal(z.actDep,null);assert.equal(z.actArr,null);
 assert.equal(z.reg,null);
 assert.equal(outcomeOf(z),null);
 assert.equal(depStateAt(z,T).unknown,true);
 assert.equal(arrStateAt(z,T).unknown,true);
 const reverse=mergeLegs([other],[l])[0];
 assert.equal(reverse.identityConflict,true);
});
test('same-key changed schedule far beyond 30 minutes cannot invent a verified prediction time',()=>{
 const z=mergeLegs([l],[{...l,schedDep:l.schedDep+60*M,seenAt:T}])[0];
 assert.equal(z.identityConflict,true);
 assert.equal(z.actArr,null);
 assert.equal(z.taxiOutMin,null);
});
test('compatible duplicate same route and schedule preserves known outcome without identity quarantine',()=>{
 const z=mergeLegs([l],[{...l,seenAt:T,actArr:null}])[0];
 assert.equal(z.identityConflict,undefined);
 assert.equal(z.actArr,l.actArr);
 assert.equal(depStateAt(z,T).due,true);
});
test('quarantined tail identity cannot leak into historical recent record or previous-leg chain',()=>{
 const z=mergeLegs([l],[{...l,dest:'LAS',seenAt:T}])[0];
 const target={...l,key:'WN777|STL|2026-12-23',flight:'WN777',
  schedDep:Date.parse('2026-12-23T16:00:00Z'),seenAt:T};
 const hist=flightHistory(target,[z],{},T);
 assert.equal(hist.recent.n,0);
 const today={...target,key:'WN777|STL|2026-12-22',schedDep:T+60*M};
 const inbound=inboundState(today,[z,today],T);
 assert.equal(inbound.prevLeg,undefined);
 assert.equal(inbound.inboundBucket,'none_known');
});

test('new board observation without an assigned tail never inherits an old registration',()=>{
 const missing={...l,reg:null,model:null,seenAt:T};
 for(const rows of [[l,missing],[missing,l]]){
   const z=mergeLegs(rows)[0];
   assert.equal(z.reg,null);
   assert.equal(z.actArr,l.actArr);
 }
 const replacement={...l,reg:'N4CD',model:'new',seenAt:T};
 for(const rows of [[l,replacement],[replacement,l]])
   assert.equal(mergeLegs(rows)[0].reg,'N4CD');
});

test('equally timed disagreeing aircraft registrations do not become a known assignment',()=>{
 const other={...l,reg:'N4CD',model:'new'};
 for(const rows of [[l,other],[other,l],[l,other,l]])
   assert.equal(mergeLegs(rows)[0].reg,null);
});

test('rotation evidence requires exact watched flight and timely same-registration rows',()=>{
 const target={...l,key:'WN777|DEN|2026-12-22',flight:'WN777',origin:'DEN',
    dest:'STL',schedDep:T+120*M,schedArr:T+240*M};
 const good=[l,target];
 assert.equal(consistentRotationRows(good,target,T),good);
 for(const rows of [[l],[l,{...target,reg:'N4CD'}],[{...l,reg:null},target],
    [{...l,seenAt:T+1},target],[{...l,reg:'N4CD'},target],
    [l,{...target,schedDep:target.schedDep+M}],[l,{...target,dest:'LAS'}],
    [l,target,target],[l,{...target,identityConflict:true}]])
    assert.equal(consistentRotationRows(rows,target,T),null);
 assert.equal(consistentRotationRows(good,{...target,reg:null},T),null);
 assert.equal(consistentRotationRows(good,{...target,seenAt:T+1},T),null);
 assert.equal(consistentRotationRows([l],target,T,{requireTarget:false})[0],l);
 assert.equal(consistentRotationRows([{...l,reg:'N4CD'}],target,T,{requireTarget:false}),null);
});
