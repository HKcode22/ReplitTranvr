import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {protectedBranchSourceBatchHostApproved,chooseBoundedSourceChildren,
 requestSourceChildrenOnce,sourceBatchExitCode} from "../scripts/uv022-branch-source-batch.mjs";

const code="a".repeat(40),digest=i=>"bcdefa0123456789"[i].repeat(64),
 ref="phase6b/uv022-clean-restart";
const env=()=>({
 GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
 GITHUB_REF:"refs/heads/"+ref,
 GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@refs/heads/"+ref,
 GITHUB_JOB:"protected-branch-source-batch-no-provider",
 GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",
 GITHUB_RUN_ID:"50772224444",GITHUB_SHA:code,
 V39_P5_APPROVED_CODE_SHA:code,
 UV022_SOURCE_BATCH_CONFIRM:"UV022_DISPATCH_UP_TO_FOUR_SIGNED_SOURCE_NO_PROVIDER",
 V39_P5_SOURCE_OWNER_APPROVED:"1",P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",
 V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",
 V39_P5_SEVEN_REST_BUDGET_SIGNED:"1",V39_P5_SOURCE_DB_ROLE_REVIEWED:"1",
 V39_PHASE6_PROCESS_ARMED:"1",ADB_AUTO_COLLECT:"0",
 UV022_SOURCE_CHILD_DISPATCH_TOKEN:"fixture-token-not-real-12345"
});
const due=candidates=>({status:"SOURCE_DUE_SELECTION_READ_ONLY",
 selected:candidates.length,providerCalls:0,databaseWrites:0,
 privateCandidates:candidates});
const row=(i,deadline=10000)=>({queryDigestSha256:digest(i),
 runDayIndex:5,plannedStartMs:1000+i,hardLatestMs:deadline,state:"PREPARED"});
