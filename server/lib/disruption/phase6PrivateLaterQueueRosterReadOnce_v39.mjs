import {selectP5StandaloneProtocolForPermit} from "./phase5StandaloneLaterPreWithoutT24Decision_v39.ts";
/**
 * Private signed LATER_PRE day shard -> exact existing C+D roster.
 * READ ONLY. No independent reviewer signature is manufactured: the
 * compatibility roster digest is derived from the authenticated day-index
 * signature, registry SHA and packet-byte hashes. It is not a GO token.
 * The original publisher checked the external later-shard review; this
 * reader does NOT claim to reverify the original (not stored) review wire.
 */
import {createHash} from "node:crypto";
import {P5_CD_V0087_OFFSETS_MS,P5_CD_PRE_COMMIT_MARGIN_MS,p5CdPreRoutingWindowMs} from "./phase5CdDurableQueueClient_v39.ts";
import {readP6StoredPrivateReviewOnce} from "./phase6StoredPrivateReviewReadOnce_v39.mjs";
import {hydrateP6DayEpochFullRegistriesReadOnly} from "./phase6DayEpochFullRegistryReadOnce_v39.mjs";
import {inspectP6DayEpochExistingShardSemanticsNoGo} from "./phase6DayEpochOriginalSemanticHandoff_v39.mjs";
import {hydrateP5PrivateLaterPreFromPg16ReadOnly} from "./phase5Phase6Pg16PrivateLaterPreHydrator_v39.ts";
import {verifyP5CdFrozenRoster} from "./phase5CdGithubBoundedPreTick_v39.ts";
import {preflightP5Stage14ReviewedPermitV39} from "./phase5V0079SingleBoundFlightPreWriter_v39.ts";
const SHA=/^[a-f0-9]{64}$/,CODE=/^[a-f0-9]{40}$/;
const hold=s=>{throw Error("HOLD_P6_PRIVATE_LATER_QUEUE_ROSTER_"+s);};
const hash=b=>createHash("sha256").update(b).digest("hex");
const utc=x=>{
 if(typeof x!=="string"||!Number.isFinite(Date.parse(x))||new Date(x).toISOString()!==x)hold("INVALID_CLOCK");
 return Date.parse(x);
};
function trustPolicyCheck(trust,policy){
 if(policy?.independentLaterQueueTransportProjectionApproved!==true||
    policy.existingPaidDispatchApproved!==false||
    trust?.independentStudyTrustPinsApproved!==true||
    !CODE.test(trust.reviewedCodeSha??"")||
    ![trust.manifestSha256,trust.rightsSha256,trust.calendarSha256,trust.releaseSha256].every(x=>SHA.test(x??""))||
    (policy.independentlyApprovedStandaloneProtocolSha256!==undefined&&
     !SHA.test(policy.independentlyApprovedStandaloneProtocolSha256))||
    (policy.conditionalPreScope!==undefined&&(!SHA.test(policy.conditionalPreScope?.protocolSha256??"")||!SHA.test(policy.conditionalPreScope?.externalContentUseReviewSha256??""))))
  hold("NO_EXACT_INDEPENDENT_PROJECTION_SCOPE");
}
function selectorCheck(s,trust,policy){
 trustPolicyCheck(trust,policy);
 if(!Number.isSafeInteger(s?.runDayIndex)||s.runDayIndex<1||s.runDayIndex>31||
    !Number.isSafeInteger(s.indexRevision)||s.indexRevision<1||s.indexRevision>1024||
    !Number.isSafeInteger(s.shardIndex)||s.shardIndex<1||s.shardIndex>100000||
    !SHA.test(s.indexSha256??"")||!SHA.test(s.laterRegistrySha256??""))
  hold("NO_EXACT_INDEPENDENT_PROJECTION_SCOPE");
}
export function selectP6PrivateLaterQueueShard(index,selector,trust,policy){
 return selectP6PrivateLaterQueueShardInternal(index,selector,trust,policy,false);
}
// Only the private current-day planner can reuse its own complete semantic
// audit of the exact same invocation-local authenticated index.
function selectP6PrivateLaterQueueShardInternal(index,selector,trust,policy,semanticAuditComplete){
 selectorCheck(selector,trust,policy);
 const sum=index?.redactedSummary,signed=index?.privateParsedIndex;
 if(sum?.status!=="SIGNED_DAY_EPOCH_FULL_REGISTRY_READONLY_NO_DISPATCH"||
    sum.indexSha256!==selector.indexSha256||sum.indexRevision!==selector.indexRevision||
    sum.runDayIndex!==selector.runDayIndex||sum.externalEd25519ReviewerVerified!==true||
    sum.restrictedPrivatePg16ReaderVerified!==true||sum.providerCalls!==0||
    sum.databaseWrites!==0||sum.phase6PaidGo!==false||
    !Buffer.isBuffer(index.privateCurrentIndexBytes)||hash(index.privateCurrentIndexBytes)!==selector.indexSha256||
    signed?.reviewedCodeSha!==trust.reviewedCodeSha||signed.manifestSha256!==trust.manifestSha256||
    signed.calendarSha256!==trust.calendarSha256||signed.reviewedReleaseSha256!==trust.releaseSha256||
    signed.reviewedRightsSha256!==trust.rightsSha256)
  hold("WRONG_AUTHENTICATED_DAY_STUDY");
 // Existing semantic validator checks duplicates across the entire signed day,
 // not merely the selected shard. It also validates the exact prior revision.
 if(!semanticAuditComplete)inspectP6DayEpochExistingShardSemanticsNoGo(index);
 const hits=signed.entries.filter(e=>e.lane==="LATER_PRE"&&e.shardIndex===selector.shardIndex);
 if(hits.length!==1||hits[0].fileSha256!==selector.laterRegistrySha256)
  hold("EXACT_LATER_SHARD_NOT_FOUND");
 const later=hits[0],sources=signed.entries.filter(e=>e.lane==="SOURCE"&&
  e.filePath===later.sourceRegistryFilePath&&e.fileSha256===later.sourceRegistrySha256);
 if(sources.length!==1||utc(sum.observedDbClockUtc)>=utc(later.hardLatestUtc))
  hold("SOURCE_LINK_OR_SHARD_WINDOW_EXPIRED");
 return {later,source:sources[0]};
}
export function projectP6VerifiedLaterQueueRoster({index,hydrated,selector,trust,policy}){
 // Standalone callers still undergo the complete exact day semantic audit.
 return projectAuthenticatedP6LaterQueueRoster({index,hydrated,selector,trust,policy},
  selectP6PrivateLaterQueueShard(index,selector,trust,policy));
}
// Internal-only reuse of the exact selection from the same authenticated
// day. The asynchronous packet hydrator receives scalar pins, not this
// private index or selection. All returned registry/packet/clock checks
// and the independent claim-time verification remain in force.
function projectAuthenticatedP6LaterQueueRoster({index,hydrated,selector,trust,policy},{later,source},allowElapsedForBatch=false){
 const v=hydrated?.verified,z=hydrated?.redactedSummary;
 if(hydrated?.schema!=="v39.phase5.phase6-pg16-private-later-hydration.v1"||
    z?.privateReaderRoleVerified!==true||z.providerCalls!==0||z.databaseWrites!==0||
    z.githubDispatches!==0||z.phase6PaidGoGranted!==false||
    v?.registryFilePath!==later.filePath||v.registrySha256!==later.fileSha256||
    v.sourceDayRegistrySha256!==source.fileSha256||v.runDayIndex!==selector.runDayIndex||
    v.shardIndex!==selector.shardIndex||v.manifestSha256!==trust.manifestSha256||
    v.approvedCodeSha!==trust.reviewedCodeSha||!Array.isArray(v.entries)||
    v.entries.length<1||v.entries.length>96)
  hold("WRONG_VERIFIED_PRIVATE_LATER_REGISTRY");
 const now=utc(hydrated.observedDbClockUtc),before=utc(index.redactedSummary.observedDbClockUtc);
 if(now<before||now-before>120000||(!allowElapsedForBatch&&now>=utc(later.hardLatestUtc)))
  hold("SHARD_CLOCK_EXPIRED_OR_DRIFTED");
 // Rebind the exact hydrated packet bytes to the registry authenticated by
 // the upstream day signature; do not trust a caller-supplied queue roster.
 const registryBytes=index.getFrozen(later.filePath);
 const registry=JSON.parse(registryBytes.toString("utf8"));
 if(hash(registryBytes)!==later.fileSha256||registry.entries.length!==v.entries.length)
  hold("REGISTRY_BYTES_DRIFT");
 const entries=v.entries.map((x,i)=>{
  const e=registry.entries[i];
  if(!e||e.filePath!==x.filePath||e.expectedPacketSha256!==x.packetSha256||
     !Buffer.isBuffer(x.bytes)||hash(x.bytes)!==e.expectedPacketSha256)
   hold("PACKET_BYTES_OUTSIDE_SIGNED_REGISTRY");
  return {filePath:x.filePath,packetSha256:x.packetSha256,bytes:Buffer.from(x.bytes)};
 });
 const roster={schema:"v39.phase5.cd-existing-signed-pre-packet-roster.v1",
  reviewedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,
  rightsSha256:trust.rightsSha256,entries:entries.map(({filePath,packetSha256})=>({filePath,packetSha256}))};
 const rosterBytes=Buffer.from(JSON.stringify(roster)),rosterSha256=hash(rosterBytes);
 // Compatibility-only projection. This is not an independently signed
 // roster digest, and not a call to the actual protected release gate.
 const packets=verifyP5CdFrozenRoster(rosterBytes,roster,entries,{
  approvedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,
  rightsSha256:trust.rightsSha256,rosterSha256,
  releaseMode:"PHASE6_APPROVED",conditionalPreScope:policy.conditionalPreScope,
  independentlyApprovedStandaloneProtocolSha256:policy.independentlyApprovedStandaloneProtocolSha256
 });
 let nearCutoffCount=0,expiredCutoffCount=0,standaloneCount=0;
 for(const {permit} of packets.values()){
  preflightP5Stage14ReviewedPermitV39(permit,selectP5StandaloneProtocolForPermit(permit,policy));
  const cutoff=utc(permit.selectedTNativeUtc)-P5_CD_V0087_OFFSETS_MS[permit.horizon];
  if(cutoff>utc(later.hardLatestUtc)||cutoff<=utc(later.notBeforeUtc))
   hold("NATIVE_CUTOFF_OUTSIDE_SIGNED_SHARD_WINDOW");
  if(cutoff<=now+P5_CD_PRE_COMMIT_MARGIN_MS)expiredCutoffCount++;
  else if(cutoff<=now+p5CdPreRoutingWindowMs(permit.horizon,trust.manifestSha256,policy.prospectiveTimingPolicy))nearCutoffCount++;
  if(permit.reviewedStandaloneLaterNoT24)standaloneCount++;
 }
 // The internal batch may account for a fully elapsed, still lawfully
 // retained and completely authenticated shard. It must not be returned
 // as an actionable roster. All registry/permit checks above still run.
 if(now>=utc(later.hardLatestUtc)&&expiredCutoffCount!==packets.size)
  hold("SHARD_CLOCK_EXPIRED_OR_DRIFTED");
 const out={status:"VERIFIED_PRIVATE_LATER_QUEUE_ROSTER_PROJECTION_NO_GO",
  day:selector.runDayIndex,revision:selector.indexRevision,shard:selector.shardIndex,
  signedIndexSha256:selector.indexSha256,signedLaterRegistrySha256:later.fileSha256,
  derivedCompatibilityRosterSha256:rosterSha256,packetCount:packets.size,nearCutoffCount,
  expiredCutoffCount,standaloneCount,observedDbClockUtc:hydrated.observedDbClockUtc,
  independentlySignedDerivedRoster:false,originalLaterReviewWireReverified:false,
  databaseWrites:0,providerCalls:0,queueClaims:0,tasksEnqueued:0,phase6PaidGo:false};
 Object.defineProperties(out,{privateRosterBytes:{value:rosterBytes,enumerable:false},
  privateEntries:{value:entries,enumerable:false}});
 return Object.freeze(out);
}
export async function readP6PrivateLaterQueueRoster({client,trust,selector,policy,refreshCurrentRevision=false}){
 selectorCheck(selector,trust,policy);
 if(typeof refreshCurrentRevision!=="boolean")hold("INVALID_CURRENT_REFRESH_MODE");
 const scope={privateStoredReviewReadOnlyApproved:true,existingPaidDispatchApproved:false};
 // An append-safe refresh already obtains the exact authenticated current
 // review from restricted storage. Reuse it within this call, rather than
 // fetching the same wire a second time. No caller-supplied review accepted.
 const review=await readP6StoredPrivateReviewOnce({client,trust,scope,selector:refreshCurrentRevision?
  {kind:"CURRENT_DAY",runDayIndex:selector.runDayIndex}:
  {kind:"EXACT_DAY",runDayIndex:selector.runDayIndex,indexRevision:selector.indexRevision,indexSha256:selector.indexSha256}});
 if(refreshCurrentRevision){
  const pins=review.pins,rev=pins.expectedIndexRevision,sha=pins.expectedIndexSha256;
  if(pins.expectedRunDayIndex!==selector.runDayIndex||!Number.isSafeInteger(rev)||rev<selector.indexRevision||
     rev>1024||!SHA.test(sha??"")||(rev===selector.indexRevision&&sha!==selector.indexSha256))
   hold("CURRENT_SIGNED_DAY_ROLLBACK_OR_IDENTITY_DRIFT");
  selector={...selector,indexRevision:rev,indexSha256:sha};
 }
 // Full reader still verifies the signature and actual current revision in
 // its own transaction; later packet hydration retains independent clocks.
 const index=await hydrateP6DayEpochFullRegistriesReadOnly({client,pins:review.pins,wire:review.wire,
  publicKeyPem:review.publicKeyPem,scope:{privateDayRegistryReadOnlyApproved:true,
   existingPaidDispatchApproved:false,requireCurrentRevisionForPlanning:true}});
 return hydrateP6LaterQueueRosterFromAuthenticatedDay({client,trust,selector,policy,review,index});
}
// Private to this module: neither a caller-supplied index nor a projection
// is a capability. The two callers below obtained the actual restricted
// signed review and full current-day index in this same invocation.
async function hydrateP6LaterQueueRosterFromAuthenticatedDay({client,trust,selector,policy,review,index},semanticAuditComplete=false,allowElapsedForBatch=false){
 const {later,source}=selectP6PrivateLaterQueueShardInternal(index,selector,trust,policy,semanticAuditComplete);
 const hydrated=await hydrateP5PrivateLaterPreFromPg16ReadOnly(client,{
  registryFilePath:later.filePath,expectedRegistrySha256:later.fileSha256,
  expectedSourceRegistryPath:source.filePath,expectedSourceDayRegistrySha256:source.fileSha256,
  expectedSourceReviewEvidenceSha256:source.reviewEvidenceSha256,
  expectedLaterReviewEvidenceSha256:later.reviewEvidenceSha256,
  expectedManifestSha256:trust.manifestSha256,expectedApprovedMainSha:trust.reviewedCodeSha,
  expectedRunDayIndex:selector.runDayIndex,expectedReleaseSha256:trust.releaseSha256,
  expectedRightsSha256:trust.rightsSha256,expectedPrivateSessionLogin:trust.expectedReaderSessionLogin,
  privateReadOnlyApproved:true,paidProviderCallsAllowed:false,
  ...(policy.conditionalPreScope?{conditionalPreScope:policy.conditionalPreScope}:{}),
  independentlyApprovedStandaloneProtocolSha256:policy.independentlyApprovedStandaloneProtocolSha256});
 if(utc(hydrated.observedDbClockUtc)>=utc(review.wire.review.validUntilUtc)||
    utc(hydrated.observedDbClockUtc)>=utc(review.wire.review.retentionNotAfterUtc))
  hold("DAY_SIGNATURE_EXPIRED_DURING_HYDRATION");
 return projectAuthenticatedP6LaterQueueRoster({index,hydrated,selector,trust,policy},{later,source},allowElapsedForBatch);
}

