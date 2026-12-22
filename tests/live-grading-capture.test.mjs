import test from 'node:test';
import assert from 'node:assert/strict';
import {frozenOutcomeCoverage} from '../server/live/grading.mjs';
import {memoryStore,writeJson,readJson} from '../server/live/store.mjs';
import {createFeed} from '../server/live/feed.mjs';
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
