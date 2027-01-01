// UV022 independent retention worker. No provider, shared scheduler, or
// production connection. The restricted adapter owns atomic due-only selection.
// Operational bounds are explicit configuration; no hidden fallback.
import {setTimeout as sleep} from "node:timers/promises";
import {collectOriginalOnce,validSourceOpportunityId} from "./source.mjs";
import {snapshotWorkerReceipt} from "./receipt.mjs";
import {classifySource} from "./policy.mjs";
import {preserveReviewedPreOnce,reconcileReviewedPreOnce} from "./pre.mjs";
import {settleConditionalPostOnce,reconcileConditionalPostOnce} from "./post.mjs";
import {hasVerifiedPrimaryBoundedBacklog,hasVerifiedPrimaryIdle} from "./production.mjs";
const positive=n=>Number.isSafeInteger(n)&&n>0;
// A successful sibling must not conceal an uncertain irreversible PRE,
// SOURCE, POST or publisher attempt inside an aggregate PARTIAL result.
// Known read-only recovery/polling and independently evidenced pre-admission
// refusals are not mutations and may continue on the next fresh wake.
// In particular, DETACHED_RESTART_RESERVATION_UNVERIFIED_NO_REPLAY is a
// read-only recovery observation, NOT an attempt to reserve again.
// Known pre-admission adapter holds and read-only POST reservation inspection
// cannot have performed another irreversible write. Other nested uncertain
// attempts must stop this lane even when a buggy batch reports COMPLETE.
const readOnlyNoReplayPeers=new Set([
 "SOURCE_ADAPTER_UNAVAILABLE_NO_REPLAY",
 "ORIGINAL_BINDING_UNAVAILABLE_NO_REPLAY",
 "DETACHED_RESTART_RESERVATION_UNVERIFIED_NO_REPLAY"
]);
const unknownIrreversiblePeer=x=>!!x&&typeof x.outcomes==="object"&&
 x.outcomes!==null&&Object.entries(x.outcomes).some(([status,count])=>
  positive(count)&&validWorkerStatus(status)&&status.endsWith("_NO_REPLAY")&&
  !readOnlyNoReplayPeers.has(status)&&
  /(?:UNKNOWN|UNCERTAIN|UNVERIFIED|INVALID|MALFORMED|UNRESOLVED|CONFLICT|FAILED)/.test(status));
const nonnegative=n=>Number.isSafeInteger(n)&&n>=0;
export const validWorkerStatus=x=>typeof x==="string"&&/^[A-Z][A-Z0-9_]{0,95}$/.test(x);
 // One classification for the bounded one-wake and the continuous loop.
 // A due peer still held, an unreconciled original or remaining retention
 // inventory is not an empty/complete wake; other lanes can still progress.
 export const unresolvedWorkerStatus=x=>validWorkerStatus(x)&&x!=="PRE_REVIEW_EXACT_READBACK_NO_REPLAY"&&
  /NO_REPLAY|UNKNOWN|UNVERIFIED|UNAVAILABLE|HOLD|HELD|PARTIAL|REQUIRED|FAILED|INVALID|STOPPED|EXPIRED|REJECTED|RECONCILIATION|REMAINS/.test(x);
// The same current-receipt concern is used by bounded and continuous wakes.
 // Keep nominal completion from hiding held peers, including on cancellation.
 export function workerReceiptConcern(x){
  if(!x||typeof x!=="object")return false;
  return x.deadlineEvidenceHold===true||x.predeadlineUnproven===true||
   positive(x.initialHardOverdue)||x.deletionStopUnresolved===true||x.executionAdmissionHold===true||
   ["unacknowledgedOutcomes","unverified","rejected","invalid","memberHeld",
    "conflictingMembers","conflicts","unavailableDays","heldShards","invalidPacing",
    "verifiedWithoutQueueAck","pendingExactReadback","pendingReadback","unstartedClaims","unresolvedSelections","unstartedPublications","rosterRejected","rosterHeldShards","rosterConflictingMembers","rosterHeldDomains","rosterUnavailableDays"].some(k=>positive(x[k]))||
   (x.status==="NO_DUE_WORK"&&["dueCount","hardOverdue","foreignHardOverdue"].some(k=>positive(x[k])))||
   (x.status==="P7_EXPIRY_VERIFY_ONLY_NO_GO"&&positive(x.dueCount))||
   (x.outcomes&&typeof x.outcomes==="object"&&Object.entries(x.outcomes)
    .some(([name,n])=>positive(n)&&unresolvedWorkerStatus(name)))===true;
 }
 // One exact primary-retention readback predicate shared by both owners.
