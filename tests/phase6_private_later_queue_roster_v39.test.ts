import {createHash} from "node:crypto";
import {describe,it,expect,vi} from "vitest";
import * as storedReview from "../server/lib/disruption/phase6StoredPrivateReviewReadOnce_v39.mjs";
import * as fullRegistry from "../server/lib/disruption/phase6DayEpochFullRegistryReadOnce_v39.mjs";
import * as semantics from "../server/lib/disruption/phase6DayEpochOriginalSemanticHandoff_v39.mjs";
import * as packetHydrator from "../server/lib/disruption/phase5Phase6Pg16PrivateLaterPreHydrator_v39";
import {projectP6VerifiedLaterQueueRoster,readP6PrivateLaterQueueRoster,selectP6DueLaterQueueSelectors,readP6CurrentLaterQueueRosters} from "../server/lib/disruption/phase6PrivateLaterQueueRosterReadOnce_v39.mjs";
import {verifyP5SignedLaterPreDayRegistry} from "../server/lib/disruption/phase5SignedLaterPreDayRegistry_v39";
const sha=(x:string)=>x.repeat(64),hash=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
const code="a".repeat(40),native="2035-11-25T12:00:00.000Z",qid="c23e4567-e89b-42d3-a456-426614174013";
const file="data-collection/phase5/frozen/ci_v39_cd_existing_t6_packet.json";
const rights=sha("d"),manifest=sha("a"),protocol=sha("b"),release=sha("3"),calendar=sha("c");
function fixture(){
 const permit={
  expectedRestrictedPreWriterRole:"phase5_fids_pre_writer_prod_20261107",
  manifestSha256:manifest,expectedReviewedSourceRightsSha256:rights,
  externalNativeTPhysicalLegAndSourceUseReviewed:true,
  expectedSourceResponseSha256:sha("c"),
  reviewedFrameSha256:sha("e"),
  queryDigestSha256:sha("2"),
  expectedReviewedReleaseSha256:sha("3"),
  expectedProviderContractSha256:sha("4"),
  expectedEarlyDrawSha256:sha("5"),
  reviewedConfigSha256:sha("6"),
  independentlyReviewedOperatingLegEvidenceSha256:sha("7"),
  independentlyReviewedNativeTEvidenceSha256:sha("8"),
  independentlyReviewedRunAndRetentionEvidenceSha256:sha("9"),
  frozenBuilderSha256:sha("c"),
  builderFrozenAtUtc:"2035-11-25T05:00:00.000Z",
  selectedTConfig:{
   milestone:"departure.scheduledTime.utc",
   version:"ci-native-t",
   artifactHash:sha("f"),verifiedProviderNativeSchedule:true,
   semanticsEvidenceSha256:sha("8")
  },
  expectedGithubSourceRunId:"42363348888",
  runDayIndex:1,slot:"HUB",airportIcao:"WSSS",
  maxPopulationStalenessSeconds:3600,
  reviewedT24WitnessReceipt:{schema:"ci-prior-independent-witness"} ,
  flightInstanceId:"leg:ci:cd:t6:001",horizon:"T-6h",
  selectedTNativeUtc:native,expectedSourcePopulationQueryId:qid
 };
 const packet={...permit,reviewedT24WitnessReceipt:undefined,reviewedStandaloneLaterNoT24:{
  schema:"v39.phase5.standalone-later-asof-no-t24.v1",reviewedProtocolSha256:protocol,
  reviewedOriginalResponseSha256:permit.expectedSourceResponseSha256,
  reviewedNativeTSemanticsSha256:permit.independentlyReviewedNativeTEvidenceSha256,
  missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",
  independentLaterAsOfAndMissingnessReviewAttested:true
 }};
 const bytes=Buffer.from(JSON.stringify({schema:"v39.phase5.github-standalone-later-pre-asof-reviewed.v2",
  reviewedCodeSha:code,independentlyReviewedLaterWithoutT24AsOfAttested:true,prePermit:packet}));
 const sourcePath="data-collection/phase5/frozen/source_ci_roster_day.json",
  laterPath="data-collection/phase5/frozen/later_ci_roster_day.json";
 const source={schema:"v39.phase5.signed-per-day-source-batch-readonly.v1",manifestSha256:manifest,
  runDayIndex:1,entries:[{filePath:"data-collection/phase5/frozen/sourceq_ci_roster_day.json",
   expectedPacketSha256:sha("3"),expectedQueryDigestSha256:permit.queryDigestSha256}]};
 const sourceBytes=Buffer.from(JSON.stringify(source));
 const registry={schema:"v39.phase5.signed-later-pre-day-registry.v1",manifestSha256:manifest,
  reviewedCodeSha:code,sourceDayRegistrySha256:hash(sourceBytes),sourceDayRegistryFilePath:sourcePath,
  runDayIndex:1,shardIndex:1,entries:[{filePath:file,expectedPacketSha256:hash(bytes),
   expectedQueryDigestSha256:permit.queryDigestSha256,expectedFlightInstanceId:permit.flightInstanceId,
   expectedHorizon:"T-6h",expectedSelectedTNativeUtc:native,expectedSourcePopulationQueryId:qid}]};
 const registryBytes=Buffer.from(JSON.stringify(registry));
 const common={runDayIndex:1,shardIndex:1,publishedAtUtc:"2035-11-25T05:00:00.000Z",
  notBeforeUtc:"2035-11-25T05:05:00.000Z",hardLatestUtc:"2035-11-25T06:00:00.000Z",
  reviewEvidenceSha256:sha("e")};
 const signed={schema:"v39.phase6.run-day-scoped-append-only-index.v1",runDayIndex:1,revision:1,
  previousIndexSha256:null,manifestSha256:manifest,calendarSha256:calendar,reviewedCodeSha:code,
  reviewedReleaseSha256:release,reviewedRightsSha256:rights,
  entries:[{...common,lane:"SOURCE",filePath:sourcePath,fileSha256:hash(sourceBytes),
   sourceRegistryFilePath:null,sourceRegistrySha256:null},
   {...common,lane:"LATER_PRE",filePath:laterPath,fileSha256:hash(registryBytes),
    sourceRegistryFilePath:sourcePath,sourceRegistrySha256:hash(sourceBytes)}]};
 const raw=Buffer.from(JSON.stringify(signed)),now="2035-11-25T05:58:00.000Z";
 const index={redactedSummary:{status:"SIGNED_DAY_EPOCH_FULL_REGISTRY_READONLY_NO_DISPATCH",
  indexSha256:hash(raw),indexRevision:1,runDayIndex:1,externalEd25519ReviewerVerified:true,
  restrictedPrivatePg16ReaderVerified:true,actualPrivateRegistryBytesRead:true,
  authoritativeFlightSemanticAdmissionDone:false,providerCalls:0,databaseWrites:0,githubChildDispatches:0,
  phase6PaidGo:false,observedDbClockUtc:now},privateParsedIndex:signed,privateCurrentIndexBytes:raw,
  privatePreviousIndexBytes:null,getFrozen:(path:string)=>path===sourcePath?sourceBytes:registryBytes};
 const verified=verifyP5SignedLaterPreDayRegistry(registryBytes,registry as any,sourceBytes,source as any,{
  registryFilePath:laterPath,expectedRegistrySha256:hash(registryBytes),expectedSourceDayRegistrySha256:hash(sourceBytes),
  expectedManifestSha256:manifest,expectedApprovedMainSha:code,expectedRunDayIndex:1,
  expectedReleaseSha256:release,expectedRightsSha256:rights},()=>bytes);
 const hydrated={schema:"v39.phase5.phase6-pg16-private-later-hydration.v1",verified,observedDbClockUtc:now,
  redactedSummary:{privateReaderRoleVerified:true,providerCalls:0,databaseWrites:0,githubDispatches:0,phase6PaidGoGranted:false}};
 const selector={runDayIndex:1,indexRevision:1,indexSha256:hash(raw),shardIndex:1,laterRegistrySha256:hash(registryBytes)};
 const trust={independentStudyTrustPinsApproved:true,reviewedCodeSha:code,manifestSha256:manifest,
  calendarSha256:calendar,releaseSha256:release,rightsSha256:rights};
 const policy={independentLaterQueueTransportProjectionApproved:true,existingPaidDispatchApproved:false,
  independentlyApprovedStandaloneProtocolSha256:protocol};
 return {index,hydrated,selector,trust,policy,bytes};
}
describe("authenticated private later registry to existing queue roster",()=>{
 it("keeps a valid late-horizon packet in the real two-minute write window despite missing T24",()=>{
  const f=fixture(),out=projectP6VerifiedLaterQueueRoster(f);
  expect(out.packetCount).toBe(1);expect(out.nearCutoffCount).toBe(1);expect(out.standaloneCount).toBe(1);
  expect(out.expiredCutoffCount).toBe(0);expect(out.phase6PaidGo).toBe(false);
  expect(out.independentlySignedDerivedRoster).toBe(false);expect(out.originalLaterReviewWireReverified).toBe(false);
  expect(out.privateEntries[0].bytes).toEqual(f.bytes);
  expect(JSON.stringify(out)).not.toContain("leg:ci");
  expect(Object.keys(out)).not.toContain("privateEntries");
 });
 it("refuses a substituted registry, packet or independent study scope",()=>{
  const f=fixture();
  expect(()=>projectP6VerifiedLaterQueueRoster({...f,selector:{...f.selector,laterRegistrySha256:sha("1")}})).toThrow("EXACT_LATER_SHARD_NOT_FOUND");
  expect(()=>projectP6VerifiedLaterQueueRoster({...f,trust:{...f.trust,rightsSha256:sha("1")}})).toThrow("WRONG_AUTHENTICATED_DAY_STUDY");
  f.hydrated.verified.entries[0].bytes=Buffer.from("changed");
  expect(()=>projectP6VerifiedLaterQueueRoster(f)).toThrow("PACKET_BYTES_OUTSIDE_SIGNED_REGISTRY");
 });
 it("never infers a missing-T24 approval from the signed packet",()=>{
  const f=fixture();
  expect(()=>projectP6VerifiedLaterQueueRoster({...f,policy:{...f.policy,independentlyApprovedStandaloneProtocolSha256:undefined}})).toThrow("T24_WITNESS_OR_STANDALONE");
 });
 it("rejects an expired shard or clock drift between the two actual reader transactions",()=>{
  const f=fixture();f.hydrated.observedDbClockUtc="2035-11-25T06:00:00.000Z";
  expect(()=>projectP6VerifiedLaterQueueRoster(f)).toThrow("SHARD_CLOCK_EXPIRED_OR_DRIFTED");
 });
 it("refuses an unapproved read before any database query",async()=>{
  const f=fixture();let queries=0;
  await expect(readP6PrivateLaterQueueRoster({client:{query:async()=>{queries++;throw Error("unexpected");}},
    trust:f.trust,selector:f.selector,policy:{...f.policy,independentLaterQueueTransportProjectionApproved:false}}))
   .rejects.toThrow("NO_EXACT_INDEPENDENT_PROJECTION_SCOPE");
  expect(queries).toBe(0);
 });
});

