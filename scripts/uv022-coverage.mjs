// How much of what the boards showed became a kept record, by airport, carrier
// and route. Counts only, read from the temporary source rows, so run it while
// they still exist (they expire within a week). Owner-run, read-only.
//   UV022_OWNER_DATABASE_URL="$DATABASE_URL" node scripts/uv022-coverage.mjs
// Labels cannot be split this way: kept records carry no airport or airline.
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {ownerDatabaseUrl} from "./uv022-owner-report-reader.mjs";

export const COVERAGE_SQL=
 "WITH seen AS (SELECT DISTINCT ON (canonical_flight_instance_id) canonical_flight_instance_id id,"+
 "source_airport_icao airport,coalesce(carrier_icao,'unknown') carrier,coalesce(arr_airport_icao,'unknown') destination "+
 "FROM clean.flight_population WHERE canonical_flight_instance_id IS NOT NULL AND provider_content_expired_at_utc IS NULL "+
 // Board rows only: an outcome answer also adds rows, under its own batch.
 "AND batch_id IS NULL AND population_role='requested_airport_primary' "+
 "ORDER BY canonical_flight_instance_id,id DESC),"+
 "task AS (SELECT flight_instance_id id,bool_or(state='VERIFIED_ON_TIME') kept FROM clean.phase5_cd_pre_task_v39 GROUP BY 1) "+
 "SELECT s.airport,s.carrier,s.destination,count(*)::int seen,count(t.id)::int enrolled,"+
 "count(*) FILTER (WHERE t.kept)::int kept FROM seen s LEFT JOIN task t ON t.id=s.id GROUP BY 1,2,3";

export function summarizeCoverage(rows){
 const total={seen:0,enrolled:0,kept:0},by={byAirport:new Map(),byCarrier:new Map(),byRoute:new Map()};
 const add=(into,row)=>{for(const k of Object.keys(total))into[k]+=row[k]};
 for(const row of rows){
  add(total,row);
  for(const [name,key] of [["byAirport",row.airport],["byCarrier",row.carrier],["byRoute",row.airport+"-"+row.destination]]){
   if(!by[name].has(key))by[name].set(key,{seen:0,enrolled:0,kept:0});
   add(by[name].get(key),row);
  }
 }
 const sorted=map=>Object.fromEntries([...map].sort((a,b)=>b[1].seen-a[1].seen||(a[0]<b[0]?-1:1)));
 return {total,byAirport:sorted(by.byAirport),byCarrier:sorted(by.byCarrier),byRoute:sorted(by.byRoute)};
}

export async function readCoverage(client){return summarizeCoverage((await client.query(COVERAGE_SQL)).rows)}

/** The same counts per departure airport, ready to keep. */
export function coverageGroups(rows){
 const out=new Map();
 for(const row of rows)for(const [kind,code] of [["AIRPORT",row.airport],["AIRLINE",row.carrier],["DESTINATION",row.destination]]){
  if(!/^[A-Z]{4}$/.test(row.airport??"")||!/^([A-Z0-9]{3,4}|unknown)$/.test(code??""))continue;
  const key=row.airport+"|"+kind+"|"+code,g=out.get(key)??{airport:row.airport,kind,code,seen:0,enrolled:0,kept:0};
  g.seen+=row.seen;g.enrolled+=row.enrolled;g.kept+=row.kept;out.set(key,g);
 }
 return [...out.values()];
}

// Kept as long as the records it describes. With none yet there is no date to
// keep it to, so nothing is stored.
const EXPIRY_SQL="SELECT (SELECT max(research_expiry_utc) FROM uv022_research.extended_feature) AS x";

/** Stores today's counts with the writer login; a later run the same day replaces them. */
export async function storeCoverage(writer,groups,asOfDate){
 const there=(await writer.query("SELECT to_regclass('uv022_research.coverage_summary') IS NOT NULL AS x")).rows[0].x===true;
 if(!there)return {status:"UV022_COVERAGE_TABLE_MISSING",stored:0};
 const expiry=(await writer.query("SELECT max(research_expiry_utc) AS x FROM uv022_research.coverage_summary")).rows[0].x;
 const known=(await writer.query(EXPIRY_SQL).catch(()=>({rows:[{x:null}]}))).rows[0].x??expiry;
 if(!known)return {status:"UV022_COVERAGE_NO_RECORD_YET",stored:0};
 let stored=0;
 for(const g of groups)stored+=(await writer.query(
  "INSERT INTO uv022_research.coverage_summary(as_of_date,airport_icao,group_kind,group_code,seen,enrolled,kept,research_expiry_utc) VALUES($1,$2,$3,$4,$5,$6,$7,$8) "+
  "ON CONFLICT(as_of_date,airport_icao,group_kind,group_code) DO UPDATE SET seen=excluded.seen,enrolled=excluded.enrolled,kept=excluded.kept",
  [asOfDate,g.airport,g.kind,g.code,g.seen,g.enrolled,g.kept,known])).rowCount;
 await writer.query("DELETE FROM uv022_research.coverage_summary WHERE research_expiry_utc<=clock_timestamp()");
 return {status:"UV022_COVERAGE_STORED",stored};
}

/** For the scheduled job: read, keep, and print totals only (the logs are public). */
async function store(){
 const {default:pg}=await import("pg");
 const open=async(connectionString,application_name)=>{
  const c=new pg.Client({connectionString,connectionTimeoutMillis:8000,query_timeout:60000,application_name});
  await c.connect();return c;
 };
 const reader=await open(ownerDatabaseUrl(process.env.UV022_OWNER_DATABASE_URL),"uv022_coverage");
 let rows;
 try{
  await reader.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  rows=(await reader.query(COVERAGE_SQL)).rows;
  await reader.query("ROLLBACK");
 }finally{await reader.end()}
 const {total}=summarizeCoverage(rows);
 if(!total.seen){console.log(JSON.stringify({status:"UV022_COVERAGE_NOTHING_HELD"}));return}
 if(!process.env.UV022_NOTES_DB)throw Error("UV022_COVERAGE_WRITER_NOT_CONFIGURED");
 const writer=await open(process.env.UV022_NOTES_DB,"uv022_coverage_writer");
 try{
  const out=await storeCoverage(writer,coverageGroups(rows),new Date().toISOString().slice(0,10));
  console.log(JSON.stringify({...out,...total}));
  if(out.status==="UV022_COVERAGE_TABLE_MISSING"){console.log("::error::Coverage counts are not being kept: run the research tables command again.");process.exitCode=3}
 }finally{await writer.end()}
}

async function main(){
 if(process.argv[2]==="--store")return store();
 const url=ownerDatabaseUrl(process.env.UV022_OWNER_DATABASE_URL);
 const {default:pg}=await import("pg");
 const client=new pg.Client({connectionString:url,connectionTimeoutMillis:8000,query_timeout:60000,application_name:"uv022_coverage"});
 await client.connect();
 try{
  await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  const out=await readCoverage(client);
  await client.query("ROLLBACK");
  console.log(JSON.stringify(out,null,1));
 }finally{await client.end()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)
 main().catch(e=>{console.error(/^UV022_[A-Z0-9_]+$/.test(e?.message)?e.message:"UV022_COVERAGE_FAILED "+(e?.code??""));process.exitCode=1});
