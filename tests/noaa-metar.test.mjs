import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {compileReviewedDurableNoaaMetar,createReviewedNoaaMetarSupplementalReader,createReviewedNoaaWeatherSupplementalReader,acquireReviewedNoaaMetarOriginalOnce} from "../server/collection/noaa-metar.mjs";
import {selectBoundPreFeatures} from "../server/collection/pre.mjs";
const h=x=>createHash("sha256").update(x).digest("hex");
const issue="2026-12-17T05:30:00.000Z",native="2026-12-17T12:00:00.000Z";
const observed="2026-12-17T05:00:00.000Z";
const row=(p={})=>({icaoId:"WSSS",metarType:"METAR",obsTime:Date.parse(observed)/1000,visib:"2",wspd:12,...p});
const receipt=(records=[row()])=>{const responseBytes=Buffer.from(JSON.stringify(records));return {
 memberKey:"leg:metar:test",originIcao:"WSSS",selectedNativeTUtc:native,predictionIssueUtc:issue,
 fetchedAtUtc:"2026-12-17T05:10:00.000Z",durableReadAtUtc:"2026-12-17T05:20:00.000Z",
 responseBytes,reviewedResponseSha256:h(responseBytes),reviewedPurposeSha256:h("NOAA reviewed purpose"),
 independentRightsReviewAccepted:true};};
test("F026/S005: exact authenticated origin METAR feeds existing as-of PRE without source operations",()=>{
 const r=compileReviewedDurableNoaaMetar(receipt());
 assert.deepEqual(r.observations.map(x=>[x.field,x.value]),
  [["origin_metar_visibility_m",3219],["origin_metar_wind_kt",12]]);
 assert.equal(r.observations[0].observedAtUtc,observed);
 assert.equal(r.observations[0].stationDistanceKm,0);
 assert.equal(r.sourceRightsCertifiedHere,false);
 assert.equal(r.providerCalls,0);assert.equal(r.databaseWrites,0);assert.equal(r.paidGo,false);
 const x=selectBoundPreFeatures({memberKey:"leg:metar:test",horizon:"T-6h",selectedNativeTUtc:native,
  cutoffUtc:"2026-12-17T06:00:00.000Z",issuedAtUtc:issue,sourceRecordId:h("ADB original"),
  sourceDraft:{memberKey:"leg:metar:test",status:"MATCHED_TEMPORARY_FIELD_DRAFT",
   temporaryFields:{origin_icao:{state:"observed",value:"WSSS",availableMs:Date.parse("2026-12-17T04:45:00.000Z")}}},
  supplemental:r.observations});
 assert.equal(x.features.find(f=>f.featureName==="origin_metar_visibility_m").value,3219);
 assert.equal(x.features.find(f=>f.featureName==="origin_metar_wind_kt").value,12);
 assert.equal(x.features.find(f=>f.featureName==="origin_icao").value,"WSSS");
});
test("F026/S014: ambiguous, stale, foreign and late observations remain missing",()=>{
 for(const [r,why] of [
  [receipt([row({icaoId:"OMAA"})]),"NO_VALID_PREISSUE_METAR"],
  [receipt([row(),row()]),"AMBIGUOUS_LATEST_METAR"],
  [receipt([row({obsTime:Date.parse("2026-12-16T23:00:00.000Z")/1000})]),"NO_VALID_PREISSUE_METAR"],
  [{...receipt(),durableReadAtUtc:"2026-12-17T05:31:00.000Z"},"NOT_DURABLY_AVAILABLE_BY_ISSUE"]]){
  const out=compileReviewedDurableNoaaMetar(r);
  assert.deepEqual(out.observations,[]);
  assert.equal(out.missingReasons.origin_metar_visibility_m,why);
 }
});
test("F026/S014: 10+ is a bound not an exact visibility; independently valid wind survives",()=>{
 const x=compileReviewedDurableNoaaMetar(receipt([row({visib:"10+",wspd:11})]));
 assert.deepEqual(x.observations.map(y=>[y.field,y.value]),[["origin_metar_wind_kt",11]]);
 assert.equal(x.missingReasons.origin_metar_visibility_m,"NO_EXACT_VALID_METAR_VALUE");
});
test("F026/F048: reviewed bytes, rights and airport are mandatory",()=>{
 for(const bad of [
  {...receipt(),reviewedResponseSha256:h("different")},
  {...receipt(),independentRightsReviewAccepted:false},
  {...receipt(),originIcao:"WSSSX"},
  {...receipt(),responseBytes:Buffer.alloc(1000001)}
 ])assert.throws(()=>compileReviewedDurableNoaaMetar(bad),/UV022_METAR_/);
});
test("F026/S014: METAR direct compile refuses accession of unreviewed getter fields",()=>{
 for(const field of ["memberKey","responseBytes","predictionIssueUtc","independentRightsReviewAccepted"]){
  const input=receipt();let calls=0;
  Object.defineProperty(input,field,{enumerable:true,configurable:true,
   get(){calls++;throw Error("unexpected METAR getter")}});
  assert.throws(()=>compileReviewedDurableNoaaMetar(input),/REVIEWED_SOURCE_SCOPE/);
  assert.equal(calls,0);
 }
});
test("F026/S014: scoped reader never fetches unrelated optional peers or accepts foreign flight",async()=>{
 const r=receipt(),claim={flightInstanceId:r.memberKey,selectedNativeTUtc:native,
  manifestSha256:h("manifest"),rightsSha256:h("rights")},permit={airportIcao:"WSSS"};
 let reads=0;const reader=createReviewedNoaaMetarSupplementalReader({readReviewedMetar:async()=>{reads++;return {...r,
  independentlyAuthenticated:true,manifestSha256:claim.manifestSha256,rightsSha256:claim.rightsSha256}}});
 const signal=new AbortController().signal;
 assert.deepEqual(await reader({claim,permit,fieldNames:["origin_taf_flight_category"],signal}),[]);
 assert.equal(reads,0);
 assert.deepEqual((await reader({claim,permit,fieldNames:["origin_metar_wind_kt","origin_taf_flight_category"],signal})).map(x=>x.field),["origin_metar_wind_kt"]);
 await assert.rejects(reader({claim:{...claim,flightInstanceId:"foreign"},permit,fieldNames:["origin_metar_wind_kt"],signal}),/RECEIPT_BINDING/);
 const c=new AbortController();c.abort();
 assert.deepEqual(await reader({claim,permit,fieldNames:["origin_metar_wind_kt"],signal:c.signal}),[]);
 assert.equal(reads,2);
 await assert.rejects(reader({claim,permit,fieldNames:["origin_metar_wind_kt","origin_metar_wind_kt"],signal}),/READER_SCOPE/);
});

