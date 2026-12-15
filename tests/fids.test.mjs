import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createServer,request as httpRequest} from "node:http";
import {loadFidsFrame,createFidsTransport,draftFidsMembers} from "../server/collection/fids.mjs";
const hash=x=>createHash("sha256").update(x).digest("hex");
function frame(extra={}){
 const bytes=Buffer.from(JSON.stringify({opportunityId:"q1",manifestSha256:"a".repeat(64),contractSha256:"b".repeat(64),airportIcao:"WSSS",fromLocal:"2026-10-31T08:00",toLocal:"2026-10-31T12:00",direction:"Departure",filters:{withCancelled:false,withCodeshared:true,withCargo:false,withPrivate:false,withLocation:false,withLeg:true},dispatchStartMs:100,dispatchEndMs:200,timeoutMs:2000,maxBodyBytes:8192,maxRows:20,...extra}));
 return {bytes,f:loadFidsFrame(bytes,hash(bytes))};
}
function claim(f){return {opportunityId:"q1",attemptId:"a1",requestSha256:f.sha256,status:"RESERVED_COMMITTED"}}
const ack=c=>({...c,status:"DISPATCH_COMMITTED",databaseNowMs:150});
test("F003/F010: exact signed FIDS request flags, no hidden defaults or UTC substitution",()=>{
 const {f,bytes}=frame();const u=new URL(f.url);
 assert.equal(u.origin,"https://aerodatabox.p.rapidapi.com");assert.equal(u.pathname,"/flights/airports/icao/WSSS/2026-10-31T08%3A00/2026-10-31T12%3A00");
 assert.deepEqual(Object.fromEntries(u.searchParams),{direction:"Departure",withCancelled:"false",withCodeshared:"true",withCargo:"false",withPrivate:"false",withLocation:"false",withLeg:"true"});
 assert.throws(()=>loadFidsFrame(bytes,"0".repeat(64)),/PIN_MISMATCH/);
 for(const extra of [{fromLocal:"2026-02-30T08:00"},{fromLocal:"2026-10-31T08:00Z"},{filters:{withLeg:true}},{direction:"Maybe"},{airportIcao:"WSS"},{maxRows:0}])assert.throws(()=>frame(extra),/INVALID_FIDS_FRAME/);
});
test("F003/F010/F048: one physical HTTP GET, exact entity bytes, redirect never followed, body limit explicit",async()=>{
 const body=Buffer.from('{"departures": [ ]}\n');let hits=0,mode="ok",captured;
 const server=createServer((req,res)=>{hits++;if(mode==="redirect"){res.writeHead(302,{location:"/other"});res.end()}else if(mode==="big"){res.end(Buffer.alloc(9000))}else{res.end(body)}});
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 try{
  const f=frame().f;
  const requestImpl=(url,options,cb)=>{captured={url,options};return httpRequest("http://127.0.0.1:"+server.address().port+"/fixture",options,cb)};
  let reservations=0;
  const t=createFidsTransport({frame:f,credential:"synthetic",now:()=>150,requestImpl,claimDispatchOnce:async c=>{reservations++;return ack(c)}});
  const got=await t(claim(f));assert.deepEqual(got.body,body);assert.equal(got.httpStatus,200);
  assert.equal(captured.url,f.url);assert.equal(captured.options.headers["accept-encoding"],"identity");assert.equal(captured.options.method,"GET");
  assert.equal((await t(claim(f))).status,"HOLD_NO_REPLAY");assert.equal(hits,1);assert.equal(reservations,1);
  mode="redirect";const redirect=createFidsTransport({frame:f,credential:"synthetic",now:()=>150,requestImpl,claimDispatchOnce:async c=>ack(c)});
  assert.equal((await redirect(claim(f))).httpStatus,302);assert.equal(hits,2);
  mode="big";const big=createFidsTransport({frame:f,credential:"synthetic",now:()=>150,requestImpl,claimDispatchOnce:async c=>ack(c)});
  assert.equal((await big(claim(f))).bodyFailure,"BODY_TOO_LARGE");assert.equal(hits,3);
 }finally{await new Promise(resolve=>server.close(resolve))}
});
test("F003/F010: wrong request digest, STOP, late clock and unknown dispatch ACK issue zero HTTP requests",async()=>{
 const f=frame().f;let hits=0;
 const create=(fn,now=()=>150)=>createFidsTransport({frame:f,credential:"fixture",now,requestImpl:()=>{hits++;throw Error("must not request")},claimDispatchOnce:fn});
 await assert.rejects(create(async c=>ack(c))({...claim(f),requestSha256:"f".repeat(64)}),/SCOPE_MISMATCH/);
 assert.equal((await create(async c=>({...c,status:"HOLD_SCOPE_OR_STOP"}))(claim(f))).status,"HOLD_SCOPE_OR_STOP");
 assert.equal((await create(async c=>ack(c),()=>200)(claim(f))).status,"OUTSIDE_ORIGINAL_WINDOW");
 await assert.rejects(create(async c=>({...ack(c),attemptId:"wrong"}))(claim(f)),/ACK_SCOPE/);
 assert.equal(hits,0);
});
const selected=Date.parse("2026-10-31T00:15:00Z");
const native=(id,extra={})=>({id,number:"SQ 0078",codeshareStatus:"IsOperator",airline:{icao:"SIA"},departure:{airport:{icao:"WSSS"},scheduledTime:{utc:"2026-10-31T00:15Z"},revisedTime:{utc:"2026-10-31 00:19+0000"}},arrival:{airport:{icao:"YSSY"},scheduledTime:{utc:"2026-10-31T09:20:00.000Z"}},status:"Expected",...extra});
const member=(id,extra={})=>({memberKey:"m-"+id,providerRecordKey:id,identityReviewed:true,rightsReviewed:true,cutoffMs:400,originIcao:"WSSS",destinationIcao:"YSSY",flightNumber:"SQ78",originalSelectedDepartureMs:selected,...extra});
function draft(rows,members,change={},frameExtra={}){
 const f=frame(frameExtra).f,body=Buffer.from(JSON.stringify({departures:rows}));
 const receipt={requestSha256:f.sha256,bodySha256:hash(body),opportunityId:f.opportunityId,manifestSha256:f.manifestSha256,availableMs:300,observedMs:310,expiryMs:500,...change};
 return draftFidsMembers(body,f,receipt,members);
}
test("F026/F027: exact positive native member binds temporary FIDS fields, no physical label or Packet B release",()=>{
 const [x]=draft([native("id1")],[member("id1")]);
 assert.equal(x.status,"MATCHED_TEMPORARY_FIELD_DRAFT");assert.equal(x.physicalGateOutVerified,false);
 assert.equal(x.temporaryFields.operating_carrier.value,"SIA");assert.equal(x.temporaryFields.provider_revised_departure_utc.value,Date.parse("2026-10-31T00:19Z"));
 assert.equal(x.temporaryFields.operating_carrier.availableMs,300);assert.equal("packet" in x,false);
});
test("F026/F027/S019: ambiguous, codeshared, late, id-less and retimed peers cannot poison independently valid member",()=>{
 const rows=[native("good"),native("dup"),native("dup"),native("code",{codeshareStatus:"IsCodeshared"}),native("late"),native("retimed",{departure:{airport:{icao:"WSSS"},scheduledTime:{utc:"2026-10-31T00:16Z"}}})];
 const m=[member("dup"),member("code"),member("late",{cutoffMs:300}),member("idless",{providerRecordKey:null}),member("retimed"),member("good")];
 assert.deepEqual(draft(rows,m).map(x=>x.status),["HOLD_NATIVE_ID_AMBIGUOUS","HOLD_NOT_POSITIVE_OPERATOR","HOLD_MEMBER_SCOPE_OR_AS_OF","CONDITIONAL_IDENTITY_REVIEW_REQUIRED","HOLD_ORIGINAL_IDENTITY_DRIFT","MATCHED_TEMPORARY_FIELD_DRAFT"]);
 assert.deepEqual(draft([native("good")],[member("good"),member("good",{memberKey:"other"})]).map(x=>x.status),["HOLD_NATIVE_ID_AMBIGUOUS","HOLD_NATIVE_ID_AMBIGUOUS"]);
});
test("F026/F048: wrong original hash, missing requested array, invalid optional date and row limit",()=>{
 assert.throws(()=>draft([native("a")],[member("a")],{bodySha256:"0".repeat(64)}),/UNVERIFIED/);
 assert.throws(()=>draft([native("a")],[member("a")],{observedMs:500}),/UNVERIFIED/);
 assert.throws(()=>draft([native("a")],[member("a")],{}, {direction:"Both"}),/INVALID_FIDS_POPULATION/);
 assert.throws(()=>draft([native("a"),native("b")],[member("a")],{}, {maxRows:1}),/INVALID_FIDS_POPULATION/);
 const [x]=draft([native("a",{arrival:{airport:{icao:"YSSY"},scheduledTime:{utc:"2026-02-30T09:20Z"}}})],[member("a")]);
 assert.equal(x.temporaryFields.scheduled_arrival_utc.state,"missing");
});

