import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,unlinkSync,symlinkSync,realpathSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {claimFencedDay8Once,claimFencedDay8SuccessorOnce,completionFencedSuccessorClaimState,COMPLETION_FENCED_PREDECESSOR_CLAIM_VALUE,COMPLETION_FENCED_WORKER_MAIN,COMPLETION_FENCED_RELEASE_HEAD,COMPLETION_SUCCESSOR_CLAIM,COMPLETION_SUCCESSOR_DAY8_MODE,COMPLETION_SUCCESSOR_PR,assertFencedDay8CustodyClear,COMPLETION_FENCED_DAY8_MODE,COMPLETION_FENCED_CLAIM,completionFencedClaimAbsent,completionFencedReceiptDirectory,acquireCompletionDay8Lock,completionChildEnvironment,completionIsOriginalPostTerminalNonSuccess,selectCompletionCutover,verifyCompletionBudget,verifyCompletionSourceRun,verifyCompletionKnownNonpaidJournal,verifyCompletionPostAccounting,assessDay8T24LaterAdmission,runProductionCompletion,COMPLETION_BASE,COMPLETION_RELAY_HEAD,COMPLETION_REPO,COMPLETION_DEPLOYED_HEAD,COMPLETION_DEPLOYED_MAIN,COMPLETION_DEPLOYED_RELAY,COMPLETION_DAY8_RELAY,COMPLETION_VALIDATION_MODE,COMPLETION_DAY8_MODE} from "../scripts/v39_phase5b_production_completion_986_owner.mjs";
import {completionSuccessorPauseReceiptOk,completionSuccessorReleaseFields} from "../scripts/v39_phase5b_production_completion_986_owner.mjs";
import {scopedOwnerEnvironment} from "../scripts/v39_phase5b_owner_scoped_exec_v39.mjs";
import {preActorDiagnosticDigest} from "../scripts/v39_phase5b_pre_actor_diagnostic_owner.mjs";
const head="a".repeat(40),main="b".repeat(40),repo={full_name:COMPLETION_REPO},relayRepo={full_name:"HKcode22/TravnrClockRelay"};
const target=(merged=false)=>({number:986,head:{sha:head,repo},base:{ref:"main",repo},state:merged?"closed":"open",merged,merge_commit_sha:merged?main:null});
const relay=(merged=false)=>({number:32,head:{sha:COMPLETION_RELAY_HEAD,repo:relayRepo},base:{ref:"main",repo:relayRepo},state:merged?"closed":"open",merged});
const initial=Date.parse("2026-11-29T14:20:00.000Z"),iso=at=>new Date(at).toISOString();
test("T171 old one-use claim prevents a moved-root launch before local receipt creation",()=>{
 const absent={total_count:1,variables:[{name:"UNRELATED"}]};
 assert.equal(completionFencedClaimAbsent(absent),true);
 assert.throws(()=>completionFencedClaimAbsent({total_count:2,variables:[{name:"UNRELATED"},{name:COMPLETION_FENCED_CLAIM}]}),/FENCED_CLAIM_ALREADY_EXISTS_NO_REPLAY/);
 assert.throws(()=>completionFencedClaimAbsent({total_count:101,variables:[]}),/FENCED_CLAIM_LIST_INCOMPLETE/);
 assert.throws(()=>completionFencedClaimAbsent({total_count:2,variables:[{name:"UNRELATED"}]}),/FENCED_CLAIM_LIST_INCOMPLETE/);
});
test("T171 fenced receipt custody is on the canonical private workspace path, with aliases refused",()=>{
 const root=realpathSync(mkdtempSync(join(tmpdir(),"p5b-fenced-custody-"))),alias=root+"-alias";
 try{
  assert.equal(completionFencedReceiptDirectory(root,head),join(root,".private","phase5b-day8-fenced-production-evidence",head));
  symlinkSync(root,alias);
  assert.throws(()=>completionFencedReceiptDirectory(alias,head),/FENCED_WORKSPACE_IDENTITY/);
  assert.throws(()=>completionFencedReceiptDirectory(root,"wrong"),/FENCED_WORKSPACE_IDENTITY/);
 }finally{rmSync(alias,{force:true});rmSync(root,{recursive:true,force:true});}
});
test("T172 successor requires absent prior custody and no matching owner process",()=>{
 const work=realpathSync(mkdtempSync(join(tmpdir(),"p5b-successor-custody-"))),proc=join(work,"proc");mkdirSync(proc,{mode:0o700});
 try{
  assert.equal(assertFencedDay8CustodyClear(work,head,{procRoot:proc,home:work,pid:123,uid:process.getuid()}).matchingProcesses,0);
  const old=join(work,".phase5b-day8-fenced-production-evidence",COMPLETION_FENCED_RELEASE_HEAD);mkdirSync(old,{recursive:true,mode:0o700});
  assert.throws(()=>assertFencedDay8CustodyClear(work,head,{procRoot:proc,home:work,pid:123,uid:process.getuid()}),/SUCCESSOR_PRIOR_CUSTODY_PRESENT_NO_REPLAY/);
  rmSync(join(work,".phase5b-day8-fenced-production-evidence"),{recursive:true,force:true});
  mkdirSync(join(proc,"124"),{mode:0o700});writeFileSync(join(proc,"124","cmdline"),"node\0/tmp/v39_phase5b_production_completion_986_owner.mjs\0",{mode:0o600});
  assert.equal(assertFencedDay8CustodyClear(work,head,{procRoot:proc,home:work,pid:123,uid:process.getuid()}).matchingProcesses,0);
  rmSync(join(proc,"124"),{recursive:true,force:true});
  mkdirSync(join(proc,"125"),{mode:0o700});writeFileSync(join(proc,"125","cmdline"),`node\0/tmp/runner.mjs\0${COMPLETION_FENCED_RELEASE_HEAD}\0VALIDATE_DEPLOYED_DAY8_WHILE_PHASE6_PAUSED\0`,{mode:0o600});
  assert.throws(()=>assertFencedDay8CustodyClear(work,head,{procRoot:proc,home:work,pid:123,uid:process.getuid()}),/SUCCESSOR_PRIOR_PROCESS_PRESENT_NO_REPLAY/);
 }finally{rmSync(work,{recursive:true,force:true});}
});
function audit(at){return {
 budget:{status:"REST_LEDGER_RECONCILED_NOT_BILLING_OR_PAID_GO",mismatchCount:0,providerCalls:0,databaseWrites:0,currentAndFutureDateUnreservedUpperBound:35000,protectedFloor:1000,observedAtUtc:iso(at)},
 account:{status:"FREE_ACCOUNT_PREARM_STABLE_ZERO_ACTIVE_SUBSCRIPTIONS_NO_PAID_PROVIDER",balancesStable:true,activeBillableSubscriptions:0,providerFreeReads:3,providerPaidGets:0,providerMutations:0,holdReasons:[],apiUnitsRemaining:59286,observedAtUtc:iso(at)}
};}
const runIds=[1001,1002,1003,1004];
const sourceRun=(id,at,status="completed")=>({id,head_sha:main,head_branch:"main",path:".github/workflows/phase5-one-signed-day-source-child-dispatch.yml",event:"workflow_dispatch",actor:{login:"HKcode22"},triggering_actor:{login:"HKcode22"},run_attempt:1,created_at:iso(initial),status,conclusion:status==="completed"?"success":null});
function heldDay8PostReadback(at,{admitted=0,terminal=admitted,verified=terminal}={}){
 const operations=Array.from({length:admitted},(_,i)=>({queryDigest:String(i+1).repeat(64),sourceRunId:runIds[i],publicationRunId:2001+i,
  postRunId:3001+i,postPacketSha256:String(i+5).repeat(64),workflowExecutionVerified:i<verified}));
 return {schema:"v39.phase5b.conditional-post-pilot-owner.v1",status:"READONLY_ACTUAL_ORIGINAL_POST_SETTLEMENTS",reviewedMainSha:COMPLETION_DEPLOYED_MAIN,runDayIndex:8,
  independentOwnerReadback:true,databaseReadOnly:true,workflowDispatches:0,providerCallsByOwner:0,variableWrites:0,secretReads:0,
  paidParentEnabled:false,automaticRetry:false,phase6PaidGo:false,publicationCount:admitted,acknowledgedChildren:admitted,terminalChildren:terminal,
  verifiedConditionalGroups:verified,allTerminal:terminal===4,actualDurableConditionalEvidenceVerified:verified>0,observedAtUtc:iso(at),
  settlementReadback:{databaseReadOnly:true,providerCalls:0,databaseWrites:0,admittedGroups:admitted,operations}};
}
function fixture({alreadyMerged=false,actorStatus,alter,readiness="READY_FIRST_WINDOW_CHILD_ADMISSION_REQUIRED",prior=false,terminalAfter=null,fullPositive=false,startAt=initial,knownPost=false,deployedValidation=false,alterApi,day8=false}={}){
 if(day8){deployedValidation=true;if(startAt===initial)startAt=Date.parse("2026-12-01T16:00:00.000Z");}
 let at=startAt,merged=alreadyMerged||deployedValidation;const calls=[],saved=[],waits=[];
 const liveMain=deployedValidation?COMPLETION_DEPLOYED_MAIN:main;
 const planned=day8?{"T-24h":"2026-12-02T03:45:00.000Z","T-6h":"2026-12-02T21:45:00.000Z","T-90m":"2026-12-03T02:15:00.000Z"}:{"T-24h":"2026-11-29T15:45:00.000Z","T-6h":"2026-11-30T09:45:00.000Z","T-90m":"2026-11-30T14:15:00.000Z"};
 const inspect=horizon=>{
  const h=horizon??"T-24h",dispatch=Date.parse(planned[h]),open=dispatch-90*60000;
  const state=prior?"PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY":readiness==="READY_FIRST_WINDOW_CHILD_ADMISSION_REQUIRED"&&at<open?"WAIT_ORIGINAL_PREARM_WINDOW":readiness;
  return {status:"READONLY_ORIGINAL_PROSPECTIVE_WINDOW",scope:{runDayIndex:day8?8:5,horizon:h,serviceWindowEndUtc:day8?"2026-12-03T06:00:00.000Z":"2026-11-30T20:00:00.000Z",preparationOpensUtc:"2026-11-29T03:45:00.000Z",prearmOpensUtc:iso(open),prearmClosesUtc:iso(dispatch-15*60000),plannedDispatchUtc:planned[h]},
   readiness:{status:state,drawCount:4,preparedCount:readiness==="WAIT_ORIGINAL_DAY_PREPARATION"?0:day8?192:288,nextEligibleAtUtc:iso(open)}};
 };
 let postDispatched=false,postInspections=0;
 const postAt=Date.parse(day8?"2026-12-03T05:45:00.000Z":"2026-11-30T17:45:00.000Z"),postW=Date.parse(day8?"2026-12-03T06:00:00.000Z":"2026-11-30T18:00:00.000Z");
 const postStatus=()=>({schema:"v39.phase5b.conditional-post-pilot-owner.v1",status:postDispatched&&at>=postW?"CONDITIONAL_POST_PILOT_TERMINAL_EXECUTIONS_OBSERVED":postDispatched?"CONDITIONAL_POST_PILOT_ACKNOWLEDGED_OBSERVATION_PENDING":"CONDITIONAL_POST_PILOT_WAIT_ORIGINAL_WINDOW",
  publicationCount:4,noEligibleGroupCount:0,sourceSkippedCount:0,pendingPublicationCount:0,dueUnsubmittedCount:!postDispatched&&at>=postAt?4:0,newDispatchesNeeded:!postDispatched&&at>=postAt,
  nextEligibleAtUtc:postDispatched?null:iso(postAt),allTerminal:postDispatched&&at>=postW,workflowDispatches:0,acknowledgedChildren:postDispatched?4:0,terminalChildren:postDispatched&&at>=postW?4:0,
  verifiedConditionalGroups:postDispatched&&at>=postW?4:0,actualDurableConditionalEvidenceVerified:postDispatched&&at>=postW});

 const ports={
  api:async path=>{
   calls.push({api:path});
   if(alterApi){const value=alterApi(path,{get at(){return at;}});if(value!==undefined)return value;}
   if(path==="user")return {login:"HKcode22"};
   if(path.endsWith("ReplitTranvr/git/ref/heads/main"))return {object:{sha:merged?liveMain:COMPLETION_BASE}};
   if(path.endsWith("/pulls/986"))return deployedValidation?{...target(true),head:{sha:COMPLETION_DEPLOYED_HEAD,repo},merge_commit_sha:liveMain}:target(merged);
   if(path.endsWith("/pulls/32"))return deployedValidation?{...relay(true),merge_commit_sha:COMPLETION_DEPLOYED_RELAY}:relay(merged);
   if(/\/actions\/runs\/\d+$/.test(path))return {...sourceRun(Number(path.split("/").at(-1)),at,terminalAfter!==null&&at<terminalAfter?"in_progress":"completed"),head_sha:liveMain};
   throw Error("unexpected GET "+path);
  },
  invoke:async call=>{
   calls.push(call);let json,code=0;
   if(call.name==="RELAY_32")json={status:"EXACT_RELAY_RETENTION_RECOVERY_DEPLOYED_WITH_PAID_ROUTES_PAUSED",targetMainSha:COMPLETION_BASE};
   else if(["TARGET_986_READONLY","TARGET_986_FINAL_PAUSE_READONLY"].includes(call.name))json={status:"EXACT_MERGED_TARGET_986_PAUSED_PINS_VERIFIED_READONLY",reviewedHeadSha:deployedValidation?COMPLETION_DEPLOYED_HEAD:head,targetMainSha:liveMain,relayMainSha:day8?COMPLETION_DAY8_RELAY:COMPLETION_DEPLOYED_RELAY,phase6PaidGo:false};
   else if(call.name==="TARGET_986")merged=true;
   else if(call.name==="V0116")json={status:"V0116_INSTALLED_EXACT_NO_GO",schemaInstalled:true,providerCalls:0,studyDataWrites:0};
   else if(["CONDITIONAL_POST_COMMISSION","CONDITIONAL_POST_FRESH_COMMISSION"].includes(call.name))json={status:"CONDITIONAL_POST_COMMISSIONED_PUBLIC_PINS_VERIFIED_NO_PAID_GO"};
   else if(call.name==="DAY8_EXISTING_ACTIVE_POLICY")json={status:"ACTIVE_CONDITIONAL_POLICY_VERIFIED_READONLY_NO_PAID_GO",reviewedMainSha:liveMain,runId:46200740736,phase6PaidGo:false,readinessReverified:false,workflowDispatches:0,variableWrites:0,providerCalls:0,databaseWrites:0,observedAtUtc:iso(at),policyEffectiveUtc:"2026-11-29T02:45:00.000Z",policyExpiresUtc:"2026-12-27T04:00:00.001Z"};
   else if(call.name==="PRE_ACTORS"){json={status:actorStatus??"PRE_ACTOR_DIAGNOSTIC_VERIFIED_NO_PROVIDER_NO_WRITES",...(day8?{schema:"v39.phase5b.pre-actor-diagnostic-readback.v1",reviewedMainSha:liveMain,runDayIndex:8,queryDigest:preActorDiagnosticDigest(liveMain,8),phase6PaidGo:false,actualSourcePrePostEvidence:false,providerCalls:0,databaseWrites:0,variableWrites:0,secretChanges:0}:{})};if(actorStatus)code=2;}
   else if(call.name.startsWith("REST_BUDGET_"))json=audit(at).budget;
   else if(call.name.startsWith("FREE_ACCOUNT_"))json=audit(at).account;
   else if(call.name==="PRESERVATION_INITIAL")json={status:"P5B_RETENTION_AND_P7_STORAGE_METADATA_READONLY",totals:{cutoff_safe_pre_rows:0}};
   else if(call.name.startsWith("PILOT_INSPECT_"))json=inspect(call.args[2]);
   else if(call.name.startsWith("PILOT_SOURCE_AMBIGUOUS_RECONCILE_"))json={};
   else if(call.name.startsWith("PILOT_SUBMISSION_"))json=prior?{status:"PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY",dispatchIdentityReconciled:true,workflowDispatches:0,matchingRunIds:runIds}:{status:"FOUR_ORIGINAL_FIRST_WINDOW_CHILD_ACKS_NOT_COLLECTION_PROOF",workflowDispatches:4,acknowledgedRunIds:runIds};
   else if(call.name.startsWith("PILOT_ACTUAL_READBACK_")||call.name.startsWith("PILOT_T24_REFRESH_BEFORE_")||call.name.startsWith("PILOT_AMBIGUOUS_SOURCE_READBACK_")||call.name==="PILOT_T6_AFTER_ORIGINAL_CUTOFFS"||call.name.startsWith("PILOT_FINAL_READBACK_"))json={status:"READONLY_ACTUAL_FIRST_WINDOW_EVIDENCE",readback:{status:fullPositive?"ACTUAL_CONDITIONAL_PRE_PACKET_B_OWNER_READBACK_CORROBORATED":"ACTUAL_FIRST_WINDOW_SCIENTIFIC_EVIDENCE_STILL_OPEN",independentOwnerReadback:true,conditional_packet_b_rows:fullPositive?4:0,physicalOutcomeCertified:false,
    ...(day8?{runDayIndex:8,horizon:call.args[2],observedAtUtc:iso(at),source_opportunities:4,durable_packet_b_rows:fullPositive?4:0,witnessed_packet_b_rows:fullPositive&&call.args[2]==="T-24h"?4:0,witnessed_conditional_packet_b_rows:fullPositive&&call.args[2]==="T-24h"?4:0,uncertain_rows:0,providerCalls:0,databaseWrites:0,existingVerifiedTaskReceiptRequired:true,packetBytesHashVerifiedInDatabase:true,perQuery:["HUB","MID_A","MID_B","REGIONAL"].map(slot=>({queryKey:"p6.d8."+slot+"."+call.args[2]+".s1.p1.r1",durable_packet_b_rows:fullPositive?1:0,witnessed_packet_b_rows:fullPositive&&call.args[2]==="T-24h"?1:0,witnessed_conditional_packet_b_rows:fullPositive&&call.args[2]==="T-24h"?1:0,uncertain_rows:0})),minimumEvidenceExpiryUtc:fullPositive?iso(at+3600000):null}:{})}};
   else if(call.name==="DAY8_NONPAID_PREPARATION")json={status:"DAY8_NONPAID_PREPARATION_EXECUTION_VERIFIED_DB_READBACK_REQUIRED"};
   else if(call.name==="DAY5_NONPAID_PREPARATION")json={status:"DAY5_NONPAID_PREPARATION_EXECUTION_VERIFIED_DB_READBACK_REQUIRED",preparedQueryCountCertified:false};
   else if(call.name==="DAY5_PREPARATION_DB_READBACK")json={readiness:{preparedCount:0,drawCount:4}};
   else if(call.name==="DAY5_CONDITIONAL_POST_OWNER_READBACK"||call.name.startsWith("DAY5_CONDITIONAL_POST_OWNER_PROGRESS_"))json={status:"READONLY_ACTUAL_ORIGINAL_POST_SETTLEMENTS",independentOwnerReadback:true,actualDurableConditionalEvidenceVerified:fullPositive,verifiedConditionalGroups:fullPositive?4:0};
   else if(["DAY8_PRIOR_POST_OWNER_READBACK","POST_TERMINAL_FAILURE_OWNER_READBACK"].includes(call.name))json=heldDay8PostReadback(at);
   else if(call.name.startsWith("DAY5_CONDITIONAL_POST_PUBLICATION"))json={...postStatus(),status:"CONDITIONAL_ORIGINAL_T6_POST_PUBLICATIONS_VERIFIED_NO_PAID_GO",nextEligibleAtUtc:iso(postAt)};
   else if(call.name==="DAY5_CONDITIONAL_POST_INSPECT"){postInspections++;json=postStatus();}
   else if(call.name==="DAY5_CONDITIONAL_POST_PRIOR_READONLY"){if(knownPost)postDispatched=true;json={...postStatus(),publicationCount:knownPost?4:0};}
   else if(call.name.startsWith("DAY5_CONDITIONAL_POST_DISPATCH_")){postDispatched=true;json={...postStatus(),workflowDispatches:4};}
   else throw Error("unexpected command "+call.name);
   const out={code,json};if(alter)alter(call,out,{get at(){return at;},set at(v){at=v;},get postInspections(){return postInspections;}});return out;
  },
  save:async(name,value)=>saved.push({name,value}),now:()=>at,sleep:async ms=>{waits.push(ms);at+=ms;},progress:()=>{}
 };
 return {ports,calls,saved,waits,run:mode=>runProductionCompletion({head,mode,receiptDirectory:"/tmp/p5b-private-fixture",pauseFile:"/tmp/p5b-reviewed-pause",pausedAuditReceiptFile:deployedValidation?"/tmp/actual-private-pause/PAUSED_PRODUCTION_AUDIT.json":undefined},ports)};
}
for(const scope of ["GH_ONLY","DB_AND_GH","FREE_ACCOUNT_ONLY"])test("bootstrap "+scope+" equals the independently tested credential projection",()=>{
 const ambient={PATH:"/bin",HOME:"/home/example",LANG:"C",NODE_OPTIONS:"--require=evil",NODE_PATH:"/evil",BASH_ENV:"/evil",DATABASE_URL:"OWNER",V39_DATABASE_RUNTIME_URL:"RUNTIME",AERODATABOX_API_KEY:"PROVIDER",RAPIDAPI_KEY:"OTHER_PROVIDER",PRE_SIGNING_KEY:"SIGNER",POST_SIGNING_KEY:"SIGNER2",GH_TOKEN:"GH",GH_HOST:"wrong.host",GITHUB_ACTIONS:"true"};
 assert.deepEqual(completionChildEnvironment(scope,ambient),scopedOwnerEnvironment(scope,ambient));
});
test("release order is relay first while target remains actual #985",()=>{
 assert.deepEqual(selectCompletionCutover(head,COMPLETION_BASE,target(),relay()),{relayMode:"APPLY_EXACT_RETENTION_RELAY_SUCCESSOR",targetMode:"DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_986"});
 assert.equal(selectCompletionCutover(head,COMPLETION_BASE,target(),relay(true)).relayMode,"RECOVER_EXACT_MERGED_RETENTION_RELAY_SUCCESSOR");
});
test("already merged #986 never reruns relay helper requiring #985 main",()=>{
 assert.deepEqual(selectCompletionCutover(head,main,target(true),relay(true)),{relayMode:null,targetMode:"RECOVER_EXACT_MERGED_PAUSED_TARGET_986"});
});
for(const [label,change] of [
 ["target head",x=>{x.t.head.sha="c".repeat(40);}],["target fork",x=>{x.t.head.repo={full_name:"foreign/repo"};}],
 ["relay head",x=>{x.r.head.sha="c".repeat(40);}],["wrong main",x=>{x.m="c".repeat(40);}],["wrong target branch",x=>{x.t.base.ref="other";}]
])test("cutover refuses "+label+" before mutation",()=>{const x={t:target(),r:relay(),m:COMPLETION_BASE};change(x);assert.throws(()=>selectCompletionCutover(head,x.m,x.t,x.r),/HOLD_P5B_COMPLETION/);});
test("actual reconciled ledger and stable free balance preserve floor",()=>{const a=audit(initial);assert.equal(verifyCompletionBudget(a.budget,a.account,initial).phase6PaidGo,false);});
for(const [label,change] of [
 ["counter movement",a=>{a.account.balancesStable=false;}],["unknown balances",a=>{a.account.apiUnitsRemaining=null;}],
 ["unexplained subscriptions",a=>{a.account.activeBillableSubscriptions=1;}],["insufficient protected floor",a=>{a.account.apiUnitsRemaining=35999;}],
 ["stale budget",a=>{a.budget.observedAtUtc=iso(initial-120001);}],["future provider clock",a=>{a.account.observedAtUtc=iso(initial+1);}]
])test("budget gate refuses "+label,()=>{const a=audit(initial);change(a);assert.throws(()=>verifyCompletionBudget(a.budget,a.account,initial),/HOLD_P5B_COMPLETION/);});
test("one repair-and-audit sequence preserves ownership scopes and never starts SOURCE",async()=>{
 const f=fixture();const out=await f.run("REPAIR_AUDIT"),calls=f.calls.filter(x=>x.name);
 assert.deepEqual(calls.map(x=>x.name),["RELAY_32","TARGET_986","V0116","CONDITIONAL_POST_COMMISSION","PRE_ACTORS","REST_BUDGET_INITIAL","FREE_ACCOUNT_INITIAL","PRESERVATION_INITIAL"]);
 assert(calls.filter(x=>x.name.includes("COMMISSION")||x.name==="RELAY_32"||x.name==="PRE_ACTORS").every(x=>x.scope==="GH_ONLY"));
 assert.equal(calls.find(x=>x.name==="FREE_ACCOUNT_INITIAL").scope,"FREE_ACCOUNT_ONLY");
 assert.equal(calls.find(x=>x.name==="V0116").scope,"DB_AND_GH");
 assert.deepEqual(out.scientificFamiliesClosed,[]);assert.equal(out.physicalGateOutCertified,false);
 assert(!calls.some(x=>x.file.includes("v0115")));
});
test("resume uses actual #986 recovery and keeps historical actor success dated",async()=>{
 const f=fixture({alreadyMerged:true,actorStatus:"PRE_ACTOR_DIAGNOSTIC_STALE_EXISTING_SUCCESS_NO_REPLAY"});const out=await f.run("REPAIR_AUDIT");
 assert(!f.calls.some(x=>x.name==="RELAY_32"));assert(!f.calls.some(x=>x.name==="TARGET_986"));
 assert.equal(f.calls.find(x=>x.name==="TARGET_986_READONLY").args[0],"VERIFY_EXACT_MERGED_PAUSED_TARGET_986_READONLY");
 assert.equal(out.actorReadbackStatus,"PRE_ACTOR_DIAGNOSTIC_STALE_EXISTING_SUCCESS_NO_REPLAY");assert.deepEqual(out.scientificFamiliesClosed,[]);
});
test("incomplete exact pin state uses full guarded recovery, never relaxes quiet gates",async()=>{
 const f=fixture({alreadyMerged:true,alter:(call,out)=>{if(call.name==="TARGET_986_READONLY"){out.code=2;out.json=undefined;}}});
 await f.run("REPAIR_AUDIT");
 assert.equal(f.calls.find(x=>x.name==="TARGET_986_READONLY").scope,"GH_ONLY");
 assert.equal(f.calls.find(x=>x.name==="TARGET_986").args[0],"RECOVER_EXACT_MERGED_PAUSED_TARGET_986");
});
for(const failing of ["RELAY_32","TARGET_986","V0116","CONDITIONAL_POST_COMMISSION","PRE_ACTORS","REST_BUDGET_INITIAL","FREE_ACCOUNT_INITIAL"])test(failing+" failure stops downstream mutation without retry",async()=>{
 const f=fixture({alter:(call,out)=>{if(call.name===failing)out.code=2;}});
 await assert.rejects(()=>f.run("REPAIR_AUDIT_WAIT_FIRST_T24"),/FAILED_NO_AUTOMATIC_RETRY/);
 assert.equal(f.calls.filter(x=>x.name===failing).length,1);assert(!f.calls.some(x=>x.name?.startsWith("PILOT_SUBMISSION_")));
});
test("T24 original-window ACK followed by actual zero-evidence readback stays scientifically open",async()=>{
 const f=fixture(),out=await f.run("REPAIR_AUDIT_WAIT_FIRST_T24");
 assert.equal(f.calls.filter(x=>x.name?.startsWith("PILOT_SUBMISSION_")).length,1);
 assert.equal(f.calls.filter(x=>x.name?.startsWith("FREE_ACCOUNT_")).length,2);
 assert(f.waits.length>0&&f.waits.every(ms=>ms>0&&ms<=60000));
 assert.equal(out.sourceWindows[0].evidence.conditional_packet_b_rows,0);assert.deepEqual(out.scientificFamiliesClosed,[]);
 assert.equal(out.physicalGateOutCertified,false);assert.equal(out.conditionalPost,null);
});
test("malformed unknown SOURCE ACK is saved and stops before a readback or second submission",async()=>{
 const f=fixture({alter:(call,out)=>{if(call.name.startsWith("PILOT_SUBMISSION_")){out.code=2;out.json={status:"DISPATCH_ACK_UNKNOWN_NO_REPLAY"};}}});
 await assert.rejects(()=>f.run("REPAIR_AUDIT_WAIT_FIRST_T24"),/AMBIGUOUS_SOURCE_RECEIPT_SCOPE/);
 assert.equal(f.calls.filter(x=>x.name?.startsWith("PILOT_SUBMISSION_")).length,1);assert(!f.calls.some(x=>x.name?.startsWith("PILOT_ACTUAL_READBACK_")));
 assert(f.saved.some(x=>x.value?.status==="DISPATCH_ACK_UNKNOWN_NO_REPLAY"));
});
test("prior SOURCE intent is reconciled read-only without refreshing paid admission",async()=>{
 const f=fixture({prior:true}),out=await f.run("REPAIR_AUDIT_WAIT_FIRST_T24");
 assert.equal(f.calls.filter(x=>x.name?.startsWith("FREE_ACCOUNT_")).length,1);
 assert.equal(out.sourceWindows[0].dispatchStatus,"PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY");
});
test("green preparation workflow cannot replace missing actual 288-query DB proof",async()=>{
 const f=fixture({readiness:"WAIT_ORIGINAL_DAY_PREPARATION"});
 await assert.rejects(()=>f.run("REPAIR_AUDIT_WAIT_FIRST_T24"),/DAY5_PREPARATION_DB_NOT_PROVEN/);
 assert.equal(f.calls.filter(x=>x.name==="DAY5_NONPAID_PREPARATION").length,1);assert(!f.calls.some(x=>x.name?.startsWith("PILOT_SUBMISSION_")));
});
test("existing stopped window is never chosen again as a new pilot",async()=>{
 const f=fixture({readiness:"EXISTING_OR_STOPPED_FIRST_WINDOW_NO_REPLAY"});
 await assert.rejects(()=>f.run("REPAIR_AUDIT_WAIT_FIRST_T24"),/PILOT_READINESS_EXISTING_OR_STOPPED/);
 assert(!f.calls.some(x=>x.name?.startsWith("PILOT_SUBMISSION_")));
});
test("terminal SOURCE with early zero PRE does not suppress later independent Stage14 evidence",async()=>{
 const terminalAfter=Date.parse("2026-11-29T16:02:00.000Z");
 const f=fixture({alter:(call,out,state)=>{if(call.name.startsWith("PILOT_ACTUAL_READBACK_")&&state.at>=terminalAfter)out.json.readback={...out.json.readback,status:"ACTUAL_CONDITIONAL_PRE_PACKET_B_OWNER_READBACK_CORROBORATED",conditional_packet_b_rows:1};}});
 const result=await f.run("REPAIR_AUDIT_WAIT_FIRST_T24");
 assert(f.calls.filter(x=>x.name?.startsWith("PILOT_ACTUAL_READBACK_")).length>5);
 assert.equal(f.calls.filter(x=>x.name?.startsWith("PILOT_SUBMISSION_")).length,1);
 assert.equal(result.sourceWindows[0].evidence.conditional_packet_b_rows,1);
 assert(result.sourceWindows[0].runs.every(x=>x.status==="completed"&&x.collectionCertified===false));
 assert.equal(result.sourceWindows[0].observedThroughUtc,"2026-11-29T20:05:00.000Z");
 assert.equal(result.sourceWindows[0].includesAllOriginalCutoffs,true);
});
for(const [label,edit] of [["rerun",r=>{r.run_attempt=2;}],["foreign owner",r=>{r.actor.login="other";}],["wrong code",r=>{r.head_sha=head;}],["wrong workflow",r=>{r.path=".github/workflows/other.yml";}],["future creation",r=>{r.created_at=iso(initial+1);}]] )
 test("SOURCE observation refuses "+label,()=>{const r=sourceRun(1001,initial);edit(r);assert.throws(()=>verifyCompletionSourceRun(r,1001,main,initial),/HOLD_P5B_COMPLETION_SOURCE_RUN/);});

