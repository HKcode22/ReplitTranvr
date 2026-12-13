import {describe,it,expect,vi} from "vitest";
import {createServer} from "node:http";
import {fetchFidsAirport} from "../server/lib/disruption/aerodataboxLimiter_v3";
describe("SOURCE response diagnostics preserve strict one-GET semantics",()=>{
 for(const [name,response,expected,valid] of [
  ["204",()=>new Response(null,{status:204}),"BODY_UNAVAILABLE",false],
  ["empty",()=>new Response(""),"BODY_EMPTY",false],
  ["invalid",()=>new Response("not json"),"BODY_INVALID_JSON",false],
  ["array",()=>new Response("[]"),"BODY_INVALID_OBJECT",false],
  ["missing",()=>new Response("{}"),"DEPARTURES_MISSING",false],
  ["zero",()=>new Response('{"departures":[]}'),"BODY_VALID",true]
 ] as const){
 it(name,async()=>{
  const seen:string[]=[],reserve=vi.fn(async()=> "a".repeat(64)),fetchImpl=vi.fn(async()=>response());
  const result=await fetchFidsAirport("WSSS","2026-11-25T00:00","2026-11-25T02:00",{direction:"Departure",strictDepartureList:true,onePhysicalAttemptOnly:true,budgetOwner:{reserve},fetchImpl,onResponseDiagnostic:x=>seen.push(x)});
  expect(seen).toEqual([expected]);expect(reserve).toHaveBeenCalledTimes(1);expect(fetchImpl).toHaveBeenCalledTimes(1);
  if(valid)expect(result?.departures).toEqual([]);else expect(result).toBeNull();
 });
 }
 it("429 remains missing and cannot trigger a second reservation",async()=>{
 const reserve=vi.fn(async()=> "a".repeat(64)),fetchImpl=vi.fn(async()=>new Response(null,{status:429})),onResponseDiagnostic=vi.fn();
 expect(await fetchFidsAirport("WSSS","2026-11-25T00:00","2026-11-25T02:00",{direction:"Departure",strictDepartureList:true,onePhysicalAttemptOnly:true,budgetOwner:{reserve},fetchImpl,onResponseDiagnostic})).toBeNull();
 expect(reserve).toHaveBeenCalledTimes(1);expect(fetchImpl).toHaveBeenCalledTimes(1);expect(onResponseDiagnostic).not.toHaveBeenCalled();
 });
});

import {requireP5ExactSourceLocalGeometry,previewP5RelativeSourceGeometry} from "../server/lib/disruption/phase5V0079DailyPreparedQueryProposals_v39";
it("T097 exact local signed SOURCE geometry for four incident airports, DST and midnight",()=>{
 const acquisition={serviceWindowStartUtc:"2026-11-27T08:00:00.000Z",serviceWindowEndUtc:"2026-11-27T10:00:00.000Z"};
 for(const [ianaTimezone,localFrom,localTo] of [
  ["Australia/Sydney","2026-11-27T19:00","2026-11-27T21:00"],
  ["America/New_York","2026-11-27T03:00","2026-11-27T05:00"],
  ["Europe/Paris","2026-11-27T09:00","2026-11-27T11:00"],
  ["Pacific/Auckland","2026-11-27T21:00","2026-11-27T23:00"]
 ]){
  const p={acquisition,ianaTimezone,localFrom,localTo};
  expect(()=>requireP5ExactSourceLocalGeometry(p)).not.toThrow();
  expect(()=>requireP5ExactSourceLocalGeometry({...p,localFrom:"2026-11-27T08:00"})).toThrow("SIGNED_SOURCE_LOCAL_GEOMETRY_DRIFT");
  expect(()=>requireP5ExactSourceLocalGeometry({...p,localTo:localFrom})).toThrow("SIGNED_SOURCE_LOCAL_GEOMETRY_DRIFT");
 }
 const midnight={acquisition:{serviceWindowStartUtc:"2026-11-27T11:00:00.000Z",serviceWindowEndUtc:"2026-11-27T13:00:00.000Z"},ianaTimezone:"Pacific/Auckland",localFrom:"2026-11-28T00:00",localTo:"2026-11-28T02:00"};
 expect(()=>requireP5ExactSourceLocalGeometry(midnight)).not.toThrow();
 expect(()=>requireP5ExactSourceLocalGeometry({...midnight,localFrom:"2026-11-27T24:00"})).toThrow("SIGNED_SOURCE_LOCAL_GEOMETRY_DRIFT");
});

