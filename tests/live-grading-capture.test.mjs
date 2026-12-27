import test from 'node:test';
import assert from 'node:assert/strict';
import {frozenOutcomeCoverage,gradeRows,conflictingFrozenHashes} from '../server/live/grading.mjs';
import {frozenReviewCapacity} from '../server/live/frozen-review-capacity.mjs';
import {memoryStore,writeJson,readJson,readJsonl} from '../server/live/store.mjs';
import {createFeed,matchedFrozenOutcome,frozenRecoveryDate,frozenRecoveryCandidate} from '../server/live/feed.mjs';
import {fakeAdb,fakeFetch,FAKE_NOW,FAKE_WATCHLIST} from '../server/live/fake-sources.mjs';
const H=3_600_000,DAY=24*H,T=Date.parse('2026-12-22T16:10:00.000Z');
const row=(hash,flightKey,horizon)=>({hash,flightKey,horizon,departure:T,score:{dot:.5,material:.4,cancel:.1}});
test('deduplicates traveler copies but keeps censored, pending and known score denominators',()=>{
 const rows=[row('a','FLIGHT1',2),row('b','FLIGHT1',2),
   row('c','FLIGHT2',2),row('d','FLIGHT3',2),row('e','FLIGHT1',6)];
 const r=frozenOutcomeCoverage(rows,{a:'graded',b:'graded',c:'no-outcome'});
 assert.equal(r.rawFrozenScoreRecords,5);
 assert.equal(r.distinctFrozenFlightHorizons,4);
 assert.equal(r.duplicateFrozenRecords,1);
 assert.deepEqual(r.byHorizon[2].frozenFlightHorizons,3);
 assert.equal(r.byHorizon[2].gradedFlightHorizons,1);
 assert.equal(r.byHorizon[2].noOutcomeAfterGrace,1);
 assert.equal(r.byHorizon[2].pendingOutcome,1);
 assert.equal(r.byHorizon[2].observedOutcomeShareOfFrozen,1/3);
 assert.equal(r.allEligibleFlightCoverage,null);
 assert.equal(r.qualifiedGateOutTruth,false);
});
test('conflicting traveler receipts do not inflate observed outcome coverage',()=>{
 const a=frozenOutcomeCoverage([row('a','FLIGHT1',2),row('b','FLIGHT1',2)],
   {a:'graded',b:'no-outcome'});
 assert.equal(a.byHorizon[2].conflictingDuplicateStatus,1);
 assert.equal(a.byHorizon[2].gradedFlightHorizons,0);
 assert.equal(a.byHorizon[2].observedOutcomeShareOfFrozen,0);
});
test('unknown grade status cannot be silently interpreted as completed',()=>{
 assert.throws(()=>frozenOutcomeCoverage([row('a','FLIGHT1',2)],{a:'unknown'}),
   /PILOT_FROZEN_COVERAGE_REFUSED/);
 const a=frozenOutcomeCoverage([{...row('a','FLIGHT1',2),flightKey:null}],{});
 assert.equal(a.invalidFrozenSourceRows,1);
 assert.equal(a.byHorizon[2].observedOutcomeShareOfFrozen,null);
});
test('a no-outcome-only shadow cohort publishes a genuine censoring summary without invented grade',async()=>{
 const store=memoryStore();const hash='hash-no-label';
 await store.write('scores/2026-12-22.jsonl',JSON.stringify(row(hash,'FLIGHT99',2))+'\n');
 const adb={configured:true};const feed=createFeed({adb,store,now:()=>T+4*DAY,
   readTrips:()=>[],env:{},fetch:async()=>{throw Error('no network allowed')}});
 await feed.gradeAll();
 const d=await readJson(store,'grading/done.json');
 assert.equal(d[hash],'no-outcome');
 const summary=await readJson(store,'grades/summary.json');
 assert.equal(summary.gradedFlights,0);
 assert.equal(summary.frozenOutcomeCoverage.byHorizon[2].noOutcomeAfterGrace,1);
 assert.equal(summary.frozenOutcomeCoverage.byHorizon[2].observedOutcomeShareOfFrozen,0);
 assert.equal(summary.frozenOutcomeCoverage.allEligibleFlightCoverage,null);
});

const matchedRecord={flightKey:'WN1234|STL|2026-12-22',horizon:2,
 departure:T+2*H,scoredAt:T,hash:'matched-hash',
 input:{origin:'STL',dest:'DEN',flight:'WN1234',carrier:'WN'},score:{dot:.5,material:.4,cancel:.1}};
const matchedLeg={key:matchedRecord.flightKey,flight:'WN1234',carrier:'WN',origin:'STL',dest:'DEN',
 schedDep:T+2*H,schedArr:T+4*H,actDep:T+2*H,actArr:T+4*H,
 seenAt:T+5*H,status:'Arrived',cancelled:false};
test('frozen score uses exact route and departure version, not a changed same-key schedule',()=>{
 assert.equal(matchedFrozenOutcome(matchedRecord,matchedLeg,T+6*H).cancel,0);
 assert.equal(matchedFrozenOutcome(matchedRecord,{...matchedLeg,schedDep:matchedLeg.schedDep+600000},T+6*H),null);
 assert.equal(matchedFrozenOutcome(matchedRecord,{...matchedLeg,dest:'LAS'},T+6*H),null);
 assert.equal(matchedFrozenOutcome(matchedRecord,{...matchedLeg,flight:'WN9999'},T+6*H),null);
 assert.equal(matchedFrozenOutcome({...matchedRecord,input:null},matchedLeg,T+6*H),null);
});
test('a changed operating carrier cannot grade the original frozen operating flight',()=>{
 assert.equal(matchedFrozenOutcome(matchedRecord,matchedLeg,T+6*H).cancel,0);
 assert.equal(matchedFrozenOutcome(matchedRecord,{...matchedLeg,carrier:'UA'},T+6*H),null);
 assert.equal(matchedFrozenOutcome({...matchedRecord,input:{...matchedRecord.input,carrier:undefined}},matchedLeg,T+6*H),null);
 assert.equal(matchedFrozenOutcome(matchedRecord,{...matchedLeg,carrier:undefined},T+6*H),null);
});
test('grading refuses future receipts, pre-score observations and future actual event clocks',()=>{
 for(const leg of [{...matchedLeg,seenAt:T},{...matchedLeg,seenAt:T+7*H},
  {...matchedLeg,actArr:T+6*H},{...matchedLeg,identityConflict:true}])
  assert.equal(matchedFrozenOutcome(matchedRecord,leg,T+6*H),null);
 const cancelled={...matchedLeg,actDep:null,actArr:null,seenAt:T+60000,status:'Canceled',cancelled:true};
 assert.equal(matchedFrozenOutcome(matchedRecord,cancelled,T+120000).cancel,1);
 assert.equal(matchedFrozenOutcome(matchedRecord,{...cancelled,seenAt:T},T+120000),null);
});
test('same-key revised schedule is censored, not graded against the old frozen prediction',async()=>{
 const store=memoryStore();
 await store.write('scores/2026-12-22.jsonl',JSON.stringify(matchedRecord)+'\n');
 await writeJson(store,'boards/2026-12-22/STL-1.json',{legs:[{...matchedLeg,schedDep:matchedLeg.schedDep+600000}]});
 const feed=createFeed({adb:{configured:true},store,now:()=>T+4*DAY,readTrips:()=>[],
  env:{},fetch:async()=>{throw Error('no network allowed')}});
 await feed.gradeAll();
 assert.equal((await readJson(store,'grading/done.json'))[matchedRecord.hash],'no-outcome');
 assert.equal((await readJson(store,'grades/summary.json')).gradedFlights,0);
});

