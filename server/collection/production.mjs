// UV022 bridge to the existing commissioned V0079/V0083/V0129 ledger.
// No DDL, role grants, alternate charge ledger, historical replay or provider
// client here. A caller must bind the already independently reviewed input
// bytes and a real custody adapter before a live reservation is permissible.
import {createHash,randomUUID,createPublicKey,verify} from "node:crypto";
import {setTimeout as sleep} from "node:timers/promises";
import {isDeepStrictEqual} from "node:util";
import {collectOriginalOnce} from "./source.mjs";
import {classifySource} from "./policy.mjs";
import {loadFidsFrame,createFidsTransport,compileFidsSource,fidsEnvelopeDigest,draftFidsMembers,compileFidsPost,draftConditionalPostMembers,departuresInHourAround,departureBoardFor} from "./fids.mjs";
import {selectBoundPreFeatures} from "./pre.mjs";
import {boardCongestionRows,recordWeather} from "./derived-features.mjs";
import {refreshFaa,faaFeatures} from "./faa-status.mjs";
import {refreshDestinationWeather,destinationWeatherFeatures} from "./destination-weather.mjs";
import {licensedObservation} from "./retention-policy.mjs";
import {rememberExtended,boardFeatures,weatherFeatures,runwayWindFeatures,forecastFeatures,airportFeatures,noteBoard,updateAgeFeatures,readingAgeFeatures,flightMarks} from "./extended-features.mjs";
import {loadPausedHorizons,HORIZONS} from "./paused-horizons.mjs";
import {isT24WordingPair} from "./t24-wording.mjs";
import {snapshotReviewedPostRouteRows,copyBoundedSourceBytes} from "./receipt.mjs";
import {authorizeRestrictedRoleClientReuse,isDirectRestrictedRoleClient,productionActors,restrictedSessionDatabaseMatches} from "./roles.mjs";
const digest=x=>createHash("sha256").update(x).digest("hex");
const sha=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
const runId=x=>typeof x==="string"&&/^[0-9]{5,25}$/.test(x)&&x!=="00000";
const fail=x=>{throw Error("UV022_PRODUCTION_"+x)};
const utc=x=>{
 if(typeof x!=="string"||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(x))fail("UTC_REQUIRED");
 const t=Date.parse(x);if(!Number.isFinite(t)||new Date(t).toISOString()!==x)fail("UTC_REQUIRED");return t;
};
const dbMs=x=>x instanceof Date&&Number.isFinite(x.getTime())?x.getTime():fail("DB_CLOCK_REQUIRED");
const validReviewEnd=x=>x===null||Number.isSafeInteger(x)&&x>0;
const reviewLive=(end,at)=>end===null||at<end;
const utcDay=x=>new Date(x).toISOString().slice(0,10);
const group=Object.freeze({SOURCE:productionActors.SOURCE.group,POST:productionActors.POST_RESERVE.group,POST_REVIEW:productionActors.POST_REVIEW.group});
const login=Object.freeze({SOURCE:productionActors.SOURCE.login,POST:productionActors.POST_RESERVE.login,POST_REVIEW:productionActors.POST_REVIEW.login});
const bindings=new WeakSet();
function localMinute(ms,zone){
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:zone,calendar:"iso8601",numberingSystem:"latn",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(ms);
 const at=k=>parts.find(p=>p.type===k)?.value;
 return at("year")+"-"+at("month")+"-"+at("day")+"T"+at("hour")+":"+at("minute");
}
// The existing reviewed physical POST key intentionally excludes member,
// packet, horizon and run. A UV022 frame hash is not a paid request identity.
export function existingPostRequestSha(p){
 return digest(JSON.stringify({schema:"v39.phase6.native-post-physical-one-get-key.v1",manifestSha256:p.manifestSha256,
 providerContractSha256:p.providerContractSha256,direction:"Departure",airportIcao:p.airportIcao,
 plannedSourceFromUtc:p.plannedSourceFromUtc,plannedSourceToUtc:p.plannedSourceToUtc,fromLocal:p.fromLocal,toLocal:p.toLocal,airportIanaTimezone:p.airportIanaTimezone,
 postDispatchEarliestUtc:p.dispatchStartUtc,postDispatchHardLatestUtc:p.dispatchEndUtc}));
}
// Byte pin must be supplied from an authenticated existing review, not
// computed by the paid worker from untrusted input. No new scientific policy.
export function loadProductionBinding(bytes,expectedSha256){return parseProductionBinding(bytes,expectedSha256,true);}
function parseProductionBinding(bytes,expectedSha256,paid){
 bytes=copyBoundedSourceBytes(bytes,4194304);
 if(!Buffer.isBuffer(bytes)||!sha(expectedSha256)||digest(bytes)!==expectedSha256)fail("REVIEW_PIN");
 const p=JSON.parse(bytes.toString("utf8"));
 if(!p||!["SOURCE","POST"].includes(p.kind)||![p.manifestSha256,p.providerContractSha256,p.rightsSha256,p.physicalRequestSha256,p.frameSha256].every(sha)||!runId(p.githubRunId))fail("REVIEW_SCOPE");
 const frame=loadFidsFrame(Buffer.from(JSON.stringify(p.frame)),p.frameSha256);
 const start=utc(p.dispatchStartUtc),end=utc(p.dispatchEndUtc),from=utc(p.plannedSourceFromUtc),to=utc(p.plannedSourceToUtc);
 if(frame.manifestSha256!==p.manifestSha256||frame.contractSha256!==p.providerContractSha256||
 frame.opportunityId!==p.physicalRequestSha256||frame.airportIcao!==p.airportIcao||frame.fromLocal!==p.fromLocal||frame.toLocal!==p.toLocal||
 frame.direction!=="Departure"||frame.dispatchStartMs!==start||frame.dispatchEndMs!==end||
 frame.filters.withCancelled!==true||frame.filters.withCodeshared!==true||frame.filters.withCargo!==false||frame.filters.withPrivate!==false||frame.filters.withLocation!==false||frame.filters.withLeg!==true||
 start>=end||utcDay(start)!==utcDay(end)||from>=to||to-from>21600000||
 localMinute(from,p.airportIanaTimezone)!==p.fromLocal||localMinute(to,p.airportIanaTimezone)!==p.toLocal)fail("FRAME_OR_GEOMETRY_DRIFT");
 let token;
 if(p.kind==="SOURCE"){
  if(!sha(p.earlyDrawSha256)||!sha(p.reviewedReleaseSha256)||!Number.isInteger(p.runDayIndex)||p.runDayIndex<1||p.runDayIndex>31||
    !["HUB","MID_A","MID_B","REGIONAL"].includes(p.slot)||!["T-24h","T-6h","T-90m"].includes(p.horizon)||
    typeof p.queryKey!=="string"||!p.queryKey||utc(p.predictionCutoffUtc)<=end)fail("SOURCE_SCOPE");
  token=digest([p.manifestSha256,p.physicalRequestSha256,p.githubRunId,"1"].join("|"));
 }else{
  if(![p.priceSha256,p.contextSha256,p.categoryBudgetSha256].every(sha)||end-start>1800000||existingPostRequestSha(p)!==p.physicalRequestSha256)fail("POST_SCOPE");
  token=digest([p.manifestSha256,p.physicalRequestSha256,p.githubRunId,"2",p.rightsSha256,p.priceSha256].join("|"));
 }
 let sourceCustody;
 if(p.sourceCustody!==undefined){
  const m=p.sourceCustody;
  if(p.kind!=="SOURCE"||!m||typeof m!=="object"||!["providerApiVersion","fidsProtocolVersion"].every(k=>typeof m[k]==="string"&&m[k].length>0&&m[k].length<=160)||!Number.isSafeInteger(m.sourceAccessSeconds)||m.sourceAccessSeconds<1||m.sourceAccessSeconds>82800||utc(m.rightsNotAfterUtc)<=end||frame.maxBodyBytes>4194304||frame.maxRows>10000)fail("SOURCE_CUSTODY_POLICY");
  let conditionalService;
  if(m.conditionalService!==undefined){
   const c=m.conditionalService;
   if(!c||!sha(c.protocolSha256)||utc(c.cohortStartUtc)%60000!==0||utc(c.cohortStartUtc)>from||to>utc(c.cohortStartUtc)+21600000)fail("CONDITIONAL_CUSTODY_SCOPE");
   conditionalService=Object.freeze({protocolSha256:c.protocolSha256,cohortStartUtc:c.cohortStartUtc});
  }
  sourceCustody=Object.freeze({providerApiVersion:m.providerApiVersion,fidsProtocolVersion:m.fidsProtocolVersion,sourceAccessSeconds:m.sourceAccessSeconds,rightsNotAfterUtc:m.rightsNotAfterUtc,...(conditionalService?{conditionalService}:{})});
 }
 const out=Object.freeze({...p,frame,token,start,end,from,to,sourceCustody});if(paid)bindings.add(out);return out;
}
const one=q=>q?.rowCount===1&&q.rows?.length===1?q.rows[0]:fail("EXPECTED_ONE_ROW");
// Shared SOURCE/POST and primary/private expiry transaction lifetime.
// A lost BEGIN is safe to roll back once; a lost terminal acknowledgement
// is not permission for another command on that connection. Independent
// committed readback, not a guessed ROLLBACK after COMMIT, resolves custody.
export async function discardedTransaction(pool,beginSql,readOnly,work){
 const c=await pool.connect();let terminalAttempted=false,terminalAcknowledged=false,rollbackAcknowledged=false;
 const directRole=isDirectRestrictedRoleClient(c);
 try{
  await c.query(beginSql);
  const result=await work(c);
  terminalAttempted=true;
  await c.query(readOnly?"ROLLBACK":"COMMIT");
  terminalAcknowledged=true;
  return result;
 }finally{
  try{
   // A failed BEGIN or work body gets exactly one cleanup attempt. A
   // confirmed rollback makes this transaction safe to return to a pool;
   // an unknown COMMIT/ROLLBACK acknowledgement never does.
   if(!terminalAttempted){try{await c.query("ROLLBACK");rollbackAcknowledged=true}catch{}}
  }finally{
   const reusable=directRole&&(terminalAcknowledged||rollbackAcknowledged);
   if(reusable)authorizeRestrictedRoleClientReuse(c);
   c.release(!reusable);
  }
 }
}
async function transaction(pool,binding,readOnly,work){
 return discardedTransaction(pool,readOnly?"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY":"BEGIN ISOLATION LEVEL SERIALIZABLE READ WRITE",readOnly,async c=>{
  await c.query("SET LOCAL statement_timeout='12000ms'");
  await c.query("SET LOCAL lock_timeout='2000ms'");
  const id=one(await c.query("SELECT current_database() AS db,current_user AS role,session_user AS login,current_setting('server_version_num')::int AS ver,current_setting('transaction_read_only') AS ro,clock_timestamp() AS now,a.rolsuper,a.rolcreaterole,a.rolbypassrls,a.rolcreatedb FROM pg_catalog.pg_roles a WHERE a.rolname=session_user"));
  if(!restrictedSessionDatabaseMatches(c,id.db)||id.role!==group[binding.kind]||id.login!==login[binding.kind]||id.ver<160000||id.ver>=170000||id.ro!==(readOnly?"on":"off")||id.rolsuper!==false||id.rolcreaterole!==false||id.rolbypassrls!==false||id.rolcreatedb!==false)fail("RESTRICTED_SESSION");
  return work(c,dbMs(id.now));
 });
}
const inWindow=(p,at)=>at>=p.start&&at<p.end&&utcDay(at)===utcDay(p.start)&&new Date(at).toISOString().slice(11,16)<"23:50";
const knownRefusal=e=>{
 if(e?.code!=="P0001")return null;
 const s=e.message;
 if(["P5_PHYSICAL_REST_PRIMARY_FIDS_HARD_DUE_OR_INVALID","P5_PHYSICAL_REST_DELETION_STOP_UNRESOLVED","P5_PHYSICAL_REST_DELETION_STOP_LOCK_BUSY"].includes(s))return "HOLD_OVERDUE_RETENTION";
 if(["P5_PHYSICAL_REST_LIVE_AUTH_NOT_ENABLED_OR_MISMATCHED","P5_V0083_PHASE6_AUTH_NOT_RELEASED"].includes(s))return "HOLD_SCOPE_OR_STOP";
 if(["P5_PHYSICAL_QUERY_NOT_ACTIVE_OR_ALREADY_RESERVED","P5_V0083_DUPLICATE_PHYSICAL_GET_NEVER_RETRY"].includes(s))return "HOLD_NO_REPLAY";
 if(s==="P5_DETACHED_POST_REVIEWED_CALL_CONTEXT_MISMATCH")return "HOLD_POST_SCOPE";
 if(["P5_CYCLE_API_UNITS_EXHAUSTED","P5_DAY_API_UNITS_EXHAUSTED","P5_UTC_CHARGE_DAY_API_UNITS_EXHAUSTED","P5_V0083_OTHER_CATEGORY_CAP_EXHAUSTED","P5_V0083_OTHER_RESERVE_PROJECT_CYCLE_FLOOR_HOLD"].includes(s))return "HOLD_BUDGET";
 if(["P5_FIDS_GET_NOT_IN_PROSPECTIVE_WINDOW","P5_ACTUAL_UTC_CHARGE_DAY_MISMATCH_HOLD","P5_UTC_MIDNIGHT_PAID_DISPATCH_BLACKOUT","P5_V0083_REAL_PHYSICAL_UTC_REQUEST_WINDOW_HOLD","P5_V0083_NO_LATE_UTC_MIDNIGHT_BILLING"].includes(s))return "OUTSIDE_ORIGINAL_WINDOW";
 return null;
};
function sourceScope(row,p){
 if(row.query_digest!==p.physicalRequestSha256||row.manifest_sha256!==p.manifestSha256||row.github_run_id!==p.githubRunId||row.query_key!==p.queryKey||
 row.run_day_index!==p.runDayIndex||row.slot_id!==p.slot||row.horizon!==p.horizon||row.airport_icao!==p.airportIcao||row.early_draw_sha256!==p.earlyDrawSha256||row.reviewed_release_sha256!==p.reviewedReleaseSha256||
 row.rights_review_sha256!==p.rightsSha256||row.provider_contract_sha256!==p.providerContractSha256||row.from_local!==p.fromLocal||row.to_local!==p.toLocal||
 row.airport_iana_timezone!==p.airportIanaTimezone||dbMs(row.service_window_start_utc)!==p.from||dbMs(row.service_window_end_utc)!==p.to||
 dbMs(row.planned_dispatch_utc)!==p.start||dbMs(row.hard_latest_dispatch_utc)!==p.end||dbMs(row.prediction_cutoff_utc)!==utc(p.predictionCutoffUtc)||
 row.api_units_per_attempt!==2||row.max_physical_attempts!==1||p.sourceCustody&&(row.provider_api_version!==p.sourceCustody.providerApiVersion||row.fids_protocol_version!==p.sourceCustody.fidsProtocolVersion))fail("EXISTING_SOURCE_SCOPE_DRIFT");
}
const sourceQuerySql="SELECT query_digest,manifest_sha256,github_run_id,query_key,run_day_index,slot_id,horizon,airport_icao,early_draw_sha256,reviewed_release_sha256,rights_review_sha256,provider_contract_sha256,from_local,to_local,airport_iana_timezone,service_window_start_utc,service_window_end_utc,planned_dispatch_utc,hard_latest_dispatch_utc,prediction_cutoff_utc,api_units_per_attempt,max_physical_attempts,last_reserved_attempt,state,provider_api_version,fids_protocol_version FROM clean.phase5_fids_allowed_query_v39 WHERE query_digest=$1 AND manifest_sha256=$2";
// Select the actual existing prospective physical opportunities. No new
// schedule, provider call, prearm or reservation; the final admission still
// belongs to V0080/V0079 and the current signed SOURCE child.
export async function readProductionDueSourceCandidates({pool,manifestSha256,rightsSha256,releaseSha256,providerContractSha256,githubRunId,prearmLeadSeconds,limit,afterQueryDigest=null,pausedHorizons=loadPausedHorizons()}){
 if(!Array.isArray(pausedHorizons)||!pausedHorizons.every(h=>HORIZONS.includes(h)))fail("SOURCE_DUE_PAUSED_HORIZONS");
 if(typeof pool?.connect!=="function"||![manifestSha256,rightsSha256,releaseSha256,providerContractSha256].every(sha)||!runId(githubRunId)||!Number.isSafeInteger(prearmLeadSeconds)||prearmLeadSeconds<0||prearmLeadSeconds>7200||!Number.isSafeInteger(limit)||limit<1||limit>96||afterQueryDigest!==null&&!sha(afterQueryDigest))fail("SOURCE_DUE_SCOPE");
 return transaction(pool,{kind:"SOURCE"},true,async(c,now)=>{
  const until=new Date(now+prearmLeadSeconds*1000).toISOString(),at=new Date(now).toISOString();
  // Advance the existing deadline-ordered bounded scan past a full page.
  // The anchor is only a selection hint, not a new authorization, and uses
  // the original SQL timestamps (no JS millisecond cursor truncation).
  const rows=await c.query("SELECT q.query_digest,q.manifest_sha256,q.rights_review_sha256,q.reviewed_release_sha256,q.provider_contract_sha256,q.github_run_id,q.run_day_index,q.state,q.last_reserved_attempt,q.planned_dispatch_utc,q.hard_latest_dispatch_utc,q.prediction_cutoff_utc FROM clean.phase5_fids_allowed_query_v39 q LEFT JOIN clean.phase5_fids_allowed_query_v39 a ON a.query_digest=$9 AND a.manifest_sha256=$1 AND a.rights_review_sha256=$2 AND a.reviewed_release_sha256=$3 AND a.provider_contract_sha256=$4 WHERE q.manifest_sha256=$1 AND q.rights_review_sha256=$2 AND q.reviewed_release_sha256=$3 AND q.provider_contract_sha256=$4 AND q.last_reserved_attempt=0 AND q.api_units_per_attempt=2 AND q.max_physical_attempts=1 AND q.planned_dispatch_utc<=$6::timestamptz AND q.hard_latest_dispatch_utc>$7::timestamptz AND q.prediction_cutoff_utc>$7::timestamptz AND ((q.state='PREPARED' AND q.github_run_id='00000' AND $7::timestamptz<=q.hard_latest_dispatch_utc-interval '10 seconds' AND $7::timestamptz<q.prediction_cutoff_utc-interval '240 seconds') OR (q.state='ACTIVE' AND q.github_run_id=$5)) AND (a.query_digest IS NULL OR (q.hard_latest_dispatch_utc,q.planned_dispatch_utc,q.query_digest)>(a.hard_latest_dispatch_utc,a.planned_dispatch_utc,a.query_digest)) AND NOT (q.horizon=ANY($10::text[])) ORDER BY q.hard_latest_dispatch_utc,q.planned_dispatch_utc,q.query_digest LIMIT $8",[manifestSha256,rightsSha256,releaseSha256,providerContractSha256,githubRunId,until,at,limit,afterQueryDigest,[...pausedHorizons]]);
  if(!Array.isArray(rows.rows)||rows.rowCount!==rows.rows.length||rows.rows.length>limit)fail("SOURCE_DUE_COUNT");
  const seen=new Set(),candidates=[];
  for(const q of rows.rows){
   const start=dbMs(q.planned_dispatch_utc),end=dbMs(q.hard_latest_dispatch_utc),cutoff=dbMs(q.prediction_cutoff_utc);
   if(!sha(q.query_digest)||seen.has(q.query_digest)||q.manifest_sha256!==manifestSha256||q.rights_review_sha256!==rightsSha256||q.reviewed_release_sha256!==releaseSha256||q.provider_contract_sha256!==providerContractSha256||!Number.isSafeInteger(q.run_day_index)||q.run_day_index<1||q.run_day_index>31||q.last_reserved_attempt!==0||start>=end||end>=cutoff||start>now+prearmLeadSeconds*1000||end<=now||cutoff<=now||!(q.state==="ACTIVE"&&q.github_run_id===githubRunId||q.state==="PREPARED"&&q.github_run_id==="00000"&&now<=end-10000&&now<cutoff-240000))fail("SOURCE_DUE_ROW");
   seen.add(q.query_digest);candidates.push(Object.freeze({queryDigestSha256:q.query_digest,runDayIndex:q.run_day_index,plannedStartMs:start,hardLatestMs:end,state:q.state}));
  }
  const out={status:"SOURCE_DUE_SELECTION_READ_ONLY",selected:candidates.length,observedDbClockUtc:at,providerCalls:0,databaseWrites:0};
  Object.defineProperty(out,"privateCandidates",{value:Object.freeze(candidates),enumerable:false});return Object.freeze(out);
 });
}
// Current read-only V0104 admission, before prearm/reservation/dispatch.
// No raw read, owner-table grant, or second reservation.
export async function readProductionSourceAdmission({pool,binding:p,signal}){
 if(!bindings.has(p)||p.kind!=="SOURCE"||!p.sourceCustody||typeof signal?.aborted!=="boolean")fail("SOURCE_LIVE_ADMISSION_SCOPE");
 if(signal.aborted)return false;
 return transaction(pool,p,true,async(c,now)=>{
  if(now>=p.end||now>=utc(p.sourceCustody.rightsNotAfterUtc)||signal.aborted)return false;
  const q=one(await c.query("SELECT clean.read_phase5_source_live_admission_v39($1,$2,$3,$4) AS ok",[p.manifestSha256,p.rightsSha256,p.physicalRequestSha256,p.githubRunId]));
  return q.ok===true&&!signal.aborted;
 });
}
// The existing V0080 prearm is immutable and distinct from the paid
// reservation. Never prearm a different run, or replay an unknown write.
const prearmDigest=p=>digest(["phase5-v0080",p.manifestSha256,p.physicalRequestSha256,p.githubRunId,p.earlyDrawSha256,p.rightsSha256].join("|"));
async function inspectSourcePrearm(c,p,now){
 const q=one(await c.query(sourceQuerySql,[p.physicalRequestSha256,p.manifestSha256]));
 if(q.last_reserved_attempt!==0)return {state:"HOLD_NO_REPLAY"};
 if(q.state==="PREPARED"&&q.github_run_id==="00000"){
  sourceScope({...q,github_run_id:p.githubRunId},p);
  return {state:"PREPARED",now};
 }
 if(q.state!=="ACTIVE"||q.github_run_id!==p.githubRunId)return {state:"HOLD_NO_REPLAY"};
 sourceScope(q,p);
 const a=one(await c.query("SELECT query_digest,manifest_sha256,github_run_id,early_draw_sha256,rights_review_sha256,prearm_sha256,prearmed_at_utc::text AS exact_at,prearmed_at_utc FROM clean.phase5_fids_github_prearm_v39 WHERE query_digest=$1 AND manifest_sha256=$2",[p.physicalRequestSha256,p.manifestSha256]));
 const at=dbMs(a.prearmed_at_utc);
 if(a.query_digest!==p.physicalRequestSha256||a.manifest_sha256!==p.manifestSha256||a.github_run_id!==p.githubRunId||a.early_draw_sha256!==p.earlyDrawSha256||a.rights_review_sha256!==p.rightsSha256||a.prearm_sha256!==prearmDigest(p)||typeof a.exact_at!=="string"||!a.exact_at||at>now||at<p.start-7200000||at>p.end-10000||at>=utc(p.predictionCutoffUtc)-240000)fail("PREARM_READBACK");
 return {state:"BOUND",now,at,exactAt:a.exact_at};
}
// Use the already commissioned restricted SOURCE role, one existing
// V0080 mutation and a fresh read-only checkout. No provider, new table,
// grant, calendar or independently issued authority. The protected caller
// must have authenticated the signed input and real GitHub run first.
// Why a read before any write or spend failed: a fixed code or SQLSTATE only.
const preflightReason=e=>/^UV022_PRODUCTION_([A-Z0-9_]{1,40})$/.exec(e?.message??"")?.[1]??
 (/^[0-9A-Z]{5}$/.test(e?.code??"")?"SQL_"+e.code:/timeout/i.test(String(e?.message??""))?"TIMEOUT":"UNEXPECTED");
