import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {ALARM_JOBS,WATCH_RUN,alarmCheckDue,findRaisedAlarms,watchStopped} from "../scripts/uv022-alarm-to-owner.mjs";

const now=Date.parse("2027-01-01T05:31:00Z");
const api=(runs,jobs,ok=true)=>async url=>({ok,json:async()=>url.includes("/workflows/")?{workflow_runs:runs}:{jobs:jobs[url.split("/runs/")[1].split("/")[0]]}});

test("a failed watch or daily report is found; other failures are not alarms",async()=>{
 const found=await findRaisedAlarms({token:"t",now,fetcher:api([{id:1},{id:2}],{
  1:[{name:"protected-branch-hourly-watch",conclusion:"failure"},{name:"protected-branch-draw",conclusion:"skipped"}],
  2:[{name:"protected-branch-current-later-pre",conclusion:"failure"}]})});
 assert.deepEqual(found,[{alarm:"protected-branch-hourly-watch",run:1}]);
 assert.deepEqual(await findRaisedAlarms({token:"t",now,fetcher:api([],{})}),[]);
});
test("not being able to look fails the check",async()=>{
 await assert.rejects(findRaisedAlarms({token:"t",now,fetcher:api([],{},false)}),/UV022_ALARM_CHECK_UNREADABLE/);
});
test("one pass an hour",()=>{
 const due=m=>alarmCheckDue(Date.UTC(2027,0,1,5,m));
 assert.deepEqual([0,29,30,39,40].map(due),[false,false,true,true,false]);
});
test("the alarm jobs exist and the check runs inside the owner-started wake",{skip:import.meta.url.includes("/.uv022-main/")},()=>{
 const yml=readFileSync(new URL("../.github/workflows/phase6-private-transport-two-login-readonly-manual.yml",import.meta.url),"utf8");
 for(const job of ALARM_JOBS)assert.ok(yml.includes("\n  "+job+":"),job);
 const job=yml.split("\n  uv022-alarm-to-owner:")[1].split(/\n  [a-z][a-z0-9-]+:\n/)[0];
 assert.match(job,/inputs\.confirm == 'UV022_BRANCH_ONE_WAKE_NO_PROVIDER'/);
 assert.ok(!job.includes("secrets."));
});

test("a watch that stops running is noticed, once named runs are old enough to judge",async()=>{
 const run=(title,minutes)=>({display_title:title,created_at:new Date(now-minutes*60000).toISOString()});
 const ask=runs=>watchStopped({token:"t",now,fetcher:api(runs,{})});
 assert.equal(await ask([run(WATCH_RUN,50),run("UV022 UV022_OTHER",160)]),false);
 assert.equal(await ask([run(WATCH_RUN,170),run("UV022 UV022_OTHER",5)]),true);
 // Just released: no named run is old enough yet.
 assert.equal(await ask([run("UV022 UV022_OTHER",30),run("UV022 branch-only manual execution (STOP DEFAULT)",170)]),false);
});
test("each run is named by what it was asked to do",{skip:import.meta.url.includes("/.uv022-main/")},()=>{
 const yml=readFileSync(new URL("../.github/workflows/phase6-private-transport-two-login-readonly-manual.yml",import.meta.url),"utf8");
 assert.match(yml,/^run-name: UV022 \$\{\{ inputs\.confirm \}\}$/m);
});
