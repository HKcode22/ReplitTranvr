import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtempSync,writeFileSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const script="scripts/v39_phase6b_restore_existing_routes_owner.sh";
const sha=x=>x.repeat(40);
const paths=["v39-phase0-offline.yml","phase5b-source-diagnostics-offline.yml","phase5-reviewed-replit-callback-only-build-no-provider.yml","phase5b-runtime-successor-compatibility.yml"].map(x=>".github/workflows/"+x);
const jobs=["offline-safety","fixed-metadata-only","verify-offline-reviewed-receiver-build","phase5b-runtime-compatibility"].map((name,i)=>({runId:i+1,name}));
const scope=(pr,extras)=>({base:sha("a"),head:sha("b"),relay:sha("c"),pullRequest:pr,ci:{head:sha("b"),requiredPaths:[...paths,...Array.from({length:extras},(_,i)=>".github/workflows/test-"+i+".yml")],retryableOfflinePaths:[],checks:{expectedTotal:jobs.length+extras+3,requiredJobs:[...jobs,...Array.from({length:extras},(_,i)=>({runId:i+5,name:"test-"+i}))]}}});
function run(s){const d=mkdtempSync(join(tmpdir(),"restore-scope-"));try{
 const p=join(d,"scope.json");writeFileSync(p,JSON.stringify(s));
 return spawnSync("bash",[script,"--check-scope",p],{encoding:"utf8",env:{PATH:process.env.PATH}});
 }finally{rmSync(d,{recursive:true,force:true});}}
test("C009 recovery uses exact CI scope, not old PR-specific workflow totals",()=>{
 assert.equal(spawnSync("bash",["-n",script]).status,0);
 for(const s of [scope(1069,4),scope(1070,8),scope(1071,1),scope(1111,20)]){
  const r=run(s);assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/EXACT_RESTORE_SCOPE_SHAPE_VERIFIED_NO_AUTHORITY/);
 }
 const s=scope(1070,8);
 for(const invalid of [{...s,head:sha("a")},{...s,relay:"unknown"},{...s,ci:{...s.ci,head:sha("d")}},{...s,ci:{...s.ci,requiredPaths:s.ci.requiredPaths.slice(1)}},{...s,ci:{...s.ci,checks:{...s.ci.checks,requiredJobs:s.ci.checks.requiredJobs.slice(1)}}},{...s,ci:{...s.ci,checks:{...s.ci.checks,expectedTotal:1}}}]){
  assert.notEqual(run(invalid).status,0);
 }
 const text=readFileSync(script,"utf8");assert.ok(!text.includes("==1067"));assert.ok(!text.includes("==1070"));assert.ok(text.includes("completeObservedCiPassed==true"));
});

