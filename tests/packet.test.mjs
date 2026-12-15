import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {loadPacketBPolicy,buildCanonicalPreFragment,validateCanonicalPreFragment,buildWitnessedConditionalBundle,researchDigest} from "../server/collection/packet.mjs";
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
