import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {compileReviewedDurableNoaaTaf,createReviewedNoaaTafSupplementalReader,acquireReviewedNoaaTafOriginalOnce} from "../server/collection/noaa-taf.mjs";
import {createReviewedNoaaWeatherSupplementalReader} from "../server/collection/noaa-metar.mjs";
import {selectBoundPreFeatures} from "../server/collection/pre.mjs";
const H=s=>createHash("sha256").update(s).digest("hex");
const iso=x=>new Date(x).toISOString(),issue="2026-12-17T05:30:00.000Z",
 native="2026-12-17T12:00:00.000Z",cutoff="2026-12-17T06:00:00.000Z";
const target=Math.floor(Date.parse(native)/1000),from=target-86400,to=target+86400;
const taf=(airport,visibility="2",cover="BKN",base=800)=>({
 icaoId:airport,issueTime:"2026-12-17 03:00:00.000Z",
 validTimeFrom:from,validTimeTo:to,
 fcsts:[{timeFrom:from,timeTo:to,fcstChange:null,visib:visibility,clouds:[{cover,base}]}]
});
const raw=(rows)=>Buffer.from(JSON.stringify(rows));
const fixture=(rows=[taf("WSSS"),taf("OMAA","6+","SCT",5000)])=>{
 const responseBytes=raw(rows);
 return {
  memberKey:"leg:uv022:test",originIcao:"WSSS",destinationIcao:"OMAA",
  selectedNativeTUtc:native,predictionIssueUtc:issue,
  fetchedAtUtc:"2026-12-17T04:00:00.000Z",
  durableReadAtUtc:"2026-12-17T05:00:00.000Z",responseBytes,
  reviewedResponseSha256:H(responseBytes),reviewedPurposeSha256:H("separately reviewed NOAA TAF purpose"),
  independentRightsReviewAccepted:true
 };
};
test("F026/S005/S014: exact retained TAF bytes compile two native-T as-of categories without source IO",()=>{
 const v=compileReviewedDurableNoaaTaf(fixture());
 assert.equal(v.status,"TAF_OPTIONAL_RECEIPTS_READY");
 assert.deepEqual(v.observations.map(x=>[x.field,x.value]),
  [["origin_taf_flight_category","IFR"],["destination_taf_flight_category","VFR"]]);
 assert.deepEqual(v.missingFields,[]);
 assert.equal(v.providerCalls,0);assert.equal(v.databaseWrites,0);assert.equal(v.paidGo,false);
 assert.equal(v.sourceRightsCertifiedHere,false);
 assert.equal(v.observations[0].observedAtUtc,"2026-12-17T03:00:00.000Z");
 assert.equal(v.observations[0].availableAtUtc,"2026-12-17T05:00:00.000Z");
 const x=v.observations[0];
 assert.equal(x.memberKey,"leg:uv022:test");
 assert.equal(x.airportIcao,"WSSS");assert.equal(x.stationIcao,"WSSS");
 assert.equal(x.sourceRecordId.length,64);
});
test("F026/S014: wrong airport, ambiguous latest, TEMPO, invalid prevailing and late durable read are honest optional missingness",()=>{
 const cases=[
  [fixture([taf("OMAA")]),"NO_AIRPORT_TAF"],
  [fixture([taf("WSSS"),taf("WSSS")]),"AMBIGUOUS_LATEST_TAF"],
  [fixture([{...taf("WSSS"),fcsts:[{...taf("WSSS").fcsts[0],fcstChange:"TEMPO"}]}]),"AMBIGUOUS_FORECAST_PERIOD"],
  [fixture([taf("WSSS","?", "BKN",800)]),"NO_UNAMBIGUOUS_CEILING_VISIBILITY"],
  [{...fixture(),durableReadAtUtc:"2026-12-17T05:45:00.000Z"}, "NOT_DURABLY_AVAILABLE_BY_ISSUE"],
  [{...fixture(),predictionIssueUtc:"2026-12-17T03:00:00.000Z"}, "NOT_DURABLY_AVAILABLE_BY_ISSUE"]
 ];
 for(const [input,why] of cases){
  const v=compileReviewedDurableNoaaTaf(input);
  assert.equal(v.observations.some(x=>x.field==="origin_taf_flight_category"),false);
  assert.equal(v.missingReasons.origin_taf_flight_category,why);
 }
});
test("F026/F048: TAF source SHA, rights, issue clock and unbounded payload cannot enter PRE",()=>{
 for(const invalid of [
  {...fixture(),reviewedResponseSha256:H("foreign bytes")},
  {...fixture(),independentRightsReviewAccepted:false},
   {...fixture(),responseBytes:Buffer.alloc(1000001)},
  {...fixture(),originIcao:"WSSSX"},
  fixture([{...taf("WSSS"),issueTime:"2026-12-17 04:30:00.000Z"}])
 ]){
  assert.throws(()=>compileReviewedDurableNoaaTaf(invalid),/UV022_TAF_/);
 }
});
test("F026/S014: TAF direct compile refuses accession of unreviewed getter fields",()=>{
 for(const field of ["memberKey","responseBytes","predictionIssueUtc","independentRightsReviewAccepted"]){
  const input=fixture();let calls=0;
  Object.defineProperty(input,field,{enumerable:true,configurable:true,
   get(){calls++;throw Error("unexpected TAF getter")}});
  assert.throws(()=>compileReviewedDurableNoaaTaf(input),/REVIEWED_SOURCE_SCOPE/);
  assert.equal(calls,0);
 }
});
test("F026/S014: existing reviewed NOAA reader hands exact flight-bound receipts to original 16-field PRE selector",async()=>{
 const src=fixture(),permit={airportIcao:"WSSS"},claim={
  flightInstanceId:src.memberKey,selectedNativeTUtc:native,manifestSha256:H("manifest"),rightsSha256:H("rights")
 };
 let reads=0;
 const readReviewedTaf=async()=>{reads++;return {...src,independentlyAuthenticated:true,
  manifestSha256:claim.manifestSha256,rightsSha256:claim.rightsSha256}};
 const reader=createReviewedNoaaTafSupplementalReader({readReviewedTaf});
 const c=new AbortController(),rows=await reader({claim,permit,fieldNames:[
  "origin_taf_flight_category","destination_taf_flight_category"],signal:c.signal});
 assert.equal(reads,1);assert.equal(rows.length,2);
 const available=Date.parse("2026-12-17T04:30:00.000Z");
 const sourceDraft={memberKey:claim.flightInstanceId,status:"MATCHED_TEMPORARY_FIELD_DRAFT",temporaryFields:{
  origin_icao:{state:"observed",value:"WSSS",availableMs:available},
  destination_icao:{state:"observed",value:"OMAA",availableMs:available}
 }};
 const pre=selectBoundPreFeatures({memberKey:claim.flightInstanceId,horizon:"T-6h",
  selectedNativeTUtc:native,cutoffUtc:cutoff,issuedAtUtc:issue,
  sourceDraft,sourceRecordId:H("bound AeroDataBox original"),supplemental:rows});
 assert.equal(pre.features.find(x=>x.featureName==="origin_taf_flight_category").value,"IFR");
 assert.equal(pre.features.find(x=>x.featureName==="destination_taf_flight_category").value,"VFR");
 assert.equal(pre.features.find(x=>x.featureName==="origin_icao").value,"WSSS");
 assert.equal(pre.sourceRightsIndependentlyVerifiedHere,false);
 c.abort();
 assert.deepEqual(await reader({claim,permit,fieldNames:["origin_taf_flight_category"],signal:c.signal}),[]);
 assert.equal(reads,1);
 // A mixed signed PRE field roster can also contain METAR and historic
 // fields. A TAF adapter returns only its own verified observations.
 const mixed=await reader({claim,permit,fieldNames:["origin_metar_wind_kt","origin_taf_flight_category","prior_route_departure_delay_median_minutes"],signal:new AbortController().signal});
 assert.equal(reads,2);assert.deepEqual(mixed.map(x=>x.field),["origin_taf_flight_category"]);
 assert.deepEqual(await reader({claim,permit,fieldNames:["origin_metar_wind_kt","airport_congestion_1h"],signal:new AbortController().signal}),[]);
 assert.equal(reads,2,"non-TAF proof fields must not fetch another NOAA receipt");
 await assert.rejects(reader({claim,permit,fieldNames:["origin_taf_flight_category","origin_taf_flight_category"],signal:new AbortController().signal}),/READER_SCOPE/);
 await assert.rejects(reader({claim:{...claim,flightInstanceId:"foreign"},permit,fieldNames:["origin_taf_flight_category"],signal:new AbortController().signal}),/RECEIPT_BINDING/);
});

