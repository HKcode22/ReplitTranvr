import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createReviewedNoaaWeatherTick} from "../server/collection/noaa-weather-tick.mjs";
import {assembleProductionRuntime} from "../server/collection/runtime.mjs";
import {runOneWakeLanes} from "../server/collection/one-wake.mjs";
const h=x=>createHash("sha256").update(x).digest("hex");
const plan={sourceKind:"NOAA_METAR",airportIcao:"WSSS",
 manifestSha256:h("manifest"),rightsSha256:h("rights"),
 requestSha256:h("signed due METAR source original")};
const base={authenticateReviewedPlan:async p=>p.sourceKind==="NOAA_METAR",
 admitOriginalOnce:async p=>({status:"ADMITTED_ONE_GET",requestSha256:p.requestSha256,manifestSha256:p.manifestSha256,rightsSha256:p.rightsSha256}),
 signal:new AbortController().signal};
test("F026/S019: existing WEATHER lane verifies one reviewed METAR original, without payload in operator report",async()=>{
 const bytes=Buffer.from(JSON.stringify([{icaoId:"WSSS",metarType:"METAR",
  obsTime:1797474000,visib:"2",wspd:12}]));
 let selected=0,calls=0,writes=0,reads=0,stored=null;
 const config={...base,readReviewedPlan:async()=>{selected++;return plan},
  requestImpl:async(url,options)=>{
   calls++;assert.equal(url,"https://aviationweather.gov/api/data/metar?ids=WSSS&format=json");
   assert.equal(options.redirect,"error");return new Response(bytes,{status:200});
  },
  persistExactOriginal:async({responseBytes,responseSha256,fetchedAtUtc})=>{
   writes++;assert.deepEqual(responseBytes,bytes);
   stored={responseSha256,fetchedAtUtc};return {committed:true};
  },
  readBackExactOriginal:async()=>{reads++;return {
   responseSha256:stored.responseSha256,requestSha256:plan.requestSha256,
   manifestSha256:plan.manifestSha256,rightsSha256:plan.rightsSha256,
   bytes:bytes.length,durableReadAtUtc:new Date(Date.parse(stored.fetchedAtUtc)+1000).toISOString()};
  }};
 const signal=config.signal,weather={intervalMs:60000,
  createTick:()=>createReviewedNoaaWeatherTick(config)};
 const runtime=assembleProductionRuntime({weather,signal});
 assert.equal(runtime.readiness.WEATHER,"ASSEMBLED_NOT_COMMISSIONED");
 const result=await runOneWakeLanes({lanes:runtime.lanes,signal});
 assert.equal(result.lanes.WEATHER.status,"WEATHER_ORIGINAL_VERIFIED");
 assert.equal(result.lanes.WEATHER.verified,1);assert.equal(result.lanes.WEATHER.providerCalls,1);
 assert.equal(result.lanes.WEATHER.databaseWrites,1);
 assert.equal(JSON.stringify(result).includes("obsTime"),false);
 assert.equal(selected,1);assert.equal(calls,1);assert.equal(writes,1);assert.equal(reads,1);
});
test("F048/S019: no due plan, denied scope and stopped wake never issue a GET",async()=>{
 let fetched=0;const requestImpl=async()=>{fetched++;throw Error("GET forbidden")};
 const defaults={...base,requestImpl,persistExactOriginal:async()=>{throw Error("write forbidden")},
  readBackExactOriginal:async()=>{throw Error("read forbidden")}};
 for(const [value,want] of [[null,"NO_DUE_WORK"],[{...plan,sourceKind:"UNKNOWN"},"WEATHER_PLAN_SCOPE_HELD"]]){
  const tick=createReviewedNoaaWeatherTick({...defaults,readReviewedPlan:async()=>value});
  assert.equal((await tick()).status,want);
 }
 const controller=new AbortController();controller.abort();
 const stopped=createReviewedNoaaWeatherTick({...defaults,signal:controller.signal,
  readReviewedPlan:async()=>{throw Error("selection forbidden")}});
 assert.equal((await stopped()).status,"WEATHER_STOPPED");assert.equal(fetched,0);
});
test("F048/S040: weather source outage remains a failed original, not missingness",async()=>{
 let calls=0;
 const tick=createReviewedNoaaWeatherTick({...base,
  readReviewedPlan:async()=>plan,
  requestImpl:async()=>{calls++;return new Response("unavailable",{status:503})},
  persistExactOriginal:async()=>{throw Error("no write")},
  readBackExactOriginal:async()=>{throw Error("no read")}});
 const result=await tick();
 assert.equal(result.status,"WEATHER_ORIGINAL_UNVERIFIED_NO_REPLAY");
 assert.equal(result.missing,0);assert.equal(result.providerCalls,1);
 assert.equal(result.httpStatus,503);assert.equal(calls,1);
});
test("F048/S040: a missing NOAA 204 remains a known local optional absence",async()=>{
 const tick=createReviewedNoaaWeatherTick({...base,
  readReviewedPlan:async()=>plan,
  requestImpl:async()=>new Response(null,{status:204}),
  persistExactOriginal:async()=>{throw Error("no write")},
  readBackExactOriginal:async()=>{throw Error("no read")}});
 const out=await tick();assert.equal(out.status,"WEATHER_HTTP_MISSING");
 assert.equal(out.missing,1);assert.equal(out.providerCalls,1);assert.equal(out.databaseWrites,0);
});

