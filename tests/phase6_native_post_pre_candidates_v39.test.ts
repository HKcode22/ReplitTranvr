import {createHash,generateKeyPairSync} from "node:crypto";
import {describe,it,expect} from "vitest";
import {selectP6CommittedNativeSourceQuery,deriveP6CommittedNativeQueryScope} from "../server/lib/disruption/phase6StoredSourceNativeCandidateAudit_v39.mjs";
const h=(b:Buffer|string)=>createHash("sha256").update(b).digest("hex"),H=(c:string)=>c.repeat(64);
function fixture(){
 const trust={independentStudyTrustPinsApproved:true,reviewedCodeSha:"a".repeat(40),
  manifestSha256:H("a"),rightsSha256:H("b"),releaseSha256:H("c"),calendarSha256:H("d")};
 const q={schema:"v39.phase5.github-source-one-query-template.v2",manifestSha256:trust.manifestSha256,
  queryDigestSha256:H("e"),plan:{independentlyApprovedSourceAndRetention:true,githubOnlyOwnerApproved:true,
   reviewedProviderRightsSha256:trust.rightsSha256,reviewedReleaseSha256:trust.releaseSha256,
   openapiSha256:H("f"),expectedEarlyDrawSha256:H("1"),day:{scheduledStartUtc:"2027-02-10T11:00:00.000Z"},
   sourcePartition:{schema:"v39.phase5.amendment-c.source-segment-partition.v1",windowShape:"4h",segmentIndex:1,
    partitionIndex:1,verifiedProviderMaxRangeMinutes:60,reviewedProviderRangeEvidenceSha256:H("2")},
   acquisition:{runDayIndex:1,slot:"HUB",horizon:"T-6h",icao:"WSSS",providerQueryDirection:"Departure",
    apiUnitsPerAttempt:2,maxAttempts:1,serviceWindowStartUtc:"2027-02-10T11:00:00.000Z",serviceWindowEndUtc:"2027-02-10T12:00:00.000Z"}}};
 const bytes=Buffer.from(JSON.stringify(q)),path="data-collection/phase5/frozen/sourceq_synthetic_query.json";
 const registry=Buffer.from(JSON.stringify({schema:"v39.phase5.signed-per-day-source-batch-readonly.v1",
  manifestSha256:trust.manifestSha256,runDayIndex:1,entries:[{filePath:path,expectedPacketSha256:h(bytes),
   expectedQueryDigestSha256:q.queryDigestSha256}]}));
 const registryPath="data-collection/phase5/frozen/source_synthetic_registry.json";
 const parsed={schema:"v39.phase6.run-day-scoped-append-only-index.v1",runDayIndex:1,revision:1,
  manifestSha256:trust.manifestSha256,calendarSha256:trust.calendarSha256,reviewedCodeSha:trust.reviewedCodeSha,
  reviewedRightsSha256:trust.rightsSha256,reviewedReleaseSha256:trust.releaseSha256,
  entries:[{lane:"SOURCE",runDayIndex:1,shardIndex:1,filePath:registryPath,fileSha256:h(registry),
    notBeforeUtc:"2027-02-10T04:00:00.000Z",hardLatestUtc:"2027-02-10T04:30:00.000Z"}]};
 const indexBytes=Buffer.from(JSON.stringify(parsed)),selector={runDayIndex:1,indexRevision:1,indexSha256:h(indexBytes),queryDigestSha256:q.queryDigestSha256};
 const index:any={redactedSummary:{status:"SIGNED_DAY_EPOCH_FULL_REGISTRY_READONLY_NO_DISPATCH",indexSha256:h(indexBytes),
  indexRevision:1,runDayIndex:1,externalEd25519ReviewerVerified:true,restrictedPrivatePg16ReaderVerified:true,
  actualPrivateRegistryBytesRead:true,providerCalls:0,databaseWrites:0,phase6PaidGo:false,
  observedDbClockUtc:"2027-02-10T04:40:00.000Z"}};
 Object.defineProperties(index,{privateParsedIndex:{value:parsed,enumerable:false},privateCurrentIndexBytes:{value:indexBytes,enumerable:false},
  getFrozen:{value:(p:string)=>{if(p!==registryPath)throw Error("unexpected");return registry},enumerable:false}});
 const receipt:any={redactedSummary:{status:"VERIFIED_ONE_PRIVATE_PACKET_BYTE_TRANSPORT_NO_GO",kind:"SOURCE_QUERY_PACKET",
  verifiedEd25519Review:true,runDayIndex:1,shardIndex:1,contentSha256:h(bytes),providerCalls:0,databaseWrites:0,githubDispatches:0}};
 Object.defineProperties(receipt,{privateBytes:{value:bytes,enumerable:false},privateLogicalPath:{value:path,enumerable:false}});
 const policy={independentNativeCandidateReadOnlyApproved:true,maximumPopulationStalenessSeconds:3600,providerContractSha256:H("f")};
 return{trust,selector,index,receipt,policy};
}

function pendingFixture(){
 const f=fixture(),old=f.index.privateParsedIndex.entries[0],source=f.index.getFrozen(old.filePath);
 const sourceEntry={...old,publishedAtUtc:"2027-02-10T03:59:00.000Z",reviewEvidenceSha256:H("7"),
  sourceRegistryFilePath:null,sourceRegistrySha256:null};
 const laterPath="data-collection/phase5/frozen/later_synthetic_registry.json";
 const later=Buffer.from(JSON.stringify({schema:"v39.phase5.signed-later-pre-day-registry.v1",manifestSha256:f.trust.manifestSha256,
  reviewedCodeSha:f.trust.reviewedCodeSha,runDayIndex:1,shardIndex:1,sourceDayRegistryFilePath:old.filePath,
  sourceDayRegistrySha256:old.fileSha256,entries:[{filePath:"data-collection/phase5/frozen/pre_synthetic_packet.json",
   expectedPacketSha256:H("8"),expectedQueryDigestSha256:f.selector.queryDigestSha256,
   expectedFlightInstanceId:"flight_existing",expectedHorizon:"T-6h",expectedSelectedTNativeUtc:"2027-02-10T11:20:00.000Z"}]}));
 const prior={...f.index.privateParsedIndex,previousIndexSha256:null,entries:[sourceEntry]};
 const priorBytes=Buffer.from(JSON.stringify(prior));
 const current={...prior,revision:2,previousIndexSha256:h(priorBytes),entries:[sourceEntry,
  {...sourceEntry,lane:"LATER_PRE",filePath:laterPath,fileSha256:h(later),publishedAtUtc:"2027-02-10T04:10:00.000Z",
   notBeforeUtc:"2027-02-10T04:10:00.000Z",hardLatestUtc:"2027-02-10T05:20:00.000Z",
   sourceRegistryFilePath:old.filePath,sourceRegistrySha256:old.fileSha256}]};
 const raw=Buffer.from(JSON.stringify(current)),selector={...f.selector,indexRevision:2,indexSha256:h(raw)};
 const index:any={redactedSummary:{...f.index.redactedSummary,indexRevision:2,indexSha256:h(raw),
  observedDbClockUtc:"2027-02-10T04:40:30.000Z",authoritativeFlightSemanticAdmissionDone:false,githubChildDispatches:0}};
 Object.defineProperties(index,{privateParsedIndex:{value:current},privateCurrentIndexBytes:{value:raw},
  privatePreviousIndexBytes:{value:priorBytes},getFrozen:{value:(p:string)=>p===laterPath?later:source}});
 const scope={...deriveP6CommittedNativeQueryScope(f.receipt,selectP6CommittedNativeSourceQuery(index,selector,f.trust),
  selector,f.trust,f.policy),expectedSourceGithubRunId:"123456"};
 const candidate=(id:string,native:string)=>({flightInstanceId:id,sourcePopulationQueryId:"aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa",
  sourceResponseSha256:H("3"),manifestSha256:scope.manifestSha256,queryDigestSha256:scope.queryDigestSha256,
  runDayIndex:1,slot:scope.slot,horizon:scope.horizon,sourceAirportIcao:scope.airportIcao,selectedTNativeUtc:native,
  ownCutoffUtc:new Date(Date.parse(native)-21600000).toISOString(),actualMemberAvailableUtc:"2027-02-10T04:30:00.000Z",
  status:"ACTUAL_SOURCE_CANDIDATE_INDEPENDENT_REVIEW_REQUIRED",externalNativeTAndPhysicalIdentityReviewRequired:true,
  contentsRightsCertifiedHere:false,stage14PermitIssuedHere:false,providerCalls:0,databaseWrites:0});
 const candidates=[candidate("flight_existing","2027-02-10T11:25:00.000Z"),
  candidate("flight_new","2027-02-10T11:05:00.000Z"),candidate("flight_too_late","2027-02-10T10:55:15.000Z"),
  candidate("flight_future","2027-02-10T14:00:00.000Z")];
 const audit={schema:"v39.phase5.actual-source-native-flight-candidates-readonly.v1",
  status:"ACTUAL_SOURCE_CANDIDATE_REVIEW_NOT_PACKET_SIGNING",sourceGithubRunId:"123456",
  actualDbClockUtc:"2027-02-10T04:40:00.000Z",sourcePopulationQueryId:candidates[0].sourcePopulationQueryId,
  sourceResponseSha256:H("3"),queryDigestSha256:scope.queryDigestSha256,observedMemberCount:4,candidateCount:4,censoredCount:0,
  candidates,providerCalls:0,databaseWrites:0,signedPrePacketsCreated:0,phase6PaidGoGranted:false,
  providerContentsRightsCertified:false,physicalOperatingLegIndependentlyCertified:false,nativeTIndependentlyCertified:false,phase5ScientificFreezeGranted:false,
  classifications:{ACTUAL_SOURCE_CANDIDATE_INDEPENDENT_REVIEW_REQUIRED:4,CENSORED_AMBIGUOUS_SOURCE_IDENTITY:0,
   CENSORED_NONNATIVE_OR_UNCONFIRMED_OPERATING_MEMBER:0,CENSORED_MEMBER_NOT_AVAILABLE_BY_ACTUAL_DB_CLOCK:0,
   CENSORED_MISSING_NATIVE_T:0,CENSORED_SOURCE_TOO_STALE_OR_EXPIRED:0,CENSORED_SOURCE_ARRIVED_AFTER_OWN_CUTOFF:0,
   CENSORED_NO_PROSPECTIVE_PRE_LEAD:0,CENSORED_OUTSIDE_APPROVED_SOURCE_WINDOW:0}};
 const build=(x:any)=>{const bytes=Buffer.from(JSON.stringify(x));const a:any={
  status:"ACTUAL_COMMITTED_SOURCE_CANDIDATES_AWAIT_INDEPENDENT_PRE_REVIEW",runDayIndex:1,horizon:scope.horizon,
  candidateAuditSha256:h(bytes),observedMemberCount:4,candidateCount:4,censoredCount:0,actualDbClockUtc:x.actualDbClockUtc,
  providerCalls:0,databaseWrites:0,signedPrePacketsIssued:0,phase6PaidGo:false};
  Object.defineProperties(a,{privateAuditBytes:{value:bytes},privateSourceScope:{value:scope},
   privateSourceRegistrySha256:{value:old.fileSha256},privateSourceRegistryPath:{value:old.filePath},privateSourceRegistryBytes:{value:Buffer.from(source)}});return a;};
 return {a:build(audit),audit,build,index,selector,trust:f.trust};
}

