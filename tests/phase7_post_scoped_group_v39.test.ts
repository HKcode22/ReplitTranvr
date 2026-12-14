import {describe,it,expect,vi} from "vitest";
import {readPhase7PostScopedGroup,readPhase7PostScopedGroupIfLive,P7_POST_SCOPED_GROUP_SQL,finalizeReviewedPhase7PostGroup,preflightPhase7PostScopedReader,preflightPhase7ConditionalT6ScopedReader,readPhase7ConditionalT6ScopedGroupPage,P7_POST_CONDITIONAL_T6_GROUP_SQL} from "../server/lib/disruption/phase7PostScopedGroup_v39";
import {createHash,randomUUID} from "node:crypto";
import * as scopedModule from "../server/lib/disruption/phase7PostScopedGroup_v39";
import * as reviewModule from "../server/lib/disruption/phase7SignedPostReview_v39";
import * as recoveryModule from "../server/lib/disruption/phase7CommittedPostRecovery_v39";
import * as durableModule from "../server/lib/disruption/phase7DurableDerivedBundleCandidate_v39";
import {createPhase7SignedPostConsumer} from "../server/lib/disruption/phase7SignedPostConsumer_v39";
import {consumeCommittedPhase7Post,settleCommittedPhase7PostByTier} from "../server/lib/disruption/phase7PostPreservationBridge_v39";
import {buildPhase7DerivedReleasePacket} from "../server/lib/disruption/phase7DerivedReleaseWriter_v39";
import {serializePhase7DerivedReleasePacket} from "../server/lib/disruption/phase6DerivedTrainingReleasePacket_v39";
import {hashPhase7DurableCandidate} from "../server/lib/disruption/phase7DurableDerivedBundleCandidate_v39";
import type {Phase7DerivedReleaseContract} from "../server/lib/disruption/phase6DerivedTrainingReleaseContract_v39";
const h=(s:string)=>createHash("sha256").update(s).digest("hex");
const shared={version:"v01",featureDictionarySha256:h("dictionary"),termsReviewSha256:h("terms"),derivedWorkReviewSha256:h("derived")};
const contract:Phase7DerivedReleaseContract={schema:"v39.phase6.phase7-derived-release-contract.v2",...shared,sourceToReleaseMappingExpiryHours:24,researchExpiryUtc:"2027-12-31T00:00:00.000Z",cohortBucketCount:31,features:[{name:"context_bin",bucketCount:3,fieldClass:"approved_derived",transformEvidenceSha256:h("feature"),nonReconstructable:true}],labels:[{name:"delay_bin",bucketCount:4,fieldClass:"approved_derived",transformEvidenceSha256:h("label"),nonReconstructable:true}],allowedHorizons:["T-24h","T-6h","T-90m"]};
const profile={} as any,role="p7_scoped_group_reader";
const anchor={manifestSha256:h("manifest"),rightsSha256:h("rights"),queryDigestSha256:h("query"),frameSha256:h("frame"),snapshotId:"1",runDayIndex:1,airportIcao:"WSSS",horizon:"T-6h",ambiguousIdentity:false,sourceExpiresAtUtc:"2027-02-02T20:00:00.000Z"} as const;
function fake(extra:Record<string,unknown>={},payloadChange=false){
 const packet=buildPhase7DerivedReleasePacket(contract,[{horizon:"T-6h",cohortBucket:0,split:"train",featureBuckets:{context_bin:1},labelBuckets:{delay_bin:null},missingness:{context_bin:false,delay_bin:true},qualityFlags:0,censoring:"not_due"}]);
 const bytes=Buffer.from(serializePhase7DerivedReleasePacket(contract,packet)),row={group_id:randomUUID(),contract_sha256:hashPhase7DurableCandidate(contract),profile_sha256:hashPhase7DurableCandidate(profile),packet_sha256:h(bytes.toString()),packet_bytes:payloadChange?Buffer.from("tampered"):bytes};
 const actor={actor:role,login:role,db:"neondb",ro:"on",version:160000,replica:false,at:new Date("2027-02-02T12:00:00Z"),rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolreplication:false,member:false,can_use:true,can_scope:true,can_create:false,can_direct:false,...extra};
 const query=vi.fn(async(sql:string,..._args:any[])=>sql.startsWith("SELECT current_user")?{rows:[actor]}:sql===P7_POST_SCOPED_GROUP_SQL?{rowCount:1,rows:[row]}:sql.startsWith("SELECT clock_timestamp")?{rows:[{at:actor.at}]}:{rows:[]});
 const release=vi.fn(),pool={connect:vi.fn().mockResolvedValue({query,release})};
 return {query,release,pool,row,actor};
}
describe("private POST group scoped SQL adapter",()=>{
 it("reads only with restricted read-only actor and exact scope",async()=>{
  const f=fake(),a=anchor as any;const v=await readPhase7PostScopedGroup(f.pool,role,contract,profile,a);
  expect(v.fragments).toHaveLength(1);
  expect(f.query).toHaveBeenCalledWith(P7_POST_SCOPED_GROUP_SQL,[a.manifestSha256,"1",a.rightsSha256,a.queryDigestSha256,1,"WSSS",a.frameSha256]);
  expect(f.release).toHaveBeenCalledOnce();
 });
 it("rejects broad privileges, expiry, ambiguous source and tampering",async()=>{
  for(const f of [fake({can_direct:true}),fake({at:new Date("2027-02-03")}),fake({},true)]){
   await expect(readPhase7PostScopedGroup(f.pool,role,contract,profile,anchor as any)).rejects.toThrow("HOLD_P7_SCOPED_POST_GROUP");
   expect(f.release).toHaveBeenCalledOnce();
  }
  const f=fake();await expect(readPhase7PostScopedGroup(f.pool,role,contract,profile,{...anchor,ambiguousIdentity:true} as any)).rejects.toThrow("BAD_ANCHOR");
  expect(f.pool.connect).not.toHaveBeenCalled();
 });
 it("refuses independent outcome bound to another flight before any write",async()=>{
  const f=fake(),a={...anchor,flightInstanceId:"leg:test-one",selectedNativeTUtc:"2027-02-02T10:00:00Z"} as any;
  const v=await readPhase7PostScopedGroup(f.pool,role,contract,profile,a);
  const review=vi.fn();
  await expect(finalizeReviewedPhase7PostGroup({anchor:a,fragments:v.fragments,scope:{evidence:{"T-6h":{flightInstanceId:"leg:test-two"}}} as any,contract,profile,writer:f.pool as any,reader:f.pool as any,writerRole:"p7_writer",readerRole:role,releasedAtUtc:v.observedAtUtc,independentlyApproveExactBundle:review})).rejects.toThrow("REVIEW_NOT_BOUND_TO_LIVE_ANCHOR");
  expect(review).not.toHaveBeenCalled();
 });
});

