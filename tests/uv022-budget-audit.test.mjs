import {test} from "node:test";
import assert from "node:assert/strict";
import {assessQuota,runBudgetAudit,scheduledRequests} from "../scripts/uv022-budget-audit.mjs";
const root=new URL("..",import.meta.url).pathname;
const quota=(remaining,reset="2027-01-05T00:00:00.000Z")=>({apiUnitsLimit:60000,apiUnitsRemaining:remaining,apiUnitsResetAtUtc:reset});

test("the committed Cycle 2 day plans give the scheduled units",()=>{
 const plan=scheduledRequests(root);
 assert.equal(plan.floor,1000);
 assert.ok(plan.requests.length>1000);
});
test("only requests still ahead and before the quota renews are counted",()=>{
 const at=s=>Date.parse(s),plan={floor:10,requests:[{at:at("2027-01-01T00:00Z"),units:2},{at:at("2027-01-03T00:00Z"),units:2},{at:at("2027-01-06T00:00Z"),units:2}]};
 const r=assessQuota(plan,quota(12),at("2027-01-02T00:00Z"));
 assert.deepEqual([r.status,r.scheduledRequestsBeforeRenewal,r.scheduledUnitsBeforeRenewal,r.marginUnits],["QUOTA_COVERS_SCHEDULE",1,2,0]);
 assert.equal(assessQuota(plan,quota(11),at("2027-01-02T00:00Z")).status,"QUOTA_SHORT");
 assert.throws(()=>assessQuota(plan,quota(12,"never"),0),/BUDGET_AUDIT_QUOTA/);
});
test("the audit reports the provider's figures and sends no paid request",async()=>{
 const r=await runBudgetAudit({root,now:Date.parse("2026-12-27T00:00Z"),
  read:async()=>({quota:quota(59000),balance:{creditsRemaining:1830}})});
 assert.equal(r.paidRequests,0);assert.equal(r.apiUnitsUsed,1000);assert.equal(r.alertCreditsRemaining,1830);
});