test('pending-only frozen cohort immediately publishes its complete missing-outcome denominator',async()=>{
 const store=memoryStore();
 await store.write('scores/2026-12-22.jsonl',JSON.stringify(row('pending','PENDING1',2))+'\n');
 const feed=createFeed({adb:{configured:true},store,now:()=>T+H,readTrips:()=>[],
  env:{},fetch:async()=>{throw Error('no network allowed')}});
 await feed.gradeAll();
 const summary=await readJson(store,'grades/summary.json');
 assert.equal(summary.gradedFlights,0);
 assert.equal(summary.frozenOutcomeCoverage.byHorizon[2].pendingOutcome,1);
 assert.equal(summary.frozenOutcomeCoverage.byHorizon[2].observedOutcomeShareOfFrozen,0);
 assert.equal(summary.frozenOutcomeCoverage.allEligibleFlightCoverage,null);
});
test('new pending frozen prediction updates a previously published denominator without changing grades',async()=>{
 const store=memoryStore();
 await store.write('scores/2026-12-22.jsonl',JSON.stringify(matchedRecord)+'\n');
 await writeJson(store,'boards/2026-12-22/STL-1.json',{legs:[matchedLeg]});
 const feed=createFeed({adb:{configured:true},store,now:()=>T+6*H,readTrips:()=>[],
  env:{},fetch:async()=>{throw Error('no network allowed')}});
 await feed.gradeAll();
 const first=await readJson(store,'grades/summary.json');
 assert.equal(first.gradedFlights,1);
 assert.equal(first.frozenOutcomeCoverage.byHorizon[2].observedOutcomeShareOfFrozen,1);
 await store.write('scores/2026-12-22-pending.jsonl',JSON.stringify({
   ...row('new-pending','NEW-FLIGHT',2),departure:T+8*H})+'\n');
 await feed.gradeAll();
 const second=await readJson(store,'grades/summary.json');
 assert.equal(second.gradedFlights,1);
 assert.equal(second.rawGradeRecords,1);
 assert.equal(second.frozenOutcomeCoverage.byHorizon[2].pendingOutcome,1);
 assert.equal(second.frozenOutcomeCoverage.byHorizon[2].observedOutcomeShareOfFrozen,.5);
 assert.equal(second.byHorizon[2].cancel.brier,first.byHorizon[2].cancel.brier);
});
test('all-closed pass repairs missing or stale summary from existing durable receipts',async()=>{
 const store=memoryStore();
 await store.write('scores/2026-12-22.jsonl',JSON.stringify(row('closed','CLOSED',2))+'\n');
 await writeJson(store,'grading/done.json',{closed:'no-outcome'});
 await writeJson(store,'grades/summary.json',{obsolete:true});
 const feed=createFeed({adb:{configured:true},store,now:()=>T+4*DAY,readTrips:()=>[],
  env:{},fetch:async()=>{throw Error('no network allowed')}});
 await feed.gradeAll();
 const summary=await readJson(store,'grades/summary.json');
 assert.equal(summary.obsolete,undefined);
 assert.equal(summary.frozenOutcomeCoverage.byHorizon[2].noOutcomeAfterGrace,1);
 assert.equal(summary.gradedFlights,0);
 const bytes=await store.read('grades/summary.json');
 await feed.gradeAll();
 assert.equal(await store.read('grades/summary.json'),bytes);
});

const reviewed=(id,p,v='v2')=>({...row(id,id,2),modelVersion:v,scoredAt:T-2*H,
  input:{origin:'STL',dest:'DEN',flight:id,carrier:'WN'},
  score:{cancel:p,material:p,dot:p}});