export const PREFLIGHT_READ_ATTEMPTS=3;
export async function prearmProductionSourceOnce({binding:p,pool,assertCommissioned,liveAdmission,reviewNotAfterMs=null,readRetryMs=3000}){
 if(!bindings.has(p)||p.kind!=="SOURCE"||typeof pool?.connect!=="function"||typeof assertCommissioned!=="function"||typeof liveAdmission!=="function"||!validReviewEnd(reviewNotAfterMs))fail("PREARM_SCOPE");
 const hold=(status,reason)=>({status,providerCalls:0,prearmVerified:false,...(reason?{reason}:{})});
 const finish=(a,ack,attempted)=>({status:"SOURCE_PREARM_VERIFIED",prearmVerified:true,prearmedAtUtc:new Date(a.at).toISOString(),providerCalls:0,writeAttempted:attempted,commitAcknowledged:ack});
 // No mutation is attempted during commissioning or the initial exact read.
 // These are reads only, so a failed connection or statement is tried again:
 // giving up at once loses the board for good when its window is closing.
 let before;
 for(let attempt=1;;attempt++){
  try{
   if(await assertCommissioned(p,pool)!==true||await liveAdmission(p)!==true)return hold("HOLD_SCOPE_OR_STOP");
   before=await transaction(pool,p,true,(c,now)=>inspectSourcePrearm(c,p,now));
   break;
  }catch(e){
   if(attempt>=PREFLIGHT_READ_ATTEMPTS)return hold("SOURCE_PREFLIGHT_UNAVAILABLE",preflightReason(e));
   await sleep(readRetryMs);
  }
 }
 if(before.state==="HOLD_NO_REPLAY")return hold("HOLD_NO_REPLAY");
 if(!reviewLive(reviewNotAfterMs,before.now))return hold("HOLD_SCOPE_OR_STOP");
 if(before.state==="BOUND")return finish(before,false,false);
 if(before.now<p.start-7200000||before.now>p.end-10000||before.now>=utc(p.predictionCutoffUtc)-240000)return hold("OUTSIDE_ORIGINAL_PREARM_WINDOW");
 let attempted=false,ack=false,exactAt=null;
 try{
  const result=await transaction(pool,p,false,async(c,now)=>{
   if(!reviewLive(reviewNotAfterMs,now))return {state:"REVIEW_EXPIRED"};
   const current=await inspectSourcePrearm(c,p,now);
   if(current.state!=="PREPARED")return current;
   if(now<before.now)fail("PREARM_CLOCK_REGRESSION");
   if(now<p.start-7200000||now>p.end-10000||now>=utc(p.predictionCutoffUtc)-240000)return {state:"OUTSIDE"};
   attempted=true;
   const call="clean.prearm_phase5_fids_github_query_v39($1,$2,$3,$4,$5,$6)::text",args=[p.manifestSha256,p.physicalRequestSha256,p.githubRunId,p.earlyDrawSha256,p.rightsSha256,prearmDigest(p)];
   const row=one(await c.query(reviewNotAfterMs===null?"SELECT "+call+" AS exact_at":"SELECT CASE WHEN clock_timestamp()<$7::timestamptz THEN "+call+" ELSE NULL END AS exact_at",reviewNotAfterMs===null?args:[...args,new Date(reviewNotAfterMs).toISOString()]));
   if(row.exact_at===null&&reviewNotAfterMs!==null)return {state:"REVIEW_EXPIRED"};
   if(typeof row.exact_at!=="string"||!row.exact_at)fail("PREARM_ACK");
   exactAt=row.exact_at;
   return {state:"WRITTEN"};
  });
  if(result.state==="HOLD_NO_REPLAY")return hold("HOLD_NO_REPLAY");
  if(result.state==="OUTSIDE")return hold("OUTSIDE_ORIGINAL_PREARM_WINDOW");
  if(result.state==="REVIEW_EXPIRED")return hold("HOLD_SCOPE_OR_STOP");
  if(result.state==="WRITTEN")ack=true;
 }catch(e){
  // If the SQL may have run, only exact immutable readback can resolve it.
  // No second call to the mutation, including after a lost COMMIT.
  if(!attempted)return hold("SOURCE_PREFLIGHT_UNAVAILABLE",preflightReason(e));
 }
 try{
  const read=await transaction(pool,p,true,(c,now)=>inspectSourcePrearm(c,p,now));
  if(read.state!=="BOUND"||read.now<before.now||exactAt!==null&&read.exactAt!==exactAt)return hold("PREARM_UNVERIFIED_NO_REPLAY");
  if(!reviewLive(reviewNotAfterMs,read.now))return hold("HOLD_SCOPE_OR_STOP");
  return finish(read,ack,attempted);
 }catch{return hold("PREARM_UNVERIFIED_NO_REPLAY")}
}

// This is the production ledger adapter, not a standalone collector.
// custodyReady must be the actual protected custody adapter's commissioning
// check (before spend); no exported runnable paid entrypoint is added here.
// The final live admission callback must check the existing owner STOP,
// actual rights and due custody under a freshly authenticated runtime role.
export function createProductionReservationPort({binding:p,pool,custodyReady,liveAdmission,reviewNotAfterMs=null}){
 if(!bindings.has(p)||typeof pool?.connect!=="function"||typeof custodyReady!=="function"||typeof liveAdmission!=="function"||!validReviewEnd(reviewNotAfterMs))fail("ADAPTER_NOT_BOUND");
 const claim={opportunityId:p.frame.opportunityId,attemptId:p.token,requestSha256:p.frame.sha256};
 let attempted=false,committed=false,consumed=false;
 return Object.freeze({
  async reserveOriginalOnce(id){
   if(id!==claim.opportunityId)fail("OPPORTUNITY_MISMATCH");
   if(attempted)return {...claim,status:"HOLD_NO_REPLAY"};attempted=true;
   // Do not spend against an uncommissioned storage adapter.
   try{
    if(await custodyReady(p)!==true||await liveAdmission(p)!==true)return {...claim,status:"HOLD_SCOPE_OR_STOP"};
   }catch{return {...claim,status:"RESERVATION_PREFLIGHT_UNAVAILABLE"}}
   let reserved;
   try{
    reserved=await transaction(pool,p,false,async(c,now)=>{
     if(!inWindow(p,now))return {hold:"OUTSIDE_ORIGINAL_WINDOW"};
     if(!reviewLive(reviewNotAfterMs,now))return {hold:"HOLD_SCOPE_OR_STOP"};
     if(p.kind==="SOURCE"){
      const row=one(await c.query(sourceQuerySql,[p.physicalRequestSha256,p.manifestSha256]));
      sourceScope(row,p);
      if(row.last_reserved_attempt!==0)return {hold:"HOLD_NO_REPLAY"};
      if(row.state!=="ACTIVE")return {hold:"HOLD_SCOPE_OR_STOP"};
     }
     const args=p.kind==="SOURCE"?[p.manifestSha256,p.physicalRequestSha256,p.githubRunId,p.earlyDrawSha256,p.rightsSha256,p.token]:
      [p.manifestSha256,p.physicalRequestSha256,p.githubRunId,p.rightsSha256,p.priceSha256,p.token,p.contextSha256,p.categoryBudgetSha256,p.dispatchStartUtc,p.dispatchEndUtc];
     const call=p.kind==="SOURCE"?"clean.reserve_phase5_fids_physical_get_v39($1,$2,$3,$4,$5,$6)":
      "clean.reserve_phase5_detached_post_once_v39($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)";
     const sql=reviewNotAfterMs===null?"SELECT "+call+" AS reserved_at":"SELECT CASE WHEN clock_timestamp()<$"+(args.length+1)+"::timestamptz THEN "+call+" ELSE NULL END AS reserved_at";
     const v=one(await c.query(sql,reviewNotAfterMs===null?args:[...args,new Date(reviewNotAfterMs).toISOString()])).reserved_at;
     if(v===null&&reviewNotAfterMs!==null)return {hold:"HOLD_SCOPE_OR_STOP"};
     const at=dbMs(v);
     if(at<now||!inWindow(p,at)||!reviewLive(reviewNotAfterMs,at))fail("RESERVATION_CLOCK_DRIFT");
     return {at};
    });
   }catch(e){const status=knownRefusal(e);if(status)return {...claim,status};throw Error("UV022_RESERVATION_UNKNOWN_NO_REPLAY");}
   if(reserved.hold)return {...claim,status:reserved.hold};
   // SOURCE has existing scoped SELECT authority. V0083 reserve group is
   // deliberately not granted raw or ledger SELECT; its successful function
   // result + acknowledged COMMIT is the existing contract, not a fabricated
   // independent receipt. Unknown COMMIT must never be used for dispatch.
   if(p.kind==="SOURCE"){
    await transaction(pool,p,true,async c=>{
     const a=one(await c.query("SELECT reservation_sha256,query_digest,manifest_sha256,github_run_id,physical_attempt_number,charged_reserved_units,committed_at_utc FROM clean.phase5_fids_physical_attempt_v39 WHERE reservation_sha256=$1",[p.token]));
     if(a.reservation_sha256!==p.token||a.query_digest!==p.physicalRequestSha256||a.manifest_sha256!==p.manifestSha256||a.github_run_id!==p.githubRunId||a.physical_attempt_number!==1||a.charged_reserved_units!==2||dbMs(a.committed_at_utc)!==reserved.at)fail("PHYSICAL_READBACK");
    });
   }
   committed=true;return {...claim,status:"RESERVED_COMMITTED"};
  },
  async claimDispatchOnce(c){
   if(c?.opportunityId!==claim.opportunityId||c?.attemptId!==claim.attemptId||c?.requestSha256!==claim.requestSha256||c.status!=="RESERVED_COMMITTED")fail("DISPATCH_SCOPE");
   if(!committed||consumed)return {...claim,status:"HOLD_NO_REPLAY"};
   consumed=true;
   if(await liveAdmission(p)!==true)return {...claim,status:"HOLD_SCOPE_OR_STOP"};
   return transaction(pool,p,true,async(_c,now)=>!reviewLive(reviewNotAfterMs,now)?{...claim,status:"HOLD_SCOPE_OR_STOP"}:inWindow(p,now)?{...claim,status:"DISPATCH_COMMITTED",databaseNowMs:now}:{...claim,status:"OUTSIDE_ORIGINAL_WINDOW"});
  }
 });
}

// Existing V0103/V0107 primary and V0105/V0108 private retention contracts.
// Different units: primary originals vs private packets AND index revisions.
// Never infer a private-index deletion from a packet count. Keep the two
// lanes independent; do not require any paid, PRE or POST work to complete.
const expiryRoles={writer:productionActors.RETENTION_WRITER.login,reader:productionActors.RETENTION_READER.login};
const expiryNames={primary:"phase5_primary_fids_expiry_",private:"phase6_private_epoch_expiry_"};
const expiryRun={primary:/^P5-PRIMARY-FIDS-SWEEP-[a-f0-9-]{36}$/,private:/^P6-PRIVATE-SWEEP-[a-f0-9-]{36}$/};
const count=x=>Number.isSafeInteger(x)&&x>=0;
const observed=x=>typeof x==="string"&&Number.isFinite(Date.parse(x));
async function expiryTransaction(pool,actor,work){
 return discardedTransaction(pool,actor==="reader"?"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY":"BEGIN",actor==="reader",async c=>{
  await c.query("SET LOCAL statement_timeout='20000ms'");
  await c.query("SET LOCAL lock_timeout='3000ms'");
  const a=one(await c.query("SELECT current_database() AS db,current_user AS role,session_user AS login,current_setting('server_version_num')::int AS ver,current_setting('transaction_read_only') AS ro,r.rolsuper,r.rolcreaterole,r.rolbypassrls,r.rolcreatedb FROM pg_roles r WHERE r.rolname=session_user"));
  if(!restrictedSessionDatabaseMatches(c,a.db)||a.role!==expiryRoles[actor]||a.login!==a.role||a.ver<160000||a.ver>=170000||a.ro!==(actor==="reader"?"on":"off")||[a.rolsuper,a.rolcreaterole,a.rolbypassrls,a.rolcreatedb].some(x=>x!==false))fail("EXPIRY_ACTOR");
  return work(c);
 });
}
function expiryStatus(lane,v){
 if(!v||!observed(v.observedAtUtc)||typeof v.deletionStopUnresolved!=="boolean"||v.providerCalls!==0||v.databaseWrites!==0||v.phase6PaidGo!==false)fail("EXPIRY_STATUS");
 if(lane==="primary"){
  if(v.schema!=="v39.phase5.primary-fids-expiry-status.v1"||!["eligibleOriginals","hardDueOriginals","markedExpiredPayloadPresent","unlinkedUnexpiredPopulation","unexpiredPopulationWithoutLiveOriginal"].every(k=>count(v[k]))||v.hardDueOriginals>v.eligibleOriginals)fail("PRIMARY_STATUS");
  return {...v,due:v.eligibleOriginals,hard:v.hardDueOriginals,invalid:v.markedExpiredPayloadPresent+v.unlinkedUnexpiredPopulation+v.unexpiredPopulationWithoutLiveOriginal};
 }
 if(!["v39.phase6.private-epoch-expiry-status.v1","v39.phase6.private-epoch-expiry-status.v2"].includes(v.schema)||!["duePackets","dueIndexes","expiredHeads","foreignDuePackets","foreignDueIndexes","claims"].every(k=>count(v[k]))||v.claims>31||v.expiredHeads>v.claims||v.expiredHeads>v.dueIndexes)fail("PRIVATE_STATUS");
 const metadata=v.schema.endsWith(".v2")?v.dueOperationalMetadataPackets:0;
 if(!count(metadata)||metadata>v.duePackets)fail("PRIVATE_METADATA");
 return {...v,due:v.duePackets+v.dueIndexes,hard:v.duePackets-metadata+v.dueIndexes,invalid:0,foreignHard:v.foreignDuePackets+v.foreignDueIndexes};
}
const primaryCounts=["originalsCleared","populationCleared","tombstones","remainingEligibleAtCutoff","remainingHardDueAtCutoff"];
const privateCounts=["packets","indexRevisions","earlierIndexRevisionsRetired","claimsPreserved","remainingDuePackets","remainingExpiredHeads"];
function expirySweep(lane,v,limit,prior){
 if(!v||!expiryRun[lane].test(v.runId??"")||!observed(v.observedAtUtc)||Date.parse(v.observedAtUtc)<Date.parse(prior.observedAtUtc)||v.providerCalls!==0||v.phase6PaidGo!==false)fail("EXPIRY_SWEEP");
 if(lane==="primary"){
  if(v.schema!=="v39.phase5.primary-fids-expiry-sweep.v1"||v.status!=="PRIMARY_FIDS_SWEEP_IN_TRANSACTION_NOT_COMMIT_PROOF"||!primaryCounts.every(k=>count(v[k]))||v.originalsCleared>limit||v.tombstones!==v.originalsCleared+v.populationCleared||v.remainingHardDueAtCutoff>v.remainingEligibleAtCutoff)fail("PRIMARY_SWEEP");
  // V0107 records the earliest cleared hard deadline; V0103 does not.
  // Do not claim predeadline proof from the older status shape.
  if(Object.hasOwn(v,"earliestClearedHardDeadlineUtc")&&(v.originalsCleared===0?v.earliestClearedHardDeadlineUtc!==null:!observed(v.earliestClearedHardDeadlineUtc)))fail("PRIMARY_DEADLINE");
  return {...v,removed:v.originalsCleared,nonempty:v.tombstones>0};
 }
 if(v.schema!=="v39.phase6.private-epoch-expiry-sweep.v1"||v.status!=="PRIVATE_DUE_ONLY_IN_TX_NOT_COMMIT_PROOF"||!privateCounts.every(k=>count(v[k]))||v.packets>limit||v.indexRevisions>1024||v.earlierIndexRevisionsRetired>v.indexRevisions||v.claimsPreserved<prior.claims||v.claimsPreserved>31||v.remainingExpiredHeads>v.claimsPreserved||prior.schema.endsWith(".v2")&&!count(v.hardDueAtSweep))fail("PRIVATE_SWEEP");
 return {...v,removed:v.packets+v.indexRevisions,nonempty:v.packets+v.indexRevisions>0};
}
function receiptMatches(lane,b,r){
 if(!r||r.runId!==b.runId||r.providerCalls!==0||r.databaseWrites!==0||r.phase6PaidGo!==false)return false;
 if(lane==="primary")return r.schema==="v39.phase5.primary-fids-expiry-receipt.v1"&&["originalsCleared","populationCleared","tombstones"].every(k=>r[k]===b[k])&&r.nonemptyPrimaryReceiptVerified===b.nonempty;
 return r.schema==="v39.phase6.private-epoch-expiry-receipt.v1"&&r.committedAggregateReceiptFound===b.nonempty&&(!b.nonempty||(r.observedAtUtc===b.observedAtUtc&&privateCounts.every(k=>r[k]===b[k])&&(!Object.hasOwn(b,"hardDueAtSweep")||r.hardDueAtSweep===b.hardDueAtSweep)));
}
// Preserve the already-reviewed legacy bounded-backlog continuation:
// only eight full 32-original batches, each with acknowledged COMMIT,
// independently matched tombstones and exact inventory conservation.
// A status string, external report or copied object cannot authorize
// private expiry. The evidence stays process-local and carries no raw IDs.
const verifiedPrimaryBacklogs=new WeakSet(),verifiedPrimaryIdle=new WeakSet();
export function hasVerifiedPrimaryBoundedBacklog(result){
 return result!==null&&typeof result==="object"&&verifiedPrimaryBacklogs.has(result);
}
// An idle status is also a custody decision. Only the existing primary
// retention actor's independently read, validated inventory may admit it.
// Copies and caller-supplied status objects cannot confer deletion authority.
export function hasVerifiedPrimaryIdle(result){
 return result!==null&&typeof result==="object"&&verifiedPrimaryIdle.has(result);
}
function exactPrimaryInventory(v){
 return count(v.liveOriginals)&&v.liveOriginals>=v.due&&v.unboundLiveOriginals===0&&
  v.completeRetentionDeploymentVerified===false&&v.backupOrPitrVerified===false&&
  v.invalid===0&&v.deletionStopUnresolved===false;
}
// Instantiate only after the existing protected expiry actor/function/ACL
// commissioning check has authenticated exact installed functions and TLS.
// No new deletion authority; no live entrypoint is enabled by this module.
// Each invocation checks only its own lane. No provider or paid STOP input.
export function createProductionRetentionTick({lane,manifestSha256,writer,reader,assertCommissioned,limit,maxBatches,signal}){
 if(!Object.hasOwn(expiryNames,lane)||!writer||!reader||writer===reader||typeof assertCommissioned!=="function"||!count(limit)||limit<1||limit>(lane==="primary"?32:128)||!count(maxBatches)||maxBatches<1||maxBatches>(lane==="primary"?8:4)||lane==="private"&&!sha(manifestSha256)||signal!==undefined&&typeof signal?.aborted!=="boolean")fail("EXPIRY_SCOPE");
 const prefix="clean."+expiryNames[lane],scope=lane==="private"?[manifestSha256]:[];
 const read=async(name,args)=>expiryTransaction(reader,"reader",async c=>one(await c.query("SELECT "+prefix+name+"_v39("+args.map((_,i)=>"$"+(i+1)).join(",")+") v",args)).v);
 const status=async()=>expiryStatus(lane,await read("status",scope));
 let held=false,previousRuns=new Set();
 const admission=async()=>{
  if(signal?.aborted)return "RETENTION_STOPPED";
  try{if(await assertCommissioned({lane,writer,reader})!==true)return "EXPIRY_COMMISSIONING_REQUIRED"}catch{return "EXPIRY_COMMISSIONING_UNAVAILABLE"}
  return signal?.aborted?"RETENTION_STOPPED":null;
 };
 return async function tick(){
  if(held)return {status:"EXPIRY_RECONCILIATION_REQUIRED_NO_REPLAY",removed:0};
  if(signal?.aborted)return {status:"RETENTION_STOPPED",removed:0};
  // Catalog pins can be cached by the protected role adapter, but the
  // applicable owner admission is live. A revoked authorization is a
  // known pre-mutation hold, not an uncertain deletion or a replay.
  const authorized=await admission();
  if(authorized)return {status:authorized,removed:0};
  let before;
  try{before=await status()}catch{return {status:"RETENTION_STATUS_UNAVAILABLE",removed:0};}
  let current=before,removed=0,batches=0,deadlineEvidenceHold=before.hard>0||Boolean(before.foreignHard),predeadlineUnproven=false;
  const seenRuns=new Set();
  try{
  let backlogProof=lane==="primary"&&limit===32&&maxBatches===8&&exactPrimaryInventory(before);
  const report=s=>{
   const result={status:s,removed,batches,dueCount:current.due,hardOverdue:current.hard,foreignHardOverdue:current.foreignHard??0,initialHardOverdue:before.hard,deadlineEvidenceHold,predeadlineUnproven,deletionStopUnresolved:current.deletionStopUnresolved,invalid:current.invalid};
   if(s==="NO_DUE_WORK"&&lane==="primary"&&current.due===0&&current.hard===0&&
      result.foreignHardOverdue===0&&current.deletionStopUnresolved===false&&
      current.invalid===0&&exactPrimaryInventory(current)){
    verifiedPrimaryIdle.add(result);
    return Object.freeze(result);
   }
   if(s==="RETENTION_REMAINS"&&backlogProof&&batches===8&&removed===256&&current.due>0&&
      before.due===removed+current.due&&before.liveOriginals===removed+current.liveOriginals){
    // The backlog remains a reportable incident, not a clean wake.
    verifiedPrimaryBacklogs.add(result);
    return Object.freeze(result);
   }
   return result;
  };
  if(before.deletionStopUnresolved||before.invalid)return report("RETENTION_HOLD");
  for(let i=0;i<maxBatches&&current.due>0;i++){
   const authorized=await admission();
   if(authorized)return report(authorized);
   let batch,ack=false,commitAttempted=false;
   try{
    await expiryTransaction(writer,"writer",async c=>{
     const args=[...scope,limit];
     batch=expirySweep(lane,one(await c.query("SELECT "+prefix+"sweep_v39("+args.map((_,i)=>"$"+(i+1)).join(",")+") v",args)).v,limit,current);
     if(previousRuns.has(batch.runId)||seenRuns.has(batch.runId))fail("DUPLICATE_EXPIRY_SWEEP_RUN");
     commitAttempted=true;
    });ack=true;
   }catch{
    // If even the in-transaction receipt is absent, no evidence can safely
    // identify the mutation. Hold this lane; never reissue on this process.
    if(!commitAttempted||!batch){held=true;return report("UNKNOWN_DELETE_NO_REPLAY");}
   }
   let verified=false;
   try{verified=(ack||batch.nonempty)&&receiptMatches(lane,batch,await read("receipt",[...scope,batch.runId]));}catch{}
   if(!verified){
    held=true;
    // Exact existing deletion STOP for the known sweep identity only.
    // No STOP clearing, new incident text or second sweep.
    let stop=false;
    try{
     stop=await expiryTransaction(writer,"writer",async c=>one(await c.query("SELECT "+prefix+"stop_v39($1) v",[batch.runId])).v)===true;
     if(stop){current=await status();stop=current.deletionStopUnresolved===true;}
    }catch{stop=false;}
    return report(stop?"DELETION_STOP_RECORDED_NO_REPLAY":"DELETION_STOP_UNVERIFIED_NO_REPLAY");
   }
   seenRuns.add(batch.runId);removed+=batch.removed;batches++;
   // The exact sweep is independently receipt-verified. Only a read-only
   // transport failure is retryable; a malformed census still holds this
   // lane, as does a regressed clock or private claims count below.
   const prior=current;
   let statusPayload;
   try{statusPayload=await read("status",scope)}catch(e){
    // Only positive transport/timeout/serialization evidence warrants a
    // fresh read on the next wake. Privilege, missing function, invalid
    // transaction/session and unknown exceptions remain hard holds.
    const transient=new Set(["08000","08001","08003","08004","08006","08007","08P01","40001","40P01","53300","57014","57P01","57P02","57P03","ECONNRESET","ETIMEDOUT","EPIPE"]);
    if(!transient.has(e?.code)){held=true;return report("UNVERIFIED_RETENTION_STATUS_NO_REPLAY");}
    // Never misreport the pre-sweep census as the current inventory.
    return {status:"RETENTION_STATUS_UNAVAILABLE",removed,batches,
     initialHardOverdue:before.hard,
     deadlineEvidenceHold:deadlineEvidenceHold||Boolean(batch.remainingHardDueAtCutoff||batch.hardDueAtSweep),
     predeadlineUnproven:predeadlineUnproven||(lane==="primary"&&batch.originalsCleared>0&&!Object.hasOwn(batch,"earliestClearedHardDeadlineUtc"))};
   }
   try{current=expiryStatus(lane,statusPayload);}catch{held=true;return report("UNVERIFIED_RETENTION_STATUS_NO_REPLAY");}
   if(Date.parse(current.observedAtUtc)<Date.parse(batch.observedAtUtc)||lane==="private"&&current.claims<batch.claimsPreserved){held=true;return report("UNVERIFIED_RETENTION_STATUS_NO_REPLAY");}
   if(lane==="primary"){
    backlogProof=backlogProof&&ack&&batch.originalsCleared===32&&
     batch.objectDeletions===0&&batch.completeRetentionDeploymentVerified===false&&batch.backupOrPitrVerified===false&&
     exactPrimaryInventory(current)&&prior.due===batch.originalsCleared+batch.remainingEligibleAtCutoff&&
     current.due===batch.remainingEligibleAtCutoff&&current.hard===batch.remainingHardDueAtCutoff&&
     prior.liveOriginals===batch.originalsCleared+current.liveOriginals;
    deadlineEvidenceHold||=batch.remainingHardDueAtCutoff>0||current.hard>0;
    if(batch.originalsCleared>0){
     if(!Object.hasOwn(batch,"earliestClearedHardDeadlineUtc"))predeadlineUnproven=true;
     else deadlineEvidenceHold||=Date.parse(current.observedAtUtc)>=Date.parse(batch.earliestClearedHardDeadlineUtc);
    }
   }else deadlineEvidenceHold||=current.hard>0||Boolean(current.foreignHard)||Boolean(batch.hardDueAtSweep);
   if(current.deletionStopUnresolved||current.invalid)return report("RETENTION_HOLD");
   if(!batch.removed){
    // Match the already-reviewed historical bounded retention behavior:
    // an acknowledged, independently checked empty sweep can race a
    // separate lawful cleanup + new due arrivals. Only a strictly newer
    // census of fresh local due work can spend the next existing batch.
    const cleanZero=ack&&!batch.nonempty&&(lane==="primary"?
     batch.remainingEligibleAtCutoff===0&&batch.remainingHardDueAtCutoff===0:
     batch.remainingDuePackets===0&&batch.remainingExpiredHeads===0&&(!Object.hasOwn(batch,"hardDueAtSweep")||batch.hardDueAtSweep===0));
    const noForeignDue=lane!=="private"||current.foreignHard===0;
    if(!cleanZero||!noForeignDue||current.due===0||Date.parse(current.observedAtUtc)<=Date.parse(batch.observedAtUtc))break;
   }
  }
  return report(current.due===0?"NO_DUE_WORK":removed>0?"RETENTION_REMAINS":"RETENTION_HOLD");
  }finally{
   // Retain only independently verified runs from the last productive wake.
   // An idle wake must not erase this bounded process-local replay evidence.
   if(seenRuns.size)previousRuns=seenRuns;
  }
 };
}

