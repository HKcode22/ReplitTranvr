import test from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {verifyUv022OperationalCoverage,requiredUv022AutomationCoverage,auditUv022OverlayDirectory} from "../scripts/uv022-verify-automation-coverage.mjs";
const fixture=()=>new Map(requiredUv022AutomationCoverage.map(([p,t])=>[p,t.join("\n")]));
test("I409/T406: full-main automation inventory covers existing SOURCE/PRE/POST/watchdog/retention without invented GO",()=>{
 const map=fixture(),r=verifyUv022OperationalCoverage(p=>map.get(p),[]);
 assert.equal(r.verifiedCount,10);
 assert.equal(r.newSourceSchedulers,0);
 assert.equal(r.productionCommissioned,false);
 assert.equal(r.liveSchedulerVerified,false);
 assert.equal(r.paidGo,false);
 assert.equal(r.providerCalls,0);assert.equal(r.databaseWrites,0);
});
test("I409/T406: removing any signed SOURCE/PREPARE/PRE/POST/retention hook blocks adoption proof",()=>{
 const original=fixture();
 for(const [path,tokens] of requiredUv022AutomationCoverage){
  for(const token of tokens){
   const copy=new Map(original);
   copy.set(path,copy.get(path).replace(token,"REMOVED_EXPECTED_AUTOMATION"));
   assert.throws(()=>verifyUv022OperationalCoverage(p=>copy.get(p),[]),/UV022_OPERATIONAL_AUTOMATION_COVERAGE_REFUSED/);
  }
 }
 const duplicate=fixture();
 assert.throws(()=>verifyUv022OperationalCoverage(p=>duplicate.get(p),["uv022-live-paid-duplicate.yml"]),/COVERAGE_REFUSED/);
 const sourcePath=requiredUv022AutomationCoverage[1][0];
 duplicate.set(sourcePath,duplicate.get(sourcePath)+"\n  schedule: '* * * * *'");
 assert.throws(()=>verifyUv022OperationalCoverage(p=>duplicate.get(p),[]),/COVERAGE_REFUSED/);
});
test("I409/T406: actual staged full-main tree has all guarded automation owners",{
 skip:!existsSync(new URL("../.replit",import.meta.url))
},()=>{
 const root=new URL("..",import.meta.url);
 const r=auditUv022OverlayDirectory(root.pathname);
 assert.equal(r.verifiedCount,10);
 assert.equal(r.status,"UV022_COMPLETE_MAIN_AUTOMATION_STRUCTURALLY_VERIFIED_NO_DEPLOYMENT");
});