const receipt=(s,y)=>({...s,outcome:{cancel:y,material:y,dot:y}});
test('advisor-unscored frozen scores retain workload and outcomes but cannot fill review slots',()=>{
 const invalid={...reviewed('invalid-head',.9),score:{dot:.9,material:null,cancel:.4}};
 const contradictory={...reviewed('contradiction',.9),score:{dot:.2,material:.3,cancel:.8}};
 const valid=reviewed('valid-score',.4);
 const rows=[invalid,contradictory,valid],grades=rows.map((s,i)=>receipt(s,i<2?1:0));
 const statuses=Object.fromEntries(rows.map(s=>[s.hash,'graded']));
 const p=frozenReviewCapacity(rows,grades,statuses).partitions[0];
 assert.equal(p.datedFrozenFlights,3);
 assert.equal(p.unscoredAdvisorGroups,2);
 for(const head of ['cancel','material','dot']){
  const h=p.byHead[head];
  assert.equal(h.rankableFlights,1);
  assert.equal(h.knownEvents,2);
  assert.equal(h.capacities['0.1'].knownFalseReviews,1);
  assert.equal(h.capacities['0.1'].missedKnownEvents,2);
 }
 const conflicting={...valid,hash:'conflicting-copy',score:{...valid.score,material:null}};
 const forward=frozenReviewCapacity([valid,conflicting],[],{});
 const reverse=frozenReviewCapacity([conflicting,valid],[],{});
 assert.deepEqual(forward,reverse);
 assert.equal(forward.partitions[0].unscoredAdvisorGroups,1);
});
test('fixed review slots include unknown outcomes; never rank only known labels',()=>{
 const scores=Array.from({length:10},(_,i)=>reviewed('id'+i,1-i/10));
 const grades=[receipt(scores[1],1),receipt(scores[2],0)];
 const statuses={id1:'graded',id2:'graded'};
 const r=frozenReviewCapacity(scores,grades,statuses).partitions[0].byHead.cancel;
 assert.equal(r.knownEvents,1);assert.equal(r.unknownOutcomes,8);
 assert.deepEqual(r.capacities['0.1'],{reviewSlots:1,caughtKnownEvents:0,
   knownFalseReviews:0,unknownOutcomeReviews:1,unfilledSlots:0,
   missedKnownEvents:1,knownEventRecall:0});
 assert.equal(r.capacities['0.2'].caughtKnownEvents,1);
});
test('review metrics stay separate by model version and conflicting copies cannot fill slots',()=>{
 const a=reviewed('a',.9), b=reviewed('b',.8,'v3');
 const duplicate={...a,hash:'copy',score:{...a.score,cancel:.1}};
 const result=frozenReviewCapacity([a,duplicate,b],[receipt(a,1),receipt(b,0)],
   {a:'graded',b:'graded'});
 assert.equal(result.partitions.length,2);
 const v2=result.partitions[0];
 assert.equal(v2.distinctFrozenFlights,1);assert.equal(v2.conflictingGroups,1);
 assert.equal(v2.byHead.cancel.capacities['0.1'].unfilledSlots,1);
 assert.equal(v2.byHead.cancel.unknownOutcomes,1);
 assert.equal(result.partitions[1].byHead.cancel.capacities['0.1'].knownFalseReviews,1);
});
test('unmatched receipt cannot create known outcomes; ambiguous departure is disclosed',()=>{
 const a=reviewed('a',.9), b=reviewed('b',.7), c={...b,hash:'b-copy',departure:T+H};
 const mismatched={...receipt(a,1),departure:T+H};
 const result=frozenReviewCapacity([a,b,c,reviewed('legacy',.5,null)],[mismatched],{a:'graded'});
 assert.equal(result.unmatchedGradeReceipts,1);assert.equal(result.unversionedFrozenRows,1);
 const p=result.partitions[0];assert.equal(p.ambiguousDepartureGroups,1);
 assert.equal(p.datedFrozenFlights,1);assert.equal(p.byHead.cancel.knownEvents,0);
 assert.equal(p.byHead.cancel.capacities['0.1'].unknownOutcomeReviews,1);
});
test('derived review capacity is published alongside frozen outcome summary',async()=>{
 const store=memoryStore(),s=reviewed('pending-v2',.9);
 await store.write('scores/2026-12-22.jsonl',JSON.stringify(s)+'\n');
 const feed=createFeed({adb:{configured:true},store,now:()=>T+H,readTrips:()=>[],
  env:{},fetch:async()=>{throw Error('no network allowed')}});
 await feed.gradeAll();
 const summary=await readJson(store,'grades/summary.json');
 assert.equal(summary.frozenReviewCapacity.partitions[0].byHead.cancel.capacities['0.1'].unknownOutcomeReviews,1);
 assert.equal(summary.frozenReviewCapacity.customerReady,false);
});

test('same frozen flight with different route or scoring instant is unrankable, not a favorable reviewed outcome',()=>{
 const a=reviewed('same',.9);
 const wrongRoute={...a,hash:'route-copy',input:{...a.input,dest:'LAS'}};
 const route=frozenReviewCapacity([a,wrongRoute],[receipt(a,1),receipt(wrongRoute,1)],
   {same:'graded','route-copy':'graded'}).partitions[0];
 assert.equal(route.distinctFrozenFlights,1);
 assert.equal(route.identityUnqualifiedGroups,1);
 assert.equal(route.conflictingGroups,1);
 assert.equal(route.byHead.cancel.rankableFlights,0);
 assert.equal(route.byHead.cancel.knownEvents,0);
 assert.equal(route.byHead.cancel.capacities['0.1'].unfilledSlots,1);
 const lateCopy={...a,hash:'later-copy',scoredAt:a.scoredAt+60_000};
 const time=frozenReviewCapacity([a,lateCopy],[receipt(a,1),receipt(lateCopy,1)],
   {same:'graded','later-copy':'graded'}).partitions[0];
 assert.equal(time.scoringTimeConflictGroups,1);
 assert.equal(time.identityUnqualifiedGroups,0);
 assert.equal(time.byHead.cancel.rankableFlights,0);
 assert.equal(time.byHead.cancel.unknownOutcomes,1);
});
test('operating-carrier disagreements quarantine duplicated frozen review units',()=>{
 const a=reviewed('same-carrier-key',.9);
 const b={...a,hash:'different-carrier',input:{...a.input,carrier:'UA'}};
 const r=frozenReviewCapacity([a,b],[receipt(a,1),receipt(b,0)],
   {[a.hash]:'graded',[b.hash]:'graded'}).partitions[0];
 assert.equal(r.distinctFrozenFlights,1);
 assert.equal(r.identityUnqualifiedGroups,1);
 assert.equal(r.conflictingGroups,1);
 assert.equal(r.byHead.cancel.knownEvents,0);
 assert.equal(r.byHead.cancel.rankableFlights,0);
 assert.equal(r.byHead.cancel.capacities['0.1'].unfilledSlots,1);
 const legacy={...a,input:{...a.input,carrier:undefined}};
 const p=frozenReviewCapacity([legacy],[],{}).partitions[0];
 assert.equal(p.identityUnqualifiedGroups,1);
 assert.equal(p.byHead.cancel.rankableFlights,0);
});
test('postdeparture and absent scoring clocks cannot become rankable frozen evidence',()=>{
 const a=reviewed('valid',.9),post={...reviewed('post',.8),scoredAt:T};
 const absent={...reviewed('absent',.7),scoredAt:undefined};
 const r=frozenReviewCapacity([a,post,absent],[receipt(a,1)],{valid:'graded'});
 assert.equal(r.invalidFrozenRows,2);
 const p=r.partitions[0];
 assert.equal(p.distinctFrozenFlights,1);
 assert.equal(p.byHead.cancel.knownEvents,1);
 assert.equal(p.byHead.cancel.capacities['0.1'].caughtKnownEvents,1);
});
test('legacy route-unknown scores retain review capacity but do not fill it with assumed evidence',()=>{
 const unknown={...reviewed('legacy',.9),input:null};
 const p=frozenReviewCapacity([unknown],[],{}).partitions[0];
 assert.equal(p.identityUnqualifiedGroups,1);
 assert.equal(p.conflictingGroups,1);
 assert.equal(p.byHead.cancel.unrankableFlights,1);
 assert.equal(p.byHead.cancel.capacities['0.1'].unfilledSlots,1);
});

