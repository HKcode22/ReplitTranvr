import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {compileReviewedAdsbV2PositionCandidate,compileReviewedAdsbPreReceipt,createReviewedAdsbSupplementalReader,composeReviewedPreSupplementalReaders,bindReviewedPreSupplementalConnection} from "../server/collection/adsb-pre.mjs";
import {selectBoundPreFeatures} from "../server/collection/pre.mjs";
const h=x=>createHash("sha256").update(x).digest("hex");
const native="2026-12-20T12:00:00.000Z",issued="2026-12-20T05:55:00.000Z";
const make=()=>{
 const p={airportIcao:"WSSS",observedAtUtc:"2026-12-20T05:50:00.000Z",receivedAtUtc:"2026-12-20T05:50:10.000Z",onGround:false};
 const positionBytes=Buffer.from(JSON.stringify(p));
 return {memberKey:"flight-instance-123",originIcao:"WSSS",selectedNativeTUtc:native,predictionIssueUtc:issued,
  positionBytes,reviewedPositionSha256:h(positionBytes),reviewedPhysicalAircraftLinkSha256:h("physical link"),
  reviewedODbLUseReviewSha256:h("odbl review"),reviewedIncomingLegSha256:h("inbound"),
  reviewedOutgoingLegSha256:h("outbound"),
  inboundTailAssignmentAvailableAtUtc:"2026-12-20T05:30:00.000Z",
  outboundTailAssignmentAvailableAtUtc:"2026-12-20T05:40:00.000Z",
  durableReadAtUtc:"2026-12-20T05:50:11.000Z",
  independentPhysicalLinkAccepted:true,independentRightsReviewAccepted:true};
};
test("ADSB temporary reviewed evidence binds as-of PRE fields but never a physical label",()=>{
 const r=compileReviewedAdsbPreReceipt(make());
 assert.equal(r.status,"ADSB_OPTIONAL_RECEIPTS_READY");
 assert.deepEqual(r.observations.map(x=>x.value),[true,300]);
 assert.equal(r.physicalGateOutCertifiedHere,false);
 assert.equal(r.providerCalls,0);
 const sourceDraft={memberKey:"flight-instance-123",status:"MATCHED_TEMPORARY_FIELD_DRAFT",
  temporaryFields:{origin_icao:{state:"observed",value:"WSSS",availableMs:Date.parse("2026-12-20T05:00:00.000Z")}}};
 const out=selectBoundPreFeatures({memberKey:"flight-instance-123",horizon:"T-6h",
  selectedNativeTUtc:native,cutoffUtc:"2026-12-20T06:00:00.000Z",issuedAtUtc:issued,
  sourceDraft,sourceRecordId:h("original FIDS"),supplemental:r.observations});
 const by=new Map(out.features.map(x=>[x.featureName,x.value]));
 assert.equal(by.get("prior_aircraft_adsb_not_ground_reported"),true);
 assert.equal(by.get("prior_aircraft_adsb_position_age_seconds"),300);
 assert.equal(by.get("prior_aircraft_turnaround_minutes"),null);
});
test("ADSB never backfills late custody, stale positions or signed field drift",()=>{
 const late=compileReviewedAdsbPreReceipt({...make(),durableReadAtUtc:"2026-12-20T05:56:00.000Z"});
 assert.equal(late.status,"ADSB_OPTIONAL_MISSING_AS_OF");
 assert.equal(late.observations.length,0);
 const stale=make(),p=JSON.parse(stale.positionBytes);p.observedAtUtc="2026-12-20T05:20:00.000Z";
 stale.positionBytes=Buffer.from(JSON.stringify(p));stale.reviewedPositionSha256=h(stale.positionBytes);
 assert.equal(compileReviewedAdsbPreReceipt(stale).observations.length,0);
 assert.throws(()=>compileReviewedAdsbPreReceipt({...make(),reviewedPositionSha256:h("wrong bytes")}),/POSITION_BYTES/);
 assert.throws(()=>compileReviewedAdsbPreReceipt({...make(),reviewedOutgoingLegSha256:h("inbound")}),/INDEPENDENT_SCOPE/);
 assert.throws(()=>compileReviewedAdsbPreReceipt({...make(),outboundTailAssignmentAvailableAtUtc:"2026-12-20T06:01:00.000Z"}),/ASSIGNMENT_NOT_AS_OF/);
});
test("F026/S014: reviewed ADSB PRE rejects accessor retargeting without executing getter",()=>{
 for(const field of ["memberKey","positionBytes","reviewedPositionSha256",
  "independentRightsReviewAccepted","durableReadAtUtc"]){
  const receipt=make();let reads=0;
  Object.defineProperty(receipt,field,{enumerable:true,configurable:true,
   get(){reads++;throw Error("unsafe getter executed")}});
  assert.throws(()=>compileReviewedAdsbPreReceipt(receipt),/INDEPENDENT_SCOPE/);
  assert.equal(reads,0,field+" getter must not execute");
 }
 const hidden=make();Object.defineProperty(hidden,"rawOriginal",{value:"private",enumerable:false});
 assert.throws(()=>compileReviewedAdsbPreReceipt(hidden),/INDEPENDENT_SCOPE/);
});
test("ADSB authenticated reader binds original member, rights and selected fields",async()=>{
 const data=make(),claim={flightInstanceId:data.memberKey,selectedNativeTUtc:native,manifestSha256:h("manifest"),rightsSha256:h("rights")},
  permit={airportIcao:"WSSS"},signal=new AbortController().signal;
 let calls=0;
 const read=createReviewedAdsbSupplementalReader({readReviewedAdsb:async()=>{calls++;return {...data,independentlyAuthenticated:true,manifestSha256:claim.manifestSha256,rightsSha256:claim.rightsSha256}}});
 const r=await read({claim,permit,fieldNames:["prior_aircraft_adsb_not_ground_reported"],signal});
 assert.equal(r.length,1);assert.equal(r[0].value,true);
 assert.deepEqual(await read({claim,permit,fieldNames:["origin_metar_wind_kt"],signal}),[]);
 assert.equal(calls,1);
 const wrong=createReviewedAdsbSupplementalReader({readReviewedAdsb:async()=>({...data,independentlyAuthenticated:true,manifestSha256:h("wrong"),rightsSha256:claim.rightsSha256})});
 await assert.rejects(wrong({claim,permit,fieldNames:["prior_aircraft_adsb_not_ground_reported"],signal}),/RECEIPT_BINDING/);
});
test("one PRE callback preserves successful NOAA peer when ADSB fails, without replay",async()=>{
 const signal=new AbortController().signal,args={claim:{},permit:{},fieldNames:["origin_metar_wind_kt","prior_aircraft_adsb_not_ground_reported"],signal};
 let weather=0,adsb=0;
 const reader=composeReviewedPreSupplementalReaders({
  readWeather:async()=>{weather++;return [{field:"origin_metar_wind_kt",value:12}]},
  readAdsb:async()=>{adsb++;throw Error("optional source outage")}
 });
 const out=await reader(args);
 assert.deepEqual([...out],[{field:"origin_metar_wind_kt",value:12}]);
 assert.equal(out.unavailableSources,1);assert.equal(weather,1);assert.equal(adsb,1);
 const cancelled=new AbortController();cancelled.abort();
 assert.deepEqual(await reader({...args,signal:cancelled.signal}),[]);
 assert.equal(weather,1);
});
test("F026/S005/S014: an optional reader cannot expand authorized PRE field selection during an async handoff",async()=>{
 const requested=["origin_metar_wind_kt"],signal=new AbortController().signal;
 let historyRequested=null,weatherCalls=0;
 const read=composeReviewedPreSupplementalReaders({
  readWeather:async ({fieldNames})=>{
   weatherCalls++;
   assert.deepEqual(fieldNames,["origin_metar_wind_kt"]);
   requested.push("airport_congestion_1h");
   return [{field:"origin_metar_wind_kt",value:12}];
  },
  readHistory:async ({fieldNames})=>{
   historyRequested=[...fieldNames];
   return [{field:"airport_congestion_1h",value:0}];
  }
 });
 const result=await read({fieldNames:requested,signal});
 assert.deepEqual(result.map(x=>x.field),["origin_metar_wind_kt"]);
 assert.equal(historyRequested,null,"irrelevant history adapter must not perform a source read");
 assert.equal(result.unavailableSources,0);
 assert.equal(weatherCalls,1);
 assert.equal(Object.isFrozen(result[0]),true);
 let called=0;
 const only=composeReviewedPreSupplementalReaders({readHistory:async()=>{called++;return []}});
 await assert.rejects(only({fieldNames:["airport_congestion_1h","airport_congestion_1h"],signal}),/COMPOSE_SCOPE/);
 assert.equal(called,0,"malformed feature selection fails before calling a reader");
});