describe("dynamic current-day later queue routing",()=>{
 it("selects the exact due later shard rather than SOURCE and keeps selectors private",()=>{
  const f=fixture(),out=selectP6DueLaterQueueSelectors(f.index,f.trust,f.policy);
  expect(out.due).toBe(1);expect(out.proposed).toBe(1);
  expect(out.privateSelectors[0]).toMatchObject(f.selector);
  expect(JSON.stringify(out)).not.toContain(f.selector.laterRegistrySha256);
  expect(out.phase6PaidGo).toBe(false);
 });
 it("does not select a shard before its window or after expiry",()=>{
  const f=fixture();
  f.index.redactedSummary.observedDbClockUtc="2035-11-25T05:04:00.000Z";
  expect(selectP6DueLaterQueueSelectors(f.index,f.trust,f.policy).proposed).toBe(0);
  f.index.redactedSummary.observedDbClockUtc="2035-11-25T06:00:00.000Z";
  expect(selectP6DueLaterQueueSelectors(f.index,f.trust,f.policy).proposed).toBe(0);
 });
 it("checks independently approved study hashes even when no shard is due",()=>{
  const f=fixture();f.index.redactedSummary.observedDbClockUtc="2035-11-25T05:04:00.000Z";
  expect(()=>selectP6DueLaterQueueSelectors(f.index,{...f.trust,calendarSha256:sha("1")},f.policy))
   .toThrow("WRONG_AUTHENTICATED_DAY_STUDY");
 });
 it("rejects unbounded, duplicate and invalid study days before any query",async()=>{
  const f=fixture();let queries=0;
  const client={query:async()=>{queries++;throw Error("unexpected");}};
  for(const runDayIndices of [[],[1,1],[1,2,3],[0],[32]])
   await expect(readP6CurrentLaterQueueRosters({client,trust:f.trust,policy:f.policy,runDayIndices}))
    .rejects.toThrow("INVALID_BOUNDED_STUDY_DAY_SELECTION");
  expect(queries).toBe(0);
 });
});

