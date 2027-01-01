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
