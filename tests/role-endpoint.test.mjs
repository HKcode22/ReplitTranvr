import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {parseRestrictedDatabaseUrl,verifyRestrictedSession,verifyRestrictedTlsBoundary,isVerifiedNeonDirectHost,inspectRestrictedContracts,restrictedSessionDatabaseMatches} from "../server/collection/roles.mjs";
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

test("protected SOURCE refuses a correctly pinned transaction pooler for session-level SET ROLE",()=>{
 const host="pg-pooler.reviewed-replit.example";
 const pooledRaw=raw.replace("pg.reviewed-replit.example",host);
 const pinned={...approved,raw:pooledRaw,endpointSha256:hash(host+":5432/travnr_live")};
 assert.throws(()=>parseRestrictedDatabaseUrl(pinned),/UV022_ROLE_CONNECTION_REFUSED/);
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

// I420/T417: table-denial pins are not satisfied by hidden column grants.
test("I420/T417: restricted catalog rejects column-only SELECT/INSERT drift",async()=>{
 const pins={relation:"clean.fixture",select:false,insert:false,update:false,delete:false,truncate:false};
 const run=async(row,expected={})=>{
  const client={query:async sql=>{
   if(sql.includes("FROM unnest($1::text[]) x(sig)"))return {rows:[]};
   if(sql.includes("FROM unnest($1::text[]) x(rel)")){
    assert.match(sql,/has_any_column_privilege\(current_user,c\.oid,'SELECT'\) AS select_any/);
    assert.match(sql,/has_any_column_privilege\(current_user,c\.oid,'INSERT'\) AS insert_any/);
    return {rows:[{rel:pins.relation,select:false,insert:false,update:false,delete:false,truncate:false,select_any:false,insert_any:false,...row}]};
   }
   return {rows:[]};
  },release:()=>{}};
  return (await inspectRestrictedContracts({pool:{connect:async()=>client},tables:[{...pins,...expected}]})).status;
 };
 assert.equal(await run({}),"RESTRICTED_CONTRACTS_MATCH");
 for(const flag of ["select","insert"]){
  const any=flag+"_any";
  assert.equal(await run({[any]:true}),"RESTRICTED_CONTRACTS_MISMATCH");
  assert.equal(await run({[any]:true},{[flag]:true}),"RESTRICTED_CONTRACTS_MISMATCH");
  assert.equal(await run({[flag]:true,[any]:true},{[flag]:true}),"RESTRICTED_CONTRACTS_MATCH");
 }
});

test("F015/C005: Neon direct TLS proxy reports backend pg_stat_ssl=false while client certificate stays verified",async()=>{
 const host="ep-authentic.eu-west-1.aws.neon.tech";
 assert.equal(isVerifiedNeonDirectHost(host),true);
 assert.equal(isVerifiedNeonDirectHost("ep-authentic-pooler.eu-west-1.aws.neon.tech"),false);
 assert.equal(isVerifiedNeonDirectHost("neon.tech.evil.example"),false);
 const group="phase7_bundle_writer_prod20261120",db="neondb";
 const row={db,actor:group,login:group,ver:160016,replica:false,can_login:true,tls:false,
  superuser:false,create_role:false,create_db:false,bypass:false,replication:false,inherits:false};
 let reads=0;
 const client={connectionParameters:{host},
  connection:{stream:{encrypted:true,authorized:true}},query:async sql=>{
   reads++;
   if(sql.startsWith("SELECT current_database()"))return {rowCount:1,rows:[row]};
   if(sql.includes("pg_catalog.pg_auth_members"))return {rowCount:0,rows:[]};
   if(sql.includes("FROM pg_catalog.pg_roles WHERE rolname=ANY"))return {rows:[{rolname:group,can_set:true,inherits:true}]};
   throw Error("UNEXPECTED_QUERY");
  }};
 const approved=await verifyRestrictedSession(client,{actor:"BUNDLE_WRITER",expectedDatabase:db,endpointHost:host});
 assert.equal(reads,4);assert.equal(approved.tlsVerified,true);
 assert.equal(approved.neonEdgeTermination,true);assert.equal(approved.backendTlsObserved,false);
 // A forged URL/host never substitutes for the scoped approved endpoint.
 assert.throws(()=>verifyRestrictedTlsBoundary(client,{backendTls:false,endpointHost:"ep-wrong.eu-west-1.aws.neon.tech"}),/UV022_ROLE_SESSION_ENDPOINT_HOST/);
 for(const invalid of [
  {stream:{encrypted:false,authorized:true}},
  {stream:{encrypted:true,authorized:false}},
  {stream:{encrypted:true}},
  {stream:null}
 ]){
  const broken={...client,connection:invalid};
  assert.throws(()=>verifyRestrictedTlsBoundary(broken,{backendTls:false,endpointHost:host}),/UV022_ROLE_SESSION_TLS_CLIENT_CERT/);
 }
 const arbitrary={...client,connectionParameters:{host:"pinned.production.other.example"}};
 assert.throws(()=>verifyRestrictedTlsBoundary(arbitrary,{backendTls:false,endpointHost:"pinned.production.other.example"}),/UV022_ROLE_SESSION_TLS_UNREVIEWED_PROXY/);
 assert.throws(()=>verifyRestrictedTlsBoundary(client,{backendTls:false}),/UV022_ROLE_SESSION_TLS_BACKEND/);
});
test("F015/C005: client verified TLS is mandatory on any actual named protected endpoint even with pg_stat_ssl=true",()=>{
 const host="pg.reviewed-replit.example",client={connectionParameters:{host},connection:{stream:{encrypted:false,authorized:false}}};
 assert.throws(()=>verifyRestrictedTlsBoundary(client,{backendTls:true,endpointHost:host}),/UV022_ROLE_SESSION_TLS_CLIENT_CERT/);
 client.connection.stream={encrypted:true,authorized:true};
 const p=verifyRestrictedTlsBoundary(client,{backendTls:true,endpointHost:host});
 assert.equal(p.tlsVerified,true);assert.equal(p.neonEdgeTermination,false);assert.equal(p.backendTlsObserved,true);
});

test("I443/T440: all protected SOURCE/retention/PREPARE/PRE/Packet B SQL identity checks match existing reviewed PG session DB not hardcoded neondb",()=>{
 const client={query:async()=>{},connectionParameters:{database:"travnr_live"}};
 assert.equal(restrictedSessionDatabaseMatches(client,"travnr_live"),true);
 assert.equal(restrictedSessionDatabaseMatches(client,"neondb"),false);
 assert.equal(restrictedSessionDatabaseMatches(client,"other_db"),false);
 assert.equal(restrictedSessionDatabaseMatches(client,""),false);
 assert.equal(restrictedSessionDatabaseMatches(client,"../other"),false);
 assert.equal(restrictedSessionDatabaseMatches(client,"travnr_live\u0000"),false);
 assert.equal(restrictedSessionDatabaseMatches({query:async()=>{},connectionParameters:{database:"neondb"}},"neondb"),true);
 // Tests historically use synthetic pg.Client without connectionParameters.
 // They can only continue to match the previous fixture db, not an
 // arbitrary unreviewed database when no endpoint binding exists.
 assert.equal(restrictedSessionDatabaseMatches({query:async()=>{}},"neondb"),true);
 assert.equal(restrictedSessionDatabaseMatches({query:async()=>{}},"travnr_live"),false);
 assert.equal(restrictedSessionDatabaseMatches(null,"neondb"),false);
 for(const file of ["production.mjs","signed-day.mjs","pre-queue.mjs","packet.mjs"]){
  const s=readFileSync("server/collection/"+file,"utf8");
  assert.match(s,/restrictedSessionDatabaseMatches\(c,/);
  assert.doesNotMatch(s,/\.db\s*(?:===|!==)\s*"neondb"/);
 }
});
