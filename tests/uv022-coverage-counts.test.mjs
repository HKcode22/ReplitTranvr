import test from "node:test";
import assert from "node:assert/strict";
import {coverageCounts} from "../scripts/uv022-coverage-counts.mjs";

test("counts records, labelled and excluded by any grouping; missing fields are UNKNOWN, not dropped",()=>{
 const rows=[
  {horizon:"T-6h",split:"train",label:1},
  {horizon:"T-6h",split:"train",label:null},
  {horizon:"T-6h",split:"test",label:0,excluded:"UNVERIFIED"},
  {horizon:"T-24h",split:"train",label:null,region:"Europe"}];
 assert.deepEqual(coverageCounts(rows,["horizon","split"]),{
  "T-24h|train":{records:1,labelled:0,excluded:0},
  "T-6h|test":{records:1,labelled:0,excluded:1},
  "T-6h|train":{records:2,labelled:1,excluded:0}});
 assert.deepEqual(coverageCounts(rows,["region"]),{
  "Europe":{records:1,labelled:0,excluded:0},
  "UNKNOWN":{records:3,labelled:1,excluded:1}});
});