test("I441/T438: protected batch caller is scoped to the existing branch and existing paid authorization only, no source provider",()=>{
 assert.equal(protectedBranchSourceBatchHostApproved(env(),code),true);
 for(const [key,value] of [
  ["GITHUB_REF","refs/heads/main"],
  ["GITHUB_WORKFLOW_REF","unexpected"],
  ["GITHUB_JOB","protected-branch-signed-source-one-get"],
  ["GITHUB_EVENT_NAME","schedule"],
  ["GITHUB_RUN_ATTEMPT","2"],
  ["GITHUB_SHA","c".repeat(40)],
  ["V39_P5_APPROVED_CODE_SHA","c".repeat(40)],
  ["V39_P5_SOURCE_OWNER_APPROVED","0"],
  ["V39_PHASE5_SOURCE_RIGHTS_APPROVED","0"],
  ["V39_P5_SEVEN_REST_BUDGET_SIGNED","0"],
  ["V39_PHASE6_PROCESS_ARMED","0"],
  ["V39_P5_SOURCE_DB_ROLE_REVIEWED","0"],
  ["P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED","0"],
  ["UV022_SOURCE_BATCH_CONFIRM","UV022_DUE_SIGNED_SOURCE_ONE_AUTO"],
  ["AERODATABOX_API_KEY","prohibited"],
  ["DATABASE_URL","prohibited"],
  ["GITHUB_TOKEN","prohibited"],
  ["NODE_TLS_REJECT_UNAUTHORIZED","0"]
 ])assert.equal(protectedBranchSourceBatchHostApproved({...env(),[key]:value},code),false,key);
});
test("I441/T438: bounded sorted up-to-four unreserved due digests; zero due is ordinary idle",()=>{
 const rows=[row(0,8000),row(1,3000),row(2,6000),row(3,2000),row(4,2500),row(5,4500)];
 assert.deepEqual(chooseBoundedSourceChildren(due(rows)),[digest(3),digest(4),digest(1),digest(5)]);
 assert.deepEqual(chooseBoundedSourceChildren(due(rows),2),[digest(3),digest(4)]);
 assert.deepEqual(chooseBoundedSourceChildren(due([])),[]);
 for(const bad of [
  {...due(rows),selected:7},
  {...due(rows),providerCalls:1},
  due([row(1),row(1)]),
  due([{...row(1),queryDigestSha256:"invalid"}]),
  due([{...row(1),state:"USED"}]),
  due([{...row(1),hardLatestMs:0}])
 ])assert.throws(()=>chooseBoundedSourceChildren(bad),/UV022_BRANCH_SOURCE/);
 for(const max of [0,5,Infinity,-1,1.2])assert.throws(()=>chooseBoundedSourceChildren(due(rows),max),/PAGE_CAP/);
});
const root="https://api.github.com/repos/HKcode22/ReplitTranvr";
function fixture({drift=false,unknownAt=-1,throwAt=-1}={}){
 let counter=0;const calls=[];
 const fetcher=async(url,init)=>{
  calls.push({url,init});
  if(init.method==="GET"){
   assert.equal(url,root+"/git/ref/heads/"+ref);
   return Response.json({object:{sha:drift?"0".repeat(40):code}});
  }
  assert.equal(url,root+"/actions/workflows/phase6-private-transport-two-login-readonly-manual.yml/dispatches");
  assert.equal(init.method,"POST");assert.equal(init.redirect,"error");
  const body=JSON.parse(init.body);
  assert.equal(body.ref,ref);assert.equal(body.return_run_details,true);
  assert.deepEqual(Object.keys(body.inputs).sort(),["approved_main_sha","confirm"]);
  assert.equal(body.inputs.approved_main_sha,"UV022_BRANCH_ONLY_NO_MAIN_APPROVAL");
  assert.match(body.inputs.confirm,/^UV022_ONE_SIGNED_SOURCE_[a-f0-9]{64}$/);
  const n=counter++;
  if(n===throwAt)throw Error("synthetic lost acknowledgment");
  if(n===unknownAt)return new Response(null,{status:204});
  const id=500000+n;
  return Response.json({workflow_run_id:id,run_url:root+"/actions/runs/"+id,
   html_url:"https://github.com/HKcode22/ReplitTranvr/actions/runs/"+id});
 };
 return {calls,fetcher};
}
test("I441/T438: existing GitHub route creates at most four exact one-signed children and no provider work",async()=>{
 const f=fixture(),children=[digest(0),digest(1),digest(2),digest(3)];
 const r=await requestSourceChildrenOnce({token:"fixture-token-valid-12345",code,digests:children,fetcher:f.fetcher});
 assert.equal(r.status,"SOURCE_BATCH_CHILD_DISPATCH_ACK_ONLY_NOT_COLLECTION");
 assert.deepEqual([r.selected,r.acknowledged,r.unknown],[4,4,0]);
 assert.equal(r.providerCalls,0);assert.equal(r.databaseWrites,0);assert.equal(r.paidGo,false);
 assert.deepEqual(r.childRunIds,[500000,500001,500002,500003]);
 assert.equal(sourceBatchExitCode(r),0);
 assert.equal(f.calls.filter(x=>x.init.method==="POST").length,4);
 const inputs=f.calls.filter(x=>x.init.method==="POST").map(x=>JSON.parse(x.init.body).inputs.confirm);
 assert.deepEqual(inputs,children.map(x=>"UV022_ONE_SIGNED_SOURCE_"+x));
});
test("I441/T438: missing/different HEAD refuses before ANY dispatch, and uncertain ACK never retries",async()=>{
 const f=fixture({drift:true}),kids=[digest(0)];
 await assert.rejects(requestSourceChildrenOnce({token:"valid-token-1234567890",code,digests:kids,fetcher:f.fetcher}),/TARGET_BRANCH_SHA_CHANGED_NO_DISPATCH/);
 assert.equal(f.calls.filter(x=>x.init.method==="POST").length,0);
 const g=fixture({unknownAt:0,throwAt:1});
 const r=await requestSourceChildrenOnce({token:"valid-token-1234567890",code,digests:[digest(0),digest(1),digest(2)],fetcher:g.fetcher});
 assert.equal(r.status,"SOURCE_BATCH_CHILD_ACK_UNKNOWN_NO_REPLAY");
 assert.deepEqual([r.selected,r.acknowledged,r.unknown],[3,1,2]);
 assert.deepEqual(r.childRunIds,[500002]);
 assert.equal(sourceBatchExitCode(r),2);
 assert.equal(g.calls.filter(x=>x.init.method==="POST").length,3);
});
test("I441/T438: no due does not dispatch, and duplicate/invalid child scopes never make a GitHub request",async()=>{
 const f=fixture();
 assert.equal(sourceBatchExitCode(await requestSourceChildrenOnce({
  token:"valid-token-1234567890",code,digests:[],fetcher:f.fetcher})),0);
 assert.equal(f.calls.length,0);
 for(const bad of [[digest(0),digest(0)],["invalid"],Array(5).fill(digest(0))]){
  await assert.rejects(requestSourceChildrenOnce({token:"valid-token-1234567890",code,digests:bad,fetcher:f.fetcher}),/DISPATCH_SCOPE/);
 }
 assert.equal(f.calls.length,0);
});
test("I441/T438: cannot run batch CLI outside exact protected GitHub owner",()=>{
 const r=spawnSync(process.execPath,["scripts/uv022-branch-source-batch.mjs","--once"],{
  encoding:"utf8",env:{PATH:process.env.PATH,HOME:process.env.HOME},timeout:5000});
 assert.equal(r.status,2);assert.equal(r.stdout,"");
 assert.match(r.stderr,/UV022_BRANCH_SOURCE_BATCH_REFUSED_NO_REPLAY/);
});
test("I441/T438: existing registered workflow batch has no cron/paid source credentials and uses protected scoped GitHub token",()=>{
 const s=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 if(!/^name: UV022 clean-branch scoped operations \(STOP DEFAULT\)$/m.test(s))return;
 const chunks=s.split("\n  protected-branch-source-batch-no-provider:\n");
 assert.equal(chunks.length,2);
 const job=chunks[1].split(/\n  [a-z][a-z0-9-]*:\n/)[0];
 assert.match(job,/inputs\.confirm == 'UV022_DISPATCH_UP_TO_FOUR_SIGNED_SOURCE_NO_PROVIDER'/);
 assert.match(job,/environment: phase6-protected-runtime/);
 assert.match(job,/actions: write/);
 assert.match(job,/AERODATABOX_API_KEY: ''/);
 assert.match(job,/RAPIDAPI_KEY: ''/);
 assert.match(job,/UV022_SOURCE_CHILD_DISPATCH_TOKEN: \$\{\{ github\.token \}\}/);
 assert.match(job,/node scripts\/uv022-branch-source-batch\.mjs --once/);
 assert.match(job,/persist-credentials: false/);
 assert.match(job,/secrets\.UV022_PROTECTED_ROLE_PLAN_BASE64/);
 assert.match(job,/secrets\.V39_P5_SOURCE_DATABASE_URL/);
 assert.doesNotMatch(job,/secrets\.AERODATABOX_API_KEY|secrets\.DATABASE_URL|secrets\.RAPIDAPI_KEY/);
 assert.doesNotMatch(s,/^\s*schedule:|^\s*cron:/m);
});

