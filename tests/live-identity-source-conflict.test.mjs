import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeLegs,depStateAt,arrStateAt,outcomeOf,consistentRotationRows,consistentRotationDays} from '../server/live/normalize.mjs';
import {flightHistory,inboundState,buildInput,logFeatures} from '../server/live/inputs.mjs';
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

test('rotation rejects arrival revision and overlapping tail assignments in either source order',()=>{
 const target={...l,key:'WN777|DEN|2026-12-22',flight:'WN777',origin:'DEN',
    dest:'STL',schedDep:T+120*M,schedArr:T+240*M};
 const overlap={...l,schedArr:target.schedDep+M};
 const sameDeparture={...l,schedDep:target.schedDep,schedArr:null};
 for(const rows of [[overlap,target],[target,overlap],[target,sameDeparture],
   [sameDeparture,target],[l,{...target,schedArr:target.schedArr+M}],
   [{...l,schedArr:l.schedDep-M},target]])
   assert.equal(consistentRotationRows(rows,target,T),null);
 const canceled={...overlap,status:'Canceled',cancelled:true,actDep:null,actArr:null};
 assert.deepEqual(consistentRotationRows([canceled,target],target,T),[canceled,target]);
 const uncertain={...canceled,status:'CanceledUncertain',cancelUncertain:true};
 assert.equal(consistentRotationRows([uncertain,target],target,T),null);
 assert.deepEqual(consistentRotationRows([l,target],target,T),[l,target]);
});

test('quarantined identities cannot inflate airport bank or cancellation rate features',()=>{
 const target={...l,key:'WN777|STL|2026-12-22',flight:'WN777',
   schedDep:T+120*M,schedArr:T+240*M,seenAt:T};
 const valid={...l,key:'valid',cancelled:true,status:'Canceled',actDep:null,actArr:null};
 const conflict={...l,key:'bad',identityConflict:true,cancelled:true,status:'Canceled',
   schedDep:target.schedDep,actDep:null,actArr:null};
 const conflictPast={...conflict,key:'bad-past',schedDep:T-60*M};
 const run=network=>buildInput({T,target,network,log:[],covered:()=>true}).input;
 const baseline=run([valid]), contaminated=run([valid,conflict,conflictPast]);
 assert.deepEqual(contaminated.counts,baseline.counts);
 for(const k of ['x_origin_daily_deps','x_origin_bank','x_o_canc_today',
    'x_oc_canc_today','x_dest_arr_bank','h_route_day_deps'])
   assert.equal(contaminated.extra[k],baseline.extra[k],k);
 assert.equal(baseline.extra.x_origin_daily_deps,Math.log1p(1));
});

test('quarantined historic rows cannot create taxi, padding or history support',()=>{
 const target={...l,seenAt:T,schedDep:T+120*M,schedArr:T+240*M};
 const historical=Array.from({length:5},(_,i)=>({...l,key:'past-'+i,
   schedDep:T-(i+3)*24*60*M,schedArr:T-(i+3)*24*60*M+120*M,
   actDep:T-(i+3)*24*60*M,actArr:T-(i+3)*24*60*M+100*M,
   taxiOutMin:15,identityConflict:true}));
 const z=logFeatures(target,T,{log:historical,covered:()=>true}).z;
 assert.equal(z.z_pad,null);assert.equal(z.z_pad_ratio,null);
 assert.equal(z.z_org_taxiout30,null);
 assert.equal(flightHistory(target,historical,{},T).known,false);
 const clean=historical.map(r=>({...r,identityConflict:false}));
 const good=logFeatures(target,T,{log:clean,covered:()=>true}).z;
 assert.equal(good.z_pad,20);assert.equal(good.z_org_taxiout30,15);
});