it("preflight uses the same restricted actor and does not read private rows or write",async()=>{
 const f=fake();await preflightPhase7PostScopedReader(f.pool,role,contract);
 expect(f.query).not.toHaveBeenCalledWith(P7_POST_SCOPED_GROUP_SQL,expect.anything());
 expect(f.query.mock.calls.some(([sql])=>/INSERT|UPDATE|DELETE/.test(sql)&&!sql.startsWith("SELECT current_user"))).toBe(false);
 const denied=fake({can_scope:false});await expect(preflightPhase7PostScopedReader(denied.pool,role,contract)).rejects.toThrow("READER_SCOPE_OR_CLOCK");expect(denied.release).toHaveBeenCalledOnce();
});

it("conditional preflight checks the V0122 watermark signature, not the historical or native grant, without reading a group",async()=>{
 const f=fake();
 await expect(preflightPhase7ConditionalT6ScopedReader(f.pool,role,contract)).resolves.toBe("2027-02-02T12:00:00.000Z");
 const args=f.query.mock.calls.find(([sql])=>sql.startsWith("SELECT current_user"))?.[1];
 expect(args?.[0]).toBe("phase7_private.read_bound_conditional_t6_group_v39(text,bigint,text,text,integer,text,text,text,text)");
 expect(args?.[1]).toEqual(expect.arrayContaining(["clean.phase5_cd_pre_task_v39","clean.phase5_fids_allowed_query_v39"]));
 expect(f.query).not.toHaveBeenCalledWith(P7_POST_SCOPED_GROUP_SQL,expect.anything());
 const denied=fake({can_scope:false});
 await expect(preflightPhase7ConditionalT6ScopedReader(denied.pool,role,contract)).rejects.toThrow("READER_SCOPE_OR_CLOCK");
 expect(denied.release).toHaveBeenCalledOnce();
});