import {selectP6PostNativePreCandidatePage,selectP6PostConditionalT6CandidatePage,readP6ActualNativePostPreCandidatePage,readP6ActualConditionalT6PostPreCandidatePage,proposeP6NativePostPhysicalWindow}
 from "../server/lib/disruption/phase6PostNativePreCandidateReadOnce_v39.mjs";
describe("native POST candidate pages require exact signed SOURCE and later PRE scope",()=>{
 it("projects signed permit candidates only, never counts them as actual PRE or leaks flight IDs",()=>{
  const f=pendingFixture();
  const args={index:f.index,selector:f.selector,trust:f.trust,sourceScope:f.a.privateSourceScope};
  const p=selectP6PostNativePreCandidatePage(args);
  expect(p).toMatchObject({status:"SIGNED_LATER_NATIVE_POST_CANDIDATE_PAGE_NOT_ACTUAL_PRE",totalCandidateCount:1,pageCandidateCount:1,remainingAfterPageCount:0,providerCalls:0,databaseWrites:0,phase6PaidGo:false});
  expect(p.privateCandidates).toEqual([{flightInstanceId:"flight_existing",
   expectedSelectedTNativeUtc:"2027-02-10T11:20:00.000Z",boundSourceQueryDigests:[f.selector.queryDigestSha256]}]);
  expect(JSON.stringify(p)).not.toContain("flight_existing");
  const next=selectP6PostNativePreCandidatePage({...args,afterFlightId:"flight_existing",pageSize:1});
  expect(next.privateCandidates).toHaveLength(0);
  expect(()=>selectP6PostNativePreCandidatePage({...args,pageSize:385})).toThrow("UNBOUND_PAGE_SCOPE");
  expect(()=>selectP6PostNativePreCandidatePage({...args,sourceScope:{...args.sourceScope,horizon:"T-90m"}})).toThrow("CROSS_SOURCE_OR_HORIZON");
  expect(()=>selectP6PostNativePreCandidatePage({...args,sourceScope:{...args.sourceScope,expectedServiceWindowEndUtc:"2027-02-10T11:05:00.000Z"}})).toThrow("NATIVE_T_OUTSIDE_SIGNED_SOURCE");
  expect(()=>selectP6PostNativePreCandidatePage({...args,selector:{...f.selector,queryDigestSha256:H("9")}})).toThrow("SOURCE_QUERY_NOT_UNIQUE");
 });
 it("isolates conditional later PRE from native anchor selection without losing valid peers",()=>{
  const f=pendingFixture(),old=f.index.privateParsedIndex.entries[1],later=JSON.parse(f.index.getFrozen(old.filePath).toString());
  const original=later.entries[0],conditional="leg:g5a:"+H("4");
  function run(id:string,separate=false,marker=true,witnessDigest?:string){
   const bytes=Buffer.from(JSON.stringify({...later,entries:[original,{...original,expectedFlightInstanceId:id,expectedPacketSha256:H("9"),
    ...(witnessDigest===undefined?{}:{expectedT24ReceiptSha256:witnessDigest})}]}));
   const parsed={...f.index.privateParsedIndex,entries:[f.index.privateParsedIndex.entries[0],{...old,fileSha256:h(bytes)}]};
   const raw=Buffer.from(JSON.stringify(parsed)),selector={...f.selector,indexSha256:h(raw)};
   const index:any={redactedSummary:{...f.index.redactedSummary,indexSha256:h(raw)}};
   Object.defineProperties(index,{privateParsedIndex:{value:parsed},privateCurrentIndexBytes:{value:raw},
    getFrozen:{value:(path:string)=>path===old.filePath?bytes:f.index.getFrozen(path)}});
   const sourceScope={...f.a.privateSourceScope,...(marker?{conditionalServiceScope:{reviewedConditionalServiceScope:true,protocolSha256:H("a")}}:{})};
   return (separate?selectP6PostConditionalT6CandidatePage:selectP6PostNativePreCandidatePage)({index,selector,trust:f.trust,sourceScope});
  }
  const out=run(conditional);expect(out.conditionalCandidatesExcludedFromNativeCount).toBe(1);
  expect(out.privateCandidates.map((c:any)=>c.flightInstanceId)).toEqual(["flight_existing"]);
  expect(JSON.stringify(out)).not.toContain(conditional);
  expect(()=>run("leg:g5a:malformed")).toThrow("CONDITIONAL_IDENTITY_NAMESPACE_DRIFT");
  const sep=run(conditional,true);
  expect(sep).toMatchObject({status:"SIGNED_CONDITIONAL_T6_POST_CANDIDATE_PAGE_NOT_ACTUAL_PRE",totalCandidateCount:1,nativeCandidatesExcludedFromConditionalCount:1,phase6PaidGo:false});
  expect(sep.privateCandidates).toEqual([{flightInstanceId:conditional,expectedSelectedTNativeUtc:original.expectedSelectedTNativeUtc,
   expectedPacketSha256:H("9"),boundSourceQueryDigests:[f.selector.queryDigestSha256]}]);
  expect(JSON.stringify(sep)).not.toContain(conditional);
  const witnessed=run(conditional,true,true,H("6"));
  expect(witnessed.privateCandidates[0].expectedT24ReceiptSha256).toBe(H("6"));
  expect(JSON.stringify(witnessed)).not.toContain(H("6"));
  expect(()=>run(conditional,true,true,"bad")).toThrow("SIGNED_CONDITIONAL_T24_RECEIPT_DIGEST");
  expect(()=>run(conditional,true,false)).toThrow("CONDITIONAL_T6_SIGNED_SCOPE_REQUIRED");
  expect(()=>proposeP6NativePostPhysicalWindow({page:sep,policyBytes:Buffer.alloc(0),expectedPolicySha256:H("1"),trust:f.trust})).toThrow("UNAPPROVED_PHYSICAL_WINDOW_SCOPE");
 });
 it("refuses unapproved runtime before a restricted SQL read",async()=>{
  const f=pendingFixture();let calls=0;
  await expect(readP6ActualNativePostPreCandidatePage({
   readerClient:{query:async()=>{calls++;throw Error("NO")}},sourcePool:{},
   trust:f.trust,selector:f.selector,policy:{}})).rejects.toThrow("NO_EXACT_NONPAID_SCOPE");
  expect(calls).toBe(0);
  await expect(readP6ActualConditionalT6PostPreCandidatePage({readerClient:{query:async()=>{calls++;throw Error("NO")}},
   sourcePool:{},trust:f.trust,selector:f.selector,policy:{}})).rejects.toThrow("NO_SEPARATE_CONDITIONAL_POST_READ_SCOPE");
  expect(calls).toBe(0);
 });
});


import {buildP6DelegatedNativePostPacket,buildP6PostDayAppend,chooseP6NativePostWindowHints,readP6PostSourceQueryHints,inspectP6IndexedPostRequests,chooseP6ConditionalPostPlanningHints}
 from "../server/lib/disruption/phase6NativePostSignedPublication_v39.mjs";
