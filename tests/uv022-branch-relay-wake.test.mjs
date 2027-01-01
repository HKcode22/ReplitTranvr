import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {BRANCH_WAKE_CONFIRM,protectedBranchWakeHostApproved,
 selectIndependentBranchWakeModes,dispatchIndependentBranchWake,branchWakeExitCode}
 from "../scripts/uv022-branch-relay-wake.mjs";
const code="a".repeat(40),daily=createHash("sha256").update("signed-day").digest("hex");
const r="https://api.github.com/repos/HKcode22/ReplitTranvr";
const env=()=>({
 GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
 GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",
 GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@refs/heads/phase6b/uv022-clean-restart",
 GITHUB_JOB:"protected-branch-one-wake-dispatch",GITHUB_EVENT_NAME:"workflow_dispatch",
 GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"50789542566",GITHUB_SHA:code,
 UV022_BRANCH_WAKE_CONFIRM:BRANCH_WAKE_CONFIRM,
 UV022_BRANCH_WAKE_DISPATCH_TOKEN:"synthetic-only-test-token-1234",
 ADB_AUTO_COLLECT:"0",
 V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",
 P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",
 V39_PHASE6_PROCESS_ARMED:"1",V39_P5_APPROVED_CODE_SHA:code,
 V39_P5_SOURCE_OWNER_APPROVED:"1",V39_P5_SEVEN_REST_BUDGET_SIGNED:"1",
 V39_P5_SOURCE_DB_ROLE_REVIEWED:"1",
 P5_CD_GH_PRE_APPROVED_CODE_SHA:code,P5_CD_GH_PRE_ARMED:"1",
 P5_CD_GH_PRE_STOP:"0",P5_CD_GH_PRE_MODE:"PHASE6_APPROVED",
 P5_CD_GH_PREPARE_ARMED:"1",P5_CD_GH_PREPARE_PRIVATE_DAY_APPROVED:"1",
 P6_PRIVATE_LATER_ENROLL_ENABLED:"1",P6_NONPAID_DAILY_POLICY_SHA256:daily
});
const mock=(codeNow=code,response=(n)=>n)=>{
 const requests=[];let next=100001;
 const fetcher=async(url,args)=>{
  requests.push({url,method:args.method,body:args.body});
  if(args.method==="GET")return Response.json({object:{sha:codeNow}});
  const p=JSON.parse(args.body);
  assert.equal(url,r+"/actions/workflows/phase6-private-transport-two-login-readonly-manual.yml/dispatches");
  assert.equal(p.ref,"phase6b/uv022-clean-restart");
  assert.equal(p.return_run_details,true);
  assert.deepEqual(Object.keys(p.inputs).sort(),["approved_main_sha","confirm"]);
  assert.equal(p.inputs.approved_main_sha,"UV022_BRANCH_ONLY_NO_MAIN_APPROVAL");
  assert(!/SECRET|private|token/i.test(args.body));
  const n=next++;
  const answer=response(n,p.inputs.confirm);
  return answer===null?new Response(null,{status:204}):Response.json({
   workflow_run_id:answer,
   run_url:r+"/actions/runs/"+answer,
   html_url:"https://github.com/HKcode22/ReplitTranvr/actions/runs/"+answer
  });
 };
 return {fetcher,requests};
};
test("I450/T446 existing clock can hand off SOURCE batch, independent PREPARE and T6/T90 to clean branch without new scheduler",async()=>{
 const x=env(),m=mock();
 assert.equal(protectedBranchWakeHostApproved(x,code),true);
 assert.deepEqual(selectIndependentBranchWakeModes(x,code).map(z=>z.lane),
  ["SOURCE_BATCH","PREPARE","PRE"]);
 const out=await dispatchIndependentBranchWake(x,code,{fetcher:m.fetcher});
 assert.equal(out.status,"BRANCH_WAKE_CHILD_DISPATCH_ACK_ONLY_NOT_COLLECTION");
 assert.equal(out.selected,3);assert.equal(out.acknowledged,3);
 assert.equal(out.providerCalls,0);assert.equal(out.databaseWrites,0);
 assert.equal(out.paidGo,false);assert.equal(branchWakeExitCode(out),0);
 assert.equal(m.requests.filter(z=>z.method==="GET").length,1);
 assert.equal(m.requests.filter(z=>z.method==="POST").length,3);
 const sent=m.requests.filter(z=>z.method==="POST").map(z=>JSON.parse(z.body).inputs.confirm);
 assert.deepEqual(sent,[
  "UV022_DISPATCH_UP_TO_FOUR_SIGNED_SOURCE_NO_PROVIDER",
  "UV022_ENROLL_DUE_CURRENT_SIGNED_LATER_NO_PROVIDER",
  "UV022_RUN_SIGNED_T6_T90_PRE_NO_PROVIDER"]);
 assert(!JSON.stringify(out).includes(x.UV022_BRANCH_WAKE_DISPATCH_TOKEN));
});
test("I450/T446 paid SRC disarmed does not block independently signed nonpaid PRE or PREPARE",async()=>{
 const x=env();
 x.V39_PHASE6_PROCESS_ARMED="0";
 x.P6_INDEPENDENT_NONPAID_PRE_APPROVAL="v39.nonpaid-pre-preservation.v1:"+code+":"+daily;
 assert.deepEqual(selectIndependentBranchWakeModes(x,code).map(z=>z.lane),["PREPARE","PRE"]);
 const m=mock(),out=await dispatchIndependentBranchWake(x,code,{fetcher:m.fetcher});
 assert.equal(out.selected,2);assert.equal(out.unknown,0);
 x.P5_CD_GH_PRE_STOP="1";
 assert.deepEqual(selectIndependentBranchWakeModes(x,code),[]);
 const no=await dispatchIndependentBranchWake(x,code,{fetcher:m.fetcher});
 assert.equal(no.status,"BRANCH_WAKE_NO_ENABLED_CHILDREN_NO_GO");
 assert.equal(branchWakeExitCode(no),0);
 assert.equal(m.requests.length,3,"nonpaid stop must make no new request");
});
test("I450/T446 lane approvals are independent and each critical arm is not silently inherited",()=>{
 const x=env();
 for(const key of ["V39_P5_SEVEN_REST_BUDGET_SIGNED","V39_P5_SOURCE_OWNER_APPROVED",
 "V39_P5_SOURCE_DB_ROLE_REVIEWED","V39_P5_APPROVED_CODE_SHA"]){
  assert.deepEqual(selectIndependentBranchWakeModes({...x,[key]:"0"},code).map(y=>y.lane),["PREPARE","PRE"],key);
 }
 for(const key of ["P5_CD_GH_PRE_ARMED","P5_CD_GH_PRE_STOP","P5_CD_GH_PRE_APPROVED_CODE_SHA"]){
  const value=key==="P5_CD_GH_PRE_STOP"?"1":"0";
  assert.deepEqual(selectIndependentBranchWakeModes({...x,[key]:value},code).map(y=>y.lane),["SOURCE_BATCH"],key);
 }
 assert.deepEqual(selectIndependentBranchWakeModes({...x,V39_PHASE5_SOURCE_RIGHTS_APPROVED:"0"},code),[]);
});
test("I450/T446 wrong actor, code, token, TLS, secret or broad database are blocked BEFORE GitHub API",async()=>{
 for(const [key,value] of [
  ["GITHUB_REF","refs/heads/main"],["GITHUB_WORKFLOW_REF","other"],
  ["GITHUB_JOB","protected-branch-current-later-pre"],
  ["GITHUB_EVENT_NAME","schedule"],["GITHUB_RUN_ATTEMPT","2"],
  ["GITHUB_SHA","b".repeat(40)],["UV022_BRANCH_WAKE_CONFIRM","wrong"],
  ["UV022_BRANCH_WAKE_DISPATCH_TOKEN",""],["ADB_AUTO_COLLECT","1"],
  ["AERODATABOX_API_KEY","secret"],["DATABASE_URL","postgresql://invalid"],
  ["V39_P5_SOURCE_DATABASE_URL","restricted"],["GITHUB_TOKEN","token"],
  ["NODE_TLS_REJECT_UNAUTHORIZED","0"]]){
  const x={...env(),[key]:value};
  assert.equal(protectedBranchWakeHostApproved(x,code),false,key);
  const m=mock();
  await assert.rejects(dispatchIndependentBranchWake(x,code,{fetcher:m.fetcher}),/HOST_NO_GO/,key);
  assert.equal(m.requests.length,0,key);
 }
});
test("I450/T446 branch code drift and unknown GET never dispatch",async()=>{
 const x=env();
 const drift=mock("b".repeat(40));
 await assert.rejects(dispatchIndependentBranchWake(x,code,{fetcher:drift.fetcher}),/CODE_OR_SCOPE_DRIFT_NO_DISPATCH/);
 assert.equal(drift.requests.length,1);
 const outage=mock();
 const broken=async(url,init)=>{
  if(init.method==="GET")throw Error("read unavailable");
  return outage.fetcher(url,init);
 };
 await assert.rejects(dispatchIndependentBranchWake(x,code,{fetcher:broken}),/CODE_OR_SCOPE_DRIFT_NO_DISPATCH/);
 assert.equal(outage.requests.length,0);
});
test("I450/T446 ambiguous child ACK remains red; no extra POST, no secret exposure",async()=>{
 const x=env();const m=mock(code,(n,confirm)=>
  confirm==="UV022_ENROLL_DUE_CURRENT_SIGNED_LATER_NO_PROVIDER"?null:n);
 const out=await dispatchIndependentBranchWake(x,code,{fetcher:m.fetcher});
 assert.equal(out.status,"BRANCH_WAKE_CHILD_ACK_UNKNOWN_NO_REPLAY");
 assert.equal(out.selected,3);assert.equal(out.acknowledged,2);
 assert.equal(out.unknown,1);assert.equal(branchWakeExitCode(out),2);
 assert.equal(m.requests.filter(z=>z.method==="POST").length,3);
 assert(!JSON.stringify(out).includes(x.UV022_BRANCH_WAKE_DISPATCH_TOKEN));
});
test("I450/T446 branch owner uses existing registered workflow only; full-main overlay remains unchanged",()=>{
 const path=".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml";
 const s=readFileSync(path,"utf8");
 if(!s.includes("name: UV022 clean-branch scoped operations (STOP DEFAULT)")){
  assert.match(s,/name: Phase6 autonomous GitHub controller heartbeat/);return;
 }
 assert.match(s,/protected-branch-one-wake-dispatch:/);
 const part=s.split("\n  protected-branch-one-wake-dispatch:")[1].split("\n  protected-branch-detached-post-acquire:")[0];
 assert.match(part,/inputs.confirm == 'UV022_BRANCH_ONE_WAKE_NO_PROVIDER'/);
 // The relay root is deliberately unprivileged. A protected environment
 // branch policy must continue to guard the actual SOURCE/PREPARE/PRE/POST
 // children, not a zero-provider GitHub dispatch intent coordinator.
 assert.doesNotMatch(part,/environment: phase6-protected-runtime/);
 assert.doesNotMatch(part,/secrets\./);
 assert.match(part,/UV022_BRANCH_WAKE_INTENT_ONLY: '1'/);
 assert.match(part,/actions: write/);
 assert.match(part,/node scripts\/uv022-branch-relay-wake\.mjs --once/);
 assert.match(part,/UV022_BRANCH_WAKE_DISPATCH_TOKEN: \$\{\{ github\.token \}\}/);
 assert.doesNotMatch(part,/secrets\.AERODATABOX_API_KEY|secrets\.DATABASE_URL|secrets\.V39_P5_SOURCE_DATABASE_URL/);
 assert.doesNotMatch(s,/^\s*schedule:|^\s*cron:/m);
});

