import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {compileReviewedHistoricPreReceipt} from "../server/collection/historic-pre.mjs";
import {bindReviewedPreSupplementalConnection} from "../server/collection/adsb-pre.mjs";
import {selectBoundPreFeatures,selectedPreFeatureDigest} from "../server/collection/pre.mjs";
const h=x=>createHash("sha256").update(x).digest("hex");
const iso=x=>new Date(x).toISOString(),native="2026-12-20T12:00:00.000Z",cutoff="2026-12-20T06:00:00.000Z",issue="2026-12-20T05:55:00.000Z",early="2026-12-20T05:00:00.000Z";
const base={originIcao:"WSSS",destinationIcao:"YSSY",observedAtUtc:early,publishedAtUtc:early,availableAtUtc:early,validFromUtc:early,validToUtc:null,evidenceSha256:h("reviewed source")};
const route={...base,field:"prior_route_departure_delay_median_minutes",value:-12,supportCount:5,coverageComplete:true};
const airport={...route,field:"prior_airport_departure_delay_median_minutes",value:8};
const congestion={...route,field:"airport_congestion_1h",value:0,supportCount:0};
const turn={...base,field:"prior_aircraft_turnaround_minutes",incomingLegSha256:h("inbound"),outgoingLegSha256:h("outbound"),physicalTailLinkSha256:h("reviewed physical tail"),inboundDestinationIcao:"WSSS",inboundGateInUtc:early,inboundGateInAvailableAtUtc:early,outboundScheduledGateOutUtc:native,outboundScheduleAvailableAtUtc:early,inboundTailAvailableAtUtc:early,outboundTailAvailableAtUtc:early};
const make=(rows=[route,airport,congestion,turn])=>{const historyBytes=Buffer.from(JSON.stringify(rows));return {memberKey:"leg:fixture-history",originIcao:"WSSS",destinationIcao:"YSSY",predictionIssueUtc:issue,selectedNativeTUtc:native,cutoffUtc:cutoff,horizon:"T-6h",reviewedHistorySha256:h(historyBytes),reviewedRightsSha256:h("rights review"),reviewedHistoryPolicySha256:h("policy"),historyBytes,independentHistoryReviewAccepted:true,independentRightsReviewAccepted:true,independentlyAuthenticated:true,manifestSha256:h("manifest"),rightsSha256:h("rights")}};
test("F026/S014: all four reviewed historical features reach the original as-of selector without raw history",()=>{
 const r=make(),o=compileReviewedHistoricPreReceipt(r);
 assert.deepEqual(o.observations.map(x=>x.value),[-12,8,0,420]);assert.equal(o.physicalLabelQualified,false);
 const sourceDraft={memberKey:r.memberKey,status:"MATCHED_TEMPORARY_FIELD_DRAFT",temporaryFields:{origin_icao:{state:"observed",value:"WSSS",availableMs:Date.parse(early)},destination_icao:{state:"observed",value:"YSSY",availableMs:Date.parse(early)}}};
 const input={memberKey:r.memberKey,horizon:r.horizon,selectedNativeTUtc:native,cutoffUtc:cutoff,issuedAtUtc:issue,sourceDraft,sourceRecordId:h("fids"),supplemental:o.observations};
 const selected=selectBoundPreFeatures(input);
 assert.equal(selected.features.find(x=>x.featureName===route.field).value,-12);
 assert.equal(selected.features.find(x=>x.featureName===turn.field).value,420);
 const foreign=selectBoundPreFeatures({...input,sourceDraft:{...sourceDraft,temporaryFields:{...sourceDraft.temporaryFields,destination_icao:{state:"observed",value:"OMAA",availableMs:Date.parse(early)}}}});
 assert.equal(foreign.features.find(x=>x.featureName===route.field).value,null);
 assert.equal(foreign.diagnostics[route.field],"HISTORY_ROUTE_UNVERIFIED");
 assert.equal(foreign.features.find(x=>x.featureName===airport.field).value,8);
 assert.ok(!JSON.stringify(o).includes(turn.physicalTailLinkSha256));
});
test("F026/S005: later publication, weak support, conflicting medians and unverified tail are missing, not invented",()=>{
 const r=make([{...route,supportCount:4},{...airport,publishedAtUtc:cutoff,availableAtUtc:cutoff},congestion,{...turn,outgoingLegSha256:turn.incomingLegSha256}]);
 assert.deepEqual(compileReviewedHistoricPreReceipt(r).observations.map(x=>x.field),[congestion.field]);
 assert.deepEqual(compileReviewedHistoricPreReceipt(make([route,{...route,value:19},airport])).observations.map(x=>x.field),[airport.field]);
 assert.throws(()=>compileReviewedHistoricPreReceipt({...make(),reviewedHistorySha256:h("foreign bytes")}),/REVIEW_SCOPE/);
});
test("F026/S014: historical PRE ignores accessor-supplied source custody and reviewed clocks",()=>{
 for(const key of ["memberKey","historyBytes","reviewedHistorySha256",
  "predictionIssueUtc","independentRightsReviewAccepted"]){
  const input=make();let getterCalls=0;
  Object.defineProperty(input,key,{enumerable:true,configurable:true,
   get(){getterCalls++;throw Error("unsafe history getter invoked")}});
  assert.throws(()=>compileReviewedHistoricPreReceipt(input),/REVIEW_SCOPE/);
  assert.equal(getterCalls,0,key+" getter");
 }
 const hidden=make();Object.defineProperty(hidden,"rawSource",{value:"sensitive",enumerable:false});
 assert.throws(()=>compileReviewedHistoricPreReceipt(hidden),/REVIEW_SCOPE/);
});
test("F026: history reader is bound to exact permit and uses one existing optional callback",async()=>{
 const r=make(),claim={flightInstanceId:r.memberKey,selectedNativeTUtc:native,horizon:r.horizon,cutoffUtc:cutoff,manifestSha256:r.manifestSha256,rightsSha256:r.rightsSha256};
 let calls=0;const reader=bindReviewedPreSupplementalConnection({reviewedSupplementalSources:{readReviewedHistory:async()=>{calls++;return r}}});
 const out=await reader({claim,permit:{airportIcao:"WSSS"},fieldNames:[route.field],signal:new AbortController().signal});
 assert.equal(calls,1);assert.equal(out.length,0);assert.equal(out.unavailableSources,1,
  "reviewed aggregate alone cannot substitute for the native store readback");
 const independentTail=await reader({claim,permit:{airportIcao:"WSSS"},
  fieldNames:[route.field,turn.field],signal:new AbortController().signal});
 assert.deepEqual(independentTail.map(x=>x.field),[turn.field]);
 assert.equal(independentTail.unavailableSources,1,"missing aggregate readback preserves independent tail evidence");
 const bad=await reader({claim:{...claim,flightInstanceId:"leg:foreign"},permit:{airportIcao:"WSSS"},fieldNames:[route.field],signal:new AbortController().signal});
 assert.equal(bad.length,0);assert.equal(bad.unavailableSources,1);
});

