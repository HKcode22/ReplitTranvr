/** Candidate bounded hosted SOURCE/POST admission and custody integration.
 * No production entrypoint or scheduler here. A separately reviewed protected
 * job must supply actual restricted DB reads, free-account receipt, current
 * main/pause guard and GitHub dispatch. Existing children retain paid gates.
 */
import {requireHostedDay8PausedScope,inspectDay8Plan,assessDay8OriginalSourceBudget,assessDay8OriginalPostBudget} from "./v39_phase6_day08_plan_preflight.mjs";
import {PILOT_PRE_REQUIRED_FLAGS,PILOT_WORKFLOW} from "./v39_phase5b_prospective_source_pilot_owner.mjs";
import {verifyCompletionBudget} from "./v39_phase5b_production_completion_986_owner.mjs";
import {validateDay8CustodyHistory,readHostedDay8OperationCustody,appendHostedDay8OperationCustody} from "./v39_phase5b_hosted_operation_custody_v39.mjs";
import {validateConditionalPublicationReceipt,conditionalPilotChildInputs,CONDITIONAL_PAID_WORKFLOW,validateConditionalExecutionReceipt} from "./v39_phase5b_conditional_post_pilot_owner.mjs";
const ROOT="https://api.github.com/repos/HKcode22/ReplitTranvr",HTML="https://github.com/HKcode22/ReplitTranvr/actions/runs/";
const hold=s=>{throw Error("HOLD_P6_HOSTED_DAY8_DISPATCH_"+s);};
const id=x=>Number.isSafeInteger(x)&&x>0&&x<1e15,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const utc=x=>{const n=Date.parse(x);if(typeof x!=="string"||!Number.isFinite(n)||new Date(n).toISOString()!==x)hold("CLOCK");return n;};
const iso=x=>new Date(x).toISOString();
const exact=(x,fields)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join("|")===fields.slice().sort().join("|");
const terminal=["success","failure","cancelled","timed_out","action_required","neutral","skipped","startup_failure","stale"];
export function admitHostedDay8DispatchScope(env){
 requireHostedDay8PausedScope(env,{allowSourceReviewWake:true});
 if(env.GITHUB_EVENT_NAME!=="workflow_dispatch"||env.GITHUB_ACTOR!=="HKcode22"||env.GITHUB_TRIGGERING_ACTOR!=="HKcode22"||
  env.P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA!==env.GITHUB_SHA||!H(env.P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256)||
  !/^[1-9][0-9]{4,14}$/.test(env.GITHUB_RUN_ID??"")||!id(Number(env.GITHUB_RUN_ID))||
  env.ADB_AUTO_COLLECT!=="0"||env.V39_PHASE6_PROCESS_ARMED!=="0"||env.V39_PHASE6_OWNER_APPROVED!=="0"||
  Object.entries(PILOT_PRE_REQUIRED_FLAGS).some(([k,v])=>env[k]!==v)||
  ["P5_AUTO_SOURCE_DISPATCH_ENABLED","P5_POST_AUTO_DISPATCH_ENABLED","P5_T24_AUTO_DISPATCH_ENABLED"].some(k=>env[k]&&env[k]!=="false")||
  [env.DATABASE_URL,env.V39_DATABASE_RUNTIME_URL,env.AERODATABOX_API_KEY,env.RAPIDAPI_KEY,env.AERODATABOX_WEBHOOK_SECRET,
   env.P5_V39_PRE_DATABASE_URL,env.P5_V39_PREPARE_DATABASE_URL,env.P5_V39_OTHER_REST_REVIEW_DATABASE_URL,
   env.P5_V39_OTHER_REST_RESERVE_DATABASE_URL].some(Boolean))hold("INDEPENDENT_BOUNDED_RELEASE_REQUIRED");
 return Object.freeze({head:env.GITHUB_SHA,parentRunId:Number(env.GITHUB_RUN_ID),reviewSha256:env.P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256});
}
function originalScope(horizon){
 const p=inspectDay8Plan().horizons.find(x=>x.horizon===horizon);
 if(!p)hold("ORIGINAL_HORIZON");return p;
}
function historyReceipt(receipt,op,head,now){
 if(receipt?.independentRestrictedReadback!==true||receipt.permitDispatch!==false||receipt.phase6PaidGo!==false||
  utc(receipt.observedAtUtc)>now||now-utc(receipt.observedAtUtc)>120000)hold("CUSTODY_READBACK");
 const rows=validateDay8CustodyHistory(receipt.events,op);
 if(rows.length&&rows[0].reviewedMainSha!==head)hold("ORIGINAL_DIFFERENT_RELEASE_NO_REPLAY");
 return rows;
}
function originalRun(run,event,workflow,head,now){
 if(!event||run?.id!==event.childRunId||run.head_sha!==head||run.head_branch!=="main"||
  run.path!==".github/workflows/"+workflow||run.event!=="workflow_dispatch"||run.run_attempt!==1||
  run.actor?.login!=="github-actions[bot]"||run.triggering_actor?.login!=="github-actions[bot]"||
  !Number.isFinite(Date.parse(run.created_at))||Date.parse(run.created_at)<utc(event.recordedAtUtc)-120000||
  Date.parse(run.created_at)>utc(event.recordedAtUtc)+1000||Date.parse(run.created_at)>now||
  run.status!=="completed"||!terminal.includes(run.conclusion))hold("ORIGINAL_HOSTED_CHILD_RUN");
 return run;
}
export function assessHostedDay8T24Continuation({head,custody,runs,witness,now}){
 const rows=historyReceipt(custody,"SOURCE:T-24h",head,now),plan=originalScope("T-24h");
 if(rows.length!==5||!Array.isArray(runs)||runs.length!==4||utc(rows[0].recordedAtUtc)<utc(plan.prearmOpensUtc)||utc(rows[0].recordedAtUtc)>utc(plan.prearmClosesUtc))hold("COMPLETE_ORIGINAL_T24_ACKS");
 const observed=utc(witness?.observedAtUtc),snapshot=utc(witness?.snapshotObservedAtUtc),expiry=utc(witness?.minimumEvidenceExpiryUtc);
 if(witness?.schema!=="v39.phase5b.hosted-day8-t24-preservation-readonly.v1"||witness.reviewedMainSha!==head||
  witness.independentRestrictedReadback!==true||witness.actualRestrictedReaderVerified!==true||witness.aggregateProjectionVerified!==true||
  witness.independentOwnerReadback!==false||witness.completeOriginalCutoffsObserved!==true||
  witness.status!=="HOSTED_T24_WITNESSED_PACKET_B_AGGREGATE_OBSERVED_NO_GO"||witness.unresolvedDatabaseStops!==0||witness.uncertain_rows!==0||
  !Number.isSafeInteger(witness.witnessed_packet_b_rows)||witness.witnessed_packet_b_rows<1||
  witness.runDayIndex!==8||witness.horizon!=="T-24h"||witness.source_opportunities!==4||
  witness.providerCalls!==0||witness.databaseWrites!==0||witness.paidAdmissionGranted!==false||witness.phase6PaidGo!==false||
  snapshot<utc(plan.originalFirstPartitionLastPossibleCutoffUtc)||snapshot>observed||observed>now||now-snapshot>120000||expiry<=now)
  hold("FRESH_ORIGINAL_WITNESS_REQUIRED");
 const bound=witness.originalReservedRunIds;
 if(!Array.isArray(bound)||bound.length<1||bound.length>4||new Set(bound.map(x=>x?.queryKey)).size!==bound.length||
  new Set(bound.map(x=>x?.runId)).size!==bound.length||bound.some(x=>!plan.firstQueryKeys.includes(x.queryKey)||rows[plan.firstQueryKeys.indexOf(x.queryKey)+1].childRunId!==x.runId))
  hold("ORIGINAL_ATTEMPT_RUN_BINDING");
 const titles=new Set();
 for(let i=0;i<4;i++){
  const run=originalRun(runs[i],rows[i+1],PILOT_WORKFLOW,head,now);
  if(!/^P5 SOURCE [a-f0-9]{64}$/.test(run.display_title??"")||titles.has(run.display_title))hold("ORIGINAL_T24_RUN_TITLE");
  titles.add(run.display_title);
 }
 return {verified:true,expiresAt:Math.min(snapshot+120000,expiry)};
}
function budgetGate(receipt,account,head,now){
 if(receipt?.status!=="HOSTED_BUDGET_LEDGER_RECONCILED_NO_PAID_GO"||receipt.reviewedMainSha!==head||
  receipt.actualRestrictedReaderVerified!==true||receipt.actualLedgerReadVerified!==true||receipt.ledgerReconciled!==true||
  receipt.ledger?.aggregateProjectionVerified!==true||receipt.ledger.directBudgetTableRead!==false)hold("INDEPENDENT_BUDGET_READBACK");
 verifyCompletionBudget(receipt.ledger,account,now);
 return Math.min(utc(receipt.ledger.snapshotObservedAtUtc)+120000,utc(account.observedAtUtc)+120000);
}
const sourceFields=["signed_registry_file","frozen_release_file","query_digest","run_day_index","confirm","private_transport","private_confirm","routing_intent_sha256","day_index_revision","day_index_sha256"];
function orderedSource(candidates,plan){
 if(!Array.isArray(candidates)||candidates.length!==4||new Set(candidates.map(x=>x?.queryKey)).size!==4||
  candidates.some(x=>!plan.firstQueryKeys.includes(x?.queryKey)))hold("FOUR_ORIGINAL_QUERY_KEYS");
 const ordered=plan.firstQueryKeys.map(k=>candidates.find(x=>x.queryKey===k).childInputs);
 if(ordered.some(p=>!exact(p,sourceFields)||p.signed_registry_file!=="PRIVATE_STORED"||p.frozen_release_file!=="PRIVATE_STORED"||
  p.run_day_index!=="8"||p.confirm!=="ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET"||p.private_transport!=="stored"||
  p.private_confirm!=="ONE_PRIVATE_SOURCE_ORIGINAL_P5_CHILD_SAME_JOB_ONE_GET"||!H(p.query_digest)||!H(p.routing_intent_sha256)||!H(p.day_index_sha256)||
  !/^[1-9][0-9]{0,3}$/.test(p.day_index_revision??"")||Number(p.day_index_revision)>1024)||
  new Set(ordered.map(p=>p.query_digest)).size!==4||new Set(ordered.map(p=>p.day_index_revision+":"+p.day_index_sha256)).size!==1)hold("EXACT_ORIGINAL_SIGNED_INPUTS");
 return ordered.map(p=>Object.freeze({...p}));
}
function previousRuns(history){
 if(!history||!Array.isArray(history.workflow_runs)||history.total_count!==history.workflow_runs.length||history.total_count>500||
  new Set(history.workflow_runs.map(r=>r?.id)).size!==history.total_count||history.workflow_runs.some(r=>!id(r?.id)||typeof r.display_title!=="string"||
  !["queued","in_progress","pending","waiting","requested","completed"].includes(r.status)))hold("COMPLETE_ORIGINAL_HISTORY");
 return history.workflow_runs;
}
function receiptEvent(receipt,ctx,op,ordinal,childRunId,now){
 const rows=historyReceipt(receipt,op,ctx.head,now),e=rows[ordinal];
 if(receipt.status!=="COMMITTED_EXACT_OPERATION_EVENT_NOT_PAID_PROOF"||receipt.operationalCustodyWrites!==1||
  rows.length!==ordinal+1||!e||e.parentRunId!==ctx.parentRunId||e.childRunId!==childRunId||
  !exact(receipt.event,Object.keys(e))||Object.keys(e).some(k=>e[k]!==receipt.event[k]))hold("DURABLE_EXACT_EVENT_REQUIRED");
 return e;
}
async function submitOnce(ctx,{operation,workflow,inputs,prior,open,close,deadline},{now,guard,readCustody,appendCustody,submit}){
 const priorIds=new Set(prior.map(r=>r.id)),ids=[];
 const t=()=>{const n=now();if(!Number.isSafeInteger(n)||n<open||n>=close||n>=deadline)hold("ORIGINAL_FRESH_WINDOW");return n;};
 await guard();const at=t(),old=historyReceipt(await readCustody(operation),operation,ctx.head,now());
 if(old.length)return {status:"ORIGINAL_DURABLE_CUSTODY_EXISTS_NO_REPLAY",workflowDispatches:0,acknowledgedRunIds:old.slice(1).map(x=>x.childRunId),phase6PaidGo:false};
 t();receiptEvent(await appendCustody(operation,0,null),ctx,operation,0,null,now());
 let dispatched=0;
 for(const input of inputs){
  await guard();t();dispatched++;
  try{
   const a=await submit(workflow,{ref:"main",return_run_details:true,inputs:input}),child=a?.workflow_run_id;
   if(!id(child)||priorIds.has(child)||ids.includes(child)||a.run_url!==ROOT+"/actions/runs/"+child||a.html_url!==HTML+child)hold("UNKNOWN_ACK");
   receiptEvent(await appendCustody(operation,ids.length+1,child),ctx,operation,ids.length+1,child,now());
   ids.push(child);
  }catch{return {status:"ORIGINAL_DISPATCH_OR_ACK_UNKNOWN_NO_REPLAY",workflowDispatches:dispatched,acknowledgedRunIds:ids,phase6PaidGo:false};}
 }
 return {status:"EXACT_ORIGINAL_CHILD_ACKS_NOT_COLLECTION_PROOF",workflowDispatches:dispatched,acknowledgedRunIds:ids,phase6PaidGo:false};
}
/** Real DB custody ports: use two distinct existing restricted sessions.
 * Actual GitHub transport is intentionally separate from provider credentials. */
