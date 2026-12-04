import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {TRANSFER_CI_PATHS,requireExactTransferCi,requireTransferVariables,requireRetiredNonpaidIntent} from "../review-tools/phase5b_day8_same_calendar_owner.mjs";
import {PILOT_PRE_REQUIRED_FLAGS} from "../scripts/v39_phase5b_prospective_source_pilot_owner.mjs";
const head="a".repeat(40),old="3984639013b4672e0fa4690c8e5b0eb78f91a453",review="b".repeat(64);
test("same-calendar owner release requires all exact applicable workflows, no pending or failed jobs",()=>{
 const runs=TRANSFER_CI_PATHS.map(path=>({path,head_sha:head,event:"pull_request",status:"completed",conclusion:"success",run_attempt:1}));
 assert.doesNotThrow(()=>requireExactTransferCi({total_count:runs.length,workflow_runs:runs},head));
 for(const patch of [{head_sha:old},{status:"in_progress"},{conclusion:"failure"},{event:"push"},{run_attempt:0},{path:"other"}])
  assert.throws(()=>requireExactTransferCi({total_count:runs.length,workflow_runs:[{...runs[0],...patch},...runs.slice(1)]},head),/EXACT_APPLICABLE_CI/);
});
test("successor staging preserves historical claims, original calendar and paused ordinary routes",()=>{
 const claim=head+":"+head,state={main:head,pilot:head,review,enabled:"0",shared:"false",claim};
 const repo=new Map(Object.entries({...PILOT_PRE_REQUIRED_FLAGS,P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:old,
  P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:old+":"+old,P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM:"c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027:f2f2d42c553c3dc22e8bbd9d9fcd9b3da03bca86",
  P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA:head,P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256:review,P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:"0",P6_PRIVATE_SOURCE_PARENT_RO_ENABLED:"false",
  P6_PHASE5B_DAY8_SAME_CALENDAR_OWNER_CLAIM:claim,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:head,P6_PRIVATE_SOURCE_REVIEW_MODE:"stored",
  P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",
  P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1",P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256:review,P6_FULL_RETENTION_BACKSTOP_ENABLED:"true",P5_PRIMARY_FIDS_BACKSTOP_ENABLED:"true",P5_PRIMARY_FIDS_EXPIRY_ENABLED:"true",P7_EXPIRY_ENABLED:"true"}));
 assert.doesNotThrow(()=>requireTransferVariables(repo,new Map(),state));
 for(const k of ["P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA","P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM","P6_PHASE5B_DAY8_SAME_CALENDAR_OWNER_CLAIM","P6_PRIVATE_POST_PARENT_ENABLED","P6_PRIVATE_SOURCE_PARENT_RO_ENABLED","P5_PRIMARY_FIDS_EXPIRY_ENABLED"]){
  const v=new Map(repo);v.set(k,"wrong");assert.throws(()=>requireTransferVariables(v,new Map(),state),/HOLD_/);
 }
 assert.throws(()=>requireTransferVariables(repo,new Map([["P6_PHASE5B_DAY8_SAME_CALENDAR_OWNER_CLAIM",claim]]),state),/SUCCESSOR_CLAIM_DRIFT/);
});
test("owner entrypoints keep exact guarded order and shell syntax",()=>{
 const shell=readFileSync("review-tools/phase5b_day8_same_calendar_cutover_owner.sh","utf8"),js=readFileSync("review-tools/phase5b_day8_same_calendar_owner.mjs","utf8");
 assert.equal(spawnSync("bash",["-n","review-tools/phase5b_day8_same_calendar_cutover_owner.sh"]).status,0);
 assert.equal(spawnSync(process.execPath,["--check","review-tools/phase5b_day8_same_calendar_owner.mjs"]).status,0);
 const ordered=["stage=FRESH_UNUSED_AND_BUDGET_PREFLIGHT","stage=DISABLE_UNUSED_ORIGINAL_EXECUTABLE","stage=FINAL_MERGE_GUARD","stage=TARGET_MERGE","stage=PIN_CONVERGENCE","stage=NEW_RETENTION_BASELINE","stage=WORKSPACE_SYNC","stage=TRANSFER_EXISTING_AUTHORITY_AND_STAGE"];
 assert.deepEqual(ordered.map(s=>shell.indexOf(s)),ordered.map(s=>shell.indexOf(s)).sort((a,b)=>a-b));assert(ordered.every(s=>shell.includes(s)));
 assert(shell.includes('gh pr merge 993 -R "$R" --merge --match-head-commit "$H"'));
 assert(!shell.includes("--admin"));assert(!shell.includes("git reset --hard"));
 for(const phrase of ["replaceUnusedDay8OwnerAuthorityOnce","ACTUAL_STAGED_READINESS","SUCCESSOR_LIVE_SIGNED_INDEX","EXACT_PUBLISHED_RECEIVER","activation-intent",'await patch(ENABLE,"0","1")'])assert(js.includes(phrase)||phrase==="SUCCESSOR_LIVE_SIGNED_INDEX"&&js.includes("requirePublished:true"));
});

test("partial retirement recovery reconciles only the observed original intent and never repeats paid stages",()=>{
 const x={schema:"v39.phase5b.day8-same-calendar-cutover-intent.v1",head:"4e0fc419dc23c0906e9f0e7fce81a8f7e59fab6c",oldMain:old,
  previousAuthoritySha256:"0f6b1171d35123dabd87978a4cfe297895ff60b590a8935de4f734fbc6a1d087",
  observedAtUtc:"2026-12-02T01:58:05.580Z",ownerApproved:true,independentHumanReview:false,automaticRetry:false};
 assert.equal(requireRetiredNonpaidIntent(x),true);
 for(const patch of [{head},{oldMain:head},{previousAuthoritySha256:review},{observedAtUtc:"2026-12-02T02:05:00.000Z"},{observedAtUtc:"invalid"},{automaticRetry:true},{ownerApproved:false},{independentHumanReview:true}])
  assert.throws(()=>requireRetiredNonpaidIntent({...x,...patch}),/ORIGINAL_INTERRUPTED_INTENT/);
 const shell=readFileSync("review-tools/phase5b_day8_same_calendar_cutover_owner.sh","utf8");
 const owner=readFileSync("review-tools/phase5b_day8_same_calendar_owner.mjs","utf8");
 assert(shell.includes("RECOVER_PAUSED_NONPAID_RELEASE) RECOVERY=true"));
 assert(shell.includes("if [[ \"$CURRENT\" == \"$OLD\" ]];then"));
 assert(shell.includes("EXACT_MERGED_NONPAID_RECOVERY"));
 assert(shell.includes("DAY8_PAUSED_NONPAID_RELEASE_ADOPTED"));
 assert(shell.includes('if [[ "$RECOVERY" == false ]];then adoption_clock_ok'));
 assert.equal((shell.match(/node "\$D\/retire\.mjs"/g)||[]).length,1);
 const freshRetirement=shell.slice(shell.indexOf("stage=DISABLE_UNUSED_ORIGINAL_EXECUTABLE"),shell.indexOf("stage=FINAL_MERGE_GUARD"));
 assert.match(freshRetirement,/node "\$D\/retire\.mjs" RETIRE_ORIGINAL_DAY8_UNUSED_EARLY_NO_REPLAY[\s\S]*original_disposition_ok "\$DISPOSITION"/);
 assert.doesNotMatch(freshRetirement,/\n\s*retired\s*\n/);
 assert(!freshRetirement.includes("VERIFY_RETIRED_UNUSED_NONPAID"));
 const finalGuard=shell.slice(shell.indexOf("stage=FINAL_MERGE_GUARD"),shell.indexOf("stage=TARGET_MERGE"));
 assert.match(finalGuard,/task_ok[\s\S]*VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION[\s\S]*quiet\s*\n\s*retired\s*\n[\s\S]*ci_review/);
 const a=owner.slice(owner.indexOf(" if(recovery){"),owner.indexOf(' const dir=join(homedir(),".travnr-day8-same-calendar-"+head)'));
 assert(a.includes("inspectDay8TransferState"));assert(a.includes("requireTransferVariables"));
 assert(!a.includes("replaceUnusedDay8OwnerAuthorityOnce"));assert(!a.includes("await patch("));assert(!a.includes("await gh("));
 assert(owner.includes("if(!recovery)deadline()"));
});
