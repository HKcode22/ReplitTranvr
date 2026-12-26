// One assembly of the actual collector lane factories. The existing protected
// main workflow is the owner of execution/admission. This module is not a
// second scheduler, does not create reviews, and has no default paid scope.
import {setTimeout as sleep} from "node:timers/promises";
import {createProductionSourceLane,createProductionPreLanes,createProductionDetachedPostRouteReader} from "./signed-day.mjs";
import {createProductionRetentionTick,createProductionDetachedPostLane,createProductionDetachedPostRecoveryLane,createProductionHttpOutcomeSink} from "./production.mjs";
import {runCollectorLanes} from "./worker.mjs";
import {snapshotReportTelemetry,validatedRosterReconciliationCodes} from "./receipt.mjs";
import {PRE_SOURCE_SLOT_COUNTS} from "./pre.mjs";
import {sanitizeReviewStageCounts} from "./review-wake.mjs";
import {runP7ExpiryOnce,P7_EXPIRY_SOFT_BUDGET_MS} from "./research-expiry.mjs";
import {createProductionConditionalSettlementLane} from "./packet.mjs";
const need=(v,c)=>{if(!v)throw Error("UV022_RUNTIME_"+c)};
const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
export const runtimeLaneNames=Object.freeze(["SOURCE","PREPARE","PRE","PRE_REVIEW","PRE_ATTEST","POST_ACQUIRE","POST_RECOVER","POST_REVIEW","POST_SETTLE","PRIMARY_RETENTION","PRIVATE_RETENTION","RESEARCH_RETENTION","WEATHER","ADS_B"]);
const core=new Set(["SOURCE","PREPARE","PRE","POST_ACQUIRE","POST_RECOVER","POST_SETTLE","PRIMARY_RETENTION","PRIVATE_RETENTION"]);
// Supplemental WEATHER and ADS-B are independently reviewed optional sources.
// Their unavailability remains visible per-lane but must not veto an
// independently completed SOURCE/PRE/retention wake. An optional-only run
// still reports its own hold. Never use this for signed/paid/retention lanes.
export const optionalEnrichmentLane=name=>name==="WEATHER"||name==="ADS_B";
export const hasIndependentNonEnrichmentLane=lanes=>Object.keys(lanes??{}).some(n=>
 runtimeLaneNames.includes(n)&&!optionalEnrichmentLane(n));