test("F026/S005: origin-only aggregates survive missing route and the wrong inbound airport cannot create a turnaround buffer",()=>{
 const receipt=make([{...airport,destinationIcao:null},{...congestion,destinationIcao:null},{...turn,inboundDestinationIcao:"OMAA"}]);
 assert.deepEqual(compileReviewedHistoricPreReceipt(receipt).observations.map(x=>x.field),[airport.field,congestion.field]);
 const originOnly={...make([{...airport,destinationIcao:null},{...congestion,destinationIcao:null}]),destinationIcao:null};
 const result=compileReviewedHistoricPreReceipt(originOnly);
 const sourceDraft={memberKey:originOnly.memberKey,status:"MATCHED_TEMPORARY_FIELD_DRAFT",temporaryFields:{origin_icao:{state:"observed",value:"WSSS",availableMs:Date.parse(early)}}};
 const selected=selectBoundPreFeatures({memberKey:originOnly.memberKey,horizon:originOnly.horizon,selectedNativeTUtc:native,cutoffUtc:cutoff,issuedAtUtc:issue,sourceDraft,sourceRecordId:h("fids"),supplemental:result.observations});
 assert.equal(selected.features.find(x=>x.featureName===airport.field).value,8);
 assert.equal(selected.features.find(x=>x.featureName===congestion.field).value,0);
 assert.equal(selected.features.find(x=>x.featureName===route.field).value,null);
});

