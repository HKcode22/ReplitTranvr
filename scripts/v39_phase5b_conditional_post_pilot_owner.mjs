#!/usr/bin/env node
/** Four exact original Day5 T6 queries, at most one conditional POST each.
 * Publication is NONPAID. Inspection is read-only, including after raw expiry.
 * Dispatch admits only currently due original routes; caller renews its real
 * budget/free-account audit before each dispatch invocation. No parent flag,
 * secret, timing, identity, retry or historical source is changed. */
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {readProspectivePilotScope,PILOT_WORKFLOW} from "./v39_phase5b_prospective_source_pilot_owner.mjs";
import {CONDITIONAL_OWNER_REPO,CONDITIONAL_COMMITMENT_VARIABLE,CONDITIONAL_APPROVAL_VARIABLE,
 conditionalOwnerSha as sha,conditionalOwnerExact as exact,conditionalOwnerHold as hold,conditionalOwnerUtc as utc,
 conditionalOwnerPrivateDirectory,conditionalOwnerReadJson,conditionalOwnerDurableWrite,conditionalOwnerGh,
 createConditionalOwnerContext,runConditionalOwnerWorkflow,validateConditionalOwnerRun}
 from "./v39_phase5b_conditional_post_commission_owner.mjs";
export const CONDITIONAL_POST_PILOT_MODES=Object.freeze(["PUBLISH_ORIGINAL_T6_GROUPS","INSPECT_ORIGINAL_POSTS","DISPATCH_AND_OBSERVE_ORIGINAL_POSTS"]);
export const CONDITIONAL_PAID_WORKFLOW="phase5-one-signed-future-post-v0083-main-manual.yml";
export const CONDITIONAL_PUBLICATION_CONFIRM="PUBLISH_ONE_PROSPECTIVE_CONDITIONAL_POST_NO_PROVIDER";
export const CONDITIONAL_PUBLICATION_STEPS=Object.freeze(["Verify exact prospective conditional group and publish existing POST route","Upload conditional POST publication receipt"]);
export const CONDITIONAL_EXECUTION_STEPS=Object.freeze(["Exactly one future V0083 reviewed OUTCOME GET plus source original","Upload actual conditional POST execution receipt"]);
const ROOT="repos/"+CONDITIONAL_OWNER_REPO,ID=x=>Number.isSafeInteger(x)&&x>0,HASH=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.exec(x)?.[0]===x;
const PUBLICATION_KEYS=["schema","status","repository","headSha","runId","runAttempt","observedAtUtc","policyCommitmentSha256","sourceQuerySha256","runDayIndex","indexRevision","indexSha256","shardIndex","postPacketSha256","routingIntentSha256","childDispatchEarliestUtc","postDispatchEarliestUtc","postDispatchHardLatestUtc","assessmentWatermarkUtc","providerCalls","paidReservations","phase6PaidGo"];
const ZERO_PUBLICATION_KEYS=["schema","status","repository","headSha","runId","runAttempt","observedAtUtc","policyCommitmentSha256","sourceQuerySha256","runDayIndex","indexRevision","indexSha256","signedCandidateCount","actualEligibleCount","postPacketsIssued","providerCalls","paidReservations","phase6PaidGo"];
const ZERO_PUBLICATION_STATUS="CONDITIONAL_POST_PUBLICATION_CENSORED_NO_ELIGIBLE_GROUP";
const EXECUTION_KEYS=["schema","status","repository","headSha","runId","runAttempt","observedAtUtc","postPacketSha256","providerOriginalCommitted","reservedApiUnits","independentlyReadBack","sourceMappingPersisted","verifiedGroupCount","conditionalObserved","physicalObserved","actualPhysicalEventCertified","physicalFieldObservability"];
const PHYSICAL_COUNTS=["originalPostDepartureRows","postGenericScheduledRows","postRevisedRows","postRunwayRows","matchedNativePostObservations","idlessReportedServiceObservations","retainedPrePostNotObserved","reportedGateBeforeRunwayObservations","reportedGateAfterRunwayObservations","actualGateOutNumericCandidates","physicalGateOutLabels","physicalRunwayLabels"];
const publicationKey=q=>"conditional-post-publish-"+q,childKey=q=>"conditional-post-child-"+q;
function receiptFile(directory,q){return join(directory,publicationKey(q)+"-receipt.json");}

