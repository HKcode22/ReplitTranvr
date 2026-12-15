import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID,createHash} from "node:crypto";
import {FEATURE_NAMES} from "../server/collection/pre.mjs";
import {loadPacketBPolicy,buildCanonicalPreFragment,validateCanonicalPreFragment,buildWitnessedConditionalBundle,researchDigest} from "../server/collection/packet.mjs";
const h=x=>createHash("sha256").update(x).digest("hex"),native=Date.parse("2026-12-15T20:00:00.000Z"),iso=x=>new Date(x).toISOString();
const keys=["T-24h","T-6h","T-90m"],offset={"T-24h":86400000,"T-6h":21600000,"T-90m":5400000};
const field=(name,bucketCount)=>({name,bucketCount,fieldClass:"approved_derived",transformEvidenceSha256:h(name),nonReconstructable:true});
const contract={schema:"v39.phase6.phase7-derived-release-contract.v2",version:"fixture_v39",featureDictionarySha256:h("dictionary"),termsReviewSha256:h("terms"),derivedWorkReviewSha256:h("derived"),sourceToReleaseMappingExpiryHours:23,researchExpiryUtc:iso(native+30*86400000),cohortBucketCount:31,features:[field("dep_delta",4),field("wind_band",3),field("state_band",4)],labels:[field("delay_band",3)],allowedHorizons:keys};
const transform=(sourceField,outputField,role,kind,boundaries,categories)=>({sourceField,outputField,role,kind,boundaries,categories,bucketCount:[...contract.features,...contract.labels].find(x=>x.name===outputField).bucketCount,transformEvidenceSha256:h(outputField),nonReconstructable:true});
const profile={schema:"v39.phase7.reviewed-source-transformation.v1",version:"fixture_v39",featureDictionarySha256:contract.featureDictionarySha256,termsReviewSha256:contract.termsReviewSha256,derivedWorkReviewSha256:contract.derivedWorkReviewSha256,mappingExpiryHours:23,approvedForUse:true,fields:[transform("provider_revised_departure_utc","dep_delta","feature","frozen_native_t_delta_bucket",[-15,0,15],null),transform("origin_metar_wind_kt","wind_band","feature","numeric_threshold_bucket",[10,20],null),transform("reported_pre_departure_status","state_band","feature","categorical_group_dictionary",null,[["Unknown","Expected","CheckIn","Boarding","GateClosed"],["EnRoute","Departed","Delayed","Approaching","Arrived","Diverted"],["Canceled"],["CanceledUncertain"]]),transform("gate_out_delay_minutes","delay_band","label","numeric_threshold_bucket",[0,15],null)]};
const dispositions=FEATURE_NAMES.map(field=>{const f=profile.fields.find(x=>x.sourceField===field&&x.role==="feature");return {field,disposition:f?"REVIEWED_DERIVED_BUCKET":"LONG_TERM_RIGHTS_REQUIRED",outputField:f?.outputField??null,reviewSha256:f?.transformEvidenceSha256??h(field)};});
function setup(c=contract,p=profile,d=dispositions){const review={schema:"v39.phase7.prospective-pre-preservation-review.v1",manifestSha256:h("manifest"),rightsSha256:h("rights"),contractSha256:researchDigest(c),profileSha256:researchDigest(p),dispositionsSha256:researchDigest(d),mappingHours:23,researchExpiryUtc:c.researchExpiryUtc,approvedForPreDurableStorage:true,boundedSameLegLinkApproved:true};return {contract:c,profile:p,dispositions:d,review};}
const cfg=setup(),policy=loadPacketBPolicy(cfg,researchDigest(cfg.review));
function scope(horizon,day=18){const cutoff=native-offset[horizon];return {manifestSha256:cfg.review.manifestSha256,rightsSha256:cfg.review.rightsSha256,runDayIndex:day,horizon,selectedNativeTUtc:iso(native),cutoffUtc:iso(cutoff),issuedAtUtc:iso(cutoff-300000),transformedAtUtc:iso(cutoff-200000),sourceExpiresAtUtc:iso(cutoff+3600000)};}
function evidence(s,name,value,source,available=Date.parse(s.issuedAtUtc)){return {featureName:name,value,source,sourceVersion:"fixture-v39",informationAvailableAt:new Date(available)};}
const stored=(draft,groupId)=>({groupId,contractSha256:cfg.review.contractSha256,profileSha256:cfg.review.profileSha256,packetSha256:draft.packetSha256,packet:draft.packet});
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
