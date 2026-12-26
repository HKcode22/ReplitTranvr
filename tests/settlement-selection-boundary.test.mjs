import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {
 snapshotReviewedSettlementPage,createProductionConditionalSettlementLane,
 buildCanonicalPreFragment,buildStandaloneConditionalBundle
} from "../server/collection/packet.mjs";
import {h,native,iso,policy,scope,evidence,stored} from "./packet-fixture.mjs";

test("F042/F048: signed bundle pages reject executable iterator and metadata accessors before settlement",async()=>{
 let called=0,reviewCalls=0;
 const getter=Array(1);
 Object.defineProperty(getter,"0",{enumerable:true,get(){called++;throw Error("index getter")}});
 const custom=[];
 Object.defineProperty(custom,Symbol.iterator,{value:()=>{called++;throw Error("iterator");}});
 const unverified=[];
 Object.defineProperty(unverified,"unverified",{get(){called++;return 0;}});
 const hidden=[{mode:"RECONCILE_ONLY",bundle:{},approvalSha256:"a"}];
 Object.defineProperty(hidden,"privateAuthority",{value:true,enumerable:false});
 const pages=[getter,custom,unverified,hidden];
 const reader={connect:async()=>{throw Error("no DB checkout on an invalid page")}};
 let next=pages[0];
 const lane=createProductionConditionalSettlementLane({
  mode:"RECONCILE_ONLY",policy,reader,signal:new AbortController().signal,
  intervalMs:100,limit:3,assertCommissioned:async()=>true,
  readReviewedBundles:async()=>{reviewCalls++;return next}
 });
 for(const p of pages){
  next=p;
  const result=await lane.tick();
  assert.equal(result.status,"POST_SETTLEMENT_SELECTION_INVALID");
  assert.equal(result.processed,0);
  assert.equal(result.databaseWrites,0);
 }
 assert.equal(called,0);
 assert.equal(reviewCalls,4);
});
test("F042/F048: per-peer JSON failure cannot hide good signed Packet B settlement candidate",async()=>{
 let nestedGetters=0,dbReadbacks=0;
 const s=scope("T-6h"),draft=buildCanonicalPreFragment(policy,s,[
  evidence(s,"provider_revised_departure_utc",iso(native),"AERODATABOX_FIDS")
 ]);
 const association={policySha256:h("policy"),reviewEvidenceSha256:h("review"),
  preReceiptSha256:h("pre receipt"),postReceiptSha256:h("post receipt"),
  preCommitReceiptSha256:h("pre commit"),committedPostScopeSha256:h("post custody"),
  sourceFreezeReviewSha256:h("freeze"),missingT24ReviewSha256:h("missing T24"),
  originalPacketSha256:draft.packetSha256,
  missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",value:1};
 const good={mode:"RECONCILE_ONLY",
  bundle:buildStandaloneConditionalBundle(policy,stored(draft,randomUUID()),association).bundle,
  approvalSha256:h("independently reviewed approval")};
 const bad={mode:"RECONCILE_ONLY",approvalSha256:h("bad peer")};
 Object.defineProperty(bad,"bundle",{enumerable:true,get(){nestedGetters++;return good.bundle;}});
 const rows=[bad,good];
 const page=snapshotReviewedSettlementPage(rows,3);
 assert.equal(page.selected,2);assert.equal(page.rejected,1);assert.equal(page.entries.length,1);
 assert.equal(nestedGetters,0);
 const lane=createProductionConditionalSettlementLane({
  mode:"RECONCILE_ONLY",policy,reader:{connect:async()=>{dbReadbacks++;throw Error("fixture readback unavailable")}},
  signal:new AbortController().signal,intervalMs:100,limit:3,
  assertCommissioned:async()=>true,readReviewedBundles:async()=>rows
 });
 const result=await lane.tick();
 assert.equal(result.selected,2);assert.equal(result.rejected,1);
 assert.equal(result.processed,1);assert.equal(result.verified,0);
 assert.equal(result.status,"POST_SETTLEMENT_PARTIAL_RECONCILIATION_REQUIRED");
 assert.equal(result.providerCalls,0);assert.equal(result.databaseWrites,0);
 assert.equal(dbReadbacks,1);
 assert.equal(nestedGetters,0);
});
test("F048: authenticated reviewed bundle entries are frozen at selection, not retargeted by later mutation",()=>{
 const v={mode:"RECONCILE_ONLY",approvalSha256:h("approval"),bundle:{stable:true,rows:[{value:1}]}};
 const snapshot=snapshotReviewedSettlementPage([v],2);
 assert.equal(snapshot.rejected,0);
 v.bundle.rows[0].value=2;
 assert.equal(snapshot.entries[0].bundle.rows[0].value,1);
 assert.equal(Object.isFrozen(snapshot.entries[0].bundle.rows[0]),true);
});

test("F042/F048: all invalid reviewed Packet B entries are a partial settlement hold, not NO_DUE_WORK",async()=>{
 let attempts=0;
 const malformed={mode:"RECONCILE_ONLY",approvalSha256:"bad"};
 Object.defineProperty(malformed,"bundle",{enumerable:true,get(){throw Error("must not evaluate")}});
 const lane=createProductionConditionalSettlementLane({
  mode:"RECONCILE_ONLY",policy,reader:{connect:async()=>{attempts++;throw Error("must not open")}},
  signal:new AbortController().signal,intervalMs:100,limit:2,
  assertCommissioned:async()=>true,readReviewedBundles:async()=>[malformed]
 });
 const r=await lane.tick();
 assert.equal(r.selected,1);assert.equal(r.rejected,1);
 assert.equal(r.status,"POST_SETTLEMENT_PARTIAL_RECONCILIATION_REQUIRED");
 assert.equal(r.providerCalls,0);assert.equal(r.databaseWrites,0);
 assert.equal(attempts,0);
});

test("F042/F048/S019: explicitly malformed scalar peer is isolated from a valid signed Packet B bundle",async()=>{
 const {policy,scope,native,iso,h,evidence,stored}=await import("./packet-fixture.mjs");
 const s=scope("T-6h");
 const pre=buildCanonicalPreFragment(policy,s,[
  evidence(s,"provider_revised_departure_utc",iso(native),"AERODATABOX_FIDS")
 ]);
 const association={
  policySha256:h("policy"),reviewEvidenceSha256:h("review"),
  preReceiptSha256:h("pre receipt"),postReceiptSha256:h("post receipt"),
  preCommitReceiptSha256:h("pre commit"),committedPostScopeSha256:h("post custody"),
  sourceFreezeReviewSha256:h("freeze"),missingT24ReviewSha256:h("missing T24"),
  originalPacketSha256:pre.packetSha256,
  missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",value:1
 };
 const good={mode:"RECONCILE_ONLY",
  bundle:buildStandaloneConditionalBundle(policy,stored(pre,randomUUID()),association).bundle,
  approvalSha256:h("approved")};
 const rows=[null,good,42];
 const preview=snapshotReviewedSettlementPage(rows,3);
 assert.equal(preview.selected,3);
 assert.equal(preview.rejected,2);
 assert.equal(preview.unverified,0);
 assert.equal(preview.entries.length,1);
 let reads=0;
 const lane=createProductionConditionalSettlementLane({mode:"RECONCILE_ONLY",policy,
  reader:{connect:async()=>{reads++;throw Error("independent reader unavailable")}},
  signal:new AbortController().signal,intervalMs:100,limit:3,
  assertCommissioned:async()=>true,readReviewedBundles:async()=>rows});
 const result=await lane.tick();
 assert.equal(result.status,"POST_SETTLEMENT_PARTIAL_RECONCILIATION_REQUIRED");
 assert.equal(result.rejected,2);assert.equal(result.selected,3);
 assert.equal(result.processed,1);assert.equal(result.providerCalls,0);
 assert.equal(reads,1);
});

test("G15 excluded-only archive page is not empty scientific work; metadata cannot execute getters",async()=>{
 let touched=0;
 const rows=Object.defineProperty([],"excludedFromPage",{value:8,enumerable:false});
 const x=snapshotReviewedSettlementPage(rows,8);
 assert.equal(x.excludedFromPage,8);assert.equal(x.selected,0);
 const bad=Object.defineProperty([],"excludedFromPage",{get(){touched++;return 8},enumerable:false});
 assert.equal(snapshotReviewedSettlementPage(bad,8),null);assert.equal(touched,0);
 assert.equal(snapshotReviewedSettlementPage(Object.defineProperty([],"excludedFromPage",{value:9}),8),null);
 const lane=createProductionConditionalSettlementLane({mode:"RECONCILE_ONLY",policy,reader:{connect:async()=>{throw Error("must not open")}},signal:new AbortController().signal,intervalMs:100,limit:8,assertCommissioned:async()=>true,readReviewedBundles:async()=>rows});
 const r=await lane.tick();assert.equal(r.status,"POST_SETTLEMENT_EXCLUDED_PAGE_ADVANCED");assert.equal(r.excludedFromPage,8);assert.equal(r.databaseWrites,0);
});