test("I441/T438: coordinator exit is ACK-and-count bound, never a bare status label",()=>{
 const ack={status:"SOURCE_BATCH_CHILD_DISPATCH_ACK_ONLY_NOT_COLLECTION",
  selected:3,acknowledged:3,unknown:0,childRunIds:[500000,500001,500002],
  providerCalls:0,databaseWrites:0,paidGo:false};
 const idle={...ack,status:"SOURCE_BATCH_NO_DUE_NO_GET",selected:0,acknowledged:0,childRunIds:[]};
 assert.equal(sourceBatchExitCode(ack),0);
 assert.equal(sourceBatchExitCode(idle),0);
 const wrong=[
  {...ack,acknowledged:2,unknown:1},
  {...ack,childRunIds:[]},
  {...ack,childRunIds:[500000,500000,500002]},
  {...ack,childRunIds:[500000,500001,-1]},
  {...ack,childRunIds:[500000,500001,"500002"]},
  {...ack,acknowledged:2},
  {...ack,unknown:1},
  {...ack,selected:0,acknowledged:0},
  {...ack,selected:5,acknowledged:5},
  {...ack,selected:3.1},
  {...ack,providerCalls:1},
  {...ack,databaseWrites:1},
  {...ack,paidGo:true},
  {...ack,paidGo:undefined},
  {...ack,acknowledged:undefined},
  {...idle,selected:1,acknowledged:1},
  {...idle,unknown:1},
  {...idle,status:"SOURCE_BATCH_CHILD_ACK_UNKNOWN_NO_REPLAY"},
  {status:"SOURCE_BATCH_CHILD_DISPATCH_ACK_ONLY_NOT_COLLECTION"},
  undefined
 ];
 for(const w of wrong)assert.equal(sourceBatchExitCode(w),2,JSON.stringify(w));
});