function conditionalPageFixture(errorCode="P0002",failSavepointRollback=false){
 const f=fake(),ids=[1,2,3].map(n=>({anchor:{...anchor,snapshotId:String(n),flightInstanceId:"leg:g5a:"+h("flight"+n)} as any,expectedSignedPacketSha256:h("packet"+n)}));
 let aborted=false;
 f.query.mockImplementation(async(sql:string,...args:any[])=>{
  if(sql.startsWith("SELECT current_user"))return {rows:[f.actor]};
  if(sql==="ROLLBACK TO SAVEPOINT scoped_conditional_peer"){
   if(failSavepointRollback)throw Error("missing rollback ACK");
   aborted=false;return {rows:[]};
  }
  if(sql==="ROLLBACK"){aborted=false;return {rows:[]};}
  if(aborted)throw Error("transaction still aborted");
  if(sql===P7_POST_CONDITIONAL_T6_GROUP_SQL){
   const id=Number(args[0][1]);
   if(id===2&&errorCode){aborted=true;throw Object.assign(Error("fixture group refused"),{code:errorCode});}
   return {rowCount:1,rows:[{...f.row,group_id:randomUUID(),verified_task_packet_sha256:ids[id-1].expectedSignedPacketSha256,verified_task_receipt_sha256:h("receipt"+id)}]};
  }
  if(sql.startsWith("SELECT clock_timestamp"))return {rows:[{at:f.actor.at}]};
  return {rows:[]};
 });
 return {...f,ids};
}
it("one restricted conditional page preserves peers around acknowledged STRICT no-row and never adds a paid path",async()=>{
 const f=conditionalPageFixture(),v=await readPhase7ConditionalT6ScopedGroupPage(f.pool,role,contract,profile,h("protocol"),f.ids);
 expect(v.results.map(x=>x?.conditionalTaskProof.packetSha256??null)).toEqual([f.ids[0].expectedSignedPacketSha256,null,f.ids[2].expectedSignedPacketSha256]);
 expect(f.pool.connect).toHaveBeenCalledTimes(1);
 expect(f.query.mock.calls.filter(([sql])=>sql.startsWith("SELECT current_user"))).toHaveLength(1);
 expect(f.query.mock.calls.filter(([sql])=>sql==="BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY")).toHaveLength(1);
 expect(f.query.mock.calls.filter(([sql])=>sql===P7_POST_CONDITIONAL_T6_GROUP_SQL)).toHaveLength(3);
 expect(f.query.mock.calls.filter(([sql])=>sql===P7_POST_CONDITIONAL_T6_GROUP_SQL).map(([,args])=>args.at(-1))).toEqual(["PLANNING_BEFORE_W","PLANNING_BEFORE_W","PLANNING_BEFORE_W"]);
 expect(f.query.mock.calls.filter(([sql])=>sql==="ROLLBACK TO SAVEPOINT scoped_conditional_peer")).toHaveLength(1);
 expect(f.query.mock.calls.at(-1)?.[0]).toBe("ROLLBACK");
 expect(f.release).toHaveBeenCalledOnce();
});
it("W068: a no-row recovery refreshes the clock before attempting the next source read",async()=>{
 const f=conditionalPageFixture(),implementation=f.query.getMockImplementation()!;
 f.ids[2].anchor={...f.ids[2].anchor,sourceExpiresAtUtc:"2027-02-02T12:00:02.000Z"};
 let checks=0;
 f.query.mockImplementation(async(sql:string,...args:any[])=>{
  if(sql.startsWith("SELECT clock_timestamp"))return {rows:[{at:new Date(f.actor.at.getTime()+1000*(++checks))}]};
  return implementation(sql,...args);
 });
 const v=await readPhase7ConditionalT6ScopedGroupPage(f.pool,role,contract,profile,h("protocol"),f.ids);
 expect(v.results.map(x=>x?.conditionalTaskProof.packetSha256??null)).toEqual([f.ids[0].expectedSignedPacketSha256,null,null]);
 expect(v.observedAtUtc).toBe("2027-02-02T12:00:03.000Z");
 expect(f.query.mock.calls.filter(([sql])=>sql===P7_POST_CONDITIONAL_T6_GROUP_SQL).map(([,args])=>args[1])).toEqual(["1","2"]);
 expect(f.query.mock.calls.at(-1)?.[0]).toBe("ROLLBACK");
});
it("W068: no-row recovery refuses regression, missing clock, shared expiry or exceeded page budget before another peer",async()=>{
 for(const recovered of [undefined,new Date("2027-02-02T11:59:59Z"),new Date("2027-02-02T12:02:00.001Z"),new Date(contract.researchExpiryUtc)]){
  const f=conditionalPageFixture(),implementation=f.query.getMockImplementation()!;
  let checks=0;
  f.query.mockImplementation(async(sql:string,...args:any[])=>{
   if(sql.startsWith("SELECT clock_timestamp"))return {rows:[{at:++checks===1?f.actor.at:recovered}]};
   return implementation(sql,...args);
  });
  await expect(readPhase7ConditionalT6ScopedGroupPage(f.pool,role,contract,profile,h("protocol"),f.ids)).rejects.toThrow("CONDITIONAL_PAGE_CLOCK");
  expect(f.query.mock.calls.filter(([sql])=>sql===P7_POST_CONDITIONAL_T6_GROUP_SQL)).toHaveLength(2);
  expect(f.query.mock.calls.at(-1)?.[0]).toBe("ROLLBACK");
 }
});
it("conditional page never disguises shared or uncertain cleanup errors as absent peers",async()=>{
 for(const f of [conditionalPageFixture("42501"),conditionalPageFixture("P0002",true)]){
  await expect(readPhase7ConditionalT6ScopedGroupPage(f.pool,role,contract,profile,h("protocol"),f.ids)).rejects.toThrow();
  expect(f.query.mock.calls.filter(([sql])=>sql===P7_POST_CONDITIONAL_T6_GROUP_SQL)).toHaveLength(2);
  expect(f.query.mock.calls.at(-1)?.[0]).toBe("ROLLBACK");
 }
 const empty=conditionalPageFixture();
 await expect(readPhase7ConditionalT6ScopedGroupPage(empty.pool,role,contract,profile,h("protocol"),[])).resolves.toMatchObject({results:[]});
 expect(empty.query.mock.calls.filter(([sql])=>sql.startsWith("SELECT current_user"))).toHaveLength(1);
 expect(empty.query.mock.calls.some(([sql])=>sql===P7_POST_CONDITIONAL_T6_GROUP_SQL)).toBe(false);
 const duplicate=conditionalPageFixture();
 await expect(readPhase7ConditionalT6ScopedGroupPage(duplicate.pool,role,contract,profile,h("protocol"),[duplicate.ids[0],duplicate.ids[0]])).rejects.toThrow("CONDITIONAL_PAGE_SCOPE");
 expect(duplicate.pool.connect).not.toHaveBeenCalled();
 const badDigest=conditionalPageFixture();
 badDigest.ids[0].expectedSignedPacketSha256="not-a-digest";
 await expect(readPhase7ConditionalT6ScopedGroupPage(badDigest.pool,role,contract,profile,h("protocol"),badDigest.ids)).rejects.toThrow("CONDITIONAL_T6_SCOPE");
 expect(badDigest.pool.connect).not.toHaveBeenCalled();
});
it("conditional page rejects a failed final rollback rather than returning successful peers",async()=>{
 const f=conditionalPageFixture(),implementation=f.query.getMockImplementation()!;
 f.query.mockImplementation(async(sql:string,...args:any[])=>{
  if(sql==="ROLLBACK")throw Error("lost final rollback");
  return implementation(sql,...args);
 });
 await expect(readPhase7ConditionalT6ScopedGroupPage(f.pool,role,contract,profile,h("protocol"),f.ids)).rejects.toThrow("ROLLBACK_UNACKNOWLEDGED");
 expect(f.release).toHaveBeenCalledWith(true);
});