/** Source dispatch journal is routing custody, not proof of collection.
 * The protected publisher independently reads actual committed T6/Packet B. */
export function readConditionalPilotSourceIntent(head,directory){
 conditionalOwnerPrivateDirectory(directory);const scope=readProspectivePilotScope("T-6h"),intent=conditionalOwnerReadJson(join(directory,"day5-T6h-first-window.json"));
 if(!exact(intent,["schema","reviewedMainSha","scopeSha256","createdAtUtc","queryDigests","dispatchAttempted","automaticRetry"])||
  intent.schema!=="v39.phase5b.prospective-source-pilot-intent.v1"||intent.reviewedMainSha!==head||intent.scopeSha256!==sha(JSON.stringify(scope))||
  intent.dispatchAttempted!==true||intent.automaticRetry!==false||!Array.isArray(intent.queryDigests)||intent.queryDigests.length!==4||intent.queryDigests.some(q=>!HASH(q))||
  new Set(intent.queryDigests).size!==4||utc(intent.createdAtUtc)<utc(scope.prearmOpensUtc)||utc(intent.createdAtUtc)>utc(scope.prearmClosesUtc))hold("FOUR_ORIGINAL_T6_SOURCE_INTENTS");
 const queries=intent.queryDigests.map(queryDigest=>{
  const ack=conditionalOwnerReadJson(join(directory,"ack-"+queryDigest+".json"));
  if(!exact(ack,["schema","queryDigest","runId","reviewedMainSha"])||ack.schema!=="v39.phase5b.prospective-source-pilot-ack.v1"||
   ack.queryDigest!==queryDigest||ack.reviewedMainSha!==head||!ID(ack.runId))hold("FOUR_ORIGINAL_T6_SOURCE_ACKS");
  return {queryDigest,sourceRunId:ack.runId};
 });
 if(new Set(queries.map(q=>q.sourceRunId)).size!==4)hold("DUPLICATE_SOURCE_RUN");
 return {scope,intent,queries};
}
export function validateConditionalPublicationReceipt(x,proof,{queryDigest,policyCommitmentSha256,scope}){
 if(x?.status===ZERO_PUBLICATION_STATUS){
  if(!exact(x,ZERO_PUBLICATION_KEYS)||x.schema!=="v39.phase5b.conditional-post-publication-readback.v1"||x.repository!==CONDITIONAL_OWNER_REPO||
   x.headSha!==proof.head||x.runId!==String(proof.runId)||x.runAttempt!==1||x.runDayIndex!==5||x.sourceQuerySha256!==queryDigest||x.policyCommitmentSha256!==policyCommitmentSha256||
   !ID(x.indexRevision)||x.indexRevision>100000||!HASH(x.indexSha256)||!Number.isSafeInteger(x.signedCandidateCount)||x.signedCandidateCount<0||x.signedCandidateCount>384||
   x.actualEligibleCount!==0||x.postPacketsIssued!==0||x.providerCalls!==0||x.paidReservations!==0||x.phase6PaidGo!==false)hold("ZERO_ELIGIBLE_RECEIPT_SCOPE");
  const at=utc(x.observedAtUtc);if(at<proof.startedAt||at>proof.completedAt+999||at>proof.now||at<utc(scope.serviceWindowEndUtc)-6*3600000)hold("ZERO_ELIGIBLE_ACTUAL_CLOCK");return x;
 }
 if(!exact(x,PUBLICATION_KEYS)||x.schema!=="v39.phase5b.conditional-post-publication-readback.v1"||x.status!=="CONDITIONAL_POST_PACKET_AND_DAY_APPEND_VERIFIED_NO_GO"||
  x.repository!==CONDITIONAL_OWNER_REPO||x.headSha!==proof.head||x.runId!==String(proof.runId)||x.runAttempt!==1||x.runDayIndex!==5||
  x.sourceQuerySha256!==queryDigest||x.policyCommitmentSha256!==policyCommitmentSha256||
  ![x.indexSha256,x.postPacketSha256,x.routingIntentSha256].every(HASH)||![x.indexRevision,x.shardIndex].every(n=>ID(n)&&n<=100000)||
  x.providerCalls!==0||x.paidReservations!==0||x.phase6PaidGo!==false)hold("PUBLICATION_RECEIPT_SCOPE");
 const observed=utc(x.observedAtUtc),child=utc(x.childDispatchEarliestUtc),first=utc(x.postDispatchEarliestUtc),last=utc(x.postDispatchHardLatestUtc),W=utc(x.assessmentWatermarkUtc),service=utc(scope.serviceStartUtc);
 if(observed<proof.startedAt||observed>proof.completedAt+999||observed>proof.now||observed+120000>=child||child!==W-900000||first!==W-300000||last!==W-60000||
  W<service+7200000||W>=utc(scope.serviceWindowEndUtc)+7200000)hold("ORIGINAL_CONDITIONAL_POST_CLOCKS");
 return x;
}
export function conditionalPilotChildInputs(x){return {
 frozen_future_post_packet:"PRIVATE_STORED",private_transport:"stored-current",private_confirm:"ONE_CURRENT_PRIVATE_POST_ORIGINAL_V0083_MAX_TWO_UNITS",
 run_day:"5",index_revision:String(x.indexRevision),index_sha256:x.indexSha256,shard_index:String(x.shardIndex),post_packet_sha256:x.postPacketSha256,
 route_sha256:x.routingIntentSha256,confirm:"ONE_SIGNED_FUTURE_POST_V0083_MAX_2_UNITS_NO_RETRY"
};}
export function validateConditionalExecutionReceipt(x,proof,publication){
 if(!exact(x,EXECUTION_KEYS)||x.schema!=="v39.phase5b.conditional-post-execution-readback.v1"||x.status!=="CONDITIONAL_POST_ACTUAL_ORIGINAL_AND_DURABLE_TARGET_VERIFIED"||
  x.repository!==CONDITIONAL_OWNER_REPO||x.headSha!==proof.head||x.runId!==String(proof.runId)||x.runAttempt!==1||x.postPacketSha256!==publication.postPacketSha256||
  x.providerOriginalCommitted!==true||x.reservedApiUnits!==2||x.independentlyReadBack!==true||x.sourceMappingPersisted!==false||x.verifiedGroupCount!==1||
  x.conditionalObserved!==1||x.physicalObserved!==0||x.actualPhysicalEventCertified!==false)hold("ACTUAL_CONDITIONAL_EXECUTION_RECEIPT");
 const o=x.physicalFieldObservability;
 if(!exact(o,["schema","status",...PHYSICAL_COUNTS])||o.schema!=="v39.phase5b.same-original-physical-field-observability.v1"||o.status!=="REPORTED_FIELDS_UNVERIFIED_PHYSICAL_LABEL"||
  PHYSICAL_COUNTS.some(k=>!Number.isSafeInteger(o[k])||o[k]<0)||["actualGateOutNumericCandidates","physicalGateOutLabels","physicalRunwayLabels"].some(k=>o[k]!==0))hold("SAME_ORIGINAL_REPORTED_FIELD_OBSERVABILITY");
 const at=utc(x.observedAtUtc);if(at<proof.startedAt||at>proof.completedAt+999||at>proof.now||at<utc(publication.assessmentWatermarkUtc))hold("ACTUAL_CONDITIONAL_SETTLEMENT_CLOCK");return x;
}
function childAck(directory,q,head,publication){
 const key=childKey(q),intent=conditionalOwnerReadJson(join(directory,key+"-intent.json")),ack=conditionalOwnerReadJson(join(directory,key+"-ack.json"));
 const scopeSha256=sha(JSON.stringify({head,workflow:CONDITIONAL_PAID_WORKFLOW,inputs:conditionalPilotChildInputs(publication)}));
 if(!intent&&ack)hold("POST_ACK_WITHOUT_INTENT");
 if(intent&&(!exact(intent,["schema","headSha","scopeSha256","createdAtUtc","dispatchAttempted","automaticRetry"])||
  intent.schema!=="v39.phase5b.conditional-owner-intent.v1"||intent.headSha!==head||intent.scopeSha256!==scopeSha256||intent.dispatchAttempted!==true||intent.automaticRetry!==false||
  utc(intent.createdAtUtc)<utc(publication.childDispatchEarliestUtc)||utc(intent.createdAtUtc)>=utc(publication.postDispatchHardLatestUtc)))hold("POST_ORIGINAL_INTENT_SCOPE");
 if(ack&&(!exact(ack,["schema","headSha","scopeSha256","runId"])||ack.schema!=="v39.phase5b.conditional-owner-ack.v1"||ack.headSha!==head||ack.scopeSha256!==scopeSha256||!ID(ack.runId)))hold("POST_ORIGINAL_ACK_SCOPE");
 if(intent&&!ack)hold("POST_ACK_UNKNOWN_NO_REPLAY");return ack;
}