export function hostedDay8CustodyPorts({writer,reader,head,reviewSha256,parentRunId,writerLogin,readerLogin}){
 const ctx=operation=>({operation,head,reviewSha256,writerLogin,readerLogin});
 return {readCustody:operation=>readHostedDay8OperationCustody(reader,ctx(operation)),
  appendCustody:(operation,ordinal,childRunId)=>appendHostedDay8OperationCustody({writer,reader,ctx:ctx(operation),parentRunId,ordinal,childRunId})};
}
export async function dispatchHostedDay8SourceOnce(env,{observation,candidates,history,budget,account,t24},ports){
 const ctx=admitHostedDay8DispatchScope(env),at=ports.now(),plan=originalScope(observation?.hostedDay8Horizon);
 if(observation?.status!=="SIGNED_PRIVATE_DAY_SOURCE_AND_ACTUAL_DB_DUE_REVIEW_ONLY_NO_DISPATCH"||observation.hostedDay8ReadOnly!==true||
  observation.originalPrearmWindowOpen!==true||observation.originalFirstWindowObservedQueries!==4||observation.allFourUnreservedDue!==true||
  observation.candidateCount!==4||observation.completeGHChildRunHistoryConsulted!==true||observation.realPgQueriesReadWithOriginalSourceLogin!==true||
  observation.protectedDayEpochsReadWithSeparateReaderLogin!==true||observation.paidPhase6Go!==false||observation.providerCalls!==0||
  observation.databaseWrites!==0||observation.githubDispatches!==0)hold("ACTUAL_SIGNED_SOURCE_OBSERVATION");
 const seen=utc(observation.observedSourceDatabaseClockUtc);
 if(seen>at||at-seen>120000||seen<utc(plan.prearmOpensUtc)||seen>utc(plan.prearmClosesUtc))hold("ACTUAL_ORIGINAL_SOURCE_CLOCK");
 const inputs=orderedSource(candidates,plan),prior=previousRuns(history);
 if(prior.some(r=>r.status!=="completed"||inputs.some(p=>r.display_title==="P5 SOURCE "+p.query_digest)))hold("PRIOR_OR_ACTIVE_ORIGINAL_NO_REPLAY");
 const limit=budgetGate(budget,account,ctx.head,at),fit=assessDay8OriginalSourceBudget(budget.ledger,plan.horizon,iso(at));
 if(!fit.categoryCellFits||!fit.prearmWindowOpen||!fit.databaseStopsClear)hold("ORIGINAL_SOURCE_CATEGORY_BUDGET_OR_STOP");
 const witnessLimit=plan.horizon==="T-24h"?Infinity:assessHostedDay8T24Continuation({...t24,head:ctx.head,now:at}).expiresAt;
 return submitOnce(ctx,{operation:"SOURCE:"+plan.horizon,workflow:PILOT_WORKFLOW,inputs,prior,open:utc(plan.prearmOpensUtc),
  close:utc(plan.prearmClosesUtc)+1,deadline:Math.min(limit,seen+120000,witnessLimit,at+60000)},ports);
}
/** Nonpaid publication has its own one-use operation. Only an original
 * completed T6 SOURCE ACK and actual signed publisher may supply its group. */