import {chooseP6BoundedLaterEnrollmentSelectors} from "../server/lib/disruption/phase6PrivateLaterQueueRosterReadOnce_v39.mjs";
describe("bounded EDF bands and rotating same-band enrollment",()=>{
 const base=Date.parse("2035-11-25T05:00:00.000Z");
 const iso=(n:number)=>new Date(n).toISOString();
 const items=Array.from({length:9},(_,i)=>({runDayIndex:1,shardIndex:i+1,hardLatestUtc:iso(base+3_000_000+1000+i)}));
 it("does not permanently repeat the first four shards of the same deadline band",()=>{
  const seen=new Set<number>();
  for(let i=0;i<5;i++){
   const out=chooseP6BoundedLaterEnrollmentSelectors(items,iso(base+i*600000));
   expect(out).toHaveLength(4);expect(new Set(out.map(x=>x.shardIndex)).size).toBe(4);
   for(const x of out)seen.add(x.shardIndex);
  }
  expect(seen.size).toBeGreaterThan(4);
 });
 it("protects earlier deadline bands, skips expired ordinary missingness",()=>{
  const early={runDayIndex:2,shardIndex:1,hardLatestUtc:iso(base+1000)};
  const expired={runDayIndex:2,shardIndex:2,hardLatestUtc:iso(base)};
  const got=chooseP6BoundedLaterEnrollmentSelectors([...items,early,expired],iso(base));
  expect(got).toHaveLength(4);expect(got[0]).toEqual(early);expect(got).not.toContain(expired);
 });
 it("exposes no full due-route identifiers to serialized logs",()=>{
  const f=fixture(),out=selectP6DueLaterQueueSelectors(f.index,f.trust,f.policy);
  expect(out.privateAllDueSelectors).toHaveLength(1);
  expect(JSON.stringify(out)).not.toContain("privateAllDueSelectors");
 });
});

import {chooseP6BoundedNativePreSelectors} from "../server/lib/disruption/phase6PrivateLaterQueueRosterReadOnce_v39.mjs";
describe("actual PRE execution prioritizes remaining native cutoffs, not shard ends",()=>{
 const now="2035-11-25T05:58:00.000Z",n=Date.parse(now);
 const item=(shardIndex:number,hardEnd:number,cutoffs:number[])=>({
  selector:{runDayIndex:1,shardIndex,hardLatestUtc:new Date(n+hardEnd).toISOString()},
  cutoffs:cutoffs.map(x=>n+x)});
 it("priority input comes from the exact authenticated registry, never serialized",()=>{
  const f=fixture(),x=selectP6DueLaterQueueSelectors(f.index,f.trust,f.policy);
  expect(x.privateNativePreCandidates).toHaveLength(1);
  expect(x.privateNativePreCandidates[0].cutoffs).toEqual([Date.parse("2035-11-25T06:00:00.000Z")]);
  expect(JSON.stringify(x)).not.toContain("privateNativePreCandidates");
 });
 it("keeps urgent members of long shards ahead of later members of short shards",()=>{
  const items=[item(1,3600000,[60000,3600000]),item(2,500000,[300000]),
   item(3,240000,[200000]),item(4,300000,[250000]),item(5,200000,[150000])];
  expect(chooseP6BoundedNativePreSelectors(items,now).map(x=>x.shardIndex)).toEqual([1,5,3,4]);
 });
 it("ignores expired and too-far future members, including within the same shard",()=>{
  const items=[item(1,3600000,[-10000,2000,660001]),item(2,3600000,[-5,600000]),
   item(3,300000,[3000]),item(4,3600000,[660000])];
  expect(chooseP6BoundedNativePreSelectors(items,now).map(x=>x.shardIndex)).toEqual([3,2,4]);
 });
 it("UV021 W064/W066 F026 T253: equal individual cutoff peers rotate across the two ordinary eligible ticks",()=>{
  const base=Date.parse("2035-11-25T05:50:00.000Z"),iso=(x:number)=>new Date(x).toISOString();
  const fixture=(shardIndex:number,offset=650000)=>({selector:{runDayIndex:1,shardIndex,hardLatestUtc:iso(base+800000)},cutoffs:[base+offset]});
  const ties=Array.from({length:6},(_,i)=>fixture(i+1)),seen=new Set<number>();
  for(const clock of [iso(base),iso(base+600000)]){
   const got=chooseP6BoundedNativePreSelectors(ties,clock);
   expect(got).toHaveLength(4);expect(new Set(got.map(x=>x.shardIndex)).size).toBe(4);
   got.forEach(x=>seen.add(x.shardIndex));
   expect(chooseP6BoundedNativePreSelectors([fixture(7,640000),...ties],clock)[0].shardIndex).toBe(7);
  }
  expect(seen.size).toBe(6);
  expect(chooseP6BoundedNativePreSelectors([fixture(1,2000),fixture(2,660001)],iso(base))).toHaveLength(0);
 });
 it("rejects duplicate shards or native cutoff outside signed end",()=>{
  const x=item(1,100000,[55000]);
  expect(()=>chooseP6BoundedNativePreSelectors([x,x],now)).toThrow("INVALID_OR_DUPLICATE");
  expect(()=>chooseP6BoundedNativePreSelectors([item(1,50000,[55000])],now)).toThrow("INVALID_OR_DUPLICATE");
 });
});

