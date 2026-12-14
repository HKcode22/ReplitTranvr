/** One prospective, source-bound conditional group -> existing signed POST
 * packet and day append. Fixed D1 W, existing physical request identity,
 * existing publication roles, expiry and V0083 OUTCOME ledger; no new queue. */
import {createHash,sign} from "node:crypto";
import {readP6CurrentPostPublicationDay,assertP6CurrentPostPublicationDay,inspectP6IndexedPostRequests,verifyP6NativePostDelegation,buildP6PostDayAppend,readP6ExistingPostAtPath} from "./phase6NativePostSignedPublication_v39.mjs";
import {readP6ActualConditionalT6PostPreCandidatePage} from "./phase6PostNativePreCandidateReadOnce_v39.mjs";
import {readP6DayEpochRestrictedReaderClock,publishP6DayEpochIndexRevisionOnce,withP6DayEpochReadSnapshot} from "./phase6DayEpochSignedIndexOnce_v39.mjs";
import {P6_SOURCE_POST_REVIEW_SCHEMA,P6_SOURCE_POST_REVIEW_AUDIENCE,signedP6PrivateSourcePostReviewBytes,verifyP6ExternalSourcePostReview,readP6PrivateSourcePostOnce} from "./phase6PrivateSourcePostReadOnce_v39.mjs";
import {readP6StoredPrivateReviewOnce} from "./phase6StoredPrivateReviewReadOnce_v39.mjs";
import {publishP6PrivateSourcePostOnce} from "./phase6PrivateSourcePostPublisherOnce_v39.mjs";
import {readP6ActualConditionalPreGroup,requireP6ActualConditionalPreGroup} from "./phase6ConditionalScheduleReceiptProducer_v39";
import {readP6ActualStandaloneT6PreGroup} from "./phase6StandaloneT6PostReceiptProducer_v39";
import {verifyP6StandaloneT6PreAndIndependentReviews,type P6StandaloneT6PreReviewWire,type P6StandaloneT6PreReviewResult,type P6StandaloneT6ScheduleReceiptTrust} from "./phase6StandaloneT6ScheduleReceipts_v39";
import {conditionalPhysicalPostRequestSha,projectP6ConditionalPhysicalPostRoute,readP6ConditionalPostBinding,readP6StandaloneT6PostBinding,type P6ConditionalPostSourceBinding,type P6StandaloneT6PostSourceBinding} from "./phase6ConditionalPostRequestBinding_v39";
import {conditionalScheduleClock} from "./phase6ConditionalScheduleReceipts_v39";
import {verifyP5FuturePostReviewedFrame,type P5ReviewedFuturePostOneGet} from "./phase5V0083FuturePostOriginalDb_v39";
import {hashPhase7DurableCandidate as hash} from "./phase7DurableDerivedBundleCandidate_v39";
import type {openP6ConditionalPostReadResources} from "./phase6ConditionalScheduleProtectedRuntime_v39";
const H=/^[a-f0-9]{64}$/,at=conditionalScheduleClock,iso=(n:number)=>new Date(n).toISOString(),sha=(b:Buffer|string)=>createHash("sha256").update(b).digest("hex");
const bytes=(x:unknown)=>Buffer.from(JSON.stringify(x)),hold=(s:string):never=>{throw Error("HOLD_P6_CONDITIONAL_POST_PUBLICATION_"+s)};
const ro={privateStoredReviewReadOnlyApproved:true,existingPaidDispatchApproved:false};
type Resources=ReturnType<typeof openP6ConditionalPostReadResources>;
type StandaloneReviewMaterial={trust:P6StandaloneT6ScheduleReceiptTrust;preReviewWire:P6StandaloneT6PreReviewWire;independentReviewerPublicKeyPem:string};
type ConditionalRequestPolicy=Resources["compiled"]["policy"]["requestPolicy"];
// One geometry for both the cheap read-only candidate screen and the
// authoritative fresh packet builder. W and the signed margins do not move.
function conditionalPostWindow(T:unknown,p:ConditionalRequestPolicy){
 const W=at(T)+7200000,start=W-p.dispatchLeadSeconds*1000,
  end=start+p.dispatchWindowSeconds*1000,prearm=W-p.prearmLeadSeconds*1000;
 if(![W,start,end,prearm].every(Number.isFinite)||prearm>=start||end<=start||end>W)
  hold("REQUEST_WINDOW_GEOMETRY");
 return {W,start,end,prearm};
}
function conditionalPostWindowStillProspective(w:ReturnType<typeof conditionalPostWindow>,now:number){
 return now+120000<w.prearm&&iso(w.start).slice(0,10)===iso(w.end).slice(0,10);
}
// A private, typed pre-signing refusal: only the authenticated builder
// can produce it. Capacity, scope, retention and I/O errors stay hard holds.
class P6ConditionalPostCandidateWindowElapsed extends Error{
 constructor(){super("HOLD_P6_CONDITIONAL_POST_PUBLICATION_PROSPECTIVE_PREARM_OR_CAPACITY");}
}

/** Local prepublication unavailability only. Manual callers retain the
 * exact HOLD text; the bounded scheduler may continue an independent peer. */
export class P6ConditionalPostPlanningUnavailable extends Error{
 constructor(reason:string){super("HOLD_P6_CONDITIONAL_POST_PUBLICATION_"+reason);}
}
// Only used after a complete authenticated candidate page has established
// zero actual eligible PRE groups. Automatic planning has nothing to write
// in this query, regardless of whether the original window is open or closed.
// Do not preflight an unused downstream reader or reread the signed day.
// This is not a final censorship certificate; explicit review retains it.
export function deferP6AutomaticConditionalOpenEmptyPage(automaticPlanning:unknown,page:{
 observedDbClockUtc:unknown;privateSourceScope:{horizon:unknown;expectedServiceWindowEndUtc:unknown}
}){
 if(automaticPlanning!==true)return;
 if(page.privateSourceScope.horizon!=="T-6h")hold("EMPTY_CANDIDATE_HORIZON_DRIFT");
 if(at(page.observedDbClockUtc)<at(page.privateSourceScope.expectedServiceWindowEndUtc)-21600000)
  throw new P6ConditionalPostPlanningUnavailable("ORIGINAL_PRE_WINDOW_STILL_OPEN");
 throw new P6ConditionalPostPlanningUnavailable("NO_ACTUAL_ELIGIBLE_CONDITIONAL_T6_GROUP");
}
export const conditionalPostLogicalPath=(querySha256:string)=>{if(!H.test(querySha256))return hold("QUERY_DIGEST");return "data-collection/phase5/frozen/post_conditional_"+querySha256+".json"};
/** One authenticated day snapshot and one registry scan for this query.
 * Duplicate exact selectors remain ambiguous, not first-match fallbacks.
 * No persistent cache: each selected PRE packet still gets a fresh restricted read. */
