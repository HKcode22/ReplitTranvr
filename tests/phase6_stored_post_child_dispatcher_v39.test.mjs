import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync} from "node:crypto";
import {readP6StoredDayEpochClaimOnce,readP6CurrentDayWithHydration} from "../server/lib/disruption/phase6StoredPrivateReviewReadOnce_v39.mjs";
import {chooseP6PostRoutes,selectP6PostDays,proveP6NoUncertainPostParent,admitP6StoredPostParent,runP6StoredPostParent,loadP6PostWindows,classifyP6StoredPostParentPacketTier,readP6PostDayForPlanning} from "../scripts/v39_phase6_stored_post_child_dispatcher_v39.mjs";
const clock="2026-11-22T00:00:00.000Z";
const digest=i=>i.toString(16).padStart(64,"0");
const route=i=>({lane:"POST",automaticParentTier:"NATIVE",runDayIndex:1,shardIndex:i,signedFrozenSha256:digest(i),notBeforeUtc:clock,hardLatestUtc:"2026-11-22T00:20:00.000Z"});
const run=(i,status="completed")=>({id:i,display_title:"P5 POST "+digest(i),status,conclusion:status==="completed"?"success":null,created_at:clock});
test("skip previously submitted first four and use next due routes; preserve global cap",()=>{
 const history={total_count:6,workflow_runs:[run(1),run(2),run(3),run(4),run(10,"in_progress"),run(11,"queued")]};
 const z=chooseP6PostRoutes(Array.from({length:9},(_,i)=>route(i+1)),history,clock);
 assert.equal(z.capacity,4);assert.equal(z.active,2);assert.deepEqual(z.pending.map(r=>r.shardIndex),[5,6,7,8,9]);
 assert.throws(()=>chooseP6PostRoutes([route(1),route(1)],history,clock),/DUPLICATE/);
 assert.throws(()=>chooseP6PostRoutes([route(9)],{total_count:1,workflow_runs:[{...run(1),display_title:"P5 POST old/path"}]},clock),/LEGACY/);
});
test("bounded outcome day selection; no implicit expired tail",()=>{
 const n=Date.parse(clock);
 const windows={from:n-1000,until:n+1000,days:[{day:1,start:n-100,end:n},{day:2,start:n,end:n+100},{day:3,start:n+1,end:n+100}]};
 assert.deepEqual(selectP6PostDays(windows,clock).map(x=>x.day),[2]);
 assert.throws(()=>selectP6PostDays({...windows,days:Array.from({length:5},(_,i)=>({day:i+1,start:n-10,end:n+10}))},clock),/FOUR/);
});
test("uncertain prior POST parent step blocks another paid dispatch",async()=>{
 const history={total_count:2,workflow_runs:[run(1),run(2)]};
 const reply=conclusion=>async()=>new Response(JSON.stringify({total_count:1,jobs:[{name:"separately-authorized-current-private-post-children",status:"completed",
 conclusion:"failure",steps:[{name:"Dispatch current private POST exact children",conclusion}]}]}),{status:200});
 await assert.rejects(proveP6NoUncertainPostParent(history,2,reply("failure"),{}),/UNKNOWN_PREVIOUS/);
 await proveP6NoUncertainPostParent(history,2,reply("success"),{});
 await assert.rejects(proveP6NoUncertainPostParent(history,3,reply("success"),{}),/NOT_VISIBLE/);
});
test("missing release never accesses provider or database",()=>assert.throws(()=>admitP6StoredPostParent({}),/NO_SEPARATE/));
test("uncommissioned automatic conditional or standalone route cannot reach parent dispatch selection",()=>{
 for(const tier of ["WITNESSED_CONDITIONAL","STANDALONE_T6"])
  assert.throws(()=>chooseP6PostRoutes([{...route(1),automaticParentTier:tier}],{total_count:0,workflow_runs:[]},clock,{status:"forged"}),/DRIFTED/);
});