test("F026/S014/S019: one PRE callback isolates failing TAF, preserving actual METAR and bounded failure telemetry",async()=>{
 const base=receipt(),claim={flightInstanceId:base.memberKey,selectedNativeTUtc:native,
  manifestSha256:h("manifest"),rightsSha256:h("rights")},permit={airportIcao:"WSSS"};
 let metarReads=0,tafReads=0;
 const reader=createReviewedNoaaWeatherSupplementalReader({
  readReviewedMetar:async()=>{metarReads++;return {...base,independentlyAuthenticated:true,
   manifestSha256:claim.manifestSha256,rightsSha256:claim.rightsSha256}},
  readReviewedTaf:async()=>{tafReads++;throw Error("temporary optional TAF archive unavailable")}
 });
 const got=await reader({claim,permit,fieldNames:[
  "origin_metar_wind_kt","origin_taf_flight_category"],signal:new AbortController().signal});
 assert.deepEqual(got.map(x=>x.field),["origin_metar_wind_kt"]);
 assert.equal(got[0].value,12);assert.equal(got.unavailableSources,1);
 assert.equal(metarReads,1);assert.equal(tafReads,1);
 assert.equal(Object.keys(got).includes("unavailableSources"),false);
 assert.equal(JSON.stringify(got).includes("unavailableSources"),false);
});