// Connect existing primary/private expiry contracts to the existing
// supervisor. Independent connection adapters, no dependency on paid
// or scientific lanes. Research expiry is a separate contract.
export function createProductionRetentionLanes({primary,private:privateConfig,manifestSha256,signal}){
 const configs=[primary,privateConfig],pools=configs.flatMap(x=>[x?.writer,x?.reader]);
 if(!sha(manifestSha256)||typeof signal?.aborted!=="boolean"||!configs.every(x=>x&&Number.isSafeInteger(x.intervalMs)&&x.intervalMs>0&&x.intervalMs<=2147483647)||!pools.every(x=>typeof x?.connect==="function")||new Set(pools).size!==4)fail("EXPIRY_LANE_SCOPE");
 const lane=(name,cfg)=>Object.freeze({intervalMs:cfg.intervalMs,tick:createProductionRetentionTick({lane:name,manifestSha256,signal,writer:cfg.writer,reader:cfg.reader,assertCommissioned:cfg.assertCommissioned,limit:cfg.limit,maxBatches:cfg.maxBatches})});
 return Object.freeze({PRIMARY_RETENTION:lane("primary",primary),PRIVATE_RETENTION:lane("private",privateConfig)});
}

// V0078 is installed in the actual production catalog. One bulk INSERT
// preserves every normalized appearance; no legacy-key workaround, silent
// ON CONFLICT or duplicate queue. Existing triggers maintain membership.
const memberColumns={
 population_role:"text",flight_number:"text",carrier_iata:"text",carrier_icao:"text",call_sign:"text",dep_airport_icao:"text",dep_airport_iata:"text",arr_airport_icao:"text",arr_airport_iata:"text",
 dep_scheduled_utc:"timestamptz",arr_scheduled_utc:"timestamptz",provider_record_key:"text",scope_classification:"text",codeshare_resolution_status:"text",canonical_flight_instance_id:"text",analytic_identity_id:"text",
 source_airport_icao:"text",window_start_utc:"timestamptz",window_end_utc:"timestamptz",cutoff_utc:"timestamptz",source_type:"text",raw_payload_sha256:"text",population_query_id:"uuid",query_direction:"text",
 from_local:"text",to_local:"text",airport_iana_timezone:"text",fids_retrieval_utc:"timestamptz",available_at:"timestamptz",response_hash:"text",provider_api_version:"text",fids_protocol_version:"text",openapi_sha256:"text"};
const memberKeys=Object.keys(memberColumns);
// PostgreSQL retains sub-millisecond precision; pg's JS Date round-trip
// truncates it. Use the actual persisted parent clock directly in SQL.
const memberInsert="INSERT INTO clean.flight_population("+memberKeys.join(",")+") SELECT "+memberKeys.map(k=>k==="available_at"?"q.available_at":"m."+k).join(",")+" FROM jsonb_to_recordset($1::jsonb) AS m("+memberKeys.map(k=>k+" "+memberColumns[k]).join(",")+") JOIN clean.fids_query_response q ON q.population_query_id=m.population_query_id";
const postMemberInsert=memberInsert.replace("INSERT INTO clean.flight_population(","INSERT INTO clean.flight_population(batch_id,").replace(") SELECT ",") SELECT $2,");
async function persistFidsEntity(c,p,compiled,originalId,now,m,post=false){
 const raw=one(await c.query("WITH t AS (SELECT clock_timestamp() at) INSERT INTO clean.fids_query_response(population_query_id,source_airport_icao,query_direction,service_window_start_utc,service_window_end_utc,from_local,to_local,airport_iana_timezone,fids_retrieval_utc,raw_persisted_at_utc,available_at,response_hash,raw_payload,provider_api_version,fids_protocol_version,openapi_sha256) SELECT $1,$2,'Departure',$3,$4,$5,$6,$7,$8,t.at,t.at,$9,$10::jsonb,$11,$12,$13 FROM t RETURNING available_at",[originalId,p.airportIcao,p.plannedSourceFromUtc,p.plannedSourceToUtc,p.fromLocal,p.toLocal,p.airportIanaTimezone,new Date(now).toISOString(),compiled.responseHash,JSON.stringify(compiled.envelope),m.providerApiVersion,m.fidsProtocolVersion,p.providerContractSha256]));
 const common={source_airport_icao:p.airportIcao,window_start_utc:p.plannedSourceFromUtc,window_end_utc:p.plannedSourceToUtc,cutoff_utc:post?p.dispatchStartUtc:p.predictionCutoffUtc,source_type:"fids",raw_payload_sha256:compiled.responseHash,population_query_id:originalId,query_direction:"Departure",from_local:p.fromLocal,to_local:p.toLocal,airport_iana_timezone:p.airportIanaTimezone,fids_retrieval_utc:new Date(now).toISOString(),available_at:raw.available_at.toISOString(),response_hash:compiled.responseHash,provider_api_version:m.providerApiVersion,fids_protocol_version:m.fidsProtocolVersion,openapi_sha256:p.providerContractSha256};
 const members=compiled.rows.map(r=>({...r,...common}));
 if(members.length&&(await c.query(post?postMemberInsert:memberInsert,post?[JSON.stringify(members),p.token]:[JSON.stringify(members)])).rowCount!==members.length)fail("SOURCE_MEMBER_INSERT_INCOMPLETE");
 return {members,availableMs:dbMs(raw.available_at)};
}
async function sourceStorageReady(pool,p){
 return transaction(pool,p,true,async c=>{
  const v=one(await c.query("SELECT NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='clean.flight_population'::regclass AND conname='flight_population_key') AS modern, EXISTS(SELECT 1 FROM pg_index i JOIN pg_class x ON x.oid=i.indexrelid WHERE i.indrelid='clean.flight_population'::regclass AND x.relname='flight_population_observation_key' AND i.indisunique AND i.indisvalid AND i.indpred IS NULL AND pg_get_indexdef(i.indexrelid) LIKE '%(population_query_id, analytic_identity_id, population_role)') AS exact_index, bool_and(has_table_privilege(current_user,n,'INSERT') AND has_table_privilege(current_user,n,'SELECT')) AS custody FROM unnest(ARRAY['clean.fids_query_response','clean.flight_population','clean.phase5_fids_original_binding_v39']) n"));
  if(v.modern!==true||v.exact_index!==true||v.custody!==true)return false;
  // Exact reviewed Phase5B hardening of the existing B0062 membership
  // trigger. SOURCE never receives direct population membership writes.
  const t=one(await c.query("SELECT p.prosrc,p.prosecdef,p.proconfig,p.proowner=(SELECT relowner FROM pg_class WHERE oid='clean.population_research_membership'::regclass) AS owned, EXISTS(SELECT 1 FROM pg_trigger t WHERE t.tgrelid='clean.flight_population'::regclass AND t.tgfoid=p.oid AND t.tgname='trg_flight_population_research_membership' AND t.tgtype=5 AND t.tgenabled IN ('O','A')) AS exact_trigger, (SELECT count(*)::int FROM pg_trigger t WHERE t.tgfoid=p.oid AND NOT t.tgisinternal) AS attached, has_function_privilege(current_user,p.oid,'EXECUTE') AS direct_execute, has_any_column_privilege(current_user,'clean.population_research_membership','INSERT') AS direct_insert, has_table_privilege(current_user,'clean.population_research_membership','UPDATE') AS direct_update, has_table_privilege(current_user,'clean.population_research_membership','DELETE') AS direct_delete, has_sequence_privilege(current_user,pg_get_serial_sequence('clean.flight_population','id'),'USAGE') AS seq FROM pg_proc p WHERE p.oid='clean.ensure_population_research_membership()'::regprocedure"));
  const expected="BEGIN IF NEW.source_type = 'fids' THEN INSERT INTO clean.population_research_membership (population_member_id,batch_id,source_airport_icao,source_airport_tier, window_start_utc,window_end_utc,cutoff_utc,query_direction,population_role, source_type,observed_via_webhook,created_at_utc) VALUES (NEW.population_member_id,NEW.batch_id,NEW.source_airport_icao,NEW.source_airport_tier, NEW.window_start_utc,NEW.window_end_utc,NEW.cutoff_utc,NEW.query_direction,NEW.population_role, 'fids',NEW.observed_via_webhook,NEW.created_at) ON CONFLICT (population_member_id) DO NOTHING; END IF; RETURN NEW; END";
  return typeof t.prosrc==="string"&&t.prosrc.trim().replace(/\s+/g," ")===expected&&t.prosecdef===true&&t.owned===true&&t.exact_trigger===true&&t.attached===1&&Array.isArray(t.proconfig)&&t.proconfig.length===1&&t.proconfig[0]==="search_path=pg_catalog, pg_temp"&&t.direct_execute===false&&t.direct_insert===false&&t.direct_update===false&&t.direct_delete===false&&t.seq===true;
 });
}
// Operational no-paid audit: invoke the SAME code-owned SOURCE storage/ACL
// check used immediately before a paid reservation, under the existing
// restricted SOURCE role and a read-only SQL transaction. This is NOT a
// reviewed role-plan substitute or SOURCE authorization.
export async function inspectProductionSourceStorageReadOnly({pool}){
 try{
  if(typeof pool?.connect!=="function")return Object.freeze({
   status:"EXISTING_SOURCE_CODE_VISIBLE_STORAGE_HOLD",codeVisibleOnly:true,
   independentlyReviewedRolePlan:false,providerCalls:0,databaseWrites:0,paidGo:false});
  const match=await sourceStorageReady(pool,{kind:"SOURCE"});
  return Object.freeze({
   status:match===true?"EXISTING_SOURCE_CODE_VISIBLE_STORAGE_MATCH_NOT_APPROVAL":
    "EXISTING_SOURCE_CODE_VISIBLE_STORAGE_HOLD",
   codeVisibleOnly:true,independentlyReviewedRolePlan:false,
   providerCalls:0,databaseWrites:0,paidGo:false});
 }catch{return Object.freeze({
  status:"EXISTING_SOURCE_CODE_VISIBLE_STORAGE_HOLD",codeVisibleOnly:true,
  independentlyReviewedRolePlan:false,providerCalls:0,databaseWrites:0,paidGo:false});}
}
function sourceClaim(p,c){return c?.opportunityId===p.frame.opportunityId&&c?.attemptId===p.token&&c?.requestSha256===p.frame.sha256&&c?.status==="RESERVED_COMMITTED";}
// Independent exact readback also supports restart reconciliation; no new
// write or provider call. Do not read expired source content or return bytes.
// The caller must still authenticate the real reviewed binding and role.
const originalReadSql="SELECT b.population_query_id::text AS id,b.reservation_sha256,b.query_digest,b.manifest_sha256,b.response_hash,b.decoded_original_body_sha256,b.rights_review_sha256,b.normalized_members_count,b.source_expires_at_utc,b.bound_at_utc,r.response_hash AS raw_hash,r.raw_payload,r.available_at,r.fids_retrieval_utc,r.raw_persisted_at_utc,r.source_airport_icao,r.query_direction,r.provider_api_version,r.fids_protocol_version,r.openapi_sha256,r.from_local,r.to_local,r.airport_iana_timezone,r.service_window_start_utc,r.service_window_end_utc FROM clean.phase5_fids_original_binding_v39 b JOIN clean.fids_query_response r USING(population_query_id) WHERE b.reservation_sha256=$1 AND b.source_expires_at_utc>clock_timestamp() AND r.raw_expired_at_utc IS NULL AND r.raw_payload IS NOT NULL";
export function readProductionSourceOriginal({binding:p,pool,expected=null}){
 if(!bindings.has(p)||p.kind!=="SOURCE"||!p.sourceCustody)fail("SOURCE_CUSTODY_NOT_BOUND");
 return transaction(pool,p,true,async(c,now)=>{
  const got=await c.query(originalReadSql,[p.token]);
  return got.rowCount===0?null:verifyCommittedSource(c,now,p,one(got),expected,null);
 });
}
// Shared exact readback: the paid child and the independent historical
// PRE reader use the same custody/normalization checks, not two readers.
async function verifyCommittedSource(c,now,p,a,expected,pre){
  const m=p.sourceCustody,env=a.raw_payload,e=env?.originalDecodedEntityBodyEvidence;
  if(a.reservation_sha256!==p.token||a.query_digest!==p.physicalRequestSha256||a.manifest_sha256!==p.manifestSha256||a.rights_review_sha256!==p.rightsSha256||a.response_hash!==a.raw_hash||!sha(a.response_hash)||a.source_airport_icao!==p.airportIcao||a.query_direction!=="Departure"||a.provider_api_version!==m.providerApiVersion||a.fids_protocol_version!==m.fidsProtocolVersion||a.openapi_sha256!==p.providerContractSha256||a.from_local!==p.fromLocal||a.to_local!==p.toLocal||a.airport_iana_timezone!==p.airportIanaTimezone||dbMs(a.service_window_start_utc)!==p.from||dbMs(a.service_window_end_utc)!==p.to||!count(a.normalized_members_count)||dbMs(a.source_expires_at_utc)<=now||dbMs(a.source_expires_at_utc)>utc(m.rightsNotAfterUtc)||dbMs(a.source_expires_at_utc)>dbMs(a.available_at)+m.sourceAccessSeconds*1000||dbMs(a.fids_retrieval_utc)>dbMs(a.raw_persisted_at_utc)||dbMs(a.raw_persisted_at_utc)>dbMs(a.available_at)||dbMs(a.available_at)>dbMs(a.bound_at_utc)||dbMs(a.bound_at_utc)>now)fail("SOURCE_CUSTODY_READBACK");
  if(env?.originalDecodedEntityBodyPreserved!==true||env.originalHttpWireBytesPreserved!==false||e?.representation!=="FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE"||e.bodySha256!==a.decoded_original_body_sha256||typeof e.bodyBase64!=="string"||!count(e.bodyLengthBytes)||e.bodyLengthBytes<1||e.bodyLengthBytes>4194304||env.canonicalEnvelopeHashSchema!=="v39.fids-envelope-canonical-sha256.v1"||fidsEnvelopeDigest(env)!==env.canonicalEnvelopeSha256)fail("SOURCE_ENVELOPE_READBACK");
  const body=Buffer.from(e.bodyBase64,"base64");
  if(body.length!==e.bodyLengthBytes||body.toString("base64")!==e.bodyBase64||digest(body)!==a.decoded_original_body_sha256)fail("SOURCE_BODY_READBACK");
  // Recompile exact original, preserving the same identity and population.
  // Legacy response_hash uses insertion order; the supplementary canonical
  // hash authenticates the JSONB round trip, not a provider signature.
  const rebuilt=compileFidsSource(body,p,a.id,dbMs(a.fids_retrieval_utc));
  if(rebuilt.envelope.canonicalEnvelopeSha256!==env.canonicalEnvelopeSha256||rebuilt.responseHash!==a.response_hash||rebuilt.rows.length!==a.normalized_members_count)fail("SOURCE_NORMALIZATION_READBACK");
  const rows=await c.query("SELECT "+Object.keys(memberColumns).slice(0,16).join(",")+",response_hash,source_airport_icao,source_type,provider_content_expired_at_utc,available_at,available_at=(SELECT q.available_at FROM clean.fids_query_response q WHERE q.population_query_id=$1) AS exact_parent_clock FROM clean.flight_population WHERE population_query_id=$1",[a.id]);
  const byId=new Map(rebuilt.rows.map(x=>[x.population_role+"|"+x.analytic_identity_id,x]));
  if(rows.rowCount!==a.normalized_members_count||byId.size!==rows.rowCount)fail("SOURCE_MEMBER_COUNT_READBACK");
  for(const r of rows.rows){
   const k=r.population_role+"|"+r.analytic_identity_id,x=byId.get(k);
   if(!x||r.response_hash!==a.response_hash||r.source_airport_icao!==p.airportIcao||r.source_type!=="fids"||r.provider_content_expired_at_utc!==null||r.exact_parent_clock!==true||dbMs(r.available_at)!==dbMs(a.available_at))fail("SOURCE_MEMBER_READBACK");
   for(const key of Object.keys(x)){const actual=r[key] instanceof Date?r[key].toISOString():r[key];if(actual!==x[key])fail("SOURCE_MEMBER_VALUE_READBACK");}
   byId.delete(k);
  }
  if(byId.size||expected&&(expected.originalId!==a.id||expected.originalSha256!==a.decoded_original_body_sha256||expected.memberCount!==a.normalized_members_count))fail("SOURCE_EXPECTED_READBACK");
  if(pre){
   const allowed=pre.allowed;sourceScope(allowed,p);
   if(allowed.state!=="ACTIVE"||allowed.last_reserved_attempt!==1)fail("PRE_SOURCE_RESERVATION_SCOPE");
   const reservation=one(await c.query("SELECT committed_at_utc FROM clean.phase5_fids_physical_attempt_v39 WHERE reservation_sha256=$1 AND manifest_sha256=$2 AND query_digest=$3 AND github_run_id=$4",[p.token,p.manifestSha256,p.physicalRequestSha256,p.githubRunId]));
   if(dbMs(reservation.committed_at_utc)>dbMs(a.fids_retrieval_utc))fail("PRE_SOURCE_RESERVATION_CLOCK");
   const at=dbMs(one(await c.query("SELECT clock_timestamp() AS now")).now);
   if(at<now)fail("PRE_SOURCE_CLOCK_REGRESSION");
   if(pre.candidateSelection){
    if(at>=dbMs(a.source_expires_at_utc)||at>=utc(p.sourceCustody.rightsNotAfterUtc))return permitCandidateEmpty("PRE_CANDIDATE_CUSTODY_EXPIRED");
    return selectPermitReviewCandidates(p,pre.candidateSelection,a,rebuilt.rows,at);
   }
   return materialFromVerifiedOriginal(p,pre,a,rebuilt.rows,body,at);
  }
  return Object.freeze({status:"VERIFIED_COMMIT",opportunityId:p.frame.opportunityId,attemptId:p.token,requestSha256:p.frame.sha256,originalId:a.id,originalSha256:a.decoded_original_body_sha256,responseHash:a.response_hash,memberCount:a.normalized_members_count,availableAtUtc:a.available_at.toISOString(),sourceExpiresAtUtc:a.source_expires_at_utc.toISOString(),enrollmentPending:true});
}
// W064/W076: the independent reviewer can inspect exact committed SOURCE
// candidates BEFORE a permit exists. This is a private factual projection,
// not identity/rights/permit review or a new signer. Only an existing
// independently scoped reviewer may consume it; no paid binding is created.
function validPermitCandidateTrust(pool,trust,assertCommissioned,signal){
 const lim=trust?.limits;
 return !(typeof pool?.connect!=="function"||typeof assertCommissioned!=="function"||typeof signal?.aborted!=="boolean"||!trust||![trust.manifestSha256,trust.rightsSha256,trust.providerContractSha256,trust.releaseSha256].every(sha)||!lim||!Number.isSafeInteger(lim.timeoutMs)||lim.timeoutMs<1||lim.timeoutMs>3600000||!Number.isSafeInteger(lim.maxBodyBytes)||lim.maxBodyBytes<1||lim.maxBodyBytes>4194304||!Number.isSafeInteger(lim.maxRows)||lim.maxRows<1||lim.maxRows>10000||!Number.isSafeInteger(lim.sourceAccessSeconds)||lim.sourceAccessSeconds<1||lim.sourceAccessSeconds>82800||(trust.conditionalProtocolSha256!==undefined&&!sha(trust.conditionalProtocolSha256)));
}
const permitCandidateEmpty=status=>Object.freeze({status,selected:0,eligible:0,providerCalls:0,databaseWrites:0,permitIssued:false,scientificPreVerified:false});
// Read only metadata of original bindings, never bodies, from the existing
// ledger. This supplies the actual independent reviewer with due originals
// rather than requiring a manually enumerated reference list. An opaque
// digest cursor uses the original SQL timestamps and never grants authority.
export async function readProductionPrePermitReferences({pool,sourceReadTrust,limit,afterQueryDigest=null,assertCommissioned,signal}){
 const trust=structuredClone(sourceReadTrust);
 if(!validPermitCandidateTrust(pool,trust,assertCommissioned,signal)||!Number.isSafeInteger(limit)||limit<1||limit>96||afterQueryDigest!==null&&!sha(afterQueryDigest))fail("PRE_CANDIDATE_REFERENCE_SCOPE");
 const empty=status=>Object.freeze({status,selected:0,providerCalls:0,databaseWrites:0});
 if(signal.aborted||await assertCommissioned()!==true||signal.aborted)return empty("PRE_CANDIDATE_HOLD");
 const result=await transaction(pool,{kind:"SOURCE"},true,async(c,now)=>{
  if(now>=utc(trust.limits.rightsNotAfterUtc))return empty("PRE_CANDIDATE_CUSTODY_EXPIRED");
  const at=new Date(now).toISOString();
  const z=await c.query("SELECT q.query_digest,q.github_run_id,q.run_day_index,q.early_draw_sha256 FROM clean.phase5_fids_allowed_query_v39 q JOIN clean.phase5_fids_original_binding_v39 b ON b.query_digest=q.query_digest AND b.manifest_sha256=q.manifest_sha256 AND b.rights_review_sha256=q.rights_review_sha256 LEFT JOIN clean.phase5_fids_allowed_query_v39 a ON a.query_digest=$6 AND a.manifest_sha256=$1 AND a.reviewed_release_sha256=$2 AND a.rights_review_sha256=$3 AND a.provider_contract_sha256=$4 WHERE q.manifest_sha256=$1 AND q.reviewed_release_sha256=$2 AND q.rights_review_sha256=$3 AND q.provider_contract_sha256=$4 AND q.state='ACTIVE' AND q.last_reserved_attempt=1 AND b.source_expires_at_utc>$5::timestamptz AND q.service_window_end_utc-CASE q.horizon WHEN 'T-24h' THEN interval '24 hours' WHEN 'T-6h' THEN interval '6 hours' WHEN 'T-90m' THEN interval '90 minutes' END>$5::timestamptz AND (a.query_digest IS NULL OR (q.prediction_cutoff_utc,q.query_digest)>(a.prediction_cutoff_utc,a.query_digest)) ORDER BY q.prediction_cutoff_utc,q.query_digest LIMIT $7",[trust.manifestSha256,trust.releaseSha256,trust.rightsSha256,trust.providerContractSha256,at,afterQueryDigest,limit]);
  if(!Array.isArray(z.rows)||z.rowCount!==z.rows.length||z.rows.length>limit||new Set(z.rows.map(x=>x.query_digest)).size!==z.rows.length||z.rows.some(x=>!sha(x.query_digest)||!runId(x.github_run_id)||!sha(x.early_draw_sha256)||!Number.isInteger(x.run_day_index)||x.run_day_index<1||x.run_day_index>31))fail("PRE_CANDIDATE_REFERENCE_ROWS");
  const end=dbMs(one(await c.query("SELECT clock_timestamp() AS now")).now);
  if(end<now||end>=utc(trust.limits.rightsNotAfterUtc))return empty("PRE_CANDIDATE_CUSTODY_EXPIRED");
  const refs=z.rows.map(x=>Object.freeze({queryDigestSha256:x.query_digest,githubRunId:x.github_run_id,runDayIndex:x.run_day_index,earlyDrawSha256:x.early_draw_sha256}));
  const out={status:refs.length?"PRE_CANDIDATE_REFERENCES_PRIVATE_NO_GO":"NO_DUE_WORK",selected:refs.length,observedAtUtc:new Date(end).toISOString(),providerCalls:0,databaseWrites:0};
  Object.defineProperty(out,"privateReferences",{value:Object.freeze(refs),enumerable:false});return Object.freeze(out);
 });
 return signal.aborted||await assertCommissioned()!==true||signal.aborted?empty("PRE_CANDIDATE_HOLD"):result;
}
// One bounded original page per wake, with transient selection cursors.
// The existing protected independent signer consumes the private output.
// No private source bytes or member identity survives between wakes except
// the exact opaque reference/cursor needed to scan a bounded original.
export function createProductionPrePermitCandidateSweep({pool,sourceReadTrust,limit,assertCommissioned,signal}){
 const trust=structuredClone(sourceReadTrust);
 if(!validPermitCandidateTrust(pool,trust,assertCommissioned,signal)||!Number.isSafeInteger(limit)||limit<1||limit>96)fail("PRE_CANDIDATE_SWEEP_SCOPE");
 let afterQueryDigest=null,current=null,afterFlightInstanceId=null,running=false;
 return async()=>{
  if(running)fail("PRE_CANDIDATE_SWEEP_OVERLAP");running=true;
  try{
   if(signal.aborted)return permitCandidateEmpty("PRE_CANDIDATE_HOLD");
   if(!current){
    let page;try{page=await readProductionPrePermitReferences({pool,sourceReadTrust:trust,limit:1,afterQueryDigest,assertCommissioned,signal})}catch{return permitCandidateEmpty("PRE_CANDIDATE_SELECTION_UNAVAILABLE")}
    if(page.status==="NO_DUE_WORK"){afterQueryDigest=null;return permitCandidateEmpty("NO_DUE_WORK")}
    if(page.selected!==1)return permitCandidateEmpty(page.status);
    current=page.privateReferences[0];afterFlightInstanceId=null;
   }
   let result;
   try{result=await readProductionPrePermitCandidates({pool,sourceReadTrust:trust,reference:current,limit,afterFlightInstanceId,assertCommissioned,signal})}
   catch{
    // A malformed/unavailable original cannot permanently strand peers.
    // This is a read-only hold, not an absent original or scientific result.
    afterQueryDigest=current.queryDigestSha256;current=null;afterFlightInstanceId=null;
    return permitCandidateEmpty("PRE_CANDIDATE_ORIGINAL_UNVERIFIED");
   }
   if(result.status==="PRE_CANDIDATE_HOLD")return result;
   if(result.hasMore)afterFlightInstanceId=result.privateNextCursor;
   else{afterQueryDigest=current.queryDigestSha256;current=null;afterFlightInstanceId=null}
   return result;
  }finally{running=false}
 };
}
export async function readProductionPrePermitCandidates({pool,sourceReadTrust,reference,limit,afterFlightInstanceId=null,assertCommissioned,signal}){
 const trust=structuredClone(sourceReadTrust),ref=structuredClone(reference),lim=trust?.limits;
 if(!validPermitCandidateTrust(pool,trust,assertCommissioned,signal)||!ref||Object.keys(ref).length!==4||!sha(ref.queryDigestSha256)||!runId(ref.githubRunId)||!Number.isInteger(ref.runDayIndex)||ref.runDayIndex<1||ref.runDayIndex>31||!sha(ref.earlyDrawSha256)||!Number.isSafeInteger(limit)||limit<1||limit>96||(afterFlightInstanceId!==null&&!/^leg:(?:p5v1|g5a):[a-zA-Z0-9:|._-]{5,196}$/.test(afterFlightInstanceId)))fail("PRE_CANDIDATE_SCOPE");
 const rightsEnd=utc(lim.rightsNotAfterUtc);
 const empty=status=>Object.freeze({status,selected:0,eligible:0,providerCalls:0,databaseWrites:0,permitIssued:false,scientificPreVerified:false});
 if(signal.aborted||await assertCommissioned()!==true||signal.aborted)return empty("PRE_CANDIDATE_HOLD");
 const result=await transaction(pool,{kind:"SOURCE"},true,async(c,now)=>{
  if(now>=rightsEnd)return empty("PRE_CANDIDATE_CUSTODY_EXPIRED");
  const q=await c.query(sourceQuerySql,[ref.queryDigestSha256,trust.manifestSha256]);
  if(q.rowCount===0)return empty("PRE_CANDIDATE_ORIGINAL_UNAVAILABLE");
  const allowed=one(q);
  if(allowed.query_digest!==ref.queryDigestSha256||allowed.manifest_sha256!==trust.manifestSha256||allowed.github_run_id!==ref.githubRunId||allowed.run_day_index!==ref.runDayIndex||allowed.early_draw_sha256!==ref.earlyDrawSha256||allowed.reviewed_release_sha256!==trust.releaseSha256||allowed.rights_review_sha256!==trust.rightsSha256||allowed.provider_contract_sha256!==trust.providerContractSha256||!Object.hasOwn(horizonOffset,allowed.horizon))fail("PRE_CANDIDATE_SOURCE_SCOPE");
  if(allowed.state!=="ACTIVE"||allowed.last_reserved_attempt!==1)return empty("PRE_CANDIDATE_ORIGINAL_UNAVAILABLE");
  // No member can remain prospective after the last possible cutoff.
  if(now>=dbMs(allowed.service_window_end_utc)-horizonOffset[allowed.horizon])return empty("PRE_CANDIDATE_WINDOW_ELAPSED");
  const token=digest([trust.manifestSha256,ref.queryDigestSha256,ref.githubRunId,"1"].join("|")),original=await c.query(originalReadSql,[token]);
  if(original.rowCount===0)return empty("PRE_CANDIDATE_ORIGINAL_UNAVAILABLE");
  const a=one(original),p=historicalSourceBinding(allowed,a,trust);
  return verifyCommittedSource(c,now,p,a,null,{allowed,candidateSelection:{limit,afterFlightInstanceId}});
 });
 if(signal.aborted||await assertCommissioned()!==true||signal.aborted)return empty("PRE_CANDIDATE_HOLD");
 return result;
}
function selectPermitReviewCandidates(p,{limit,afterFlightInstanceId},a,rows,at){
 const expiry=dbMs(a.source_expires_at_utc),available=dbMs(a.available_at),bound=dbMs(a.bound_at_utc),offset=horizonOffset[p.horizon],iso=x=>new Date(x).toISOString();
 const claims=new Map();
 for(const m of rows)if(typeof m.canonical_flight_instance_id==="string"&&m.population_role==="requested_airport_primary")claims.set(m.canonical_flight_instance_id,(claims.get(m.canonical_flight_instance_id)??0)+1);
 let excluded=0,elapsed=0;const candidates=[];
 for(const m of rows){
  const id=m.canonical_flight_instance_id,conditional=typeof id==="string"&&/^leg:g5a:[a-f0-9]{64}$/.test(id),native=typeof id==="string"&&id.startsWith("leg:p5v1:");
  if((!conditional&&!native)||claims.get(id)!==1||m.analytic_identity_id!==id||m.population_role!=="requested_airport_primary"||m.dep_airport_icao!==p.airportIcao||!m.dep_scheduled_utc||
   (conditional?(!p.sourceCustody.conditionalService||m.scope_classification!=="unknown"||m.codeshare_resolution_status!=="g5a_conditional_operator_composite_no_native_id"||!m.flight_number||!m.arr_airport_icao):(m.scope_classification!=="confirmed_core"||m.codeshare_resolution_status!=="confirmed_operating_leg"))){excluded++;continue}
  const selected=utc(m.dep_scheduled_utc),cutoff=selected-offset;
  if(selected<p.from||selected>=p.to||available>cutoff||bound>at||at>=Math.min(cutoff,expiry)){elapsed++;continue}
  candidates.push(Object.freeze({manifestSha256:p.manifestSha256,queryDigestSha256:p.physicalRequestSha256,expectedSourcePopulationQueryId:a.id,expectedSourceResponseSha256:a.response_hash,runDayIndex:p.runDayIndex,slot:p.slot,horizon:p.horizon,airportIcao:p.airportIcao,flightInstanceId:id,expectedGithubSourceRunId:p.githubRunId,expectedReviewedReleaseSha256:p.reviewedReleaseSha256,expectedReviewedSourceRightsSha256:p.rightsSha256,expectedProviderContractSha256:p.providerContractSha256,expectedEarlyDrawSha256:p.earlyDrawSha256,selectedTNativeUtc:m.dep_scheduled_utc,cutoffUtc:iso(cutoff),sourceAvailableAtUtc:iso(available),sourceBoundAtUtc:iso(bound),sourceExpiresAtUtc:iso(expiry),observedAtUtc:iso(at),candidateIdentityTier:conditional?"CONDITIONAL_QUERY_FILTERED_SERVICE":"PROVIDER_NATIVE_OPERATING_LEG",...(conditional?{candidateProtocolSha256:p.sourceCustody.conditionalService.protocolSha256,candidateStableServiceKeySha256:id.slice("leg:g5a:".length),candidateOperatorFlightNumber:m.flight_number,candidateDestinationIcao:m.arr_airport_icao}:{})}));
 }
 candidates.sort((a,b)=>a.flightInstanceId<b.flightInstanceId?-1:a.flightInstanceId>b.flightInstanceId?1:0);
 const remaining=candidates.filter(m=>afterFlightInstanceId===null||m.flightInstanceId>afterFlightInstanceId),page=remaining.slice(0,limit);
 const out={status:"PRE_PERMIT_CANDIDATES_PRIVATE_NO_GO",selected:page.length,eligible:candidates.length,excluded,elapsed,hasMore:remaining.length>page.length,observedAtUtc:iso(at),providerCalls:0,databaseWrites:0,permitIssued:false,scientificPreVerified:false};
 Object.defineProperties(out,{privateCandidates:{value:Object.freeze(page),enumerable:false},privateNextCursor:{value:out.hasMore?page.at(-1).flightInstanceId:null,enumerable:false}});return Object.freeze(out);
}
// Static read limits are the already reviewed SOURCE custody/transport
// limits, shared by the protected startup. They are not inferred from raw
// provider content or given a new default. No credentials are needed.
 export function prepareProductionPreMaterial({pool,permit,claim,sourceReadTrust,supplemental=[]}){
  if(!claim)fail("PRE_MATERIAL_SCOPE");
  return readPreMaterial({pool,permit,claim,sourceReadTrust,supplemental},false);
 }
 // An independent reviewer must verify the committed original BEFORE the
 // PRE queue can claim a signed packet. Reuse the same restricted source
 // readback, with the actual source expiry and immutable forecast cutoff.
 // This function creates no permit, signature, lease, or write authority.
 export function readProductionPreReviewMaterial({pool,permit,sourceReadTrust,supplemental=[]}){
  return readPreMaterial({pool,permit,sourceReadTrust,supplemental},true);
 }
 function readPreMaterial({pool,permit,claim,sourceReadTrust,supplemental=[]},reviewOnly){
  recordWeather()?.refresh();
  if(!permit||typeof pool?.connect!=="function"||!Array.isArray(supplemental)||supplemental.length>48)fail("PRE_MATERIAL_SCOPE");
  supplemental=structuredClone(supplemental);
  const v=structuredClone(permit),trust=structuredClone(sourceReadTrust),lim=trust?.limits;
  if(reviewOnly&&(!Object.hasOwn(horizonOffset,v.horizon)||!sha(v.expectedSourceResponseSha256)))fail("PRE_REVIEW_MATERIAL_SCOPE");
  // The read-only projection is not a claimed task and has no lease.
  const k=reviewOnly?{manifestSha256:v.manifestSha256,rightsSha256:v.expectedReviewedSourceRightsSha256,queryDigestSha256:v.queryDigestSha256,populationQueryId:v.expectedSourcePopulationQueryId,sourceResponseSha256:v.expectedSourceResponseSha256,flightInstanceId:v.flightInstanceId,horizon:v.horizon,selectedNativeTUtc:v.selectedTNativeUtc,cutoffUtc:new Date(utc(v.selectedTNativeUtc)-horizonOffset[v.horizon]).toISOString()}:structuredClone(claim);
  if(!trust||!lim||![trust.manifestSha256,trust.rightsSha256,trust.providerContractSha256].every(sha)||
   v.manifestSha256!==trust.manifestSha256||k.manifestSha256!==trust.manifestSha256||v.expectedReviewedSourceRightsSha256!==trust.rightsSha256||k.rightsSha256!==trust.rightsSha256||v.expectedProviderContractSha256!==trust.providerContractSha256||
   !sha(v.queryDigestSha256)||v.queryDigestSha256!==k.queryDigestSha256||!runId(v.expectedGithubSourceRunId)||v.expectedSourcePopulationQueryId!==k.populationQueryId||v.expectedSourceResponseSha256!==k.sourceResponseSha256||
   !Number.isSafeInteger(lim.timeoutMs)||lim.timeoutMs<1||lim.timeoutMs>3600000||!Number.isSafeInteger(lim.maxBodyBytes)||lim.maxBodyBytes<1||lim.maxBodyBytes>4194304||!Number.isSafeInteger(lim.maxRows)||lim.maxRows<1||lim.maxRows>10000||!Number.isSafeInteger(lim.sourceAccessSeconds)||lim.sourceAccessSeconds<1||lim.sourceAccessSeconds>82800||
   (trust.conditionalProtocolSha256!==undefined&&!sha(trust.conditionalProtocolSha256)))fail("PRE_HISTORICAL_READ_SCOPE");
  const rightsEnd=utc(lim.rightsNotAfterUtc),cutoff=utc(k.cutoffUtc),expiry=reviewOnly?Infinity:utc(k.sourceExpiresAtUtc),lease=reviewOnly?Infinity:utc(k.leaseUntilUtc);
  const token=digest([v.manifestSha256,v.queryDigestSha256,v.expectedGithubSourceRunId,"1"].join("|"));
  return transaction(pool,{kind:"SOURCE"},true,async(c,now)=>{
   if(now>=Math.min(rightsEnd,cutoff,expiry,lease))return null;
   // Existing frozen allowed-query row and exact prior irreversible
   // reservation. No private day-index replay and no former run cache.
   const got=await c.query(sourceQuerySql,[v.queryDigestSha256,v.manifestSha256]);
   if(got.rowCount===0)return null;
   const allowed=one(got);
   if(allowed.state!=="ACTIVE"||allowed.last_reserved_attempt!==1||allowed.github_run_id!==v.expectedGithubSourceRunId||allowed.query_digest!==v.queryDigestSha256||allowed.manifest_sha256!==v.manifestSha256||allowed.rights_review_sha256!==trust.rightsSha256||allowed.provider_contract_sha256!==trust.providerContractSha256||allowed.early_draw_sha256!==v.expectedEarlyDrawSha256||allowed.reviewed_release_sha256!==v.expectedReviewedReleaseSha256||allowed.run_day_index!==v.runDayIndex||allowed.horizon!==v.horizon||allowed.slot_id!==v.slot||allowed.airport_icao!==v.airportIcao)fail("PRE_PERMIT_SOURCE_BINDING");
   const original=await c.query(originalReadSql,[token]);
   if(original.rowCount===0)return null;
   const a=one(original);
   if(a.id!==k.populationQueryId||a.response_hash!==k.sourceResponseSha256||a.raw_hash!==k.sourceResponseSha256||a.query_digest!==v.queryDigestSha256||a.reservation_sha256!==token||a.manifest_sha256!==v.manifestSha256||a.rights_review_sha256!==trust.rightsSha256||!reviewOnly&&dbMs(a.source_expires_at_utc)!==expiry)fail("PRE_ORIGINAL_CUSTODY");
   if(reviewOnly){
    const actualExpiry=dbMs(a.source_expires_at_utc);
    if(now>=actualExpiry)return null;
    k.sourceExpiresAtUtc=new Date(actualExpiry).toISOString();
   }
   const p=historicalSourceBinding(allowed,a,trust);
   const pre=validatePrePermit(p,v,k);
   return verifyCommittedSource(c,now,p,a,null,{...pre,allowed,lease,supplemental});
  });
 }
