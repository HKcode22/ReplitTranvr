import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {selectBoundPreFeatures,FEATURE_NAMES} from "../server/collection/pre.mjs";
const now=Date.parse("2026-12-15T12:00:00.000Z"),iso=n=>new Date(n).toISOString(),id="leg:fixture";
const input={memberKey:id,horizon:"T-6h",selectedNativeTUtc:iso(now+21600000+1000),cutoffUtc:iso(now+1000),issuedAtUtc:iso(now),sourceRecordId:createHash("sha256").update("fixture original").digest("hex"),sourceDraft:{memberKey:id,status:"MATCHED_TEMPORARY_FIELD_DRAFT",temporaryFields:{origin_icao:{state:"observed",value:"WSSS",availableMs:now-10},scheduled_arrival_utc:{state:"observed",value:now+43200000,availableMs:now-10},provider_revised_departure_utc:{state:"observed",value:now+21600000+900000,availableMs:now-10},reported_pre_departure_status:{state:"observed",value:"Expected",availableMs:now+1}}}};
const weather=(field,value,at,sourceRecordId,rightsDisposition="EXTERNALLY_REVIEWED_ALLOW")=>({
 memberKey:id,field,value,source:field.includes("taf")?"NOAA_TAF":"NOAA_METAR",
 sourceRecordId,availableAtUtc:iso(at),observedAtUtc:iso(at-1000),rightsDisposition,
 ...(field.includes("taf")?{airportIcao:"WSSS",stationIcao:"WSSS",
  validFromUtc:iso(now-3600000),validToUtc:iso(now+21600000+2000)}:{airportIcao:"WSSS",stationIcao:"WSSS",stationDistanceKm:0})
});
test("one as-of selector joins real parsed FIDS and optional sources with exact UTC conversion",()=>{
 const x=selectBoundPreFeatures({...input,supplemental:[weather("origin_metar_wind_kt",12,now-10000,"wind-1"),weather("origin_metar_wind_kt",99,now+1,"future"),weather("origin_metar_visibility_m",1000,now-1000,"visibility-1","HOLD_UNVERIFIED"),weather("origin_taf_flight_category","VFR",now-1000,"taf-1"),weather("origin_taf_flight_category","IFR",now-1000,"taf-2")]});
 assert.deepEqual(x.features.map(v=>v.featureName),FEATURE_NAMES);const vals=Object.fromEntries(x.features.map(f=>[f.featureName,f.value]));
 assert.equal(vals.origin_icao,"WSSS");assert.equal(vals.scheduled_arrival_utc,iso(now+43200000));assert.equal(vals.provider_revised_departure_utc,iso(now+21600000+900000));assert.equal(vals.origin_metar_wind_kt,12);assert.equal(vals.origin_metar_visibility_m,null);assert.equal(vals.origin_taf_flight_category,null);assert.equal(vals.reported_pre_departure_status,null);assert.equal(x.diagnostics.origin_taf_flight_category,"AMBIGUOUS_LATEST_SOURCE");
 assert.equal(x.sourceRightsIndependentlyVerifiedHere,false);
});
test("missing or ambiguous optional observations cannot invent features; ineligible original never proceeds",()=>{
 const x=selectBoundPreFeatures(input);assert.equal(x.features.length,16);assert.equal(x.features.filter(f=>f.value!==null).length,3);
 assert.throws(()=>selectBoundPreFeatures({...input,sourceDraft:{...input.sourceDraft,status:"HOLD_ORIGINAL_IDENTITY_DRIFT"}}),/PRE_SELECTED_SOURCE_SCOPE/);
 assert.throws(()=>selectBoundPreFeatures({...input,issuedAtUtc:input.cutoffUtc}),/PRE_SELECTED_SOURCE_SCOPE/);
});


