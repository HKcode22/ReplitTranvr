// G17/F018 regression: the C1->C2 rollover candidate
// (scripts/uv022-cycle-authority-rollover.mjs) and the archive trigger it
// depends on (scripts/uv022-cycle-authority-history.mjs) must actually work
// under a restricted, least-privilege role — not only as the PostgreSQL
// superuser. S189 found that tests/production-contract-pg16.mjs exercises
// this code path only as `postgres`, which can mask a real permission
// failure the production role would hit. This file is standalone and
// local-only: it does not touch production, does not read any secret, and
// refuses to run unless the same disposable-fixture guard used elsewhere in
// this repo's PG16 contract test is satisfied.
import assert from "node:assert/strict";
import pg from "pg";
import {buildCycleAuthorityHistoryCandidate} from "../scripts/uv022-cycle-authority-history.mjs";
import {buildCycleAuthorityRolloverCandidate} from "../scripts/uv022-cycle-authority-rollover.mjs";
import {buildCycleAuthorityHistoryInsertGrantCandidate} from "../scripts/uv022-cycle-authority-rollover-grant.mjs";

if(process.env.GITHUB_ACTIONS!=="true"||process.env.PGPASSWORD!=="uv022_disposable_fixture_only"||process.env.DATABASE_URL)
 throw Error("DISPOSABLE_FIXTURE_ONLY: refuses to run outside the pinned CI PG16 fixture");

const config={host:"127.0.0.1",port:5432,ssl:false,connectionTimeoutMillis:5000};
const admin=new pg.Pool({...config,database:"postgres",user:"postgres",password:process.env.PGPASSWORD,max:2});
const dbName="uv022_f018_"+Math.random().toString(36).slice(2,10);
const roleName="uv022_f018_rollover_"+Math.random().toString(36).slice(2,8);
const c1={manifestSha256:"a".repeat(64),calendarSha256:"b".repeat(64)};
const c2={manifestSha256:"c".repeat(64),calendarSha256:"d".repeat(64)};
const join=stmts=>stmts.map(s=>s.trim().replace(/;?$/,";")).join("\n");

async function withTxn(pool,sql){
 const c=await pool.connect();
 try{await c.query("BEGIN");await c.query(sql);await c.query("COMMIT");}
 catch(e){await c.query("ROLLBACK").catch(()=>{});throw e;}
 finally{c.release();}
}

async function main(){
 await admin.query("CREATE DATABASE "+dbName);
 await admin.query("DROP ROLE IF EXISTS "+roleName);
 await admin.query("CREATE ROLE "+roleName+" LOGIN PASSWORD 'uv022_f018_fixture_only' NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE");
 const db=new pg.Pool({...config,database:dbName,user:"postgres",password:process.env.PGPASSWORD,max:2});
 try{
  await db.query("CREATE SCHEMA clean");
  await db.query("CREATE TABLE clean.adb_phase6_authorization (singleton_key boolean PRIMARY KEY DEFAULT true CHECK (singleton_key), manifest_sha256 text NOT NULL, calendar_hash text NOT NULL, authorization_id text NOT NULL UNIQUE, enabled boolean NOT NULL, authorized_at_utc timestamptz NOT NULL, revoked_at_utc timestamptz)");
  await db.query("INSERT INTO clean.adb_phase6_authorization VALUES (true,$1,$2,'pred-auth-0001',true,'2025-12-01T00:00:00Z',NULL)",[c1.manifestSha256,c1.calendarSha256]);
  await withTxn(db,join(buildCycleAuthorityHistoryCandidate(c1,c2)));
  await withTxn(db,join(buildCycleAuthorityHistoryInsertGrantCandidate(roleName)));
  await db.query("GRANT USAGE ON SCHEMA clean TO "+roleName);
  await db.query("GRANT SELECT, UPDATE ON clean.adb_phase6_authorization TO "+roleName);

  const rolloverSql=join(buildCycleAuthorityRolloverCandidate(c1,c2,{predecessorServiceEndUtc:"2026-01-01T00:00:00.000Z",successorAuthorizationId:"succ-auth-0002",revokedAtUtc:"2026-01-02T00:00:00.000Z",authorizedAtUtc:"2026-01-03T00:00:00.000Z"}));
  const restricted=new pg.Pool({...config,database:dbName,user:roleName,password:"uv022_f018_fixture_only",max:2});
  try{
   // This is the regression: without the grant candidate, this throws
   // "permission denied for table uv022_cycle_authority_history_v39" and
   // the predecessor row would be left enabled in namespace 1.
   await withTxn(restricted,rolloverSql);
   const {rows:[auth]}=await db.query("SELECT cycle_namespace,authorization_id,enabled FROM clean.adb_phase6_authorization");
   assert.equal(auth.cycle_namespace,2);
   assert.equal(auth.authorization_id,"succ-auth-0002");
   assert.equal(auth.enabled,false);
   const {rows:hist}=await db.query("SELECT cycle_namespace,authorization_id FROM clean.uv022_cycle_authority_history_v39");
   assert.equal(hist.length,1);
   assert.equal(hist[0].authorization_id,"pred-auth-0001");

   // Negative case: the no-duplicate guard must refuse a second insert into
   // an already-archived namespace, under the same restricted role.
   await assert.rejects(
    restricted.query("INSERT INTO clean.uv022_cycle_authority_history_v39 (cycle_namespace,manifest_sha256,calendar_hash,authorization_id,revoked_at_utc,archived_at_utc,authority_snapshot) VALUES (1,$1,$2,'forged',now(),now(),jsonb_build_object('enabled','false','manifest_sha256',$1::text,'calendar_hash',$2::text,'authorization_id','forged','cycle_namespace','1'))",[c1.manifestSha256,c1.calendarSha256]),
    /UV022_AUTHORITY_HISTORY_NAMESPACE_ALREADY_ARCHIVED/
   );
  }finally{await restricted.end();}
 }finally{
  await db.end();
  await admin.query("DROP DATABASE "+dbName);
  await admin.query("DROP ROLE "+roleName);
 }
 console.log("uv022-f018-restricted-role-rollover: PASS");
}

main().then(()=>admin.end()).catch(async e=>{await admin.end();console.error(e);process.exit(1);});
