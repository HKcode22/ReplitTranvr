import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import pg from "pg";
test("I244/T241 conditional candidate PG16 original binding, atomic receipt, no replay and due-only expiry",async()=>{
 const expected="postgresql://postgres:postgres@127.0.0.1:5432/neondb?sslmode=disable";
 assert.equal(process.env.P6_SCOPE_DISPOSABLE_PG16,"1");assert.equal(process.env.DATABASE_URL,expected);assert.equal(process.env.V39_PHASE6_PROCESS_ARMED,"0");
 for(const k of ["AERODATABOX_API_KEY","RAPIDAPI_KEY","AERODATABOX_WEBHOOK_SECRET","V39_DATABASE_RUNTIME_URL"])assert.equal(process.env[k]??"","");
 const a=new pg.Client({connectionString:expected}),b=new pg.Client({connectionString:expected});await a.connect();await b.connect();
 const s="adsb_candidate_test_private",c="adsb_candidate_test_clean",h=x=>x.repeat(64),m=h("a"),review=h("b"),rights=h("c"),resp=h("d"),id="leg:g5a:"+h("e"),pop="c23e4567-e89b-42d3-a456-426614174013";
 try{
  const v=(await a.query("SELECT current_setting('server_version_num')::int v")).rows[0].v;assert.ok(v>=160000&&v<170000);
  await a.query("CREATE SCHEMA "+s+";CREATE SCHEMA "+c+";CREATE TABLE "+c+".adb_phase6_authorization(manifest_sha256 text,enabled boolean,revoked_at_utc timestamptz);CREATE TABLE "+c+".adb_incident_stop(resolved boolean);CREATE TABLE "+c+".phase5_fids_original_binding_v39(manifest_sha256 text,rights_review_sha256 text,population_query_id uuid,response_hash text,bound_at_utc timestamptz,source_expires_at_utc timestamptz);CREATE TABLE "+c+".fids_query_response(population_query_id uuid,response_hash text,raw_expired_at_utc timestamptz,raw_payload jsonb,raw_persisted_at_utc timestamptz);CREATE TABLE "+c+".flight_population(population_query_id uuid,response_hash text,analytic_identity_id text,canonical_flight_instance_id text,codeshare_resolution_status text,source_type text,query_direction text,population_role text,provider_content_expired_at_utc timestamptz,available_at timestamptz)");
  await a.query("INSERT INTO "+c+".adb_phase6_authorization VALUES($1,true,NULL)",[m]);
  for(const path of ["V0126__phase6b_adsb_study_request_ledger_v39.sql","V0127__phase6b_adsb_conditional_candidate_custody_v39.sql"]){
   const migration=readFileSync(new URL("../migrations/staged/"+path,import.meta.url),"utf8").replaceAll("phase6_private.",s+".").replaceAll("clean.",c+".");await a.query(migration);
  }
  const wait=(await a.query("SELECT extract(epoch FROM clock_timestamp())::double precision n")).rows[0].n%900;
  if(wait>890)await new Promise(resolve=>setTimeout(resolve,Math.ceil((900-wait+1)*1000)));
  const t=(await a.query("SELECT to_timestamp(floor(extract(epoch FROM clock_timestamp())/900)*900) slot,(clock_timestamp() AT TIME ZONE 'UTC')::date::text AS charge_day,clock_timestamp() at,clock_timestamp()+interval '1 hour' expiry,clock_timestamp()-interval '1 minute' past")).rows[0];
  await a.query("INSERT INTO "+c+".phase5_fids_original_binding_v39 VALUES($1,$2,$3,$4,$5,$6)",[m,rights,pop,resp,t.past,t.expiry]);
  await a.query("INSERT INTO "+c+".fids_query_response VALUES($1,$2,NULL,'{}'::jsonb,$3)",[pop,resp,t.past]);
  await a.query("INSERT INTO "+c+".flight_population VALUES($1,$2,$3,$3,'g5a_conditional_operator_composite_no_native_id','fids','Departure','requested_airport_primary',NULL,$4)",[pop,resp,id,t.past]);
  const k=[m,review,"HUB",t.slot,t.charge_day,384];
  const reservation=(await a.query("SELECT * FROM "+s+".adsb_study_reserve_v39($1,$2,$3,$4,$5,$6)",k)).rows[0];assert.equal(reservation.status,"NEW_RESERVED");
  const row={flight_instance_id:id,population_query_id:pop,original_response_sha256:resp,assignment_evidence_sha256:h("f"),observation_utc:t.at.toISOString(),available_at_utc:t.at.toISOString(),expires_at_utc:t.expiry.toISOString(),latitude:1.36,longitude:103.99,altitude_baro_ft:15000,groundspeed_kt:300,ground_state:"NOT_GROUND_REPORTED"};
  const commit=async(rows,rightsOverride=rights)=>(await a.query("SELECT * FROM "+s+".adsb_candidate_commit_v39($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb)",[...k,reservation.receipt_sha256,rightsOverride,JSON.stringify(rows)])).rows;
  const verify=async(receipt,count)=>(await b.query("SELECT "+s+".adsb_candidate_verify_v39($1,$2,$3,$4,$5,$6,$7,$8) ok",[...k,receipt,count])).rows[0].ok;
  assert.equal((await commit([row],h("0"))).length,0);
  assert.equal((await commit([row,{...row}])).length,0);
  assert.equal((await commit([{...row,original_response_sha256:h("0")}])).length,0);
  assert.equal((await commit([{...row,expires_at_utc:new Date(t.expiry.getTime()+60000).toISOString()}])).length,0);
  await a.query("INSERT INTO "+c+".adb_incident_stop VALUES(false)");
  assert.equal((await commit([row])).length,0);await a.query("UPDATE "+c+".adb_incident_stop SET resolved=true");
  const x=(await commit([row]))[0];assert.equal(x.candidate_count,1);assert.equal(await verify(x.receipt_sha256,1),true);
  assert.equal(await verify(x.receipt_sha256,2),false);assert.equal((await commit([row])).length,0);
  assert.equal((await a.query("SELECT "+s+".adsb_candidate_expire_due_v39() n")).rows[0].n,"0");
  // Disposable fixture only: age a row while preserving its internal clock order.
  await a.query("UPDATE "+s+".adsb_conditional_candidate_v39 SET observation_utc=clock_timestamp()-interval '2 hours',available_at_utc=clock_timestamp()-interval '2 hours',expires_at_utc=clock_timestamp()-interval '1 minute'");
  assert.equal(await verify(x.receipt_sha256,1),false);
  assert.equal((await a.query("SELECT "+s+".adsb_candidate_expire_due_v39() n")).rows[0].n,"1");
  assert.equal((await a.query("SELECT count(*)::int n FROM "+s+".adsb_conditional_candidate_v39")).rows[0].n,0);
  assert.equal((await a.query("SELECT count(*)::int n FROM "+s+".adsb_candidate_batch_v39")).rows[0].n,1);
  assert.equal((await commit([row])).length,0);
  const priv=(await a.query("SELECT NOT EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x WHERE n.nspname=$1 AND x.grantee=0 AND x.privilege_type='EXECUTE') ok",[s])).rows[0].ok;assert.equal(priv,true);
 }finally{await a.query("DROP SCHEMA IF EXISTS "+s+" CASCADE;DROP SCHEMA IF EXISTS "+c+" CASCADE").catch(()=>{});await Promise.all([a.end(),b.end()]);}
});
