import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {ORIGINAL_MAIN,ORIGINAL_CLOSE,EARLY_RETIREMENT_DEADLINE} from "../review-tools/phase5b_day8_retire_owner.mjs";
const file="review-tools/phase5b_day8_successor_adopt_owner.sh",src=readFileSync(file,"utf8");
const defs=src.slice(src.indexOf("# BEGIN ADOPTION TESTED GUARDS"),src.indexOf("# END ADOPTION TESTED GUARDS"));
const head="a".repeat(40),merged="b".repeat(40),tree="c".repeat(40),repo={full_name:"HKcode22/ReplitTranvr"};
function guard(expr,input=""){
 return spawnSync("bash",["-c",'R=HKcode22/ReplitTranvr; OLD='+ORIGINAL_MAIN+'; '+defs+'\n'+expr],{input:typeof input==="string"?input:JSON.stringify(input),encoding:"utf8",timeout:10000}).status;
}
test("992 adoption refuses original live window, syntax is valid, no auto promotion or paid actions",()=>{
 assert.equal(spawnSync("bash",["-n",file]).status,0);
 assert.notEqual(guard("original_closed "+(ORIGINAL_CLOSE/1000-1)),0);
 assert.equal(guard("original_closed "+ORIGINAL_CLOSE/1000),0);
 assert.doesNotMatch(src,/gh pr ready|--admin|--auto\b|gh workflow run|secret set|INSTALL_OWNER|COMMISSION_AND_ARM/);
 assert.match(src,/candidate_ok "\$H"[\s\S]*retire_mode="\$\(retirement_mode "\$DISPOSITION"\)"[\s\S]*node "\$D\/retire\.mjs" "\$retire_mode"[\s\S]*original_disposition_ok "\$DISPOSITION"[\s\S]*gh pr merge 992/);
 assert.doesNotMatch(src,/INSPECT_ORIGINAL_DAY8_RETIREMENT/);
 assert.equal((src.match(/node "\$D\/retire\.mjs"/g)||[]).length,1);
 const retirement=src.slice(src.indexOf("stage=RETIRE_ORIGINAL"),src.indexOf("stage=FINAL_MERGE_GUARD"));
 assert.match(retirement,/node "\$D\/retire\.mjs" "\$retire_mode"[\s\S]*original_disposition_ok "\$DISPOSITION"/);
 assert.doesNotMatch(retirement,/\n\s*retired\s*\n/);
 const finalGuard=src.slice(src.indexOf("stage=FINAL_MERGE_GUARD"),src.indexOf("stage=TARGET_MERGE"));
 assert.match(finalGuard,/task_ok[\s\S]*VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION[\s\S]*quiet\s*\n\s*retired\s*\n[\s\S]*ci_review/);
 assert.match(src,/VERIFY_PAUSED_RECOVERY_INVARIANTS[\s\S]*all_pins write/);
});
test("exact 13 applicable CI paths including segmented PG16 and genuine review for the independent mode",()=>{
 const paths=[...defs.matchAll(/"(\.github\/workflows\/[^"]+\.yml)"/g)].map(m=>m[1]);assert.equal(paths.length,13);
 const data={total_count:paths.length,workflow_runs:paths.map(path=>({path,head_sha:head,event:"pull_request",status:"completed",conclusion:"success",run_attempt:1}))};
 assert.equal(guard("ci_ok "+head,data),0);
 for(const change of [x=>x.workflow_runs[0].conclusion="failure",x=>x.workflow_runs[0].path=x.workflow_runs[1].path,x=>x.workflow_runs[0].head_sha=merged,x=>x.total_count=paths.length-1]){
  const x=structuredClone(data);change(x);assert.notEqual(guard("ci_ok "+head,x),0);
 }
 const review={id:1,state:"APPROVED",commit_id:head,user:{login:"independent-human",type:"User"}};
 assert.equal(guard("review_ok "+head+" HKcode22",[[review]]),0);
 assert.notEqual(guard("review_ok "+head+" HKcode22",{reviews:[review]}),0);
 assert.notEqual(guard("review_ok "+head+" HKcode22",[review]),0);
 for(const rows of [[],[[{...review,user:{login:"HKcode22",type:"User"}}]],[[{...review,user:{login:"bot",type:"Bot"}}]],[[{...review,commit_id:merged}]],[[review,{...review,id:2,state:"CHANGES_REQUESTED"}]]])assert.notEqual(guard("review_ok "+head+" HKcode22",rows),0);
});
test("exact candidate and merged tree support recovery only from original base; draft and auto merge refuse",()=>{
 const p={number:992,state:"open",merged:false,draft:false,auto_merge:null,mergeable:true,head:{sha:head,repo},base:{sha:ORIGINAL_MAIN,ref:"main",repo}};
 assert.equal(guard("candidate_ok "+head,p),0);
 for(const q of [{...p,draft:true},{...p,auto_merge:{}},{...p,base:{...p.base,sha:merged}},{...p,head:{sha:head,repo:{full_name:"fork/repo"}}}])assert.notEqual(guard("candidate_ok "+head,q),0);
 assert.equal(guard("merged_pr_ok "+head+" "+merged,{...p,state:"closed",merged:true,merge_commit_sha:merged}),0);
 const c={tree:{sha:tree},parents:[{sha:ORIGINAL_MAIN},{sha:head}]};
 assert.equal(guard("merged_tree_ok "+head+" "+tree,c),0);
 for(const x of [{...c,parents:[{sha:head}]},{...c,tree:{sha:merged}},{...c,parents:[{sha:merged},{sha:head}]}])assert.notEqual(guard("merged_tree_ok "+head+" "+tree,x),0);
});
test("only exact retired hosted route and paused ordinary routes may adopt; old/new existing pins only",()=>{
 const values={P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:"0",P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA:ORIGINAL_MAIN,P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:ORIGINAL_MAIN,P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:ORIGINAL_MAIN+":"+ORIGINAL_MAIN,P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256:"0f6b1171d35123dabd87978a4cfe297895ff60b590a8935de4f734fbc6a1d087",P6_PRIVATE_SOURCE_PARENT_RO_ENABLED:"false",P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false"};
 const rows=x=>Object.entries(x).map(([name,value])=>({name,value}));
 assert.equal(guard("retired_ok repo",rows(values)),0);
 assert.equal(guard("retired_ok env",[]),0);
 for(const [k,v] of [["P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED","1"],["P6_PRIVATE_SOURCE_PARENT_RO_ENABLED","true"],["P6_PRIVATE_POST_PARENT_ENABLED","true"],["P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA",merged]])assert.notEqual(guard("retired_ok repo",rows({...values,[k]:v})),0);
 assert.notEqual(guard("retired_ok env",rows({P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:"0"})),0);
 assert.equal(guard("pin_allowed "+ORIGINAL_MAIN+" "+ORIGINAL_MAIN+" "+merged+" repo"),0);
 assert.equal(guard("pin_allowed "+merged+" "+ORIGINAL_MAIN+" "+merged+" repo"),0);
 assert.equal(guard("pin_allowed __ABSENT__ "+ORIGINAL_MAIN+" "+merged+" env"),0);
 assert.notEqual(guard("pin_allowed __ABSENT__ "+ORIGINAL_MAIN+" "+merged+" repo"),0);
 assert.notEqual(guard("pin_allowed "+head+" "+ORIGINAL_MAIN+" "+merged+" repo"),0);
 assert.notEqual(guard("rows_ok",[{total_count:2,variables:[{name:"a",value:"1"}]}]),0);
});
test("actual PRE/STOP guard accepts terminal history, not a missing or ambiguous task",()=>{
 const s={status:"P6_SOURCE_RESERVATION_AND_STOP_READONLY",at:"2026-12-03T09:00:00Z",unresolvedStops:0,providerCalls:0,productionWrites:0};
 const t={status:"P6_PRIVATE_PACKET_AND_PRE_TASK_CUSTODY_READONLY",at:s.at,providerCalls:0,productionWrites:0,tasks:[{horizon:"T-24h",state:"VERIFIED_ON_TIME",tasks:4,tasks_with_snapshot_ref:4,linked_cutoff_safe_verified:4}]};
 const records=(a,b)=>JSON.stringify(a)+"\n"+JSON.stringify(b)+"\n";
 assert.equal(guard("task_ok",records(s,t)),0);
 assert.notEqual(guard("task_ok",records({...s,unresolvedStops:1},t)),0);
 assert.notEqual(guard("task_ok",records(s,{...t,tasks:[{...t.tasks[0],state:"RUNNING"}]})),0);
});

test("explicit owner-only 992 authority is exact, nonpaid, and not an independent review",()=>{
 const p={number:992,state:"open",merged:false,user:{login:"HKcode22"},head:{sha:head,repo},base:{ref:"main",repo}};
 assert.equal(guard("owner_release_ok "+head+" HKcode22",p),0);
 assert.equal(guard("owner_release_ok "+head+" HKcode22",{...p,state:"closed",merged:true}),0);
 for(const q of [{...p,number:990},{...p,user:{login:"other"}},{...p,head:{sha:merged,repo}},{...p,head:{sha:head,repo:{full_name:"fork/repo"}}},{...p,base:{ref:"other",repo}}])assert.notEqual(guard("owner_release_ok "+head+" HKcode22",q),0);
 assert.notEqual(guard("owner_release_ok "+head+" other",p),0);
 assert.match(src,/ADOPT_OWNER_APPROVED_RETIRED_992\) AUTHORITY=OWNER_APPROVED_NONPAID_992/);
 assert.match(src,/ADOPT_OWNER_APPROVED_RETIRED_992_UNRESOLVED_NO_REPLAY\) AUTHORITY=OWNER_APPROVED_NONPAID_992; DISPOSITION=UNRESOLVED_NO_REPLAY/);
 assert.match(src,/ci_ok "\$H"[\s\S]*owner_release_ok "\$H"[\s\S]*review_ok "\$H"/);
 assert.match(src,/independentEngineeringReview=false/);
});
test("one existing retirement call yields distinct terminal and explicit unresolved receipts",()=>{
 const x={status:"ORIGINAL_DAY8_RETIRED_NO_REPLAY",disposition:"RETIRE_ORIGINAL_DAY8_TERMINAL",hostedEnabled:false,originalPolicyAndCustodyPreserved:true,ordinaryPhase6Paused:true,phase6PaidGo:false,allOriginalOperationsAndSettlements:true,scientificAcceptance:false,unresolvedStops:0,providerCalls:0,databaseWrites:0,variableWrites:3};
 assert.equal(guard("original_disposition_ok TERMINAL_COMPLETE",x),0);
 assert.equal(guard("original_disposition_ok TERMINAL_COMPLETE",{...x,variableWrites:0}),0);
 assert.notEqual(guard("original_disposition_ok TERMINAL_COMPLETE",{...x,allOriginalOperationsAndSettlements:false}),0);
 const u={...x,disposition:"RETIRE_ORIGINAL_DAY8_UNRESOLVED_NO_REPLAY",allOriginalOperationsAndSettlements:false};
 assert.equal(guard("original_disposition_ok UNRESOLVED_NO_REPLAY",u),0);
 assert.notEqual(guard("original_disposition_ok TERMINAL_COMPLETE",u),0);
 assert.notEqual(guard("original_disposition_ok UNRESOLVED_NO_REPLAY",x),0);
 for(const y of [{...u,hostedEnabled:true},{...u,originalPolicyAndCustodyPreserved:false},{...u,ordinaryPhase6Paused:false},{...u,phase6PaidGo:true},{...u,scientificAcceptance:true},{...u,unresolvedStops:1},{...u,providerCalls:1},{...u,databaseWrites:1},{...u,variableWrites:4},{...u,variableWrites:0.5},{...u,allOriginalOperationsAndSettlements:undefined},{...u,status:"ORIGINAL_WINDOWS_EXPIRED_CUSTODY_INSPECTED_NO_REPLAY"}]){
  assert.notEqual(guard("original_disposition_ok UNRESOLVED_NO_REPLAY",y),0);
 }
 assert.notEqual(guard("original_disposition_ok UNKNOWN",x),0);
 assert.equal(guard('test "$(retirement_mode TERMINAL_COMPLETE)" = RETIRE_ORIGINAL_DAY8_TERMINAL'),0);
 assert.equal(guard('test "$(retirement_mode UNRESOLVED_NO_REPLAY)" = RETIRE_ORIGINAL_DAY8_UNRESOLVED_NO_REPLAY'),0);
 assert.notEqual(guard("retirement_mode UNKNOWN"),0);
});


