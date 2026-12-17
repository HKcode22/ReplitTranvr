import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createDisposableSupplementalPg16Ports} from "../server/collection/supplemental-pg16-fixture.mjs";
import {createDisposableSupplementalPg16ReviewedNoaaReader} from "../server/collection/supplemental-pg16-fixture.mjs";
const H=s=>createHash("sha256").update(s).digest("hex");
const p={sourceKind:"NOAA_METAR",airportIcao:"WSSS",
 manifestSha256:H("manifest"),rightsSha256:H("rights"),requestSha256:H("request")};
const metadata={request_sha256:p.requestSha256,source_kind:p.sourceKind,
 source_ref:p.airportIcao,manifest_sha256:p.manifestSha256,rights_sha256:p.rightsSha256};
const cfg=(sourcePool,readerPool,extra={})=>({
 sourcePool,readerPool,studyId:"offline-fixture",
 reviewedPlan:p,authenticateReviewedPlan:async()=>true,
 requestImpl:async()=>new Response(null,{status:204}),...extra
});
test("C009/F026: fixture-only adapter binds exact due metadata but never self-authenticates rights",async()=>{
 const source={query:async()=>({rowCount:1,rows:[metadata]})},reader={query:async()=>({rowCount:0,rows:[]})};
 const x=createDisposableSupplementalPg16Ports(cfg(source,reader));
 assert.equal(x.intervalMs,1000);
 assert.equal((await x.readReviewedPlan()).requestSha256,p.requestSha256);
 assert.equal(await x.authenticateReviewedPlan(),true);
 assert.equal(Object.isFrozen(await x.readReviewedPlan()),true);
 const absent=createDisposableSupplementalPg16Ports(cfg({query:async()=>({rowCount:0,rows:[]})},reader));
 assert.equal(await absent.readReviewedPlan(),null);
});
test("F026/F048: inconsistent SQL due row never reaches an HTTP original or mutation",async()=>{
 for(const bad of [
  {...metadata,source_ref:"OMAA"},
  {...metadata,rights_sha256:H("different terms")},
  {...metadata,source_kind:"ADSB_LOL"},
  {...metadata,request_sha256:H("different request")}
 ]){
  const src={query:async()=>({rowCount:1,rows:[bad]})},
   rdr={query:async()=>({rowCount:0,rows:[]})};
  const x=createDisposableSupplementalPg16Ports(cfg(src,rdr));
  await assert.rejects(x.readReviewedPlan(),/DUE_SCOPE/);
 }
});
test("F048: separate restricted pools, reviewed plan and explicit request are mandatory",()=>{
 const p1={query:async()=>({rowCount:0,rows:[]})},p2={query:async()=>({rowCount:0,rows:[]})};
 assert.throws(()=>createDisposableSupplementalPg16Ports(cfg(p1,p1)),/ROLE_PORTS/);
 assert.throws(()=>createDisposableSupplementalPg16Ports(cfg(p1,p2,{requestImpl:undefined})),/ROLE_PORTS/);
 const invalid={...p,airportIcao:"../etc"};
 assert.throws(()=>createDisposableSupplementalPg16Ports(cfg(p1,p2,{reviewedPlan:invalid})),/PLAN_SCOPE/);
 let getterCalls=0;
 const getter={...p};
 Object.defineProperty(getter,"airportIcao",{enumerable:true,get(){getterCalls++;throw Error("getter")}});
 assert.throws(()=>createDisposableSupplementalPg16Ports(cfg(p1,p2,{reviewedPlan:getter})),/PLAN_DATA/);
 assert.equal(getterCalls,0);
});
test("F048: independently read original bytes and SHA are required before custody can be certified",async()=>{
 const bytes=Buffer.from('[{"icaoId":"WSSS"}]'),sha=H(bytes);
 let writes=0,reads=0;
 const src={query:async(sql)=>{
  writes++;if(sql.includes("claim_supplemental_original"))
    return {rowCount:1,rows:[{v:{status:"ADMITTED_ONE_GET",requestSha256:p.requestSha256}}]};
  return {rowCount:1,rows:[{v:"COMMITTED"}]};
 }};
 const rdr={query:async()=>{
  reads++;return {rowCount:1,rows:[{...metadata,response_sha256:sha,
   response_bytes:bytes,bytes:bytes.length,durable_read_at_utc:new Date("2026-12-17T02:00:00.000Z")}]};
 }};
 const a=createDisposableSupplementalPg16Ports(cfg(src,rdr));
 assert.equal((await a.admitOriginalOnce(p)).status,"ADMITTED_ONE_GET");
 assert.equal((await a.persistExactOriginal({plan:p,responseBytes:bytes,
  responseSha256:sha,fetchedAtUtc:"2026-12-17T01:59:00.000Z"})).committed,true);
 assert.equal((await a.readBackExactOriginal({plan:p,responseSha256:sha})).bytes,bytes.length);
 assert.equal(writes,2);assert.equal(reads,1);
 const corrupt=createDisposableSupplementalPg16Ports(cfg(src,{query:async()=>({
  rowCount:1,rows:[{...metadata,response_sha256:H("alien"),
   response_bytes:bytes,bytes:bytes.length,durable_read_at_utc:new Date()}]})}));
 await assert.rejects(corrupt.readBackExactOriginal({plan:p,responseSha256:sha}),/READ_CUSTODY/);
});