test('empty active watchlist still pulls only due frozen outcome and grades the prior score',async()=>{
 const store=memoryStore();
 const initial=fakeAdb();
 const first=await createFeed({adb:initial.adb,store,
   fetch:fakeFetch(),now:()=>FAKE_NOW,
   readTrips:()=>FAKE_WATCHLIST.trips,env:{}}).runCycle();
 assert.equal(first.frozen,1);
 const frozen=await readJsonl(store,'scores/2026-12-22.jsonl');
 assert.equal(frozen.length,1);
 const later=FAKE_NOW+8*H,source=fakeAdb({now:later});
 const resumed=createFeed({adb:source.adb,store,
   // This path has no active flights and must not poll free sources.
   fetch:async()=>{throw Error('unexpected free-source request')},
   now:()=>later,readTrips:()=>[],env:{}});
 const result=await resumed.runCycle();
 assert.equal(result.watched,0);
 assert.equal(result.graded,1,JSON.stringify(result));
 assert.deepEqual(result.errors,[]);
 const status=await readJson(store,'status/last-cycle.json');
 assert.equal(status.graded,1);
 assert.equal((await readJson(store,'grading/done.json'))[frozen[0].hash],'graded');
 assert.equal((await readJson(store,'grades/summary.json')).gradedFlights,1);
 assert.ok(source.calls.some(([kind,apt])=>kind==='board'&&apt==='DEN'));
 assert.ok(!source.calls.some(([kind])=>['flight','reg','history','aircraft'].includes(kind)));
 // This exact flight has now been settled, so there must be no repeating paid
 // board pull from another empty-watchlist cycle.
 const boardCalls=source.calls.filter(([kind])=>kind==='board').length;
 const again=await resumed.runCycle();
 assert.equal(again.graded,0);
 assert.equal(source.calls.filter(([kind])=>kind==='board').length,boardCalls);
});

test('empty watchlist with no frozen scores does not invoke any paid or free source',async()=>{
 const store=memoryStore(),calls=[];
 const adb=new Proxy({}, {get(_obj,key){return async()=>{calls.push(key);throw Error('unexpected paid source')}}});
 const feed=createFeed({adb,store,now:()=>FAKE_NOW,readTrips:()=>[],env:{},
   fetch:async()=>{throw Error('unexpected free source')}});
 const result=await feed.runCycle();
 assert.equal(result.watched,0);
 assert.equal(result.scored,0);
 assert.equal(result.frozen,0);
 assert.equal(result.graded,0);
 assert.deepEqual(result.errors,[]);
 assert.deepEqual(calls,[]);
 assert.equal((await readJson(store,'status/last-cycle.json')).graded,0);
});

test('orphaned immutable frozen score recovers final label without old board or pending cache',async()=>{
 const store=memoryStore(),original=fakeAdb();
 const initial=await createFeed({adb:original.adb,store,
   fetch:fakeFetch(),now:()=>FAKE_NOW,
   readTrips:()=>FAKE_WATCHLIST.trips,env:{}}).runCycle();
 assert.equal(initial.frozen,1);
 const [frozen]=await readJsonl(store,'scores/2026-12-22.jsonl');
 assert.ok(Number.isFinite(frozen.scheduledArrival));
 assert.equal(frozen.input.flight,'WN1234');
 // Simulate a migration / truncated board-cache snapshot: the durable hashed
 // original score survives, but prior pending state and boards do not.
 for(const path of await store.list('boards/'))store.files.delete(path);
 store.files.delete('grading/pending.json');
 const later=FAKE_NOW+4*DAY,provider=fakeAdb({now:later});
 const resumed=createFeed({adb:provider.adb,store,now:()=>later,
   fetch:async()=>{throw Error('no free calls')},readTrips:()=>[],env:{}});
 const out=await resumed.runCycle();
 assert.equal(out.graded,1,JSON.stringify(out));
 assert.equal((await readJson(store,'grading/done.json'))[frozen.hash],'graded');
 assert.equal((await readJson(store,'grades/summary.json')).gradedFlights,1);
 assert.ok(provider.calls.some(([kind,apt])=>kind==='board'&&apt==='DEN'));
 assert.ok(!provider.calls.some(([kind])=>['flight','reg','history','aircraft'].includes(kind)));
 const count=provider.calls.length;
 await resumed.runCycle();
 assert.equal(provider.calls.length,count,'no repeated paid final pull after grade');
});

test('legacy frozen row without observed arrival cannot authorize an invented paid final board',async()=>{
 const store=memoryStore();
 const legacy={...matchedRecord,hash:'legacy-without-arrival',input:{
   ...matchedRecord.input,date:'2026-12-22'}};
 await store.write('scores/2026-12-22.jsonl',JSON.stringify(legacy)+'\n');
 const requests=[],adb={configured:true,airport:async()=>{requests.push('airport');throw Error('not allowed')},
   board:async()=>{requests.push('board');throw Error('not allowed')}};
 const feed=createFeed({adb,store,now:()=>T+4*DAY,readTrips:()=>[],env:{},
   fetch:async()=>{throw Error('no free source')}});
 const out=await feed.runCycle();
 assert.equal(out.graded,0);
 assert.deepEqual(requests,[]);
 assert.equal((await readJson(store,'grading/done.json'))[legacy.hash],'no-outcome');
 assert.equal((await readJson(store,'grades/summary.json')).frozenOutcomeCoverage
   .byHorizon[2].noOutcomeAfterGrace,1);
});

test('conflicting frozen departure versions block paid idle outcome pull',async()=>{
 const store=memoryStore();
 const first={...matchedRecord,hash:'first',input:{...matchedRecord.input,date:'2026-12-22'},
   scheduledArrival:matchedRecord.departure+2*H};
 const second={...first,hash:'second',horizon:6,
   scheduledArrival:first.scheduledArrival+H};
 await store.write('scores/2026-12-22.jsonl',
   [first,second].map(x=>JSON.stringify(x)).join('\n')+'\n');
 const requests=[],adb={configured:true,airport:async()=>{requests.push('airport');return null},
   board:async()=>{requests.push('board');return null}};
 const feed=createFeed({adb,store,now:()=>T+4*DAY,readTrips:()=>[],env:{}});
 const out=await feed.runCycle();
 assert.equal(out.graded,0);
 assert.deepEqual(requests,[]);
 const pending=await readJson(store,'grading/pending.json');
 assert.equal(pending[first.flightKey].conflict,true);
 assert.equal((await readJson(store,'grades/summary.json')).gradedFlights,0);
});

