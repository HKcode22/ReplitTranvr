import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {parseRestrictedDatabaseUrl,verifyRestrictedSession} from "../server/collection/roles.mjs";
const hash=x=>createHash("sha256").update(x).digest("hex");
const user="phase5_p5_source_login_20261108";
const raw=`postgresql://${user}:ephemeral-fixture@pg.reviewed-replit.example:5432/travnr_live?sslmode=verify-full&channel_binding=require`;
const approved={actor:"SOURCE",raw,endpointSha256:hash("pg.reviewed-replit.example:5432/travnr_live")};

test("C009/F048 I271/T268: exact reviewed Replit-style PostgreSQL endpoint retains role, host, DB and TLS",()=>{
 const r=parseRestrictedDatabaseUrl(approved);
 assert.equal(r.group,"phase5_fids_source_prod_20261107");
 assert.equal(r.login,user);
 assert.equal(r.config.host,"pg.reviewed-replit.example");
 assert.equal(r.config.database,"travnr_live");
 assert.equal(r.config.enableChannelBinding,true);
 assert.equal(r.config.ssl.rejectUnauthorized,true);
 assert.equal(r.config.ssl.servername,"pg.reviewed-replit.example");
 assert.equal(r.config.max,2);
});

test("C009/F048 I271/T268: host, database and actor drift never pass endpoint approval",()=>{
 const changed=raw.replace("/travnr_live","/foreign");
 for(const invalid of [
  {...approved,raw:changed},
  {...approved,endpointSha256:hash("foreign-approved-claim")},
  {...approved,raw:raw.replace("pg.reviewed-replit.example","localhost")},
  {...approved,raw:raw.replace("sslmode=verify-full","sslmode=disable")},
  {...approved,raw:raw.replace(user,"unreviewed_login")},
  {...approved,raw:raw.replace("pg.reviewed-replit.example","127.0.0.1")},
 ])assert.throws(()=>parseRestrictedDatabaseUrl(invalid),/UV022_ROLE_CONNECTION_REFUSED/);
});

test("C009/F048 I271/T268: restricted PG16 session verifies the pinned actual database before admission",async()=>{
 const group="phase7_bundle_writer_prod20261120",db="travnr_live";
 const identity={db,actor:group,login:group,ver:160000,replica:false,can_login:true,tls:true,
  superuser:false,create_role:false,create_db:false,bypass:false,replication:false,inherits:false};
 let queries=0;
 const client={query:async sql=>{
  queries++;
  if(sql.startsWith("SELECT current_database()"))return {rowCount:1,rows:[identity]};
  if(sql.includes("pg_catalog.pg_auth_members"))return {rowCount:0,rows:[]};
  if(sql.includes("FROM pg_catalog.pg_roles WHERE rolname=ANY"))return {rows:[{rolname:group,can_set:true,inherits:true}]};
  throw Error("Unexpected read or role switch");
 }};
 const r=await verifyRestrictedSession(client,{actor:"BUNDLE_WRITER",expectedDatabase:db});
 assert.equal(r.role,group);assert.equal(r.tlsVerified,true);assert.equal(queries,4);
 await assert.rejects(verifyRestrictedSession(client,{actor:"BUNDLE_WRITER",expectedDatabase:"neondb"}),/UV022_ROLE_SESSION_IDENTITY/);
});
