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

async function main(){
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