test("I442/T439: child GitHub run receipt is truthful even when HTTP 200 contains bad run ID/URL",async()=>{
 const token="valid-token-1234567890",ids=[digest(0),digest(1)];
 let calls=0;
 const fetcher=async(url,init)=>{
  if(init.method==="GET")return Response.json({object:{sha:code}});
  calls++;
  if(calls===1)return Response.json({workflow_run_id:500001,
   run_url:"https://api.github.com/repos/HKcode22/ReplitTranvr/actions/runs/500001",
   html_url:"https://github.com/HKcode22/ReplitTranvr/actions/runs/WRONG"});
  return Response.json({workflow_run_id:500002,
   run_url:"https://api.github.com/repos/HKcode22/ReplitTranvr/actions/runs/500002",
   html_url:"https://github.com/HKcode22/ReplitTranvr/actions/runs/500002"});
 };
 const r=await requestSourceChildrenOnce({token,code,digests:ids,fetcher});
 assert.deepEqual([r.selected,r.acknowledged,r.unknown],[2,1,1]);
 assert.deepEqual(r.childRunIds,[500002]);
 assert.equal(r.status,"SOURCE_BATCH_CHILD_ACK_UNKNOWN_NO_REPLAY");
 assert.equal(sourceBatchExitCode(r),2);
 assert.equal(calls,2);
 const json=JSON.stringify(r);
 assert.ok(!json.includes(ids[0])&&!json.includes(ids[1]));
 assert.ok(!json.includes(token));
});
test("I442/T439: duplicate child run ID readback cannot masquerade as two independently dispatched workers",async()=>{
 let calls=0;
 const fetcher=async(url,init)=>{
  if(init.method==="GET")return Response.json({object:{sha:code}});
  calls++;
  return Response.json({workflow_run_id:600001,
   run_url:"https://api.github.com/repos/HKcode22/ReplitTranvr/actions/runs/600001",
   html_url:"https://github.com/HKcode22/ReplitTranvr/actions/runs/600001"});
 };
 const r=await requestSourceChildrenOnce({token:"valid-token-1234567890",code,
  digests:[digest(0),digest(1)],fetcher});
 assert.equal(calls,2);
 assert.equal(r.status,"SOURCE_BATCH_CHILD_ACK_UNKNOWN_NO_REPLAY");
 assert.equal(r.acknowledged,0);assert.equal(r.unknown,2);
 assert.deepEqual(r.childRunIds,[600001]);
 assert.equal(sourceBatchExitCode(r),2);
});


test("S109 registered manual-only workflow preserves signed SOURCE batch actor boundaries",()=>{
 const e=env();
 e.GITHUB_WORKFLOW_REF="HKcode22/ReplitTranvr/.github/workflows/phase6-private-transport-two-login-readonly-manual.yml@refs/heads/phase6b/uv022-clean-restart";
 assert.equal(protectedBranchSourceBatchHostApproved(e,code),true);
 assert.equal(protectedBranchSourceBatchHostApproved({...e,GITHUB_REF:"refs/heads/main"},code),false);
 assert.equal(protectedBranchSourceBatchHostApproved({...e,V39_P5_SEVEN_REST_BUDGET_SIGNED:"0"},code),false);
});
