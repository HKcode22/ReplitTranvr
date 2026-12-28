import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {loadPacketBPolicy,buildCanonicalPreFragment,validateCanonicalPreFragment,buildWitnessedConditionalBundle,buildStandaloneConditionalBundle,validateCanonicalConditionalBundle,researchDigest,canonicalResearchBytes,persistCanonicalPreInTransaction,readClaimedCanonicalSnapshot,createProductionConditionalSettlementLane,settleCanonicalConditionalBundle,persistProtectedReviewedSettlement} from "../server/collection/packet.mjs";
import {FEATURE_NAMES,selectedPreFeatureDigest} from "../server/collection/pre.mjs";
import {h,native,iso,contract,profile,setup,cfg,policy,scope,evidence,stored} from "./packet-fixture.mjs";
test("canonical Packet B: actual historical format, exact signed delta, optional missingness, no copied source",()=>{
 const s=scope("T-6h"),v=buildCanonicalPreFragment(policy,s,[evidence(s,"provider_revised_departure_utc",iso(native-15*60000),"AERODATABOX_FIDS"),evidence(s,"reported_pre_departure_status","CanceledUncertain","AERODATABOX_FIDS"),evidence(s,"origin_icao","WSSS","AERODATABOX_FIDS")]);
 const row=v.packet.rows[0];assert.deepEqual(row.featureBuckets,{dep_delta:1,wind_band:null,state_band:3});assert.equal(row.labelBuckets.delay_band,null);assert.equal(row.missingness.wind_band,true);assert.equal(row.split,"train");assert.equal(v.observedDerivedFields,2);assert.equal(v.fullParityCandidate,false);assert.equal(v.durableCommitVerified,false);assert.equal(v.diagnostics.origin_icao,"LONG_TERM_RIGHTS_REQUIRED");
 assert.ok(!v.bytes.includes("WSSS")&&!v.bytes.includes("CanceledUncertain")&&!v.bytes.includes(iso(native-15*60000)));assert.equal(v.packetSha256,h(v.bytes));
 assert.deepEqual(validateCanonicalPreFragment(policy,stored(v,randomUUID())),row);
});
test("as-of future optional weather never becomes observed and never blocks valid PRE; exact chronological split",()=>{
 const s=scope("T-90m",26),v=buildCanonicalPreFragment(policy,s,[evidence(s,"origin_metar_wind_kt",20,"NOAA_METAR",Date.parse(s.issuedAtUtc)+1),evidence(s,"provider_revised_departure_utc",iso(native+15*60000),"AERODATABOX_FIDS")]);
 assert.deepEqual(v.packet.rows[0].featureBuckets,{dep_delta:3,wind_band:null,state_band:null});assert.equal(v.packet.rows[0].split,"test");assert.equal(v.diagnostics.origin_metar_wind_kt,"invalid_or_not_as_of");
 assert.throws(()=>buildCanonicalPreFragment(policy,{...s,transformedAtUtc:s.cutoffUtc},[]),/AS_OF_CUSTODY/);
 assert.equal(buildCanonicalPreFragment(policy,scope("T-24h",21),[]).packet.rows[0].split,"validation");
 for(const [day,split] of [[1,"train"],[20,"train"],[25,"validation"],[26,"test"],[31,"test"]])
  assert.equal(buildCanonicalPreFragment(policy,scope("T-6h",day),[]).packet.rows[0].split,split,"run day "+day);
});
test("reject reversible status coarsening, identity-shaped output and unreviewed policy drift",()=>{
 const bad=structuredClone(profile);bad.fields[2].categories=[["Canceled","CanceledUncertain"],["Unknown","Expected"],["CheckIn","Boarding","GateClosed"],["EnRoute","Departed","Delayed","Approaching","Arrived","Diverted"]];let x=setup(contract,bad);assert.throws(()=>loadPacketBPolicy(x,researchDigest(x.review)),/STATUS_PARITY/);
 const c=structuredClone(contract);c.features[0].name="flight_id";x=setup(c);assert.throws(()=>loadPacketBPolicy(x,researchDigest(x.review)),/FIELD_CONTRACT/);
 assert.throws(()=>loadPacketBPolicy(cfg,h("other review")),/REVIEW_BINDING/);
});
test("conditional witnessed bundle has one binary T6 label, no false physical label, no invented T90",()=>{
 const group=randomUUID(),s1=scope("T-24h"),s2=scope("T-6h");
 const a=stored(buildCanonicalPreFragment(policy,s1,[evidence(s1,"provider_revised_departure_utc",iso(native),"AERODATABOX_FIDS")]),group),b=stored(buildCanonicalPreFragment(policy,s2,[evidence(s2,"provider_revised_departure_utc",iso(native+60000),"AERODATABOX_FIDS")]),group);
 const input={policySha256:h("conditional policy"),associationReviewSha256:h("association"),value:0},x=buildWitnessedConditionalBundle(policy,[b,a],input);
 assert.equal(x.rowCount,2);assert.equal(x.bundle.conditional.rows[0].value,0);assert.equal(x.bundle.conditional.physicalGateOutCertified,false);assert.equal(x.bundle.conditional.rows[0].releaseRowId,b.packet.rows[0].releaseRowId);
 assert.ok(x.bundle.packet.rows.every(r=>r.censoring==="censored"&&r.labelBuckets.delay_band===null&&(r.qualityFlags&0x10000000)!==0));assert.equal(x.bundleSha256,h(x.bytes));assert.equal(x.durableCommitVerified,false);
 assert.throws(()=>buildWitnessedConditionalBundle(policy,[a,{...b,groupId:randomUUID()}],input),/CROSS_GROUP/);
 assert.throws(()=>buildWitnessedConditionalBundle(policy,[b,b],input),/CONDITIONAL_ASSOCIATION/);
});