import {executeP6PostProducerTick,admitP6NativePostProducer,isP6NativePostProducerTrigger,admitP6ConditionalPostAutoPublication,executeP6ConditionalPostProducerTick,selectP6ProspectivePostPublicationDays} from "../scripts/v39_phase6_native_post_producer_v39.mjs";
import {selectP6PostDays} from "../scripts/v39_phase6_stored_post_child_dispatcher_v39.mjs";
it("W068/W069: prospective producer does not scan an elapsed day merely because the 48h parent tail remains open",()=>{
 const clock="2026-12-14T06:31:42.434Z",at=Date.parse(clock),tail=172800000;
 const day=(n:number,start:string)=>({day:n,start:Date.parse(start),firstPartitionEnd:Date.parse(start)+14400000,end:Date.parse(start)+14400000+tail});
 const windows={from:at-5*86400000,until:at+5*86400000,days:[day(16,"2026-12-12T12:00:00.000Z"),day(17,"2026-12-14T04:00:00.000Z")]};
 const policy={followupAfterPartitionEndSeconds:0,dispatchWindowSeconds:240};
 expect(selectP6PostDays(windows,clock).map(d=>d.day)).toEqual([16,17]);
 expect(selectP6ProspectivePostPublicationDays(windows,clock,policy,true)).toEqual({selectedDayIndices:[17],
  elapsedProspectivePublicationDayIndices:[16],historicalCustodyNotProved:true,parentOutcomeTailUnchanged:true});
 // Long independently reviewed native followup still requires its older
 // day. Never reduce the original parent routing tail or use guessed policy.
 expect(selectP6ProspectivePostPublicationDays(windows,clock,{...policy,followupAfterPartitionEndSeconds:47*3600},true).selectedDayIndices).toEqual([16,17]);
 const boundary={from:at-5*86400000,until:at+5*86400000,days:[{day:16,start:at-14400000+120000,firstPartitionEnd:at+120000,end:at+120000+tail}]};
 expect(selectP6ProspectivePostPublicationDays(boundary,clock,policy,false).selectedDayIndices).toEqual([]);
 expect(selectP6ProspectivePostPublicationDays(boundary,clock,policy,true).selectedDayIndices).toEqual([16]);
 expect(selectP6ProspectivePostPublicationDays({...boundary,days:[{...boundary.days[0],end:boundary.days[0].end+1}]},clock,policy,false).selectedDayIndices).toEqual([16]);
 expect(()=>selectP6ProspectivePostPublicationDays(windows,clock,{...policy,followupAfterPartitionEndSeconds:-1},true)).toThrow("PROSPECTIVE_DAY_GEOMETRY");
});
it("W068/W069: conditional publication uses the existing lookahead before the paid parent service-day boundary",()=>{
 const start=Date.parse("2026-12-14T20:00:00.000Z"),end=start+4*3600000,tail=48*3600000;
 // Exact D18/D19 service geometry from the unchanged reviewed day plans.
 const days=[{day:18,start,firstPartitionEnd:end,end:end+tail},
  {day:19,start:end,firstPartitionEnd:end+4*3600000,end:end+4*3600000+tail}];
 const calendar={from:start-86400000,until:end+4*3600000+tail+1,days};
 const p={followupAfterPartitionEndSeconds:0,dispatchWindowSeconds:240};
 const boundary=start-75*60000;
 const before=new Date(boundary-1).toISOString(),at=new Date(boundary).toISOString();
 expect(selectP6ProspectivePostPublicationDays(calendar,before,p,true).selectedDayIndices).toEqual([]);
 expect(selectP6ProspectivePostPublicationDays(calendar,at,p,false).selectedDayIndices).toEqual([]);
 expect(selectP6ProspectivePostPublicationDays(calendar,at,p,true).selectedDayIndices).toEqual([18]);
 expect(selectP6PostDays(calendar,at)).toEqual([]);
 // Actual native partition end is four hours after service start; the
 // native lookahead does not prematurely request a candidate scan.
 expect(selectP6ProspectivePostPublicationDays(calendar,new Date(start-1).toISOString(),p,false).selectedDayIndices).toEqual([]);
 const overlap=new Date(end-75*60000).toISOString();
 expect(selectP6ProspectivePostPublicationDays(calendar,overlap,p,true).selectedDayIndices).toEqual([18,19]);
 expect(selectP6PostDays(calendar,overlap).map(d=>d.day)).toEqual([18]);
 expect(()=>selectP6ProspectivePostPublicationDays({...calendar,days:[{...days[0],firstPartitionEnd:days[0].start}]},at,p,true)).toThrow("PROSPECTIVE_DAY_GEOMETRY");
});
describe("prospective native POST physical request drafts",()=>{
 function draftFixture(horizon="T-6h",id="flight_synthetic_anchor"){
  const f=fixture(),q=JSON.parse(f.receipt.privateBytes.toString("utf8"));
  q.queryDigestSha256=h(horizon);q.plan.acquisition.horizon=horizon;
  Object.assign(q.plan,{localFrom:"2027-02-10T19:00",localTo:"2027-02-10T20:00",ianaTimezone:"Asia/Singapore"});
  const sourceScope={manifestSha256:f.trust.manifestSha256,queryDigestSha256:q.queryDigestSha256,
   reviewedReleaseSha256:f.trust.releaseSha256,rightsReviewSha256:f.trust.rightsSha256,providerContractSha256:H("f"),
   runDayIndex:1,slot:"HUB",horizon,airportIcao:"WSSS",expectedServiceWindowStartUtc:"2027-02-10T11:00:00.000Z",
   expectedServiceWindowEndUtc:"2027-02-10T12:00:00.000Z"};
  const candidate={flightInstanceId:id,expectedSelectedTNativeUtc:"2027-02-10T11:20:00.000Z",boundSourceQueryDigests:[q.queryDigestSha256]};
  const pre={status:"ACTUAL_SAME_FLIGHT_SOURCE_BOUND_PRE_PARTIAL_ALLOWED",manifestSha256:f.trust.manifestSha256,runDayIndex:1,
   flightInstanceId:id,observedValidHorizonCount:1,observedValidHorizons:[horizon],missingPreHorizons:[],
   actualSourcePREReferenceIds:["123"],boundSourceRegistryValidHorizonCount:1,
   observedFromIndependentRestrictedDb:true,providerCalls:0,databaseWrites:0};
  const page:any={status:"ACTUAL_NATIVE_POST_PRE_CANDIDATE_PAGE_NO_GO",runDayIndex:1,observedDbClockUtc:"2027-02-10T11:30:00.000Z",
   pageCandidateCount:1,eligibleCount:1,providerCalls:0,databaseWrites:0,postPacketsIssued:0,phase6PaidGo:false,
   privateSourceScope:sourceScope,privateSourceQueryBytes:Buffer.from(JSON.stringify(q)),privateSourceRegistrySha256:H("3"),
   privateSourceRegistryPath:"data-collection/phase5/frozen/source_synthetic_registry.json",privateIndexSha256:H("4"),
   privateReviewedFrameSha256:H("5"),privateCandidates:[candidate],
   privateSourceQueryRetentionNotAfterUtc:"2027-02-12T00:00:00.000Z",privateDayIndexRetentionNotAfterUtc:"2027-02-12T00:00:00.000Z",
   privateDayIndexValidUntilUtc:"2027-02-12T00:00:00.000Z",privateDayIndexExistingHardLatestUtc:"2027-02-10T05:00:00.000Z",
   privateDecisions:[{flightInstanceId:id,status:"VALID_ACTUAL_PRE_FOR_POST_REVIEW",pre,boundPreRetentionNotAfterUtc:"2027-02-10T15:00:00.000Z"}]};
  const policy={schema:"v39.phase6.native-post-physical-window-policy.v1",independentPostRequestGeometryApproved:true,
   manifestSha256:f.trust.manifestSha256,releaseSha256:f.trust.releaseSha256,rightsSha256:f.trust.rightsSha256,reviewedCodeSha:f.trust.reviewedCodeSha,
   reviewedCategoryBudgetSha256:H("6"),reviewedProviderPriceSha256:H("7"),reviewedFrameSha256:H("5"),reviewedProviderContractSha256:H("f"),
   followupAfterPartitionEndSeconds:1800,dispatchWindowSeconds:1200,expectedApiUnitsPerGet:2,
   maximumPrivateRetentionHours:72,validUntilUtc:"2027-02-17T00:00:00.000Z"};
  const policyBytes=Buffer.from(JSON.stringify(policy));
  return {page,policy,trust:f.trust,policyBytes,expectedPolicySha256:h(policyBytes)};
 }
 it("one physical GET identity across different PRE horizons, anchors and refresh digests; no actual approval or leaked draft",()=>{
  const a=draftFixture(),b=draftFixture("T-90m","flight_other_anchor");
  const x=proposeP6NativePostPhysicalWindow(a),y=proposeP6NativePostPhysicalWindow(b);
  expect(x).toMatchObject({status:"ONE_UNSIGNED_NATIVE_POST_PHYSICAL_REQUEST",postPacketsIssued:0,phase6PaidGo:false,physicalOutcomeCertified:false});
  expect(x.requestSha256).toBe(y.requestSha256);
  expect(x.privateReviewedDraft).toMatchObject({postDispatchEarliestUtc:"2027-02-10T12:30:00.000Z",
   postDispatchHardLatestUtc:"2027-02-10T12:50:00.000Z",expectedApiUnitsPerGet:2});
  expect(x.privateReviewedDraft).not.toHaveProperty("independentFuturePostRequestAndRightsReview");
  expect(JSON.stringify(x)).not.toContain("flight_synthetic_anchor");
  expect(proposeP6NativePostPhysicalWindow({...b,existingRequestSha256s:[x.requestSha256]})).toMatchObject({
   status:"POST_PHYSICAL_REQUEST_ALREADY_INDEXED_NO_REPLAY",postPacketsIssued:0});
 });
 it("refuses conditional identity as a native POST anchor even from a forged candidate page",()=>{
  const f=draftFixture("T-6h","leg:g5a:"+H("a"));
  expect(()=>proposeP6NativePostPhysicalWindow(f)).toThrow("CONDITIONAL_SERVICE_NOT_NATIVE_POST_ANCHOR");
 });
 it("no draft if original PRE expiry cannot cover the prospective actual POST window",()=>{
  const f=draftFixture();f.page.privateDecisions[0].boundPreRetentionNotAfterUtc="2027-02-10T12:45:00.000Z";
  expect(proposeP6NativePostPhysicalWindow(f)).toMatchObject({status:"BOUND_PRE_EXPIRES_BEFORE_POST_DISPATCH_WINDOW",phase6PaidGo:false});
 });
 it("F042: a viable later anchor survives a preferred peer that cannot support existing signed routes",()=>{
  const f=draftFixture(),first=f.page.privateCandidates[0],decision=f.page.privateDecisions[0];
  const second={...first,flightInstanceId:"zz_synthetic_peer"};
  f.page.privateCandidates=[first,second];f.page.pageCandidateCount=2;f.page.eligibleCount=2;
  f.page.privateDecisions=[{...decision,boundPreRetentionNotAfterUtc:"2027-02-10T13:00:00.000Z"},
   {...decision,flightInstanceId:second.flightInstanceId,pre:{...decision.pre,flightInstanceId:second.flightInstanceId},
    boundPreRetentionNotAfterUtc:"2027-02-10T15:00:00.000Z"}];
  f.page.privateDayIndexExistingHardLatestUtc="2027-02-10T15:00:00.000Z";
  const chosen=proposeP6NativePostPhysicalWindow(f);
  expect(chosen.status).toBe("ONE_UNSIGNED_NATIVE_POST_PHYSICAL_REQUEST");
  expect(chosen.privateReviewedDraft.flightInstanceId).toBe(second.flightInstanceId);
  expect(chosen.requestSha256).toBe(proposeP6NativePostPhysicalWindow(draftFixture()).requestSha256);
  f.page.privateDayIndexExistingHardLatestUtc="2027-02-10T15:00:00.001Z";
  expect(proposeP6NativePostPhysicalWindow(f).status).toBe("POST_RETENTION_OR_EXISTING_ROUTE_WINDOW_CONFLICT");
  expect(JSON.stringify(chosen)).not.toContain(second.flightInstanceId);
 });
 it("F042: native draft requires the exact query/day lifetime and never relaxes a strict outcome boundary",()=>{
  for(const field of ["privateSourceQueryRetentionNotAfterUtc","privateDayIndexRetentionNotAfterUtc","privateDayIndexValidUntilUtc"]){
   const f=draftFixture();
   f.page[field]="2027-02-10T12:50:00.000Z";
   expect(proposeP6NativePostPhysicalWindow(f).status).toBe("POST_RETENTION_OR_EXISTING_ROUTE_WINDOW_CONFLICT");
   delete f.page[field];expect(()=>proposeP6NativePostPhysicalWindow(f)).toThrow();
  }
  const f=draftFixture();delete f.page.privateDayIndexExistingHardLatestUtc;
  expect(()=>proposeP6NativePostPhysicalWindow(f)).toThrow();
 });
 it("no draft for late windows, no actual PRE or altered protected frame/policy",()=>{
  const f=draftFixture();f.page.observedDbClockUtc="2027-02-10T12:30:00.000Z";
  expect(proposeP6NativePostPhysicalWindow(f).status).toBe("POST_WINDOW_NOT_PROSPECTIVE_NO_BACKFILL");
  const g=draftFixture();g.page.privateDecisions=[{flightInstanceId:g.page.privateCandidates[0].flightInstanceId,status:"POST_PRE_UNAVAILABLE_OR_AMBIGUOUS"}];g.page.eligibleCount=0;
  expect(proposeP6NativePostPhysicalWindow(g).status).toBe("NO_ACTUAL_RETAINED_BOUND_PRE_FOR_POST");
  const k=draftFixture();k.page.privateReviewedFrameSha256=H("9");
  expect(()=>proposeP6NativePostPhysicalWindow(k)).toThrow("PHYSICAL_WINDOW_POLICY_DRIFT");
  expect(()=>proposeP6NativePostPhysicalWindow({...draftFixture(),expectedPolicySha256:H("9")})).toThrow("UNAPPROVED_PHYSICAL_WINDOW_SCOPE");
 });
 function signedFixture(){
  const f=draftFixture(),day=generateKeyPairSync("ed25519"),post=generateKeyPairSync("ed25519"),query=generateKeyPairSync("ed25519");
  const fingerprint=(k:any)=>h(k.publicKey.export({type:"spki",format:"der"})),pem=(k:any)=>k.publicKey.export({type:"spki",format:"pem"}).toString();
  const trust={...f.trust,independentPostReviewerPinsApproved:true,expectedReaderSessionLogin:"phase6_private_reader_login_synthetic",
    dayReviewerFingerprintSha256:fingerprint(day),dayReviewerPublicKeyPem:pem(day),
    queryReviewerFingerprintSha256:fingerprint(query),queryReviewerPublicKeyPem:pem(query),
    postReviewerFingerprintSha256:fingerprint(post),postReviewerPublicKeyPem:pem(post)};
  const p={...f.policy,calendarSha256:trust.calendarSha256,delegatedPostPacketAndDayAppendApproved:true,
   independentSourceContentsUseAndRESTReleaseAttested:true,independentProviderContentRetentionApproved:true,
   externalPostContentsAndBudgetEvidenceSha256:H("8"),expectedPublisherSessionLogin:"phase6_private_publisher_login_synthetic",
   dayReviewerFingerprintSha256:trust.dayReviewerFingerprintSha256,queryReviewerFingerprintSha256:trust.queryReviewerFingerprintSha256,
   postReviewerFingerprintSha256:trust.postReviewerFingerprintSha256,maximumIndexRevision:1024,maximumPrivateRetentionHours:72,
   maximumPopulationStalenessSeconds:2400,validFromUtc:"2027-02-09T00:00:00.000Z",validUntilUtc:"2027-02-17T00:00:00.000Z"};
  const policyBytes=Buffer.from(JSON.stringify(p)),authority={policyBytes,expectedPolicySha256:h(policyBytes),postReviewerKey:post.privateKey,
   dayReviewerKey:day.privateKey,independentDelegatedPostAndDayAppendApproved:true,noProviderCredentialsInReviewer:true};
  const sourceRaw=Buffer.from(JSON.stringify({schema:"v39.phase5.signed-per-day-source-batch-readonly.v1",manifestSha256:trust.manifestSha256,
   runDayIndex:1,entries:[{filePath:"data-collection/phase5/frozen/sourceq_synthetic_post_query.json",
   expectedPacketSha256:h(f.page.privateSourceQueryBytes),expectedQueryDigestSha256:f.page.privateSourceScope.queryDigestSha256}]}));
  const sourcePath=f.page.privateSourceRegistryPath,source={lane:"SOURCE",runDayIndex:1,shardIndex:1,filePath:sourcePath,fileSha256:h(sourceRaw),
   publishedAtUtc:"2027-02-10T04:00:00.000Z",notBeforeUtc:"2027-02-10T04:30:00.000Z",hardLatestUtc:"2027-02-10T05:00:00.000Z",
   reviewEvidenceSha256:H("9"),sourceRegistryFilePath:null,sourceRegistrySha256:null};
  const parsed={schema:"v39.phase6.run-day-scoped-append-only-index.v1",runDayIndex:1,revision:1,previousIndexSha256:null,
   manifestSha256:trust.manifestSha256,calendarSha256:trust.calendarSha256,reviewedCodeSha:trust.reviewedCodeSha,
   reviewedReleaseSha256:trust.releaseSha256,reviewedRightsSha256:trust.rightsSha256,entries:[source]};
  const raw=Buffer.from(JSON.stringify(parsed)),clock="2027-02-10T11:30:30.000Z";
  function current(rawIndex=raw,at=clock,wire?:any,postRaw?:Buffer){
   const o=JSON.parse(rawIndex.toString("utf8")), index:any={redactedSummary:{status:"SIGNED_DAY_EPOCH_FULL_REGISTRY_READONLY_NO_DISPATCH",
    externalEd25519ReviewerVerified:true,restrictedPrivatePg16ReaderVerified:true,actualPrivateRegistryBytesRead:true,
    runDayIndex:1,indexRevision:o.revision,indexSha256:h(rawIndex),observedDbClockUtc:at,providerCalls:0,databaseWrites:0,phase6PaidGo:false}};
   Object.defineProperties(index,{privateParsedIndex:{value:o},privateCurrentIndexBytes:{value:rawIndex},
    getFrozen:{value:(path:string)=>path===sourcePath?sourceRaw:postRaw}});
   return {index,day:{wire:wire??{review:{indexSha256:h(rawIndex),retentionNotAfterUtc:"2027-02-12T00:00:00.000Z",validUntilUtc:"2027-02-12T00:00:00.000Z"}}}};
  }
  Object.assign(f.page,{privateSourceRegistrySha256:h(sourceRaw),privateIndexSha256:h(raw)});
  const proposal=proposeP6NativePostPhysicalWindow({page:f.page,trust,policyBytes,expectedPolicySha256:authority.expectedPolicySha256});
  const args={currentDay:current(),proposal,trust,authority,githubRunId:"123456789",sourceQueryRetentionNotAfterUtc:"2027-02-12T00:00:00.000Z"};
  return {args,current,raw,source,sourceRaw,post,day};
 }
 it("uses original POST packet and exact signed private append bytes; no insert or provider authorization from pure builders",()=>{
  const f=signedFixture(),b=buildP6DelegatedNativePostPacket(f.args);
  expect(b.status).toBe("DELEGATED_POST_PACKET_AWAIT_PUBLICATION_NO_GO");
  const packet=JSON.parse(b.privatePacketBytes.toString("utf8")),r=b.privateWire.review;
  expect(packet.reviewed).not.toHaveProperty("githubRunId");expect(packet.reviewed.independentFuturePostRequestAndRightsReview).toBe(true);
  expect(packet.nativePostSourceBinding).toMatchObject({sourceRegistryPath:f.source.filePath,sourceRegistrySha256:f.source.fileSha256});
  expect(r.logicalPath).toBe("data-collection/phase5/frozen/post_"+b.requestSha256+".json");
  expect(JSON.stringify(b)).not.toContain("flight_synthetic_anchor");
  const receipt:any={redactedSummary:{status:"VERIFIED_ONE_PRIVATE_PACKET_BYTE_TRANSPORT_NO_GO",verifiedEd25519Review:true,
   kind:"POST_PACKET",runDayIndex:1,shardIndex:r.shardIndex,contentSha256:r.contentSha256,observedDatabaseClockUtc:"2027-02-10T11:30:35.000Z",
   providerCalls:0,databaseWrites:0}};
  Object.defineProperties(receipt,{privateBytes:{value:b.privatePacketBytes},privateLogicalPath:{value:r.logicalPath}});
  const args={currentDay:f.current(f.raw,"2027-02-10T11:30:40.000Z"),signedPacket:b,receipt,trust:f.args.trust,authority:f.args.authority};
  const next=buildP6PostDayAppend(args),index=JSON.parse(next.privateIndexBytes.toString("utf8"));
  expect(next.status).toBe("DELEGATED_POST_DAY_APPEND_AWAIT_PUBLICATION_NO_GO");expect(index.revision).toBe(2);
  expect(index.entries[0]).toEqual(f.source);expect(index.entries[1]).toMatchObject({lane:"POST",fileSha256:r.contentSha256,
   sourceRegistryFilePath:f.source.filePath,sourceRegistrySha256:f.source.fileSha256,notBeforeUtc:packet.reviewed.postDispatchEarliestUtc});
  expect(next.privateWire.review.reviewerPublicKeyFingerprintSha256).toBe(f.args.trust.dayReviewerFingerprintSha256);
  const again=buildP6PostDayAppend({...args,currentDay:f.current(next.privateIndexBytes,"2027-02-10T11:30:45.000Z",next.privateWire,b.privatePacketBytes)});
  expect(again.status).toBe("POST_PHYSICAL_REQUEST_ALREADY_INDEXED_NO_REPLAY");
  expect(()=>buildP6PostDayAppend({...args,receipt:{...receipt,privateBytes:b.privatePacketBytes}})).toThrow("NO_INDEPENDENT_POST_PACKET_READBACK");
 });
 it("S008/S038: shared indexed POST census excludes existing requests and rejects drift without another reader",()=>{
  const f=signedFixture(),b=buildP6DelegatedNativePostPacket(f.args),raw=b.privatePacketBytes,review=b.privateWire.review;
  expect(inspectP6IndexedPostRequests(f.args.currentDay,b.requestSha256).hit).toBeNull();
  const e={lane:"POST",filePath:review.logicalPath,fileSha256:h(raw)};
  const parsed=JSON.parse(f.raw.toString("utf8"));parsed.entries.push(e);
  const current=f.current(Buffer.from(JSON.stringify(parsed)),undefined,undefined,raw);
  const census=inspectP6IndexedPostRequests(current,b.requestSha256);
  expect([...census.ids]).toEqual([b.requestSha256]);expect(census.hit).toEqual(e);
  expect(()=>inspectP6IndexedPostRequests(f.current(Buffer.from(JSON.stringify({...parsed,entries:[...parsed.entries,e]})),undefined,undefined,raw),b.requestSha256))
   .toThrow("EXISTING_POST_REQUEST_IDENTITY_DRIFT");
  expect(()=>inspectP6IndexedPostRequests(f.current(Buffer.from(JSON.stringify(parsed)),undefined,undefined,Buffer.from("wrong bytes")),b.requestSha256))
   .toThrow("POST_INDEX_BYTES_DRIFT");
 });
 it("refuses unapproved keys and insufficient retention before any publication",()=>{
  const f=signedFixture();
  expect(()=>buildP6DelegatedNativePostPacket({...f.args,authority:{...f.args.authority,postReviewerKey:f.day.privateKey}})).toThrow("DELEGATION_RIGHTS_BUDGET_KEY_OR_SCOPE_DRIFT");
  expect(buildP6DelegatedNativePostPacket({...f.args,sourceQueryRetentionNotAfterUtc:"2027-02-10T12:40:00.000Z"}).status)
   .toBe("POST_RETENTION_OR_EXISTING_ROUTE_WINDOW_CONFLICT");
 });

});


