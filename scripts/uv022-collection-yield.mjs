// Daily yield: for each finished UTC day of the current cycle, how much was
// planned and how much got through each step, per airport and horizon, plus what
// is going wrong now. Exit 3 (so GitHub reports a failed run to the owner) when a
// finished day lost everything, or too much, at any step, a request is overdue, the day about to start is not
// published, or the collection window is open with no cycle on. Read-only.
//   node scripts/uv022-collection-yield.mjs
import {loadExtendedParts} from "../server/collection/extended-features.mjs";
import {createHash} from "node:crypto";
import {loadPausedHorizons} from "../server/collection/paused-horizons.mjs";
import {readdirSync,readFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {readCycleWindows,collectionWindow} from "../server/collection/cycle-window.mjs";

const DAY=86400000;
// A day is judged once its last cutoff has had time to pass.
const SETTLE_MS=DAY,LOOKBACK_DAYS=3;
export const STEPS=Object.freeze(["published","requested","stored","enrolled","preserved"]);
const date=ms=>new Date(ms).toISOString().slice(0,10);

// A request not made this long after its time is overdue; a day with requests
// inside the next PUBLISH_LEAD must already be published.
const OVERDUE_MS=15*60000,PUBLISH_LEAD_MS=12*3600000;

export function plannedTimes(root,cycle){
 const dir=join(root,"config/phase6b","cycle-"+String(cycle).padStart(2,"0"));
 return readdirSync(dir).filter(n=>/^phase6-source-day-\d{2}\.json$/.test(n))
  .flatMap(file=>JSON.parse(readFileSync(join(dir,file),"utf8")).templates.map(t=>Date.parse(t.scheduledRequestUtc)));
}
export function plannedByDate(root,cycle){
 const planned=new Map();
 for(const at of plannedTimes(root,cycle))planned.set(date(at),(planned.get(date(at))??0)+1);
 return planned;
}

export async function readOverdue(client,manifestSha256,now,paused=loadPausedHorizons(),lookbackMs=DAY){
 return (await client.query(
  "SELECT count(*)::int overdue FROM clean.phase5_fids_allowed_query_v39 q WHERE q.manifest_sha256=$1 "+
  "AND q.planned_dispatch_utc>=$2 AND q.planned_dispatch_utc<$3 AND NOT (q.horizon=ANY($4::text[])) "+
  "AND NOT EXISTS(SELECT 1 FROM clean.phase5_fids_physical_attempt_v39 a WHERE a.query_digest=q.query_digest)",
  [manifestSha256,new Date(now-lookbackMs).toISOString(),new Date(now-OVERDUE_MS).toISOString(),[...paused]])).rows[0].overdue;
}

// The provider answered "no content": a real, empty answer. There is nothing to
// store, so it is not a lost board. Counted per request of clean.phase5_fids_allowed_query_v39 q.
export const EMPTY_ANSWER_SQL=
 "count(*) FILTER (WHERE EXISTS(SELECT 1 FROM clean.phase5_fids_physical_attempt_v39 a JOIN clean.phase5_http_non200_receipt_v39 n "+
 "ON n.source_reservation_sha256=a.reservation_sha256 WHERE a.query_digest=q.query_digest AND n.http_status=204))::int AS empty";
// The production report user may not be allowed to read the receipts (V0130 took
// them from everyone). Then empty answers cannot be told apart and count as owed,
// as before, rather than stopping the whole report.
export async function emptyAnswerColumn(client){
 const q=await client.query("SELECT has_column_privilege(to_regclass('clean.phase5_http_non200_receipt_v39'),'source_reservation_sha256','SELECT') AND "+
  "has_column_privilege(to_regclass('clean.phase5_http_non200_receipt_v39'),'http_status','SELECT') AS empty_readable");
 return q.rows[0]?.empty_readable===true?EMPTY_ANSWER_SQL:"NULL::int AS empty";
}
// One row per airport, all counted over the same requests: those planned for that
// UTC day of this cycle. "stored" follows each request to its own response, so
// another cycle's responses are never counted.
const REQUESTS_BY_AIRPORT=empty=>
 "SELECT q.airport_icao airport,count(*)::int published,"+
 "count(*) FILTER (WHERE EXISTS(SELECT 1 FROM clean.phase5_fids_physical_attempt_v39 a WHERE a.query_digest=q.query_digest))::int requested,"+
 "count(*) FILTER (WHERE EXISTS(SELECT 1 FROM clean.phase5_fids_original_binding_v39 b JOIN clean.fids_query_response r "+
 "ON r.population_query_id=b.population_query_id AND r.response_hash=b.response_hash WHERE b.query_digest=q.query_digest AND b.manifest_sha256=q.manifest_sha256))::int stored,"+
 empty+
 " FROM clean.phase5_fids_allowed_query_v39 q WHERE q.manifest_sha256=$1 AND q.planned_dispatch_utc>=$2 AND q.planned_dispatch_utc<$3 AND NOT (q.horizon=ANY($4::text[])) GROUP BY q.airport_icao ORDER BY 1";
// Records are counted by the UTC day of their cutoff.
const RECORDS_BY_HORIZON=
 "SELECT horizon,count(*)::int enrolled,count(*) FILTER (WHERE state='VERIFIED_ON_TIME')::int preserved,"+
 "count(*) FILTER (WHERE state='MISSED')::int missed,count(*) FILTER (WHERE state='QUARANTINED')::int quarantined "+
 "FROM clean.phase5_cd_pre_task_v39 WHERE manifest_sha256=$1 AND prediction_cutoff_utc>=$2 AND prediction_cutoff_utc<$3 GROUP BY horizon ORDER BY 1";
// The stored wire is JSON holding the signed receipt as base64.
export const ATTESTED_SQL=
 "SELECT count(*)::int attested FROM phase6_private.frozen_native_packet_v39 p WHERE p.manifest_sha256=$1 "+
 "AND p.externally_reviewed_at_utc>=$2 AND p.externally_reviewed_at_utc<$3 AND p.kind='PHASE7_SIGNED_REVIEW' "+
 "AND CASE WHEN convert_from(p.payload_bytes,'UTF8') LIKE '%\"attestation\"%' THEN "+
 "convert_from(decode(convert_from(p.payload_bytes,'UTF8')::jsonb#>>'{attestation,payloadBase64}','base64'),'UTF8')::jsonb->>'schema' END"+
 "='v39.phase6.detached-conditional-pre-association.v1'";

// Signed reviews of flights whose outcome was matched, and units reserved to ask
// for outcomes. A day's flights are asked about that day or the next.
export const SETTLEMENT_PREFIX="data-collection/phase5/frozen/p7review_"+
 createHash("sha256").update("HKcode22/ReplitTranvr:DETACHED_CONDITIONAL_SETTLEMENT:v1").digest("hex").slice(0,16);
export const MATCHED_SQL=
 "SELECT count(*)::int matched FROM phase6_private.frozen_native_packet_v39 p WHERE p.manifest_sha256=$1 "+
 "AND p.externally_reviewed_at_utc>=$2 AND p.externally_reviewed_at_utc<$3 AND p.kind='PHASE7_SIGNED_REVIEW' AND p.logical_path LIKE $4";
const OUTCOME_UNITS=
 "SELECT COALESCE(sum(physically_reserved_units),0)::int units FROM clean.phase5_fids_utc_rest_category_budget_v39 "+
 "WHERE manifest_sha256=$1 AND category='OUTCOME_REST_UNIT_BUDGET' AND charge_day_utc>=$2::date AND charge_day_utc<$2::date+2";

const sum=(rows,key)=>rows.reduce((n,r)=>n+(r[key]??0),0);
// Unknown receipt access and malformed or incomplete aggregates are not zero.
export function dayEmptyCount(rows,emptyColumn){
 return emptyColumn===EMPTY_ANSWER_SQL&&rows.every(r=>Number.isSafeInteger(r.empty)&&r.empty>=0)?sum(rows,'empty'):null;
}
export async function readDayCounts(client,manifestSha256,day){
 const from=day+"T00:00:00.000Z",to=date(Date.parse(from)+DAY)+"T00:00:00.000Z",args=[manifestSha256,from,to];
 // Paused requests were never meant to be sent, so they are not a loss.
 const paused=[...loadPausedHorizons()];
 const emptyColumn=await emptyAnswerColumn(client);
 const byAirport=(await client.query(REQUESTS_BY_AIRPORT(emptyColumn),[...args,paused])).rows;
 const byHorizon=(await client.query(RECORDS_BY_HORIZON,args)).rows;
 // null means "could not be read", which is reported and never counted as zero.
 let attested=null;
 try{attested=(await client.query(ATTESTED_SQL,args)).rows[0]?.attested??null}catch{attested=null}
 let matched=null,outcomeUnits=null;
 try{matched=(await client.query(MATCHED_SQL,[manifestSha256,from,date(Date.parse(from)+2*DAY)+"T00:00:00.000Z",SETTLEMENT_PREFIX+"%"])).rows[0]?.matched??null}catch{matched=null}
 try{outcomeUnits=(await client.query(OUTCOME_UNITS,[manifestSha256,day])).rows[0]?.units??null}catch{outcomeUnits=null}
 return {...Object.fromEntries(["published","requested","stored"].map(k=>[k,sum(byAirport,k)])),
  empty:dayEmptyCount(byAirport,emptyColumn),
  ...Object.fromEntries(["enrolled","preserved","missed","quarantined"].map(k=>[k,sum(byHorizon,k)])),
  attested,matched,outcomeUnits,byAirport,byHorizon};
}

// Outcome units reserved and label bundles stored so far in this cycle. null
// means the count could not be read.
export async function readLabelCounts(client,manifestSha256){
 const one=async(sql,args)=>{try{const n=(await client.query(sql,args)).rows[0]?.n;return Number.isInteger(n)?n:null}catch{return null}};
 return {outcomeUnitsReserved:await one("SELECT COALESCE(sum(physically_reserved_units),0)::int n FROM clean.phase5_fids_utc_rest_category_budget_v39 WHERE manifest_sha256=$1 AND category='OUTCOME_REST_UNIT_BUDGET'",[manifestSha256]),
  labelBundlesStored:await one("SELECT count(*)::int n FROM phase7_private.derived_release_bundle_v39",[])};
}

// How many recently kept records hold each input. A record with an input missing
// is still kept, so only this shows a source that has quietly stopped. Recent
// means its temporary source link is still alive: records from an earlier cycle
// or an earlier rule version must not count against today's sources. null means
// the counts could not be read.
export const FEATURE_FILL_SQL=`WITH cohort AS (
 SELECT f.row_id,(convert_from(f.packet_bytes,'UTF8')::jsonb)->'rows'->0->'featureBuckets' AS buckets
 FROM phase7_private.pre_fragment_v39 f
 WHERE EXISTS(SELECT 1 FROM phase7_private.pre_source_link_v39 l WHERE l.row_id=f.row_id AND l.expires_at_utc>clock_timestamp())
), keys AS (
 SELECT unnest($1::text[]) AS feature UNION SELECT jsonb_object_keys(buckets) FROM cohort
)
SELECT k.feature,count(c.row_id)::int records,
 count(c.row_id) FILTER (WHERE jsonb_typeof(c.buckets->k.feature)<>'null')::int held
FROM keys k LEFT JOIN cohort c ON true GROUP BY k.feature ORDER BY k.feature`;
export async function readFeatureFill(client,expected=[]){
 try{
  if(!Array.isArray(expected)||expected.some(k=>typeof k!=="string"||! /^[a-z][a-z0-9_]{0,79}$/.test(k))||new Set(expected).size!==expected.length)return null;
  const rows=(await client.query(FEATURE_FILL_SQL,[expected])).rows;
  const entries=new Map();let denominator;
  for(const r of rows){
   if(typeof r.feature!=="string"||! /^[a-z][a-z0-9_]{0,79}$/.test(r.feature)||entries.has(r.feature)||!validFillCount(r)||denominator!==undefined&&denominator!==r.records)return null;
   denominator=r.records;entries.set(r.feature,{records:r.records,held:r.held});
  }
  if(expected.some(k=>!entries.has(k)))return null;
  return Object.fromEntries(entries);
 }catch{return null}
}

// How many of those same records have their extra inputs stored beside them.
// The job that stores them never fails a run, so only this count shows a
// writer that has quietly stopped. null means the count could not be read.
export async function readExtraFill(client){
 try{
  const row=(await client.query(
   "SELECT count(*)::int records,count(*) FILTER (WHERE EXISTS(SELECT 1 FROM uv022_research.extended_feature x "+
   "WHERE x.release_row_id::text=(convert_from(f.packet_bytes,'UTF8')::jsonb)->'rows'->0->>'releaseRowId'))::int held "+
   "FROM phase7_private.pre_fragment_v39 f "+
   "JOIN phase7_private.pre_source_link_v39 l ON l.row_id=f.row_id AND l.expires_at_utc>clock_timestamp()")).rows[0];
  return row?{records:row.records,held:row.held}:null;
 }catch{return null}
}

export function assessExtraFill(fill,{minimumRecords,minimumShare}={}){
 if(!minimumShare)return [];
 if(!fill)return [{problem:"EXTRA_INPUTS_UNREADABLE"}];
 return fill.records>=minimumRecords&&fill.held<fill.records*minimumShare
  ?[{problem:"EXTRA_INPUTS_NOT_STORED",held:fill.held,of:fill.records}]:[];
}

// The same records, counted per outside source. A row can be stored while one
// whole source (weather, say) has stopped answering; the row count cannot show
// that. Destination inputs are counted apart from the departure airport's.
export function extraSourceNames(parts){
 const groups={};
 for(const part of parts)for(const f of part.features??[]){
  const key=(f.name.startsWith("destination_")?"DESTINATION_":"")+f.source;
  (groups[key]??=[]).push(f.name);
 }
 return groups;
}
// Count every eligible fragment, even when its extension row is absent.
// EXISTS also prevents repeated matching link/feature rows inflating counts.
export const SOURCE_FILL_SQL="SELECT count(*)::int records,count(*) FILTER (WHERE EXISTS(SELECT 1 FROM uv022_research.extended_feature x " +
    "CROSS JOIN LATERAL jsonb_each(x.features) e WHERE x.release_row_id::text=(convert_from(f.packet_bytes,'UTF8')::jsonb)->'rows'->0->>'releaseRowId' " +
    "AND e.key=ANY($1::text[]) AND jsonb_typeof(e.value)<>'null'))::int held " +
    "FROM phase7_private.pre_fragment_v39 f WHERE EXISTS(SELECT 1 FROM phase7_private.pre_source_link_v39 l WHERE l.row_id=f.row_id AND l.expires_at_utc>clock_timestamp())";
export async function readSourceFill(client,groups){
 try{
  const out={};
  for(const [source,names] of Object.entries(groups)){
   const row=(await client.query(SOURCE_FILL_SQL,[names])).rows[0];
   out[source]={records:row.records,held:row.held};
  }
  return out;
 }catch{return null}
}
// Present malformed telemetry must never be interpreted as healthy.
export function validFillCount(count){
 return count!==null&&typeof count==="object"&&Number.isSafeInteger(count.records)&&count.records>=0&&Number.isSafeInteger(count.held)&&count.held>=0&&count.held<=count.records;
}
export function assessSourceFill(fill,{minimumRecords,minimumShare}={}){
 if(!minimumShare)return [];
 if(!fill)return [{problem:"EXTRA_SOURCES_UNREADABLE"}];
 return Object.entries(minimumShare).flatMap(([source,share])=>{
  const count=fill[source];
  if(Object.hasOwn(fill,source)&&!validFillCount(count))return [{problem:"EXTRA_SOURCE_COUNT_INVALID",source}];
  return count&&count.records>=minimumRecords&&count.held<count.records*share
   ?[{problem:"INPUT_SOURCE_STOPPED",source,held:count.held,of:count.records}]:[];
 });
}

// An input the settings expect, held by too few of the records that have a place
// for it. Judged only once there are enough records to mean something.
export function assessFeatureFill(fill,{minimumRecords,minimumShare}={}){
 // A count that could not be read is unknown, never healthy.
 if(minimumShare&&!fill)return [{problem:"FEATURES_UNREADABLE"}];
 return Object.entries(minimumShare??{}).flatMap(([feature,share])=>{
  const count=fill?.[feature];
  if(fill&&Object.hasOwn(fill,feature)&&!validFillCount(count))return [{problem:"FEATURE_COUNT_INVALID",feature}];
  return count&&count.records>=minimumRecords&&count.held<count.records*share?[{problem:"FEATURE_MOSTLY_MISSING",feature,held:count.held,of:count.records}]:[];
 });
}

export function assessYield(days){
 return days.filter(d=>d.planned>0).flatMap(d=>{const lost=STEPS.find(step=>!(d[step]>0));return lost?[{day:d.day,nothingAt:lost}]:[]});
}

// Verified records can be labelled. A finished day that has them but asked for
// no outcomes, or matched none, is losing its labels while they can still be got.
export function assessLabels(days,{minimumRecords}={}){
 if(!(minimumRecords>0))return [];
 return days.filter(d=>d.planned>0&&d.attested>=minimumRecords).flatMap(d=>{
  if(!Number.isInteger(d.outcomeUnits)||!Number.isInteger(d.matched))return [{problem:"OUTCOME_COUNT_UNREADABLE",day:d.day}];
  if(d.outcomeUnits===0)return [{problem:"NO_OUTCOME_REQUESTS",day:d.day,records:d.attested}];
  return d.matched===0?[{problem:"NO_OUTCOME_MATCHED",day:d.day,records:d.attested}]:[];
 });
}

export function yieldAlarmSettings(root){
 const t=JSON.parse(readFileSync(join(root,"config/phase6b/yield-alarm.json"),"utf8"));
 if(t.schema!=="travnr.uv022.yield-alarm.v1"||!["requested","stored","preserved","attested"].every(k=>t.minimumShare?.[k]>=0&&t.minimumShare[k]<=1))
  throw new Error("UV022_YIELD_ALARM_SETTINGS");
 return t;
}

// Severe partial loss: each step against the one before it, same cohort.
export function assessPartialLoss(days,minimumShare,{attestationOn=false}={}){
 const sixHour=d=>d.byHorizon?.find(h=>h.horizon==="T-6h")?.preserved??0;
 const pairs=[["requested",d=>d.published],["stored",d=>d.requested-(d.empty??0)],["preserved",d=>d.enrolled],
  ...(attestationOn?[["attested",sixHour]]:[])];
 return days.filter(d=>d.planned>0).flatMap(d=>pairs.flatMap(([step,of])=>{
  const whole=of(d),part=d[step];
  return whole>0&&Number.isInteger(part)&&part<whole*minimumShare[step]?[{day:d.day,step,kept:part,of:whole}]:[];
 }));
}

// The day with a request in the next 12 hours that is not published yet, or null.
export async function unpublishedDay(client,root,cycle,manifestSha256,now){
 const soon=plannedTimes(root,cycle).filter(at=>at>=now&&at<now+PUBLISH_LEAD_MS).sort((a,b)=>a-b)[0];
 return soon!==undefined&&!((await readDayCounts(client,manifestSha256,date(soon))).published>0)?date(soon):null;
}

export async function collectionYield({client,root,now,attestationOn=false,outcomesOn=false}){
 const window=collectionWindow(readCycleWindows(root),now);
 const on=(await client.query("SELECT manifest_sha256 FROM clean.adb_phase6_authorization WHERE singleton_key=true AND enabled")).rows[0];
 if(!on)return window.open?{status:"WINDOW_OPEN_AND_NO_CYCLE_SWITCHED_ON",alarm:true,window}:{status:"NO_CYCLE_DUE",alarm:false,window};
 // Switched on ahead of its window is the normal way to start a cycle.
 if(!Number.isInteger(window.cycle))return window.nextOpensUtc
  ?{status:"CYCLE_ON_WAITING_FOR_ITS_WINDOW",alarm:false,window}
  :{status:"CYCLE_STILL_ON_AFTER_ITS_WINDOW",alarm:true,window};
 const planned=plannedByDate(root,window.cycle),days=[];
 for(let back=LOOKBACK_DAYS;back>=1;back--){
  const day=date(now-SETTLE_MS-back*DAY);
  if(planned.has(day))days.push({day,planned:planned.get(day),...await readDayCounts(client,on.manifest_sha256,day)});
 }
 const settings=yieldAlarmSettings(root);
 const lost=assessYield(days),partial=assessPartialLoss(days,settings.minimumShare,{attestationOn}),now_=[];
 const features=await readFeatureFill(client,Object.keys(settings.features?.minimumShare??{}));
 now_.push(...assessFeatureFill(features,settings.features));
 const extra=await readExtraFill(client);
 now_.push(...assessExtraFill(extra,settings.extraInputs));
 const groups=extraSourceNames(loadExtendedParts());
 const missingSources=Object.keys(settings.extraSources?.minimumShare??{}).filter(source=>!Object.hasOwn(groups,source));
 for(const source of missingSources)now_.push({problem:"EXTRA_SOURCE_NOT_CONFIGURED",source});
 const sources=await readSourceFill(client,groups);
 now_.push(...assessSourceFill(sources,settings.extraSources));
 // A count that could not be read is unknown, which is not the same as fine.
 if(attestationOn)for(const d of days)if(d.attested===null&&d.byHorizon.some(h=>h.horizon==="T-6h"&&h.preserved>0))
  now_.push({problem:"VERIFIED_COUNT_UNREADABLE",day:d.day});
 if(outcomesOn)now_.push(...assessLabels(days,settings.labels));
 const overdue=await readOverdue(client,on.manifest_sha256,now);
 if(overdue>0)now_.push({problem:"REQUESTS_OVERDUE",count:overdue});
 const unpublished=await unpublishedDay(client,root,window.cycle,on.manifest_sha256,now);
 if(unpublished)now_.push({problem:"DAY_NOT_PUBLISHED",day:unpublished});
 return {status:lost.length?"A_FINISHED_DAY_KEPT_NOTHING":partial.length?"A_FINISHED_DAY_LOST_TOO_MUCH":now_.length?"SOMETHING_IS_WRONG_NOW":
   days.length?"YIELD_REPORTED":"NO_FINISHED_DAY_YET",
  alarm:lost.length>0||partial.length>0||now_.length>0,pausedHorizons:loadPausedHorizons(),labels:await readLabelCounts(client,on.manifest_sha256),features,extraInputs:extra,extraSources:sources,cycle:window.cycle,lost,partial,now:now_,days};
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 // Loaded only to connect, so the arithmetic above needs no installed packages.
 const {default:pg}=await import("pg");
 const {admitDatabaseUrl}=await import("./uv022-cycle-stage.mjs");
 const client=new pg.Client({connectionString:admitDatabaseUrl(process.env.UV022_OWNER_DATABASE_URL,null),
  connectionTimeoutMillis:8000,query_timeout:40000,application_name:"uv022_collection_yield",options:"-c default_transaction_read_only=on"});
 try{
  await client.connect();
  const report=await collectionYield({client,root:process.cwd(),now:Date.now(),
   attestationOn:process.env.UV022_PRE_ATTESTATION_INTENT_ENABLED==="1",
   outcomesOn:process.env.UV022_POST_LIFECYCLE_INTENT_ENABLED==="1"});
  console.log(JSON.stringify(report));
  if(report.alarm)process.exitCode=3;
 }catch(error){
  console.error(/^UV022_[A-Z0-9_]+$/.test(error?.message??"")?error.message:"UV022_COLLECTION_YIELD_FAILED");process.exitCode=1;
 }finally{await client.end().catch(()=>{});}
}