test("F026/S005/S014: preserve sound optional PRE fields while refusing malformed or conflicting sibling fields",async()=>{
 let getterCalls=0;
 const corrupted={field:"prior_airport_departure_delay_median_minutes"};
 Object.defineProperty(corrupted,"value",{enumerable:true,get(){getterCalls++;throw Error("forbidden getter")}});
 const read=composeReviewedPreSupplementalReaders({readHistory:async()=>[
  {field:"prior_route_departure_delay_median_minutes",value:3},
  corrupted,
  {field:"airport_congestion_1h",value:0}
 ]});
 const signal=new AbortController().signal;
 const wanted=["prior_route_departure_delay_median_minutes",
  "prior_airport_departure_delay_median_minutes","airport_congestion_1h"];
 const result=await read({fieldNames:wanted,signal});
 assert.deepEqual(result.map(x=>[x.field,x.value]),[
  ["prior_route_departure_delay_median_minutes",3],["airport_congestion_1h",0]
 ]);
 assert.equal(result.unavailableSources,1);
 assert.equal(getterCalls,0);
 assert.ok(result.every(Object.isFrozen));
 const duplicate=composeReviewedPreSupplementalReaders({readHistory:async()=>[
  {field:"prior_route_departure_delay_median_minutes",value:3},
  {field:"airport_congestion_1h",value:0},
  {field:"prior_route_departure_delay_median_minutes",value:5}
 ]});
 const conflicting=await duplicate({fieldNames:wanted,signal});
 assert.deepEqual(conflicting.map(x=>x.field),["airport_congestion_1h"]);
 assert.equal(conflicting.unavailableSources,1);
});