test('postflight final board fails closed on provider-verified non-US destination',async()=>{
 const store=memoryStore();
 const original={...matchedRecord,hash:'not-domestic-final',
   input:{...matchedRecord.input,date:'2026-12-22'},
   scheduledArrival:matchedRecord.departure+2*H};
 await store.write('scores/2026-12-22.jsonl',JSON.stringify(original)+'\n');
 const calls=[],adb={configured:true,
   airport:async code=>{calls.push(['airport',code]);return {
     iata:code,icao:'CYTZ',timeZone:'America/Toronto',
     countryCode:'CA',location:{lat:43.6,lon:-79.4}}},
   board:async()=>{calls.push(['board']);throw Error('forbidden non-US board')}};
 const feed=createFeed({adb,store,now:()=>T+4*DAY,env:{},
   fetch:async()=>{throw Error('no free source')},readTrips:()=>[]});
 const out=await feed.runCycle();
 assert.equal(out.graded,0);
 assert.equal(out.unqualifiedFinalScopeSkipped,1);
 assert.deepEqual(calls,[['airport','DEN']]);
 assert.equal((await readJson(store,'grading/done.json'))[original.hash],'no-outcome');
});

test('old cache country US without provider verification cannot authorize final source',async()=>{
 const store=memoryStore();
 const original={...matchedRecord,hash:'unverified-domestic-final',
   input:{...matchedRecord.input,date:'2026-12-22'},
   scheduledArrival:matchedRecord.departure+2*H};
 await store.write('scores/2026-12-22.jsonl',JSON.stringify(original)+'\n');
 await writeJson(store,'cache/airports/DEN.json',{
   iata:'DEN',icao:'KDEN',tz:'America/Denver',country:'US'});
 const calls=[],adb={configured:true,
   airport:async()=>{calls.push('airport');throw Error('no new metadata calls')},
   board:async()=>{calls.push('board');throw Error('unverified board refused')}};
 const feed=createFeed({adb,store,now:()=>T+4*DAY,readTrips:()=>[],env:{},
   fetch:async()=>{throw Error('no free source')}});
 const out=await feed.runCycle();
 assert.equal(out.unqualifiedFinalScopeSkipped,1);
 assert.deepEqual(calls,[]);
 assert.equal((await readJson(store,'cache/airports/DEN.json')).countryVerified,undefined);
});

test('frozen advisor bounds include all missing labels without outcome-selected ranking',()=>{
 const scores=Array.from({length:10},(_,i)=>reviewed('missing'+i,1-i/10));
 const grades=[receipt(scores[1],1),receipt(scores[2],0)];
 const statuses={[scores[1].hash]:'graded',[scores[2].hash]:'graded'};
 const z=frozenReviewCapacity(scores,grades,statuses).partitions[0].byHead.cancel;
 const a=z.outcomeUncertainty['0.1'];
 assert.equal(a.reviewedFlights,1);
 assert.equal(a.reviewedUnknownOutcomes,1);
 assert.equal(a.unreviewedUnknownOutcomes,7);
 assert.equal(a.knownEventRecallObservedOnly,0);
 assert.equal(a.recallLowerBoundAllMissingLabelAssignments,0);
 assert.equal(a.recallUpperBoundAllMissingLabelAssignments,.5);
 assert.equal(a.precisionLowerBoundAllMissingLabelAssignments,0);
 assert.equal(a.precisionUpperBoundAllMissingLabelAssignments,1);
 assert.ok(Math.abs(a.randomExpectedKnownCatchesSameDatedRankablePool-.1)<1e-12);
 assert.equal(a.independentCausalBenefitProven,false);
 const b=z.outcomeUncertainty['0.2'];
 assert.equal(b.reviewedFlights,2);
 assert.equal(b.reviewedKnownOutcomes,1);
 assert.equal(b.recallLowerBoundAllMissingLabelAssignments,1/8);
 assert.equal(b.recallUpperBoundAllMissingLabelAssignments,1);
 assert.equal(b.precisionLowerBoundAllMissingLabelAssignments,.5);
 assert.ok(Math.abs(b.randomExpectedKnownCatchesSameDatedRankablePool-.2)<1e-12);
});
test('fully observed outcomes collapse sensitivity bounds to exact measured review metrics',()=>{
 const scores=Array.from({length:20},(_,i)=>reviewed('fully'+i,1-i/20));
 const grades=scores.map((s,i)=>receipt(s,i===0||i===1||i===2||i===3?1:0));
 const statuses=Object.fromEntries(scores.map(s=>[s.hash,'graded']));
 const z=frozenReviewCapacity(scores,grades,statuses).partitions[0].byHead.cancel;
 const a=z.outcomeUncertainty['0.1'];
 assert.equal(z.unknownOutcomes,0);
 assert.equal(a.reviewedFlights,2);
 assert.equal(a.reviewedUnknownOutcomes,0);
 assert.equal(a.unreviewedUnknownOutcomes,0);
 assert.equal(a.recallLowerBoundAllMissingLabelAssignments,.5);
 assert.equal(a.recallUpperBoundAllMissingLabelAssignments,.5);
 assert.equal(a.precisionLowerBoundAllMissingLabelAssignments,1);
 assert.equal(a.precisionUpperBoundAllMissingLabelAssignments,1);
 assert.ok(Math.abs(a.randomExpectedKnownCatchesSameDatedRankablePool-.4)<1e-12);
});
test('unrankable scores and unknown-only cohorts do not invent random skill or recall',()=>{
 const unknown=reviewed('unknown',.8);
 const missingRoute={...reviewed('no-route',.6),input:null};
 const x=frozenReviewCapacity([unknown,missingRoute],[],{}).partitions[0].byHead.cancel;
 assert.equal(x.knownEvents,0);
 const a=x.outcomeUncertainty['0.1'];
 assert.equal(a.reviewedFlights,1);
 assert.equal(a.reviewedUnknownOutcomes,1);
 assert.equal(a.unreviewedUnknownOutcomes,1);
 assert.equal(a.knownEventRecallObservedOnly,null);
 assert.equal(a.recallLowerBoundAllMissingLabelAssignments,0);
 assert.equal(a.recallUpperBoundAllMissingLabelAssignments,1);
 assert.equal(a.randomExpectedKnownCatchesSameDatedRankablePool,0);
 const none=frozenReviewCapacity([missingRoute],[],{}).partitions[0].byHead.cancel.outcomeUncertainty['0.1'];
 assert.equal(none.reviewedFlights,0);
 assert.equal(none.precisionLowerBoundAllMissingLabelAssignments,null);
 assert.equal(none.precisionUpperBoundAllMissingLabelAssignments,null);
 assert.equal(none.randomExpectedKnownCatchesSameDatedRankablePool,0);
});


