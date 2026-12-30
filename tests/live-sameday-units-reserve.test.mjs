import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sameDayLaneOpen, sameDayCachedBoardFresh } from '../server/live/experiment.mjs';

// Dec 30 (Karim: always keep units left): the same-day 2 h lane pauses once the run's units left
// under its total cap reach the reserve, so the watched flights keep what is left.
test('the lane runs while the day and the run both have room', () => {
  assert.equal(sameDayLaneOpen({ spentToday: 5000, spentTotal: 20000, dailyCap: 13000, experimentCap: 50000 }), true);
});

test('the lane pauses at 70% of the daily cap, as before', () => {
  assert.equal(sameDayLaneOpen({ spentToday: 9100, spentTotal: 20000, dailyCap: 13000, experimentCap: 50000 }), false);
});

test('the lane pauses once 2,000 or fewer units are left under the run cap', () => {
  assert.equal(sameDayLaneOpen({ spentToday: 100, spentTotal: 48000, dailyCap: 13000, experimentCap: 50000 }), false);
  assert.equal(sameDayLaneOpen({ spentToday: 100, spentTotal: 47999, dailyCap: 13000, experimentCap: 50000 }), true);
});

test('a chosen reserve replaces the default, and 0 keeps only the run cap', () => {
  assert.equal(sameDayLaneOpen({ spentToday: 0, spentTotal: 45000, dailyCap: 13000, experimentCap: 50000, stopUnitsLeft: 6000 }), false);
  assert.equal(sameDayLaneOpen({ spentToday: 0, spentTotal: 49999, dailyCap: 13000, experimentCap: 50000, stopUnitsLeft: 0 }), true);
});

test('unreadable numbers close the lane', () => {
  assert.equal(sameDayLaneOpen({ spentToday: NaN, spentTotal: 0, dailyCap: 13000, experimentCap: 50000 }), false);
});

test('the supervisor asks this check before each lane batch', () => {
  const src = readFileSync(new URL('../scripts/live-experiment.mjs', import.meta.url), 'utf8');
  assert.match(src, /sameDayLaneOpen\(\{ spentToday: laneSpent\.byDay\[today\(\)\] \?\? 0, spentTotal: laneSpent\.total \?\? 0/);
  assert.match(src, /LIVE_SAMEDAY_STOP_UNITS_LEFT/);
});

test('same-day cached boards refuse future, wrong-scope and malformed original receipt clocks',()=>{
 const T=Date.parse('2026-12-29T18:00:00Z');
 const args={airport:'STL',date:'2026-12-29',half:1,now:T,maxAgeMs:30*60_000};
 const row={airport:'STL',date:'2026-12-29',half:1,pulledAt:T-60_000,
   responseShapeQualified:true,responseAirportScopeQualified:true,
   legs:[{key:'AA123|STL|2026-12-29',seenAt:T-60_000}]};
 assert.equal(sameDayCachedBoardFresh(row,{...args,source:'feed'}),true);
 assert.equal(sameDayCachedBoardFresh({...row,pulledAt:T-31*60_000,
   legs:[{seenAt:T-31*60_000}]},{...args,source:'feed'}),false);
 assert.equal(sameDayCachedBoardFresh(null,{...args,source:'feed'}),false);
 assert.equal(sameDayCachedBoardFresh(undefined,{...args,source:'sameday'}),false);
 const invalid=[
  {...row,pulledAt:T+1}, {...row,airport:'ORD'},
  {...row,date:'2026-12-30'}, {...row,half:0},
  {...row,pulledAt:NaN},
  {...row,responseShapeQualified:false},
  {...row,responseAirportScopeQualified:false},
  {...row,legs:[{seenAt:T}]},
  {...row,legs:[{seenAt:T+1}]},
  {...row,legs:[{seenAt:null}]},
  {...row,legs:null}];
 for(const bad of invalid){
   assert.throws(()=>sameDayCachedBoardFresh(bad,{...args,source:'feed'}),/SAME_DAY_BOARD_SOURCE_HOLD/);
 }
 const own={airport:'STL',date:'2026-12-29',half:1,pulledAt:T-60_000,
   legs:[{seenAt:T-60_000}]};
 assert.equal(sameDayCachedBoardFresh(own,{...args,source:'sameday'}),true);
 assert.throws(()=>sameDayCachedBoardFresh(own,{...args,source:'feed'}),/SAME_DAY_BOARD_SOURCE_HOLD/);
 assert.throws(()=>sameDayCachedBoardFresh(row,{...args,source:'other'}),/SAME_DAY_BOARD_SOURCE_HOLD/);
 assert.throws(()=>sameDayCachedBoardFresh(row,{...args,now:NaN,source:'feed'}),/SAME_DAY_BOARD_SOURCE_HOLD/);
 assert.throws(()=>sameDayCachedBoardFresh(row,{...args,date:'2026-02-30',source:'feed'}),/SAME_DAY_BOARD_SOURCE_HOLD/);
});
test('same-day lane checks exact feed and its own cached board scope before paid fallback',()=>{
 const source=readFileSync(new URL('../scripts/live-experiment.mjs',import.meta.url),'utf8');
 assert.ok(source.includes("sameDayCachedBoardFresh(r,{airport:apt,date,half:Number(half),"));
 assert.ok(source.includes("if (fresh(feedRec,'feed'))"));
 assert.ok(source.includes("if (fresh(rec,'sameday'))"));
 const lane=source.slice(source.indexOf('async function sameDayPick() {'));
 assert.ok(lane.indexOf("if (fresh(feedRec,'feed'))")<lane.indexOf('const r = await adb.board(apt,'));
 assert.ok(source.includes('SAME_DAY_BOARD_MAX_AGE'));
});
