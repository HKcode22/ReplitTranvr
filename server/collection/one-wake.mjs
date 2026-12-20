// UV022 one bounded wake for the EXISTING protected GitHub/relay control plane.
// No cron, scheduler, new queue, authorization, paid retry or automatic
// production promotion. Each selected lane receives at most one tick.
// Primary retention is verified before private cleanup can be attempted.
import {assembleProductionRuntime,summarizeRuntimeResult,runtimeLaneNames,optionalEnrichmentLane,hasIndependentNonEnrichmentLane} from "./runtime.mjs";
import {validWorkerStatus,unresolvedWorkerStatus,workerReceiptConcern,observeTickUntilStopped} from "./worker.mjs";
import {snapshotWorkerReceipt} from "./receipt.mjs";
import {createProtectedRuntimePorts,bindProtectedCollectorInputs,privateRetentionAfterVerifiedPrimary} from "./protected-runtime.mjs";

const need=(v,code)=>{if(!v)throw Error("UV022_WAKE_"+code)};
const checkedMs=x=>Number.isSafeInteger(x)&&x>=100&&x<=21600000;

const summary=(status,lanes={},extra={})=>Object.freeze({status,lanes:Object.freeze(lanes),releaseReady:false,scientificAcceptance:false,...extra});

// Operational ticks are asynchronous and may have performed irreversible
// mutations before a result becomes unavailable. Never retry inside a wake.
// A reporting callback is observational only, without bytes or identifiers.
export async function runOneWakeLanes({lanes,signal,report=()=>{}}){
 need(lanes&&typeof lanes==="object"&&!Array.isArray(lanes)&&typeof signal?.aborted==="boolean"&&typeof report==="function","CONFIG");
 const prototype=Object.getPrototypeOf(lanes);
 need(prototype===Object.prototype||prototype===null,"LANES");
 const descriptors=Object.getOwnPropertyDescriptors(lanes);
 const names=Object.keys(lanes);
 // Descriptors are always enumerable *on the descriptor map*; inspect the
 // original object's own enumerable keys instead. Reject getters, hidden
 // properties, symbols and inherited execution capabilities before opening
 // any actor. No accessor is evaluated during these checks.
 need(Reflect.ownKeys(lanes).length===names.length&&names.length>0&&
  names.every(n=>runtimeLaneNames.includes(n)&&descriptors[n].enumerable===true&&"value" in descriptors[n]&&
   descriptors[n].value&&typeof descriptors[n].value==="object"&&
   Object.getOwnPropertyDescriptor(descriptors[n].value,"tick")?.value instanceof Function),"LANES");
 // One protected executable callback must not be aliasable as two lanes:
 // that would execute the same paid or irreversible work twice in one wake.
 // Inspect only the own data descriptor, before opening any actor or await.
 const rawTicks=names.map(n=>Object.getOwnPropertyDescriptor(descriptors[n].value,"tick").value);
 need(new Set(rawTicks).size===rawTicks.length,"DUPLICATE_LANE_TICK");
 // Capture the admitted functions before an asynchronous peer can replace them.
 const admittedTicks=Object.fromEntries(names.map((n,i)=>[n,rawTicks[i].bind(descriptors[n].value)]));
 if(signal.aborted)return summary("ONE_WAKE_ABORTED_BEFORE_WORK");
 const actual={},safe={};
 let primaryVerified=false;
 const execute=async name=>{
  if(signal.aborted){
   actual[name]={status:"LANE_STOPPED"};
  }else{
   try{actual[name]=await observeTickUntilStopped(admittedTicks[name],signal)}catch{actual[name]={status:"LANE_EXECUTION_UNKNOWN_NO_REPLAY"}}
   const raw=actual[name],captured=snapshotWorkerReceipt(raw);
   actual[name]=validWorkerStatus(captured.status)?captured:{status:"LANE_RESULT_INVALID_NO_REPLAY"};
   // Compute the custody decision before invoking any observational report
   // callback or yielding to another lane. Preserve the production adapter's
   // frozen WeakSet-branded bounded backlog, not a caller-supplied imitation.
   if(name==="PRIMARY_RETENTION"&&captured.status!=="LANE_RESULT_INVALID_NO_REPLAY"){
    primaryVerified=privateRetentionAfterVerifiedPrimary(raw)===true;
   }
  }
  const projected=summarizeRuntimeResult(name,actual[name]);
  safe[name]=projected;
  try{Promise.resolve(report(projected)).catch(()=>{})}catch{/* reporting cannot affect custody */}
 };
 // Keep independent SOURCE/PRE/POST peers running while private expiry
 // waits ONLY for the primary receipt. The old all-peer barrier delayed
 // mandatory private deletion behind unrelated slow network/science work.
 // No new scheduler, retry or expiry permission: primary is still required.
 // POST_REVIEW already includes the existing independently signed issuer
 // and durable publisher/readback. When POST_SETTLE is selected in the SAME
 // bounded owner wake, do not scan for approvals before that publication
 // finishes. It is an ordering fence, NOT a success/GO prerequisite:
 // an unavailable reviewer must not block settlement of independently
 // approved earlier POST evidence. Unrelated SOURCE/PRE/POST acquisition,
 // recovery and expiry ticks remain concurrent and independently admitted.
 const reviewDone=names.includes("POST_REVIEW")?
  Promise.resolve().then(()=>execute("POST_REVIEW")):null;
 const independent=names.filter(n=>n!=="PRIVATE_RETENTION").map(name=>({
  name,done:name==="POST_REVIEW"?reviewDone:
   Promise.resolve().then(async()=>{
    if(name==="POST_SETTLE"&&reviewDone)await reviewDone;
    return execute(name);
   })
 }));
 const primary=independent.find(x=>x.name==="PRIMARY_RETENTION")?.done;
 const verifiedPrimary=()=>primaryVerified;
 const privateWork=async()=>{
  if(primary)await primary;
  if(!signal.aborted&&verifiedPrimary()){
   await execute("PRIVATE_RETENTION");
  }else{
   actual.PRIVATE_RETENTION={status:signal.aborted?"LANE_STOPPED":"PRIVATE_EXPIRY_SKIPPED_PRIMARY_HOLD",removed:0};
   safe.PRIVATE_RETENTION=summarizeRuntimeResult("PRIVATE_RETENTION",actual.PRIVATE_RETENTION);
   try{Promise.resolve(report(safe.PRIVATE_RETENTION)).catch(()=>{})}catch{}
  }
 };
 await Promise.all([...independent.map(x=>x.done),
  ...(names.includes("PRIVATE_RETENTION")?[privateWork()]:[])]);
 // A missing optional NOAA/ADS-B producer cannot veto an independently
 // completed PRE, SOURCE, POST or retention lane. Keep each optional result
 // and its own error in 'lanes'; optional-only wakes still fail closed.
 const operational=hasIndependentNonEnrichmentLane(safe)?
  names.filter(n=>!optionalEnrichmentLane(n)):names;
 // Optional source outcomes are still real *activity*: HTTP 204 or a
 // properly reported optional hold is not a fully empty wake. But only
 // independently admitted non-enrichment lanes determine whether the
 // overall wake has a critical reconciliation failure.
 const results=names.map(n=>safe[n]?.status);
 const criticalResults=operational.map(n=>safe[n]?.status);
 // An incomplete primary-retention census is not a clean no-work receipt,
 // even when private retention was not requested on this wake.
 const primaryCensusUnverified=names.includes("PRIMARY_RETENTION")&&
  safe.PRIMARY_RETENTION?.status==="NO_DUE_WORK"&&
  !verifiedPrimary();
 return summary(
  primaryCensusUnverified||criticalResults.some(s=>s!=="LANE_STOPPED"&&unresolvedWorkerStatus(s))||operational.some(n=>workerReceiptConcern(safe[n]))?"ONE_WAKE_RECONCILIATION_REQUIRED":
  signal.aborted?"ONE_WAKE_STOPPED":
  results.every(s=>s==="NO_DUE_WORK")?"ONE_WAKE_NO_DUE_WORK_NO_GO":
  "ONE_WAKE_EXECUTED_NO_GO",
  Object.fromEntries(names.map(n=>[n,safe[n]]))
 );
}

