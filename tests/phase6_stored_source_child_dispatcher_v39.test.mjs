import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync} from "node:crypto";
import {readFileSync} from "node:fs";
import {selectP6DueSourceDays} from "../server/lib/disruption/phase6StoredSourceRuntimeTrust_v39.mjs";
import {runP6StoredSourceDispatcher,admitP6StoredSourceDispatcher,proveNoPriorUncertainStoredDispatch}
 from "../scripts/v39_phase6_stored_source_child_dispatcher_v39.mjs";
const H=c=>c.repeat(64),code="f".repeat(40),clock="2026-11-15T06:00:00.000Z";
const root="https://api.github.com/repos/HKcode22/ReplitTranvr";
const {publicKey}=generateKeyPairSync("ed25519");
const pem=publicKey.export({format:"pem",type:"spki"}).toString();
const fp=createHash("sha256").update(publicKey.export({format:"der",type:"spki"})).digest("hex");
const trust={independentStudyTrustPinsApproved:true,expectedReaderSessionLogin:"phase6_private_reader_login_ci_dispatch",
 reviewedCodeSha:code,manifestSha256:H("1"),calendarSha256:H("2"),releaseSha256:H("3"),rightsSha256:H("4"),
 dayReviewerFingerprintSha256:fp,dayReviewerPublicKeyPem:pem,queryReviewerFingerprintSha256:fp,queryReviewerPublicKeyPem:pem};