test("F026/S014: a changed sibling historical receipt cannot invalidate an independent unchanged signed field",()=>{
 const a=compileReviewedHistoricPreReceipt(make([route,airport])).observations.find(x=>x.field===route.field);
 const b=compileReviewedHistoricPreReceipt(make([route,airport,congestion])).observations.find(x=>x.field===route.field);
 assert.notEqual(make([route,airport]).reviewedHistorySha256,make([route,airport,congestion]).reviewedHistorySha256);
 assert.equal(a.sourceRecordId,b.sourceRecordId);
 const c=compileReviewedHistoricPreReceipt({...make([route,airport]),reviewedHistoryPolicySha256:h("successor policy")}).observations.find(x=>x.field===route.field);
 assert.notEqual(c.sourceRecordId,a.sourceRecordId);
 const changed=compileReviewedHistoricPreReceipt(make([{...route,value:20},airport])).observations.find(x=>x.field===route.field);
 assert.equal(a.sourceRecordId,changed.sourceRecordId);
 const feature=x=>({featureName:x.field,value:x.value,source:x.source,sourceVersion:x.sourceRecordId,informationAvailableAt:new Date(x.availableAtUtc)});
 assert.notEqual(selectedPreFeatureDigest(feature(a)),selectedPreFeatureDigest(feature(changed)));
});
test("F026/Amendment E: reviewed same-tail planned buffer permits the approved 72-hour horizon, not an actual gate-out target",()=>{
 const prior=hours=>iso(Date.parse(native)-hours*3600000);
 const candidate=hours=>({...turn,observedAtUtc:prior(hours),inboundGateInUtc:prior(hours),
  inboundGateInAvailableAtUtc:prior(hours)});
 const fifty=compileReviewedHistoricPreReceipt(make([candidate(50)]));
 assert.equal(fifty.observations[0].value,3000);assert.equal(fifty.physicalLabelQualified,false);
 const seventyTwo=compileReviewedHistoricPreReceipt(make([candidate(72)]));
 assert.equal(seventyTwo.observations[0].value,4320);
 const tooOld=compileReviewedHistoricPreReceipt(make([candidate(73)]));
 assert.deepEqual(tooOld.observations,[]);
});

