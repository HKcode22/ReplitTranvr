/** Independently recompute the exact Stage14 selected inputs against the
 * existing restricted V0079 SOURCE reader. No provider calls, new roles,
 * source writes, or trust in selected feature values supplied by the native
 * publisher. This reads a genuine current original; it does not certify
 * that a separate archive has retained a field. That authority is distinct.
 */
import {compileP5EOneBoundOriginalReadonly,compileP5EBoundOriginalBatchReadonly,type P5EReadOnlyPgPool} from "./phase5AmendmentEOriginalFidsReadonlyCompiler_v39";
import {selectP5EStage14BoundRouteFeatures} from "./phase5AmendmentEStage14BoundRouteFeatures_v39";
import {readP5ExactConditionalPermitPage,type P5SignedConditionalFeatureReadScope} from "./phase5ConditionalBoundSourceReview_v39";
import {P5_CURRENT_CONDITIONAL_REVIEW_LEAD_SECONDS} from "./phase5ConditionalFidsServiceRecovery_v39";
import {selectP5EReviewedSupplementalFeatures,type P5EReviewedSupplementalBundle} from "./phase5AmendmentESignedSupplementalFeatures_v39";
import {phase7SelectedFeatureDigest} from "./phase7SignedPreFieldProof_v39";
import {hashPhase7DurableCandidate} from "./phase7DurableDerivedBundleCandidate_v39";
import type {P5Stage14SingleFlightPrePermit} from "./phase5V0079SingleBoundFlightPreWriter_v39";
import type {PreFeatureInput} from "./preSnapshotBuilder_v3";
const FIDS=["operating_carrier","scheduled_arrival_utc","provider_revised_departure_utc","reported_pre_departure_status"] as const;
const H=/^[a-f0-9]{64}$/;
const hold=(s:string):never=>{throw Error("HOLD_P7_INDEPENDENT_PRE_SOURCE_"+s);};
const clock=(x:string)=>{const n=Date.parse(x);if(!Number.isFinite(n)||new Date(n).toISOString()!==x)hold("CLOCK");return n};
const offset={"T-24h":86400000,"T-6h":21600000,"T-90m":5400000} as const;
const signature=(f:PreFeatureInput|undefined)=>f?.value===null||f?.value===undefined?null:phase7SelectedFeatureDigest(f);
type Readback={normalizedMember:Record<string,unknown>;observedDbClockUtc:string;sourceExpiresAtUtc:string};
export function recomputeP7ExactSelectedFeatures(p:Readonly<P5Stage14SingleFlightPrePermit>,original:P5EReviewedSupplementalBundle,read:Readonly<Readback>,externalContentUseReviewSha256:string){
 if(!p||!read||!Object.hasOwn(offset,p.horizon)||!H.test(externalContentUseReviewSha256)||
  original.externalSourceAndContentsReviewReceiptSha256!==externalContentUseReviewSha256||
  original.flightInstanceId!==p.flightInstanceId||original.populationQueryId!==p.expectedSourcePopulationQueryId||
  original.originalResponseSha256!==p.expectedSourceResponseSha256||
  !p.reviewedSupplementalFeatureBundle||
  p.reviewedSupplementalFeatureBundle.externalSourceAndContentsReviewReceiptSha256!==externalContentUseReviewSha256)hold("BOUND_ORIGINAL_OR_REVIEW_POLICY");
 const n=clock(read.observedDbClockUtc),expiry=clock(read.sourceExpiresAtUtc),cutoff=clock(p.selectedTNativeUtc)-offset[p.horizon];
 const m=read.normalizedMember,available=m.available_at instanceof Date?m.available_at.toISOString():typeof m.available_at==="string"?new Date(m.available_at).toISOString():hold("MEMBER_CLOCK");
 if(n>=cutoff||expiry<=cutoff||clock(available)>n||m.dep_airport_icao!==p.airportIcao||
  (p.expectedDestinationIcao!==undefined&&p.expectedDestinationIcao!==m.arr_airport_icao))hold("LIVE_EXACT_ROUTE");
 const ownCutoff=new Date(cutoff).toISOString(),destination=typeof m.arr_airport_icao==="string"?m.arr_airport_icao:null;
 const route=selectP5EStage14BoundRouteFeatures({flightInstanceId:p.flightInstanceId,horizon:p.horizon,selectedNativeTUtc:p.selectedTNativeUtc,cutoffUtc:ownCutoff,issuedAtUtc:read.observedDbClockUtc,
  expectedOriginalResponseSha256:p.expectedSourceResponseSha256,expectedPopulationQueryId:p.expectedSourcePopulationQueryId,originalSourceUseIndependentlyReviewedOutsideThisFunction:true,
  normalizedMember:{analytic_identity_id:m.analytic_identity_id,population_query_id:m.population_query_id,response_hash:m.response_hash,dep_airport_icao:m.dep_airport_icao,arr_airport_icao:m.arr_airport_icao,available_at:m.available_at,fids_retrieval_utc:m.fids_retrieval_utc}}).features;
 const args={flightInstanceId:p.flightInstanceId,horizon:p.horizon,selectedNativeTUtc:p.selectedTNativeUtc,cutoffUtc:ownCutoff,issuedAtUtc:read.observedDbClockUtc,sourceOriginalSha256:p.expectedSourceResponseSha256,sourcePopulationQueryId:p.expectedSourcePopulationQueryId,memberAvailableAtUtc:available,originIcao:p.airportIcao,destinationIcao:destination};
 const actual=selectP5EReviewedSupplementalFeatures({...args,bundle:original}).features;
 const frozen=selectP5EReviewedSupplementalFeatures({...args,bundle:p.reviewedSupplementalFeatureBundle!}).features;
 // Every actual FIDS field must be present with its exact value, availability
 // and provenance; a permit cannot omit or change a real present original.
 for(const f of FIDS)if(signature(actual.find(x=>x.featureName===f))!==signature(frozen.find(x=>x.featureName===f)))hold("FIDS_FEATURE_DRIFT");
 const selected=[...route,...frozen];
 if(new Set(selected.map(x=>x.featureName)).size!==selected.length||selected.length>16)hold("SELECTED_DENOMINATOR");
 const out={observedDbClockUtc:read.observedDbClockUtc,sourceExpiresAtUtc:read.sourceExpiresAtUtc,permitSha256:hashPhase7DurableCandidate(p),
  selectedCount:selected.filter(x=>x.value!==null&&x.value!==undefined).length,providerCalls:0,databaseWrites:0,phase6PaidGo:false};
 return Object.freeze(Object.defineProperties(out,{privateSelectedFeatures:{value:Object.freeze(selected),enumerable:false},
  privateWeatherScope:{value:Object.freeze({flightInstanceId:p.flightInstanceId,originIcao:p.airportIcao,destinationIcao:destination,memberAvailableAtUtc:available,observedDbClockUtc:read.observedDbClockUtc}),enumerable:false}})) as typeof out&{readonly privateSelectedFeatures:readonly PreFeatureInput[];readonly privateWeatherScope:Readonly<{flightInstanceId:string;originIcao:string;destinationIcao:string|null;memberAvailableAtUtc:string;observedDbClockUtc:string}>};
}
const actualSourceReadbacks=new WeakSet<object>();
const conditionalReadbackLead=new WeakMap<object,number>();
export function requireP7ActualSourceReadback(x:object){if(!actualSourceReadbacks.has(x))hold("ACTUAL_SOURCE_READBACK_REQUIRED");}
/** Preserve the exact lead of the actual conditional read, not a claim
 * carried by a permit or a caller-supplied serialized receipt. Native
 * readbacks have no conditional lead. Existing reviewed floor is intact. */
