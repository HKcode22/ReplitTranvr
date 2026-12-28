import {test} from "node:test";
import assert from "node:assert/strict";
import {COVERAGE_SQL,summarizeCoverage} from "../scripts/uv022-coverage.mjs";

test("seen, enrolled and kept add up by airport, carrier and route",()=>{
 const row=(airport,carrier,destination,seen,enrolled,kept)=>({airport,carrier,destination,seen,enrolled,kept});
 const out=summarizeCoverage([row("WSSS","SIA","OMAA",3,2,1),row("WSSS","UAE","OMDB",1,0,0),row("OMAA","SIA","WSSS",5,5,5)]);
 assert.deepEqual(out.total,{seen:9,enrolled:7,kept:6});
 assert.deepEqual(out.byAirport,{OMAA:{seen:5,enrolled:5,kept:5},WSSS:{seen:4,enrolled:2,kept:1}});
 assert.deepEqual(out.byCarrier.SIA,{seen:8,enrolled:7,kept:6});
 assert.deepEqual(Object.keys(out.byRoute),["OMAA-WSSS","WSSS-OMAA","WSSS-OMDB"]);
});
test("only rows from board requests count as seen",()=>{
 assert.match(COVERAGE_SQL,/batch_id IS NULL AND population_role='requested_airport_primary'/);
});
test("the query only reads",()=>{
 assert.doesNotMatch(COVERAGE_SQL,/\b(insert|update|delete|truncate|alter|create|drop|grant)\b/i);
});
