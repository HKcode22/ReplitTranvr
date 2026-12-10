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