function fixture(){
 const env={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
  GITHUB_EVENT_NAME:"schedule",GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"12345",GITHUB_SHA:code,
  V39_P5_APPROVED_CODE_SHA:code,V39_P5_QUEUE_APPROVED_CODE_SHA:code,P6_PRIVATE_SOURCE_PARENT_RO_MAIN_SHA:code,
  P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"true",P6_PRIVATE_SOURCE_REVIEW_MODE:"stored",
  P5_AUTO_SOURCE_DISPATCH_ENABLED:"false",ADB_AUTO_COLLECT:"0",V39_P5_REST_UNIT_PRICE_APPROVED:"2",
  V39_P5_MANIFEST_SHA256:H("1"),V39_P5_RELEASE_SHA256:H("3"),V39_P5_RIGHTS_SHA256:H("4"),
  V39_P5_PROVIDER_CONTRACT_SHA256:H("5"),V39_P5_SOURCE_DATABASE_URL:"CI_NO_ACTUAL_DATABASE",
  P6_PRIVATE_READER_DATABASE_URL:"CI_NO_ACTUAL_DATABASE",GITHUB_TOKEN:"SYNTHETIC_NO_REAL_TOKEN_123456789",
  P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:Buffer.from(JSON.stringify(trust)).toString("base64")};
 for(const k of ["V39_P5_SOURCE_QUEUE_OWNER_APPROVED","V39_P5_AUTO_SOURCE_DISPATCH_APPROVED",
  "V39_P5_SIGNED_DAY_REGISTRY_RELEASE","V39_PHASE5_FREEZE_SIGNED","V39_PHASE5_SOURCE_RIGHTS_APPROVED",
  "V39_PHASE6_PROCESS_ARMED","V39_P5_SOURCE_DB_ROLE_REVIEWED","V39_P5_SEVEN_REST_BUDGET_SIGNED",
  "P6_PRIVATE_SOURCE_TRANSPORT_APPROVED","P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED",
  "P6_PRIVATE_SOURCE_STORED_DISPATCH_APPROVED","P6_PRIVATE_SOURCE_PARENT_RO_OWNER_APPROVED"])env[k]="1";
 const inputs=["a","b","c","d"].map(x=>({signed_registry_file:"PRIVATE_STORED",frozen_release_file:"PRIVATE_STORED",
  query_digest:H(x),run_day_index:"1",confirm:"ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET",private_transport:"stored",
  private_confirm:"ONE_PRIVATE_SOURCE_ORIGINAL_P5_CHILD_SAME_JOB_ONE_GET",routing_intent_sha256:H("e"),
  day_index_revision:"2",day_index_sha256:H("f")}));
 const planned={status:"SIGNED_PRIVATE_DAY_SOURCE_AND_ACTUAL_DB_DUE_REVIEW_ONLY_NO_DISPATCH",
  storedReviewMode:true,providerCalls:0,databaseWrites:0,githubDispatches:0,paidPhase6Go:false,
  candidateCount:4,observedSourceDatabaseClockUtc:clock};
 Object.defineProperty(planned,"privateStoredChildInputProposals",{value:inputs});
 const run=(id,status,display_title,conclusion=null)=>({id,display_title,status,conclusion,created_at:clock.replace(".000","")});
 function mock({children=[],previous=[],previousManual=[],currentEvent="schedule",jobs=[],badPost=false,missingOther=false}={}){
  const calls=[],posts=[];
  return {calls,posts,fetchImpl:async (url,opts)=>{
   calls.push([opts.method,url]);
   if(opts.method==="POST"){
    const body=JSON.parse(opts.body);posts.push(body);
    if(badPost)throw Error("UNKNOWN_PRIVATE_HTTP_ERROR");
    const id=20001+posts.length;
    return {status:200,json:async()=>({workflow_run_id:id,run_url:root+"/actions/runs/"+id,
     html_url:"https://github.com/HKcode22/ReplitTranvr/actions/runs/"+id})};
   }
   if(url.includes("/jobs?"))return{ok:true,json:async()=>({total_count:jobs.length,jobs})};
   const parent=url.includes("queue-main-scheduled");
   const event=new URL(url).searchParams.get("event");
   if(parent&&missingOther&&event!==currentEvent)return {ok:false,status:503};
   const prior=event==="schedule"?previous:previousManual;
   const p=parent?[...(event===currentEvent?[run(12345,"in_progress","parent")]:[]),...prior]:children;
   return {ok:true,json:async()=>({total_count:p.length,workflow_runs:p})};
  }};
 }
 const observe=async (e,opts)=>{
  assert.equal(opts.storedCapacityProfile,true);
  assert.equal(opts.deferChildHistoryToDispatcher,true);
  assert.equal(e.V39_PHASE6_PROCESS_ARMED,"0");
  assert.equal(env.V39_PHASE6_PROCESS_ARMED,"1");
  return planned;
 };
 return {env,inputs,planned,run,mock,options:{observe,now:()=>Date.parse(clock)}};
}
test("uses actual API 200 run IDs, caps in-flight and avoids a previously submitted digest",async()=>{
 const f=fixture(),children=[f.run(11,"completed","P5 SOURCE "+H("a"),"success"),
  ...Array.from({length:22},(_,i)=>f.run(20+i,"in_progress","P5 SOURCE "+H("9")))];
 const m=f.mock({children});
 const out=await runP6StoredSourceDispatcher(f.env,{...f.options,fetchImpl:m.fetchImpl});
 assert.equal(m.posts.length,2);
 assert.equal(m.posts[0].inputs.query_digest,H("b"));
 assert.equal(m.posts[0].return_run_details,true);
 assert.equal(m.posts[0].inputs.signed_registry_file,"PRIVATE_STORED");
 assert.equal(Object.keys(m.posts[0].inputs).length,10);
 assert.deepEqual(out.acknowledgedGithubRunIds,[20002,20003]);
 assert.equal(out.paidGetsCertifiedByParent,0);
});
test("prior uncertain dispatch suppresses new requests; earlier setup failure is not a dispatch",async()=>{
 const f=fixture(),prior=f.run(12344,"completed","parent","failure");
 const job={name:"separately-authorized-stored-source-children",status:"completed",conclusion:"failure",
  steps:[{name:"Dispatch stored SOURCE exact children",conclusion:"failure"}]};
 const m=f.mock({previous:[prior],jobs:[job]});
 assert.equal((await runP6StoredSourceDispatcher(f.env,{...f.options,fetchImpl:m.fetchImpl})).status,"HOLD_PRE_DISPATCH_NO_POST");
 assert.equal(m.posts.length,0);
 const setup=f.mock({previous:[prior],jobs:[{...job,steps:[{name:"Install dependencies",conclusion:"failure"}]}]});
 assert.equal((await runP6StoredSourceDispatcher(f.env,{...f.options,fetchImpl:setup.fetchImpl})).acknowledgedGithubChildCount,4);
});
test("unknown POST never retries or moves to next query",async()=>{
 const f=fixture(),m=f.mock({badPost:true});
 await assert.rejects(runP6StoredSourceDispatcher(f.env,{...f.options,fetchImpl:m.fetchImpl}),/UNKNOWN_DISPATCH_POST_NEVER_AUTO_REPLAY/);
 assert.equal(m.posts.length,1);
});
test("separate release, no legacy dispatcher or provider credential, cap and stale clock",async()=>{
 const f=fixture();
 for(const change of [{P5_AUTO_SOURCE_DISPATCH_ENABLED:"true"},{P6_PRIVATE_SOURCE_STORED_DISPATCH_APPROVED:"0"},
  {AERODATABOX_API_KEY:"NO"},{GITHUB_RUN_ATTEMPT:"2"}])
  assert.throws(()=>admitP6StoredSourceDispatcher({...f.env,...change}),/NO_EXACT_INDEPENDENT/);
 const m=f.mock({children:Array.from({length:24},(_,i)=>f.run(100+i,"queued","P5 SOURCE "+H("9")))});
 assert.equal((await runP6StoredSourceDispatcher(f.env,{...f.options,fetchImpl:m.fetchImpl})).acknowledgedGithubChildCount,0);
 assert.equal(m.posts.length,0);
 const stale=f.mock();
 assert.equal((await runP6StoredSourceDispatcher(f.env,{...f.options,now:()=>Date.parse(clock)+121000,fetchImpl:stale.fetchImpl})).status,"HOLD_PRE_DISPATCH_NO_POST");
 assert.equal(stale.posts.length,0);
});

