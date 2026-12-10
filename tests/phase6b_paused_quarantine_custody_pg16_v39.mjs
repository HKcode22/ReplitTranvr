import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import pg from "pg";
test("C009/F026 exact custody SQL distinguishes terminal quarantine from live lease, snapshot and retention in disposable PG16",async()=>{
 const expected="postgresql://postgres:postgres@127.0.0.1:5432/neondb?sslmode=disable";
 assert.equal(process.env.P6_SCOPE_DISPOSABLE_PG16,"1");
 assert.equal(process.env.DATABASE_URL,expected);
 assert.equal(process.env.V39_PHASE6_PROCESS_ARMED,"0");
 for(const k of ["AERODATABOX_API_KEY","RAPIDAPI_KEY","AERODATABOX_WEBHOOK_SECRET","V39_DATABASE_RUNTIME_URL"])assert.equal(process.env[k]??"","");
 const c=new pg.Client({connectionString:expected,connectionTimeoutMillis:5000});
 await c.connect();
 try{
  await c.query("BEGIN");
  const v=await c.query("SELECT current_setting('server_version_num')::int v");
  assert.ok(v.rows[0].v>=160000&&v.rows[0].v<170000);
  await c.query("CREATE TEMP TABLE phase5_cd_pre_task_v39 (manifest_sha256 text,flight_instance_id text,horizon text,state text,prediction_cutoff_utc timestamptz,source_expires_at_utc timestamptz,lease_owner text,lease_generation bigint,lease_until_utc timestamptz,first_write_started_at_utc timestamptz,verified_snapshot_id bigint,verified_at_utc timestamptz,verified_receipt_sha256 text,source_population_query_id text,source_response_sha256 text)");
  await c.query("CREATE TEMP TABLE flight_snapshots (id bigint,flight_instance_id text,horizon text,population_query_id text,fids_response_hash text,created_at timestamptz,prediction_cutoff_utc timestamptz,prediction_state text)");
  const m="a".repeat(64);
  const add=async(id,{expiry=60,cutoff=-20,lease=-10,write=-30,owner="worker",generation=1,manifest=m,ref=null,proof=null}={})=>c.query(
   "INSERT INTO pg_temp.phase5_cd_pre_task_v39 SELECT $1,$2,'T-90m','QUARANTINED',transaction_timestamp()+$3::int*interval '1 minute',transaction_timestamp()+$4::int*interval '1 minute',$5,$6,transaction_timestamp()+$7::int*interval '1 minute',transaction_timestamp()+$8::int*interval '1 minute',$9,NULL,$10,'q','hash'",
   [manifest,id,cutoff,expiry,owner,generation,lease,write,ref,proof]);
  await add("live");await add("expired",{expiry:-1});await add("active-lease",{lease:10});
  await add("future-cutoff",{cutoff:10});await add("no-write",{write:null});
  await add("late-start",{write:-15});await add("no-owner",{owner:null});await add("generation-zero",{generation:0});
  await add("snapshot");await add("ref",{ref:9});await add("proof",{proof:"present"});await add("other-manifest",{manifest:"b".repeat(64)});
  await c.query("INSERT INTO pg_temp.flight_snapshots VALUES (9,'snapshot','T-90m','q','hash',transaction_timestamp()-interval '30 minutes',transaction_timestamp()-interval '20 minutes','PRE_DEPARTURE')");
  const src=readFileSync(new URL("../scripts/v39_phase5b_owner_source_to_pre_funnel_readonly.cjs",import.meta.url),"utf8");
  const anchor="const tasks=await c.query(`",end="`,[m]);",i=src.indexOf(anchor),j=src.indexOf(end,i);
  assert.ok(i>=0&&j>i&&src.indexOf(anchor,i+1)===-1);
  // Execute the production SELECT text unchanged except for temp-schema qualification.
  const sql=src.slice(i+anchor.length,j).replaceAll("clean.","pg_temp.");
  const rows=(await c.query(sql,[m])).rows;
  assert.equal(rows.length,1);
  assert.deepEqual(rows[0],{horizon:"T-90m",state:"QUARANTINED",tasks:11,tasks_with_snapshot_ref:1,linked_cutoff_safe_verified:0,quarantined_expired_isolated:1,quarantined_live_source_isolated:1});
  // Future source expiry changes classification only, never creates a verified PRE.
  const unchanged=await c.query("SELECT count(*)::int n FROM pg_temp.phase5_cd_pre_task_v39 WHERE state='QUARANTINED'");
  assert.equal(unchanged.rows[0].n,12);
 }finally{await c.query("ROLLBACK").catch(()=>{});await c.end();}
});