/** Pure scheduling proposal only. The runtime below independently retrieves
 * and verifies the current signed index; do not use this as write admission. */
export function selectP6DueLaterQueueSelectors(index,trust,policy){
 trustPolicyCheck(trust,policy);
 const routed=inspectP6DayEpochExistingShardSemanticsNoGo(index);
 const signed=index.privateParsedIndex,sum=index.redactedSummary;
 if(signed.reviewedCodeSha!==trust.reviewedCodeSha||
    signed.manifestSha256!==trust.manifestSha256||
    signed.calendarSha256!==trust.calendarSha256||
    signed.reviewedReleaseSha256!==trust.releaseSha256||
    signed.reviewedRightsSha256!==trust.rightsSha256)
  hold("WRONG_AUTHENTICATED_DAY_STUDY");
 const lane=routed.redactedSummary.lanes.find(x=>x.lane==="LATER_PRE");
 const selectors=routed.privateRoutingCandidates.filter(x=>x.lane==="LATER_PRE").map(x=>{
  const selector={runDayIndex:x.runDayIndex,indexRevision:sum.indexRevision,
   indexSha256:sum.indexSha256,shardIndex:x.shardIndex,
   laterRegistrySha256:x.signedFrozenSha256,hardLatestUtc:x.hardLatestUtc};
  selectorCheck(selector,trust,policy);
  return Object.freeze(selector);
 });
 if(!lane||selectors.length!==lane.proposed||selectors.length>4)
  hold("DUE_LANE_COUNT_DRIFT");
 const out={due:lane.due,proposed:lane.proposed,deferred:lane.deferred,
  missed:lane.missed,notYetDue:lane.notYetDue,phase6PaidGo:false};
 // The original semantic audit validates EVERY index member and reports
 // the entire due count, although its routing output is limited to four.
 // Keep an in-memory private list for fair bounded enrollment, never
 // return it as public metadata or use it as write authority.
 const now=utc(sum.observedDbClockUtc);
 // Retain the exact already audited entry alongside its selector while
 // sorting. Do not rescan the entire signed index for every due shard.
 const dueEntries=signed.entries.filter(e=>e.lane==="LATER_PRE"&&
  utc(e.notBeforeUtc)<=now&&now<utc(e.hardLatestUtc)).map(e=>{
   const x={runDayIndex:e.runDayIndex,indexRevision:sum.indexRevision,
    indexSha256:sum.indexSha256,shardIndex:e.shardIndex,
    laterRegistrySha256:e.fileSha256,hardLatestUtc:e.hardLatestUtc};
   selectorCheck(x,trust,policy);
   return {entry:e,selector:Object.freeze(x)};
 }).sort((a,b)=>compareP6LaterSelectors(a.selector,b.selector));
 const all=dueEntries.map(x=>x.selector);
 if(all.length!==lane.due||all.length>1024||
    JSON.stringify(all.slice(0,4))!==JSON.stringify(selectors))
  hold("FULL_DUE_SET_OR_ORIGINAL_EDF_DRIFT");
 // PRE claims need the earliest *individual* native cutoff, not the
 // end of a whole 96-packet shard. A long shard may contain a much more
 // urgent flight than an apparently earlier-ending short shard.
 const nativeCandidates=dueEntries.map(({entry:e,selector})=>{
  const raw=index.getFrozen(e.filePath);
  if(!Buffer.isBuffer(raw)||hash(raw)!==selector.laterRegistrySha256)
   hold("NATIVE_PRE_PRIORITY_REGISTRY_SHA_DRIFT");
  const registry=JSON.parse(raw.toString("utf8"));
  if(!Array.isArray(registry.entries)||registry.entries.length<1||registry.entries.length>96)
   hold("NATIVE_PRE_PRIORITY_REGISTRY_BOUND");
  const cutoffs=registry.entries.map(f=>{
   const offset=["T-6h","T-90m"].includes(f.expectedHorizon)?P5_CD_V0087_OFFSETS_MS[f.expectedHorizon]:null;
   if(offset===null)hold("NATIVE_PRE_PRIORITY_WRONG_HORIZON");
   const c=utc(f.expectedSelectedTNativeUtc)-offset;
   if(c<=utc(e.notBeforeUtc)||c>utc(e.hardLatestUtc))
    hold("NATIVE_PRE_PRIORITY_OUTSIDE_SIGNED_WINDOW");
   return c;
  });
  // Retain the bounded list, not just the first cutoff; another day read
  // can advance the actual planning clock past an already examined member.
  return Object.freeze({selector,cutoffs:Object.freeze(cutoffs),
   horizons:Object.freeze(registry.entries.map(f=>f.expectedHorizon))});
 });
 Object.defineProperties(out,{
  privateSelectors:{value:Object.freeze(selectors),enumerable:false},
  privateAllDueSelectors:{value:Object.freeze(all),enumerable:false},
  privateNativePreCandidates:{value:Object.freeze(nativeCandidates),enumerable:false}
 });
 return Object.freeze(out);
}

