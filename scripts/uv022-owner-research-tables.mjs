// The extra research tables and their own narrow login. Run by the owner:
//   UV022_OWNER_DATABASE_URL="$DATABASE_URL" node scripts/uv022-owner-research-tables.mjs          read only
//   UV022_OWNER_DATABASE_URL="$DATABASE_URL" node scripts/uv022-owner-research-tables.mjs --apply
// It adds one new schema and changes no existing table or row. The password is
// made here, stored as a GitHub Actions secret, and never printed.
// Undo: DROP SCHEMA uv022_research CASCADE; DROP OWNED BY uv022_notes_writer; DROP ROLE uv022_notes_writer;
import {randomBytes} from "node:crypto";
import {spawnSync} from "node:child_process";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {ownerDatabaseUrl,REPORT_ROLE} from "./uv022-owner-report-reader.mjs";

export const NOTES_ROLE="uv022_notes_writer";
export const NOTES_SECRET="UV022_NOTES_DB";
const REPO="HKcode22/ReplitTranvr",ENVIRONMENT="phase6-protected-runtime";

export function researchTableStatements(){
 return [
  "CREATE SCHEMA IF NOT EXISTS uv022_research",
  "REVOKE ALL ON SCHEMA uv022_research FROM PUBLIC",
  "CREATE TABLE IF NOT EXISTS uv022_research.feature_registry("+
   "sha256 text PRIMARY KEY CHECK(sha256 ~ '^[a-f0-9]{64}$'),version integer NOT NULL,"+
   "definition jsonb NOT NULL CHECK(jsonb_typeof(definition)='object'))",
  // Keyed by the record's own random id. No flight, airport, airline or time.
  "CREATE TABLE IF NOT EXISTS uv022_research.extended_feature("+
   "release_row_id uuid PRIMARY KEY,horizon text NOT NULL CHECK(horizon IN ('T-24h','T-6h','T-90m')),"+
   "registry_sha256 text NOT NULL REFERENCES uv022_research.feature_registry(sha256),"+
   "research_expiry_utc timestamptz NOT NULL,features jsonb NOT NULL CHECK(jsonb_typeof(features)='object' AND octet_length(features::text)<=16384))",
  // Airport counts per board window. No flight, airline or route.
  "CREATE TABLE IF NOT EXISTS uv022_research.board_summary("+
   "airport_icao text NOT NULL CHECK(airport_icao ~ '^[A-Z]{4}$'),window_start_utc timestamptz NOT NULL,window_end_utc timestamptz NOT NULL,"+
   "observed_at_utc timestamptz NOT NULL,departures integer NOT NULL CHECK(departures>0),revised integer NOT NULL,late integer NOT NULL,"+
   "cancelled integer NOT NULL,research_expiry_utc timestamptz NOT NULL,"+
   "CHECK(late BETWEEN 0 AND revised AND revised BETWEEN 0 AND departures AND cancelled BETWEEN 0 AND departures),"+
   "PRIMARY KEY(airport_icao,window_start_utc,observed_at_utc))",
  // The same counts for each airline and each destination on a board.
  "CREATE TABLE IF NOT EXISTS uv022_research.board_group_summary("+
   "airport_icao text NOT NULL CHECK(airport_icao ~ '^[A-Z]{4}$'),group_kind text NOT NULL CHECK(group_kind IN ('AIRLINE','DESTINATION')),"+
   "group_code text NOT NULL CHECK(group_code ~ '^[A-Z0-9]{3,4}$'),window_start_utc timestamptz NOT NULL,window_end_utc timestamptz NOT NULL,"+
   "observed_at_utc timestamptz NOT NULL,departures integer NOT NULL CHECK(departures>0),revised integer NOT NULL,late integer NOT NULL,"+
   "cancelled integer NOT NULL,research_expiry_utc timestamptz NOT NULL,"+
   "CHECK(late BETWEEN 0 AND revised AND revised BETWEEN 0 AND departures AND cancelled BETWEEN 0 AND departures),"+
   "PRIMARY KEY(airport_icao,group_kind,group_code,window_start_utc,observed_at_utc))",
  // A flight's earlier reading, held two days so a later one can be compared.
  "CREATE TABLE IF NOT EXISTS uv022_research.flight_observation("+
   "flight_sha256 text NOT NULL CHECK(flight_sha256 ~ '^[a-f0-9]{64}$'),horizon text NOT NULL CHECK(horizon IN ('T-24h','T-6h','T-90m')),"+
   "observed_at_utc timestamptz NOT NULL,observed jsonb NOT NULL CHECK(jsonb_typeof(observed)='object' AND octet_length(observed::text)<=1024),"+
   "delete_after_utc timestamptz NOT NULL,PRIMARY KEY(flight_sha256,horizon))",
  // Why a record did or did not get a label.
  "CREATE TABLE IF NOT EXISTS uv022_research.label_status("+
   "group_id uuid NOT NULL,status text NOT NULL CHECK(status ~ '^[A-Z_]{1,64}$'),"+
   "recorded_on date NOT NULL DEFAULT CURRENT_DATE,research_expiry_utc timestamptz NOT NULL,PRIMARY KEY(group_id,status))",
  // How much of what the boards showed became a kept record, per departure
  // airport and, within it, per airline or destination. Counts only.
  "CREATE TABLE IF NOT EXISTS uv022_research.coverage_summary("+
   "as_of_date date NOT NULL,airport_icao text NOT NULL CHECK(airport_icao ~ '^[A-Z]{4}$'),"+
   "group_kind text NOT NULL CHECK(group_kind IN ('AIRPORT','AIRLINE','DESTINATION')),group_code text NOT NULL CHECK(group_code ~ '^([A-Z0-9]{3,4}|unknown)$'),"+
   "seen integer NOT NULL CHECK(seen>0),enrolled integer NOT NULL,kept integer NOT NULL,research_expiry_utc timestamptz NOT NULL,"+
   "CHECK(kept BETWEEN 0 AND enrolled AND enrolled BETWEEN 0 AND seen),PRIMARY KEY(as_of_date,airport_icao,group_kind,group_code))",
  // Exact provider values. Empty unless the retention policy and the owner's
  // approval both allow it; purged when the plan stops allowing it.
  "CREATE TABLE IF NOT EXISTS uv022_research.licensed_observation("+
   "release_row_id uuid PRIMARY KEY,horizon text NOT NULL CHECK(horizon IN ('T-24h','T-6h','T-90m')),"+
   "policy_sha256 text NOT NULL CHECK(policy_sha256 ~ '^[a-f0-9]{64}$'),research_expiry_utc timestamptz NOT NULL,"+
   "observation jsonb NOT NULL CHECK(jsonb_typeof(observation)='object' AND octet_length(observation::text)<=4096))",
  "REVOKE ALL ON ALL TABLES IN SCHEMA uv022_research FROM PUBLIC"
 ];
}
export function notesWriterGrants(role=NOTES_ROLE){
 if(!/^[a-z][a-z0-9_]{2,60}$/.test(role))throw new Error("UV022_RESEARCH_TABLES_ROLE");
 return [
  "GRANT USAGE ON SCHEMA uv022_research TO "+role,
  "GRANT INSERT ON uv022_research.feature_registry,uv022_research.extended_feature,uv022_research.label_status TO "+role,
  // Expired rows are removed by the same login; it cannot read what was kept.
  "GRANT DELETE,SELECT(research_expiry_utc) ON uv022_research.extended_feature,uv022_research.label_status TO "+role,
  "GRANT INSERT ON uv022_research.licensed_observation TO "+role,
  "GRANT DELETE,SELECT(research_expiry_utc) ON uv022_research.licensed_observation TO "+role,
  // Airport counts are read back to work out history; they hold no record.
  "GRANT INSERT,DELETE,SELECT ON uv022_research.board_summary TO "+role,
  "GRANT INSERT,DELETE,SELECT ON uv022_research.board_group_summary TO "+role,
  "GRANT INSERT,DELETE,SELECT ON uv022_research.flight_observation TO "+role,
  "GRANT INSERT,UPDATE,DELETE,SELECT ON uv022_research.coverage_summary TO "+role
 ];
}
const reportGrants=[
 "GRANT USAGE ON SCHEMA uv022_research TO "+REPORT_ROLE,
 "GRANT SELECT ON uv022_research.extended_feature,uv022_research.label_status TO "+REPORT_ROLE,
 "GRANT SELECT(row_id,packet_bytes) ON phase7_private.pre_fragment_v39 TO "+REPORT_ROLE,
 "GRANT SELECT(row_id,expires_at_utc) ON phase7_private.pre_source_link_v39 TO "+REPORT_ROLE
];