// Historical SOURCE reconstruction is read-only and shares exact geometry,
// custody and normalization with the actual PRE material path.
 function historicalSourceBinding(allowed,a,trust){
  const lim=trust.limits;
   const conditional=a.raw_payload?.fidsRequestContract?.phase5ConditionalService;
   if(conditional!==undefined&&(!conditional||!sha(trust.conditionalProtocolSha256)||conditional.protocolSha256!==trust.conditionalProtocolSha256))fail("PRE_HISTORICAL_CONDITIONAL_SCOPE");
   const iso=x=>new Date(dbMs(x)).toISOString();
   const frame={opportunityId:allowed.query_digest,manifestSha256:allowed.manifest_sha256,contractSha256:trust.providerContractSha256,airportIcao:allowed.airport_icao,fromLocal:allowed.from_local,toLocal:allowed.to_local,direction:"Departure",filters:{withCancelled:true,withCodeshared:true,withCargo:false,withPrivate:false,withLocation:false,withLeg:true},dispatchStartMs:dbMs(allowed.planned_dispatch_utc),dispatchEndMs:dbMs(allowed.hard_latest_dispatch_utc),timeoutMs:lim.timeoutMs,maxBodyBytes:lim.maxBodyBytes,maxRows:lim.maxRows};
   const raw={kind:"SOURCE",manifestSha256:allowed.manifest_sha256,providerContractSha256:trust.providerContractSha256,rightsSha256:trust.rightsSha256,githubRunId:allowed.github_run_id,physicalRequestSha256:allowed.query_digest,airportIcao:allowed.airport_icao,fromLocal:allowed.from_local,toLocal:allowed.to_local,airportIanaTimezone:allowed.airport_iana_timezone,plannedSourceFromUtc:iso(allowed.service_window_start_utc),plannedSourceToUtc:iso(allowed.service_window_end_utc),dispatchStartUtc:iso(allowed.planned_dispatch_utc),dispatchEndUtc:iso(allowed.hard_latest_dispatch_utc),earlyDrawSha256:allowed.early_draw_sha256,reviewedReleaseSha256:allowed.reviewed_release_sha256,runDayIndex:allowed.run_day_index,slot:allowed.slot_id,horizon:allowed.horizon,queryKey:allowed.query_key,predictionCutoffUtc:iso(allowed.prediction_cutoff_utc),sourceCustody:{providerApiVersion:allowed.provider_api_version,fidsProtocolVersion:allowed.fids_protocol_version,sourceAccessSeconds:lim.sourceAccessSeconds,rightsNotAfterUtc:lim.rightsNotAfterUtc,...(conditional?{conditionalService:conditional}:{})},frame,frameSha256:digest(JSON.stringify(frame))};
   const bytes=Buffer.from(JSON.stringify(raw));
   // This object is deliberately NOT registered in the paid binding
   // WeakSet. It never leaves this read-only transaction and cannot be
   // passed to a reservation, prearm or transport entrypoint.
   return parseProductionBinding(bytes,digest(bytes),false);

 }
 function validatePrePermit(p,v,k){
  const cfg=v.selectedTConfig;
  const cutoff=utc(k.cutoffUtc),native=utc(k.selectedNativeTUtc);
  const conditional=v.identityEvidenceTier==="CONDITIONAL_QUERY_FILTERED_SERVICE";
  if(!["PROVIDER_NATIVE_OPERATING_LEG","CONDITIONAL_QUERY_FILTERED_SERVICE",undefined].includes(v.identityEvidenceTier)||
   v.manifestSha256!==p.manifestSha256||v.manifestSha256!==k.manifestSha256||v.queryDigestSha256!==p.physicalRequestSha256||v.queryDigestSha256!==k.queryDigestSha256||
   v.expectedSourcePopulationQueryId!==k.populationQueryId||v.expectedSourceResponseSha256!==k.sourceResponseSha256||v.expectedReviewedSourceRightsSha256!==p.rightsSha256||p.rightsSha256!==k.rightsSha256||
   v.flightInstanceId!==k.flightInstanceId||v.horizon!==p.horizon||v.horizon!==k.horizon||v.selectedTNativeUtc!==k.selectedNativeTUtc||native<p.from||native>=p.to||
   v.runDayIndex!==p.runDayIndex||v.slot!==p.slot||v.airportIcao!==p.airportIcao||v.expectedGithubSourceRunId!==p.githubRunId||v.expectedReviewedReleaseSha256!==p.reviewedReleaseSha256||v.expectedProviderContractSha256!==p.providerContractSha256||v.expectedEarlyDrawSha256!==p.earlyDrawSha256||
   v.expectedRestrictedPreWriterRole!==productionActors.PRE.group||
   ![v.reviewedFrameSha256,v.reviewedConfigSha256,v.independentlyReviewedOperatingLegEvidenceSha256,v.independentlyReviewedNativeTEvidenceSha256,v.independentlyReviewedRunAndRetentionEvidenceSha256,v.frozenBuilderSha256,cfg?.artifactHash].every(sha)||
   !cfg||cfg.verifiedProviderNativeSchedule!==true||cfg.milestone!=="departure.scheduledTime.utc"||cfg.semanticsEvidenceSha256!==v.independentlyReviewedNativeTEvidenceSha256||typeof cfg.version!=="string"||!cfg.version.trim()||cfg.version.length>160||utc(v.builderFrozenAtUtc)>cutoff||
   !Number.isSafeInteger(v.maxPopulationStalenessSeconds)||v.maxPopulationStalenessSeconds<1||v.maxPopulationStalenessSeconds>86400||
   native-cutoff!==({"T-24h":86400000,"T-6h":21600000,"T-90m":5400000}[v.horizon]))fail("PRE_PERMIT_SOURCE_BINDING");
  if(conditional){
   if(v.externalNativeTPhysicalLegAndSourceUseReviewed===true||v.externalConditionalScheduleSourceAndUseReviewed!==true||!sha(v.reviewedStableServiceKeySha256)||v.flightInstanceId!=="leg:g5a:"+v.reviewedStableServiceKeySha256||!sha(v.reviewedProtocolAmendmentSha256)||p.sourceCustody.conditionalService?.protocolSha256!==v.reviewedProtocolAmendmentSha256||typeof v.expectedOperatorFlightNumber!=="string"||!/^[A-Z]{4}$/.test(v.expectedDestinationIcao??""))fail("PRE_CONDITIONAL_REVIEW");
  }else if(v.externalNativeTPhysicalLegAndSourceUseReviewed!==true||v.externalConditionalScheduleSourceAndUseReviewed===true||[v.reviewedProtocolAmendmentSha256,v.reviewedStableServiceKeySha256,v.expectedOperatorFlightNumber,v.expectedDestinationIcao,v.requireProspectiveConditionalSourceMarker].some(x=>x!==undefined))fail("PRE_NATIVE_REVIEW");
  return {permit:v,claim:k,conditional};
 }
 function materialFromVerifiedOriginal(p,pre,a,rows,body,at){
  const {permit:v,claim:k,conditional}=pre,cutoff=utc(k.cutoffUtc),expiry=dbMs(a.source_expires_at_utc),available=dbMs(a.available_at);
  if(a.id!==k.populationQueryId||a.response_hash!==k.sourceResponseSha256||expiry!==utc(k.sourceExpiresAtUtc)||at>=Math.min(cutoff,expiry,pre.lease)||available>cutoff||cutoff-available>v.maxPopulationStalenessSeconds*1000)fail("PRE_ORIGINAL_CUSTODY");
  const members=rows.filter(x=>x.canonical_flight_instance_id===k.flightInstanceId&&x.analytic_identity_id===k.flightInstanceId&&x.population_role==="requested_airport_primary");
  if(members.length!==1)fail("PRE_EXACT_MEMBER");
  const m=members[0];
  if(m.dep_airport_icao!==p.airportIcao||m.dep_scheduled_utc!==k.selectedNativeTUtc||
   (conditional?(m.scope_classification!=="unknown"||m.codeshare_resolution_status!=="g5a_conditional_operator_composite_no_native_id"||m.flight_number!==v.expectedOperatorFlightNumber||m.arr_airport_icao!==v.expectedDestinationIcao):(m.scope_classification!=="confirmed_core"||m.codeshare_resolution_status!=="confirmed_operating_leg")))fail("PRE_MEMBER_IDENTITY");
  const receipt={requestSha256:p.frame.sha256,bodySha256:a.decoded_original_body_sha256,opportunityId:p.frame.opportunityId,manifestSha256:p.manifestSha256,availableMs:available,expiryMs:expiry,observedMs:at};
  const [draft]=draftFidsMembers(body,p.frame,receipt,[{memberKey:k.flightInstanceId,identityReviewed:true,rightsReviewed:true,conditionalScopeReviewed:conditional,cutoffMs:cutoff,originIcao:m.dep_airport_icao,destinationIcao:m.arr_airport_icao,flightNumber:m.flight_number,providerRecordKey:conditional?null:m.provider_record_key,originalSelectedDepartureMs:utc(k.selectedNativeTUtc)}]);
  if(draft.status!==(conditional?"MATCHED_CONDITIONAL_TEMPORARY_FIELD_DRAFT":"MATCHED_TEMPORARY_FIELD_DRAFT"))fail("PRE_MEMBER_DRAFT");
  const scope={manifestSha256:k.manifestSha256,rightsSha256:k.rightsSha256,queryDigestSha256:k.queryDigestSha256,sourceResponseSha256:k.sourceResponseSha256,populationQueryId:k.populationQueryId,flightInstanceId:k.flightInstanceId,frameSha256:v.reviewedFrameSha256,configSha256:v.reviewedConfigSha256,selectedTVersion:v.selectedTConfig.milestone+":"+v.selectedTConfig.version+":"+v.selectedTConfig.artifactHash,runDayIndex:v.runDayIndex,horizon:k.horizon,selectedNativeTUtc:k.selectedNativeTUtc,cutoffUtc:k.cutoffUtc,sourceExpiresAtUtc:k.sourceExpiresAtUtc};
  // Only temporary selected fields survive the read transaction; no raw
  // response bytes, additional identifier ledger or optional provider call.
  // Inputs worked out here fill only the names nothing was handed in for.
  const availableAtUtc=new Date(available).toISOString(),own={memberKey:k.flightInstanceId,originIcao:m.dep_airport_icao};
  const given=pre.supplemental??[];
  const worked=[...boardCongestionRows({...own,count:departuresInHourAround(body,p.frame,receipt,utc(k.selectedNativeTUtc),{fromMs:p.from,toMs:p.to}),bodySha256:a.decoded_original_body_sha256,availableAtUtc}),
   ...(recordWeather()?.rows({...own,selectedNativeTUtc:k.selectedNativeTUtc,anchorUtc:availableAtUtc})??[])];
  const supplemental=[...given,...worked.filter(w=>!given.some(x=>x?.field===w.field))];
  // More inputs from the same bytes, noted only; they never reach the signed record.
  refreshFaa();refreshDestinationWeather();
  let selfRow=null;
  // Used only to look up history; never stored with the record.
  const lookup={origin:m.dep_airport_icao,destination:m.arr_airport_icao,anchorUtc:availableAtUtc};
  rememberExtended(k.flightInstanceId+"|"+k.horizon,()=>{
   const board=departureBoardFor(body,p.frame,receipt,{scheduledMs:utc(k.selectedNativeTUtc),destinationIcao:m.arr_airport_icao,flightNumber:m.flight_number});
   if(board)noteBoard(board.rows,{airport:m.dep_airport_icao,windowStartMs:p.from,windowEndMs:p.to,observedAtMs:available});
   selfRow=board?.self??null;
   if(selfRow?.airline?.icao)lookup.airline=selfRow.airline.icao;
   if(selfRow)Object.assign(lookup,flightMarks(k.flightInstanceId,selfRow));
   const report=recordWeather()?.report({originIcao:m.dep_airport_icao,anchorUtc:availableAtUtc})??null;
   const forecast=recordWeather()?.forecast({originIcao:m.dep_airport_icao,anchorUtc:availableAtUtc})??null;
   return {...(board?boardFeatures(board.rows,board.self,m.dep_airport_icao):{}),...weatherFeatures(report,available),
    ...runwayWindFeatures(report,board?.self.departure?.runway),...forecastFeatures(forecast,utc(k.selectedNativeTUtc),available),
    ...airportFeatures(m.dep_airport_icao,m.arr_airport_icao),...faaFeatures(m.dep_airport_icao,m.arr_airport_icao,available),
    ...destinationWeatherFeatures(m.arr_airport_icao,Date.parse(String(board?.self.arrival?.scheduledTime?.utc??"").replace(" ","T")),available,undefined,cutoff),
    ...(board?updateAgeFeatures(board.self,available):{}),...readingAgeFeatures(cutoff,available),identity_conditional:+Boolean(conditional)};
  },lookup,
  ()=>licensedObservation(selfRow,{originIcao:m.dep_airport_icao,destinationIcao:m.arr_airport_icao}));
  return preparedBaseMaterial(scope,draft,at,pre.lease,p.frame.dispatchStartMs,{bodySha256:a.decoded_original_body_sha256,availableAtUtc},supplemental);
 }
 function preparedBaseMaterial(scope,draft,observed,lease,plannedRequestMs,sourceEvidence,supplemental=[]){
  const cutoff=utc(scope.cutoffUtc),expiry=utc(scope.sourceExpiresAtUtc);
  const result={observedAtUtc:new Date(observed).toISOString(),plannedRequestMs,buildAt(issuedAtUtc,_claim,omitOptional=false){
   const issued=utc(issuedAtUtc);
   if(issued<observed||issued+2000>=Math.min(cutoff,expiry,lease))fail("PRE_MATERIAL_CLOCK");
   const selection=selectBoundPreFeatures({memberKey:scope.flightInstanceId,horizon:scope.horizon,selectedNativeTUtc:scope.selectedNativeTUtc,cutoffUtc:scope.cutoffUtc,issuedAtUtc,sourceDraft:draft,sourceRecordId:scope.sourceResponseSha256,supplemental:omitOptional?[]:supplemental});
   return {scope:{...scope,issuedAtUtc},features:selection.features};
  }};
  Object.defineProperty(result,"privateSourceEvidence",{value:Object.freeze({...sourceEvidence}),enumerable:false});return Object.freeze(result);
 }