test("F026/S005: TAF must match source-bound ICAO and cover the frozen native flight time",()=>{
 const valid=weather("origin_taf_flight_category","IFR",now-1000,"taf-valid");
 const conditions=[
  [valid,"IFR"],
  [{...valid,stationIcao:"YSSY"},null],
  [{...valid,airportIcao:"YSSY"},null],
  [{...valid,validFromUtc:iso(now+21600000+2000)},null],
  [{...valid,validToUtc:iso(now+21600000+1000)},null],
  [{...valid,validFromUtc:undefined},null],
  [{...valid,observedAtUtc:null},null]
 ];
 for(const [candidate,want]of conditions){
  const result=selectBoundPreFeatures({...input,supplemental:[candidate]});
  const value=result.features.find(x=>x.featureName==="origin_taf_flight_category").value;
  assert.equal(value,want);
  assert.equal(result.features.find(x=>x.featureName==="origin_icao").value,"WSSS","optional forecast may never veto FIDS");
 }
 const noAirport={...input,sourceDraft:{...input.sourceDraft,temporaryFields:{
  ...input.sourceDraft.temporaryFields,origin_icao:{state:"missing"}
 }}};
 assert.equal(selectBoundPreFeatures({...noAirport,supplemental:[valid]}).features.find(x=>x.featureName==="origin_taf_flight_category").value,null);
});

test("F026/S005/S014: NOAA METAR is bounded to the actual origin station, 30km and six hours",()=>{
 const valid=weather("origin_metar_wind_kt",12,now-1000,"metar-observed-1");
 const cases=[
  [valid,12,"OBSERVED_AS_OF"],
  [{...valid,airportIcao:"YSSY"},null,"METAR_STATION_UNVERIFIED"],
  [{...valid,stationIcao:"YSSY"},null,"METAR_STATION_UNVERIFIED"],
  [{...valid,stationDistanceKm:31},null,"METAR_STATION_UNVERIFIED"],
  [{...valid,stationDistanceKm:-1},null,"METAR_STATION_UNVERIFIED"],
  [{...valid,stationDistanceKm:undefined},null,"METAR_STATION_UNVERIFIED"],
  [{...valid,observedAtUtc:iso(now-21600001)},null,"METAR_STALE_OR_FUTURE"],
  [{...valid,observedAtUtc:null},null,"MISSING_OR_INVALID_TIMESTAMP"]
 ];
 for(const [candidate,want,diagnostic]of cases){
  const result=selectBoundPreFeatures({...input,supplemental:[candidate]});
  assert.equal(result.features.find(x=>x.featureName==="origin_metar_wind_kt").value,want);
  assert.equal(result.diagnostics.origin_metar_wind_kt,diagnostic);
  assert.equal(result.features.find(x=>x.featureName==="origin_icao").value,"WSSS");
 }
});
test("F026/S005/S014: optional ADS-B needs original-airport leg/ODbL evidence and exact as-of age",()=>{
 const valid={memberKey:id,field:"prior_aircraft_adsb_position_age_seconds",value:120,
  source:"ADSB_LOL",sourceRecordId:"airborne-receipt-1",availableAtUtc:iso(now-1000),
  observedAtUtc:iso(now-120000),rightsDisposition:"EXTERNALLY_REVIEWED_ALLOW",
  airportIcao:"WSSS",reviewedPhysicalAircraftLinkSha256:input.sourceRecordId,
  reviewedODbLUseReviewSha256:input.sourceRecordId};
 const cases=[
  [valid,120,"OBSERVED_AS_OF"],
  [{...valid,value:0},null,"ADSB_POSITION_AGE_MISMATCH"],
  [{...valid,airportIcao:"YSSY"},null,"ADSB_LINK_OR_RIGHTS_UNVERIFIED"],
  [{...valid,reviewedODbLUseReviewSha256:undefined},null,"ADSB_LINK_OR_RIGHTS_UNVERIFIED"],
  [{...valid,reviewedPhysicalAircraftLinkSha256:"bad"},null,"ADSB_LINK_OR_RIGHTS_UNVERIFIED"],
  [{...valid,observedAtUtc:iso(now-900001)},null,"ADSB_POSITION_NOT_AS_OF"],
  [{...valid,availableAtUtc:iso(now),observedAtUtc:iso(now-120001)},null,"ADSB_POSITION_NOT_AS_OF"]
 ];
 for(const [candidate,want,diagnostic] of cases){
  const result=selectBoundPreFeatures({...input,supplemental:[candidate]});
  assert.equal(result.features.find(x=>x.featureName==="prior_aircraft_adsb_position_age_seconds").value,want);
  assert.equal(result.diagnostics.prior_aircraft_adsb_position_age_seconds,diagnostic);
  assert.equal(result.features.find(x=>x.featureName==="origin_icao").value,"WSSS");
 }
});
test("F026/S005/S014: reviewed historical context is valid at actual PRE issue",()=>{
 const historyInput={...input,sourceDraft:{...input.sourceDraft,temporaryFields:{
  ...input.sourceDraft.temporaryFields,
  destination_icao:{state:"observed",value:"YSSY",availableMs:now-10}
 }}};
 const valid={memberKey:id,field:"prior_route_departure_delay_median_minutes",value:-11,
  source:"REVIEWED_HISTORIC_CONTEXT",sourceRecordId:"historical-median-1",
  observedAtUtc:iso(now-60000),availableAtUtc:iso(now-1000),
  airportIcao:"WSSS",destinationIcao:"YSSY",
  reviewedHistorySha256:input.sourceRecordId,
  rightsDisposition:"EXTERNALLY_REVIEWED_ALLOW",
  validFromUtc:iso(now-86400000),validToUtc:iso(now+1000)};
 const cases=[
  [valid,-11,"OBSERVED_AS_OF"],
  [{...valid,validFromUtc:iso(now+1)},null,"HISTORY_NOT_VALID_AT_ISSUE"],
  [{...valid,validToUtc:iso(now)},null,"HISTORY_NOT_VALID_AT_ISSUE"],
  [{...valid,validToUtc:null},-11,"OBSERVED_AS_OF"],
  [{...valid,validFromUtc:"invalid"},null,"HISTORY_NOT_VALID_AT_ISSUE"],
  [{...valid,observedAtUtc:null},null,"MISSING_OR_INVALID_TIMESTAMP"],
  [{...valid,reviewedHistorySha256:undefined},null,"HISTORY_ROUTE_UNVERIFIED"],
  [{...valid,airportIcao:"YSSY"},null,"HISTORY_ROUTE_UNVERIFIED"],
  [{...valid,destinationIcao:"OMAA"},null,"HISTORY_ROUTE_UNVERIFIED"],
  [{...valid,reviewedHistorySha256:"missing"},null,"HISTORY_ROUTE_UNVERIFIED"]
 ];
 for(const [candidate,want,diagnostic] of cases){
  const result=selectBoundPreFeatures({...historyInput,supplemental:[candidate]});
  assert.equal(result.features.find(x=>x.featureName==="prior_route_departure_delay_median_minutes").value,want);
  assert.equal(result.diagnostics.prior_route_departure_delay_median_minutes,diagnostic);
  assert.equal(result.features.find(x=>x.featureName==="origin_icao").value,"WSSS");
 }
});