test("S019/S040: known NOAA HTTP 204 does not mark independent POST as unresolved",async()=>{
 const tick=createReviewedNoaaWeatherTick({...base,
  readReviewedPlan:async()=>plan,
  requestImpl:async()=>new Response(null,{status:204}),
  persistExactOriginal:async()=>{throw Error("no original")},
  readBackExactOriginal:async()=>{throw Error("no custody")}});
 const result=await runOneWakeLanes({lanes:{
  WEATHER:{tick},
  POST_ACQUIRE:{tick:async()=>({status:"NO_DUE_WORK",providerCalls:0})}
 },signal:new AbortController().signal});
 assert.equal(result.lanes.WEATHER.status,"WEATHER_HTTP_MISSING");
 assert.equal(result.lanes.WEATHER.missing,1);
 assert.equal(result.lanes.POST_ACQUIRE.status,"NO_DUE_WORK");
 assert.equal(result.status,"ONE_WAKE_EXECUTED_NO_GO");
});

test("F026/F048/S014: empty NOAA 200 is retained with exact custody but is scientifically missing for METAR and TAF",async()=>{
 for(const sourceKind of ["NOAA_METAR","NOAA_TAF"]){
  const chosen={...plan,sourceKind},bytes=Buffer.from("[]");
  let calls=0,writes=0,reads=0,stored;
  const tick=createReviewedNoaaWeatherTick({...base,
   readReviewedPlan:async()=>chosen,authenticateReviewedPlan:async()=>true,
   requestImpl:async(url,options)=>{
    calls++;assert.match(url,/^https:\/\/aviationweather\.gov\/api\/data\/(metar|taf)\?ids=WSSS&format=json$/);
    assert.equal(options.redirect,"error");
    return new Response(bytes,{status:200});
   },
   persistExactOriginal:async({plan:admitted,responseBytes,responseSha256,fetchedAtUtc})=>{
    writes++;assert.notStrictEqual(admitted,chosen);assert.equal(admitted.requestSha256,chosen.requestSha256);assert.equal(admitted.manifestSha256,chosen.manifestSha256);assert.equal(admitted.rightsSha256,chosen.rightsSha256);assert.deepEqual(responseBytes,bytes);
    stored={responseSha256,fetchedAtUtc};
    if(sourceKind==="NOAA_TAF")throw Error("lost commit acknowledgement");
    return {committed:true};
   },
   readBackExactOriginal:async()=>{
    reads++;return {responseSha256:stored.responseSha256,
     requestSha256:chosen.requestSha256,manifestSha256:chosen.manifestSha256,
     rightsSha256:chosen.rightsSha256,bytes:bytes.length,
     durableReadAtUtc:new Date(Date.parse(stored.fetchedAtUtc)+1).toISOString()};
   }
  });
  const r=await tick();
  assert.equal(r.status,"WEATHER_HTTP_MISSING");
  assert.equal(r.missing,1);assert.equal(r.verified,1);
  assert.equal(r.originalReadbackVerified,true);
  assert.equal(r.providerCalls,1);assert.equal(r.databaseWrites,1);
  assert.equal(r.httpStatus,200);
  assert.equal(r.paidGo,false);
  assert.deepEqual([calls,writes,reads],[1,1,1]);
 }
});
test("F026/S014: empty NOAA 200 without committed readback is unknown, never declared missing",async()=>{
 let calls=0;
 const tick=createReviewedNoaaWeatherTick({...base,
  readReviewedPlan:async()=>plan,
  requestImpl:async()=>{calls++;return new Response("[]",{status:200})},
  persistExactOriginal:async()=>{throw Error("commit outcome unknown")},
  readBackExactOriginal:async()=>{throw Error("readback unavailable")}
 });
 const r=await tick();
 assert.equal(r.status,"WEATHER_ORIGINAL_UNVERIFIED_NO_REPLAY");
 assert.equal(r.missing,0);assert.equal(r.verified,0);
 assert.equal(r.providerCalls,1);assert.equal(r.databaseWrites,1);
 assert.equal(calls,1);
});

