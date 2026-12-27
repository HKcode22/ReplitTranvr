// Draws the four airports for the next due day of whatever cycle is enabled.
// Run by the existing relay wake, so it needs no operator. The cycle identity
// comes from the enabled authorization row, not from per-cycle settings, so a
// new cycle needs no change here. Without an enabled cycle it does nothing.
// No provider key, no collection. The existing draw writer re-checks the
// authorization, frame, washout and lead time in its own transaction.
import pg from "pg";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {readP5EarlyDrawSelection} from "./v39_phase5_github_six_slot_early_draw_owner_v39.ts";
import {commitEarlyPhase5Draw} from "../server/lib/disruption/phase5EarlyAdaptiveDrawOwner_v39.ts";
import {admitDatabaseUrl} from "./uv022-cycle-stage.mjs";

const need=(v,c)=>{if(!v)throw Error("UV022_CYCLE_DRAW_"+c)};

export function admitDrawEnvironment(env){
 need(/^[0-9a-f]{40}$/.test(env.GITHUB_SHA??"")&&env.GITHUB_SHA===env.UV022_RELEASE_CODE_SHA,"CODE_IS_NOT_THE_APPROVED_RELEASE");
 need(![env.AERODATABOX_API_KEY,env.AERODATABOX_WEBHOOK_SECRET,env.RAPIDAPI_KEY].some(Boolean),"PROVIDER_KEY_PRESENT");
 need(env.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&(env.ADB_AUTO_COLLECT??"0")==="0","UNSAFE_ENVIRONMENT");
 const role=env.V39_P5_EARLY_DRAW_EFFECTIVE_ROLE;
 need(/^phase(?:5|6)_[a-z0-9_]{6,64}$/.test(role??""),"DRAW_ROLE");
 return admitDatabaseUrl(env.V39_P5_EARLY_DRAW_DATABASE_URL,role);
}

/** The enabled cycle and its next due day, read in one snapshot. */
async function readDueDay(pool){
 const c=await pool.connect();
 let clean=false;
 try{
  await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='10000ms'");
  const auth=(await c.query("SELECT manifest_sha256,calendar_hash,config_hash,enabled,revoked_at_utc,clock_timestamp() AS now "+
   "FROM clean.adb_phase6_authorization WHERE singleton_key=true")).rows[0];
  let found=null;
  if(auth&&auth.enabled===true&&auth.revoked_at_utc===null){
   const day1=(await c.query("SELECT frame_hash FROM clean.adb_phase6_calendar_day WHERE run_day_index=1 AND calendar_hash=$1",[auth.calendar_hash])).rows[0];
   need(day1,"ENABLED_CYCLE_HAS_NO_CALENDAR");
   const pins={manifest:auth.manifest_sha256,calendar:auth.calendar_hash,config:auth.config_hash,frame:day1.frame_hash};
   found={pins,selection:(await readP5EarlyDrawSelection(c,pins,auth.now)).selection};
  }
  await c.query("ROLLBACK");clean=true;
  return found;
 }finally{
  if(!clean)await c.query("ROLLBACK").catch(()=>{});
  c.release(!clean);
 }
}

export async function runDueDraw(pool){
 const due=await readDueDay(pool);
 if(!due)return {status:"NO_ENABLED_CYCLE",databaseWrites:0};
 const {pins,selection}=due;
 if(selection.status!=="ONE_DUE_REVIEWED_DAY")return {status:"NO_DAY_DUE",nextDueRunDayIndex:selection.nextDueRunDayIndex,
  drawnDays:selection.selectedDays,missedRunDayIndices:selection.missedRunDayIndices,databaseWrites:0};
 // One day per wake; a later wake takes the next one. The enabled
 // authorization is the owner's approval that these two statements report.
 const out=await commitEarlyPhase5Draw(pool,{runDayIndex:selection.runDayIndex,
  expectedManifestSha256:pins.manifest,expectedCalendarHash:pins.calendar,expectedConfigHash:pins.config,expectedFrameHash:pins.frame,
  phase5FreezeApproved:true,githubOnlyApproved:true});
 return {status:"DAY_AIRPORTS_DRAWN",runDayIndex:selection.runDayIndex,scheduledStartUtc:selection.scheduledStartUtc,
  outcome:out.status,drawSha256:out.drawSha256,missedRunDayIndices:selection.missedRunDayIndices,providerCalls:0};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 let pool;
 try{
  pool=new pg.Pool({connectionString:admitDrawEnvironment(process.env),max:1,connectionTimeoutMillis:8000,query_timeout:20000,application_name:"uv022_cycle_draw"});
  console.log(JSON.stringify(await runDueDraw(pool)));
 }catch(e){
  const s=String(e?.message??"");
  console.error(/^(UV022|REFUSED_P5|REFUSED_PHASE5|REFUSED)_[A-Z0-9_]+/.test(s)?s:"UV022_CYCLE_DRAW_UNKNOWN_FAILURE "+(e?.code??""));
  process.exitCode=1;
 }finally{await pool?.end().catch(()=>{});}
}
