import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import {withPgOriginalSourceFence} from "../server/collection/original-lanes.mjs";
const name="UV022_SOURCE_FENCE_PG16_FIXTURE";
const active=process.env[name]==="1";
test("C+D/P0 real disposable restricted PostgreSQL sessions isolate cross-GitHub source", {skip:!active},async()=>{
 const url="postgresql://phase5_fids_pre_writer_cd_ciuser01:ci-only@localhost:5432/neondb?sslmode=disable";
 assert.equal(process.env.P5_CD_CI_WRITER_URL,url);
 assert.equal(process.env.GITHUB_ACTIONS,"true");
 assert.equal(process.env.V39_PHASE6_PROCESS_ARMED,"0");
 assert.equal(process.env.ADB_AUTO_COLLECT,"0");
 for(const x of ["AERODATABOX_API_KEY","RAPIDAPI_KEY","AERODATABOX_WEBHOOK_SECRET"])assert.ok(!process.env[x]);
 const {Pool}=pg,pool=new Pool({connectionString:url,max:4,connectionTimeoutMillis:4000,query_timeout:12000});
 const source=n=>({manifestSha256:"a".repeat(64),
  expectedSourcePopulationQueryId:"c23e4567-e89b-42d3-a456-"+String(n).padStart(12,"0"),
  expectedSourceResponseSha256:"b".repeat(64)});
 const config=n=>({connect:()=>pool.connect(),permits:[source(n)],stop:()=>false});
 let start,release,first;
 const entered=new Promise(r=>{start=r}),gate=new Promise(r=>{release=r});
 // Fail on checkout or lock failure instead of waiting for an absent signal.
 const waitEntered=(entry,holder)=>Promise.race([
  entry,holder.then(()=>{throw Error("CI_SOURCE_FENCE_HOLDER_DID_NOT_ENTER")})
 ]);
 try{
  const q=await pool.query("SELECT current_user AS r,has_table_privilege(current_user,'clean.flight_snapshots','INSERT') can_pre");
  assert.equal(q.rows[0].r,"phase5_fids_pre_writer_cd_ciuser01");
  first=withPgOriginalSourceFence(config(1),async()=>{start();await gate;return "first-verified"});
  await waitEntered(entered,first);
  assert.deepEqual(await withPgOriginalSourceFence(config(1),async()=>{throw Error("same original incorrectly admitted")}),
   {status:"BUSY_BEFORE_CALLBACK_NO_WRITE",writeAttempted:false});
  const independent=await withPgOriginalSourceFence(config(2),async()=> "other-verified");
  assert.equal(independent.status,"SOURCE_FENCE_VERIFIED_CALLBACK_FINISHED");
  assert.equal(independent.value,"other-verified");
  release();
  assert.equal((await first).value,"first-verified");
  const resumed=await withPgOriginalSourceFence(config(1),async()=> "fresh-different-task");
  assert.equal(resumed.value,"fresh-different-task");
  // A multi-source attempt must release source 1 when source 2 is busy.
  let enteredSecond,releaseSecond;
  const secondEntered=new Promise(r=>{enteredSecond=r});
  const secondGate=new Promise(r=>{releaseSecond=r});
  const second=withPgOriginalSourceFence(config(2),async()=>{
   enteredSecond();await secondGate;return "second-verified";
  });
  try{
   await waitEntered(secondEntered,second);
   let attempted=false;
   const mixed=await withPgOriginalSourceFence({
    connect:()=>pool.connect(),permits:[source(2),source(1)],stop:()=>false
   },async()=>{attempted=true});
   assert.deepEqual(mixed,{status:"BUSY_BEFORE_CALLBACK_NO_WRITE",writeAttempted:false});
   assert.equal(attempted,false);
   assert.equal((await withPgOriginalSourceFence(config(1),async()=>"free")).value,"free");
   // STOP after acquiring the first key also releases it.
   let checks=0;
   const stopped=await withPgOriginalSourceFence({
    connect:()=>pool.connect(),permits:[source(2),source(1)],stop:()=>++checks===3
   },async()=>{throw Error("STOP callback invoked")});
   assert.deepEqual(stopped,{status:"STOPPED_BEFORE_SOURCE_FENCE",writeAttempted:false});
   assert.equal((await withPgOriginalSourceFence(config(1),async()=>"free-after-stop")).value,"free-after-stop");
  }finally{releaseSecond();await second}
 }finally{release?.();if(first)await Promise.allSettled([first]);await pool.end()}
});

// P0 cross-GitHub feasibility: distinct OS processes, same disarmed PG16
// server and signed-source lock namespace. This does not imitate Github
// scheduling, actual code release, roles, provider rights, or live admission.
test("C+D/P0 two independent Node processes cannot enter the same FIDS original", {skip:!active,timeout:25000},async()=>{
 const {fork}=await import("node:child_process");
 const children=[];
 const launch=mode=>{
  const child=fork(new URL("./original-lanes-pg16-child.mjs",import.meta.url),[mode],{
   env:{...process.env},execArgv:[],stdio:["ignore","ignore","pipe","ipc"]
  });
  children.push(child);
  // IPC can close after a successful child receipt but before the send
  // callback runs. Keep an error listener through cleanup.
  child.on("error",()=>{});
  // Drain bounded private CI stderr without publishing a connection URL.
  child.stderr?.on("data",()=>{});
  return child;
 };
 const next=(child,expected)=>new Promise((resolve,reject)=>{
  let settled=false;
  const end=(error,msg)=>{
   if(settled)return;settled=true;clearTimeout(timer);
   child.off("message",message);child.off("exit",exit);child.off("error",errorEvent);
   if(error)reject(error);else resolve(msg);
  };
  const message=msg=>end(msg?.type===expected?null:Error("CI_SOURCE_FENCE_UNEXPECTED_CHILD_MESSAGE_"+String(msg?.type)),msg);
  const exit=()=>end(Error("CI_SOURCE_FENCE_CHILD_EXIT_BEFORE_"+expected));
  const errorEvent=()=>end(Error("CI_SOURCE_FENCE_CHILD_ERROR"));
  const timer=setTimeout(()=>end(Error("CI_SOURCE_FENCE_CHILD_TIMEOUT_"+expected)),6500);
  child.on("message",message);child.on("exit",exit);child.on("error",errorEvent);
 });
 let held;
 try{
  held=launch("HOLD");
  assert.equal((await next(held,"ENTERED")).type,"ENTERED");
  const busy=launch("BUSY");
  assert.deepEqual(await next(busy,"BUSY"),{type:"BUSY",attempted:false});
  const peer=launch("OTHER");
  assert.deepEqual(await next(peer,"FINISHED"),{
   type:"FINISHED",status:"SOURCE_FENCE_VERIFIED_CALLBACK_FINISHED",value:"OTHER"
  });
  const finished=next(held,"FINISHED");
  held.send({type:"RELEASE"},error=>{if(error)held.emit("error",error)});
  assert.deepEqual(await finished,{
   type:"FINISHED",status:"SOURCE_FENCE_VERIFIED_CALLBACK_FINISHED",value:"HOLD"
  });
 }finally{
  // RELEASE is sent once above. On any failure, terminating the process
  // closes its PostgreSQL session and releases the advisory lock.
  for(const child of children)if(child.exitCode===null&&!child.killed)child.kill();
 }
});