test("successful rerun cannot hide a previous ambiguous dispatch attempt",async()=>{
 const f=fixture(),prior=f.run(12344,"completed","parent","success");
 const job={name:"separately-authorized-stored-source-children",status:"completed",conclusion:"failure",
  steps:[{name:"Dispatch stored SOURCE exact children",conclusion:"failure"}]};
 const m=f.mock({previous:[prior],jobs:[job,{...job,conclusion:"success",steps:[{name:"Dispatch stored SOURCE exact children",conclusion:"success"}]}]});
 assert.equal((await runP6StoredSourceDispatcher(f.env,{...f.options,fetchImpl:m.fetchImpl})).status,"HOLD_PRE_DISPATCH_NO_POST");
 assert.equal(m.posts.length,0);
});

test("unavailable selected days are disclosed without posting any unsigned query",async()=>{
 const f=fixture(),m=f.mock();
 const missing=await runP6StoredSourceDispatcher(f.env,{...f.options,fetchImpl:m.fetchImpl,
  observe:async()=>({status:"SELECTED_SOURCE_DAY_REVIEWS_UNAVAILABLE_NO_DISPATCH",providerCalls:0,
   databaseWrites:0,githubDispatches:0,paidPhase6Go:false,unavailableSelectedDayCount:2,
   unavailableSelectedDueQueryCount:5})});
 assert.equal(m.calls.length,0);
 assert.equal(missing.unavailableSelectedDueQueryCount,5);
 assert.equal(missing.acknowledgedGithubChildCount,0);
 f.planned.unavailableSelectedDayCount=1;
 f.planned.unavailableSelectedDueQueryCount=3;
 const out=await runP6StoredSourceDispatcher(f.env,{...f.options,fetchImpl:m.fetchImpl});
 assert.equal(out.unavailableSelectedDueQueryCount,3);
 assert.equal(out.acknowledgedGithubChildCount,4);
});

 test("bounded exact stored profile can submit eight distinct requests, but does not overfill 24 active",async()=>{
 const f=fixture(),make=n=>f.inputs.map((p,i)=>({...p,query_digest:H(String(n+i))})),input=[...f.inputs,...make(1)];
 const planned={...f.planned,candidateCount:8};Object.defineProperty(planned,"privateStoredChildInputProposals",{value:input});
 const m=f.mock(),out=await runP6StoredSourceDispatcher(f.env,{...f.options,observe:async()=>planned,fetchImpl:m.fetchImpl});
 assert.equal(out.acknowledgedGithubChildCount,8);assert.equal(out.inFlightCap,24);assert.equal(out.perTickCap,8);assert.equal(out.maxLeadMinutes,90);
 const near=f.mock({children:Array.from({length:23},(_,i)=>f.run(100+i,"in_progress","P5 SOURCE "+H("9")))});
 assert.equal((await runP6StoredSourceDispatcher(f.env,{...f.options,observe:async()=>planned,fetchImpl:near.fetchImpl})).acknowledgedGithubChildCount,1);
 });

