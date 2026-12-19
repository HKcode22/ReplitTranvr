// A bounded, value-only rendering of the disposable probe for CI reviewers.
const selections=new Set(["V0087_UNSCOPED","V0092_SIGNED_ROSTER"]);
const densities=new Set([50,100,250,500]),lanes=new Set([1,2,4,8,16]);
const number=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0;
export function formatQueueDensitySummary(results){
 if(!Array.isArray(results)||results.length!==40)throw Error("UV022_QUEUE_REPORT_SCOPE");
 const seen=new Set();
 const rows=results.map(r=>{
  if(!r||!selections.has(r.selection)||!densities.has(r.density)||!lanes.has(r.lanes)||
   r.waves!==5||r.samples!==r.lanes*5||
   ![r.claimTransactionP95Ms,r.claimTransactionP99Ms,r.minimumCutoffMarginMs,
    r.waitingLocksObservedAfterClaim].every(number))throw Error("UV022_QUEUE_REPORT_ROW");
  const key=[r.selection,r.density,r.lanes].join("|");
  if(seen.has(key))throw Error("UV022_QUEUE_REPORT_DUPLICATE");
  seen.add(key);
  return "| "+[r.selection,r.density,r.lanes,r.samples,r.claimTransactionP95Ms,
   r.claimTransactionP99Ms,r.minimumCutoffMarginMs,r.waitingLocksObservedAfterClaim].join(" | ")+" |";
 });
 return ["### UV022 disposable Stage14 queue probe","",
  "Synthetic PG16 claim transactions, five rollback-only waves per cell. These timings exclude Stage14 writer commits and do not establish production capacity.","",
  "| Selector | Ready tasks | Lanes | Samples | p95 ms | p99 ms | Min cutoff margin ms | Ungranted locks after claim |",
  "|---|---:|---:|---:|---:|---:|---:|---:|",...rows,""].join("\n");
}
export function formatCommittedClaimSummary(results){
 if(!Array.isArray(results)||results.length!==lanes.size)throw Error("UV022_COMMIT_REPORT_SCOPE");
 const seen=new Set();
 const rows=results.map(r=>{
  if(!r||!lanes.has(r.lanes)||r.waves!==5||r.samples!==5*r.lanes||
   ![r.commitP95Ms,r.commitP99Ms,r.minimumCutoffMarginMs,r.independentReadbackP95Ms,
    r.independentReadbackP99Ms,r.minimumReadbackCutoffMarginMs].every(number)||
   r.commitP99Ms<r.commitP95Ms||r.independentReadbackP99Ms<r.independentReadbackP95Ms||
   r.minimumReadbackCutoffMarginMs<=0)throw Error("UV022_COMMIT_REPORT_ROW");
  if(seen.has(r.lanes))throw Error("UV022_COMMIT_REPORT_DUPLICATE");
  seen.add(r.lanes);
  return "| "+[r.lanes,r.samples,r.commitP95Ms,r.commitP99Ms,r.minimumCutoffMarginMs,
   r.independentReadbackP95Ms,r.independentReadbackP99Ms,r.minimumReadbackCutoffMarginMs].join(" | ")+" |";
 });
 return ["### Signed-roster committed claims", "",
  "Disposable PG16, 500 initial ready tasks, five waves per lane count. Claim timings include COMMIT. Independent readback uses a separate two-connection fixture pool and includes pool wait. These timings exclude Stage14 writer commits and do not establish production capacity.", "",
  "| Lanes | Samples | Commit p95 ms | Commit p99 ms | Min cutoff margin ms | Readback p95 ms | Readback p99 ms | Min readback cutoff margin ms |",
  "|---:|---:|---:|---:|---:|---:|---:|---:|",...rows,""].join("\n");
}

// One native Stage14 write/commit and independent readback. This is a
// single fixture observation, never a density or production capacity claim.
export function formatCommittedPreTiming(r){
 const keys=["writeFunctionMs","commitMs","independentReadbackMs",
  "readbackCutoffMarginMs","readbackExpiryMarginMs"];
 if(!r||!keys.every(k=>number(r[k]))||
  r.readbackCutoffMarginMs<=0||r.readbackExpiryMarginMs<=0)
  throw Error("UV022_PRE_TIMING_REPORT_ROW");
 return ["### Native Stage14 committed PRE timing","",
  "One synthetic source-backed fixture on disposable PostgreSQL 16. Includes the native writer, COMMIT and fresh read-only connection readback separately. This is not a concurrent writer-density benchmark or production capacity approval.","",
  "| Writer ms | COMMIT ms | Readback ms | Cutoff margin ms | Expiry margin ms |",
  "|---:|---:|---:|---:|---:|",
  "| "+keys.map(k=>r[k]).join(" | ")+" |",""].join("\n");
}

// The existing native Stage14 fixture runs one wave at each lane count.
// A held transaction has no verified readback or cutoff margin.
export function formatNativeStage14Lanes(results){
 if(!Array.isArray(results)||results.length!==lanes.size)throw Error("UV022_NATIVE_LANES_SCOPE");
 const seen=new Set();
 const rows=results.map(r=>{
  if(!r||!lanes.has(r.lanes)||r.attempted!==r.lanes||
   ![r.verified,r.serializationAborts,r.identityLockAborts].every(x=>Number.isSafeInteger(x)&&x>=0)||
   r.verified+r.serializationAborts+r.identityLockAborts!==r.attempted||!number(r.elapsedMs))
   throw Error("UV022_NATIVE_LANES_ROW");
  const timing=[r.commitReadbackP95Ms,r.commitReadbackP99Ms,r.minimumCutoffMarginMs];
  if(r.verified===0?timing.some(x=>x!==null):
   !timing.every(number)||r.commitReadbackP99Ms<r.commitReadbackP95Ms||r.minimumCutoffMarginMs<=0)
   throw Error("UV022_NATIVE_LANES_ROW");
  if(seen.has(r.lanes))throw Error("UV022_NATIVE_LANES_DUPLICATE");
  seen.add(r.lanes);
  return "| "+[r.lanes,r.attempted,r.verified,r.serializationAborts,r.identityLockAborts,
   r.elapsedMs,...timing.map(x=>x===null?"—":x)].join(" | ")+" |";
 });
 return ["### Native Stage14 overlapping writer lanes","",
  "Disposable PG16 with synthetic originals. Held writes are never counted as verified. These single-wave fixture timings do not establish production capacity.",
  "","| Lanes | Attempted | Verified | Serialization aborts | Identity lock aborts | Elapsed ms | Writer and readback p95 ms | Writer and readback p99 ms | Min cutoff margin ms |",
  "|---:|---:|---:|---:|---:|---:|---:|---:|---:|",...rows,""].join("\n");
}
