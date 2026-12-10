import test from "node:test";
import assert from "node:assert/strict";
import {projectAdsbConditionalCandidatesV39,createAdsbConditionalCandidatePortsV39} from "../server/lib/disruption/phase6AdsbCandidateCustody_v39.mjs";
const h=x=>x.repeat(64),at="2026-12-10T11:20:00.000Z",obs="2026-12-10T11:19:55.000Z";
const row={flightInstanceId:"leg:g5a:"+h("a"),populationQueryId:"c23e4567-e89b-42d3-a456-426614174013",originalResponseSha256:h("b"),identityReviewSha256:h("c"),source:"adsb.lol",license:"ODbL-1.0",conditionalServiceOnly:true,assignmentEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE",independentOperatingLegAndAircraftLink:false,actualMovementOrEtaCertified:false,independentMovementAndEtaVerificationStillRequired:true,availableAtUtc:at,observationUtc:obs,retentionNotAfterUtc:"2026-12-10T19:00:00.000Z",position:{icao24Hex:"abc123",callsign:"SIA78",lat:1.36,lon:103.99,groundspeedKt:300,altitudeBarometricFt:15000,groundState:"NOT_GROUND_REPORTED",identity:"UNLINKED_AIRCRAFT_CANDIDATE",timing:"PROVIDER_NOW_MINUS_SEEN_POS_APPROXIMATE",originalAeroDataBoxFlightMatched:false,runwayEventActualVerified:false,approximatePositionUtc:obs,receivedAtUtc:at}};
test("project only conditional source-bound candidate fields; reject promoted or duplicate rows",()=>{
 const a=projectAdsbConditionalCandidatesV39([row]);assert.equal(a.length,1);assert.equal(a[0].flight_instance_id,row.flightInstanceId);
 assert.equal(JSON.stringify(a).includes("abc123"),false);assert.equal(JSON.stringify(a).includes("SIA78"),false);
 for(const x of [{...row,actualMovementOrEtaCertified:true},{...row,conditionalServiceOnly:false},{...row,retentionNotAfterUtc:at},{...row,position:{...row.position,lat:91}},{...row,position:{...row.position,runwayEventActualVerified:true}}])assert.throws(()=>projectAdsbConditionalCandidatesV39([x]));
 assert.throws(()=>projectAdsbConditionalCandidatesV39([row,row]));
});
test("exact scope and separate DB readback, unknown commit is not success",async()=>{
 const calls=[],scope={independentlyVerified:true,stopClear:true,odblAndFidsUseRightsVerified:true,liveSourceAccessVerified:true,allowConditionalServiceCandidateTracking:true,manifestSha256:h("d"),reviewSha256:h("e"),fidsRightsReviewSha256:h("f")},k={manifestSha256:scope.manifestSha256,reviewSha256:scope.reviewSha256,areaId:"HUB",slotStartUtc:"2026-12-10T11:15:00.000Z",chargeDayUtc:"2026-12-10",dailyMax:384};
 const writer={query:async(s,p)=>{calls.push(["write",s,p]);return {rows:[{receipt_sha256:h("a"),candidate_count:1}]};}},reader={query:async(s,p)=>{calls.push(["read",s,p]);return {rows:[{ok:true}]};}};
 assert.throws(()=>createAdsbConditionalCandidatePortsV39(writer,writer,scope));
 const ports=createAdsbConditionalCandidatePortsV39(writer,reader,scope);
 await assert.rejects(()=>ports.commitScopedCandidatesOnce({...k,reviewSha256:h("0")},h("b"),[row]));
 const r=await ports.commitScopedCandidatesOnce(k,h("b"),[row]);assert.equal(r.count,1);
 assert.equal(await ports.verifyScopedCommit(k,r.receiptSha256,r.count),true);
 assert.deepEqual(calls.map(x=>x[0]),["write","read"]);
 assert.equal(calls[0][2][7],scope.fidsRightsReviewSha256);
 const lost=createAdsbConditionalCandidatePortsV39({query:async()=>({rows:[]})},reader,scope);
 await assert.rejects(()=>lost.commitScopedCandidatesOnce(k,h("b"),[row]));
});