const sha=b=>createHash("sha256").update(b).digest("hex"),b64=x=>Buffer.from(JSON.stringify(x)).toString("base64");
function key(){const k=generateKeyPairSync("ed25519").publicKey;return {pem:k.export({type:"spki",format:"pem"}).toString(),fp:sha(k.export({type:"spki",format:"der"}))};}
function fixture(){
 const d=key(),q=key(),p=key(),h=digest(100),code="b".repeat(40),login="phase6_private_reader_login_ci_post";
 const plans=new Map(),dayPlanSha256s=[];
 for(let i=1;i<=31;i++){
  const start=new Date(Date.parse(clock)+(i-1)*86400000).toISOString(),end=new Date(Date.parse(start)+4*3600000).toISOString();
  const raw=Buffer.from(JSON.stringify({schema:"v39.phase6.reviewed-future-day-source-plan.v1",runDayIndex:i,expectedServiceStartUtc:start,
    templates:Array.from({length:12},(_,j)=>({runDayIndex:i,horizon:["T-24h","T-6h","T-90m"][Math.floor(j/4)],serviceWindowStartUtc:start,serviceWindowEndUtc:end}))}));
  plans.set("data-collection/phase5/planning/phase6-source-day-"+String(i).padStart(2,"0")+".json",raw);
  dayPlanSha256s.push({runDayIndex:i,sha256:sha(raw)});
 }
 const policy=Buffer.from(JSON.stringify({schema:"v39.phase6.delegated-daily-source-review-policy.v1",delegatedDailyPacketProductionApproved:true,
  approvedCodeSha:code,manifestSha256:h,calendarSha256:h,releaseSha256:h,rightsSha256:h,providerContractSha256:h,
  validFromUtc:"2026-11-21T00:00:00.000Z",validUntilUtc:"2026-12-26T00:00:00.000Z",dayPlanSha256s}));
 const env={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",GITHUB_EVENT_NAME:"schedule",GITHUB_RUN_ATTEMPT:"1",
  GITHUB_SHA:code,GITHUB_RUN_ID:"123456",V39_P5_POST_APPROVED_CODE_SHA:code,P6_PRIVATE_POST_PARENT_ENABLED:"true",P5_POST_AUTO_DISPATCH_ENABLED:"false",
  ADB_AUTO_COLLECT:"0",P6_PRIVATE_POST_OUTCOME_TAIL_HOURS:"48",V39_P5_POST_OWNER_APPROVED:"1",V39_P5_POST_INDEPENDENT_REST_ROLES_APPROVED:"1",
  V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",V39_PHASE6_PROCESS_ARMED:"1",P6_PRIVATE_POST_STORED_REVIEW_APPROVED:"1",
  P6_PRIVATE_POST_CHILD_APPROVED:"1",P6_PRIVATE_POST_DYNAMIC_CHILD_APPROVED:"1",P6_PRIVATE_POST_PARENT_APPROVED:"1",V39_P5_SEVEN_REST_BUDGET_SIGNED:"1",
  P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",V39_P5_MANIFEST_SHA256:h,V39_P5_RELEASE_SHA256:h,V39_P5_RIGHTS_SHA256:h,
  V39_P5_POST_CATEGORY_BUDGET_SHA256:h,V39_P5_POST_PROVIDER_CONTRACT_SHA256:h,V39_P5_POST_PRICE_SHA256:h,V39_P5_FRAME_HASH:h,
  P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:b64({independentStudyTrustPinsApproved:true,expectedReaderSessionLogin:login,
   reviewedCodeSha:code,manifestSha256:h,calendarSha256:h,releaseSha256:h,rightsSha256:h,dayReviewerFingerprintSha256:d.fp,
   dayReviewerPublicKeyPem:d.pem,queryReviewerFingerprintSha256:q.fp,queryReviewerPublicKeyPem:q.pem}),
  P6_PRIVATE_POST_REVIEWER_TRUST_BASE64:b64({independentPostReviewerPinsApproved:true,postReviewerFingerprintSha256:p.fp,postReviewerPublicKeyPem:p.pem}),
  P6_PRIVATE_READER_DATABASE_URL:"postgresql://"+login+":ci@ep-a.neon.tech/neondb?sslmode=require",
  V39_P5_SOURCE_DATABASE_URL:"postgresql://phase5_p5_source_login_20261108:ci@ep-a-pooler.neon.tech/neondb?sslmode=require",
  P6_NONPAID_DAILY_POLICY_BASE64:policy.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:sha(policy),GITHUB_TOKEN:"offline-only-test-no-network-token"};
 const readPlan=x=>plans.get(x);
 const routes=Array.from({length:9},(_,i)=>({...route(i+1),routingIntentSha256:digest(i+200)}));
 const observe=async()=>({clock,routes,byDay:new Map(),unavailable:0});
 const verify=async(_e,_t,r)=>r.shardIndex===5?null:{clock,inputs:{frozen_future_post_packet:"PRIVATE_STORED",private_transport:"stored-current",
  private_confirm:"ONE_CURRENT_PRIVATE_POST_ORIGINAL_V0083_MAX_TWO_UNITS",confirm:"ONE_SIGNED_FUTURE_POST_V0083_MAX_2_UNITS_NO_RETRY",
  run_day:"1",index_revision:"1",index_sha256:h,shard_index:String(r.shardIndex),post_packet_sha256:r.signedFrozenSha256,route_sha256:r.routingIntentSha256}};
 const posts=[];
 const fetchImpl=async(url,init)=>{
  if(init.method==="POST"){
   const b=JSON.parse(init.body);posts.push(b);
   const id=100000+posts.length;
   return new Response(JSON.stringify({workflow_run_id:id,run_url:"https://api.github.com/repos/HKcode22/ReplitTranvr/actions/runs/"+id,
    html_url:"https://github.com/HKcode22/ReplitTranvr/actions/runs/"+id}),{status:200});
  }
  const runs=url.includes("queue-main-scheduled")?
   (url.includes("event=schedule")?[{...run(123456,"in_progress"),display_title:"parent"}]:[]):[run(1),run(2),run(3),run(4)];
  return new Response(JSON.stringify({total_count:runs.length,workflow_runs:runs}),{status:200});
 };
 return {env,posts,options:{readPlan,observe,verify,fetchImpl,now:()=>Date.parse(clock)}};
}
test("full mocked parent: exact stable policy, skip submitted and missing PRE, four acknowledged opaque child inputs",async()=>{
 const {env,posts,options}=fixture();
 const trust=admitP6StoredPostParent(env);
 assert.equal(loadP6PostWindows(env,trust,options.readPlan).days.length,31);
 const r=await runP6StoredPostParent(env,options);
 assert.equal(r.acknowledgedGithubChildCount,4);assert.equal(r.unavailablePreOrLate,1);
 assert.deepEqual(posts.map(p=>p.inputs.shard_index),["6","7","8","9"]);
 assert.ok(posts.every(p=>p.inputs.frozen_future_post_packet==="PRIVATE_STORED"&&p.return_run_details===true));
 assert.equal(r.providerCallsByParent,0);
});
test("preflight failure does not issue any dispatch or create a perpetual ambiguous parent quarantine",async()=>{
 const {env,posts,options}=fixture();
 const r=await runP6StoredPostParent(env,{...options,verify:async()=>{throw Error("private SQL text");}});
 assert.equal(r.status,"HOLD_POST_PREFLIGHT_NO_DISPATCH");assert.equal(posts.length,0);
 assert.ok(!JSON.stringify(r).includes("private SQL text"));
});
test("F042: a fresh read-only backstop recovers a transient failure and isolates an exhausted peer without replaying a paid child",async()=>{
 const {env,posts,options}=fixture(),calls=new Map();
 const r=await runP6StoredPostParent(env,{...options,verify:async(e,t,route,day)=>{
  const k=route.shardIndex,n=(calls.get(k)??0)+1;calls.set(k,n);
  if(k===6&&n===1||k===7)throw Object.assign(Error("private transient detail"),{code:k===6?"40001":"55P03"});
  return options.verify(e,t,route,day);
 }});
 assert.equal(r.candidateReadRetries,2);assert.equal(r.candidateReadUnavailable,1);
 assert.equal(r.acknowledgedGithubChildCount,3);assert.deepEqual(posts.map(p=>p.inputs.shard_index),["6","8","9"]);
 assert.equal(calls.get(6),2);assert.equal(calls.get(7),2);assert.equal(r.providerCallsByParent,0);
 assert(!JSON.stringify(r).includes("private transient detail"));
});
test("F042: a nontransient read failure after a valid peer prevents the entire dispatch batch",async()=>{
 const {env,posts,options}=fixture();
 const r=await runP6StoredPostParent(env,{...options,verify:async(e,t,route,day)=>{
  if(route.shardIndex===7)throw Object.assign(Error("private role drift"),{code:"42501"});
  return options.verify(e,t,route,day);
 }});
 assert.equal(r.status,"HOLD_POST_PREFLIGHT_NO_DISPATCH");assert.equal(posts.length,0);
});
test("F042: bounded backstop stops after four extra reads and reports missing evidence when all due candidates fail",async()=>{
 const {env,posts,options}=fixture();let calls=0;
 const r=await runP6StoredPostParent(env,{...options,verify:async()=>{calls++;throw Object.assign(Error("transient read"),{code:"08006"});}});
 assert.equal(calls,9);assert.equal(r.candidateReadRetries,4);assert.equal(r.candidateReadUnavailable,5);
 assert.equal(r.acknowledgedGithubChildCount,0);assert.equal(posts.length,0);
});

