import {test} from "node:test";
import assert from "node:assert/strict";
import {evaluateFreshness,FRESHNESS_SQL} from "../server/collection/freshness.mjs";
const policy={firstRunDayStartUtc:"2027-01-02T00:00:00.000Z",serviceEndUtc:"2027-02-02T00:00:00.000Z",minAttemptsPerDay:1,dayGraceHours:6,maxGapHours:30,maxConsecutiveMissedDays:2};
const d=i=>Date.parse("2027-01-02T00:00:00.000Z")+i*86400000;
const rows=(n,skip=[])=>Array.from({length:n},(_,i)=>skip.includes(i)?{run_day_index:i,attempts:0,last_committed_at_utc:null}:{run_day_index:i,attempts:40,last_committed_at_utc:new Date(d(i)+3600000*12).toISOString()});
test("healthy: every judged day has attempts and a recent commit",()=>{
 const r=evaluateFreshness({nowMs:d(5)+3600000*20,rows:rows(6),policy});
 assert.equal(r.status,"FRESH_OK");assert.deepEqual(r.missedDays,[]);assert.equal(r.paidGo,false);
});
test("one missed day degrades; two consecutive alert; a gap in the middle is named",()=>{
 const a=evaluateFreshness({nowMs:d(5)+3600000*8,rows:rows(5,[2]),policy});
 assert.equal(a.status,"DEGRADED_WARN");assert.deepEqual(a.missedDays,[2]);
 const b=evaluateFreshness({nowMs:d(5)+3600000*8,rows:rows(5,[2,3]),policy});
 assert.equal(b.status,"STALE_ALERT");assert.ok(b.reasons.includes("CONSECUTIVE_MISSED_DAYS"));
 const c=evaluateFreshness({nowMs:d(5)+3600000*8,rows:rows(5,[1,3]),policy});
 assert.equal(c.status,"DEGRADED_WARN");
});
test("a day inside the grace period is not judged yet; silence for more than the gap alerts",()=>{
 const early=evaluateFreshness({nowMs:d(3)+3600000*3,rows:rows(3),policy});
 assert.equal(early.status,"FRESH_OK");
 const silent=evaluateFreshness({nowMs:d(4)+3600000*1,rows:rows(2),policy});
 assert.ok(silent.reasons.includes("NO_RECENT_COMMIT"));assert.equal(silent.status,"STALE_ALERT");
 const none=evaluateFreshness({nowMs:d(2),rows:[],policy});
 assert.ok(none.reasons.includes("NO_RECENT_COMMIT"));
});
test("outside the service window and malformed input never alert or throw wrongly",()=>{
 const before=evaluateFreshness({nowMs:d(-3),rows:[],policy});assert.equal(before.status,"FRESH_OK");
 const after=evaluateFreshness({nowMs:d(40),rows:rows(31),policy});assert.equal(after.status,"FRESH_OK");
 assert.throws(()=>evaluateFreshness({nowMs:d(3),rows:[{run_day_index:0,attempts:1,last_committed_at_utc:null},{run_day_index:0,attempts:1,last_committed_at_utc:null}],policy}),/ROW_SHAPE/);
 assert.throws(()=>evaluateFreshness({nowMs:d(3),rows:[],policy:{...policy,maxGapHours:0}}),/POLICY_BOUNDS/);
 assert.throws(()=>evaluateFreshness({nowMs:d(3),rows:[{run_day_index:0,attempts:1,last_committed_at_utc:"yesterday"}],policy}),/ROW_TIME/);
});
test("probe SQL is read-only, parameterized by manifest, and touches no write verb",()=>{
 assert.match(FRESHNESS_SQL,/^SELECT /);assert.ok(FRESHNESS_SQL.includes("$1"));
 assert.equal(/\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|TRUNCATE|GRANT)\b/i.test(FRESHNESS_SQL),false);
});
