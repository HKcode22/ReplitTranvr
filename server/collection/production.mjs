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

// Existing V0103/V0107 primary and V0105/V0108 private retention contracts.
// Different units: primary originals vs private packets AND index revisions.
// Never infer a private-index deletion from a packet count. Keep the two
// lanes independent; do not require any paid, PRE or POST work to complete.
const expiryRoles={writer:"phase5_primary_fids_expiry_prod20261116",reader:"phase5_retention_reader_prod20261114"};
const expiryNames={primary:"phase5_primary_fids_expiry_",private:"phase6_private_epoch_expiry_"};
const expiryRun={primary:/^P5-PRIMARY-FIDS-SWEEP-[a-f0-9-]{36}$/,private:/^P6-PRIVATE-SWEEP-[a-f0-9-]{36}$/};
const count=x=>Number.isSafeInteger(x)&&x>=0;
const observed=x=>typeof x==="string"&&Number.isFinite(Date.parse(x));
async function expiryTransaction(pool,actor,work){
 const c=await pool.connect();let begun=false;
 try{
  await c.query(actor==="reader"?"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY":"BEGIN");begun=true;
  await c.query("SET LOCAL statement_timeout='20000ms'");
  await c.query("SET LOCAL lock_timeout='3000ms'");
  const a=one(await c.query("SELECT current_database() AS db,current_user AS role,session_user AS login,current_setting('server_version_num')::int AS ver,current_setting('transaction_read_only') AS ro,r.rolsuper,r.rolcreaterole,r.rolbypassrls,r.rolcreatedb FROM pg_roles r WHERE r.rolname=session_user"));
  if(a.db!=="neondb"||a.role!==expiryRoles[actor]||a.login!==a.role||a.ver<160000||a.ver>=170000||a.ro!==(actor==="reader"?"on":"off")||[a.rolsuper,a.rolcreaterole,a.rolbypassrls,a.rolcreatedb].some(x=>x!==false))fail("EXPIRY_ACTOR");
  const v=await work(c);
  await c.query(actor==="reader"?"ROLLBACK":"COMMIT");begun=false;return v;
 }finally{if(begun)await c.query("ROLLBACK").catch(()=>{});c.release(true);}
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
// Instantiate only after the existing protected expiry actor/function/ACL
// commissioning check has authenticated exact installed functions and TLS.
// No new deletion authority; no live entrypoint is enabled by this module.
// Each invocation checks only its own lane. No provider or paid STOP input.
export function createProductionRetentionTick({lane,manifestSha256,writer,reader,assertCommissioned,limit,maxBatches}){
 if(!Object.hasOwn(expiryNames,lane)||!writer||!reader||writer===reader||typeof assertCommissioned!=="function"||!count(limit)||limit<1||limit>(lane==="primary"?32:128)||!count(maxBatches)||maxBatches<1||maxBatches>(lane==="primary"?8:4)||lane==="private"&&!sha(manifestSha256))fail("EXPIRY_SCOPE");
 const prefix="clean."+expiryNames[lane],scope=lane==="private"?[manifestSha256]:[];
 const read=async(name,args)=>expiryTransaction(reader,"reader",async c=>one(await c.query("SELECT "+prefix+name+"_v39("+args.map((_,i)=>"$"+(i+1)).join(",")+") v",args)).v);
 const status=async()=>expiryStatus(lane,await read("status",scope));
 let held=false,commissioned=false;
 return async function tick(){
  if(held)return {status:"EXPIRY_RECONCILIATION_REQUIRED_NO_REPLAY",removed:0};
  if(!commissioned){if(await assertCommissioned({lane,writer,reader})!==true)return {status:"EXPIRY_COMMISSIONING_REQUIRED_NO_REPLAY",removed:0};commissioned=true;}
  let before=await status(),current=before,removed=0,batches=0,deadlineEvidenceHold=before.hard>0||Boolean(before.foreignHard),predeadlineUnproven=false;
  const report=s=>({status:s,removed,batches,dueCount:current.due,hardOverdue:current.hard,foreignHardOverdue:current.foreignHard??0,initialHardOverdue:before.hard,deadlineEvidenceHold,predeadlineUnproven});
  if(before.deletionStopUnresolved||before.invalid)return report("RETENTION_HOLD");
  for(let i=0;i<maxBatches&&current.due>0;i++){
   let batch,ack=false,commitAttempted=false;
   try{
    await expiryTransaction(writer,"writer",async c=>{
     const args=[...scope,limit];
     batch=expirySweep(lane,one(await c.query("SELECT "+prefix+"sweep_v39("+args.map((_,i)=>"$"+(i+1)).join(",")+") v",args)).v,limit,current);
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
     if(stop)stop=(await status()).deletionStopUnresolved===true;
    }catch{stop=false;}
    return report(stop?"DELETION_STOP_RECORDED_NO_REPLAY":"DELETION_STOP_UNVERIFIED_NO_REPLAY");
   }
   removed+=batch.removed;batches++;
   try{current=await status();}catch{held=true;return report("UNVERIFIED_RETENTION_STATUS_NO_REPLAY");}
   if(Date.parse(current.observedAtUtc)<Date.parse(batch.observedAtUtc)){held=true;return report("UNVERIFIED_RETENTION_STATUS_NO_REPLAY");}
   if(lane==="primary"){
    deadlineEvidenceHold||=batch.remainingHardDueAtCutoff>0||current.hard>0;
    if(batch.originalsCleared>0){
     if(!Object.hasOwn(batch,"earliestClearedHardDeadlineUtc"))predeadlineUnproven=true;
     else deadlineEvidenceHold||=Date.parse(current.observedAtUtc)>=Date.parse(batch.earliestClearedHardDeadlineUtc);
    }
   }else deadlineEvidenceHold||=current.hard>0||Boolean(current.foreignHard)||Boolean(batch.hardDueAtSweep);
   if(current.deletionStopUnresolved||current.invalid)return report("RETENTION_HOLD");
   if(!batch.removed)break;
  }
  return report(current.due===0?"NO_DUE_WORK":removed>0?"RETENTION_REMAINS":"RETENTION_HOLD");
 };
}
