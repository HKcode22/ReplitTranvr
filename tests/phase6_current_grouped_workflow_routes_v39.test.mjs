import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const source=readFileSync(".github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml","utf8");
const enrollment=readFileSync(".github/workflows/phase6-private-later-enrollment.yml","utf8");
function jobs(text){
 const matches=[...text.matchAll(/^  ([a-zA-Z][a-zA-Z0-9_-]+):\n/gm)].filter(m=>m.index>text.indexOf("\njobs:"));
 return Object.fromEntries(matches.map((m,i)=>[m[1],text.slice(m.index,matches[i+1]?.index??text.length)]));
}
test("grouped SOURCE/POST dispatch retains three separately gated ordinary jobs and exact paused Day8 read-only and hosted SOURCE exceptions",()=>{
 const group="RUN_CURRENT_SIGNED_SOURCE_POST_CYCLE",j=jobs(source);
 const readOnly="private-day-source-parent-authentic-ro-review";
 const selected=Object.entries(j).filter(([,text])=>text.includes(group)).map(([name])=>name);
 assert.deepEqual(selected,[readOnly,"hosted-day8-original-source-children","separately-authorized-stored-source-children","separately-authorized-current-private-post-children","separately-authorized-native-post-producer"]);
 selected.shift();
 const hosted=j[selected.shift()];
 for(const pin of ["environment: phase6-protected-runtime","vars.P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED == '1'","vars.P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA == github.sha","vars.P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED == 'false'","vars.P6_PRIVATE_POST_PARENT_ENABLED == 'false'","actions: write","AERODATABOX_API_KEY: ''","DATABASE_URL: ''","--window","p6_launch_free_account_audit_v39.mjs","v39_phase5b_hosted_day8_source_runtime_v39.mjs"])assert(hosted.includes(pin),pin);
 assert(!hosted.includes("P6_PRIVATE_SOURCE_PARENT_RO_ENTRYPOINT:"));
 assert(hosted.indexOf("p6_launch_free_account_audit_v39.mjs")<hosted.indexOf("P6_PRIVATE_PUBLISHER_DATABASE_URL:"));
 const ro=j[readOnly];
 for(const pin of ["github.actor == 'HKcode22'","github.triggering_actor == 'HKcode22'",
  "vars.P6_PRIVATE_SOURCE_PARENT_RO_ENABLED == 'true'","vars.P6_PRIVATE_SOURCE_REVIEW_MODE == 'stored'",
  "vars.P6_NONPAID_SOURCE_SCHEDULE_ENABLED == 'false'","vars.P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED == 'false'",
  "vars.P6_PRIVATE_POST_PARENT_ENABLED == 'false'","vars.P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA == github.sha",
  "vars.P6_PHASE5B_RUNTIME_EXECUTABLE_SHA == github.sha","vars.P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM == format('{0}:{0}', github.sha)",
  "vars.P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM == 'c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027:f2f2d42c553c3dc22e8bbd9d9fcd9b3da03bca86'",
  "actions: read","AERODATABOX_API_KEY: ''","DATABASE_URL: ''"])
  assert(ro.includes(pin),pin);
 assert(!ro.includes("actions: write"));
 assert(!ro.includes("P6_PRIVATE_SOURCE_PARENT_RO_CONFIRM: ${{ github.event_name"));
 assert(ro.includes("P6_PRIVATE_SOURCE_PARENT_RO_CONFIRM: ${{ inputs.confirm }}"));
 for(const [name,confirm,flag,env] of [
  [selected[0],"RUN_CURRENT_SIGNED_SOURCE_PARENT","P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED == 'true'","P6_CURRENT_PARENT_DISPATCH_CONFIRM"],
  [selected[1],"RUN_CURRENT_SIGNED_POST_PARENT","P6_PRIVATE_POST_PARENT_ENABLED == 'true'","P6_CURRENT_PARENT_DISPATCH_CONFIRM"],
  [selected[2],"PUBLISH_CURRENT_SIGNED_POST_WINDOWS_NO_PROVIDER","P6_NATIVE_POST_PRODUCER_ENABLED == '1'","P6_NATIVE_POST_PRODUCER_CONFIRM"]]){
  const txt=j[name],condition=txt.split("\n").find(x=>x.startsWith("    if:"));
  assert(condition.includes("github.ref == 'refs/heads/main'"));
  assert(condition.includes("github.event_name == 'workflow_dispatch'"));
  assert(condition.includes("inputs.confirm == '"+group+"' && vars.P6_ROLLING_CONTROLLER_ENABLED == '1'"));
  assert(condition.includes("inputs.confirm == '"+confirm+"'"));
  assert(condition.includes("vars."+flag));
  assert(txt.includes(env+": ${{ github.event_name == 'workflow_dispatch' && '"+confirm+"' || '' }}"));
  assert(txt.includes("V39_PHASE5_FREEZE_SIGNED"));
  assert(txt.includes("V39_PHASE5_SOURCE_RIGHTS_APPROVED"));
  assert(txt.includes("AERODATABOX_API_KEY: ''"));
 }
 assert(!j[selected[2]].includes("actions: write"));
 assert(!j[selected[2]].includes("GITHUB_TOKEN:"));
 assert(j[selected[0]].includes("P5_AUTO_SOURCE_DISPATCH_ENABLED != 'true'"));
 assert(j[selected[1]].includes("P5_POST_AUTO_DISPATCH_ENABLED != 'true'"));
 assert(j[selected[2]].includes("P5_POST_AUTO_DISPATCH_ENABLED != 'true'"));
});
test("one enrollment cycle retains independent horizon scopes, shared concurrency and empty caller day",()=>{
 const group="ENROLL_DUE_CURRENT_SIGNED_PRE_CYCLE_NO_PROVIDER",j=jobs(enrollment);
 const selected=Object.entries(j).filter(([,t])=>t.includes(group)).map(([n])=>n);
 assert.deepEqual(selected,["enroll-current-signed-day","enroll-current-signed-t24-day"]);
 for(const [name,h] of [[selected[0],"LATER"],[selected[1],"T24"]]){
  const t=j[name],line=t.split("\n").find(x=>x.startsWith("    if:"));
  assert(line.includes("inputs.confirm == '"+group+"' && vars.P6_ROLLING_CONTROLLER_ENABLED == '1'"));
  assert(line.includes("inputs.run_days == ''"));
  assert(line.includes("vars.P6_PRIVATE_"+h+"_ENROLL_ENABLED == '1'"));
  assert(line.includes("vars.P6_PRIVATE_"+h+"_ENROLL_SCHEDULE_ENABLED == '1'"));
  assert(t.includes("inputs.confirm == '"+group+"' && 'ENROLL_DUE_CURRENT_SIGNED_"+h+"_NO_PROVIDER'"));
  assert(t.includes("test \"$P5_CD_GH_PRE_STOP\" = 0"));
  assert(t.includes("AERODATABOX_API_KEY: ''"));
  assert(!t.includes("actions: write"));
 }
 assert(enrollment.includes("group: phase6-private-later-enroll-"));
});


