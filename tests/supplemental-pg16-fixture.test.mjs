import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createDisposableSupplementalPg16Ports} from "../server/collection/supplemental-pg16-fixture.mjs";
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