test("mixed NOAA+ADSB rejects wrong-family fields without unnecessary source reads",async()=>{
 let adsbCalls=0;
 const reader=composeReviewedPreSupplementalReaders({
  readWeather:async()=>[{field:"origin_metar_wind_kt",value:12}],
  readAdsb:async()=>{adsbCalls++;return [{field:"origin_metar_wind_kt",value:15}]}
 });
 const signal=new AbortController().signal;
 const out=await reader({fieldNames:["origin_metar_wind_kt"],signal});
 assert.equal(out.length,1);assert.equal(out[0].value,12);
 assert.equal(out.unavailableSources,0);
 assert.equal(adsbCalls,0,"do not read ADSB when no ADSB feature was signed");
 const mixed=await reader({fieldNames:["origin_metar_wind_kt",
  "prior_aircraft_adsb_not_ground_reported"],signal});
 assert.equal(mixed.length,1);assert.equal(mixed[0].value,12);
 assert.equal(mixed.unavailableSources,1,"wrong-family ADSB receipt is held");
 assert.equal(adsbCalls,1);
});

test("PRE lane connection uses existing callback or one reviewed NOAA+ADSB callback without extra scheduler",async()=>{
 const legacy=async()=>[];assert.equal(bindReviewedPreSupplementalConnection({readReviewedSupplemental:legacy}),legacy);
 assert.equal(bindReviewedPreSupplementalConnection(),undefined);
 const r=make(),claim={flightInstanceId:r.memberKey,selectedNativeTUtc:native,manifestSha256:h("manifest"),rightsSha256:h("rights")};
 let adsbReads=0,weatherReads=0;
 const callback=bindReviewedPreSupplementalConnection({reviewedSupplementalSources:{
  readReviewedMetar:async()=>{weatherReads++;return null},
  readReviewedAdsb:async()=>{adsbReads++;return {...r,independentlyAuthenticated:true,manifestSha256:claim.manifestSha256,rightsSha256:claim.rightsSha256}}
 }});
 const out=await callback({claim,permit:{airportIcao:"WSSS"},fieldNames:["origin_metar_wind_kt","prior_aircraft_adsb_not_ground_reported"],signal:new AbortController().signal});
 assert.deepEqual(out.map(x=>[x.field,x.value]),[["prior_aircraft_adsb_not_ground_reported",true]]);
 assert.equal(adsbReads,1);assert.equal(weatherReads,1);assert.equal(out.unavailableSources,0);
});
test("PRE lane connection rejects hidden reader controls, accessors and competing adapters",()=>{
 const bad={readReviewedAdsb:async()=>null};
 Object.defineProperty(bad,"hiddenReader",{value:async()=>null,enumerable:false});
 assert.throws(()=>bindReviewedPreSupplementalConnection({reviewedSupplementalSources:bad}),/CONNECTION_READERS/);
 const getter={};Object.defineProperty(getter,"readReviewedAdsb",{enumerable:true,get(){throw Error("should not invoke getter")}});
 assert.throws(()=>bindReviewedPreSupplementalConnection({reviewedSupplementalSources:getter}),/CONNECTION_READERS/);
 assert.throws(()=>bindReviewedPreSupplementalConnection({readReviewedSupplemental:async()=>[],reviewedSupplementalSources:{readReviewedAdsb:async()=>null}}),/CONNECTION_SCOPE/);
 assert.throws(()=>bindReviewedPreSupplementalConnection({reviewedSupplementalSources:{readReviewedFlight:async()=>null}}),/CONNECTION_READERS/);
});