export function readP7ActualConditionalReviewLeadSeconds(x:object){
 requireP7ActualSourceReadback(x);
 return conditionalReadbackLead.get(x);
}
export async function readP7ExactSelectedFeatures(pool:P5EReadOnlyPgPool,p:Readonly<P5Stage14SingleFlightPrePermit>,externalContentUseReviewSha256:string){
 if(!p||!Object.hasOwn(offset,p.horizon)||!H.test(externalContentUseReviewSha256))hold("PERMIT");
 const cutoff=new Date(clock(p.selectedTNativeUtc)-offset[p.horizon]).toISOString();
 const a=await compileP5EOneBoundOriginalReadonly(pool,{manifestSha256:p.manifestSha256,queryDigestSha256:p.queryDigestSha256,flightInstanceId:p.flightInstanceId,
  expectedPopulationQueryId:p.expectedSourcePopulationQueryId,expectedResponseSha256:p.expectedSourceResponseSha256,expectedRightsReviewSha256:p.expectedReviewedSourceRightsSha256,expectedSelectedNativeTUtc:p.selectedTNativeUtc,
  expectedForecastCutoffUtc:cutoff,expectedOriginIcao:p.airportIcao,externalContentUseReviewSha256,
  prospectivePermit:p});
 if(a.status!=="EXACT_SOURCE_COVERED_FEATURE_PACKET_DRAFT_NOT_SIGNED"||!a.privateReadback||Object.getOwnPropertyDescriptor(a,"privateReadback")?.enumerable!==false||a.providerCalls!==0||a.dbWrites!==0)hold("ACTUAL_SOURCE_READBACK");
 const out=recomputeP7ExactSelectedFeatures(p,a.bundle,a.privateReadback!,externalContentUseReviewSha256);
 actualSourceReadbacks.add(out);return out;
}