test("W063/F010: final duplicate census fills existing capacity from complete signed due roster",async()=>{
 const f=fixture();
 const inputs=Array.from({length:12},(_,i)=>({...f.inputs[0],query_digest:(i+16).toString(16).padStart(64,"0")}));
 const fields={studyDayCount:1,eligibleDueDayCount:1,eligibleDueUnsubmitted:12,deferredDueCount:0};
 const plan=patch=>Object.defineProperty({...f.planned,candidateCount:12,...fields,...patch},"privateStoredChildInputProposals",{value:inputs});
 const children=inputs.slice(0,4).map((x,i)=>f.run(100+i,"completed","P5 SOURCE "+x.query_digest,"success"));
 const m=f.mock({children});
 const out=await runP6StoredSourceDispatcher(f.env,{...f.options,observe:async()=>plan({}),fetchImpl:m.fetchImpl});
 assert.equal(out.alreadySubmittedAtFinalReadCount,4);
 assert.equal(out.acknowledgedGithubChildCount,8);
 assert.equal(out.capacityDeferredCount,0);
 assert.deepEqual(m.posts.map(x=>x.inputs.query_digest),inputs.slice(4).map(x=>x.query_digest));
 assert.equal(out.perTickCap,8);assert.equal(out.inFlightCap,24);
 const near=f.mock({children:[...children,...Array.from({length:23},(_,i)=>f.run(200+i,"queued","P5 SOURCE "+H("9")))]});
 const n=await runP6StoredSourceDispatcher(f.env,{...f.options,observe:async()=>plan({}),fetchImpl:near.fetchImpl});
 assert.equal(n.acknowledgedGithubChildCount,1);assert.equal(n.capacityDeferredCount,7);
 for(const patch of [{eligibleDueUnsubmitted:13},{deferredDueCount:1},{eligibleDueDayCount:2},{eligibleDueDayCount:undefined}]){
  const bad=f.mock({children});
  const held=await runP6StoredSourceDispatcher(f.env,{...f.options,observe:async()=>plan(patch),fetchImpl:bad.fetchImpl});
  assert.equal(held.status,"HOLD_PRE_DISPATCH_NO_POST");assert.equal(bad.posts.length,0);
 }
});
test("W063/H063 S025/S038: final complete history reconciles deferred roster and exact overlap capacity",async()=>{
 const f=fixture(),inputs=Array.from({length:12},(_,i)=>({...f.inputs[0],run_day_index:i<8?"1":"2",query_digest:(i+16).toString(16).padStart(64,"0")}));
 const plan=patch=>Object.defineProperty({...f.planned,candidateCount:12,studyDayCount:2,eligibleDueDayCount:2,eligibleDueSignedBeforeChildHistory:12,eligibleDueUnsubmitted:null,alreadySubmittedGitHubChildren:null,deferredDueCount:0,childHistoryDeferredToDispatcher:true,completeGHChildRunHistoryConsulted:false,...patch},"privateStoredChildInputProposals",{value:inputs});
 const children=[...inputs.slice(8).map((p,i)=>f.run(100+i,"completed","P5 SOURCE "+p.query_digest,"success")),...Array.from({length:23},(_,i)=>f.run(200+i,"queued","P5 SOURCE "+H("9")))];
 const m=f.mock({children});
 const out=await runP6StoredSourceDispatcher(f.env,{...f.options,observe:async()=>plan({}),fetchImpl:m.fetchImpl});
 assert.equal(out.acknowledgedGithubChildCount,1);assert.equal(out.inFlightCap,24);assert.equal(out.eligibleDueDayCount,1);assert.equal(out.eligibleDueUnsubmitted,8);assert.equal(out.alreadySubmittedGitHubChildren,4);assert.equal(out.childHistoryReconciledAtDispatcher,true);
 assert.equal(m.calls.filter(([method,url])=>method==="GET"&&url.includes("phase5-one-signed-day-source-child-dispatch.yml/runs")).length,1);
 const overlap=f.mock({children:children.slice(4)});
 const both=await runP6StoredSourceDispatcher(f.env,{...f.options,observe:async()=>plan({}),fetchImpl:overlap.fetchImpl});
 assert.equal(both.inFlightCap,48);assert.equal(both.acknowledgedGithubChildCount,8);assert.equal(both.eligibleDueDayCount,2);
 for(const patch of [{eligibleDueSignedBeforeChildHistory:11},{eligibleDueUnsubmitted:12},{completeGHChildRunHistoryConsulted:true},{deferredDueCount:1}]){
  const bad=f.mock();const held=await runP6StoredSourceDispatcher(f.env,{...f.options,observe:async()=>plan(patch),fetchImpl:bad.fetchImpl});
  assert.equal(held.status,"HOLD_PRE_DISPATCH_NO_POST");assert.equal(bad.calls.length,0);
 }
});
test("W063/H063 F003/F010/F016: exact D18/D19 signed plan overlap requires 48 prearms at 90m, not a new paid slot",()=>{
 const plans=[18,19].map(d=>JSON.parse(readFileSync("data-collection/phase5/planning/phase6-source-day-"+d+".json","utf8")));
 const times=plans.flatMap(p=>p.templates.map(q=>Date.parse(q.scheduledRequestUtc)));
 const bySlot=new Map();for(const t of times)bySlot.set(t,(bySlot.get(t)??0)+1);
 const peak=Math.max(...times.map(t=>times.filter(x=>x>t&&x<=t+90*60000).length));
 assert.equal(peak,48);assert.equal(Math.max(...bySlot.values()),8);
 assert.equal(bySlot.get(Date.parse("2026-12-14T18:15:00.000Z")),8);
 assert.equal(bySlot.get(Date.parse("2026-12-14T21:30:00.000Z")),8);
});
test("T057 W063/H063: two authenticated proposal days can use bounded overlap capacity, single-day and invalid scope cannot",async()=>{
 const f=fixture(),extra=f.inputs.map((p,i)=>({...p,run_day_index:"2",query_digest:H(String(i+1))})),inputs=[...f.inputs,...extra];
 const plan=xs=>Object.defineProperty({...f.planned,candidateCount:xs.length},"privateStoredChildInputProposals",{value:xs});
 for(const [active,expected] of [[24,8],[40,8],[47,1],[48,0],[49,0]]){
  const m=f.mock({children:Array.from({length:active},(_,i)=>f.run(100+i,"in_progress","P5 SOURCE "+H("9")))});
  const out=await runP6StoredSourceDispatcher(f.env,{...f.options,observe:async()=>plan(inputs),fetchImpl:m.fetchImpl});
  assert.equal(out.acknowledgedGithubChildCount,expected);
  assert.equal(out.inFlightCap,48);assert.equal(out.perTickCap,8);
  assert.equal(out.capacityDeferredCount,8-expected);assert.equal(m.posts.length,expected);
  assert.equal(out.paidGetsCertifiedByParent,0);
 }
 const single=f.mock({children:Array.from({length:24},(_,i)=>f.run(100+i,"in_progress","P5 SOURCE "+H("9")))});
 const ordinary=await runP6StoredSourceDispatcher(f.env,{...f.options,observe:async()=>plan(f.inputs),fetchImpl:single.fetchImpl});
 assert.equal(ordinary.inFlightCap,24);assert.equal(ordinary.acknowledgedGithubChildCount,0);
 const invalid=f.mock(),three=[...inputs.slice(0,7),{...inputs[7],run_day_index:"3"}];
 const held=await runP6StoredSourceDispatcher(f.env,{...f.options,observe:async()=>plan(three),fetchImpl:invalid.fetchImpl});
 assert.equal(held.status,"HOLD_PRE_DISPATCH_NO_POST");assert.equal(invalid.posts.length,0);assert.equal(invalid.calls.length,0);
});