async function state(client){
 const one=async sql=>(await client.query(sql)).rows[0]?.x??null;
 return {featureTable:await one("SELECT to_regclass('uv022_research.extended_feature') IS NOT NULL AS x"),
  labelTable:await one("SELECT to_regclass('uv022_research.label_status') IS NOT NULL AS x"),
  writerLogin:await one("SELECT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='"+NOTES_ROLE+"') AS x"),
  reportLogin:await one("SELECT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='"+REPORT_ROLE+"') AS x")};
}

async function main(){
 const apply=process.argv.includes("--apply");
 const owner=ownerDatabaseUrl(process.env.UV022_OWNER_DATABASE_URL);
 if(apply&&spawnSync("gh",["auth","status"],{stdio:"ignore"}).status!==0)throw new Error("UV022_RESEARCH_TABLES_GH_NOT_SIGNED_IN");
 const {default:pg}=await import("pg");
 const client=new pg.Client({connectionString:owner,connectionTimeoutMillis:8000,query_timeout:30000,application_name:"uv022_research_tables"});
 await client.connect();
 try{
  const before=await state(client);
  if(!apply){console.log(JSON.stringify({status:"UV022_RESEARCH_TABLES_READ_ONLY",...before}));return}
  await client.query("BEGIN");
  for(const sql of researchTableStatements())await client.query(sql);
  if(before.reportLogin)for(const sql of reportGrants)await client.query(sql);
  if(!before.writerLogin){
   const password=randomBytes(30).toString("base64url");
   await client.query("CREATE ROLE "+NOTES_ROLE+" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD "+client.escapeLiteral(password));
   const url=new URL(owner);url.username=NOTES_ROLE;url.password=password;
   // Stored before the commit: if GitHub refuses it, no login is left behind.
   const set=spawnSync("gh",["secret","set",NOTES_SECRET,"--repo",REPO,"--env",ENVIRONMENT],{input:url.toString(),stdio:["pipe","ignore","inherit"]});
   if(set.status!==0)throw new Error("UV022_RESEARCH_TABLES_SECRET_NOT_STORED");
  }
  // Also on a later run, so a new table reaches the login that already exists.
  for(const sql of notesWriterGrants())await client.query(sql);
  await client.query("COMMIT");
  console.log(JSON.stringify({status:"UV022_RESEARCH_TABLES_READY",...await state(client)}));
 }catch(error){await client.query("ROLLBACK").catch(()=>{});throw error}
 finally{await client.end().catch(()=>{})}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
 main().catch(error=>{console.error(/^UV022_[A-Z0-9_]+$/.test(error?.message??"")?error.message:"UV022_RESEARCH_TABLES_FAILED "+(error?.code??""));process.exitCode=2});
