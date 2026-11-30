import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {FENCE_OLD_MAIN,FENCE_ALLOWED_ACTOR_RUNS,FENCE_MANIFEST,FENCE_CALENDAR,FENCE_COUNTS_SQL,prewindowFenceTime,readPrewindowFenceDatabase,auditPrewindowFence} from "../scripts/v39_phase5b_prewindow_fence_owner.mjs";
const AT=Date.parse("2026-11-30T04:30:00Z"), iso=new Date(AT).toISOString();
const counts=()=>Object.fromEntries(["prepared","source_attempts","prearms","originals","other_attempts","private_indexes","private_packets","unresolved_stops"].map(k=>[k,0]));
const starts=["2026-11-30T16:00:00.000Z","2026-12-01T20:00:00.000Z","2026-12-02T00:00:00.000Z","2026-12-03T04:00:00.000Z"];
function dbFixture(change=()=>{}){
 const f={who:{db:"neondb",actor:"neondb_owner",login:"neondb_owner",ver:160005,ro:"on",replica:false,at:iso},auth:[{manifest_sha256:FENCE_MANIFEST,calendar_hash:FENCE_CALENDAR}],days:starts.map((s,i)=>({run_day_index:5+i,scheduled_start_utc:s,calendar_hash:FENCE_CALENDAR})),counts:counts(),after:iso,queries:[],rollbackFail:false};
 change(f);
 return {f,client:{async query(sql,args){
  f.queries.push(sql);
  if(sql==="BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"||sql.startsWith("SET LOCAL "))return {rows:[]};
  if(sql==="ROLLBACK"){if(f.rollbackFail)throw Error("network");return {rows:[]};}
  if(sql.startsWith("SELECT current_database()"))return {rows:[f.who]};
  if(sql.startsWith("SELECT manifest_sha256,calendar_hash"))return {rows:f.auth};
  if(sql.startsWith("SELECT run_day_index,scheduled_start_utc"))return {rows:f.days};
  if(sql===FENCE_COUNTS_SQL){assert.deepEqual(args,[FENCE_MANIFEST]);return {rows:[f.counts]};}
  if(sql==="SELECT clock_timestamp() at")return {rows:[{at:f.after}]};
  throw Error("unexpected SQL");
 }}};
}
test("T168 actual fence reader uses only one read-only snapshot and exact original calendar",async()=>{
 const {f,client}=dbFixture(),out=await readPrewindowFenceDatabase(client);
 assert.deepEqual(out.counts,counts());assert.equal(out.providerCalls,0);assert.equal(out.databaseWrites,0);
 assert.equal(f.queries.at(-1),"ROLLBACK");
});
for(const key of Object.keys(counts()))test("T168 no new pilot if prior "+key+" exists",async()=>{
 const {f,client}=dbFixture(f=>{f.counts[key]=1;});
 await assert.rejects(readPrewindowFenceDatabase(client),/PRIOR_CONSUMPTION_OR_CUSTODY/);
 assert.equal(f.queries.at(-1),"ROLLBACK");
});
for(const [name,change] of [["wrong owner",f=>f.who.actor="reader"],["wrong calendar",f=>f.days[0].calendar_hash="bad"],["wrong authorization",f=>f.auth=[]],["old read",f=>f.after=new Date(AT+61000).toISOString()],["rollback unknown",f=>f.rollbackFail=true]])test("T168 fail closed: "+name,async()=>{
 const {client}=dbFixture(change);await assert.rejects(readPrewindowFenceDatabase(client),/HOLD_P5B_PREWINDOW_FENCE_/);
});
const source="phase5-one-signed-day-source-child-dispatch.yml",post="phase5-one-signed-future-post-v0083-main-manual.yml";
function ghFixture(change=()=>{}){
 const runs=FENCE_ALLOWED_ACTOR_RUNS.map((x,i)=>({id:x.id,head_sha:x.headSha,head_branch:"main",path:".github/workflows/"+source,event:"workflow_dispatch",run_attempt:1,status:"completed",conclusion:"success",created_at:i===0?"2026-11-29T11:47:24Z":"2026-11-30T04:13:30Z",actor:{login:"HKcode22"},triggering_actor:{login:"HKcode22"}}));
 const step=(name,conclusion)=>({name,status:"completed",conclusion});
 const jobs=runs.map((run,i)=>({id:123+i,run_id:run.id,head_sha:run.head_sha,run_attempt:1,status:"completed",conclusion:"success",name:"exact-private-source-existing-one-get-child",steps:[step("Admission for real actor preflight ONLY (no paid capability)","success"),step("Reject unfinished release BEFORE accessing provider or SQL","skipped"),step("Authenticate real private PG***6 signed index and query, then ORIGINAL one-physical-GET child","skipped")]}));
 const f={runs,posts:[],jobs,main:FENCE_OLD_MAIN,db:{observedAtUtc:iso,counts:counts(),databaseReadOnly:true,databaseWrites:0,providerCalls:0},time:AT,reads:0};
 change(f);
 return {f,ports:{now:()=>f.time,readDatabase:async()=>f.db,get:async p=>{
  if(p==="user")return {login:"HKcode22"};
  if(p.endsWith("/git/ref/heads/main"))return {object:{sha:f.main}};
  if(p.includes("/workflows/"+source+"/runs?")){f.reads++;return {total_count:f.runs.length,workflow_runs:f.runs};}
  if(p.includes("/workflows/"+post+"/runs?"))return {total_count:f.posts.length,workflow_runs:f.posts};
  const jobRun=p.match(/\/runs\/(\d+)\/jobs\?/);if(jobRun){const rows=f.jobs.filter(j=>j.run_id===Number(jobRun[1]));return {total_count:rows.length,jobs:rows};}
  throw Error("unexpected GH read");
 }}};
}
test("T168 remote actor-only history permits a fence, never paid authority",async()=>{
 const {f,ports}=ghFixture(),out=await auditPrewindowFence(FENCE_OLD_MAIN,ports);
 assert.equal(out.status,"NO_PRIOR_PILOT_CONSUMPTION_OBSERVED_PREWINDOW_FENCE_REQUIRED");
 assert.equal(f.reads,2);assert.deepEqual(out.actorOnlyRunIds,[46258965012,46351875770]);assert.equal(out.oldCustodyRestored,false);assert.equal(out.oldProcessTerminationProven,false);assert.equal(out.phase6PaidGo,false);
});
for(const [name,change] of [["paid source step",f=>f.jobs[0].steps[2].conclusion="success"],["active prior run",f=>f.runs[0].status="in_progress"],["wrong original head",f=>f.runs[0].head_sha="a".repeat(40)],["wrong current actor-only head",f=>f.runs[1].head_sha="a".repeat(40)],["unknown actor",f=>f.runs[0].actor.login="other"],["missing known actor run",f=>f.runs.pop()],["extra source actor run",f=>f.runs.push({...f.runs[1],id:49999999999})],["main drift",f=>f.main="a".repeat(40)],["paid reservation",f=>f.db.counts.other_attempts=1],["stale evidence",f=>f.db.observedAtUtc=new Date(AT-1).toISOString()],["unsafe original clock",f=>f.time=Date.parse("2026-11-30T08:10:00Z")]])test("T168 remote fence refuses "+name,async()=>{
 const {ports}=ghFixture(change);await assert.rejects(auditPrewindowFence(FENCE_OLD_MAIN,ports),/HOLD_P5B_PREWINDOW_FENCE_/);
});
test("T168 original prearm boundaries agree in JS and Bash, with no shifted window",()=>{
 const script=readFileSync(new URL("../scripts/v39_phase5b_source_only_successor_owner.sh",import.meta.url),"utf8"),fn=script.slice(script.indexOf("prewindow_fence_time(){"),script.indexOf("# Check all explicit scopes"));
 for(const [time,ok] of [["2026-11-29T20:04:59Z",false],["2026-11-29T20:05:00Z",true],["2026-11-30T08:09:59Z",true],["2026-11-30T08:10:00Z",false],["2026-11-30T22:24:59Z",false],["2026-11-30T22:25:00Z",true],["2026-12-01T15:49:59Z",true],["2026-12-01T15:50:00Z",false]]){
  assert.equal(prewindowFenceTime(Date.parse(time)),ok);
  if(process.platform==="linux"){const x=spawnSync("bash",["-c",fn+'\nprewindow_fence_time "$1"',"bash",String(Date.parse(time)/1000)],{encoding:"utf8"});assert.equal(x.status,ok?0:1,x.stderr);}
 }
});
test("T168 actual shell refuses stale or nonzero receipt at final cutover boundary",{skip:process.platform!=="linux"},async()=>{
 const {ports}=ghFixture(),receipt=await auditPrewindowFence(FENCE_OLD_MAIN,ports);
 const script=readFileSync(new URL("../scripts/v39_phase5b_source_only_successor_owner.sh",import.meta.url),"utf8"),fn=script.slice(script.indexOf("prewindow_fence_time(){"),script.indexOf("# Check all explicit scopes"));
 const check=(j,head,sec)=>spawnSync("bash",["-c",fn+'\nprewindow_fence_receipt_ok "$1" "$2" "$3"',"bash",JSON.stringify(j),head,String(sec)],{encoding:"utf8"});
 assert.equal(check(receipt,FENCE_OLD_MAIN,AT/1000).status,0);
 assert.equal(check(receipt,FENCE_OLD_MAIN,AT/1000+61).status,1);
 assert.equal(check({...receipt,counts:{...receipt.counts,prepared:1}},FENCE_OLD_MAIN,AT/1000).status,1);
 assert.equal(check(receipt,"a".repeat(40),AT/1000).status,1);
});