test("F042: a later authenticated database clock omits an elapsed prepared peer and preserves viable siblings",async()=>{
 const {env,posts,options}=fixture(),s=await options.observe(),later=new Date(Date.parse(clock)+3000).toISOString();
 // Route 6 initially has exactly 122s remaining, so it is admitted to
 // candidate review. Route 7's fresh observation proves its margin elapsed.
 s.routes=s.routes.map(r=>r.shardIndex===6?{...r,hardLatestUtc:new Date(Date.parse(clock)+122000).toISOString()}:r);
 const r=await runP6StoredPostParent(env,{...options,observe:async()=>s,verify:async(e,t,route,day)=>{
  const p=await options.verify(e,t,route,day);
  return p&&{...p,clock:route.shardIndex>=7?later:clock};
 }});
 assert.equal(r.status,"BOUNDED_POST_CHILD_ACKS_NOT_REST_RECEIPTS");
 assert.equal(r.unavailablePreOrLate,2); // missing PRE 5 plus elapsed 6
 assert.deepEqual(posts.map(p=>p.inputs.shard_index),["7","8","9"]);
 assert.equal(r.acknowledgedGithubChildCount,3);
});
test("F042: exact elapsed peer is isolated only with a fresh sufficient DB clock; stale or contradictory markers HOLD",async()=>{
 for(const mode of ["exact","contradictory","regressed","extra-key"]){
  const {env,posts,options}=fixture(),s=await options.observe(),later=new Date(Date.parse(clock)+3000).toISOString();
  s.routes=s.routes.map(r=>r.shardIndex===6?{...r,hardLatestUtc:new Date(Date.parse(clock)+122000).toISOString()}:r);
  const r=await runP6StoredPostParent(env,{...options,observe:async()=>s,verify:async(e,t,route,day)=>{
   if(route.shardIndex===6)return {status:"EXACT_ROUTE_TOO_LATE",
    clock:mode==="contradictory"?clock:mode==="regressed"?new Date(Date.parse(clock)-1).toISOString():later,
    ...(mode==="extra-key"?{unexpected:true}:{})};
   const p=await options.verify(e,t,route,day);return p&&{...p,clock:later};
  }});
  if(mode==="exact"){
   assert.equal(r.status,"BOUNDED_POST_CHILD_ACKS_NOT_REST_RECEIPTS");
   assert.deepEqual(posts.map(p=>p.inputs.shard_index),["7","8","9"]);
   assert.equal(r.unavailablePreOrLate,2);
  }else{assert.equal(r.status,"HOLD_POST_PREFLIGHT_NO_DISPATCH");assert.equal(posts.length,0);}
 }
});
test("F042: backward exact candidate clock is not a fresh eligible peer",async()=>{
 const {env,posts,options}=fixture(),later=new Date(Date.parse(clock)+3000).toISOString();
 const r=await runP6StoredPostParent(env,{...options,verify:async(e,t,route,day)=>{
  const p=await options.verify(e,t,route,day);
  return p&&{...p,clock:route.shardIndex===6?later:clock};
 }});
 assert.equal(r.status,"HOLD_POST_PREFLIGHT_NO_DISPATCH");assert.equal(posts.length,0);
});
test("uncertain dispatch acknowledgement fails, no second POST or automatic replay",async()=>{
 const {env,options}=fixture();let sent=0;
 await assert.rejects(runP6StoredPostParent(env,{...options,fetchImpl:async(url,init)=>{
  if(init.method==="POST"){sent++;return new Response("",{status:503});}return options.fetchImpl(url,init);
 }}),/UNKNOWN_DISPATCH_POST_NO_REPLAY/);
 assert.equal(sent,1);
});
test("preflight rejects unexpected provider role, URL drift, absent explicit tail and altered plan",()=>{
 const {env,options}=fixture();
 for(const d of [{AERODATABOX_API_KEY:"forbidden"},{P5_POST_AUTO_DISPATCH_ENABLED:"true"},
  {P6_PRIVATE_POST_OUTCOME_TAIL_HOURS:"72"},{V39_P5_SOURCE_DATABASE_URL:env.V39_P5_SOURCE_DATABASE_URL.replace("ep-a","ep-b")}])
  assert.throws(()=>admitP6StoredPostParent({...env,...d}));
 const trust=admitP6StoredPostParent(env);
 assert.throws(()=>loadP6PostWindows(env,trust,()=>Buffer.from("mutated")),/DAY_PLAN_HASH_DRIFT/);
});