test("W063/H063 T057: deadline-first single-day prefix retains authenticated deferred second-day capacity",async()=>{
 const f=fixture();
 const inputs=[...f.inputs,...f.inputs.map((p,i)=>({...p,query_digest:H(String(i+1))}))];
 const full={studyDayCount:2,eligibleDueDayCount:2,eligibleDueUnsubmitted:12,deferredDueCount:4};
 const plan=fields=>Object.defineProperty({...f.planned,candidateCount:8,...fields},"privateStoredChildInputProposals",{value:inputs});
 const active=Array.from({length:32},(_,i)=>f.run(100+i,"in_progress","P5 SOURCE "+H("9")));
 const m=f.mock({children:active}),out=await runP6StoredSourceDispatcher(f.env,{...f.options,observe:async()=>plan(full),fetchImpl:m.fetchImpl});
 assert.equal(out.inFlightCap,48);assert.equal(out.acknowledgedGithubChildCount,8);assert.equal(out.eligibleDueDayCount,2);
 const ordinary=f.mock({children:active});
 const single=await runP6StoredSourceDispatcher(f.env,{...f.options,observe:async()=>plan({...full,eligibleDueDayCount:1}),fetchImpl:ordinary.fetchImpl});
 assert.equal(single.inFlightCap,24);assert.equal(ordinary.posts.length,0);
 for(const patch of [{studyDayCount:1},{eligibleDueDayCount:3},{eligibleDueUnsubmitted:8},{deferredDueCount:0},{unavailableSelectedDayCount:1},{eligibleDueDayCount:0}]){
  const mock=f.mock({children:active});
  const held=await runP6StoredSourceDispatcher(f.env,{...f.options,observe:async()=>plan({...full,...patch}),fetchImpl:mock.fetchImpl});
  assert.equal(held.status,"HOLD_PRE_DISPATCH_NO_POST");assert.equal(mock.posts.length,0);assert.equal(mock.calls.length,0);
 }
});