// I203/T200: actual roster adapter with mocked restricted DB reader seams.
it("current append-safe roster refresh reads the authenticated review only once, retaining live hydration checks",async()=>{
 const f=fixture(),client={query:async()=>{throw Error("mocked reader seam");}};
 const pins={expectedRunDayIndex:1,expectedIndexRevision:1,expectedIndexSha256:f.selector.indexSha256};
 const wire={review:{validUntilUtc:"2035-11-25T07:00:00.000Z",retentionNotAfterUtc:"2035-11-25T07:00:00.000Z"}};
 const review=vi.spyOn(storedReview,"readP6StoredPrivateReviewOnce").mockResolvedValue({pins,wire,publicKeyPem:"fixture"} as any);
 const full=vi.spyOn(fullRegistry,"hydrateP6DayEpochFullRegistriesReadOnly").mockResolvedValue(f.index as any);
 const hydrate=vi.spyOn(packetHydrator,"hydrateP5PrivateLaterPreFromPg16ReadOnly").mockResolvedValue(f.hydrated as any);
 try{
  const args={client,trust:f.trust,selector:f.selector,policy:f.policy,refreshCurrentRevision:true};
  const out=await readP6PrivateLaterQueueRoster(args);
  expect(out.derivedCompatibilityRosterSha256).toBe(projectP6VerifiedLaterQueueRoster(f).derivedCompatibilityRosterSha256);
  expect(review).toHaveBeenCalledTimes(1);
  expect(review).toHaveBeenLastCalledWith(expect.objectContaining({selector:{kind:"CURRENT_DAY",runDayIndex:1}}));
  expect(full).toHaveBeenCalledTimes(1);
  expect(full).toHaveBeenLastCalledWith(expect.objectContaining({pins,wire,scope:{privateDayRegistryReadOnlyApproved:true,existingPaidDispatchApproved:false,requireCurrentRevisionForPlanning:true}}));
  expect(hydrate).toHaveBeenCalledTimes(1);
  // Old exact selector mode still fetches its exact wire.
  await readP6PrivateLaterQueueRoster({...args,refreshCurrentRevision:false});
  expect(review).toHaveBeenLastCalledWith(expect.objectContaining({selector:{kind:"EXACT_DAY",runDayIndex:1,indexRevision:1,indexSha256:f.selector.indexSha256}}));
  // Reject rollback and same-revision digest drift before further hydration.
  await expect(readP6PrivateLaterQueueRoster({...args,selector:{...f.selector,indexRevision:2}})).rejects.toThrow("ROLLBACK_OR_IDENTITY_DRIFT");
  await expect(readP6PrivateLaterQueueRoster({...args,selector:{...f.selector,indexSha256:sha("f")}})).rejects.toThrow("ROLLBACK_OR_IDENTITY_DRIFT");
  expect(full).toHaveBeenCalledTimes(2);expect(hydrate).toHaveBeenCalledTimes(2);
  full.mockRejectedValueOnce(Error("STALE_OR_MISSING_DAY_REVISION_FOR_PLANNING"));
  await expect(readP6PrivateLaterQueueRoster(args)).rejects.toThrow("STALE_OR_MISSING_DAY_REVISION_FOR_PLANNING");
  expect(hydrate).toHaveBeenCalledTimes(2);
 }finally{review.mockRestore();full.mockRestore();hydrate.mockRestore();}
});