export async function runConditionalPostPilotOwner(mode,head,sourceDirectory,postDirectory,ports={}){
 if(!CONDITIONAL_POST_PILOT_MODES.includes(mode))hold("PILOT_MODE");
 const c=createConditionalOwnerContext(head,postDirectory,ports),started=c.clock(),source=readConditionalPilotSourceIntent(head,sourceDirectory);
 if(utc(source.intent.createdAtUtc)>started)hold("FUTURE_SOURCE_INTENT");
 const initial=await c.guard(),commitment=initial.repo.get(CONDITIONAL_COMMITMENT_VARIABLE);
 if(initial.repo.get(CONDITIONAL_APPROVAL_VARIABLE)!=="1"||!HASH(commitment))hold("EXACT_CONDITIONAL_COMMISSION_REQUIRED");
 const initialGuard=c.guard;c.guard=async()=>{const x=await initialGuard();if(x.repo.get(CONDITIONAL_APPROVAL_VARIABLE)!=="1"||x.repo.get(CONDITIONAL_COMMITMENT_VARIABLE)!==commitment)hold("CONDITIONAL_COMMITMENT_CHANGED");return x;};
 const sourceSkipped=[];
 for(const q of source.queries){
  const r=validateConditionalOwnerRun(c,await c.get(ROOT+"/actions/runs/"+q.sourceRunId),q.sourceRunId,source.intent.createdAtUtc,PILOT_WORKFLOW);
  if(r.display_title!=="P5 SOURCE "+q.queryDigest||r.status!=="completed")hold("ACTUAL_TERMINAL_ORIGINAL_T6_SOURCE_RUNS");
  if(r.conclusion!=="success"){
   if(!["failure","timed_out","cancelled"].includes(r.conclusion))hold("UNKNOWN_TERMINAL_SOURCE_CONCLUSION");
   sourceSkipped.push({queryDigest:q.queryDigest,conclusion:r.conclusion});
  }
 }
 let workflowDispatches=0;const publications=[],censored=[],pending=[];
 const base={schema:"v39.phase5b.conditional-post-pilot-owner.v1",reviewedMainSha:head,runDayIndex:5,sourceQueryCount:4,
  maximumPaidGets:4,maximumApiUnits:8,providerCallsByOwner:0,databaseCallsByOwner:0,variableWrites:0,secretReads:0,
  paidParentEnabled:false,automaticRetry:false,scientificFamilyClosureGranted:false,sourceSkippedCount:sourceSkipped.length,
  sourceSkippedConclusions:Object.fromEntries(["failure","timed_out","cancelled"].map(s=>[s,sourceSkipped.filter(x=>x.conclusion===s).length]))};
 // A first publication pass yields to the unchanged T90 prearm. The owner
 // scheduler resumes its original nonpaid intents after T90, before POST.
 const t90=readProspectivePilotScope("T-90m"),yieldAt=utc(t90.prearmOpensUtc)-300000;
 const publicationStop=started<utc(t90.prearmClosesUtc)?yieldAt:Infinity;
 for(const q of source.queries){
  const key=publicationKey(q.queryDigest),saved=conditionalOwnerReadJson(receiptFile(postDirectory,q.queryDigest));
  if(sourceSkipped.some(s=>s.queryDigest===q.queryDigest)){
   if(saved||conditionalOwnerReadJson(join(postDirectory,key+"-intent.json")))hold("SOURCE_CONCLUSION_CHANGED_AFTER_PUBLICATION");
   continue;
  }
  if(mode!=="PUBLISH_ORIGINAL_T6_GROUPS"&&!saved&&!conditionalOwnerReadJson(join(postDirectory,key+"-intent.json")))continue;
  const result=await runConditionalOwnerWorkflow(c,{key,inputs:{confirm:CONDITIONAL_PUBLICATION_CONFIRM,expected_main_sha:head,run_day:"5",source_query_sha256:q.queryDigest,pre_packet_sha256:""},
   job:"publish-one-conditional-post",steps:CONDITIONAL_PUBLICATION_STEPS,artifactName:"conditional-post-publication",artifactFile:"conditional-post-publication.json",
   // Directly observed pending publication wins over a lagging workflow
   // list. Keep this pass serial across the existing shared day append.
   allowDispatch:mode==="PUBLISH_ORIGINAL_T6_GROUPS"&&pending.length===0,waitForCompletion:false,stopAt:mode==="PUBLISH_ORIGINAL_T6_GROUPS"?publicationStop:Infinity,
   validateReceipt:(x,p)=>validateConditionalPublicationReceipt(x,p,{queryDigest:q.queryDigest,policyCommitmentSha256:commitment,scope:source.scope})});
  workflowDispatches+=result.workflowDispatches;
  if(result.status!=="PROTECTED_WORKFLOW_ARTIFACT_VERIFIED"){
   if(["WORKFLOW_ACK_UNKNOWN_NO_REPLAY","WORKFLOW_FAILED_NO_REPLAY"].includes(result.status))hold("PUBLICATION_FAILED_OR_ACK_UNKNOWN_NO_REPLAY");
   pending.push(q.queryDigest);continue;
  }
  if(saved&&JSON.stringify(saved)!==JSON.stringify(result.receipt))hold("ORIGINAL_PUBLICATION_RECEIPT_CHANGED");
  if(!saved&&mode!=="INSPECT_ORIGINAL_POSTS")conditionalOwnerDurableWrite(receiptFile(postDirectory,q.queryDigest),result.receipt);
  (result.receipt.status===ZERO_PUBLICATION_STATUS?censored:publications).push({queryDigest:q.queryDigest,receipt:result.receipt});
 }
 if(new Set(publications.map(x=>x.receipt.postPacketSha256)).size!==publications.length||new Set(publications.map(x=>x.receipt.routingIntentSha256)).size!==publications.length)hold("DUPLICATE_PUBLISHED_POST");
 if(mode==="PUBLISH_ORIGINAL_T6_GROUPS")return {...base,status:publications.length+censored.length+sourceSkipped.length===4?(publications.length===4?"CONDITIONAL_ORIGINAL_T6_POST_PUBLICATIONS_VERIFIED_NO_PAID_GO":"CONDITIONAL_ORIGINAL_T6_POST_SCOPES_ACCOUNTED_NO_PAID_GO"):"CONDITIONAL_ORIGINAL_T6_POST_PUBLICATION_PENDING_NO_REPLAY",
  publicationCount:publications.length,noEligibleGroupCount:censored.length,workflowDispatches,pendingPublicationCount:pending.length,nextEligibleAtUtc:publications.length?new Date(Math.min(...publications.map(x=>utc(x.receipt.childDispatchEarliestUtc)))).toISOString():null,
  dueUnsubmittedCount:0,newDispatchesNeeded:false,allTerminal:censored.length+sourceSkipped.length===4,acknowledgedChildren:0,terminalChildren:0,verifiedConditionalGroups:0,actualDurableConditionalEvidenceVerified:false};
 let terminal=0,verified=0,acknowledged=0;const next=[],due=[],physicalCounts=Object.fromEntries(PHYSICAL_COUNTS.map(k=>[k,0]));
 const knownIds=publications.map(p=>childAck(postDirectory,p.queryDigest,head,p.receipt)?.runId).filter(x=>x!==undefined);
 if(new Set(knownIds).size!==knownIds.length)hold("DUPLICATE_POST_RUN_ID");
 for(const p of publications.sort((a,b)=>utc(a.receipt.childDispatchEarliestUtc)-utc(b.receipt.childDispatchEarliestUtc)||a.queryDigest.localeCompare(b.queryDigest))){
  const x=p.receipt,ack=childAck(postDirectory,p.queryDigest,head,x),now=c.clock(),open=utc(x.childDispatchEarliestUtc),close=utc(x.postDispatchHardLatestUtc);
  if(!ack&&now>=close)hold("MISSED_ORIGINAL_POST_WINDOW_NO_BACKFILL");
  const eligible=!ack&&now>=open&&now<close;
  if(!ack&&!eligible){next.push(open);continue;}
  if(!ack&&mode==="INSPECT_ORIGINAL_POSTS"){due.push(p.queryDigest);next.push(open);continue;}
  const result=await runConditionalOwnerWorkflow(c,{key:childKey(p.queryDigest),workflow:CONDITIONAL_PAID_WORKFLOW,inputs:conditionalPilotChildInputs(x),
   job:"exact-signed-one-v0083-future-post",steps:CONDITIONAL_EXECUTION_STEPS,artifactName:"conditional-post-execution",artifactFile:"conditional-post-execution.json",
   allowDispatch:mode==="DISPATCH_AND_OBSERVE_ORIGINAL_POSTS",waitForCompletion:false,allowedActiveRunIds:knownIds,forbiddenPriorTitle:"P5 POST "+x.postPacketSha256,
   notBefore:open,freshUntil:Math.min(close,started+60000),validateReceipt:(v,proof)=>validateConditionalExecutionReceipt(v,proof,x)});
  workflowDispatches+=result.workflowDispatches;
  if(result.status==="PROTECTED_WORKFLOW_ARTIFACT_VERIFIED"){acknowledged++;terminal++;verified++;for(const k of PHYSICAL_COUNTS){physicalCounts[k]+=result.receipt.physicalFieldObservability[k];if(!Number.isSafeInteger(physicalCounts[k]))hold("REPORTED_FIELD_COUNT_BOUND");}}
  else if(result.status==="WORKFLOW_PENDING_NO_REPLAY"){acknowledged++;if(!knownIds.includes(result.runId))knownIds.push(result.runId);}
  else if(["WORKFLOW_WAIT_NO_DISPATCH","OTHER_PROTECTED_WORKFLOW_ACTIVE_NO_DISPATCH","WORKFLOW_UNSUBMITTED_NO_DISPATCH"].includes(result.status)){due.push(p.queryDigest);next.push(open);}
  else hold("POST_CHILD_FAILED_OR_ACK_UNKNOWN_NO_REPLAY");
 }
 const allTerminal=sourceSkipped.length+censored.length+terminal===4;
 return {...base,status:allTerminal?"CONDITIONAL_POST_PILOT_TERMINAL_EXECUTIONS_OBSERVED":acknowledged>0?"CONDITIONAL_POST_PILOT_ACKNOWLEDGED_OBSERVATION_PENDING":"CONDITIONAL_POST_PILOT_WAIT_ORIGINAL_WINDOW",
  publicationCount:publications.length,noEligibleGroupCount:censored.length,pendingPublicationCount:pending.length,workflowDispatches,dueUnsubmittedCount:due.length,newDispatchesNeeded:due.length>0,
  nextEligibleAtUtc:next.length?new Date(Math.min(...next)).toISOString():null,allTerminal,acknowledgedChildren:acknowledged,terminalChildren:terminal,
  verifiedConditionalGroups:verified,actualDurableConditionalEvidenceVerified:verified>0,actualPhysicalEventCertified:false,
  physicalFieldObservability:{schema:"v39.phase5b.same-original-physical-field-observability.v1",status:"REPORTED_FIELDS_UNVERIFIED_PHYSICAL_LABEL",...physicalCounts},
  independentOwnerDatabaseReadbackRequired:true,observedAtUtc:new Date(c.clock()).toISOString()};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{if(process.argv.length!==6)hold("PILOT_ARGUMENTS");const out=await runConditionalPostPilotOwner(...process.argv.slice(2),{gh:conditionalOwnerGh()});console.log(JSON.stringify(out));}
 catch(e){console.error(/^HOLD_P5B_CONDITIONAL_POST_OWNER_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"HOLD_P5B_CONDITIONAL_POST_OWNER_REDACTED_NO_REPLAY");process.exitCode=2;}
}