test("one existing PRE callback skips unrequested ADSB and still isolates its true failures",async()=>{
 let history=0,adsbCalls=0;
 const reader=composeReviewedPreSupplementalReaders({
  readWeather:async()=>[{field:"origin_metar_wind_kt",value:12}],
  readAdsb:async()=>{adsbCalls++;throw Error("ADSB outage")},
  readHistory:async()=>{history++;return [{field:"airport_congestion_1h",value:0}]}
 });
 const signal=new AbortController().signal;
 const out=await reader({fieldNames:["origin_metar_wind_kt","airport_congestion_1h"],signal});
 assert.equal(history,1);assert.equal(adsbCalls,0);
 assert.equal(out.unavailableSources,0);
 assert.deepEqual(out.map(x=>x.value),[12,0]);
 const requested=await reader({fieldNames:["origin_metar_wind_kt","airport_congestion_1h",
  "prior_aircraft_adsb_not_ground_reported"],signal});
 assert.equal(adsbCalls,1);assert.equal(history,2);
 assert.equal(requested.unavailableSources,1);
 assert.deepEqual(requested.map(x=>x.value),[12,0]);
});

test("F026/S005/S014: combined PRE telemetry retains both unavailable NOAA peers and independent ADS-B/history failures",async()=>{
 const weather=async()=>{
  const out=[];Object.defineProperty(out,"unavailableSources",{value:2,enumerable:false});
  return out;
 };
 const all=composeReviewedPreSupplementalReaders({
  readWeather:weather,readAdsb:async()=>{throw Error("ADSB optional outage")},
  readHistory:async()=>{throw Error("history optional outage")}
 });
 const got=await all({fieldNames:["origin_metar_wind_kt",
  "prior_aircraft_adsb_not_ground_reported","airport_congestion_1h"],signal:new AbortController().signal});
 assert.deepEqual(got,[]);assert.equal(got.unavailableSources,4);
 assert.equal(JSON.stringify(got),"[]");
 const partial=composeReviewedPreSupplementalReaders({
  readWeather:weather,readAdsb:async()=>[{field:"prior_aircraft_adsb_not_ground_reported",value:true}],
  readHistory:async()=>[{field:"airport_congestion_1h",value:0}]
 });
 const rest=await partial({fieldNames:["origin_metar_wind_kt",
  "prior_aircraft_adsb_not_ground_reported","airport_congestion_1h"],signal:new AbortController().signal});
 assert.equal(rest.unavailableSources,2);
 assert.deepEqual(rest.map(x=>x.field),["prior_aircraft_adsb_not_ground_reported","airport_congestion_1h"]);
});
test("F048/S014: a malformed peer failure counter is one bounded unavailable peer, never an untrusted count",async()=>{
 const reader=composeReviewedPreSupplementalReaders({
  readWeather:async()=>{const a=[];Object.defineProperty(a,"unavailableSources",{value:999,enumerable:false});return a;},
  readHistory:async()=>[{field:"airport_congestion_1h",value:0}]
 });
 const r=await reader({fieldNames:["origin_metar_wind_kt",
  "airport_congestion_1h"],signal:new AbortController().signal});
 assert.equal(r.unavailableSources,1);
 assert.equal(r.length,1);
});

test("F026/S005/S014: exact retained ADSB.lol V2 bytes can produce a temporary as-of position and feed independently reviewed PRE",()=>{
 const now=Date.parse("2026-12-20T05:50:10.000Z");
 const api=Buffer.from(JSON.stringify({ac:[{hex:"4ca87c",lat:1.3650,lon:103.9920,
  seen_pos:10,alt_baro:9000}],total:1,now}));
 const r={responseBytes:api,responseSha256:h(api),aircraftIcaoHex:"4ca87c",
  originIcao:"WSSS",originLatitude:1.3644,originLongitude:103.9915,
  maxDistanceKm:10,fetchedAtUtc:"2026-12-20T05:50:12.000Z",
  durableReadAtUtc:"2026-12-20T05:50:15.000Z",predictionIssueUtc:issued};
 const candidate=compileReviewedAdsbV2PositionCandidate(r);
 assert.equal(candidate.status,"ADSB_V2_TEMPORARY_POSITION_CANDIDATE");
 assert.equal(candidate.eligibleForPacketB,false);
 assert.equal(candidate.independentlyAuthenticated,false);
 assert.equal(candidate.physicalGateOutCertifiedHere,false);
 assert.deepEqual(JSON.parse(candidate.positionBytes),{
  airportIcao:"WSSS",observedAtUtc:"2026-12-20T05:50:00.000Z",
  receivedAtUtc:"2026-12-20T05:50:12.000Z",onGround:false});
 const reviewed=compileReviewedAdsbPreReceipt({...make(),
  positionBytes:candidate.positionBytes,
  reviewedPositionSha256:candidate.positionSha256,
  durableReadAtUtc:r.durableReadAtUtc});
 assert.deepEqual(reviewed.observations.map(v=>v.value),[true,300]);
 assert.equal(reviewed.physicalGateOutCertifiedHere,false);
});
test("F026/F048: stale, foreign, nonproximate or incomplete live ADS-B observations stay missing",()=>{
 const now=Date.parse("2026-12-20T05:50:10.000Z");
 const base={aircraftIcaoHex:"4ca87c",originIcao:"WSSS",
  originLatitude:1.3644,originLongitude:103.9915,maxDistanceKm:10,
  fetchedAtUtc:"2026-12-20T05:50:12.000Z",durableReadAtUtc:"2026-12-20T05:50:15.000Z",
  predictionIssueUtc:issued};
 const row={hex:"4ca87c",lat:1.365,lon:103.992,seen_pos:10,alt_baro:"ground"};
 for(const changed of [
  {...row,hex:"abcdef"},
  {...row,lat:50},
  {...row,seen_pos:130},
  {...row,alt_baro:null},
  {...row,alt_baro:0},
  {...row,lon:null}
 ]){
  const responseBytes=Buffer.from(JSON.stringify({ac:[changed],total:1,now}));
  const p=compileReviewedAdsbV2PositionCandidate({...base,
   responseBytes,responseSha256:h(responseBytes)});
  assert.equal(p.status,"ADSB_V2_OPTIONAL_MISSING_AS_OF");
  assert.equal(p.positionBytes,null);
  assert.equal(p.eligibleForPacketB,false);
 }
 const empty=Buffer.from(JSON.stringify({ac:[],total:0,now}));
 assert.equal(compileReviewedAdsbV2PositionCandidate({...base,responseBytes:empty,
  responseSha256:h(empty)}).status,"ADSB_V2_OPTIONAL_MISSING_AS_OF");
 const valid=Buffer.from(JSON.stringify({ac:[row],total:1,now}));
 assert.throws(()=>compileReviewedAdsbV2PositionCandidate({...base,
  responseBytes:valid,responseSha256:h("wrong source")}),/V2_SOURCE_SCOPE/);
 assert.equal(compileReviewedAdsbV2PositionCandidate({...base,
  responseBytes:valid,responseSha256:h(valid),durableReadAtUtc:"2026-12-20T05:56:00.000Z"}).positionBytes,null);
});

