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
   ![r.commitP95Ms,r.commitP99Ms,r.minimumCutoffMarginMs].every(number)||
   r.commitP99Ms<r.commitP95Ms)throw Error("UV022_COMMIT_REPORT_ROW");
  if(seen.has(r.lanes))throw Error("UV022_COMMIT_REPORT_DUPLICATE");
  seen.add(r.lanes);
  return "| "+[r.lanes,r.samples,r.commitP95Ms,r.commitP99Ms,r.minimumCutoffMarginMs].join(" | ")+" |";
 });
 return ["### Signed-roster committed claims", "",
  "Disposable PG16, 500 initial ready tasks, five waves per lane count. Timings include transaction COMMIT. Stage14 writer commits and production capacity remain unmeasured.", "",
  "| Lanes | Samples | Commit p95 ms | Commit p99 ms | Min cutoff margin ms |",
  "|---:|---:|---:|---:|---:|",...rows,""].join("\n");
}