// Absent optional detached scientific peers (PRE review/attestation or POST)
// cannot veto a separately assembled SOURCE/PREPARE/PRE/retention actor.
// Their own role, custody, signing and NO_REPLAY failures remain unchanged;
// POST-only or review-only owners still fail closed at their own boundaries.
const baseIndependentLane=new Set(["SOURCE","PREPARE","PRE","PRIMARY_RETENTION","PRIVATE_RETENTION","RESEARCH_RETENTION"]);
const optionalPeerHold=new Set(["preReview","preAttestation","PRE_REVIEW","PRE_ATTEST","post","postRecovery","postReview","postSettlement","POST_ACQUIRE","POST_RECOVER","POST_REVIEW","POST_SETTLE"]);
export const configurationHoldBlocks=(name,lanes)=>{
 if(["weather","adsb","WEATHER","ADS_B"].includes(name)&&hasIndependentNonEnrichmentLane(lanes))return false;
 if(optionalPeerHold.has(name)&&Object.keys(lanes??{}).some(n=>baseIndependentLane.has(n)))return false;
 return true;
};
// The adapter configs are the protected caller's existing reviewed inputs.
// They are never substituted with permissive dummy callbacks. Incompatible
// config is reported at lane scope and does not suppress other retention.
export function assembleProductionRuntime({source,prepare,pre,preReview,preAttestation,post,postRecovery,postReview,postSettlement,retention,weather,adsb,signal}){
 need(typeof signal?.aborted==="boolean","SIGNAL");
 const lanes={},readiness=Object.fromEntries(runtimeLaneNames.map(n=>[n,"NOT_CONNECTED"]));
 const install=(names,build)=>{
  try{
   const result=build();
   for(const n of names)need(result[n]&&typeof result[n].tick==="function"&&int(result[n].intervalMs,1,2147483647),"LANE_CONFIG");
   for(const n of names){lanes[n]=result[n];readiness[n]="ASSEMBLED_NOT_COMMISSIONED";}
  }catch{for(const n of names)readiness[n]="CONFIGURATION_HELD";}
 };
 if(source!==undefined)install(["SOURCE"],()=>{
  const runtime=source.outcomeSink===undefined?source.runtime:{...source.runtime,recordOutcomeOnce:createProductionHttpOutcomeSink({...source.outcomeSink,kind:"SOURCE"})};
  return {SOURCE:createProductionSourceLane({...source,runtime,signal})};
 });
 // Construction faults in either nonpaid worker must not disable its peer.
 if(prepare!==undefined)install(["PREPARE"],()=>createProductionPreLanes({...prepare,signal},["PREPARE"]));
 if(pre!==undefined)install(["PRE"],()=>createProductionPreLanes({...pre,signal},["PRE"]));
 // Same supervisor; optional review cannot gate paid SOURCE or base PRE.
 if(preReview!==undefined)install(["PRE_REVIEW"],()=>({PRE_REVIEW:{intervalMs:preReview.intervalMs,tick:preReview.createTick(signal)}}));
 // Independent NOAA/ADS-B producers remain owner-supplied reviewed adapters.
 // This runtime only connects their already-reviewed bounded tick; it does not
 // fetch a source, mint rights, add a DB role, or make optional evidence a PRE gate.
 const optionalEnrichment=(name,x)=>{
  need(x&&typeof x==="object"&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype&&
   Object.keys(x).sort().join("|")==="createTick|intervalMs"&&
   int(x.intervalMs,1,2147483647)&&typeof x.createTick==="function","OPTIONAL_ENRICHMENT_CONFIG");
  const tick=x.createTick(signal);need(typeof tick==="function","OPTIONAL_ENRICHMENT_TICK");
  return {[name]:Object.freeze({intervalMs:x.intervalMs,tick})};
 };
 if(weather!==undefined)install(["WEATHER"],()=>optionalEnrichment("WEATHER",weather));
 if(adsb!==undefined)install(["ADS_B"],()=>optionalEnrichment("ADS_B",adsb));
 // Optional signed association and settled POST review run independently.
 // These lanes publish only verified signed proofs to existing temporary
 // storage; neither can veto independently eligible base PRE or SOURCE.
 if(preAttestation!==undefined)install(["PRE_ATTEST"],()=>({PRE_ATTEST:{intervalMs:preAttestation.intervalMs,tick:preAttestation.createTick(signal)}}));
 if(postReview!==undefined)install(["POST_REVIEW"],()=>({POST_REVIEW:{intervalMs:postReview.intervalMs,tick:postReview.createTick(signal)}}));
 if(post!==undefined)install(["POST_ACQUIRE"],()=>{
  const recordOutcomeOnce=post.outcomeSink===undefined?post.recordOutcomeOnce:createProductionHttpOutcomeSink({...post.outcomeSink,kind:"POST"});
  const readReviewedRoutes=post.routeArchive===undefined?post.readReviewedRoutes:createProductionDetachedPostRouteReader({...post.routeArchive,githubRunId:post.githubRunId,mode:"ACQUIRE"});
  return {POST_ACQUIRE:createProductionDetachedPostLane({...post,recordOutcomeOnce,readReviewedRoutes,signal})};
 });
 if(postRecovery!==undefined)install(["POST_RECOVER"],()=>{
  // One original protected owner reader or one existing archive constructor.
  // Never silently shadow a second claimed source of signed POST authority.
  need((postRecovery.routeArchive===undefined)!==(postRecovery.readReviewedRoutes===undefined),
   "POST_RECOVERY_ROUTE_SOURCE");
  const readReviewedRoutes=postRecovery.routeArchive===undefined?
   postRecovery.readReviewedRoutes:createProductionDetachedPostRouteReader({...postRecovery.routeArchive,mode:"RECOVER"});
  return {POST_RECOVER:createProductionDetachedPostRecoveryLane({...postRecovery,readReviewedRoutes,signal})};
 });
 if(postSettlement!==undefined)install(["POST_SETTLE"],()=>({POST_SETTLE:createProductionConditionalSettlementLane({...postSettlement,signal})}));
 // Primary and private are intentionally separate here, including when
 // one has no credentials, invalid policy, or an uncommissioned role.
 for(const [key,name] of [["primary","PRIMARY_RETENTION"],["private","PRIVATE_RETENTION"]]){
  const c=retention?.[key];if(c===undefined)continue;
  install([name],()=>({[name]:Object.freeze({intervalMs:c.intervalMs,tick:createProductionRetentionTick({...c,lane:key,signal})})}));
 }
 // The distinct existing restricted Phase 7 reader/writer and catalog proof
 // are supplied by the protected owner. Verify-only does not even open a
 // writer; due-only mutation uses the existing bounded SQL and readback.
 if(retention&&Object.hasOwn(retention,"research")&&retention.research!==undefined)install(["RESEARCH_RETENTION"],()=>{
  const x=retention.research,writing=x?.mode==="APPLY_DUE_ONLY";
  need(x&&["VERIFY_ONLY","APPLY_DUE_ONLY"].includes(x.mode)&&
   typeof x.reader?.connect==="function"&&
   (writing?typeof x.writer?.connect==="function"&&x.writer!==x.reader:x.writer===undefined)&&
   typeof x.assertCommissioned==="function"&&
   int(x.limit,1,1000)&&int(x.maxBatches,1,8)&&int(x.maxDurationMs,1,180000),
   "RESEARCH_EXPIRY_CONFIG");
  return {RESEARCH_RETENTION:Object.freeze({intervalMs:x.intervalMs,tick:async()=>{
   if(signal.aborted)return {status:"P7_EXPIRY_STOPPED",providerCalls:0};
   let commissioned=false;
   try{commissioned=await x.assertCommissioned()===true}catch{/* refusal */}
   if(!commissioned||signal.aborted)return {status:"P7_EXPIRY_COMMISSIONING_REQUIRED",providerCalls:0};
   const result=await runP7ExpiryOnce(x.reader,writing?x.writer:undefined,x.mode,{
    signal,limit:x.limit,maxBatches:x.maxBatches,maxDurationMs:x.maxDurationMs
   });
   const a=result.after,dueCount=a?.dueLinks+a?.dueBundles+a?.dueFragments;
   need(Number.isSafeInteger(dueCount)&&dueCount>=0,"RESEARCH_EXPIRY_READBACK_COUNT");
   // A verified read-only census with due inventory is not successful
   // deletion. Expose only aggregate counts, not restricted row IDs.
   return Object.freeze({...result,dueCount});
  }})};
 });
 return Object.freeze({lanes:Object.freeze(lanes),readiness:Object.freeze(readiness),configuredCore:[...core].filter(n=>Object.hasOwn(lanes,n)).length,coreExpected:core.size,releaseReady:false});
}
const statusSafe=x=>typeof x==="string"&&/^[A-Z][A-Z0-9_]{0,95}$/.test(x);
// Reports contain only status, whitelisted counters and bounded outcome
// categories. No untrusted error text, bytes, request IDs or flight identity.
export function summarizeRuntimeResult(lane,result){
 need(runtimeLaneNames.includes(lane),"REPORT_LANE");
 result=snapshotReportTelemetry(result);
 const safe={lane,status:statusSafe(result?.status)?result.status:"UNVERIFIED_RESULT"};
 for(const k of ["selected","processed","verified","issued","published","insertAttempts","verifiedInserts","alreadyVerified","notDue","removed","batches","dueCount","hardOverdue","initialHardOverdue","foreignHardOverdue","dueCandidates","authenticated","unverified","unavailableDays","heldShards","conflicts","readyToDispatch","waitingForPacing","pacingDeferred","invalidPacing","newlyRegistered","alreadyRegistered","claimed","unstartedClaims","unresolvedSelections","unstartedPublications","rosterRejected","rosterHeldShards","rosterConflictingMembers","rosterHeldDomains","rosterElapsedOrExpired","rosterDeferredShards","rosterDeferredMembers","rosterUnavailableDays","rosterDeferredDays","rosterSelectedDays","rosterSelectedShards","deletedLinks","deletedBundles","deletedFragments","memberHeld","conflictingMembers","duplicate","acknowledgedInCurrentScan","unacknowledgedOutcomes","rejected","deferred","pendingExactReadback","captured","expired","pending","locallyHeld","reconciled","invalid","recoveredCaptures","verifiedHttpReceipts","pendingReadback","nextWakeMs","http200Observed","providerCalls","databaseWrites","t24WitnessVerified","queueAcknowledged","verifiedWithoutQueueAck","optionalSupplementalReaderUnavailable","optionalSupplementalSourceFailures","pagesScanned","evidenceReady","eligible","excluded","elapsed","missing","elapsedMs"]){
  if(Number.isSafeInteger(result?.[k])&&result[k]>=0)safe[k]=result[k];
 }
 // The actual PRE/PREPARE hold categories survive hosted numeric masking.
 if(["PRE","PREPARE"].includes(lane)){
  const codes=validatedRosterReconciliationCodes(result?.rosterReconciliationCodes);
  if(codes)safe.rosterReconciliationCodes=codes;
 }
 // Advisory research-expiry telemetry is not admission or deadline proof.
 // Preserve the measured flag only when consistent with the producer's
 // shared threshold; reject malformed values and unrelated lane claims.
 if(lane==="RESEARCH_RETENTION"&&Number.isSafeInteger(safe.elapsedMs)&&
  typeof result.softBudgetExceeded==="boolean"&&result.softBudgetExceeded===(safe.elapsedMs>P7_EXPIRY_SOFT_BUDGET_MS))
  safe.softBudgetExceeded=result.softBudgetExceeded;
 // Emit complete and consistent redacted operational slot coverage only.
 const coverageKeys=["snapshotVectorVerifiedRows","snapshotObservedFeatureSlots","snapshotMissingFeatureSlots","snapshotVectorUnreportedRows"];
 if(Number.isSafeInteger(result?.verified)&&result.verified>=0&&result.verified<=288&&coverageKeys.every(k=>Number.isSafeInteger(result[k])&&result[k]>=0)&&
  result.snapshotVectorVerifiedRows+result.snapshotVectorUnreportedRows===result.verified&&
  result.snapshotObservedFeatureSlots+result.snapshotMissingFeatureSlots===16*result.snapshotVectorVerifiedRows){
  for(const k of coverageKeys)safe[k]=result[k];
  // Ephemeral signed issue-time source-version pins were reconciled with
  // the independently committed snapshot; no source IDs or raw values.
  const proofRows=result.selectedSourceVersionReadbackRows,
   proofSlots=result.selectedSourceVersionObservedSlots;
  if(Number.isSafeInteger(proofRows)&&Number.isSafeInteger(proofSlots)&&
   proofRows>=0&&proofRows<=result.snapshotVectorVerifiedRows&&
   proofSlots>=0&&proofSlots<=result.snapshotObservedFeatureSlots&&
   proofSlots<=16*proofRows){
   safe.selectedSourceVersionReadbackRows=proofRows;
   safe.selectedSourceVersionObservedSlots=proofSlots;
  }
 }
 for(const k of ["deadlineEvidenceHold","predeadlineUnproven","executionAdmissionHold","scientificPreVerified","deletionStopUnresolved"])if(typeof result?.[k]==="boolean")safe[k]=result[k];
 // Three independently reviewed PRE horizons are ordinary bounded
 // *aggregate counters*, not member identities or authority. Emit only
 // these literal keys and values after own-data-descriptor validation.
 // A forged nested getter/Proxy cannot inject source bytes into reporting.
 try{
  const x=result?.horizonCounts,h=["T-24h","T-6h","T-90m"],
   fields=["claimed","processed","verified","unstartedClaims","t24WitnessVerified"];
  if(x&&typeof x==="object"&&!Array.isArray(x)&&
   [Object.prototype,null].includes(Object.getPrototypeOf(x))){
   const d=Object.getOwnPropertyDescriptors(x),keys=Reflect.ownKeys(d),out={};
   if(keys.length===h.length&&h.every(k=>keys.includes(k)&&
      d[k].enumerable&&Object.hasOwn(d[k],"value"))){
    for(const key of h){
     const v=d[key].value;
     if(!v||typeof v!=="object"||Array.isArray(v)||
      ![Object.prototype,null].includes(Object.getPrototypeOf(v)))throw Error("HORIZON_REPORT_SHAPE");
     const t=Object.getOwnPropertyDescriptors(v),names=Reflect.ownKeys(t);
     if(names.length!==fields.length||!fields.every(k=>names.includes(k)&&
      t[k].enumerable&&Object.hasOwn(t[k],"value")&&
      Number.isSafeInteger(t[k].value)&&t[k].value>=0&&t[k].value<=288))
      throw Error("HORIZON_REPORT_COUNTS");
     out[key]=Object.freeze(Object.fromEntries(fields.map(k=>[k,t[k].value])));
    }
    safe.horizonCounts=Object.freeze(out);
   }
  }
 }catch{/* optional telemetry never alters a scientific result */}
 // Retained readback coverage by the five source families. No actual flight,
 // provenance token or raw value ever enters a public operator report.
 try{
  const raw=result?.sourceFamilyCoverage,names=Object.keys(PRE_SOURCE_SLOT_COUNTS),
   rows=result?.sourceFamilyCoverageReportedRows,unreported=result?.sourceFamilyCoverageUnreportedRows;
  if(raw&&safe.snapshotVectorVerifiedRows!==undefined&&
   Number.isSafeInteger(rows)&&rows>=0&&rows<=288&&
   Number.isSafeInteger(unreported)&&unreported>=0&&
   rows+unreported===safe.snapshotVectorVerifiedRows&&
   [Object.prototype,null].includes(Object.getPrototypeOf(raw))&&
   Reflect.ownKeys(raw).length===names.length){
   const ds=Object.getOwnPropertyDescriptors(raw),out={};
   let observed=0,missing=0;
   for(const name of names){
    const d=ds[name],value=d?.value;
    if(!d?.enumerable||!Object.hasOwn(d,"value")||!value||typeof value!=="object"||
     ![Object.prototype,null].includes(Object.getPrototypeOf(value)))throw Error("SOURCE_COVERAGE_SHAPE");
    const fields=Object.getOwnPropertyDescriptors(value);
    if(Reflect.ownKeys(value).length!==2||
     !["observedSlots","missingSlots"].every(k=>fields[k]?.enumerable===true&&
      Object.hasOwn(fields[k],"value")&&Number.isSafeInteger(fields[k].value)&&
      fields[k].value>=0&&fields[k].value<=288*PRE_SOURCE_SLOT_COUNTS[name])||
     fields.observedSlots.value+fields.missingSlots.value!==rows*PRE_SOURCE_SLOT_COUNTS[name])
     throw Error("SOURCE_COVERAGE_COUNTS");
    out[name]=Object.freeze({observedSlots:fields.observedSlots.value,missingSlots:fields.missingSlots.value});
    observed+=fields.observedSlots.value;missing+=fields.missingSlots.value;
   }
   if(observed+missing!==16*rows||observed>safe.snapshotObservedFeatureSlots||
    missing>safe.snapshotMissingFeatureSlots)throw Error("SOURCE_COVERAGE_TOTAL");
   safe.sourceFamilyCoverageReportedRows=rows;
   safe.sourceFamilyCoverageUnreportedRows=unreported;
   safe.sourceFamilyCoverage=Object.freeze(out);
   // Only a fully reconciled family vector can report complete observed
   // 16-source-field coverage. This is still just bounded PRE readback:
   // external rights, eligible census and physical gate-out remain OPEN.
   const full=result.allSixteenSourceSlotsObservedAndReadbackRows;
   if(Number.isSafeInteger(full)&&full>=0&&
    Number.isSafeInteger(safe.selectedSourceVersionReadbackRows)&&
    full<=safe.selectedSourceVersionReadbackRows&&full<=rows&&
    full*16<=safe.selectedSourceVersionObservedSlots&&
    full*16<=safe.snapshotObservedFeatureSlots)
    safe.allSixteenSourceSlotsObservedAndReadbackRows=full;
  }
 }catch{/* Invalid optional counters do not modify source or PRE admission */}
 // Report only independent postcommit DB readback margins, per horizon.
 // An absent sample stays unknown and cannot become evidence of capacity.
 try{
  const raw=result?.readbackMarginsByHorizon,h=["T-24h","T-6h","T-90m"],
   fields=["samples","minimumCutoffMarginMs","minimumExpiryMarginMs"];
  if(raw&&safe.horizonCounts&&!Array.isArray(raw)&&
   [Object.prototype,null].includes(Object.getPrototypeOf(raw))&&Reflect.ownKeys(raw).length===h.length){
   const ds=Object.getOwnPropertyDescriptors(raw),out={};
   for(const k of h){
    const d=ds[k],v=d?.value;
    if(!d?.enumerable||!Object.hasOwn(d,"value")||!v||Array.isArray(v)||
     ![Object.prototype,null].includes(Object.getPrototypeOf(v))||Reflect.ownKeys(v).length!==fields.length)
     throw Error("READBACK_MARGIN_SHAPE");
    const f=Object.getOwnPropertyDescriptors(v);
    if(!fields.every(n=>f[n]?.enumerable&&Object.hasOwn(f[n],"value")))throw Error("READBACK_MARGIN_SHAPE");
    const row=Object.fromEntries(fields.map(n=>[n,f[n].value]));
    if(!Number.isSafeInteger(row.samples)||row.samples<0||row.samples>safe.horizonCounts[k].verified||
     !["minimumCutoffMarginMs","minimumExpiryMarginMs"].every(n=>row.samples===0?row[n]===null:
      Number.isSafeInteger(row[n])&&row[n]>0))throw Error("READBACK_MARGIN_COUNTS");
    out[k]=Object.freeze(row);
   }
   safe.readbackMarginsByHorizon=Object.freeze(out);
  }
 }catch{/* optional telemetry cannot change admission or custody */}
 // Only output split feature coverage if every group is an exact bounded
 // own-data counter, the respective verified-horizon denominator is known,
 // and all sums agree with the independently read-back aggregate. Silence
 // here never changes the PRE scientific status or starts source I/O.
 try{
  const h=["T-24h","T-6h","T-90m"],f=["reportedRows","unreportedRows","observedSlots","missingSlots"];
  const raw=result?.featureCoverageByHorizon,meta=Object.getOwnPropertyDescriptors(raw??{});
  if(safe.horizonCounts&&coverageKeys.every(k=>Object.hasOwn(safe,k))&&
   raw&&[Object.prototype,null].includes(Object.getPrototypeOf(raw))&&
   Reflect.ownKeys(raw).length===h.length&&h.every(k=>meta[k]?.enumerable===true&&Object.hasOwn(meta[k],"value"))){
   const out={},total={reportedRows:0,unreportedRows:0,observedSlots:0,missingSlots:0};
   for(const horizon of h){
    const row=meta[horizon].value;
    if(!row||![Object.prototype,null].includes(Object.getPrototypeOf(row))||
     Reflect.ownKeys(row).length!==f.length)throw Error("PRE_COVERAGE_ROW");
    const ds=Object.getOwnPropertyDescriptors(row),v={};
    for(const k of f){
     if(!ds[k]?.enumerable||!Object.hasOwn(ds[k],"value")||
      !Number.isSafeInteger(ds[k].value)||ds[k].value<0||
      ds[k].value>(k.endsWith("Slots")?4608:288))throw Error("PRE_COVERAGE_COUNT");
     v[k]=ds[k].value;total[k]+=v[k];
    }
    if(v.reportedRows+v.unreportedRows!==safe.horizonCounts[horizon].verified||
     v.observedSlots+v.missingSlots!==16*v.reportedRows)throw Error("PRE_COVERAGE_HORIZON");
    out[horizon]=Object.freeze(v);
   }
   if(total.reportedRows>safe.snapshotVectorVerifiedRows||
    total.unreportedRows>safe.snapshotVectorUnreportedRows||
    total.observedSlots>safe.snapshotObservedFeatureSlots||
    total.missingSlots>safe.snapshotMissingFeatureSlots)throw Error("PRE_COVERAGE_AGGREGATE");
   safe.featureCoverageByHorizon=Object.freeze(out);
  }
 }catch{/* optional redacted breakdown never alters the scientific result */}
 // T6 is the independent physical-primary horizon; a fully observed T24
 // or T90 source row cannot be reported as full T6 source-readback parity.
 // Project only an exact, additive four-bucket report tied to the prior
 // authenticated full-source aggregate and individual PRE horizon counts.
 try{
  const names=["T-24h","T-6h","T-90m","UNATTRIBUTED"];
  const raw=result?.allSixteenSourceSlotsObservedAndReadbackRowsByHorizon;
  if(raw&&safe.allSixteenSourceSlotsObservedAndReadbackRows!==undefined&&
   safe.featureCoverageByHorizon&&safe.horizonCounts&&
   !Array.isArray(raw)&&[Object.prototype,null].includes(Object.getPrototypeOf(raw))){
   const ds=Object.getOwnPropertyDescriptors(raw),keys=Reflect.ownKeys(ds);
   if(keys.length!==names.length||!names.every(k=>keys.includes(k)))throw Error("FULL_SOURCE_HORIZON_SHAPE");
   let total=0,attributedVerified=0,attributedReported=0;
   const rows=Object.create(null);
   for(const k of names){
    const d=ds[k],n=d?.value;
    if(!d?.enumerable||!Object.hasOwn(d,"value")||
     !Number.isSafeInteger(n)||n<0||n>288)throw Error("FULL_SOURCE_HORIZON_VALUE");
    if(k!=="UNATTRIBUTED"){
     const reported=safe.featureCoverageByHorizon[k].reportedRows,
      observed=safe.featureCoverageByHorizon[k].observedSlots;
     if(n>reported||16*n>observed||n>safe.horizonCounts[k].verified)
      throw Error("FULL_SOURCE_HORIZON_DENOMINATOR");
     attributedVerified+=safe.horizonCounts[k].verified;
     attributedReported+=reported;
    }
    rows[k]=n;total+=n;
   }
   if(total!==safe.allSixteenSourceSlotsObservedAndReadbackRows||
    rows.UNATTRIBUTED>safe.snapshotVectorVerifiedRows-attributedReported||
    rows.UNATTRIBUTED>result.verified-attributedVerified)
    throw Error("FULL_SOURCE_HORIZON_AGGREGATE");
   safe.allSixteenSourceSlotsObservedAndReadbackRowsByHorizon=Object.freeze(rows);
  }
 }catch{/* invalid coverage counts cannot change PRE admission or custody */}
 // Observe optional-source availability *at T6*, not inferred from a
 // complete comparator/update or the combined global NOAA/ADS-B totals.
 // This is a read-only, bounded five-source report that never exposes
 // packet keys, flight identities or any source field values.
 try{
  const raw=result?.t6SourceFamilyCoverage,
   count=result?.t6SourceFamilyCoverageReportedRows,
   names=Object.keys(PRE_SOURCE_SLOT_COUNTS),
   h=safe.featureCoverageByHorizon?.["T-6h"],
   full=safe.allSixteenSourceSlotsObservedAndReadbackRowsByHorizon?.["T-6h"];
  if(raw&&h&&safe.sourceFamilyCoverage&&
   Number.isSafeInteger(full)&&Number.isSafeInteger(count)&&
   count>=0&&count<=h.reportedRows&&count<=288&&
   !Array.isArray(raw)&&[Object.prototype,null].includes(Object.getPrototypeOf(raw))){
   const ds=Object.getOwnPropertyDescriptors(raw),keys=Reflect.ownKeys(ds),
    families=Object.create(null);
   if(keys.length!==names.length||!names.every(k=>keys.includes(k))||
    full>count)throw Error("T6_SOURCE_FAMILY_ROWS");
   let observed=0,missing=0;
   for(const name of names){
    const d=ds[name],r=d?.value;
    if(!d?.enumerable||!Object.hasOwn(d,"value")||!r||
     typeof r!=="object"||Array.isArray(r)||
     ![Object.prototype,null].includes(Object.getPrototypeOf(r))||
     Reflect.ownKeys(r).length!==2)throw Error("T6_SOURCE_FAMILY_SHAPE");
    const v=Object.getOwnPropertyDescriptors(r);
    for(const k of ["observedSlots","missingSlots"])
     if(!v[k]?.enumerable||!Object.hasOwn(v[k],"value")||
      !Number.isSafeInteger(v[k].value)||v[k].value<0||
      v[k].value>count*PRE_SOURCE_SLOT_COUNTS[name]||
      v[k].value>safe.sourceFamilyCoverage[name][k])
      throw Error("T6_SOURCE_FAMILY_COUNTS");
    const o=v.observedSlots.value,m=v.missingSlots.value;
    if(o+m!==count*PRE_SOURCE_SLOT_COUNTS[name])
     throw Error("T6_SOURCE_FAMILY_SOURCE_SLOTS");
    families[name]=Object.freeze({observedSlots:o,missingSlots:m});
    observed+=o;missing+=m;
   }
   if(observed+missing!==16*count||observed>h.observedSlots||
    missing>h.missingSlots||16*full>observed)
    throw Error("T6_SOURCE_FAMILY_HORIZON");
   safe.t6SourceFamilyCoverageReportedRows=count;
   safe.t6SourceFamilyCoverage=Object.freeze(families);
  }
 }catch{/* optional diagnostics cannot veto independently admitted PRE */}
 if(result?.outcomes&&typeof result.outcomes==="object")safe.outcomes=Object.freeze(Object.fromEntries(Object.entries(result.outcomes).filter(([k,v])=>statusSafe(k)&&Number.isSafeInteger(v)&&v>=0).slice(0,64)));
 // A review diagnostic is optional, and may be accessor-backed, invalid
 // or forged by a partial peer. Its absence never replaces the real hold.
 const d=result&&typeof result==="object"?Object.getOwnPropertyDescriptor(result,"unverifiedStages"):null;
 const bounded=sanitizeReviewStageCounts(d&&Object.hasOwn(d,"value")?d.value:null,
  Number.isSafeInteger(result?.unverified)&&result.unverified>=0?result.unverified:Number.MAX_SAFE_INTEGER);
 if(bounded)safe.unverifiedStages=bounded;
 // Separate newly observed HTTP responses from read-only receipt recovery.
 // Never log bodies or arbitrary keys, and never classify HTTP 200 as an
 // observed original without its separate verified custody result.
 for(const k of ["non200HttpStatusCounts","recoveredNon200HttpStatusCounts"]){
  const counts=result?.[k];
  if(counts&&typeof counts==="object"&&!Array.isArray(counts))safe[k]=Object.freeze(Object.fromEntries(Object.entries(counts).filter(([code,n])=>/^[1-5][0-9]{2}$/.test(code)&&code!=="200"&&Number.isSafeInteger(n)&&n>=0)));
 }
 return Object.freeze(safe);
}
// Bounded process entrypoint for the existing protected owner. The outer
// owner supplies its actual deadline and has already admitted the invocation.
// A shutdown prevents new work; existing transactions finish their own
// clock/no-replay checks. No process.kill, forced cancellation, auto-restart,
// or fallback to another credential.
export async function runProductionCollector({configuration,signal,sessionDeadlineMs,report=()=>{},wait}){
 need(typeof signal?.aborted==="boolean"&&int(sessionDeadlineMs,1,2147483647)&&typeof report==="function","SESSION");
 // An already-cancelled protected invocation has not examined authority,
 // started custody or executed any lane. Never report a clean session stop
 // or an ordinary no-work tick for zero actual execution.
 if(signal.aborted)return Object.freeze({status:"RUNTIME_ABORTED_BEFORE_START_NO_WORK",readiness:Object.freeze(Object.fromEntries(runtimeLaneNames.map(n=>[n,"NOT_STARTED"]))),lanes:Object.freeze({}),releaseReady:false});
 const controller=new AbortController(),stop=()=>controller.abort();
 if(signal.aborted)stop();else signal.addEventListener("abort",stop,{once:true});
 const timeout=setTimeout(stop,sessionDeadlineMs);
 try{
  const plan=assembleProductionRuntime({...configuration,signal:controller.signal});
  // Only a selected independent, successfully assembled peer can keep
  // optional enrichment's failure from becoming a global collection hold.
  const independent=hasIndependentNonEnrichmentLane(plan.lanes);
  const configurationHeld=Object.entries(plan.readiness).some(([name,state])=>
   state==="CONFIGURATION_HELD"&&configurationHoldBlocks(name,plan.lanes));
  if(!Object.keys(plan.lanes).length)return {status:configurationHeld?"RUNTIME_CONFIGURATION_HELD_NO_ACTIVE_LANES":"NO_CONFIGURED_LANES",readiness:plan.readiness,releaseReady:false};
  const results=await runCollectorLanes({lanes:plan.lanes,signal:controller.signal,report:(n,v)=>report(summarizeRuntimeResult(n,v)),wait:wait??((ms,s)=>sleep(ms,undefined,{signal:s}))});
  const lanes=Object.fromEntries(Object.entries(results).map(([n,v])=>[n,summarizeRuntimeResult(n,v)]));
  const terminal=Object.entries(lanes).filter(([name])=>!independent||!optionalEnrichmentLane(name)).map(([,v])=>v),
   deadlineEvidenceHold=terminal.some(v=>v.deadlineEvidenceHold===true),
   predeadlineUnproven=terminal.some(v=>v.predeadlineUnproven===true),
   executionAdmissionHold=terminal.some(v=>v.executionAdmissionHold===true);
  // Full 'lanes' and 'readiness' still expose every optional failure; this
  // affects only the aggregate verdict for separately admitted peers.
  // A healthy independent lane may finish while another requested lane was
  // never assembled. Keep its verified progress, but never report the whole
  // requested runtime as a clean stop when configuration was rejected.
  return Object.freeze({status:terminal.some(v=>v.status!=="LANE_STOPPED")?"RUNTIME_LANE_RECONCILIATION_REQUIRED":deadlineEvidenceHold||predeadlineUnproven?"RUNTIME_SESSION_STOPPED_WITH_RETENTION_INCIDENT":configurationHeld?"RUNTIME_SESSION_STOPPED_WITH_CONFIGURATION_HOLD":executionAdmissionHold?"RUNTIME_SESSION_STOPPED_WITH_EXECUTION_HOLD":"RUNTIME_SESSION_STOPPED",...(deadlineEvidenceHold?{deadlineEvidenceHold}:{}),...(predeadlineUnproven?{predeadlineUnproven}:{}),...(executionAdmissionHold?{executionAdmissionHold}:{}),readiness:plan.readiness,lanes,releaseReady:false});
 }finally{clearTimeout(timeout);signal.removeEventListener("abort",stop)}
}