// An absent, contradictory or incomplete census never authorizes private
// deletion. The private role still verifies its own STOP, rights and expiry.
export function privateRetentionAfterVerifiedPrimary(primary){
 return hasVerifiedPrimaryBoundedBacklog(primary)||hasVerifiedPrimaryIdle(primary);
}
const scope=(x,lane)=>x?.lane===lane;
const validStatus=(x,lane)=>scope(x,lane)&&nonnegative(x.dueCount)&&nonnegative(x.hardOverdue)&&x.hardOverdue<=x.dueCount;
export function retentionTick(port,lane,config){
 return retentionTickWithHistory(port,lane,config,new Set(),new Set());
}
async function retentionTickWithHistory(port,lane,{limit,maxBatches,signal},previousReceipts,seenCommittedReceipts){
 if(!["primary","private","research"].includes(lane)||!positive(limit)||!positive(maxBatches)||
    signal!==undefined&&typeof signal?.aborted!=="boolean")throw Error("INVALID_RETENTION_CONFIG");
 let removed=0,batches=0,initialHardOverdue=null;
 // A repeated independently readable receipt is not proof of a second
 // physical delete. Never sum a second copy, even with a new SQL ACK.
 const hold=status=>({status,removed,batches,initialHardOverdue});
 async function finish(empty){
  let current;
  try{current=snapshotWorkerReceipt(await port.readFreshStatus(lane))}catch{return hold("UNVERIFIED_RETENTION_STATUS_NO_REPLAY")}
  if(!validStatus(current,lane))return hold("UNVERIFIED_RETENTION_STATUS_NO_REPLAY");
  return {...hold(current.dueCount===0?"NO_DUE_WORK":empty?"RETENTION_HOLD":"RETENTION_REMAINS"),dueCount:current.dueCount,hardOverdue:current.hardOverdue};
 }
 for(let i=0;i<maxBatches;i++){
  // Cancellation prevents the NEXT delete; verify a prior commit before exit.
  if(signal?.aborted)return batches>0?finish(false):hold("RETENTION_STOPPED");
  let ack;
  // Capture the acknowledged identity before awaiting the independent reader.
  // An adapter may reuse or mutate its response while that read is in flight.
  try{ack=snapshotWorkerReceipt(await port.retireDueOnce(lane,limit))}catch{return hold("UNKNOWN_DELETE_NO_REPLAY")}
  if(!scope(ack,lane)||!nonnegative(ack.removed)||ack.removed>limit||!nonnegative(ack.hardOverdueBefore))return hold("UNKNOWN_DELETE_NO_REPLAY");
  if(initialHardOverdue===null)initialHardOverdue=ack.hardOverdueBefore;
  if(ack.status==="NO_DUE_DELETE"&&ack.removed===0&&ack.receiptId===null)return finish(true);
  if(ack.status!=="COMMITTED"||ack.removed===0||typeof ack.receiptId!=="string"||!ack.receiptId)return hold("UNKNOWN_DELETE_NO_REPLAY");
  // One already accounted commit cannot authorize another deletion count.
  // Do not retry the deletion or mutate its receipt after a duplicate ACK.
  if(previousReceipts.has(ack.receiptId)||seenCommittedReceipts.has(ack.receiptId))
   return hold("UNVERIFIED_DELETE_NO_REPLAY");
  let receipt;
  try{receipt=snapshotWorkerReceipt(await port.readIndependentReceipt(lane,ack.receiptId))}catch{return hold("UNVERIFIED_DELETE_NO_REPLAY")}
  if(!scope(receipt,lane)||receipt.status!=="VERIFIED_COMMIT"||receipt.receiptId!==ack.receiptId||receipt.removed!==ack.removed||receipt.hardOverdueBefore!==ack.hardOverdueBefore)return hold("UNVERIFIED_DELETE_NO_REPLAY");
  seenCommittedReceipts.add(ack.receiptId);
  removed+=receipt.removed;batches++;
  if(signal?.aborted)return finish(false);
 }
 return finish(false);
}
// One loop per independent lane, started under the same supervisor. A slow
// sibling cannot delay another tick. Uncertain mutation stops the affected
// loop instead of automatically reissuing a transaction. A durable production
// reconciliation fence is required before restarting an uncertain lane.
// C+D bounded owner shutdown: a lane may have entered an irreversible
// operation before its abort signal fired. Give an in-flight callback one
// brief chance to return its exact ACK/readback. If it remains unresolved,
// report UNKNOWN_NO_REPLAY and terminate only this supervised process lane;
// do NOT issue a replacement tick, infer missing custody or certify idle.
// A never-aborted healthy tick has no extra deadline or polling overhead.
export async function observeTickUntilStopped(tick,signal){
 if(typeof tick!=="function"||typeof signal?.aborted!=="boolean")
  throw Error("INVALID_OBSERVED_TICK_CONFIG");
 if(signal.aborted)return {status:"LANE_STOPPED"};
 let onAbort,timer;
 const cancelled=new Promise(resolve=>{
  onAbort=()=>{timer=setTimeout(()=>resolve({status:"LANE_EXECUTION_UNKNOWN_NO_REPLAY"}),1000)};
  signal.addEventListener("abort",onAbort,{once:true});
  if(signal.aborted)onAbort();
 });
 try{
  // Start the already admitted callback synchronously in the caller's
  // existing lane microtask. Deferring it another turn lets a subsequent
  // PRIMARY retention cadence overtake an already authorized PRIVATE
  // cleanup, violating their single-census ordering fence.
  const outcome=new Promise((resolve,reject)=>{
   try{resolve(signal.aborted?{status:"LANE_STOPPED"}:tick())}
   catch(error){reject(error)}
  });
  return await Promise.race([outcome,cancelled]);
 }finally{
  clearTimeout(timer);signal.removeEventListener("abort",onAbort);
 }
}
export async function runLaneLoop({tick,intervalMs,signal,wait,report=()=>{}}){
 if(!positive(intervalMs)||intervalMs>2147483647||typeof tick!=="function"||typeof wait!=="function"||!signal||typeof signal.aborted!=="boolean")throw Error("INVALID_WORKER_CONFIG");
 // Retain observed deadline evidence across this process, even if the
 // next due-only sweep clears the inventory. It never blocks cleanup.
 const evidence={};
 // Preserve an unresolved final tick when the owner ends a bounded session.
 // A later genuinely healthy tick clears a transient hold; no new retry,
 // queue, or permanent incident latch is created.
 let pendingResultHold=false;
 // A rejected authenticated roster is scientifically meaningful missingness.
 // Later empty polling is not evidence that those rejected candidates were
 // repaired; keep the hold for this bounded session without blocking peers.
 let signedEnrollmentRejected=false;
 const finish=(status,extra={})=>({status:status==="LANE_STOPPED"&&(pendingResultHold||signedEnrollmentRejected)?"LANE_HOLD_RECONCILIATION_REQUIRED":status,...extra,...evidence});
 while(!signal.aborted){
  let result;
  try{result=await observeTickUntilStopped(tick,signal)}catch{return finish("LANE_FAILED_RECONCILIATION_REQUIRED")}
  result=snapshotWorkerReceipt(result);
  if(!validWorkerStatus(result.status))
   return finish("LANE_HOLD_RECONCILIATION_REQUIRED",{lastResult:{status:"LANE_RESULT_INVALID_NO_REPLAY"}});
  if(result?.deadlineEvidenceHold===true)evidence.deadlineEvidenceHold=true;
  if(result?.predeadlineUnproven===true)evidence.predeadlineUnproven=true;
  if(positive(result?.initialHardOverdue))evidence.initialHardOverdue=Math.max(evidence.initialHardOverdue??0,result.initialHardOverdue);
  // An uncommissioned protected role is not an ordinary idle tick. Retain
  // that observation even if a later tick is healthy or session time ends.
  // Keep this diagnostic separate from irreversible NO_REPLAY custody holds.
  if(result?.executionAdmissionHold===true||typeof result?.status==="string"&&/_(?:COMMISSIONING_REQUIRED|COMMISSIONING_UNAVAILABLE|CONTRACT_UNVERIFIED)$/.test(result.status))evidence.executionAdmissionHold=true;
  if(result?.status==="ENROLLMENT_SIGNED_ROSTER_REJECTED"&&positive(result.rejected))
   signedEnrollmentRejected=true;
  // A final interrupted session must not erase an unresolved scientific
  // peer, contradictory empty census or incomplete publication. A verified
  // clean subsequent tick may supersede a transient read-only failure.
  // Cancellation can arrive during an already executing tick. It
  // excuses an intentional STOPPED receipt, but must never erase a
  // returned unresolved retention, SOURCE or scientific result.
  pendingResultHold=validWorkerStatus(result?.status)&&(
   workerReceiptConcern(result)||
   (!(signal.aborted&&result.status.endsWith("_STOPPED"))&&unresolvedWorkerStatus(result.status))
  );
  // A reporting failure is not an admission or preservation requirement.
  try{Promise.resolve(report(result)).catch(()=>{})}catch{/* optional sink: never await or propagate */}
  // Aggregated partial wake is NOT permission to repeat another database
  // mutation after a sibling lost a COMMIT/claim/capture acknowledgement.
  // Stop only this affected lane; other signed, restricted lanes continue.
  if(!validWorkerStatus(result?.status)||result.status.includes("NO_REPLAY")||
   unknownIrreversiblePeer(result))
   return finish("LANE_HOLD_RECONCILIATION_REQUIRED",{lastResult:result});
  if(signal.aborted)break;
  // Verified progress with remaining due retention inventory must not pay a full
  // polling delay after each bounded batch. Yield to other lanes, then drain.
  // Known blocked inventory (no progress), empty scans and all other lanes
  // retain the configured cadence; uncertain mutations already returned above.
  const progress=(result.status==="RETENTION_REMAINS"&&positive(result.removed))||(["PRE_TICK_COMPLETE","POST_TICK_COMPLETE","PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED","POST_TICK_PARTIAL_RECONCILIATION_REQUIRED","POST_SETTLEMENT_PARTIAL_RECONCILIATION_REQUIRED"].includes(result.status)&&positive(result.verified))||(["PRE_ATTESTATION_PUBLISHED_VERIFIED","POST_REVIEW_PUBLISHED_VERIFIED"].includes(result.status)&&positive(result.verifiedInserts));
  const cadence=positive(result.nextWakeMs)?Math.min(intervalMs,result.nextWakeMs):intervalMs;
  const nextDelay=progress||(["ENROLLMENT_TICK_COMPLETE","ENROLLMENT_TICK_PARTIAL_REVIEW_HOLD"].includes(result.status)&&positive(result.newlyRegistered)&&positive(result.deferred))?0:cadence;
  try{await wait(nextDelay,signal)}catch{if(!signal.aborted)return finish("LANE_WAIT_FAILED")}
 }
 return finish("LANE_STOPPED");
}

