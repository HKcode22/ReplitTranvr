import test from "node:test";
import assert from "node:assert/strict";
import {readContentReport} from "../scripts/uv022-content-report.mjs";

const client=rows=>({query:async sql=>({rows:[sql.includes("to_regclass")?{x:rows!==null}:rows]})});

test("the content report gives counts and shares, never a code",async()=>{
 const out=await readContentReport(client({rows:10,airports:2,airlines:5,destinations:30,days:3,window_start_hours:4,departures:200,revised:30,late:20,cancelled:4}),"2027-01-06T00:00:00.000Z");
 assert.equal(out.lateShare,0.1);
 assert.equal(out.cancelledShare,0.02);
 assert.ok(Object.entries(out).every(([k,v])=>typeof v==="number"||["status","sinceUtc"].includes(k)));
});

test("an empty or missing history table is said plainly",async()=>{
 assert.equal((await readContentReport(client(null),"x")).status,"UV022_CONTENT_REPORT_NO_HISTORY_TABLE");
 const empty=await readContentReport(client({rows:0,departures:0,revised:0,late:0,cancelled:0}),"x");
 assert.equal(empty.lateShare,null);
});
