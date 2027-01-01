// Gives the daily report its own read-only database login, so it stops using the
// owner's. Run once, by the owner. The password is made here, stored as a GitHub
// Actions secret, and never printed.
//   UV022_OWNER_DATABASE_URL="$DATABASE_URL" node scripts/uv022-owner-report-reader.mjs --apply
// Needs only this repository's installed packages and a signed-in gh.
import {randomBytes} from "node:crypto";
import {spawnSync} from "node:child_process";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";

export const REPORT_ROLE="uv022_report_reader";
export const REPORT_SECRET="UV022_REPORT_DATABASE_URL";
const REPO="HKcode22/ReplitTranvr",ENVIRONMENT="phase6-protected-runtime";

// Exactly what the report reads. No column of a stored provider response or of a
// kept record beyond what a count needs.
export function reportReaderGrants(role=REPORT_ROLE){
 if(!/^[a-z][a-z0-9_]{2,60}$/.test(role))throw new Error("UV022_REPORT_READER_ROLE");
 return [
  "GRANT USAGE ON SCHEMA clean,phase6_private,phase7_private TO "+role,
  "GRANT SELECT ON clean.adb_phase6_authorization,clean.phase5_fids_allowed_query_v39,clean.phase5_fids_physical_attempt_v39,"+
   "clean.phase5_fids_original_binding_v39,clean.phase5_cd_pre_task_v39,clean.phase5_fids_utc_rest_category_budget_v39,"+
   "phase6_private.frozen_native_packet_v39 TO "+role,
  "GRANT SELECT(population_query_id,response_hash) ON clean.fids_query_response TO "+role,
  "GRANT SELECT(packet_id) ON phase7_private.derived_release_bundle_v39 TO "+role,
  // Coarse kept values only, to count which inputs the records hold.
  "GRANT SELECT(row_id,packet_bytes) ON phase7_private.pre_fragment_v39 TO "+role,
  // Which requests got an empty answer, so they are not counted as losses.
  "GRANT SELECT(source_reservation_sha256,http_status) ON clean.phase5_http_non200_receipt_v39 TO "+role,
  // Which records are recent. Never which flight: no snapshot column.
  "GRANT SELECT(row_id,expires_at_utc) ON phase7_private.pre_source_link_v39 TO "+role];
}

// The same database address rule the stage job applies. Kept here so that this
// one-off needs no other module of the system to load.
export function ownerDatabaseUrl(raw){
 let url;try{url=new URL(raw)}catch{throw new Error("UV022_REPORT_READER_DATABASE_URL_MISSING")}
 if(!["postgresql:","postgres:"].includes(url.protocol)||!url.username||!url.password||url.pathname!=="/neondb"||url.hash||
  !url.hostname.endsWith(".neon.tech")||!["","5432"].includes(url.port)||!["require","verify-full"].includes(url.searchParams.get("sslmode"))||
  ![...url.searchParams.keys()].every(k=>["sslmode","channel_binding"].includes(k)))throw new Error("UV022_REPORT_READER_DATABASE_URL_NOT_TLS_NEONDB");
 return raw;
}

async function main(){
 if(!process.argv.includes("--apply")){console.log(reportReaderGrants().join(";\n")+";");return}
 const owner=ownerDatabaseUrl(process.env.UV022_OWNER_DATABASE_URL);
 // Asked before the database is touched.
 if(spawnSync("gh",["auth","status"],{stdio:"ignore"}).status!==0)throw new Error("UV022_REPORT_READER_GH_NOT_SIGNED_IN");
 const {default:pg}=await import("pg");
 const client=new pg.Client({connectionString:owner,connectionTimeoutMillis:8000,query_timeout:30000,application_name:"uv022_report_reader_setup"});
 await client.connect();
 const password=randomBytes(30).toString("base64url");
 try{
  await client.query("BEGIN");
  if((await client.query("SELECT 1 FROM pg_roles WHERE rolname=$1",[REPORT_ROLE])).rowCount)throw new Error("UV022_REPORT_READER_ALREADY_EXISTS");
  await client.query("CREATE ROLE "+REPORT_ROLE+" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD "+client.escapeLiteral(password));
  await client.query("ALTER ROLE "+REPORT_ROLE+" SET default_transaction_read_only=on");
  for(const grant of reportReaderGrants())await client.query(grant);
  const url=new URL(owner);url.username=REPORT_ROLE;url.password=password;
  // Stored before the commit: if GitHub refuses it, no login is left behind.
  const set=spawnSync("gh",["secret","set",REPORT_SECRET,"--repo",REPO,"--env",ENVIRONMENT],{input:url.toString(),stdio:["pipe","ignore","inherit"]});
  if(set.status!==0)throw new Error("UV022_REPORT_READER_SECRET_NOT_STORED");
  await client.query("COMMIT");
  console.log("UV022_REPORT_READER_READY "+REPORT_ROLE+" secret "+REPORT_SECRET+" stored");
 }catch(error){await client.query("ROLLBACK").catch(()=>{});throw error}
 finally{await client.end().catch(()=>{})}
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
 main().catch(error=>{console.error(/^UV022_[A-Z0-9_]+$/.test(error?.message??"")?error.message:"UV022_REPORT_READER_FAILED "+(error?.code??""));process.exitCode=2});