export function runRetentionWorker({port,lane,intervalMs,limit,maxBatches,signal,report}){
 // Retain the preceding productive wake's receipts as well as the current
 // wake's. Memory is bounded by maxBatches per set. Empty wakes do not erase
 // the last observed commits. Durable reconciliation remains a DB concern.
 let previousReceipts=new Set();
 const tick=async()=>{
  const currentReceipts=new Set();
  const result=await retentionTickWithHistory(port,lane,{limit,maxBatches,signal},previousReceipts,currentReceipts);
  if(currentReceipts.size)previousReceipts=currentReceipts;
  return result;
 };
 return runLaneLoop({tick,intervalMs,signal,report,wait:(ms,signal)=>sleep(ms,undefined,{signal})});
}

// Shared bounded SOURCE/POST dispatch lane. The database orders and excludes
// already reserved originals, and each fresh reservation remains authoritative.
// Parallelism is explicit and must match the reviewed provider pacing policy.
// Unknown reservation acknowledgement stops this paid lane; other retention
// and scientific loops continue. Restart requires durable reconciliation.
// Source due rows are data, never executable callback objects. Snapshot only
// the top-level values before any parallel operation can mutate the selector.
// Authenticated SOURCE bindings retain their original branded object identity
// and are checked again by the production adapter's private WeakSet.
function snapshotDueRows(rows,limit){
 if(!Array.isArray(rows)||Object.getPrototypeOf(rows)!==Array.prototype||rows.length>limit)
  return null;
 if(Reflect.ownKeys(rows).length!==rows.length+1)return null;
 const out=[];
 for(let i=0;i<rows.length;i++){
  const d=Object.getOwnPropertyDescriptor(rows,String(i));
  if(!d||!Object.hasOwn(d,"value")||d.enumerable!==true)return null;
  const v=d.value;
  if(!v||typeof v!=="object"||Array.isArray(v)||
     ![Object.prototype,null].includes(Object.getPrototypeOf(v)))return null;
  const ds=Object.getOwnPropertyDescriptors(v),keys=Reflect.ownKeys(ds);
  if(keys.length<1||keys.length>12||keys.some(k=>typeof k!=="string"||
     ds[k].enumerable!==true||!Object.hasOwn(ds[k],"value")))return null;
  out.push(Object.freeze(Object.fromEntries(keys.map(k=>[k,ds[k].value]))));
 }
 return out;
}
function snapshotSourceDueRows(rows,limit){
 const out=snapshotDueRows(rows,limit),ids=new Set();
 if(!out)return null;
 for(const o of out){
  if(!validSourceOpportunityId(o.opportunityId)||ids.has(o.opportunityId))return null;
  ids.add(o.opportunityId);
 }
 return out;
}
function snapshotScientificDueRows(rows,limit,spec){
 const out=snapshotDueRows(rows,limit);
 if(!out||out.some(x=>!spec.valid(x)))return null;
 const ids=out.map(spec.key);
 return new Set(ids).size===ids.length?out:null;
}
export async function collectionTick(port,{limit,parallelism,signal}){
 if(!positive(limit)||!positive(parallelism)||parallelism>limit||!signal||typeof signal.aborted!=="boolean")throw Error("INVALID_COLLECTION_CONFIG");
 const stopped=()=>({status:"COLLECTION_STOPPED",selected:0,processed:0,outcomes:{},non200HttpStatusCounts:{},http200Observed:0,unacknowledgedOutcomes:0});
 if(signal.aborted)return stopped();
 let rows;
 try{rows=await port.readDueOriginals(limit)}catch{return signal.aborted?stopped():{status:"DUE_SELECTION_UNAVAILABLE",selected:0,processed:0,outcomes:{}}}
 // Cancellation during read-only selection is not an attempted original.
 if(signal.aborted)return stopped();
 // A revoked/hostile Proxy is not a valid due set; no paid operation starts.
 let captured;try{captured=snapshotSourceDueRows(rows,limit)}catch{captured=null}
 if(!captured)return {status:"DUE_SELECTION_INVALID_NO_REPLAY",selected:0,processed:0,outcomes:{}};
 rows=captured;
 const outcomes={},non200HttpStatusCounts={};let processed=0,uncertain=false,sourceUncertain=false,unacknowledgedOutcomes=0,preAdmissionHolds=0,http200Observed=0;
 // Only statuses emitted before any reservation are independently retryable
 // on a later *fresh* wake; an attempted paid operation remains NO_REPLAY.
 const knownPreAdmissionHold=new Set(["SOURCE_ADAPTER_UNAVAILABLE_NO_REPLAY","ORIGINAL_BINDING_UNAVAILABLE_NO_REPLAY"]);
 // A runOriginalOnce callback may already have attempted a paid operation.
 // Never trust its status text alone as proof that no reservation happened.
 const inProcessPreAdmissionCheck=typeof port.runOriginalOnce!=="function";
 for(let i=0;i<rows.length&&!signal.aborted&&!uncertain;i+=parallelism){
  const group=rows.slice(i,i+parallelism);
  const done=await Promise.all(group.map(async row=>{
   if(signal.aborted)return null;
   let result;
   if(typeof port.runOriginalOnce==="function"){
    try{result=await port.runOriginalOnce(row)}catch{return {status:"SOURCE_EXECUTION_UNKNOWN_NO_REPLAY"}}
   }else{
    // Adapter construction is read-only. A failed factory is not an unknown
    // paid reservation; only an exception during the actual one-use SOURCE
    // operation can have uncertain custody. Both stop later paid groups.
    let opportunityPort;
    try{if(typeof port.forOpportunity!=="function")return {status:"SOURCE_ADAPTER_UNAVAILABLE_NO_REPLAY"};opportunityPort=await port.forOpportunity(row)}catch{return {status:"SOURCE_ADAPTER_UNAVAILABLE_NO_REPLAY"}}
    try{result=await collectOriginalOnce(row.opportunityId,opportunityPort)}catch{return {status:"RESERVATION_UNKNOWN_NO_REPLAY"}}
   }
   // Only a request skipped before execution may return null. A malformed
   // attempted result has unknown custody, not an empty or successful scan.
   // Snapshot once before other group members finish. A malformed getter
   // cannot reject Promise.all and erase an independently completed peer.
   result=snapshotWorkerReceipt(result);
   if(!validWorkerStatus(result.status)||result.status==="LANE_RESULT_INVALID_NO_REPLAY")
    return {status:"SOURCE_EXECUTION_UNKNOWN_NO_REPLAY"};
   // Only the already independent original readback may assert custody.
   // A callback's status string alone is not a committed original; halt
   // subsequent paid groups, but retain verified peer results.
   if(result.status.startsWith("ORIGINAL_BOUND")&&result.originalVerified!==true)
    return {status:"SOURCE_ORIGINAL_UNVERIFIED_NO_REPLAY"};
   // A text-only 'waiting for pacing' assertion is not proof that the
   // existing V0080 one-use prearm was durably verified. Only an exact
   // independent prearm readback can establish that state, and there can
   // be no paid GET / provider response in an all-prearm outcome. Without
   // this check, a malformed adapter could monopolize subsequent signed
   // SOURCE pages while the operator falsely observes prearm progress.
   if(result.status==="SOURCE_PREARMED_WAITING_FOR_PACING"&&
    (result.prearmVerified!==true||result.providerCalls!==0||
     result.originalVerified===true||result.providerResponseObserved===true||
     result.outcomeAcknowledged===true||result.httpStatus!==undefined))
    return {status:"SOURCE_PREARM_UNVERIFIED_NO_REPLAY"};
   // A named provider disposition must match an actual HTTP observation;
   // otherwise the callback could advertise known missingness while losing
   // the original attempt receipt. Preserve valid already-started peers.
   const namedProviderOutcome=["PROVIDER_NO_CONTENT","PROVIDER_RATE_LIMIT","PROVIDER_AUTH_REJECTION","PROVIDER_SERVER_ERROR"].includes(result.status);
   const observedHttp=result.providerResponseObserved===true;
   const validHttp=Number.isInteger(result.httpStatus)&&result.httpStatus>=100&&result.httpStatus<=599;
   if((namedProviderOutcome&&(!observedHttp||!validHttp||
      classifySource({reserved:true,httpStatus:result.httpStatus})!==result.status))||
      (observedHttp&&!validHttp)||(result.httpStatus!==undefined&&!observedHttp))
    return {status:"SOURCE_HTTP_EVIDENCE_UNVERIFIED_NO_REPLAY"};
   return result;
  }));
  for(const result of done){
   if(!result)continue;
   processed++;const key=result.status;
   // Observed HTTP 200 is neither a verified original nor a PRE; unknown
   // custody still holds this one-use lane and all later paid groups.
   if(result.providerResponseObserved===true&&result.httpStatus===200)http200Observed++;
   if(result.providerResponseObserved===true&&Number.isInteger(result.httpStatus)&&result.httpStatus>=100&&result.httpStatus<=599&&result.httpStatus!==200){
    non200HttpStatusCounts[result.httpStatus]=(non200HttpStatusCounts[result.httpStatus]??0)+1;
    if(result.outcomeAcknowledged!==true){
     // Observed provider reply without acknowledged durable disposition
     // is uncertain custody regardless of the returned benign status.
     // Already-started peers finish; later paid groups do not start.
     unacknowledgedOutcomes++;uncertain=true;sourceUncertain=true;
    }
   }
   if(typeof key!=="string")uncertain=true;
   else{outcomes[key]=(outcomes[key]??0)+1;if(inProcessPreAdmissionCheck&&knownPreAdmissionHold.has(key))preAdmissionHolds++;else if(key==="RESERVATION_UNKNOWN_NO_REPLAY")uncertain=true;else if(key!=="HOLD_NO_REPLAY"&&key.includes("NO_REPLAY")){uncertain=true;sourceUncertain=true;}}
  }
 }
 const pacingDeferred=outcomes.SOURCE_PREARMED_WAITING_FOR_PACING??0;
 // Prearm (no physical GET yet) is progress in the durable admission
 // protocol, but cannot be reported as a completed source acquisition.
 const onlyPacingDeferred=rows.length>0&&processed===rows.length&&
  pacingDeferred===processed;
 return {status:uncertain?(sourceUncertain?"PAID_LANE_SOURCE_UNCERTAIN_NO_REPLAY":"PAID_LANE_RESERVATION_UNKNOWN_NO_REPLAY"):signal.aborted&&processed>0&&processed<rows.length?"COLLECTION_TICK_PARTIAL_RECONCILIATION_REQUIRED":signal.aborted?"COLLECTION_STOPPED":preAdmissionHolds?"COLLECTION_TICK_PARTIAL_ADMISSION_HOLD":onlyPacingDeferred?"SOURCE_WAITING_FOR_PACING":rows.length?"COLLECTION_TICK_COMPLETE":"NO_DUE_WORK",selected:rows.length,processed,outcomes,non200HttpStatusCounts,http200Observed,unacknowledgedOutcomes,...(pacingDeferred?{pacingDeferred}:{}),...(preAdmissionHolds?{executionAdmissionHold:true}:{})};
}
export function runCollectionWorker({port,intervalMs,limit,parallelism,signal,report}){
 return runLaneLoop({tick:()=>collectionTick(port,{limit,parallelism,signal}),intervalMs,signal,report,wait:(ms,signal)=>sleep(ms,undefined,{signal})});
}