test("F026/S014: no optional peer is fetched unless its original feature fields are selected",async()=>{
 const r=receipt(),claim={flightInstanceId:r.memberKey,selectedNativeTUtc:native,
  manifestSha256:h("manifest"),rightsSha256:h("rights")},permit={airportIcao:"WSSS"};
 let calls=0;
 const reader=createReviewedNoaaWeatherSupplementalReader({
  readReviewedMetar:async()=>{calls++;return {...r,independentlyAuthenticated:true,
   manifestSha256:claim.manifestSha256,rightsSha256:claim.rightsSha256}}
 });
 const result=await reader({claim,permit,fieldNames:["origin_taf_flight_category"],
  signal:new AbortController().signal});
 assert.deepEqual(result,[]);assert.equal(result.unavailableSources,0);assert.equal(calls,0);
 const signal=new AbortController();signal.abort();
 const stop=await reader({claim,permit,fieldNames:["origin_metar_wind_kt"],signal:signal.signal});
 assert.deepEqual(stop,[]);assert.equal(stop.unavailableSources,0);assert.equal(calls,0);
});

test("F026/F048/S005: reviewed free METAR GET is one-shot with exact temporary SHA and independent readback",async()=>{
 const plan={sourceKind:"NOAA_METAR",airportIcao:"WSSS",manifestSha256:h("manifest"),
  rightsSha256:h("rights"),requestSha256:h("reviewed METAR GET")};
 const payload=Buffer.from(JSON.stringify([row()]));let admissions=0,calls=0,writes=0,reads=0,stored=null;
 const run=()=>acquireReviewedNoaaMetarOriginalOnce({plan,signal:new AbortController().signal,
  authenticateReviewedPlan:async p=>p.sourceKind==="NOAA_METAR",
  admitOriginalOnce:async()=>{admissions++;return admissions===1?
   {status:"ADMITTED_ONE_GET",requestSha256:plan.requestSha256,manifestSha256:plan.manifestSha256,rightsSha256:plan.rightsSha256}:{status:"ALREADY_RESERVED"}},
  requestImpl:async(url,opts)=>{
   calls++;assert.equal(url,"https://aviationweather.gov/api/data/metar?ids=WSSS&format=json");
   assert.equal(opts.method,"GET");assert.equal(opts.redirect,"error");
   return new Response(payload,{status:200});
  },
  persistExactOriginal:async({responseBytes,responseSha256,fetchedAtUtc})=>{
   writes++;assert.deepEqual(responseBytes,payload);
   stored={responseSha256,fetchedAtUtc};return {committed:true};
  },
  readBackExactOriginal:async()=>{reads++;return {
   responseSha256:stored.responseSha256,requestSha256:plan.requestSha256,
   manifestSha256:plan.manifestSha256,rightsSha256:plan.rightsSha256,
   bytes:payload.length,durableReadAtUtc:new Date(Date.parse(stored.fetchedAtUtc)+1000).toISOString()};
  }
 });
 const ok=await run();assert.equal(ok.status,"METAR_ORIGINAL_DURABLY_VERIFIED");
 assert.equal(ok.originalReadbackVerified,true);assert.equal(ok.paidGo,false);
 const again=await run();assert.equal(again.status,"METAR_ADMISSION_HELD_NO_REPLAY");
 assert.equal(calls,1);assert.equal(writes,1);assert.equal(reads,1);
});
test("F048: wrong NOAA METAR product and unknown COMMIT fail without a replay",async()=>{
 const plan={sourceKind:"NOAA_METAR",airportIcao:"WSSS",manifestSha256:h("manifest"),
  rightsSha256:h("rights"),requestSha256:h("approved METAR request")};
 const signal=new AbortController().signal;
 let gets=0,writes=0,reads=0;
 const args={plan,signal,authenticateReviewedPlan:async()=>true,
  admitOriginalOnce:async()=>({status:"ADMITTED_ONE_GET",requestSha256:plan.requestSha256,manifestSha256:plan.manifestSha256,rightsSha256:plan.rightsSha256}),
  requestImpl:async()=>{gets++;return new Response(JSON.stringify([row()]),{status:200})},
  persistExactOriginal:async()=>{writes++;throw Error("unknown commit ACK")},
  readBackExactOriginal:async()=>{reads++;throw Error("readback unavailable")}};
 await assert.rejects(acquireReviewedNoaaMetarOriginalOnce({...args,plan:{...plan,sourceKind:"NOAA_TAF"}}),/UV022_METAR_ACQUISITION_SCOPE/);
 assert.equal(gets,0);
 const unknown=await acquireReviewedNoaaMetarOriginalOnce(args);
 assert.equal(unknown.status,"METAR_CUSTODY_READBACK_UNKNOWN_NO_REPLAY");
 assert.equal(gets,1);assert.equal(writes,1);assert.equal(reads,1);
 const noContent=await acquireReviewedNoaaMetarOriginalOnce({...args,requestImpl:async()=>{gets++;return new Response(null,{status:204})}});
 assert.equal(noContent.status,"METAR_HTTP_MISSING_NO_REPLAY");assert.equal(writes,1);
});