// Independent approved source receipt -> existing signed field-proof -> Packet B.
// The reviewed field list is signed; an arbitrary approval boolean is insufficient.
test("F026/S014: signed supplemental proof restricts optional PRE values before Packet B",async()=>{
 const {createPreFieldProofVerifier,selectedPreFeatureDigest}=await import("../server/collection/pre.mjs");
 const {loadPacketBPolicy,researchDigest}=await import("../server/collection/packet.mjs");
 const {cfg}=await import("./packet-fixture.mjs");
 const {generateKeyPairSync,sign}=await import("node:crypto");
 const keys=generateKeyPairSync("ed25519"),p=structuredClone(cfg);
 p.dispositions=p.dispositions.map(d=>d.field==="origin_metar_visibility_m"?{...d,disposition:"INDEPENDENT_SOURCE_EXACT_LANE"}:d.disposition==="LONG_TERM_RIGHTS_REQUIRED"?{...d,disposition:"PURPOSE_BOUND_REFERENCE_LANE"}:d);
 p.review.dispositionsSha256=researchDigest(p.dispositions);
 const policy=loadPacketBPolicy(p,researchDigest(p.review)),der=keys.publicKey.export({type:"spki",format:"der"});
 const verify=createPreFieldProofVerifier({policySha256:policy.reviewSha256,reviewerPublicKeyPem:keys.publicKey.export({type:"spki",format:"pem"}).toString(),reviewerFingerprintSha256:createHash("sha256").update(der).digest("hex")});
 const permit={manifestSha256:policy.review.manifestSha256,expectedReviewedSourceRightsSha256:policy.review.rightsSha256,horizon:"T-6h",selectedTNativeUtc:iso(now+21600000+1000)};
 const value={featureName:"origin_metar_visibility_m",value:1200,informationAvailableAt:new Date(now-2000),source:"NOAA_METAR",sourceVersion:"synthetic-verified-receipt"};
 const proof={schema:"v39.phase7.separate-pre-field-proof.v1",manifestSha256:permit.manifestSha256,rightsSha256:permit.expectedReviewedSourceRightsSha256,policySha256:policy.reviewSha256,permitSha256:researchDigest(permit),issuedAtUtc:iso(now-1000),validUntilUtc:iso(now+1000),fields:[{field:value.featureName,selectedFeatureSha256:selectedPreFeatureDigest(value),independentEvidenceSha256:researchDigest("independent source evidence")}]};
 const bytes=Buffer.from(JSON.stringify(proof)),verified=verify({permit,policy,wire:{payloadBase64:bytes.toString("base64"),signatureBase64:sign(null,bytes,keys.privateKey).toString("base64")}});
 assert.deepEqual(verified.reviewedSupplementalFields,["origin_metar_visibility_m"]);
 assert.deepEqual(verified.bindFeatures([value],iso(now),iso(now+3600000)).separatelyVerifiedFields,["origin_metar_visibility_m"]);
 assert.throws(()=>verified.bindFeatures([value,{...value,featureName:"origin_metar_wind_kt",value:12}],iso(now),iso(now+3600000)),/UNREVIEWED_SUPPLEMENTAL/);
 assert.throws(()=>verified.bindFeatures([{...value,value:99}],iso(now),iso(now+3600000)),/SELECTED_VALUE_DRIFT/);
 // Failed optional receipt discovery is visible missingness: no signed
 // approval to retain a value, but still a valid base FIDS horizon.
 const missing={featureName:value.featureName,value:null,informationAvailableAt:null,source:null,sourceVersion:null};
 assert.deepEqual(verified.bindFeatures([missing],iso(now),iso(now+3600000)).separatelyVerifiedFields,[]);
 assert.throws(()=>verified.bindFeatures([{...value,sourceVersion:"altered"}],iso(now),iso(now+3600000)),/SELECTED_VALUE_DRIFT/);
});