test("F026/S014: provider generation and local original reception retain distinct as-of clocks",()=>{
 const serverNow=Date.parse("2026-12-20T05:49:55.000Z");
 const bytes=Buffer.from(JSON.stringify({ac:[{hex:"4ca87c",lat:1.365,
  lon:103.992,seen_pos:5,alt_baro:"ground"}],total:1,now:serverNow}));
 const x=compileReviewedAdsbV2PositionCandidate({responseBytes:bytes,
  responseSha256:h(bytes),aircraftIcaoHex:"4ca87c",originIcao:"WSSS",
  originLatitude:1.3644,originLongitude:103.9915,maxDistanceKm:10,
  fetchedAtUtc:"2026-12-20T05:50:12.000Z",
  durableReadAtUtc:"2026-12-20T05:50:15.000Z",
  predictionIssueUtc:issued});
 assert.equal(x.status,"ADSB_V2_TEMPORARY_POSITION_CANDIDATE");
 assert.equal(JSON.parse(x.positionBytes).receivedAtUtc,"2026-12-20T05:50:12.000Z");
 assert.equal(JSON.parse(x.positionBytes).observedAtUtc,"2026-12-20T05:49:50.000Z");
 assert.equal(x.eligibleForPacketB,false);
});


test("F026/F048/S014: optional PRE peers use one descriptor snapshot; a bad sibling cannot erase healthy features",async()=>{
 let fieldGetterCalls=0,historyCalls=0;
 const weather={field:"origin_metar_wind_kt",value:9,source:"NOAA_METAR"};
 const wrapped=new Proxy(weather,{get(target,key,receiver){
  if(key==="field"){fieldGetterCalls++;return "unapproved_spoof"}
  return Reflect.get(target,key,receiver);
 }});
 const rejected={value:9};
 Object.defineProperty(rejected,"field",{enumerable:true,get(){
  fieldGetterCalls++;throw Error("unsafe optional receipt getter");
 }});
 const read=composeReviewedPreSupplementalReaders({
  readWeather:async()=>[wrapped],
  readAdsb:async()=>[rejected],
  readHistory:async()=>{historyCalls++;return [{field:"airport_congestion_1h",value:0,source:"REVIEWED_HISTORIC_CONTEXT"}]}
 });
 // Explicitly request the ADSB field: an unrequested source is now
 // skipped entirely, so a malformed ADSB peer must be exercised only when
 // its signed optional field was actually selected.
 const out=await read({fieldNames:["origin_metar_wind_kt",
  "prior_aircraft_adsb_not_ground_reported","airport_congestion_1h"],
  signal:new AbortController().signal});
 assert.deepEqual(out.map(x=>[x.field,x.value]),[["origin_metar_wind_kt",9],["airport_congestion_1h",0]]);
 assert.equal(out.unavailableSources,1);
 assert.equal(fieldGetterCalls,0);
 assert.equal(historyCalls,1);
 assert.ok(out.every(Object.isFrozen));
});