test("hosted grouped continuation separates free-account receipt from publication and preserves exact commission pins",()=>{
 const yaml=readFileSync(".github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml","utf8");
 const hosted=yaml.slice(yaml.indexOf("  hosted-day8-original-source-children:"),yaml.indexOf("  separately-authorized-stored-source-children:"));
 assert(hosted.includes("outputs.mode == 'SOURCE' || steps.original-window.outputs.mode == 'POST'"));
 assert(hosted.includes("outputs.mode != 'NONE'"));
 assert.match(hosted,/name: Three existing free account reads only[\s\S]*?continue-on-error: true[\s\S]*?name: Independent restricted checks and bounded original Day8 dispatch/);
 assert(hosted.includes("P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"));
 assert(hosted.includes("P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256:"));
});


test("exact armed Day8 uses the protected SOURCE observer once, not the failing redundant repository-scoped observer",()=>{
 const j=jobs(source),ro=j["private-day-source-parent-authentic-ro-review"],hosted=j["hosted-day8-original-source-children"];
 const h="a".repeat(40),group="RUN_CURRENT_SIGNED_SOURCE_POST_CYCLE",explicit="READ_ONLY_AUTHENTIC_PRIVATE_DAY_SOURCE_NO_PROVIDER_NO_DISPATCH";
 const v={P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:"1",P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA:h,P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:h,
  P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:h,P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:h+":"+h,
  P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM:"c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027:f2f2d42c553c3dc22e8bbd9d9fcd9b3da03bca86",
  P6_PRIVATE_SOURCE_PARENT_RO_ENABLED:"true",P6_PRIVATE_SOURCE_REVIEW_MODE:"stored",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",
  P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",P5_AUTO_SOURCE_DISPATCH_ENABLED:"false",P5_POST_AUTO_DISPATCH_ENABLED:"false",P5_T24_AUTO_DISPATCH_ENABLED:"false"};
 // Evaluate the actual static job expression, not a separately reimplemented predicate.
 // All compared inputs are strings; the GitHub format usage here is exactly {0}:{0}.
 const admitted=(job,event,confirm,patch={},actor="HKcode22",sha=h)=>{
  const text=job.match(/    if: >-\n([\s\S]*?)\n    permissions:/)?.[1]?.trim()??job.match(/    if: >-\n([\s\S]*?)\n    (?:permissions|environment|runs-on):/)?.[1]?.trim();
  assert(text?.startsWith("${{")&&text.endsWith("}}"));
  const vars=new Proxy({...v,...patch},{get:(o,k)=>o[k]??""});
  return runInNewContext(text.slice(3,-2).trim(),{vars,github:{ref:"refs/heads/main",sha,event_name:event,actor,triggering_actor:actor},inputs:{confirm},format:(f,x)=>{assert.equal(f,"{0}:{0}");return x+":"+x;}},{timeout:1000});
 };
 assert.equal(admitted(ro,"workflow_dispatch",group),false);
 assert.equal(admitted(hosted,"workflow_dispatch",group),true);
 assert.equal(admitted(ro,"schedule",""),false);
 assert.equal(admitted(ro,"workflow_dispatch",explicit),true);
 assert.equal(admitted(ro,"workflow_dispatch",group,{P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:""}),true);
 assert.equal(admitted(hosted,"workflow_dispatch",group,{P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:""}),false);
 assert.equal(admitted(ro,"schedule","",{P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:""}),true);
 assert.equal(admitted(ro,"schedule","",{P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA:"b".repeat(40)}),true);
 assert.equal(admitted(hosted,"workflow_dispatch",group,{P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA:"b".repeat(40)}),false);
 assert.equal(admitted(ro,"schedule","",{P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"true"}),true);
 assert.equal(admitted(hosted,"workflow_dispatch",group,{P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"true"}),false);
 assert.equal(admitted(ro,"workflow_dispatch",group,{},"other"),false);
 assert.equal(admitted(hosted,"workflow_dispatch",group,{},"other"),false);
 assert.equal(admitted(ro,"schedule","",{P6_PRIVATE_SOURCE_PARENT_RO_ENABLED:"false"}),false);
 assert.equal(admitted(hosted,"workflow_dispatch",group,{P6_PRIVATE_SOURCE_PARENT_RO_ENABLED:"false"}),false);
 // The original hosted flag was the reason this repo-scoped observer was
 // enabled at all. Explicit retirement is not new standalone authority.
 const original="3984639013b4672e0fa4690c8e5b0eb78f91a453";
 const retired={P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:"0",P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA:original,
  P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:original,P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:original+":"+original};
 // Regression: the predecessor starts the native schedule in both cases
 // merely because the inherited shared read-only flag is still true.
 assert.equal(admitted(ro,"schedule","",retired),false);
 assert.equal(admitted(ro,"schedule","",{...retired,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:original},"HKcode22",original),false);
 assert.equal(admitted(ro,"workflow_dispatch",group,{...retired,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:original},"HKcode22",original),false);
 assert.equal(admitted(hosted,"workflow_dispatch",group,retired),false);
 assert.equal(admitted(ro,"workflow_dispatch",explicit,retired),true);
 assert.equal(admitted(ro,"schedule","",{...retired,P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:""}),true);
 assert.equal(admitted(ro,"schedule","",{...retired,P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM:""}),true);
 assert.equal(admitted(ro,"schedule","",{...retired,P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"true"}),true);
 assert.equal(admitted(ro,"schedule","",{...retired,P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"true"}),true);
 assert.equal(admitted(ro,"schedule","",{...retired,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:original}),true);
});
