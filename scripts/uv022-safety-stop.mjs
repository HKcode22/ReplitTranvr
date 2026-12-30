// The two things that silently block every paid request: an unresolved safety
// stop, and a source response still held past its 24-hour deletion limit. The
// report is read-only and fails the run (GitHub emails the owner). Clearing is
// separate, done by hand, and only for a deletion stop with nothing overdue.
//   node scripts/uv022-safety-stop.mjs                  report
//   node scripts/uv022-safety-stop.mjs --clear-deletion clear, after the check
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {ownerDatabaseUrl} from "./uv022-owner-report-reader.mjs";
import {notBlanked} from "./uv022-blank-copied-times.mjs";

const STOPS="SELECT cause,count(*)::int n,min(occurred_at_utc) since FROM clean.adb_incident_stop WHERE NOT resolved GROUP BY cause ORDER BY cause";
// Half an hour before the database starts refusing paid requests.
const LATE="SELECT count(*)::int n FROM clean.fids_query_response WHERE raw_payload IS NOT NULL AND "+
 "(raw_expired_at_utc IS NOT NULL OR raw_persisted_at_utc<=clock_timestamp()-interval '23 hours 30 minutes')";

// The temporary link from a source row to its kept record. While it exists the
// record can be joined back, so one left two hours past its expiry is an alarm.
const LINKS="SELECT count(*)::int n FROM phase7_private.pre_source_link_v39 WHERE expires_at_utc<=clock_timestamp()-interval '2 hours'";
// Scheduled times copied from the provider and still exact past its 7-day limit.
// Once blanking is switched on (UV022_BLANK_COPIED_TIMES=1) any such row alarms.
const OLD_TASKS="SELECT count(*)::int n FROM clean.phase5_cd_pre_task_v39 WHERE selected_native_t_utc<=clock_timestamp()-interval '7 days' AND "+notBlanked("selected_native_t_utc");
// Snapshots hold values copied from the provider too.
const OLD_SNAPSHOTS="SELECT count(*)::int n FROM clean.flight_snapshots WHERE selected_t_milestone_utc<=clock_timestamp()-interval '7 days' AND "+notBlanked("selected_t_milestone_utc");

export async function readSafety(client,{blankingOn=process.env.UV022_BLANK_COPIED_TIMES==="1"}={}){
 const stops=(await client.query(STOPS)).rows.map(r=>({cause:r.cause,count:r.n,sinceUtc:new Date(r.since).toISOString()}));
 const deletionLate=(await client.query(LATE)).rows[0].n;
 const lateLinks=(await client.query(LINKS)).rows[0].n;
 const taskRowsPastSevenDays=(await client.query(OLD_TASKS)).rows[0].n;
 const snapshotRowsPastSevenDays=(await client.query(OLD_SNAPSHOTS)).rows[0].n;
 const timesOverdue=blankingOn&&taskRowsPastSevenDays+snapshotRowsPastSevenDays>0;
 const alarm=stops.length>0||deletionLate>0||lateLinks>0||timesOverdue;
 return {status:stops.length?"UV022_SAFETY_STOP_BLOCKS_COLLECTION":deletionLate?"UV022_DELETION_IS_LATE":
  lateLinks?"UV022_RECORD_LINKS_NOT_DELETED":timesOverdue?"UV022_COPIED_TIMES_NOT_BLANKED":"UV022_SAFETY_CLEAR",alarm,stops,deletionLate,lateLinks,taskRowsPastSevenDays,snapshotRowsPastSevenDays};
}

export async function clearDeletionStop(client){
 await client.query("BEGIN");
 try{
  // The same lock the delete job takes, so no sweep runs between check and clear.
  await client.query("SET LOCAL lock_timeout='5s'");
  await client.query("SELECT pg_advisory_xact_lock(390015,104)");
  const before=await readSafety(client);
  if(before.deletionLate>0){await client.query("ROLLBACK");return {status:"UV022_NOT_CLEARED_ROWS_STILL_OVERDUE",deletionLate:before.deletionLate}}
  const cleared=(await client.query("UPDATE clean.adb_incident_stop SET resolved=true,resolved_at_utc=clock_timestamp() WHERE cause='deletion' AND NOT resolved")).rowCount;
  await client.query("COMMIT");
  return {status:cleared?"UV022_DELETION_STOP_CLEARED":"UV022_NO_DELETION_STOP",cleared};
 }catch(e){await client.query("ROLLBACK").catch(()=>{});throw e}
}

async function main(){
 const clear=process.argv.includes("--clear-deletion");
 const {default:pg}=await import("pg");
 const client=new pg.Client({connectionString:ownerDatabaseUrl(process.env.UV022_OWNER_DATABASE_URL),connectionTimeoutMillis:8000,
  query_timeout:20000,application_name:"uv022_safety_stop",...(clear?{}:{options:"-c default_transaction_read_only=on"})});
 await client.connect();
 try{
  const out=clear?await clearDeletionStop(client):await readSafety(client);
  console.log(JSON.stringify(out));
  if(out.alarm||out.status==="UV022_NOT_CLEARED_ROWS_STILL_OVERDUE")process.exitCode=3;
 }finally{await client.end().catch(()=>{})}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
 main().catch(e=>{console.error(/^UV022_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"UV022_SAFETY_CHECK_FAILED "+(/^[0-9A-Z]{5}$/.test(e?.code??"")?e.code:""));process.exitCode=1});