test("I451 T447 independent signed POST recovery does not veto source or PRE",async()=>{
 const x={...env(),P6_PHASE7_POST_RECOVERY_APPROVED:"1",
  P6_PRIVATE_POST_STORED_REVIEW_APPROVED:"1",
  P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"1",
  V39_P5_POST_APPROVED_CODE_SHA:code,
  UV022_POST_RECOVERY_REFERENCES_SHA256:daily};
 assert.deepEqual(selectIndependentBranchWakeModes(x,code).map(z=>z.lane),
  ["SOURCE_BATCH","PREPARE","PRE","POST_RECOVER"]);
 const m=mock(),out=await dispatchIndependentBranchWake(x,code,{fetcher:m.fetcher});
 assert.equal(out.selected,4);assert.equal(out.unknown,0);assert.equal(branchWakeExitCode(out),0);
 assert.equal(JSON.parse(m.requests.at(-1).body).inputs.confirm,
  "UV022_RECOVER_SIGNED_DETACHED_POST_NO_PROVIDER");
 x.V39_PHASE6_PROCESS_ARMED="0";x.P5_CD_GH_PRE_STOP="1";
 assert.deepEqual(selectIndependentBranchWakeModes(x,code).map(z=>z.lane),["POST_RECOVER"]);
 x.P6_PHASE7_POST_RECOVERY_APPROVED="0";
 assert.deepEqual(selectIndependentBranchWakeModes(x,code),[]);
});
test("I451 T447 absent or malformed external POST locator never dispatches unreviewed route",()=>{
 const x={...env(),P6_PHASE7_POST_RECOVERY_APPROVED:"1",
  P6_PRIVATE_POST_STORED_REVIEW_APPROVED:"1",
  P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"1",
  V39_P5_POST_APPROVED_CODE_SHA:code,UV022_POST_RECOVERY_REFERENCES_SHA256:"bad"};
 assert.equal(selectIndependentBranchWakeModes(x,code).length,3);
 x.UV022_POST_RECOVERY_REFERENCES_SHA256=daily;
 x.V39_P5_POST_APPROVED_CODE_SHA="b".repeat(40);
 assert.equal(selectIndependentBranchWakeModes(x,code).length,3);
});