test("all original windows finish T90 admission and original T6 cutoffs before publishing, then renew audit for POST",async()=>{
 const f=fixture({fullPositive:true}),out=await f.run("REPAIR_AUDIT_AND_DAY5_FIRST_WINDOWS");
 const names=f.calls.filter(x=>x.name).map(x=>x.name);
 assert.deepEqual(out.sourceWindows.map(x=>x.horizon),["T-24h","T-6h","T-90m"]);
 assert(names.indexOf("DAY5_CONDITIONAL_POST_PUBLICATION")>names.indexOf("PILOT_SUBMISSION_T90m"));
 assert(names.indexOf("DAY5_CONDITIONAL_POST_PUBLICATION")>names.indexOf("PILOT_T6_AFTER_ORIGINAL_CUTOFFS"));
 assert(names.indexOf("PILOT_ACTUAL_READBACK_T90m")<names.findIndex(x=>x.startsWith("DAY5_CONDITIONAL_POST_DISPATCH_")));
 const di=names.findIndex(x=>x.startsWith("DAY5_CONDITIONAL_POST_DISPATCH_"));
 assert(names[di-1].startsWith("FREE_ACCOUNT_POST_PRE_DISPATCH_"));assert(names[di-2].startsWith("REST_BUDGET_POST_PRE_DISPATCH_"));
 assert.equal(names.filter(x=>x.startsWith("DAY5_CONDITIONAL_POST_DISPATCH_")).length,1);
 assert.equal(names.filter(x=>x.startsWith("PILOT_SUBMISSION_")).length,3);
 assert.equal(names.filter(x=>x.startsWith("FREE_ACCOUNT_")).length,5);
 assert.equal(out.conditionalPost.actualDurableConditionalEvidenceVerified,true);assert.equal(out.conditionalPost.verifiedConditionalGroups,4);
 assert.equal(out.sourceWindows[1].includesAllOriginalCutoffs,false);
 assert.deepEqual(out.finalSourceReadbacks.map(x=>x.horizon),["T-24h","T-6h","T-90m"]);
 assert.equal(out.physicalGateOutCertified,false);assert.deepEqual(out.scientificFamiliesClosed,[]);
});
test("zero interim T6 does not permanently censor PRE that commits later in its original four-hour window",async()=>{
 const f=fixture({fullPositive:true,alter:(call,out,state)=>{
  if(call.name==="PILOT_ACTUAL_READBACK_T6h")out.json.readback={...out.json.readback,status:"ACTUAL_FIRST_WINDOW_SCIENTIFIC_EVIDENCE_STILL_OPEN",conditional_packet_b_rows:0};
  if(call.name==="PILOT_T6_AFTER_ORIGINAL_CUTOFFS")assert(state.at>=Date.parse("2026-11-30T14:00:00.000Z"));
  if(call.name==="DAY5_CONDITIONAL_POST_PUBLICATION")assert(state.at>=Date.parse("2026-11-30T16:45:00.000Z"));
 }});
 const out=await f.run("REPAIR_AUDIT_AND_DAY5_FIRST_WINDOWS");
 assert.equal(out.sourceWindows[1].evidence.conditional_packet_b_rows,0);
 assert.equal(f.saved.find(x=>x.name==="T6_FINAL_BEFORE_POST").value.conditional_packet_b_rows,4);
 assert.equal(out.conditionalPost.verifiedConditionalGroups,4);
});
test("new provider balance drift at POST admission blocks every paid POST dispatch",async()=>{
 const f=fixture({fullPositive:true,alter:(call,out)=>{if(call.name.startsWith("FREE_ACCOUNT_POST_PRE_DISPATCH_")){out.code=2;out.json.status="FREE_ACCOUNT_PREARM_HOLD";out.json.balancesStable=false;}}});
 await assert.rejects(()=>f.run("REPAIR_AUDIT_AND_DAY5_FIRST_WINDOWS"),/FAILED_NO_AUTOMATIC_RETRY/);
 assert(f.calls.some(x=>x.name==="PILOT_SUBMISSION_T90m"));assert(!f.calls.some(x=>x.name?.startsWith("DAY5_CONDITIONAL_POST_DISPATCH_")));
});

