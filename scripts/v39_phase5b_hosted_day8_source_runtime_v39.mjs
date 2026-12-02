/** Exact protected Day8 coordinator candidate. Existing scheduler only.
 * No owner DB session, provider credential, automatic retry or rolling GO. */
import pg from "pg";
import {readFileSync,writeFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {execFileSync} from "node:child_process";
import {admitHostedDay8DispatchScope,hostedDay8CustodyPorts,dispatchHostedDay8SourceOnce,hostedDay8PublicationWindow,dispatchHostedDay8PublicationOnce,HOSTED_PUBLICATION_WORKFLOW,HOSTED_PUBLICATION_TITLE,dispatchHostedDay8PostOnce,assessHostedDay8PostExecution} from "./v39_phase5b_hosted_day8_dispatch_v39.mjs";
import {inspectDay8Plan,requireHostedDay8StagedClaimScope} from "./v39_phase6_day08_plan_preflight.mjs";
import {PILOT_WORKFLOW,readProspectivePilotScope} from "./v39_phase5b_prospective_source_pilot_owner.mjs";
import {conditionalOwnerGh,conditionalOwnerRunHistory,observeConditionalOwnerWorkflow} from "./v39_phase5b_conditional_post_commission_owner.mjs";
import {CONDITIONAL_PAID_WORKFLOW,CONDITIONAL_PUBLICATION_STEPS,CONDITIONAL_EXECUTION_STEPS,validateConditionalPublicationReceipt,validateConditionalExecutionReceipt} from "./v39_phase5b_conditional_post_pilot_owner.mjs";
import {admitP6RealPrivateSourceParentReadOnly,runP6RealPrivateSourceParentReadOnly} from "./v39_phase6_private_source_parent_readonly_v39.mjs";
import {readP6HostedBudgetCatalog,admitP6HostedBudgetCatalog,HOSTED_BUDGET_LEDGER_CONFIRM} from "./v39_phase6_nonpaid_source_day_github_runtime_v39.mjs";
import {verifyHostedDay8EmptyCustody} from "./v39_phase5b_hosted_operation_custody_v39.mjs";
import {settleHostedDay8OriginalPost,verifyHostedDay8SettlementReadiness} from "./v39_phase5b_hosted_day8_post_settlement_v39.mjs";
import {readHostedDay8T24Preservation,verifyHostedDay8T24CatalogReadiness} from "./v39_phase5b_hosted_t24_preservation_readonly.mjs";
import {checkedP6T24TlsUrl} from "./v39_phase6_private_t24_restartable_enrollment_v39.mjs";
const ROOT="https://api.github.com/repos/HKcode22/ReplitTranvr";
const WORKFLOW=".github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml";
const hold=x=>{throw Error("HOLD_P6_HOSTED_DAY8_RUNTIME_"+x);};
export function hostedDay8SourceWindow(now=Date.now()){
 const windows=inspectDay8Plan().horizons.filter(x=>now>=Date.parse(x.prearmOpensUtc)&&now<Date.parse(x.prearmClosesUtc));
 if(windows.length>1)hold("OVERLAPPING_WINDOWS");
 return windows[0]??null;
}
export function hostedDay8Mode(now=Date.now()){
 if(hostedDay8SourceWindow(now))return "SOURCE";
 if(hostedDay8PublicationWindow(now))return "PUBLICATION";
 if(now>=Date.parse("2026-12-03T05:45:00.000Z")&&now<Date.parse("2026-12-03T08:20:00.000Z"))return "POST";
 return "NONE";
}
const slots=["HUB","MID_A","MID_B","REGIONAL"];
const summary=(status,extra={})=>({status,workflowDispatches:0,phase6PaidGo:false,...extra});
function checkSourceRun(run,event,head){
 if(run?.id!==event?.childRunId||run.head_sha!==head||run.head_branch!=="main"||
 run.path!==".github/workflows/"+PILOT_WORKFLOW||run.event!=="workflow_dispatch"||run.run_attempt!==1||
 run.actor?.login!=="github-actions[bot]"||run.triggering_actor?.login!=="github-actions[bot]"||
 !/^P5 SOURCE [a-f0-9]{64}$/.test(run.display_title??"")||
 !Number.isFinite(Date.parse(run.created_at))||Date.parse(run.created_at)<Date.parse(event.recordedAtUtc)-120000||
 Date.parse(run.created_at)>Date.parse(event.recordedAtUtc)+1000)hold("ORIGINAL_T6_CHILD_IDENTITY");
 return run.display_title.slice("P5 SOURCE ".length);
}
// A failed/pending peer is evidence only if it is the original authenticated
// workflow run. Never treat an arbitrary failed run as a valid terminal peer.
function checkContinuationChild(run,event,head,workflow,title,now){
 if(!event||run?.id!==event.childRunId||run.head_sha!==head||run.head_branch!=="main"||
  run.path!==".github/workflows/"+workflow||run.event!=="workflow_dispatch"||run.run_attempt!==1||
  run.actor?.login!=="github-actions[bot]"||run.triggering_actor?.login!=="github-actions[bot]"||
  run.display_title!==title||!Number.isFinite(Date.parse(run.created_at))||
  Date.parse(run.created_at)>now||Date.parse(run.created_at)<Date.parse(event.recordedAtUtc)-120000||
  Date.parse(run.created_at)>Date.parse(event.recordedAtUtc)+1000||
  !["queued","in_progress","pending","waiting","requested","completed"].includes(run.status)||
  (run.status==="completed"?!["success","failure","cancelled","timed_out","action_required","neutral","skipped","startup_failure","stale"].includes(run.conclusion):run.conclusion!==null))
  hold("ORIGINAL_CONTINUATION_CHILD_IDENTITY");
}
/** Follow already-acknowledged originals in the current existing wake.
 * No dispatch capability, retention extension or fresh admission in this loop. */
export async function followHostedPostWithinWake({pending,nextAdmissionAt=Infinity,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms)),observe}){
 if(!Array.isArray(pending)||pending.length>4||typeof observe!=="function"||typeof sleep!=="function"||new Set(pending.map(x=>x.runId)).size!==pending.length||
  pending.some(x=>!Number.isSafeInteger(x.runId)||x.runId<=0||!Number.isFinite(x.watermark)))hold("POST_FOLLOW_SCOPE");
 const began=now(),limit=Math.min(began+17*60000,nextAdmissionAt-60000);
 let remaining=[...pending],seen=0;
 for(let tick=0;tick<205&&remaining.length&&now()<limit;tick++){
  remaining=remaining.filter(x=>now()<x.watermark+120000);
  if(!remaining.length)break;
  const next=[];
  for(const x of remaining){
   if(now()>=Math.min(limit,x.watermark+120000)){next.push(x);continue;}
   if(await observe(x))seen++;else next.push(x);
  }
  remaining=next;
  if(!remaining.length)break;
  const at=now(),deadline=Math.min(limit,...remaining.map(x=>x.watermark+120000));
  if(at<began||at>=deadline)break;
  const cadence=remaining.some(x=>at>=x.watermark-30000)?5000:15000;
  await sleep(Math.min(cadence,deadline-at));
 }
 return {observedTerminalCount:seen,unresolvedCount:pending.length-seen};
}
export async function runHostedDay8Continuation(e,{ctx,ports,get,guard,readBudget,readAccount,mode,clock=Date.now,observeWorkflow=observeConditionalOwnerWorkflow,readHistory,settleOriginalPost,verifySettlementReady,followPending=false,sleep}){
 const commitment=e.P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256;
 if(e.P6_CONDITIONAL_POST_RECEIPTS_APPROVED!=="1"||! /^[a-f0-9]{64}$/.test(commitment??""))hold("CONDITIONAL_COMMISSION_REQUIRED");
 const sourceCustody=await ports.readCustody("SOURCE:T-6h");
 if(sourceCustody.events.length!==5)return summary("ORIGINAL_T6_COMPLETE_ACKS_REQUIRED_NO_REPLAY");
 const runs=await Promise.all(sourceCustody.events.slice(1).map(x=>get("/actions/runs/"+x.childRunId)));
 const digests=runs.map((x,i)=>checkSourceRun(x,sourceCustody.events[i+1],ctx.head));
 if(new Set(digests).size!==4)hold("DISTINCT_ORIGINAL_T6_DIGESTS");
 if(runs.some(x=>x.status!=="completed"))return summary("ORIGINAL_T6_CHILDREN_PENDING");
 const gh=conditionalOwnerGh({...e,GH_TOKEN:e.GITHUB_TOKEN}),c={head:ctx.head,clock,guard,
 get:async path=>{if(!path.startsWith("repos/HKcode22/ReplitTranvr/"))hold("EXACT_ARTIFACT_REPO");return gh(["api","--method","GET",path]);}};
 const scope=readProspectivePilotScope("T-6h",undefined,8);
 const history=readHistory??(async workflow=>{const rows=await conditionalOwnerRunHistory(c,workflow);return {total_count:rows.length,workflow_runs:rows};});
 let verified=0,settled=0,zero=0,failed=0,blocked=null,admissionBlocked=false;
 const admissions=[],knownPeers=[],packets=new Set(),routes=new Set(),pending=[];let nextAdmissionAt=Infinity;
 // Scan ALL peers first. A known pending original POST is not a competing
 // request; preserve existing per-packet concurrency. Unknown/failed peers
 // and unresolved settlement remain hard blocks on new spending.
 const defer=(status,blockAdmission=true)=>{
  if(blockAdmission)admissionBlocked=true;
  if(!blocked||(!blocked.startsWith("HOLD_")&&status.startsWith("HOLD_"))||blocked==="POST_CHILD_PENDING"&&blockAdmission)blocked=status;
 };
 const settleTerminal=async({slot,queryDigest,sourceRun,pubRun,publication,post,run})=>{
   let executionProof;
   const result=await observeWorkflow(c,{id:run.id,createdAtUtc:post.events[0].recordedAtUtc,workflow:CONDITIONAL_PAID_WORKFLOW,
    job:"exact-signed-one-v0083-future-post",steps:CONDITIONAL_EXECUTION_STEPS,artifactName:"conditional-post-execution",artifactFile:"conditional-post-execution.json",hostedBot:true,run,
    validateReceipt:(x,p)=>{validateConditionalExecutionReceipt(x,p,publication);executionProof=p;}});
   assessHostedDay8PostExecution({head:ctx.head,slot,custody:await ports.readCustody("POST:"+slot),run,proof:executionProof,publication,execution:result.receipt,now:clock()});
   verified++;
   if(settleOriginalPost){
    try{
     const settlement=await settleOriginalPost({slot,queryDigest,sourceRunId:sourceRun.id,publicationRunId:pubRun.id,childRunId:run.id,
      publication,executionVerified:true,executionObservedAtUtc:result.receipt.observedAtUtc});
     if(settlement?.externalIndependentSettlementVerified===true)settled++;
     else defer("HOLD_P6_HOSTED_DAY8_RUNTIME_ORIGINAL_SETTLEMENT_UNVERIFIED");
    }catch{defer("HOLD_P6_HOSTED_DAY8_RUNTIME_ORIGINAL_SETTLEMENT_UNVERIFIED_NO_REPLAY");}
   }
 };
 const followOne=async x=>{
  const run=await get("/actions/runs/"+x.runId);
  if(run?.id!==x.runId||run.head_sha!==ctx.head||run.display_title!=="P5 POST "+x.publication.postPacketSha256||run.path!==".github/workflows/"+CONDITIONAL_PAID_WORKFLOW||run.event!=="workflow_dispatch"||run.run_attempt!==1)hold("ORIGINAL_CONTINUATION_CHILD_IDENTITY");
  if(run.status!=="completed")return false;
  const post=await ports.readCustody("POST:"+x.slot);
  if(post.events.length!==2)hold("EXACT_PENDING_POST_CUSTODY");
  checkContinuationChild(run,post.events[1],ctx.head,CONDITIONAL_PAID_WORKFLOW,"P5 POST "+x.publication.postPacketSha256,clock());
  if(run.conclusion!=="success"){defer("HOLD_P6_HOSTED_DAY8_RUNTIME_POST_CHILD_FAILED_NO_REPLAY");return true;}
  await settleTerminal({...x,post,run});return true;
 };
 // Only recognized pending/terminal/unknown-ACK states are deferred. Identity
 // or custody validation exceptions still fail closed without relaxation.
 for(let i=0;i<slots.length;i++){
  const slot=slots[i],sourceRun=runs[i],queryDigest=digests[i];
  const pub=await ports.readCustody("PUBLISH:"+slot);
  if(pub.events.length===1){defer("HOLD_P6_HOSTED_DAY8_RUNTIME_PUBLICATION_INTENT_UNKNOWN_NO_REPLAY");continue;}
  if(sourceRun.conclusion!=="success"){if(pub.events.length)hold("SOURCE_CONCLUSION_CHANGED");failed++;continue;}
  if(!pub.events.length){
   if(mode==="PUBLICATION")admissions.push({workflow:HOSTED_PUBLICATION_WORKFLOW,run:async prior=>dispatchHostedDay8PublicationOnce(e,{slot,queryDigest,sourceCustody:await ports.readCustody("SOURCE:T-6h"),sourceRun,history:prior,budget:await readBudget()},ports)});
   continue;
  }
  const pubRun=await get("/actions/runs/"+pub.events[1].childRunId);
  checkContinuationChild(pubRun,pub.events[1],ctx.head,HOSTED_PUBLICATION_WORKFLOW,HOSTED_PUBLICATION_TITLE+queryDigest,clock());
  if(pubRun.status!=="completed"){defer("PUBLICATION_CHILD_PENDING");continue;}
  if(pubRun.conclusion!=="success"){defer("HOLD_P6_HOSTED_DAY8_RUNTIME_PUBLICATION_CHILD_FAILED_NO_REPLAY");continue;}
  if(mode==="PUBLICATION")continue;
  let proof;
  const observed=await observeWorkflow(c,{id:pub.events[1].childRunId,createdAtUtc:pub.events[0].recordedAtUtc,workflow:HOSTED_PUBLICATION_WORKFLOW,
   job:"publish-one-conditional-post",steps:CONDITIONAL_PUBLICATION_STEPS,artifactName:"conditional-post-publication",artifactFile:"conditional-post-publication.json",hostedBot:true,run:pubRun,
   validateReceipt:(x,p)=>{validateConditionalPublicationReceipt(x,p,{queryDigest,policyCommitmentSha256:commitment,scope});proof=p;}});
  const publication=observed.receipt;
  if(publication.status!=="CONDITIONAL_POST_PACKET_AND_DAY_APPEND_VERIFIED_NO_GO"){zero++;continue;}
  if(packets.has(publication.postPacketSha256)||routes.has(publication.routingIntentSha256))hold("DUPLICATE_ORIGINAL_POST_PACKET_OR_ROUTE");
  packets.add(publication.postPacketSha256);routes.add(publication.routingIntentSha256);
  const post=await ports.readCustody("POST:"+slot);
  if(post.events.length===1){defer("HOLD_P6_HOSTED_DAY8_RUNTIME_POST_INTENT_UNKNOWN_NO_REPLAY");continue;}
  if(post.events.length===2){
   const run=await get("/actions/runs/"+post.events[1].childRunId);
   checkContinuationChild(run,post.events[1],ctx.head,CONDITIONAL_PAID_WORKFLOW,"P5 POST "+publication.postPacketSha256,clock());
   knownPeers.push({slot,runId:run.id,postPacketSha256:publication.postPacketSha256});
   if(run.status!=="completed"){pending.push({slot,queryDigest,sourceRun,pubRun,publication,runId:run.id,watermark:Date.parse(publication.assessmentWatermarkUtc)});defer("POST_CHILD_PENDING",false);continue;}
   if(run.conclusion!=="success"){defer("HOLD_P6_HOSTED_DAY8_RUNTIME_POST_CHILD_FAILED_NO_REPLAY");continue;}
   await settleTerminal({slot,queryDigest,sourceRun,pubRun,publication,post,run});
   continue;
  }
  const at=clock();
  if(at<Date.parse(publication.childDispatchEarliestUtc)){nextAdmissionAt=Math.min(nextAdmissionAt,Date.parse(publication.childDispatchEarliestUtc));continue;}
  if(at>=Date.parse(publication.postDispatchHardLatestUtc))continue;
  admissions.push({workflow:CONDITIONAL_PAID_WORKFLOW,slot,queryDigest,sourceRun,pubRun,publication,postPacketSha256:publication.postPacketSha256,closesAt:Date.parse(publication.postDispatchHardLatestUtc),
   run:async prior=>dispatchHostedDay8PostOnce(e,{slot,queryDigest,publication,publicationProof:proof,sourceCustody:await ports.readCustody("SOURCE:T-6h"),sourceRun,
   publicationCustody:await ports.readCustody("PUBLISH:"+slot),policyCommitmentSha256:commitment,scope,history:prior,budget:await readBudget(),account:readAccount(),knownPeers:[...knownPeers]},ports)});
 }
 const evidence=()=>({protectedExecutionReceiptsVerified:verified,independentDurableSettlementsVerified:settled,zeroEligiblePublications:zero,failedSourceChildren:failed,externalIndependentSettlementVerified:verified>0&&settled===verified,scientificFamilyClosureGranted:false});
 const finish=async(status,extra={})=>{
  let follow;
  if(mode==="POST"&&followPending===true&&pending.length){
   follow=await followHostedPostWithinWake({pending,nextAdmissionAt,now:clock,sleep,observe:followOne});
   if(blocked?.startsWith("HOLD_")&&!status.startsWith("HOLD_"))status=blocked;
  }
  return summary(status,{...evidence(),...extra,...(follow?{sameWakeTerminalCount:follow.observedTerminalCount,sameWakeUnresolvedCount:follow.unresolvedCount}:{})});
 };
 if(!admissionBlocked&&admissions.length){
  if(verifySettlementReady)await verifySettlementReady();
  // The signing/index append remains serial. Distinct already-signed POST
  // routes may share the existing per-packet child concurrency, as in the
  // owner pilot. Earliest deadline first, at most the original four slots.
  if(mode==="PUBLICATION"){
   const first=admissions[0],prior=await history(first.workflow);
   if(prior.workflow_runs.some(r=>r.status!=="completed"))defer("PUBLICATION_CHILD_PENDING");
   else{
    const result=await first.run(prior);
    return finish(result.status,{workflowDispatches:result.workflowDispatches,acknowledgedCount:result.acknowledgedRunIds.length});
   }
  }else if(mode==="POST"){
   let dispatches=0,acks=0;
   for(const a of admissions.sort((x,y)=>x.closesAt-y.closesAt||slots.indexOf(x.slot)-slots.indexOf(y.slot))){
    if(clock()>=a.closesAt)continue;
    const prior=await history(a.workflow),result=await a.run(prior);
    dispatches+=result.workflowDispatches;acks+=result.acknowledgedRunIds.length;
    if(result.status!=="EXACT_ORIGINAL_CHILD_ACKS_NOT_COLLECTION_PROOF"||result.acknowledgedRunIds.length!==1||result.workflowDispatches!==1)
     return finish(result.status,{workflowDispatches:dispatches,acknowledgedCount:acks});
    const runId=result.acknowledgedRunIds[0];
    knownPeers.push({slot:a.slot,runId,postPacketSha256:a.postPacketSha256});
    pending.push({slot:a.slot,queryDigest:a.queryDigest,sourceRun:a.sourceRun,pubRun:a.pubRun,publication:a.publication,runId,watermark:Date.parse(a.publication.assessmentWatermarkUtc)});
   }
   if(dispatches)return finish("EXACT_ORIGINAL_POST_PEER_ACKS_NOT_COLLECTION_PROOF",{workflowDispatches:dispatches,acknowledgedCount:acks});
  }
 }
 return finish(blocked??"ORIGINAL_CONTINUATION_OBSERVATION_NO_NEW_DISPATCH");
}
export function admitHostedDay8SourceRuntime(e){
 const ctx=admitHostedDay8DispatchScope(e);
 if(e.P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED!=="1"||
 e.GITHUB_WORKFLOW_REF!=="HKcode22/ReplitTranvr/"+WORKFLOW+"@refs/heads/main"||
 e.GITHUB_WORKFLOW_SHA!==ctx.head||e.P6_PRIVATE_SOURCE_PARENT_RO_ENTRYPOINT||
 e.NODE_TLS_REJECT_UNAUTHORIZED==="0")hold("EXACT_PROTECTED_JOB");
 return ctx;
}
export function verifyHostedDay8Root(run,head,id){
 if(run?.id!==id||run.head_sha!==head||run.head_branch!=="main"||
 run.path!==WORKFLOW||run.event!=="workflow_dispatch"||run.run_attempt!==1||
 run.actor?.login!=="HKcode22"||run.triggering_actor?.login!=="HKcode22"||
 run.status!=="in_progress")hold("LIVE_GROUPED_WAKE");
}
export async function runHostedDay8SourceRuntime(e){
 const ctx=admitHostedDay8SourceRuntime(e);
 if(execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",timeout:5000}).trim()!==ctx.head)hold("CHECKOUT_DRIFT");
 const mode=hostedDay8Mode(),window=hostedDay8SourceWindow();
 if(mode==="NONE")return summary("OUTSIDE_ORIGINAL_DAY8_WINDOWS_NO_DISPATCH");
 const admitted=admitP6RealPrivateSourceParentReadOnly(e);
 const readerLogin=admitted.trust.expectedReaderSessionLogin,writerLogin=e.P6_PHASE7_PRIVATE_REVIEW_PUBLISHER_LOGIN;
 if(!/^phase6_private_publisher_login_[a-z0-9_]{6,50}$/.test(writerLogin??"")||writerLogin===readerLogin)hold("DISTINCT_RESTRICTED_WRITER");
 const sourceUrl=new URL(e.V39_P5_SOURCE_DATABASE_URL);
 const readerUrl=checkedP6T24TlsUrl(e.P6_PRIVATE_READER_DATABASE_URL,readerLogin,sourceUrl);
 const writerUrl=checkedP6T24TlsUrl(e.P6_PRIVATE_PUBLISHER_DATABASE_URL,writerLogin,readerUrl);
 if([readerUrl,writerUrl].some(u=>u.hostname.split(".")[0].endsWith("-pooler")))hold("DIRECT_RESTRICTED_SESSIONS");
 const headers={Accept:"application/vnd.github+json",Authorization:"Bearer "+admitted.ghToken,"X-GitHub-Api-Version":"2022-11-28"};
 const get=async path=>{
  const res=await fetch(ROOT+path,{headers,redirect:"error",signal:AbortSignal.timeout(12000)});
  if(!res.ok)hold("GITHUB_READ");return res.json();
 };
 const guard=async()=>{
  const main=await get("/git/ref/heads/main");if(main?.object?.sha!==ctx.head)hold("MAIN_DRIFT");
  verifyHostedDay8Root(await get("/actions/runs/"+ctx.parentRunId),ctx.head,ctx.parentRunId);
 };
 const submit=async(workflow,body)=>{
  if(workflow!==({SOURCE:PILOT_WORKFLOW,PUBLICATION:HOSTED_PUBLICATION_WORKFLOW,POST:CONDITIONAL_PAID_WORKFLOW})[mode]||body.ref!=="main")hold("EXACT_MODE_WORKFLOW");
  const res=await fetch(ROOT+"/actions/workflows/"+workflow+"/dispatches",{
   method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify(body),redirect:"error",signal:AbortSignal.timeout(12000)});
  if(res.status!==200)hold("DISPATCH_ACK_UNKNOWN_NO_REPLAY");return res.json();
 };
 const reader=new pg.Client({connectionString:readerUrl.toString(),connectionTimeoutMillis:8000,query_timeout:25000});
 const writer=new pg.Client({connectionString:writerUrl.toString(),connectionTimeoutMillis:8000,query_timeout:25000});
 try{
  await guard();
  await reader.connect();await reader.query("SET ROLE phase6_private_frozen_reader_v39");
  await writer.connect();await writer.query("SET ROLE phase6_private_frozen_publisher_v39");
  const ports={...hostedDay8CustodyPorts({reader,writer,...ctx,readerLogin,writerLogin}),now:Date.now,guard,submit};
  const readBudget=()=>readP6HostedBudgetCatalog(reader,{mainSha:ctx.head,readerLogin,ledgerRequested:true});
  const readAccount=()=>{
   const raw=readFileSync(e.RUNNER_TEMP+"/p6-day8-hosted-account.json","utf8");
   if(raw.length>20000)hold("ACCOUNT_RECEIPT_SIZE");return JSON.parse(raw);
  };
  const settlementContext={...ctx,readerLogin,writerLogin};
  const verifySettlementReady=()=>verifyHostedDay8SettlementReadiness({reader,writer,ctx:settlementContext,guard});
  if(mode!=="SOURCE")return await runHostedDay8Continuation(e,{ctx,ports,get,guard,readBudget,readAccount,mode,verifySettlementReady,followPending:mode==="POST",
   settleOriginalPost:operation=>settleHostedDay8OriginalPost({reader,writer,ctx:settlementContext,operation,guard})});
  const own=await ports.readCustody("SOURCE:"+window.horizon);
  if(own.events.length)return {status:"ORIGINAL_DURABLE_CUSTODY_EXISTS_NO_REPLAY",workflowDispatches:0,acknowledgedCount:own.events.length-1,phase6PaidGo:false};
  await verifySettlementReady();
  let candidates,history;
  const observation=await runP6RealPrivateSourceParentReadOnly(e,{onHostedDay8Candidates:(c,h)=>{candidates=c;history=h;}});
  if(observation.hostedDay8Horizon!==window.horizon||!candidates)return {status:"NO_EXACT_ORIGINAL_SOURCE_PROPOSALS_NO_DISPATCH",workflowDispatches:0,phase6PaidGo:false};
  let t24;
  if(window.horizon!=="T-24h"){
   const custody=await ports.readCustody("SOURCE:T-24h");
   const runs=await Promise.all(custody.events.slice(1).map(x=>get("/actions/runs/"+x.childRunId)));
   const witness=await readHostedDay8T24Preservation(reader,{mainSha:ctx.head,readerLogin});
   t24={custody,runs,witness};
  }
  const budget=await readBudget();
  const result=await dispatchHostedDay8SourceOnce(e,{observation,candidates,history,budget,account:readAccount(),t24},ports);
  return {status:result.status,workflowDispatches:result.workflowDispatches,acknowledgedCount:result.acknowledgedRunIds.length,phase6PaidGo:false};
 }finally{await Promise.allSettled([reader.end(),writer.end()]);}
}

export async function runHostedDay8StagedReadiness(e){
 const head=e.GITHUB_SHA,reviewSha256=e.P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256,writerLogin=e.P6_PHASE7_PRIVATE_REVIEW_PUBLISHER_LOGIN;
 if(e.P6_NONPAID_SOURCE_CONFIRM!=="VERIFY_STAGED_HOSTED_DAY8_CUSTODY_NO_PROVIDER"||e.GITHUB_TRIGGERING_ACTOR!=="HKcode22"||
 e.GITHUB_WORKFLOW_REF!=="HKcode22/ReplitTranvr/.github/workflows/phase6-nonpaid-source-day-prepare-publish.yml@refs/heads/main"||e.GITHUB_WORKFLOW_SHA!==head||
 !/^phase6_private_publisher_login_[a-z0-9_]{6,50}$/.test(writerLogin??"")||!e.GITHUB_TOKEN||!/^[1-9][0-9]{4,14}$/.test(e.GITHUB_RUN_ID??""))hold("STAGED_READINESS_SCOPE");
 const stagedScope=requireHostedDay8StagedClaimScope(e);
 // Reuse the exact existing reader-only budget admission. The separate
 // publisher is admitted only for a catalog transaction that always rolls back.
 const admitted=admitP6HostedBudgetCatalog({...e,P6_NONPAID_SOURCE_CONFIRM:HOSTED_BUDGET_LEDGER_CONFIRM,P6_PRIVATE_PUBLISHER_DATABASE_URL:""});
 const readerLogin=admitted.readerLogin,readerUrl=new URL(admitted.readerUrl),writerUrl=checkedP6T24TlsUrl(e.P6_PRIVATE_PUBLISHER_DATABASE_URL,writerLogin,readerUrl);
 if(writerLogin===readerLogin||[readerUrl,writerUrl].some(u=>u.hostname.split(".")[0].endsWith("-pooler")))hold("STAGED_DIRECT_RESTRICTED_SESSIONS");
 const guard=async()=>{
  if(requireHostedDay8StagedClaimScope(e)!==stagedScope)hold("STAGED_SCOPE_DRIFT");
  const res=await fetch(ROOT+"/git/ref/heads/main",{headers:{Accept:"application/vnd.github+json",Authorization:"Bearer "+e.GITHUB_TOKEN},redirect:"error",signal:AbortSignal.timeout(10000)});
  if(!res.ok||(await res.json())?.object?.sha!==head)hold("STAGED_MAIN_DRIFT");
 };
 const reader=new pg.Client({connectionString:readerUrl.toString(),connectionTimeoutMillis:8000,query_timeout:25000}),writer=new pg.Client({connectionString:writerUrl.toString(),connectionTimeoutMillis:8000,query_timeout:25000});
 try{
  await guard();await reader.connect();await reader.query("SET ROLE phase6_private_frozen_reader_v39");await writer.connect();await writer.query("SET ROLE phase6_private_frozen_publisher_v39");
  const ctx={head,mainSha:head,reviewSha256,readerLogin,writerLogin};
  const custody=await verifyHostedDay8EmptyCustody({reader,writer,ctx});
  const settlement=await verifyHostedDay8SettlementReadiness({reader,writer,ctx,guard});
  const t24=await verifyHostedDay8T24CatalogReadiness(reader,ctx);
  const budget=await readP6HostedBudgetCatalog(reader,{mainSha:head,readerLogin,ledgerRequested:true});
  if(budget.status!=="HOSTED_BUDGET_LEDGER_RECONCILED_NO_PAID_GO"||budget.actualLedgerReadVerified!==true||budget.ledgerReconciled!==true||budget.ledger.unresolvedDatabaseStops!==0||custody.emptyOriginalCustody!==true||settlement.status!=="EXACT_RESTRICTED_SETTLEMENT_CATALOG_READY_NO_PAID_GO"||t24.t24CatalogVerified!==true)hold("STAGED_ACTUAL_READBACK");
  if(stagedScope==="prospective"&&requireHostedDay8StagedClaimScope(e,Date.parse(budget.observedDbClockUtc))!==stagedScope)hold("STAGED_DB_CLOCK");
  await guard();
  return {schema:"v39.phase5b.hosted-day8-staged-readiness.v1",status:"EXACT_STAGED_HOSTED_DAY8_RESTRICTED_READBACK_NO_GO",headSha:head,reviewSha256,runId:e.GITHUB_RUN_ID,observedAtUtc:budget.observedDbClockUtc,restrictedReaderVerified:true,restrictedPublisherVerified:true,originalCustodyKeys:custody.originalCustodyKeys,emptyOriginalCustody:true,budgetLedgerVerified:true,t24CatalogVerified:true,settlementCatalogVerified:true,providerCalls:0,databaseWrites:0,phase6PaidGo:false};
 }finally{await Promise.allSettled([reader.end(),writer.end()]);}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(process.argv[2]==="--window"&&process.argv.length===3)console.log(hostedDay8Mode());
 else if(process.argv[2]==="--verify-staged"&&process.argv.length===3)runHostedDay8StagedReadiness(process.env).then(x=>{writeFileSync(process.env.RUNNER_TEMP+"/day8-hosted-readiness.json",JSON.stringify(x)+"\n",{flag:"wx",mode:0o600});console.log(JSON.stringify(x));}).catch(()=>{console.error("HOLD_P6_HOSTED_DAY8_STAGED_READINESS_REDACTED");process.exitCode=2;});
 else if(process.argv.length===2)runHostedDay8SourceRuntime(process.env).then(x=>{console.log(JSON.stringify(x));if(x.status.startsWith("HOLD_")||x.status.includes("UNKNOWN"))process.exitCode=2;}).catch(()=>{console.error("HOLD_P6_HOSTED_DAY8_RUNTIME_REDACTED_NO_REPLAY");process.exitCode=2;});
 else process.exitCode=2;
}