// Compose the existing one-use reservation and transport with actual source
// storage. Protected startup, authenticated review and durable non-200
// outcome writer still must be supplied by the commissioned runtime.
// No raw contents in status output, no standalone paid entrypoint.
export function createProductionSourcePort({binding:p,pool,credential,assertCommissioned,liveAdmission,recordOutcomeOnce,requestImpl,reviewNotAfterMs=null}){
 if(!bindings.has(p)||p.kind!=="SOURCE"||!p.sourceCustody||typeof assertCommissioned!=="function"||typeof liveAdmission!=="function"||typeof recordOutcomeOnce!=="function")fail("SOURCE_PORT_SCOPE");
 if(requestImpl!==undefined&&!(process.env.GITHUB_ACTIONS==="true"&&process.env.PGPASSWORD==="uv022_disposable_fixture_only"&&!process.env.DATABASE_URL&&!process.env.AERODATABOX_API_KEY&&!process.env.RAPIDAPI_KEY))fail("SOURCE_TEST_TRANSPORT_SCOPE");
 const reservation=createProductionReservationPort({binding:p,pool,custodyReady:async()=>await assertCommissioned(p,pool)===true&&await sourceStorageReady(pool,p),liveAdmission,reviewNotAfterMs});
 const transport=createFidsTransport({frame:p.frame,credential,claimDispatchOnce:reservation.claimDispatchOnce,...(requestImpl?{requestImpl}:{})});
 let receivedSha=null,receivedStatus=null,outcomeStarted=false,started=false,expected=null;
 return Object.freeze({
  reserveOriginalOnce:reservation.reserveOriginalOnce,
  async recordOutcomeOnce(claim,outcome){
   // Only the exact observed non-200 from this port's one-use transport
   // may reach the sink. A missing/unknown acknowledgement never permits
   // a second write or substitutes a different status (including 401/403).
   if(!sourceClaim(p,claim)||receivedStatus===null||receivedStatus===200||outcomeStarted||started||outcome?.httpStatus!==receivedStatus||outcome.classification!==classifySource({reserved:true,httpStatus:receivedStatus}))fail("SOURCE_OUTCOME_NOT_FROM_ONE_USE_TRANSPORT");
   outcomeStarted=true;
   return recordOutcomeOnce(claim,Object.freeze({httpStatus:receivedStatus,classification:outcome.classification}));
  },
  async requestOriginalOnce(claim){
   const r=await transport(claim);
   if(Number.isInteger(r.httpStatus)&&r.httpStatus>=100&&r.httpStatus<=599)receivedStatus=r.httpStatus;
   if(r.httpStatus===200&&Buffer.isBuffer(r.body)&&r.body.length)receivedSha=digest(r.body);
   return r;
  },
  async bindOriginalOnce(claim,body){
   if(!sourceClaim(p,claim)||started||!receivedSha||!Buffer.isBuffer(body)||digest(body)!==receivedSha)fail("SOURCE_BODY_NOT_FROM_ONE_USE_TRANSPORT");
   started=true;const originalId=randomUUID();let acknowledged=false;
   try{
    await transaction(pool,p,false,async(c,now)=>{
     if(now>=utc(p.sourceCustody.rightsNotAfterUtc))fail("SOURCE_RIGHTS_EXPIRED");
     const a=one(await c.query("SELECT a.committed_at_utc,q.provider_api_version,q.fids_protocol_version FROM clean.phase5_fids_physical_attempt_v39 a JOIN clean.phase5_fids_allowed_query_v39 q USING(query_digest) WHERE a.reservation_sha256=$1 AND a.manifest_sha256=$2 AND a.query_digest=$3 AND a.github_run_id=$4",[p.token,p.manifestSha256,p.physicalRequestSha256,p.githubRunId]));
     if(dbMs(a.committed_at_utc)>now||a.provider_api_version!==p.sourceCustody.providerApiVersion||a.fids_protocol_version!==p.sourceCustody.fidsProtocolVersion)fail("SOURCE_RESERVATION_CUSTODY");
     const compiled=compileFidsSource(body,p,originalId,now),m=p.sourceCustody;
     expected={originalId,originalSha256:compiled.originalSha256,memberCount:compiled.rows.length};
     const expires=new Date(Math.min(now+m.sourceAccessSeconds*1000,utc(m.rightsNotAfterUtc))).toISOString();
     const {members}=await persistFidsEntity(c,p,compiled,originalId,now,m);
     one(await c.query("INSERT INTO clean.phase5_fids_original_binding_v39(population_query_id,reservation_sha256,query_digest,manifest_sha256,response_hash,decoded_original_body_sha256,rights_review_sha256,normalized_members_count,source_expires_at_utc) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING bound_at_utc",[originalId,p.token,p.physicalRequestSha256,p.manifestSha256,compiled.responseHash,compiled.originalSha256,p.rightsSha256,members.length,expires]));
    });acknowledged=true;
   }catch{
    // Independent positive readback may reconcile an uncertain COMMIT.
    // Never reinsert, reacquire or count a missing transaction as committed.
    if(!expected)fail("SOURCE_CAPTURE_UNKNOWN_NO_REPLAY");
   }
   return {...claim,...expected,status:acknowledged?"COMMITTED":"COMMIT_UNCERTAIN",enrollmentPending:true};
  },
  async readIndependentOriginal(claim){
   if(!sourceClaim(p,claim)||!expected)fail("SOURCE_READBACK_SCOPE");
   return readProductionSourceOriginal({binding:p,pool,expected});
  }
 });
}

// Preserve the adopted outcome-blind slot rotation and original hard
// latest. 15 seconds is a prospective profile only; a protected caller
// must explicitly supply its reviewed headroom, not activate a default.
export function sourcePacingTargetMs(p,maxResponseAndPersistSeconds,headroomSeconds){
 if(!bindings.has(p)||p.kind!=="SOURCE"||!Number.isSafeInteger(maxResponseAndPersistSeconds)||maxResponseAndPersistSeconds<1||maxResponseAndPersistSeconds>3600||![5,15].includes(headroomSeconds))fail("PACING_SCOPE");
 const rank=["HUB","MID_A","MID_B","REGIONAL"].indexOf(p.slot);
 const cutoff=utc(p.predictionCutoffUtc);
 const room=Math.min(p.end-p.start,cutoff-p.start-maxResponseAndPersistSeconds*1000)-headroomSeconds*1000;
 const spacing=Math.min(20000,Math.floor(room/3000)*1000);
 const rotation=((Math.floor(p.start/900000)%4)+4)%4;
 const target=p.start+(spacing>=3000?((rank-rotation+4)%4)*spacing:0);
 if(target>=p.end||target+maxResponseAndPersistSeconds*1000>cutoff)fail("PACING_GEOMETRY");
 return target;
}
// Plan one existing automatic wake from already authenticated bindings
// and the actual database observation. Ready original windows precede
// future prearm work. An already ACTIVE future child needs no repeated
// prearm call; its exact reviewed pacing time is a wake hint only.
// This creates no authority and changes neither physical windows nor
// provider spacing. Fresh DB/STOP/budget checks still govern dispatch.
export function planProductionSourceWake(entries,observedMs,headroomSeconds,verifyActiveFuture=false){
 if(!Array.isArray(entries)||entries.length>96||!Number.isSafeInteger(observedMs)||![5,15].includes(headroomSeconds)||typeof verifyActiveFuture!=="boolean")fail("SOURCE_WAKE_SCOPE");
 const ready=[],future=[],seen=new Set();let waiting=0,invalidPacing=0,nextTargetMs=null;
 for(const x of entries){
  const p=x?.binding;
  if(!bindings.has(p)||p.kind!=="SOURCE"||!["PREPARED","ACTIVE"].includes(x.state)||!Number.isSafeInteger(x.reviewNotAfterMs)){invalidPacing++;continue;}
  // A source wake is selected by the exact signed physical-request digest,
  // never an optional display/queue key. Ignore duplicate entries rather
  // than allocating two worker slots for one irreversible opportunity.
  if(x.opportunityId!==undefined&&x.opportunityId!==p.physicalRequestSha256||seen.has(p.physicalRequestSha256)){invalidPacing++;continue;}
  let target;try{target=sourcePacingTargetMs(p,x.maxResponseAndPersistSeconds,headroomSeconds)}catch{invalidPacing++;continue;}
  if(observedMs>=Math.min(p.end,x.reviewNotAfterMs)||target>=x.reviewNotAfterMs){invalidPacing++;continue;}
  seen.add(p.physicalRequestSha256);
  const item={entry:x,target,deadline:Math.min(p.end,x.reviewNotAfterMs)};
  if(target<=observedMs)ready.push(item);
  else{
   waiting++;nextTargetMs=nextTargetMs===null?target:Math.min(nextTargetMs,target);
   // A one-shot GitHub SOURCE wake must not strand the entire first
   // signed page when the earliest origins are already ACTIVE/prearmed
   // but not yet at their physical dispatch target. In the strictly
   // bounded one-wake mode, include them for independent V0080 prearm
   // readback (zero GET); the continuous worker retains its prior filter.
   if(x.state==="PREPARED"||verifyActiveFuture)future.push(item);
  }
 }
 // Always sort by the authenticated binding, even when an optional
 // opportunityId is omitted by a protected due-work adapter.
 const byDigest=(a,b)=>a.entry.binding.physicalRequestSha256.localeCompare(b.entry.binding.physicalRequestSha256);
 ready.sort((a,b)=>a.deadline-b.deadline||a.target-b.target||byDigest(a,b));
 future.sort((a,b)=>a.target-b.target||a.deadline-b.deadline||byDigest(a,b));
 return {entries:[...ready,...future].map(x=>x.entry),ready:ready.length,waiting,invalidPacing,nextTargetMs};
}
// This is the actual one-query SOURCE child composition, not a second
// parent/relay or another paid scheduler. The existing protected caller
// supplies authenticated binding, commissioned role checkout, actual
// current prearm/final admission and durable non-200 evidence writer.
// No raw provider data or credential is returned.
export async function runProductionSourceChild({binding:p,pool,credential,assertCommissioned,prearmAdmission,liveAdmission,recordOutcomeOnce,requestImpl,maxResponseAndPersistSeconds,pacingHeadroomSeconds,signal,reviewNotAfterMs=null,waitForDispatch=true}){
 if(!signal||typeof signal.aborted!=="boolean"||typeof prearmAdmission!=="function"||!validReviewEnd(reviewNotAfterMs)||typeof waitForDispatch!=="boolean")fail("SOURCE_CHILD_SCOPE");
 const target=sourcePacingTargetMs(p,maxResponseAndPersistSeconds,pacingHeadroomSeconds);
 const port=createProductionSourcePort({binding:p,pool,credential,assertCommissioned,liveAdmission,recordOutcomeOnce,requestImpl,reviewNotAfterMs});
 const hold=(status,reason)=>({status,originalVerified:false,scientificPreVerified:false,...(reason?{reason}:{})});
 if(signal.aborted)return hold("SOURCE_CHILD_STOPPED");
 let arm;
 try{arm=await prearmProductionSourceOnce({binding:p,pool,assertCommissioned,liveAdmission:prearmAdmission,reviewNotAfterMs})}catch{return hold("SOURCE_PREARM_UNVERIFIED_NO_REPLAY")}
 if(arm.prearmVerified!==true)return hold(arm.status,arm.reason);
 let last=Date.parse(arm.prearmedAtUtc);
 // Exact adopted early-prearm horizon and DB clock polling. Never keep a
 // checked-out transaction or privileged session open while sleeping.
 for(let poll=0;poll<=1500;poll++){
  if(signal.aborted)return hold("SOURCE_CHILD_STOPPED");
  let now;
  // Prearm is already verified; this failed read cannot spend or write.
  try{now=await transaction(pool,p,true,(_c,at)=>at)}catch{return hold("SOURCE_PREFLIGHT_UNAVAILABLE")}
  if(!Number.isFinite(last)||now<last)return hold("SOURCE_CLOCK_UNVERIFIED_NO_REPLAY");
  last=now;
  if(!reviewLive(reviewNotAfterMs,now))return hold("HOLD_SCOPE_OR_STOP");
  if(now>=p.end||now+maxResponseAndPersistSeconds*1000>utc(p.predictionCutoffUtc))return hold("OUTSIDE_ORIGINAL_WINDOW");
  if(now>=target){
   if(signal.aborted)return hold("SOURCE_CHILD_STOPPED");
   return collectOriginalOnce(p.physicalRequestSha256,port);
  }
  const left=target-now;
  if(left>7200000)return hold("OUTSIDE_ORIGINAL_PREARM_WINDOW");
  // An automatic wake must never occupy a paid execution slot while
  // sleeping for another airport's pacing target. The immutable V0080
  // prearm survives this return; the same signed binding is revalidated
  // from the real ledger on the next prospective wake.
  if(!waitForDispatch)return {...hold("SOURCE_PREARMED_WAITING_FOR_PACING"),prearmVerified:true,providerCalls:0};
  try{await sleep(left>120000?Math.min(60000,left-120000):Math.min(5000,left),undefined,{signal})}
  catch{return hold(signal.aborted?"SOURCE_CHILD_STOPPED":"SOURCE_WAIT_UNVERIFIED_NO_REPLAY")}
 }
 return hold("SOURCE_CLOCK_POLL_LIMIT_NO_REPLAY");
}

