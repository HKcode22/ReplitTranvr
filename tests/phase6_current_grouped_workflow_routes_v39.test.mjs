import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {spawnSync} from "node:child_process";
import {P6_PHASE5B_REVIEWED_POLICY_ANCHOR} from "../server/lib/disruption/phase6ReviewedRuntimeCode_v39.mjs";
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


test("I188 follow-on: exact retired Day8 archive cannot block explicit ordinary SOURCE NO-GO review",()=>{
 const ro=jobs(source)["private-day-source-parent-authentic-ro-review"];
 const original="3984639013b4672e0fa4690c8e5b0eb78f91a453",head="a".repeat(40);
 const explicit="READ_ONLY_AUTHENTIC_PRIVATE_DAY_SOURCE_NO_PROVIDER_NO_DISPATCH";
 const vars={P6_PRIVATE_SOURCE_REVIEW_MODE:"stored",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"true",
  P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",
  P5_AUTO_SOURCE_DISPATCH_ENABLED:"false",P5_POST_AUTO_DISPATCH_ENABLED:"false",P5_T24_AUTO_DISPATCH_ENABLED:"false",
  P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:"0",P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:original,
  P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA:original,P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:original+":"+original,
  P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM:"c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027:f2f2d42c553c3dc22e8bbd9d9fcd9b3da03bca86",
  P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:head};
 const github={ref:"refs/heads/main",sha:head,event_name:"workflow_dispatch",actor:"HKcode22",triggering_actor:"HKcode22"};
 const expression=ro.match(/      P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA: >-\n([\s\S]*?)\n      P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:/)?.[1]?.trim();
 assert(expression?.startsWith("${{")&&expression.endsWith("}}"));
 const project=(v={},g={},confirm=explicit)=>runInNewContext(expression.slice(3,-2).trim(),{
  vars:new Proxy({...vars,...v},{get:(o,k)=>o[k]??""}),github:{...github,...g},inputs:{confirm},
  format:(f,x)=>{assert.equal(f,"{0}:{0}");return x+":"+x;}
 },{timeout:1000});
 assert.equal(project(),"");
 for(const [key,value] of [
  ["P6_PRIVATE_SOURCE_REVIEW_MODE","static"],["P6_NONPAID_SOURCE_SCHEDULE_ENABLED","false"],
  ["P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED","true"],["P6_PRIVATE_POST_PARENT_ENABLED","true"],
  ["P5_AUTO_SOURCE_DISPATCH_ENABLED","true"],["P5_POST_AUTO_DISPATCH_ENABLED","true"],["P5_T24_AUTO_DISPATCH_ENABLED","true"],
  ["P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED","1"],["P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED",""],
  ["P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA",head],["P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM",""],
  ["P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM",""],["P6_PHASE5B_RUNTIME_EXECUTABLE_SHA",original]
 ])assert.equal(project({[key]:value}),original,key);
 for(const g of [{actor:"other"},{triggering_actor:"other"},{event_name:"schedule"},{sha:original}])
  assert.equal(project({},g),original);
 assert.equal(project({},{},"RUN_CURRENT_SIGNED_SOURCE_POST_CYCLE"),original);
 assert.equal(project({P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:head}),head);
 assert.equal(project({P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:original},{sha:original}),original);
 assert.equal(vars.P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA,original);
 assert(!ro.includes("actions: write"));
});