function exactPreEntryReader(current:any,query:string){
 const matches=new Map<string,{entry:any;f:any}|null>();
 for(const entry of current.index.privateParsedIndex.entries.filter((e:any)=>e.lane==="LATER_PRE")){
  const raw=current.index.getFrozen(entry.filePath);if(!Buffer.isBuffer(raw)||sha(raw)!==entry.fileSha256)hold("SIGNED_PRE_REGISTRY_BYTES");
  const registry=JSON.parse(raw.toString("utf8"));
  for(const f of registry.entries??[]){
   if(f.expectedQueryDigestSha256!==query||f.expectedHorizon!=="T-6h"||typeof f.expectedPacketSha256!=="string")continue;
   const key=f.expectedPacketSha256;
   matches.set(key,matches.has(key)?null:{entry,f});
  }
 }
 return (packetSha:string)=>{
  const found=matches.get(packetSha);
  if(!found)return hold("EXACT_SIGNED_PRE_ENTRY");
  return found;
 };
}
type ExactPreRead={status:"RETAINED";bytes:Buffer;expiresAtUtc:string;observedDbClockUtc:string}|
 {status:"EXPIRED_NO_USE";expiresAtUtc:string;observedDbClockUtc:string};
// The same restricted snapshot and exact signed entry are mandatory. A
// positively expired row is missing evidence, not a successful PRE read.
// Do not transfer expired payload bytes merely to discover their expiry.
export async function readP6ConditionalPostExactPre(client:any,trust:any,found:any,expectedSha:string):Promise<ExactPreRead>{
 // No received packet is usable until the read-only transaction cleanup
 // is acknowledged. Clear rejected bytes, including uncertain rollback.
 let received:Buffer[]=[],accepted:Buffer|undefined;
 try{
 const result:ExactPreRead=await withP6DayEpochReadSnapshot(client,"packet",async()=>{
  const before=await readP6DayEpochRestrictedReaderClock(client,trust.expectedReaderSessionLogin);
  const q=await client.query("WITH read_clock AS MATERIALIZED (SELECT clock_timestamp() AS at) "+
   "SELECT p.kind,p.run_day_index,p.content_sha256,p.reviewed_code_sha,p.manifest_sha256,p.rights_sha256,p.retention_not_after_utc,p.committed_at_utc,"+
   "read_clock.at AS packet_read_at,(p.retention_not_after_utc>read_clock.at) AS payload_read_allowed,"+
   "CASE WHEN p.retention_not_after_utc>read_clock.at THEN p.payload_bytes ELSE NULL END AS payload_bytes "+
   "FROM phase6_private.frozen_native_packet_v39 p CROSS JOIN read_clock WHERE p.logical_path=$1",[found.f.filePath]);
  received=q.rows.map((row:any)=>row?.payload_bytes).filter((v:unknown):v is Buffer=>Buffer.isBuffer(v));
  const row=q.rows[0],clock=await readP6DayEpochRestrictedReaderClock(client,trust.expectedReaderSessionLogin);
  const dbTime=(v:unknown)=>v instanceof Date?v.getTime():NaN;
  const readAt=dbTime(row?.packet_read_at),expiry=dbTime(row?.retention_not_after_utc),committed=dbTime(row?.committed_at_utc);
  if(q.rowCount!==1||q.rows.length!==1||row.kind!=="LATER_PRE_PACKET"||row.run_day_index!==found.entry.runDayIndex||row.content_sha256!==expectedSha||
   row.reviewed_code_sha!==trust.reviewedCodeSha||row.manifest_sha256!==trust.manifestSha256||row.rights_sha256!==trust.rightsSha256||
   ![readAt,expiry,committed].every(Number.isFinite)||committed>at(before)||committed>=expiry||
   readAt<at(before)||readAt>at(clock)||at(clock)-at(before)>120000||typeof row.payload_read_allowed!=="boolean")
   return hold("ACTUAL_RETAINED_PRE_PACKET");
  const common={expiresAtUtc:row.retention_not_after_utc.toISOString() as string,observedDbClockUtc:clock as string};
  if(row.payload_read_allowed===false){
   if(row.payload_bytes!==null||readAt<expiry)return hold("EXPIRED_PRE_METADATA_DRIFT");
   return {status:"EXPIRED_NO_USE" as const,...common};
  }
  // SQL uses exact PostgreSQL time. JS millisecond precision can make
  // equality conservative: at a crossed boundary discard, never use bytes.
  if(readAt>expiry||!Buffer.isBuffer(row.payload_bytes)||row.payload_bytes.length>70000)
   return hold("ACTUAL_RETAINED_PRE_PACKET");
  if(at(clock)>=expiry)return {status:"EXPIRED_NO_USE" as const,...common};
  if(sha(row.payload_bytes)!==expectedSha)return hold("ACTUAL_RETAINED_PRE_PACKET");
  return {status:"RETAINED" as const,bytes:row.payload_bytes as Buffer,...common};
 },hold);
 if(result.status==="RETAINED")accepted=result.bytes;
 return result;
 }finally{for(const bytes of received)if(bytes!==accepted)bytes.fill(0);}
}
export function buildP6ConditionalPostPacket(input:{resources:Resources;actual:any;page:any;current:any;authority:any;trust:any;githubRunId:string;prePacketExpiresAtUtc:string;
 standalone?:{trust:P6StandaloneT6ScheduleReceiptTrust;preReviewWire:P6StandaloneT6PreReviewWire;prePacketBytes:Buffer;independentReviewerPublicKeyPem:string}}){
 const {resources:r,actual,page,current,authority:a,trust:t,githubRunId}=input,standalone=input.standalone;
 if(standalone){
  if(actual?.status!=="ACTUAL_STANDALONE_T6_PRE_GROUP_VERIFIED_NO_PAID_GO"||actual.providerCalls!==0||actual.databaseWrites!==0||actual.phase6PaidGo!==false||
   actual.privateTaskPacketSha256!==sha(standalone.prePacketBytes))hold("STANDALONE_ACTUAL_PRE_GROUP_REQUIRED");
 }else requireP6ActualConditionalPreGroup(actual);
 const n=verifyP6NativePostDelegation(t,a),c=r.compiled,p=c.policy,pre=actual.privatePre,o=pre.observation,s=standalone?actual.privateSourceScope:pre.sourceScope,
  prePacketBytes=standalone?standalone.prePacketBytes:actual.privatePrePacketBytes,anchor=actual.privateAnchor,fragments=actual.privateFragments;
 const h=assertP6CurrentPostPublicationDay(current,t,o.runDayIndex),now=at(current.index.redactedSummary.observedDbClockUtc),source=JSON.parse(page.privateSourceQueryBytes.toString("utf8")),plan=source.plan,acq=plan?.acquisition;
 if(c.policy.requestPolicy.nativeDelegationSha256!==a.expectedPolicySha256||page.privateIndexSha256!==current.index.redactedSummary.indexSha256||
  at(actual.observedDbClockUtc)>now||now-at(actual.observedDbClockUtc)>120000||page.privateSourceScope.queryDigestSha256!==s.queryDigestSha256||page.privateSourceScope.horizon!=="T-6h"||
  source.queryDigestSha256!==s.queryDigestSha256||source.manifestSha256!==o.manifestSha256||plan?.openapiSha256!==s.providerContractSha256||
  acq?.icao!==o.originIcao||acq.slot!==s.slot||acq.runDayIndex!==o.runDayIndex||acq.horizon!=="T-6h"||acq.serviceWindowStartUtc!==s.serviceWindowStartUtc||acq.serviceWindowEndUtc!==s.serviceWindowEndUtc||
  n.reviewedFrameSha256!==s.frameSha256||n.reviewedProviderContractSha256!==s.providerContractSha256||!/^\d{5,25}$/.test(githubRunId))hold("ACTUAL_PRE_AND_PHYSICAL_SOURCE_SCOPE");
 const window=conditionalPostWindow(o.firstScheduledDepartureUtc,p.requestPolicy),{W,start,end}=window;
 if(h.revision>=n.maximumIndexRevision||h.entries.length>=1024)hold("PROSPECTIVE_PREARM_OR_CAPACITY");
 if(!conditionalPostWindowStillProspective(window,now))throw new P6ConditionalPostCandidateWindowElapsed();
 const standalonePairPolicy=standalone?JSON.parse(standalone.trust.policyBytes.toString("utf8")).pairPolicy:undefined;
 const retention=Math.min(at(o.sourceExpiresUtc),at(input.prePacketExpiresAtUtc),at(page.privateSourceQueryRetentionNotAfterUtc),at(current.day.wire.review.retentionNotAfterUtc),
  at(p.pairPolicy.expiresUtc),...(standalonePairPolicy?[at(standalonePairPolicy.expiresUtc)]:[]),now+n.maximumPrivateRetentionHours*3600000);
 const valid=Math.min(retention,at(current.day.wire.review.validUntilUtc));
 if(valid<=W+120000||h.entries.some((e:any)=>at(e.hardLatestUtc)>valid))hold("UNCHANGED_LAWFUL_RETENTION");
 const draft={schema:"v39.phase5.future-post-reviewed-outcome-one-get.v1",manifestSha256:o.manifestSha256,reviewedSourceRightsSha256:o.rightsSha256,
  reviewedProviderPriceSha256:n.reviewedProviderPriceSha256,reviewedCategoryBudgetSha256:n.reviewedCategoryBudgetSha256,reviewedProviderContractSha256:s.providerContractSha256,
  reviewedFrameSha256:s.frameSha256,runDayIndex:o.runDayIndex,slot:s.slot,airportIcao:o.originIcao,flightInstanceId:o.serviceKey,expectedSelectedTNativeUtc:o.firstScheduledDepartureUtc,
  plannedSourceFromUtc:s.serviceWindowStartUtc,plannedSourceToUtc:s.serviceWindowEndUtc,fromLocal:plan.localFrom,toLocal:plan.localTo,airportIanaTimezone:plan.ianaTimezone,
  postDispatchEarliestUtc:iso(start),postDispatchHardLatestUtc:iso(end),expectedApiUnitsPerGet:2,independentFuturePostRequestAndRightsReview:true} as const;
 const requestSha256=conditionalPhysicalPostRequestSha(draft),reviewedRequestContextSha256=hash(standalone?{
  schema:"v39.phase6.prospective-standalone-t6-one-group-request-evidence.v1",conditionalPolicySha256:c.policySha256,standalonePolicySha256:standalone.trust.expectedPolicySha256,
  preReviewSha256:sha(JSON.stringify(standalone.preReviewWire)),prePacketSha256:sha(prePacketBytes),anchorSha256:hash(anchor),fragmentsSha256:hash(fragments),
  sourceIndexSha256:page.privateIndexSha256,requestSha256
 }:{schema:"v39.phase6.prospective-conditional-one-group-request-evidence.v1",policySha256:c.policySha256,
  prePacketSha256:sha(prePacketBytes),anchorSha256:hash(anchor),fragmentsSha256:hash(fragments),witnessSha256:hash(actual.privateWitness),sourceIndexSha256:page.privateIndexSha256,requestSha256});
 const reviewed={...draft,requestSha256,reviewedRequestContextSha256};
 // Structural draft only: the existing private packet and signature
 // remain the sole runtime transport. Do not store this projection past
 // existing custody or mistake its geometry for a detached review.
 const physicalRouteProjection=projectP6ConditionalPhysicalPostRoute({...reviewed,githubRunId});
 if(inspectP6IndexedPostRequests(current,requestSha256).hit)throw new P6ConditionalPostPlanningUnavailable("PHYSICAL_REQUEST_ALREADY_INDEXED_NO_REPLAY");
 let packet:any;
 if(standalone){
  const parsedPolicy=JSON.parse(standalone.trust.policyBytes.toString("utf8"));
  const pageProjection={status:page.status,providerCalls:0,databaseWrites:0,postPacketsIssued:0,phase6PaidGo:false,
   privateCandidates:[page.privateCandidates.find((x:any)=>x.expectedPacketSha256===sha(prePacketBytes))],
   privateDecisions:[page.privateDecisions.find((x:any)=>x.flightInstanceId===o.serviceKey)],privateSourceScope:page.privateSourceScope,
   privateReviewedFrameSha256:page.privateReviewedFrameSha256,runDayIndex:page.runDayIndex,
   privateSourceRegistryPath:page.privateSourceRegistryPath,privateSourceRegistrySha256:page.privateSourceRegistrySha256};
  const binding:P6StandaloneT6PostSourceBinding={schema:"v39.phase6.standalone-t6-post-source-binding.v1",sourceRegistryPath:page.privateSourceRegistryPath,
   sourceRegistrySha256:page.privateSourceRegistrySha256,queryDigestSha256:s.queryDigestSha256,policySha256:standalone.trust.expectedPolicySha256,
   policyBase64:standalone.trust.policyBytes.toString("base64"),independentReviewerPublicKeyPem:standalone.independentReviewerPublicKeyPem,
   preReviewBase64:Buffer.from(JSON.stringify(standalone.preReviewWire)).toString("base64"),prePacketSha256:sha(prePacketBytes),prePacketBase64:prePacketBytes.toString("base64"),
   pageProjection,assessmentWatermarkUtc:iso(W)};
  if(parsedPolicy.reviewedCodeSha!==p.reviewedCodeSha||!pageProjection.privateCandidates[0]||!pageProjection.privateDecisions[0])hold("STANDALONE_PRE_PACKET_PAGE_PROJECTION");
  packet={schema:"v39.phase5.github-future-post-reviewed-release.v1",approvedCodeSha:p.reviewedCodeSha,independentSourceContentsUseAndRESTReleaseAttested:true,reviewed,standaloneT6PostSourceBinding:binding};
  readP6StandaloneT6PostBinding(packet,c,iso(now),githubRunId);
 }else{
  const binding:P6ConditionalPostSourceBinding={schema:"v39.phase6.conditional-post-source-binding.v1",sourceRegistryPath:page.privateSourceRegistryPath,
   sourceRegistrySha256:page.privateSourceRegistrySha256,queryDigestSha256:s.queryDigestSha256,policySha256:c.policySha256,prePacketSha256:sha(prePacketBytes),
   prePacketBase64:prePacketBytes.toString("base64"),anchorBoundPreRetentionNotAfterUtc:o.sourceExpiresUtc,assessmentWatermarkUtc:iso(W)};
  packet={schema:"v39.phase5.github-future-post-reviewed-release.v1",approvedCodeSha:p.reviewedCodeSha,independentSourceContentsUseAndRESTReleaseAttested:true,reviewed,conditionalPostSourceBinding:binding};
  readP6ConditionalPostBinding(packet,c.trust,iso(now),githubRunId);
 }
 const packetBytes=bytes(packet),contentSha256=sha(packetBytes),path=conditionalPostLogicalPath(s.queryDigestSha256),shardIndex=Math.max(0,...h.entries.filter((e:any)=>e.lane==="POST").map((e:any)=>e.shardIndex))+1;
 if(packetBytes.length>100000||shardIndex>100000)hold("BOUNDED_PACKET");
 const src=h.entries.filter((e:any)=>e.lane==="SOURCE"&&e.filePath===page.privateSourceRegistryPath&&e.fileSha256===page.privateSourceRegistrySha256);if(src.length!==1)hold("CURRENT_SOURCE_REGISTRY");
 const evidence=hash({schema:"v39.phase6.conditional-post-request-technical-review.v1",conditionalPolicySha256:c.policySha256,contextSha256:reviewedRequestContextSha256,
  existingContentsBudgetReviewSha256:n.externalPostContentsAndBudgetEvidenceSha256});
 const review={schema:P6_SOURCE_POST_REVIEW_SCHEMA,audience:P6_SOURCE_POST_REVIEW_AUDIENCE,kind:"POST_PACKET",logicalPath:path,contentSha256,reviewedCodeSha:t.reviewedCodeSha,
  manifestSha256:t.manifestSha256,rightsSha256:t.rightsSha256,runDayIndex:o.runDayIndex,shardIndex,externalReviewEvidenceSha256:evidence,reviewedAtUtc:iso(now),retentionNotAfterUtc:iso(retention),validUntilUtc:iso(valid),reviewerPublicKeyFingerprintSha256:t.postReviewerFingerprintSha256};
 const pins={independentExternalReviewerSignaturePinsApproved:true,privateSourcePostPublishApproved:true,privateSourcePostReadOnlyApproved:true,expectedPrivateSessionLogin:t.expectedReaderSessionLogin,
  expectedKind:"POST_PACKET",expectedLogicalPath:path,expectedContentSha256:contentSha256,expectedReviewedMainSha:t.reviewedCodeSha,expectedManifestSha256:t.manifestSha256,
  expectedRightsSha256:t.rightsSha256,expectedExternalReviewEvidenceSha256:evidence,expectedReviewerPublicKeyFingerprintSha256:t.postReviewerFingerprintSha256,expectedRunDayIndex:o.runDayIndex,expectedShardIndex:shardIndex};
 const wire={review,signatureBase64:sign(null,signedP6PrivateSourcePostReviewBytes(review),a.postReviewerKey).toString("base64")};verifyP6ExternalSourcePostReview(wire,t.postReviewerPublicKeyPem,pins);
 return Object.freeze(Object.defineProperties({status:"CONDITIONAL_POST_PACKET_AWAIT_PUBLICATION_NO_GO",providerCalls:0,phase6PaidGo:false},
  {privatePacketBytes:{value:packetBytes},privateWire:{value:wire},privatePins:{value:pins},privateSource:{value:src[0]},
   privatePhysicalRouteProjection:{value:physicalRouteProjection}})) as any;
}
type ConditionalPublicationInput={resources:Resources;readerClient:any;publisherClient:any;trust:any;authority:any;runDayIndex:number;sourceQuerySha256:string;prePacketSha256?:string;githubRunId:string;
 // This is a scheduler-local disposition, never an authorization flag.
 automaticPlanning?:true;
 readStandaloneReview?:(orderedTaskDigests:readonly string[])=>StandaloneReviewMaterial|undefined|Promise<StandaloneReviewMaterial|undefined>};
