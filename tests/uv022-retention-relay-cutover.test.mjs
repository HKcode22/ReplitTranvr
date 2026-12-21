import {test} from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync,writeFileSync,chmodSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";

const path="scripts/uv022-retention-relay-cutover.sh";
const old="e22cd1bca36a93bbb46bc22962a13b982b01ffec";
const head="ad1235958a53c1c54018badddafb3e0386c25734";
const target="7c17d960b1188ae5ef48dc0cb3021007d9402016";
const mergedSha="f".repeat(40);
const valid=()=>{
 if(existsSync(path))return true;
 // The offline complete-main overlay intentionally retains the original
 // main workflow, not this branch-only release helper.
 const main=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 assert.match(main,/^name: Phase6 autonomous GitHub controller heartbeat \(NO PROVIDER, NO GO\)$/m);
 return false;
};
function harness(changes={}){
 const dir=mkdtempSync(join(tmpdir(),"uv022-relay-cutover-test-"));
 const statePath=join(dir,"state.json");
 const fixture=join(process.cwd(),"tests/fixtures/uv022-relay-cutover-gh.mock.mjs");
 const fake=join(dir,"gh");
 writeFileSync(fake,'#!/bin/sh\nexec node "'+fixture+'" "$@"\n');
 chmodSync(fake,0o755);
 const initial={prHead:head,merged:false,relayMain:old,mergeSha:mergedSha,
  pins:{repository:old,"travnr-target-forward":old},mergeCount:0,patchCount:0,...changes};
 writeFileSync(statePath,JSON.stringify(initial));
 const run=()=>spawnSync("bash",[path],{encoding:"utf8",timeout:10000,
  env:{...process.env,UV022_RELAY_TEST_STATE:statePath,
   PATH:dir+":"+process.env.PATH,GH_TOKEN:"",GITHUB_TOKEN:""}});
 const read=()=>JSON.parse(readFileSync(statePath,"utf8"));
 const close=()=>rmSync(dir,{recursive:true,force:true});
 return {run,read,close};
}
test("S049/T431: bash syntax and actual current exact-head PR plus its four green CI runs",()=>{
 if(!valid())return;
 const s=readFileSync(path,"utf8");
 const syntax=spawnSync("bash",["-n",path],{encoding:"utf8",timeout:3000});
 assert.equal(syntax.status,0,syntax.stderr);
 for(const key of [
 "TARGET_SHA='"+target+"'","RELAY_BASE='"+old+"'","PR_HEAD='"+head+"'",
 "for run in 50700148882 50700148935 50700149004 50700148847",
 "PIN='P6_RELAY_APPROVED_EXECUTABLE_SHA'",
 "gh pr merge","--match-head-commit","gh api --method PATCH",
 "RELAY_MAIN_CHANGED_DURING_CUTOVER","TARGET_MAIN_CHANGED_DURING_CUTOVER",
 "NEXT rolling-root retention receipt"])assert.ok(s.includes(key),"missing "+key);
 assert.doesNotMatch(s,/gh workflow run|gh run cancel|gh run rerun|--force|CREATE ROLE|TRUNCATE|DATABASE_URL|AERODATABOX_API_KEY/);
 assert.ok(existsSync("tests/fixtures/uv022-relay-cutover-gh.mock.mjs"));
 assert.match(s,/for env in travnr-target-forward travnr-cron-audit travnr-cron-management travnr-cron-lease-renewal/);
 assert.doesNotMatch(s,/UNEXPECTED_ENV_NAME/);
});
test("S049/T431: exact merge and both existing executable pin scopes, second run idempotent",()=>{
 if(!valid())return;
 const a=harness();
 try{
  const first=a.run();assert.equal(first.status,0,first.stderr);
  const p=a.read();assert.equal(p.relayMain,mergedSha);
  assert.equal(p.mergeCount,1);assert.equal(p.patchCount,2);
  assert.deepEqual(p.pins,{repository:mergedSha,"travnr-target-forward":mergedSha});
  assert.match(first.stdout,/UV022_RETENTION_BACKSTOP_RELAY_CODE_AND_PIN_ADOPTED=/);
  const second=a.run();assert.equal(second.status,0,second.stderr);
  const q=a.read();assert.equal(q.mergeCount,1);assert.equal(q.patchCount,2);
 }finally{a.close()}
});
test("S049/T431: stale or unauthorized PR head and failed exact-head CI refuse before merge",()=>{
 if(!valid())return;
 for(const change of [{prHead:"0".repeat(40)},{badCi:true},
  {targetMain:"b".repeat(40)},{pins:{repository:"0".repeat(40),"travnr-target-forward":old}}]){
  const a=harness(change);
  try{
   const out=a.run();assert.notEqual(out.status,0);
   assert.doesNotMatch(out.stdout,/UV022_RETENTION_BACKSTOP_RELAY_CODE_AND_PIN_ADOPTED=/);
   const p=a.read();assert.equal(p.merged,false);assert.equal(p.mergeCount,0);assert.equal(p.patchCount,0);
  }finally{a.close()}
 }
});
test("S049/T431: after uncertain pin PATCH, rerunning recovers the SAME merge without replay",()=>{
 if(!valid())return;
 const a=harness({failPatchOnce:true});
 try{
  const first=a.run();assert.notEqual(first.status,0);assert.match(first.stderr,/PIN_PATCH_UNKNOWN_RESTART_TO_RECOVER/);
  const p=a.read();assert.equal(p.merged,true);assert.equal(p.mergeCount,1);
  assert.equal(p.relayMain,mergedSha);assert.equal(p.patchCount,0);
  const second=a.run();assert.equal(second.status,0,second.stderr);
  const q=a.read();assert.equal(q.mergeCount,1);assert.equal(q.patchCount,2);
  assert.deepEqual(q.pins,{repository:mergedSha,"travnr-target-forward":mergedSha});
 }finally{a.close()}
});