test("current POST manual confirmation retains the prior scheduled uncertainty fence",async()=>{
 const {env,posts,options}=fixture();
 const e={...env,GITHUB_EVENT_NAME:"workflow_dispatch",P6_CURRENT_PARENT_DISPATCH_CONFIRM:"RUN_CURRENT_SIGNED_POST_PARENT"};
 assert.doesNotThrow(()=>admitP6StoredPostParent(e));
 for(const d of [{P6_CURRENT_PARENT_DISPATCH_CONFIRM:"RUN_CURRENT_SIGNED_SOURCE_PARENT"},{P6_CURRENT_PARENT_DISPATCH_CONFIRM:""},{V39_PHASE6_PROCESS_ARMED:"0"},{V39_P5_SEVEN_REST_BUDGET_SIGNED:"0"}])
  assert.throws(()=>admitP6StoredPostParent({...e,...d}),/NO_SEPARATE/);
 const makeFetch=uncertain=>async(url,init)=>{
  if(url.includes("queue-main-scheduled")){
   const event=new URL(url).searchParams.get("event");
   const runs=event==="workflow_dispatch"?[{...run(123456,"in_progress"),display_title:"parent"}]:
    uncertain?[{...run(123455),display_title:"prior parent"}]:[];
   return new Response(JSON.stringify({total_count:runs.length,workflow_runs:runs}),{status:200});
  }
  if(url.includes("/actions/runs/123455/jobs?")){
   const jobs=[{name:"separately-authorized-current-private-post-children",status:"completed",conclusion:"failure",
    steps:[{name:"Dispatch current private POST exact children",conclusion:"failure"}]}];
   return new Response(JSON.stringify({total_count:jobs.length,jobs}),{status:200});
  }
  return options.fetchImpl(url,init);
 };
 const h=await runP6StoredPostParent(e,{...options,fetchImpl:makeFetch(true)});
 assert.equal(h.status,"HOLD_POST_PREFLIGHT_NO_DISPATCH");assert.equal(posts.length,0);
 const r=await runP6StoredPostParent(e,{...options,fetchImpl:makeFetch(false)});
 assert.equal(r.acknowledgedGithubChildCount,4);assert.equal(posts.length,4);
});


