import test from "node:test";
import assert from "node:assert/strict";
import {inspectDay8Plan} from "../scripts/v39_phase6_day08_plan_preflight.mjs";
import {PILOT_MANIFEST,PILOT_CALENDAR,PILOT_PRE_REQUIRED_FLAGS} from "../scripts/v39_phase5b_prospective_source_pilot_owner.mjs";
import {admitHostedDay8DispatchScope,dispatchHostedDay8SourceOnce,assessHostedDay8T24Continuation,hostedDay8PublicationWindow} from "../scripts/v39_phase5b_hosted_day8_dispatch_v39.mjs";
const head="b".repeat(40),parent=70123,H=x=>x.repeat(64),iso=x=>new Date(x).toISOString(),p=inspectDay8Plan();
const env={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
 GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_ACTOR:"HKcode22",GITHUB_TRIGGERING_ACTOR:"HKcode22",GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:String(parent),
 GITHUB_SHA:head,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:head,P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:head,
 P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA:head,P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256:H("e"),
 P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:head+":"+head,
 P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM:"c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027:f2f2d42c553c3dc22e8bbd9d9fcd9b3da03bca86",
 P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",
 P6_PRIVATE_SOURCE_PARENT_RO_ENABLED:"true",P6_PRIVATE_SOURCE_REVIEW_MODE:"stored",P6_PRIVATE_SOURCE_PARENT_RO_CONFIRM:"RUN_CURRENT_SIGNED_SOURCE_POST_CYCLE",
 V39_P5_MANIFEST_SHA256:PILOT_MANIFEST,V39_P5_CALENDAR_HASH:PILOT_CALENDAR,ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",V39_PHASE6_OWNER_APPROVED:"0",...PILOT_PRE_REQUIRED_FLAGS};
function fixture(horizon="T-24h"){
 const plan=p.horizons.find(x=>x.horizon===horizon),at=Date.parse(plan.prearmOpensUtc)+10000,now=iso(at),events=[],calls=[];
 const observation={status:"SIGNED_PRIVATE_DAY_SOURCE_AND_ACTUAL_DB_DUE_REVIEW_ONLY_NO_DISPATCH",hostedDay8ReadOnly:true,hostedDay8Horizon:horizon,
  originalPrearmWindowOpen:true,originalFirstWindowObservedQueries:4,allFourUnreservedDue:true,candidateCount:4,completeGHChildRunHistoryConsulted:true,
  realPgQueriesReadWithOriginalSourceLogin:true,protectedDayEpochsReadWithSeparateReaderLogin:true,paidPhase6Go:false,providerCalls:0,databaseWrites:0,githubDispatches:0,observedSourceDatabaseClockUtc:now};
 const candidates=plan.firstQueryKeys.map((queryKey,i)=>({queryKey,childInputs:{signed_registry_file:"PRIVATE_STORED",frozen_release_file:"PRIVATE_STORED",
  query_digest:H(String(i+1)),run_day_index:"8",confirm:"ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET",private_transport:"stored",
  private_confirm:"ONE_PRIVATE_SOURCE_ORIGINAL_P5_CHILD_SAME_JOB_ONE_GET",routing_intent_sha256:H("a"),day_index_revision:"1",day_index_sha256:H("c")}})).reverse();
 const ledger={status:"REST_LEDGER_RECONCILED_NOT_BILLING_OR_PAID_GO",manifestSha256:PILOT_MANIFEST,calendarSha256:PILOT_CALENDAR,
  observedAtUtc:now,snapshotObservedAtUtc:now,mismatchCount:0,providerCalls:0,databaseWrites:0,phase6PaidGo:false,providerBillingVerified:false,
  elapsedWindowsReusable:false,readOnlyRepeatableRead:true,protectedFloor:1000,unresolvedDatabaseStops:0,currentAndFutureDateUnreservedUpperBound:30000,
  aggregateProjectionVerified:true,directBudgetTableRead:false,day8SourceBaseBudgetCells:["2026-12-02","2026-12-03"].map(day=>({day,category:"FIDS_BASE_UNITS",plannedUnits:16,reservedUnits:0}))};
 const budget={status:"HOSTED_BUDGET_LEDGER_RECONCILED_NO_PAID_GO",reviewedMainSha:head,actualRestrictedReaderVerified:true,actualLedgerReadVerified:true,ledgerReconciled:true,ledger};
 const account={status:"FREE_ACCOUNT_PREARM_STABLE_ZERO_ACTIVE_SUBSCRIPTIONS_NO_PAID_PROVIDER",balancesStable:true,activeBillableSubscriptions:0,
  providerFreeReads:3,providerPaidGets:0,providerMutations:0,holdReasons:[],apiUnitsRemaining:32000,observedAtUtc:now};
 const read=()=>({status:events.length?"ORIGINAL_DURABLE_CUSTODY_EXISTS_NO_REPLAY":"NO_RECORDED_CUSTODY_NOT_ADMISSION",events:[...events],
  independentRestrictedReadback:true,observedAtUtc:now,permitDispatch:false,phase6PaidGo:false});
 const ports={now:()=>at,guard:async()=>{},readCustody:async()=>read(),appendCustody:async(operation,ordinal,childRunId)=>{
  const event={operation,ordinal,childRunId,parentRunId:parent,reviewedMainSha:head,recordedAtUtc:now};events.push(event);calls.push(["commit",ordinal]);
  return {...read(),status:"COMMITTED_EXACT_OPERATION_EVENT_NOT_PAID_PROOF",event,operationalCustodyWrites:1};
 },submit:async(workflow,payload)=>{calls.push(["dispatch",payload.inputs.query_digest]);const n=80000+events.length;
  return {workflow_run_id:n,run_url:"https://api.github.com/repos/HKcode22/ReplitTranvr/actions/runs/"+n,html_url:"https://github.com/HKcode22/ReplitTranvr/actions/runs/"+n};}};
 return {env,at,now,events,calls,ports,input:{observation,candidates,history:{total_count:0,workflow_runs:[]},budget,account}};
}
test("hosted bounded release independent and not ordinary Phase6",()=>{
 assert.equal(admitHostedDay8DispatchScope(env).parentRunId,parent);
 for(const patch of [{P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA:""},{V39_PHASE6_PROCESS_ARMED:"1"},{P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"true"},{GITHUB_ACTOR:"other"},{AERODATABOX_API_KEY:"fixture-only"}])
  assert.throws(()=>admitHostedDay8DispatchScope({...env,...patch}),/HOLD_/);
});
test("hosted SOURCE exact slot order, committed intent and each read-back ACK before next request; no replay",async()=>{
 const f=fixture(),out=await dispatchHostedDay8SourceOnce(env,f.input,f.ports);
 assert.equal(out.workflowDispatches,4);assert.deepEqual(f.calls.map(x=>x[0]),["commit","dispatch","commit","dispatch","commit","dispatch","commit","dispatch","commit"]);
 assert.deepEqual(f.calls.filter(x=>x[0]==="dispatch").map(x=>x[1]),[H("1"),H("2"),H("3"),H("4")]);
 assert.equal((await dispatchHostedDay8SourceOnce(env,f.input,f.ports)).workflowDispatches,0);
 assert.equal(f.calls.length,9);assert.equal(out.phase6PaidGo,false);
});
test("unknown ACK readback stops remaining requests and prior intent prevents a retry",async()=>{
 const f=fixture(),write=f.ports.appendCustody;f.ports.appendCustody=async(...a)=>{const x=await write(...a);return a[1]===1?{...x,independentRestrictedReadback:false}:x;};
 const out=await dispatchHostedDay8SourceOnce(env,f.input,f.ports);assert.equal(out.workflowDispatches,1);assert.deepEqual(out.acknowledgedRunIds,[]);
 assert.equal((await dispatchHostedDay8SourceOnce(env,f.input,f.ports)).workflowDispatches,0);
 assert.equal(f.calls.filter(x=>x[0]==="dispatch").length,1);
});
test("no dispatch or intent on budget shortage, prior child, partial exact scope, or missing later witness",async()=>{
 for(const fault of ["budget","history","scope","witness"]){
  const f=fixture(fault==="witness"?"T-6h":"T-24h");
  if(fault==="budget")f.input.budget.ledger.day8SourceBaseBudgetCells[0].reservedUnits=9;
  if(fault==="history")f.input.history={total_count:1,workflow_runs:[{id:90001,display_title:"P5 SOURCE "+H("1"),status:"completed"}]};
  if(fault==="scope")f.input.candidates.pop();
  await assert.rejects(dispatchHostedDay8SourceOnce(env,f.input,f.ports),/HOLD_|Cannot read/);
  assert.equal(f.calls.length,0);
 }
});
test("later witness requires exact original reserved run-to-public slot and four terminal original ACKs",()=>{
 const plan=p.horizons[0],at=Date.parse("2026-12-02T20:45:10.000Z"),clock=iso(at);
 const events=[null,80001,80002,80003,80004].map((childRunId,ordinal)=>({operation:"SOURCE:T-24h",ordinal,childRunId,
  reviewedMainSha:head,parentRunId:parent,recordedAtUtc:plan.prearmOpensUtc}));
 const custody={events,observedAtUtc:clock,independentRestrictedReadback:true,permitDispatch:false,phase6PaidGo:false};
 const runs=events.slice(1).map((e,i)=>({id:e.childRunId,head_sha:head,head_branch:"main",path:".github/workflows/phase5-one-signed-day-source-child-dispatch.yml",
  event:"workflow_dispatch",run_attempt:1,actor:{login:"github-actions[bot]"},triggering_actor:{login:"github-actions[bot]"},
  created_at:plan.prearmOpensUtc,status:"completed",conclusion:"success",display_title:"P5 SOURCE "+H(String(i+1))}));
 const witness={schema:"v39.phase5b.hosted-day8-t24-preservation-readonly.v1",reviewedMainSha:head,observedAtUtc:clock,snapshotObservedAtUtc:clock,
  minimumEvidenceExpiryUtc:"2026-12-03T02:00:00.000Z",independentRestrictedReadback:true,actualRestrictedReaderVerified:true,aggregateProjectionVerified:true,
  independentOwnerReadback:false,completeOriginalCutoffsObserved:true,status:"HOSTED_T24_WITNESSED_PACKET_B_AGGREGATE_OBSERVED_NO_GO",
  unresolvedDatabaseStops:0,uncertain_rows:0,witnessed_packet_b_rows:1,runDayIndex:8,horizon:"T-24h",source_opportunities:4,
  providerCalls:0,databaseWrites:0,paidAdmissionGranted:false,phase6PaidGo:false,originalReservedRunIds:[{queryKey:plan.firstQueryKeys[0],runId:80001}]};
 const base={head,custody,runs,witness,now:at};assert.equal(assessHostedDay8T24Continuation(base).verified,true);
 assert.throws(()=>assessHostedDay8T24Continuation({...base,witness:{...witness,originalReservedRunIds:[{queryKey:plan.firstQueryKeys[0],runId:80002}]}}),/ORIGINAL_ATTEMPT_RUN_BINDING/);
 assert.throws(()=>assessHostedDay8T24Continuation({...base,runs:runs.slice(1)}),/COMPLETE_ORIGINAL_T24_ACKS/);
});

test("publication yields to original T90 prearm and never retimes the earliest POST",()=>{
 const plan=p.horizons.find(x=>x.horizon==="T-90m");
 assert.equal(hostedDay8PublicationWindow(Date.parse(plan.prearmOpensUtc)),null);
 assert.equal(hostedDay8PublicationWindow(Date.parse("2026-12-03T05:43:00.000Z")),null);
 assert.ok(hostedDay8PublicationWindow(Date.parse("2026-12-03T00:00:01.000Z")));
});

 
// Exact original hosted run fixtures, no real GitHub/DB/provider transport.
import {runHostedDay8Continuation} from "../scripts/v39_phase5b_hosted_day8_source_runtime_v39.mjs";
import {readProspectivePilotScope,PILOT_WORKFLOW} from "../scripts/v39_phase5b_prospective_source_pilot_owner.mjs";
import {CONDITIONAL_PAID_WORKFLOW} from "../scripts/v39_phase5b_conditional_post_pilot_owner.mjs";
import {HOSTED_PUBLICATION_WORKFLOW,HOSTED_PUBLICATION_TITLE} from "../scripts/v39_phase5b_hosted_day8_dispatch_v39.mjs";
function continuationFixture({duringAdmission=false}={}){
 const scope=readProspectivePilotScope("T-6h",undefined,8),sourceAt=Date.parse(scope.prearmOpensUtc)+1000;
 const pubAt=Date.parse("2026-12-03T00:01:00.000Z"),W=Date.parse("2026-12-03T06:00:00.000Z"),at=duringAdmission?W-600000:W+30000;
 const slots=["HUB","MID_A","MID_B","REGIONAL"],digests=slots.map((_,i)=>H(String(i+1)));
 const policy=H("e"),custody=new Map(),runs=new Map(),artifacts=new Map(),calls=[],submitted=[],packetAt=i=>H(["a","b","c","d"][i]),routeAt=i=>H(["5","6","7","8"][i]);
 const put=(operation,ids,time)=>custody.set(operation,[null,...ids].map((childRunId,ordinal)=>({operation,ordinal,childRunId,parentRunId:parent,reviewedMainSha:head,recordedAtUtc:iso(time)})));
 const run=(id,workflow,title,time)=>({id,head_sha:head,head_branch:"main",path:".github/workflows/"+workflow,event:"workflow_dispatch",run_attempt:1,actor:{login:"github-actions[bot]"},triggering_actor:{login:"github-actions[bot]"},created_at:iso(time),display_title:title,status:"completed",conclusion:"success"});
 put("SOURCE:T-6h",[81001,81002,81003,81004],sourceAt);
 for(let i=0;i<4;i++)runs.set(81001+i,run(81001+i,PILOT_WORKFLOW,"P5 SOURCE "+digests[i],sourceAt));
 const addPublication=i=>{
  const id=82001+i,slot=slots[i],q=digests[i],packet=packetAt(i);
  put("PUBLISH:"+slot,[id],pubAt);
  runs.set(id,run(id,HOSTED_PUBLICATION_WORKFLOW,HOSTED_PUBLICATION_TITLE+q,pubAt));
  artifacts.set(id,{schema:"v39.phase5b.conditional-post-publication-readback.v1",status:"CONDITIONAL_POST_PACKET_AND_DAY_APPEND_VERIFIED_NO_GO",repository:"HKcode22/ReplitTranvr",headSha:head,runId:String(id),runAttempt:1,observedAtUtc:iso(pubAt+1000),policyCommitmentSha256:policy,sourceQuerySha256:q,runDayIndex:8,indexRevision:i+2,indexSha256:H("b"),shardIndex:i+1,postPacketSha256:packet,routingIntentSha256:routeAt(i),childDispatchEarliestUtc:iso(W-900000),postDispatchEarliestUtc:iso(W-300000),postDispatchHardLatestUtc:iso(W-60000),assessmentWatermarkUtc:iso(W),providerCalls:0,paidReservations:0,phase6PaidGo:false});
  return id;
 };
 const addPost=i=>{
  addPublication(i);
  const id=83001+i,slot=slots[i],postAt=W-840000;
  put("POST:"+slot,[id],postAt);
  runs.set(id,run(id,CONDITIONAL_PAID_WORKFLOW,"P5 POST "+packetAt(i),postAt));
  artifacts.set(id,{schema:"v39.phase5b.conditional-post-execution-readback.v1",status:"CONDITIONAL_POST_ACTUAL_ORIGINAL_AND_DURABLE_TARGET_VERIFIED",repository:"HKcode22/ReplitTranvr",headSha:head,runId:String(id),runAttempt:1,observedAtUtc:iso(W+1000),postPacketSha256:packetAt(i),providerOriginalCommitted:true,reservedApiUnits:2,independentlyReadBack:true,sourceMappingPersisted:false,verifiedGroupCount:1,conditionalObserved:1,physicalObserved:0,actualPhysicalEventCertified:false,physicalFieldObservability:{schema:"v39.phase5b.same-original-physical-field-observability.v1",status:"REPORTED_FIELDS_UNVERIFIED_PHYSICAL_LABEL",originalPostDepartureRows:1,postGenericScheduledRows:1,postRevisedRows:1,postRunwayRows:0,matchedNativePostObservations:0,idlessReportedServiceObservations:1,retainedPrePostNotObserved:0,reportedGateBeforeRunwayObservations:0,reportedGateAfterRunwayObservations:0,actualGateOutNumericCandidates:0,physicalGateOutLabels:0,physicalRunwayLabels:0}});
  return id;
 };
 const readCustody=async operation=>({events:custody.get(operation)??[],observedAtUtc:iso(at),independentRestrictedReadback:true,permitDispatch:false,phase6PaidGo:false});
 const args={ctx:{head,parentRunId:parent,reviewSha256:policy},ports:{readCustody,now:()=>at,guard:async()=>{calls.push("dispatch-guard");}},get:async path=>{const x=runs.get(Number(path.split("/").at(-1)));assert.ok(x);return x;},guard:async()=>{},clock:()=>at,mode:"POST",
  readHistory:async()=>{calls.push("history");throw Error("unexpected new admission");},readBudget:async()=>{throw Error("unexpected new admission");},readAccount:()=>{throw Error("unexpected new admission");},
  observeWorkflow:async(c,o)=>{calls.push(o.id);const receipt=artifacts.get(o.id),proof={head,runId:o.id,startedAt:Date.parse(o.run.created_at),completedAt:o.workflow===CONDITIONAL_PAID_WORKFLOW?W+1000:pubAt+1000,now:at};o.validateReceipt(receipt,proof);return {receipt};}};
 const environment={...env,P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1",P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256:policy};
 const allowNewAdmissions=()=>{
  const base=fixture(),budget=base.input.budget,account=base.input.account;
  Object.assign(budget.ledger,{observedAtUtc:iso(at),snapshotObservedAtUtc:iso(at),day8OutcomeBudgetCell:{day:"2026-12-03",category:"OUTCOME_REST_UNIT_BUDGET",plannedUnits:8,reservedUnits:0}});
  account.observedAtUtc=iso(at);
  args.readBudget=async()=>budget;args.readAccount=()=>account;
  args.readHistory=async workflow=>{const workflow_runs=[...runs.values()].filter(r=>r.path===".github/workflows/"+workflow);return {workflow_runs,total_count:workflow_runs.length};};
  args.ports.appendCustody=async(operation,ordinal,childRunId)=>{
   const events=custody.get(operation)??[];
   assert.equal(events.length,ordinal);
   const event={operation,ordinal,childRunId,parentRunId:parent,reviewedMainSha:head,recordedAtUtc:iso(at)};
   custody.set(operation,[...events,event]);
   return {...await readCustody(operation),status:"COMMITTED_EXACT_OPERATION_EVENT_NOT_PAID_PROOF",event,operationalCustodyWrites:1};
  };
  args.ports.submit=async(workflow,payload)=>{
   const i=slots.findIndex((_,i)=>packetAt(i)===payload.inputs.post_packet_sha256),id=84001+submitted.length;
   assert.equal(workflow,CONDITIONAL_PAID_WORKFLOW);assert.ok(i>=0);assert.equal(calls.at(-1),"dispatch-guard");submitted.push(i);
   const r=run(id,workflow,"P5 POST "+packetAt(i),at);r.status="in_progress";r.conclusion=null;runs.set(id,r);
   return {workflow_run_id:id,run_url:"https://api.github.com/repos/HKcode22/ReplitTranvr/actions/runs/"+id,html_url:"https://github.com/HKcode22/ReplitTranvr/actions/runs/"+id};
  };
  return {budget,account};
 };
 return {args,environment,calls,put,runs,artifacts,addPublication,addPost,at,pubAt,submitted,allowNewAdmissions,packetAt};
}
test("known failed or pending original peer does not erase later authenticated POST receipts",async()=>{
 for(const state of ["failure","pending","unknown"]){
  const f=continuationFixture(),good=f.addPost(3);
  if(state==="unknown"){f.put("PUBLISH:HUB",[],f.pubAt);}
  else{const bad=f.addPost(0),r=f.runs.get(bad);r.status=state==="pending"?"in_progress":"completed";r.conclusion=state==="pending"?null:"failure";}
  const x=await runHostedDay8Continuation(f.environment,f.args);
  assert.equal(x.protectedExecutionReceiptsVerified,1);assert.equal(x.workflowDispatches,0);
  assert.equal(x.externalIndependentSettlementVerified,false);assert.equal(x.phase6PaidGo,false);assert.ok(f.calls.includes(good));assert.ok(!f.calls.includes("history"));
  assert.match(x.status,state==="pending"?/PENDING/:/HOLD_/);
 }
});
test("later unknown publication custody blocks an earlier fresh publication admission",async()=>{
 const f=continuationFixture();f.put("PUBLISH:REGIONAL",[],f.pubAt);
 const x=await runHostedDay8Continuation(f.environment,{...f.args,mode:"PUBLICATION"});
 assert.match(x.status,/PUBLICATION_INTENT_UNKNOWN_NO_REPLAY/);assert.equal(x.workflowDispatches,0);assert.deepEqual(f.calls,[]);
});
test("failed peer metadata drift still fails closed rather than being accepted as original custody",async()=>{
 const f=continuationFixture(),bad=f.addPost(0);f.runs.get(bad).conclusion="failure";f.runs.get(bad).head_sha="f".repeat(40);
 await assert.rejects(runHostedDay8Continuation(f.environment,f.args),/ORIGINAL_CONTINUATION_CHILD_IDENTITY/);
});

test("overlapping due POST originals use existing per-packet concurrency, all four ACKs in one wake",async()=>{
 const f=continuationFixture({duringAdmission:true});f.allowNewAdmissions();
 for(let i=0;i<4;i++)f.addPublication(i);
 const x=await runHostedDay8Continuation(f.environment,f.args);
 assert.equal(x.workflowDispatches,4);assert.equal(x.acknowledgedCount,4);assert.deepEqual(f.submitted,[0,1,2,3]);assert.equal(x.phase6PaidGo,false);
 const again=await runHostedDay8Continuation(f.environment,f.args);
 assert.equal(again.workflowDispatches,0);assert.match(again.status,/PENDING/);assert.deepEqual(f.submitted,[0,1,2,3]);
});
test("one existing pending original permits a distinct due peer, but unrelated active or failed original blocks",async()=>{
 for(const fault of [null,"unrelated","terminal"]){
  const f=continuationFixture({duringAdmission:true});f.allowNewAdmissions();
  const existing=f.addPost(0),run=f.runs.get(existing);run.status="in_progress";run.conclusion=null;f.addPublication(1);
  if(fault==="unrelated")f.runs.set(89999,{...run,id:89999,display_title:"P5 POST "+H("f")});
  if(fault==="terminal"){const history=f.args.readHistory;f.args.readHistory=async workflow=>{const h=await history(workflow);return {...h,workflow_runs:h.workflow_runs.map(r=>r.id===existing?{...r,status:"completed",conclusion:"failure"}:r)};};}
  if(fault){await assert.rejects(runHostedDay8Continuation(f.environment,f.args),/UNRELATED_ACTIVE_POST|POST_PEER_FAILED/);assert.equal(f.submitted.length,0);}
  else{const x=await runHostedDay8Continuation(f.environment,f.args);assert.equal(x.workflowDispatches,1);assert.deepEqual(f.submitted,[1]);}
 }
});
test("unknown ACK on a due original stops other admissions; no replay",async()=>{
 const f=continuationFixture({duringAdmission:true});f.allowNewAdmissions();f.addPublication(0);f.addPublication(1);
 const submit=f.args.ports.submit;f.args.ports.submit=async(...a)=>{await submit(...a);return null;};
 const x=await runHostedDay8Continuation(f.environment,f.args);assert.match(x.status,/UNKNOWN_NO_REPLAY/);assert.deepEqual(f.submitted,[0]);
 const again=await runHostedDay8Continuation(f.environment,f.args);assert.match(again.status,/UNKNOWN_NO_REPLAY/);assert.deepEqual(f.submitted,[0]);
});
test("missing fresh account blocks new paid POST but not settlement of a known completed original",async()=>{
 const f=continuationFixture();f.addPost(0);
 let calls=0;f.args.settleOriginalPost=async()=>{calls++;return {externalIndependentSettlementVerified:true};};
 const x=await runHostedDay8Continuation(f.environment,f.args);assert.equal(calls,1);assert.equal(x.independentDurableSettlementsVerified,1);assert.equal(x.workflowDispatches,0);
 const g=continuationFixture({duringAdmission:true});g.allowNewAdmissions();g.addPublication(0);g.args.readAccount=()=>{throw Error("missing audit");};
 await assert.rejects(runHostedDay8Continuation(g.environment,g.args),/missing audit/);assert.equal(g.submitted.length,0);
});

// F042: successful hosted settlement is counted independently from protected
// execution, even while another original peer blocks new admissions.
test("F042 hosted continuation binds the original successful peer to settlement without replay",async()=>{
 const f=continuationFixture(),bad=f.addPost(0),good=f.addPost(3),seen=[];f.runs.get(bad).conclusion="failure";
 const x=await runHostedDay8Continuation(f.environment,{...f.args,settleOriginalPost:async o=>{
  seen.push(o);assert.equal(o.slot,"REGIONAL");assert.equal(o.sourceRunId,81004);assert.equal(o.publicationRunId,82004);assert.equal(o.childRunId,good);
  assert.equal(o.queryDigest,H("4"));assert.equal(o.publication.postPacketSha256,f.packetAt(3));assert.equal(o.executionVerified,true);
  assert.equal(o.executionObservedAtUtc,iso(Date.parse("2026-12-03T06:00:00.000Z")+1000));
  return {externalIndependentSettlementVerified:true};
 }});
 assert.equal(seen.length,1);assert.equal(x.protectedExecutionReceiptsVerified,1);assert.equal(x.independentDurableSettlementsVerified,1);
 assert.equal(x.externalIndependentSettlementVerified,true);assert.match(x.status,/POST_CHILD_FAILED_NO_REPLAY/);
 assert.equal(x.scientificFamilyClosureGranted,false);assert.equal(x.phase6PaidGo,false);assert.equal(x.workflowDispatches,0);assert.ok(!f.calls.includes("history"));
});
test("F042 protected receipt cannot become independent settlement after a verifier hold",async()=>{
 const f=continuationFixture();f.addPost(0);f.put("PUBLISH:REGIONAL",[],f.pubAt);
 const x=await runHostedDay8Continuation(f.environment,{...f.args,settleOriginalPost:async()=>{throw Error("fixture verifier hold");}});
 assert.equal(x.protectedExecutionReceiptsVerified,1);assert.equal(x.independentDurableSettlementsVerified,0);
 assert.equal(x.externalIndependentSettlementVerified,false);assert.equal(x.scientificFamilyClosureGranted,false);assert.equal(x.phase6PaidGo,false);assert.equal(x.workflowDispatches,0);
});

test("F042 same wake follows already-acknowledged pending peer to independent settlement",async()=>{
 const f=continuationFixture(),id=f.addPost(0),run=f.runs.get(id),get=f.args.get,seen=[];
 run.status="in_progress";run.conclusion=null;
 let reads=0;
 const result=await runHostedDay8Continuation(f.environment,{...f.args,followPending:true,sleep:async()=>{throw Error("unexpected wait");},
  get:async path=>{const x=await get(path);if(x.id===id&&++reads===2){run.status="completed";run.conclusion="success";}return x;},
  settleOriginalPost:async o=>{seen.push(o.childRunId);return {externalIndependentSettlementVerified:true};}});
 assert.deepEqual(seen,[id]);assert.equal(result.sameWakeTerminalCount,1);assert.equal(result.sameWakeUnresolvedCount,0);
 assert.equal(result.independentDurableSettlementsVerified,1);assert.equal(result.workflowDispatches,0);assert.equal(result.phase6PaidGo,false);
 assert.ok(!f.calls.includes("history"));
});
test("F042 same wake follows known originals only and yields before future admission or evidence expiry",async()=>{
 const {followHostedPostWithinWake}=await import("../scripts/v39_phase5b_hosted_day8_source_runtime_v39.mjs");
 const W=Date.parse("2026-12-03T06:00:00.000Z");let at=W-90000,observed=[];
 const x=await followHostedPostWithinWake({pending:[{runId:81001,watermark:W},{runId:81002,watermark:W+30000}],now:()=>at,sleep:async n=>{at+=n;},observe:async p=>{
  if(at<p.watermark+40000)return false;observed.push({id:p.runId,at});return true;
 }});
 assert.equal(x.observedTerminalCount,2);assert.deepEqual(observed.map(x=>x.id),[81001,81002]);assert.ok(observed[0].at<W+120000);assert.ok(observed[1].at<W+150000);
 at=W-90000;let reads=0;
 const y=await followHostedPostWithinWake({pending:[{runId:81001,watermark:W}],nextAdmissionAt:W,now:()=>at,sleep:async n=>{at+=n;},observe:async()=>{reads++;return false;}});
 assert.equal(at,W-60000);assert.equal(y.unresolvedCount,1);assert.ok(reads>0);
 at=W+120000;reads=0;
 const z=await followHostedPostWithinWake({pending:[{runId:81001,watermark:W}],now:()=>at,sleep:async n=>{at+=n;},observe:async()=>{reads++;return false;}});
 assert.equal(reads,0);assert.equal(z.unresolvedCount,1);
});


// The prospective successor uses the same bounded coordinator and SQL
// custody functions; the old exact claims remain unchanged. This is a
// synthetic contract test, never authorization or production admission.
import {runInNewContext} from "node:vm";
import {readFileSync} from "node:fs";
import {admitHostedPublicationScope} from "../scripts/v39_phase5b_hosted_day8_publication_admission_v39.mjs";
test("same-calendar claim reaches original bounded SOURCE and publication only with the exact active release",async()=>{
 const old="3984639013b4672e0fa4690c8e5b0eb78f91a453",originalReview="0f6b1171d35123dabd87978a4cfe297895ff60b590a8935de4f734fbc6a1d087";
 const successor={...env,P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:"1",
  P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:old,P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:old+":"+old,
  P6_PHASE5B_DAY8_SAME_CALENDAR_OWNER_CLAIM:head+":"+head};
 const workflow=readFileSync(".github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml","utf8");
 const job=workflow.slice(workflow.indexOf("  hosted-day8-original-source-children:"));
 const expr=job.match(/if: >-\n\s*(\$\{\{[\s\S]*?\}\})/)?.[1];assert(expr);
 const gate=(e,g={})=>runInNewContext(expr.slice(3,-2).trim(),{vars:new Proxy(e,{get:(o,k)=>o[k]??""}),
  github:{sha:head,ref:"refs/heads/main",event_name:"workflow_dispatch",actor:"HKcode22",triggering_actor:"HKcode22",...g},
  inputs:{confirm:"RUN_CURRENT_SIGNED_SOURCE_POST_CYCLE"},format:(f,x)=>x+":"+x},{timeout:1000});
 const pub={...successor,GITHUB_ACTOR:"github-actions[bot]",GITHUB_TRIGGERING_ACTOR:"github-actions[bot]",
  GITHUB_WORKFLOW_SHA:head,P6_CONDITIONAL_POST_DAY:"8",GITHUB_TOKEN:"fixture-only-token-value-000"};
 assert.equal(gate(successor),true);
 assert.equal(admitHostedDay8DispatchScope(successor).head,head);
 assert.equal(admitHostedPublicationScope(pub).head,head);
 const f=fixture();
 assert.equal((await dispatchHostedDay8SourceOnce(successor,f.input,f.ports)).workflowDispatches,4);
 assert.equal((await dispatchHostedDay8SourceOnce(successor,f.input,f.ports)).workflowDispatches,0);
 for(const delta of [{P6_PHASE5B_DAY8_SAME_CALENDAR_OWNER_CLAIM:""},{P6_PHASE5B_DAY8_SAME_CALENDAR_OWNER_CLAIM:old+":"+old},
  {P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:head},{P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:head+":"+head},
  {P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA:old},{P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256:originalReview},
  {P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256:""},{P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:old},
  {P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:"0"},{P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM:"wrong"},
  {P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"true"},{P6_PRIVATE_POST_PARENT_ENABLED:"true"}]){
  assert.equal(gate({...successor,...delta}),false);
  assert.throws(()=>admitHostedDay8DispatchScope({...successor,...delta}),/HOLD_/);
  assert.throws(()=>admitHostedPublicationScope({...pub,...delta}),/HOLD_/);
 }
 assert.equal(gate(successor,{actor:"other"}),false);
 assert.equal(gate(successor,{event_name:"schedule"}),false);
 assert.throws(()=>admitHostedDay8DispatchScope({...successor,GITHUB_RUN_ATTEMPT:"2"}),/HOLD_/);
 assert.throws(()=>admitHostedPublicationScope({...pub,GITHUB_ACTOR:"HKcode22"}),/HOLD_/);
 assert.throws(()=>admitHostedPublicationScope({...pub,P6_CONDITIONAL_POST_DAY:"9"}),/HOLD_/);
});

// I207/T204: one actual bounded reader adapter, no mocked-out role or
// catalog guard. PostgreSQL wire fixture; existing PG16 SQL remains unchanged.
import {DAY8_OPERATION_KEYS,DAY8_CUSTODY_CATALOG_SQL,DAY8_CUSTODY_READ_SQL,DAY8_OPERATION_CUSTODY_PATH,readHostedDay8OperationCustody,readHostedDay8OperationCustodyPage} from "../scripts/v39_phase5b_hosted_operation_custody_v39.mjs";
function custodyPageFixture(){
 const login="phase6_private_reader_login_ci_custody",clock="2026-12-02T12:58:00.000Z";
 const ctx={head,reviewSha256:H("e"),readerLogin:login},calls=[],fault={},histories=new Map();
 const ident={db:"neondb",version:160011,ro:"on",replica:false,actor:"phase6_private_frozen_reader_v39",login,db_now:new Date(clock),
  index_select:true,index_insert:false,index_update:false,index_delete:false,packet_select:true,packet_insert:false,packet_update:false,packet_delete:false,
  login_enabled:true,login_superuser:false,login_createrole:false,login_bypassrls:false,group_login:false,group_superuser:false,group_bypassrls:false};
 const body=readFileSync(new URL("../"+DAY8_OPERATION_CUSTODY_PATH,import.meta.url),"utf8").split("$read$")[1];
 const catalog={owner:"neondb_owner",body,definer:true,volatility:"s",returns_set:false,returns_jsonb:true,language:"plpgsql",
  config:["search_path=pg_catalog, pg_temp","TimeZone=UTC"],can_execute:true,role_grants:1,exact_grants:true,tables:2,isolated:true};
 const result=rows=>({rowCount:rows.length,rows});let clocks=0;
 const reader={query:async(sql,args)=>{
  calls.push({sql,args});
  if(sql.startsWith("BEGIN"))return result([]);
  if(sql.startsWith("SET LOCAL"))return result([]);
  if(sql==="ROLLBACK"){if(fault.rollback)throw Error("fixture lost rollback");return result([]);}
  if(sql===DAY8_CUSTODY_CATALOG_SQL)return result([{...catalog,...fault.catalog}]);
  if(sql.startsWith("SELECT current_database() AS db"))return result([{...ident,...fault.identity,
   db_now:new Date(++clocks===2&&fault.end?fault.end:clock)}]);
  if(sql===DAY8_CUSTODY_READ_SQL){
   assert.deepEqual(args.slice(1),[ctx.head,ctx.reviewSha256]);
   if(fault.read===args[0])return result([]);
   return result([{v:histories.get(args[0])??[]}]);
  }
  throw Error("UNEXPECTED_CUSTODY_PAGE_SQL");
 }};
 return {ctx,reader,calls,fault,histories,clock};
}
test("one restricted read-only snapshot verifies all eleven operation histories without extra transactions",async()=>{
 const f=custodyPageFixture(),operation="PUBLISH:REGIONAL";
 // Old-head history remains visible rather than being treated as empty.
 const receipt={operation,reviewedMainSha:"a".repeat(40),parentRunId:parent,ordinal:0,childRunId:null,recordedAtUtc:f.clock};
 f.histories.set(operation,[receipt]);
 const page=await readHostedDay8OperationCustodyPage(f.reader,f.ctx,DAY8_OPERATION_KEYS);
 assert.deepEqual([...page.keys()],DAY8_OPERATION_KEYS);
 assert.equal(page.size,11);assert.deepEqual(page.get(operation).events,[receipt]);
 assert.equal(page.get("SOURCE:T-6h").events.length,0);
 for(const item of page.values())assert.equal(item.permitDispatch,false);
 assert.equal(f.calls.filter(x=>x.sql.startsWith("BEGIN")).length,1);
 assert.equal(f.calls.filter(x=>x.sql.startsWith("SELECT current_database() AS db")).length,2);
 assert.equal(f.calls.filter(x=>x.sql===DAY8_CUSTODY_CATALOG_SQL).length,1);
 assert.deepEqual(f.calls.filter(x=>x.sql===DAY8_CUSTODY_READ_SQL).map(x=>x.args[0]),DAY8_OPERATION_KEYS);
 assert.equal(f.calls.at(-1).sql,"ROLLBACK");
 const single=custodyPageFixture();single.histories.set(operation,[receipt]);
 assert.deepEqual(await readHostedDay8OperationCustody(single.reader,{...single.ctx,operation}),page.get(operation));
});
test("bounded custody census refuses duplicates, invalid role, incomplete history, stale clock and uncertain rollback",async()=>{
 for(const operations of [[],["PUBLISH:HUB","PUBLISH:HUB"],["UNREVIEWED"]]){
  const f=custodyPageFixture();await assert.rejects(readHostedDay8OperationCustodyPage(f.reader,f.ctx,operations),/HOLD_/);assert.equal(f.calls.length,0);
 }
 for(const fault of [{identity:{packet_update:true}},{catalog:{isolated:false}},{read:"PUBLISH:REGIONAL"},
  {end:"2026-12-02T12:57:59.999Z"},{end:"2026-12-02T12:59:00.001Z"},{rollback:true}]){
  const f=custodyPageFixture();Object.assign(f.fault,fault);
  await assert.rejects(readHostedDay8OperationCustodyPage(f.reader,f.ctx,DAY8_OPERATION_KEYS),/HOLD_|NOT_RESTRICTED/);
  assert.equal(f.calls.filter(x=>x.sql==="ROLLBACK").length,1);
  assert.ok(f.calls.every(x=>!x.sql.startsWith("INSERT")&&!x.sql.startsWith("UPDATE")));
 }
});