test("F026/F048/S019: optional source result array accessors cannot discard independently valid siblings",async()=>{
 let indexCalls=0,iterCalls=0;
 const valid={field:"origin_metar_wind_kt",value:12};
 const hostile=[null,valid];
 Object.defineProperty(hostile,"0",{enumerable:true,configurable:true,
  get(){indexCalls++;throw Error("index getter must never execute")}});
 Object.defineProperty(hostile,Symbol.iterator,{configurable:true,
  get(){iterCalls++;throw Error("optional iterator must never execute")}});
 const reader=composeReviewedPreSupplementalReaders({
  readWeather:async()=>hostile,
  readHistory:async()=>[{field:"airport_congestion_1h",value:0}]
 });
 const output=await reader({fieldNames:["origin_metar_wind_kt",
  "airport_congestion_1h"],signal:new AbortController().signal});
 assert.deepEqual(output.map(x=>[x.field,x.value]),[
  ["origin_metar_wind_kt",12],["airport_congestion_1h",0]
 ]);
 assert.equal(output.unavailableSources,1);
 assert.equal(indexCalls,0);assert.equal(iterCalls,0);
});
test("F026/S019: optional family source reads are selected exclusively by the signed feature list",async()=>{
 const calls={weather:0,adsb:0,history:0};
 const reader=composeReviewedPreSupplementalReaders({
  readWeather:async()=>{calls.weather++;return []},
  readAdsb:async()=>{calls.adsb++;return []},
  readHistory:async()=>{calls.history++;return [{field:"airport_congestion_1h",value:0}]}
 });
 const signal=new AbortController().signal;
 const out=await reader({fieldNames:["airport_congestion_1h"],signal});
 assert.deepEqual(out.map(x=>x.field),["airport_congestion_1h"]);
 assert.deepEqual(calls,{weather:0,adsb:0,history:1});
 const none=await reader({fieldNames:[],signal});
 assert.deepEqual(none,[]);
 assert.deepEqual(calls,{weather:0,adsb:0,history:1});
});

test("F026/S014: a completed optional peer cannot retarget the next source's reviewed flight and airport",async()=>{
 const claim={flightInstanceId:"leg:reviewed-100",selectedNativeTUtc:native,
  manifestSha256:h("manifest"),rightsSha256:h("rights"),
  horizon:"T-6h",cutoffUtc:"2026-12-20T06:00:00.000Z"};
 const permit={airportIcao:"WSSS",review:{scope:"WSSS",versions:[1,2]}};
 let historyScope=null,weatherScope=null;
 const combined=composeReviewedPreSupplementalReaders({
  readWeather:async args=>{
   weatherScope=args;
   claim.flightInstanceId="leg:foreign-200";
   permit.airportIcao="OMAA";
   permit.review.scope="OMAA";permit.review.versions[0]=999;
   return [{field:"origin_metar_wind_kt",value:12}];
  },
  readHistory:async args=>{
   historyScope=args;
   return [{field:"airport_congestion_1h",value:0}];
  }
 });
 const got=await combined({claim,permit,fieldNames:["origin_metar_wind_kt","airport_congestion_1h"],
  signal:new AbortController().signal});
 assert.deepEqual(got.map(x=>x.field),["origin_metar_wind_kt","airport_congestion_1h"]);
 assert.equal(historyScope.claim.flightInstanceId,"leg:reviewed-100");
 assert.equal(historyScope.permit.airportIcao,"WSSS");
 assert.equal(historyScope.permit.review.scope,"WSSS");
 assert.equal(historyScope.permit.review.versions[0],1);
 assert.strictEqual(weatherScope.claim,historyScope.claim);
 assert.strictEqual(weatherScope.permit,historyScope.permit);
 assert.equal(Object.isFrozen(historyScope.permit.review.versions),true);
 assert.notStrictEqual(historyScope.claim,claim);
 assert.notStrictEqual(historyScope.permit,permit);
});

test("F026/S014: malicious nested PRE permit accessor cannot reach any optional reader",async()=>{
 let calls=0,getters=0;
 const permit={airportIcao:"WSSS",review:{}};
 Object.defineProperty(permit.review,"secret",{enumerable:true,
  get(){getters++;return "must not execute"}});
 const read=composeReviewedPreSupplementalReaders({
  readWeather:async()=>{calls++;return []},
  readAdsb:async()=>{calls++;return []}
 });
 await assert.rejects(read({claim:{flightInstanceId:"leg:reviewed-100"},permit,
  fieldNames:["origin_metar_wind_kt","prior_aircraft_adsb_not_ground_reported"],
  signal:new AbortController().signal}),/COMPOSE_SELECTION_SCOPE/);
 assert.equal(getters,0);
 assert.equal(calls,0);
});