test("F026/S014: independently signed NOAA wind can feed the existing reviewed Packet B wind bucket",async()=>{
 const {createPreFieldProofVerifier,selectedPreFeatureDigest}=await import("../server/collection/pre.mjs");
 const {loadPacketBPolicy,researchDigest,buildCanonicalPreFragment}=await import("../server/collection/packet.mjs");
 const {cfg,scope}=await import("./packet-fixture.mjs");
 const {generateKeyPairSync,sign}=await import("node:crypto");
 const keys=generateKeyPairSync("ed25519"),policy=loadPacketBPolicy(cfg,researchDigest(cfg.review));
 const der=keys.publicKey.export({type:"spki",format:"der"});
 const verify=createPreFieldProofVerifier({policySha256:policy.reviewSha256,
  reviewerPublicKeyPem:keys.publicKey.export({type:"spki",format:"pem"}).toString(),
  reviewerFingerprintSha256:createHash("sha256").update(der).digest("hex")});
 const s=scope("T-6h"),issued=Date.parse(s.issuedAtUtc),permit={
  manifestSha256:policy.review.manifestSha256,expectedReviewedSourceRightsSha256:policy.review.rightsSha256,
  horizon:"T-6h",selectedTNativeUtc:s.selectedNativeTUtc};
 const wind={featureName:"origin_metar_wind_kt",value:12,source:"NOAA_METAR",
  sourceVersion:"verified-noaa-receipt-1",informationAvailableAt:new Date(issued-20000)};
 const proof={schema:"v39.phase7.separate-pre-field-proof.v1",manifestSha256:permit.manifestSha256,
  rightsSha256:permit.expectedReviewedSourceRightsSha256,policySha256:policy.reviewSha256,
  permitSha256:researchDigest(permit),issuedAtUtc:iso(issued-10000),validUntilUtc:iso(issued+20000),
  fields:[{field:wind.featureName,selectedFeatureSha256:selectedPreFeatureDigest(wind),
   independentEvidenceSha256:researchDigest("actual NOAA receipt independently reviewed")}]};
 const bytes=Buffer.from(JSON.stringify(proof)),bound=verify({permit,policy,wire:{
  payloadBase64:bytes.toString("base64"),signatureBase64:sign(null,bytes,keys.privateKey).toString("base64")}});
 assert.deepEqual(bound.reviewedSupplementalFields,["origin_metar_wind_kt"]);
 const signedSource=bound.bindFeatures([wind],s.issuedAtUtc,s.sourceExpiresAtUtc);
 // Genuine NOAA input was checked against its own signed evidence digest,
 // but Packet B receives only a transformed derived bucket, not an exact
 // licensed raw wind observation or a false independently retained field.
 assert.deepEqual(signedSource.separatelyVerifiedFields,[]);
 const derived=buildCanonicalPreFragment(policy,s,[wind],signedSource);
 assert.equal(derived.observedDerivedFields,1);
 assert.equal(derived.separatelyVerifiedFields,0);
 assert.equal(derived.packet.rows[0].featureBuckets.wind_band!==null,true);
 assert.equal(derived.packet.rows[0].missingness.wind_band,false);
 assert.ok(!JSON.stringify(derived).includes(wind.sourceVersion));
 assert.throws(()=>bound.bindFeatures([{...wind,value:35}],s.issuedAtUtc,s.sourceExpiresAtUtc),/SELECTED_VALUE_DRIFT/);
 // Even with an independently signed ephemeral derived wind source, the
 // unresolved ADB origin identity remains a rights-restricted field and
 // cannot be promoted into the exact-value preservation lane.
 const restricted={...proof,fields:[{...proof.fields[0],field:"origin_icao"}]};
 const restrictedBytes=Buffer.from(JSON.stringify(restricted));
 assert.throws(()=>verify({permit,policy,wire:{
  payloadBase64:restrictedBytes.toString("base64"),
  signatureBase64:sign(null,restrictedBytes,keys.privateKey).toString("base64")
 }}),/FIELD_SCOPE/);

});

