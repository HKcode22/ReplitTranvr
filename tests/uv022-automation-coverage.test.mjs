import test from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {verifyUv022OperationalCoverage,requiredUv022AutomationCoverage,auditUv022OverlayDirectory} from "../scripts/uv022-verify-automation-coverage.mjs";
const fixture=()=>new Map(requiredUv022AutomationCoverage.map(([p,t])=>[p,t.join("\n")]));
test("I409/T406: full-main automation inventory covers existing SOURCE/PRE/POST/watchdog/retention without invented GO",()=>{
 const map=fixture(),r=verifyUv022OperationalCoverage(p=>map.get(p),[]);
 assert.equal(r.verifiedCount,15);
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
 assert.equal(r.verifiedCount,15);
 assert.equal(r.status,"UV022_COMPLETE_MAIN_AUTOMATION_STRUCTURALLY_VERIFIED_NO_DEPLOYMENT");
});

test("I414/T411: the actual continuous rolling scheduler and nonpaid health clock are coverage obligations, not duplicate UV022 cron",()=>{
 const paths=requiredUv022AutomationCoverage.map(([p])=>p);
 const rolling=".github/workflows/phase6-rolling-controller-bounded-session.yml";
 const heartbeat=".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml";
 assert.ok(paths.includes(rolling)&&paths.includes(heartbeat));
 assert.equal(paths.filter(x=>x===rolling).length,1);
 assert.equal(paths.filter(x=>x===heartbeat).length,1);
 const fixtureMap=fixture();
 for(const path of [rolling,heartbeat]){
  const missing=new Map(fixtureMap);
  missing.delete(path);
  assert.throws(()=>verifyUv022OperationalCoverage(p=>missing.get(p),[]),/UV022_OPERATIONAL_AUTOMATION_COVERAGE_REFUSED/);
  const dormant=new Map(fixtureMap);
  dormant.set(path,dormant.get(path).replace(/    - cron: '[^']+'/, "    # schedule disabled"));
  assert.throws(()=>verifyUv022OperationalCoverage(p=>dormant.get(p),[]),/UV022_OPERATIONAL_AUTOMATION_COVERAGE_REFUSED/);
 }
 const out=verifyUv022OperationalCoverage(p=>fixtureMap.get(p),[]);
 assert.equal(out.verifiedCount,15);
 assert.equal(out.newSourceSchedulers,0);
 assert.equal(out.installedRolesVerified,false);
 assert.equal(out.liveSchedulerVerified,false);
 assert.equal(out.productionCommissioned,false);
 assert.equal(out.paidGo,false);
});

test("I415/T412: complete-main source-day preparation, signed SOURCE/POST parent and independent T24 survive selective integration",()=>{
 const expected=[
  ".github/workflows/phase5-cd-github-one-queued-t24-witness-main-manual.yml",
  ".github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml",
  ".github/workflows/phase6-nonpaid-source-day-prepare-publish.yml"
 ];
 const paths=requiredUv022AutomationCoverage.map(([p])=>p);
 assert.equal(new Set(paths).size,paths.length);
 for(const path of expected){
  assert.equal(paths.filter(p=>p===path).length,1);
  const missing=fixture();missing.delete(path);
  assert.throws(()=>verifyUv022OperationalCoverage(p=>missing.get(p)),/COVERAGE_REFUSED/);
  const malformed=fixture();
  malformed.set(path,malformed.get(path).replace(/    - cron: '[^']+'/, "    # disabled original schedule"));
  assert.throws(()=>verifyUv022OperationalCoverage(p=>malformed.get(p)),/COVERAGE_REFUSED/);
 }
 const out=verifyUv022OperationalCoverage(p=>fixture().get(p));
 assert.equal(out.verifiedCount,15);
 assert.equal(out.newSourceSchedulers,0);
 assert.equal(out.installedRolesVerified,false);
 assert.equal(out.liveSchedulerVerified,false);
 assert.equal(out.productionCommissioned,false);
 assert.equal(out.scientificAcceptance,false);
 assert.equal(out.paidGo,false);
});
