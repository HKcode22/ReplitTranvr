// UV022 clean-room offline domain policy. No provider, database, signing, or activation authority.
import {createHash} from "node:crypto";
const horizons=Object.freeze(["T-24h","T-6h","T-90m"]);
const sha=/^[a-f0-9]{64}$/;
const exact=(x,keys)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join("|")===keys.slice().sort().join("|");
const verifiedProfiles=new WeakSet();
// The expected hash must come from independently authenticated prospective
// study configuration, never from the same untrusted input as the bytes.
// This verifies immutable policy binding, not a new independent approval.
export function loadTimingPolicy(bytes,expectedSha256){
 if(!Buffer.isBuffer(bytes)||!sha.test(expectedSha256??"")||createHash("sha256").update(bytes).digest("hex")!==expectedSha256)throw Error("TIMING_POLICY_PIN_MISMATCH");
 const p=JSON.parse(bytes.toString("utf8"));
 if(!exact(p,["manifestSha256","effectiveMs","validUntilMs","reviewLeadSecondsByHorizon"])||!sha.test(p.manifestSha256??"")||
    !exact(p.reviewLeadSecondsByHorizon,horizons)||!horizons.every(h=>Number.isSafeInteger(p.reviewLeadSecondsByHorizon[h])&&p.reviewLeadSecondsByHorizon[h]>=0&&Number.isSafeInteger(p.reviewLeadSecondsByHorizon[h]*1000))||
    clock(p.effectiveMs)>=clock(p.validUntilMs))throw Error("INVALID_TIMING_POLICY");
 const profile=Object.freeze({...p,reviewLeadSecondsByHorizon:Object.freeze({...p.reviewLeadSecondsByHorizon}),sha256:expectedSha256});
 verifiedProfiles.add(profile);return profile;
}
function timingLeadMs(x,p,now){
 if(!verifiedProfiles.has(p)||x.timingPolicySha256!==p.sha256||x.manifestSha256!==p.manifestSha256)return null;
 const planned=clock(x.plannedRequestMs);
 if(planned<p.effectiveMs||planned>=p.validUntilMs||planned>now||now>=p.validUntilMs)return null;
 return p.reviewLeadSecondsByHorizon[x.horizon]*1000;
}
function clock(x){if(!Number.isSafeInteger(x)||x<0)throw Error("INVALID_CLOCK");return x}

export function assessPre(x,profile){
 const now=clock(x.nowMs),cutoff=clock(x.cutoffMs),available=clock(x.sourceAvailableMs),expiry=clock(x.sourceExpiryMs);
 if(!["T-24h","T-6h","T-90m"].includes(x.horizon))throw Error("INVALID_HORIZON");
 if(x.identityVerified!==true||x.rightsReviewed!==true||x.prospectiveScopeVerified!==true)return "HOLD_EVIDENCE_OR_SCOPE";
 if(available>now||available>cutoff)return "SOURCE_NOT_AS_OF";
 if(now>=expiry||cutoff>=expiry)return "SOURCE_EXPIRY";
 if(now>=cutoff)return "CUTOFF_ELAPSED";
 const leadMs=timingLeadMs(x,profile,now);
 if(leadMs===null)return "HOLD_TIMING_POLICY_SCOPE";
 if(cutoff-now<=leadMs)return "REVIEW_LEAD_MISSED";
 if(x.horizon!=="T-24h"){
  if(x.t24Evidence==="VERIFIED_WITNESS")return "PAIRED_PRE_CANDIDATE";
  if(x.t24Evidence==="VERIFIED_ABSENT"&&x.standaloneScopeReviewed===true)return "STANDALONE_PRE_CANDIDATE";
  return x.t24Evidence==="VERIFIED_ABSENT"?"STANDALONE_SCOPE_MISSING":"T24_EVIDENCE_UNRESOLVED";
 }
 return "T24_PRE_CANDIDATE";
}

export function classifySource(x){
 if(x.reserved!==true)return x.originalBound===true?"CONTRADICTORY_ORIGINAL_EVIDENCE":"NOT_RESERVED";
 if(x.persistenceUncertain===true)return "PERSISTENCE_UNCERTAIN_NO_REPLAY";
 if(x.originalBound===true)return x.httpStatus===200&&x.originalVerified===true?"ORIGINAL_BOUND":"CONTRADICTORY_ORIGINAL_EVIDENCE";
 if(x.httpStatus===204)return "PROVIDER_NO_CONTENT";
 if(x.httpStatus===429)return "PROVIDER_RATE_LIMIT";
 if(x.httpStatus===401||x.httpStatus===403)return "PROVIDER_AUTH_REJECTION";
 if(Number.isInteger(x.httpStatus)&&x.httpStatus>=500&&x.httpStatus<=599)return "PROVIDER_SERVER_ERROR";
 if(x.httpStatus===200)return "ORIGINAL_NOT_BOUND";
 return "UNRESOLVED_ACQUISITION_NO_REPLAY";
}

