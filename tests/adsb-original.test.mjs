import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createReviewedAdsbOriginalTick} from "../server/collection/adsb-original.mjs";
import {assembleProductionRuntime} from "../server/collection/runtime.mjs";
import {runOneWakeLanes} from "../server/collection/one-wake.mjs";
const h=x=>createHash("sha256").update(x).digest("hex");
const plan=Object.freeze({sourceKind:"ADSB_LOL",aircraftIcaoHex:"4ca87c",
 manifestSha256:h("manifest"),rightsSha256:h("rights"),
 requestSha256:h("original request"),reviewedODbLUseReviewSha256:h("odbl"),
 reviewedPhysicalAircraftLinkSha256:h("same aircraft")});
const signal=()=>new AbortController().signal;
const base=()=>({readReviewedPlan:async()=>plan,
 authenticateReviewedPlan:async()=>true,
 admitOriginalOnce:async p=>({status:"ADMITTED_ONE_GET",requestSha256:p.requestSha256,
  manifestSha256:p.manifestSha256,rightsSha256:p.rightsSha256}),signal:signal()});
const responseBytes=body=>Buffer.from(JSON.stringify(body));
const aircraft={hex:"4ca87c",alt_baro:9000,seen_pos:1};
const packet={ac:[aircraft],total:1,now:1797500000000};
function custody(payload,{lostAck=false,corrupt=false}={}){
 const body=responseBytes(payload),calls={get:0,write:0,read:0};let stored;
 const opts={...base(),
 requestImpl:async(url,config)=>{
  calls.get++;assert.equal(url,"https://api.adsb.lol/v2/icao/4ca87c");
  assert.equal(config.method,"GET");assert.equal(config.redirect,"error");
  return new Response(body,{status:200});
 },
 persistExactOriginal:async({plan:p,responseBytes,responseSha256,fetchedAtUtc})=>{
  calls.write++;assert.equal(p.requestSha256,plan.requestSha256);
  assert.deepEqual(responseBytes,body);stored={responseSha256,fetchedAtUtc};
  if(lostAck)throw Error("unknown commit ack");
  return {committed:true};
 },
 readBackExactOriginal:async()=>{
  calls.read++;
  return {responseSha256:corrupt?h("foreign"):stored.responseSha256,
   requestSha256:plan.requestSha256,manifestSha256:plan.manifestSha256,
   rightsSha256:plan.rightsSha256,bytes:body.length,
   durableReadAtUtc:new Date(Date.parse(stored.fetchedAtUtc)+1).toISOString()};
 }};
 return {opts,calls};
}
test("F026/F048/S014: one independently reviewed optional ADS-B original verifies exact custody through existing ADS_B lane",async()=>{
 const {opts,calls}=custody(packet,{lostAck:true});
 const runtime=assembleProductionRuntime({adsb:{intervalMs:60000,
  createTick:s=>createReviewedAdsbOriginalTick({...opts,signal:s})},signal:signal()});
 assert.equal(runtime.readiness.ADS_B,"ASSEMBLED_NOT_COMMISSIONED");
 const out=await runOneWakeLanes({lanes:runtime.lanes,signal:signal()});
 assert.equal(out.lanes.ADS_B.status,"ADSB_ORIGINAL_DURABLY_VERIFIED");
 assert.equal(out.lanes.ADS_B.verified,1);assert.equal(out.lanes.ADS_B.providerCalls,1);
 assert.deepEqual(calls,{get:1,write:1,read:1});
 assert.equal(out.lanes.ADS_B.physicalGateOutCertifiedHere,undefined);
 assert.equal(JSON.stringify(out).includes("4ca87c"),false);
});
test("F026/S005: empty matching ADS-B response is durably verified scientific missingness, never physical gate-out",async()=>{
 const {opts,calls}=custody({ac:[],total:0,now:packet.now});
 const out=await createReviewedAdsbOriginalTick(opts)();
 assert.equal(out.status,"ADSB_EMPTY_ORIGINAL_DURABLY_VERIFIED");
 assert.equal(out.verified,1);assert.equal(out.missing,1);
 assert.equal(out.physicalGateOutCertifiedHere,false);
 assert.deepEqual(calls,{get:1,write:1,read:1});
});
test("F048: readback mismatch does not certify custody or retry original",async()=>{
 const {opts,calls}=custody(packet,{corrupt:true});
 const out=await createReviewedAdsbOriginalTick(opts)();
 assert.equal(out.status,"ADSB_CUSTODY_UNVERIFIED_NO_REPLAY");
 assert.equal(out.verified,0);assert.equal(out.missing,0);
 assert.deepEqual(calls,{get:1,write:1,read:1});
});
test("F003/F048: no signed rights, no one-use admission, stopped or no due work issue zero requests",async()=>{
 let calls=0;const never=async()=>{calls++;throw Error("forbidden")};
 const defaults={...base(),requestImpl:never,persistExactOriginal:never,readBackExactOriginal:never};
 const plans=[{...plan,sourceKind:"ADSB_OTHER"},
  {...plan,aircraftIcaoHex:"../etc"},null];
 for(const p of plans){
  const got=await createReviewedAdsbOriginalTick({...defaults,readReviewedPlan:async()=>p})();
  assert.equal(got.providerCalls,0);
 }
 const denied=await createReviewedAdsbOriginalTick({...defaults,authenticateReviewedPlan:async()=>false})();
 assert.equal(denied.status,"ADSB_REVIEW_HELD");
 const refused=await createReviewedAdsbOriginalTick({...defaults,
  admitOriginalOnce:async()=>({status:"ALREADY_RESERVED"})})();
 assert.equal(refused.status,"ADSB_ADMISSION_HELD_NO_REPLAY");
 const c=new AbortController();c.abort();
 assert.equal((await createReviewedAdsbOriginalTick({...defaults,signal:c.signal})()).status,"ADSB_STOPPED");
 assert.equal(calls,0);
});
test("F017/F048: ADS-B HTTP 429 and malformed 200 are not missing data and must not retry",async()=>{
 for(const [bytes,status] of [[null,429],[responseBytes({ac:[{hex:"badbad"}],total:1,now:packet.now}),200]]){
  let calls=0,writes=0;
  const opts={...base(),requestImpl:async()=>{calls++;return new Response(bytes??"limited",{status})},
   persistExactOriginal:async()=>{writes++},readBackExactOriginal:async()=>{throw Error("never")}};
  const r=await createReviewedAdsbOriginalTick(opts)();
  assert.equal(r.status,status===429?"ADSB_HTTP_FAILURE_NO_REPLAY":"ADSB_HTTP_UNKNOWN_NO_REPLAY");
  assert.equal(r.missing,0);assert.equal(r.providerCalls,1);
  assert.equal(calls,1);assert.equal(writes,0);
 }
});
test("F048: an inherited or getter-backed reviewed plan never calls admission or the provider",async()=>{
 const hostile=Object.assign(Object.create({authority:true}),plan);
 const accessor={...plan};let invoked=0;
 Object.defineProperty(accessor,"aircraftIcaoHex",{enumerable:true,get(){invoked++;throw Error("getter")}});
 let called=0;
 for(const p of [hostile,accessor]){
  const out=await createReviewedAdsbOriginalTick({...base(),
   readReviewedPlan:async()=>p,authenticateReviewedPlan:async()=>{called++;return true},
   persistExactOriginal:async()=>{throw Error("forbidden")},
   readBackExactOriginal:async()=>{throw Error("forbidden")}})();
  assert.equal(out.status,"ADSB_PLAN_SCOPE_HELD");
 }
 assert.equal(invoked,0);assert.equal(called,0);
});