test("already settled POST is observed after source expiry without repeating publication or paid admission",async()=>{
 const f=fixture({alreadyMerged:true,prior:true,startAt:Date.parse("2026-11-30T20:00:00.000Z"),knownPost:true});
 const out=await f.run("REPAIR_AUDIT_AND_DAY5_FIRST_WINDOWS");
 assert(out.sourceWindows.every(x=>x.evidence.conditional_packet_b_rows===0));
 assert.equal(out.conditionalPost.verifiedConditionalGroups,4);
 assert.equal(out.conditionalPost.actualDurableConditionalEvidenceVerified,true);
 assert(f.calls.some(x=>x.name==="DAY5_CONDITIONAL_POST_PRIOR_READONLY"));
 assert(!f.calls.some(x=>x.name?.startsWith("DAY5_CONDITIONAL_POST_PUBLICATION")||x.name?.startsWith("DAY5_CONDITIONAL_POST_DISPATCH_")));
 assert.equal(f.calls.filter(x=>x.name?.startsWith("FREE_ACCOUNT_")).length,1);
 assert.deepEqual(out.scientificFamiliesClosed,[]);assert.equal(out.physicalGateOutCertified,false);
});

test("pending publication resumes never-intented scopes while already due POST is dispatched first, once per original scope",async()=>{
 const opened=Date.parse("2026-11-30T17:45:00.000Z"),settled=Date.parse("2026-11-30T18:00:00.000Z");
 const attempts=[0,0,0,0],paid=new Set();let published=0,publicationPasses=0;
 const view=at=>({schema:"v39.phase5b.conditional-post-pilot-owner.v1",status:"CONDITIONAL_POST_PILOT_ACKNOWLEDGED_OBSERVATION_PENDING",
  publicationCount:published,noEligibleGroupCount:0,sourceSkippedCount:0,pendingPublicationCount:attempts.filter((n,i)=>n&&i>=published).length,
  dueUnsubmittedCount:published-paid.size,newDispatchesNeeded:published>paid.size,nextEligibleAtUtc:published>paid.size?iso(opened):null,
  allTerminal:published===4&&paid.size===4&&at>=settled,acknowledgedChildren:paid.size,terminalChildren:at>=settled?paid.size:0,
  verifiedConditionalGroups:at>=settled?paid.size:0,actualDurableConditionalEvidenceVerified:at>=settled&&paid.size>0,workflowDispatches:0});
 const f=fixture({alreadyMerged:true,prior:true,fullPositive:true,startAt:opened,alter:(call,out,state)=>{
  if(call.name==="DAY5_CONDITIONAL_POST_PRIOR_READONLY")out.json=view(state.at);
  else if(call.name==="DAY5_CONDITIONAL_POST_PUBLICATION"){
   // Query1 is already verified; query2 has a known active ACK. Queries3/4
   // could not be attempted while the protected publication was active.
   publicationPasses++;attempts[0]++;attempts[1]++;published=1;out.json=view(state.at);
  }else if(call.name.startsWith("DAY5_CONDITIONAL_POST_PUBLICATION_PROGRESS_")){
   publicationPasses++;assert.equal(paid.size,published,"all currently due known groups take precedence over publication progress");
   assert.equal(attempts[published],1,"the pending known ACK is observed, not dispatched again");
   published++;if(published<4)attempts[published]++;out.json=view(state.at);
  }else if(call.name==="DAY5_CONDITIONAL_POST_INSPECT")out.json=view(state.at);
  else if(call.name.startsWith("DAY5_CONDITIONAL_POST_DISPATCH_")){
   assert(state.at>=opened&&state.at<Date.parse("2026-11-30T17:59:00.000Z"),"only the original window admits paid work");
   const names=f.calls.filter(x=>x.name).map(x=>x.name),i=names.length-1;
   assert.match(names[i-2],/^REST_BUDGET_POST_PRE_DISPATCH_/);assert.match(names[i-1],/^FREE_ACCOUNT_POST_PRE_DISPATCH_/);
   for(let q=0;q<published;q++)paid.add(q);out.json={...view(state.at),workflowDispatches:1};
  }
 }});
 const out=await f.run("REPAIR_AUDIT_AND_DAY5_FIRST_WINDOWS");
 assert.deepEqual(attempts,[1,1,1,1]);assert.equal(publicationPasses,4);assert.equal(paid.size,4);
 assert.equal(f.calls.filter(x=>x.name?.startsWith("DAY5_CONDITIONAL_POST_DISPATCH_")).length,4);
 assert(f.waits.every(ms=>ms<=60000));assert.equal(out.conditionalPost.allTerminal,true);assert.equal(out.conditionalPost.verifiedConditionalGroups,4);
 assert.deepEqual(out.scientificFamiliesClosed,[]);assert.equal(out.physicalGateOutCertified,false);
});

for(const [label,change] of [
 ["negative count",x=>{x.sourceSkippedCount=-1;}],
 ["fractional count",x=>{x.publicationCount=1.5;}],
 ["missing count",x=>{delete x.noEligibleGroupCount;}],
 ["more than four accounted scopes",x=>{x.publicationCount=4;x.noEligibleGroupCount=1;}],
 ["due scopes exceed actual publications",x=>{x.publicationCount=1;}]
])test("malformed inspected POST scope "+label+" stops before a paid dispatch",async()=>{
 const f=fixture({fullPositive:true,alter:(call,out)=>{
  if(call.name==="DAY5_CONDITIONAL_POST_INSPECT"){
   out.json.dueUnsubmittedCount=4;out.json.newDispatchesNeeded=true;change(out.json);
  }
 }});
 await assert.rejects(()=>f.run("REPAIR_AUDIT_AND_DAY5_FIRST_WINDOWS"),/HOLD_P5B_COMPLETION_POST_/);
 assert(!f.calls.some(x=>x.name?.startsWith("DAY5_CONDITIONAL_POST_DISPATCH_")),"an invalid inspected denominator is not replaced by a later dispatch response");
});

for(const [label,change] of [
 ["unaccounted terminal scopes",x=>{x.publicationCount=3;}],
 ["terminal but still due",x=>{x.dueUnsubmittedCount=1;x.newDispatchesNeeded=true;}]
])test("prior POST terminal result with "+label+" cannot bypass scope verification",async()=>{
 const f=fixture({alreadyMerged:true,prior:true,startAt:Date.parse("2026-11-30T20:00:00.000Z"),knownPost:true,alter:(call,out)=>{
  if(call.name==="DAY5_CONDITIONAL_POST_PRIOR_READONLY")change(out.json);
 }});
 await assert.rejects(()=>f.run("REPAIR_AUDIT_AND_DAY5_FIRST_WINDOWS"),/HOLD_P5B_COMPLETION_POST_/);
 assert(!f.calls.some(x=>x.name?.startsWith("DAY5_CONDITIONAL_POST_DISPATCH_")||x.name?.startsWith("DAY5_CONDITIONAL_POST_PUBLICATION")));
});

test("invalid dispatch readback stops after the one admitted operation and is not retried",async()=>{
 const f=fixture({fullPositive:true,alter:(call,out)=>{
  if(call.name.startsWith("DAY5_CONDITIONAL_POST_DISPATCH_"))out.json.sourceSkippedCount=1;
 }});
 await assert.rejects(()=>f.run("REPAIR_AUDIT_AND_DAY5_FIRST_WINDOWS"),/HOLD_P5B_COMPLETION_POST_/);
 assert.equal(f.calls.filter(x=>x.name?.startsWith("DAY5_CONDITIONAL_POST_DISPATCH_")).length,1);
});

test("already deployed validation uses the original journals, fresh successor commissioning, and no release or migration",async()=>{
 const f=fixture({deployedValidation:true,fullPositive:true}),out=await f.run(COMPLETION_VALIDATION_MODE);
 const names=f.calls.filter(x=>x.name).map(x=>x.name);
 assert(!names.some(x=>["RELAY_32","TARGET_986","V0116","CONDITIONAL_POST_COMMISSION"].includes(x)));
 assert.deepEqual(names.slice(0,3),["TARGET_986_READONLY","CONDITIONAL_POST_FRESH_COMMISSION","PRE_ACTORS"]);
 const commissioning=f.calls.find(x=>x.name==="CONDITIONAL_POST_FRESH_COMMISSION");
 assert.equal(commissioning.scope,"GH_ONLY");
 assert.deepEqual(commissioning.args,["--fresh-after-paused-audit",COMPLETION_DEPLOYED_MAIN,"/tmp/p5b-private-fixture/commission","/tmp/actual-private-pause/PAUSED_PRODUCTION_AUDIT.json"]);
 assert.equal(out.reviewedHeadSha,head);assert.equal(out.reviewedReleaseHeadSha,COMPLETION_DEPLOYED_HEAD);
 assert.equal(out.actualMainSha,COMPLETION_DEPLOYED_MAIN);assert.equal(out.migrationInstallationInvoked,false);
 assert.equal(out.maximumPilotApiUnits,32);assert.equal(out.maximumPaidSourceGets,12);assert.equal(out.maximumPaidPostGets,4);
 assert.equal(names.filter(x=>x.startsWith("PILOT_SUBMISSION_")).length,3);
 assert.equal(names.at(-2),"DAY5_CONDITIONAL_POST_OWNER_READBACK");assert.equal(names.at(-1),"TARGET_986_FINAL_PAUSE_READONLY");
 assert.equal(f.calls.find(x=>x.name==="DAY5_CONDITIONAL_POST_OWNER_READBACK").scope,"DB_AND_GH");
 assert.equal(out.boundedConditionalRecoveryDemonstrated,true);
 assert.equal(out.phase6PaidGo,false);assert.equal(out.automaticResume,false);assert.equal(out.physicalGateOutCertified,false);assert.deepEqual(out.scientificFamiliesClosed,[]);
});

for(const [label,alterApi] of [
 ["target main drift",path=>path.endsWith("ReplitTranvr/git/ref/heads/main")?{object:{sha:head}}:undefined],
 ["unmerged target",path=>path.endsWith("/pulls/986")?target(false):undefined],
 ["relay merge drift",path=>path.endsWith("/pulls/32")?{...relay(true),merge_commit_sha:head}:undefined]
])test("deployed validation rejects "+label+" before any helper",async()=>{
 const f=fixture({deployedValidation:true,alterApi});await assert.rejects(()=>f.run(COMPLETION_VALIDATION_MODE),/DEPLOYED_RELEASE_DRIFT/);
 assert(!f.calls.some(x=>x.name));
});

test("deployed validation has no mutation fallback when existing pause verification fails",async()=>{
 const f=fixture({deployedValidation:true,alter:(call,out)=>{if(call.name==="TARGET_986_READONLY"){out.code=2;out.json=undefined;}}});
 await assert.rejects(()=>f.run(COMPLETION_VALIDATION_MODE),/DEPLOYED_READONLY_REQUIRED_NO_RELEASE_REPLAY/);
 assert.deepEqual(f.calls.filter(x=>x.name).map(x=>x.name),["TARGET_986_READONLY"]);
});

test("new readiness failure preserves old commission and blocks every paid admission",async()=>{
 const f=fixture({deployedValidation:true,alter:(call,out)=>{if(call.name==="CONDITIONAL_POST_FRESH_COMMISSION")out.code=2;}});
 await assert.rejects(()=>f.run(COMPLETION_VALIDATION_MODE),/FRESH_COMMISSION_FAILED_NO_AUTOMATIC_RETRY/);
 assert.deepEqual(f.calls.filter(x=>x.name).map(x=>x.name),["TARGET_986_READONLY","CONDITIONAL_POST_FRESH_COMMISSION"]);
});

const nonpaidCases=[
 {name:"CONDITIONAL_POST_FRESH_COMMISSION",status:"WORKFLOW_PENDING_NO_REPLAY",schema:"v39.phase5b.conditional-post-commission-owner.v1",workflow:"phase5b-conditional-post-commission.yml"},
 {name:"DAY5_NONPAID_PREPARATION",status:"PREPARATION_PENDING_NO_REPLAY",schema:"v39.phase5b.day5-nonpaid-prepare-owner.v1",workflow:"phase6-nonpaid-source-day-prepare-publish.yml"},
 {name:"PRE_ACTORS",status:"PRE_ACTOR_DIAGNOSTIC_PENDING_NO_REPLAY",schema:"v39.phase5b.pre-actor-diagnostic-readback.v1",workflow:"phase5-one-signed-day-source-child-dispatch.yml",actorOnly:true}
];
const actorPendingScope=()=>({queryDigest:preActorDiagnosticDigest(COMPLETION_DEPLOYED_MAIN),runDayIndex:5,providerCalls:0,databaseWrites:0,variableWrites:0,secretChanges:0,actualSourcePrePostEvidence:false,phase6PaidGo:false});
function pendingNonpaidFixture(operation,{startAt=initial,pendingChange,runChange,resumedChange,neverCompletes=false,deployedValidation=true}={}){
 const id=9001;let helperCalls=0,observations=0,prepared=false;
 const f=fixture({deployedValidation,startAt,alterApi:(path,state)=>{
  if(path!=="repos/"+COMPLETION_REPO+"/actions/runs/"+id)return undefined;
  observations++;const done=!neverCompletes&&observations>=3;
  const run={...sourceRun(id,state.at,done?"completed":"in_progress"),head_sha:COMPLETION_DEPLOYED_MAIN,path:".github/workflows/"+operation.workflow,created_at:iso(startAt)};
  if(operation.actorOnly)run.display_title="P5 SOURCE "+preActorDiagnosticDigest(COMPLETION_DEPLOYED_MAIN);
  if(runChange)runChange(run,observations);return run;
 },alter:(call,out,state)=>{
  if(operation.name==="DAY5_NONPAID_PREPARATION"&&call.name==="PILOT_INSPECT_T24h"&&!prepared){
   out.json.readiness={...out.json.readiness,status:"WAIT_ORIGINAL_DAY_PREPARATION",preparedCount:0};
  }
  if(call.name===operation.name){
   helperCalls++;
   if(helperCalls===1){
    state.at+=operation.actorOnly?600000:720000;
    out.code=2;out.json={schema:operation.schema,status:operation.status,reviewedMainSha:COMPLETION_DEPLOYED_MAIN,runId:id,workflowDispatches:1};
    if(operation.actorOnly)Object.assign(out.json,actorPendingScope());
    if(pendingChange)pendingChange(out.json);
   }else{
    prepared=true;out.json.runId=id;
    if(resumedChange)resumedChange(out);
   }
  }
  if(operation.name==="DAY5_NONPAID_PREPARATION"&&call.name==="DAY5_PREPARATION_DB_READBACK")out.json.readiness={drawCount:4,preparedCount:288};
 }});
 return {...f,id,get helperCalls(){return helperCalls;},get observations(){return observations;}};
}
for(const operation of nonpaidCases)test(operation.name+" continues known pending ACK with read-only GETs and one original-journal verification",async()=>{
 const f=pendingNonpaidFixture(operation),out=await f.run(COMPLETION_VALIDATION_MODE),calls=f.calls.filter(x=>x.name===operation.name);
 assert.equal(calls.length,2);assert.equal(calls[0].expectedKnownRunId,undefined);assert.equal(calls[1].expectedKnownRunId,f.id);
 assert.equal(calls[1].file,calls[0].file);assert.equal(calls[1].scope,"GH_ONLY");assert.deepEqual(calls[1].args,calls[0].args);
 const start=f.calls.indexOf(calls[0]),end=f.calls.indexOf(calls[1]),between=f.calls.slice(start+1,end);
 assert.equal(between.length,3);assert(between.every(x=>x.api==="repos/"+COMPLETION_REPO+"/actions/runs/"+f.id));
 const proofs=f.saved.filter(x=>x.name===operation.name+"_KNOWN_RUN_OBSERVATION");
 assert.equal(proofs.length,3);assert(proofs.every(x=>x.value.readOnly&&x.value.workflowDispatches===0&&x.value.runId===f.id));
 assert.equal(proofs.at(-1).value.status,"completed");assert.equal(out.phase6PaidGo,false);assert.deepEqual(out.scientificFamiliesClosed,[]);
});
for(const operation of nonpaidCases)for(const [label,change] of [
 ["zero run ID",x=>{x.runId=0;}],["missing run ID",x=>{delete x.runId;}],["wrong main",x=>{x.reviewedMainSha=head;}],
 ["wrong receipt schema",x=>{x.schema="foreign";}],["multiple dispatches",x=>{x.workflowDispatches=2;}]
])test(operation.name+" rejects "+label+" without polling or helper re-entry",async()=>{
 const f=pendingNonpaidFixture(operation,{pendingChange:change});await assert.rejects(()=>f.run(COMPLETION_VALIDATION_MODE),/KNOWN_NONPAID_ACK_REQUIRED/);
 assert.equal(f.helperCalls,1);assert.equal(f.observations,0);assert(!f.calls.some(x=>x.name?.startsWith("PILOT_SUBMISSION_")));
});
for(const operation of nonpaidCases)for(const status of ["WORKFLOW_ACK_UNKNOWN_NO_REPLAY","WORKFLOW_FAILED_NO_REPLAY","OTHER_PROTECTED_WORKFLOW_ACTIVE_NO_DISPATCH"])
 test(operation.name+" never converts "+status+" into polling or retry",async()=>{
  const f=pendingNonpaidFixture(operation,{pendingChange:x=>{x.status=status;}});
  await assert.rejects(()=>f.run(COMPLETION_VALIDATION_MODE),/FAILED_NO_AUTOMATIC_RETRY/);
  assert.equal(f.helperCalls,1);assert.equal(f.observations,0);
 });