test("F026/S005/S008: one reviewed NOAA GET stores exact temporary bytes and independently reads back before feature use",async()=>{
 const payload=raw([taf("WSSS")]),plan={airportIcao:"WSSS",manifestSha256:H("manifest"),
  rightsSha256:H("rights"),requestSha256:H("reviewed free TAF request")};
 let admissions=0,calls=0,writes=0,reads=0,stored=null,used=false;
 const run=()=>acquireReviewedNoaaTafOriginalOnce({plan,signal:new AbortController().signal,
  authenticateReviewedPlan:async()=>true,
  admitOriginalOnce:async()=>{admissions++;if(used)return {status:"ALREADY_RESERVED"};
   used=true;return {status:"ADMITTED_ONE_GET",requestSha256:plan.requestSha256,manifestSha256:plan.manifestSha256,rightsSha256:plan.rightsSha256}},
  requestImpl:async(url,options)=>{calls++;assert.equal(options.method,"GET");
   assert.equal(options.redirect,"error");assert.equal(url,"https://aviationweather.gov/api/data/taf?ids=WSSS&format=json");
   return new Response(payload,{status:200,headers:{"content-type":"application/json"}})},
  persistExactOriginal:async({plan:p,responseBytes,responseSha256,fetchedAtUtc})=>{
   writes++;assert.deepEqual(responseBytes,payload);stored={p,responseSha256,fetchedAtUtc,bytes:responseBytes.length};
   return {committed:true}},
  readBackExactOriginal:async()=>{reads++;return {responseSha256:stored.responseSha256,
   requestSha256:plan.requestSha256,manifestSha256:plan.manifestSha256,
   rightsSha256:plan.rightsSha256,bytes:stored.bytes,
   durableReadAtUtc:new Date(Date.parse(stored.fetchedAtUtc)+1000).toISOString()}}
 });
 const result=await run();
 assert.equal(result.status,"TAF_ORIGINAL_DURABLY_VERIFIED");
 assert.equal(result.originalReadbackVerified,true);assert.equal(result.providerCalls,1);
 assert.equal(result.databaseWrites,1);assert.equal(result.paidGo,false);
 assert.equal(JSON.stringify(result).includes("fcsts"),false);
 const again=await run();assert.equal(again.status,"TAF_ADMISSION_HELD_NO_REPLAY");
 assert.equal(calls,1);assert.equal(writes,1);assert.equal(reads,1);assert.equal(admissions,2);
});
test("F026/F048/S040: NOAA acquisition no-replay on denied authority, HTTP 204, unknown COMMIT and readback mismatch",async()=>{
 const plan={airportIcao:"OMAA",manifestSha256:H("manifest"),
  rightsSha256:H("rights"),requestSha256:H("original TAF request")};
 let called=0,writes=0,reads=0;
 const standard={plan,signal:new AbortController().signal,
  authenticateReviewedPlan:async()=>true,
  admitOriginalOnce:async()=>({status:"ADMITTED_ONE_GET",requestSha256:plan.requestSha256,manifestSha256:plan.manifestSha256,rightsSha256:plan.rightsSha256}),
  requestImpl:async()=>{called++;return new Response(raw([taf("OMAA")]),{status:200})},
  persistExactOriginal:async()=>{writes++;throw Error("lost COMMIT ack")},
  readBackExactOriginal:async()=>{reads++;throw Error("readback unavailable")}
 };
 const held=await acquireReviewedNoaaTafOriginalOnce({...standard,authenticateReviewedPlan:async()=>false});
 assert.equal(held.status,"TAF_REVIEW_HELD");assert.equal(called,0);
 const noContent=await acquireReviewedNoaaTafOriginalOnce({...standard,requestImpl:async()=>{called++;return new Response(null,{status:204})}});
 assert.equal(noContent.status,"TAF_HTTP_MISSING_NO_REPLAY");assert.equal(writes,0);
 const uncertain=await acquireReviewedNoaaTafOriginalOnce(standard);
 assert.equal(uncertain.status,"TAF_CUSTODY_READBACK_UNKNOWN_NO_REPLAY");
 assert.equal(writes,1);assert.equal(reads,1);assert.equal(called,2);
 const signal=new AbortController();signal.abort();
 assert.equal((await acquireReviewedNoaaTafOriginalOnce({...standard,signal:signal.signal})).status,"TAF_STOPPED");
 assert.equal(called,2);
 const noAdmission=await acquireReviewedNoaaTafOriginalOnce({...standard,
  admitOriginalOnce:async()=>({status:"UNKNOWN_COMMIT"})});
 assert.equal(noAdmission.status,"TAF_ADMISSION_HELD_NO_REPLAY");
 assert.equal(called,2);
});