/** Same independent exact source/Stage14 guards, one full original and
 * normalized population read for the entire existing 96-permit page. Both
 * reviewer processes will execute this independently; no shared trust or
 * original cache between signers. */
export async function readP7ExactSelectedFeaturesPage(pool:P5EReadOnlyPgPool,permits:readonly P5Stage14SingleFlightPrePermit[],externalContentUseReviewSha256:string){
 if(!Array.isArray(permits)||permits.length<1||permits.length>96||!H.test(externalContentUseReviewSha256))hold("PAGE_SCOPE");
 const p=permits[0];
 const a=await compileP5EBoundOriginalBatchReadonly(pool,{source:{
  manifestSha256:p.manifestSha256,queryDigestSha256:p.queryDigestSha256,reviewedReleaseSha256:p.expectedReviewedReleaseSha256,
  rightsReviewSha256:p.expectedReviewedSourceRightsSha256,providerContractSha256:p.expectedProviderContractSha256,earlyDrawSha256:p.expectedEarlyDrawSha256,
  runDayIndex:p.runDayIndex,slot:p.slot,horizon:p.horizon,airportIcao:p.airportIcao,expectedSourceGithubRunId:p.expectedGithubSourceRunId,maxPopulationStalenessSeconds:p.maxPopulationStalenessSeconds},
  expectedPopulationQueryId:p.expectedSourcePopulationQueryId,expectedResponseSha256:p.expectedSourceResponseSha256,
  externalContentUseReviewSha256,prospectivePermits:permits,selected:permits.map(z=>{
   if(!Object.hasOwn(offset,z.horizon))hold("PERMIT_HORIZON");
   return {flightInstanceId:z.flightInstanceId,expectedSelectedNativeTUtc:z.selectedTNativeUtc,expectedForecastCutoffUtc:new Date(clock(z.selectedTNativeUtc)-offset[z.horizon]).toISOString(),expectedMemberAvailableUtc:null};
  })});
 const reads=a.privatePermitReadbacks;
 if(a.providerCalls!==0||a.dbWrites!==0||a.originalBodyReadCount!==1||a.matchedCount!==permits.length||
  !reads||reads.length!==permits.length||Object.getOwnPropertyDescriptor(a,"privatePermitReadbacks")?.enumerable!==false)hold("EXACT_PAGE_SOURCE_READBACK");
 if(reads===null)return hold("EXACT_PAGE_SOURCE_READBACK");
 const out=reads.map((v,i)=>{
  if(v.flightInstanceId!==permits[i].flightInstanceId)hold("EXACT_PAGE_ORDER");
  const x=recomputeP7ExactSelectedFeatures(permits[i],v.bundle,v,externalContentUseReviewSha256);
  actualSourceReadbacks.add(x);return x;
 });
 return Object.freeze(out);
}

