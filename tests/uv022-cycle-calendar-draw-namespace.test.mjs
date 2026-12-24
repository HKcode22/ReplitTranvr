import {test} from "node:test";
import assert from "node:assert/strict";
import {buildCycleCalendarDrawNamespaceCandidate as build} from "../scripts/uv022-cycle-calendar-draw-namespace.mjs";
test("G11 existing calendar/draw keys and FK become cycle-scoped; no destructive cascade",()=>{
 const s=build("a".repeat(64),"b".repeat(64)).join("\n");
 assert.match(s,/PRIMARY KEY \(cycle_namespace,run_day_index\)/);
 assert.match(s,/UNIQUE \(cycle_namespace,budget_day_id\)/);
 assert.match(s,/UNIQUE \(cycle_namespace,run_day_index,slot_id\)/);
 assert.match(s,/FOREIGN KEY\(cycle_namespace,run_day_index\) REFERENCES clean.adb_phase6_calendar_day\(cycle_namespace,run_day_index\)/);
 assert.match(s,/calendar_hash='aaaaaaaa/);assert.match(s,/calendar_hash='bbbbbbbb/);
 assert.equal((s.match(/ALTER COLUMN cycle_namespace DROP DEFAULT/g)||[]).length,2);
 assert.doesNotMatch(s,/CASCADE|DROP TABLE|TRUNCATE|DELETE FROM|GRANT |COMMIT/);
});
test("G11 same or malformed reviewed calendar pins refuse",()=>{
 for(const x of ["a".repeat(64),"A".repeat(64),"x",null,"' OR true --"])assert.throws(()=>build("a".repeat(64),x),/DISTINCT_PINS/);
});
