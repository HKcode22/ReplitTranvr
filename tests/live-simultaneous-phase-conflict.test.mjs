import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeLegs, depStateAt, arrStateAt, outcomeOf} from '../server/live/normalize.mjs';
import {buildInput} from '../server/live/inputs.mjs';

const M=60000,T=Date.parse('2026-12-22T16:10:00Z');
const leg={key:'WN411|STL|2026-12-22',flight:'WN411',carrier:'WN',
  origin:'STL',dest:'DEN',originTz:'UTC',destTz:'UTC',
  schedDep:T-60*M,schedArr:T-35*M,seenAt:T,
  status:'Scheduled',cancelled:false,diverted:false,
  actDep:null,actArr:null,reg:'N123AB',model:'B737'};
const target={...leg,key:'WN999|STL|2026-12-22',flight:'WN999',
  schedDep:T+120*M,schedArr:T+240*M};

test('contradictory provider ground and airborne same-receipt statuses are quarantined in both orders',()=>{
  const flying={...leg,status:'Departed'};
  for(const rows of [[leg,flying],[flying,leg]]){
    const x=mergeLegs(rows)[0];
    assert.equal(x.identityConflict,true);
    assert.equal(x.sourceStateConflict,true);
    assert.equal(x.actDep,null);
    assert.equal(x.reg,null);
    assert.equal(depStateAt(x,T).unknown,true);
    assert.equal(outcomeOf(x),null);
  }
});

test('Unknown versus still-on-ground at equal receipt cannot invent observed late flight',()=>{
 for(const state of ['Unknown','NotReported','Mystery']){
  for(const rows of [[leg,{...leg,status:state}],[{...leg,status:state},leg]]){
    const x=mergeLegs(rows)[0];
    assert.equal(x.identityConflict,true,state);
    assert.equal(depStateAt(x,T).unknown,true,state);
  }
 }
});

test('airborne versus landed at the same receipt cannot establish arrival or DOT grade',()=>{
 const flying={...leg,status:'EnRoute'};
 const landed={...leg,status:'Arrived'};
 for(const rows of [[flying,landed],[landed,flying]]){
  const x=mergeLegs(rows)[0];
  assert.equal(x.identityConflict,true);
  assert.equal(arrStateAt(x,T).unknown,true);
  assert.equal(outcomeOf(x),null);
 }
});

test('synonymous states of the SAME operational phase remain compatible',()=>{
 for(const [a,b] of [['Scheduled','Delayed'],['Boarding','CheckIn'],
                     ['Departed','EnRoute'],['EnRoute','Approaching']]){
  const x=mergeLegs([{...leg,status:a},{...leg,status:b}])[0];
  assert.notEqual(x.identityConflict,true,a+' '+b);
  if(a==='Scheduled') assert.equal(depStateAt(x,T).bad,1);
  if(a==='Departed') assert.equal(depStateAt(x,T).unknown,true);
 }
});

test('once two first-seen boards conflict, a third clean same-key board cannot revive the unproved identity',()=>{
 const x=mergeLegs([{...leg,status:'Scheduled'},
   {...leg,status:'EnRoute'},
   {...leg,status:'Scheduled',seenAt:T+M}])[0];
 assert.equal(x.identityConflict,true);
 assert.equal(x.sourceStateConflict,true);
 assert.equal(x.reg,null);
 assert.equal(outcomeOf(x),null);
});

test('conflicted same-receipt rows do not become confirmed departure-bank or cancellation-rate observations',()=>{
 const x=mergeLegs([leg,{...leg,status:'Unknown'}])[0];
 const input=buildInput({T,target,network:[x],log:[],covered:()=>true}).input;
 assert.equal(input.counts.o_today.n,0);
 assert.equal(input.extra.x_origin_daily_deps,Math.log1p(0));
});

test('different receipts do not misrepresent normal status progression as simultaneous contradiction',()=>{
 const old={...leg,status:'Scheduled',seenAt:T-20*M};
 const newer={...leg,status:'Departed',seenAt:T-M};
 const x=mergeLegs([old,newer])[0];
 assert.notEqual(x.identityConflict,true);
 assert.equal(x.status,'Departed');
 assert.equal(depStateAt(x,T).unknown,true);
});