it("an individually expired anchor is not read, and a later live peer still survives",async()=>{
 const f=conditionalPageFixture();
 f.ids[1].anchor={...f.ids[1].anchor,sourceExpiresAtUtc:"2027-02-02T11:59:59.000Z"};
 const v=await readPhase7ConditionalT6ScopedGroupPage(f.pool,role,contract,profile,h("protocol"),f.ids);
 expect(v.results.map(x=>x?.conditionalTaskProof.packetSha256??null)).toEqual([f.ids[0].expectedSignedPacketSha256,null,f.ids[2].expectedSignedPacketSha256]);
 expect(f.query.mock.calls.filter(([sql])=>sql===P7_POST_CONDITIONAL_T6_GROUP_SQL)).toHaveLength(2);
 expect(f.query.mock.calls.filter(([sql])=>sql==="ROLLBACK TO SAVEPOINT scoped_conditional_peer")).toHaveLength(0);
});

// S032/T198: a source can expire after its scoped SQL succeeds but before
// the post-read clock check. This must not erase independent live peers.
it("isolates a source expiring during its read, advances the clock, and retains live peers",async()=>{
 const f=conditionalPageFixture(""),implementation=f.query.getMockImplementation()!;
 f.ids[1].anchor={...f.ids[1].anchor,sourceExpiresAtUtc:"2027-02-02T12:00:02.000Z"};
 let checks=0;
 f.query.mockImplementation(async(sql:string,...args:any[])=>{
  if(sql.startsWith("SELECT clock_timestamp"))return {rows:[{at:new Date(f.actor.at.getTime()+1000*(++checks))}]};
  return implementation(sql,...args);
 });
 const v=await readPhase7ConditionalT6ScopedGroupPage(f.pool,role,contract,profile,h("protocol"),f.ids);
 expect(v.results.map(x=>x?.conditionalTaskProof.packetSha256??null)).toEqual([f.ids[0].expectedSignedPacketSha256,null,f.ids[2].expectedSignedPacketSha256]);
 expect(v.observedAtUtc).toBe("2027-02-02T12:00:04.000Z");
 expect(f.query.mock.calls.filter(([sql])=>sql===P7_POST_CONDITIONAL_T6_GROUP_SQL)).toHaveLength(3);
 expect(f.query.mock.calls.filter(([sql])=>sql==="ROLLBACK TO SAVEPOINT scoped_conditional_peer")).toHaveLength(0);
 expect(f.query.mock.calls.at(-1)?.[0]).toBe("ROLLBACK");
});
it("never isolates a shared research expiry or backwards clock as a missing peer",async()=>{
 for(const invalidAt of [new Date(contract.researchExpiryUtc),new Date("2027-02-02T11:59:59.000Z")]){
  const f=conditionalPageFixture(""),implementation=f.query.getMockImplementation()!;
  f.query.mockImplementation(async(sql:string,...args:any[])=>sql.startsWith("SELECT clock_timestamp")?{rows:[{at:invalidAt}]}:implementation(sql,...args));
  await expect(readPhase7ConditionalT6ScopedGroupPage(f.pool,role,contract,profile,h("protocol"),f.ids)).rejects.toThrow("EXPIRED_DURING_READ");
  expect(f.query.mock.calls.filter(([sql])=>sql===P7_POST_CONDITIONAL_T6_GROUP_SQL)).toHaveLength(1);
  expect(f.query.mock.calls.at(-1)?.[0]).toBe("ROLLBACK");
 }
});