function compareP6LaterSelectors(a,b){
 return utc(a.hardLatestUtc)-utc(b.hardLatestUtc)||
  a.runDayIndex-b.runDayIndex||a.shardIndex-b.shardIndex;
}
/**
 * Deterministic bounded fairness for restartable enrollment:
 * preserve strict EDF across distinct 10-minute deadline bands;
 * rotate equally urgent shards using actual PostgreSQL clock.
 * No persisted scheduler cursor, no claim/write authority; a missed
 * invocation can still mean missingness. Only signed current selectors
 * may be consumed by the real reauthentication below.
 */
export function chooseP6BoundedLaterEnrollmentSelectors(selectors,observedDbClockUtc){
 const now=utc(observedDbClockUtc);
 if(!Array.isArray(selectors)||selectors.length>2048)
  hold("UNBOUNDED_DUE_SELECTION");
 const all=selectors.slice().sort(compareP6LaterSelectors),seen=new Set(),groups=new Map();
 for(const x of all){
  const key=x.runDayIndex+":"+x.shardIndex;
  const end=utc(x.hardLatestUtc);
  if(end<=now)continue;
  if(seen.has(key))hold("DUPLICATE_DUE_SHARD");
  seen.add(key);
  const band=Math.floor(end/600000);
  const list=groups.get(band)??[];list.push(x);groups.set(band,list);
 }
 const picked=[];
 for(const list of groups.values()){
  const remaining=4-picked.length;
  if(remaining===0)break;
  if(list.length<=remaining)picked.push(...list);
  else{
   // Step one per 10-min DB-clock slot (not the number of available
   // slots, which can alias modulo list length). Equal-band order is
   // stable for the same signed current revision.
   const offset=Math.floor(now/600000)%list.length;
   for(let i=0;i<remaining;i++)picked.push(list[(offset+i)%list.length]);
  }
 }
 return picked.sort(compareP6LaterSelectors);
}
/** Exclude only shards whose authenticated original individual cutoffs have
 * all reached the existing enrollment fence. A shard's outer window may
 * remain open much longer than its final actual flight. Preserve the
 * existing four-shard bound, with EDF on each earliest live member.
 * This is read-only routing, not registration or new scientific authority. */
