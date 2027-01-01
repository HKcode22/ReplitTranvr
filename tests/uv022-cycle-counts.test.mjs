import test from "node:test";
import assert from "node:assert/strict";
import {cycleCounts,splitOf} from "../scripts/uv022-cycle-counts.mjs";

test("counts keep every study day in its split and never drop an unmatched record",()=>{
 assert.deepEqual([1,20,21,25,26,31].map(splitOf),["train","train","validation","validation","test","test"]);
 const out=cycleCounts(
  [{day:21,slot:"HUB",airport:"KATL",horizon:"T-6h",planned:4,requested:3,stored:2}],
  [{day:21,slot:"HUB",airport:"KATL",horizon:"T-6h",enrolled:9,preserved:7,missed:2,quarantined:0,overdue:1},
   {day:null,slot:null,airport:null,horizon:"T-90m",enrolled:1,preserved:1,missed:0,quarantined:0}]);
 assert.equal(out.rows.length,2);
 assert.deepEqual(out.splits.validation,{planned:4,requested:3,stored:2,enrolled:9,preserved:7,missed:2,quarantined:0,overdue:1});
 assert.equal(out.splits.unknown.enrolled,1);
});


test("record cohort attribution matches original response and rejects ambiguous mapping",async()=>{
 const {RECORDS_SQL}=await import("../scripts/uv022-cycle-counts.mjs");
 assert.match(RECORDS_SQL,/GROUP BY population_query_id,response_hash HAVING count\(\*\)=1/);
 assert.match(RECORDS_SQL,/s\.response_hash=t\.source_response_sha256/);
 assert.match(RECORDS_SQL,/LEFT JOIN source/);
});
test("disposition reads a single read-only database snapshot",async()=>{
 const {readCurrentPreDisposition}=await import("../scripts/uv022-cycle-counts.mjs");
 const calls=[];const client={query:async(sql,args)=>{calls.push(sql);if(sql.includes("transaction_timestamp"))return {rows:[{manifest_sha256:"a".repeat(64),as_of:"2027-01-01T06:19:00Z"}]};if(sql.includes("phase5_cd_pre_task")){assert.equal(args[0],"a".repeat(64));return {rows:[]};}return {rows:[]};}};
 const result=await readCurrentPreDisposition(client);
 assert.equal(result.totals.enrolled,0);assert.match(calls[0],/REPEATABLE READ READ ONLY/);assert.equal(calls.at(-1),"COMMIT");
});