test("exact explicit SOURCE parent route preserves both trigger histories and original release gates",async()=>{
 const f=fixture(),manual={...f.env,GITHUB_EVENT_NAME:"workflow_dispatch",P6_CURRENT_PARENT_DISPATCH_CONFIRM:"RUN_CURRENT_SIGNED_SOURCE_PARENT"};
 assert.doesNotThrow(()=>admitP6StoredSourceDispatcher(manual));
 for(const change of [{P6_CURRENT_PARENT_DISPATCH_CONFIRM:"RUN_CURRENT_SIGNED_POST_PARENT"},{P6_CURRENT_PARENT_DISPATCH_CONFIRM:""},{V39_PHASE6_PROCESS_ARMED:"0"},{V39_P5_SEVEN_REST_BUDGET_SIGNED:"0"}])
  assert.throws(()=>admitP6StoredSourceDispatcher({...manual,...change}),/NO_EXACT_INDEPENDENT/);
 const m=f.mock({currentEvent:"workflow_dispatch"});
 const out=await runP6StoredSourceDispatcher(manual,{...f.options,fetchImpl:m.fetchImpl,observe:async(e,o)=>{
  assert.equal(e.GITHUB_EVENT_NAME,"workflow_dispatch");
  assert.equal(e.P6_PRIVATE_SOURCE_PARENT_RO_CONFIRM,"READ_ONLY_AUTHENTIC_PRIVATE_DAY_SOURCE_NO_PROVIDER_NO_DISPATCH");
  assert.equal(e.V39_PHASE6_PROCESS_ARMED,"0");
  return f.options.observe(e,o);
 }});
 assert.equal(out.acknowledgedGithubChildCount,4);
 assert.equal(m.calls.filter(([method,url])=>method==="GET"&&url.includes("queue-main-scheduled")).length,2);
 const job={name:"separately-authorized-stored-source-children",status:"completed",conclusion:"failure",
  steps:[{name:"Dispatch stored SOURCE exact children",conclusion:"failure"}]};
 const prior=f.run(12344,"completed","parent","failure");
 for(const [e,opts] of [[manual,{currentEvent:"workflow_dispatch",previous:[prior],jobs:[job]}],
  [f.env,{previousManual:[prior],jobs:[job]}],[manual,{currentEvent:"workflow_dispatch",missingOther:true}]]){
  const h=f.mock(opts);
  assert.equal((await runP6StoredSourceDispatcher(e,{...f.options,fetchImpl:h.fetchImpl})).status,"HOLD_PRE_DISPATCH_NO_POST");
  assert.equal(h.posts.length,0);
 }
});

// Original queue and signed inputs stay authoritative; no provider or DB.
test("90-minute lookahead retains legacy and original queue limits, no invented due day",()=>{
 const row=(n,m)=>({queryDigestSha256:H(String(n)),runDayIndex:n,status:"DUE_SOON_REVIEW_REQUIRED_NO_PAID_DISPATCH",
  plannedDispatchUtc:new Date(Date.parse(clock)+m*60000).toISOString(),
  latestDispatchUtc:new Date(Date.parse(clock)+(m+10)*60000).toISOString()});
 const scan={schema:"v39.phase5.github-upcoming-source-queue-observer.v1",providerCalls:0,databaseWrites:0,
  externalGithubDispatches:0,signedDaySourceBatch:null,signedPacketHandoff:null,
  candidates:[row(1,36),row(2,90),row(3,91)],observedQueries:3,manifestSha256:H("1"),checkedAtDatabaseUtc:clock};
 assert.deepEqual(selectP6DueSourceDays(scan,35).dayIndices,[]);
 assert.deepEqual(selectP6DueSourceDays(scan,90).dayIndices,[1,2]);
 assert.equal(selectP6DueSourceDays(scan,105).deferredDueDayCount,1);
 assert.throws(()=>selectP6DueSourceDays(scan,120),/UNREVIEWED_SOURCE_LOOKAHEAD/);
 scan.candidates[2]=row(3,106);
 assert.throws(()=>selectP6DueSourceDays(scan,90),/ORIGINAL_DUE_WINDOW_DRIFT/);
});
test("core lanes retain their original intervals without top-of-hour or mutual same-minute starts",()=>{
 const lanes=[["phase5-source-upcoming-queue-main-scheduled-readonly.yml",10],
  ["phase6-nonpaid-source-day-prepare-publish.yml",10],
  ["phase5-cd-github-bounded-pre-tick.yml",5],
  ["phase5-cd-github-one-queued-t24-witness-main-manual.yml",5],
  ["phase5-cd-github-existing-queue-lease-watchdog.yml",5],
  ["phase6-private-later-enrollment.yml",10]];
 const minuteOwners=new Set();
 for(const [file,interval] of lanes){
  const raw=readFileSync(new URL("../.github/workflows/"+file,import.meta.url),"utf8");
  const m=raw.match(/cron: '([0-9,]+) \* \* \* \*'/);
  assert.ok(m,file);
  const minutes=m[1].split(",").map(Number);
  assert.equal(minutes.length,60/interval,file);
  for(let i=0;i<minutes.length;i++){
   const minute=minutes[i];assert.ok(minute>0&&minute<60,file);
   assert.equal((minutes[(i+1)%minutes.length]-minute+60)%60,interval,file);
   assert.ok(!minuteOwners.has(minute),"same core minute "+minute);minuteOwners.add(minute);
  }
 }
 assert.equal(minuteOwners.size,54);
});

