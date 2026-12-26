import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createServer,request as httpRequest} from "node:http";
import {FEATURE_NAMES,selectBoundPreFeatures,selectedPreFeatureDigest} from "../server/collection/pre.mjs";
import {validateSelectedPreVector} from "../server/collection/packet.mjs";
import {bindReviewedPreSupplementalConnection,compileReviewedAdsbV2PositionCandidate} from "../server/collection/adsb-pre.mjs";
import {loadFidsFrame,createFidsTransport,draftFidsMembers,draftConditionalPostMembers,compileFidsSource,compileFidsPost} from "../server/collection/fids.mjs";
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
test("F026/F027: native identifiers cannot override explicit non-passenger scope",()=>{
 const flags=["isCargo","isPrivate","isGeneralAviation","isCharter"];
 const rows=flags.map((flag,i)=>native("excluded-"+i,{[flag]:true}));
 const members=flags.map((_,i)=>member("excluded-"+i));
 const result=draft([...rows,native("eligible")],[...members,member("eligible")]);
 assert.deepEqual(result.map(x=>x.status),[...flags.map(()=>"HOLD_NATIVE_SCOPE_CONTRADICTION"),"MATCHED_TEMPORARY_FIELD_DRAFT"]);
 assert.ok(result.slice(0,4).every(x=>!("temporaryFields" in x)));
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


const T=selected,W=T+7200000,C=T-21600000;
function postFrame(extra={}){
 return frame({opportunityId:"post",filters:{withCancelled:true,withCodeshared:true,withCargo:false,withPrivate:false,withLocation:false,withLeg:true},dispatchStartMs:T+3600000,dispatchEndMs:T+4800000,...extra}).f;
}
const packetId=i=>"12345678-1234-4234-9234-"+String(i).padStart(12,"0");
function postMember(f,i,extra={}){
 return {packetId:packetId(i),horizon:"T-6h",identityReviewed:true,rightsReviewed:true,conditionalScopeReviewed:true,latestAsOfReviewed:true,
  manifestSha256:f.manifestSha256,postFrameSha256:f.sha256,originIcao:"WSSS",destinationIcao:"YSSY",flightNumber:"SQ"+(77+i),providerRecordKey:null,
  preOpportunityId:"pre-"+i,preOriginalSha256:"c".repeat(64),firstScheduledDepartureMs:T,asOfScheduledDepartureMs:T,
  preAvailableMs:C-120000,preVerifiedMs:C-1000,associationExpiryMs:W+3600000,...extra};
}
function postRow(i,delta,extra={}){
 const row=idless({number:"SQ "+(77+i),departure:{airport:{icao:"WSSS"},scheduledTime:{utc:new Date(T+delta).toISOString()},revisedTime:{utc:new Date(T+7200000).toISOString()},runwayTime:{utc:new Date(T+10800000).toISOString()}},...extra});
 return row;
}
function postDraft(rows,memberOverrides,receiptOverrides={},frameOverrides={}){
 const f=postFrame(frameOverrides),body=Buffer.from(JSON.stringify({departures:rows}));
 const members=memberOverrides.map(([i,o])=>postMember(f,i,o));
 const receipt={requestSha256:f.sha256,bodySha256:hash(body),opportunityId:f.opportunityId,manifestSha256:f.manifestSha256,originalSha256:"d".repeat(64),availableMs:W-1000,observedMs:W,expiryMs:W+7200000,...receiptOverrides};
 return draftConditionalPostMembers(body,f,receipt,members);
}
test("F029/F042 S014 S039: real FIDS schedule field, signed fractional arithmetic, both exact 15-minute boundaries, no movement proxy",()=>{
 const deltas=[-900001,-900000,-899999,-150000,0,75000,899999,900000,900001];
 const rows=deltas.map((d,i)=>postRow(i+1,d));
 const result=postDraft(rows,deltas.map((_,i)=>[i+1,{}]));
 assert.deepEqual(result.map(x=>x.privateDeltaMs),deltas);
 assert.deepEqual(result.map(x=>x.outcomeDraft.value),[1,1,0,0,0,0,0,1,1]);
 assert.ok(result.every(x=>x.status==="OBSERVED_CONDITIONAL_TARGET_DRAFT"&&x.physicalGateOutVerified===false&&Object.keys(x.outcomeDraft).sort().join("|")==="packetId|state|targetKind|value"));
 const onlyMovement=postRow(1,0,{departure:{airport:{icao:"WSSS"},revisedTime:{utc:new Date(T+900000).toISOString()}}});
 assert.equal(postDraft([onlyMovement],[[1,{}]])[0].status,"UNKNOWN_POST_SCHEDULE");
});
test("S284 Amendment E: a cancelled service is a separate outcome, never a zero schedule revision",()=>{
 for(const status of ["Canceled","Cancelled","CanceledUncertain"])
  assert.equal(postDraft([postRow(1,0,{status})],[[1,{}]])[0].status,"CANCELLATION_SEPARATE_OUTCOME");
 for(const status of ["Departed","Delayed","Diverted",undefined])
  assert.equal(postDraft([postRow(1,0,{status})],[[1,{}]])[0].status,"OBSERVED_CONDITIONAL_TARGET_DRAFT");
});
test("F029/F033 S024: real T6 cutoff and fixed T+2h watermark, no late POST, false historical replay or early assessment",()=>{
 const row=postRow(1,0),one=[[1,{}]];
 assert.equal(postDraft([row],one,{availableMs:W,observedMs:W})[0].status,"OBSERVED_CONDITIONAL_TARGET_DRAFT");
 assert.equal(postDraft([row],one,{availableMs:W+1,observedMs:W+1})[0].status,"HOLD_POST_CLOCK_OR_CUSTODY");
 assert.equal(postDraft([row],one,{availableMs:W-1000,observedMs:W-1})[0].status,"POST_ASSESSMENT_NOT_DUE");
 for(const extra of [{preVerifiedMs:C},{preVerifiedMs:C+1},{preOriginalSha256:"d".repeat(64)},{preOpportunityId:"post"},{associationExpiryMs:W},{asOfScheduledDepartureMs:T-60000},{latestAsOfReviewed:false},{postFrameSha256:"f".repeat(64)}])assert.notEqual(postDraft([row],[[1,extra]])[0].status,"OBSERVED_CONDITIONAL_TARGET_DRAFT");
 assert.equal(postDraft([row],[[1,{asOfScheduledDepartureMs:T-60000,frozenReferenceReviewed:true}]])[0].privateDeltaMs,60000);
});
test("F005/F030/F042 S006 S019: missing, ambiguous, native-conflict and explicit out-of-scope POST peers do not poison good peer",()=>{
 const rows=[postRow(1,0),postRow(2,0),postRow(2,1000),postRow(3,0,{id:"native"}),postRow(4,0,{isCargo:true})];
 const out=postDraft(rows,[1,2,3,4,5].map(i=>[i,{}]));
 assert.deepEqual(out.map(x=>x.status),["OBSERVED_CONDITIONAL_TARGET_DRAFT","HOLD_POST_MEMBER_AMBIGUOUS","HOLD_POST_IDENTITY_OR_SCOPE","HOLD_POST_IDENTITY_OR_SCOPE","NO_POST_MEMBER"]);
 assert.ok(out.slice(1).every(x=>!Object.hasOwn(x,"outcomeDraft")));
 assert.equal(draft([idless({isPrivate:true})],[conditionalMember()])[0].status,"HOLD_CONDITIONAL_SCOPE_CONTRADICTION");
 assert.throws(()=>postDraft([postRow(1,0)],[[1,{}]],{bodySha256:"0".repeat(64)}),/UNVERIFIED_FIDS_ORIGINAL/);
});

test("F026/F027/S019: inadmissible native and conditional peer claims do not veto an eligible PRE",()=>{
 assert.deepEqual(draft([native("good")],[member("good"),member("good",{memberKey:"late",cutoffMs:300})]).map(x=>x.status),["MATCHED_TEMPORARY_FIELD_DRAFT","HOLD_MEMBER_SCOPE_OR_AS_OF"]);
 assert.deepEqual(draft([idless()],[conditionalMember(),conditionalMember({memberKey:"wrong",conditionalScopeReviewed:false})]).map(x=>x.status),["MATCHED_CONDITIONAL_TEMPORARY_FIELD_DRAFT","CONDITIONAL_IDENTITY_REVIEW_REQUIRED"]);
 assert.deepEqual(draft([idless()],[conditionalMember(),conditionalMember({memberKey:"other"})]).map(x=>x.status),["HOLD_CONDITIONAL_SERVICE_AMBIGUOUS","HOLD_CONDITIONAL_SERVICE_AMBIGUOUS"]);
 assert.deepEqual(draft([native("good")],[member("good"),member("good",{cutoffMs:300})]).map(x=>x.status),["HOLD_MEMBER_SCOPE_OR_AS_OF","HOLD_MEMBER_SCOPE_OR_AS_OF"]);
});
test("F042/W075/S019: foreign-frame and expired POST peers are local; eligible duplicate claims still hold",()=>{
 const rows=[postRow(1,0)],peer={flightNumber:"SQ78"};
 assert.deepEqual(postDraft(rows,[[1,{}],[2,{...peer,postFrameSha256:"f".repeat(64)}],[3,{...peer,associationExpiryMs:W}]]).map(x=>x.status),["OBSERVED_CONDITIONAL_TARGET_DRAFT","HOLD_POST_MEMBER_SCOPE","HOLD_POST_CLOCK_OR_CUSTODY"]);
 assert.deepEqual(postDraft(rows,[[1,{}],[2,peer]]).map(x=>x.status),["HOLD_POST_MEMBER_AMBIGUOUS","HOLD_POST_MEMBER_AMBIGUOUS"]);
 assert.deepEqual(postDraft(rows,[[1,{}],[1,{postFrameSha256:"f".repeat(64)}]]).map(x=>x.status),["HOLD_POST_MEMBER_SCOPE","HOLD_POST_MEMBER_SCOPE"]);
});


test("I308/T305: source-shaped originals through all four supplemental readers and canonical sixteen-slot PRE",async()=>{
 const native=Date.parse("2026-12-20T12:00:00.000Z"),cutoff=native-21600000,issue=cutoff-300000,iso=x=>new Date(x).toISOString();
 const early=iso(issue-3600000),flight="leg:integrated-source-fixture",origin="WSSS",dest="YSSY";
 const f=frame({fromLocal:"2026-12-20T19:00",toLocal:"2026-12-20T23:00",dispatchStartMs:issue-7200000,dispatchEndMs:issue-3600000}).f;
 const body=Buffer.from(JSON.stringify({departures:[{id:"native1",number:"SQ 0078",codeshareStatus:"IsOperator",airline:{icao:"SIA"},departure:{airport:{icao:origin},scheduledTime:{utc:iso(native)},revisedTime:{utc:iso(native+600000)}},arrival:{airport:{icao:dest},scheduledTime:{utc:iso(native+28800000)}},status:"Expected"}]}));
 const sourceHash=hash(body),[draft]=draftFidsMembers(body,f,{requestSha256:f.sha256,bodySha256:sourceHash,opportunityId:f.opportunityId,manifestSha256:f.manifestSha256,availableMs:issue-1800000,observedMs:issue-1000,expiryMs:issue+3600000},[{memberKey:flight,providerRecordKey:"native1",identityReviewed:true,rightsReviewed:true,cutoffMs:cutoff,originIcao:origin,destinationIcao:dest,flightNumber:"SQ78",originalSelectedDepartureMs:native}]);
 assert.equal(draft.status,"MATCHED_TEMPORARY_FIELD_DRAFT");
 const claim={flightInstanceId:flight,selectedNativeTUtc:iso(native),manifestSha256:hash("manifest"),rightsSha256:hash("rights"),horizon:"T-6h",cutoffUtc:iso(cutoff)};
 const common={memberKey:flight,originIcao:origin,destinationIcao:dest,selectedNativeTUtc:iso(native),predictionIssueUtc:iso(issue),horizon:claim.horizon,cutoffUtc:claim.cutoffUtc,manifestSha256:claim.manifestSha256,rightsSha256:claim.rightsSha256,independentlyAuthenticated:true,independentRightsReviewAccepted:true};
 const weather=(records)=>{const responseBytes=Buffer.from(JSON.stringify(records));return {...common,responseBytes,reviewedResponseSha256:hash(responseBytes),reviewedPurposeSha256:hash("weather purpose"),fetchedAtUtc:iso(issue-1800000),durableReadAtUtc:iso(issue-1200000)}};
 const metar=weather([{icaoId:origin,metarType:"METAR",obsTime:(issue-3600000)/1000,visib:"2",wspd:12}]);
 const from=native/1000-86400,to=native/1000+86400;
 const tafRow=(airport,visib,cover,base)=>({icaoId:airport,issueTime:iso(issue-7200000),validTimeFrom:from,validTimeTo:to,fcsts:[{timeFrom:from,timeTo:to,fcstChange:null,visib,clouds:[{cover,base}]}]});
 const taf=weather([tafRow(origin,"2","BKN",800),tafRow(dest,"6+","SCT",5000)]);
 const adsbBytes=Buffer.from(JSON.stringify({ac:[{hex:"4ca87c",lat:1.36,lon:103.99,seen_pos:10,alt_baro:"ground"}],total:1,now:issue-60000}));
 const position=compileReviewedAdsbV2PositionCandidate({responseBytes:adsbBytes,responseSha256:hash(adsbBytes),aircraftIcaoHex:"4ca87c",originIcao:origin,originLatitude:1.36,originLongitude:103.99,maxDistanceKm:10,fetchedAtUtc:iso(issue-50000),durableReadAtUtc:iso(issue-40000),predictionIssueUtc:iso(issue)});
 assert.equal(position.status,"ADSB_V2_TEMPORARY_POSITION_CANDIDATE");
 const adsb={...common,responseBytes:adsbBytes,reviewedResponseSha256:hash(adsbBytes),reviewedRequestSha256:hash("reviewed ADSB request"),aircraftIcaoHex:"4ca87c",originLatitude:1.36,originLongitude:103.99,maxDistanceKm:10,fetchedAtUtc:iso(issue-50000),reviewedPhysicalAircraftLinkSha256:hash("physical link"),reviewedODbLUseReviewSha256:hash("ODbL"),reviewedIncomingLegSha256:hash("inbound"),reviewedOutgoingLegSha256:hash("outbound"),inboundTailAssignmentAvailableAtUtc:early,outboundTailAssignmentAvailableAtUtc:early,durableReadAtUtc:iso(issue-40000),independentPhysicalLinkAccepted:true};
 const base={originIcao:origin,destinationIcao:dest,observedAtUtc:early,publishedAtUtc:early,availableAtUtc:early,validFromUtc:early,validToUtc:null,evidenceSha256:hash("historical original")};
 const route={...base,field:"prior_route_departure_delay_median_minutes",value:-12,supportCount:5,coverageComplete:true};
 const historyBytes=Buffer.from(JSON.stringify([route,{...route,field:"prior_airport_departure_delay_median_minutes",value:8},{...route,field:"airport_congestion_1h",value:0,supportCount:0},{...base,field:"prior_aircraft_turnaround_minutes",incomingLegSha256:hash("inbound"),outgoingLegSha256:hash("outbound"),physicalTailLinkSha256:hash("physical link"),inboundDestinationIcao:origin,inboundGateInUtc:early,inboundGateInAvailableAtUtc:early,outboundScheduledGateOutUtc:iso(native),outboundScheduleAvailableAtUtc:early,inboundTailAvailableAtUtc:early,outboundTailAvailableAtUtc:early}]));
 const history={...common,horizon:"T-6h",cutoffUtc:iso(cutoff),historyBytes,reviewedHistorySha256:hash(historyBytes),reviewedRightsSha256:hash("history rights"),reviewedHistoryPolicySha256:hash("history policy"),independentHistoryReviewAccepted:true,reviewedRouteEntityId:"fixture-route"};
 const counts={metar:0,taf:0,adsb:0,history:0};let adsbReceipt=adsb;
 const read=bindReviewedPreSupplementalConnection({reviewedSupplementalSources:{
  readReviewedMetar:async()=>{counts.metar++;return metar},readReviewedTaf:async()=>{counts.taf++;return taf},
  readReviewedAdsb:async()=>{counts.adsb++;return adsbReceipt},readReviewedHistory:async()=>{counts.history++;return history},
  readHistoricalAsOfRows:async q=>JSON.parse(historyBytes.toString()).filter(x=>q.fieldNames.includes(x.field)).map(x=>({
   entityType:q.entityType,entityId:q.entityId,featureName:x.field,featureValue:x.value,
   source:"fixture archive",sourceVersion:"v1",sourceTimestamp:x.observedAtUtc,
   informationAvailableTimestamp:x.availableAtUtc,validFrom:x.validFromUtc,validTo:x.validToUtc,payloadSha256:x.evidenceSha256
  }))
 }});
 const supplemental=await read({claim,permit:{airportIcao:origin},fieldNames:FEATURE_NAMES.slice(6),signal:new AbortController().signal});
 assert.deepEqual(counts,{metar:1,taf:1,adsb:1,history:1});
 assert.deepEqual(supplemental.map(x=>x.field).sort(),FEATURE_NAMES.slice(6).sort());assert.equal(supplemental.unavailableSources,0);
 const input={memberKey:flight,horizon:"T-6h",selectedNativeTUtc:iso(native),cutoffUtc:iso(cutoff),issuedAtUtc:iso(issue),sourceDraft:draft,sourceRecordId:sourceHash,supplemental};
 const selected=selectBoundPreFeatures(input),values=[origin,dest,"SIA",iso(native+28800000),iso(native+600000),"Expected",3219,12,"IFR","VFR",(native-Date.parse(early))/60000,false,70,-12,8,0];
 assert.deepEqual(selected.features.map(f=>f.value),values);
 const v=validateSelectedPreVector({issuedAtUtc:iso(issue),sourceResponseSha256:sourceHash},selected.features);
 assert.equal(v.snapshotFeatures.length,16);assert.equal(Object.values(v.missingness).filter(x=>x==="missing").length,0);
 assert.equal(new Set(selected.features.map(selectedPreFeatureDigest)).size,16);
 // Missing optional peer preserves the base and independent others.
 // Exercise real composed reader failure, not manually dropping fields.
 adsbReceipt={...adsb,horizon:"T-90m"};
 const partial=await read({claim,permit:{airportIcao:origin},fieldNames:FEATURE_NAMES.slice(6),signal:new AbortController().signal});
 assert.equal(partial.unavailableSources,1);assert.equal(partial.length,8);
 assert.deepEqual(counts,{metar:2,taf:2,adsb:2,history:2});
 const withoutAdsb=selectBoundPreFeatures({...input,supplemental:partial});
 assert.equal(withoutAdsb.features.filter(f=>f.value===null).length,2);
 assert.deepEqual(withoutAdsb.features.filter(f=>f.source!=="ADSB_LOL"&&!f.featureName.startsWith("prior_aircraft_adsb_")),selected.features.filter(f=>f.source!=="ADSB_LOL"));
 assert.equal(Object.values(validateSelectedPreVector({issuedAtUtc:iso(issue),sourceResponseSha256:sourceHash},withoutAdsb.features).missingness).filter(v=>v==="missing").length,2);
 const malformedCarrier=selected.features.map(f=>f.featureName==="operating_carrier"?{...f,value:"carrier too long"}:f);
 assert.throws(()=>validateSelectedPreVector({issuedAtUtc:iso(issue),sourceResponseSha256:sourceHash},malformedCarrier),/SNAPSHOT_VECTOR_VALUE/);
});

test("FIDS frame scope comes from the pinned bytes even with an overridden decoder",()=>{
 const {bytes}=frame(),pin=hash(bytes),foreign=JSON.parse(bytes.toString("utf8"));
 foreign.airportIcao="OMAA";let calls=0;
 bytes.toString=()=>{calls++;return JSON.stringify(foreign)};
 bytes.valueOf=()=>{calls++;return Buffer.from(JSON.stringify(foreign))};
 const loaded=loadFidsFrame(bytes,pin);
 assert.equal(loaded.airportIcao,"WSSS");
 assert.equal(loaded.sha256,pin);assert.equal(calls,0);
 assert.throws(()=>loadFidsFrame(bytes,hash(JSON.stringify(foreign))),/FIDS_FRAME_PIN_MISMATCH/);
});

test("FIDS source and POST retain the same bytes used for parsing and hashing",()=>{
 const {f}=frame(),body=Buffer.from(JSON.stringify({departures:[]}));
 const original=Buffer.from(body),pin=hash(body);let calls=0;
 body.toString=()=>{calls++;return Buffer.from("foreign").toString("base64")};
 body.valueOf=()=>{calls++;return Buffer.from("foreign")};
 const binding={kind:"SOURCE",frame:f,sourceCustody:{providerApiVersion:"fixture",fidsProtocolVersion:"fixture"},
  airportIanaTimezone:"Asia/Singapore",providerContractSha256:"b".repeat(64),from:0,to:100000000};
 const id="11111111-1111-4111-8111-111111111111";
 for(const result of [compileFidsSource(body,binding,id,1000),
  compileFidsPost(body,{...binding,kind:"POST",token:"c".repeat(64),postCustody:binding.sourceCustody},id,1000)]){
  const evidence=result.envelope.originalDecodedEntityBodyEvidence;
  assert.equal(result.originalSha256,pin);
  assert.equal(evidence.bodySha256,pin);
  assert.equal(evidence.bodyBase64,original.toString("base64"));
 }
 assert.deepEqual(draftFidsMembers(body,f,{requestSha256:f.sha256,bodySha256:pin,
  opportunityId:f.opportunityId,manifestSha256:f.manifestSha256,
  availableMs:1,observedMs:2,expiryMs:3},[]),[]);
 assert.equal(calls,0);
});