test("S004/S009 current SOURCE and POST pre-install gates share runtime policy identity and fail before dependency installation",()=>{
 const child=readFileSync(".github/workflows/phase5-one-signed-day-source-child-dispatch.yml","utf8");
 const post=readFileSync(".github/workflows/phase5-one-signed-future-post-v0083-main-manual.yml","utf8");
 const scopes=[
  [jobs(source)["separately-authorized-stored-source-children"],[["V39_P5_APPROVED_CODE_SHA","V39_P5_QUEUE_APPROVED_CODE_SHA","P6_PRIVATE_SOURCE_PARENT_RO_MAIN_SHA"]]],
  [jobs(source)["separately-authorized-current-private-post-children"],[["V39_P5_POST_APPROVED_CODE_SHA"]]],
  [jobs(source)["separately-authorized-native-post-producer"],[["V39_P5_POST_APPROVED_CODE_SHA"]]],
  [jobs(child)["exact-private-source-existing-one-get-child"],[["V39_P5_APPROVED_CODE_SHA"],["V39_P5_APPROVED_CODE_SHA"]]],
  [jobs(post)["exact-main-post-actors-only"],[["V39_P5_POST_APPROVED_CODE_SHA"]]],
  [jobs(post)["exact-signed-one-v0083-future-post"],[["V39_P5_POST_APPROVED_CODE_SHA"]]]
 ];
 const head="a".repeat(40),anchor=P6_PHASE5B_REVIEWED_POLICY_ANCHOR;
 for(const [job,expected] of scopes){
  assert(job);assert(!job.includes(anchor));
  const gates=job.split("\n").filter(l=>l.includes("node --input-type=module -e 'import {p6ReviewedPolicyMatchesRuntime}"));
  assert.equal(gates.length,expected.length);
  for(const [i,line] of gates.entries()){
   assert(job.indexOf(line)<job.indexOf("npm ci"));
   const args=line.trim().split("' ").at(-1).split(" || ")[0].split(" ");
   assert.deepEqual(args,expected[i]);
   const valid={PATH:process.env.PATH,GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",GITHUB_SHA:head,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:head,...Object.fromEntries(args.map(k=>[k,anchor]))};
   const run=patch=>spawnSync("bash",["-c","hold(){ exit 2; }\n"+line.trim()],{encoding:"utf8",env:{...valid,...patch},timeout:10000});
   assert.equal(run({}).status,0,line);
   assert.equal(run({P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:"",...Object.fromEntries(args.map(k=>[k,head]))}).status,0);
   for(const patch of [{P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:"b".repeat(40)},{GITHUB_RUN_ATTEMPT:"2"},{GITHUB_REF:"refs/heads/other"},{GITHUB_EVENT_NAME:"pull_request"},...args.map(k=>({[k]:"never-print-this-pin"}))]){
    const result=run(patch);assert.equal(result.status,2);assert(!result.stderr.includes("never-print-this-pin"));
   }
  }
 }
});


test("independent relay grouped wake does not inherit an unconsumed rolling artifact requirement",()=>{
 const j=jobs(source),group="RUN_CURRENT_SIGNED_SOURCE_POST_CYCLE",independent="INDEPENDENT_WAKE_NO_ROLLING_CONSUMER";
 assert.match(source,/parent_child_custody:\n[\s\S]*?default: REQUIRED_IF_ROLLING_ENABLED\n[\s\S]*?- INDEPENDENT_WAKE_NO_ROLLING_CONSUMER/);
 for(const [name,lane] of [["separately-authorized-stored-source-children","SOURCE"],["separately-authorized-current-private-post-children","POST"]]){
  const text=j[name],expression=text.match(/P6_PARENT_CHILD_CUSTODY_REQUIRED: (.+)/)?.[1];
  assert(expression?.startsWith("${{")&&expression.endsWith("}}"));
  const project=(event,confirm,custody,enabled="1")=>runInNewContext(expression.slice(3,-2).trim(),{
   github:{event_name:event},vars:{P6_ROLLING_CONTROLLER_ENABLED:enabled},inputs:{confirm,parent_child_custody:custody}
  },{timeout:1000});
  // Omission preserves all old rolling callers and their strict custody.
  for(const mode of [undefined,"","REQUIRED_IF_ROLLING_ENABLED","UNRECOGNIZED"])assert.equal(project("workflow_dispatch",group,mode),"1");
  assert.equal(project("workflow_dispatch",group,independent),"0");
  assert.equal(project("schedule","",independent),"0");
  assert.equal(project("workflow_dispatch","RUN_CURRENT_SIGNED_"+lane+"_PARENT",undefined),"0");
  assert.equal(project("workflow_dispatch",group,undefined,"0"),"0");
  const admission=text.split("\n").find(x=>x.startsWith("    if:"));
  assert(!admission.includes("parent_child_custody")); // no route admission change
  assert.match(text,new RegExp("Preserve exact "+lane+" child ACK custody \\(no provider content\\)[\\s\\S]*?if: .*P6_PARENT_CHILD_CUSTODY_REQUIRED == '1'[\\s\\S]*?uses: actions/upload-artifact@v4[\\s\\S]*?if-no-files-found: error"));
  assert(!text.includes("continue-on-error: true")); // no masking mandatory failure
 }
});