test("F048/S040: HTTP 503 is source failure, not missing METAR, and cannot write custody",async()=>{
 const plan={sourceKind:"NOAA_METAR",airportIcao:"WSSS",manifestSha256:h("manifest"),
  rightsSha256:h("rights"),requestSha256:h("503 metar request")};
 let requests=0,writes=0;
 const out=await acquireReviewedNoaaMetarOriginalOnce({plan,signal:new AbortController().signal,
  authenticateReviewedPlan:async()=>true,
  admitOriginalOnce:async()=>({status:"ADMITTED_ONE_GET",requestSha256:plan.requestSha256,manifestSha256:plan.manifestSha256,rightsSha256:plan.rightsSha256}),
  requestImpl:async()=>{requests++;return new Response("temporary service failure",{status:503})},
  persistExactOriginal:async()=>{writes++;throw Error("forbidden")},
  readBackExactOriginal:async()=>{throw Error("forbidden")}});
 assert.equal(out.status,"METAR_HTTP_FAILURE_NO_REPLAY");assert.equal(out.httpStatus,503);
 assert.equal(out.providerCalls,1);assert.equal(out.databaseWrites,0);
 assert.equal(requests,1);assert.equal(writes,0);
});

test("F026/F048: a mutable NOAA reviewed selector cannot retarget its admitted GET or original custody after an await",async()=>{
 const mutable={sourceKind:"NOAA_METAR",airportIcao:"WSSS",
  manifestSha256:h("manifest"),rightsSha256:h("rights"),
  requestSha256:h("original WSSS METAR")};
 const wanted=mutable.requestSha256,body=Buffer.from(JSON.stringify([row()]));
 let called=0,write=null;
 const result=await acquireReviewedNoaaMetarOriginalOnce({
  plan:mutable,signal:new AbortController().signal,
  authenticateReviewedPlan:async p=>{assert.notStrictEqual(p,mutable);return true},
  admitOriginalOnce:async p=>{
   assert.equal(p.airportIcao,"WSSS");assert.equal(p.requestSha256,wanted);
   mutable.airportIcao="OMAA";mutable.requestSha256=h("retarget");
   assert.equal(p.airportIcao,"WSSS");
   return {status:"ADMITTED_ONE_GET",requestSha256:wanted,manifestSha256:p.manifestSha256,rightsSha256:p.rightsSha256}},
  requestImpl:async(url)=>{
   called++;assert.equal(url,"https://aviationweather.gov/api/data/metar?ids=WSSS&format=json");
   return new Response(body,{status:200})},
  persistExactOriginal:async x=>{
   write=x;assert.equal(x.plan.airportIcao,"WSSS");
   assert.equal(x.responseSha256,h(body));
   x.responseBytes.fill(0);
   return {committed:true}},
  readBackExactOriginal:async ({plan:p,responseSha256})=>{
   assert.equal(p.airportIcao,"WSSS");assert.equal(p.requestSha256,wanted);
   assert.equal(responseSha256,h(body));
   return {responseSha256,requestSha256:wanted,
    manifestSha256:p.manifestSha256,rightsSha256:p.rightsSha256,
    bytes:body.length,durableReadAtUtc:new Date().toISOString()}}
 });
 assert.equal(result.status,"METAR_ORIGINAL_DURABLY_VERIFIED");
 assert.equal(result.responseSha256,h(body));assert.equal(result.bytes,body.length);
 assert.equal(called,1);assert.notStrictEqual(write.responseBytes,body);
});
test("F048: NOAA hidden, getter and inherited signed-plan controls fail closed before any provider or storage operation",async()=>{
 const raw={sourceKind:"NOAA_METAR",airportIcao:"WSSS",manifestSha256:h("manifest"),
  rightsSha256:h("rights"),requestSha256:h("request")};
 let calls=0;
 const options={signal:new AbortController().signal,
  authenticateReviewedPlan:async()=>{calls++;return true},
  admitOriginalOnce:async()=>{calls++;return {status:"ADMITTED_ONE_GET"}},
  requestImpl:async()=>{calls++;return new Response(null,{status:204})},
  persistExactOriginal:async()=>{calls++},
  readBackExactOriginal:async()=>{calls++}};
 const hidden={...raw};Object.defineProperty(hidden,"secret",{value:"x",enumerable:false});
 const accessor={...raw};Object.defineProperty(accessor,"airportIcao",{enumerable:true,get(){throw Error("getter must not run")}});
 const inherited=Object.assign(Object.create({authority:true}),raw);
 for(const p of [hidden,accessor,inherited]){
  await assert.rejects(acquireReviewedNoaaMetarOriginalOnce({...options,plan:p}),/UV022_METAR_ACQUISITION_SCOPE/);
 }
 assert.equal(calls,0);
});