test("F026/F048/S005: malformed optional accessor peers cannot veto a valid independent T-6 FIDS or NOAA observation",()=>{
 let getterCalls=0;
 const hostile={};
 Object.defineProperty(hostile,"field",{enumerable:true,get(){getterCalls++;throw Error("untrusted optional getter")}});
 const poisoned=weather("origin_metar_wind_kt",99,now-5000,"poisoned");
 Object.defineProperty(poisoned,"value",{enumerable:true,get(){getterCalls++;throw Error("untrusted value getter")}});
 const hidden=weather("origin_metar_wind_kt",99,now-5000,"hidden");
 Object.defineProperty(hidden,"sourceBytes",{value:"raw",enumerable:false});
 const symbol={...weather("origin_metar_wind_kt",99,now-5000,"symbol"),[Symbol("source")]:"raw"};
 const inherited=Object.assign(Object.create({rawProvider:true}),weather("origin_metar_wind_kt",99,now-5000,"foreign-prototype"));
 const healthy=weather("origin_metar_wind_kt",12,now-10000,"independent-good");
 const r=selectBoundPreFeatures({...input,supplemental:[hostile,poisoned,hidden,symbol,inherited,healthy]});
 assert.equal(getterCalls,0);
 assert.equal(r.features.find(f=>f.featureName==="origin_icao").value,"WSSS");
 assert.equal(r.features.find(f=>f.featureName==="origin_metar_wind_kt").value,12);
 assert.equal(r.diagnostics.origin_metar_wind_kt,"OBSERVED_AS_OF");
 const allBad=selectBoundPreFeatures({...input,supplemental:[hostile,poisoned,hidden,symbol,inherited]});
 assert.equal(allBad.features.find(f=>f.featureName==="origin_icao").value,"WSSS");
 assert.equal(allBad.features.find(f=>f.featureName==="origin_metar_wind_kt").value,null);
 assert.equal(getterCalls,0);
});

