import test from "node:test";
import assert from "node:assert/strict";
import {planAdsbStudyAreaPollV39,matchAdsbStudyPositionsV39,runAdsbStudyAreaPollV39} from "../server/lib/disruption/phase6AdsbStudyFlightCollection_v39.mjs";
const sha=c=>c.repeat(64), now="2026-12-10T06:35:00.000Z";
const scope={manifestSha256:sha("a"),reviewSha256:sha("b"),validFromUtc:"2026-12-10T00:00:00.000Z",validUntilUtc:"2026-12-11T00:00:00.000Z",dailyMax:384,areas:[{areaId:"HUB",lat:1.36,lon:103.99,radiusNm:60}],independentlyVerified:true,stopClear:true,odblAndFidsUseRightsVerified:true,liveSourceAccessVerified:true};
const row={manifestSha256:scope.manifestSha256,areaId:"HUB",flightInstanceId:"flight-123",populationQueryId:"query-123",originalResponseSha256:sha("c"),identityReviewSha256:sha("d"),independentOperatingLegAndAircraftLink:true,aircraftSwapOrConflict:false,icao24Hex:"abc123",callsign:"SIA123",assignmentAvailableAtUtc:"2026-12-10T05:30:00.000Z",observeFromUtc:"2026-12-10T06:00:00.000Z",observeUntilUtc:"2026-12-10T09:00:00.000Z",sourceExpiresAtUtc:"2026-12-10T10:00:00.000Z"};
const point={identity:"UNLINKED_AIRCRAFT_CANDIDATE",originalAeroDataBoxFlightMatched:false,runwayEventActualVerified:false,timing:"PROVIDER_NOW_MINUS_SEEN_POS_APPROXIMATE",icao24Hex:"abc123",callsign:"SIA123",receivedAtUtc:now,approximatePositionUtc:"2026-12-10T06:34:55.000Z"};
function fixture(overrides={}){
 const calls={reserve:0,get:0,commit:0,verify:0};
 const bytes=new TextEncoder().encode("{}");
 const ports={readAuthenticatedScope:async()=>scope,readScopedOriginalRoster:async()=>[row],clockUtc:async()=>now,
  reserveOnce:async k=>{calls.reserve++;return {...k,status:"NEW_RESERVED",receiptSha256:sha("e"),dayAttemptNumber:1}},
  verifyStillAdmitted:async()=>true,
  get:async (url,opts)=>{calls.get++;assert.equal(url,"https://api.adsb.lol/v2/point/1.36/103.99/60");assert.equal(opts.redirect,"error");return {status:200,headers:{get:()=>null},body:{getReader:()=>{let done=false;return {read:async()=>done?{done:true}:(done=true,{done:false,value:bytes}),cancel:async()=>{},releaseLock:()=>{}}}}}},
  normalizeExistingGate05:async()=>({points:[point]}),
  commitScopedCandidatesOnce:async(k,s,rows)=>{calls.commit++;assert.equal(rows[0].flightInstanceId,row.flightInstanceId);return {receiptSha256:sha("f"),count:rows.length}},
  verifyScopedCommit:async()=>{calls.verify++;return true},...overrides};
 return {ports,calls};
}
test("T241 source-bound study targets collapse horizons and reject unrelated or ambiguous legs",()=>{
 const p=planAdsbStudyAreaPollV39(scope,[row,{...row,populationQueryId:"query-456"},{...row,manifestSha256:sha("f")},{...row,flightInstanceId:"flight-456",independentOperatingLegAndAircraftLink:false}],"HUB",now);
 assert.equal(p.targets.length,1);assert.equal(p.slotStartUtc,"2026-12-10T06:30:00.000Z");
 assert.equal(planAdsbStudyAreaPollV39(scope,[row,{...row,flightInstanceId:"flight-456"}],"HUB",now).targets.length,0);
 assert.equal(planAdsbStudyAreaPollV39(scope,[{...row,assignmentAvailableAtUtc:"2026-12-10T06:36:00.000Z"}],"HUB",now).targets.length,0);
 assert.equal(planAdsbStudyAreaPollV39(scope,[{...row,sourceExpiresAtUtc:now}],"HUB",now).targets.length,0);
 assert.throws(()=>planAdsbStudyAreaPollV39({...scope,dailyMax:500},[row],"HUB",now));
 const candidates=matchAdsbStudyPositionsV39(p,{points:[point,{...point,icao24Hex:"abc456"}]},now);
 assert.equal(candidates.length,1);assert.equal(candidates[0].availableAtUtc,now);
 assert.equal(matchAdsbStudyPositionsV39(p,{points:[point,point]},now).length,0);
 assert.equal(matchAdsbStudyPositionsV39(p,{points:[{...point,callsign:"OTHER"}]},now).length,0);
 assert.equal(matchAdsbStudyPositionsV39(p,{points:[{...point,approximatePositionUtc:"2026-12-10T06:35:01.000Z"}]},now).length,0);
});
test("T241 one durable reservation, one GET, exact scoped commit/readback, no PRE or ETA claim",async()=>{
 const f=fixture(),x=await runAdsbStudyAreaPollV39(f.ports,"HUB");
 assert.equal(x.status,"ADSB_CANDIDATE_COMMIT_READBACK_VERIFIED");assert.equal(x.candidateRowsVerified,1);
 assert.equal(x.preWrites,0);assert.equal(x.paidProviderCalls,0);assert.equal(x.actualEtaCertified,false);
 assert.deepEqual(f.calls,{reserve:1,get:1,commit:1,verify:1});
 assert.equal(JSON.stringify(x).includes(row.icao24Hex),false);
});
test("T241 refuse unauthorized/unknown reservations; no retry on rate limit, missing match or uncertain commit",async()=>{
 for(const [over,expected,get] of [
  [{readAuthenticatedScope:async()=>({...scope,stopClear:false})},"ADSB_SCOPE_NOT_AUTHORIZED",0],
  [{readScopedOriginalRoster:async()=>[]},"ADSB_NO_LINKED_STUDY_TARGETS",0],
  [{reserveOnce:async()=>({status:"UNKNOWN"})},"ADSB_RESERVATION_NOT_NEW_OR_UNKNOWN_NO_REPLAY",0],
  [{verifyStillAdmitted:async()=>false},"ADSB_RESERVED_SLOT_ELAPSED_OR_STOP_NO_REPLAY",0],
  [{get:async()=>({status:429})},"ADSB_RATE_LIMIT_NO_REPLAY",1],
  [{normalizeExistingGate05:async()=>({points:[]})},"ADSB_NO_UNAMBIGUOUS_MATCH_NO_REPLAY",1],
  [{commitScopedCandidatesOnce:async()=>{throw Error("private")}},"ADSB_COMMIT_HOLD_NO_REPLAY",1],
  [{verifyScopedCommit:async()=>false},"ADSB_COMMIT_READBACK_UNKNOWN_NO_REPLAY",1]
 ]){
  const f=fixture(over),x=await runAdsbStudyAreaPollV39(f.ports,"HUB");
  assert.equal(x.status,expected);assert.equal(x.publicGetAttempts,get);
  assert.equal(x.paidProviderCalls,0);assert.equal(JSON.stringify(x).includes("private"),false);
 }
});