it("T101 one reserved FIDS GET does not follow an actual local HTTP redirect; legacy remains unchanged",async()=>{
 const hits:string[]=[];
 const server=createServer((req,res)=>{
  hits.push(req.url??"");
  if(req.url==="/first"){res.writeHead(302,{Location:"/second"});res.end();}
  else{res.writeHead(200,{"Content-Type":"application/json"});res.end('{"departures":[]}');}
 });
 await new Promise<void>((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
 try{
  const address=server.address();if(!address||typeof address==="string")throw Error("LOCAL_FIXTURE_ADDRESS");
  const reserve=vi.fn(async()=> "a".repeat(64));
  // Only redirect/signal reach a loopback fixture. No provider URL or headers.
  const fetchImpl:typeof fetch=async(_input,init)=>fetch("http://127.0.0.1:"+address.port+"/first",{redirect:init?.redirect,signal:init?.signal});
  const args={direction:"Departure" as const,strictDepartureList:true,budgetOwner:{reserve},fetchImpl};
  expect(await fetchFidsAirport("WSSS","2026-11-25T00:00","2026-11-25T02:00",{...args,onePhysicalAttemptOnly:true})).toBeNull();
  expect(hits).toEqual(["/first"]);expect(reserve).toHaveBeenCalledTimes(1);
  hits.length=0;reserve.mockClear();
  expect((await fetchFidsAirport("WSSS","2026-11-25T00:00","2026-11-25T02:00",args))?.departures).toEqual([]);
  expect(hits).toEqual(["/first","/second"]);expect(reserve).toHaveBeenCalledTimes(1);
 }finally{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}
});
it("T101 every Fetch redirect status terminates the one-GET lane without retry or body acceptance",async()=>{
 for(const status of [301,302,303,307,308]){
  const reserve=vi.fn(async()=> "a".repeat(64)),sleepImpl=vi.fn(async()=>undefined);
  const fetchImpl=vi.fn(async(_input:RequestInfo|URL,init?:RequestInit)=>{
   expect(init?.redirect).toBe("manual");
   return new Response('{"departures":[]}',{status,headers:{Location:"https://invalid.example/never-follow"}});
  });
  expect(await fetchFidsAirport("WSSS","2026-11-25T00:00","2026-11-25T02:00",{direction:"Departure",strictDepartureList:true,onePhysicalAttemptOnly:true,budgetOwner:{reserve},fetchImpl,sleepImpl})).toBeNull();
  expect(reserve).toHaveBeenCalledTimes(1);expect(fetchImpl).toHaveBeenCalledTimes(1);expect(sleepImpl).not.toHaveBeenCalled();
 }
});

it("T101 ambiguous transport and server faults never retry a pre-reserved paid GET",async()=>{
 for(const fault of ["transport","server"] as const){
  const reserve=vi.fn(async()=> "a".repeat(64));
  const fetchImpl=vi.fn(async()=>{
   if(fault==="transport")throw Error("fixture transport interrupted after dispatch");
   return new Response(null,{status:503,headers:{"Retry-After":"0"}});
  });
  const sleepImpl=vi.fn(async()=>undefined);
  expect(await fetchFidsAirport("WSSS","2026-11-25T00:00","2026-11-25T02:00",{
   direction:"Departure",strictDepartureList:true,onePhysicalAttemptOnly:true,
   budgetOwner:{reserve},fetchImpl,sleepImpl
  })).toBeNull();
  expect(reserve).toHaveBeenCalledTimes(1);
  expect(fetchImpl).toHaveBeenCalledTimes(1);
  expect(sleepImpl).not.toHaveBeenCalled();
 }
});
it("T101 refused durable reservation makes zero HTTP requests",async()=>{
 const reserve=vi.fn(async():Promise<string>=>{throw Error("fixture reservation refused");});
 const fetchImpl=vi.fn(async()=>new Response('{"departures":[]}'));
 expect(await fetchFidsAirport("WSSS","2026-11-25T00:00","2026-11-25T02:00",{
  direction:"Departure",strictDepartureList:true,onePhysicalAttemptOnly:true,
  budgetOwner:{reserve},fetchImpl
 })).toBeNull();
 expect(reserve).toHaveBeenCalledTimes(1);
 expect(fetchImpl).not.toHaveBeenCalled();
});

it("T111 exact one-GET rejects parseable partial or unexpected successful responses without another reservation",async()=>{
 for(const status of [201,202,203,206,207,208,226]){
  const reserve=vi.fn(async()=> "a".repeat(64)),sleepImpl=vi.fn(async()=>undefined),onResponseDiagnostic=vi.fn();
  const fetchImpl=vi.fn(async()=>new Response('{"departures":[]}',{status}));
  expect(await fetchFidsAirport("WSSS","2026-11-25T00:00","2026-11-25T02:00",{direction:"Departure",strictDepartureList:true,onePhysicalAttemptOnly:true,budgetOwner:{reserve},fetchImpl,sleepImpl,onResponseDiagnostic})).toBeNull();
  expect(reserve).toHaveBeenCalledTimes(1);expect(fetchImpl).toHaveBeenCalledTimes(1);
  expect(sleepImpl).not.toHaveBeenCalled();expect(onResponseDiagnostic).not.toHaveBeenCalled();
 }
});
it("T111 real HTTP 206 valid JSON cannot become a complete original",async()=>{
 let hits=0;
 const server=createServer((_req,res)=>{hits++;res.writeHead(206,{"Content-Type":"application/json","Content-Range":"bytes 0-16/1024"});res.end('{"departures":[]}');});
 await new Promise<void>((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
 try{
  const address=server.address();if(!address||typeof address==="string")throw Error("LOCAL_FIXTURE_ADDRESS");
  const reserve=vi.fn(async()=> "a".repeat(64)),fetchImpl:typeof fetch=async(_input,init)=>fetch("http://127.0.0.1:"+address.port,{redirect:init?.redirect,signal:init?.signal});
  const result=await fetchFidsAirport("WSSS","2026-11-25T00:00","2026-11-25T02:00",{direction:"Departure",strictDepartureList:true,onePhysicalAttemptOnly:true,budgetOwner:{reserve},fetchImpl});
  expect(result).toBeNull();expect(hits).toBe(1);expect(reserve).toHaveBeenCalledTimes(1);
 }finally{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}
});
it("T111 incomplete streaming response cannot bind a partial JSON body",async()=>{
 const reserve=vi.fn(async()=> "a".repeat(64)),seen:string[]=[];
 const fetchImpl=vi.fn(async()=>new Response(new ReadableStream<Uint8Array>({
  start(controller){controller.enqueue(new TextEncoder().encode('{"departures":[]}'));controller.error(Error("fixture socket failed"));}
 }),{status:200}));
 expect(await fetchFidsAirport("WSSS","2026-11-25T00:00","2026-11-25T02:00",{direction:"Departure",strictDepartureList:true,onePhysicalAttemptOnly:true,budgetOwner:{reserve},fetchImpl,onResponseDiagnostic:x=>seen.push(x)})).toBeNull();
 expect(seen).toEqual(["BODY_READ_FAILED"]);expect(reserve).toHaveBeenCalledTimes(1);expect(fetchImpl).toHaveBeenCalledTimes(1);
});

// Follow-on F017/F026: rejected bodies must not keep a paid child alive or
// block the existing nonpaid preservation step on stream cancellation.
it("rejected one-GET response bodies are aborted and cancellation cannot delay completion",async()=>{
 for(const [status,length] of [[302,null],[429,null],[503,null],[206,null],[200,"4194305"]] as const){
  const reserve=vi.fn(async()=> "a".repeat(64)),sleepImpl=vi.fn(async()=>undefined);
  const cancel=vi.fn(()=>new Promise<void>(()=>{}));
  let signal:AbortSignal|null|undefined;
  const fetchImpl=vi.fn(async(_input:RequestInfo|URL,init?:RequestInit)=>{
   signal=init?.signal;
   const headers:Record<string,string>={};
   if(length!==null)headers["content-length"]=length;
   if(status===302)headers.Location="https://invalid.example/never-follow";
   return new Response(new ReadableStream<Uint8Array>({cancel}),{status,headers});
  });
  expect(await fetchFidsAirport("WSSS","2026-11-25T00:00","2026-11-25T02:00",{
   direction:"Departure",strictDepartureList:true,onePhysicalAttemptOnly:true,budgetOwner:{reserve},fetchImpl,sleepImpl
  })).toBeNull();
  expect(signal?.aborted).toBe(true);expect(cancel).toHaveBeenCalledTimes(1);
  expect(reserve).toHaveBeenCalledTimes(1);expect(fetchImpl).toHaveBeenCalledTimes(1);expect(sleepImpl).not.toHaveBeenCalled();
 }
},2000);
it("oversize incremental response aborts without awaiting its cancellation; no partial body becomes an original",async()=>{
 const reserve=vi.fn(async()=> "a".repeat(64)),seen:string[]=[];
 const cancel=vi.fn(()=>new Promise<void>(()=>{}));
 let signal:AbortSignal|null|undefined;
 const fetchImpl=vi.fn(async(_input:RequestInfo|URL,init?:RequestInit)=>{
  signal=init?.signal;
  return new Response(new ReadableStream<Uint8Array>({start(c){c.enqueue(new Uint8Array(4194305));},cancel}),{status:200});
 });
 expect(await fetchFidsAirport("WSSS","2026-11-25T00:00","2026-11-25T02:00",{
  direction:"Departure",strictDepartureList:true,onePhysicalAttemptOnly:true,budgetOwner:{reserve},fetchImpl,onResponseDiagnostic:x=>seen.push(x)
 })).toBeNull();
 expect(seen).toEqual(["BODY_TOO_LARGE"]);expect(signal?.aborted).toBe(true);
 expect(cancel).toHaveBeenCalledTimes(1);expect(reserve).toHaveBeenCalledTimes(1);expect(fetchImpl).toHaveBeenCalledTimes(1);
},2000);
it("complete valid SOURCE response retains original bytes and never aborts before body consumption",async()=>{
 let signal:AbortSignal|null|undefined;
 const reserve=vi.fn(async()=> "a".repeat(64)),fetchImpl=vi.fn(async(_input:RequestInfo|URL,init?:RequestInit)=>{
  signal=init?.signal;return new Response('{"departures":[]}',{status:200});
 });
 expect((await fetchFidsAirport("WSSS","2026-11-25T00:00","2026-11-25T02:00",{
  direction:"Departure",strictDepartureList:true,onePhysicalAttemptOnly:true,budgetOwner:{reserve},fetchImpl
 }))?.departures).toEqual([]);
 expect(signal?.aborted).toBe(false);expect(reserve).toHaveBeenCalledTimes(1);expect(fetchImpl).toHaveBeenCalledTimes(1);
});


// W063/T097/T101: exact original four-hour geometry and transport across
// non-hour offsets, UTC/local date changes, DST and the 204 vs empty distinction.
// All transport is injected; no real provider request or changed paid policy.
describe("W063 D16/D17 SOURCE local geometry and alternative filters",()=>{
 it.each([
  ["WSSS","Asia/Singapore","2026-12-12T20:00","2026-12-13T00:00"],
  ["KJFK","America/New_York","2026-12-12T07:00","2026-12-12T11:00"],
  ["VIDP","Asia/Kolkata","2026-12-12T17:30","2026-12-12T21:30"],
  ["YSSY","Australia/Sydney","2026-12-12T23:00","2026-12-13T03:00"],
  ["NZCH","Pacific/Auckland","2026-12-13T01:00","2026-12-13T05:00"]
 ])("exact four-hour signed UTC frame for %s",async(icao,ianaTimezone,localFrom,localTo)=>{
  const acquisition={serviceWindowStartUtc:"2026-12-12T12:00:00.000Z",serviceWindowEndUtc:"2026-12-12T16:00:00.000Z"};
  const p={acquisition,ianaTimezone,localFrom,localTo};
  expect(()=>requireP5ExactSourceLocalGeometry(p)).not.toThrow();
  expect(()=>requireP5ExactSourceLocalGeometry({...p,localTo:localFrom})).toThrow(/GEOMETRY_DRIFT/);
  for(const scenario of [{status:204,body:null,empty:false},{status:200,body:'{"departures":[]}',empty:true}]){
   const reserve=vi.fn(async()=> "a".repeat(64)),urls:URL[]=[];
   const fetchImpl=vi.fn(async(input:RequestInfo|URL)=>{urls.push(new URL(String(input)));return new Response(scenario.body,{status:scenario.status});});
   const outcome=await fetchFidsAirport(icao,localFrom,localTo,{direction:"Departure",strictDepartureList:true,onePhysicalAttemptOnly:true,budgetOwner:{reserve},fetchImpl:fetchImpl as typeof fetch});
   expect(reserve).toHaveBeenCalledTimes(1);expect(fetchImpl).toHaveBeenCalledTimes(1);
   expect(decodeURIComponent(urls[0].pathname)).toBe("/flights/airports/icao/"+icao+"/"+localFrom+"/"+localTo);
   expect(Object.fromEntries(urls[0].searchParams.entries())).toMatchObject({direction:"Departure",withLeg:"true",withCancelled:"true",withCodeshared:"true",withCargo:"false",withPrivate:"false",withLocation:"false"});
   if(scenario.empty)expect(outcome?.departures).toEqual([]);else expect(outcome).toBeNull();
  }
 });
 it("reports subminute projection and rejects reversed or equal local wall ranges at fall-back",()=>{
  const check=(start:string,end:string,localFrom:string,localTo:string)=>()=>requireP5ExactSourceLocalGeometry({acquisition:{serviceWindowStartUtc:start,serviceWindowEndUtc:end},ianaTimezone:"America/New_York",localFrom,localTo});
  expect(check("2026-12-12T12:00:01.000Z","2026-12-12T16:00:00.000Z","2026-12-12T07:00","2026-12-12T11:00")()).toEqual({minuteAligned:false});
  expect(check("2026-12-12T12:00:00.000Z","2026-12-12T16:00:00.000Z","2026-12-12T07:00","2026-12-12T11:00")()).toEqual({minuteAligned:true});
  expect(check("2026-11-01T05:30:00.000Z","2026-11-01T06:30:00.000Z","2026-11-01T01:30","2026-11-01T01:30")).toThrow(/GEOMETRY_DRIFT/);
  expect(check("2026-11-01T05:45:00.000Z","2026-11-01T06:15:00.000Z","2026-11-01T01:45","2026-11-01T01:15")).toThrow(/GEOMETRY_DRIFT/);
  // A forward transition with unambiguous endpoints is not rejected merely
  // because elapsed UTC and wall-clock duration differ.
  expect(check("2026-03-08T06:30:00.000Z","2026-03-08T07:30:00.000Z","2026-03-08T01:30","2026-03-08T03:30")).not.toThrow();
 });
 it("compares alternate filter transport in isolated mock experiments, not retries or acceptance",async()=>{
  for(const withCodeshared of [true,false])for(const withCancelled of [true,false]){
   const reserve=vi.fn(async()=> "a".repeat(64));
   const fetchImpl=vi.fn(async(input:RequestInfo|URL)=>{
    const p=new URL(String(input)).searchParams;
    expect(p.get("withCodeshared")).toBe(String(withCodeshared));expect(p.get("withCancelled")).toBe(String(withCancelled));
    return new Response(null,{status:204});
   });
   expect(await fetchFidsAirport("WSSS","2026-12-12T20:00","2026-12-13T00:00",{direction:"Departure",withCodeshared,withCancelled,strictDepartureList:true,onePhysicalAttemptOnly:true,budgetOwner:{reserve},fetchImpl:fetchImpl as typeof fetch})).toBeNull();
   expect(reserve).toHaveBeenCalledTimes(1);expect(fetchImpl).toHaveBeenCalledTimes(1);
  }
 });
});


describe("F003/F010 W063/H063 T097: relative endpoint prospective comparison, not a second GET",()=>{
 const base={airportIcao:"WSSS",ianaTimezone:"Asia/Singapore",assumedProviderClockUtc:"2026-12-11T11:45:00.000Z",maximumClockErrorSeconds:30,
  acquisition:{serviceWindowStartUtc:"2026-12-12T12:00:00.000Z",serviceWindowEndUtc:"2026-12-12T16:00:00.000Z"}};
 it.each([["2026-12-11T11:45:00.000Z",1455],["2026-12-12T05:45:00.000Z",375],["2026-12-12T10:15:00.000Z",105],["2026-12-12T12:15:00.000Z",-15]] as const)("nominal horizon offset %s", (assumedProviderClockUtc,offsetMinutes)=>{
  for(const ianaTimezone of ["Asia/Singapore","Asia/Kolkata","Pacific/Auckland","America/New_York","Australia/Sydney"]){
   const x=previewP5RelativeSourceGeometry({...base,ianaTimezone,assumedProviderClockUtc});
   expect(x.nominalParameters).toEqual({path:"/flights/airports/icao/WSSS",offsetMinutes,durationMinutes:240,direction:"Departure",withLeg:true,withCancelled:true,withCodeshared:true,withCargo:false,withPrivate:false,withLocation:false});
   expect(x).toMatchObject({actualProviderClockVerified:false,exactUtcWindowCertified:false,liveRequestAuthorized:false,providerCalls:0,maximumClockErrorSeconds:30});
  }
 });
 it("does not treat rounding, DST drift, excessive window or invalid scope as equivalent",()=>{
  const bad=[{...base,assumedProviderClockUtc:"2026-12-11T11:45:15.000Z"},
   {...base,ianaTimezone:"America/New_York",assumedProviderClockUtc:"2026-11-01T04:30:00.000Z",acquisition:{serviceWindowStartUtc:"2026-11-01T05:30:00.000Z",serviceWindowEndUtc:"2026-11-01T07:30:00.000Z"}},
   {...base,ianaTimezone:"America/New_York",assumedProviderClockUtc:"2026-03-08T06:00:00.000Z",acquisition:{serviceWindowStartUtc:"2026-03-08T06:30:00.000Z",serviceWindowEndUtc:"2026-03-08T08:30:00.000Z"}},
   {...base,acquisition:{...base.acquisition,serviceWindowEndUtc:"2026-12-12T16:01:00.000Z"}}];
  for(const p of bad)expect(previewP5RelativeSourceGeometry(p)).toMatchObject({nominalParameters:null,exactUtcWindowCertified:false,liveRequestAuthorized:false,providerCalls:0});
  for(const p of [{...base,airportIcao:"WSS"},{...base,maximumClockErrorSeconds:-1},{...base,maximumClockErrorSeconds:NaN},{...base,ianaTimezone:"Not/AZone"},{...base,acquisition:{...base.acquisition,serviceWindowEndUtc:base.acquisition.serviceWindowStartUtc}}])
   expect(()=>previewP5RelativeSourceGeometry(p)).toThrow();
  expect(previewP5RelativeSourceGeometry({...base,maximumClockErrorSeconds:0}).exactUtcWindowCertified).toBe(false);
 });
});