const conditionalMember=(extra={})=>member("conditional",{providerRecordKey:null,conditionalScopeReviewed:true,...extra});
const idless=(extra={})=>native(undefined,extra);
test("F005 F027 F030 F031 W005 W027 W030 H005 H027 H030 I024 I026 T005 T018: unique reviewed ID-less positive operator can preserve temporary conditional evidence",()=>{
 const row=idless({departure:{scheduledTime:{utc:"2026-10-31 00:15+00:00"},revisedTime:{utc:"2026-10-31T00:19Z"}}});
 const [x]=draft([row],[conditionalMember()]);
 assert.equal(x.status,"MATCHED_CONDITIONAL_TEMPORARY_FIELD_DRAFT");assert.equal(x.identityKind,"conditional_idless");assert.equal(x.originFromRequest,true);assert.equal(x.physicalGateOutVerified,false);
 assert.equal(x.temporaryFields.origin_icao.value,"WSSS");assert.equal("packet" in x,false);
 assert.equal(draft([row],[conditionalMember({conditionalScopeReviewed:false})])[0].status,"CONDITIONAL_IDENTITY_REVIEW_REQUIRED");
});
test("F030 W030 H030 I024 T005 T018: entire-original duplicate positive service, including other time, cannot be selected by nearest time",()=>{
 const other=native("native-other",{departure:{airport:{icao:"WSSS"},scheduledTime:{utc:"2026-10-31T07:00Z"}}});
 assert.equal(draft([idless(),other],[conditionalMember()])[0].status,"HOLD_CONDITIONAL_SERVICE_AMBIGUOUS");
 assert.equal(draft([idless(),native("marketing",{codeshareStatus:"IsCodeshared"})],[conditionalMember()])[0].status,"MATCHED_CONDITIONAL_TEMPORARY_FIELD_DRAFT");
 assert.equal(draft([native("native")],[conditionalMember()])[0].status,"HOLD_CONDITIONAL_NATIVE_CONFLICT");
 assert.equal(draft([idless()],[conditionalMember(),conditionalMember({memberKey:"other"})])[0].status,"HOLD_CONDITIONAL_SERVICE_AMBIGUOUS");
});
test("F005 F027 F031 S019: contrary origin, missing route, retimed or invalid identity do not certify conditional matches",()=>{
 const contrary=idless({departure:{airport:{icao:"KJFK"},scheduledTime:{utc:"2026-10-31T00:15Z"}}});
 assert.equal(draft([contrary],[conditionalMember()])[0].status,"HOLD_CONDITIONAL_SERVICE_AMBIGUOUS");
 assert.equal(draft([idless({departure:{airport:{icao:"WSSS"},scheduledTime:{utc:"2026-10-31T00:16Z"}}})],[conditionalMember()])[0].status,"HOLD_ORIGINAL_IDENTITY_DRIFT");
 assert.equal(draft([idless({id:42})],[conditionalMember()])[0].status,"HOLD_CONDITIONAL_NATIVE_CONFLICT");
});
