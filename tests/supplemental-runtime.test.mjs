import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {bindUv022ReviewedSupplementalRuntime} from "../scripts/uv022-supplemental-runtime.mjs";
import {assembleProductionRuntime} from "../server/collection/runtime.mjs";
import {runOneWakeLanes} from "../server/collection/one-wake.mjs";
const h=s=>createHash("sha256").update(s).digest("hex");
const signal=()=>new AbortController().signal;
const weather={sourceKind:"NOAA_METAR",airportIcao:"WSSS",
 manifestSha256:h("w manifest"),rightsSha256:h("w rights"),requestSha256:h("w request")};
const adsb={sourceKind:"ADSB_LOL",aircraftIcaoHex:"4ca87c",
 manifestSha256:h("a manifest"),rightsSha256:h("a rights"),
 requestSha256:h("a request"),reviewedODbLUseReviewSha256:h("ODbL"),
 reviewedPhysicalAircraftLinkSha256:h("link")};
function fixture(plan,body,calls,allow=true){
 let read;
 return {intervalMs:1000,readReviewedPlan:async()=>plan,authenticateReviewedPlan:async()=>allow,
  admitOriginalOnce:async p=>({status:"ADMITTED_ONE_GET",requestSha256:p.requestSha256,
   manifestSha256:p.manifestSha256,rightsSha256:p.rightsSha256}),
  requestImpl:async(url,opts)=>{calls.http++;assert.equal(opts.method,"GET");
   assert.equal(url.startsWith("https://"),true);
   return new Response(body,{status:200})},
  persistExactOriginal:async({plan:p,responseBytes,responseSha256,fetchedAtUtc})=>{
   calls.write++;assert.equal(responseSha256,h(responseBytes));
   read={responseSha256,requestSha256:p.requestSha256,
    manifestSha256:p.manifestSha256,rightsSha256:p.rightsSha256,
    bytes:responseBytes.length,durableReadAtUtc:fetchedAtUtc};
   return {committed:true}},
  readBackExactOriginal:async()=>{calls.read++;return read}
 };
}
test("C009/S019/F026: real optional producer factories share one supervised wake, independently commit NOAA and ADSB",async()=>{
 const wc={http:0,write:0,read:0},ac={http:0,write:0,read:0};
 const bound=bindUv022ReviewedSupplementalRuntime({
  weather:fixture(weather,JSON.stringify([{icaoId:"WSSS"}]),wc),
  adsb:fixture(adsb,JSON.stringify({ac:[],total:0,now:1797500000000}),ac)});
 assert.equal(bound.releaseReady,false);
 assert.equal(bound.requiresIndependentRightsReview,true);
 const assembly=assembleProductionRuntime({...bound.inputs,signal:signal()});
 assert.equal(assembly.readiness.WEATHER,"ASSEMBLED_NOT_COMMISSIONED");
 assert.equal(assembly.readiness.ADS_B,"ASSEMBLED_NOT_COMMISSIONED");
 const r=await runOneWakeLanes({lanes:assembly.lanes,signal:signal()});
 assert.equal(r.status,"ONE_WAKE_EXECUTED_NO_GO");
 assert.equal(r.lanes.WEATHER.status,"WEATHER_ORIGINAL_VERIFIED");
 assert.equal(r.lanes.ADS_B.status,"ADSB_EMPTY_ORIGINAL_DURABLY_VERIFIED");
 assert.equal(r.lanes.ADS_B.verified,1);assert.equal(r.lanes.ADS_B.missing,1);
 assert.deepEqual(wc,{http:1,write:1,read:1});
 assert.deepEqual(ac,{http:1,write:1,read:1});
 assert.equal(JSON.stringify(r).includes("4ca87c"),false);
});
test("S005/S019: optional denial holds only its own source, preserves independent custody success",async()=>{
 const wc={http:0,write:0,read:0},ac={http:0,write:0,read:0};
 const bound=bindUv022ReviewedSupplementalRuntime({
  weather:fixture(weather,"[]",wc,false),
  adsb:fixture(adsb,JSON.stringify({ac:[],total:0,now:1797500000000}),ac)});
 const assembly=assembleProductionRuntime({...bound.inputs,signal:signal()});
 const r=await runOneWakeLanes({lanes:assembly.lanes,signal:signal()});
 assert.equal(r.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
 assert.equal(r.lanes.WEATHER.status,"WEATHER_ADMISSION_HELD");
 assert.equal(r.lanes.ADS_B.verified,1);
 assert.deepEqual(wc,{http:0,write:0,read:0});
 assert.deepEqual(ac,{http:1,write:1,read:1});
});
test("C009: strict optional source config rejects getters, extra secrets and inherited ports before any request",()=>{
 const src={intervalMs:1000,readReviewedPlan:async()=>null,
  authenticateReviewedPlan:async()=>true,admitOriginalOnce:async()=>true,
  persistExactOriginal:async()=>true,readBackExactOriginal:async()=>null};
 assert.deepEqual(Object.keys(bindUv022ReviewedSupplementalRuntime({weather:src}).inputs),["weather"]);
 for(const bad of [{...src,adminDatabaseUrl:"postgres://forbidden"},
  {...src,intervalMs:0},{...src,requestImpl:"forbidden"},
  Object.assign(Object.create({secret:true}),src)]){
  assert.throws(()=>bindUv022ReviewedSupplementalRuntime({weather:bad}),/UV022_SUPPLEMENTAL_PORT/);
 }
 const getter={...src};Object.defineProperty(getter,"readReviewedPlan",{enumerable:true,get(){throw Error("getter invoked")}});
 assert.throws(()=>bindUv022ReviewedSupplementalRuntime({adsb:getter}),/PORT_KEYS/);
 const symbol={...src};symbol[Symbol("secret")]=true;
 assert.throws(()=>bindUv022ReviewedSupplementalRuntime({weather:symbol}),/PORT_KEYS/);
});
test("S014/F048: an incomplete PRE claim refuses history before read; a valid claim isolates its failed peer without acquisition",async()=>{
 let reads=0;
 const b=bindUv022ReviewedSupplementalRuntime({
  reviewedSupplementalSources:{readReviewedHistory:async()=>{reads++;throw Error("offline reader")}}});
 assert.deepEqual(b.inputs,{});
 const invalid=await b.readReviewedSupplemental({claim:{},permit:{},
  fieldNames:["airport_congestion_1h"],signal:signal()});
 assert.deepEqual(invalid,[]);
 assert.equal(reads,0,"unknown flight and airport must not reach history reader");
 assert.equal(invalid.unavailableSources,1);
 const claim={
  flightInstanceId:"leg:reviewed-100",selectedNativeTUtc:"2026-12-20T12:00:00.000Z",
  manifestSha256:h("reviewed manifest"),rightsSha256:h("reviewed rights"),
  horizon:"T-6h",cutoffUtc:"2026-12-20T06:00:00.000Z"
 };
 const valid=await b.readReviewedSupplemental({claim,permit:{airportIcao:"WSSS"},
  fieldNames:["airport_congestion_1h"],signal:signal()});
 assert.deepEqual(valid,[]);
 assert.equal(reads,1,"exact reviewed scope invokes one reader, never a new source GET");
 assert.equal(valid.unavailableSources,1);
});