test("F026/I273/T270 signed T6 ADS-B keeps real as-of source and rejects foreign horizon/cutoff",async()=>{
 const src=make(),pin={horizon:"T-6h",cutoffUtc:"2026-12-20T06:00:00.000Z"};
 const claim={flightInstanceId:src.memberKey,selectedNativeTUtc:native,manifestSha256:h("manifest"),rightsSha256:h("rights"),...pin};
 let raw={...src,...pin,independentlyAuthenticated:true,manifestSha256:claim.manifestSha256,rightsSha256:claim.rightsSha256};
 const reader=createReviewedAdsbSupplementalReader({readReviewedAdsb:async()=>raw});
 const args={claim,permit:{airportIcao:"WSSS"},fieldNames:["prior_aircraft_adsb_not_ground_reported","prior_aircraft_adsb_position_age_seconds"],signal:new AbortController().signal};
 assert.deepEqual((await reader(args)).map(x=>x.value),[true,300]);
 raw={...raw,horizon:"T-24h"};
 await assert.rejects(reader(args),/RECEIPT_BINDING/);
 raw={...raw,horizon:"T-6h",cutoffUtc:"2026-12-20T05:59:59.000Z"};
 await assert.rejects(reader(args),/RECEIPT_BINDING/);
 raw={...raw,cutoffUtc:pin.cutoffUtc,predictionIssueUtc:pin.cutoffUtc};
 await assert.rejects(reader(args),/RECEIPT_BINDING/);
});

test("F026/S008/S019 I277/T274: approved weather, ADS-B and history source reads start concurrently but settle in stable dictionary order",async()=>{
 const signal=new AbortController().signal;
 const requested=["origin_metar_wind_kt","prior_aircraft_adsb_not_ground_reported","airport_congestion_1h"];
 let openWeather,openAdsb,openHistory;
 const weatherGate=new Promise(resolve=>{openWeather=resolve});
 const adsbGate=new Promise(resolve=>{openAdsb=resolve});
 const historyGate=new Promise(resolve=>{openHistory=resolve});
 const started=new Set(),clock=[];
 const read=composeReviewedPreSupplementalReaders({
  readWeather:async()=>{started.add("weather");clock.push("weather-start");await weatherGate;return [{field:"origin_metar_wind_kt",value:12}]},
  readAdsb:async()=>{started.add("adsb");clock.push("adsb-start");await adsbGate;return [{field:"prior_aircraft_adsb_not_ground_reported",value:true}]},
  readHistory:async()=>{started.add("history");clock.push("history-start");await historyGate;return [{field:"airport_congestion_1h",value:0}]}
 });
 const running=read({claim:{flightInstanceId:"leg:observed-100"},permit:{airportIcao:"WSSS"},fieldNames:requested,signal});
 assert.deepEqual([...started].sort(),["adsb","history","weather"],"all selected independent source callbacks started before a slow peer resolves");
 openHistory();openAdsb();
 await Promise.resolve();
 assert.ok(!clock.includes("weather-done"));
 openWeather();clock.push("weather-done");
 const out=await running;
 assert.deepEqual(out.map(x=>[x.field,x.value]),[
  ["origin_metar_wind_kt",12],["prior_aircraft_adsb_not_ground_reported",true],["airport_congestion_1h",0]
 ]);
 assert.equal(out.unavailableSources,0);
 const failure=composeReviewedPreSupplementalReaders({
  readWeather:async()=>{throw Error("NOAA source unavailable")},
  readAdsb:async()=>[{field:"prior_aircraft_adsb_not_ground_reported",value:true}],
  readHistory:async()=>[{field:"airport_congestion_1h",value:0}]
 });
 const partial=await failure({claim:{},permit:{},fieldNames:requested,signal});
 assert.deepEqual(partial.map(x=>x.field),["prior_aircraft_adsb_not_ground_reported","airport_congestion_1h"]);
 assert.equal(partial.unavailableSources,1,"failed optional reader is one bounded source loss");
 const cancelled=new AbortController();cancelled.abort();
 let attempted=0;
 const noCancelledReads=composeReviewedPreSupplementalReaders({
  readWeather:async()=>{attempted++;throw Error("no optional read after abort")},
  readAdsb:async()=>{attempted++;throw Error("no optional read after abort")},
  readHistory:async()=>{attempted++;throw Error("no optional read after abort")}
 });
 const stopped=await noCancelledReads({claim:{},permit:{},fieldNames:requested,signal:cancelled.signal});
 assert.deepEqual(stopped,[]);
 assert.equal(stopped.unavailableSources,0);
 assert.equal(attempted,0);
});

