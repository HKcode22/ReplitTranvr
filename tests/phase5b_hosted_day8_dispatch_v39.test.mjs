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
