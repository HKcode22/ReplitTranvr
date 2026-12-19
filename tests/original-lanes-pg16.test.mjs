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
 const {Pool}=pg,pool=new Pool({connectionString:url,max:4,connectionTimeoutMillis:4000});
 const source=n=>({manifestSha256:"a".repeat(64),
  expectedSourcePopulationQueryId:"c23e4567-e89b-42d3-a456-"+String(n).padStart(12,"0"),
  expectedSourceResponseSha256:"b".repeat(64)});
 const config=n=>({connect:()=>pool.connect(),permits:[source(n)],stop:()=>false});
 let start,release;
 const entered=new Promise(r=>{start=r}),gate=new Promise(r=>{release=r});
 try{
  const q=await pool.query("SELECT current_user AS r,has_table_privilege(current_user,'clean.flight_snapshots','INSERT') can_pre");
  assert.equal(q.rows[0].r,"phase5_fids_pre_writer_cd_ciuser01");
  const first=withPgOriginalSourceFence(config(1),async()=>{start();await gate;return "first-verified"});
  await entered;
  assert.deepEqual(await withPgOriginalSourceFence(config(1),async()=>{throw Error("same original incorrectly admitted")}),
   {status:"BUSY_BEFORE_CLAIM_NO_WRITE",writeAttempted:false});
  const independent=await withPgOriginalSourceFence(config(2),async()=> "other-verified");
  assert.equal(independent.status,"SOURCE_FENCE_VERIFIED_CALLBACK_FINISHED");
  assert.equal(independent.value,"other-verified");
  release();
  assert.equal((await first).value,"first-verified");
  const resumed=await withPgOriginalSourceFence(config(1),async()=> "fresh-different-task");
  assert.equal(resumed.value,"fresh-different-task");
 }finally{release?.();await pool.end()}
});