test("F026/S014: independent PG16 original bytes and real timestamps reach the existing NOAA PRE receipt format only after external authorization",async()=>{
 const flight={memberKey:"leg:pg16:reviewed",originIcao:"WSSS",destinationIcao:"OMAA",
  selectedNativeTUtc:"2026-12-17T12:00:00.000Z",
  predictionIssueUtc:"2026-12-17T05:30:00.000Z",
  reviewedPurposeSha256:H("separately signed weather purpose")};
 const claim={flightInstanceId:flight.memberKey,
  selectedNativeTUtc:flight.selectedNativeTUtc,
  manifestSha256:p.manifestSha256,rightsSha256:p.rightsSha256};
 const permit={airportIcao:"WSSS"},signal=new AbortController().signal;
 const bytes=Buffer.from('[{"icaoId":"WSSS","metarType":"METAR"}]');
 let reads=0,auth=0;
 const pool={query:async(sql,params)=>{
  reads++;assert.match(sql,/read_supplemental_original/);
  assert.deepEqual(params,[p.requestSha256]);
  return {rowCount:1,rows:[{...metadata,bytes:bytes.length,
   response_bytes:bytes,response_sha256:H(bytes),
   fetched_at_utc:new Date("2026-12-17T04:00:00.000Z"),
   durable_read_at_utc:new Date("2026-12-17T05:00:00.000Z")}]};
 }};
 const reader=createDisposableSupplementalPg16ReviewedNoaaReader({
  readerPool:pool,reviewedPlan:p,reviewedFlight:flight,
  authenticateReviewedFlight:async()=>{auth++;return true}});
 const value=await reader({claim,permit,signal});
 assert.equal(value.independentlyAuthenticated,true);
 assert.equal(value.independentRightsReviewAccepted,true);
 assert.equal(value.durableReadAtUtc,"2026-12-17T05:00:00.000Z");
 assert.equal(value.fetchedAtUtc,"2026-12-17T04:00:00.000Z");
 assert.equal(H(value.responseBytes),value.reviewedResponseSha256);
 assert.equal(value.memberKey,flight.memberKey);
 assert.deepEqual([reads,auth],[1,1]);
 await assert.rejects(reader({claim:{...claim,manifestSha256:H("foreign")},permit,signal}),/REVIEW_BINDING/);
 assert.deepEqual([reads,auth],[1,1]);
 const denied=createDisposableSupplementalPg16ReviewedNoaaReader({
  readerPool:pool,reviewedPlan:p,reviewedFlight:flight,
  authenticateReviewedFlight:async()=>false});
 assert.equal(await denied({claim,permit,signal}),null);
 assert.equal(reads,1);
 const wrongBytes=createDisposableSupplementalPg16ReviewedNoaaReader({
  readerPool:{query:async()=>({rowCount:1,rows:[{...metadata,bytes:2,
   response_bytes:bytes,response_sha256:H("forged"),
   fetched_at_utc:new Date("2026-12-17T04:00:00.000Z"),
   durable_read_at_utc:new Date("2026-12-17T05:00:00.000Z")}]})},
  reviewedPlan:p,reviewedFlight:flight,authenticateReviewedFlight:async()=>true});
 await assert.rejects(wrongBytes({claim,permit,signal}),/REVIEW_READ_CUSTODY/);
});
