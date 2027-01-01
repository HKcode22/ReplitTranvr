import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {ALARM_JOBS,WATCH_RUN,alarmCheckDue,findRaisedAlarms,watchStopped,readAlarmPages,completedWatchMissing} from "../scripts/uv022-alarm-to-owner.mjs";

const now=Date.parse("2027-01-01T05:31:00Z");
const api=(runs,jobs,ok=true)=>async url=>({ok,json:async()=>url.includes("/workflows/")?{workflow_runs:runs.map((r,i)=>({id:i+1,...r})),total_count:runs.length}:(()=>{const list=jobs[url.split("/runs/")[1].split("/")[0]];return {jobs:list.map((j,i)=>({id:i+1,...j})),total_count:list.length}})()});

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

test("watch history requires a recently completed watch, not merely a dispatch",async()=>{
 const run=(title,minutes)=>({display_title:title,status:"completed",conclusion:"success",run_started_at:new Date(now-(minutes+2)*60000).toISOString(),updated_at:new Date(now-minutes*60000).toISOString()});
 const ask=runs=>watchStopped({token:"t",now,fetcher:api(runs,{})});
 assert.equal(await ask([run(WATCH_RUN,50),run("UV022 UV022_OTHER",160)]),false);
 assert.equal(await ask([run(WATCH_RUN,170),run("UV022 UV022_OTHER",5)]),true);
 assert.equal(await ask([]),true);
 assert.equal(await ask([{...run(WATCH_RUN,5),status:"queued",conclusion:null}]),true);
});
test("each run is named by what it was asked to do",{skip:import.meta.url.includes("/.uv022-main/")},()=>{
 const yml=readFileSync(new URL("../.github/workflows/phase6-private-transport-two-login-readonly-manual.yml",import.meta.url),"utf8");
 assert.match(yml,/^run-name: UV022 \$\{\{ inputs\.confirm \}\}$/m);
});

const pageRows=(from,n)=>Array.from({length:n},(_,i)=>({id:from+i}));
const census=(pages,max=5,key="workflow_runs")=>readAlarmPages(async p=>pages[p-1],p=>p,key,max);
test("complete empty census",async()=>assert.deepEqual(await census([{workflow_runs:[],total_count:0}]),[]));
test("page two is included",async()=>assert.equal((await census([{workflow_runs:pageRows(1,100),total_count:101},{workflow_runs:pageRows(101,1),total_count:101}])).at(-1).id,101));
test("exact full page needs next page",async()=>assert.equal((await census([{workflow_runs:pageRows(1,100),total_count:100},{workflow_runs:[],total_count:100}])).length,100));
test("reject truncated scan",async()=>assert.rejects(census([{workflow_runs:pageRows(1,100),total_count:101}],1),/UNREADABLE/));
test("reject duplicate page",async()=>assert.rejects(census([{workflow_runs:pageRows(1,100),total_count:101},{workflow_runs:pageRows(100,1),total_count:101}]),/UNREADABLE/));
test("reject inconsistent census",async()=>assert.rejects(census([{workflow_runs:pageRows(1,1),total_count:2}]),/UNREADABLE/));
test("reject malformed ids",async()=>assert.rejects(census([{workflow_runs:[{id:"1"}],total_count:1}]),/UNREADABLE/));
test("job census independently bounded",async()=>assert.equal((await census([{jobs:pageRows(1,100),total_count:101},{jobs:pageRows(101,1),total_count:101}],5,"jobs")).length,101));
test("reject malformed payload",async()=>assert.rejects(census([{}]),/UNREADABLE/));

const ago=m=>new Date(now-m*60000).toISOString();
const watch=(m,extra={})=>({display_title:WATCH_RUN,status:"completed",conclusion:"success",run_started_at:ago(m+2),updated_at:ago(m),...extra});
for(const [name,rows,expected] of [
 ["healthy recent watch",[watch(10)],false],
 ["failed completed watch is heartbeat, failure separately alarmed",[watch(10,{conclusion:"failure"})],false],
 ["no history",[],true],
 ["queued does not satisfy heartbeat",[watch(10,{status:"queued",conclusion:null})],true],
 ["cancelled does not satisfy heartbeat",[watch(10,{conclusion:"cancelled"})],true],
 ["stale completed watch",[watch(150)],true],
 ["unrelated workflow",[watch(5,{display_title:"UV022 OTHER"})],true],
 ["future timestamp",[watch(-1)],true],
 ["invalid timestamp",[watch(5,{updated_at:"bad"})],true],
 ["inverted timestamp",[watch(5,{run_started_at:ago(4)})],true],
 ["old run finished recently",[watch(5,{run_started_at:ago(160)})],false],
 ["valid recent watch with pending peer",[watch(8),watch(2,{status:"queued"})],false]
])test(name,()=>assert.equal(completedWatchMissing(rows,now),expected));
test("a run arriving between pages does not make the census unreadable",async()=>
 assert.equal((await census([{workflow_runs:pageRows(1,100),total_count:101},{workflow_runs:pageRows(100,2),total_count:102}])).length,101));