test("F048/S040: NOAA TAF 503 is failed source, not normal empty weather",async()=>{
 const plan={airportIcao:"WSSS",manifestSha256:H("manifest"),
  rightsSha256:H("rights"),requestSha256:H("503 taf request")};
 let requests=0;
 const out=await acquireReviewedNoaaTafOriginalOnce({plan,signal:new AbortController().signal,
  authenticateReviewedPlan:async()=>true,
  admitOriginalOnce:async()=>({status:"ADMITTED_ONE_GET",requestSha256:plan.requestSha256,manifestSha256:plan.manifestSha256,rightsSha256:plan.rightsSha256}),
  requestImpl:async()=>{requests++;return new Response("temporary failure",{status:503})},
  persistExactOriginal:async()=>{throw Error("should not write")},
  readBackExactOriginal:async()=>{throw Error("should not read")}});
 assert.equal(out.status,"TAF_HTTP_FAILURE_NO_REPLAY");
 assert.equal(out.httpStatus,503);assert.equal(out.databaseWrites,0);assert.equal(requests,1);
});

test("F048/S005: a METAR-signed source plan cannot be used to issue a TAF original",async()=>{
 const plan={sourceKind:"NOAA_METAR",airportIcao:"WSSS",manifestSha256:H("manifest"),
  rightsSha256:H("rights"),requestSha256:H("wrong NOAA product")};
 let attempts=0;
 await assert.rejects(acquireReviewedNoaaTafOriginalOnce({plan,
  signal:new AbortController().signal,
  authenticateReviewedPlan:async()=>{attempts++;return true},
  admitOriginalOnce:async()=>{attempts++;return {status:"ADMITTED_ONE_GET"}},
  persistExactOriginal:async()=>{attempts++},
  readBackExactOriginal:async()=>{attempts++},
  requestImpl:async()=>{attempts++;return new Response(null,{status:204})}
 }),/UV022_TAF_ACQUISITION_SCOPE/);
 assert.equal(attempts,0);
});