test("F048: malformed ADS-B one-use admission cannot run port getter or permit HTTP",async()=>{
 let gets=0,called=0;
 const good=base();
 for(const admission of [
  Object.defineProperty({requestSha256:plan.requestSha256,
   manifestSha256:plan.manifestSha256,rightsSha256:plan.rightsSha256},
   "status",{enumerable:true,get(){gets++;throw Error("do not invoke")}}),
  {...await good.admitOriginalOnce(plan),extra:"surplus signer data"},
  new Proxy({}, {getPrototypeOf(){throw Error("no proxy")}})
 ]){
  const tick=createReviewedAdsbOriginalTick({...good,
   admitOriginalOnce:async()=>admission,
   requestImpl:async()=>{called++;throw Error("never GET")},
   persistExactOriginal:async()=>{throw Error("never write")},
   readBackExactOriginal:async()=>{throw Error("never read")}
  });
  const r=await tick();
  assert.equal(r.status,"ADSB_ADMISSION_HELD_NO_REPLAY");
  assert.equal(r.providerCalls,0);
 }
 assert.equal(gets,0);assert.equal(called,0);
});
test("F048: unreadable independent ADS-B custody receipt preserves one GET, one write, no replay",async()=>{
 const {opts,calls}=custody(packet);
 let getters=0;
 const original=opts.readBackExactOriginal;
 opts.readBackExactOriginal=async()=>{
  const actual=await original();
  Object.defineProperty(actual,"responseSha256",{enumerable:true,
   get(){getters++;throw Error("untrusted readback getter")}});
  return actual;
 };
 const out=await createReviewedAdsbOriginalTick(opts)();
 assert.equal(out.status,"ADSB_CUSTODY_UNVERIFIED_NO_REPLAY");
 assert.equal(out.verified,0);assert.equal(out.missing,0);
 assert.deepEqual(calls,{get:1,write:1,read:1});
 assert.equal(getters,0);
});
test("F048: hostile ADS-B due plan Proxy is held before authentication or provider access",async()=>{
 let trust=0,provider=0;
 const malicious=new Proxy({}, {getPrototypeOf(){throw Error("invalid plan")}});
 const out=await createReviewedAdsbOriginalTick({...base(),
  readReviewedPlan:async()=>malicious,
  authenticateReviewedPlan:async()=>{trust++;return true},
  requestImpl:async()=>{provider++;throw Error("unreachable")},
  persistExactOriginal:async()=>{throw Error("unreachable")},
  readBackExactOriginal:async()=>{throw Error("unreachable")}
 })();
 assert.equal(out.status,"ADSB_PLAN_SCOPE_HELD");
 assert.equal(trust,0);assert.equal(provider,0);
});