test("T241 cross-area identity conflicts and observation-time boundaries cannot contaminate the same study leg",()=>{
 const wide={...scope,areas:[...scope.areas,{areaId:"SECOND",lat:2,lon:104,radiusNm:60}]};
 const plan=(rows,s=wide)=>planAdsbStudyAreaPollV39(s,rows,"HUB",now);
 const other={...row,areaId:"SECOND",populationQueryId:"query-other"};
 assert.equal(plan([row,other]).targets.length,1);
 assert.equal(plan([row,{...other,flightInstanceId:"flight-other"}]).targets.length,0);
 assert.equal(plan([row,{...other,icao24Hex:"abc456"}]).targets.length,0);
 assert.equal(plan([row,{...other,aircraftSwapOrConflict:true}]).targets.length,0);
 assert.equal(plan([row,{...other,flightInstanceId:"flight-other",aircraftSwapOrConflict:true}]).targets.length,0);
 assert.equal(plan([{...row,callsign:"  "}]).targets.length,0);
 assert.equal(plan([{...row,callsign:" A "}]).targets.length,0);
 const match=(rows,p=point,s=wide,receipt=now)=>matchAdsbStudyPositionsV39(plan(rows,s),{points:[p]},receipt);
 assert.equal(match([row]).length,1);
 assert.equal(match([{...row,assignmentAvailableAtUtc:"2026-12-10T06:34:59.000Z"}]).length,0);
 assert.equal(match([{...row,observeFromUtc:"2026-12-10T06:34:59.000Z"}]).length,0);
 assert.equal(match([row],point,{...wide,validFromUtc:"2026-12-10T06:34:59.000Z"}).length,0);
 assert.equal(match([row],{...point,receivedAtUtc:"2026-12-10T06:45:00.000Z",approximatePositionUtc:"2026-12-10T06:44:55.000Z"},wide,"2026-12-10T06:45:00.000Z").length,0);
});
test("T241 a slow admission read or non-boolean authorization cannot cross the slot or trigger a GET",async()=>{
 const clocks=[now,now,"2026-12-10T06:45:00.000Z"];
 const f=fixture({clockUtc:async()=>clocks.shift()??"2026-12-10T06:45:00.000Z"});
 const x=await runAdsbStudyAreaPollV39(f.ports,"HUB");
 assert.equal(x.status,"ADSB_RESERVED_SLOT_ELAPSED_OR_STOP_NO_REPLAY");assert.equal(f.calls.get,0);
 const bad=fixture({verifyStillAdmitted:async()=>"true"});
 const y=await runAdsbStudyAreaPollV39(bad.ports,"HUB");
 assert.equal(y.status,"ADSB_RESERVED_SLOT_ELAPSED_OR_STOP_NO_REPLAY");assert.equal(bad.calls.get,0);
});