// Existing V0091/V0100/V0114 PREPARE contract. Exact installed body pins
// verified against V0114's historical predecessor pins and the owner's
// 2026-12-14 read-only production catalog. No new queue or role.
const prepareRole=productionActors.PREPARE.group,prepareLogin=productionActors.PREPARE.login;
const registrationOwner="phase5_cd_source_registration_owner_v39";
const registrationSig="text,text,text,text,timestamptz,text,text,text,text,integer";
export const enrollmentFunctionPins=Object.freeze({
 ["clean.phase5_cd_register_source_flight_v39("+registrationSig+")"]:"70ad33929da9a97d30a4f88fa0283328c15bd03160bc560ffd3c4937f3de5cd7",
 ["clean.phase5_cd_ensure_exact_source_flight_v39("+registrationSig+")"]:"6779aba6f887a9137b6e0f1dce048048f98c1454b7f3badf4e1331b94a5e3057",
 ["clean.phase5_cd_register_source_flight_v39("+registrationSig+",jsonb)"]:"c8482af9b8b6203ac164f91bbf3a8ca4204204544415c3d8aa01d126a0be905c",
 ["clean.phase5_cd_ensure_exact_source_flight_v39("+registrationSig+",jsonb)"]:"feabd721857bed95a51960ebe4ac1ce058d0e1cd999f8f0e55cb8695242d68f4"
});
const enrollmentSchemas={
 "v39.phase5.github-native-t24-pre-witness-reviewed.v1":{conditional:false,t24:true,standalone:false},
 "v39.phase5.github-witnessed-later-pre-reviewed.v1":{conditional:false,t24:false,standalone:false},
 "v39.phase5.github-standalone-later-pre-asof-reviewed.v2":{conditional:false,t24:false,standalone:true},
 "v39.phase5.github-conditional-t24-pre-witness-reviewed.v1":{conditional:true,t24:true,standalone:false},
 "v39.phase5.github-conditional-witnessed-later-pre-reviewed.v1":{conditional:true,t24:false,standalone:false},
 "v39.phase5.github-conditional-standalone-later-pre-asof-reviewed.v1":{conditional:true,t24:false,standalone:true}
};
const horizonOffset={"T-24h":86400000,"T-6h":21600000,"T-90m":5400000};
const receiptKeys=["schema","snapshotId","flightInstanceId","selectedTNativeUtc","frozenT24CutoffUtc","expectedSelectedTVersion","t24OriginalFidsSha256","t24SourceQueryDigestSha256","t24FrameSha256","t24ConfigSha256","witnessDbObservedAtUtc","stage17PostCommitReadbackAtUtc"];
// Parse the exact EXISTING reviewed queue packet bytes, not a new packet
// schema. A SHA is an identity, not authorization. authenticatePacket
// must verify the existing independent signed day/registry/permit scope
// (including the existing scientific proof), before any PREPARE access.
export async function readProductionEnrollmentPacket(entry,scope,authenticatePacket){
 const bytes=copyBoundedSourceBytes(entry?.bytes,1048576),pin=entry?.packetSha256;
 if(!bytes||!sha(pin)||digest(bytes)!==pin||!scope||!sha(scope.manifestSha256)||!sha(scope.rightsSha256)||!(/^[a-f0-9]{40}$/.test(scope.approvedCodeSha??""))||typeof authenticatePacket!=="function")fail("ENROLLMENT_PACKET_PIN");
 // Verify and decode the same private bytes. The reviewer receives a
 // separate copy so it cannot change the packet subsequently decoded here.
 const authority=await authenticatePacket({bytes:Buffer.from(bytes),packetSha256:pin,scope:structuredClone(scope)});
 if(authority!==true&&!(authority?.authenticated===true&&Number.isSafeInteger(authority.validUntilMs)&&authority.validUntilMs>0))fail("ENROLLMENT_REVIEW_AUTHENTICATION");
 const reviewNotAfterMs=authority===true?null:authority.validUntilMs;
 const packet=JSON.parse(bytes.toString("utf8")),mode=enrollmentSchemas[packet?.schema],v=packet?.prePermit;
 if(!mode||!v||packet.reviewedCodeSha!==scope.approvedCodeSha||v.manifestSha256!==scope.manifestSha256||v.expectedReviewedSourceRightsSha256!==scope.rightsSha256||![v.queryDigestSha256,v.expectedSourceResponseSha256,v.independentlyReviewedNativeTEvidenceSha256].every(sha)||!/^[-a-f0-9]{36}$/.test(v.expectedSourcePopulationQueryId??"")||!/^[-A-Za-z0-9_.:|]{5,200}$/.test(v.flightInstanceId??"")||!Object.hasOwn(horizonOffset,v.horizon)||!Number.isSafeInteger(v.maxPopulationStalenessSeconds)||v.maxPopulationStalenessSeconds<1||v.maxPopulationStalenessSeconds>86400||!Number.isSafeInteger(v.runDayIndex)||v.runDayIndex<1||v.runDayIndex>31)fail("ENROLLMENT_PACKET_SCOPE");
 const t=utc(v.selectedTNativeUtc),cutoff=t-horizonOffset[v.horizon],conditional=v.identityEvidenceTier==="CONDITIONAL_QUERY_FILTERED_SERVICE";
 if(mode.conditional!==conditional||mode.t24!==(v.horizon==="T-24h")||!conditional&&v.identityEvidenceTier!==undefined&&v.identityEvidenceTier!=="PROVIDER_NATIVE_OPERATING_LEG")fail("ENROLLMENT_IDENTITY_HORIZON");
 if(conditional&&(!sha(scope.conditionalPreScope?.protocolSha256)||v.reviewedProtocolAmendmentSha256!==scope.conditionalPreScope.protocolSha256||packet.reviewedConditionalProtocolSha256!==scope.conditionalPreScope.protocolSha256||!/^leg:g5a:[a-f0-9]{64}$/.test(v.flightInstanceId)))fail("ENROLLMENT_CONDITIONAL_SCOPE");
 if(!conditional&&v.flightInstanceId.startsWith("leg:g5a:"))fail("ENROLLMENT_NATIVE_SCOPE");
 const w=v.reviewedT24WitnessReceipt,standalone=v.reviewedStandaloneLaterNoT24;
 if(mode.t24){
  if(!packet.witnessReview||standalone||w)fail("ENROLLMENT_T24_SCOPE");
 }else if(mode.standalone){
  if(w||!standalone||!isT24WordingPair(standalone.schema,standalone.missingT24Class)||standalone.reviewedOriginalResponseSha256!==v.expectedSourceResponseSha256||standalone.reviewedNativeTSemanticsSha256!==v.independentlyReviewedNativeTEvidenceSha256||standalone.independentLaterAsOfAndMissingnessReviewAttested!==true)fail("ENROLLMENT_STANDALONE_SCOPE");
  let approved=scope.independentlyApprovedStandaloneProtocolSha256;
  const a=scope.conditionalPreScope?.standaloneApproval;
  if(conditional&&a!==undefined){
   if(!a||!sha(a.protocolSha256)||a.protocolSha256===scope.conditionalPreScope.protocolSha256||!Number.isSafeInteger(a.firstRunDayIndex)||a.firstRunDayIndex<1||v.runDayIndex<a.firstRunDayIndex||cutoff<utc(a.effectiveUtc)||cutoff>=utc(a.validUntilUtc))fail("ENROLLMENT_STANDALONE_WINDOW");
   approved=a.protocolSha256;
  }
  if(!sha(approved)||standalone.reviewedProtocolSha256!==approved)fail("ENROLLMENT_STANDALONE_APPROVAL");
 }else{
  if(standalone||!w||w.schema!=="v39.phase5.stage24.externally-reviewed-stage17-receipt.v1"||w.flightInstanceId!==v.flightInstanceId||w.selectedTNativeUtc!==v.selectedTNativeUtc||utc(w.frozenT24CutoffUtc)!==t-86400000||!receiptKeys.every(k=>typeof w[k]==="string"&&w[k].length>0)||digest(receiptKeys.map(k=>w[k]).join("|"))!==w.receiptSha256||utc(w.stage17PostCommitReadbackAtUtc)>=utc(w.frozenT24CutoffUtc))fail("ENROLLMENT_WITNESS_SCOPE");
 }
 const args=[v.manifestSha256,v.queryDigestSha256,v.flightInstanceId,v.horizon,v.selectedTNativeUtc,pin,v.expectedSourcePopulationQueryId,v.expectedSourceResponseSha256,v.expectedReviewedSourceRightsSha256,v.maxPopulationStalenessSeconds];
 if(conditional&&!mode.t24&&!mode.standalone)args.push(JSON.stringify(w));
 return Object.freeze({key:v.flightInstanceId+"|"+v.horizon,packetSha256:pin,cutoff,reviewNotAfterMs,args:Object.freeze(args)});
}
async function verifyPrepareSession(c){
 const a=one(await c.query("SELECT current_database() db,current_user role,session_user login,current_setting('server_version_num')::int ver,current_setting('transaction_read_only') ro,pg_is_in_recovery() replica,r.rolsuper,r.rolcreaterole,r.rolcreatedb,r.rolbypassrls,r.rolinherit,r.rolreplication FROM pg_roles r WHERE r.rolname=session_user"));
 if(!restrictedSessionDatabaseMatches(c,a.db)||a.role!==prepareRole||a.login!==prepareLogin||a.ver<160000||a.ver>=170000||a.ro!=="off"||a.replica!==false||[a.rolsuper,a.rolcreaterole,a.rolcreatedb,a.rolbypassrls,a.rolinherit,a.rolreplication].some(x=>x!==false))fail("ENROLLMENT_RESTRICTED_SESSION");
 const pins=Object.entries(enrollmentFunctionPins);
 const z=await c.query("SELECT x.sig,encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') AS body_sha256,p.prosecdef,p.proconfig,pg_get_userbyid(p.proowner) AS owner,has_function_privilege(current_user,p.oid,'EXECUTE') AS allowed,has_function_privilege($2,p.oid,'EXECUTE') AS source_allowed,EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE') AS public_allowed FROM unnest($1::text[]) AS x(sig) JOIN pg_proc p ON p.oid=to_regprocedure(x.sig)",[pins.map(x=>x[0]),group.SOURCE]);
 if(z.rowCount!==pins.length||pins.some(([sig,hash])=>{const r=z.rows.find(x=>x.sig===sig);return !r||r.body_sha256!==hash||r.prosecdef!==true||r.owner!==registrationOwner||r.allowed!==true||r.source_allowed!==false||r.public_allowed!==false||!Array.isArray(r.proconfig)||r.proconfig.length!==1||r.proconfig[0].replace(/ /g,"")!=="search_path=pg_catalog,pg_temp"}))fail("ENROLLMENT_FUNCTION_CONTRACT");
 const grants=one(await c.query("SELECT has_table_privilege(current_user,'clean.phase5_cd_pre_task_v39','INSERT') AS task_insert,has_table_privilege(current_user,'clean.phase5_cd_pre_task_v39','UPDATE') AS task_update,has_any_column_privilege(current_user,'clean.fids_query_response','SELECT') AS raw_read,has_any_column_privilege(current_user,'clean.flight_population','SELECT') AS member_read"));
 if(Object.values(grants).some(x=>x!==false))fail("ENROLLMENT_EXCESSIVE_PRIVILEGES");
}
// Fresh authenticated packets, same existing PREPARE worker, one DB
// session, one V0100 ENSURE autocommit per member. A witnessed conditional
// later packet alone uses V0114's 11-arg overload. Known member-local
// rejections don't block peers. No paid flags, raw reads, or task DML.
// Unknown acknowledgement stops this checkout; only the identical
// authenticated packet can be reconciled by ENSURE on a later wake.
export function executeProductionEnrollmentBatch(config){return executeEnrollmentBatch(config,null);}
async function executeEnrollmentBatch({pool,entries,scope,authenticatePacket,assertCommissioned,limit,signal},scan){
 if(!Array.isArray(entries)||!Number.isSafeInteger(limit)||limit<1||limit>384||entries.length>limit||typeof assertCommissioned!=="function"||typeof pool?.connect!=="function"||signal!==undefined&&typeof signal?.aborted!=="boolean")fail("ENROLLMENT_BATCH_SCOPE");
 const started=performance.now();
 const trust=structuredClone(scope),byKey=new Map(),conflicts=new Set();
 let rejected=0,duplicate=0,newlyRegistered=0,alreadyRegistered=0,expired=0,memberHeld=0,processed=0,uncertain=0;
 for(const e of entries){
  let x;try{x=await readProductionEnrollmentPacket(e,trust,authenticatePacket)}catch{rejected++;continue;}
  const prior=byKey.get(x.key);
  if(prior){if(prior.packetSha256!==x.packetSha256)conflicts.add(x.key);else duplicate++;continue;}
  byKey.set(x.key,x);
 }
 const eligible=[...byKey.values()].filter(x=>!conflicts.has(x.key));
 // Remember only positively acknowledged exact bytes in the currently
 // authenticated selection. No persistent provider mapping or new queue.
 // A fresh process reconciles through the installed immutable ENSURE.
 const current=new Set(eligible.map(x=>x.packetSha256));
 if(scan)for(const pin of scan.acknowledged)if(!current.has(pin))scan.acknowledged.delete(pin);
 if(scan?.uncertain&&!current.has(scan.uncertain))scan.uncertain=null;
 const work=eligible.filter(x=>!scan?.acknowledged.has(x.packetSha256)).sort((a,b)=>Number(a.packetSha256===scan?.uncertain)-Number(b.packetSha256===scan?.uncertain)||a.cutoff-b.cutoff||a.packetSha256.localeCompare(b.packetSha256));
 const summary=status=>({status,selected:entries.length,processed,newlyRegistered,alreadyRegistered,expired,memberHeld,rejected,duplicate,conflictingMembers:conflicts.size,uncertain,acknowledgedInCurrentScan:eligible.length-work.length,deferred:work.length-processed,scientificPreVerified:false,providerCalls:0});
 // A nonempty authenticated signed roster can be wholly rejected or
 // conflicted. That is an observable acquisition loss, not NO_DUE_WORK or
 // successful enrollment. Previously acknowledged exact packets are safe
 // to skip without replay, but rejection remains visible.
 if(!work.length)return summary(!eligible.length?"ENROLLMENT_SIGNED_ROSTER_REJECTED":rejected||conflicts.size?"ENROLLMENT_TICK_PARTIAL_REVIEW_HOLD":"ENROLLMENT_TICK_COMPLETE");
 if(signal?.aborted)return summary("ENROLLMENT_STOPPED");
 // Commissioning, checkout and catalog inspection precede every ENSURE.
 // A failed read here has no ambiguous registration to reconcile.
 let c;
 try{
  if(await assertCommissioned(trust,pool)!==true)return summary("ENROLLMENT_COMMISSIONING_REQUIRED");
  if(signal?.aborted)return summary("ENROLLMENT_STOPPED");
  c=await pool.connect();
 }catch{return summary("ENROLLMENT_PREFLIGHT_UNAVAILABLE")}
 let last=null;
 try{
  try{await verifyPrepareSession(c)}catch{return summary("ENROLLMENT_CONTRACT_UNVERIFIED")}
  // Reuse the actual catalog verification above. Recheck owner admission
  // after that await, before any existing ENSURE may change the queue.
  try{if(await assertCommissioned(trust,pool)!==true)return summary("ENROLLMENT_COMMISSIONING_REQUIRED")}catch{return summary("ENROLLMENT_COMMISSIONING_REQUIRED")}
  for(const x of work){
   // Preserve the historical two-minute execution bound, and release the
   // session on shutdown. A time-bound suffix is not a failed write.
   if(signal?.aborted||performance.now()-started>=120000)break;
   processed++;
   const effectiveDeadline=Math.min(x.cutoff,x.reviewNotAfterMs??Infinity);
   if(last!==null&&last+2000>=effectiveDeadline){expired++;continue;}
   const n=x.args.length,params="$1,$2,$3,$4,$5::timestamptz,$6,$7,$8,$9,$10"+(n===11?",$11::jsonb":"");
   const prev="$"+(n+1)+"::timestamptz",deadline="$"+(n+2)+"::timestamptz";
   const sql="WITH enrollment_clock AS MATERIALIZED (SELECT clock_timestamp() AS now) SELECT now,CASE WHEN ("+prev+" IS NULL OR now >= "+prev+") AND now < "+deadline+" - interval '2 seconds' THEN (SELECT jsonb_agg(jsonb_build_object('task_id',r.task_id::text,'newly_registered',r.newly_registered)) FROM clean.phase5_cd_ensure_exact_source_flight_v39("+params+") r) ELSE NULL END AS registration FROM enrollment_clock";
   let row;
   try{row=one(await c.query(sql,[...x.args,last===null?null:new Date(last).toISOString(),new Date(effectiveDeadline).toISOString()]));}
   catch(e){
    // PostgreSQL's acknowledged raised exception rolls back this single
    // autocommit statement. Keep only exact known member-local refusals.
    if(e?.code==="P0001"&&["P5_CD_V0091_RETROSPECTIVE_CUTOFF","P5_CD_V0091_REAL_SOURCE_OR_FRAME_TIME_NOT_QUALIFIED","P5_CD_V0091_SOURCE_MEMBER_MISSING_OR_DUPLICATED","P5_CD_V0091_SOURCE_MEMBER_NOT_NATIVE_OPERATING_LEG","P6_V0100_EXISTING_TASK_IDENTITY_OR_PACKET_CONFLICT","P5_CD_QUEUE_NO_RETROSPECTIVE_OR_EXPIRED_SOURCE","P5_CD_QUEUE_EXISTING_PRE_IDENTITY_REFUSED"].includes(e.message)){
     if(e.message==="P5_CD_V0091_RETROSPECTIVE_CUTOFF"){
      // Verify the database clock rather than misclassify an unexpected
      // early refusal as a genuine expired opportunity.
      try{const at=dbMs(one(await c.query("SELECT clock_timestamp() AS now")).now);if(last!==null&&at<last||at+2000<x.cutoff)fail("ENROLLMENT_EXPIRY_CLOCK");last=at;expired++;continue;}catch{}
     }else{memberHeld++;continue;}
    }
    uncertain++;if(scan)scan.uncertain=x.packetSha256;break;
   }
   let now;try{now=dbMs(row.now)}catch{uncertain++;if(scan)scan.uncertain=x.packetSha256;break;}
   if(last!==null&&now<last){uncertain++;if(scan)scan.uncertain=x.packetSha256;break;}last=now;
   if(now+2000>=effectiveDeadline){if(row.registration!==null){uncertain++;if(scan)scan.uncertain=x.packetSha256;break;}expired++;continue;}
   const v=row.registration?.[0];
   if(!Array.isArray(row.registration)||row.registration.length!==1||!v||typeof v.task_id!=="string"||!(/^[1-9][0-9]{0,18}$/.test(v.task_id))||typeof v.newly_registered!=="boolean"){uncertain++;if(scan)scan.uncertain=x.packetSha256;break;}
   if(v.newly_registered)newlyRegistered++;else alreadyRegistered++;
   if(scan){scan.acknowledged.add(x.packetSha256);if(scan.uncertain===x.packetSha256)scan.uncertain=null;}
  }
  // Independently committed valid peers remain usable, but rejected,
  // expired, conflicted or member-held peers cannot be certified by a
  // superficially clean aggregate. Never retry an uncertain ENSURE here.
  return summary(uncertain?"ENROLLMENT_ACK_UNKNOWN_EXACT_RECONCILIATION_REQUIRED":signal?.aborted?"ENROLLMENT_STOPPED":rejected||conflicts.size||expired||memberHeld?"ENROLLMENT_TICK_PARTIAL_REVIEW_HOLD":"ENROLLMENT_TICK_COMPLETE");
 }finally{c.release(true);}
}

// Automatic PREPARE tick: one fresh authenticated current-day selection per
// wake, using the existing reader and PREPARE ports. The protected reader
// must return the complete selected shard set (up to four 96-entry shards),
// not a truncated prefix. No signer, paid call or direct task-table DML.
// V0100/V0114 ENSURE is explicitly immutable/idempotent for exact packets.
// After an unknown ACK discard the checkout, let other authenticated peers
// proceed on the next wake, then reconcile the same exact packet via ENSURE.
export function createProductionEnrollmentTick({pool,readReviewedEntries,scope,authenticatePacket,assertCommissioned,limit,signal}){
 if(typeof readReviewedEntries!=="function"||typeof authenticatePacket!=="function"||typeof assertCommissioned!=="function"||typeof pool?.connect!=="function"||!Number.isSafeInteger(limit)||limit<1||limit>384||typeof signal?.aborted!=="boolean")fail("ENROLLMENT_WORKER_SCOPE");
 const trust=structuredClone(scope),scan={acknowledged:new Set(),uncertain:null};let running=false;
 return async()=>{
  if(running)fail("ENROLLMENT_WORKER_OVERLAP");
  if(signal.aborted){scan.acknowledged.clear();scan.uncertain=null;return {status:"ENROLLMENT_STOPPED",providerCalls:0,scientificPreVerified:false};}
  running=true;
  try{
   let entries;try{entries=await readReviewedEntries({limit,signal})}catch{return {status:signal.aborted?"ENROLLMENT_STOPPED":"ENROLLMENT_SELECTION_UNAVAILABLE",providerCalls:0,scientificPreVerified:false};}
   if(signal.aborted)return {status:"ENROLLMENT_STOPPED",providerCalls:0,scientificPreVerified:false};
   if(!Array.isArray(entries)||entries.length>limit||Array.from(entries).some(e=>!e||!Buffer.isBuffer(e.bytes)||!sha(e.packetSha256)))return {status:"ENROLLMENT_SELECTION_INVALID",providerCalls:0,scientificPreVerified:false};
   if(!entries.length){scan.acknowledged.clear();scan.uncertain=null;return {status:"NO_DUE_WORK",providerCalls:0,scientificPreVerified:false};}
   return await executeEnrollmentBatch({pool,entries,scope:trust,authenticatePacket,assertCommissioned,limit,signal},scan);
  }finally{running=false;}
 };
}