test("S008/S011 POST all-attempt history uses four-wide bounded reads, no dispatch after uncertainty",async()=>{
 const rows=Array.from({length:13},(_,i)=>run(i+100));
 let active=0,peak=0,reads=0;
 const fetcher=async(url,opts)=>{
  assert.equal(opts.method,"GET");assert.match(url,/\/jobs\?per_page=100&filter=all$/);
  reads++;active++;peak=Math.max(peak,active);
  await new Promise(resolve=>setImmediate(resolve));active--;
  return {ok:true,json:async()=>({total_count:1,jobs:[{name:"separately-authorized-current-private-post-children",status:"completed",conclusion:"success",steps:[{name:"Dispatch current private POST exact children",conclusion:"success"}]}]})};
 };
 await proveP6NoUncertainPostParent({total_count:13,workflow_runs:rows},100,fetcher,{});
 assert.equal(reads,12);assert.equal(peak,4);assert.equal(active,0);
 reads=0;
 const uncertain=async(url,opts)=>url.includes("/runs/103/")?
  {ok:true,json:async()=>({total_count:1,jobs:[{name:"separately-authorized-current-private-post-children",status:"completed",conclusion:"failure",steps:[{name:"Dispatch current private POST exact children",conclusion:"failure"}]}]})}:fetcher(url,opts);
 await assert.rejects(proveP6NoUncertainPostParent({total_count:13,workflow_runs:rows},100,uncertain,{}),/UNKNOWN_PREVIOUS_DISPATCH_NO_REPLAY/);
 assert.equal(active,0);assert.equal(reads,3);
});

test("paused queued POST admission and invalid plan are preflight HOLD with no external I/O",async()=>{
 const {env,options}=fixture();
 const forbid=async()=>assert.fail("no network or DB observation after refused release");
 for(const change of [{P6_PRIVATE_POST_PARENT_ENABLED:"false"},{P6_PRIVATE_POST_PARENT_ENABLED:""},{V39_PHASE6_PROCESS_ARMED:"0"},{GITHUB_RUN_ATTEMPT:"2"},{AERODATABOX_API_KEY:"forbidden"}]){
  const refused={...env,...change};
  assert.throws(()=>admitP6StoredPostParent(refused),/NO_SEPARATE_CURRENT_POST_RELEASE/);
  const result=await runP6StoredPostParent(refused,{readPlan:()=>assert.fail("no plan access after refused release"),observe:forbid,verify:forbid,fetchImpl:forbid});
  assert.equal(result.status,"HOLD_POST_PREFLIGHT_NO_DISPATCH");
  assert.equal(result.reason,"HOLD_P6_STORED_POST_PARENT_NO_SEPARATE_CURRENT_POST_RELEASE");
  assert.equal(result.acknowledgedGithubChildCount,0);
  assert.equal(result.providerCallsByParent,0);
  assert.equal(result.databaseWritesByParent,0);
 }
 const badPlan=await runP6StoredPostParent(env,{...options,readPlan:()=>Buffer.from("mutated"),observe:forbid,verify:forbid,fetchImpl:forbid});
 assert.equal(badPlan.status,"HOLD_POST_PREFLIGHT_NO_DISPATCH");
 assert.equal(badPlan.acknowledgedGithubChildCount,0);
});

test("F042 missing signed POST day is distinguishable from verified idle; no new dispatch",async()=>{
 const {env,posts,options}=fixture(),w=loadP6PostWindows(env,admitP6StoredPostParent(env),options.readPlan);
 const day=selectP6PostDays(w,clock)[0].day;
 const base={clock,routes:[],byDay:new Map()};
 const idle=await runP6StoredPostParent(env,{...options,observe:async()=>({...base,unavailable:0,unavailableDayIndices:[]})});
 assert.equal(idle.postDayEvidence,"SIGNED_DAY_SCAN_NO_DUE_ROUTES");
 const absent=await runP6StoredPostParent(env,{...options,observe:async()=>({...base,unavailable:1,unavailableDayIndices:[day]})});
 assert.equal(absent.postDayEvidence,"SIGNED_DAY_NOT_PUBLISHED_OR_RETAINED");
 assert.deepEqual(absent.unavailableDayIndices,[day]);
 const claimed=await runP6StoredPostParent(env,{...options,observe:async()=>({...base,unavailable:1,unavailableDayIndices:[day],claimedUnavailableDayIndices:[day]})});
 assert.equal(claimed.postDayEvidence,"CLAIMED_SIGNED_DAY_INDEX_UNAVAILABLE_NO_REPLAY");
 assert.deepEqual(claimed.claimedUnavailableDayIndices,[day]);
 assert.equal(claimed.acknowledgedGithubChildCount,0);
 assert.equal(absent.acknowledgedGithubChildCount,0);
 for(const bad of [{unavailable:1,unavailableDayIndices:[]},{unavailable:2,unavailableDayIndices:[day,day]},{unavailable:1,unavailableDayIndices:[999]},{unavailable:1,unavailableDayIndices:[day],claimedUnavailableDayIndices:[999]},{unavailable:1,unavailableDayIndices:[day],claimedUnavailableDayIndices:[day,day]}]){
  const r=await runP6StoredPostParent(env,{...options,observe:async()=>({...base,...bad})});
  assert.equal(r.status,"HOLD_POST_PREFLIGHT_NO_DISPATCH");
 }
 assert.equal(posts.length,0);
});