export function reservationScreen(x){
 const now=clock(x.nowMs),start=clock(x.windowStartMs),end=clock(x.windowEndMs);
 if(start>=end)throw Error("INVALID_WINDOW");
 if(x.stop!==false||x.rightsReviewed!==true||x.scopeVerified!==true)return "HOLD_SCOPE_OR_STOP";
 if(!Number.isSafeInteger(x.hardOverdueCount)||x.hardOverdueCount<0)throw Error("INVALID_RETENTION_COUNT");
 if(x.hardOverdueCount>0)return "HOLD_OVERDUE_RETENTION";
 if(x.reservationState!=="NEVER_RESERVED")return "HOLD_NO_REPLAY";
 if(now<start||now>=end)return "OUTSIDE_ORIGINAL_WINDOW";
 if(!Number.isSafeInteger(x.units)||x.units<=0||!Number.isSafeInteger(x.remainingUnits)||!Number.isSafeInteger(x.protectedFloor)||x.protectedFloor<0||x.remainingUnits-x.units<x.protectedFloor)return "HOLD_BUDGET";
 return "CANDIDATE_ONLY_ATOMIC_RESERVATION_REQUIRED";
}

export function retentionPlan(rows,nowMs,lane,limit=32){
 clock(nowMs);
 if(!["primary","private","research"].includes(lane)||!Number.isSafeInteger(limit)||limit<1||limit>128||!Array.isArray(rows))throw Error("INVALID_RETENTION_SCOPE");
 const seen=new Set(),due=[],blocked=[];
 let hardOverdue=0;
 for(const row of rows){
  if(row.lane!==lane||typeof row.id!=="string"||!row.id||seen.has(row.id))throw Error("INVALID_RETENTION_ROW");
  seen.add(row.id);
  const eligible=clock(row.earliestDeleteMs),deadline=clock(row.hardDeadlineMs);
  if(eligible>deadline)throw Error("INVALID_RETENTION_INTERVAL");
  if(nowMs>=deadline)hardOverdue++;
  if(nowMs<eligible)continue;
  if(row.deletionAuthorized!==true||row.dependencyClosureVerified!==true||row.uncertainMutation===true){blocked.push(row.id);continue}
  due.push(row);
 }
 due.sort((a,b)=>a.hardDeadlineMs-b.hardDeadlineMs||a.id.localeCompare(b.id));
 return {dueCount:due.length,hardOverdue,blockedCount:blocked.length,batchIds:due.slice(0,limit).map(x=>x.id)};
}

export async function retentionTick(port,lane,{maxBatches=4,limit=32}={}){
 if(!Number.isSafeInteger(maxBatches)||maxBatches<1||maxBatches>16)throw Error("INVALID_BATCH_BOUND");
 let removed=0,batches=0;
 for(let i=0;i<maxBatches;i++){
  const snapshot=await port.readFresh(lane);
  const plan=retentionPlan(snapshot.rows,snapshot.nowMs,lane,limit);
  if(!plan.batchIds.length)return {status:plan.blockedCount||plan.hardOverdue?"RETENTION_HOLD":"NO_DUE_WORK",removed,batches,...plan};
  // Adapter must atomically recheck the DB clock, rights, scope and dependencies.
  // Uncertain acknowledgement must stop this lane, never trigger a retry.
  const ack=await port.deleteDueOnce(lane,plan.batchIds);
  if(!ack||ack.status!=="COMMITTED"||typeof ack.receiptId!=="string"||!ack.receiptId)return {status:"UNKNOWN_DELETE_NO_REPLAY",removed,batches};
  const verified=await port.readIndependentReceipt(lane,ack.receiptId);
  if(!verified||verified.status!=="VERIFIED_COMMIT"||!Array.isArray(verified.deletedIds)||verified.deletedIds.length!==plan.batchIds.length||new Set(verified.deletedIds).size!==verified.deletedIds.length||!plan.batchIds.every(id=>verified.deletedIds.includes(id)))return {status:"UNVERIFIED_DELETE_NO_REPLAY",removed,batches};
  removed+=verified.deletedIds.length;batches++;
 }
 const final=await port.readFresh(lane);
 const plan=retentionPlan(final.rows,final.nowMs,lane,limit);
 return {status:plan.dueCount||plan.blockedCount||plan.hardOverdue?"RETENTION_REMAINS":"NO_DUE_WORK",removed,batches,...plan};
}

export async function independentTicks(lanes){
 // No lane receives another lane's result as admission. No shared automatic retry.
 const names=Object.keys(lanes);
 const results=await Promise.allSettled(names.map(name=>Promise.resolve().then(()=>lanes[name]())));
 return Object.fromEntries(names.map((name,i)=>[name,results[i].status==="fulfilled"?results[i]:{status:"rejected",reason:"LANE_FAILED_NO_AUTOMATIC_RETRY"}]));
}