test("F026/F048: externally reviewed NOAA rights/manifest/request admission must match every frozen control before a GET",async()=>{
 const plan={sourceKind:"NOAA_METAR",airportIcao:"WSSS",manifestSha256:h("manifest"),
  rightsSha256:h("rights"),requestSha256:h("admitted request")};
 let gets=0;
 const base={plan,signal:new AbortController().signal,
  authenticateReviewedPlan:async()=>true,
  requestImpl:async()=>{gets++;return new Response("[]",{status:200})},
  persistExactOriginal:async()=>{throw Error("not admitted")},
  readBackExactOriginal:async()=>{throw Error("not admitted")}};
 for(const receipt of [
  {status:"ADMITTED_ONE_GET",requestSha256:plan.requestSha256,
   manifestSha256:h("different manifest"),rightsSha256:plan.rightsSha256},
  {status:"ADMITTED_ONE_GET",requestSha256:plan.requestSha256,
   manifestSha256:plan.manifestSha256,rightsSha256:h("different rights")},
  {status:"ADMITTED_ONE_GET",requestSha256:h("wrong original"),
   manifestSha256:plan.manifestSha256,rightsSha256:plan.rightsSha256},
  {status:"ADMITTED_ONE_GET",requestSha256:plan.requestSha256},
  Object.assign(Object.create({owner:true}),{status:"ADMITTED_ONE_GET",
   requestSha256:plan.requestSha256,manifestSha256:plan.manifestSha256,
   rightsSha256:plan.rightsSha256})
 ]){
  const result=await acquireReviewedNoaaMetarOriginalOnce({
   ...base,admitOriginalOnce:async()=>receipt});
  assert.equal(result.status,"METAR_ADMISSION_HELD_NO_REPLAY");
 }
 assert.equal(gets,0);
});