test("I296/T293: exact historical store readback matches approved aggregates, preserves unrelated fields and never turns an outage into a value",async()=>{
 const receipt={...make(),reviewedRouteEntityId:"WSSS-YSSY-reviewed"};
 const claim={flightInstanceId:receipt.memberKey,selectedNativeTUtc:native,horizon:receipt.horizon,cutoffUtc:cutoff,manifestSha256:receipt.manifestSha256,rightsSha256:receipt.rightsSha256};
 const args={claim,permit:{airportIcao:"WSSS"},fieldNames:[route.field,airport.field,congestion.field,turn.field],signal:new AbortController().signal};
 const row=(x,entityType,entityId)=>({entityType,entityId,featureName:x.field,featureValue:x.value,source:"reviewed archive",sourceVersion:"fixture v1",sourceTimestamp:x.observedAtUtc,informationAvailableTimestamp:x.availableAtUtc,validFrom:x.validFromUtc,validTo:x.validToUtc,payloadSha256:x.evidenceSha256});
 let calls=[];
 const makeReader=(overrides={})=>bindReviewedPreSupplementalConnection({reviewedSupplementalSources:{
  readReviewedHistory:async()=>receipt,readHistoricalAsOfRows:async q=>{
   calls.push(q);assert.equal(q.issuedAtUtc,issue);
   if(q.entityType==="route"){
    assert.equal(q.entityId,receipt.reviewedRouteEntityId);
    assert.deepEqual(q.fieldNames,[route.field]);
    if(overrides.outage)throw Error("history infrastructure unavailable");
    return [row({...route,...overrides.route},"route",q.entityId)];
   }
   assert.equal(q.entityId,"WSSS");assert.deepEqual(q.fieldNames,[airport.field,congestion.field]);
   return [row(airport,"airport",q.entityId),row(congestion,"airport",q.entityId)];
  }
 }});
 let v=await makeReader()(args);
 assert.deepEqual(v.map(x=>x.value),[-12,8,0,420]);assert.equal(v.unavailableSources,0);
 assert.equal(calls.length,2);
 for(const override of [{route:{value:99}},{route:{evidenceSha256:h("alien")}},{route:{availableAtUtc:cutoff}},{outage:true}]){
  v=await makeReader(override)(args);
  assert.deepEqual(v.map(x=>x.value),[8,0,420]);assert.equal(v.unavailableSources,1);
 }
 const tailOnly=await makeReader()({...args,fieldNames:[turn.field]});
 assert.deepEqual(tailOnly.map(x=>x.value),[420]);
 assert.equal(tailOnly.unavailableSources,0);
 assert.throws(()=>bindReviewedPreSupplementalConnection({reviewedSupplementalSources:{readHistoricalAsOfRows:async()=>[]}}),/CONNECTION_HISTORY_REVIEW_REQUIRED/);
});

test("F026/F048/S019: historical store isolates unsafe peer without running array methods or losing independently verified route and airport",async()=>{
 const receipt={...make(),reviewedRouteEntityId:"WSSS-YSSY-reviewed"};
 const claim={flightInstanceId:receipt.memberKey,selectedNativeTUtc:native,
  horizon:receipt.horizon,cutoffUtc:receipt.cutoffUtc,
  manifestSha256:receipt.manifestSha256,rightsSha256:receipt.rightsSha256};
 const row=(x,entityType,entityId)=>({entityType,entityId,featureName:x.field,
  featureValue:x.value,source:"reviewed archive",sourceVersion:"fixture v1",
  sourceTimestamp:x.observedAtUtc,
  informationAvailableTimestamp:x.availableAtUtc,
  validFrom:x.validFromUtc,validTo:x.validToUtc,
  payloadSha256:x.evidenceSha256});
 let getterCalls=0,methodCalls=0,scans=0;
 const reader=bindReviewedPreSupplementalConnection({reviewedSupplementalSources:{
  readReviewedHistory:async()=>receipt,
  readHistoricalAsOfRows:async q=>{
   scans++;
   if(q.entityType==="route")return [row(route,"route",q.entityId)];
   const unsafe=row(congestion,"airport",q.entityId);
   Object.defineProperty(unsafe,"featureValue",{enumerable:true,get(){
    getterCalls++;throw Error("unreviewed store getter");
   }});
   const rows=[row(airport,"airport",q.entityId),unsafe];
   Object.defineProperty(rows,"map",{value:()=>{methodCalls++;throw Error("array method executed")}});
   return rows;
  }
 }});
 const out=await reader({claim,permit:{airportIcao:"WSSS"},
  fieldNames:[route.field,airport.field,congestion.field,turn.field],
  signal:new AbortController().signal});
 assert.deepEqual(out.map(x=>x.value),[-12,8,420]);
 assert.equal(out.unavailableSources,1);
 assert.equal(getterCalls,0);assert.equal(methodCalls,0);
 assert.equal(scans,2);
});

test("F026/S014: historical evidence parses only the bytes bound by its reviewed hash",()=>{
 const input=make([route]),expected=compileReviewedHistoricPreReceipt(input);
 input.historyBytes.toString=()=>JSON.stringify([{...route,value:99}]);
 assert.deepEqual(compileReviewedHistoricPreReceipt(input),expected);
});