describe("T24-only native POST selection",()=>{
 it("preserves native peer when a separately authenticated conditional T24 registry exists",()=>{
  const f=fixture(),src=f.index.privateParsedIndex.entries[0],scope={...deriveP6CommittedNativeQueryScope(f.receipt,
   selectP6CommittedNativeSourceQuery(f.index,f.selector,f.trust),f.selector,f.trust,f.policy),horizon:"T-24h"};
  const common={manifestSha256:f.trust.manifestSha256,runDayIndex:1,sourceRegistryPath:src.filePath,sourceRegistrySha256:src.fileSha256};
  const entry={queryDigestSha256:f.selector.queryDigestSha256,selectedTNativeUtc:"2027-02-10T11:20:00.000Z",cutoffUtc:"2027-02-09T11:20:00.000Z"};
  const conditionalT24Scope={protocolSha256:H("3"),externalContentUseReviewSha256:H("4")};
  const native={...common,schema:"v39.phase6.native-t24-private-registry.v1",entries:[{...entry,flightInstanceId:"leg:test:synthetic_t24"}]};
  const conditional={...common,schema:"v39.phase6.conditional-t24-private-registry.v1",conditionalT24Scope,
   sourceExpiresAtUtc:"2027-02-10T10:00:00.000Z",entries:[{...entry,flightInstanceId:"leg:g5a:"+H("5")}]};
  function run(regs:any[],scopeDrift=false){
   const list=regs.map(reg=>{const registryBytes=Buffer.from(JSON.stringify(reg));return {reg,registryBytes,review:{registrySha256:h(registryBytes),
    ...(reg.conditionalT24Scope?{conditionalT24Scope:scopeDrift?{...conditionalT24Scope,protocolSha256:H("6")}:conditionalT24Scope}:{})}};});
   const set:any={status:"CURRENT_PRIVATE_T24_REGISTRY_SET_NO_GO",runDayIndex:1,providerCalls:0,databaseWrites:0,phase6PaidGo:false,registryCount:list.length};
   Object.defineProperties(set,{privateIndex:{value:f.index},privateRegistries:{value:list}});
   return selectP6PostNativePreCandidatePage({index:f.index,selector:f.selector,trust:f.trust,sourceScope:scope,t24Current:set});
  }
  const page=run([conditional,native]);expect(page.conditionalCandidatesExcludedFromNativeCount).toBe(1);
  expect(page.privateCandidates.map((c:any)=>c.flightInstanceId)).toEqual(["leg:test:synthetic_t24"]);
  expect(run([conditional]).privateCandidates).toHaveLength(0);
  expect(()=>run([conditional,native],true)).toThrow("T24_REGISTRY_TIER_DRIFT");
  expect(()=>run([{...native,entries:conditional.entries}])).toThrow("T24_REGISTRY_TIER_DRIFT");
  expect(()=>run([{...conditional,entries:native.entries}])).toThrow("T24_REGISTRY_TIER_DRIFT");
  expect(()=>run([conditional,conditional])).toThrow("DUPLICATE_CONDITIONAL_T24_CANDIDATE");
 });

 it("uses verified current T24 registry candidate metadata without inventing actual PRE",()=>{
  const f=fixture(),src=f.index.privateParsedIndex.entries[0],scope={...deriveP6CommittedNativeQueryScope(f.receipt,
   selectP6CommittedNativeSourceQuery(f.index,f.selector,f.trust),f.selector,f.trust,f.policy),horizon:"T-24h"};
  const reg={schema:"v39.phase6.native-t24-private-registry.v1",manifestSha256:f.trust.manifestSha256,runDayIndex:1,
   sourceRegistryPath:src.filePath,sourceRegistrySha256:src.fileSha256,entries:[{flightInstanceId:"leg:test:synthetic_t24",
   queryDigestSha256:f.selector.queryDigestSha256,selectedTNativeUtc:"2027-02-10T11:20:00.000Z",cutoffUtc:"2027-02-09T11:20:00.000Z"}]};
  const registryBytes=Buffer.from(JSON.stringify(reg)),set:any={status:"CURRENT_PRIVATE_T24_REGISTRY_SET_NO_GO",runDayIndex:1,
   providerCalls:0,databaseWrites:0,phase6PaidGo:false,registryCount:1};
  Object.defineProperties(set,{privateIndex:{value:f.index},privateRegistries:{value:[{reg,review:{registrySha256:h(registryBytes)},registryBytes}]}});
  const a={index:f.index,selector:f.selector,trust:f.trust,sourceScope:scope,t24Current:set};
  expect(selectP6PostNativePreCandidatePage(a).privateCandidates).toMatchObject([{flightInstanceId:"leg:test:synthetic_t24"}]);
  expect(()=>selectP6PostNativePreCandidatePage({...a,t24Current:null})).toThrow("NO_CURRENT_AUTHENTICATED_T24_REGISTRY");
  reg.entries[0].cutoffUtc="2027-02-09T11:21:00.000Z";
  expect(()=>selectP6PostNativePreCandidatePage(a)).toThrow("T24_REGISTRY_SCOPE_DRIFT");
 });
});
describe("bounded actual PRE metadata scheduler",()=>{
 const at="2027-02-10T11:30:00.000Z",policy={followupAfterPartitionEndSeconds:1800,dispatchWindowSeconds:1200};
 const hint=(i:number,horizon="T-6h",icao="WSSS")=>({queryDigestSha256:h(String(i)),horizon,airportIcao:icao,runDayIndex:1,
  fromUtc:"2027-02-10T11:00:00.000Z",toUtc:"2027-02-10T12:00:00.000Z",committedPreHintCount:10,latestBoundSourceExpiryUtc:"2027-02-10T15:00:00.000Z",
  signedDayPostUpperBoundUtc:"2027-02-10T15:00:00.000Z",signedDayExistingHardLatestUtc:"2027-02-10T12:00:00.000Z"});
 it("one physical window with actual fallback from recent PRE horizons and an earlier T24",async()=>{
  const scan=chooseP6NativePostWindowHints([hint(1,"T-24h"),hint(2,"T-6h"),hint(3,"T-90m")],[],policy,at);
  expect(scan.dueWindowCount).toBe(1);expect(scan.privateWindows[0].hints[0].horizon).toBe("T-90m");
  let calls=0;
  const result=await executeP6PostProducerTick(scan,async()=>{calls++;return {status:calls===1?"NO_ACTUAL_RETAINED_BOUND_PRE_FOR_POST":"NATIVE_POST_PACKET_AND_DAY_APPEND_VERIFIED_NO_GO",providerCalls:0,phase6PaidGo:false,existingPacketRecoveredWithoutReinsert:true};});
  expect(result).toMatchObject({attemptedWindows:1,attemptedQueries:2,verified:1,recovered:1,providerCalls:0,phase6PaidGo:false});
  expect(chooseP6NativePostWindowHints([hint(1)], [hint(3)],policy,at).dueWindowCount).toBe(0);
  expect(JSON.stringify(scan)).not.toContain("WSSS");
 });
 it("F042: skip impossible original lifetimes without dropping viable peers or certifying POST",async()=>{
  const expire=(i:number,horizon:string,latestBoundSourceExpiryUtc:string)=>({...hint(i,horizon),latestBoundSourceExpiryUtc});
  const scan=chooseP6NativePostWindowHints([
   expire(1,"T-90m","2027-02-10T12:50:00.000Z"),
   expire(2,"T-6h","2027-02-10T12:49:59.999Z"),
   expire(3,"T-24h","2027-02-10T12:50:00.001Z")],[],policy,at);
  expect(scan.sourceLifetimeInsufficient).toBe(2);
  expect(scan.dueWindowCount).toBe(1);
  expect(scan.privateWindows[0].hints.map((x:any)=>x.queryDigestSha256)).toEqual([h("3")]);
  const no=chooseP6NativePostWindowHints([expire(1,"T-6h","2027-02-10T12:50:00.000Z")],[],policy,at);
  expect(no.dueWindowCount).toBe(0);expect(no.sourceLifetimeInsufficient).toBe(1);
  let calls=0;
  const r=await executeP6PostProducerTick(scan,async()=>{calls++;return {status:"NO_ACTUAL_RETAINED_BOUND_PRE_FOR_POST",providerCalls:0,phase6PaidGo:false};});
  expect(r).toMatchObject({attemptedQueries:1,verified:0,noEligible:1,sourceLifetimeInsufficient:2,phase6PaidGo:false});
  expect(calls).toBe(1);
  expect(()=>chooseP6NativePostWindowHints([expire(1,"T-6h","unknown")],[],policy,at)).toThrow("INVALID_UTC");
 });
 it("F042: signed-day expiry or existing-route conflicts cannot consume the bounded native planning slots",async()=>{
  const impossible={...hint(1,"T-90m"),signedDayPostUpperBoundUtc:"2027-02-10T12:50:00.000Z"};
  const conflicts={...hint(2,"T-6h"),signedDayExistingHardLatestUtc:"2027-02-10T15:00:00.001Z"};
  const viable={...hint(3,"T-24h"),signedDayPostUpperBoundUtc:"2027-02-10T12:50:00.001Z",
   signedDayExistingHardLatestUtc:"2027-02-10T12:50:00.001Z"};
  const scan=chooseP6NativePostWindowHints([impossible,conflicts,viable],[],policy,at);
  expect(scan.signedDayLifetimeInsufficient).toBe(2);expect(scan.dueWindowCount).toBe(1);
  expect(scan.privateWindows[0].hints.map((x:any)=>x.queryDigestSha256)).toEqual([viable.queryDigestSha256]);
  expect(JSON.stringify(scan)).not.toContain(viable.signedDayPostUpperBoundUtc);
  const no=chooseP6NativePostWindowHints([impossible,conflicts],[],policy,at);
  expect(no.dueWindowCount).toBe(0);expect(no.signedDayLifetimeInsufficient).toBe(2);
  let calls=0;const out=await executeP6PostProducerTick(scan,async()=>{calls++;return {status:"NO_ACTUAL_RETAINED_BOUND_PRE_FOR_POST",providerCalls:0,phase6PaidGo:false};});
  expect(calls).toBe(1);expect(out.signedDayLifetimeInsufficient).toBe(2);expect(out.verified).toBe(0);
  for(const k of ["signedDayPostUpperBoundUtc","signedDayExistingHardLatestUtc"]) {
   expect(()=>chooseP6NativePostWindowHints([{...viable,[k]:undefined}],[],policy,at)).toThrow("INVALID_UTC");
  }
 });
 it("F042/F033 W068/H068 W076/H076 T252/T253: a fresh verified scan clock frees bounded slots from elapsed peers",async()=>{
  // Four earlier windows were just eligible at tick start; at the
  // subsequent authenticated source read, they reach the exact existing
  // two-minute prepublication margin. The fifth still-live window must
  // reach the real bounded tick instead of being deferred by stale hints.
  const initial="2027-02-10T12:27:59.999Z",fresh="2027-02-10T12:28:00.000Z";
  const early=["WSSS","YSSY","KJFK","KSFO"].map((airport,i)=>hint(i+1,"T-6h",airport));
  const viable={...hint(5,"T-6h","KLAX"),toUtc:"2027-02-10T12:15:00.000Z"};
  const hints=[...early,viable],old=chooseP6NativePostWindowHints(hints,[],policy,initial);
  expect(old.dueWindowCount).toBe(5);expect(old.deferredWindowCount).toBe(1);
  expect(old.privateWindows.flatMap((x:any)=>x.hints).some((x:any)=>x.queryDigestSha256===viable.queryDigestSha256)).toBe(false);
  const scan=chooseP6NativePostWindowHints(hints,[],policy,initial,fresh);
  expect(scan).toMatchObject({dueWindowCount:1,deferredWindowCount:0,late:4,providerCalls:0,phase6PaidGo:false});
  const attempted:string[]=[];
  const result=await executeP6PostProducerTick(scan,async(h:any)=>{
   attempted.push(h.queryDigestSha256);
   return {status:"NO_ACTUAL_RETAINED_BOUND_PRE_FOR_POST",providerCalls:0,phase6PaidGo:false};
  });
  expect(attempted).toEqual([viable.queryDigestSha256]);
  expect(result).toMatchObject({attemptedQueries:1,noEligible:1,verified:0,providerCalls:0,phase6PaidGo:false});
  // No clock widening or stale/forged time may grant a planning slot.
  for(const invalid of ["2027-02-10T12:27:59.998Z","2027-02-10T12:30:00.000Z","invalid"])
   expect(()=>chooseP6NativePostWindowHints(hints,[],policy,initial,invalid)).toThrow(/CLOCK_DRIFT|INVALID_UTC/);
  expect(chooseP6NativePostWindowHints(hints,[],policy,initial,"2027-02-10T12:29:59.999Z").late).toBe(4);
 });
 it("UV021 F042 W068/H068: equal-time physical windows rotate only the capacity-constrained peer group",()=>{
  const clocks=["2027-02-10T11:30:00.000Z","2027-02-10T11:40:00.000Z","2027-02-10T11:50:00.000Z"];
  const ties=["WSSS","YSSY","KJFK","KSFO","KLAX","OMAA"].map((airport,i)=>hint(i+1,"T-6h",airport));
  const seen=new Set<string>();
  for(const clock of clocks){
   const scan=chooseP6NativePostWindowHints(ties,[],policy,clock);
   expect(scan).toMatchObject({dueWindowCount:6,deferredWindowCount:2,providerCalls:0,phase6PaidGo:false});
   expect(scan.privateWindows).toHaveLength(4);
   const selected=scan.privateWindows.map((w:any)=>w.hints[0].queryDigestSha256);
   expect(new Set(selected).size).toBe(4);for(const key of selected)seen.add(key);
   expect(JSON.stringify(scan)).not.toContain("WSSS");
   const first={...hint(7,"T-6h","CYEG"),toUtc:"2027-02-10T11:55:00.000Z"};
   const priority=chooseP6NativePostWindowHints([first,...ties],[],policy,clock);
   expect(priority.privateWindows[0].hints[0].queryDigestSha256).toBe(first.queryDigestSha256);
   expect(priority.privateWindows).toHaveLength(4);
   const indexed=chooseP6NativePostWindowHints(ties,[ties[0]],policy,clock);
   expect(indexed.privateWindows.flatMap((w:any)=>w.hints).some((h:any)=>h.queryDigestSha256===ties[0].queryDigestSha256)).toBe(false);
  }
  expect(seen.size).toBe(6);
  expect(chooseP6NativePostWindowHints(ties.slice(0,4),[],policy,clocks[0]).privateWindows).toHaveLength(4);
 });
 it("UV021 F042: each selected window gets a first attempt before fallback can exhaust the tick",async()=>{
  const scan=chooseP6NativePostWindowHints([hint(1,"T-6h","WSSS"),hint(2,"T-90m","WSSS"),
   hint(3,"T-6h","YSSY"),hint(4,"T-90m","YSSY")],[],policy,at);
  const firsts=scan.privateWindows.map((w:any)=>w.hints[0].queryDigestSha256);
  let clock=0;const calls:string[]=[];
  const result=await executeP6PostProducerTick(scan,async(h:any)=>{
   calls.push(h.queryDigestSha256);clock+=100;
   return {status:"NO_ACTUAL_RETAINED_BOUND_PRE_FOR_POST",providerCalls:0,phase6PaidGo:false};
  },()=>clock,200);
  expect(calls).toEqual(firsts);
  expect(result).toMatchObject({attemptedWindows:2,attemptedQueries:2,deferred:2,noEligible:0,verified:0});
  const full:string[]=[];
  const all=await executeP6PostProducerTick(scan,async(h:any)=>{
   full.push(h.queryDigestSha256);
   return {status:"NO_ACTUAL_RETAINED_BOUND_PRE_FOR_POST",providerCalls:0,phase6PaidGo:false};
  },()=>0);
  expect(full).toEqual([...firsts,...scan.privateWindows.map((w:any)=>w.hints[1].queryDigestSha256)]);
  expect(all).toMatchObject({attemptedWindows:2,attemptedQueries:4,deferred:0,noEligible:2});
  let n=0;
  await expect(executeP6PostProducerTick(scan,async()=>{
   if(++n===2)throw Error("UNKNOWN_COMMIT");
   return {status:"NO_ACTUAL_RETAINED_BOUND_PRE_FOR_POST",providerCalls:0,phase6PaidGo:false};
  },()=>0)).rejects.toThrow("UNKNOWN_COMMIT");
  expect(n).toBe(2);
 });
 it("unknown writer error aborts tick with no automatic retry, STOP gate requires approval before DB",async()=>{
  const scan=chooseP6NativePostWindowHints([hint(1),hint(2,"T-90m")],[],policy,at);let calls=0;
  await expect(executeP6PostProducerTick(scan,async()=>{calls++;throw Error("UNKNOWN_COMMIT");})).rejects.toThrow("UNKNOWN_COMMIT");
  expect(calls).toBe(1);
  expect(()=>admitP6NativePostProducer({})).toThrow("SEPARATE_NONPAID_PRODUCER_APPROVAL_REQUIRED");
 });
 it("reads one bounded real-role-shaped metadata query, rejects unlisted digests, never writes",async()=>{
  const f=fixture(),queryDigests=[h("1")],calls:string[]=[];
  const row={query_digest:queryDigests[0],horizon:"T-24h",airport_icao:"WSSS",service_window_start_utc:"2027-02-10T11:00:00.000Z",
   service_window_end_utc:"2027-02-10T12:00:00.000Z",n:4,conditional_t6_n:0,conditional_t6_source_expiry:null,latest_bound_source_expiry:"2027-02-10T15:00:00.000Z"};
  const pool={connect:async()=>({query:async(sql:string,args:any[])=>{
   calls.push(sql);
   if(sql.startsWith("SELECT current_user"))return {rowCount:1,rows:[{role:"phase5_fids_source_prod_20261107",login:"phase5_p5_source_login_20261108",
    db:"neondb",ro:"on",version:160016,replica:false,now:at}]};
   if(sql.startsWith("SELECT q.query_digest")){expect(sql).toContain("s.flight_instance_id NOT LIKE 'leg:g5a:%'");expect(sql).toContain("max(b.source_expires_at_utc) FILTER (WHERE s.flight_instance_id NOT LIKE 'leg:g5a:%') AS latest_bound_source_expiry");expect(sql).toContain("AS conditional_t6_n");expect(args).toContain(queryDigests);return {rowCount:1,rows:[row]};}
   if(sql==="SELECT clock_timestamp() AS now")return {rowCount:1,rows:[{now:at}]};
   return {rowCount:0,rows:[]};},release:()=>calls.push("RELEASE")})};
  const args={sourcePool:pool,trust:f.trust,runDayIndex:1,queryDigests,frameSha256:H("a")};
  const result=await readP6PostSourceQueryHints(args);
  expect(result).toMatchObject({hintCount:1,conditionalT6QueryHintCount:0,conditionalT6SnapshotHintCount:0,providerCalls:0,databaseWrites:0});
  expect(result.privateHints[0].latestBoundSourceExpiryUtc).toBe(row.latest_bound_source_expiry);
  expect(JSON.stringify(result)).not.toContain(row.latest_bound_source_expiry);
  expect(calls.filter(s=>s==="ROLLBACK")).toHaveLength(1);
  expect(calls.filter(s=>s.startsWith("SET LOCAL"))).toEqual(["SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='2000ms'"]);
  row.query_digest=h("2");
  await expect(readP6PostSourceQueryHints(args)).rejects.toThrow("POST_HINT_OUTSIDE_SIGNED_DAY");
 });
 it("F042: report retained conditional T6 metadata in the same read without native admission or lifetime borrowing",async()=>{
  const f=fixture(),queryDigests=[h("1"),h("2")],calls:string[]=[];
  const base={horizon:"T-6h",airport_icao:"WSSS",service_window_start_utc:"2027-02-10T11:00:00.000Z",service_window_end_utc:"2027-02-10T12:00:00.000Z"};
  const rows:any[]=[{...base,query_digest:queryDigests[0],n:0,conditional_t6_n:7,conditional_t6_source_expiry:"2027-02-10T15:00:00.000Z",latest_bound_source_expiry:null},
   {...base,query_digest:queryDigests[1],n:2,conditional_t6_n:3,conditional_t6_source_expiry:"2027-02-10T12:40:00.000Z",latest_bound_source_expiry:"2027-02-10T12:40:00.000Z"}];
  const pool={connect:async()=>({query:async(sql:string)=>{
   calls.push(sql);
   if(sql.startsWith("SELECT current_user"))return {rowCount:1,rows:[{role:"phase5_fids_source_prod_20261107",login:"phase5_p5_source_login_20261108",db:"neondb",ro:"on",version:160016,replica:false,now:at}]};
   if(sql.startsWith("SELECT q.query_digest"))return {rowCount:rows.length,rows};
   if(sql==="SELECT clock_timestamp() AS now")return {rowCount:1,rows:[{now:at}]};
   return {rowCount:0,rows:[]};},release:()=>{}})};
  const args={sourcePool:pool,trust:f.trust,runDayIndex:1,queryDigests,frameSha256:H("a")};
  const got=await readP6PostSourceQueryHints(args);
  expect(got).toMatchObject({hintCount:1,conditionalT6QueryHintCount:2,conditionalT6SnapshotHintCount:10,providerCalls:0,databaseWrites:0,phase6PaidGo:false});
  expect(got.privateHints).toHaveLength(1);expect(got.privateHints[0]).toMatchObject({queryDigestSha256:queryDigests[1],committedPreHintCount:2,latestBoundSourceExpiryUtc:rows[1].latest_bound_source_expiry});
  expect(got.privateConditionalHints).toHaveLength(2);
  expect(got.privateConditionalHints[0]).toMatchObject({queryDigestSha256:queryDigests[0],horizon:"T-6h",committedPreHintCount:7,latestBoundSourceExpiryUtc:rows[0].conditional_t6_source_expiry});
  expect(Object.getOwnPropertyDescriptor(got,"privateConditionalHints")?.enumerable).toBe(false);
  expect(JSON.stringify(got)).not.toContain(queryDigests[0]);expect(JSON.stringify(got)).not.toContain("WSSS");
  expect(calls.filter(s=>s.startsWith("SELECT q.query_digest"))).toHaveLength(1);expect(calls.filter(s=>s==="ROLLBACK")).toHaveLength(1);
  const scan=chooseP6NativePostWindowHints(got.privateHints.map((x:any)=>({...x,signedDayPostUpperBoundUtc:"2027-02-10T15:00:00.000Z",signedDayExistingHardLatestUtc:"2027-02-10T12:00:00.000Z"})),[],policy,at);
  expect(scan.dueWindowCount).toBe(0);expect(scan.sourceLifetimeInsufficient).toBe(1);
  rows[0].horizon="T-90m";await expect(readP6PostSourceQueryHints(args)).rejects.toThrow("POST_HINT_OUTSIDE_SIGNED_DAY");
  rows[0].horizon="T-6h";rows[0].latest_bound_source_expiry="2027-02-10T15:00:00.000Z";await expect(readP6PostSourceQueryHints(args)).rejects.toThrow("POST_HINT_OUTSIDE_SIGNED_DAY");
  rows[0].latest_bound_source_expiry=null;delete rows[0].conditional_t6_n;await expect(readP6PostSourceQueryHints(args)).rejects.toThrow("POST_HINT_OUTSIDE_SIGNED_DAY");
 });
 it("W068: retain live native and conditional hints separately at the completed database clock",async()=>{
  const f=fixture(),queryDigests=[h("1"),h("2")],calls:string[]=[];
  const start=new Date(Date.parse(at)).toISOString(),end=new Date(Date.parse(at)+10000).toISOString(),live=new Date(Date.parse(end)+1).toISOString();
  const base={horizon:"T-6h",airport_icao:"WSSS",service_window_start_utc:"2027-02-10T11:00:00.000Z",service_window_end_utc:"2027-02-10T12:00:00.000Z",n:2,conditional_t6_n:3};
  const rows=[{...base,query_digest:queryDigests[0],latest_bound_source_expiry:end,conditional_t6_source_expiry:live},
   {...base,query_digest:queryDigests[1],latest_bound_source_expiry:live,conditional_t6_source_expiry:end}];
  let finalClock=end;
  const pool={connect:async()=>({query:async(sql:string)=>{
   calls.push(sql);
   if(sql.startsWith("SELECT current_user"))return {rowCount:1,rows:[{role:"phase5_fids_source_prod_20261107",login:"phase5_p5_source_login_20261108",db:"neondb",ro:"on",version:160016,replica:false,now:start}]};
   if(sql.startsWith("SELECT q.query_digest"))return {rowCount:rows.length,rows};
   if(sql==="SELECT clock_timestamp() AS now")return {rowCount:1,rows:[{now:finalClock}]};
   return {rowCount:0,rows:[]};},release:()=>{}})};
  const args={sourcePool:pool,trust:f.trust,runDayIndex:1,queryDigests,frameSha256:H("a")};
  const got=await readP6PostSourceQueryHints(args);
  expect(got).toMatchObject({observedDbClockUtc:start,completedDbClockUtc:end,hintCount:1,conditionalT6QueryHintCount:1,conditionalT6SnapshotHintCount:3,expiredNativeHintCount:1,expiredConditionalHintCount:1});
  expect(got.privateHints[0].queryDigestSha256).toBe(queryDigests[1]);
  expect(got.privateConditionalHints[0].queryDigestSha256).toBe(queryDigests[0]);
  expect(calls.filter(s=>s==="ROLLBACK")).toHaveLength(1);
  for(const t of [Date.parse(start)-1,Date.parse(start)+120001]){
   finalClock=new Date(t).toISOString();
   await expect(readP6PostSourceQueryHints(args)).rejects.toThrow("POST_HINT_CLOCK_DRIFT");
  }
 });
 it("F042 W069: conditional scheduler uses T+2h, excludes impossible lifetimes and preserves separate nonpaid scope",async()=>{
  const p={schema:"v39.phase6.conditional-schedule-production-policy.v1",firstRunDayIndex:5,lastRunDayIndex:31,
   pairPolicy:{effectiveUtc:"2027-02-09T00:00:00.000Z",expiresUtc:"2027-02-12T00:00:00.000Z"},
   requestPolicy:{automaticPostParentApproved:false,prearmLeadSeconds:900,dispatchLeadSeconds:300,dispatchWindowSeconds:240}};
  const a={...hint(1),runDayIndex:5};
  const plan=chooseP6ConditionalPostPlanningHints([a,{...a,queryDigestSha256:h("2"),latestBoundSourceExpiryUtc:"2027-02-10T13:02:00.000Z"},
   {...a,queryDigestSha256:h("3")},{...a,queryDigestSha256:h("4"),runDayIndex:4}],p,at);
  expect(plan).toMatchObject({eligibleHintCount:2,elapsedOrLifetime:1,outsideScope:1,providerCalls:0,paidReservations:0,phase6PaidGo:false});
  expect(JSON.stringify(plan)).not.toContain(a.queryDigestSha256);
  const unavailable=new Error("PREWRITE_LOCAL_HOLD");let calls=0;
  const result=await executeP6ConditionalPostProducerTick(plan,async()=>{
   if(++calls===1)throw unavailable;
   return {status:"CONDITIONAL_POST_PACKET_AND_DAY_APPEND_VERIFIED_NO_GO",providerCalls:0,paidReservations:0,phase6PaidGo:false};
  },(e:any)=>e===unavailable);
  expect(result).toMatchObject({attempted:2,unavailable:1,verified:1,providerCalls:0,paidReservations:0,phase6PaidGo:false});
  let emptyPeerCalls=0;
  const emptyPeerResult=await executeP6ConditionalPostProducerTick(plan,async()=>{
   if(++emptyPeerCalls===1)deferP6AutomaticConditionalOpenEmptyPage(true,{observedDbClockUtc:"2027-02-10T06:00:00.000Z",privateSourceScope:{horizon:"T-6h",expectedServiceWindowEndUtc:"2027-02-10T12:00:00.000Z"}});
   return {status:"CONDITIONAL_POST_PACKET_AND_DAY_APPEND_VERIFIED_NO_GO",providerCalls:0,paidReservations:0,phase6PaidGo:false};
  },(e:any)=>e instanceof P6ConditionalPostPlanningUnavailable);
  expect(emptyPeerResult).toMatchObject({attempted:2,unavailable:1,verified:1,providerCalls:0,paidReservations:0,phase6PaidGo:false});
  // A verified first hint must not consume the entire bounded publication
  // tick while an independent selected peer remains eligible.
  const peers:string[]=[];
  const peerResult=await executeP6ConditionalPostProducerTick(plan,async(h:any)=>{
   peers.push(h.queryDigestSha256);
   return {status:"CONDITIONAL_POST_PACKET_AND_DAY_APPEND_VERIFIED_NO_GO",providerCalls:0,paidReservations:0,phase6PaidGo:false};
  },()=>false);
  expect(peers).toHaveLength(2);
  expect(new Set(peers).size).toBe(2);
  expect(peerResult).toMatchObject({attempted:2,unavailable:0,verified:2,providerCalls:0,paidReservations:0,phase6PaidGo:false});
  calls=0;
  await expect(executeP6ConditionalPostProducerTick(plan,async()=>{
   if(++calls===1)return {status:"CONDITIONAL_POST_PACKET_AND_DAY_APPEND_VERIFIED_NO_GO",providerCalls:0,paidReservations:0,phase6PaidGo:false};
   throw Error("UNKNOWN_SECOND_COMMIT");
  },()=>false)).rejects.toThrow("UNKNOWN_SECOND_COMMIT");
  expect(calls).toBe(2);

  calls=0;
  await expect(executeP6ConditionalPostProducerTick(plan,async()=>{calls++;throw Error("UNKNOWN_COMMIT");},(e:any)=>e===unavailable)).rejects.toThrow("UNKNOWN_COMMIT");
  expect(calls).toBe(1);
  expect(()=>chooseP6ConditionalPostPlanningHints([a],{...p,requestPolicy:{...p.requestPolicy,automaticPostParentApproved:true}},at)).toThrow("CONDITIONAL_HINT_POLICY");
  expect(admitP6ConditionalPostAutoPublication({})).toBe(false);
  expect(admitP6ConditionalPostAutoPublication({P6_CONDITIONAL_POST_AUTO_PUBLICATION_APPROVED:"0"})).toBe(false);
  const env={P6_CONDITIONAL_POST_AUTO_PUBLICATION_APPROVED:"1",P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1",
   P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256:h("commitment"),GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
   GITHUB_REF:"refs/heads/main",GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml@refs/heads/main",
   GITHUB_RUN_ATTEMPT:"1",GITHUB_EVENT_NAME:"schedule",GITHUB_SHA:"b".repeat(40),P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:"b".repeat(40),
   ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",P5_POST_AUTO_DISPATCH_ENABLED:"false"};
  expect(admitP6ConditionalPostAutoPublication(env)).toBe(true);
  // S005/S019: native producer may decline missing optional conditional
  // commissioning, never invalid shared authority or malformed configuration.
  for(const drift of [{P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"0"},{P6_CONDITIONAL_POST_RECEIPTS_APPROVED:""},{P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256:""}]){
   expect(admitP6ConditionalPostAutoPublication({...env,...drift},{allowUnavailable:true})).toBe(false);
   expect(()=>admitP6ConditionalPostAutoPublication({...env,...drift})).toThrow("CONDITIONAL_AUTO_NONPAID_SCOPE");
  }
  for(const drift of [{P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"invalid"},{P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256:"malformed"},{AERODATABOX_API_KEY:"forbidden"},{GITHUB_WORKFLOW_REF:"wrong"},{V39_PHASE6_PROCESS_ARMED:"1"}])
   expect(()=>admitP6ConditionalPostAutoPublication({...env,P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"0",...drift},{allowUnavailable:true})).toThrow("CONDITIONAL_AUTO_NONPAID_SCOPE");
  for(const drift of [{P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"0"},{P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:"a".repeat(40)},
   {AERODATABOX_API_KEY:"forbidden"},{P5_POST_AUTO_DISPATCH_ENABLED:"true"},{GITHUB_WORKFLOW_REF:"wrong"}])
   expect(()=>admitP6ConditionalPostAutoPublication({...env,...drift})).toThrow("CONDITIONAL_AUTO_NONPAID_SCOPE");
 });
 it("T103/F048 native metadata hint reader shares exactly one cleanup on success, lost BEGIN, failed read and lost ROLLBACK",async()=>{
  for(const failAt of ["none","BEGIN","SET LOCAL","SELECT q.query_digest"])for(const rollbackFails of [false,true]){
   const f=fixture(),calls:string[]=[],released:boolean[]=[],queryDigests=[h("1")];
   const pool={connect:async()=>({query:async(sql:string)=>{
    calls.push(sql);
    if(sql==="ROLLBACK"&&rollbackFails)throw Error("ROLLBACK_ACK_LOST");
    if(failAt!=="none"&&sql.startsWith(failAt))throw Error("ORIGINAL_HINT_READ_ERROR");
    if(sql.startsWith("SELECT current_user"))return {rowCount:1,rows:[{role:"phase5_fids_source_prod_20261107",login:"phase5_p5_source_login_20261108",
     db:"neondb",ro:"on",version:160016,replica:false,now:at}]};
    if(sql==="SELECT clock_timestamp() AS now")return {rowCount:1,rows:[{now:at}]};
    return {rowCount:0,rows:[]};
   },release:(discard:boolean)=>released.push(discard)})};
   const result=readP6PostSourceQueryHints({sourcePool:pool,trust:f.trust,runDayIndex:1,queryDigests,frameSha256:H("a")});
   if(rollbackFails)await expect(result).rejects.toThrow("READONLY_ROLLBACK_UNACKNOWLEDGED");
   else if(failAt!=="none")await expect(result).rejects.toThrow("ORIGINAL_HINT_READ_ERROR");
   else expect(await result).toMatchObject({hintCount:0,providerCalls:0,databaseWrites:0,phase6PaidGo:false});
   expect(calls.filter(s=>s==="ROLLBACK")).toHaveLength(1);
   expect(released).toEqual([rollbackFails]);
   if(failAt==="BEGIN"||failAt==="SET LOCAL")expect(calls.filter(s=>s.startsWith("SELECT"))).toHaveLength(0);
  }
 });
});

describe("nonpaid POST producer explicit handoff",()=>{
 it("admits only its own trigger and never treats it as paid POST dispatch approval",()=>{
  const scheduled={GITHUB_EVENT_NAME:"schedule"};
  const dispatched={GITHUB_EVENT_NAME:"workflow_dispatch",P6_NATIVE_POST_PRODUCER_CONFIRM:"PUBLISH_CURRENT_SIGNED_POST_WINDOWS_NO_PROVIDER"};
  expect(isP6NativePostProducerTrigger(scheduled)).toBe(true);
  expect(isP6NativePostProducerTrigger(dispatched)).toBe(true);
  for(const delta of [{P6_NATIVE_POST_PRODUCER_CONFIRM:"RUN_CURRENT_SIGNED_POST_PARENT"},
   {P6_NATIVE_POST_PRODUCER_CONFIRM:"RUN_CURRENT_SIGNED_SOURCE_PARENT"},{P6_NATIVE_POST_PRODUCER_CONFIRM:""},
   {GITHUB_EVENT_NAME:"schedule"},{GITHUB_EVENT_NAME:"pull_request"}])
   expect(isP6NativePostProducerTrigger({...dispatched,...delta})).toBe(false);
  expect(()=>admitP6NativePostProducer(dispatched)).toThrow("SEPARATE_NONPAID_PRODUCER_APPROVAL_REQUIRED");
  const released={...dispatched,GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
   GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"12345",GITHUB_SHA:"a".repeat(40),V39_P5_POST_APPROVED_CODE_SHA:"a".repeat(40),
   P6_NATIVE_POST_PRODUCER_ENABLED:"1",P6_NATIVE_POST_PRODUCER_APPROVED:"1",ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",
   P6_PRIVATE_POST_OUTCOME_TAIL_HOURS:"48",V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",
   V39_P5_SEVEN_REST_BUDGET_SIGNED:"1",V39_P5_POST_OWNER_APPROVED:"1",V39_P5_POST_INDEPENDENT_REST_ROLES_APPROVED:"1"};
  // Both a valid trigger and all original flags are necessary, never sufficient:
  // real signed trust/policy/role material is still required.
  expect(()=>admitP6NativePostProducer(released)).toThrow();
  for(const delta of [{P6_NATIVE_POST_PRODUCER_APPROVED:"0"},{V39_PHASE6_PROCESS_ARMED:"1"},{V39_PHASE5_SOURCE_RIGHTS_APPROVED:"0"},
   {P6_NATIVE_POST_PRODUCER_ENABLED:"0"},{GITHUB_TOKEN:"forbidden"},{AERODATABOX_API_KEY:"forbidden"},
   {P5_POST_AUTO_DISPATCH_ENABLED:"true"}])
   expect(()=>admitP6NativePostProducer({...released,...delta})).toThrow("SEPARATE_NONPAID_PRODUCER_APPROVAL_REQUIRED");
 });
});

import {P5_FUTURE_POST_ACTUAL_PRE_SQL,P5_FUTURE_POST_ACTUAL_PRE_BATCH_SQL} from "../server/lib/disruption/phase5V0083FuturePostOriginalDb_v39";
it("native single and batched POST lineage SQL exclude conditional service namespace",()=>{
 for(const sql of [P5_FUTURE_POST_ACTUAL_PRE_SQL,P5_FUTURE_POST_ACTUAL_PRE_BATCH_SQL])expect(sql).toContain("s.flight_instance_id NOT LIKE 'leg:g5a:%'");
});

import {auditP5ConditionalPostActualT6Batch,P5_FUTURE_CONDITIONAL_POST_ACTUAL_T6_SQL} from "../server/lib/disruption/phase5V0083FuturePostOriginalDb_v39";
describe("separate conditional actual T6 metadata read preserves frozen reference",()=>{
 const at=(hm:string)=>"2027-02-10T"+hm+":00.000Z";
 const id="leg:g5a:"+H("4"),T=at("11:20");
 const scope={manifestSha256:H("a"),runDayIndex:5,airportIcao:"WSSS",reviewedFrameSha256:H("b"),
  queryDigestSha256:H("c"),rightsSha256:H("d"),protocolSha256:H("e"),releaseSha256:H("f"),providerContractSha256:H("1"),
  slot:"HUB",serviceWindowStartUtc:at("11:00"),serviceWindowEndUtc:at("12:00"),cohortStartUtc:at("11:00"),
  candidates:[{flightInstanceId:id,expectedSelectedTNativeUtc:T,expectedPacketSha256:H("2"),boundSourceQueryDigests:[H("c")]}]};
 const row={flight_instance_id:id,snapshot_id:"1001",horizon:"T-6h",query_digest:H("c"),created_at:at("05:19"),
  prediction_cutoff_utc:at("05:20"),selected_t_milestone_utc:T,fids_response_hash:H("3"),original_available_at:at("05:10"),
  population_query_id:"12345678-1234-4123-8123-123456789abc",source_expires_at_utc:"2027-02-11T04:10:00.000Z",
  binding_response_hash:H("3"),member_available_at:at("05:11"),reported_departure_utc:at("11:35"),
  config_hash:H("7"),selected_t_version:"gate-out:reviewed-ci"};
 function fixture(rows:any[]=[row],clock=at("11:00"),rollbackFails=false,beginFails=false){
  const calls:string[]=[],released:boolean[]=[];
  const client={query:async(sql:string,args?:any[])=>{
   calls.push(sql);
   if(sql.startsWith("SELECT current_user"))return {rowCount:1,rows:[{role:"phase5_fids_source_prod_20261107",login:"phase5_p5_source_login_20261108",db:"neondb",ro:"on",version:160000,replica:false,now:clock}]};
   if(sql===P5_FUTURE_CONDITIONAL_POST_ACTUAL_T6_SQL){expect(args).toEqual([scope.manifestSha256,5,"WSSS",[id],scope.reviewedFrameSha256,scope.queryDigestSha256,scope.rightsSha256,scope.protocolSha256,scope.releaseSha256,scope.providerContractSha256,"HUB",scope.serviceWindowStartUtc,scope.serviceWindowEndUtc,scope.cohortStartUtc,3]);return {rows,rowCount:rows.length};}
   if(sql==="SELECT clock_timestamp() AS now")return {rowCount:1,rows:[{now:clock}]};
   if(sql.startsWith("BEGIN")&&beginFails)throw Error("BEGIN_ACK_LOST");
   if(sql==="ROLLBACK"&&rollbackFails)throw Error("ROLLBACK_UNCERTAIN");
   return {rowCount:null,rows:[]};
  },release:(discard:boolean)=>released.push(discard)};
  return {pool:{connect:async()=>client} as any,calls,released};
 }
 it("reads actual same-query T6 metadata with retimed schedule, never certifies witness, Packet B or outcome",async()=>{
  const f=fixture(),out=await auditP5ConditionalPostActualT6Batch(f.pool,scope);
  expect(out).toMatchObject({status:"ACTUAL_CONDITIONAL_T6_POST_CANDIDATE_BATCH_NO_GO",eligibleCount:1,independentT24WitnessVerified:false,packetBAnchorVerified:false,providerCalls:0,databaseWrites:0,phase6PaidGo:false});
  expect(out.privateDecisions[0]).toMatchObject({status:"ACTUAL_RETAINED_CONDITIONAL_T6_FOR_POST_REVIEW",selectedScheduledDepartureUtc:T,reportedScheduledDepartureUtc:at("11:35"),predictionCutoffUtc:at("05:20"),assessmentWatermarkUtc:at("13:20")});
  expect(JSON.stringify(out)).not.toContain(id);expect(JSON.stringify(out)).not.toContain(at("11:35"));
  expect(f.released).toEqual([false]);expect(f.calls.at(-1)).toBe("ROLLBACK");
  expect(f.calls.filter(s=>s.startsWith("SET LOCAL"))).toEqual(["SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='2000ms'"]);
  expect(f.calls.filter(s=>s==="ROLLBACK")).toHaveLength(1);
  expect(P5_FUTURE_CONDITIONAL_POST_ACTUAL_T6_SQL).toContain("g5a_conditional_operator_composite_no_native_id");
  expect(P5_FUTURE_CONDITIONAL_POST_ACTUAL_T6_SQL).toContain("protocolSha256}'=$8");
  expect(P5_FUTURE_POST_ACTUAL_PRE_SQL).toContain("NOT LIKE 'leg:g5a:%'");
 });
 it("censors missing, duplicate, late, wrong source, expired-at-watermark and changed frozen T",async()=>{
  for(const rows of [[],[row,row],[{...row,created_at:at("05:21")}],[{...row,query_digest:H("9")}],
   [{...row,source_expires_at_utc:at("13:20")}],[{...row,selected_t_milestone_utc:at("11:35")}],
   [{...row,reported_departure_utc:at("12:00")}],[{...row,member_available_at:at("05:20")}],
   [{...row,created_at:at("05:20")}],[{...row,config_hash:"bad"}],[{...row,selected_t_version:"bad"}]])
   expect((await auditP5ConditionalPostActualT6Batch(fixture(rows).pool,scope)).eligibleCount).toBe(0);
  expect((await auditP5ConditionalPostActualT6Batch(fixture([row],at("13:20")).pool,scope)).eligibleCount).toBe(0);
 });
 it("refuses cross-flight rows, missing exact scope and uncertain rollback",async()=>{
  const f=fixture([{...row,flight_instance_id:"leg:g5a:"+H("5")}]);
  await expect(auditP5ConditionalPostActualT6Batch(f.pool,scope)).rejects.toThrow("CONDITIONAL_POST_T6_CROSS_FLIGHT");
  const bad=fixture();await expect(auditP5ConditionalPostActualT6Batch(bad.pool,{...scope,protocolSha256:"bad"})).rejects.toThrow("CONDITIONAL_POST_T6_SCOPE");expect(bad.calls).toHaveLength(0);
  const unknown=fixture([row],at("11:00"),true);await expect(auditP5ConditionalPostActualT6Batch(unknown.pool,scope)).rejects.toThrow("READONLY_ROLLBACK_UNACKNOWLEDGED");expect(unknown.released).toEqual([true]);expect(unknown.calls.filter(s=>s==="ROLLBACK")).toHaveLength(1);
  for(const rollbackFails of [false,true]){
   const lost=fixture([row],at("11:00"),rollbackFails,true);
   await expect(auditP5ConditionalPostActualT6Batch(lost.pool,scope)).rejects.toThrow(rollbackFails?"READONLY_ROLLBACK_UNACKNOWLEDGED":"BEGIN_ACK_LOST");
   expect(lost.calls.filter(s=>s==="ROLLBACK")).toHaveLength(1);expect(lost.released).toEqual([rollbackFails]);
   expect(lost.calls.filter(s=>s.startsWith("SELECT"))).toHaveLength(0);
  }
 });
});


import {deferP6AutomaticConditionalOpenEmptyPage,P6ConditionalPostPlanningUnavailable} from "../server/lib/disruption/phase6ConditionalPostSignedPublication_v39";
describe("F042 automatic empty PRE page remains prospective",()=>{
 it("defers an empty automatic query before unused preflight at either side of the cutoff; preserves explicit path",()=>{
  const page={observedDbClockUtc:"2027-02-10T05:59:59.999Z",privateSourceScope:{horizon:"T-6h",expectedServiceWindowEndUtc:"2027-02-10T12:00:00.000Z"}};
  expect(()=>deferP6AutomaticConditionalOpenEmptyPage(true,page)).toThrow(P6ConditionalPostPlanningUnavailable);
  expect(()=>deferP6AutomaticConditionalOpenEmptyPage(undefined,page)).not.toThrow();
  expect(()=>deferP6AutomaticConditionalOpenEmptyPage(true,{...page,observedDbClockUtc:"2027-02-10T06:00:00.000Z"})).toThrow(P6ConditionalPostPlanningUnavailable);
  expect(()=>deferP6AutomaticConditionalOpenEmptyPage(undefined,{...page,observedDbClockUtc:"2027-02-10T06:00:00.000Z"})).not.toThrow();
  expect(()=>deferP6AutomaticConditionalOpenEmptyPage(true,{...page,observedDbClockUtc:"2027-02-10T06:00:00.001Z"})).toThrow("NO_ACTUAL_ELIGIBLE_CONDITIONAL_T6_GROUP");
  expect(()=>deferP6AutomaticConditionalOpenEmptyPage(true,{...page,observedDbClockUtc:"invalid"})).toThrow("CLOCK");
  expect(()=>deferP6AutomaticConditionalOpenEmptyPage(true,{...page,privateSourceScope:{...page.privateSourceScope,horizon:"T-90m"}})).toThrow("EMPTY_CANDIDATE_HORIZON_DRIFT");
 });
});