for(const [label,change] of [
 ["another run",r=>{r.id++;}],["another main",r=>{r.head_sha=head;}],["another branch",r=>{r.head_branch="other";}],
 ["another workflow",r=>{r.path=".github/workflows/phase5-one-signed-day-source-child-dispatch.yml";}],
 ["another event",r=>{r.event="schedule";}],["another actor",r=>{r.actor={login:"foreign"};}],
 ["another triggering actor",r=>{r.triggering_actor={login:"foreign"};}],["rerun",r=>{r.run_attempt=2;}],
 ["unrecognized state",r=>{r.status="unknown";}],["future creation clock",r=>{r.created_at="2026-12-01T00:00:00Z";}],
 ["changed creation clock",(r,n)=>{if(n>1)r.created_at=iso(initial+1000);}]
])test("known nonpaid observation rejects "+label+" before helper reconciliation",async()=>{
 const f=pendingNonpaidFixture(nonpaidCases[0],{runChange:change});await assert.rejects(()=>f.run(COMPLETION_VALIDATION_MODE),/KNOWN_NONPAID_RUN_IDENTITY/);
 assert.equal(f.helperCalls,1);assert(!f.calls.some(x=>x.name==="PRE_ACTORS"));
});
for(const operation of nonpaidCases)for(const conclusion of ["failure","cancelled","timed_out"])
 test(operation.name+" terminal "+conclusion+" is never replayed",async()=>{
  const f=pendingNonpaidFixture(operation,{runChange:r=>{r.status="completed";r.conclusion=conclusion;}});
  await assert.rejects(()=>f.run(COMPLETION_VALIDATION_MODE),/KNOWN_NONPAID_EXECUTION_FAILED_NO_REPLAY/);
  assert.equal(f.helperCalls,1);assert.equal(f.observations,1);
 });
for(const operation of nonpaidCases)test(operation.name+" still-pending execution stops at original Nov29 15:30Z without re-entry",async()=>{
 const f=pendingNonpaidFixture(operation,{startAt:Date.parse("2026-11-29T15:28:00.000Z")-(operation.actorOnly?600000:720000),neverCompletes:true});
 await assert.rejects(()=>f.run(COMPLETION_VALIDATION_MODE),/KNOWN_NONPAID_ORIGINAL_PREARM_EXPIRED_NO_REPLAY/);
 assert.equal(f.helperCalls,1);assert.equal(f.observations,2);
 assert(f.saved.filter(x=>x.name===operation.name+"_KNOWN_RUN_OBSERVATION").every(x=>Date.parse(x.value.observedAtUtc)<Date.parse("2026-11-29T15:30:00.000Z")));
 assert(!f.calls.some(x=>x.name?.startsWith("PILOT_SUBMISSION_")));
});
for(const operation of nonpaidCases)test(operation.name+" refuses changed reconciled run identity and never re-enters twice",async()=>{
 const f=pendingNonpaidFixture(operation,{resumedChange:out=>{out.json.runId=9002;}});
 await assert.rejects(()=>f.run(COMPLETION_VALIDATION_MODE),/KNOWN_NONPAID_RECONCILIATION_RUN_CHANGED_NO_REPLAY/);
 assert.equal(f.helperCalls,2);
});
test("legacy repair mode retains its original pending-HOLD behavior",async()=>{
 const f=pendingNonpaidFixture(nonpaidCases[1],{deployedValidation:false});
 await assert.rejects(()=>f.run("REPAIR_AUDIT_AND_DAY5_FIRST_WINDOWS"),/STEP_DAY5_NONPAID_PREPARATION_FAILED_NO_AUTOMATIC_RETRY/);
 assert.equal(f.helperCalls,1);assert.equal(f.observations,0);
});

function journalFixture(operation,run){
 const directory=mkdtempSync(join(tmpdir(),"p5b-known-ack-")),commission=operation.name==="CONDITIONAL_POST_FRESH_COMMISSION",actor=operation.actorOnly;
 const child=join(directory,actor?"actors":commission?"commission-fresh-46193071338":"day5-prepare");mkdirSync(child,{mode:0o700});
 const key=commission?"conditional-post-commission":"phase5b-day5-nonpaid-prepare",
  intentPath=actor?join(child,"phase5b-pre-actor-intent-"+COMPLETION_DEPLOYED_MAIN+"-"+preActorDiagnosticDigest(COMPLETION_DEPLOYED_MAIN)+".json"):join(child,key+"-intent.json"),
  ackPath=actor?join(directory,"PRE_ACTORS.json"):join(child,key+"-ack.json");
 const intent=actor?{schema:"v39.phase5b.pre-actor-dispatch-intent.v1",reviewedMainSha:COMPLETION_DEPLOYED_MAIN,queryDigest:preActorDiagnosticDigest(COMPLETION_DEPLOYED_MAIN),runDayIndex:5,confirm:"ONLY_PRE_INDEPENDENT_ACTOR_PREFLIGHT_NO_PROVIDER",createdAtUtc:iso(initial),dispatchAttempted:true,automaticRetry:false}:
  commission?{schema:"v39.phase5b.conditional-owner-intent.v1",headSha:COMPLETION_DEPLOYED_MAIN,scopeSha256:"c".repeat(64),createdAtUtc:iso(initial),dispatchAttempted:true,automaticRetry:false}:
  {schema:"v39.phase5b.day5-nonpaid-prepare-intent.v1",reviewedMainSha:COMPLETION_DEPLOYED_MAIN,runDayIndex:5,confirm:"ONE_APPROVED_PROSPECTIVE_SOURCE_DAY_NONPAID_PREPARE_PUBLISH",createdAtUtc:iso(initial),dispatchAttempted:true,automaticRetry:false};
 const ack=actor?{schema:operation.schema,status:operation.status,reviewedMainSha:COMPLETION_DEPLOYED_MAIN,runId:9001,workflowDispatches:1,...actorPendingScope()}:
  commission?{schema:"v39.phase5b.conditional-owner-ack.v1",headSha:COMPLETION_DEPLOYED_MAIN,scopeSha256:intent.scopeSha256,runId:9001}:
  {schema:"v39.phase5b.day5-nonpaid-prepare-ack.v1",reviewedMainSha:COMPLETION_DEPLOYED_MAIN,runId:9001,intentCreatedAtUtc:intent.createdAtUtc};
 const write=()=>{writeFileSync(intentPath,JSON.stringify(intent),{mode:0o600});writeFileSync(ackPath,JSON.stringify(ack),{mode:0o600});};
 write();try{return run({directory,child,intentPath,ackPath,intent,ack,write,verify:()=>verifyCompletionKnownNonpaidJournal(operation.name,directory,COMPLETION_DEPLOYED_MAIN,9001)});}finally{rmSync(directory,{recursive:true,force:true});}
}
for(const operation of nonpaidCases)test(operation.name+" preserved exact intent and ACK are verified read-only",()=>journalFixture(operation,x=>{
 const before=[readFileSync(x.intentPath,"utf8"),readFileSync(x.ackPath,"utf8")];assert.deepEqual(x.verify(),{runId:9001,readOnly:true,workflowDispatches:0});
 assert.deepEqual([readFileSync(x.intentPath,"utf8"),readFileSync(x.ackPath,"utf8")],before);
}));
for(const operation of nonpaidCases)for(const [label,alter] of [
 ["missing intent",x=>unlinkSync(x.intentPath)],["missing ACK",x=>unlinkSync(x.ackPath)],
 ["deleted journal pair",x=>{unlinkSync(x.intentPath);unlinkSync(x.ackPath);}],["changed run ID",x=>{x.ack.runId=9002;x.write();}],
 ["wrong head",x=>{x.ack["headSha" in x.ack?"headSha":"reviewedMainSha"]=head;x.write();}],
 ["changed scope relation",x=>{if("scopeSha256" in x.ack)x.ack.scopeSha256="d".repeat(64);else if("queryDigest" in x.ack)x.ack.queryDigest="d".repeat(64);else x.ack.intentCreatedAtUtc=iso(initial+1000);x.write();}],
 ["retry enabled",x=>{x.intent.automaticRetry=true;x.write();}],
 ["symbolic ACK",x=>{unlinkSync(x.ackPath);symlinkSync(x.intentPath,x.ackPath);}]
])test(operation.name+" local re-entry refuses "+label+" without recreating dispatch custody",()=>journalFixture(operation,x=>{
 alter(x);assert.throws(x.verify,/HOLD_P5B_COMPLETION_KNOWN_NONPAID_/);
}));

for(const [label,change] of [
 ["a paid query digest",x=>{x.queryDigest="d".repeat(64);}],["another study day",x=>{x.runDayIndex=6;}],
 ["provider activity",x=>{x.providerCalls=1;}],["database writes",x=>{x.databaseWrites=1;}],
 ["source evidence claim",x=>{x.actualSourcePrePostEvidence=true;}],["paid GO",x=>{x.phase6PaidGo=true;}]
])test("actor pending continuation rejects "+label+" before any run observation",async()=>{
 const f=pendingNonpaidFixture(nonpaidCases[2],{pendingChange:change});
 await assert.rejects(()=>f.run(COMPLETION_VALIDATION_MODE),/KNOWN_NONPAID_ACTOR_ONLY_SCOPE/);
 assert.equal(f.helperCalls,1);assert.equal(f.observations,0);
});
for(const title of [undefined,"","P5 SOURCE "+"d".repeat(64),"Phase5 one signed per-day SOURCE child (PAID only after independent GO)"])
 test("actor observation requires exact actor-only title, rejecting "+String(title),async()=>{
  const f=pendingNonpaidFixture(nonpaidCases[2],{runChange:r=>{r.display_title=title;}});
  await assert.rejects(()=>f.run(COMPLETION_VALIDATION_MODE),/KNOWN_NONPAID_ACTOR_ONLY_RUN_TITLE/);
  assert.equal(f.helperCalls,1);assert.equal(f.observations,1);
 });
for(const status of ["PRE_ACTOR_DIAGNOSTIC_ACK_UNKNOWN_NO_REPLAY","PRE_ACTOR_DIAGNOSTIC_FAILED_NO_REPLAY","PRE_ACTOR_DIAGNOSTIC_HOLD_NO_REPLAY"])
 test("actor-only "+status+" never enters the pending observer",async()=>{
  const f=pendingNonpaidFixture(nonpaidCases[2],{pendingChange:x=>{x.status=status;}});
  await assert.rejects(()=>f.run(COMPLETION_VALIDATION_MODE),/STEP_PRE_ACTORS_FAILED_NO_AUTOMATIC_RETRY/);
  assert.equal(f.helperCalls,1);assert.equal(f.observations,0);
 });
test("actor same-ID reconciliation preserves accepted dated stale-success behavior",async()=>{
 const f=pendingNonpaidFixture(nonpaidCases[2],{resumedChange:out=>{out.code=2;out.json.status="PRE_ACTOR_DIAGNOSTIC_STALE_EXISTING_SUCCESS_NO_REPLAY";}});
 const out=await f.run(COMPLETION_VALIDATION_MODE);assert.equal(f.helperCalls,2);
 assert.equal(out.actorReadbackStatus,"PRE_ACTOR_DIAGNOSTIC_STALE_EXISTING_SUCCESS_NO_REPLAY");assert.equal(out.phase6PaidGo,false);
});
test("paid SOURCE pending output cannot enter the actor-only continuation",async()=>{
 const f=fixture({deployedValidation:true,alter:(call,out)=>{if(call.name==="PILOT_SUBMISSION_T24h"){
  out.code=2;out.json={schema:nonpaidCases[2].schema,status:nonpaidCases[2].status,reviewedMainSha:COMPLETION_DEPLOYED_MAIN,runId:9001,workflowDispatches:1,...actorPendingScope()};
 }}});
 await assert.rejects(()=>f.run(COMPLETION_VALIDATION_MODE),/STEP_PILOT_SUBMISSION_T24h_FAILED_NO_AUTOMATIC_RETRY/);
 assert(!f.calls.some(x=>x.api==="repos/"+COMPLETION_REPO+"/actions/runs/9001"));
 assert.equal(f.calls.filter(x=>x.name==="PRE_ACTORS").length,1);
});
for(const [label,change] of [
 ["paid confirmation",x=>{x.intent.confirm="ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET";}],
 ["paid intent digest",x=>{x.intent.queryDigest="d".repeat(64);}],
 ["saved receipt no longer pending",x=>{x.ack.status="PRE_ACTOR_DIAGNOSTIC_ACK_UNKNOWN_NO_REPLAY";}],
 ["saved receipt paid evidence",x=>{x.ack.actualSourcePrePostEvidence=true;}]
])test("actor local custody refuses "+label+" before re-entry",()=>journalFixture(nonpaidCases[2],x=>{
 change(x);x.write();assert.throws(x.verify,/KNOWN_NONPAID_ACTOR_CUSTODY_NO_REPLAY/);
}));

test("zero actual POST owner evidence cannot demonstrate conditional scientific recovery despite green jobs",async()=>{
 const f=fixture({deployedValidation:true,fullPositive:true,alter:(call,out)=>{if(call.name==="DAY5_CONDITIONAL_POST_OWNER_READBACK"||call.name.startsWith("DAY5_CONDITIONAL_POST_OWNER_PROGRESS_"))out.json.actualDurableConditionalEvidenceVerified=false;}});
 const out=await f.run(COMPLETION_VALIDATION_MODE);assert.equal(out.conditionalPost.actualDurableConditionalEvidenceVerified,true);
 assert.equal(out.boundedConditionalRecoveryDemonstrated,false);assert.deepEqual(out.scientificFamiliesClosed,[]);
});

test("lawful final T24 link expiry preserves earlier dated positive owner evidence without inventing a live link",async()=>{
 const f=fixture({deployedValidation:true,fullPositive:true,alter:(call,out)=>{
  if(call.name==="PILOT_FINAL_READBACK_T24h")out.json.readback={...out.json.readback,status:"ACTUAL_FIRST_WINDOW_SCIENTIFIC_EVIDENCE_STILL_OPEN",conditional_packet_b_rows:0};
 }}),out=await f.run(COMPLETION_VALIDATION_MODE);
 assert.equal(out.sourceWindows[0].evidence.conditional_packet_b_rows,4);assert.equal(out.finalSourceReadbacks[0].evidence.conditional_packet_b_rows,0);
 assert.equal(out.boundedConditionalRecoveryDemonstrated,true);assert.equal(out.historicalReadbacksPreservedInAppendOnlyAuditHistory,true);
});

test("owner POST settlement is captured at newly verified execution before temporary routing expires",async()=>{
 let firstReadAt;
 const f=fixture({deployedValidation:true,fullPositive:true,alter:(call,out,state)=>{
  if(call.name==="DAY5_CONDITIONAL_POST_OWNER_PROGRESS_4")firstReadAt=state.at;
  if(call.name==="DAY5_CONDITIONAL_POST_OWNER_READBACK"){
   assert.equal(firstReadAt,Date.parse("2026-11-30T18:00:00.000Z"));
   assert(state.at>=Date.parse("2026-11-30T18:35:00.000Z"));
   out.json.actualDurableConditionalEvidenceVerified=false;
  }
 }}),out=await f.run(COMPLETION_VALIDATION_MODE);
 assert.equal(out.conditionalPostOwnerReadbacks.length,2);
 assert.equal(out.conditionalPostOwnerReadbacks[0].reason,"PROMPT_NEW_VERIFIED_EXECUTION_READBACK");
 assert.equal(out.conditionalPostOwnerReadback.actualDurableConditionalEvidenceVerified,false);
 assert.equal(out.boundedConditionalRecoveryDemonstrated,true);
 assert(f.saved.some(x=>x.name==="DAY5_CONDITIONAL_POST_OWNER_PROGRESS_4"));
 assert.deepEqual(out.scientificFamiliesClosed,[]);
});