test("F042/W068/W069: an authenticated current-day append race gets one exact fresh read; retirement remains missing",async()=>{
 const client={},trust={},head=n=>({pins:{},wire:{review:{runDayIndex:16,indexRevision:n}},publicKeyPem:"fixture"});
 const stale=Error("HOLD_P6_DAY_EPOCH_FULL_REGISTRY_STALE_OR_MISSING_DAY_REVISION_FOR_PLANNING");
 const absent=Error("HOLD_P6_STORED_REVIEW_CURRENT_DAY_NOT_PUBLISHED_OR_RETAINED");
 const oldMissing=Error("HOLD_P6_DAY_EPOCH_INDEX_CURRENT_OR_PRIOR_DAY_INDEX_UNAVAILABLE");
 const testRead=async(next,firstError=stale,secondError=null)=>{
  let reads=0,hydrations=0,claims=0;
  const result=await readP6PostDayForPlanning(client,trust,16,{
   readReview:async x=>{assert.deepEqual(x.selector,{kind:"CURRENT_DAY",runDayIndex:16});reads++;if(reads===1)return head(3);if(next instanceof Error)throw next;return next;},
   hydrate:async x=>{assert.equal(x.scope.requireCurrentRevisionForPlanning,true);hydrations++;if(hydrations===1)throw firstError;if(secondError)throw secondError;return {revision:x.wire.review.indexRevision};},
   readClaim:async x=>{assert.equal(x.runDayIndex,16);claims++;return true;}
  });
  return {result,reads,hydrations,claims};
 };
 const advanced=await testRead(head(4));assert.deepEqual(advanced,{result:{signed:head(4),handoff:{revision:4}},reads:2,hydrations:2,claims:0});
 const retired=await testRead(absent,oldMissing);assert.deepEqual(retired,{result:{unavailable:true,claimed:true},reads:2,hydrations:1,claims:1});
 await assert.rejects(testRead(head(3),oldMissing),/CURRENT_OR_PRIOR_DAY_INDEX_UNAVAILABLE/);
 await assert.rejects(testRead(head(2)),/STALE_OR_MISSING_DAY_REVISION/);
 await assert.rejects(testRead(head(4),stale,stale),/STALE_OR_MISSING_DAY_REVISION/);
 for(const reason of ["HOLD_P6_DAY_EPOCH_INDEX_CURRENT_DAY_INDEX_REVIEW_ROW_DRIFT",
  "HOLD_P6_DAY_EPOCH_FULL_REGISTRY_REGISTRY_SHA_DAY_KIND_RIGHTS_OR_RETENTION_DRIFT",
  "HOLD_P6_DAY_EPOCH_FULL_REGISTRY_ROLLBACK_UNACKNOWLEDGED",
  "HOLD_P6_DAY_EPOCH_FULL_REGISTRY_DAY_INDEX_EXPIRED_BETWEEN_READS"])
  await assert.rejects(testRead(head(4),Error(reason)),e=>e.message===reason);
});
test("F042/W068: real claimed-unavailable-day incident shape does not obstruct independent signed peers across tail rollover",async()=>{
 const {env,posts,options}=fixture(),w=loadP6PostWindows(env,admitP6StoredPostParent(env),options.readPlan);
 const at=w.days[0].end,finish=new Date(at).toISOString(),start=new Date(at-1000).toISOString();
 const peer={...route(9),runDayIndex:3,routingIntentSha256:digest(209),notBeforeUtc:start,hardLatestUtc:new Date(at+20*60000).toISOString()};
 const scan={clock:finish,scanStartedAtUtc:start,routes:[peer],byDay:new Map(),unavailable:1,unavailableDayIndices:[1],claimedUnavailableDayIndices:[1]};
 const check=async(_e,_t,r)=>({clock:finish,inputs:{...(await options.verify(_e,_t,r)).inputs,run_day:"3"}});
 const observed=await runP6StoredPostParent(env,{...options,now:()=>at,observe:async()=>scan,verify:check});
 assert.equal(observed.status,"BOUNDED_POST_CHILD_ACKS_NOT_REST_RECEIPTS");
 assert.equal(observed.acknowledgedGithubChildCount,1);assert.deepEqual(observed.claimedUnavailableDayIndices,[1]);
 assert.equal(posts.length,1);assert.equal(posts[0].inputs.run_day,"3");
 // The earlier unavailable day remains missing; this is not recovered science.
 assert.equal(observed.unavailableDays,1);
 const before=posts.length;
 for(const patch of [{scanStartedAtUtc:new Date(at+1).toISOString()},{scanStartedAtUtc:new Date(at-120001).toISOString()},{unavailableDayIndices:[31],claimedUnavailableDayIndices:[31]}]){
  const held=await runP6StoredPostParent(env,{...options,now:()=>at,observe:async()=>({...scan,...patch}),verify:check});
  assert.equal(held.status,"HOLD_POST_PREFLIGHT_NO_DISPATCH");
 }
 assert.equal(posts.length,before);
});
test("F042-20261211-01 restricted durable claim read is metadata only and not replay permission",async()=>{
 const login="phase6_private_reader_login_ci_post",identity={db:"neondb",version:160004,ro:"on",replica:false,
  actor:"phase6_private_frozen_reader_v39",login,db_now:new Date(clock),index_select:true,index_insert:false,index_update:false,index_delete:false,
  packet_select:true,packet_insert:false,packet_update:false,packet_delete:false,login_enabled:true,login_superuser:false,login_createrole:false,
  login_bypassrls:false,group_login:false,group_superuser:false,group_bypassrls:false};
 const run=async(rows,override={})=>{
  const queries=[],client={query:async(sql,values)=>{
   queries.push(sql);
   if(sql.startsWith("BEGIN")||sql.startsWith("SET LOCAL")||sql==="ROLLBACK")return {};
   if(sql.includes("pg_catalog.pg_roles"))return {rowCount:1,rows:[{...identity,...override}]};
   assert.equal(sql,"SELECT run_day_index,first_committed_at_utc FROM phase6_private.signed_run_day_epoch_claim_v39 WHERE run_day_index=$1");
   assert.deepEqual(values,[14]);return {rowCount:rows.length,rows};
  }};
  try{return await readP6StoredDayEpochClaimOnce({client,trust:{independentStudyTrustPinsApproved:true,expectedReaderSessionLogin:login},
   runDayIndex:14,scope:{privateStoredReviewReadOnlyApproved:true,existingPaidDispatchApproved:false}});}
  finally{assert.equal(queries.at(-1),"ROLLBACK");assert(!queries.some(q=>/payload_bytes|review_wire_bytes|INSERT INTO|DELETE FROM/.test(q)));}
 };
 assert.equal(await run([]),false);
 assert.equal(await run([{run_day_index:14,first_committed_at_utc:clock}]),true);
 await assert.rejects(run([{run_day_index:15,first_committed_at_utc:clock}]),/CLAIM_CUSTODY_DRIFT/);
 await assert.rejects(run([{run_day_index:14,first_committed_at_utc:"2030-01-01T00:00:00.000Z"}]),/CLAIM_CUSTODY_DRIFT/);
 await assert.rejects(run([{run_day_index:14,first_committed_at_utc:null}]),/CLAIM_CUSTODY_DRIFT/);
 await assert.rejects(run([{run_day_index:14,first_committed_at_utc:clock},{run_day_index:14,first_committed_at_utc:clock}]),/CLAIM_CUSTODY_DRIFT/);
 await assert.rejects(run([],{index_insert:true}),/NOT_RESTRICTED/);
});

