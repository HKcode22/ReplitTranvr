import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hourlyWatch} from "../scripts/uv022-hourly-watch.mjs";
import {plannedTimes} from "../scripts/uv022-collection-yield.mjs";

const root=process.cwd();
// An hour before the current cycle's first request, whatever its dates are.
const now=Math.min(...plannedTimes(root,2))-3600000;
const healthy={overdue:0,enrolledHorizons:["T-24h","T-6h"],published:30,asked:4,stored:4,empty:0,due:20,kept:18,six:12,uncertain:0,attested:11,matched:9,waiting:12};
// Answers by query, so each fault can be set on its own.
const boardsByHorizon=x=>["T-24h","T-6h"].map(horizon=>({horizon,stored:x.stored,first:new Date(now-9000000)}));
const client=(x,on=true)=>({query:async(sql,args)=>({rows:[
 sql.includes("GROUP BY q.horizon")?boardsByHorizon(x):
 sql.includes("GROUP BY task.horizon")?x.enrolledHorizons.map(horizon=>({horizon,due:5})):
 sql.includes("adb_phase6_authorization")?(on?{manifest_sha256:"a".repeat(64)}:undefined):
 sql.includes("int overdue")?{overdue:x.overdue}:
 sql.includes("GROUP BY q.airport_icao")?{airport:"WSSS",published:x.published,requested:0,stored:0}:
 sql.includes("GROUP BY horizon")?{horizon:"T-6h",enrolled:0,preserved:0}:
 sql.includes("empty_readable")?{empty_readable:true}:
 sql.includes("int asked")?{asked:x.asked,stored:x.stored,empty:x.empty,first:new Date(now-9000000)}:
 sql.includes("service_window_end_utc) last")?{first:new Date(now-5*3600000),last:new Date(now-3*3600000)}:
 sql.includes("int due")?{due:x.due,kept:x.kept,uncertain:x.uncertain,six:Date.parse(args[2])<now-6*3600000?x.waiting:x.six}:
 sql.includes("int attested")?{attested:x.attested}:
 sql.includes("int matched")?{matched:x.matched}:{units:0}].flat().filter(Boolean)})});
const run=(change={},options={attestationOn:true,outcomesOn:true})=>hourlyWatch({client:client({...healthy,...change}),root,now,...options});
const names=async change=>(await run(change)).problems.map(p=>p.problem);

test("a healthy few hours is quiet, and so is a cycle that is off",async()=>{
 const r=await run();
 assert.deepEqual([r.status,r.alarm,r.problems],["UV022_WATCH_CLEAR",false,[]]);
 assert.equal((await hourlyWatch({client:client(healthy,false),root,now})).status,"NO_CYCLE_ON");
});
test("each kind of loss is named within the hour",async()=>{
 assert.deepEqual(await names({overdue:3}),["REQUESTS_NOT_SENT"]);
 assert.deepEqual(await names({published:0}),["DAY_NOT_PUBLISHED"]);
 assert.deepEqual(await names({stored:3}),["ANSWERS_NOT_STORED"]);
 assert.deepEqual(await names({due:0,kept:0,six:0,waiting:0,enrolledHorizons:[]}),["NOTHING_ENROLLED","NOTHING_ENROLLED"]);
 // One silent horizon is named even while the other one records flights.
 assert.deepEqual((await run({enrolledHorizons:["T-6h"]})).problems,[{problem:"NOTHING_ENROLLED",count:0,of:4,horizon:"T-24h"}]);
 // A worker that never ran leaves records unfinished rather than marked missed.
 assert.deepEqual(await names({kept:2,six:2}),["RECORDS_MISSED"]);
 // One record with an unknown write result is reported, however small the run.
 assert.deepEqual(await names({uncertain:1}),["RECORD_WRITE_UNCERTAIN"]);
 assert.deepEqual(await names({due:1,kept:0,six:0,waiting:0,uncertain:1}),["RECORD_WRITE_UNCERTAIN"]);
 assert.deepEqual(await names({attested:0}),["RECORDS_NOT_ATTESTED"]);
 assert.deepEqual(await names({matched:0}),["NO_OUTCOME_MATCHED"]);
});
test("an empty answer from the provider is not a lost board, a missing one still is",async()=>{
 assert.deepEqual(await names({stored:3,empty:1}),[]);
 assert.deepEqual((await run({stored:2,empty:1})).problems,[{problem:"ANSWERS_NOT_STORED",count:1,of:3}]);
});
test("a few records, or a step that is switched off, raise nothing",async()=>{
 assert.deepEqual(await names({due:3,kept:0,six:0,waiting:0}),[]);
 assert.equal((await run({attested:0,matched:0},{})).alarm,false);
});

const yml=readFileSync(new URL("../.github/workflows/phase6-private-transport-two-login-readonly-manual.yml",import.meta.url),"utf8");
test("the wake starts the watch every hour, and the watch cannot spend or write",{skip:import.meta.url.includes("/.uv022-main/")},()=>{
 assert.match(yml,/\(\( 10#\$\(date -u \+%M\) < 20 \)\); then export UV022_HOURLY_WATCH_DUE=1/);
 const job=yml.split("\n  protected-branch-hourly-watch:")[1].split("\n  protected-branch-cycle-package:")[0];
 assert.match(job,/inputs\.confirm == 'UV022_HOURLY_WATCH_NO_PROVIDER'/);
 assert.ok(!job.includes("secrets.AERODATABOX_API_KEY")&&!job.includes("--apply")&&!job.includes("--clear"));
});

test("a report user that cannot read the receipts still reports, and says so",async()=>{
 const base=client({...healthy,stored:3}),asked=[];
 const denied={query:async(sql,args)=>{
  if(sql.includes("empty_readable"))return {rows:[{empty_readable:false}]};
  assert.ok(!sql.includes("phase5_http_non200_receipt_v39"),"read without permission");
  const r=await base.query(sql,args);
  return sql.includes("int asked")?{rows:r.rows.map(x=>({...x,empty:null}))}:r;
 }};
 const r=await hourlyWatch({client:denied,root,now,attestationOn:true,outcomesOn:true});
 assert.equal(r.lastTwoHours.boardsEmpty,"UNREADABLE");
 assert.deepEqual(r.problems.map(p=>p.problem),["ANSWERS_NOT_STORED"]);
});