// T163: GitHub publication/artifact inspection is nonpaid but can consume the
// remaining W+120s private link lifetime. The clock moves while that actual
// helper boundary is running; a later current readback must report expiry.
function postCustodyPriorityFixture({initialEvidence=false,invalidOwnerReadback=false}={}){
 const firstWatermark=Date.parse("2026-11-30T18:00:00.000Z"),start=firstWatermark+40000,expiry=firstWatermark+120000;
 const secondWatermark=firstWatermark+10*60000;
 let paid=false,publishedRemainder=false,firstReadAt;
 const view=at=>{
  const verified=initialEvidence?1:paid&&at>=secondWatermark?2:1;
  const due=!initialEvidence&&!paid?1:0;
  return {schema:"v39.phase5b.conditional-post-pilot-owner.v1",status:"CONDITIONAL_POST_PILOT_ACKNOWLEDGED_OBSERVATION_PENDING",
   publicationCount:initialEvidence?1:2,noEligibleGroupCount:publishedRemainder?(initialEvidence?3:2):(initialEvidence?0:1),sourceSkippedCount:0,
   pendingPublicationCount:publishedRemainder?0:1,dueUnsubmittedCount:due,newDispatchesNeeded:due>0,
   allTerminal:publishedRemainder&&(initialEvidence||paid&&at>=secondWatermark),nextEligibleAtUtc:null,
   acknowledgedChildren:initialEvidence?1:paid?2:1,terminalChildren:verified,verifiedConditionalGroups:verified,
   actualDurableConditionalEvidenceVerified:true,workflowDispatches:0};
 };
 const f=fixture({deployedValidation:true,prior:true,fullPositive:true,startAt:start,alter:(call,out,state)=>{
  if(call.name==="DAY5_CONDITIONAL_POST_PRIOR_READONLY"){
   out.json=view(state.at);
   // In the loop case the first artifact becomes visible at the next
   // inspection, after the initial nonpaid publication pass has yielded.
   if(!initialEvidence)Object.assign(out.json,{verifiedConditionalGroups:0,terminalChildren:0,actualDurableConditionalEvidenceVerified:false,dueUnsubmittedCount:0,newDispatchesNeeded:false});
  }else if(call.name==="DAY5_CONDITIONAL_POST_PUBLICATION"){
   if(initialEvidence){state.at+=100000;publishedRemainder=true;}
   out.json={...view(state.at),verifiedConditionalGroups:0,terminalChildren:0,actualDurableConditionalEvidenceVerified:false,dueUnsubmittedCount:0,newDispatchesNeeded:false,allTerminal:false};
  }else if(call.name==="DAY5_CONDITIONAL_POST_INSPECT")out.json=view(state.at);
  else if(call.name.startsWith("DAY5_CONDITIONAL_POST_DISPATCH_")){
   assert(!paid,"an original paid child must be admitted once");paid=true;out.json={...view(state.at),workflowDispatches:1};
  }else if(call.name.startsWith("DAY5_CONDITIONAL_POST_PUBLICATION_PROGRESS_")){
   assert(paid,"already due paid admission retains priority");state.at+=100000;publishedRemainder=true;
   out.json={...view(state.at),verifiedConditionalGroups:0,terminalChildren:0,actualDurableConditionalEvidenceVerified:false,dueUnsubmittedCount:0,newDispatchesNeeded:false,allTerminal:false};
  }else if(call.name.startsWith("DAY5_CONDITIONAL_POST_OWNER_PROGRESS_")||call.name==="DAY5_CONDITIONAL_POST_OWNER_READBACK"){
   if(firstReadAt===undefined)firstReadAt=state.at;
   out.json.actualDurableConditionalEvidenceVerified=state.at<expiry;
   out.json.verifiedConditionalGroups=state.at<expiry?1:0;
   if(invalidOwnerReadback)out.json.independentOwnerReadback=false;
  }
 }});
 return {...f,start,expiry,get firstReadAt(){return firstReadAt;}};
}
for(const initialEvidence of [true,false])test("T163 captures "+(initialEvidence?"already known":"newly observed")+" POST settlement before optional publication consumes its original custody",async()=>{
 const f=postCustodyPriorityFixture({initialEvidence}),out=await f.run(COMPLETION_VALIDATION_MODE);
 assert.equal(f.firstReadAt,f.start,"the exact owner readback must precede the slow nonpaid publication boundary");
 const names=f.calls.filter(x=>x.name).map(x=>x.name),proof=names.indexOf("DAY5_CONDITIONAL_POST_OWNER_PROGRESS_1");
 const publication=names.findIndex(x=>initialEvidence?x==="DAY5_CONDITIONAL_POST_PUBLICATION":x.startsWith("DAY5_CONDITIONAL_POST_PUBLICATION_PROGRESS_"));
 assert(proof>=0&&publication>proof);
 assert.equal(names.filter(x=>x.startsWith("DAY5_CONDITIONAL_POST_DISPATCH_")).length,initialEvidence?0:1);
 if(!initialEvidence){
  const dispatch=names.findIndex(x=>x.startsWith("DAY5_CONDITIONAL_POST_DISPATCH_"));
  assert(dispatch<proof);assert.match(names[dispatch-2],/^REST_BUDGET_POST_PRE_DISPATCH_/);assert.match(names[dispatch-1],/^FREE_ACCOUNT_POST_PRE_DISPATCH_/);
 }
 assert.equal(out.conditionalPostOwnerReadbacks[0].readback.actualDurableConditionalEvidenceVerified,true);
 assert.equal(out.conditionalPostOwnerReadback.actualDurableConditionalEvidenceVerified,false,"final lawful expiry stays explicit");
 assert.equal(out.boundedConditionalRecoveryDemonstrated,true);
 assert.equal(out.phase6PaidGo,false);assert.equal(out.physicalGateOutCertified,false);assert.deepEqual(out.scientificFamiliesClosed,[]);
});
test("T163 an unverified prompt owner readback holds before optional publication and never repeats the admitted paid child",async()=>{
 const f=postCustodyPriorityFixture({invalidOwnerReadback:true});
 await assert.rejects(()=>f.run(COMPLETION_VALIDATION_MODE),/ACTUAL_POST_OWNER_READBACK/);
 assert.equal(f.calls.filter(x=>x.name?.startsWith("DAY5_CONDITIONAL_POST_DISPATCH_")).length,1);
 assert(!f.calls.some(x=>x.name?.startsWith("DAY5_CONDITIONAL_POST_PUBLICATION_PROGRESS_")));
 assert(!f.saved.some(x=>x.name==="COMPLETION"));
});

test("partial restart admits currently due POST children before an earlier verified group's owner readback",async()=>{
 let dispatched=false;
 const f=fixture({deployedValidation:true,prior:true,fullPositive:true,startAt:Date.parse("2026-11-30T17:45:00.000Z"),alter:(call,out)=>{
  if(["DAY5_CONDITIONAL_POST_PRIOR_READONLY","DAY5_CONDITIONAL_POST_PUBLICATION","DAY5_CONDITIONAL_POST_INSPECT"].includes(call.name)&&!dispatched){
   Object.assign(out.json,{publicationCount:4,noEligibleGroupCount:0,sourceSkippedCount:0,pendingPublicationCount:0,
    dueUnsubmittedCount:3,newDispatchesNeeded:true,allTerminal:false,verifiedConditionalGroups:1,acknowledgedChildren:1,terminalChildren:1});
  }
  if(call.name.startsWith("DAY5_CONDITIONAL_POST_DISPATCH_"))dispatched=true;
  if(call.name.startsWith("DAY5_CONDITIONAL_POST_OWNER_PROGRESS_"))assert(dispatched,"bounded paid children already due must take priority");
 }});
 await f.run(COMPLETION_VALIDATION_MODE);
 const names=f.calls.filter(x=>x.name).map(x=>x.name);
 assert(!names.includes("DAY5_CONDITIONAL_POST_PUBLICATION"),"known due admissions bypass the initial optional publication pass");
 assert(names.findIndex(x=>x.startsWith("DAY5_CONDITIONAL_POST_DISPATCH_"))<names.findIndex(x=>x.startsWith("DAY5_CONDITIONAL_POST_OWNER_PROGRESS_")));
});

for(const [label,alter] of [
 ["unverified final owner evidence",(call,out)=>{if(call.name==="DAY5_CONDITIONAL_POST_OWNER_READBACK")out.json.independentOwnerReadback=false;}],
 ["final broad paid enable",(call,out)=>{if(call.name==="TARGET_986_FINAL_PAUSE_READONLY")out.json.phase6PaidGo=true;}]
])test("deployed validation rejects "+label+" without declaring completion",async()=>{
 const f=fixture({deployedValidation:true,fullPositive:true,alter});await assert.rejects(()=>f.run(COMPLETION_VALIDATION_MODE),/HOLD_P5B_COMPLETION/);
 assert(!f.saved.some(x=>x.name==="COMPLETION"));
});

 test("Day8 original sequence uses active policy readback, three horizons and final pause",async()=>{
 const f=fixture({day8:true,fullPositive:true}),result=await f.run(COMPLETION_DAY8_MODE);
 const calls=f.calls.filter(c=>c.name);
 assert.equal(result.status,"BOUNDED_ORIGINAL_DAY8_EXECUTION_AND_ACTUAL_READBACK_RECORDED_NO_FAMILY_CLOSURE");
 assert.deepEqual(result.sourceWindows.map(w=>w.horizon),["T-24h","T-6h","T-90m"]);
 assert(calls.some(c=>c.name==="DAY8_EXISTING_ACTIVE_POLICY"&&c.args[0]==="--verify-active-read-only"));
 assert(!calls.some(c=>["V0116","TARGET_986","RELAY_32","CONDITIONAL_POST_FRESH_COMMISSION"].includes(c.name)));
 assert.equal(calls.filter(c=>c.name.startsWith("PILOT_SUBMISSION_")).length,3);
 assert.equal(result.maximumPilotApiUnits,32);assert.deepEqual(result.scientificFamiliesClosed,[]);assert.equal(result.physicalGateOutCertified,false);
 assert.equal(calls.at(-1).name,"TARGET_986_FINAL_PAUSE_READONLY");
 assert.equal(result.finalPauseReadback.relayMainSha,COMPLETION_DAY8_RELAY);
 });
 test("Day8 refuses missing active policy before actor or paid work",async()=>{
 const f=fixture({day8:true,alter:(call,out)=>{if(call.name==="DAY8_EXISTING_ACTIVE_POLICY")out.code=2;}});
 await assert.rejects(f.run(COMPLETION_DAY8_MODE),/FAILED_NO_AUTOMATIC_RETRY/);
 assert(!f.calls.some(c=>c.name==="PRE_ACTORS"||c.name?.startsWith("PILOT_SUBMISSION_")));
 });

 test("Day8 exclusive lock refuses a second owner and releases after verified exit",()=>{
 const dir=mkdtempSync(join(tmpdir(),"day8-owner-lock-"));try{
 const release=acquireCompletionDay8Lock(dir);
 assert.throws(()=>acquireCompletionDay8Lock(dir),/DAY8_OWNER_LOCK_EXISTS_OR_UNAVAILABLE_NO_REPLAY/);
 release();release();const again=acquireCompletionDay8Lock(dir);again();
 }finally{rmSync(dir,{recursive:true,force:true});}
 });
 test("Day8 existing unknown lock is retained and never auto-recovered",()=>{
 const dir=mkdtempSync(join(tmpdir(),"day8-owner-lock-"));try{
 const path=join(dir,"day8-validation.lock");writeFileSync(path,"unknown original custody",{mode:0o600});
 assert.throws(()=>acquireCompletionDay8Lock(dir),/DAY8_OWNER_LOCK_EXISTS_OR_UNAVAILABLE_NO_REPLAY/);
 assert.equal(readFileSync(path,"utf8"),"unknown original custody");
 }finally{rmSync(dir,{recursive:true,force:true});}
 });

for(const [label,change] of [
 ["stale active readback",(out)=>{out.json.observedAtUtc="2026-11-28T23:16:36.015Z";}],
 ["future active clock",(out)=>{out.json.observedAtUtc="2026-12-20T00:00:00.000Z";}],
 ["different main",(out)=>{out.json.reviewedMainSha="f".repeat(40);}],
 ["different commissioning",(out)=>{out.json.runId++;}],
 ["paid authority",(out)=>{out.json.phase6PaidGo=true;}],
 ["expired policy",(out)=>{out.json.policyExpiresUtc="2026-12-01T00:00:00.000Z";}]
])test("Day8 refuses "+label+" before actor or SOURCE dispatch",async()=>{
 const f=fixture({day8:true,alter:(call,out)=>{if(call.name==="DAY8_EXISTING_ACTIVE_POLICY")change(out);}});
 await assert.rejects(f.run(COMPLETION_DAY8_MODE),/DAY8_ACTIVE_POLICY_/);
 assert(!f.calls.some(c=>c.name==="PRE_ACTORS"||c.name?.startsWith("PILOT_SUBMISSION_")));
});

test("Day8 waits for owner preparation opening and requires all192 actual rows",async()=>{
 let prepared=false;
 const f=fixture({day8:true,fullPositive:true,startAt:Date.parse("2026-11-30T08:00:00.000Z"),readiness:"WAIT_ORIGINAL_DAY_PREPARATION",alter:(call,out,state)=>{
  if(call.name==="DAY8_NONPAID_PREPARATION"){
   assert(state.at>=Date.parse("2026-12-01T16:00:00.000Z"));prepared=true;
   out.json={status:"DAY8_NONPAID_PREPARATION_EXECUTION_VERIFIED_DB_READBACK_REQUIRED"};
  }
  if(call.name==="DAY5_PREPARATION_DB_READBACK")out.json={readiness:{drawCount:4,preparedCount:192}};
  if(prepared&&call.name.startsWith("PILOT_INSPECT_")){out.json.readiness.status="READY_FIRST_WINDOW_CHILD_ADMISSION_REQUIRED";out.json.readiness.preparedCount=192;}
 }});
 const result=await f.run(COMPLETION_DAY8_MODE);assert.equal(result.runDayIndex,8);
 assert(f.calls.some(c=>c.name==="DAY8_NONPAID_PREPARATION"));
});

for(const wrongDay of [false,true])test("Day8 actor pending continuation "+(wrongDay?"rejects Day5 custody":"observes the same run without another dispatch"),async()=>{
 let invocations=0,observations=0;
 const pendingId=88088,created="2026-12-01T16:00:00.000Z";
 const f=fixture({day8:true,fullPositive:true,alter:(call,out)=>{
  if(call.name!=="PRE_ACTORS")return;invocations++;
  if(invocations===1){out.code=2;out.json={schema:"v39.phase5b.pre-actor-diagnostic-readback.v1",status:"PRE_ACTOR_DIAGNOSTIC_PENDING_NO_REPLAY",
   reviewedMainSha:COMPLETION_DEPLOYED_MAIN,queryDigest:preActorDiagnosticDigest(COMPLETION_DEPLOYED_MAIN,wrongDay?5:8),runDayIndex:wrongDay?5:8,
   runId:pendingId,workflowDispatches:1,providerCalls:0,databaseWrites:0,variableWrites:0,secretChanges:0,actualSourcePrePostEvidence:false,phase6PaidGo:false};}
  else {assert.equal(call.expectedKnownRunId,pendingId);assert.equal(invocations,2);out.json.runId=pendingId;}
 },alterApi:(path)=>{
  if(!path.endsWith("/actions/runs/"+pendingId))return;
  observations++;return {id:pendingId,head_sha:COMPLETION_DEPLOYED_MAIN,head_branch:"main",path:".github/workflows/phase5-one-signed-day-source-child-dispatch.yml",event:"workflow_dispatch",
   actor:{login:"HKcode22"},triggering_actor:{login:"HKcode22"},run_attempt:1,created_at:created,status:"completed",conclusion:"success",
   display_title:"P5 SOURCE "+preActorDiagnosticDigest(COMPLETION_DEPLOYED_MAIN,8)};
 }});
 if(wrongDay){await assert.rejects(f.run(COMPLETION_DAY8_MODE),/KNOWN_NONPAID_ACTOR_ONLY_SCOPE/);assert.equal(observations,0);assert.equal(invocations,1);}
 else {await f.run(COMPLETION_DAY8_MODE);assert.equal(observations,1);assert.equal(invocations,2);}
});