test("F042: authenticated conditional and standalone tiers are not native automatic dispatch authority",async()=>{
 const schema="v39.phase5.github-future-post-reviewed-release.v1";
 assert.equal(classifyP6StoredPostParentPacketTier({schema,nativePostSourceBinding:{}}),"NATIVE");
 assert.equal(classifyP6StoredPostParentPacketTier({schema,conditionalPostSourceBinding:{}}),"CONDITIONAL_MANUAL_ONLY");
 assert.equal(classifyP6StoredPostParentPacketTier({schema,standaloneT6PostSourceBinding:{}}),"CONDITIONAL_MANUAL_ONLY");
 assert.throws(()=>classifyP6StoredPostParentPacketTier({schema,nativePostSourceBinding:{},standaloneT6PostSourceBinding:{}}),/TIER_COLLISION/);
 assert.throws(()=>classifyP6StoredPostParentPacketTier({schema,conditionalPostSourceBinding:{},standaloneT6PostSourceBinding:{}}),/TIER_COLLISION/);
 assert.throws(()=>classifyP6StoredPostParentPacketTier({}),/TIER_DRIFT/);
 const {env,posts,options}=fixture();
 const original=await options.observe();
 const result=await runP6StoredPostParent(env,{...options,observe:async()=>({...original,routes:original.routes.map(r=>r.shardIndex===5?{...r,automaticParentTier:"CONDITIONAL_MANUAL_ONLY"}:r)})});
 assert.equal(result.conditionalManualOnlyCount,1);assert.equal(result.unavailablePreOrLate,0);
 assert.equal(result.acknowledgedGithubChildCount,4);assert.deepEqual(posts.map(p=>p.inputs.shard_index),["6","7","8","9"]);
 const all=fixture();
 const allObserved=await all.options.observe();
 const no=await runP6StoredPostParent(all.env,{...all.options,observe:async()=>({...allObserved,routes:allObserved.routes.map(r=>({...r,automaticParentTier:"CONDITIONAL_MANUAL_ONLY"}))}),verify:async()=>assert.fail("manual-only must not enter native verifier")});
 assert.equal(no.conditionalManualOnlyCount,5);assert.equal(no.acknowledgedGithubChildCount,0);assert.equal(all.posts.length,0);
});

