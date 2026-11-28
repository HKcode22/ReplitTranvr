import test from "node:test";
import assert from "node:assert/strict";
import {auditP6FreeAccount} from "../review-tools/p6_launch_free_account_audit_v39.mjs";

function fixture(options={}){
 let at=Date.parse("2026-11-28T20:23:12.000Z"),reads=0;const routes=[],waits=[];
 const request=async path=>{
  routes.push(path);reads++;
  if(options.failAt===reads)throw Error("private provider text must not escape");
  if(options.slow)at+=30001;
  if(options.backward&&reads===2)at-=10000;
  const final=reads===3;
  const headers=new Headers({"x-ratelimit-api-units-limit":String(final?options.finalLimit??60000:60000),
   "x-ratelimit-api-units-remaining":String(final?options.finalUnits??59286:59286),
   "x-ratelimit-requests-remaining":String(final?239780:239782)});
  if(options.missingHeaders)headers.delete("x-ratelimit-api-units-remaining");
  return {status:options.http??(path==="/subscriptions/webhook"?204:200),headers,
   json:async()=>path==="/subscriptions/webhook"?options.subscriptions??[]:{creditsRemaining:final?options.finalCredits??1830:1830}};
 };
 return {routes,waits,run:()=>auditP6FreeAccount({request,now:()=>at,sleep:async ms=>{waits.push(ms);at+=ms;}})};
}
test("three exact free reads preserve stable quota and distinguish ordinary request-counter consumption",async()=>{
 const f=fixture(),out=await f.run();
 assert.deepEqual(f.routes,["/subscriptions/balance","/subscriptions/webhook","/subscriptions/balance"]);
 assert.deepEqual(f.waits,[2600,2600]);assert.equal(out.providerFreeReads,3);
 assert.equal(out.status,"FREE_ACCOUNT_PREARM_STABLE_ZERO_ACTIVE_SUBSCRIPTIONS_NO_PAID_PROVIDER");
 assert.equal(out.requestsRemaining,239780);assert.equal(out.before.requestsRemaining,239782);
 assert.deepEqual(out.delta,{apiUnits:0,requests:-2,alertCredits:0});assert.deepEqual(out.holdReasons,[]);
 assert.equal(out.balancesStable,true);assert.equal(out.phase6PaidGo,false);assert.equal(out.providerPaidGets,0);
 assert.equal(out.attribution,"NOT_ESTABLISHED_BY_THREE_FREE_READS");
});
for(const [label,options,reason,delta] of [
 ["API decrease",{finalUnits:59284},"API_UNITS_CHANGED",-2],
 ["API increase/reset",{finalUnits:60000},"API_UNITS_CHANGED",714],
 ["credit change",{finalCredits:1829},"ALERT_CREDITS_CHANGED",0],
 ["limit change",{finalLimit:61000},"API_UNIT_LIMIT_CHANGED",0]
])test(label+" reports actual before/after without attributing or normalizing it",async()=>{
 const f=fixture(options),out=await f.run();assert.equal(out.status,"FREE_ACCOUNT_PREARM_HOLD");
 assert(out.holdReasons.includes(reason));assert.equal(out.delta.apiUnits,delta);assert.equal(out.balancesStable,false);
 assert.equal(out.providerFreeReads,3);assert.equal(f.routes.length,3);
});
test("active subscription stays a HOLD with otherwise stable counters",async()=>{
 const f=fixture({http:200,subscriptions:[{id:"private-id",isActive:true,billingType:"CreditBased"}]}),out=await f.run();
 assert.deepEqual(out.holdReasons,["ACTIVE_SUBSCRIPTIONS"]);assert.equal(out.balancesStable,true);
 assert.equal(out.activeBillableSubscriptions,1);assert(!JSON.stringify(out).includes("private-id"));
});
for(const [label,options,code] of [
 ["provider error",{http:500},"PROVIDER_NON200"],
 ["missing quota",{missingHeaders:true},"API_UNIT_HEADERS"],
 ["unknown request ACK",{failAt:2},"REQUEST_UNVERIFIED_NO_RETRY"],
 ["slow sequence",{slow:true},"STALE_READ"],
 ["backward clock",{backward:true},"CLOCK"],
 ["duplicate subscriptions",{http:200,subscriptions:[{id:"same",isActive:false,billingType:"LifetimeBased"},{id:"same",isActive:false,billingType:"LifetimeBased"}]},"INVENTORY_ROW"]
])test(label+" fails closed with no retry or leaked body",async()=>{
 const f=fixture(options);await assert.rejects(f.run(),error=>error.message==="HOLD_P6_FREE_ACCOUNT_AUDIT_"+code);
 assert(f.routes.length<=3);
});