it("UV021 W064/W076: one full day semantic audit per internally hydrated shard, standalone projection still checks independently",async()=>{
 const f=fixture(),client={query:async()=>{throw Error("mocked reader seam");}};
 const pins={expectedRunDayIndex:1,expectedIndexRevision:1,expectedIndexSha256:f.selector.indexSha256};
 const wire={review:{validUntilUtc:"2035-11-25T07:00:00.000Z",retentionNotAfterUtc:"2035-11-25T07:00:00.000Z"}};
 const review=vi.spyOn(storedReview,"readP6StoredPrivateReviewOnce").mockResolvedValue({pins,wire,publicKeyPem:"fixture"} as any);
 const full=vi.spyOn(fullRegistry,"hydrateP6DayEpochFullRegistriesReadOnly").mockResolvedValue(f.index as any);
 const hydrate=vi.spyOn(packetHydrator,"hydrateP5PrivateLaterPreFromPg16ReadOnly").mockResolvedValue(f.hydrated as any);
 const audit=vi.spyOn(semantics,"inspectP6DayEpochExistingShardSemanticsNoGo");
 try{
  const args={client,trust:f.trust,selector:f.selector,policy:f.policy,refreshCurrentRevision:true};
  const result=await readP6PrivateLaterQueueRoster(args);
  expect(audit).toHaveBeenCalledTimes(1);
  expect(hydrate).toHaveBeenCalledTimes(1);
  expect(audit.mock.invocationCallOrder[0]).toBeLessThan(hydrate.mock.invocationCallOrder[0]);
  expect(projectP6VerifiedLaterQueueRoster(f).derivedCompatibilityRosterSha256).toBe(result.derivedCompatibilityRosterSha256);
  expect(audit).toHaveBeenCalledTimes(2);
  // Reuse must not suppress exact packet bytes, source or fresh clock checks.
  const corrupt={...f.hydrated,verified:{...f.hydrated.verified,entries:f.hydrated.verified.entries.map((e:any)=>({...e,bytes:Buffer.from("corrupt")}))}};
  hydrate.mockResolvedValueOnce(corrupt as any);
  await expect(readP6PrivateLaterQueueRoster(args)).rejects.toThrow("PACKET_BYTES_OUTSIDE_SIGNED_REGISTRY");
  hydrate.mockResolvedValueOnce({...f.hydrated,observedDbClockUtc:"2035-11-25T06:00:00.000Z"} as any);
  await expect(readP6PrivateLaterQueueRoster(args)).rejects.toThrow("SHARD_CLOCK_EXPIRED_OR_DRIFTED");
  hydrate.mockResolvedValueOnce({...f.hydrated,verified:{...f.hydrated.verified,sourceDayRegistrySha256:sha("f")}} as any);
  await expect(readP6PrivateLaterQueueRoster(args)).rejects.toThrow("WRONG_VERIFIED_PRIVATE_LATER_REGISTRY");
  expect(audit).toHaveBeenCalledTimes(5);
  expect(hydrate).toHaveBeenCalledTimes(4);
 }finally{audit.mockRestore();review.mockRestore();full.mockRestore();hydrate.mockRestore();}
});

it("S037 refuses to continue to another day when missing-day cleanup is unacknowledged",async()=>{
 const f=fixture(),login="phase6_private_reader_login_ci_roster";
 const calls:string[]=[];
 const client={query:async(sql:string)=>{
  calls.push(sql);
  if(sql==="ROLLBACK")throw Error("synthetic lost rollback ACK");
  if(sql.startsWith("BEGIN")||sql.startsWith("SET LOCAL"))return {rowCount:0,rows:[]};
  if(sql.startsWith("SELECT current_database() AS db"))return {rowCount:1,rows:[{
   db:"neondb",version:160016,ro:"on",replica:false,actor:"phase6_private_frozen_reader_v39",login,
   db_now:new Date("2035-11-25T05:58:00.000Z"),index_select:true,index_insert:false,index_update:false,index_delete:false,
   packet_select:true,packet_insert:false,packet_update:false,packet_delete:false,login_enabled:true,login_superuser:false,
   login_createrole:false,login_bypassrls:false,group_login:false,group_superuser:false,group_bypassrls:false
  }]};
  if(sql.includes("FROM phase6_private.signed_run_day_index_revision_v39"))return {rowCount:0,rows:[]};
  throw Error("unexpected synthetic query");
 }};
 const args={client,trust:{...f.trust,expectedReaderSessionLogin:login},policy:f.policy,runDayIndices:[1,2]};
 await expect(readP6CurrentLaterQueueRosters(args)).rejects.toThrow("HOLD_P6_STORED_REVIEW_ROLLBACK_UNACKNOWLEDGED");
 expect(calls.filter(x=>x.startsWith("BEGIN"))).toHaveLength(1);
 expect(calls.filter(x=>x==="ROLLBACK")).toHaveLength(1);
 const n=calls.length;
 await expect(readP6CurrentLaterQueueRosters(args)).rejects.toThrow("READ_SESSION_UNUSABLE_AFTER_ROLLBACK");
 expect(calls).toHaveLength(n);
});