test("F048/S014: independently read NOAA METAR raw custody cannot execute a getter after one original write",async()=>{
 const p={sourceKind:"NOAA_METAR",airportIcao:"WSSS",
  manifestSha256:h("guarded metar manifest"),
  rightsSha256:h("guarded metar rights"),
  requestSha256:h("guarded metar request")};
 let calls=0,writes=0,reads=0,getters=0,stored;
 const output=await acquireReviewedNoaaMetarOriginalOnce({
  plan:p,signal:new AbortController().signal,
  authenticateReviewedPlan:async()=>true,
  admitOriginalOnce:async()=>({status:"ADMITTED_ONE_GET",
   requestSha256:p.requestSha256,manifestSha256:p.manifestSha256,
   rightsSha256:p.rightsSha256}),
  requestImpl:async()=>{calls++;return new Response(
   Buffer.from(JSON.stringify([row()])),{status:200})},
  persistExactOriginal:async({responseSha256,fetchedAtUtc})=>{
   writes++;stored={responseSha256,fetchedAtUtc};return {committed:true}},
  readBackExactOriginal:async()=>{
   reads++;
   const v={requestSha256:p.requestSha256,
    manifestSha256:p.manifestSha256,rightsSha256:p.rightsSha256,
    bytes:Buffer.from(JSON.stringify([row()])).length,
    durableReadAtUtc:new Date(Date.parse(stored.fetchedAtUtc)+1000).toISOString()};
   Object.defineProperty(v,"responseSha256",{enumerable:true,
    get(){getters++;throw Error("readback accessor forbidden")}});
   return v;
  }
 });
 assert.equal(output.status,"METAR_CUSTODY_UNVERIFIED_NO_REPLAY");
 assert.equal(output.originalReadbackVerified,false);
 assert.deepEqual([calls,writes,reads,getters],[1,1,1,0]);
});

test("F026/I273/T270 signed T6 METAR binds exact horizon/cutoff and isolates foreign or late source",async()=>{
 const source=receipt(),signal=new AbortController().signal;
 const pin={horizon:"T-6h",cutoffUtc:"2026-12-17T06:00:00.000Z"};
 const claim={flightInstanceId:source.memberKey,selectedNativeTUtc:native,manifestSha256:h("manifest"),rightsSha256:h("rights"),...pin};
 let raw={...source,...pin,independentlyAuthenticated:true,manifestSha256:claim.manifestSha256,rightsSha256:claim.rightsSha256},reads=0;
 const reader=createReviewedNoaaMetarSupplementalReader({readReviewedMetar:async()=>{reads++;return raw}});
 const args={claim,permit:{airportIcao:"WSSS"},fieldNames:["origin_metar_wind_kt"],signal};
 assert.deepEqual((await reader(args)).map(x=>x.value),[12]);
 raw={...raw,horizon:"T-24h"};
 await assert.rejects(reader(args),/RECEIPT_BINDING/);
 raw={...raw,horizon:pin.horizon,cutoffUtc:"2026-12-17T05:59:59.000Z"};
 await assert.rejects(reader(args),/RECEIPT_BINDING/);
 raw={...raw,cutoffUtc:pin.cutoffUtc,predictionIssueUtc:pin.cutoffUtc};
 await assert.rejects(reader(args),/RECEIPT_BINDING/);
 await assert.rejects(reader({...args,claim:{...claim,cutoffUtc:undefined}}),/RECEIPT_BINDING/);
 assert.equal(reads,5);
});

test("F026/S008/S019 I277/T274: NOAA METAR and TAF reviewed readers start concurrently and one failure preserves real METAR",async()=>{
 const base=receipt(),claim={flightInstanceId:base.memberKey,selectedNativeTUtc:native,
  manifestSha256:h("manifest"),rightsSha256:h("rights")},permit={airportIcao:"WSSS"};
 let releaseMetar,startedMetar=0,startedTaf=0;
 const waitMetar=new Promise(resolve=>{releaseMetar=resolve});
 const reader=createReviewedNoaaWeatherSupplementalReader({
  readReviewedMetar:async()=>{startedMetar++;await waitMetar;return {...base,independentlyAuthenticated:true,
   manifestSha256:claim.manifestSha256,rightsSha256:claim.rightsSha256}},
  readReviewedTaf:async()=>{startedTaf++;throw Error("TAF independent source offline")}
 });
 const running=reader({claim,permit,
  fieldNames:["origin_metar_wind_kt","origin_taf_flight_category"],
  signal:new AbortController().signal});
 assert.equal(startedMetar,1);
 assert.equal(startedTaf,1,"TAF attempts its own reviewed read while METAR waits");
 releaseMetar();
 const out=await running;
 assert.deepEqual(out.map(x=>x.field),["origin_metar_wind_kt"]);
 assert.equal(out[0].value,12);
 assert.equal(out.unavailableSources,1);
 assert.equal(out.length,1);
});