test('nominal frozen review horizon admits only actual H to H-minus-15min lead across all heads',()=>{
 for(const horizon of [2,6,24]){
  const scores=[0,1,-899999,-900000,-900001].map((delta,i)=>({
   ...reviewed('boundary-'+i,1-i/10),horizon,scoredAt:T-horizon*H-delta}));
  const grades=scores.map((s,i)=>receipt(s,i===1?1:0));
  const status=Object.fromEntries(scores.map(s=>[s.hash,'graded']));
  const p=frozenReviewCapacity(scores,grades,status).partitions[0];
  assert.equal(p.datedFrozenFlights,5);
  assert.equal(p.outsideNominalHorizonGroups,3);
  for(const head of ['cancel','dot','material']){
   const h=p.byHead[head];
   assert.equal(h.rankableFlights,2);
   assert.equal(h.unrankableFlights,3);
   assert.equal(h.knownEvents,1);
   assert.equal(h.capacities['0.1'].missedKnownEvents,1);
   assert.equal(h.capacities['0.1'].caughtKnownEvents,0);
  }
 }
});


test('final outcome recovery requires the frozen operating carrier and exact arrival version',()=>{
 const original={...matchedRecord,scheduledArrival:matchedLeg.schedArr,
   input:{...matchedRecord.input,date:'2026-12-22'}};
 const now=T+6*H;
 assert.equal(frozenRecoveryCandidate(original,matchedLeg,now).carrier,'WN');
 assert.equal(frozenRecoveryCandidate(original,null,now).departure,original.departure);
 for(const changed of [{...matchedLeg,carrier:'UA'},{...matchedLeg,schedArr:matchedLeg.schedArr+60000},
     {...matchedLeg,seenAt:now+60000},{...matchedLeg,identityConflict:true}])
   assert.equal(frozenRecoveryCandidate(original,changed,now),null);
 assert.equal(frozenRecoveryCandidate({...original,input:{...original.input,carrier:null}},null,now),null);
});
test('stale pending cache with no open frozen score cannot authorize a final source lookup',async()=>{
 const store=memoryStore();
 await writeJson(store,'grading/pending.json',{'STALE|STL|2026-12-22':{dest:'DEN',schedArr:T-4*H}});
 const calls=[],adb={configured:true,airport:async()=>{calls.push('airport');throw Error('not allowed')},
   board:async()=>{calls.push('board');throw Error('not allowed')}};
 const out=await createFeed({adb,store,now:()=>T,readTrips:()=>[],env:{},
   fetch:async()=>{throw Error('not allowed')}}).runCycle();
 assert.equal(out.graded,0);assert.deepEqual(calls,[]);
 assert.ok((await readJson(store,'grading/pending.json'))['STALE|STL|2026-12-22']);
});
test('conflicting operating carriers in open frozen records cannot authorize paid idle recovery',async()=>{
 const store=memoryStore();
 const first={...matchedRecord,hash:'carrier-first',input:{...matchedRecord.input,date:'2026-12-22'},
   scheduledArrival:matchedRecord.departure+2*H};
 const second={...first,hash:'carrier-second',horizon:6,input:{...first.input,carrier:'UA'}};
 await store.write('scores/2026-12-22.jsonl',[first,second].map(JSON.stringify).join('\n')+'\n');
 const calls=[],adb={configured:true,airport:async()=>{calls.push('airport');throw Error('not allowed')},
   board:async()=>{calls.push('board');throw Error('not allowed')}};
 const out=await createFeed({adb,store,now:()=>T+4*DAY,readTrips:()=>[],env:{},
   fetch:async()=>{throw Error('not allowed')}}).runCycle();
 assert.equal(out.graded,0);assert.deepEqual(calls,[]);
 assert.equal((await readJson(store,'grading/pending.json'))[first.flightKey].conflict,true);
});
test('malformed frozen date remains visible without aborting a valid pending denominator',async()=>{
 const store=memoryStore();
 const good=reviewed('good-date',.8),invalid={...reviewed('bad-date',.8),departure:8.64e15};
 assert.equal(frozenRecoveryDate(invalid),null);
 assert.equal(frozenRecoveryDate({...invalid,departure:null}),null);
 await store.write('scores/2026-12-22.jsonl',[good,invalid].map(JSON.stringify).join('\n')+'\n');
 await createFeed({adb:{configured:true},store,now:()=>T+H,readTrips:()=>[],env:{},
   fetch:async()=>{throw Error('no network')}}).gradeAll();
 const summary=await readJson(store,'grades/summary.json');
 assert.equal(summary.invalidFrozenRecoveryRows,1);
 assert.equal(summary.frozenOutcomeCoverage.byHorizon[2].pendingOutcome,2);
 assert.equal(summary.customerReady,false);
});