/** Explicit separate conditional proof read, staged only. Both independent
 * authorities must authenticate the same prospective conditional policy and
 * signed SOURCE scope outside this function. Never route a conditional
 * permit into the native compiler or infer policy from a permit. No key,
 * Packet B release, producer publication or physical-leg claim is made. */
export async function readP7ExactConditionalSelectedFeaturesPage(pool:P5EReadOnlyPgPool,permits:readonly P5Stage14SingleFlightPrePermit[],scope:P5SignedConditionalFeatureReadScope){
 const a=await readP5ExactConditionalPermitPage(pool,scope,permits),reads=a.privatePermitReadbacks;
 if(a.conditionalFeatureReview.providerCalls!==0||a.conditionalFeatureReview.databaseWrites!==0||
    !reads||reads.length!==permits.length||Object.getOwnPropertyDescriptor(a,"privatePermitReadbacks")?.enumerable!==false)
  return hold("EXACT_CONDITIONAL_PAGE_SOURCE_READBACK");
 return Object.freeze(reads.map((v,i)=>{
  const p=permits[i];
  if(v.flightInstanceId!==p.flightInstanceId)return hold("EXACT_CONDITIONAL_PAGE_ORDER");
  const x=recomputeP7ExactSelectedFeatures(p,v.bundle,v,scope.externalContentUseReviewSha256);
  if(!Number.isSafeInteger(scope.minimumReviewLeadSeconds)||scope.minimumReviewLeadSeconds<P5_CURRENT_CONDITIONAL_REVIEW_LEAD_SECONDS||
     scope.minimumReviewLeadSeconds>3600)hold("CONDITIONAL_REVIEW_LEAD_SCOPE");
  actualSourceReadbacks.add(x);conditionalReadbackLead.set(x,scope.minimumReviewLeadSeconds);return x;
 }));
}

/** Separate scope port: each authority must independently authenticate the
 * exact signed SOURCE query and the protected conditional feature purpose.
 * No mixed page, native fallback or inference of authority from a permit. */
export type P7ConditionalProofScopePort={readExactSignedConditionalScope(p:Readonly<P5Stage14SingleFlightPrePermit>):Promise<P5SignedConditionalFeatureReadScope>};
export async function readP7ReviewedTierSelectedFeaturesPage(pool:P5EReadOnlyPgPool,permits:readonly P5Stage14SingleFlightPrePermit[],nativeDigest:string,conditional?:P7ConditionalProofScopePort){
 if(!Array.isArray(permits)||permits.length<1||permits.length>96)return hold("PAGE_SCOPE");
 const first=permits[0].identityEvidenceTier==="CONDITIONAL_QUERY_FILTERED_SERVICE";
 if(permits.some(p=>(p.identityEvidenceTier==="CONDITIONAL_QUERY_FILTERED_SERVICE")!==first))return hold("MIXED_IDENTITY_TIERS");
 if(!first)return readP7ExactSelectedFeaturesPage(pool,permits,nativeDigest);
 if(typeof conditional?.readExactSignedConditionalScope!=="function")return hold("INDEPENDENT_CONDITIONAL_SCOPE_REQUIRED");
 const scope=await conditional.readExactSignedConditionalScope(permits[0]);
 return readP7ExactConditionalSelectedFeaturesPage(pool,permits,scope);
}
export async function readP7ReviewedTierSelectedFeatures(pool:P5EReadOnlyPgPool,p:Readonly<P5Stage14SingleFlightPrePermit>,nativeDigest:string,conditional?:P7ConditionalProofScopePort){
 if(p.identityEvidenceTier!=="CONDITIONAL_QUERY_FILTERED_SERVICE")return readP7ExactSelectedFeatures(pool,p,nativeDigest);
 return (await readP7ReviewedTierSelectedFeaturesPage(pool,[p],nativeDigest,conditional))[0];
}