test("F048/S014: ADS-B original cannot execute post-COMMIT acknowledgment getters",async()=>{
 const {opts,calls}=custody(packet);
 let getterCalls=0;
 const original=opts.persistExactOriginal;
 opts.persistExactOriginal=async input=>{
  await original(input);
  const ack={};
  Object.defineProperty(ack,"committed",{enumerable:true,get(){getterCalls++;throw Error("getter must never run")}});
  return ack;
 };
 const result=await createReviewedAdsbOriginalTick(opts)();
 assert.equal(result.status,"ADSB_ORIGINAL_DURABLY_VERIFIED");
 assert.equal(result.originalReadbackVerified,true);
 assert.equal(getterCalls,0);
 assert.deepEqual(calls,{get:1,write:1,read:1});
});

test("F048: ADS-B terminal responses and invalid bodies abort the consumed transport",async()=>{
 for(const kind of ["204","429","oversized","invalid","stream","transport"]){
  let transportSignal,gets=0,writes=0,reads=0;
  const out=await createReviewedAdsbOriginalTick({...base(),maxBytes:1024,
   requestImpl:async(_url,options)=>{
    gets++;transportSignal=options.signal;
    if(kind==="transport")throw Error("connection closed");
    if(kind==="stream")return {status:200,body:new ReadableStream({start(c){c.error(Error("interrupted"))}})};
    if(kind==="204")return new Response(null,{status:204});
    if(kind==="429")return new Response("limited",{status:429});
    return new Response(kind==="oversized"?"x".repeat(1025):"invalid JSON",{status:200});
   },
   persistExactOriginal:async()=>{writes++},readBackExactOriginal:async()=>{reads++}
  })();
  assert.equal(out.status,kind==="204"?"ADSB_HTTP_MISSING_NO_REPLAY":
   kind==="429"?"ADSB_HTTP_FAILURE_NO_REPLAY":"ADSB_HTTP_UNKNOWN_NO_REPLAY");
  assert.equal(transportSignal.aborted,true,kind);
  assert.deepEqual([gets,writes,reads],[1,0,0]);
 }
});

test("F048: ADS-B STOP after headers or during body prevents custody writes",async()=>{
 for(const stage of ["headers","body"]){
  const owner=new AbortController();let gets=0,writes=0,reads=0,transportSignal;
  const out=await createReviewedAdsbOriginalTick({...base(),signal:owner.signal,
   requestImpl:async(_url,options)=>{
    gets++;transportSignal=options.signal;
    if(stage==="headers"){owner.abort();return new Response(responseBytes(packet),{status:200})}
    return {status:200,body:new ReadableStream({pull(c){
     c.enqueue(responseBytes(packet));owner.abort();c.close();
    }})};
   },
   persistExactOriginal:async()=>{writes++},readBackExactOriginal:async()=>{reads++}
  })();
  assert.equal(out.status,"ADSB_HTTP_UNKNOWN_NO_REPLAY");
  assert.equal(out.httpStatus,200);assert.equal(transportSignal.aborted,true);
  assert.deepEqual([gets,writes,reads],[1,0,0]);
 }
});

test("F048: ADS-B plan uses a single own-descriptor enumeration",async()=>{
 const {opts,calls}=custody(packet);let enumerations=0;
 opts.readReviewedPlan=async()=>new Proxy({...plan},{ownKeys(target){
  if(++enumerations>1)throw Error("plan changed");
  return Reflect.ownKeys(target);
 }});
 const out=await createReviewedAdsbOriginalTick(opts)();
 assert.equal(out.status,"ADSB_ORIGINAL_DURABLY_VERIFIED");
 assert.equal(enumerations,1);assert.deepEqual(calls,{get:1,write:1,read:1});
});