test("Day8 preparation re-entry binds original private intent and ACK",()=>{
 const dir=mkdtempSync(join(tmpdir(),"day8-preparation-custody-")),sub=join(dir,"day8-prepare");mkdirSync(sub,{mode:0o700});
 try{
 const intent={schema:"v39.phase5b.day8-nonpaid-prepare-intent.v1",reviewedMainSha:COMPLETION_DEPLOYED_MAIN,runDayIndex:8,
  confirm:"ONE_APPROVED_PROSPECTIVE_SOURCE_DAY_NONPAID_PREPARE_PUBLISH",createdAtUtc:"2026-12-01T16:00:00.000Z",dispatchAttempted:true,automaticRetry:false};
 const ack={schema:"v39.phase5b.day8-nonpaid-prepare-ack.v1",reviewedMainSha:COMPLETION_DEPLOYED_MAIN,runId:881,
  intentCreatedAtUtc:intent.createdAtUtc};
 const path=join(sub,"phase5b-day8-nonpaid-prepare-intent.json");writeFileSync(path,JSON.stringify(intent),{mode:0o600});
 writeFileSync(join(sub,"phase5b-day8-nonpaid-prepare-ack.json"),JSON.stringify(ack),{mode:0o600});
 assert.deepEqual(verifyCompletionKnownNonpaidJournal("DAY8_NONPAID_PREPARATION",dir,COMPLETION_DEPLOYED_MAIN,881,8),{runId:881,readOnly:true,workflowDispatches:0});
 intent.runDayIndex=5;writeFileSync(path,JSON.stringify(intent));
 assert.throws(()=>verifyCompletionKnownNonpaidJournal("DAY8_NONPAID_PREPARATION",dir,COMPLETION_DEPLOYED_MAIN,881,8),/KNOWN_NONPAID_INTENT_CHANGED_NO_REPLAY/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test("Day8 rejects a successful actor receipt for Day5 before budget or SOURCE",async()=>{
 const f=fixture({day8:true,alter:(call,out)=>{if(call.name==="PRE_ACTORS")out.json.runDayIndex=5;}});
 await assert.rejects(f.run(COMPLETION_DAY8_MODE),/DAY8_ACTOR_RECEIPT_SCOPE/);
 assert(!f.calls.some(c=>c.name?.startsWith("REST_BUDGET_")||c.name?.startsWith("PILOT_SUBMISSION_")));
});

// T166: a terminal early SOURCE job is not the end of all original PRE clocks.
test("T166 Day8 complete zero T24 stops before new T6/T90/POST admission and saves HOLD",async()=>{
 const f=fixture({day8:true});await assert.rejects(f.run(COMPLETION_DAY8_MODE),/DAY8_T24_WITNESSED_PACKET_B_REQUIRED_FOR_NEW_LATER_SOURCE/);
 const calls=f.calls.filter(c=>c.name);assert.deepEqual(calls.filter(c=>c.name.startsWith("PILOT_SUBMISSION_")).map(c=>c.name),["PILOT_SUBMISSION_T24h"]);
 assert(!calls.some(c=>c.name.startsWith("REST_BUDGET_T6h")||c.name.startsWith("DAY5_CONDITIONAL_POST_")));
 assert(!calls.some(c=>c.name==="DAY8_PRIOR_POST_OWNER_READBACK"),"no prior T6 custody means no POST recovery invocation");
 assert(f.saved.some(x=>x.name==="DAY8_LATER_ADMISSION_HOLD"&&x.value.status==="HOLD_NO_WITNESSED_T24_PACKET_B"));
 assert(f.saved.some(x=>x.name==="COMPLETION_PROGRESS"&&x.value.sourceWindows[0].includesAllOriginalCutoffs));
});
test("T166 Day8 early zero waits for complete T24 clocks and permits genuine all-tier witness",async()=>{
 const finalAt=Date.parse("2026-12-02T06:05:00.000Z");
 const f=fixture({day8:true,fullPositive:true,alter:(call,out,state)=>{
  if(["PILOT_ACTUAL_READBACK_T24h","PILOT_FINAL_READBACK_T24h"].includes(call.name)){
   const e=out.json.readback;e.conditional_packet_b_rows=0;e.witnessed_conditional_packet_b_rows=0;
   e.witnessed_packet_b_rows=state.at<finalAt?0:1;e.status="ACTUAL_FIRST_WINDOW_SCIENTIFIC_EVIDENCE_STILL_OPEN";
   e.perQuery=e.perQuery.map((x,i)=>({...x,witnessed_conditional_packet_b_rows:0,witnessed_packet_b_rows:state.at>=finalAt&&i===0?1:0}));
  }
 }});const out=await f.run(COMPLETION_DAY8_MODE);
 assert.equal(out.day8T24LaterAdmission.allowNewLaterSourceAdmission,true);assert.equal(out.day8T24LaterAdmission.witnessedPacketBRows,1);
 assert.equal(out.day8T24LaterAdmission.witnessedConditionalPacketBRows,0);assert.equal(out.boundedConditionalRecoveryDemonstrated,false);
 assert.equal(f.calls.filter(c=>c.name?.startsWith("PILOT_SUBMISSION_")).length,3);
});
for(const change of [e=>{e.uncertain_rows=1;},e=>{delete e.witnessed_packet_b_rows;},e=>{e.observedAtUtc="2026-12-02T05:59:59.000Z";},e=>{e.minimumEvidenceExpiryUtc=e.observedAtUtc;}])test("T166 Day8 unverified T24 evidence prevents later new paid admission",async()=>{
 const f=fixture({day8:true,fullPositive:true,alter:(call,out)=>{if(call.name==="PILOT_ACTUAL_READBACK_T24h")change(out.json.readback);}});
 await assert.rejects(f.run(COMPLETION_DAY8_MODE),/DAY8_T24_WITNESSED_PACKET_B_REQUIRED_FOR_NEW_LATER_SOURCE/);
 assert.equal(f.calls.filter(c=>c.name?.startsWith("PILOT_SUBMISSION_")).length,1);
 assert(f.saved.some(x=>x.name==="DAY8_LATER_ADMISSION_HOLD"&&x.value.status==="HOLD_T24_PRESERVATION_UNCERTAIN"));
});
test("T166 Day8 zero T24 permits only existing intent reconciliation, never new POST",async()=>{
 const f=fixture({day8:true,prior:true});await assert.rejects(f.run(COMPLETION_DAY8_MODE),/DAY8_T24_WITNESSED_PACKET_B_REQUIRED_FOR_NEW_POST/);
 assert.equal(f.calls.filter(c=>c.name?.startsWith("PILOT_SUBMISSION_")).length,3);
 assert(f.calls.filter(c=>c.name?.startsWith("PILOT_SUBMISSION_")).every(c=>c.args[0]==="RECONCILE_PRIOR_INTENT_READONLY"));
 assert(!f.calls.some(c=>c.name?.startsWith("DAY5_CONDITIONAL_POST_")));
 assert.equal(f.calls.filter(c=>c.name==="DAY8_PRIOR_POST_OWNER_READBACK").length,1);
 const recovered=f.saved.find(x=>x.name==="DAY8_PRIOR_POST_RECONCILIATION").value;
 assert.equal(recovered.pendingOriginalPostChildren,0);assert.equal(recovered.readback.acknowledgedChildren,0);
 assert.equal(recovered.readback.actualDurableConditionalEvidenceVerified,false);
});
test("T166 parent refuses a fresh ACK in prior-intent mode",async()=>{
 const f=fixture({day8:true,prior:true,alter:(call,out)=>{if(call.name==="PILOT_SUBMISSION_T24h")out.json={status:"FOUR_ORIGINAL_FIRST_WINDOW_CHILD_ACKS_NOT_COLLECTION_PROOF",workflowDispatches:4,acknowledgedRunIds:runIds};}});
 await assert.rejects(f.run(COMPLETION_DAY8_MODE),/PRIOR_SOURCE_RECONCILIATION_ONLY_NO_REPLAY/);
 assert.equal(f.calls.filter(c=>c.name?.startsWith("PILOT_SUBMISSION_")).length,1);
});
test("T166 Day8 expired T24 preserves an already admitted terminal POST readback before HOLD",async()=>{
 const started=Date.parse("2026-12-03T06:00:30.000Z");
 const f=fixture({day8:true,prior:true,startAt:started,alter:(call,out,state)=>{
  if(call.name==="DAY8_PRIOR_POST_OWNER_READBACK")out.json=heldDay8PostReadback(state.at,{admitted:1});
 }});
 await assert.rejects(f.run(COMPLETION_DAY8_MODE),/DAY8_T24_WITNESSED_PACKET_B_REQUIRED_FOR_NEW_POST/);
 const recovered=f.saved.find(x=>x.name==="DAY8_PRIOR_POST_RECONCILIATION");
 assert(recovered,"existing terminal POST proof must be recorded before the new-admission HOLD");
 assert.equal(recovered.value.readback.actualDurableConditionalEvidenceVerified,true);
 assert.equal(recovered.value.pendingOriginalPostChildren,0);assert.equal(recovered.value.readOnly,true);
 assert.equal(recovered.value.readback.observedAtUtc,iso(started));
 assert.deepEqual(f.calls.filter(c=>c.name?.startsWith("DAY8_PRIOR_POST_")).map(c=>c.args[0]),["READBACK_ORIGINAL_SETTLEMENTS"]);
 assert(!f.calls.some(c=>c.name?.startsWith("DAY5_CONDITIONAL_POST_")));
 assert(!f.saved.some(x=>x.name==="COMPLETION"));
});
test("T166 Day8 T24 HOLD observes only the same pending original POST through settlement",async()=>{
 const started=Date.parse("2026-12-03T05:59:30.000Z"),settled=started+60000;let reads=0;
 const f=fixture({day8:true,prior:true,startAt:started,alter:(call,out,state)=>{
  if(call.name==="DAY8_PRIOR_POST_OWNER_READBACK"){
   reads++;out.json=heldDay8PostReadback(state.at,{admitted:1,terminal:state.at>=settled?1:0});
  }
 }});
 await assert.rejects(f.run(COMPLETION_DAY8_MODE),/DAY8_T24_WITNESSED_PACKET_B_REQUIRED_FOR_NEW_POST/);
 assert.equal(reads,2);assert.deepEqual(f.waits,[60000]);
 const recovered=f.saved.filter(x=>x.name==="DAY8_PRIOR_POST_RECONCILIATION").map(x=>x.value);
 assert.deepEqual(recovered.map(x=>x.pendingOriginalPostChildren),[1,0]);
 assert.equal(recovered[1].readback.actualDurableConditionalEvidenceVerified,true);
 assert.deepEqual(recovered.map(x=>x.readback.settlementReadback.operations[0].postRunId),[3001,3001]);
 assert(f.calls.filter(c=>c.name==="DAY8_PRIOR_POST_OWNER_READBACK").every(c=>c.scope==="DB_AND_GH"&&c.args[0]==="READBACK_ORIGINAL_SETTLEMENTS"));
 assert(!f.calls.some(c=>c.name?.startsWith("DAY5_CONDITIONAL_POST_")||c.name?.includes("POST_PRE_DISPATCH")));
});
test("T166 Day8 pending original POST stops at its original observation deadline without replay",async()=>{
 const deadline=Date.parse("2026-12-03T08:20:00.000Z");
 const f=fixture({day8:true,prior:true,startAt:deadline-30000,alter:(call,out,state)=>{
  if(call.name==="DAY8_PRIOR_POST_OWNER_READBACK")out.json=heldDay8PostReadback(state.at,{admitted:1,terminal:0});
 }});
 await assert.rejects(f.run(COMPLETION_DAY8_MODE),/DAY8_T24_WITNESSED_PACKET_B_REQUIRED_FOR_NEW_POST/);
 assert.deepEqual(f.waits,[30000]);
 const recovered=f.saved.filter(x=>x.name==="DAY8_PRIOR_POST_RECONCILIATION").at(-1).value;
 assert.equal(recovered.pendingOriginalPostChildren,1);assert.equal(recovered.originalObservationDeadlineReached,true);
 assert.equal(recovered.originalObservationDeadlineUtc,iso(deadline));assert.equal(recovered.readback.actualDurableConditionalEvidenceVerified,false);
 assert(!f.calls.some(c=>c.name?.startsWith("DAY5_CONDITIONAL_POST_")));
});
test("T166 Day8 terminal original POST with expired owner proof remains missing evidence",async()=>{
 const f=fixture({day8:true,prior:true,startAt:Date.parse("2026-12-03T09:00:00.000Z"),alter:(call,out,state)=>{
  if(call.name==="DAY8_PRIOR_POST_OWNER_READBACK"){
   out.json=heldDay8PostReadback(state.at,{admitted:1});out.json.actualDurableConditionalEvidenceVerified=false;
  }
 }});
 await assert.rejects(f.run(COMPLETION_DAY8_MODE),/DAY8_T24_WITNESSED_PACKET_B_REQUIRED_FOR_NEW_POST/);
 assert.equal(f.calls.filter(c=>c.name==="DAY8_PRIOR_POST_OWNER_READBACK").length,1);assert.deepEqual(f.waits,[]);
 assert.equal(f.saved.find(x=>x.name==="DAY8_PRIOR_POST_RECONCILIATION").value.readback.actualDurableConditionalEvidenceVerified,false);
 assert(!f.saved.some(x=>x.name==="COMPLETION"));
});
for(const [label,change] of [
 ["fresh ACK",r=>{r.status="CONDITIONAL_POST_PILOT_ACKNOWLEDGED_OBSERVATION_PENDING";}],
 ["nonzero workflow dispatch",r=>{r.workflowDispatches=1;}],
 ["database mutation",r=>{r.settlementReadback.databaseWrites=1;}],
 ["provider call",r=>{r.providerCallsByOwner=1;}],
 ["non-read-only database",r=>{r.databaseReadOnly=false;}],
 ["unverified owner evidence",r=>{r.independentOwnerReadback=false;}],
 ["wrong study day",r=>{r.runDayIndex=5;}]
])test("T166 Day8 held POST recovery refuses "+label+" without retry",async()=>{
 const f=fixture({day8:true,prior:true,startAt:Date.parse("2026-12-03T06:00:30.000Z"),alter:(call,out,state)=>{
  if(call.name==="DAY8_PRIOR_POST_OWNER_READBACK"){out.json=heldDay8PostReadback(state.at,{admitted:1});change(out.json);}
 }});
 await assert.rejects(f.run(COMPLETION_DAY8_MODE),/DAY8_PRIOR_POST_RECONCILIATION_ONLY_NO_REPLAY/);
 assert.equal(f.calls.filter(c=>c.name==="DAY8_PRIOR_POST_OWNER_READBACK").length,1);
 assert(!f.saved.some(x=>x.name==="DAY8_PRIOR_POST_RECONCILIATION"||x.name==="COMPLETION"));
 assert(!f.calls.some(c=>c.name?.startsWith("DAY5_CONDITIONAL_POST_")));
});
test("T166 Day8 held POST recovery refuses changed original run identity between readbacks",async()=>{
 let reads=0;const f=fixture({day8:true,prior:true,startAt:Date.parse("2026-12-03T05:59:30.000Z"),alter:(call,out,state)=>{
  if(call.name==="DAY8_PRIOR_POST_OWNER_READBACK"){
   out.json=heldDay8PostReadback(state.at,{admitted:1,terminal:0});
   if(++reads>1)out.json.settlementReadback.operations[0].postRunId=9999;
  }
 }});
 await assert.rejects(f.run(COMPLETION_DAY8_MODE),/DAY8_PRIOR_POST_ORIGINAL_IDENTITY_CHANGED_NO_REPLAY/);
 assert.equal(reads,2);assert.equal(f.saved.filter(x=>x.name==="DAY8_PRIOR_POST_RECONCILIATION").length,1);
 assert(!f.calls.some(c=>c.name?.startsWith("DAY5_CONDITIONAL_POST_")));
});
test("T166 Day8 held POST recovery preserves HOLD when authentic original custody is unavailable",async()=>{
 const f=fixture({day8:true,prior:true,startAt:Date.parse("2026-12-03T06:00:30.000Z"),alter:(call,out)=>{
  if(call.name==="DAY8_PRIOR_POST_OWNER_READBACK"){out.code=2;out.json=undefined;}
 }});
 await assert.rejects(f.run(COMPLETION_DAY8_MODE),/STEP_DAY8_PRIOR_POST_OWNER_READBACK_FAILED_NO_AUTOMATIC_RETRY/);
 assert.equal(f.calls.filter(c=>c.name==="DAY8_PRIOR_POST_OWNER_READBACK").length,1);
 assert(f.saved.some(x=>x.name==="DAY8_LATER_ADMISSION_HOLD"));
 assert(!f.saved.some(x=>x.name==="DAY8_PRIOR_POST_RECONCILIATION"||x.name==="COMPLETION"));
});


test("T167/T169 Day8 refuses stale #32 verifier receipt before actor or paid admission",async()=>{
 const f=fixture({day8:true,alter:(call,out)=>{if(call.name==="TARGET_986_READONLY")out.json.relayMainSha=COMPLETION_DEPLOYED_RELAY;}});
 await assert.rejects(f.run(COMPLETION_DAY8_MODE),/DEPLOYED_PAUSE_READBACK/);assert.deepEqual(f.calls.filter(x=>x.name).map(x=>x.name),["TARGET_986_READONLY"]);
});


test("original POST accounting separates missed admission from verified execution",()=>{
 const base={schema:"v39.phase5b.conditional-post-pilot-owner.v1",publicationCount:4,noEligibleGroupCount:0,sourceSkippedCount:0,pendingPublicationCount:0,
  dueUnsubmittedCount:0,newDispatchesNeeded:false,allTerminal:true,acknowledgedChildren:2,terminalChildren:2,verifiedConditionalGroups:2,missedOriginalPostCount:2};
 assert.equal(verifyCompletionPostAccounting(base),4);
 for(const change of [{missedOriginalPostCount:-1},{missedOriginalPostCount:null},{missedOriginalPostCount:3},{terminalChildren:1},{verifiedConditionalGroups:3},{acknowledgedChildren:3},{dueUnsubmittedCount:3,newDispatchesNeeded:true,allTerminal:false}]){
  assert.throws(()=>verifyCompletionPostAccounting({...base,...change}),/POST_ORIGINAL_SCOPE_ACCOUNTING/);
 }
 assert.equal(verifyCompletionPostAccounting({...base,allTerminal:false,acknowledgedChildren:0,terminalChildren:0,verifiedConditionalGroups:0,dueUnsubmittedCount:2,newDispatchesNeeded:true}),4);
});


test("T163 a live unconfirmed owner settlement gets one prompt read-only followup before final source work",async()=>{
 let firstAt,followupAt;
 const f=fixture({deployedValidation:true,fullPositive:true,alter:(call,out,state)=>{
  if(call.name==="DAY5_CONDITIONAL_POST_OWNER_PROGRESS_4"){
   firstAt=state.at;out.json.actualDurableConditionalEvidenceVerified=false;
   out.json.settlementReadback={databaseReadOnly:true,providerCalls:0,databaseWrites:0,independentlyVerifiedGroups:0,liveUnverifiedExecutedGroups:4,minimumEvidenceExpiryUtc:iso(state.at+120000)};
  }
  if(call.name==="DAY5_CONDITIONAL_POST_OWNER_PROGRESS_4_LIVE_RECHECK"){
   followupAt=state.at;out.json.settlementReadback={databaseReadOnly:true,providerCalls:0,databaseWrites:0,independentlyVerifiedGroups:4,liveUnverifiedExecutedGroups:0,minimumEvidenceExpiryUtc:iso(state.at+120000)};
  }
  if(call.name==="DAY5_CONDITIONAL_POST_OWNER_READBACK")out.json.actualDurableConditionalEvidenceVerified=false;
 }});
 const out=await f.run(COMPLETION_VALIDATION_MODE);
 assert.equal(followupAt,firstAt);assert.equal(out.boundedConditionalRecoveryDemonstrated,true);
 const names=f.calls.filter(x=>x.name).map(x=>x.name);
 assert.equal(names.filter(x=>x.endsWith("_LIVE_RECHECK")).length,1);
 assert(names.indexOf("DAY5_CONDITIONAL_POST_OWNER_PROGRESS_4_LIVE_RECHECK")<names.indexOf("PILOT_FINAL_READBACK_T24h"));
 assert.equal(f.calls.find(x=>x.name?.endsWith("_LIVE_RECHECK")).scope,"DB_AND_GH");
 assert.equal(out.conditionalPostOwnerReadbacks.find(x=>x.reason==="PROMPT_LIVE_UNVERIFIED_SETTLEMENT_RECHECK").readback.actualDurableConditionalEvidenceVerified,true);
 assert.deepEqual(out.scientificFamiliesClosed,[]);
});
for(const [label,change,expectHold] of [
 ["expired", (d,at)=>{d.minimumEvidenceExpiryUtc=iso(at-1);},false],
 ["impossible live count",d=>{d.liveUnverifiedExecutedGroups=5;},true],
 ["write",d=>{d.databaseWrites=1;},true],
 ["contradictory positive proof",d=>{d.independentlyVerifiedGroups=1;d.liveUnverifiedExecutedGroups=3;},true]
])test("T163 live settlement recheck "+label+" never invents proof or paid retry",async()=>{
 const f=fixture({deployedValidation:true,fullPositive:true,alter:(call,out,state)=>{
  if(call.name==="DAY5_CONDITIONAL_POST_OWNER_PROGRESS_4"){
   out.json.actualDurableConditionalEvidenceVerified=false;const d={databaseReadOnly:true,providerCalls:0,databaseWrites:0,independentlyVerifiedGroups:0,liveUnverifiedExecutedGroups:4,minimumEvidenceExpiryUtc:iso(state.at+120000)};
   change(d,state.at);out.json.settlementReadback=d;
  }
  if(call.name==="DAY5_CONDITIONAL_POST_OWNER_READBACK")out.json.actualDurableConditionalEvidenceVerified=false;
 }});
 if(expectHold)await assert.rejects(()=>f.run(COMPLETION_VALIDATION_MODE),/ACTUAL_POST_OWNER_LIVE_PENDING_ACCOUNTING/);
 else assert.equal((await f.run(COMPLETION_VALIDATION_MODE)).boundedConditionalRecoveryDemonstrated,false);
 assert(!f.calls.some(x=>x.name?.endsWith("_LIVE_RECHECK")));
});
test("T163 one live followup is bounded even if the independent settlement remains unconfirmed",async()=>{
 const f=fixture({deployedValidation:true,fullPositive:true,alter:(call,out,state)=>{
  if(call.name.startsWith("DAY5_CONDITIONAL_POST_OWNER_PROGRESS_")){
   out.json.actualDurableConditionalEvidenceVerified=false;out.json.settlementReadback={databaseReadOnly:true,providerCalls:0,databaseWrites:0,independentlyVerifiedGroups:0,liveUnverifiedExecutedGroups:4,minimumEvidenceExpiryUtc:iso(state.at+120000)};
  }
  if(call.name==="DAY5_CONDITIONAL_POST_OWNER_READBACK")out.json.actualDurableConditionalEvidenceVerified=false;
 }});const out=await f.run(COMPLETION_VALIDATION_MODE);
 assert.equal(f.calls.filter(x=>x.name?.endsWith("_LIVE_RECHECK")).length,1);assert.equal(out.boundedConditionalRecoveryDemonstrated,false);
});


function ambiguousSourceReceipt(status,{day=5,ids=[1001],ack=true,readback=true}={}){
 const scope={runDayIndex:day,horizon:"T-24h",plannedDispatchUtc:day===8?"2026-12-02T03:45:00.000Z":"2026-11-29T15:45:00.000Z",
  serviceWindowEndUtc:day===8?"2026-12-03T06:00:00.000Z":"2026-11-30T20:00:00.000Z"};
 const base={schema:"v39.phase5b.prospective-source-pilot-owner.v1",reviewedMainSha:COMPLETION_DEPLOYED_MAIN,scope,status,
  providerCallsByOwner:0,databaseWritesByOwner:0,variableWrites:0,githubSecretReads:0,paidGetsCertified:false,scientificFamilyClosureGranted:false};
 if(status==="DISPATCH_ACK_UNKNOWN_NO_REPLAY")return {...base,workflowDispatches:2,acknowledgedRunIds:ack?[1001]:[]};
 return {...base,workflowDispatches:0,matchingRunIds:ids,verifiedMatchingRunIds:ids,unresolvedOriginalQueryCount:4-ids.length,dispatchIdentityReconciled:ids.length===4,
  readback:readback?{runDayIndex:day,horizon:"T-24h",independentOwnerReadback:true,source_opportunities:4,providerCalls:0,databaseWrites:0,scientificFamilyClosureGranted:false,conditional_packet_b_rows:0}:null};
}
test("T166 uncertain SOURCE ACK observes exact admitted original peers and cutoff-safe evidence without another paid submission",async()=>{
 const terminal=Date.parse("2026-11-29T16:02:00.000Z");
 const f=fixture({deployedValidation:true,alter:(call,out,state)=>{
  if(call.name==="PILOT_SUBMISSION_T24h"){out.code=2;out.json=ambiguousSourceReceipt("DISPATCH_ACK_UNKNOWN_NO_REPLAY");}
  if(call.name==="PILOT_SOURCE_AMBIGUOUS_RECONCILE_T24h"){out.code=2;out.json=ambiguousSourceReceipt("PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY");}
  if(call.name==="PILOT_AMBIGUOUS_SOURCE_READBACK_T24h"){
   out.json.readback={...out.json.readback,runDayIndex:5,horizon:"T-24h",source_opportunities:4,providerCalls:0,databaseWrites:0,scientificFamilyClosureGranted:false,
    conditional_packet_b_rows:state.at>=terminal?1:0};
  }
 }});
 await assert.rejects(f.run(COMPLETION_VALIDATION_MODE),/SOURCE_ADMISSION_UNCERTAIN_EVIDENCE_RETAINED_NO_REPLAY/);
 const names=f.calls.filter(x=>x.name).map(x=>x.name);
 assert.equal(names.filter(x=>x.startsWith("PILOT_SUBMISSION_")).length,1);
 assert.equal(names.filter(x=>x.startsWith("PILOT_SOURCE_AMBIGUOUS_RECONCILE_")).length,1);
 assert(names.filter(x=>x.startsWith("PILOT_AMBIGUOUS_SOURCE_READBACK_")).length>1);
 assert(!names.some(x=>x.includes("POST_DISPATCH")||x==="PILOT_SUBMISSION_T6h"));
 const final=f.saved.filter(x=>x.name==="PILOT_AMBIGUOUS_SOURCE_T24h").at(-1).value;
 assert.deepEqual(final.verifiedOriginalRunIds,[1001]);assert.equal(final.unresolvedOriginalQueryCount,3);
 assert.equal(final.sourceOpportunities,4);assert.equal(final.evidence.conditional_packet_b_rows,1);
 assert.equal(final.includesAllOriginalCutoffs,true);assert.equal(final.newDispatches,0);assert.equal(final.newLaterAdmissionAllowed,false);
 assert(!f.saved.some(x=>x.name==="COMPLETION"));
});
test("T166 missing or unidentifiable prior SOURCE evidence remains one bounded reconciliation and no fresh paid admission",async()=>{
 for(const cfg of [{ids:[],readback:true},{ids:[1001],readback:false}]){
  const f=fixture({deployedValidation:true,prior:true,alter:(call,out)=>{
   if(call.name==="PILOT_SUBMISSION_T24h"){out.code=2;out.json=ambiguousSourceReceipt("PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY",cfg);}
  }});
  await assert.rejects(f.run(COMPLETION_VALIDATION_MODE),/SOURCE_ADMISSION_UNCERTAIN_EVIDENCE_RETAINED_NO_REPLAY/);
  assert.equal(f.calls.filter(x=>x.name?.startsWith("PILOT_SUBMISSION_")).length,1);
  assert.equal(f.calls.find(x=>x.name==="PILOT_SUBMISSION_T24h").args[0],"RECONCILE_PRIOR_INTENT_READONLY");
  assert(!f.calls.some(x=>x.name?.startsWith("PILOT_AMBIGUOUS_SOURCE_READBACK_")||x.name?.includes("POST_DISPATCH")));
  assert.equal(f.saved.find(x=>x.name==="PILOT_AMBIGUOUS_SOURCE_T24h").value.unresolvedOriginalQueryCount,4-cfg.ids.length);
 }
});
test("T166 malformed partial SOURCE identity count holds before any extra observation",async()=>{
 const f=fixture({deployedValidation:true,prior:true,alter:(call,out)=>{
  if(call.name==="PILOT_SUBMISSION_T24h"){out.code=2;out.json=ambiguousSourceReceipt("PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY");out.json.unresolvedOriginalQueryCount=0;}
 }});
 await assert.rejects(f.run(COMPLETION_VALIDATION_MODE),/AMBIGUOUS_SOURCE_RECONCILIATION_ONLY/);
 assert(!f.calls.some(x=>x.name?.startsWith("PILOT_AMBIGUOUS_SOURCE_READBACK_")));
});


test("T165 exact terminal POST marker is distinct from ambiguity or arbitrary child stderr",()=>{
 const file="scripts/v39_phase5b_conditional_post_pilot_owner.mjs",args=["INSPECT_ORIGINAL_POSTS"],marker="HOLD_P5B_CONDITIONAL_POST_OWNER_POST_CHILD_TERMINAL_NON_SUCCESS_NO_REPLAY";
 assert.equal(completionIsOriginalPostTerminalNonSuccess(file,args,2,marker+"\n",undefined),true);
 assert.equal(completionIsOriginalPostTerminalNonSuccess(file,["DISPATCH_AND_OBSERVE_ORIGINAL_POSTS"],2,marker,undefined),true);
 for(const values of [[file,args,2,"HOLD_P5B_CONDITIONAL_POST_OWNER_POST_CHILD_FAILED_OR_ACK_UNKNOWN_NO_REPLAY",undefined],
  [file,args,2,marker+"\nprivate text",undefined],[file,args,0,marker,undefined],[file,args,2,marker,{}],
  [file,["PUBLISH_ORIGINAL_T6_GROUPS"],2,marker,undefined],["other.mjs",args,2,marker,undefined]])
  assert.equal(completionIsOriginalPostTerminalNonSuccess(...values),false);
});
for(const phase of ["DAY5_CONDITIONAL_POST_PRIOR_READONLY","DAY5_CONDITIONAL_POST_INSPECT","DAY5_CONDITIONAL_POST_DISPATCH_"])
 test("T165 terminal original POST non-success at "+phase+" preserves admitted peers read-only then holds",async()=>{
  let reads=0,failed=false;
  const f=fixture({day8:true,fullPositive:true,alter:(call,out,state)=>{
   if(call.name.startsWith(phase)){failed=true;out.code=2;out.json=undefined;out.terminalOriginalPostFailure=true;}
   if(call.name==="POST_TERMINAL_FAILURE_OWNER_READBACK"){
    assert(failed);reads++;
    out.json=heldDay8PostReadback(state.at,{admitted:3,terminal:reads===1?2:3,verified:reads===1?1:2});
   }
  }});
  await assert.rejects(f.run(COMPLETION_DAY8_MODE),/POST_TERMINAL_NON_SUCCESS_EVIDENCE_RETAINED_NO_REPLAY/);
  assert.equal(reads,2);
  const receipts=f.saved.filter(x=>x.name==="POST_TERMINAL_FAILURE_RECONCILIATION").map(x=>x.value);
  assert.deepEqual(receipts.map(x=>x.pendingOriginalPostChildren),[1,0]);
  assert(receipts.every(x=>x.readOnly&&x.workflowDispatches===0&&x.newPostAdmissionAllowed===false&&x.automaticReplay===false));
  const cutoff=f.calls.findIndex(c=>c.name?.startsWith(phase));
  assert(f.calls.slice(cutoff+1).every(c=>c.name==="POST_TERMINAL_FAILURE_OWNER_READBACK"&&c.scope==="DB_AND_GH"&&c.args[0]==="READBACK_ORIGINAL_SETTLEMENTS"));
  assert(!f.saved.some(x=>x.name==="COMPLETION"));
 });
test("T165 ambiguous original POST failure does not borrow terminal failure reconciliation permission",async()=>{
 const f=fixture({day8:true,fullPositive:true,alter:(call,out)=>{
  if(call.name==="DAY5_CONDITIONAL_POST_PRIOR_READONLY"){out.code=2;out.json=undefined;}
 }});
 await assert.rejects(f.run(COMPLETION_DAY8_MODE),/STEP_DAY5_CONDITIONAL_POST_PRIOR_READONLY_FAILED_NO_AUTOMATIC_RETRY/);
 assert(!f.calls.some(c=>c.name==="POST_TERMINAL_FAILURE_OWNER_READBACK"));
});
test("T165 terminal original POST non-success must be reconciled, not fabricated as all-success",async()=>{
 const f=fixture({day8:true,fullPositive:true,alter:(call,out,state)=>{
  if(call.name==="DAY5_CONDITIONAL_POST_PRIOR_READONLY"){out.code=2;out.json=undefined;out.terminalOriginalPostFailure=true;}
  if(call.name==="POST_TERMINAL_FAILURE_OWNER_READBACK")out.json=heldDay8PostReadback(state.at,{admitted:1,terminal:1,verified:1});
 }});
 await assert.rejects(f.run(COMPLETION_DAY8_MODE),/POST_TERMINAL_FAILURE_TERMINAL_NON_SUCCESS_NOT_RECONCILED/);
 assert.equal(f.calls.filter(c=>c.name==="POST_TERMINAL_FAILURE_OWNER_READBACK").length,1);
 assert(f.saved.some(x=>x.name==="POST_TERMINAL_FAILURE_HOLD"));
 assert(!f.saved.some(x=>x.name==="POST_TERMINAL_FAILURE_RECONCILIATION"||x.name==="COMPLETION"));
});
test("T165 terminal original POST failure readback refuses changed admitted peer identity",async()=>{
 let reads=0;
 const f=fixture({day8:true,fullPositive:true,alter:(call,out,state)=>{
  if(call.name==="DAY5_CONDITIONAL_POST_PRIOR_READONLY"){out.code=2;out.json=undefined;out.terminalOriginalPostFailure=true;}
  if(call.name==="POST_TERMINAL_FAILURE_OWNER_READBACK"){
   out.json=heldDay8PostReadback(state.at,{admitted:3,terminal:2,verified:1});
   if(++reads>1)out.json.settlementReadback.operations[2].postRunId=3999;
  }
 }});
 await assert.rejects(f.run(COMPLETION_DAY8_MODE),/POST_TERMINAL_FAILURE_ORIGINAL_IDENTITY_CHANGED_NO_REPLAY/);
 assert.equal(reads,2);assert.equal(f.saved.filter(x=>x.name==="POST_TERMINAL_FAILURE_RECONCILIATION").length,1);
 assert(!f.saved.some(x=>x.name==="COMPLETION"));
});

const fenceAt=Date.parse("2026-12-01T15:00:00.000Z");
const fencedScope={current:main,head,observedAtUtc:iso(fenceAt),databaseObservedAtUtc:iso(fenceAt)};
test("T168 one-use remote launch claim admits only a single acknowledged create across independent local owners",async()=>{
 let remote=null;const calls=[],saved=[];
 const ports={now:()=>fenceAt,save:async(n,v)=>saved.push({n,v}),get:async p=>p.endsWith("/git/ref/heads/main")?{object:{sha:main}}:remote,createVariable:async(name,value)=>{
  calls.push({name,value});if(remote!==null)return false;remote={name,value};return true;
 }};
 const x=await claimFencedDay8Once(fencedScope,ports);assert.equal(x.status,"FENCED_DAY8_ONE_USE_CLAIM_ACKNOWLEDGED");assert.equal(x.repositoryVariableCreates,1);
 await assert.rejects(claimFencedDay8Once(fencedScope,{...ports,save:async()=>{}}),/FENCED_CLAIM_EXISTS_OR_ACK_UNKNOWN_NO_REPLAY/);
 assert.equal(remote.name,COMPLETION_FENCED_CLAIM);assert.equal(calls.length,2);assert.equal(saved.length,1);
});
for(const [name,change] of [["stale",p=>p.now=()=>fenceAt+61000],["unknown ACK",p=>p.createVariable=async()=>{throw Error("unknown");}],["existing claim",p=>p.createVariable=async()=>false],["wrong readback",p=>p.get=async x=>x.endsWith("/git/ref/heads/main")?{object:{sha:main}}:{name:COMPLETION_FENCED_CLAIM,value:"wrong"}]])test("T168 remote one-use claim holds "+name,async()=>{
 const ports={now:()=>fenceAt,save:async()=>{},get:async p=>p.endsWith("/git/ref/heads/main")?{object:{sha:main}}:{name:COMPLETION_FENCED_CLAIM,value:main+":"+head},createVariable:async()=>true};
 change(ports);await assert.rejects(claimFencedDay8Once(fencedScope,ports),/HOLD_P5B_COMPLETION_FENCED_CLAIM/);
});
const successorSnapshot=()=>({total_count:2,variables:[{name:COMPLETION_FENCED_CLAIM,value:COMPLETION_FENCED_PREDECESSOR_CLAIM_VALUE},{name:"UNRELATED",value:"preserved"}]});
const successorScope={current:main,head:main,observedAtUtc:iso(fenceAt),databaseObservedAtUtc:iso(fenceAt)};
test("T172 successor one-use claim preserves the exact predecessor claim and creates only once",async()=>{
 let variables=successorSnapshot(),creates=0;const saved=[];
 const ports={now:()=>fenceAt,save:async(n,v)=>saved.push({n,v}),get:async path=>{
  if(path.endsWith("/git/ref/heads/main"))return {object:{sha:main}};
  if(path.endsWith("/actions/variables?per_page=100"))return variables;
  const name=path.split("/").at(-1);return variables.variables.find(v=>v.name===name);
 },createVariable:async(name,value)=>{creates++;variables={total_count:variables.total_count+1,variables:[...variables.variables,{name,value}]};return true;}};
 const ack=await claimFencedDay8SuccessorOnce(successorScope,ports);
 assert.equal(ack.status,"DAY8_SUCCESSOR_ONE_USE_CLAIM_ACKNOWLEDGED");assert.equal(ack.predecessorClaimPreserved,true);assert.equal(creates,1);
 assert.equal(variables.variables.find(v=>v.name===COMPLETION_FENCED_CLAIM).value,COMPLETION_FENCED_PREDECESSOR_CLAIM_VALUE);
 assert.equal(variables.variables.find(v=>v.name===COMPLETION_SUCCESSOR_CLAIM).value,main+":"+main);
 await assert.rejects(claimFencedDay8SuccessorOnce(successorScope,ports),/SUCCESSOR_CLAIM_PREDECESSOR_OR_ABSENCE/);assert.equal(creates,1);assert.equal(saved.length,1);
});
for(const [name,change] of [["changed old claim",s=>{s.variables[0].value="wrong";}],["preexisting successor claim",s=>{s.variables.push({name:COMPLETION_SUCCESSOR_CLAIM,value:main+":"+main});s.total_count++;}],
 ["incomplete inventory",s=>{s.total_count++;}], ["duplicate variable name",s=>{s.variables.push({...s.variables[1]});s.total_count++;}]])test("T172 successor claim refuses "+name+" before any create",async()=>{
 const state=successorSnapshot();change(state);let creates=0;
 await assert.rejects(claimFencedDay8SuccessorOnce(successorScope,{now:()=>fenceAt,save:async()=>{},get:async path=>path.endsWith("/git/ref/heads/main")?{object:{sha:main}}:state,createVariable:async()=>{creates++;return true;}}),/HOLD_P5B_COMPLETION_SUCCESSOR_CLAIM/);
 assert.equal(creates,0);
});
function fencedFixture(change=()=>{}){
 const calls=[],saved=[];
 const p={number:987,state:"closed",merged:true,head:{sha:head,repo},base:{ref:"main",repo},merge_commit_sha:main,merged_at:"2026-12-01T14:30:00Z"};
 const fence={schema:"v39.phase5b.prewindow-fence-readback.v1",status:"NO_PRIOR_PILOT_CONSUMPTION_OBSERVED_PREWINDOW_FENCE_REQUIRED",reviewedMainSha:main,observedAtUtc:iso(fenceAt),databaseObservedAtUtc:iso(fenceAt),counts:Object.fromEntries(["originals","other_attempts","prearms","prepared","private_indexes","private_packets","source_attempts","unresolved_stops"].map(k=>[k,0])),databaseReadOnly:true,providerCalls:0,databaseWrites:0,workflowDispatches:0,variableWrites:0,oldProcessTerminationProven:false,oldCustodyRestored:false,phase6PaidGo:false};
 const f={p,fence,claimOK:true,policyHistorical:COMPLETION_DEPLOYED_MAIN};change(f);
 const ports={now:()=>fenceAt,save:async(n,v)=>saved.push({n,v}),api:async path=>{
  if(path==="user")return {login:"HKcode22"};
  if(path.endsWith("/git/ref/heads/main"))return {object:{sha:main}};
  if(path.endsWith("/pulls/987"))return f.p;
  if(path.endsWith("/pulls/33"))return {number:33,merged:true,merge_commit_sha:COMPLETION_DAY8_RELAY};
  throw Error("unexpected "+path);
 },invoke:async x=>{
  calls.push(x);
  if(x.name==="TARGET_987_READONLY")return {code:0,json:{status:"EXACT_MERGED_TARGET_987_PAUSED_PINS_VERIFIED_READONLY",reviewedHeadSha:head,targetMainSha:main,relayMainSha:COMPLETION_DAY8_RELAY,phase6PaidGo:false}};
  if(x.name==="DAY8_EXISTING_ACTIVE_POLICY")return {code:0,json:{status:"ACTIVE_CONDITIONAL_POLICY_VERIFIED_READONLY_NO_PAID_GO",reviewedMainSha:main,reviewedReleaseHeadSha:head,historicalMainSha:f.policyHistorical,runId:46200740736,phase6PaidGo:false,readinessReverified:false,workflowDispatches:0,variableWrites:0,providerCalls:0,databaseWrites:0,observedAtUtc:iso(fenceAt),policyEffectiveUtc:"2026-11-29T02:45:00.000Z",policyExpiresUtc:"2026-12-27T04:00:00.001Z"}};
  if(x.name==="FENCED_DAY8_REMOTE_EXCLUSION")return {code:0,json:f.fence};
  if(x.name==="PRE_ACTORS")return {code:2}; // stop at first workflow; no paid call
  throw Error("unexpected "+x.name);
 },claimFencedOwner:async scope=>{calls.push({name:"CLAIM",scope});return f.claimOK?{status:"FENCED_DAY8_ONE_USE_CLAIM_ACKNOWLEDGED",current:main,head,automaticRetry:false}:null;}};
 return {calls,saved,run:()=>runProductionCompletion({head,mode:COMPLETION_FENCED_DAY8_MODE,receiptDirectory:"/tmp/fenced-fixture",pauseFile:"/tmp/fenced-pause"},ports)};
}
test("T168 fenced successor verifies merged generation, old commissioned policy, remote exclusion and unique claim before any workflow",async()=>{
 const f=fencedFixture();await assert.rejects(f.run(),/STEP_PRE_ACTORS_FAILED_NO_AUTOMATIC_RETRY/);
 assert.deepEqual(f.calls.map(x=>x.name),["TARGET_987_READONLY","DAY8_EXISTING_ACTIVE_POLICY","FENCED_DAY8_REMOTE_EXCLUSION","CLAIM","PRE_ACTORS"]);
 assert.deepEqual(f.calls[1].args,["--verify-fenced-active-read-only",main,"/tmp/fenced-fixture/commission","46200740736",head]);
 assert(f.saved.some(x=>x.n==="FENCED_DAY8_LAUNCH_CLAIM"));
});
for(const [label,change] of [["merge outside fence",f=>f.p.merged_at="2026-11-30T09:00:00Z"],["paid reservation",f=>f.fence.counts.other_attempts=1],["missing count",f=>delete f.fence.counts.prepared],["wrong historical policy",f=>f.policyHistorical="c".repeat(40)],["unknown claim",f=>f.claimOK=false]])test("T168 fenced runner never dispatches for "+label,async()=>{
 const f=fencedFixture(change);await assert.rejects(f.run(),/HOLD_P5B_COMPLETION_/);
 assert(!f.calls.some(x=>x.name==="PRE_ACTORS"||x.name.startsWith("PILOT_SUBMISSION")));
});

const successorMain="d".repeat(40),successorCandidate="e".repeat(40);
function successorFixture(change=()=>{}){
 const calls=[],saved=[],p987={number:987,state:"closed",merged:true,head:{sha:COMPLETION_FENCED_RELEASE_HEAD,repo},base:{ref:"main",repo},merge_commit_sha:COMPLETION_FENCED_WORKER_MAIN},
  p989={number:COMPLETION_SUCCESSOR_PR,state:"closed",merged:true,head:{sha:successorCandidate,repo},base:{ref:"main",repo},merge_commit_sha:successorMain,merged_at:"2026-12-01T14:30:00Z"},
  fence={schema:"v39.phase5b.prewindow-fence-readback.v1",status:"NO_PRIOR_PILOT_CONSUMPTION_OBSERVED_PREWINDOW_FENCE_REQUIRED",reviewedMainSha:successorMain,
   observedAtUtc:iso(fenceAt),databaseObservedAtUtc:iso(fenceAt),counts:Object.fromEntries(["originals","other_attempts","prearms","prepared","private_indexes","private_packets","source_attempts","unresolved_stops"].map(k=>[k,0])),
   databaseReadOnly:true,providerCalls:0,databaseWrites:0,workflowDispatches:0,variableWrites:0,oldProcessTerminationProven:false,oldCustodyRestored:false,phase6PaidGo:false},
  pins={schema:"v39.phase5b.day8-successor-paused-bindings.v1",status:"PAUSED_DAY8_SUCCESSOR_BINDINGS_VERIFIED_READONLY",reviewedHeadSha:successorMain,targetMainSha:successorMain,relayMainSha:COMPLETION_DAY8_RELAY,
   exactCandidatePullRequest:COMPLETION_SUCCESSOR_PR,exactCandidateCi:true,exactMergedTree:true,exactRuntimeAndRetentionPins:true,existingProtectedOverridesVerified:true,retentionAndRuntimePinsPreserved:true,routePauseVerified:true,drainState:"QUIESCENT",githubVariableWritesAttempted:0,githubVariableWritesConfirmed:0,githubDispatches:0,cancelledRuns:0,providerCalls:0,databaseWrites:0,phase6PaidGo:false,automaticResume:false};
 const f={p987,p989,fence,pins,claimOK:true,policyRuntime:COMPLETION_FENCED_WORKER_MAIN};change(f);
 const ports={now:()=>fenceAt,save:async(n,v)=>saved.push({n,v}),api:async path=>{
  if(path==="user")return {login:"HKcode22"};
  if(path.endsWith("/git/ref/heads/main"))return {object:{sha:successorMain}};
  if(path.endsWith("/pulls/987"))return f.p987;
  if(path.endsWith("/pulls/989"))return f.p989;
  if(path.endsWith("/pulls/33"))return {number:33,state:"closed",merged:true,merge_commit_sha:COMPLETION_DAY8_RELAY};
  throw Error("unexpected "+path);
 },invoke:async x=>{
  calls.push(x);
  if(x.name==="TARGET_989_READONLY")return {code:0,json:f.pins};
  if(x.name==="DAY8_EXISTING_ACTIVE_POLICY")return {code:0,json:{status:"ACTIVE_CONDITIONAL_POLICY_VERIFIED_READONLY_NO_PAID_GO",reviewedMainSha:successorMain,
   historicalMainSha:COMPLETION_DEPLOYED_MAIN,historicalRuntimeMainSha:f.policyRuntime,reviewedReleaseHeadSha:COMPLETION_FENCED_RELEASE_HEAD,runId:46200740736,
   phase6PaidGo:false,readinessReverified:false,workflowDispatches:0,variableWrites:0,providerCalls:0,databaseWrites:0,observedAtUtc:iso(fenceAt),
   policyEffectiveUtc:"2026-11-29T02:45:00.000Z",policyExpiresUtc:"2026-12-27T04:00:00.001Z"}};
  if(x.name==="FENCED_DAY8_REMOTE_EXCLUSION")return {code:0,json:f.fence};
  if(x.name==="PRE_ACTORS")return {code:2}; // stop before the first workflow or provider action
  throw Error("unexpected "+x.name);
 },claimFencedOwner:async scope=>{calls.push({name:"CLAIM",scope});return f.claimOK?{status:"DAY8_SUCCESSOR_ONE_USE_CLAIM_ACKNOWLEDGED",current:successorMain,head:successorMain,predecessorClaimPreserved:true,automaticRetry:false}:null;}};
 return {f,calls,saved,run:()=>runProductionCompletion({head:successorMain,mode:COMPLETION_SUCCESSOR_DAY8_MODE,receiptDirectory:"/tmp/successor-fenced-fixture",pauseFile:"/tmp/successor-fenced-pause"},ports)};
}
test("T172 exact paused successor binds the historical worker and preserves the original claim before any workflow",async()=>{
 const x=successorFixture();await assert.rejects(x.run(),/STEP_PRE_ACTORS_FAILED_NO_AUTOMATIC_RETRY/);
 assert.deepEqual(x.calls.map(c=>c.name),["TARGET_989_READONLY","DAY8_EXISTING_ACTIVE_POLICY","FENCED_DAY8_REMOTE_EXCLUSION","CLAIM","PRE_ACTORS"]);
 assert.deepEqual(x.calls[0].args,["VERIFY_PAUSED_DAY8_SUCCESSOR_BINDINGS_READONLY",successorMain]);
 assert.deepEqual(x.calls[1].args,["--verify-fenced-active-read-only",successorMain,"/tmp/successor-fenced-fixture/commission","46200740736",COMPLETION_FENCED_RELEASE_HEAD,COMPLETION_FENCED_WORKER_MAIN]);
 assert.equal(x.calls[2].args[0],successorMain);assert(x.saved.some(v=>v.n==="DAY8_SUCCESSOR_LAUNCH_CLAIM"));
 assert(!x.calls.some(c=>c.name.startsWith("PILOT_SUBMISSION")||c.file?.includes("conditional_post_pilot")));
});
test("T172 exact reviewed successor may merge before the original prewindow opens",async()=>{
 const x=successorFixture(f=>{f.p989.merged_at="2026-11-30T15:00:00Z";});
 await assert.rejects(x.run(),/STEP_PRE_ACTORS_FAILED_NO_AUTOMATIC_RETRY/);
 assert(x.calls.some(c=>c.name==="FENCED_DAY8_REMOTE_EXCLUSION"));
 assert(!x.calls.some(c=>c.name.startsWith("PILOT_SUBMISSION")));
});
for(const [label,change] of [["owner main drift",f=>f.p989.merge_commit_sha="f".repeat(40)],["wrong exact tree",f=>f.pins.exactMergedTree=false],
 ["wrong worker pin",f=>f.policyRuntime="f".repeat(40)],["paid reservation",f=>f.fence.counts.other_attempts=1],["unknown claim ACK",f=>f.claimOK=false]])test("T172 successor fails closed before workflow for "+label,async()=>{
 const x=successorFixture(change);await assert.rejects(x.run(),/HOLD_P5B_COMPLETION_/);
 assert(!x.calls.some(c=>c.name==="PRE_ACTORS"||c.name.startsWith("PILOT_SUBMISSION")));
});

test("T172 successor receipts distinguish current release and historical policy; final readback cannot accept side effects or stale identity",()=>{
 const {f}=successorFixture();assert(completionSuccessorPauseReceiptOk(f.pins,successorMain));
 assert.deepEqual(completionSuccessorReleaseFields(successorCandidate),{targetRelease:989,reviewedReleaseHeadSha:successorCandidate,historicalPolicyRelease:987,historicalPolicyReleaseHeadSha:COMPLETION_FENCED_RELEASE_HEAD,historicalRuntimeMainSha:COMPLETION_FENCED_WORKER_MAIN});
 assert.throws(()=>completionSuccessorReleaseFields("bad"),/SUCCESSOR_RELEASE_IDENTITY/);
 for(const [k,v] of [["exactCandidatePullRequest",987],["reviewedHeadSha",COMPLETION_FENCED_WORKER_MAIN],["githubDispatches",1],["providerCalls",1],["automaticResume",true],["drainState","DRAINING"],["exactRuntimeAndRetentionPins",false]])assert(!completionSuccessorPauseReceiptOk({...f.pins,[k]:v},successorMain));
});

test("T172 successor refuses full claim inventory before irreversible create and accepts 99-to-100 complete readback",async()=>{
 for(const initial of [99,100]){
  const variables=successorSnapshot();while(variables.variables.length<initial)variables.variables.push({name:"EXTRA_"+variables.variables.length,value:"fixture"});variables.total_count=initial;
  let creates=0;const saved=[];let created;
  const ports={now:()=>fenceAt,save:async(n,v)=>saved.push({n,v}),get:async p=>p.endsWith("/git/ref/heads/main")?{object:{sha:main}}:p.includes("?per_page=100")?variables:created,createVariable:async(name,value)=>{creates++;created={name,value};variables.variables.push(created);variables.total_count++;return true;}};
  if(initial===100){await assert.rejects(claimFencedDay8SuccessorOnce(successorScope,ports),/SUCCESSOR_CLAIM_CAPACITY/);assert.equal(creates,0);assert.equal(saved.length,0);}
  else {const result=await claimFencedDay8SuccessorOnce(successorScope,ports);assert.equal(result.status,"DAY8_SUCCESSOR_ONE_USE_CLAIM_ACKNOWLEDGED");assert.equal(creates,1);assert.equal(variables.total_count,100);}
 }
});


test("S009/S011 Day8 gate refuses shortened cutoff, mismatched per-query evidence and stale or non-read-only observation",()=>{
 const final="2026-12-02T06:05:00.000Z";
 const rows=["HUB","MID_A","MID_B","REGIONAL"].map((slot,i)=>({queryKey:"p6.d8."+slot+".T-24h.s1.p1.r1",durable_packet_b_rows:i===0?1:0,witnessed_packet_b_rows:i===0?1:0,witnessed_conditional_packet_b_rows:0,uncertain_rows:0}));
 const original={horizon:"T-24h",includesAllOriginalCutoffs:true,originalLastPossibleCutoffUtc:"2026-12-02T06:00:00.000Z",observedThroughUtc:final,
  runs:[1001,1002,1003,1004].map((runId,i)=>({runId,status:"completed",conclusion:i===0?"success":"failure"})),
  evidence:{independentOwnerReadback:true,providerCalls:0,databaseWrites:0,existingVerifiedTaskReceiptRequired:true,packetBytesHashVerifiedInDatabase:true,runDayIndex:8,horizon:"T-24h",source_opportunities:4,perQuery:rows,durable_packet_b_rows:1,witnessed_packet_b_rows:1,witnessed_conditional_packet_b_rows:0,uncertain_rows:0,observedAtUtc:final,minimumEvidenceExpiryUtc:"2026-12-03T03:00:00.000Z"}};
 assert.equal(assessDay8T24LaterAdmission(original).allowNewLaterSourceAdmission,true);
 for(const change of [
  w=>{w.originalLastPossibleCutoffUtc="2026-12-02T04:00:00.000Z";},
  w=>{w.evidence.observedAtUtc="2026-12-02T05:59:59.999Z";},
  w=>{w.observedThroughUtc="2026-12-02T06:07:00.001Z";},
  w=>{w.evidence.minimumEvidenceExpiryUtc=w.observedThroughUtc;},
  w=>{w.runs[1].conclusion=null;},
  w=>{w.evidence.perQuery[1].queryKey=w.evidence.perQuery[0].queryKey;},
  w=>{w.evidence.perQuery[0].queryKey="p6.d8.HUB.T-24h.s1.p1.r2";},
  w=>{w.evidence.witnessed_packet_b_rows=0;},
  w=>{w.evidence.providerCalls=1;},w=>{w.evidence.packetBytesHashVerifiedInDatabase=false;}
 ]){
  const w=structuredClone(original);change(w);
  const z=assessDay8T24LaterAdmission(w);
  assert.equal(z.allowNewLaterSourceAdmission,false);assert.equal(z.status,"HOLD_T24_PRESERVATION_UNCERTAIN");assert.equal(z.phase6PaidGo,false);
 }
});


test("S012 Day8 refreshes exact T24 evidence immediately before each new later SOURCE without overwriting the original proof",async()=>{
 const f=fixture({day8:true,fullPositive:true}),out=await f.run(COMPLETION_DAY8_MODE);
 const names=f.calls.filter(c=>c.name).map(c=>c.name);
 for(const key of ["T6h","T90m"]){
  const i=names.indexOf("PILOT_T24_REFRESH_BEFORE_"+key),j=names.indexOf("PILOT_SUBMISSION_"+key);
  assert(i>=0&&i<j);
  const proof=f.saved.find(x=>x.name==="DAY8_T24_REFRESH_"+key).value;
  assert.equal(proof.allowNewLaterSourceAdmission,true);assert.equal(proof.originalRunIds.length,4);
  assert.equal(proof.readback.horizon,"T-24h");assert.equal(proof.automaticReplay,false);
  assert(Date.parse(proof.readback.observedAtUtc)>Date.parse(out.day8T24LaterAdmission.observedAtUtc));
 }
 assert.equal(out.day8T24LaterAdmission.allowNewLaterSourceAdmission,true);
});
for(const fault of ["expired","lostWitness","uncertain","staleAfterAudit"])test("S012 Day8 later admission refuses "+fault+" original T24 refresh",async()=>{
 const f=fixture({day8:true,fullPositive:true,alter:(call,out,state)=>{
  if(call.name==="PILOT_T24_REFRESH_BEFORE_T6h"){
   const e=out.json.readback;
   if(fault==="expired")e.minimumEvidenceExpiryUtc=e.observedAtUtc;
   if(fault==="uncertain"){e.uncertain_rows=1;e.perQuery[0].uncertain_rows=1;}
   if(fault==="lostWitness"){e.witnessed_packet_b_rows=0;e.witnessed_conditional_packet_b_rows=0;e.perQuery.forEach(p=>{p.witnessed_packet_b_rows=0;p.witnessed_conditional_packet_b_rows=0;});}
  }
  if(fault==="staleAfterAudit"&&call.name==="FREE_ACCOUNT_T6h_PRE_DISPATCH")state.at+=120001;
 }});
 await assert.rejects(f.run(COMPLETION_DAY8_MODE),/DAY8_FRESH_WITNESSED_T24_REQUIRED|DAY8_T24_REFRESH_EXPIRED_OR_STALE|AUDIT_FRESHNESS/);
 assert(f.calls.some(x=>x.name==="PILOT_SUBMISSION_T24h"));
 assert(!f.calls.some(x=>x.name==="PILOT_SUBMISSION_T6h"||x.name==="PILOT_SUBMISSION_T90m"));
 assert(f.saved.some(x=>x.name==="DAY8_T24_REFRESH_T6h"));
});