// One deadline-ordered scientific scan shared by PRE and POST. No new
// scheduler or scientific authority. Defer failed peers to avoid starvation;
// known committed records recover via the same authoritative readback.
const validText=x=>typeof x==="string"&&x.length>0;
const preKey=x=>JSON.stringify([x.studyId,x.opportunityId,x.memberKey]);
const postKey=x=>JSON.stringify([x.studyId,x.opportunityId,x.packetId]);
const preRef=x=>x&&["studyId","opportunityId","memberKey"].every(k=>validText(x[k]))&&(x.packetId===null||validText(x.packetId));
const postRef=x=>x&&["studyId","opportunityId"].every(k=>validText(x[k]))&&typeof x.packetId==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x.packetId);
export function newPreScan(){return {deferred:new Map(),unknownWrites:new Set(),pendingPre:new Map()}}
const scientificSpecs={
 PRE:{key:preKey,valid:preRef,skip:x=>({opportunityId:x.opportunityId,memberKey:x.memberKey}),read:(port,limit,skip)=>port.readDueReviewedPre(limit,skip),
 run:async(ref,port,scan,key)=>{
  const known=scan.pendingPre.get(key);
  if(known&&ref.packetId!==null&&known!==ref.packetId)return {status:"PRE_READBACK_IDENTITY_CONFLICT_NO_REPLAY",verified:false};
  if(known||ref.packetId!==null)return reconcileReviewedPreOnce(ref,port,known??ref.packetId);
  if(scan.unknownWrites.has(key))return {status:"PRE_COMMIT_UNKNOWN_NO_REPLAY",verified:false};
  return preserveReviewedPreOnce(ref,port);
 }},
 POST:{key:postKey,valid:postRef,skip:x=>({opportunityId:x.opportunityId,packetId:x.packetId}),read:(port,limit,skip)=>port.readDueReviewedPost(limit,skip),
 // An uncertain or unverified write is read-only on subsequent scans.
 // Restart still requires the protected durable selector to supply state.
 run:(ref,port,scan,key)=>scan.unknownWrites.has(key)?reconcileConditionalPostOnce(ref,port):settleConditionalPostOnce(ref,port)}
};
async function scientificTick(kind,port,{limit,parallelism,signal},scan){
 const spec=scientificSpecs[kind];
 if(!positive(limit)||!positive(parallelism)||parallelism>limit||!signal||typeof signal.aborted!=="boolean")throw Error("INVALID_"+kind+"_WORKER_CONFIG");
 const empty=status=>({status,selected:0,processed:0,verified:0,outcomes:{}});
 if(signal.aborted)return empty(kind+"_STOPPED");
 let rows;
 try{rows=await spec.read(port,limit,[...scan.deferred.values()])}catch{return empty(kind+(signal.aborted?"_STOPPED":"_SELECTION_UNAVAILABLE"))}
 if(signal.aborted)return empty(kind+"_STOPPED");
 let captured;try{captured=snapshotScientificDueRows(rows,limit,spec)}catch{captured=null}
 if(!captured)return empty(kind+"_SELECTION_INVALID");
 rows=captured;
 if(!rows.length){
  // A fairness-excluded or uncertain peer is not a genuinely empty population.
  // Release only the temporary exclusion, not the exact no-replay fence.
  const deferred=scan.deferred.size;
  const pendingExactReadback=new Set([...scan.unknownWrites,...scan.pendingPre.keys()]).size;
  scan.deferred.clear();
  return deferred||pendingExactReadback
   ? {...empty(kind+"_DEFERRED_RECONCILIATION"),deferred,pendingExactReadback}
   : empty("NO_DUE_WORK");
 }
 const outcomes={};let processed=0,verified=0;
 // C+D/S008/S019/S024: original PRE due selection is deadline ordered.
 // Do NOT skip earlier same-source members merely to fill a later source
 // lane: that can invert actual signed cutoff priority. Process only the
 // next bounded page in original order, and serialize overlapping members
 // that share one authenticated SOURCE opportunity within that group.
 // Other already-selected source originals can execute in parallel.
 const pending=[...rows];
 while(pending.length&&!signal.aborted){
  const group=pending.splice(0,parallelism);
  const originalTails=new Map();
  const results=await Promise.all(group.map(async ref=>{
   const execute=async()=>{
    if(signal.aborted)return null;
    try{
     const result=snapshotWorkerReceipt(await spec.run(ref,port,scan,spec.key(ref)));
     if(validWorkerStatus(result.status)&&result.status!=="LANE_RESULT_INVALID_NO_REPLAY")return result;
    }catch{/* An attempted operation without a valid ACK remains unknown. */}
    return {status:kind+"_COMMIT_UNKNOWN_NO_REPLAY",verified:false};
   };
   if(kind!=="PRE")return execute();
   const previous=originalTails.get(ref.opportunityId);
   let release;
   const gate=new Promise(resolve=>{release=resolve});
   originalTails.set(ref.opportunityId,gate);
   try{
    if(previous)await previous;
    return await execute();
   }finally{release();}
  }));
  for(let j=0;j<results.length;j++){
   const x=results[j],ref=group[j];if(!x)continue;
   const key=spec.key(ref);processed++;outcomes[x.status]=(outcomes[x.status]??0)+1;
   // Why a readback stayed unverified: a fixed code only, never error text. Not counted as a result.
   if(typeof x.reason==="string"&&/^[A-Z_]{1,40}$/.test(x.reason)){const r="PRE_REASON_"+x.reason;outcomes[r]=(outcomes[r]??0)+1}
   if(x.verified===true){verified++;scan.deferred.delete(key);scan.unknownWrites.delete(key);scan.pendingPre.delete(key)}
   else{
    scan.deferred.set(key,spec.skip(ref));
    if(typeof x.status==="string"&&x.status.includes("NO_REPLAY"))scan.unknownWrites.add(key);
    if(kind==="PRE"&&x.status==="PRE_READBACK_UNVERIFIED_NO_REPLAY"&&typeof x.packetId==="string")scan.pendingPre.set(key,x.packetId);
   }
  }
 }
 // A verified peer never certifies an unverified sibling or a full wake.
 // Keep successful custody usable while the unresolved peer remains local.
 // Cancellation after work has begun cannot turn a partially admitted
 // scientific batch into an ordinary unstarted STOPPED receipt. Keep
 // independently verified PRE/POST peers and expose unfinished selection.
 // Pre-mutation cancellation remains an intentional no-replay-safe stop.
 const incomplete=processed!==verified||signal.aborted&&processed<rows.length;
 return {status:signal.aborted&&processed===0?kind+"_STOPPED":
  incomplete?kind+"_TICK_PARTIAL_RECONCILIATION_REQUIRED":kind+"_TICK_COMPLETE",
  selected:rows.length,processed,verified,outcomes};
}
export function preservationTick(port,cfg,scan=newPreScan()){return scientificTick("PRE",port,cfg,scan)}
export function settlementTick(port,cfg,scan=newPreScan()){return scientificTick("POST",port,cfg,scan)}
function runScientificWorker(kind,{port,intervalMs,limit,parallelism,signal,report}){
 const scan=newPreScan();
 return runLaneLoop({tick:()=>scientificTick(kind,port,{limit,parallelism,signal},scan),intervalMs,signal,report,wait:(ms,signal)=>sleep(ms,undefined,{signal})});
}
export function runPreWorker(config){return runScientificWorker("PRE",config)}
export function runPostWorker(config){return runScientificWorker("POST",config)}