// W068/S039: exact UV021 detached geometry/review wire, unchanged V0083
// identity and V0129 reservation. No historical PRE bytes, task or witness
// are required to capture a new independently authorized POST original.
const detachedKeys=["schema","manifestSha256","reviewedCodeSha","requestSha256","conditionalPolicySha256","reviewedSourceRightsSha256","reviewedProviderPriceSha256","reviewedCategoryBudgetSha256","detachedGeometryRightsReviewSha256","independentEligibilityReviewSha256","reviewerFingerprintSha256","reviewedAtUtc","sourceAccessNotAfterUtc","validUntilUtc","routeRetentionNotAfterUtc"];
const routeKeys=["schema","manifestSha256","reviewedProviderContractSha256","requestSha256","airportIcao","plannedSourceFromUtc","plannedSourceToUtc","fromLocal","toLocal","airportIanaTimezone","postDispatchEarliestUtc","postDispatchHardLatestUtc"];
const exactKeys=(o,keys)=>o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
export function detachedPostReviewPreimage(r){
 if(!exactKeys(r,detachedKeys))fail("DETACHED_REVIEW_SHAPE");
 return Buffer.from("HKcode22/ReplitTranvr:DETACHED_PHYSICAL_POST_REVIEW:v1\n"+JSON.stringify(detachedKeys.map(k=>r[k])));
}
function detachedBinding(input,trust,now,readbackOnly=false){
 const {route,wire,githubRunId}=input??{},r=wire?.review,pins=trust?.pins,lim=trust?.limits;
 if(!exactKeys(input,["route","wire","githubRunId"])||!exactKeys(route,routeKeys)||route.schema!=="v39.phase6.conditional-physical-post-route-projection.v1"||!exactKeys(wire,["review","signatureBase64"])||!exactKeys(r,detachedKeys)||r.schema!=="v39.phase6.detached-physical-post-review.v1"||!runId(githubRunId)||pins?.independentDetachedGeometryReviewApproved!==true||!lim||!Number.isSafeInteger(now)||!sha(trust.providerContractSha256)||route.reviewedProviderContractSha256!==trust.providerContractSha256||!/^[A-Z]{4}$/.test(route.airportIcao??""))fail("DETACHED_REVIEW_SCOPE");
 const matches={manifestSha256:"expectedManifestSha256",reviewedCodeSha:"expectedReviewedCodeSha",conditionalPolicySha256:"expectedConditionalPolicySha256",reviewedSourceRightsSha256:"expectedSourceRightsSha256",reviewedProviderPriceSha256:"expectedProviderPriceSha256",reviewedCategoryBudgetSha256:"expectedCategoryBudgetSha256",detachedGeometryRightsReviewSha256:"expectedDetachedGeometryRightsReviewSha256",independentEligibilityReviewSha256:"expectedIndependentEligibilityReviewSha256",reviewerFingerprintSha256:"expectedReviewerFingerprintSha256",sourceAccessNotAfterUtc:"expectedSourceAccessNotAfterUtc"};
 if(!Object.entries(matches).every(([k,v])=>r[k]===pins[v])||!Object.keys(matches).filter(k=>!["reviewedCodeSha","sourceAccessNotAfterUtc"].includes(k)).every(k=>sha(r[k]))||!/^[a-f0-9]{40}$/.test(r.reviewedCodeSha??"")||route.manifestSha256!==r.manifestSha256||!sha(route.requestSha256)||route.requestSha256!==r.requestSha256)fail("DETACHED_REVIEW_PIN");
 const start=utc(route.postDispatchEarliestUtc),end=utc(route.postDispatchHardLatestUtc),reviewed=utc(r.reviewedAtUtc),sourceEnd=utc(r.sourceAccessNotAfterUtc),valid=utc(r.validUntilUtc),retention=utc(r.routeRetentionNotAfterUtc),effective=utc(pins.policyValidFromUtc),policyEnd=utc(pins.policyValidUntilUtc),maximum=utc(pins.maximumRouteRetentionNotAfterUtc);
 // G10/AeroDataBox Terms Article 5.5: ordinary source Contents may be
 // cached/retained only for the active Permitted Purpose, capped at the
 // greatest of seven days or a qualifying Article 5.8 exception (reviewed
 // 2026-11-19, CURRENT_GOVERNANCE/REFERENCE/PROVIDER_RIGHTS_REVIEW.md).
 // This retained material is the project's own signed review record, not
 // raw provider Contents, but the ceiling is enforced here too rather than
 // relying on policy discretion alone: a code-level cap can only reject a
 // previously-accepted-but-too-loose policy, never accept a looser one.
 if(effective>=policyEnd||reviewed<effective||reviewed>now||reviewed>=sourceEnd||reviewed>=start||(!readbackOnly&&now>=end)||now>=valid||end>=valid||valid>policyEnd||valid>retention||retention>maximum||maximum>reviewed+604800000)fail("DETACHED_REVIEW_CLOCK");
 const pem=trust.reviewerPublicKeyPem;
 if(typeof pem!=="string"||pem.length>4096||!pem.startsWith("-----BEGIN PUBLIC KEY-----")||typeof wire.signatureBase64!=="string"||!/^[A-Za-z0-9+/]{86}==$/.test(wire.signatureBase64))fail("DETACHED_REVIEW_SIGNATURE");
 const key=createPublicKey(pem),sig=Buffer.from(wire.signatureBase64,"base64"),preimage=detachedPostReviewPreimage(r);
 if(key.asymmetricKeyType!=="ed25519"||digest(key.export({type:"spki",format:"der"}))!==r.reviewerFingerprintSha256||sig.length!==64||sig.toString("base64")!==wire.signatureBase64||!verify(null,preimage,key,sig))fail("DETACHED_REVIEW_SIGNATURE");
 // The independently reviewed right for NEW raw POST must cover the
 // installed primary retention contract. V0107 retires eligible POST
 // at 23h, hard deadline 24h. Shorter new-raw grants need an actual
 // shorter-expiry implementation; do not silently retain beyond rights.
 const rightsEnd=utc(lim.rightsNotAfterUtc);
 if(![lim.timeoutMs,lim.maxBodyBytes,lim.maxRows,lim.maxRangeMinutes].every(Number.isSafeInteger)||lim.timeoutMs<1||lim.timeoutMs>3600000||lim.maxBodyBytes<1||lim.maxBodyBytes>4194304||lim.maxRows<1||lim.maxRows>10000||lim.maxRangeMinutes<1||lim.maxRangeMinutes>360||utc(route.plannedSourceToUtc)-utc(route.plannedSourceFromUtc)>lim.maxRangeMinutes*60000||rightsEnd<=end+lim.timeoutMs+60000+86400000)fail("DETACHED_NEW_ORIGINAL_RIGHTS");
 const frame={opportunityId:route.requestSha256,manifestSha256:r.manifestSha256,contractSha256:route.reviewedProviderContractSha256,airportIcao:route.airportIcao,fromLocal:route.fromLocal,toLocal:route.toLocal,direction:"Departure",filters:{withCancelled:true,withCodeshared:true,withCargo:false,withPrivate:false,withLocation:false,withLeg:true},dispatchStartMs:start,dispatchEndMs:end,timeoutMs:lim.timeoutMs,maxBodyBytes:lim.maxBodyBytes,maxRows:lim.maxRows};
 const contextSha256=digest(JSON.stringify({schema:"v39.phase6.detached-v0083-reviewed-call-context.v1",requestSha256:route.requestSha256,detachedReviewSha256:digest(preimage),githubRunId}));
 const raw={kind:"POST",manifestSha256:r.manifestSha256,providerContractSha256:route.reviewedProviderContractSha256,rightsSha256:r.reviewedSourceRightsSha256,githubRunId,physicalRequestSha256:route.requestSha256,airportIcao:route.airportIcao,airportIanaTimezone:route.airportIanaTimezone,plannedSourceFromUtc:route.plannedSourceFromUtc,plannedSourceToUtc:route.plannedSourceToUtc,fromLocal:route.fromLocal,toLocal:route.toLocal,dispatchStartUtc:route.postDispatchEarliestUtc,dispatchEndUtc:route.postDispatchHardLatestUtc,priceSha256:r.reviewedProviderPriceSha256,categoryBudgetSha256:r.reviewedCategoryBudgetSha256,contextSha256,frame,frameSha256:digest(JSON.stringify(frame))};
 const bytes=Buffer.from(JSON.stringify(raw)),p=parseProductionBinding(bytes,digest(bytes),!readbackOnly);
 return {p,valid,retention,rightsEnd,reviewedCodeSha:r.reviewedCodeSha,conditionalPolicySha256:r.conditionalPolicySha256,originalAccessWindowClosed:now>=sourceEnd};
}
// Public read-only validator; never returns an executable paid binding.
export function inspectDetachedPostReview(input,trust,observedAtUtc){
 const z=detachedBinding(structuredClone(input),structuredClone(trust),utc(observedAtUtc));
 return Object.freeze({status:"DETACHED_PHYSICAL_POST_REVIEW_VERIFIED_NO_GO",originalAccessWindowClosed:z.originalAccessWindowClosed,withinSignedDispatchWindow:inWindow(z.p,utc(observedAtUtc)),providerCalls:0,databaseWrites:0,paidGo:false});
}
// Custody validation is read-only: the original signed validity is
// binding, but dispatch closure alone does not make the review unreadable.
// No executable paid binding can escape this inspection.
export function inspectDetachedPostReviewForCustody(input,trust,observedAtUtc){
 const now=utc(observedAtUtc),z=detachedBinding(structuredClone(input),structuredClone(trust),now,true);
 const out={status:"DETACHED_POST_CUSTODY_REVIEW_VERIFIED_NO_GO",withinSignedDispatchWindow:inWindow(z.p,now),dispatchWindowClosed:now>=z.p.end,reviewedAtUtc:input.wire.review.reviewedAtUtc,validUntilUtc:new Date(Math.min(z.valid,z.retention,z.rightsEnd)).toISOString(),providerCalls:0,databaseWrites:0,paidGo:false};
 Object.defineProperty(out,"privateFrameSha256",{value:z.p.frame.sha256,enumerable:false});return Object.freeze(out);
}
// Authenticate current signed review, then discover the ORIGINAL ledger run.
// The returned run can only be used for read-only recovery. A reviewed-only
// row is already bound to that run; neither state authorizes a fresh GET.
export async function readProductionDetachedPostCustodyCensus({input,trust,sourcePool,assertCommissioned,signal}){
 if(typeof sourcePool?.connect!=="function"||typeof assertCommissioned!=="function"||typeof signal?.aborted!=="boolean")fail("POST_CENSUS_SCOPE");
 const stable=structuredClone(input),pins=structuredClone(trust);
 const admitted=async()=>!signal.aborted&&await assertCommissioned()===true&&!signal.aborted;
 const result=(status,privateRun)=>Object.freeze(Object.defineProperty({status,providerCalls:0,databaseWrites:0,paidGo:false},"privateOriginalRunId",{value:privateRun,enumerable:false}));
 if(!await admitted())return result("POST_CENSUS_HELD");
 const observed=await transaction(sourcePool,{kind:"SOURCE"},true,async(c,now)=>{
  const {p}=detachedBinding(stable,pins,now,true);
  const q=await c.query("SELECT * FROM clean.read_uv022_detached_post_custody_census_v39($1,$2,$3,$4,$5,$6,$7)",[p.manifestSha256,p.physicalRequestSha256,p.rightsSha256,p.priceSha256,p.categoryBudgetSha256,p.dispatchStartUtc,p.dispatchEndUtc]);
  if(q.rowCount!==q.rows.length||q.rowCount>1)fail("POST_CENSUS_CARDINALITY");
  if(!q.rowCount)return result("POST_CENSUS_NO_REVIEWED_LEDGER_ROW");
  const x=q.rows[0];
  if(!runId(x.original_run_id))fail("POST_CENSUS_RUN");
  const prior=detachedBinding({...stable,githubRunId:x.original_run_id},pins,now,true).p;
  if(x.context_sha256!==prior.contextSha256)fail("POST_CENSUS_CONTEXT");
  if(x.reservation_sha256===null&&x.reserved_at_utc===null)return result("POST_CENSUS_REVIEW_BOUND_UNRESERVED_NO_REPLAY",x.original_run_id);
  const at=dbMs(x.reserved_at_utc);
  if(x.reservation_sha256!==prior.token||at<prior.start||at>=prior.end||at>now)fail("POST_CENSUS_RESERVATION");
  return result("POST_CENSUS_RESERVED_NO_REPLAY",x.original_run_id);
 });
 return await admitted()?observed:result("POST_CENSUS_HELD");
}
const postCustody=Object.freeze({providerApiVersion:"V39-FUTURE-POST-REVIEWED-SOURCE-V1",fidsProtocolVersion:"P5-FUTURE-POST-V0083-ONE-GET-V1"});
async function prepareDetachedPostCall(pool,p,valid){
 return transaction(pool,{kind:"POST_REVIEW"},false,async(c,now)=>{
  if(now<p.start-5400000||now>=Math.min(p.end,valid))fail("DETACHED_REVIEW_ADMISSION_WINDOW");
  const a=one(await c.query("SELECT has_table_privilege(current_user,'clean.phase5_other_rest_reviewed_call_v39','INSERT') ins,has_table_privilege(current_user,'clean.phase5_other_rest_reviewed_call_v39','SELECT,UPDATE,DELETE,TRUNCATE') extra,has_table_privilege(current_user,'clean.phase5_other_rest_physical_reservation_v39','INSERT') physical"));
  if(a.ins!==true||a.extra!==false||a.physical!==false)fail("DETACHED_REVIEW_ACTOR");
  // A known immutable prior review is harmless. No SELECT grant to the
  // review-only actor: V0129 must independently match the exact context.
  // No update, rewrite or second physical attempt after restart.
  const z=await c.query("INSERT INTO clean.phase5_other_rest_reviewed_call_v39(request_sha256,manifest_sha256,rest_category,source_query_digest,planned_charge_day_utc,earliest_dispatch_utc,hard_latest_dispatch_utc,github_run_id,rights_review_sha256,provider_price_sha256,reviewed_request_context_sha256,reviewed_category_budget_sha256,api_units_per_get) VALUES($1,$2,'OUTCOME_REST_UNIT_BUDGET',NULL,$3,$4,$5,$6,$7,$8,$9,$10,2) ON CONFLICT DO NOTHING",[p.physicalRequestSha256,p.manifestSha256,utcDay(p.start),p.dispatchStartUtc,p.dispatchEndUtc,p.githubRunId,p.rightsSha256,p.priceSha256,p.contextSha256,p.categoryBudgetSha256]);
  if(![0,1].includes(z.rowCount))fail("DETACHED_REVIEW_INSERT");
  return z.rowCount===1;
 });
}
async function readDetachedPost(pool,p,scope,expected,draftMembers=null,minimumObservedMs=null){
 // A response may be persisted under actual rights even after review
 // expiry, but the existing route review does not authorize later access.
 scope={...scope,retention:Math.min(scope.retention,scope.valid)};
 return transaction(pool,{kind:"SOURCE"},true,async(c,now)=>{
  if(minimumObservedMs!==null&&now<minimumObservedMs)fail("DETACHED_RESTART_CLOCK");
  if(now>=Math.min(scope.retention,scope.rightsEnd))return null;
  const got=await c.query("SELECT population_query_id::text AS id,response_hash,raw_payload,available_at,fids_retrieval_utc,raw_persisted_at_utc,source_airport_icao,query_direction,provider_api_version,fids_protocol_version,openapi_sha256,from_local,to_local,airport_iana_timezone,service_window_start_utc,service_window_end_utc FROM clean.fids_query_response WHERE raw_expired_at_utc IS NULL AND raw_payload IS NOT NULL AND clock_timestamp()<raw_persisted_at_utc+interval '23 hours' AND clock_timestamp()<$2::timestamptz AND raw_payload->>'phase5PostReservationSha256'=$1 LIMIT 2",[p.token,new Date(Math.min(scope.retention,scope.rightsEnd)).toISOString()]);
  if(got.rowCount===0)return null;
  const a=one(got),env=a.raw_payload,e=env?.originalDecodedEntityBodyEvidence,at=dbMs(a.raw_persisted_at_utc);
  if(a.source_airport_icao!==p.airportIcao||a.query_direction!=="Departure"||a.provider_api_version!==postCustody.providerApiVersion||a.fids_protocol_version!==postCustody.fidsProtocolVersion||a.openapi_sha256!==p.providerContractSha256||a.from_local!==p.fromLocal||a.to_local!==p.toLocal||a.airport_iana_timezone!==p.airportIanaTimezone||dbMs(a.service_window_start_utc)!==p.from||dbMs(a.service_window_end_utc)!==p.to||dbMs(a.fids_retrieval_utc)<p.start||dbMs(a.fids_retrieval_utc)>at||at>dbMs(a.available_at)||dbMs(a.available_at)>now||at+86400000>scope.rightsEnd||env?.phase5PostPurpose!=="FUTURE_POST_SOURCE_OBSERVATION_NOT_AN_ACTUAL_PHYSICAL_LABEL"||env?.fidsRequestContract?.phase5PostReservationSha256!==p.token||env.originalDecodedEntityBodyPreserved!==true||env.originalHttpWireBytesPreserved!==false||e?.representation!=="FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE"||typeof e.bodyBase64!=="string"||!sha(e.bodySha256)||env.canonicalEnvelopeHashSchema!=="v39.fids-envelope-canonical-sha256.v1"||fidsEnvelopeDigest(env)!==env.canonicalEnvelopeSha256)fail("DETACHED_POST_READBACK");
  const body=Buffer.from(e.bodyBase64,"base64");
  if(body.length!==e.bodyLengthBytes||body.toString("base64")!==e.bodyBase64||digest(body)!==e.bodySha256)fail("DETACHED_POST_BODY");
  const rebuilt=compileFidsPost(body,{...p,postCustody},a.id,dbMs(a.fids_retrieval_utc));
  if(rebuilt.responseHash!==a.response_hash||rebuilt.envelope.canonicalEnvelopeSha256!==env.canonicalEnvelopeSha256)fail("DETACHED_POST_ENVELOPE");
  // What the airport's departures showed afterwards, counted for later records.
  noteBoard(rebuilt.envelope.departures,{airport:p.airportIcao,windowStartMs:p.from,windowEndMs:p.to,observedAtMs:dbMs(a.fids_retrieval_utc)});
  const expiry=Math.min(scope.retention,scope.rightsEnd,at+82800000);
  const rows=await c.query("SELECT "+Object.keys(memberColumns).slice(0,16).join(",")+",batch_id,response_hash,source_type,provider_content_expired_at_utc,available_at,available_at=(SELECT available_at FROM clean.fids_query_response WHERE population_query_id=$1) AS exact_parent_clock FROM clean.flight_population WHERE population_query_id=$1 AND clock_timestamp()<$2::timestamptz",[a.id,new Date(expiry).toISOString()]);
  const members=new Map(rebuilt.rows.map(x=>[x.population_role+"|"+x.analytic_identity_id,x]));
  if(rows.rowCount!==members.size)fail("DETACHED_POST_MEMBER_COUNT");
  for(const v of rows.rows){
   const k=v.population_role+"|"+v.analytic_identity_id,x=members.get(k);
   if(!x||v.batch_id!==p.token||v.response_hash!==a.response_hash||v.source_type!=="fids"||v.provider_content_expired_at_utc!==null||v.exact_parent_clock!==true)fail("DETACHED_POST_MEMBER_READBACK");
   for(const key of Object.keys(x))if((v[key] instanceof Date?v[key].toISOString():v[key])!==x[key])fail("DETACHED_POST_MEMBER_VALUE");
   members.delete(k);
  }
  if(members.size||expected&&(expected.originalId!==a.id||expected.originalSha256!==e.bodySha256||expected.responseSha256!==a.response_hash||expected.memberCount!==rows.rowCount))fail("DETACHED_POST_EXPECTED_READBACK");
  let final=dbMs(one(await c.query("SELECT clock_timestamp() AS now")).now);
  if(final<now||final>=expiry)fail("DETACHED_POST_READBACK_CLOCK");
  const out={originalId:a.id,originalSha256:e.bodySha256,responseSha256:a.response_hash,memberCount:rows.rowCount,availableAtUtc:a.available_at.toISOString(),sourceExpiresAtUtc:new Date(expiry).toISOString(),observedAtUtc:new Date(final).toISOString()};
  if(draftMembers!==null){
   // Reuse the exact already authenticated entity and original request
   // frame. Never return original bytes or infer an association from a
   // flight number. These are private, UNQUALIFIED comparison drafts.
   const receipt={requestSha256:p.frame.sha256,bodySha256:e.bodySha256,opportunityId:p.physicalRequestSha256,manifestSha256:p.manifestSha256,originalSha256:e.bodySha256,availableMs:dbMs(a.available_at),expiryMs:expiry,observedMs:final};
   const drafts=draftConditionalPostMembers(body,p.frame,receipt,draftMembers);
   const after=dbMs(one(await c.query("SELECT clock_timestamp() AS now")).now);
   if(after<final||after>=expiry)fail("DETACHED_POST_DRAFT_FINAL_CLOCK");
   // A draft whose association expired while processing cannot escape.
   const bounded=drafts.map((d,i)=>Number.isSafeInteger(draftMembers[i]?.associationExpiryMs)&&after>=draftMembers[i].associationExpiryMs?{packetId:d.packetId,status:"HOLD_POST_CLOCK_OR_CUSTODY",physicalGateOutVerified:false}:d);
   final=after;out.observedAtUtc=new Date(final).toISOString();
   Object.defineProperty(out,"privateDrafts",{value:Object.freeze(bounded),enumerable:false});
  }
  return Object.freeze(out);
 });
}
const detachedCaptures=new WeakMap();
// Actual protected child composition. An immutable reviewed call can be
// observed again after a KNOWN hold, but an unknown reservation or physical
// GET never has an automatic retry. No SOURCE PRE binding or queue mutation.
export async function runProductionDetachedPostChild({input,trust,reviewPool,reservePool,sourcePool,credential,assertCommissioned,liveAdmission,recordOutcomeOnce,signal,requestImpl}){
 if(new Set([reviewPool,reservePool,sourcePool]).size!==3||[reviewPool,reservePool,sourcePool].some(p=>typeof p?.connect!=="function")||[assertCommissioned,liveAdmission,recordOutcomeOnce].some(f=>typeof f!=="function")||typeof signal?.aborted!=="boolean"||typeof credential!=="string"||!credential||/[\r\n]/.test(credential))fail("DETACHED_CHILD_SCOPE");
 if(requestImpl!==undefined&&!(process.env.GITHUB_ACTIONS==="true"&&process.env.PGPASSWORD==="uv022_disposable_fixture_only"&&!process.env.DATABASE_URL&&!process.env.AERODATABOX_API_KEY&&!process.env.RAPIDAPI_KEY))fail("DETACHED_TEST_TRANSPORT_SCOPE");
 const out=(status,extra={})=>Object.freeze({status,originalVerified:false,physicalGateOutVerified:false,labelQualified:false,...extra});
 const exact=structuredClone(input),pins=structuredClone(trust);
 const admitted=async()=>!signal.aborted&&await assertCommissioned()===true&&!signal.aborted&&await liveAdmission()===true&&!signal.aborted;
 let now;
 // These checks cannot write or reserve. A temporary restricted-clock or
 // commissioning failure is a retryable preflight hold, not lost custody.
 try{
  if(!await admitted())return out("HOLD_SCOPE_OR_STOP");
  now=await transaction(sourcePool,{kind:"SOURCE"},true,async(_c,at)=>at);
 }catch{return out("POST_CHILD_PREFLIGHT_UNAVAILABLE")}
 // A fresh DB clock can close a route between selection and dispatch.
 // Authenticate the elapsed route for readback only; never mint a paid
 // binding or enter review/reservation writes on this known no-write path.
 if(now>=utc(exact.route?.postDispatchHardLatestUtc)){
  detachedBinding(exact,pins,now,true);
  return out("OUTSIDE_ORIGINAL_WINDOW");
 }
 const scope=detachedBinding(exact,pins,now),p=scope.p;
 if(!inWindow(p,now))return out("OUTSIDE_ORIGINAL_WINDOW");
 try{
  if(!await sourceStorageReady(sourcePool,{kind:"SOURCE"})||!await admitted())return out("HOLD_SCOPE_OR_STOP");
 }catch{return out("POST_CHILD_PREFLIGHT_UNAVAILABLE")}
 try{await prepareDetachedPostCall(reviewPool,p,scope.valid)}catch{return out("POST_REVIEW_COMMIT_UNKNOWN_NO_REPLAY")}
 const reservation=createProductionReservationPort({binding:p,pool:reservePool,custodyReady:admitted,liveAdmission:admitted,reviewNotAfterMs:scope.valid});
 let claim;
 try{claim=await reservation.reserveOriginalOnce(p.physicalRequestSha256)}catch{return out("RESERVATION_UNKNOWN_NO_REPLAY")}
 if(claim.status!=="RESERVED_COMMITTED")return out(claim.status);
 let dispatchedAt=null;
 const transport=createFidsTransport({frame:p.frame,credential,claimDispatchOnce:async c=>{
  const a=await reservation.claimDispatchOnce(c);
  if(a.status!=="DISPATCH_COMMITTED")return a;
  const at=await transaction(sourcePool,{kind:"SOURCE"},true,async(_c,v)=>v);
  if(at<a.databaseNowMs||!inWindow(p,at)||at>=scope.valid||!await admitted())return {...a,status:"HOLD_SCOPE_OR_STOP"};
  dispatchedAt=at;return {...a,databaseNowMs:at};
 },...(requestImpl?{requestImpl}:{})});
 let response;
 try{response=await transport(claim)}catch{return out("REQUEST_UNCERTAIN_NO_REPLAY")}
 if(response.httpStatus===undefined)return out(response.status);
 if(response.httpStatus!==200){
  const httpStatus=response.httpStatus,classification=classifySource({reserved:true,httpStatus});
  try{
   const a=await recordOutcomeOnce(claim,Object.freeze({httpStatus,classification}));
   if(a?.status!=="COMMITTED"||a.opportunityId!==claim.opportunityId||a.attemptId!==claim.attemptId||a.requestSha256!==claim.requestSha256||a.httpStatus!==httpStatus||a.classification!==classification)throw Error("ACK");
   return out(classification,{httpStatus,providerResponseObserved:true,outcomeAcknowledged:true});
  }catch{return out("OUTCOME_ACK_UNKNOWN_NO_REPLAY",{httpStatus,providerResponseObserved:true,outcomeAcknowledged:false})}
 }
 // Distinguish actual observed provider HTTP 200 from verified original
 // custody. A malformed body or an uncertain COMMIT still consumed a real
 // provider response; neither counts as an independently stored original.
 const observed200=(status,extra={})=>out(status,{httpStatus:200,providerResponseObserved:true,...extra});
 if(!Buffer.isBuffer(response.body)||!response.body.length||dispatchedAt===null)return observed200("MALFORMED_ORIGINAL_NO_REPLAY");
 let expected=null,commitAcknowledged=false;
 try{
  await transaction(sourcePool,{kind:"SOURCE"},false,async(c,at)=>{
   if(at<dispatchedAt||at>=Math.min(scope.retention,scope.rightsEnd-86400000))fail("DETACHED_POST_CUSTODY_CLOCK");
   // Do not persist a second original for the same immutable reservation.
   const prior=await c.query("SELECT population_query_id FROM clean.fids_query_response WHERE raw_payload->>'phase5PostReservationSha256'=$1 LIMIT 2",[p.token]);
   if(prior.rowCount!==0)fail("DETACHED_POST_EXISTING_ORIGINAL_NO_REPLAY");
   const id=randomUUID(),compiled=compileFidsPost(response.body,{...p,postCustody},id,at);
   expected={originalId:id,originalSha256:compiled.originalSha256,responseSha256:compiled.responseHash,memberCount:compiled.rows.length};
   const saved=await persistFidsEntity(c,p,compiled,id,at,postCustody,true);
   if(saved.availableMs<at||saved.availableMs+86400000>scope.rightsEnd)fail("DETACHED_NEW_ORIGINAL_RIGHTS");
   // Recheck the actual DB clock after the final write, not a process clock
   // or the timestamp captured before normalization and INSERT.
   const final=dbMs(one(await c.query("SELECT clock_timestamp() AS now")).now);
   if(final<saved.availableMs||final>=scope.retention||final>=scope.rightsEnd)fail("DETACHED_POST_CUSTODY_CLOCK");
  });commitAcknowledged=true;
 }catch{if(!expected)return observed200("POST_CAPTURE_UNKNOWN_NO_REPLAY")}
 let read;
 try{read=await readDetachedPost(sourcePool,p,scope,expected)}catch{return observed200("POST_ORIGINAL_READBACK_UNKNOWN_NO_REPLAY")}
 if(!read)return observed200("POST_ORIGINAL_READBACK_UNKNOWN_NO_REPLAY");
 const result=observed200("DETACHED_POST_ORIGINAL_VERIFIED_SETTLEMENT_REQUIRED",{originalVerified:true,memberCount:read.memberCount,commitAcknowledged,originalPreRead:false});
 detachedCaptures.set(result,{p,scope,expected});
 return result;
}
// New restricted DB observation for settlement, never another GET.
// Private identity and digests remain transient, non-enumerable.
export async function readProductionDetachedPostCapture({sourcePool,capture}){
 const c=detachedCaptures.get(capture);if(!c)fail("DETACHED_CAPTURE_SCOPE");
 const read=await readDetachedPost(sourcePool,c.p,c.scope,c.expected);if(!read)return null;
 const z={status:"DETACHED_POST_ORIGINAL_READBACK_NO_GO",memberCount:read.memberCount,observedAtUtc:read.observedAtUtc,providerCalls:0,databaseWrites:0,originalPreRead:false,settlementVerified:false};
 Object.defineProperty(z,"privateOriginal",{value:Object.freeze({...read,requestSha256:c.p.physicalRequestSha256,reservationSha256:c.p.token,manifestSha256:c.p.manifestSha256}),enumerable:false});return Object.freeze(z);
}


// W075/S039: actual POST bytes -> existing conditional comparison
// compiler within the same restricted readback. The caller's temporary
// candidate associations are NOT authority; a later independent review
// must authenticate the exact retained PRE and association before storage.
// No raw bytes, new GET, signing, durable write or numerical physical label.
const postDraftHold=status=>Object.freeze({status,drafted:0,providerCalls:0,databaseWrites:0,associationVerified:false,labelQualified:false,physicalGateOutVerified:false});
function detachedPostDraftResult(read,p,scope){
 const drafts=read.privateDrafts;
 const out={status:"DETACHED_POST_PRIVATE_COMPARISON_DRAFTS_NO_GO",selected:drafts.length,drafted:drafts.filter(d=>d.status==="OBSERVED_CONDITIONAL_TARGET_DRAFT").length,observedAtUtc:read.observedAtUtc,providerCalls:0,databaseWrites:0,associationVerified:false,labelQualified:false,physicalGateOutVerified:false,originalPreRead:false};
 Object.defineProperties(out,{privateDrafts:{value:Object.freeze(drafts.map(d=>Object.freeze({...d,...(d.outcomeDraft?{outcomeDraft:Object.freeze(d.outcomeDraft)}:{})}))),enumerable:false},privateOriginal:{value:Object.freeze({originalId:read.originalId,originalSha256:read.originalSha256,responseSha256:read.responseSha256,availableAtUtc:read.availableAtUtc,sourceExpiresAtUtc:read.sourceExpiresAtUtc,observedAtUtc:read.observedAtUtc,requestSha256:p.physicalRequestSha256,reservationSha256:p.token,manifestSha256:p.manifestSha256,rightsSha256:p.rightsSha256,reviewedCodeSha:scope.reviewedCodeSha,conditionalPolicySha256:scope.conditionalPolicySha256,frameSha256:p.frame.sha256}),enumerable:false}});
 return Object.freeze(out);
}
// Optional comparison drafts never mutate paid, queue or settlement state.
// Commissioning outages hold only this unqualified review, not the original.
async function optionalPostDraftCommissioned(check,signal){
 try{return !signal.aborted&&await check()===true&&!signal.aborted}catch{return false}
}
export async function readProductionDetachedPostDrafts({sourcePool,capture,members,assertCommissioned,signal}){
 const c=detachedCaptures.get(capture);
 if(!c||typeof sourcePool?.connect!=="function"||!Array.isArray(members)||members.length<1||members.length>96||typeof assertCommissioned!=="function"||typeof signal?.aborted!=="boolean")fail("DETACHED_POST_DRAFT_SCOPE");
 const stable=structuredClone(members);
 if(!await optionalPostDraftCommissioned(assertCommissioned,signal))return postDraftHold("DETACHED_POST_DRAFT_HOLD");
 const read=await readDetachedPost(sourcePool,c.p,c.scope,c.expected,stable);
 if(!read)return postDraftHold("DETACHED_POST_DRAFT_ORIGINAL_UNAVAILABLE");
 if(!await optionalPostDraftCommissioned(assertCommissioned,signal))return postDraftHold("DETACHED_POST_DRAFT_HOLD");
 return detachedPostDraftResult(read,c.p,c.scope);
}