test("S012 standalone T6 uses existing V0116 receipt-pair shape without fabricated T24 or physical outcome",()=>{
 const s=scope("T-6h"),fragment=stored(buildCanonicalPreFragment(policy,s,[evidence(s,"provider_revised_departure_utc",iso(native),"AERODATABOX_FIDS")]),randomUUID());
 const a={policySha256:h("policy"),reviewEvidenceSha256:h("review"),preReceiptSha256:h("pre receipt"),postReceiptSha256:h("post receipt"),preCommitReceiptSha256:h("pre commit"),committedPostScopeSha256:h("post custody"),sourceFreezeReviewSha256:h("freeze"),missingT24ReviewSha256:h("missing T24"),originalPacketSha256:fragment.packetSha256,missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",value:1};
 const x=buildStandaloneConditionalBundle(policy,fragment,a);
 assert.equal(x.rowCount,1);assert.equal(x.bundle.packet.rows[0].horizon,"T-6h");assert.equal(x.bundle.paired.schema,"v39.phase7.standalone-t6-receipt-pair-association.v1");assert.equal(x.bundle.conditional.rows[0].value,1);assert.equal(x.bundle.conditional.physicalGateOutCertified,false);assert.equal(x.bundle.packet.rows[0].labelBuckets.delay_band,null);assert.equal(x.receiptAuthorityVerifiedHere,false);assert.equal(x.durableCommitVerified,false);assert.equal(x.bundleSha256,h(x.bytes));
 assert.throws(()=>buildStandaloneConditionalBundle(policy,fragment,{...a,originalPacketSha256:h("other original")}),/STANDALONE_RECEIPT_SCOPE/);
 assert.throws(()=>buildStandaloneConditionalBundle(policy,fragment,{...a,missingT24Class:"PRESENT"}),/STANDALONE_RECEIPT_SCOPE/);
 assert.throws(()=>buildStandaloneConditionalBundle(policy,fragment,{...a,value:null}),/STANDALONE_RECEIPT_SCOPE/);
});

test("F026/S005/S014: separate evidence cannot promote absent or late optional fields to full parity",()=>{
 const d=structuredClone(cfg.dispositions).map(x=>x.disposition==="LONG_TERM_RIGHTS_REQUIRED"?{...x,disposition:"PURPOSE_BOUND_REFERENCE_LANE"}:x);
 const c=setup(contract,profile,d),p=loadPacketBPolicy(c,researchDigest(c.review)),s=scope("T-6h");
 const observed=evidence(s,"reported_pre_departure_status","Expected","AERODATABOX_FIDS");
 const good=buildCanonicalPreFragment(p,s,[observed]);
 assert.equal(good.fullParityCandidate,true);assert.equal(good.sourceMissingPromoted,0);
 const absent=buildCanonicalPreFragment(p,s,[observed],{separatelyVerifiedFields:["origin_icao"]});
 assert.equal(absent.sourceMissingPromoted,1);assert.equal(absent.separatelyVerifiedFields,0);assert.equal(absent.fullParityCandidate,false);
 const late=evidence(s,"origin_icao","WSSS","AERODATABOX_FIDS",Date.parse(s.issuedAtUtc)+1);
 const invalid=buildCanonicalPreFragment(p,s,[observed,late],{separatelyVerifiedFields:["origin_icao"]});
 assert.equal(invalid.sourceMissingPromoted,1);assert.equal(invalid.fullParityCandidate,false);
 const known=evidence(s,"origin_icao","WSSS","AERODATABOX_FIDS");
 const verified=buildCanonicalPreFragment(p,s,[observed,known],{separatelyVerifiedFields:["origin_icao"]});
 assert.equal(verified.sourceMissingPromoted,0);assert.equal(verified.separatelyVerifiedFields,1);assert.equal(verified.fullParityCandidate,true);
});

test("W075: retained conditional validation rejects modified physical label, bucket, association and target",()=>{
 const s=scope("T-6h"),fragment=stored(buildCanonicalPreFragment(policy,s,[evidence(s,"provider_revised_departure_utc",iso(native),"AERODATABOX_FIDS")]),randomUUID());
 const a={policySha256:h("policy"),reviewEvidenceSha256:h("review"),preReceiptSha256:h("pre receipt"),postReceiptSha256:h("post receipt"),preCommitReceiptSha256:h("pre commit"),committedPostScopeSha256:h("post custody"),sourceFreezeReviewSha256:h("freeze"),missingT24ReviewSha256:h("missing T24"),originalPacketSha256:fragment.packetSha256,missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",value:1};
 const x=buildStandaloneConditionalBundle(policy,fragment,a);
 const v=validateCanonicalConditionalBundle(policy,x.bundle);
 assert.equal(v.bytes,x.bytes);assert.equal(v.bundleSha256,x.bundleSha256);assert.equal(v.rowCount,1);
 for(const modify of [b=>{b.conditional.physicalGateOutCertified=true},b=>{b.packet.rows[0].labelBuckets.delay_band=1},b=>{b.packet.rows[0].featureBuckets.dep_delta=99},b=>{b.paired.sourceMappingPersisted=true},b=>{b.conditional.rows[0].value=2}]){
  const bad=structuredClone(x.bundle);modify(bad);assert.throws(()=>validateCanonicalConditionalBundle(policy,bad),/UV022_PACKET_B_/);
 }
});

test("W075/F048/S019: bounded settlement deferral cannot starve pending readback behind valid peers",async()=>{
 const s=scope("T-6h"),draft=buildCanonicalPreFragment(policy,s,[evidence(s,"provider_revised_departure_utc",iso(native),"AERODATABOX_FIDS")]);
 const a={policySha256:h("policy"),reviewEvidenceSha256:h("review"),preReceiptSha256:h("pre receipt"),postReceiptSha256:h("post receipt"),preCommitReceiptSha256:h("pre commit"),committedPostScopeSha256:h("post custody"),sourceFreezeReviewSha256:h("freeze"),missingT24ReviewSha256:h("missing T24"),originalPacketSha256:draft.packetSha256,missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",value:1};
 const entries=[0,1].map(i=>({mode:"SETTLE",bundle:buildStandaloneConditionalBundle(policy,stored(draft,randomUUID()),a).bundle,approvalSha256:h("fixture approval "+i),reviewedAtUtc:iso(Date.now()-1000),authorityExpiresAtUtc:iso(Date.now()+60000)}));
 const ids=entries.map(e=>e.bundle.packet.packetId),pages=[],claims=[];
 let reads=0,writes=0,failSelection=false,sparseSelection=false;
 const lane=createProductionConditionalSettlementLane({mode:"SETTLE",policy,signal:new AbortController().signal,intervalMs:100,limit:1,
  reader:{connect:async()=>{
   reads++;
   if(reads>2)throw Error("fixture readback unavailable");
   return {release(){},query:async sql=>{
    if(sql.includes("clock_timestamp() AS at"))return {rowCount:1,rows:[{at:new Date(),actor:"phase7_bundle_reader_prod20261120",login:"phase7_bundle_reader_prod20261120",db:"neondb",ro:"on",can_use:true,replica:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolreplication:false,member:false,can_create:false,can_update:false,can_reference:false,can_mutate:false,can_read:true,can_read_any:true,can_write:false,can_write_any:false}]};
    return {rowCount:0,rows:[]};
   }};
  }},writer:{connect:async()=>{
   writes++;return {release(){},query:async sql=>{
    if(sql.startsWith("INSERT INTO"))throw Error("unexpected fixture INSERT");
    if(sql.includes("clock_timestamp() AS at"))return {rowCount:1,rows:[{at:new Date(),actor:"phase7_bundle_writer_prod20261120",login:"phase7_bundle_writer_prod20261120",db:"neondb",ro:"off",can_use:true,replica:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolreplication:false,member:false,can_create:false,can_update:false,can_reference:false,can_mutate:false,can_read:false,can_read_any:false,can_write:true,can_write_any:true}]};
    return {rowCount:1,rows:[]};
   }};
  }},
  assertCommissioned:async()=>true,liveAdmission:async()=>true,
  readReviewedBundles:async({excludePacketIds})=>{pages.push(excludePacketIds);if(failSelection)throw Error("temporary selection failure");if(sparseSelection)return Array(1);return entries.filter(e=>!excludePacketIds.includes(e.bundle.packet.packetId)).slice(0,1)},
  claimSelectedBundle:async e=>{const id=e.bundle.packet.packetId;claims.push(id);if(id===ids[0])throw Error("uncertain prior attempt");return "HOLD"}
 });
 const first=await lane.tick();assert.equal(first.pending,1);assert.equal(first.status,"POST_SETTLEMENT_PARTIAL_RECONCILIATION_REQUIRED");
 failSelection=true;assert.equal((await lane.tick()).status,"POST_SETTLEMENT_SELECTION_UNAVAILABLE");failSelection=false;
 sparseSelection=true;const invalid=await lane.tick();assert.equal(invalid.status,"POST_SETTLEMENT_SELECTION_INVALID");assert.equal(invalid.pending,1);sparseSelection=false;
 const peer=await lane.tick();assert.equal(peer.pending,1);assert.equal(peer.selected,1);assert.equal(peer.status,"POST_SETTLEMENT_PARTIAL_RECONCILIATION_REQUIRED");
 const recovery=await lane.tick();assert.equal(recovery.pending,1);assert.equal(reads,3);assert.equal(writes,2);
 assert.deepEqual(claims,ids);assert.deepEqual(pages,[[],[ids[0]],[ids[0]],[ids[0]],[ids[1]]]);
});

test("F026/F048: canonical Packet B digests never alias invalid JSON values to valid null or empty objects",()=>{
 assert.equal(researchDigest({b:[0,null,true],a:"x"}),researchDigest({a:"x",b:[0,null,true]}));
 assert.equal(researchDigest({v:null}),researchDigest({v:null}));
 for(const invalid of [
  {v:NaN},{v:Infinity},{v:-Infinity},{v:-0},{v:new Date(0)},{v:new Map()},[undefined],
  Array(1),{v:BigInt(1)},{v:()=>0},{v:Symbol("hidden")},
  Object.assign({v:1},{[Symbol("key")]:5}),
  Object.defineProperty({},"computed",{enumerable:true,get(){return 1}}),
  Object.assign([1],{shadow:"ignored"})
 ]){
  assert.throws(()=>researchDigest(invalid),/UV022_PACKET_B_NON_JSON/);
 }
 const cycle={};cycle.self=cycle;
 assert.throws(()=>researchDigest(cycle),/UV022_PACKET_B_NON_JSON/);
});

test("W075/F048/S019: invalid signed settlement peers are never an empty success or a veto on independent selection",async()=>{
 const signal=new AbortController().signal,reader={connect:async()=>{throw Error("no bundle without a selected signed review")}};
 let next=Object.defineProperty([],"unverified",{value:1,enumerable:false});
 const lane=createProductionConditionalSettlementLane({mode:"RECONCILE_ONLY",policy,
  signal,intervalMs:100,limit:3,reader,assertCommissioned:async()=>true,
  readReviewedBundles:async()=>next});
 const partial=await lane.tick();
 assert.equal(partial.status,"POST_SETTLEMENT_PARTIAL_RECONCILIATION_REQUIRED");
 assert.equal(partial.selected,0);
 assert.equal(partial.unverified,1);
 assert.equal(partial.providerCalls,0);
 assert.equal(partial.databaseWrites,0);
 assert.deepEqual(JSON.parse(JSON.stringify(next)),[]);
 next=Object.defineProperty([],"unverified",{value:4,enumerable:false});
 assert.equal((await lane.tick()).status,"POST_SETTLEMENT_SELECTION_INVALID");
 next=[];
 assert.equal((await lane.tick()).status,"NO_DUE_WORK");
});

test("W075/F048/S019: cancellation after one verified Packet B readback retains unfinished scientific peers",async()=>{
 const signal=new AbortController();
 const study=scope("T-6h"),draft=buildCanonicalPreFragment(policy,study,[
  evidence(study,"provider_revised_departure_utc",iso(native),"AERODATABOX_FIDS")
 ]);
 const a={policySha256:h("policy"),reviewEvidenceSha256:h("review"),
  preReceiptSha256:h("pre receipt"),postReceiptSha256:h("post receipt"),
  preCommitReceiptSha256:h("pre commit"),committedPostScopeSha256:h("post custody"),
  sourceFreezeReviewSha256:h("freeze"),missingT24ReviewSha256:h("missing T24"),
  originalPacketSha256:draft.packetSha256,
  missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",value:1};
 const rows=[1,2].map(i=>{
  const bundle=buildStandaloneConditionalBundle(policy,stored(draft,randomUUID()),a).bundle;
  return {mode:"RECONCILE_ONLY",bundle,approvalSha256:h("approval "+i)}
 });
 const reviewed=new Map(rows.map(x=>{const v=validateCanonicalConditionalBundle(policy,x.bundle);return [v.packetId,{...v,approvalSha256:x.approvalSha256}]}));
 let readbacks=0,writerOpens=0;
 const reader={connect:async()=>({release(){},query:async(sql,args)=>{
  if(sql.startsWith("SELECT clock_timestamp() AS at"))return {rowCount:1,rows:[{
   at:new Date(),actor:"phase7_bundle_reader_prod20261120",login:"phase7_bundle_reader_prod20261120",
   db:"neondb",ro:"on",can_use:true,replica:false,rolsuper:false,rolcreaterole:false,
   rolcreatedb:false,rolbypassrls:false,rolreplication:false,member:false,can_create:false,
   can_update:false,can_reference:false,can_mutate:false,can_read:true,can_read_any:true,
   can_write:false,can_write_any:false
  }]};
  if(sql.includes("SELECT bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes")){
   const v=reviewed.get(args[0]);
   readbacks++;signal.abort();
   return {rowCount:1,rows:[{bundle_sha256:v.bundleSha256,approval_sha256:v.approvalSha256,
    row_count:v.rowCount,research_expiry_utc:new Date(v.researchExpiryUtc),payload_bytes:Buffer.from(v.bytes)}]};
  }
  return {rowCount:0,rows:[]};
 }})};
 const lane=createProductionConditionalSettlementLane({mode:"RECONCILE_ONLY",
  policy,signal:signal.signal,intervalMs:100,limit:2,reader,
  readReviewedBundles:async()=>rows,assertCommissioned:async()=>true});
 const r=await lane.tick();
 assert.equal(r.selected,2);
 assert.equal(r.processed,1);
 assert.equal(r.verified,1);
 assert.equal(r.reconciled,1);
 assert.equal(r.status,"POST_SETTLEMENT_PARTIAL_RECONCILIATION_REQUIRED");
 assert.equal(r.databaseWrites,0);
 assert.equal(r.providerCalls,0);
 assert.equal(readbacks,1);
 assert.equal(writerOpens,0);
});

test("F042/S014: protected reviewed storage accepts exact legacy continuous candidate without weakening scientific verification",async()=>{
 const packetId=randomUUID(),bundle={schema:"v39.phase7.durable-derived-bundle.v1",
  packet:{schema:"v39.phase6.phase7-derived-release-packet.v1",packetId,contractVersion:contract.version,featureDictionarySha256:contract.featureDictionarySha256,rows:[{opaque:"already independently verified"}]},
  paired:{opaque:"verified upstream"},continuous:{opaque:"verified upstream"}};
 const bytes=canonicalResearchBytes(bundle),candidate={bytes,bundleSha256:researchDigest(bundle),packetId,rowCount:1,researchExpiryUtc:contract.researchExpiryUtc,approvalSha256:h("legacy independent approval")};
 let writerOpens=0,readerOpens=0;
 const writer={connect:async()=>{writerOpens++;throw Error("exact readback must not open writer")}};
 const reader={connect:async()=>{readerOpens++;return {release:x=>assert.equal(x,true),query:async(sql,args)=>{
  if(sql.startsWith("SELECT clock_timestamp() AS at"))return {rowCount:1,rows:[{at:new Date(),actor:"phase7_bundle_reader_prod20261120",login:"phase7_bundle_reader_prod20261120",db:"neondb",ro:"on",can_use:true,replica:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolreplication:false,member:false,can_create:false,can_update:false,can_reference:false,can_mutate:false,can_read:true,can_read_any:true,can_write:false,can_write_any:false}]};
  if(sql.startsWith("SELECT bundle_sha256")){assert.deepEqual(args,[packetId]);return {rowCount:1,rows:[{bundle_sha256:candidate.bundleSha256,approval_sha256:candidate.approvalSha256,row_count:1,research_expiry_utc:new Date(candidate.researchExpiryUtc),payload_bytes:Buffer.from(bytes)}]}}
  return {rowCount:0,rows:[]};
 }}}};
 const r=await persistProtectedReviewedSettlement({writer,reader,contract,candidate,authorityExpiresAtUtc:contract.researchExpiryUtc,observedAtUtc:iso(Date.now()-1000),signal:new AbortController().signal});
 assert.equal(r.reused,true);assert.equal(r.databaseWrites,0);assert.equal(r.insertAttempts,0);assert.equal(writerOpens,0);assert.equal(readerOpens,1);
});
test("F042/S004: protected reviewed storage rejects unknown schema and candidate drift before any database checkout",async()=>{
 const pool={connect:async()=>{throw Error("must reject before checkout")}},packetId=randomUUID();
 const base={schema:"v39.phase7.durable-derived-bundle.v1",packet:{schema:"v39.phase6.phase7-derived-release-packet.v1",packetId,contractVersion:contract.version,featureDictionarySha256:contract.featureDictionarySha256,rows:[{}]},paired:{},continuous:{}};
 for(const mutate of [
  b=>{b.schema="v39.phase7.unreviewed-raw.v1"},
  b=>{b.packet.contractVersion="wrong"},
  b=>{b.packet.rows.push({})}
 ]){
  const b=structuredClone(base);mutate(b);const bytes=canonicalResearchBytes(b);
  const candidate={bytes,bundleSha256:researchDigest(b),packetId,rowCount:1,researchExpiryUtc:contract.researchExpiryUtc,approvalSha256:h("approval")};
  await assert.rejects(persistProtectedReviewedSettlement({writer:pool,reader:pool,contract,candidate,authorityExpiresAtUtc:contract.researchExpiryUtc,observedAtUtc:iso(Date.now()-1000),signal:new AbortController().signal}),/UV022_PACKET_B_PROTECTED_SETTLEMENT_/);
 }
});
test("W075/F048: consumed settlement marker cannot authorize another terminal command or a cancelled insert",async()=>{
 const s=scope("T-6h"),f=stored(buildCanonicalPreFragment(policy,s,[]),randomUUID());
 const bundle=buildStandaloneConditionalBundle(policy,f,{policySha256:h("policy"),reviewEvidenceSha256:h("review"),preReceiptSha256:h("pre"),postReceiptSha256:h("post"),preCommitReceiptSha256:h("commit"),committedPostScopeSha256:h("scope"),sourceFreezeReviewSha256:h("freeze"),missingT24ReviewSha256:h("missing"),originalPacketSha256:f.packetSha256,missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",value:0}).bundle;
 for(const mode of ["rollback","cancel","expired","clock"]){
  const controller=new AbortController(),trace=[];let writes=0,marker=0,actorReads=0;
  const pool=ro=>({connect:async()=>({release:x=>{assert.equal(x,true)},query:async(sql)=>{
   if(!ro)trace.push(sql);
   if(sql.startsWith("SELECT clock_timestamp() AS at")){
    const at=new Date();if(!ro){actorReads++;if(actorReads===2&&mode==="expired")at.setTime(Date.now()+120000);if(actorReads===3&&mode==="clock")at.setTime(Date.now()-10000)}
    return {rowCount:1,rows:[{at,actor:ro?"phase7_bundle_reader_prod20261120":"phase7_bundle_writer_prod20261120",login:ro?"phase7_bundle_reader_prod20261120":"phase7_bundle_writer_prod20261120",db:"neondb",ro:ro?"on":"off",can_use:true,replica:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolreplication:false,member:false,can_create:false,can_update:false,can_reference:false,can_mutate:false,can_read:ro,can_read_any:ro,can_write:!ro,can_write_any:!ro}]};
   }
   if(!ro&&sql==="ROLLBACK"&&mode==="rollback")throw Error("lost rollback acknowledgement");
   if(sql.startsWith("INSERT INTO")){writes++;return {rowCount:1,rows:[]}}
   return {rowCount:0,rows:[]};
  }})});
  await assert.rejects(settleCanonicalConditionalBundle({writer:pool(false),reader:pool(true),policy,bundle,approvalSha256:h("approval"),reviewedAtUtc:iso(Date.now()-1000),authorityExpiresAtUtc:iso(Date.now()+60000),signal:controller.signal,liveAdmission:async()=>true,claimAttempt:async()=>{
   marker++;if(mode==="cancel")controller.abort();return mode==="rollback"?"RECONCILE_ONLY":"FRESH";
  }}),mode==="rollback"?/BUNDLE_ROLLBACK_UNKNOWN_NO_REPLAY/:mode==="cancel"?/BUNDLE_LIVE_ADMISSION_HELD/:mode==="expired"?/BUNDLE_RESTRICTED_ACTOR_OR_EXPIRY/:/BUNDLE_CLOCK_REGRESSION/);
  assert.equal(marker,1);assert.equal(writes,mode==="clock"?1:0);assert.equal(trace.filter(x=>x==="ROLLBACK").length,1);assert.equal(trace.includes("COMMIT"),false);
 }
});

test("F026/F029/S014: independent PRE snapshot readback compares actual committed 16 feature and missingness values",async()=>{
 const native="2026-12-18T12:00:00.000Z",cutoff="2026-12-18T06:00:00.000Z";
 const fields=FEATURE_NAMES.map((name,i)=>({name,value:i===0?"WSSS":null}));
 const missingness=Object.fromEntries(fields.map(x=>[x.name,x.value===null?"missing":null]));
 // Actual Packet A stored metadata must prove every observed source/time
 // commitment independently of the 16 values and missingness flags.
 const issuedAtUtc="2026-12-18T05:29:00.000Z",
  sourceResponseSha256=h("source"),
  sourceAvailableUtc="2026-12-18T05:00:00.000Z";
 const selectedFieldProvenance=Object.fromEntries(fields.map(f=>[
  f.name,f.value===null?null:{source:"AERODATABOX_FIDS",
   sourceVersionSha256:h(sourceResponseSha256),
   availableAtUtc:sourceAvailableUtc,
   selectionSha256:selectedPreFeatureDigest({
    featureName:f.name,value:f.value,source:"AERODATABOX_FIDS",
    sourceVersion:sourceResponseSha256,informationAvailableAt:new Date(sourceAvailableUtc)
   })}
 ]));
 const provenance={builderVersion:"uv022-bound-pre-v1",issuedAtUtc,
  fidsResponseHash:sourceResponseSha256,selectedFieldProvenance};
 assert.equal(fields.length,16);
 const receipt={snapshotId:"42",flightInstanceId:"leg:p5v1:readbackfixture",horizon:"T-6h",
  populationQueryId:"12345678-1234-4234-9234-123456789012",sourceResponseSha256,
  selectedNativeTUtc:native,selectedTVersion:"fixture-native-v1",cutoffUtc:cutoff,
  frameSha256:h("frame"),configSha256:h("config"),
  beforeCommitAtUtc:"2026-12-18T05:30:00.000Z",
  sourceExpiresAtUtc:"2026-12-18T07:00:00.000Z",
  snapshotFeatureSha256:researchDigest(fields),
  snapshotMissingnessSha256:researchDigest(missingness),
  snapshotProvenanceSha256:researchDigest(provenance),issuedAtUtc};
 const row={id:"42",flight_instance_id:receipt.flightInstanceId,horizon:"T-6h",
  prediction_state:"PRE_DEPARTURE",population_query_id:receipt.populationQueryId,
  fids_response_hash:receipt.sourceResponseSha256,
  selected_t_milestone_utc:new Date(native),selected_t_version:receipt.selectedTVersion,
  prediction_cutoff_utc:new Date(cutoff),frame_hash:receipt.frameSha256,
  config_hash:receipt.configSha256,has_member:true,
  features_json:fields,missingness_flags:missingness,provenance_json:provenance,
  created_at:new Date("2026-12-18T05:28:59.000Z"),
  at:new Date("2026-12-18T05:31:00.000Z")};
 let calls=0;
 const reader=x=>({query:async sql=>{
  calls++;
  if(sql.startsWith("SELECT current_setting('transaction_read_only')"))
   return {rowCount:1,rows:[{ro:"on"}]};
  assert.match(sql,/features_json,missingness_flags/);
  return {rowCount:1,rows:[x]};
 }});
 const ok=await readClaimedCanonicalSnapshot(reader(row),receipt);
 assert.equal(ok.status,"COMMITTED_SNAPSHOT_READBACK");
 assert.equal(ok.snapshotVerified,true);assert.equal(ok.onTimeReadback,true);
 assert.equal(ok.canonicalFeatureSlots,16);assert.equal(ok.observedFeatureSlots,1);assert.equal(ok.missingFeatureSlots,15);
 assert.equal(ok.selectedFieldProvenanceReadbackVerified,true);
 assert.equal(ok.exactSelectedSourceValueReadback,false,"historical unsigned receipt cannot claim all-source version readback");
 const proven={...receipt},versions=Object.freeze(Object.fromEntries(
  FEATURE_NAMES.map(name=>[name,name==="origin_icao"?sourceResponseSha256:null])));
 Object.defineProperty(proven,"privateSelectionSourceVersions",{value:versions,enumerable:false});
 const parity=await readClaimedCanonicalSnapshot(reader(row),proven);
 assert.equal(parity.exactSelectedSourceValueReadback,true);
 assert.equal(parity.observedReadbackSelectedSlots,1);
 assert.equal(parity.sourceOriginalAuthenticityIndependentlyCertifiedHere,false);
 const changedVersions={...versions,origin_icao:h("different signed original")},wrongPin={...receipt};
 Object.defineProperty(wrongPin,"privateSelectionSourceVersions",{value:changedVersions,enumerable:false});
 await assert.rejects(readClaimedCanonicalSnapshot(reader(row),wrongPin),
  /SNAPSHOT_PRIVATE_SOURCE_VERSION_MISMATCH/);
 assert.equal(Object.hasOwn(ok,"provenance_json"),false);
 assert.equal(Object.hasOwn(ok,"selectedFieldProvenance"),false);
 assert.equal(calls,6,"three separate readbacks each reuse exactly the same two existing queries");
 const reordered={...row,features_json:fields.map(x=>({value:x.value,name:x.name})),
  missingness_flags:Object.fromEntries([...Object.entries(missingness)].reverse())};
 assert.equal((await readClaimedCanonicalSnapshot(reader(reordered),receipt)).snapshotVerified,true);
 // A reader returning modified committed provenance with unchanged values
 // is NOT a valid PRE; neither is a self-consistently retimed source record.
 const modified={...row,provenance_json:{...provenance,
  selectedFieldProvenance:{...selectedFieldProvenance,
   origin_icao:{...selectedFieldProvenance.origin_icao,selectionSha256:h("changed selection")}}}};
 await assert.rejects(readClaimedCanonicalSnapshot(reader(modified),receipt),/SNAPSHOT_READBACK_MISMATCH/);
 // The real PG16 column default now() precedes the issued clock timestamp.
 // A self-consistent forged issuance before transaction start or after
 // the recorded precommit fence cannot pass independent readback.
 for(const invalidIssued of ["2026-12-18T05:28:58.000Z","2026-12-18T05:30:01.000Z"]){
  const badProvenance={...provenance,issuedAtUtc:invalidIssued};
  const badReceipt={...receipt,issuedAtUtc:invalidIssued,
   snapshotProvenanceSha256:researchDigest(badProvenance)};
  await assert.rejects(readClaimedCanonicalSnapshot(reader({...row,provenance_json:badProvenance}),badReceipt),
   /SNAPSHOT_PROVENANCE_SHAPE/);
 }
 const semanticallyInvalid=[
  {...provenance,selectedFieldProvenance:{...selectedFieldProvenance,
   origin_icao:{...selectedFieldProvenance.origin_icao,source:"NOAA_METAR"}}},
  {...provenance,selectedFieldProvenance:{...selectedFieldProvenance,
   origin_icao:{...selectedFieldProvenance.origin_icao,availableAtUtc:"2026-12-18T05:29:01.000Z"}}},
  {...provenance,selectedFieldProvenance:{...selectedFieldProvenance,
   destination_icao:{...selectedFieldProvenance.origin_icao}}}
 ];
 for(const candidate of semanticallyInvalid){
  const changedReceipt={...receipt,snapshotProvenanceSha256:researchDigest(candidate)};
  await assert.rejects(readClaimedCanonicalSnapshot(reader({...row,provenance_json:candidate}),changedReceipt),
   /SNAPSHOT_PROVENANCE_(AS_OF|MISSINGNESS)/);
 }
 for(const bad of [
  {...row,features_json:fields.map((x,i)=>i===0?{...x,value:"KJFK"}:x)},
  {...row,missingness_flags:{...missingness,origin_icao:"missing"}},
  {...row,features_json:fields.slice(1)},
  {...row,features_json:null}
 ]){
  await assert.rejects(readClaimedCanonicalSnapshot(reader(bad),receipt),
   /UV022_PACKET_B_(SNAPSHOT_READBACK_MISMATCH|NON_JSON)/);
 }
 // Matching receipts cannot certify a truncated or semantically wrong vector.
 for(const [badFields,badMissingness] of [
  [fields.slice(1),Object.fromEntries(Object.entries(missingness).slice(1))],
  [fields.map((x,i)=>i===1?{name:fields[0].name,value:null}:x),missingness],
  [fields,{...missingness,origin_icao:"missing"}],
  [fields.map((x,i)=>i===0?{...x,value:123}:x),missingness]
 ]){
  const badReceipt={...receipt,snapshotFeatureSha256:researchDigest(badFields),snapshotMissingnessSha256:researchDigest(badMissingness)};
  await assert.rejects(readClaimedCanonicalSnapshot(reader({...row,features_json:badFields,missingness_flags:badMissingness}),badReceipt),/SNAPSHOT_VECTOR_/);
 }
 assert.equal(Object.hasOwn(ok,"features_json"),false);
});

test("F026/S014/F048: same-transaction PRE refuses false missingness before any Packet B writer",async()=>{
 const raw=structuredClone(cfg);
 raw.dispositions=raw.dispositions.map(d=>
  d.disposition==="LONG_TERM_RIGHTS_REQUIRED"?
   {...d,disposition:"PURPOSE_BOUND_REFERENCE_LANE"}:d);
 raw.review.dispositionsSha256=researchDigest(raw.dispositions);
 const fullyReviewed=loadPacketBPolicy(raw,researchDigest(raw.review));
 const s=scope("T-6h"),now=Date.parse(s.issuedAtUtc)+1000;
 const exactScope={...s,queryDigestSha256:h("fids query"),
  populationQueryId:"12345678-1234-4234-9234-123456789012",
  sourceResponseSha256:h("source response"),flightInstanceId:"leg:uv022:fixture",
  selectedTVersion:"native-v39",frameSha256:h("frame"),
  configSha256:h("config")};
 let snapshotCalls=0,fragmentCalls=0;
 const c={query:async sql=>{
  if(sql.startsWith("SELECT clock_timestamp() AS at,transaction_timestamp()")){
   return {rowCount:1,rows:[{at:new Date(now),tx:new Date(now-1000),
    isolation:"serializable",ro:"off"}]};
  }
  if(sql.startsWith("SELECT id::text AS id,flight_instance_id")){
   snapshotCalls++;
   assert.match(sql,/features_json,missingness_flags/);
   return {rowCount:1,rows:[{
    id:"42",flight_instance_id:exactScope.flightInstanceId,horizon:s.horizon,
    prediction_state:"PRE_DEPARTURE",population_query_id:exactScope.populationQueryId,
    fids_response_hash:exactScope.sourceResponseSha256,
    selected_t_milestone_utc:new Date(s.selectedNativeTUtc),
    selected_t_version:exactScope.selectedTVersion,
    prediction_cutoff_utc:new Date(s.cutoffUtc),
    frame_hash:exactScope.frameSha256,config_hash:exactScope.configSha256,
    has_member:true,features_json:[],missingness_flags:{origin_icao:"missing"}
   }]};
  }
  if(sql.includes("phase7_private.persist_bound_pre_fragment_v39"))fragmentCalls++;
  throw Error("unexpected Packet B mutation");
 }};
 await assert.rejects(persistCanonicalPreInTransaction(c,{
  policy:fullyReviewed,scope:exactScope,features:[],
  insertSnapshot:async()=> "42"
 }),/SNAPSHOT_MISSINGNESS_DRIFT/);
 assert.equal(snapshotCalls,1);
 assert.equal(fragmentCalls,0,"bad operational missingness must not commit derived fragment");
});

test("F042/I292: expired native signed settlement authority permits exact readback but never a new write",async()=>{
 const packetId=randomUUID(),bundle={schema:"v39.phase7.durable-derived-bundle.v1",
  packet:{schema:"v39.phase6.phase7-derived-release-packet.v1",packetId,contractVersion:contract.version,featureDictionarySha256:contract.featureDictionarySha256,rows:[{}]},paired:{},continuous:{}};
 const bytes=canonicalResearchBytes(bundle),candidate={bytes,bundleSha256:researchDigest(bundle),packetId,rowCount:1,researchExpiryUtc:contract.researchExpiryUtc,approvalSha256:h("native review")};
 const at=Date.now(),deadline=iso(at-1000);let writerOpens=0,readerOpens=0;
 const writer={connect:async()=>{writerOpens++;throw Error("expired authority cannot open writer")}};
 for(const exists of [false,true]){
  const reader={connect:async()=>{readerOpens++;return {release:x=>assert.equal(x,true),query:async(sql)=>{
   if(sql.startsWith("SELECT clock_timestamp() AS at"))return {rowCount:1,rows:[{at:new Date(at),actor:"phase7_bundle_reader_prod20261120",login:"phase7_bundle_reader_prod20261120",db:"neondb",ro:"on",can_use:true,replica:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolreplication:false,member:false,can_create:false,can_update:false,can_reference:false,can_mutate:false,can_read:true,can_read_any:true,can_write:false,can_write_any:false}]};
   if(sql.startsWith("SELECT bundle_sha256"))return exists?{rowCount:1,rows:[{bundle_sha256:candidate.bundleSha256,approval_sha256:candidate.approvalSha256,row_count:1,research_expiry_utc:new Date(candidate.researchExpiryUtc),payload_bytes:Buffer.from(bytes)}]}:{rowCount:0,rows:[]};
   return {rowCount:0,rows:[]};
  }}}};
  const input={writer,reader,contract,candidate,authorityExpiresAtUtc:deadline,observedAtUtc:iso(at-2000),signal:new AbortController().signal};
  if(exists){const r=await persistProtectedReviewedSettlement(input);assert.equal(r.reused,true);assert.equal(r.insertAttempts,0)}
  else await assert.rejects(persistProtectedReviewedSettlement(input),/BUNDLE_AUTHORITY_EXPIRED/);
 }
 assert.equal(writerOpens,0);assert.equal(readerOpens,2);
});
