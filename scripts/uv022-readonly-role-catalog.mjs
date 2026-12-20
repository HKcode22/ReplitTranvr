/** Owner-only read-only PG16 ROLE EXISTENCE census. This is NOT UV022
 * protected-role commissioning and never invents reviewed role-plan pins.
 * It only narrows the observed missing-plan blocker into actual existing
 * role existence vs still-unknown grants/endpoints. */
import pg from "pg";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
import {productionActors} from "../server/collection/roles.mjs";
const hold=x=>{throw Error("UV022_READONLY_ROLE_CATALOG_"+x)};
const names=Object.freeze(Object.entries(productionActors).map(([actor,p])=>Object.freeze({
 actor,group:p.group,login:p.login??null
})));
const allowed=Object.freeze([...new Set(names.flatMap(x=>[x.group,...(x.login?[x.login]:[])]))].sort());
const sql="SELECT rolname,rolcanlogin,rolsuper,rolcreaterole,rolcreatedb,rolreplication,rolbypassrls FROM pg_catalog.pg_roles WHERE rolname=ANY($1::text[])";
export const readonlyCatalogSql=sql;
export function summarizeExistingRoleCatalog(rows,session){
 if(!Array.isArray(rows)||rows.length>allowed.length||!session||typeof session!=="object")hold("RESULT_SHAPE");
 const seen=new Map();
 for(const r of rows){
  if(!r||!allowed.includes(r.rolname)||seen.has(r.rolname)||
   ["rolcanlogin","rolsuper","rolcreaterole","rolcreatedb","rolreplication","rolbypassrls"].some(k=>typeof r[k]!=="boolean"))
   hold("RESULT_SHAPE");
  seen.set(r.rolname,r);
 }
 const major=Number(session.versionNum);
 const tls=session.tls===true;
 const groups=names.map(x=>x.actor).filter((actor,i)=>seen.has(names[i].group));
 const missingGroups=names.filter(x=>!seen.has(x.group)).map(x=>x.actor);
 const presentLogins=names.filter(x=>x.login&&seen.has(x.login)).map(x=>x.actor);
 const missingLogins=names.filter(x=>x.login&&!seen.has(x.login)).map(x=>x.actor);
 const unknownLogins=names.filter(x=>!x.login).map(x=>x.actor);
 const unexpectedPrivilegeActors=names.filter(x=>{
  const r=seen.get(x.group);
  return r?.rolsuper||r?.rolcreaterole||r?.rolcreatedb||r?.rolreplication||r?.rolbypassrls;
 }).map(x=>x.actor);
 return Object.freeze({status:"UV022_EXISTING_ROLE_CATALOG_READONLY_NOT_COMMISSIONED",
  connectedViaTls:tls,postgresql16:major>=160000&&major<170000,
  rolesExpected:allowed.length,rolesObserved:seen.size,
  actorGroupsFound:groups,actorGroupsMissing:missingGroups,
  requiredNamedLoginsFound:presentLogins,requiredNamedLoginsMissing:missingLogins,
  ownerSpecificLoginUnresolved:unknownLogins,
  elevatedGroupAttributesObserved:unexpectedPrivilegeActors,
  roleMembershipVerified:false,exactEndpointPinVerified:false,
  functionGrantsVerified:false,tableGrantsVerified:false,retentionDueDeletionVerified:false,
  reviewedRolePlanConfigured:false,protectedStartupCommissioned:false,
  paidGoGranted:false,providerCalls:0,databaseWrites:0});
}
export async function inspectExistingRoleCatalog({connect}){
 if(typeof connect!=="function")hold("OWNER_CONNECTOR_REQUIRED");
 const client=await connect();let started=false;
 try{
  await client.query("BEGIN TRANSACTION READ ONLY");started=true;
  await client.query("SET LOCAL statement_timeout='8000ms'");
  const session=await client.query("SELECT current_setting('server_version_num')::int AS version_num, EXISTS (SELECT 1 FROM pg_catalog.pg_stat_ssl WHERE pid=pg_backend_pid() AND ssl) AS tls");
  if(session.rowCount!==1||session.rows.length!==1)hold("SESSION_UNVERIFIED");
  const r=await client.query(sql,[allowed]);
  if(!Array.isArray(r.rows)||r.rows.length!==r.rowCount)hold("CATALOG_SHAPE");
  return summarizeExistingRoleCatalog(r.rows,{versionNum:session.rows[0].version_num,tls:session.rows[0].tls});
 }finally{
  if(started)try{await client.query("ROLLBACK")}catch{}
  try{await client.end()}catch{}
 }
}
function ownerScope(env){
 if(env.ADB_AUTO_COLLECT!=="0"||env.V39_PHASE6_PROCESS_ARMED!=="0"||
   env.NODE_TLS_REJECT_UNAUTHORIZED==="0"||env.GITHUB_ACTIONS==="true"||
   !env.UV022_OWNER_READONLY_CATALOG_URL||
   env.UV022_OWNER_READONLY_CATALOG_URL.length>8192)hold("DISARMED_OWNER_SCOPE_REQUIRED");
 let u;try{u=new URL(env.UV022_OWNER_READONLY_CATALOG_URL)}catch{hold("URL_INVALID")}
 if(!["postgres:","postgresql:"].includes(u.protocol)||!u.hostname||!u.username||!u.password||
   !u.pathname||u.pathname==="/"||!["require","verify-full"].includes(u.searchParams.get("sslmode"))||
   u.hostname==="localhost"||u.hostname==="127.0.0.1")hold("TLS_URL_REQUIRED");
 return env.UV022_OWNER_READONLY_CATALOG_URL;
}
async function main(){
 if(process.argv.length!==3||process.argv[2]!=="--inspect")hold("USAGE_INSPECT_ONLY");
 const url=ownerScope(process.env);
 const result=await inspectExistingRoleCatalog({connect:async()=>{
  const c=new pg.Client({connectionString:url,ssl:{rejectUnauthorized:true},
   connectionTimeoutMillis:5000,query_timeout:9000,application_name:"uv022-readonly-owner-catalog"});
  await c.connect();return c;
 }});
 console.log(JSON.stringify(result));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 main().catch(e=>{const msg=String(e?.message??"");
  console.error(/^UV022_READONLY_ROLE_CATALOG_[A-Z0-9_]+$/.test(msg)?msg:
   "UV022_READONLY_ROLE_CATALOG_UNAVAILABLE_NO_MUTATION");process.exitCode=2;});