test("F026/F048: TAF original also freezes reviewed airport/hash controls before any asynchronous signed admission",async()=>{
 const plan={sourceKind:"NOAA_TAF",airportIcao:"WSSS",manifestSha256:H("manifest"),
  rightsSha256:H("rights"),requestSha256:H("WSSS TAF")};
 const original=plan.requestSha256,body=Buffer.from(JSON.stringify([taf("WSSS")]));
 let get=0,read;
 const out=await acquireReviewedNoaaTafOriginalOnce({plan,signal:new AbortController().signal,
  authenticateReviewedPlan:async()=>true,
  admitOriginalOnce:async p=>{
   plan.airportIcao="OMAA";plan.requestSha256=H("wrong");
   assert.equal(p.airportIcao,"WSSS");return {status:"ADMITTED_ONE_GET",requestSha256:original,manifestSha256:p.manifestSha256,rightsSha256:p.rightsSha256}},
  requestImpl:async url=>{
   get++;assert.equal(url,"https://aviationweather.gov/api/data/taf?ids=WSSS&format=json");
   return new Response(body,{status:200})},
  persistExactOriginal:async x=>{
   read={responseSha256:x.responseSha256,requestSha256:original,
    manifestSha256:x.plan.manifestSha256,rightsSha256:x.plan.rightsSha256,
    bytes:body.length,durableReadAtUtc:x.fetchedAtUtc};
   return {committed:true}},
  readBackExactOriginal:async()=>read
 });
 assert.equal(out.status,"TAF_ORIGINAL_DURABLY_VERIFIED");
 assert.equal(get,1);assert.equal(out.responseSha256,H(body));
});