export function chooseP6BoundedProspectiveEnrollmentSelectors(candidates,observedDbClockUtc){
 const now=utc(observedDbClockUtc);
 if(!Array.isArray(candidates)||candidates.length>2048)
  hold("UNBOUNDED_DUE_SELECTION");
 const seen=new Set(),live=[];
 for(const x of candidates){
  const s=x?.selector,key=s?.runDayIndex+":"+s?.shardIndex;
  if(!s||seen.has(key)||!Array.isArray(x.cutoffs)||x.cutoffs.length<1||x.cutoffs.length>96||
     x.cutoffs.some(c=>!Number.isSafeInteger(c)||c>utc(s.hardLatestUtc)))
   hold("INVALID_OR_DUPLICATE_ENROLLMENT_SELECTION");
  seen.add(key);
  const remaining=x.cutoffs.filter(c=>c>now+P5_CD_PRE_COMMIT_MARGIN_MS);
  if(remaining.length)live.push({selector:s,first:Math.min(...remaining)});
 }
 // A shard's outer signed window can extend far beyond its earliest
 // eligible flight. Ordering by that outer window can consume all four
 // slots on later flights and permanently miss a genuinely urgent peer.
 // Keep EDF on actual authenticated individual cutoffs, and retain the
 // clock-based fairness only for equally urgent shards. The original
 // selectors, signatures, bounds and downstream fresh read are unchanged.
 const compare=(a,b)=>a.first-b.first||compareP6LaterSelectors(a.selector,b.selector);
 live.sort(compare);
 const picked=[];
 for(let i=0;i<live.length&&picked.length<4;){
  let j=i+1;while(j<live.length&&live[j].first===live[i].first)j++;
  const group=live.slice(i,j),remaining=4-picked.length;
  if(group.length<=remaining)picked.push(...group);
  else{
   // Rotate a whole available-capacity block, as in native PRE. A one-slot
   // step repeatedly re-reads overlapping peers under the same short cutoff.
   const offset=(Math.floor(now/600000)*remaining)%group.length;
   for(let k=0;k<remaining;k++)picked.push(group[(offset+k)%group.length]);
  }
  i=j;
 }
 return picked.sort(compare).map(x=>x.selector);
}
/** Urgent PRE differs from restartable enrollment. Match the verified
 * horizon-specific claim window + original 8-min lookahead; expired or far-future members cannot monopolize
 * four lanes. EDF on actual remaining signed per-flight cutoffs. No claim
 * or source evidence here; the original restricted packet reader and Stage14
 * are still invoked. A future unprocessed flight may remain missing if the
 * GitHub scheduler is late; no coverage guarantee or increased spend. */