test("C009 S009 structured budget/account holds are visible and retain nonzero status",()=>{
 const d=mkdtempSync(join(tmpdir(),"restore-hold-"));
 try{
  const body=readFileSync(script,"utf8");
  const start=body.indexOf("stage=BUDGET_AND_ACCOUNT\n"),end=body.indexOf("\nbudget_ok(){",start);
  assert.ok(start>=0&&end>start);
  const block=body.slice(start,end);
  const good={status:"REST_LEDGER_RECONCILED_NOT_BILLING_OR_PAID_GO",mismatchCount:0,unresolvedDatabaseStops:0,readOnlyRepeatableRead:true,providerCalls:0,databaseWrites:0,elapsedWindowsReusable:false,protectedFloor:1000};
  const account={status:"FREE_ACCOUNT_PREARM_STABLE_ZERO_ACTIVE_SUBSCRIPTIONS_NO_PAID_PROVIDER",holdReasons:[],balancesStable:true,providerFreeReads:3,providerPaidGets:0,providerMutations:0};
  writeFileSync(join(d,"good.json"),JSON.stringify(good));
  writeFileSync(join(d,"mismatch.json"),JSON.stringify({...good,status:"REST_LEDGER_RECONCILIATION_HOLD",mismatchCount:1}));
  writeFileSync(join(d,"stop.json"),JSON.stringify({...good,unresolvedDatabaseStops:1}));
  writeFileSync(join(d,"account_good.json"),JSON.stringify(account));
  writeFileSync(join(d,"account_hold.json"),JSON.stringify({...account,status:"FREE_ACCOUNT_PREARM_HOLD",balancesStable:false,holdReasons:["API_UNITS_CHANGED"]}));
  const pre='set -Eeuo pipefail\nD="$1"; mode="$2"; source_now=false;post_now=false;prep_now=true\n'+
   'read_paused_paid_child_queues(){ echo CHILD_CENSUS_CALLED >&2; case "$mode" in active_child) echo HOLD_PREVIOUSLY_ADMITTED_PAID_CHILD >&2;return 2;; esac; };main_ok(){ :; };read_routes(){ :; };\n'+
   'node(){ case "$1" in */budget.mjs) case "$mode" in mismatch) cat "$D/mismatch.json";return 2;;stop) cat "$D/stop.json";;missing_budget) return 2;;*) cat "$D/good.json";;esac;;'+
   '*/account.mjs) echo ACCOUNT_CALLED >&2;case "$mode" in account_hold) cat "$D/account_hold.json";return 2;;missing_account) return 2;;*) cat "$D/account_good.json";;esac;;*) return 99;;esac; }\n';
  for(const [mode,rc,receipt,diagnostic,called] of [
   ["active_child",2,"","HOLD_PREVIOUSLY_ADMITTED_PAID_CHILD",false],
   ["mismatch",2,"REST_LEDGER_RECONCILIATION_HOLD","HOLD_BUDGET_LEDGER_CHECK",false],
   ["stop",2,"unresolvedDatabaseStops","HOLD_BUDGET_LEDGER_OR_STOP",false],
   ["missing_budget",2,"","HOLD_BUDGET_LEDGER_RECEIPT_UNAVAILABLE",false],
   ["account_hold",2,"API_UNITS_CHANGED","HOLD_FREE_ACCOUNT_CHECK",true],
   ["missing_account",2,"REST_LEDGER_RECONCILED_NOT_BILLING_OR_PAID_GO","HOLD_FREE_ACCOUNT_RECEIPT_UNAVAILABLE",true],
   ["ok",0,"FREE_ACCOUNT_PREARM_STABLE_ZERO_ACTIVE_SUBSCRIPTIONS_NO_PAID_PROVIDER","",true]]){
   const v=spawnSync("bash",["-c",pre+block+"\necho AFTER_CHECKS","fixture",d,mode],{encoding:"utf8",timeout:10000});
   assert.equal(v.status,rc,v.stderr+v.stdout);
   if(receipt)assert.ok(v.stdout.includes(receipt));
   if(diagnostic)assert.ok(v.stderr.includes(diagnostic));
   assert.equal(v.stderr.includes("ACCOUNT_CALLED"),called);
   assert.equal(v.stdout.includes("AFTER_CHECKS"),rc===0);
  }
 }finally{rmSync(d,{recursive:true,force:true});}
});

test("paused paid child census distinguishes incomplete history from known active work; no mutations",()=>{
 const body=readFileSync(script,"utf8"),start=body.indexOf("read_paused_paid_child_queues(){\n"),end=body.indexOf("\n# Fresh account and ledger",start);
 assert.ok(start>=0&&end>start);
 const fn=body.slice(start,end);
 const pre='set -Eeuo pipefail\nR=HKcode22/ReplitTranvr;mode="$1"\ngh(){ [[ "$1" == api && "$#" == 2 ]] || return 99; case "$mode:$2" in fail:*status=queued*) return 2;; missing:*status=queued*) echo \'{"total_count":1}\';; short:*status=queued*) echo \'{"total_count":1,"workflow_runs":[]}\';; active:*status=queued*) echo \'{"total_count":1,"workflow_runs":[{"id":1}]}\';; malformed:*status=queued*) echo \'{"total_count":-1,"workflow_runs":[]}\';; *) echo \'{"total_count":0,"workflow_runs":[]}\';; esac; }\n';
 for(const [mode,rc,marker] of [["ok",0,"VERIFIED_PAID_CHILD_QUEUES_EMPTY_SNAPSHOT"],["active",2,"HOLD_PREVIOUSLY_ADMITTED_PAID_CHILD"],["short",2,"INCOMPLETE_PAGE"],["missing",2,"METADATA"],["malformed",2,"METADATA"],["fail",2,"READ_FAILED"]]){
  const r=spawnSync("bash",["-c",pre+fn+"\nread_paused_paid_child_queues","fixture",mode],{encoding:"utf8",timeout:10000});
  assert.equal(r.status,rc,r.stderr+r.stdout);assert.match(r.stdout+r.stderr,new RegExp(marker));
  if(rc)assert.ok(!r.stdout.includes("VERIFIED_PAID_CHILD_QUEUES_EMPTY_SNAPSHOT"));
 }
});