test("F042: more than twelve manual-only routes cannot starve later native siblings",()=>{
 const routes=[...Array.from({length:15},(_,i)=>({...route(i+1),automaticParentTier:"CONDITIONAL_MANUAL_ONLY"})),route(16),route(17)];
 const choice=chooseP6PostRoutes(routes,{total_count:1,workflow_runs:[run(1)]},clock);
 assert.deepEqual(choice.pending.map(r=>r.shardIndex),[16,17]);
 assert.equal(choice.pendingCount,16);assert.equal(choice.conditionalManualOnlyCount,14);
 assert.throws(()=>chooseP6PostRoutes([{...route(1),automaticParentTier:undefined}],{total_count:0,workflow_runs:[]},clock),/DRIFTED/);
});

test("F042 W069/H069: actual POST ACK consumes a peer's existing dispatch margin without suppressing later eligible peers",async()=>{
 const {env,posts,options}=fixture(),s=await options.observe();
 s.routes=s.routes.map(r=>r.shardIndex===6||r.shardIndex===7?{...r,hardLatestUtc:new Date(Date.parse(clock)+(r.shardIndex===6?122000:123000)).toISOString()}:r);
 let elapsed=0;
 const out=await runP6StoredPostParent(env,{...options,observe:async()=>s,monotonic:()=>elapsed,
  fetchImpl:async(url,init)=>{const result=await options.fetchImpl(url,init);if(init.method==="POST"&&posts.length===1)elapsed=3000;return result;}});
 assert.equal(out.status,"BOUNDED_POST_CHILD_ACKS_NOT_REST_RECEIPTS");
 assert.deepEqual(posts.map(p=>p.inputs.shard_index),["6","8","9"]);
 assert.equal(out.dispatchMarginDeferredCount,1);assert.equal(out.dispatchClockDeferredCount,0);
 assert.deepEqual(out.acknowledgedGithubRunIds,[100001,100002,100003]);
 assert.equal(out.paidGetsCertifiedByParent,0);
});
test("F042 W069/H069: stale or regressing elapsed clock after first ACK withholds all remaining POSTs, retaining exact ACK",async()=>{
 for(const next of [120001,-1,NaN]){
  const {env,posts,options}=fixture();let elapsed=0;
  const out=await runP6StoredPostParent(env,{...options,monotonic:()=>elapsed,
   fetchImpl:async(url,init)=>{const result=await options.fetchImpl(url,init);if(init.method==="POST"&&posts.length===1)elapsed=next;return result;}});
  assert.equal(posts.length,1);assert.equal(out.dispatchClockDeferredCount,3);
  assert.deepEqual(out.acknowledgedGithubRunIds,[100001]);
  assert.equal(out.paidGetsCertifiedByParent,0);
 }
});

// Same shared hydration path is used by production POST publisher and parent.
// A scheduler scan may lose a current head after the initial signed read.
// The producer still requires full independent semantic hydration; exact
// missing/invalid/uncertain states never acquire publication authority.
test("F042/W068/S037: shared POST planning refresh is exact, bounded and keeps missing separate",async()=>{
 const stale=Error("HOLD_P6_DAY_EPOCH_FULL_REGISTRY_STALE_OR_MISSING_DAY_REVISION_FOR_PLANNING");
 const absent=Error("HOLD_P6_STORED_REVIEW_CURRENT_DAY_NOT_PUBLISHED_OR_RETAINED");
 const head=(n,day=19)=>({wire:{review:{runDayIndex:day,indexRevision:n}},pins:{},publicKeyPem:"fixture"});
 const run=async(second,firstError=stale,afterError)=>{
  let reads=0,hydrates=0;
  const result=await readP6CurrentDayWithHydration({}, {},19,{
   readReview:async input=>{assert.equal(input.selector.kind,"CURRENT_DAY");assert.equal(input.selector.runDayIndex,19);assert.equal(input.scope.existingPaidDispatchApproved,false);reads++;if(reads===1)return head(1);if(second instanceof Error)throw second;return second;},
   hydrate:async input=>{assert.equal(input.scope.requireCurrentRevisionForPlanning,true);assert.equal(input.scope.existingPaidDispatchApproved,false);hydrates++;if(hydrates===1)throw firstError;if(afterError)throw afterError;return {actualHydratedRevision:input.wire.review.indexRevision};}
  });return {result,reads,hydrates};
 };
 assert.deepEqual(await run(head(2)),{result:{signed:head(2),hydrated:{actualHydratedRevision:2}},reads:2,hydrates:2});
 assert.deepEqual(await run(absent),{result:null,reads:2,hydrates:1});
 await assert.rejects(run(head(2,18)),e=>e===stale);
 await assert.rejects(run(head(1)),e=>e===stale);
 await assert.rejects(run(head(2),stale,stale),e=>e===stale);
 await assert.rejects(run(head(2),Error("HOLD_P6_DAY_EPOCH_FULL_REGISTRY_ROLLBACK_UNACKNOWLEDGED")),/ROLLBACK_UNACKNOWLEDGED/);
});