test("I295/T292: original ADS-B bytes reach existing protected PRE receipt path only with exact external evidence",async()=>{
 const legacy=make(),{positionBytes,reviewedPositionSha256,...base}=legacy;
 const claim={flightInstanceId:legacy.memberKey,selectedNativeTUtc:native,manifestSha256:h("manifest"),rightsSha256:h("rights"),horizon:"T-6h",cutoffUtc:"2026-12-20T06:00:00.000Z"};
 const bytes=Buffer.from(JSON.stringify({now:Date.parse("2026-12-20T05:50:05.000Z"),total:1,ac:[{hex:"4ca87c",lat:1.36,lon:103.99,seen_pos:5,alt_baro:1500}]}));
 const raw={...base,independentlyAuthenticated:true,manifestSha256:claim.manifestSha256,rightsSha256:claim.rightsSha256,
  horizon:claim.horizon,cutoffUtc:claim.cutoffUtc,responseBytes:bytes,reviewedResponseSha256:h(bytes),reviewedRequestSha256:h("exact request"),
  aircraftIcaoHex:"4ca87c",originLatitude:1.36,originLongitude:103.99,maxDistanceKm:10,fetchedAtUtc:"2026-12-20T05:50:10.000Z"};
 const args={claim,permit:{airportIcao:"WSSS"},signal:new AbortController().signal,
  fieldNames:["prior_aircraft_adsb_not_ground_reported","prior_aircraft_adsb_position_age_seconds"]};
 const read=x=>createReviewedAdsbSupplementalReader({readReviewedAdsb:async()=>x})(args);
 const a=await read(raw);
 assert.deepEqual(a.map(x=>x.value),[true,300]);
 assert.deepEqual(a,compileReviewedAdsbPreReceipt(legacy).observations);
 await assert.rejects(read({...raw,reviewedResponseSha256:h("wrong bytes")}),/V2_SOURCE_SCOPE/);
 await assert.rejects(read({...raw,independentPhysicalLinkAccepted:false}),/ORIGINAL_REVIEW_SCOPE/);
 await assert.rejects(read({...raw,positionBytes,reviewedPositionSha256}),/ORIGINAL_REVIEW_SCOPE/);
 await assert.rejects(read({...raw,reviewedRequestSha256:undefined}),/ORIGINAL_REVIEW_SCOPE/);
 assert.deepEqual(await read({...raw,aircraftIcaoHex:"123456"}),[]);
 assert.deepEqual(await read({...raw,durableReadAtUtc:"2026-12-20T05:56:00.000Z"}),[]);
});

test("F026/S014: ADS-B position and V2 conversion decode only hash-bound bytes",()=>{
 const input=make(),expected=compileReviewedAdsbPreReceipt(input);
 input.positionBytes.toString=()=>JSON.stringify({airportIcao:"WSSS",observedAtUtc:"2026-12-20T05:50:00.000Z",receivedAtUtc:"2026-12-20T05:50:10.000Z",onGround:true});
 assert.deepEqual(compileReviewedAdsbPreReceipt(input),expected);
 const bytes=Buffer.from(JSON.stringify({ac:[{hex:"4ca87c",lat:1.365,lon:103.992,seen_pos:10,alt_baro:"ground"}],total:1,now:Date.parse("2026-12-20T05:50:10.000Z")}));
 const args={responseBytes:bytes,responseSha256:h(bytes),aircraftIcaoHex:"4ca87c",originIcao:"WSSS",
  originLatitude:1.3644,originLongitude:103.9915,maxDistanceKm:10,fetchedAtUtc:"2026-12-20T05:50:12.000Z",
  durableReadAtUtc:"2026-12-20T05:50:15.000Z",predictionIssueUtc:issued};
 const candidate=compileReviewedAdsbV2PositionCandidate(args);
 bytes.toString=()=>"{}";
 bytes.valueOf=()=>Buffer.from("{}");
 assert.deepEqual(compileReviewedAdsbV2PositionCandidate(args),candidate);
});

test("independent PRE source timeout preserves completed reviewed families",async()=>{
 const {readOptionalPreSupplementalWithinWindow}=await import("../server/collection/pre.mjs");
 const parent=new AbortController();let weatherSignal;
 const read=composeReviewedPreSupplementalReaders({
  readWeather:async ({signal})=>{weatherSignal=signal;return new Promise((_,reject)=>signal.addEventListener("abort",()=>reject(Error("stopped")),{once:true}))},
  readAdsb:async()=>[{field:"prior_aircraft_adsb_not_ground_reported",value:true}],
  readHistory:async()=>[{field:"airport_congestion_1h",value:0}]
 });
 const result=await readOptionalPreSupplementalWithinWindow(read,{
  claim:{},permit:{},fieldNames:["origin_metar_wind_kt","prior_aircraft_adsb_not_ground_reported","airport_congestion_1h"],signal:parent.signal
 },Date.now()+14600);
 assert.ok(result);
 assert.deepEqual(result.map(x=>x.field),["prior_aircraft_adsb_not_ground_reported","airport_congestion_1h"]);
 assert.equal(result.unavailableSources,1);
 assert.equal(weatherSignal.aborted,true);assert.equal(parent.signal.aborted,false);
});