export const HOSTED_PUBLICATION_WORKFLOW="phase5b-conditional-post-commission.yml";
export const HOSTED_PUBLICATION_TITLE="P5 CONDITIONAL PUBLISH ";
export function hostedDay8PublicationWindow(now){
 const t6=originalScope("T-6h"),t90=originalScope("T-90m");
 const open=utc(t6.originalFirstPartitionLastPossibleCutoffUtc),close=Date.parse("2026-12-03T05:43:00.000Z");
 const yieldAt=utc(t90.prearmOpensUtc)-300000,resume=utc(t90.prearmClosesUtc)+1;
 return now>=open&&now<close&&(now<yieldAt||now>=resume)?{open:now<yieldAt?open:resume,close:now<yieldAt?Math.min(close,yieldAt):close}:null;
}
export async function dispatchHostedDay8PublicationOnce(env,{slot,queryDigest,sourceCustody,sourceRun,history,budget},ports){
 const ctx=admitHostedDay8DispatchScope(env),at=ports.now(),window=hostedDay8PublicationWindow(at),plan=originalScope("T-6h");
 const index=plan.firstQueryKeys.indexOf("p6.d8."+slot+".T-6h.s1.p1.r1");
 if(!window||index<0||!H(queryDigest))hold("ORIGINAL_PUBLICATION_WINDOW_SLOT");
 const sr=historyReceipt(sourceCustody,"SOURCE:T-6h",ctx.head,at);
 if(sr.length!==5||originalRun(sourceRun,sr[index+1],PILOT_WORKFLOW,ctx.head,at).display_title!=="P5 SOURCE "+queryDigest||sourceRun.conclusion!=="success")hold("ORIGINAL_T6_PUBLICATION_SOURCE");
 if(budget?.status!=="HOSTED_BUDGET_LEDGER_RECONCILED_NO_PAID_GO"||budget.reviewedMainSha!==ctx.head||
 budget.actualRestrictedReaderVerified!==true||budget.actualLedgerReadVerified!==true||budget.ledgerReconciled!==true||
 budget.ledger?.unresolvedDatabaseStops!==0||budget.ledger?.aggregateProjectionVerified!==true||
 budget.ledger?.directBudgetTableRead!==false||utc(budget.ledger.snapshotObservedAtUtc)>at||
 at-utc(budget.ledger.snapshotObservedAtUtc)>120000)hold("PUBLICATION_STOP_OR_BUDGET_READBACK");
 const prior=previousRuns(history);
 if(prior.some(r=>r.status!=="completed"||r.display_title===HOSTED_PUBLICATION_TITLE+queryDigest))hold("PRIOR_OR_ACTIVE_PUBLICATION_NO_REPLAY");
 const input={confirm:"PUBLISH_ONE_PROSPECTIVE_CONDITIONAL_POST_NO_PROVIDER",expected_main_sha:ctx.head,run_day:"8",source_query_sha256:queryDigest,pre_packet_sha256:""};
 return submitOnce(ctx,{operation:"PUBLISH:"+slot,workflow:HOSTED_PUBLICATION_WORKFLOW,inputs:[input],prior,open:window.open,close:window.close,
 deadline:Math.min(window.close,at+60000,utc(budget.ledger.snapshotObservedAtUtc)+120000)},ports);
}
/** POST uses the existing authenticated publication validator and original
 * signed child input. Publication custody and actual T6 scope must already
 * be independently verified by the caller; no generic rolling GO. */
