// UV022 bridge to the existing commissioned V0079/V0083/V0129 ledger.
// No DDL, role grants, alternate charge ledger, historical replay or provider
// client here. A caller must bind the already independently reviewed input
// bytes and a real custody adapter before a live reservation is permissible.
import {createHash} from "node:crypto";
import {loadFidsFrame} from "./fids.mjs";
const digest=x=>createHash("sha256").update(x).digest("hex");
const sha=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
const runId=x=>typeof x==="string"&&/^[0-9]{5,25}$/.test(x)&&x!=="00000";
const fail=x=>{throw Error("UV022_PRODUCTION_"+x)};
const utc=x=>{
 if(typeof x!=="string"||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(x))fail("UTC_REQUIRED");
 const t=Date.parse(x);if(!Number.isFinite(t)||new Date(t).toISOString()!==x)fail("UTC_REQUIRED");return t;
};
const dbMs=x=>x instanceof Date&&Number.isFinite(x.getTime())?x.getTime():fail("DB_CLOCK_REQUIRED");
const utcDay=x=>new Date(x).toISOString().slice(0,10);
const group=Object.freeze({SOURCE:"phase5_fids_source_prod_20261107",POST:"phase5_other_rest_reserve_prod_20261108"});
const login=Object.freeze({SOURCE:"phase5_p5_source_login_20261108",POST:"phase5_p5_other_rest_reserve_login_20261110"});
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
export function loadProductionBinding(bytes,expectedSha256){
 if(!Buffer.isBuffer(bytes)||!sha(expectedSha256)||digest(bytes)!==expectedSha256)fail("REVIEW_PIN");
 const p=JSON.parse(bytes.toString("utf8"));
 if(!p||!Object.hasOwn(group,p.kind)||![p.manifestSha256,p.providerContractSha256,p.rightsSha256,p.physicalRequestSha256,p.frameSha256].every(sha)||!runId(p.githubRunId))fail("REVIEW_SCOPE");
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
 const out=Object.freeze({...p,frame,token,start,end,from,to});bindings.add(out);return out;
}
const one=q=>q?.rowCount===1&&q.rows?.length===1?q.rows[0]:fail("EXPECTED_ONE_ROW");
async function transaction(pool,binding,readOnly,work){
 const c=await pool.connect();
 // Always discard the connection. An uncertain COMMIT/BEGIN cannot leak
 // an open transaction or privileged role into another borrower.
 let begun=false;
 try{
  await c.query(readOnly?"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY":"BEGIN ISOLATION LEVEL SERIALIZABLE READ WRITE");begun=true;
  await c.query("SET LOCAL statement_timeout='12000ms'");
  await c.query("SET LOCAL lock_timeout='2000ms'");
  const id=one(await c.query("SELECT current_database() AS db,current_user AS role,session_user AS login,current_setting('server_version_num')::int AS ver,current_setting('transaction_read_only') AS ro,clock_timestamp() AS now,a.rolsuper,a.rolcreaterole,a.rolbypassrls,a.rolcreatedb FROM pg_catalog.pg_roles a WHERE a.rolname=session_user"));
  if(id.db!=="neondb"||id.role!==group[binding.kind]||id.login!==login[binding.kind]||id.ver<160000||id.ver>=170000||id.ro!==(readOnly?"on":"off")||id.rolsuper!==false||id.rolcreaterole!==false||id.rolbypassrls!==false||id.rolcreatedb!==false)fail("RESTRICTED_SESSION");
  const result=await work(c,dbMs(id.now));
  await c.query(readOnly?"ROLLBACK":"COMMIT");begun=false;return result;
 }finally{
  if(begun)await c.query("ROLLBACK").catch(()=>{});
  c.release(true);
 }
}
const inWindow=(p,at)=>at>=p.start&&at<p.end&&utcDay(at)===utcDay(p.start)&&new Date(at).toISOString().slice(11,16)<"23:50";
const knownRefusal=e=>{
 if(e?.code!=="P0001")return null;
 const s=e.message;
 if(["P5_PHYSICAL_REST_PRIMARY_FIDS_HARD_DUE_OR_INVALID","P5_PHYSICAL_REST_DELETION_STOP_UNRESOLVED","P5_PHYSICAL_REST_DELETION_STOP_LOCK_BUSY"].includes(s))return "HOLD_OVERDUE_RETENTION";
 if(["P5_PHYSICAL_REST_LIVE_AUTH_NOT_ENABLED_OR_MISMATCHED","P5_V0083_PHASE6_AUTH_NOT_RELEASED"].includes(s))return "HOLD_SCOPE_OR_STOP";
 if(["P5_PHYSICAL_QUERY_NOT_ACTIVE_OR_ALREADY_RESERVED","P5_V0083_DUPLICATE_PHYSICAL_GET_NEVER_RETRY"].includes(s))return "HOLD_NO_REPLAY";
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
 row.api_units_per_attempt!==2||row.max_physical_attempts!==1)fail("EXISTING_SOURCE_SCOPE_DRIFT");
}
// This is the production ledger adapter, not a standalone collector.
// custodyReady must be the actual protected custody adapter's commissioning
// check (before spend); no exported runnable paid entrypoint is added here.
// The final live admission callback must check the existing owner STOP,
// actual rights and due custody under a freshly authenticated runtime role.
export function createProductionReservationPort({binding:p,pool,custodyReady,liveAdmission}){
 if(!bindings.has(p)||typeof pool?.connect!=="function"||typeof custodyReady!=="function"||typeof liveAdmission!=="function")fail("ADAPTER_NOT_BOUND");
 const claim={opportunityId:p.frame.opportunityId,attemptId:p.token,requestSha256:p.frame.sha256};
 let attempted=false,committed=false,consumed=false;
 return Object.freeze({
  async reserveOriginalOnce(id){
   if(id!==claim.opportunityId)fail("OPPORTUNITY_MISMATCH");
   if(attempted)return {...claim,status:"HOLD_NO_REPLAY"};attempted=true;
   // Do not spend against an uncommissioned storage adapter.
   if(await custodyReady(p)!==true)return {...claim,status:"HOLD_SCOPE_OR_STOP"};
   let reserved;
   try{
    reserved=await transaction(pool,p,false,async(c,now)=>{
     if(!inWindow(p,now))return {hold:"OUTSIDE_ORIGINAL_WINDOW"};
     if(p.kind==="SOURCE"){
      const row=one(await c.query("SELECT query_digest,manifest_sha256,github_run_id,query_key,run_day_index,slot_id,horizon,airport_icao,early_draw_sha256,reviewed_release_sha256,rights_review_sha256,provider_contract_sha256,from_local,to_local,airport_iana_timezone,service_window_start_utc,service_window_end_utc,planned_dispatch_utc,hard_latest_dispatch_utc,prediction_cutoff_utc,api_units_per_attempt,max_physical_attempts,last_reserved_attempt,state FROM clean.phase5_fids_allowed_query_v39 WHERE query_digest=$1 AND manifest_sha256=$2",[p.physicalRequestSha256,p.manifestSha256]));
      sourceScope(row,p);
      if(row.last_reserved_attempt!==0)return {hold:"HOLD_NO_REPLAY"};
      if(row.state!=="ACTIVE")return {hold:"HOLD_SCOPE_OR_STOP"};
     }
     const args=p.kind==="SOURCE"?[p.manifestSha256,p.physicalRequestSha256,p.githubRunId,p.earlyDrawSha256,p.rightsSha256,p.token]:
      [p.manifestSha256,p.physicalRequestSha256,p.githubRunId,p.rightsSha256,p.priceSha256,p.token,p.contextSha256,p.categoryBudgetSha256,p.dispatchStartUtc,p.dispatchEndUtc];
     const sql=p.kind==="SOURCE"?"SELECT clean.reserve_phase5_fids_physical_get_v39($1,$2,$3,$4,$5,$6) AS reserved_at":
      "SELECT clean.reserve_phase5_detached_post_once_v39($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) AS reserved_at";
     const at=dbMs(one(await c.query(sql,args)).reserved_at);
     if(at<now||!inWindow(p,at))fail("RESERVATION_CLOCK_DRIFT");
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
   return transaction(pool,p,true,async(_c,now)=>inWindow(p,now)?{...claim,status:"DISPATCH_COMMITTED",databaseNowMs:now}:{...claim,status:"OUTSIDE_ORIGINAL_WINDOW"});
  }
 });
}