// F048/W068/W075/S039: recover an already committed detached original using
// the exact independently reviewed route and the immutable existing ledger.
// The prior run ID is part of the proof; never substitute a new run ID.
// Read-only validation deliberately cannot produce a paid binding. Dispatch
// expiry is not a custody expiry, but the actual signed review, rights and
// retention limits remain binding. No new INSERT or provider request.
export async function reconcileProductionDetachedPostCapture({input,trust,sourcePool,draftMembers=null,assertCommissioned,signal}){
 if(typeof sourcePool?.connect!=="function")fail("DETACHED_RESTART_SCOPE");
 // Optional read-only draft mode: verify the same exact reservation and
 // actual original once, rather than reopening the original after recovery.
 // Candidate members are not independent association authority.
 const drafting=draftMembers!==null,guarded=assertCommissioned!==undefined||signal!==undefined;
 if(drafting&&(!Array.isArray(draftMembers)||draftMembers.length<1||draftMembers.length>96||typeof assertCommissioned!=="function"||typeof signal?.aborted!=="boolean"))fail("DETACHED_POST_DRAFT_SCOPE");
 if(guarded&&(typeof assertCommissioned!=="function"||typeof signal?.aborted!=="boolean"))fail("DETACHED_RESTART_ADMISSION_SCOPE");
 // Protected recovery and acquisition reuse the same scoped readback.
 // Legacy exact read-only callers without an owner callback retain their
 // existing contract; guarded callers never continue after owner revocation.
 const admitted=()=>!guarded||optionalPostDraftCommissioned(assertCommissioned,signal);
 const held=()=>drafting?postDraftHold("DETACHED_POST_DRAFT_HOLD"):Object.freeze({status:"DETACHED_RESTART_ADMISSION_HELD_NO_REPLAY",originalVerified:false,physicalGateOutVerified:false,labelQualified:false,providerCalls:0,databaseWrites:0});
 const stableMembers=drafting?structuredClone(draftMembers):null;
 // Authenticate the signed route using the same actual restricted clock
 // and snapshot as the existing reservation proof. No separate clock
 // checkout is needed; original readback still uses its own connection.
 const stableInput=structuredClone(input),stableTrust=structuredClone(trust);
 if(!await admitted())return held();
 const {scope,now,reserved,observedAt}=await transaction(sourcePool,{kind:"SOURCE"},true,async(c,at)=>{
  const scope=detachedBinding(stableInput,stableTrust,at,true),p=scope.p;
  if(at>=Math.min(scope.valid,scope.retention,scope.rightsEnd))fail("DETACHED_RESTART_CLOCK");
  const v=one(await c.query("SELECT clean.read_phase5_detached_reservation_proof_v39($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) AS reserved_at",[p.manifestSha256,p.physicalRequestSha256,p.githubRunId,p.rightsSha256,p.priceSha256,p.token,p.contextSha256,p.categoryBudgetSha256,p.dispatchStartUtc,p.dispatchEndUtc])).reserved_at;
  const observedAt=dbMs(one(await c.query("SELECT clock_timestamp() AS now")).now);
  if(observedAt<at||observedAt>=Math.min(scope.valid,scope.retention,scope.rightsEnd))fail("DETACHED_RESTART_CLOCK");
  if(v===null)return {scope,now:at,reserved:false,observedAt};
  const stamp=dbMs(v);
  if(stamp<p.start||stamp>=p.end||stamp>at)fail("DETACHED_RESTART_RESERVATION_CLOCK");
  return {scope,now:at,reserved:true,observedAt};
 });
 const p=scope.p;
 const bounded=Object.freeze({...scope,retention:Math.min(scope.retention,scope.valid)});
 const result=(status,extra={})=>Object.freeze({status,originalVerified:false,physicalGateOutVerified:false,labelQualified:false,providerCalls:0,databaseWrites:0,dispatchWindowClosed:now>=p.end,...extra});
 if(!await admitted())return held();
 if(!reserved)return result("DETACHED_RESTART_RESERVATION_UNVERIFIED_NO_REPLAY");
 const read=await readDetachedPost(sourcePool,p,bounded,null,stableMembers,observedAt);
 if(!await admitted())return held();
 if(!read){
  const receipt=await readProductionHttpOutcome({kind:"POST",readerPool:sourcePool,reservationSha256:p.token,requestSha256:p.physicalRequestSha256});
  if(!await admitted())return held();
  return receipt?result("DETACHED_RESTART_HTTP_RECEIPT_VERIFIED_NO_REPLAY",{httpStatus:receipt.httpStatus,classification:receipt.classification,outcomeAcknowledged:true}):result("DETACHED_RESTART_CAPTURE_UNAVAILABLE_NO_REPLAY");
 }
 if(drafting)return detachedPostDraftResult(read,p,scope);
 // A simultaneous contradictory non-200 receipt can never qualify a
 // recovered original. The restricted proof function excludes conflicts.
 const recovered=result("DETACHED_POST_ORIGINAL_RECOVERED_READONLY",{originalVerified:true,memberCount:read.memberCount,originalPreRead:false,recoveredCapture:true});
 detachedCaptures.set(recovered,{p,scope:bounded,expected:{originalId:read.originalId,originalSha256:read.originalSha256,responseSha256:read.responseSha256,memberCount:read.memberCount}});
 return recovered;
}

// Read-only preflight shared by the detached acquisition and recovery wakes.
// No reservation, provider call, or write has started here. A transient
// control-plane/connection failure is a known hold, not an unknown mutation.
async function detachedPostWakeClock({sourcePool,assertCommissioned,signal,prefix}){
 if(signal.aborted)return {status:"COLLECTION_STOPPED"};
 try{
  const commissioned=await assertCommissioned();
  if(signal.aborted)return {status:"COLLECTION_STOPPED"};
  if(commissioned!==true)return {status:prefix+"_COMMISSIONING_REQUIRED"};
 }catch{return {status:signal.aborted?"COLLECTION_STOPPED":prefix+"_COMMISSIONING_UNAVAILABLE"}}
 try{
  const now=await transaction(sourcePool,{kind:"SOURCE"},true,async(_c,at)=>at);
  return signal.aborted?{status:"COLLECTION_STOPPED"}:{now};
 }catch{return {status:signal.aborted?"COLLECTION_STOPPED":prefix+"_CLOCK_UNAVAILABLE"}}
}

// A recovered, independently verified HTTP receipt is known. Every other
// no-replay child status still needs durable reconciliation and must never
// become a clean acquisition wake after an empty follow-up selection.
export const detachedPostOutcomeNeedsReconciliation=status=>
 typeof status==="string"&&status.endsWith("_NO_REPLAY")&&
 status!=="DETACHED_RESTART_HTTP_RECEIPT_VERIFIED_NO_REPLAY";

// W069/S039: automatic detached acquisition uses fresh independently signed
// route wires, the actual restricted clock and the same physical ledger.
// The reader is the commissioned temporary-custody transport; it must not
// reconstruct routes from expired PRE. Do not retain raw/geometry beyond
// this wake or introduce a second paid queue.
export function createProductionDetachedPostLane({readReviewedRoutes,sourcePool,reviewPool,reservePool,credential,assertCommissioned,liveAdmission,recordOutcomeOnce,consumeVerifiedCapture,signal,intervalMs,limit,parallelism,githubRunId,requestImpl}){
 if([readReviewedRoutes,assertCommissioned,liveAdmission,recordOutcomeOnce].some(f=>typeof f!=="function")||(consumeVerifiedCapture!==undefined&&typeof consumeVerifiedCapture!=="function")||new Set([sourcePool,reviewPool,reservePool]).size!==3||[sourcePool,reviewPool,reservePool].some(x=>typeof x?.connect!=="function")||typeof signal?.aborted!=="boolean"||!runId(githubRunId)||typeof credential!=="string"||!credential||!Number.isSafeInteger(intervalMs)||intervalMs<1||intervalMs>2147483647||!Number.isSafeInteger(limit)||limit<1||limit>96||!Number.isSafeInteger(parallelism)||parallelism<1||parallelism>limit)fail("DETACHED_LANE_SCOPE");
 // No retained route or source content in local fence: only the original
 // physical digest while its signed dispatch window can still be live.
 const handled=new Map();let running=false;
 return Object.freeze({intervalMs,tick:async()=>{
  if(running)fail("DETACHED_LANE_OVERLAP");running=true;
  const empty=status=>({status,selected:0,processed:0,captured:0,http200Observed:0,outcomes:{}});
  try{
   const wake=await detachedPostWakeClock({sourcePool,assertCommissioned,signal,prefix:"POST"});
   if(wake.status)return empty(wake.status);
   const {now}=wake;
   for(const [id,end] of handled)if(end<=now)handled.delete(id);
   let rows;
   try{rows=await readReviewedRoutes({limit,observedAtUtc:new Date(now).toISOString(),excludeRequestSha256s:[...handled.keys()],signal})}catch{return empty(signal.aborted?"COLLECTION_STOPPED":"POST_SELECTION_UNAVAILABLE")}
   if(signal.aborted)return empty("COLLECTION_STOPPED");
   const page=snapshotReviewedPostRouteRows(rows,limit);
   if(!page)return empty("POST_SELECTION_INVALID");
   const eligible=new Map(),conflicts=new Set();
   let rejected=page.rejected,duplicate=0,expired=0,locallyHeld=0,pending=0,nextTarget=null;
   const unverified=page.unverifiedRoutes;
   for(const entry of page.entries){
    let input,trust,z;
    try{
     input=entry.input;trust=entry.trust;
     if(input.githubRunId!==githubRunId)fail("DETACHED_RUN_ID");
     const end=utc(input.route.postDispatchHardLatestUtc),start=utc(input.route.postDispatchEarliestUtc);
     if(end<=now){expired++;continue}
     if(handled.has(input.route.requestSha256)){locallyHeld++;continue}
     z=detachedBinding(input,trust,now);
     if(now<start){pending++;nextTarget=nextTarget===null?start:Math.min(nextTarget,start);continue}
    }catch{rejected++;continue}
    const id=z.p.physicalRequestSha256;
    if(conflicts.has(id)){rejected++;continue}
    if(eligible.has(id)){
     // An exact duplicate signed route consumes one physical original, not
     // a second GET and not a false scientific rejection. Different review
     // bytes, trust pins or reviewed context remain an all-copy conflict.
     const earlier=eligible.get(id);
     if(earlier.context!==z.p.contextSha256||!isDeepStrictEqual(earlier.input,input)||!isDeepStrictEqual(earlier.trust,trust)){
      eligible.delete(id);conflicts.add(id);rejected+=earlier.copies+1;duplicate-=earlier.copies-1;
     }else{earlier.copies++;duplicate++;}
     continue;
    }
    eligible.set(id,{id,input,trust,context:z.p.contextSha256,end:z.p.end,copies:1});
   }
   const due=[...eligible.values()].sort((a,b)=>a.end-b.end||a.id.localeCompare(b.id));
   let processed=0,captured=0,recoveredCaptures=0,uncertain=false,unacknowledgedOutcomes=0,http200Observed=0;const outcomes={},non200HttpStatusCounts={},recoveredNon200HttpStatusCounts={};
   for(let i=0;i<due.length&&!signal.aborted&&!uncertain;i+=parallelism){
    const group=due.slice(i,i+parallelism);
    const results=await Promise.all(group.map(async e=>{
     if(signal.aborted)return null;
     // Known explicit pre-reservation holds may be rechecked while timely.
     // Every other attempted result fences this original on later wakes.
     let out;try{out=await runProductionDetachedPostChild({input:e.input,trust:e.trust,sourcePool,reviewPool,reservePool,credential,assertCommissioned,liveAdmission,recordOutcomeOnce,signal,...(requestImpl?{requestImpl}:{})})}
     catch{return {status:"POST_EXECUTION_UNKNOWN_NO_REPLAY"}}
     if(out.status==="HOLD_NO_REPLAY"){
      // Reuse the exact original capture/receipt if the immutable ledger
      // and still-valid signed route permit. No paid retry on this path.
      try{out=await reconcileProductionDetachedPostCapture({input:e.input,trust:e.trust,sourcePool,assertCommissioned,signal})}
      catch{return {status:"DETACHED_RESTART_READBACK_UNAVAILABLE_NO_REPLAY"}}
     }
     if(out.originalVerified===true&&consumeVerifiedCapture!==undefined){
      // Compatibility-only handoff. Protected acquisition never waits on it.
      // Existing custody remains lawful even if optional settlement handoff
      // fails. A capture is not a qualified outcome or settlement commit.
      try{await consumeVerifiedCapture(out)}catch{return {...out,status:"POST_CAPTURE_VERIFIED_HANDOFF_UNAVAILABLE"}}
     }
     return out;
    }));
    for(let k=0;k<results.length;k++){
     const out=results[k],e=group[k];if(!out)continue;
     processed++;if(out.originalVerified===true){if(out.recoveredCapture===true)recoveredCaptures++;else captured++;}
     const key=typeof out.status==="string"?out.status:"POST_EXECUTION_UNKNOWN_NO_REPLAY";
     outcomes[key]=(outcomes[key]??0)+1;
     // Count actual HTTP 200 before checking whether Packet A custody
     // subsequently succeeded. Recovery cannot fabricate a fresh response.
     if(out.providerResponseObserved===true&&out.httpStatus===200)http200Observed++;
     if(Number.isInteger(out.httpStatus)&&out.httpStatus>=100&&out.httpStatus<=599&&out.httpStatus!==200){
      if(out.providerResponseObserved===true){
       non200HttpStatusCounts[out.httpStatus]=(non200HttpStatusCounts[out.httpStatus]??0)+1;
       if(out.outcomeAcknowledged!==true)unacknowledgedOutcomes++;
      }else if(key==="DETACHED_RESTART_HTTP_RECEIPT_VERIFIED_NO_REPLAY"&&out.outcomeAcknowledged===true){
       recoveredNon200HttpStatusCounts[out.httpStatus]=(recoveredNon200HttpStatusCounts[out.httpStatus]??0)+1;
      }
     }
     if(!["HOLD_SCOPE_OR_STOP","HOLD_OVERDUE_RETENTION","HOLD_BUDGET","POST_CHILD_PREFLIGHT_UNAVAILABLE","RESERVATION_PREFLIGHT_UNAVAILABLE"].includes(key))handled.set(e.id,e.end);
     // A lost reservation/review write is lane-wide uncertain until durable
     // restart reconciliation. Other member-local known terminal outcomes
     // do not stop independent peers or force another provider call.
     if(detachedPostOutcomeNeedsReconciliation(key))uncertain=true;
    }
   }
   return {status:uncertain?"POST_ACQUISITION_UNCERTAIN_NO_REPLAY":signal.aborted?"COLLECTION_STOPPED":rejected||conflicts.size||unverified?"POST_ACQUISITION_PARTIAL_RECONCILIATION_REQUIRED":pending&&!processed?"POST_ACQUISITION_AWAITING_DUE":page.selected?"POST_ACQUISITION_TICK_COMPLETE":"NO_DUE_WORK",selected:page.selected,processed,captured,recoveredCaptures,http200Observed,rejected,unverified,duplicate,expired,locallyHeld,pending,conflicts:conflicts.size,outcomes,non200HttpStatusCounts,recoveredNon200HttpStatusCounts,unacknowledgedOutcomes,...(nextTarget===null?{}:{nextWakeMs:Math.max(1,nextTarget-now)})};
  }finally{running=false}
 }});
}


// S039/W068/W075: independently scan the SAME temporary signed route
// archive and existing physical reservation ledger. This is readback,
// not a new paid lane or a scientific settlement. No provider or writer
// port is accepted. Repeated readback after process restart is harmless;
// a missing original/receipt is not authority to repeat a reservation.
export function createProductionDetachedPostRecoveryLane({readReviewedRoutes,sourcePool,assertCommissioned,signal,intervalMs,limit}){
 if(typeof readReviewedRoutes!=="function"||typeof sourcePool?.connect!=="function"||typeof assertCommissioned!=="function"||typeof signal?.aborted!=="boolean"||!Number.isSafeInteger(intervalMs)||intervalMs<1||intervalMs>2147483647||!Number.isSafeInteger(limit)||limit<1||limit>96)fail("DETACHED_RECOVERY_LANE_SCOPE");
 const observed=new Map();let running=false;
 return Object.freeze({intervalMs,tick:async()=>{
  if(running)fail("DETACHED_RECOVERY_LANE_OVERLAP");running=true;
  const empty=status=>({status,selected:0,processed:0,recoveredCaptures:0,verifiedHttpReceipts:0,pending:0,unverified:0,rejected:0,providerCalls:0,databaseWrites:0,outcomes:{}});
  try{
   const wake=await detachedPostWakeClock({sourcePool,assertCommissioned,signal,prefix:"POST_RECOVERY"});
   if(wake.status)return empty(wake.status);
   const {now}=wake;
   for(const [id,end] of observed)if(end<=now)observed.delete(id);
   let rows;try{rows=await readReviewedRoutes({limit,observedAtUtc:new Date(now).toISOString(),excludeRequestSha256s:[...observed.keys()],signal})}catch{return empty(signal.aborted?"COLLECTION_STOPPED":"POST_RECOVERY_SELECTION_UNAVAILABLE")}
   if(signal.aborted)return empty("COLLECTION_STOPPED");
   const page=snapshotReviewedPostRouteRows(rows,limit);
   if(!page)return empty("POST_RECOVERY_SELECTION_INVALID");
   const result=empty("POST_RECOVERY_TICK_COMPLETE");result.selected=page.selected;
   result.rejected=page.rejected;result.unverified=page.unverifiedRoutes;
   result.duplicate=0;
   let nextReviewedDueAtMs=null;
   result.pendingReadback=0;
   // Authenticate every candidate, including its original run identity,
   // before reading ledger or original bytes. Conflicting reviewed contexts
   // are never resolved by first-wins. Invalid peers do not block valid ones.
   const candidates=new Map(),conflicts=new Set();
   for(const entry of page.entries){
    try{
     const input=entry.input,trust=entry.trust,z=detachedBinding(input,trust,now,true),id=z.p.physicalRequestSha256;
     if(observed.has(id)){continue}
     if(conflicts.has(id)){result.rejected++;continue}
     if(candidates.has(id)){
      const earlier=candidates.get(id);
      if(earlier.context!==z.p.contextSha256||!isDeepStrictEqual(earlier.input,input)||!isDeepStrictEqual(earlier.trust,trust)){
       candidates.delete(id);conflicts.add(id);result.rejected+=earlier.copies+1;result.duplicate-=earlier.copies-1;
      }else{earlier.copies++;result.duplicate++;}
      continue;
     }
     candidates.set(id,{id,input,trust,start:z.p.start,end:z.p.end,valid:Math.min(z.valid,z.retention,z.rightsEnd),context:z.p.contextSha256,copies:1});
    }catch{result.rejected++}
   }
   // Prioritize the earliest authenticated custody deadline among the
   // selected due routes, not archive order or an estimated wall clock.
   // Future routes remain not-due; a stopped due route is unresolved.
   const due=[];
   for(const e of candidates.values()){
    if(now<e.start){
     result.pending++;
     nextReviewedDueAtMs=nextReviewedDueAtMs===null?e.start:Math.min(nextReviewedDueAtMs,e.start);
    }else due.push(e);
   }
   due.sort((a,b)=>a.valid-b.valid||a.end-b.end||a.id.localeCompare(b.id));
   for(const e of due){
    if(signal.aborted)break;
    let commissioned;
    try{commissioned=await assertCommissioned()}catch{result.status="POST_RECOVERY_COMMISSIONING_UNAVAILABLE";break}
    if(commissioned!==true||signal.aborted){result.status="POST_RECOVERY_COMMISSIONING_REQUIRED";break}
    let out;try{out=await reconcileProductionDetachedPostCapture({input:e.input,trust:e.trust,sourcePool,assertCommissioned,signal})}catch{out={status:"POST_RECOVERY_READBACK_UNAVAILABLE_NO_REPLAY"}}
    result.processed++;result.outcomes[out.status]=(result.outcomes[out.status]??0)+1;
    if(out.originalVerified===true){result.recoveredCaptures++;observed.set(e.id,e.valid)}
    else if(out.outcomeAcknowledged===true){
     result.verifiedHttpReceipts++;
     if(Number.isInteger(out.httpStatus)&&out.httpStatus>=100&&out.httpStatus<=599&&out.httpStatus!==200){
      const counts=result.recoveredNon200HttpStatusCounts??={};
      counts[out.httpStatus]=(counts[out.httpStatus]??0)+1;
     }
     observed.set(e.id,e.valid);
    }
    else if(now<e.end&&["DETACHED_RESTART_RESERVATION_UNVERIFIED_NO_REPLAY","DETACHED_RESTART_CAPTURE_UNAVAILABLE_NO_REPLAY"].includes(out.status)){
     // A signed physical window still in progress is not evidence that a
     // prior one-use reservation committed, failed, or can be retried.
     // Continue independently authenticated readback on subsequent wakes,
     // but record the unresolved custody rather than "tick complete".
     result.pending++;result.pendingReadback++;result.unverified++;
    }else result.unverified++;
   }
   // Preserve selected due routes which never reached the custody reader.
   // They are not failed physical requests, absent originals or new paid
   // attempts. Existing read-only recovery may inspect them on a later wake.
   const unread=due.length-result.processed;
   result.pending+=unread;result.pendingReadback+=unread;result.unverified+=unread;
   if(signal.aborted)result.status="COLLECTION_STOPPED";
   else if(result.status==="POST_RECOVERY_TICK_COMPLETE"&&(result.unverified||result.rejected))result.status="POST_RECOVERY_PARTIAL_READBACK"; // read-only hold; per-route outcomes retain NO_REPLAY, never stop the whole scanner
   else if(result.status==="POST_RECOVERY_TICK_COMPLETE"&&result.pending){
    // Future signed POST routes are normal not-due work. They need a
    // precise wake hint, not an error/incident or false empty report.
    result.status="POST_RECOVERY_AWAITING_DUE";
   }
   else if(result.status==="POST_RECOVERY_TICK_COMPLETE"&&!page.selected)result.status="NO_DUE_WORK";
   if(nextReviewedDueAtMs!==null)
    result.nextWakeMs=Math.max(1,nextReviewedDueAtMs-now);
   return result;
  }finally{running=false}
 }});
}

// F003/F017/F048: non-content receipt, exact existing reservation and fresh
// restricted readback. SOURCE readback uses a new connection; POST uses a
// different actor. This is not an independent provider billing certificate.
export async function readProductionHttpOutcome({kind,readerPool,reservationSha256,requestSha256}){
 if(!["SOURCE","POST"].includes(kind)||!sha(reservationSha256)||!sha(requestSha256)||typeof readerPool?.connect!=="function")fail("HTTP_OUTCOME_READ_SCOPE");
 return transaction(readerPool,{kind:"SOURCE"},true,async(c,now)=>{
  const q=await c.query("SELECT http_status,recorded_at_utc FROM clean.read_phase5_http_non200_v39($1,$2,$3)",[kind,reservationSha256,requestSha256]);
  if(q.rowCount===0)return null;
  const z=one(q),at=dbMs(z.recorded_at_utc);
  if(!Number.isInteger(z.http_status)||z.http_status<100||z.http_status>599||z.http_status===200||at>now)fail("HTTP_OUTCOME_READBACK");
  return Object.freeze({httpStatus:z.http_status,classification:classifySource({reserved:true,httpStatus:z.http_status}),recordedAtUtc:new Date(at).toISOString(),databaseWrites:0,providerCalls:0,scientificPreVerified:false});
 });
}
export function createProductionHttpOutcomeSink({kind,writerPool,readerPool,assertCommissioned}){
 if(!["SOURCE","POST"].includes(kind)||typeof writerPool?.connect!=="function"||typeof readerPool?.connect!=="function"||writerPool===readerPool||typeof assertCommissioned!=="function")fail("HTTP_OUTCOME_SINK_SCOPE");
 const attempted=new Set();
 return async (claim,outcome)=>{
  if(!claim||claim.status!=="RESERVED_COMMITTED"||![claim.opportunityId,claim.attemptId,claim.requestSha256].every(sha)||!Number.isInteger(outcome?.httpStatus)||outcome.httpStatus<100||outcome.httpStatus>599||outcome.httpStatus===200||outcome.classification!==classifySource({reserved:true,httpStatus:outcome.httpStatus})||attempted.has(claim.attemptId))fail("HTTP_OUTCOME_SCOPE");
  if(await assertCommissioned()!==true)fail("HTTP_OUTCOME_COMMISSION_REQUIRED");
  if(attempted.has(claim.attemptId))fail("HTTP_OUTCOME_SCOPE");
  attempted.add(claim.attemptId);
  let expectedAt=null,ack=false;
  try{
   await transaction(writerPool,{kind},false,async(c,now)=>{
    expectedAt=dbMs(one(await c.query("SELECT clean.record_phase5_http_non200_v39($1,$2,$3,$4) AS at",[kind,claim.attemptId,claim.opportunityId,outcome.httpStatus])).at);
    if(expectedAt<now)fail("HTTP_OUTCOME_CLOCK");
   });ack=true;
  }catch{/* Only exact independent readback, never another INSERT or GET. */}
  const read=await readProductionHttpOutcome({kind,readerPool,reservationSha256:claim.attemptId,requestSha256:claim.opportunityId});
  if(!read||read.httpStatus!==outcome.httpStatus||read.classification!==outcome.classification||expectedAt!==null&&utc(read.recordedAtUtc)!==expectedAt)fail("HTTP_OUTCOME_UNVERIFIED_NO_REPLAY");
  return Object.freeze({...claim,status:"COMMITTED",httpStatus:read.httpStatus,classification:read.classification,recordedAtUtc:read.recordedAtUtc,commitAcknowledged:ack,durableOutcomeReadback:true,scientificPreVerified:false});
 };
}


// Same installed due-status contract, without a sweep or STOP mutation.
// Used by the protected retention entrypoint in its existing VERIFY_ONLY mode.
export async function readProductionRetentionStatus({lane,manifestSha256,reader}){
 if(!Object.hasOwn(expiryNames,lane)||typeof reader?.connect!=="function"||lane==="private"&&!sha(manifestSha256))fail("EXPIRY_SCOPE");
 const args=lane==="private"?[manifestSha256]:[];
 return expiryTransaction(reader,"reader",async c=>{
  const v=expiryStatus(lane,one(await c.query("SELECT clean."+expiryNames[lane]+"status_v39("+args.map((_,i)=>"$"+(i+1)).join(",")+") v",args)).v);
  return Object.freeze({status:"RETENTION_VERIFY_ONLY",dueCount:v.due,hardOverdue:v.hard,foreignHardOverdue:v.foreignHard??0,deletionStopUnresolved:v.deletionStopUnresolved,invalid:v.invalid,observedAtUtc:v.observedAtUtc,providerCalls:0,databaseWrites:0});
 });
}