test("F026/F048 I264/T261: corrupted TAF airport remains missing while valid peer is preserved",()=>{
 const badOrigin={...taf("WSSS"),issueTime:"2026-12-17 04:30:00.000Z"};
 const goodDest=taf("OMAA","6+","SCT",5000);
 const one=compileReviewedDurableNoaaTaf(fixture([taf("WSSS"),badOrigin,goodDest]));
 assert.deepEqual(one.observations.map(x=>[x.field,x.value]),[["destination_taf_flight_category","VFR"]]);
 assert.equal(one.missingReasons.origin_taf_flight_category,"MALFORMED_TAF_AIRPORT");
 assert.equal(one.missingFields.includes("origin_taf_flight_category"),true);
 assert.equal(one.providerCalls,0);assert.equal(one.databaseWrites,0);
 const badDest={...taf("OMAA"),fcsts:[{...taf("OMAA").fcsts[0],timeTo:from-1}]};
 const two=compileReviewedDurableNoaaTaf(fixture([taf("WSSS"),badDest]));
 assert.deepEqual(two.observations.map(x=>[x.field,x.value]),[["origin_taf_flight_category","IFR"]]);
 assert.equal(two.missingReasons.destination_taf_flight_category,"MALFORMED_TAF_AIRPORT");
 assert.equal(two.paidGo,false);
 assert.throws(()=>compileReviewedDurableNoaaTaf(fixture([badOrigin,badDest])),/MALFORMED_AIRPORT_NO_USABLE_PEER/);
});

test("F026/I273/T270 signed T6 TAF selects both airports but rejects foreign horizon/cutoff",async()=>{
 const src=fixture(),pin={horizon:"T-6h",cutoffUtc:cutoff};
 const claim={flightInstanceId:src.memberKey,selectedNativeTUtc:native,manifestSha256:H("manifest"),rightsSha256:H("rights"),...pin};
 let raw={...src,...pin,independentlyAuthenticated:true,manifestSha256:claim.manifestSha256,rightsSha256:claim.rightsSha256};
 const reader=createReviewedNoaaTafSupplementalReader({readReviewedTaf:async()=>raw});
 const args={claim,permit:{airportIcao:"WSSS"},fieldNames:["origin_taf_flight_category","destination_taf_flight_category"],signal:new AbortController().signal};
 assert.deepEqual((await reader(args)).map(x=>x.value),["IFR","VFR"]);
 raw={...raw,horizon:"T-24h"};
 await assert.rejects(reader(args),/RECEIPT_BINDING/);
 raw={...raw,horizon:"T-6h",cutoffUtc:"2026-12-17T06:00:01.000Z"};
 await assert.rejects(reader(args),/RECEIPT_BINDING/);
 raw={...raw,cutoffUtc:cutoff,predictionIssueUtc:cutoff};
 await assert.rejects(reader(args),/RECEIPT_BINDING/);
});

test("I298/T295: separately reviewed origin and destination TAF originals share one weather reader without peer loss",async()=>{
 const {bindReviewedPreSupplementalConnection}=await import("../server/collection/adsb-pre.mjs");
 const src=fixture(),claim={flightInstanceId:src.memberKey,selectedNativeTUtc:native,manifestSha256:H("manifest"),rightsSha256:H("rights"),horizon:"T-6h",cutoffUtc:cutoff};
 const pin=(rows,station)=>({...fixture(rows),independentlyAuthenticated:true,manifestSha256:claim.manifestSha256,rightsSha256:claim.rightsSha256,horizon:claim.horizon,cutoffUtc:claim.cutoffUtc,reviewedStationIcao:station});
 const args={claim,permit:{airportIcao:"WSSS"},fieldNames:["origin_taf_flight_category","destination_taf_flight_category"],signal:new AbortController().signal};
 let originCalls=0,destinationCalls=0;
 const build=(bad=false)=>bindReviewedPreSupplementalConnection({reviewedSupplementalSources:{
  readReviewedTaf:async q=>{originCalls++;assert.deepEqual(q.fieldNames,[args.fieldNames[0]]);return pin([taf("WSSS")],"WSSS")},
  readReviewedDestinationTaf:async q=>{destinationCalls++;assert.deepEqual(q.fieldNames,[args.fieldNames[1]]);if(bad)throw Error("unavailable destination original");return pin([taf("OMAA","6+","SCT",5000)],"OMAA")}
 }});
 const rows=await build()(args);
 assert.deepEqual(rows.map(x=>x.value),["IFR","VFR"]);assert.equal(rows.unavailableSources,0);
 const partial=await build(true)(args);
 assert.deepEqual(partial.map(x=>x.value),["IFR"]);assert.equal(partial.unavailableSources,1);
 const dest=await build()({...args,fieldNames:[args.fieldNames[1]]});
 assert.deepEqual(dest.map(x=>x.value),["VFR"]);assert.equal(originCalls,2);assert.equal(destinationCalls,3);
 const foreign=bindReviewedPreSupplementalConnection({reviewedSupplementalSources:{readReviewedDestinationTaf:async()=>pin([taf("OMAA")],"WSSS")}});
 assert.deepEqual(await foreign({...args,fieldNames:[args.fieldNames[1]]}),[]);
});