// The existing paid child has per-packet concurrency. Only already acknowledged
// distinct original peers may remain active; an unrelated/failed/unknown child
// blocks new admissions. Re-read each durable slot instead of trusting an ID list.
export async function requireHostedPostPeerHistory(ctx,slot,prior,peers,ports){
 if(!Array.isArray(peers)||peers.length>3||new Set(peers.map(p=>p?.slot)).size!==peers.length||
  new Set(peers.map(p=>p?.runId)).size!==peers.length||new Set(peers.map(p=>p?.postPacketSha256)).size!==peers.length||
  peers.some(p=>!p||p.slot===slot||!["HUB","MID_A","MID_B","REGIONAL"].includes(p.slot)||!id(p.runId)||!H(p.postPacketSha256)))hold("EXACT_POST_PEER_SCOPE");
 const known=new Map();
 for(const peer of peers){
  const receipt=await ports.readCustody("POST:"+peer.slot),now=ports.now(),rows=historyReceipt(receipt,"POST:"+peer.slot,ctx.head,now);
  if(rows.length!==2||rows[1].childRunId!==peer.runId)hold("EXACT_POST_PEER_CUSTODY");
  known.set(peer.runId,{peer,event:rows[1]});
 }
 for(const run of prior){
  const bound=known.get(run.id);
  if(!bound){if(run.status!=="completed")hold("UNRELATED_ACTIVE_POST_NO_DISPATCH");continue;}
  const {peer,event}=bound,created=Date.parse(run.created_at),now=ports.now();
  if(run.head_sha!==ctx.head||run.head_branch!=="main"||run.path!==".github/workflows/"+CONDITIONAL_PAID_WORKFLOW||
   run.event!=="workflow_dispatch"||run.run_attempt!==1||run.actor?.login!=="github-actions[bot]"||run.triggering_actor?.login!=="github-actions[bot]"||
   run.display_title!=="P5 POST "+peer.postPacketSha256||!Number.isFinite(created)||created>now||
   created<utc(event.recordedAtUtc)-120000||created>utc(event.recordedAtUtc)+1000||
   (run.status==="completed"?run.conclusion!=="success":run.conclusion!==null))hold("POST_PEER_FAILED_OR_IDENTITY_DRIFT_NO_DISPATCH");
 }
}
export async function dispatchHostedDay8PostOnce(env,{slot,queryDigest,publication,publicationProof,sourceCustody,sourceRun,publicationCustody,
 policyCommitmentSha256,scope,history,budget,account,knownPeers=[]},ports){
 const ctx=admitHostedDay8DispatchScope(env),at=ports.now(),plan=originalScope("T-6h"),key="p6.d8."+slot+".T-6h.s1.p1.r1",i=plan.firstQueryKeys.indexOf(key);
 if(i<0||!H(queryDigest)||!H(policyCommitmentSha256)||scope?.runDayIndex!==8||scope.serviceStartUtc!=="2026-12-03T04:00:00.000Z"||scope.serviceWindowEndUtc!=="2026-12-03T06:00:00.000Z")hold("ORIGINAL_POST_SLOT");
 const sr=historyReceipt(sourceCustody,"SOURCE:T-6h",ctx.head,at),pub=historyReceipt(publicationCustody,"PUBLISH:"+slot,ctx.head,at);
 if(sr.length!==5||pub.length!==2||publicationProof?.head!==ctx.head||publicationProof.runId!==pub[1].childRunId||
  originalRun(sourceRun,sr[i+1],PILOT_WORKFLOW,ctx.head,at).display_title!=="P5 SOURCE "+queryDigest||sourceRun.conclusion!=="success")hold("ORIGINAL_T6_PUBLICATION_CUSTODY");
 validateConditionalPublicationReceipt(publication,publicationProof,{queryDigest,policyCommitmentSha256,scope});
 if(publication.status!=="CONDITIONAL_POST_PACKET_AND_DAY_APPEND_VERIFIED_NO_GO")hold("NO_ELIGIBLE_POST");
 const prior=previousRuns(history),input=conditionalPilotChildInputs(publication);
 if(prior.some(r=>r.display_title==="P5 POST "+publication.postPacketSha256)||knownPeers.some(p=>p?.postPacketSha256===publication.postPacketSha256))hold("PRIOR_OR_ACTIVE_POST_NO_REPLAY");
 await requireHostedPostPeerHistory(ctx,slot,prior,knownPeers,ports);
 const now=ports.now(),limit=budgetGate(budget,account,ctx.head,now),fit=assessDay8OriginalPostBudget(budget.ledger,publication,iso(now));
 if(!fit.categoryCellFits||!fit.admissionWindowOpen||!fit.databaseStopsClear)hold("ORIGINAL_POST_CATEGORY_BUDGET_OR_STOP");
 return submitOnce(ctx,{operation:"POST:"+slot,workflow:CONDITIONAL_PAID_WORKFLOW,inputs:[input],prior,
  open:utc(publication.childDispatchEarliestUtc),close:utc(publication.postDispatchHardLatestUtc),deadline:Math.min(limit,at+60000)},ports);
}
/** Verify an original execution artifact only after an actual exact protected
 * job/artifact authentication. This does not replace the independent durable
 * owner/group readback required for final scientific acceptance. */
export function assessHostedDay8PostExecution({head,slot,custody,run,proof,publication,execution,now}){
 const events=historyReceipt(custody,"POST:"+slot,head,now);
 if(events.length!==2||proof?.head!==head||proof.runId!==events[1].childRunId||
  originalRun(run,events[1],CONDITIONAL_PAID_WORKFLOW,head,now).display_title!=="P5 POST "+publication.postPacketSha256||run.conclusion!=="success")hold("ORIGINAL_POST_EXECUTION_CUSTODY");
 validateConditionalExecutionReceipt(execution,proof,publication);
 return {status:"ORIGINAL_PROTECTED_EXECUTION_RECEIPT_VERIFIED_EXTERNAL_SETTLEMENT_STILL_REQUIRED",
  runId:proof.runId,workerIndependentReadback:true,externalIndependentSettlementVerified:false,physicalEventCertified:false,scientificFamilyClosureGranted:false,phase6PaidGo:false};
}