test('unknown upstream operational state cannot dilute a confirmed predecessor airport disruption rate',()=>{
 const target={...l,key:'WN777|DEN|2026-12-22',flight:'WN777',origin:'DEN',dest:'STL',
   schedDep:T+120*M,schedArr:T+240*M,seenAt:T};
 const prev={...l,key:'prior',origin:'STL',dest:'DEN',schedArr:T-20*M};
 const bad={...l,key:'uncertain',status:'CanceledUncertain',cancelled:false,
   actDep:null,actArr:null,schedDep:T-40*M};
 const known={...bad,key:'known',status:'Canceled',cancelled:true};
 const result=buildInput({T,target,network:[bad,known],planeLegs:[prev,target],
   log:[],covered:()=>true}).input;
 assert.deepEqual(result.counts.x_up_today,{n:1,bad:1});
 assert.deepEqual(result.counts.x_up_hour,{n:1,bad:1});
 const recent=flightHistory(target,[{...bad,schedDep:T-24*60*M,actDep:T-24*60*M}],{},T);
 assert.equal(recent.recent.n,0);
});


test('rotation query day is independently checked in each origin local timezone',()=>{
 const target={...l,key:'WN777|DEN|2026-12-22',flight:'WN777',origin:'DEN',
   originTz:'America/Denver',dest:'STL',schedDep:T+120*M,schedArr:T+240*M};
 const previous={...l,originTz:'America/Chicago'};
 const today={expectedDepartureDate:'2026-12-22'};
 assert.equal(consistentRotationRows([previous,target],target,T,today).length,2);
 const prior={...previous,key:'prior',schedDep:Date.parse('2026-12-22T02:30:00Z'),
   schedArr:Date.parse('2026-12-22T04:00:00Z')};
 const yesterday={requireTarget:false,expectedDepartureDate:'2026-12-21'};
 assert.equal(consistentRotationRows([prior],target,T,yesterday).length,1);
 for(const row of [previous,{...prior,originTz:'UTC'},{...prior,originTz:'Bad/Zone'},
   {...prior,originTz:null},{...prior,schedDep:9e15}]){
   assert.equal(consistentRotationRows([row],target,T,yesterday),null);
 }
 assert.equal(consistentRotationRows([prior,target],target,T,today),null);
 assert.equal(consistentRotationRows([previous,{...target,carrier:'UA'}],target,T,today),null);
});


test('cross-day rotation contradictions cannot supply either inbound or evening aircraft features',()=>{
 const target={...l,key:'target',originTz:'America/Chicago',schedDep:Date.parse('2026-12-22T07:00:00Z'),schedArr:Date.parse('2026-12-22T09:00:00Z')};
 const prior={...l,key:'prior',originTz:'America/Chicago',schedDep:Date.parse('2026-12-22T05:00:00Z'),schedArr:Date.parse('2026-12-22T08:00:00Z')};
 const run=(a,b)=>consistentRotationDays(a,b,target,T,'2026-12-22','2026-12-21');
 assert.equal(consistentRotationRows([target],target,T,{expectedDepartureDate:'2026-12-22'}).length,1);
 assert.equal(consistentRotationRows([prior],target,T,{requireTarget:false,expectedDepartureDate:'2026-12-21'}).length,1);
 assert.deepEqual(run([target],[prior]),{today:null,yesterday:null,crossDayConflict:true});
 const clean={...prior,schedArr:target.schedDep};
 assert.deepEqual(run([target],[clean]),{today:[target],yesterday:[clean],crossDayConflict:false});
 assert.deepEqual(run([target],null),{today:[target],yesterday:null,crossDayConflict:false});
 const canceled={...prior,status:'Canceled',cancelled:true,actDep:null,actArr:null};
 assert.deepEqual(run([target],[canceled]),{today:[target],yesterday:[canceled],crossDayConflict:false});
 const uncertain={...canceled,status:'CanceledUncertain',cancelUncertain:true};
 assert.deepEqual(run([target],[uncertain]),{today:null,yesterday:null,crossDayConflict:true});
});