test("F026/S005: NOAA TAF UTC issue-time formats are invariant to worker timezone and reject ambiguous offsets",()=>{
 const utcNoSuffix={...taf("WSSS"),issueTime:"2026-12-17 03:00:00"};
 const utcIso={...taf("OMAA","6+","SCT",5000),issueTime:"2026-12-17T03:00:00.000Z"};
 const v=compileReviewedDurableNoaaTaf(fixture([utcNoSuffix,utcIso]));
 assert.deepEqual(v.observations.map(x=>[x.field,x.observedAtUtc,x.value]),[
  ["origin_taf_flight_category","2026-12-17T03:00:00.000Z","IFR"],
  ["destination_taf_flight_category","2026-12-17T03:00:00.000Z","VFR"]
 ]);
 for(const ambiguous of [
  "2026-12-17 03:00:00-08:00","2026-12-17 03:00:00 PST",
  "2026-02-30 03:00:00","2026-12-17 03:00","2026-12-17 03:00:00+00:00"
 ]){
  const result=compileReviewedDurableNoaaTaf(fixture([
   {...taf("WSSS"),issueTime:ambiguous},utcIso
  ]));
  assert.equal(result.missingReasons.origin_taf_flight_category,"MALFORMED_TAF_AIRPORT");
  assert.deepEqual(result.observations.map(x=>x.field),["destination_taf_flight_category"]);
 }
});

test("F026/S014: TAF parses the reviewed bytes even when a caller overrides Buffer decoding",()=>{
 const input=fixture(),expected=compileReviewedDurableNoaaTaf(input);
 input.responseBytes.toString=()=>JSON.stringify([taf("WSSS","6+","SCT",5000)]);
 assert.deepEqual(compileReviewedDurableNoaaTaf(input),expected);
});

test("I399/T396: independently reviewed origin TAF survives stalled destination TAF within one PRE deadline",async()=>{
 const src=fixture(),claim={flightInstanceId:src.memberKey,selectedNativeTUtc:native,
  manifestSha256:H("manifest"),rightsSha256:H("rights")},permit={airportIcao:"WSSS"};
 const parent=new AbortController();let destinationSignal,originReads=0,destinationReads=0;
 const reader=createReviewedNoaaWeatherSupplementalReader({
  readReviewedTaf:async()=>{originReads++;return {...src,independentlyAuthenticated:true,
   reviewedStationIcao:"WSSS",manifestSha256:claim.manifestSha256,rightsSha256:claim.rightsSha256}},
  readReviewedDestinationTaf:async({signal})=>{destinationSignal=signal;destinationReads++;
   return new Promise((_,reject)=>signal.addEventListener("abort",
    ()=>reject(Error("destination held")),{once:true}))}
 });
 const rows=await reader({claim,permit,
  fieldNames:["origin_taf_flight_category","destination_taf_flight_category"],
  signal:parent.signal,readUntilMs:Date.now()+340});
 assert.deepEqual(rows.map(x=>x.field),["origin_taf_flight_category"]);
 assert.equal(rows[0].value,"IFR");assert.equal(rows.unavailableSources,1);
 assert.equal(originReads,1);assert.equal(destinationReads,1);
 assert.equal(destinationSignal.aborted,true);assert.equal(parent.signal.aborted,false);
});