test("T241 large area matching uses one target index and preserves strict ambiguous/duplicate rejection",()=>{
 const targets=Array.from({length:4000},(_,i)=>({...row,flightInstanceId:"flight-"+String(i).padStart(5,"0"),populationQueryId:"query-"+String(i).padStart(5,"0"),icao24Hex:i.toString(16).padStart(6,"0"),callsign:"F"+String(i).padStart(4,"0")}));
 const plan=planAdsbStudyAreaPollV39(scope,targets,"HUB",now);
 assert.equal(plan.targets.length,4000);
 const points=targets.map(t=>({...point,icao24Hex:t.icao24Hex,callsign:t.callsign}));
 const v=matchAdsbStudyPositionsV39(plan,{points:[...points,points[2],{...points[3],callsign:"WRONG"}]},now);
 assert.equal(v.length,3999);assert.ok(!v.some(x=>x.flightInstanceId===targets[2].flightInstanceId));
 const ambiguous={...plan,targets:[targets[0],{...targets[0],flightInstanceId:"other-leg"}]};
 assert.equal(matchAdsbStudyPositionsV39(ambiguous,{points:[points[0]]},now).length,0);
});
test("T241 disclose only known reservation dispositions, no replay",async()=>{
 for(const status of ["HOLD_ALREADY_RESERVED_NO_REPLAY","HOLD_SHARED_PROVIDER_BACKOFF","HOLD_OUTSTANDING_ACK_NO_REPLAY","HOLD_PROJECT_DAILY_LIMIT","PRIVATE_SECRET_TEXT"]){
  const f=fixture({reserveOnce:async()=>({status})}),r=await runAdsbStudyAreaPollV39(f.ports,"HUB");
  assert.equal(r.status,"ADSB_RESERVATION_NOT_NEW_OR_UNKNOWN_NO_REPLAY");
  assert.equal(r.reservationDisposition,status==="PRIVATE_SECRET_TEXT"?"UNKNOWN_OR_INVALID_ACK":status);
  assert.equal(f.calls.get,0);assert.equal(f.calls.commit,0);
 }
});

