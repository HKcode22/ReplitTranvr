// A record whose task never reached VERIFIED_ON_TIME must not be used as a
// training row. The link that shows this is deleted with the source, so this
// writes a lasting note beside the record while the link still exists. It adds
// notes only; it changes and deletes nothing. Prints counts.
//   node scripts/uv022-owner-mark-unverified.mjs        (reads DATABASE_URL)
import {pathToFileURL} from "node:url";

export const UNVERIFIED="CUTOFF_NOT_VERIFIED";
// Only after the cutoff: before it, a task may still be in progress.
export const UNVERIFIED_SQL=`SELECT DISTINCT f.group_id::text AS group_id,f.research_expiry_utc
 FROM phase7_private.pre_fragment_v39 f
 JOIN phase7_private.pre_source_link_v39 l ON l.row_id=f.row_id
 JOIN clean.flight_snapshots s ON s.id=l.snapshot_id
 JOIN clean.phase5_cd_pre_task_v39 t ON t.flight_instance_id=s.flight_instance_id AND t.horizon=s.horizon
 WHERE t.state<>'VERIFIED_ON_TIME' AND t.prediction_cutoff_utc<clock_timestamp()-interval '15 minutes'`;

export async function markUnverified(client){
 const found=(await client.query(UNVERIFIED_SQL)).rows;
 let added=0;
 for(const r of found)added+=(await client.query(
  "INSERT INTO uv022_research.label_status(group_id,status,research_expiry_utc) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
  [r.group_id,UNVERIFIED,r.research_expiry_utc])).rowCount;
 return {found:found.length,added};
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const {default:pg}=await import("pg");
 if(!process.env.DATABASE_URL){console.error("Set DATABASE_URL first.");process.exit(1)}
 const client=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:10000});
 try{await client.connect();console.log(JSON.stringify({status:"UV022_UNVERIFIED_MARKED",...await markUnverified(client)}))}
 catch(e){console.error("UV022_MARK_FAILED",/^([0-9A-Z]{5}|E[A-Z]{3,20})$/.test(e?.code??"")?e.code:"UNKNOWN");process.exitCode=1}
 finally{await client.end().catch(()=>{})}
}