test("F026/F048/S014: untrusted FIDS getters cannot spoof airport identity or import optional weather",()=>{
 let getters=0;
 const fields={...input.sourceDraft.temporaryFields};
 Object.defineProperty(fields,"origin_icao",{enumerable:true,
  get(){getters++;return {state:"observed",value:"WSSS",availableMs:now-10}}});
 const r=selectBoundPreFeatures({...input,sourceDraft:{...input.sourceDraft,temporaryFields:fields},
  supplemental:[weather("origin_metar_wind_kt",12,now-1000,"independent-wind")]});
 assert.equal(getters,0);
 const v=Object.fromEntries(r.features.map(x=>[x.featureName,x.value]));
 assert.equal(v.origin_icao,null);
 assert.equal(v.origin_metar_wind_kt,null);
 assert.equal(v.scheduled_arrival_utc,iso(now+43200000),"unrelated FIDS timestamp survives");
 assert.equal(r.diagnostics.origin_metar_wind_kt,"METAR_STATION_UNVERIFIED");
 const draft={...input.sourceDraft};
 Object.defineProperty(draft,"memberKey",{enumerable:true,get(){getters++;return id}});
 assert.throws(()=>selectBoundPreFeatures({...input,sourceDraft:draft}),/PRE_SELECTED_SOURCE_SCOPE/);
 assert.equal(getters,0);
});

test("F026/F048/S019: optional array iterator/getter cannot veto independent base PRE",()=>{
 const valid=weather("origin_metar_wind_kt",21,now-1000,"metar-reviewed-21");
 let getterCalls=0,iteratorCalls=0;
 const rows=[null,valid];
 Object.defineProperty(rows,"0",{enumerable:true,configurable:true,
  get(){getterCalls++;throw Error("untrusted optional index getter")}});
 Object.defineProperty(rows,Symbol.iterator,{configurable:true,
  get(){iteratorCalls++;throw Error("untrusted optional iterator")}});
 const selected=selectBoundPreFeatures({...input,supplemental:rows});
 assert.equal(selected.features.find(x=>x.featureName==="origin_metar_wind_kt").value,21);
 assert.equal(selected.features.find(x=>x.featureName==="origin_icao").value,"WSSS");
 assert.equal(getterCalls,0);
 assert.equal(iteratorCalls,0);
});

test("F026/F048/S014: malformed optional list is missingness, not loss of FIDS or valid independent peers",()=>{
 const good=weather("origin_metar_visibility_m",1600,now-1000,"metar-reviewed-visibility");
 const sparse=new Array(4);sparse[2]=good;
 const local=selectBoundPreFeatures({...input,supplemental:sparse});
 assert.equal(local.features.find(x=>x.featureName==="origin_metar_visibility_m").value,1600);
 const oversized=new Array(513);oversized[0]=good;
 const inaccessible=new Proxy([good],{getPrototypeOf(){throw Error("untrusted optional list")}});
 for(const list of [oversized,inaccessible,null,{0:good,length:1}]){
  const x=selectBoundPreFeatures({...input,supplemental:list});
  assert.equal(x.features.find(v=>v.featureName==="origin_metar_visibility_m").value,null);
  assert.equal(x.features.find(v=>v.featureName==="origin_icao").value,"WSSS");
  assert.equal(x.features.find(v=>v.featureName==="scheduled_arrival_utc").value,
   iso(now+43200000));
 }
 let indexedGetterCalls=0;
 const getTrapped=new Proxy([good],{get(_target,_key){indexedGetterCalls++;throw Error("untrusted optional get")}});
 const x=selectBoundPreFeatures({...input,supplemental:getTrapped});
 assert.equal(x.features.find(v=>v.featureName==="origin_metar_visibility_m").value,1600);
 assert.equal(indexedGetterCalls,0,"read only own data descriptors, never a Proxy get");
});

test("F026/I294: invalid optional field domains cannot enter the PRE writer",()=>{
 const valid=weather("origin_metar_wind_kt",0,now-2000,"valid-zero-wind");
 for(const [field,value] of [["origin_metar_wind_kt",-1],["origin_metar_wind_kt","12"],["origin_metar_visibility_m",100001],["origin_taf_flight_category","unknown"]]){
  const bad=weather(field,value,now-1000,"malformed-receipt");
  const r=selectBoundPreFeatures({...input,supplemental:[bad]});
  assert.equal(r.features.find(x=>x.featureName===field).value,null);
  assert.equal(r.diagnostics[field],"SOURCE_VALUE_INVALID");
  assert.equal(r.features.find(x=>x.featureName==="origin_icao").value,"WSSS");
 }
 const r=selectBoundPreFeatures({...input,supplemental:[valid]});
 assert.equal(r.features.find(x=>x.featureName==="origin_metar_wind_kt").value,0);
});