test("F026/F048/S019: NOAA plan accessor refuses locally before admission or provider GET",async()=>{
 let accessorCalls=0,admissions=0,requests=0;
 const hostile={...plan};
 Object.defineProperty(hostile,"sourceKind",{enumerable:true,get(){
  accessorCalls++;throw Error("unsafe weather plan getter");
 }});
 const tick=createReviewedNoaaWeatherTick({...base,
  readReviewedPlan:async()=>hostile,
  authenticateReviewedPlan:async()=>{admissions++;return true},
  admitOriginalOnce:async()=>{admissions++;return null},
  persistExactOriginal:async()=>{throw Error("unexpected weather write")},
  readBackExactOriginal:async()=>{throw Error("unexpected readback")},
  requestImpl:async()=>{requests++;throw Error("unexpected weather GET")}
 });
 const result=await tick();
 assert.equal(result.status,"WEATHER_PLAN_SCOPE_HELD");
 assert.equal(accessorCalls,0);
 assert.equal(admissions,0);
 assert.equal(requests,0);
 assert.equal(result.providerCalls,0);
});

test("F026/F048: weather selection and admission use the same frozen original plan",async()=>{
 let enumerations=0,auth=0,admissions=0,gets=0;
 const original={...plan,sourceKind:"NOAA_METAR"};
 const changing=new Proxy(original,{
  ownKeys(target){enumerations++;if(enumerations>1)throw Error("second original read");return Reflect.ownKeys(target)}
 });
 const tick=createReviewedNoaaWeatherTick({...base,
  readReviewedPlan:async()=>changing,
  authenticateReviewedPlan:async p=>{
   auth++;assert.ok(Object.isFrozen(p));assert.equal(p.sourceKind,"NOAA_METAR");
   original.airportIcao="KJFK";original.requestSha256="d".repeat(64);return true;
  },
  admitOriginalOnce:async p=>{
   admissions++;assert.equal(p.airportIcao,plan.airportIcao);assert.equal(p.requestSha256,plan.requestSha256);
   return {status:"ADMITTED_ONE_GET",requestSha256:p.requestSha256,
    manifestSha256:p.manifestSha256,rightsSha256:p.rightsSha256};
  },
  requestImpl:async url=>{gets++;assert.match(url,/metar\?ids=WSSS/);return new Response(null,{status:204})},
  persistExactOriginal:async()=>{throw Error("unexpected write")},
  readBackExactOriginal:async()=>{throw Error("unexpected read")}
 });
 const result=await tick();
 assert.equal(result.status,"WEATHER_HTTP_MISSING");
 assert.deepEqual([enumerations,auth,admissions,gets],[1,1,1,1]);
});