test('reused frozen hash across different flights or model versions cannot grant outcomes or fill review capacity',()=>{
 const a=reviewed('unique-a',.9),b={...reviewed('unique-b',.8,'v3'),hash:a.hash},c=reviewed('unaffected',.7);
 const grades=[receipt(a,1),receipt(c,0)],statuses={[a.hash]:'graded',[c.hash]:'graded'};
 const coverage=frozenOutcomeCoverage([a,b,c],statuses);
 assert.equal(coverage.conflictingFrozenHashCount,1);
 assert.equal(coverage.byHorizon[2].frozenFlightHorizons,3);
 assert.equal(coverage.byHorizon[2].conflictingHashGroups,2);
 assert.equal(coverage.byHorizon[2].gradedFlightHorizons,1);
 assert.equal(coverage.byHorizon[2].observedOutcomeShareOfFrozen,1/3);
 const r=frozenReviewCapacity([a,b,c],grades,statuses);
 assert.equal(r.conflictingFrozenHashCount,1);assert.equal(r.partitions.length,2);
 assert.equal(r.partitions[0].conflictingHashGroups,1);
 assert.equal(r.partitions[0].byHead.cancel.knownEvents,0);
 assert.equal(r.partitions[0].byHead.cancel.rankableFlights,1);
 assert.equal(r.partitions[1].byHead.cancel.rankableFlights,0);
 assert.equal(r.partitions[1].byHead.cancel.capacities['0.1'].unfilledSlots,1);
 assert.deepEqual(frozenReviewCapacity([c,b,a],grades,statuses),r);
});
test('exact repeated frozen hash remains deduplicated; same-key changed score cannot inherit grade',()=>{
 const a=reviewed('same-digest',.9),b={...a,score:{...a.score,cancel:.2}};
 const exact=frozenOutcomeCoverage([a,{...a}],{[a.hash]:'graded'});
 assert.equal(exact.conflictingFrozenHashCount,0);assert.equal(exact.byHorizon[2].gradedFlightHorizons,1);
 const conflict=frozenOutcomeCoverage([a,b],{[a.hash]:'graded'});
 assert.equal(conflict.byHorizon[2].conflictingHashGroups,1);
 assert.equal(conflict.byHorizon[2].gradedFlightHorizons,0);
 const p=frozenReviewCapacity([a,b],[receipt(a,1)],{[a.hash]:'graded'}).partitions[0];
 assert.equal(p.byHead.cancel.rankableFlights,0);assert.equal(p.byHead.cancel.unknownOutcomes,1);
 assert.equal(p.byHead.cancel.capacities['0.1'].unfilledSlots,1);
});
test('coverage and review must not inherit a grade status through the object prototype',()=>{
 const a=reviewed('inherited-grade',.8),statuses=Object.create({[a.hash]:'graded'});
 assert.equal(frozenOutcomeCoverage([a],statuses).byHorizon[2].pendingOutcome,1);
 const p=frozenReviewCapacity([a],[receipt(a,1)],statuses).partitions[0];
 assert.equal(p.byHead.cancel.knownEvents,0);assert.equal(p.byHead.cancel.unknownOutcomes,1);
});


test('direct grade metrics quarantine reused frozen hashes while preserving raw receipts',()=>{
 const a=reviewed('conflict',.8),b={...a,flightKey:'OTHER'},c=reviewed('clean',.3);
 const grades=[receipt(a,1),receipt(b,1),receipt(c,0)];
 const conflicts=conflictingFrozenHashes([a,b,c]);
 const summary=gradeRows(grades,{quarantinedFrozenHashes:conflicts});
 assert.equal(summary.rawGradeRecords,3);
 assert.equal(summary.quarantinedFrozenGradeRecords,2);
 assert.equal(summary.gradedFlightHorizons,1);
 assert.equal(summary.byHorizon[2].cancel.count,1);
 assert.equal(summary.byHorizon[2].cancel.positives,0);
 assert.deepEqual(gradeRows(grades,{quarantinedFrozenHashes:conflictingFrozenHashes([c,b,a])}),summary);
});

test('grading loop never writes new grade or censor status for globally reused frozen digest',async()=>{
 const store=memoryStore();
 const a={...matchedRecord,modelVersion:'v2'},b={...a,flightKey:'OTHER'};
 await store.write('scores/2026-12-22.jsonl',JSON.stringify(a)+'\n'+JSON.stringify(b)+'\n');
 await writeJson(store,'boards/2026-12-22/STL-1.json',{legs:[matchedLeg]});
 const feed=createFeed({adb:{configured:true},store,now:()=>T+4*DAY,readTrips:()=>[],env:{},fetch:async()=>{throw Error('no network allowed')}});
 await feed.gradeAll();
 assert.equal(Object.hasOwn(await readJson(store,'grading/done.json'),a.hash),false);
 const summary=await readJson(store,'grades/summary.json');
 assert.equal(summary.rawGradeRecords,0);
 assert.equal(summary.frozenOutcomeCoverage.conflictingFrozenHashCount,1);
 assert.equal(summary.frozenOutcomeCoverage.byHorizon[2].conflictingHashGroups,2);
 assert.equal(summary.frozenOutcomeCoverage.byHorizon[2].gradedFlightHorizons,0);
 // Existing evidence is retained, but no longer contributes to direct metrics.
 const historical={...a,outcome:{cancel:1,material:1,dot:1},gradedAt:T+6*H};
 await store.write('grades/2026-12-22.jsonl',JSON.stringify(historical)+'\n');
 await writeJson(store,'grading/done.json',{[a.hash]:'graded'});
 await feed.gradeAll();
 const rebuilt=await readJson(store,'grades/summary.json');
 assert.equal(rebuilt.rawGradeRecords,1);
 assert.equal(rebuilt.quarantinedFrozenGradeRecords,1);
 assert.equal(rebuilt.gradedFlightHorizons,0);
 assert.equal((await readJson(store,'grading/done.json'))[a.hash],'graded');
});


test('bound arrival schedule revision cannot relabel frozen outcome or initiate a different recovery',()=>{
 const bound={...matchedRecord,scheduledArrival:matchedLeg.schedArr};
 assert.equal(matchedFrozenOutcome(bound,matchedLeg,T+6*H).cancel,0);
 const revised={...matchedLeg,schedArr:matchedLeg.schedArr+20*60000};
 assert.equal(matchedFrozenOutcome(bound,revised,T+6*H),null);
 assert.equal(frozenRecoveryCandidate(bound,revised,T+6*H),null);
 for(const value of [null,'invalid',matchedRecord.departure]){
  const invalid={...bound,scheduledArrival:value};
  assert.equal(matchedFrozenOutcome(invalid,matchedLeg,T+6*H),null);
  assert.equal(frozenRecoveryCandidate(invalid,matchedLeg,T+6*H),null);
 }
 assert.ok(conflictingFrozenHashes([bound,{...bound,scheduledArrival:revised.schedArr}]).has(bound.hash));
});
test('changed arrival schedule remains censored instead of generating a new label',async()=>{
 const store=memoryStore(),bound={...matchedRecord,scheduledArrival:matchedLeg.schedArr};
 await store.write('scores/2026-12-22.jsonl',JSON.stringify(bound)+'\n');
 await writeJson(store,'boards/2026-12-22/STL-1.json',{legs:[{...matchedLeg,schedArr:matchedLeg.schedArr+20*60000}]});
 const feed=createFeed({adb:{configured:true},store,now:()=>T+4*DAY,readTrips:()=>[],env:{},fetch:async()=>{throw Error('no network allowed')}});
 await feed.gradeAll();
 assert.equal((await readJson(store,'grading/done.json'))[bound.hash],'no-outcome');
 assert.equal((await readJson(store,'grades/summary.json')).gradedFlights,0);
});