test("T457: unprivileged existing relay coordinator proposes only existing child intents, not paid GO",async()=>{
 const x=env();
 for(const k of [
  "V39_P5_APPROVED_CODE_SHA","V39_P5_SOURCE_OWNER_APPROVED",
  "V39_P5_SOURCE_DB_ROLE_REVIEWED","V39_P5_SEVEN_REST_BUDGET_SIGNED",
  "V39_PHASE6_PROCESS_ARMED","V39_PHASE5_FREEZE_SIGNED",
  "V39_PHASE5_SOURCE_RIGHTS_APPROVED",
  "P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED",
  "P5_CD_GH_PRE_APPROVED_CODE_SHA","P5_CD_GH_PRE_ARMED",
  "P5_CD_GH_PRE_STOP","P5_CD_GH_PRE_MODE",
  "P5_CD_GH_PREPARE_ARMED","P5_CD_GH_PREPARE_PRIVATE_DAY_APPROVED",
  "P6_PRIVATE_LATER_ENROLL_ENABLED","P6_NONPAID_DAILY_POLICY_SHA256"
 ])delete x[k];
 x.UV022_BRANCH_WAKE_INTENT_ONLY="1";
 assert.equal(protectedBranchWakeHostApproved(x,code),true);
 const lanes=selectIndependentBranchWakeModes(x,code);
 assert.deepEqual(lanes.map(y=>y.lane),["DRAW","SOURCE_DAY","SOURCE_BATCH","LATER_RECORDS","PREPARE","PRE"]);
 const m=mock(),result=await dispatchIndependentBranchWake(x,code,{fetcher:m.fetcher});
 assert.equal(result.status,"BRANCH_WAKE_CHILD_DISPATCH_ACK_ONLY_NOT_COLLECTION");
 assert.equal(result.paidGo,false);assert.equal(result.databaseWrites,0);
 assert.equal(result.providerCalls,0);assert.equal(result.acknowledged,6);
 assert.equal(m.requests.filter(y=>y.method==="POST").length,6);
 assert.doesNotMatch(JSON.stringify(result),/secret|postgresql|original|signed-wire/i);
});
test("T457: an accidental privileged approval or signer in the unprivileged relay coordinator blocks API use",async()=>{
 const x=env();
 for(const k of Object.keys(x))if(/^(V39_|P6_|P5_CD_GH_)/.test(k))delete x[k];
 x.UV022_BRANCH_WAKE_INTENT_ONLY="1";
 for(const [key,value] of [
  ["V39_PHASE6_PROCESS_ARMED","1"],
  ["V39_P5_APPROVED_CODE_SHA",code],
  ["P6_INDEPENDENT_NONPAID_PRE_APPROVAL","review"],
  ["P6_PHASE7_POST_RECOVERY_APPROVED","1"],
  ["P5_CD_GH_PRE_STOP","0"],
  ["UV022_POST_RECOVERY_REFERENCES_SHA256",daily],
  ["AERODATABOX_API_KEY","disallowed"],
  ["DATABASE_URL","postgresql://not-allowed"],
  ["NODE_TLS_REJECT_UNAUTHORIZED","0"]
 ]){
  const y={...x,[key]:value};
  const m=mock();
  assert.equal(protectedBranchWakeHostApproved(y,code),false,key);
  await assert.rejects(dispatchIndependentBranchWake(y,code,{fetcher:m.fetcher}),/HOST_NO_GO/,key);
  assert.equal(m.requests.length,0,key);
 }
});
test("T457: actual branch root has no environment, secrets, provider or SQL; children keep protected role boundary",()=>{
 const s=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 if(!s.includes("name: UV022 clean-branch scoped operations (STOP DEFAULT)"))return;
 const root=s.split("\n  protected-branch-one-wake-dispatch:")[1]
  .split("\n  protected-branch-detached-post-acquire:")[0];
 assert.match(root,/UV022_BRANCH_WAKE_INTENT_ONLY: '1'/);
 assert.match(root,/UV022_BRANCH_WAKE_DISPATCH_TOKEN: \$\{\{ github\.token \}\}/);
 assert.match(root,/actions: write/);
 assert.doesNotMatch(root,/\benvironment:|secrets\.|npx prisma|AERODATABOX_API_KEY: \$\{\{|DATABASE_URL: \$\{\{/);
 const protectedChild=s.split("\n  protected-branch-signed-source-one-get:")[1]
  .split("\n  protected-branch-current-pre-enrollment:")[0];
 assert.match(protectedChild,/environment: phase6-protected-runtime/);
 assert.match(protectedChild,/V39_P5_SEVEN_REST_BUDGET_SIGNED: \$\{\{ secrets\./);
 const protectedPre=s.split("\n  protected-branch-current-later-pre:")[1]
  .split("\n  protected-branch-one-wake-dispatch:")[0];
 assert.match(protectedPre,/environment: phase6-protected-runtime/);
 assert.doesNotMatch(root,/set -x/);
});


test("S109 registered manual-only workflow host admits the same pinned branch one-wake, never main",()=>{
 const e=env();
 e.GITHUB_WORKFLOW_REF="HKcode22/ReplitTranvr/.github/workflows/phase6-private-transport-two-login-readonly-manual.yml@refs/heads/phase6b/uv022-clean-restart";
 assert.equal(protectedBranchWakeHostApproved(e,code),true);
 assert.equal(protectedBranchWakeHostApproved({...e,GITHUB_REF:"refs/heads/main"},code),false);
});

test("intent-only root defaults off; explicit selector adds one POST intent, no root route secrets",async()=>{const x=env();for(const k of Object.keys(x))if(k.startsWith("V39_")||k.startsWith("P5_")||k.startsWith("P6_"))delete x[k];x.UV022_BRANCH_WAKE_INTENT_ONLY="1";assert.deepEqual(selectIndependentBranchWakeModes(x,code).map(v=>v.lane),["DRAW","SOURCE_DAY","SOURCE_BATCH","LATER_RECORDS","PREPARE","PRE"]);x.UV022_POST_LIFECYCLE_INTENT_ENABLED="1";assert.deepEqual(selectIndependentBranchWakeModes(x,code).map(v=>v.lane),["DRAW","SOURCE_DAY","SOURCE_BATCH","LATER_RECORDS","PREPARE","PRE","POST_LIFECYCLE"]);const m=mock(),out=await dispatchIndependentBranchWake(x,code,{fetcher:m.fetcher});assert.equal(out.selected,7);assert.equal(out.acknowledged,7);assert.equal(out.paidGo,false);assert.equal(protectedBranchWakeHostApproved({...x,UV022_POST_REVIEWED_ROUTE_BASE64:"must-not-project"},code),false);});

test("S166 independently enabled nonpaid POST settlement remains scheduled without paid lifecycle; no duplicate intent",async()=>{
 const x=env();for(const k of Object.keys(x))if(k.startsWith("V39_")||k.startsWith("P5_")||k.startsWith("P6_"))delete x[k];
 x.UV022_BRANCH_WAKE_INTENT_ONLY="1";x.UV022_POST_SETTLEMENT_INTENT_ENABLED="1";
 const selected=selectIndependentBranchWakeModes(x,code);
 assert.deepEqual(selected.map(v=>v.lane),["DRAW","SOURCE_DAY","SOURCE_BATCH","LATER_RECORDS","PREPARE","PRE","POST_SETTLE"]);
 assert.equal(selected[6].confirm,"UV022_SETTLE_SIGNED_DETACHED_POST_NO_PROVIDER");
 const m=mock(),out=await dispatchIndependentBranchWake(x,code,{fetcher:m.fetcher});
 assert.equal(out.selected,7);assert.equal(out.acknowledged,7);assert.equal(out.paidGo,false);assert.equal(branchWakeExitCode(out),0);
 x.UV022_POST_LIFECYCLE_INTENT_ENABLED="1";
 assert.deepEqual(selectIndependentBranchWakeModes(x,code).map(v=>v.lane),["DRAW","SOURCE_DAY","SOURCE_BATCH","LATER_RECORDS","PREPARE","PRE","POST_LIFECYCLE"]);
 x.UV022_POST_SETTLEMENT_INTENT_ENABLED="0";x.UV022_POST_LIFECYCLE_INTENT_ENABLED="0";
 assert.equal(selectIndependentBranchWakeModes(x,code).length,6);
});

test("G14/G17: independently enabled PRE attestation intent composes with existing POST and retains root isolation",async()=>{
 const x=env();for(const k of Object.keys(x))if(/^(V39_|P5_|P6_)/.test(k))delete x[k];
 x.UV022_BRANCH_WAKE_INTENT_ONLY="1";x.UV022_POST_SETTLEMENT_INTENT_ENABLED="1";
 assert.deepEqual(selectIndependentBranchWakeModes(x,code).map(z=>z.lane),["DRAW","SOURCE_DAY","SOURCE_BATCH","LATER_RECORDS","PREPARE","PRE","POST_SETTLE"]);
 x.UV022_PRE_ATTESTATION_INTENT_ENABLED="true";
 assert.equal(selectIndependentBranchWakeModes(x,code).length,7);
 x.UV022_PRE_ATTESTATION_INTENT_ENABLED="1";
 assert.deepEqual(selectIndependentBranchWakeModes(x,code).map(z=>z.lane),["DRAW","SOURCE_DAY","SOURCE_BATCH","LATER_RECORDS","PREPARE","PRE","PRE_ATTESTATION","POST_SETTLE"]);
 const m=mock(),out=await dispatchIndependentBranchWake(x,code,{fetcher:m.fetcher});
 assert.equal(out.selected,8);assert.equal(out.acknowledged,8);assert.equal(out.paidGo,false);assert.equal(branchWakeExitCode(out),0);
 assert.equal(m.requests.filter(r=>r.method==="POST").length,8);
 assert.equal(JSON.parse(m.requests.find(r=>r.body?.includes("DETACHED_PRE_ATTESTATION")).body).inputs.confirm,"UV022_RUN_SIGNED_DETACHED_PRE_ATTESTATION_NO_PROVIDER");
 for(const key of ["P6_PHASE7_PRE_ATTESTATION_PRIVATE_KEY_BASE64","P6_PHASE7_POST_SCOPED_DATABASE_URL","UV022_PROTECTED_ROLE_PLAN_BASE64","P6_NEW_RESTRICTED_DSN"]){
  const q=mock();await assert.rejects(dispatchIndependentBranchWake({...x,[key]:"fixture"},code,{fetcher:q.fetcher}),/HOST_NO_GO/);assert.equal(q.requests.length,0);
 }
 const drift=mock();await assert.rejects(dispatchIndependentBranchWake(x,code,{fetcher:async(url,req)=>{const r=await drift.fetcher(url,req);if(req.method==="GET")x.UV022_PRE_ATTESTATION_INTENT_ENABLED="0";return r}}),/CODE_OR_SCOPE_DRIFT_NO_DISPATCH/);
 assert.equal(drift.requests.length,1);
});
test("G14: registered branch job has nonpaid PRE-attestation intent, protected issuer/publisher and no cancellation",()=>{
 const p=".github/workflows/phase6-private-transport-two-login-readonly-manual.yml";
 const text=readFileSync(p,"utf8");
 if(!text.includes("name: UV022 branch-only manual execution (STOP DEFAULT)"))return;
 const root=text.split("\n  protected-branch-one-wake-dispatch:")[1].split("\n  protected-branch-detached-post-acquire:")[0];
 assert.match(root,/UV022_PRE_ATTESTATION_INTENT_ENABLED: \$\{\{ vars\.UV022_PRE_ATTESTATION_INTENT_ENABLED \}\}/);
 assert.doesNotMatch(root,/secrets\.|environment: phase6-protected-runtime/);
 const child=text.split("\n  protected-branch-detached-pre-attestation:")[1].split("\n  protected-branch-existing-actors-readonly:")[0];
 assert.match(child,/cancel-in-progress: false/);assert.match(child,/environment: phase6-protected-runtime/);
 // One looped pass; the wrapper starts sign and publish as separate processes
 // with each other's secrets removed (tested with the settlement composer).
 assert.match(child,/node scripts\/uv022-session-loop\.mjs -- scripts\/uv022-pre-attest-once\.mjs/);
 const wrapper=readFileSync("scripts/uv022-pre-attest-once.mjs","utf8");
 assert.match(wrapper,/"--publish":Object\.freeze\(\[SIGNING_KEY,/);
});
test("intent-only root asks for the day draw unless it is switched off",()=>{
 const x={...env(),UV022_BRANCH_WAKE_INTENT_ONLY:"1"};
 for(const k of Object.keys(x))if(/^(V39_|P5_|P6_)/.test(k)&&k!=="V39_PHASE6_PROCESS_ARMED")delete x[k];
 delete x.V39_PHASE6_PROCESS_ARMED;
 assert.deepEqual(selectIndependentBranchWakeModes(x,code)[0],{lane:"DRAW",confirm:"UV022_DRAW_DUE_DAY_AIRPORTS_NO_PROVIDER"});
 assert.ok(!selectIndependentBranchWakeModes({...x,UV022_DRAW_INTENT_DISABLED:"1"},code).some(v=>v.lane==="DRAW"));
 assert.ok(!selectIndependentBranchWakeModes({...x,UV022_SOURCE_DAY_INTENT_DISABLED:"1"},code).some(v=>v.lane==="SOURCE_DAY"));
});

test("between cycles the wake starts no collection job but still settles collected outcomes",async()=>{
 const x={...env(),UV022_BRANCH_WAKE_INTENT_ONLY:"1",UV022_POST_SETTLEMENT_INTENT_ENABLED:"1"};
 for(const k of Object.keys(x))if(/^(V39_|P5_|P6_)/.test(k))delete x[k];
 const m=mock(),out=await dispatchIndependentBranchWake(x,code,{fetcher:m.fetcher,window:{open:false}});
 assert.deepEqual(out.children.map(c=>c.lane),["POST_SETTLE"]);
 assert.equal(branchWakeExitCode(out),0);
 delete x.UV022_POST_SETTLEMENT_INTENT_ENABLED;
 const quiet=await dispatchIndependentBranchWake(x,code,{fetcher:mock().fetcher,window:{open:false}});
 assert.equal(quiet.selected,0);assert.equal(branchWakeExitCode(quiet),0);
});

test("the free quota check is dispatched only when due, cycle or no cycle",async()=>{
 const x=env();for(const k of Object.keys(x))if(k.startsWith("V39_")||k.startsWith("P5_")||k.startsWith("P6_"))delete x[k];x.UV022_BRANCH_WAKE_INTENT_ONLY="1";
 assert.ok(!selectIndependentBranchWakeModes(x,code).some(v=>v.lane==="BUDGET"));
 assert.ok(selectIndependentBranchWakeModes({...x,UV022_BUDGET_AUDIT_DUE:"1"},code).some(v=>v.confirm==="UV022_AUDIT_PROVIDER_QUOTA_FREE"));
});

test("every lane can be due at once without the wake calling itself failed",async()=>{
 // Cycle 3's rollover would have been the tenth lane against a limit of nine.
 const x=env();for(const k of Object.keys(x))if(/^(V39_|P5_|P6_)/.test(k))delete x[k];
 Object.assign(x,{UV022_BRANCH_WAKE_INTENT_ONLY:"1",UV022_BUDGET_AUDIT_DUE:"1",UV022_HOURLY_WATCH_DUE:"1",UV022_ROLLOVER_INTENT_ENABLED:"1",
  UV022_PRE_ATTESTATION_INTENT_ENABLED:"1",UV022_POST_LIFECYCLE_INTENT_ENABLED:"1"});
 const out=await dispatchIndependentBranchWake(x,code,{fetcher:mock().fetcher});
 assert.equal(out.selected,11);assert.ok(out.children.some(c=>c.lane==="WATCH"));assert.equal(branchWakeExitCode(out),0);
 const quiet=await dispatchIndependentBranchWake(x,code,{fetcher:mock().fetcher,window:{open:false}});
 assert.ok(!quiet.children.some(c=>c.lane==="WATCH"),"no watch between cycles");
});

test("F037: a lane whose dispatch never answers does not delay the other lanes",async()=>{
 const x=env(),m=mock(),release=[];let sent=0;
 const fetcher=async(url,options)=>{
  if(options.method!=="POST")return m.fetcher(url,options);
  // The first lane stays unanswered until every other lane has been sent.
  if(++sent===1){await new Promise(done=>release.push(done))}
  const answer=await m.fetcher(url,options);
  if(sent===3)release.splice(0).forEach(done=>done());
  return answer;
 };
 const out=await dispatchIndependentBranchWake(x,code,{fetcher});
 assert.equal(sent,3);
 assert.equal(out.selected,3);
});

test("F036: no UV022 workflow cancels a run that is already working",async()=>{
 const {readFileSync,readdirSync}=await import("node:fs");
 const dir=new URL("../.github/workflows/",import.meta.url);
 const production=["phase6-private-transport-two-login-readonly-manual.yml","phase6-autonomous-gh-controller-heartbeat-no-provider.yml"];
 for(const name of readdirSync(dir).filter(n=>production.includes(n)||n.startsWith("uv022-live"))){
  assert.doesNotMatch(readFileSync(new URL(name,dir),"utf8"),/cancel-in-progress:\s*true/,name);
 }
});

test("each wake asks for deletion only once it is switched on",()=>{
 const intent={...env(),UV022_BRANCH_WAKE_INTENT_ONLY:"1"};
 for(const k of Object.keys(intent))if(/^(V39_|P5_|P6_)/.test(k))delete intent[k];
 assert.equal(selectIndependentBranchWakeModes(intent,code).some(x=>x.lane==="RETENTION"),false);
 assert.deepEqual(selectIndependentBranchWakeModes({...intent,UV022_BRANCH_RETENTION_APPLY_ENABLED:"1"},code)
  .filter(x=>x.lane==="RETENTION").map(x=>x.confirm),["UV022_APPLY_BRANCH_RETENTION_DUE_ONLY_NO_PROVIDER"]);
});
