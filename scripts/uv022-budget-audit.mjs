// Free provider quota check: one GET /subscriptions/balance (no API units), then
// compare what is left with the scheduled FIDS requests still to be paid before
// the quota renews. Amounts come from the committed day plans and each cycle's
// budget-audit.json. Exit 3 when the quota does not cover them, so GitHub
// reports the failed run to the owner.
import {existsSync,readdirSync,readFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";

export function scheduledRequests(root){
 const base=join(root,"config/phase6b"),requests=[];let floor=0;
 for(const name of readdirSync(base).filter(n=>/^cycle-\d{2}$/.test(n)).sort()){
  const dir=join(base,name),settings=join(dir,"budget-audit.json");
  if(!existsSync(settings))continue;
  const s=JSON.parse(readFileSync(settings,"utf8"));
  if(s.schema!=="travnr.uv022.budget-audit.v1"||!Number.isSafeInteger(s.protectedFloorUnits)||s.protectedFloorUnits<0)
   throw Error("UV022_BUDGET_AUDIT_SETTINGS");
  floor=Math.max(floor,s.protectedFloorUnits);
  for(const file of readdirSync(dir).filter(n=>/^phase6-source-day-\d{2}\.json$/.test(n)))
   for(const t of JSON.parse(readFileSync(join(dir,file),"utf8")).templates){
    const at=Date.parse(t.scheduledRequestUtc),units=t.apiUnitsPerAttempt*t.maxAttempts;
    if(!Number.isFinite(at)||!Number.isSafeInteger(units)||units<=0)throw Error("UV022_BUDGET_AUDIT_DAY_PLAN");
    requests.push({at,units});
   }
 }
 return {requests,floor};
}

export function assessQuota({requests,floor},quota,now){
 const renewal=Date.parse(quota.apiUnitsResetAtUtc);
 if(!Number.isFinite(renewal)||!Number.isSafeInteger(quota.apiUnitsRemaining))throw Error("UV022_BUDGET_AUDIT_QUOTA");
 const due=requests.filter(r=>r.at>now&&r.at<renewal);
 const scheduled=due.reduce((n,r)=>n+r.units,0),required=scheduled+floor;
 return Object.freeze({status:quota.apiUnitsRemaining>=required?"QUOTA_COVERS_SCHEDULE":"QUOTA_SHORT",
  apiUnitsLimit:quota.apiUnitsLimit,apiUnitsRemaining:quota.apiUnitsRemaining,
  apiUnitsUsed:quota.apiUnitsLimit-quota.apiUnitsRemaining,quotaRenewsAtUtc:quota.apiUnitsResetAtUtc,
  scheduledRequestsBeforeRenewal:due.length,scheduledUnitsBeforeRenewal:scheduled,protectedFloorUnits:floor,
  marginUnits:quota.apiUnitsRemaining-required,paidRequests:0});
}

export async function runBudgetAudit({root,read,now=Date.now()}){
 const plan=scheduledRequests(root);
 const {quota,balance}=await read();
 return Object.freeze({...assessQuota(plan,quota,now),alertCreditsRemaining:balance.creditsRemaining});
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  const {getBalanceEvidenceStrictWithRetry}=await import("../server/lib/disruption/aerodataboxLimiter_v3.ts");
  const report=await runBudgetAudit({root:resolve(new URL("..",import.meta.url).pathname),read:()=>getBalanceEvidenceStrictWithRetry()});
  console.log(JSON.stringify(report));
  if(report.status!=="QUOTA_COVERS_SCHEDULE")process.exitCode=3;
 }catch(e){
  // Provider and transport messages may carry request metadata: print a class only.
  const m=e?.message??"";
  console.error(/^(UV022_BUDGET_AUDIT_[A-Z_]+|BALANCE_UNAVAILABLE: [A-Za-z0-9 /_-]+)$/.test(m)?m:"UV022_BUDGET_AUDIT_HOLD");
  process.exitCode=2;
 }
}