test('same friendly model name with different artifact bytes cannot pool metrics or review slots',()=>{
 const a={...reviewed('artifact-a',.9),modelArtifactSetSha256:'a'.repeat(64)};
 const b={...reviewed('artifact-b',.8),modelArtifactSetSha256:'b'.repeat(64)};
 const legacy=reviewed('artifact-legacy',.7);
 const grades=[receipt(a,1),receipt(b,0),receipt(legacy,1)],statuses=Object.fromEntries(grades.map(x=>[x.hash,'graded']));
 const summary=gradeRows(grades);
 assert.equal(summary.byHorizon[2].cancel,null);
 assert.equal(summary.byHorizon[2].modelVersions.length,1);
 assert.equal(summary.byHorizon[2].modelArtifactIdentities.length,3);
 const r=frozenReviewCapacity([a,b,legacy],grades,statuses);
 assert.equal(r.partitions.length,3);
 assert.equal(r.partitions.reduce((n,p)=>n+p.distinctFrozenFlights,0),3);
 assert.ok(conflictingFrozenHashes([a,{...a,modelArtifactSetSha256:b.modelArtifactSetSha256}]).has(a.hash));
 const mismatched=frozenReviewCapacity([a],[receipt({...a,modelArtifactSetSha256:b.modelArtifactSetSha256},1)],{[a.hash]:'graded'});
 assert.equal(mismatched.unmatchedGradeReceipts,1);
 assert.equal(mismatched.partitions[0].byHead.cancel.knownEvents,0);
 const invalid={...a,modelArtifactSetSha256:'invalid'};
 assert.equal(frozenReviewCapacity([invalid],[],{}).invalidModelArtifactRows,1);
 assert.equal(gradeRows([receipt(invalid,1)]).byHorizon[2].cancel,null);
});
test('grade receipt carries the frozen model digest instead of current runtime model',async()=>{
 const store=memoryStore(),bound={...matchedRecord,modelVersion:'old-saved-model',modelArtifactSetSha256:'c'.repeat(64)};
 await store.write('scores/2026-12-22.jsonl',JSON.stringify(bound)+'\n');
 await writeJson(store,'boards/2026-12-22/STL-1.json',{legs:[matchedLeg]});
 await createFeed({adb:{configured:true},store,now:()=>T+6*H,readTrips:()=>[],env:{},fetch:async()=>{throw Error('no network')}}).gradeAll();
 const [g]=await readJsonl(store,'grades/2026-12-22.jsonl');
 assert.equal(g.modelVersion,bound.modelVersion);assert.equal(g.modelArtifactSetSha256,bound.modelArtifactSetSha256);
});


test('append-before-done crash restores exact original grade without duplicate or refetch',async()=>{
 const store=memoryStore(),r={...matchedRecord,modelVersion:'v2'};
 await store.write('scores/2026-12-22.jsonl',JSON.stringify(r)+'\n');
 await writeJson(store,'boards/2026-12-22/STL-1.json',{legs:[matchedLeg]});
 const make=()=>createFeed({adb:{configured:true},store,now:()=>T+6*H,readTrips:()=>[],env:{},fetch:async()=>{throw Error('no network')}});
 const write=store.write.bind(store);
 store.write=async(p,v)=>{if(p==='grading/done.json')throw Error('simulated completion pointer crash');return write(p,v)};
 await assert.rejects(()=>make().gradeAll(),/completion pointer crash/);
 const original=await store.read('grades/2026-12-22.jsonl');
 assert.ok(original);assert.equal((await readJsonl(store,'grades/2026-12-22.jsonl')).length,1);
 store.write=write;await make().gradeAll();
 assert.equal(await store.read('grades/2026-12-22.jsonl'),original);
 assert.equal((await readJson(store,'grading/done.json'))[r.hash],'graded');
 const summary=await readJson(store,'grades/summary.json');
 assert.equal(summary.rawGradeRecords,1);assert.equal(summary.heldGradeReceiptHashes,0);
 assert.equal(summary.byHorizon[2].cancel.count,1);
});
test('conflicting retained grade or forged completion pointer cannot confer an observed outcome',async()=>{
 const store=memoryStore(),r={...matchedRecord,modelVersion:'v2'};
 await store.write('scores/2026-12-22.jsonl',JSON.stringify(r)+'\n');
 await writeJson(store,'boards/2026-12-22/STL-1.json',{legs:[matchedLeg]});
 const grade={...r,gradedAt:T+6*H,outcome:{cancel:0,material:0,dot:0}};
 const original=[grade,{...grade,outcome:{cancel:1,material:1,dot:1}}].map(JSON.stringify).join('\n')+'\n';
 await store.write('grades/2026-12-22.jsonl',original);
 const make=()=>createFeed({adb:{configured:true},store,now:()=>T+6*H,readTrips:()=>[],env:{},fetch:async()=>{throw Error('no network')}});
 await make().gradeAll();
 assert.equal(await store.read('grades/2026-12-22.jsonl'),original);
 assert.equal(Object.hasOwn(await readJson(store,'grading/done.json'),r.hash),false);
 let summary=await readJson(store,'grades/summary.json');
 assert.equal(summary.rawGradeRecords,2);assert.equal(summary.heldGradeReceiptHashes,1);
 assert.equal(summary.frozenOutcomeCoverage.byHorizon[2].gradedFlightHorizons,0);
 assert.equal(summary.byHorizon[2].cancel,null);
 store.files.delete('grades/2026-12-22.jsonl');
 await writeJson(store,'grading/done.json',{[r.hash]:'graded'});
 await make().gradeAll();summary=await readJson(store,'grades/summary.json');
 assert.equal(summary.heldGradeReceiptHashes,1);
 assert.equal(summary.frozenOutcomeCoverage.byHorizon[2].gradedFlightHorizons,0);
 assert.equal((await readJson(store,'grading/done.json'))[r.hash],'graded');
});