test("approved new executable can dispatch unchanged historical study policy, but wrong runtime/rights cannot",async()=>{
 const f=fixture(),old="9c9cddb1aaeb04934d94af2937ee158e6d991f6c",head="7".repeat(40);
 for(const key of ["V39_P5_APPROVED_CODE_SHA","V39_P5_QUEUE_APPROVED_CODE_SHA","P6_PRIVATE_SOURCE_PARENT_RO_MAIN_SHA"])f.env[key]=old;
 f.env.P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64=Buffer.from(JSON.stringify({...trust,reviewedCodeSha:old})).toString("base64");
 f.env.GITHUB_SHA=head;f.env.P6_PHASE5B_RUNTIME_EXECUTABLE_SHA=head;
 assert.doesNotThrow(()=>admitP6StoredSourceDispatcher(f.env));
 const m=f.mock();const out=await runP6StoredSourceDispatcher(f.env,{...f.options,fetchImpl:m.fetchImpl});
 assert.equal(out.acknowledgedGithubChildCount,4);assert.deepEqual(m.posts.map(x=>x.inputs),f.inputs);
 for(const bad of [{P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:""},{P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:"8".repeat(40)},{V39_P5_APPROVED_CODE_SHA:"9".repeat(40)},{V39_PHASE5_SOURCE_RIGHTS_APPROVED:"0"},{GITHUB_RUN_ATTEMPT:"2"}])
  assert.throws(()=>admitP6StoredSourceDispatcher({...f.env,...bad}),/NO_EXACT_INDEPENDENT/);
});

test("T057 explains safe preflight hold, already submitted work and capacity deferrals without changing dispatch authority",async()=>{
 const f=fixture();Object.assign(f.planned,{eligibleDueUnsubmitted:6,alreadySubmittedGitHubChildren:2,deferredDueCount:2,missedOrStoppedCensored:3});
 const m=f.mock({children:Array.from({length:24},(_,i)=>f.run(100+i,"queued","P5 SOURCE "+H("9")))});
 const cap=await runP6StoredSourceDispatcher(f.env,{...f.options,fetchImpl:m.fetchImpl});
 assert.equal(cap.capacityDeferredCount,4);assert.equal(cap.availableInFlightSlots,0);assert.equal(cap.eligibleDueUnsubmitted,6);
 assert.equal(cap.deferredDueCount,2);assert.equal(cap.acknowledgedGithubChildCount,0);assert.equal(m.posts.length,0);
 const prior=f.run(12344,"completed","parent","failure"),job={name:"separately-authorized-stored-source-children",status:"completed",conclusion:"failure",
  steps:[{name:"Dispatch stored SOURCE exact children",conclusion:"failure"}]};
 const uncertain=f.mock({previous:[prior],jobs:[job]});
 const hold=await runP6StoredSourceDispatcher(f.env,{...f.options,fetchImpl:uncertain.fetchImpl});
 assert.equal(hold.preDispatchHoldStage,"PRIOR_DISPATCH_CERTAINTY");assert.equal(uncertain.posts.length,0);
 const absent=f.mock();const err=await runP6StoredSourceDispatcher(f.env,{...f.options,fetchImpl:absent.fetchImpl,observe:async()=>{throw Error("PRIVATE_UNSAFE_DETAIL")}});
 assert.equal(err.preDispatchHoldStage,"SOURCE_OBSERVATION");assert(!JSON.stringify(err).includes("PRIVATE_UNSAFE_DETAIL"));
 const dup=f.mock({children:f.inputs.map((x,i)=>f.run(10+i,"completed","P5 SOURCE "+x.query_digest,"success"))});
 const seen=await runP6StoredSourceDispatcher(f.env,{...f.options,fetchImpl:dup.fetchImpl});
 assert.equal(seen.alreadySubmittedAtFinalReadCount,4);assert.equal(seen.capacityDeferredCount,0);assert.equal(dup.posts.length,0);
});

test("T057 no-due SOURCE metadata preserves DB clock and count, not full coverage",async()=>{
 const f=fixture(),base={status:"NO_DUE_SOURCE_DAYS_NO_PRIVATE_READ_OR_DISPATCH",providerCalls:0,databaseWrites:0,githubDispatches:0,paidPhase6Go:false};
 for(const [fields,expected] of [[{observedActualSourceQueueQueries:12,observedSourceDatabaseClockUtc:clock},[12,clock,true]],
  [{observedActualSourceQueueQueries:0,observedSourceDatabaseClockUtc:clock},[0,clock,true]],
  [{observedActualSourceQueueQueries:701,observedSourceDatabaseClockUtc:"bad"},[null,null,false]],
  [{observedActualSourceQueueQueries:1,observedSourceDatabaseClockUtc:"2026-11-15T05:55:00.000Z"},[1,"2026-11-15T05:55:00.000Z",false]],
  [{},[null,null,false]]]){
  const m=f.mock(),out=await runP6StoredSourceDispatcher(f.env,{...f.options,fetchImpl:m.fetchImpl,observe:async()=>({...base,...fields,privateFlightContent:"NEVER_LOG"})});
  assert.equal(out.status,"NO_DUE_SOURCE_NO_DISPATCH");
  assert.deepEqual([out.observedActualSourceQueueQueries,out.observedSourceDatabaseClockUtc,out.queueObservationFresh],expected);
  assert.equal(out.maxLeadMinutes,90);assert.equal(out.fullSignedCalendarCoverageVerified,false);
  assert.equal(out.acknowledgedGithubChildCount,0);assert.equal(out.paidGetsCertifiedByParent,0);
  assert.equal(m.calls.length,0);assert(!JSON.stringify(out).includes("NEVER_LOG"));
 }
 const m=f.mock(),out=await runP6StoredSourceDispatcher(f.env,{...f.options,fetchImpl:m.fetchImpl,observe:async()=>({...base,status:"SELECTED_SOURCE_DAY_REVIEWS_UNAVAILABLE_NO_DISPATCH",observedActualSourceQueueQueries:3,observedSourceDatabaseClockUtc:clock,unavailableSelectedDayCount:1,unavailableSelectedDueQueryCount:2})});
 assert.equal(out.queueObservationFresh,true);assert.equal(out.observedActualSourceQueueQueries,3);assert.equal(out.unavailableSelectedDueQueryCount,2);assert.equal(m.calls.length,0);
});