export function chooseP6BoundedNativePreSelectors(candidates,observedDbClockUtc,timingPolicy=undefined,manifestSha256=undefined){
 const now=utc(observedDbClockUtc);
 if(!Array.isArray(candidates)||candidates.length>2048)
  hold("UNBOUNDED_NATIVE_PRE_SELECTION");
 const seen=new Set(),ranked=[];
 for(const x of candidates){
  const s=x?.selector,key=s?.runDayIndex+":"+s?.shardIndex;
  if(!s||seen.has(key)||!Array.isArray(x.cutoffs)||x.cutoffs.length<1||x.cutoffs.length>96||
     x.cutoffs.some(c=>!Number.isSafeInteger(c)||c>utc(s.hardLatestUtc)))
   hold("INVALID_OR_DUPLICATE_NATIVE_PRE_SELECTION");
  seen.add(key);
  if(timingPolicy!==undefined&&(!Array.isArray(x.horizons)||x.horizons.length!==x.cutoffs.length||
     x.horizons.some(h=>!["T-6h","T-90m"].includes(h))))
   hold("PROSPECTIVE_NATIVE_PRE_HORIZON_DRIFT");
  const eligible=x.cutoffs.filter((c,i)=>c>now+P5_CD_PRE_COMMIT_MARGIN_MS&&
   c<=now+p5CdPreRoutingWindowMs(x.horizons?.[i]??"T-6h",manifestSha256,timingPolicy));
  if(eligible.length)ranked.push({selector:s,first:Math.min(...eligible)});
 }
 // EDF remains strict across different actual individual cutoffs.
 // When a tie exceeds the existing four-shard capacity, move a whole
 // available-slot block each authenticated ten-minute DB-clock tick.
 // A one-position step may leave avoidable gaps in a short routing window.
 const compare=(a,b)=>a.first-b.first||compareP6LaterSelectors(a.selector,b.selector);
 ranked.sort(compare);
 const picked=[];
 for(let i=0;i<ranked.length&&picked.length<4;){
  let j=i+1;while(j<ranked.length&&ranked[j].first===ranked[i].first)j++;
  const group=ranked.slice(i,j),remaining=4-picked.length;
  if(group.length<=remaining)picked.push(...group);
  else{
   const offset=(Math.floor(now/600000)*remaining)%group.length;
   for(let k=0;k<remaining;k++)picked.push(group[(offset+k)%group.length]);
  }
  i=j;
 }
 return picked.sort(compare).map(x=>x.selector);
}
/** Read at most two independently selected study days and four due shards
 * per invocation. No wall-clock inference of the study day, no GH checkout,
 * no queue writes, no paid dispatch. A revision change during re-read holds
 * rather than allowing the superseded route to execute. */