describe("F033/S024 current planning reuses exact authenticated day registry bytes",()=>{
 function seams(){
  const f=fixture(),client={query:async()=>{throw Error("unexpected synthetic direct query");}};
  const pins={expectedRunDayIndex:1,expectedIndexRevision:1,expectedIndexSha256:f.selector.indexSha256,
   expectedExternalReviewEvidenceSha256:sha("e")};
  const wire={review:{validUntilUtc:"2035-11-25T07:00:00.000Z",retentionNotAfterUtc:"2035-11-25T07:00:00.000Z"}};
  const receipt={pins,wire,publicKeyPem:"fixture",privateObservedDbClockUtc:f.index.redactedSummary.observedDbClockUtc};
  const review=vi.spyOn(storedReview,"readP6StoredPrivateReviewOnce").mockResolvedValue(receipt as any);
  const full=vi.spyOn(fullRegistry,"hydrateP6DayEpochFullRegistriesReadOnly").mockResolvedValue(f.index as any);
  const hydrate=vi.spyOn(packetHydrator,"hydrateP5PrivateLaterPreFromPg16ReadOnly").mockResolvedValue(f.hydrated as any);
  const args={client,trust:f.trust,policy:f.policy,runDayIndices:[1],selectionPurpose:"PRE_EXECUTION"};
  return {f,receipt,review,full,hydrate,args,restore:()=>{review.mockRestore();full.mockRestore();hydrate.mockRestore();}};
 }
 it("reads and semantically audits the full signed day once, rechecks the live head and independently hydrates the exact shard",async()=>{
  const x=seams(),audit=vi.spyOn(semantics,"inspectP6DayEpochExistingShardSemanticsNoGo");
  try{
   const out=await readP6CurrentLaterQueueRosters(x.args);
   expect(audit).toHaveBeenCalledTimes(1);
   expect(out.hydratedShardCount).toBe(1);
   expect(out.privateRosters[0].derivedCompatibilityRosterSha256).toBe(projectP6VerifiedLaterQueueRoster(x.f).derivedCompatibilityRosterSha256);
   expect(out.databaseWrites).toBe(0);expect(out.queueClaims).toBe(0);
   expect(x.full).toHaveBeenCalledTimes(1);
   expect(x.hydrate).toHaveBeenCalledTimes(1);
   expect(x.review).toHaveBeenCalledTimes(2);
   expect(x.review.mock.calls.every(([arg])=>arg.selector.kind==="CURRENT_DAY")).toBe(true);
   expect(x.review.mock.invocationCallOrder[1]).toBeLessThan(x.hydrate.mock.invocationCallOrder[0]);
  }finally{audit.mockRestore();x.restore();}
 });
 it("refuses a changed or expired head before shard hydration, and never emits the stale roster",async()=>{
  const x=seams();
  try{
   x.review.mockResolvedValueOnce(x.receipt as any).mockResolvedValueOnce({...x.receipt,pins:{...x.receipt.pins,expectedIndexRevision:2}} as any);
   await expect(readP6CurrentLaterQueueRosters(x.args)).rejects.toThrow("CURRENT_PLANNING_DAY_CHANGED_BEFORE_SHARD_HYDRATION");
   x.review.mockResolvedValueOnce(x.receipt as any).mockRejectedValueOnce(Error("HOLD_P6_STORED_REVIEW_CURRENT_DAY_NOT_PUBLISHED_OR_RETAINED"));
   await expect(readP6CurrentLaterQueueRosters(x.args)).rejects.toThrow("CURRENT_DAY_NOT_PUBLISHED_OR_RETAINED");
   x.review.mockResolvedValueOnce(x.receipt as any).mockResolvedValueOnce({...x.receipt,wire:{...x.receipt.wire,review:{...x.receipt.wire.review,validUntilUtc:"2035-11-25T06:59:00.000Z"}}} as any);
   await expect(readP6CurrentLaterQueueRosters(x.args)).rejects.toThrow("CURRENT_PLANNING_DAY_CHANGED_BEFORE_SHARD_HYDRATION");
   expect(x.full).toHaveBeenCalledTimes(3);
   expect(x.hydrate).not.toHaveBeenCalled();
  }finally{x.restore();}
 });
 function appended(x:ReturnType<typeof seams>){
  const old=x.f.index,prev=old.privateParsedIndex,entry=prev.entries[1];
  const later=JSON.parse(old.getFrozen(entry.filePath).toString("utf8"));
  const addedPath="data-collection/phase5/frozen/later_ci_roster_appended.json";
  const addedRegistry=Buffer.from(JSON.stringify({...later,shardIndex:2,entries:[
   {...later.entries[0],filePath:"data-collection/phase5/frozen/ci_v39_cd_existing_t6_peer.json",
    expectedFlightInstanceId:"leg:ci:cd:t6:002",expectedPacketSha256:sha("7")}]}));
  const next={...prev,revision:2,previousIndexSha256:old.redactedSummary.indexSha256,
   entries:[...prev.entries,{...entry,shardIndex:2,filePath:addedPath,fileSha256:hash(addedRegistry)}]};
  const raw=Buffer.from(JSON.stringify(next)),digest=hash(raw);
  const index={...old,privateParsedIndex:next,privateCurrentIndexBytes:raw,privatePreviousIndexBytes:old.privateCurrentIndexBytes,
   redactedSummary:{...old.redactedSummary,indexRevision:2,indexSha256:digest},
   getFrozen:(p:string)=>p===addedPath?addedRegistry:old.getFrozen(p)};
  const receipt={...x.receipt,pins:{...x.receipt.pins,expectedIndexRevision:2,expectedIndexSha256:digest}};
  return {index,receipt,digest};
 }
 it.each(["PRE_EXECUTION","ENROLLMENT"])("F026: %s keeps an unchanged selected shard under a freshly authenticated appended head",async selectionPurpose=>{
  const x=seams(),a=appended(x);
  try{
   x.review.mockResolvedValueOnce(x.receipt as any).mockResolvedValueOnce(a.receipt as any);
   x.full.mockResolvedValueOnce(x.f.index as any).mockResolvedValueOnce(a.index as any);
   const out=await readP6CurrentLaterQueueRosters({...x.args,selectionPurpose});
   expect(out.hydratedShardCount).toBe(1);
   expect(out.privateRosters[0]).toMatchObject({revision:2,signedIndexSha256:a.digest,shard:1,
    signedLaterRegistrySha256:x.f.selector.laterRegistrySha256,
    derivedCompatibilityRosterSha256:projectP6VerifiedLaterQueueRoster(x.f).derivedCompatibilityRosterSha256});
   expect(x.review).toHaveBeenCalledTimes(2);expect(x.full).toHaveBeenCalledTimes(2);expect(x.hydrate).toHaveBeenCalledTimes(1);
   expect(out.databaseWrites).toBe(0);expect(out.queueClaims).toBe(0);
  }finally{x.restore();}
 });
 it("F026: a newer head must retain the complete previous signed prefix and nonregressing clock",async()=>{
  const x=seams(),a=appended(x);
  try{
   const changed={...a.index.privateParsedIndex,entries:a.index.privateParsedIndex.entries.map((e,i)=>
    i===1?{...e,reviewEvidenceSha256:sha("8")}:e)};
   const changedRaw=Buffer.from(JSON.stringify(changed)),changedSha=hash(changedRaw);
   const changedIndex={...a.index,privateParsedIndex:changed,privateCurrentIndexBytes:changedRaw,
    redactedSummary:{...a.index.redactedSummary,indexSha256:changedSha}};
   x.review.mockResolvedValueOnce(x.receipt as any).mockResolvedValueOnce({...a.receipt,pins:{...a.receipt.pins,expectedIndexSha256:changedSha}} as any);
   x.full.mockResolvedValueOnce(x.f.index as any).mockResolvedValueOnce(changedIndex as any);
   await expect(readP6CurrentLaterQueueRosters(x.args)).rejects.toThrow("CURRENT_PLANNING_DAY_CHANGED_BEFORE_SHARD_HYDRATION");
   x.review.mockResolvedValueOnce(x.receipt as any).mockResolvedValueOnce(a.receipt as any);
   x.full.mockResolvedValueOnce(x.f.index as any).mockResolvedValueOnce({...a.index,
    redactedSummary:{...a.index.redactedSummary,observedDbClockUtc:"2035-11-25T05:57:59.999Z"}} as any);
   await expect(readP6CurrentLaterQueueRosters(x.args)).rejects.toThrow("CURRENT_PLANNING_DAY_CHANGED_BEFORE_SHARD_HYDRATION");
   expect(x.hydrate).not.toHaveBeenCalled();
  }finally{x.restore();}
 });
 it("falls back to a full fresh current-day read on a slow planning batch, not a new stale-cache hold",async()=>{
  const x=seams();
  // Make only the first real planning hydration consume cache age.
  // The fallback invokes the same original full reader again.
  const mono=vi.spyOn(performance,"now").mockReturnValue(0);
  x.full.mockImplementationOnce(async()=>{mono.mockReturnValue(30000);return x.f.index as any;});
  try{
   const out=await readP6CurrentLaterQueueRosters(x.args);
   expect(out.hydratedShardCount).toBe(1);
   expect(x.full).toHaveBeenCalledTimes(2);
   expect(x.review).toHaveBeenCalledTimes(2);
   expect(x.hydrate).toHaveBeenCalledTimes(1);
  }finally{mono.mockRestore();x.restore();}
 });
 it.each(["PRE_EXECUTION","ENROLLMENT"])("F026/F033 W064/H064 W065/H065 W076/H076: %s avoids hydrating a fully elapsed exact shard at fresh signed-head clock",async selectionPurpose=>{
  const x=seams();
  try{
   const boundary="2035-11-25T05:59:58.000Z";
   x.review.mockResolvedValueOnce(x.receipt as any).mockResolvedValueOnce({...x.receipt,privateObservedDbClockUtc:boundary} as any);
   const out=await readP6CurrentLaterQueueRosters({...x.args,selectionPurpose});
   expect(out).toMatchObject({hydratedShardCount:0,elapsedBeforeHydration:1,deferredDueShardCount:0,databaseWrites:0,queueClaims:0});
   expect(out.privateRosters).toHaveLength(0);
   expect(x.hydrate).not.toHaveBeenCalled();
   expect(x.full).toHaveBeenCalledTimes(1);
  }finally{x.restore();}
 });
 it.each([["ENROLLMENT",false],["PRE_EXECUTION",false],["ENROLLMENT",true],["PRE_EXECUTION",true]] as const)("F026 W064/H064: elapsed first shard does not abort a live peer (%s, during hydration=%s)",async (selectionPurpose,during)=>{
  const x=seams();
  try{
   const old=x.f.index,prior=old.privateParsedIndex,source=prior.entries[0],later=prior.entries[1];
   const originalRegistry=JSON.parse(old.getFrozen(later.filePath).toString("utf8"));
   const sourceRaw=old.getFrozen(source.filePath);
   const sourceRegistry=JSON.parse(sourceRaw.toString("utf8"));
   const peerPacket=JSON.parse(x.f.bytes.toString("utf8"));
   const peerFlight="leg:ci:cd:t6:002",peerT="2035-11-25T12:02:00.000Z";
   peerPacket.prePermit.flightInstanceId=peerFlight;
   peerPacket.prePermit.selectedTNativeUtc=peerT;
   const peerBytes=Buffer.from(JSON.stringify(peerPacket)),peerPath="data-collection/phase5/frozen/ci_v39_cd_existing_t6_peer.json";
   const peerRegistryPath="data-collection/phase5/frozen/later_ci_roster_peer.json";
   const peerRegistry={...originalRegistry,shardIndex:2,entries:[{...originalRegistry.entries[0],filePath:peerPath,expectedFlightInstanceId:peerFlight,expectedSelectedTNativeUtc:peerT,expectedPacketSha256:hash(peerBytes)}]};
   const peerRaw=Buffer.from(JSON.stringify(peerRegistry));
   const peerEntry={...later,shardIndex:2,filePath:peerRegistryPath,fileSha256:hash(peerRaw),hardLatestUtc:"2035-11-25T06:02:00.000Z"};
   const signed={...prior,entries:[...prior.entries,peerEntry]};
   const raw=Buffer.from(JSON.stringify(signed));
   const index={...old,privateParsedIndex:signed,privateCurrentIndexBytes:raw,redactedSummary:{...old.redactedSummary,indexSha256:hash(raw)},
    getFrozen:(path:string)=>path===peerRegistryPath?peerRaw:old.getFrozen(path)};
   const receipt={...x.receipt,pins:{...x.receipt.pins,expectedIndexSha256:hash(raw)}};
   const boundary="2035-11-25T05:59:58.000Z";
   const verified=verifyP5SignedLaterPreDayRegistry(peerRaw,peerRegistry,sourceRaw,sourceRegistry,{
    registryFilePath:peerRegistryPath,expectedRegistrySha256:hash(peerRaw),expectedSourceDayRegistrySha256:hash(sourceRaw),
    expectedManifestSha256:manifest,expectedApprovedMainSha:code,expectedRunDayIndex:1,expectedReleaseSha256:release,expectedRightsSha256:rights},()=>peerBytes);
   x.review.mockResolvedValueOnce(receipt as any);
   if(during){
    x.review.mockResolvedValueOnce(receipt as any);
    x.hydrate.mockResolvedValueOnce({...x.f.hydrated,observedDbClockUtc:boundary} as any);
   }
   x.review.mockResolvedValue({...receipt,privateObservedDbClockUtc:boundary} as any);
   x.full.mockResolvedValue(index as any);
   x.hydrate.mockResolvedValue({...x.f.hydrated,verified,observedDbClockUtc:boundary} as any);
   const out=await readP6CurrentLaterQueueRosters({...x.args,selectionPurpose});
   expect(out).toMatchObject({hydratedShardCount:1,elapsedBeforeHydration:during?0:1,elapsedDuringHydration:during?1:0,deferredDueShardCount:0});
   expect(out.privateRosters[0].shard).toBe(2);
   expect(x.hydrate).toHaveBeenCalledTimes(during?2:1);
   expect(x.hydrate.mock.calls.at(-1)![1].registryFilePath).toBe(peerRegistryPath);
  }finally{x.restore();}
 });
 it("fully authenticated local expiry at the shard end is accounted for, not routed",async()=>{
  const x=seams();
  try{
   x.hydrate.mockResolvedValueOnce({...x.f.hydrated,observedDbClockUtc:"2035-11-25T06:00:00.000Z"} as any);
   const out=await readP6CurrentLaterQueueRosters(x.args);
   expect(out).toMatchObject({hydratedShardCount:0,elapsedBeforeHydration:0,elapsedDuringHydration:1,deferredDueShardCount:0});
   expect(out.privateRosters).toHaveLength(0);
   // A corrupt packet or unknown rollback cannot use the same local
   // expiry disposition, even at the exact elapsed boundary.
   const corrupt={...x.f.hydrated,verified:{...x.f.hydrated.verified,entries:[{...x.f.hydrated.verified.entries[0],bytes:Buffer.from("bad")}]},observedDbClockUtc:"2035-11-25T06:00:00.000Z"};
   x.hydrate.mockResolvedValueOnce(corrupt as any);
   await expect(readP6CurrentLaterQueueRosters(x.args)).rejects.toThrow("PACKET_BYTES_OUTSIDE_SIGNED_REGISTRY");
   x.hydrate.mockRejectedValueOnce(Error("READONLY_ROLLBACK_UNACKNOWLEDGED"));
   await expect(readP6CurrentLaterQueueRosters(x.args)).rejects.toThrow("READONLY_ROLLBACK_UNACKNOWLEDGED");
  }finally{x.restore();}
 });
 it.each(["missing","regressed","expired-review","changed-wire"])("F026: expired-shard optimization cannot conceal %s fresh review evidence",async mode=>{
  const x=seams();
  try{
   const next={...x.receipt,privateObservedDbClockUtc:mode==="missing"?undefined:mode==="regressed"?"2035-11-25T05:57:59.999Z":
     mode==="expired-review"?"2035-11-25T07:00:00.000Z":"2035-11-25T05:59:58.000Z",
     ...(mode==="changed-wire"?{wire:{...x.receipt.wire,review:{...x.receipt.wire.review,validUntilUtc:"2035-11-25T06:59:00.000Z"}}}:{})};
   x.review.mockResolvedValueOnce(x.receipt as any).mockResolvedValueOnce(next as any);
   await expect(readP6CurrentLaterQueueRosters(x.args)).rejects.toThrow(/INVALID_CLOCK|CURRENT_PLANNING_DAY_CHANGED_BEFORE_SHARD_HYDRATION/);
   expect(x.hydrate).not.toHaveBeenCalled();
  }finally{x.restore();}
 });
 it("does not reuse a previous hydration when the independently checked packet clock or bytes fail",async()=>{
  const x=seams();
  try{
   x.hydrate.mockResolvedValueOnce({...x.f.hydrated,observedDbClockUtc:"2035-11-25T06:00:00.001Z"} as any);
   await expect(readP6CurrentLaterQueueRosters(x.args)).rejects.toThrow("SHARD_CLOCK_EXPIRED_OR_DRIFTED");
   expect(x.review).toHaveBeenCalledTimes(2);
   x.f.hydrated.verified.entries[0].bytes=Buffer.from("changed");
   await expect(readP6CurrentLaterQueueRosters(x.args)).rejects.toThrow("PACKET_BYTES_OUTSIDE_SIGNED_REGISTRY");
   expect(x.review).toHaveBeenCalledTimes(4);
  }finally{x.restore();}
 });
});