// The existing protected owner supplies independently reviewed lane inputs,
// signed scope, actor credentials and live admission callbacks. There is NO
// optional self-issued admission and no fallback to generic DATABASE_URL.
// This function creates/commissions actual role-separated pools and closes
// every opened pool, even when one wake is rejected.
export async function runRoleBoundOneWake({plan,env,actualCodeSha,inputs,signal,sessionDeadlineMs,report=()=>{}}){
 need(typeof signal?.aborted==="boolean"&&checkedMs(sessionDeadlineMs)&&typeof report==="function","SESSION");
 if(signal.aborted)return summary("ONE_WAKE_ABORTED_BEFORE_WORK");
 const controller=new AbortController(),abort=()=>controller.abort();
 signal.addEventListener("abort",abort,{once:true});
 const timer=setTimeout(abort,sessionDeadlineMs);
 let ports;
 try{
  if(controller.signal.aborted)return summary("ONE_WAKE_ABORTED_BEFORE_WORK");
  ports=createProtectedRuntimePorts({plan,env,actualCodeSha});
  const bound=bindProtectedCollectorInputs(ports,inputs);
  // The existing main SOURCE child is authorized for ONE exact physical
  // original, not a broader due-query scan. This generic owner must not
  // silently upgrade SOURCE to a three-page collection: source paging is
  // optional engineering only and requires an explicitly approved,
  // independently scoped owner input that the current GitHub allowlist
  // deliberately does not grant. PRE's separately reviewed pagination
  // and all other role-bound lanes remain unchanged.
  const assembly=assembleProductionRuntime({...bound.configuration,signal:controller.signal});
  const configured=Object.keys(assembly.lanes);
  const configurationHeld=[...bound.held,...Object.entries(assembly.readiness).filter(([,v])=>v==="CONFIGURATION_HELD").map(([n])=>n)];
  // Optional source failures are not shared operational failure gates when
  // another independent lane was actually configured. Retain every held
  // optional name and CONFIGURATION_HELD readiness for the operator.
  const hasNonEnrichment=hasIndependentNonEnrichmentLane(assembly.lanes);
  const blockingConfigurationHeld=configurationHeld.some(n=>
   !hasNonEnrichment||!["weather","adsb","WEATHER","ADS_B"].includes(n));
  if(!configured.length)return summary(configurationHeld.length?"ONE_WAKE_CONFIGURATION_HELD":"ONE_WAKE_NO_LANES",{},{
   readiness:assembly.readiness,configurationHeld:Object.freeze(configurationHeld)
  });
  const out=await runOneWakeLanes({lanes:assembly.lanes,signal:controller.signal,report});
  // An absent protected actor is a real configured-lane hold, not an
  // optional observation or a successful empty run.
  const heldLane={source:"SOURCE",prepare:"PREPARE",pre:"PRE",preReview:"PRE_REVIEW",preAttestation:"PRE_ATTEST",post:"POST_ACQUIRE",postRecovery:"POST_RECOVER",postReview:"POST_REVIEW",postSettlement:"POST_SETTLE",primary_retention:"PRIMARY_RETENTION",private_retention:"PRIVATE_RETENTION",research_retention:"RESEARCH_RETENTION",weather:"WEATHER",adsb:"ADS_B"};
  const readiness={...assembly.readiness};
  for(const n of bound.held)if(heldLane[n])readiness[heldLane[n]]="CONFIGURATION_HELD";
  return Object.freeze({...out,status:blockingConfigurationHeld?"ONE_WAKE_CONFIGURATION_HELD":out.status,
   readiness:Object.freeze(readiness),configurationHeld:Object.freeze(configurationHeld)});
 }finally{
  clearTimeout(timer);signal.removeEventListener("abort",abort);
  if(ports)await ports.close();
 }
}