/** Recover only the independently signed original packet. A failed append
 * must not force a new candidate, a new signature or another packet INSERT.
 * An already indexed request stays a no-replay HOLD, never a fresh route. */
async function recoverP6ConditionalPostAppend(input:ConditionalPublicationInput,n:any,path:string,expectedSha:string){
 const {resources:r,readerClient,trust,authority,runDayIndex,sourceQuerySha256}=input,c=r.compiled;
 const original=await readP6ExistingPostAtPath({readerClient,trust,path});
 if(!original||original.status!=="EXACT_EXISTING_POST")return hold("EXISTING_QUERY_POST_UNAVAILABLE_NO_REPLAY");
 const {packet,stored,receipt}=original,review=stored.wire.review,d=packet.reviewed;
 if(review.contentSha256!==expectedSha||review.logicalPath!==path||review.runDayIndex!==runDayIndex||d.runDayIndex!==runDayIndex||
  d.reviewedFrameSha256!==n.reviewedFrameSha256||d.reviewedProviderContractSha256!==n.reviewedProviderContractSha256||
  d.reviewedCategoryBudgetSha256!==n.reviewedCategoryBudgetSha256||d.reviewedProviderPriceSha256!==n.reviewedProviderPriceSha256||
  c.policy.requestPolicy.nativeDelegationSha256!==authority.expectedPolicySha256)hold("EXISTING_QUERY_POST_SCOPE_DRIFT");
 const current=await readP6CurrentPostPublicationDay(readerClient,trust,runDayIndex),head=assertP6CurrentPostPublicationDay(current,trust,runDayIndex),
  now=current.index.redactedSummary.observedDbClockUtc,hit=inspectP6IndexedPostRequests(current,d.requestSha256).hit;
 if(hit){
  if(hit.filePath!==path||hit.fileSha256!==expectedSha||hit.runDayIndex!==runDayIndex||
     hit.shardIndex!==review.shardIndex)hold("EXISTING_PHYSICAL_REQUEST_CONFLICT_NO_REPLAY");
  if(input.automaticPlanning!==true)hold("EXISTING_QUERY_POST_ALREADY_INDEXED_NO_REPLAY");
 }
 const standalone=packet.standaloneT6PostSourceBinding!==undefined,witnessed=packet.conditionalPostSourceBinding!==undefined;
 if(standalone===witnessed||packet.nativePostSourceBinding!==undefined)hold("EXISTING_QUERY_POST_TIER");
 const binding=standalone?packet.standaloneT6PostSourceBinding:packet.conditionalPostSourceBinding;
 if(binding.queryDigestSha256!==sourceQuerySha256||input.prePacketSha256&&binding.prePacketSha256!==input.prePacketSha256)
  hold("EXISTING_QUERY_POST_PRE_SELECTOR_DRIFT");
 const src=head.entries.filter((e:any)=>e.lane==="SOURCE"&&e.filePath===binding.sourceRegistryPath&&e.fileSha256===binding.sourceRegistrySha256);
 if(src.length!==1)hold("EXISTING_QUERY_POST_SOURCE_REGISTRY");
 const registry=current.index.getFrozen(src[0].filePath);
 if(!Buffer.isBuffer(registry)||sha(registry)!==src[0].fileSha256||
  !JSON.parse(registry.toString("utf8")).entries.some((e:any)=>e.expectedQueryDigestSha256===sourceQuerySha256))
  hold("EXISTING_QUERY_POST_SOURCE_QUERY");
 // Authenticate the original signed binding and exact registry first.
 // A positively established no-replay result does not need a new actual
 // PRE read or a writer. Uncertain evidence remains a hard hold.
 const found=exactPreEntryReader(current,sourceQuerySha256)(binding.prePacketSha256);
 const standaloneBinding=standalone?readP6StandaloneT6PostBinding(packet,c,now,input.githubRunId):null;
 const witnessedBinding=witnessed?readP6ConditionalPostBinding(packet,c.trust,now,input.githubRunId):null;
 const embedded=standaloneBinding?.prePacketBytes??witnessedBinding!.prePacketBytes;
 let pre:ExactPreRead|undefined;
 try{
 if(input.automaticPlanning===true){
  if(hit){
   if(hit.sourceRegistryFilePath!==src[0].filePath||hit.sourceRegistrySha256!==src[0].fileSha256)
    hold("EXISTING_PHYSICAL_REQUEST_CONFLICT_NO_REPLAY");
   throw new P6ConditionalPostPlanningUnavailable("EXISTING_QUERY_POST_ALREADY_INDEXED_NO_REPLAY");
  }
  const w=conditionalPostWindow(d.expectedSelectedTNativeUtc,c.policy.requestPolicy);
  if(at(binding.assessmentWatermarkUtc)!==w.W||at(d.postDispatchEarliestUtc)!==w.start||
     at(d.postDispatchHardLatestUtc)!==w.end)hold("EXISTING_QUERY_POST_WINDOW_DRIFT");
  if(at(now)+120000>=w.prearm)
   throw new P6ConditionalPostPlanningUnavailable("EXISTING_QUERY_POST_PREARM_ELAPSED_NO_REPLAY");
 }
 let actual:any;
 pre=await readP6ConditionalPostExactPre(readerClient,trust,found,binding.prePacketSha256);
 if(pre.status!=="RETAINED"||at(pre.expiresAtUtc)<at(review.retentionNotAfterUtc))return hold("EXISTING_QUERY_POST_PRE_RETENTION");
 if(standaloneBinding){
  const b=standaloneBinding;
  if(!pre.bytes.equals(b.prePacketBytes))hold("EXISTING_QUERY_POST_PRE_BYTES");
  await r.preflightStandalone();
  actual=await r.readStandalonePre({trust:b.trust,preReview:b.preReview,prePacketBytes:pre.bytes,page:b.page});
  if(actual.status!=="ACTUAL_STANDALONE_T6_PRE_GROUP_VERIFIED_NO_PAID_GO"||actual.privateTaskPacketSha256!==binding.prePacketSha256||
   hash(actual.privatePre)!==hash(b.preReview.privatePreReceipt))hold("EXISTING_QUERY_POST_STANDALONE_PRE_DRIFT");
 }else{
  const b=witnessedBinding!;
  if(!pre.bytes.equals(b.prePacketBytes))hold("EXISTING_QUERY_POST_PRE_BYTES");
  await r.preflight();
  actual=await r.withPre(pre.bytes,readP6ActualConditionalPreGroup);requireP6ActualConditionalPreGroup(actual);
  if(hash(actual.privatePre)!==hash(b.pre))hold("EXISTING_QUERY_POST_WITNESSED_PRE_DRIFT");
 }
 if(actual.providerCalls!==0||actual.databaseWrites!==0||at(actual.observedDbClockUtc)<at(now)||
  at(actual.privatePre.observation.sourceExpiresUtc)<at(review.retentionNotAfterUtc))hold("EXISTING_QUERY_POST_PRE_CLOCK_OR_RETENTION");
 const b=Object.freeze(Object.defineProperties({status:"EXACT_EXISTING_POST_READBACK_NO_REPLAY",phase6PaidGo:false},
  {privatePacketBytes:{value:receipt.privateBytes},privateWire:{value:stored.wire},privatePins:{value:stored.pins},privateSource:{value:src[0]}}));
 // Refresh the independent receipt after actual PRE revalidation. The
 // common append code still enforces the original W, prearm and expiry.
 const fresh=await readP6PrivateSourcePostOnce(readerClient,stored.pins,stored.wire,stored.publicKeyPem);
 return await appendP6ConditionalPost(input,n,b,fresh,path);
 }finally{
  embedded.fill(0);
  if(pre?.status==="RETAINED")pre.bytes.fill(0);
 }
}
/** One explicit selected SOURCE query. A retained existing packet is never
 * replaced, and no uncertainty causes a second INSERT or a new group. */