test("F048/S014: NOAA original never invokes a post-COMMIT ACK getter and still verifies exact independent custody",async()=>{
 const plan={sourceKind:"NOAA_METAR",airportIcao:"WSSS",
  manifestSha256:h("ack manifest"),rightsSha256:h("ack rights"),requestSha256:h("ack request")};
 const payload=Buffer.from(JSON.stringify([row()]));let wrote=0,read=0,accesses=0,stored;
 const result=await acquireReviewedNoaaMetarOriginalOnce({
  plan,signal:new AbortController().signal,
  authenticateReviewedPlan:async()=>true,
  admitOriginalOnce:async p=>({status:"ADMITTED_ONE_GET",requestSha256:p.requestSha256,
   manifestSha256:p.manifestSha256,rightsSha256:p.rightsSha256}),
  requestImpl:async()=>new Response(payload,{status:200}),
  persistExactOriginal:async({responseSha256,fetchedAtUtc})=>{
   wrote++;stored={responseSha256,fetchedAtUtc};
   const ack={};
   Object.defineProperty(ack,"committed",{enumerable:true,get(){accesses++;throw Error("hostile getter")}});
   return ack;
  },
  readBackExactOriginal:async()=>{read++;return {responseSha256:stored.responseSha256,
   requestSha256:plan.requestSha256,manifestSha256:plan.manifestSha256,
   rightsSha256:plan.rightsSha256,bytes:payload.length,
   durableReadAtUtc:new Date(Date.parse(stored.fetchedAtUtc)+1000).toISOString()}}
 });
 assert.equal(result.status,"METAR_ORIGINAL_DURABLY_VERIFIED");
 assert.equal(result.commitAcknowledged,false);
 assert.equal(result.originalReadbackVerified,true);
 assert.deepEqual([wrote,read,accesses],[1,1,0]);
});

test("F026/S014: METAR parses the reviewed bytes even when a caller overrides Buffer decoding",()=>{
 const input=receipt(),expected=compileReviewedDurableNoaaMetar(input);
 input.responseBytes.toString=()=>JSON.stringify([row({wspd:99})]);
 assert.deepEqual(compileReviewedDurableNoaaMetar(input),expected);
});

test("I399/T396: a timed-out TAF read cannot erase independently authenticated METAR PRE fields",async()=>{
 const {composeReviewedPreSupplementalReaders}=await import("../server/collection/adsb-pre.mjs");
 const r=receipt(),claim={flightInstanceId:r.memberKey,selectedNativeTUtc:native,
  manifestSha256:h("manifest"),rightsSha256:h("rights")},permit={airportIcao:"WSSS"};
 const controller=new AbortController();let blockedSignal,metarReads=0,tafReads=0;
 const weather=createReviewedNoaaWeatherSupplementalReader({
  readReviewedMetar:async()=>{metarReads++;return {...r,independentlyAuthenticated:true,
   manifestSha256:claim.manifestSha256,rightsSha256:claim.rightsSha256}},
  readReviewedTaf:async({signal})=>{tafReads++;blockedSignal=signal;return new Promise((_,reject)=>
   signal.addEventListener("abort",()=>reject(Error("source stopped")),{once:true}))}
 });
 const read=composeReviewedPreSupplementalReaders({readWeather:weather});
 const result=await read({claim,permit,fieldNames:["origin_metar_wind_kt","origin_taf_flight_category"],
  signal:controller.signal,readUntilMs:Date.now()+350});
 assert.deepEqual(result.map(x=>x.field),["origin_metar_wind_kt"]);
 assert.equal(result[0].value,12);
 assert.equal(result.unavailableSources,1);
 assert.equal(metarReads,1);assert.equal(tafReads,1);
 assert.equal(blockedSignal.aborted,true);assert.equal(controller.signal.aborted,false);
});