test("early unused disposition is explicit, independently time-bounded and receipt checked",()=>{
 const deadline=EARLY_RETIREMENT_DEADLINE/1000;
 assert.equal(guard("adoption_clock_ok EARLY_UNUSED_NO_REPLAY "+(deadline-1)),0);
 assert.notEqual(guard("adoption_clock_ok EARLY_UNUSED_NO_REPLAY "+deadline),0);
 assert.notEqual(guard("adoption_clock_ok TERMINAL_COMPLETE "+(deadline-1)),0);
 assert.equal(guard("adoption_clock_ok TERMINAL_COMPLETE "+ORIGINAL_CLOSE/1000),0);
 assert.match(src,/ADOPT_OWNER_APPROVED_UNUSED_DAY8_EARLY_NO_REPLAY\) AUTHORITY=OWNER_APPROVED_NONPAID_992; DISPOSITION=EARLY_UNUSED_NO_REPLAY/);
 assert.match(src,/adoption_clock_ok "\$DISPOSITION" "\$\(date -u \+%s\)" \|\| hold ORIGINAL_WINDOW_OPEN\n stage=TARGET_MERGE/);
 assert.equal(guard('test "$(retirement_mode EARLY_UNUSED_NO_REPLAY)" = RETIRE_ORIGINAL_DAY8_UNUSED_EARLY_NO_REPLAY'),0);
 const x={status:"ORIGINAL_DAY8_RETIRED_NO_REPLAY",disposition:"RETIRE_ORIGINAL_DAY8_UNUSED_EARLY_NO_REPLAY",earlyUnusedVerified:true,
  custodyRows:0,settlementRows:0,acknowledgedChildren:0,unused:{source_attempts_day8_or_unbound:0,prearms_day8_or_unbound:0,originals_day8_or_unbound:0,other_rest_reservations_entire_manifest:0},
  hostedEnabled:false,originalPolicyAndCustodyPreserved:true,ordinaryPhase6Paused:true,phase6PaidGo:false,
  allOriginalOperationsAndSettlements:false,scientificAcceptance:false,unresolvedStops:0,providerCalls:0,databaseWrites:0,variableWrites:3};
 assert.equal(guard("original_disposition_ok EARLY_UNUSED_NO_REPLAY",x),0);
 for(const y of [{...x,earlyUnusedVerified:false},{...x,unused:{}},{...x,unused:{...x.unused,prearms_day8_or_unbound:1}},
  {...x,custodyRows:1},{...x,settlementRows:1},{...x,acknowledgedChildren:1},{...x,allOriginalOperationsAndSettlements:true},{...x,hostedEnabled:true},{...x,unresolvedStops:1}])
  assert.notEqual(guard("original_disposition_ok EARLY_UNUSED_NO_REPLAY",y),0);
});
