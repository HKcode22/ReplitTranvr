// The owner's data audit against a real database with one made-up record.
// Creates and drops its own database beside UV022_TEST_DATABASE_URL.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import pg from "pg";
import {audit} from "../scripts/uv022-owner-data-audit.mjs";
import {markUnverified} from "../scripts/uv022-owner-mark-unverified.mjs";
import {boardFeatures,airportFeatures,updateAgeFeatures,readingAgeFeatures,boundedFeatures,loadExtendedParts,joinRegistries} from "../server/collection/extended-features.mjs";

const url=process.env.UV022_TEST_DATABASE_URL;
assert.ok(url,"UV022_TEST_DATABASE_URL is not set");
const admin=new pg.Client({connectionString:url});await admin.connect();
const NAME="uv022_owner_audit_probe",own=new URL(url);own.pathname="/"+NAME;
await admin.query("CREATE DATABASE "+NAME);
const c=new pg.Client({connectionString:own.href});
try{
 await c.connect();
 for(const sql of ["CREATE SCHEMA clean","CREATE SCHEMA phase7_private","CREATE SCHEMA uv022_research",
  "CREATE TABLE phase7_private.pre_fragment_v39(row_id int,horizon text,packet_bytes bytea)",
  "CREATE TABLE phase7_private.pre_source_link_v39(row_id int,snapshot_id int)",
  "CREATE TABLE clean.flight_snapshots(id int,flight_instance_id text,horizon text)",
  "CREATE TABLE clean.phase5_cd_pre_task_v39(manifest_sha256 text,flight_instance_id text,horizon text,state text,verified_receipt_sha256 text,prediction_cutoff_utc timestamptz,source_population_query_id text,source_response_sha256 text)",
  "CREATE TABLE clean.fids_query_response(population_query_id text,response_hash text,available_at timestamptz,raw_payload jsonb)",
  "CREATE TABLE clean.phase5_fids_original_binding_v39(population_query_id text,response_hash text,manifest_sha256 text,decoded_original_body_sha256 text,reservation_sha256 text)",
  "CREATE TABLE clean.phase5_fids_physical_attempt_v39(reservation_sha256 text)",
  "CREATE TABLE clean.flight_population(population_query_id text,canonical_flight_instance_id text,population_role text,dep_airport_icao text,arr_airport_icao text,flight_number text,dep_scheduled_utc timestamptz)",
  "CREATE TABLE uv022_research.extended_feature(release_row_id text,features jsonb)",
  "CREATE TABLE clean.adb_phase6_authorization(singleton_key bool,enabled bool,manifest_sha256 text)",
  "INSERT INTO clean.adb_phase6_authorization VALUES(true,true,'m')"])await c.query(sql);
 const flight={number:"UA 001",codeshareStatus:"IsOperator",airline:{icao:"UAL"},
  departure:{scheduledTime:{utc:"2027-01-02 16:00Z",local:"2027-01-02 08:00-08:00"},gate:"12"},
  arrival:{airport:{icao:"KJFK"},scheduledTime:{utc:"2027-01-02 21:00Z",local:"2027-01-02 16:00-05:00"}}};
 const body=Buffer.from(JSON.stringify({departures:[flight]}));
 const seen="2027-01-01T15:50:00.000Z",cutoff="2027-01-01T16:00:00.000Z",registry=joinRegistries(loadExtendedParts());
 const right=boundedFeatures({...boardFeatures([flight],flight,"KSFO"),...airportFeatures("KSFO","KJFK"),...updateAgeFeatures(flight,Date.parse(seen)),
  ...readingAgeFeatures(Date.parse(cutoff),Date.parse(seen))},registry);
 for(const [i,features,sha] of [[1,right,createHash("sha256").update(body).digest("hex")],[2,{...right,gate_assigned:0},createHash("sha256").update(body).digest("hex")],[3,right,"0".repeat(64)]]){
  const id="f"+i;
  await c.query("INSERT INTO phase7_private.pre_fragment_v39 VALUES($1,'T-24h',convert_to($2,'UTF8'))",[i,JSON.stringify({rows:[{releaseRowId:id}]})]);
  await c.query("INSERT INTO phase7_private.pre_source_link_v39 VALUES($1,$1)",[i]);
  await c.query("INSERT INTO clean.flight_snapshots VALUES($1,$2,'T-24h')",[i,id]);
  await c.query("INSERT INTO clean.phase5_cd_pre_task_v39 VALUES('m',$1,'T-24h','VERIFIED_ON_TIME','r',$2,$1,'h')",[id,cutoff]);
  await c.query("INSERT INTO clean.fids_query_response VALUES($1,'h',$2,$3::jsonb)",[id,seen,JSON.stringify({originalDecodedEntityBodyEvidence:{bodyBase64:body.toString("base64")}})]);
  await c.query("INSERT INTO clean.phase5_fids_original_binding_v39 VALUES($1,'h','m',$2,$1)",[id,sha]);
  await c.query("INSERT INTO clean.phase5_fids_physical_attempt_v39 VALUES($1)",[id]);
  await c.query("INSERT INTO clean.flight_population VALUES($1,$1,'requested_airport_primary','KSFO','KJFK','UA1','2027-01-02T16:00:00Z')",[id]);
  await c.query("INSERT INTO uv022_research.extended_feature VALUES($1,$2::jsonb)",[id,JSON.stringify(features)]);
 }
 // An older record whose link was removed with its source.
 await c.query("INSERT INTO phase7_private.pre_fragment_v39 VALUES(9,'T-6h',convert_to('{\"rows\":[{}]}','UTF8'))");
 const out=await audit(c);
 assert.equal(out.thisCycle.chain.records,3);
 assert.deepEqual(out.thisCycle.problems,{STORED_BYTES_DIFFER_FROM_RECEIPT:1});
 assert.equal(out.thisCycle.rebuild.different,1);
 assert.equal(out.thisCycle.different.gate_assigned,2,"both checks must catch the altered value");
 assert.deepEqual(out.older,{"T-6h link removed, source cannot be re-read":1});
 assert.equal(out.census.find(x=>x.input==="gate_assigned").filled,3);
 assert.deepEqual([out.thisCycle.sent.departure_gate,out.thisCycle.sent.lastUpdatedUtc],[2,0]);
 // The lasting note: only a task past its cutoff and not verified gets one.
 await c.query("ALTER TABLE phase7_private.pre_fragment_v39 ADD group_id text,ADD research_expiry_utc timestamptz");
 await c.query("UPDATE phase7_private.pre_fragment_v39 SET group_id='g'||row_id,research_expiry_utc='2027-06-30'");
 await c.query("CREATE TABLE uv022_research.label_status(group_id text,status text,research_expiry_utc timestamptz,UNIQUE(group_id,status))");
 await c.query("UPDATE clean.phase5_cd_pre_task_v39 SET state='WRITE_STARTED_UNKNOWN',prediction_cutoff_utc='2026-01-01' WHERE flight_instance_id='f2'");
 assert.deepEqual(await markUnverified(c),{found:1,added:1});
 assert.deepEqual(await markUnverified(c),{found:1,added:0});
 console.log(JSON.stringify({status:"UV022_OWNER_DATA_AUDIT_PG_PASS",compared:out.thisCycle.rebuild.values_compared}));
}finally{await c.end().catch(()=>{});await admin.query("DROP DATABASE "+NAME);await admin.end()}