export async function readP6CurrentLaterQueueRosters({client,trust,policy,runDayIndices,selectionPurpose="ENROLLMENT"}){
 trustPolicyCheck(trust,policy);
 if(!["ENROLLMENT","PRE_EXECUTION"].includes(selectionPurpose))hold("UNKNOWN_SELECTION_PURPOSE");
 if(!Array.isArray(runDayIndices)||runDayIndices.length<1||runDayIndices.length>2||
    new Set(runDayIndices).size!==runDayIndices.length||
    runDayIndices.some(d=>!Number.isSafeInteger(d)||d<1||d>31))
  hold("INVALID_BOUNDED_STUDY_DAY_SELECTION");
 const scope={privateStoredReviewReadOnlyApproved:true,existingPaidDispatchApproved:false};
 const unavailable=[],nativeCandidates=[];
 const authenticatedDays=new Map();
 let due=0,missed=0,notYetDue=0,latestClock=null;
 for(const day of runDayIndices){
  let review;
  try{
   review=await readP6StoredPrivateReviewOnce({client,trust,scope,
    selector:{kind:"CURRENT_DAY",runDayIndex:day}});
  }catch(e){
   if(e?.message!=="HOLD_P6_STORED_REVIEW_CURRENT_DAY_NOT_PUBLISHED_OR_RETAINED")throw e;
   unavailable.push(day);continue;
  }
  // Local monotonic time controls reuse only, never scientific eligibility.
  // Capture before the real read so a slow read also consumes cache age.
  const readStartedAt=performance.now();
  const index=await hydrateP6DayEpochFullRegistriesReadOnly({client,pins:review.pins,
   wire:review.wire,publicKeyPem:review.publicKeyPem,
   scope:{privateDayRegistryReadOnlyApproved:true,
    existingPaidDispatchApproved:false,requireCurrentRevisionForPlanning:true}});
  if(index.redactedSummary.runDayIndex!==day||
     utc(index.redactedSummary.observedDbClockUtc)>=utc(review.wire.review.validUntilUtc)||
     utc(index.redactedSummary.observedDbClockUtc)>=utc(review.wire.review.retentionNotAfterUtc))
   hold("CURRENT_DAY_OR_REVIEW_EXPIRY_DRIFT");
  authenticatedDays.set(day,{review,index,readStartedAt});
  const plan=selectP6DueLaterQueueSelectors(index,trust,policy);
  due+=plan.due;missed+=plan.missed;notYetDue+=plan.notYetDue;
  nativeCandidates.push(...plan.privateNativePreCandidates);
  if(latestClock===null||utc(index.redactedSummary.observedDbClockUtc)>utc(latestClock))latestClock=index.redactedSummary.observedDbClockUtc;
 }
 const chosen=latestClock===null?[]:selectionPurpose==="PRE_EXECUTION"?
  chooseP6BoundedNativePreSelectors(nativeCandidates,latestClock,policy.prospectiveTimingPolicy,trust.manifestSha256):
  chooseP6BoundedProspectiveEnrollmentSelectors(nativeCandidates,latestClock);
 const rosters=[];
 let elapsedBeforeHydration=0,elapsedDuringHydration=0,lastPlanningClock=latestClock===null?null:utc(latestClock);
 // Preserve the existing per-shard current-head observation BEFORE
 // hydration, rather than adding a new post-hydration whole-batch gate.
 // Reauthenticate the small actual signed current review; unchanged
 // identity reuses verified bytes, a genuine append refreshes them.
 // Each selected shard independently reads its exact live SOURCE,
 // registry and packet bytes, role and fresh database clock.
 for(const planned of chosen){
  const day=authenticatedDays.get(planned.runDayIndex);
  if(!day)hold("MISSING_AUTHENTICATED_PLANNING_DAY");
  const prior=day.review,previous=day.index,summary=previous.redactedSummary;
  const fresh=await readP6StoredPrivateReviewOnce({client,trust,scope,
   selector:{kind:"CURRENT_DAY",runDayIndex:planned.runDayIndex}});
  const rev=fresh.pins.expectedIndexRevision,sha=fresh.pins.expectedIndexSha256;
  const advanced=rev>summary.indexRevision;
  if(fresh.pins.expectedRunDayIndex!==planned.runDayIndex||
     !Number.isSafeInteger(rev)||rev<summary.indexRevision||rev>1024||!SHA.test(sha??"")||
     (advanced?sha===summary.indexSha256:sha!==summary.indexSha256)||
     fresh.publicKeyPem!==prior.publicKeyPem||
     (!advanced&&(fresh.pins.expectedExternalReviewEvidenceSha256!==prior.pins.expectedExternalReviewEvidenceSha256||
      JSON.stringify(fresh.wire)!==JSON.stringify(prior.wire))))
   hold("CURRENT_PLANNING_DAY_CHANGED_BEFORE_SHARD_HYDRATION");
  const freshAt=utc(fresh.privateObservedDbClockUtc);
  if(freshAt<utc(summary.observedDbClockUtc)||freshAt<lastPlanningClock||
     freshAt>=utc(fresh.wire.review.validUntilUtc)||freshAt>=utc(fresh.wire.review.retentionNotAfterUtc))
   hold("CURRENT_PLANNING_DAY_CHANGED_BEFORE_SHARD_HYDRATION");
  lastPlanningClock=freshAt;
  const age=performance.now()-day.readStartedAt;
  // Same-revision fast path remains one full registry read. A newer signed
  // head may append an unrelated shard while we plan. Reuse the existing
  // current/prior verifier, then require the entire original prefix to be
  // unchanged. Never replace the selected registry or admit a new shard.
  if(advanced||!Number.isFinite(age)||age<0||age>=30000){
   day.readStartedAt=performance.now();
   const next=await hydrateP6DayEpochFullRegistriesReadOnly({client,pins:fresh.pins,
    wire:fresh.wire,publicKeyPem:fresh.publicKeyPem,
    scope:{privateDayRegistryReadOnlyApproved:true,
     existingPaidDispatchApproved:false,requireCurrentRevisionForPlanning:true}});
   const before=previous.privateParsedIndex,after=next.privateParsedIndex,z=next.redactedSummary;
   if(z.runDayIndex!==planned.runDayIndex||z.indexRevision!==rev||z.indexSha256!==sha||
      utc(z.observedDbClockUtc)<lastPlanningClock||
      (advanced&&(!Array.isArray(after?.entries)||after.entries.length<=before.entries.length||
       before.entries.some((e,i)=>JSON.stringify(e)!==JSON.stringify(after.entries[i]))||
       (rev===summary.indexRevision+1&&after.previousIndexSha256!==summary.indexSha256))))
    hold("CURRENT_PLANNING_DAY_CHANGED_BEFORE_SHARD_HYDRATION");
   // A newly hydrated object, even with the same revision, needs its own
   // complete semantic audit before it can replace the previously audited one.
   inspectP6DayEpochExistingShardSemanticsNoGo(next);
   day.index=next;
   lastPlanningClock=utc(z.observedDbClockUtc);
  }
  day.review=fresh;
  // This is the same previously authenticated original shard, not newly
  // selected work. Only a fresh, successfully verified current-day clock
  // plus ALL immutable original cutoffs crossing the existing commit
  // margin can prove that no member is worth another packet hydration.
  // Full-prefix, signature, rights, index and clock failures remain holds.
  const original=nativeCandidates.find(x=>x.selector.runDayIndex===planned.runDayIndex&&
   x.selector.shardIndex===planned.shardIndex&&x.selector.laterRegistrySha256===planned.laterRegistrySha256);
  if(!original)hold("MISSING_AUTHENTICATED_PLANNING_DAY");
  if(original.cutoffs.every(c=>c<=lastPlanningClock+P5_CD_PRE_COMMIT_MARGIN_MS)){
   elapsedBeforeHydration++;
   continue;
  }
  const selector={...planned,indexRevision:rev,indexSha256:sha};
  // Initial selectP6DueLaterQueueSelectors, or the full refresh above,
  // has already audited this exact private index. Each shard still gets
  // a fresh signed-head check, exact scope and independent live hydration.
  const roster=await hydrateP6LaterQueueRosterFromAuthenticatedDay({client,trust,selector,policy,review:fresh,index:day.index},true,true);
  const hydratedAt=utc(roster.observedDbClockUtc);
  if(hydratedAt<lastPlanningClock)hold("CURRENT_PLANNING_DAY_CHANGED_BEFORE_SHARD_HYDRATION");
  lastPlanningClock=hydratedAt;
  // A positive complete read can establish local expiry during hydration.
  // Do not discard other authenticated shards. Never interpret a thrown
  // custody/SQL/clock/signature/cleanup error as ordinary elapsed work.
  if(roster.expiredCutoffCount===roster.packetCount){elapsedDuringHydration++;continue;}
  rosters.push(roster);
 }
 // Fresh full independent claim-time authentication is unchanged. No
 // caller-supplied cache, overlapping transaction, write or claim here.
 const out={status:"CURRENT_SIGNED_LATER_QUEUE_ROSTERS_READONLY_NO_GO",
  requestedDayCount:runDayIndices.length,unavailableDayCount:unavailable.length,selectionPurpose,
  due,missed,notYetDue,hydratedShardCount:rosters.length,elapsedBeforeHydration,elapsedDuringHydration,
  deferredDueShardCount:due-rosters.length-elapsedBeforeHydration-elapsedDuringHydration,
  providerCalls:0,databaseWrites:0,queueClaims:0,tasksEnqueued:0,phase6PaidGo:false};
 Object.defineProperty(out,"privateRosters",{value:Object.freeze(rosters),enumerable:false});
 return Object.freeze(out);
}