export async function publishP6OneConditionalPost(input:ConditionalPublicationInput){
 const {resources:r,readerClient,publisherClient,trust,authority,runDayIndex,sourceQuerySha256}=input,c=r.compiled;
 if(readerClient===publisherClient||!H.test(sourceQuerySha256)||runDayIndex<c.policy.firstRunDayIndex||runDayIndex>c.policy.lastRunDayIndex||
   input.prePacketSha256&&!H.test(input.prePacketSha256)||
   input.automaticPlanning!==undefined&&(input.automaticPlanning!==true||input.prePacketSha256!==undefined))hold("EXPLICIT_QUERY_SCOPE");
 const n=verifyP6NativePostDelegation(trust,authority),path=conditionalPostLogicalPath(sourceQuerySha256);
 // The candidate page verifies its own restricted SOURCE and private-reader
 // scope. Select the route before requiring its route-specific preflight.
 const existing=await readerClient.query("SELECT content_sha256 FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[path]);
 if(existing.rowCount!==0){
  if(existing.rowCount!==1||existing.rows.length!==1||!H.test(existing.rows[0]?.content_sha256??""))
   hold("EXISTING_QUERY_POST_UNKNOWN_NO_REPLAY");
  return recoverP6ConditionalPostAppend(input,n,path,existing.rows[0].content_sha256);
 }
 const f=c.dailyPolicy.conditionalPreFeatureReview;
 const page=await readP6ActualConditionalT6PostPreCandidatePage({readerClient,sourcePool:r.source,trust,selector:{runDayIndex,queryDigestSha256:sourceQuerySha256},pageSize:384,
  policy:{independentPostCandidateReadOnlyApproved:true,independentNativeCandidateReadOnlyApproved:true,independentConditionalPostCandidateReadOnlyApproved:true,
   existingPaidDispatchApproved:false,noProviderCredentialsInAudit:true,horizon:"T-6h",reviewedFrameSha256:n.reviewedFrameSha256,maximumPopulationStalenessSeconds:n.maximumPopulationStalenessSeconds,
   providerContractSha256:n.reviewedProviderContractSha256,conditionalProtocolSha256:f.protocolSha256,externalConditionalPostContentUseReviewSha256:f.externalContentUseReviewSha256,conditionalPreFeatureReview:f}});
 if(page.remainingAfterPageCount!==0)hold("COMPLETE_CANDIDATE_PAGE_REQUIRED");
 const eligible=new Map(page.privateDecisions.filter((d:any)=>d.status==="ACTUAL_RETAINED_CONDITIONAL_T6_FOR_POST_REVIEW").map((d:any)=>[d.flightInstanceId,d]));
 if(page.status!=="ACTUAL_CONDITIONAL_T6_POST_PRE_CANDIDATE_PAGE_NO_GO"||page.eligibleCount!==eligible.size||page.totalCandidateCount!==page.pageCandidateCount||
  page.privateCandidates.length!==page.pageCandidateCount||!Number.isSafeInteger(page.pageCandidateCount)||page.pageCandidateCount<0||page.pageCandidateCount>384||
  input.prePacketSha256&&!page.privateCandidates.some((p:any)=>p.expectedPacketSha256===input.prePacketSha256))hold("COMPLETE_EXACT_CANDIDATE_SCOPE");
 if(eligible.size===0){
  deferP6AutomaticConditionalOpenEmptyPage(input.automaticPlanning,page);
  // This is an observed empty eligible set, not a conversion of an error,
  // failed signature, missing permission or unknown commit into success.
  const clock=await r.preflightStandalone(),current=await readP6CurrentPostPublicationDay(readerClient,trust,runDayIndex),index=assertP6CurrentPostPublicationDay(current,trust,runDayIndex);
  const final=current.index.redactedSummary.observedDbClockUtc;
  if(current.index.redactedSummary.indexSha256!==page.privateIndexSha256||at(clock)<at(page.observedDbClockUtc)||at(final)<at(clock)||at(final)-at(page.observedDbClockUtc)>120000)
   hold("EMPTY_CANDIDATE_FINAL_CLOCK_OR_INDEX_DRIFT");
  // A green SOURCE run only publishes the original PRE instructions. Its
  // absent PRE can still be due later in this original service partition.
  // Without a queue grant, the bounded reader may certify an empty final
  // eligible set only after the last possible original T6 cutoff.
  if(page.privateSourceScope.horizon!=="T-6h"||at(final)<at(page.privateSourceScope.expectedServiceWindowEndUtc)-21600000)
   throw new P6ConditionalPostPlanningUnavailable("ORIGINAL_PRE_WINDOW_STILL_OPEN");
  return {status:"CONDITIONAL_POST_PUBLICATION_CENSORED_NO_ELIGIBLE_GROUP",observedAtUtc:final,policyCommitmentSha256:c.policyCommitmentSha256,
   sourceQuerySha256,runDayIndex,indexRevision:index.revision,indexSha256:page.privateIndexSha256,signedCandidateCount:page.pageCandidateCount,
   actualEligibleCount:0,postPacketsIssued:0,providerCalls:0,paidReservations:0,phase6PaidGo:false};
 }
 const retainedCandidates=page.privateCandidates.filter((p:any)=>eligible.has(p.flightInstanceId)&&(!input.prePacketSha256||p.expectedPacketSha256===input.prePacketSha256))
  .sort((a:any,b:any)=>a.expectedSelectedTNativeUtc.localeCompare(b.expectedSelectedTNativeUtc)||a.flightInstanceId.localeCompare(b.flightInstanceId));
 if(!retainedCandidates.length||input.prePacketSha256&&retainedCandidates.length!==1)hold("NO_REAL_ELIGIBLE_PROSPECTIVE_T6_GROUP");
 // The actual T6 audit allows an observation until W, but the signed POST
 // producer must publish strictly before the earlier prearm boundary.
 // A retained earliest service can already be unpublishable while a later
 // eligible peer is still prospective. Never let that first peer consume
 // the only group attempt or the standalone signed-review lookup.
 // This screen removes only impossible fixed bounds; it grants no POST
 // eligibility, and the fresh exact packet/identity/rights/clock builder
 // below still runs unchanged. Explicit owner-selected tasks never fall
 // through to another task, and missing/malformed evidence remains a HOLD.
 // The final packet builder cannot extend the current authenticated day
 // review. Screen both signed index bounds before preferring a witnessed
 // peer; otherwise a later impossible peer can mask an earlier viable one.
 // The final fresh review and every existing retention check remain mandatory.
 const observed=at(page.observedDbClockUtc),existingLatest=at(page.privateDayIndexExistingHardLatestUtc);
 if(!Number.isSafeInteger(n.maximumPrivateRetentionHours)||n.maximumPrivateRetentionHours<1||n.maximumPrivateRetentionHours>168)
  hold("PROSPECTIVE_NATIVE_RETENTION_POLICY");
 // The fresh builder must preserve every already signed route window.
 // Screen the same immutable maximum existing hard-latest before picking
 // the preferred tier. Using the planning clock for the rolling maximum
 // is conservative; the actual builder still uses its own fresh clock.
 const sharedExpiry=Math.min(at(page.privateSourceQueryRetentionNotAfterUtc),
  at(page.privateDayIndexRetentionNotAfterUtc),at(page.privateDayIndexValidUntilUtc),at(c.policy.pairPolicy.expiresUtc),
  observed+n.maximumPrivateRetentionHours*3600000);
 const candidates=retainedCandidates.filter((p:any)=>{
  const d=eligible.get(p.flightInstanceId) as any,w=conditionalPostWindow(p.expectedSelectedTNativeUtc,c.policy.requestPolicy);
  if(d.expectedSignedPacketSha256!==p.expectedPacketSha256||
     d.selectedScheduledDepartureUtc!==p.expectedSelectedTNativeUtc||at(d.assessmentWatermarkUtc)!==w.W)
   hold("PROSPECTIVE_CANDIDATE_CLOCK_OR_TASK_DRIFT");
  const expires=Math.min(sharedExpiry,at(d.sourceExpiresAtUtc));
  return conditionalPostWindowStillProspective(w,observed)&&expires>w.W+120000&&expires>=existingLatest;
 });
 if(!candidates.length)throw new P6ConditionalPostPlanningUnavailable("NO_PROSPECTIVE_CONDITIONAL_T6_POST_WINDOW");
 // Preserve witnessed preference when its custody is approved. Without that
 // approval a retained standalone candidate is independently eligible for
 // review, not for admission: its actual signed missingness is still required.
 // Never replace an explicitly selected task or turn missing custody into a
 // witnessed success. Select first, then run only the applicable preflight.
 // One authenticated day snapshot, reused for alternative exact read-only
 // candidates. Only a positively verified immutable lifetime/clock conflict
 // permits another peer. Missing/corrupt custody, uncertain readback and
 // explicit selection remain hard holds; no provider or writer is reached.
 let current:any,readExactPreEntry:ReturnType<typeof exactPreEntryReader>|undefined;
 // A compiled standalone-only policy explicitly excludes witnessed custody.
 // During automatic planning, that known route exclusion is local to the
 // original query, not a failed shared preflight. Never downgrade an actual
 // preflight failure or substitute a different explicitly selected task.
 let remaining=!input.prePacketSha256&&c.witnessedT24CustodyApproved===false?
  candidates.filter((p:any)=>p.expectedT24ReceiptSha256===undefined):candidates;
 if(!remaining.length)throw new P6ConditionalPostPlanningUnavailable("WITNESSED_T24_CUSTODY_NOT_APPROVED");
 // A completed exact packet read supplies a newer authenticated clock.
 // Re-screen unattempted peers before opening another restricted read.
 // This changes no signed window, retention bound or selection authority.
 let latestReadAt=observed;
 const chooseSigned=async()=>{
  while(remaining.length){
   remaining=remaining.filter((p:any)=>conditionalPostWindowStillProspective(conditionalPostWindow(p.expectedSelectedTNativeUtc,c.policy.requestPolicy),latestReadAt));
   if(!remaining.length)break;
   let selected=input.prePacketSha256?remaining[0]:
    remaining.find((p:any)=>(p.expectedT24ReceiptSha256!==undefined)===c.witnessedT24CustodyApproved)??remaining[0];
   const standalone=selected.expectedT24ReceiptSha256===undefined;
   let buildStandalone:StandaloneReviewMaterial|undefined,preReview:P6StandaloneT6PreReviewResult|undefined;
   if(standalone){
    // Load optional custody only for the selected standalone route. An unused
    // standalone configuration cannot veto a witnessed peer or an empty page.
    const taskDigests=remaining.filter((p:any)=>p.expectedT24ReceiptSha256===undefined).map((p:any)=>p.expectedPacketSha256 as string);
    if(taskDigests.some((d:string)=>!H.test(d))||new Set(taskDigests).size!==taskDigests.length)hold("STANDALONE_CANDIDATE_TASK_SCOPE");
    buildStandalone=await input.readStandaloneReview?.(taskDigests);
    if(!buildStandalone)throw new P6ConditionalPostPlanningUnavailable("STANDALONE_T6_SIGNED_PRE_REVIEW_REQUIRED");
    const b=buildStandalone!,reviewClock=await r.preflightStandalone();
    preReview=verifyP6StandaloneT6PreAndIndependentReviews(b.trust,b.preReviewWire,reviewClock);
    const policy=JSON.parse(b.trust.policyBytes.toString("utf8")),reviewed=preReview.privatePreReceipt,o=reviewed.observation;
    if(policy.reviewedCodeSha!==c.policy.reviewedCodeSha||policy.standaloneNoT24ProtocolSha256!==c.dailyPolicy.conditionalLaterPermitReview?.standaloneNoT24ProtocolSha256||
     policy.contractSha256!==hash(c.prePolicy.contract)||policy.profileSha256!==hash(c.prePolicy.profile)||
     b.independentReviewerPublicKeyPem!==b.trust.independentReviewerPublicKeyPem||b.independentReviewerPublicKeyPem.length>3000)hold("STANDALONE_T6_POLICY_OR_REVIEWER_SCOPE");
    // The signed review identifies one exact task. Never let an earlier
    // unrelated standalone peer steal its selection; an explicit selector
    // stays exact, because candidates above are already filtered by it.
    const matches=remaining.filter((v:any)=>v.expectedT24ReceiptSha256===undefined&&v.expectedPacketSha256===reviewed.stage14TaskPacketSha256&&
     v.flightInstanceId===o.serviceKey&&v.expectedSelectedTNativeUtc===o.firstScheduledDepartureUtc);
    if(o.runDayIndex!==runDayIndex||matches.length!==1)hold("STANDALONE_T6_REVIEW_NOT_IN_SELECTED_SCOPE");
    selected=matches[0];
   }else await r.preflight();
   current??=await readP6CurrentPostPublicationDay(readerClient,trust,runDayIndex);
   if(current.index.redactedSummary.indexSha256!==page.privateIndexSha256)hold("CURRENT_DAY_CHANGED_BEFORE_REVIEW");
   readExactPreEntry??=exactPreEntryReader(current,sourceQuerySha256);
   const found=readExactPreEntry(selected.expectedPacketSha256),pre=await readP6ConditionalPostExactPre(readerClient,trust,found,selected.expectedPacketSha256);
   try{
    const readAt=at(pre.observedDbClockUtc),w=conditionalPostWindow(selected.expectedSelectedTNativeUtc,c.policy.requestPolicy);
    if(readAt<latestReadAt||readAt-observed>120000)hold("CANDIDATE_PACKET_READ_CLOCK");
    latestReadAt=readAt;
    if(pre.status==="EXPIRED_NO_USE"){
     if(input.prePacketSha256)return hold("NO_PROSPECTIVE_CONDITIONAL_T6_POST_WINDOW");
     remaining=remaining.filter((p:any)=>p.expectedPacketSha256!==selected.expectedPacketSha256);
     continue;
    }
    // The source audit is not the lifetime of this exact private Stage14
    // packet. Do not spend the only query opportunity on an impossible anchor.
    const exactExpiry=Math.min(sharedExpiry,at(pre.expiresAtUtc),
     at((eligible.get(selected.flightInstanceId) as any).sourceExpiresAtUtc),
     ...(standalone?[at(JSON.parse(buildStandalone!.trust.policyBytes.toString("utf8")).pairPolicy.expiresUtc)]:[]));
    if(exactExpiry<=w.W+120000||exactExpiry<existingLatest||!conditionalPostWindowStillProspective(w,readAt)){
     if(input.prePacketSha256)hold("NO_PROSPECTIVE_CONDITIONAL_T6_POST_WINDOW");
     remaining=remaining.filter((p:any)=>p.expectedPacketSha256!==selected.expectedPacketSha256);
     continue;
    }
    // Reuse the existing actual evidence and final current-day read before
    // signing. If this exact, authenticated member loses only its prospective
    // window during those reads, try another already eligible member. There
    // is no catch around a writer, signer, provider or uncertain read.
    const actual=standalone?await r.readStandalonePre({trust:buildStandalone!.trust,preReview:preReview!,prePacketBytes:pre.bytes,page}):
     await r.withPre(pre.bytes,readP6ActualConditionalPreGroup);
    const fresh=await readP6CurrentPostPublicationDay(readerClient,trust,runDayIndex);
    const actualAt=at(actual.observedDbClockUtc),freshAt=at(fresh.index.redactedSummary.observedDbClockUtc);
    if(actualAt<readAt||freshAt<actualAt)hold("CANDIDATE_PACKET_READ_CLOCK");
    if(actual.privatePre.observation.serviceKey!==selected.flightInstanceId||
       actual.privatePre.observation.firstScheduledDepartureUtc!==selected.expectedSelectedTNativeUtc)
     hold("PROSPECTIVE_CANDIDATE_CLOCK_OR_TASK_DRIFT");
    try{
     return buildP6ConditionalPostPacket({resources:r,actual,page,current:fresh,authority,trust,
      githubRunId:input.githubRunId,prePacketExpiresAtUtc:pre.expiresAtUtc,...(standalone?{standalone:{...buildStandalone!,prePacketBytes:pre.bytes}}: {})});
    }catch(e){
     if(!(e instanceof P6ConditionalPostCandidateWindowElapsed)||input.prePacketSha256)throw e;
     // The builder already checked the current index digest, actual original
     // scope, actual clock and capacity before issuing this local refusal.
     latestReadAt=freshAt;current=fresh;
     remaining=remaining.filter((p:any)=>p.expectedPacketSha256!==selected.expectedPacketSha256);
    }
   }finally{if(pre.status==="RETAINED")pre.bytes.fill(0);}
  }
  throw new P6ConditionalPostPlanningUnavailable("NO_PROSPECTIVE_CONDITIONAL_T6_POST_WINDOW");
 };
 const b=await chooseSigned(),review=b.privateWire.review;
 await publishP6PrivateSourcePostOnce({client:publisherClient,pins:b.privatePins,wire:b.privateWire,reviewerPublicKeyPem:trust.postReviewerPublicKeyPem,packetBytes:b.privatePacketBytes,
  scope:{privateStoragePublicationApproved:true,separateProviderContentRightsReviewApproved:true,existingChildOrPaidDispatchApproved:false,adbAutoCollect:"0",phase6ProcessArmed:"0",
   approvedMainCodeSha:trust.reviewedCodeSha,expectedPublisherSessionLogin:n.expectedPublisherSessionLogin,approvedRetentionNotAfterUtc:review.retentionNotAfterUtc,reviewedRightsSha256:trust.rightsSha256,
   externalReviewEvidenceSha256:review.externalReviewEvidenceSha256,persistVerifiedReviewWire:true,expectedSourceDayRegistryLogicalPath:b.privateSource.filePath,expectedSourceDayRegistrySha256:b.privateSource.fileSha256}});
 const stored=await readP6StoredPrivateReviewOnce({client:readerClient,trust,scope:ro,selector:{kind:"POST",runDayIndex,shardIndex:review.shardIndex,logicalPath:review.logicalPath,contentSha256:review.contentSha256}}),
  receipt=await readP6PrivateSourcePostOnce(readerClient,stored.pins,stored.wire,stored.publicKeyPem);
 return appendP6ConditionalPost(input,n,b,receipt,path);
}
async function appendP6ConditionalPost(input:ConditionalPublicationInput,n:any,b:any,receipt:any,path:string){
 const {resources:r,readerClient,publisherClient,trust,authority,runDayIndex,sourceQuerySha256}=input,c=r.compiled,review=b.privateWire.review;
 const next=buildP6PostDayAppend({currentDay:await readP6CurrentPostPublicationDay(readerClient,trust,runDayIndex),signedPacket:b,receipt,
  authority:{...authority,conditionalProductionTrust:c.trust,conditionalProductionCompiled:c,githubRunId:input.githubRunId},trust});
 if(next.status!=="DELEGATED_POST_DAY_APPEND_AWAIT_PUBLICATION_NO_GO")hold("APPEND_UNKNOWN_NO_REPLAY");
 await publishP6DayEpochIndexRevisionOnce({client:publisherClient,pins:next.privatePins,wire:next.privateWire,publicKeyPem:trust.dayReviewerPublicKeyPem,indexBytes:next.privateIndexBytes,
  scope:{privateDayIndexStorageApproved:true,independentProviderContentsReviewApproved:true,existingPaidDispatchApproved:false,adbAutoCollect:"0",phase6ProcessArmed:"0",expectedPublisherSessionLogin:n.expectedPublisherSessionLogin,
   approvedCodeSha:trust.reviewedCodeSha,approvedCalendarSha256:trust.calendarSha256,approvedRightsSha256:trust.rightsSha256,approvedRetentionNotAfterUtc:next.privateWire.review.retentionNotAfterUtc,persistVerifiedReviewWire:true}});
 const after=await readP6CurrentPostPublicationDay(readerClient,trust,runDayIndex),packet=JSON.parse(b.privatePacketBytes.toString("utf8")),hit=inspectP6IndexedPostRequests(after,packet.reviewed.requestSha256).hit;
 if(!hit||hit.filePath!==path||hit.fileSha256!==review.contentSha256||after.index.redactedSummary.indexSha256!==next.indexSha256)hold("INDEPENDENT_FINAL_APPEND_READBACK");
 const routingIntentSha256=sha(JSON.stringify(["phase6-reviewed-shard-handoff-v39","POST",runDayIndex,hit.shardIndex,hit.filePath,hit.fileSha256,hit.sourceRegistryFilePath,hit.sourceRegistrySha256,hit.notBeforeUtc,hit.hardLatestUtc]));
 return {status:"CONDITIONAL_POST_PACKET_AND_DAY_APPEND_VERIFIED_NO_GO",observedAtUtc:after.index.redactedSummary.observedDbClockUtc,policyCommitmentSha256:c.policyCommitmentSha256,
  sourceQuerySha256,runDayIndex,indexRevision:next.revision,indexSha256:next.indexSha256,shardIndex:hit.shardIndex,postPacketSha256:hit.fileSha256,routingIntentSha256,
  childDispatchEarliestUtc:hit.notBeforeUtc,postDispatchEarliestUtc:packet.reviewed.postDispatchEarliestUtc,postDispatchHardLatestUtc:hit.hardLatestUtc,
  assessmentWatermarkUtc:(packet.conditionalPostSourceBinding??packet.standaloneT6PostSourceBinding).assessmentWatermarkUtc,providerCalls:0,paidReservations:0,phase6PaidGo:false};
}