describe("F042 Phase7 native POST — independently elapsed groups cannot erase live peers",()=>{
 it("recognizes only a positively authenticated local expiry and acknowledged cleanup",async()=>{
  const local=fake({at:new Date(anchor.sourceExpiresAtUtc)});
  await expect(readPhase7PostScopedGroupIfLive(local.pool,role,contract,profile,anchor as any)).resolves.toBeNull();
  expect(local.query.mock.calls.some(([sql])=>sql===P7_POST_SCOPED_GROUP_SQL)).toBe(false);
  expect(local.query.mock.calls.at(-1)?.[0]).toBe("ROLLBACK");
  const during=fake(),impl=during.query.getMockImplementation()!;
  during.query.mockImplementation(async(sql:string,...args:any[])=>sql.startsWith("SELECT clock_timestamp")?{rows:[{at:new Date(anchor.sourceExpiresAtUtc)}]}:impl(sql,...args));
  await expect(readPhase7PostScopedGroupIfLive(during.pool,role,contract,profile,anchor as any)).resolves.toBeNull();
  const live=fake();
  await expect(readPhase7PostScopedGroupIfLive(live.pool,role,contract,profile,anchor as any)).resolves.toMatchObject({fragments:expect.any(Array)});
  for(const f of [fake({can_direct:true}),fake({at:new Date(contract.researchExpiryUtc)}),fake({},true)]){
   await expect(readPhase7PostScopedGroupIfLive(f.pool,role,contract,profile,anchor as any)).rejects.toThrow();
  }
  const lost=fake({at:new Date(anchor.sourceExpiresAtUtc)}),original=lost.query.getMockImplementation()!;
  lost.query.mockImplementation(async(sql:string,...args:any[])=>{if(sql==="ROLLBACK")throw Error("lost ACK");return original(sql,...args);});
  await expect(readPhase7PostScopedGroupIfLive(lost.pool,role,contract,profile,anchor as any)).rejects.toThrow("ROLLBACK_UNACKNOWLEDGED");
  expect(lost.release).toHaveBeenCalledWith(true);
 });
 it.each(["initial","before-review","after-review","shared","duplicate","changed","later-review-invalid","unknown-commit","clock-regression","all-live"] as const)("actual consumer: %s preserves only eligible independently verified groups",async mode=>{
  const a1={...anchor,sourceExpiresAtUtc:"2027-02-02T12:01:00.000Z",flightInstanceId:"leg:fixture-a",selectedNativeTUtc:"2027-02-02T18:00:00.000Z",snapshotId:"1"};
  const a2={...a1,sourceExpiresAtUtc:anchor.sourceExpiresAtUtc,flightInstanceId:"leg:fixture-b",snapshotId:"2"};
  const scope={packet:{requestSha256:h("request"),manifestSha256:anchor.manifestSha256,reviewedSourceRightsSha256:anchor.rightsSha256,runDayIndex:1,airportIcao:anchor.airportIcao,reviewedFrameSha256:anchor.frameSha256}} as any;
  const audit=Object.defineProperties({uniqueRetainedPreFlights:2},{privatePreservationAnchors:{value:[a1,a2]},privateAmbiguousPreservationFlightIds:{value:[]},privateDecisions:{value:[]}}) as any;
  const counts=new Map<string,number>(),groups=new Map([["1",randomUUID()],["2",randomUUID()]]),events:string[]=[];
  if(mode==="duplicate")groups.set("2",groups.get("1")!);
  let at="2027-02-02T12:00:00.000Z",clockReads=0;
  const env={P6_PHASE7_POST_PRESERVATION_POLICY_SHA256:h("policy"),P6_PHASE7_POST_CONTRACT_SHA256:hashPhase7DurableCandidate(contract),P6_PHASE7_POST_PROFILE_SHA256:hashPhase7DurableCandidate(profile),V39_P5_MANIFEST_SHA256:anchor.manifestSha256,V39_P5_RIGHTS_SHA256:anchor.rightsSha256};
  const transport={preflight:vi.fn().mockResolvedValue({providerCalls:0,writeAuthority:false,independentReviewerAvailable:true,recoveryReceiptCustodyAvailable:true}),readExactReview:vi.fn().mockResolvedValue({fixture:true}),readOrRecordExactRecoveryReceipt:vi.fn(),readExactRecoveryReceipt:vi.fn()};
  const deps={env,contract,profile,scopedReader:{},bundleWriter:{},bundleReader:{},scopedReaderRole:"phase7_scoped_reader_fixture",bundleWriterRole:"phase7_bundle_writer_fixture",bundleReaderRole:"phase7_bundle_reader_fixture",transport} as any;
  vi.spyOn(reviewModule,"readPhase7PostReviewerPublicKey").mockReturnValue({} as any);
  vi.spyOn(scopedModule,"preflightPhase7PostScopedReader").mockImplementation(async()=>{
   clockReads++;
   if(clockReads===2&&mode==="before-review")at="2027-02-02T12:01:00.000Z";
   if(clockReads===2&&mode==="clock-regression")return "2027-02-02T11:59:59.000Z";
   return at;
  });
  vi.spyOn(durableModule,"preflightPhase7DurableBundleActors").mockResolvedValue(undefined as any);
  vi.spyOn(recoveryModule,"requirePhase7RecoveryReceiptBeforeSettlement").mockResolvedValue(undefined as any);
  vi.spyOn(scopedModule,"readPhase7PostScopedGroupIfLive").mockImplementation(async(_r,_role,_c,_p,a)=>{
   const n=(counts.get(a.snapshotId)??0)+1;counts.set(a.snapshotId,n);
   if(a.snapshotId==="1"){
    if(mode==="shared")throw Error("SHARED_READER_FAILURE");
    if((mode==="initial"&&n===1)||(mode==="after-review"&&n===2))return null;
   }
   return {fragments:[{groupId:mode==="changed"&&a.snapshotId==="1"&&n===2?randomUUID():groups.get(a.snapshotId),packet:{rows:[{horizon:"T-6h"}]}}],observedAtUtc:at} as any;
  });
  transport.readExactReview.mockImplementation(async (i:any)=>{events.push("review:"+i.anchor.snapshotId);return {fixture:true}});
  vi.spyOn(reviewModule,"verifyPhase7SignedPostSettlement").mockImplementation(i=>{
   if(mode==="later-review-invalid"&&i.anchor.snapshotId==="2")throw Error("REVIEW_SIGNATURE_HOLD");
   return {scope:{evidence:{}},reviewSha256:h(i.anchor.snapshotId),bundle:{fixtureGroup:i.anchor.snapshotId},approval:{fixture:true}} as any;
  });
  const persist=vi.spyOn(durableModule,"persistOrReconcileReviewedPhase7Bundle").mockImplementation(async(_w,_r,_c,b)=>{
   events.push("write:"+(b as any).fixtureGroup);
   if(mode==="unknown-commit")throw Error("UNKNOWN_COMMIT");
   return {status:"DERIVED_BUNDLE_DURABLE_INDEPENDENT_READBACK"} as any;
  });
  try{
   const c=createPhase7SignedPostConsumer(deps);await c.preflight(scope.packet);
   if(mode==="shared"){await expect(consumeCommittedPhase7Post(c,scope,audit)).rejects.toThrow("SHARED_READER_FAILURE");expect(persist).not.toHaveBeenCalled();}
   else if(mode==="all-live"){
    await expect(consumeCommittedPhase7Post(c,scope,audit)).resolves.toMatchObject({verifiedGroupCount:2,accountedRetainedFlightCount:2});
    expect(persist).toHaveBeenCalledTimes(2);expect([...counts.values()]).toEqual([2,2]);
    expect(events).toEqual(["review:1","write:1","review:2","write:2"]);
   }else if(mode==="duplicate"||mode==="changed"||mode==="clock-regression"){
    await expect(consumeCommittedPhase7Post(c,scope,audit)).rejects.toThrow(mode==="duplicate"?"GROUP_REUSED_OR_MISSING_LIVE_PRE":mode==="changed"?"GROUP_CHANGED_DURING_REVIEW":"SETTLEMENT_CLOCK");
    expect(persist).not.toHaveBeenCalled();
    if(mode==="duplicate")expect(transport.readExactReview).not.toHaveBeenCalled();
   }else if(mode==="later-review-invalid"||mode==="unknown-commit"){
    await expect(consumeCommittedPhase7Post(c,scope,audit)).rejects.toThrow(mode==="later-review-invalid"?"REVIEW_SIGNATURE_HOLD":"UNKNOWN_COMMIT");
    expect(persist).toHaveBeenCalledTimes(1);
    expect(events).toEqual(mode==="later-review-invalid"?["review:1","write:1","review:2"]:["review:1","write:1"]);
   }
   else{
    // The strict bridge must still refuse complete acceptance. It may not
    // convert the held peer to an ambiguity or retry the original POST.
    if(mode==="initial"){
     const r=await settleCommittedPhase7PostByTier(c,scope,async()=>audit);
     expect(r.preservation).toBeNull();
     expect(r.partialPreservation).toMatchObject({verifiedGroupCount:1,heldGroupCount:1,accountedRetainedFlightCount:2,completeSettlementVerified:false});
    }else await expect(consumeCommittedPhase7Post(c,scope,audit)).rejects.toThrow("INCOMPLETE_DURABLE_READBACK_NO_REPLAY");
    expect(persist).toHaveBeenCalledTimes(1);expect(persist.mock.calls[0][3]).toEqual({fixtureGroup:"2"});
   }
  }finally{vi.restoreAllMocks();}
 });
});