test("C008/I244/T241: one positively expired match cannot discard live peer; shared or uncertain state still holds",async()=>{
 const late="2026-12-10T06:35:01.000Z";
 for(const mode of ["partial","all","slot","stop","wrong-count","readback-unknown"]){
  const first={...row,sourceExpiresAtUtc:late},second={...row,flightInstanceId:"flight-456",
   populationQueryId:"query-456",icao24Hex:"abc456",callsign:"SIA456",
   sourceExpiresAtUtc:mode==="all"?late:row.sourceExpiresAtUtc};
  const points=[point,{...point,icao24Hex:second.icao24Hex,callsign:second.callsign}];
  let clocks=0,checks=0;
  const submitted=[],verified=[];
  const f=fixture({readScopedOriginalRoster:async()=>[first,second],
   normalizeExistingGate05:async()=>({points}),
   clockUtc:async()=>++clocks<6?now:mode==="slot"?"2026-12-10T06:45:00.000Z":late,
   verifyStillAdmitted:async()=>++checks===1||mode!=="stop",
   commitScopedCandidatesOnce:async(k,s,rows)=>{
    submitted.push(rows);assert.equal(rows.length,1);
    assert.equal(rows[0].flightInstanceId,second.flightInstanceId);
    assert.equal(rows[0].retentionNotAfterUtc,second.sourceExpiresAtUtc);
    assert.equal(rows[0].availableAtUtc,now);
    return {receiptSha256:sha("f"),count:mode==="wrong-count"?2:1};
   },
   verifyScopedCommit:async(k,s,count)=>{verified.push(count);return mode!=="readback-unknown";}});
  const out=await runAdsbStudyAreaPollV39(f.ports,"HUB");
  assert.equal(f.calls.reserve,1);assert.equal(f.calls.get,1);
  assert.equal(out.publicGetAttempts,1);assert.equal(out.paidProviderCalls,0);
  assert.equal(out.matched,2);
  if(mode==="partial"){
   assert.equal(out.status,"ADSB_CANDIDATE_COMMIT_READBACK_VERIFIED");
   assert.equal(out.expiredBeforeCommit,1);assert.equal(out.candidateRowsVerified,1);
   assert.equal(submitted.length,1);assert.deepEqual(verified,[1]);
  }else if(mode==="wrong-count"||mode==="readback-unknown"){
   assert.equal(out.status,mode==="wrong-count"?"ADSB_COMMIT_UNKNOWN_NO_REPLAY":"ADSB_COMMIT_READBACK_UNKNOWN_NO_REPLAY");
   assert.equal(out.expiredBeforeCommit,1);assert.equal(out.candidateRowsVerified,undefined);
   assert.equal(submitted.length,1);assert.deepEqual(verified,mode==="wrong-count"?[]:[1]);
  }else{
   assert.equal(out.status,mode==="all"?"ADSB_ALL_MATCHES_ELAPSED_NO_COMMIT_NO_REPLAY":"ADSB_MATCH_EXPIRED_OR_STOP_NO_REPLAY");
   assert.equal(submitted.length,0);assert.deepEqual(verified,[]);
   if(mode==="all"){assert.equal(out.expiredBeforeCommit,2);assert.equal(out.candidateRowsVerified,undefined);}
   else assert.equal(out.expiredBeforeCommit,undefined);
  }
  assert.ok(!JSON.stringify(out).includes(second.icao24Hex));
 }
});