// One supervisor for independently configured and already bound lanes.
// No new scheduler, no shared admission, and no automatic restart of an
// uncertain lane. The protected deployment caller supplies the actual
// authenticated adapters, timing/pacing configuration and shutdown signal.
export async function runCollectorLanes({lanes,signal,report=()=>{},wait=(ms,signal)=>sleep(ms,undefined,{signal})}){
 if(!lanes||typeof lanes!=="object"||Array.isArray(lanes)||!signal||typeof signal.aborted!=="boolean"||typeof report!=="function"||typeof wait!=="function")throw Error("INVALID_COLLECTOR_CONFIG");
 // Resolve the whole admitted run plan synchronously, before the first
 // microtask can start a paid SOURCE, PRE, POST or deletion callback. The
 // one-wake supervisor already pins its actors; the continuous supervisor
 // must enforce the same immutable execution boundary. Getters, symbols,
 // inherited/hidden lanes and post-admission retargeting are not authority.
 const allowed=new Set(["SOURCE","PREPARE","PRE","PRE_REVIEW","PRE_ATTEST","POST_ACQUIRE","POST_RECOVER","POST_REVIEW","POST_SETTLE","PRIMARY_RETENTION","PRIVATE_RETENTION","RESEARCH_RETENTION","WEATHER","ADS_B"]);
 let names,admitted;
 try{
  if(![Object.prototype,null].includes(Object.getPrototypeOf(lanes)))throw Error("PLAN");
  names=Reflect.ownKeys(lanes);
  if(!names.length||names.some(n=>typeof n!=="string"||!allowed.has(n)))throw Error("LANES");
  admitted=Object.create(null);
  // The one-wake owner already forbids aliasing one irreversible tick as
  // two lanes. Apply the same invariant in this continuous supervisor
  // before any actor is opened or microtask starts.
  const tickIdentities=new Set();
  for(const name of names){
   const lane=Object.getOwnPropertyDescriptor(lanes,name);
   if(!lane?.enumerable||!Object.hasOwn(lane,"value"))throw Error("LANE");
   const config=lane.value;
   if(!config||typeof config!=="object"||Array.isArray(config)||
      ![Object.prototype,null].includes(Object.getPrototypeOf(config)))throw Error("CONFIG");
   const tick=Object.getOwnPropertyDescriptor(config,"tick");
   const cadence=Object.getOwnPropertyDescriptor(config,"intervalMs");
   if(!tick?.enumerable||!Object.hasOwn(tick,"value")||typeof tick.value!=="function"||
      !cadence?.enumerable||!Object.hasOwn(cadence,"value")||
      !positive(cadence.value)||cadence.value>2147483647)throw Error("ENTRY");
   if(tickIdentities.has(tick.value))throw Error("DUPLICATE_TICK");
   tickIdentities.add(tick.value);
   admitted[name]=Object.freeze({tick:tick.value,intervalMs:cadence.value});
  }
 }catch{throw Error("INVALID_COLLECTOR_LANES")}
 // Private expiry cannot race primary cleanup or start on a stale
 // primary census. The one-wake owner uses the same exact predicate.
 // Other lanes retain independent progress and their original cadence.
 let latestPrimary=null,primaryInFlight=false,privateInFlight=false;
 // A private cleanup can depend on a currently executing primary readback.
 // Await that SAME in-flight bounded census rather than polling at a matching
 // cadence and perpetually missing the verified window. No extra primary
 // tick/DB query, queue or scheduler is created by this in-process fence.
 let primarySettled=Promise.resolve();
 const hasPrimary=names.includes("PRIMARY_RETENTION");
 // The continuous supervisor shares the bounded one's signed POST
 // producer-to-conditional receiver order. When a reviewer tick is already
 // publishing, its own verified readback must finish before a co-selected
 // settlement scan starts. This is NOT a reviewer-success prerequisite:
 // older independently signed approvals can still settle if a current
 // review failed. Never block SOURCE, PRE, POST recovery or retention.
 let postReviewSettled=Promise.resolve(),postReviewInFlight=false;
 const hasPostReview=names.includes("POST_REVIEW");
 const completed=await Promise.allSettled(names.map(name=>Promise.resolve().then(()=>{
  const cfg=admitted[name];
  let tick=cfg.tick;
  if(name==="POST_REVIEW"&&typeof tick==="function"){
   const original=tick;
   tick=async()=>{
    let markSettled;
    postReviewSettled=new Promise(resolve=>{markSettled=resolve});
    postReviewInFlight=true;
    try{return await original()}
    finally{postReviewInFlight=false;markSettled()}
   };
  }else if(name==="POST_SETTLE"&&typeof tick==="function"&&hasPostReview){
   const original=tick;
   tick=async()=>{
    // A selector listed before the reviewer in the immutable plan must
    // still give that review its initial microtask to start.
    if(!postReviewInFlight)await Promise.resolve();
    // Capture one concrete in-flight review, not the next cadence or an
    // unbounded request for a successful review. The worker's own signed
    // archive/marker still decides actual settlement admissibility.
    const pending=postReviewInFlight?postReviewSettled:null;
    if(pending)await pending;
    if(signal.aborted)return {status:"POST_STOPPED"};
    return original();
   };
  }
  if(name==="PRIMARY_RETENTION"&&typeof tick==="function"){
   const original=tick;
   tick=async()=>{
    latestPrimary=null;
    // The private transaction already admitted by a clean primary receipt
    // must finish before a new primary deletion transaction begins.
    if(privateInFlight)return {status:"RETENTION_HOLD",removed:0};
    let markPrimarySettled;
    primarySettled=new Promise(resolve=>{markPrimarySettled=resolve});
    primaryInFlight=true;
    try{
     const result=await original(),view=snapshotWorkerReceipt(result);
     // A fabricated/partial NO_DUE_WORK census cannot authorize private
     // deletion or leave the primary-only worker reporting a clean idle run.
     // Hold this lane; never repeat a possibly completed deletion sweep.
     let allowed=false;
     allowed=view.status!=="LANE_RESULT_INVALID_NO_REPLAY"&&
      privateRetentionAfterVerifiedPrimary(result)===true;
     if(view.status==="NO_DUE_WORK"&&!allowed){
      latestPrimary=null;
      return {...view,status:"PRIMARY_RETENTION_CENSUS_UNVERIFIED_NO_REPLAY"};
     }
     latestPrimary=allowed;
     return view;
    }finally{
     primaryInFlight=false;
     markPrimarySettled();
    }
   };
  }else if(name==="PRIVATE_RETENTION"&&typeof tick==="function"){
   const original=tick;
   tick=async()=>{
    // If PRIVATE was configured first, give the already-admitted PRIMARY
    // microtask one turn to enter its own transaction; never start a
    // private deletion merely from configured lane order.
    if(hasPrimary&&!primaryInFlight&&latestPrimary!==true)
     await Promise.resolve();
    if(primaryInFlight)await primarySettled;
    if(signal.aborted)return {status:"PRIVATE_EXPIRY_STOPPED",removed:0};
    if(privateInFlight||latestPrimary!==true)
     return {status:"PRIVATE_EXPIRY_SKIPPED_PRIMARY_HOLD",removed:0};
    // Consume one current primary verification per bounded private cleanup;
    // another deletion tick needs its own fresh primary census.
    latestPrimary=null;privateInFlight=true;
    try{return await original()}
    finally{privateInFlight=false}
   };
  }
  return runLaneLoop({tick,intervalMs:cfg.intervalMs,signal,wait,report:result=>report(name,result)});
 })));
 return Object.fromEntries(names.map((name,i)=>[name,completed[i].status==="fulfilled"?completed[i].value:{status:"LANE_FAILED_RECONCILIATION_REQUIRED"}]));
}