test("T094 prior all-attempt history is read with bounded parallel GETs and every uncertain result still holds",async()=>{
 const rows=Array.from({length:13},(_,i)=>({id:i+100}));
 let active=0,peak=0,reads=0;
 const fetcher=async(url,opts)=>{
  assert.equal(opts.method,"GET");assert.match(url,/\/jobs\?per_page=100&filter=all$/);
  reads++;active++;peak=Math.max(peak,active);
  await new Promise(resolve=>setImmediate(resolve));active--;
  return {ok:true,json:async()=>({total_count:1,jobs:[{name:"separately-authorized-stored-source-children",status:"completed",conclusion:"success",steps:[{name:"Dispatch stored SOURCE exact children",conclusion:"success"}]}]})};
 };
 await proveNoPriorUncertainStoredDispatch({history:{workflow_runs:rows},currentRunId:100,fetcher,headers:{}});
 assert.equal(reads,12);assert.equal(peak,4);assert.equal(active,0);
 reads=0;const uncertain=async(url,opts)=>{
  if(url.includes("/runs/103/"))return {ok:true,json:async()=>({total_count:1,jobs:[{name:"separately-authorized-stored-source-children",status:"completed",conclusion:"failure",steps:[{name:"Dispatch stored SOURCE exact children",conclusion:"failure"}]}]})};
  return fetcher(url,opts);
 };
 await assert.rejects(proveNoPriorUncertainStoredDispatch({history:{workflow_runs:rows},currentRunId:100,fetcher:uncertain,headers:{}}),/PREVIOUS_DISPATCH_UNCERTAIN_NO_REPLAY/);
 assert.equal(active,0);assert.equal(reads,3);
});
test("T094 freshness expiry after a real ACK retains the exact undispatched denominator and never replays",async()=>{
 const f=fixture(),m=f.mock();let current=Date.parse(clock);
 const fetchImpl=async(url,opts)=>{
  const result=await m.fetchImpl(url,opts);
  if(opts.method==="POST")current=Date.parse(clock)+121000;
  return result;
 };
 const out=await runP6StoredSourceDispatcher(f.env,{...f.options,fetchImpl,now:()=>current});
 assert.equal(out.status,"STALE_REMAINING_PLAN_DEFERRED_NO_REPLAY");
 assert.equal(out.acknowledgedGithubChildCount,1);
 assert.equal(out.staleDeferredCount,3);
 assert.equal(out.remainingDueNotDispatchedCount,3);
 assert.equal(out.capacityDeferredCount,0);
 assert.equal(out.providerCallsByParent,0);
 assert.equal(m.posts.length,1);
});

test("paused or otherwise refused queued SOURCE admission is a safe preflight HOLD before any I/O",async()=>{
 const f=fixture();
 for(const change of [{P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false"},{P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:""},{V39_PHASE6_PROCESS_ARMED:"0"},{GITHUB_RUN_ATTEMPT:"2"},{AERODATABOX_API_KEY:"forbidden"}]){
  const env={...f.env,...change};
  assert.throws(()=>admitP6StoredSourceDispatcher(env),/NO_EXACT_INDEPENDENT/);
  const result=await runP6StoredSourceDispatcher(env,{
   observe:async()=>assert.fail("no DB observation after refused release"),
   fetchImpl:async()=>assert.fail("no GitHub network call after refused release")});
  assert.equal(result.status,"HOLD_PRE_DISPATCH_NO_POST");
  assert.equal(result.preDispatchHoldStage,"SOURCE_RELEASE_ADMISSION");
  assert.equal(result.acknowledgedGithubChildCount,0);
  assert.equal(result.providerCallsByParent,0);
  assert.equal(result.databaseWritesByParent,0);
 }
});
